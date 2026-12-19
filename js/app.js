import { content, loadContent } from './content.js';
import { html } from './html.js';
import { startFirebase, onAccountChange, isAdmin, loadWeek, lastSeen } from './firebase.js';
import { loadMediaState } from './firebase-media.js';
import { applyTheme, settings, useAccount, accessibilityProfile } from './settings.js';
import { state, startTvMode, tvScreenAsked } from './state.js';
import { t } from './strings.js';
import { redrawPanel, panelOpen } from './panel.js';
import { stopDiagramPreview, closeDiagramZoom } from './diagram.js';
import { awaitAccount } from './notes.js';
import { weekOn, localDate } from './week.js';
import { startAnalytics, onCookieChoiceChange, holdCountingFor, classKnown } from './analytics.js';
import { features, loadCoachTools, loadKidsFeature, loadAdaptiveFeature, loadStylesheet } from './features.js';
import { $, isPage, firstPage, renderHeader, renderCookieBar, render, route } from './page.js';
import './page-events.js';

// Starts the site: the curriculum, then the database and the account, which arrive while the page is used
// (js/page.js draws it, js/actions.js and js/page-events.js answer the person).

async function syncKids() {
  if (settings.audience === 'adult') {
    state.approvals = null;
    return;
  }
  const kids = features.kids || await loadKidsFeature().catch(() => null);
  if (kids) await kids.followKids();
}

let accountTurn = 0;
async function accountChanged(user) {
  const turn = ++accountTurn;
  // Signed out: no coach's tools from now on. Another account: its own admin answer is awaited.
  if (!user) {
    state.admin = false;
    stopDiagramPreview();
    closeDiagramZoom();
  } else if (user.uid !== state.account?.uid) state.adminKnown = false;
  state.account = user;
  holdCountingFor(user);
  const known = await useAccount(user);
  if (turn !== accountTurn) return;
  const admin = user ? await isAdmin(user.email) : false;
  if (turn !== accountTurn) return;
  if (admin) await loadCoachTools().catch((error) => console.error(error));
  if (turn !== accountTurn) return;
  state.admin = admin;
  state.adminKnown = true;
  if (!user || known) classKnown();
  await syncKids();
  if (turn !== accountTurn) return;
  if (!isPage(state.view)) state.view = firstPage();
  render();
  redrawPanel(null);
}

// site/week as stored: a prepared next week takes over on its start date, and an older manual class falls back
// to the repeating weekly schedule (unless paused), by this browser's own date.
function useWeek(stored) {
  ({ week: state.week, previous: state.weekBefore } = weekOn(stored, localDate(), content.schedule));
}

function useMedia(stored) {
  state.media = stored?.techniques || {};
  state.diagramsHidden = Boolean(stored?.diagramsHidden);
}

async function start() {
  applyTheme();
  startTvMode();
  if (tvScreenAsked()) {
    const fonts = document.getElementById('fontsCss');
    const waitFonts = fonts && !fonts.sheet
      ? new Promise((done) => { fonts.addEventListener('load', done, { once: true }); fonts.addEventListener('error', done, { once: true }); })
      : Promise.resolve();
    if (fonts) fonts.media = 'all';
    const [, { startTvScreen }] = await Promise.all([loadStylesheet('css/tv.css'), import('./tv-screen.js'), waitFonts]);
    if (document.fonts?.load) {
      await Promise.race([
        Promise.all(['700 16px "Barlow Condensed"', '400 16px "Inter"', '600 16px "Inter"'].map((f) => document.fonts.load(f))).catch(() => {}),
        new Promise((done) => setTimeout(done, 2000)),
      ]);
    }
    return startTvScreen();
  }
  try {
    // The kids' challenges and adaptive cues only when picked: nothing extra loaded on ordinary visits.
    const load = [loadContent(), syncKids()];
    if (accessibilityProfile()) load.push(loadAdaptiveFeature().catch(() => null));
    await Promise.all(load);
  } catch (error) {
    $('main').innerHTML = html`<p class="intro" role="alert">${t('loadFailed')}</p>`;
    throw error;
  }
  // The last copy this browser saw shows at once; a newer one replaces it below.
  useWeek(lastSeen('week'));
  useMedia(lastSeen('media'));
  awaitAccount(true);
  route();

  state.online = await startFirebase();
  if (!state.online) {
    // Nobody signs in without Firebase, so nobody is an admin: a coach's page goes to the first page.
    state.adminKnown = true;
    if (!isPage(state.view)) {
      state.view = firstPage();
      render();
    }
    awaitAccount(false);
    redrawPanel(null);
    return;
  }
  onCookieChoiceChange(renderCookieBar);
  startAnalytics();
  renderHeader();
  renderCookieBar();
  onAccountChange(accountChanged);
  const [week, media] = await Promise.all([loadWeek().catch(() => null), loadMediaState()]);
  useWeek(week);
  useMedia(media);
  if (state.week && (location.hash === '#semana' || (!location.hash && firstPage() === 'semana'))) state.view = 'semana';
  if (!isPage(state.view)) state.view = firstPage();
  render();
  if (panelOpen()) redrawPanel(null);
}

start();
