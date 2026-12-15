// Règles du métronome (sans son ni écran, donc faciles à tester).

// Chaque mesure : nombre de clics et façon de les regrouper.
// Dans les mesures en /8, un clic = une croche ; en /4, un clic = une noire.
// Les groupes servent à placer l'accent : 6/8 = 3 + 3, 7/8 = 2 + 2 + 3, etc.
export const MESURES = [
  { id: '2/4', temps: 2, groupes: [2] },
  { id: '3/4', temps: 3, groupes: [3] },
  { id: '4/4', temps: 4, groupes: [4] },
  { id: '5/4', temps: 5, groupes: [3, 2] },
  { id: '7/4', temps: 7, groupes: [4, 3] },
  { id: '3/8', temps: 3, groupes: [3] },
  { id: '5/8', temps: 5, groupes: [3, 2] },
  { id: '6/8', temps: 6, groupes: [3, 3] },
  { id: '7/8', temps: 7, groupes: [2, 2, 3] },
  { id: '9/8', temps: 9, groupes: [3, 3, 3] },
  { id: '12/8', temps: 12, groupes: [3, 3, 3, 3] },
];

// Force d'un clic : 0 muet, 1 faible, 2 moyen, 3 fort
export const NOMS_NIVEAUX = ['muet', 'faible', 'moyen', 'fort'];
export const niveauSuivant = (n) => (n + 1) % 4; // faible → moyen → fort → muet → faible

// Accents proposés au départ : fort au début de la mesure, moyen au début des autres groupes
export function niveauxParDefaut(id) {
  const m = MESURES.find((x) => x.id === id) || MESURES[2];
  const niveaux = new Array(m.temps).fill(1);
  let debut = 0;
  m.groupes.forEach((taille, g) => {
    niveaux[debut] = g === 0 ? 3 : 2;
    debut += taille;
  });
  return niveaux;
}

// Tap tempo : on garde les derniers appuis (en millisecondes).
// Si on s'arrête plus de 2 secondes, on recommence à zéro ; un double appui accidentel est ignoré.
export function ajouterTap(taps, t) {
  const dernier = taps[taps.length - 1];
  if (dernier !== undefined && t - dernier < 120) return taps;
  const base = dernier !== undefined && t - dernier > 2000 ? [] : taps;
  return [...base, t].slice(-8);
}
export function tempoDepuisTaps(taps) {
  if (taps.length < 2) return null;
  const moyenne = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
  return Math.min(240, Math.max(30, Math.round(60000 / moyenne)));
}

// Flash : au-dessus de 180 BPM on ne marque que le premier temps (pas plus de 3 flashs par seconde)
export const flashAutorise = (bpm, indexTemps) => bpm <= 180 || indexTemps === 0;
