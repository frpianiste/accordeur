import { describe, it, expect } from 'vitest';
import { TYPES, GAMMES, CLES, cleDepuisId, ajustementCle, degreDansCle, nomsAccord, gammeDe, classerAccords, reconnaitre, chromaAccord } from '../src/accords.js';

// Fabrique un « vrai » son : chaque note a ses harmoniques (comme un piano ou une guitare),
// on le range en octets 0-255 comme le fait le navigateur, puis on passe par le même chemin que le micro.
const SR = 48000, FFT = 16384, PAS = SR / FFT, N = FFT / 2;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
let graine = 12345; // « hasard » toujours identique : le test donne toujours le même résultat
const hasard = () => ((graine = (graine * 1664525 + 1013904223) % 4294967296) / 4294967296);

function son(midis, { niveau = -35, bruit = 0 } = {}) {
  const lin = new Float64Array(N);
  for (const entree of midis) {
    const [m, gain] = Array.isArray(entree) ? entree : [entree, 1]; // [note, volume] pour une note plus faible ou plus forte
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
const entendre = (midis, opts, cle = null) => {
  const c = chromaAccord(son(midis, opts), SR, FFT);
  return c ? reconnaitre(c.chroma, c.basse, cle) : { sorte: 'rien' };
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

describe('Tonalité choisie par l\'utilisateur', () => {
  const cle = (t, m) => cleDepuisId(`${t}:${m}`);
  const DO_MAJ = cle(0, 'majeur'), LA_MIN = cle(9, 'mineur'), SOL_MAJ = cle(7, 'majeur');

  it('propose 24 tonalités avec de bons noms', () => {
    expect(CLES).toHaveLength(24);
    expect(cle(0, 'majeur').nom).toBe('Do majeur');
    expect(cle(9, 'mineur').nom).toBe('La mineur');
    expect(cle(1, 'mineur').nom).toBe('Do♯ mineur');
    expect(cle(3, 'majeur').nom).toBe('Mi♭ majeur');
    expect(cleDepuisId('nimporte')).toBeNull();
  });
  it('un accord de la tonalité est favorisé, un accord étranger défavorisé', () => {
    const maj = TYPES.find((t) => t.id === 'maj');
    expect(ajustementCle(7, maj, DO_MAJ)).toBeGreaterThan(0);  // Sol dans Do majeur
    expect(ajustementCle(1, maj, DO_MAJ)).toBeLessThan(0);     // Do♯ dans Do majeur
    expect(ajustementCle(0, maj, DO_MAJ)).toBeGreaterThan(ajustementCle(2, TYPES.find((t) => t.id === 'min'), DO_MAJ)); // I plus que ii
    expect(ajustementCle(0, maj, null)).toBe(0);               // pas de tonalité : rien ne change
  });
  it('donne le degré (chiffres romains)', () => {
    const t = (id) => TYPES.find((x) => x.id === id);
    expect(degreDansCle(0, t('maj'), DO_MAJ).romain).toBe('I');
    expect(degreDansCle(7, t('maj'), DO_MAJ).romain).toBe('V');
    expect(degreDansCle(9, t('min'), DO_MAJ).romain).toBe('vi');
    expect(degreDansCle(11, t('dim'), DO_MAJ).romain).toBe('vii°');
    expect(degreDansCle(5, t('maj'), DO_MAJ).romain).toBe('IV');
    expect(degreDansCle(6, t('maj'), DO_MAJ).hors).toBe(true);     // Fa♯ n'est pas dans Do majeur
    expect(degreDansCle(2, t('min'), LA_MIN).romain).toBe('iv');
    expect(degreDansCle(0, t('maj'), null)).toBeNull();
  });
  it('départage deux noms pour les mêmes notes : Do 6 en Do majeur, La m7 en La mineur', () => {
    const notes = [60, 64, 67, 69]; // Do Mi Sol La, sans note grave pour trancher
    expect(entendre(notes, {}, DO_MAJ).nom).toBe('Do 6');
    expect(entendre(notes, {}, LA_MIN).nom).toBe('La m7');
  });
  it('donne la gamme de la tonalité en premier quand l\'accord en fait partie', () => {
    const r = entendre([43, 59, 62], {}, DO_MAJ); // Sol Si Ré = V de Do majeur
    expect(r.nom).toBe('Sol');
    expect(r.degre.romain).toBe('V');
    expect(r.gammes[0].nom).toBe('Do majeur');
    expect(r.gammes[0].deLaTonalite).toBe(true);
    expect(r.gammes[0].notes).toEqual(['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si']);
  });
  it('un accord hors tonalité reste reconnu s\'il est clairement joué (jamais interdit)', () => {
    const r = entendre([42, 58, 61], {}, DO_MAJ); // Fa♯ La♯ Do♯
    expect(r.sorte).toBe('accord');
    expect(r.nom).toBe('Fa♯');
    expect(r.degre.hors).toBe(true);
    expect(r.gammes[0].deLaTonalite).toBeUndefined();
  });
  it('la tonalité ne fait pas inventer un accord dans du bruit, ni dans une note seule', () => {
    expect(reconnaitre(new Array(12).fill(1 / 12), null, DO_MAJ).sorte).toBe('rien');
    expect(entendre([57], {}, DO_MAJ)).toEqual({ sorte: 'note', note: 9 });
  });
  it('sans tonalité, rien ne change par rapport à avant', () => {
    expect(entendre([48, 64, 67]).nom).toBe('Do');
    expect(entendre([48, 64, 67], {}, null).degre).toBeNull();
  });
  it('Sol majeur : Fa♯ est dans la tonalité', () => {
    expect(degreDansCle(6, TYPES.find((t) => t.id === 'dim'), SOL_MAJ).romain).toBe('vii°');
  });
});

describe('Note la plus grave', () => {
  it('prend la note la plus BASSE, pas la plus forte', () => {
    // Do grave faible (Do3), Sol3 fort, Mi4 fort : l'accord est Do, la basse est Do
    const c = chromaAccord(son([[48, 0.5], [55, 1], [64, 1]]), SR, FFT);
    expect(c.basse).toBe(0);
  });
  it('pas de basse quand tout est aigu', () => {
    expect(chromaAccord(son([72, 76, 79]), SR, FFT).basse).toBeNull();
  });
});
