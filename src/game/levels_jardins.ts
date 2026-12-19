// World VII — Les Jardins Suspendus (v2.0). Two hand-authored 3D levels (28
// and 29) built around the lane mechanic: three lanes (left / centre / right)
// changed with ↑ / ↓ or a vertical swipe. The simulation stays on the same 2D
// plane at 120 Hz: a lane is only a depth offset, and a hazard with `lanes`
// only exists in the lanes it lists. The classic 27 levels keep a single lane.
//
// Spacing rule of the house: lane walls (tall, not jumpable) are at least three
// beats apart so the autopilot has time to cross two lanes (cooldown 0.12 s per
// step); lane thorns are either jumped or avoided through a free lane.

import { LevelBuilder, LevelMeta } from './builder';
import { Level } from './types';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

// ────────────────────────────────────────────────────────────── 28 · Les Jardins Suspendus

export const level28 = make(
  {
    id: 'l28',
    index: 27,
    world: 6,
    name: 'Les Jardins Suspendus',
    subtitle: 'Trois couloirs, des haies de lumière et des ronces à sauter : trouve ta voie.',
    difficulty: 'Hard',
    bpm: 148,
    lengthBeats: 114,
    trackId: 'jardins',
    mechanics: ['jump', 'double', 'dash', 'lanes'],
    lanes: 3,
  },
  (b) => {
    b.hint(0.8, 'Trois couloirs ! ↑ et ↓ (ou glisse verticalement) changent de voie. Contourne les haies, saute les ronces.', '↑ ↓ · Couloirs');
    // Première haie : le centre est bouché, on glisse à gauche.
    b.laneWall(8, [1], { to: 0 });
    b.shardAt(12, 30);
    b.laneThorn(13, [0, 1]);
    b.shardAt(19.8, 30);
    b.laneWall(18, [0], { to: 1 });
    b.laneWall(23, [0, 1], { to: 2 });
    b.laneWall(28, [2], { to: 1 });
    b.thorns(33, 2, 3);
    b.laneWall(40, [1, 2], { to: 0 });
    b.gap(44, 0.9, 'single');
    b.laneThorn(48, [0]);
    b.laneWall(52, [0, 1], { to: 2 });
    b.checkpoint(58);
    b.shardAt(58.6, 30);
    b.laneThorn(61, [2]);
    b.laneWall(65, [1, 2], { to: 0 });
    b.laneWall(70, [0, 2], { to: 1 });
    b.laneThorn(75, [1]);
    b.laneWall(79, [1], { to: 0 });
    b.laneWall(84, [0], { to: 1 });
    b.laneWall(89, [0, 1], { to: 2 });
    b.shardAt(91, 30);
    b.laneThorn(94, [2]);
    b.laneWall(98, [0, 2], { to: 1 });
    b.laneWall(103, [0, 1], { to: 2 });
    b.gap(107, 1.35, 'double');
    b.laneThorn(111, [2]);
  },
);

// ────────────────────────────────────────────────────────────── 29 · La Cime des Jardins

export const level29 = make(
  {
    id: 'l29',
    index: 28,
    world: 6,
    name: 'La Cime des Jardins',
    subtitle: 'Au sommet, chaque haie cache une ronce et chaque couloir un saut.',
    difficulty: 'Master',
    bpm: 168,
    lengthBeats: 130,
    trackId: 'cime',
    mechanics: ['jump', 'double', 'dash', 'lanes'],
    lanes: 3,
  },
  (b) => {
    b.hint(0.8, 'La cime ne pardonne rien : change de couloir en l’air, saute les ronces, et garde le rythme.', '↑ ↓ · Couloirs');
    b.laneWall(6, [1], { to: 0 });
    b.laneThorn(9, [0]);
    b.shardAt(10.6, 30);
    b.laneWall(12, [0, 2], { to: 1 });
    b.laneWall(15, [1], { to: 2 });
    b.laneThorn(18, [1, 2]);
    b.laneWall(21, [2], { to: 1 });
    b.laneWall(24, [0, 1], { to: 2 });
    b.laneThorn(27, [1, 2]);
    b.laneWall(30, [1, 2], { to: 0 });
    b.gap(33, 0.9, 'single');
    b.laneWall(36, [0], { to: 1 });
    b.laneThorn(39, [1]);
    b.laneWall(42, [1, 2], { to: 0 });
    b.laneWall(45, [0, 2], { to: 1 });
    b.laneThorn(48, [0, 2], { jump: false });
    b.laneWall(51, [0, 1], { to: 2 });
    b.laneWall(54, [1, 2], { to: 0 });
    b.laneThorn(57, [0]);
    b.checkpoint(60);
    b.shardAt(60.6, 30);
    b.laneWall(62, [0, 1], { to: 2 });
    b.laneWall(65, [2], { to: 1 });
    b.laneThorn(68, [1]);
    b.laneWall(71, [1], { to: 0 });
    b.laneWall(74, [0], { to: 1 });
    b.laneWall(77, [0, 1], { to: 2 });
    b.laneThorn(80, [1, 2]);
    b.gap(83, 1.35, 'double');
    b.laneWall(87, [1, 2], { to: 0 });
    b.laneThorn(90, [0]);
    b.laneWall(93, [0], { to: 1 });
    b.laneWall(96, [0, 1], { to: 2 });
    b.laneWall(99, [2], { to: 0 });
    b.laneThorn(102, [0, 2]);
    b.laneWall(105, [0, 1], { to: 2 });
    b.shardAt(109.4, 30);
    b.laneThorn(108, [2]);
    b.laneWall(111, [0, 2], { to: 1 });
    b.laneThorn(114, [0, 1]);
    b.gap(117, 1.5, 'dash');
    b.laneWall(121, [0, 2], { to: 1 });
    b.thorns(125, 2, 2);
  },
);

export const JARDINS_LEVELS: Level[] = [level28, level29];
