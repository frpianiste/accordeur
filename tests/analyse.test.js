import { describe, it, expect } from 'vitest';
import { tonaliteDepuisSignal, estimerBPM, encoderWav } from '../src/analyse.js';

const SR = 44100;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Petit morceau de synthèse : une note par temps, qui s'éteint vite (comme une corde pincée)
function morceau(bpm, notes, secondes) {
  const n = secondes * SR, s = new Float32Array(n), pas = Math.round((60 / bpm) * SR);
  let nb = 0;
  for (let t = 0; t < n; t += pas, nb++) {
    const f = hz(notes[nb % notes.length]);
    for (let k = 0; k < pas * 0.9 && t + k < n; k++) {
      const env = Math.exp(-k / (pas * 0.5));
      s[t + k] += 0.25 * env * (Math.sin((2 * Math.PI * f * k) / SR) + 0.4 * Math.sin((4 * Math.PI * f * k) / SR));
    }
  }
  return s;
}
// Bruit « au hasard » mais toujours le même (le test ne doit jamais changer d'avis)
function bruit(secondes) {
  let a = 12345;
  const alea = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return Float32Array.from({ length: secondes * SR }, () => (alea() * 2 - 1) * 0.1);
}

const DO_MAJEUR = [60, 64, 67, 72, 62, 65, 69, 71, 60, 67, 64, 60];
const LA_MINEUR = [57, 60, 64, 69, 59, 62, 65, 67, 57, 64, 60, 57];

describe('Tonalité d\'un enregistrement', () => {
  it('reconnaît Do majeur', () => {
    expect(tonaliteDepuisSignal(morceau(100, DO_MAJEUR, 25), SR)[0].nom).toBe('Do majeur');
  }, 30000);
  it('reconnaît La mineur', () => {
    expect(tonaliteDepuisSignal(morceau(80, LA_MINEUR, 25), SR)[0].nom).toBe('La mineur');
  }, 30000);
  it('donne null pour le silence', () => {
    expect(tonaliteDepuisSignal(new Float32Array(SR * 10), SR)).toBeNull();
  });
  it('donne null si l\'enregistrement est trop court', () => {
    expect(tonaliteDepuisSignal(new Float32Array(1000), SR)).toBeNull();
  });
});

describe('Tempo (BPM)', () => {
  for (const bpm of [80, 100, 120, 140]) {
    it(`trouve ${bpm} BPM (à 3 % près)`, () => {
      const r = estimerBPM(morceau(bpm, DO_MAJEUR, 25), SR);
      expect(r).not.toBeNull();
      expect(Math.abs(r.bpm - bpm) / bpm).toBeLessThan(0.03);
      expect(r.confiance).toBeGreaterThanOrEqual(0.25); // seuil d'affichage dans l'app
    }, 30000);
  }

  it('ne trouve pas de pulsation claire dans du bruit', () => {
    const r = estimerBPM(bruit(20), SR);
    expect(r === null || r.confiance < 0.25).toBe(true);
  }, 30000);

  it('ne trouve pas de pulsation claire dans une note tenue', () => {
    const tenue = Float32Array.from({ length: SR * 20 }, (_, i) => 0.2 * Math.sin((2 * Math.PI * 220 * i) / SR));
    const r = estimerBPM(tenue, SR);
    expect(r === null || r.confiance < 0.25).toBe(true);
  }, 30000);

  it('donne null pour le silence ou un son trop court', () => {
    expect(estimerBPM(new Float32Array(SR * 20), SR)).toBeNull();
    expect(estimerBPM(new Float32Array(500), SR)).toBeNull();
  });
});

describe('Fichier WAV', () => {
  const lire = async (blob) => new DataView(await blob.arrayBuffer());
  const texte = (v, o, n) => String.fromCharCode(...Array.from({ length: n }, (_, i) => v.getUint8(o + i)));

  it('a un en-tête WAV correct', async () => {
    const wav = encoderWav(new Float32Array(1000), 48000);
    const v = await lire(wav);
    expect(wav.type).toBe('audio/wav');
    expect(texte(v, 0, 4)).toBe('RIFF');
    expect(texte(v, 8, 4)).toBe('WAVE');
    expect(v.getUint32(24, true)).toBe(48000); // fréquence d'échantillonnage
    expect(v.getUint16(22, true)).toBe(1); // mono
    expect(v.getUint16(34, true)).toBe(16); // 16 bits
    expect(v.byteLength).toBe(44 + 1000 * 2);
    expect(v.getUint32(40, true)).toBe(2000); // taille des données
  });

  it('écrit les valeurs et coupe ce qui dépasse', async () => {
    const v = await lire(encoderWav(Float32Array.from([0, 0.5, -0.5, 1, -1, 3, -3]), 44100));
    const echantillon = (i) => v.getInt16(44 + i * 2, true);
    expect(echantillon(0)).toBe(0);
    expect(echantillon(1)).toBeCloseTo(16383, -1);
    expect(echantillon(2)).toBe(-16384);
    expect(echantillon(3)).toBe(32767);
    expect(echantillon(4)).toBe(-32768);
    expect(echantillon(5)).toBe(32767); // dépasse : coupé
    expect(echantillon(6)).toBe(-32768);
  });
});
