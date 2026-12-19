# Sistema Guarda: how to work in this repo

A bilingual (PT/EN) jiu-jitsu curriculum site for Gracie Sports Fairfield, live at https://sistemaguarda.com.
The owner, Thyago, is a coach, not a programmer. Explain changes in plain words and show him the result.
This file is for every coding agent: `AGENTS.md` is a link to it, so edit `CLAUDE.md` only.

## Stay in sync with `main`

Other people and agents work in this repo too, and everything merged into `main` goes live. GitHub enforces this
(`docs/main-ruleset.json`): changes reach `main` only through a pull request, and only after the tests pass on a
branch that's up to date with `main`. Nobody can push to `main` directly or force-push it.

1. **Start from the latest `main`:** `git switch main && git pull --rebase origin main`, then
   `git switch -c <short-name>`. Read the files you're about to change *after* pulling.
2. **Open a pull request:** run `npm test`, push the branch, `gh pr create --fill`. The tests run on it.
3. **If GitHub says the branch is out of date** (someone merged first): `gh pr update-branch --rebase`, or
   `git pull --rebase origin main` and push. Then the tests run again on top of their work.
4. **Merge** once the tests pass: `gh pr merge --squash --delete-branch`. The site publishes about 5 minutes later: the tests run once more
   first (the last ten deploys took 2½ to 6 minutes from the merge).

If an update brings changes to files you edited, keep both: merge the other work in, never overwrite it, and
never "fix" a conflict by replacing a whole file with your copy.

## How the code should read

- **Plain words.** Name things for what they are: `techniquePage`, `saveWeek`, `favorites`. No abbreviations
  (`it`, `M`, `pd`), no clever one-liners. Someone new should follow any function on first read.
- **Few comments.** Only where the reason isn't obvious from the code. Never narrate what a line does.
- **Reuse before you write.** Look for an existing piece first: `techniqueChip`, `intro` (and, inside the file,
  `stageBlock`, `gameCard`) in `js/views.js`; `field` in `js/admin-page.js`; `.tech`, `.stage`, `.card`, `.field`, `.pill`, `.chipbtn` in `css/app.css`.
  If you write the same markup twice, make it a small function.
- **Templates, not string-building.** All markup goes through the `html` tag from `js/html.js`:
  `` html`<b>${text(technique.n)}</b>` ``. It escapes every value, which is what keeps the site safe.
  Never assign plain strings built from data to `innerHTML`.
- **Small files.** Keep each file under about 300 lines; split by page or feature when it grows.
- **Small changes.** Edit the piece that needs to change. Never replace a whole page or file in one go, and never
  copy data into the HTML: other people's work (sign-in, favorites, the database) lives in the same files.
- **No build step, no framework, no npm packages in the site.** Plain HTML, CSS and ES modules. The only
  outside code is the Firebase SDK, loaded from Google's CDN at the version pinned in `js/firebase.js`.

## Where things live

| Path | What it is |
|---|---|
| `index.html`, `admin.html` | Markup only, plus the icon and share-preview tags (`index.html` also preloads `data/content.json`, `data/curriculum.json`, `data/schedule.json` and the core boot modules via `modulepreload`, loads Google Fonts non-render-blockingly via `media="print"` activated in `js/theme.js` so CSP stays strict, and loads `css/kids.css` and `css/tv.css` on demand via `js/features.js`; `js/theme.js` applies the saved theme before first paint without an inline script). The header is the logo, title, `<search>`, PT/EN and the account button, preceded by a skip link. `index.html` has empty slots the navigation fills (`#sidebar`, `#bottomBar`, `#switcher`) and native `<dialog>` modals (`#panel`, `#tvSheet`, `#diagramZoom`); `admin.html` keeps its own two-link tab strip ("← Site", "Admin"). |
| `robots.txt` | Tells crawlers what they may visit. Search engines (Google, Bing, DuckDuckGo) may list the pages, but not `/data/` or `admin.html`; AI training, AI search and AI assistant crawlers are refused by name; `Content-Signal` (contentsignals.org) says search yes, AI training and AI answers no. **To refuse another AI crawler,** add one `User-agent: <its name>` line to the first group (the list at github.com/ai-robots-txt/ai.robots.txt is a good source); never add a search engine's own crawler (`Googlebot`, `Bingbot`, `DuckDuckBot`, `Applebot`) or `facebookexternalhit` (link previews). The same wish is in the `robots` meta tag of `index.html` and `admin.html` (`noai, noimageai`; the admin page also `noindex`) and in the `X-Robots-Tag` headers in `firebase.json` (`noindex` too for `/data/**` and `admin.html`; never on the main page). |
| `img/` | `logo.svg` (the logo and browser icon), `icon-180.png` (phone home screen), `share.png` (the 1200×630 picture shown when a link is shared). |
| `css/theme.css` | Every color and font: dark (the default), light, and four more themes people pick in the account menu. A new theme is one block here plus its name in `themes` (`js/content.js`, beside the belts), its label in `js/strings.js` and its name in `firestore.rules` (`tests/rules-lists.mjs` fails until it is there). **The only file with color values**, apart from the logo and the `theme-color` tag's first-paint default (`applyTheme()` sets it from `--surface`). |
| `css/app.css` | Components (and the admin page's tab strip). Uses the theme's variables (`var(--ink)`) only. On touch screens (`pointer: coarse`) everything people tap is at least 44px tall, and inputs are 16px so phones don't zoom in. |
| `css/admin.css` | The admin page only (`admin.html`): this week or next week, the "Chosen" row of the week's techniques, the Diagrams visibility section and the Students list (folds with an arrow). |
| `css/kids.css` | The kids' class: "I train in", the kids' belts, the Kids page and the coach's answers (both pages). |
| `css/tv.css` | The games on the TV: the TV screen, the coach's phone remote and the game designer. |
| `css/nav.css` | The site's navigation and page layout (`index.html` only): the bottom bar and part switcher under 900px, the sidebar from 900px. |
| `js/app.js`, `js/page.js`, `js/actions.js`, `js/page-events.js`, `js/features.js`, `js/theme.js` | Starts the site (`app.js`: the content, the database, the account); `theme.js` applies the saved theme before first paint and activates the non-blocking font sheet without inline scripts; `features.js` loads coach tools, TV, kids, adaptive and privacy code/stylesheets (`css/kids.css`, `css/tv.css`) on demand so ordinary adult visits never download them; `page.js` draws the page (header, search box, navigation, the page, document title) and follows links (`#curriculum`, `#top`, `#t-top-base`); `actions.js` is what each button does; `page-events.js` listens for clicks, typing, keys and the address. |
| `js/nav.js` | The navigation, described once (see Navigation below), and the menus (the account menu and the part switcher). |
| `js/account.js` | The header's account button (`#account`, the person's Google photo) and its menu (`#accountMenu`): sign in or out, "I train in", the belt and theme pickers, privacy, Cookies and, for admins only, the Coach section with "Show on the TV" at its foot. The button always shows; without Firebase (a local preview) the menu has no sign-in and nobody is an admin. |
| `js/views.js` | The pages: Curriculum home, this week (and past weeks), each part of the fight, my tree (favorites), method; and the search results. |
| `js/panel.js`, `js/diagram.js`, `js/adaptive.js` | The technique panel: details, share, video, diagram (single uploaded image or interactive step-by-step viewer with PT/EN captions, all-steps view, zoom, and admin hide/preview controls in `js/diagram.js`), what it is, steps, drill, then notes; "where to go" links, next stage; admins attach media, hide or show diagrams and set a minimum belt here (saving keeps the sheet where it was, at "Saved"). When a visitor picks a browser-only unilateral accessibility option (`ak`, `bk`, `ae`, `be`), the panel shows an Accessible / Standard toggle, loads `diagrams/{id}--{profile}` when available (falling back to `diagrams/{id}`), and lazy-loads bilingual adaptation notes from `data/adaptive.json` via `js/adaptive.js`. With Kids class it has no notes box and no "Drilling" / "Got it"; "Show on the TV" is there for admins only (never with Kids class). Its top row (back, previous / next, close) stays at the top of the sheet while it scrolls. Previous / next (buttons, arrow keys, swiping) move through the list it was opened from; closing gives the keyboard focus back to the technique on the page. Opening it adds one step to the browser history and moving replaces it, so a phone's back button closes it in one press. |
| `js/kids.js`, `js/kids-progress.js`, `js/kids-coach.js`, `js/strings-kids.js` | The kids' class (see Kids below): the Kids page and "I did it"; the game's rules without a page (statuses, XP, levels, which worlds are open; tested in `tests/kids.test.js`); the coach's "Approve" / "Try again" in the Students list; their labels. |
| `js/notes.js` | Each person's private notes on techniques: in this browser, and in `users/{uid}/private/notes` once signed in (read the first time a technique opens, saved one note at a time). Another tab of the same browser shows a change at once. |
| `js/media.js` | YouTube links and player, and shrinking a diagram before it's saved. |
| `js/lesson.js` | The lesson builder (admins only). Its choices are saved in `settings.lesson` (the game by its id). |
| `js/plan.js` | A lesson plan's timed blocks and its game, from the lesson builder's choices; the list of games (the curriculum's and the coaches'). Used by the lesson builder and the TV. |
| `js/tv.js` | "Show on the TV" (admins only; the sheet: casting, mirroring, the TV's browser, the game clock's address) and `?tv`, the site in large type (for anyone: a TV never signs in). |
| `js/game-clock.js`, `js/tv-code.js`, `js/qr.js` | The games on the TV (see below): the clock's rules, a game's limits, carrying the clock over when a game changes (all tested in `tests/game-clock.test.js`), the TV's pairing code, and the QR square (`tests/qr.test.js`). |
| `js/tv-screen.js`, `js/tv-screen-view.js`, `js/tv-list.js`, `js/tv-show.js` | The TV screen (`/?tv#screen`): the pairing code, then the game; `tv-show.js` builds what a TV session names into the clock's steps, the same on the TV and the phone. `js/tv-list.js` sizes a lesson plan's techniques block to the screen (`fitList()`) and turns its pages (`turnPage()`). |
| `js/remote.js`, `js/remote-view.js`, `js/remote-ask.js`, `js/remote-time.js`, `js/remote-phone.js` | The coach's phone remote, "Run on the TV" (`admin.html#tv`): `remote-view.js` its markup, `remote-ask.js` Restart, End and Show asking first while a game is under way, `remote-time.js` the gap between the phone's clock and the database's, `remote-phone.js` what the phone keeps (its TVs, the screen kept on, "No internet connection"). |
| `js/designer.js`, `js/coach-games.js`, `js/tv-follow.js` | The game designer (admins, in the lesson builder) and the coaches' own games (`site/games`), read only when they are needed; `tv-follow.js` hands a saved game to the TVs showing it and deletes old sessions. |
| `js/admin.js`, `js/admin-week.js`, `js/admin-week-view.js`, `js/admin-saving.js`, `js/admin-diagrams.js`, `js/admin-page.js` | The admin page: `admin.js` starts it and follows the account; `admin-week.js` sets this week's class, or prepares next week's with a start date (its own words: "shows from its start date", never "on the site now"), or starts from a past week; a week needs at least one technique (`admin-week-view.js`: the parts of its form that only show what they are given, and the "Chosen" row above the list of techniques, each with a ✕; `admin-saving.js`: switching a prepared week, translating, filing the old week); `admin-diagrams.js` shows or hides diagrams en masse (`site/media.diagramsHidden`) or per move (`techniques.<id>.diagramHidden`) with on-demand step previews; `admin-page.js` the markup they share. A new week moves the last one into past weeks. |
| `js/week.js` | Decides which class is "this week" on a given day (a prepared week takes over on its start date; an older manual class falls back to the repeating weekly schedule in `data/schedule.json` unless `autoRotate: false`) and what the admin page writes when it does. Tested in `tests/week.test.js`. |
| `js/students.js`, `js/roster.js` | The admin page's Students section (read only when the coach taps "Show students"); `roster.js` counts, sorts, finds and groups (tested in `tests/roster.test.js`). Never shows notes. |
| `js/privacy.js`, `js/delete-data.js` | The privacy page (`#privacy`) and "Delete my data"; `delete-data.js` remembers a press until it is done and finishes one that was cut off. Its words must stay true to the code and `firestore.rules`. |
| `js/analytics.js` | Visitor statistics (Google Analytics, through Firebase) and the cookie bar. See Statistics and cookies below. |
| `js/strings.js` | Every button and label, in PT and EN (the kids' in `js/strings-kids.js`, the games on the TV's in `js/strings-tv.js`, newer coach's tools' labels in `js/strings-coach.js`). |
| `js/settings.js` | Each person's language, theme, class ("I train in"), belt, favorites, progress ("Drilling" / "Got it" per move), the class last seen on This week, a kid's claims and lesson builder choices. The lists of themes, belts, classes and accessibility profiles are in `js/content.js`. The unilateral accessibility choice (`sg-accessibility`) is strictly browser-only: never written to `users/{uid}`, never sent to Analytics, and cleared by "Clear this browser" and "Delete my data". |
| `js/firebase.js`, `js/firebase-media.js`, `js/firebase-tv.js` | Sign-in and **every** database call (videos, diagrams, minimum belts and the translator in `firebase-media.js`, the games on the TV's in `firebase-tv.js`). Nothing else talks to Firebase (it also hands `js/analytics.js` the Analytics id and loads its code). For `tests/signed-in.mjs` only, a page opened from this computer with `?emulators=<made-up person>` uses the local emulators and signs that person in (`&firestore=<port>&auth=<port>`: the emulators' ports, 8080 and 9099 when left out; `&analytics=<made-up id>` also switches Google Analytics on, answered by the test); the published site never does (`npm run smoke:real` checks it). |
| `js/content.js`, `js/state.js` | Loads the curriculum and searches it (names first, then descriptions, key points, drills and steps); tracks which page and technique are showing. |
| `data/content.json` | The guard modules (top, bottom), drills and the method. Each game also has what the TV clock runs: `start`, `top` and `bottom` (how each side wins), `parts` (`label`, `seconds`, `say`), `rounds`, `rest`, `ready`, `switch`. |
| `data/curriculum.json` | The other parts of the fight, their order (`moduleOrder`) and the "where to go" links (`nx`). |
| `data/kids.json` | The kids' worlds (`mark` is the world's emoji; `alwaysOpen`), challenges (task, XP and the site's technique ids in `techniques`) and XP levels. Read only for the kids class or both. |
| `data/schedule.json` | The 16-week bilingual repeating curriculum schedule (`anchor` Monday + `weeks` array of `{ title, note, techniques }`) used as automatic fallback when no fresh coach-saved week is active for the current Mon–Sun week. |
| `data/adaptive.json` | Bilingual PT/EN adaptation cues for all 197 techniques across unilateral limb profiles (`ak`, `bk`, `ae`, `be`). Lazy-loaded only when a visitor picks an accessibility option. |
| `firestore.rules` | Who can read and change what in the database. |
| `js/translation.js` | Decides, on the admin page, which fields to translate, keep or ask about (see Translation). |
| `tests/` | `content.test.js` checks the curriculum; `translation.test.js` checks those translation decisions; `week.test.js` and `roster.test.js` check next week and the students list; `rules.test.js` checks the database rules (with `rules-tv.mjs`: the games on the TV, and `rules-lists.mjs`: the themes, belts, classes, game limits and a TV session's fields, taken from the site's code); `html.test.js` checks the `html` tag's escaping; `game-clock.test.js` and `qr.test.js` check the game clock, the TV's code and the QR square; `kids.test.js` the kids' game; `wording.test.js` that no text assumes a person's gender; `smoke.mjs` uses the site in a real browser, signed out, so with no coach's tools (with `smoke-kids.mjs`, `smoke-usability.mjs`: a part's chips, search order and the technique sheet, and `smoke-tv.mjs`: the TV screen's layout for every game and the techniques block); `signed-in.mjs` uses it signed in (with `signed-in-coach.mjs`: the Coach section, the lesson builder, method and "Show on the TV" as an admin and none of it for a student, the sheet's admin controls and the week form, and `signed-in-tv.mjs`: TVs and coaches' phones), as made-up students and a coach, against local copies of sign-in and the database; both answer Google Analytics themselves (`analytics-fake.mjs`) and share `step()` and `until()` (`browser.mjs`: a failed step says where in `tests/` it failed, what it was waiting for, and an assert's actual and expected values); `nightly.mjs` checks the published site every night. |
| `docs/translator.gs` | A copy of the translator that runs in the site's Google account (see Translation). |

## Navigation

Four groups: **This week** (`#semana`, only when there is a week), **Curriculum** (`#curriculum`, a card per part of
the fight, and each part: `#fund`, `#top`…), **My tree** (`#meu`) and **Coach** (`#lesson`, `#method` and Admin). The Coach section, its pages and every
"Show on the TV" are for admins only (signed in and on the `admins` list, the answer the site already gets when the
account arrives: no extra read). Signed out or as a student none of it is drawn, and a link to `#lesson` or `#method`
goes to the first page, as an unknown link does; while a signed-in person's admin answer is still on its way, such a
link waits for it (`isPage()` in `js/page.js`, `state.adminKnown`), so an admin's bookmark opens, also on a reload.
The TV screen (`/?tv#screen`) and `?tv` stay open to anyone. Without a week the site opens on Curriculum.
The week often arrives a moment after the page shows: it turns an untouched first page into This week, but once the person
has done anything (a tap, a key, a scroll, the search box, a link or Back) the first page stays the one they saw and This
week just appears in the navigation (`firstPage()` in `js/page.js`).

- **One description.** `students` and `coach` in `js/nav.js` list the entries. The bottom bar, the sidebar and the
  account menu's Coach section are all drawn from them; never write a navigation link by hand.
- **Phones and tablets (under 900px):** a bar fixed to the bottom (This week, Curriculum, My tree, Search). Inside a
  part, a slim bar stuck to the top: "‹ Curriculum" and the part's name, which opens a menu of every part. For admins,
  the Coach section is at the foot of the account menu. `main` has bottom padding so nothing sits under the bar; the technique panel covers it.
- **Desktop (900px and wider):** a sidebar left of the page, the parts listed under Curriculum (folding them away is
  remembered in this browser, `sg-nav-parts`), and for admins Coach at the bottom. The admin answer often arrives after the account: the Coach section then adds
  itself below everything else in the sidebar and in an open account menu (which stays open), so nothing moves.
- **A new part of the fight** is only content (see below): Curriculum, the sidebar and the switcher list `content.order`.
- **A new coach tool:** one entry in `coach` (`js/nav.js`, which makes its page admins only), its page function in
  `pages` (`js/page.js`), its label in `js/strings.js`, and `intro(title, lead, '', t('coach'))` so the page shows the
  "Coach" line above its title.
- Every page has its own link (`#<view>`); old links keep working, so never rename a view.
- **Privacy** (`#privacy`) is linked from the foot of the sidebar and the account menu (with "Signing in lets your coaches
  see your progress" under the sign-in button). Change its words whenever what is kept, or who can read it, changes.

## Text

- Curriculum wording goes in the `data/` files. Button and label wording goes in `js/strings.js`.
- Every text has both languages: `{ "pt": "…", "en": "…" }`. Show it with `text(value)`; show a label with `t('key')`.
- Thyago may give you text in one language only. Write it in that language and fill in the other yourself.
- **English says "their".** In English never write he, his, him, she or her for a training partner, student, coach or
  child: use "their", "your partner", "the person on top". `tests/wording.test.js` fails if one comes back.
  Portuguese keeps its usual forms ("o professor", "o aluno", "ele"); that is the head coach's choice.

## Content (`data/content.json`, `data/curriculum.json`)

- Every technique and game has an `id` made from its module and English name: `top-standing-pass`,
  `top-game-posture-keeper`. **Never change an existing id.** People's favorites, the week's lesson and the
  "where to go" links point at ids, so a changed id silently breaks them. A new technique gets a new, unique id.
- A technique that belongs in two parts is written once; the other part lists `{ "ref": "<id>" }` in its place.
- "Where to go" links live in `curriculum.json` → `nx`: `"<from id>": [["<to id>", "next" | "chain" | "combo" | "counter"]]`.
- A new part of the fight is a new module in either file, added to `moduleOrder`. It shows up in Curriculum, the
  sidebar and the part switcher by itself.
- Keep the files formatted with 2-space indents, and never paste data into the HTML. `npm test` checks ids,
  references, links, the order of the parts, names and levels.

## The database (Firestore)

| Document | Holds | Who can read | Who can change |
|---|---|---|---|
| `site/week` | This week's class (the "Esta semana" page): `weekOf`, `title`, `note`, `techniques` (ids), `from` (the language the admin last wrote in), `written` (`{ title: 'pt', note: 'en' }`: the language each field's original was typed in) and `handFixed` (`'title'` and/or `'note'`: translations the admin corrected by hand; missing means none). Optionally `next`: a prepared class with the same fields, whose `weekOf` is the day it takes over (see below); and `autoRotate: false` when a coach pauses the repeating weekly fallback (enabled by default). | everyone | admins |
| `site/weeks` | Past weeks, newest first, at most 52: `weeks: [{ weekOf, title, note, techniques, from, written, handFixed }]` (older entries have only the first four). Saving a new week on the admin page adds the previous one. Read only when someone taps "Past weeks" or "Start from a past week". | everyone | admins |
| `admins/{email}` | One document per admin, named by their lowercase email | that person | nobody from the site; add in the Firebase console |
| `site/media` | Each move's video (a YouTube id), whether it has a diagram, optional per-move or site-wide diagram hide flags (`diagramsHidden`, `techniques.<id>.diagramHidden`), optional adaptive diagram flags (`techniques.<id>.adaptDiagrams.<profile>`) and, where an admin set one, its minimum belt: `techniques.<id>.video`, `.diagram`, `.diagramHidden`, `.adaptDiagrams`, `.minBelt` | everyone | admins |
| `diagrams/{id}` | A move's diagram (or `diagrams/{id}--{ak\|bk\|ae\|be}` for adaptive diagrams): either one small image (`image: "data:image/webp;base64,…"`, under 900 KB) or a step-by-step sequence (`steps: [{ image, pt, en }, …]`, 1 to 8 frames, each image under 250 KB) | everyone | admins |
| `site/config` | `translatorUrl`: where the translator lives | admins only | admins |
| `site/games` | The coaches' own games, from the game designer: `games: { <coach-xxxxxxxx>: game }` (as in `js/game-clock.js`, at most 50, each at most 6 parts), `changed` (one game per save); no coach email (`updatedBy`). Read only when the lesson builder (admins only), the designer or the TV remote opens, always fresh. | everyone | admins, one game per save, in the game's shape |
| `tv/{code}` | What one TV shows, named by the code it shows: `name`, `language`, `show` (`{ game: <id> }`, `{ lesson: { mod, dur, items, game } }` or null; `items` are stable technique ids, each once, at most 100: `lessonItems()` in `js/game-clock.js`, with legacy `'<stage>-<technique>'` still readable), `clock` (`running`, `step`, `left`: seconds left when written, `added`: "+30 s"), `beeps`, `stamp` (which change this is). The TV builds the steps from the site's own files. Every session untouched for a day is deleted when an admin opens the remote (it lists them all, one read each). | anyone, one at a time by its code; only admins can list them (the remote opening; the designer saving a game asks for the sessions showing it) | admins |
| `users/{uid}` | A person's `email`, `name` (from Google), `language`, `theme`, `belt` (`''` or `white`…`black`, picked by them), `seenWeek` (a short mark of the class last looked at on This week, for the "new" dot), `favorites` (their "Minha árvore", in their order), `progress` (`<id>: "learning" \| "done"`) and `lesson` (the lesson builder's choices: `mod`, `dur`, `items`, `game`) | that person and admins (coaches) | that person |
| `users/{uid}` (kids) | Also `audience` (`'adult'`, `'kids'` or `'both'`: "I train in"; missing means adult), a kids' `belt` (`gray-white`…`green-black`) and `claims` (`<challenge id>: <when, ms>`: the kid's "I did it", at most 100). The rules check that each claim a save adds (a value not stored before) is a whole number, at most 50 added per save (there are 25 challenges, `tests/kids.test.js` keeps it so); with no loops and 1,000 expressions per save they can't check more, and leave claims already stored alone. The coach's answers name any stored claim as a whole number (`claimMark()`, `js/kids-progress.js`), so they always save. | as above | that person |
| `approvals/{uid}` | A coach's answers to a kid's claims: `challenges: { <id>: { status: 'approved' \| 'again', claim } }` (`claim`: the claim answered), `changed` (one answer per save), `updatedBy`. Read once per visit, only for the kids class or both and signed in, and again when the page comes back into view, at most once every 3 minutes (`followKidsOnReturn()`, `js/kids.js`); the Students list reads them all when the coach taps "Show students" and opens the kids with challenges waiting. | that person and admins | admins only (so nobody approves themselves); the person may delete it only once their `users/{uid}` is gone ("Delete my data"), so a kid can't wipe a "Try again" alone; admins may delete it |
| `users/{uid}/private/notes` | Their notes: `notes: { <id>: text }` (at most 500, each under 2,000 characters), `changed` (the note the last save changed: each save changes one) | that person only, not admins | that person |

- `firestore.rules` is the only thing that protects data. The page hiding a button protects nothing.
- Any change to `firestore.rules` needs a matching test in `tests/rules.test.js`: one that shows the
  allowed case works and one that shows the blocked case is refused.
- **To add or remove an admin:** admins (`admins/{email}`) are managed as code in John's infra repo (`sistema-guarda-infra`, `tofu/terraform.tfvars`, applied with `tofu apply`). Do not remove or edit managed admins by hand in the Firebase console without updating OpenTofu, or the next `tofu apply` will restore them. Ask John when changing the admin list.
- Public documents (`site/week`, `site/weeks`, `site/media`, `site/games`, `diagrams/*`, `tv/*`) must never carry coach email addresses (`updatedBy`). `site/config` is readable by admins only.
- Coaches (admins) can read every student's `users/{uid}` (name, email, belt, favorites, progress) to follow them; the
  privacy page says so. Nobody else can, and notes stay readable by their owner only. Never widen either.
- **Minimum belts.** A technique has a minimum belt only where an admin set one on its panel (`site/media`, no extra
  read); without one it is for everyone. Nothing is derived from the `data/` files. "Up to my belt" (`upToBelt()` in
  `js/content.js`) keeps techniques with no minimum and those at or below the student's belt; a part shows the filter
  only when something in it has a minimum.
- **The "new" dot** on This week compares the week with `seenWeek` in the settings, so looking at it on one device
  clears it on the others (at most one save, only when the class changed). A first visit just notes the class.
- **Next week.** A prepared week lives inside `site/week` as `next`, so it costs no extra read. Each browser shows it as
  this week from its start date on (by that browser's own date), with the old class as the newest past week. The
  database itself is switched (the old class filed in `site/weeks`, `next` becomes the week) the next time an admin
  opens or saves the admin page. `js/week.js` decides all of this. Past weeks are told apart by their date, so a
  prepared week must start after today and after this week's date (`dateProblem()`).
- **Delete my data** (the privacy page) deletes the notes, `users/{uid}`, then `approvals/{uid}` (the rules allow that only once the
  settings are gone) and the person's sign-in record (Google may ask them to confirm it's them first). Deleting what is
  already gone is fine: if it stops half way, the page stays signed in without saving and a second press finishes it.
  The press is remembered in that browser (`sg-deleting`: the account and when its settings were last saved, by the
  database's clock, read just before deleting) until it is done, so a reload, the next visit or the next sign-in of
  that account there finishes it by itself (`js/delete-data.js`, without opening Google's window: if Google wants the
  person to confirm, it signs out and the next sign-in finishes). If it still can't finish (refused again after that
  sign-in, or failing for another reason), it is never tried in a loop: the request is dropped, a note in the cookie
  bar's place tells the person to press "Delete my data" again, and they stay signed in (with the settings already
  gone, nothing is saved that visit and the browser forgets the account, so the next visit starts fresh instead of
  signing out). A request left by an account whose sign-in record is already gone (the answer to that last step was
  lost) is cleared by the next signed-out visit; one whose person signed out on purpose (the menu's "Sign out") is
  kept for their next sign-in, since the page can't tell a lost answer from a failed last step. Only that account, and only while its settings are
  the ones it asked to delete or gone: an account used again since (settings saved anew) keeps everything, and the
  request is dropped. A press that failed before the settings were deleted goes back to the account and is dropped too.
  Once a device knows the account's documents exist it only updates them, never
  writes them anew, so another device still signed in finds them gone, writes nothing back and signs out. The notes
  document can only be started (created) while `users/{uid}` exists (`firestore.rules`), so a device that never read
  the notes can't start them again either; the site saves the settings before the first note, and treats a refused
  start as "deleted" only after reading that `users/{uid}` is gone. A browser concludes "deleted" only when it saw the
  settings before (read or saved them); until then `sg-account-unconfirmed` is set, and a first save that failed is
  simply tried again, keeping everything marked in that browser.
- **Students.** The admin page lists every `users/{uid}` only when the coach taps "Show students": one read per
  student, so it is never loaded by itself.
- **Keep database reads low.** The free plan allows 50,000 reads a day. `site/week`, `site/media`, `site/weeks` and `site/games` are
  kept in each browser for 15 minutes (`site()` in `js/firebase.js`), so a change can take that long to reach a student
  who just visited; admin pages always read fresh. Don't add a database read that runs on every visit.

## Games on the TV

- **The TV screen** is `/?tv#screen` (linked from "Show on the TV", which only admins see; the screen itself opens for anyone). It shows a 5-character code (letters and digits that
  can't be mistaken; the last two check the first three, `js/tv-code.js`), kept in that browser (`sg-tv-code`; a TV
  that kept an older 4-character code makes a new one by itself), and a QR square that opens the remote with the code
  filled in. It never signs in and **never writes**: it listens to `tv/{code}`
  with the full Firestore code from gstatic (the only page that loads it; everywhere else it is `firestore-lite`), and
  runs the clock itself from the moment a change arrives, so the phone's clock and the TV's need not agree. Nothing on
  it is counted and it shows no cookie bar. Sound needs one press on the TV (its remote's OK); without it the clock runs
  silently; the sound button (or the note that sound is blocked) has a line of its own at the foot, so it never covers a
  word. Its sizes are shares of the screen (`--u` in `css/tv.css`), so it fills a 16:9 TV without scrolling, and it
  fits itself again when the window changes size, goes full screen or its fonts arrive. A lesson plan's techniques
  block lists every technique in the largest type that fits (with tips, then names, up to four columns), never below
  3% of the screen's shorter side, whatever its shape (1.7 u on 16:9: about 22 px on a 720p TV, 33 px on a 1080p one;
  checked on 4:3, 16:10 and a window standing up too). What doesn't fit at that size shows in pages
  (3 columns, 2 u) with a "1 / 3" mark, turning every 8 seconds (`pageAt()` in `js/game-clock.js`): the page comes from
  the block's own clock, so a paused clock keeps its page and a reloaded TV lands on the right one. Nothing is cut;
  "+N more" only past 100 techniques, more than a lesson can name.
- **The remote** is the admin page's "Run on the TV" (`admin.html#tv`): pair by the code, name the TV (the phone
  remembers its TVs, `sg-tvs`), choose a game or this class's plan (the lesson builder's choices), then Start/Pause,
  Back a part, Next part, +30 s, Restart, Beeps, End. While a game is under way (started or moved on, not over),
  Restart, End and "Show on the TV" ask first (`js/remote-ask.js`); with nothing running they act at once. Every press
  says "Sending to the TV…" at once, cleared once the change is read; a failure is cleared by the next word from the
  database. Each button reads and writes the session in one change
  (`changeTv()`, a transaction in `js/firebase-tv.js`): if another coach's press or a saved game lands in between, the
  press is worked out again on top of it, so neither is lost. The phone also follows its TV's session live (the full database code, loaded only for the remote: one
  read when a TV is chosen and one per change), so another coach's press shows within a second or two. Like the TV and
  the designer, the phone counts time by the database's clock: it learns the gap from its own presses and from changes
  as they arrive (`js/remote-time.js`), so a phone whose clock is wrong still shows the TV's time. Only the TV knows
  whether a techniques block fits its screen (it never writes), so the phone shows how many techniques there are and
  when the TV turns its page if it pages them, never a page number. A typed code with one wrong character, or two neighbours swapped, is always refused, but the TV can't say
  which codes exist, so a code typed at random still passes about 1 time in 961 and pairs with no TV. Opening the remote
  lists every session (admins only) and deletes those untouched for a day. Opened without a connection, it says so
  after a few seconds ("No internet connection. Trying again…", also on the admin page while it can't tell an admin)
  and carries on by itself once the database answers; it never guesses what a TV shows from the database code's memory.
- **The clock** (`js/game-clock.js`): get ready once, then each round's parts, a rest between rounds; a lesson plan's
  blocks run on the same clock, with the game in place of the game block. There the game fills the block's minutes
  (`blockSteps()`): its rounds again and again (rests between them, roles switching as the game says), as many whole
  rounds as fit, "round 2 of 5" counting those; the time left after the last whole round is a step of its own, shown
  like the plan's other blocks ("The game's rounds are done. Water and questions…"), and a round longer than the block
  is cut where the block ends. A game shown by itself keeps its own length.
- **The game designer** (admins, in the lesson builder) saves to `site/games`; the coach writes in the site's language
  and the other is translated on save. "Start from" asks first when something was changed, and a number typed outside
  its limits shows the number kept once the field is left. Coaches' games join the lesson builder's list beside the curriculum's. Saving a
  game a TV shows hands it over at once (`js/tv-follow.js`): the designer asks for the sessions showing that game (only
  those are read), carries each clock over (`carryClock()`: the same round and part, the time spent there kept) and
  writes them, each read and written in one change like a press on the phone. The time since a session was saved is
  counted by the database's clock (learned from the game's own save), never the laptop's. The TV and every phone following that TV hear the change and read the games again, so both run the
  saved game within a second or two (a phone in the same browser also hears it through a `BroadcastChannel`). TVs
  showing other games read nothing more.
- A new field in a game, a session or the clock needs the same change in `js/game-clock.js` (`gameProblems`; for a
  game also `clockGame()`, which keeps only the fields it names; for a session `sessionFields`, which `stored()` in
  `js/firebase-tv.js` keeps), the session `sendNow()` starts from in `js/remote.js`, `firestore.rules` and its tests
  (`tests/rules-lists.mjs` checks `sessionFields` against the rules). The rules may evaluate only 1,000 expressions per save, which is why a game has at
  most 6 parts and a session names its game instead of carrying it.

## Kids

- **"I train in"** (account menu, above the belt): Kids class, Adult class (the default: the site as it always was) or Both
  (a parent or a coach). Kept like the theme, in this browser and with the account (`settings.audience`). Kids class
  shows Kids and My tree in the navigation and hides This week and the curriculum (their links still work); Both shows
  everything. The belt picker offers the kids' belts (`kidsBelts`, `js/content.js`) for Kids class.
- **Content is `data/kids.json`**, like the adult curriculum: every technique id there must exist (`npm test` checks).
  A challenge opens the site's own technique sheet; never copy a technique's text into it. No uploads, videos or free
  text from kids, no ages, no leaderboard (with Kids class the sheet has no notes box).
- **"I did it"** (signed in only) goes into the kid's `claims`; a coach answers in the Students list (`approvals/{uid}`).
  Only approved challenges count, for XP and for opening the next world (2 done in the world before; `alwaysOpen`
  worlds always). An adult's visit reads nothing more and never loads `data/kids.json`.
- **With Kids class, nothing is counted:** no cookie bar, no "Cookies" in the menu, Google Analytics switched off and its
  cookies deleted (`followAudience()` in `js/analytics.js`), whatever the cookie choice; the choice itself is kept.
  For someone signed in nothing is counted until their account's class is known (`holdCountingFor()`, `classKnown()`;
  `sg-signed-in` notes a signed-in browser so a reload waits from the first page; Google Analytics already running on
  that visit is switched off meanwhile, so it sends nothing of its own either); a signed-out visitor is counted as
  before. Going back to Adult counts from the next page, never the kids' page being left.
  The privacy page's "For the kids class" says what is kept and that a parent or guardian sets up a child's account.

## Statistics and cookies

- **Google Analytics, only after "Accept".** The measurement id comes from the site's own Firebase settings
  (`/__/firebase/init.json` gains `measurementId` once Analytics is switched on in the Firebase console, which is John's).
  Without it there is no cookie bar, no "Cookies" in the account menu and nothing is loaded. Never hard-code an id.
- With an id and no choice yet, a bar above the phone's bottom bar (a small card on desktop) asks, with "Accept" and
  "Reject" and a link to the privacy page. Until "Accept", the analytics code is not even imported: nothing goes to
  Google Analytics or Tag Manager and no cookie is set. The choice is this browser's (`sg-cookies`), never the account's.
- "Cookies" in the account menu opens the same bar, showing the choice. "Reject" switches collection off at once
  (`setAnalyticsCollectionEnabled(false)`, consent `denied`) and deletes the `_ga…` cookies. "Clear this browser" and
  "Delete my data" forget the choice, so the bar asks again: a "Reject" never quietly becomes a yes.
  Other open tabs follow a change of choice at once (a `storage` listener), and the SDK is only started, never just
  loaded, while the choice is still "Accept": a "Reject" pressed while its code downloads means nothing goes out.
- **What is counted:** a page view when the part of the site changes and when a technique opens (its link and name),
  plus what Google Analytics notes by itself (language, device, country). Never a name, email, account id, belt, notes,
  progress or search words, and never `setUserId`. Advertising stays off: `ad_storage`, `ad_user_data` and
  `ad_personalization` denied, Google signals and ad personalization off. The admin page is never counted.
- `tests/smoke.mjs` answers Google Analytics itself (`routeAnalytics()`), so the tests never send anything to the real one.
  If what is counted changes, change the privacy page ("Visitor statistics and cookies") with it.

## Videos, diagrams and translation

- **Videos are YouTube links, never files.** Upload to YouTube as *Unlisted*, then paste the link on the move's
  panel (admins see the controls). Never put video files in this repo or in Firebase: the free hosting allows
  360 MB a day, and file storage needs billing.
- **Diagrams** are uploaded from the move's panel too. The browser shrinks them and stores them in
  `diagrams/<id>`. Don't add big images to the repo either.
- **Translation.** On the admin page, the admin picks the language they write in and sees only that language's
  fields; the other is translated automatically when they save (`translate()` in `js/firebase-media.js`). The
  translation shows as a quiet line under each field, with "Edit translation" to correct it by hand, and a word saying
whether it was translated automatically or corrected by hand (nothing when that line is the original someone typed:
`translationLabel()`, using `written`). A corrected
  field is listed in `handFixed` and is never translated over silently: if its original text changes, the page
  asks first. What happens to each field on save is decided in `js/translation.js` (tested in
  `tests/translation.test.js`); `js/admin-week.js` carries it out. The translator is
  `docs/translator.gs`, running free in the site's own Google account (sistemaguarda@gmail.com); its address is
  in `site/config`. Changing it means redeploying it there, which is John's.

## Checking and publishing

- Run `npm ci` once (it installs the test tools at the versions in `package-lock.json`). `npm test` runs every test
  (it needs Node 22 and Java 21). `npm start` serves the site at http://localhost:8000; then `npm run smoke` uses it in
  Chrome. Locally there is no sign-in or database: every page works except "Esta semana" and the admin page.
  The steps where the site's data arrives late load the real Firebase code from www.gstatic.com, so the smoke check
  needs an internet connection; without one those steps fail and say so.
- `npm run signed-in` (Java too) starts local copies of sign-in and the database, serves the site itself and uses it
  signed in: a student's settings, marks and notes following them (and between two tabs), signing out, "Delete my data", another student
  being refused, and the coach saving a week, next week taking over, starting from a past week and the Students list.
  The people are made up and the translator is answered by the test, never called. When you change something people
  do signed in, add a step there.
- Every pull request runs the tests, then opens the site in Chrome and uses it (`tests/smoke.mjs`; the comment at its top is the list of what
  it covers). It then runs the same check again at the real address
  (`npm run smoke:real`): Chrome opens https://sistemaguarda.com, but every file of the site comes from the pull request's
  checkout (`tests/checkout.mjs`: what `firebase.json` would publish, with its headers, 404 for the rest), while sign-in,
  the week and the videos come from the real Firebase, signed out and only reading (about 30 database reads). That
  catches what only shows once the real data arrives late, before the merge, with no preview and no Google identity.
  It then does the same signed in (`tests/signed-in.mjs`). Once a pull request is merged, `main`
  publishes the site **and** `firestore.rules` about 5 minutes later (the tests run once more first), then runs the same browser check on the
  published site. When you add a feature people click, add a step for it to `tests/smoke.mjs` and say so in that list.
- Every night `.github/workflows/nightly.yml` checks the published site (`tests/nightly.mjs`): up, safe, still
  free, and the same as `main`. A failure opens one issue named "Nightly check failed", which closes itself on
  the next night that passes. If you see that issue open, fix what it names before other work. GitHub switches
  scheduled workflows off after 60 days with no activity in the repo; turn it back on from the Actions tab
  (or `gh workflow enable nightly.yml`).
- Signing out clears the tree, progress, belt and notes from that device (they stay in the account), so a shared tablet
  never mixes two students' marks.
- Before you open or update a pull request: run `npm test`, open the changed pages locally in both languages and
  a dark and a light theme, and check a phone-width window and a desktop-width one.

## Never

- **Never anything that needs billing.** The Google Cloud project is on the free plan with billing off, on
  purpose, so it can never cost money. That rules out Cloud Functions, Cloud Run, Cloud SQL, Cloud Storage
  uploads and the "Blaze" plan. If a feature seems to need one, stop and ask John.
- **Disable GitHub Pages.** The site publishes to Firebase Hosting (https://sistemaguarda.com); GitHub Pages must be turned **off** (`Settings → Pages → Build and deployment → Source: None`, repo owner only). While GitHub Pages is on, it serves the entire repo tree—including ignored files (`firestore.rules`, `docs/`, `CLAUDE.md`) and raw `data/*.json`—without the `firebase.json` CSP or `X-Robots-Tag` headers.
- Never remove entries from the `ignore` list in `firebase.json`. They keep the git folder and the deploy's
  temporary Google credentials (`gha-creds-*.json`) and the emulators' logs (`*.log`) off the public site.
- Never commit keys, passwords or service-account files. The Firebase web settings are public and come from
  the hosting itself; deploys sign in to Google without keys.
- Google Cloud setup (sign-in providers, the database, permissions, the domain) is John's. Ask him rather
  than changing it.
