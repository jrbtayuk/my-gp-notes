// Draws the social sharing image from the real fonts and emblem. node tools/og.js http://localhost:8766/ out.png
const { chromium } = require('playwright');
(async () => { const [base, out] = process.argv.slice(2); const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const page = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
  let html = '';
  await page.route(base + '__og.html', (r) => r.fulfill({ contentType: 'text/html', body: html })); // a page of this origin without the site's CSP, so the fonts load
  html = `<!doctype html><html><head><style>
  @font-face{font-family:A;src:url(${base}assets/fonts/ahn.woff2);font-weight:200 800}@font-face{font-family:S;src:url(${base}assets/fonts/ss4.woff2);font-weight:200 900}
  *{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:#0E2B38;color:#F2F6F6;font-family:A;display:grid;grid-template-columns:1fr 420px;overflow:hidden}
  .l{padding:70px 20px 60px 76px;display:flex;flex-direction:column}.b{display:flex;align-items:center;gap:18px;font:600 30px S;letter-spacing:-.005em}.b svg{width:64px;height:54px}
  h1{font:600 60px/1.06 S;letter-spacing:-.022em;margin-top:auto;color:#fff}p{font-size:27px;line-height:1.4;color:#BFD2D7;margin-top:26px;max-width:600px}
  .r{position:relative}.s{position:absolute;left:10px;top:92px;width:400px;height:620px;background:#fff;border-radius:6px;border-top:7px solid #7FD3CB;transform:rotate(-3deg);box-shadow:0 30px 60px -20px rgba(0,0,0,.6);padding:34px 32px;color:#0B1B22}
  .s2{position:absolute;left:40px;top:120px;width:400px;height:620px;background:#E9EFEF;border-radius:6px;transform:rotate(2.5deg)}
  .t{font:650 27px S}.u{font-size:15px;color:#465860;margin:4px 0 16px;padding-bottom:14px;border-bottom:2px solid #0B1B22}.h{font:650 19px S;border-bottom:1px solid #CBD3D6;padding-bottom:4px;margin:16px 0 8px}.s li,.s div.x{font-size:17px;line-height:1.5;margin-left:18px}.s div.x{margin-left:0}
  </style></head><body><div class="l"><div class="b"><svg viewBox="0 0 120 100" fill="none" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"><defs><clipPath id="c"><rect x="46" y="50" width="30" height="34"/></clipPath></defs><path stroke="#7FD3CB" d="M44 84C4 52 22 14 44 34C66 14 84 52 44 84Z"/><path stroke="#D9B55C" d="M76 84C36 52 54 14 76 34C98 14 116 52 76 84Z"/><path stroke="#7FD3CB" clip-path="url(#c)" d="M44 84C4 52 22 14 44 34C66 14 84 52 44 84Z"/></svg>Taylor Tailored Health</div>
  <h1>Walk in prepared.<br>Walk out with a plan.</h1><p>A free health notebook and appointment planner. No account. Your notes stay with you.</p></div>
  <div class="r"><div class="s2"></div><div class="s"><div class="t">Appointment summary</div><div class="u">Prepared by the patient. Example only.</div><div class="h">What I want to talk about</div><div class="x">Pain in my right knee for about six weeks. Worse on stairs.</div><div class="h">My questions</div><ul><li>What could be causing it?</li><li>Do I need a scan?</li><li>What can I do to help it?</li></ul><div class="h">Medicines I take</div><ul><li>Ramipril 5 mg, once a day</li><li>Paracetamol, when I need it</li></ul><div class="h">Allergies</div><div class="x">Penicillin (rash)</div></div></div></body></html>`;
  await page.goto(base + '__og.html');
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400); await page.screenshot({ path: out, type: 'png' }); await b.close(); console.log('og written'); })();
