// Ordre des sources, fixé par Conatus : Jodorowsky, Wirth, Pas à pas, Dusserre.
// Même titre, même poids visuel pour chaque couche. Changer cet ordre ou ajouter une couche
// se fait ici seulement, et le contrôle tools/verifier.mjs le répète.
export const COUCHES = [
  { cle: 'jodorowsky', titre: 'La Voie du Tarot — Jodorowsky et Costa (2004)' },
  { cle: 'wirth', titre: 'Le Tarot des imagiers du Moyen Âge — Wirth (1966)' },
  { cle: 'pas_a_pas', titre: 'Le Tarot pas à pas — Marianne Costa' },
  { cle: 'dusserre', titre: 'Iconographie — jeu Dusserre' },
];

export const CHAMPS = ['degre', 'synthese', 'mots_cles', 'description', 'sens_lecture', 'interpretations', 'voix', 'couples', 'references'];
