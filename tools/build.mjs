// Build Taylor Tailored Health: node tools/build.mjs  ->  dist/site (the files served at health.taylortailored.co.uk)
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import vm from 'node:vm'; import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const need = (n) => { try { return require(n); } catch (e) { return require('/opt/npm-tools/node_modules/' + n); } }; // local install first, then the shared tools folder
const esbuild = need('esbuild'); const sharp = need('sharp');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const SRC = path.join(ROOT, 'src'), OUT = path.join(ROOT, 'dist/site'), A = path.join(OUT, 'assets');
const VERSION = '11.1.1', DATE = '2026-12-20';
const rd = (p) => fs.readFileSync(p, 'utf8'); const wr = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const hash = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(path.join(A, 'fonts'), { recursive: true });

// 1. generated modules: icons, symptom phrases (from the planner's reviewed library), PDF font tables, version
const names = rd(path.join(SRC, 'icons.txt')).split(/\s+/).filter(Boolean); const ICONS = {};
for (const n of names) { const f = path.join(ROOT, 'node_modules/lucide-static/icons', n + '.svg'); if (!fs.existsSync(f)) throw new Error('icon missing: ' + n); ICONS[n] = rd(f).replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s*\n\s*/g, ''); }
const used = new Set(); for (const f of fs.readdirSync(path.join(SRC, 'js'))) { if (f.startsWith('_')) continue; const s = rd(path.join(SRC, 'js', f)); for (const m of s.matchAll(/icon\('([a-z0-9-]+)'/g)) used.add(m[1]); for (const m of s.matchAll(/icon: '([a-z0-9-]+)'/g)) used.add(m[1]); }
const missing = [...used].filter((n) => !ICONS[n]); if (missing.length) throw new Error('icons used but not in icons.txt: ' + missing.join(' '));
wr(path.join(SRC, 'js/_icons.gen.js'), 'export const ICONS = ' + JSON.stringify(ICONS) + ';\n');
const ctx = {}; vm.createContext(ctx); vm.runInContext(rd(path.join(ROOT, 'extracted/app0.js')) + ';this.DATA=DATA;', ctx);
const seen = new Set(), SYM = []; for (const c of ctx.DATA.symptomCats) for (const raw of c[2]) { const [n, w] = raw.split('|'); if (seen.has(n)) continue; seen.add(n); SYM.push([n, ((w || '') + ' ' + c[1]).toLowerCase().trim()]); }
wr(path.join(SRC, 'js/_symptoms.gen.js'), '// Everyday symptom phrases from the My GP Notes library (' + SYM.length + ' entries). Names only: no advice.\nexport const SYMPTOMS = ' + JSON.stringify(SYM) + ';\n');
const pc = rd(path.join(SRC, 'js/_pdfconst.raw.js')).split('\n'); wr(path.join(SRC, 'js/_pdfconst.gen.js'), 'export ' + pc[0].replace(/^var /, 'const ') + '\nexport ' + pc[1].replace(/^var /, 'const ') + '\n');
wr(path.join(SRC, 'js/_version.gen.js'), `export const VERSION = '${VERSION}';\nexport const DATE = '${DATE}';\n`);

// 2. script and styles
const js = esbuild.buildSync({ entryPoints: [path.join(SRC, 'js/main.js')], bundle: true, minify: true, format: 'iife', target: ['es2019'], write: false, legalComments: 'none', nodePaths: [path.join(ROOT, 'node_modules')], charset: 'utf8' }).outputFiles[0].text;
const jsName = 'app.' + hash(js) + '.js'; wr(path.join(A, jsName), '/* Taylor Tailored Health ' + VERSION + '. Runs in your browser. Sends nothing. */\n' + js);
const boot = esbuild.transformSync(rd(path.join(SRC, 'boot.js')), { minify: true }).code; const bootName = 'boot.' + hash(boot) + '.js'; wr(path.join(A, bootName), boot);
const css = esbuild.transformSync(rd(path.join(SRC, 'css/tth.css')), { loader: 'css', minify: true, charset: 'utf8' }).code; const cssName = 'tth.' + hash(css) + '.css'; wr(path.join(A, cssName), css);
const F = path.join(ROOT, 'node_modules/@fontsource-variable');
fs.copyFileSync(path.join(F, 'atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2'), path.join(A, 'fonts/ahn.woff2'));
fs.copyFileSync(path.join(F, 'atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-ext-wght-normal.woff2'), path.join(A, 'fonts/ahn-ext.woff2'));
fs.copyFileSync(path.join(F, 'source-serif-4/files/source-serif-4-latin-wght-normal.woff2'), path.join(A, 'fonts/ss4.woff2'));

// 3. icons (drawn from the emblem; no outside artwork)
const hearts = (sw, a, b) => `<g fill="none" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"><defs><clipPath id="c"><rect x="46" y="50" width="30" height="34"/></clipPath></defs><path stroke="${a}" d="M44 84C4 52 22 14 44 34C66 14 84 52 44 84Z"/><path stroke="${b}" d="M76 84C36 52 54 14 76 34C98 14 116 52 76 84Z"/><path stroke="${a}" clip-path="url(#c)" d="M44 84C4 52 22 14 44 34C66 14 84 52 44 84Z"/></g>`;
const iconSvg = (size, pad, radius) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512"><rect width="512" height="512" rx="${radius}" fill="#0E2B38"/><g transform="translate(${pad} ${pad + (512 - 2 * pad) * 0.085}) scale(${(512 - 2 * pad) / 120})">${hearts(9, '#7FD3CB', '#D9B55C')}</g></svg>`;
wr(path.join(A, 'favicon.svg'), iconSvg(64, 70, 112));
for (const [n, s, pad, r] of [['icon-192.png', 192, 70, 112], ['icon-512.png', 512, 70, 112], ['icon-maskable-512.png', 512, 118, 0], ['apple-touch-icon.png', 180, 70, 0]]) await sharp(Buffer.from(iconSvg(512, pad, r))).resize(s, s).png().toFile(path.join(A, n));

if (fs.existsSync(path.join(SRC, 'static/og.png'))) fs.copyFileSync(path.join(SRC, 'static/og.png'), path.join(A, 'og.png')); // drawn by tools/og.js from the real fonts

// 4. pages
const fill = (s, extra = {}) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => ({ VERSION, DATE, CSS: cssName, JS: jsName, BOOT: bootName, ...extra }[k] ?? m));
wr(path.join(OUT, 'index.html'), fill(rd(path.join(SRC, 'index.html'))));
const pages = JSON.parse(rd(path.join(SRC, 'static/pages.json'))); const tpl = rd(path.join(SRC, 'static/page.html'));
for (const p of pages) wr(path.join(OUT, p.slug, 'index.html'), fill(tpl, { TITLE: p.title, DESC: p.desc, SLUG: p.slug, BODY: rd(path.join(SRC, 'static', p.slug + '.html')), ROBOTS: p.robots || 'index,follow' }));
wr(path.join(OUT, '404.html'), fill(tpl, { TITLE: 'Page not found', DESC: 'That page is not here.', SLUG: '404', ROBOTS: 'noindex,follow', BODY: '<h1>That page is not here</h1><p class="lead">The link may be old or mistyped.</p><p><a class="btn" href="/">Go to Taylor Tailored Health</a></p>' }).replace(/(href|src)="\.\.\//g, '$1="/'));
wr(path.join(OUT, 'manifest.webmanifest'), rd(path.join(SRC, 'manifest.webmanifest')));
wr(path.join(OUT, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: https://health.taylortailored.co.uk/sitemap.xml\n');
wr(path.join(OUT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ['', ...pages.filter((p) => !p.robots).map((p) => p.slug + '/')].map((u) => `  <url><loc>https://health.taylortailored.co.uk/${u}</loc><lastmod>${DATE}</lastmod></url>`).join('\n') + '\n</urlset>\n');
wr(path.join(OUT, 'CNAME'), 'health.taylortailored.co.uk\n'); wr(path.join(OUT, '.nojekyll'), '');
wr(path.join(OUT, 'README.md'), `# Taylor Tailored Health: web host branch\n\nThis branch (\`gh-pages\`) is the static site served at https://health.taylortailored.co.uk (version ${VERSION}, built ${DATE}).\nIt is separate from \`main\`, which holds the My GP Notes Android app.\n\n- \`index.html\` and \`assets/\`: the Taylor Tailored Health app (health notebook, reports, privacy dashboard).\n- \`gp-notes/index.html\`: the My GP Notes appointment planner (one self-contained file). It is also shown inside https://www.taylortailored.co.uk/gp-notes in a frame.\n- \`privacy/\`, \`accessibility/\`, \`about/\`: plain pages.\n- \`sw.js\`: keeps the site's own files so it opens offline.\n\nThese files are build output. The source is on the \`health-source\` branch. Do not edit these files by hand.\n`);

// 5. the planner (v10.3 engine with the v11 layer), if the patch tool is present
const patch = path.join(ROOT, 'tools/patch-planner.py');
if (fs.existsSync(patch)) execFileSync('python3', [patch, path.join(ROOT, 'extracted'), path.join(OUT, 'gp-notes/index.html'), VERSION, DATE], { stdio: 'inherit' });

// 5b. Mind preview: one self-contained file with its own strict CSP (no network). Not linked from the main site yet.
if (fs.existsSync(path.join(SRC, 'mind/index.html'))) wr(path.join(OUT, 'mind/index.html'), rd(path.join(SRC, 'mind/index.html')));

// 6. offline worker: every file of the site except itself
const walk = (d, pre = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), pre + e.name + '/') : [pre + e.name]));
const files = walk(OUT).filter((f) => !/^(sw\.js|CNAME|README\.md|\.nojekyll|robots\.txt|sitemap\.xml|404\.html)$/.test(f) && !/og\.png$/.test(f)).map((f) => (f === 'index.html' ? './' : f.replace(/index\.html$/, '')));
const build = hash(files.map((f) => f + ':' + hash(fs.readFileSync(path.join(OUT, f === './' ? 'index.html' : f.endsWith('/') ? f + 'index.html' : f)))).join('|'));
wr(path.join(OUT, 'sw.js'), rd(path.join(SRC, 'sw.js')).replace(/\{\{BUILD\}\}/g, VERSION + '-' + build).replace('{{FILES}}', JSON.stringify(files)));
const size = (f) => fs.statSync(path.join(OUT, f)).size;
console.log('built', VERSION, 'js', size('assets/' + jsName), 'css', size('assets/' + cssName), 'files', walk(OUT).length, 'symptoms', SYM.length, 'icons', names.length);
