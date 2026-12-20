/* Taylor Tailored Health: offline support. Build 11.0.0-45ef9d803a.
   This worker keeps a copy of the site's own files so the app opens without a connection.
   It only handles GET requests for this site. It never reads, stores or sends anything you enter. */
const CACHE = 'tth-11.0.0-45ef9d803a';
const FILES = ["about/","accessibility/","assets/app.aac7996d77.js","assets/apple-touch-icon.png","assets/boot.4e2a880a50.js","assets/favicon.svg","assets/fonts/ahn-ext.woff2","assets/fonts/ahn.woff2","assets/fonts/ss4.woff2","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable-512.png","assets/tth.417abe6d2d.css","gp-notes/","./","manifest.webmanifest","privacy/"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.indexOf('tth-') === 0 && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') { // pages: fresh copy when online, saved copy when not
    e.respondWith(fetch(req).then((res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(url.pathname, copy)); } return res; }).catch(() => caches.match(url.pathname, { ignoreSearch: true }).then((r) => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req)));
});
