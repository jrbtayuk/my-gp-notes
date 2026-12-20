// Small DOM toolkit. No innerHTML with user data anywhere: text is always set as text nodes.
import { ICONS } from './_icons.gen.js';

const SVGNS = 'http://www.w3.org/2000/svg';
export const $ = (s, r) => (r || document).querySelector(s);
export const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v === false || v == null) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') for (const p in v) e.style.setProperty(p, v[p]);
    else if (k === 'data') for (const p in v) e.dataset[p] = v[p];
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'open' || k === 'required' || k === 'multiple') { if (v) e[k] = true; }
    else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids);
  return e;
}
export function add(e, kids) {
  for (const c of kids) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) add(e, c);
    else e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return e;
}
export function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }

export function icon(name, cls) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  s.setAttribute('class', 'ic' + (cls ? ' ' + cls : ''));
  s.innerHTML = ICONS[name] || ICONS.circle; // static, build-time markup only
  return s;
}
export function svg(tag, attrs, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v === false || v == null) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const p in v) e.style.setProperty(p, v[p]); // CSSOM, so no inline style attribute is needed
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
// the interlocking-hearts emblem used across Taylor Tailored Health
export function emblem() {
  const s = svg('svg', { viewBox: '0 0 120 100', class: 'mk', 'aria-hidden': 'true', focusable: 'false', fill: 'none', 'stroke-width': 9, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
  const id = 'mk' + (++uidN);
  s.append(
    svg('defs', {}, svg('clipPath', { id }, svg('rect', { x: 46, y: 50, width: 30, height: 34 }))),
    svg('path', { class: 'ht', d: 'M44 84C4 52 22 14 44 34C66 14 84 52 44 84Z' }),
    svg('path', { class: 'hg', d: 'M76 84C36 52 54 14 76 34C98 14 116 52 76 84Z' }),
    svg('path', { class: 'ht', 'clip-path': `url(#${id})`, d: 'M44 84C4 52 22 14 44 34C66 14 84 52 44 84Z' }));
  return s;
}

let uidN = 0;
export const nid = (p) => (p || 'i') + (++uidN);
export const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// polite announcements for screen readers
export function say(msg) {
  const live = $('#live'); if (!live) return;
  live.textContent = '';
  setTimeout(() => { live.textContent = msg; }, 60);
}

// toast with optional undo
let toastTimer = 0;
export function toast(msg, undo) {
  const box = $('#toasts'); if (!box) return;
  clear(box); clearTimeout(toastTimer);
  const el = h('div', { class: 'toast' }, h('span', {}, msg));
  if (undo) el.append(h('button', { class: 'btn sm', type: 'button', onclick: () => { clear(box); undo(); } }, 'Undo'));
  el.append(h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Dismiss message', onclick: () => clear(box) }, icon('x')));
  box.append(el); say(msg);
  toastTimer = setTimeout(() => clear(box), undo ? 12000 : 6000);
}

// modal dialog built on <dialog>: focus is trapped by the browser, Esc closes, focus returns to the opener
export function dialog(title, body, opts = {}) {
  const opener = document.activeElement;
  const d = h('dialog', { class: 'dlg', 'aria-labelledby': 'dlgt' });
  const close = () => { d.close(); };
  const foot = h('div', { class: 'dlg-f' });
  (opts.actions || []).forEach((a) => foot.append(h('button', { class: 'btn ' + (a.cls || ''), type: 'button', onclick: () => { if (a.run && a.run(close) === false) return; if (!a.keep) close(); } }, a.label)));
  if (!opts.actions || opts.close !== false) foot.append(h('button', { class: 'btn ' + (opts.actions ? 'sec' : ''), type: 'button', onclick: close }, opts.closeLabel || (opts.actions ? 'Cancel' : 'Done')));
  d.append(
    h('div', { class: 'dlg-h' }, h('h2', { id: 'dlgt', tabindex: '-1' }, title), h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Close', onclick: close }, icon('x'))),
    h('div', { class: 'dlg-b stack' }, body), foot);
  d.addEventListener('close', () => { d.remove(); if (opts.onClose) opts.onClose(); if (opener && opener.focus && document.contains(opener)) opener.focus(); });
  d.addEventListener('click', (e) => { if (e.target === d) close(); });
  document.body.append(d);
  d.showModal();
  $('#dlgt', d).focus();
  return { el: d, close };
}
export function confirmDlg(title, text, label, run, danger) {
  dialog(title, h('p', {}, text), { actions: [{ label, cls: danger ? 'danger solid' : '', run }] });
}

export function download(name, data, type) {
  try {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch (e) { return false; }
}
export async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); return true; } catch (e) {
    try { const ta = h('textarea', { class: 'sr' }); ta.value = txt; document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e2) { return false; }
  }
}
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
