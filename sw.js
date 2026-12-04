/*
 * Copia de la app en el propio iPhone para poder abrirla SIN cobertura.
 * - La página se pide siempre primero a Internet (así llegan las versiones nuevas) y, si no hay conexión,
 *   se usa la copia guardada.
 * - Solo guarda los archivos de la propia app. No guarda nada de Google ni ningún dato de las prendas
 *   (eso está en el almacenamiento de la app y se sube a Drive).
 */
const VERSION = '0.14.1';
const CACHE = 'vw-app-' + VERSION;
const ASSETS = ['./', `./app.css?v=${VERSION}`, `./bundle.js?v=${VERSION}`, `./bwip-js.min.js?v=${VERSION}`];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('vw-app-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // Google y Drive: directo, sin tocar
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 6000);
        const res = await fetch(req, { signal: ctrl.signal, cache: 'no-store' });
        clearTimeout(t);
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./', copy)); }
        return res;
      } catch {
        return (await caches.match('./', { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }
  // Archivos con versión en el nombre: primero la copia guardada
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok && url.search.includes('v=')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
