/// <reference lib="webworker" />
declare const self: ServiceWorkerGlobalScope;

import { matchPrecache, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { NetworkOnly, CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

// Precache the offline notice and the app icons.
precacheAndRoute(self.__WB_MANIFEST);

// Deezer also uses /api/ for ranged audio. Keep those requests in the browser's media loader.
registerRoute(({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/api/'), new NetworkOnly());
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.all([caches.delete('api-cache'), caches.delete('discogs-image-cache'), self.clients.claim()]));
});

registerRoute(
  ({ request }) => request.mode === 'navigate',
  new NetworkOnly({
    plugins: [{
      handlerDidError: async () => (await matchPrecache('/offline.html')) ?? Response.error(),
    }],
  })
);

// Images - Cache First
registerRoute(
  /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
  new CacheFirst({
    cacheName: 'image-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 2592000 }),
    ],
  })
);

// Fetch current covers from the provider. The API caches release metadata separately.
registerRoute(
  /^https:\/\/(i\.discogs\.com|img\.discogs\.com)\//i,
  new NetworkOnly({ fetchOptions: { cache: 'no-store' } })
);

// JS/CSS - Stale While Revalidate
registerRoute(
  /\.(?:js|css)$/,
  new StaleWhileRevalidate({
    cacheName: 'static-resources',
  })
);

// Fonts - Cache First
registerRoute(
  /\.(?:woff|woff2|ttf|eot)$/,
  new CacheFirst({
    cacheName: 'font-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 30, maxAgeSeconds: 31536000 }),
    ],
  })
);

// Push notification event
self.addEventListener('push', (event) => {
  if (!event.data) return;

  try {
    const data = event.data.json();
    const title = data.title || 'VinylVault';
    const options: NotificationOptions = {
      body: data.body || '',
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      data: { url: data.url || '/app' },
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch {
    // Fallback for non-JSON payloads
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification('VinylVault', { body: text })
    );
  }
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const url = event.notification.data?.url || '/app';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      // Focus existing window if available
      for (const client of clients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.focus();
          client.navigate(url);
          return;
        }
      }
      // Otherwise open new window
      return self.clients.openWindow(url);
    })
  );
});
