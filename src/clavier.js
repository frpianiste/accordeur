// Un clavier de piano dessiné en HTML, dont les touches peuvent s'allumer.
import { estNoire } from './theorie.js';
import { nomDepuisMidi } from './tonalite.js';

const NOMS_BLANCHES = { 0: 'Do', 2: 'Ré', 4: 'Mi', 5: 'Fa', 7: 'Sol', 9: 'La', 11: 'Si' };

// debut et fin : numéros de touches (60 = Do du milieu). Les deux sont comprises.
export function creerClavier(conteneur, { debut = 60, fin = 83, etiquettes = true, auClic = null, description = 'Clavier de piano' } = {}) {
  conteneur.classList.add('piano');
  conteneur.setAttribute('role', 'img');
  conteneur.setAttribute('aria-label', description);
  conteneur.replaceChildren();
  const touches = new Map();
  const blanches = [];
  for (let m = debut; m <= fin; m++) if (!estNoire(m)) blanches.push(m);
  for (const m of blanches) {
    const t = document.createElement('span');
    t.className = 'pk blanche';
    t.dataset.midi = m;
    if (etiquettes) {
      const pc = ((m % 12) + 12) % 12;
      // etiquettes === 'do' : seulement les Do (clavier large, petit écran)
      if (pc === 0) t.textContent = `Do${Math.floor(m / 12) - 1}`;
      else if (etiquettes !== 'do') t.textContent = NOMS_BLANCHES[pc];
    }
    conteneur.appendChild(t);
    touches.set(m, t);
  }
  for (let m = debut; m <= fin; m++) {
    if (!estNoire(m)) continue;
    const avant = blanches.indexOf(m - 1);
    if (avant < 0) continue;
    const t = document.createElement('span');
    t.className = 'pk noire';
    t.dataset.midi = m;
    t.style.left = `${((avant + 1) / blanches.length) * 100}%`;
    t.style.width = `${(0.62 / blanches.length) * 100}%`;
    conteneur.appendChild(t);
    touches.set(m, t);
  }
  if (auClic) {
    conteneur.addEventListener('click', (e) => {
      const t = e.target.closest('.pk');
      if (t) auClic(Number(t.dataset.midi));
    });
  }
  return {
    touches,
    // roleDe(midi) rend 'tonique', 'accord', 'gamme', 'note' ou null
    allumer(roleDe) {
      const noms = [];
      for (const [m, t] of touches) {
        const r = roleDe(m);
        for (const c of ['tonique', 'accord', 'gamme', 'note']) t.classList.toggle('pk-' + c, r === c);
        if (r === 'tonique' || r === 'accord' || r === 'note') noms.push(nomDepuisMidi(m));
      }
      conteneur.setAttribute('aria-label', noms.length ? `${description} : ${[...new Set(noms)].join(', ')} en surbrillance` : description);
    },
  };
}
export const parNotes = (midis, role = 'note') => (m) => (midis.includes(m) ? role : null);
export const parClasses = ({ tonique = null, accord = [], gamme = [] }) => (m) => {
  const pc = ((m % 12) + 12) % 12;
  if (pc === tonique) return 'tonique';
  if (accord.includes(pc)) return 'accord';
  if (gamme.includes(pc)) return 'gamme';
  return null;
};
