// Shell (navigation, emergency strip, profile switcher), router and shared page helpers.
import { h, clear, icon, emblem, $, $$, say, toast, dialog, confirmDlg } from './dom.js';
import { t, region, regionId } from './i18n.js';
import * as st from './store.js';

export const NAV = [
  ['home', 'Home', 'house', 'reports'], ['prepare', 'Prepare for an appointment', 'clipboard-list', 'appts'], ['symptoms', 'Symptoms', 'heart-pulse', 'symptoms'],
  ['medicines', 'Medicines', 'pill', 'meds'], ['timeline', 'Timeline', 'history', 'timeline'], ['track', 'Tracking', 'chart-line', 'track'],
  ['documents', 'Documents', 'folder-open', 'docs'], ['passport', 'Health passport', 'id-card', 'passport'], ['reports', 'Reports', 'printer', 'reports'],
  null, ['people', 'People I support', 'hand-heart', 'people'], ['settings', 'Settings', 'settings', 'docs'], ['about', 'Help and about', 'circle-help', 'docs'],
];
// which top-level section each route belongs to, for the highlighted nav item
const SECTION = { '': 'home', home: 'home', welcome: 'home', prepare: 'prepare', appointments: 'prepare', questions: 'prepare', actions: 'prepare', symptoms: 'symptoms', medicines: 'medicines', allergies: 'medicines', timeline: 'timeline', conditions: 'timeline', tests: 'timeline', family: 'timeline', checks: 'timeline', track: 'track', documents: 'documents', costs: 'documents', passport: 'passport', card: 'passport', reports: 'reports', people: 'people', settings: 'settings', about: 'about', more: 'more' };

const routes = [];
export const route = (re, fn) => routes.push([re, fn]);
export const go = (path) => { if (location.hash === '#/' + path) render(); else location.hash = '#/' + path; };
export const here = () => location.hash.replace(/^#\/?/, '');
let leaveGuard = null;
export const setLeaveGuard = (fn) => { leaveGuard = fn; };

// a screen with unsaved typing on it tells the shell, so a change made in another tab does not wipe what is being typed
let busyCheck = null;
export const setBusy = (fn) => { busyCheck = fn; };
export function isBusy() {
  if (leaveGuard || (busyCheck && busyCheck())) return true;
  return !!document.querySelector('#app input[type=text], #app input[type=date], #app input[type=time], #app input[type=password], #app input[type=file], #app textarea, #app select, dialog[open]');
}
// ---- the lock screen: shown instead of every page while the notebook is sealed ----
function lockView() {
  const inp = h('input', { class: 'in', type: 'password', id: 'lk-pass', autocomplete: 'current-password', 'aria-describedby': 'lk-err' }), err = h('p', { class: 'err', id: 'lk-err', role: 'alert', hidden: true }, icon('triangle-alert'), h('span', {}));
  const go1 = async () => { if (!inp.value) { inp.focus(); return; } open.disabled = true; open.lastChild.textContent = t('Opening…'); const ok = await st.unlock(inp.value); if (ok) return; open.disabled = false; open.lastChild.textContent = t('Open my notes'); err.hidden = false; err.lastChild.textContent = t('That passphrase did not open your notes. Check capital letters and spaces, then try again.'); inp.select(); };
  const open = h('button', { class: 'btn', type: 'submit' }, icon('lock-open'), h('span', {}, t('Open my notes')));
  const form = h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); go1(); } }, h('div', { class: 'field' }, h('label', { for: 'lk-pass' }, t('Your passphrase')), inp), err, h('div', { class: 'row' }, open));
  mount(h('div', { class: 'lockscreen stack-lg' }, h('span', { class: 'lock-ic', 'aria-hidden': 'true' }, icon('lock')), h('h1', {}, t('Your notes are locked')),
    h('p', { class: 'lead' }, t('They are stored encrypted on this device. Type your passphrase to open them.')), form,
    h('details', { class: 'more' }, h('summary', {}, t('I have forgotten my passphrase'), icon('chevron-down')), h('div', { class: 'in-more stack' },
      h('p', {}, t('Nobody can recover it, including us: the passphrase never leaves this device and we do not have a copy. Without it the notes cannot be read.')),
      h('p', {}, t('If you saved a backup file, you can delete what is here and restore the backup.')),
      h('div', {}, h('button', { class: 'btn danger', type: 'button', onclick: () => confirmDlg(t('Delete everything?'), t('All notes and photos for all people will be removed from this device, including the locked ones. This cannot be undone.'), t('Delete everything'), () => { st.wipeAll(); toast(t('Everything has been deleted from this device.')); refreshChrome(); go('home'); render(); }, true) }, icon('trash-2'), t('Delete everything on this device')))))), t('Locked'));
  setTimeout(() => inp.focus(), 50);
}
export function render() {
  const path = here();
  if (st.isLocked()) { if (leaveGuard) leaveGuard = null; busyCheck = null; try { drawChrome('home'); lockView(); } catch (e) { cannotShow(); } return; }
  if (leaveGuard) { const g = leaveGuard; leaveGuard = null; g(path); }
  busyCheck = null;
  const seg = path.split('/');
  for (const [re, fn] of routes) {
    const m = re.exec(path); if (!m) continue;
    try { drawChrome(SECTION[seg[0]] || 'home'); fn(...m.slice(1)); } catch (e) { cannotShow(); }
    return;
  }
  // an address that matches no screen (a mistyped or out-of-date link): say so, then show Home
  if (path && path !== 'home') toast(t('That page was not found, so this is Home.'));
  go('home');
}
// Nothing about the error is logged or sent anywhere: the details could contain what the person typed.
function cannotShow() {
  try {
    mount(h('div', { class: 'stack-lg' }, h('h1', {}, t('This screen could not be shown')),
      h('p', { class: 'lead' }, t('Something saved for this screen could not be read. Your other notes are not affected, and nothing has been deleted.')),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/home' }, icon('house'), t('Go to the home screen')), h('a', { class: 'btn sec', href: '#/settings/privacy' }, icon('download'), t('Make a backup file')))), t('Problem'));
  } catch (e) { /* the shell itself is unusable: leave the static page in place */ }
}

// What to tell the person after a save. It never says "saved" when nothing was.
export const NOT_SAVED = 'That could not be saved, because these notes have changed since this screen was opened. Please go back and try again.';
export function savedNote(okText) {
  if (st.isDemo()) return t('Not saved: this is the example.');
  if (!st.canStore() || st.saveFailed()) return t('This could not be saved on this device. Storage may be full or blocked.');
  return okText || t('Saved on this device only.');
}

let booted = false, notesHidden = false, shownTitle = 'Taylor Tailored Health';
export function mount(node, title, opts = {}) {
  const app = $('#app'); clear(app);
  const w = h('div', { class: 'wrap view' + (opts.wide ? ' wide' : '') }, node);
  app.append(w);
  const tab = opts.tab || title; // opts.tab: a neutral name for screens whose heading is something the person typed
  shownTitle = (tab ? tab + ' | ' : '') + 'Taylor Tailored Health';
  document.title = notesHidden ? 'Notes' : shownTitle;
  const hd = $('h1', app);
  if (hd) { hd.setAttribute('tabindex', '-1'); if (booted) hd.focus({ preventScroll: true }); }
  if (booted) { window.scrollTo(0, 0); if (title) say(title); }
  booted = true;
}

export function pageHead(title, o = {}) {
  return h('header', { class: 'phead' },
    h('div', { class: 't' },
      o.back ? h('a', { class: 'back', href: '#/' + o.back[0] }, icon('arrow-left'), t(o.back[1])) : null,
      h('h1', {}, title), o.lead ? h('p', { class: 'lead' }, o.lead) : null),
    o.action || null);
}
export const linkBtn = (href, label, cls, ic) => h('a', { class: 'btn ' + (cls || ''), href: '#/' + href }, ic ? icon(ic) : null, label);
export const btn = (label, onclick, cls, ic) => h('button', { class: 'btn ' + (cls || ''), type: 'button', onclick }, ic ? icon(ic) : null, label);
export function emptyState(hue, ic, text, action) { return h('div', { class: 'empty hue-' + hue }, h('span', { class: 'tile-ic' }, icon(ic)), h('p', {}, text), action || null); }
export function sectHead(title, href, linkText) { return h('div', { class: 'sect' }, h('h2', {}, title), href ? h('a', { href: '#/' + href }, linkText) : null); }
export function item(o) { // one row in a list
  const inner = [o.lead || null, h('span', { class: 'tx' }, h('span', { class: 'tt' }, o.title, o.badge ? [' ', o.badge] : null), o.meta ? h('span', { class: 'mt' }, o.meta) : null), o.trail || (o.href || o.onclick ? icon('chevron-right', 'chev') : null)];
  const el = o.href ? h('a', { class: 'item', href: '#/' + o.href }, inner) : o.onclick ? h('button', { class: 'item', type: 'button', onclick: o.onclick }, inner) : h('div', { class: 'item' }, inner);
  return h('li', { class: o.hue ? 'hue-' + o.hue : '' }, el);
}

// ---------- chrome ----------
let chromeFor = '';
export function drawChrome(section) {
  const key = [section, st.state().active, st.isDemo(), st.profiles().length, regionId(), st.profile().name, st.saveFailed(), st.loadFailed(), st.isLocked(), st.hasKey(), document.documentElement.dataset.easy].join('|');
  document.documentElement.dataset.locked = st.isLocked() ? '1' : '0';
  if (key === chromeFor) return; chromeFor = key;
  const prof = st.profile(), name = st.displayName(prof), r = region();
  // emergency strip
  const strip = $('#strip'); clear(strip);
  strip.append(h('span', {}, t('Emergency? Call {em}') + (r.s ? ' (' + r.s + ')' : '')), h('span', { class: 'u' }, t('Urgent help')));
  // banners
  const banners = $('#banners'); clear(banners);
  if (st.isDemo()) banners.append(h('div', { class: 'forwho demo', role: 'status' }, icon('info'), h('span', {}, t('Example with a made-up person. Nothing you add here is saved.')), btn(t('Leave example'), () => { st.leaveDemo(); go('home'); }, 'sm sec')));
  else if (!st.canStore()) banners.append(h('div', { class: 'forwho demo', role: 'alert' }, icon('triangle-alert'), h('span', {}, t('This browser is not letting this page save. Your notes will be lost when you close it. Private browsing can cause this.'))));
  else if (st.loadFailed()) banners.append(h('div', { class: 'forwho demo', role: 'alert' }, icon('triangle-alert'), h('span', {}, t('The notes saved on this device could not be read, so this notebook is empty. A copy of them has been kept. If you have a backup file, you can restore it.')), linkBtn('settings/privacy', t('Restore a backup'), 'sm sec')));
  else if (st.saveFailed()) banners.append(h('div', { class: 'forwho demo', role: 'alert' }, icon('triangle-alert'), h('span', {}, t('Your last change could not be saved on this device. Storage may be full. Make a backup file from Settings.'))));
  if (prof.id !== 'me') banners.append(h('div', { class: 'forwho', role: 'status' }, avatar(prof), h('span', {}, t('You are in the notes for {name}', { name })), btn(t('Back to my own'), () => { st.setActive('me'); toast(t('You are now in your own notes.')); render(); }, 'sm sec')));
  // top bar (phones and tablets)
  const bar = $('#bar'); clear(bar);
  bar.append(h('a', { class: 'brand', href: '#/home', 'aria-label': 'Taylor Tailored Health, ' + t('home') }, emblem(), h('span', {}, 'Health', h('small', {}, 'Taylor Tailored'))), h('span', { class: 'sp' }),
    whoBtn(prof, name), h('button', { class: 'ibtn', type: 'button', 'aria-label': t('Hide my notes from view'), onclick: hideScreen }, icon('eye-off')));
  // sidebar (desktop)
  const side = $('#side'); clear(side);
  const ul = h('ul', { class: 'nav' });
  NAV.forEach((n) => { if (!n) return ul.append(h('li', { class: 'sep', 'aria-hidden': 'true' })); const a = h('a', { href: '#/' + n[0], style: { '--tabc': `var(--h-${n[3]}-s)` } }, icon(n[2]), t(n[1])); if (n[0] === section) a.setAttribute('aria-current', 'page'); ul.append(h('li', {}, a)); });
  side.append(h('a', { class: 'brand', href: '#/home' }, emblem(), h('span', {}, 'Taylor Tailored', h('br'), 'Health')), whoBtn(prof, name, true), h('nav', { 'aria-label': t('Sections') }, ul),
    h('div', { class: 'foot' }, h('button', { class: 'btn sm full', type: 'button', onclick: hideScreen, style: { background: 'transparent', color: 'inherit', 'border-color': '#44687A', 'margin-block-end': '.8rem' } }, icon('eye-off'), t('Hide my notes')),
      h('div', { class: 'lock' }, icon('lock'), h('span', {}, t('Kept in this browser on this device. No account. Not sent to us or to anyone else.')))));
  // bottom tabs (phones and tablets)
  const tabs = $('#tabs'); clear(tabs);
  [['home', 'Home', 'house'], ['prepare', 'Prepare', 'clipboard-list'], ['+', 'Add', 'plus'], ['timeline', 'Timeline', 'history'], ['more', 'More', 'menu']].forEach((x) => {
    if (x[0] === '+') return tabs.append(h('button', { class: 'tab add', type: 'button', onclick: addSheet }, h('span', { class: 'pill' }, icon(x[2])), t(x[1])));
    const on = x[0] === section || (x[0] === 'more' && !['home', 'prepare', 'timeline'].includes(section));
    const a = h('a', { class: 'tab', href: '#/' + x[0] }, h('span', { class: 'pill' }, icon(x[2])), t(x[1])); if (on) a.setAttribute('aria-current', 'page'); tabs.append(a);
  });
}
export const refreshChrome = () => { chromeFor = ''; drawChrome(SECTION[here().split('/')[0]] || 'home'); };
export function avatar(p) { const n = st.displayName(p).trim(); return h('span', { class: 'av c' + (p.color || 0), 'aria-hidden': 'true' }, (n[0] || '?').toUpperCase()); }
function whoBtn(prof, name, wide) {
  // the visible words are the accessible name; a hidden suffix says what the button does
  return h('button', { class: 'who', type: 'button', onclick: whoDialog }, avatar(prof),
    wide ? h('span', { class: 'grow', style: { 'text-align': 'start' } }, h('small', {}, t('Notes for'), ' '), h('span', { class: 'n', style: { display: 'block' } }, name)) : h('span', { class: 'n' }, h('span', { class: 'sr' }, t('Notes for'), ' '), name),
    h('span', { class: 'sr' }, ', ' + t('change person')), icon('chevrons-up-down'));
}
function whoDialog() {
  const ul = h('ul', { class: 'list' }); let dlg;
  st.profiles().forEach((p) => ul.append(item({ lead: avatar(p), title: st.displayName(p), meta: p.id === 'me' ? t('My own notes') : t(p.rel || 'Someone I support'), badge: p.id === st.state().active ? h('span', { class: 'badge hi' }, t('Open now')) : null, onclick: () => { st.setActive(p.id); dlg.close(); toast(t('You are now in the notes for {name}', { name: st.displayName(p) })); go('home'); } })));
  dlg = dialog(t('Whose notes?'), [h('p', { class: 'muted' }, t('Each person has separate notes, so nothing gets mixed up.')), ul], { actions: [{ label: t('Add or manage people'), cls: 'sec', run: () => { go('people'); } }], closeLabel: t('Close') });
}
export function addSheet() {
  const acts = [['symptoms/new', 'Symptom', 'Something you have noticed', 'heart-pulse', 'symptoms'], ['track', 'Reading', 'Pain, sleep, blood pressure and more', 'chart-line', 'track'], ['medicines/new', 'Medicine', 'Something you take', 'pill', 'meds'], ['appointments/new', 'Appointment', 'A visit, call or video call', 'calendar-days', 'appts'], ['questions/new', 'Question', 'Something to ask', 'message-circle-question', 'appts'], ['timeline/new', 'Timeline event', 'A diagnosis, test or operation', 'history', 'timeline'], ['documents/new', 'Document', 'A letter or a result', 'folder-open', 'docs'], ['allergies/new', 'Allergy or reaction', 'Something you react to', 'shield-alert', 'passport']];
  let dlg; const ul = h('ul', { class: 'sheet-acts' });
  acts.forEach((a) => ul.append(h('li', { class: 'hue-' + a[4] }, h('button', { class: 'item', type: 'button', onclick: () => { dlg.close(); go(a[0]); } }, h('span', { class: 'tile-ic' }, icon(a[3])), h('span', { class: 'tx' }, h('span', { class: 'tt' }, t(a[1])), h('span', { class: 'mt' }, t(a[2])))))));
  dlg = dialog(t('What would you like to add?'), ul, { closeLabel: t('Cancel') });
}

export function urgentDialog() {
  const r = region(), uk = st.state().settings.region === 'uk'; const b = [];
  b.push(h('p', { style: { 'font-size': '1.2rem', 'font-weight': '700' } }, t('In an emergency, call {em} now. Do not wait to finish your notes.')));
  b.push(h('p', {}, t('Call {em} if someone is seriously ill or injured, or their life is at risk. Examples: chest pain, signs of a stroke, severe difficulty breathing, severe bleeding, or loss of consciousness.')));
  if (r.tel) b.push(h('a', { class: 'btn danger solid full lg', href: 'tel:' + r.tel }, icon('phone'), t('Call {n}', { n: r.tel })));
  if (uk) {
    b.push(h('h3', {}, 'Need urgent help that is not an emergency?'), h('p', {}, 'England, Scotland and Wales: call 111 or visit 111.nhs.uk (England), nhs24.scot (Scotland) or 111.wales.nhs.uk (Wales).'), h('p', {}, 'Northern Ireland: contact your GP, or your GP out-of-hours service, or visit your nearest urgent care centre.'),
      h('a', { class: 'btn sec full', href: 'tel:111' }, icon('phone'), 'Call 111 (England, Scotland, Wales)'),
      h('p', {}, 'Feeling in crisis or thinking of harming yourself? Samaritans are free to call, any time, on ', h('a', { href: 'tel:116123' }, '116 123'), '.'),
      h('p', { class: 'muted small' }, 'Contact details are for the UK. Please check nhs.uk for the latest information.'));
  } else {
    b.push(h('p', {}, t('You chose {place} as your region. Emergency numbers differ between countries, so please check this is right for where you are now.', { place: r.n })),
      h('p', {}, t('Feeling in crisis or thinking of harming yourself? findahelpline.com lists free helplines around the world.'), ' ', h('a', { href: 'https://findahelpline.com/', target: '_blank', rel: 'noopener noreferrer' }, 'findahelpline.com')));
  }
  b.push(h('p', { class: 'muted small' }, t('This tool cannot assess how urgent your symptoms are and does not contact anyone for you. No one monitors what you enter.')));
  dialog(t('Urgent help'), b, { actions: [{ label: t('Change my region'), cls: 'sec', run: () => { go('settings/region'); } }], closeLabel: t('Close') });
}

export function hideScreen() {
  notesHidden = true; document.title = 'Notes';
  const b = h('button', { class: 'btn lg', type: 'button' }, icon('eye'), t('Show my notes'));
  const d = h('div', { class: 'hide-screen', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Notes hidden') }, h('div', {}, h('h2', {}, t('Your notes are hidden')), h('p', { style: { 'margin-block-end': '1.5rem', color: '#B4C6CC' } }, t('They are still saved on this device.')), b));
  const shell = $('#shell'), strip = $('#strip'); shell.inert = true; strip.inert = true;
  b.onclick = () => { d.remove(); shell.inert = false; strip.inert = false; notesHidden = false; document.title = shownTitle; };
  document.body.append(d); b.focus();
}
export { $$ };
