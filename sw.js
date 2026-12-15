/* Service Worker — المنظومة المالية الذكية للمستشفى الخاص (v3.5) */
const CACHE_NAME = 'hospital-fin-pwa-v3.5';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg'
];

// نطاقات لا يجب تخزينها مؤقتاً لضمان عمل مزامنة Google Drive وتسجيل الدخول السحابي
const BYPASS_HOSTS = [
  'googleapis.com',
  'accounts.google.com',
  'script.google.com',
  'script.googleusercontent.com'
];

// 1. التثبيت وتخزين الملفات الأساسية
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// 2. التفعيل وحذف النسخ القديمة من الكاش
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// 3. استراتيجية جلب البيانات (تدعم العمل بدون إنترنت + التحديث الفوري)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // تجاوز روابط Google APIs و Apps Script بالكامل
  if (BYPASS_HOSTS.some((host) => url.hostname.includes(host))) {
    return;
  }

  // استراتيجية Network-First لصفحة التطبيق الرئيسية (لجلب آخر تحديث عند توفر الإنترنت)
  if (req.mode === 'navigate' || url.pathname.endsWith('index.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // استراتيجية Stale-While-Revalidate للمكتبات الخارجية (Chart.js, XLSX, Fonts) والأيقونات
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && (res.status === 200 || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
