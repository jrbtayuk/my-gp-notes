// planner walk-through: node tools/pshots.js <url> <outPrefix> [desktop|mobile]
const { chromium } = require('playwright'); const sharp = require('sharp');
(async () => {
  const [url, out, which = 'both'] = process.argv.slice(2);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
  for (const [name, w, hgt, mobile] of [['d', 1360, 850, false], ['m', 390, 780, true]]) {
    if (which !== 'both' && which[0] !== name) continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(name + ' pageerror: ' + String(e).slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error') errs.push(name + ' console: ' + m.text().slice(0, 300)); });
    await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(700); const files = [];
    const snap = async (label) => { const f = `${out}-${name}-${label}.png`; await page.screenshot({ path: f }); files.push(f); };
    const click = async (nm, exact) => { try { await page.getByRole('button', { name: nm, exact: !!exact }).first().click({ timeout: 3000 }); await page.waitForTimeout(400); } catch (e) { errs.push(name + ' click failed: ' + nm); } };
    await snap('1landing');
    await click('Prepare for my GP appointment'); await snap('2tick');
    await page.evaluate(() => { const d = document.querySelectorAll('details.tsec'); if (d[1]) { d[1].open = true; d[1].scrollIntoView(); } }); await page.waitForTimeout(300); await snap('3section');
    await page.evaluate(() => { const c = document.querySelectorAll('details.tsec[open] input[type=checkbox]'); for (let i = 0; i < 3 && i < c.length; i++) c[i].click(); }); await page.waitForTimeout(300); await snap('4ticked');
    await page.evaluate(() => { const d = document.querySelectorAll('details.tsec'); if (d[0]) { d[0].open = true; d[0].scrollIntoView(); } }); await page.waitForTimeout(300); await snap('5body');
    await click('Make my notes'); await snap('6output');
    await page.evaluate(() => { const s = document.querySelector('.sheet'); if (s) s.scrollIntoView(); }); await page.waitForTimeout(200); await snap('7sheet');
    await page.evaluate(() => window.scrollTo(0, 0)); await click('Easier to read'); await snap('8display');
    for (let i = 0; i < files.length; i += 4) { const grp = files.slice(i, i + 4); if (mobile) await sharp({ create: { width: w * grp.length + 12 * (grp.length - 1), height: hgt, channels: 3, background: '#888' } }).composite(grp.map((f, j) => ({ input: f, left: j * (w + 12), top: 0 }))).jpeg({ quality: 82 }).toFile(`${out}-m-sheet${i / 4}.jpg`); else { const tiles = await Promise.all(grp.map((f) => sharp(f).resize(w / 2, hgt / 2).toBuffer())); await sharp({ create: { width: w + 8, height: hgt + 8, channels: 3, background: '#888' } }).composite(tiles.map((b, j) => ({ input: b, left: (j % 2) * (w / 2 + 8), top: Math.floor(j / 2) * (hgt / 2 + 8) }))).jpeg({ quality: 84 }).toFile(`${out}-d-sheet${i / 4}.jpg`); } }
    await ctx.close();
  }
  await browser.close(); console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no errors');
})();
