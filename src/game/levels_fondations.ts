// World X — Les Fondations (v2.4). Four hand-authored levels (38 to 41)
// built around Local Gravity: entering a marked field pulls Lumen toward a
// ceiling slab (up) or a side wall (left/right) for a few seconds, then normal
// gravity returns. Each level of the world has its own palette, light and
// architectural forms (see LEVEL_LOOKS in worlds.ts). These levels stay out
// of Mode Miroir.

import { LevelBuilder, LevelMeta } from './builder';
import { Level } from './types';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

// ────────────────────────────────────────────────────────────── 38 · Les Premières Fondations

export const level38 = make(
  {
    id: 'l38',
    index: 37,
    world: 9,
    name: 'Les Premières Fondations',
    subtitle: 'La gravité locale bascule : plafonds et parois deviennent ton sol quelques secondes.',
    difficulty: 'Hard',
    bpm: 152,
    lengthBeats: 114,
    trackId: 'fondations',
    mechanics: ['jump', 'double', 'dash', 'localgrav'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Nouveau : la Gravité locale. Dans les champs lumineux, Lumen tombe vers le plafond ou vers une paroi pendant quelques secondes, puis le sol le reprend. Au plafond, saute par-dessus les piques.', 'Gravité locale');
    b.thorns(6, 2, 2);
    b.shardAt(10.4, 32);
    b.localGravityCeiling(12, 7, { ceilH: 160, duration: 2.8, thorns: [3.3, 5.3] });
    b.thorns(22, 2, 2);
    b.gap(27, 0.9, 'single', { shards: 1 });
    b.localGravityWall(32, 4.5, 'left', { duration: 1.1 });
    b.thorns(39, 2, 2);
    b.localGravityWall(45, 4.5, 'right', { duration: 1.1, wallH: 92 });
    b.thorns(52, 2, 2);
    b.checkpoint(56);
    b.localGravityCeiling(60, 7, { ceilH: 160, duration: 2.8, thorns: [3.3, 5.3] });
    b.thorns(70, 2, 2);
    b.gap(74.5, 0.9, 'single');
    b.thorns(78.5, 2, 2);
    b.shardAt(83.4, 32);
    b.gap(87, 1.35, 'double');
    b.thorns(93.5, 2, 2);
    b.localGravityCeiling(97, 7, { ceilH: 155, duration: 2.8, thorns: [2.4, 4.4] });
    b.thorns(107, 2, 2);
    b.gap(110, 1.0, 'single');
  },
);

// ────────────────────────────────────────────────────────────── 39 · La Voûte Renversée

export const level39 = make(
  {
    id: 'l39',
    index: 38,
    world: 9,
    name: 'La Voûte Renversée',
    subtitle: 'Sous la voûte de turquoise, le plafond est un chemin et la paroi un refuge.',
    difficulty: 'Master',
    bpm: 158,
    lengthBeats: 122,
    trackId: 'voute',
    mechanics: ['jump', 'double', 'dash', 'localgrav'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'La Voûte Renversée : les longs plafonds de turquoise s’enchaînent. Reste au plafond, saute les piques qui y pendent, et laisse la gravité te reposer au sol.', 'Gravité locale · Saut');
    b.thorns(6, 2, 2);
    b.localGravityCeiling(9, 8, { ceilH: 165, duration: 2.9, thorns: [2.4, 4.4, 6.4] });
    b.thorns(20, 2, 2);
    b.localGravityCeiling(23, 8, { ceilH: 160, duration: 2.9, thorns: [2.4, 4.4, 6.4] });
    b.thorns(34, 2, 2);
    b.gap(38, 1.35, 'double', { shards: 1 });
    b.checkpoint(44);
    b.localGravityWall(47, 4.5, 'right', { duration: 1.1, wallH: 96 });
    b.thorns(54, 2, 2);
    b.shardAt(58.4, 32);
    b.localGravityCeiling(62, 8, { ceilH: 165, duration: 2.9, thorns: [2.4, 4.4, 6.4] });
    b.thorns(73, 2, 2);
    b.gap(77, 0.9, 'single');
    b.localGravityCeiling(81, 8, { ceilH: 160, duration: 2.9, thorns: [2.3, 4.3, 6.3] });
    b.thorns(92, 2, 2);
    b.localGravityWall(95.5, 4.5, 'left', { duration: 1.1 });
    b.thorns(102, 2, 2);
    b.gap(106, 1.35, 'double', { shards: 1 });
    b.thorns(112, 2, 2);
    b.localGravityCeiling(115, 4.5, { ceilH: 155, duration: 2.5, thorns: [2.4] });
  },
);

// ────────────────────────────────────────────────────────────── 40 · Le Puits Sans Bas

export const level40 = make(
  {
    id: 'l40',
    index: 39,
    world: 9,
    name: 'Le Puits Sans Bas',
    subtitle: 'Dans le puits violet, la chute n’a plus de direction : elle obéit au champ.',
    difficulty: 'Master',
    bpm: 164,
    lengthBeats: 128,
    trackId: 'puits',
    mechanics: ['jump', 'double', 'dash', 'localgrav'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Le Puits Sans Bas : les champs de gravité se répondent sans répit. Lis la couleur du champ — or vers le plafond, turquoise vers la paroi — et garde le rythme.', 'Gravité locale · Rythme');
    b.thorns(6, 2, 2);
    b.localGravityCeiling(9, 7, { ceilH: 160, duration: 2.8, thorns: [2.3, 4.3] });
    b.shardAt(18.4, 32);
    b.localGravityWall(21.5, 4.5, 'left', { duration: 1.1 });
    b.thorns(28, 2, 2);
    b.gap(31.5, 1.25, 'dash');
    b.localGravityCeiling(36, 8, { ceilH: 165, duration: 2.9, thorns: [2.4, 4.4, 6.4] });
    b.thorns(47, 2, 2);
    b.localGravityWall(50.5, 4.5, 'right', { duration: 1.1, wallH: 96 });
    b.gap(57.5, 1.35, 'double', { shards: 1 });
    b.checkpoint(63);
    b.localGravityCeiling(66, 8, { ceilH: 160, duration: 2.9, thorns: [2.4, 4.4, 6.4] });
    b.thorns(77, 2, 2);
    b.gap(81, 0.9, 'single');
    b.localGravityCeiling(85, 8, { ceilH: 165, duration: 2.9, thorns: [2.3, 4.3, 6.3] });
    b.thorns(96, 2, 2);
    b.gap(100, 1.25, 'dash', { shards: 1 });
    b.thorns(106, 2, 2);
    b.localGravityCeiling(109.5, 7, { ceilH: 160, duration: 2.8, thorns: [2.4, 4.4] });
    b.thorns(119.5, 2, 2);
    b.gap(124, 0.9, 'single');
  },
);

// ────────────────────────────────────────────────────────────── 41 · Le Cœur des Fondations

export const level41 = make(
  {
    id: 'l41',
    index: 40,
    world: 9,
    name: 'Le Cœur des Fondations',
    subtitle: 'Au centre de bronze, la gravité chante à pleins poumons : plafonds, parois, sauts et élans mêlés.',
    difficulty: 'Master',
    bpm: 170,
    lengthBeats: 136,
    trackId: 'racines',
    mechanics: ['jump', 'double', 'dash', 'localgrav'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Le Cœur des Fondations mêle tout : longs plafonds de bronze, parois magnétiques et gouffres. La gravité locale te porte, ne la combats pas.', 'Gravité locale · Maîtrise');
    b.thorns(5.5, 2, 2);
    b.localGravityCeiling(8.5, 8, { ceilH: 165, duration: 2.9, thorns: [2.4, 4.4, 6.4] });
    b.shardAt(18.6, 32);
    b.localGravityWall(21.5, 4.5, 'right', { duration: 1.1, wallH: 96 });
    b.gap(28, 1.35, 'double', { shards: 1 });
    b.localGravityCeiling(32.5, 8, { ceilH: 160, duration: 2.9, thorns: [2.4, 4.4, 6.4] });
    b.thorns(43.5, 2, 2);
    b.localGravityWall(46.5, 4.5, 'left', { duration: 1.1 });
    b.thorns(53, 2, 2);
    b.gap(56.5, 1.25, 'dash');
    b.checkpoint(62);
    b.localGravityCeiling(65, 8, { ceilH: 165, duration: 2.9, thorns: [2.4, 4.4, 6.4] });
    b.thorns(76, 2, 2);
    b.gap(80, 0.9, 'single');
    b.localGravityCeiling(84, 8, { ceilH: 160, duration: 2.9, thorns: [2.3, 4.3, 6.3] });
    b.thorns(95, 2, 2);
    b.gap(99, 1.35, 'double', { shards: 1 });
    b.thorns(105, 2, 2);
    b.localGravityCeiling(108.5, 7.5, { ceilH: 165, duration: 2.9, thorns: [2.4, 4.4, 6.2] });
    b.thorns(118.5, 2, 2);
    b.gap(122.5, 1.25, 'dash');
    b.thorns(128, 2, 2);
    b.gap(131.5, 0.9, 'single');
  },
);

export const FONDATIONS_LEVELS: Level[] = [level38, level39, level40, level41];
