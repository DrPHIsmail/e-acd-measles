/* Pekerja perkhidmatan (Service Worker) untuk kegunaan luar talian di lapangan.
   Semua aset aplikasi disimpan dalam cache supaya borang tetap dibuka tanpa liputan rangkaian. */
'use strict';

const CACHE = 'eacd-pwa-v5';

/* Utamakan rangkaian supaya kemas kini aplikasi terus diterima petugas, jatuh balik ke cache apabila luar talian */
const ASET = [
  './',
  './index.html',
  './app.css',
  './rules.js',
  './borang.js',
  './excel.js',
  './pdf.js',
  './surat.js',
  './sync.js',
  './data.js',
  './app.js',
  './ikon.svg',
  './manifest.webmanifest'
];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(ASET)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const asalSama = url.origin === self.location.origin;
  const fon = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!asalSama && !fon) return;

  ev.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) {
        const salinan = res.clone();
        caches.open(CACHE).then(c => c.put(req, salinan));
      }
      return res;
    }).catch(() => caches.match(req).then(simpanan => simpanan || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
