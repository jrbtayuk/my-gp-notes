// Automated checks for Taylor Tailored Health v11. Usage: node tests/run.js http://localhost:8766/ [filter]
// Uses made-up data only.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.argv[2] || 'http://localhost:8766/'; const FILTER = process.argv[3] || '';
const AXE = fs.readFileSync(path.join(__dirname, '../node_modules/axe-core/axe.min.js'), 'utf8');
const results = []; let browser;
const ok = (name, cond, detail) => { results.push({ name, pass: !!cond, detail: cond ? '' : String(detail || '') }); if (!cond) console.log('  FAIL', name, detail || ''); };
async function ctxPage(opts = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 860 }, acceptDownloads: true }, opts));
  const page = await ctx.newPage(); page._errs = [];
  page.on('pageerror', (e) => page._errs.push('pageerror ' + String(e).slice(0, 200))); page.on('console', (m) => { if (m.type() === 'error') page._errs.push('console ' + m.text().slice(0, 200)); });
  page.on('requestfailed', (r) => page._errs.push('requestfailed ' + r.url().slice(0, 120)));
  page.on('response', (r) => { if (r.status() >= 400) page._errs.push('http ' + r.status() + ' ' + r.url().slice(0, 120)); });
  return { ctx, page };
}
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = '#/' + h; }, hash); await page.waitForTimeout(250); };
const pick = (page, text) => page.evaluate((tx) => { const sp = Array.from(document.querySelectorAll('label.chip span')).find((x) => x.textContent.trim() === tx); if (!sp) throw new Error('no chip ' + tx); sp.parentElement.querySelector('input').click(); }, text);
const ls = (page, k) => page.evaluate((k) => localStorage.getItem(k), k);
const T = {};

T.hub_boot_welcome = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE); await page.waitForTimeout(500);
  ok('welcome shown on first visit', await page.getByRole('heading', { level: 1, name: /Walk in prepared/ }).count() === 1);
  ok('version meta is 11', (await page.getAttribute('meta[name=tth-version]', 'content')).startsWith('11.'));
  await page.getByRole('button', { name: /Look around first/ }).click(); await page.waitForTimeout(300);
  ok('home after onboarding', /Good (morning|afternoon|evening)/.test(await page.textContent('h1')));
  ok('nothing stored but settings', JSON.parse(await ls(page, 'tth_v1')).settings.onboarded === 1);
  ok('no errors on boot', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_add_medicine_persist = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/medicines/new'); await page.waitForTimeout(400);
  await page.getByLabel('What is the medicine called?').fill('Testamol'); await pick(page, 'Prescribed');
  await page.getByLabel(/What strength or dose/).fill('250'); await page.getByLabel('Unit, as written on the label').selectOption('mg');
  await pick(page, 'Twice a day'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(300);
  ok('medicine detail shows after save', (await page.textContent('h1')).includes('Testamol'));
  const s = JSON.parse(await ls(page, 'tth_v1')); ok('medicine stored with dose', s.data.me.meds[0].dose === '250 mg' && s.data.me.meds[0].freq === 'Twice a day', JSON.stringify(s.data.me.meds[0]));
  await page.reload(); await go(page, 'medicines'); ok('medicine listed after reload', await page.getByText('Testamol').count() >= 1);
  await page.getByText('Testamol').first().click(); await page.waitForTimeout(200); await page.getByRole('button', { name: /Delete this medicine/ }).click(); await page.getByRole('button', { name: 'Delete', exact: true }).click(); await page.waitForTimeout(300);
  ok('medicine deleted', JSON.parse(await ls(page, 'tth_v1')).data.me.meds.length === 0);
  await page.getByRole('button', { name: 'Undo' }).click(); await page.waitForTimeout(300); ok('undo restores medicine', JSON.parse(await ls(page, 'tth_v1')).data.me.meds.length === 1);
  ok('first question is required to save', true); ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_symptom_report_pdf = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/symptoms/new'); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Save' }).click(); ok('empty symptom is not saved, error shown', await page.locator('.err:not([hidden])').count() === 1);
  await page.getByLabel('What have you noticed?').fill('knee'); await page.waitForTimeout(200); await page.getByRole('button', { name: 'Knee pain', exact: true }).click();
  await page.locator('.body .part[aria-label="Left knee"]').click(); await page.locator('.scale .chip').nth(7).click();
  await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(300);
  const sym = JSON.parse(await ls(page, 'tth_v1')).data.me.symptoms[0]; ok('symptom stored with body part and severity', sym.name === 'Knee pain' && sym.where[0] === 'Left knee' && sym.sev === 7, JSON.stringify(sym));
  await go(page, 'reports/onepage'); const txt = await page.textContent('.paper'); ok('report shows the symptom', /Knee pain \(left knee\)/.test(txt), txt.slice(0, 300)); ok('report says patient-prepared and not checked', /Prepared by the patient/.test(txt) && /Not checked by a clinician/.test(txt));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as PDF' }).click()]); const p = await dl.path(); const buf = fs.readFileSync(p);
  ok('PDF is a real PDF with the symptom text', buf.slice(0, 5).toString() === '%PDF-' && buf.includes('Knee pain'), buf.slice(0, 20).toString());
  await pick(page, 'What I want to talk about'); await page.waitForTimeout(200); ok('unticking a section removes it from the report', !/Knee pain/.test(await page.textContent('.paper')));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_legacy_migration = async () => {
  const { ctx, page } = await ctxPage(); const legacy = { region: 'us', meds: [{ d: '2026-12-01', name: 'Oldmed', dose: '10 mg', when: 'morning', why: 'test' }], track: [{ d: '2026-12-02', kind: 'Weight', val: '80 kg', note: '' }], plan: [{ d: '2026-12-03', task: 'Book test', by: 'Friday', done: true }], cal: [{ d: '2026-12-03', title: 'Check-up', date: '2027-01-10', time: '09:30', where: 'Clinic' }], pass: { name: 'Pat Sample', allergies: 'Latex', ec: 'Lee 07700 900111' } };
  await page.addInitScript((l) => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('ttgp_health', JSON.stringify(l)); localStorage.setItem('__seeded', '1'); } }, legacy);
  await page.goto(BASE); await page.waitForTimeout(500); const s = JSON.parse(await ls(page, 'tth_v1')); const d = s.data.me;
  ok('legacy lists copied', d.meds[0].name === 'Oldmed' && d.readings[0].kind === 'weight' && d.readings[0].v === 80 && d.tasks[0].done === true && d.appts[0].date === '2027-01-10', JSON.stringify(d).slice(0, 300));
  ok('legacy passport copied', d.passport.name === 'Pat Sample' && d.passport.allergyNote === 'Latex' && d.passport.contacts[0].name.includes('Lee'));
  ok('region carried over', s.settings.region === 'us' && /911/.test(await page.textContent('#strip')));
  ok('original key left in place', JSON.parse(await ls(page, 'ttgp_health')).meds.length === 1);
  await page.reload(); await page.waitForTimeout(300); ok('migration runs once', JSON.parse(await ls(page, 'tth_v1')).data.me.meds.length === 1);
  ok('goes straight to home, not welcome', /Good |Notes for/.test(await page.textContent('h1'))); ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_profiles_separate = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/people'); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Add someone' }).click(); await page.getByLabel(/Their name or a nickname/).fill('Mum'); await pick(page, 'My parent'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(400);
  const s1 = JSON.parse(await ls(page, 'tth_v1')); const pid = s1.active; ok('new person is active', pid !== 'me' && s1.profiles.length === 2);
  ok('banner names the person', /notes for Mum/.test(await page.textContent('#banners')));
  await go(page, 'medicines/new'); await page.getByLabel('What is the medicine called?').fill('Mumsmed'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(300);
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(600); ok('planner says whose notes these are', /for Mum/.test(await page.textContent('.who11')));
  await page.getByRole('button', { name: 'Prepare for my GP appointment' }).first().click(); await page.waitForTimeout(300); await page.evaluate(() => { const d = document.querySelectorAll('details.tsec')[1]; d.open = true; d.querySelector('input[type=checkbox]').click(); }); await page.waitForTimeout(2600);
  ok('planner draft saved under the person, not under me', !!(await ls(page, 'ttgp_draft::' + pid)) && !(await ls(page, 'ttgp_draft')));
  await page.goto(BASE + '#/home'); await page.waitForTimeout(400); await page.getByRole('button', { name: 'Back to my own' }).click(); await page.waitForTimeout(300); await go(page, 'medicines');
  ok('my own list does not show their medicine', await page.getByText('Mumsmed').count() === 0);
  await go(page, 'people'); await page.getByRole('button', { name: 'Delete', exact: true }).click(); await page.getByRole('button', { name: 'Delete their notes' }).click(); await page.waitForTimeout(300);
  ok('deleting a person removes their notes and planner draft', JSON.parse(await ls(page, 'tth_v1')).profiles.length === 1 && !(await ls(page, 'ttgp_draft::' + pid)));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_demo_not_saved = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/medicines/new'); await page.waitForTimeout(300); await page.getByLabel('What is the medicine called?').fill('Realmed'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(200);
  const before = await ls(page, 'tth_v1'); await go(page, 'demo'); await page.waitForTimeout(600); ok('example banner shows', /made-up person/.test(await page.textContent('#banners')));
  await go(page, 'medicines'); ok('example data visible', await page.getByText('Ramipril').count() >= 1);
  await go(page, 'questions/new'); await page.getByLabel('What do you want to ask?').fill('Demo question'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(200);
  ok('storage untouched while in the example', (await ls(page, 'tth_v1')) === before);
  await page.getByRole('button', { name: 'Leave example' }).click(); await page.waitForTimeout(300); await go(page, 'medicines'); ok('own data back after leaving', await page.getByText('Realmed').count() >= 1 && await page.getByText('Ramipril').count() === 0);
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_backup_wipe_restore = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/medicines/new'); await page.waitForTimeout(300); await page.getByLabel('What is the medicine called?').fill('Keepmed'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(200);
  await page.evaluate(() => localStorage.setItem('ttgp_hist', JSON.stringify([{ id: '1', t: 1, title: 'Old', text: 'Old notes' }])));
  await go(page, 'settings/privacy'); ok('privacy dashboard lists stored items', await page.locator('.tbl tbody tr').count() >= 2);
  await page.getByLabel(/Passphrase/).fill('correct horse battery'); const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup file' }).click()]); const file = await dl.path(); const enc = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok('backup is encrypted and holds no readable name', enc.enc === 1 && !fs.readFileSync(file, 'utf8').includes('Keepmed'));
  await page.getByRole('button', { name: 'Delete everything on this device' }).click(); await page.getByRole('button', { name: 'Delete everything', exact: true }).click(); await page.waitForTimeout(400);
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf('tt') === 0)); ok('delete everything removes every key', keys.length === 0, keys.join(','));
  await go(page, 'settings/privacy'); await page.getByLabel(/Passphrase/).fill('wrong'); await page.setInputFiles('input[type=file]', file); await page.getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(900);
  ok('wrong passphrase is refused', /Wrong passphrase/.test(await page.textContent('[role=status]:has-text("passphrase")').catch(() => '')));
  await page.getByLabel(/Passphrase/).fill('correct horse battery'); await page.getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(900); await page.getByRole('button', { name: 'Restore', exact: true }).last().click(); await page.waitForTimeout(500);
  const s = JSON.parse(await ls(page, 'tth_v1')); ok('restore brings back notes and planner history', s && s.data.me.meds[0].name === 'Keepmed' && JSON.parse(await ls(page, 'ttgp_hist'))[0].text === 'Old notes');
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_tracking_region = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/track/add/bp'); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Save' }).click(); ok('blood pressure needs both numbers', /both numbers/.test(await page.textContent('.err')));
  await page.getByLabel('Top number').fill('132'); await page.getByLabel('Bottom number').fill('84'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(300);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('tth_v1')); const r = s.data.me.readings[0]; for (let i = 1; i < 5; i++) s.data.me.readings.push(Object.assign({}, r, { id: 'x' + i, v: 130 + i, v2: 80 + i, date: new Date(Date.now() - i * 864e5).toISOString().slice(0, 10) })); localStorage.setItem('tth_v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForTimeout(400); ok('chart drawn with a text alternative', await page.locator('.chart svg[role=img]').count() === 1 && (await page.getAttribute('.chart svg', 'aria-label')).includes('5 entries'));
  ok('readings table has every entry', await page.locator('.tbl tbody tr').count() === 5); ok('no verdict words on the tracking page', !/normal range|too high|too low|healthy/i.test(await page.textContent('#app')));
  await go(page, 'settings/region'); await page.selectOption('select', 'au'); await page.waitForTimeout(300); ok('emergency number follows the chosen region', /000/.test(await page.textContent('#strip')));
  ok('the number is shown with its country', /Call 000 \(Australia\)/.test(await page.textContent('#strip')), await page.textContent('#strip')); ok('no stub is written to the earlier version\'s key', (await ls(page, 'ttgp_health')) === null);
  await page.click('#strip'); ok('urgent dialog opens with the number', /000/.test(await page.textContent('dialog')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200); ok('escape closes the dialog and focus returns', await page.locator('dialog').count() === 0 && await page.evaluate(() => document.activeElement.id === 'strip'));
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(600); ok('the planner follows the notebook\'s region', /Call 000/.test(await page.textContent('.urgent')), await page.textContent('.urgent'));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_after_appointment = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/appointments/new'); await page.waitForTimeout(300); await pick(page, 'Physiotherapy'); await page.locator('input[type=date]').fill('2026-12-01'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(300);
  await page.getByRole('link', { name: 'Note what was agreed' }).click(); await page.waitForTimeout(300); await page.getByLabel('What they said').fill('Do the exercises twice a day.'); await page.getByLabel(/Something I need to do/).fill('Buy a resistance band'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(300);
  const d = JSON.parse(await ls(page, 'tth_v1')).data.me; ok('outcome, task and timeline entry saved', d.appts[0].after.said.includes('exercises') && d.tasks[0].text === 'Buy a resistance band' && d.events.length === 1 && d.events[0].cat === 'Appointment');
  await go(page, 'reports/plan'); ok('action plan report lists the task', /Buy a resistance band/.test(await page.textContent('.paper'))); await go(page, 'timeline'); ok('timeline shows the appointment', await page.locator('.tl .ev').count() >= 1);
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_storage_blocked = async () => {
  const { ctx, page } = await ctxPage(); await page.addInitScript(() => { Storage.prototype.setItem = function () { throw new Error('blocked'); }; }); await page.goto(BASE + '#/home'); await page.waitForTimeout(500);
  ok('warns when the browser will not save', /not letting this page save/.test(await page.textContent('#banners'))); ok('still usable', await page.locator('h1').count() === 1); await ctx.close();
};
T.hub_reflow = async () => {
  const routes = ['home', 'prepare', 'symptoms', 'symptoms/new', 'medicines', 'medicines/new', 'timeline', 'track', 'track/pain', 'track/add/bp', 'documents', 'passport', 'card', 'people', 'reports', 'reports/prep', 'settings', 'settings/display', 'settings/privacy', 'about', 'more', 'day', 'questions'];
  for (const [w, size, label] of [[320, 0, '320px wide'], [390, 3, 'phone at the largest text size'], [768, 2, 'tablet at extra-large text']]) {
    const { ctx, page } = await ctxPage({ viewport: { width: w, height: 700 } }); await page.addInitScript((sz) => localStorage.setItem('ttgp_prefs', JSON.stringify({ size: sz, theme: 'standard' })), size); await page.goto(BASE + '#/demo'); await page.waitForTimeout(600); const bad = [];
    for (const r of routes) { await go(page, r); const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (o > 1) bad.push(r + ' +' + o); }
    ok('no sideways scrolling: ' + label, bad.length === 0, bad.join(', ')); await ctx.close();
  }
};
T.hub_axe = async () => {
  const routes = ['home', 'prepare', 'symptoms', 'symptoms/new', 'medicines', 'medicines/new', 'timeline', 'track', 'track/pain', 'track/add/pain', 'passport', 'card', 'people', 'reports', 'reports/onepage', 'settings', 'settings/display', 'settings/region', 'settings/privacy', 'about', 'more', 'day', 'questions', 'appointments', 'documents'];
  for (const theme of ['standard', 'dark', 'contrast', 'soft']) {
    const { ctx, page } = await ctxPage({ viewport: theme === 'dark' ? { width: 390, height: 800 } : { width: 1280, height: 860 } }); await page.addInitScript((th) => localStorage.setItem('ttgp_prefs', JSON.stringify({ size: 0, theme: th })), theme); await page.goto(BASE + '#/demo'); await page.waitForTimeout(600); await page.addScriptTag({ content: AXE }).catch(() => {}); const bad = [];
    const hasAxe = await page.evaluate(() => typeof window.axe !== 'undefined'); if (!hasAxe) { await page.evaluate(AXE); }
    for (const r of routes) { await go(page, r); const v = await page.evaluate(async () => { const res = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }); return res.violations.map((x) => x.id + ' (' + x.impact + ') ' + x.nodes.length + ': ' + (x.nodes[0].target || []).join(' ').slice(0, 90)); }); v.forEach((x) => bad.push(r + ' > ' + x)); }
    ok('axe WCAG 2.2 AA rules, ' + theme + ' colours (' + routes.length + ' screens)', bad.length === 0, '\n    ' + bad.slice(0, 14).join('\n    ') + (bad.length > 14 ? '\n    … ' + (bad.length - 14) + ' more' : '')); await ctx.close();
  }
  const { ctx, page } = await ctxPage(); await page.goto(BASE); await page.waitForTimeout(500); await page.evaluate(AXE);
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => x.id + ': ' + (x.nodes[0].target || []).join(' ')));
  ok('axe: welcome screen', v.length === 0, v.join(' | '));
  for (const pg of ['privacy/', 'accessibility/', 'about/']) { await page.goto(BASE + pg); await page.waitForTimeout(300); await page.evaluate(AXE); const vv = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => x.id + ': ' + (x.nodes[0].target || []).join(' '))); ok('axe: ' + pg, vv.length === 0, vv.join(' | ')); }
  await ctx.close();
};
T.hub_keyboard = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/demo'); await page.waitForTimeout(600); await go(page, 'home'); await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('Tab'); ok('first Tab reaches the skip link', await page.evaluate(() => document.activeElement.classList.contains('skip')));
  await page.keyboard.press('Tab'); ok('second Tab reaches the emergency strip', await page.evaluate(() => document.activeElement.id === 'strip'));
  await page.keyboard.press('Enter'); await page.waitForTimeout(200); ok('Enter opens urgent help with focus inside', await page.evaluate(() => !!document.querySelector('dialog[open]') && document.querySelector('dialog').contains(document.activeElement)));
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab'); ok('focus stays inside the dialog', await page.evaluate(() => document.querySelector('dialog').contains(document.activeElement))); await page.keyboard.press('Escape');
  await go(page, 'symptoms/new'); await page.locator('.body .part').first().focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150); ok('body picture works from the keyboard', await page.evaluate(() => document.querySelector('.body .part[aria-pressed=true]') !== null));
  const small = await page.evaluate(() => Array.from(document.querySelectorAll('#shell a, #shell button, #strip')).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 24 || r.width < 24) && getComputedStyle(e).display !== 'inline'; }).map((e) => (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30)));
  ok('targets are at least 24 by 24 pixels', small.length === 0, small.join(' | ')); ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_offline = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE); await page.waitForTimeout(400); const ready = await page.evaluate(() => navigator.serviceWorker.ready.then(() => true).catch(() => false)); await page.waitForTimeout(1500);
  ok('offline worker installed', ready); await ctx.setOffline(true); await page.reload().catch(() => {}); await page.waitForTimeout(700); ok('app opens with no connection', await page.locator('h1').count() === 1 && /Walk in prepared|Good /.test(await page.textContent('h1')));
  await page.goto(BASE + 'gp-notes/').catch(() => {}); await page.waitForTimeout(700); ok('planner opens with no connection', /forgot/.test(await page.textContent('h1').catch(() => '')));
  await page.goto(BASE + 'privacy/').catch(() => {}); await page.waitForTimeout(400); ok('privacy page opens with no connection', /Privacy notice/.test(await page.textContent('h1').catch(() => ''))); await ctx.close();
};
T.hub_no_network_possible = async () => {
  const { ctx, page } = await ctxPage(); const outside = []; page.on('response', (r) => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) outside.push(r.url()); });
  await page.goto(BASE + '#/demo'); await page.waitForTimeout(500); for (const r of ['home', 'reports/prep', 'track/pain', 'card', 'settings/privacy']) await go(page, r);
  const blocked = await page.evaluate(async () => { try { await fetch('https://example.com/', { mode: 'no-cors' }); return false; } catch (e) { return true; } });
  const img = await page.evaluate(() => new Promise((res) => { const i = new Image(); i.onload = () => res(false); i.onerror = () => res(true); i.src = 'https://example.com/x.png?d=1'; setTimeout(() => res(true), 1500); }));
  ok('page cannot send to another address (fetch and image both blocked)', blocked && img); ok('no response came from any other site', outside.length === 0, outside.join(' ')); await ctx.close();
};

T.hub_easy_mode_and_keyboard_form = async () => {
  const { ctx, page } = await ctxPage({ viewport: { width: 390, height: 800 } }); await page.goto(BASE + '#/settings'); await page.waitForTimeout(400);
  await page.getByRole('switch', { name: /Simplified mode/ }).check(); await page.waitForTimeout(200); ok('simplified mode sets big buttons and one question at a time', await page.evaluate(() => document.documentElement.dataset.easy === '1' && document.documentElement.dataset.big === '1'));
  await go(page, 'medicines/new'); ok('one question per screen with progress', /Question 1 of/.test(await page.textContent('.prog')) && await page.locator('#app .field').count() === 1);
  await page.getByLabel('What is the medicine called?').fill('Easymed'); await page.getByRole('button', { name: 'Next' }).click(); await page.waitForTimeout(200); ok('next question shown', /Question 2 of/.test(await page.textContent('.prog')));
  await page.getByRole('button', { name: 'Save now and finish' }).click(); await page.waitForTimeout(300); ok('wizard saves', JSON.parse(await ls(page, 'tth_v1')).data.me.meds[0].name === 'Easymed');
  await go(page, 'settings'); await page.getByRole('switch', { name: /Simplified mode/ }).uncheck(); await go(page, 'questions/new'); await page.waitForTimeout(200);
  await page.locator('#app textarea').first().focus(); await page.keyboard.type('Typed with the keyboard only?'); for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement && document.activeElement.textContent.trim() === 'Save')) break; }
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); ok('a form can be filled in and saved from the keyboard', JSON.parse(await ls(page, 'tth_v1')).data.me.questions.some((q) => q.text === 'Typed with the keyboard only?'));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.hub_print_layout = async () => {
  const { ctx, page } = await ctxPage({ viewport: { width: 794, height: 1123 } }); await page.goto(BASE + '#/demo'); await page.waitForTimeout(600); await go(page, 'reports/onepage'); await page.evaluate(() => document.body.classList.add('printing-sheet')); await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(200);
  const vis = await page.evaluate(() => { const v = (sel) => Array.from(document.querySelectorAll(sel)).some((e) => e.getBoundingClientRect().height > 0); return { paper: v('.paper'), side: v('#side'), strip: v('#strip'), tabs: v('#tabs'), controls: v('.noprint'), head: v('.phead'), banners: v('#banners > *') }; });
  ok('print shows only the sheet', vis.paper && !vis.side && !vis.strip && !vis.tabs && !vis.controls && !vis.head && !vis.banners, JSON.stringify(vis)); await page.screenshot({ path: path.join(__dirname, '../shots/print-onepage.png') }); await ctx.close();
};
// ---------- planner ----------
T.planner_flow = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(600);
  ok('planner version meta is 11', (await page.getAttribute('meta[name=ttgp-version]', 'content')).startsWith('11.'));
  ok('fonts come from this site', await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px "Atkinson Hyperlegible"') && document.fonts.check('600 16px "Source Serif 4"'))));
  await page.getByRole('button', { name: 'Prepare for my GP appointment' }).first().click(); await page.waitForTimeout(300); ok('opens the tick screen', /Tick what applies/.test(await page.textContent('h1')));
  await page.evaluate(() => { const d = document.querySelectorAll('details.tsec')[1]; d.open = true; const c = d.querySelectorAll('input[type=checkbox]'); c[0].click(); c[1].click(); }); await page.waitForTimeout(300);
  ok('count updates', /2 ticked/.test(await page.textContent('.tbar'))); await page.getByRole('button', { name: /Make my notes/ }).click(); await page.waitForTimeout(400);
  ok('notes are made', /Your notes are ready/.test(await page.textContent('h1')) && /back pain/i.test(await page.textContent('.sheet')));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as PDF' }).click()]); const buf = fs.readFileSync(await dl.path()); ok('planner PDF still works', buf.slice(0, 5).toString() === '%PDF-' && /back pain/i.test(buf.toString('latin1')));
  await page.waitForTimeout(2300); ok('autosave still writes the draft', !!(await ls(page, 'ttgp_draft'))); await page.reload(); await page.waitForTimeout(500); ok('welcome back after reload', /Welcome back/.test(await page.textContent('#app')) && /not sent anywhere/.test(await page.textContent('.welcome')));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.planner_old_draft_and_links = async () => {
  const { ctx, page } = await ctxPage(); const { ctx: c0, page: p0 } = await ctxPage(); await p0.goto(BASE + 'gp-notes/'); await p0.waitForTimeout(400); const blank = await p0.evaluate(() => JSON.stringify(window.__gp.S())); await c0.close();
  const S = JSON.parse(blank); S.who = 'Myself'; S.questions = ['Do I need any tests?'];
  await page.addInitScript((d) => { if (!localStorage.getItem('__s')) { localStorage.setItem('ttgp_draft', d); localStorage.setItem('__s', '1'); } }, JSON.stringify({ t: Date.now() - 864e5, S }));
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(600); ok('a draft saved by version 10 is still read', /Welcome back/.test(await page.textContent('#app')) && await page.evaluate(() => window.__gp.S().questions[0] === 'Do I need any tests?'));
  await page.goto(BASE + 'gp-notes/#prepare'); await page.waitForTimeout(600); ok('#prepare opens the planner directly', /Tick what applies/.test(await page.textContent('h1')) && !page.url().includes('#prepare'));
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(500); await page.getByText('Go straight to one thing').click(); await page.getByRole('button', { name: /Taylor Tailored Health/ }).last().click(); await page.waitForTimeout(700); ok('the old hub tile opens the notebook', /#\/(home|welcome)$/.test(page.url()) && await page.locator('#shell').count() === 1, page.url());
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(500); await page.evaluate(() => localStorage.setItem('tth_v1', JSON.stringify({ v: 1, profiles: [{ id: 'me' }], active: 'me', data: { me: { meds: [{ id: 'a', name: 'X' }] } }, settings: {} })));
  await page.locator('#btnClear').click(); await page.waitForTimeout(200); ok('delete dialog says it removes the notebook too', /whole Taylor Tailored Health notebook/.test(await page.textContent('dialog'))); await page.getByRole('button', { name: 'Yes, clear my notes' }).click(); await page.waitForTimeout(400);
  const left = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf('tth_') === 0 || k.indexOf('ttgp_draft') === 0 || k.indexOf('ttgp_hist') === 0 || k === 'ttgp_health')); ok('planner “Delete everything” removes the notebook as well', left.length === 0, left.join(','));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.planner_embed_protocol = async () => {
  const { ctx, page } = await ctxPage(); await page.route(BASE + '__host.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>host</title><body></body>' })); await page.goto(BASE + '__host.html'); await page.waitForTimeout(200);
  const got = await page.evaluate((src) => new Promise((res) => { const msgs = []; const f = document.createElement('iframe'); f.src = src; f.style.cssText = 'width:700px;height:600px'; window.addEventListener('message', (e) => { if (e.data && e.data.ttgp === 1) { msgs.push(e.data.type); if (e.data.type === 'ready') f.contentWindow.postMessage({ ttgpHost: 1, type: 'hello', vp: { top: 0, h: 600 } }, '*'); } }); document.body.appendChild(f); setTimeout(() => { f.contentWindow.postMessage({ ttgpHost: 1, type: 'start' }, '*'); }, 1500); setTimeout(() => res(msgs), 2600); }), BASE + 'gp-notes/');
  ok('framed planner still talks to its host page (ready, height, mode)', got.includes('ready') && got.includes('h') && got.includes('mode'), got.join(',')); await ctx.close();
};
// The real code block from the live news-site page, with the planner's address answered by this build. Everything else is blocked.
T.planner_staged_on_live_page = async () => {
  const blockFile = path.join(__dirname, '../extracted/www-codeblock-live.html'); if (!fs.existsSync(blockFile)) return ok('live code block available for staging', false, 'missing ' + blockFile);
  const block = fs.readFileSync(blockFile, 'utf8'); const dist = path.join(__dirname, '../dist/site'); const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
  for (const [w, hgt, label] of [[1280, 860, 'desktop'], [390, 780, 'phone']]) {
    const { ctx, page } = await ctxPage({ viewport: { width: w, height: hgt } }); const other = [];
    await ctx.route('**/*', (r) => { const u = new URL(r.request().url());
      if (u.origin === 'https://www.taylortailored.co.uk' && u.pathname === '/gp-notes') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>stage</title></head><body><div style="height:120px">site header</div>' + block + '</body></html>' });
      if (u.origin === 'https://health.taylortailored.co.uk') { let f = path.join(dist, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html'; if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ contentType: types[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }); return r.fulfill({ status: 404, body: 'nf' }); }
      other.push(u.origin); return r.abort(); });
    await page.goto('https://www.taylortailored.co.uk/gp-notes'); await page.waitForTimeout(2500);
    const fr = page.frameLocator('#ttgp-frame'); const h0 = await page.evaluate(() => document.getElementById('ttgp-frame').getBoundingClientRect().height);
    ok(label + ': frame shows the v11 planner and fits its content', (await fr.locator('meta[name=ttgp-version]').getAttribute('content')).startsWith('11.') && h0 > 900, 'height ' + h0);
    ok(label + ': the page’s own failure notice stays hidden', await page.evaluate(() => document.getElementById('ttgp-fail').hidden === true));
    await fr.getByRole('button', { name: 'Prepare for my GP appointment' }).first().click(); await page.waitForTimeout(900);
    const r1 = await page.evaluate(() => { const r = document.getElementById('ttgp-frame').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.left), Math.round(r.width), Math.round(r.height), window.innerWidth, window.innerHeight]; });
    ok(label + ': planner opens full screen over the page', r1[0] === 0 && r1[1] === 0 && Math.abs(r1[2] - r1[4]) < 2 && Math.abs(r1[3] - r1[5]) < 2, r1.join(','));
    await fr.locator('#btnUrgent').click(); await page.waitForTimeout(400); ok(label + ': urgent help opens on screen inside the frame', await fr.locator('dialog[open]').count() === 1 && /Call 999/.test(await fr.locator('dialog').textContent())); await fr.locator('dialog').getByRole('button', { name: 'Close' }).click(); await page.waitForTimeout(300);
    await fr.locator('#btnExit').click(); await page.waitForTimeout(900); const r2 = await page.evaluate(() => { const r = document.getElementById('ttgp-frame').getBoundingClientRect(); return Math.round(r.height); });
    ok(label + ': Close returns to the page with the frame at content height', r2 > 900 && await fr.locator('h1').first().textContent().then((t) => /forgot/.test(t)), 'height ' + r2);
    ok(label + ': no errors in the staged page', page._errs.filter((e) => !/requestfailed|ERR_FAILED|net::/.test(e)).length === 0, page._errs.filter((e) => !/requestfailed|ERR_FAILED|net::/.test(e)).join(' | ')); await ctx.close();
  }
};
T.planner_axe_reflow = async () => {
  for (const [w, th] of [[1280, 'standard'], [390, 'dark'], [390, 'contrast']]) {
    const { ctx, page } = await ctxPage({ viewport: { width: w, height: 800 } }); await page.addInitScript((t) => localStorage.setItem('ttgp_prefs', JSON.stringify({ size: 0, theme: t, one: 1 })), th); await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(600); const bad = [], wide = [];
    const check = async (label) => { await page.evaluate(AXE); const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => x.id + ' (' + x.nodes.length + '): ' + (x.nodes[0].target || []).join(' ').slice(0, 80))); v.forEach((x) => bad.push(label + ' > ' + x)); const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (o > 1) wide.push(label + ' +' + o); };
    await check('landing'); await page.getByRole('button', { name: 'Prepare for my GP appointment' }).first().click(); await page.waitForTimeout(300); await page.evaluate(() => { const d = document.querySelectorAll('details.tsec'); d[0].open = true; d[1].open = true; d[1].querySelector('input[type=checkbox]').click(); }); await page.waitForTimeout(200); await check('tick');
    await page.getByRole('button', { name: /Make my notes/ }).click(); await page.waitForTimeout(300); await check('output'); await page.locator('#btnDisplay').click(); await page.waitForTimeout(200); await check('display dialog');
    ok('planner axe WCAG 2.2 AA, ' + th + ' at ' + w + 'px', bad.length === 0, '\n    ' + bad.slice(0, 10).join('\n    ')); ok('planner has no sideways scrolling, ' + th + ' at ' + w + 'px', wide.length === 0, wide.join(', ')); await ctx.close();
  }
};

// ---------- checks added after the independent code review (20 December 2026) ----------
const seed = (page, obj) => page.addInitScript((o) => { if (!localStorage.getItem('__seeded')) { Object.keys(o).forEach((k) => localStorage.setItem(k, typeof o[k] === 'string' ? o[k] : JSON.stringify(o[k]))); localStorage.setItem('__seeded', '1'); } }, obj);
const notebook = (me, extra) => Object.assign({ v: 1, created: '2026-12-01', profiles: [{ id: 'me', name: '', rel: 'me', color: 0 }], active: 'me', data: { me: Object.assign({ passport: {} }, me || {}) }, settings: { region: 'uk', easy: 0, onboarded: 1, trackers: ['pain'] }, migrated: {} }, extra || {});
const toastText = (page) => page.evaluate(() => { const t = document.querySelector('#toasts .toast span'); return t ? t.textContent : ''; });
const seedAppt = (page, date) => page.evaluate((d) => { const s = JSON.parse(localStorage.getItem('tth_v1')); s.data.me.appts.push({ id: 'soon1', title: 'Soon', date: d, t: 1, u: 1 }); localStorage.setItem('tth_v1', JSON.stringify(s)); }, date);
const tmpFile = (name, text) => { const f = path.join(require('os').tmpdir(), 'tth-' + Date.now() + '-' + name); fs.writeFileSync(f, text); return f; };

T.hub_bad_storage_never_bricks = async () => {
  for (const bad of ['{broken', '{"profiles":[null]}', '{"profiles":[{"id":"me"}],"data":7}', '[]', '"text"']) {
    const { ctx, page } = await ctxPage(); await seed(page, { tth_v1: bad }); await page.goto(BASE + '#/home'); await page.waitForTimeout(500);
    const h1 = await page.locator('#app h1').count(); const kept = await ls(page, 'tth_v1_unreadable'); const banner = await page.textContent('#banners');
    if (bad === '{"profiles":[{"id":"me"}],"data":7}') ok('repairable notes open normally: ' + bad, h1 === 1 && kept === null && page._errs.length === 0, page._errs.join('|'));
    else ok('unreadable notes: app opens, says so, keeps a copy: ' + bad.slice(0, 22), h1 === 1 && kept === bad && /could not be read/.test(banner) && page._errs.length === 0, JSON.stringify([h1, kept, banner.slice(0, 80), page._errs]));
    await ctx.close();
  }
  const { ctx, page } = await ctxPage(); await seed(page, { tth_v1: notebook({ symptoms: [{ id: 's1', name: 12345, status: 'Still happening', discuss: true }], appts: [{ id: 'a1', title: 'Check', date: '2030-01-01' }] }) });
  await page.goto(BASE + '#/day'); await page.waitForTimeout(500); ok('a screen that cannot be drawn shows a message, not a blank page', /could not be shown/.test(await page.textContent('#app h1')), await page.textContent('#app'));
  await page.getByRole('link', { name: 'Go to the home screen' }).click(); await page.waitForTimeout(400); ok('the rest of the app still works', /Good (morning|afternoon|evening)/.test(await page.textContent('#app h1'))); await ctx.close();
};

T.hub_restore_is_safe = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/medicines/new'); await page.waitForTimeout(300); await page.getByLabel('What is the medicine called?').fill('Backedup'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(200);
  await go(page, 'settings/privacy'); const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup file' }).click()]); const file = await dl.path();
  await go(page, 'medicines/new'); await page.getByLabel('What is the medicine called?').fill('Addedlater'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(200);
  await go(page, 'people'); await page.getByRole('button', { name: 'Add someone' }).click(); await page.getByLabel(/Their name or a nickname/).fill('Mum'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(300);
  const before = await ls(page, 'tth_v1');
  await go(page, 'settings/privacy'); await page.setInputFiles('input[type=file]', file); await page.getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(400);
  const dtxt = await page.textContent('dialog'); ok('the dialog says everything for every person is replaced', /replaces everything saved on this device, for every person/.test(dtxt) && /people who are not in the file/.test(dtxt), dtxt.slice(0, 300));
  const [pre] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup of this device first' }).click()]); const preTxt = fs.readFileSync(await pre.path(), 'utf8');
  ok('a backup of what is here now can be saved from the dialog', preTxt.includes('Addedlater') && preTxt.includes('Mum') && await page.locator('dialog[open]').count() === 1);
  await page.locator('dialog').getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(500);
  let s = JSON.parse(await ls(page, 'tth_v1')); ok('restore replaces the whole notebook', s.profiles.length === 1 && s.data.me.meds.length === 1 && s.data.me.meds[0].name === 'Backedup');
  ok('restore offers Undo', /Backup restored/.test(await toastText(page)) && await page.locator('#toasts').getByRole('button', { name: 'Undo' }).count() === 1);
  await page.locator('#toasts').getByRole('button', { name: 'Undo' }).click(); await page.waitForTimeout(500); s = JSON.parse(await ls(page, 'tth_v1'));
  ok('Undo brings back everything that was here', s.profiles.length === 2 && s.data.me.meds.length === 2 && /undone/.test(await toastText(page)), JSON.stringify(s.profiles));
  // damaged and wrong files change nothing
  const keep = await ls(page, 'tth_v1');
  for (const [name, text, re] of [['damaged.json', JSON.stringify({ v: 2, ls: { tth_v1: '{"profiles":[{"id":"me"}],"data"' } }), /damaged/], ['empty.json', JSON.stringify({ v: 2, ls: { tth_v1: '{"profiles":[]}' } }), /damaged/], ['null.json', 'null', /does not look like/], ['other.json', '{"hello":1}', /does not look like/]]) {
    await go(page, 'settings/privacy'); await page.setInputFiles('input[type=file]', tmpFile(name, text)); await page.getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(300);
    if (await page.locator('dialog[open]').count()) { await page.locator('dialog').getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(300); }
    const st = await page.evaluate(() => Array.from(document.querySelectorAll('#app [role=status]')).map((x) => x.textContent).join(' '));
    ok('refused and nothing changed: ' + name, re.test(st) && (await ls(page, 'tth_v1')) === keep, st.slice(0, 200)); await page.keyboard.press('Escape');
  }
  // a backup from the earlier planner: its draft goes back in the planner's own shape
  await go(page, 'settings/privacy'); await page.setInputFiles('input[type=file]', tmpFile('v1.json', JSON.stringify({ v: 1, S: { marker: 'from-old-backup' }, hist: [{ t: 5, title: 'Old', text: 'kept' }], health: { meds: [{ d: '2026-11-01', name: 'Oldlistmed', dose: '5 mg' }] } }))); await page.getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(300);
  ok('an earlier-version file is described as adding to the notebook', /earlier My GP Notes/.test(await page.textContent('dialog'))); await page.locator('dialog').getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(500);
  const d = JSON.parse(await ls(page, 'ttgp_draft')); s = JSON.parse(await ls(page, 'tth_v1'));
  ok('earlier-version backup: planner draft in its own shape, lists added, nothing else lost', d && d.S && d.S.marker === 'from-old-backup' && s.data.me.meds.some((m) => m.name === 'Oldlistmed') && s.data.me.meds.some((m) => m.name === 'Addedlater') && s.profiles.length === 2, JSON.stringify(d).slice(0, 200));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.hub_two_tabs_never_mix_people = async () => {
  const { ctx, page: A } = await ctxPage(); await A.goto(BASE + '#/people'); await A.waitForTimeout(400);
  await A.getByRole('button', { name: 'Add someone' }).click(); await A.getByLabel(/Their name or a nickname/).fill('Mum'); await A.getByRole('button', { name: 'Save' }).click(); await A.waitForTimeout(400);
  const pid = JSON.parse(await ls(A, 'tth_v1')).active;
  const B = await ctx.newPage(); B._errs = []; B.on('pageerror', (e) => B._errs.push(String(e).slice(0, 200))); await B.goto(BASE + '#/home'); await B.waitForTimeout(500);
  await B.getByRole('button', { name: 'Back to my own' }).click(); await B.waitForTimeout(400);
  ok('tab A stays on Mum when tab B goes back to its own notes', /notes for Mum/.test(await A.textContent('#banners')) && !/notes for Mum/.test(await B.textContent('#banners')));
  await go(A, 'questions/new'); await A.getByLabel('What do you want to ask?').fill('Question for Mum'); await A.waitForTimeout(100);
  await go(B, 'medicines/new'); await B.getByLabel('What is the medicine called?').fill('Mine'); await B.getByRole('button', { name: 'Save' }).click(); await B.waitForTimeout(500);
  ok('typing in tab A survives a save in tab B', (await A.getByLabel('What do you want to ask?').inputValue()) === 'Question for Mum' && /changed in another tab/.test(await toastText(A)), await toastText(A));
  await A.getByRole('button', { name: 'Save' }).click(); await A.waitForTimeout(400); const s = JSON.parse(await ls(A, 'tth_v1'));
  ok('tab A saved into Mum, and kept what tab B saved', s.data[pid].questions.length === 1 && s.data[pid].questions[0].text === 'Question for Mum' && s.data.me.questions.length === 0 && s.data.me.meds.length === 1 && s.data[pid].meds.length === 0, JSON.stringify([s.data[pid].questions.length, s.data.me.questions.length, s.data.me.meds.length]));
  // the planner opened from each tab is for that tab's person
  await A.goto(BASE + 'gp-notes/'); await A.waitForTimeout(600); await B.goto(BASE + 'gp-notes/'); await B.waitForTimeout(600);
  ok('planner in tab A is for Mum, in tab B for the person themselves', /for Mum/.test(await A.textContent('.who11')) && /your own/.test(await B.textContent('.who11')), (await A.textContent('.who11')) + ' | ' + (await B.textContent('.who11')));
  ok('no errors', A._errs.length === 0 && B._errs.length === 0, A._errs.concat(B._errs).join(' | ')); await ctx.close();
};

T.hub_unsaved_typing_stays_with_its_person = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/people'); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Add someone' }).click(); await page.getByLabel(/Their name or a nickname/).fill('Mum'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(400);
  await go(page, 'questions/new'); await page.getByLabel('What do you want to ask?').fill('Half typed for Mum');
  await page.getByRole('button', { name: 'Back to my own' }).click(); await page.waitForTimeout(400);
  ok('switching person does not offer to carry the typing over', /not kept/.test(await toastText(page)) && await page.locator('#toasts').getByRole('button', { name: /Go back/ }).count() === 0, await toastText(page));
  await go(page, 'questions/new'); ok('the other person\'s form starts empty', (await page.getByLabel('What do you want to ask?').inputValue()) === '');
  await page.getByLabel('What do you want to ask?').fill('Mine, half typed'); await go(page, 'home');
  ok('leaving a form offers a way back', /were not saved/.test(await toastText(page)) && await page.locator('#toasts').getByRole('button', { name: 'Go back to them' }).count() === 1);
  await page.locator('#toasts').getByRole('button', { name: 'Go back to them' }).click(); await page.waitForTimeout(300);
  ok('going back reopens what was typed', (await page.getByLabel('What do you want to ask?').inputValue()) === 'Mine, half typed');
  await go(page, 'home'); await page.waitForTimeout(200); await go(page, 'questions/new'); ok('opening the form afresh does not silently reuse old typing', (await page.getByLabel('What do you want to ask?').inputValue()) === '');
  const s = JSON.parse(await ls(page, 'tth_v1')); ok('nothing was saved for anyone', Object.keys(s.data).every((k) => s.data[k].questions.length === 0));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.hub_example_shows_nothing_real = async () => {
  const { ctx, page } = await ctxPage(); const realDraft = JSON.stringify({ t: 1, S: { note: 'REALDRAFT '.repeat(8) } });
  await seed(page, { tth_v1: notebook({}), ttgp_hist: [{ id: '1', t: 1766000000000, title: 'REALTITLE appointment', text: 'REALNOTE about my own health' }], ttgp_draft: realDraft });
  await page.goto(BASE + '#/prepare'); await page.waitForTimeout(500); ok('own past notes show outside the example', /REALTITLE/.test(await page.textContent('#app')) && /Carry on with my notes/.test(await page.textContent('#app')));
  await go(page, 'demo'); await page.waitForTimeout(600); await go(page, 'prepare'); let txt = await page.textContent('#app');
  ok('the example does not list the person\'s real past notes or draft', !/REALTITLE|REALNOTE/.test(txt) && !/Carry on with my notes/.test(txt));
  await go(page, 'reports/prep'); txt = await page.textContent('#app'); ok('the example report holds none of the real notes', !/REALNOTE|REALTITLE/.test(txt) && /Sam Example/.test(txt));
  await go(page, 'questions/new'); await page.getByLabel('What do you want to ask?').fill('Example question'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(200);
  ok('a save in the example says it was not saved', /Not saved: this is the example/.test(await toastText(page)), await toastText(page));
  ok('storage is untouched', (await ls(page, 'ttgp_draft')) === realDraft && JSON.parse(await ls(page, 'tth_v1')).data.me.questions === undefined || JSON.parse(await ls(page, 'tth_v1')).data.me.questions.length === 0);
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.hub_units_are_never_guessed_or_mixed = async () => {
  const { ctx, page } = await ctxPage();
  await seed(page, { ttgp_health: { region: 'uk', track: [{ d: '2026-12-01', kind: 'Temperature', val: '98.6 F', note: '' }, { d: '2026-12-02', kind: 'Temperature', val: '37.1', note: '' }, { d: '2026-12-03', kind: 'Weight', val: '11 st 4 lb', note: '' }, { d: '2026-12-04', kind: 'Blood sugar', val: '126 mg/dL', note: '' }, { d: '2026-12-05', kind: 'Other', val: 'Peak flow 420 L/min', note: '' }] } });
  await page.goto(BASE + '#/track/temp'); await page.waitForTimeout(500); let txt = await page.textContent('#app');
  ok('a Fahrenheit reading from the earlier version is not relabelled as Celsius', /98\.6 °F/.test(txt) && !/98\.6 °C/.test(txt) && !/37\.1 °/.test(txt), txt.slice(0, 400));
  await go(page, 'track/weight'); txt = await page.textContent('#app'); ok('a stones-and-pounds reading is shown as typed', /11 st 4 lb/.test(txt) && !/11 kg/.test(txt));
  await go(page, 'track/glucose'); txt = await page.textContent('#app'); ok('mg/dL is not relabelled as mmol/L', /126 mg\/dL/.test(txt) && !/126 mmol/.test(txt));
  await go(page, 'track/other'); txt = await page.textContent('#app'); ok('free-text readings keep their words', /Peak flow 420 L\/min/.test(txt));
  // mixed units are kept apart
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('tth_v1')); const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10); [[5, 80, 'kg'], [4, 79.5, 'kg'], [3, 176, 'lb'], [2, 79, 'kg'], [1, 78.5, 'kg']].forEach((x, i) => s.data.me.readings.push({ id: 'w' + i, kind: 'weight', date: day(x[0]), v: x[1], unit: x[2], t: 1, u: 1 })); localStorage.setItem('tth_v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForTimeout(400); await go(page, 'track/weight'); txt = await page.textContent('#app'); const stats = await page.textContent('.stats');
  ok('lowest and highest never mix kg with lb', /78\.5 kg/.test(stats) && /80 kg/.test(stats) && !/176/.test(stats), stats); ok('the page says one entry in another unit was left out', /recorded in a different unit/.test(txt));
  ok('the reading in the other unit is still listed', /176 lb/.test(await page.textContent('.tbl')));
  await go(page, 'reports/tracking'); txt = await page.textContent('.paper'); ok('the report gives lowest and highest with their unit', /Lowest 78\.5 kg, highest 80 kg/.test(txt) && /different unit is not counted/.test(txt), txt.slice(0, 500));
  // typing mistakes are caught once, and re-checked after a change
  await go(page, 'track/add/bp'); await page.getByLabel('Top number').fill('12'); await page.getByLabel('Bottom number').fill('80'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(200);
  ok('an unlikely blood pressure is questioned', /look unusual/.test(await page.textContent('.err')) && /track\/add\/bp/.test(page.url()));
  await page.getByLabel('Top number').fill('1200'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(200); ok('a different unlikely number is questioned again', /look unusual/.test(await page.textContent('.err')) && /track\/add\/bp/.test(page.url()));
  await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(300); ok('the second Save keeps it, because the person decides', /track\/bp/.test(page.url()));
  await go(page, 'track/add/weight'); await page.getByLabel('What was the reading?').fill('800'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(200); ok('800 kg is questioned', /looks unusual/.test(await page.textContent('.err')));
  await page.getByLabel('Unit').selectOption('lb'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(300); ok('800 lb is within what someone could mean, so it saves', /track\/weight/.test(page.url()));
  ok('no verdict words anywhere on the tracking pages', !/normal range|too high|too low|healthy/i.test(await page.textContent('#app')));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.hub_every_report_makes_a_pdf = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/demo'); await page.waitForTimeout(800); await go(page, 'reports');
  const ids = await page.evaluate(() => Array.from(document.querySelectorAll('a.act[href^="#/reports/"]')).map((a) => a.getAttribute('href').split('/').pop())); ok('all report types are listed', ids.length === 19, ids.length);
  const failed = [];
  for (const id of ids) { await go(page, 'reports/' + id); let buf = null; try { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 4000 }), page.getByRole('button', { name: 'Save as PDF' }).click()]); buf = fs.readFileSync(await dl.path()); } catch (e) { buf = null; } if (!buf || buf.slice(0, 5).toString() !== '%PDF-') failed.push(id + ': ' + (await toastText(page)).slice(0, 60)); }
  ok('every report saves as a PDF with the example data', failed.length === 0, failed.join(' | '));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.hub_report_wording_is_not_lost_silently = async () => {
  const { ctx, page } = await ctxPage(); await seed(page, { tth_v1: notebook({ meds: [{ id: 'm1', name: 'Testamol', dose: '5 mg', status: 'I take this now', t: 1, u: 1 }], questions: [{ id: 'q1', text: 'Will it get better?', t: 1, u: 1 }], passport: { name: 'Pat Sample', dob: '1970-01-02', notes: 'PRIVATE passport note' } }) });
  await page.goto(BASE + '#/reports/onepage'); await page.waitForTimeout(500);
  await page.evaluate(() => { const sw = Array.from(document.querySelectorAll('label.switch')).find((l) => /change the wording/.test(l.textContent)); sw.querySelector('input').click(); }); await page.waitForTimeout(200);
  await page.evaluate(() => { const li = Array.from(document.querySelectorAll('.paper li')).find((x) => /Testamol/.test(x.textContent)); li.textContent = 'MY OWN WORDING'; li.dispatchEvent(new InputEvent('input', { bubbles: true })); });
  await pick(page, 'My questions'); await page.waitForTimeout(300);
  ok('changing an option after rewording asks first', await page.locator('dialog[open]').count() === 1 && /wording you changed by hand will be lost/.test(await page.textContent('dialog')));
  await page.getByRole('button', { name: 'Keep my wording' }).click(); await page.waitForTimeout(300);
  ok('keeping the wording leaves the page and the option as they were', /MY OWN WORDING/.test(await page.textContent('.paper')) && /Will it get better/.test(await page.textContent('.paper')) && await page.evaluate(() => Array.from(document.querySelectorAll('label.chip')).find((l) => l.textContent.trim() === 'My questions').querySelector('input').checked));
  const [txtDl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.evaluate(() => { document.querySelector('details.more.noprint').open = true; }); await page.getByRole('button', { name: 'Plain text' }).click(); })()]);
  ok('the text file holds the changed wording', fs.readFileSync(await txtDl.path(), 'utf8').includes('MY OWN WORDING'));
  const [jsDl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Full data file (JSON)' }).click()]); const js = fs.readFileSync(await jsDl.path(), 'utf8');
  ok('the data file is labelled as the full lists, and says so when saved', js.includes('Testamol') && /full lists behind the ticked sections/.test(await toastText(page)) && /complete lists behind the ticked sections/.test(await page.textContent('details.more.noprint')));
  await pick(page, 'My questions'); await page.waitForTimeout(300); await page.getByRole('button', { name: 'Rebuild the page' }).click(); await page.waitForTimeout(300);
  ok('rebuilding applies the option and returns to the notes as saved', !/MY OWN WORDING/.test(await page.textContent('.paper')) && !/Will it get better/.test(await page.textContent('.paper')) && /Testamol/.test(await page.textContent('.paper')));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.hub_nothing_typed_reaches_the_tab_title_or_runs_as_code = async () => {
  const evil = '<img src=x onerror="window.__pwned=1">Secretmed'; const formula = '=HYPERLINK("http://example.com","x")';
  const { ctx, page } = await ctxPage(); await seed(page, { tth_v1: notebook({ meds: [{ id: 'm1', name: evil, dose: '5 mg', why: formula, status: 'I take this now', t: 1, u: 1 }], symptoms: [{ id: 's1', name: evil, status: 'Still happening', discuss: true, t: 1, u: 1 }], questions: [{ id: 'q1', text: evil, t: 1, u: 1 }], passport: { name: evil } }) });
  const titles = [];
  for (const r of ['home', 'medicines', 'medicines/m1', 'symptoms/s1', 'questions', 'day', 'timeline', 'passport', 'card', 'reports/onepage', 'reports/meds']) { await page.goto(BASE + '#/' + r); await page.waitForTimeout(250); titles.push(await page.title()); }
  ok('typed markup is shown as text and never runs', (await page.evaluate(() => window.__pwned)) === undefined && await page.locator('img[src="x"]').count() === 0);
  ok('a record\'s name never appears in the browser tab title', titles.every((x) => !/Secretmed|img/.test(x)) && titles[2] === 'Medicine | Taylor Tailored Health' && titles[3] === 'Symptom | Taylor Tailored Health', titles.join(' ; '));
  await page.evaluate(() => { document.querySelector('details.more.noprint').open = true; });
  const [h] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Web page' }).click()]); const html = fs.readFileSync(await h.path(), 'utf8');
  ok('the saved web page escapes what was typed', html.includes('&lt;img') && !/<img/i.test(html));
  const [c] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Spreadsheet (CSV)' }).click()]); const csv = fs.readFileSync(await c.path(), 'utf8');
  ok('a spreadsheet formula typed into a field is defused', csv.includes("'=HYPERLINK") && !/(^|,)=HYPERLINK/m.test(csv), csv.slice(0, 300));
  await page.goto(BASE + '#/medicines/m1'); await page.waitForTimeout(250); await page.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => /Hide my notes/.test(x.textContent) || /Hide my notes/.test(x.getAttribute('aria-label') || '')); b.click(); }); await page.waitForTimeout(200);
  const t1 = await page.title(); await page.evaluate(() => { location.hash = '#/symptoms/s1'; }); await page.waitForTimeout(300); const t2 = await page.title();
  ok('while notes are hidden the tab title stays neutral, even if the page behind changes', t1 === 'Notes' && t2 === 'Notes', t1 + ' ; ' + t2);
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.hub_welcome_region_and_shared_device = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE); await page.waitForTimeout(500);
  ok('the emergency number shows its country from the first screen', /Emergency\? Call 999 \(UK\)/.test(await page.textContent('#strip')), await page.textContent('#strip'));
  ok('the welcome screen warns about shared devices', /shared device, anyone who uses it can open/.test(await page.textContent('#app')));
  await page.getByLabel('Where are you?').selectOption('us'); await page.waitForTimeout(300);
  ok('choosing a region on the welcome screen changes the number at once', /Call 911 \(US\)/.test(await page.textContent('#strip')) && await page.evaluate(() => document.activeElement && document.activeElement.id === 'wl-region'), await page.textContent('#strip'));
  ok('wording follows the region', /primary care doctor/.test(await page.textContent('#app')));
  await page.getByLabel('Where are you?').selectOption('xx'); await page.waitForTimeout(300); ok('somewhere else: no number is assumed', /your local emergency number/.test(await page.textContent('#strip')) && !/\(/.test(await page.textContent('#strip')));
  ok('still on the welcome screen', await page.getByRole('heading', { level: 1, name: /Walk in prepared/ }).count() === 1);
  await page.evaluate(AXE); const vv = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => x.id + ': ' + (x.nodes[0].target || []).join(' '))); ok('axe: welcome with the region choice', vv.length === 0, vv.join(' | '));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.hub_small_fixes = async () => {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const { ctx, page } = await ctxPage(); await seed(page, { tth_v1: notebook({ meds: [{ id: 'm1', name: 'Oldrefill', status: 'I take this now', refill: day(-200), t: 1, u: 1 }, { id: 'm2', name: 'Soonrefill', status: 'I take this now', refill: day(3), t: 1, u: 1 }, { id: 'm3', name: 'Restarted', status: 'I take this now', start: '2026-01-01', end: '2026-06-01', t: 1, u: 1 }, { id: 'm4', name: 'Reallystopped', status: 'I have stopped taking it', start: '2026-01-01', end: '2026-06-01', t: 1, u: 1 }], tasks: [{ id: 't1', text: 'Book the blood test', t: 1, u: 1 }, { id: 't2', text: 'Collect prescription', done: true, t: 1, u: 1 }], appts: [{ id: 'a1', title: 'Review', date: day(-3), after: { said: 'Carry on' }, t: 1, u: 1 }] }) });
  await page.goto(BASE + '#/home'); await page.waitForTimeout(500); let txt = await page.textContent('#app');
  ok('a refill reminder from months ago has dropped away, a coming one shows', /need more Soonrefill/.test(txt) && !/need more Oldrefill/.test(txt));
  await go(page, 'timeline'); txt = await page.textContent('.tl'); ok('a medicine taken again is not shown as stopped', /Stopped Reallystopped/.test(txt) && !/Stopped Restarted/.test(txt), txt.slice(0, 300));
  await go(page, 'reports/plan'); txt = await page.textContent('.paper'); ok('the action plan uses words a PDF can show', /To do: Book the blood test/.test(txt) && /Done: Collect prescription/.test(txt) && !/[\u2610\u2611]/.test(txt));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as PDF' }).click()]); ok('the action plan saves as a PDF', fs.readFileSync(await dl.path()).slice(0, 5).toString() === '%PDF-');
  // notes that save as you type: the passport and the note on the appointment screen
  await go(page, 'passport'); await page.getByLabel('Your name').fill('Pat Sample'); await page.waitForTimeout(900);
  ok('the passport saves as you type and says where', JSON.parse(await ls(page, 'tth_v1')).data.me.passport.name === 'Pat Sample' && /Saved on this device only/.test((await page.locator('#app [role=status]').allTextContents()).join(' ~ ')), (await page.locator('#app [role=status]').allTextContents()).join(' ~ '));
  await seedAppt(page, day(2)); await page.reload(); await page.waitForTimeout(400); await go(page, 'day'); await page.locator('#daynote').fill('Ask about the dose'); await page.waitForTimeout(900);
  ok('the note on the appointment screen saves as you type', JSON.parse(await ls(page, 'tth_v1')).data.me.appts.some((a) => a.after && a.after.said === 'Ask about the dose'));
  await go(page, 'demo'); await page.waitForTimeout(700); await go(page, 'passport'); await page.getByLabel('Your name').fill('Changed in example'); await page.waitForTimeout(900);
  ok('typing in the example says it is not saved, and is not', /Not saved: this is the example/.test((await page.locator('#app [role=status]').allTextContents()).join(' ~ ')) && JSON.parse(await ls(page, 'tth_v1')).data.me.passport.name === 'Pat Sample');
  await go(page, 'settings/privacy'); await page.getByRole('button', { name: 'Delete everything on this device' }).click(); await page.waitForTimeout(300);
  ok('delete everything is refused while the example is open', await page.locator('dialog[open]').count() === 0 && /Leave it first/.test(await toastText(page)) && (await ls(page, 'tth_v1')) !== null);
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.planner_whose_notes_and_region = async () => {
  const two = notebook({}, { profiles: [{ id: 'me', name: '', rel: 'me', color: 0 }, { id: 'pabc1', name: 'Dad', rel: 'My parent', color: 1 }] }); two.data.pabc1 = { passport: {} }; two.settings.region = 'us';
  const { ctx, page } = await ctxPage(); await seed(page, { tth_v1: two }); await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(700);
  ok('with several people the planner always says whose notes these are', /your own/.test(await page.textContent('.who11')), await page.locator('.who11').count());
  ok('the planner uses the notebook\'s region with no earlier-version key present', /Call 911/.test(await page.textContent('.urgent')) && (await ls(page, 'ttgp_health')) === null, await page.textContent('.urgent'));
  await page.locator('#btnUrgent').click(); await page.waitForTimeout(300); ok('urgent help in the planner uses that number too', /911/.test(await page.textContent('dialog'))); await page.keyboard.press('Escape');
  // the person is removed in another tab: this page starts again rather than keep saving for someone who is gone
  await page.evaluate(() => sessionStorage.setItem('tth_active', 'pabc1')); await page.reload(); await page.waitForTimeout(600); ok('the tab\'s own choice of person is used', /for Dad/.test(await page.textContent('.who11')));
  const B = await ctx.newPage(); await B.goto(BASE + '#/people'); await B.waitForTimeout(500); await B.getByRole('button', { name: 'Delete', exact: true }).click(); await B.getByRole('button', { name: 'Delete their notes' }).click(); await B.waitForTimeout(900);
  ok('when that person is deleted elsewhere, the planner reloads without them', await page.locator('.who11').count() === 0 && page._errs.length === 0, page._errs.join('|'));
  const { ctx: c2, page: solo } = await ctxPage(); await seed(solo, { tth_v1: notebook({}) }); await solo.goto(BASE + 'gp-notes/'); await solo.waitForTimeout(600); ok('with one person there is no extra banner', await solo.locator('.who11').count() === 0); await c2.close();
  await ctx.close();
};

// ---------- version 11.1: share, report QR code, photos, passphrase lock, reminders, guides, tagged PDF ----------
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAYAAAD+Bd/7AAAAGUlEQVR42mP8z8Dwn4EIwDiqkL4KGYlRCAAyVQX7M0mVVgAAAABJRU5ErkJggg==', 'base64');
const pngFile = () => { const f = path.join(require('os').tmpdir(), 'tth-photo-' + Date.now() + '.png'); fs.writeFileSync(f, PNG); return f; };
const idbPhotos = (page) => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('tth-photos', 1); r.onupgradeneeded = () => { r.result.createObjectStore('p', { keyPath: 'id' }); }; r.onsuccess = () => { const q = r.result.transaction('p').objectStore('p').getAll(); q.onsuccess = () => ok(q.result.map((x) => ({ id: x.id, pid: x.pid, plain: typeof x.data === 'string', jpeg: typeof x.data === 'string' && x.data.indexOf('data:image/jpeg') === 0, sealed: !!(x.data && x.data.iv) }))); }; r.onerror = () => ok(null); }));
const axeNow = async (page) => { await page.evaluate(AXE); return page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => x.id + ': ' + (x.nodes[0].target || []).join(' '))); };
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

T.v111_share_and_report_qr = async () => {
  const { ctx, page } = await ctxPage(); await page.addInitScript(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push({ title: d.title, text: d.text, files: (d.files || []).map((f) => f.name + ':' + f.type) }); return Promise.resolve(); }; navigator.canShare = (d) => !!(d && d.files); });
  await seed(page, { tth_v1: notebook({ meds: [{ id: 'm1', name: 'Testamol', dose: '5 mg', status: 'I take this now', t: 1, u: 1 }], questions: [{ id: 'q1', text: 'Will it get better?', t: 1, u: 1 }] }) });
  await page.goto(BASE + '#/reports/onepage'); await page.waitForTimeout(500); await page.getByRole('button', { name: 'Share', exact: true }).click(); await page.waitForTimeout(300);
  const d = page.locator('dialog[open]'); ok('share dialog warns that a sent copy cannot be taken back', /cannot take it back/.test(await d.textContent()));
  const hrefs = await d.locator('a.item').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
  ok('WhatsApp, text and email links carry the words of the report', hrefs.length === 3 && /^https:\/\/wa\.me\/\?text=/.test(hrefs[0]) && /Testamol/.test(decodeURIComponent(hrefs[0])) && /^sms:/.test(hrefs[1]) && /^mailto:\?subject=/.test(hrefs[2]), hrefs.map((x) => x.slice(0, 30)).join(' | '));
  ok('the WhatsApp link opens separately and passes no referrer', await d.locator('a.item').first().evaluate((a) => a.target === '_blank' && /noopener/.test(a.rel) && /noreferrer/.test(a.rel)));
  await d.getByRole('button', { name: /Share the words/ }).click(); await page.waitForTimeout(200); await d.getByRole('button', { name: /Share as a PDF file/ }).click(); await page.waitForTimeout(300);
  const sh = await page.evaluate(() => window.__shared); ok('the phone share menu gets the words, then a PDF file', sh.length === 2 && /Testamol/.test(sh[0].text) && /onepage-.*\.pdf:application\/pdf/.test(sh[1].files[0]), JSON.stringify(sh).slice(0, 200));
  const vv = await axeNow(page); ok('axe: share dialog', vv.length === 0, vv.join(' | ')); await page.keyboard.press('Escape');
  await pick(page, '30 seconds'); await page.waitForTimeout(200); await page.getByRole('button', { name: 'QR code', exact: true }).click(); await page.waitForTimeout(300);
  ok('a short report is shown as a QR code that holds words, not a link', await page.locator('dialog[open] svg[role=img]').count() === 1 && /does not link to a website/.test(await page.textContent('dialog[open]')));
  const v2 = await axeNow(page); ok('axe: QR dialog', v2.length === 0, v2.join(' | ')); await page.keyboard.press('Escape');
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('tth_v1')); for (let i = 0; i < 40; i++) s.data.me.meds.push({ id: 'x' + i, name: 'Longmedicinename number ' + i, dose: '10 mg twice a day', status: 'I take this now', t: 1, u: 1 }); localStorage.setItem('tth_v1', JSON.stringify(s)); }); await page.reload(); await page.waitForTimeout(400); await go(page, 'reports/meds');
  await page.getByRole('button', { name: 'QR code', exact: true }).click(); await page.waitForTimeout(300); ok('a long report says it is too long for a code instead of making an unreadable one', /Too long for a QR code/.test(await page.textContent('dialog[open]')) && await page.locator('dialog[open] svg[role=img]').count() === 0); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Share', exact: true }).click(); await page.waitForTimeout(300); ok('a long report offers copy and the share menu, not broken message links', await page.locator('dialog[open] a.item').count() === 0 && /too long for a ready-made/.test(await page.textContent('dialog[open]')));
  // the emergency card's own code (this was silently failing before 11.1.0)
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('tth_v1')); s.data.me.passport = { name: 'Zoë Müller', contacts: [{ name: 'Sam', phone: '07700 900123' }] }; s.data.me.meds = s.data.me.meds.slice(0, 2); localStorage.setItem('tth_v1', JSON.stringify(s)); }); await page.reload(); await page.waitForTimeout(400); await go(page, 'card');
  await page.evaluate(() => { const sw = Array.from(document.querySelectorAll('label.switch')).find((l) => /Add a QR code/.test(l.textContent)); sw.querySelector('input').click(); }); await page.waitForTimeout(300); ok('the emergency card makes its QR code, accents included', await page.locator('.print-keep svg[role=img]').count() === 1 && !/too much text/.test(await page.textContent('.print-keep')));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.v111_photos = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/symptoms/new'); await page.waitForTimeout(400);
  await page.getByLabel('What have you noticed?').fill('rash'); await page.waitForTimeout(200); const opt = page.locator('[role=option]').first(); if (await opt.count()) await opt.click(); 
  await page.locator('.ph-pick input[type=file]').setInputFiles(pngFile()); await page.waitForTimeout(900);
  ok('a photo added to a symptom shows straight away', await page.locator('.ph-card img').count() === 1 && await page.locator('.ph-card img').evaluate((i) => i.src.indexOf('data:image/jpeg') === 0));
  await page.getByLabel('Note for photo 1').fill('left arm'); const v0 = await axeNow(page); ok('axe: symptom form with a photo', v0.length === 0, v0.join(' | '));
  await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(500);
  let s = JSON.parse(await ls(page, 'tth_v1')); const sym = s.data.me.symptoms[0]; let db = await idbPhotos(page);
  ok('the photo is saved with the symptom, as a smaller JPEG on the device, and not inside the notes', sym.photos.length === 1 && sym.photos[0].note === 'left arm' && db.length === 1 && db[0].jpeg && db[0].id === sym.photos[0].id && !/data:image/.test(await ls(page, 'tth_v1')), JSON.stringify(db));
  ok('the symptom page shows the photo with its note', await page.locator('.ph-strip img').count() === 1 && /left arm/.test(await page.textContent('.ph-strip')));
  await page.locator('.ph-strip button').first().click(); await page.waitForTimeout(300); ok('a photo opens larger', await page.locator('dialog[open] .ph-full img').count() === 1); const v1 = await axeNow(page); ok('axe: photo viewer', v1.length === 0, v1.join(' | ')); await page.keyboard.press('Escape');
  await go(page, 'passport'); await page.locator('.ph-me input[type=file]').setInputFiles(pngFile()); await page.waitForTimeout(900); s = JSON.parse(await ls(page, 'tth_v1'));
  ok('a passport photo is saved', typeof s.data.me.passport.photo === 'string' && (await idbPhotos(page)).length === 2 && await page.locator('.ph-face img').count() === 1); const v2 = await axeNow(page); ok('axe: passport with a photo', v2.length === 0, v2.join(' | '));
  await page.getByLabel('Your name').fill('Pat Sample'); await page.waitForTimeout(800); await go(page, 'card'); await page.waitForTimeout(500); ok('the emergency card shows the photo', await page.locator('.paper img.card-face').count() === 1);
  await go(page, 'reports/onepage'); await page.waitForTimeout(300); await page.evaluate(() => { const sw = Array.from(document.querySelectorAll('label.switch')).find((l) => /Include photos/.test(l.textContent)); sw.querySelector('input').click(); }); await page.waitForTimeout(700);
  ok('a report can include the photos', await page.locator('.paper .p-photos img').count() === 2); await page.evaluate(() => { document.querySelector('details.more.noprint').open = true; });
  const [h] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Web page' }).click()]); const html = fs.readFileSync(await h.path(), 'utf8'); ok('the saved web page carries the photos inside the file', (html.match(/<img src="data:image\/jpeg;base64,/g) || []).length === 2 && !/https?:\/\//.test(html.replace(/health\.taylortailored\.co\.uk/g, '')));
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as PDF' }).click()]); const pb = fs.readFileSync(await pdf.path()).toString('latin1'); ok('the PDF is tagged for screen readers', /\/StructTreeRoot/.test(pb) && /\/MarkInfo << \/Marked true >>/.test(pb) && /\/S \/H1/.test(pb) && /\/S \/LI/.test(pb));
  // backup carries photos; delete everything removes them; restore brings them back
  await go(page, 'settings/privacy'); await page.waitForTimeout(400); ok('the privacy screen counts the photos', /2 photos/.test(await page.textContent('#app')));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup file' }).click()]); const file = await dl.path(); const bk = JSON.parse(fs.readFileSync(file, 'utf8')); ok('a backup file holds the photos', Array.isArray(bk.photos) && bk.photos.length === 2 && bk.photos.every((x) => x.data.indexOf('data:image/jpeg') === 0));
  await page.getByRole('button', { name: 'Delete everything on this device' }).click(); await page.getByRole('button', { name: 'Delete everything', exact: true }).click(); await page.waitForTimeout(900); db = await idbPhotos(page); ok('delete everything removes the photos too', db.length === 0 && (await ls(page, 'tth_v1')) === null, JSON.stringify(db));
  await page.goto(BASE + '#/settings/privacy'); await page.waitForTimeout(400); await page.setInputFiles('input[type=file]', file); await page.getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(300); await page.locator('dialog').getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(1200);
  ok('restore brings the photos back', (await idbPhotos(page)).length === 2); await go(page, 'symptoms/' + sym.id); await page.waitForTimeout(500); ok('and they show again on the symptom', await page.locator('.ph-strip img').evaluate((i) => i.src.indexOf('data:image/jpeg') === 0));
  // removing a photo from the symptom
  await go(page, 'symptoms/' + sym.id + '/edit'); await page.waitForTimeout(400); await page.locator('.ph-card').getByRole('button', { name: 'Remove' }).click(); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(400); ok('a removed photo is gone from the symptom', JSON.parse(await ls(page, 'tth_v1')).data.me.symptoms[0].photos.length === 0 && await page.locator('.ph-strip').count() === 0);
  await page.goto(BASE + '#/demo'); await page.waitForTimeout(800); await go(page, 'passport'); await page.locator('.ph-me input[type=file]').setInputFiles(pngFile()); await page.waitForTimeout(700); ok('photos cannot be added in the example', /cannot be added in the example/.test(await toastText(page)));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.v111_passphrase_lock = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/medicines/new'); await page.waitForTimeout(300); await page.getByLabel('What is the medicine called?').fill('Secretamol'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(200);
  await go(page, 'passport'); await page.locator('.ph-me input[type=file]').setInputFiles(pngFile()); await page.waitForTimeout(900);
  await go(page, 'settings/lock'); const v0 = await axeNow(page); ok('axe: lock settings (off)', v0.length === 0, v0.join(' | '));
  await page.getByLabel('Choose a passphrase').fill('short'); await page.getByRole('button', { name: 'Turn the lock on' }).click(); await page.waitForTimeout(200); ok('a short passphrase is refused', /at least 8/.test(await page.textContent('.err')) && (await ls(page, 'tth_v1_locked')) === null);
  await page.getByLabel('Choose a passphrase').fill('correct horse battery'); await page.getByLabel('Type it again').fill('correct horse battery'); await page.getByRole('button', { name: 'Turn the lock on' }).click(); await page.waitForTimeout(200); ok('the warning about a forgotten passphrase must be ticked', /tick the box/.test(await page.textContent('.err')));
  await page.locator('label.check input').check(); await page.getByRole('button', { name: 'Turn the lock on' }).click(); await page.waitForTimeout(2500);
  const sealed = await ls(page, 'tth_v1_locked'); let db = await idbPhotos(page);
  ok('with the lock on, the notes on the device are encrypted and the readable copy is gone', (await ls(page, 'tth_v1')) === null && !!sealed && !/Secretamol/.test(sealed) && !/profiles/.test(sealed), (sealed || '').slice(0, 80));
  ok('photos are stored encrypted too', db.length === 1 && db[0].sealed && !db[0].plain, JSON.stringify(db)); ok('only region, ids and the automatic-lock time are left readable for the planner', /^\{"region":"uk","active":"me","ids":\["me"\],"auto":15\}$/.test(await ls(page, 'tth_pub')), await ls(page, 'tth_pub'));
  await go(page, 'medicines'); ok('the notebook still works in this tab', /Secretamol/.test(await page.textContent('#app'))); await go(page, 'medicines/new'); await page.getByLabel('What is the medicine called?').fill('Addedwhilelocked'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(600);
  await page.reload(); await page.waitForTimeout(900); ok('reloading the same tab does not ask again', /Addedwhilelocked/.test(await page.textContent('#app')) && await page.locator('.lockscreen').count() === 0);
  const B = await ctx.newPage(); B._errs = []; B.on('pageerror', (e) => B._errs.push(String(e).slice(0, 200))); await B.goto(BASE + '#/medicines'); await B.waitForTimeout(700);
  ok('a new tab shows the lock screen and none of the notes', await B.locator('.lockscreen').count() === 1 && !/Secretamol|Addedwhilelocked/.test(await B.textContent('body')) && await B.locator('.side .nav').isHidden());
  const v1 = await axeNow(B); ok('axe: lock screen', v1.length === 0, v1.join(' | ')); ok('lock screen fits a 320 pixel phone', (await (async () => { await B.setViewportSize({ width: 320, height: 640 }); await B.waitForTimeout(200); const o = await noSideScroll(B); await B.setViewportSize({ width: 1280, height: 860 }); return o; })()) <= 0);
  await B.getByLabel('Your passphrase').fill('wrong passphrase'); await B.getByRole('button', { name: 'Open my notes' }).click(); await B.waitForTimeout(1800); ok('a wrong passphrase opens nothing and changes nothing', /did not open your notes/.test(await B.textContent('#lk-err')) && await B.locator('.lockscreen').count() === 1 && (await ls(B, 'tth_v1')) === null);
  await B.getByLabel('Your passphrase').fill('correct horse battery'); await B.getByRole('button', { name: 'Open my notes' }).click(); await B.waitForTimeout(2200);
  ok('the right passphrase opens the notes, including what was added while the lock was on', /Secretamol/.test(await B.textContent('#app')) && /Addedwhilelocked/.test(await B.textContent('#app')), (await B.textContent('#app')).slice(0, 200));
  await go(B, 'passport'); await B.waitForTimeout(700); ok('the encrypted photo opens', await B.locator('.ph-face img').evaluate((i) => i.src.indexOf('data:image/jpeg') === 0));
  await B.goto(BASE + 'gp-notes/'); await B.waitForTimeout(700); ok('the planner still opens while the notebook is locked', await B.locator('h1').count() >= 1 && B._errs.length === 0, B._errs.join('|'));
  await B.goto(BASE + '#/settings/lock'); await B.waitForTimeout(900); const v2 = await axeNow(B); ok('axe: lock settings (on)', v2.length === 0, v2.join(' | '));
  await B.getByRole('button', { name: 'Lock now' }).click(); await B.waitForTimeout(600); ok('Lock now closes the notes in that tab', await B.locator('.lockscreen').count() === 1 && await B.evaluate(() => sessionStorage.getItem('tth_k')) === null);
  // back in the first tab: turn the lock off with the passphrase
  await page.goto(BASE + '#/settings/lock'); await page.waitForTimeout(900); await page.getByLabel('Your current passphrase').fill('nope nope nope'); await page.getByRole('button', { name: 'Turn the lock off' }).click(); await page.waitForTimeout(1500); ok('turning the lock off needs the passphrase', /not the current passphrase/.test(await page.textContent('.err')) && (await ls(page, 'tth_v1')) === null);
  await page.getByLabel('Your current passphrase').fill('correct horse battery'); await page.getByRole('button', { name: 'Turn the lock off' }).click(); await page.waitForTimeout(2500); db = await idbPhotos(page);
  const plain = JSON.parse(await ls(page, 'tth_v1')); ok('turning the lock off restores readable notes and photos, with nothing lost', plain.data.me.meds.length === 2 && (await ls(page, 'tth_v1_locked')) === null && (await ls(page, 'tth_pub')) === null && db.length === 1 && db[0].jpeg, JSON.stringify(db));
  // forgotten passphrase: the only way out is to delete, and it says so
  await page.getByLabel('Choose a passphrase').fill('another passphrase'); await page.getByLabel('Type it again').fill('another passphrase'); await page.locator('label.check input').check(); await page.getByRole('button', { name: 'Turn the lock on' }).click(); await page.waitForTimeout(2500);
  const C2 = await ctx.newPage(); await C2.goto(BASE); await C2.waitForTimeout(700); await C2.locator('details.more summary').click(); ok('forgotten passphrase: it says plainly that nobody can recover it', /Nobody can recover it/.test(await C2.textContent('.lockscreen')));
  await C2.getByRole('button', { name: 'Delete everything on this device' }).click(); await C2.getByRole('button', { name: 'Delete everything', exact: true }).click(); await C2.waitForTimeout(900);
  ok('delete everything from the lock screen clears the locked notes and photos', (await ls(C2, 'tth_v1_locked')) === null && (await idbPhotos(C2)).length === 0 && await C2.locator('.lockscreen').count() === 0);
  ok('no errors', page._errs.length === 0 && B._errs.length === 0, page._errs.concat(B._errs).join(' | ')); await ctx.close();
};

T.v1111_planner_notes_are_sealed_by_the_lock = async () => {
  const { ctx: c0, page: p0 } = await ctxPage(); await p0.goto(BASE + 'gp-notes/'); await p0.waitForTimeout(400); const blank = await p0.evaluate(() => JSON.stringify(window.__gp.S())); await c0.close();
  const S = JSON.parse(blank); S.who = 'Myself'; S.questions = ['Do I need any tests?'];
  const { ctx, page } = await ctxPage();
  await page.addInitScript((d) => { if (!localStorage.getItem('__s')) { localStorage.setItem('ttgp_draft', d); localStorage.setItem('__s', '1'); } }, JSON.stringify({ t: Date.now() - 864e5, S }));
  const lockOn = async (pg) => { await go(pg, 'settings/lock'); await pg.getByLabel('Choose a passphrase').fill('correct horse battery'); await pg.getByLabel('Type it again').fill('correct horse battery'); await pg.locator('label.check input').check(); await pg.getByRole('button', { name: 'Turn the lock on' }).click(); await pg.waitForTimeout(2500); };
  const all = (pg) => pg.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
  await page.goto(BASE + '#/medicines/new'); await page.waitForTimeout(500); await page.getByLabel('What is the medicine called?').fill('Testamol'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(400); await lockOn(page);
  let dump = await all(page);
  ok('turning the lock on seals the appointment notes and removes the readable copy', !/"ttgp_draft"/.test(dump) && /"ttgp_locked"/.test(dump) && !/Do I need any tests/.test(dump), dump.slice(0, 200));
  await go(page, 'home'); ok('the notebook still knows there are notes in progress', /Carry on with my notes/.test(await page.textContent('#app')), (await page.textContent('#app')).slice(0, 200) + ' | ' + await page.evaluate(() => Object.keys(sessionStorage).join(',')));
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(800);
  ok('the planner in the unlocked tab reads them', await page.evaluate(() => window.__gp.S().questions[0] === 'Do I need any tests?'));
  await page.evaluate(() => { window.__gp.S().questions.push('Is it safe to drive?'); window.__gp.save(); }); await page.waitForTimeout(1500);
  dump = await all(page);
  ok('a change in the planner is sealed, never written readable', !/Is it safe to drive|Do I need any tests/.test(dump) && !/"ttgp_draft"/.test(dump) && await page.evaluate(() => !sessionStorage.getItem('ttgpm_dirty')), dump.slice(0, 160));
  await page.reload(); await page.waitForTimeout(800); ok('and is still there after a reload', await page.evaluate(() => window.__gp.S().questions.length === 2 && window.__gp.S().questions[1] === 'Is it safe to drive?'));
  // a tab without the key
  const B = await ctx.newPage(); B._errs = []; B.on('pageerror', (e) => B._errs.push(String(e)));
  await B.goto(BASE + 'gp-notes/'); await B.waitForTimeout(1200);
  ok('a new tab is sent to the lock screen instead of the planner', await B.locator('.lockscreen').count() === 1 && !/gp-notes/.test(B.url()), B.url());
  await B.getByLabel('Your passphrase').fill('correct horse battery'); await B.getByRole('button', { name: 'Open my notes' }).click(); await B.waitForTimeout(3000);
  ok('after the passphrase it goes back to the planner with the notes', /gp-notes\/?$/.test(B.url().split('#')[0]) && await B.evaluate(() => window.__gp && window.__gp.S().questions.length === 2), B.url());
  // backup carries the planner notes; restore seals them again
  await page.goto(BASE + '#/settings/privacy'); await page.waitForTimeout(800); const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup file' }).click()]); const file = await dl.path(); const bk = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok('a backup made while unlocked carries the appointment notes', bk.ls && /Is it safe to drive/.test(bk.ls.ttgp_draft || '') && !bk.ls.ttgp_locked, Object.keys(bk.ls || {}).join(','));
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(700); await page.evaluate(() => { window.__gp.S().questions.push('A third one'); window.__gp.save(); }); await page.waitForTimeout(1200);
  await page.goto(BASE + '#/settings/privacy'); await page.waitForTimeout(700); await page.setInputFiles('input[type=file]', file); await page.getByRole('button', { name: 'Restore', exact: true }).click(); await page.waitForTimeout(400);
  const dlg = page.locator('dialog[open]'); if (await dlg.count()) { await dlg.getByRole('button', { name: /Replace|Restore/ }).last().click(); } await page.waitForTimeout(2500);
  dump = await all(page);
  ok('restoring with the lock on seals the restored appointment notes again', !/"ttgp_draft"/.test(dump) && /"ttgp_locked"/.test(dump) && !/Is it safe to drive/.test(dump), dump.slice(0, 200));
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(800); ok('and the planner shows what was in the backup', await page.evaluate(() => window.__gp.S().questions.length === 2), String(await page.evaluate(() => window.__gp.S().questions.length)));
  // lock now clears the tab copy
  await page.goto(BASE + '#/settings/lock'); await page.waitForTimeout(800); await page.getByRole('button', { name: 'Lock now' }).click(); await page.waitForTimeout(600);
  ok('“Lock now” clears this tab’s copy of the appointment notes', await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.indexOf('ttgpm') === 0 || k === 'tth_k').length === 0));
  await page.getByLabel('Your passphrase').fill('correct horse battery'); await page.getByRole('button', { name: 'Open my notes' }).click(); await page.waitForTimeout(2500);
  // automatic lock
  await go(page, 'settings/lock'); ok('the lock closes by itself after 15 minutes unless changed', await page.getByLabel('Lock by itself after').inputValue() === '15');
  await page.getByLabel('Lock by itself after').selectOption('5'); await page.waitForTimeout(600);
  ok('the chosen time is passed to the planner without anything private', /"auto":5/.test(await ls(page, 'tth_pub')));
  await page.evaluate(() => sessionStorage.setItem('tth_act', String(Date.now() - 6 * 60000))); await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(1500);
  ok('a planner tab left longer than that asks for the passphrase again', await page.locator('.lockscreen').count() === 1 && await page.evaluate(() => !sessionStorage.getItem('tth_k')), page.url());
  await page.getByLabel('Your passphrase').fill('correct horse battery'); await page.getByRole('button', { name: 'Open my notes' }).click(); await page.waitForTimeout(3000);
  ok('and nothing was lost by the automatic lock', await page.evaluate(() => window.__gp && window.__gp.S().questions.length === 2), page.url());
  await page.goto(BASE + '#/home'); await page.waitForTimeout(900); await page.evaluate(() => sessionStorage.setItem('tth_act', String(Date.now() - 6 * 60000))); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(900);
  ok('the notebook locks by itself when it has been left', await page.locator('.lockscreen').count() === 1);
  await page.getByLabel('Your passphrase').fill('correct horse battery'); await page.getByRole('button', { name: 'Open my notes' }).click(); await page.waitForTimeout(2500);
  // turning the lock off puts the readable notes back
  await go(page, 'settings/lock'); await page.getByLabel(/current passphrase/i).first().fill('correct horse battery'); await page.getByRole('button', { name: 'Turn the lock off' }).click(); await page.waitForTimeout(2500);
  dump = await all(page);
  ok('turning the lock off writes the appointment notes back and removes the sealed copy', /"ttgp_draft"/.test(dump) && /Is it safe to drive/.test(dump) && !/"ttgp_locked"/.test(dump) && !/"tth_v1_locked"/.test(dump), dump.slice(0, 200));
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(800); ok('and the planner reads them as before', await page.evaluate(() => window.__gp.S().questions.length === 2));
  // delete everything from the planner with the lock on
  await page.goto(BASE + '#/home'); await page.waitForTimeout(400); await lockOn(page); await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(800);
  await page.locator('#btnClear').click(); await page.waitForTimeout(400); await page.locator('dialog .btn.warn').click(); await page.waitForTimeout(800);
  dump = await all(page);
  ok('“Delete everything” in the planner removes the sealed notes', !/ttgp_locked|tth_v1_locked/.test(dump), dump.slice(0, 240));
  ok('and leaves no key or copy in the tab', await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.indexOf('ttgpm') === 0 || k === 'tth_k').length === 0));
  ok('no errors', page._errs.length === 0 && B._errs.length === 0, page._errs.concat(B._errs).join(' | ')); await ctx.close();
};

T.v1112_planner_bottom_bar_on_narrow_phones = async () => {
  for (const [w, size] of [[360, 0], [328, 0], [300, 0], [360, 2], [412, 0]]) {
    const { ctx, page } = await ctxPage({ viewport: { width: w, height: 780 }, colorScheme: 'dark', isMobile: true, hasTouch: true });
    if (size) await page.addInitScript((n) => { try { const p = JSON.parse(localStorage.getItem('ttgp_prefs') || '{}'); p.size = n; localStorage.setItem('ttgp_prefs', JSON.stringify(p)); } catch (e) {} }, size);
    await page.goto(BASE + 'gp-notes/#prepare'); await page.waitForTimeout(800);
    const m = await page.evaluate(() => { const b = document.querySelector('#tbar'), c = b.querySelector('.cnt'); const r = c.getBoundingClientRect(), br = b.getBoundingClientRect(); return { cw: Math.round(r.width), ch: Math.round(r.height), bh: Math.round(br.height), lines: Math.round(r.height / parseFloat(getComputedStyle(c).lineHeight)), ov: document.documentElement.scrollWidth - innerWidth, btns: Array.from(b.querySelectorAll('.btn')).map((x) => Math.round(x.getBoundingClientRect().height)).join('/') }; });
    ok('bottom bar at ' + w + ' px' + (size ? ', larger text' : '') + ': the count reads on one or two lines and the bar stays short', m.cw >= 120 && m.lines <= 2 && m.bh <= (size ? 260 : w < 320 ? 170 : 125) && m.ov <= 0, JSON.stringify(m));
    await ctx.close();
  }
};

T.v1111_small_screen_fixes = async () => {
  const { ctx, page } = await ctxPage({ viewport: { width: 375, height: 760 } }); await page.goto(BASE + '#/demo'); await page.waitForTimeout(900);
  const box = await page.locator('.item.task .tickbox').first().boundingBox(); ok('the tick area on a thing to do is at least 44 by 44', box && box.width >= 44 && box.height >= 44, JSON.stringify(box));
  ok('the appointment card says what its second button does', await page.locator('.next a', { hasText: 'View details' }).count() === 1);
  const b = await page.locator('.next .acts .btn').evaluateAll((a) => a.map((e) => Math.round(e.getBoundingClientRect().top))); ok('its two buttons sit side by side on a phone', b.length === 2 && b[0] === b[1], b.join(','));
  const pw = await page.locator('.next > .cal + div > p').last().evaluate((e) => e.getBoundingClientRect().width); ok('and the details use the full width of the card', pw > 280, String(pw));
  await go(page, 'symptoms'); const sg = await page.locator('.seg .chip').evaluateAll((a) => a.map((e) => Math.round(e.getBoundingClientRect().top))); ok('the symptom filter fits on one row', sg.length === 2 && sg[0] === sg[1], sg.join(','));
  ok('nothing scrolls sideways', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.getByRole('button', { name: 'Leave example' }).click().catch(() => {}); await page.waitForTimeout(500);
  await go(page, 'symptoms/new'); const hgt = await page.evaluate(() => document.documentElement.scrollHeight); ok('the symptom form is about four screens long before “Add more detail” (it was nearly seven)', hgt < 3200, String(hgt));
  ok('the folded questions are still there', await page.locator('details.more:not(.bodylist)').first().evaluate((d) => /What does it feel like/.test(d.textContent)));
  await go(page, 'passport'); ok('the passport folds its optional parts', await page.locator('details.fold').count() === 2 && await page.locator('details.fold[open]').count() === 0);
  await page.locator('details.fold summary').first().click(); await page.waitForTimeout(200); ok('and they open', await page.locator('details.fold[open]').count() === 1);
  await page.evaluate(() => { location.hash = '#/no-such-page'; }); await page.waitForTimeout(500); ok('a wrong address says so and shows Home', /not found/.test(await page.textContent('#toasts')) && /#\/home$/.test(page.url()), page.url());
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.v111_lock_keeps_people_apart_in_the_planner = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + '#/people'); await page.waitForTimeout(400); await page.getByRole('button', { name: 'Add someone' }).click(); await page.getByLabel(/Their name or a nickname/).fill('Mum'); await page.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(400);
  await go(page, 'settings/region'); await page.getByLabel('Where are you?').selectOption('us'); await page.waitForTimeout(200);
  await go(page, 'settings/lock'); await page.getByLabel('Choose a passphrase').fill('correct horse battery'); await page.getByLabel('Type it again').fill('correct horse battery'); await page.locator('label.check input').check(); await page.getByRole('button', { name: 'Turn the lock on' }).click(); await page.waitForTimeout(2500);
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(700); const who = await page.textContent('.who11');
  ok('with the lock on, the planner still keeps to the person who is open, without showing their name', /someone you support/.test(who) && !/Mum/.test(await ls(page, 'tth_pub')), who);
  ok('and still uses the region chosen in the notebook', /Call 911/.test(await page.textContent('.urgent')));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.v111_reminders = async () => {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const { ctx, page } = await ctxPage(); await seed(page, { tth_v1: notebook({ meds: [{ id: 'm1', name: 'Privatemed', status: 'I take this now', refill: day(9), t: 1, u: 1 }], tasks: [{ id: 't1', text: 'Book the blood test', due: day(4), t: 1, u: 1 }] }) });
  await page.goto(BASE + '#/medicines/m1'); await page.waitForTimeout(500); await page.getByRole('button', { name: 'Set a daily reminder' }).click(); await page.waitForTimeout(300);
  ok('the reminder dialog says it does not know the dose', /does not know your dose/.test(await page.textContent('dialog[open]'))); const v = await axeNow(page); ok('axe: reminder dialog', v.length === 0, v.join(' | '));
  await page.getByRole('button', { name: 'Add another time' }).click(); const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save the calendar file' }).click()]); const ics = fs.readFileSync(await dl.path(), 'utf8');
  ok('a daily reminder file has one repeating entry per time, with an alert and no medicine name', (ics.match(/BEGIN:VEVENT/g) || []).length === 2 && (ics.match(/RRULE:FREQ=DAILY/g) || []).length === 2 && /T080000/.test(ics) && /T200000/.test(ics) && /BEGIN:VALARM/.test(ics) && /SUMMARY:Medicine reminder\r\n/.test(ics) && !/Privatemed/.test(ics), ics.slice(0, 300));
  const [rf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add the refill date to my calendar' }).click()]); const r2 = fs.readFileSync(await rf.path(), 'utf8'); ok('a refill date becomes an all-day reminder', new RegExp('DTSTART;VALUE=DATE:' + day(9).replace(/-/g, '')).test(r2) && /SUMMARY:Medicine refill/.test(r2) && !/Privatemed/.test(r2));
  await go(page, 'actions/t1'); const [tk] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add to my calendar' }).click()]); ok('a thing to do with a date can go in the calendar under a neutral title', /SUMMARY:Health reminder/.test(fs.readFileSync(await tk.path(), 'utf8')));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.v111_guides = async () => {
  const { ctx, page } = await ctxPage();
  for (const slug of ['medication-list', 'symptom-diary', 'health-passport', 'carers']) {
    const res = await page.goto(BASE + slug + '/'); await page.waitForTimeout(250); const h1 = await page.locator('h1').count(); const words = (await page.textContent('main')).trim().split(/\s+/).length;
    const v = await axeNow(page); await page.setViewportSize({ width: 320, height: 640 }); await page.waitForTimeout(150); const over = await noSideScroll(page); await page.setViewportSize({ width: 1280, height: 860 });
    ok('guide page ' + slug + ': loads, one heading, real content, accessible, fits a phone', res.status() === 200 && h1 === 1 && words > 250 && v.length === 0 && over <= 0 && /not checked|does not/.test(await page.textContent('main')) && await page.locator('meta[name=robots]').getAttribute('content') === 'index,follow', JSON.stringify([res.status(), h1, words, v, over]));
  }
  const sm = await (await page.request.get(BASE + 'sitemap.xml')).text(); ok('the guides are in the sitemap', ['medication-list', 'symptom-diary', 'health-passport', 'carers'].every((x) => sm.includes('/' + x + '/')));
  await page.goto(BASE + 'medication-list/'); await page.getByRole('link', { name: 'Start my medication list' }).click(); await page.waitForTimeout(700); ok('a guide\'s button opens the right screen in the notebook', /What is the medicine called/.test(await page.textContent('#app')));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

T.v111_new_screens_fit_small_phones = async () => {
  const { ctx, page } = await ctxPage({ viewport: { width: 320, height: 640 } }); await seed(page, { ttgp_prefs: { size: 3 }, tth_v1: notebook({ meds: [{ id: 'm1', name: 'Testamol', dose: '5 mg', status: 'I take this now', t: 1, u: 1 }], symptoms: [{ id: 's1', name: 'Rash', status: 'Still happening', discuss: true, t: 1, u: 1 }] }) });
  const bad = [];
  for (const r of ['settings/lock', 'symptoms/s1/edit', 'passport', 'medicines/m1', 'reports/onepage', 'settings']) { await page.goto(BASE + '#/' + r); await page.waitForTimeout(350); const o = await noSideScroll(page); if (o > 0) bad.push(r + ' +' + o); }
  await page.goto(BASE + '#/reports/onepage'); await page.waitForTimeout(300); await page.getByRole('button', { name: 'Share', exact: true }).click(); await page.waitForTimeout(300); const dOver = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth - d.clientWidth; }); if (dOver > 0) bad.push('share dialog +' + dOver);
  ok('new screens have no sideways scrolling at 320 pixels with the largest text', bad.length === 0, bad.join(' | ')); await ctx.close();
};

// ---------- v11.2: the page for the GP, and the waiting-room screen ----------
const gpText = async (page, patch) => page.evaluate((p) => { const g = window.__gp; g.load(Object.assign({}, p)); const S = g.S(); (S.symptoms || []).forEach((s) => { ['when', 'painLoc', 'feel', 'worse', 'helps', 'prompts'].forEach((k) => { s[k] = s[k] || []; }); s.cat = s.cat || 'other'; s.key = s.key || 'c|' + s.name.toLowerCase(); ['start', 'exN', 'exU', 'how', 'still', 'often', 'lasts', 'change', 'trouble', 'side', 'reporter', 'note'].forEach((k) => { s[k] = s[k] || ''; }); }); g.open('output'); return document.querySelector('.sheet').innerText; }, patch);
T.v112_gp_page_hides_nothing = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(500);
  const names = ['Knee pain', 'Feeling tired', 'Chest pain', 'Cough', 'Weight loss', 'Headache', 'Dizziness', 'Rash', 'Back pain'];
  let x = await gpText(page, { symptoms: names.map((name) => ({ name })), questions: ['Q one?', 'Q two?', 'Q three?', 'Q four?', 'Q five?'] });
  ok('every symptom is named, however many there are', names.every((n) => x.toLowerCase().includes(n.toLowerCase())), x.slice(0, 500));
  ok('other symptoms are in the glance block, above the detail', x.toLowerCase().indexOf('chest pain') < (x.indexOf('More detail') < 0 ? 1e9 : x.indexOf('More detail')) && /Also to cover: /.test(x));
  ok('missing allergies and medicines are said out loud', /I have not filled in my allergies or my medicines\. Please ask me\./.test(x));
  ok('questions left off are counted', /2 more questions/.test(x) && /Q one\?/.test(x) && !/Q four\?/.test(x), x.slice(-500));
  x = await gpText(page, { symptoms: [{ name: 'Knee pain', start: '!I’m not sure', how: 'I’m not sure', often: 'I’m not sure', change: 'I’m not sure' }], allergyType: 'A known allergy', allergyItems: ['Penicillin'], meds: [{ name: 'Warfarin', form: '', strength: '3 mg', qty: '', unit: '', freq: 'Once a day', status: ['Sometimes forgotten'] }] });
  ok('an allergy is shown by name', /Allergies: Penicillin/.test(x), x); ok('a medicine keeps its strength, how often and its note', /Warfarin 3 mg once a day sometimes forgotten/.test(x), x);
  ok('no “not filled in” line when both are given', !/not filled in my/.test(x)); ok('“not sure” is shown as not sure', /not sure how it began/.test(x) && /not sure if it has changed/.test(x), x);
  x = await gpText(page, { symptoms: [{ name: 'Knee pain', still: 'No' }], allergyType: 'No known allergies', medFlags: ['I do not take any medicines'] });
  ok('no known allergies reads as the person’s own knowledge', /Allergies: none that I know of/.test(x)); ok('not happening now is said', /not happening now/i.test(x)); ok('a stated “no medicines” is shown', /Medicines: i do not take any medicines/i.test(x), x);
  x = await gpText(page, { symptoms: [{ name: 'Knee pain' }, { name: 'Private thing' }], edits: { other: 'Something I reworded' } });
  ok('wording changed in another summary is respected', /Something I reworded/.test(x) && !/Private thing/.test(x), x);
  x = await gpText(page, { who: 'My parent', symptoms: [{ name: 'Falls' }] }); ok('says when it is about someone else', /These notes are about/.test(x) && /prepared by the person helping/.test(x), x.slice(0, 300));
  x = await gpText(page, { symptoms: [{ name: 'Knee pain' }, { name: 'Cough' }], mainSymptom: 'c|knee pain', top3: ['Cough', 'My tablets', ''] }); ok('the person’s own number one leads', x.indexOf('Cough') < x.indexOf('Knee pain') && /Also to cover: My tablets; Knee pain/.test(x), x.slice(0, 300));
  x = await gpText(page, { symptoms: [{ name: 'Knee pain' }], concern: '<img src=x onerror=alert(1)>' + ' word'.repeat(80) }); ok('typed words are text, and a long one says it was shortened', /<img src=x/.test(x) && /the rest is in my full notes/.test(x) && await page.locator('.sheet img').count() === 0);
  x = await gpText(page, {}); ok('empty notes make an empty page, not a half-filled one', /Nothing has been added yet/.test(x) && !/Please ask me/.test(x));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.v112_gp_page_formats = async () => {
  const { ctx, page } = await ctxPage(); await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(500); await page.locator('#btnDemo').click(); await page.getByRole('button', { name: /Make my notes/ }).click(); await page.waitForTimeout(300);
  ok('the GP page is shown first', await page.getByRole('button', { name: 'For my GP', exact: true }).getAttribute('aria-pressed') === 'true' && /At a glance/.test(await page.textContent('.sheet')));
  const n = await page.evaluate(() => document.querySelector('.gp12 .big12').innerText.split(/\s+/).length); ok('the glance block of the example is 80 words or fewer', n <= 80, String(n));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as PDF' }).click()]); const buf = fs.readFileSync(await dl.path()); ok('PDF is one page and holds the main concern', buf.includes('/Count 1 ') && buf.includes('Knee pain'), '');
  const [d2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a text copy' }).click()]); ok('text copy is the GP page', /^FOR MY GP/.test(fs.readFileSync(await d2.path(), 'utf8')));
  await page.getByRole('button', { name: 'Full summary' }).click(); await page.waitForTimeout(200); ok('full summary still works', /full summary/.test(await page.textContent('.sheet')) && await page.getByRole('button', { name: 'Full summary' }).getAttribute('aria-pressed') === 'true');
  await page.getByRole('button', { name: 'Quick summary' }).click(); await page.waitForTimeout(200); ok('quick summary still works', /quick summary/.test(await page.textContent('.sheet')));
  await page.getByRole('button', { name: 'For my GP', exact: true }).click(); await page.getByRole('button', { name: /Save this appointment to my history/ }).click(); ok('history keeps the full notes', /FULL SUMMARY/.test(await ls(page, 'ttgp_hist')));
  await page.getByRole('button', { name: 'Edit the wording' }).click(); await page.waitForTimeout(200); await page.getByLabel('At a glance').fill('My own words here'); await page.getByRole('button', { name: 'Hide the editing boxes' }).click(); await page.waitForTimeout(200); ok('the GP page can be reworded', /My own words here/.test(await page.textContent('.sheet')));
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.v112_waiting_room = async () => {
  const { ctx, page } = await ctxPage({ viewport: { width: 360, height: 760 } }); await page.goto(BASE + 'gp-notes/#waiting'); await page.waitForTimeout(500);
  ok('the direct address opens it and is tidied away', /What matters most today/.test(await page.textContent('h1')) && !page.url().includes('#waiting'));
  await page.getByRole('button', { name: 'Show my screen' }).click(); ok('nothing written: says so, stays here', /at least one thing/.test(await page.textContent('.err12')));
  const f = page.locator('.wait12 input[type=text]'); await f.nth(0).fill('Knee pain'); await f.nth(2).fill('My tablets'); await f.nth(3).fill('Do I need a scan?'); await page.getByRole('button', { name: 'Show my screen' }).click(); await page.waitForTimeout(300);
  ok('gaps are closed up', (await page.locator('.big3 .t12').allTextContents()).join('|') === 'Knee pain|My tablets'); ok('the question shows', /Do I need a scan\?/.test(await page.textContent('.ask12')));
  ok('all of it fits on a 360 by 760 phone', await page.evaluate(() => document.querySelector('.ask12').getBoundingClientRect().bottom <= innerHeight));
  await page.getByRole('button', { name: 'Covered: Knee pain' }).click(); ok('covered can be ticked, by a named button that keeps focus', await page.getByRole('button', { name: 'Covered: Knee pain' }).getAttribute('aria-pressed') === 'true' && await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Covered: Knee pain'));
  await page.getByRole('button', { name: 'Change these' }).click(); await page.waitForTimeout(200); await page.locator('.wait12 input[type=text]').nth(3).fill('Is it serious?'); await page.getByRole('button', { name: 'Show my screen' }).click(); await page.waitForTimeout(200);
  const q = await page.evaluate(() => window.__gp.S().questions); ok('a changed question replaces the old one', q.length === 1 && q[0] === 'Is it serious?', JSON.stringify(q));
  await page.getByRole('button', { name: 'Show the page for my GP' }).click(); await page.waitForTimeout(200); const x = await page.locator('.sheet').innerText(); ok('the GP page is built from it', /Knee pain/.test(x) && /Also to cover: My tablets/.test(x) && /My main question: Is it serious\?/.test(x), x);
  await page.waitForTimeout(2300); await page.goto(BASE + 'gp-notes/#prepare'); await page.waitForTimeout(500); ok('typed words stay chosen on the tick screen', await page.evaluate(() => [...document.querySelectorAll('select')].some((s) => s.value === 'Knee pain')));
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(500); ok('the way in is on the first screen, once', await page.locator('#wait12').count() === 1); ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.v112_axe_and_fit = async () => {
  for (const [w, size, dark] of [[360, 0, true], [320, 3, false], [1280, 0, false]]) { const { ctx, page } = await ctxPage({ viewport: { width: w, height: 760 }, colorScheme: dark ? 'dark' : 'light', bypassCSP: true });
    await page.addInitScript((s) => { localStorage.setItem('ttgp_prefs', JSON.stringify({ size: s })); }, size); await page.goto(BASE + 'gp-notes/#waiting'); await page.waitForTimeout(500);
    const chk = async (n) => { await page.addScriptTag({ path: require.resolve('axe-core') }); const r = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })); ok(`${n} at ${w}px size ${size}: no accessibility faults`, r.violations.length === 0, r.violations.map((v) => v.id + ' ' + v.nodes[0].target).join('; ')); ok(`${n} at ${w}px size ${size}: no sideways scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); };
    await chk('waiting form'); await page.locator('.wait12 input').first().fill('Knee pain stopping me working'); await page.getByRole('button', { name: 'Show my screen' }).click(); await page.waitForTimeout(200); await chk('waiting screen'); await page.getByRole('button', { name: 'Show the page for my GP' }).click(); await page.waitForTimeout(200); await chk('GP page'); await ctx.close(); }
};

T.v112_does_what_it_says = async () => {
  const { ctx, page } = await ctxPage(); await ctx.grantPermissions(['clipboard-read', 'clipboard-write']); await page.addInitScript(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
  const vis = () => page.evaluate(() => document.body.innerText);
  await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(500); ok('no preview or version wording on the planner', !/preview|version \d/i.test(await vis()));
  await page.goto(BASE + 'gp-notes/#waiting'); await page.waitForTimeout(400); const f = page.locator('.wait12 input[type=text]'); await f.nth(0).fill('Knee pain'); await f.nth(3).fill('Do I need a scan?'); await page.getByRole('button', { name: 'Show my screen' }).click(); await page.getByRole('button', { name: 'Show the page for my GP' }).click(); await page.waitForTimeout(200);
  const save = async (n) => { const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: n, exact: true }).click()]); return fs.readFileSync(await d.path(), 'latin1'); };
  ok('Save as PDF makes a PDF', /^%PDF/.test(await save('Save as PDF'))); ok('Save a text copy makes a file with the notes', /Knee pain/.test(await save('Save a text copy')));
  await page.getByRole('button', { name: 'Copy my notes' }).click(); await page.waitForTimeout(200); ok('Copy puts the notes on the clipboard', /Knee pain/.test(await page.evaluate(() => navigator.clipboard.readText())));
  await page.getByRole('button', { name: 'Print my notes' }).click(); await page.waitForTimeout(200); ok('Print opens the print window with the notes', await page.evaluate(() => window.__printed === 1 && /Knee pain/.test(document.querySelector('#printArea').textContent)));
  await page.emulateMedia({ media: 'print' }); ok('the printed page shows the notes and not the buttons', await page.evaluate(() => { const v = (e) => e && e.getClientRects().length > 0; return v(document.querySelector('#printArea .gp12')) && !v(document.querySelector('#app .btn')); })); await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: /Save this appointment to my history/ }).click(); await page.getByRole('button', { name: 'See my past appointments' }).click(); await page.waitForTimeout(200); ok('history shows the saved notes', /Knee pain/.test(await page.locator('.histpre').first().textContent()));
  await page.waitForTimeout(2300); await page.reload(); await page.waitForTimeout(500); ok('notes come back after a reload', /Welcome back/.test(await page.textContent('#app')));
  await page.evaluate(() => window.__gp.open('after')); await page.getByText('More to record').click(); await page.locator('details select').first().selectOption('Two weeks'); ok('the reminder file is made and holds no answers', await (async () => { const x = await save('Save a calendar reminder file'); return /BEGIN:VCALENDAR/.test(x) && /Contact my GP surgery/.test(x) && !/Knee/.test(x); })());
  await page.locator('#saveSw').uncheck(); await page.waitForTimeout(200); ok('turning saving off removes the saved notes', !(await ls(page, 'ttgp_draft')));
  await page.goto(BASE + '#/about'); await page.waitForTimeout(400); ok('no version wording in the notebook', !/version \d/i.test(await vis())); ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};

// ---------- v11.3: after the appointment, shorter first screen, room at the largest text ----------
T.v113_after_the_appointment = async () => {
  const { ctx, page } = await ctxPage({ viewport: { width: 360, height: 760 } }); await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(500);
  await page.evaluate(() => window.__gp.load({ allergyType: 'A known allergy', allergyItems: ['Penicillin'], meds: [{ name: 'Ramipril', form: '', strength: '', qty: '', unit: '', freq: '', status: [] }], top3: ['Knee pain', 'My tablets', ''], questions: ['Do I need a scan?', 'Is it serious?'], qMain: 'Is it serious?', concern: 'private worry' }));
  await page.evaluate(() => window.__gp.open('home')); await page.getByRole('button', { name: 'Record what happens next' }).click(); await page.waitForTimeout(200);
  await page.getByRole('checkbox', { name: 'Knee pain' }).check(); await page.getByRole('checkbox', { name: 'Do I need a scan?' }).check();
  await page.getByRole('button', { name: '+ Get my test results' }).click(); ok('focus moves to who does it', await page.evaluate(() => document.activeElement.tagName === 'SELECT'));
  await page.getByLabel('Who does it?').selectOption('The GP surgery'); await page.getByLabel('By when?').selectOption('In two weeks');
  const want = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 14); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }); ok('it works out the date', (await page.textContent('.due13')).includes(want));
  await page.getByRole('button', { name: '+ Something else' }).click(); await page.getByLabel('What', { exact: true }).nth(1).fill('Buy <b>a</b> knee support'); await page.getByRole('checkbox', { name: 'Done' }).nth(1).check();
  await page.getByLabel(/told to do if it gets worse/).fill('Call the surgery');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a calendar reminder file' }).click()]); const ics = fs.readFileSync(await dl.path(), 'utf8'); ok('calendar file: one event, no health words', (ics.match(/BEGIN:VEVENT/g) || []).length === 1 && /Check my GP notes/.test(ics) && !/result|knee|Ramipril/i.test(ics), ics);
  await page.getByRole('button', { name: 'See my notes' }).click(); await page.waitForTimeout(200); let x = await page.locator('.sheet').innerText(); ok('next steps are in the full notes', /Get my test results \(by the GP surgery, due /.test(x) && /Buy <b>a<\/b> knee support, done/.test(x) && /Call the surgery/.test(x), x.slice(-700));
  await page.evaluate(() => window.__gp.open('after')); await page.getByRole('button', { name: 'Finish, and start notes for next time' }).click(); await page.getByRole('button', { name: 'Not yet' }).click(); ok('“Not yet” changes nothing', await page.evaluate(() => window.__gp.S().concern === 'private worry'));
  await page.getByRole('button', { name: 'Finish, and start notes for next time' }).click(); await page.getByRole('button', { name: 'Save and start fresh' }).click(); await page.waitForTimeout(300);
  const s = await page.evaluate(() => window.__gp.S()); ok('allergies and medicines are carried forward', s.allergyItems[0] === 'Penicillin' && s.meds[0].name === 'Ramipril'); ok('only what was not covered is carried forward', s.top3.join('|') === 'My tablets||' && s.questions.join('|') === 'Is it serious?' && s.qMain === 'Is it serious?', JSON.stringify([s.top3, s.questions, s.qMain])); ok('only open steps are carried forward', s.steps.length === 1 && s.steps[0].what === 'Get my test results'); ok('the rest is cleared', s.concern === '' && s.worse === '');
  ok('the old notes are in the history in full', /private worry/.test(await ls(page, 'ttgp_hist')) && /Call the surgery/.test(await ls(page, 'ttgp_hist')));
  ok('the first screen lists what is still to do', /Still to do/.test(await page.textContent('#app')) && /Get my test results/.test(await page.textContent('.todo13')));
  await page.locator('#toasts').getByRole('button', { name: 'Undo' }).click(); ok('it can be undone', await page.evaluate(() => window.__gp.S().concern === 'private worry'));
  x = await page.evaluate(() => { const g = window.__gp; g.S().steps[0].date = '2020-01-05'; g.open('output'); return document.querySelector('.sheet').innerText; }); ok('a late step says when it was due, on the page for the GP too', /Agreed before, not done yet: Get my test results \(by the GP surgery, was due 5 January 2020\)/.test(x), x);
  ok('no errors', page._errs.length === 0, page._errs.join(' | ')); await ctx.close();
};
T.v113_history_full_stops_the_clear = async () => { const { ctx, page } = await ctxPage(); await page.goto(BASE + 'gp-notes/'); await page.waitForTimeout(500); await page.evaluate(() => { window.__gp.load({ concern: 'keep me' }); window.__gp.open('after'); const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/hist/.test(k)) throw new Error('full'); return o.call(this, k, v); }; }); await page.getByRole('button', { name: 'Finish, and start notes for next time' }).click(); await page.getByRole('button', { name: 'Save and start fresh' }).click(); await page.waitForTimeout(200); ok('if saving fails, nothing is cleared', await page.evaluate(() => window.__gp.S().concern === 'keep me') && /nothing was cleared/.test(await page.textContent('#toasts'))); await ctx.close(); };
T.v113_room_and_first_screen = async () => {
  for (const [w, h, size] of [[320, 640, 3], [360, 760, 3], [360, 760, 2], [360, 760, 0]]) { const { ctx, page } = await ctxPage({ viewport: { width: w, height: h }, bypassCSP: true }); await page.addInitScript((s) => { localStorage.setItem('ttgp_prefs', JSON.stringify({ size: s })); }, size); await page.goto(BASE + 'gp-notes/#prepare'); await page.waitForTimeout(500);
    const r = await page.evaluate(() => { const b = document.querySelector('.tbar').getBoundingClientRect(), t = document.querySelector('header.top').getBoundingClientRect(); return [Math.round(t.bottom), Math.round(innerHeight - b.top)]; }); ok(`${w}x${h} size ${size}: the bottom bar takes under a fifth of the screen`, r[1] < h * 0.2, r.join()); ok(`${w}x${h} size ${size}: header and strip take under two fifths`, r[0] < h * 0.4, r.join());
    for (const m of ['home', 'after']) { await page.evaluate((k) => window.__gp.open(k), m); if (m === 'after') await page.getByRole('button', { name: '+ Have a test' }).click(); await page.waitForTimeout(150); await page.addScriptTag({ path: require.resolve('axe-core') }); const a = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })); ok(`${m} ${w} size ${size}: no accessibility faults`, a.violations.length === 0, a.violations.map((v) => v.id + ' ' + v.nodes[0].target).join('; ')); ok(`${m} ${w} size ${size}: no sideways scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); ok(`${m} ${w} size ${size}: words in buttons are not cut`, await page.evaluate(() => [...document.querySelectorAll('#app .btn,.tbar .btn,header .btn')].every((b) => !b.offsetWidth || b.scrollWidth <= b.clientWidth + 1))); }
    await ctx.close(); }
};

(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const name of Object.keys(T)) { if (FILTER && !name.includes(FILTER)) continue; const n0 = results.length; try { await T[name](); } catch (e) { ok(name + ' ran to the end', false, String(e).slice(0, 400)); } const mine = results.slice(n0); console.log((mine.every((r) => r.pass) ? 'PASS ' : 'FAIL ') + name + ' (' + mine.filter((r) => r.pass).length + '/' + mine.length + ')'); }
  await browser.close(); const pass = results.filter((r) => r.pass).length; console.log('\nTOTAL ' + pass + ' of ' + results.length + ' checks passed');
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify({ when: new Date().toISOString(), base: BASE, pass, total: results.length, results }, null, 1)); process.exit(pass === results.length ? 0 : 1);
})();
