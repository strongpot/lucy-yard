// Keeps the whole app on the phone, so it opens without a connection. Bump V with every release.
const V = 'lucy-1.0';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'yard.js', 'fx.js', 'brain.js', 'model.js', 'manifest.webmanifest',
  'lib/three.module.min.js', 'lib/three.core.min.js', 'lib/GLTFLoader.js', 'lib/BufferGeometryUtils.js',
  'assets/dog.bin', 'assets/dog.webp', 'assets/yard.glb', 'assets/bowl.glb', 'assets/bowl.webp', 'assets/icon-180.png', 'assets/icon-192.png',
  'assets/bark_1.wav', 'assets/bark_2.wav', 'assets/bark_3.wav', 'assets/bark_4.wav'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('lucy-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
