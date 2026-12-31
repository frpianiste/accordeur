// Vérifie que le HTML, le JavaScript et les fichiers de l'app restent d'accord entre eux.
// C'est le genre de test qui aurait repéré un identifiant renommé par erreur pendant la refonte du design.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

const lire = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf-8');
const html = lire('index.html');
const idsHtml = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const js = ['src/main.js', 'src/percussion.js', 'src/metronome.js', 'src/theorie-ui.js'].map(lire).join('\n');

describe('Page HTML', () => {
  it('est en français, avec un titre, une description et un titre principal', () => {
    expect(html).toMatch(/<html lang="fr">/);
    expect(html).toMatch(/<title>[^<]{5,}<\/title>/);
    expect(html).toMatch(/<meta name="description" content="[^"]{30,}"/);
    expect((html.match(/<h1[ >]/g) || []).length).toBe(1);
  });

  it('n\'a pas deux fois le même identifiant', () => {
    const tous = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(tous.filter((x, i) => tous.indexOf(x) !== i)).toEqual([]);
  });

  it('a un onglet et un panneau pour chaque outil', () => {
    for (const o of ['metro', 'accord', 'accords', 'voix', 'percu', 'theorie']) {
      expect(idsHtml.has('onglet-' + o)).toBe(true);
      expect(idsHtml.has('vue-' + o)).toBe(true);
    }
  });

  it('a les pages Confidentialité, Contact et À propos', () => {
    for (const p of ['confidentialite', 'contact', 'apropos']) {
      expect(idsHtml.has('info-' + p)).toBe(true);
      expect(html).toContain(`data-info="${p}"`);
    }
  });

  it('chaque aria-controls pointe vers un élément qui existe', () => {
    for (const m of html.matchAll(/aria-controls="([^"]+)"/g)) expect(idsHtml.has(m[1])).toBe(true);
  });
});

describe('Le JavaScript trouve tous ses éléments', () => {
  it('chaque $(\'identifiant\') existe dans le HTML', () => {
    const cherches = [...js.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]);
    expect(cherches.length).toBeGreaterThan(40);
    expect(cherches.filter((id) => !idsHtml.has(id))).toEqual([]);
  });

  it('les sous-onglets de la Voix, des fûts et des peaux existent', () => {
    for (const id of ['mode-cercle', 'mode-tonal', 'mode-enreg', 'vue-cercle-int', 'vue-tonal-int', 'vue-enreg-int',
      'fut-claire', 'fut-aigu', 'fut-medium', 'fut-basse', 'peau-frappe', 'peau-resonance']) {
      expect(idsHtml.has(id)).toBe(true);
    }
  });
});

describe('Application installable et hors ligne', () => {
  const manifeste = JSON.parse(lire('public/manifest.webmanifest'));

  it('le manifeste est complet', () => {
    expect(manifeste.name).toBeTruthy();
    expect(manifeste.lang).toBe('fr');
    expect(manifeste.display).toBe('standalone');
    expect(manifeste.start_url).toBe('./');
  });

  it('les icônes annoncées existent', () => {
    expect(manifeste.icons.length).toBeGreaterThanOrEqual(2);
    for (const i of manifeste.icons) expect(existsSync(new URL('../public/' + i.src, import.meta.url))).toBe(true);
  });

  it('les fichiers cités dans le HTML existent', () => {
    for (const f of ['manifest.webmanifest', 'apple-touch-icon.png', 'favicon.png', 'icon-192.png']) {
      expect(existsSync(new URL('../public/' + f, import.meta.url))).toBe(true);
    }
  });

  it('le service worker a un numéro de version et le site l\'enregistre', () => {
    expect(lire('public/sw.js')).toMatch(/const VERSION = 'accordeur-v\d+'/);
    expect(lire('src/main.js')).toContain("register('./sw.js')");
  });
});

describe('Sécurité de base', () => {
  it('.env est exclu de Git', () => expect(lire('.gitignore')).toMatch(/^\.env$/m));
  it('aucune clé secrète évidente dans le code', () => {
    const code = ['src/main.js', 'src/analyse.js', 'src/enregistreur.js', 'index.html'].map(lire).join('\n');
    expect(code).not.toMatch(/(api[_-]?key|secret|password|token)\s*[:=]\s*['"][^'"]{8,}/i);
  });
});
