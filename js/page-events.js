import { saveDiagram, saveMinBelt } from './firebase-media.js';
import { state } from './state.js';
import { t } from './strings.js';
import { closeMenus, openedMenu, moveInMenu } from './nav.js';
import { redrawPanel, closePanel, panelOpen, stepPanel, pickWhereGroup, typing } from './panel.js';
import { diagramZoomOpen, stepDiagram } from './diagram.js';
import { changeNote } from './notes.js';
import { shrinkImage } from './media.js';
import { features } from './features.js';
import { $, drawn, adoptMain, render, search, route, keepFirstPage } from './page.js';
import { clickActions, changeMedia } from './actions.js';

// The site's page listening: clicks, changes, typing, keys, the menus' focus and the address. Set up once, when
// js/app.js loads.

// A tap outside an open menu only closes it; it doesn't also press what is under the finger.
// Noted on pointerdown, because the focus leaving the menu closes it before the click arrives.
let closingTap = false;
const outsideMenus = (target) => !target.closest('[role="menu"], [aria-haspopup="menu"]');
document.addEventListener('pointerdown', (event) => { closingTap = Boolean(openedMenu()) && outsideMenus(event.target); });
document.addEventListener('pointercancel', () => { closingTap = false; });

document.addEventListener('click', (event) => {
  const dismiss = closingTap;
  closingTap = false;
  // detail is 0 for a click made with the keyboard.
  if (dismiss && event.detail) {
    closeMenus();
    event.preventDefault();
    return;
  }
  if (outsideMenus(event.target)) closeMenus();
  for (const [selector, action] of clickActions) {
    const element = event.target.closest(selector);
    if (element) { action(element); return; }
  }
});

document.addEventListener('change', (event) => {
  if ($('main').contains(event.target)) drawn.delete($('main'));
  const id = event.target.dataset?.diagramFile;
  if (id && event.target.files[0]) {
    changeMedia(id, 'diagram', async () => { await saveDiagram(id, await shrinkImage(event.target.files[0])); return true; });
    return;
  }
  const minBeltId = event.target.dataset?.minBelt;
  if (minBeltId) {
    changeMedia(minBeltId, 'minBelt', async () => { await saveMinBelt(minBeltId, event.target.value); return event.target.value || null; });
    return;
  }
  if (features.coach?.designer.designerChange(event.target, render)) return;
  const redraw = features.coach?.lesson.changeLesson(event.target);
  if (redraw === true) render();
  else if (redraw === false) features.coach.lesson.redrawPlan();
});

document.addEventListener('input', (event) => {
  if (event.target.id === 'search') search(event.target.value);
  if (event.target.dataset.note) changeNote(event.target.dataset.note, event.target.value);
  if (features.coach?.designer.designerInput(event.target)) adoptMain();
});

// The notes were replaced other than by typing here (another tab, forgotten): an open note box shows them now.
document.addEventListener('notes-changed', () => redrawPanel(null));

document.addEventListener('note-not-saved', (event) => {
  const box = $('noteBox');
  if (box?.dataset.note === event.detail) $('noteStatus').textContent = t('noteNotSaved');
});

document.addEventListener('keydown', (event) => {
  // The TV sheet and zoomed diagram are <dialog> elements: Escape closes them by itself, and nothing behind them.
  if ($('tvSheet').open) return;
  if (diagramZoomOpen()) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      stepDiagram(event.key === 'ArrowRight' ? 1 : -1);
    }
    return;
  }
  const menuOpen = Boolean(openedMenu());
  if (menuOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    event.preventDefault();
    moveInMenu(event.key === 'ArrowDown' ? 1 : -1);
    return;
  }
  if (!menuOpen && panelOpen() && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !typing(event.target)) {
    const tab = event.target.closest?.('[role="tab"][data-where-group]');
    if (tab) {
      const tabs = [...tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]')];
      const next = tabs[(tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      event.preventDefault();
      if (next) pickWhereGroup(next.dataset.whereGroup);
      return;
    }
    event.preventDefault();
    stepPanel(event.key === 'ArrowRight' ? 1 : -1);
    return;
  }
  if (event.key !== 'Escape') return;
  if (menuOpen) closeMenus(true);
  else if (panelOpen()) { event.preventDefault(); closePanel(); }
  else if (state.search) search('');
});

// Fallback for Safari where <dialog closedby="any"> is not yet supported: require press and release outside
// the dialog box so dragging a text selection onto the backdrop does not dismiss it.
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (event, dialog) => {
    const r = dialog.getBoundingClientRect();
    return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (event) => { pressedOutside = outside(event, dialog); });
    dialog.addEventListener('pointerup', (event) => { if (pressedOutside && outside(event, dialog)) dialog.close(); });
  }
}

// Tabbing out of a menu closes it.
document.addEventListener('focusout', (event) => {
  const menu = event.target.closest?.('[role="menu"]');
  const to = event.relatedTarget;
  if (menu && to && !menu.contains(to) && to.getAttribute('aria-controls') !== menu.id) closeMenus();
});
// The person has started using the page: a week arriving from now on no longer replaces the first page.
for (const type of ['pointerdown', 'keydown', 'wheel', 'focusin', 'hashchange']) {
  window.addEventListener(type, keepFirstPage, { capture: true, passive: true });
}
window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => features.kids?.followKidsOnReturn(render));
// A Google photo that doesn't load leaves the letter under it showing.
document.addEventListener('error', (event) => { if (event.target.matches?.('#account img')) event.target.remove(); }, true);
