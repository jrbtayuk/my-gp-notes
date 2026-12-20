const { chromium } = require('playwright');
(async () => {
  const [base, w, size, route] = process.argv.slice(2);
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: +w, height: 700 } }); const page = await ctx.newPage();
  await page.addInitScript((sz) => localStorage.setItem('ttgp_prefs', JSON.stringify({ size: sz, theme: 'standard' })), +size);
  await page.goto(base + '#/demo'); await page.waitForTimeout(600); await page.evaluate((r) => { location.hash = '#/' + r; }, route); await page.waitForTimeout(300);
  const out = await page.evaluate(() => { const W = window.innerWidth; const bad = []; document.querySelectorAll('body *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width > 0 && r.right > W + 1 && getComputedStyle(e).position !== 'fixed') { const p = e.parentElement.getBoundingClientRect(); if (p.right <= W + 1 || e.parentElement === document.body) bad.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className.baseVal || e.className).split(' ').join('.')) + ' right=' + Math.round(r.right) + ' w=' + Math.round(r.width)); } }); const fixed = []; document.querySelectorAll('.tabs,.tabs *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.right > W + 1) fixed.push(e.className + ' ' + Math.round(r.right)); }); return { W, sw: document.documentElement.scrollWidth, bad: bad.slice(0, 12), fixed: fixed.slice(0, 6) }; });
  console.log(JSON.stringify(out)); await b.close();
})();
