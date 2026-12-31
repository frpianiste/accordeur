# Accordeur — app musique (métronome, accordeur guitare, voix, percussions)

## Projet
Petite app web en français, pensée pour l'iPhone (Safari) et l'ordinateur.
Fonctions : métronome, accordeur guitare, Voix (note en direct + tonalité), Percussions (caisse claire, 3 toms, 2 peaux chacun).
Pas de compte, pas de paiement, pas d'IA pour l'instant. Budget : 0 €.

## Stack choisie (validée)
- HTML, CSS, JavaScript simples + Vite (pas de framework)
- Web Audio (micro et métronome, intégré au navigateur)
- Pitchy (détection de hauteur de note)
- Hébergement : GitHub Pages (dépôt public, déploiement automatique à chaque push sur `main`)

## Règles
- Ne change pas de techno sans me demander.
- Explique-moi en une phrase ce que tu viens de faire.
- Parle simplement, sans jargon.

## Sécurité
- Aucune clé secrète dans le code. Si un jour il en faut : fichier `.env` exclu de Git (déjà dans `.gitignore`).
- Le dépôt est public : rien de privé dedans.
- Sauvegarde : le code est sur GitHub. Un commit après chaque étape qui marche, pour pouvoir revenir en arrière.

## Étapes
1. Site vide en ligne sur GitHub Pages
2. Métronome (mesures 2/4, 3/4, 4/4, 6/8)
3. Accordeur guitare (note + trop haut / trop bas)
4. Détection de tonalité (estimation sur ~10 secondes)
5. Onglet Voix (cadran −12/+12 + tonalité) — fait
6. Onglet Percussions (4 fûts, 2 peaux, seuils adaptatifs) — fait
7. Version installable + hors ligne (manifest, service worker, icônes) — fait
8. Pages Confidentialité / Contact / À propos, accessibilité, licence — fait
9. Voix > Enregistrer : 1 min max, tonalité + BPM, audio gardé seulement si on le télécharge (rien n'est stocké) — fait
10. Refonte du design : couleur de scène par outil, barre d'onglets en bas sur téléphone / menu latéral sur PC, « Comment ça marche » par outil — fait
11. Tests automatiques (Vitest) : calculs, analyse audio, cohérence HTML/JS ; lancés avant chaque mise en ligne — fait
12. Métronome : 11 mesures (2/4 à 12/8, accents par groupes), tap tempo, flash visuel, subdivisions (×2, ×3, ×4), accent au choix par temps — fait
13. Accordeurs par instrument : Guitare, Basse (4 cordes, notes repliées sur l'octave), Chromatique (piano, clavier, voix : note + octave + écart en cents) — fait
14. Onglet Accords : reconnaît l'accord joué (27 types × 12 racines) et donne sa gamme + clavier qui s'allume — fait
15. Voix > Note en direct : le 00 est toujours le Do du milieu (+01 = Do♯, −01 = Si…, ±12 = Do une octave plus haut/bas), écart écrit sur 2 chiffres — fait
16. Transposition : la tonalité trouvée (10 s ou enregistrement) affiche de combien de demi-tons la décaler depuis Do (ex. Sol = +07 ou −05) — fait
17. Accords : tonalité choisie par l'utilisateur (24 tonalités, gardée sur l'appareil) : favorise les accords de la tonalité, donne le degré (I, IV, V…), la gamme de la tonalité et la transposition depuis Do — fait
18. Onglet Théorie : 4 thèmes (Notes, Accords, Rythme, Instruments), fiches à lire + exemples qui s'allument et qui sonnent (clavier, manche de basse, batterie dessinés) — fait
19. Théorie, suite : repères « À lire d'abord », lexique, cycle des quintes + armures, renversements, gammes et lignes de basse sur le manche, roulements et fills de batterie, mini-morceau piano + basse + batterie, liens « Voir les fiches Théorie » depuis les autres onglets — fait
20. Théorie : une seule fiche ouverte à la fois dans chaque thème (titres cliquables) — fait
Plus tard : autres instruments (basse, ukulélé, violon), analyse plus poussée (notes les plus jouées, style de jeu), comptes, IA.

## Notes techniques
- iPhone : le micro et le son ne démarrent qu'après un appui sur un bouton, et le site doit être en https.
- Métronome : utiliser l'horloge de Web Audio pour le rythme, jamais un simple `setInterval` seul.
- Percussions : détection par coups (volume), avec calibrage du bruit ambiant au démarrage (0,5 s, ne pas taper). Seuils jamais fixes.
- Hors ligne : `public/sw.js`. Après un changement important, augmenter `VERSION` dans ce fichier pour forcer la mise à jour chez les utilisateurs.
- Enregistrement : `src/enregistreur.js` (micro → mémoire), `src/analyse.js` (FFT, tonalité, BPM, export WAV). L'audio n'est jamais stocké ni envoyé ; il est supprimé en quittant l'écran. Le BPM est « pas de pulsation claire » si la confiance < 0,25.
- Design : `body[data-outil]` donne la couleur de scène (variable `--scene`). Téléphone : barre d'onglets fixe en bas ; PC (≥ 60rem) : menu à gauche et 2 colonnes (instrument + mode d'emploi). Polices installées avec l'app (`@fontsource-variable/bricolage-grotesque` et `figtree`), pas de CDN : tout marche hors ligne. Les identifiants (`id`) du HTML sont utilisés par `main.js` : ne pas les renommer à la légère.
- Tests : `npm test` (dossier `tests/`). Toute nouvelle fonction de calcul (notes, tonalité, BPM…) doit avoir son test. Les calculs vivent dans des fonctions simples (`tonalite.js`, `analyse.js`, `accordeur.js`), pas dans les écrans, pour pouvoir être testés sans micro. Un test qui échoue bloque la mise en ligne : ne jamais le supprimer pour « faire passer », corriger le code.
- Métronome : les règles (mesures, accents par défaut, tap tempo, flash) sont dans `src/rythme.js`, le son dans `src/metronome.js`. Dans les mesures en /8, un clic = une croche. Le flash ne marque que le premier temps au-dessus de 180 BPM (limite de flashs par seconde) et se désactive si l'appareil demande moins d'animations. Ajouter une mesure : la mettre dans `MESURES` ET dans la liste `<select id="mesure">` (un test vérifie que les deux sont identiques).

- Accordeurs : `INSTRUMENTS` dans `src/accordeur.js` (cordes, plage de Hz, taille FFT, seuil de clarté). Ajouter un instrument = une entrée là + un bouton `instr-…` dans le HTML. Le calcul est dans `resultatDepuisFrequence` (testé). Basse : un micro de téléphone confond les graves avec leur octave, donc l'écart est replié sur l'octave.
- Accords : tout le calcul est dans `src/accords.js` (`TYPES`, `GAMMES`, `reconnaitre`, `chromaAccord`), testé sans micro avec des sons fabriqués (`tests/accords.test.js`, avec harmoniques et bruit). On compare les 12 notes entendues au son *réel* de chaque accord (harmoniques comprises : une note de Do fait aussi sonner un peu Sol et Mi), et la note la plus grave départage les accords jumeaux (Do 6 / La m7). Ajouter un type d'accord = une ligne dans `TYPES` (sa gamme doit exister dans `GAMMES`, un test le vérifie). L'analyseur est réglé de -100 à -20 dB pour ne pas saturer. Les noms de notes suivent l'orthographe musicale (La majeur : Do♯, pas Ré♭). Pas encore testé avec de vrais instruments : à vérifier à l'oreille.
- Tonalité choisie (Accords) : `CLES`, `ajustementCle`, `degreDansCle` dans `src/accords.js`. La tonalité ne fait que pencher la balance (+0,05 si toutes les notes de l'accord sont dans la tonalité, −0,03 par note étrangère, petit bonus selon le degré) : elle ne décide jamais s'il y a un accord ou non, et n'interdit aucun accord. La note grave d'un accord = le pic le plus BAS qui compte (≥ 40 % du plus fort pic grave), pas le plus fort. Choix mémorisé dans `localStorage` (`accordeur-tonalite`), toujours dans un try/catch.
- Théorie : calculs dans `src/theorie.js` (testés dans `tests/theorie.test.js`), écran dans `src/theorie-ui.js`, clavier dessiné dans `src/clavier.js`, sons fabriqués par le navigateur dans `src/son.js` (aucun fichier audio, marche hors ligne ; un seul son/boucle à la fois via `toutCouper`). Les textes des fiches sont dans `index.html` (`vue-theorie`), identifiants préfixés `th-`. Ajouter une fiche = du HTML + une fonction `init…` dans `theorie-ui.js`.
- Théorie (suite) : nouveaux calculs dans `src/theorie.js` (`armure`, `CYCLE_QUINTES`, `renversements`, `positionsDeGamme`, `ligneDeBasse`, `RUDIMENTS`, `FILLS`, `mesuresMorceau`, `empilerNotes`), tous testés. Le tempo des démonstrations est partagé : tous les curseurs `.th-tempo` se suivent. Les liens `data-theorie="bases|accords|rythme|instruments"` ouvrent le bon thème depuis un autre onglet.
- Théorie, fiches repliables : `initFiches()` dans `theorie-ui.js` transforme chaque `article.fiche` au démarrage (le `h3` devient un bouton `.fiche-titre`, le reste va dans `.fiche-corps`). Ouvrir une fiche referme les autres du thème et coupe le son. Le HTML des fiches reste écrit « à plat » : ne pas y mettre de bouton à la place du `h3`.
