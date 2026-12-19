const ONBELLEK = 'kampus-geri-bildirim-v5';
const DOSYALAR = [
  './', './index.html', './stil.css', './app.js', './manifest.webmanifest',
  './ikon.svg', './ikon-192.png', './ikon-512.png', './sw.js',
  './lib/girdi.js', './lib/maske.js', './lib/tema.js',
  './lib/rapor.js', './lib/claude.js', './lib/ornek.js', './lib/xlsx.js',
];
const adresler = new Set(DOSYALAR.map(dosya => new URL(dosya, self.registration.scope).href));

self.addEventListener('install', olay => {
  olay.waitUntil(caches.open(ONBELLEK).then(onbellek => onbellek.addAll(DOSYALAR)));
});
self.addEventListener('activate', olay => {
  olay.waitUntil(Promise.all([
    caches.keys().then(adlar => Promise.all(adlar
      .filter(ad => ad.startsWith('kampus-geri-bildirim-') && ad !== ONBELLEK)
      .map(ad => caches.delete(ad)))),
    self.clients.claim(),
  ]));
});
self.addEventListener('fetch', olay => {
  if (olay.request.method !== 'GET' || !adresler.has(olay.request.url)) return;
  olay.respondWith(caches.open(ONBELLEK).then(async onbellek =>
    await onbellek.match(olay.request) ?? fetch(olay.request)));
});
