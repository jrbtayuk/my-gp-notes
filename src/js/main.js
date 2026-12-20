// Start-up. Loads what is stored on this device, draws the shell and hands over to the router.
import { $, toast } from './dom.js';
import { t } from './i18n.js';
import * as st from './store.js';
import { render, refreshChrome, urgentDialog, isBusy } from './ui.js';
import { registerViews } from './views.js';
import { registerReports } from './reports.js';
import { registerExtra } from './extra.js';
import { registerExtra2 } from './extra2.js';

try { st.load(); } catch (e) { /* load() is written never to throw; if it ever does, the app still opens, empty, and the stored notes are left alone */ }
registerExtra(); registerExtra2(); registerReports(); registerViews();
$('#strip').addEventListener('click', urgentDialog);
window.addEventListener('hashchange', render);
st.onChange((what) => { if (what === 'profile' || what === 'demo' || what === 'import' || what === 'wipe' || what === 'settings') refreshChrome(); });
// Another tab changed the notebook. Redraw, unless something is being typed here: then say so and catch up on the next screen.
st.watchOtherTabs(() => { refreshChrome(); if (isBusy()) { toast(t('These notes were changed in another tab. This screen will catch up when you leave it.')); return; } render(); });
if (window.matchMedia) ['(prefers-color-scheme: dark)', '(prefers-contrast: more)'].forEach((q) => { try { matchMedia(q).addEventListener('change', () => st.applyPrefs()); } catch (e) { /* older browsers */ } });
document.documentElement.classList.add('js');
render();

// Offline support: the page, styles and fonts are kept by the browser so the app opens without a connection.
// The worker only ever fetches this site's own files. It never sees or sends your notes.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
