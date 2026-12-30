// Runs beside the pages, in the browser. It keeps the files of the tracker on
// the device. What you track is not kept here but in src/data/keep.ts.
// server/offlinePlugin.ts puts VERSION and FILES in front of this.

/** How long a slow connection may take before the page that is kept opens instead. */
const PATIENCE = 3000;

self.addEventListener('install', event => {
  event.waitUntil(keepAll().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(forgetOld().then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const {request} = event;
  const {origin, pathname} = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin || pathname.startsWith('/api/')) return;
  event.respondWith(request.mode === 'navigate' ? page() : file(request));
});

async function keepAll() {
  const cache = await caches.open(VERSION);
  // Asks whether the files the browser has already are still the right ones.
  await cache.addAll(FILES.map(name => new Request(name, {cache: 'no-cache'})));
}

/** A page that is still open can need files of the version before this one. */
async function forgetOld() {
  const versions = await caches.keys();
  await Promise.all(versions.slice(0, -2).map(name => caches.delete(name)));
}

/** The newest page when it can be reached in time. */
async function page() {
  const kept = await (await caches.open(VERSION)).match('/');
  try {
    const response = await fetch('/', kept && {signal: AbortSignal.timeout(PATIENCE)});
    return response.ok || !kept ? response : kept;
  } catch (error) {
    if (kept) return kept;
    throw error;
  }
}

/** Files with a new content get a new name, so one that is kept is always right. */
async function file(request) {
  const kept = await caches.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.status === 200) {
    const copy = response.clone();
    const cache = await caches.open(VERSION);
    await cache.put(request, copy).catch(() => {});
  }
  return response;
}
