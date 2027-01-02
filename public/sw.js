const CACHE = 'minidex-assets-v1';
const HASHED = /\/assets\/(.+)-[\w-]{8}\.(js|css)$/;

function assetName(url) {
  const match = url.pathname.match(HASHED);
  return match ? `${match[1]}.${match[2]}` : '';
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function store(request, response, name) {
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
  for (const key of await cache.keys()) {
    if (key.url !== request.url && assetName(new URL(key.url)) === name) await cache.delete(key);
  }
}

async function respond(event, name) {
  const hit = await caches.match(event.request).catch(() => null);
  if (hit) return hit;
  const response = await fetch(event.request);
  if (response.ok) event.waitUntil(store(event.request, response.clone(), name).catch(() => {}));
  return response;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const name = url.origin === self.location.origin && assetName(url);
  if (name) event.respondWith(respond(event, name));
});
