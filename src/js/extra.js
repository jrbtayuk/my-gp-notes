// Timeline, tracking with charts, the appointment-day screen and the after-appointment record.
import { h, clear, icon, svg, toast, download, confirmDlg, nid, say, debounce, dialog } from './dom.js';
import { t, fmtDate, fmtTime, todayISO, dateKey, dateParts, daysUntil, region } from './i18n.js';
import * as st from './store.js';
import { C, TRACKERS, readingText, trackerLabel, unitOf, comparable, plausible } from './schema.js';
import { control } from './forms.js';
import { route, go, mount, pageHead, linkBtn, btn, emptyState, sectHead, item, savedNote, NOT_SAVED } from './ui.js';
import { AFTER, upcoming, pastAppts, easy } from './views.js';

// ---------- calendar file ----------
export function icsFor(r) {
  const p = dateParts(r.date); if (!p || !p.d) return false;
  const d = r.date.replace(/-/g, ''), tm = (r.time || '').replace(':', ''); const clean = (s) => String(s || '').replace(/[\\;,]/g, ' ').replace(/\s+/g, ' ').trim();
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  // the title is deliberately neutral: calendar entries show on lock screens and shared calendars
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Taylor Tailored Health//EN', 'BEGIN:VEVENT', 'UID:' + r.id + '@health.taylortailored', 'DTSTAMP:' + stamp, tm ? 'DTSTART:' + d + 'T' + tm + '00' : 'DTSTART;VALUE=DATE:' + d, 'SUMMARY:' + clean(t(r.type || 'Appointment')), r.where ? 'LOCATION:' + clean(r.where) : '', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean);
  return download('appointment.ics', lines.join('\r\n'), 'text/calendar;charset=utf-8');
}

// ---------- reminders: calendar files the person adds to their own phone or computer calendar ----------
// Titles are neutral unless the person asks for the name: calendar entries show on lock screens and shared calendars.
const icsClean = (s) => String(s || '').replace(/[\\;,]/g, ' ').replace(/\s+/g, ' ').trim();
function icsFile(name, events) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'; const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Taylor Tailored Health//EN'];
  events.forEach((e, i) => { L.push('BEGIN:VEVENT', 'UID:' + e.uid + '-' + i + '@health.taylortailored', 'DTSTAMP:' + stamp, e.time ? 'DTSTART:' + e.date + 'T' + e.time + '00' : 'DTSTART;VALUE=DATE:' + e.date); if (e.daily) L.push('RRULE:FREQ=DAILY'); L.push('SUMMARY:' + icsClean(e.title), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsClean(e.title), e.time ? 'TRIGGER:PT0M' : 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT'); });
  L.push('END:VCALENDAR'); return download(name, L.join('\r\n'), 'text/calendar;charset=utf-8');
}
const ymd = (iso) => String(iso).replace(/-/g, '');
export function dateReminder(uid, iso, title, file) { const p = dateParts(iso); if (!p || !p.d) return false; return icsFile(file || 'reminder.ics', [{ uid, date: ymd(iso), title }]); }
// A daily reminder at times the person chooses. It is their own reminder: nothing here knows or checks a dose.
export function medReminderDialog(m) {
  const times = ['08:00']; const box = h('div', { class: 'stack' }), named = h('input', { type: 'checkbox', role: 'switch' }), err = h('p', { class: 'err', role: 'alert', hidden: true }, icon('triangle-alert'), h('span', {}));
  const draw = () => { clear(box); times.forEach((tm, i) => { const id = 'rt' + i; const inp = h('input', { class: 'in short', type: 'time', id, value: tm, onchange: () => { times[i] = inp.value; } }); box.append(h('div', { class: 'row' }, h('div', { class: 'field' }, h('label', { for: id }, t('Reminder {n}', { n: i + 1 })), inp), times.length > 1 ? h('button', { class: 'btn sm sec', type: 'button', onclick: () => { times.splice(i, 1); draw(); } }, icon('trash-2'), t('Remove')) : null)); });
    if (times.length < 6) box.append(h('div', {}, h('button', { class: 'btn sm sec', type: 'button', onclick: () => { times.push('20:00'); draw(); } }, icon('plus'), t('Add another time')))); };
  draw();
  dialog(t('Daily reminder'), [h('p', {}, t('Choose the times you want to be reminded. This makes a calendar file: open it to add the reminders to your own calendar, where you can change or delete them.')), box,
    h('label', { class: 'switch' }, named, h('span', {}, t('Show the medicine’s name in the reminder'), h('span', { class: 'hint' }, t('Off, the reminder just says “Medicine reminder”. Calendar entries can show on a locked screen.')))), err,
    h('p', { class: 'small muted' }, t('This is your own reminder at times you pick. It does not know your dose or when a medicine should be taken. Follow the label, or ask a pharmacist.'))],
  { actions: [{ label: t('Save the calendar file'), run: () => { const ok = times.filter((x) => /^\d\d:\d\d$/.test(x)); if (!ok.length) { err.hidden = false; err.lastChild.textContent = t('Please choose at least one time.'); return false; }
    const title = named.checked && m.name ? t('Medicine reminder: {x}', { x: m.name }) : t('Medicine reminder');
    toast(icsFile('medicine-reminder.ics', ok.map((x) => ({ uid: m.id + x.replace(':', ''), date: ymd(todayISO()), time: x.replace(':', ''), daily: 1, title }))) ? t('Calendar file saved. Open it to add the reminders.') : t('Saving the calendar file did not work.')); return true; } }] });
}

// ---------- timeline ----------
function timelineItems(on) {
  const d = st.cur(), out = [];
  const add = (type, hue, ic, date, title, meta, href, open) => out.push({ type, hue, ic, date, title, meta, href, open, k: dateKey(date) });
  if (on.events) d.events.forEach((e) => add('events', 'timeline', iconFor(e.cat), e.date, C.events.title(e), C.events.meta(e), 'timeline/' + e.id, e.status === 'Still going on'));
  if (on.conditions) d.conditions.forEach((c) => add('conditions', 'docs', 'clipboard-plus', c.since, c.name, t('Condition') + (c.status && c.status !== 'Ongoing' ? ', ' + t(c.status).toLowerCase() : ''), 'conditions/' + c.id, c.status === 'Ongoing'));
  if (on.appts) d.appts.forEach((a) => { if (a.date) add('appts', 'appts', 'calendar-days', a.date, C.appts.title(a), [t('Appointment'), a.who, a.after && a.after.said ? t('outcome noted') : ''].filter(Boolean).join(', '), 'appointments/' + a.id, false); });
  if (on.meds) d.meds.forEach((m) => { if (m.start) add('meds', 'meds', 'pill', m.start, t('Started {x}', { x: m.name }), [m.dose, m.why ? t('for {x}', { x: m.why }) : ''].filter(Boolean).join(', '), 'medicines/' + m.id, m.status !== 'I have stopped taking it'); if (m.end && m.status === 'I have stopped taking it') add('meds', 'meds', 'pill', m.end, t('Stopped {x}', { x: m.name }), m.stopWhy || '', 'medicines/' + m.id, false); });
  if (on.symptoms) d.symptoms.forEach((s) => { if (s.start) add('symptoms', 'symptoms', 'heart-pulse', s.start, t('{x} started', { x: s.name }), (s.where || []).join(', '), 'symptoms/' + s.id, s.status !== 'Gone now'); });
  if (on.labs) d.labs.forEach((l) => { if (l.date) add('labs', 'docs', 'flask-conical', l.date, l.name, [t('Test result'), l.result].filter(Boolean).join(', '), 'tests/' + l.id, false); });
  return out.sort((a, b) => b.k - a.k);
}
const iconFor = (cat) => ({ Diagnosis: 'clipboard-plus', Appointment: 'calendar-days', 'Blood test': 'flask-conical', 'Test or investigation': 'flask-conical', 'Scan or X-ray': 'scan', 'Hospital stay': 'hospital', 'Operation or procedure': 'hospital', 'Injury or accident': 'bandage', 'Medicine change': 'pill', 'Allergy or reaction': 'shield-alert', Vaccination: 'syringe', Treatment: 'activity', 'Recovery milestone': 'flag', 'Lifestyle change': 'footprints' })[cat] || 'history';
function timeline() {
  const on = { events: 1, conditions: 1, appts: 1, meds: 1, symptoms: 1, labs: 1 }; let q = '';
  const TYPES = [['events', 'My entries'], ['conditions', 'Conditions'], ['appts', 'Appointments'], ['meds', 'Medicines'], ['symptoms', 'Symptoms'], ['labs', 'Tests']];
  const body = h('div', {});
  function draw() {
    clear(body);
    let items = timelineItems(on); const total = items.length;
    if (q) items = items.filter((x) => (x.title + ' ' + x.meta).toLowerCase().includes(q));
    if (!total) return body.append(emptyState('timeline', 'history', t(C.events.empty), linkBtn('timeline/new', t(C.events.add), '', 'plus')));
    if (!items.length) return body.append(h('p', { class: 'muted' }, t('Nothing matches.')));
    const ol = h('ol', { class: 'tl' }); let yr = null;
    items.forEach((x) => {
      const p = dateParts(x.date), y = p ? String(p.y) : t('Date not known');
      if (y !== yr) { yr = y; ol.append(h('li', { class: 'yr' }, h('h2', { style: { font: 'inherit', margin: 0 } }, y))); }
      ol.append(h('li', { class: 'ev hue-' + x.hue + (x.open ? ' open' : '') }, h('a', { class: 'evc', href: '#/' + x.href }, h('span', { class: 'tile-ic', style: { 'inline-size': '2.3rem', 'block-size': '2.3rem' } }, icon(x.ic)), h('span', { class: 'grow' }, h('span', { class: 'when' }, x.date ? fmtDate(x.date) : t('Date not known'), x.open ? ', ' + t('still going on') : ''), h('span', { class: 'tt' }, x.title), x.meta ? h('span', { class: 'mt' }, x.meta) : null))));
    });
    body.append(ol);
  }
  draw();
  const filters = h('div', { class: 'filters', role: 'group', 'aria-label': t('Show on the timeline') }, TYPES.map(([k, l]) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { on[k] = e.target.checked ? 1 : 0; draw(); } }), h('span', {}, t(l)))));
  const inp = h('input', { class: 'in', type: 'search', 'aria-label': t('Search the timeline'), placeholder: t('Search'), oninput: () => { q = inp.value.trim().toLowerCase(); draw(); } });
  const subs = h('ul', { class: 'list' }); ['conditions', 'labs', 'family', 'prevent'].forEach((k) => subs.append(item({ hue: C[k].hue, lead: h('span', { class: 'tile-ic' }, icon(C[k].icon)), title: t(C[k].many), meta: st.coll(k).length ? t('{n} saved', { n: st.coll(k).length }) : t('None added'), href: C[k].route })));
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Timeline'), { lead: t(C.events.lead), action: linkBtn('timeline/new', t(C.events.add), '', 'plus') }), h('div', { class: 'stack' }, h('div', { class: 'search' }, icon('search'), inp), filters), body,
    h('section', {}, sectHead(t('Lists that feed the timeline')), subs), h('div', { class: 'row' }, linkBtn('reports/history', t('Print my medical history'), 'sec', 'printer'))), t('Timeline'));
}

// ---------- tracking ----------
const byKind = (kind, label) => st.coll('readings').filter((r) => r.kind === kind && (!label || r.label === label)).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || ''));
function spark(a) {
  const pts = comparable(a).rows.slice(-14); if (pts.length < 2) return h('span', {});
  const vs = pts.map((r) => r.v), mn = Math.min(...vs), mx = Math.max(...vs), W = 96, H = 32, x = (i) => 3 + (i * (W - 6)) / (pts.length - 1), y = (v) => (mx === mn ? H / 2 : H - 4 - ((v - mn) / (mx - mn)) * (H - 8));
  return svg('svg', { class: 'spark', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, svg('path', { d: pts.map((r, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(r.v).toFixed(1)).join('') }), svg('circle', { cx: x(pts.length - 1), cy: y(vs[vs.length - 1]), r: 3 }));
}
function track() {
  const chosen = st.state().settings.trackers || []; const all = st.coll('readings');
  const have = Array.from(new Set(all.map((r) => r.kind))); const show = Array.from(new Set(chosen.concat(have))).filter((k) => TRACKERS[k]);
  const ul = h('ul', { class: 'list' });
  show.forEach((k) => {
    const T = TRACKERS[k], a = byKind(k), last = a[a.length - 1];
    ul.append(h('li', { class: 'hue-track' }, h('div', { class: 'item wrap' }, h('span', { class: 'tile-ic' }, icon(T.icon)),
      h('a', { class: 'tx', href: '#/track/' + k, style: { color: 'inherit', 'text-decoration': 'none' } }, h('span', { class: 'tt' }, t(T.label)), h('span', { class: 'mt' }, last ? t('Latest: {x}', { x: readingText(last) }) + ', ' + fmtDate(last.date) + (a.length > 1 ? ' (' + t('{n} entries', { n: a.length }) + ')' : '') : t('No readings yet'))),
      spark(a), T.legacy ? null : linkBtn('track/add/' + k, t('Add'), 'sm', 'plus'))));
  });
  const picker = h('details', { class: 'more' }, h('summary', {}, t('Choose what to track'), icon('chevron-down')), h('div', { class: 'in-more stack' }, h('p', { class: 'muted small' }, t('Tick only what is useful to you. You can change this at any time.')),
    h('div', { class: 'chips' }, Object.keys(TRACKERS).filter((k) => !TRACKERS[k].legacy).map((k) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', checked: chosen.includes(k), onchange: (e) => { const s = new Set(st.state().settings.trackers || []); if (e.target.checked) s.add(k); else s.delete(k); st.setSetting('trackers', Array.from(s)); track(); } }), h('span', {}, t(TRACKERS[k].label)))))));
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Tracking'), { lead: t('Add a reading when it is useful. There is no need to do it every day unless a clinician has asked you to.') }),
    show.length ? ul : emptyState('track', 'chart-line', t('Nothing is being tracked. Choose what to track below.')), picker,
    h('p', { class: 'note small' }, t('This page shows what you recorded. It does not judge whether a reading is normal, and a pattern on a chart does not show what caused it. Ask your clinician what your numbers mean for you.')),
    all.length ? h('div', { class: 'row' }, linkBtn('reports/tracking', t('Print a tracking summary'), 'sec', 'printer')) : null), t('Tracking'));
}
function addReading(kind) {
  const T = TRACKERS[kind]; if (!T || T.legacy) return go('track');
  const cx = st.ctx(); const now = new Date(); const rec = { kind, date: todayISO(), time: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') };
  const fields = [];
  if (T.named) fields.push({ k: 'label', label: kind === 'times' ? 'What are you counting?' : 'What are you recording?', type: 'text', hint: kind === 'times' ? 'For example “dizzy spells” or “times I woke in the night”.' : '' });
  const main = { k: 'v', label: T.type === 'bp' ? 'What was the reading?' : T.type === 'num' ? 'What was the reading?' : 'How was it?', type: T.type, max: T.max, ends: T.ends, words: T.words, zero: T.zero, unit: unitOf(kind), units: T.units };
  if (T.type === 'scale' || T.type === 'words') main.label = t(T.label) + ': ' + (T.type === 'scale' ? t('how bad, from 0 to {n}?', { n: T.max }) : t('how was it?'));
  fields.push(main, { k: 'date', label: 'Which day?', type: 'date', exact: 1 }, { k: 'time', label: 'What time? (optional)', type: 'time' }, { k: 'note', label: 'Anything to note? (optional)', type: 'text', hint: 'For example “after a walk” or “before breakfast”.' });
  if (T.text) fields.splice(1, 1, { k: 'text', label: 'What was the reading, with its unit?', type: 'text' });
  const err = h('p', { class: 'err', role: 'alert', hidden: true }, icon('triangle-alert'), h('span', {})); let sure = false;
  const save = () => {
    const ok = T.text ? !!rec.text : T.type === 'bp' ? rec.v != null && rec.v2 != null : rec.v != null && rec.v !== '';
    if (!ok) { err.hidden = false; err.lastChild.textContent = T.type === 'bp' ? t('Please enter both numbers.') : t('Please choose or enter a reading first.'); return; }
    if (T.type === 'scale') rec.v = Number(rec.v); if (!rec.unit && T.type === 'num') rec.unit = unitOf(kind);
    // a typing-mistake check, not a judgement about health: the second Save keeps the number as it is
    if (!T.text && !plausible(kind, rec) && !sure) { sure = true; err.hidden = false; err.lastChild.textContent = (T.type === 'bp' ? t('Those numbers look unusual for a blood pressure reading. The top number is normally the larger one. Please check them.') : t('That number looks unusual for {x}. Please check it and the unit.', { x: t(T.label).toLowerCase() })) + ' ' + t('If it is right, choose Save again.'); return; }
    if (!st.put('readings', rec, cx)) { toast(t(NOT_SAVED)); return; }
    toast(savedNote(t('Reading saved.'))); go('track/' + kind);
  };
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Add a reading: {x}', { x: t(T.label).toLowerCase() }), { back: ['track', 'Tracking'] }), h('div', { class: 'stack-lg' }, fields.map((f) => control(f, rec, () => { err.hidden = true; sure = false; }))), err,
    h('div', { class: 'formbar' }, btn(t('Cancel'), () => go('track'), 'sec'), btn(t('Save'), save, '', 'check'))), t('Add a reading'));
}
function chart(a, T) {
  const pts = comparable(a).rows.filter((r) => r.date); if (pts.length < 2) return null;
  const W = 640, H = 240, L = 44, R = 14, TP = 14, B = 34; const ts = (r) => new Date(r.date + 'T' + (r.time || '12:00')).getTime();
  const t0 = ts(pts[0]), t1 = ts(pts[pts.length - 1]) || t0 + 1; const two = T.type === 'bp';
  let vs = pts.map((r) => r.v); if (two) vs = vs.concat(pts.filter((r) => typeof r.v2 === 'number').map((r) => r.v2));
  let mn = Math.min(...vs), mx = Math.max(...vs); if (T.type === 'scale') { mn = 0; mx = T.max; } else if (T.type === 'words') { mn = T.zero ? 0 : 1; mx = T.words.length - (T.zero ? 1 : 0); } else { const pad = (mx - mn) * 0.12 || 1; mn = Math.floor(mn - pad); mx = Math.ceil(mx + pad); }
  const x = (r) => L + ((ts(r) - t0) / (t1 - t0 || 1)) * (W - L - R), y = (v) => TP + (1 - (v - mn) / (mx - mn || 1)) * (H - TP - B);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': t('Line chart of {x}: {n} entries from {a} to {b}. Lowest {lo}, highest {hi}. The same figures are in the table below.', { x: t(T.label), n: pts.length, a: fmtDate(pts[0].date), b: fmtDate(pts[pts.length - 1].date), lo: Math.min(...pts.map((r) => r.v)), hi: Math.max(...pts.map((r) => r.v)) }) });
  const ticks = 4; for (let i = 0; i <= ticks; i++) { const v = mn + ((mx - mn) * i) / ticks, yy = y(v); s.append(svg('line', { class: 'grid', x1: L, x2: W - R, y1: yy, y2: yy }), svg('text', { class: 'axis', x: L - 8, y: yy + 4, 'text-anchor': 'end' }, Number.isInteger(v) ? v : v.toFixed(1))); }
  s.append(svg('text', { class: 'axis', x: L, y: H - 8 }, fmtDate(pts[0].date)), svg('text', { class: 'axis', x: W - R, y: H - 8, 'text-anchor': 'end' }, fmtDate(pts[pts.length - 1].date)));
  s.append(svg('path', { class: 'ln', d: pts.map((r, i) => (i ? 'L' : 'M') + x(r).toFixed(1) + ' ' + y(r.v).toFixed(1)).join('') }));
  if (two) { const p2 = pts.filter((r) => typeof r.v2 === 'number'); s.append(svg('path', { class: 'ln ln2', d: p2.map((r, i) => (i ? 'L' : 'M') + x(r).toFixed(1) + ' ' + y(r.v2).toFixed(1)).join('') })); p2.forEach((r) => s.append(svg('circle', { class: 'pt2', cx: x(r), cy: y(r.v2), r: 3.5 }))); }
  pts.forEach((r) => s.append(svg('circle', { class: 'pt', cx: x(r), cy: y(r.v), r: 4.5 })));
  return h('figure', { class: 'chart hue-track', style: { 'margin-inline': '0', 'margin-block-end': '0' } }, s, h('figcaption', { class: 'small muted', style: { 'margin-block-start': '.4rem' } }, two ? t('Solid line: top number. Dashed line: bottom number.') + ' ' : '', t('Each dot is one reading you entered. Gaps are days with no entry.')));
}
function trackKind(kind) {
  const T = TRACKERS[kind]; if (!T) return go('track');
  let range = 90; const all = byKind(kind); const body = h('div', { class: 'stack-lg' });
  function draw() {
    clear(body);
    const a = range ? all.filter((r) => { const n = daysUntil(r.date); return n != null && n >= -range; }) : all;
    if (!all.length) return body.append(emptyState('track', T.icon, t('No readings yet.'), T.legacy ? null : linkBtn('track/add/' + kind, t('Add a reading'), '', 'plus')));
    const cmp = comparable(a), nums = cmp.rows; const stats = h('ul', { class: 'stats' });
    stats.append(h('li', { class: 'stat' }, h('b', {}, a.length), h('span', {}, t('entries'))));
    if (nums.length && T.type !== 'words') { const vs = nums.map((r) => r.v); const fmt = (r) => (T.type === 'scale' ? String(r.v) : readingText(r)); const of = T.type === 'scale' ? ', ' + t('out of {n}', { n: T.max }) : ''; stats.append(h('li', { class: 'stat' }, h('b', {}, fmt(nums.reduce((m, r) => (r.v < m.v ? r : m)))), h('span', {}, t('lowest') + of)), h('li', { class: 'stat' }, h('b', {}, fmt(nums.reduce((m, r) => (r.v > m.v ? r : m)))), h('span', {}, t('highest') + of))); if (T.type !== 'bp') stats.append(h('li', { class: 'stat' }, h('b', {}, (vs.reduce((s, v) => s + v, 0) / vs.length).toFixed(1)), h('span', {}, t('average of the entries')))); }
    if (range && a.length) { const days = new Set(a.map((r) => r.date)).size; stats.append(h('li', { class: 'stat' }, h('b', {}, days), h('span', {}, t('days with an entry, of the last {n}', { n: range })))); }
    body.append(stats); if (cmp.left) body.append(h('p', { class: 'note small' }, t(cmp.left === 1 ? 'One entry in this period was recorded in a different unit. It is in the list below, but it is left out of the chart and of the lowest, highest and average.' : '{n} entries in this period were recorded in a different unit. They are in the list below, but they are left out of the chart and of the lowest, highest and average.', { n: cmp.left }))); const ch = chart(a, T); if (ch) body.append(ch); else if (a.length) body.append(h('p', { class: 'muted' }, t('A chart appears when there are two or more readings in this period.')));
    if (a.length) {
      const tb = h('tbody'); a.slice().reverse().forEach((r) => tb.append(h('tr', {}, h('td', {}, fmtDate(r.date) + (r.time ? ', ' + fmtTime(r.time) : '')), h('td', {}, (r.label ? r.label + ': ' : '') + readingText(r)), h('td', {}, r.note || ''), h('td', {}, h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': t('Delete the reading from {d}', { d: fmtDate(r.date) }), onclick: () => { const undo = st.del('readings', r.id); all.splice(all.indexOf(r), 1); draw(); toast(t('Reading deleted.'), undo ? () => { if (undo() === false) toast(t(NOT_SAVED)); else trackKind(kind); } : null); } }, icon('trash-2'))))));
      body.append(h('section', { class: 'stack' }, h('h2', {}, t('Readings')), h('div', { class: 'tblwrap' }, h('table', { class: 'tbl' }, h('caption', { class: 'sr' }, t('Your {x} readings, newest first', { x: t(T.label).toLowerCase() })), h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, t('When')), h('th', { scope: 'col' }, t('Reading')), h('th', { scope: 'col' }, t('Note')), h('th', { scope: 'col' }, h('span', { class: 'sr' }, t('Delete'))))), tb))));
    } else body.append(h('p', { class: 'muted' }, t('No readings in this period.')));
  }
  draw(); const nm = nid('rg');
  const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('Period') }, [[14, '2 weeks'], [90, '3 months'], [365, '1 year'], [0, 'All']].map(([v, l]) => h('label', { class: 'chip' }, h('input', { type: 'radio', name: nm, checked: range === v, onchange: () => { range = v; draw(); } }), h('span', {}, t(l)))));
  mount(h('div', { class: 'stack-lg' }, pageHead(t(T.label), { back: ['track', 'Tracking'], action: T.legacy ? null : linkBtn('track/add/' + kind, t('Add a reading'), '', 'plus') }), seg, body,
    h('p', { class: 'note small' }, t('These are your own readings. Nothing here says whether they are normal for you.'))), t(T.label), { tab: t('Tracking') });
}

// ---------- the appointment screen (to hold in your hand) ----------
function day(id) {
  const cx = st.ctx(); const d = st.cur(), ap = id ? st.get('appts', id) : upcoming()[0] || null;
  const sym = d.symptoms.filter((s) => s.status !== 'Gone now' && s.discuss !== false), meds = d.meds.filter((m) => m.status !== 'I have stopped taking it');
  const node = h('div', { class: 'stack-lg', style: { 'font-size': '1.15rem' } }, pageHead(t('My appointment'), { lead: ap ? [C.appts.title(ap), fmtDate(ap.date, 'long'), fmtTime(ap.time)].filter(Boolean).join(', ') : t('Your concerns, questions and medicines on one calm screen.'), back: ['prepare', 'Prepare'] }));
  if (sym.length) { const names = sym.slice(0, 3).map((s) => s.name.charAt(0).toLowerCase() + s.name.slice(1)); node.append(h('section', { class: 'card stack-sm' }, h('h2', { style: { 'font-size': '1.15rem' } }, t('A way to begin')), h('p', { style: { 'font-size': '1.25rem', 'font-family': 'var(--font-display)', 'line-height': '1.35' } }, '“' + t('I would like to talk about {x}.', { x: names.length > 1 ? names.slice(0, -1).join(', ') + ' ' + t('and') + ' ' + names[names.length - 1] : names[0] }) + '”'), h('p', { class: 'small muted' }, t('Your own words are just as good. This is only a starting line, made from what you recorded.')))); }
  const sec = (title, kids, empty, link) => node.append(h('section', { class: 'stack' }, h('h2', {}, title), kids.length ? h('ul', { class: 'list' }, kids) : h('p', { class: 'muted' }, empty, ' ', link)));
  sec(t('What I want to say'), sym.map((s) => h('li', {}, h('div', { class: 'item' }, h('span', { class: 'tx' }, h('span', { class: 'tt' }, s.name), h('span', { class: 'mt' }, C.symptoms.meta(s)))))), t('Nothing marked to talk about.'), h('a', { href: '#/symptoms/new' }, t('Record a symptom')));
  sec(t('My questions'), d.questions.map((q) => { const cb = h('input', { type: 'checkbox', checked: !!q.asked, 'aria-label': t('Asked: {x}', { x: q.text }), style: { 'inline-size': '1.8rem', 'block-size': '1.8rem', 'accent-color': 'var(--act)', flex: 'none' }, onchange: () => { q.asked = cb.checked; if (!st.put('questions', q, cx, true)) toast(t(NOT_SAVED)); } }); return h('li', {}, h('label', { class: 'item', style: { cursor: 'pointer' } }, cb, h('span', { class: 'tx' }, h('span', { class: 'tt' }, q.text)))); }), t('No questions written yet.'), h('a', { href: '#/questions/new' }, t('Add a question')));
  sec(t('My medicines'), meds.map((m) => h('li', {}, h('div', { class: 'item' }, h('span', { class: 'tx' }, h('span', { class: 'tt' }, [m.name, m.dose].filter(Boolean).join(' ')), h('span', { class: 'mt' }, [t(m.freq || ''), m.why ? t('for {x}', { x: m.why }) : ''].filter(Boolean).join(', ')))))), t('No medicines listed.'), h('a', { href: '#/medicines/new' }, t('Add a medicine')));
  if (d.allergies.length) sec(t('My allergies'), d.allergies.map((a) => h('li', {}, h('div', { class: 'item' }, h('span', { class: 'tx' }, h('span', { class: 'tt' }, a.what), h('span', { class: 'mt' }, a.reaction || ''))))), '', null);
  if (ap) {
    ap.after = ap.after || {}; const ta = h('textarea', { class: 'in', rows: 4, id: 'daynote' }); ta.value = ap.after.said || ''; const stt = h('span', { class: 'small muted', role: 'status' });
    const keep = () => { if (ta.value.trim() === (ap.after.said || '')) return; ap.after.said = ta.value.trim(); stt.textContent = st.put('appts', ap, cx, true) ? savedNote(t('Saved.')) : t(NOT_SAVED); };
    ta.addEventListener('input', debounce(keep, 600)); ta.addEventListener('change', keep);
    node.append(h('section', { class: 'stack' }, h('h2', {}, h('label', { for: 'daynote' }, t('Notes while I am there'))), ta, stt, h('div', { class: 'row' }, linkBtn('appointments/' + ap.id + '/after', t('Finished. Note what was agreed'), '', 'list-checks'))));
  }
  node.append(h('div', { class: 'row' }, linkBtn('reports/onepage', t('Show my one-page summary'), 'sec', 'file-text')));
  mount(node, t('My appointment'));
}

// ---------- after the appointment ----------
function after(id) {
  const cx = st.ctx(); const ap = st.get('appts', id); if (!ap) return go('prepare');
  const rec = Object.assign({}, ap.after || {}); const newTasks = [{ text: '', due: '' }]; let addTl = !ap.tlDone;
  const fields = AFTER.map(([k, l]) => ({ k, label: l, type: 'area', hint: k === 'said' ? 'In your own words, as you remember it.' : k === 'meds' ? 'Write what you were told. Follow the label and your clinician, not this note.' : '' }));
  const tasksBox = h('div', { class: 'stack' });
  const drawTasks = () => { clear(tasksBox); newTasks.forEach((tk, i) => { const a = nid('t'), b = nid('t'); const ti = h('input', { class: 'in', type: 'text', id: a, autocomplete: 'off', value: tk.text, oninput: () => { tk.text = ti.value.trim(); } }); const du = h('input', { class: 'in mid', type: 'date', id: b, value: tk.due, oninput: () => { tk.due = du.value; } }); tasksBox.append(h('div', { class: 'card flat stack-sm' }, h('div', { class: 'field' }, h('label', { for: a }, t('Something I need to do') + (newTasks.length > 1 ? ' (' + (i + 1) + ')' : '')), ti), h('div', { class: 'field' }, h('label', { for: b }, t('By when? (optional)')), du))); }); tasksBox.append(h('div', {}, btn(t('Add another'), () => { newTasks.push({ text: '', due: '' }); drawTasks(); const ins = tasksBox.querySelectorAll('input[type=text]'); ins[ins.length - 1].focus(); }, 'ghost sm', 'plus'))); };
  drawTasks();
  const existing = st.coll('tasks').filter((x) => x.apptId === id);
  const tl = h('input', { type: 'checkbox', role: 'switch', checked: addTl, onchange: () => { addTl = tl.checked; } });
  const save = () => {
    ap.after = {}; AFTER.forEach(([k]) => { if (rec[k]) ap.after[k] = rec[k]; });
    if (!st.put('appts', ap, cx, true)) { toast(t(NOT_SAVED)); return; }
    if (addTl && !ap.tlDone && ap.date) { st.put('events', { cat: 'Appointment', title: C.appts.title(ap), date: ap.date, where: ap.who || ap.where || '', detail: ap.after.said || '', src: 'me', status: 'Finished or settled' }, cx); ap.tlDone = 1; st.put('appts', ap, cx, true); }
    let n = 0; newTasks.forEach((tk) => { if (tk.text) { st.put('tasks', { text: tk.text, due: tk.due, apptId: id }, cx); n++; } });
    toast(savedNote(n ? t('Saved, with {n} things to do.', { n }) : '')); go('appointments/' + id);
  };
  mount(h('div', { class: 'stack-lg' }, pageHead(t('What was agreed'), { lead: t('Note it while it is fresh. This is your own memory of the appointment, not a clinical record.'), back: ['appointments/' + id, C.appts.title(ap)] }),
    h('div', { class: 'stack-lg' }, fields.map((f) => control(f, rec, () => {}))),
    h('section', { class: 'stack' }, h('h2', {}, t('What I need to do next')), existing.length ? h('p', { class: 'muted' }, t('{n} already noted for this appointment.', { n: existing.length }), ' ', h('a', { href: '#/actions' }, t('See things to do'))) : null, tasksBox),
    ap.tlDone ? null : h('label', { class: 'switch' }, tl, h('span', {}, t('Add this appointment to my timeline'))),
    h('div', { class: 'formbar' }, btn(t('Cancel'), () => go('appointments/' + id), 'sec'), btn(t('Save'), save, '', 'check'))), t('What was agreed'));
}

export function registerExtra() {
  route(/^timeline$/, timeline); route(/^track$/, track); route(/^track\/add\/([a-z0-9]+)$/, addReading); route(/^track\/([a-z0-9]+)$/, trackKind);
  route(/^day$/, () => day(null)); route(/^appointments\/([a-z0-9]+)\/day$/, day); route(/^appointments\/([a-z0-9]+)\/after$/, after);
}
