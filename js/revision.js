// Épreuve par facette : famille, série ou nombre. Dix cartes par lot ;
// l'utilisateur dit s'il reconnaît la carte, puis le nom s'affiche. Planification minimale
// (intervalles en jours) stockée localement, en clair : aucun contenu n'y figure.
const CLE = 'tarot.revision.v1';
const LOT = 10;
let facette = { type: 'famille', valeur: 'majeur' };
let file = [];
let index = 0;
let revele = false;

function lire() {
  try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; }
}
function ecrire(donnees) { localStorage.setItem(CLE, JSON.stringify(donnees)); }

function valeursFacette(structure) {
  const familles = [...new Set(structure.cartes.map((c) => c.famille))];
  const series = structure.series.map((s) => s.cle);
  const nombres = [...new Set(structure.cartes.map((c) => c.nombre).filter((n) => n !== null))].sort((a, b) => a - b);
  return { famille: familles, serie: series, nombre: nombres };
}

function cartesDeFacette(structure) {
  return structure.cartes.filter((c) => {
    if (facette.type === 'famille') return c.famille === facette.valeur;
    if (facette.type === 'serie') return c.serie === facette.valeur;
    if (facette.type === 'nombre') return String(c.nombre) === String(facette.valeur);
    return false;
  });
}

function prochaineEcheance(entree) {
  return entree ? entree.due : 0;
}

export async function rendreRevision({ etat, imageDe, esc }) {
  const valeurs = valeursFacette(etat.structure);
  if (!(valeurs[facette.type] || []).map(String).includes(String(facette.valeur))) {
    facette.valeur = (valeurs[facette.type] || [])[0] ?? '';
    file = [];
  }
  const options = (type) => (valeurs[type] || []).map((v) => {
    const libelle = type === 'serie' ? etat.structure.series.find((s) => s.cle === v).nom : v;
    const sel = String(facette.valeur) === String(v) && facette.type === type ? 'selected' : '';
    return `<option value="${esc(v)}" ${sel}>${esc(libelle)}</option>`;
  }).join('');

  const pool = cartesDeFacette(etat.structure);
  const donnees = lire();
  const maintenant = Date.now();
  if (!file.length || index >= file.length) {
    file = pool
      .filter((c) => prochaineEcheance(donnees[c.id]) <= maintenant)
      .sort((a, b) => prochaineEcheance(donnees[a.id]) - prochaineEcheance(donnees[b.id]))
      .slice(0, LOT);
    index = 0;
    revele = false;
  }

  const entete = `
    <h1>Révision</h1>
    <div class="carte-bloc">
      <label class="discret">Facette
        <select id="type-facette">
          <option value="famille" ${facette.type === 'famille' ? 'selected' : ''}>Famille</option>
          <option value="serie" ${facette.type === 'serie' ? 'selected' : ''}>Série</option>
          <option value="nombre" ${facette.type === 'nombre' ? 'selected' : ''}>Nombre</option>
        </select>
      </label>
      <label class="discret">Valeur
        <select id="valeur-facette">${options(facette.type)}</select>
      </label>
    </div>`;

  if (!file.length) {
    return `${entete}<p class="discret">Aucune carte due dans cette facette. Revenez plus tard ou changez de facette.</p>`;
  }

  const carte = file[index];
  const url = await imageDe(carte.id);
  const illustration = url ? `<img class="epreuve-carte" alt="Carte à identifier" src="${url}">` : '<p class="discret">Image non fournie.</p>';
  const nom = `${carte.nombre_romain ? carte.nombre_romain + ' — ' : ''}${carte.nom}`;
  const corps = revele
    ? `<p class="epreuve-consigne"><strong>${esc(nom)}</strong></p>
       <button type="button" id="suivante">Suivante</button>`
    : `<p class="epreuve-consigne">Reconnaissez-vous cette carte ?</p>
       <button type="button" data-note="su">Je reconnais</button>
       <button type="button" data-note="revoir">Je ne reconnais pas</button>`;
  return `${entete}
    <div class="epreuve">
      <label class="epreuve-progression"><span class="discret">${index + 1} / ${file.length}</span><progress max="${file.length}" value="${index + 1}"></progress></label>
      ${illustration}
      ${corps}
    </div>`;
}

export function brancherRevision(rafraichir) {
  document.addEventListener('click', (ev) => {
    const t = ev.target;
    if (t.id === 'suivante') { index++; revele = false; rafraichir(); }
    if (t.dataset && t.dataset.note && !revele) {
      const carte = file[index];
      const donnees = lire();
      const precedent = donnees[carte.id] || { intervalle: 0 };
      if (t.dataset.note === 'su') {
        const intervalle = Math.max(1, Math.round((precedent.intervalle || 1) * 2));
        donnees[carte.id] = { intervalle, due: Date.now() + intervalle * 86400000 };
      } else {
        donnees[carte.id] = { intervalle: 0, due: Date.now() + 10 * 60000 };
      }
      ecrire(donnees);
      revele = true;
      rafraichir();
    }
  });
  document.addEventListener('change', (ev) => {
    if (ev.target.id === 'type-facette') { facette = { type: ev.target.value, valeur: '' }; file = []; rafraichir(); }
    if (ev.target.id === 'valeur-facette') { facette.valeur = ev.target.value; file = []; rafraichir(); }
  });
}
