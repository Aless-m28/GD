# VELUM — Le plateforme des architectures impossibles

**VELUM** est un jeu de plateforme rythmique original, jouable directement dans le navigateur, écrit en **TypeScript** avec **Vite** et **HTML5 Canvas**. Aucun cube, aucun portail, aucune ressource graphique ou sonore externe : tout est dessiné, animé et composé en temps réel par le jeu.

> **Jouer en ligne :** [https://aless-m28.github.io/GD/](https://aless-m28.github.io/GD/)

---

## 1. Concept et direction artistique

Tu incarnes **Lumen**, un souffle de lumière éveillé dans une architecture impossible. À travers cinq mondes oniriques, chaque saut, chaque élan et chaque voile se pose sur la pulsation de la musique. Les niveaux sont faits main, la musique est composée en direct par le moteur Web Audio, et les décors réagissent au tempo.

La direction artistique est unique et cohérente : **architecture onirique et impossible**. Soleils et lunes géants, escaliers suspendus, arches brisées, horloges de verre, cathédrales d'éclipses, particules lumineuses, halos simulés en mode `lighter`, parallaxe multicouche, traînées, secousses d'écran, transitions par voile et interface intégrée à l'univers (typographies Cormorant Garamond et Outfit, palette aube/violet, cartes en verre dépoli).

Le jeu n'est pas un clone de Geometry Dash : le personnage est Lumen (un esprit ailé lumineux), les mécaniques sont propres au jeu (double souffle, élan, voile de phase, marée haute, souffles temporaires, courants ascendants, fleur de rappel, chronostase) et il n'existe ni cube ni portail.

---

## 2. Contrôles

Les lettres désignent les **touches physiques** (positions d'un clavier QWERTY). Sur un clavier AZERTY : `A`/`D` se trouvent sur les touches marquées Q/D, `W` sur Z, et la Chronostase (`Q` physique) sur la touche A.

| Action | Clavier | Souris | Tactile |
| --- | --- | --- | --- |
| Courir à gauche / à droite | `A` / `D` ou `←` / `→` | — | boutons `◀` `▶` |
| Sauter (maintenir = saut plus haut) | `Espace`, `W`, `↑` | clic gauche sur la scène | bouton `SAUT` |
| Double saut | nouvel appui en l'air | nouvel appui en l'air | nouvel appui en l'air |
| Élan (dash) | `Maj` ou `K` | clic droit sur la scène | bouton `ÉLAN` |
| Voile (changement de phase) | `E`, `S` ou `↓` | — | bouton `VOILE` |
| Chronostase (ralentir le temps, maintenir) | `Q` ou `L` | — | bouton `CHRONO` |
| Jalon d'entraînement | `C` | — | bouton `Jalon` |
| Ralenti d'entraînement | bouton `Ralenti` à l'écran | — | bouton `Ralenti` |
| Pause / reprendre | `Échap` ou `P` | bouton pause du HUD | bouton pause du HUD |
| Recommencer | `R` | bouton `Recommencer` | bouton `Recommencer` |

Les contrôles tactiles s'affichent automatiquement sur téléphone et tablette, ou via le réglage **Tactile : auto / activé / désactivé**.

---

## 3. Mécaniques originales

Elles sont introduites progressivement, une par une, au fil de la campagne :

- **Saut & double souffle** : saut à hauteur variable (maintien) et second saut en l'air, avec temps de coyote et filet de sécurité sur les bords.
- **Élan (dash)** : impulsion horizontale courte qui traverse les ronces et permet d'atteindre les plates-formes éloignées.
- **Voile (phase)** : Lumen bascule entre deux plans du décor. Les obstacles et plates-formes marqués du plan opposé deviennent traversables, et inversement.
- **Souffles** : plateformes temporaires qui s'allument à l'approche puis s'effacent après un temps donné ; il faut les enchaîner au rythme.
- **Marée haute** : la gravité s'inverse dans les zones marquées ; le plafond devient sol.
- **Courants ascendants** : colonnes d'air qui soulèvent Lumen et permettent de franchir de grands vides.
- **Fleur de rappel** : fleur qui, touchée, renvoie Lumen vers le haut ; sert de rebond aérien ou de rattrapage.
- **Chronostase** : ralentit le temps du jeu (sans couper la musique) pour viser un enchaînement ; certaines épreuves la désactivent.
- **Fragments d'aurore** : trois éclats cachés par niveau de campagne, à cueillir en suivant le tracé du bot.

La physique tourne à **120 Hz** en pas fixes déterministes : saut, gravité, dash, collisions AABB avec les ronces, plateformes, vides et zones de fin. La mort relance immédiatement au dernier point sûr (ou au jalon en entraînement).

---

## 4. Mondes et campagne

La campagne compte **21 niveaux faits main**, répartis dans **5 mondes** à l'identité visuelle, sonore et mécanique propre.

| Monde | Nom | Difficulté | Niveaux |
| --- | --- | --- | --- |
| I | L'Atelier des Aubes | Easy | 01–04 |
| II | Le Jardin des Marées | Normal | 05–08 |
| III | La Bibliothèque des Échos | Normal → Hard | 09–12 |
| IV | L'Horloge de Verre | Hard → Expert | 13–16 |
| V | Le Cœur du Zénith | Expert → Master | 17–21 |

Chaque niveau a été construit avec le même constructeur (`LevelBuilder`) : motifs posés sur les temps de la musique, indices contextuels affichés les premières fois, trois fragments d'aurore et une porte de fin.

| # | Niveau | Monde | Difficulté | BPM | Musique | Seuil d'or |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Premier Souffle | L'Atelier des Aubes | Easy | 100 | Éveil | 46,2 s |
| 02 | Marches Célestes | L'Atelier des Aubes | Easy | 108 | Escalier de Nuages | 45,2 s |
| 03 | L'Horloge des Nuages | L'Atelier des Aubes | Easy | 112 | Nuages d'Opaline | 46,9 s |
| 04 | Le Seuil Doré | L'Atelier des Aubes | Easy | 118 | Porte d'Aurore | 47,7 s |
| 05 | Roseaux Lunaires | Le Jardin des Marées | Normal | 116 | Marée Basse | 46,4 s |
| 06 | Le Pont des Lucioles | Le Jardin des Marées | Normal | 122 | Lucioles | 47,3 s |
| 07 | Reflets Perdus | Le Jardin des Marées | Normal | 126 | Miroir d'Eau | 46,8 s |
| 08 | La Danse des Lotus | Le Jardin des Marées | Normal | 130 | Lotus de Verre | 48,2 s |
| 09 | Le Livre des Vents | La Bibliothèque des Échos | Normal | 128 | Pages Volantes | 46,1 s |
| 10 | Marges du Monde | La Bibliothèque des Échos | Hard | 134 | Encre & Or | 46,0 s |
| 11 | Les Voix Enlacées | La Bibliothèque des Échos | Hard | 138 | Chœur d'Encre | 46,5 s |
| 12 | Le Dernier Chapitre | La Bibliothèque des Échos | Hard | 142 | Épilogue | 46,9 s |
| 13 | Mécanique Céleste | L'Horloge de Verre | Hard | 140 | Rouages de Cristal | 48,4 s |
| 14 | Le Balancier | L'Horloge de Verre | Hard | 144 | Balancier d'Argent | 48,0 s |
| 15 | Cristaux de Minuit | L'Horloge de Verre | Expert | 148 | Prisme Nocturne | 48,4 s |
| 16 | La Grande Roue | L'Horloge de Verre | Expert | 152 | Carrousel de Verre | 48,8 s |
| 17 | Les Racines du Ciel | Le Cœur du Zénith | Expert | 150 | Sève d'Or | 51,0 s |
| 18 | Cathédrale d'Éclipses | Le Cœur du Zénith | Expert | 154 | Éclipse I | 50,5 s |
| 19 | Le Chant du Zénith | Le Cœur du Zénith | Master | 158 | Éclipse II | 52,4 s |
| 20 | Bris de Couronne | Le Cœur du Zénith | Master | 164 | Bris de Couronne | 50,6 s |
| 21 | VELUM | Le Cœur du Zénith | Master | 172 | La Dernière Aube | 51,8 s |

Le niveau suivant se déverrouille dès que le précédent est terminé ; chaque niveau reste rejouable pour améliorer temps, score, précision et fragments.

---

## 5. Modes de jeu

- **Campagne** : 21 niveaux, progression par mondes, 3 étoiles par niveau (terminer, cueillir les 3 fragments, terminer sans chute), rang S/A/B/C selon étoiles et précision rythmique.
- **Entraînement (Practice)** : tous les niveaux terminés (ou débloqués) ; pose de **jalons** (`C` ou bouton) pour reprendre à l'endroit choisi, **ralenti** activable, aucun record comptabilisé. On peut passer en entraînement depuis la pause de n'importe quelle course.
- **Mode Endless** : course générée à partir de 18 motifs faits main, à difficulté croissante sur **5 paliers** (Hall des Murmures, Galerie des Souffles, Nef des Marées, Chœur des Aiguilles, Cœur du Zénith), avec 3 vies, Chronostase et fragments. Records de distance et de score.
- **Contre-la-montre (Time Attack)** : les 21 niveaux de campagne, débloqués niveau par niveau une fois ceux-ci terminés. Médailles **or** (temps ≤ seuil), **argent** (≤ seuil × 1,15 + 0,4 s), **bronze** (terminé), records de temps.
- **Défis du Veilleur (Challenge)** : 8 défis à contraintes originales — sans Chronostase, marche forcée (interdiction de reculer), sans indicateurs, fragments requis, sans ancre (pas de jalon), limites de temps :
  - `L'Éveil sans filet` (niveau 01) : sans Chronostase, sans ancre
  - `Marche forcée` (niveau 05) : marche forcée, sans indicateurs
  - `Chasse aux aurores` (niveau 08) : fragments requis, sans Chronostase
  - `Course au zénith` (niveau 10) : sans ancre, limite de temps
  - `Silence du chrono` (niveau 12) : sans Chronostase, sans indicateurs, fragments requis
  - `Le fil du funambule` (niveau 15) : marche forcée, sans ancre, fragments requis
  - `Tempête sans répit` (niveau 18) : fragments requis, sans ancre, limite de temps
  - `Le dernier souffle` (niveau 21) : fragments requis, sans ancre, sans Chronostase
- **Rituel du jour (Daily Challenge)** : un parcours déterministe renouvelé chaque jour à minuit UTC, dérivé de la date (`AAAA-MM-JJ`) : même course pour tout le monde le même jour, contrainte tournante (Sans Chronostase, Marche forcée, Sans indicateurs, Fragments requis), frise des 7 derniers jours et série (streak).

Chaque mode se lance depuis l'écran **Modes** et possède son propre HUD (titre, progression, chrono, fragments, vies, palier, contrat…).

---

## 6. Musique et sons

**24 pistes originales** sont synthétisées en direct par le moteur Web Audio (aucun fichier audio, aucune musique protégée) :

- `Vestibule` — thème du menu (84 BPM)
- 21 pistes de niveau, une par seuil : `Éveil`, `Escalier de Nuages`, `Nuages d'Opaline`, `Porte d'Aurore`, `Marée Basse`, `Lucioles`, `Miroir d'Eau`, `Lotus de Verre`, `Pages Volantes`, `Encre & Or`, `Chœur d'Encre`, `Épilogue`, `Rouages de Cristal`, `Balancier d'Argent`, `Prisme Nocturne`, `Carrousel de Verre`, `Sève d'Or`, `Éclipse I`, `Éclipse II`, `Bris de Couronne`, `La Dernière Aube`
- `La Course sans Fin` — Mode Endless
- `Le Journal du Jour` — Rituel du jour

Chaque piste a son tempo (100 à 172 BPM), ses nappes, basses, arpèges, percussions et cuivres de synthèse. La grille rythmique d'un niveau est calée sur son BPM : la distance entre deux temps vaut `380 × 60 / BPM` pixels, et les motifs sont posés sur cette grille. Les décors, la parallaxe et les halos pulsent sur le tempo. Les effets sonores (saut, double saut, élan, voile, chronostase, fragment, chute, victoire, succès, interface) sont eux aussi synthétisés. Les volumes **Musique** et **Effets** se règlent séparément (0–100 %).

---

## 7. Progression, succès et cosmétiques

- **Score** : base selon la difficulté, bonus fragments, précision rythmique, temps, sans-faute et combo.
- **Étoiles** : 63 au total (3 par niveau de campagne).
- **Fragments d'aurore** : 63 au total, 3 par niveau, cachés hors du trajet direct.
- **Précision rythmique** : pourcentage d'actions (sauts, élans, voiles) posées dans la fenêtre du tempo.
- **Records personnels** : meilleur score, meilleur temps, meilleure précision, meilleur pourcentage, combo max, nombre de réussites et de chutes, par niveau et par mode.
- **Statistiques** : 14 compteurs (temps de jeu, niveaux, étoiles, fragments, combo, score cumulé, Endless, Contre-la-montre, Défis, Rituels, sauts, chutes, chronostase, succès) + progression par monde et par difficulté.
- **30 succès** : premiers pas, chaque monde terminé, 10 et 21 niveaux, sans-faute (1/5/10), fragments (15/30/63), étoiles (15/40/63), combo, métronome, chronos et médailles d'or, défis du Veilleur (3/8), Endless (1 000 m / 2 500 m), rituels (1/5), 50 renaissances, 15 minutes de jeu.
- **26 cosmétiques** : 8 apparences (Lumen, Aurore, Sylve, Encre, Prisme, Zénith, Chroniqueur, Veilleur), 5 traînées (Comète, Soie, Pluie d'Or, Givre, Constellation), 4 particules (Poussière d'Aube, Lucioles, Cristaux, Braises), 5 palettes (Aube, Marée, Glyphe, Verre, Éclipse) et 4 animations de victoire (Éclosion, Constellation, Marée, Apothéose).

Tout se gagne en jouant : aucun achat, aucune monnaie, aucune publicité.

---

## 8. Sauvegarde

- Sauvegarde automatique dans **LocalStorage** (clé `velum.save.v1`), avec repli mémoire si LocalStorage est indisponible.
- Contenu : progression des niveaux, modes, succès, cosmétiques débloqués et équipés, réglages (volumes, indices, tactile, qualité), statistiques, records, rituels du jour.
- **Exporter la sauvegarde** : télécharge un fichier JSON `velum-sauvegarde-AAAA-MM-JJ.json` (`{ app: "velum", version: 1, exportedAt, data }`).
- **Importer** : relit, valide et assainit le fichier ; les déblocages sont réconciliés avec les preuves de progression réelles (un cosmétique non mérité n'est pas conservé).
- **Réinitialiser** : efface tout après confirmation dans une modale.

---

## 9. Installation et développement

Prérequis : **Node.js 20.19+ ou 22+** et npm.

```bash
npm install          # installe les dépendances depuis package-lock.json
npm run dev          # serveur de développement Vite (http://localhost:5173, réseau local activé)
npm run build        # vérification TypeScript + build de production dans dist/
npm run preview      # sert dist/ localement (http://localhost:4173)
npm test             # suite Vitest (bot, physique, modes, sauvegarde, contenu)
npm run test:e2e     # vérification navigateur Playwright (nécessite un serveur sur BASE_URL)
```

Pour la vérification de bout en bout :

```bash
npx playwright install chromium
npm run build && npm run preview &          # ou : npm run dev
BASE_URL=http://127.0.0.1:4173 npm run test:e2e
```

Le script `scripts/e2e.mjs` teste Chromium sur trois formats : **bureau 1440×900**, **tablette 820×1180 tactile** et **mobile 390×844 tactile** (accueil, jeu, pause, campagne, modes, entraînement, personnalisation, succès, statistiques, réglages, export/import, rechargement, reset). Il accepte `PW_CHANNEL=chromium-headless-shell` ou `PW_EXECUTABLE=/chemin/chrome` pour un Chromium allégé. Les captures sont écrites dans `artifacts/` (ignoré par Git).

---

## 10. Tests et vérifications

- **Bot de parcours** (`src/game/bot.ts`) : il joue avec la vraie physique, aux mêmes pas de temps que le jeu, en suivant les indications de tempo de chaque niveau. Utilisé par les tests, il termine **les 21 niveaux de campagne** en cueillant **les 3 fragments**, avec **0 chute** et sous le seuil d'or, ainsi que les 8 défis, 9 graines Endless et 6 dates de Rituel du jour.
- **Vitest** — 5 fichiers, **64 tests** :
  - `tests/campaign.test.ts` : bot sur les 21 niveaux (3 fragments, 0 chute, sous le seuil), cohérence des métadonnées ;
  - `tests/modes.test.ts` : 8 défis, 9 graines Endless (3 fragments, montée en difficulté), 6 dates de Rituel du jour (déterminisme, contrainte) ;
  - `tests/sim.test.ts` : gravité et sauts, collisions ronces/plate-formes/vides, dash, voile, marée haute, souffles temporaires, courants, fleur de rappel, chronostase, jalons, calcul des étoiles et du rang ;
  - `tests/save.test.ts` : normalisation, export/import, assainissement, réconciliation des déblocages, statistiques, cosmétiques, reset ;
  - `tests/content.test.ts` : 24 pistes, 5 mondes, 21 niveaux, 30 succès, 26 cosmétiques, 8 défis.
- **Playwright** (`scripts/e2e.mjs`) : **53 vérifications** sur bureau, tablette et mobile (clavier + pointeur tactile, absence de débordement horizontal, sauvegarde, import/export, modale de reset, aucune erreur console).
- **Intégration continue** : le workflow GitHub Actions rejoue `npm test`, `npm run build` avant chaque déploiement.

---

## 11. Architecture

```text
.
├── index.html                  # page hôte : canvas #stage, calque #ui, rideau, favicon
├── public/favicon.svg          # icône VELUM
├── src/
│   ├── main.ts                 # point d'entrée, polices Fontsource, styles, boot
│   ├── styles.css              # thème complet, responsive bureau/tablette/mobile
│   ├── audio/
│   │   ├── AudioEngine.ts      # moteur Web Audio : musique, SFX, volumes, pause, ducking
│   │   └── tracks.ts           # 24 pistes originales : motifs, gammes, séquences
│   ├── game/
│   │   ├── types.ts            # types partagés, difficultés, mécaniques, état de course
│   │   ├── worlds.ts           # 5 thèmes de monde : palettes, décors, lumières
│   │   ├── builder.ts          # LevelBuilder : motifs posés sur la grille rythmique
│   │   ├── levels.ts           # 21 niveaux de campagne faits main
│   │   ├── modes.ts            # Endless (18 motifs génératifs), Rituel du jour, 8 défis
│   │   ├── sim.ts              # physique 120 Hz, collisions, règles, score, étoiles
│   │   ├── bot.ts              # bot déterministe qui parcourt les niveaux
│   │   ├── input.ts            # clavier, souris, tactile multipoint
│   │   ├── renderer.ts         # rendu Canvas : monde, Lumen, particules, HUD d'ambiance
│   │   ├── progression.ts      # succès, cosmétiques, réconciliation des déblocages
│   │   └── save.ts             # LocalStorage, normalisation, export/import, records
│   ├── ui/
│   │   ├── app.ts              # contrôleur : écrans, HUD, pause, résultats, modales, audio
│   │   ├── icons.ts            # icônes SVG originales intégrées
│   │   └── victory.ts          # 4 animations de victoire procédurales sur canvas
├── tests/                      # suite Vitest
├── scripts/e2e.mjs             # vérification navigateur Playwright
├── .github/workflows/deploy.yml# build, tests et déploiement GitHub Pages
└── vite.config.ts              # base: './' pour des chemins relatifs, Vitest
```

Le jeu sépare clairement : **données** (niveaux, mondes, pistes, succès, cosmétiques), **simulation** (déterministe, testable sans navigateur), **rendu** (Canvas, sans logique de jeu), **audio** (Web Audio), **entrées** et **interface** (DOM + icônes SVG). Aucune image bitmap : Lumen, les décors, les particules, les halos et les animations de victoire sont dessinés par code.

---

## 12. Déploiement GitHub Pages

Le build utilise `base: './'` : tous les chemins d'assets sont relatifs, le jeu fonctionne donc sous `https://<compte>.github.io/GD/` comme sur n'importe quel sous-dossier statique.

Le workflow `.github/workflows/deploy.yml` se déclenche à chaque push sur `main` (et manuellement) :

1. `npm ci`
2. `npm test`
3. `npm run build`
4. téléversement de `dist/` comme artefact Pages
5. déploiement par `actions/deploy-pages`

Dans le dépôt : **Settings → Pages → Build and deployment → Source : GitHub Actions**. Le site est ensuite publié à l'adresse [https://aless-m28.github.io/GD/](https://aless-m28.github.io/GD/).

---

## 13. Crédits et licence

- **Conception, direction artistique, code, niveaux, musiques et effets sonores** : projet original réalisé pour Alessio.
- **Polices** : [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) et [Outfit](https://fonts.google.com/specimen/Outfit), distribuées via `@fontsource` sous licence SIL Open Font License 1.1.
- **Icônes** : SVG dessinées à la main, intégrées dans `src/ui/icons.ts`.
- **Graphismes** : 100 % procéduraux (Canvas 2D), aucun visuel externe, aucun modèle 3D.
- **Audio** : 100 % synthèse Web Audio, aucun fichier ni échantillon externe.
- **Licence** : MIT (voir [LICENSE](LICENSE)).

Bon voyage à travers les architectures impossibles.
