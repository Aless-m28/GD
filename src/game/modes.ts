// Endless Mode and Daily Challenge: deterministic, seeded courses assembled
// from hand-tested chunks and laid out with the same LevelBuilder as the campaign.

import { LevelBuilder } from './builder';
import { CAMPAIGN_LEVELS } from './levels';
import { EndlessModifier, Level, Mechanic } from './types';

export const DAILY_MODIFIERS: EndlessModifier[] = ['noChrono', 'noLeft', 'noHud', 'fragmentsRequired'];
export const MODIFIER_LABEL: Record<EndlessModifier, string> = {
  none: 'Aucune contrainte',
  noChrono: 'Sans Chronostase',
  noLeft: 'Marche forcée',
  noHud: 'Sans indicateurs',
  fragmentsRequired: 'Fragments requis',
  noCheckpoint: 'Sans ancre',
};

export function hashString(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dateKeyUTC(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dailySeed(dateKey: string): number {
  return hashString(`velum-journal-${dateKey}`);
}

export function dailyModifier(dateKey: string): EndlessModifier {
  return DAILY_MODIFIERS[hashString(`velum-rituel-${dateKey}`) % DAILY_MODIFIERS.length];
}

const GENERATED_MECHS: Mechanic[] = ['jump', 'double', 'dash', 'gravity', 'temp', 'updraft', 'bloom', 'chrono'];

interface Chunk {
  minTier: number;
  dur: number;
  shard: boolean;
  build: (b: LevelBuilder, c: number) => void;
}

export const GENERATED_CHUNKS: Chunk[] = [
  {
    minTier: 0,
    dur: 5.6,
    shard: false,
    build: (b, c) => b.thorns(c, 2, 2),
  },
  {
    minTier: 0,
    dur: 2.9,
    shard: false,
    build: (b, c) => b.gap(c, 0.9, 'single'),
  },
  {
    minTier: 0,
    dur: 3.5,
    shard: true,
    build: (b, c) => b.gap(c, 1.35, 'double', { shards: 1 }),
  },
  {
    minTier: 0,
    dur: 4.5,
    shard: true,
    build: (b, c) => b.tempGap(c, 2.3, { shards: 1, xSync: true }),
  },
  {
    minTier: 0,
    dur: 3.7,
    shard: false,
    build: (b, c) => b.bloomBed(c, 2, 0.48),
  },
  {
    minTier: 1,
    dur: 7.4,
    shard: false,
    build: (b, c) => b.well(c, 5.5, { ceilH: 150, thorns: [2.2] }),
  },
  {
    minTier: 1,
    dur: 4.5,
    shard: true,
    build: (b, c) => b.updraftGap(c, 2.4, { shards: 1 }),
  },
  {
    minTier: 1,
    dur: 9.8,
    shard: true,
    build: (b, c) => {
      b.thorns(c, 3, 2);
      b.gap(c + 6.2, 1.35, 'double', { shards: 1 });
    },
  },
  {
    minTier: 2,
    dur: 14.8,
    shard: true,
    build: (b, c) => {
      b.thorns(c, 3, 2);
      b.gap(c + 6.2, 0.9, 'single');
      b.tempGap(c + 10.2, 2.3, { shards: 1, xSync: true });
    },
  },
  {
    minTier: 2,
    dur: 11.8,
    shard: true,
    build: (b, c) => {
      b.gap(c, 1.5, 'dash');
      b.thorns(c + 3.4, 2, 2);
      b.gap(c + 7.4, 1.35, 'double', { shards: 1 });
    },
  },
  {
    minTier: 2,
    dur: 10.4,
    shard: false,
    build: (b, c) => {
      b.well(c, 5.5, { ceilH: 155, thorns: [2.2] });
      b.gap(c + 7.6, 0.9, 'single');
    },
  },
  {
    minTier: 2,
    dur: 8.0,
    shard: false,
    build: (b, c) => {
      b.bloomBed(c, 2, 0.48);
      b.thorns(c + 3.8, 2, 2);
    },
  },
  {
    minTier: 3,
    dur: 14.0,
    shard: true,
    build: (b, c) => {
      b.thorns(c, 3, 2);
      b.bloomBed(c + 4.8, 2, 0.48);
      b.gap(c + 9.2, 1.5, 'dash', { shards: 1 });
    },
  },
  {
    minTier: 3,
    dur: 14.4,
    shard: true,
    build: (b, c) => {
      b.tempGap(c, 2.3, { period: 5, active: 3.3, shards: 1, xSync: true });
      b.thorns(c + 4.4, 2, 2);
      b.updraftGap(c + 7.9, 2.4);
    },
  },
  {
    minTier: 3,
    dur: 15.4,
    shard: true,
    build: (b, c) => {
      b.updraftGap(c, 2.4, { shards: 1 });
      b.gap(c + 5.7, 1.5, 'dash');
      b.thorns(c + 9.6, 3, 2);
    },
  },
  {
    minTier: 4,
    dur: 16.8,
    shard: true,
    build: (b, c) => {
      b.well(c, 5.5, { ceilH: 150, thorns: [2.2] });
      b.updraftGap(c + 7.8, 2.4, { shards: 1 });
      b.gap(c + 13.4, 1.35, 'double');
    },
  },
  {
    minTier: 4,
    dur: 14.4,
    shard: true,
    build: (b, c) => {
      b.tempGap(c, 2.3, { period: 4.6, active: 2.9, shards: 1, xSync: true });
      b.thorns(c + 4.6, 3, 2);
      b.gap(c + 10.6, 1.5, 'dash');
    },
  },
  {
    minTier: 4,
    dur: 14.8,
    shard: true,
    build: (b, c) => {
      b.thorns(c, 3, 2);
      b.tempGap(c + 5.8, 2.3, { period: 4.6, active: 2.9, shards: 1, xSync: true });
      b.bloomBed(c + 10.4, 2, 0.48);
    },
  },
];

function pickShardsFirst(rng: () => number): number[] {
  const candidates = GENERATED_CHUNKS.map((c, i) => ({ c, i })).filter((x) => x.c.shard && x.c.minTier <= 1).map((x) => x.i);
  // Fisher-Yates with the seeded rng.
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, 3);
}

function buildGenerated(
  seed: number,
  opts: {
    id: string;
    name: string;
    subtitle: string;
    world: number;
    bpm: number;
    trackId: string;
    targetBeats: number;
    tierAt: (beat: number) => number;
    generated: { kind: 'endless' | 'daily'; seed: number };
  },
): Level {
  const rng = mulberry32(seed);
  const meta = {
    id: opts.id,
    index: -1,
    world: opts.world,
    name: opts.name,
    subtitle: opts.subtitle,
    difficulty: 'Normal' as const,
    bpm: opts.bpm,
    lengthBeats: 100,
    trackId: opts.trackId,
    mechanics: GENERATED_MECHS,
    generated: opts.generated,
  };
  const b = new LevelBuilder(meta);
  let cursor = 3;
  const shardPicks = pickShardsFirst(rng);
  let pickIdx = 0;
  const plan: GeneratedChunkPlacement[] = [];
  while (cursor < opts.targetBeats) {
    let idx: number;
    if (pickIdx < shardPicks.length) {
      idx = shardPicks[pickIdx++];
    } else {
      const tier = opts.tierAt(cursor);
      const eligible = GENERATED_CHUNKS.map((c, i) => ({ c, i })).filter((x) => x.c.minTier <= tier);
      // Favour the freshest chunks so the course keeps escalating.
      const fresh = eligible.filter((x) => x.c.minTier >= Math.max(0, tier - 1));
      const pool = fresh.length > 0 && rng() < 0.72 ? fresh : eligible;
      idx = pool[Math.floor(rng() * pool.length)].i;
    }
    GENERATED_CHUNKS[idx].build(b, cursor);
    plan.push({ idx, c: cursor, dur: GENERATED_CHUNKS[idx].dur });
    cursor += GENERATED_CHUNKS[idx].dur;
  }
  b.setLength(Math.ceil(cursor + 2.5));
  LAST_GENERATED_PLAN = plan;
  return b.build();
}

export interface GeneratedChunkPlacement {
  idx: number;
  c: number;
  dur: number;
}

/** Last generated plan (for tests/diagnostics). */
export let LAST_GENERATED_PLAN: GeneratedChunkPlacement[] = [];

/** An endless course. Regenerate with a larger target to extend it seamlessly. */
export function buildEndless(seed: number, targetBeats = 300): Level {
  return buildGenerated(seed, {
    id: `endless-${seed}`,
    name: 'La Course sans Fin',
    subtitle: 'Le Zénith se souvient de chaque foulée.',
    world: 4,
    bpm: 138,
    trackId: 'endless',
    targetBeats,
    tierAt: (beat) => Math.min(4, Math.floor((beat - 3) / 28)),
    generated: { kind: 'endless', seed },
  });
}

/** Today's Daily Challenge. The date string is YYYY-MM-DD in UTC. */
export function buildDaily(dateKey: string): Level {
  const seed = dailySeed(dateKey);
  const world = seed % 5;
  return buildGenerated(seed, {
    id: `daily-${dateKey}`,
    name: `Journal du ${dateKey}`,
    subtitle: `Rituel du jour · ${MODIFIER_LABEL[dailyModifier(dateKey)]}`,
    world,
    bpm: 124,
    trackId: 'journal',
    targetBeats: 74,
    tierAt: (beat) => Math.min(3, Math.floor((beat - 3) / 20)),
    generated: { kind: 'daily', seed },
  });
}

/** Tier index 0..4 for Endless HUD and results. */
export function endlessTier(beat: number): number {
  return Math.max(0, Math.min(4, Math.floor((beat - 3) / 28)));
}

export const TIER_NAMES = ['Hall des Murmures', 'Galerie des Souffles', 'Nef des Marées', 'Chœur des Aiguilles', 'Cœur du Zénith'];

export const ENDLESS_TIER_ACCENTS = ['#8fe3c0', '#8cc8ff', '#b99cff', '#ff90c8', '#ffc65c'];

/** Campaign level used by each Challenge Mode contract (all verified by the bot). */
export interface ChallengeDef {
  id: string;
  name: string;
  lore: string;
  levelId: string;
  modifiers: EndlessModifier[];
  timeLimit?: number;
  index: number;
}

const byId = (id: string) => CAMPAIGN_LEVELS.find((l) => l.id === id)!;

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'ch01',
    index: 0,
    name: "L'Éveil sans filet",
    lore: 'Aucune ancre, aucun filet. Le premier souffle doit suffire.',
    levelId: 'l01',
    modifiers: ['noChrono', 'noCheckpoint'],
  },
  {
    id: 'ch02',
    index: 1,
    name: 'Marche forcée',
    lore: 'Interdiction de reculer. Le Jardin ne regarde jamais en arrière.',
    levelId: 'l05',
    modifiers: ['noLeft', 'noHud'],
  },
  {
    id: 'ch03',
    index: 2,
    name: 'Chasse aux aurores',
    lore: 'Les trois fragments sont le seul prix. Sans eux, le seuil reste fermé.',
    levelId: 'l08',
    modifiers: ['fragmentsRequired', 'noChrono'],
  },
  {
    id: 'ch04',
    index: 3,
    name: 'Course au zénith',
    lore: 'Le chapitre se referme à la seconde près.',
    levelId: 'l10',
    modifiers: ['noCheckpoint'],
    timeLimit: byId('l10').parTime + 0.2,
  },
  {
    id: 'ch05',
    index: 4,
    name: 'Silence du chrono',
    lore: 'Le temps ne plie plus. Seule la musique guide la main.',
    levelId: 'l12',
    modifiers: ['noChrono', 'noHud', 'fragmentsRequired'],
  },
  {
    id: 'ch06',
    index: 5,
    name: 'Le fil du funambule',
    lore: 'Une seule trajectoire, trois éclats à cueillir, aucun retour.',
    levelId: 'l15',
    modifiers: ['noLeft', 'noCheckpoint', 'fragmentsRequired'],
  },
  {
    id: 'ch07',
    index: 6,
    name: 'Tempête sans répit',
    lore: 'La Cathédrale tonne. Chaque seconde volée est une seconde perdue.',
    levelId: 'l18',
    modifiers: ['fragmentsRequired', 'noCheckpoint'],
    timeLimit: byId('l18').parTime + 0.3,
  },
  {
    id: 'ch08',
    index: 7,
    name: 'Le dernier souffle',
    lore: 'Tout VELUM tient dans ce dernier souffle : trois éclats, aucun ancrage, aucun répit.',
    levelId: 'l21',
    modifiers: ['fragmentsRequired', 'noCheckpoint', 'noChrono'],
  },
];

export function challengeLevel(def: ChallengeDef): Level {
  return byId(def.levelId);
}
