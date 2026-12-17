# Accordeur

Petite application web gratuite, en français : **métronome**, **accordeurs** (guitare, basse, chromatique), **accords** (reconnaît l'accord joué et sa gamme), **voix** (note en direct + tonalité d'un morceau) et **percussions**, avec un enregistrement d'1 minute (tonalité + tempo) (caisse claire, toms, avec 2 peaux).

Site : https://frpianiste.github.io/accordeur/

## Installer sur iPhone
Ouvrir le site dans **Safari** → bouton Partager → **Sur l'écran d'accueil**. L'app s'ouvre ensuite comme une vraie app, même sans réseau (le micro marche hors ligne ; seul le premier chargement demande internet).

## Pour développer
```
npm install
npm run dev      # test en local
npm run build    # fabrique le site dans dist/
npm test         # lance les tests automatiques (une seconde)
```
Chaque push sur `main` lance d'abord les tests, puis redéploie le site (GitHub Actions → GitHub Pages). Si un test échoue, rien n'est publié.

## Organisation du code
- `index.html` : la structure des 4 onglets
- `src/main.js` : branche les boutons et l'affichage
- `src/metronome.js`, `accordeur.js`, `accords.js`, `voix.js`, `tonalite.js`, `percussion.js` : une fonction chacun
- `tests/` : les tests automatiques (calculs de notes, tonalité, BPM, WAV, et cohérence HTML/JS)
- `public/` : icônes, `manifest.webmanifest` (identité de l'app) et `sw.js` (mode hors ligne)

## Technique
HTML/CSS/JS + Vite, Web Audio API, bibliothèque Pitchy (détection de hauteur). Pas de compte, pas de serveur, pas de données envoyées : le son reste dans le téléphone.
