// Unit checks of the storage module with stubbed browser globals. Made-up data only. Usage: node tests/unit-store.js
const path = require('path'), os = require('os');
const need = (n) => { try { return require(n); } catch (e) { return require('/opt/npm-tools/node_modules/' + n); } };
const BUNDLE = path.join(os.tmpdir(), 'tth-store-under-test.cjs');
need('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/js/store.js')], bundle: true, format: 'cjs', outfile: BUNDLE, logLevel: 'error' });
function mkStore(init, cap) { const m = new Map(Object.entries(init || {})); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { if (cap && String(v).length > cap) throw new Error('quota'); m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => Array.from(m.keys())[i] || null, get length() { return m.size; }, _m: m }; }
function fresh(ls, ss, cap) {
  global.localStorage = mkStore(ls, cap); global.sessionStorage = mkStore(ss);
  global.document = { documentElement: { dataset: {} }, querySelector: () => null };
  global.window = { matchMedia: null, addEventListener: (t, f) => { global.__storage = f; } }; global.navigator = {};
  delete require.cache[require.resolve(BUNDLE)]; return require(BUNDLE);
}
let pass = 0, fail = 0; const ok = (n, c, d) => { if (c) pass++; else { fail++; console.log('FAIL', n, d === undefined ? '' : JSON.stringify(d).slice(0, 300)); } };

// 1. hostile or broken stored values never throw, and are kept aside
for (const bad of ['{', 'null', '5', '[]', '{"profiles":[null]}', '{"profiles":[{"id":5}]}', '{"profiles":[{"id":"me"}],"data":7}', '{"profiles":[{"id":"me"}],"data":{"me":{"meds":"x","symptoms":[null,3,{"name":"a"}]}}}', '{"profiles":[{"id":"__proto__"},{"id":"constructor"}],"data":{"constructor":{"meds":[{"name":"z"}]}}}']) {
  let st, threw = false; try { st = fresh({ tth_v1: bad }); st.load(); } catch (e) { threw = true; }
  ok('no throw for ' + bad, !threw);
  if (!threw) { const s = st.state(); ok('me exists for ' + bad, s.profiles.some((p) => p.id === 'me') && Array.isArray(s.data.me.meds) && typeof s.data.me.passport === 'object'); st.counts(); }
}
{ const st = fresh({ tth_v1: '{broken' }); st.load(); ok('unreadable copy kept', localStorage.getItem('tth_v1_unreadable') === '{broken' && st.loadFailed()); st.save(); ok('copy survives a save', localStorage.getItem('tth_v1_unreadable') === '{broken'); }
{ const st = fresh({ tth_v1: '{"profiles":[{"id":"me"}],"data":{"me":{"symptoms":[null,3,{"name":"a"}]}}}' }); st.load(); ok('bad records dropped, good kept with an id', st.coll('symptoms').length === 1 && typeof st.coll('symptoms')[0].id === 'string' && !st.loadFailed()); }
{ const st = fresh({ tth_v1: '{"profiles":[null]}' }); st.load(); ok('notes with no usable person are kept aside too', st.loadFailed() && localStorage.getItem('tth_v1_unreadable') === '{"profiles":[null]}'); }
{ const st = fresh({}); st.load(); ok('fresh start is not a problem', !st.loadFailed() && localStorage.getItem('tth_v1_unreadable') === null); }

// 2. carried-over readings: a number only when the unit is certain
{ const legacy = { region: 'uk', track: [
    { d: '2026-12-01', kind: 'Temperature', val: '98.6 F' }, { d: '2026-12-01', kind: 'Temperature', val: '37.2' }, { d: '2026-12-01', kind: 'Blood sugar', val: '126 mg/dL' }, { d: '2026-12-01', kind: 'Blood sugar', val: '5.6' },
    { d: '2026-12-01', kind: 'Weight', val: '11 st 4 lb' }, { d: '2026-12-01', kind: 'Weight', val: '80 kg' }, { d: '2026-12-01', kind: 'Weight', val: '176lbs' }, { d: '2026-12-01', kind: 'Blood pressure', val: '128/82' }, { d: '2026-12-01', kind: 'Blood pressure', val: 'high' },
    { d: '2026-12-01', kind: 'Other', val: 'Peak flow 420 L/min' }, { d: '2026-12-01', kind: 'Sleep (hours)', val: '7.5' }, { d: '2026-12-01', kind: 'Sleep (hours)', val: '6h 30m' }, { d: '2026-12-01', kind: 'Mood (1 to 5)', val: '3' }, { d: '2026-12-01', kind: 'Pain (1 to 5)', val: '4/5' }, { d: '2026-12-01', kind: 'Pain (1 to 5)', val: '9' }],
    well: [{ d: '2026-12-02', mood: '2 – low', sleep: '6', note: 'tired' }] };
  const st = fresh({ ttgp_health: JSON.stringify(legacy) }); st.load(); const r = st.coll('readings'); const g = (i) => { const x = r[i]; return [x.kind, x.v, x.v2, x.unit, x.text]; };
  ok('98.6 F', JSON.stringify(g(0)) === JSON.stringify(['temp', 98.6, undefined, '°F', '98.6 F']), g(0));
  ok('bare temperature has no number', g(1)[1] === undefined && g(1)[4] === '37.2', g(1));
  ok('126 mg/dL', g(2)[1] === 126 && g(2)[3] === 'mg/dL', g(2)); ok('bare glucose has no number', g(3)[1] === undefined, g(3));
  ok('11 st 4 lb kept as typed', g(4)[1] === undefined && g(4)[4] === '11 st 4 lb', g(4)); ok('80 kg', g(5)[1] === 80 && g(5)[3] === 'kg', g(5)); ok('176lbs', g(6)[1] === 176 && g(6)[3] === 'lb', g(6));
  ok('128/82', g(7)[1] === 128 && g(7)[2] === 82, g(7)); ok('bp words kept', g(8)[1] === undefined && g(8)[4] === 'high', g(8));
  ok('other kept as typed', g(9)[0] === 'other' && g(9)[1] === undefined && g(9)[4] === 'Peak flow 420 L/min', g(9));
  ok('sleep 7.5', g(10)[1] === 7.5 && g(10)[3] === 'hours', g(10)); ok('6h 30m kept as typed', g(11)[1] === undefined, g(11));
  ok('mood 1-5 becomes its own earlier-version tracker', g(12)[0] === 'mood5' && g(12)[1] === 3, g(12)); ok('pain 4/5', g(13)[0] === 'pain5' && g(13)[1] === 4, g(13)); ok('pain 9 out of range kept as typed', g(14)[1] === undefined, g(14));
  ok('wellbeing mood', g(15)[0] === 'mood' && g(15)[1] === 2 && g(15)[4] === '2 – low', g(15));
  ok('original list left in place', JSON.parse(localStorage.getItem('ttgp_health')).track.length === 15);
  ok('no region stub written by a save', (st.save(), JSON.parse(localStorage.getItem('ttgp_health')).track.length === 15));
  const n1 = r.length; const st2 = fresh(Object.fromEntries(localStorage._m)); st2.load(); ok('second load copies nothing more', st2.coll('readings').length === n1);
}
{ const st = fresh({}); st.load(); st.setSetting('region', 'us'); ok('no ttgp_health stub is created', localStorage.getItem('ttgp_health') === null); }

// 3. context: saves go to the person the screen was opened for, or nowhere
{ const st = fresh({}); st.load(); const a = st.addProfile({ name: 'Ann' }); st.setActive('me'); const cx = st.ctx(); st.setActive(a);
  const r = st.put('symptoms', { name: 'for me' }, cx); ok('late save lands in the original person', r && st.state().data.me.symptoms.length === 1 && st.state().data[a].symptoms.length === 0);
  ok('tab remembers its person', sessionStorage.getItem('tth_active') === a);
  st.enterDemo({ profiles: [{ id: 'me', name: 'Sam' }], data: { me: { appts: [{ id: 'x1', title: 'demo' }] } } }); const dcx = st.ctx(); const ap = st.coll('appts')[0]; st.leaveDemo();
  ok('example record cannot be written into real notes', st.put('appts', ap, dcx, true) === null && st.state().data.me.appts.length === 0);
  ok('real notes untouched by example', st.state().data.me.symptoms.length === 1);
  st.setActive('me'); const undo = st.del('symptoms', st.coll('symptoms')[0].id); st.setActive(a); ok('undo restores into the original person', undo() === true && st.state().data.me.symptoms.length === 1 && st.state().data[a].symptoms.length === 0);
  st.removeProfile(a); const gone = st.put('meds', { name: 'x' }, { pid: a, ep: cx.ep }); ok('save for a removed person goes nowhere', gone === null);
  ok('update-only put does not insert', st.put('appts', { id: 'nope', title: 'z' }, st.ctx(), true) === null && st.coll('appts').length === 0);
}
// 4. another tab: this tab keeps its own person
{ const st = fresh({}); st.load(); const a = st.addProfile({ name: 'Ann' }); st.setActive(a); let called = 0; st.watchOtherTabs(() => { called++; });
  const other = JSON.parse(localStorage.getItem('tth_v1')); other.active = 'me'; other.data.me.meds.push({ id: 'm1', name: 'Fromothertab' });
  global.__storage({ key: 'tth_v1', newValue: JSON.stringify(other) }); ok('other tab data arrives, person stays', st.state().active === a && st.state().data.me.meds.length === 1 && called === 1);
  global.__storage({ key: 'ttgp_draft', newValue: 'x' }); ok('planner typing does not trigger a redraw', called === 1);
  global.__storage({ key: 'tth_v1', newValue: null }); ok('wipe in another tab gives a blank notebook', st.state().profiles.length === 1 && st.state().active === 'me');
}
// 5. example hides the real planner notes
{ const st = fresh({ ttgp_hist: JSON.stringify([{ t: 1, title: 'real', text: 'my real notes' }]), ttgp_draft: JSON.stringify({ t: 1, S: { a: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' } }) }); st.load();
  ok('real history visible normally', st.plannerHistory().length === 1 && st.plannerHasDraft()); st.enterDemo({ profiles: [{ id: 'me' }] }); ok('hidden in the example', st.plannerHistory().length === 0 && !st.plannerHasDraft()); }
{ // leaving the example re-reads storage, so another tab's save during the example is kept
  const st = fresh({}); st.load(); st.put('meds', { name: 'Mine' }); st.enterDemo({ profiles: [{ id: 'me' }] });
  const other = JSON.parse(localStorage.getItem('tth_v1')); other.data.me.meds.push({ id: 'o1', name: 'Savedelsewhere' }); localStorage.setItem('tth_v1', JSON.stringify(other));
  st.leaveDemo(); ok('leaving the example picks up what another tab saved', st.coll('meds').length === 2); st.put('meds', { name: 'After' }); ok('and a later save keeps it', JSON.parse(localStorage.getItem('tth_v1')).data.me.meds.length === 3);
}
// 6. restore
{ const st = fresh({}); st.load(); st.put('meds', { name: 'Keepme' }); const backup = st.exportAll(); st.put('meds', { name: 'Newer' }); const a = st.addProfile({ name: 'Ann' }); localStorage.setItem('ttgp_draft::' + a, '{"t":1,"S":{}}');
  for (const bad of [null, 5, [], {}, { v: 2 }, { v: 2, ls: {} }, { v: 2, ls: { other: 'x' } }, { v: 2, ls: { tth_v1: '{bad' } }, { v: 2, ls: { tth_v1: '{"profiles":[]}' } }, { v: 2, ls: { tth_v1: 'null' } }, { v: 2, ls: { tth_v1: '{"profiles":[null,{"id":7}]}' } }]) { const before = localStorage.getItem('tth_v1'); let r; try { r = st.importAll(bad); } catch (e) { r = { threw: 1 }; } ok('bad file refused untouched ' + JSON.stringify(bad).slice(0, 40), r && r.error && localStorage.getItem('tth_v1') === before, r); }
  const r = st.importAll(JSON.parse(JSON.stringify(backup))); ok('restore replaces everything', !r.error && r.full && st.coll('meds').length === 1 && st.profiles().length === 1 && localStorage.getItem('ttgp_draft::' + a) === null, r);
  ok('undo of restore brings back the newer notes', r.undo() === true && st.coll('meds').length === 2 && st.profiles().length === 2 && localStorage.getItem('ttgp_draft::' + a) !== null);
}
{ // not enough room: nothing changes
  const st = fresh({}, undefined, 900); st.load(); st.put('meds', { name: 'Small' }); ok('small save fits', !st.saveFailed()); const before = localStorage.getItem('tth_v1'); const big = { v: 2, ls: { tth_v1: JSON.stringify({ profiles: [{ id: 'me' }], data: { me: { meds: [{ id: 'a', name: 'x'.repeat(3000) }] } } }), ttgp_prefs: '{}' } };
  const r = st.importAll(big); ok('quota failure rolls back', r.error && /room/.test(r.error) && localStorage.getItem('tth_v1') === before && st.coll('meds')[0].name === 'Small', r);
}
{ // a backup from the earlier planner: draft in the planner's own shape, lists copied once
  const st = fresh({}); st.load(); const v1 = { v: 1, S: { ticks: { back: 1 }, text: 'old notes' }, hist: [{ t: 5, title: 'Old', text: 'kept' }], health: { meds: [{ d: '2026-11-01', name: 'Oldmed', dose: '5 mg' }] } };
  const r = st.importAll(v1); const d = JSON.parse(localStorage.getItem('ttgp_draft')); ok('planner draft restored in its own shape', !r.error && d && d.S && d.S.text === 'old notes' && typeof d.t === 'number', d);
  ok('lists copied into the notebook', st.coll('meds').length === 1 && st.coll('meds')[0].name === 'Oldmed'); st.importAll(v1); ok('restoring the same old backup twice does not duplicate', st.coll('meds').length === 1, st.coll('meds').length);
}
{ const st = fresh({}); st.load(); st.put('meds', { name: 'A' }); st.wipeAll(); ok('wipe clears storage and the tab choice', localStorage.length === 0 && sessionStorage.getItem('tth_active') === null && st.coll('meds').length === 0); }
console.log('unit-store: ' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
