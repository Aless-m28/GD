// Mode Marathon (v2.2, v2.8): five campaign levels drawn by seed, one life,
// one total chrono, difficulty rising from one level to the next.

import { CAMPAIGN_LEVELS } from './levels';
import { DIFFICULTIES, type Level } from './types';

export const MARATHON_COUNT = 5;
export const MARATHON_TOP = 20;

export interface MarathonRun {
  time: number;
  seed: number;
  date: number;
  deaths: number;
}

/** Deterministic 32-bit PRNG (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pick `count` distinct campaign levels, deterministic for a given seed, then
 * sort them by rising difficulty (Easy → Master, stable by level order).
 */
export function pickMarathonLevels(seed: number, count: number = MARATHON_COUNT): Level[] {
  const pool = [...CAMPAIGN_LEVELS];
  const rand = rng(seed || 1);
  const out: Level[] = [];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rand() * (pool.length - i));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
    out.push(pool[i]);
  }
  // v2.8: la difficulté monte à chaque niveau.
  out.sort((a, b) => DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty) || a.index - b.index);
  return out;
}

export function sortMarathonRuns(runs: MarathonRun[]): MarathonRun[] {
  return [...runs].sort((a, b) => a.time - b.time || a.date - b.date).slice(0, MARATHON_TOP);
}
