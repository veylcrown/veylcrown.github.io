/* Veylcrown Chess service worker — offline play for chess.html only.
   Registered with scope './' (site root) because the script lives in the
   root, but the fetch handler below only responds to chess-related URLs.
   The homepage, Fallen Blocks and everything else pass through untouched. */

const CACHE = 'veylcrown-chess-v2';

/* Everything chess.html needs to run offline: the page itself (pieces and
   opening book are inline), the manifest, icons and the Stockfish engine.
   The hero background video (images/hero-loop.mp4, 2.4 MB) is deliberately
   not cached — offline the page falls back to its gradient backdrop. */
const PRECACHE = [
  './chess.html',
  './chess.webmanifest',
  './images/apple-touch-icon.png',
  './images/favicon-512.png',
  './images/favicon-512.webp',
  './engine/stockfish-19-lite-single.js',
  './engine/stockfish-19-lite-single.wasm'
];

/* Path suffixes this worker is allowed to handle. */
const CHESS_PATHS = [
  '/chess.html',
  '/chess.webmanifest',
  '/images/apple-touch-icon.png',
  '/images/favicon-512.png',
  '/images/favicon-512.webp',
  '/engine/stockfish-19-lite-single.js',
  '/engine/stockfish-19-lite-single.wasm'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((key) => key.startsWith('veylcrown-chess-') && key !== CACHE)
        .map((key) => caches.delete(key))
    ))
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!CHESS_PATHS.some((path) => url.pathname.endsWith(path))) return;

  /* chess.html: network first so updates go live immediately,
     cache as offline fallback. */
  if (url.pathname.endsWith('/chess.html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put('./chess.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./chess.html'))
    );
    return;
  }

  /* Static chess assets (engine, icons, manifest): cache first. */
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
