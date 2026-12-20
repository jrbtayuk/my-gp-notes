// usage: node tools/shots.js <baseUrl> <outPrefix> <routes comma list> [demo|fresh] [desktop|mobile|both] [extra js to run before each shot]
const { chromium } = require('playwright'); const sharp = require('sharp');
(async () => {
  const [base, out, routesArg, mode = 'demo', which = 'both', pre = ''] = process.argv.slice(2);
  const routes = routesArg.split(',');
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [name, w, hgt, mobile] of [['d', 1360, 850, false], ['m', 390, 780, true]]) {
    if (which !== 'both' && which[0] !== name) continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(name + ' pageerror: ' + String(e).slice(0, 300)));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(name + ' console: ' + m.text().slice(0, 300)); });
    await page.goto(base + (mode === 'demo' ? '#/demo' : ''), { waitUntil: 'load' }); await page.waitForTimeout(500);
    const files = [];
    for (const r of routes) {
      await page.evaluate((r) => { location.hash = '#/' + r; }, r); await page.waitForTimeout(350);
      if (pre) { await page.evaluate(pre); await page.waitForTimeout(250); }
      const f = `${out}-${name}-${r.replace(/[^a-z0-9]+/gi, '_') || 'home'}.png`; await page.screenshot({ path: f, fullPage: false }); files.push(f);
    }
    if (mobile && files.length > 1) { // contact sheet
      for (let i = 0; i < files.length; i += 4) { const grp = files.slice(i, i + 4); await sharp({ create: { width: w * grp.length + 12 * (grp.length - 1), height: hgt, channels: 3, background: '#888' } }).composite(grp.map((f, j) => ({ input: f, left: j * (w + 12), top: 0 }))).jpeg({ quality: 82 }).toFile(`${out}-m-sheet${i / 4}.jpg`); }
    }
    if (!mobile && files.length > 1) { for (let i = 0; i < files.length; i += 4) { const grp = files.slice(i, i + 4); const tiles = await Promise.all(grp.map((f) => sharp(f).resize(w / 2, hgt / 2).toBuffer())); await sharp({ create: { width: w + 8, height: (grp.length > 2 ? hgt : hgt / 2) + (grp.length > 2 ? 8 : 0), channels: 3, background: '#888' } }).composite(tiles.map((b, j) => ({ input: b, left: (j % 2) * (w / 2 + 8), top: Math.floor(j / 2) * (hgt / 2 + 8) }))).jpeg({ quality: 84 }).toFile(`${out}-d-sheet${i / 4}.jpg`); } }
    await ctx.close();
  }
  await browser.close();
  console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no errors');
})();
