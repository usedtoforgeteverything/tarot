// Service worker : coquille en cache-first, contenu chiffré mis en cache à la demande.
// Le contenu reste chiffré dans le cache ; le déchiffrement se fait dans la page.
const CACHE = 'tarot-v4';
const COQUILLE = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/crypto.js', 'js/revision.js', 'js/egalite.js', 'js/reglages.js', 'js/apprendre.js', 'js/memoire-cle.js',
  'css/tokens.css', 'data/structure.json', 'dist/meta.json', 'dist/contenu.bin',
  'icones/wiki-livre.svg', 'icones/cartes-k3.svg', 'icones/apprendre-etoile.svg', 'icones/memoire-ampoule.svg', 'icones/reglages-engrenage.svg',
  'icone-180.png', 'icone-192.png', 'icone-512.png', 'icone-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUILLE)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((trouve) => trouve || fetch(e.request).then((rep) => {
      if (rep.ok) caches.open(CACHE).then((c) => c.put(e.request, rep.clone()));
      return rep;
    }))
  );
});
