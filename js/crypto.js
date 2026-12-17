// Déchiffrement côté navigateur : PBKDF2-SHA256 puis AES-256-GCM (WebCrypto).
// Format d'un fichier chiffré : [iv 12 octets][texte chiffré + étiquette GCM].
const encodeur = new TextEncoder();

function base64VersOctets(texte) {
  const brut = atob(texte);
  const octets = new Uint8Array(brut.length);
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i);
  return octets;
}

export async function deriverCle(phrase, saltB64, iterations) {
  const base = await crypto.subtle.importKey('raw', encodeur.encode(phrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: base64VersOctets(saltB64), iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
}

export async function dechiffrer(cle, octets) {
  const iv = octets.slice(0, 12);
  const charge = octets.slice(12);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, cle, charge));
}
