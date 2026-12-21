// The three musical bosses of the Théâtre des Heures. Each boss is a linear
// arena with three phases (three health steps). Attacks are rhythmic: pillars
// of light ("strikes") and low black notes ("notes"), telegraphed one full
// measure before they hit, with measures that change pattern every four beats.
// Dying restarts the current phase only.

import { LevelBuilder, LevelMeta } from './builder';
import { Level } from './types';

export interface BossDef {
  id: string;
  order: number;
  name: string;
  epithet: string;
  blurb: string;
  unlockHint: string;
  /** Accent colours used by the boss tab and the HUD. */
  accent: string;
  accent2: string;
  level: Level;
}

function makeBoss(meta: LevelMeta, author: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(meta);
  author(b);
  return b.build();
}

/**
 * Play 4/4 measures of boss attacks starting at `from` (one measure = 4 beats).
 * `patterns` is a list of 8-character strings (one character per eighth note):
 *   S = pillar of light (ground strike, must be jumped)
 *   N = low black note (must be jumped)
 *   B = bronze bell (v2.4 Boss VI: wide bell, must be jumped)
 *   V = tendril slam (v2.5 Boss VII: narrow vertical lash, must be jumped)
 *   R = low root (v2.5 Boss VII: wide root sweep, must be jumped)
 *   . = rest
 * Attacks are always at least two beats apart so a single jump always clears
 * one and lands before the next telegraph.
 */
function measures(b: LevelBuilder, from: number, to: number, patterns: string[]): void {
  let beat = from;
  let i = 0;
  while (beat + 4 <= to + 0.001) {
    const pat = patterns[i % patterns.length];
    for (let k = 0; k < pat.length; k++) {
      const ch = pat[k];
      if (ch !== 'S' && ch !== 'N' && ch !== 'B' && ch !== 'V' && ch !== 'R' && ch !== 'M') continue;
      const hit = beat + k * 0.5;
      if (hit > to) continue;
      if (ch === 'S') b.bossStrike(hit);
      else if (ch === 'B') b.bossBell(hit);
      else if (ch === 'V') b.bossTendril(hit);
      else if (ch === 'R') b.bossRoot(hit);
      else if (ch === 'M') b.bossMirror(hit);
      else b.bossNote(hit);
    }
    beat += 4;
    i++;
  }
}

// ────────────────────────────────────────────────────────────── Boss 1

const BOSS1_META: LevelMeta = {
  id: 'boss1',
  index: 21,
  world: 5,
  name: 'Le Métronome',
  subtitle: 'Premier Gardien des Heures. Il compte chaque seconde à voix haute.',
  difficulty: 'Expert',
  bpm: 150,
  lengthBeats: 106,
  trackId: 'boss_metronome',
  mechanics: ['jump', 'double', 'dash', 'chrono'],
};

const boss1Level = makeBoss(BOSS1_META, (b) => {
  b.setBoss({
    id: 'boss1',
    order: 0,
    name: 'Le Métronome',
    epithet: 'Premier Gardien des Heures',
    palette: ['#ffd36a', '#ff8a5c', '#fff3d6'],
    phases: [
      { startBeat: 0, coreBeat: 34, label: 'I. Andante' },
      { startBeat: 36, coreBeat: 70, label: 'II. Allegro' },
      { startBeat: 72, coreBeat: 100, label: 'III. Presto' },
    ],
  });
  b.hint(0.8, 'Frappe les trois sceaux du Métronome. Ses colonnes de lumière et ses notes noires s’annoncent une mesure à l’avance : saute au bon moment.', 'Saut · Rythme');
  // Phase 0 — one attack every two beats, answer-and-call.
  measures(b, 6, 32, ['S.......', 'N.......', 'S.......', 'N...S...']);
  // Phase 1 — the measure alternates pillars and notes.
  measures(b, 40, 68, ['S...S...', 'N...N...', 'S...N...', 'N...S...']);
  // Phase 2 — faster dialogue, still fair.
  measures(b, 76, 98, ['S...S...', 'N...N...', 'S...N...', 'N...S...', 'N...S...']);
});

// ────────────────────────────────────────────────────────────── Boss 2

const BOSS2_META: LevelMeta = {
  id: 'boss2',
  index: 22,
  world: 5,
  name: 'La Cantatrice des Cendres',
  subtitle: 'Deuxième Gardienne. Sa voix brûle les mesures et rallume les cendres.',
  difficulty: 'Expert',
  bpm: 142,
  lengthBeats: 110,
  trackId: 'boss_cantatrice',
  mechanics: ['jump', 'double', 'dash', 'chrono'],
};

const boss2Level = makeBoss(BOSS2_META, (b) => {
  b.setBoss({
    id: 'boss2',
    order: 1,
    name: 'La Cantatrice des Cendres',
    epithet: 'Deuxième Gardienne des Heures',
    palette: ['#ff7a8c', '#b0305a', '#ffe0d0'],
    phases: [
      { startBeat: 0, coreBeat: 36, label: 'I. Le Chant des Cendres' },
      { startBeat: 38, coreBeat: 72, label: 'II. L’Air Brûlant' },
      { startBeat: 74, coreBeat: 102, label: 'III. Le Grand Trille' },
    ],
  });
  b.hint(0.8, 'La Cantatrice respire entre ses mesures : chaque temps fort est une attaque, chaque silence une invitation à sauter.', 'Saut · Rythme');
  // Phase 0 — sparse, singable.
  measures(b, 6, 34, ['N.......', 'S.......', 'S...N...', 'N.......']);
  // Phase 1 — long trills of alternating pillars and notes.
  measures(b, 42, 70, ['S...S...', 'N...N...', 'S...N...', 'N...S...']);
  // Phase 2 — syncopated answers, still two beats apart.
  measures(b, 78, 100, ['S...S...', 'N...S...', 'S...N...', 'N...N...', 'S...N...']);
});

// ────────────────────────────────────────────────────────────── Boss 3

const BOSS3_META: LevelMeta = {
  id: 'boss3',
  index: 23,
  world: 5,
  name: 'L’Horloger Noir',
  subtitle: 'Dernier Gardien. Il remonte le temps à rebours, une seconde à la fois.',
  difficulty: 'Master',
  bpm: 160,
  lengthBeats: 116,
  trackId: 'boss_horloger',
  mechanics: ['jump', 'double', 'dash', 'chrono'],
};

const boss3Level = makeBoss(BOSS3_META, (b) => {
  b.setBoss({
    id: 'boss3',
    order: 2,
    name: 'L’Horloger Noir',
    epithet: 'Dernier Gardien des Heures',
    palette: ['#7ad7ff', '#6a5ae0', '#ffe6a8'],
    phases: [
      { startBeat: 0, coreBeat: 38, label: 'I. Les Aiguilles' },
      { startBeat: 40, coreBeat: 78, label: 'II. Le Contretemps' },
      { startBeat: 80, coreBeat: 108, label: 'III. La Dernière Seconde' },
    ],
  });
  b.hint(0.8, 'L’Horloger Noir frappe plus vite que le temps : lis la teinte au sol, saute à la première lueur, et ne cours jamais avant ton écho.', 'Saut · Rythme');
  // Phase 0 — alternating answers.
  measures(b, 6, 36, ['S.......', 'N.......', 'S...N...', 'N...S...']);
  // Phase 1 — every measure has two attacks; a rest measure every fourth bar.
  measures(b, 44, 76, ['S...S...', 'N...N...', 'S...N...', 'N...S...', '........']);
  // Phase 2 — the final hour: dense, driving, still legal (two beats apart).
  measures(b, 84, 106, ['S...S...', 'N...N...', 'S...N...', 'N...S...', 'N...S...', 'S...N...']);
});

// ────────────────────────────────────────────────────────────── Boss 4 (v2.1)

const BOSS4_META: LevelMeta = {
  id: 'boss4',
  index: 24,
  world: 7,
  name: 'La Baleine des Marées',
  subtitle: 'Quatrième Gardienne. Au fond de la Mer Sans Fond, elle chante la marée et change de couloir.',
  difficulty: 'Master',
  bpm: 156,
  lengthBeats: 118,
  trackId: 'baleine',
  mechanics: ['jump', 'double', 'dash', 'lanes'],
  lanes: 3,
};

const boss4Level = makeBoss(BOSS4_META, (b) => {
  b.setBoss({
    id: 'boss4',
    order: 3,
    name: 'La Baleine des Marées',
    epithet: 'Gardienne des Profondeurs',
    palette: ['#4fe0ff', '#1b6fa8', '#f0ffff'],
    phases: [
      { startBeat: 0, coreBeat: 32, label: 'I. Le Chant des Vagues' },
      { startBeat: 34, coreBeat: 70, label: 'II. Les Trois Courants' },
      { startBeat: 72, coreBeat: 108, label: 'III. Le Dernier Reflux' },
    ],
  });
  b.hint(0.8, 'La Baleine change de couloir à chaque phase. Ses vagues basses se sautent, ses lames hautes s’évitent en changeant de couloir : chaque vague s’annonce une mesure à l’avance.', '↑ ↓ · Saut');
  // Low wave: jumps over all lanes. Tall wave: blocks one or two lanes and must be dodged with ↑ / ↓.
  const lowWave = (beat: number) => b.bossWave(beat, [0, 1, 2], { jump: true });
  const tallWave = (beat: number, lanes: number[], safe: number) => {
    b.bossWave(beat, lanes, { jump: false, height: 0, h: 170, w: 92 });
    b.laneSwitch(beat - 0.9, safe);
  };

  // Phase I — the song: one low wave per measure, all lanes. Calm and readable.
  for (const beat of [8, 12, 16, 20, 24, 28]) lowWave(beat);
  b.laneSwitch(10, 0);
  b.laneSwitch(22, 2);
  b.laneSwitch(30, 1);

  // Phase II — the three currents: a tall wave closes two lanes, the free lane is shown, then a low wave to jump.
  tallWave(42, [0, 1], 2);
  lowWave(46);
  tallWave(50, [1, 2], 0);
  lowWave(54);
  tallWave(58, [0, 2], 1);
  lowWave(62);
  tallWave(66, [0, 1], 2);

  // Phase III — the last ebb: the same eight-beat phrase three times (tall wave, low wave, tall wave, low wave).
  // Dense, but every hit is four beats after its telegraph and the pattern never changes.
  for (let k = 0; k < 3; k++) {
    const base = 78 + 8 * k;
    tallWave(base, [0, 1], 2);
    lowWave(base + 2);
    tallWave(base + 4, [1, 2], 0);
    lowWave(base + 6);
  }
});

// ────────────────────────────────────────────────────────────── Boss 5 (v2.2)

const BOSS5_META: LevelMeta = {
  id: 'boss5',
  index: 25,
  world: 8,
  name: 'Le Régisseur Inversé',
  subtitle: 'Cinquième Gardien. Il rejoue les attaques du joueur en sens inverse, dans trois couloirs.',
  difficulty: 'Master',
  bpm: 172,
  lengthBeats: 120,
  trackId: 'inverse',
  mechanics: ['jump', 'double', 'dash', 'lanes'],
  lanes: 3,
};

const boss5Level = makeBoss(BOSS5_META, (b) => {
  b.setBoss({
    id: 'boss5',
    order: 4,
    name: 'Le Régisseur Inversé',
    epithet: 'Gardien du Temps Renversé',
    palette: ['#ffd27a', '#c58aff', '#fff4ff'],
    phases: [
      { startBeat: 0, coreBeat: 34, label: 'I. La Partition Miroir' },
      { startBeat: 36, coreBeat: 74, label: 'II. Les Répliques' },
      { startBeat: 76, coreBeat: 112, label: 'III. Le Dernier Rappel' },
    ],
  });
  b.hint(0.8, 'Le Régisseur rejoue tes attaques en sens inverse : ses vagues arrivent par la fin de la phrase. Vagues basses à sauter, lames hautes à esquiver en changeant de couloir ; tout s’annonce une mesure à l’avance.', '↑ ↓ · Saut');
  const lowWave = (beat: number) => b.bossWave(beat, [0, 1, 2], { jump: true });
  const tallWave = (beat: number, lanes: number[], safe: number) => {
    b.bossWave(beat, lanes, { jump: false, height: 0, h: 168, w: 92 });
    b.laneSwitch(beat - 1.5, safe);
  };

  // Phase I — the reversed motif: one low wave per measure, in reverse order (highest lane pressure last, calm first).
  for (const beat of [28, 24, 20, 16, 12, 8]) lowWave(beat);
  b.laneSwitch(6, 2);
  b.laneSwitch(14, 0);
  b.laneSwitch(22, 1);
  b.laneSwitch(30, 1);

  // Phase II — the player's motifs played back to front: low wave first, then the tall wave it answered.
  lowWave(40);
  tallWave(44, [0, 2], 1);
  lowWave(48);
  tallWave(52, [1, 2], 0);
  lowWave(56);
  tallWave(60, [0, 1], 2);
  lowWave(64);
  tallWave(68, [1, 2], 0);

  // Phase III — the readable loop: an eight-beat phrase repeated three times, always announced four beats ahead.
  for (let k = 0; k < 3; k++) {
    const base = 82 + 8 * k;
    tallWave(base, [0, 2], 1);
    lowWave(base + 2);
    tallWave(base + 4, [0, 1], 2);
    lowWave(base + 6);
  }
});

// ────────────────────────────────────────────────────────────── Boss 6 (v2.4)

const BOSS6_META: LevelMeta = {
  id: 'boss6',
  index: 26,
  world: 9,
  name: 'Le Beffroi',
  subtitle: 'Sixième Gardien. Sous les Fondations, ses cloches de bronze sonnent la charge.',
  difficulty: 'Master',
  bpm: 166,
  lengthBeats: 124,
  trackId: 'beffroi',
  mechanics: ['jump', 'double', 'dash', 'chrono'],
};

const boss6Level = makeBoss(BOSS6_META, (b) => {
  b.setBoss({
    id: 'boss6',
    order: 5,
    name: 'Le Beffroi',
    epithet: 'Gardien des Fondations',
    palette: ['#ffc15a', '#7fe0d0', '#fff1d8'],
    phases: [
      { startBeat: 0, coreBeat: 36, label: 'I. Le Carillon' },
      { startBeat: 38, coreBeat: 78, label: 'II. Les Trois Cloches' },
      { startBeat: 80, coreBeat: 116, label: 'III. Le Grand Tocsin' },
    ],
  });
  b.hint(0.8, 'Le Beffroi sonne trois fois : piliers, notes et grandes cloches de bronze. Chaque cloche s’annonce une mesure à l’avance et s’enjambe d’un saut. Frappe les trois sceaux.', 'Saut · Cloches');
  // Phase I — the carillon: sparse pillars and notes, one wide bell every other measure.
  measures(b, 6, 34, ['S.......', 'B.......', 'N...S...', 'B...N...']);
  // Phase II — three bells answer each other, two beats apart, still readable.
  measures(b, 44, 76, ['S...B...', 'N...S...', 'B...N...', 'S...B...']);
  // Phase III — the great tocsin: the eight-beat phrase, bells on the answering beats.
  measures(b, 86, 116, ['S...B...', 'N...S...', 'B...N...', 'S...B...', 'N...B...']);
});

// ────────────────────────────────────────────────────────────── Boss 7 (v2.5)

const BOSS7_META: LevelMeta = {
  id: 'boss7',
  index: 27,
  world: 10,
  name: 'La Jardinière',
  subtitle: 'Septième Gardienne. Au cœur des Serres, ses vrilles cinglent et ses racines balaient le verre.',
  difficulty: 'Master',
  bpm: 160,
  lengthBeats: 126,
  trackId: 'jardiniere',
  mechanics: ['jump', 'double', 'dash', 'chrono'],
};

const boss7Level = makeBoss(BOSS7_META, (b) => {
  b.setBoss({
    id: 'boss7',
    order: 6,
    name: 'La Jardinière',
    epithet: 'Gardienne des Serres',
    palette: ['#8df5c4', '#ff8fb8', '#eafff5'],
    phases: [
      { startBeat: 0, coreBeat: 36, label: 'I. Les Premières Vrilles' },
      { startBeat: 38, coreBeat: 78, label: 'II. Les Racines Croisées' },
      { startBeat: 80, coreBeat: 116, label: 'III. La Floraison de Verre' },
    ],
  });
  b.hint(0.8, 'La Jardinière tisse ses vrilles et ses racines : chaque attaque s’annonce une mesure à l’avance. Saute les vrilles dressées comme les racines basses, puis frappe les trois sceaux.', 'Saut · Vrilles');
  // Phase I — tendrils and roots answer each other, two beats apart.
  measures(b, 6, 34, ['V.......', 'R...V...', 'V.......', 'R...R...']);
  // Phase II — the roots cross the whole arena while tendrils lash the centre.
  measures(b, 44, 76, ['V...R...', 'R...V...', 'V...R...', 'R...V...']);
  // Phase III — the glass flower blooms: the eight-beat phrase, still readable.
  measures(b, 86, 116, ['V...R...', 'R...V...', 'V...R...', 'R...V...', 'R...V...']);
});

// ────────────────────────────────────────────────────────────── Boss 8 (v2.6)

const BOSS8_META: LevelMeta = {
  id: 'boss8',
  index: 28,
  world: 11,
  name: 'Le Carillonneur',
  subtitle: 'Huitième Gardien. Au sommet des Aiguilles, son carillon règle chaque lever et chaque chute.',
  difficulty: 'Master',
  bpm: 168,
  lengthBeats: 130,
  trackId: 'carillonneur',
  mechanics: ['jump', 'double', 'dash', 'chrono'],
};

const boss8Level = makeBoss(BOSS8_META, (b) => {
  b.setBoss({
    id: 'boss8',
    order: 7,
    name: 'Le Carillonneur',
    epithet: 'Gardien des Aiguilles',
    palette: ['#e8c86a', '#6ad8ff', '#fff8e8'],
    phases: [
      { startBeat: 0, coreBeat: 36, label: 'I. Le Premier Coup' },
      { startBeat: 38, coreBeat: 78, label: 'II. Les Douze Coups' },
      { startBeat: 80, coreBeat: 116, label: 'III. Le Grand Carillon' },
    ],
  });
  b.hint(0.8, 'Le Carillonneur sonne trois fois : piliers, notes et grandes cloches de bronze, toujours annoncés une mesure à l’avance. Saute chaque coup, puis frappe les trois sceaux.', 'Saut · Cloches');
  // Phase I — the first strike: sparse pillars and notes, one wide bell every other measure.
  measures(b, 6, 34, ['S.......', 'B.......', 'N...S...', 'B...N...']);
  // Phase II — the twelve strokes: bells and notes answer each other, two beats apart.
  measures(b, 44, 76, ['S...B...', 'N...S...', 'B...N...', 'S...B...']);
  // Phase III — the great carillon: the eight-beat phrase, bells on the answering beats.
  measures(b, 86, 116, ['S...B...', 'N...S...', 'B...N...', 'S...B...', 'N...B...']);
});

// ────────────────────────────────────────────────────────────── Boss 9 (v2.7)

const BOSS9_META: LevelMeta = {
  id: 'boss9',
  index: 29,
  world: 12,
  name: 'Le Miroir',
  subtitle: 'Neuvième Gardien. Au fond des Échos, le Miroir renvoie tes propres sauts contre toi.',
  difficulty: 'Master',
  bpm: 170,
  lengthBeats: 130,
  trackId: 'grand_miroir',
  mechanics: ['jump', 'double', 'dash', 'chrono'],
};

const boss9Level = makeBoss(BOSS9_META, (b) => {
  b.setBoss({
    id: 'boss9',
    order: 8,
    name: 'Le Miroir',
    epithet: 'Gardien des Échos',
    palette: ['#9ad7ff', '#b99cff', '#e8f4ff'],
    phases: [
      { startBeat: 0, coreBeat: 36, label: 'I. Le Premier Reflet' },
      { startBeat: 38, coreBeat: 78, label: 'II. Les Copies Croisées' },
      { startBeat: 80, coreBeat: 116, label: 'III. Le Grand Miroir' },
    ],
  });
  b.hint(0.8, 'Le Miroir réfléchit tes sauts : ses colonnes et ses notes s’annoncent une mesure à l’avance, mais ses reflets ne te frappent que si tu viens de sauter. En phase III, il en renvoie à chaque mesure : saute juste, puis frappe les trois sceaux.', 'Saut · Reflets');
  // Phase I — first reflection: strikes, notes and a sparse bell, mirrors on the answering beats.
  measures(b, 6, 34, ['S...M...', 'N...S...', 'B...M...', 'N...S...']);
  // Phase II — crossed copies: mirrors answer the pillars and the bells, two beats apart.
  measures(b, 44, 76, ['S...M...', 'N...S...', 'B...M...', 'S...N...']);
  // Phase III — the great mirror: a reflection on every measure, woven between strikes, notes and bells.
  measures(b, 86, 116, ['M...S...', 'M...M...', 'M...N...', 'M...B...', 'M...M...']);
});

// ────────────────────────────────────────────────────────────── Boss 10 (v2.8)

const BOSS10_META: LevelMeta = {
  id: 'boss10',
  index: 30,
  world: 13,
  name: 'La Vague',
  subtitle: 'Dixième Gardien. Au large des Marées, La Vague monte à chaque phase et balaie les trois couloirs.',
  difficulty: 'Master',
  bpm: 176,
  lengthBeats: 134,
  trackId: 'la_vague',
  mechanics: ['jump', 'double', 'dash', 'lanes'],
  lanes: 3,
};

const boss10Level = makeBoss(BOSS10_META, (b) => {
  b.setBoss({
    id: 'boss10',
    order: 9,
    name: 'La Vague',
    epithet: 'Gardien des Marées',
    palette: ['#4fe0ff', '#7fffd4', '#f0ffff'],
    phases: [
      { startBeat: 0, coreBeat: 36, label: 'I. Le Ressac' },
      { startBeat: 38, coreBeat: 80, label: 'II. L’Écume' },
      { startBeat: 82, coreBeat: 126, label: 'III. La Déferlante' },
    ],
  });
  b.hint(0.8, 'La Vague monte à chaque phase : ses lames basses se sautent, ses lames hautes s’esquivent en changeant de couloir. Chaque vague s’annonce une mesure à l’avance ; frappe les trois sceaux.', '↑ ↓ · Saut');
  const lowWave = (beat: number) => b.bossWave(beat, [0, 1, 2], { jump: true });
  const tallWave = (beat: number, lanes: number[], safe: number) => {
    b.bossWave(beat, lanes, { jump: false, height: 0, h: 170, w: 92 });
    // 176 BPM: 1.5 beats ahead leaves time for two lane steps before the wave breaks.
    b.laneSwitch(beat - 1.5, safe);
  };
  // Phase I — the ebb: one low wave per measure across the three lanes.
  for (const beat of [8, 12, 16, 20, 24, 28, 32]) lowWave(beat);
  b.laneSwitch(10, 0);
  b.laneSwitch(22, 2);
  b.laneSwitch(34, 1);
  // Phase II — the foam rises: every eight-beat phrase adds tall waves to dodge and low waves to jump.
  b.laneSwitch(40, 1);
  for (let k = 0; k < 3; k++) {
    const base = 42 + 8 * k;
    tallWave(base, [0, 1], 2);
    lowWave(base + 2);
    tallWave(base + 4, [1, 2], 0);
    lowWave(base + 6);
  }
  // Phase III — the breaking wave: the same readable phrase, five times, taller and denser.
  for (let k = 0; k < 5; k++) {
    const base = 84 + 8 * k;
    tallWave(base, [0, 2], 1);
    lowWave(base + 2);
    tallWave(base + 4, [0, 1], 2);
    lowWave(base + 6);
  }
});

// ────────────────────────────────────────────────────────────── Boss 11 (v2.9)

const BOSS11_META: LevelMeta = {
  id: 'boss11',
  index: 31,
  world: 14,
  name: 'Le Prisme',
  subtitle: 'Onzième Gardien. Au cœur des Cristaux, Le Prisme découpe le sol en faisceaux de lumière.',
  difficulty: 'Master',
  bpm: 182,
  lengthBeats: 134,
  trackId: 'le_prisme',
  mechanics: ['jump', 'double', 'dash', 'lanes'],
  lanes: 3,
};

const boss11Level = makeBoss(BOSS11_META, (b) => {
  b.setBoss({
    id: 'boss11',
    order: 10,
    name: 'Le Prisme',
    epithet: 'Gardien des Cristaux',
    palette: ['#ffb86b', '#8fd8ff', '#fff4e0'],
    phases: [
      { startBeat: 0, coreBeat: 36, label: 'I. La Réfraction' },
      { startBeat: 38, coreBeat: 80, label: 'II. Le Spectre' },
      { startBeat: 82, coreBeat: 126, label: 'III. L’Éclat Blanc' },
    ],
  });
  b.hint(0.8, 'Le Prisme découpe le sol en faisceaux de lumière : les faisceaux bas se sautent, les faisceaux hauts s’esquivent en changeant de couloir. Chaque faisceau s’annonce une mesure à l’avance ; frappe les trois sceaux.', '↑ ↓ · Saut');
  const lowBeam = (beat: number) => b.bossBeam(beat, [0, 1, 2], { jump: true, height: 26, h: 32, w: 88 });
  const tallBeam = (beat: number, lanes: number[], safe: number) => {
    b.bossBeam(beat, lanes, { jump: false, height: 0, h: 176, w: 92 });
    b.laneSwitch(beat - 1.35, safe);
  };
  // Phase I — la réfraction : un faisceau bas par mesure, dans les trois couloirs.
  for (const beat of [8, 12, 16, 20, 24, 28, 32]) lowBeam(beat);
  b.laneSwitch(10, 0);
  b.laneSwitch(22, 2);
  b.laneSwitch(34, 1);
  // Phase II — le spectre : chaque phrase de huit temps ajoute des faisceaux hauts à esquiver.
  b.laneSwitch(40, 1);
  for (let k = 0; k < 3; k++) {
    const base = 42 + 8 * k;
    tallBeam(base, [0, 1], 2);
    lowBeam(base + 2);
    tallBeam(base + 4, [1, 2], 0);
    lowBeam(base + 6);
  }
  // Phase III — l'éclat blanc : la même phrase lisible, cinq fois, toujours annoncée une mesure à l'avance.
  for (let k = 0; k < 5; k++) {
    const base = 84 + 8 * k;
    tallBeam(base, [0, 2], 1);
    lowBeam(base + 2);
    tallBeam(base + 4, [0, 1], 2);
    lowBeam(base + 6);
  }
});

export const BOSSES: BossDef[] = [
  {
    id: 'boss1',
    order: 0,
    name: 'Le Métronome',
    epithet: 'Premier Gardien des Heures',
    blurb: 'Trois mesures, trois paliers. Ses colonnes de lumière tombent sur le temps ; ses notes noires roulent juste au-dessus du sol.',
    unlockHint: 'Terminer « La Scène Avance » (niveau 24)',
    accent: '#ffd36a',
    accent2: '#ff8a5c',
    level: boss1Level,
  },
  {
    id: 'boss2',
    order: 1,
    name: 'La Cantatrice des Cendres',
    epithet: 'Deuxième Gardienne des Heures',
    blurb: 'Sa voix alterne le chant et le silence. Chaque mesure change de phrase : écoute-la avant de sauter.',
    unlockHint: 'Vaincre Le Métronome',
    accent: '#ff7a8c',
    accent2: '#b0305a',
    level: boss2Level,
  },
  {
    id: 'boss3',
    order: 2,
    name: 'L’Horloger Noir',
    epithet: 'Dernier Gardien des Heures',
    blurb: 'Le dernier gardien compte à rebours. Trois paliers, une cadence implacable, et une dernière seconde à lui voler.',
    unlockHint: 'Vaincre La Cantatrice des Cendres',
    accent: '#7ad7ff',
    accent2: '#6a5ae0',
    level: boss3Level,
  },
  {
    id: 'boss4',
    order: 3,
    name: 'La Baleine des Marées',
    epithet: 'Gardienne des Profondeurs',
    blurb: 'Au fond du monde VIII, la Baleine chante la marée. Trois phases, trois couloirs : sa phase finale répète une phrase de huit temps — lames hautes à éviter, vagues basses à sauter — toujours annoncée une mesure à l’avance.',
    unlockHint: 'Vaincre L’Horloger Noir',
    accent: '#4fe0ff',
    accent2: '#1b6fa8',
    level: boss4Level,
  },
  {
    id: 'boss5',
    order: 4,
    name: 'Le Régisseur Inversé',
    epithet: 'Gardien du Temps Renversé',
    blurb: 'Au sommet de l’Horloge Inverse, le Régisseur rejoue les attaques du joueur en sens inverse. Trois phases, trois couloirs : sa phase finale répète une phrase de huit temps, toujours annoncée une mesure à l’avance.',
    unlockHint: 'Vaincre La Baleine des Marées',
    accent: '#ffd27a',
    accent2: '#c58aff',
    level: boss5Level,
  },
  {
    id: 'boss6',
    order: 5,
    name: 'Le Beffroi',
    epithet: 'Gardien des Fondations',
    blurb: 'Sous Les Fondations, le Beffroi bat la mesure avec des cloches de bronze. Trois phases : carillon clairsemé, trois cloches qui se répondent, puis grand tocsin. Chaque cloche s’annonce une mesure à l’avance et s’enjambe d’un saut.',
    unlockHint: 'Vaincre Le Régisseur Inversé',
    accent: '#ffc15a',
    accent2: '#7fe0d0',
    level: boss6Level,
  },
  {
    id: 'boss7',
    order: 6,
    name: 'La Jardinière',
    epithet: 'Gardienne des Serres',
    blurb: 'Au sommet des Serres de Verre, La Jardinière défend son jardin de cristal. Trois phases : vrilles dressées et racines basses qui se répondent, chaque attaque annoncée une mesure à l’avance. Frappe ses trois sceaux pour libérer la septième lumière.',
    unlockHint: 'Terminer « Les Serres de Verre » (niveaux 42 à 45)',
    accent: '#8df5c4',
    accent2: '#ff8fb8',
    level: boss7Level,
  },
  {
    id: 'boss8',
    order: 7,
    name: 'Le Carillonneur',
    epithet: 'Gardien des Aiguilles',
    blurb: 'Au sommet des Aiguilles, le Carillonneur bat la mesure avec des cloches de bronze. Trois phases : premier coup clairsemé, douze coups qui se répondent, puis grand carillon. Chaque cloche s’annonce une mesure à l’avance et s’enjambe d’un saut. Frappe ses trois sceaux pour libérer la huitième lumière.',
    unlockHint: 'Terminer « Les Aiguilles » (niveaux 46 à 49)',
    accent: '#e8c86a',
    accent2: '#6ad8ff',
    level: boss8Level,
  },
  {
    id: 'boss9',
    order: 8,
    name: 'Le Miroir',
    epithet: 'Gardien des Échos',
    blurb: 'Au fond du monde XIII, Le Miroir renvoie tes propres sauts. Trois phases : reflets clairsemés, copies croisées, puis grand miroir où chaque mesure renvoie un reflet. Un reflet ne te frappe que si tu as sauté dans les deux derniers temps ; frappe ses trois sceaux pour libérer la neuvième lumière.',
    unlockHint: 'Terminer « Les Échos » (niveaux 50 à 53)',
    accent: '#9ad7ff',
    accent2: '#b99cff',
    level: boss9Level,
  },
  {
    id: 'boss10',
    order: 9,
    name: 'La Vague',
    epithet: 'Gardien des Marées',
    blurb: 'Au large du monde XIV, La Vague monte à chaque phase. Trois phases — Le Ressac, L’Écume et La Déferlante — où les lames de marée se multiplient : les lames basses se sautent, les lames hautes s’esquivent en changeant de couloir, toujours annoncées une mesure à l’avance. Frappe ses trois sceaux pour libérer la dixième lumière.',
    unlockHint: 'Terminer « Les Marées » (niveaux 54 à 57)',
    accent: '#4fe0ff',
    accent2: '#7fffd4',
    level: boss10Level,
  },
  {
    id: 'boss11',
    order: 10,
    name: 'Le Prisme',
    epithet: 'Gardien des Cristaux',
    blurb: 'Au cœur du monde XV, Le Prisme découpe le sol en faisceaux de lumière. Trois phases — La Réfraction, Le Spectre et L’Éclat Blanc — où les faisceaux bas se sautent et les faisceaux hauts s’esquivent dans les trois couloirs, toujours annoncés une mesure à l’avance. Frappe ses trois sceaux pour libérer la onzième lumière.',
    unlockHint: 'Terminer « Les Cristaux » (niveaux 58 à 61)',
    accent: '#ffb86b',
    accent2: '#8fd8ff',
    level: boss11Level,
  },
];

export function getBoss(id: string): BossDef | undefined {
  return BOSSES.find((b) => b.id === id);
}

export function bossByLevelId(levelId: string): BossDef | undefined {
  return BOSSES.find((b) => b.level.id === levelId);
}
