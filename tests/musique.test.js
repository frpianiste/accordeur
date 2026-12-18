import { describe, it, expect } from 'vitest';
import { NOTES, midiDepuisFrequence, nomDepuisMidi, estimerTonalite, chromaDepuisSpectre, decalageDepuisDo, formaterDecalage, transpositionDepuisDo } from '../src/tonalite.js';
import { CORDES, CORDES_BASSE, cents, cordeLaPlusProche, resultatDepuisFrequence } from '../src/accordeur.js';
import { ecartCourt } from '../src/percussion.js';

describe('Noms de notes', () => {
  it('a 12 notes en français', () => {
    expect(NOTES).toHaveLength(12);
    expect(NOTES[0]).toBe('Do');
    expect(NOTES[9]).toBe('La');
  });

  it('La 440 Hz est la note 69 (La)', () => {
    expect(midiDepuisFrequence(440)).toBeCloseTo(69, 5);
    expect(nomDepuisMidi(midiDepuisFrequence(440))).toBe('La');
  });

  it('une octave plus haut = 12 notes de plus', () => {
    expect(midiDepuisFrequence(880) - midiDepuisFrequence(440)).toBeCloseTo(12, 5);
  });

  it('reconnaît des notes connues', () => {
    expect(nomDepuisMidi(midiDepuisFrequence(261.63))).toBe('Do');
    expect(nomDepuisMidi(midiDepuisFrequence(329.63))).toBe('Mi');
    expect(nomDepuisMidi(midiDepuisFrequence(82.41))).toBe('Mi');
    expect(nomDepuisMidi(midiDepuisFrequence(196))).toBe('Sol');
  });

  it('marche aussi pour les notes très graves (pas de nombre négatif)', () => {
    expect(NOTES).toContain(nomDepuisMidi(midiDepuisFrequence(30)));
    expect(nomDepuisMidi(0)).toBe('Do');
    expect(nomDepuisMidi(-1)).toBe('Si');
  });
});

describe('Accordeur de guitare', () => {
  const NOMS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const freqDepuisNom = (n) => 440 * 2 ** ((NOMS[n[0]] + 12 * (Number(n[1]) + 1) - 69) / 12);

  it('les 6 cordes sont rangées du grave à l\'aigu', () => {
    expect(CORDES).toHaveLength(6);
    for (let i = 1; i < 6; i++) expect(CORDES[i].freq).toBeGreaterThan(CORDES[i - 1].freq);
  });

  it('la fréquence de chaque corde correspond à sa note (à 0,1 Hz près)', () => {
    for (const c of CORDES) expect(Math.abs(c.freq - freqDepuisNom(c.note))).toBeLessThan(0.1);
  });

  it('cents : 0 si juste, 100 par demi-ton, 1200 par octave', () => {
    expect(cents(440, 440)).toBe(0);
    expect(cents(466.16, 440)).toBeCloseTo(100, 0);
    expect(cents(880, 440)).toBeCloseTo(1200, 5);
    expect(cents(415.3, 440)).toBeLessThan(0);
  });

  it('trouve la bonne corde', () => {
    expect(cordeLaPlusProche(82.41).nom).toBe('Mi grave');
    expect(cordeLaPlusProche(80).nom).toBe('Mi grave');
    expect(cordeLaPlusProche(112).nom).toBe('La');
    expect(cordeLaPlusProche(196).nom).toBe('Sol');
    expect(cordeLaPlusProche(250).nom).toBe('Si');
    expect(cordeLaPlusProche(330).nom).toBe('Mi aigu');
  });

  it('une corde un peu trop haute donne des cents positifs', () => {
    const f = 110 * 2 ** (20 / 1200);
    const c = cordeLaPlusProche(f);
    expect(c.nom).toBe('La');
    expect(cents(f, c.freq)).toBeCloseTo(20, 5);
  });
});

describe('Tonalité', () => {
  // profil des notes d'une gamme : degrés de la gamme à 1, le reste à 0,1
  const profil = (tonique, gamme) => {
    const c = new Array(12).fill(0.1);
    gamme.forEach((d) => (c[(tonique + d) % 12] = 1));
    c[tonique] = 2;
    return c;
  };
  const MAJ = [0, 2, 4, 5, 7, 9, 11];
  const MIN = [0, 2, 3, 5, 7, 8, 10];

  it('Do majeur', () => expect(estimerTonalite(profil(0, MAJ))[0].nom).toBe('Do majeur'));
  it('Sol majeur', () => expect(estimerTonalite(profil(7, MAJ))[0].nom).toBe('Sol majeur'));
  it('La mineur', () => expect(estimerTonalite(profil(9, MIN))[0].nom).toBe('La mineur'));
  it('Ré mineur', () => expect(estimerTonalite(profil(2, MIN))[0].nom).toBe('Ré mineur'));

  it('donne 24 résultats classés, du meilleur au moins bon', () => {
    const r = estimerTonalite(profil(0, MAJ));
    expect(r).toHaveLength(24);
    for (let i = 1; i < r.length; i++) expect(r[i].score).toBeLessThanOrEqual(r[i - 1].score);
  });

  it('ne plante pas si toutes les notes sont égales', () => {
    const r = estimerTonalite(new Array(12).fill(1));
    expect(r).toHaveLength(24);
    for (const x of r) expect(Number.isFinite(x.score)).toBe(true);
  });
});

describe('Spectre vers notes', () => {
  const sr = 44100, fft = 16384, pas = sr / fft;
  const spectre = (freqs) => {
    const o = new Uint8Array(fft / 2);
    for (const f of freqs) o[Math.round(f / pas)] = 230;
    return o;
  };

  it('un son très faible donne null', () => {
    expect(chromaDepuisSpectre(new Uint8Array(fft / 2).fill(20), sr, fft)).toBeNull();
  });

  it('un pic à 440 Hz donne la note La', () => {
    const c = chromaDepuisSpectre(spectre([440]), sr, fft);
    expect(c.indexOf(Math.max(...c))).toBe(9);
  });

  it('les 12 valeurs font 1 au total', () => {
    const c = chromaDepuisSpectre(spectre([261.63, 329.63, 392]), sr, fft);
    expect(c).toHaveLength(12);
    expect([...c].reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
  });

  it('un accord de Do majeur donne Do, Mi et Sol les plus forts', () => {
    const c = chromaDepuisSpectre(spectre([261.63, 329.63, 392]), sr, fft);
    const top3 = [...c.keys()].sort((a, b) => c[b] - c[a]).slice(0, 3).sort((a, b) => a - b);
    expect(top3).toEqual([0, 4, 7]);
  });
});

describe('Écart entre deux notes (percussions)', () => {
  it('0 si c\'est la même note', () => expect(ecartCourt('Do', 'Do')).toBe(0));
  it('+2 de Do à Ré', () => expect(ecartCourt('Do', 'Ré')).toBe(2));
  it('-2 de Ré à Do', () => expect(ecartCourt('Ré', 'Do')).toBe(-2));
  it('prend le chemin le plus court : Do vers Sol = -5', () => expect(ecartCourt('Do', 'Sol')).toBe(-5));
  it('passe la frontière : Si vers Do = +1, Do vers Si = -1', () => {
    expect(ecartCourt('Si', 'Do')).toBe(1);
    expect(ecartCourt('Do', 'Si')).toBe(-1);
  });
  it('reste toujours entre -6 et +6', () => {
    for (const a of NOTES) for (const b of NOTES) {
      const d = ecartCourt(a, b);
      expect(d).toBeGreaterThanOrEqual(-6);
      expect(d).toBeLessThanOrEqual(6);
    }
  });
});

describe('Accordeurs par instrument', () => {
  it('la basse a 4 cordes : Mi, La, Ré, Sol', () => {
    expect(CORDES_BASSE.map((c) => c.nom.split(' ')[0])).toEqual(['Mi', 'La', 'Ré', 'Sol']);
    expect(CORDES_BASSE.map((c) => c.freq)).toEqual([41.2, 55, 73.42, 98]);
  });
  it('basse : 41,2 Hz = Mi, juste', () => {
    const r = resultatDepuisFrequence('basse', 41.2);
    expect(r.corde.nom.split(' ')[0]).toBe('Mi');
    expect(Math.abs(r.cents)).toBeLessThan(1);
  });
  it('basse : un Mi à l\'octave (82,41 Hz) est replié sur la corde Mi', () => {
    const r = resultatDepuisFrequence('basse', 82.41);
    expect(r.corde.nom.split(' ')[0]).toBe('Mi');
    expect(Math.abs(r.cents)).toBeLessThan(1);
  });
  it('guitare : 82,41 Hz = Mi grave', () => {
    expect(resultatDepuisFrequence('guitare', 82.41).corde.nom).toBe('Mi grave');
  });
  it('chromatique : 440 Hz = La 4, 0 cent', () => {
    const r = resultatDepuisFrequence('chromatique', 440);
    expect([r.note, r.octave]).toEqual(['La', 4]);
    expect(Math.abs(r.cents)).toBeLessThan(1);
  });
  it('chromatique : 261,63 Hz = Do 4', () => {
    const r = resultatDepuisFrequence('chromatique', 261.63);
    expect([r.note, r.octave]).toEqual(['Do', 4]);
  });
  it('chromatique : 27,5 Hz = La 0 et 4186 Hz = Do 8', () => {
    expect(resultatDepuisFrequence('chromatique', 27.5)).toMatchObject({ note: 'La', octave: 0 });
    expect(resultatDepuisFrequence('chromatique', 4186)).toMatchObject({ note: 'Do', octave: 8 });
  });
  it('chromatique : 455 Hz est un peu bas par rapport au La, ~ -42 cents ou Si♭', () => {
    const r = resultatDepuisFrequence('chromatique', 455);
    expect(Math.abs(r.cents)).toBeLessThanOrEqual(50);
  });
});

describe('Cadran de la Voix : 00 = Do', () => {
  it('Do du milieu = 00, Do♯ = +01, Ré = +02', () => {
    expect(formaterDecalage(decalageDepuisDo(60))).toBe('00');
    expect(formaterDecalage(decalageDepuisDo(61))).toBe('+01');
    expect(formaterDecalage(decalageDepuisDo(62))).toBe('+02');
  });
  it('Si = −01, Si♭ = −02', () => {
    expect(formaterDecalage(decalageDepuisDo(59))).toBe('−01');
    expect(formaterDecalage(decalageDepuisDo(58))).toBe('−02');
  });
  it('+12 = Do plus aigu, −12 = Do plus grave', () => {
    expect(formaterDecalage(decalageDepuisDo(72))).toBe('+12');
    expect(formaterDecalage(decalageDepuisDo(48))).toBe('−12');
  });
  it('les noms correspondent : 00 Do, +01 Do♯, +02 Ré, −01 Si, −02 Si♭', () => {
    expect([60, 61, 62, 59, 58].map(nomDepuisMidi)).toEqual(['Do', 'Do♯', 'Ré', 'Si', 'Si♭']);
  });
  it('arrondit au demi-ton le plus proche', () => {
    expect(formaterDecalage(0.4)).toBe('00');
    expect(formaterDecalage(-2.6)).toBe('−03');
  });
});

describe('Transposition depuis Do', () => {
  it('Do = aucune transposition', () => expect(transpositionDepuisDo(0).haut).toBe(0));
  it('Sol = +07 ou −05', () => expect(transpositionDepuisDo(7).texte).toBe('+07 ou −05'));
  it('Ré = +02 ou −10', () => expect(transpositionDepuisDo(2).texte).toBe('+02 ou −10'));
  it('Si = +11 ou −01', () => expect(transpositionDepuisDo(11).texte).toBe('+11 ou −01'));
  it('monter de « haut » ou descendre de « bas » donne la même note', () => {
    for (let t = 0; t < 12; t++) {
      const r = transpositionDepuisDo(t);
      expect(r.haut % 12).toBe(t);
      expect((12 - r.bas) % 12).toBe(t);
    }
  });
  it('le classement donne la tonique de chaque tonalité', () => {
    const c = new Array(12).fill(0.01); [7, 11, 2].forEach((p) => (c[p] = 0.3));
    const meilleur = estimerTonalite(c)[0];
    expect(meilleur.nom).toBe('Sol majeur');
    expect(meilleur.tonique).toBe(7);
  });
});
