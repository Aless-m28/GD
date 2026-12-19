// Deterministic physics and rules for VELUM. Runs at a fixed 120 Hz tick both
// in the browser loop and in the automated tests.

import {
  AIR_ACCEL,
  AIR_FRICTION,
  BLOOM_POWER,
  CHRONO_DRAIN,
  CHRONO_REGEN,
  CHRONO_SCALE,
  COYOTE_TIME,
  DASH_CARRY,
  DASH_COOLDOWN,
  DASH_SPEED,
  DASH_TIME,
  DIFF_MULT,
  DOUBLE_V,
  EMPTY_INPUT,
  FRICTION,
  GRAVITY,
  GROUND_Y,
  InputFrame,
  JUMP_BUFFER,
  JUMP_CUT,
  JUMP_V,
  Level,
  MAX_FALL,
  PLAYER_H,
  PLAYER_W,
  Phase,
  PlayerState,
  RUN_ACCEL,
  RUN_SPEED,
  RunOptions,
  RunResult,
  RunState,
  Solid,
  TICK,
  UPDRIFT_CAP,
} from './types';

export const BEAT_WINDOW = 0.3;
const DEATH_PAUSE = 0.55;
export const INFINITE_LIVES = Number.POSITIVE_INFINITY;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function moveToward(v: number, target: number, maxDelta: number): number {
  if (Math.abs(target - v) <= maxDelta) return target;
  return v + Math.sign(target - v) * maxDelta;
}

function overlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function hasModifier(state: RunState, modifier: string): boolean {
  return (state.options.modifiers ?? []).includes(modifier as never);
}

export function beatPhase(beat: number, period: number, offset: number): number {
  return (((beat + offset) % period) + period) % period;
}

export function isTempActive(temp: { period: number; active: number; offset: number; xSyncBeat?: number }, beat: number, xBeat?: number): boolean {
  if (temp.xSyncBeat !== undefined && xBeat !== undefined) {
    return beatPhase(xBeat - temp.xSyncBeat + 0.45, temp.period, 0) < temp.active;
  }
  return beatPhase(beat, temp.period, temp.offset) < temp.active;
}

/** Fade envelope (0..1) used by the renderer around the wake and sleep edges. */
export function tempAlpha(temp: { period: number; active: number; offset: number; xSyncBeat?: number }, beat: number, xBeat?: number): number {
  const ph = temp.xSyncBeat !== undefined && xBeat !== undefined ? beatPhase(xBeat - temp.xSyncBeat + 0.45, temp.period, 0) : beatPhase(beat, temp.period, temp.offset);
  if (ph >= temp.active) return 0;
  const fade = Math.min(0.35, temp.active * 0.15);
  return clamp(Math.min(ph / fade, (temp.active - ph) / fade), 0, 1);
}

export function isSolidActive(s: Solid, beat: number, phase: Phase, xBeat?: number): boolean {
  if (s.phase !== undefined && s.phase !== phase) return false;
  if (s.temp && !isTempActive(s.temp, beat, xBeat)) return false;
  return true;
}

/** Player-centre position expressed in beats (used by position-synced Souffles). */
export function xBeatOf(state: RunState, x: number): number {
  return (x - state.level.startX) / state.level.beatPx;
}

export function orbCenter(h: { x: number; y: number; w: number; h: number; bob?: { axis: 'x' | 'y'; amp: number; periodBeats: number; offsetBeats: number } }, beat: number): { x: number; y: number } {
  let cx = h.x + h.w / 2;
  let cy = h.y + h.h / 2;
  if (h.bob) {
    const off = h.bob.amp * Math.sin(2 * Math.PI * (beat / h.bob.periodBeats) + h.bob.offsetBeats);
    if (h.bob.axis === 'x') cx += off;
    else cy += off;
  }
  return { x: cx, y: cy };
}

export function makePlayer(level: Level, x: number, feetY: number, phase: Phase = 0): PlayerState {
  return {
    x,
    y: feetY - PLAYER_H,
    w: PLAYER_W,
    h: PLAYER_H,
    vx: 0,
    vy: 0,
    grav: 1,
    grounded: true,
    groundKind: 'ground',
    coyote: 0,
    jumpBuffer: 0,
    doubleAvail: true,
    dashAvail: true,
    jumpCut: false,
    dashTimer: 0,
    dashDir: 1,
    dashCooldown: 0,
    facing: 1,
    phase,
    chrono: 100,
    chronoActive: false,
    chronoUsed: 0,
    bloomCooldown: 0,
    invuln: 0,
    airTime: 0,
    anim: 0,
    squash: 0,
  };
}

export function createRun(level: Level, options: RunOptions): RunState {
  const phase = options.startPhase ?? 0;
  const player = makePlayer(level, level.startX, level.groundY, phase);
  return {
    level,
    options,
    player,
    time: 0,
    realTime: 0,
    attemptTime: 0,
    beat: 0,
    finished: false,
    dead: false,
    deathCause: null,
    deathTimer: 0,
    deaths: 0,
    lives: options.lives ?? INFINITE_LIVES,
    progress: 0,
    bestProgress: 0,
    shards: [false, false, false],
    shardCount: 0,
    checkpointReached: false,
    checkpoint: level.checkpoint ? null : null,
    practiceCheckpoint: null,
    finishedAtX: level.startX,
    jumps: 0,
    dashes: 0,
    actions: 0,
    onBeat: 0,
    combo: 0,
    maxCombo: 0,
    lastSafe: { x: level.startX, feetY: level.groundY, phase },
    safeTimer: 0,
    missingShardNotice: 0,
    score: 0,
    blocks: 0,
    chronoSeconds: 0,
    lastEvent: null,
    events: [],
    phaseChanges: 0,
    bounces: 0,
    timeScale: 1,
    practiceSlow: false,
    finishedWithoutDeath: false,
    paused: false,
  };
}

function emit(state: RunState, event: string): void {
  state.lastEvent = event;
  state.events.push(event);
  if (state.events.length > 48) state.events.splice(0, state.events.length - 48);
}

export function drainEvents(state: RunState): string[] {
  if (state.events.length === 0) return [];
  const out = state.events.slice();
  state.events.length = 0;
  return out;
}

export function canUseChrono(state: RunState): boolean {
  if (hasModifier(state, 'noChrono')) return false;
  if (state.options.mode === 'timeattack') return false;
  return state.level.mechanics.includes('chrono');
}

export function canUsePhase(state: RunState): boolean {
  return state.level.mechanics.includes('phase');
}

export function canUseDash(state: RunState): boolean {
  return state.level.mechanics.includes('dash');
}

export function canDoubleJump(state: RunState): boolean {
  return state.level.mechanics.includes('double') || state.level.mechanics.includes('jump');
}

function phaseToggleBlocked(state: RunState, target: Phase): boolean {
  const p = state.player;
  const beat = state.beat;
  const xBeat = xBeatOf(state, p.x + p.w / 2);
  for (const s of state.level.solids) {
    if (s.phase !== target) continue;
    if (s.temp && !isTempActive(s.temp, beat, xBeat)) continue;
    if (overlap(p.x + 1, p.y + 1, p.w - 2, p.h - 2, s.x, s.y, s.w, s.h)) return true;
  }
  for (const h of state.level.hazards) {
    if (h.phase !== target) continue;
    const c = thornCollider(h);
    if (overlap(p.x + 2, p.y + 2, p.w - 4, p.h - 4, c.x, c.y, c.w, c.h)) return true;
  }
  return false;
}

function thornCollider(h: { x: number; y: number; w: number; h: number; dir?: string }): { x: number; y: number; w: number; h: number } {
  const insetX = 7;
  const insetY = 8;
  if (h.dir === 'down') {
    return { x: h.x + insetX, y: h.y, w: h.w - insetX * 2, h: h.h - insetY };
  }
  return { x: h.x + insetX, y: h.y + insetY, w: h.w - insetX * 2, h: h.h - insetY };
}

/** Replace the current view of the level after a respawn point is chosen. */
function respawnAt(state: RunState, x: number, feetY: number, phase: Phase): void {
  const p = state.player;
  p.x = x;
  p.y = feetY - PLAYER_H;
  p.vx = 0;
  p.vy = 0;
  p.grav = 1;
  p.grounded = true;
  p.groundKind = 'ground';
  p.coyote = COYOTE_TIME;
  p.jumpBuffer = 0;
  p.doubleAvail = true;
  p.dashAvail = true;
  p.jumpCut = false;
  p.dashTimer = 0;
  p.dashCooldown = 0;
  p.bloomCooldown = 0.2;
  p.invuln = Number.isFinite(state.lives) ? 1.5 : 0;
  p.airTime = 0;
  p.squash = 0;
  p.phase = phase;
  p.chronoActive = false;
  if (Number.isFinite(state.lives)) p.chrono = Math.max(p.chrono, 60);
  state.dead = false;
  state.deathCause = null;
  state.combo = 0;
}

/** Respawn after a death. Returns false when the run is over (no lives left). */
export function respawnRun(state: RunState): boolean {
  if (!state.dead) return false;
  if (state.lives <= 0) return false;
  const mode = state.options.mode;
  const mods = state.options.modifiers ?? [];
  if (mode === 'endless' && Number.isFinite(state.lives)) {
    const safe = state.lastSafe;
    respawnAt(state, safe.x, safe.feetY, safe.phase);
    return true;
  }
  if (mode === 'practice' && state.practiceCheckpoint) {
    const cp = state.practiceCheckpoint;
    respawnAt(state, cp.x, cp.feetY, cp.phase);
    return true;
  }
  const useAnchor = mode === 'campaign' || mode === 'practice';
  if (useAnchor && state.checkpoint && !mods.includes('noCheckpoint' as never)) {
    respawnAt(state, state.checkpoint.x, state.checkpoint.feetY, state.player.phase);
    return true;
  }
  const startPhase = state.options.startPhase ?? 0;
  respawnAt(state, state.level.startX, state.level.groundY, startPhase);
  return true;
}

/** Practice-mode checkpoint at the runner's current location. */
export function setPracticeCheckpoint(state: RunState): void {
  const p = state.player;
  if (state.options.mode !== 'practice') return;
  if (p.grounded) {
    state.practiceCheckpoint = { x: p.x, feetY: p.y + p.h, phase: p.phase };
  } else {
    state.practiceCheckpoint = { x: p.x, feetY: p.y + p.h + 2, phase: p.phase };
  }
  emit(state, 'checkpoint');
}

function recordAction(state: RunState): void {
  const beatPos = state.time * (state.level.bpm / 60);
  const nearest = Math.round(beatPos);
  const onInteger = Math.abs(beatPos - nearest) <= BEAT_WINDOW;
  const halfPos = beatPos * 2;
  const onHalf = Math.abs(halfPos - Math.round(halfPos)) <= 0.14;
  state.actions++;
  if (onInteger || onHalf) {
    state.onBeat++;
    state.combo++;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
  }
}

function kill(state: RunState, cause: string): void {
  if (state.dead || state.finished) return;
  if (state.options.invincible) return;
  if (state.player.invuln > 0) return;
  if (Number.isFinite(state.lives)) state.lives = Math.max(0, state.lives - 1);
  state.dead = true;
  state.deathCause = cause;
  state.deathTimer = DEATH_PAUSE;
  state.deaths++;
  state.combo = 0;
  state.player.chronoActive = false;
  emit(state, 'death');
}

export function isRunOver(state: RunState): boolean {
  return state.dead && state.lives <= 0;
}

function updateProgress(state: RunState): void {
  const p = state.player;
  const pct = clamp(((p.x - state.level.startX) / (state.level.finishX - state.level.startX)) * 100, 0, 100);
  state.progress = pct;
  if (pct > state.bestProgress) state.bestProgress = pct;
}

function solidListForStep(state: RunState): Solid[] {
  return state.level.solids;
}

/** Advance the simulation by one real-time delta. */
export function stepRun(state: RunState, input: InputFrame, dtReal: number): void {
  if (state.finished || state.paused) return;
  if (dtReal <= 0) return;

  // A dead runner with no lives left stays down; the UI ends the run.
  if (state.dead) {
    if (state.lives <= 0) return;
    state.deathTimer -= dtReal;
    state.realTime += dtReal;
    state.attemptTime += dtReal;
    if (state.deathTimer <= 0) respawnRun(state);
    return;
  }

  const p = state.player;
  const level = state.level;
  const mods = state.options.modifiers ?? [];
  const beatNow = state.time * (level.bpm / 60);

  // --- Time scaling: Chronostase or the Practice slow toggle.
  const practiceSlow = state.options.mode === 'practice' && state.practiceSlow;
  p.chronoActive = !practiceSlow && input.slowHeld && canUseChrono(state) && p.chrono > 0.5;
  const timeScale = p.chronoActive ? CHRONO_SCALE : practiceSlow ? 0.65 : 1;
  state.timeScale = timeScale;
  if (p.chronoActive) {
    p.chrono = Math.max(0, p.chrono - CHRONO_DRAIN * dtReal);
    p.chronoUsed += dtReal;
    state.chronoSeconds += dtReal;
  } else {
    p.chrono = Math.min(100, p.chrono + CHRONO_REGEN * dtReal);
  }
  void beatNow;

  const sdt = dtReal * timeScale;
  state.time += sdt;
  state.realTime += dtReal;
  state.attemptTime += dtReal;
  const beat = state.time * (level.bpm / 60);
  state.beat = beat;

  if (state.options.timeLimit && state.realTime > state.options.timeLimit) {
    kill(state, 'Temps écoulé');
    return;
  }

  // --- Timers and input edges.
  const dir = (input.left && !mods.includes('noLeft' as never) ? -1 : 0) + (input.right ? 1 : 0);
  if (input.jumpPressed) p.jumpBuffer = JUMP_BUFFER;
  p.coyote = Math.max(0, p.coyote - sdt);
  p.dashCooldown = Math.max(0, p.dashCooldown - sdt);
  p.bloomCooldown = Math.max(0, p.bloomCooldown - sdt);
  p.invuln = Math.max(0, p.invuln - sdt);
  p.squash = Math.max(0, p.squash - sdt * 5);
  p.anim += sdt * 10;
  state.missingShardNotice = Math.max(0, state.missingShardNotice - dtReal);

  // --- Gravity tide zones.
  let gravSign: 1 | -1 = 1;
  const pcx = p.x + p.w / 2;
  const pcy = p.y + p.h / 2;
  for (const z of level.gravityZones) {
    if (pcx >= z.x && pcx <= z.x + z.w && pcy >= z.y && pcy <= z.y + z.h) {
      gravSign = -1;
      break;
    }
  }
  if (gravSign !== p.grav) {
    p.grav = gravSign;
    p.vy = gravSign === -1 ? p.vy * 0.3 - 170 : p.vy * 0.3 + 110;
    p.doubleAvail = true;
    p.dashAvail = true;
    p.coyote = 0;
    p.dashTimer = 0;
    p.jumpCut = false;
    state.phaseChanges++;
    emit(state, gravSign === -1 ? 'gravityUp' : 'gravityDown');
  }

  // --- Phase toggle (blocked if Lumen would materialise inside matter).
  if (input.phasePressed && canUsePhase(state)) {
    const target: Phase = p.phase === 0 ? 1 : 0;
    if (!phaseToggleBlocked(state, target)) {
      p.phase = target;
      state.phaseChanges++;
      emit(state, target === 1 ? 'phase1' : 'phase0');
    } else {
      state.blocks++;
      emit(state, 'phaseBlocked');
    }
  }

  // --- Dash start.
  if (input.dashPressed && canUseDash(state) && p.dashAvail && p.dashCooldown <= 0 && p.dashTimer <= 0) {
    p.dashDir = dir !== 0 ? dir : p.facing;
    p.facing = p.dashDir > 0 ? 1 : -1;
    p.dashTimer = DASH_TIME;
    p.dashCooldown = DASH_COOLDOWN + DASH_TIME;
    p.vx = p.dashDir * DASH_SPEED;
    p.vy = 0;
    p.dashAvail = false;
    p.grounded = false;
    p.coyote = 0;
    p.jumpCut = false;
    state.dashes++;
    recordAction(state);
    emit(state, 'dash');
  }

  // --- Horizontal motion.
  if (p.dashTimer > 0) {
    p.dashTimer -= sdt;
    p.vx = p.dashDir * DASH_SPEED;
    p.vy = 0;
    if (p.dashTimer <= 0) {
      p.vx = p.dashDir * DASH_CARRY;
      emit(state, 'dashEnd');
    }
  } else {
    if (dir !== 0) {
      p.facing = dir > 0 ? 1 : -1;
      p.vx = moveToward(p.vx, dir * RUN_SPEED, (p.grounded ? RUN_ACCEL : AIR_ACCEL) * sdt);
    } else {
      p.vx = moveToward(p.vx, 0, (p.grounded ? FRICTION : AIR_FRICTION) * sdt);
    }
    p.vy += GRAVITY * p.grav * sdt;
    if (p.vy * p.grav > MAX_FALL) p.vy = MAX_FALL * p.grav;
    // Updrafts lift in screen space regardless of gravity orientation.
    for (const u of level.updrafts) {
      if (overlap(p.x, p.y, p.w, p.h, u.x, u.y, u.w, u.h)) {
        p.vy -= u.strength * sdt;
        if (p.vy < -UPDRIFT_CAP) p.vy = -UPDRIFT_CAP;
        break;
      }
    }
  }

  // --- Jumping (buffered, coyote time, double jump, variable height).
  if (p.jumpBuffer > 0) {
    if (p.grounded || p.coyote > 0) {
      p.vy = -JUMP_V * p.grav;
      p.grounded = false;
      p.groundKind = null;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.squash = 1;
      p.jumpCut = true;
      state.jumps++;
      recordAction(state);
      emit(state, 'jump');
    } else if (p.doubleAvail && canDoubleJump(state)) {
      p.vy = -DOUBLE_V * p.grav;
      p.doubleAvail = false;
      p.jumpBuffer = 0;
      p.squash = 1;
      p.jumpCut = true;
      state.jumps++;
      recordAction(state);
      emit(state, 'double');
    }
  }
  if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - sdt);
  if (!input.jumpDown && p.jumpCut && p.vy * p.grav < -JUMP_CUT) {
    p.vy = -JUMP_CUT * p.grav;
  }
  if (p.vy * p.grav >= 0) p.jumpCut = false;

  // --- Horizontal collision.
  const solids = solidListForStep(state);
  const xBeatNow = xBeatOf(state, p.x + p.w / 2);
  p.x += p.vx * sdt;
  if (p.x < 16) {
    p.x = 16;
    if (p.vx < 0) p.vx = 0;
  }
  for (const s of solids) {
    if (!isSolidActive(s, beat, p.phase, xBeatNow)) continue;
    if (!overlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) continue;
    if (p.vx > 0) {
      p.x = s.x - p.w;
      p.vx = 0;
    } else if (p.vx < 0) {
      p.x = s.x + s.w;
      p.vx = 0;
    }
    if (p.dashTimer > 0) {
      p.dashTimer = 0;
      p.vx = 0;
    }
  }

  // --- Vertical collision.
  const wasGrounded = p.grounded;
  p.y += p.vy * sdt;
  let grounded = false;
  let groundKind: PlayerState['groundKind'] = null;
  for (const s of solids) {
    if (!isSolidActive(s, beat, p.phase, xBeatNow)) continue;
    if (!overlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) continue;
    if (p.vy >= 0) {
      p.y = s.y - p.h;
      if (p.grav > 0) {
        grounded = true;
        groundKind = s.kind;
      }
      p.vy = 0;
    } else {
      p.y = s.y + s.h;
      if (p.grav < 0) {
        grounded = true;
        groundKind = s.kind;
      }
      p.vy = 0;
    }
  }
  p.grounded = grounded;
  p.groundKind = groundKind;

  if (grounded) {
    p.coyote = COYOTE_TIME;
    p.doubleAvail = true;
    p.dashAvail = true;
    p.airTime = 0;
    if (!wasGrounded) {
      p.squash = 0.6;
      emit(state, 'land');
    }
    // Remember a stable, non-breathing position for Endless respawns.
    if (groundKind !== 'souffle') {
      state.safeTimer += sdt;
      if (state.safeTimer >= 0.12) {
        state.safeTimer = 0;
        state.lastSafe = { x: p.x, feetY: p.y + p.h, phase: p.phase };
      }
    } else {
      state.safeTimer = 0;
    }
  } else {
    p.airTime += sdt;
    state.safeTimer = 0;
  }

  // --- Updraft launch feedback (subtle streak event once).
  // (Updraft acceleration is already applied above.)

  // --- Recall flowers.
  if (p.bloomCooldown <= 0) {
    for (const b of level.blooms) {
      const nx = clamp(b.x, p.x, p.x + p.w);
      const ny = clamp(b.y, p.y, p.y + p.h);
      const dx = b.x - nx;
      const dy = b.y - ny;
      if (dx * dx + dy * dy > (b.r + 5) * (b.r + 5)) continue;
      // Only launch when arriving toward the flower, not when leaving it.
      if (p.grav > 0 && p.vy < -140) continue;
      if (p.grav < 0 && p.vy > 140) continue;
      p.vy = -b.power * p.grav;
      p.grounded = false;
      p.groundKind = null;
      p.doubleAvail = true;
      p.dashAvail = true;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.jumpCut = false;
      p.bloomCooldown = 0.24;
      p.squash = 1;
      state.bounces++;
      emit(state, 'bloom');
      break;
    }
  }

  // --- Shards.
  for (let i = 0; i < level.shards.length; i++) {
    if (state.shards[i]) continue;
    const s = level.shards[i];
    const nx = clamp(s.x, p.x, p.x + p.w);
    const ny = clamp(s.y, p.y, p.y + p.h);
    const dx = s.x - nx;
    const dy = s.y - ny;
    if (dx * dx + dy * dy <= 28 * 28) {
      state.shards[i] = true;
      state.shardCount++;
      p.chrono = Math.min(100, p.chrono + 22);
      state.combo += 2;
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;
      emit(state, 'shard');
    }
  }

  // --- Mid-level anchor.
  if (level.checkpoint && !state.checkpointReached && p.x + p.w / 2 >= level.checkpoint.x) {
    state.checkpointReached = true;
    state.checkpoint = { x: level.checkpoint.x, feetY: level.checkpoint.feetY };
    emit(state, 'checkpoint');
  }

  // --- Hazards.
  if (p.invuln <= 0) {
    for (const h of level.hazards) {
      if (h.phase !== undefined && h.phase !== p.phase) continue;
      if (h.kind === 'thorn') {
        const c = thornCollider(h);
        if (overlap(p.x + 3, p.y + 3, p.w - 6, p.h - 6, c.x, c.y, c.w, c.h)) {
          kill(state, 'thorn');
          return;
        }
      } else {
        const c = orbCenter(h, beat);
        const r = h.w / 2 - 2;
        const nx = clamp(c.x, p.x + 2, p.x + p.w - 2);
        const ny = clamp(c.y, p.y + 2, p.y + p.h - 2);
        const dx = c.x - nx;
        const dy = c.y - ny;
        if (dx * dx + dy * dy <= r * r) {
          kill(state, 'orb');
          return;
        }
      }
    }
  }

  // --- Pit death: too far below the main floor, or flung above the playfield.
  if (p.y > GROUND_Y + 260 || p.y + p.h < GROUND_Y - 1500) {
    kill(state, 'fall');
    return;
  }

  // --- Finish threshold.
  if (p.x + p.w >= level.finishX) {
    if (mods.includes('fragmentsRequired' as never) && state.shardCount < 3) {
      state.missingShardNotice = 1.4;
      emit(state, 'missingShards');
      kill(state, 'Fragments manquants');
      return;
    }
    state.finished = true;
    state.finishedAtX = p.x;
    state.finishedWithoutDeath = state.deaths === 0;
    state.progress = 100;
    state.bestProgress = 100;
    emit(state, 'finish');
    return;
  }

  updateProgress(state);
}

export function accuracyOf(state: RunState): number {
  if (state.actions === 0) return 100;
  return Math.round((state.onBeat / state.actions) * 100);
}

export function starsFor(state: RunState, mode: GameModeLike = state.options.mode): number {
  const eligible = mode === 'campaign';
  let stars = 0;
  if (state.finished) stars += 1;
  if (state.finished && state.shardCount === 3) stars += 1;
  if (state.finished && state.deaths === 0) stars += 1;
  return eligible || mode === 'endless' ? stars : 0;
}

type GameModeLike = RunState['options']['mode'];

export function computeResult(state: RunState): RunResult {
  const accuracy = accuracyOf(state);
  const mult = DIFF_MULT[state.level.difficulty];
  const base = 1000 * mult;
  const shardBonus = state.shardCount * 300;
  const syncBonus = Math.round((accuracy / 100) * 500);
  const timeBonus = clamp(Math.round((state.level.parTime + 1.5 - state.realTime) * 18), 0, 400);
  const cleanBonus = state.deaths === 0 ? 500 : 0;
  const comboBonus = state.maxCombo * 8;
  const score = state.finished ? Math.round((base + shardBonus + syncBonus + timeBonus + cleanBonus + comboBonus) / 10) * 10 : Math.round(shardBonus / 10) * 10;
  const stars = starsFor(state, 'campaign');
  const perfect = state.finished && state.deaths === 0;
  let rank = '—';
  if (state.finished) {
    if (stars === 3 && accuracy >= 70) rank = 'S';
    else if (stars === 3 || (stars === 2 && perfect)) rank = 'A';
    else if (stars === 2) rank = 'B';
    else rank = 'C';
  }
  const sampleCues = state.onBeat;
  return {
    levelId: state.level.id,
    mode: state.options.mode,
    finished: state.finished,
    time: state.finished ? state.realTime : state.realTime,
    realTime: state.realTime,
    accuracy,
    score,
    shards: [state.shards[0], state.shards[1], state.shards[2]],
    shardCount: state.shardCount,
    deaths: state.deaths,
    maxCombo: state.maxCombo,
    stars: state.finished ? stars : 0,
    perfect,
    rank,
    jumps: state.jumps,
    distance: Math.max(0, Math.round(((state.finished ? state.level.finishX : state.player.x) - state.level.startX) / 10)),
    tier: 0,
    cuesFired: sampleCues,
  };
}

/** Lightweight preview helper used by tests. */
export function runOneTick(level: Level, state: RunState): void {
  stepRun(state, EMPTY_INPUT, TICK);
}

export function isOnBeat(level: Level, time: number): boolean {
  const b = time * (level.bpm / 60);
  return Math.abs(b - Math.round(b)) <= BEAT_WINDOW;
}

/** Shared with tests to make sure the helper data stays consistent. */
export const DEFAULT_PLAYER_SIZE = { w: PLAYER_W, h: PLAYER_H };
