// World VI — Le Théâtre des Heures. Six hand-authored levels that introduce the
// two new mechanics of v1.1: Rature (rewriting the last jump) and Écho (Lumen's
// delayed echo ringing diapasons to open curtains of echo). Levels 26 and 27
// are Master levels with a demanding, fair ending sequence.
//
// Spacing rule of the house: after a curtain of echo, the stage keeps ~600 px
// of clean floor so the reflected curtain of Mode Miroir has room for its
// re-tuned diapason.

import { LevelBuilder, LevelMeta } from './builder';
import { Level, Mechanic } from './types';

function make(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

/** A "Voile" gate, as in the first five worlds. */
function veil(b: LevelBuilder, beat: number, blocked: 0 | 1, w = 58, h = 176): void {
  b.cue(beat - 1.3, 'phase', 0, blocked === 0 ? 1 : 0);
  b.thorn(beat, { w, h, phase: blocked, jump: false, lead: 0 });
}

/** Breathing bridge tuned for a stage where Rature may have delayed the runner. */
const BRIDGE = { period: 5.6, active: 4.0 };

// ────────────────────────────────────────────────────────────── 22 · Rature

export const level22 = make(
  {
    id: 'l22',
    index: 21,
    world: 5,
    name: 'Le Rideau se Lève',
    subtitle: 'Un mur d’encre barre la scène. Réécris ton saut, et il s’efface.',
    difficulty: 'Normal',
    bpm: 132,
    lengthBeats: 92,
    trackId: 'rideau',
    mechanics: ['jump', 'double', 'dash', 'rewrite'],
  },
  (b) => {
    b.hint(0.8, 'Un mur d’encre ? Saute, puis appuie sur X (RATURE) : ton saut est réécrit et le mur s’efface.', 'X · Rature');
    b.thorns(5, 2, 2);
    b.gap(10, 0.9, 'single');
    b.rewriteWall(16);
    b.shardAt(17.3, 34);
    b.gap(22, 1.35, 'double', { shards: 1 });
    b.thorns(27, 2, 2);
    b.tempGap(32, 2.2, BRIDGE);
    b.rewriteWall(38.5);
    b.thorns(43, 3, 2);
    b.checkpoint(48);
    b.gap(51, 1.5, 'dash', { shards: 1 });
    b.rewriteWall(57);
    b.thorns(61.5, 2, 2);
    b.tempGap(66, 2.2, BRIDGE);
    b.rewriteWall(72.5);
    b.gap(77, 1.35, 'double');
    b.thorns(81.5, 2, 2);
    b.rewriteWall(86);
  },
);

// ────────────────────────────────────────────────────────────── 23 · Écho

export const level23 = make(
  {
    id: 'l23',
    index: 22,
    world: 5,
    name: 'Les Diapasons',
    subtitle: 'Ton écho rejoue tes pas avec une seconde de retard. Laisse-le chanter.',
    difficulty: 'Normal',
    bpm: 138,
    lengthBeats: 108,
    trackId: 'diapasons',
    mechanics: ['jump', 'double', 'dash', 'rewrite', 'echo'],
  },
  (b) => {
    b.hint(0.8, 'Dépasse le diapason : 1,05 s plus tard, ton écho le touche et ouvre le rideau d’écho devant toi.', 'Écho');
    b.thorns(5, 2, 2);
    b.echoGate(10);
    b.shardAt(11.7, 34);
    b.gap(18, 0.9, 'single');
    b.rewriteWall(22.5);
    b.echoGate(28.5);
    b.thorns(36.5, 2, 2);
    b.gap(42, 1.35, 'double', { shards: 1 });
    b.checkpoint(47);
    b.echoGate(49);
    b.rewriteWall(57.5);
    b.tempGap(63, 2.2, BRIDGE);
    b.echoGate(69.5);
    b.thorns(78, 2, 2);
    b.gap(82, 1.5, 'dash', { shards: 1 });
    b.echoGate(86.5);
    b.rewriteWall(95.5);
    b.thorns(100.5, 2, 2);
  },
);

// ────────────────────────────────────────────────────────────── 24 · La scène avance

export const level24 = make(
  {
    id: 'l24',
    index: 23,
    world: 5,
    name: 'La Scène Avance',
    subtitle: 'Le décor tourne sans toi. Lis les Souffles, écoute ton écho.',
    difficulty: 'Hard',
    bpm: 146,
    lengthBeats: 122,
    trackId: 'scene',
    mechanics: ['jump', 'double', 'dash', 'rewrite', 'echo', 'temp'],
  },
  (b) => {
    b.hint(0.8, 'La scène avance toute seule : les Souffles s’éveillent à ton passage, ton écho ouvre le reste.', 'Rature · Écho · Souffles');
    b.thorns(5, 3, 2);
    b.tempGap(12, 2.3, BRIDGE);
    b.echoGate(17.5);
    b.gap(25.5, 0.9, 'single');
    b.rewriteWall(30.5);
    b.thorns(35, 2, 2);
    b.tempGap(40, 2.3, { ...BRIDGE, shards: 1 });
    b.echoGate(46.5);
    b.checkpoint(52);
    b.rewriteWall(55.5);
    b.gap(60.5, 1.35, 'double', { shards: 1 });
    b.echoGate(65);
    b.thorns(73.5, 3, 2);
    b.tempGap(81, 2.3, BRIDGE);
    b.echoGate(86.5);
    b.gap(95, 1.5, 'dash', { shards: 1 });
    b.rewriteWall(100.5);
    b.thorns(105, 2, 2);
    b.echoGate(110);
    b.gap(118, 0.9, 'single');
  },
);

// ────────────────────────────────────────────────────────────── 25 · Coulisses

export const level25 = make(
  {
    id: 'l25',
    index: 24,
    world: 5,
    name: 'Coulisses',
    subtitle: 'Derrière le rideau, l’Encre et l’Or se répondent dans le noir.',
    difficulty: 'Hard',
    bpm: 152,
    lengthBeats: 117,
    trackId: 'coulisses',
    mechanics: ['jump', 'double', 'dash', 'rewrite', 'echo', 'phase'],
  },
  (b) => {
    b.hint(0.8, 'Alterne les Voiles : le mur d’encre se rature, le rideau d’écho attend son diapason.', 'Rature · Écho · Voile');
    b.thorns(5, 2, 2);
    veil(b, 10, 0);
    b.echoGate(12.5);
    b.rewriteWall(21);
    veil(b, 25.5, 1);
    b.gap(28.5, 1.35, 'double', { shards: 1 });
    b.echoGate(33);
    b.thorns(41, 3, 2);
    veil(b, 48.5, 0);
    b.rewriteWall(51.5);
    b.checkpoint(55);
    b.tempGap(57.5, 2.3, { ...BRIDGE, shards: 1 });
    veil(b, 63.5, 1);
    b.echoGate(66);
    b.thorns(74.5, 3, 2);
    b.rewriteWall(82.5);
    veil(b, 86.5, 0);
    b.gap(89.5, 1.5, 'dash', { shards: 1 });
    b.echoGate(94.5);
    b.rewriteWall(103);
    b.thorns(108, 3, 2);
  },
);

// ────────────────────────────────────────────────────────────── 26 · Master

export const level26 = make(
  {
    id: 'l26',
    index: 25,
    world: 5,
    name: 'La Grande Répétition',
    subtitle: 'Tout le théâtre retient son souffle. La fin ne pardonne rien.',
    difficulty: 'Master',
    bpm: 160,
    lengthBeats: 127,
    trackId: 'repetition',
    mechanics: ['jump', 'double', 'dash', 'rewrite', 'echo', 'phase', 'temp', 'gravity'],
  },
  (b) => {
    b.hint(0.8, 'Rature, écho, Voile et Souffles : chaque geste compte. La dernière ligne est une cadence à trois temps.', 'Rature · Écho · Voile');
    b.thorns(5, 3, 2);
    b.gap(12.5, 0.9, 'single');
    b.rewriteWall(18.5);
    b.echoGate(24.5);
    b.thorns(33, 3, 2);
    veil(b, 40.5, 0);
    b.tempGap(43, 2.3, { ...BRIDGE, shards: 1 });
    b.echoGate(49);
    b.checkpoint(55.5);
    b.rewriteWall(58);
    b.gap(63, 1.35, 'double', { shards: 1 });
    veil(b, 68, 1);
    b.echoGate(70.5);
    b.thorns(79.5, 3, 2);
    b.rewriteWall(88);
    veil(b, 92, 0);
    b.gap(95, 1.5, 'dash', { shards: 1 });
    b.echoGate(99.5);
    // Ending: Rature → Écho → dernier saut. Rien n'est laissé au hasard.
    b.rewriteWall(108.5);
    b.echoGate(114);
    b.gap(122.5, 0.9, 'single');
  },
);

// ────────────────────────────────────────────────────────────── 27 · Master · Finale

const FINALE: Mechanic[] = ['jump', 'double', 'dash', 'rewrite', 'echo', 'phase', 'gravity', 'temp', 'updraft', 'bloom', 'chrono'];

export const level27 = make(
  {
    id: 'l27',
    index: 26,
    world: 5,
    name: 'L’Heure de Vérité',
    subtitle: 'Le rideau se lève sur la dernière heure. Écris-la toi-même.',
    difficulty: 'Master',
    bpm: 166,
    lengthBeats: 139,
    trackId: 'verite',
    mechanics: FINALE,
  },
  (b) => {
    b.hint(0.8, 'Le final du Théâtre : tout ce que tu sais, dans une seule cadence. Respire. Écoute. Réécris.', 'Toutes les mécaniques');
    b.thorns(5, 3, 2);
    b.echoGate(12.5);
    b.gap(21.5, 0.9, 'single');
    b.rewriteWall(26.5);
    veil(b, 30.5, 0);
    b.gap(33.5, 1.35, 'double', { shards: 1 });
    b.tempGap(38.5, 2.3, BRIDGE);
    b.echoGate(44.5);
    b.thorns(53.5, 3, 2);
    b.checkpoint(61.5);
    b.rewriteWall(63.5);
    veil(b, 68, 1);
    b.echoGate(70.5);
    b.gap(80, 1.5, 'dash', { shards: 1 });
    b.tempGap(85, 2.3, { ...BRIDGE, shards: 1 });
    veil(b, 91, 0);
    b.echoGate(93.5);
    b.thorns(102.5, 3, 2);
    b.rewriteWall(111);
    b.gap(115.5, 1.35, 'double');
    b.echoGate(120);
    // Finale : Rature → dernier saut. La dernière seconde est à toi.
    b.rewriteWall(129.5);
    b.gap(134, 1.5, 'dash');
  },
);

export const THEATRE_LEVELS: Level[] = [level22, level23, level24, level25, level26, level27];
