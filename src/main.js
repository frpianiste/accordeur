import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import './style.css';
import { Metronome } from './metronome.js';
import { NOMS_NIVEAUX, niveauxParDefaut, niveauSuivant, ajouterTap, tempoDepuisTaps, flashAutorise } from './rythme.js';
import { Accordeur, INSTRUMENTS } from './accordeur.js';
import { Tonalite, nomDepuisMidi, NOTES, decalageDepuisDo, formaterDecalage, transpositionDepuisDo } from './tonalite.js';
import { EcouteAccords, CLES, cleDepuisId } from './accords.js';
import { Voix } from './voix.js';
import { Percussion, ecartCourt } from './percussion.js';
import { Enregistreur } from './enregistreur.js';
import { initTheorie, arreterTheorie } from './theorie-ui.js';
import { tonaliteDepuisSignal, estimerBPM, encoderWav } from './analyse.js';

const $ = (id) => document.getElementById(id);

/* ---------- Onglets ---------- */
let dernierOnglet = 'metro';
function afficher(nom) {
  for (const v of ['metro', 'accord', 'accords', 'voix', 'percu', 'theorie']) {
    $('vue-' + v).hidden = v !== nom;
    $('onglet-' + v).setAttribute('aria-selected', v === nom);
  }
  $('vue-infos').hidden = true;
  document.body.dataset.outil = nom;
  dernierOnglet = nom;
  if (nom !== 'metro') arreterMetronome();
  if (nom !== 'accord') arreterAccordeur();
  if (nom !== 'accords') arreterAccords();
  if (nom !== 'voix') { arreterTonalite(); arreterCercle(); arreterEnreg(); }
  if (nom !== 'percu') arreterPercussion();
  if (nom !== 'theorie') arreterTheorie();
}
$('onglet-metro').onclick = () => afficher('metro');
$('onglet-accord').onclick = () => afficher('accord');
$('onglet-accords').onclick = () => afficher('accords');
$('onglet-voix').onclick = () => afficher('voix');
$('onglet-percu').onclick = () => afficher('percu');
$('onglet-theorie').onclick = () => afficher('theorie');
initTheorie();

/* ---------- Pages d'information (confidentialité, contact, à propos) ---------- */
function afficherInfo(nom) {
  for (const v of ['metro', 'accord', 'accords', 'voix', 'percu', 'theorie']) $('vue-' + v).hidden = true;
  arreterMetronome(); arreterAccordeur(); arreterAccords(); arreterTonalite(); arreterCercle(); arreterEnreg(); arreterPercussion(); arreterTheorie();
  $('vue-infos').hidden = false;
  document.body.dataset.outil = 'infos';
  for (const a of document.querySelectorAll('#vue-infos article')) a.hidden = a.id !== 'info-' + nom;
  window.scrollTo(0, 0);
}
for (const b of document.querySelectorAll('[data-info]')) b.onclick = () => afficherInfo(b.dataset.info);
$('info-retour').onclick = () => afficher(dernierOnglet);

/* ---------- Mode d'emploi : ouvert sur grand écran, replié sur téléphone ---------- */
const grandEcran = window.matchMedia('(min-width: 60rem)');
function reglerModesEmploi() {
  for (const d of document.querySelectorAll('details.mode-emploi')) d.open = grandEcran.matches;
}
grandEcran.addEventListener('change', reglerModesEmploi);
reglerModesEmploi();

/* ---------- Onglets au clavier : flèches gauche/droite, Début, Fin ---------- */
for (const liste of document.querySelectorAll('[role="tablist"]')) {
  liste.addEventListener('keydown', (e) => {
    const onglets = [...liste.querySelectorAll('[role="tab"]')];
    const i = onglets.indexOf(document.activeElement);
    if (i < 0) return;
    let j = null;
    if (e.key === 'ArrowRight') j = (i + 1) % onglets.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + onglets.length) % onglets.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = onglets.length - 1;
    if (j === null) return;
    e.preventDefault();
    onglets[j].focus();
    onglets[j].click();
  });
}

/* ---------- Voix : « Note en direct », « Tonalité 10 s » ou « Enregistrer » ---------- */
function afficherModeVoix(mode) {
  const vues = { cercle: 'vue-cercle-int', tonal: 'vue-tonal-int', enreg: 'vue-enreg-int' };
  for (const [m, id] of Object.entries(vues)) {
    $(id).hidden = m !== mode;
    $('mode-' + m).setAttribute('aria-selected', m === mode);
  }
  if (mode !== 'cercle') arreterCercle();
  if (mode !== 'tonal') arreterTonalite();
  if (mode !== 'enreg') arreterEnreg();
}
$('mode-cercle').onclick = () => afficherModeVoix('cercle');
$('mode-tonal').onclick = () => afficherModeVoix('tonal');
$('mode-enreg').onclick = () => afficherModeVoix('enreg');

/* ---------- Métronome ---------- */
const affichage = $('bpm'), curseur = $('curseur'), mesure = $('mesure'), division = $('division');
const temps = $('temps'), jouer = $('jouer'), tap = $('tap');
const flashCase = $('flash'), flashEcran = $('flash-ecran'), flashNote = $('flash-note');

// Petit éclair blanc sur tout l'écran ; plus fort sur un temps fort
const FORCE_FLASH = [0.15, 0.2, 0.3, 0.45];
function eclair(niveau) {
  flashEcran.animate?.([{ opacity: FORCE_FLASH[niveau] }, { opacity: 0 }], { duration: 180, easing: 'ease-out' });
}

const metro = new Metronome((b, niveau) => {
  [...temps.children].forEach((p, i) => p.classList.toggle('actif', i === b));
  if (flashCase.checked && flashAutorise(metro.bpm, b)) eclair(niveau);
});

const libelleTemps = (i) => `Temps ${i + 1} : ${NOMS_NIVEAUX[metro.niveaux[i]]}`;

// Un bouton par temps : on appuie dessus pour changer sa force
function dessinerTemps() {
  temps.innerHTML = '';
  const n = metro.niveaux.length;
  temps.style.setProperty('--par-ligne', n > 8 ? Math.ceil(n / 2) : n);
  metro.niveaux.forEach((niveau, i) => {
    const p = document.createElement('button');
    p.type = 'button';
    p.textContent = i + 1;
    p.dataset.niveau = niveau;
    p.setAttribute('aria-label', libelleTemps(i));
    p.onclick = () => {
      metro.niveaux[i] = niveauSuivant(metro.niveaux[i]);
      p.dataset.niveau = metro.niveaux[i];
      p.setAttribute('aria-label', libelleTemps(i));
    };
    temps.appendChild(p);
  });
}

function regler(bpm) {
  metro.bpm = Math.min(240, Math.max(30, bpm));
  affichage.textContent = metro.bpm;
  curseur.value = metro.bpm;
}

function arreterMetronome() {
  metro.stop();
  [...temps.children].forEach((p) => p.classList.remove('actif'));
  jouer.textContent = 'Démarrer';
  jouer.classList.remove('marche');
}

$('moins').onclick = () => regler(metro.bpm - 1);
$('plus').onclick = () => regler(metro.bpm + 1);
curseur.oninput = () => regler(Number(curseur.value));
mesure.onchange = () => { metro.niveaux = niveauxParDefaut(mesure.value); dessinerTemps(); };
division.onchange = () => { metro.division = Number(division.value); };

let taps = [];
tap.onclick = () => {
  taps = ajouterTap(taps, performance.now());
  const bpm = tempoDepuisTaps(taps);
  if (bpm) regler(bpm);
};

// Flash : désactivé si l'appareil demande moins d'animations
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  flashCase.disabled = true;
  flashNote.textContent = "Flash désactivé : ton appareil demande moins d'animations.";
}

jouer.onclick = () => {
  if (metro.running) return arreterMetronome();
  metro.start();
  jouer.textContent = 'Arrêter';
  jouer.classList.add('marche');
};

dessinerTemps();

/* ---------- Accordeur : guitare, basse ou chromatique ---------- */
const liste = $('cordes');
const noteEl = $('note'), etatEl = $('etat'), aiguille = $('aiguille'), micro = $('micro');
let instrument = 'guitare';

// Liste des cordes de l'instrument choisi (cachée en mode chromatique)
function dessinerCordes() {
  const cordes = INSTRUMENTS[instrument].cordes;
  liste.innerHTML = '';
  liste.hidden = !cordes;
  (cordes || []).forEach((c) => {
    const li = document.createElement('li');
    li.textContent = c.nom.split(' ')[0]; // Mi, La, Ré, Sol, Si, Mi (en français)
    li.title = `${c.nom} (${c.note})`;
    liste.appendChild(li);
  });
  liste.style.setProperty('--n', (cordes || []).length || 1);
}

function montrer(r) {
  const inst = INSTRUMENTS[instrument];
  [...liste.children].forEach((li, i) => li.classList.toggle('actif', !!r && inst.cordes[i] === r.corde));
  if (!r) {
    noteEl.textContent = '–';
    etatEl.textContent = inst.consigne;
    etatEl.classList.remove('juste');
    aiguille.style.left = '50%';
    aiguille.classList.remove('juste');
    return;
  }
  const c = Math.max(-50, Math.min(50, r.cents));
  const juste = Math.abs(r.cents) < 5;
  noteEl.textContent = r.note;
  if (r.octave !== null) { // chromatique : on montre aussi l'octave (La 4 = le La à 440 Hz)
    const o = document.createElement('small');
    o.textContent = r.octave;
    noteEl.appendChild(o);
  }
  const ecart = `${r.cents > 0 ? '+' : r.cents < 0 ? '−' : ''}${Math.abs(Math.round(r.cents))} cents`;
  if (inst.cordes) {
    etatEl.textContent = juste ? 'Accordée' : r.cents < 0 ? 'Trop bas : serre la corde' : 'Trop haut : desserre la corde';
  } else {
    etatEl.textContent = juste ? 'Juste' : `${r.cents < 0 ? 'Un peu bas' : 'Un peu haut'} (${ecart})`;
  }
  etatEl.classList.toggle('juste', juste);
  aiguille.style.left = `${50 + c}%`;
  aiguille.classList.toggle('juste', juste);
}

const accordeur = new Accordeur(montrer, instrument);

function arreterAccordeur() {
  accordeur.arreter();
  montrer(null);
  micro.textContent = 'Activer le micro';
  micro.classList.remove('marche');
}

async function demarrerAccordeur() {
  const erreur = $('erreur');
  erreur.hidden = true;
  try {
    await accordeur.demarrer();
    micro.textContent = 'Arrêter le micro';
    micro.classList.add('marche');
  } catch (e) {
    accordeur.arreter();
    erreur.textContent = `Micro impossible (${e.name} : ${e.message}). Vérifie l'autorisation du micro pour ce site, puis réessaie.`;
    erreur.hidden = false;
  }
}

micro.onclick = () => (accordeur.actif ? arreterAccordeur() : demarrerAccordeur());

// Changer d'instrument : si le micro écoute, on redémarre tout de suite (le toucher suffit, pas de nouvelle autorisation)
async function changerInstrument(nom) {
  if (nom === instrument) return;
  const ecoutait = accordeur.actif;
  if (ecoutait) arreterAccordeur();
  instrument = nom;
  accordeur.instrument = nom;
  for (const n of Object.keys(INSTRUMENTS)) $('instr-' + n).setAttribute('aria-selected', n === nom);
  dessinerCordes();
  montrer(null);
  if (ecoutait) await demarrerAccordeur();
}
for (const n of Object.keys(INSTRUMENTS)) $('instr-' + n).onclick = () => changerInstrument(n);
dessinerCordes();
montrer(null);

/* ---------- Accords : reconnaît l'accord joué et donne sa gamme ---------- */
const accNom = $('acc-nom'), accLib = $('acc-libelle'), accAutres = $('acc-autres'), accDegre = $('acc-degre');
const accCle = $('acc-tonalite'), accCleInfo = $('acc-cle-info');
const gammeBloc = $('gamme-bloc'), gammeChoix = $('gamme-choix'), gammeTitre = $('gamme-titre'), gammeNotes = $('gamme-notes');
const clavier = $('clavier'), legende = $('clavier-legende'), accMicro = $('acc-micro');
const MSG_ACCORD = 'Joue un accord (au moins deux notes ensemble)';
let accordActuel = null, gammeChoisie = 0;

// Clavier de piano sur 2 octaves, dessiné une fois ; les touches s'allument selon l'accord et la gamme
const BLANCHES = [0, 2, 4, 5, 7, 9, 11];
const NB_BLANCHES = 14;
for (let i = 0; i < NB_BLANCHES; i++) {
  const t = document.createElement('span');
  t.className = 'touche blanche';
  t.dataset.pc = BLANCHES[i % 7];
  clavier.appendChild(t);
}
for (let i = 0; i < NB_BLANCHES - 1; i++) {
  if (![0, 1, 3, 4, 5].includes(i % 7)) continue;
  const t = document.createElement('span');
  t.className = 'touche noire';
  t.dataset.pc = BLANCHES[i % 7] + 1;
  t.style.left = `${((i + 1) / NB_BLANCHES) * 100}%`;
  clavier.appendChild(t);
}
function allumerClavier(accordPcs, gammePcs) {
  for (const t of clavier.children) {
    const pc = Number(t.dataset.pc);
    t.classList.toggle('accord', accordPcs.includes(pc));
    t.classList.toggle('gamme', !accordPcs.includes(pc) && gammePcs.includes(pc));
  }
}

function montrerGamme() {
  const g = accordActuel.gammes[gammeChoisie];
  gammeTitre.textContent = g.deLaTonalite ? `Gamme de la tonalité : ${g.nom}` : `Gamme : ${g.nom}`;
  gammeNotes.replaceChildren(...g.notes.map((n, k) => {
    const li = document.createElement('li');
    li.textContent = n;
    if (accordActuel.notes.includes(n)) li.classList.add('dans-accord');
    if (k === 0) li.classList.add('tonique');
    return li;
  }));
  [...gammeChoix.children].forEach((b, k) => b.setAttribute('aria-pressed', k === gammeChoisie));
  allumerClavier(accordActuel.pcs, g.pcs);
}

function montrerAccord(res, silence) {
  accordActuel = null;
  accAutres.hidden = accDegre.hidden = true;
  gammeBloc.hidden = legende.hidden = true;
  allumerClavier([], []);
  accNom.classList.remove('long');
  if (silence || !res || res.sorte === 'rien') {
    accNom.textContent = '–';
    accLib.textContent = silence || !res ? MSG_ACCORD : "Pas d'accord reconnu. Joue plus fort ou rapproche le micro.";
    return;
  }
  if (res.sorte === 'note') {
    accNom.textContent = NOTES[res.note];
    accLib.textContent = 'Une seule note. Joue au moins deux notes ensemble pour avoir un accord.';
    return;
  }
  accordActuel = res;
  gammeChoisie = 0;
  accNom.textContent = res.nom;
  accNom.classList.toggle('long', res.nom.length > 6);
  accLib.textContent = `${res.libelle} : ${res.notes.join(' – ')}`;
  if (res.autres.length) {
    accAutres.textContent = 'Peut aussi s\'appeler : ' + res.autres.map((a) => a.nom).join(', ');
    accAutres.hidden = false;
  }
  if (res.degre) {
    accDegre.textContent = res.degre.hors
      ? 'Cet accord n\'est pas dans la tonalité choisie'
      : `Dans ${cleChoisie.nom} : accord ${res.degre.romain} (${res.degre.numero}${res.degre.numero === 1 ? 'er' : 'e'} degré)`;
    accDegre.hidden = false;
  }
  gammeChoix.replaceChildren(...res.gammes.map((g, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = g.deLaTonalite ? `${g.nom} (la tonalité)` : g.nom;
    b.onclick = () => { gammeChoisie = k; montrerGamme(); };
    return b;
  }));
  gammeBloc.hidden = legende.hidden = false;
  montrerGamme();
}

const ecouteAccords = new EcouteAccords(montrerAccord);

// Tonalité choisie par l'utilisateur (gardée sur l'appareil pour la prochaine fois)
let cleChoisie = null;
{
  const aucune = document.createElement('option');
  aucune.value = '';
  aucune.textContent = 'Je ne sais pas (tous les accords)';
  accCle.appendChild(aucune);
  for (const mode of ['majeur', 'mineur']) {
    const groupe = document.createElement('optgroup');
    groupe.label = mode === 'majeur' ? 'Tonalités majeures' : 'Tonalités mineures';
    for (const c of CLES.filter((x) => x.mode === mode)) {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = c.nom;
      groupe.appendChild(o);
    }
    accCle.appendChild(groupe);
  }
  try { cleChoisie = cleDepuisId(localStorage.getItem('accordeur-tonalite')); } catch { /* stockage bloqué : tant pis */ }
}
function montrerCle() {
  accCle.value = cleChoisie ? cleChoisie.id : '';
  if (!cleChoisie) { accCleInfo.hidden = true; return; }
  accCleInfo.textContent = `${cleChoisie.nom} : ${transpositionDepuisDo(cleChoisie.tonique).texte} depuis Do`;
  accCleInfo.hidden = false;
}
accCle.onchange = () => {
  cleChoisie = cleDepuisId(accCle.value);
  try { cleChoisie ? localStorage.setItem('accordeur-tonalite', cleChoisie.id) : localStorage.removeItem('accordeur-tonalite'); } catch { /* idem */ }
  montrerCle();
  ecouteAccords.changerCle(cleChoisie);
};
ecouteAccords.cle = cleChoisie;
montrerCle();

function arreterAccords() {
  ecouteAccords.arreter();
  accMicro.textContent = 'Activer le micro';
  accMicro.classList.remove('marche');
}

accMicro.onclick = async () => {
  const erreur = $('acc-erreur');
  erreur.hidden = true;
  if (ecouteAccords.actif) return arreterAccords();
  try {
    await ecouteAccords.demarrer();
    accMicro.textContent = 'Arrêter le micro';
    accMicro.classList.add('marche');
    accLib.textContent = MSG_ACCORD;
  } catch (e) {
    ecouteAccords.arreter();
    erreur.textContent = `Micro impossible (${e.name} : ${e.message}). Vérifie l'autorisation du micro pour ce site, puis réessaie.`;
    erreur.hidden = false;
  }
};
montrerAccord(null, true);
accLib.textContent = 'Appuie sur le bouton, puis joue un accord';

/* ---------- Tonalité ---------- */
const tonalite = new Tonalite();
const tonaliteEl = $('tonalite'), etatTonal = $('tonal-etat'), progres = $('progres');
const tonalTranspo = $('tonal-transpo');
const autres = $('autres'), ecouter = $('ecouter'), erreurTonal = $('erreur-tonal');
const DUREE = 10;

function reinitialiserTonalite() {
  progres.hidden = true;
  progres.value = 0;
  ecouter.textContent = 'Écouter 10 secondes';
  ecouter.classList.remove('marche');
}

function arreterTonalite() {
  tonalite.arreter();
  reinitialiserTonalite();
}

ecouter.onclick = async () => {
  erreurTonal.hidden = true;
  if (tonalite.actif) return arreterTonalite();
  tonaliteEl.textContent = '…';
  autres.hidden = true;
  tonalTranspo.hidden = true;
  etatTonal.textContent = 'Écoute en cours : chante, joue ou mets la musique';
  progres.hidden = false;
  ecouter.textContent = 'Arrêter';
  ecouter.classList.add('marche');
  try {
    await tonalite.demarrer(
      DUREE,
      (f) => { progres.value = Math.round(f * 100); },
      (classement) => {
        reinitialiserTonalite();
        if (!classement) {
          tonaliteEl.textContent = '–';
          etatTonal.textContent = "Pas assez de son. Rapproche le téléphone de la source et réessaie.";
          return;
        }
        tonaliteEl.textContent = classement[0].nom;
        tonalTranspo.textContent = 'Transposition depuis Do : ' + transpositionDepuisDo(classement[0].tonique).texte;
        tonalTranspo.hidden = false;
        etatTonal.textContent = classement[0].score < 0.5
          ? 'Résultat incertain : essaie plus longtemps ou plus près.'
          : 'Tonalité la plus probable';
        autres.textContent = 'Autres possibilités : ' + classement[1].nom + ', ' + classement[2].nom;
        autres.hidden = false;
        ecouter.textContent = 'Écouter à nouveau';
      },
    );
  } catch (e) {
    tonalite.arreter();
    reinitialiserTonalite();
    tonaliteEl.textContent = '–';
    etatTonal.textContent = 'Chante, joue ou mets de la musique près du micro';
    erreurTonal.textContent = `Micro impossible (${e.name} : ${e.message}). Vérifie l'autorisation du micro pour ce site, puis réessaie.`;
    erreurTonal.hidden = false;
  }
};

/* ---------- Cercle : écart en demi-tons par rapport au 00 ---------- */
const SVG = 'http://www.w3.org/2000/svg';
const point = (angle, r) => {
  const a = (angle * Math.PI) / 180;
  return [150 + r * Math.sin(a), 150 - r * Math.cos(a)];
};
// 24 graduations (une tous les 15°) : 00 en haut, +1…+12 à droite, −1…−12 à gauche
for (let k = -11; k <= 12; k++) {
  const angle = k * 15;
  const [x1, y1] = point(angle, 98), [x2, y2] = point(angle, 108);
  const tic = document.createElementNS(SVG, 'line');
  tic.setAttribute('class', k === 0 ? 'tic zero' : 'tic');
  tic.setAttribute('x1', x1); tic.setAttribute('y1', y1);
  tic.setAttribute('x2', x2); tic.setAttribute('y2', y2);
  $('graduations').appendChild(tic);
}
for (let k = -11; k <= 12; k++) {
  const angle = k * 15;
  const [x, y] = point(angle, 128);
  const t = document.createElementNS(SVG, 'text');
  t.setAttribute('class', k === 0 ? 'num zero' : 'num');
  t.setAttribute('x', x); t.setAttribute('y', y);
  t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'central');
  t.textContent = k === 12 ? '12' : formaterDecalage(k).replace('+', '');
  $('graduations').appendChild(t);
}
// En bas, un seul « 12 » (+12 et −12 se rejoignent) : un petit − à gauche et + à droite le précisent
{
  const [x, y] = point(180, 140);
  const moins = document.createElementNS(SVG, 'text');
  moins.setAttribute('class', 'signe');
  moins.setAttribute('x', x - 14); moins.setAttribute('y', y);
  moins.setAttribute('text-anchor', 'middle'); moins.setAttribute('dominant-baseline', 'central');
  moins.textContent = '−';
  $('graduations').appendChild(moins);
  const plus = document.createElementNS(SVG, 'text');
  plus.setAttribute('class', 'signe');
  plus.setAttribute('x', x + 14); plus.setAttribute('y', y);
  plus.setAttribute('text-anchor', 'middle'); plus.setAttribute('dominant-baseline', 'central');
  plus.textContent = '+';
  $('graduations').appendChild(plus);
}

const nomNote = nomDepuisMidi;
const cEtat = $('c-etat'), cNote = $('c-note'), cDec = $('c-decalage');
const cEcouter = $('c-ecouter'), cErreur = $('c-erreur');
function poserAiguille(demiTons) {
  const d = Math.max(-12, Math.min(12, demiTons));
  $('aiguille-c').setAttribute('transform', `rotate(${d * 15} 150 150)`);
}

const cercle = new Voix((midi) => {
  if (midi === null) {
    cNote.textContent = '–';
    cDec.textContent = '';
    return;
  }
  const ecart = decalageDepuisDo(midi);
  poserAiguille(ecart);
  cNote.textContent = nomNote(midi);
  cDec.textContent = formaterDecalage(ecart);
  cEtat.textContent = '00 = Do';
});

function arreterCercle() {
  cercle.arreter();
  cEcouter.textContent = 'Écouter';
  cEcouter.classList.remove('marche');
}

cEcouter.onclick = async () => {
  cErreur.hidden = true;
  if (cercle.actif) return arreterCercle();
  try {
    await cercle.demarrer();
    cEcouter.textContent = 'Arrêter';
    cEcouter.classList.add('marche');
  } catch (e) {
    cercle.arreter();
    cErreur.textContent = `Micro impossible (${e.name} : ${e.message}). Vérifie l'autorisation du micro pour ce site, puis réessaie.`;
    cErreur.hidden = false;
  }
};

/* ---------- Enregistrer (1 min max) : tonalité + BPM, l'audio n'est gardé que sur demande ---------- */
const enreg = new Enregistreur();
const DUREE_MAX_ENREG = 60;
const eBtn = $('e-enregistrer'), eEtat = $('e-etat'), eProg = $('e-progres'), eAudio = $('e-audio');
const eTranspo = $('e-transpo'), eTonal = $('e-tonalite'), eBpm = $('e-bpm'), eAutres = $('e-autres'), eRes = $('e-resultats');
const eGarder = $('e-garder'), eSuppr = $('e-supprimer'), eErreur = $('e-erreur');
let eUrl = null;

// Supprime l'audio de la mémoire et remet l'écran à zéro
function effacerEnreg() {
  if (eUrl) URL.revokeObjectURL(eUrl);
  eUrl = null;
  eAudio.pause();
  eAudio.removeAttribute('src');
  eAudio.hidden = eRes.hidden = eGarder.hidden = eSuppr.hidden = eAutres.hidden = eTranspo.hidden = eProg.hidden = eErreur.hidden = true;
  eProg.value = 0;
  eBtn.disabled = false;
  eBtn.textContent = 'Enregistrer (1 min max)';
  eBtn.classList.remove('marche');
  eEtat.textContent = 'Appuie sur « Enregistrer », puis chante ou joue (1 minute maximum)';
}
function arreterEnreg() {
  enreg.abandonner();
  effacerEnreg();
}

async function analyserEnreg(son, sr) {
  eBtn.classList.remove('marche');
  eProg.hidden = true;
  if (son.length < sr * 5) {
    effacerEnreg();
    eEtat.textContent = 'Trop court : enregistre au moins 5 secondes.';
    return;
  }
  eBtn.disabled = true;
  eBtn.textContent = 'Analyse…';
  eEtat.textContent = 'Analyse en cours…';
  await new Promise((r) => setTimeout(r, 50)); // laisse l'écran s'afficher avant le calcul
  const classement = tonaliteDepuisSignal(son, sr);
  const tempo = estimerBPM(son, sr);
  eTonal.textContent = classement ? classement[0].nom : 'pas assez de son';
  if (classement) {
    eTranspo.textContent = 'Transposition depuis Do : ' + transpositionDepuisDo(classement[0].tonique).texte;
    eTranspo.hidden = false;
    eAutres.textContent = 'Autres possibilités : ' + classement[1].nom + ', ' + classement[2].nom;
    eAutres.hidden = false;
  }
  if (tempo && tempo.confiance >= 0.25) {
    eBpm.textContent = (tempo.confiance < 0.45 ? '≈ ' : '') + Math.round(tempo.bpm) + ' BPM';
  } else {
    eBpm.textContent = 'pas de pulsation claire';
  }
  eRes.hidden = false;
  eUrl = URL.createObjectURL(encoderWav(son, sr));
  eAudio.src = eUrl;
  eAudio.hidden = eGarder.hidden = eSuppr.hidden = false;
  eBtn.disabled = false;
  eBtn.textContent = 'Enregistrer à nouveau';
  eEtat.textContent = "Réécoute, puis garde l'audio si tu veux. Il sera supprimé si tu quittes cet écran ou si tu recommences.";
}

eBtn.onclick = async () => {
  if (enreg.actif) return enreg.arreter();
  effacerEnreg();
  eBtn.disabled = true;
  eEtat.textContent = 'Autorise le micro…';
  try {
    await enreg.demarrer(
      DUREE_MAX_ENREG,
      (sec) => {
        eProg.value = sec;
        eEtat.textContent = `Enregistrement… ${Math.floor(sec)} s / ${DUREE_MAX_ENREG} s`;
      },
      analyserEnreg,
    );
    eProg.hidden = false;
    eBtn.disabled = false;
    eBtn.textContent = 'Arrêter et analyser';
    eBtn.classList.add('marche');
  } catch (e) {
    effacerEnreg();
    eErreur.textContent = `Micro impossible (${e.name} : ${e.message}). Vérifie l'autorisation du micro pour ce site, puis réessaie.`;
    eErreur.hidden = false;
  }
};
eGarder.onclick = () => {
  const a = document.createElement('a');
  a.href = eUrl;
  a.download = 'enregistrement-accordeur.wav';
  document.body.appendChild(a);
  a.click();
  a.remove();
  eEtat.textContent = "Audio enregistré dans tes fichiers. Il sera supprimé de l'app si tu quittes cet écran.";
};
eSuppr.onclick = effacerEnreg;

/* ---------- Percussions : caisse claire, tom aigu, tom medium, tom basse — 2 peaux chacun ---------- */
const FUTS = {
  claire: $('fut-claire'),
  aigu: $('fut-aigu'),
  medium: $('fut-medium'),
  basse: $('fut-basse'),
};
const PEAUX = { frappe: $('peau-frappe'), resonance: $('peau-resonance') };
let futActuel = 'claire', peauActuelle = 'frappe';
const pNote = $('p-note'), pFreq = $('p-freq'), pCible = $('p-cible');
const pEcart = $('p-ecart'), pDeuxPeaux = $('p-deux-peaux');
const pEcouter = $('p-ecouter'), pErreur = $('p-erreur');
const pMeterBarre = $('p-meter-barre'), pMeterSeuil = $('p-meter-seuil'), pMeterEtat = $('p-meter-etat');
// Une note cible par fût ET par peau (frappe et résonance réglées séparément)
const cibles = {
  claire: { frappe: '', resonance: '' },
  aigu: { frappe: '', resonance: '' },
  medium: { frappe: '', resonance: '' },
  basse: { frappe: '', resonance: '' },
};

function rafraichirAffichage() {
  pCible.value = cibles[futActuel][peauActuelle];
  pNote.textContent = '–';
  pFreq.innerHTML = '&nbsp;';
  pEcart.innerHTML = '&nbsp;';
  const { frappe, resonance } = cibles[futActuel];
  if (frappe && resonance) {
    const ecart = ecartCourt(frappe, resonance);
    pDeuxPeaux.textContent = ecart === 0
      ? `Les deux peaux visent la même note (${frappe})`
      : ecart > 0
        ? `Résonance ${ecart} demi-ton${ecart > 1 ? 's' : ''} au-dessus de la frappe`
        : `Résonance ${-ecart} demi-ton${-ecart > 1 ? 's' : ''} en dessous de la frappe`;
    pDeuxPeaux.classList.add('renseigne');
  } else {
    pDeuxPeaux.innerHTML = '&nbsp;';
    pDeuxPeaux.classList.remove('renseigne');
  }
}

function choisirFut(nom) {
  futActuel = nom;
  for (const [k, bouton] of Object.entries(FUTS)) bouton.setAttribute('aria-selected', k === nom);
  rafraichirAffichage();
}
FUTS.claire.onclick = () => choisirFut('claire');
FUTS.aigu.onclick = () => choisirFut('aigu');
FUTS.medium.onclick = () => choisirFut('medium');
FUTS.basse.onclick = () => choisirFut('basse');

function choisirPeau(nom) {
  peauActuelle = nom;
  for (const [k, bouton] of Object.entries(PEAUX)) bouton.setAttribute('aria-selected', k === nom);
  rafraichirAffichage();
}
PEAUX.frappe.onclick = () => choisirPeau('frappe');
PEAUX.resonance.onclick = () => choisirPeau('resonance');

pCible.onchange = () => { cibles[futActuel][peauActuelle] = pCible.value; rafraichirAffichage(); };

const percussion = new Percussion(
  (coup) => {
    if (!coup) {
      pNote.textContent = '?';
      pFreq.textContent = 'Son pas assez net';
      pEcart.innerHTML = '&nbsp;';
      return;
    }
    pNote.textContent = coup.note;
    pFreq.textContent = `${coup.freq.toFixed(1)} Hz`;
    const cible = cibles[futActuel][peauActuelle];
    if (!cible) { pEcart.innerHTML = '&nbsp;'; return; }
    const ecart = ecartCourt(coup.note, cible);
    pEcart.textContent = ecart === 0
      ? `Accordée sur ${cible}`
      : ecart > 0
        ? `${ecart} demi-ton${ecart > 1 ? 's' : ''} trop bas : tends la peau`
        : `${-ecart} demi-ton${-ecart > 1 ? 's' : ''} trop haut : détends la peau`;
    pEcart.classList.toggle('juste', ecart === 0);
  },
  ({ volume, seuilCoup, pret }) => {
    // Indicateur en direct : utile pour voir pourquoi un coup n'est pas détecté
    const pourcent = Math.min(100, (volume / Math.max(seuilCoup * 2, 0.02)) * 100);
    pMeterBarre.style.width = `${pourcent}%`;
    pMeterBarre.classList.toggle('coup', volume > seuilCoup);
    pMeterSeuil.style.left = '50%';
    pMeterEtat.textContent = pret ? '' : 'Calibrage du bruit ambiant… ne tape pas encore';
  },
);

function arreterPercussion() {
  percussion.arreter();
  pEcouter.textContent = 'Écouter';
  pEcouter.classList.remove('marche');
  pMeterBarre.style.width = '0%';
  pMeterBarre.classList.remove('coup');
  pMeterEtat.innerHTML = '&nbsp;';
}

pEcouter.onclick = async () => {
  pErreur.hidden = true;
  if (percussion.actif) return arreterPercussion();
  try {
    await percussion.demarrer();
    pEcouter.textContent = 'Arrêter';
    pEcouter.classList.add('marche');
    pNote.textContent = '–';
    pFreq.textContent = 'Tape sur le fût';
    pMeterEtat.textContent = 'Calibrage du bruit ambiant… ne tape pas encore';
  } catch (e) {
    percussion.arreter();
    pErreur.textContent = `Micro impossible (${e.name} : ${e.message}). Vérifie l'autorisation du micro pour ce site, puis réessaie.`;
    pErreur.hidden = false;
  }
};

// Mode hors-ligne : enregistre le service worker (seulement en https ou en local)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
