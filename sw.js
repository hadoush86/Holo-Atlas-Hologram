/* Holo Atlas Offline Service Worker (r3.1)
   - App shell precached on install
   - Cache-first for immutable assets (fonts, lib, photos, face models)
   - Stale-while-revalidate for data/ and HTML/JS so updates roll out cleanly while staying offline-ready */
const CACHE = 'holo-atlas-r3.1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './fonts/fonts.css?v=r3.1',
  './lib/three.min.js?v=r3.1',
  './lib/BufferGeometryUtils.js?v=r3.1',
  './lib/CopyShader.js?v=r3.1',
  './lib/LuminosityHighPassShader.js?v=r3.1',
  './lib/EffectComposer.js?v=r3.1',
  './lib/RenderPass.js?v=r3.1',
  './lib/ShaderPass.js?v=r3.1',
  './lib/UnrealBloomPass.js?v=r3.1',
  './face.js?v=r3.1',
  './info.js?v=r3.1',
  './fantasy.js?v=r3.1',
  './holo.js?v=r3.1',
  './engine.js?v=r3.1',
  './worker.js?v=r3.1',
  './icon-192.png',
  './icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isImmutable = /\/(fonts|photos|lib|face)\//.test(url.pathname);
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
          caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
