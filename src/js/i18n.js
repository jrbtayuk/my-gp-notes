// Text and regional settings. Every interface string passes through t(), keyed by its English source,
// so a reviewed language pack can be dropped in later without touching the views.
// Region is always chosen by the person, never guessed from their location.
// `s` is the short country name shown beside the emergency number, so nobody mistakes another country's number for theirs.

export const REGIONS = {
  uk: { s: 'UK', n: 'United Kingdom', em: '999', tel: '999', gp: 'GP', er: 'A&E', locale: 'en-GB', weight: 'kg', temp: 'C', glucose: 'mmol/L', surgery: 'GP surgery' },
  us: { s: 'US', n: 'United States', em: '911', tel: '911', gp: 'primary care doctor', er: 'emergency room', locale: 'en-US', weight: 'lb', temp: 'F', glucose: 'mg/dL', surgery: 'doctor’s office' },
  ca: { s: 'Canada', n: 'Canada', em: '911', tel: '911', gp: 'family doctor', er: 'emergency department', locale: 'en-CA', weight: 'kg', temp: 'C', glucose: 'mmol/L', surgery: 'doctor’s office' },
  au: { s: 'Australia', n: 'Australia', em: '000', tel: '000', gp: 'GP', er: 'emergency department', locale: 'en-AU', weight: 'kg', temp: 'C', glucose: 'mmol/L', surgery: 'GP clinic' },
  nz: { s: 'NZ', n: 'New Zealand', em: '111', tel: '111', gp: 'GP', er: 'emergency department', locale: 'en-NZ', weight: 'kg', temp: 'C', glucose: 'mmol/L', surgery: 'GP clinic' },
  ie: { s: 'Ireland', n: 'Ireland', em: '999 or 112', tel: '112', gp: 'GP', er: 'emergency department', locale: 'en-IE', weight: 'kg', temp: 'C', glucose: 'mmol/L', surgery: 'GP surgery' },
  eu: { s: 'EU', n: 'European Union', em: '112', tel: '112', gp: 'family doctor', er: 'emergency department', locale: 'en-IE', weight: 'kg', temp: 'C', glucose: 'mmol/L', surgery: 'doctor’s office' },
  in: { s: 'India', n: 'India', em: '112', tel: '112', gp: 'doctor', er: 'emergency department', locale: 'en-IN', weight: 'kg', temp: 'C', glucose: 'mg/dL', surgery: 'clinic' },
  sg: { s: 'Singapore', n: 'Singapore', em: '995', tel: '995', gp: 'doctor', er: 'emergency department', locale: 'en-SG', weight: 'kg', temp: 'C', glucose: 'mmol/L', surgery: 'clinic' },
  jp: { s: 'Japan', n: 'Japan', em: '119', tel: '119', gp: 'doctor', er: 'emergency department', locale: 'en-GB', weight: 'kg', temp: 'C', glucose: 'mg/dL', surgery: 'clinic' },
  kr: { s: 'South Korea', n: 'South Korea', em: '119', tel: '119', gp: 'doctor', er: 'emergency department', locale: 'en-GB', weight: 'kg', temp: 'C', glucose: 'mg/dL', surgery: 'clinic' },
  xx: { s: '', n: 'Somewhere else', em: 'your local emergency number', tel: '', gp: 'doctor', er: 'emergency department', locale: undefined, weight: 'kg', temp: 'C', glucose: 'mmol/L', surgery: 'clinic' },
};

let regionKey = 'uk';
let dict = null; // { 'English source': 'translation' } when a reviewed pack is loaded
export const setRegion = (k) => { regionKey = REGIONS[k] ? k : 'uk'; };
export const region = () => REGIONS[regionKey];
export const regionId = () => regionKey;
export const setDict = (d) => { dict = d; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// t('Tell your {gp}') -> regional wording. {Gp} gives a capitalised form for sentence starts.
export function t(s, vars) {
  const r = region();
  let out = (dict && dict[s]) || s;
  if (out.indexOf('{') < 0) return out;
  return out.replace(/\{(\w+)\}/g, (m, k) => {
    if (vars && vars[k] != null) return vars[k];
    if (k === 'gp') return r.gp;
    if (k === 'Gp') return cap(r.gp);
    if (k === 'er') return r.er;
    if (k === 'em') return r.em;
    if (k === 'surgery') return r.surgery;
    return m;
  });
}

// ---- dates. Stored as 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD', with a leading '~' when the person is not sure. ----
export const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export function dateParts(v) {
  if (!v) return null;
  const approx = v[0] === '~'; const s = approx ? v.slice(1) : v;
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(s); if (!m) return null;
  return { y: +m[1], m: m[2] ? +m[2] : 0, d: m[3] ? +m[3] : 0, approx, p: m[3] ? 'd' : m[2] ? 'm' : 'y' };
}
export function dateKey(v) { // sortable number; missing parts sort to the middle of their period
  const p = dateParts(v); if (!p) return 0;
  return p.y * 10000 + (p.m || 6) * 100 + (p.d || 15);
}
export function fmtDate(v, style) {
  const p = dateParts(v); if (!p) return v ? String(v) : '';
  const loc = region().locale;
  let out;
  try {
    if (p.p === 'y') out = String(p.y);
    else if (p.p === 'm') out = new Date(p.y, p.m - 1, 1).toLocaleDateString(loc, { month: 'long', year: 'numeric' });
    else out = new Date(p.y, p.m - 1, p.d).toLocaleDateString(loc, style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) { out = v; }
  return p.approx ? t('around {d}', { d: out }) : out;
}
export function fmtTime(v) { // 'HH:MM'
  if (!v) return '';
  const m = /^(\d{1,2}):(\d{2})/.exec(v); if (!m) return v;
  try { return new Date(2000, 0, 1, +m[1], +m[2]).toLocaleTimeString(region().locale, { hour: 'numeric', minute: '2-digit' }); } catch (e) { return v; }
}
export function daysUntil(iso) {
  const p = dateParts(iso); if (!p || p.p !== 'd') return null;
  const a = new Date(p.y, p.m - 1, p.d), b = new Date(); b.setHours(0, 0, 0, 0);
  return Math.round((a - b) / 864e5);
}
export function relDay(iso) {
  const n = daysUntil(iso); if (n == null) return '';
  if (n === 0) return t('Today'); if (n === 1) return t('Tomorrow'); if (n === -1) return t('Yesterday');
  if (n > 1 && n < 60) return t('In {n} days', { n }); if (n < 0 && n > -60) return t('{n} days ago', { n: -n });
  return '';
}
export const monthShort = (m) => { try { return new Date(2000, m - 1, 1).toLocaleDateString(region().locale, { month: 'short' }); } catch (e) { return String(m); } };
export const weekdayShort = (iso) => { const p = dateParts(iso); if (!p || !p.d) return ''; try { return new Date(p.y, p.m - 1, p.d).toLocaleDateString(region().locale, { weekday: 'short' }); } catch (e) { return ''; } };
export function joinList(a) { a = a.filter(Boolean); if (a.length < 2) return a.join(''); return a.slice(0, -1).join(', ') + ' ' + t('and') + ' ' + a[a.length - 1]; }
