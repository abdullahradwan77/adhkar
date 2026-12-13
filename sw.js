/* عامل الخدمة: بيحفظ التطبيق كله على الجهاز عشان يفتح ويشتغل بدون إنترنت.
   VERSION بيتغيّر مع كل بناء للملف، ولما يتغيّر العامل الجديد بيمسح الكاش القديم
   ويحطّ النسخة الجديدة، فالجهاز ما يفضلش على نسخة قديمة. */
var VERSION = 'adhkar-1d9c5541';
var CORE = [
  './',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil((async function () {
    var c = await caches.open(VERSION);
    // كل ملف لوحده: لو واحد مش موجود، الباقي بيتخزّن برضه
    await Promise.allSettled(CORE.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' }));
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (k) {
      return k === VERSION ? null : caches.delete(k);
    }));
    await self.clients.claim();
  })());
});

// الصفحة بتبعت عنوانها بنفسها، فبنخزّن نسخة الصفحة اللي اتفتحت فعلًا
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type !== 'cache-page' || typeof d.url !== 'string') return;
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.add(new Request(d.url, { cache: 'reload' }));
  }).catch(function () {}));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  // الصفحة نفسها: من الكاش على طول، وبنحدّثها في الخلفية
  if (req.mode === 'navigate') {
    e.respondWith((async function () {
      var c = await caches.open(VERSION);
      var hit = await c.match(req, { ignoreSearch: true });
      if (hit) {
        fetch(req).then(function (r) { if (r && r.ok) c.put(req, r.clone()); }).catch(function () {});
        return hit;
      }
      try {
        var r2 = await fetch(req);
        if (r2 && r2.ok) c.put(req, r2.clone());
        return r2;
      } catch (err) {
        var fallback = (await c.match('./')) || (await c.match('./index.html'));
        if (fallback) return fallback;
        throw err;
      }
    })());
    return;
  }

  // الملفات التانية (الأيقونات والمنيفست): من الكاش، ولو مش موجودة من الشبكة
  e.respondWith((async function () {
    var c = await caches.open(VERSION);
    var hit = await c.match(req);
    if (hit) return hit;
    try {
      var r = await fetch(req);
      if (r && r.ok) c.put(req, r.clone());
      return r;
    } catch (err) { throw err; }
  })());
});
