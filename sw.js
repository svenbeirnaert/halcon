const CACHE = 'halcon-v12';
const FILES = ['./', 'index.html', 'styles.css', 'core.js', 'birds.js', 'feed.js', 'register.js', 'app.js', 'manifest.webmanifest', 'vendor/jspdf.umd.min.js', 'vendor/supabase.js', 'config.js',
  'icons/logo-light.png', 'icons/logo-dark.png', 'icons/placeholder.png', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'favicon.ico', 'icons/favicon-32.png', 'icons/favicon-16.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('halcon') && k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
