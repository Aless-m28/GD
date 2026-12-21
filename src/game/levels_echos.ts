// World XIII — Les Échos (v2.7). Four hand-authored levels (50 to 53) built
// around echo locks: running over a pad releases an echo copy of Lumen; 1 to 2
// beats later the copy replays the jump and opens or closes the passage for a
// few beats. Each level has its own palette, light, forms (see LEVEL_LOOKS in
// worlds.ts) and track, and stays out of Mode Miroir.

import { LevelBuilder, LevelMeta } from './builder';
import { Level } from './types';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

// ────────────────────────────────────────────────────────────── 50 · Les Échos

export const level50 = make(
  {
    id: 'l50',
    index: 49,
    world: 12,
    name: 'Les Échos',
    subtitle: 'Les premiers échos répondent à tes sauts : déclenche-les sur la dalle, ils ouvrent le passage un ou deux temps plus tard.',
    difficulty: 'Hard',
    bpm: 146,
    lengthBeats: 100,
    trackId: 'murmure',
    mechanics: ['jump', 'double', 'dash', 'echolock'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Nouveau : les échos. Cours sur la dalle lumineuse pour libérer une copie de ton saut ; un à deux temps plus tard, elle ouvre ou referme le passage. Un passage fermé bloque sans tuer.', 'Écho · Rythme');
    b.thorns(5, 2, 2);
    b.echoLock(12, { delay: 1.5, hold: 2, mode: 'open' });
    b.gap(16, 1.35, 'double', { shards: 1 });
    b.echoLock(23, { delay: 2, hold: 2, mode: 'open' });
    b.thorns(28, 2, 2);
    b.checkpoint(34);
    b.echoLock(37, { delay: 1, hold: 1.8, mode: 'close' });
    b.gap(43, 0.9, 'single');
    b.echoLock(49, { delay: 1.5, hold: 2, mode: 'open' });
    b.gap(55, 1.35, 'double', { shards: 1 });
    b.echoLock(62, { delay: 2, hold: 2, mode: 'close' });
    b.thorns(69, 2, 2);
    b.echoLock(78, { delay: 1.5, hold: 2, mode: 'open' });
    b.gap(83, 1.35, 'double', { shards: 1 });
    b.echoLock(90, { delay: 1.5, hold: 2, mode: 'open' });
    b.thorns(95, 1, 2);
  },
);

// ────────────────────────────────────────────────────────────── 51 · Le Reflet Retardé

export const level51 = make(
  {
    id: 'l51',
    index: 50,
    world: 12,
    name: 'Le Reflet Retardé',
    subtitle: 'Les échos se répondent en retard : certains ouvrent, d’autres referment le passage le temps que tu les dépasses.',
    difficulty: 'Hard',
    bpm: 152,
    lengthBeats: 108,
    trackId: 'reflet',
    mechanics: ['jump', 'double', 'dash', 'echolock'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Le Reflet Retardé : un écho « fermant » referme la dalle sur ton passage. Laisse-le agir, attends qu’il se rouvre, puis élance-toi.', 'Écho · Patience');
    b.echoLock(6, { delay: 1, hold: 1.8, mode: 'open' });
    b.thorns(10, 2, 2);
    b.gap(17, 0.9, 'single');
    b.echoLock(23, { delay: 2, hold: 2, mode: 'open' });
    b.echoLock(30, { delay: 1, hold: 1.8, mode: 'close' });
    b.gap(36, 1.35, 'double', { shards: 1 });
    b.checkpoint(40);
    b.echoLock(43, { delay: 1.5, hold: 2, mode: 'close' });
    b.thorns(48, 2, 2);
    b.echoLock(56, { delay: 1.5, hold: 2, mode: 'open' });
    b.gap(61, 0.9, 'single', { shards: 1 });
    b.echoLock(68, { delay: 2, hold: 2, mode: 'close' });
    b.thorns(74, 2, 2);
    b.echoLock(83, { delay: 1, hold: 1.8, mode: 'open' });
    b.gap(88, 1.35, 'double', { shards: 1 });
    b.echoLock(95, { delay: 1.5, hold: 2, mode: 'open' });
    b.thorns(100, 1, 2);
  },
);

// ────────────────────────────────────────────────────────────── 52 · La Galerie des Ondes

export const level52 = make(
  {
    id: 'l52',
    index: 51,
    world: 12,
    name: 'La Galerie des Ondes',
    subtitle: 'Dans la galerie, les ondes se croisent : échos ouverts, échos refermés et gouffres se répondent sans répit.',
    difficulty: 'Master',
    bpm: 158,
    lengthBeats: 112,
    trackId: 'onde',
    mechanics: ['jump', 'double', 'dash', 'echolock'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'La Galerie des Ondes : alterne les échos qui ouvrent et ceux qui referment. Sur chaque écho, garde le tempo : le passage suit ton propre saut.', 'Écho · Alternance');
    b.thorns(5, 2, 2);
    b.echoLock(13, { delay: 2, hold: 2, mode: 'open' });
    b.gap(18, 1.35, 'double', { shards: 1 });
    b.echoLock(26, { delay: 1.5, hold: 2, mode: 'close' });
    b.thorns(32, 2, 2);
    b.echoLock(40, { delay: 1, hold: 1.8, mode: 'open' });
    b.checkpoint(44);
    b.gap(47, 0.9, 'single', { shards: 1 });
    b.echoLock(54, { delay: 2, hold: 2, mode: 'close' });
    b.thorns(60, 2, 2);
    b.echoLock(69, { delay: 1.5, hold: 2, mode: 'open' });
    b.gap(74, 1.35, 'double', { shards: 1 });
    b.echoLock(82, { delay: 1, hold: 1.8, mode: 'open' });
    b.gap(86, 0.9, 'single');
    b.echoLock(94, { delay: 2, hold: 2, mode: 'close' });
    b.thorns(100, 2, 2);
    b.echoLock(108, { delay: 1, hold: 1.8, mode: 'open' });
  },
);

// ────────────────────────────────────────────────────────────── 53 · Le Chœur des Éclats

export const level53 = make(
  {
    id: 'l53',
    index: 52,
    world: 12,
    name: 'Le Chœur des Éclats',
    subtitle: 'Au sommet du monde XIII, les échos chantent en chœur : ouvertures, fermetures et gouffres sur une seule pulsation.',
    difficulty: 'Master',
    bpm: 164,
    lengthBeats: 122,
    trackId: 'eclat',
    mechanics: ['jump', 'double', 'dash', 'echolock'],
    noMirror: true,
  },
  (b) => {
    b.hint(0.8, 'Le Chœur des Éclats mêle tout : échos ouverts, échos refermés, ronces et gouffres. Déclenche chaque dalle, lis le temps, puis passe quand le chœur s’ouvre.', 'Écho · Maîtrise');
    b.echoLock(6, { delay: 1, hold: 1.8, mode: 'open' });
    b.thorns(10, 2, 2);
    b.echoLock(19, { delay: 2, hold: 2, mode: 'close' });
    b.gap(25, 0.9, 'single', { shards: 1 });
    b.echoLock(33, { delay: 1.5, hold: 2, mode: 'open' });
    b.thorns(38, 2, 2);
    b.checkpoint(45);
    b.gap(48, 1.35, 'double', { shards: 1 });
    b.echoLock(56, { delay: 1, hold: 1.8, mode: 'close' });
    b.thorns(63, 2, 2);
    b.echoLock(72, { delay: 1.5, hold: 2, mode: 'open' });
    b.gap(77, 0.9, 'single', { shards: 1 });
    b.echoLock(85, { delay: 2, hold: 2, mode: 'close' });
    b.echoLock(94, { delay: 1, hold: 1.8, mode: 'open' });
    b.thorns(99, 2, 2);
    b.gap(106, 1.35, 'double', { shards: 1 });
    b.echoLock(114, { delay: 1.5, hold: 2, mode: 'open' });
  },
);

export const ECHOS_LEVELS: Level[] = [level50, level51, level52, level53];
