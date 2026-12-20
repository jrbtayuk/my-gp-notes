// Home, welcome, "prepare", and the generic list / detail / edit screens that every kind of record shares.
import { h, clear, icon, emblem, toast, dialog, confirmDlg, copyText, say, $ } from './dom.js';
import { t, fmtDate, fmtTime, relDay, daysUntil, todayISO, dateParts, monthShort, weekdayShort, dateKey, REGIONS } from './i18n.js';
import * as st from './store.js';
import { photoStrip } from './photoui.js';
import { C, BY_ROUTE, SOURCE_LABEL, SOURCES, QUESTION_IDEAS } from './schema.js';
import { formPage, formWizard, filled } from './forms.js';
import { route, go, mount, pageHead, linkBtn, btn, emptyState, sectHead, item, setLeaveGuard, NAV, addSheet, refreshChrome, savedNote, NOT_SAVED } from './ui.js';
import { miniSheet } from './reports.js';
import { icsFor, medReminderDialog, dateReminder } from './extra.js';

const PLANNER = 'gp-notes/';
const lcFirst = (x) => (x ? x.charAt(0).toLowerCase() + x.slice(1) : x); // "Next appointment, in 5 days"
const easy = () => !!st.state().settings.easy;
export const upcoming = () => st.coll('appts').filter((a) => a.date && daysUntil(a.date) != null && daysUntil(a.date) >= 0).sort(C.appts.sort);
export const pastAppts = () => st.coll('appts').filter((a) => !a.date || daysUntil(a.date) == null || daysUntil(a.date) < 0).sort((a, b) => C.appts.sort(b, a));
export function openPlanner() {
  if (st.isDemo()) { toast(t('The example cannot open the appointment planner. Leave the example first.')); return; }
  location.href = PLANNER + '#prepare';
}

// ---------- welcome ----------
function welcome() {
  const start = (path, patch) => { if (patch) Object.assign(st.state().settings, patch); st.state().settings.onboarded = 1; st.save('settings'); st.applyPrefs(); refreshChrome(); go(path); };
  const facts = [['clipboard-list', 'Get ready for an appointment in about three minutes'], ['pill', 'Keep your medicines, symptoms and history in one place'], ['printer', 'Print or share one clear page for your {gp}'], ['lock', 'Kept in your browser on your device. No account, and nothing is sent to us']];
  const sheet = h('div', { class: 'paper-stack hide-easy', 'aria-hidden': 'true' }, sampleSheet());
  const choices = [
    ['Quick preparation', 'Tick what applies and get a one-page summary', 'clipboard-list', 'appts', () => { st.state().settings.onboarded = 1; st.save('settings'); openPlanner(); }],
    ['Look around first', 'Go to your home screen and add things as you like', 'house', 'reports', () => start('home')],
    ['I am helping someone else', 'Keep separate notes for a relative or someone you care for', 'hand-heart', 'people', () => start('people')],
    ['Make it simpler', 'Bigger buttons and one question at a time', 'accessibility', 'track', () => { st.setPref('big', 1); st.setPref('one', 1); start('home', { easy: 1 }); }],
    ['See an example', 'Explore with a made-up person. Nothing you add is kept', 'eye', 'docs', () => go('demo')],
  ];
  const rsel = h('select', { class: 'in mid', id: 'wl-region', onchange: () => { st.setSetting('region', rsel.value); refreshChrome(); welcome(); const again = document.getElementById('wl-region'); if (again) again.focus(); } }, Object.keys(REGIONS).map((k) => h('option', { value: k, selected: k === st.state().settings.region }, REGIONS[k].n)));
  const where = h('div', { class: 'field' }, h('label', { for: 'wl-region' }, t('Where are you?')), rsel, h('span', { class: 'hint' }, t('This sets the emergency number shown at the top of the page. You choose it: it is never worked out from your location.')));
  const node = h('div', { class: 'welcome' },
    h('div', { class: 'stack-lg' },
      h('div', { class: 'stack' }, h('h1', {}, t('Walk in prepared. Walk out with a plan.')), h('p', { class: 'lead' }, t('Taylor Tailored Health is a free notebook for your health: what you have noticed, what you take, what you want to ask. You fill it in. You decide who sees it.'))),
      h('ul', { class: 'facts' }, facts.map((f) => h('li', {}, icon(f[0]), h('span', {}, t(f[1]))))),
      h('div', { class: 'stack' }, h('h2', {}, t('Where would you like to start?')),
        h('ul', { class: 'choice' }, choices.map((c) => h('li', { class: 'hue-' + c[3] }, h('button', { class: 'act', type: 'button', onclick: c[4] }, h('span', { class: 'tile-ic' }, icon(c[2])), h('span', {}, h('span', { class: 'tt' }, t(c[0])), h('span', { class: 'mt' }, t(c[1]))), icon('chevron-right', 'chev')))))),
      where,
      h('p', { class: 'small muted' }, t('On a shared device, anyone who uses it can open what you save here. You can delete your notes at any time in Settings.')),
      cantNote()),
    sheet);
  mount(node, t('Welcome'), { wide: true });
}
function sampleSheet() {
  return h('div', { class: 'paper' }, h('div', { class: 'p-in' },
    h('div', { class: 'p-head' }, emblem(), h('div', {}, h('div', { class: 'p-title' }, 'Appointment summary'), h('div', { class: 'p-sub' }, 'Prepared by the patient. Example only.'))),
    h('h3', {}, 'What I most want to talk about'), h('p', {}, 'Pain in my right knee for about six weeks. It is worse on stairs and has stopped me walking to the shops.'),
    h('h3', {}, 'My questions'), h('ul', {}, h('li', {}, 'What could be causing it?'), h('li', {}, 'Do I need a scan or an X-ray?'), h('li', {}, 'What can I do to help it?')),
    h('h3', {}, 'Medicines I take'), h('ul', {}, h('li', {}, 'Ramipril 5 mg, once a day'), h('li', {}, 'Paracetamol 500 mg, when I need it')),
    h('h3', {}, 'Allergies'), h('p', {}, 'Penicillin (rash)'),
    h('div', { class: 'p-foot' }, 'Written by the person themselves. Not checked by a clinician.')));
}
export function cantNote() {
  return h('p', { class: 'cant' }, h('strong', {}, t('What this cannot do: ')), t('it cannot tell you what is wrong, judge how urgent something is, give medical advice or contact anyone for you. No one monitors what you enter. It has not had an independent clinical review. It works alongside your {gp} and other clinicians, never instead of them.'));
}

// ---------- home ----------
function home() {
  const s = st.state(), d = st.cur(), prof = st.profile(), n = st.counts();
  if (!s.settings.onboarded && n.total === 0 && !st.isDemo()) return go('welcome');
  const hr = new Date().getHours(); const hello = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const who = prof.id === 'me' ? (prof.name ? ', ' + prof.name.split(' ')[0] : '') : '';
  const up = upcoming()[0];
  const main = h('div', { class: 'stack-lg' });
  main.append(h('div', { class: 'hello stack-sm' }, h('h1', {}, prof.id === 'me' ? t(hello) + who : t('Notes for {name}', { name: st.displayName(prof) })),
    h('p', { class: 'lead' }, n.total ? t('What would you like to do today?') : t('Start with whatever is on your mind. You can add the rest later.'))));
  // next appointment
  if (up) {
    const p = dateParts(up.date);
    main.append(h('section', { class: 'next', 'aria-label': t('Your next appointment') },
      h('div', { class: 'cal', 'aria-hidden': 'true' }, h('b', {}, monthShort(p.m).toUpperCase()), h('i', {}, p.d), h('u', {}, weekdayShort(up.date))),
      h('div', {}, h('p', { class: 'small', style: { 'font-weight': '700', color: '#BFE0DB' } }, [t('Next appointment'), lcFirst(relDay(up.date))].filter(Boolean).join(', ')), h('h2', {}, C.appts.title(up)), h('p', {}, [fmtDate(up.date, 'long'), fmtTime(up.time), up.who, up.where].filter(Boolean).join(', '))),
      h('div', { class: 'acts' }, btn(st.plannerHasDraft() ? t('Carry on with my notes') : t('Prepare my notes'), openPlanner, '', 'clipboard-list'), linkBtn('appointments/' + up.id, t('Open'), 'sec'))));
  } else {
    main.append(h('section', { class: 'next', 'aria-label': t('Prepare for an appointment') },
      h('span', { class: 'tile-ic', style: { background: '#1F4A5B', color: '#BFE0DB', 'inline-size': '3.5rem', 'block-size': '3.5rem' } }, icon('clipboard-list')),
      h('div', {}, h('h2', {}, t('Got an appointment coming up?')), h('p', {}, t('Tick what applies and leave with one clear page to show your {gp}. It takes about three minutes.'))),
      h('div', { class: 'acts' }, btn(st.plannerHasDraft() ? t('Carry on with my notes') : t('Prepare my notes'), openPlanner, '', 'clipboard-list'), linkBtn('appointments/new', t('Add the date'), 'sec', 'calendar-plus'))));
  }
  // reminders the person set themselves
  const refills = d.meds.filter((m) => m.refill && m.status !== 'I have stopped taking it' && daysUntil(m.refill) != null && daysUntil(m.refill) <= 10 && daysUntil(m.refill) >= -30);
  const todo = d.tasks.filter((x) => !x.done);
  if (todo.length || refills.length) {
    const ul = h('ul', { class: 'list' });
    refills.forEach((m) => ul.append(item({ hue: 'meds', lead: h('span', { class: 'tile-ic' }, icon('pill')), title: t('You noted you need more {x}', { x: m.name }), meta: [fmtDate(m.refill), lcFirst(relDay(m.refill))].filter(Boolean).join(', '), href: 'medicines/' + m.id })));
    todo.slice(0, 3).forEach((x) => ul.append(taskRow(x, () => home())));
    main.append(h('section', {}, sectHead(t('Things to do'), todo.length > 3 ? 'actions' : null, t('See all {n}', { n: todo.length })), ul));
  }
  // a gentle reminder to keep a copy, once there is enough here to miss
  const set = s.settings, lastB = set.lastBackup ? daysUntil(set.lastBackup) : null, snoozed = set.backupSnooze && daysUntil(set.backupSnooze) != null && daysUntil(set.backupSnooze) > -30;
  if (!st.isDemo() && n.total >= 8 && !snoozed && (lastB == null || lastB < -60)) {
    const box = h('div', { class: 'note', role: 'note' }, h('p', { style: { 'font-weight': '700' } }, t('Keep a copy of your notes')), h('p', {}, t('Your notes live only in this browser. If its data is cleared or the device is lost, they go too. A backup file takes a few seconds.')),
      h('div', { class: 'row', style: { 'margin-block-start': '.6rem' } }, linkBtn('settings/privacy', t('Make a backup file'), 'sm', 'download'), btn(t('Not now'), () => { st.setSetting('backupSnooze', todayISO()); box.remove(); }, 'sm ghost')));
    main.append(box);
  }
  // main actions
  const acts = [
    ['prepare', 'Prepare for an appointment', 'Notes, questions and what was agreed', 'clipboard-list', 'appts', d.appts.length + d.questions.length],
    ['symptoms/new', 'Record a symptom', 'Describe what you have noticed', 'heart-pulse', 'symptoms', d.symptoms.length],
    ['medicines', 'Manage medicines', 'What you take, and allergies', 'pill', 'meds', d.meds.length + d.allergies.length],
    ['people', 'Support someone else', 'Separate notes for someone you care for', 'hand-heart', 'people', st.profiles().length - 1],
    ['timeline', 'View my health timeline', 'Your health story in date order', 'history', 'timeline', d.events.length + d.conditions.length],
    ['track', 'Track my health', 'Pain, sleep, blood pressure and more', 'chart-line', 'track', d.readings.length],
    ['documents/new', 'Add a document', 'List a letter or result and where it is kept', 'folder-open', 'docs', d.docs.length],
    ['reports', 'Generate a report', 'A clear page to print or share', 'printer', 'reports', 0],
  ];
  const few = easy() || n.total === 0; const grid = h('ul', { class: 'acts-grid' });
  const drawActs = (all) => { clear(grid); acts.slice(0, all ? 8 : 4).forEach((a) => grid.append(h('li', { class: 'hue-' + a[4] }, h('a', { class: 'act', href: '#/' + a[0] }, h('span', { class: 'tile-ic' }, icon(a[3])), h('span', {}, h('span', { class: 'tt' }, t(a[1])), h('span', { class: 'mt' }, t(a[2]))), a[5] ? h('span', { class: 'ct', 'aria-label': t('{n} saved', { n: a[5] }) }, a[5]) : icon('chevron-right', 'chev'))))); };
  drawActs(!few);
  const moreBtn = few ? btn(t('Show everything it can do'), () => { drawActs(true); moreBtn.remove(); say(t('Showing all 8 options')); }, 'ghost', 'chevron-down') : null;
  main.append(h('section', { class: 'stack' }, h('h2', { class: 'sr' }, t('What you can do')), grid, moreBtn));
  main.append(cantNote(), h('p', { class: 'small muted' }, h('a', { href: 'privacy/' }, t('Privacy')), '  ', h('a', { href: 'accessibility/' }, t('Accessibility')), '  ', h('a', { href: '#/about' }, t('Help and about'))));
  const aside = h('aside', { class: 'aside stack', 'aria-label': t('Your summary') }, h('div', { class: 'sect' }, h('h2', {}, t('Your summary')), h('a', { href: '#/reports' }, t('Reports'))), miniSheet(),
    linkBtn('reports/onepage', t('Open my one-page summary'), 'sec full', 'printer'));
  mount(h('div', { class: 'home' }, main, aside), t('Home'), { wide: true });
}
function taskRow(x, redraw) {
  const cb = h('input', { type: 'checkbox', checked: !!x.done, 'aria-label': t('Done: {x}', { x: x.text }), style: { 'inline-size': '1.6rem', 'block-size': '1.6rem', 'accent-color': 'var(--act)', flex: 'none' }, onchange: () => { x.done = cb.checked; st.put('tasks', x); toast(cb.checked ? t('Ticked off.') : t('Marked as not done.')); if (redraw) redraw(); } });
  return h('li', {}, h('div', { class: 'item' }, cb, h('a', { class: 'tx', href: '#/actions/' + x.id, style: { color: 'inherit', 'text-decoration': x.done ? 'line-through' : 'none' } }, h('span', { class: 'tt' }, x.text), C.tasks.meta(x) ? h('span', { class: 'mt' }, C.tasks.meta(x)) : null)));
}

// ---------- more (phones) ----------
function more() {
  const ul = h('ul', { class: 'list' });
  NAV.forEach((n) => { if (!n || n[0] === 'home') return; ul.append(item({ hue: n[3], lead: h('span', { class: 'tile-ic' }, icon(n[2])), title: t(n[1]), href: n[0] })); });
  const extra = h('ul', { class: 'list' }); ['conditions', 'labs', 'allergies', 'questions', 'tasks', 'prevent', 'family', 'costs'].forEach((k) => extra.append(item({ hue: C[k].hue, lead: h('span', { class: 'tile-ic' }, icon(C[k].icon)), title: t(C[k].many), meta: st.coll(k).length ? t('{n} saved', { n: st.coll(k).length }) : '', href: C[k].route })));
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Everything')), ul, h('section', {}, sectHead(t('More lists')), extra)), t('Everything'));
}

// ---------- prepare ----------
function prepare() {
  const d = st.cur(), up = upcoming(), past = pastAppts(), next = up[0], last = past[0];
  const draft = st.plannerHasDraft();
  const steps = [
    ['Write your appointment notes', 'Tick what applies and get one clear page to show your {gp}. About three minutes, and very little typing.', btn(draft ? t('Carry on with my notes') : t('Start my notes'), openPlanner, '', 'clipboard-list')],
    ['List your questions', d.questions.length ? '{n} written so far. Put the ones that matter most at the top.' : 'Write them down as they come to you, so none are forgotten in the room.', linkBtn('questions', d.questions.length ? t('My questions') : t('Add questions'), 'sec', 'message-circle-question')],
    ['Take it with you', 'A calm, large-print screen with your concerns, questions and medicines to hold during the appointment.', linkBtn('day', t('Open the appointment screen'), 'sec', 'smartphone')],
    ['Afterwards, note what was agreed', 'What they said, any tests or changes, and what you need to do next.', next || last ? linkBtn('appointments/' + (last || next).id + '/after', t('Note what was agreed'), 'sec', 'list-checks') : linkBtn('appointments/new', t('Add an appointment first'), 'sec', 'calendar-plus')],
  ];
  const ol = h('ol', { class: 'list' }); steps.forEach((s, i) => ol.append(h('li', { class: 'hue-appts' }, h('div', { class: 'item', style: { 'align-items': 'flex-start', 'flex-wrap': 'wrap' } }, h('span', { class: 'tile-ic num', 'aria-hidden': 'true', style: { 'font-weight': '700', 'font-family': 'var(--font-display)', 'font-size': '1.2rem' } }, i + 1), h('span', { class: 'tx', style: { 'flex-basis': '14rem' } }, h('span', { class: 'tt' }, t(s[0])), h('span', { class: 'mt' }, t(s[1], { n: d.questions.length }))), s[2]))));
  const node = h('div', { class: 'stack-lg' }, pageHead(t('Prepare for an appointment'), { lead: t('Get your thoughts in order before you go, and come away with a plan.') }), ol);
  const sec = h('section', {}, h('div', { class: 'sect' }, h('h2', {}, t('Appointments')), linkBtn('appointments/new', t('Add'), 'sm sec', 'plus')));
  if (!d.appts.length) sec.append(emptyState('appts', 'calendar-days', t(C.appts.empty), null));
  else { const ul = h('ul', { class: 'list' }); up.concat(past.slice(0, 3)).forEach((a) => ul.append(apptRow(a))); sec.append(ul); if (past.length > 3) sec.append(h('p', { style: { 'margin-block-start': '.75rem' } }, h('a', { href: '#/appointments' }, t('All {n} appointments', { n: d.appts.length })))); }
  node.append(sec);
  const hist = st.plannerHistory();
  if (hist.length) {
    const ul = h('ul', { class: 'list' });
    hist.slice().reverse().slice(0, 5).forEach((x) => ul.append(item({ hue: 'docs', lead: h('span', { class: 'tile-ic' }, icon('file-text')), title: x.title || t('Appointment notes'), meta: new Date(x.t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), onclick: () => dialog(x.title || t('Appointment notes'), h('pre', { style: { 'white-space': 'pre-wrap', 'font-family': 'inherit', margin: 0 } }, x.text), { actions: [{ label: t('Copy'), cls: 'sec', keep: 1, run: () => { copyText(x.text).then((ok) => toast(ok ? t('Copied.') : t('Copying did not work on this device.'))); } }], closeLabel: t('Close') }) })));
    node.append(h('section', {}, sectHead(t('Notes you kept from past appointments')), ul));
  }
  mount(node, t('Prepare for an appointment'));
}
export function apptRow(a) {
  const dn = a.date ? daysUntil(a.date) : null; const p = dateParts(a.date);
  const lead = p && p.d ? h('span', { class: 'cal', 'aria-hidden': 'true', style: { 'inline-size': '3.3rem', border: '1px solid var(--line-2)', 'box-shadow': 'none' } }, h('b', { style: { 'font-size': '.68rem' } }, monthShort(p.m).toUpperCase()), h('i', { style: { 'font-size': '1.35rem' } }, p.d)) : h('span', { class: 'tile-ic' }, icon('calendar-days'));
  return item({ hue: 'appts', lead, title: C.appts.title(a), badge: dn != null && dn >= 0 && dn < 15 ? h('span', { class: 'badge hi' }, relDay(a.date)) : a.after && Object.keys(a.after).length ? h('span', { class: 'badge ok' }, t('Outcome noted')) : null, meta: C.appts.meta(a), href: 'appointments/' + a.id });
}

// ---------- generic list ----------
function listView(key) {
  const D = C[key], all = st.coll(key).slice(); let group = 0, q = '';
  if (D.sort) all.sort(D.sort);
  const body = h('div', { class: 'stack' });
  const addBtn = linkBtn(D.route + '/new', t(D.add), '', 'plus');
  function draw() {
    clear(body);
    let rows = all;
    if (D.groups && all.length) {
      const name = 'g' + key; const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('Show') });
      D.groups.forEach((g, i) => { const c = all.filter(g[1]).length; const inp = h('input', { type: 'radio', name, checked: group === i, onchange: () => { group = i; draw(); } }); seg.append(h('label', { class: 'chip' }, inp, h('span', {}, t(g[0]) + ' (' + c + ')'))); });
      body.append(seg); rows = all.filter(D.groups[group][1]);
    }
    if (q) rows = rows.filter((r) => (D.title(r) + ' ' + (D.meta(r) || '') + ' ' + (r.note || '')).toLowerCase().includes(q));
    if (!all.length) { body.append(emptyState(D.hue, D.icon, t(D.empty), null)); }
    else if (!rows.length) body.append(h('p', { class: 'muted' }, q ? t('Nothing matches “{q}”.', { q }) : t('Nothing in this group.')));
    else {
      const ul = h('ul', { class: 'list' });
      rows.forEach((r, i) => {
        if (D.check) return ul.append(taskRow(r, null));
        const src = r.src && r.src !== 'me' ? h('span', { class: 'badge' }, t(srcShort(r.src))) : null;
        let trail = null;
        if (D.order) trail = h('span', { class: 'row', style: { gap: '.25rem', 'flex-wrap': 'nowrap' } }, h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': t('Move up: {x}', { x: D.title(r) }), disabled: i === 0, onclick: () => move(r, -1) }, icon('arrow-up')), h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': t('Move down: {x}', { x: D.title(r) }), disabled: i === rows.length - 1, onclick: () => move(r, 1) }, icon('arrow-down')));
        const li = item({ hue: D.hue, lead: D.order ? h('span', { class: 'tile-ic num', 'aria-hidden': 'true', style: { 'font-weight': '700' } }, i + 1) : h('span', { class: 'tile-ic' }, icon(D.icon)), title: D.title(r), badge: D.order && i < 3 ? h('span', { class: 'badge hi' }, t('Ask first')) : src, meta: D.meta(r), href: D.order ? null : D.route + '/' + r.id });
        if (D.order) { const el = li.firstChild; el.querySelector('.tx').replaceWith(h('a', { class: 'tx', href: '#/' + D.route + '/' + r.id, style: { color: 'inherit', 'text-decoration': 'none' } }, h('span', { class: 'tt' }, D.title(r), i < 3 ? [' ', h('span', { class: 'badge hi' }, t('Ask first'))] : null), D.meta(r) ? h('span', { class: 'mt' }, D.meta(r)) : null)); el.append(trail); }
        ul.append(li);
      });
      body.append(ul);
    }
    if (D.foot) body.append(h('p', { class: 'note small' }, t(D.foot)));
  }
  const move = (r, dir) => { const a = st.coll(key), i = a.findIndex((x) => x.id === r.id), j = i + dir; if (i < 0 || j < 0 || j >= a.length) return; a.splice(i, 1); a.splice(j, 0, r); st.save(key); all.splice(0, all.length, ...a); draw(); say(t('Moved to position {n}', { n: j + 1 })); };
  draw();
  const node = h('div', { class: 'stack-lg' }, pageHead(t(D.many), { lead: t(D.lead), action: addBtn, back: D.parent ? [D.parent, NAVLABEL[D.parent] || 'Back'] : null }));
  if (all.length > 6) { const inp = h('input', { class: 'in', type: 'search', 'aria-label': t('Search {x}', { x: t(D.many).toLowerCase() }), placeholder: t('Search'), oninput: () => { q = inp.value.trim().toLowerCase(); draw(); } }); node.append(h('div', { class: 'search' }, icon('search'), inp)); }
  node.append(body);
  if (key === 'meds') node.append(subLink('allergies')); if (key === 'questions') node.append(ideas());
  mount(node, t(D.many));
}
const NAVLABEL = { medicines: 'Medicines', timeline: 'Timeline', appointments: 'Prepare', documents: 'Documents' };
const srcShort = (s) => ({ told: 'Told by a clinician', doc: 'From a document', unsure: 'Source not sure', carer: 'Carer noticed' })[s] || '';
export function subLink(key) { const D = C[key], n = st.coll(key).length; return h('ul', { class: 'list' }, item({ hue: D.hue, lead: h('span', { class: 'tile-ic' }, icon(D.icon)), title: t(D.many), meta: n ? t('{n} saved', { n }) : t('None added'), href: D.route })); }
function ideas() {
  const box = h('details', { class: 'more' }, h('summary', {}, t('Questions people often wish they had asked'), icon('chevron-down')));
  const inner = h('div', { class: 'in-more stack' }, h('p', { class: 'muted small' }, t('Tap one to add it to your list. These are general prompts for a conversation, not advice about you.')));
  QUESTION_IDEAS.forEach((g) => inner.append(h('div', { class: 'stack-sm' }, h('h3', {}, t(g[0])), h('div', { class: 'chips' }, g[1].map((qq) => h('button', { class: 'btn soft sm', type: 'button', style: { 'text-align': 'start', 'justify-content': 'flex-start' }, onclick: (e) => { if (st.coll('questions').some((x) => x.text === t(qq))) return toast(t('That one is already on your list.')); st.put('questions', { text: t(qq) }); e.currentTarget.disabled = true; toast(t('Added to your questions.')); } }, icon('plus'), t(qq)))))));
  box.append(inner); return box;
}

// ---------- generic detail ----------
function fmtVal(f, v) {
  if (!filled(v) || f.type === 'photos') return '';
  if (f.type === 'date') return fmtDate(v);
  if (f.type === 'time') return fmtTime(v);
  if (f.type === 'toggle') return v ? t('Yes') : '';
  if (f.type === 'scale') return v + ' ' + t('out of {n}', { n: f.max || 10 });
  if (f.k === 'src') return t((SOURCES.find((s) => s[0] === v) || [0, v])[1]);
  if (Array.isArray(v)) return v.map((x) => t(x)).join(', ');
  return f.type === 'one' || f.type === 'select' ? t(String(v)) : String(v);
}
export function detailList(D, r) {
  const dl = h('dl', { class: 'dl' });
  D.fields.forEach((f) => { const v = fmtVal(f, r[f.k]); if (!v) return; dl.append(h('dt', {}, t(f.short || f.label)), h('dd', {}, v)); });
  return dl;
}
function detailView(key, id) {
  const D = C[key], r = st.get(key, id); if (!r) return go(D.route);
  const node = h('div', { class: 'stack-lg' }, pageHead(D.title(r), { back: [D.route, t(D.many)], action: linkBtn(D.route + '/' + id + '/edit', t('Edit'), '', 'pencil') }));
  if (key === 'appts') node.append(apptActions(r));
  if (key === 'meds') node.append(h('div', { class: 'row' }, btn(t('Set a daily reminder'), () => medReminderDialog(r), 'sec', 'bell-plus'), r.refill && dateParts(r.refill).d ? btn(t('Add the refill date to my calendar'), () => toast(dateReminder(r.id + 'rf', r.refill, t('Medicine refill'), 'refill-reminder.ics') ? t('Calendar file saved. Open it to add the reminder.') : t('Saving the calendar file did not work.')), 'sec', 'calendar-plus') : null));
  if (key === 'tasks' && !r.done && r.due && dateParts(r.due).d) node.append(h('div', { class: 'row' }, btn(t('Add to my calendar'), () => toast(dateReminder(r.id, r.due, t('Health reminder'), 'reminder.ics') ? t('Calendar file saved. Open it to add the reminder.') : t('Saving the calendar file did not work.')), 'sec', 'calendar-plus')));
  const dl = detailList(D, r);
  node.append(dl.childNodes.length ? dl : h('p', { class: 'muted' }, t('No details added yet.')));
  if (key === 'appts' && r.after && Object.keys(r.after).length) node.append(afterSummary(r));
  if (key === 'symptoms') { const strip = photoStrip(r.photos, D.title(r)); if (strip) node.append(strip); }
  if (key === 'questions' && !r.answer) node.append(h('p', { class: 'muted' }, t('After the appointment, edit this question to note what they said.')));
  node.append(h('div', { class: 'row' }, btn(t('Delete this {x}', { x: t(D.one) }), () => confirmDlg(t('Delete this {x}?', { x: t(D.one) }), t('“{x}” will be removed from this device.', { x: D.title(r) }), t('Delete'), () => { const undo = st.del(key, id); go(D.route); toast(t('Deleted.'), undo ? () => { if (undo() === false) toast(t(NOT_SAVED)); else go(D.route + '/' + id); } : null); }, true), 'danger', 'trash-2')));
  node.append(h('p', { class: 'small muted' }, t('Added {d}', { d: new Date(r.t || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }), r.u && r.t && r.u - r.t > 60000 ? ', ' + t('last changed {d}', { d: new Date(r.u).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }) : ''));
  const one = t(D.one); mount(node, D.title(r), { tab: one.charAt(0).toUpperCase() + one.slice(1) });
}
function apptActions(r) {
  const fut = r.date && daysUntil(r.date) != null && daysUntil(r.date) >= 0;
  return h('div', { class: 'row' }, fut ? btn(st.plannerHasDraft() ? t('Carry on with my notes') : t('Prepare my notes'), openPlanner, '', 'clipboard-list') : null, fut ? linkBtn('appointments/' + r.id + '/day', t('Appointment screen'), 'sec', 'smartphone') : null,
    linkBtn('appointments/' + r.id + '/after', r.after && Object.keys(r.after).length ? t('Edit what was agreed') : t('Note what was agreed'), fut ? 'sec' : '', 'list-checks'),
    r.date && dateParts(r.date).d ? btn(t('Add to my calendar'), () => { icsFor(r) ? toast(t('Calendar file saved. Open it to add the appointment.')) : toast(t('Saving the calendar file did not work.')); }, 'sec', 'calendar-plus') : null);
}
export const AFTER = [['said', 'What they said'], ['diag', 'Any diagnosis they mentioned'], ['tests', 'Tests or scans arranged'], ['treat', 'Treatment they suggested'], ['meds', 'Changes to medicines'], ['refer', 'Referrals'], ['follow', 'Follow-up'], ['open', 'Questions still unanswered']];
function afterSummary(r) {
  const dl = h('dl', { class: 'dl' }); AFTER.forEach(([k, l]) => { if (r.after[k]) dl.append(h('dt', {}, t(l)), h('dd', {}, r.after[k])); });
  return h('section', { class: 'stack' }, h('h2', {}, t('What was agreed')), h('p', { class: 'small muted' }, t('Your own notes of the appointment, as you remember it.')), dl);
}

// ---------- generic edit ----------
let draft = null;   // one unsaved form, kept only so that "Go back to them" can reopen it
let resume = '';    // set by that button and used once
function editView(key, id) {
  const D = C[key]; const orig = id ? st.get(key, id) : null; if (id && !orig) return go(D.route);
  const cx = st.ctx(); const dk = [cx.pid, cx.ep, key, id || 'new'].join(':');
  const resumed = resume === dk && !!draft && draft.dk === dk; resume = '';
  const rec = resumed ? draft.rec : (orig ? JSON.parse(JSON.stringify(orig)) : defaults(key)); if (resumed) draft = null;
  let before = ''; let saved = false;
  const err = h('p', { class: 'err', role: 'alert', hidden: true }, icon('triangle-alert'), h('span', {}));
  const first = D.fields[0];
  const save = () => {
    if (!filled(rec[first.k])) { err.hidden = false; err.lastChild.textContent = t('Please answer the first question so this can be saved: “{q}”', { q: t(first.label) }); err.scrollIntoView({ block: 'center' }); const inp = $('#app input, #app textarea, #app select'); if (inp) inp.focus(); return; }
    if (!rec.src && D.fields.some((f) => f.k === 'src')) rec.src = 'me';
    if (!st.put(key, rec, cx)) { toast(t(NOT_SAVED)); return; }
    saved = true;
    if (key === 'docs' && rec.tl && !rec.tlDone) { st.put('events', { cat: 'Other', title: D.title(rec), date: rec.date || '', detail: rec.points || '', where: rec.from || '', src: 'doc', status: 'Finished or settled' }, cx); rec.tlDone = 1; st.put(key, rec, cx); }
    toast(savedNote());
    go(key === 'events' ? 'timeline' : key === 'symptoms' || key === 'meds' || key === 'appts' ? D.route + '/' + rec.id : D.route);
  };
  const cancel = () => { saved = true; history.length > 1 ? history.back() : go(D.route); };
  const title = id ? t('Edit {x}', { x: t(D.one) }) : t(D.add);
  let body;
  if (easy()) body = formWizard(D.fields, rec, save, cancel, title);
  else body = h('div', {}, formPage(D.fields, rec), err, h('div', { class: 'formbar' }, btn(t('Cancel'), cancel, 'sec'), btn(t('Save'), save, '', 'check')));
  before = resumed ? '' : JSON.stringify(rec); // taken after the controls have filled in their defaults. A reopened draft always counts as unsaved
  setLeaveGuard(() => {
    if (saved || JSON.stringify(rec) === before) return;
    if (!st.sameCtx(cx)) { toast(t('Your unsaved changes were not kept.')); return; } // the person or the notebook changed: never carry typing across
    draft = { dk, rec }; const back = D.route + (id ? '/' + id + '/edit' : '/new');
    toast(t('Your changes were not saved.'), () => { resume = dk; go(back); }); const b = document.querySelector('.toast .btn'); if (b) b.textContent = t('Go back to them');
  });
  const node = h('div', { class: 'stack-lg' }, easy() ? h('h1', { class: 'sr' }, title) : pageHead(title, { back: [id ? D.route + '/' + id : D.route === 'timeline' ? 'timeline' : D.route, t('Back')] }), easy() ? err : null, body);
  mount(node, title);
}
function defaults(key) {
  if (key === 'symptoms') return { status: 'Still happening', discuss: true, who: st.profile().id === 'me' ? '' : 'Someone else noticed it' };
  if (key === 'meds') return { status: 'I take this now' };
  if (key === 'events') return { status: 'Finished or settled', src: 'me' };
  if (key === 'conditions') return { status: 'Ongoing', src: 'me' };
  return {};
}

export function registerViews() {
  route(/^$|^home$/, home); route(/^welcome$/, welcome); route(/^more$/, more); route(/^prepare$/, prepare);
  route(/^demo$/, () => { import('./demo.js').then((m) => { st.enterDemo(m.demoData()); refreshChrome(); go('home'); }); });
  route(/^appointments$/, () => { const D = C.appts, all = st.coll('appts'); const node = h('div', { class: 'stack-lg' }, pageHead(t('Appointments'), { lead: t(D.lead), back: ['prepare', 'Prepare'], action: linkBtn('appointments/new', t(D.add), '', 'plus') })); if (!all.length) node.append(emptyState('appts', D.icon, t(D.empty))); else { const up = upcoming(), past = pastAppts(); if (up.length) node.append(h('section', {}, sectHead(t('Coming up')), h('ul', { class: 'list' }, up.map(apptRow)))); if (past.length) node.append(h('section', {}, sectHead(t('Past')), h('ul', { class: 'list' }, past.map(apptRow)))); } mount(node, t('Appointments')); });
  Object.keys(C).forEach((key) => {
    const r = C[key].route;
    if (key !== 'appts' && key !== 'events') route(new RegExp('^' + r + '$'), () => listView(key));
    route(new RegExp('^' + r + '/new$'), () => editView(key, null));
    route(new RegExp('^' + r + '/([a-z0-9]+)/edit$'), (id) => editView(key, id));
    route(new RegExp('^' + r + '/([a-z0-9]+)$'), (id) => detailView(key, id));
  });
}
export { listView, detailView, editView, taskRow, easy, BY_ROUTE, SOURCE_LABEL, addSheet };
