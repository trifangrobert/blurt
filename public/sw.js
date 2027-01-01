// Keeps the home page opening offline. Never touches media, range requests, admin or API calls.
// Code is only kept when its address changes with it, which is not so with `next dev`.
const CACHE = 'blurt-v2';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.add('/'))); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || request.headers.has('range')) return;
  const isHome = request.mode === 'navigate' && url.pathname === '/';
  if (!isHome && !url.pathname.startsWith('/_next/static/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (!isHome) { const hit = await cache.match(request); if (hit) return hit; }
    try {
      const res = await fetch(request);
      if (res.ok && (isHome || res.headers.get('cache-control')?.includes('immutable'))) e.waitUntil(cache.put(isHome ? '/' : request, res.clone()));
      return res;
    } catch (err) {
      const hit = await cache.match(isHome ? '/' : request);
      if (hit) return hit;
      throw err;
    }
  })());
});
