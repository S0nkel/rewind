// Altijd eerst het net (zo zie je updates meteen), de bewaarde versie als je offline bent.
const NAAM = 'rewind-app-19';
const BESTANDEN = ['./', 'index.html', 'beheer.html', 'stijl.css', 'app.js', 'muziek.js', 'klein.js', 'luister.js', 'mp3-encoder.js', 'mp3-encoder.wasm', 'ploegen.js', 'kaart.js', 'github.js', 'beheer.js', 'slot.js', 'beginscherm.js', 'jsQR.js', 'qrcode.js',
  'songs.json', 'songs-lille.json', 'ontwerp.js', 'themas.json', 'pakket.json', 'themas.js', 'show.js', 'mascotte.js', 'show.css', 'online.html', 'online.js', 'kamer.js', 'speler.js', 'logo.svg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-vol.png',
  'bricolage-grotesque-latin-opsz-normal.woff2', 'bricolage-grotesque-latin-ext-opsz-normal.woff2', 'uitleg.jpg', 'raad.jpg', 'tv.jpg', 'promo.jpg',
  'open-sans-latin-700-normal.woff2', 'open-sans-latin-ext-700-normal.woff2', 'open-sans-latin-400-italic.woff2', 'open-sans-latin-ext-400-italic.woff2', 'poppins-latin-700-normal.woff2', 'poppins-latin-ext-700-normal.woff2'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(NAAM).then(c => Promise.allSettled(BESTANDEN.map(b => c.add(new Request(b, { cache: 'no-cache' }))))));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith('rewind-app') && x !== NAAM).map(x => caches.delete(x))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // GitHub nooit aanraken
  if (/\.(mp4|bin)$/.test(u.pathname)) return; // video heeft deelverzoeken nodig, muziek bewaart de app zelf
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
