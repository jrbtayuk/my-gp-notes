// A small PDF writer that runs on the device. Standard Helvetica fonts, A4, real text (selectable, readable by screen readers).
// Ported from the My GP Notes planner (v10.3) and generalised to take any report.
import { PDFW, PDFX } from './_pdfconst.gen.js';

function enc(t) {
  t = String(t).replace(/[\u00A0\u2000-\u200A\u202F\u205F\t]/g, ' ').replace(/[\u2010\u2011\u2212]/g, '-').replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '').replace(/\r\n?/g, '\n');
  let o = '';
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    if (c === 10 || (c >= 32 && c <= 126) || (c >= 161 && c <= 255)) { o += t.charAt(i); continue; }
    if (PDFX[c]) { o += String.fromCharCode(PDFX[c]); continue; }
    return null; // a character these fonts cannot show
  }
  return o;
}
const width = (s, f, z) => { let w = 0; for (let i = 0; i < s.length; i++) w += PDFW[f][s.charCodeAt(i) - 32] || 0; return (w * z) / 1000; };
function wrap(s, f, z, mw) {
  const out = [];
  s.split('\n').forEach((par) => {
    const ws = par.split(' '); let line = '';
    for (let i = 0; i < ws.length; i++) {
      let w = ws[i]; if (w === '') continue;
      const tt = line ? line + ' ' + w : w;
      if (width(tt, f, z) <= mw) { line = tt; continue; }
      if (line) { out.push(line); line = ''; }
      while (width(w, f, z) > mw) { let acc = 0, k; for (k = 0; k < w.length; k++) { acc += ((PDFW[f][w.charCodeAt(k) - 32] || 0) * z) / 1000; if (acc > mw) break; } if (k < 1) k = 1; out.push(w.slice(0, k)); w = w.slice(k); }
      line = w;
    }
    out.push(line);
  });
  return out;
}
const str = (s) => { let o = ''; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c === 40 || c === 41 || c === 92) o += '\\' + s.charAt(i); else if (c > 126) o += '\\' + ('000' + c.toString(8)).slice(-3); else o += s.charAt(i); } return '(' + o + ')'; };
const N = (x) => (Math.round(x * 100) / 100).toString();

// doc: { title, sub, blocks: [{h:'Heading'} | {p:'text'} | {l:'bullet'} | {k:'label', v:'value'}], foot, large, lines }
export function buildPdf(doc) {
  const base = doc.large ? 17 : 11.5, W = 595.28, H = 841.89, M = 56, mw = W - 2 * M; let bad = false; const blocks = [];
  const add = (text, f, z, o = {}) => { const e = enc(text); if (e === null) { bad = true; return; } const ind = o.indent || 0; blocks.push({ f, z, lines: wrap(e, f, z, mw - ind), indent: ind, before: o.before || 0, keep: !!o.keep, bullet: !!o.bullet }); };
  add(doc.title, 1, base * 1.55, { keep: true });
  if (doc.sub) add(doc.sub, 0, base * 0.92, { before: base * 0.4 });
  blocks.push({ rule: 1, before: base * 0.7 });
  doc.blocks.forEach((b) => {
    if (b.h) add(b.h, 1, base * 1.16, { before: base * 1.1, keep: true });
    else if (b.l) add(b.l, 0, base, { before: base * 0.32, indent: base * 1.2, bullet: true });
    else if (b.k) add(b.k + ': ' + b.v, 0, base, { before: base * 0.32 });
    else if (b.p) add(b.p, 0, base, { before: base * 0.42 });
  });
  if (doc.foot) add(doc.foot, 0, base * 0.82, { before: base * 1.4 });
  if (doc.lines) { add(doc.linesTitle || 'Notes', 1, base * 1.16, { before: base * 1.1, keep: true }); blocks.push({ rules: doc.lines, z: base, before: base * 0.3 }); }
  if (bad) return null;
  const pages = [[]]; let y = H - M; const bot = M + 14;
  const page = () => { pages.push([]); y = H - M; };
  const put = (op) => pages[pages.length - 1].push(op);
  blocks.forEach((b, bi) => {
    if (b.rule) { y -= b.before; put('1.2 w ' + N(M) + ' ' + N(y) + ' m ' + N(W - M) + ' ' + N(y) + ' l S'); return; }
    if (b.rules) { for (let i = 0; i < b.rules; i++) { if (y - b.z * 2 < bot) page(); y -= b.z * 2; put('0.6 w ' + N(M) + ' ' + N(y) + ' m ' + N(W - M) + ' ' + N(y) + ' l S'); } return; }
    const lh = b.z * 1.38; let need = b.before + lh;
    if (b.keep) { const nx = blocks[bi + 1]; need = b.before + lh * b.lines.length + (nx && nx.lines ? nx.before + nx.z * 1.38 : 0); }
    if (y < H - M) { if (y - need < bot) page(); else y -= b.before; }
    b.lines.forEach((ln, li) => {
      if (y - lh < bot) page(); y -= lh; const by = y + lh - b.z;
      if (b.bullet && li === 0) put('BT /F1 ' + N(b.z) + ' Tf ' + N(M + b.indent - b.z * 0.9) + ' ' + N(by) + ' Td (\\225) Tj ET');
      if (ln !== '') put('BT /F' + (b.f + 1) + ' ' + N(b.z) + ' Tf ' + N(M + b.indent) + ' ' + N(by) + ' Td ' + str(ln) + ' Tj ET');
    });
  });
  const n = pages.length; let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const offs = [], kids = []; const d = new Date(), p2 = (v) => ('0' + v).slice(-2);
  const obj = (k, body) => { offs[k] = out.length; out += k + ' 0 obj\n' + body + '\nendobj\n'; };
  for (let i = 0; i < n; i++) kids.push(7 + 2 * i + ' 0 R');
  const ti = enc(doc.title) || 'Report';
  obj(1, '<< /Type /Catalog /Pages 2 0 R /Lang (en-GB) /ViewerPreferences << /DisplayDocTitle true >> >>');
  obj(2, '<< /Type /Pages /Count ' + n + ' /Kids [' + kids.join(' ') + '] >>');
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  obj(5, '<< /Title ' + str(ti) + ' /Creator (Taylor Tailored Health) /Producer (Taylor Tailored Health 11) /CreationDate (D:' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + ') >>');
  pages.forEach((ops, k) => {
    const ft = 'Page ' + (k + 1) + ' of ' + n; const left = enc(doc.runner || doc.title) || '';
    ops.push('BT /F1 9 Tf ' + N(M) + ' 34 Td ' + str(left.slice(0, 70)) + ' Tj ET', 'BT /F1 9 Tf ' + N(W - M - width(ft, 0, 9)) + ' 34 Td ' + str(ft) + ' Tj ET');
    const s = ops.join('\n'); obj(6 + 2 * k, '<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream');
    obj(7 + 2 * k, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (6 + 2 * k) + ' 0 R >>');
  });
  const xr = out.length, tot = 6 + 2 * n; out += 'xref\n0 ' + tot + '\n0000000000 65535 f \n';
  for (let i = 1; i < tot; i++) out += ('0000000000' + offs[i]).slice(-10) + ' 00000 n \n';
  out += 'trailer\n<< /Size ' + tot + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xr + '\n%%EOF\n';
  const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255; return u;
}
