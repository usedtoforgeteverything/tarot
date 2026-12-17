// Apprendre : une unité = une paire d'arcanes majeurs, en quatre étapes :
// lire la fiche source, nommer le point commun et la différence, restituer sans aide,
// vérifier contre la source. L'évaluation n'est pas déclarative : on compte les mots-clés
// des sources retrouvés dans la restitution. Seul le score est stocké, en clair, jamais le texte.
//
// Branchement attendu dans js/app.js (en attente du retour sur le test Safari) :
//   import { rendreApprendre, brancherApprendre } from './apprendre.js';
//   else if (ecran === 'apprendre') app.innerHTML = await rendreApprendre({ etat, imageDe, esc, couchesHtml, couchesVisibles }, arg);
//   brancherApprendre(() => rendre());
const CLE = 'tarot.apprendre.v1';
const SEUIL = 0.8; // test d'unité : huit éléments sur dix (design/architecture-app-tarot.md)

// Relations fournies par les sources. La somme 23 (Wirth) n'est pas ajoutée sans validation.
const RELATIONS = [
  { cle: 's21', titre: 'Somme 21 — Jodorowsky', paires: (n) => n.filter((a) => a <= 10).map((a) => [a, 21 - a]) },
  { cle: 'niv', titre: 'Paires de niveau — Costa', paires: (n) => n.filter((a) => a >= 1 && a <= 10).map((a) => [a, a + 10]) },
  { cle: 'deg', titre: 'Même degré numérologique', paires: (n) => {
    const degre = (x) => { while (x > 9) x = String(x).split('').reduce((s, d) => s + Number(d), 0); return x; }; // 19 → 10 → 1
    const res = [];
    const nums = n.filter((a) => a >= 1);
    for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (degre(nums[i]) === degre(nums[j])) res.push([nums[i], nums[j]]);
    return res;
  } },
];

let etape = 1;
let reponses = { commun: '', difference: '', restitution: '' };

function lire() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } }
function ecrire(d) { localStorage.setItem(CLE, JSON.stringify(d)); }

export function unites(structure) {
  const parNombre = new Map(structure.cartes.filter((c) => c.famille === 'majeur' || c.famille === 'mat').map((c) => [c.nombre ?? 0, c]));
  const nombres = [...parNombre.keys()].sort((a, b) => a - b);
  return RELATIONS.flatMap((r) => r.paires(nombres).map(([a, b]) => ({
    id: `${r.cle}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}`, relation: r.titre, cartes: [parNombre.get(a), parNombre.get(b)],
  })));
}

const normaliser = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function motsClesDe(contenu, couches) {
  return [...new Set(couches.flatMap((c) => contenu[c.cle]?.mots_cles || []).filter((m) => typeof m === 'string' && m.trim()))];
}

export function evaluer(texte, motsCles) {
  const t = ` ${normaliser(texte)} `;
  const trouves = motsCles.filter((m) => t.includes(` ${normaliser(m)} `));
  return { trouves, manques: motsCles.filter((m) => !trouves.includes(m)) };
}

function nom(c) { return `${c.nombre_romain ? c.nombre_romain + ' — ' : ''}${c.nom}`; }

export async function rendreApprendre({ etat, imageDe, esc, couchesHtml, couchesVisibles }, arg) {
  const entete = `<header class="entete"><h1>Apprendre</h1><div class="actions"><a class="engrenage" href="#/reglages" aria-label="Réglages"><img src="icones/reglages-engrenage.svg" alt=""></a></div></header>`;
  const liste = unites(etat.structure);
  const scores = lire();

  if (!arg) {
    etape = 1;
    const groupes = RELATIONS.map((r) => {
      const lignes = liste.filter((u) => u.relation === r.titre).map((u) => {
        const s = scores[u.id];
        const bilan = s ? `${s.trouves} / ${s.total}${s.trouves / s.total >= SEUIL ? ' · acquis' : ''}` : 'non vu';
        return `<a href="#/apprendre/${esc(u.id)}"><span>${esc(nom(u.cartes[0]))} · ${esc(nom(u.cartes[1]))}</span><span>${esc(bilan)}</span></a>`;
      }).join('');
      return `<h2 class="famille-titre">${esc(r.titre)}</h2>${lignes}`;
    }).join('');
    return `${entete}<p class="discret">Une unité par paire. Quatre étapes : lire, nommer, restituer, vérifier.</p><div class="liste">${groupes}</div>`;
  }

  const u = liste.find((x) => x.id === arg);
  if (!u) return `${entete}<p>Unité introuvable.</p>`;
  const titre = `<p><a href="#/apprendre">← Apprendre</a></p><h1>${esc(nom(u.cartes[0]))}<br>${esc(nom(u.cartes[1]))}</h1><p class="sous-titre">${esc(u.relation)} · étape ${etape} / 4</p>`;

  const fiches = async () => (await Promise.all(u.cartes.map(async (c) => {
    const url = await imageDe(c.id);
    return `<section><h2>${esc(nom(c))}</h2>${url ? `<img class="illustration" alt="${esc(c.nom)}, jeu Dusserre" src="${url}">` : ''}${couchesHtml(c, etat.contenu.cartes[c.id] || {})}</section>`;
  }))).join('');

  if (etape === 1) return `${titre}<p class="discret">Lire la fiche source de chaque arcane.</p>${await fiches()}
    <form class="apprendre-form" id="apprendre-form"><button type="submit">Continuer</button></form>`;

  if (etape === 2) return `${titre}
    <form class="apprendre-form" id="apprendre-form">
      <label>Point commun<textarea name="commun" rows="3" required>${esc(reponses.commun)}</textarea></label>
      <label>Différence<textarea name="difference" rows="3" required>${esc(reponses.difference)}</textarea></label>
      <button type="submit">Continuer</button>
    </form>`;

  if (etape === 3) return `${titre}
    <form class="apprendre-form" id="apprendre-form">
      <label>Restituer sans aide ce que disent les sources sur ces deux arcanes<textarea name="restitution" rows="8" required>${esc(reponses.restitution)}</textarea></label>
      <button type="submit">Vérifier</button>
    </form>`;

  const motsCles = u.cartes.flatMap((c) => motsClesDe(etat.contenu.cartes[c.id] || {}, couchesVisibles(c)));
  const r = evaluer(reponses.restitution, motsCles);
  if (motsCles.length) { scores[u.id] = { trouves: r.trouves.length, total: motsCles.length, date: Date.now() }; ecrire(scores); }
  const n = r.trouves.length;
  const bilan = motsCles.length
    ? `<p><strong>${n} mot${n > 1 ? 's' : ''}-clé${n > 1 ? 's' : ''} sur ${motsCles.length}</strong> retrouvé${n > 1 ? 's' : ''} · ${n / motsCles.length >= SEUIL ? 'acquis' : 'à reprendre'}</p>
       ${r.manques.length ? `<p class="discret">Manquants : ${r.manques.map(esc).join(', ')}</p>` : ''}`
    : '<p class="discret">Aucun mot-clé dans les sources : vérification impossible.</p>';
  return `${titre}
    <div class="carte-bloc">${bilan}</div>
    <div class="carte-bloc"><h3>Votre restitution</h3><p>${esc(reponses.restitution)}</p><h3>Point commun</h3><p>${esc(reponses.commun)}</p><h3>Différence</h3><p>${esc(reponses.difference)}</p></div>
    <h2>Les sources</h2>${await fiches()}
    <p><a class="bouton" href="#/apprendre">Terminer</a></p>`;
}

export function brancherApprendre(rafraichir) {
  document.addEventListener('submit', (ev) => {
    if (ev.target.id !== 'apprendre-form') return;
    ev.preventDefault();
    for (const [k, v] of new FormData(ev.target)) reponses[k] = v;
    etape++;
    rafraichir();
  });
  window.addEventListener('hashchange', () => { if (!/^#\/apprendre\/./.test(location.hash)) { etape = 1; reponses = { commun: '', difference: '', restitution: '' }; } });
}
