// Analyse d'un enregistrement complet (tableau de nombres entre -1 et 1) :
// tonalité, tempo (BPM) et fichier WAV. Tout se calcule dans le téléphone.
import { chromaDepuisSpectre, estimerTonalite } from './tonalite.js';

// FFT : transforme le son (temps) en « quelles fréquences sont présentes ».
function creerFFT(n) {
  const niveaux = Math.log2(n);
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); }
  const rev = new Uint32Array(n);
  for (let i = 1; i < n; i++) rev[i] = (rev[i >> 1] >> 1) | ((i & 1) << (niveaux - 1));
  return (re, im) => {
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let taille = 2; taille <= n; taille *= 2) {
      const demi = taille / 2, pas = n / taille;
      for (let i = 0; i < n; i += taille) {
        for (let j = i, k = 0; j < i + demi; j++, k += pas) {
          const l = j + demi;
          const tre = re[l] * cos[k] + im[l] * sin[k];
          const tim = -re[l] * sin[k] + im[l] * cos[k];
          re[l] = re[j] - tre; im[l] = im[j] - tim;
          re[j] += tre; im[j] += tim;
        }
      }
    }
  };
}

function fenetreHann(n) {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  return w;
}

// Tonalité : même méthode que l'écoute en direct, appliquée sur tout l'enregistrement.
// Renvoie la liste classée (comme estimerTonalite) ou null s'il n'y a pas assez de son.
export function tonaliteDepuisSignal(samples, sr) {
  const N = 16384, hop = 8192;
  if (samples.length < N) return null;
  const fft = creerFFT(N), w = fenetreHann(N);
  const re = new Float64Array(N), im = new Float64Array(N);
  const octets = new Uint8Array(N / 2);
  const somme = new Float64Array(12);
  let valides = 0;
  for (let debut = 0; debut + N <= samples.length; debut += hop) {
    for (let i = 0; i < N; i++) { re[i] = samples[debut + i] * w[i]; im[i] = 0; }
    fft(re, im);
    for (let i = 0; i < N / 2; i++) {
      const db = 20 * Math.log10(Math.hypot(re[i], im[i]) / N + 1e-12);
      octets[i] = Math.max(0, Math.min(255, Math.round(((db + 100) / 70) * 255))); // comme l'AnalyserNode
    }
    const c = chromaDepuisSpectre(octets, sr, N);
    if (c) { c.forEach((x, i) => (somme[i] += x)); valides++; }
  }
  return valides < 5 ? null : estimerTonalite(somme);
}

// Tempo : on repère les « attaques » (moments où le son démarre), puis on cherche
// à quel intervalle elles reviennent (autocorrélation). Renvoie { bpm, confiance } ou null.
export function estimerBPM(samples, sr) {
  const N = 1024, hop = 512;
  if (samples.length < N * 8) return null;
  const fft = creerFFT(N), w = fenetreHann(N);
  const re = new Float64Array(N), im = new Float64Array(N);
  const moitie = N / 2;
  const kMin = Math.max(1, Math.floor((40 * N) / sr)), kMax = Math.min(moitie - 1, Math.floor((8000 * N) / sr));
  let avant = new Float64Array(moitie);
  const flux = [];
  for (let debut = 0; debut + N <= samples.length; debut += hop) {
    for (let i = 0; i < N; i++) { re[i] = samples[debut + i] * w[i]; im[i] = 0; }
    fft(re, im);
    let f = 0;
    const courant = new Float64Array(moitie);
    for (let k = kMin; k <= kMax; k++) {
      courant[k] = Math.log1p(1000 * Math.hypot(re[k], im[k]) / N);
      const d = courant[k] - avant[k];
      if (d > 0) f += d;
    }
    flux.push(f);
    avant = courant;
  }
  const fps = sr / hop;
  // on retire la moyenne locale (~0,5 s) pour ne garder que les pics d'attaque
  const demiFen = Math.round(fps * 0.25);
  const env = new Float64Array(flux.length);
  let energie = 0;
  for (let t = 0; t < flux.length; t++) {
    let s = 0, n = 0;
    for (let u = Math.max(0, t - demiFen); u <= Math.min(flux.length - 1, t + demiFen); u++) { s += flux[u]; n++; }
    env[t] = Math.max(0, flux[t] - s / n);
    energie += env[t] * env[t];
  }
  if (energie < 1e-6) return null;
  const ac = (lag) => {
    let s = 0;
    for (let t = 0; t + lag < env.length; t++) s += env[t] * env[t + lag];
    return s / energie;
  };
  const lagMin = Math.floor((fps * 60) / 220), lagMax = Math.ceil((fps * 60) / 50);
  if (lagMax + 2 >= env.length) return null;
  const vals = new Map();
  for (let l = lagMin - 1; l <= lagMax + 1; l++) vals.set(l, ac(l));
  let meilleur = -1, score = 0;
  for (let l = lagMin; l <= lagMax; l++) {
    const bpm = (fps * 60) / l;
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 110) / 0.8) ** 2); // on préfère 70-160 BPM
    const s = vals.get(l) * prior;
    if (s > score) { score = s; meilleur = l; }
  }
  if (meilleur < 0) return null;
  // affinage entre deux valeurs entières
  const a = vals.get(meilleur - 1), b = vals.get(meilleur), c = vals.get(meilleur + 1);
  const denom = a - 2 * b + c;
  const lag = denom < 0 ? meilleur + (0.5 * (a - c)) / denom : meilleur;
  return { bpm: (fps * 60) / lag, confiance: b };
}

// Fichier WAV (16 bits, mono) à partir du son : lisible partout, y compris Safari.
export function encoderWav(samples, sr) {
  const octets = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(octets);
  const txt = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  txt(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); txt(8, 'WAVE'); txt(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  txt(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return new Blob([octets], { type: 'audio/wav' });
}
