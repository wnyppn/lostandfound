// Service worker ของระบบของหาย
// - หน้าเว็บ: โหลดใหม่จากเน็ตก่อน ถ้าออฟไลน์ใช้ตัวที่เก็บไว้ (ข้อมูลรายการใช้แคชในหน้าเว็บอยู่แล้ว)
// - ไอคอน/ฟอนต์: ใช้ตัวที่เก็บไว้ก่อน แล้วอัปเดตเบื้องหลัง
// - ไม่ยุ่งกับคำขอไป Apps Script / Google Drive (ปล่อยให้หน้าเว็บจัดการเอง)
const CACHE = 'lostandfound-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // หน้าเว็บ: network-first
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  const isLib = url.hostname === 'cdnjs.cloudflare.com';
  if (!sameOrigin && !isFont && !isLib) return;

  // ไฟล์ประกอบ: stale-while-revalidate
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});
