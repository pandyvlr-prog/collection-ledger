const CACHE_NAME = 'collection-ledger-pwa-v1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) { return key !== CACHE_NAME; })
          .map(function (key) { return caches.delete(key); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  // Navigation requests: serve cached app shell immediately if available, update in background
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then(function (cachedPage) {
        const networkFetch = fetch(event.request)
          .then(function (response) {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then(function (cache) {
                cache.put('./index.html', copy);
              });
            }
            return response;
          })
          .catch(function () {
            return cachedPage;
          });

        return cachedPage || networkFetch;
      })
    );
    return;
  }

  // Static assets: Cache-first with background refresh
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      const fetchPromise = fetch(event.request)
        .then(function (response) {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(event.request, copy);
            });
          }
          return response;
        })
        .catch(function () {
          return cached;
        });

      return cached || fetchPromise;
    })
  );
});
