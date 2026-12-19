// VELUM v2.1 — Mode Fantôme: local best-run ghost.
//
// Every campaign/time-attack level keeps the best time and the path of that
// run in the local save. During a later run a semi-transparent ghost replays
// that path in real time (attempt clock, including respawns). Nothing online:
// the ghost lives in LocalStorage with the rest of the save.

import type { RunState } from './types';

/** Compact ghost path: samples every `dt` seconds, integer pixels. */
export interface GhostData {
  /** Finish time of the recorded run (seconds). */
  time: number;
  /** Sampling step (seconds). */
  dt: number;
  /** Number of samples. */
  n: number;
  /** Player centre x (px) for each sample. */
  x: number[];
  /** Player centre y (px) for each sample. */
  y: number[];
  /** Lane (0 / 1 / 2) for each sample. */
  lane: number[];
}

export interface GhostPose {
  x: number;
  y: number;
  lane: number;
}

export const GHOST_DT = 0.1;
export const GHOST_MAX_SAMPLES = 2000;

/** Build a ghost path from the flat recording stored in RunState.ghostRec. */
export function buildGhost(state: RunState, time: number): GhostData {
  const rec = state.ghostRec ?? [];
  const total = Math.floor(rec.length / 4);
  const n = Math.min(total, GHOST_MAX_SAMPLES);
  const x: number[] = [];
  const y: number[] = [];
  const lane: number[] = [];
  for (let i = 0; i < n; i++) {
    x.push(rec[i * 4 + 1]);
    y.push(rec[i * 4 + 2]);
    lane.push(Math.max(0, Math.min(2, rec[i * 4 + 3])));
  }
  return { time: Math.round(time * 100) / 100, dt: GHOST_DT, n, x, y, lane };
}

/** Interpolated ghost pose at attempt time t (seconds), or null before start / after finish. */
export function ghostPoseAt(ghost: GhostData | null | undefined, t: number): GhostPose | null {
  if (!ghost || ghost.n <= 0 || !Number.isFinite(t) || t < 0) return null;
  if (t > ghost.time + 0.4) return null;
  const f = t / ghost.dt;
  const i0 = Math.max(0, Math.min(ghost.n - 1, Math.floor(f)));
  const i1 = Math.min(ghost.n - 1, i0 + 1);
  const k = Math.max(0, Math.min(1, f - i0));
  return {
    x: ghost.x[i0] + (ghost.x[i1] - ghost.x[i0]) * k,
    y: ghost.y[i0] + (ghost.y[i1] - ghost.y[i0]) * k,
    lane: ghost.lane[i0],
  };
}

/** True when the ghost path is faster than the stored best time (used by tests). */
export function ghostIsFaster(time: number, ghost: GhostData | null | undefined): boolean {
  return Boolean(ghost && time < ghost.time - 1e-6);
}

/** Validate an unknown value coming from an imported save. */
export function normalizeGhost(raw: unknown): GhostData | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const v = raw as Record<string, unknown>;
  const time = typeof v.time === 'number' && Number.isFinite(v.time) && v.time > 0.05 && v.time < 100000 ? v.time : null;
  const nRaw = typeof v.n === 'number' && Number.isFinite(v.n) ? Math.floor(v.n) : 0;
  if (time === null || nRaw <= 0) return null;
  const n = Math.min(nRaw, GHOST_MAX_SAMPLES);
  const srcX = Array.isArray(v.x) ? v.x : [];
  const srcY = Array.isArray(v.y) ? v.y : [];
  const srcL = Array.isArray(v.lane) ? v.lane : [];
  if (srcX.length < n || srcY.length < n || srcL.length < n) return null;
  const x: number[] = [];
  const y: number[] = [];
  const lane: number[] = [];
  for (let i = 0; i < n; i++) {
    const xi = srcX[i];
    const yi = srcY[i];
    if (typeof xi !== 'number' || !Number.isFinite(xi) || typeof yi !== 'number' || !Number.isFinite(yi)) return null;
    x.push(Math.round(xi));
    y.push(Math.round(yi));
    const li = typeof srcL[i] === 'number' && Number.isFinite(srcL[i]) ? Math.floor(srcL[i] as number) : 1;
    lane.push(Math.max(0, Math.min(2, li)));
  }
  return { time: Math.round(time * 100) / 100, dt: GHOST_DT, n, x, y, lane };
}
