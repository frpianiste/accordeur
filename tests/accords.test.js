import { describe, it, expect } from 'vitest';
import { TYPES, GAMMES, nomsAccord, gammeDe, classerAccords, reconnaitre, chromaAccord } from '../src/accords.js';

// Fabrique un « vrai » son : chaque note a ses harmoniques (comme un piano ou une guitare),
// on le range en octets 0-255 comme le fait le navigateur, puis on passe par le même chemin que le micro.
const SR = 48000, FFT = 16384, PAS = SR / FFT, N = FFT / 2;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
let graine = 12345; // « hasard » toujours identique : le test donne toujours le même résultat
const hasard = () => ((graine = (graine * 1664525 + 1013904223) % 4294967296) / 4294967296);

function son(midis, { niveau = -35, bruit = 0 } = {}) {
  const lin = new Float64Array(N);
  for (const m of midis) {
    for (let k = 1; k <= 8; k++) {
      const b = (hz(m) * k) / PAS;
      if (b >= N - 3) break;
      for (let d = -2; d <= 2; d++) lin[Math.round(b) + d] += Math.exp(-((Math.round(b) + d - b) ** 2) / 1.2) / k ** 1.1;
    }
  }
  const mx = Math.max(...lin);
  return Uint8Array.from(lin, (x) => {
    const db = 20 * Math.log10(x / mx + 1e-9) + niveau + (hasard() - 0.5) * bruit;
    return Math.max(0, Math.min(255, Math.round(((db + 100) / 80) * 255)));
  });
}
const entendre = (midis, opts) => {
  const c = chromaAccord(son(midis, opts), SR, FFT);
  return c ? reconnaitre(c.chroma, c.basse) : { sorte: 'rien' };
};
const type = (id) => TYPES.find((t) => t.id === id);
// Racine à la basse, le reste une octave plus haut (comme une main gauche + une main droite)
const racineGrave = (r, t) => [48 + r, ...t.i.slice(1).map((x) => 60 + r + x)];
const serre = (r, t) => t.i.map((x) => 60 + r + x);
const noms = (res) => [res, ...(res.autres ?? [])];
const contient = (res, r, id) => res.sorte === 'accord' && noms(res).some((a) => a.racine === r && a.typeId === id);

describe('Reconnaissance : chaque type d\'accord sur chacune des 12 racines', () => {
  for (const t of TYPES) {
    it(`${t.id} (${t.suffixe || 'majeur'}) avec la racine à la basse : toujours le bon nom en premier`, () => {
      for (let r = 0; r < 12; r++) {
        const res = entendre(racineGrave(r, t));
        expect(res.sorte, `${t.id} sur ${r}`).toBe('accord');
        expect([res.racine, res.typeId], `${t.id} sur ${r}`).toEqual([r, t.id]);
      }
    });
    it(`${t.id} joué serré, sans basse : le bon nom est proposé`, () => {
      for (let r = 0; r < 12; r++) expect(contient(entendre(serre(r, t)), r, t.id), `${t.id} sur ${r}`).toBe(true);
    });
  }
  it('reste juste avec du bruit (accords courants)', () => {
    let bons = 0, total = 0;
    for (const id of ['maj', 'min', '7', 'maj7', 'm7', 'dim', 'sus4', '5']) {
      for (let r = 0; r < 12; r++) { total++; if (contient(entendre(racineGrave(r, type(id)), { bruit: 12 }), r, id)) bons++; }
    }
    expect(bons / total).toBeGreaterThan(0.9);
  });
  it('ne dépend pas du volume (faible, moyen, fort)', () => {
    for (const niveau of [-55, -35, -20]) {
      expect(contient(entendre(racineGrave(0, type('maj7')), { niveau }), 0, 'maj7')).toBe(true);
    }
  });
  it('renversement : Do majeur avec Mi à la basse reste Do', () => {
    const res = entendre([52, 60, 67]);
    expect(res.nom).toBe('Do');
  });
});

describe('Accords courants', () => {
  it('Do – Mi – Sol = Do', () => {
    const r = entendre([48, 64, 67]);
    expect(r.nom).toBe('Do');
    expect(r.notes).toEqual(['Do', 'Mi', 'Sol']);
  });
  it('La – Do – Mi = La m', () => {
    const r = entendre([45, 60, 64]);
    expect(r.nom).toBe('La m');
    expect(r.notes).toEqual(['La', 'Do', 'Mi']);
  });
  it('Sol – Si – Ré – Fa = Sol 7', () => expect(entendre([43, 59, 62, 65]).nom).toBe('Sol 7'));
  it('Fa – La – Do – Mi = Fa maj7', () => expect(entendre([41, 57, 60, 64]).nom).toBe('Fa maj7'));
  it('Ré – La = Ré 5 (power chord)', () => expect(entendre([38, 57]).nom).toBe('Ré 5'));
  it('la note la plus grave départage Do 6 et La m7 (mêmes notes)', () => {
    expect(entendre([36, 64, 67, 69]).nom).toBe('Do 6');
    expect(entendre([33, 60, 64, 67]).nom).toBe('La m7');
  });
  it('donne les autres noms possibles quand il y a un doute', () => {
    expect(entendre([60, 64, 67, 69]).autres.length).toBeGreaterThan(0);
  });
  it('une seule note n\'est pas un accord', () => {
    expect(entendre([57])).toEqual({ sorte: 'note', note: 9 });
  });
  it('du bruit uniforme n\'est pas un accord', () => {
    expect(reconnaitre(new Array(12).fill(1 / 12)).sorte).toBe('rien');
  });
  it('pas de son = rien', () => {
    expect(reconnaitre(null).sorte).toBe('rien');
    expect(entendre([], {}).sorte).toBe('rien');
  });
});

describe('Noms des notes (bonne orthographe)', () => {
  it('La majeur : La, Do♯, Mi', () => {
    expect(nomsAccord(9, TYPES.find((t) => t.id === 'maj')).notes).toEqual(['La', 'Do♯', 'Mi']);
  });
  it('Mi♭ majeur : Mi♭, Sol, Si♭', () => {
    expect(nomsAccord(3, TYPES.find((t) => t.id === 'maj')).notes).toEqual(['Mi♭', 'Sol', 'Si♭']);
  });
  it('Do♯ mineur : Do♯, Mi, Sol♯', () => {
    const r = nomsAccord(1, TYPES.find((t) => t.id === 'min'));
    expect(r.racine).toBe('Do♯');
    expect(r.notes).toEqual(['Do♯', 'Mi', 'Sol♯']);
  });
  it('Ré♭ majeur (5 bémols) plutôt que Do♯ majeur', () => {
    expect(nomsAccord(1, TYPES.find((t) => t.id === 'maj')).racine).toBe('Ré♭');
  });
});

describe('Gammes', () => {
  it('Do majeur : Do Ré Mi Fa Sol La Si', () => {
    expect(gammeDe(0, 'majeur').notes).toEqual(['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si']);
  });
  it('Sol majeur a un Fa♯', () => {
    expect(gammeDe(7, 'majeur').notes).toEqual(['Sol', 'La', 'Si', 'Do', 'Ré', 'Mi', 'Fa♯']);
  });
  it('Fa majeur a un Si♭', () => {
    expect(gammeDe(5, 'majeur').notes).toEqual(['Fa', 'Sol', 'La', 'Si♭', 'Do', 'Ré', 'Mi']);
  });
  it('La majeur : Sol♯ (et non La♭)', () => {
    expect(gammeDe(9, 'majeur').notes).toEqual(['La', 'Si', 'Do♯', 'Ré', 'Mi', 'Fa♯', 'Sol♯']);
  });
  it('La mineur naturel : que des notes blanches', () => {
    const g = gammeDe(9, 'mineur', { i: [0, 3, 7] });
    expect(g.notes).toEqual(['La', 'Si', 'Do', 'Ré', 'Mi', 'Fa', 'Sol']);
    expect(g.nom).toBe('La mineur naturel');
  });
  it('Ré dorien = les notes blanches', () => {
    expect(gammeDe(2, 'dorien', { i: [0, 3, 7] }).notes).toEqual(['Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do']);
  });
  it('Sol mixolydien = Do majeur', () => {
    expect(gammeDe(7, 'mixolydien').notes).toEqual(['Sol', 'La', 'Si', 'Do', 'Ré', 'Mi', 'Fa']);
  });
  it('toutes les gammes de tous les accords existent, sans note vide ni double', () => {
    for (const type of TYPES) {
      for (let r = 0; r < 12; r++) {
        for (const cle of type.gamme) {
          expect(GAMMES[cle], `${type.id} -> ${cle}`).toBeTruthy();
          const g = gammeDe(r, cle, type);
          expect(g.notes.every((n) => /^(Do|Ré|Mi|Fa|Sol|La|Si)[♯♭]?$/.test(n))).toBe(true);
          expect(g.pcs).toHaveLength(GAMMES[cle].i.length);
        }
      }
    }
  });
  it('la gamme conseillée contient toutes les notes de l\'accord (types simples)', () => {
    for (const id of ['maj', 'min', '7', 'maj7', 'm7', 'm7b5', 'dim7', 'sus4', 'add9']) {
      const type = TYPES.find((t) => t.id === id);
      for (let r = 0; r < 12; r++) {
        const g = gammeDe(r, type.gamme[0], type);
        for (const x of type.i) expect(g.pcs, `${id} sur ${r}`).toContain((r + x) % 12);
      }
    }
  });
});

describe('Chroma depuis le micro', () => {
  it('rend null si c\'est le silence', () => {
    expect(chromaAccord(new Uint8Array(8192), 48000, 16384)).toBeNull();
  });
  it('trouve la note la plus grave', () => {
    const r = chromaAccord(son([45, 60, 64]), SR, FFT);
    expect(r.basse).toBe(9);
  });
});
