const CACHE_NAME = 'classic-deck-v22';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=22',
  './audio.js?v=14',
  './currency.js?v=22',
  './modern-fx.js?v=18',
  './minesweeper.js?v=14',
  './manhole.js?v=13',
  './chef.js?v=13',
  './octopus.js?v=13',
  './parachute.js?v=13',
  './fire-attack.js?v=13',
  './lion.js?v=13',
  './vermin.js?v=13',
  './fire.js?v=18',
  './ball.js?v=13',
  './turtle-bridge.js?v=13',
  './helmet.js?v=13',
  './egg.js?v=18',
  './flagman.js?v=18',
  './bishi-bashi.js?v=19',
  './agri-art.js?v=19',
  './agriculture.js?v=22',
  './lawn-art.js?v=19',
  './lawn-mowing.js?v=21',
  './snow-box.js?v=19',
  './purr-brush.js?v=18',
  './stretch-slap.js?v=18',
  './frost-fog.js?v=16',
  './velvet-putty.js?v=17',
  './lane-rage.js?v=22',
  './boolets-aliens.js?v=22',
  './highway-space.js?v=22',
  './app.js?v=22',
  './manifest.json',
  './images/cats/cat-1.jpg',
  './images/cats/cat-2.jpg',
  './images/cats/cat-3.jpg',
  './images/cats/cat-4.jpg',
  './images/cats/cat-5.jpg',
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
  './sounds/win_water_harp.mp3',
  './sounds/chef/bell-ding.wav',
  './sounds/chef/cloth-1.wav',
  './sounds/chef/coin-drop.wav',
  './sounds/chef/footstep-wood-1.wav',
  './sounds/chef/footstep-wood-2.wav',
  './sounds/chef/glass-clink.wav',
  './sounds/chef/metal-clang.wav',
  './sounds/chef/punch-soft.wav'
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
  const isMedia = url.pathname.endsWith('.mp3') || url.pathname.endsWith('.wav') || url.pathname.endsWith('.png') || url.pathname.endsWith('.jpg');

  if (isMedia) {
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
