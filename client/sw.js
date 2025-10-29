// Self-destructing service worker - unregisters itself and clears all caches
self.addEventListener('install', event => {
  console.log('Service Worker: Self-destructing - clearing all caches...');
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  console.log('Service Worker: Deleting all caches and unregistering...');
  
  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames.map(cacheName => {
            console.log('Deleting cache:', cacheName);
            return caches.delete(cacheName);
          })
        );
      })
      .then(() => {
        console.log('All caches deleted. Service worker will self-destruct.');
        return self.clients.claim();
      })
      .then(() => {
        // Tell all clients to unregister this service worker
        return self.clients.matchAll();
      })
      .then(clients => {
        clients.forEach(client => {
          client.postMessage({
            type: 'SW_SELF_DESTRUCT',
            message: 'Please unregister this service worker'
          });
        });
      })
  );
});

// Don't cache anything - just pass through to network
self.addEventListener('fetch', event => {
  event.respondWith(fetch(event.request));
});
