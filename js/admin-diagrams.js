import { html } from './html.js';
import { content } from './content.js';
import { loadMediaState, loadDiagram, saveDiagramHidden, saveAllDiagramsHidden } from './firebase-media.js';
import { validSrc, validSteps, stepCaption } from './diagram.js';
import { t, text } from './strings.js';

// Admin page's Diagrams section: one global toggle to hide or show every diagram at once, plus per-technique
// hide/show toggles and on-demand step previews. Reads site/media fresh once on open (1 read); individual
// diagrams/<id> documents are read only when the admin opens Preview for that move.
const view = {
  loaded: false,
  loading: false,
  error: false,
  saving: false,
  savingId: '',
  status: '',
  diagramsHidden: false,
  techniques: {},
  filter: 'all',
  find: '',
  open: new Set(),
  previews: new Map(),
  previewLoading: new Set(),
  previewOpen: new Set(),
  previewError: new Set(),
};
let slot = null;
let loadTurn = 0;

const clean = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function showDiagrams(element) {
  slot = element;
  slot.hidden = false;
  load();
}

export function hideDiagrams(element) {
  loadTurn += 1;
  element.hidden = true;
  element.innerHTML = '';
  view.loaded = false;
  view.loading = false;
  view.error = false;
  view.status = '';
  view.open.clear();
  view.previewOpen.clear();
  view.previewLoading.clear();
  view.previewError.clear();
  view.previews.clear();
}

// Every curriculum technique that has a stored diagram, grouped by part of the fight in order, deduplicated.
function diagramGroups() {
  const seen = new Set();
  return content.order.map((part) => {
    const module = content.modules[part];
    const items = [];
    for (const stage of module.stages) {
      for (const technique of stage.items) {
        if (seen.has(technique.id) || !view.techniques[technique.id]?.diagram) continue;
        seen.add(technique.id);
        items.push({ id: technique.id, technique, stage });
      }
    }
    return { part, module, items };
  }).filter((group) => group.items.length);
}

function previewMarkup(id) {
  if (!view.previewOpen.has(id)) return '';
  if (view.previewLoading.has(id)) return html`<div class="diagram-preview"><p class="status">${t('loading')}</p></div>`;
  if (view.previewError.has(id)) return html`<div class="diagram-preview"><p class="status">${t('diagramPreviewFailed')}</p></div>`;
  const diagram = view.previews.get(id);
  const steps = validSteps(diagram);
  if (steps.length) {
    return html`<div class="diagram-preview"><div class="diagram-preview-grid">${steps.map((step, index) => {
      const caption = stepCaption(id, step, index);
      return html`<figure class="diagram-preview-card"><img src="${step.image}" alt="${caption || `${t('stepNumber')} ${index + 1}`}" loading="lazy"><span class="step-badge" aria-hidden="true">${index + 1}</span>${
        caption ? html`<figcaption>${caption}</figcaption>` : ''}</figure>`;
    })}</div></div>`;
  }
  const src = validSrc(diagram?.image);
  if (!src) return html`<div class="diagram-preview"><p class="status">${t('diagramPreviewFailed')}</p></div>`;
  return html`<div class="diagram-preview"><figure class="diagram-preview-card single"><img src="${src}" alt="${t('diagram')}" loading="lazy"></figure></div>`;
}

function diagramRow(item) {
  const { id, technique, stage } = item;
  const hidden = Boolean(view.techniques[id]?.diagramHidden);
  const open = view.previewOpen.has(id);
  const busy = view.savingId === id || view.saving;
  return html`<div class="diagram-row${hidden ? ' is-hidden' : ''}" data-diagram-row="${id}">
    <div class="diagram-row-main">
      <div class="diagram-row-info">
        <a class="plain diagram-row-name" href="./#t-${id}">${text(technique.n)}</a>
        <span class="diagram-row-stage">${text(stage.name)}</span>${
        hidden ? html` <span class="diagram-pill">${t('diagramHiddenBadge')}</span>` : ''}
      </div>
      <div class="diagram-row-actions">
        <button type="button" class="chipbtn" data-admin-preview="${id}" aria-expanded="${open}">${t(open ? 'hidePreview' : 'previewDiagram')}</button>
        <button type="button" class="chipbtn" data-admin-toggle="${id}" aria-pressed="${hidden}" ${busy ? 'disabled' : ''}>${t(hidden ? 'showDiagram' : 'hideDiagram')}</button>
      </div>
    </div>${previewMarkup(id)}</div>`;
}

function matchesSearch(item, query) {
  if (!query) return true;
  const name = `${item.technique.n?.pt || ''} ${item.technique.n?.en || ''} ${item.stage.name?.pt || ''} ${item.stage.name?.en || ''} ${item.id}`;
  return clean(name).includes(query);
}

function matchesFilter(item) {
  const hidden = Boolean(view.techniques[item.id]?.diagramHidden);
  if (view.filter === 'hidden') return hidden;
  if (view.filter === 'shown') return !hidden;
  return true;
}

function listMarkup(groups) {
  const query = clean(view.find.trim());
  const autoOpen = Boolean(query) || view.filter === 'hidden';
  const filtered = groups.map((group) => ({
    ...group,
    items: group.items.filter((item) => matchesFilter(item) && matchesSearch(item, query)),
  })).filter((group) => group.items.length);
  if (!filtered.length) return html`<p class="note">${t('noDiagramFound')}</p>`;
  return html`<div class="students">${filtered.map((group) => {
    const hiddenHere = group.items.filter((item) => view.techniques[item.id]?.diagramHidden).length;
    const isOpen = autoOpen || view.open.has(group.part);
    return html`<details class="student" data-diagram-part="${group.part}" ${isOpen ? 'open' : ''}><summary>
      <span class="student-who"><b>${text(group.module.title)}</b></span>
      <span class="student-facts"><span><b>${group.items.length}</b> ${t('diagramsStoredCount')}</span>${
      hiddenHere ? html`<span><b>${hiddenHere}</b> ${t('filterHidden').toLowerCase()}</span>` : ''}</span>
    </summary><div class="student-body diagram-list">${group.items.map(diagramRow)}</div></details>`;
  })}</div>`;
}

function summaryLine(total, hiddenCount) {
  const base = t(view.diagramsHidden ? 'diagramsHidingAll' : 'diagramsShowingAll');
  if (!total) return base;
  const parts = [`${total} ${t('diagramsStoredCount')}`];
  if (hiddenCount) parts.push(`${hiddenCount} ${t('diagramsHiddenCount')}`);
  return `${base} · ${parts.join(' · ')}`;
}

function body() {
  if (view.loading && !view.loaded) return html`<p class="status" role="status">${t('loading')}</p>`;
  if (view.error && !view.loaded) return html`<p class="status" role="status">${t('diagramsFailed')}</p>`;
  const groups = diagramGroups();
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  const hiddenCount = groups.reduce((sum, group) => sum + group.items.filter((item) => view.techniques[item.id]?.diagramHidden).length, 0);
  const visibleCount = total - hiddenCount;
  const filters = [
    ['all', `${t('filterAll')} (${total})`],
    ['shown', `${t('filterVisible')} (${visibleCount})`],
    ['hidden', `${t('filterHidden')} (${hiddenCount})`],
  ];
  return html`<div class="card diagram-global">
      <p class="diagram-summary">${summaryLine(total, hiddenCount)}</p>
      <div class="diagram-global-bar">
        <div class="filters" role="group" aria-label="${t('diagramsGlobalLabel')}">
          <button type="button" class="chipbtn" data-diagrams-global="show" aria-pressed="${!view.diagramsHidden}" ${view.saving ? 'disabled' : ''}>${t('showAllDiagrams')}</button>
          <button type="button" class="chipbtn" data-diagrams-global="hide" aria-pressed="${view.diagramsHidden}" ${view.saving ? 'disabled' : ''}>${t('hideAllDiagrams')}</button>
        </div>
        <span class="status" id="diagramAdminStatus" role="status" tabindex="-1">${view.status}</span>
      </div>
    </div>${total ? html`<div class="student-tools">
      <input type="search" id="findDiagram" class="search" placeholder="${t('findTechnique')}" aria-label="${t('findTechnique')}" value="${view.find}" autocomplete="off">
      <div class="filters" role="group">${filters.map(([key, label]) => html`<button type="button" class="chipbtn" data-diagram-filter="${key}" aria-pressed="${view.filter === key}">${label}</button>`)}</div>
    </div><div id="diagramList">${listMarkup(groups)}</div>` : html`<p class="note">${t('noDiagramsYet')}</p>`}`;
}

function draw() {
  if (!slot || slot.hidden) return;
  slot.innerHTML = html`<h3 class="sect-title">${t('diagramsTitle')}</h3><p class="sect-sub">${t('diagramsLead')}</p>${body()}`;
}

function redrawList() {
  const listEl = document.getElementById('diagramList');
  if (listEl) listEl.innerHTML = listMarkup(diagramGroups());
}

async function load() {
  const turn = ++loadTurn;
  view.loading = true;
  view.error = false;
  draw();
  try {
    const media = await loadMediaState({ fresh: true, strict: true });
    if (turn !== loadTurn) return;
    view.techniques = media.techniques;
    view.diagramsHidden = media.diagramsHidden;
    view.loaded = true;
  } catch (error) {
    if (turn !== loadTurn) return;
    console.error(error);
    view.error = true;
  } finally {
    if (turn === loadTurn) view.loading = false;
  }
  draw();
}

async function toggleGlobal(hide) {
  if (view.saving || view.diagramsHidden === hide) return;
  view.saving = true;
  view.status = t('saving');
  draw();
  try {
    await saveAllDiagramsHidden(hide);
    view.diagramsHidden = hide;
    view.status = t('saved');
  } catch (error) {
    console.error(error);
    view.status = t('saveFailed');
  } finally {
    view.saving = false;
  }
  draw();
  slot.querySelector(`[data-diagrams-global="${hide ? 'hide' : 'show'}"]`)?.focus();
}

async function toggleMove(id) {
  if (view.saving || view.savingId) return;
  const hide = !view.techniques[id]?.diagramHidden;
  view.savingId = id;
  view.status = t('saving');
  draw();
  try {
    await saveDiagramHidden(id, hide);
    view.techniques[id] = { ...view.techniques[id] };
    if (hide) view.techniques[id].diagramHidden = true;
    else delete view.techniques[id].diagramHidden;
    view.status = t('saved');
  } catch (error) {
    console.error(error);
    view.status = t('saveFailed');
  } finally {
    view.savingId = '';
  }
  draw();
  (slot.querySelector(`[data-admin-toggle="${id}"]`) || slot.querySelector('#diagramAdminStatus'))?.focus();
}

async function togglePreview(id) {
  if (view.previewOpen.has(id)) {
    view.previewOpen.delete(id);
    redrawList();
    slot.querySelector(`[data-admin-preview="${id}"]`)?.focus();
    return;
  }
  view.previewOpen.add(id);
  if (!view.previews.has(id) && !view.previewLoading.has(id)) {
    view.previewLoading.add(id);
    view.previewError.delete(id);
    redrawList();
    try {
      view.previews.set(id, await loadDiagram(id));
    } catch (error) {
      console.error(error);
      view.previewError.add(id);
    } finally {
      view.previewLoading.delete(id);
    }
  }
  redrawList();
  slot.querySelector(`[data-admin-preview="${id}"]`)?.focus();
}

document.addEventListener('click', (event) => {
  if (!slot?.contains(event.target)) return;
  const globalBtn = event.target.closest('[data-diagrams-global]');
  if (globalBtn) { toggleGlobal(globalBtn.dataset.diagramsGlobal === 'hide'); return; }
  const filterBtn = event.target.closest('[data-diagram-filter]');
  if (filterBtn) {
    view.filter = filterBtn.dataset.diagramFilter;
    draw();
    slot.querySelector(`[data-diagram-filter="${view.filter}"]`)?.focus();
    return;
  }
  const toggleBtn = event.target.closest('[data-admin-toggle]');
  if (toggleBtn) { toggleMove(toggleBtn.dataset.adminToggle); return; }
  const previewBtn = event.target.closest('[data-admin-preview]');
  if (previewBtn) togglePreview(previewBtn.dataset.adminPreview);
});

document.addEventListener('input', (event) => {
  if (event.target.id !== 'findDiagram') return;
  view.find = event.target.value;
  redrawList();
});

document.addEventListener('toggle', (event) => {
  const part = event.target.dataset?.diagramPart;
  if (!part) return;
  if (event.target.open) view.open.add(part);
  else view.open.delete(part);
}, true);
