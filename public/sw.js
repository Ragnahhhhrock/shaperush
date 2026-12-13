const CACHE = 'shaperush-v22';
const SHELL = ['/', '/game.js', '/site.webmanifest', '/icon-192.png', '/icon-512.png', '/icon.svg', '/badge.svg',
  '/fonts/audiowide-latin-400-normal.woff2', '/fonts/rajdhani-latin-500-normal.woff2', '/fonts/rajdhani-latin-700-normal.woff2', '/fonts/mrdafoe-latin-400-normal.woff2', '/lightmap.json?v=2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.endsWith('.mp3') || req.headers.has('range')) return; // the track streams straight from the network
  // network first so updates land fast; fall back to cache when offline
  e.respondWith(fetch(req).then((res) => {
    if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then((m) => m || (req.mode === 'navigate' ? caches.match('/') : Response.error()))));
});
self.addEventListener('periodicsync', (e) => {
  if (e.tag === 'shaperush-daily') e.waitUntil(self.registration.showNotification("Today's Daily Challenge is live", { body: 'Same shapes for everyone. 90 seconds. Beat your best.', icon: '/icon-192.png', badge: '/icon-192.png', tag: 'daily', data: { url: '/?mode=daily' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then((cs) => { for (const c of cs) if ('focus' in c) return c.focus(); return clients.openWindow((e.notification.data && e.notification.data.url) || '/'); }));
});
