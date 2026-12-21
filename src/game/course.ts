// VELUM v2.7 — Mode « Course aux échos »: a single level (50 · Les Échos),
// the ghost of your best Course run racing beside you, a live time gap and a
// local top 20. Everything stays in LocalStorage: no server, fully offline.

import type { GhostData } from './ghost';

/** The one level of the Course aux échos. */
export const COURSE_LEVEL_ID = 'l50';
/** Size of the local leaderboard. */
export const COURSE_TOP = 20;
/** Time under which a finished Course run earns the « Course éclair » achievement. */
export const COURSE_FAST_TIME = 54;

export interface CourseRun {
  time: number;
  deaths: number;
  accuracy: number;
  date: number;
}

/** Fastest first, then most recent; keeps the top 20. */
export function sortCourseRuns(runs: CourseRun[]): CourseRun[] {
  return [...runs].sort((a, b) => a.time - b.time || b.date - a.date).slice(0, COURSE_TOP);
}

/**
 * Live time gap (seconds) between Lumen and its echo ghost at the player's
 * current position. Positive = Lumen is behind (the ghost reached this x
 * earlier), negative = Lumen is ahead. Returns null without a ghost.
 */
export function ghostGapAt(ghost: GhostData | null | undefined, t: number, playerX: number): number | null {
  if (!ghost || ghost.n <= 0 || !Number.isFinite(t)) return null;
  if (t < 0) return null;
  if (playerX <= ghost.x[0]) return clampGap(t);
  let tg: number | null = null;
  for (let i = 1; i < ghost.n; i++) {
    const x1 = ghost.x[i];
    if (x1 >= playerX) {
      const x0 = ghost.x[i - 1];
      const dx = x1 - x0;
      const k = dx > 0 ? Math.max(0, Math.min(1, (playerX - x0) / dx)) : 0;
      tg = (i - 1 + k) * ghost.dt;
      break;
    }
  }
  if (tg === null) {
    // Beyond the last sample: extrapolate with the ghost's last known speed.
    const last = ghost.n - 1;
    const v = last > 0 ? (ghost.x[last] - ghost.x[last - 1]) / ghost.dt : 0;
    tg = last * ghost.dt + (v > 1 ? (playerX - ghost.x[last]) / v : 0);
  }
  return clampGap(t - tg);
}

function clampGap(v: number): number {
  return Math.max(-99, Math.min(99, v));
}

/** French signed gap, e.g. "+0,42 s" (behind) or "−0,18 s" (ahead). */
export function formatGap(gap: number): string {
  const abs = Math.abs(gap);
  const txt = abs.toFixed(2).replace('.', ',');
  if (abs < 0.005) return '0,00 s';
  return `${gap > 0 ? '+' : '−'}${txt} s`;
}
