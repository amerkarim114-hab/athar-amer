/* أثر عامر — service worker
   - الشل والبيانات: cache-first ثم الشبكة
   - صوت التلاوة (everyayah.com): cache-first من كاش الصوت
   - التنقل: لو مفيش كاش ونت واقف، رجّع index.html */
const VERSION = 'athar-amer-v5';
const AUDIO_CACHE = 'athar-amer-audio-v2';
const CORE = [
  './',
  './index.html',
  './docs.html',
  './manifest.webmanifest',
  './assets/css/app.css',
  './assets/js/app.js',
  './assets/js/adhan.js',
  './assets/data/quran-index.json',
  './assets/data/adhkar.json',
  './assets/data/dua.json',
  './assets/data/seerah.json',
  './assets/img/hero.jpg',
  './assets/img/avatar.jpg',
  './assets/img/icon-192.png',
  './assets/img/icon-512.png',
  './assets/img/icon-180.png',
  './assets/fonts/Kufi.woff2',
  './assets/fonts/Amiri-400.woff2',
  './assets/fonts/Amiri-700.woff2',
  './assets/img/og.jpg'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(VERSION).then((c) =>
      Promise.all(CORE.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))
    )
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== VERSION && k !== AUDIO_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // audio: everyayah.com
  if (url.hostname.endsWith('everyayah.com') || url.hostname.endsWith('mp3quran.net')) {
    // طلبات المدى (Range) من مشغّل الصوت متتخزّنش: بتتخزّن فاضية وتكسر التشغيل
    if (req.headers.has('range')) {
      e.respondWith(fetch(req).catch(() => caches.match(req).then((h) => h || new Response('', { status: 504, statusText: 'offline' }))));
      return;
    }
    e.respondWith(
      caches.open(AUDIO_CACHE).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        try {
          const res = await fetch(req);
          if (res && res.ok && !res.headers.get('content-range')) c.put(req, res.clone());
          return res;
        } catch (err) {
          return new Response('', { status: 504, statusText: 'offline' });
        }
      })
    );
    return;
  }

  if (url.origin !== location.origin) return;

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => {
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response(JSON.stringify({ error: 'offline' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
      });
    })
  );
});
