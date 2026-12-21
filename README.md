# VELUM — Le plateforme des architectures impossibles

**Version 2.9.0 « Les Cristaux »**

**VELUM** est un jeu de plateforme rythmique original, jouable directement dans le navigateur, écrit en **TypeScript** avec **Vite** et **Three.js / WebGL2** (rendu 3D temps réel) ; le portrait de personnalisation et le repli sans WebGL utilisent encore le Canvas 2D. Aucun cube, aucun portail, aucune ressource graphique ou sonore externe : les modèles, les décors, les lumières, les halos et les musiques sont générés par le code et le Web Audio.

> **Jouer en ligne :** [https://aless-m28.github.io/GD/](https://aless-m28.github.io/GD/)

---

## 0. Nouveautés de la version 2.9 « Les Cristaux »

- **Monde XV « Les Cristaux »** : 4 nouveaux niveaux en vraie 3D (58 à 61, hors Miroir), chacun avec son identité visuelle (décor de prismes, palette, lumière) et sa piste originale :
  - « Le Seuil de Quartz » (58, Hard, 172 BPM, piste `refraction`) — 106 temps ;
  - « La Galerie de Verre » (59, Hard, 176 BPM, piste `spectre`) — 112 temps ;
  - « Le Cœur de Prisme » (60, Master, 180 BPM, piste `eclat_blanc`) — 118 temps ;
  - « La Couronne d’Éclats » (61, Master, 184 BPM, piste `couronne_cristal`) — 124 temps.
  Nouvelle mécanique : **les cristaux** (`Crystal { x, y, w, h, periodBeats, activeBeats, offsetBeats }`, primitives `b.crystalSlab` / `b.crystalBridge`, `Level.crystals`, `Level.rhythmMarkers`). Un cristal s’éveille (solide, plateau de quartz facetté), se **brise** à la fin de sa fenêtre active puis **revient** au cycle suivant, calé sur le tempo (`isCrystalActive`, `crystalPhase`). `groundKind: 'cristal'` ; compteurs `crystalCrossed`, `crystalBeats`, `crystalFell` (sauvegardés dans `stats`), HUD `[data-hud="crystal"]` (« Cristal · éveillé / brisé »). Le rendu 3D ajoute un `InstancedMesh` de plateformes de cristal animées sur le beat, un pour les marqueurs de rythme et des prismes de décor pour le monde XV. Le bot termine les quatre niveaux avec 3 fragments, zéro chute, 3 étoiles, sous le par, et sans jamais chuter d’un cristal (`crystalFell = 0`).
- **Onzième Gardien « Le Prisme »** : boss en **3 phases** (I. La Réfraction, II. Le Spectre, III. L’Éclat Blanc), **182 BPM**, **musique dédiée** (`le_prisme`), monde 14, index 31, trois couloirs. Ses **faisceaux de lumière** (`kind: 'beam'`, 39 au total) découpent le sol : **7** faisceaux bas en phase I, **12** (faisceaux hauts à esquiver en changeant de couloir + faisceaux bas à sauter) en phase II, **20** en phase III ; chaque faisceau s’annonce une mesure à l’avance et le changement de couloir est télégrafé. Débloqué après les 4 niveaux des Cristaux ; le bot le vainc sans chute. Récompenses : apparence **Aile du Prisme**, traînée **Traînée de Faisceau**, particules **Faisceaux de Lumière**, animation **Grand Prisme**, succès **Le Prisme**.
- **Mode « Atelier libre »** (`src/game/editor.ts`, écran `libre`, hors de l’Atelier classique) : un éditeur simple où l’on pose **blocs, pièges, cristaux (`C`, outil Cristal) et marqueurs de rythme (`M`, outil Marqueur)** sur une grille (`LIBRE_TOOLS`, 16 outils), avec nom, tempo, piste et monde. On **teste immédiatement** (`libre-test` → mode éditeur, HUD cristaux), on **enregistre en local** dans une liste séparée (`save.libreLevels`, hors ligne, sans compte), et on **exporte / importe** par un **code texte préfixé `VLM9-`** (`encodeLibreCode` / `decodeLibreCode`, 201 caractères pour le niveau par défaut) partageable sans compte ; les codes `VLM3-` et `VLM2-` restent lus par l’Atelier libre comme par l’Atelier classique. Actions : `libre-new`, `libre-select`, `libre-tool`, `libre-save`, `libre-delete`, `libre-export`, `libre-import`, `libre-test`, `libre-clear`. Statistiques dédiées `libreTries`, `libreCompletions`, `vlm9Shared`, `vlm9Imported` ; succès **Atelier Libre**, **Code VLM9**, **Niveau reçu**.
- **Progression et Musée** : **8 nouveaux succès** (`world_cristaux`, `cristaux_master`, `cristaux_bris`, `cristaux_danse`, `le_prisme`, `libre_test`, `libre_partage`, `libre_import`) → **99 succès** ; **8 nouveaux cosmétiques** (`peau_cristal`, `aile_prisme`, `faisceau`, `eclat_cristal`, `mille_eclats`, `faisceaux`, `quartz`, `grand_prisme`) → **94 cosmétiques** (27 apparences, 22 traînées, 19 particules, 14 palettes, 12 animations de victoire). Cibles : **61 niveaux**, **183 étoiles**, **183 fragments**. Le Musée expose **15 mondes**, **11 Gardiens**, **73 musiques**, **94 cosmétiques**, **99 succès**, **26 concepts** (motif du monde XV, Gardien XI, roman XV, textes de création du monde XV et du Prisme, 5 nouvelles pistes : `refraction`, `spectre`, `eclat_blanc`, `couronne_cristal`, `le_prisme`).
- **Compatibilité** : les sauvegardes v2.8 (et antérieures) sont relues sans perte ; `save.libreLevels` et les nouvelles statistiques sont ajoutés avec des valeurs par défaut sûres ; `boss11` est débloqué par l58–l61. Les codes **`VLM3-`** et **`VLM2-`**, l’Atelier classique (14 outils), le Duo, le Musée, le Relais, le Mode Écho, le Défi d’un ami, le Défi, le Sprint, la Course aux échos, le Marathon, les 14 mondes et 10 Gardiens précédents, les sauvegardes et l’export/import sont conservés.
- **Fluidité** : budget 3D inchangé (≤ 40 appels de dessin / 90 000 triangles / 3 lumières). Les textes d’affichage des succès/cosmétiques (`src/game/collectionText.ts`) et les paragraphes du Récit (`src/game/storyText.ts`) sont sortis du bundle d’accueil et chargés à la demande, comme la Chronique, le Musée, l’Atelier et les menus. JS de l’accueil : **115 Ko** pour le premier écran et **261,41 Ko** une fois la 3D prête (index 76,16 + content 32,05 + audio 9,29 + renderer3d 16,18 + three 127,73 Ko gzip) contre **263,30 Ko** en v2.8. Mesures de chargement : en local (5 passes, 1440×900, headless), médiane `home` **151 ms**, `load` **91 ms**, `dom` **74 ms** ; sur le site déployé, `home` **À_MESURER ms**, `load` **À_MESURER ms**, `dom` **À_MESURER ms** (v2.8 déployé : 152 / 89 / 66 ms).
- **Performance 3D** (Three.js, Chromium headless SwiftShader, 1440×900, `artifacts/perf.json`) : plafond **36 appels de dessin / 60 582 triangles / 3 lumières** en `high` et **40 calls / 21 968 tris / 3 lumières** en `low` (≤ 40 calls, budget respecté). Nouveaux niveaux en `high` : l58 15 calls / 10 208 tris, l59 14 / 10 364, l60 14 / 10 812, l61 14 / 11 384, boss11 14 / 20 308 ; en `low` : l58 33 / 14 862, l59 27 / 13 026, l60 15 / 6 988, l61 9 / 2 012, boss11 14 / 7 722. Les p95 mesurés sous SwiftShader sans GPU dépassent le seuil de 100 ms : le script signale donc PERF FAILED sur ce seul critère de fps, non significatif ici (échantillon 700 ms). Nouveaux niveaux et Gardien dans `artifacts/perf.json` (`v29`).
- **Tests** : **Vitest 16 fichiers, 273 tests verts** (dont `tests/v29.test.ts`, 20 tests : monde XV, identité visuelle et pistes, bot sur les 4 niveaux — 3 fragments, 0 chute, 3 étoiles, sous le par, cristaux traversés —, mécanique des cristaux (fenêtre active, brisure, retour au cycle, chute quand le cristal se brise, traversée hors fenêtre), Le Prisme (3 phases, 39 faisceaux 7/12/20, hauts et bas), déblocage de boss11 et récompenses, Atelier libre (14 outils classiques intacts + Cristal/Marqueur, compilation, test immédiat, VLM9- aller-retour, compatibilité VLM3-/VLM2-, sauvegarde locale et succès), 99 succès, 94 cosmétiques, catégories 27/22/19/14/12, Musée 15/11/26/73, compatibilité v2.8, budget 3D). Tests existants mis à jour pour les nouveaux compteurs.
- **Playwright** (`scripts/e2e.mjs`, `v29cristaux`) : **32 nouvelles vérifications** sur le site déployé — accueil (61 niveaux, 183 fragments, 73 pistes, 99 succès, 94 cosmétiques, 15 mondes, 11 tuiles dont Atelier libre), campagne (15 onglets, monde XV et ses 4 niveaux 58–61, onze Gardiens), les niveaux 58 et 59 en jeu (plateformes de cristal, HUD cristal, budget 3D, identités et pistes distinctes), Le Prisme (3 phases, 39 faisceaux 7/12/20, 182 BPM, piste `le_prisme`, budget 3D, victoire + succès + 3 cosmétiques), Atelier libre (écran dédié, 16 outils, pose souris d’un cristal et d’un marqueur, nom/tempo/piste, export VLM9- de 201 caractères, partage compté, persistance après rechargement, import VLM9- recréant cristal et marqueur, test immédiat en mode éditeur avec HUD cristaux, résultat, succès Atelier Libre, retour à l’Atelier libre), Musée et Personnalisation (94 / 26 / 73 / 99, monde XV, Le Prisme, roman XV), zéro erreur console. Suite complète rejouée sur `https://aless-m28.github.io/GD/` : **330 vérifications**. Captures `artifacts/` : `desktop-v29-refraction.png`, `desktop-v29-spectre.png`, `desktop-v29-prisme.png`, `desktop-v29-atelier-libre.png`, `desktop-v29-musee.png`, `desktop-v29-cosmetiques.png`.

---

## 0 bis. Nouveautés de la version 2.8 « Les Marées »

- **Monde XIV « Les Marées »** : 4 nouveaux niveaux en vraie 3D (54 à 57, hors Miroir), chacun avec son identité visuelle (décor, palette, lumière) et sa piste originale :
  - « Le Ressac » (54, Hard, 152 BPM, piste `maree_ressac`) — 100 temps ;
  - « L’Écume » (55, Hard, 158 BPM, piste `ecume`) — 108 temps ;
  - « La Lame » (56, Master, 164 BPM, piste `lame`) — 114 temps ;
  - « Le Grand Reflux » (57, Master, 170 BPM, piste `reflux`) — 122 temps.
  Nouvelle mécanique : **la marée** (`TidalZone { x, w, lowY, highY, periodBeats, offsetBeats }`, primitive `b.tidal(beat, beats, opts)` ; `Level.tidals`). Le niveau d’eau monte et descend sur le temps (`tideWaterY`, période 6 ou 8 temps, surface animée par un shader dédié dans le rendu 3D). La marée est **non létale** : sous l’eau, Lumen ralentit (vitesse cible × 0,6, accélération × 0,6, friction × 1,75, élan du dash tué par un plafond de vitesse) et perd son élan ; hors de l’eau dans la zone et au sol, il **glisse** (accélération × 0,55, friction × 0,22). Champs d’état `underwater`, `tidalBeats`, `tidalGlides` (compteurs en temps cumulés, sauvegardés dans `stats.tidalBeats` / `stats.tidalGlides`), HUD `[data-hud="tidal"]` (« Sous l’eau · ralenti » / « Hors de l’eau · glisse »). Le bot termine les quatre niveaux avec 3 fragments, zéro chute, 3 étoiles et un temps sous le par ; les niveaux l54–l57 restent hors Miroir.
- **Dixième Gardien « La Vague »** : boss en **3 phases** (I. Le Ressac, II. L’Écume, III. La Déferlante), **176 BPM**, **musique dédiée** (`la_vague`), monde 13, index 30. Ses **attaques de marée** (`kind: 'wave'`, 39 au total) montent à chaque phase : **7** vagues basses en phase I, **12** attaques (lames hautes à esquiver en changeant de couloir + vagues basses) en phase II, **20** en phase III ; chaque lame s’annonce une mesure à l’avance et le changement de couloir est télégrafé par `laneSwitch(beat - 1.5)`. Débloqué après les 4 niveaux des Marées ; le bot le vainc sans chute. Récompenses : apparence **Aile de la Vague**, particules **Bulles Marines**, animation **Déferlante**, succès **La Vague**.
- **Mode « Marathon »** (`src/game/marathon.ts`, onglet dédié dans Modes) : **5 niveaux** (`MARATHON_COUNT = 5`) tirés au sort de façon déterministe par graine, **triés par difficulté croissante** (difficulté puis index), enchaînés sans pause avec **une seule vie** et un **chrono total**. La moindre chute arrête le run. **Top 20 local** (`MARATHON_TOP = 20`, `save.marathon.runs`, trié par temps, hors ligne), graine enregistrée dans chaque run, HUD `[data-hud="marathon"]` (`1/5 · 00:00.0`). Succès dédiés **Cinq d’Affilée**, **Deux Marathons**, **Souverain des Marées** (5 Marathons) ; **Traînée de Marathon** offerte au premier Marathon terminé.
- **Progression et Musée** : **8 nouveaux succès** (`world_marees`, `marees_master`, `marees_plongee`, `marees_glisse`, `la_vague`, `marathon_cinq`, `marathon_deux`, `marathon_souverain`) → **91 succès** ; **8 nouveaux cosmétiques** (`peau_maree`, `aile_vague`, `glisse`, `marathon`, `embruns`, `bulles`, `marees`, `deferlante`) → **86 cosmétiques** (25 apparences, 20 traînées, 17 particules, 13 palettes, 11 animations de victoire). Cibles : **57 niveaux**, **171 étoiles**, **171 fragments**. Le Musée expose **14 mondes**, **10 Gardiens**, **68 musiques**, **86 cosmétiques**, **91 succès**, **24 concepts**, **23 fragments** (motif du monde XIV, Gardien X, roman XIV, textes de création du monde XIII et de La Vague, 5 nouvelles pistes : `maree_ressac`, `ecume`, `lame`, `reflux`, `la_vague`).
- **Compatibilité** : les sauvegardes v2.7 (et antérieures) sont relues sans perte ; `stats.tidalBeats` et `stats.tidalGlides` sont ajoutés avec des valeurs par défaut sûres ; `boss10` est débloqué par l54–l57. Les codes **`VLM3-`** et **`VLM2-`**, l’Atelier, le Duo, le Musée, le Relais, le Mode Écho, le Défi d’un ami, le Défi, le Sprint, la Course aux échos, les sauvegardes et l’export/import sont conservés.
- **Fluidité** : budget 3D inchangé (≤ 40 appels de dessin / 90 000 triangles / 3 lumières). Le module **Chronique** (`src/game/chronicle.ts`, textes FR/EN) est chargé à la demande (chunk `chronicle` séparé) ; `src/game/chronicleMeta.ts` ne garde que les seuils et les identifiants pour la sauvegarde et la progression. JS de l’accueil : **120 Ko** pour le premier écran et **263,30 Ko** une fois la 3D prête (index 80,76 + content 30,17 + audio 9,04 + renderer3d 15,60 + three 127,73 Ko gzip) contre **118 Ko / 263,94 Ko** en v2.7 (désormais sous 264 Ko). Mesures de chargement : en local (5 passes, 1440×900, headless), médiane `home` **138 ms**, `load` **78 ms**, `dom` **61 ms** ; sur le site déployé, `home` **152 ms**, `load` **89 ms**, `dom` **66 ms** (v2.7 déployé : 138 / 81 / 68 ms), pour **118 Ko** de JS avant la 3D.
- **Performance 3D** (Three.js, Chromium headless SwiftShader, 1440×900, `artifacts/perf.json`, 115 scènes) : plafond **36 appels de dessin / 62 280 triangles / 3 lumières** en `high` et **39 calls / 25 130 tris / 3 lumières** en `low`. Nouveaux niveaux : l54 14 calls / 18 080 tris, l55 14 / 18 124, l56 15 / 18 600, l57 15 / 18 756, boss10 14 / 20 556 (high) ; en low : l54 26 / 13 612, l55 26 / 14 128, l56 26 / 9 984, l57 25 / 9 368, boss10 12 / 7 420. La marée est rendue par des surfaces d'eau transparentes à shader dédié, une par zone (aucune lumière ajoutée). Les p95 mesurés sous SwiftShader sans GPU dépassent le seuil de 100 ms (115 scènes) : le script signale donc PERF FAILED sur ce seul critère de fps, non significatif ici (échantillon 700 ms).. Nouveaux niveaux et Gardien dans `artifacts/perf.json` (`v28`).
- **Tests** : **Vitest 15 fichiers, 253 tests verts** (dont `tests/v28.test.ts`, 18 tests : monde XIV, identité visuelle et pistes, bot sur les 4 niveaux — 3 fragments, 0 chute, 3 étoiles, sous le par —, mécanique de marée non létale (ralentissement sous l’eau, élan coupé, glisse hors de l’eau, compteurs), bot de La Vague (3 phases, 39 vagues, 7/12/20, 0 chute), déblocage de boss10, Marathon (5 niveaux, tirage déterministe, difficulté croissante, commit, top 20, succès et cosmétiques), 91 succès, 86 cosmétiques, catégories 25/20/17/13/11, Musée 14/10/24/68, compatibilité v2.7, budget 3D). Tests existants mis à jour pour les nouveaux compteurs.
- **Playwright** (`scripts/e2e.mjs`, `v28marees`) : **22 nouvelles vérifications** sur le site déployé — accueil (57 niveaux, 171 fragments, 68 pistes, 91 succès, 86 cosmétiques, 14 mondes), campagne (14 onglets, monde XIV et ses 4 niveaux 54–57), les 4 niveaux en jeu (zone de marée non létale animée, HUD marée, Lumen sous l’eau ralenti sans mourir, budget 3D), pistes et identités distinctes, La Vague (10 cartes, 3 phases, 39 vagues 7/12/20, 176 BPM, piste `la_vague`, budget 3D, victoire + succès + 3 cosmétiques), Marathon (panneau, 5 niveaux tirés au sort à difficulté croissante, HUD 1/5, 2 runs enchaînés, top 20 local, succès dédiés), Musée (86 cosmétiques, 24 concepts, 68 musiques, 91 succès, 23 fragments, monde XIV, La Vague, roman XIV). Suite complète rejouée sur `https://aless-m28.github.io/GD/` : 297 vérifications vérifications. Captures `artifacts/` : `desktop-v28-ressac.png`, `desktop-v28-reflux.png`, `desktop-v28-vague.png`, `desktop-v28-marathon.png`, `desktop-v28-musee.png`, `desktop-v28-cosmetiques.png`.
- **Limites de vérification** : pas de GPU dans la VM (fps réels non constatés, WebGL logiciel SwiftShader) ; pistes synthétisées jamais écoutées à l’oreille (structure, tempos et notes vérifiés par le code et les tests) ; aucun essai sur téléphone, tablette ou carte graphique réels (émulation Chromium seulement) ; captures d’écran non relues visuellement après génération.

---

## 0 ter. Nouveautés de la version 2.7 « Les Échos »

- **Monde XIII « Les Échos »** : 4 nouveaux niveaux en vraie 3D (50 à 53, hors Miroir), chacun avec son identité visuelle (décor, palette, lumière) et sa piste originale :
  - « Les Échos » (50, Hard, 146 BPM, piste `murmure`) — 100 temps ;
  - « Le Reflet Retardé » (51, Hard, 152 BPM, piste `reflet`) — 108 temps ;
  - « La Galerie des Ondes » (52, Master, 158 BPM, piste `onde`) — 112 temps ;
  - « Le Chœur des Éclats » (53, Master, 164 BPM, piste `eclat`) — 122 temps.
  Nouvelle mécanique : les **échos** (`EchoLock { x, y, w, h, beat, delayBeats, holdBeats, mode: 'open' | 'close', padX, padW }`, primitive `b.echoLock(beat, { delay, hold, mode })`). Une dalle lumineuse déclenche une copie du saut de Lumen (`echoArmed`, `echoClones`, événement `echoClone`) ; **1 à 2 temps plus tard** (`delayBeats` 1, 1,5 ou 2), l'écho agit pendant `holdBeats` (1,8 à 2 temps) : en mode `open` il **ouvre** le passage (barrière solide hors fenêtre), en mode `close` il **le referme** (barrière solide dans la fenêtre). Une barrière solide bloque horizontalement **sans tuer** ; chaque passage franchi quand la barrière est ouverte est compté (`echoPassed`, `echoFlags`, événement `echoPass`, `stats.echoLocksPassed`). Les barrières sont rendues par un seul `InstancedMesh` visible seulement quand elles sont solides ; les dalles sont des puits de lumière. Le bot termine les quatre niveaux avec 3 fragments, zéro chute, toutes les barrières franchies et un temps sous le par.
- **Neuvième Gardien « Le Miroir »** : boss en **3 phases** (I. Le Premier Reflet, II. Les Copies Croisées, III. Le Grand Miroir), **170 BPM**, **musique dédiée** (`grand_miroir`), attaques de type **miroir** (`mirror`, 18 dans la partition, événements `M` de `measures`), monde 12, index 29. Un reflet ne blesse que si Lumen vient de sauter (`beat - lastJumpBeat <= 1,25`) : en phase III, le Miroir en renvoie à chaque mesure. Débloqué après les 4 niveaux des Échos ; le bot le vainc sans chute et sans reflet. Récompenses : apparence **Aile du Miroir**, particules **Reflets Retardés**, animation **Grand Miroir**, succès **Le Miroir**.
- **Mode « Course aux échos »** (`src/game/course.ts`, onglet dédié dans Modes) : **un seul niveau**, « Les Échos » (50), sans verrou de campagne ; l'**écho fantôme** du meilleur run (`save.course.bestGhost`, type `GhostData`) court avec Lumen et l'**écart en temps réel** s'affiche dans le HUD (`[data-hud="course"]` : `+0,42 s` de retard, `−0,42 s` d'avance, « Égalité », « Écho fantôme : aucun run »). **Top 20 local** (`save.course.runs`, trié par temps, hors ligne), succès dédiés **Première Course**, **Deux Courses**, **Trois Courses**, **Plus Vite que l'Écho**, **Course éclair** (≤ 54 s), cosmétique **Traînée de Course**. Seuls les runs terminés sont classés ; l'écart au meilleur précédent déclenche `echoCourseBeaten`.
- **Progression et Musée** : **8 nouveaux succès** (`world_echos`, `echo_dix`, `le_miroir`, `course_echo_un`, `course_echo_deux`, `course_echo_trois`, `course_echo_battu`, `course_echo_rapide`) → **83 succès** ; **8 nouveaux cosmétiques** (`peau_echo`, `aile_miroir`, `clone`, `course_echo`, `ondes`, `reflets`, `echos`, `grand_miroir`) → **78 cosmétiques** (23 apparences, 18 traînées, 15 particules, 12 palettes, 10 animations de victoire). Cibles : **53 niveaux**, **159 étoiles**, **159 fragments**. Le Musée expose **13 mondes**, **9 Gardiens**, **63 musiques**, **78 cosmétiques**, **83 succès**, **22 concepts**, **23 fragments** (motif du monde XIII, Gardien IX, romans I à XIII, textes de création du monde XII et du Miroir, 5 nouvelles pistes : `murmure`, `reflet`, `onde`, `eclat`, `grand_miroir`).
- **Compatibilité** : les sauvegardes v2.6 (et antérieures) sont relues sans perte ; `stats.echoClones`, `stats.echoLocksPassed`, `stats.echoCourseRuns`, `stats.echoCourseBeaten`, `stats.echoCourseBestTime` et `save.course { runs, bestTime, bestGhost, completed }` sont ajoutés avec des valeurs par défaut sûres (un run au temps ≤ 0,01 s est rejeté à la normalisation). Les codes **`VLM3-`** et **`VLM2-`**, l'Atelier, le Duo, le Musée, le Relais, le Mode Écho, le Défi d'un ami, le Défi, le Sprint, les sauvegardes et l'export/import sont conservés ; les niveaux l50–l53 restent hors Miroir.
- **Fluidité** : budget 3D inchangé (≤ 40 appels de dessin / 90 000 triangles / 3 lumières). `scripts/measure_load.mjs` (5 passes, 1440×900, headless) : en local, médiane `home` **144 ms** (v2.6 : 150 ms), `load` **91 ms**, `dom` **65 ms** ; premier écran JS **118 Ko** et **JS total de l'accueil une fois la 3D prête 263,94 Ko** (index 83,67 + content 28,45 + audio 8,69 + renderer3d 15,40 + three 127,73 Ko gzip) contre 259 Ko en v2.6. Chunks différés inchangés : renderer, museum, editor, menus. Sur le site déployé : `home` **138 ms**, `load` **81 ms**, `dom` **68 ms** (v2.6 : 142 / 86 / 67 ms).
- **Performance 3D** (Three.js, Chromium headless SwiftShader, 1440×900, `artifacts/perf.json`, **105 scènes**) : plafond **40 appels de dessin / 66 322 triangles / 3 lumières** en `high`, 40 calls / 25 130 tris / 3 lumières en `low`. Nouveaux niveaux : l50 32 calls / 26 106 tris, l51 34 / 27 474, l52 34 / 27 498, l53 33 / 28 722, boss9 32 / 28 858 (high) ; en low : l50 11 / 2 180, l51 16 / 13 900, l52 34 / 18 626, l53 33 / 19 862, boss9 33 / 19 910. **budget 3D respecté en high et en low (max 40 calls / 66 322 tris / 3 lumières en high, 40 / 25 130 / 3 en low) ; les p95 mesurés sous SwiftShader sans GPU dépassent le seuil de 100 ms (105 scènes), le script signale donc PERF FAILED sur ce seul critère de fps, non significatif ici (échantillon 1 200 ms)**. (v2.6 : 40 calls / 67 944 tris, 95 scènes.)
- **Tests** : **Vitest 14 fichiers, 235 tests verts** (dont `tests/v27.test.ts`, 23 tests : monde XIII, identité visuelle et pistes, bot sur les 4 niveaux — 3 fragments, 0 chute, 3 étoiles, sous le par, tous les échos passés —, mécanique open/close et délais, bot du Miroir sans chute ni reflet, reflet armé qui tue, déblocage de boss9, Course top 20 / écart / commit / migration, 83 succès, 78 cosmétiques, catégories 23/18/15/12/10, Musée 13/9/22/63, compatibilité v2.6, budget 3D). Tests existants mis à jour pour les nouveaux compteurs.
- **Playwright** (`scripts/e2e.mjs`, `v27echos`) : **23 nouvelles vérifications** sur le site déployé — accueil (53 niveaux, 159 fragments, 63 pistes, 83 succès, 78 cosmétiques, 13 mondes), campagne (13 onglets, monde XIII et ses 4 niveaux 50–53), les 4 niveaux en jeu (barrières d'écho instanciées, modes open/close, délais 1–2, budget 3D), pistes et identités distinctes, Le Miroir (9 cartes, 3 phases, 18 reflets, 170 BPM, piste `grand_miroir`, budget 3D, victoire + succès + 3 cosmétiques), Course aux échos (panneau, 1 niveau, écho fantôme, écart HUD en direct, top 20 local, 3 runs, écho battu, succès dédiés), Musée (78 cosmétiques, 22 concepts, 63 musiques, 83 succès, 23 fragments, monde XIII, Le Miroir, romans XII/XIII). Suite complète rejouée sur `https://aless-m28.github.io/GD/` : **275 vérifications**. Captures `artifacts/` : `desktop-v27-echos.png`, `desktop-v27-choeur.png`, `desktop-v27-miroir.png`, `desktop-v27-course.png`, `desktop-v27-course-top.png`, `desktop-v27-musee.png`, `desktop-v27-musee-cosmetiques.png`.
- **Limites de vérification** : pas de GPU dans la VM (fps réels non constatés, WebGL logiciel SwiftShader) ; pistes synthétisées jamais écoutées à l'oreille (structure, tempos et notes vérifiés par le code et les tests) ; aucun essai sur téléphone, tablette ou carte graphique réels (émulation Chromium seulement) ; captures d'écran non relues visuellement après génération.

---

## 0. Nouveautés de la version 2.6 « Les Aiguilles »

- **Monde XII « Les Aiguilles »** : 4 nouveaux niveaux en vraie 3D (46 à 49, hors Miroir), chacun avec son identité visuelle (décor, palette, lumière) et sa piste originale :
  - « Les Aiguilles » (46, Hard, 142 BPM, piste `minuterie`) — cadrans et engrenages d'or pâle ;
  - « Le Cadran de Cuivre » (47, Hard, 148 BPM, piste `ressort`) — cuivre poli et ressorts ;
  - « Les Heures de Givre » (48, Master, 154 BPM, piste `cadran`) — givre bleu et aiguilles de glace ;
  - « Le Grand Tourbillon » (49, Master, 160 BPM, piste `tourbillon`) — tourbillon sombre et or.
  Nouvelle mécanique : les **aiguilles tournantes** (`NeedleGate { x, y, w, h, beat, periodBeats, openBeats }`, primitive `b.needle(beat, { period })`). Une aiguille est **ouverte** sur le temps (fenêtre ±0,5 beat autour de son temps, toutes les `periodBeats` = 2, 3 ou 4 temps selon le niveau) et **fermée** entre deux temps : fermée, elle bloque Lumen sans le tuer (barrière solide qui le retient) ; ouverte, le passage est libre. Chaque aiguille franchie compte une fois (`needlePassed`, `needlePassFlags`, `stats.needlesPassed`). Les aiguilles sont rendues par un seul `InstancedMesh` tournant autour de Z sur le tempo. Le bot termine les quatre niveaux avec 3 fragments, zéro chute, toutes les aiguilles franchies et un temps sous le par.
- **Huitième Gardien « Le Carillonneur »** : boss en **3 phases** (I. Le Premier Coup, II. Les Douze Coups, III. Le Grand Carillon), 168 BPM, **musique dédiée** (`carillonneur`), attaques de **cloches** (`bell`, 14), de **notes** (`note`, 11) et de **frappes** (`strike`, 15), monde 11. Débloqué après les 4 niveaux des Aiguilles ; le bot le vainc sans chute. Récompenses : apparence **Aile du Carillonneur**, particules **Clochettes d'Argent**, animation **Grand Carillon**, succès **Le Carillonneur**.
- **Mode « Sprint des aiguilles »** (`src/game/sprint.ts`, onglet dédié dans Modes) : **3 niveaux tirés au hasard** parmi les 46 à 49 (tirage déterministe par graine, mulberry32), **une seule vie** pour tout le sprint, un chrono par niveau qui **s'accélère de 15 % après chaque tour réussi** (`sprintChronoMult(rounds) = 1 + 0,15 × tours`, soit ×1,00, ×1,15, ×1,30…), nouveau tirage à chaque tour bouclé. **Top 20 local** conservé dans la sauvegarde (`save.sprint.runs`), trié par tours réussis puis temps ; fonctionnement **hors ligne**. Succès dédiés : **Premier Tour**, **Deux Tours**, **Mécanique de Précision** ; cosmétique **Traînée de Sprint**.
- **Progression et Musée** : **6 nouveaux succès** (`world_aiguilles`, `aiguille_dix`, `carillonneur`, `sprint_un`, `sprint_deux`, `sprint_trois`) → **75 succès** ; **8 nouveaux cosmétiques** (`aiguille`, `carillonneur`, `cadran`, `sprint`, `ressorts`, `clochettes`, `aiguilles`, `grand_carillon`) → **70 cosmétiques** (21 apparences, 16 traînées, 13 particules, 11 palettes, 9 animations de victoire). Cibles : **49 niveaux**, **147 étoiles**, **147 fragments**. Le Musée expose **12 mondes**, **8 Gardiens**, **58 musiques**, **70 cosmétiques**, **75 succès**, **20 concepts**, **23 fragments** (motif du monde XII, Gardien VIII, romains I à VIII, textes de création du monde XI et du Carillonneur, 5 nouvelles pistes).
- **Compatibilité** : les sauvegardes v2.5 (et antérieures) sont relues sans perte ; `stats.needlesPassed`, `stats.sprintRuns`, `stats.sprintBestRounds` et `save.sprint { runs, bestRounds, bestTime, completed }` sont ajoutés avec des valeurs par défaut sûres. Les codes **`VLM3-`** et **`VLM2-`**, l'Atelier, le Duo, le Miroir, l'Épreuve, le Relais, le Mode Écho, le Défi d'un ami et le Musée sont conservés ; les niveaux l46–l49 restent hors Miroir.
- **Fluidité** : chargement à la demande du **Musée**, de l'**Atelier** et des panneaux **Écho / Défi / Sprint** (`src/ui/menus.ts`), extraction des types et de la normalisation de l'Atelier dans `editor_core.ts` (la sauvegarde ne tire plus l'éditeur), et moteur **2D de secours / portraits** sorti du chunk `renderer3d` dans un chunk `renderer` chargé seulement si WebGL manque ou pour un portrait. Le décor 3D (`three` + `renderer3d`) est lancé **après le premier rendu** de l'écran d'accueil (2 images puis 300 ms), au lieu d'être téléchargé immédiatement. Résultat mesuré (`scripts/measure_load.mjs`, 5 passes, 1440×900, headless) : en local, médiane `home` **150 ms** contre 2 708 ms en v2.5, `load` **92 ms** contre 130 ms, `dom` 64 ms ; sur le site déployé, `home` **142 ms**, `load` **86 ms**, `dom` 67 ms ; JS présent au premier écran **114 Ko** et **JS total de l'accueil une fois la 3D prête 259 Ko** (index 81,19 + content 26,50 + audio 8,43 + renderer3d 15,12 + three 127,73 Ko gzip) contre **271 Ko** en v2.5, soit **-12 Ko**. Chunks de production : index 281,08 Ko (81,19 gzip), content 93,61 (26,50), audio 44,72 (8,43), renderer3d 45,55 (15,12), three 513,35 (127,73) ; chunks différés : renderer 59,63 (17,75), museum 14,09 (5,16), editor 9,69 (4,14), menus 7,13 (2,56).
- **Performance 3D** (Three.js, Chromium headless SwiftShader, 1440×900, `artifacts/perf.json`, 95 scènes) : plafond inchangé **40 appels de dessin / 90 000 triangles / 3 lumières**. `high` : **max 40 appels de dessin**, **max 67 944 triangles**, **3 lumières** ; `low` : max 39 calls / 25 218 tris / 3 lumières. Monde XII : l46 33 calls / 30 230 tris, l47 34 / 32 942, l48 34 / 32 998, l49 34 / 35 170 ; Carillonneur 33 calls / 31 042 tris (low : l46 33 / 21 006, l47 34 / 21 902, l48 33 / 22 738, l49 34 / 25 218, boss8 33 / 21 110). Le p95 sous SwiftShader sans GPU n'est pas représentatif (seul le budget compte).
- **Vérifications** : `npx tsc --noEmit` et `npx vite build` verts ; **Vitest 13 fichiers, 212 tests verts** (19 nouveaux dans `tests/v26.test.ts` : monde XII et 4 identités, aiguilles ouvertes/fermées/blocage sans mort/périodes, bot des 4 niveaux, Carillonneur 3 phases + bot vainqueur + déblocage + récompenses, Sprint tirage/accélération/tri top 20/enregistrement/succès, succès et cosmétiques déblocables, Musée 12/8/20/58/75/70, compatibilité v2.5 et VLM2-/VLM3-, budget) ; **Playwright : 21 nouvelles vérifications v2.6** et suite complète ****252 vérifications vertes**** sur le site déployé ; 6 captures dans `artifacts/` (`desktop-v26-aiguilles.png`, `desktop-v26-cadran.png`, `desktop-v26-carillonneur.png`, `desktop-v26-sprint.png`, `desktop-v26-sprint-top.png`, `desktop-v26-musee.png`).

---

## 0. Nouveautés de la version 2.5 « Le Partage — Les Serres de Verre »

- **Monde XI « Les Serres de Verre »** : 4 nouveaux niveaux en vraie 3D (42 à 45, hors Miroir), chacun avec son identité visuelle et sa piste :
  - « Les Serres de Verre » (42, Hard, 138 BPM, piste `serres`) — verrières d'émeraude ;
  - « Les Rosiers de Cristal » (43, Master, 144 BPM, piste `rosiers`) — rosiers de verre rose ;
  - « La Glycine des Vitraux » (44, Master, 150 BPM, piste `glycine`) — glycine mauve et vitraux ;
  - « Le Dôme de Verre » (45, Master, 156 BPM, piste `verrieres`) — dôme bleu-vert.
  Nouvelle mécanique : les **parois de verre** (`glassWalls`, primitive `b.glass(beat)`) se brisent quand on les frappe **sur le temps** (fenêtre serrée de 0,16 beat) ; hors tempo, la paroi résiste et coûte une tentative (cause de mort `glass`, compteurs `glassBroken` / `glassMisses`). Une paroi brisée le reste jusqu'au respawn. Le bot termine les quatre niveaux avec 3 fragments, zéro chute, 8 à 10 parois brisées et zéro ratée.
- **Septième Gardien « La Jardinière »** : boss en **3 phases**, 160 BPM, **musique dédiée** (`jardiniere`), attaques de **vrilles** (`tendril`, 21) et de **racines** (`root`, 19), monde 10. Débloquée après les 4 niveaux des Serres ; le bot la vainc sans chute. Récompense : apparence **Jardinière**, particules **Pétales**, animation **Floraison**, succès **La Jardinière**.
- **L'Atelier partage ses niveaux** : nouveau code **`VLM3-`**, compressé court (LZSS maison, fenêtre 4095, base64url) qui contient le niveau complet (203 caractères pour `ex04`, 227 pour un code défi) ; les anciens codes **`VLM2-`** restent décodés. Nouveau bouton **Défi** : `encodeDefiCode` ajoute le créateur et son score au niveau.
- **Mode « Défi d'un ami »** : onglet dédié dans Modes ; on colle un code `VLM3-` (ou `VLM2-`), le niveau complet est joué **hors ligne, sans serveur**, et le score se compare au créateur (`defisPlayed`, `defisBeaten`, succès **Défi relevé**). Un code `VLM2-` sans métadonnées donne « Un ami » à 1 500 points.
- **Mode « Écho »** : onglet dédié dans Modes ; le niveau choisi (45 niveaux) est rejoué avec le **fantôme du meilleur essai** (enregistré dans la sauvegarde), décalé de **1,5 s** (`ECHO_DELAY_MODE = 1.5`, compté depuis `realTime`), toujours visible. Succès **Écho battu** pour l'avoir battu (`echoRuns`, `echoWon`).
- **Progression et Musée** : **6 nouveaux succès** (`world_serres`, `verre_dix`, `jardiniere`, `echo_battu`, `defi_ami`, `partage_vlm3`) → **69 succès** ; **8 nouveaux cosmétiques** (`serre`, `jardiniere`, `vrille`, `petales`, `graines`, `roses`, `serres`, `floraison`) → **62 cosmétiques**. Cibles : **45 niveaux**, **135 étoiles**, **135 fragments**. Le Musée expose **11 mondes**, **7 Gardiens**, **53 musiques**, **62 cosmétiques**, **69 succès**, **18 concepts**, **23 fragments** (motif XI, Gardien VII, couleurs des nouveaux cosmétiques).
- **Compatibilité** : les sauvegardes v2.4 sont relues sans perte ; les champs `levels.*.ghost`, `stats.glassBroken`, `glassMisses`, `echoRuns`, `echoWon`, `defisPlayed`, `defisBeaten`, `vlm3Shared` sont ajoutés avec des valeurs par défaut sûres. L'Atelier, le Duo, le Miroir, l'Épreuve, la Chronique et le Musée v2.4 sont conservés.
- **Premier écran** (mesure locale headless 1440×900, `scripts/measure_load.mjs`, 5 passes) : médiane `home` **2 708 ms** contre 2 557 ms en v2.4 (+151 ms, +6 %), `load` **130 ms** contre 143 ms (-13 ms), `dom` 89 ms. JS initial **271 Ko** contre 264 Ko (+7 Ko, +2,7 %). Chunks de production : index 291,72 Ko (85,99 gzip), content 86,38 Ko (24,87), audio 42,06 Ko (8,16), renderer3d 102,97 Ko (31,44), three 513,35 Ko (127,73) — toujours aucun chargement de `renderer3d` ni `three` au premier écran. Le premier écran s'alourdit donc très légèrement (+7 Ko de JS, +6 % en temps médian headless).
- **Performance 3D** (Three.js, Chromium headless SwiftShader, 1440×900, `artifacts/perf.json`, 85 scènes) : plafond inchangé **40 appels de dessin / 90 000 triangles / 3 lumières**. `high` : **max 40 appels de dessin**, **max 65 054 triangles**, **3 lumières** ; `low` : max 40 calls / 22 036 tris / 3 lumières. Monde XI : l42 34 calls / 27 738 tris, l43 33 / 27 810, l44 33 / 27 790, l45 34 / 28 610 ; Jardinière 33 calls / 27 070 tris ; Défi 22 calls / 9 958 tris ; Écho (l42) dans le budget. Le p95 sous SwiftShader sans GPU n'est pas représentatif (seul le budget compte).
- **Vérifications** : `npx tsc --noEmit` et `npx vite build` verts ; **Vitest 12 fichiers, 193 tests verts** (20 nouveaux dans `tests/v25.test.ts` : paroi de verre sur/hors tempo, monde XI, Jardinière, VLM3 + VLM2-, Défi, Écho, Musée, succès/cosmétiques, budget) ; **Playwright : 18 nouvelles vérifications v2.5** et suite complète **231 vérifications vertes** sur le site déployé ; 7 captures dans `artifacts/` (`desktop-v25-serres.png`, `desktop-v25-dome.png`, `desktop-v25-jardiniere.png`, `desktop-v25-atelier.png`, `desktop-v25-defi.png`, `desktop-v25-echo.png`, `desktop-v25-musee.png`).

---

## 0. Nouveautés de la version 2.4 « Les Fondations, Le Beffroi et Le Relais »

- **Monde X « Les Fondations »** : 4 nouveaux niveaux en vraie 3D (niveaux 38 à 41, hors Miroir), chacun avec son identité visuelle propre (palette, éclairage, formes du décor et ambiance sonore) :
  - « Les Premières Fondations » (38, Hard, 152 BPM, piste `fondations`) — piliers ocre ;
  - « La Voûte Renversée » (39, Master, 158 BPM, piste `voute`) — voûte turquoise ;
  - « Le Puits Sans Bas » (40, Master, 164 BPM, piste `puits`) — puits violet ;
  - « Le Cœur des Fondations » (41, Master, 170 BPM, piste `racines`) — cœur bronze et cramoisi.
  Chaque niveau contient des **champs de gravité locale** : Lumen tombe quelques secondes vers un **plafond** (gravité inversée) ou est plaqué contre une **paroi** (membrane gauche/droite), puis retombe normalement. Un champ ne se déclenche qu'une fois par tentative et se réarme au respawn. Le bot termine les quatre niveaux avec 3 fragments, zéro chute et sous le temps de référence.
- **Sixième Gardien « Le Beffroi »** : boss en **3 phases** (« I. Le Carillon », « II. Les Trois Cloches », « III. Le Grand Tocsin »), 166 BPM, **musique dédiée** (`beffroi`), **14 attaques de cloches** parmi 40 attaques télégraphiées, monument 3D à cloche. Le bot le vainc sans chute. Récompense de déblocage : apparence **Beffroi**, particules **Cloches**, animation de victoire **Victoire du Beffroi**, succès **Le Beffroi**.
- **Mode Relais** : **5 niveaux d'affilée** (l37 puis l38 à l41), **une seule vie partagée**, **chrono global** cumulé entre les niveaux, **classement local top 20** conservé dans la sauvegarde. Une chute arrête le run. Onglet dédié dans Modes, HUD « Relais · Niveau x/5 · chrono », écran de résultat (temps total, niveaux franchis, vie partagée, classement) et deux succès dédiés.
- **Progression et Musée** : **5 nouveaux succès** (`world_fondations`, `gravite_dix`, `beffroi`, `relais_fin`, `relais_trois`) → **63 succès** ; **8 nouveaux cosmétiques** (`fondation`, `beffroi`, `gravite`, `relais`, `pierre`, `cloches`, `fondations`, `beffroi_victoire`) → **54 cosmétiques**. Cibles mises à jour : **41 niveaux**, **123 étoiles**, **123 fragments**. Le **Musée** expose **10 mondes**, **6 Gardiens**, **48 musiques**, **54 cosmétiques**, **63 succès** et un nouvel onglet **Fragments** (23 fragments : 10 du Récit + 13 de la Chronique, avec états lu / débloqué / scellé, FR/EN).
- **Compatibilité** : sauvegardes v2.3 relues sans perte (niveaux, étoiles, records, succès, cosmétiques, Atelier, Récit, Musée) ; les champs `relais`, `stats.localGravity` et `stats.relaisRuns` sont ajoutés avec des valeurs par défaut sûres. Les codes `VLM2-` de l'Atelier restent lisibles.
- **Premier écran plus rapide** : le moteur 3D (`renderer3d` + `three`) est chargé en **import dynamique** après le premier écran ; seules les polices **latin** sont chargées. Mesure locale headless 1440×900 (`scripts/measure_load.mjs`, 5 passes) : **médiane `home` 2 557 ms contre 3 010 ms en v2.3** (-453 ms, -15 %), `load` 143 ms contre 1 460 ms, `dom` 88 ms contre 210 ms. JS initial 264 Ko (263,7 Ko en v2.3) ; chunks de production : index 274,75 Ko (81,23 gzip), content 78,77 Ko (23,08), audio 39,38 Ko (7,84), renderer3d 102,24 Ko (31,26), three 513,35 Ko (127,73) — le premier écran ne charge ni `renderer3d` ni `three`.
- **Performance 3D** (Three.js, Chromium headless SwiftShader, 1440×900, `artifacts/perf.json`, 75 scènes mesurées) : plafond inchangé **40 appels de dessin / 90 000 triangles / 3 lumières**. `high` : **max 40 appels de dessin**, **max 67 688 triangles**, **3 lumières**. Monde X : l38 35 calls / 23 378 tris, l39 34 / 31 708, l40 34 / 31 860, l41 35 / 28 768 ; Beffroi 32 calls / 26 002 tris ; Relais 38 calls / 26 834 tris. `low` : max 40 calls / 22 052 tris / 3 lumières.
- **Vérifications** : `npx tsc --noEmit` et `npx vite build` verts ; **Vitest 11 fichiers, 173 tests verts** (19 nouveaux dans `tests/v24.test.ts` : monde X, gravité locale plafond/paroi, Beffroi, Relais, Musée/fragments, compatibilité v2.3, codes VLM2-, budget) ; **Playwright : 19 nouvelles vérifications v2.4** sur le site déployé (monde X, gravité locale, Beffroi, Relais, Musée fragments) et suite complète sur `https://aless-m28.github.io/GD/` ; captures dans `artifacts/` (dont `desktop-v24-fondations.png`, `desktop-v24-coeur.png`, `desktop-v24-beffroi.png`, `desktop-v24-relais.png`, `desktop-v24-relais-essai.png`, `desktop-v24-musee-fragments.png`).

---

## 0. Nouveautés de la version 2.2 « L'Atelier et L'Horloge Inverse »

- **L'Atelier** : un éditeur de niveaux complet, utilisable à la souris et au doigt. On choisit la grille (12 à 48 colonnes, 4 à 8 lignes), on pose tuiles, piques, ronces, murs de rebond, dalles flottantes, portails, zones de couloir, cruches de vitesse, téléporteurs, blocs de rature, blocs d'écho, trous et fragments d'aurore (3 max), on règle le tempo (80 à 190 BPM), la musique (15 pistes dont les 4 nouvelles) et la palette de l'un des 9 mondes. Le bouton **Tester le niveau** lance immédiatement le niveau dans le moteur du jeu (chrono, étoiles, mort, recommencer) et le résultat est enregistré avec le niveau.
- **Sauvegarde et partage** : plusieurs niveaux sont conservés dans le navigateur (60 max, sauvegarde v2.2) ; export et import par un **code texte court** `VLM2-…` (JSON compact encodé en base64url, ~120 à 300 caractères) ; **20 niveaux d'exemple** faits main couvrant tous les éléments et tous les mondes, tous terminés par le bot avec 3 fragments et zéro chute.
- **Monde IX « L'Horloge Inverse »** (niveaux 34 à 37, 2 Hard + 2 Master, hors Miroir) : nouveau mécanisme du **Temps inversé**. Dans les zones inversées, le beat est nié : le décor recule, les dalles flottantes oscillent à l'envers et les piques à pulsation se rallument dans l'ordre inverse, toujours calées sur le rythme. « La Première Aiguille » (34) apprend, « Le Contretemps » (35) et « Les Heures Renversées » (36) compliquent, « L'Horloge Inverse » (37) mélange rebond, trois couloirs et temps inversé. 4 musiques originales (`aiguille` 152, `contretemps` 160, `heures` 166, `inverse` 172 BPM) → **43 pistes**.
- **Cinquième Gardien « Le Régisseur Inversé »** : 3 phases (« I. La Partition Miroir », « II. Les Répliques », « III. Le Dernier Rappel »), 3 couloirs, 172 BPM, piste `inverse`, attaques annoncées une mesure à l'avance, vagues basses à sauter, lames hautes à esquiver avec changement de couloir ; phase finale en boucle lisible de 8 temps. Le bot le vainc sans chute.
- **Mode Marathon** : 10 niveaux tirés au sort (déterministes par graine, distincts), enchaînés sans pause, **une seule vie**, **chrono total**, top 20 local conservé dans la sauvegarde, succès spécial « Sans une Seule Chute » pour un Marathon terminé sans mourir.
- **Récompenses** : 6 nouveaux succès (`world_inverse`, `inverse_master`, `regisseur`, `marathon_clean`, `marathon_three`, `atelier_tester`) → **52 succès** ; 2 cosmétiques (« Aile d'Engrenage » et « Traînée de Temps ») → **44 cosmétiques** ; cibles 37 niveaux / 111 étoiles / 111 fragments.
- **Compatibilité** : sauvegardes v2.1 relues sans perte (niveaux, succès, cosmétiques, records, fantômes) ; 33 niveaux historiques, 4 Gardiens, 29 miroirs, marée, rebond et fantômes inchangés.
- **Performance 3D** (Three.js, Chromium headless SwiftShader, 1440×900, `artifacts/perf.json`) : plafond inchangé **40 appels de dessin / 90 000 triangles / 3 lumières**. High : l34 33 calls / 24 054 tris, l35 34 / 24 082, l36 33 / 24 434, l37 38 / 26 902, boss5 31 / 23 874, Atelier ex04 31 / 9 232 ; max global high 40 calls (l32) / 67 788 tris (endless). Low : max low 40 calls / 20 178 tris. **Duo** : écran partagé 26 / 28 / 34 calls et 15 744 / 16 212 / 18 288 tris (l01, l14, l37), même écran 29 calls / 11 182 tris (l14). **L'Épreuve** : 35 / 33 / 31 calls et 49 262 / 48 430 / 47 334 tris (vagues 1, 8, 17). **Musée** : 21 calls / 10 582 tris. Tous les profils restent sous le plafond.
- **Vérifications** : `npx tsc --noEmit` et `npx vite build` verts ; **Vitest 9 fichiers, 135 tests verts** (dont 16 nouveaux dans `tests/v22.test.ts` : éditeur, code import/export, 20 exemples joués par le bot, temps inversé, Régisseur, Marathon, budget, compatibilité) ; **Playwright local et déployé : 151 vérifications**, éditeur à la souris et au doigt compris.

## 0. Nouveautés de la version 2.3 « Le Duo, L'Épreuve et Le Musée »

- **Mode Duo local** : deux joueurs sur le même écran, sur n'importe lequel des **37 niveaux existants** sans modifier un seul niveau. Deux dispositions : **écran partagé horizontal** (chacun sa vue, son Lumen et sa couleur — or/rose pour le joueur 1, azur/argent pour le joueur 2) ou **même écran** (les deux Lumens courent côte à côte dans la même scène). Contrôles : **J1 ZQSD + Espace** (Z saut, Espace élan), **J2 Flèches + Entrée** (↑ saut, Entrée élan) ; sur tablette, **deux zones tactiles** distinctes (4 boutons chacune, gauche/droite pour J1, droite pour J2). Règles : **3 vies communes** (une chute non rattrapée coûte un point), **sauvetage en plein vol** (toucher l'autre Lumen en l'air le relance sans perdre de vie), **compteur de sauvetages** affiché dans le HUD, résultat détaillé (sauvetages, vies communes, chutes). Terminer un niveau débloque l'**Aile de Duo**.
- **L'Épreuve** : une arène sans fin générée par vagues d'obstacles **calées sur le tempo (138 BPM, 8 temps par vague, 3 vagues par palier, 5 paliers)**. La difficulté monte par palier (multiplicateur de score **×1 → ×1,25 → ×1,5 → ×1,8 → ×2,2**), des **bonus à ramasser** (fragments, éclats, fleurs, cruches) parsèment l'arène, et la mort est **définitive** (une seule vie). **Classement local des 20 meilleurs scores** avec la vague atteinte, le palier et la date, conservé dans la sauvegarde ; 5 paliers de difficulté nommés.
- **Le Musée de VELUM** : une vraie salle dans les menus (entrée dédiée dans la navigation), **belle, sobre et rapide** (ouverture < 1 s mesurée). Quatre salles : **Cosmétiques** (les **46** apparences/traînées/particules/palettes/victoires avec leur description, leur état et leur condition), **Carnet de concepts** (les **9 mondes** et les **5 Gardiens** avec **illustrations vectorielles SVG** générées par le code et texte de création), **Musiques** (les **43 pistes** écoutables avec nom, BPM et monde d'origine), **Succès** (les **58 succès** consultables avec progression). Chaque visite compte (`museumVisits`) et débloque la **Traînée de Musée** et le succès **Visiteur**.
- **La Chronique de Lumen** : **12 fragments narratifs** débloqués avec les étoiles (seuils 0, 6, 12, 20, 28, 38, 48, 58, 70, 82, 94, 106) qui racontent qui est Lumen et pourquoi il court, plus un **épilogue final « La Cinquième Aiguille »** gardé par les **5 Gardiens** battus. Tous les textes existent en **français et en anglais** (sélecteur FR/EN dans l'écran Récit), en plus des 10 fragments historiques conservés.
- **Récompenses** : **6 nouveaux succès** (`duo_ecran`, `duo_sauveur`, `epreuve_palier`, `epreuve_score`, `musee_visiteur`, `cinq_aiguilles`) → **58 succès** ; **2 nouveaux cosmétiques** (« Aile de Duo » apparence, « Traînée de Musée » traînée) → **46 cosmétiques**. Aucun succès, cosmétique, niveau, monde, musique ou texte existant supprimé.
- **Compatibilité** : sauvegardes v2.2 relues sans perte (niveaux, étoiles, records, succès, cosmétiques, Marathon, Atelier, fantômes, Récit) ; les nouveaux champs (Épreuve, compteurs Duo/Épreuve/Musée, fragments de la Chronique) sont ajoutés avec des valeurs par défaut sûres.
- **Performance 3D** (Three.js, Chromium headless SwiftShader, 1440×900, `artifacts/perf.json`) : plafond inchangé **40 appels de dessin / 90 000 triangles / 3 lumières**. En Duo, le décor est allégé (étoiles, contours et particules coupés, sol en un seul lot, arches et tours seules, faisceau d'arrivée masqué) et en écran partagé chaque moitié garde le corps, la tête et les ailes du Lumen : **26 à 34 appels de dessin / 15 744 à 18 288 triangles** mesurés sur les 3 niveaux Duo (l01, l14, l37), **29 appels / 11 182 triangles** en co-op (l14), **31 à 35 appels / 47 334 à 49 262 triangles** sur L'Épreuve aux 3 paliers, **21 appels / 10 582 triangles** sur le Musée. Maximum toutes scènes : **40 appels de dessin / 67 788 triangles / 3 lumières**.
- **Vérifications** : `npx tsc --noEmit`, `npx vite build` verts ; **Vitest 10 fichiers, 154 tests verts** (dont **19 nouveaux** dans `tests/v23.test.ts` : Duo sur les 37 niveaux, sauvetage, vies communes, contrôles des deux joueurs, Épreuve, Musée, Chronique FR/EN, épilogue, 58 succès / 46 cosmétiques, compatibilité v2.2, budget) ; **Playwright local et déployé : 194 vérifications vertes** sur `https://aless-m28.github.io/GD/` comme en local (151 historiques + 43 v2.3 : Duo clavier P1/P2, sauvetage, vies, co-op, tablette au doigt, Épreuve et paliers, Musée 46 cosmétiques / 9 mondes / 5 Gardiens / 43 musiques / 58 succès, Chronique FR/EN, épilogue, 37 niveaux, 5 Gardiens, Atelier, Marathon, sauvegardes v2.2), captures ordinateur et téléphone dans `artifacts/`.

## 1. Concept et direction artistique

Tu incarnes **Lumen**, un souffle de lumière éveillé dans une architecture impossible. À travers **quinze mondes oniriques** — jusqu'au Théâtre des Heures, ses Gardiens, aux **Jardins Suspendus** à trois couloirs et aux **Cristaux** —, chaque saut, chaque élan et chaque voile se pose sur la pulsation de la musique. Les niveaux sont faits main, la musique est composée en direct par le moteur Web Audio, et les décors réagissent au tempo.

La direction artistique est unique et cohérente : **architecture onirique et impossible en vraie 3D**. Le chemin serpente dans un monde de profondeur : arches, escaliers flottants, tours, anneaux géants, îlots suspendus, brouillard exponentiel et halos additifs ; Lumen est un modèle 3D (corps lumineux, ailes articulées, halo, traînée en ruban, ombre portée) animé en course, saut, double saut, élan et mort ; les obstacles sont des volumes lisibles à code couleur (haies rouges infranchissables, ronces à pointes, orbes, fragments octaédriques) avec contours nets ; l'interface reste en DOM au-dessus de la scène (aucun texte flottant dans le monde 3D), avec transitions de caméra à l'entrée en jeu et écran de fin où la caméra orbite autour de Lumen.

Le jeu n'est pas un clone de Geometry Dash : le personnage est Lumen (un esprit ailé lumineux), les mécaniques sont propres au jeu (double souffle, élan, voile de phase, marée haute, souffles temporaires, courants ascendants, fleur de rappel, chronostase) et il n'existe ni cube ni portail.

---

## 2. Contrôles

Les lettres désignent les **touches physiques** (positions d'un clavier QWERTY). Sur un clavier AZERTY : `A`/`D` se trouvent sur les touches marquées Q/D, `W` sur Z, et la Chronostase (`Q` physique) sur la touche A.

| Action | Clavier | Souris | Tactile |
| --- | --- | --- | --- |
| Courir à gauche / à droite | `A` / `D` ou `←` / `→` | — | boutons `◀` `▶` |
| Sauter (maintenir = saut plus haut) | `Espace`, `W`, `↑` | clic gauche sur la scène | bouton `SAUT` |
| Changer de couloir (niveaux 28–29 uniquement) | `↑` / `↓` en jeu (remplace saut/voile sur ces deux niveaux) | — | glissement vertical sur la scène ou boutons `Gauche` / `Droite` |
| Double saut | nouvel appui en l'air | nouvel appui en l'air | nouvel appui en l'air |
| Élan (dash) | `Maj` ou `K` | clic droit sur la scène | bouton `ÉLAN` |
| Voile (changement de phase) | `E`, `S` ou `↓` (hors niveaux à couloirs) | — | bouton `VOILE` |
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
- **Marée** *(nouveau, monde VIII)* : sur les niveaux 30 à 33, l'eau monte et redescend **selon la musique** (cycle calé sur les temps : basse à l'entrée, haute quatre temps plus tard) et engloutit Lumen au-delà d'une ligne d'eau mortelle ; il faut courir vers le haut du niveau, sur des **dalles flottantes** qui montent et descendent au rythme des vagues. Le rendu 3D ajoute une surface d'eau animée par shader (vagues, reflets, écume) dont la hauteur suit la marée.
- **Rebond** *(nouveau, monde VIII, niveaux nouveaux seulement)* : charger un **mur de tuiles** à pleine course renvoie Lumen **plus haut et plus vite dans l'autre sens** (vitesse horizontale inversée et boostée, impulsion verticale, double saut et élan restaurés). Les murs de rebond portent des **ronces** sur leur dessus : on ne les franchit qu'en rebondissant, ou en sautant depuis une corniche avec assez d'élan. Les 29 niveaux historiques n'en contiennent aucun.
- **Couloirs 3D** *(nouveau, monde VII)* : sur les niveaux 28 et 29, la piste s'ouvre en **trois couloirs** — gauche, centre, droite — que Lumen change avec `↑` / `↓` ou un glissement vertical (boutons tactiles `Gauche` / `Droite`). Les haies de lumière occupent un ou deux couloirs et ne peuvent pas être sautées : il faut se décaler ; les ronces de couloir se sautent ou s'évitent. Le changement est instantané avec un court délai anti-rebond de 0,12 s, borné aux trois couloirs. La simulation reste sur le même plan 2D : un couloir n'est qu'un décalage de profondeur, sans aucun effet sur la physique. Les 27 niveaux historiques restent en **couloir unique** (aucun niveau déjà joué n'est modifié ni surprenant sans avertissement) ; le didacticiel du niveau 28 explique les couloirs.
- **Fragments d'aurore** : trois éclats cachés par niveau de campagne, à cueillir en suivant le tracé du bot.

La physique tourne à **120 Hz** en pas fixes déterministes : saut, gravité, dash, collisions AABB avec les ronces, plateformes, vides, couloirs et zones de fin. La mort relance immédiatement au dernier point sûr (ou au jalon en entraînement). Le rendu 3D lit l'état de simulation sans jamais le modifier.

---

## 4. Mondes et campagne

La campagne compte **61 niveaux faits main**, répartis dans **15 mondes** à l'identité visuelle, sonore et mécanique propre. Le monde VI, **Le Théâtre des Heures**, introduit progressivement la Rature (niveau 22) puis l'Écho (niveau 23) et se termine par deux niveaux Master à la séquence de fin exigeante et juste (26 et 27). Le monde VII, **Les Jardins Suspendus** (v2.0), rassemble les deux premiers niveaux à trois couloirs : « Les Jardins Suspendus » (28, Hard, 148 BPM) et « La Cime des Jardins » (29, Master, 168 BPM), chacun avec sa musique originale. Ses haies de lumière et ses ronces de couloir poussent la mécanique des trois voies au maximum. Le monde VIII, **La Mer Sans Fond** (v2.1), ajoute quatre niveaux : « Les Premières Lames » (30, Hard), « Le Ressac » (31, Hard), « Les Cités Englouties » (32, Master) et « La Baleine des Marées » (33, Master), chacun avec sa musique originale ; la Marée et le Rebond y sont introduits progressivement, et ces quatre niveaux sont hors Miroir (les 29 niveaux Miroir historiques restent inchangés).

| Monde | Nom | Difficulté | Niveaux |
| --- | --- | --- | --- |
| I | L'Atelier des Aubes | Easy | 01–04 |
| II | Le Jardin des Marées | Normal | 05–08 |
| III | La Bibliothèque des Échos | Normal → Hard | 09–12 |
| IV | L'Horloge de Verre | Hard → Expert | 13–16 |
| V | Le Cœur du Zénith | Expert → Master | 17–21 |
| VI | Le Théâtre des Heures | Normal → Master | 22–27 |
| VII | Les Jardins Suspendus | Hard → Master | 28–29 |
| VIII | La Mer Sans Fond | Hard → Master | 30–33 |
| IX | L'Horloge Inverse | Hard → Master | 34–37 |
| X | Les Fondations | Hard → Master | 38–41 |
| XI | Les Serres de Verre | Hard → Master | 42–45 |
| XII | Les Aiguilles | Hard → Master | 46–49 |
| XIII | Les Échos | Hard → Master | 50–53 |
| XIV | Les Marées | Hard → Master | 54–57 |
| XV | Les Cristaux | Hard → Master | 58–61 |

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
| 28 | Les Jardins Suspendus | Les Jardins Suspendus | Hard | 148 | Les Jardins Suspendus | 49,2 s |
| 29 | La Cime des Jardins | Les Jardins Suspendus | Master | 168 | La Cime des Jardins | 46,2 s |
| 30 | Les Premières Lames | La Mer Sans Fond | Hard | 150 | Marées Hautes | 46,2 s |
| 31 | Le Ressac | La Mer Sans Fond | Hard | 150 | Le Ressac | 47,8 s |
| 32 | Les Cités Englouties | La Mer Sans Fond | Master | 156 | Les Cités Englouties | 49,9 s |
| 33 | La Baleine des Marées | La Mer Sans Fond | Master | 156 | La Baleine des Marées | 54,5 s |
| 54 | Le Ressac | Les Marées | Hard | 152 | Ressac des Marées | 44,6 s |
| 55 | L’Écume | Les Marées | Hard | 158 | Écume | 46,5 s |
| 56 | La Lame | Les Marées | Master | 164 | Lame | 47,1 s |
| 57 | Le Grand Reflux | Les Marées | Master | 170 | Reflux | 48,6 s |
| 58 | Le Seuil de Quartz | Les Cristaux | Hard | 172 | Réfraction | 35,0 s |
| 59 | La Galerie de Verre | Les Cristaux | Hard | 176 | Spectre | 36,2 s |
| 60 | Le Cœur de Prisme | Les Cristaux | Master | 180 | Éclat Blanc | 37,4 s |
| 61 | La Couronne d’Éclats | Les Cristaux | Master | 184 | Couronne de Cristal | 40,0 s |

Le niveau suivant se déverrouille dès que le précédent est terminé ; chaque niveau reste rejouable pour améliorer temps, score, précision et fragments.

### Les onze Gardiens des Heures (niveaux de boss musicaux)

Quatre niveaux de boss s'ouvrent depuis l'onglet **Gardiens des Heures** (et depuis la carte de leur monde) : le Gardien I se déverrouille en terminant « La Scène Avance » (24), les suivants en vaincant le précédent ; la Baleine des Marées se déverrouille après le Gardien III. Chaque boss est une entité qui attaque **en rythme** : colonnes de lumière (`strike`) et notes noires basses (`note`) télégraphiées une mesure (4 temps) à l'avance, avec une fenêtre active de 0,9 temps. Les mesures 4/4 changent de phrase à chaque phase ; **trois phases / trois paliers de santé** à briser en atteignant le cœur de la scène. Une chute relance **au début de la phase en cours**, pas du combat. Chaque Gardien possède sa piste dédiée, synchronisée sur son tempo, avec montées et fill de transition.

| Gardien | Niveau | Difficulté | BPM | Piste dédiée | Phases |
| --- | --- | --- | --- | --- | --- |
| I | Le Métronome | Expert | 150 | Le Métronome | I. Andante · II. Allegro · III. Presto |
| II | La Cantatrice des Cendres | Expert | 142 | La Cantatrice des Cendres | I. Le Chant des Cendres · II. L'Air Brûlant · III. Le Grand Trille |
| III | L'Horloger Noir | Master | 160 | L'Horloger Noir | I. Les Aiguilles · II. Le Contretemps · III. La Dernière Seconde |
| IV | La Baleine des Marées | Master | 156 | La Baleine des Marées | I. Les Lames · II. Le Raz-de-Marée · III. Le Chant des Abysses |
| X | La Vague | Master | 176 | La Vague | I. Le Ressac · II. L’Écume · III. La Déferlante |
| XI | Le Prisme | Master | 182 | Le Prisme | I. La Réfraction · II. Le Spectre · III. L’Éclat Blanc |

**La Baleine des Marées** (v2.1) est un combat **en trois couloirs** : la Baleine change de couloir et envoie des **vagues à esquiver en rythme** — vagues basses à sauter (`wave`), lames hautes infranchissables d'un saut qu'il faut laisser passer en changeant de couloir (télégraphiées à l'avance). La phase I n'envoie que des vagues basses, la phase II alterne lames hautes et vagues basses, et la phase III (difficile mais prévisible) répète une boucle de huit temps : lame sur deux couloirs, vague basse, lame sur les deux autres couloirs, vague basse. Le cœur de la Baleine se décale dans le couloir visé pour rester lisible.

**Le Prisme** (v2.9) découpe le sol en **faisceaux de lumière** (`beam`) : faisceaux bas à sauter, faisceaux hauts à laisser passer en changeant de couloir (télégraphiés à l’avance). La phase I n’envoie que des faisceaux bas (7), la phase II alterne hauts et bas (12) et la phase III enchaîne 20 faisceaux. Le rendu 3D montre des colonnes de lumière verticales (hautes) ou des éclats rasant le sol (bas).

---

## 5. Modes de jeu

- **Campagne** : 61 niveaux, progression par mondes, 3 étoiles par niveau (terminer, cueillir les 3 fragments, terminer sans chute), rang S/A/B/C selon étoiles et précision rythmique.
- **Entraînement (Practice)** : tous les niveaux terminés (ou débloqués) ; pose de **jalons** (`C` ou bouton) pour reprendre à l'endroit choisi, **ralenti** activable, aucun record comptabilisé. On peut passer en entraînement depuis la pause de n'importe quelle course.
- **Mode Endless** : course générée à partir de 18 motifs faits main, à difficulté croissante sur **5 paliers** (Hall des Murmures, Galerie des Souffles, Nef des Marées, Chœur des Aiguilles, Cœur du Zénith), avec 3 vies, Chronostase et fragments. Records de distance et de score.
- **Contre-la-montre (Time Attack)** : les 61 niveaux de campagne, débloqués niveau par niveau une fois ceux-ci terminés. Médailles **or** (temps ≤ seuil), **argent** (≤ seuil × 1,15 + 0,4 s), **bronze** (terminé), records de temps.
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
- **Mode Miroir** : les **29 niveaux historiques** (le monde VIII en est exclu, ses mécaniques de Marée et de Rebond n'ayant pas de reflet) rejouables **inversés** — décor et obstacles réfléchis, **couloirs inversés (gauche ↔ droite)**, cues ré-ancrés, diapasons ré-accordés, rideaux d'écho re-temporisés, même musique et mêmes règles ; le tout fonctionne à l'identique dans le rendu 3D. Records, étoiles et fragments propres au miroir, et **3 succès** dédiés.
- **Mode Fantôme** *(nouveau, v2.1)* : chaque niveau garde le **meilleur temps** et le **meilleur parcours** du joueur ; un **fantôme semi-transparent** rejoue ce parcours en course, en parallèle de Lumen. Une bascule **Mode Fantôme** dans les Options l'active ou le coupe. Les fantômes viennent **uniquement de la sauvegarde locale** (aucun serveur, rien en ligne) ; battre son fantôme est compté dans les statistiques (`ghostsBeaten`) et alimente le succès des trois fantômes battus.
- **Mode Chrono** : meilleur temps par niveau **et par monde** (somme des meilleurs temps), avec les mêmes médailles d'or / argent / bronze. Un monde est **bouclé** quand tous ses niveaux ont leur médaille d'or ; boucler les 5 premiers mondes décerne le **Sceau des Cinq Mondes** (les mondes VI, VII et VIII sont des bonus hors sceau).
- **Mode Miroir et Chrono en 3D** : mêmes règles, mêmes records, même rendu WebGL (le décor reflété est reconstruit en 3D).
- **Gardiens des Heures** : les 11 niveaux de boss musicaux décrits plus haut, avec monument 3D animé (cœur et anneau du Gardien, attaques télégraphiées en volumes).
- **Course aux échos** *(v2.7)* : un seul niveau (« Les Échos », 50), l'**écho fantôme** du meilleur run qui court avec Lumen, l'**écart affiché en temps réel** dans le HUD (`[data-hud="course"]`, ex. `+0,42 s` / `−0,42 s`), **top 20 local** hors ligne, succès dédiés. Accessible sans verrou de campagne.
- **Atelier libre** *(v2.9)* : éditeur séparé de l’Atelier classique. On y pose blocs, pièges, **cristaux** (`C`) et **marqueurs de rythme** (`M`), on règle nom, tempo, piste et monde, on **teste tout de suite** le niveau, on l’**enregistre en local** (`save.libreLevels`, hors ligne) et on l’**exporte / importe par un code texte `VLM9-`** partageable sans compte ; les codes `VLM3-` et `VLM2-` restent acceptés.
- **Marathon** *(v2.8)* : **5 niveaux tirés au sort** (graine déterministe, triés par difficulté croissante), enchaînés sans pause avec **une seule vie** et un **chrono total** ; la moindre chute arrête le run ; **top 20 local** hors ligne, graine enregistrée, succès dédiés. Redémarrage immédiat au début du niveau suivant.

Chaque mode se lance depuis l'écran **Modes** et possède son propre HUD (titre, progression, chrono, fragments, vies, palier, contrat…).

---

## 6. Musique et sons

**73 pistes originales** sont synthétisées en direct par le moteur Web Audio (aucun fichier audio, aucune musique protégée) : le thème du Vestibule, une piste par seuil de campagne (dont `refraction`, `spectre`, `eclat_blanc`, `couronne_cristal` pour Les Cristaux, à 172 / 176 / 180 / 184 BPM), les thèmes dédiés des onze Gardiens (dont `le_prisme`, 182 BPM), `La Course sans Fin` (Mode Endless) et `Le Journal du Jour` (Rituel du jour). Les thèmes de boss utilisent les percussions `boss` : phrase de 8 mesures, montée aux mesures 4–6, sommet 6–7, fill de transition.

Chaque piste a son tempo (100 à 184 BPM), ses nappes, basses, arpèges, percussions et cuivres de synthèse. La grille rythmique d'un niveau est calée sur son BPM : la distance entre deux temps vaut `380 × 60 / BPM` pixels, et les motifs sont posés sur cette grille. Les décors, la parallaxe et les halos pulsent sur le tempo. Les effets sonores (saut, double saut, élan, voile, chronostase, fragment, chute, victoire, succès, interface) sont eux aussi synthétisés. Les volumes **Musique** et **Effets** se règlent séparément (0–100 %).

---

## 6 bis. Récit

Une campagne narrative courte entièrement en français, intégrée au menu (tuile **Récit**, entrée dédiée dans la navigation) et aux transitions : **10 fragments** de texte (Prologue « Le Seuil », 8 chapitres entre les mondes et l'Épilogue « Quand le Rideau Tombe ») se débloquent en avançant dans la campagne et en vaincant les Gardiens. Un fragment débloqué s'ouvre automatiquement à la fin de la course suivante (ou depuis l'écran Récit) et est marqué lu. Deux personnages secondaires accompagnent Lumen : **Plume**, la grue de papier qui souffle sur les seuils, et **le Régisseur des Heures**, maître de scène du Théâtre. La lecture est enregistrée dans la sauvegarde. La **Chronique de Lumen** (v2.3) ajoute 12 fragments débloqués par les étoiles et un épilogue final gardé par les cinq Gardiens, en français et en anglais.

---

## 7. Progression, succès et cosmétiques

- **Score** : base selon la difficulté, bonus fragments, précision rythmique, temps, sans-faute et combo.
- **Étoiles** : **183** au total (3 par niveau de campagne, 61 niveaux). En Miroir, mêmes règles dans une table de records séparée.
- **Fragments d'aurore** : **183** au total, 3 par niveau, cachés hors du trajet direct.
- **Précision rythmique** : pourcentage d'actions (sauts, élans, voiles) posées dans la fenêtre du tempo.
- **Records personnels** : meilleur score, meilleur temps, meilleure précision, meilleur pourcentage, combo max, nombre de réussites et de chutes, par niveau et par mode.
- **Statistiques étendues** : 20 cartes (temps de jeu, niveaux 33, étoiles /99, fragments /99, **fantômes battus**, **rebonds**, combo, score cumulé, Endless, Contre-la-montre /29, Mode Chrono et Sceau des Cinq Mondes, Mode Miroir, Gardiens des Heures, Défis, Rituels, **Ratures** et murs effacés, **Échos**, Récit, sauts, chutes, chronostase, succès) + progression par monde (8) et par difficulté.
- **99 succès** (8 nouveaux en v2.9 : `world_cristaux`, `cristaux_master`, `cristaux_bris`, `cristaux_danse`, `le_prisme`, `libre_test`, `libre_partage`, `libre_import` ; cibles 61 niveaux / 183 étoiles / 183 fragments ; en v2.8 : `world_marees`, `marees_master`, `marees_plongee`, `marees_glisse`, `la_vague`, `marathon_cinq`, `marathon_deux`, `marathon_souverain` ; cibles 57 niveaux / 171 étoiles / 171 fragments) — historique : 46 succès (41 conservés + 5 nouveaux v2.1) : les mêmes qu'en v2.0, avec des cibles mises à jour pour la campagne étendue (`all_levels` 33 niveaux, `shards_all` et `stars_all` 99) ; aucun succès retiré, aucune sauvegarde existante n'est invalidée. Les 5 nouveaux : `world_mer` (les 4 niveaux du monde VIII terminés), `mer_hard` (les deux niveaux Hard 30 et 31 terminés), `baleine` (La Baleine des Marées vaincue), `rebond_ten` (10 rebonds sur les murs de tuiles), `ghost_three` (3 fantômes battus). Les 41 conservés : les 30 d'origine (premiers pas, chaque monde terminé, 10 et 21 niveaux, sans-faute, fragments, étoiles, combo, métronome, chronos et médailles d'or, défis, Endless, rituels, renaissances, temps de jeu) et les 11 de la v1.1 : `world_theatre` (monde VI terminé), `boss_first` (premier Gardien vaincu), `boss_all` (les trois Gardiens), `rewrite_ten` (10 Ratures), `echo_ten` (10 Échos), `chrono_world` (un monde bouclé en or), `chrono_seal` (**Sceau des Cinq Mondes**), `story_all` (10 fragments lus), `mirror_first`, `mirror_perfect` (un reflet 3 étoiles), `mirror_all` (27 reflets).
- **94 cosmétiques** (8 nouveaux en v2.9 : `peau_cristal`, `aile_prisme`, `faisceau`, `eclat_cristal`, `mille_eclats`, `faisceaux`, `quartz`, `grand_prisme` ; 27 apparences, 22 traînées, 19 particules, 14 palettes, 12 animations de victoire ; en v2.8 : `peau_maree`, `aile_vague`, `glisse`, `marathon`, `embruns`, `bulles`, `marees`, `deferlante` ; 25 apparences, 20 traînées, 17 particules, 13 palettes, 11 animations de victoire) — historique : 42 cosmétiques (36 conservés + 6 nouveaux v2.1) : 13 apparences (Lumen, Aurore, Sylve, Encre, Prisme, Zénith, Chroniqueur, Veilleur, Régisseur, Gardien, Écho, **Ondine** — aile aquatique, **Spectre**), 8 traînées (Comète, Soie, Pluie d'Or, Givre, Constellation, Plume, Ruban, **Eau** — traînée d'eau), 7 particules (Poussière d'Aube, Lucioles, Cristaux, Braises, Confettis, Sablier, **Écume**), 8 palettes (Aube, Marée, Glyphe, Verre, Éclipse, Théâtre, Miroir, **Abysses**) et 6 animations de victoire (Éclosion, Constellation, Marée, Apothéose, Rideau, **Vague**).

Tout se gagne en jouant : aucun achat, aucune monnaie, aucune publicité.

---

## 8. Sauvegarde

- Sauvegarde automatique dans **LocalStorage** (clé `velum.save.v1`), avec repli mémoire si LocalStorage est indisponible.
- Contenu additif (version 1 conservée, les anciennes sauvegardes restent valides) : progression des niveaux, modes, succès, cosmétiques, réglages, statistiques, rituels du jour, plus les records **Miroir**, les **Gardiens** vaincus, les fragments du **Récit** lus et les compteurs ratures / échos / murs effacés / courses miroir / courses boss. La v2.1 ajoute, tous optionnels et normalisés : le **fantôme** local de chaque niveau (`time`, échantillons `x` / `y` / couloir), le réglage `ghost` (activé par défaut), les compteurs `ghostsBeaten` et `rebounds`. Une sauvegarde v2.0 se recharge telle quelle, conserve ses records, cosmétiques et succès ; le monde VIII s'ouvre naturellement après le niveau 29 (et la Baleine après le Gardien III).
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
npm test             # suite Vitest (bot, physique, modes, sauvegarde, contenu, v1.1 à v2.8)
npm run test:e2e     # vérification navigateur Playwright, WebGL SwiftShader inclus (nécessite un serveur sur BASE_URL)
npm run test:perf    # mesures de temps de frame + budget 3D par niveau, Duo, Épreuve et Musée (BASE_URL)
```

Pour la vérification de bout en bout :

```bash
npx playwright install chromium
npm run build && npm run preview &          # ou : npm run dev
BASE_URL=http://127.0.0.1:4173 npm run test:e2e
```

Le script `scripts/e2e.mjs` teste Chromium sur trois formats : **bureau 1440×900**, **tablette 820×1180 tactile** et **mobile 390×844 tactile** (accueil, jeu, pause, campagne, modes dont Chrono / Miroir / Gardiens, entraînement, personnalisation, succès, statistiques, réglages, Récit, export/import, une sauvegarde complète de démonstration avec HUD de boss et niveau miroir, rechargement, reset), et vérifie en plus la 3D sur une page `?debug=1` : moteur WebGL Three.js actif, canvas WebGL réel, budget de rendu sur l'accueil, une course classique et le niveau 28 à trois couloirs, changement de couloir au clavier (`↑` / `↓`), écran de fin en orbite 3D. La section **v2.1** contrôle le monde VIII (4 niveaux, eau/marée, budget), le **Rebond** (Lumen renvoyé dans l'autre sens), la **Baleine des Marées** (HUD à 3 paliers, 3 couloirs, budget), le **Mode Fantôme** (bascule Options, fantôme visible / masqué, budget), la qualité `low`, les 4 Gardiens, les 46 succès et les 29 miroirs, avec zéro erreur console. Le lancement ajoute `--use-angle=swiftshader --enable-unsafe-swiftshader --enable-webgl --ignore-gpu-blocklist` pour donner un contexte WebGL2 réel à Chromium sans GPU. Il accepte `PW_CHANNEL=chromium-headless-shell` ou `PW_EXECUTABLE=/chemin/chrome` pour un Chromium allégé. Les captures (dont `desktop-3d-menu.png`, `desktop-3d-course.png`, `desktop-3d-jardins.png`, `desktop-3d-resultat.png`, `desktop-v21-mer.png`, `desktop-v21-rebond.png`, `desktop-v21-baleine.png`, `desktop-v21-fantome.png`) sont écrites dans `artifacts/` (ignoré par Git).

Le script `scripts/perf.mjs` ouvre le site avec `?debug=1` (hook de test `window.__velum`), force le profil **haute qualité** et échantillonne les intervalles `requestAnimationFrame` réels (`performance.now`) sur les **57 niveaux**, le mode Endless, les **10 Gardiens**, un miroir, l'Atelier, le Duo, L'Épreuve et le Musée, en maintenant la course, puis refait une passe **basse qualité (`low`)** sur 40 scènes (dont l54–l57 et La Vague). Pour chaque scène il relève aussi le budget 3D réel de la dernière image (`getStats()` : appels de dessin, triangles, lumières, voies). Deux fenêtres sont prises par scène et la plus calme est retenue ; le résultat est écrit dans `artifacts/perf.json` (**115 scènes**, bloc `v28` pour les 4 niveaux des Marées et La Vague en `high` et `low`). **Chiffres mesurés (Chromium headless, WebGL logiciel SwiftShader, sans GPU, machine partagée)** : profil `high` : **36 appels de dessin au maximum**, **62 280 triangles au maximum**, **3 lumières** ; profil `low` : **39 appels de dessin au maximum**, **25 130 triangles au maximum**, **3 lumières**. Nouveaux niveaux (high / low) : l54 14 calls / 18 080 tris (26 / 13 612), l55 14 / 18 124 (26 / 14 128), l56 15 / 18 600 (26 / 9 984), l57 15 / 18 756 (25 / 9 368), La Vague 14 / 20 556 (12 / 7 420). Tous les profils restent sous le plafond de **40 appels de dessin en jeu / 90 000 triangles / 3 lumières**. Les temps de frame mesurés dans cet environnement **sans GPU** (rasterisation logicielle SwiftShader sur CPU partagé) ne sont **pas représentatifs d'une carte graphique** : les p95 dépassent le seuil de 100 ms sur les 115 scènes et le script signale `PERF FAILED` sur ce seul critère de fps (échantillon 700 ms), sans dépassement de budget 3D. La cible de 60 ips sur un PC normal n'a pas pu être mesurée ici (voir « Limites de vérification »).

---

## 10. Tests et vérifications

- **Bot de parcours** (`src/game/bot.ts`) : il joue avec la vraie physique, aux mêmes pas de temps que le jeu, en suivant les indications de tempo de chaque niveau (il gère la Rature, les couloirs, les barrières d’écho et la marée). Utilisé par les tests, il termine **les 57 niveaux de campagne** (ratures, échos, rebonds, dalles flottantes et zones de marée compris) en cueillant **les 3 fragments**, avec **0 chute** et sous le seuil d’or, **les 10 Gardiens** (trois paliers brisés, 0 chute, vagues et reflets compris), **les 29 niveaux miroirs** (0 chute, couloirs inversés compris), ainsi que les 8 défis, 9 graines Endless, 6 dates de Rituel du jour et le Marathon (5 niveaux à difficulté croissante).
- **Vitest** — **15 fichiers, 253 tests verts** : campagne (bot, métadonnées), modes (défis, Endless, rituels), simulation (physique, collisions, marée, chronostase, étoiles), sauvegarde (normalisation, import/export, réconciliation, statistiques), contenu (pistes, mondes, succès, cosmétiques), et les suites dédiées `v11` à `v27`, plus `tests/v28.test.ts` (18 tests : monde XIV, identité visuelle et pistes, bot sur l54–l57, marée non létale et compteurs, bot et déblocage de La Vague, Marathon déterministe à difficulté croissante et top 20, 91 succès / 86 cosmétiques, Musée 14 / 10 / 24 / 68, compatibilité v2.7, budget 3D).
- **Playwright** (`scripts/e2e.mjs`) : vérifications sur bureau, tablette et mobile (clavier + pointeur tactile, absence de débordement horizontal, modes, HUD de boss, Récit et Chronique chargés à la demande, sauvegarde, import/export, reset, 3D WebGL réelle, budgets) et une section par version, dont **v2.9 (`v29cristaux`, 32 vérifications)** : accueil (61 niveaux, 183 fragments, 73 pistes, 99 succès, 94 cosmétiques, 15 mondes, 11 tuiles), campagne (15 onglets, monde XV, 4 niveaux 58–61, onze Gardiens), les niveaux 58 et 59 en jeu (cristaux, HUD cristal, budget 3D), Le Prisme (3 phases, 39 faisceaux 7/12/20, 182 BPM, piste dédiée, budget, victoire + succès + 3 cosmétiques), Atelier libre (16 outils, pose souris cristal + marqueur, nom/tempo/piste, export VLM9- 201 caractères, partage, persistance après rechargement, import VLM9-, test immédiat, résultat et retour, succès), Musée (94 / 26 / 73 / 99, monde XV, Le Prisme, roman XV), zéro erreur console — et toujours **v2.8 (`v28marees`, 22 vérifications)**. Suite complète sur le site déployé : **330 vérifications**.
- **Performance** (`scripts/perf.mjs`) : mesures réelles de temps de frame et de budget 3D sur les 61 niveaux + Endless + 11 Gardiens + miroir + Atelier + Duo + L'Épreuve + Musée en `high`, et 45 scènes en `low` (dont l58–l61 et boss11) ; `artifacts/perf.json` contient 125 scènes, dont le bloc `v29` (les 4 nouveaux niveaux et Le Prisme en high et low). Plafond mesuré : plafond **36 appels de dessin / 60 582 triangles / 3 lumières** en `high` et **40 calls / 21 968 tris / 3 lumières** en `low` (≤ 40 calls, budget respecté). Nouveaux niveaux en `high` : l58 15 calls / 10 208 tris, l59 14 / 10 364, l60 14 / 10 812, l61 14 / 11 384, boss11 14 / 20 308 ; en `low` : l58 33 / 14 862, l59 27 / 13 026, l60 15 / 6 988, l61 9 / 2 012, boss11 14 / 7 722. Les p95 mesurés sous SwiftShader sans GPU dépassent le seuil de 100 ms : le script signale donc PERF FAILED sur ce seul critère de fps, non significatif ici (échantillon 700 ms).
- **Intégration continue** : le workflow GitHub Actions rejoue `npm test`, `npm run build` avant chaque déploiement.

### Limites de vérification

- La VM de développement et de test n'a **pas de GPU** : le WebGL est rendu par SwiftShader (CPU). Les appels de dessin, triangles, lumières et la qualité automatique sont mesurés réellement, mais les **60 ips sur un PC normal** n'ont pas pu être constatés ; les chiffres de fps en headless ne sont pas représentatifs d'une carte graphique.
- Les tests Playwright tournent sur Chromium headless avec WebGL logiciel ; le rendu 3D, la marée, les couloirs, l'écran de fin et l'absence d'erreur console y sont vérifiés, mais aucun test n'a été fait sur un vrai téléphone, une vraie tablette ou une carte graphique matérielle.
- Les musiques sont synthétisées par le code (Web Audio) et n'ont pas été écoutées à l'oreille : structure, tempos, gammes et notes sont vérifiés par le code et les tests.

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
│   │   └── tracks.ts           # 73 pistes originales : motifs, gammes, séquences
│   ├── game/
│   │   ├── types.ts            # types partagés, difficultés, mécaniques, état de course
│   │   ├── worlds.ts           # 8 thèmes de monde : palettes, décors, lumières
│   │   ├── builder.ts          # LevelBuilder : motifs posés sur la grille rythmique
│   │   ├── levels.ts           # 21 premiers niveaux + assemblage des 33
│   │   ├── levels_theatre.ts   # 6 niveaux du Théâtre des Heures (Rature, Écho)
│   │   ├── levels_jardins.ts   # 2 niveaux des Jardins Suspendus (3 couloirs, v2.0)
│   │   ├── levels_mer.ts       # 4 niveaux de la Mer Sans Fond (Marée, Rebond, v2.1)
│   │   ├── ghost.ts            # Mode Fantôme : échantillonnage, interpolation, normalisation (v2.1)
│   │   ├── bosses.ts           # 4 Gardiens musicaux : arènes, phases, attaques
│   │   ├── mirror.ts           # Mode Miroir : réflexion d'un niveau et ré-ancrage des cues
│   │   ├── story.ts            # Récit : 10 fragments, 2 personnages secondaires
│   │   ├── modes.ts            # Endless (18 motifs génératifs), Rituel du jour, 8 défis
│   │   ├── sim.ts              # physique 120 Hz, collisions, règles, score, étoiles
│   │   ├── bot.ts              # bot déterministe qui parcourt les niveaux
│   │   ├── input.ts            # clavier, souris, tactile multipoint
│   │   ├── renderer3d.ts       # rendu 3D Three.js/WebGL2 : scène, Lumen 3D, caméra, eau, fantôme, budget, stats (v2.1)
│   │   ├── renderer.ts         # rendu Canvas 2D : portrait, repli sans WebGL, thèmes
│   │   ├── progression.ts      # succès, cosmétiques, réconciliation des déblocages
│   │   └── save.ts             # LocalStorage, normalisation, export/import, records
│   ├── ui/
│   │   ├── app.ts              # contrôleur : écrans, HUD, pause, résultats, modales, audio
│   │   ├── icons.ts            # icônes SVG originales intégrées
│   │   └── victory.ts          # 5 animations de victoire procédurales sur canvas
├── tests/                      # suite Vitest (8 fichiers, 119 tests)
├── scripts/e2e.mjs             # vérification navigateur Playwright (E2E_NOTE vérifications)
├── scripts/perf.mjs            # temps de frame + budget 3D (33 niveaux, Endless, boss, miroir, passe low)
├── .github/workflows/deploy.yml# build, tests et déploiement GitHub Pages
└── vite.config.ts              # base: './' pour des chemins relatifs, Vitest
```

Le jeu sépare clairement : **données** (niveaux, boss, mondes, pistes, récit, succès, cosmétiques), **simulation** (déterministe 120 Hz, testable sans navigateur, sur le plan 2D d'origine), **rendu** (Three.js/WebGL2, sans logique de jeu ; Canvas 2D pour le portrait et le repli), **audio** (Web Audio), **entrées** et **interface** (DOM + icônes SVG). Aucune image bitmap ni modèle importé : Lumen, les décors, les particules, les halos, les Gardiens et les animations sont générés par code.

### Rendu 3D (v2.0) en détail

- **Projection** : `x` (pixels vers l'avant) → +X monde (100 px = 1 unité), la hauteur au-dessus du sol → +Y, le couloir (0/1/2) → décalage Z de −2 / 0 / +2 unités. Le chemin serpente via `z = 0,95·sin(0,27x) + 0,4·sin(0,12x+1,3)` ; le sol est découpé en tranches orientées selon la pente pour suivre la courbe.
- **Lumen 3D** : capsule et tête émissives, ailes en cônes aplatis animées (course, envol, dash, mort), halo et aura additifs, sprite de halo, traînée en ruban (34 points, dégradé `trailA → trailB`) et particules ponctuelles. Animations : rebond de course, inclinaison au saut, étirement à l'élan, chute et rotation à la mort, flottement à la victoire.
- **Caméra** : troisième personne derrière Lumen, en léger surplomb, qui suit la courbe dans le repère local de Lumen ; roulis doux dans les virages, les changements de couloir et les chutes ; FOV qui s'ouvre avec la vitesse et l'élan ; secousse et flash à la mort ; transition « dolly » de l'orbite du menu vers la caméra de jeu.
- **Décor** : ciel en dégradé shader (4 couleurs du monde), brouillard exponentiel `FogExp2`, étoiles et poussières additives, arches, anneaux géants, tours, escaliers et îlots suspendus répartis de façon déterministe le long du chemin, puits de lumière additifs, arche de jalon, anneau et faisceau de fin, monument de Gardien (cœur + anneau + attaques).
- **Obstacles lisibles** : ronces en cônes à pointes, haies infranchissables en volumes rouges à contours nets (`LineSegments` fusionnés), orbes émissifs, fragments octaédriques pulsants. Code couleur constant : rouge = danger, or = fragment, turquoise = jalon/anneaux.
- **Instancing et culling** : le sol, les plateformes, les ronces, les haies, les orbes, les fragments et chaque famille de décor sont des `InstancedMesh` (un appel de dessin par famille) ; le sol est découpé en chunks pour que le frustum culling de Three.js élimine ce qui est hors champ ; les contours sont fusionnés en un seul `LineSegments`.
- **Qualité automatique** : `auto` choisit `low` (mobile/tactile, ≤ 6 cœurs, ≤ 2 cœurs ou ≤ 2 Go : pixel ratio 1, sans ombres, 70 particules, brouillard plus dense), `medium` (défaut bureau : pixel ratio ≤ 1,5, ombres 1024, 110 particules) ou `high` (≥ 8 cœurs, ≥ 4 Go, écran ≥ 1,5× : pixel ratio ≤ 2, ombres 2048, 140 particules). Le réglage **Qualité** (auto / haute / basse) pilote ce profil ; le mode mobile allégé est donc automatique, et un réglage « basse » force le profil léger. Sans WebGL, le jeu bascule sur l'ancien rendu Canvas 2D.
- **Budget par scène (profil haut)** : ≤ 40 appels de dessin en jeu (≤ 52 sur les écrans de menu/fin), ≤ 90 000 triangles, 3 lumières (hémisphérique, directionnelle avec 1 ombre, ponctuelle de Lumen), 1 carte d'ombre, 60 ips visés. Valeurs mesurées : voir section 9.
- **Nouveautés 3D v2.1** : une surface d'eau par zone de marée (`ShaderMaterial` : vagues, reflets, écume, hauteur suivant le beat), un `InstancedMesh` animé par frame pour les dalles flottantes, un `InstancedMesh` pour les murs de tuiles de rebond (corps + 4 tuiles colorées) avec contours fusionnés, attaques de boss multi-couloirs, décalage du cœur de la Baleine selon la phase, et **un seul fantôme** en capsule translucide (`MeshBasicMaterial` additif, opacité 0,42, teinte `#8fe8ff`) — aucun nouvel appel de dessin par fantôme supplémentaire, aucune nouvelle lumière.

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
- **Graphismes** : 100 % procéduraux (Three.js/WebGL2 pour la scène 3D, Canvas 2D pour le portrait et le repli), aucun visuel externe, aucun modèle 3D importé.
- **Audio** : 100 % synthèse Web Audio, aucun fichier ni échantillon externe.
- **Licence** : MIT (voir [LICENSE](LICENSE)).

Version 2.8.0 « Les Marées » — quatorze mondes, 57 niveaux, le monde XIV avec la marée non létale, dix Gardiens dont La Vague, le mode Marathon, le Miroir (29 niveaux), le Chrono et un Récit. Version 2.1.0 « Le Monde VIII et le Mode Fantôme » — huit mondes, 33 niveaux, un monde Mer avec Marée et Rebond, quatre Gardiens dont La Baleine des Marées, un Mode Fantôme local, un Récit, un Miroir (29 niveaux), un Chrono et un rendu Three.js/WebGL2.

Bon voyage à travers les architectures impossibles.


---

## 14. Notes de version 2.0.0 « VELUM en vraie 3D »

- **Rendu 3D WebGL2 avec Three.js** : caméra de poursuite derrière Lumen en léger surplomb avec roulis doux (virages, couloirs, chutes), chemin 3D sinueux, profondeur, brouillard exponentiel, ciel en dégradé, étoiles et poussières, halos additifs, ombres portées (profils moyen/haut), parallaxe de décor (arches, escaliers, tours, anneaux géants, îlots, puits de lumière).
- **Lumen 3D** : corps lumineux et tête, ailes articulées, halo, aura, ombre, traînée en ruban à dégradé et particules ; animations de course, saut, double saut, élan et mort.
- **Obstacles lisibles** : ronces à pointes, haies de lumière rouges (1 ou 2 couloirs), orbes et fragments en volumes instanciés, contours nets.
- **Gameplay inchangé et déterministe** : 120 Hz, même plan 2D ; 27 niveaux historiques, 3 boss, 27 miroirs identiques et validés par le bot (désormais 29 + 29).
- **Trois couloirs** sur les niveaux 28–29 (gauche / centre / droite) avec `↑` / `↓`, glissement vertical ou boutons tactiles `Gauche` / `Droite` ; haies et ronces n'occupent qu'un ou deux couloirs ; le Miroir inverse les couloirs (0 ↔ 2) ; les anciens niveaux restent en couloir unique.
- **Monde VII « Les Jardins Suspendus »** : niveaux 28 « Les Jardins Suspendus » (Hard, 148 BPM) et 29 « La Cime des Jardins » (Master, 168 BPM), une musique originale chacun (`Les Jardins Suspendus`, `La Cime des Jardins`), 35 pistes au total.
- **Interface** : HUD et menus en DOM au-dessus de la scène 3D, transition de caméra menu → jeu, écran de fin avec orbite 3D autour de Lumen, didacticiel des couloirs au niveau 28, commandes et à-propos mis à jour.
- **Performance** : instanciation, découpage du sol en chunks pour le frustum culling, qualité automatique `low` / `medium` / `high` (mobile allégé), 3 lumières, 1 ombre ; budget mesuré 36 appels de dessin et 67 934 triangles au maximum.
- **Compatibilité** : sauvegardes v1.1 conservées, 41 succès et 36 cosmétiques conservés, Miroir et Chrono fonctionnels en 3D, repli Canvas 2D si WebGL est absent.
- **Vérifications** : 93 tests Vitest (dont 8 nouveaux `tests/v20.test.ts`), 93 vérifications Playwright sur bureau / tablette / mobile (dont 11 dédiées à la 3D et aux couloirs), captures 3D, build de production.


---

## 15. Notes de version 2.1.0 « Le Monde VIII et le Mode Fantôme »

- **Monde VIII « La Mer Sans Fond »** : niveaux 30 « Les Premières Lames » (Hard, 150 BPM), 31 « Le Ressac » (Hard, 150 BPM), 32 « Les Cités Englouties » (Master, 156 BPM) et 33 « La Baleine des Marées » (Master, 156 BPM), chacun avec sa musique originale (`Marées Hautes`, `Le Ressac`, `Les Cités Englouties`, `La Baleine des Marées`), soit **39 pistes** au total. 4 niveaux apportent 8 étoiles et 8 fragments de plus : **99 étoiles et 99 fragments** (33 × 3 ; la demande mentionnait « 95 au total », chiffre incohérent avec 33 niveaux × 3).
- **Marée** : hauteur d'eau périodique calée sur le tempo (`tideWaterY`), mortelle au-delà de la ligne d'eau ; dalles flottantes sinusoïdales à franchir en rythme, pour courir vers le haut du niveau. Eau animée par shader 3D (vagues, reflets, écume).
- **Rebond** : murs de tuiles à charger pour repartir plus haut et plus vite dans l'autre sens ; ronces sur le dessus, saut de corniche possible ; mécanique réservée aux niveaux nouveaux (les 29 niveaux historiques n'en contiennent aucun).
- **La Baleine des Marées** : 4e Gardien, 3 phases, trois couloirs, changements de couloir, vagues basses à sauter et lames hautes à esquiver en rythme ; phase III en boucle de 8 temps, difficile mais prévisible. Le bot la vainc sans chute.
- **Mode Fantôme** : meilleur temps et meilleur parcours enregistrés par niveau dans la sauvegarde locale ; fantôme semi-transparent rejoué en course ; bascule dans les Options (activée par défaut) ; aucun échange en ligne.
- **Récompenses** : 5 nouveaux succès (`world_mer`, `mer_hard`, `baleine`, `rebond_ten`, `ghost_three`) → **46 succès** ; 6 nouveaux cosmétiques (Ondine « Aile Aquatique » et Spectre, traînée Eau « Traînée d'Eau », particules Écume, palette Abysses, victoire Vague) → **42 cosmétiques** ; sauvegardes v2.0 compatibles.
- **Performance** : budget 3D mesuré en `high` et en `low` sur les 4 nouveaux niveaux et le boss, sans nouvelle lumière (3 lumières, 1 ombre, qualité auto conservée), plafond 40 appels de dessin en jeu / 90 000 triangles. Chiffres mesurés : voir section 9.
- **Compatibilité** : 29 niveaux historiques, 3 Gardiens historiques, 27 miroirs et les 93 tests v2.0 restent verts ; la suite compte désormais 119 tests (dont 26 tests `tests/v21.test.ts`).


---

## 16. Notes de version 2.2.0 « L'Atelier et L'Horloge Inverse »

- **Éditeur (`src/game/editor.ts`)** : type `EditorLevel` (nom, tempo, piste, monde, grille, éléments), 13 types d'éléments (`T`, `P`, `R`, `B`, `F`, `O`, `L`, `V`, `W`, `I`, `E`, `X`, `*`) + gomme, assainissement strict, compilation `editorToLevel()` en `Level` réel (solides, pièges à pulsation, dalles flottantes, murs de rebond avec corniche, cruches de vitesse, paires de téléporteurs, rature, écho, porte de fin, indices du bot), code partageable `VLM2-`, 20 exemples `ex01`–`ex20`.
- **Temps inversé (`sim.ts`, `builder.ts`, `renderer3d.ts`)** : `reverseZone()` / `inReverseAt()` / `beatAtX()` / `floatOffsetAt()` / `pulseDangerous()`, `pulseThorn()`, `boostPad()`, `teleportPair()` ; le rendu 3D des dalles flottantes lit le beat inversé par dalle.
- **Contenu** : `levels_inverse.ts` (l34–l37), monde IX dans `worlds.ts` (art `inverse`), 4 pistes dans `tracks.ts` (43), `boss5` dans `bosses.ts` (5 Gardiens).
- **Marathon (`src/game/marathon.ts`)** : tirage déterministe par graine (mulberry32), 10 niveaux distincts, tri du top 20, `commitMarathon()`.
- **Sauvegarde (`save.ts`)** : `editorLevels`, `marathon { runs, bestTime, completed }`, compteurs `marathonRuns`, `marathonClean`, `editorTries`, `editorCompletions`, `commitEditorPlay()`, normalisation compatible v2.1.
- **Interface (`app.ts`, `styles.css`)** : écran Atelier (liste exemples + niveaux créés, grille canvas cliquable et tactile, palette d'outils, réglages, test immédiat, export/import), onglet Marathon dans Modes (top 20 local, lancement), HUD marathon (1 vie, compteur x/10, chrono total), résultat éditeur et marathon, textes et compteurs à jour.
- **Hors vérification** : les mesures p95/fps en headless reposent sur SwiftShader (rendu logiciel, 3 à 8 fps) et ne représentent pas un GPU réel ; seuls les budgets 3D (draw calls, triangles, lumières) sont interprétés. Le presse-papiers n'est pas toujours autorisé en headless (le champ de code reste rempli et sélectionnable).

---

## 17. Notes de version 2.3.0 « Le Duo, L'Épreuve et Le Musée »

- **Duo (`src/game/duo.ts`, `input.ts`, `renderer3d.ts`, `app.ts`)** : `DuoState` (deux `RunState` en mode `duo` avec 0 vie dans la simulation, vies communes, sauvetages, événements `rescue`/`life`/`finish`/`over`), `canRescue()` (sauveur en l'air, boîte de contact 58×66 px), `reviveAt()` exporté depuis `sim.ts`. Rendu `renderDuo` : écran partagé par deux passes `setScissor`/`setViewport` dont les compteurs sont additionnés dans `getStats()`, ou co-op avec un second Lumen cloné (`lumen2`, matériaux propres). `setDuoLight(true)` allège le décor et le rendu en split retire aura, halo et sprite pour tenir sous 40 appels. Contrôles : `setDuoMode`, `consumeDuoFrames`, touches `d1-*`/`d2-*`, zones tactiles `.duo-pads`.
- **L'Épreuve (`src/game/epreuve.ts`)** : `buildEpreuve(seed, waves)` construit l'arène via `LevelBuilder` (138 BPM, 8 temps par vague, 3 vagues par palier, 5 paliers, multiplicateurs 1 / 1,25 / 1,5 / 1,8 / 2,2, monde 4, piste `endless`, `generated.kind = 'epreuve'`), extension de 30 vagues dans la détection de fin, une seule vie. `epreuveTier`, `epreuveMultiplier`, `epreuveWaveAt`, `epreuveWaveReached`, `epreuveScore`, `sortEpreuveScores`, top 20 `EPREUVE_TOP`.
- **Musée (`src/game/museum.ts`, `app.ts`, `styles.css`)** : `WORLD_CONCEPTS` (9), `GUARDIAN_CONCEPTS` (5), `CONCEPT_BOOK` (14), `worldArtSvg`, `guardianArtSvg`, `MUSEUM_TRACKS` (43, monde d'origine), onglets Cosmétiques / Carnet de concepts / Musiques / Succès dans `viewMuseum()`, lecture via `museumPlay`/`museumStop`, `commitMuseumVisit()`.
- **Chronique (`src/game/chronicle.ts`)** : `CHRONICLE` (12 fragments + `epilogue_final`), seuils d'étoiles, FR/EN (`title`/`titleEn`, `paragraphs`/`paragraphsEn`, `speaker`/`speakerEn`), `unlockedChronicleIds`, `unreadChronicleIds`, `chronicleAsFragment` ; le Récit historique `STORY` (10 fragments) est conservé intact.
- **Sauvegarde (`save.ts`)** : champs `duoRuns`, `duoRescues`, `epreuveRuns`, `epreuveBestWave`, `epreuveBestTier`, `epreuveBestScore`, `museumVisits`, `save.epreuve = { scores, bestWave, bestScore }` ; `commitDuo()`, `commitEpreuve()` (retourne aussi `mult`), `commitMuseumVisit()` ; normalisation compatible v2.2 ; `storyRead` accepte les identifiants de la Chronique.
- **Progression (`progression.ts`, `renderer.ts`)** : 6 succès et 2 cosmétiques (couleurs `duo` et `musee`).
- **Vérifications** : 154 tests Vitest (10 fichiers), `tests/v23.test.ts` couvre les 37 niveaux Duo, le sauvetage en l'air, les 3 vies communes, les deux flux de contrôle, les paliers et le top 20 de L'Épreuve, le Musée (46 / 9 / 5 / 43 / 58), la Chronique FR/EN et l'épilogue, la compatibilité v2.2 et le budget 3D. Playwright local et déployé : section v2.3 décrite dans le rapport de livraison.
- **Hors vérification** : comme pour les versions précédentes, les mesures p95/fps en headless reposent sur SwiftShader (rendu logiciel, quelques images par seconde) et ne représentent pas un GPU réel ; seuls les budgets 3D (draw calls, triangles, lumières) sont interprétés.


---

## 18. Notes de version 2.8.0 « Les Marées »

- **Monde XIV** : `src/game/levels_marees.ts` (l54–l57, `noMirror: true`, mécanique `tidal`), `TidalZone` et constantes `TIDAL_SLOW`, `TIDAL_ACCEL`, `TIDAL_DRAG`, `TIDAL_GLIDE` dans `types.ts`, primitive `b.tidal()` dans `builder.ts`, `tideWaterY` / `tidalZoneAt` / `isTidalUnderwater` dans `sim.ts` ; `parTime` augmenté de 0,04 s par temps de zone pour que le bot reste sous le par. Rendu 3D : surfaces d’eau transparentes animées par shader, hauteur synchronisée sur `tideWaterY` à chaque image.
- **La Vague** : `boss10` (3 phases, 176 BPM, piste `la_vague`, 39 attaques `wave` — 7 / 12 / 20 par phase, `laneSwitch(beat - 1.5)` pour laisser deux pas de couloir), débloqué par l54–l57 ; récompenses `aile_vague`, `bulles`, `deferlante`, succès `la_vague`.
- **Marathon** : `src/game/marathon.ts` (`MARATHON_COUNT = 5`, `MARATHON_TOP = 20`, `pickMarathonLevels`, `commitMarathon`), onglet Modes, HUD `[data-hud="marathon"]`, chaînage direct des niveaux dans `app.ts`, succès `marathon_cinq`, `marathon_deux`, `marathon_souverain`, cosmétique `marathon`.
- **Chronique différée** : `src/game/chronicleMeta.ts` (seuils, `GUARDIANS_COUNT`, `CHRONICLE_COUNT`, `CHRONICLE_TOTAL`, `chronicleIdsUnlocked`, `isChronicleFragmentId`) ; `chronicle.ts` devient un chunk chargé à la demande par `app.ts` (Récit, récompenses, Musée) et réexporte les constantes ; `save.ts` et `progression.ts` n’importent plus les textes.
- **Vérifications** : 253 tests Vitest (15 fichiers), Playwright local et déployé (`v28marees`, 22 vérifications), `artifacts/perf.json` avec les 4 niveaux et La Vague en `high` et `low`.
- **Hors vérification** : fps réels sans GPU, audio à l’oreille, téléphone réel ; captures non relues visuellement.

## 19. Notes de version 2.9.0 « Les Cristaux »

- **Monde XV** : `src/game/levels_cristaux.ts` (l58–l61, `noMirror: true`, mécanique `crystal`), `Crystal`, `RhythmMarker`, `groundKind: 'cristal'`, compteurs `crystalCrossed` / `crystalBeats` / `crystalFell` dans `types.ts` et `sim.ts` (`isCrystalActive`, `crystalPhase`), primitives `b.crystalSlab()`, `b.crystalBridge()`, `b.marker()` dans `builder.ts` ; `WORLDS[14]` et `LEVEL_LOOKS` l58–l61 dans `worlds.ts` ; 4 pistes `refraction`, `spectre`, `eclat_blanc`, `couronne_cristal` dans `tracks.ts`. Rendu 3D : plateformes de cristal et marqueurs de rythme instanciés (1 appel chacun), prismes de décor du monde XV, faisceaux de boss en colonnes hautes ou éclats bas, sans nouvelle lumière.
- **Le Prisme** : `boss11` (3 phases, 182 BPM, piste `le_prisme`, 39 attaques `beam` — 7 / 12 / 20 par phase), débloqué par l58–l61 ; récompenses `aile_prisme`, `faisceau`, `faisceaux`, `grand_prisme`, succès `le_prisme`.
- **Atelier libre** : `LIBRE_TOOLS`, `newLibreLevel()`, `encodeLibreCode` / `decodeLibreCode` (`VLM9-`, payload `v:4`), éléments `C` et `M` dans `editor_core.ts` / `editor.ts` ; écran `libre` (`app.ts`, `.libre-screen`, `#libre-canvas`), `save.libreLevels`, `commitLibreShare`, `commitLibreImport`, statistiques `libreTries`, `libreCompletions`, `vlm9Shared`, `vlm9Imported`, succès `libre_test`, `libre_partage`, `libre_import` ; test immédiat en mode éditeur avec retour à l’Atelier libre.
- **Bundle allégé** : `src/game/collectionText.ts` (descriptions, exigences, unités et aperçus des 99 succès et 94 cosmétiques) et `src/game/storyText.ts` (paragraphes du Récit et portraits des personnages) sont chargés à la demande ; `progression.ts` et `story.ts` ne gardent que les identifiants, les conditions et les titres. Le préchargement des textes de collection se fait après le premier écran.
- **Vérifications** : 273 tests Vitest (16 fichiers, dont `tests/v29.test.ts` : 20 tests), Playwright local (330 vérifications, 2 échecs corrigés depuis : phrase « onze Gardiens » dans la campagne et libellé « Atelier libre » du HUD d’essai) puis Playwright déployé (330 vérifications), `artifacts/perf.json` avec les 4 niveaux et Le Prisme en `high` et `low`.
- **Hors vérification** : fps réels sans GPU, audio à l’oreille, téléphone réel ; captures non relues visuellement.
