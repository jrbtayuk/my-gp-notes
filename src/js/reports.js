// Reports: every one is built from the same sections of the person's own entries, and every one says so on the page.
// Nothing is added, inferred or interpreted. A section with nothing in it is left out.
import { h, clear, icon, emblem, toast, download, copyText, esc, dialog } from './dom.js';
import { t, fmtDate, fmtTime, todayISO, dateKey, daysUntil } from './i18n.js';
import * as st from './store.js';
import { C, SOURCE_LABEL, TRACKERS, readingText, trackerLabel, IMPACTS, comparable } from './schema.js';
import { route, go, mount, pageHead, linkBtn, btn, setBusy } from './ui.js';
import { shareDialog, qrDialog } from './share.js';
import { loadAll, figure, photoCaption } from './photoui.js';
import { buildPdf } from './pdf.js';

const L = (a) => a.filter(Boolean);
const lc = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const srcTag = (r) => (r.src && r.src !== 'me' && SOURCE_LABEL[r.src] ? ' [' + t(SOURCE_LABEL[r.src]) + ']' : '');
const byDateDesc = (k) => (a, b) => dateKey(b[k]) - dateKey(a[k]);

function symptomLines(s, lvl) {
  const head = s.name + ((s.where || []).length ? ' (' + s.where.map(lc).join(', ') + ')' : '');
  const f = [];
  if (s.start) f.push(t('Started {d}', { d: fmtDate(s.start) }));
  if (s.sev !== '' && s.sev != null) f.push(t('{n} out of 10 at its worst', { n: s.sev }));
  if (s.change && s.change !== 'Not sure') f.push(t(s.change));
  if (lvl >= 1) { if ((s.impact || []).length) f.push(t('Gets in the way of: {x}', { x: s.impact.map(lc).join(', ') })); if (s.worry) f.push(t('Main worry: {x}', { x: s.worry })); }
  if (lvl >= 2) {
    if ((s.feels || []).length) f.push(t('Feels: {x}', { x: s.feels.map(lc).join(', ') }));
    if (s.pattern && s.pattern !== 'Not sure') f.push(t(s.pattern));
    if (s.often && s.often !== 'Not sure') f.push(t('Happens: {x}', { x: lc(t(s.often)) }));
    if (s.lasts && s.lasts !== 'Not sure') f.push(t('Lasts: {x}', { x: lc(t(s.lasts)) }));
    if ((s.worse || []).length) f.push(t('Worse with: {x}', { x: s.worse.map(lc).join(', ') }));
    if ((s.better || []).length) f.push(t('Better with: {x}', { x: s.better.map(lc).join(', ') }));
    if (s.with) f.push(t('At the same time: {x}', { x: s.with }));
    if (s.impactNote) f.push(s.impactNote);
    if (s.tried) f.push(t('Tried: {x}', { x: s.tried }));
    if (s.note) f.push(s.note);
  }
  if (s.who === 'Someone else noticed it') f.push(t('Noticed by someone else'));
  return head + (f.length ? '. ' + f.map((x) => String(x).replace(/[.\s]+$/, '')).join('. ') + '.' : '');
}

const SEC = {
  about(d, lvl, o) {
    const p = d.passport, prof = st.profile(); const kv = [];
    const name = p.name || prof.name; if (name) kv.push([t('Name'), name]);
    if (p.dob && lvl >= 1) kv.push([t('Date of birth'), fmtDate(p.dob)]);
    if (prof.id !== 'me') kv.push([t('Prepared by'), t('A carer or supporter') + (prof.rel ? ' (' + t('they are: {x}', { x: lc(t(prof.rel)) }) + ')' : '')]);
    if (lvl >= 2) { if (p.gp) kv.push([t('{Gp} practice'), p.gp]); if (p.pharmacy) kv.push([t('Pharmacy'), p.pharmacy]); if (p.languages) kv.push([t('Languages'), p.languages + (p.interpreter ? ' (' + t('interpreter needed') + ')' : '')]); }
    return kv.length ? { t: t('About me'), kv } : null;
  },
  concerns(d, lvl) {
    const a = d.symptoms.filter((s) => s.status !== 'Gone now' && s.discuss !== false); if (!a.length) return null;
    const max = lvl === 0 ? 2 : lvl === 1 ? 4 : 99;
    return { t: t('What I want to talk about'), l: a.slice(0, max).map((s) => symptomLines(s, lvl)), more: a.length > max ? t('{n} more recorded, not shown at this length.', { n: a.length - max }) : '' };
  },
  symptomsPast(d, lvl) { const a = d.symptoms.filter((s) => s.status === 'Gone now' || s.discuss === false); return a.length ? { t: t('Other symptoms recorded'), l: a.map((s) => symptomLines(s, lvl) + (s.status === 'Gone now' ? ' ' + t('Gone now.') : '')) } : null; },
  impact(d, lvl, o) {
    const a = d.symptoms.filter((s) => s.status !== 'Gone now' && ((s.impact || []).length || s.impactNote)); if (!a.length) return null;
    const l = []; let areas = IMPACTS.slice(); if (o.focus === 'work') areas = ['Work or study', 'Concentration', 'Sitting', 'Standing', 'Walking', 'Driving'].concat(areas.filter((x) => !['Work or study', 'Concentration', 'Sitting', 'Standing', 'Walking', 'Driving'].includes(x)));
    areas.forEach((ar) => { const who = a.filter((s) => (s.impact || []).includes(ar)); if (who.length) l.push(t(ar) + ': ' + t('affected by {x}', { x: who.map((s) => lc(s.name)).join(', ') })); });
    a.forEach((s) => { (s.impact || []).filter((x) => !IMPACTS.includes(x)).forEach((x) => l.push(x + ': ' + t('affected by {x}', { x: lc(s.name) }))); });
    const p = a.filter((s) => s.impactNote).map((s) => s.name + ': ' + s.impactNote);
    return { t: t('How this affects my daily life'), l, p };
  },
  questions(d, lvl) {
    const a = d.questions; if (!a.length) return null; const max = lvl === 0 ? 3 : lvl === 1 ? 5 : 99;
    return { t: t('My questions'), l: a.slice(0, max).map((q) => q.text + (lvl >= 3 && q.answer ? ' ' + t('Answer noted: {x}', { x: q.answer }) : '')), more: a.length > max ? t('{n} more questions on my list.', { n: a.length - max }) : '' };
  },
  meds(d, lvl) {
    const a = d.meds.filter((m) => m.status !== 'I have stopped taking it'); const extra = d.passport.medNote;
    if (!a.length && !extra) return null;
    const l = a.map((m) => L([L([m.name + (m.also ? ' (' + m.also + ')' : ''), m.dose]).join(' '), lc(t(m.freq || '')), Array.isArray(m.when) && m.when.length ? m.when.map(lc).join(', ') : typeof m.when === 'string' ? m.when : '', m.why ? t('for {x}', { x: m.why }) : '', m.kind && m.kind !== 'Prescribed' && lvl >= 1 ? lc(t(m.kind)) : '']).join(', ') +
      (lvl >= 2 ? L([m.form ? ' ' + t('Taken: {x}.', { x: lc(t(m.form)) }) : '', m.start ? ' ' + t('Since {d}.', { d: fmtDate(m.start) }) : '', m.by ? ' ' + t('From: {x}.', { x: m.by }) : '', m.side ? ' ' + t('Side effects I have noticed: {x}.', { x: m.side }) : '', m.taking && m.taking !== 'I would rather not say' && m.taking !== 'Yes, almost always' ? ' ' + t(m.taking) + '.' : '']).join('') : ''));
    return { t: t('Medicines I take now'), l, p: extra ? [extra] : [], note: t('Copied from the label by the person. Not checked against a prescription record.') };
  },
  medsPast(d, lvl) { const a = d.meds.filter((m) => m.status === 'I have stopped taking it'); return a.length ? { t: t('Medicines I have stopped'), l: a.map((m) => L([L([m.name, m.dose]).join(' '), m.end ? t('stopped {d}', { d: fmtDate(m.end) }) : '', m.stopWhy ? t('because: {x}', { x: m.stopWhy }) : '']).join(', ')) } : null; },
  allergies(d) {
    const a = d.allergies, p = d.passport; if (!a.length && !p.allergyNote && !p.noAllergies) return null;
    const l = a.map((x) => L([x.what, x.reaction ? t('reaction: {x}', { x: x.reaction }) : '', x.sev && x.sev !== 'Not sure' ? lc(t(x.sev)) : '', x.when ? fmtDate(x.when) : '']).join(', ') + srcTag(x));
    return { t: t('Allergies and reactions'), l, p: L([p.allergyNote, !a.length && !p.allergyNote && p.noAllergies ? t('No allergies that I know of.') : '']) };
  },
  conditions(d, lvl) {
    const a = d.conditions.slice().sort((x, y) => (x.status === 'In the past') - (y.status === 'In the past')), extra = d.passport.conditionNote; if (!a.length && !extra) return null;
    return { t: t('Health conditions'), l: a.map((c) => L([c.name, c.since ? t('since {d}', { d: fmtDate(c.since) }) : '', c.status && c.status !== 'Ongoing' ? lc(t(c.status)) : '', lvl >= 2 && c.who ? t('looked after by {x}', { x: c.who }) : '', lvl >= 2 && c.helps ? t('helps: {x}', { x: c.helps }) : '']).join(', ') + srcTag(c)), p: extra ? [extra] : [] };
  },
  history(d, lvl, o) {
    let a = d.events.slice().sort(byDateDesc('date')); if (o.cats) a = a.filter((e) => o.cats.includes(e.cat)); if (!a.length) return null;
    const max = lvl <= 1 ? 5 : lvl === 2 ? 12 : 999;
    return { t: o.cats ? t('Tests, scans and procedures') : t('Medical history'), l: a.slice(0, max).map((e) => L([e.date ? fmtDate(e.date) : t('Date not known'), C.events.title(e) + (e.title && e.cat && e.cat !== 'Other' ? ' (' + lc(t(e.cat)) + ')' : ''), e.where, e.status === 'Still going on' ? t('still going on') : '', lvl >= 3 ? e.detail : '']).join(', ') + srcTag(e)), more: a.length > max ? t('{n} earlier entries not shown at this length.', { n: a.length - max }) : '' };
  },
  tests(d) { const a = d.labs.slice().sort(byDateDesc('date')); return a.length ? { t: t('Test results I have been given'), l: a.map((x) => L([x.date ? fmtDate(x.date) : '', x.name + (x.result ? ': ' + x.result : ''), x.range ? t('range shown: {x}', { x: x.range }) : '', x.where, x.note]).join(', ')), note: t('Copied by the person from their own letters or app, exactly as written. Not verified and not interpreted.') } : null; },
  tracking(d, lvl, o) {
    const kinds = {}; d.readings.forEach((r) => { const k = r.kind + (r.label ? ':' + r.label : ''); (kinds[k] = kinds[k] || []).push(r); });
    let keys = Object.keys(kinds); if (o.track) keys = keys.filter((k) => o.track.includes(k.split(':')[0])); if (!keys.length) return null;
    const l = [], p = [];
    keys.forEach((k) => {
      const a = kinds[k].slice().sort((x, y) => (x.date || '').localeCompare(y.date || '') || (x.time || '').localeCompare(y.time || '')); const T = TRACKERS[a[0].kind] || TRACKERS.other, last = a[a.length - 1];
      const cmp = comparable(a), nums = cmp.rows; let s = trackerLabel(a[0]) + ': ' + t('{n} entries', { n: a.length }) + (a.length > 1 ? ', ' + fmtDate(a[0].date) + ' ' + t('to') + ' ' + fmtDate(last.date) : '') + '. ' + t('Latest: {x}', { x: readingText(last) }) + (last.date ? ' (' + fmtDate(last.date) + ')' : '') + '.';
      if (nums.length > 1 && T.type !== 'words') s += ' ' + t('Lowest {a}, highest {b}.', { a: readingText(nums.reduce((m, r) => (r.v < m.v ? r : m))), b: readingText(nums.reduce((m, r) => (r.v > m.v ? r : m))) });
      if (cmp.left) s += ' ' + t(cmp.left === 1 ? 'One entry in a different unit is not counted in the lowest and highest.' : '{n} entries in a different unit are not counted in the lowest and highest.', { n: cmp.left });
      l.push(s);
      if (lvl >= 3) a.slice(-14).forEach((r) => p.push(trackerLabel(r) + ', ' + fmtDate(r.date) + (r.time ? ' ' + fmtTime(r.time) : '') + ': ' + readingText(r) + (r.note ? ' (' + r.note + ')' : '')));
    });
    return { t: t('What I have been tracking'), l, p, note: t('Recorded by the person at home. Days without an entry are simply missing, and no pattern or cause is implied.') };
  },
  plan(d) {
    const done = d.appts.filter((a) => a.after && Object.keys(a.after).length).sort(byDateDesc('date'))[0]; const todo = d.tasks.filter((x) => !x.done), fin = d.tasks.filter((x) => x.done);
    if (!done && !todo.length) return null; const p = [], l = [];
    if (done) { p.push(t('From my appointment: {x}', { x: L([C.appts.title(done), fmtDate(done.date)]).join(', ') })); [['said', 'What they said'], ['diag', 'Diagnosis mentioned'], ['tests', 'Tests arranged'], ['treat', 'Treatment suggested'], ['meds', 'Medicine changes'], ['refer', 'Referrals'], ['follow', 'Follow-up'], ['open', 'Still unanswered']].forEach(([k, lb]) => { if (done.after[k]) p.push(t(lb) + ': ' + done.after[k]); }); }
    todo.forEach((x) => l.push(t('To do: {x}', { x: x.text }) + (x.due ? ' (' + t('by {d}', { d: fmtDate(x.due) }) + ')' : ''))); fin.slice(-5).forEach((x) => l.push(t('Done: {x}', { x: x.text })));
    return { t: t('What was agreed and what I need to do'), p, l, note: t('The person’s own memory of the appointment, not a clinical record.') };
  },
  appts(d) { const a = d.appts.filter((x) => x.date && daysUntil(x.date) != null && daysUntil(x.date) >= 0).sort(C.appts.sort); return a.length ? { t: t('Appointments coming up'), l: a.map((x) => L([fmtDate(x.date), fmtTime(x.time), C.appts.title(x), x.who, x.where]).join(', ')) } : null; },
  carer(d) { const a = d.symptoms.filter((s) => s.who === 'Someone else noticed it' && s.status !== 'Gone now'); const p = st.profile(); if (!a.length && p.id === 'me') return null; return { t: t('What a carer or supporter has noticed'), l: a.map((s) => symptomLines(s, 2)), p: a.length ? [] : [t('No separate observations recorded.')] }; },
  contacts(d) { const a = (d.passport.contacts || []).filter((c) => c.name || c.phone); return a.length ? { t: t('Emergency contacts'), l: a.map((c) => L([c.name, c.rel, c.phone]).join(', ')) } : null; },
  comms(d) {
    const p = d.passport, l = [].concat(p.comms || [], p.access || []).map((x) => t(x)); const pp = [];
    if (p.devices) pp.push(t('Implants or devices: {x}', { x: p.devices })); if (p.prefs) pp.push(t('What matters to me: {x}', { x: p.prefs })); if (p.notes) pp.push(p.notes);
    return l.length || pp.length ? { t: t('How to communicate with me, and what I need'), l, p: pp } : null;
  },
  family(d) { return d.family.length ? { t: t('Family history'), l: d.family.map((x) => L([x.who, x.what, x.age ? t('from age {x}', { x: x.age }) : '', x.note]).join(', ')) } : null; },
  prevent(d) { return d.prevent.length ? { t: t('Checks and vaccines'), l: d.prevent.map((x) => L([x.what, x.last ? t('last {d}', { d: fmtDate(x.last) }) : '', x.next ? t('next due {d}', { d: fmtDate(x.next) }) : '', x.note]).join(', ')) } : null; },
  docs(d) { return d.docs.length ? { t: t('Documents I hold'), l: d.docs.slice().sort(C.docs.sort).map((x) => L([C.docs.title(x), x.date ? fmtDate(x.date) : '', x.from, x.where ? t('kept: {x}', { x: x.where }) : '']).join(', ')) } : null; },
  planner() { const hst = st.plannerHistory(); const x = hst[hst.length - 1]; return x && x.text ? { t: t('My appointment notes'), p: x.text.split('\n').filter((s) => s.trim()).slice(0, 80), note: t('From My GP Notes, saved {d}.', { d: new Date(x.t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) }) } : null; },
};
const SEC_NAME = { about: 'About me', concerns: 'What I want to talk about', symptomsPast: 'Other symptoms', impact: 'Effect on daily life', questions: 'My questions', meds: 'Medicines', medsPast: 'Stopped medicines', allergies: 'Allergies', conditions: 'Health conditions', history: 'Medical history', tests: 'Test results', tracking: 'Tracking', plan: 'What was agreed', appts: 'Appointments', carer: 'Carer’s observations', contacts: 'Emergency contacts', comms: 'Communication and access needs', family: 'Family history', prevent: 'Checks and vaccines', docs: 'Documents', planner: 'My appointment notes' };

const TESTCATS = ['Test or investigation', 'Blood test', 'Scan or X-ray', 'Operation or procedure'];
export const REPORTS = [
  { id: 'onepage', t: 'One-page appointment summary', d: 'The essentials on one page, to hand over at the start', icon: 'file-text', hue: 'appts', secs: ['about', 'concerns', 'questions', 'meds', 'allergies', 'conditions'], lvl: 1, lines: 6 },
  { id: 'prep', t: 'Full appointment preparation', d: 'Everything relevant, for a longer or a first appointment', icon: 'clipboard-list', hue: 'appts', secs: ['about', 'concerns', 'impact', 'questions', 'meds', 'allergies', 'conditions', 'history', 'tests', 'tracking', 'comms', 'planner'], lvl: 2 },
  { id: 'specialist', t: 'Specialist appointment', d: 'Background for someone meeting you for the first time', icon: 'stethoscope', hue: 'appts', secs: ['about', 'concerns', 'conditions', 'history', 'tests', 'meds', 'medsPast', 'allergies', 'family', 'questions'], lvl: 2 },
  { id: 'second', t: 'Second opinion', d: 'Your history, tests and treatment so far, with your questions', icon: 'messages-square', hue: 'appts', secs: ['about', 'concerns', 'conditions', 'history', 'tests', 'meds', 'medsPast', 'allergies', 'questions'], lvl: 3 },
  { id: 'meds', t: 'Medicines list', d: 'What you take now, what you have stopped, and allergies', icon: 'pill', hue: 'meds', secs: ['about', 'meds', 'medsPast', 'allergies'], lvl: 2, csv: 'meds' },
  { id: 'symptoms', t: 'Symptom record', d: 'Each symptom in detail, with anything you have tracked', icon: 'heart-pulse', hue: 'symptoms', secs: ['about', 'concerns', 'symptomsPast', 'tracking'], lvl: 3, csv: 'symptoms' },
  { id: 'impact', t: 'Effect on daily life', d: 'What your symptoms stop you doing', icon: 'footprints', hue: 'symptoms', secs: ['about', 'impact', 'concerns', 'comms'], lvl: 2 },
  { id: 'history', t: 'Medical history', d: 'Conditions, operations, tests and family history in date order', icon: 'history', hue: 'timeline', secs: ['about', 'conditions', 'history', 'tests', 'family', 'prevent'], lvl: 3, csv: 'events' },
  { id: 'tests', t: 'Tests and investigations', d: 'Results you have been given and the tests you have had', icon: 'flask-conical', hue: 'timeline', secs: ['about', 'tests', 'history'], lvl: 3, opt: { cats: TESTCATS }, csv: 'labs' },
  { id: 'tracking', t: 'Tracking summary', d: 'Your readings, with the lowest, highest and latest', icon: 'chart-line', hue: 'track', secs: ['about', 'tracking'], lvl: 3, csv: 'readings' },
  { id: 'plan', t: 'After-appointment action plan', d: 'What was agreed and what you need to do', icon: 'list-checks', hue: 'appts', secs: ['about', 'plan', 'appts'], lvl: 2 },
  { id: 'carer', t: 'Carer handover', d: 'What someone else needs to know to help', icon: 'hand-heart', hue: 'people', secs: ['about', 'comms', 'conditions', 'meds', 'allergies', 'carer', 'plan', 'appts', 'contacts'], lvl: 2 },
  { id: 'mental', t: 'Mental health appointment', d: 'How you have been, what helps, and what you want to ask', icon: 'smile', hue: 'symptoms', secs: ['about', 'concerns', 'tracking', 'impact', 'meds', 'questions', 'comms'], lvl: 2, opt: { track: ['mood', 'sleep', 'energy'] } },
  { id: 'physio', t: 'Physiotherapy appointment', d: 'Where it hurts, what it stops you doing, and how it has changed', icon: 'activity', hue: 'symptoms', secs: ['about', 'concerns', 'impact', 'tracking', 'history', 'meds', 'questions'], lvl: 2, opt: { track: ['pain', 'mobility'] } },
  { id: 'work', t: 'Occupational health appointment', d: 'How your health affects your work', icon: 'briefcase', hue: 'reports', secs: ['about', 'impact', 'concerns', 'conditions', 'meds', 'comms', 'questions'], lvl: 2, opt: { focus: 'work' } },
  { id: 'living', t: 'Daily living and support needs', d: 'A summary of what you can and cannot do, for an assessment', icon: 'accessibility', hue: 'people', secs: ['about', 'impact', 'comms', 'conditions', 'meds', 'carer'], lvl: 3 },
  { id: 'passport', t: 'Health passport', d: 'Who you are and what a new clinician most needs to know', icon: 'id-card', hue: 'passport', secs: ['about', 'contacts', 'comms', 'conditions', 'meds', 'allergies', 'history'], lvl: 2 },
  { id: 'plain', t: 'Plain summary for me and my family', d: 'Short and simple, to keep or to share at home', icon: 'book-open', hue: 'docs', secs: ['about', 'concerns', 'meds', 'allergies', 'plan', 'appts'], lvl: 1 },
  { id: 'large', t: 'Large-print summary', d: 'The one-page summary in large type', icon: 'type', hue: 'docs', secs: ['about', 'concerns', 'questions', 'meds', 'allergies', 'conditions'], lvl: 1, large: 1 },
];
const LENGTHS = [[0, '30 seconds'], [1, 'One page'], [2, 'Standard'], [3, 'Everything']];

export function buildModel(R, o = {}) {
  const d = st.cur(), prof = st.profile(), lvl = o.lvl != null ? o.lvl : R.lvl; const off = o.off || {};
  const sections = []; R.secs.forEach((id) => { if (off[id]) return; const s = SEC[id](d, lvl, R.opt || {}); if (s) { s.id = id; sections.push(s); } });
  const who = prof.id === 'me' ? t('Prepared by the patient') : t('Prepared by a carer or supporter');
  return { id: R.id, title: t(R.t), sub: (st.isDemo() ? t('EXAMPLE, made-up person. ') : '') + who + ', ' + fmtDate(todayISO(), 'long') + '.', sections, large: !!(o.large || R.large), lines: o.lines != null ? o.lines : R.lines || 0,
    foot: t('Written by the person themselves or their carer. Not checked by a clinician. A section that is missing was skipped: it does not mean “none”. Made with Taylor Tailored Health, a free notebook that does not give medical advice.') };
}
export function paperFromModel(M, cls) {
  const inn = h('div', { class: 'p-in' }, h('div', { class: 'p-head' }, emblem(), h('div', {}, h('div', { class: 'p-title', role: 'heading', 'aria-level': '2' }, M.title), h('div', { class: 'p-sub' }, M.sub))));
  if (!M.sections.length) inn.append(h('p', { class: 'blank' }, t('Nothing to show yet. Add a symptom, a medicine or a question and it appears here.')));
  M.sections.forEach((s) => {
    inn.append(h('h3', {}, s.t));
    if (s.kv) inn.append(h('dl', { class: 'kv' }, s.kv.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])));
    (s.p || []).forEach((x) => inn.append(h('p', {}, x)));
    if (s.l && s.l.length) inn.append(h('ul', {}, s.l.map((x) => h('li', {}, x))));
    if (s.more) inn.append(h('p', { class: 'src' }, s.more));
    if (s.note) inn.append(h('p', { class: 'src' }, s.note));
  });
  if (M.lines) inn.append(h('h3', {}, t('Notes from the appointment')), h('div', { class: 'ruled', 'aria-hidden': 'true' }, Array.from({ length: M.lines }, () => h('i'))));
  inn.append(h('div', { class: 'p-foot' }, M.foot));
  return h('article', { class: 'paper ' + (M.large ? 'lg ' : '') + (cls || ''), 'aria-label': M.title }, inn);
}
// read the sheet back from the page, so that anything the person edited is what gets exported
export function blocksFromPaper(p) {
  const out = { title: (p.querySelector('.p-title') || {}).textContent || '', sub: (p.querySelector('.p-sub') || {}).textContent || '', blocks: [], foot: (p.querySelector('.p-foot') || {}).textContent || '', large: p.classList.contains('lg'), lines: p.querySelectorAll('.ruled i').length };
  p.querySelectorAll('.p-in > h3, .p-in > p, .p-in > ul > li, .p-in > dl > dt, .p-in > div:not(.p-head):not(.p-foot):not(.ruled)').forEach((el) => {
    const tx = el.textContent.trim(); if (!tx) return;
    if (el.tagName === 'H3') { if (out.lines && el.nextElementSibling && el.nextElementSibling.classList.contains('ruled')) { out.linesTitle = tx; return; } out.blocks.push({ h: tx }); }
    else if (el.tagName === 'LI') out.blocks.push({ l: tx });
    else if (el.tagName === 'DT') out.blocks.push({ k: tx, v: (el.nextElementSibling ? el.nextElementSibling.textContent : '').trim() });
    else out.blocks.push({ p: tx });
  });
  return out;
}
export function toText(B) {
  const o = [B.title.toUpperCase(), B.sub, '']; B.blocks.forEach((b) => { if (b.h) o.push('', b.h.toUpperCase()); else if (b.l) o.push('- ' + b.l); else if (b.k) o.push(b.k + ': ' + b.v); else o.push(b.p); }); o.push('', B.foot); return o.join('\n');
}
export function toHTML(B) {
  let body = '', inUl = false; const end = () => { if (inUl) { body += '</ul>'; inUl = false; } };
  B.blocks.forEach((b) => { if (b.l) { if (!inUl) { body += '<ul>'; inUl = true; } body += '<li>' + esc(b.l) + '</li>'; return; } end(); if (b.h) body += '<h2>' + esc(b.h) + '</h2>'; else if (b.k) body += '<p><strong>' + esc(b.k) + ':</strong> ' + esc(b.v) + '</p>'; else body += '<p>' + esc(b.p) + '</p>'; }); end();
  return '<!DOCTYPE html>\n<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>' + esc(B.title) + '</title><style>body{font:' + (B.large ? '22px' : '17px') + '/1.55 system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:#0b1b22;max-width:44rem;margin:2rem auto;padding:0 1rem}h1{font:600 1.7em/1.2 Georgia,serif;margin:0 0 .2em}h2{font:600 1.15em/1.25 Georgia,serif;border-bottom:1px solid #b9c3c7;padding-bottom:.2em;margin:1.4em 0 .4em}p{margin:.35em 0}ul{margin:.3em 0;padding-left:1.2em}li{margin:.2em 0}.sub,footer{color:#465860;font-size:.9em}footer{border-top:1px solid #b9c3c7;margin-top:1.6em;padding-top:.6em}figure{margin:1em 0;display:flex;flex-wrap:wrap;gap:12px}figure span{display:block;max-width:260px}figure img{max-width:100%;border:1px solid #b9c3c7}figure small{display:block;color:#465860}</style></head><body><main><h1>' + esc(B.title) + '</h1><p class="sub">' + esc(B.sub) + '</p>' + body + ((B.photos || []).length ? '<h2>Photos</h2><figure>' + B.photos.map((x) => '<span><img src="' + (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.src) ? x.src : '') + '" alt="' + esc(x.cap || 'Photo') + '"><small>' + esc(x.cap || '') + '</small></span>').join('') + '</figure>' : '') + '</main><footer>' + esc(B.foot) + '</footer></body></html>';
}
const csvCell = (v) => { let s = Array.isArray(v) ? v.join('; ') : v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function toCSV(coll) {
  const rows = st.coll(coll); const D = C[coll]; let cols;
  if (coll === 'readings') cols = [['date', 'Date'], ['time', 'Time'], ['kind', 'What'], ['label', 'Name'], ['v', 'Value'], ['v2', 'Second value'], ['unit', 'Unit'], ['text', 'As typed'], ['note', 'Note']];
  else cols = D.fields.filter((f) => f.type !== 'toggle').map((f) => [f.k, t(f.short || f.label)]);
  return '\uFEFF' + [cols.map((c) => csvCell(c[1])).join(',')].concat(rows.map((r) => cols.map((c) => csvCell(c[0] === 'kind' && TRACKERS[r.kind] ? TRACKERS[r.kind].label : r[c[0]])).join(','))).join('\r\n');
}
export function toJSON(R, off) {
  const d = st.cur(), prof = st.profile(); const map = { concerns: 'symptoms', symptomsPast: 'symptoms', impact: 'symptoms', carer: 'symptoms', meds: 'meds', medsPast: 'meds', allergies: 'allergies', conditions: 'conditions', history: 'events', tests: 'labs', tracking: 'readings', plan: 'tasks', appts: 'appts', questions: 'questions', family: 'family', prevent: 'prevent', docs: 'docs' };
  const data = {}; R.secs.forEach((s) => { if (off && off[s]) return; const c = map[s]; if (c) data[c] = d[c]; if (s === 'about' || s === 'contacts' || s === 'comms') data.passport = d.passport; });
  return JSON.stringify({ format: 'taylor-tailored-health-export', version: 1, generated: new Date().toISOString(), report: R.id, note: 'Entered by the person or their carer. Not verified by a clinician. Not a clinical record.', person: { name: d.passport.name || prof.name || '', preparedBy: prof.id === 'me' ? 'self' : 'carer' }, data }, null, 2);
}

// the small sheet on the home screen
export function miniSheet() {
  const d = st.cur(), p = d.passport, prof = st.profile(); const name = p.name || prof.name;
  const cur = d.meds.filter((m) => m.status !== 'I have stopped taking it'), cond = d.conditions.filter((c) => c.status !== 'In the past'), sym = d.symptoms.filter((s) => s.status !== 'Gone now');
  const inn = h('div', { class: 'p-in' }, h('div', { class: 'p-head' }, emblem(), h('div', {}, h('div', { class: 'p-title' }, name || t('Health summary')), h('div', { class: 'p-sub' }, name ? t('Health summary') + ', ' + fmtDate(todayISO()) : fmtDate(todayISO())))));
  const sec = (title, arr, fn, href) => { if (!arr.length) return; inn.append(h('h3', {}, title + ' (' + arr.length + ')'), h('ul', {}, arr.slice(0, 3).map((x) => h('li', {}, fn(x))), arr.length > 3 ? h('li', { class: 'src' }, t('and {n} more', { n: arr.length - 3 })) : null)); };
  sec(t('To talk about'), sym, (s) => s.name);
  sec(t('Medicines'), cur, (m) => L([m.name, m.dose]).join(' '));
  sec(t('Allergies'), d.allergies, (a) => a.what);
  sec(t('Conditions'), cond, (c) => c.name);
  sec(t('Questions'), d.questions, (q) => q.text);
  if (inn.childNodes.length === 1) inn.append(h('p', { class: 'blank' }, t('Your one-page summary builds itself as you add things.')), h('div', { class: 'ruled', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i')));
  inn.append(h('div', { class: 'p-foot' }, t('Written by the person themselves. Not checked by a clinician.')));
  return h('div', { class: 'paper mini' }, inn);
}

// Optional gaps a clinician often asks about. A plain list with links: no score, no judgement.
export function gaps() {
  const d = st.cur(), p = d.passport, out = [];
  const cur = d.meds.filter((m) => m.status !== 'I have stopped taking it');
  if (!d.allergies.length && !p.allergyNote && !p.noAllergies) out.push(['Allergies: nothing recorded. If you have none, you can say so.', 'passport']);
  if (!cur.length && !p.medNote) out.push(['Medicines: none listed, including things you buy yourself.', 'medicines/new']);
  const noDose = cur.filter((m) => !m.dose).length; if (noDose) out.push([noDose === 1 ? 'One medicine has no strength or dose.' : '{n} medicines have no strength or dose.', 'medicines', noDose]);
  const noStart = d.symptoms.filter((s) => s.status !== 'Gone now' && !s.start).length; if (noStart) out.push([noStart === 1 ? 'One symptom has no start date. A rough guess is fine.' : '{n} symptoms have no start date. A rough guess is fine.', 'symptoms', noStart]);
  if (!d.questions.length) out.push(['Questions: none written yet.', 'questions/new']);
  if (!(p.contacts || []).some((c) => c.name || c.phone)) out.push(['Emergency contact: not added.', 'passport']);
  if (!p.name && !st.profile().name) out.push(['Name: not added, so reports will not say whose they are.', 'passport']);
  return out;
}
function gapsBox() {
  const g = gaps(); if (!g.length) return null;
  return h('details', { class: 'more' }, h('summary', {}, t('Things you may want to add first'), h('span', { class: 'badge' }, g.length), icon('chevron-down')), h('div', { class: 'in-more stack-sm' }, h('p', { class: 'muted small' }, t('All of these are optional. They are things clinicians often ask about.')), h('ul', { class: 'list' }, g.map((x) => h('li', {}, h('a', { class: 'item', href: '#/' + x[1] }, h('span', { class: 'tx' }, t(x[0], { n: x[2] })), icon('chevron-right', 'chev')))))));
}
// ---------- screens ----------
function gallery() {
  const ul = h('ul', { class: 'acts-grid' });
  REPORTS.forEach((R) => ul.append(h('li', { class: 'hue-' + R.hue }, h('a', { class: 'act', href: '#/reports/' + R.id }, h('span', { class: 'tile-ic' }, icon(R.icon)), h('span', {}, h('span', { class: 'tt' }, t(R.t)), h('span', { class: 'mt' }, t(R.d))), icon('chevron-right', 'chev')))));
  ul.append(h('li', { class: 'hue-passport' }, h('a', { class: 'act', href: '#/card' }, h('span', { class: 'tile-ic' }, icon('siren')), h('span', {}, h('span', { class: 'tt' }, t('Emergency card')), h('span', { class: 'mt' }, t('A wallet-size card with what matters in an emergency'))), icon('chevron-right', 'chev'))));
  mount(h('div', { class: 'stack-lg' }, pageHead(t('Reports'), { lead: t('Choose a report. You decide what goes in, you can change any wording, and nothing leaves this device unless you print or share it yourself.') }), gapsBox(), ul,
    h('p', { class: 'note small' }, t('Every report is built only from what you have entered and is marked as prepared by you. It is never sent to your {gp} automatically.'))), t('Reports'), { wide: true });
}
function builder(id) {
  const R = REPORTS.find((r) => r.id === id); if (!R) return go('reports');
  const o = { lvl: R.lvl, off: {}, large: !!R.large, lines: R.lines || 0 }; let editing = false, paper = null, edited = false;
  const holder = h('div', { class: 'print-root' }), status = h('p', { class: 'muted small', role: 'status' });
  // photos the person may add to the page: their passport photo, and photos of symptoms they still have
  const photoList = () => { const d = st.cur(), out = []; if (R.secs.indexOf('about') >= 0 && d.passport.photo && !o.off.about) out.push({ id: d.passport.photo, cap: d.passport.name || '' });
    if (R.secs.some((x) => (x === 'concerns' || x === 'symptomsPast') && !o.off[x])) d.symptoms.forEach((s) => (s.photos || []).forEach((p) => { if (out.length < 8) out.push({ id: p.id, cap: [s.name, photoCaption(p)].filter(Boolean).join(', ') }); })); return out; };
  let shown = []; const addPhotos = () => { shown = []; if (!o.photos) return; const mine = paper; loadAll(photoList()).then((a) => { if (!a.length || paper !== mine) return; shown = a; const foot = mine.querySelector('.p-foot'); const fig = figure(a); fig.setAttribute('contenteditable', 'false'); if (foot) foot.before(fig); else mine.querySelector('.p-in').append(fig); }); };
  const draw = () => { editing = false; edited = false; edit.checked = false; status.textContent = ''; clear(holder); paper = paperFromModel(buildModel(R, o)); paper.addEventListener('input', () => { edited = true; }); holder.append(paper); addPhotos(); };
  // an option rebuilds the page from the notes, which would throw away wording changed by hand: ask before doing that
  const change = (apply, revert) => {
    if (!edited) { apply(); draw(); return; }
    let went = false;
    dialog(t('Rebuild the page?'), h('p', {}, t('Changing this rebuilds the page from your notes, so the wording you changed by hand will be lost.')), { actions: [{ label: t('Rebuild the page'), run: () => { went = true; apply(); draw(); } }], closeLabel: t('Keep my wording'), onClose: () => { if (!went) revert(); } });
  };
  const nm = 'len' + id;
  const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('How much to include') }, LENGTHS.map(([v, l]) => h('label', { class: 'chip' }, h('input', { type: 'radio', name: nm, value: String(v), checked: o.lvl === v, onchange: () => { const was = o.lvl; change(() => { o.lvl = v; }, () => { const back = seg.querySelector('input[value="' + was + '"]'); if (back) back.checked = true; }); } }), h('span', {}, t(l)))));
  const secBox = h('div', { class: 'chips' }, R.secs.map((s) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { const box = e.target, on = box.checked; change(() => { o.off[s] = !on; }, () => { box.checked = !on; }); } }), h('span', {}, t(SEC_NAME[s])))));
  const large = h('input', { type: 'checkbox', role: 'switch', checked: o.large, onchange: () => { const on = large.checked; change(() => { o.large = on; }, () => { large.checked = !on; }); } });
  const photoSw = h('input', { type: 'checkbox', role: 'switch', onchange: () => { const on = photoSw.checked; change(() => { o.photos = on; }, () => { photoSw.checked = !on; }); } });
  const edit = h('input', { type: 'checkbox', role: 'switch', onchange: () => { editing = edit.checked; const inn = paper.querySelector('.p-in'); if (editing) { paper.setAttribute('contenteditable', 'true'); paper.setAttribute('role', 'textbox'); paper.setAttribute('aria-multiline', 'true'); paper.focus(); status.textContent = t('You can now change or delete any wording on the page below. Changes apply to this copy only.'); } else { paper.removeAttribute('contenteditable'); paper.removeAttribute('role'); status.textContent = ''; } } });
  const B = () => blocksFromPaper(paper); const fname = (ext) => R.id + '-' + todayISO() + '.' + ext;
  const doPdf = () => { let u; try { u = buildPdf(Object.assign(B(), { runner: t(R.t) })); } catch (e) { u = false; } if (u === null) return toast(t('This report has letters or symbols the PDF cannot show. Use Print and choose “Save as PDF” instead.')); if (!u || !download(fname('pdf'), new Blob([u], { type: 'application/pdf' }))) return toast(t('Saving did not work. Use Print and choose “Save as PDF” instead.')); toast(t('PDF saved to this device.')); };
  const doPrint = () => { document.body.classList.add('printing-sheet'); const done = () => { document.body.classList.remove('printing-sheet'); window.removeEventListener('afterprint', done); }; window.addEventListener('afterprint', done); window.print(); setTimeout(done, 60000); };
  const more = h('details', { class: 'more noprint' }, h('summary', {}, t('Other formats'), icon('chevron-down')), h('div', { class: 'in-more row' },
    btn(t('Plain text'), () => toast(download(fname('txt'), toText(B())) ? t('Text file saved.') : t('Saving did not work.')), 'sec sm', 'file-text'),
    btn(t('Web page'), () => toast(download(fname('html'), toHTML(Object.assign(B(), { photos: shown })), 'text/html;charset=utf-8') ? t('Web page saved.') : t('Saving did not work.')), 'sec sm', 'globe'),
    btn(t('Full data file (JSON)'), () => toast(download(fname('json'), toJSON(R, o.off), 'application/json') ? t('Data file saved. It holds the full lists behind the ticked sections, not only what is on the page.') : t('Saving did not work.')), 'sec sm', 'braces'),
    R.csv ? btn(t('Spreadsheet (CSV)'), () => toast(download(R.csv + '-' + todayISO() + '.csv', toCSV(R.csv), 'text/csv;charset=utf-8') ? t('Spreadsheet file saved.') : t('Saving did not work.')), 'sec sm', 'table') : null,
    h('p', { class: 'small muted', style: { 'flex-basis': '100%' } }, t('Plain text and Web page hold exactly what is on the page, including wording you changed. The full data file and the spreadsheet hold the complete lists behind the ticked sections, so they can include details that the page leaves out.') + ' ' + t('Saved files stay on this device until you delete them. On a shared computer, remove them when you have finished.'))));
  const controls = h('div', { class: 'card stack noprint' },
    h('fieldset', { class: 'field' }, h('legend', { class: 'lab' }, t('How much to include')), seg),
    h('fieldset', { class: 'field' }, h('legend', { class: 'lab' }, t('What to include'), h('span', { class: 'hint' }, t('Untick anything you would rather leave out.'))), secBox),
    h('label', { class: 'switch' }, large, h('span', {}, t('Large print'))),
    photoList().length ? h('label', { class: 'switch' }, photoSw, h('span', {}, t('Include photos'), h('span', { class: 'hint' }, t('Shown when you print, and in the saved web page. Not in the PDF, text, share or QR code.')))) : null,
    h('label', { class: 'switch' }, edit, h('span', {}, t('Let me change the wording'), h('span', { class: 'hint' }, t('Edit or delete text straight on the page before you share it.')))), status);
  const pdfFile = () => { let u = null; try { u = buildPdf(Object.assign(B(), { runner: t(R.t) })); } catch (e) { u = null; } return u ? new File([u], fname('pdf'), { type: 'application/pdf' }) : null; };
  const actions = h('div', { class: 'row noprint' }, btn(t('Print'), doPrint, '', 'printer'), btn(t('Save as PDF'), doPdf, 'sec', 'download'), btn(t('Share'), () => shareDialog({ title: t(R.t), text: toText(B()), file: pdfFile }), 'sec', 'share-2'), btn(t('QR code'), () => qrDialog(t(R.t), toText(Object.assign(B(), { foot: t('Written by the person or their carer. Not checked by a clinician.') }))), 'sec', 'qr-code'), btn(t('Copy the text'), () => copyText(toText(B())).then((ok) => toast(ok ? t('Copied. Paste it into a message or a form.') : t('Copying did not work on this device.'))), 'sec', 'copy'));
  draw(); setBusy(() => edited);
  mount(h('div', { class: 'stack-lg' }, pageHead(t(R.t), { lead: t(R.d), back: ['reports', 'Reports'] }), h('div', { class: 'home' }, h('div', { class: 'stack print-root' }, actions, holder, more), h('aside', { class: 'aside noprint' }, controls))), t(R.t), { wide: true });
}
export function registerReports() { route(/^reports$/, gallery); route(/^reports\/([a-z]+)$/, builder); }
