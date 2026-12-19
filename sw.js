// AMB Logs: a release-specific shell, isolated by service worker scope.
importScripts('./src/sw-policy.js');
importScripts('./sw-version.js');

const scope = self.registration.scope;
const scopePrefix = `amb-logs:${new URL(scope).pathname}:`;
const cacheName = scopePrefix + self.AMB_CACHE_VERSION;
const manifestUrl = new URL('sw-assets.json', scope).href;

async function precache() {
  const response = await fetch(manifestUrl, { cache: 'reload' });
  if (!shouldStore(response)) throw new Error('Missing cache manifest');
  const manifest = await response.json();
  if (manifest.cache !== self.AMB_CACHE_VERSION || !Array.isArray(manifest.assets))
    throw new Error('Release manifest mismatch; retry the update');
  const cache = await caches.open(cacheName);
  try {
    for (const path of manifest.assets) {
      const url = new URL(path, scope).href;
      if (!url.startsWith(scope)) throw new Error('Asset outside the app scope');
      const asset = await fetch(url, { cache: 'reload' });
      if (!shouldStore(asset)) throw new Error(`Could not cache ${path}`);
      await cache.put(url, asset);
    }
  } catch (err) {
    await caches.delete(cacheName);
    throw err;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(scopePrefix) && key !== cacheName)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  // Never serve the app shell for a missing endpoint or request outside the app.
  const navigate =
    request.mode === 'navigate' &&
    (url.pathname === new URL(scope).pathname ||
      url.pathname === new URL('index.html', scope).pathname);
  const key = cacheKey(request.url, { navigate, scope });
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(key);
      // All precached modules are from one release, including when offline.
      if (cached) return cached;
      return fetch(request);
    })(),
  );
});
