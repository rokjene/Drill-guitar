const CACHE_NAME = 'guitar-chords-drill-v1';

self.addEventListener('install', event => {
  console.log('Service Worker: Installing...');
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  console.log('Service Worker: Activating...');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Service Worker: Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Simple fetch handler - always try network first, minimal caching for offline
self.addEventListener('fetch', event => {
  const { request } = event;
  
  // Only handle GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  // Network first strategy - app needs to be online to work properly
  event.respondWith(
    fetch(request)
      .then(response => {
        return response;
      })
      .catch(error => {
        // For navigation requests when offline, show a simple offline message
        if (request.mode === 'navigate') {
          return new Response(
            `<!DOCTYPE html>
            <html>
            <head>
              <meta charset="UTF-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Offline - Guitar Chords Drill</title>
              <style>
                body {
                  font-family: system-ui, -apple-system, sans-serif;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  min-height: 100vh;
                  margin: 0;
                  background: #0f0f23;
                  color: #fff;
                  text-align: center;
                  padding: 20px;
                }
                h1 { color: #7c3aed; }
              </style>
            </head>
            <body>
              <div>
                <h1>Guitar Chords Drill</h1>
                <p>You're offline. Please connect to the internet to use this app.</p>
                <button onclick="location.reload()">Try Again</button>
              </div>
            </body>
            </html>`,
            { 
              status: 503,
              statusText: 'Service Unavailable',
              headers: { 'Content-Type': 'text/html' }
            }
          );
        }
        // For other requests, just fail
        throw error;
      })
  );
});
