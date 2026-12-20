// Screens for photos: adding them to a symptom or the health passport, and showing them.
import * as st from './store.js';
import * as ph from './photos.js';
import { h, clear, icon, toast, dialog, nid } from './dom.js';
import { t, fmtDate, todayISO } from './i18n.js';

const WHY = { demo: 'Photos cannot be added in the example.', type: 'That file is not a picture this device can read. Try a JPEG or PNG photo.', decode: 'That picture could not be opened on this device. Try another photo.', read: 'That picture could not be opened on this device. Try another photo.' };
const fail = (e) => toast(t(WHY[e && e.message] || 'The photo could not be saved on this device. Storage may be full or blocked.'));
// a hidden file input behind a real button. No "capture" is set, so the phone offers both the camera and the photo library
function picker(label, ic, cls, onFile, multiple) {
  const inp = h('input', { type: 'file', accept: 'image/*', class: 'sr', tabindex: '-1', 'aria-hidden': 'true', onchange: async () => { const files = Array.from(inp.files || []); inp.value = ''; for (const f of files) await onFile(f); } });
  if (multiple) inp.multiple = true;
  return h('span', { class: 'ph-pick' }, inp, h('button', { class: 'btn ' + (cls || 'sec'), type: 'button', onclick: () => inp.click() }, icon(ic), label));
}
// one picture, filled in when it has been read from the device
function pic(id, alt, cls) {
  const img = h('img', { class: cls || '', alt, decoding: 'async' }); const box = h('span', { class: 'ph-img loading' }, img);
  ph.get(id).then((d) => { if (d) { img.src = d; box.classList.remove('loading'); } else { box.classList.remove('loading'); box.classList.add('gone'); box.append(h('span', { class: 'small muted' }, t('Photo not on this device'))); } });
  return box;
}
export function viewPhoto(id, title, cap) {
  dialog(title || t('Photo'), [h('div', { class: 'ph-full' }, pic(id, cap || title || t('Photo'))), cap ? h('p', { class: 'small muted' }, cap) : null]);
}
export const photoCaption = (p) => [p.date ? fmtDate(p.date) : '', p.note || ''].filter(Boolean).join(', ');

// ---- photos on a symptom (form) ----
export function photosControl(f, rec, ch) {
  const pid = st.state().active; if (!Array.isArray(rec.photos)) rec.photos = [];
  const grid = h('div', { class: 'ph-grid' }), status = h('p', { class: 'small', role: 'status' }), id = nid();
  const draw = () => {
    clear(grid);
    rec.photos.forEach((p, i) => {
      const note = h('input', { class: 'in', type: 'text', value: p.note || '', maxlength: '80', 'aria-label': t('Note for photo {n}', { n: i + 1 }), placeholder: t('Add a note'), oninput: () => { p.note = note.value; ch(); } });
      grid.append(h('div', { class: 'ph-card' },
        h('button', { class: 'ph-thumb', type: 'button', 'aria-label': t('Open photo {n} larger', { n: i + 1 }), onclick: () => viewPhoto(p.id, t('Photo {n}', { n: i + 1 }), photoCaption(p)) }, pic(p.id, '')),
        h('div', { class: 'stack-sm grow' }, h('span', { class: 'small muted' }, t('Added {d}', { d: fmtDate(p.date || todayISO()) })), note,
          h('button', { class: 'btn sm danger', type: 'button', onclick: () => { rec.photos.splice(i, 1); ch(); draw(); status.textContent = t('Photo removed. It is deleted from this device when you save.'); } }, icon('trash-2'), t('Remove')))));
    });
    add.hidden = rec.photos.length >= ph.MAX_PER_ITEM;
    full.hidden = !add.hidden;
  };
  const add = picker(t('Add a photo'), 'camera', 'sec', async (file) => {
    if (rec.photos.length >= ph.MAX_PER_ITEM) return; status.textContent = t('Making the photo smaller…');
    try { const r = await ph.add(file, pid); rec.photos.push({ id: r.id, date: todayISO(), note: '' }); ch(); draw(); status.textContent = t('Photo added. Choose Save to keep it.'); } catch (e) { status.textContent = ''; fail(e); }
  }, true);
  const full = h('p', { class: 'small muted', hidden: true }, t('That is the most photos one symptom can hold ({n}).', { n: ph.MAX_PER_ITEM }));
  draw();
  return h('div', { class: 'field', role: 'group', 'aria-labelledby': id }, h('span', { class: 'lab', id }, t(f.label), h('span', { class: 'hint' }, t('Optional. For something you can see, such as a rash or swelling. A photo taken on the day shows more than a description.'))),
    grid, h('div', { class: 'row' }, add, full), status,
    h('p', { class: 'note small' }, icon('lock'), h('span', {}, st.hasKey() ? t('Photos stay on this device and are never uploaded. Your passphrase lock is on, so they are stored encrypted.') : t('Photos stay on this device and are never uploaded. Anyone who can open this app on this device can see them. A passphrase lock in Settings keeps them encrypted.'))));
}
// ---- photos on a symptom (read only) ----
export function photoStrip(photos, title) {
  const a = (photos || []).filter((p) => p && p.id); if (!a.length) return null;
  return h('section', { class: 'stack-sm' }, h('h2', { class: 'h3' }, t('Photos')), h('div', { class: 'ph-strip' }, a.map((p, i) => h('button', { class: 'ph-thumb lg', type: 'button', 'aria-label': t('Open photo {n} larger', { n: i + 1 }) + (photoCaption(p) ? ': ' + photoCaption(p) : ''), onclick: () => viewPhoto(p.id, title, photoCaption(p)) }, pic(p.id, ''), photoCaption(p) ? h('span', { class: 'ph-cap' }, photoCaption(p)) : null))),
    h('p', { class: 'small muted' }, t('Kept on this device only. Tap a photo to show it larger.')));
}
// ---- the passport photo ----
export function passportPhoto(p, cx, onChange) {
  const box = h('div', { class: 'ph-me' }), status = h('span', { class: 'small', role: 'status' });
  const set = (id) => { const old = p.photo; if (id) p.photo = id; else delete p.photo; const ok = st.setPassport(p, cx); if (ok === false && !st.sameCtx(cx)) { if (id) ph.remove(id); if (old) p.photo = old; return false; } if (old && old !== id) ph.remove(old); onChange(); draw(); return true; };
  const draw = () => {
    clear(box);
    box.append(p.photo ? h('button', { class: 'ph-face', type: 'button', 'aria-label': t('Open your photo larger'), onclick: () => viewPhoto(p.photo, t('Your photo')) }, pic(p.photo, '')) : h('span', { class: 'ph-face empty', 'aria-hidden': 'true' }, icon('camera')),
      h('div', { class: 'stack-sm' },
        h('div', { class: 'row' }, picker(p.photo ? t('Change photo') : t('Add a photo of you'), 'camera', 'sec', async (file) => { status.textContent = t('Making the photo smaller…'); try { const r = await ph.add(file, cx.pid, 720); status.textContent = set(r.id) ? t('Photo saved on this device only.') : ''; } catch (e) { status.textContent = ''; fail(e); } }),
          p.photo ? h('button', { class: 'btn sec', type: 'button', onclick: () => { set(null); status.textContent = t('Photo removed from this device.'); } }, icon('trash-2'), t('Remove')) : null),
        h('span', { class: 'hint' }, t('Optional. A clear photo of your face helps someone match the passport or emergency card to you.')), status));
  };
  draw(); return h('div', { class: 'field' }, h('span', { class: 'lab' }, t('Your photo')), box);
}
// ---- pictures for a report or the card ----
export async function loadAll(list) { const out = []; for (const x of list) { const d = await ph.get(x.id); if (d) out.push({ src: d, cap: x.cap || '' }); } return out; }
export function figure(items) { return h('figure', { class: 'p-photos' }, items.map((x) => h('span', { class: 'p-photo' }, h('img', { src: x.src, alt: x.cap || t('Photo') }), x.cap ? h('span', { class: 'cap' }, x.cap) : null))); }
