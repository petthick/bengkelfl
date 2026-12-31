// Cangkang aplikasi dari cache (buka instan), diperbarui di latar belakang. Panggilan API tidak pernah di-cache.
const V = 'bfl-v1';
const SHELL = ['./', './index.html', './css/app.css', './js/config.js', './js/api.js', './js/ui.js', './js/forms.js', './js/pages.js', './js/app.js', './icon.svg', './manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const lama = await c.match(e.request, { ignoreSearch: true });
    const baru = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => lama);
    if (lama) { e.waitUntil(baru); return lama; }
    return baru;
  }));
});
