// AST-Logs logo is integrated here: the offline shell caches logo.png, logo.jpg, maskable icons, and the lockup.
// Revalidate with the network. Do not trust the HTTP cache, store only a complete 200,
// and never answer a failed script with the HTML page.
// The file list and cache name come from sw-assets.json (package version plus a content hash).
importScripts('./src/sw-policy.js');

const NETWORK_WAIT_MS = 3000;

function fresh(url) {
  return new Request(url, { cache: 'no-cache', credentials: 'same-origin' });
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function loadManifest() {
  const cached = await caches.match('./sw-assets.json');
  if (cached) return cached.json();
  const response = await fetch(fresh('./sw-assets.json'));
  if (!response.ok) throw new Error('Missing cache manifest');
  return response.json();
}

async function precache() {
  const manifest = await loadManifest();
  const cache = await caches.open(manifest.cache);
  await Promise.all(
    manifest.assets.map(async (path) => {
      const response = await fetch(fresh(path));
      if (!shouldStore(response)) throw new Error(`Could not cache ${path}`);
      await cache.put(path, response);
    }),
  );
  const listed = await fetch(fresh('./sw-assets.json'));
  if (shouldStore(listed)) await cache.put('./sw-assets.json', listed);
  return manifest.cache;
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    loadManifest().then(async (manifest) => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key !== manifest.cache).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    }),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(handle(event, request));
});

async function handle(event, request) {
  const scope = self.registration.scope;
  const manifest = await loadManifest();
  const key = cacheKey(request.url, { navigate: request.mode === 'navigate', scope });
  const cache = await caches.open(manifest.cache);
  const cached = await cache.match(key);
  const pending = fetch(fresh(request.url));
  const storeLater = pending
    .then((response) => {
      if (shouldStore(response)) return cache.put(key, response.clone());
    })
    .catch(() => {});
  try {
    const response = cached ? await withTimeout(pending, NETWORK_WAIT_MS) : await pending;
    event.waitUntil(storeLater);
    if (shouldStore(response)) return response;
    if (cached) return cached;
    if (shellFallback(request.mode)) {
      const shell = await cache.match(cacheKey(new URL('index.html', scope).href, { scope }));
      if (shell) return shell;
    }
    return response;
  } catch {
    event.waitUntil(storeLater);
    if (cached) return cached;
    if (shellFallback(request.mode)) {
      const shell = await cache.match(cacheKey(new URL('index.html', scope).href, { scope }));
      if (shell) return shell;
    }
    return Response.error();
  }
}
