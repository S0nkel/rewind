// Altijd eerst het net (zo zie je updates meteen), de bewaarde versie als je offline bent.
const NAAM = 'rewind-app';
const BESTANDEN = ['./', 'index.html', 'beheer.html', 'stijl.css', 'app.js', 'muziek.js', 'ploegen.js', 'beheer.js', 'jsQR.js', 'qrcode.js',
  'songs.json', 'logo.svg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'bricolage-grotesque-latin-wght-normal.woff2', 'bricolage-grotesque-latin-ext-wght-normal.woff2',
  'poppins-latin-700-normal.woff2', 'poppins-latin-ext-700-normal.woff2'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(NAAM).then(c => c.addAll(BESTANDEN.map(b => new Request(b, { cache: 'no-cache' })))));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // YouTube nooit aanraken
  e.respondWith((async () => {
    const c = await caches.open(NAAM);
    try {
      const r = await fetch(u.href, { cache: 'no-cache' });
      if (r.ok) e.waitUntil(c.put(u.href, r.clone()));
      return r;
    } catch {
      return (await c.match(u.href, { ignoreSearch: true })) || Response.error();
    }
  })());
});
