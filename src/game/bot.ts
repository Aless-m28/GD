// Autopilot used by the test-suite (and by the in-game "ghost" debug overlay).
// It performs real inputs through the real physics: nothing is teleported.

import { createRun, stepRun, computeResult, drainEvents, accuracyOf } from './sim';
import {
  BotCue,
  EndlessModifier,
  GROUND_Y,
  GameMode,
  InputFrame,
  JUMP_HOLD,
  Level,
  RunResult,
  RunState,
  TICK,
} from './types';

export interface BotOptions {
  mode?: GameMode;
  modifiers?: EndlessModifier[];
  timeLimit?: number;
  maxTime?: number;
  stopOnFirstDeath?: boolean;
  recordTrajectory?: boolean;
  invincible?: boolean;
}

export interface BotResult {
  finished: boolean;
  dead: boolean;
  deaths: number;
  time: number;
  realTime: number;
  accuracy: number;
  result: RunResult;
  state: RunState;
  deathCause: string | null;
  deathX: number | null;
  deathY: number | null;
  cueIndex: number;
  cueCount: number;
  trajectory: { x: number; y: number; beat: number; vx: number; vy: number }[];
}

export function simulateBot(level: Level, options: BotOptions = {}): BotResult {
  const mode = options.mode ?? 'campaign';
  const state = createRun(level, {
    mode,
    modifiers: options.modifiers ?? [],
    timeLimit: options.timeLimit,
    invincible: options.invincible ?? false,
    lives: Number.POSITIVE_INFINITY,
  });
  const cues: BotCue[] = [...level.cues].sort((a, b) => a.x - b.x);
  let cueIndex = 0;
  let holdUntil = -1;
  // v2.1 Rebond: after charging a wall, hold left briefly to land on the ledge behind it.
  let bouncePending = false;
  let bounceLeftUntil = -1;
  // High-ledge jump cues can sit before other cues on the ground: defer them until Lumen is up on the ledge.
  const deferredJumps: BotCue[] = [];
  const maxTime = options.maxTime ?? Math.max(level.parTime * 6, 75);
  const trajectory: BotResult['trajectory'] = [];
  let lastSample = -1;
  let deathX: number | null = null;
  let deathY: number | null = null;
  let deathCause: string | null = null;

  while (!state.finished && state.realTime < maxTime) {
    const p = state.player;
    const holdLeft = state.time < bounceLeftUntil;
    const inp: InputFrame = {
      left: holdLeft,
      right: !holdLeft,
      jumpDown: false,
      jumpPressed: false,
      dashPressed: false,
      phasePressed: false,
      rewritePressed: false,
      slowHeld: false,
      laneUpPressed: false,
      laneDownPressed: false,
    };

    // Fire every cue that is due, in order, if Lumen is able to perform it.
    let progressed = true;
    while (progressed && cueIndex < cues.length) {
      progressed = false;
      const c = cues[cueIndex];
      if (p.x + 3 < c.x) break;
      if (c.type === 'jump') {
        const highEnough = c.minHeight === undefined || (p.grounded && GROUND_Y - (p.y + p.h) >= c.minHeight);
        if (c.minHeight !== undefined && !highEnough) {
          deferredJumps.push(c);
          cueIndex++;
          progressed = true;
          continue;
        }
        if (highEnough && (p.grounded || p.coyote > 0.02)) {
          inp.jumpPressed = true;
          holdUntil = state.time + JUMP_HOLD;
          cueIndex++;
          progressed = true;
        }
      } else if (c.type === 'double') {
        if (!p.grounded && p.doubleAvail) {
          inp.jumpPressed = true;
          holdUntil = state.time + JUMP_HOLD;
          cueIndex++;
          progressed = true;
        }
      } else if (c.type === 'dash') {
        if (p.dashAvail && p.dashCooldown <= 0 && p.dashTimer <= 0) {
          inp.dashPressed = true;
          cueIndex++;
          progressed = true;
        }
      } else if (c.type === 'phase') {
        if (p.phase !== (c.value ?? 0)) {
          inp.phasePressed = true;
        }
        cueIndex++;
        progressed = true;
      } else if (c.type === 'rewrite') {
        inp.rewritePressed = true;
        cueIndex++;
        progressed = true;
      } else if (c.type === 'bounce') {
        if (!bouncePending) bouncePending = true;
        if (p.vx < -150) {
          bouncePending = false;
          bounceLeftUntil = state.time + 0.45;
          cueIndex++;
          progressed = true;
        }
      } else if (c.type === 'lane') {
        const target = c.value ?? 1;
        if (p.lane === target) {
          cueIndex++;
          progressed = true;
        } else if (p.laneCooldown <= 0) {
          if (p.lane < target) inp.laneDownPressed = true;
          else inp.laneUpPressed = true;
          // The cue stays pending until the lane is reached (two steps max).
        }
      }
    }
    if (deferredJumps.length && p.grounded && !inp.jumpPressed) {
      const i = deferredJumps.findIndex((c) => p.x + 3 >= c.x && GROUND_Y - (p.y + p.h) >= (c.minHeight ?? 0));
      if (i >= 0) {
        deferredJumps.splice(i, 1);
        inp.jumpPressed = true;
        holdUntil = state.time + JUMP_HOLD;
      }
    }
    inp.jumpDown = inp.jumpPressed || state.time < holdUntil;

    stepRun(state, inp, TICK);
    drainEvents(state);

    if (options.recordTrajectory && state.time - lastSample >= 0.04) {
      lastSample = state.time;
      trajectory.push({ x: p.x, y: p.y, beat: state.beat, vx: p.vx, vy: p.vy });
    }

    if (state.dead) {
      deathX = p.x;
      deathY = p.y;
      deathCause = state.deathCause;
      if (options.stopOnFirstDeath !== false) break;
    }
  }

  const result = computeResult(state);
  return {
    finished: state.finished,
    dead: state.dead,
    deaths: state.deaths,
    time: state.realTime,
    realTime: state.realTime,
    accuracy: accuracyOf(state),
    result,
    state,
    deathCause,
    deathX,
    deathY,
    cueIndex,
    cueCount: cues.length,
    trajectory,
  };
}
