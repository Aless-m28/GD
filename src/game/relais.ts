// Mode Relais (v2.4): five levels back to back, one shared life, one global
// chrono and a local top 20 leaderboard.

import { getLevel } from './levels';
import type { Level } from './types';

export const RELAIS_COUNT = 5;
export const RELAIS_TOP = 20;
/** Fixed five-level relay: the last level of the Inverse Clock then World X. */
export const RELAIS_LEVEL_IDS = ['l37', 'l38', 'l39', 'l40', 'l41'];

export interface RelaisRun {
  time: number;
  date: number;
  deaths: number;
}

export function relaisLevels(): Level[] {
  return RELAIS_LEVEL_IDS.map((id) => getLevel(id)).filter((l): l is Level => Boolean(l));
}

export function sortRelaisRuns(runs: RelaisRun[]): RelaisRun[] {
  return [...runs].sort((a, b) => a.time - b.time || a.date - b.date).slice(0, RELAIS_TOP);
}
