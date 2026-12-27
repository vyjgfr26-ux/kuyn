/* ==========================================================================
   دار الأركيلة — Service Worker (PWA)
   - يخزّن هيكل التطبيق والصور والخطوط للعمل السريع ودون اتصال
   - بيانات المتجر (Supabase) لا تُخزّن هنا بل تُجلب مباشرة كي تظهر التعديلات فوراً
   ========================================================================== */
var CACHE_NAME = 'dar-arkila-shell-v2';

var SHELL = [
  './',
  './index.html',
  './admin.html',
  './styles.css',
  './admin.css',
  './app.js',
  './admin.js',
  './config.js',
  './manifest.webmanifest',
  './manifest-admin.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

var MEDIA = [
  './fonts/Tajawal-400.ttf',
  './fonts/Tajawal-500.ttf',
  './fonts/Tajawal-700.ttf',
  './fonts/Tajawal-800.ttf',
  './assets/account-hookah.jpg',
  './assets/banner-coals.jpg',
  './assets/banner-hookahs.jpg',
  './assets/banner-scooter.jpg',
  './assets/banner-summer.jpg',
  './assets/banner-thanks.jpg',
  './assets/hero-home.jpg',
  './assets/loyalty-coins.jpg',
  './assets/p-accessories.jpg',
  './assets/p-bag.jpg',
  './assets/p-base.jpg',
  './assets/p-bowl-1.jpg',
  './assets/p-bowl-2.jpg',
  './assets/p-charcoal.jpg',
  './assets/p-cleaning.jpg',
  './assets/p-hmd.jpg',
  './assets/p-hookah-1.jpg',
  './assets/p-hookah-2.jpg',
  './assets/p-hose.jpg',
  './assets/promo-upsell.jpg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      var jobs = [cache.addAll(SHELL)];
      MEDIA.forEach(function (url) {
        jobs.push(cache.add(url).catch(function () { /* تجاهل الملفات غير المتوفرة */ }));
      });
      return Promise.all(jobs);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE_NAME) return caches.delete(k);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isMedia(url) {
  return /\.(?:png|jpe?g|webp|gif|svg|ico|ttf|woff2?)$/i.test(url.pathname);
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  // التنقل بين الصفحات: الشبكة أولاً ثم النسخة المخزنة
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        var fallback = /admin\.html/i.test(url.pathname) ? './admin.html' : './index.html';
        return caches.match(req).then(function (hit) { return hit || caches.match(fallback); });
      })
    );
    return;
  }

  // الصور والخطوط: الكاش أولاً مع تحديث في الخلفية
  if (isMedia(url)) {
    event.respondWith(
      caches.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
          }
          return res;
        }).catch(function () { return hit; });
        return hit || net;
      })
    );
    return;
  }

  // بقية الملفات (HTML/JS/CSS): الشبكة أولاً لضمان وصول التحديثات ثم الكاش
  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || caches.match('./index.html');
      });
    })
  );
});
