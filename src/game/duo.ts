// Mode Duo local (v2.3): two Lumens on the same level, on one screen (co-op)
// or on a horizontal split screen. Both players share one pool of lives; a fall
// costs one shared life unless the other player touches the falling one in the
// air, which rescues them and increments the rescue counter.

import { createRun, reviveAt, stepRun } from './sim';
import { InputFrame, Level, RunState } from './types';

export const DUO_LIVES = 3;
/** Half-width and half-height of the rescue touch box, in pixels. */
export const DUO_RESCUE_RX = 58;
export const DUO_RESCUE_RY = 66;

export interface DuoState {
  split: boolean;
  a: RunState;
  b: RunState;
  /** Shared lives (one point lost per unrescued fall). */
  lives: number;
  /** Successful mid-air rescues since the start of the run. */
  rescues: number;
  /** True once both players crossed the finish line. */
  finished: boolean;
  /** True when the shared life pool is empty. */
  over: boolean;
  /** Events emitted during the last step ("rescue", "life", "finish", "over"). */
  events: string[];
  rescueFlash: number;
  deaths: number;
}

function center(st: RunState): { x: number; y: number } {
  return { x: st.player.x + st.player.w / 2, y: st.player.y + st.player.h / 2 };
}

/** True when `savior` can catch `fallen`: the savior is airborne and touching the fallen player. */
export function canRescue(savior: RunState, fallen: RunState): boolean {
  if (savior.dead || savior.finished || fallen.finished) return false;
  const p = savior.player;
  if (p.grounded) return false;
  const a = center(savior);
  const b = center(fallen);
  return Math.abs(a.x - b.x) <= DUO_RESCUE_RX && Math.abs(a.y - b.y) <= DUO_RESCUE_RY;
}

export function createDuo(level: Level, split: boolean, lives: number = DUO_LIVES): DuoState {
  // lives: 0 inside the sim states: the Duo controller owns the shared pool.
  const opts = { mode: 'duo' as const, lives: 0 };
  return {
    split,
    a: createRun(level, opts),
    b: createRun(level, opts),
    lives,
    rescues: 0,
    finished: false,
    over: false,
    events: [],
    rescueFlash: 0,
    deaths: 0,
  };
}

export function duoInputsForLane(st: RunState): boolean {
  return st.level.lanes === 3;
}

/** Advance both players by one fixed tick and apply the shared Duo rules. */
export function stepDuo(duo: DuoState, frameA: InputFrame, frameB: InputFrame, dt: number): DuoState {
  duo.events = [];
  duo.rescueFlash = Math.max(0, duo.rescueFlash - dt);
  if (duo.over || duo.finished) return duo;
  const { a, b } = duo;
  stepRun(a, frameA, dt);
  stepRun(b, frameB, dt);

  for (const key of ['a', 'b'] as const) {
    const fallen = duo[key];
    const other = key === 'a' ? b : a;
    // A dead runner stays frozen (lives are 0 in the sim); Duo handles the death right away:
    // either the partner catches them in the air, or one shared life is spent and they respawn.
    if (!fallen.dead || fallen.finished) continue;
    if (canRescue(other, fallen)) {
      const p = other.player;
      const feetY = p.y + p.h * 0.5;
      reviveAt(fallen, Math.max(other.level.startX, p.x - 8), feetY, p.phase);
      fallen.player.vy = -260;
      fallen.player.grounded = false;
      fallen.player.lane = p.lane;
      fallen.dead = false;
      fallen.deathCause = null;
      fallen.deaths = Math.max(0, fallen.deaths - 1);
      duo.rescues += 1;
      duo.rescueFlash = 1;
      duo.events.push('rescue');
      continue;
    }
    // Not rescued: one point from the shared life pool.
    duo.lives -= 1;
    duo.deaths += 1;
    duo.events.push('life');
    if (duo.lives <= 0) {
      duo.lives = 0;
      duo.over = true;
      duo.deaths = Math.max(duo.deaths, a.deaths + b.deaths);
      duo.events.push('over');
      return duo;
    }
    // Respawn at the start of the level (both players stay together on the same run).
    reviveAt(fallen, fallen.level.startX, fallen.level.groundY, 0);
    fallen.player.chrono = 60;
  }

  if (a.finished && b.finished) {
    duo.finished = true;
    duo.events.push('finish');
  }
  return duo;
}

/** A player who has already finished stays put: give them an empty input. */
export function duoFrameFor(state: RunState, frame: InputFrame): InputFrame {
  if (state.finished) {
    return { left: false, right: false, jumpDown: false, jumpPressed: false, dashPressed: false, phasePressed: false, rewritePressed: false, slowHeld: false, laneUpPressed: false, laneDownPressed: false };
  }
  return frame;
}

export function duoDeaths(duo: DuoState): number {
  return duo.a.deaths + duo.b.deaths;
}
