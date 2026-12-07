// The coach's tools in tests/signed-in.mjs, against the emulators: they are for admins. The Coach section at the foot
// of the account menu and the sidebar (Method, the lesson builder, Admin, "Show on the TV"), a lesson builder choice
// and the coach's #lesson surviving a reload, "Show on the TV" from a technique and its link to the TV screen, the
// Coach section arriving late in an open menu without moving it, a student seeing none of it, one divider under the
// name and email; then a minimum belt saved from a technique's sheet says so where the coach is, and the week form's
// "Chosen" row, its refusal of a week with no techniques and the next-week form's own words. tools: what
// signed-in.mjs uses itself; coach: the coach's page, signed in.
import assert from 'node:assert/strict';

const codeLetters = /^[2-9A-HJKMNP-Z]{5}$/;
const coachLinks = ['a[href="#lesson"]', 'a[href="#method"]', '#adminLink', '[data-tv]'];
// The admin answer has arrived on this page (the site's own state).
const adminKnown = (page) => page.evaluate(async () => (await import('/js/state.js')).state.adminKnown);
// Where each item of an open menu (or the sidebar) sits, by what it is.
const places = (page, selector) => page.locator(selector).evaluateAll((items) => Object.fromEntries(items.map((item) => [
  item.id || item.getAttribute('href') || item.dataset.themeChoice || item.dataset.beltChoice || item.dataset.audienceChoice || item.textContent,
  Math.round(item.getBoundingClientRect().top)])));
// Two dividers drawn one just under the other in the open account menu: a line at the foot of one part and another at
// the head of the next, with almost no gap between them.
const doubleLines = (page) => page.locator('#accountMenu > *').evaluateAll((parts) => parts.slice(1).flatMap((part, i) => {
  const before = parts[i];
  const lineBelow = parseFloat(getComputedStyle(before).borderBottomWidth) > 0;
  const lineAbove = parseFloat(getComputedStyle(part).borderTopWidth) > 0;
  const gap = part.getBoundingClientRect().top - before.getBoundingClientRect().bottom;
  return lineBelow && lineAbove && gap < 12 ? [`${before.className || before.id} / ${part.className || part.id}`] : [];
}));

export async function coachSteps({ coach, step, seed, stored, until, today, visitor, people, uid }) {
  await step('the coach finds the Coach section at the foot of the account menu and the sidebar, and Method and the lesson builder open from it', async () => {
    await coach.open('', '#curriculum');
    await coach.locator('#sidebar .side-coach a[href="#lesson"]').waitFor();
    await coach.locator('#account').click();
    const section = coach.locator('#accountMenu > .menu-section:last-child');
    for (const there of coachLinks) assert.equal(await section.locator(there).count(), 1, `${there} in the Coach section, last in the menu`);
    assert.deepEqual(await doubleLines(coach), [], 'one divider between the parts of the menu, never two');
    await section.locator('a[href="#method"]').click();
    await coach.locator('main .principles').first().waitFor();
    assert.ok((await coach.locator('main .mstep').first().boundingBox()).height > 60, 'the method steps stand as cards, not as the panel\u2019s round buttons');
    assert.equal(await coach.locator('#accountMenu').isVisible(), false);
    await coach.locator('#account').click();
    await coach.locator('#accountMenu a[href="#lesson"]').click();
    await coach.locator('#selDur').waitFor();
    assert.equal(await coach.locator('#sidebar a[href="#lesson"]').getAttribute('aria-current'), 'page');
  });

  await step('a lesson builder choice survives a reload, and the coach\'s #lesson opens again once the account is known', async () => {
    await coach.locator('#sidebar a[href="#lesson"]').click();
    await coach.selectOption('#selDur', '90');
    await coach.locator('#plan .meta', { hasText: '90 min' }).waitFor();
    await coach.reload();
    await coach.locator('#selDur').waitFor();
    assert.equal(await coach.locator('#selDur').inputValue(), '90');
    assert.equal(new URL(coach.url()).hash, '#lesson');
    // The games on the TV (tests/signed-in-tv.mjs) run this coach's lesson plan at its usual 60 minutes.
    await coach.selectOption('#selDur', '60');
    await until(async () => (await stored(`users/${uid.coach}`))?.lesson?.dur === '60', 'the lesson is 60 minutes again');
  });

  await step('"Show on the TV" opens from a technique with this page\'s address and from the account menu, and links to the TV screen', async () => {
    const id = 'top-base';
    await coach.open('', `#t-${id}`);
    await coach.locator('#panel [data-tv]').click();
    const sheet = coach.locator('#tvSheet');
    await sheet.waitFor();
    assert.match(await sheet.locator('.tv-address').textContent(), new RegExp(`#t-${id}$`));
    await coach.keyboard.press('Escape');
    await sheet.waitFor({ state: 'hidden' });
    assert.ok(await coach.locator('#panel').isVisible(), 'Escape closes only the TV sheet');
    await coach.locator('#panelClose').click();
    // The TV screen itself is opened in a tab of its own: it has no test address, so it asks for the site's settings.
    const tab = await coach.context().newPage();
    await tab.goto(coach.url());
    await tab.locator('#account').click();
    await tab.locator('#accountMenu [data-tv]').click();
    const link = tab.locator('#tvSheet a[data-tv-screen]');
    assert.equal(await link.getAttribute('href'), '/?tv#screen');
    assert.match(await tab.locator('#tvSheet').textContent(), /\/\?tv#screen/);
    await link.click();
    await tab.locator('.tvs-code').waitFor();
    assert.match(await tab.locator('.tvs-code').textContent(), codeLetters);
    await tab.close();
  });

  await step('the admin answer arriving late adds the Coach section below an open account menu and the sidebar, moving nothing', async () => {
    // A new browser: the week and the admin answer are held back, the week let through once the account is known.
    const late = await visitor(people.coach);
    let releaseWeek;
    let releaseAdmin;
    const week = new Promise((resolve) => { releaseWeek = resolve; });
    const admin = new Promise((resolve) => { releaseAdmin = resolve; });
    let askedAdmin = false;
    await late.route(/\/documents/, async (route) => {
      const asked = `${route.request().url()} ${route.request().postData() || ''}`;
      if (asked.includes('/admins/')) {
        askedAdmin = true;
        await admin;
      } else if (/site\/week\b(?!s)/.test(asked)) await week;
      return route.continue();
    });
    await late.open('', '#curriculum');
    await late.locator('#account').click();
    await late.locator('#accountMenu #signIn').click();
    await until(() => askedAdmin, 'the admin answer is asked for');
    releaseWeek();
    await late.locator('#account[aria-label*="Coach"]').waitFor();
    assert.equal(await late.locator('#accountMenu .menu-section, #sidebar .side-coach').count(), 0, 'no Coach section yet');
    await late.locator('#account').click();
    const menu = '#accountMenu [role^="menuitem"]';
    const sidebar = '#sidebar a';
    const [menuBefore, sidebarBefore] = [await places(late, menu), await places(late, sidebar)];
    const focused = await late.evaluate(() => document.activeElement?.id || document.activeElement?.outerHTML);
    releaseAdmin();
    await late.locator('#accountMenu .menu-section #adminLink').waitFor();
    await late.locator('#sidebar .side-coach a[href="#lesson"]').waitFor();
    assert.equal(await late.locator('#accountMenu').isVisible(), true, 'the menu stays open');
    assert.equal(await late.locator('#account').getAttribute('aria-expanded'), 'true');
    assert.equal(await late.evaluate(() => document.activeElement?.id || document.activeElement?.outerHTML), focused, 'the focus stays where it was');
    const [menuAfter, sidebarAfter] = [await places(late, menu), await places(late, sidebar)];
    for (const [item, top] of Object.entries(menuBefore)) assert.equal(menuAfter[item], top, `${item} stays where it was in the menu`);
    for (const [item, top] of Object.entries(sidebarBefore).filter(([item]) => item !== '#privacy')) assert.equal(sidebarAfter[item], top, `${item} stays where it was in the sidebar`);
    await late.context().close();
  });

  await step('a student signed in sees no Coach section and no "Show on the TV", and #lesson and #method go to their first page', async () => {
    const student = await visitor(people.learner);
    await student.open('', '#top');
    await student.locator('#account').click();
    await student.locator('#accountMenu #signIn').click();
    await student.locator('#account[aria-label*="Test"]').waitFor();
    await until(() => adminKnown(student), 'the admin answer');
    await student.locator('main [data-technique="top-base"]').first().click();
    await student.locator('#panel [data-favorite="top-base"]').waitFor();
    assert.equal(await student.locator('#panel [data-tv]').count(), 0, 'no "Show on the TV" on a technique');
    await student.locator('#panelClose').click();
    await student.locator('#account').click();
    for (const where of ['#accountMenu', '#sidebar']) {
      for (const missing of [...coachLinks, '.menu-section', '.side-coach']) assert.equal(await student.locator(`${where} ${missing}`).count(), 0, `no ${missing} in ${where}`);
    }
    assert.doesNotMatch(await student.locator('#accountMenu').textContent(), /\bCoach\b/);
    assert.deepEqual(await doubleLines(student), [], 'one divider under the name and email, not two where the Coach section was');
    for (const view of ['lesson', 'method']) {
      // A link opened afresh, signed in (going to it from another page of the site only changes the address).
      await student.open('', `#${view}`);
      await student.reload();
      await until(() => adminKnown(student), 'the admin answer');
      await student.locator('main :is(.part-card, .week)').first().waitFor();
      assert.equal(await student.locator('main :is(#selDur, .principles)').count(), 0, `no ${view} page`);
    }
    await student.context().close();
  });

  await step('a minimum belt saved from the bottom of a technique\'s sheet says "Saved" right there, without jumping to the top', async () => {
    const id = 'top-recover-posture';
    await coach.open('', `#t-${id}`);
    await coach.locator('#minBeltChoice').waitFor();
    await coach.locator('#minBeltChoice').scrollIntoViewIfNeeded();
    await coach.locator('#minBeltChoice').selectOption('blue');
    await coach.locator('#mediaStatus', { hasText: 'Saved' }).waitFor();
    await until(async () => (await stored('site/media'))?.techniques?.[id]?.minBelt === 'blue', 'the belt is saved');
    const [line, sheet] = [await coach.locator('#mediaStatus').boundingBox(), await coach.locator('#panel').boundingBox()];
    assert.ok(line.y >= sheet.y && line.y + line.height <= sheet.y + sheet.height, `"Saved" is on screen (${line.y} in ${sheet.y}–${sheet.y + sheet.height})`);
    assert.ok(await coach.evaluate(() => document.getElementById('panel').scrollTop > 0), 'the sheet stayed down where the coach was');
    await coach.locator('#minBeltChoice').selectOption('');
    await until(async () => !(await stored('site/media'))?.techniques?.[id]?.minBelt, 'and taken off again');
  });

  await step('the week form shows the ticked techniques above the list, unticks them from there, and refuses a week with none', async () => {
    await coach.open('admin.html');
    await coach.locator('#weekForm').waitFor();
    await coach.locator('[data-form="week"]').click();
    const saved = await stored('site/week');
    const chosen = () => coach.locator('#chosen [data-unpick]').evaluateAll((chips) => chips.map((chip) => chip.dataset.unpick));
    assert.deepEqual(await chosen(), saved.techniques, 'the saved week\'s techniques');
    await coach.locator('#picks input[value="top-base"]').check();
    assert.ok((await chosen()).includes('top-base'), 'a tick shows at once');
    for (const id of await chosen()) await coach.locator(`#chosen [data-unpick="${id}"]`).click();
    assert.equal(await coach.locator('#picks input:checked').count(), 0, 'the ✕ unticks it in the list');
    assert.match(await coach.locator('#chosen').innerText(), /No techniques picked yet/);
    assert.ok(await coach.evaluate(() => document.activeElement?.matches('#picks input')), 'the focus goes to the list');
    await coach.locator('#weekForm [type="submit"]').click();
    await coach.locator('#status', { hasText: 'Pick at least one technique' }).waitFor();
    assert.deepEqual((await stored('site/week')).techniques, saved.techniques, 'nothing saved');
    assert.equal((await stored('site/week')).weekOf, today);
  });

  await step('the next-week form says when it shows, not that it is on the site now', async () => {
    await coach.open('admin.html');
    await coach.locator('#weekForm').waitFor();
    await coach.locator('[data-form="next"]').click();
    assert.match(await coach.locator('main .sect-sub').first().innerText(), /from its start date/);
    assert.match(await coach.locator('label[for="title"]').innerText(), /Next week's class/i);
    assert.match(await coach.locator('#picksLabel').innerText(), /Next week's techniques/i);
    await coach.locator('[data-form="week"]').click();
    assert.match(await coach.locator('label[for="title"]').innerText(), /This week's class/i);
  });

  await step('the coach shows and hides diagrams en masse and per move in Admin and on the technique sheet', async () => {
    const stepMove = 'top-base';
    const singleMove = 'bottom-triangle';
    const img = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    await seed(`diagrams/${stepMove}`, { steps: [{ image: img, pt: 'Passo 1 PT', en: 'Step 1 EN' }, { image: img, pt: 'Passo 2 PT', en: 'Step 2 EN' }] });
    await seed(`diagrams/${singleMove}`, { image: img });
    await seed('site/media', { techniques: { [stepMove]: { diagram: true }, [singleMove]: { diagram: true } } });

    await coach.open('admin.html');
    await coach.locator('#diagrams [data-diagrams-global="hide"]').waitFor();
    assert.match(await coach.locator('#diagrams .diagram-summary').innerText(), /Showing diagrams to students · 2 stored/);

    // Expand top-base's part, preview its steps inline, then hide just that move.
    await coach.locator('#findDiagram').fill('Base');
    await coach.locator(`[data-admin-preview="${stepMove}"]`).click();
    await coach.locator(`[data-diagram-row="${stepMove}"] .diagram-preview-card`).first().waitFor();
    assert.equal(await coach.locator(`[data-diagram-row="${stepMove}"] .diagram-preview-card`).count(), 2);
    await coach.locator(`[data-admin-toggle="${stepMove}"]`).click();
    await until(async () => (await stored('site/media'))?.techniques?.[stepMove]?.diagramHidden === true, 'per-move hide saved');
    assert.match(await coach.locator('#diagrams .diagram-summary').innerText(), /1 hidden individually/);

    // A student sees bottom-triangle's diagram, not the suppressed top-base diagram.
    const viewer = await visitor(people.learner);
    await viewer.open('', `#t-${stepMove}`);
    await viewer.locator(`#panel [data-favorite="${stepMove}"]`).waitFor();
    await viewer.waitForTimeout(400);
    assert.equal(await viewer.locator('#panelDiagram, .diagram-notice').count(), 0, 'student does not see individually hidden diagram');
    await viewer.open('', `#t-${singleMove}`);
    await viewer.locator('#panelDiagram img').waitFor({ timeout: 5000 });

    // On the technique sheet, the coach sees the hidden notice, can preview it, and can unhide it in one click.
    await coach.open('', `#t-${stepMove}`);
    await coach.locator('#panel .diagram-notice').waitFor();
    assert.equal(await coach.locator('#panelDiagram').count(), 0, 'hidden until coach clicks Preview');
    await coach.locator(`#panel [data-preview-diagram="${stepMove}"]`).click();
    await coach.locator('#panelDiagram .step-diagram').waitFor({ timeout: 5000 });
    await coach.locator(`#panel .media-admin [data-toggle-diagram="${stepMove}"]`).click();
    await until(async () => !(await stored('site/media'))?.techniques?.[stepMove]?.diagramHidden, 'unhidden from sheet');
    await coach.locator('#panelDiagram .step-diagram').waitFor({ timeout: 5000 });
    assert.equal(await coach.locator('#panel .diagram-notice').count(), 0, 'notice gone once shown');

    // En-masse hide in Admin hides every diagram while preserving per-move flags.
    await coach.open('admin.html');
    await coach.locator('#findDiagram').fill('Triangle');
    await coach.locator(`[data-admin-toggle="${singleMove}"]`).click();
    await until(async () => (await stored('site/media'))?.techniques?.[singleMove]?.diagramHidden === true, 'singleMove hidden');
    await coach.locator('#diagrams [data-diagrams-global="hide"]').click();
    await until(async () => (await stored('site/media'))?.diagramsHidden === true, 'all diagrams hidden');
    assert.match(await coach.locator('#diagrams .diagram-summary').innerText(), /All diagrams hidden from students/);

    await viewer.evaluate(() => localStorage.removeItem('sg-site-media'));
    await viewer.open('', `#t-${stepMove}`);
    await viewer.reload();
    await viewer.locator(`#panel [data-favorite="${stepMove}"]`).waitFor();
    await viewer.waitForTimeout(400);
    assert.equal(await viewer.locator('#panelDiagram, .diagram-notice').count(), 0, 'student sees no diagram while globally hidden');

    // Turn global show back on: top-base shows again, bottom-triangle stays individually hidden.
    await coach.locator('#diagrams [data-diagrams-global="show"]').click();
    await until(async () => !(await stored('site/media'))?.diagramsHidden, 'global hide cleared');
    await viewer.evaluate(() => localStorage.removeItem('sg-site-media'));
    await viewer.open('', `#t-${stepMove}`);
    await viewer.reload();
    await viewer.locator('#panelDiagram .step-diagram').waitFor({ timeout: 5000 });
    await viewer.open('', `#t-${singleMove}`);
    await viewer.locator(`#panel [data-favorite="${singleMove}"]`).waitFor();
    await viewer.waitForTimeout(400);
    assert.equal(await viewer.locator('#panelDiagram, .diagram-notice').count(), 0, 'per-move hide preserved after global show');

    await viewer.context().close();
    await seed('site/media', { techniques: {} });
  });
}
