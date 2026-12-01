const CACHE = 'arzi-v3';
const SHELL = ['./', 'index.html', 'styles.css', 'icon.svg', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'src/app.js', 'src/views.js', 'src/state.js', 'src/data.js', 'src/engine.js', 'src/letters.js', 'src/paper.js', 'src/intake.js', 'src/insights.js', 'src/samples.js', 'src/redact.js', 'src/scan.js', 'samples/scan-sample.jpg'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));

// Network first keeps rules fresh when online. The cache keeps the app usable offline.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Shared paper text sits in the address. Answer locally so it never reaches the web host.
  if (e.request.mode === 'navigate' && (url.searchParams.has('text') || url.searchParams.has('title'))) {
    e.respondWith(caches.match('index.html'));
    return;
  }
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html'))),
  );
});
