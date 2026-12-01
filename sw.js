/* Service worker: بيخلي التطبيق يشتغل من غير نت.
   لما تعدّل أي ملف، غيّر رقم VERSION عشان الموبايل يلاقي التحديث ويظهر زرار «حدّث». */
const VERSION = 'flousy-v1.3.0';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

// بينزّل النسخة الجديدة كلها من النت (مش من كاش المتصفح)، ويستنى لحد ما المستخدم يدوس «حدّث»
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// من الكاش دايمًا (سريع وأوفلاين). التحديثات بتيجي بس لما VERSION يتغيّر.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const key = req.mode === 'navigate' ? './index.html' : req;
      const cached = await cache.match(key, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(key, res.clone());
        return res;
      } catch (err) {
        return new Response('أوفلاين', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })
  );
});
