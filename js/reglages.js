// Réglages — volet Apparence, repris du modèle de Philo (config/reglages.ts, volet
// « apparence », et lib/reglages.svelte.ts). Même mécanisme : les valeurs au défaut
// n'écrivent rien, ni dans le stockage ni sur :root ; seules les valeurs choisies sont
// gardées dans localStorage (aucun contenu n'y figure). Chaque réglage écrit un jeton de
// css/tokens.css que css/style.css lit : aucun réglage décoratif.
const CLEF = 'tarot:reglages';

export const VOLET_APPARENCE = {
  id: 'apparence',
  titre: 'Apparence',
  reglages: [
    {
      id: 'police', libelle: 'Police', nature: 'choix', jeton: '--font-corps', defaut: 'Helvetica, Arial, sans-serif',
      note: 'Helvetica et Georgia viennent d’iOS : rien n’est téléchargé.',
      choix: [
        { valeur: 'Helvetica, Arial, sans-serif', libelle: 'Helvetica' },
        { valeur: "Georgia, 'Times New Roman', serif", libelle: 'Georgia' },
      ],
    },
    {
      id: 'corps', libelle: 'Taille du texte', nature: 'choix', jeton: '--lecture-corps', defaut: '16px',
      choix: ['16px', '17px', '18px', '19px', '20px', '22px', '24px'].map((v) => ({ valeur: v, libelle: v.replace('px', ' px') })),
    },
    {
      id: 'interligne', libelle: 'Interligne', nature: 'choix', jeton: '--lecture-interligne', defaut: '1.5',
      choix: [{ valeur: '1.4', libelle: 'Serré' }, { valeur: '1.5', libelle: 'Normal' }, { valeur: '1.65', libelle: 'Ample' }, { valeur: '1.8', libelle: 'Très ample' }],
    },
    {
      id: 'largeur', libelle: 'Largeur de ligne', nature: 'choix', jeton: '--lecture-largeur', defaut: '28em',
      choix: [{ valeur: '24em', libelle: 'Étroite' }, { valeur: '28em', libelle: 'Normale' }, { valeur: '34em', libelle: 'Large' }, { valeur: '100%', libelle: 'Pleine' }],
    },
    {
      id: 'marges', libelle: 'Marges', nature: 'choix', jeton: '--lecture-marge', defaut: '12px',
      choix: [{ valeur: '12px', libelle: 'Étroites' }, { valeur: '16px', libelle: 'Normales' }, { valeur: '20px', libelle: 'Larges' }, { valeur: '28px', libelle: 'Très larges' }],
    },
    {
      id: 'alignement', libelle: 'Alignement', nature: 'choix', jeton: '--justifier', defaut: 'left',
      choix: [{ valeur: 'left', libelle: 'À gauche' }, { valeur: 'justify', libelle: 'Justifié' }],
    },
    {
      id: 'cesure', libelle: 'Césure', nature: 'bascule', jeton: '--lecture-cesure', defaut: true,
      note: 'Elle ne sert qu’en justifié, et n’a d’effet que là.',
    },
  ],
};

export const TOUS_REGLAGES = VOLET_APPARENCE.reglages;
const PAR_ID = new Map(TOUS_REGLAGES.map((r) => [r.id, r]));
export const reglage = (id) => PAR_ID.get(id);
export const defautDe = (id) => reglage(id)?.defaut ?? '';

// Seules les clés connues sont lues : une clé étrangère (par exemple « theme », réglage retiré
// le 2026-12-17, l'app restant sombre) est ignorée et n'est pas réécrite.
function lus() {
  try {
    const brut = JSON.parse(localStorage.getItem(CLEF)) || {};
    return Object.fromEntries(Object.entries(brut).filter(([k]) => PAR_ID.has(k)));
  } catch { return {}; }
}
let valeurs = lus();

export const valeur = (id) => valeurs[id] ?? defautDe(id);
export const actif = (id) => valeur(id) === true;
export const libelleDe = (id) => {
  const r = reglage(id);
  if (r.nature === 'bascule') return actif(id) ? 'Activée' : 'Désactivée';
  return r.choix.find((c) => c.valeur === valeur(id))?.libelle ?? String(valeur(id));
};

// Une valeur hors liste, un mauvais type ou un réglage inconnu sont ignorés en silence,
// comme dans Philo : rien n'est écrit, la valeur en place (ou le défaut) demeure.
function admissible(r, v) {
  if (!r) return false;
  if (r.nature === 'bascule') return typeof v === 'boolean';
  return r.choix.some((c) => c.valeur === v);
}

export function poser(id, v) {
  const r = reglage(id);
  if (!admissible(r, v)) return;
  const suite = { ...valeurs };
  // Revenir au défaut, c'est effacer : le défaut doit rester celui du code.
  if (JSON.stringify(v) === JSON.stringify(r.defaut)) delete suite[id]; else suite[id] = v;
  valeurs = suite;
  try { localStorage.setItem(CLEF, JSON.stringify(valeurs)); } catch { /* sans stockage, valable pour la session */ }
  appliquer();
}

export const basculer = (id) => poser(id, !actif(id));

export function reinitialiser() {
  valeurs = {};
  try { localStorage.removeItem(CLEF); } catch { /* idem */ }
  appliquer();
}

// Écrit sur :root les jetons des réglages qui ne sont pas au défaut.
export function appliquer() {
  if (typeof document === 'undefined') return;
  const racine = document.documentElement;
  for (const r of TOUS_REGLAGES) {
    if (!r.jeton) continue;
    const v = valeur(r.id);
    if (r.id === 'cesure') {
      // La césure suit l'alignement autant que la bascule : cochée mais à gauche, rien à faire.
      // « manual » est le défaut du jeton : on n'écrit que « auto », comme pour les autres.
      if (v === true && valeur('alignement') === 'justify') racine.style.setProperty(r.jeton, 'auto'); else racine.style.removeProperty(r.jeton);
      continue;
    }
    if (v === r.defaut) racine.style.removeProperty(r.jeton); else racine.style.setProperty(r.jeton, String(v));
  }
}

// Liste groupée « Apparence » : chaque ligne montre sa valeur courante ; le choix s'applique
// aussitôt. `apercu` est un texte déjà présent dans l'app (noms de cartes), jamais inventé.
export function rendreApparence(esc, apercu = '') {
  const lignes = TOUS_REGLAGES.map((r) => {
    const tete = `<div class="rg-tete"><span class="rg-libelle">${esc(r.libelle)}</span><span class="rg-valeur">${esc(libelleDe(r.id))}</span></div>`;
    const corps = r.nature === 'bascule'
      ? `<button type="button" class="rg-bascule" role="switch" aria-checked="${actif(r.id)}" data-bascule="${esc(r.id)}">${tete}<span class="rg-interrupteur" aria-hidden="true"></span></button>`
      : `${tete}<div class="rg-choix" role="group" aria-label="${esc(r.libelle)}">${r.choix.map((c) =>
          `<button type="button" data-reglage="${esc(r.id)}" data-valeur="${esc(c.valeur)}" aria-pressed="${valeur(r.id) === c.valeur}">${esc(c.libelle)}</button>`).join('')}</div>`;
    return `<div class="rg-ligne">${corps}${r.note ? `<p class="rg-note">${esc(r.note)}</p>` : ''}</div>`;
  }).join('');
  return `<section id="apparence"><h2 class="famille-titre">${esc(VOLET_APPARENCE.titre)}</h2><div class="rg-groupe">${lignes}</div>${apercu ? `<div class="lecture rg-apercu"><p>${esc(apercu)}</p></div>` : ''}</section>`;
}

export function brancherReglages(esc, apercuDe) {
  document.addEventListener('click', (ev) => {
    const puce = ev.target.closest('[data-reglage]');
    const bascule = ev.target.closest('[data-bascule]');
    if (!puce && !bascule) return;
    if (puce) poser(puce.dataset.reglage, puce.dataset.valeur); else basculer(bascule.dataset.bascule);
    // Rendu en place : la page ne saute pas en haut.
    document.getElementById('apparence')?.replaceWith(document.createRange().createContextualFragment(rendreApparence(esc, apercuDe())));
  });
}
