// World XIV — Les Marées (v2.8). Four hand-authored levels (54 to 57) built
// around the non-lethal tide: water rises and falls with the beat; under water
// Lumen slows down and loses momentum, out of water the wet stone is slippery.
// Each level has its own palette, light, forms (see LEVEL_LOOKS in worlds.ts)
// and track, and stays out of Mode Miroir.

import { LevelBuilder, LevelMeta } from './builder';
import { Level } from './types';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

// ────────────────────────────────────────────────────────────── 54 · Le Ressac

export const level54 = make(
  {
    id: 'l54',
    index: 53,
    world: 13,
    name: 'Le Ressac',
    subtitle: 'La marée monte et descend sur le tempo : sous l’eau tu ralentis et perds ton élan, hors de l’eau tu glisses.',
    difficulty: 'Hard',
    bpm: 152,
    lengthBeats: 100,
    trackId: 'maree_ressac',
    mechanics: ['jump', 'double', 'dash', 'tidal'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Nouveau : la marée. Dans une zone de marée, l’eau monte et descend avec la musique. Sous l’eau, Lumen ralentit et perd son élan ; hors de l’eau, le sol glisse. Traverse au bon moment.', 'Marée · Rythme');
    b.thorns(6, 2, 2);
    b.tidal(10, 20, { periodBeats: 8 });
    b.thorns(14, 1, 2);
    b.thorns(19, 2, 2);
    b.thorns(25, 1, 2);
    b.gap(33, 0.9, 'single', { shards: 1 });
    b.checkpoint(37);
    b.thorns(40, 2, 2);
    b.tidal(44, 18, { periodBeats: 8 });
    b.thorns(48, 1, 2);
    b.thorns(53, 2, 2);
    b.thorns(58, 1, 2);
    b.gap(66, 1.35, 'double', { shards: 1 });
    b.thorns(72, 2, 2);
    b.tidal(76, 14, { periodBeats: 8 });
    b.thorns(80, 2, 2);
    b.thorns(85, 1, 2);
    b.thorns(91, 1, 2);
    b.gap(95, 0.9, 'single', { shards: 1 });
  },
);

// ────────────────────────────────────────────────────────────── 55 · L'Écume

export const level55 = make(
  {
    id: 'l55',
    index: 54,
    world: 13,
    name: 'L’Écume',
    subtitle: 'La marée revient plus vite : six temps entre chaque vague, et l’écume rend la pierre encore plus glissante.',
    difficulty: 'Hard',
    bpm: 158,
    lengthBeats: 108,
    trackId: 'ecume',
    mechanics: ['jump', 'double', 'dash', 'tidal'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'L’Écume : la marée bat toutes les six mesures. Quand l’eau se retire, profite de la glissade pour franchir les ronces ; quand elle monte, garde ton élan.', 'Marée · Glissade');
    b.thorns(5, 2, 2);
    b.tidal(9, 20, { periodBeats: 6 });
    b.thorns(13, 1, 2);
    b.thorns(18, 2, 2);
    b.thorns(24, 1, 2);
    b.gap(34, 0.9, 'single', { shards: 1 });
    b.checkpoint(38);
    b.tidal(41, 22, { periodBeats: 6 });
    b.thorns(45, 2, 2);
    b.thorns(51, 1, 2);
    b.thorns(56, 2, 2);
    b.thorns(61, 1, 2);
    b.gap(67, 1.35, 'double', { shards: 1 });
    b.thorns(73, 2, 2);
    b.tidal(77, 20, { periodBeats: 6 });
    b.thorns(81, 1, 2);
    b.thorns(87, 2, 2);
    b.thorns(92, 1, 2);
    b.gap(101, 0.9, 'single', { shards: 1 });
  },
);

// ────────────────────────────────────────────────────────────── 56 · La Lame

export const level56 = make(
  {
    id: 'l56',
    index: 55,
    world: 13,
    name: 'La Lame',
    subtitle: 'Une lame plus rapide encore : la marée monte pendant que tu franchis les ronces, et chaque retour d’eau efface ton élan.',
    difficulty: 'Master',
    bpm: 164,
    lengthBeats: 114,
    trackId: 'lame',
    mechanics: ['jump', 'double', 'dash', 'tidal'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'La Lame : la marée alterne toutes les six mesures. Ralentis sous l’eau, glisse hors de l’eau, et garde le tempo des ronces même quand la lame monte.', 'Marée · Maîtrise');
    b.thorns(5, 2, 2);
    b.tidal(9, 20, { periodBeats: 6 });
    b.thorns(13, 2, 2);
    b.thorns(19, 1, 2);
    b.thorns(25, 1, 2);
    b.gap(33, 0.9, 'single', { shards: 1 });
    b.checkpoint(37);
    b.thorns(40, 1, 2);
    b.tidal(43, 20, { periodBeats: 6 });
    b.thorns(47, 1, 2);
    b.thorns(52, 2, 2);
    b.thorns(58, 2, 2);
    b.gap(67, 1.35, 'double', { shards: 1 });
    b.thorns(73, 2, 2);
    b.tidal(77, 20, { periodBeats: 6 });
    b.thorns(81, 2, 2);
    b.thorns(87, 1, 2);
    b.thorns(92, 2, 2);
    b.thorns(101, 1, 2);
    b.gap(106, 0.9, 'single', { shards: 1 });
  },
);

// ────────────────────────────────────────────────────────────── 57 · Le Grand Reflux

export const level57 = make(
  {
    id: 'l57',
    index: 56,
    world: 13,
    name: 'Le Grand Reflux',
    subtitle: 'Au sommet du monde XIV, la marée ne laisse plus de répit : ronces dans l’eau, gouffres hors de l’eau, et toujours le reflux.',
    difficulty: 'Master',
    bpm: 170,
    lengthBeats: 122,
    trackId: 'reflux',
    mechanics: ['jump', 'double', 'dash', 'tidal'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Le Grand Reflux mêle tout : ronces sous l’eau, gouffres hors de l’eau, marée toutes les six mesures. Lis la vague, garde ton élan hors de l’eau, puis frappe le seuil.', 'Marée · Reflux');
    b.thorns(5, 2, 2);
    b.tidal(8, 22, { periodBeats: 6 });
    b.thorns(12, 2, 2);
    b.thorns(18, 1, 2);
    b.thorns(23, 2, 2);
    b.thorns(28, 1, 2);
    b.gap(34, 0.9, 'single', { shards: 1 });
    b.thorns(39, 1, 2);
    b.checkpoint(43);
    b.tidal(46, 20, { periodBeats: 6 });
    b.thorns(50, 1, 2);
    b.thorns(55, 2, 2);
    b.thorns(60, 1, 2);
    b.gap(70, 1.35, 'double', { shards: 1 });
    b.thorns(76, 2, 2);
    b.tidal(80, 22, { periodBeats: 6 });
    b.thorns(84, 2, 2);
    b.thorns(90, 1, 2);
    b.thorns(95, 2, 2);
    b.thorns(105, 1, 2);
    b.gap(111, 0.9, 'single', { shards: 1 });
  },
);

export const MAREES_LEVELS: Level[] = [level54, level55, level56, level57];
