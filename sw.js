// Keeps the app working offline. Bump VERSION on every release so phones pick up the new files.
const VERSION = 'v180';
// The 512px icons are only needed while installing, so they are not stored.
const FILES = ['./', 'index.html', 'data.js', 'finder.js', 'reader.js', 'manifest.webmanifest',
  'icons/dmgdb6-180.png', 'icons/dmgdb6-192.png', 'icons/dmgdb6-maskable-192.png', 'icons/link-yt.png', 'icons/link-gbdb.png',
  'fonts/jost-latin-500-normal.woff2', 'fonts/jost-latin-700-normal.woff2',
  'fonts/inter-latin-400-normal.woff2',
  'fonts/inter-latin-600-normal.woff2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// The phone's copy first, so the app opens at once on a weak signal; the network only for files that aren't stored.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, cacheName: VERSION }).then(r => r || fetch(e.request)));
  if (e.request.mode === 'navigate') e.waitUntil(heal().catch(() => {}));
});
// After each start: if the server's app files differ from the stored ones (e.g. the install got an old copy from a server in between),
// store both together for the next start.
async function heal() {
  const c = await caches.open(VERSION), N = ['index.html', 'data.js'];
  const got = await Promise.all(N.map(f => fetch(f, { cache: 'no-cache' })));
  if (!got.every(r => r.ok)) return;
  const now = await Promise.all(got.map(r => r.clone().text()));
  const old = await Promise.all(N.map(f => c.match(f).then(r => r && r.text())));
  if (now.every((t, i) => t === old[i]) || !(await caches.has(VERSION))) return;
  await Promise.all([c.put('./', got[0].clone()), c.put('index.html', got[0]), c.put('data.js', got[1])]);
}
