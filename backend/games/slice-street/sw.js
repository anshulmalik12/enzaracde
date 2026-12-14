// Slice Street v1.5: keeps the game playable offline once it has loaded.
const CACHE = 'slice-street-v1.9';
const FILES = ['./', 'index.html', 'manifest.json', 'vendor/three.js', 'vendor/fonts/Fredoka-SemiBold.ttf', 'config.js', 'sim.js', 'models.js', 'platform.js', 'meta.js', 'game.js', 'art.js', 'ui.js', 'assets/icon-192.png', 'assets/icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // network first, so updates arrive; the cache answers when offline (sounds are cached as they play)
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request)));
});
