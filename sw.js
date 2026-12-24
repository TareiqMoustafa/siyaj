/* SIYAJ service worker: caches the app shell only. API and third-party traffic is never touched. */
const CACHE = 'siyaj-5.0.0';
const SHELL = [
  './', './index.html', './config.js', './manifest.webmanifest', './css/app.css',
  './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png',
  './js/core.js', './js/data.js', './js/engine.js', './js/generator.js', './js/vaultcore.js',
  './js/cryptolab.js', './js/inspect.js', './js/leaks.js', './js/app.js',
  './js/views/home.js', './js/views/check.js', './js/views/generate.js', './js/views/vault.js',
  './js/views/email.js', './js/views/breaches.js', './js/views/emergency.js', './js/views/scam.js',
  './js/views/learn.js', './js/views/labs.js', './js/views/harden.js', './js/views/policy.js',
  './js/views/reports.js', './js/views/system.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('siyaj-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first, so updates arrive; the cache answers when offline.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;
  event.respondWith(fetch(request)
    .then((response) => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put(request, copy)); }
      return response;
    })
    .catch(() => caches.match(request, { ignoreSearch: true })
      .then((hit) => hit || (request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
