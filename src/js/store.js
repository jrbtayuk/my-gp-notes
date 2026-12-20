// Local-first store. Everything lives in this browser's storage on this device. Nothing here makes a network request.
import { rid } from './dom.js';
import { setRegion, todayISO } from './i18n.js';

export const KEY = 'tth_v1';
const PREFS = 'ttgp_prefs';      // display settings shared with the My GP Notes planner
const LEGACY = 'ttgp_health';    // lists kept by the planner's earlier "health hub"
const ACTIVE = 'tth_active';        // which person this tab has open. Kept per tab, so two tabs never flip each other
const UNREAD = 'tth_v1_unreadable'; // a copy of stored notes that could not be read, so they are never silently overwritten
export const COLLS = ['appts', 'symptoms', 'meds', 'allergies', 'conditions', 'events', 'readings', 'docs', 'tasks', 'questions', 'labs', 'family', 'prevent', 'costs'];

const blankData = () => { const o = { passport: {} }; COLLS.forEach((c) => { o[c] = []; }); return o; };
const blankState = () => ({ v: 1, created: todayISO(), profiles: [{ id: 'me', name: '', rel: 'me', color: 0 }], active: 'me', data: { me: blankData() }, settings: { region: 'uk', easy: 0, onboarded: 0, trackers: ['pain', 'sleep', 'mood'] }, migrated: {} });

let S = blankState();
let real = null;          // holds the person's own state while the fictional example is open
let demo = false;
let storageOK = true;
let lastSaveFailed = false;
let epoch = 0;            // goes up whenever the whole notebook is swapped: the example, a restore, a wipe
let loadProblem = false;  // true when the stored notes could not be read at start-up
const subs = [];

export const state = () => S;
export const isDemo = () => demo;
export const canStore = () => storageOK;
export const saveFailed = () => lastSaveFailed;
export const loadFailed = () => loadProblem;
export const onChange = (fn) => { subs.push(fn); };
const emit = (what) => subs.forEach((fn) => { try { fn(what); } catch (e) { /* a view error must not block saving */ } });

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { storageOK = false; return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function parse(s, d) { try { const o = JSON.parse(s); return o == null ? d : o; } catch (e) { return d; } }
function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function ssSet(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* optional */ } }
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// Makes any stored or restored value safe to use. It never throws: whatever cannot be understood is left out.
function normalise(o) {
  const b = blankState();
  if (!isObj(o) || !Array.isArray(o.profiles)) return b;
  const seen = {};
  o.profiles = o.profiles.filter((p) => { if (!isObj(p) || typeof p.id !== 'string' || !/^[a-z0-9]{1,40}$/i.test(p.id) || seen['k' + p.id]) return false; seen['k' + p.id] = 1; return true; });
  if (!o.profiles.length) return b;
  if (!o.profiles.some((p) => p.id === 'me')) o.profiles.unshift({ id: 'me', name: '', rel: 'me', color: 0 });
  o.profiles.forEach((p) => { if (typeof p.name !== 'string') p.name = ''; if (typeof p.rel !== 'string') p.rel = ''; if (typeof p.color !== 'number') p.color = 0; });
  o.settings = Object.assign(b.settings, isObj(o.settings) ? o.settings : {});
  if (!Array.isArray(o.settings.trackers)) o.settings.trackers = ['pain', 'sleep', 'mood'];
  if (typeof o.settings.region !== 'string') o.settings.region = 'uk';
  const data = isObj(o.data) ? o.data : {}; o.data = {};
  o.profiles.forEach((p) => {
    const d = o.data[p.id] = Object.assign(blankData(), own(data, p.id) && isObj(data[p.id]) ? data[p.id] : {});
    COLLS.forEach((c) => { d[c] = Array.isArray(d[c]) ? d[c].filter(isObj) : []; d[c].forEach((r) => { if (typeof r.id !== 'string' || !r.id) r.id = rid(); }); });
    if (!isObj(d.passport)) d.passport = {};
  });
  o.migrated = isObj(o.migrated) ? o.migrated : {};
  if (!o.profiles.some((p) => p.id === o.active)) o.active = 'me';
  return o;
}
// ---- optional passphrase lock: the notebook is kept encrypted on the device and opened with a passphrase ----
const LOCKED = 'tth_v1_locked'; // the encrypted notebook. Kept under its own name so an older copy of this app can never mistake it for damaged notes
const PUB = 'tth_pub';          // the little the planner needs while the notebook is locked: region and which person, as ids only
const SKEY = 'tth_k';           // this tab's key, in session storage, so moving between pages does not ask again. Gone when the tab closes or on "Lock now"
let lockKey = null, lockSalt = null, needUnlock = false, writing = Promise.resolve();
export const lockOn = () => !!lockKey || needUnlock;
export const isLocked = () => needUnlock;
export const hasKey = () => !!lockKey;
const looksLikeNotes = (o) => isObj(o) && Array.isArray(o.profiles) && o.profiles.length > 0;

export function load() {
  try { const k = '__tth_t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); } catch (e) { storageOK = false; }
  loadProblem = false;
  if (lsGet(LOCKED)) { needUnlock = true; S = blankState(); loadPrefs(); return S; } // nothing is read or written until it is opened
  needUnlock = false;
  const raw = lsGet(KEY); let o = null;
  if (raw) { try { o = JSON.parse(raw); } catch (e) { o = null; } if (!looksLikeNotes(o)) { o = null; loadProblem = true; } }
  try { S = normalise(o); if (o && S !== o) loadProblem = true; } catch (e) { S = blankState(); loadProblem = true; } // normalise hands back a fresh blank when nothing usable was found
  // never overwrite notes that could not be read: keep the first such copy where the privacy screen can show it
  if (loadProblem && raw && lsGet(UNREAD) == null) lsSet(UNREAD, raw);
  const mine = ssGet(ACTIVE); if (mine && S.profiles.some((p) => p.id === mine)) S.active = mine;
  migrateLegacy();
  setRegion(S.settings.region);
  loadPrefs();
  return S;
}

export function save(what) {
  if (needUnlock) return false; // locked: there is nothing in memory to save, and the stored notes must not be touched
  if (!demo) {
    if (lockKey) sealSoon();
    else { const ok = lsSet(KEY, JSON.stringify(S)); lastSaveFailed = !ok; if (ok) askPersist(); }
  }
  emit(what || 'data');
  return !lastSaveFailed;
}
let asked = false;
function askPersist() { // ask the browser not to clear this site's storage when the device runs low on space
  if (asked) return; asked = true;
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* optional */ }
}

// ---- profiles ----
export const profiles = () => S.profiles;
export const profile = () => S.profiles.find((p) => p.id === S.active) || S.profiles[0];
export const cur = () => S.data[S.active];
export const coll = (c) => cur()[c];
export function setActive(id) { if (S.profiles.some((p) => p.id === id)) { S.active = id; if (!demo) ssSet(ACTIVE, id); save('profile'); } }
export function addProfile(p) { const id = 'p' + rid(); S.profiles.push(Object.assign({ id, name: '', rel: '', color: S.profiles.length % 6 }, p)); S.data[id] = blankData(); save('profile'); return id; }
export function updateProfile(id, patch) { const p = S.profiles.find((x) => x.id === id); if (p) { Object.assign(p, patch); save('profile'); } }
export function removeProfile(id) {
  if (id === 'me') return false;
  S.profiles = S.profiles.filter((p) => p.id !== id); delete S.data[id];
  if (S.active === id) { S.active = 'me'; if (!demo) ssSet(ACTIVE, 'me'); }
  if (!demo) plannerKeysFor(id).forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } if (lockKey && ssGet(PMIR + k) != null) { ssSet(PMIR + k, null); ssSet(PDIRTY, '1'); } }); if (!demo && lockKey) plannerSync();
  save('profile'); return true;
}
export const displayName = (p) => (p.name || (p.id === 'me' ? 'Me' : 'Someone I support'));
export const plannerSuffix = (id) => (id === 'me' ? '' : '::' + id);
export const plannerKeysFor = (id) => ['ttgp_draft', 'ttgp_hist'].map((k) => k + plannerSuffix(id));

// ---- records ----
// A screen that saves later (a form, a note that saves as you type, an Undo button) keeps the context it was opened in.
// Its save then goes to that person's notes or nowhere: never to someone else's, and never out of the example.
export const ctx = () => ({ pid: S.active, ep: epoch });
export const sameCtx = (cx) => !!cx && cx.ep === epoch && cx.pid === S.active;
function dataFor(cx) { if (!cx) return cur(); if (cx.ep !== epoch || !own(S.data, cx.pid)) return null; return S.data[cx.pid]; }
export function put(c, rec, cx, noInsert) {
  const d = dataFor(cx); if (!d) return null;
  const a = d[c]; const now = Date.now();
  if (!rec.id) { if (noInsert) return null; rec.id = rid(); rec.t = now; rec.u = now; a.push(rec); }
  else { const i = a.findIndex((r) => r.id === rec.id); if (i < 0 && noInsert) return null; rec.u = now; if (i < 0) a.push(rec); else a[i] = rec; }
  save(c); return rec;
}
export const get = (c, id) => coll(c).find((r) => r.id === id);
export function del(c, id) {
  const at = ctx(), a = coll(c), i = a.findIndex((r) => r.id === id); if (i < 0) return null;
  const gone = a.splice(i, 1)[0]; save(c);
  return () => { const d = dataFor(at); if (!d) return false; d[c].splice(Math.min(i, d[c].length), 0, gone); save(c); return true; };
}
export function setPassport(patch, cx) { const d = dataFor(cx); if (!d) return false; if (d.passport !== patch) Object.assign(d.passport, patch); return save('passport'); }
export function setSetting(k, v) { S.settings[k] = v; if (k === 'region') setRegion(v); save('settings'); }

// ---- display preferences (same key and meanings as the planner, so one choice covers both) ----
export const P = { size: 0, theme: 'auto', space: 0, big: 0, motion: 0, simple: 0, read: 0, one: 1, slow: 0 };
function loadPrefs() { const sp = parse(lsGet(PREFS), null); if (sp) for (const k in sp) P[k] = sp[k]; applyPrefs(); }
export function setPref(k, v) { P[k] = v; lsSet(PREFS, JSON.stringify(P)); applyPrefs(); emit('prefs'); }
export function applyPrefs() {
  const d = document.documentElement;
  d.dataset.size = P.size; d.dataset.space = P.space; d.dataset.big = P.big; d.dataset.motion = P.motion; d.dataset.easy = S.settings.easy ? 1 : 0;
  let th = P.theme;
  if (th === 'auto') th = window.matchMedia && matchMedia('(prefers-contrast: more)').matches ? 'contrast' : window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'standard';
  d.dataset.theme = th;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', th === 'dark' ? '#051319' : th === 'contrast' ? '#000000' : '#0E2B38');
}

// ---- one-time copy of the lists kept by the planner's earlier hub. The original key is left untouched. ----
function migrateLegacy() {
  if (S.migrated.ttgp_health) return;
  const o = parse(lsGet(LEGACY), null);
  if (!isObj(o)) return;
  const d = S.data.me, A = (k) => (Array.isArray(o[k]) ? o[k].filter(isObj) : []);
  const mk = (r, x) => Object.assign({ id: rid(), t: Date.parse((r.d || todayISO()) + 'T12:00:00') || Date.now(), u: Date.now(), src: 'me' }, x);
  // the same list item is never copied twice (a backup from the earlier version can be restored more than once)
  const sig = (x) => JSON.stringify(Object.assign({}, x, { id: 0, u: 0 }));
  let n = 0; const push = (c, x) => { const s = sig(x); if (d[c].some((y) => sig(y) === s)) return; d[c].push(x); n++; };
  if (typeof o.region === 'string' && o.region) S.settings.region = o.region;
  A('meds').forEach((r) => push('meds', mk(r, { name: r.name || '', dose: r.dose || '', freq: '', when: r.when || '', why: r.why || '', kind: '', status: 'current' })));
  A('track').forEach((r) => { const kind = legacyKind(r.kind); push('readings', mk(r, Object.assign({ kind, date: r.d || '', note: r.note || '' }, legacyReading(kind, r.val)))); });
  A('well').forEach((r) => { const m = /^\s*([1-5])(?![\d.,])/.exec(String(r.mood || '')); push('readings', mk(r, { kind: 'mood', date: r.d || '', v: m ? Number(m[1]) : null, text: String(r.mood || ''), note: [r.sleep ? 'Slept ' + r.sleep : '', r.note || ''].filter(Boolean).join('. ') })); });
  A('labs').forEach((r) => push('labs', mk(r, { name: r.test || '', result: r.res || '', range: r.range || '', date: r.d || '', note: r.note || '' })));
  A('plan').forEach((r) => push('tasks', mk(r, { text: r.task || '', due: r.by || '', done: !!r.done })));
  A('rec').forEach((r) => push('docs', mk(r, { title: r.doc || '', from: r.from || '', date: r.when || '', where: r.where || '' })));
  A('cond').forEach((r) => push('conditions', mk(r, { name: r.name || '', since: r.since || '', helps: r.helps || '', review: r.review || '', status: 'ongoing' })));
  A('fam').forEach((r) => push('family', mk(r, { who: r.who || '', what: r.what || '', age: r.age || '', note: r.note || '' })));
  A('prev').forEach((r) => push('prevent', mk(r, { what: r.what || '', last: r.last || '', next: r.next || '', note: r.note || '' })));
  A('cost').forEach((r) => push('costs', mk(r, { item: r.item || '', amount: r.amt || '', claim: r.claim || '', date: r.d || '', note: r.note || '' })));
  A('cal').forEach((r) => push('appts', mk(r, { title: r.title || '', date: r.date || '', time: r.time || '', where: r.where || '', type: '' })));
  if (o.pass && typeof o.pass === 'object') {
    const p = o.pass, q = d.passport;
    if (p.name) q.name = p.name; if (p.lang) q.languages = p.lang; if (p.allergies) q.allergyNote = p.allergies; if (p.conds) q.conditionNote = p.conds;
    if (p.meds) q.medNote = p.meds; if (p.blood) q.blood = p.blood; if (p.ec) q.contacts = [{ name: p.ec, phone: '', rel: '' }]; if (p.notes) q.notes = p.notes;
    if (p.name && !S.profiles[0].name) S.profiles[0].name = p.name;
    n++;
  }
  S.migrated.ttgp_health = { on: todayISO(), items: n };
  if (n) { S.settings.onboarded = 1; lsSet(KEY, JSON.stringify(S)); }
}
function legacyKind(k) { return ({ 'Blood pressure': 'bp', Weight: 'weight', 'Sleep (hours)': 'sleep', 'Mood (1 to 5)': 'mood5', 'Pain (1 to 5)': 'pain5', Temperature: 'temp', 'Blood sugar': 'glucose' })[k] || 'other'; }
// Readings in the earlier version were free text ("80 kg", "120/80", "98.6 F"). A number is taken from one only when its
// unit is certain. Anything else keeps the words exactly as typed and is shown that way: a unit is never guessed.
function legacyReading(kind, val) {
  const s = String(val == null ? '' : val).trim(), out = { text: s }; let m;
  const N = '(\\d+(?:[.,]\\d+)?)', num = (x) => parseFloat(x.replace(',', '.'));
  if (kind === 'bp') { m = /^(\d{2,3})\s*(?:\/|over)\s*(\d{2,3})(?:\s*mm\s*hg)?$/i.exec(s); if (m) { out.v = Number(m[1]); out.v2 = Number(m[2]); } }
  else if (kind === 'weight') { m = new RegExp('^' + N + '\\s*(kgs?|kilos?|kilograms?|lbs?|pounds?|st|stone)\\.?$', 'i').exec(s); if (m) { const u = m[2].charAt(0).toLowerCase(); out.v = num(m[1]); out.unit = u === 'k' ? 'kg' : u === 's' ? 'st' : 'lb'; } }
  else if (kind === 'temp') { m = new RegExp('^' + N + '\\s*(?:°|degrees?)?\\s*(c|f|celsius|centigrade|fahrenheit)$', 'i').exec(s); if (m) { out.v = num(m[1]); out.unit = m[2].charAt(0).toLowerCase() === 'f' ? '°F' : '°C'; } }
  else if (kind === 'glucose') { m = new RegExp('^' + N + '\\s*(mmol(?:\\/l)?|mg(?:\\/dl)?)$', 'i').exec(s); if (m) { out.v = num(m[1]); out.unit = m[2].toLowerCase().indexOf('mmol') === 0 ? 'mmol/L' : 'mg/dL'; } }
  else if (kind === 'sleep') { m = new RegExp('^' + N + '\\s*(?:h|hrs?|hours?)?$', 'i').exec(s); if (m && num(m[1]) <= 24) { out.v = num(m[1]); out.unit = 'hours'; } }
  else if (kind === 'mood5' || kind === 'pain5') { m = /^([1-5])(?:\s*(?:\/|out of)\s*5)?$/i.exec(s); if (m) { out.v = Number(m[1]); out.unit = 'out of 5'; } }
  return out;
}

// ---- the planner's saved past notes, read-only here. The example never shows the person's real ones. ----
export function plannerHistory(pid) { if (demo) return []; const a = parse(pGet('ttgp_hist' + plannerSuffix(pid || S.active)), []); return Array.isArray(a) ? a.filter(isObj) : []; }
export function plannerHasDraft(pid) { if (demo) return false; const s = pGet('ttgp_draft' + plannerSuffix(pid || S.active)); return !!s && s.length > 40; }

// ---- fictional example: held in memory only. Health notes are never written while it is open (display settings still are). ----
export function enterDemo(data) { if (demo) return; real = S; demo = true; epoch++; S = normalise(data); setRegion(S.settings.region); applyPrefs(); emit('demo'); }
// Leaving re-reads what is stored, so anything another tab saved while the example was open is not overwritten.
export function leaveDemo() { if (!demo) return; const kept = real; real = null; demo = false; epoch++; if (!lockKey && storageOK && lsGet(KEY)) load(); else { S = kept; setRegion(S.settings.region); applyPrefs(); } emit('demo'); }

// ---- privacy dashboard: what is stored, export, import, delete ----
const OURS = (k) => k === KEY || k.indexOf('ttgp_') === 0 || k.indexOf('tth_') === 0;
export function storedKeys() { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (OURS(k)) out.push(k); } } catch (e) { /* none */ } return out.sort(); }
export function storageReport() {
  return storedKeys().map((k) => { const v = lsGet(k) || ''; return { key: k, bytes: v.length * 2, what: describeKey(k) }; });
}
function describeKey(k) {
  if (k === KEY) return 'Your health notes in Taylor Tailored Health (all profiles)';
  if (k === UNREAD) return 'A copy of saved notes that could not be read, kept in case they can be recovered';
  if (k === LOCKED) return 'Your health notes, encrypted with your passphrase (all profiles)';
  if (k === PUB) return 'Region and which person is open, so My GP Notes matches while the notebook is locked (no names or notes)';
  if (k === PLOCK) return 'Your My GP Notes appointment notes, encrypted with your passphrase';
  if (k === PUNREAD) return 'An encrypted copy of appointment notes that could not be opened, kept in case it can be recovered';
  if (k === PREFS) return 'Display settings (text size, colours)';
  if (k === LEGACY) return 'Lists from the earlier version';
  if (k.indexOf('ttgp_draft') === 0) return 'Appointment notes in progress (My GP Notes)';
  if (k.indexOf('ttgp_hist') === 0) return 'Past appointment notes you chose to keep (My GP Notes)';
  if (k === 'ttgp_save') return 'Whether My GP Notes saves as you go';
  return 'Other setting';
}
// A backup made while the notebook is open holds the notes themselves, so it does not depend on the lock's passphrase. (Give the backup its own passphrase.)
export function exportAll() { const ls = {}; storedKeys().forEach((k) => { if (k !== LOCKED && k !== PUB && k !== PLOCK && k !== PUNREAD) ls[k] = lsGet(k); }); if (lockKey) { ls[KEY] = JSON.stringify(S); Object.assign(ls, mirrorGet()); } return { app: 'Taylor Tailored Health', v: 2, exported: new Date().toISOString(), ls }; }
// Restoring replaces what is on this device. Nothing is written until the file has been checked, and if the device
// runs out of room part-way, everything is put back as it was. The result carries an undo for the same session.
export function importAll(o) {
  const BAD = 'That file does not look like a Taylor Tailored Health backup.';
  const DAMAGED = 'The notes inside that file are damaged and could not be read. Nothing on this device was changed.';
  if (!isObj(o)) return { error: BAD };
  const next = {}; let full = false, lists = false;
  if (o.v === 2 && isObj(o.ls)) {
    Object.keys(o.ls).forEach((k) => { if (OURS(k) && typeof o.ls[k] === 'string') next[k] = o.ls[k]; });
    if (!Object.keys(next).length) return { error: BAD };
    full = true;
  } else if (isObj(o.S) || isObj(o.health) || Array.isArray(o.hist)) { // a backup made by the earlier My GP Notes planner
    if (isObj(o.S)) next.ttgp_draft = JSON.stringify({ t: Date.now(), S: o.S });
    if (Array.isArray(o.hist)) next.ttgp_hist = JSON.stringify(o.hist);
    if (isObj(o.health)) { next[LEGACY] = JSON.stringify(o.health); lists = true; }
  } else return { error: BAD };
  if (own(next, KEY)) { // check the notebook itself before anything on this device is touched
    let p = null; try { p = JSON.parse(next[KEY]); } catch (e) { p = null; }
    if (!looksLikeNotes(p)) return { error: DAMAGED };
    try { const n = normalise(p); if (n !== p) return { error: DAMAGED }; next[KEY] = JSON.stringify(n); } catch (e) { return { error: DAMAGED }; }
  }
  const before = {}; storedKeys().forEach((k) => { before[k] = lsGet(k); });
  const apply = (map, replaceAll) => {
    let ok = true;
    if (replaceAll) storedKeys().forEach((k) => { if (!own(map, k)) { try { localStorage.removeItem(k); } catch (e) { ok = false; } } });
    Object.keys(map).forEach((k) => { if (map[k] != null && !lsSet(k, map[k])) ok = false; });
    return ok;
  };
  // with the lock on, restored notes are sealed again straight away, and an undo reopens the sealed copy
  const reload = () => { demo = false; real = null; epoch++; const k = lockKey; load(); if (k && needUnlock) openLocked().then(() => plannerOpen(true)).then(() => emit('import')); else if (k && !needUnlock) { sealNow().then(() => { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } return plannerOpen(true); }); } emit('import'); };
  // lists from the earlier version are copied into the notebook again (the copy skips anything already there)
  if (lists) { const s = parse(lsGet(KEY), null); if (isObj(s) && isObj(s.migrated) && s.migrated.ttgp_health) { delete s.migrated.ttgp_health; next[KEY] = JSON.stringify(s); } }
  if (!apply(next, full)) { apply(before, true); reload(); return { error: 'There was not enough room on this device to restore that file. Nothing was changed.' }; }
  reload();
  return { error: '', full, undo: () => { const ok = apply(before, true); reload(); return ok; } };
}
export function wipeAll() { storedKeys().forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }); ssSet(ACTIVE, null); ssSet(SKEY, null); mirrorClear(); lockKey = null; lockSalt = null; needUnlock = false; demo = false; real = null; epoch++; loadProblem = false; S = blankState(); setRegion('uk'); Object.assign(P, { size: 0, theme: 'auto', space: 0, big: 0, motion: 0, simple: 0, read: 0, one: 1, slow: 0 }); applyPrefs(); emit('wipe'); }
export function wipeColl(c) { const at = ctx(), a = coll(c); const old = a.splice(0, a.length); save(c); return () => { const d = dataFor(at); if (!d) return false; d[c].push(...old); save(c); return true; }; }
export function counts(pid) { const d = S.data[pid || S.active], o = {}; let n = 0; COLLS.forEach((c) => { o[c] = d[c].length; n += d[c].length; }); o.total = n + (Object.keys(d.passport).length ? 1 : 0); return o; }

// ---- encrypted backup file: AES-GCM with a key derived from a passphrase (PBKDF2, SHA-256, 250,000 rounds). Same format as the planner. ----
const b64e = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
const b64d = (s) => { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };
const keyFor = (pass, salt) => crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']).then((k) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']));
export async function encryptJSON(obj, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await keyFor(pass, salt); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(obj)));
  return JSON.stringify({ enc: 1, salt: b64e(salt), iv: b64e(iv), data: b64e(new Uint8Array(ct)) });
}
export async function decryptJSON(o, pass) {
  const k = await keyFor(pass, b64d(o.salt)); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(o.iv) }, k, b64d(o.data));
  return JSON.parse(new TextDecoder().decode(pt));
}
export const canEncrypt = () => !!(window.crypto && crypto.subtle);

// ---- My GP Notes under the lock ----
// With the lock on, the planner's appointment notes (in progress and kept) are sealed in one item, like the notebook.
// An unlocked tab works from its own copy in session storage, which the browser drops when the tab closes.
const PLOCK = 'ttgp_locked', PUNREAD = 'tth_gp_unreadable', PMIR = 'ttgpm:', PMON = 'ttgpm_on', PDIRTY = 'ttgpm_dirty', ACT = 'tth_act';
const plannerSens = (k) => typeof k === 'string' && (k.indexOf('ttgp_draft') === 0 || k.indexOf('ttgp_hist') === 0);
function pGet(k) { return lockKey ? ssGet(PMIR + k) : lsGet(k); }
function plainPlanner() { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (plannerSens(k)) o[k] = localStorage.getItem(k); } } catch (e) { /* none */ } return o; }
function mirrorKeys() { const a = []; try { for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); if (k && k.indexOf(PMIR) === 0) a.push(k); } } catch (e) { /* none */ } return a; }
function mirrorGet() { const o = {}; mirrorKeys().forEach((k) => { const v = ssGet(k); if (v != null) o[k.slice(PMIR.length)] = v; }); return o; }
function mirrorClear() { mirrorKeys().forEach((k) => ssSet(k, null)); ssSet(PMON, null); ssSet(PDIRTY, null); }
function mirrorSet(map) { mirrorKeys().forEach((k) => ssSet(k, null)); Object.keys(map).forEach((k) => ssSet(PMIR + k, map[k])); ssSet(PMON, '1'); ssSet(PDIRTY, null); }
async function plannerSeal(map) { const box = await seal(JSON.stringify(map)); return lsSet(PLOCK, JSON.stringify({ v: 1, iv: box.iv, data: box.data })); }
// Write this tab's copy to the sealed item if it has changes that have not reached it yet.
async function plannerSync() { if (!lockKey || !ssGet(PMON) || !ssGet(PDIRTY)) return true; try { if (await plannerSeal(mirrorGet())) { ssSet(PDIRTY, null); return true; } } catch (e) { /* stays marked */ } return false; }
// Bring this tab's copy up to date. Readable planner notes found on the device (from before the lock, or a restored
// backup) are sealed and the readable copies removed. plainWins: a restore replaces what was sealed.
async function plannerOpen(plainWins) {
  if (!lockKey) return false;
  try {
    let map = {};
    if (ssGet(PMON) && ssGet(PDIRTY) && !plainWins) map = mirrorGet(); // this tab was closed or moved on before its last change was sealed
    else { const box = parse(lsGet(PLOCK), null); if (isObj(box)) { try { const o = JSON.parse(await unseal(box)); if (isObj(o)) Object.keys(o).forEach((k) => { if (plannerSens(k) && typeof o[k] === 'string') map[k] = o[k]; }); } catch (e) { if (lsGet(PUNREAD) == null) lsSet(PUNREAD, lsGet(PLOCK)); } } }
    const plain = plainPlanner(), had = Object.keys(plain);
    if (plainWins) Object.assign(map, plain); else had.forEach((k) => { if (!own(map, k)) map[k] = plain[k]; });
    const changed = had.length || ssGet(PDIRTY) || (plainWins && lsGet(PLOCK) != null);
    if (changed) { if (await plannerSeal(map)) had.forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }); }
    mirrorSet(map); return true;
  } catch (e) { ssSet(PMON, '1'); return false; }
}
// Turning the lock off: readable copies are written first, and the sealed item removed only if every one was stored.
async function plannerClose() {
  await plannerOpen(false); const map = mirrorGet(); let ok = true;
  Object.keys(map).forEach((k) => { if (!lsSet(k, map[k])) ok = false; });
  if (!ok) { Object.keys(map).forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }); return false; }
  try { localStorage.removeItem(PLOCK); } catch (e) { /* ignore */ }
  mirrorClear(); return true;
}
// ---- automatic lock ----
export const AUTO_CHOICES = [5, 15, 30, 60, 0]; // minutes; 0 is never
export function autoLockMin() { const n = Number(S.settings.autoLock); return AUTO_CHOICES.includes(n) ? n : 15; }
const autoLockMs = () => autoLockMin() * 60000;
export function touch() { if (lockKey) ssSet(ACT, String(Date.now())); }
export function idleTooLong() { if (!lockKey) return false; const lim = autoLockMs(), last = Number(ssGet(ACT)) || 0; return !!lim && !!last && Date.now() - last > lim; }

// ---- the lock itself ----
const lockKeyFor = (pass, salt) => crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']).then((k) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']));
// seal and open short strings (the notebook, and each photo) with the lock's key
export async function seal(text) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, lockKey, new TextEncoder().encode(text)); return { iv: b64e(iv), data: b64e(new Uint8Array(ct)) }; }
export async function unseal(o) { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(o.iv) }, lockKey, b64d(o.data)); return new TextDecoder().decode(pt); }
async function sealNow() {
  const snap = JSON.stringify(S), pub = JSON.stringify({ region: S.settings.region, active: S.active, ids: S.profiles.map((p) => p.id), auto: autoLockMin() });
  const box = await seal(snap); const ok = lsSet(LOCKED, JSON.stringify({ v: 1, salt: b64e(lockSalt), iv: box.iv, data: box.data })); lsSet(PUB, pub);
  lastSaveFailed = !ok; if (ok) askPersist(); else emit('savefail'); return ok;
}
// saves queue up so that two quick changes can never be written out of order
function sealSoon() { writing = writing.then(sealNow, sealNow).catch(() => { lastSaveFailed = true; emit('savefail'); }); return writing; }
export const settled = () => writing; // resolves when the last save has reached storage
async function stash() { try { ssSet(SKEY, b64e(new Uint8Array(await crypto.subtle.exportKey('raw', lockKey)))); } catch (e) { /* asks again next page instead */ } }
async function openLocked() {
  const box = parse(lsGet(LOCKED), null); if (!isObj(box) || !lockKey) return false;
  let o = null; try { o = JSON.parse(await unseal(box)); } catch (e) { return false; }
  try { const n = normalise(o); if (n !== o) return false; S = n; } catch (e) { return false; }
  lockSalt = b64d(box.salt); needUnlock = false;
  // notes typed into an older copy of this app while the notebook was locked are kept aside, never merged or dropped
  const stray = lsGet(KEY); if (stray) { if (lsGet(UNREAD) == null) lsSet(UNREAD, stray); try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
  const mine = ssGet(ACTIVE); if (mine && S.profiles.some((p) => p.id === mine)) S.active = mine;
  const before = JSON.stringify(S.migrated); migrateLegacy(); if (JSON.stringify(S.migrated) !== before) sealSoon();
  setRegion(S.settings.region); loadPrefs(); return true;
}
// Open with the passphrase. False means the passphrase is wrong (or the stored notes are damaged): nothing is changed.
export async function unlock(pass) {
  const box = parse(lsGet(LOCKED), null); if (!isObj(box) || typeof box.salt !== 'string') return false;
  try { lockKey = await lockKeyFor(pass, b64d(box.salt)); } catch (e) { lockKey = null; return false; }
  if (!(await openLocked())) { lockKey = null; return false; }
  epoch++; await stash(); await plannerOpen(false); ssSet(ACT, String(Date.now())); emit('lock'); return true;
}
// Coming back to the page in the same tab: use the key this tab already holds.
export async function resume() {
  const raw = ssGet(SKEY); if (!raw || !needUnlock) return false;
  try { lockKey = await crypto.subtle.importKey('raw', b64d(raw), { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']); } catch (e) { lockKey = null; return false; }
  if (!(await openLocked())) { lockKey = null; ssSet(SKEY, null); return false; }
  // left alone for longer than the automatic lock allows (a closed laptop, a phone put down): ask again
  const last = Number(ssGet(ACT)) || 0, lim = autoLockMs(); if (lim && last && Date.now() - last > lim) { await plannerOpen(false); await lockNow(); return false; }
  epoch++; await plannerOpen(false); return true;
}
// Is this the passphrase? Checked against the sealed notes; nothing is changed.
export async function verify(pass) {
  await writing; const box = parse(lsGet(LOCKED), null); if (!isObj(box)) return false;
  try { const k = await lockKeyFor(pass, b64d(box.salt)); await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(box.iv) }, k, b64d(box.data)); return true; } catch (e) { return false; }
}
// Turn the lock on: the notebook is sealed first, and the readable copy is removed only once the sealed one is safely stored.
export async function enableLock(pass) {
  if (demo || needUnlock || lockKey || !canEncrypt()) return false;
  lockSalt = crypto.getRandomValues(new Uint8Array(16));
  try { lockKey = await lockKeyFor(pass, lockSalt); if (!(await sealNow())) throw new Error('store'); } catch (e) { lockKey = null; lockSalt = null; try { localStorage.removeItem(LOCKED); localStorage.removeItem(PUB); } catch (x) { /* ignore */ } return false; }
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  await stash(); await plannerOpen(false); ssSet(ACT, String(Date.now())); emit('lock'); return true;
}
// Turn it off: the readable copy is written first, and the sealed one removed only if that worked.
export async function disableLock() {
  if (!lockKey || needUnlock) return false; await writing;
  if (!lsSet(KEY, JSON.stringify(S))) return false;
  if (!(await plannerClose())) { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } return false; }
  try { localStorage.removeItem(LOCKED); localStorage.removeItem(PUB); } catch (e) { /* ignore */ }
  lockKey = null; lockSalt = null; ssSet(SKEY, null); emit('lock'); return true;
}
// Lock now: this tab forgets the key and everything it had open.
export async function lockNow() { if (!lockKey) return; await writing; await plannerSync(); mirrorClear(); lockKey = null; ssSet(SKEY, null); needUnlock = true; demo = false; real = null; epoch++; S = blankState(); emit('lock'); }

// Another tab (or the planner) changed storage: pick the change up instead of overwriting it.
// The person this tab has open stays as it is. Only a change to the notebook itself is passed on.
export function watchOtherTabs(cb) {
  window.addEventListener('storage', (e) => {
    if (demo || !e.key || !OURS(e.key)) return;
    if (e.key === PREFS) { loadPrefs(); return; }
    if (e.key === PLOCK) { if (lockKey && e.newValue && !ssGet(PDIRTY)) plannerOpen(false).then(() => cb('planner')); return; }
    if (e.key === LOCKED) { // another tab turned the lock on or off, or saved while locked
      if (!e.newValue) { if (lockKey || needUnlock) { lockKey = null; lockSalt = null; ssSet(SKEY, null); epoch++; load(); cb(KEY); } return; }
      if (!lockKey) { needUnlock = true; epoch++; S = blankState(); cb('lock'); return; }
      const mine = S.active; openLocked().then((ok) => { if (!ok) { lockKey = null; needUnlock = true; S = blankState(); cb('lock'); return; } if (S.profiles.some((p) => p.id === mine)) S.active = mine; cb(KEY); });
      return;
    }
    if (e.key !== KEY || lockKey || needUnlock) return;
    const mine = S.active; let o = null; try { o = e.newValue ? JSON.parse(e.newValue) : null; } catch (x) { o = null; }
    try { S = normalise(o); } catch (x) { S = blankState(); }
    if (S.profiles.some((p) => p.id === mine)) S.active = mine; else { S.active = 'me'; ssSet(ACTIVE, 'me'); }
    setRegion(S.settings.region); cb(e.key);
  });
}
