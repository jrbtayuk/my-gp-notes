// Start-up. Loads what is stored on this device, draws the shell and hands over to the router.
import { $, toast } from './dom.js';
import { t } from './i18n.js';
import * as st from './store.js';
import { render, refreshChrome, urgentDialog, isBusy } from './ui.js';
import * as ph from './photos.js';
import { registerViews } from './views.js';
import { registerReports } from './reports.js';
import { registerExtra } from './extra.js';
import { registerExtra2 } from './extra2.js';

try { st.load(); } catch (e) { /* load() is written never to throw; if it ever does, the app still opens, empty, and the stored notes are left alone */ }
registerExtra(); registerExtra2(); registerReports(); registerViews();
$('#strip').addEventListener('click', urgentDialog);
window.addEventListener('hashchange', render);
// Sent here by My GP Notes to type the passphrase: go back there once the notes are open.
const backToPlanner = () => { if (!st.hasKey()) return false; let n = null; try { n = sessionStorage.getItem('tth_next'); sessionStorage.removeItem('tth_next'); } catch (e) { /* none */ } if (n !== 'gp-notes/') return false; location.href = 'gp-notes/'; return true; };
st.onChange((what) => { if (what === 'lock' && backToPlanner()) return; if (what === 'profile' || what === 'demo' || what === 'import' || what === 'wipe' || what === 'settings' || what === 'lock' || what === 'savefail') refreshChrome(); if (what === 'wipe') ph.wipe(); if (what === 'lock') render(); });
// Another tab changed the notebook. Redraw, unless something is being typed here: then say so and catch up on the next screen.
st.watchOtherTabs((k) => { if (k === 'planner') { if (!isBusy()) render(); return; } refreshChrome(); if (k === 'lock') { render(); return; } if (isBusy()) { toast(t('These notes were changed in another tab. This screen will catch up when you leave it.')); return; } render(); });
if (window.matchMedia) ['(prefers-color-scheme: dark)', '(prefers-contrast: more)'].forEach((q) => { try { matchMedia(q).addEventListener('change', () => st.applyPrefs()); } catch (e) { /* older browsers */ } });
document.documentElement.classList.add('js');
// A locked notebook: a tab that already opened it carries on, otherwise the lock screen is shown. Abandoned photos are cleared away.
if (st.isLocked()) st.resume().then((ok) => { if (ok && backToPlanner()) return; refreshChrome(); render(); ph.sweep(); }); else { render(); ph.sweep(); }
// Automatic lock: counted from the last touch or key press in this tab.
['pointerdown', 'keydown', 'input', 'scroll'].forEach((n) => window.addEventListener(n, st.touch, { passive: true, capture: true }));
const idleCheck = () => { if (st.idleTooLong()) st.lockNow().then(() => toast(t('Locked after a while without use.'))); };
setInterval(idleCheck, 20000); document.addEventListener('visibilitychange', () => { if (!document.hidden) idleCheck(); });

// Offline support: the page, styles and fonts are kept by the browser so the app opens without a connection.
// The worker only ever fetches this site's own files. It never sees or sends your notes.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
