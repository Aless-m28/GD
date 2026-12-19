# VELUM — Le plateforme des architectures impossibles

**Version 1.1.0 « Plus vivant, plus profond »**

**VELUM** est un jeu de plateforme rythmique original, jouable directement dans le navigateur, écrit en **TypeScript** avec **Vite** et **HTML5 Canvas**. Aucun cube, aucun portail, aucune ressource graphique ou sonore externe : tout est dessiné, animé et composé en temps réel par le jeu.

> **Jouer en ligne :** [https://aless-m28.github.io/GD/](https://aless-m28.github.io/GD/)

---

## 1. Concept et direction artistique

Tu incarnes **Lumen**, un souffle de lumière éveillé dans une architecture impossible. À travers six mondes oniriques — jusqu'au Théâtre des Heures et ses trois Gardiens —, chaque saut, chaque élan et chaque voile se pose sur la pulsation de la musique. Les niveaux sont faits main, la musique est composée en direct par le moteur Web Audio, et les décors réagissent au tempo.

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
| Rature (réécrire le dernier saut) | `X` | — | bouton `RATURE` |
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
- **Rature** *(nouveau, monde VI)* : réécrit le dernier saut. Dans les 2,4 s qui suivent un décollage, `X` (ou le bouton tactile) ramène Lumen au point de décollage, restaure son saut, son double saut et son élan, et efface le mur d'encre le plus proche devant lui. Les murs d'encre barrent la route tant qu'ils ne sont pas raturés.
- **Écho** *(nouveau, monde VI)* : un fantôme de Lumen rejoue sa trajectoire avec 1,05 s de retard (126 ticks), enregistrée dans un tampon circulaire sans allocation. Les diapasons plantés au sol se règlent quand le centre de l'écho les touche, ce qui ouvre définitivement le rideau d'écho correspondant. Ton retard devient un outil : passe le diapason, puis laisse ton écho ouvrir le rideau.
- **Fragments d'aurore** : trois éclats cachés par niveau de campagne, à cueillir en suivant le tracé du bot.

La physique tourne à **120 Hz** en pas fixes déterministes : saut, gravité, dash, collisions AABB avec les ronces, plateformes, vides et zones de fin. La mort relance immédiatement au dernier point sûr (ou au jalon en entraînement).

---

## 4. Mondes et campagne

La campagne compte **27 niveaux faits main**, répartis dans **6 mondes** à l'identité visuelle, sonore et mécanique propre. Le monde VI, **Le Théâtre des Heures**, introduit progressivement la Rature (niveau 22) puis l'Écho (niveau 23) et se termine par deux niveaux Master à la séquence de fin exigeante et juste (26 et 27).

| Monde | Nom | Difficulté | Niveaux |
| --- | --- | --- | --- |
| I | L'Atelier des Aubes | Easy | 01–04 |
| II | Le Jardin des Marées | Normal | 05–08 |
| III | La Bibliothèque des Échos | Normal → Hard | 09–12 |
| IV | L'Horloge de Verre | Hard → Expert | 13–16 |
| V | Le Cœur du Zénith | Expert → Master | 17–21 |
| VI | Le Théâtre des Heures | Normal → Master | 22–27 |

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
| 22 | Le Rideau se Lève | Le Théâtre des Heures | Normal | 132 | Le Rideau se Lève | 44,8 s |
| 23 | Les Diapasons | Le Théâtre des Heures | Normal | 138 | Les Diapasons | 50,0 s |
| 24 | La Scène Avance | Le Théâtre des Heures | Hard | 146 | La Scène Avance | 53,1 s |
| 25 | Coulisses | Le Théâtre des Heures | Hard | 152 | Coulisses | 49,2 s |
| 26 | La Grande Répétition | Le Théâtre des Heures | Master | 160 | La Grande Répétition | 50,6 s |
| 27 | L'Heure de Vérité | Le Théâtre des Heures | Master | 166 | L'Heure de Vérité | 53,2 s |

Le niveau suivant se déverrouille dès que le précédent est terminé ; chaque niveau reste rejouable pour améliorer temps, score, précision et fragments.

### Les trois Gardiens des Heures (niveaux de boss musicaux)

Trois niveaux de boss s'ouvrent depuis l'onglet **Gardiens des Heures** (et depuis la carte du monde VI) : le Gardien I se déverrouille en terminant « La Scène Avance » (24), les suivants en vaincant le précédent. Chaque boss est une entité qui attaque **en rythme** : colonnes de lumière (`strike`) et notes noires basses (`note`) télégraphiées une mesure (4 temps) à l'avance, avec une fenêtre active de 0,9 temps. Les mesures 4/4 changent de phrase à chaque phase ; **trois phases / trois paliers de santé** à briser en atteignant le cœur de la scène. Une chute relance **au début de la phase en cours**, pas du combat. Chaque Gardien possède sa piste dédiée, synchronisée sur son tempo, avec montées et fill de transition.

| Gardien | Niveau | Difficulté | BPM | Piste dédiée | Phases |
| --- | --- | --- | --- | --- | --- |
| I | Le Métronome | Expert | 150 | Le Métronome | I. Andante · II. Allegro · III. Presto |
| II | La Cantatrice des Cendres | Expert | 142 | La Cantatrice des Cendres | I. Le Chant des Cendres · II. L'Air Brûlant · III. Le Grand Trille |
| III | L'Horloger Noir | Master | 160 | L'Horloger Noir | I. Les Aiguilles · II. Le Contretemps · III. La Dernière Seconde |

---

## 5. Modes de jeu

- **Campagne** : 27 niveaux, progression par mondes, 3 étoiles par niveau (terminer, cueillir les 3 fragments, terminer sans chute), rang S/A/B/C selon étoiles et précision rythmique.
- **Entraînement (Practice)** : tous les niveaux terminés (ou débloqués) ; pose de **jalons** (`C` ou bouton) pour reprendre à l'endroit choisi, **ralenti** activable, aucun record comptabilisé. On peut passer en entraînement depuis la pause de n'importe quelle course.
- **Mode Endless** : course générée à partir de 18 motifs faits main, à difficulté croissante sur **5 paliers** (Hall des Murmures, Galerie des Souffles, Nef des Marées, Chœur des Aiguilles, Cœur du Zénith), avec 3 vies, Chronostase et fragments. Records de distance et de score.
- **Contre-la-montre (Time Attack)** : les 27 niveaux de campagne, débloqués niveau par niveau une fois ceux-ci terminés. Médailles **or** (temps ≤ seuil), **argent** (≤ seuil × 1,15 + 0,4 s), **bronze** (terminé), records de temps.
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
- **Mode Miroir** *(nouveau)* : les 27 niveaux de campagne rejouables **inversés** — décor et obstacles réfléchis, cues ré-ancrés, forteresses et diapasons ré-accordés, rideaux d'écho re-temporisés, même musique et mêmes règles. Records, étoiles et fragments propres au miroir, et **3 succès** dédiés.
- **Mode Chrono** *(nouveau)* : meilleur temps par niveau **et par monde** (somme des meilleurs temps), avec les mêmes médailles d'or / argent / bronze. Un monde est **bouclé** quand tous ses niveaux ont leur médaille d'or ; boucler les 5 premiers mondes décerne le **Sceau des Cinq Mondes** (le monde VI est un bonus hors sceau).
- **Gardiens des Heures** *(nouveau)* : les 3 niveaux de boss musicaux décrits plus haut.

Chaque mode se lance depuis l'écran **Modes** et possède son propre HUD (titre, progression, chrono, fragments, vies, palier, contrat…).

---

## 6. Musique et sons

**33 pistes originales** sont synthétisées en direct par le moteur Web Audio (aucun fichier audio, aucune musique protégée) :

- `Vestibule` — thème du menu (84 BPM)
- 27 pistes de niveau, une par seuil : `Éveil`, `Escalier de Nuages`, `Nuages d'Opaline`, `Porte d'Aurore`, `Marée Basse`, `Lucioles`, `Miroir d'Eau`, `Lotus de Verre`, `Pages Volantes`, `Encre & Or`, `Chœur d'Encre`, `Épilogue`, `Rouages de Cristal`, `Balancier d'Argent`, `Prisme Nocturne`, `Carrousel de Verre`, `Sève d'Or`, `Éclipse I`, `Éclipse II`, `Bris de Couronne`, `La Dernière Aube`, `Le Rideau se Lève`, `Les Diapasons`, `La Scène Avance`, `Coulisses`, `La Grande Répétition`, `L'Heure de Vérité`
- 3 pistes de boss dédiées : `Le Métronome`, `La Cantatrice des Cendres`, `L'Horloger Noir` (percussions `boss` : phrase de 8 mesures, montée aux mesures 4–6, sommet 6–7, fill de transition)
- `La Course sans Fin` — Mode Endless
- `Le Journal du Jour` — Rituel du jour

Chaque piste a son tempo (100 à 172 BPM), ses nappes, basses, arpèges, percussions et cuivres de synthèse. La grille rythmique d'un niveau est calée sur son BPM : la distance entre deux temps vaut `380 × 60 / BPM` pixels, et les motifs sont posés sur cette grille. Les décors, la parallaxe et les halos pulsent sur le tempo. Les effets sonores (saut, double saut, élan, voile, chronostase, fragment, chute, victoire, succès, interface) sont eux aussi synthétisés. Les volumes **Musique** et **Effets** se règlent séparément (0–100 %).

---

## 6 bis. Récit

Une campagne narrative courte entièrement en français, intégrée au menu (tuile **Récit**, entrée dédiée dans la navigation) et aux transitions : **10 fragments** de texte (Prologue « Le Seuil », 8 chapitres entre les mondes et l'Épilogue « Quand le Rideau Tombe ») se débloquent en avançant dans la campagne et en vaincant les Gardiens. Un fragment débloqué s'ouvre automatiquement à la fin de la course suivante (ou depuis l'écran Récit) et est marqué lu. Deux personnages secondaires accompagnent Lumen : **Plume**, la grue de papier qui souffle sur les seuils, et **le Régisseur des Heures**, maître de scène du Théâtre. La lecture est enregistrée dans la sauvegarde.

---

## 7. Progression, succès et cosmétiques

- **Score** : base selon la difficulté, bonus fragments, précision rythmique, temps, sans-faute et combo.
- **Étoiles** : 81 au total (3 par niveau de campagne, 27 niveaux). En Miroir, mêmes règles dans une table de records séparée.
- **Fragments d'aurore** : 81 au total, 3 par niveau, cachés hors du trajet direct.
- **Précision rythmique** : pourcentage d'actions (sauts, élans, voiles) posées dans la fenêtre du tempo.
- **Records personnels** : meilleur score, meilleur temps, meilleure précision, meilleur pourcentage, combo max, nombre de réussites et de chutes, par niveau et par mode.
- **Statistiques étendues** : 20 cartes (temps de jeu, niveaux 27, étoiles, fragments /81, combo, score cumulé, Endless, Contre-la-montre /27, Mode Chrono et Sceau des Cinq Mondes, Mode Miroir, Gardiens des Heures, Défis, Rituels, **Ratures** et murs effacés, **Échos**, Récit, sauts, chutes, chronostase, succès) + progression par monde (6) et par difficulté.
- **41 succès** (30 + 11 nouveaux) : les 30 d'origine (premiers pas, chaque monde terminé, 10 et 21 niveaux, sans-faute, fragments, étoiles, combo, métronome, chronos et médailles d'or, défis, Endless, rituels, renaissances, temps de jeu) et les 11 de la v1.1 : `world_theatre` (monde VI terminé), `boss_first` (premier Gardien vaincu), `boss_all` (les trois Gardiens), `rewrite_ten` (10 Ratures), `echo_ten` (10 Échos), `chrono_world` (un monde bouclé en or), `chrono_seal` (**Sceau des Cinq Mondes**), `story_all` (10 fragments lus), `mirror_first`, `mirror_perfect` (un reflet 3 étoiles), `mirror_all` (27 reflets).
- **36 cosmétiques** (26 + 10 nouveaux) : 11 apparences (Lumen, Aurore, Sylve, Encre, Prisme, Zénith, Chroniqueur, Veilleur, **Régisseur, Gardien, Écho**), 7 traînées (Comète, Soie, Pluie d'Or, Givre, Constellation, **Plume, Ruban**), 6 particules (Poussière d'Aube, Lucioles, Cristaux, Braises, **Confettis, Sablier**), 7 palettes (Aube, Marée, Glyphe, Verre, Éclipse, **Théâtre, Miroir**) et 5 animations de victoire (Éclosion, Constellation, Marée, Apothéose, **Rideau**).

Tout se gagne en jouant : aucun achat, aucune monnaie, aucune publicité.

---

## 8. Sauvegarde

- Sauvegarde automatique dans **LocalStorage** (clé `velum.save.v1`), avec repli mémoire si LocalStorage est indisponible.
- Contenu additif (version 1 conservée, les anciennes sauvegardes restent valides) : progression des niveaux, modes, succès, cosmétiques, réglages, statistiques, rituels du jour, plus en v1.1 les records **Miroir**, les **Gardiens** vaincus, les fragments du **Récit** lus et les compteurs ratures / échos / murs effacés / courses miroir / courses boss.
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
npm test             # suite Vitest (bot, physique, modes, sauvegarde, contenu, v1.1)
npm run test:e2e     # vérification navigateur Playwright (nécessite un serveur sur BASE_URL)
npm run test:perf    # mesures de temps de frame réelles par niveau et en Endless (BASE_URL)
```

Pour la vérification de bout en bout :

```bash
npx playwright install chromium
npm run build && npm run preview &          # ou : npm run dev
BASE_URL=http://127.0.0.1:4173 npm run test:e2e
```

Le script `scripts/e2e.mjs` teste Chromium sur trois formats : **bureau 1440×900**, **tablette 820×1180 tactile** et **mobile 390×844 tactile** (accueil, jeu, pause, campagne, modes dont Chrono / Miroir / Gardiens, entraînement, personnalisation, succès, statistiques, réglages, Récit, export/import, une sauvegarde complète de démonstration avec HUD de boss et niveau miroir, rechargement, reset). Il accepte `PW_CHANNEL=chromium-headless-shell` ou `PW_EXECUTABLE=/chemin/chrome` pour un Chromium allégé. Les captures sont écrites dans `artifacts/` (ignoré par Git).

Le script `scripts/perf.mjs` ouvre le site avec `?debug=1` (hook de test `window.__velum`) et échantillonne les intervalles `requestAnimationFrame` réels (`performance.now`) sur les 27 niveaux, le mode Endless, le premier Gardien et un miroir, en maintenant la course. Deux fenêtres sont prises par scène et la plus calme est retenue ; le résultat est écrit dans `artifacts/perf.json`. Exemple de relevé local (Chromium headless sans GPU, machine partagée) : 30 scènes, p50 16,7 ms sur la plupart, moyenne 18,6–31,0 ms selon la scène, p95 33–50 ms, aucune scène au-dessus de 50 ms de p95 ; les valeurs absolues dépendent du rendu logiciel de la machine.

---

## 10. Tests et vérifications

- **Bot de parcours** (`src/game/bot.ts`) : il joue avec la vraie physique, aux mêmes pas de temps que le jeu, en suivant les indications de tempo de chaque niveau (il gère aussi la Rature). Utilisé par les tests, il termine **les 27 niveaux de campagne** en cueillant **les 3 fragments**, avec **0 chute** et sous le seuil d'or, **les 3 Gardiens** (trois paliers brisés, 0 chute), **les 27 niveaux miroirs** (0 chute), ainsi que les 8 défis, 9 graines Endless et 6 dates de Rituel du jour.
- **Vitest** — 6 fichiers, **85 tests** :
  - `tests/campaign.test.ts` : bot sur les 27 niveaux (3 fragments, 0 chute, sous le seuil), cohérence des métadonnées, deux Master dans le Théâtre, Rature avant Écho ;
  - `tests/modes.test.ts` : 8 défis, 9 graines Endless (3 fragments, montée en difficulté), 6 dates de Rituel du jour (déterminisme, contrainte) ;
  - `tests/sim.test.ts` : gravité et sauts, collisions ronces/plate-formes/vides, dash, voile, marée haute, souffles temporaires, courants, fleur de rappel, chronostase, jalons, calcul des étoiles et du rang ;
  - `tests/save.test.ts` : normalisation, export/import, assainissement, réconciliation des déblocages, statistiques, cosmétiques, reset ;
  - `tests/content.test.ts` : 33 pistes, 6 mondes, 27 niveaux, 41 succès, 36 cosmétiques, 8 défis ;
  - `tests/v11.test.ts` (nouveau) : Rature (retour au décollage, restauration saut/double/élan, mur effacé, fenêtre 2,4 s, mécanique absente ailleurs), Écho (délai de 126 ticks, diapason réglé par l'écho, rideau infranchissable sans écho), Gardiens (3 phases, attaques télégraphiées 4 temps, piste dédiée synchronisée, bot vainqueur, chute = début de phase, déverrouillage ordonné), Miroir (géométrie réfléchie exacte, musique conservée, bot 27/27, sol plat après chaque rideau), Chrono (monde bouclé en or, Sceau des Cinq Mondes), Récit (10 fragments, 2 personnages, déverrouillage, lecture), sauvegarde (nouveaux champs, normalisation, commitMirror, commitBoss).
- **Playwright** (`scripts/e2e.mjs`) : **80 vérifications** sur bureau, tablette et mobile (clavier + pointeur tactile, absence de débordement horizontal, modes Chrono / Miroir / Gardiens, HUD de boss à 3 paliers, HUD Rature en miroir, Récit et son lecteur, sauvegarde, import/export, modale de reset, aucune erreur console).
- **Performance** (`scripts/perf.mjs`) : mesures réelles de temps de frame sur les 27 niveaux + Endless + boss + miroir ; la boucle de jeu n'alloue rien pour l'Écho (tampon `Float32Array` circulaire de 144 entrées) et le rendu ne crée pas d'objets par frame dans les chemins chauds. Le bundle a été découpé en 4 morceaux (`index` ~148 kB, `render` ~85 kB, `content` ~44 kB, `audio` ~31 kB ; ~90 kB gzip au total) pour rester cacheable et léger au premier chargement.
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
│   │   └── tracks.ts           # 33 pistes originales : motifs, gammes, séquences
│   ├── game/
│   │   ├── types.ts            # types partagés, difficultés, mécaniques, état de course
│   │   ├── worlds.ts           # 5 thèmes de monde : palettes, décors, lumières
│   │   ├── builder.ts          # LevelBuilder : motifs posés sur la grille rythmique
│   │   ├── levels.ts           # 21 premiers niveaux + assemblage des 27
│   │   ├── levels_theatre.ts   # 6 niveaux du Théâtre des Heures (Rature, Écho)
│   │   ├── bosses.ts           # 3 Gardiens musicaux : arènes, phases, attaques
│   │   ├── mirror.ts           # Mode Miroir : réflexion d'un niveau et ré-ancrage des cues
│   │   ├── story.ts            # Récit : 10 fragments, 2 personnages secondaires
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
│   │   └── victory.ts          # 5 animations de victoire procédurales sur canvas
├── tests/                      # suite Vitest
├── scripts/e2e.mjs             # vérification navigateur Playwright (80 vérifications)
├── scripts/perf.mjs            # mesures de temps de frame réelles (niveaux, Endless, boss, miroir)
├── .github/workflows/deploy.yml# build, tests et déploiement GitHub Pages
└── vite.config.ts              # base: './' pour des chemins relatifs, Vitest
```

Le jeu sépare clairement : **données** (niveaux, boss, mondes, pistes, récit, succès, cosmétiques), **simulation** (déterministe, testable sans navigateur), **rendu** (Canvas, sans logique de jeu), **audio** (Web Audio), **entrées** et **interface** (DOM + icônes SVG). Aucune image bitmap : Lumen, les décors, les particules, les halos, les Gardiens et les animations de victoire sont dessinés par code.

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

Version 1.1.0 « Plus vivant, plus profond » — six mondes, trois Gardiens, un Récit, un Miroir et un Chrono.

Bon voyage à travers les architectures impossibles.
