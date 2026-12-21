// World XV — Les Cristaux (v2.9). Four hand-authored levels (58 to 61) built
// around crystal platforms: each crystal wakes on the beat, stays solid for a
// few beats, shatters into shards and returns on the next cycle. Lumen must
// cross while the light holds; when the crystal breaks under him, he falls.
// Each level has its own palette, light, forms (see LEVEL_LOOKS in worlds.ts)
// and track, and stays out of Mode Miroir.

import { LevelBuilder, LevelMeta } from './builder';
import { Level } from './types';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

// ────────────────────────────────────────────────────────────── 58 · Le Seuil de Quartz

export const level58 = make(
  {
    id: 'l58',
    index: 57,
    world: 14,
    name: 'Le Seuil de Quartz',
    subtitle: 'Les premiers cristaux s’éveillent sur le tempo : traverse pendant que la lumière tient, avant qu’ils ne se brisent.',
    difficulty: 'Hard',
    bpm: 172,
    lengthBeats: 100,
    trackId: 'refraction',
    mechanics: ['jump', 'double', 'dash', 'crystal'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Nouveau : les cristaux. Une plateforme de cristal s’éveille sur le tempo, reste solide quelques temps, puis éclate et revient au cycle suivant. Traverse pendant que la lumière tient : si le cristal se brise sous tes pieds, tu tombes.', 'Cristal · Rythme');
    b.thorns(6, 2, 2);
    b.crystalBridge(12, 2.2, { shards: 1 });
    b.thorns(18, 1, 2);
    b.thorns(23, 2, 2);
    b.crystalBridge(30, 2.2);
    b.thorns(37, 1, 2);
    b.checkpoint(42);
    b.crystalSlab(46, 2.4, 52, { shards: 1 });
    b.thorns(52, 2, 2);
    b.crystalBridge(60, 2.2);
    b.thorns(66, 1, 2);
    b.thorns(71, 2, 2);
    b.crystalBridge(78, 2.2, { shards: 1 });
    b.thorns(85, 1, 2);
    b.thorns(91, 1, 2);
    b.gap(95, 0.9, 'single');
  },
);

// ────────────────────────────────────────────────────────────── 59 · La Galerie de Verre

export const level59 = make(
  {
    id: 'l59',
    index: 58,
    world: 14,
    name: 'La Galerie de Verre',
    subtitle: 'Les cristaux se répondent de plateforme en plateforme : six temps entre l’éclat et le retour de la lumière.',
    difficulty: 'Hard',
    bpm: 176,
    lengthBeats: 106,
    trackId: 'spectre',
    mechanics: ['jump', 'double', 'dash', 'crystal'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'La Galerie de Verre : chaque cristal suit son propre cycle, calé sur les mesures. Lis la lueur, saute quand elle s’allume, et ne t’attarde pas sur une plateforme qui va éclater.', 'Cristal · Cycle');
    b.thorns(5, 2, 2);
    b.crystalBridge(11, 2.2, { shards: 1 });
    b.thorns(17, 1, 2);
    b.crystalBridge(23, 2.2);
    b.thorns(29, 2, 2);
    b.crystalSlab(34, 2.4, 52, { shards: 1 });
    b.thorns(40, 1, 2);
    b.checkpoint(44);
    b.crystalBridge(48, 2.2);
    b.thorns(54, 2, 2);
    b.thorns(60, 1, 2);
    b.crystalBridge(66, 2.2, { shards: 1 });
    b.thorns(72, 2, 2);
    b.thorns(78, 1, 2);
    b.crystalBridge(84, 2.2);
    b.thorns(90, 1, 2);
    b.thorns(97, 2, 2);
  },
);

// ────────────────────────────────────────────────────────────── 60 · Le Cœur de Prisme

export const level60 = make(
  {
    id: 'l60',
    index: 59,
    world: 14,
    name: 'Le Cœur de Prisme',
    subtitle: 'Au cœur du prisme, les cristaux éclatent plus tôt : chaque traversée se joue sur la mesure, sans marge.',
    difficulty: 'Master',
    bpm: 180,
    lengthBeats: 112,
    trackId: 'eclat_blanc',
    mechanics: ['jump', 'double', 'dash', 'crystal'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Le Cœur de Prisme : les cristaux se brisent plus vite. Reste au-dessus du sol, saute à chaque lueur et enchaîne les traversées sans perdre la mesure.', 'Cristal · Précision');
    b.thorns(5, 2, 2);
    b.crystalBridge(10, 2.2, { shards: 1 });
    b.thorns(16, 2, 2);
    b.crystalBridge(22, 2.2);
    b.thorns(28, 1, 2);
    b.crystalBridge(33, 2.2);
    b.thorns(39, 2, 2);
    b.checkpoint(43);
    b.crystalSlab(47, 2.4, 52, { shards: 1 });
    b.thorns(53, 1, 2);
    b.crystalBridge(58, 2.2);
    b.thorns(64, 2, 2);
    b.thorns(70, 1, 2);
    b.crystalBridge(75, 2.2, { shards: 1 });
    b.thorns(81, 2, 2);
    b.thorns(87, 1, 2);
    b.crystalBridge(92, 2.2);
    b.thorns(98, 2, 2);
    b.thorns(105, 1, 2);
  },
);

// ────────────────────────────────────────────────────────────── 61 · La Couronne d’Éclats

export const level61 = make(
  {
    id: 'l61',
    index: 60,
    world: 14,
    name: 'La Couronne d’Éclats',
    subtitle: 'Au sommet du monde XV, la couronne de cristal brille et se brise sans répit : ronces, cristaux et gouffres sur une seule pulsation.',
    difficulty: 'Master',
    bpm: 184,
    lengthBeats: 122,
    trackId: 'couronne_cristal',
    mechanics: ['jump', 'double', 'dash', 'crystal'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'La Couronne d’Éclats mêle tout : ronces entre les cristaux, plateformes surélevées et gouffres. Lis chaque lueur, saute sur le temps et garde ton élan jusqu’au seuil.', 'Cristal · Maîtrise');
    b.thorns(5, 2, 2);
    b.crystalBridge(9, 2.2, { shards: 1 });
    b.thorns(16, 2, 2);
    b.crystalBridge(21, 2.2);
    b.thorns(27, 1, 2);
    b.thorns(32, 2, 2);
    b.crystalBridge(38, 2.2);
    b.checkpoint(44);
    b.crystalSlab(48, 2.4, 52, { shards: 1 });
    b.thorns(54, 1, 2);
    b.crystalBridge(59, 2.2);
    b.thorns(65, 2, 2);
    b.crystalBridge(71, 2.2);
    b.thorns(77, 1, 2);
    b.thorns(83, 2, 2);
    b.crystalSlab(88, 2.4, 52);
    b.crystalBridge(94, 2.2, { shards: 1 });
    b.thorns(101, 2, 2);
    b.thorns(107, 1, 2);
    b.thorns(113, 2, 2);
  },
);

export const CRISTAUX_LEVELS: Level[] = [level58, level59, level60, level61];
