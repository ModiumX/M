const CACHE_NAME = 'km-mohy-v6';
const ASSETS = ['./', 'index.html', 'pwa.js', 'plan-phone.css', 'config.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // نخزّن كل ملف لوحده: فشل ملف واحد ما يوقفش تسجيل الـ Service Worker
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(ASSETS.map((url) => cache.add(url).catch(() => null)))
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== 'km-plan' && k !== 'km-shared').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // استقبال ملف الخطة من زر المشاركة (واتساب)
  if (req.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/share-target')) {
    event.respondWith((async () => {
      try {
        const file = (await req.formData()).get('plan');
        if (file && file.text) {
          const cache = await caches.open('km-shared');
          await cache.put('shared-plan', new Response(await file.text()));
        }
      } catch (e) { /* نفتح التطبيق عادي */ }
      return Response.redirect('./index.html?shared=1', 303);
    })());
    return;
  }

  if (req.method !== 'GET') return;
  if (url.origin !== self.location.origin) return; // الخطوط وفايربيس تروح للشبكة مباشرة

  // الشبكة أولاً (عشان التحديثات توصل)، ولو مفيش نت نرجع للنسخة المخزنة
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
  );
});
