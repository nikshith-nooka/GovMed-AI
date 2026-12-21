// Keeps the site usable offline. Pages: network first (so a new deploy shows at once), cached copy when offline.
// Each screen has its own prerendered HTML (scripts/prerender.mjs); install caches every screen the home page links to.
// Hashed /assets/ files and fonts: cache first (ignoring Vary: Origin, so the copies cached at install serve the page's CORS requests). /replay/ data: network first, kept for offline use. Only this site's own GET requests are touched.
const CACHE = 'govmed-v1';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const res = await fetch('/', { cache: 'no-cache' });
    const html = await res.clone().text();
    await c.put('/', res);
    const files = [...html.matchAll(/(?:src|href)="(\/[^"#]*)/g)].map((m) => m[1]).filter((f) => f !== '/');
    await c.addAll([...new Set(files)]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (new URL(req.url).pathname.startsWith('/api/')) return; // review API: always the network, never cached
  if (req.mode === 'navigate') {
    // Stored per screen (the app replaces the content anyway); a 404 page from the network is passed through, not cached.
    const key = new URL(req.url).pathname.replace(/(.)\/+$/, '$1');
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
      return res;
    }).catch(() => caches.match(key).then((hit) => hit || caches.match('/'))));
    return;
  }
  if (new URL(req.url).pathname.startsWith('/replay/')) {
    // Replay data: network first so a rebuilt file shows at once; the stored copy when offline.
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || Response.error())));
    return;
  }
  e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
