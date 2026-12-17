// « Mémoriser sur cet appareil » : la CryptoKey AES-GCM, non exportable, est gardée dans
// IndexedDB avec le sel qui l'a dérivée et une empreinte du contenu publié. La phrase, elle,
// n'est jamais stockée : ni en clair, ni chiffrée, ni dans localStorage ou sessionStorage.
// Si le contenu est republié (autre sel), la clé ne vaut plus rien : elle est supprimée.
const BASE = 'tarot-cle';
const MAGASIN = 'cle';
const ID = 'cle';

const promesse = (req) => new Promise((ok, ko) => { req.onsuccess = () => ok(req.result); req.onerror = () => ko(req.error); });

async function ouvrirBase() {
  const req = indexedDB.open(BASE, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(MAGASIN);
  return promesse(req);
}

export async function empreinteContenu(meta) {
  const octets = new TextEncoder().encode(`${meta.schema_version}|${meta.salt}|${meta.genere_le}`);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', octets))].map((o) => o.toString(16).padStart(2, '0')).join('');
}

export async function memoriserCle(cle, salt, empreinte) {
  if (cle.extractable) throw new Error('clé exportable : refus de la mémoriser');
  const db = await ouvrirBase();
  await promesse(db.transaction(MAGASIN, 'readwrite').objectStore(MAGASIN).put({ cle, salt, empreinte }, ID));
  db.close();
}

export async function lireCleMemorisee() {
  const db = await ouvrirBase();
  const enregistrement = await promesse(db.transaction(MAGASIN, 'readonly').objectStore(MAGASIN).get(ID));
  db.close();
  return enregistrement || null;
}

export function oublierCle() { return promesse(indexedDB.deleteDatabase(BASE)); }

// La clé mémorisée vaut pour ce contenu seulement si sel et empreinte sont ceux du meta servi.
export async function cleValablePour(enregistrement, meta) {
  return !!enregistrement && enregistrement.salt === meta.salt && enregistrement.empreinte === await empreinteContenu(meta);
}

// Mémoriser n'existe que dans l'app installée sur l'écran d'accueil (mode autonome) :
// display-mode: standalone, ou navigator.standalone sur iOS.
export function modeAutonome(fenetre = globalThis) {
  return fenetre.matchMedia?.('(display-mode: standalone)')?.matches === true || fenetre.navigator?.standalone === true;
}

// Fragment du formulaire de déverrouillage : la case en mode autonome, sinon l'invite d'installation
// (règle de Philo : ajouter à l'écran d'accueil, avec « Ouvrir comme app web » activé).
export function champMemoriser(autonome) {
  return autonome
    ? '<label><input type="checkbox" id="memoriser"> Mémoriser sur cet appareil</label>'
    : '<p class="discret">Pour garder la phrase sur cet appareil, ajoutez l\'application à l\'écran d\'accueil, avec « Ouvrir comme app web » activé, puis ouvrez-la depuis son icône.</p>';
}
