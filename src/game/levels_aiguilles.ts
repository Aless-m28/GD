// World XII — Les Aiguilles (v2.6). Four hand-authored levels (46 to 49)
// built around rotating needles: open on the beat (the passage is free),
// closed between beats (a solid barrier that blocks without killing). Each
// level has its own palette, light and architectural forms (see LEVEL_LOOKS in
// worlds.ts) and stays out of Mode Miroir.

import { LevelBuilder, LevelMeta } from './builder';
import { Level } from './types';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

// ────────────────────────────────────────────────────────────── 46 · Les Aiguilles

export const level46 = make(
  {
    id: 'l46',
    index: 45,
    world: 11,
    name: 'Les Aiguilles',
    subtitle: 'Les premières aiguilles tournent : passe quand le cadran s’ouvre, ou attends le temps suivant.',
    difficulty: 'Hard',
    bpm: 142,
    lengthBeats: 108,
    trackId: 'minuterie',
    mechanics: ['jump', 'double', 'dash', 'needle'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Nouveau : les aiguilles tournantes. Elles s’ouvrent sur le temps et se referment entre deux temps. Franchis-les quand le passage est libre ; une aiguille fermée bloque sans tuer.', 'Aiguille · Rythme');
    b.thorns(6, 2, 2);
    b.needle(11);
    b.gap(16, 0.9, 'single', { shards: 1 });
    b.needle(22);
    b.thorns(26, 2, 2);
    b.needle(31);
    b.checkpoint(35);
    b.needle(39);
    b.gap(44, 1.35, 'double');
    b.thorns(49, 2, 2);
    b.needle(54);
    b.gap(59, 0.9, 'single');
    b.shardAt(63.5, 32);
    b.needle(68);
    b.thorns(72, 2, 2);
    b.needle(77);
    b.gap(82, 1.35, 'double', { shards: 1 });
    b.thorns(87, 2, 2);
    b.needle(92);
    b.gap(96, 0.9, 'single');
    b.needle(101);
  },
);

// ────────────────────────────────────────────────────────────── 47 · Le Cadran de Cuivre

export const level47 = make(
  {
    id: 'l47',
    index: 46,
    world: 11,
    name: 'Le Cadran de Cuivre',
    subtitle: 'Deux aiguilles de cuivre se répondent sur le cadran : chaque battement ouvre un passage, chaque silence le referme.',
    difficulty: 'Hard',
    bpm: 148,
    lengthBeats: 124,
    trackId: 'ressort',
    mechanics: ['jump', 'double', 'dash', 'needle'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Le Cadran de Cuivre : les aiguilles se suivent de près. Garde le tempo dans les sauts, chaque cadran s’ouvre sur le temps.', 'Aiguille · Saut');
    b.needle(4);
    b.thorns(8, 2, 2);
    b.gap(13, 0.9, 'single');
    b.needle(19);
    b.needle(24);
    b.thorns(28, 2, 2);
    b.gap(33, 1.35, 'double', { shards: 1 });
    b.checkpoint(37);
    b.needle(41);
    b.thorns(45, 2, 2);
    b.gap(50, 0.9, 'single', { shards: 1 });
    b.needle(56);
    b.needle(61);
    b.thorns(65, 2, 2);
    b.gap(70, 1.35, 'double');
    b.shardAt(74.4, 32);
    b.needle(79);
    b.needle(84);
    b.thorns(88, 2, 2);
    b.gap(93, 0.9, 'single');
    b.needle(99);
    b.needle(104);
    b.thorns(108, 2, 2);
    b.gap(113, 1.35, 'double');
    b.needle(118);
  },
);

// ────────────────────────────────────────────────────────────── 48 · Les Heures de Givre

export const level48 = make(
  {
    id: 'l48',
    index: 47,
    world: 11,
    name: 'Les Heures de Givre',
    subtitle: 'Sous le givre bleu, les aiguilles tournent à trois et quatre temps : lis le cadran avant de t’élancer.',
    difficulty: 'Master',
    bpm: 154,
    lengthBeats: 124,
    trackId: 'cadran',
    mechanics: ['jump', 'double', 'dash', 'needle'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Les Heures de Givre : certaines aiguilles tournent plus lentement, sur trois ou quatre temps. Écoute la pulsation : elles s’ouvrent toujours sur un temps fort.', 'Aiguille · Tempo lent');
    b.needle(5, { period: 3 });
    b.gap(10, 0.9, 'single');
    b.thorns(15, 2, 2);
    b.needle(21);
    b.needle(27, { period: 3 });
    b.gap(32, 1.35, 'double', { shards: 1 });
    b.checkpoint(36);
    b.thorns(40, 2, 2);
    b.needle(45);
    b.gap(50, 0.9, 'single');
    b.needle(56, { period: 4 });
    b.shardAt(60.4, 32);
    b.thorns(64, 2, 2);
    b.needle(69, { period: 3 });
    b.gap(74, 1.35, 'double');
    b.needle(80);
    b.thorns(84, 2, 2);
    b.needle(90);
    b.gap(95, 0.9, 'single', { shards: 1 });
    b.needle(101, { period: 3 });
    b.thorns(105, 2, 2);
    b.needle(111);
    b.gap(116, 1.35, 'double');
  },
);

// ────────────────────────────────────────────────────────────── 49 · Le Grand Tourbillon

export const level49 = make(
  {
    id: 'l49',
    index: 48,
    world: 11,
    name: 'Le Grand Tourbillon',
    subtitle: 'Au sommet du monde, le tourbillon mêle aiguilles lentes et rapides, ronces et gouffres sur une seule pulsation.',
    difficulty: 'Master',
    bpm: 160,
    lengthBeats: 136,
    trackId: 'tourbillon',
    mechanics: ['jump', 'double', 'dash', 'needle'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Le Grand Tourbillon mêle tout : aiguilles rapides, aiguilles lentes, ronces et gouffres sur la même pulsation. Passe chaque cadran quand il est ouvert, sans jamais rompre la mesure.', 'Aiguille · Maîtrise');
    b.thorns(4, 2, 2);
    b.needle(9);
    b.needle(14, { period: 3 });
    b.gap(19, 0.9, 'single', { shards: 1 });
    b.thorns(24, 2, 2);
    b.needle(29);
    b.gap(34, 1.35, 'double');
    b.needle(40, { period: 4 });
    b.checkpoint(44);
    b.needle(48);
    b.thorns(52, 2, 2);
    b.needle(57, { period: 3 });
    b.gap(62, 0.9, 'single');
    b.shardAt(66.4, 32);
    b.needle(71);
    b.thorns(75, 2, 2);
    b.needle(81, { period: 4 });
    b.gap(86, 1.35, 'double', { shards: 1 });
    b.needle(92);
    b.thorns(96, 2, 2);
    b.needle(101, { period: 3 });
    b.gap(106, 0.9, 'single');
    b.needle(112);
    b.thorns(116, 2, 2);
    b.needle(121, { period: 3 });
    b.gap(126, 1.35, 'double');
  },
);

export const AIGUILLES_LEVELS: Level[] = [level46, level47, level48, level49];
