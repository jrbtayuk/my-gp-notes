// Health passport, emergency card, people (carer mode), settings, privacy dashboard and about.
import { qrSvg } from './share.js';
import * as ph from './photos.js';
import { passportPhoto, loadAll, figure } from './photoui.js';
import { h, clear, icon, svg, emblem, toast, download, dialog, confirmDlg, nid, say, debounce } from './dom.js';
import { t, fmtDate, todayISO, REGIONS, region } from './i18n.js';
import * as st from './store.js';
import { C, COMMS, ACCESS, RELS } from './schema.js';
import { control } from './forms.js';
import { route, go, mount, pageHead, linkBtn, btn, sectHead, item, avatar, refreshChrome, render, savedNote, NOT_SAVED } from './ui.js';
import { subLink, cantNote } from './views.js';
import { VERSION } from './_version.gen.js';

// ---------- passport ----------
// A part of a long screen that stays folded until it is wanted. It opens by itself when something in it is filled in.
function fold(title, ...kids) {
  const box = h('div', { class: 'in-more stack-lg' }, kids);
  const used = Array.from(box.querySelectorAll('input,textarea,select')).some((e) => (e.type === 'checkbox' || e.type === 'radio') ? e.checked : !!e.value);
  return h('details', { class: 'more fold', open: used }, h('summary', {}, h('span', { class: 'fold-t' }, title), h('span', { class: 'muted small', style: { 'font-weight': '400' } }, t('optional')), icon('chevron-down')), box);
}
function passport() {
  const cx = st.ctx(); const p = st.cur().passport; const status = h('span', { class: 'small muted', role: 'status' });
  // the save goes to the person this screen was opened for, or nowhere
  const saved = debounce(() => { status.textContent = st.setPassport(p, cx) === false && !st.sameCtx(cx) ? t(NOT_SAVED) : savedNote(); }, 500); const ch = () => { status.textContent = ''; saved(); };
  if (!Array.isArray(p.contacts)) p.contacts = []; while (p.contacts.length < 1) p.contacts.push({ name: '', rel: '', phone: '' });
  const F = (k, label, type, x) => control(Object.assign({ k, label, type }, x || {}), p, ch);
  const contacts = h('div', { class: 'stack' });
  const drawContacts = () => { clear(contacts); p.contacts.forEach((c, i) => { contacts.append(h('div', { class: 'card flat stack-sm' }, h('p', { style: { 'font-weight': '700' } }, t('Contact {n}', { n: i + 1 })), control({ k: 'name', label: 'Name', type: 'text' }, c, ch), control({ k: 'rel', label: 'Who they are to you', type: 'text', suggest: ['Partner', 'Daughter', 'Son', 'Parent', 'Friend', 'Neighbour', 'Carer'] }, c, ch), control({ k: 'phone', label: 'Phone number', type: 'text' }, c, ch), p.contacts.length > 1 ? h('div', {}, btn(t('Remove this contact'), () => { p.contacts.splice(i, 1); ch(); drawContacts(); }, 'ghost sm', 'trash-2')) : null)); }); if (p.contacts.length < 3) contacts.append(h('div', {}, btn(t('Add another contact'), () => { p.contacts.push({ name: '', rel: '', phone: '' }); drawContacts(); }, 'ghost sm', 'plus'))); };
  drawContacts();
  const node = h('div', { class: 'stack-lg' }, pageHead(t('Health passport'), { lead: t('Who you are and what a new clinician most needs to know. Useful when you travel, change {gp} or go somewhere unfamiliar.'), action: linkBtn('card', t('Emergency card'), '', 'siren') }),
    h('p', { class: 'note small' }, t('Everything here is optional. Add only what you are happy to show. On a shared device, anyone who opens this page can read it.')),
    h('section', { class: 'stack-lg' }, h('h2', {}, t('About you')), passportPhoto(p, cx, () => {}), F('name', 'Your name', 'text', { hint: 'The name you like to be called is fine.' }), F('dob', 'Date of birth', 'date', { exact: 1, past: 1 })),
    h('section', { class: 'stack' }, h('h2', {}, t('Emergency contacts')), contacts),
    h('section', { class: 'stack-lg' }, h('h2', {}, t('Allergies, conditions and medicines')), h('p', { class: 'muted' }, t('These come from your lists, so you only write them once.')), h('ul', { class: 'list' }, [subLink('allergies'), subLink('conditions'), subLink('meds')].map((u) => u.firstChild)),
      F('noAllergies', 'I have no allergies that I know of', 'toggle'), p.allergyNote || p.conditionNote || p.medNote ? h('div', { class: 'stack-lg' }, h('p', { class: 'muted small' }, t('Notes carried over from the earlier version:')), p.allergyNote ? F('allergyNote', 'Allergies (earlier note)', 'area') : null, p.conditionNote ? F('conditionNote', 'Conditions (earlier note)', 'area') : null, p.medNote ? F('medNote', 'Medicines (earlier note)', 'area') : null) : null),
    fold(t('How to communicate with me'), F('comms', 'What helps when someone talks with you?', 'many', { opts: COMMS, own: 1 }), F('access', 'Is there anything a clinic should know to make a visit easier?', 'many', { opts: ACCESS, own: 1 }), F('languages', 'Languages you speak', 'text'), F('interpreter', 'I need an interpreter', 'toggle')),
    fold(t('Other things to know'), F('devices', 'Implants or medical devices', 'text', { hint: 'For example a pacemaker, a joint replacement or an insulin pump.' }), F('prefs', 'What matters to you about your care?', 'area', { hint: 'For example “I want to stay at home if I can” or “please include my daughter in decisions”.' }), F('gp', 'Your {gp} practice', 'text'), F('pharmacy', 'Your usual pharmacy', 'text'), F('blood', 'Blood group, if you know it', 'text'), F('notes', 'Anything else a clinician should know', 'area')),
    h('div', { class: 'row' }, linkBtn('card', t('Show my emergency card'), '', 'siren'), linkBtn('reports/passport', t('See it as a report'), 'sec', 'printer'), status));
  mount(node, t('Health passport'));
}

// ---------- emergency card ----------
function cardText(inc) {
  const d = st.cur(), p = d.passport, prof = st.profile(), out = [];
  const name = p.name || prof.name; if (name) out.push([t('Name'), name]);
  if (inc.dob && p.dob) out.push([t('Born'), fmtDate(p.dob)]);
  if (inc.allergies) { const a = d.allergies.map((x) => x.what + (x.reaction ? ' (' + x.reaction + ')' : '')); if (p.allergyNote) a.push(p.allergyNote); if (a.length) out.push([t('Allergies'), a.join('; ')]); else if (p.noAllergies) out.push([t('Allergies'), t('None known')]); }
  if (inc.conditions) { const a = d.conditions.filter((c) => c.status !== 'In the past').map((c) => c.name); if (p.conditionNote) a.push(p.conditionNote); if (a.length) out.push([t('Conditions'), a.join('; ')]); }
  if (inc.meds) { const a = d.meds.filter((m) => m.status !== 'I have stopped taking it').map((m) => [m.name, m.dose].filter(Boolean).join(' ')); if (p.medNote) a.push(p.medNote); if (a.length) out.push([t('Medicines'), a.join('; ')]); }
  if (inc.devices && p.devices) out.push([t('Devices'), p.devices]);
  if (inc.comms) { const a = [].concat(p.comms || [], p.access || []); if (p.interpreter) a.push(t('Interpreter needed') + (p.languages ? ' (' + p.languages + ')' : '')); if (a.length) out.push([t('Please note'), a.join('; ')]); }
  if (inc.contacts) { const a = (p.contacts || []).filter((c) => c.name || c.phone).map((c) => [c.name, c.rel ? '(' + c.rel + ')' : '', c.phone].filter(Boolean).join(' ')); if (a.length) out.push([t('In an emergency contact'), a.join('; ')]); }
  return out;
}
function card() {
  const p = st.cur().passport; const inc = Object.assign({ photo: true, dob: false, allergies: true, conditions: true, meds: true, devices: true, comms: true, contacts: true }, p.card || {}); let big = false, qr = false;
  const holder = h('div', { class: 'print-keep stack' });
  function draw() {
    clear(holder); const rows = cardText(inc);
    const inn = h('div', { class: 'p-in' }, h('div', { class: 'row', style: { gap: '.5rem', 'flex-wrap': 'nowrap', 'align-items': 'flex-start' } }, h('span', { class: 'p-title grow' }, t('Emergency information')), h('span', { class: 'em' }, st.isDemo() ? t('EXAMPLE') : '')));
    if (!rows.length) inn.append(h('p', { class: 'blank' }, t('Nothing to show yet. Fill in your health passport first.')));
    rows.forEach(([k, v]) => inn.append(h('div', {}, h('strong', {}, k + ': '), v)));
    inn.append(h('div', { class: 'src', style: { 'margin-block-start': 'auto', 'font-size': '.7rem', color: '#465860' } }, t('Written by the person. Not checked by a clinician. {d}', { d: fmtDate(todayISO()) })));
    const c = h('article', { class: 'paper ' + (big ? 'lg' : 'card-id'), 'aria-label': t('Emergency card') }, inn);
    holder.append(c);
    if (inc.photo !== false && p.photo) loadAll([{ id: p.photo }]).then((x) => { if (x[0] && inn.isConnected) inn.firstChild.append(h('img', { class: 'card-face', src: x[0].src, alt: t('Photo of the person this card belongs to') })); });
    if (qr && rows.length) { const text = rows.map(([k, v]) => k + ': ' + v).join('\n'); const q = qrSvg(text); holder.append(q ? h('div', { class: 'row', style: { 'align-items': 'flex-start' } }, q, h('p', { class: 'small muted grow', style: { 'max-inline-size': '22rem' } }, t('This code holds the words on the card and nothing else. It does not link to a website. Anyone who scans it can read them, so treat it like the card.'))) : h('p', { class: 'err' }, t('There is too much text to fit in a code. Untick something and try again.'))); }
  }
  const sw = (k, label) => { const i = h('input', { type: 'checkbox', role: 'switch', checked: !!inc[k], onchange: () => { inc[k] = i.checked; if (!st.isDemo()) st.setPassport({ card: inc }); draw(); } }); return h('label', { class: 'switch' }, i, h('span', {}, t(label))); };
  const bigSw = h('input', { type: 'checkbox', role: 'switch', onchange: () => { big = bigSw.checked; draw(); } }), qrSw = h('input', { type: 'checkbox', role: 'switch', onchange: () => { qr = qrSw.checked; draw(); } });
  draw();
  const doPrint = () => { document.body.classList.add('printing-sheet'); const done = () => { document.body.classList.remove('printing-sheet'); window.removeEventListener('afterprint', done); }; window.addEventListener('afterprint', done); window.print(); setTimeout(done, 60000); };
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Emergency card'), { lead: t('The few things that matter most if you cannot speak for yourself. Print it for your wallet, or keep this page handy.'), back: ['passport', 'Health passport'] }),
    h('div', { class: 'home' }, h('div', { class: 'stack' }, holder, h('div', { class: 'row noprint' }, btn(t('Print'), doPrint, '', 'printer'), linkBtn('passport', t('Change my details'), 'sec', 'pencil'))),
      h('aside', { class: 'aside noprint' }, h('div', { class: 'card stack-sm' }, h('h2', { style: { 'font-size': '1.15rem' } }, t('What to show')), sw('allergies', 'Allergies'), sw('conditions', 'Conditions'), sw('meds', 'Medicines'), sw('contacts', 'Emergency contacts'), sw('comms', 'Communication needs'), sw('devices', 'Implants and devices'), sw('dob', 'Date of birth'), p.photo ? sw('photo', 'My photo') : null, h('hr', { style: { border: 0, 'border-block-start': '1px solid var(--line)', 'inline-size': '100%' } }), h('label', { class: 'switch' }, bigSw, h('span', {}, t('Large print (full page)'))), h('label', { class: 'switch' }, qrSw, h('span', {}, t('Add a QR code'), h('span', { class: 'hint' }, t('Made on this device.')))))))), t('Emergency card'), { wide: true });
}

// ---------- people (carer mode) ----------
const AWARE = [['yes', 'Yes, they know'], ['child', 'They are a child in my care'], ['cannot', 'They cannot decide this at the moment'], ['notyet', 'Not yet']];
const AWARE_NOTE = { yes: 'Good. Show them what you record whenever they want to see it.', child: 'For a child, share what you record in a way that suits their age, and involve them in what is said about them.', cannot: 'Keep only what helps their care, act in their best interests, and follow any legal arrangement that applies, such as a power of attorney. This is general guidance, not legal advice.', notyet: 'Please tell them. People have a right to know what is written about their health, and notes are more accurate when they are shared.' };
function personForm(p, isNew) {
  const rec = Object.assign({ name: '', rel: '', color: 1, aware: '' }, p || {}); let dlg; const note = h('p', { class: 'note small', hidden: !rec.aware }, rec.aware ? t(AWARE_NOTE[rec.aware]) : '');
  const body = [control({ k: 'name', label: 'Their name or a nickname', type: 'text', hint: 'A first name is enough.' }, rec, () => {})];
  if (!p || p.id !== 'me') body.push(control({ k: 'rel', label: 'Who are they?', type: 'one', opts: RELS }, rec, () => {}), control({ k: 'aware', label: 'Do they know you keep these notes?', type: 'one', opts: AWARE }, rec, () => { note.hidden = !rec.aware; note.textContent = rec.aware ? t(AWARE_NOTE[rec.aware]) : ''; }), note);
  dlg = dialog(isNew ? t('Add someone you support') : t('Edit'), body, { actions: [{ label: t('Save'), run: () => { if (!rec.name && isNew) { toast(t('Please give a name or nickname so their notes can be told apart.')); return false; } if (isNew) { const id = st.addProfile({ name: rec.name, rel: rec.rel, aware: rec.aware }); st.setActive(id); toast(t('Added. You are now in the notes for {name}.', { name: rec.name })); go('home'); } else { st.updateProfile(p.id, { name: rec.name, rel: rec.rel, aware: rec.aware }); refreshChrome(); people(); toast(t('Saved.')); } } }] });
}
function people() {
  const ul = h('ul', { class: 'list' });
  st.profiles().forEach((p) => {
    const n = st.counts(p.id).total, cur = p.id === st.state().active;
    ul.append(h('li', {}, h('div', { class: 'item', style: { 'flex-wrap': 'wrap' } }, avatar(p), h('span', { class: 'tx', style: { 'flex-basis': '10rem' } }, h('span', { class: 'tt' }, st.displayName(p), cur ? [' ', h('span', { class: 'badge hi' }, t('Open now'))] : null), h('span', { class: 'mt' }, [p.id === 'me' ? t('My own notes') : t(p.rel || 'Someone I support'), n ? t('{n} things saved', { n }) : t('nothing saved yet')].join(', '))),
      h('span', { class: 'row', style: { gap: '.4rem' } }, cur ? null : btn(t('Open'), () => { st.setActive(p.id); toast(t('You are now in the notes for {name}', { name: st.displayName(p) })); go('home'); }, 'sm'), btn(t('Edit'), () => personForm(p, false), 'sm sec'),
        p.id === 'me' ? null : btn(t('Delete'), () => confirmDlg(t('Delete all notes for {name}?', { name: st.displayName(p) }), t('Everything saved for this person on this device will be removed, including their appointment notes. This cannot be undone.'), t('Delete their notes'), () => { st.removeProfile(p.id); refreshChrome(); people(); toast(t('Deleted.')); }, true), 'sm danger')))));
  });
  mount(h('div', { class: 'stack-lg' }, pageHead(t('People I support'), { lead: t('Keep separate notes for a child, a parent or someone you care for. Each person’s notes stay apart, and every screen shows whose notes you are in.'), action: btn(t('Add someone'), () => personForm(null, true), '', 'plus') }), ul,
    h('div', { class: 'note' }, h('p', { style: { 'font-weight': '700' } }, t('Keeping notes about someone else')), h('p', {}, t('Do it with their knowledge wherever they can understand and agree. Record what you see and what they tell you, and say which is which. Reports made here are marked as prepared by a carer.'))),
    h('p', { class: 'small muted' }, t('These notes are not shared with the other person’s devices or with anyone else. To pass them on, print or export a report, or make a backup file.'))), t('People I support'));
}

// ---------- settings ----------
function settings() {
  const s = st.state().settings; const ez = h('input', { type: 'checkbox', role: 'switch', checked: !!s.easy, onchange: () => { st.setSetting('easy', ez.checked ? 1 : 0); if (ez.checked) { st.setPref('big', 1); st.setPref('one', 1); } st.applyPrefs(); refreshChrome(); toast(ez.checked ? t('Simplified mode is on.') : t('Simplified mode is off.')); } });
  const ul = h('ul', { class: 'list' }, item({ hue: 'docs', lead: h('span', { class: 'tile-ic' }, icon('type')), title: t('Display and reading'), meta: t('Text size, colours, spacing, movement'), href: 'settings/display' }), item({ hue: 'track', lead: h('span', { class: 'tile-ic' }, icon('globe')), title: t('Region and wording'), meta: t('{place}: emergency number {em}', { place: region().n }), href: 'settings/region' }), item({ hue: 'passport', lead: h('span', { class: 'tile-ic' }, icon(st.hasKey() ? 'lock' : 'lock-open')), title: t('Passphrase lock'), meta: st.hasKey() ? t('On: notes and photos are stored encrypted') : t('Off: keep your notes and photos encrypted on this device'), href: 'settings/lock' }), item({ hue: 'passport', lead: h('span', { class: 'tile-ic' }, icon('shield-check')), title: t('Privacy and your data'), meta: t('See what is stored, back up, restore, delete'), href: 'settings/privacy' }), item({ hue: 'people', lead: h('span', { class: 'tile-ic' }, icon('hand-heart')), title: t('People I support'), meta: t('Separate notes for someone you care for'), href: 'people' }), item({ hue: 'reports', lead: h('span', { class: 'tile-ic' }, icon('circle-help')), title: t('Help and about'), meta: t('What this is, what it cannot do, who runs it'), href: 'about' }));
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Settings')), h('div', { class: 'card' }, h('label', { class: 'switch' }, ez, h('span', {}, t('Simplified mode'), h('span', { class: 'hint' }, t('Bigger buttons, one question at a time, and fewer choices on the home screen.'))))), ul), t('Settings'));
}
function display() {
  const P = st.P; const sizes = ['Standard', 'Large', 'Extra large', 'Very large'], themes = [['standard', 'Standard'], ['contrast', 'High contrast'], ['dark', 'Dark'], ['soft', 'Soft background'], ['auto', 'Follow my device']];
  const seg = (name, opts, get, set) => h('div', { class: 'chips' }, opts.map(([v, l]) => h('label', { class: 'chip' }, h('input', { type: 'radio', name, checked: get() === v, onchange: () => set(v) }), h('span', {}, t(l)))));
  const sw = (k, label, hint) => { const i = h('input', { type: 'checkbox', role: 'switch', checked: !!P[k], onchange: () => st.setPref(k, i.checked ? 1 : 0) }); return h('label', { class: 'switch' }, i, h('span', {}, t(label), hint ? h('span', { class: 'hint' }, t(hint)) : null)); };
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Display and reading'), { lead: t('These choices are remembered on this device and also apply to the appointment planner.'), back: ['settings', 'Settings'] }),
    h('fieldset', { class: 'field' }, h('legend', { class: 'lab' }, t('Text size')), seg('sz', sizes.map((s, i) => [i, s]), () => P.size, (v) => st.setPref('size', v))),
    h('fieldset', { class: 'field' }, h('legend', { class: 'lab' }, t('Colours')), seg('th', themes, () => P.theme, (v) => st.setPref('theme', v))),
    h('div', { class: 'card stack-sm' }, sw('space', 'More space between lines and letters'), sw('big', 'Bigger buttons'), sw('motion', 'Reduce movement'), sw('one', 'One question at a time in the appointment planner')),
    h('p', { class: 'muted small' }, t('Tip: the microphone key on your phone’s keyboard lets you speak instead of type in any box. That is handled by your phone, not by this page.')),
    h('div', {}, btn(t('Reset display settings'), () => { ['size', 'space', 'big', 'motion'].forEach((k) => st.setPref(k, 0)); st.setPref('theme', 'auto'); display(); toast(t('Display settings reset.')); }, 'sec'))), t('Display and reading'));
}
function regionView() {
  const id = nid('rg'); const sel = h('select', { class: 'in mid', id, onchange: () => { st.setSetting('region', sel.value); refreshChrome(); regionView(); toast(t('Region changed to {x}.', { x: REGIONS[sel.value].n })); } }, Object.keys(REGIONS).map((k) => h('option', { value: k, selected: k === st.state().settings.region }, REGIONS[k].n)));
  const r = region();
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Region and wording'), { lead: t('Choose where you are. This is your choice: it is never worked out from your location and is not sent anywhere.'), back: ['settings', 'Settings'] }),
    h('div', { class: 'field' }, h('label', { for: id }, t('Where are you?')), sel),
    h('dl', { class: 'dl' }, h('dt', {}, t('Emergency number shown')), h('dd', {}, r.em), h('dt', {}, t('Word used for your doctor')), h('dd', {}, r.gp), h('dt', {}, t('Units offered first')), h('dd', {}, [r.weight, '°' + r.temp, r.glucose].join(', '))),
    h('p', { class: 'note warn small' }, t('Emergency numbers differ between countries and can change. Please check that {em} is right for where you are now.')),
    h('p', { class: 'muted small' }, t('The app is in English for now. Other languages will be added only after each translation has been checked by a qualified reviewer, because a mistranslated health word can cause harm.'))), t('Region and wording'));
}
const kb = (n) => (n < 1024 ? n + ' bytes' : (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB');
// ---------- passphrase lock ----------
function lockSettings() {
  if (st.isDemo()) return mount(h('div', { class: 'stack-lg' }, pageHead(t('Passphrase lock'), { back: ['settings', 'Settings'] }), h('p', { class: 'note' }, t('The lock cannot be changed in the example. Leave the example first.'))), t('Passphrase lock'));
  const on = st.hasKey(); const stt = h('p', { class: 'small', role: 'status', style: { 'font-weight': '600' } }), err = h('p', { class: 'err', role: 'alert', hidden: true }, icon('triangle-alert'), h('span', {}));
  const bad = (m) => { err.hidden = false; err.lastChild.textContent = t(m); stt.textContent = ''; return false; };
  const pw = (id, label, auto, hint) => { const i = h('input', { class: 'in mid', type: 'password', id, autocomplete: auto }); return [h('div', { class: 'field' }, h('label', { for: id }, t(label), hint ? h('span', { class: 'hint' }, t(hint)) : null), i), i]; };
  const covers = h('div', { class: 'card flat stack-sm' }, h('h2', { class: 'h3' }, t('What the lock covers')),
    h('ul', { class: 'ticks' }, h('li', {}, t('Everything in this notebook for every person: symptoms, medicines, passport, readings and the rest.')), h('li', {}, t('Every photo you add.'))),
    h('p', { class: 'small muted' }, t('It also covers your appointment notes in My GP Notes. It does not cover your display settings, or files you have already saved, shared or printed. While your notes are open on screen, anyone looking at the device can read them: use “Lock now” when you step away, or let it lock by itself.')));
  const node = h('div', { class: 'stack-lg' }, pageHead(t('Passphrase lock'), { lead: on ? t('The lock is on. Your notes and photos are stored encrypted on this device.') : t('Keep your notes and photos encrypted on this device. They can then only be opened with a passphrase you choose.'), back: ['settings', 'Settings'] }));
  if (!st.canEncrypt()) { node.append(h('p', { class: 'note warn' }, icon('triangle-alert'), h('span', {}, t('This browser cannot encrypt, so the lock is not available here.')))); return mount(node, t('Passphrase lock')); }
  if (!on) {
    const [f1, p1] = pw('lk-new', 'Choose a passphrase', 'new-password', 'At least 8 characters. Three or four unrelated words are easy to remember and hard to guess.'), [f2, p2] = pw('lk-new2', 'Type it again', 'new-password');
    const sure = h('input', { type: 'checkbox' });
    const go1 = async () => { err.hidden = true; if (p1.value.length < 8) return bad('Please use at least 8 characters.'); if (p1.value !== p2.value) return bad('The two passphrases are not the same.'); if (!sure.checked) return bad('Please tick the box to show you understand that a forgotten passphrase cannot be recovered.');
      b.disabled = true; stt.textContent = t('Encrypting your notes…'); const photos = await ph.readAllPlain(); const ok = await st.enableLock(p1.value); if (!ok) { b.disabled = false; return bad('The lock could not be turned on. Nothing was changed. Storage may be full.'); }
      await ph.writeAll(photos); toast(t('The lock is on. You will be asked for your passphrase when you next open the notebook.')); lockSettings(); };
    const b = btn(t('Turn the lock on'), go1, '', 'lock');
    node.append(h('p', { class: 'note warn' }, icon('triangle-alert'), h('span', {}, t('If you forget the passphrase, your notes and photos cannot be read again. Nobody can recover it, including us. Save a backup file first, and keep the passphrase somewhere safe.'))),
      h('div', {}, linkBtn('settings/privacy', t('Save a backup file first'), 'sec', 'download')),
      h('form', { class: 'stack-lg', onsubmit: (e) => { e.preventDefault(); go1(); } }, f1, f2, h('label', { class: 'check' }, sure, h('span', {}, t('I understand that if I forget this passphrase, my notes cannot be recovered by anyone.'))), err, h('div', { class: 'row' }, b), stt), covers);
  } else {
    const [fc, pc] = pw('lk-cur', 'Your current passphrase', 'current-password'), [f1, p1] = pw('lk-new', 'New passphrase', 'new-password', 'At least 8 characters.'), [f2, p2] = pw('lk-new2', 'Type the new one again', 'new-password');
    const check = async () => { err.hidden = true; if (!pc.value) return bad('Type your current passphrase first.'); stt.textContent = t('Checking…'); if (!(await st.verify(pc.value))) return bad('That is not the current passphrase.'); return true; };
    const off = async () => { if (!(await check())) return; stt.textContent = t('Removing the lock…'); const photos = await ph.readAllPlain(); if (!(await st.disableLock())) return bad('The lock could not be turned off. Nothing was changed. Storage may be full.'); await ph.writeAll(photos); toast(t('The lock is off. Your notes are no longer encrypted on this device.')); lockSettings(); };
    const change = async () => { if (p1.value.length < 8) return bad('Please use at least 8 characters for the new passphrase.'); if (p1.value !== p2.value) return bad('The two new passphrases are not the same.'); if (!(await check())) return; stt.textContent = t('Encrypting your notes again…'); const photos = await ph.readAllPlain();
      if (!(await st.disableLock())) return bad('The passphrase could not be changed. Nothing was changed.'); const ok = await st.enableLock(p1.value); await ph.writeAll(photos);
      if (!ok) { lockSettings(); return toast(t('The new passphrase could not be set, so the lock is now OFF. Turn it on again from this page.')); } toast(t('Passphrase changed.')); lockSettings(); };
    const aid = nid('al'); const asel = h('select', { class: 'in mid', id: aid, onchange: () => { st.setSetting('autoLock', Number(asel.value)); st.touch(); toast(Number(asel.value) ? t('Your notes will lock after {n} minutes without use.', { n: asel.value }) : t('Your notes will stay open until you lock them or close the tab.')); } }, st.AUTO_CHOICES.map((n) => h('option', { value: String(n), selected: st.autoLockMin() === n }, n ? (n === 60 ? t('1 hour') : t('{n} minutes', { n })) : t('Never'))));
    node.append(h('div', { class: 'row' }, btn(t('Lock now'), () => { st.lockNow(); }, '', 'lock'), h('span', { class: 'small muted' }, t('Closes your notes on this device until the passphrase is typed again.'))),
      h('div', { class: 'field' }, h('label', { for: aid }, t('Lock by itself after')), asel, h('p', { class: 'small muted' }, t('Counted from the last time you touched or typed on this tab. Anything you were part-way through typing is not kept.'))),
      covers, h('section', { class: 'stack-lg' }, h('h2', {}, t('Change the passphrase or turn the lock off')), fc, h('details', { class: 'more' }, h('summary', {}, t('Change the passphrase'), icon('chevron-down')), h('div', { class: 'in-more stack-lg' }, f1, f2, h('div', {}, btn(t('Change the passphrase'), change, 'sec', 'key-round')))), err, h('div', { class: 'row' }, btn(t('Turn the lock off'), off, 'danger', 'lock-open')), stt));
  }
  mount(node, t('Passphrase lock'));
}
function privacy() {
  const rep = st.storageReport(), c = st.counts(); const total = rep.reduce((s, r) => s + r.bytes, 0);
  const tb = h('tbody'); rep.forEach((r) => tb.append(h('tr', {}, h('td', {}, t(r.what)), h('td', { class: 'num nowrap' }, kb(r.bytes)))));
  Promise.all([ph.count(), ph.sizeBytes()]).then(([n, b]) => { if (n && tb.isConnected) tb.append(h('tr', {}, h('td', {}, t(n === 1 ? 'One photo' : '{n} photos', { n }) + (st.hasKey() ? ', ' + t('stored encrypted') : '')), h('td', { class: 'num nowrap' }, kb(b)))); }).catch(() => {});
  const lists = h('ul', { class: 'list' }); Object.keys(C).forEach((k) => { if (!c[k]) return; lists.append(h('li', {}, h('div', { class: 'item wrap' }, h('span', { class: 'tx' }, h('span', { class: 'tt' }, t(C[k].many)), h('span', { class: 'mt' }, t('{n} saved', { n: c[k] }))), linkBtn(C[k].route, t('Review'), 'sm sec'), btn(t('Delete'), () => confirmDlg(t('Delete all {x}?', { x: t(C[k].many).toLowerCase() }), t('{n} items will be removed from this device.', { n: c[k] }), t('Delete'), () => { const undo = st.wipeColl(k); privacy(); toast(t('Deleted.'), () => { if (undo() === false) toast(t(NOT_SAVED)); else privacy(); }); }, true), 'sm danger')))); });
  if (c.readings) lists.append(h('li', {}, h('div', { class: 'item wrap' }, h('span', { class: 'tx' }, h('span', { class: 'tt' }, t('Tracking readings')), h('span', { class: 'mt' }, t('{n} saved', { n: c.readings }))), linkBtn('track', t('Review'), 'sm sec'), btn(t('Delete'), () => confirmDlg(t('Delete all readings?'), t('{n} items will be removed from this device.', { n: c.readings }), t('Delete'), () => { const undo = st.wipeColl('readings'); privacy(); toast(t('Deleted.'), () => { if (undo() === false) toast(t(NOT_SAVED)); else privacy(); }); }, true), 'sm danger'))));
  const pid = nid('pw'), fid = nid('bf'); const pw = h('input', { class: 'in mid', type: 'password', id: pid, autocomplete: 'new-password' }), fi = h('input', { class: 'in', type: 'file', id: fid, accept: '.json,application/json' }), stt = h('p', { class: 'small', role: 'status', style: { 'font-weight': '600' } });
  const exp = async () => { if (st.isDemo()) return toast(t('The example cannot be backed up. Leave the example first.')); const data = st.exportAll(); data.photos = await ph.exportAll(); const nm = 'taylor-tailored-health-backup-' + todayISO(); if (!pw.value) { const okPlain = download(nm + '.json', JSON.stringify(data), 'application/json'); if (okPlain) st.setSetting('lastBackup', todayISO()); stt.textContent = okPlain ? t('Backup file saved. It is NOT encrypted: anyone who opens it can read it. Keep it somewhere private.') : t('Saving did not work.'); return; } if (!st.canEncrypt()) { stt.textContent = t('This browser cannot encrypt. Clear the passphrase to save a plain file.'); return; } try { const o = await st.encryptJSON(data, pw.value); const okEnc = download(nm + '-encrypted.json', o, 'application/json'); if (okEnc) st.setSetting('lastBackup', todayISO()); stt.textContent = okEnc ? t('Encrypted backup saved. If you forget the passphrase the file cannot be opened, and nobody can recover it for you.') : t('Saving did not work.'); } catch (e) { stt.textContent = t('Encrypting did not work.'); } };
  // Restoring replaces what is on this device, so the dialog says so plainly, offers a copy of what is here first, and the result can be undone.
  const imp = () => {
    if (st.isDemo()) { toast(t('This is the example. Leave it first to delete or restore your own notes.')); return; }
    const f = fi.files[0]; if (!f) { stt.textContent = t('Please choose a backup file first.'); return; }
    const rd = new FileReader();
    rd.onload = async () => {
      let o; try { o = JSON.parse(rd.result); } catch (e) { stt.textContent = t('That file could not be read.'); return; }
      if (!o || typeof o !== 'object') { stt.textContent = t('That file does not look like a Taylor Tailored Health backup.'); return; }
      if (o.enc) { if (!pw.value) { stt.textContent = t('This backup is encrypted. Type its passphrase in the box above, then choose Restore again.'); pw.focus(); return; } try { o = await st.decryptJSON(o, pw.value); } catch (e) { stt.textContent = t('Wrong passphrase, or the file is damaged.'); return; } }
      const old = !(o && o.v === 2); const n = st.counts().total, people = st.profiles().length; const note = h('p', { class: 'small', role: 'status', style: { 'font-weight': '600' } });
      const body = [h('p', { style: { 'font-weight': '700' } }, old ? t('This file is from the earlier My GP Notes. Its appointment notes will replace the appointment notes on this device, and its lists will be added to your notebook.') : t('This replaces everything saved on this device, for every person, with what is in the file.')),
        old ? null : h('p', {}, t('Anything added since that backup was made will be removed, including people who are not in the file.') + (n || people > 1 ? ' ' + t('This device now holds {n} items for the person you have open, and notes for {p} people in all.', { n, p: people }) : '')),
        h('p', { class: 'muted small' }, t('Straight after restoring you can choose Undo. To be safe, save a backup of what is here now first.')), note];
      dialog(t('Restore this backup?'), body, { actions: [
        { label: t('Save a backup of this device first'), cls: 'sec', keep: 1, run: () => { Promise.resolve(exp()).then(() => { note.textContent = stt.textContent; }); } },
        { label: t('Restore'), cls: 'danger solid', run: () => {
          const r = st.importAll(o); if (r.error) { stt.textContent = t(r.error); return; }
          refreshChrome(); stt.textContent = '';
          // photos travel in the same file. A full restore replaces them too, and Undo puts the earlier ones back
          let photosBack = null; const photosDone = r.full ? st.settled().then(() => ph.replaceAll(o.photos)).then((u) => { photosBack = u; }).catch(() => {}) : Promise.resolve();
          toast(t('Backup restored.'), () => { const ok = r.undo(); photosDone.then(() => st.settled()).then(() => (photosBack ? photosBack() : null)).catch(() => {}); refreshChrome(); toast(ok ? t('The restore was undone. Your notes are as they were.') : t('The restore could not be fully undone. Check your notes, and restore your own backup file if anything is missing.')); go('home'); });
          go('home'); } }] });
    };
    rd.readAsText(f);
  };
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Privacy and your data'), { lead: t('You are in control. See exactly what is stored, take a copy, or delete it.'), back: ['settings', 'Settings'] }),
    h('section', { class: 'stack' }, h('h2', {}, t('Where your information is')), h('p', {}, t('Everything you enter is kept in this browser, on this device. It is not sent to us or to anyone else. There is no account and no server copy, so we cannot see it, and we cannot get it back for you if it is lost.')),
      h('ul', { class: 'stack-sm', style: { 'padding-inline-start': '1.2rem' } }, h('li', {}, t('Sent to other companies: nothing. This page has no advertising, no analytics and no AI, and it is blocked from sending your entries anywhere.')), h('li', {}, t('Microphone, camera, location, notifications: not used.')), h('li', {}, t('Browser storage is not locked or encrypted. Anyone who can use this device and this browser can open these notes. On a shared device, use “Hide my notes” while you step away, and delete your notes when you finish.')), h('li', {}, t('Clearing your browser data, or a browser short of space, can remove your notes. Keep a backup file if they matter to you.')))),
    h('section', { class: 'stack' }, h('h2', {}, t('What is stored on this device')), h('div', { class: 'tblwrap' }, h('table', { class: 'tbl' }, h('caption', { class: 'sr' }, t('Items stored by this site in this browser')), h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, t('What')), h('th', { scope: 'col' }, t('Size')))), tb.childNodes.length ? tb : h('tbody', {}, h('tr', {}, h('td', { colspan: 2 }, t('Nothing is stored yet.')))))), h('p', { class: 'small muted' }, t('Total: {x}', { x: kb(total) }) + (st.profiles().length > 1 ? '. ' + t('The lists below are for {name}.', { name: st.displayName(st.profile()) }) : '')), lists.childNodes.length ? lists : null),
    h('section', { class: 'stack' }, h('h2', {}, t('Back up and restore')), h('p', {}, t('Save everything to a file that you keep, or load it on another device. The file goes wherever you save it. It is not uploaded.')),
      h('div', { class: 'card stack' }, h('div', { class: 'field' }, h('label', { for: pid }, t('Passphrase'), h('span', { class: 'hint' }, t('Optional. Add one to encrypt the file. You will need it to restore.'))), pw), h('div', { class: 'row' }, btn(t('Save a backup file'), exp, '', 'download')), h('div', { class: 'field' }, h('label', { for: fid }, t('Restore from a backup file')), fi), h('div', { class: 'row' }, btn(t('Restore'), imp, 'sec', 'upload')), stt)),
    h('section', { class: 'stack' }, h('h2', {}, t('Delete everything')), h('p', {}, t('Removes every note, list, setting and saved appointment note for every person from this device. Printed pages and saved files are not affected.')), h('div', {}, btn(t('Delete everything on this device'), () => st.isDemo() ? toast(t('This is the example. Leave it first to delete or restore your own notes.')) : confirmDlg(t('Delete everything?'), t('All notes for all people will be removed from this device. This cannot be undone.'), t('Delete everything'), () => { st.wipeAll(); refreshChrome(); toast(t('Everything has been deleted from this device.')); go('welcome'); }, true), 'danger solid', 'trash-2'))),
    h('p', { class: 'small muted' }, h('a', { href: 'privacy/' }, t('Read the full privacy notice')))), t('Privacy and your data'));
}
function about() {
  const qa = [['Who can see what I enter?', 'Anyone who can use this device and this browser can open your notes. Nothing is sent to us or to anyone else.'], ['Will my {gp} receive this automatically?', 'No. You show, print or send your notes yourself.'], ['Where have my notes gone?', 'They live in this browser on this device. Clearing your browser data, using private browsing or switching browser hides or removes them. A backup file from Settings protects you against this.'], ['Can I use it for someone else?', 'Yes. Add them under “People I support”. Their notes stay separate from yours.'], ['Can I use it without the internet?', 'Once the page has loaded it keeps working offline, and your notes never needed the internet in the first place.'], ['Is it medical advice?', 'No. It organises what you tell it. It cannot diagnose, judge urgency or recommend treatment.']];
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Help and about'), { lead: t('Taylor Tailored Health is a free notebook for your health, made by Taylor Tailored, an independent UK publisher.') }),
    h('section', { class: 'stack' }, h('h2', {}, t('Common questions')), qa.map(([q, a]) => h('details', { class: 'more' }, h('summary', {}, t(q), icon('chevron-down')), h('div', { class: 'in-more' }, h('p', {}, t(a)))))),
    h('section', { class: 'stack' }, h('h2', {}, t('What it is, honestly')), cantNote(), h('ul', { class: 'stack-sm', style: { 'padding-inline-start': '1.2rem' } }, h('li', {}, t('Not reviewed by a clinician. The wording has been written carefully, but no doctor, nurse or pharmacist has checked it yet.')), h('li', {}, t('No independent accessibility, privacy or security audit has been carried out yet. It is built to the WCAG 2.2 AA guidelines and tested by machine and by hand, but that is not the same as an audit.')), h('li', {}, t('Not a medical device, and not endorsed by the NHS or any health service.')))),
    h('section', { class: 'stack' }, h('h2', {}, t('More')), h('ul', { class: 'list' }, h('li', {}, h('a', { class: 'item', href: 'privacy/' }, h('span', { class: 'tx' }, h('span', { class: 'tt' }, t('Privacy notice'))), icon('chevron-right', 'chev'))), h('li', {}, h('a', { class: 'item', href: 'accessibility/' }, h('span', { class: 'tx' }, h('span', { class: 'tt' }, t('Accessibility statement'))), icon('chevron-right', 'chev'))), h('li', {}, h('a', { class: 'item', href: 'about/' }, h('span', { class: 'tx' }, h('span', { class: 'tt' }, t('About, sources and corrections'))), icon('chevron-right', 'chev'))), h('li', {}, h('a', { class: 'item', href: 'https://www.taylortailored.co.uk/contact', target: '_blank', rel: 'noopener' }, h('span', { class: 'tx' }, h('span', { class: 'tt' }, t('Contact Taylor Tailored')), h('span', { class: 'mt' }, t('Opens the main website'))), icon('external-link', 'chev'))))),
    h('p', { class: 'small muted' }, t('Version {v}.', { v: VERSION }), ' ', t('Typefaces: Atkinson Hyperlegible Next and Source Serif 4 (SIL Open Font Licence). Icons: Lucide (ISC). QR codes: qrcode-generator (MIT).'))), t('Help and about'));
}

export function registerExtra2() {
  route(/^passport$/, passport); route(/^card$/, card); route(/^people$/, people); route(/^settings$/, settings); route(/^settings\/display$/, display); route(/^settings\/region$/, regionView); route(/^settings\/privacy$/, privacy); route(/^settings\/lock$/, lockSettings); route(/^about$/, about);
}
