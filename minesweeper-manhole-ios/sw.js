const CACHE_NAME = 'mines-manhole-v4';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=4',
  './audio.js',
  './minesweeper.js',
  './manhole.js',
  './app.js',
  './manifest.json',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './sounds/big_dig.mp3',
  './sounds/dig_reveal_1.mp3',
  './sounds/dig_reveal_2.mp3',
  './sounds/dig_reveal_3.mp3',
  './sounds/dig_reveal_4.mp3',
  './sounds/dig_reveal_5.mp3',
  './sounds/dig_reveal_6.mp3',
  './sounds/dig_reveal_7.mp3',
  './sounds/dig_reveal_8.mp3',
  './sounds/mine_1.mp3',
  './sounds/mine_2.mp3',
  './sounds/mine_3.mp3',
  './sounds/mine_4.mp3',
  './sounds/mine_5.mp3',
  './sounds/plant_flag.mp3',
  './sounds/unplant_flag.mp3',
  './sounds/lose_music.mp3',
  './sounds/winner_music.mp3',
  './sounds/win_water_harp.mp3'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const isMedia = url.pathname.endsWith('.mp3') || url.pathname.endsWith('.png');

  if (isMedia) {
    // Cache-first for static audio & icons
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        }).catch(() => cached);
      })
    );
    return;
  }

  // Network-first for HTML/CSS/JS so updates appear immediately, with full offline fallback
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
