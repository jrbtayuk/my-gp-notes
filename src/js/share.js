// Sharing a report, and showing it as a QR code. Everything here is started by the person.
// Nothing is uploaded by this app: the phone's own share sheet, or the app they pick, does the sending.
import qrcode from 'qrcode-generator';
import { h, svg, icon, dialog, toast, copyText } from './dom.js';
import { t } from './i18n.js';

// A code that holds words, not a link. `rem` is how wide to draw it.
export function qrSvg(text, label, rem, level) {
  try {
    qrcode.stringToBytes = (x) => Array.from(new TextEncoder().encode(x)); // UTF-8, so accents and other alphabets survive
    const q = qrcode(0, level || 'M'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + 2) + ' ' + (r + 2) + 'h1v1h-1z';
    const w = (rem || 9) + 'rem';
    return svg('svg', { viewBox: `0 0 ${n + 4} ${n + 4}`, role: 'img', 'aria-label': label || t('QR code holding the text of this card'), style: { 'inline-size': w, 'block-size': w, 'max-inline-size': '100%', background: '#fff' }, 'shape-rendering': 'crispEdges' }, svg('path', { d, fill: '#000' }));
  } catch (e) { return null; }
}
const bytes = (s) => new TextEncoder().encode(s).length;
export const QR_MAX = 1800; // above this the squares get too small for a phone camera to read from a screen

// The report as a code another phone can scan. It holds the words themselves, so nothing goes on the internet.
export function qrDialog(title, text) {
  const n = bytes(text);
  if (n > QR_MAX) return dialog(t('Too long for a QR code'), [h('p', {}, t('A code that a phone can read holds about 300 words. This report is longer than that.')), h('p', {}, t('Choose “30 seconds” or “One page” under “How much to include”, or untick some sections, then try again.'))]);
  const q = qrSvg(text, t('QR code holding the words of this report'), 22, 'L');
  if (!q) return toast(t('The code could not be made on this device.'));
  dialog(title, [h('div', { class: 'qrbox' }, q),
    h('p', {}, t('Ask the other person to point their phone camera at this code. The words of the report appear on their phone.')),
    h('p', { class: 'small muted' }, t('The code holds the words and nothing else. It does not link to a website and nothing is uploaded. Anyone who scans it can read them, and they may stay on that phone afterwards.'))]);
}

const LINK_MAX = 1800; // longer than this and message links stop working in some apps
// Share: the phone's own share sheet where there is one, and plain links to the usual apps everywhere.
export function shareDialog(o) { // o: { title, text, file: () => File | null }
  const canShare = typeof navigator.share === 'function'; const rows = [];
  const say = h('p', { class: 'small', role: 'status', style: { 'font-weight': '600' } });
  const body = (ic, label, hint, trail) => [h('span', { class: 'share-ic', 'aria-hidden': 'true' }, icon(ic)), h('span', { class: 'tx' }, h('span', { class: 'tt' }, label), hint ? h('span', { class: 'mt' }, hint) : null), icon(trail, 'chev')];
  const act = (ic, label, hint, run) => rows.push(h('li', {}, h('button', { class: 'item', type: 'button', onclick: run }, body(ic, label, hint, 'chevron-right'))));
  const sheet = (data) => navigator.share(data).then(() => { say.textContent = t('Passed to the app you chose.'); }).catch((e) => { if (e && e.name !== 'AbortError') say.textContent = t('Sharing did not work here. Try “Copy the words” instead.'); });
  if (canShare) {
    act('share-2', t('Share the words'), t('Opens your phone’s share menu: messages, WhatsApp, email and more'), () => sheet({ title: o.title, text: o.text }));
    let f = null; try { f = o.file ? o.file() : null; } catch (e) { f = null; }
    if (f && navigator.canShare && navigator.canShare({ files: [f] })) act('file-text', t('Share as a PDF file'), t('The same page as a file'), () => sheet({ title: o.title, files: [f] }));
  }
  act('copy', t('Copy the words'), t('Then paste them into any message'), () => copyText(o.text).then((ok) => { say.textContent = ok ? t('Copied. Paste it into a message.') : t('Copying did not work on this device.'); }));
  const short = o.text.length <= LINK_MAX; const enc = encodeURIComponent;
  const link = (ic, label, hint, href, newTab) => rows.push(h('li', {}, h('a', Object.assign({ class: 'item', href }, newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {}), body(ic, label, hint, newTab ? 'external-link' : 'chevron-right'))));
  if (short) {
    link('message-circle', t('WhatsApp'), t('Opens WhatsApp with the words ready to send'), 'https://wa.me/?text=' + enc(o.text), true);
    link('message-square', t('Text message'), t('Opens your messages app'), 'sms:?&body=' + enc(o.text));
    link('mail', t('Email'), t('Opens your email app'), 'mailto:?subject=' + enc(o.title) + '&body=' + enc(o.text));
  }
  dialog(t('Share this report'), [
    h('p', { class: 'note warn' }, icon('triangle-alert'), h('span', {}, t('Once you send it, a copy sits with the app you used and with whoever receives it. This app cannot take it back. Check who you are sending it to.'))),
    h('ul', { class: 'list share-list' }, rows),
    short ? null : h('p', { class: 'small muted' }, t('This report is too long for a ready-made WhatsApp, text or email link. Copy the words and paste them, or choose a shorter length.')),
    say], { closeLabel: t('Done') });
}
