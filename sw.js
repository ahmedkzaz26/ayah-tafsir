/* آية وتفسير — Service Worker
   - App shell: cache-first (offline repeat visits)
   - jsDelivr data (Quran + tafsir JSON): cache-first in a persistent data cache,
     so every surah/tafsir the user opens once works offline afterwards. */
const SHELL = 'app-shell-v3';
const DATA = 'tafsir-data-v1';
const SHELL_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SHELL && k !== DATA).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // Data files from jsDelivr: cache-first, populate on first fetch.
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(
      caches.open(DATA).then(async (cache) => {
        const hit = await cache.match(e.request);
        if (hit) return hit;
        const res = await fetch(e.request);
        if (res && res.ok) cache.put(e.request, res.clone());
        return res;
      })
    );
    return;
  }

  // Same-origin app shell: cache-first, fall back to network and refresh cache.
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(e.request, { ignoreSearch: true }).then(async (hit) => {
        if (hit) return hit;
        const res = await fetch(e.request);
        if (res && res.ok) {
          const cache = await caches.open(SHELL);
          cache.put(e.request, res.clone());
        }
        return res;
      })
    );
    return;
  }

  // Everything else (fonts etc.): network, falling back to cache if present.
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
