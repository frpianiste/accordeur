// Reconnaissance d'accords : on regarde quelles des 12 notes sonnent (sans tenir compte de
// l'octave), puis on cherche l'accord dont les notes ressemblent le plus à ce qu'on entend.
// Ensuite on donne la ou les gammes qui vont avec cet accord.
import { midiDepuisFrequence } from './tonalite.js';

// Les accords reconnus : intervalles en demi-tons depuis la racine.
// `gamme` = gamme conseillée (+ une autre possible), voir GAMMES plus bas.
export const TYPES = [
  { id: 'maj', suffixe: '', libelle: 'majeur', i: [0, 4, 7], gamme: ['majeur', 'lydien'] },
  { id: 'min', suffixe: 'm', libelle: 'mineur', i: [0, 3, 7], gamme: ['mineur', 'dorien'] },
  { id: '5', suffixe: '5', libelle: 'quinte (power chord)', i: [0, 7], gamme: ['majeur', 'mineur'] },
  { id: 'sus2', suffixe: 'sus2', libelle: 'suspendu 2', i: [0, 2, 7], gamme: ['majeur', 'mixolydien'] },
  { id: 'sus4', suffixe: 'sus4', libelle: 'suspendu 4', i: [0, 5, 7], gamme: ['majeur', 'mixolydien'] },
  { id: 'dim', suffixe: 'dim', libelle: 'diminué', i: [0, 3, 6], gamme: ['locrien', 'diminue'] },
  { id: 'aug', suffixe: 'aug', libelle: 'augmenté', i: [0, 4, 8], gamme: ['tonEntier', 'lydienAug'] },
  { id: '6', suffixe: '6', libelle: 'sixte', i: [0, 4, 7, 9], gamme: ['majeur', 'lydien'] },
  { id: 'm6', suffixe: 'm6', libelle: 'mineur sixte', i: [0, 3, 7, 9], gamme: ['dorien', 'melodique'] },
  { id: '7', suffixe: '7', libelle: 'septième (dominante)', i: [0, 4, 7, 10], gamme: ['mixolydien', 'blues'] },
  { id: 'maj7', suffixe: 'maj7', libelle: 'septième majeure', i: [0, 4, 7, 11], gamme: ['majeur', 'lydien'] },
  { id: 'm7', suffixe: 'm7', libelle: 'mineur septième', i: [0, 3, 7, 10], gamme: ['dorien', 'mineur'] },
  { id: 'mMaj7', suffixe: 'm(maj7)', libelle: 'mineur, septième majeure', i: [0, 3, 7, 11], gamme: ['melodique', 'harmonique'] },
  { id: 'm7b5', suffixe: 'm7♭5', libelle: 'demi-diminué', i: [0, 3, 6, 10], gamme: ['locrien', 'locrien'] },
  { id: 'dim7', suffixe: 'dim7', libelle: 'septième diminuée', i: [0, 3, 6, 9], gamme: ['diminue', 'harmonique'] },
  { id: '7sus4', suffixe: '7sus4', libelle: 'septième suspendue 4', i: [0, 5, 7, 10], gamme: ['mixolydien', 'dorien'] },
  { id: 'add9', suffixe: 'add9', libelle: 'ajout de neuvième', i: [0, 2, 4, 7], gamme: ['majeur', 'lydien'] },
  { id: 'madd9', suffixe: 'm(add9)', libelle: 'mineur, ajout de neuvième', i: [0, 2, 3, 7], gamme: ['mineur', 'dorien'] },
  { id: '69', suffixe: '6/9', libelle: 'sixte neuvième', i: [0, 2, 4, 7, 9], gamme: ['majeur', 'lydien'] },
  { id: '9', suffixe: '9', libelle: 'neuvième', i: [0, 2, 4, 7, 10], gamme: ['mixolydien', 'blues'] },
  { id: 'maj9', suffixe: 'maj9', libelle: 'neuvième majeure', i: [0, 2, 4, 7, 11], gamme: ['majeur', 'lydien'] },
  { id: 'm9', suffixe: 'm9', libelle: 'mineur neuvième', i: [0, 2, 3, 7, 10], gamme: ['dorien', 'mineur'] },
  { id: 'm11', suffixe: 'm11', libelle: 'mineur onzième', i: [0, 2, 3, 5, 7, 10], gamme: ['dorien', 'mineur'] },
  { id: '7#5', suffixe: '7♯5', libelle: 'septième, quinte augmentée', i: [0, 4, 8, 10], gamme: ['tonEntier', 'mixolydien'] },
  { id: '7b5', suffixe: '7♭5', libelle: 'septième, quinte diminuée', i: [0, 4, 6, 10], gamme: ['lydienDom', 'tonEntier'] },
  { id: '7b9', suffixe: '7♭9', libelle: 'septième, neuvième mineure', i: [0, 1, 4, 7, 10], gamme: ['phrygienDom', 'diminue'] },
  { id: '7#9', suffixe: '7♯9', libelle: 'septième, neuvième augmentée', i: [0, 3, 4, 7, 10], gamme: ['altere', 'blues'] },
];

// Les gammes : intervalles depuis la tonique. `nom` s'écrit après « Do » : « Do majeur ».
export const GAMMES = {
  majeur: { nom: 'majeur', i: [0, 2, 4, 5, 7, 9, 11] },
  mineur: { nom: 'mineur naturel', i: [0, 2, 3, 5, 7, 8, 10] },
  harmonique: { nom: 'mineur harmonique', i: [0, 2, 3, 5, 7, 8, 11] },
  melodique: { nom: 'mineur mélodique', i: [0, 2, 3, 5, 7, 9, 11] },
  dorien: { nom: 'dorien', i: [0, 2, 3, 5, 7, 9, 10] },
  mixolydien: { nom: 'mixolydien', i: [0, 2, 4, 5, 7, 9, 10] },
  lydien: { nom: 'lydien', i: [0, 2, 4, 6, 7, 9, 11] },
  lydienAug: { nom: 'lydien augmenté', i: [0, 2, 4, 6, 8, 9, 11] },
  lydienDom: { nom: 'lydien dominant', i: [0, 2, 4, 6, 7, 9, 10] },
  locrien: { nom: 'locrien', i: [0, 1, 3, 5, 6, 8, 10] },
  phrygienDom: { nom: 'phrygien dominant', i: [0, 1, 4, 5, 7, 8, 10] },
  altere: { nom: 'altéré', i: [0, 1, 3, 4, 6, 8, 10] },
  tonEntier: { nom: 'par tons entiers', i: [0, 2, 4, 6, 8, 10] },
  diminue: { nom: 'diminué (ton, demi-ton)', i: [0, 2, 3, 5, 6, 8, 9, 11] },
  blues: { nom: 'blues', i: [0, 3, 5, 6, 7, 10] },
  phrygien: { nom: 'phrygien', i: [0, 1, 3, 5, 7, 8, 10] },
  pentaMaj: { nom: 'pentatonique majeure', i: [0, 2, 4, 7, 9] },
  pentaMin: { nom: 'pentatonique mineure', i: [0, 3, 5, 7, 10] },
};

// Noms des notes. Les tonalités avec bémols (Ré♭, Mi♭, La♭, Si♭) en majeur, avec dièses (Do♯, Sol♯) en mineur.
const NOTES_MAJ = ['Do', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const NOTES_MIN = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'Si♭', 'Si'];
const LETTRES = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const LETTRE_PC = [0, 2, 4, 5, 7, 9, 11];
// Quelle lettre pour chaque intervalle (3 = tierce mineure → « Mi♭ » en partant de Do, etc.)
const PAS_LETTRE = [0, 1, 1, 2, 2, 3, 4, 4, 4, 5, 6, 6];

const tableRacine = (type) => (type && type.i.includes(3) ? NOTES_MIN : NOTES_MAJ);

// Nom de la note à `intervalle` demi-tons de la racine, avec la bonne lettre (La majeur : Do♯, pas Ré♭).
export function nomDeNote(racine, nomRacine, intervalle, pas) {
  const pc = (racine + intervalle) % 12;
  const lettre = (LETTRES.indexOf(nomRacine.replace(/[♯♭]/g, '')) + pas) % 7;
  const ecart = ((pc - LETTRE_PC[lettre] + 18) % 12) - 6;
  if (ecart === 0) return LETTRES[lettre];
  if (ecart === 1) return LETTRES[lettre] + '♯';
  if (ecart === -1) return LETTRES[lettre] + '♭';
  return NOTES_MAJ[pc]; // cas rare (double dièse…) : on prend un nom simple
}

export function nomsAccord(racine, type) {
  const nomRacine = tableRacine(type)[racine];
  return {
    racine: nomRacine,
    notes: type.i.map((x) => nomDeNote(racine, nomRacine, x, PAS_LETTRE[x])),
  };
}

// La gamme `cle` construite sur `tonique` ; `type` sert à choisir bémols ou dièses.
export function gammeDe(tonique, cle, type) {
  const g = GAMMES[cle];
  const nomTonique = tableRacine(type ?? { i: g.i })[tonique];
  const notes = g.i.map((x, k) => nomDeNote(tonique, nomTonique, x, g.i.length === 7 ? k : PAS_LETTRE[x]));
  return { cle, nom: `${nomTonique} ${g.nom}`, tonique: nomTonique, notes, pcs: g.i.map((x) => (tonique + x) % 12) };
}

/* ---------- Tonalité choisie par l'utilisateur ---------- */

// Les 24 tonalités proposées : { id: '0:majeur', tonique: 0, mode: 'majeur', nom: 'Do majeur' }
export const CLES = ['majeur', 'mineur'].flatMap((mode) =>
  Array.from({ length: 12 }, (_, t) => ({
    id: `${t}:${mode}`,
    tonique: t,
    mode,
    nom: `${(mode === 'mineur' ? NOTES_MIN : NOTES_MAJ)[t]} ${mode}`,
  })),
);
export const cleDepuisId = (id) => CLES.find((c) => c.id === id) ?? null;

// Notes de la tonalité (la 6e et la 7e du mineur peuvent être relevées : gamme harmonique et mélodique)
const ECHELLE = { majeur: [0, 2, 4, 5, 7, 9, 11], mineur: [0, 2, 3, 5, 7, 8, 10] };
const notesDeLaCle = (cle) => {
  const base = ECHELLE[cle.mode].map((x) => (cle.tonique + x) % 12);
  return cle.mode === 'mineur' ? [...base, (cle.tonique + 9) % 12, (cle.tonique + 11) % 12] : base;
};
// Poids de chaque degré : la tonique, la dominante et la sous-dominante reviennent le plus souvent
const POIDS_DEGRE = { majeur: [0.04, 0.02, 0.01, 0.03, 0.03, 0.02, 0], mineur: [0.04, 0.01, 0.02, 0.03, 0.03, 0.02, 0.02] };
const ROMAINS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

// Rend le degré de la racine dans la tonalité (0 à 6), ou -1 si la racine n'y est pas
export const degreDe = (racine, cle) => ECHELLE[cle.mode].findIndex((x) => (cle.tonique + x) % 12 === racine);

// Ajustement du score d'un accord selon la tonalité : un accord dont toutes les notes sont dans la tonalité
// est favorisé, un accord avec des notes étrangères est un peu défavorisé (sans jamais être interdit).
export function ajustementCle(racine, type, cle) {
  if (!cle) return 0;
  const dedans = new Set(notesDeLaCle(cle));
  const dehors = type.i.filter((x) => !dedans.has((racine + x) % 12)).length;
  let ajust = dehors === 0 ? 0.05 : -0.03 * Math.min(dehors, 3);
  const d = degreDe(racine, cle);
  if (d >= 0) ajust += POIDS_DEGRE[cle.mode][d];
  return ajust;
}

// « IV », « vi », « vii° »… : majuscule si l'accord est majeur, minuscule s'il est mineur
export function degreDansCle(racine, type, cle) {
  if (!cle) return null;
  const d = degreDe(racine, cle);
  if (d < 0) return { hors: true, romain: null };
  const dedans = new Set(notesDeLaCle(cle));
  const horsCle = type.i.some((x) => !dedans.has((racine + x) % 12));
  let r = ROMAINS[d];
  if (type.i.includes(3)) r = r.toLowerCase();
  if (type.id === 'dim' || type.id === 'dim7') r += '°';
  if (type.id === 'm7b5') r += 'ø';
  return { hors: horsCle, romain: r, numero: d + 1 };
}

/* ---------- Reconnaissance ---------- */

const norme = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));

// Une vraie note ne sonne pas seule : elle fait aussi vibrer ses harmoniques (2×, 3×, 4×… sa fréquence).
// Le 3e harmonique tombe sur la quinte, le 5e sur la tierce majeure, le 7e près de la septième mineure.
// On en tient compte pour ne pas confondre un Do majeur avec un Do 7.
const HARMONIQUES = [0, 0, 7, 0, 4, 7, 10, 0]; // note (en demi-tons au-dessus) des harmoniques 1 à 8
const profilNote = () => {
  const p = new Array(12).fill(0);
  HARMONIQUES.forEach((x, k) => { p[x] += 1 / (k + 1); });
  return p;
};
const PROFIL = profilNote();

// Ce qu'on devrait entendre si cet accord était joué par un instrument réel
function modele(racine, type) {
  const m = new Array(12).fill(0);
  for (const x of type.i) for (let d = 0; d < 12; d++) m[(racine + x + d) % 12] += PROFIL[d];
  return m;
}
const MODELES = [];
for (const type of TYPES) for (let racine = 0; racine < 12; racine++) {
  const m = modele(racine, type);
  MODELES.push({ racine, type, m, n: norme(m) });
}

// chroma : 12 nombres (Do, Do♯, Ré…). basse : numéro de la note la plus grave entendue, ou null.
// Rend une liste d'accords possibles du plus probable au moins probable.
export function classerAccords(chroma, basse = null, cle = null) {
  const n = norme(chroma);
  if (!n) return [];
  const res = [];
  for (const { racine, type, m, n: nm } of MODELES) {
    let prod = 0;
    for (let p = 0; p < 12; p++) prod += chroma[p] * m[p];
    let score = prod / (n * nm) - 0.015 * Math.max(0, type.i.length - 3); // 1 = identique ; les accords simples d'abord
    if (basse !== null && basse !== undefined) {
      if (basse === racine) score += 0.05;
      else if (type.i.some((x) => (racine + x) % 12 === basse)) score += 0.015;
      else score -= 0.05;
    }
    res.push({ racine, type, base: score, score: score + ajustementCle(racine, type, cle) });
  }
  return res.sort((a, b) => b.score - a.score);
}

export const SEUIL_ACCORD = 0.78;

// Rend { sorte: 'accord'|'note'|'rien', … }. Ne rend 'accord' que si on est assez sûr.
export function reconnaitre(chroma, basse = null, cle = null) {
  if (!chroma) return { sorte: 'rien' };
  const total = chroma.reduce((s, x) => s + x, 0) || 1;
  const fort = [...chroma.keys()].sort((a, b) => chroma[b] - chroma[a]);
  // Une seule note domine : ce n'est pas un accord (ses harmoniques ne comptent pas)
  if (chroma[fort[0]] / total > 0.55) return { sorte: 'note', note: fort[0] };
  const classes = classerAccords(chroma, basse, cle);
  const meilleur = classes[0];
  // La tonalité aide à choisir entre deux accords, mais ne sert pas à décider s'il y a un accord ou non
  if (!meilleur || meilleur.base < SEUIL_ACCORD) return { sorte: 'rien' };
  const dessus = classes.filter((c) => c.score >= meilleur.score - 0.04 && c !== meilleur);
  // Un même jeu de notes peut avoir plusieurs noms (Do6 = La m7) : on garde les autres noms
  const memeNotes = (a, b) => {
    const s = (c) => [...new Set(c.type.i.map((x) => (c.racine + x) % 12))].sort((p, q) => p - q).join();
    return s(a) === s(b);
  };
  const autres = dessus.filter((c) => memeNotes(c, meilleur) || c.score >= meilleur.score - 0.02).slice(0, 3);
  return { sorte: 'accord', ...decrire(meilleur, cle), autres: autres.map((c) => decrire(c, cle)), score: meilleur.score };
}

export function decrire({ racine, type }, cle = null) {
  const { racine: nomRacine, notes } = nomsAccord(racine, type);
  let gammes = type.gamme.filter((c, k, t) => t.indexOf(c) === k).map((c) => gammeDe(racine, c, type));
  const degre = degreDansCle(racine, type, cle);
  // Si l'accord appartient à la tonalité choisie, la gamme de cette tonalité passe en premier
  if (cle && degre && !degre.hors) {
    const g = gammeDe(cle.tonique, cle.mode === 'majeur' ? 'majeur' : 'mineur', cle.mode === 'mineur' ? { i: [0, 3, 7] } : undefined);
    g.deLaTonalite = true;
    gammes = [g, ...gammes.filter((x) => [...x.pcs].sort().join() !== [...g.pcs].sort().join())].slice(0, 3);
  }
  return {
    racine,
    typeId: type.id,
    nom: type.suffixe ? `${nomRacine} ${type.suffixe}` : nomRacine,
    libelle: `${nomRacine} ${type.libelle}`,
    notes,
    pcs: type.i.map((x) => (racine + x) % 12),
    degre,
    gammes,
  };
}

/* ---------- Écoute du micro ---------- */

// L'analyseur du navigateur range le volume de MIN_DB à MAX_DB sur 0-255.
export const MIN_DB = -100, MAX_DB = -20;
const PLAGE_DB = MAX_DB - MIN_DB;

// Transforme l'image du son (octets 0-255) en 12 notes + la note la plus grave ; null si trop silencieux.
export function chromaAccord(octets, sampleRate, fftSize) {
  let max = 0;
  for (const v of octets) if (v > max) max = v;
  if (max < 85) return null;
  const chroma = new Float64Array(12);
  const graves = []; // les pics graves : [fréquence, force, note]
  let forceGrave = 0;
  const pas = sampleRate / fftSize;
  const debut = Math.max(2, Math.ceil(55 / pas));
  const fin = Math.min(octets.length - 3, Math.floor(4200 / pas));
  let total = 0;
  for (let i = debut; i <= fin; i++) {
    const v = octets[i];
    if (v > octets[i - 1] && v >= octets[i + 1] && v > max - 150) {
      // on affine la position du pic entre deux cases
      const a = octets[i - 1], c = octets[i + 1];
      const decal = a - 2 * v + c !== 0 ? (0.5 * (a - c)) / (a - 2 * v + c) : 0;
      const f = (i + decal) * pas;
      const pc = ((Math.round(midiDepuisFrequence(f)) % 12) + 12) % 12;
      const poids = 10 ** (((v - 255) / 255) * (PLAGE_DB / 20)); // le poids suit la force réelle du son
      chroma[pc] += poids;
      if (f < 260) { graves.push([f, poids, pc]); if (poids > forceGrave) forceGrave = poids; }
      total += poids;
    }
  }
  if (!total) return null;
  // La note grave de l'accord = le pic le plus BAS qui compte vraiment (au moins 40 % du plus fort pic grave).
  // Les pics plus aigus sont souvent les harmoniques ou les autres notes de l'accord.
  let basse = null;
  const reels = graves.filter(([, w]) => w >= forceGrave * 0.4).sort((a, b) => a[0] - b[0]);
  if (reels.length && forceGrave >= total * 0.03) basse = reels[0][2];
  return { chroma: chroma.map((x) => x / total), basse };
}

const cleResultat = (res) => (res.sorte === 'accord' ? 'a' + res.racine + res.typeId : res.sorte === 'note' ? 'n' + res.note : 'r');

export class EcouteAccords {
  constructor(onResultat) {
    this.onResultat = onResultat;
    this.actif = false;
    this.cle = null; // tonalité choisie par l'utilisateur (ou null)
    this.entree = null; // dernier son entendu, pour recalculer si on change de tonalité
    this.affiche = null;
  }

  // Appelé quand l'utilisateur change de tonalité : on recalcule tout de suite avec le dernier son
  changerCle(cle) {
    this.cle = cle;
    if (!this.actif || !this.entree) return;
    const res = reconnaitre(this.entree.chroma, this.entree.basse, cle);
    this.affiche = cleResultat(res);
    this.onResultat(res, false);
  }

  async demarrer() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('micro indisponible sur cette adresse (il faut une adresse https)');
    }
    this.ctx = new (window.AudioContext || window.webkitAudioContext)(); // iPhone : pendant l'appui
    const reprise = this.ctx.resume();
    try {
      this.flux = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) {
      this.ctx.close();
      this.ctx = null;
      throw e;
    }
    await reprise;
    const analyseur = this.ctx.createAnalyser();
    analyseur.fftSize = 16384;
    analyseur.smoothingTimeConstant = 0.4;
    analyseur.minDecibels = MIN_DB; // plage large : un son fort ne « sature » pas
    analyseur.maxDecibels = MAX_DB;
    this.ctx.createMediaStreamSource(this.flux).connect(analyseur);
    const octets = new Uint8Array(analyseur.frequencyBinCount);
    const lisse = new Float64Array(12);
    let silence = 0;
    let candidat = null, vus = 0;
    this.affiche = null;
    this.entree = null;
    this.actif = true;
    this.minuteur = setInterval(() => {
      analyseur.getByteFrequencyData(octets);
      const r = chromaAccord(octets, this.ctx.sampleRate, analyseur.fftSize);
      if (!r) {
        if (++silence >= 6) { lisse.fill(0); candidat = null; vus = 0; this.entree = null; if (this.affiche) { this.affiche = null; this.onResultat({ sorte: 'rien' }, true); } }
        return;
      }
      silence = 0;
      for (let p = 0; p < 12; p++) lisse[p] = lisse[p] * 0.55 + r.chroma[p] * 0.45; // on lisse pour éviter de sauter
      this.entree = { chroma: Float64Array.from(lisse), basse: r.basse };
      const res = reconnaitre(lisse, r.basse, this.cle);
      const cle = cleResultat(res);
      // il faut voir la même chose 3 fois de suite avant de changer l'affichage
      if (cle === candidat) vus++; else { candidat = cle; vus = 1; }
      if (vus >= 3 && cle !== this.affiche) { this.affiche = cle; this.onResultat(res, false); }
    }, 120);
  }

  arreter() {
    clearInterval(this.minuteur);
    this.actif = false;
    this.flux?.getTracks().forEach((t) => t.stop());
    this.ctx?.close();
    this.flux = this.ctx = null;
  }
}
