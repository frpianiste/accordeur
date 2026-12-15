import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { MESURES, NOMS_NIVEAUX, niveauxParDefaut, niveauSuivant, ajouterTap, tempoDepuisTaps, flashAutorise } from '../src/rythme.js';
import { Metronome } from '../src/metronome.js';

describe('Mesures', () => {
  it('les groupes font toujours le nombre de temps de la mesure', () => {
    for (const m of MESURES) expect(m.groupes.reduce((a, b) => a + b, 0)).toBe(m.temps);
  });

  it('le numérateur de la mesure est son nombre de clics', () => {
    for (const m of MESURES) expect(m.temps).toBe(Number(m.id.split('/')[0]));
  });

  it('il n\'y a pas deux mesures identiques', () => {
    expect(new Set(MESURES.map((m) => m.id)).size).toBe(MESURES.length);
  });

  it('les 4 mesures d\'origine sont toujours là', () => {
    for (const id of ['2/4', '3/4', '4/4', '6/8']) expect(MESURES.some((m) => m.id === id)).toBe(true);
  });

  it('la liste du HTML correspond exactement aux mesures du code', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf-8');
    const bloc = html.slice(html.indexOf('<select id="mesure">'), html.indexOf('</select>', html.indexOf('<select id="mesure">')));
    const dansHtml = [...bloc.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
    expect(dansHtml.sort()).toEqual(MESURES.map((m) => m.id).sort());
  });
});

describe('Accents par défaut', () => {
  it('4/4 : fort puis trois faibles (comme avant)', () => expect(niveauxParDefaut('4/4')).toEqual([3, 1, 1, 1]));
  it('3/4 : fort puis deux faibles', () => expect(niveauxParDefaut('3/4')).toEqual([3, 1, 1]));
  it('6/8 : deux groupes de trois, accent fort sur 1 et moyen sur 4', () => expect(niveauxParDefaut('6/8')).toEqual([3, 1, 1, 2, 1, 1]));
  it('7/8 : 2 + 2 + 3', () => expect(niveauxParDefaut('7/8')).toEqual([3, 1, 2, 1, 2, 1, 1]));
  it('5/4 : 3 + 2', () => expect(niveauxParDefaut('5/4')).toEqual([3, 1, 1, 2, 1]));
  it('12/8 : quatre groupes de trois', () => expect(niveauxParDefaut('12/8')).toEqual([3, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1]));
  it('une mesure inconnue retombe sur 4/4', () => expect(niveauxParDefaut('??')).toEqual([3, 1, 1, 1]));
  it('toutes les mesures ont leur premier temps fort', () => {
    for (const m of MESURES) {
      const n = niveauxParDefaut(m.id);
      expect(n).toHaveLength(m.temps);
      expect(n[0]).toBe(3);
    }
  });
});

describe('Force d\'un temps', () => {
  it('appuyer fait tourner : faible, moyen, fort, muet, faible…', () => {
    expect(NOMS_NIVEAUX[1]).toBe('faible');
    let n = 1; const vus = [];
    for (let i = 0; i < 5; i++) { vus.push(NOMS_NIVEAUX[n]); n = niveauSuivant(n); }
    expect(vus).toEqual(['faible', 'moyen', 'fort', 'muet', 'faible']);
  });
});

describe('Tap tempo', () => {
  const taps = (ecart, n, debut = 1000) => Array.from({ length: n }, (_, i) => debut + i * ecart);

  it('pas de tempo avec un seul appui', () => expect(tempoDepuisTaps([1000])).toBeNull());
  it('600 ms entre les appuis = 100 BPM', () => expect(tempoDepuisTaps(taps(600, 5))).toBe(100));
  it('500 ms = 120 BPM', () => expect(tempoDepuisTaps(taps(500, 4))).toBe(120));
  it('reste entre 30 et 240', () => {
    expect(tempoDepuisTaps(taps(100, 4))).toBe(240);
    expect(tempoDepuisTaps(taps(3000, 2))).toBe(30);
  });
  it('un peu irrégulier : la moyenne reste juste', () => {
    const t = [0, 610, 1180, 1810, 2390]; // autour de 600 ms
    expect(Math.abs(tempoDepuisTaps(t) - 100)).toBeLessThanOrEqual(1);
  });
  it('après une pause de plus de 2 s, on repart de zéro', () => {
    let t = [];
    for (const x of [0, 500, 1000]) t = ajouterTap(t, x);
    t = ajouterTap(t, 5000);
    expect(t).toEqual([5000]);
  });
  it('un double appui accidentel est ignoré', () => {
    let t = ajouterTap([], 1000);
    t = ajouterTap(t, 1050);
    expect(t).toEqual([1000]);
  });
  it('garde seulement les 8 derniers appuis', () => {
    let t = [];
    for (let i = 0; i < 12; i++) t = ajouterTap(t, i * 500);
    expect(t).toHaveLength(8);
    expect(t[7]).toBe(11 * 500);
  });
});

describe('Flash', () => {
  it('flashe chaque temps jusqu\'à 180 BPM', () => {
    expect(flashAutorise(180, 0)).toBe(true);
    expect(flashAutorise(180, 3)).toBe(true);
  });
  it('au-dessus de 180 BPM, seulement le premier temps', () => {
    expect(flashAutorise(181, 0)).toBe(true);
    expect(flashAutorise(240, 1)).toBe(false);
  });
});

// Faux contexte audio : on note tous les clics demandés, sans produire de son.
describe('Moteur du métronome (faux son)', () => {
  afterEach(() => { vi.useRealTimers(); delete globalThis.window; });

  function lancer({ bpm = 120, niveaux, division = 1, jusqua = 10 }) {
    vi.useFakeTimers();
    const clics = [];
    class FauxContexte {
      currentTime = 0;
      resume() {}
      createOscillator() {
        const o = { frequency: { value: 0 }, connect: () => ({ connect() {} }), stop() {}, start(t) { clics.push({ t, freq: o.frequency.value }); } };
        return o;
      }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: () => ({ connect() {} }) }; }
      get destination() { return {}; }
    }
    globalThis.window = { AudioContext: FauxContexte };
    const temps = [];
    const m = new Metronome((b, n) => temps.push([b, n]));
    m.bpm = bpm; m.niveaux = niveaux; m.division = division;
    m.start();
    m.ctx.currentTime = jusqua;
    m.schedule();
    m.stop();
    return { clics, m };
  }

  it('4/4 à 120 BPM : un clic toutes les 0,5 s, fort sur le premier temps', () => {
    const { clics } = lancer({ niveaux: niveauxParDefaut('4/4') });
    expect(clics[1].t - clics[0].t).toBeCloseTo(0.5, 5);
    expect(clics.slice(0, 5).map((c) => c.freq)).toEqual([1500, 900, 900, 900, 1500]);
  });

  it('6/8 : le quatrième clic est moyen', () => {
    const { clics } = lancer({ niveaux: niveauxParDefaut('6/8') });
    expect(clics.slice(0, 7).map((c) => c.freq)).toEqual([1500, 900, 900, 1150, 900, 900, 1500]);
  });

  it('un temps muet ne fait aucun clic : ici seuls les temps 1 et 3 sonnent', () => {
    const { clics } = lancer({ niveaux: [3, 0, 1, 0] }); // 120 BPM : un temps toutes les 0,5 s
    expect(clics.slice(0, 4).map((c) => c.freq)).toEqual([1500, 900, 1500, 900]);
    expect(clics[1].t - clics[0].t).toBeCloseTo(1, 5); // le temps 2 est sauté : 1 s entre deux clics
  });

  it('triolets : 3 clics par temps, les 2 derniers légers et régulièrement espacés', () => {
    const { clics } = lancer({ niveaux: [3, 1], division: 3, bpm: 60 });
    expect(clics.slice(0, 4).map((c) => c.freq)).toEqual([1500, 700, 700, 900]);
    expect(clics[1].t - clics[0].t).toBeCloseTo(1 / 3, 3);
    expect(clics[2].t - clics[1].t).toBeCloseTo(1 / 3, 3);
    expect(clics[3].t - clics[0].t).toBeCloseTo(1, 3);
  });

  it('4 par temps : 3 clics légers entre deux temps', () => {
    const { clics } = lancer({ niveaux: [3], division: 4, bpm: 60 });
    expect(clics.slice(0, 5).map((c) => c.freq)).toEqual([1500, 700, 700, 700, 1500]);
  });
});
