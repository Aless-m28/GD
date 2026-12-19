// World IX — L'Horloge Inverse (v2.2). Four hand-authored levels (34 to 37)
// built around Reverse Time: inside the marked zones time runs backwards —
// the decor scrolls back, floating platforms move in reverse and pulsed
// spikes relight in reverse order, always locked to the beat. These levels
// stay out of Mode Miroir.

import { LevelBuilder, LevelMeta } from './builder';
import { Level } from './types';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

/** A floating platform over a small pit; inside reverse zones it runs backwards. */
function floatCross(b: LevelBuilder, beat: number, offsetBeats = 0, amp = 9): void {
  b.pit(beat, 2.8);
  b.floatSlab(beat, 2.8, 14, { amp, periodBeats: 4, offsetBeats });
}

// ────────────────────────────────────────────────────────────── 34 · La Première Aiguille

export const level34 = make(
  {
    id: 'l34',
    index: 33,
    world: 8,
    name: 'La Première Aiguille',
    subtitle: 'Dans les zones marquées, le temps remonte : le décor recule, les dalles flottent à l’envers et les piques se rallument dans l’ordre inverse.',
    difficulty: 'Hard',
    bpm: 152,
    lengthBeats: 108,
    trackId: 'aiguille',
    mechanics: ['jump', 'double', 'dash', 'reverse'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Nouveau : le Temps inversé. Dans les cercles d’horloge, le décor recule, les dalles flottantes vont à l’envers et les piques s’allument et s’éteignent en rythme, dans l’ordre inverse. Traverse quand elles sont éteintes.', 'Temps inversé · Rythme');
    b.thorns(8, 2, 2.2);
    b.shardAt(13.4, 34);
    b.reverseZone(12, 16);
    b.pulseThorn(15);
    b.pulseThorn(19);
    b.pulseThorn(23);
    floatCross(b, 26, 0);
    b.shardAt(27.4, 62);
    b.checkpoint(40);
    b.shardAt(42.5, 32);
    b.thorns(44, 2, 2.2);
    b.reverseZone(50, 18);
    b.pulseThorn(53);
    b.pulseThorn(57);
    floatCross(b, 60, 1);
    b.pulseThorn(65);
    b.thorns(72, 2, 2.2);
    b.gap(78, 1.0, 'single');
    b.reverseZone(84, 12);
    b.pulseThorn(87);
    b.pulseThorn(91);
    b.thorns(96, 2, 2.2);
    b.gap(101, 1.25, 'dash');
  },
);

// ────────────────────────────────────────────────────────────── 35 · Le Contretemps

export const level35 = make(
  {
    id: 'l35',
    index: 34,
    world: 8,
    name: 'Le Contretemps',
    subtitle: 'Les aiguilles s’emballent : piques inversées plus serrées, dalles plus hautes, et toujours le tempo pour seul repère.',
    difficulty: 'Hard',
    bpm: 160,
    lengthBeats: 114,
    trackId: 'contretemps',
    mechanics: ['jump', 'double', 'dash', 'reverse'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Le contretemps renverse tout : lis la lueur des piques, elles s’allument une par une à l’envers. Saute quand elles sont éteintes.', 'Temps inversé · Piques');
    b.thorns(7, 2, 2);
    b.shardAt(11.6, 32);
    b.reverseZone(14, 20);
    b.pulseThorn(17);
    b.pulseThorn(21);
    b.pulseThorn(25);
    b.thorns(30, 2, 1.8);
    floatCross(b, 35, 0, 10);
    b.shardAt(36.4, 64);
    b.checkpoint(46);
    b.shardAt(48.4, 32);
    b.gap(51, 1.0, 'single');
    b.reverseZone(56, 22);
    b.pulseThorn(59);
    floatCross(b, 62, 1, 10);
    b.pulseThorn(67);
    b.pulseThorn(71);
    b.thorns(78, 2, 1.8);
    b.gap(84, 1.35, 'double');
    b.reverseZone(90, 14);
    b.pulseThorn(93);
    b.pulseThorn(97);
    b.thorns(103, 2, 2);
    b.gap(108, 1.0, 'single');
  },
);

// ────────────────────────────────────────────────────────────── 36 · Les Heures Renversées

export const level36 = make(
  {
    id: 'l36',
    index: 35,
    world: 8,
    name: 'Les Heures Renversées',
    subtitle: 'Les heures tombent à rebours : double saut, élan et piques inversées se répondent sans répit.',
    difficulty: 'Master',
    bpm: 166,
    lengthBeats: 120,
    trackId: 'heures',
    mechanics: ['jump', 'double', 'dash', 'reverse'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Les heures se renversent : chaque zone inverse accélère la lecture. Les piques s’éteignent dans l’ordre où elles se sont allumées.', 'Temps inversé · Maîtrise');
    b.thorns(6, 2, 2);
    b.gap(11, 1.0, 'single');
    b.reverseZone(16, 20);
    b.pulseThorn(19);
    b.pulseThorn(23);
    b.pulseThorn(27);
    b.gap(31, 1.35, 'double');
    b.shardAt(24.4, 36);
    b.thorns(39, 2, 1.8);
    b.checkpoint(46);
    b.shardAt(48.4, 32);
    floatCross(b, 52, 0, 11);
    b.reverseZone(56, 22);
    b.pulseThorn(59);
    b.pulseThorn(63);
    b.gap(66, 1.25, 'dash');
    b.pulseThorn(73);
    b.thorns(80, 2, 1.8);
    b.gap(85, 1.35, 'double');
    b.reverseZone(92, 16);
    b.pulseThorn(95);
    floatCross(b, 98, 1, 11);
    b.pulseThorn(103);
    b.shardAt(105.4, 60);
    b.thorns(109, 2, 1.8);
    b.gap(114, 1.25, 'dash');
  },
);

// ────────────────────────────────────────────────────────────── 37 · L'Horloge Inverse

export const level37 = make(
  {
    id: 'l37',
    index: 36,
    world: 8,
    name: 'L’Horloge Inverse',
    subtitle: 'Le chef-d’œuvre de l’Horloger : trois couloirs, des murs de rebond et des zones où le temps remonte. Tout se mêle.',
    difficulty: 'Master',
    bpm: 172,
    lengthBeats: 132,
    trackId: 'inverse',
    mechanics: ['jump', 'double', 'dash', 'lanes', 'bounce', 'reverse'],
    lanes: 3,
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'L’Horloge Inverse mêle tout : change de couloir, rebondis sur les murs de tuiles et traverse les zones inversées quand les piques sont éteintes.', '↑ ↓ · Rebond · Temps inversé');
    b.laneWall(8, [1], { to: 0 });
    b.laneThorn(12, [0, 1]);
    b.shardAt(15.4, 32);
    b.laneWall(19, [0, 1], { to: 2 });
    // Rebond : corniche derrière le mur, saut depuis la corniche par-dessus les ronces.
    b.laneSwitch(20, 1);
    b.slab(22.6, 3.2, 185);
    b.bounceWall(27);
    b.ledgeJump(27, -195, 140);
    b.laneSwitch(29.2, 1);
    b.shardAt(25.55, 206);
    b.thorns(31.4, 2, 1.8);
    b.checkpoint(38);
    b.shardAt(40, 32);
    b.reverseZone(42, 18);
    b.pulseThorn(45);
    b.laneWall(48, [0], { to: 1 });
    b.pulseThorn(52);
    b.laneThorn(56, [1, 2]);
    b.reverseZone(64, 18);
    b.pulseThorn(67);
    b.laneWall(70, [1, 2], { to: 0 });
    b.pulseThorn(74);
    b.laneWall(78, [0], { to: 1 });
    b.laneSwitch(82, 1);
    b.slab(81.6, 3.2, 185);
    b.bounceWall(86);
    b.ledgeJump(86, -195, 140);
    b.laneSwitch(88.2, 1);
    b.thorns(90.4, 2, 1.8);
    b.reverseZone(96, 16);
    b.pulseThorn(99);
    b.pulseThorn(103);
    b.gap(108, 1.0, 'single');
    b.thorns(113.4, 2, 1.8);
    b.laneThorn(118, [0, 2], { jump: false });
    b.laneWall(123, [0, 1], { to: 2 });
    b.gap(126.5, 1.25, 'dash');
  },
);

export const INVERSE_LEVELS: Level[] = [level34, level35, level36, level37];
