import { html } from './html.js';
import { state } from './state.js';
import { t } from './strings.js';
import { intro } from './views.js';
import { deleteAccountData, deletionDone, closeDeletionNote } from './delete-data.js';
import { leaveAccount, clearThisBrowser, clearAccessibility, useAccount } from './settings.js';
import { forgetCookieChoice } from './analytics.js';

// The privacy page (#privacy): what is kept, who sees it, and "Delete my data". Keep its words true to the code:
// firestore.rules says who can read what, js/settings.js and js/notes.js what is kept, js/analytics.js what is counted.
const sections = ['SignedOut', 'Kept', 'Who', 'Kids', 'Notes', 'Accessibility', 'Where', 'Ads', 'Stats', 'Storage'];

// state.deleting: '' | 'ask' | 'working' | 'deleted' | 'cleared' | 'failed'
function deleteBlock() {
  const signedIn = Boolean(state.account);
  const status = { working: 'deleting', deleted: 'deleted', cleared: 'cleared', failed: 'deleteFailed' }[state.deleting];
  const controls = state.deleting === 'ask'
    ? html`<div class="confirm" role="alert"><span>${t(signedIn ? 'deleteQuestion' : 'clearQuestion')}</span><button type="button" class="primary" data-delete-data="yes">${t('yesDelete')}</button><button type="button" class="chipbtn" data-delete-data="no">${t('cancel')}</button></div>`
    : html`<div class="actions"><button type="button" class="chipbtn" data-delete-data="ask" ${state.deleting === 'working' ? 'disabled' : ''}>${t(signedIn ? 'deleteMyData' : 'clearThisBrowser')}</button><span class="status" id="deleteStatus" role="status">${status ? t(status) : ''}</span></div>`;
  return html`<section class="card privacy-part"><h3>${t('privacyDeleteTitle')}</h3><p>${t(signedIn ? 'privacyDelete' : 'privacyDeleteLocal')}</p>${controls}</section>`;
}

export function privacyView() {
  return html`${intro(t('privacy'), t('privacyLead'))}<div class="privacy">${sections.map((name) => html`<section class="card privacy-part"><h3>${t(`privacy${name}Title`)}</h3><p>${t(`privacy${name}`)}${name === 'Kids' ? ` ${t('kidsOwnAccount')}` : ''}</p></section>`)}${deleteBlock()}</div>`;
}

// Signed in: the notes, the account's settings and the sign-in record are deleted, which signs out and clears this browser.
// Signed out: only this browser holds anything, so it is cleared.
// Either way the cookie choice is forgotten (the bar asks again), so a "Reject" never quietly turns into a yes.
async function deleteEverything(render) {
  forgetCookieChoice();
  clearAccessibility();
  closeDeletionNote();
  if (!state.account) {
    clearThisBrowser();
    state.deleting = 'cleared';
    render();
    return;
  }
  state.deleting = 'working';
  render();
  const account = state.account;
  leaveAccount();
  try {
    await deleteAccountData(account.uid);
    state.deleting = 'deleted';
  } catch (error) {
    console.error(error);
    state.deleting = 'failed';
    // Back to saving to the account, so nothing is quietly kept on this device only (and nothing is deleted later by
    // itself). Once the settings are gone, nothing is saved again: pressing "Delete my data" again finishes the job,
    // and so does this account's next visit or sign-in here (js/delete-data.js).
    if (!error.settingsDeleted) {
      deletionDone();
      await useAccount(account);
    }
  }
  render();
}

export function privacyActions(render) {
  return [['[data-delete-data]', (el) => {
    const answer = el.dataset.deleteData;
    if (answer === 'yes') {
      deleteEverything(render).then(() => document.querySelector('[data-delete-data="ask"]')?.focus());
      return;
    }
    state.deleting = answer === 'ask' ? 'ask' : '';
    render();
    // Not under the phone's bottom bar.
    if (answer === 'ask') document.querySelector('.privacy .confirm')?.scrollIntoView({ block: 'center' });
    document.querySelector(answer === 'ask' ? '[data-delete-data="no"]' : '[data-delete-data="ask"]')?.focus();
  }]];
}
