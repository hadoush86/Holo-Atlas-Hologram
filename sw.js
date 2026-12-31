/* Holo Atlas Offline Service Worker (r4.1)
   - App shell precached on install; if a file fails, the previous version stays in charge and the browser tries again
   - Maps and photos live in their own cache, which new versions keep (saved places survive updates)
   - Cache-first for versioned assets (fonts, lib, face models)
   - Stale-while-revalidate for data/, photos/ and JS so corrections still arrive */
const CACHE = 'holo-atlas-r4.1';
const PLACES = 'holo-atlas-places';
const isPlace = (u) => /\/(data|photos)\//.test(new URL(u).pathname);
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './fonts/fonts.css?v=r4.1',
  './lib/three.min.js?v=r4.1',
  './lib/BufferGeometryUtils.js?v=r4.1',
  './lib/CopyShader.js?v=r4.1',
  './lib/LuminosityHighPassShader.js?v=r4.1',
  './lib/EffectComposer.js?v=r4.1',
  './lib/RenderPass.js?v=r4.1',
  './lib/ShaderPass.js?v=r4.1',
  './lib/UnrealBloomPass.js?v=r4.1',
  './face.js?v=r4.1',
  './info.js?v=r4.1',
  './fantasy.js?v=r4.1',
  './sun.js?v=r4.1',
  './dial.js?v=r4.1',
  './passport.js?v=r4.1',
  './holo.js?v=r4.1',
  './engine.js?v=r4.1',
  './worker.js?v=r4.1',
  './fonts/cormorant-italic-latin-ext.woff2',
  './fonts/cormorant-italic-latin.woff2',
  './fonts/cormorant-normal-latin-ext.woff2',
  './fonts/cormorant-normal-latin.woff2',
  './fonts/inter-latin-ext.woff2',
  './fonts/inter-latin.woff2',
  './fonts/sora-latin-ext.woff2',
  './fonts/sora-latin.woff2',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

/* carry places saved by older versions over, then drop only this app's old caches
   (other apps on the same address keep theirs) */
async function tidy() {
  const old = (await caches.keys()).filter((k) => k.startsWith('holo-atlas-') && k !== CACHE && k !== PLACES);
  const places = await caches.open(PLACES);
  for (const k of old) {
    try {
      const c = await caches.open(k);
      for (const req of await c.keys()) {
        if (!isPlace(req.url) || await places.match(req)) continue;
        const res = await c.match(req);
        if (res) await places.put(req, res);
      }
    } catch (_) { /* storage full: the place is fetched again when opened */ }
    await caches.delete(k);
  }
}
self.addEventListener('activate', (event) => {
  event.waitUntil(tidy().catch(() => {}).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('again')) return; /* a second try after no answer goes straight to the network */

  const isImmutable = /\/(fonts|lib|face)\//.test(url.pathname);
  if (isImmutable) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) {
          const cp = res.clone();
          caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {});
        }
        return res;
      }))
    );
    return;
  }

  /* Network-first for HTML navigation, stale-while-revalidate for JS/data */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        if (res.ok) {
          const cp = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', cp)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res.ok) {
          const cp = res.clone();
          caches.open(isPlace(req.url) ? PLACES : CACHE).then((c) => c.put(req, cp)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
