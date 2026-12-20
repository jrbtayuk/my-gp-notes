// usage: node tools/shot.js <url> <outPrefix> [steps-json]
const { chromium } = require('playwright');
(async () => {
  const [url, out, stepsArg] = process.argv.slice(2);
  const steps = stepsArg ? JSON.parse(stepsArg) : [];
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [name, w, hgt, dpr, mobile] of [['d', 1440, 900, 1, false], ['m', 390, 844, 2, true]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(500);
    let i = 0;
    await page.screenshot({ path: `${out}-${name}-${i}.png`, fullPage: false });
    for (const st of steps) {
      i++;
      try {
        if (st.click) await page.getByRole(st.role || 'button', { name: st.click, exact: !!st.exact }).first().click({ timeout: 4000 });
        if (st.js) await page.evaluate(st.js);
        await page.waitForTimeout(st.wait || 350);
        await page.screenshot({ path: `${out}-${name}-${i}.png`, fullPage: !!st.full });
      } catch (e) { console.log(name, 'step', i, 'failed:', String(e).slice(0, 160)); }
    }
    if (errs.length) console.log(name, 'errors:', errs.slice(0, 5));
    await ctx.close();
  }
  await browser.close();
  console.log('ok');
})();
