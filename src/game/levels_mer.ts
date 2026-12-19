// World VIII — La Mer Sans Fond (v2.1). Four hand-authored levels (30 to 33)
// built around the musical tide (water rises and falls with the beat; climb to
// stay dry) and the rebound (charge a tiled wall to fly back, higher and
// faster, onto a ledge). Floating platforms ride the same music. These four
// levels keep a single lane and stay out of Mode Miroir.

import { LevelBuilder, LevelMeta } from './builder';
import { Level } from './types';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

/** A tide crossing: three ascending slabs above the high-tide line (highY = 474, slab tops 460 / 380 / 310). */
function tideClimb(b: LevelBuilder, beat: number, beats = 10.6): void {
  b.tide(beat, beats, { lowY: 560, highY: 474, periodBeats: 8 });
  b.hops(beat, [
    { len: 3.2, h: 100 },
    { len: 3.2, gap: 0.5, h: 180 },
    { len: 3.2, gap: 0.5, h: 250 },
  ]);
}

/** A rebound: ledge behind the tiled wall, then a jump from the ledge over the wall. */
function rebound(b: LevelBuilder, beat: number): void {
  b.slab(beat - 4.4, 3.2, 185);
  b.bounceWall(beat);
  b.ledgeJump(beat, -195, 140);
}

/** A floating platform over a small pit, riding the tide. */
function floatCross(b: LevelBuilder, beat: number, offsetBeats = 0): void {
  b.pit(beat, 3.2);
  b.floatSlab(beat, 3.2, 14, { amp: 8, periodBeats: 4, offsetBeats });
}

// ────────────────────────────────────────────────────────────── 30 · Les Premières Lames

export const level30 = make(
  {
    id: 'l30',
    index: 29,
    world: 7,
    name: 'Les Premières Lames',
    subtitle: 'La marée monte avec la musique : grimpe les plateformes avant que l’eau ne recouvre le sol.',
    difficulty: 'Hard',
    bpm: 150,
    lengthBeats: 108,
    trackId: 'marees',
    mechanics: ['jump', 'double', 'dash', 'tide'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'La marée monte et descend avec la musique : cours vers le haut, sur les plateformes, avant que l’eau ne recouvre le sol.', 'Marée · Plateformes');
    b.thorns(7, 2, 2.2);
    b.shardAt(12.4, 32);
    b.gap(14, 0.9, 'single');
    floatCross(b, 20, 0);
    b.shardAt(21.6, 62);
    b.thorns(26, 2, 2.2);
    b.hint(34.6, 'Marée haute ! Les dalles hautes restent hors de l’eau : enchaîne les sauts.', 'Marée · Reste au sec');
    tideClimb(b, 36, 10.6);
    b.shardAt(40.8, 201);
    b.checkpoint(53);
    b.shardAt(55.4, 32);
    b.thorns(58, 2, 2.2);
    b.gap(63, 1.0, 'single');
    floatCross(b, 67.4, 1);
    b.thorns(73, 2, 2.2);
    b.gap(79, 1.35, 'double');
    b.thorns(85, 2, 2.2);
    b.gap(90, 1.25, 'dash');
    b.thorns(96, 2, 2.2);
  },
);

// ────────────────────────────────────────────────────────────── 31 · Le Ressac

export const level31 = make(
  {
    id: 'l31',
    index: 30,
    world: 7,
    name: 'Le Ressac',
    subtitle: 'Charge le mur de tuiles : le ressac te renvoie plus haut, plus vite, dans l’autre sens.',
    difficulty: 'Hard',
    bpm: 150,
    lengthBeats: 112,
    trackId: 'ressac',
    mechanics: ['jump', 'double', 'dash', 'tide', 'bounce'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Nouveau : le Rebond. Cours droit dans le mur de tuiles : il te renvoie en l’air, plus haut et plus vite, sur la corniche derrière toi.', 'Rebond · Cours dans le mur');
    b.thorns(6, 2, 2.2);
    rebound(b, 20);
    b.shardAt(18.55, 206);
    b.thorns(23.4, 2, 1.8);
    b.hint(25.4, 'La marée monte : les trois dalles hautes mènent hors de l’eau.', 'Marée · Monte');
    tideClimb(b, 27, 10.6);
    b.shardAt(31.6, 201);
    b.checkpoint(42);
    b.shardAt(44, 32);
    b.thorns(47, 2, 2.2);
    b.gap(52, 1.0, 'single');
    floatCross(b, 56, 1);
    b.thorns(63, 2, 2.2);
    b.gap(69, 1.35, 'double');
    b.thorns(75, 2, 2.2);
    b.gap(80, 1.25, 'dash');
    b.thorns(86, 2, 2.2);
    rebound(b, 94);
    b.thorns(99, 2, 2.2);
    b.gap(104, 1.0, 'single');
  },
);

// ────────────────────────────────────────────────────────────── 32 · Les Cités Englouties

export const level32 = make(
  {
    id: 'l32',
    index: 31,
    world: 7,
    name: 'Les Cités Englouties',
    subtitle: 'Entre deux marées, les murs de tuiles renvoient Lumen de cité en cité.',
    difficulty: 'Master',
    bpm: 156,
    lengthBeats: 122,
    trackId: 'abysses',
    mechanics: ['jump', 'double', 'dash', 'tide', 'bounce'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Enchaîne rebonds et marées : chaque mur te renvoie sur une corniche, chaque marée t’oblige à monter.', 'Rebond · Marée');
    rebound(b, 12);
    b.thorns(16.5, 2, 2);
    b.gap(21, 1.0, 'single');
    b.shardAt(24.6, 32);
    b.thorns(26.5, 2, 2);
    tideClimb(b, 30, 10.6);
    b.shardAt(34.6, 201);
    b.thorns(42.5, 2, 2);
    b.gap(47, 1.35, 'double');
    b.checkpoint(52);
    rebound(b, 60);
    b.shardAt(58.55, 206);
    b.thorns(64.5, 2, 2);
    b.gap(69, 1.0, 'single');
    floatCross(b, 73, 0);
    b.thorns(79.5, 2, 2);
    b.thorns(83.5, 2, 2);
    tideClimb(b, 88, 10.6);
    b.thorns(100.5, 2, 2);
    b.gap(105, 1.25, 'dash');
    b.thorns(111, 2, 2);
    b.gap(116, 1.0, 'single');
  },
);

// ────────────────────────────────────────────────────────────── 33 · La Baleine des Marées

export const level33 = make(
  {
    id: 'l33',
    index: 32,
    world: 7,
    name: 'La Baleine des Marées',
    subtitle: 'Au plus profond, la marée ne s’arrête plus. Rebonde, grimpe, et ne laisse pas l’eau te rejoindre.',
    difficulty: 'Master',
    bpm: 156,
    lengthBeats: 134,
    trackId: 'baleine',
    mechanics: ['jump', 'double', 'dash', 'tide', 'bounce'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'La marée monte sans répit : rebonds sur les murs de tuiles et grimpe les dalles avant chaque vague.', 'Rebond · Marée');
    b.thorns(8, 2, 2);
    b.shardAt(12.6, 32);
    rebound(b, 20);
    b.thorns(24.5, 2, 2);
    b.gap(29, 1.0, 'single');
    b.hint(32.2, 'Marée haute : les dalles hautes sont le seul refuge.', 'Marée · Monte');
    tideClimb(b, 34, 10.6);
    b.shardAt(38.6, 201);
    b.thorns(47, 2, 2);
    b.gap(51, 1.35, 'double');
    b.checkpoint(57);
    rebound(b, 65);
    b.shardAt(63.55, 206);
    b.thorns(69.5, 2, 2);
    b.gap(74, 1.25, 'dash');
    floatCross(b, 79, 1);
    b.thorns(85, 2, 2);
    b.thorns(89, 2, 2);
    tideClimb(b, 94, 10.6);
    b.thorns(106.5, 2, 2);
    b.gap(111, 1.35, 'double');
    b.thorns(117, 2, 2);
    b.thorns(121, 2, 2);
    b.gap(125.5, 1.25, 'dash');
  },
);

export const MER_LEVELS: Level[] = [level30, level31, level32, level33];
