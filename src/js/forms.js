// Form controls generated from the field definitions in schema.js.
// Aim: very little typing. Everything can be skipped. Values are written straight into the record object.
import { h, add, clear, icon, svg, nid, say } from './dom.js';
import { t, dateParts, monthShort, todayISO } from './i18n.js';
import { SYMPTOMS } from './_symptoms.gen.js';
import { photosControl } from './photoui.js';

const optPair = (o) => (Array.isArray(o) ? o : [o, o]);
const lab = (f, id, tag) => h(tag || 'label', Object.assign({ class: tag === 'legend' ? 'lab' : '' }, id && !tag ? { for: id } : {}), t(f.label), f.hint ? h('span', { class: 'hint' }, t(f.hint)) : null);

function chip(type, name, value, label, checked, onchange) {
  const inp = h('input', { type, name, value, checked, onchange });
  if (type === 'radio') inp.addEventListener('click', () => { if (inp.dataset.was === '1') { inp.checked = false; inp.dataset.was = '0'; onchange({ target: inp }); } else { document.getElementsByName(name).forEach((x) => { x.dataset.was = '0'; }); inp.dataset.was = '1'; } });
  if (checked) inp.dataset.was = '1';
  return h('label', { class: 'chip' }, inp, h('span', {}, label));
}

const CTL = {
  photos: photosControl,
  text(f, r, ch) {
    const id = nid('f'); let dl = null;
    const inp = h('input', { class: 'in', type: 'text', id, autocomplete: 'off', value: r[f.k] || '', oninput: () => { r[f.k] = inp.value.trim(); ch(); } });
    if (f.suggest) { const lid = nid('dl'); dl = h('datalist', { id: lid }, f.suggest.map((s) => h('option', { value: t(s) }))); inp.setAttribute('list', lid); }
    return h('div', { class: 'field' }, lab(f, id), inp, dl);
  },
  area(f, r, ch) {
    const id = nid('f');
    const ta = h('textarea', { class: 'in', id, rows: 3, oninput: () => { r[f.k] = ta.value.trim(); ch(); } }); ta.value = r[f.k] || '';
    return h('div', { class: 'field' }, lab(f, id), ta);
  },
  time(f, r, ch) {
    const id = nid('f'); const inp = h('input', { class: 'in mid', type: 'time', id, value: r[f.k] || '', oninput: () => { r[f.k] = inp.value; ch(); } });
    return h('div', { class: 'field' }, lab(f, id), inp);
  },
  select(f, r, ch) {
    const id = nid('f');
    const sel = h('select', { class: 'in', id, onchange: () => { r[f.k] = sel.value; ch(); } }, h('option', { value: '' }, t('Choose…')), f.opts.map((o) => { const [v, l] = optPair(o); return h('option', { value: v, selected: r[f.k] === v }, t(l)); }));
    return h('div', { class: 'field' }, lab(f, id), sel);
  },
  one(f, r, ch) {
    const name = nid('r');
    return h('fieldset', { class: 'field' }, lab(f, null, 'legend'), h('div', { class: 'chips' }, f.opts.map((o) => { const [v, l] = optPair(o); return chip('radio', name, v, t(l), r[f.k] === v, (e) => { r[f.k] = e.target.checked ? v : ''; ch(); }); })));
  },
  many(f, r, ch) {
    if (!Array.isArray(r[f.k])) r[f.k] = r[f.k] ? [String(r[f.k])] : [];
    const box = h('div', { class: 'chips' }); const name = nid('c');
    const draw = () => {
      clear(box);
      const all = f.opts.map((o) => optPair(o)[0]).concat(r[f.k].filter((v) => !f.opts.some((o) => optPair(o)[0] === v)));
      all.forEach((v) => box.append(chip('checkbox', name, v, t(v), r[f.k].includes(v), (e) => { const a = r[f.k], i = a.indexOf(v); if (e.target.checked && i < 0) a.push(v); if (!e.target.checked && i >= 0) a.splice(i, 1); ch(); })));
    };
    draw();
    let own = null;
    if (f.own) {
      const id = nid('o'); const inp = h('input', { class: 'in mid', type: 'text', id, autocomplete: 'off', 'aria-label': t('Add your own') + ': ' + t(f.label), placeholder: t('Add your own') });
      const go = () => { const v = inp.value.trim(); if (!v) return; if (!r[f.k].includes(v)) r[f.k].push(v); inp.value = ''; draw(); ch(); say(t('Added {x}', { x: v })); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      own = h('div', { class: 'inrow', style: { 'margin-block-start': '.6rem' } }, inp, h('button', { class: 'btn sec sm', type: 'button', onclick: go }, t('Add')));
    }
    return h('fieldset', { class: 'field' }, lab(Object.assign({}, f, { hint: f.hint || 'Choose as many as you like.' }), null, 'legend'), box, own);
  },
  scale(f, r, ch) {
    const name = nid('s'); const max = f.max || 10; const kids = [];
    for (let i = 0; i <= max; i++) kids.push(chip('radio', name, String(i), String(i), String(r[f.k]) === String(i) && r[f.k] !== '' && r[f.k] != null, (e) => { r[f.k] = e.target.checked ? i : ''; ch(); }));
    return h('fieldset', { class: 'field' }, lab(f, null, 'legend'), h('div', { class: 'scale' }, kids), f.ends ? h('div', { class: 'scale-ends', 'aria-hidden': 'true' }, h('span', {}, '0 = ' + t(f.ends[0])), h('span', {}, max + ' = ' + t(f.ends[1]))) : null,
      f.ends ? h('span', { class: 'sr' }, t('0 means {a}. {n} means {b}.', { a: t(f.ends[0]), n: max, b: t(f.ends[1]) })) : null);
  },
  words(f, r, ch) { // a short worded scale, stored as a number
    const name = nid('w'); const base = f.zero ? 0 : 1;
    return h('fieldset', { class: 'field' }, lab(f, null, 'legend'), h('div', { class: 'chips' }, f.words.map((w, i) => chip('radio', name, String(i + base), t(w), r[f.k] === i + base, (e) => { r[f.k] = e.target.checked ? i + base : null; ch(); }))));
  },
  toggle(f, r, ch) {
    if (r[f.k] == null && f.def != null) r[f.k] = f.def;
    const inp = h('input', { type: 'checkbox', role: 'switch', checked: !!r[f.k], onchange: () => { r[f.k] = inp.checked; ch(); } });
    return h('div', { class: 'field' }, h('label', { class: 'switch' }, inp, h('span', {}, t(f.label), f.hint ? h('span', { class: 'hint' }, t(f.hint)) : null)));
  },
  num(f, r, ch) {
    const id = nid('n');
    const inp = h('input', { class: 'in short num', type: 'text', inputmode: 'decimal', id, autocomplete: 'off', value: r[f.k] == null ? '' : r[f.k], oninput: () => { const v = parseFloat(inp.value.replace(',', '.')); r[f.k] = isNaN(v) ? null : v; ch(); } });
    let unit = null;
    if (f.units) { unit = h('select', { class: 'in short', 'aria-label': t('Unit'), onchange: () => { r.unit = unit.value; ch(); } }, f.units.map((u) => h('option', { value: u, selected: (r.unit || f.unit) === u }, u))); if (!r.unit) r.unit = f.unit; } else if (f.unit) unit = h('span', { class: 'muted' }, t(f.unit));
    return h('div', { class: 'field' }, lab(f, id), h('div', { class: 'inrow' }, inp, unit));
  },
  bp(f, r, ch) {
    const a = nid('n'), b = nid('n'); const mk = (id, k, l) => { const i = h('input', { class: 'in short num', type: 'text', inputmode: 'numeric', id, autocomplete: 'off', value: r[k] == null ? '' : r[k], oninput: () => { const v = parseInt(i.value, 10); r[k] = isNaN(v) ? null : v; ch(); } }); return h('div', {}, h('label', { for: id, class: 'small muted', style: { display: 'block', 'font-weight': '600' } }, t(l)), i); };
    return h('fieldset', { class: 'field' }, lab(f, null, 'legend'), h('div', { class: 'inrow' }, mk(a, 'v', 'Top number'), h('span', { 'aria-hidden': 'true', style: { 'font-size': '1.6rem', 'padding-block-start': '1.2rem' } }, '/'), mk(b, 'v2', 'Bottom number'), h('span', { class: 'muted', style: { 'padding-block-start': '1.2rem' } }, 'mmHg')));
  },
  dose(f, r, ch) {
    const UNITS = ['', 'mg', 'micrograms', 'g', 'ml', 'units', 'puffs', 'drops', 'tablets', 'capsules', 'patches', 'sachets'];
    const m = /^(.*?)\s*(mg|micrograms|g|ml|units|puffs|drops|tablets|capsules|patches|sachets)$/i.exec(r[f.k] || '');
    let amt = m ? m[1] : r[f.k] || '', un = m ? m[2].toLowerCase() : '';
    const id = nid('d'); const set = () => { r[f.k] = [inp.value.trim(), sel.value].filter(Boolean).join(' '); ch(); };
    const inp = h('input', { class: 'in short', type: 'text', id, autocomplete: 'off', inputmode: 'text', value: amt, oninput: set });
    const sel = h('select', { class: 'in mid', 'aria-label': t('Unit, as written on the label'), onchange: set }, UNITS.map((u) => h('option', { value: u, selected: u === un }, u || t('No unit'))));
    return h('div', { class: 'field' }, lab(f, id), h('div', { class: 'inrow' }, inp, sel));
  },
  date(f, r, ch) { return dateCtl(f, r, ch); },
  body(f, r, ch) { return bodyMap(f, r, ch); },
  symptom(f, r, ch) {
    const id = nid('f'), box = h('div', { class: 'chips', style: { 'margin-block-start': '.6rem' } }), st = h('span', { class: 'sr', role: 'status' });
    const inp = h('input', { class: 'in', type: 'text', id, autocomplete: 'off', value: r[f.k] || '', oninput: () => { r[f.k] = inp.value.trim(); ch(); draw(); } });
    const draw = () => {
      clear(box); const q = inp.value.trim().toLowerCase(); if (q.length < 2) { st.textContent = ''; return; }
      const hits = []; for (const s of SYMPTOMS) { const nm = s[0].toLowerCase(); if (nm === q) continue; const sc = nm.startsWith(q) ? 0 : nm.includes(q) ? 1 : (s[1] || '').includes(q) ? 2 : -1; if (sc >= 0) hits.push([sc, s[0]]); if (hits.length > 60) break; }
      hits.sort((a, b) => a[0] - b[0] || a[1].length - b[1].length).slice(0, 8).forEach((x) => box.append(h('button', { class: 'btn soft sm', type: 'button', onclick: () => { inp.value = x[1]; r[f.k] = x[1]; clear(box); ch(); inp.focus(); say(t('Chosen: {x}', { x: x[1] })); } }, x[1])));
      st.textContent = hits.length ? t('{n} suggestions below. You can also keep your own words.', { n: Math.min(8, hits.length) }) : '';
    };
    return h('div', { class: 'field' }, lab(f, id), inp, st, box);
  },
};

// dates that can be exact, a month, a year, or a rough guess
function dateCtl(f, r, ch) {
  const p = dateParts(r[f.k]) || null; const name = nid('dp');
  let mode = f.exact ? 'd' : p ? p.p : 'd', approx = !!(p && p.approx);
  const now = new Date(); const wrap = h('div', { class: 'stack-sm' });
  const set = (v) => { r[f.k] = v ? (approx && !f.exact ? '~' : '') + v : ''; ch(); };
  const cur = () => (r[f.k] || '').replace('~', '');
  function draw() {
    clear(wrap); const c = dateParts(cur());
    if (mode === 'd') {
      const id = nid('d'); const inp = h('input', { class: 'in mid', type: 'date', id, 'aria-label': t(f.label), value: c && c.p === 'd' ? cur() : '', oninput: () => set(inp.value) });
      wrap.append(inp);
      if (!f.past) wrap.append(h('div', { class: 'row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { inp.value = todayISO(); set(inp.value); } }, t('Today'))));
    } else if (mode === 'm' || mode === 'y') {
      const yid = nid('y'); const y = h('input', { class: 'in short num', type: 'text', inputmode: 'numeric', maxlength: 4, id: yid, autocomplete: 'off', placeholder: String(now.getFullYear()), value: c ? c.y : '' });
      let m = null;
      if (mode === 'm') { m = h('select', { class: 'in mid', 'aria-label': t('Month') }, h('option', { value: '' }, t('Month')), Array.from({ length: 12 }, (_, i) => h('option', { value: String(i + 1).padStart(2, '0'), selected: c && c.m === i + 1 }, monthShort(i + 1)))); }
      const upd = () => { const yy = /^\d{4}$/.test(y.value) ? y.value : ''; if (!yy) return set(''); set(mode === 'm' && m.value ? yy + '-' + m.value : yy); };
      y.addEventListener('input', upd); if (m) m.addEventListener('change', upd);
      wrap.append(h('div', { class: 'inrow' }, m, h('label', { class: 'sr', for: yid }, t('Year')), y));
    } else wrap.append(h('p', { class: 'muted' }, t('That is fine. You can leave this blank.')));
    if (!f.exact && mode !== '?') wrap.append(h('label', { class: 'switch small' }, h('input', { type: 'checkbox', checked: approx, onchange: (e) => { approx = e.target.checked; set(cur()); } }), h('span', {}, t('This is a rough guess'))));
  }
  draw();
  const seg = f.exact ? null : h('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('How exactly do you know the date?') }, [['d', 'Exact date'], ['m', 'Month and year'], ['y', 'Just the year'], ['?', 'Not sure']].map(([v, l]) => chip('radio', name, v, t(l), mode === v, () => { mode = v; if (v === '?') { r[f.k] = ''; ch(); } else { const c = dateParts(cur()); if (c) { set(v === 'y' ? String(c.y) : v === 'm' && c.m ? c.y + '-' + String(c.m).padStart(2, '0') : v === 'd' && c.d ? cur() : v === 'm' ? String(c.y) : ''); } } draw(); })));
  return h('fieldset', { class: 'field' }, lab(f, null, 'legend'), h('div', { class: 'stack-sm' }, seg, wrap));
}

// ---- body picture. The same shapes as the planner, with a plain list beside it that does the same job. ----
const BODY = {
  front: [['Head and face', 'ellipse', { cx: 100, cy: 30, rx: 22, ry: 26 }], ['Neck and throat', 'rect', { x: 89, y: 56, width: 22, height: 16, rx: 6 }], ['Shoulder', 'ellipse', { cx: 60, cy: 86, rx: 18, ry: 13 }, 'L'], ['Shoulder', 'ellipse', { cx: 140, cy: 86, rx: 18, ry: 13 }, 'R'], ['Chest and ribs', 'rect', { x: 72, y: 76, width: 56, height: 50, rx: 12 }], ['Tummy', 'rect', { x: 74, y: 128, width: 52, height: 44, rx: 12 }], ['Hips and groin', 'rect', { x: 70, y: 174, width: 60, height: 30, rx: 14 }], ['Upper arm', 'rect', { x: 40, y: 98, width: 16, height: 50, rx: 8 }, 'L'], ['Upper arm', 'rect', { x: 144, y: 98, width: 16, height: 50, rx: 8 }, 'R'], ['Elbow', 'ellipse', { cx: 48, cy: 156, rx: 10, ry: 8 }, 'L'], ['Elbow', 'ellipse', { cx: 152, cy: 156, rx: 10, ry: 8 }, 'R'], ['Forearm, wrist and hand', 'rect', { x: 34, y: 166, width: 16, height: 62, rx: 8 }, 'L'], ['Forearm, wrist and hand', 'rect', { x: 150, y: 166, width: 16, height: 62, rx: 8 }, 'R'], ['Thigh', 'rect', { x: 72, y: 208, width: 26, height: 70, rx: 12 }, 'L'], ['Thigh', 'rect', { x: 102, y: 208, width: 26, height: 70, rx: 12 }, 'R'], ['Knee', 'ellipse', { cx: 85, cy: 288, rx: 13, ry: 12 }, 'L'], ['Knee', 'ellipse', { cx: 115, cy: 288, rx: 13, ry: 12 }, 'R'], ['Lower leg', 'rect', { x: 74, y: 302, width: 22, height: 60, rx: 10 }, 'L'], ['Lower leg', 'rect', { x: 104, y: 302, width: 22, height: 60, rx: 10 }, 'R'], ['Ankle and foot', 'ellipse', { cx: 85, cy: 384, rx: 14, ry: 11 }, 'L'], ['Ankle and foot', 'ellipse', { cx: 115, cy: 384, rx: 14, ry: 11 }, 'R']],
  back: [['Back of head', 'ellipse', { cx: 100, cy: 30, rx: 22, ry: 26 }], ['Back of neck', 'rect', { x: 89, y: 56, width: 22, height: 16, rx: 6 }], ['Shoulder blade', 'ellipse', { cx: 60, cy: 86, rx: 18, ry: 13 }, 'L'], ['Shoulder blade', 'ellipse', { cx: 140, cy: 86, rx: 18, ry: 13 }, 'R'], ['Upper back', 'rect', { x: 72, y: 76, width: 56, height: 50, rx: 12 }], ['Lower back', 'rect', { x: 74, y: 128, width: 52, height: 44, rx: 12 }], ['Bottom and hips', 'rect', { x: 70, y: 174, width: 60, height: 30, rx: 14 }], ['Back of upper arm', 'rect', { x: 40, y: 98, width: 16, height: 50, rx: 8 }, 'L'], ['Back of upper arm', 'rect', { x: 144, y: 98, width: 16, height: 50, rx: 8 }, 'R'], ['Back of elbow', 'ellipse', { cx: 48, cy: 156, rx: 10, ry: 8 }, 'L'], ['Back of elbow', 'ellipse', { cx: 152, cy: 156, rx: 10, ry: 8 }, 'R'], ['Back of forearm and hand', 'rect', { x: 34, y: 166, width: 16, height: 62, rx: 8 }, 'L'], ['Back of forearm and hand', 'rect', { x: 150, y: 166, width: 16, height: 62, rx: 8 }, 'R'], ['Back of thigh', 'rect', { x: 72, y: 208, width: 26, height: 70, rx: 12 }, 'L'], ['Back of thigh', 'rect', { x: 102, y: 208, width: 26, height: 70, rx: 12 }, 'R'], ['Back of knee', 'ellipse', { cx: 85, cy: 288, rx: 13, ry: 12 }, 'L'], ['Back of knee', 'ellipse', { cx: 115, cy: 288, rx: 13, ry: 12 }, 'R'], ['Calf', 'rect', { x: 74, y: 302, width: 22, height: 60, rx: 10 }, 'L'], ['Calf', 'rect', { x: 104, y: 302, width: 22, height: 60, rx: 10 }, 'R'], ['Heel and foot', 'ellipse', { cx: 85, cy: 384, rx: 14, ry: 11 }, 'L'], ['Heel and foot', 'ellipse', { cx: 115, cy: 384, rx: 14, ry: 11 }, 'R']],
};
export function partName(p) {
  const n = p[0], s = p[3] === 'L' ? 'left' : p[3] === 'R' ? 'right' : '';
  if (!s) return n;
  if (n.indexOf('Back of ') === 0) return 'Back of ' + s + ' ' + n.slice(8);
  return s.charAt(0).toUpperCase() + s.slice(1) + ' ' + n.charAt(0).toLowerCase() + n.slice(1);
}
function bodyMap(f, r, ch) {
  if (!Array.isArray(r[f.k])) r[f.k] = [];
  let view = 'front'; const name = nid('bv');
  const fig = h('div', { class: 'fig stack-sm' }), listBox = h('div', { class: 'chips' }), sum = h('p', { class: 'small muted', role: 'status' });
  const toggle = (nm) => { const a = r[f.k], i = a.indexOf(nm); if (i < 0) a.push(nm); else a.splice(i, 1); ch(); draw(); say((i < 0 ? t('Added {x}', { x: t(nm) }) : t('Removed {x}', { x: t(nm) }))); };
  function draw() {
    clear(fig);
    fig.append(h('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('Which side of the body') }, [['front', 'Front'], ['back', 'Back']].map(([v, l]) => chip('radio', name, v, t(l), view === v, () => { view = v; draw(); }))));
    const s = svg('svg', { viewBox: '0 0 200 410', role: 'group', 'aria-label': t('Body picture, {v} view', { v: t(view) }) });
    BODY[view].forEach((p) => { const nm = partName(p); const on = r[f.k].includes(nm); const el = svg(p[1], Object.assign({ class: 'part', tabindex: 0, role: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-label': t(nm) }, p[2])); el.addEventListener('click', () => { toggle(nm); const again = fig.querySelector(`[aria-label="${CSS.escape(t(nm))}"]`); if (again && document.activeElement === document.body) again.focus(); }); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(nm); const again = fig.querySelector(`[aria-label="${CSS.escape(t(nm))}"]`); if (again) again.focus(); } }); s.append(el); });
    fig.append(s, h('p', { class: 'small muted' }, view === 'front' ? t('Shown like a mirror: your left is on the left.') : t('Seen from behind: your left is on the left.')));
    clear(listBox);
    BODY[view].forEach((p) => { const nm = partName(p); listBox.append(chip('checkbox', nid('bp'), nm, t(nm), r[f.k].includes(nm), () => toggle(nm))); });
    const extra = r[f.k].filter((nm) => !BODY[view].some((p) => partName(p) === nm));
    sum.textContent = r[f.k].length ? t('Chosen: {x}', { x: r[f.k].map((x) => t(x)).join(', ') }) : t('Nothing chosen yet.');
    if (extra.length && view) sum.textContent += '';
  }
  draw();
  return h('fieldset', { class: 'field' }, lab(f, null, 'legend'), h('div', { class: 'body' }, fig, h('div', { class: 'stack-sm' }, h('details', { class: 'more bodylist' }, h('summary', {}, t('Or tick from a list'), icon('chevron-down')), h('div', { class: 'in-more' }, listBox)), sum)));
}

export function control(f, r, ch) { return (CTL[f.type] || CTL.text)(f, r, ch || (() => {})); }
const visible = (f, r) => !f.when || f.when(r);
const filled = (v) => !(v == null || v === '' || (Array.isArray(v) && !v.length));

// All questions on one page: the essentials first, the rest behind "Add more detail".
export function formPage(fields, rec) {
  const main = h('div', { class: 'stack-lg' }), moreBox = h('div', { class: 'in-more stack-lg' });
  const redraw = () => { clear(main); clear(moreBox); fields.forEach((f) => { if (!visible(f, rec)) return; (f.more ? moreBox : main).append(control(f, rec, () => { if (fields.some((x) => x.when)) queue(); })); }); };
  let q = 0; const queue = () => { clearTimeout(q); q = setTimeout(() => { const openNow = det.open; const y = window.scrollY; const act = document.activeElement && document.activeElement.id; if (depsChanged()) { redraw(); det.open = openNow; window.scrollTo(0, y); if (act) { const el = document.getElementById(act); if (el) el.focus(); } } }, 0); };
  let depState = ''; const depsChanged = () => { const s = fields.map((f) => (visible(f, rec) ? 1 : 0)).join(''); const c = s !== depState; depState = s; return c; };
  depsChanged(); redraw();
  const hasMore = fields.some((f) => f.more);
  const det = h('details', { class: 'more', open: fields.some((f) => f.more && filled(rec[f.k]) && f.type !== 'toggle') }, h('summary', {}, t('Add more detail'), h('span', { class: 'muted small', style: { 'font-weight': '400' } }, t('optional')), icon('chevron-down')), moreBox);
  return h('div', { class: 'stack-lg' }, main, hasMore ? det : null);
}

// One question per screen, for simplified mode.
export function formWizard(fields, rec, onDone, onCancel, title) {
  let i = 0; const root = h('div', { class: 'wiz' });
  const list = () => fields.filter((f) => visible(f, rec));
  function draw(focus) {
    const fs = list(); if (i >= fs.length) i = fs.length - 1; const f = fs[i]; clear(root);
    const pct = Math.round(((i + 1) / fs.length) * 100);
    root.append(
      h('div', { class: 'prog' }, h('span', {}, t('Question {a} of {b}', { a: i + 1, b: fs.length })), h('i', { 'aria-hidden': 'true' }, h('b', { style: { 'inline-size': pct + '%' } }))),
      h('p', { class: 'muted' }, title),
      h('div', { class: 'grow' }, control(f, rec, () => {})),
      h('div', { class: 'row' },
        h('button', { class: 'btn sec lg', type: 'button', onclick: () => { if (i === 0) onCancel(); else { i--; draw(true); } } }, icon('arrow-left'), i === 0 ? t('Cancel') : t('Back')),
        h('button', { class: 'btn lg grow', type: 'button', onclick: () => { if (i === fs.length - 1) onDone(); else { i++; draw(true); } } }, i === fs.length - 1 ? t('Save') : t('Next'), i === fs.length - 1 ? icon('check') : icon('arrow-right'))),
      i < fs.length - 1 ? h('div', { class: 'row' }, h('button', { class: 'btn ghost', type: 'button', onclick: onDone }, t('Save now and finish'))) : null);
    if (focus) { const el = root.querySelector('legend, label'); if (el) { el.setAttribute('tabindex', '-1'); el.focus(); } say(t('Question {a} of {b}', { a: i + 1, b: fs.length })); window.scrollTo(0, 0); }
  }
  draw(false); return root;
}
export { filled, add };
