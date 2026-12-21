// v2.6 — Sprint des aiguilles: three levels drawn from World XII, one shared
// life, a chrono that tightens after each completed round, and a local top 20.

import { Level } from './types';

export const SPRINT_LEVEL_COUNT = 3;
export const SPRINT_TOP = 20;
/** Pool of levels drawn at random for each round (World XII). */
export const SPRINT_POOL = ['l46', 'l47', 'l48', 'l49'];

export interface SprintRun {
  rounds: number;
  cleared: number;
  time: number;
  date: number;
  seed: number;
}

/** Deterministic PRNG (mulberry32), seeded so runs can be replayed and tested. */
export function sprintRandom(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draw `count` distinct level ids from the pool with a deterministic seed. */
export function pickSprintLevelIds(seed: number, count: number = SPRINT_LEVEL_COUNT): string[] {
  const pool = [...SPRINT_POOL];
  const rnd = sprintRandom(seed);
  const out: string[] = [];
  while (out.length < count && pool.length > 0) {
    const i = Math.floor(rnd() * pool.length) % pool.length;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

/** Seed of the next round: derived from the current seed so a run is reproducible. */
export function nextSprintSeed(seed: number): number {
  return (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) + 0x165667b1) >>> 0 || 1;
}

/** Chrono multiplier after `rounds` completed rounds: +15 % per round. */
export function sprintChronoMult(rounds: number): number {
  return 1 + 0.15 * Math.max(0, Math.floor(rounds));
}

/**
 * Time limit of one Sprint level: the level's par time (base run + 3 s buffer)
 * divided by the current multiplier. The limit tightens after every round.
 */
export function sprintTimeLimit(level: Level, rounds: number): number {
  const base = (level.lengthBeats * 60) / level.bpm + 3;
  return Math.round(((base * 1.8) / sprintChronoMult(rounds)) * 100) / 100;
}

/** Top 20: most rounds first, then the shortest total time. */
export function sortSprintRuns(runs: SprintRun[]): SprintRun[] {
  return [...runs]
    .sort((a, b) => b.rounds - a.rounds || a.time - b.time || b.date - a.date)
    .slice(0, SPRINT_TOP);
}
