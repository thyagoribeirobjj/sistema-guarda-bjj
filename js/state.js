// What the page is showing right now. The site's code changes it (mostly js/page.js and js/actions.js), then calls
// render().
export const state = {
  view: '',
  search: '',
  week: null,
  // weekBefore: the class a prepared week replaced today, shown first among past weeks (js/week.js).
  weekBefore: null,
  pastWeeks: null,
  pastWeeksStatus: '',
  media: {},
  diagramsHidden: false,
  online: false,
  account: null,
  admin: false,
  // Whether the admin answer for the account has arrived (or there is no account to ask about): until then a coach's
  // page waits instead of sending the person to the first page.
  adminKnown: false,
  treeOrder: 'tree',
  confirmEmptyTree: false,
  beltFilter: '',
  // When an accessibility profile is picked in this browser, moves open in Accessible view by default.
  accessibleView: true,
  deleting: '', // "Delete my data" on the privacy page
  // The coaches' answers to the kids' challenges of the person signed in (js/kids.js): null until read.
  approvals: null,
  approvalsOf: null,
  // list: the techniques the panel's previous and next move through.
  panel: { current: null, history: [], list: [] },
};

// Pages: #curriculum, #fund, #top… (the parts of the fight), #semana, #meu (my tree), #kids, #lesson, #method, #privacy. A technique: #t-<id>.
export function readHash() {
  const hash = location.hash.replace(/^#/, '');
  const technique = /^t-(.+)$/.exec(hash);
  return technique ? { technique: technique[1] } : { view: hash };
}

export function tvScreenAsked() {
  return new URLSearchParams(location.search).has('tv') && location.hash === '#screen';
}

export function startTvMode() {
  document.documentElement.classList.toggle('tv', new URLSearchParams(location.search).has('tv'));
}
