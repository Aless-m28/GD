// Hand-authored campaign. Every call below is an explicit design decision:
// no procedural generation is used for the 21 story levels.

import { LevelBuilder, LevelMeta } from './builder';
import { Level, Mechanic } from './types';
import { THEATRE_LEVELS } from './levels_theatre';
import { JARDINS_LEVELS } from './levels_jardins';
import { MER_LEVELS } from './levels_mer';
import { INVERSE_LEVELS } from './levels_inverse';
import { FONDATIONS_LEVELS } from './levels_fondations';
import { SERRES_LEVELS } from './levels_serres';
import { AIGUILLES_LEVELS } from './levels_aiguilles';
import { ECHOS_LEVELS } from './levels_echos';
import { MAREES_LEVELS } from './levels_marees';
import { CRISTAUX_LEVELS } from './levels_cristaux';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

/** A "Voile" gate: a tall thicket that exists in only one of the two realities. */
function veil(b: LevelBuilder, beat: number, blocked: 0 | 1, w = 58, h = 176): void {
  b.cue(beat - 1.3, 'phase', 0, blocked === 0 ? 1 : 0);
  b.thorn(beat, { w, h, phase: blocked, jump: false, lead: 0 });
}

const LATE: Mechanic[] = ['jump', 'double', 'dash', 'phase', 'gravity', 'temp', 'updraft', 'bloom', 'chrono'];

// ────────────────────────────────────────────────────────────── WORLD I
// L'Atelier des Aubes — Easy

export const level01 = make(
  {
    id: 'l01',
    index: 0,
    world: 0,
    name: 'Premier Souffle',
    subtitle: "L'aube se lève sur un escalier qui n'existe pas encore.",
    difficulty: 'Easy',
    bpm: 100,
    lengthBeats: 72,
    trackId: 'eveil',
    mechanics: ['jump', 'double'],
  },
  (b) => {
    b.hint(0.8, 'Maintiens ESPACE pour un saut complet. Un second souffle en l’air ouvre le double saut.', 'ESPACE / ↑');
    b.hint(5.2, 'Les ronces d’aube se franchissent d’un saut. Écoute la pulsation avant de t’élancer.', 'ESPACE');
    b.thorns(6, 2, 2);
    b.gap(12.5, 0.85, 'single');
    b.thorns(15, 2, 2);
    b.hint(18.6, 'Les grands vides se franchissent avec un second souffle, juste avant de retomber.', 'ESPACE ×2');
    b.gap(20, 1.35, 'double', { shards: 2 });
    b.thorns(24, 2, 2);
    b.gap(29, 0.8, 'single', { shards: 1 });
    b.thorns(32, 3, 2);
    b.gap(39, 1.35, 'double');
    b.checkpoint(44);
    b.thorns(47, 2, 2);
    b.gap(52, 0.85, 'single');
    b.thorns(55, 2, 2);
    b.gap(60, 1.35, 'double', { shards: 1 });
    b.thorns(64, 2, 2);
    b.gap(68.2, 0.8, 'single');
  },
);

export const level02 = make(
  {
    id: 'l02',
    index: 1,
    world: 0,
    name: 'Marches Célestes',
    subtitle: 'Un escalier sans rampe, suspendu entre deux nuages.',
    difficulty: 'Easy',
    bpm: 108,
    lengthBeats: 76,
    trackId: 'escalier',
    mechanics: ['jump', 'double', 'dash'],
  },
  (b) => {
    b.hint(0.8, 'Les marches de nuages défilent en cadence. Saute à chaque pulsation claire.', 'ESPACE');
    b.thorns(5, 2, 2);
    b.gap(10, 0.85, 'single');
    b.thorns(13, 2, 2);
    b.gap(18, 1.3, 'double', { shards: 2 });
    b.hint(21.2, 'En l’air, maintiens une direction et appuie sur MAJ : l’Élan franchit les grands vides.', 'MAJ / K');
    b.gap(24, 1.5, 'dash');
    b.thorns(28, 3, 2);
    b.gap(36, 0.85, 'single', { shards: 1 });
    b.checkpoint(40);
    b.thorns(43, 2, 2);
    b.gap(48, 1.5, 'dash');
    b.thorns(52, 2, 2);
    b.gap(57, 1.3, 'double');
    b.thorns(61, 3, 2);
    b.gap(68.5, 1.5, 'dash');
  },
);

export const level03 = make(
  {
    id: 'l03',
    index: 2,
    world: 0,
    name: "L'Horloge des Nuages",
    subtitle: 'Le temps y tourne à l’envers, une aiguille à la fois.',
    difficulty: 'Easy',
    bpm: 112,
    lengthBeats: 82,
    trackId: 'opaline',
    mechanics: ['jump', 'double', 'dash'],
  },
  (b) => {
    b.hint(0.8, 'Alterne les sauts et les élans sans rompre le rythme.', 'ESPACE · MAJ');
    b.thorns(5, 3, 2);
    b.gap(12, 0.85, 'single');
    b.thorns(15, 2, 2);
    b.gap(20, 1.32, 'double', { shards: 1 });
    b.thorns(23.6, 2, 2);
    b.gap(28.5, 1.5, 'dash', { shards: 1 });
    b.thorns(32, 3, 2);
    b.gap(39, 0.85, 'single');
    b.checkpoint(43.5);
    b.thorns(46.5, 2, 2);
    b.gap(51, 1.35, 'double', { shards: 1 });
    b.thorns(55, 2, 2);
    b.gap(60, 1.5, 'dash');
    b.thorns(63.6, 2, 2);
    b.gap(68.5, 0.85, 'single');
    b.thorns(71.5, 2, 2);
    b.gap(76.2, 1.3, 'double');
  },
);

export const level04 = make(
  {
    id: 'l04',
    index: 3,
    world: 0,
    name: 'Le Seuil Doré',
    subtitle: 'La dernière arche de l’Atelier ne tient que par un souffle.',
    difficulty: 'Easy',
    bpm: 118,
    lengthBeats: 88,
    trackId: 'porte',
    mechanics: ['jump', 'double', 'dash', 'temp'],
  },
  (b) => {
    b.hint(0.8, 'Les arches dorées marquent la fin de l’Atelier. Reste léger.', 'ESPACE · MAJ');
    b.thorns(5, 2, 2);
    b.gap(10, 0.9, 'single');
    b.thorns(13, 3, 2);
    b.gap(20.5, 1.35, 'double');
    b.hint(22.3, 'Les ponts de Souffle respirent : ils s’allument juste avant ton passage et s’effacent derrière toi.', 'Souffle');
    b.tempGap(25, 2.2, { shards: 1 });
    b.thorns(30, 2, 2);
    b.gap(35, 1.55, 'dash');
    b.checkpoint(39.5);
    b.tempGap(43, 2.4, { shards: 1 });
    b.thorns(48.5, 2, 2);
    b.gap(53.5, 0.9, 'single');
    b.thorns(56.5, 2, 2);
    b.gap(61.5, 1.35, 'double', { shards: 1 });
    b.thorns(65.5, 3, 2);
    b.tempGap(73, 2.3);
    b.thorns(78.3, 2, 2);
  },
);

// ────────────────────────────────────────────────────────────── WORLD II
// Le Jardin des Marées — Normal

export const level05 = make(
  {
    id: 'l05',
    index: 4,
    world: 1,
    name: 'Roseaux Lunaires',
    subtitle: 'La lune tire l’eau vers le haut ; Lumen apprend à la suivre.',
    difficulty: 'Normal',
    bpm: 116,
    lengthBeats: 84,
    trackId: 'maree',
    mechanics: ['jump', 'double', 'dash', 'temp', 'gravity', 'bloom'],
  },
  (b) => {
    b.hint(0.8, 'Le Jardin des Marées respire au rythme de la lune. Garde les pieds légers.', 'ESPACE · MAJ');
    b.thorns(5, 2, 2);
    b.gap(10, 0.9, 'single');
    b.hint(12.6, 'Marée haute : dans un bassin lumineux, la gravité s’inverse. Le plafond devient ton sol.', 'Automatique');
    b.well(14, 6, { ceilH: 150, thorns: [2.4, 4.3] });
    b.thorns(24, 2, 2);
    b.gap(27.5, 0.9, 'single');
    b.hint(30.2, 'La Fleur de rappel te propulse et rend ton Élan et ton double saut.', 'Fleur');
    b.bloomBed(32, 2, 0.48);
    b.thorns(36.5, 1, 2);
    b.gap(39.5, 1.35, 'double', { shards: 1 });
    b.tempGap(44, 2.3, { shards: 1 });
    b.checkpoint(49.5);
    b.thorns(52.5, 2, 2);
    b.well(57, 5.5, { ceilH: 160, thorns: [2.2] });
    b.thorns(64.5, 2, 2);
    b.gap(69.5, 1.55, 'dash');
    b.thorns(73.5, 2, 2);
    b.tempGap(78.2, 2.2, { shards: 1 });
  },
);

export const level06 = make(
  {
    id: 'l06',
    index: 5,
    world: 1,
    name: 'Le Pont des Lucioles',
    subtitle: 'Mille lanternes vivantes portent ceux qui osent sauter.',
    difficulty: 'Normal',
    bpm: 122,
    lengthBeats: 90,
    trackId: 'lucioles',
    mechanics: ['jump', 'double', 'dash', 'temp', 'gravity', 'updraft', 'bloom'],
  },
  (b) => {
    b.hint(0.8, 'Les lucioles dessinent le chemin. Suis leur lueur.', 'ESPACE · MAJ');
    b.thorns(5, 2, 2);
    b.gap(10, 0.9, 'single');
    b.hint(12.3, 'Les Courants ascendants prolongent ton saut : laisse-toi porter au-dessus du vide.', 'Saut + Courant');
    b.updraftGap(14.5, 2.6);
    b.thorns(20, 2, 2);
    b.gap(25, 1.35, 'double', { shards: 1 });
    b.bloomBed(29.5, 2, 0.48);
    b.thorns(33.5, 2, 2);
    b.updraftGap(38.5, 2.4, { shards: 1 });
    b.thorns(44, 2, 2);
    b.checkpoint(49.5);
    b.well(53, 5.5, { ceilH: 150, thorns: [2.3] });
    b.thorns(61, 2, 2);
    b.tempGap(66, 2.3, { shards: 1 });
    b.thorns(71.5, 2, 2);
    b.updraftGap(76.5, 2.4);
    b.thorns(85, 2, 2);
  },
);

export const level07 = make(
  {
    id: 'l07',
    index: 6,
    world: 1,
    name: 'Reflets Perdus',
    subtitle: 'Sous la surface, un autre jardin répond à chacun de tes pas.',
    difficulty: 'Normal',
    bpm: 126,
    lengthBeats: 92,
    trackId: 'miroir',
    mechanics: ['jump', 'double', 'dash', 'temp', 'gravity', 'updraft', 'bloom'],
  },
  (b) => {
    b.hint(0.8, 'Les reflets annoncent les Souffles : lis la lumière avant de t’élancer.', 'Souffle');
    b.thorns(5, 2, 2);
    b.tempGap(10, 2.3, { shards: 1 });
    b.thorns(15, 2, 2);
    b.gap(20, 1.35, 'double', { shards: 1 });
    b.well(24, 5.5, { ceilH: 160, thorns: [2.2] });
    b.thorns(31, 2, 2);
    b.tempGap(36, 2.4, { shards: 1 });
    b.gap(41.5, 0.9, 'single');
    b.bloomBed(45, 2, 0.48);
    b.thorns(49, 3, 2);
    b.checkpoint(56.5);
    b.updraftGap(59.5, 2.5);
    b.thorns(64, 2, 2);
    b.tempGap(69, 2.4);
    b.gap(74, 1.5, 'dash');
    b.thorns(78, 2, 2);
    b.well(83, 5, { ceilH: 150, thorns: [2.0] });
  },
);

export const level08 = make(
  {
    id: 'l08',
    index: 7,
    world: 1,
    name: 'La Danse des Lotus',
    subtitle: 'La marée monte, les fleurs s’ouvrent, le jardin entier chante.',
    difficulty: 'Normal',
    bpm: 130,
    lengthBeats: 98,
    trackId: 'lotus',
    mechanics: ['jump', 'double', 'dash', 'temp', 'gravity', 'updraft', 'bloom'],
  },
  (b) => {
    b.hint(0.8, 'Tout le jardin danse avec toi : fleurs, courants et marées se répondent.', 'Toutes les mécaniques');
    b.thorns(5, 3, 2);
    b.gap(12, 0.9, 'single');
    b.well(15.5, 6, { ceilH: 150, thorns: [2.3, 4.3] });
    b.thorns(24, 2, 2);
    b.bloomBed(29, 2, 0.48);
    b.gap(33.5, 1.35, 'double', { shards: 1 });
    b.updraftGap(37.5, 2.5, { shards: 1 });
    b.thorns(42.5, 2, 2);
    b.tempGap(47.5, 2.4, { shards: 1 });
    b.checkpoint(52.5);
    b.gap(55.5, 1.55, 'dash');
    b.thorns(59.5, 2, 2);
    b.well(64.5, 6, { ceilH: 160, thorns: [2.2, 4.1] });
    b.thorns(73, 2, 2);
    b.bloomBed(78, 2, 0.48);
    b.tempGap(82.5, 2.4);
    b.thorns(87.5, 2, 2);
    b.gap(92, 1.35, 'double');
  },
);

// ────────────────────────────────────────────────────────────── WORLD III
// La Bibliothèque des Échos — Normal → Hard

export const level09 = make(
  {
    id: 'l09',
    index: 8,
    world: 2,
    name: 'Le Livre des Vents',
    subtitle: 'Une page se tourne ; le monde change de réalité.',
    difficulty: 'Normal',
    bpm: 128,
    lengthBeats: 92,
    trackId: 'pages',
    mechanics: ['jump', 'double', 'dash', 'phase', 'temp', 'gravity', 'updraft'],
  },
  (b) => {
    b.hint(0.8, 'La Bibliothèque des Échos ouvre ses rayonnages. Reste à l’écoute.', 'ESPACE · MAJ');
    b.thorns(5, 2, 2);
    b.hint(8.3, 'Le Voile (E) fait passer Lumen entre l’Encre et l’Or. Les grands voiles mauves n’existent que dans une réalité.', 'E / ↓');
    b.thorns(5, 2, 2);
    veil(b, 11, 0);
    b.thorns(13, 1, 2);
    veil(b, 17.5, 1);
    b.gap(21, 0.9, 'single', { shards: 1 });
    b.thorns(24.5, 2, 2);
    b.tempGap(29.5, 2.3, { shards: 1 });
    veil(b, 34.5, 0);
    b.gap(37.5, 1.35, 'double');
    b.thorns(42, 2, 2);
    b.updraftGap(47, 2.4);
    b.checkpoint(52.5);
    veil(b, 56, 1);
    b.thorns(58.5, 3, 2);
    b.well(65.5, 5.5, { ceilH: 150, thorns: [2.2] });
    veil(b, 73, 0);
    b.thorns(76, 2, 2);
    b.tempGap(81, 2.3, { shards: 1 });
    veil(b, 86.5, 1);
    b.thorns(89, 1, 2);
  },
);

export const level10 = make(
  {
    id: 'l10',
    index: 9,
    world: 2,
    name: 'Marges du Monde',
    subtitle: 'Dans la marge, les ronces poussent entre les lignes.',
    difficulty: 'Hard',
    bpm: 134,
    lengthBeats: 96,
    trackId: 'encre',
    mechanics: ['jump', 'double', 'dash', 'phase', 'temp', 'gravity', 'updraft'],
  },
  (b) => {
    b.hint(0.8, 'Les ronces mauves ne vivent que dans une seule réalité. Le Voile tranche entre elles.', 'E / ↓');
    b.thorns(5, 3, 2);
    veil(b, 12.5, 0);
    b.gap(15.5, 0.9, 'single', { shards: 1 });
    b.thorns(18.5, 2, 2);
    veil(b, 23.5, 1);
    b.gap(26.5, 1.35, 'double', { shards: 1 });
    b.tempGap(31, 2.3);
    b.thorns(36, 3, 2);
    veil(b, 43, 0);
    b.well(46, 5.5, { ceilH: 155, thorns: [2.2] });
    b.gap(53.5, 1.5, 'dash');
    b.checkpoint(58.5);
    veil(b, 61, 1);
    b.thorns(63.5, 2, 2);
    b.updraftGap(68.5, 2.4);
    veil(b, 73.5, 0);
    b.tempGap(76.5, 2.3, { shards: 1 });
    b.thorns(81.5, 2, 2);
    veil(b, 86.5, 1);
    b.gap(89, 0.9, 'single');
    b.thorns(93.8, 1, 2);
  },
);

export const level11 = make(
  {
    id: 'l11',
    index: 10,
    world: 2,
    name: 'Les Voix Enlacées',
    subtitle: 'Quand les pages crient, le temps lui-même retient son souffle.',
    difficulty: 'Hard',
    bpm: 138,
    lengthBeats: 100,
    trackId: 'choeur',
    mechanics: ['jump', 'double', 'dash', 'phase', 'temp', 'gravity', 'updraft', 'chrono'],
  },
  (b) => {
    b.hint(0.8, 'Les dalles de papier se franchissent d’un saut léger. Ne t’arrête pas.', 'ESPACE');
    b.hint(8.3, 'Maintiens Q pour la Chronostase : le monde ralentit, pas la musique. La jauge se recharge avec le temps et les fragments.', 'Q / RALENTI');
    b.thorns(5, 2, 2);
    b.gap(10, 0.9, 'single');
    veil(b, 13, 0);
    b.tempGap(16, 2.3, { shards: 1 });
    b.thorns(21, 2, 2);
    b.gap(26, 1.35, 'double', { shards: 1 });
    veil(b, 30, 1);
    b.thorns(33, 2, 2);
    b.updraftGap(40, 2.4);
    b.checkpoint(46.5);
    veil(b, 48.5, 0);
    b.hops(51.5, [
      { len: 1.8, h: 0 },
      { len: 1.8, h: 45, gap: 0.5 },
      { len: 1.8, h: 85, gap: 0.5 },
      { len: 2.0, h: 0, gap: 0.55 },
    ]);
    b.thorns(62.5, 2, 2);
    veil(b, 67.5, 1);
    b.tempGap(70.5, 2.3, { shards: 1 });
    b.thorns(75.5, 2, 2);
    b.well(80.5, 5.5, { ceilH: 150, thorns: [2.2] });
    veil(b, 88.5, 0);
    b.gap(91, 0.9, 'single');
    b.thorns(94, 2, 2);
  },
);

export const level12 = make(
  {
    id: 'l12',
    index: 11,
    world: 2,
    name: 'Le Dernier Chapitre',
    subtitle: 'Referme le livre avant que l’encre ne prenne vie.',
    difficulty: 'Hard',
    bpm: 142,
    lengthBeats: 104,
    trackId: 'epilogue',
    mechanics: ['jump', 'double', 'dash', 'phase', 'temp', 'gravity', 'updraft', 'chrono', 'bloom'],
  },
  (b) => {
    b.hint(0.8, 'Le dernier chapitre mélange toutes les écritures de la Bibliothèque.', 'Toutes les mécaniques');
    b.thorns(5, 2, 2);
    b.tempGap(10, 2.3, { shards: 1 });
    veil(b, 15, 0);
    b.gap(18, 0.9, 'single');
    b.thorns(21, 2, 2);
    b.gap(26, 1.35, 'double', { shards: 1 });
    veil(b, 30, 1);
    b.well(33, 5.5, { ceilH: 150, thorns: [2.2] });
    b.bloomBed(41, 2, 0.48);
    b.hops(45.5, [
      { len: 1.7, h: 0 },
      { len: 1.7, h: 45, gap: 0.5 },
      { len: 1.7, h: 85, gap: 0.5 },
      { len: 1.8, h: 0, gap: 0.5 },
    ]);
    b.checkpoint(56.5);
    veil(b, 59.5, 0);
    b.updraftGap(62.5, 2.4);
    veil(b, 67.5, 1);
    b.thorns(70, 2, 2);
    b.tempGap(77, 2.3, { shards: 1 });
    veil(b, 82, 0);
    b.gap(85, 1.5, 'dash');
    veil(b, 89, 1);
    b.thorns(91.5, 2, 2);
    b.well(96, 5, { ceilH: 150, thorns: [2.0] });
  },
);

// ────────────────────────────────────────────────────────────── WORLD IV
// L'Horloge de Verre — Hard → Expert

export const level13 = make(
  {
    id: 'l13',
    index: 12,
    world: 3,
    name: 'Mécanique Céleste',
    subtitle: 'Les engrenages du ciel s’engrènent sur chaque temps fort.',
    difficulty: 'Hard',
    bpm: 140,
    lengthBeats: 106,
    trackId: 'rouages',
    mechanics: LATE,
  },
  (b) => {
    b.hint(0.8, 'L’Horloge de Verre compte chaque seconde. Les cloches qui flottent ne pardonnent pas.', 'ESPACE · MAJ');
    b.thorns(5, 3, 2);
    b.orb(7, 215);
    b.tempGap(12, 2.3, { shards: 1 });
    veil(b, 17, 0);
    b.gap(20, 1.35, 'double', { shards: 1 });
    b.thorns(24, 3, 2);
    veil(b, 31, 1);
    b.hops(34, [
      { len: 1.7, h: 0 },
      { len: 1.7, h: 45, gap: 0.5 },
      { len: 1.7, h: 85, gap: 0.5 },
      { len: 1.7, h: 50, gap: 0.55 },
      { len: 1.8, h: 0, gap: 0.5 },
    ]);
    b.checkpoint(46.5);
    b.well(49.5, 5.5, { ceilH: 155, thorns: [2.2] });
    veil(b, 57, 0);
    b.updraftGap(60, 2.4);
    veil(b, 65, 1);
    b.thorns(67.5, 2, 2);
    b.gap(72.5, 1.5, 'dash');
    veil(b, 76.5, 0);
    b.tempGap(79.5, 2.3, { shards: 1 });
    b.thorns(84.5, 2, 2);
    veil(b, 89.5, 1);
    b.gap(92, 0.9, 'single');
    b.well(95, 5.2, { ceilH: 150, thorns: [2.0] });
  },
);

export const level14 = make(
  {
    id: 'l14',
    index: 13,
    world: 3,
    name: 'Le Balancier',
    subtitle: 'Un pas de travers, et le verre se souviendra de toi.',
    difficulty: 'Hard',
    bpm: 144,
    lengthBeats: 108,
    trackId: 'balancier',
    mechanics: LATE,
  },
  (b) => {
    b.hint(0.8, 'Les ponts de Souffle sont plus courts ici. Écoute le balancier avant de sauter.', 'Souffle');
    b.thorns(5, 2, 2);
    b.gap(10, 0.9, 'single');
    b.tempGap(13, 2.3, { period: 5, active: 3.4, shards: 1 });
    b.thorns(18, 2, 2);
    veil(b, 23, 0);
    b.well(26, 5.5, { ceilH: 150, thorns: [2.2] });
    b.gap(33.5, 1.35, 'double', { shards: 1 });
    b.thorns(37.5, 3, 2);
    veil(b, 44.5, 1);
    b.updraftGap(47.5, 2.4);
    b.hops(51.5, [
      { len: 1.6, h: 0 },
      { len: 1.6, h: 45, gap: 0.45 },
      { len: 1.6, h: 85, gap: 0.45 },
      { len: 1.8, h: 0, gap: 0.5 },
    ]);
    b.checkpoint(62.5);
    veil(b, 65.5, 0);
    b.thorns(68, 2, 2);
    b.tempGap(73, 2.3, { period: 5, active: 3.4, shards: 1 });
    b.thorns(78, 2, 2);
    veil(b, 83, 1);
    b.gap(86, 1.5, 'dash');
    b.thorns(90, 3, 2);
    veil(b, 97, 0);
    b.gap(99.5, 0.9, 'single');
    b.thorns(102.5, 2, 2);
  },
);

export const level15 = make(
  {
    id: 'l15',
    index: 14,
    world: 3,
    name: 'Cristaux de Minuit',
    subtitle: 'Chaque aiguille est un cristal ; chaque seconde, une arête.',
    difficulty: 'Expert',
    bpm: 148,
    lengthBeats: 112,
    trackId: 'prisme',
    mechanics: LATE,
  },
  (b) => {
    b.hint(0.8, 'Les cristaux de minuit bordent les gouffres. Enchaîne sans hésiter.', 'Toutes les mécaniques');
    b.thorns(5, 3, 2);
    b.orb(7, 215);
    b.gap(12, 0.9, 'single');
    b.gap(15.5, 1.35, 'double', { shards: 1 });
    veil(b, 20, 0);
    b.tempGap(23, 2.3, { period: 5, active: 3.5, shards: 1 });
    b.thorns(28, 2, 2);
    b.well(33, 5.5, { ceilH: 150, thorns: [2.2] });
    b.hops(41, [
      { len: 1.6, h: 0 },
      { len: 1.6, h: 45, gap: 0.45 },
      { len: 1.6, h: 85, gap: 0.45 },
      { len: 1.6, h: 50, gap: 0.5 },
      { len: 1.7, h: 0, gap: 0.5 },
    ]);
    b.checkpoint(53.5);
    veil(b, 55.5, 1);
    b.updraftGap(58.5, 2.4);
    b.gap(63.5, 1.5, 'dash');
    veil(b, 67.5, 0);
    b.thorns(70, 3, 2);
    b.tempGap(77, 2.3, { period: 5, active: 3.5, shards: 1 });
    b.thorns(82, 2, 2);
    veil(b, 87, 1);
    b.gap(90, 1.35, 'double');
    b.well(93.5, 5.2, { ceilH: 150, thorns: [2.0] });
    b.thorns(102, 3, 2);
  },
);

export const level16 = make(
  {
    id: 'l16',
    index: 15,
    world: 3,
    name: 'La Grande Roue',
    subtitle: 'Tout tourne : les aiguilles, le ciel, et le sol sous tes pas.',
    difficulty: 'Expert',
    bpm: 152,
    lengthBeats: 116,
    trackId: 'carrousel',
    mechanics: LATE,
  },
  (b) => {
    b.hint(0.8, 'La Grande Roue ne ralentit jamais. Toi seul décides quand plier le temps.', 'Toutes les mécaniques');
    b.thorns(5, 2, 2);
    b.tempGap(10, 2.3, { period: 5, active: 3.3, shards: 1 });
    veil(b, 15, 0);
    b.gap(18, 0.9, 'single');
    b.gap(21.5, 1.35, 'double', { shards: 1 });
    b.thorns(25.5, 3, 2);
    veil(b, 32.5, 1);
    b.well(35.5, 5.5, { ceilH: 150, thorns: [2.2] });
    b.bloomBed(43.5, 2, 0.48);
    b.hops(47.5, [
      { len: 1.6, h: 0 },
      { len: 1.6, h: 45, gap: 0.45 },
      { len: 1.6, h: 85, gap: 0.45 },
      { len: 1.6, h: 50, gap: 0.5 },
      { len: 1.7, h: 0, gap: 0.5 },
    ]);
    b.checkpoint(59.5);
    veil(b, 62.5, 0);
    b.updraftGap(65.5, 2.4);
    veil(b, 70.5, 1);
    b.thorns(73, 3, 2);
    b.tempGap(80, 2.3, { period: 5, active: 3.4, shards: 1 });
    veil(b, 85.5, 0);
    b.gap(88.5, 1.5, 'dash');
    b.thorns(92.5, 2, 2);
    veil(b, 97.5, 1);
    b.tempGap(100.5, 2.3, { period: 5, active: 3.2 });
    b.well(105.5, 5, { ceilH: 150, thorns: [2.0] });
  },
);

// ────────────────────────────────────────────────────────────── WORLD V
// Le Cœur du Zénith — Expert → Master

export const level17 = make(
  {
    id: 'l17',
    index: 16,
    world: 4,
    name: 'Les Racines du Ciel',
    subtitle: 'Sous le soleil noir, des racines d’or tiennent le firmament.',
    difficulty: 'Expert',
    bpm: 150,
    lengthBeats: 120,
    trackId: 'seve',
    mechanics: LATE,
  },
  (b) => {
    b.hint(0.8, 'Le Cœur du Zénith. Ici, chaque erreur laisse une trace de cendre.', 'Toutes les mécaniques');
    b.thorns(5, 3, 2);
    b.gap(12, 0.9, 'single');
    veil(b, 15, 0);
    b.tempGap(18, 2.3, { period: 5, active: 3.4, shards: 1 });
    b.thorns(23, 2, 2);
    b.gap(28, 1.35, 'double', { shards: 1 });
    veil(b, 32, 1);
    b.well(35, 5.5, { ceilH: 150, thorns: [2.2] });
    b.updraftGap(43.5, 2.4);
    b.hops(47.5, [
      { len: 1.6, h: 0 },
      { len: 1.6, h: 45, gap: 0.45 },
      { len: 1.6, h: 85, gap: 0.45 },
      { len: 1.6, h: 50, gap: 0.5 },
      { len: 1.7, h: 0, gap: 0.5 },
    ]);
    b.checkpoint(59.5);
    veil(b, 62.5, 0);
    b.thorns(65, 3, 2);
    b.orb(67, 215);
    b.tempGap(72, 2.3, { period: 5, active: 3.3, shards: 1 });
    veil(b, 77, 1);
    b.gap(80, 0.9, 'single');
    b.bloomBed(84, 2, 0.48);
    veil(b, 89.5, 0);
    b.well(92.5, 5.2, { ceilH: 150, thorns: [2.0] });
    b.gap(101.5, 1.5, 'dash');
    b.thorns(105.5, 3, 2);
    b.well(112, 4.6, { ceilH: 145, thorns: [2.0] });
  },
);

export const level18 = make(
  {
    id: 'l18',
    index: 17,
    world: 4,
    name: "Cathédrale d'Éclipses",
    subtitle: 'Deux soleils se dévorent au-dessus des vitraux.',
    difficulty: 'Expert',
    bpm: 154,
    lengthBeats: 122,
    trackId: 'eclipse1',
    mechanics: LATE,
  },
  (b) => {
    b.hint(0.8, 'Les voiles mauves se répondent d’un pilier à l’autre. Change de réalité au bon moment.', 'E / ↓');
    b.thorns(5, 3, 2);
    b.orb(7, 215);
    b.tempGap(12, 2.3, { period: 5, active: 3.2, shards: 1 });
    veil(b, 17, 0);
    b.gap(20, 1.35, 'double', { shards: 1 });
    b.thorns(24, 3, 2);
    veil(b, 31, 1);
    b.well(34, 5.5, { ceilH: 150, thorns: [2.2] });
    b.updraftGap(42.5, 2.4);
    b.hops(46.5, [
      { len: 1.5, h: 0 },
      { len: 1.5, h: 45, gap: 0.45 },
      { len: 1.5, h: 85, gap: 0.45 },
      { len: 1.5, h: 50, gap: 0.5 },
      { len: 1.6, h: 0, gap: 0.5 },
    ]);
    b.checkpoint(57.5);
    veil(b, 61.5, 0);
    b.thorns(64, 3, 2);
    veil(b, 71, 1);
    b.tempGap(74, 2.3, { period: 5, active: 3.2, shards: 1 });
    veil(b, 79, 0);
    b.gap(82, 0.9, 'single');
    b.gap(85.5, 1.5, 'dash');
    veil(b, 89.5, 1);
    b.thorns(92, 3, 2);
    b.well(99, 5.2, { ceilH: 150, thorns: [2.0] });
    veil(b, 107.5, 0);
    b.thorns(110, 2, 2);
    b.gap(114.5, 0.9, 'single');
    b.thorns(118, 1, 2);
  },
);

export const level19 = make(
  {
    id: 'l19',
    index: 18,
    world: 4,
    name: 'Le Chant du Zénith',
    subtitle: 'Le chœur des éclipses chante plus vite que ton cœur.',
    difficulty: 'Master',
    bpm: 158,
    lengthBeats: 130,
    trackId: 'eclipse2',
    mechanics: LATE,
  },
  (b) => {
    b.hint(0.8, 'Le Chant s’accélère. Chaque Souffle s’ouvre pour un battement, pas plus.', 'Toutes les mécaniques');
    b.thorns(5, 3, 2);
    b.orb(7, 215);
    b.gap(12, 0.9, 'single');
    b.tempGap(15, 2.3, { period: 4.6, active: 2.9, shards: 1 });
    veil(b, 20, 0);
    b.gap(23, 1.35, 'double', { shards: 1 });
    b.thorns(27, 3, 2);
    veil(b, 34, 1);
    b.well(37, 5.5, { ceilH: 150, thorns: [2.2] });
    b.updraftGap(45.5, 2.4);
    b.hops(49.5, [
      { len: 1.5, h: 0 },
      { len: 1.5, h: 45, gap: 0.42 },
      { len: 1.5, h: 85, gap: 0.42 },
      { len: 1.5, h: 50, gap: 0.45 },
      { len: 1.6, h: 0, gap: 0.48 },
    ]);
    b.checkpoint(60.5);
    veil(b, 63.5, 0);
    b.thorns(66, 3, 2);
    b.tempGap(73, 2.3, { period: 4.6, active: 2.9, shards: 1 });
    veil(b, 78, 1);
    b.gap(81, 0.9, 'single');
    b.gap(84.5, 1.5, 'dash');
    veil(b, 88.5, 0);
    b.bloomBed(91.5, 2, 0.48);
    veil(b, 97.5, 1);
    b.well(100.5, 5.2, { ceilH: 150, thorns: [2.0] });
    veil(b, 109, 0);
    b.thorns(111.5, 3, 2);
    b.tempGap(118.5, 2.3, { period: 4.6, active: 2.9 });
    b.thorns(125, 2, 1.8);
  },
);

export const level20 = make(
  {
    id: 'l20',
    index: 19,
    world: 4,
    name: 'Bris de Couronne',
    subtitle: 'La couronne du Zénith s’est brisée en mille éclats.',
    difficulty: 'Master',
    bpm: 164,
    lengthBeats: 130,
    trackId: 'couronne',
    mechanics: LATE,
  },
  (b) => {
    b.hint(0.8, 'Les éclats de couronne tracent une route étroite. Reste précis.', 'Toutes les mécaniques');
    b.thorns(5, 3, 2);
    b.tempGap(12, 2.3, { period: 4.4, active: 2.8, shards: 1 });
    veil(b, 17, 0);
    b.gap(20, 1.35, 'double', { shards: 1 });
    b.thorns(24, 3, 2);
    veil(b, 31, 1);
    b.well(34, 5.5, { ceilH: 150, thorns: [2.2] });
    b.hops(42, [
      { len: 1.4, h: 0 },
      { len: 1.4, h: 45, gap: 0.45 },
      { len: 1.4, h: 85, gap: 0.45 },
      { len: 1.4, h: 50, gap: 0.48 },
      { len: 1.5, h: 0, gap: 0.5 },
    ]);
    b.checkpoint(52.5);
    veil(b, 55.5, 0);
    b.updraftGap(58.5, 2.4);
    veil(b, 63, 1);
    b.thorns(65.5, 3, 2);
    b.tempGap(72.5, 2.3, { period: 4.4, active: 2.8, shards: 1 });
    veil(b, 77.5, 0);
    b.gap(80.5, 0.9, 'single');
    b.gap(84, 1.5, 'dash');
    veil(b, 88, 1);
    b.bloomBed(91, 2, 0.48);
    b.well(96.5, 5.2, { ceilH: 150, thorns: [2.0] });
    veil(b, 105, 0);
    b.thorns(107.5, 3, 2);
    b.tempGap(114.5, 2.3, { period: 4.4, active: 2.8 });
    veil(b, 120, 1);
    b.thorns(122.5, 3, 2);
  },
);

export const level21 = make(
  {
    id: 'l21',
    index: 20,
    world: 4,
    name: 'VELUM',
    subtitle: 'Au bout de la nuit, une dernière aube. Ouvre-la.',
    difficulty: 'Master',
    bpm: 172,
    lengthBeats: 140,
    trackId: 'derniere_aube',
    mechanics: LATE,
  },
  (b) => {
    b.hint(0.8, 'Tout ce que tu as appris converge ici. Respire. Écoute. Traverse.', 'Toutes les mécaniques');
    b.thorns(5, 3, 2);
    b.orb(7, 215);
    b.gap(12, 0.9, 'single');
    b.tempGap(15, 2.3, { period: 4.4, active: 2.8, shards: 1 });
    veil(b, 20, 0);
    b.gap(23, 1.35, 'double', { shards: 1 });
    b.thorns(27, 3, 2);
    veil(b, 34, 1);
    b.well(37, 5.5, { ceilH: 150, thorns: [2.2] });
    b.updraftGap(45.5, 2.4);
    veil(b, 50, 0);
    b.hops(53, [
      { len: 1.6, h: 0 },
      { len: 1.6, h: 45, gap: 0.45 },
      { len: 1.6, h: 85, gap: 0.45 },
      { len: 1.6, h: 50, gap: 0.48 },
      { len: 1.8, h: 0, gap: 0.5 },
    ]);
    b.checkpoint(63.5);
    veil(b, 66.5, 1);
    b.bloomBed(69, 2, 0.48);
    b.well(74.5, 5.2, { ceilH: 150, thorns: [2.0] });
    veil(b, 83, 0);
    b.thorns(85.5, 3, 2);
    b.tempGap(92.5, 2.3, { period: 4.4, active: 2.8, shards: 1 });
    veil(b, 98.5, 1);
    b.gap(101.5, 0.9, 'single');
    b.gap(105, 1.5, 'dash');
    veil(b, 109, 0);
    b.thorns(111.5, 3, 2);
    b.tempGap(118.5, 2.3, { period: 4.4, active: 2.8 });
    veil(b, 124, 1);
    b.thorns(126.5, 4, 2);
    b.gap(135, 1.35, 'double');
  },
);

export const CAMPAIGN_LEVELS: Level[] = [
  level01,
  level02,
  level03,
  level04,
  level05,
  level06,
  level07,
  level08,
  level09,
  level10,
  level11,
  level12,
  level13,
  level14,
  level15,
  level16,
  level17,
  level18,
  level19,
  level20,
  level21,
  ...THEATRE_LEVELS,
  ...JARDINS_LEVELS,
  ...MER_LEVELS,
  ...INVERSE_LEVELS,
  ...FONDATIONS_LEVELS,
  ...SERRES_LEVELS,
  ...AIGUILLES_LEVELS,
  ...ECHOS_LEVELS,
  ...MAREES_LEVELS,
  ...CRISTAUX_LEVELS,
];

/** Levels that can be reflected in Mode Miroir (the 29 historical levels, before Worlds X–XIII). */
export const MIRROR_LEVELS: Level[] = CAMPAIGN_LEVELS.filter((l) => !l.noMirror);

export function getLevel(id: string): Level | undefined {
  return CAMPAIGN_LEVELS.find((l) => l.id === id);
}

export function levelByIndex(index: number): Level {
  return CAMPAIGN_LEVELS[Math.max(0, Math.min(CAMPAIGN_LEVELS.length - 1, index))];
}
