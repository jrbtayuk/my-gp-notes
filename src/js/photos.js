// Photos the person adds: a passport photo, and photos of a symptom. They are made smaller on the device, kept in this
// browser's own database on the device, and never uploaded. With the passphrase lock on, each one is stored encrypted.
import * as st from './store.js';
import { rid } from './dom.js';

const DB = 'tth-photos', STORE = 'p';
export const MAX_PER_ITEM = 6;
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((ok, no) => { let r; try { r = indexedDB.open(DB, 1); } catch (e) { no(e); return; } r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); }; r.onsuccess = () => { const d = r.result; d.onversionchange = () => { try { d.close(); } catch (e) {} dbp = null; }; ok(d); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
  return dbp.catch((e) => { dbp = null; throw e; });
}
const tx = (mode, fn) => db().then((d) => new Promise((ok, no) => { const t = d.transaction(STORE, mode); const out = fn(t.objectStore(STORE)); t.oncomplete = () => ok(out && 'result' in out ? out.result : undefined); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }));

// Shrink in the browser. Redrawing the picture also drops the hidden details a camera adds, such as where it was taken.
function shrink(file, max) {
  return new Promise((ok, no) => {
    if (!file || !/^image\//.test(file.type || '')) { no(new Error('type')); return; }
    const rd = new FileReader(); rd.onerror = () => no(new Error('read'));
    rd.onload = () => { const img = new Image(); img.onerror = () => no(new Error('decode'));
      img.onload = () => { const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); const w = Math.max(1, Math.round(img.naturalWidth * k)), hh = Math.max(1, Math.round(img.naturalHeight * k));
        const c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); g.drawImage(img, 0, 0, w, hh);
        let out = ''; try { out = c.toDataURL('image/jpeg', 0.82); } catch (e) { out = ''; } if (out.indexOf('data:image/jpeg') !== 0) { no(new Error('encode')); return; } ok({ data: out, w, h: hh }); };
      img.src = rd.result; };
    rd.readAsDataURL(file);
  });
}
const pack = async (data) => (st.hasKey() ? await st.seal(data) : data);
const unpack = async (v) => (typeof v === 'string' ? v : (st.hasKey() ? await st.unseal(v) : null));

// Add one photo for a person. Returns { id, w, h } or throws. Nothing is kept while the example is open.
export async function add(file, pid, max) {
  if (st.isDemo()) throw new Error('demo');
  const p = await shrink(file, max || 1280); const id = 'ph' + rid();
  const data = await pack(p.data); // sealed before the database is touched: a database step cannot wait for anything else
  await tx('readwrite', (s) => s.put({ id, pid, t: Date.now(), data }));
  return { id, w: p.w, h: p.h };
}
export async function get(id) { if (!id) return null; try { const r = await tx('readonly', (s) => s.get(id)); return r && r.data ? await unpack(r.data) : null; } catch (e) { return null; } }
export async function remove(id) { if (!id) return; try { await tx('readwrite', (s) => s.delete(id)); } catch (e) { /* already gone */ } }
const all = () => tx('readonly', (s) => s.getAll()).then((a) => a || []).catch(() => []);
export async function removeFor(pid) { const a = await all(); await Promise.all(a.filter((r) => r.pid === pid).map((r) => remove(r.id))); }
export async function count() { return (await all()).length; }
export async function sizeBytes() { return (await all()).reduce((n, r) => n + (typeof r.data === 'string' ? r.data.length : r.data && r.data.data ? r.data.data.length : 0), 0); }
// Empty the store first (that works even while another tab has the photos open), then close our own
// connection and remove the database. Other tabs close theirs when asked, so nothing is left waiting.
export async function wipe() {
  try { await tx('readwrite', (s) => s.clear()); } catch (e) {}
  try { if (dbp) (await dbp).close(); } catch (e) {}
  dbp = null;
  return new Promise((ok) => { try { const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = () => ok(); } catch (e) { ok(); } });
}
// Backup and restore: photos travel inside the backup file as ordinary pictures.
export async function exportAll() { const a = await all(), out = []; for (const r of a) { const d = r.data ? await unpack(r.data) : null; if (d) out.push({ id: r.id, pid: r.pid, t: r.t, data: d }); } return out; }
export async function replaceAll(list) {
  const before = await exportAll();
  const put = async (items) => { const ready = []; for (const r of items) { if (r && typeof r.id === 'string' && typeof r.data === 'string' && r.data.indexOf('data:image/jpeg') === 0) ready.push({ id: r.id, pid: String(r.pid || 'me'), t: r.t || Date.now(), data: await pack(r.data) }); } await tx('readwrite', (s) => { s.clear(); ready.forEach((x) => s.put(x)); }); };
  await put(Array.isArray(list) ? list : []); return () => put(before);
}
// The lock was turned on or off: store every photo the new way. `read` opens them the old way first.
export async function readAllPlain() { return exportAll(); }
export async function writeAll(items) { for (const r of items) { const d = await pack(r.data); await tx('readwrite', (s) => s.put({ id: r.id, pid: r.pid, t: r.t, data: d })); } }
// photos nobody points at any more (a record deleted, an edit abandoned) are cleared away
export async function sweep() {
  if (st.isDemo() || st.isLocked()) return; const used = {}; const S = st.state();
  Object.keys(S.data).forEach((pid) => { const d = S.data[pid]; if (d.passport && d.passport.photo) used[d.passport.photo] = 1; (d.symptoms || []).forEach((x) => (x.photos || []).forEach((p) => { if (p && p.id) used[p.id] = 1; })); });
  const a = await all(); const old = Date.now() - 6 * 3600 * 1000; // give an open form six hours before its unsaved photos count as abandoned
  await Promise.all(a.filter((r) => !used[r.id] && (r.t || 0) < old).map((r) => remove(r.id)));
}
