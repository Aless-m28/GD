// World XI — Les Serres de Verre (v2.5). Four hand-authored levels (42 to 45)
// built around glass panes: struck on the beat they shatter, off the beat
// they hold and cost one attempt. Each level has its own palette, light and
// architectural forms (see LEVEL_LOOKS in worlds.ts) and stays out of Mode Miroir.

import { LevelBuilder, LevelMeta } from './builder';
import { Level } from './types';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

// ────────────────────────────────────────────────────────────── 42 · Les Serres de Verre

export const level42 = make(
  {
    id: 'l42',
    index: 41,
    world: 10,
    name: 'Les Serres de Verre',
    subtitle: 'Les parois de verre cèdent sur le temps : frappe juste, ou la serre te repousse.',
    difficulty: 'Hard',
    bpm: 138,
    lengthBeats: 112,
    trackId: 'serres',
    mechanics: ['jump', 'double', 'dash', 'glass'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Nouveau : les parois de verre. Frappe-les sur le temps et elles volent en éclats ; hors tempo, elles résistent et te coûtent une tentative. Écoute la pulsation.', 'Paroi de verre · Rythme');
    b.thorns(6, 2, 2);
    b.glass(11);
    b.gap(15, 0.9, 'single', { shards: 1 });
    b.glass(21);
    b.thorns(25, 2, 2);
    b.glass(30);
    b.checkpoint(34);
    b.thorns(38, 2, 2);
    b.gap(43, 1.35, 'double');
    b.glass(49);
    b.thorns(53, 2, 2);
    b.glass(58);
    b.gap(63, 0.9, 'single', { shards: 1 });
    b.thorns(67, 2, 2);
    b.glass(72);
    b.gap(77, 1.35, 'double');
    b.thorns(82, 2, 2);
    b.glass(87);
    b.gap(91, 0.9, 'single');
    b.shardAt(96, 32);
    b.glass(99);
    b.thorns(103, 2, 2);
    b.gap(108, 0.9, 'single');
  },
);

// ────────────────────────────────────────────────────────────── 43 · Les Rosiers de Cristal

export const level43 = make(
  {
    id: 'l43',
    index: 42,
    world: 10,
    name: 'Les Rosiers de Cristal',
    subtitle: 'Sous les rosiers de verre rose, chaque paroi est une fleur qui n’attend que ton tempo.',
    difficulty: 'Hard',
    bpm: 144,
    lengthBeats: 118,
    trackId: 'rosiers',
    mechanics: ['jump', 'double', 'dash', 'glass'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Les Rosiers de Cristal : les parois se suivent de près. Garde le tempo dans les sauts, chaque paroi s’ouvre sur le temps.', 'Paroi de verre · Saut');
    b.glass(5);
    b.thorns(9, 2, 2);
    b.glass(14);
    b.thorns(18, 2, 2);
    b.gap(23, 0.9, 'single', { shards: 1 });
    b.glass(29);
    b.thorns(33, 2, 2);
    b.glass(38);
    b.shardAt(42.5, 32);
    b.gap(46, 1.35, 'double');
    b.checkpoint(51);
    b.thorns(54, 2, 2);
    b.glass(59);
    b.gap(63, 0.9, 'single');
    b.glass(69);
    b.thorns(73, 2, 2);
    b.glass(78);
    b.thorns(82, 2, 2);
    b.glass(87);
    b.gap(91, 1.35, 'double', { shards: 1 });
    b.thorns(96, 2, 2);
    b.glass(101);
    b.gap(105, 0.9, 'single');
    b.thorns(109, 2, 2);
    b.glass(113);
  },
);

// ────────────────────────────────────────────────────────────── 44 · La Glycine des Vitraux

export const level44 = make(
  {
    id: 'l44',
    index: 43,
    world: 10,
    name: 'La Glycine des Vitraux',
    subtitle: 'Les vitraux violets chantent entre les gouffres : le verre y est plus dense, le rythme plus tendu.',
    difficulty: 'Master',
    bpm: 150,
    lengthBeats: 124,
    trackId: 'glycine',
    mechanics: ['jump', 'double', 'dash', 'glass'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'La Glycine des Vitraux : les gouffres coupent la course, mais le tempo continue. Reprends le rythme en l’air et brise chaque vitrail au bon moment.', 'Paroi de verre · Gouffre');
    b.thorns(5, 2, 2);
    b.glass(10);
    b.gap(14, 0.9, 'single');
    b.glass(20);
    b.thorns(24, 2, 2);
    b.glass(29);
    b.gap(33, 1.35, 'double', { shards: 1 });
    b.thorns(38, 2, 2);
    b.glass(43);
    b.checkpoint(47);
    b.thorns(50, 2, 2);
    b.glass(55);
    b.gap(59, 0.9, 'single', { shards: 1 });
    b.glass(65);
    b.thorns(69, 2, 2);
    b.glass(74);
    b.gap(78, 1.35, 'double');
    b.thorns(83, 2, 2);
    b.shardAt(87.4, 32);
    b.glass(90);
    b.gap(94, 0.9, 'single');
    b.thorns(98, 2, 2);
    b.glass(103);
    b.gap(107, 1.35, 'double');
    b.thorns(112, 2, 2);
    b.glass(117);
    b.gap(121, 0.9, 'single');
  },
);

// ────────────────────────────────────────────────────────────── 45 · Le Dôme de Verre

export const level45 = make(
  {
    id: 'l45',
    index: 44,
    world: 10,
    name: 'Le Dôme de Verre',
    subtitle: 'Au sommet de la serre, le dôme entier résonne : parois, ronces et gouffres sur une seule pulsation.',
    difficulty: 'Master',
    bpm: 156,
    lengthBeats: 130,
    trackId: 'verrieres',
    mechanics: ['jump', 'double', 'dash', 'glass'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Le Dôme de Verre mêle tout : parois de verre, ronces et gouffres sur la même pulsation. Frappe le verre sur le temps, sans jamais rompre la mesure.', 'Paroi de verre · Maîtrise');
    b.thorns(5, 2, 2);
    b.glass(10);
    b.gap(14, 0.9, 'single');
    b.thorns(18, 2, 2);
    b.glass(23);
    b.gap(27, 1.35, 'double', { shards: 1 });
    b.thorns(32, 2, 2);
    b.glass(37);
    b.thorns(41, 2, 2);
    b.glass(46);
    b.checkpoint(50);
    b.gap(53, 0.9, 'single', { shards: 1 });
    b.glass(59);
    b.thorns(63, 2, 2);
    b.glass(68);
    b.gap(72, 1.35, 'double');
    b.thorns(77, 2, 2);
    b.glass(82);
    b.shardAt(86.4, 32);
    b.gap(90, 0.9, 'single');
    b.thorns(94, 2, 2);
    b.glass(99);
    b.gap(103, 1.35, 'double');
    b.thorns(108, 2, 2);
    b.glass(113);
    b.thorns(117, 2, 2);
    b.glass(122);
    b.gap(126, 0.9, 'single');
  },
);

export const SERRES_LEVELS: Level[] = [level42, level43, level44, level45];
