/**
 * BuildSmart Kenya - Progressive Web App Service Worker
 * Network-first for HTML, JS, and CSS so deployments and updates show immediately;
 * disabled automatically on Vite dev / AI Studio preview hosts so live edits are never stale.
 */

const CACHE_NAME = 'bsk-cache-v8';
const PRECACHE_ASSETS = [
  '/manifest.json',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/assets/aistudio/buildsmart-new-01-low-angle-crane_8185fcd1.jpg',
];

const IS_DEV_HOST =
  self.location.hostname.startsWith('ais-dev-') ||
  self.location.hostname === 'localhost' ||
  self.location.hostname === '127.0.0.1';

self.addEventListener('install', (event) => {
  if (IS_DEV_HOST) {
    event.waitUntil(self.skipWaiting());
    return;
  }

  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => IS_DEV_HOST || key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();

      if (IS_DEV_HOST) {
        const windowClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        await self.registration.unregister();
        for (const client of windowClients) {
          if ('navigate' in client) {
            client.navigate(client.url).catch(() => {});
          }
        }
      }
    })()
  );
});

self.addEventListener('fetch', (event) => {
  if (IS_DEV_HOST) {
    return;
  }

  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) {
    return;
  }

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;

  if (
    url.pathname === '/sw.js' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('google.com') ||
    url.hostname.includes('googletagmanager.com') ||
    url.hostname.includes('google-analytics.com') ||
    url.hostname.includes('analytics.google.com') ||
    url.hostname.includes('firebaseapp.com') ||
    url.hostname.includes('paystack.co')
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cached = (await cache.match('/index.html')) || (await cache.match('/'));
          return (
            cached ||
            new Response(
              '<!doctype html><html><body style="background:#0E0F12;color:#F4F4F5;font-family:sans-serif;padding:2rem;"><h2>Offline Mode</h2><p>Unable to reach the server. Please reload once signal returns.</p></body></html>',
              { status: 503, headers: { 'Content-Type': 'text/html' } }
            )
          );
        })
    );
    return;
  }

  // Network-first for scripts and styles so updated builds always render immediately
  if (request.destination === 'script' || request.destination === 'style') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || Response.error();
        })
    );
    return;
  }

  // Stale-while-revalidate for static fonts and images
  if (
    request.destination === 'font' ||
    request.destination === 'image' ||
    url.hostname.includes('fonts.gstatic.com')
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const clone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return networkResponse;
          })
          .catch(() => cachedResponse || Response.error());

        return cachedResponse || fetchPromise;
      })
    );
  }
});
