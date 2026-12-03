// Service worker di Turni: funzionamento offline completo + avviso di aggiornamento.
// Quando pubblichi una nuova versione, cambia VERSIONE (anche in js/version.js).
const VERSIONE = '1.1.0';
const CACHE = `turni-${VERSIONE}`;
const FILE = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/calc.js',
  './js/holidays.js',
  './js/storage.js',
  './js/version.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // Niente skipWaiting automatico: la nuova versione attende che l'utente tocchi "Aggiorna".
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const chiavi = await caches.keys();
    await Promise.all(chiavi.filter((k) => k.startsWith('turni-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.tipo === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const trovato = await cache.match(req, { ignoreSearch: true });
    if (trovato) return trovato;
    try {
      return await fetch(req);
    } catch (err) {
      if (req.mode === 'navigate') {
        const indice = await cache.match('./index.html');
        if (indice) return indice;
      }
      throw err;
    }
  })());
});
