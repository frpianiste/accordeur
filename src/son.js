// Petits sons de démonstration pour la section Théorie.
// Tout est fabriqué par le navigateur (Web Audio) : aucun fichier audio, ça marche hors ligne.
// iPhone : le son ne démarre qu'après un appui, donc le contexte est créé au premier appui.

let ctx = null;
let bruit = null;
const sources = new Set();      // sons en cours, pour pouvoir tout couper
const minuteurs = new Set();    // boucles et affichages programmés

export function contexte() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function suivre(source, fin) {
  sources.add(source);
  source.onended = () => sources.delete(source);
  source.stop(fin);
}
function bruitBlanc(c) {
  if (!bruit) {
    bruit = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return bruit;
}
function enveloppe(c, t, duree, volume, attaque = 0.008) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(volume, t + attaque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  g.connect(c.destination);
  return g;
}

// Une note. « basse » : son plus riche en harmoniques, car un téléphone ne reproduit pas les très graves.
export function note(midi, quand = 0, duree = 0.8, volume = 0.22, timbre = 'piano') {
  const c = contexte();
  const t = c.currentTime + quand;
  const g = enveloppe(c, t, duree, volume);
  if (timbre === 'basse') {
    const filtre = c.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.value = 900;
    filtre.connect(g);
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = hz(midi);
    o.connect(filtre);
    o.start(t);
    suivre(o, t + duree + 0.05);
    return;
  }
  [['triangle', 1, 1], ['sine', 2, 0.3], ['sine', 3, 0.1]].forEach(([type, mult, part]) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = hz(midi) * mult;
    const p = c.createGain();
    p.gain.value = part;
    o.connect(p);
    p.connect(g);
    o.start(t);
    suivre(o, t + duree + 0.05);
  });
}

// Plusieurs notes ensemble (accord) ou l'une après l'autre (gamme, arpège)
export function jouerNotes(midis, { ensemble = false, pas = 0.38, duree, timbre = 'piano' } = {}) {
  midis.forEach((m, k) => note(m, ensemble ? 0 : k * pas, duree ?? (ensemble ? 1.4 : 0.7), ensemble ? 0.16 : 0.22, timbre));
}

// Un clic de métronome : 1 faible, 2 moyen, 3 fort
export function clic(niveau = 1, quand = 0) {
  const c = contexte();
  const t = c.currentTime + quand;
  const o = c.createOscillator();
  o.frequency.value = { 1: 900, 2: 1150, 3: 1500 }[niveau] ?? 900;
  const g = enveloppe(c, t, 0.06, { 1: 0.18, 2: 0.3, 3: 0.45 }[niveau] ?? 0.2, 0.002);
  o.connect(g);
  o.start(t);
  suivre(o, t + 0.08);
}

function souffle(c, t, duree, volume, filtre, freq, q = 0.7) {
  const s = c.createBufferSource();
  s.buffer = bruitBlanc(c);
  const f = c.createBiquadFilter();
  f.type = filtre;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = enveloppe(c, t, duree, volume, 0.002);
  s.connect(f);
  f.connect(g);
  s.start(t);
  suivre(s, t + duree + 0.05);
}
function fut(c, t, f0, f1, duree, volume) {
  const o = c.createOscillator();
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + duree * 0.6);
  const g = enveloppe(c, t, duree, volume, 0.002);
  o.connect(g);
  o.start(t);
  suivre(o, t + duree + 0.05);
}

// Les éléments de la batterie (mêmes identifiants que BATTERIE dans theorie.js)
export function frapper(id, quand = 0) {
  const c = contexte();
  const t = c.currentTime + quand;
  switch (id) {
    case 'grosse': fut(c, t, 140, 48, 0.28, 0.7); souffle(c, t, 0.03, 0.25, 'lowpass', 900); break;
    case 'caisse': fut(c, t, 220, 160, 0.12, 0.3); souffle(c, t, 0.17, 0.35, 'bandpass', 2200, 0.5); break;
    case 'tom-aigu': fut(c, t, 300, 190, 0.3, 0.5); break;
    case 'tom-medium': fut(c, t, 220, 140, 0.34, 0.5); break;
    case 'tom-basse': fut(c, t, 150, 85, 0.42, 0.55); break;
    case 'charleston': souffle(c, t, 0.05, 0.22, 'highpass', 7500); break;
    case 'crash': souffle(c, t, 1.3, 0.3, 'highpass', 5000); break;
    case 'ride': souffle(c, t, 0.7, 0.12, 'highpass', 6500); fut(c, t, 3400, 3300, 0.5, 0.05); break;
    default: break;
  }
}

// Boucle précise : on programme les sons un peu à l'avance sur l'horloge audio
// (comme le métronome), pendant que setInterval ne sert qu'à « remplir » le tampon.
// joue(pas, quand) : à appeler pour faire sonner. montre(pas) : met l'affichage à jour au bon moment.
export function lancerBoucle({ duree, nbPas, joue, montre = () => {}, tours = Infinity, fin = () => {} }) {
  const c = contexte();
  let i = 0;
  let prochain = c.currentTime + 0.06;
  let stoppee = false;
  const limite = nbPas * tours;
  const tick = () => {
    while (!stoppee && prochain < c.currentTime + 0.25) {
      if (i >= limite) {
        stoppee = true;
        const m = setTimeout(() => { minuteurs.delete(m); fin(); }, Math.max(0, (prochain - c.currentTime) * 1000));
        minuteurs.add(m);
        break;
      }
      const pas = i % nbPas;
      joue(pas, prochain - c.currentTime);
      const m = setTimeout(() => { minuteurs.delete(m); if (!stoppee || i >= limite) montre(pas); }, Math.max(0, (prochain - c.currentTime) * 1000));
      minuteurs.add(m);
      prochain += duree;
      i++;
    }
    if (stoppee) clearInterval(boucle);
  };
  const boucle = setInterval(tick, 40);
  minuteurs.add(boucle);
  tick();
  return { arreter() { stoppee = true; clearInterval(boucle); minuteurs.delete(boucle); } };
}

// Coupe tout : sons en cours et affichages programmés
export function toutCouper() {
  for (const m of minuteurs) { clearTimeout(m); clearInterval(m); }
  minuteurs.clear();
  for (const s of sources) { try { s.stop(); } catch { /* déjà arrêté */ } }
  sources.clear();
}
