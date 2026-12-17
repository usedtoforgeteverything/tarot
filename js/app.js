import { deriverCle, dechiffrer } from './crypto.js';
import { COUCHES, CHAMPS } from './egalite.js';
import { rendreRevision, brancherRevision } from './revision.js';
import { rendreApprendre, brancherApprendre } from './apprendre.js';
import { empreinteContenu, memoriserCle, lireCleMemorisee, oublierCle, cleValablePour, modeAutonome, champMemoriser } from './memoire-cle.js';
import { appliquer, rendreApparence, brancherReglages } from './reglages.js';

appliquer(); // jetons et thème choisis, avant tout rendu

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const etat = { cle: null, contenu: null, structure: null, meta: null, images: new Map() };

const LIBELLES = { degre: 'Degré (Jodorowsky)', synthese: 'Synthèse', mots_cles: 'Mots-clés', description: 'Description', sens_lecture: 'Sens dans une lecture', interpretations: 'Interprétations traditionnelles', voix: 'Voix de l\'arcane', couples: 'Couples', references: 'Références' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function charger() {
  etat.structure = await (await fetch('data/structure.json')).json();
  etat.meta = await (await fetch('dist/meta.json')).json();
}

async function ouvrirAvec(cle) {
  const octets = new Uint8Array(await (await fetch('dist/contenu.bin')).arrayBuffer());
  const clair = await dechiffrer(cle, octets);
  etat.contenu = JSON.parse(new TextDecoder().decode(clair));
  etat.cle = cle;
}

async function deverrouiller(phrase) {
  await ouvrirAvec(await deriverCle(phrase, etat.meta.salt, etat.meta.iterations));
}

// Au lancement : une clé mémorisée est tentée sans demander la phrase. Sel ou empreinte
// différents (contenu republié), ou GCM qui refuse : la clé est supprimée, la phrase redemandée.
async function ouvrirAvecCleMemorisee() {
  const memo = await lireCleMemorisee().catch(() => null);
  if (!memo) return;
  if (await cleValablePour(memo, etat.meta)) {
    try { await ouvrirAvec(memo.cle); return; } catch { /* clé périmée */ }
  }
  await oublierCle().catch(() => {});
}

function verrouiller() {
  etat.cle = null;
  etat.contenu = null;
  for (const url of etat.images.values()) URL.revokeObjectURL(url);
  etat.images.clear();
  location.hash = '#/';
  rendre();
}

async function imageDe(id) {
  if (etat.images.has(id)) return etat.images.get(id);
  if (!etat.contenu.images[id]) return null;
  const octets = new Uint8Array(await (await fetch(`dist/img/${id}.bin`)).arrayBuffer());
  const clair = await dechiffrer(etat.cle, octets);
  const url = URL.createObjectURL(new Blob([clair], { type: etat.contenu.images[id].type }));
  etat.images.set(id, url);
  return url;
}

function ecranDeverrouillage(erreur = '') {
  nav.hidden = true;
  app.innerHTML = `
    <form class="deverrouillage" id="formulaire">
      <h1>Tarot de Marseille</h1>
      <input type="password" id="phrase" name="phrase" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Phrase de passage" required>
      ${champMemoriser(modeAutonome())}
      <button type="submit">Ouvrir</button>
      <p class="erreur" id="erreur">${esc(erreur)}</p>
    </form>`;
  document.getElementById('formulaire').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const phrase = document.getElementById('phrase').value;
    const memoriser = document.getElementById('memoriser')?.checked === true;
    try {
      await deverrouiller(phrase);
      // Seulement après un déchiffrement réussi : une phrase fausse ne laisse rien en mémoire.
      if (memoriser) await memoriserCle(etat.cle, etat.meta.salt, await empreinteContenu(etat.meta)).catch(() => {});
      rendre();
    } catch {
      const motif = !crypto.subtle ? 'Déverrouillage impossible en HTTP : utiliser HTTPS ou localhost.' : 'Phrase incorrecte.';
      ecranDeverrouillage(motif);
    }
  });
}

function listeCartes() {
  const groupes = { majeurs: [], mineurs: [], honneurs: [] };
  for (const c of etat.structure.cartes) {
    if (c.famille === 'mineur') groupes.mineurs.push(c);
    else if (c.famille === 'honneur') groupes.honneurs.push(c);
    else groupes.majeurs.push(c);
  }
  const ligne = (c) => {
    const statut = etat.contenu.cartes[c.id]?.statut || 'vide';
    const libelle = statut === 'complet' ? '' : 'à compléter';
    return `<a href="#/fiche/${esc(c.id)}"><span>${esc(c.nombre_romain ? c.nombre_romain + ' — ' : '')}${esc(c.nom)}</span><span>${esc(libelle)}</span></a>`;
  };
  const serie = (cle) => etat.structure.series.find((s) => s.cle === cle).nom;
  const parSerie = (liste) => etat.structure.series.map((s) =>
    `<h2 class="famille-titre">${esc(s.nom)}</h2>` + liste.filter((c) => c.serie === s.cle).map(ligne).join('')
  ).join('');
  return `
    <header class="entete"><h1>Wiki</h1><div class="actions"><a class="engrenage" href="#/reglages" aria-label="Réglages"><img src="icones/reglages-engrenage.svg" alt=""></a><button type="button" id="verrou" class="secondaire">Verrouiller</button></div></header>
    <p class="discret">78 arcanes. Les quatre sources sont présentées au même rang dans chaque fiche.</p>
    <div class="liste">
      <h2 class="famille-titre">Arcanes majeurs</h2>${groupes.majeurs.map(ligne).join('')}
      <h2 class="famille-titre">Arcanes mineurs</h2>${parSerie(groupes.mineurs)}
      <h2 class="famille-titre">Honneurs</h2>${parSerie(groupes.honneurs)}
    </div>`;
}

async function ficheCarte(id) {
  const c = etat.structure.cartes.find((x) => x.id === id);
  if (!c) return '<p>Carte introuvable.</p>';
  const contenu = etat.contenu.cartes[id] || {};
  const url = await imageDe(id);
  const illustration = url ? `<img class="illustration" alt="${esc(c.nom)}, jeu Dusserre" src="${url}">` : '<p class="discret">Image non fournie.</p>';
  return `
    <p><a href="#/liste">← Encyclopédie</a></p>
    <h1 class="titre-fiche">${esc(c.nombre_romain ? c.nombre_romain + ' — ' : '')}${esc(c.nom)}</h1>${c.sous_titre ? `<p class="sous-titre">${esc(c.sous_titre)}</p>` : ''}
    ${illustration}
    ${couchesHtml(c, contenu)}`;
}

// Couches affichées sur une fiche : l'iconographie Dusserre n'est pas un texte ;
// Wirth ne traite que les majeurs (le Mat compris), jamais une arcane mineure.
function couchesVisibles(c) {
  const majeur = c.famille === 'majeur' || c.famille === 'mat';
  return COUCHES.filter((couche) => couche.cle !== 'dusserre' && (couche.cle !== 'wirth' || majeur));
}

function couchesHtml(c, contenu) {
  const couches = couchesVisibles(c).map((couche) => {
    const bloc = contenu[couche.cle] || {};
    const corps = CHAMPS.map((champ) => {
      const valeur = bloc[champ];
      if (Array.isArray(valeur) && valeur.length) return `<p><strong>${esc(LIBELLES[champ])}</strong></p><ul>${valeur.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>`;
      if (typeof valeur === 'string' && valeur.trim()) return `<p><strong>${esc(LIBELLES[champ])}</strong> — ${esc(valeur)}</p>`;
      return '';
    }).join('');
    return `<section class="carte-bloc couche"><h3>${esc(couche.titre)}</h3>${corps}</section>`;
  }).join('');
  return `<div class="couches lecture">${couches}</div>`;
}

// Aperçu des réglages de lecture : les noms des arcanes majeurs, déjà dans la structure.
function apercuLecture() {
  return etat.structure.cartes.filter((c) => c.famille === 'majeur' || c.famille === 'mat').map((c) => c.nom).join(', ') + '.';
}

async function ecranReglages() {
  const memo = await lireCleMemorisee().catch(() => null);
  return `
    <header class="entete"><h1>Réglages</h1></header>
    ${rendreApparence(esc, apercuLecture())}
    <h2 class="famille-titre">Sécurité</h2>
    <div class="carte-bloc">
      <p>${memo ? 'La clé de déverrouillage est mémorisée sur cet appareil. La phrase elle-même n\'est jamais stockée.' : 'Aucune clé mémorisée sur cet appareil. La phrase est demandée à chaque ouverture.'}</p>
      ${memo ? '<button type="button" id="oublier" class="secondaire">Oublier la phrase sur cet appareil</button>' : ''}
    </div>`;
}

function ecranProvisoire(ecran) {
const titres = { cartes: 'Cartes' };
return `<h1>${titres[ecran]}</h1><p class="discret">Écran non encore maquetté. Voir design/architecture-app-tarot.md.</p>`;
}

async function rendre() {
  if (!etat.cle) return ecranDeverrouillage();
  nav.hidden = false;
  const route = location.hash.replace(/^#\/?/, '') || 'liste';
  const [ecran, arg] = route.split('/');
  nav.querySelectorAll('a').forEach((a) => a.setAttribute('aria-current', a.dataset.onglet === ecran ? 'page' : 'false'));
  if (ecran === 'fiche') app.innerHTML = await ficheCarte(arg);
  else if (ecran === 'revision') app.innerHTML = await rendreRevision({ etat, imageDe, esc });
  else if (ecran === 'reglages') app.innerHTML = await ecranReglages();
  else if (ecran === 'apprendre') app.innerHTML = await rendreApprendre({ etat, imageDe, esc, couchesHtml, couchesVisibles }, arg);
  else if (ecran === 'cartes') app.innerHTML = ecranProvisoire(ecran);
else app.innerHTML = listeCartes();
  window.scrollTo(0, 0);
}

document.addEventListener('click', async (ev) => {
  if (ev.target.closest('#verrou')) verrouiller(); // ferme le contenu en mémoire vive ; la clé mémorisée reste
  if (ev.target.closest('#oublier') && confirm('Oublier la phrase sur cet appareil ? Elle sera redemandée à la prochaine ouverture.')) {
    await oublierCle().catch(() => {});
    rendre();
  }
});
window.addEventListener('hashchange', rendre);
brancherRevision(() => rendre());
brancherReglages(esc, apercuLecture);
brancherApprendre(() => rendre());

(async () => {
  try {
    await charger();
  } catch {
    app.innerHTML = '<p class="erreur">Impossible de charger la structure ou les métadonnées.</p>';
    return;
  }
  app.innerHTML = '<p class="discret">Ouverture…</p>';
  await ouvrirAvecCleMemorisee();
  rendre();
})();
