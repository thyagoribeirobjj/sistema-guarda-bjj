import { html } from './html.js';
import { content, findTechnique, belts, whereGroups, groupOf } from './content.js';
import { settings, isFavorite, progressOf, accessibilityProfile } from './settings.js';
import { state } from './state.js';
import { t, text } from './strings.js';
import { heart, techniqueChip, progressMarks, beltName, minBeltOf } from './views.js';
import { noteOf, noteLength, readNotes, notesLoading, notesEpoch } from './notes.js';
import { videoPreview } from './media.js';
import { showDiagram, forgetDiagram as clearDiagram, diagramBlock, diagramShown, stopDiagramPreview } from './diagram.js';
import { features } from './features.js';
import { countTechnique } from './analytics.js';

// The technique, big; below it, the branches to where you can go next.
const panel = () => document.getElementById('panel');
// "Where to go" is subdivided by what the next move does; one group is open at a time, as tabs.
const groupMeta = {
  trans: { icon: '🔀', label: 'groupTrans', hint: 'groupTransHint' },
  sub: { icon: '🎯', label: 'groupSubmit', hint: 'groupSubmitHint' },
  pos: { icon: '🧱', label: 'groupControl', hint: 'groupControlHint' },
  esc: { icon: '🚪', label: 'groupEscape', hint: 'groupEscapeHint' },
  def: { icon: '🛡️', label: 'groupDefend', hint: 'groupDefendHint' },
  train: { icon: '🔁', label: 'groupTrain', hint: 'groupTrainHint' },
};
let whereGroup = '';
// What the sheet was last drawn from, so drawing the same technique again can tell whether anything changed.
let drawnMarkup = '';
// The note box shows noteOf() as it was when it was filled. Typing here keeps the two the same; anything else that
// replaced the notes (js/notes.js counts it) means the box must be filled again, whatever it holds.
let boxFilled = { id: null, epoch: -1 };

// Admins attach a YouTube link and a diagram to each move right here, from any device.
function mediaControls(id, media) {
  const choices = belts.map((belt) => html`<option value="${belt}" ${media.minBelt === belt ? 'selected' : ''}>${beltName(belt)}</option>`);
  return html`<section class="media-admin"><h3><label for="minBeltChoice">${t('admin')} · ${t('minBelt')}</label></h3>
    <div class="row"><select id="minBeltChoice" data-min-belt="${id}"><option value="">${t('noMinBelt')}</option>${choices}</select></div>
    <h3><label for="videoLink">${t('admin')} · ${t('video')}</label></h3>
    <div class="row"><input type="url" id="videoLink" placeholder="${t('videoPlaceholder')}" value="${media.video ? `https://youtu.be/${media.video}` : ''}">
    <button type="button" class="chipbtn" data-save-video="${id}">${t('save')}</button>${media.video ? html`<button type="button" class="chipbtn" data-remove-video="${id}">${t('remove')}</button>` : ''}</div>
    <h3>${t('admin')} · ${t('diagram')}</h3>
    <div class="row"><label class="chipbtn">${t(media.diagram ? 'replaceDiagram' : 'addDiagram')}<input type="file" accept="image/*" data-diagram-file="${id}" hidden></label>${
      media.diagram ? html`<button type="button" class="chipbtn" data-toggle-diagram="${id}" aria-pressed="${Boolean(media.diagramHidden)}">${t(media.diagramHidden ? 'showDiagram' : 'hideDiagram')}</button><button type="button" class="chipbtn" data-remove-diagram="${id}">${t('remove')}</button>` : ''}</div>
    <p class="status" id="mediaStatus" role="status" tabindex="-1"></p></section>`;
}

export function forgetDiagram(id) {
  clearDiagram(id);
  drawnMarkup = '';
}

// Previous and next in the list the technique was opened from (a part, the week, search results, my tree).
function stepButtons(id) {
  const { list } = state.panel;
  const at = list.indexOf(id);
  if (at < 0 || list.length < 2) return '';
  const button = (step, label, sign) => {
    const target = list[at + step];
    return html`<button type="button" class="step" data-step="${step}" ${target ? html`aria-label="${t(label)}: ${text(findTechnique(target).technique.n)}"` : html`aria-label="${t(label)}" disabled`}>${sign}</button>`;
  };
  return html`<div class="panel-steps">${button(-1, 'previous', '‹')}<span class="step-count">${at + 1} / ${list.length}</span>${button(1, 'nextTechnique', '›')}</div>`;
}

// Only for the student: coaches don't see notes.
function notesBox(id) {
  return html`<h3><label for="noteBox">${t('myNotes')}</label></h3>
    <textarea class="notebox" id="noteBox" data-note="${id}" maxlength="${noteLength}" rows="3" ${notesLoading() ? html`readonly placeholder="${t('loading')}"` : html`placeholder="${t('notePlaceholder')}"`}></textarea>
    <p class="note-hint" id="noteStatus" role="status">${t(state.account ? 'notesPrivate' : 'notesOnDevice')}</p>`;
}

// "Where to go": the branches out of this technique, subdivided by what the next move does.
// One group is open at a time; each technique in it carries how it links from here.
function whereToGo(technique) {
  const links = (technique.links || []).filter(([target]) => findTechnique(target));
  if (!links.length) return '';
  const groups = whereGroups
    .map((group) => ({ group, list: links.filter(([target]) => groupOf(target) === group) }))
    .filter(({ list }) => list.length);
  if (!groups.some(({ group }) => group === whereGroup)) whereGroup = groups[0].group;
  const current = groups.find(({ group }) => group === whereGroup);
  const tabs = groups.map(({ group, list }) => html`<button type="button" role="tab" class="gtab" data-where-group="${group}" aria-selected="${group === whereGroup}">${groupMeta[group].icon} ${t(groupMeta[group].label)} <span class="gn">${list.length}</span></button>`);
  return html`<h3 class="grp">${t('whereTo')}</h3><div class="gpick" role="tablist" aria-label="${t('whereTo')}">${tabs}</div>
    <p class="note where-hint">${t(groupMeta[whereGroup].hint)}</p><div class="next" role="tabpanel">${current.list.map(([target, kind]) => techniqueChip(target, { tag: t(kind) }))}</div>`;
}

// Choosing a "where to go" group redraws the open technique on that group.
export function pickWhereGroup(group) {
  whereGroup = group;
  redrawPanel(`[data-where-group="${group}"]`);
}

// The next stage's techniques, subdivided by the same groups as "where to go".
function nextStageBlock(nextStage) {
  const groups = whereGroups
    .map((group) => ({ group, items: nextStage.items.filter((item) => groupOf(item.id) === group) }))
    .filter(({ items }) => items.length);
  return html`<h3>${t('nextStage')} · ${text(nextStage.name)}</h3>${groups.map(({ group, items }) => html`<p class="subg">${groupMeta[group].icon} ${t(groupMeta[group].label)}</p><div class="next">${items.map((item) => techniqueChip(item.id))}</div>`)}`;
}

const accessibilityLabels = { ak: 'accAk', bk: 'accBk', ae: 'accAe', be: 'accBe' };

// Shown only when the visitor picked an accessibility option in this browser: lets them switch a move between
// Accessible (amputee diagram + adaptation note) and Standard view.
function accessibilityToggle() {
  const profile = accessibilityProfile();
  if (!profile) return '';
  return html`<div class="marks acc-toggle" role="group" aria-label="${t('viewMode')}"><button type="button" class="chipbtn" data-accessible-view="accessible" aria-pressed="${state.accessibleView}">${t('accessibleView')} · ${t(accessibilityLabels[profile])}</button><button type="button" class="chipbtn" data-accessible-view="standard" aria-pressed="${!state.accessibleView}">${t('standardView')}</button></div>`;
}

function adaptationBlock(id) {
  const profile = accessibilityProfile();
  if (!profile || !state.accessibleView) return '';
  const note = features.adaptive?.adaptationNote(id, profile);
  if (!note) return '';
  return html`<div class="adapt-note" role="note"><h3>${t('adaptation')} · ${t(accessibilityLabels[profile])}</h3><p>${text(note)}</p></div>`;
}

function panelContent(id) {
  const { technique, module, stage, stageIndex } = findTechnique(id);
  const favorite = isFavorite(id);
  const media = state.media[id] || {};
  const drill = technique.dr ? text(technique.dr) : `${text(content.drill.b)} ${text(content.drill.a)}`.trim();
  const steps = (technique.s || []).map((pair) => html`<li>${settings.language === 'pt' ? pair[0] : pair[1]}</li>`);
  const links = whereToGo(technique);
  const nextStage = module.stages[stageIndex + 1];
  // The kids class: no free text, no "Drilling" / "Got it" to mix up with "I did it", no TV. "Show on the TV" is for admins.
  const kidsOnly = settings.audience === 'kids';
  return html`<div class="panel-top"><button type="button" class="pback" id="panelBack" ${state.panel.history.length ? '' : 'hidden'}>← ${t('back')}</button>${stepButtons(id)}<button type="button" class="close" id="panelClose" aria-label="${t('close')}">×</button></div>
    ${technique.mine ? html`<span class="mine">★ ${t('mine')}</span> ` : ''}${technique.g ? html`<span class="gtag">G</span>` : ''}
    <h2 id="panelTitle">${text(technique.n)}</h2>
    <div class="from">${text(module.title)} · ${t('stage')} ${stageIndex + 1}: ${text(stage.name)}${minBeltOf(id) ? ` · ${t('minBelt')}: ${beltName(minBeltOf(id))}` : ''}</div>
    <div class="actions panel-actions"><button type="button" class="fav-btn" data-favorite="${id}" aria-pressed="${favorite}">${heart(favorite)}${t(favorite ? 'inTree' : 'addToTree')}</button>
    <button type="button" class="chipbtn" data-share="${id}">${t('share')}</button>
    ${kidsOnly || !state.admin ? '' : html`<button type="button" class="chipbtn" data-tv>📺 ${t('showOnTv')}</button>`}<span class="status" id="shareStatus" role="status"></span></div>
    ${kidsOnly ? '' : html`<div class="marks" role="group" aria-label="${t('myProgress')}">${['learning', 'done'].map((mark) => html`<button type="button" class="chipbtn" data-progress="${id}:${mark}" aria-pressed="${progressOf(id) === mark}">${progressMarks[mark]} ${t(mark)}</button>`)}</div>`}
    ${accessibilityToggle()}
    ${videoPreview(media.video)}
    ${diagramBlock(id)}
    ${adaptationBlock(id)}
    <h3>${t('whatItIs')}</h3><p>${text(technique.d)}</p>
    ${steps.length ? html`<h3>${t('steps')}</h3><ol class="steplist">${steps}</ol>` : ''}
    ${technique.t ? html`<h3>${t('keyPoint')}</h3><p class="key-p">${text(technique.t)}</p>` : ''}
    <h3>${t('drill')}</h3><p>${drill}</p>
    ${kidsOnly ? '' : notesBox(id)}
    ${technique.g || technique.bk ? html`<p class="note">${t('bookReference')}</p>` : ''}
    ${links}
    ${nextStage ? nextStageBlock(nextStage) : ''}
    ${state.admin ? mediaControls(id, media) : ''}`;
}

// list: the techniques next and previous move through. Without one, a technique opened from outside the panel
// moves through the techniques on the page behind it; one opened from inside the panel keeps the list it had.
export function openPanel(id, { remember = true, focus = '#panelClose', list } = {}) {
  if (!findTechnique(id)) return;
  if (remember && state.panel.current && state.panel.current !== id) state.panel.history.push(state.panel.current);
  const wasOpen = panelOpen();
  const again = wasOpen && state.panel.current === id;
  if (list) state.panel.list = list;
  else if (!wasOpen) state.panel.list = techniquesIn(document.getElementById('main'));
  state.panel.current = id;
  const notesRead = readNotes();
  const markup = String(panelContent(id));
  const title = text(findTechnique(id).technique.n);
  if (!again) countTechnique(id, title);
  document.title = `${title} · ${t('title')} BJJ`;
  // The technique already showing, drawn again (the site's data arriving late, say), is left alone when nothing changed.
  // Only the notes replaced (another tab typed one, say): only the note box is filled again, so a video playing or a
  // link half typed in the sheet stays.
  if (!again || markup !== drawnMarkup) drawPanel(id, markup, again, focus);
  else {
    const box = document.getElementById('noteBox');
    if (box && !boxCurrent(id)) fillNoteBox(box, id);
    if (diagramShown(id)) showDiagram(id);
  }
  // Opening a technique adds one step to the browser's history, so the phone's back button closes it.
  // Moving between techniques inside the panel replaces that step. { panel: true } marks a step the site added.
  if (location.hash !== `#t-${id}`) {
    if (wasOpen) history.replaceState(history.state, '', `#t-${id}`);
    else history.pushState({ panel: true }, '', `#t-${id}`);
  }
  // The account's notes read (or not): the box can be typed in again, and shows them.
  notesRead.then(() => {
    const box = document.getElementById('noteBox');
    if (box && (box.readOnly !== notesLoading() || !boxCurrent(box.dataset.note))) fillNoteBox(box, box.dataset.note);
  });
}

function boxCurrent(id) {
  return boxFilled.id === id && boxFilled.epoch === notesEpoch();
}

// The box shows the note as it is now. The same text keeps the caret where it was.
function fillNoteBox(box, id, from = box) {
  const note = noteOf(id);
  const caret = from.value === note && [from.selectionStart, from.selectionEnd];
  box.value = note;
  if (caret) box.setSelectionRange(...caret);
  box.readOnly = notesLoading();
  box.placeholder = t(box.readOnly ? 'loading' : 'notePlaceholder');
  boxFilled = { id, epoch: notesEpoch() };
}

// Drawn again, the same technique keeps where the sheet was scrolled to and a note being typed: the same box,
// its focus and caret, as long as the notes were not replaced since it was filled (then a new box, with the focus).
// focus null: nobody asked for this redraw (the account or the site's data arriving), so the
// focus stays on the same control in the new sheet, or on the sheet itself, never on a button it did not choose.
function drawPanel(id, markup, again, focus) {
  const active = again && panel().contains(document.activeElement) ? document.activeElement : null;
  const typingNote = active?.id === 'noteBox' ? active : null;
  const keepBox = typingNote && boxCurrent(id);
  const same = focus === null && active && !typingNote ? sameControl(active, panel()) : null;
  const scrolled = panel().scrollTop;
  drawnMarkup = markup;
  panel().innerHTML = markup;
  const box = panel().querySelector('#noteBox');
  if (keepBox) {
    // While the account's notes are read the box can't be typed in, kept or not (js/notes.js).
    typingNote.readOnly = box.readOnly;
    typingNote.placeholder = box.placeholder;
    box.replaceWith(typingNote);
  } else if (box) fillNoteBox(box, id, typingNote || box);
  const dialog = panel();
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = again ? scrolled : 0;
  if (diagramShown(id)) showDiagram(id);
  if (typingNote) (keepBox ? typingNote : box).focus({ preventScroll: true });
  else if (focus !== null || !again) (dialog.querySelector(focus || '#panelClose') || dialog.querySelector('#panelClose')).focus();
  else if (active) {
    same?.()?.focus({ preventScroll: true });
    // Nothing the same, or it can't take the focus now (the last technique's "next", say): the sheet keeps it.
    if (!dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });
  }
}

// The control in root, once redrawn, that does what this one did: the same id, or the same data-* attributes and
// link (the same progress mark, the same technique, the same page), counted in order when several match.
// Also used for the main page (js/page.js).
export function sameControl(element, root) {
  const data = [...element.attributes].filter(({ name }) => name.startsWith('data-') || name === 'href');
  const selector = element.id ? `#${CSS.escape(element.id)}`
    : data.length ? element.localName + data.map(({ name, value }) => `[${name}="${CSS.escape(value)}"]`).join('') : '';
  if (!selector) return null;
  const at = [...root.querySelectorAll(selector)].indexOf(element);
  return () => root.querySelectorAll(selector)[at];
}

export function techniquesIn(element) {
  return [...new Set([...element.querySelectorAll('[data-technique]')].map((chip) => chip.dataset.technique))];
}

// Moving to the previous or next technique replaces the panel's step in the history, so Back still closes it.
export function stepPanel(step) {
  const { list, current } = state.panel;
  const target = list.includes(current) && list[list.indexOf(current) + step];
  if (target) openPanel(target, { remember: false, focus: `[data-step="${step}"]:not(:disabled)` });
}

// Redraws the open technique; focus says which button keeps the keyboard focus, null where it already is.
export function redrawPanel(focus = '[data-favorite]') {
  if (state.panel.current) openPanel(state.panel.current, { remember: false, focus });
}

export function panelBack() {
  if (state.panel.history.length) openPanel(state.panel.history.pop(), { remember: false });
}

let backing = false;

// True when a rapid close -> reopen happened before closePanel()'s async history.back() settled.
export function reclaimPendingBack() {
  if (!backing) return false;
  backing = false;
  if (!panelOpen() || !state.panel.current) return false;
  history.pushState({ panel: true }, '', `#t-${state.panel.current}`);
  return true;
}

// fromHistory: the back button (or another link) already left the technique's step in the history.
// The keyboard focus goes back to the technique on the page, where there is one.
export function closePanel({ fromHistory = false } = {}) {
  const closedId = state.panel.current;
  const chip = closedId && document.querySelector(`main [data-technique="${CSS.escape(closedId)}"]`);
  stopDiagramPreview(closedId);
  state.panel = { current: null, history: [], list: [] };
  if (panel().open) panel().close();
  const viewHeading = document.getElementById('main')?.querySelector('h2')?.textContent?.trim() || '';
  document.title = viewHeading ? `${viewHeading} · ${t('title')} BJJ` : `${t('title')} BJJ`;
  chip?.focus();
  if (fromHistory) { backing = false; return; }
  // A technique opened from a shared link has no step of ours to go back to: going back would leave the site.
  if (history.state?.panel) { backing = true; history.back(); }
  else history.replaceState(null, '', `#${state.view}`);
}

export function panelOpen() {
  return Boolean(panel()?.open);
}

// Native Escape fires 'cancel' synchronously (closing cleanly before the next keypress); closedby="any" backdrop
// dismiss fires 'close'. Both sync state, history and keyboard focus.
panel()?.addEventListener('cancel', (event) => {
  event.preventDefault();
  if (state.panel.current) closePanel();
});
panel()?.addEventListener('close', () => {
  if (state.panel.current) closePanel();
});

export const typing = (element) => element.matches?.('input, textarea, select, [contenteditable]');

// Swiping an open technique left or right moves to the next or previous one.
let swipeStart = null;
// The sheet can redraw under the finger (a diagram arrives, say). A touch keeps reporting to the element it began on,
// even once that element has left the page, so the end of the swipe is listened for there, not on the sheet.
panel().addEventListener('touchstart', (event) => {
  if (event.target.closest?.('.step-stage')) { swipeStart = null; return; }
  swipeStart = event.touches.length === 1 && !typing(event.target) ? event.touches[0] : null;
  if (swipeStart) event.target.addEventListener('touchend', swipeEnd, { once: true, passive: true });
}, { passive: true });
function swipeEnd(event) {
  if (!swipeStart) return;
  const end = event.changedTouches[0];
  const across = end.clientX - swipeStart.clientX;
  const down = end.clientY - swipeStart.clientY;
  swipeStart = null;
  if (Math.abs(across) > 60 && Math.abs(across) > 2 * Math.abs(down)) stepPanel(across < 0 ? 1 : -1);
}
