// Offline support for the Bashar Family China Trip app.
// Network first (so plan updates arrive), falling back to the saved copy
// when there is no signal or the network is slow/blocked.
const CACHE = 'china-trip-v31';
const FILES = ['./', './index.html'];
const TIMEOUT_MS = 4000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // maps links etc. go straight to the network

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === 'navigate' ? './index.html' : req;
    const cached = await cache.match(key, { ignoreSearch: true });

    const network = fetch(req).then(res => {
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    });

    if (!cached) return network;
    const timeout = new Promise(resolve => setTimeout(() => resolve(cached), TIMEOUT_MS));
    try {
      return await Promise.race([network.catch(() => cached), timeout]);
    } catch (err) {
      return cached;
    }
  })());
});
