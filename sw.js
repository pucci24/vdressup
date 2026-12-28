// Offline support for the home-screen app. Bump VERSION after changing index.html.
const VERSION = 'vdressup-v59', PICS = 'vdressup-pics-1', AI = 'vdressup-ai-1';   // new cut-out models need a new AI name
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
// Only this app's own old caches go: other pages on the same address keep theirs. Pictures stay.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^v?dressup/.test(k) && k !== VERSION && k !== PICS && k !== AI).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const keep = (cache, req, r) => { if (r && (r.ok || r.type === 'opaque')) { const copy = r.clone(); caches.open(cache).then(c => c.put(req, copy)).catch(() => { }); } return r; };
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url), own = url.origin === location.origin;
  // Page: network first so updates arrive, cache when offline.
  if (req.mode === 'navigate') {
    const isApp = /\/(index\.html)?$/.test(url.pathname);
    e.respondWith(fetch(req).then(r => isApp ? keep(VERSION, './index.html', r) : r).catch(() => isApp ? caches.match('./index.html') : Response.error()));
    return;
  }
  // Clothes pictures never change under the same name: fetched once, kept across versions.
  // Offline, a collection picture that was never fetched is stood in for by its other size (small for the tiles, full for the doll).
  if (own && /\/pack\/.*\.webp$/.test(url.pathname)) {
    const other = /\/brands\/t\//.test(req.url) ? req.url.replace('/brands/t/', '/brands/') : req.url.replace('/brands/', '/brands/t/');
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => keep(PICS, req, r)).catch(() => caches.match(other).then(o => o || Response.error()))));
    return;
  }
  // The cut-out models are large and never change: fetched once, the first time a photo needs them. (Their small script is refreshed with the app.)
  if (own && /\/ai\/.*\.(bin|wasm|mjs|min\.js)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => keep(AI, req, r))));
    return;
  }
  // The lists of clothes: fresh when online.
  if (own && /\/pack\/.*\.json$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(r => keep(VERSION, req, r)).catch(() => caches.match(req).then(hit => hit || Response.error())));
    return;
  }
  // Fonts and app files: cache first, refresh in the background.
  if (own || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => keep(VERSION, req, r)).catch(() => hit || Response.error());
      return hit || net;
    }));
  }
});
