import { PitchDetector } from 'pitchy';
import { midiDepuisFrequence, nomDepuisMidi } from './tonalite.js';

// Guitare standard, de la corde la plus grave à la plus aiguë
export const CORDES = [
  { nom: 'Mi grave', note: 'E2', freq: 82.41 },
  { nom: 'La', note: 'A2', freq: 110.0 },
  { nom: 'Ré', note: 'D3', freq: 146.83 },
  { nom: 'Sol', note: 'G3', freq: 196.0 },
  { nom: 'Si', note: 'B3', freq: 246.94 },
  { nom: 'Mi aigu', note: 'E4', freq: 329.63 },
];

// Écart en cents (100 cents = un demi-ton)
export const cents = (f, cible) => 1200 * Math.log2(f / cible);

// La corde de guitare la plus proche d'une fréquence (comparée en cents)
export const cordeLaPlusProche = (freq) =>
  CORDES.reduce((a, b) => (Math.abs(cents(freq, a.freq)) < Math.abs(cents(freq, b.freq)) ? a : b));

// Basse 4 cordes, de la plus grave à la plus aiguë (une octave sous la guitare)
export const CORDES_BASSE = [
  { nom: 'Mi', note: 'E1', freq: 41.2 },
  { nom: 'La', note: 'A1', freq: 55.0 },
  { nom: 'Ré', note: 'D2', freq: 73.42 },
  { nom: 'Sol', note: 'G2', freq: 98.0 },
];

// Réglages de chaque accordeur :
//  - cordes : les notes visées (null = chromatique : toutes les notes)
//  - min / max : fréquences acceptées (Hz) ; fft : taille de l'écoute (plus grande = mieux pour les graves)
//  - clarte : sûreté minimale de la détection ; replier : la basse est « repliée » sur l'octave,
//    car le micro d'un téléphone confond souvent une note grave avec son octave au-dessus
export const INSTRUMENTS = {
  guitare: { nom: 'Guitare', cordes: CORDES, min: 65, max: 400, fft: 4096, clarte: 0.92, replier: false, consigne: 'Joue une corde de guitare' },
  basse: { nom: 'Basse', cordes: CORDES_BASSE, min: 30, max: 260, fft: 8192, clarte: 0.9, replier: true, consigne: 'Joue une corde de basse' },
  chromatique: { nom: 'Chromatique', cordes: null, min: 25, max: 2100, fft: 8192, clarte: 0.9, replier: false, consigne: 'Joue une note : piano, clavier, voix…' },
};

const replierSurOctave = (c) => ((((c + 600) % 1200) + 1200) % 1200) - 600;

// À partir d'une fréquence : la corde visée (ou la note la plus proche) et l'écart en cents.
// Renvoie { corde, note, octave, cents, freq } ; corde vaut null en mode chromatique.
export function resultatDepuisFrequence(instrument, freq) {
  const inst = INSTRUMENTS[instrument];
  if (!inst.cordes) {
    const midi = midiDepuisFrequence(freq);
    const proche = Math.round(midi);
    return { corde: null, note: nomDepuisMidi(proche), octave: Math.floor(proche / 12) - 1, cents: 100 * (midi - proche), freq };
  }
  const ecart = (c) => (inst.replier ? replierSurOctave(cents(freq, c.freq)) : cents(freq, c.freq));
  const corde = inst.cordes.reduce((a, b) => (Math.abs(ecart(a)) < Math.abs(ecart(b)) ? a : b));
  return { corde, note: corde.nom.split(' ')[0], octave: null, cents: ecart(corde), freq };
}

export class Accordeur {
  constructor(onResultat, instrument = 'guitare') {
    this.onResultat = onResultat; // reçoit { corde, note, octave, cents, freq } ou null
    this.instrument = instrument;
    this.actif = false;
  }

  async demarrer() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("micro indisponible sur cette adresse (il faut une adresse https)");
    }
    // iPhone : le contexte audio doit être créé tout de suite, pendant l'appui
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const reprise = this.ctx.resume();
    try {
      // Pas de traitement de la voix : on veut le son brut de l'instrument
      this.flux = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) {
      this.ctx.close();
      this.ctx = null;
      throw e;
    }
    await reprise;
    const source = this.ctx.createMediaStreamSource(this.flux);
    this.analyseur = this.ctx.createAnalyser();
    this.analyseur.fftSize = INSTRUMENTS[this.instrument].fft;
    source.connect(this.analyseur);
    this.tampon = new Float32Array(this.analyseur.fftSize);
    this.octets = new Uint8Array(this.analyseur.fftSize);
    this.detecteur = PitchDetector.forFloat32Array(this.analyseur.fftSize);
    this.actif = true;
    this.derniere = 0;
    this.boucle();
  }

  arreter() {
    this.actif = false;
    this.flux?.getTracks().forEach((t) => t.stop());
    this.ctx?.close();
    this.flux = this.ctx = null;
  }

  boucle() {
    if (!this.actif) return;
    if (this.analyseur.getFloat32TimeDomainData) {
      this.analyseur.getFloat32TimeDomainData(this.tampon);
    } else {
      // Anciens Safari : pas de version décimale, on convertit la version en octets
      this.analyseur.getByteTimeDomainData(this.octets);
      for (let i = 0; i < this.octets.length; i++) this.tampon[i] = (this.octets[i] - 128) / 128;
    }
    const [freq, clarte] = this.detecteur.findPitch(this.tampon, this.ctx.sampleRate);
    const maintenant = performance.now();
    const inst = INSTRUMENTS[this.instrument];
    if (clarte > inst.clarte && freq > inst.min && freq < inst.max) {
      this.derniere = maintenant;
      this.onResultat(resultatDepuisFrequence(this.instrument, freq));
    } else if (maintenant - this.derniere > 600) {
      this.onResultat(null); // plus de son clair depuis un moment
    }
    requestAnimationFrame(() => this.boucle());
  }
}
