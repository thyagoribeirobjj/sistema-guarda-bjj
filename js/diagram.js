import { html } from './html.js';
import { findTechnique } from './content.js';
import { settings, accessibilityProfile } from './settings.js';
import { state } from './state.js';
import { t } from './strings.js';
import { loadDiagram } from './firebase-media.js';

// Diagrams per technique: either a single uploaded image ({ image }) or a step-by-step sequence
// ({ steps: [{ image, pt, en }, ...] }). Read once per visit and cached in memory.
const diagrams = new Map();
const loaded = new Map();
const viewState = new Map();
const previewing = new Set();
const safeImage = /^data:image\/(webp|png|jpeg|gif);base64,[A-Za-z0-9+/=]+$/;

const slotEl = () => document.getElementById('panelDiagram');
const zoomEl = () => document.getElementById('diagramZoom');
export const validSrc = (src) => (typeof src === 'string' && safeImage.test(src) ? src : '');

export function diagramDocId(id) {
  const profile = accessibilityProfile();
  if (profile && state.accessibleView && state.media[id]?.adaptDiagrams?.[profile]) return `${id}--${profile}`;
  return id;
}

export function hasDiagram(id) {
  const media = state.media[id];
  if (!media) return false;
  if (media.diagram) return true;
  const profile = accessibilityProfile();
  return Boolean(profile && state.accessibleView && media.adaptDiagrams?.[profile]);
}

export function diagramHidden(id) {
  return Boolean(state.diagramsHidden || state.media[id]?.diagramHidden);
}

export function diagramShown(id) {
  return Boolean(hasDiagram(id) && (!diagramHidden(id) || (state.admin && previewing.has(id))));
}

export function toggleDiagramPreview(id) {
  if (!state.admin) return;
  if (previewing.has(id)) previewing.delete(id);
  else previewing.add(id);
}

export function stopDiagramPreview(id) {
  if (id) previewing.delete(id);
  else previewing.clear();
}

export function diagramBlock(id) {
  if (!hasDiagram(id)) return '';
  const media = state.media[id] || {};
  if (!diagramHidden(id)) return html`<div class="diagram" id="panelDiagram"></div>`;
  if (!state.admin) return '';
  const showing = previewing.has(id);
  const noteKey = state.diagramsHidden && media.diagramHidden
    ? 'diagramHiddenBoth'
    : state.diagramsHidden ? 'diagramHiddenAll' : 'diagramHiddenMove';
  return html`<div class="diagram-notice" role="note"><span>${t(noteKey)}</span><div class="diagram-notice-actions">
    <button type="button" class="chipbtn" data-preview-diagram="${id}" aria-pressed="${showing}">${t(showing ? 'hidePreview' : 'previewDiagram')}</button>${
    media.diagramHidden ? html`<button type="button" class="chipbtn" data-toggle-diagram="${id}">${t('showDiagram')}</button>` : ''}</div></div>${
    showing ? html`<div class="diagram" id="panelDiagram"></div>` : ''}`;
}

function viewOf(id, count) {
  const current = viewState.get(id) || { index: 0, mode: 'one' };
  const index = Math.max(0, Math.min(count - 1, current.index));
  const next = { index, mode: current.mode };
  viewState.set(id, next);
  return next;
}

export function stepCaption(id, step, index) {
  const fromStep = step?.[settings.language] || step?.pt || step?.en || '';
  if (fromStep) return fromStep;
  const fallback = findTechnique(id)?.technique?.s?.[index];
  return fallback ? (settings.language === 'pt' ? fallback[0] : fallback[1]) : '';
}

export function validSteps(diagram) {
  return (diagram?.steps || []).filter((step) => validSrc(step?.image));
}

function bindStageSwipe(slot) {
  const stage = slot.querySelector('.step-stage');
  if (!stage) return;
  let start = null;
  stage.addEventListener('touchstart', (event) => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  stage.addEventListener('touchend', (event) => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.8 * Math.abs(dy)) {
      stepDiagram(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
}

function renderSteps(id, steps) {
  const view = viewOf(id, steps.length);
  const toggleLabel = view.mode === 'all' ? t('oneByOne') : t('allSteps');
  const header = html`<div class="step-head"><span class="step-legend">${t('giLegend')}</span>
    <button type="button" class="chipbtn step-toggle" data-diagram-mode>${toggleLabel}</button></div>`;
  if (view.mode === 'all') {
    const cards = steps.map((step, index) => {
      const caption = stepCaption(id, step, index);
      const label = `${t('stepNumber')} ${index + 1}`;
      return html`<figure class="step-card"><button type="button" class="step-frame" data-diagram-zoom="${index}" aria-label="${t('zoomDiagram')}: ${label}">
        <img src="${step.image}" alt="${caption || label}" decoding="async" ${index > 0 ? html`loading="lazy"` : ''}><span class="step-badge" aria-hidden="true">${index + 1}</span></button>
        ${caption ? html`<figcaption class="step-caption">${caption}</figcaption>` : ''}</figure>`;
    });
    return html`<div class="step-diagram">${header}<div class="step-all">${cards}</div></div>`;
  }
  const active = steps[view.index];
  const caption = stepCaption(id, active, view.index);
  const label = `${t('stepNumber')} ${view.index + 1}`;
  const thumbs = steps.length > 1 ? html`<div class="step-thumbs" role="group" aria-label="${t('steps')}">${
    steps.map((step, index) => html`<button type="button" class="step-thumb" data-diagram-go="${index}" aria-label="${t('stepNumber')} ${index + 1}" aria-current="${index === view.index ? 'step' : 'false'}">
      <img src="${step.image}" alt="" decoding="async" ${index > 0 ? html`loading="lazy"` : ''}><span class="step-badge" aria-hidden="true">${index + 1}</span></button>`)
  }</div>` : '';
  return html`<div class="step-diagram">${header}
    <div class="step-stage"><button type="button" class="step-frame" data-diagram-zoom="${view.index}" aria-label="${t('zoomDiagram')}: ${label}">
      <img src="${active.image}" alt="${caption || label}" decoding="async"><span class="step-badge" aria-hidden="true">${view.index + 1}</span></button></div>
    ${caption ? html`<p class="step-caption">${caption}</p>` : ''}
    ${steps.length > 1 ? html`<div class="step-nav">
      <button type="button" class="step" data-diagram-step="-1" aria-label="${t('prevStep')}" ${view.index === 0 ? 'disabled' : ''}>‹</button>
      <span class="step-count">${view.index + 1} / ${steps.length}</span>
      <button type="button" class="step" data-diagram-step="1" aria-label="${t('nextStep')}" ${view.index === steps.length - 1 ? 'disabled' : ''}>›</button>
    </div>` : ''}
    ${thumbs}</div>`;
}

function renderSlot(id, diagram) {
  const slot = slotEl();
  if (!slot || state.panel.current !== id) return;
  const steps = validSteps(diagram);
  if (steps.length) {
    slot.innerHTML = renderSteps(id, steps);
    bindStageSwipe(slot);
    return;
  }
  const src = validSrc(diagram?.image);
  if (src) {
    slot.innerHTML = html`<button type="button" class="step-frame single-frame" data-diagram-zoom="0" aria-label="${t('zoomDiagram')}"><img src="${src}" alt="${t('diagram')}" decoding="async"></button>`;
  }
}

function renderZoom(id, diagram) {
  const dialog = zoomEl();
  if (!dialog) return;
  const steps = validSteps(diagram);
  if (steps.length) {
    const view = viewOf(id, steps.length);
    const active = steps[view.index];
    const caption = stepCaption(id, active, view.index);
    dialog.innerHTML = html`<div class="zoom-top"><span class="step-count">${t('stepNumber')} ${view.index + 1} / ${steps.length}</span>
      <button type="button" class="close" data-diagram-zoom-close aria-label="${t('close')}">×</button></div>
      <div class="zoom-body"><img src="${active.image}" alt="${caption || t('diagram')}"></div>
      ${caption ? html`<p class="step-caption zoom-caption">${caption}</p>` : ''}
      ${steps.length > 1 ? html`<div class="step-nav">
        <button type="button" class="step" data-diagram-step="-1" aria-label="${t('prevStep')}" ${view.index === 0 ? 'disabled' : ''}>‹</button>
        <span class="step-count">${view.index + 1} / ${steps.length}</span>
        <button type="button" class="step" data-diagram-step="1" aria-label="${t('nextStep')}" ${view.index === steps.length - 1 ? 'disabled' : ''}>›</button>
      </div>` : ''}`;
    return;
  }
  const src = validSrc(diagram?.image);
  if (!src) return;
  dialog.innerHTML = html`<div class="zoom-top"><span class="step-count">${t('diagram')}</span>
    <button type="button" class="close" data-diagram-zoom-close aria-label="${t('close')}">×</button></div>
    <div class="zoom-body"><img src="${src}" alt="${t('diagram')}"></div>`;
}

// Read once per visit, and only once the database is there: a read that failed, or came too early, is tried again
// the next time the technique is drawn (start() draws it again once the site is online).
export async function showDiagram(id) {
  if (!state.online || !slotEl() || !diagramShown(id)) return;
  const docId = diagramDocId(id);
  if (!diagrams.has(docId)) {
    const reading = loadDiagram(docId).then((value) => { loaded.set(docId, value); return value; });
    diagrams.set(docId, reading);
    reading.catch(() => { if (diagrams.get(docId) === reading) diagrams.delete(docId); });
  }
  let diagram = await diagrams.get(docId).catch(() => null);
  if (!diagram && docId !== id && state.media[id]?.diagram) {
    if (!diagrams.has(id)) {
      const fallback = loadDiagram(id).then((value) => { loaded.set(id, value); return value; });
      diagrams.set(id, fallback);
      fallback.catch(() => { if (diagrams.get(id) === fallback) diagrams.delete(id); });
    }
    diagram = await diagrams.get(id).catch(() => null);
  }
  if (diagram && state.panel.current === id && diagramDocId(id) === docId && diagramShown(id)) renderSlot(id, diagram);
}

function loadedDiagram(id) {
  return loaded.get(diagramDocId(id)) || loaded.get(id);
}

export function forgetDiagram(id) {
  for (const key of [...diagrams.keys()]) {
    if (key === id || key.startsWith(`${id}--`)) diagrams.delete(key);
  }
  for (const key of [...loaded.keys()]) {
    if (key === id || key.startsWith(`${id}--`)) loaded.delete(key);
  }
  viewState.delete(id);
  previewing.delete(id);
}

export function stepDiagram(delta) {
  const id = state.panel.current;
  const diagram = loadedDiagram(id);
  const steps = validSteps(diagram);
  if (!id || steps.length < 2) return;
  const view = viewOf(id, steps.length);
  const next = Math.max(0, Math.min(steps.length - 1, view.index + delta));
  if (next === view.index) return;
  viewState.set(id, { ...view, index: next });
  renderSlot(id, diagram);
  if (diagramZoomOpen()) renderZoom(id, diagram);
}

export function goDiagramStep(index) {
  const id = state.panel.current;
  const diagram = loadedDiagram(id);
  const steps = validSteps(diagram);
  if (!id || !steps.length) return;
  const view = viewOf(id, steps.length);
  viewState.set(id, { ...view, index: Math.max(0, Math.min(steps.length - 1, index)) });
  renderSlot(id, diagram);
}

export function toggleDiagramMode() {
  const id = state.panel.current;
  const diagram = loadedDiagram(id);
  const steps = validSteps(diagram);
  if (!id || !steps.length) return;
  const view = viewOf(id, steps.length);
  viewState.set(id, { ...view, mode: view.mode === 'all' ? 'one' : 'all' });
  renderSlot(id, diagram);
}

export function openDiagramZoom(index = 0) {
  const id = state.panel.current;
  const diagram = loadedDiagram(id);
  const dialog = zoomEl();
  if (!id || !diagram || !dialog) return;
  const steps = validSteps(diagram);
  if (steps.length) {
    const view = viewOf(id, steps.length);
    viewState.set(id, { ...view, index: Math.max(0, Math.min(steps.length - 1, index)) });
    renderSlot(id, diagram);
  }
  renderZoom(id, diagram);
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('[data-diagram-zoom-close]')?.focus();
}

export function closeDiagramZoom() {
  const dialog = zoomEl();
  if (dialog?.open) dialog.close();
}

export function diagramZoomOpen() {
  return Boolean(zoomEl()?.open);
}
