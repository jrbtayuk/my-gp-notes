// A sweep of every main screen in three browser engines at phone sizes. It looks for layout faults that the
// per-feature tests cannot see: sideways scrolling, text squeezed to a letter per line, controls off the screen.
// It is an imitation of phones, not a test on real ones.
const pw = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8766/';
const HUB = ['home', 'appointments', 'appointments/new', 'symptoms', 'symptoms/new', 'medicines', 'medicines/new', 'allergies', 'conditions', 'timeline', 'track', 'documents', 'passport', 'card', 'reports', 'reports/onepage', 'people', 'settings', 'settings/lock', 'settings/privacy', 'settings/display', 'more', 'about'];
const probe = () => {
  const out = []; const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const ov = document.documentElement.scrollWidth - innerWidth; if (ov > 1) out.push('scrolls sideways by ' + ov);
  document.querySelectorAll('body *').forEach((e) => {
    if (!vis(e)) return; const own = Array.from(e.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim(); if (own.length < 6) return;
    const r = e.getBoundingClientRect(), lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.4, lines = r.height / lh, fs = parseFloat(getComputedStyle(e).fontSize);
    if (getComputedStyle(e).display !== 'inline' && r.width < fs * 3 && lines > 3) out.push('squeezed text “' + own.slice(0, 24) + '” ' + Math.round(r.width) + 'px wide');
    if (e.closest('dialog,[hidden],.sr,.vh')) return;
    if (r.right > innerWidth + 2 && r.left < innerWidth && !e.closest('[style*="overflow"],.scroll,.seg,.filters,pre,table')) { const p = e.closest('button,a,label,input,select'); if (p) out.push('control runs off the right edge: “' + own.slice(0, 24) + '”'); }
  });
  return Array.from(new Set(out)).slice(0, 6);
};
(async () => {
  const only = process.argv[3] || ''; const runs = [['chromium', { ...pw.devices['Pixel 7'] }, { executablePath: '/usr/bin/google-chrome' }], ['chromium', { ...pw.devices['Galaxy S9+'], colorScheme: 'dark' }, { executablePath: '/usr/bin/google-chrome' }], ['webkit', { ...pw.devices['iPhone 13'] }, {}], ['webkit', { ...pw.devices['iPhone SE'], colorScheme: 'dark' }, {}], ['firefox', { viewport: { width: 360, height: 760 }, hasTouch: true }, {}]];
  let bad = 0, seen = 0;
  for (const [eng, dev, launch] of runs) {
    if (only && !(eng + ' ' + dev.viewport.width).includes(only)) continue;
    const name = eng + ' ' + dev.viewport.width + 'x' + dev.viewport.height + (dev.colorScheme === 'dark' ? ' dark' : '');
    let b; try { b = await pw[eng].launch(launch); } catch (e) { console.log('SKIPPED ' + name + ': could not start (' + String(e).split('\n')[0].slice(0, 90) + ')'); continue; }
    for (const big of [0, 1]) {
      const ctx = await b.newContext(dev); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));
      if (big) await p.addInitScript(() => { try { localStorage.setItem('ttgp_prefs', JSON.stringify({ size: 2, theme: 'auto', space: 0, big: 0, motion: 0, simple: 0, read: 0, one: 1, slow: 0 })); } catch (e) {} });
      const note = (where, list) => { seen++; if (list.length) { bad++; console.log('FAULT ' + name + (big ? ' larger text' : '') + ' | ' + where + ' | ' + list.join(' ; ')); } };
      await p.goto(BASE + '#/demo'); await p.waitForTimeout(1100);
      for (const r of HUB) { await p.evaluate((r) => { location.hash = '#/' + r; }, r); await p.waitForTimeout(260); note('notebook ' + r, await p.evaluate(probe)); }
      // report: share and QR
      await p.evaluate(() => { location.hash = '#/reports/onepage'; }); await p.waitForTimeout(350);
      await p.getByRole('button', { name: 'Share', exact: true }).click().catch(() => {}); await p.waitForTimeout(300); note('share dialog', (await p.evaluate(probe)).concat(await p.locator('dialog[open]').count() ? [] : ['share dialog did not open'])); await p.keyboard.press('Escape').catch(() => {}); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
      await p.evaluate(() => { const l = Array.from(document.querySelectorAll('label.chip')).find((l) => /30 seconds/.test(l.textContent)); if (l) l.querySelector('input').click(); }); await p.waitForTimeout(250);
      await p.getByRole('button', { name: 'QR code', exact: true }).click().catch(() => {}); await p.waitForTimeout(350); note('QR dialog', await p.locator('dialog[open] svg[role=img]').count() ? [] : ['QR code was not drawn']); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
      // planner: every step
      await p.goto(BASE + 'gp-notes/'); await p.waitForTimeout(900); note('planner start', await p.evaluate(probe));
      await p.goto(BASE + 'gp-notes/#prepare'); await p.waitForTimeout(900); note('planner tick screen', await p.evaluate(probe));
      const sec = p.locator('details > summary'); const n = Math.min(await sec.count(), 4); for (let i = 0; i < n; i++) { await sec.nth(i).click().catch(() => {}); await p.waitForTimeout(120); } note('planner sections open', await p.evaluate(probe));
      await p.locator('input[type=checkbox]:visible').first().check().catch(() => {}); await p.waitForTimeout(200); note('planner one ticked', await p.evaluate(probe));
      await p.locator('#tbar .btn.go').click().catch(() => {}); await p.waitForTimeout(700); note('planner notes page', await p.evaluate(probe));
      if (errs.length) { bad++; console.log('FAULT ' + name + ' | script errors | ' + errs.slice(0, 3).join(' ; ')); }
      await ctx.close();
    }
    await b.close(); console.log('done ' + name);
  }
  console.log('PHONE SWEEP: ' + seen + ' screens looked at, ' + bad + ' with a fault'); process.exit(bad ? 1 : 0);
})();
