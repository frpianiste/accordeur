// Écran Théorie : branche les fiches du HTML aux calculs (theorie.js), au clavier (clavier.js) et au son (son.js).
import { CLES, TYPES, GAMMES, gammeDe, nomsAccord, cleDepuisId } from './accords.js';
import { MESURES, niveauxParDefaut } from './rythme.js';
import { nomDepuisMidi } from './tonalite.js';
import {
  nomAvecOctave, INTERVALLES, GAMMES_PROPOSEES, SENS_GAMMES, formuleGamme,
  accordsDeLaTonalite, PROGRESSIONS, progressionDansCle, ecartEntreTonalites,
  VALEURS, combienDansUneMesure4Temps, compterMesure, SUBDIVISIONS, compterSubdivision,
  RYTHMES_BATTERIE, BATTERIE, CORDES_BASSE_MIDI, NOMS_CORDES_BASSE, FRETTES, noteDuManche, positionsDeNote,
  nomDegreAccord, ACCORDS_PROPOSES, SENS_ACCORDS,
  empilerNotes as empiler, armure, CYCLE_QUINTES, renversements, positionsDeGamme, toniqueGrave,
  MOTIFS_BASSE, ligneDeBasse, RUDIMENTS, FILLS, mesuresMorceau,
} from './theorie.js';
import { creerClavier, parNotes, parClasses } from './clavier.js';
import * as son from './son.js';

const $ = (id) => document.getElementById(id);
const NOMS_NOTES = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const SVG = 'http://www.w3.org/2000/svg';
const deux = (n) => String(n).padStart(2, '0');

function el(nom, attrs = {}, texte) {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (texte !== undefined) e.textContent = texte;
  return e;
}
function svg(nom, attrs = {}, texte) {
  const e = document.createElementNS(SVG, nom);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (texte !== undefined) e.textContent = texte;
  return e;
}
// Les gammes courantes d'abord, les autres sous « Pour aller plus loin »
const GAMMES_COURANTES = ['majeur', 'mineur', 'pentaMaj', 'pentaMin', 'blues'];
function remplirGammes(select, valeur) {
  const groupe = (titre, ids) => {
    const g = el('optgroup', { label: titre });
    g.append(...ids.map((id) => el('option', { value: id }, GAMMES[id].nom)));
    return g;
  };
  select.replaceChildren(
    groupe('Les plus courantes', GAMMES_COURANTES),
    groupe('Pour aller plus loin', GAMMES_PROPOSEES.filter((id) => !GAMMES_COURANTES.includes(id))),
  );
  select.value = valeur;
}
function remplir(select, options, valeur) {
  select.replaceChildren(...options.map(([v, t]) => { const o = el('option', { value: v }, t); return o; }));
  if (valeur !== undefined) select.value = valeur;
}
/* ---------- Une seule boucle à la fois ---------- */
let courant = null; // { bouton, boucle, texte }
export function arreterTheorie() {
  if (courant) {
    courant.boucle?.arreter();
    courant.bouton.textContent = courant.texte;
    courant.bouton.setAttribute('aria-pressed', 'false');
    courant = null;
  }
  son.toutCouper();
  document.querySelectorAll('.temps-demo .allume, .mesures-demo .allume, .grille-batterie .joue, .grille-mains .joue').forEach((x) => x.classList.remove('allume', 'joue'));
}
// Démarre (ou arrête si le même bouton est déjà en train de jouer) une boucle.
function basculer(bouton, creer) {
  const etait = courant && courant.bouton === bouton;
  arreterTheorie();
  if (etait) return;
  const texte = bouton.textContent;
  const boucle = creer(() => { if (courant && courant.bouton === bouton) arreterTheorie(); });
  courant = { bouton, boucle, texte };
  bouton.textContent = 'Arrêter';
  bouton.setAttribute('aria-pressed', 'true');
}

/* ---------- Thèmes (Notes / Accords / Rythme / Instruments) ---------- */
const THEMES = ['bases', 'accords', 'rythme', 'instruments'];
function afficherTheme(nom) {
  arreterTheorie();
  for (const t of THEMES) {
    $('th-' + t).hidden = t !== nom;
    $('th-onglet-' + t).setAttribute('aria-selected', t === nom);
  }
}
for (const t of THEMES) $('th-onglet-' + t).onclick = () => afficherTheme(t);

/* ---------- Notes : les 12 notes ---------- */
function initNotes() {
  const k = creerClavier($('th-notes-clavier'), {
    debut: 60, fin: 83, description: 'Clavier de deux octaves, du Do du milieu au Si suivant',
    auClic: (m) => {
      arreterTheorie();
      son.jouerNotes([m], { ensemble: true, duree: 1.2 });
      k.allumer(parNotes([m], 'note'));
      const pc = m % 12;
      const autre = { 1: 'Ré♭', 3: 'Ré♯', 6: 'Sol♭', 8: 'Sol♯', 10: 'La♯' }[pc];
      const alt = { 1: 'Do♯ = Ré♭', 3: 'Mi♭ = Ré♯', 6: 'Fa♯ = Sol♭', 8: 'La♭ = Sol♯', 10: 'Si♭ = La♯' }[pc];
      $('th-notes-info').textContent = `${nomAvecOctave(m)}${m === 60 ? ' (le Do du milieu)' : ''}${autre ? ` — même touche : ${alt}` : ''}`;
    },
  });
}

/* ---------- Notes : intervalles ---------- */
function initIntervalles() {
  const k = creerClavier($('th-int-clavier'), { debut: 60, fin: 83, etiquettes: true, description: 'Clavier : les deux notes de l\'intervalle' });
  remplir($('th-int-depart'), NOMS_NOTES.map((n, i) => [i, n]), 0);
  remplir($('th-int-choix'), INTERVALLES.slice(1).map((x) => [x.demi, `${x.nom.replace(/ \(.*\)/, '').toLowerCase()} · ${x.demi}`]), 7);
  const lire = () => {
    const a = 60 + Number($('th-int-depart').value);
    const demi = Number($('th-int-choix').value);
    return { a, b: a + demi, demi };
  };
  const montrer = () => {
    arreterTheorie();
    const { a, b, demi } = lire();
    const x = INTERVALLES[demi];
    k.allumer((m) => (m === a ? 'tonique' : m === b ? 'accord' : null));
    $('th-int-resultat').textContent = `${nomDepuisMidi(a)} → ${nomDepuisMidi(b)} : ${x.nom}, ${demi} demi-ton${demi > 1 ? 's' : ''} (${x.sens}).`;
  };
  $('th-int-depart').onchange = montrer;
  $('th-int-choix').onchange = montrer;
  $('th-int-melodique').onclick = () => { arreterTheorie(); const { a, b } = lire(); son.jouerNotes([a, b], { pas: 0.7, duree: 1 }); };
  $('th-int-harmonique').onclick = () => { arreterTheorie(); const { a, b } = lire(); son.jouerNotes([a, b], { ensemble: true }); };
  montrer();
}

/* ---------- Notes : gammes ---------- */
function initGammes() {
  const k = creerClavier($('th-gam-clavier'), { debut: 60, fin: 83, description: 'Clavier : les notes de la gamme' });
  remplir($('th-gam-tonique'), NOMS_NOTES.map((n, i) => [i, n]), 0);
  remplirGammes($('th-gam-type'), 'majeur');
  const lire = () => ({ tonique: Number($('th-gam-tonique').value), cle: $('th-gam-type').value });
  const montrer = () => {
    arreterTheorie();
    const { tonique, cle } = lire();
    const g = gammeDe(tonique, cle);
    k.allumer(parClasses({ tonique, gamme: g.pcs }));
    $('th-gam-notes').textContent = g.notes.join(' – ');
    $('th-gam-formule').textContent = `Écarts : ${formuleGamme(cle)}  (T = un ton, ½ = un demi-ton${GAMMES[cle].i.length < 7 && formuleGamme(cle).includes('T½') ? ', T½ = un ton et demi' : ''}).`;
    $('th-gam-sens').textContent = SENS_GAMMES[cle];
  };
  $('th-gam-tonique').onchange = montrer;
  $('th-gam-type').onchange = montrer;
  $('th-gam-ecouter').onclick = () => {
    arreterTheorie();
    const { tonique, cle } = lire();
    const base = 60 + tonique;
    son.jouerNotes([...GAMMES[cle].i.map((x) => base + x), base + 12], { pas: 0.34, duree: 0.6 });
  };
  montrer();
}

/* ---------- Accords : en construire un ---------- */
function initConstruire() {
  const k = creerClavier($('th-ac-clavier'), { debut: 60, fin: 85, description: 'Clavier : les notes de l\'accord' });
  remplir($('th-ac-tonique'), NOMS_NOTES.map((n, i) => [i, n]), 0);
  remplir($('th-ac-type'), ACCORDS_PROPOSES.map((id) => [id, TYPES.find((t) => t.id === id).libelle]), 'maj');
  const lire = () => {
    const tonique = Number($('th-ac-tonique').value);
    const type = TYPES.find((t) => t.id === $('th-ac-type').value);
    return { tonique, type, midis: type.i.map((x) => 60 + tonique + x) };
  };
  const montrer = () => {
    arreterTheorie();
    const { tonique, type, midis } = lire();
    k.allumer((m) => (m === midis[0] ? 'tonique' : midis.includes(m) ? 'accord' : null));
    const n = nomsAccord(tonique, type);
    $('th-ac-notes').textContent = `${n.racine}${type.suffixe ? ' ' + type.suffixe : ''} = ${n.notes.join(' – ')}`;
    $('th-ac-formule').textContent = type.i.map((x) => nomDegreAccord(x, type.id)).join(' + ');
    $('th-ac-sens').textContent = SENS_ACCORDS[type.id];
  };
  $('th-ac-tonique').onchange = montrer;
  $('th-ac-type').onchange = montrer;
  $('th-ac-ensemble').onclick = () => { arreterTheorie(); son.jouerNotes(lire().midis, { ensemble: true }); };
  $('th-ac-arpege').onclick = () => { arreterTheorie(); son.jouerNotes(lire().midis, { pas: 0.4, duree: 1 }); };
  montrer();
}

/* ---------- Accords : tonalité, progressions, transposition ---------- */
function jouerProgression(accords, pasDuree = 1.1) {
  accords.forEach((a, k) => empiler(a.pcs).forEach((m) => son.note(m, k * pasDuree, pasDuree * 1.2, 0.14)));
}
function initTonalite() {
  const k = creerClavier($('th-to-clavier'), { debut: 60, fin: 83, description: 'Clavier : l\'accord choisi' });
  const liste = CLES.map((c) => [c.id, c.nom]);
  remplir($('th-to-tonalite'), liste, '0:majeur');
  const cle = () => cleDepuisId($('th-to-tonalite').value);
  const sept = () => $('th-to-sept').checked;

  const dessiner = () => {
    arreterTheorie();
    const accords = accordsDeLaTonalite(cle());
    $('th-to-liste').replaceChildren(...accords.map((a) => {
      const x = sept() ? a.septieme : a.triade;
      const b = el('button', { class: 'th-degre', type: 'button' });
      b.append(el('span', { class: 'romain' }, a.romain), ' ', el('span', { class: 'nom-accord' }, x.nom));
      b.onclick = () => {
        arreterTheorie();
        const midis = empiler(x.pcs);
        k.allumer((m) => (m === midis[0] ? 'tonique' : midis.includes(m) ? 'accord' : null));
        son.jouerNotes(midis, { ensemble: true });
        $('th-to-info').textContent = `${a.romain} : ${x.nom} (${x.notes.join(' – ')}), le ${a.degre}${a.degre === 1 ? 'er' : 'e'} accord de ${cle().nom}.`;
        for (const o of $('th-to-liste').children) o.setAttribute('aria-pressed', o === b);
      };
      return b;
    }));
    $('th-to-info').textContent = 'Touche un accord pour l\'entendre.';
    k.allumer(() => null);
    dessinerProgressions();
  };

  const dessinerProgressions = () => {
    const c = cle();
    const prog = PROGRESSIONS[c.mode];
    $('th-pr-liste').replaceChildren(...prog.map((p) => {
      const accords = progressionDansCle(p.degres, c);
      const ligne = el('div', { class: 'progression' });
      const texte = el('div');
      texte.append(el('strong', {}, p.nom), el('div', { class: 'accords-ligne' }, accords.map((a) => a.nom).join('  →  ')), el('div', { class: 'demo-info' }, p.sens));
      const b = el('button', { class: 'secondaire', type: 'button', 'aria-label': `Écouter ${p.nom} en ${c.nom}` }, 'Écouter');
      b.onclick = () => basculer(b, (fini) => {
        jouerProgression(accords);
        const m = setTimeout(fini, accords.length * 1100 + 400);
        return { arreter: () => clearTimeout(m) };
      });
      ligne.append(texte, b);
      return ligne;
    }));
  };

  $('th-to-tonalite').onchange = dessiner;
  $('th-to-sept').onchange = dessiner;
  dessiner();
}

function initTransposition() {
  const liste = CLES.map((c) => [c.id, c.nom]);
  remplir($('th-tr-depart'), liste, '0:majeur');
  remplir($('th-tr-arrivee'), liste, '7:majeur');
  const montrer = () => {
    arreterTheorie();
    const a = cleDepuisId($('th-tr-depart').value);
    const b = cleDepuisId($('th-tr-arrivee').value);
    const e = ecartEntreTonalites(a, b);
    $('th-tr-resultat').textContent = e.haut === 0
      ? `${a.nom} → ${b.nom} : aucun décalage (00).`
      : `${a.nom} → ${b.nom} : +${deux(e.haut)} (ou −${deux(e.bas)})`;
    const degres = [1, 4, 5, 1];
    const lignes = [a, b].map((c) => ({ c, accords: progressionDansCle(degres, c) }));
    const table = el('table');
    const tete = el('tr');
    tete.append(el('th', { scope: 'col' }, 'Tonalité'), ...lignes[0].accords.map((x) => el('th', { scope: 'col' }, x.romain)));
    table.append(tete);
    for (const { c, accords } of lignes) {
      const tr = el('tr');
      tr.append(el('th', { scope: 'row' }, c.nom), ...accords.map((x) => el('td', {}, x.nom)));
      table.append(tr);
    }
    $('th-tr-tableau').replaceChildren(table);
  };
  $('th-tr-depart').onchange = montrer;
  $('th-tr-arrivee').onchange = montrer;
  montrer();
}

/* ---------- Rythme ---------- */
let tempo = 90;
function initRythme() {
  for (const curseur of document.querySelectorAll('.th-tempo')) {
    curseur.oninput = () => {
      tempo = Number(curseur.value);
      for (const c of document.querySelectorAll('.th-tempo')) c.value = tempo;
      for (const v of document.querySelectorAll('.th-tempo-val')) v.textContent = tempo;
    };
  }

  // Valeurs de notes : combien en tient-il dans une mesure à 4 temps ?
  $('th-valeurs').replaceChildren(...VALEURS.map((v) => {
    const n = combienDansUneMesure4Temps(v);
    const ligne = el('div', { class: 'valeur' });
    const barre = el('div', { class: 'valeur-barre', 'aria-hidden': 'true' });
    for (let i = 0; i < n; i++) barre.append(el('span'));
    const dur = v.temps >= 1 ? `${v.temps} temps` : v.temps === 0.5 ? 'un demi-temps' : 'un quart de temps';
    ligne.append(el('div', { class: 'valeur-nom' }, `${v.nom} — ${dur}`), barre,
      el('div', { class: 'demo-info' }, `${n} par mesure à 4 temps. On compte : ${v.compte}. Son silence : ${v.silence}.`));
    return ligne;
  }));

  // Mesures
  remplir($('th-me-choix'), MESURES.map((m) => [m.id, m.id]), '4/4');
  const mesure = () => MESURES.find((m) => m.id === $('th-me-choix').value);
  const montrerMesure = () => {
    arreterTheorie();
    const m = mesure();
    const niveaux = niveauxParDefaut(m.id);
    $('th-me-temps').replaceChildren(...niveaux.map((n) => el('span', { class: `temps-pt n${n}` })));
    $('th-me-compte').textContent = compterMesure(m).join('  ');
  };
  $('th-me-choix').onchange = montrerMesure;
  $('th-me-jouer').onclick = (e) => basculer(e.currentTarget, (fini) => {
    const m = mesure();
    const niveaux = niveauxParDefaut(m.id);
    const pts = $('th-me-temps').children;
    return son.lancerBoucle({
      duree: 60 / tempo, nbPas: m.temps, tours: 4, fin: fini,
      joue: (pas, quand) => son.clic(niveaux[pas], quand),
      montre: (pas) => { for (let i = 0; i < pts.length; i++) pts[i].classList.toggle('allume', i === pas); },
    });
  });
  montrerMesure();

  // Subdivisions
  let n = 2;
  const boutons = SUBDIVISIONS.map((s) => {
    const b = el('button', { type: 'button', 'aria-pressed': s.n === n }, String(s.n));
    b.setAttribute('aria-label', `${s.n} : ${s.nom}`);
    b.onclick = () => { n = s.n; arreterTheorie(); majSub(); };
    return b;
  });
  $('th-su-choix').replaceChildren(...boutons);
  const majSub = () => {
    boutons.forEach((b, i) => b.setAttribute('aria-pressed', SUBDIVISIONS[i].n === n));
    $('th-su-compte').textContent = compterSubdivision(4, n).join(' ');
  };
  $('th-su-jouer').onclick = (e) => basculer(e.currentTarget, (fini) => son.lancerBoucle({
    duree: 60 / tempo / n, nbPas: 4 * n, tours: 3, fin: fini,
    joue: (pas, quand) => son.clic(pas === 0 ? 3 : pas % n === 0 ? 2 : 1, quand),
  }));
  majSub();

  // Rythmes de batterie
  const PISTES = [['charleston', 'Charleston'], ['caisse', 'Caisse claire'], ['grosse', 'Grosse caisse']];
  let rythme = RYTHMES_BATTERIE[0];
  const rBoutons = RYTHMES_BATTERIE.map((r) => {
    const b = el('button', { type: 'button', 'aria-pressed': r === rythme }, r.nom);
    b.onclick = () => { rythme = r; arreterTheorie(); majRythme(); };
    return b;
  });
  $('th-ry-choix').replaceChildren(...rBoutons);
  const majRythme = () => {
    rBoutons.forEach((b, i) => b.setAttribute('aria-pressed', RYTHMES_BATTERIE[i] === rythme));
    const grille = $('th-ry-grille');
    grille.style.setProperty('--pas', rythme.pas);
    grille.replaceChildren(...PISTES.flatMap(([id, nom]) => [
      el('span', { class: 'piste-nom' }, nom),
      ...Array.from({ length: rythme.pas }, (_, p) => el('span', { class: `case${rythme.pistes[id].includes(p) ? ' coup' : ''}`, 'data-pas': p })),
    ]));
    $('th-ry-sens').textContent = `${rythme.mesure} — ${rythme.sens}`;
  };
  $('th-ry-jouer').onclick = (e) => basculer(e.currentTarget, (fini) => son.lancerBoucle({
    duree: 60 / tempo / 2, nbPas: rythme.pas, tours: 4, fin: fini,
    joue: (pas, quand) => { for (const [id] of PISTES) if (rythme.pistes[id].includes(pas)) son.frapper(id, quand); },
    montre: (pas) => { for (const c of $('th-ry-grille').querySelectorAll('.case')) c.classList.toggle('joue', Number(c.dataset.pas) === pas); },
  }));
  majRythme();
}

/* ---------- Instruments : piano ---------- */
function initPiano() {
  const k = creerClavier($('th-pi-clavier'), {
    debut: 48, fin: 84, etiquettes: 'do', description: 'Clavier de piano, du Do3 au Do6',
    auClic: (m) => {
      arreterTheorie();
      son.jouerNotes([m], { ensemble: true, duree: 1.2 });
      $('th-pi-info').textContent = `${nomAvecOctave(m)}${m === 60 ? ' : le Do du milieu, le « 00 » du cadran Voix' : ''}`;
    },
  });
  k.touches.get(60).classList.add('pk-central');
  remplir($('th-pi-note'), [['', '(aucune)'], ...NOMS_NOTES.map((n, i) => [i, n])], '');
  $('th-pi-note').onchange = () => {
    const v = $('th-pi-note').value;
    k.allumer(v === '' ? () => null : (m) => (m % 12 === Number(v) ? 'note' : null));
    if (v !== '') $('th-pi-info').textContent = `Le ${NOMS_NOTES[Number(v)]} revient à chaque octave, toutes les 12 touches.`;
  };
}

/* ---------- Instruments : basse ---------- */

// Dessine un manche de basse (4 cordes, 12 cases) dans un <svg> et rend de quoi poser des pastilles.
function dessinerManche(S) {
  const X0 = 36, LC = 26.5, Y0 = 20, ECART = 36; // sillet, largeur d'une case, première corde, écart entre cordes
  const yCorde = (c) => Y0 + (3 - c) * ECART; // le Sol (aiguë) en haut, le Mi (grave) en bas
  const xCase = (f) => (f === 0 ? X0 - 14 : X0 + (f - 0.5) * LC);
  S.replaceChildren();
  S.append(svg('rect', { x: X0, y: Y0 - 12, width: FRETTES * LC, height: 3 * ECART + 24, rx: 4, class: 'manche-bois' }));
  for (let f = 0; f <= FRETTES; f++) S.append(svg('line', { x1: X0 + f * LC, x2: X0 + f * LC, y1: Y0 - 12, y2: Y0 + 3 * ECART + 12, class: f === 0 ? 'sillet' : 'frette' }));
  for (const f of [3, 5, 7, 9]) S.append(svg('circle', { cx: xCase(f), cy: Y0 + 1.5 * ECART, r: 4, class: 'repere' }));
  S.append(svg('circle', { cx: xCase(12), cy: Y0 + 0.5 * ECART, r: 4, class: 'repere' }), svg('circle', { cx: xCase(12), cy: Y0 + 2.5 * ECART, r: 4, class: 'repere' }));
  for (let c = 0; c < 4; c++) {
    S.append(svg('line', { x1: 4, x2: X0 + FRETTES * LC, y1: yCorde(c), y2: yCorde(c), class: 'corde', 'stroke-width': [2.6, 2, 1.5, 1.1][c] }));
    S.append(svg('text', { x: 3, y: yCorde(c) - 5, class: 'nom-corde' }, NOMS_CORDES_BASSE[c]));
  }
  for (const f of [3, 5, 7, 9, 12]) S.append(svg('text', { x: xCase(f), y: Y0 + 3 * ECART + 30, class: 'num-frette', 'text-anchor': 'middle' }, String(f)));
  const marques = svg('g');
  S.append(marques);
  // zones à toucher (invisibles) : la case 0 est la corde à vide
  const zones = svg('g');
  for (let c = 0; c < 4; c++) {
    for (let f = 0; f <= FRETTES; f++) {
      zones.append(svg('rect', {
        x: f === 0 ? 0 : X0 + (f - 1) * LC, y: yCorde(c) - ECART / 2, width: f === 0 ? X0 : LC, height: ECART, class: 'zone', 'data-corde': c, 'data-frette': f,
      }));
    }
  }
  S.append(zones);
  return {
    zones, marques,
    poser: (c, f, classe, r = 9.5) => marques.append(svg('circle', { cx: xCase(f), cy: yCorde(c), r, class: classe })),
    effacer: () => marques.replaceChildren(),
  };
}

function initBasse() {
  const m = dessinerManche($('th-bs-manche'));
  const montrerPositions = () => {
    m.effacer();
    const v = $('th-bs-note').value;
    if (v === '') { $('th-bs-info').textContent = 'Touche une case pour l\'entendre.'; return; }
    const pos = positionsDeNote(Number(v));
    for (const p of pos) m.poser(p.corde, p.frette, 'pos');
    $('th-bs-info').textContent = `Le ${NOMS_NOTES[Number(v)]} se joue ici : ${pos.map((p) => `corde ${NOMS_CORDES_BASSE[p.corde]} case ${p.frette}`).join(' · ')}.`;
  };
  remplir($('th-bs-note'), [['', '(aucune)'], ...NOMS_NOTES.map((n, i) => [i, n])], '');
  $('th-bs-note').onchange = () => { arreterTheorie(); montrerPositions(); };
  m.zones.addEventListener('click', (e) => {
    const z = e.target.closest('.zone');
    if (!z) return;
    const c = Number(z.dataset.corde), f = Number(z.dataset.frette);
    const midi = noteDuManche(c, f);
    arreterTheorie();
    son.jouerNotes([midi], { ensemble: true, duree: 1.4, timbre: 'basse' });
    montrerPositions();
    m.poser(c, f, 'tap');
    $('th-bs-info').textContent = `Corde ${NOMS_CORDES_BASSE[c]}, ${f === 0 ? 'à vide' : 'case ' + f} : ${nomAvecOctave(midi)}.`;
  });
}

// Une gamme sur tout le manche
function initGammesBasse() {
  const m = dessinerManche($('th-bg-manche'));
  remplir($('th-bg-tonique'), NOMS_NOTES.map((n, i) => [i, n]), 9);
  remplirGammes($('th-bg-type'), 'pentaMin');
  const lire = () => ({ tonique: Number($('th-bg-tonique').value), cle: $('th-bg-type').value });
  const montrer = () => {
    arreterTheorie();
    const { tonique, cle } = lire();
    const g = gammeDe(tonique, cle);
    m.effacer();
    for (const p of positionsDeGamme(g.pcs, tonique)) m.poser(p.corde, p.frette, p.role === 'tonique' ? 'pos tonique' : 'pos gamme', p.role === 'tonique' ? 10.5 : 7.5);
    $('th-bg-notes').textContent = g.notes.join(' – ');
  };
  $('th-bg-tonique').onchange = montrer;
  $('th-bg-type').onchange = montrer;
  $('th-bg-ecouter').onclick = () => {
    arreterTheorie();
    const { tonique, cle } = lire();
    const base = toniqueGrave(tonique);
    son.jouerNotes([...GAMMES[cle].i.map((x) => base + x), base + 12], { pas: 0.36, duree: 0.7, timbre: 'basse' });
  };
  montrer();
}

// Les mesures d'un enchaînement, dessinées sous forme de petites cases
function dessinerMesures(conteneur, mesures, ligne) {
  conteneur.replaceChildren(...mesures.map((m) => {
    const d = el('div', { class: 'mesure-demo' });
    d.append(el('strong', {}, `${m.romain} · ${m.nom}`));
    const texte = ligne(m);
    if (texte) d.append(el('span', {}, texte));
    return d;
  }));
}
const surMesure = (conteneur, index) => { [...conteneur.children].forEach((d, i) => d.classList.toggle('allume', i === index)); };
const progressionPar = (cle, i = 1) => PROGRESSIONS[cle.mode][Math.min(i, PROGRESSIONS[cle.mode].length - 1)];

function initLignesBasse() {
  remplir($('th-lb-tonalite'), CLES.map((c) => [c.id, c.nom]), '0:majeur');
  remplir($('th-lb-motif'), MOTIFS_BASSE.map((x) => [x.id, x.nom]), 'quinte');
  const lire = () => {
    const cle = cleDepuisId($('th-lb-tonalite').value);
    const motif = $('th-lb-motif').value;
    return { cle, motif, mesures: mesuresMorceau(cle, progressionPar(cle).degres, motif) };
  };
  const montrer = () => {
    arreterTheorie();
    const { cle, motif, mesures } = lire();
    $('th-lb-sens').textContent = MOTIFS_BASSE.find((x) => x.id === motif).sens + ` Enchaînement : ${progressionPar(cle).nom}.`;
    dessinerMesures($('th-lb-mesures'), mesures, (m) => m.basse.map((x) => nomDepuisMidi(x)).join(' – '));
  };
  $('th-lb-tonalite').onchange = montrer;
  $('th-lb-motif').onchange = montrer;
  $('th-lb-jouer').onclick = (e) => basculer(e.currentTarget, (fini) => {
    const { mesures } = lire();
    return son.lancerBoucle({
      duree: 60 / tempo, nbPas: mesures.length * 4, tours: 2, fin: fini,
      joue: (pas, quand) => son.note(mesures[Math.floor(pas / 4)].basse[pas % 4], quand, 0.6, 0.3, 'basse'),
      montre: (pas) => surMesure($('th-lb-mesures'), Math.floor(pas / 4)),
    });
  });
  montrer();
}

/* ---------- Instruments : batterie ---------- */
function initBatterie() {
  const S = $('th-kit-svg');
  const FORMES = {
    grosse: { type: 'circle', cx: 165, cy: 168, r: 40 },
    caisse: { type: 'circle', cx: 92, cy: 138, r: 26 },
    'tom-aigu': { type: 'circle', cx: 140, cy: 82, r: 22 },
    'tom-medium': { type: 'circle', cx: 196, cy: 82, r: 24 },
    'tom-basse': { type: 'circle', cx: 252, cy: 148, r: 32 },
    charleston: { type: 'ellipse', cx: 40, cy: 98, rx: 30, ry: 9 },
    crash: { type: 'ellipse', cx: 78, cy: 34, rx: 38, ry: 9 },
    ride: { type: 'ellipse', cx: 268, cy: 78, rx: 42, ry: 10 },
  };
  const choisir = (id) => {
    arreterTheorie();
    son.frapper(id);
    const b = BATTERIE.find((x) => x.id === id);
    $('th-kit-info').textContent = `${BATTERIE.indexOf(b) + 1}. ${b.nom} — ${b.geste} ${b.sens}`;
    for (const g of S.querySelectorAll('.piece')) g.classList.toggle('actif', g.dataset.id === id);
    for (const x of $('th-kit-liste').children) x.setAttribute('aria-pressed', x.dataset.id === id);
  };
  S.replaceChildren(...BATTERIE.map((b, i) => {
    const f = FORMES[b.id];
    const g = svg('g', { class: `piece ${b.id.startsWith('tom') || b.id === 'caisse' || b.id === 'grosse' ? 'fut' : 'cymbale'}`, 'data-id': b.id });
    const { type, ...a } = f;
    g.append(svg(type, a), svg('text', { x: f.cx, y: f.cy + 5, 'text-anchor': 'middle' }, String(i + 1)));
    g.addEventListener('click', () => choisir(b.id));
    return g;
  }));
  $('th-kit-liste').replaceChildren(...BATTERIE.map((b, i) => {
    const x = el('button', { type: 'button', 'data-id': b.id, 'aria-pressed': 'false' }, `${i + 1}. ${b.nom}`);
    x.onclick = () => choisir(b.id);
    return x;
  }));
}


/* ---------- Cycle des quintes ---------- */
function initCycle() {
  const C = $('th-cy-cercle');
  const S = svg('svg', { viewBox: '0 0 320 320', class: 'cycle-svg', 'aria-hidden': 'false' });
  const centre = svg('text', { x: 160, y: 156, 'text-anchor': 'middle', class: 'cycle-centre' }, '');
  const centre2 = svg('text', { x: 160, y: 176, 'text-anchor': 'middle', class: 'cycle-centre2' }, '');
  S.append(centre, centre2);
  const noeuds = CYCLE_QUINTES.map((k, i) => {
    const angle = (i / 12) * 2 * Math.PI - Math.PI / 2;
    const place = (rayon, rn, texte, classe, etiquette) => {
      const g = svg('g', { class: classe, role: 'button', tabindex: 0, 'aria-label': etiquette });
      g.append(svg('circle', { cx: 160 + rayon * Math.cos(angle), cy: 160 + rayon * Math.sin(angle), r: rn }),
        svg('text', { x: 160 + rayon * Math.cos(angle), y: 160 + rayon * Math.sin(angle) + 5, 'text-anchor': 'middle' }, texte));
      g.addEventListener('click', () => choisir(i));
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisir(i); } });
      S.append(g);
      return g;
    };
    return [place(132, 22, k.majeur, 'nd majeur', `${k.majeur} majeur`), place(88, 18, k.mineur + 'm', 'nd mineur', `${k.mineur}m (${k.mineur} mineur)`)];
  });
  C.replaceChildren(S);
  remplir($('th-cy-choix'), CYCLE_QUINTES.map((k, i) => [i, `${k.majeur} majeur (relatif : ${k.mineur} mineur)`]), 0);
  const choisir = (i) => {
    arreterTheorie();
    $('th-cy-choix').value = i;
    const k = CYCLE_QUINTES[i];
    const a = armure(cleDepuisId(`${k.pc}:majeur`));
    noeuds.forEach(([x, y], j) => { x.classList.toggle('actif', j === i); y.classList.toggle('actif', j === i); });
    centre.textContent = a.n === 0 ? '0' : `${a.n} ${a.type === 'dièses' ? '♯' : '♭'}`;
    centre2.textContent = a.n === 0 ? 'aucune' : a.n === 1 ? a.type.slice(0, -1) : a.type;
    $('th-cy-info').textContent = a.n === 0
      ? `${k.majeur} majeur (relatif : ${k.mineur} mineur) : aucun dièse ni bémol.`
      : `${k.majeur} majeur (relatif : ${k.mineur} mineur) : ${a.n} ${a.n === 1 ? a.type.slice(0, -1) : a.type}.`;
    $('th-cy-notes').textContent = `${a.n ? 'Notes altérées : ' + a.alterations.join(', ') + '. ' : ''}Gamme : ${gammeDe(k.pc, 'majeur').notes.join(' – ')}.`;
  };
  $('th-cy-choix').onchange = () => choisir(Number($('th-cy-choix').value));
  $('th-cy-ecouter').onclick = () => {
    arreterTheorie();
    const k = CYCLE_QUINTES[Number($('th-cy-choix').value)];
    const base = 60 + k.pc;
    son.jouerNotes([...GAMMES.majeur.i.map((x) => base + x), base + 12], { pas: 0.34, duree: 0.6 });
  };
  choisir(0);
}

/* ---------- Renversements ---------- */
function initRenversements() {
  const TYPES_REV = ['maj', 'min', 'dim', 'aug', '7', 'maj7', 'm7'];
  const k = creerClavier($('th-re-clavier'), { debut: 48, fin: 83, etiquettes: 'do', description: 'Clavier : l\'accord et son renversement' });
  remplir($('th-re-tonique'), NOMS_NOTES.map((n, i) => [i, n]), 0);
  remplir($('th-re-type'), TYPES_REV.map((id) => [id, TYPES.find((t) => t.id === id).libelle]), 'maj');
  let choix = 0;
  const lire = () => renversements(Number($('th-re-tonique').value), TYPES.find((t) => t.id === $('th-re-type').value), 48);
  const montrer = (jouer) => {
    arreterTheorie();
    const liste = lire();
    const r = liste[Math.min(choix, liste.length - 1)];
    k.allumer((m) => (m === r.midis[0] ? 'tonique' : r.midis.includes(m) ? 'accord' : null));
    $('th-re-info').textContent = `${r.nom} : ${r.notes.join(' – ')}, avec ${r.basse} en bas.`;
    [...$('th-re-liste').children].forEach((b, i) => b.setAttribute('aria-pressed', i === choix));
    if (jouer) son.jouerNotes(r.midis, { ensemble: true });
  };
  const boutons = () => {
    $('th-re-liste').replaceChildren(...lire().map((r, i) => {
      const b = el('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': `${r.nom} : ${r.ecriture}` }, r.ecriture);
      b.onclick = () => { choix = i; montrer(true); };
      return b;
    }));
    montrer(false);
  };
  $('th-re-tonique').onchange = boutons;
  $('th-re-type').onchange = () => { choix = 0; boutons(); };
  boutons();
}

/* ---------- Batterie : roulements et fills ---------- */
function initRoulements() {
  let r = RUDIMENTS[0];
  const bout = RUDIMENTS.map((x) => {
    const b = el('button', { type: 'button', 'aria-pressed': x === r }, x.nom.replace('Roulement ', ''));
    b.setAttribute('aria-label', x.nom);
    b.onclick = () => { r = x; arreterTheorie(); maj(); };
    return b;
  });
  $('th-ru-choix').replaceChildren(...bout);
  const maj = () => {
    bout.forEach((b, i) => b.setAttribute('aria-pressed', RUDIMENTS[i] === r));
    $('th-ru-grille').replaceChildren(...[...r.coups].map((c, p) => el('span', { class: `main ${c === 'D' ? 'd' : 'g'}`, 'data-pas': p }, c)));
    $('th-ru-sens').textContent = r.sens;
  };
  $('th-ru-jouer').onclick = (e) => basculer(e.currentTarget, (fini) => son.lancerBoucle({
    duree: 60 / tempo / 4, nbPas: 8, tours: 4, fin: fini,
    joue: (pas, quand) => son.frapper('caisse', quand),
    montre: (pas) => { for (const c of $('th-ru-grille').children) c.classList.toggle('joue', Number(c.dataset.pas) === pas); },
  }));
  maj();
}
function initFills() {
  let f = FILLS[0];
  const bout = FILLS.map((x) => {
    const b = el('button', { type: 'button', 'aria-pressed': x === f }, x.nom);
    b.onclick = () => { f = x; arreterTheorie(); maj(); };
    return b;
  });
  $('th-fi-choix').replaceChildren(...bout);
  const maj = () => {
    bout.forEach((b, i) => b.setAttribute('aria-pressed', FILLS[i] === f));
    const grille = $('th-fi-grille');
    grille.style.setProperty('--pas', 8);
    const lignes = BATTERIE.filter((b) => f.coups.some(([, id]) => id === b.id));
    grille.replaceChildren(...lignes.flatMap((b) => [
      el('span', { class: 'piste-nom' }, b.nom),
      ...Array.from({ length: 8 }, (_, p) => el('span', { class: `case${f.coups.some(([q, id]) => q === p && id === b.id) ? ' coup' : ''}`, 'data-pas': p })),
    ]));
    $('th-fi-sens').textContent = f.sens;
  };
  $('th-fi-jouer').onclick = (e) => basculer(e.currentTarget, (fini) => son.lancerBoucle({
    duree: 60 / tempo / 2, nbPas: 8, tours: 3, fin: fini,
    joue: (pas, quand) => { for (const [q, id] of f.coups) if (q === pas) son.frapper(id, quand); },
    montre: (pas) => { for (const c of $('th-fi-grille').querySelectorAll('.case')) c.classList.toggle('joue', Number(c.dataset.pas) === pas); },
  }));
  maj();
}

/* ---------- Mini-morceau : piano + basse + batterie ---------- */
function initMorceau() {
  remplir($('th-mo-tonalite'), CLES.map((c) => [c.id, c.nom]), '0:majeur');
  remplir($('th-mo-motif'), MOTIFS_BASSE.map((x) => [x.id, x.nom]), 'quinte');
  const ROCK = RYTHMES_BATTERIE[0];
  const remplirProg = () => {
    const cle = cleDepuisId($('th-mo-tonalite').value);
    const avant = Number($('th-mo-prog').value || 1);
    remplir($('th-mo-prog'), PROGRESSIONS[cle.mode].map((p, i) => [i, p.nom]), Math.min(avant, PROGRESSIONS[cle.mode].length - 1));
  };
  const lire = () => {
    const cle = cleDepuisId($('th-mo-tonalite').value);
    return { cle, mesures: mesuresMorceau(cle, progressionPar(cle, Number($('th-mo-prog').value)).degres, $('th-mo-motif').value) };
  };
  const montrer = () => { arreterTheorie(); dessinerMesures($('th-mo-mesures'), lire().mesures, () => ''); };
  $('th-mo-tonalite').onchange = () => { remplirProg(); montrer(); };
  $('th-mo-prog').onchange = montrer;
  $('th-mo-motif').onchange = montrer;
  $('th-mo-jouer').onclick = (e) => basculer(e.currentTarget, (fini) => {
    const { mesures } = lire();
    const croche = 60 / tempo / 2;
    return son.lancerBoucle({
      duree: croche, nbPas: mesures.length * 8, tours: 2, fin: fini,
      joue: (pas, quand) => {
        const m = mesures[Math.floor(pas / 8)];
        const p = pas % 8;
        if (p === 0 && $('th-mo-piano').checked) for (const x of m.piano) son.note(x, quand, croche * 7, 0.09);
        if (p % 2 === 0 && $('th-mo-basse').checked) son.note(m.basse[p / 2], quand, croche * 1.8, 0.3, 'basse');
        if ($('th-mo-batterie').checked) for (const id of ['charleston', 'caisse', 'grosse']) if (ROCK.pistes[id].includes(p)) son.frapper(id, quand);
      },
      montre: (pas) => surMesure($('th-mo-mesures'), Math.floor(pas / 8)),
    });
  });
  remplirProg();
  $('th-mo-prog').value = 1;
  montrer();
}


/* ---------- Une seule fiche ouverte à la fois (dans chaque thème) ---------- */
function initFiches() {
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const panneau of document.querySelectorAll('#vue-theorie .th-panneau')) {
    const fiches = [...panneau.querySelectorAll(':scope > .fiche')];
    const ouvrir = (cible) => {
      for (const f of fiches) {
        const ouverte = f === cible;
        f.classList.toggle('ouverte', ouverte);
        f.querySelector('.fiche-corps').hidden = !ouverte;
        f.querySelector('.fiche-titre').setAttribute('aria-expanded', ouverte);
      }
    };
    fiches.forEach((f, i) => {
      const h3 = f.querySelector('h3');
      const bouton = el('button', { type: 'button', class: 'fiche-titre', 'aria-expanded': 'false' });
      bouton.append(...h3.childNodes);
      h3.replaceChildren(bouton);
      const corps = el('div', { class: 'fiche-corps', id: `${panneau.id}-fiche-${i}` });
      corps.append(...[...f.children].filter((c) => c !== h3));
      f.append(corps);
      bouton.setAttribute('aria-controls', corps.id);
      bouton.onclick = () => {
        arreterTheorie();
        if (f.classList.contains('ouverte')) { ouvrir(null); return; }
        ouvrir(f);
        f.scrollIntoView({ block: 'start', behavior: reduit ? 'auto' : 'smooth' });
      };
    });
    ouvrir(fiches[0]);
  }
}

/* ---------- Boutons « Ouvrir l'accordeur / les percussions » ---------- */
function initLiens() {
  for (const b of document.querySelectorAll('#vue-theorie [data-aller]')) b.onclick = () => $('onglet-' + b.dataset.aller).click();
  // « Voir les fiches Théorie » dans les autres onglets : ouvre le bon thème
  for (const b of document.querySelectorAll('[data-theorie]')) {
    b.onclick = () => { $('onglet-theorie').click(); $('th-onglet-' + b.dataset.theorie).click(); window.scrollTo(0, 0); };
  }
}

export function initTheorie() {
  initNotes(); initIntervalles(); initGammes(); initCycle();
  initConstruire(); initRenversements(); initTonalite(); initTransposition();
  initRythme();
  initPiano(); initBasse(); initGammesBasse(); initLignesBasse(); initBatterie(); initRoulements(); initFills(); initMorceau();
  initLiens();
  initFiches();
}
