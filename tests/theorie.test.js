import { describe, it, expect } from 'vitest';
import {
  nomAvecOctave, PIANO, estNoire, INTERVALLES, intervalleDe, GAMMES_PROPOSEES, SENS_GAMMES, ecartsDeGamme, formuleGamme,
  accordsDeLaTonalite, PROGRESSIONS, progressionDansCle, ecartEntreTonalites, VALEURS, combienDansUneMesure4Temps,
  compterMesure, compterSubdivision, SUBDIVISIONS, RYTHMES_BATTERIE, BATTERIE, CORDES_BASSE_MIDI, NOMS_CORDES_BASSE, noteDuManche, positionsDeNote, FRETTES,
} from '../src/theorie.js';
import { GAMMES, CLES, cleDepuisId, gammeDe } from '../src/accords.js';
import { MESURES } from '../src/rythme.js';

const cle = (t, m) => cleDepuisId(`${t}:${m}`);

describe('Notes, piano, intervalles', () => {
  it('le Do du milieu est le Do4 (midi 60), le La0 est la première touche, le Do8 la dernière', () => {
    expect(nomAvecOctave(PIANO.doCentral)).toBe('Do4');
    expect(nomAvecOctave(PIANO.premiere)).toBe('La0');
    expect(nomAvecOctave(PIANO.derniere)).toBe('Do8');
    expect(nomAvecOctave(69)).toBe('La4');
  });
  it('le piano a 88 touches, dont 36 noires', () => {
    let n = 0, noires = 0;
    for (let m = PIANO.premiere; m <= PIANO.derniere; m++) { n++; if (estNoire(m)) noires++; }
    expect(n).toBe(88);
    expect(noires).toBe(36);
  });
  it('les noires sont Do♯ Mi♭ Fa♯ La♭ Si♭', () => {
    expect([61, 63, 66, 68, 70].every(estNoire)).toBe(true);
    expect([60, 62, 64, 65, 67, 69, 71].some(estNoire)).toBe(false);
  });
  it('13 intervalles, de l\'unisson à l\'octave, rangés dans l\'ordre', () => {
    expect(INTERVALLES).toHaveLength(13);
    INTERVALLES.forEach((x, k) => expect(x.demi).toBe(k));
    expect(intervalleDe(7).nom).toBe('Quinte juste');
    expect(intervalleDe(4).nom).toBe('Tierce majeure');
    expect(intervalleDe(3).nom).toBe('Tierce mineure');
    expect(intervalleDe(99).demi).toBe(12);
  });
});

describe('Gammes', () => {
  it('toutes les gammes proposées existent et ont une explication', () => {
    for (const g of GAMMES_PROPOSEES) {
      expect(GAMMES[g], g).toBeTruthy();
      expect(SENS_GAMMES[g].length, g).toBeGreaterThan(20);
    }
  });
  it('les écarts font toujours 12 demi-tons en tout', () => {
    for (const g of GAMMES_PROPOSEES) expect(ecartsDeGamme(g).reduce((a, b) => a + b, 0), g).toBe(12);
  });
  it('majeur = T T ½ T T T ½, mineur naturel = T ½ T T ½ T T', () => {
    expect(formuleGamme('majeur')).toBe('T – T – ½ – T – T – T – ½');
    expect(formuleGamme('mineur')).toBe('T – ½ – T – T – ½ – T – T');
  });
  it('pentatonique majeure : T T T½ T T½, mineure : T½ T T T½ T', () => {
    expect(formuleGamme('pentaMaj')).toBe('T – T – T½ – T – T½');
    expect(formuleGamme('pentaMin')).toBe('T½ – T – T – T½ – T');
  });
  it('les notes des gammes sont bien écrites', () => {
    expect(gammeDe(0, 'pentaMaj').notes).toEqual(['Do', 'Ré', 'Mi', 'Sol', 'La']);
    expect(gammeDe(0, 'pentaMin', { i: [0, 3, 7] }).notes).toEqual(['Do', 'Mi♭', 'Fa', 'Sol', 'Si♭']);
    expect(gammeDe(4, 'phrygien', { i: [0, 3, 7] }).notes).toEqual(['Mi', 'Fa', 'Sol', 'La', 'Si', 'Do', 'Ré']);
    expect(gammeDe(0, 'blues', { i: [0, 3, 7] }).notes).toEqual(['Do', 'Mi♭', 'Fa', 'Sol♭', 'Sol', 'Si♭']);
  });
});

describe('Accords d\'une tonalité', () => {
  it('Do majeur : Do, Ré m, Mi m, Fa, Sol, La m, Si dim', () => {
    expect(accordsDeLaTonalite(cle(0, 'majeur')).map((a) => a.triade.nom)).toEqual(['Do', 'Ré m', 'Mi m', 'Fa', 'Sol', 'La m', 'Si dim']);
  });
  it('Do majeur, avec septièmes : Do maj7, Ré m7, Mi m7, Fa maj7, Sol 7, La m7, Si m7♭5', () => {
    expect(accordsDeLaTonalite(cle(0, 'majeur')).map((a) => a.septieme.nom)).toEqual(['Do maj7', 'Ré m7', 'Mi m7', 'Fa maj7', 'Sol 7', 'La m7', 'Si m7♭5']);
  });
  it('les chiffres romains : majuscule pour majeur, minuscule pour mineur, ° pour diminué', () => {
    expect(accordsDeLaTonalite(cle(0, 'majeur')).map((a) => a.romain)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
    expect(accordsDeLaTonalite(cle(9, 'mineur')).map((a) => a.romain)).toEqual(['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']);
  });
  it('La mineur : La m, Si dim, Do, Ré m, Mi m, Fa, Sol', () => {
    expect(accordsDeLaTonalite(cle(9, 'mineur')).map((a) => a.triade.nom)).toEqual(['La m', 'Si dim', 'Do', 'Ré m', 'Mi m', 'Fa', 'Sol']);
  });
  it('Sol majeur a bien un Fa♯ (Si m, Do, Ré, Mi m, Fa♯ dim)', () => {
    expect(accordsDeLaTonalite(cle(7, 'majeur')).map((a) => a.triade.nom)).toEqual(['Sol', 'La m', 'Si m', 'Do', 'Ré', 'Mi m', 'Fa♯ dim']);
  });
  it('Mi♭ majeur est écrit avec des bémols', () => {
    expect(accordsDeLaTonalite(cle(3, 'majeur')).map((a) => a.triade.nom)).toEqual(['Mi♭', 'Fa m', 'Sol m', 'La♭', 'Si♭', 'Do m', 'Ré dim']);
  });
  it('Fa♯ majeur reste cohérent (La♯ m, Mi♯ dim, pas de Si♭)', () => {
    const noms = accordsDeLaTonalite(cle(6, 'majeur')).map((a) => a.triade.nom);
    expect(noms).toEqual(['Fa♯', 'Sol♯ m', 'La♯ m', 'Si', 'Do♯', 'Ré♯ m', 'Mi♯ dim']);
  });
  it('chaque accord de chaque tonalité a ses notes, ses numéros de notes et un nom', () => {
    for (const c of CLES) {
      const accords = accordsDeLaTonalite(c);
      expect(accords).toHaveLength(7);
      for (const a of accords) {
        expect(a.triade.notes).toHaveLength(3);
        expect(a.septieme.notes).toHaveLength(4);
        expect(a.triade.pcs[0]).toBe(a.septieme.pcs[0]);
        expect(a.triade.nom).toMatch(/^(Do|Ré|Mi|Fa|Sol|La|Si)[♯♭]?/);
      }
    }
  });
  it('les premières notes de chaque accord sont celles de la gamme, dans l\'ordre', () => {
    const c = cle(2, 'majeur');
    const g = gammeDe(2, 'majeur');
    accordsDeLaTonalite(c).forEach((a, k) => expect(a.triade.notes[0]).toBe(g.notes[k]));
  });
});

describe('Progressions et transposition', () => {
  it('toutes les progressions utilisent des degrés de 1 à 7', () => {
    for (const liste of Object.values(PROGRESSIONS)) for (const p of liste) {
      expect(p.degres.every((d) => d >= 1 && d <= 7)).toBe(true);
      expect(p.sens.length).toBeGreaterThan(10);
    }
  });
  it('I – V – vi – IV en Do majeur : Do, Sol, La m, Fa', () => {
    expect(progressionDansCle([1, 5, 6, 4], cle(0, 'majeur')).map((a) => a.nom)).toEqual(['Do', 'Sol', 'La m', 'Fa']);
  });
  it('la même progression en Sol majeur : Sol, Ré, Mi m, Do', () => {
    expect(progressionDansCle([1, 5, 6, 4], cle(7, 'majeur')).map((a) => a.nom)).toEqual(['Sol', 'Ré', 'Mi m', 'Do']);
  });
  it('ii – V – I avec septièmes en Do majeur : Ré m7, Sol 7, Do maj7', () => {
    expect(progressionDansCle([2, 5, 1], cle(0, 'majeur'), true).map((a) => a.nom)).toEqual(['Ré m7', 'Sol 7', 'Do maj7']);
  });
  it('i – VI – III – VII en La mineur : La m, Fa, Do, Sol', () => {
    expect(progressionDansCle([1, 6, 3, 7], cle(9, 'mineur')).map((a) => a.nom)).toEqual(['La m', 'Fa', 'Do', 'Sol']);
  });
  it('transposer : de Do à Sol = +7 ou −5, de Sol à Do = +5 ou −7, même tonalité = 0', () => {
    expect(ecartEntreTonalites(cle(0, 'majeur'), cle(7, 'majeur'))).toEqual({ haut: 7, bas: 5 });
    expect(ecartEntreTonalites(cle(7, 'majeur'), cle(0, 'majeur'))).toEqual({ haut: 5, bas: 7 });
    expect(ecartEntreTonalites(cle(2, 'majeur'), cle(2, 'mineur'))).toEqual({ haut: 0, bas: 0 });
  });
  it('monter de « haut » ou descendre de « bas » arrive à la même tonalité', () => {
    for (const a of CLES) for (const b of CLES) {
      const e = ecartEntreTonalites(a, b);
      expect((a.tonique + e.haut) % 12).toBe(b.tonique);
      expect((((a.tonique - e.bas) % 12) + 12) % 12).toBe(b.tonique);
    }
  });
});

describe('Rythme', () => {
  it('une ronde = 4 temps, une noire = 1, une croche = ½, et on en met 16 doubles-croches en 4/4', () => {
    expect(VALEURS.map((v) => v.temps)).toEqual([4, 2, 1, 0.5, 0.25]);
    expect(combienDansUneMesure4Temps(VALEURS[4])).toBe(16);
    expect(combienDansUneMesure4Temps(VALEURS[2])).toBe(4);
  });
  it('chaque valeur vaut deux fois la suivante', () => {
    for (let k = 0; k < VALEURS.length - 1; k++) expect(VALEURS[k].temps).toBe(VALEURS[k + 1].temps * 2);
  });
  it('compter les mesures : 4/4, 6/8, 7/8, 3/8', () => {
    const m = (id) => MESURES.find((x) => x.id === id);
    expect(compterMesure(m('4/4'))).toEqual(['1', '2', '3', '4']);
    expect(compterMesure(m('6/8'))).toEqual(['1', 'la', 'li', '2', 'la', 'li']);
    expect(compterMesure(m('7/8'))).toEqual(['1', 'la', '2', 'la', '3', 'la', 'li']);
    expect(compterMesure(m('3/8'))).toEqual(['1', 'la', 'li']);
  });
  it('on compte autant de syllabes que de temps dans chaque mesure', () => {
    for (const m of MESURES) expect(compterMesure(m)).toHaveLength(m.temps);
  });
  it('subdivisions : croches « 1 et 2 et », triolets « 1 la li », doubles « 1 e et a »', () => {
    expect(compterSubdivision(2, 2)).toEqual(['1', 'et', '2', 'et']);
    expect(compterSubdivision(2, 3)).toEqual(['1', 'la', 'li', '2', 'la', 'li']);
    expect(compterSubdivision(1, 4)).toEqual(['1', 'e', 'et', 'a']);
    expect(SUBDIVISIONS).toHaveLength(4);
  });
  it('les rythmes de batterie tiennent dans leur mesure et ont le bon coup au bon endroit', () => {
    for (const r of RYTHMES_BATTERIE) {
      for (const [piste, pas] of Object.entries(r.pistes)) {
        expect(pas.every((p) => Number.isInteger(p) && p >= 0 && p < r.pas), `${r.id}/${piste}`).toBe(true);
      }
    }
    const rock = RYTHMES_BATTERIE.find((r) => r.id === 'rock');
    expect(rock.pistes.grosse).toEqual([0, 4]);   // temps 1 et 3 (croches : 2 pas par temps)
    expect(rock.pistes.caisse).toEqual([2, 6]);   // temps 2 et 4
    const disco = RYTHMES_BATTERIE.find((r) => r.id === 'disco');
    expect(disco.pistes.grosse).toEqual([0, 2, 4, 6]);
    const ballade = RYTHMES_BATTERIE.find((r) => r.id === 'ballade');
    expect(ballade.pas).toBe(6);
    expect(ballade.pistes.caisse).toEqual([3]);
  });
  it('la batterie a 8 éléments, tous expliqués', () => {
    expect(BATTERIE).toHaveLength(8);
    for (const b of BATTERIE) { expect(b.sens.length).toBeGreaterThan(20); expect(b.geste.length).toBeGreaterThan(10); }
    expect(new Set(BATTERIE.map((b) => b.id)).size).toBe(8);
  });
});

describe('Basse', () => {
  it('4 cordes : Mi1, La1, Ré2, Sol2', () => {
    expect(CORDES_BASSE_MIDI.map(nomAvecOctave)).toEqual(['Mi1', 'La1', 'Ré2', 'Sol2']);
    expect(NOMS_CORDES_BASSE).toEqual(['Mi', 'La', 'Ré', 'Sol']);
  });
  it('les notes du manche : case 5 de la corde de Mi = La, case 12 = Mi une octave plus haut', () => {
    expect(nomAvecOctave(noteDuManche(0, 5))).toBe('La1');
    expect(nomAvecOctave(noteDuManche(0, 12))).toBe('Mi2');
    expect(nomAvecOctave(noteDuManche(3, 7))).toBe('Ré3');
  });
  it('les cordes à vide sont accordées en quartes (5 demi-tons)', () => {
    for (let k = 0; k < 3; k++) expect(CORDES_BASSE_MIDI[k + 1] - CORDES_BASSE_MIDI[k]).toBe(5);
  });
  it('où est le La ? corde de Mi case 5, La à vide, La case 12, Ré case 7, Sol case 2', () => {
    const la = positionsDeNote(9).map((p) => `${p.corde}:${p.frette}`);
    expect(la.sort()).toEqual(['0:5', '1:0', '1:12', '2:7', '3:2']);
    for (const p of positionsDeNote(9)) expect(noteDuManche(p.corde, p.frette) % 12).toBe(9);
  });
  it('chaque note se trouve au moins deux fois sur les 12 premières cases', () => {
    for (let pc = 0; pc < 12; pc++) expect(positionsDeNote(pc).length).toBeGreaterThanOrEqual(3);
    expect(FRETTES).toBe(12);
  });
});

describe('Accords : explications', () => {
  it('chaque accord proposé existe et a une explication', async () => {
    const { ACCORDS_PROPOSES, SENS_ACCORDS, nomDegreAccord } = await import('../src/theorie.js');
    const { TYPES } = await import('../src/accords.js');
    for (const id of ACCORDS_PROPOSES) {
      const t = TYPES.find((x) => x.id === id);
      expect(t, id).toBeTruthy();
      expect(SENS_ACCORDS[id].length, id).toBeGreaterThan(15);
      for (const x of t.i) expect(nomDegreAccord(x, id), `${id}/${x}`).toBeTruthy();
    }
  });
  it('noms des notes d\'un accord : majeur = tonique, tierce majeure, quinte juste', async () => {
    const { nomDegreAccord } = await import('../src/theorie.js');
    expect([0, 4, 7].map((x) => nomDegreAccord(x, 'maj'))).toEqual(['tonique', 'tierce majeure', 'quinte juste']);
    expect([0, 3, 7].map((x) => nomDegreAccord(x, 'min'))).toEqual(['tonique', 'tierce mineure', 'quinte juste']);
    expect(nomDegreAccord(2, 'sus2')).toBe('seconde');
    expect(nomDegreAccord(5, 'sus4')).toBe('quarte');
    expect(nomDegreAccord(10, '7')).toBe('septième mineure');
  });
});
