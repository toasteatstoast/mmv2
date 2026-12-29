/* Service Worker for Offline Multiplayer & Mosaic Hub */
const CACHE = 'mmv2-mp-v24';
const ASSETS = [
  '../multiplayer.html',
  '../styles.css?v=22',
  './mp.css?v=24',
  './mp-audio.js?v=24',
  './peer-net.js?v=24',
  './mosaic-cal.js?v=24',
  './chess-engine.js?v=24',
  './mp-app.js?v=24',
  './games/mosaic-fishing.js?v=24',
  './games/mosaic-pong.js?v=24',
  './games/mosaic-tennis.js?v=24',
  './games/chess-2d.js?v=24',
  './games/chess-3d.js?v=24',
  './games/air-hockey.js?v=24',
  './games/connect-4.js?v=24'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() => hit))
  );
});
