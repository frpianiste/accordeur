// Calculs de la section Théorie (sans son ni écran, donc faciles à tester).
import { TYPES, GAMMES, gammeDe } from './accords.js';
import { nomDepuisMidi } from './tonalite.js';

export const nomAvecOctave = (midi) => `${nomDepuisMidi(midi)}${Math.floor(Math.round(midi) / 12) - 1}`;

/* ---------- Notes et intervalles ---------- */

// Le piano : 88 touches, de La0 (21) à Do8 (108). Le Do du milieu est le Do4 (60).
export const PIANO = { premiere: 21, derniere: 108, doCentral: 60 };
const NOIRES = new Set([1, 3, 6, 8, 10]);
export const estNoire = (midi) => NOIRES.has(((midi % 12) + 12) % 12);

export const INTERVALLES = [
  { demi: 0, nom: 'Unisson', court: '1', sens: 'la même note' },
  { demi: 1, nom: 'Seconde mineure', court: '2m', sens: 'très serré, tendu' },
  { demi: 2, nom: 'Seconde majeure', court: '2M', sens: 'un ton : un pas de gamme' },
  { demi: 3, nom: 'Tierce mineure', court: '3m', sens: 'sombre, triste' },
  { demi: 4, nom: 'Tierce majeure', court: '3M', sens: 'clair, joyeux' },
  { demi: 5, nom: 'Quarte juste', court: '4', sens: 'stable et ouverte' },
  { demi: 6, nom: 'Triton (quarte augmentée)', court: '4+', sens: 'instable, très tendu' },
  { demi: 7, nom: 'Quinte juste', court: '5', sens: 'solide et puissante' },
  { demi: 8, nom: 'Sixte mineure', court: '6m', sens: 'doux-amer' },
  { demi: 9, nom: 'Sixte majeure', court: '6M', sens: 'chaleureuse' },
  { demi: 10, nom: 'Septième mineure', court: '7m', sens: 'tendue, couleur blues' },
  { demi: 11, nom: 'Septième majeure', court: '7M', sens: 'très tendue, elle veut monter' },
  { demi: 12, nom: 'Octave', court: '8', sens: 'la même note, plus aiguë' },
];
export const intervalleDe = (demi) => INTERVALLES[Math.min(12, Math.max(0, demi))];

/* ---------- Gammes ---------- */

export const GAMMES_PROPOSEES = ['majeur', 'mineur', 'harmonique', 'melodique', 'dorien', 'phrygien', 'lydien', 'mixolydien', 'locrien', 'pentaMaj', 'pentaMin', 'blues'];
export const SENS_GAMMES = {
  majeur: 'La gamme de base : claire et joyeuse (c\'est le mode « ionien »).',
  mineur: 'Le mineur naturel : sombre et calme (c\'est le mode « éolien »).',
  harmonique: 'Mineur avec la 7ᵉ note relevée : couleur orientale, très utilisée en classique.',
  melodique: 'Mineur avec les 6ᵉ et 7ᵉ notes relevées : douce en montant, très utilisée en jazz.',
  dorien: 'Mineur avec une 6ᵉ note plus claire : le son de beaucoup de funk, de soul et de jazz.',
  phrygien: 'Mineur avec une 2ᵉ note très basse : couleur espagnole, flamenco.',
  lydien: 'Majeur avec une 4ᵉ note relevée : rêveur, lumineux, très utilisé au cinéma.',
  mixolydien: 'Majeur avec une 7ᵉ note abaissée : rock, blues, musique celtique.',
  locrien: 'Le mode le plus instable : on le rencontre surtout sur les accords demi-diminués.',
  pentaMaj: 'Cinq notes seulement : impossible de se tromper, parfaite pour improviser.',
  pentaMin: 'Cinq notes : la gamme du rock et du blues, très facile à la guitare comme au clavier.',
  blues: 'La pentatonique mineure avec une « blue note » en plus (la 5ᵉ abaissée).',
};

// Écarts entre les notes d'une gamme, en demi-tons : majeur = [2,2,1,2,2,2,1]
export function ecartsDeGamme(cle) {
  const i = GAMMES[cle].i;
  return i.map((x, k) => (k + 1 < i.length ? i[k + 1] : 12) - x);
}
const texteEcart = (e) => (e === 1 ? '½' : e === 2 ? 'T' : e === 3 ? 'T½' : String(e));
// « T – T – ½ – T – T – T – ½ » (T = un ton, ½ = un demi-ton, T½ = un ton et demi)
export const formuleGamme = (cle) => ecartsDeGamme(cle).map(texteEcart).join(' – ');

/* ---------- Accords d'une tonalité ---------- */

const PAR_SIGNATURE = new Map(TYPES.map((t) => [t.i.join(','), t]));
const nomAccord = (racine, type) => (type.suffixe ? `${racine} ${type.suffixe}` : racine);

// Les 7 accords bâtis sur les 7 notes d'une tonalité (en empilant une note sur deux)
export function accordsDeLaTonalite(cle) {
  const nomGamme = cle.mode === 'majeur' ? 'majeur' : 'mineur';
  const g = gammeDe(cle.tonique, nomGamme);
  const pcs = GAMMES[nomGamme].i.map((x) => (cle.tonique + x) % 12);
  const ROMAINS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  return pcs.map((racine, d) => {
    const iv = (k) => (pcs[(d + k) % 7] - racine + 12) % 12;
    const tierce = iv(2), quinte = iv(4), septieme = iv(6);
    const triade = PAR_SIGNATURE.get([0, tierce, quinte].join(','));
    const quatre = PAR_SIGNATURE.get([0, tierce, quinte, septieme].join(','));
    let romain = ROMAINS[d];
    if (tierce === 3) romain = romain.toLowerCase();
    if (quinte === 6) romain += '°';
    const notesDe = (ks) => ks.map((k) => g.notes[(d + k) % 7]);
    const pcsDe = (ks) => ks.map((k) => pcs[(d + k) % 7]);
    return {
      degre: d + 1,
      romain,
      triade: { nom: nomAccord(g.notes[d], triade), typeId: triade.id, notes: notesDe([0, 2, 4]), pcs: pcsDe([0, 2, 4]) },
      septieme: { nom: nomAccord(g.notes[d], quatre), typeId: quatre.id, notes: notesDe([0, 2, 4, 6]), pcs: pcsDe([0, 2, 4, 6]) },
    };
  });
}

// Les enchaînements les plus courants, écrits en degrés
export const PROGRESSIONS = {
  majeur: [
    { nom: 'I – IV – V', degres: [1, 4, 5], sens: 'Le trio de base : rock, blues, folk, gospel.' },
    { nom: 'I – V – vi – IV', degres: [1, 5, 6, 4], sens: 'Des centaines de chansons pop.' },
    { nom: 'vi – IV – I – V', degres: [6, 4, 1, 5], sens: 'Les mêmes accords, mais en partant du vi : plus mélancolique.' },
    { nom: 'ii – V – I', degres: [2, 5, 1], sens: 'La cadence du jazz : de la tension, puis le retour « à la maison ».' },
    { nom: 'I – vi – IV – V', degres: [1, 6, 4, 5], sens: 'La grande progression des années 50.' },
  ],
  mineur: [
    { nom: 'i – iv – v', degres: [1, 4, 5], sens: 'Le trio de base en mineur.' },
    { nom: 'i – VI – III – VII', degres: [1, 6, 3, 7], sens: 'Très utilisée en pop, en rock et dans les musiques de film.' },
    { nom: 'i – VII – VI – VII', degres: [1, 7, 6, 7], sens: 'Un va-et-vient puissant, très rock.' },
  ],
};
export function progressionDansCle(degres, cle, septiemes = false) {
  const accords = accordsDeLaTonalite(cle);
  return degres.map((d) => ({ ...accords[d - 1], ...(septiemes ? accords[d - 1].septieme : accords[d - 1].triade), romain: accords[d - 1].romain }));
}

// Transposer : de combien de demi-tons passe-t-on d'une tonalité à une autre ?
export function ecartEntreTonalites(a, b) {
  const haut = (((b.tonique - a.tonique) % 12) + 12) % 12;
  return { haut, bas: haut === 0 ? 0 : 12 - haut };
}

/* ---------- Rythme ---------- */

export const VALEURS = [
  { id: 'ronde', nom: 'Ronde', temps: 4, silence: 'pause', compte: '1 – 2 – 3 – 4' },
  { id: 'blanche', nom: 'Blanche', temps: 2, silence: 'demi-pause', compte: '1 – 2' },
  { id: 'noire', nom: 'Noire', temps: 1, silence: 'soupir', compte: '1' },
  { id: 'croche', nom: 'Croche', temps: 0.5, silence: 'demi-soupir', compte: '1 et' },
  { id: 'double', nom: 'Double-croche', temps: 0.25, silence: 'quart de soupir', compte: '1 e et a' },
];
export const combienDansUneMesure4Temps = (v) => 4 / v.temps;

// Syllabes pour compter à voix haute : en /4 on compte les temps (1 2 3 4), en /8 on compte les groupes (1 la li, 2 la li)
export function compterMesure(mesure) {
  if (mesure.id.endsWith('/4')) return Array.from({ length: mesure.temps }, (_, k) => String(k + 1));
  const syllabes = [];
  mesure.groupes.forEach((taille, g) => {
    syllabes.push(String(g + 1));
    for (let k = 1; k < taille; k++) syllabes.push(k === 1 ? 'la' : 'li');
  });
  return syllabes;
}
export const SUBDIVISIONS = [
  { n: 1, nom: 'Une par temps', mots: (t) => [String(t)] },
  { n: 2, nom: 'Deux par temps (croches)', mots: (t) => [String(t), 'et'] },
  { n: 3, nom: 'Trois par temps (triolets)', mots: (t) => [String(t), 'la', 'li'] },
  { n: 4, nom: 'Quatre par temps (doubles-croches)', mots: (t) => [String(t), 'e', 'et', 'a'] },
];
export const compterSubdivision = (temps, n) => Array.from({ length: temps }, (_, k) => SUBDIVISIONS[n - 1].mots(k + 1)).flat();

// Rythmes de batterie : chaque piste est la liste des pas (0 = le premier) où l'on frappe.
// 16 pas = 4 temps de 4 doubles-croches ; 6 pas = une mesure de 6/8 (6 croches).
export const RYTHMES_BATTERIE = [
  { id: 'rock', nom: 'Rock de base', mesure: '4/4', pas: 8, sens: 'Charleston en croches, grosse caisse sur les temps 1 et 3, caisse claire sur les temps 2 et 4. La base de milliers de morceaux.',
    pistes: { charleston: [0, 1, 2, 3, 4, 5, 6, 7], caisse: [2, 6], grosse: [0, 4] } },
  { id: 'disco', nom: 'Quatre sur le plancher', mesure: '4/4', pas: 8, sens: 'La grosse caisse bat tous les temps (comme un cœur) : c\'est le rythme du disco et de la danse.',
    pistes: { charleston: [1, 3, 5, 7], caisse: [2, 6], grosse: [0, 2, 4, 6] } },
  { id: 'ballade', nom: 'Balade en 6/8', mesure: '6/8', pas: 6, sens: 'Six croches par mesure, regroupées par trois : grosse caisse sur le 1, caisse claire sur le 4.',
    pistes: { charleston: [0, 1, 2, 3, 4, 5], caisse: [3], grosse: [0] } },
];

// Les éléments de la batterie
export const BATTERIE = [
  { id: 'grosse', nom: 'Grosse caisse', geste: 'Se joue au pied droit.', sens: 'Le « boum » grave. Elle marque les temps forts et soutient la basse.' },
  { id: 'caisse', nom: 'Caisse claire', geste: 'Se joue à la baguette, au centre.', sens: 'Le « clac » sec, en général sur les temps 2 et 4. Elle donne le côté « groove ».' },
  { id: 'tom-aigu', nom: 'Tom aigu', geste: 'Se joue à la baguette, à gauche.', sens: 'Le plus aigu des fûts suspendus : sert aux roulements et aux transitions (« fills »).' },
  { id: 'tom-medium', nom: 'Tom medium', geste: 'Se joue à la baguette, au milieu.', sens: 'Son médium : il descend le roulement entre le tom aigu et le tom basse.' },
  { id: 'tom-basse', nom: 'Tom basse', geste: 'Posé sur le sol, à droite.', sens: 'Le plus grave des toms : il termine les roulements avec du poids.' },
  { id: 'charleston', nom: 'Charleston', geste: 'Deux cymbales : la pédale gauche les ferme ou les ouvre.', sens: 'Le battement régulier du rythme. Fermé : sec. Ouvert : long et qui « chuinte ».' },
  { id: 'crash', nom: 'Cymbale crash', geste: 'Se frappe sur le bord.', sens: 'Un coup d\'accent, puissant, pour marquer un début de partie.' },
  { id: 'ride', nom: 'Cymbale ride', geste: 'Se frappe sur le dessus.', sens: 'Remplace le charleston dans les passages plus ouverts : son long, qui flotte.' },
];

/* ---------- Basse ---------- */

// 4 cordes, de la plus grave à la plus aiguë : Mi1, La1, Ré2, Sol2 (une octave sous les 4 cordes graves de la guitare)
export const CORDES_BASSE_MIDI = [28, 33, 38, 43];
export const NOMS_CORDES_BASSE = ['Mi', 'La', 'Ré', 'Sol'];
export const FRETTES = 12;
export const noteDuManche = (corde, frette) => CORDES_BASSE_MIDI[corde] + frette;
// Où trouver une note (0 = Do … 11 = Si) sur les 12 premières cases ?
export function positionsDeNote(pc) {
  const res = [];
  CORDES_BASSE_MIDI.forEach((base, corde) => {
    for (let frette = 0; frette <= FRETTES; frette++) if ((base + frette) % 12 === pc) res.push({ corde, frette });
  });
  return res;
}

// Comment appeler chaque note d'un accord dans une phrase (« tonique + tierce majeure + quinte »)
export function nomDegreAccord(demi, typeId) {
  if (demi === 2) return typeId === 'sus2' ? 'seconde' : 'neuvième';
  if (demi === 5) return typeId.includes('sus4') ? 'quarte' : 'onzième';
  if (demi === 9 && (typeId === 'dim7')) return 'septième diminuée';
  return { 0: 'tonique', 1: 'neuvième mineure', 3: 'tierce mineure', 4: 'tierce majeure', 6: 'quinte diminuée', 7: 'quinte juste', 8: 'quinte augmentée', 9: 'sixte', 10: 'septième mineure', 11: 'septième majeure' }[demi];
}
// Les types d'accords montrés dans l'écran Théorie, du plus simple au plus riche
export const ACCORDS_PROPOSES = ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4', '6', '7', 'maj7', 'm7', 'm7b5', 'dim7', 'add9', '9'];
export const SENS_ACCORDS = {
  maj: 'Clair, ouvert, joyeux : c\'est l\'accord de base.',
  min: 'Plus sombre, plus triste : la tierce est plus basse d\'un demi-ton.',
  dim: 'Tendu et instable : deux tierces mineures empilées.',
  aug: 'Étrange, en suspens : deux tierces majeures empilées.',
  sus2: 'Ni majeur ni mineur : la tierce est remplacée par la seconde. Aérien.',
  sus4: 'Ni majeur ni mineur : la tierce est remplacée par la quarte. Il « demande » à se résoudre.',
  '6': 'Un accord majeur avec une sixte : doux, un peu rétro.',
  '7': 'L\'accord de dominante : il crée une tension qui veut retomber sur l\'accord suivant. Le son du blues.',
  maj7: 'Majeur avec la septième majeure : velouté, rêveur.',
  m7: 'Mineur avec la septième mineure : doux et feutré. Très présent en soul et en jazz.',
  m7b5: 'Le « demi-diminué » : sombre et tendu, souvent avant une résolution en mineur.',
  dim7: 'Quatre notes à égale distance (trois demi-tons) : très instable, utilisé comme passage.',
  add9: 'Un accord majeur avec une neuvième : brillant, très utilisé en pop.',
  '9': 'Un accord de 7ᵉ avec une neuvième en plus : riche, funky.',
};
