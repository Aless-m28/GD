// Deterministic physics and rules for VELUM. Runs at a fixed 120 Hz tick both
// in the browser loop and in the automated tests.

import {
  AIR_ACCEL,
  AIR_FRICTION,
  BLOOM_POWER,
  BOUNCE_MIN_SPEED,
  BOUNCE_VX,
  BOUNCE_VY,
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
  ECHO_CAP,
  ECHO_TICKS,
  EMPTY_INPUT,
  FRICTION,
  GRAVITY,
  GROUND_Y,
  InputFrame,
  JUMP_BUFFER,
  JUMP_CUT,
  JUMP_V,
  Level,
  NeedleGate,
  EchoLock,
  MAX_FALL,
  PLAYER_H,
  PLAYER_W,
  Phase,
  PlayerState,
  REWRITE_WINDOW,
  RUN_ACCEL,
  RUN_SPEED,
  RunOptions,
  RunResult,
  RunState,
  Solid,
  TICK,
  TideZone,
  TidalZone,
  Crystal,
  TIDAL_ACCEL,
  TIDAL_DRAG,
  TIDAL_GLIDE,
  TIDAL_SLOW,
  UPDRIFT_CAP,
  HazardPulse,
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

/** v2.1: vertical offset (px, positive = down) of a floating platform at a given beat. */
export function floatOffsetY(s: { float?: { amp: number; periodBeats: number; offsetBeats: number } }, beat: number): number {
  if (!s.float) return 0;
  return s.float.amp * Math.sin((2 * Math.PI * (beat + s.float.offsetBeats)) / s.float.periodBeats);
}

/** v2.2: true when world x lies inside a reverse-time zone. */
export function inReverseAt(level: Level, x: number): boolean {
  const zones = level.reverseZones;
  if (!zones || zones.length === 0) return false;
  for (const z of zones) {
    if (x >= z.x && x <= z.x + z.w) return true;
  }
  return false;
}

/** v2.2: beat used for a world position: negated inside a reverse zone (time runs backwards). */
export function beatAtX(level: Level, x: number, beat: number): number {
  return inReverseAt(level, x) ? -beat : beat;
}

/** v2.2: floating platform offset, reading its beat at its own x (so reverse zones flip its motion). */
export function floatOffsetAt(level: Level, s: Solid, beat: number): number {
  if (!s.float) return 0;
  return floatOffsetY(s, beatAtX(level, s.x + s.w / 2, beat));
}

/** v2.2: a pulsed hazard is dangerous only during its active window; inside reverse zones the window is read on the reversed beat. */
export function pulseDangerous(p: HazardPulse, beat: number, reversed: boolean): boolean {
  return beatPhase(reversed ? -beat : beat, p.periodBeats, p.offsetBeats) < p.activeBeats;
}

/** v2.9: true when a crystal platform is solid at this beat (inside its active window). */
export function isCrystalActive(c: Crystal, beat: number): boolean {
  const period = c.periodBeats > 0 ? c.periodBeats : 8;
  return beatPhase(beat, period, c.offsetBeats) < c.activeBeats;
}

/** v2.9: phase (0..1) inside the crystal cycle, for rendering and tests (0 = just woke). */
export function crystalPhase(c: Crystal, beat: number): number {
  const period = c.periodBeats > 0 ? c.periodBeats : 8;
  return beatPhase(beat, period, c.offsetBeats) / period;
}

/** v2.6: true when a rotating needle has the passage open at this beat. */
export function isNeedleOpen(n: NeedleGate, beat: number): boolean {
  const period = n.periodBeats && n.periodBeats > 0 ? n.periodBeats : 2;
  const d = (((beat - n.beat) % period) + period) % period;
  const open = Math.min(n.openBeats ?? 0.5, period / 2);
  return d <= open || period - d <= open;
}

/** v2.7: true when an echo lock is solid at this beat (blocks, never kills). */
export function isEchoLockSolid(lock: EchoLock, armed: boolean, actBeat: number, beat: number): boolean {
  const inWindow = armed && actBeat > 0 && beat >= actBeat - 0.12 && beat <= actBeat + lock.holdBeats;
  return lock.mode === 'open' ? !inWindow : inWindow;
}

/** v2.1: water surface y (px) of a tide zone at a given beat. Low tide at beat = -offset. */
export function tideWaterY(z: TideZone, beat: number): number {
  const ph = ((beat + z.offsetBeats) / z.periodBeats) % 1;
  const k = 0.5 - 0.5 * Math.cos(2 * Math.PI * (ph < 0 ? ph + 1 : ph));
  return z.lowY - (z.lowY - z.highY) * k;
}

/** Player-centre position expressed in beats (used by position-synced Souffles). */
/** v2.8: the non-lethal tide zone containing x, if any. */
export function tidalZoneAt(level: Level, x: number): TidalZone | undefined {
  return level.tidals?.find((z) => x >= z.x && x <= z.x + z.w);
}

/** v2.8: true when the runner's centre is below the water surface of the zone. */
export function isTidalUnderwater(zone: TidalZone, centerY: number, beat: number): boolean {
  return centerY > tideWaterY(zone, beat);
}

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
    lane: 1,
    laneCooldown: 0,
    laneBuffer: 0,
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
    laneChanges: 0,
    bounces: 0,
    timeScale: 1,
    practiceSlow: false,
    finishedWithoutDeath: false,
    paused: false,
    lastJump: null,
    rewrites: 0,
    erasedWalls: (level.inkWalls ?? []).map(() => false),
    inkErased: 0,
    echoBuf: new Float32Array(ECHO_CAP * 3),
    echoHead: 0,
    echoCount: 0,
    echoX: level.startX,
    echoY: level.groundY - PLAYER_H,
    echoPhase: phase,
    echoActive: false,
    openedGates: (level.diapasons ?? []).map(() => false),
    echoTriggers: 0,
    bossHp: level.boss ? 3 : 0,
    bossPhase: 0,
    bossPhaseStart: { x: level.startX, feetY: level.groundY },
    bossHitFlash: 0,
    bossDefeated: false,
    rebounds: 0,
    ghostRec: [],
    ghostNext: 0,
    speedBoost: 0,
    boostMult: 1,
    teleportCooldown: 0,
    reverseBeats: 0,
    localGravityDir: null,
    localGravityTimer: 0,
    localGravityUsed: (level.localGravityZones ?? []).map(() => false),
    localGravityTriggers: 0,
    localGravityWallX: 0,
    lastLocalGravity: null,
    brokenGlass: (level.glassWalls ?? []).map(() => false),
    glassBroken: 0,
    glassMisses: 0,
    needlePassed: 0,
    needlePassFlags: (level.needles ?? []).map(() => false),
    echoArmed: (level.echoLocks ?? []).map(() => false),
    echoFlags: (level.echoLocks ?? []).map(() => false),
    echoTriggerBeats: (level.echoLocks ?? []).map(() => 0),
    echoActBeats: (level.echoLocks ?? []).map(() => 0),
    echoPassed: 0,
    echoClones: 0,
    lastJumpBeat: -99,
    mirrorReflections: 0,
    mirrorReflected: (level.bossAttacks ?? []).map(() => false),
    underwater: false,
    tidalBeats: 0,
    tidalGlides: 0,
    crystalCrossed: 0,
    crystalBeats: 0,
    crystalFell: 0,
    crystalFlags: (level.crystals ?? []).map(() => false),
    crystalOn: -1,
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

export function canUseRewrite(state: RunState): boolean {
  return state.level.mechanics.includes('rewrite');
}

/** Number of playable lanes: 3 on the v2.0 lane levels, 1 everywhere else. */
export function laneCount(state: RunState): number {
  return state.level.lanes === 3 ? 3 : 1;
}

export function canUseLanes(state: RunState): boolean {
  return state.level.lanes === 3;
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
  p.lane = 1;
  p.laneCooldown = 0;
  p.laneBuffer = 0;
  p.chronoActive = false;
  if (Number.isFinite(state.lives)) p.chrono = Math.max(p.chrono, 60);
  state.dead = false;
  state.deathCause = null;
  state.combo = 0;
  state.lastJump = null;
  state.echoCount = 0;
  state.echoHead = 0;
  state.echoActive = false;
  state.echoX = x;
  state.echoY = feetY - PLAYER_H;
  state.localGravityDir = null;
  state.localGravityTimer = 0;
  state.localGravityUsed = (state.level.localGravityZones ?? []).map(() => false);
  state.localGravityWallX = 0;
  // v2.7: a respawn disarms the echoes; running over a pad again releases them.
  state.echoArmed = (state.level.echoLocks ?? []).map(() => false);
  state.echoTriggerBeats = (state.level.echoLocks ?? []).map(() => 0);
  state.echoActBeats = (state.level.echoLocks ?? []).map(() => 0);
  state.lastJumpBeat = -99;
  state.underwater = false;
  state.crystalOn = -1;
}

/** v2.3 Duo: revive a fallen runner at an exact spot (partner rescue or shared-life respawn). */
export function reviveAt(state: RunState, x: number, feetY: number, phase: Phase): void {
  respawnAt(state, x, feetY, phase);
  state.deathTimer = 0;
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
  if (mode === 'boss') {
    // A boss never resets: death restarts the current phase at its beginning.
    respawnAt(state, state.bossPhaseStart.x, state.bossPhaseStart.feetY, 0);
    return true;
  }
  if (mode === 'practice' && state.practiceCheckpoint) {
    const cp = state.practiceCheckpoint;
    respawnAt(state, cp.x, cp.feetY, cp.phase);
    return true;
  }
  const useAnchor = mode === 'campaign' || mode === 'practice' || mode === 'mirror';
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
  // v2.1 ghost: record position every 0.1 s of real time (flat [t, x, y, lane]).
  if (state.realTime >= state.ghostNext && state.ghostRec.length < 8000) {
    state.ghostNext += 0.1;
    state.ghostRec.push(Math.round(state.realTime * 100), Math.round(p.x), Math.round(p.y + p.h / 2), p.lane);
  }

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
  state.bossHitFlash = Math.max(0, state.bossHitFlash - dtReal);

  // --- Lane depth (v2.0): up/down changes the lane on 3-lane levels only.
  // Une pression reçue pendant le cooldown de 0,12 s est mise en tampon : elle n'est jamais perdue,
  // même si la frame de simulation suivante arrive avant la fin du cooldown (machine lente ou double appui rapide).
  if (level.lanes === 3) {
    p.laneCooldown = Math.max(0, p.laneCooldown - dtReal);
    if (input.laneUpPressed) p.laneBuffer = -1;
    else if (input.laneDownPressed) p.laneBuffer = 1;
    if (p.laneBuffer !== 0 && p.laneCooldown <= 0) {
      const step = p.laneBuffer;
      p.laneBuffer = 0;
      const nextLane = Math.max(0, Math.min(2, p.lane + step));
      if (nextLane !== p.lane) {
        p.lane = nextLane;
        p.laneCooldown = 0.12;
        state.laneChanges++;
        emit(state, 'lane');
      }
    }
  } else {
    p.laneBuffer = 0;
    if (p.lane !== 1) p.lane = 1;
  }

  // --- Rature: rewrite the last jump (return to take-off, erase the next wall of ink).
  if (input.rewritePressed && canUseRewrite(state) && state.lastJump && state.time - state.lastJump.time <= REWRITE_WINDOW) {
    const takeoff = state.lastJump!;
    const before = p.x;
    let erased = false;
    const walls = level.inkWalls;
    if (walls) {
      // Erase the nearest sealed wall ahead of Lumen (array order is not spatial in the mirror).
      let best = -1;
      for (let i = 0; i < walls.length; i++) {
        if (state.erasedWalls[i]) continue;
        if (walls[i].x + walls[i].w <= before) continue;
        if (best < 0 || walls[i].x < walls[best].x) best = i;
      }
      if (best >= 0) {
        state.erasedWalls[best] = true;
        erased = true;
      }
    }
    p.x = takeoff.x;
    p.y = takeoff.feetY - PLAYER_H;
    p.vx = 0;
    p.vy = 0;
    p.grav = 1;
    p.grounded = true;
    p.groundKind = 'ground';
    p.coyote = COYOTE_TIME;
    p.doubleAvail = true;
    p.dashAvail = true;
    p.jumpCut = false;
    p.jumpBuffer = 0;
    p.dashTimer = 0;
    p.dashCooldown = 0;
    p.facing = 1;
    p.phase = takeoff.phase;
    p.chronoActive = false;
    p.invuln = Math.max(p.invuln, 0.12);
    state.lastJump = null;
    state.rewrites++;
    if (erased) state.inkErased++;
    state.combo = 0;
    emit(state, 'rewrite');
    if (erased) emit(state, 'erase');
  }

  // --- v2.4 Local gravity fields: a timed pull toward a ceiling or a side wall.
  const pcx = p.x + p.w / 2;
  const pcy = p.y + p.h / 2;
  if (state.localGravityDir !== null) {
    state.localGravityTimer -= sdt;
    if (state.localGravityTimer <= 0) {
      const was = state.localGravityDir;
      state.localGravityDir = null;
      state.localGravityTimer = 0;
      // 'up' also flips p.grav back below, which emits gravityDown in the tide block.
      if (was !== 'up') emit(state, 'gravityDown');
    }
  }
  const fields = level.localGravityZones;
  if (fields && state.localGravityDir === null) {
    for (let i = 0; i < fields.length; i++) {
      if (state.localGravityUsed[i]) continue;
      const z = fields[i];
      if (pcx >= z.x && pcx <= z.x + z.w && pcy >= z.y && pcy <= z.y + z.h) {
        state.localGravityUsed[i] = true;
        state.localGravityDir = z.dir;
        state.localGravityTimer = z.duration;
        state.localGravityWallX = z.dir === 'left' ? z.x : z.dir === 'right' ? z.x + z.w : 0;
        state.localGravityTriggers++;
        state.lastLocalGravity = z.dir;
        p.vy *= 0.3;
        p.grounded = false;
        p.groundKind = null;
        p.coyote = 0;
        p.doubleAvail = true;
        p.dashAvail = true;
        p.jumpCut = false;
        p.dashTimer = 0;
        state.phaseChanges++;
        emit(state, 'gravityUp');
        break;
      }
    }
  }

  // --- Gravity tide zones.
  let gravSign: 1 | -1 = 1;
  if (state.localGravityDir === 'up') gravSign = -1;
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

  // --- v2.9 Cristaux: a crystal that shatters under Lumen while he stands on it.
  if (state.crystalOn >= 0 && level.crystals) {
    const prevC = level.crystals[state.crystalOn];
    if (prevC && !isCrystalActive(prevC, beat)) {
      const onIt = p.x + p.w > prevC.x && p.x < prevC.x + prevC.w && Math.abs(p.y + p.h - prevC.y) < 8;
      if (onIt) {
        state.crystalFell += 1;
        emit(state, 'crystalBreak');
      }
      state.crystalOn = -1;
    }
  }
  // --- v2.8 Marées: is Lumen under water at the start of this tick?
  const tidalCx = p.x + p.w / 2;
  const tidalZone = level.tidals ? level.tidals.find((z) => tidalCx >= z.x && tidalCx <= z.x + z.w) : undefined;
  const tidalUnder = tidalZone ? p.y + p.h / 2 > tideWaterY(tidalZone, beat) : false;
  state.underwater = tidalUnder;

  // --- Horizontal motion.
  const lateral: -1 | 0 | 1 = p.grav === 1 && state.localGravityDir === 'left' ? -1 : p.grav === 1 && state.localGravityDir === 'right' ? 1 : 0;
  if (p.dashTimer > 0) {
    p.dashTimer -= sdt;
    p.vx = p.dashDir * DASH_SPEED;
    p.vy = 0;
    if (p.dashTimer <= 0) {
      p.vx = p.dashDir * DASH_CARRY;
      emit(state, 'dashEnd');
    }
  } else if (lateral !== 0) {
    // Local gravity toward a wall: Lumen falls sideways, directional input is suspended.
    p.vx = clamp(p.vx + lateral * GRAVITY * sdt, -MAX_FALL, MAX_FALL);
    p.vy *= 1 - Math.min(1, 6 * sdt);
    if (lateral < 0 && p.x <= state.localGravityWallX) {
      p.x = state.localGravityWallX;
      p.vx = 0;
    } else if (lateral > 0 && p.x + p.w >= state.localGravityWallX) {
      p.x = state.localGravityWallX - p.w;
      p.vx = 0;
    }
    if (p.vx !== 0) p.facing = p.vx > 0 ? 1 : -1;
  } else {
    // v2.8 Marées: under water the runner slows down and fights a heavy drag;
    // out of water inside a tide zone the ground becomes slippery.
    const glide = !tidalUnder && tidalZone !== undefined && p.grounded;
    const speedTarget = dir * RUN_SPEED * (tidalUnder ? TIDAL_SLOW : 1);
    const accelBase = p.grounded ? RUN_ACCEL : AIR_ACCEL;
    const accel = accelBase * (tidalUnder ? TIDAL_ACCEL : glide ? 0.55 : 1);
    if (dir !== 0) {
      p.facing = dir > 0 ? 1 : -1;
      p.vx = moveToward(p.vx, speedTarget, accel * sdt);
    } else {
      const friction = tidalUnder ? FRICTION * 1.75 : p.grounded ? (glide ? FRICTION * TIDAL_GLIDE : FRICTION) : AIR_FRICTION;
      p.vx = moveToward(p.vx, 0, friction * sdt);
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
  // v2.8: under water, any momentum above the slowed cap (dash carry, boost) is eaten by drag.
  if (tidalUnder && p.dashTimer <= 0) {
    const cap = RUN_SPEED * TIDAL_SLOW;
    if (Math.abs(p.vx) > cap) p.vx = moveToward(p.vx, Math.sign(p.vx) * cap, TIDAL_DRAG * sdt);
  }

  // --- Jumping (buffered, coyote time, double jump, variable height).
  if (p.jumpBuffer > 0) {
    if (lateral !== 0 && p.grounded) {
      // The wall is the floor: jump away from it.
      p.vx = -lateral * 620;
      p.vy = -320;
      p.grounded = false;
      p.groundKind = null;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.squash = 1;
      p.jumpCut = false;
      state.jumps++;
      recordAction(state);
      emit(state, 'jump');
    } else if (p.grounded || p.coyote > 0) {
      p.vy = -JUMP_V * p.grav;
      p.grounded = false;
      p.groundKind = null;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.squash = 1;
      p.jumpCut = true;
      state.lastJump = { x: p.x, feetY: p.y + p.h, time: state.time, phase: p.phase };
      state.lastJumpBeat = state.beat;
      state.jumps++;
      recordAction(state);
      emit(state, 'jump');
    } else if (p.doubleAvail && canDoubleJump(state)) {
      p.vy = -DOUBLE_V * p.grav;
      p.doubleAvail = false;
      p.jumpBuffer = 0;
      p.squash = 1;
      p.jumpCut = true;
      state.lastJumpBeat = state.beat;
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

  // --- v2.2 Reverse time: floating platforms and pulsed spikes read the reversed beat.
  {
    const rcx = p.x + p.w / 2;
    if (inReverseAt(level, rcx)) state.reverseBeats += sdt * (level.bpm / 60);
  }
  // --- v2.2 Speed pads ("cruches de vitesse"): boost forward for a short time.
  if (state.teleportCooldown > 0) state.teleportCooldown = Math.max(0, state.teleportCooldown - sdt);
  if (state.speedBoost > 0) state.speedBoost = Math.max(0, state.speedBoost - sdt);
  if (level.boosts) {
    for (const b of level.boosts) {
      if (!overlap(p.x, p.y, p.w, p.h, b.x, b.y, b.w, b.h)) continue;
      if (state.speedBoost <= 0) emit(state, 'dash');
      state.speedBoost = 0.55;
      state.boostMult = b.mult;
      p.vx = Math.max(p.vx, RUN_SPEED * b.mult);
    }
  }
  if (state.speedBoost > 0 && p.vx >= 0) p.vx = Math.max(p.vx, RUN_SPEED * state.boostMult);
  if (level.teleporters && state.teleportCooldown <= 0) {
    for (const t of level.teleporters) {
      if (!overlap(p.x, p.y, p.w, p.h, t.x, t.y, t.w, t.h)) continue;
      p.x = t.toX - p.w / 2;
      p.y = t.toY;
      p.vx = Math.max(p.vx, 0);
      p.vy = 0;
      p.grounded = true;
      p.groundKind = 'ground';
      state.teleportCooldown = 0.8;
      state.lastSafe = { x: p.x, feetY: p.y + p.h, phase: p.phase };
      emit(state, 'phase1');
      break;
    }
  }

  // --- Horizontal collision.
  const solids = solidListForStep(state);
  const xBeatNow = xBeatOf(state, p.x + p.w / 2);
  p.x += p.vx * sdt;
  if (p.x < 16) {
    p.x = 16;
    if (p.vx < 0) p.vx = 0;
  }
  // v2.7 Echo locks: running grounded over a pad releases an echo copy; it acts
  // 1 to 2 beats later and opens or closes the passage for a few beats.
  const echoLocks = level.echoLocks;
  if (echoLocks) {
    const pcxPad = p.x + p.w / 2;
    for (let i = 0; i < echoLocks.length; i++) {
      if (state.echoArmed[i] || !p.grounded) continue;
      const lk = echoLocks[i];
      if (pcxPad >= lk.padX && pcxPad <= lk.padX + lk.padW) {
        state.echoArmed[i] = true;
        state.echoTriggerBeats[i] = beat;
        state.echoActBeats[i] = beat + lk.delayBeats;
        state.echoClones += 1;
        emit(state, 'echoClone');
      }
    }
  }
  let lateralWall = 0;
  if (lateral < 0 && state.localGravityDir === 'left' && p.x <= state.localGravityWallX + 0.01) lateralWall = lateral;
  if (lateral > 0 && state.localGravityDir === 'right' && p.x + p.w >= state.localGravityWallX - 0.01) lateralWall = lateral;
  for (const s of solids) {
    if (!isSolidActive(s, beat, p.phase, xBeatNow)) continue;
    const sy = s.y + floatOffsetAt(level, s, beat);
    if (!overlap(p.x, p.y, p.w, p.h, s.x, sy, s.w, s.h)) continue;
    // A floating platform carrying Lumen from below must not push him sideways.
    if (s.float && (p.y + p.h <= sy + 6 || p.y >= sy + s.h - 2)) continue;
    if (p.vx > 0) {
      p.x = s.x - p.w;
      if (lateral > 0) lateralWall = lateral;
      p.vx = 0;
    } else if (p.vx < 0) {
      p.x = s.x + s.w;
      if (lateral < 0) lateralWall = lateral;
      p.vx = 0;
    }
    if (p.dashTimer > 0) {
      p.dashTimer = 0;
      p.vx = 0;
    }
  }
  // v2.9 Cristaux: an active crystal is a solid wall; an absent one lets Lumen through.
  const crystals = level.crystals;
  if (crystals) {
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (!isCrystalActive(c, beat)) continue;
      if (!overlap(p.x, p.y, p.w, p.h, c.x, c.y, c.w, c.h)) continue;
      if (p.vx > 0) p.x = c.x - p.w;
      else if (p.vx < 0) p.x = c.x + c.w;
      p.vx = 0;
      if (p.dashTimer > 0) {
        p.dashTimer = 0;
        p.vx = 0;
      }
    }
  }
  // v2.1 Rebond: charge into a wall to fly back, higher and faster.
  const bounceWalls = level.bounceWalls;
  if (bounceWalls) {
    for (const w of bounceWalls) {
      if (!overlap(p.x, p.y, p.w, p.h, w.x, w.y, w.w, w.h)) continue;
      const towards = p.vx > 0 ? 1 : p.vx < 0 ? -1 : 0;
      const speed = Math.abs(p.vx);
      if (towards > 0) p.x = w.x - p.w;
      else if (towards < 0) p.x = w.x + w.w;
      if (towards !== 0 && speed >= BOUNCE_MIN_SPEED) {
        // Reverse direction: launched up and faster the other way.
        p.vx = -towards * BOUNCE_VX;
        p.vy = -BOUNCE_VY;
        p.facing = p.vx > 0 ? 1 : -1;
        p.grounded = false;
        p.groundKind = null;
        p.coyote = 0;
        p.jumpBuffer = 0;
        p.doubleAvail = true;
        p.dashAvail = true;
        p.jumpCut = false;
        p.dashTimer = 0;
        p.squash = 1;
        state.rebounds++;
        recordAction(state);
        emit(state, 'bounce');
      } else {
        p.vx = 0;
        if (p.dashTimer > 0) {
          p.dashTimer = 0;
          p.vx = 0;
        }
      }
    }
  }
  // Walls of ink (until Rature erases them) and curtains of echo (until the echo rings them).
  const inkWalls = level.inkWalls;
  if (inkWalls) {
    for (let i = 0; i < inkWalls.length; i++) {
      if (state.erasedWalls[i]) continue;
      const s = inkWalls[i];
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
  }
  const echoGates = level.echoGates;
  if (echoGates) {
    for (let i = 0; i < echoGates.length; i++) {
      if (state.openedGates[i]) continue;
      const s = echoGates[i];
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
  }

  // --- v2.5 Glass panes: struck on the beat they shatter; off the beat they hold and cost an attempt.
  const glassWalls = level.glassWalls;
  if (glassWalls) {
    for (let i = 0; i < glassWalls.length; i++) {
      if (state.brokenGlass[i]) continue;
      const g = glassWalls[i];
      if (!overlap(p.x, p.y, p.w, p.h, g.x, g.y, g.w, g.h)) continue;
      // Glass has its own tight window (16 % of a beat): half a beat is off tempo.
      const gPhase = state.time / (60 / level.bpm);
      const gDist = Math.abs(gPhase - Math.round(gPhase));
      if (gDist <= 0.16) {
        state.brokenGlass[i] = true;
        state.glassBroken += 1;
        emit(state, 'glass');
        continue;
      }
      // Off the beat: the pane resists. The impact pushes Lumen back and costs one attempt.
      if (p.vx > 0) p.x = g.x - p.w;
      else if (p.vx < 0) p.x = g.x + g.w;
      p.vx = 0;
      if (p.dashTimer > 0) {
        p.dashTimer = 0;
        p.vx = 0;
      }
      state.glassMisses += 1;
      emit(state, 'glassMiss');
      kill(state, 'glass');
      return;
    }
  }

  // --- v2.6 Rotating needles: open on the beat (Lumen passes), closed between beats (solid barrier).
  const needles = level.needles;
  if (needles) {
    for (let i = 0; i < needles.length; i++) {
      const n = needles[i];
      const open = isNeedleOpen(n, beat);
      if (open) {
        if (!state.needlePassFlags[i] && p.x + p.w / 2 > n.x + n.w / 2) {
          state.needlePassFlags[i] = true;
          state.needlePassed += 1;
          emit(state, 'needle');
        }
        continue;
      }
      if (!overlap(p.x, p.y, p.w, p.h, n.x, n.y, n.w, n.h)) continue;
      if (p.x + p.w / 2 < n.x + n.w / 2) p.x = n.x - p.w;
      else p.x = n.x + n.w;
      p.vx = 0;
      if (p.dashTimer > 0) p.dashTimer = 0;
    }
  }

  // --- v2.7 Echo locks: open/closed by the echo 1-2 beats after its pad. Blocks without killing.
  if (echoLocks) {
    for (let i = 0; i < echoLocks.length; i++) {
      const lk = echoLocks[i];
      const solid = isEchoLockSolid(lk, state.echoArmed[i], state.echoActBeats[i], beat);
      if (solid) {
        if (overlap(p.x, p.y, p.w, p.h, lk.x, lk.y, lk.w, lk.h)) {
          if (p.x + p.w / 2 < lk.x + lk.w / 2) p.x = lk.x - p.w;
          else p.x = lk.x + lk.w;
          p.vx = 0;
          if (p.dashTimer > 0) p.dashTimer = 0;
        }
      } else if (!state.echoFlags[i] && p.x + p.w / 2 > lk.x + lk.w / 2) {
        state.echoFlags[i] = true;
        state.echoPassed += 1;
        emit(state, 'echoPass');
      }
    }
  }

  // --- Vertical collision.
  const wasGrounded = p.grounded;
  p.y += p.vy * sdt;
  let grounded = false;
  let groundKind: PlayerState['groundKind'] = null;
  for (const s of solids) {
    if (!isSolidActive(s, beat, p.phase, xBeatNow)) continue;
    const sy = s.y + floatOffsetAt(level, s, beat);
    if (!overlap(p.x, p.y, p.w, p.h, s.x, sy, s.w, s.h)) continue;
    if (p.vy >= 0) {
      p.y = sy - p.h;
      if (p.grav > 0) {
        grounded = true;
        groundKind = s.kind;
      }
      p.vy = 0;
    } else {
      p.y = sy + s.h;
      if (p.grav < 0) {
        grounded = true;
        groundKind = s.kind;
      }
      p.vy = 0;
    }
  }
  // v2.9 Cristaux: land on an active crystal platform and count the time spent on it.
  let stoodCrystal = -1;
  if (crystals) {
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (!isCrystalActive(c, beat)) continue;
      if (!overlap(p.x, p.y, p.w, p.h, c.x, c.y, c.w, c.h)) continue;
      if (p.vy >= 0) {
        p.y = c.y - p.h;
        if (p.grav > 0) {
          grounded = true;
          groundKind = 'cristal';
          stoodCrystal = i;
        }
        p.vy = 0;
      } else {
        p.y = c.y + c.h;
        p.vy = 0;
      }
    }
  }
  if (bounceWalls) {
    for (const s of bounceWalls) {
      if (!overlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) continue;
      if (p.vy >= 0) {
        p.y = s.y - p.h;
        if (p.grav > 0) {
          grounded = true;
          groundKind = 'slab';
        }
        p.vy = 0;
      } else {
        p.y = s.y + s.h;
        if (p.grav < 0) {
          grounded = true;
          groundKind = 'slab';
        }
        p.vy = 0;
      }
    }
  }
  if (inkWalls) {
    for (let i = 0; i < inkWalls.length; i++) {
      if (state.erasedWalls[i]) continue;
      const s = inkWalls[i];
      if (!overlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) continue;
      if (p.vy >= 0) {
        p.y = s.y - p.h;
        if (p.grav > 0) {
          grounded = true;
          groundKind = 'slab';
        }
        p.vy = 0;
      } else {
        p.y = s.y + s.h;
        p.vy = 0;
      }
    }
  }
  if (echoGates) {
    for (let i = 0; i < echoGates.length; i++) {
      if (state.openedGates[i]) continue;
      const s = echoGates[i];
      if (!overlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) continue;
      if (p.vy >= 0) {
        p.y = s.y - p.h;
        if (p.grav > 0) {
          grounded = true;
          groundKind = 'slab';
        }
        p.vy = 0;
      } else {
        p.y = s.y + s.h;
        p.vy = 0;
      }
    }
  }
  // Local gravity toward a wall: resting against the wall counts as grounded.
  if (lateralWall !== 0) {
    grounded = true;
    groundKind = 'slab';
    if (p.vy > 0) p.vy = 0;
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
    // v2.9: standing on a crystal — count beats and crossings.
    if (stoodCrystal >= 0 && lateralWall === 0) {
      state.crystalOn = stoodCrystal;
      state.crystalBeats += sdt * (level.bpm / 60);
      if (crystals && !state.crystalFlags[stoodCrystal]) {
        state.crystalFlags[stoodCrystal] = true;
        state.crystalCrossed += 1;
        emit(state, 'crystal');
      }
    }
    // Remember a stable, non-breathing position for Endless respawns.
    // A wall held by local gravity is not a stable floor: never store it.
    if (groundKind !== 'souffle' && groundKind !== 'cristal' && lateralWall === 0) {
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

  // --- Echo: record this tick, then replay the position from ECHO_TICKS ago.
  {
    const eb = state.echoBuf;
    const head = state.echoHead;
    eb[head * 3] = p.x;
    eb[head * 3 + 1] = p.y;
    eb[head * 3 + 2] = p.phase;
    state.echoHead = (head + 1) % ECHO_CAP;
    if (state.echoCount < ECHO_CAP) state.echoCount++;
    if (state.echoCount > ECHO_TICKS) {
      let pi = state.echoHead - 1 - ECHO_TICKS;
      if (pi < 0) pi += ECHO_CAP;
      state.echoX = eb[pi * 3];
      state.echoY = eb[pi * 3 + 1];
      state.echoPhase = eb[pi * 3 + 2] === 1 ? 1 : 0;
      state.echoActive = true;
    } else {
      state.echoActive = false;
    }
    const dias = level.diapasons;
    if (dias && state.echoActive) {
      const ex = state.echoX + PLAYER_W / 2;
      const ey = state.echoY + PLAYER_H / 2;
      for (let i = 0; i < dias.length; i++) {
        if (state.openedGates[i]) continue;
        const d = dias[i];
        const dx = ex - d.x;
        const dy = ey - d.y;
        const rr = d.r + 16;
        if (dx * dx + dy * dy <= rr * rr) {
          state.openedGates[i] = true;
          state.echoTriggers++;
          emit(state, 'echo');
        }
      }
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
      if (h.lanes && !h.lanes.includes(p.lane)) continue;
      if (h.pulse && !pulseDangerous(h.pulse, beat, inReverseAt(level, h.x + h.w / 2))) continue;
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

  // --- v2.8 Marées: non-lethal submersion and glide counters (in beats).
  if (level.tidals) {
    const zEnd = tidalZoneAt(level, p.x + p.w / 2);
    const underEnd = zEnd ? p.y + p.h / 2 > tideWaterY(zEnd, beat) : false;
    state.underwater = underEnd;
    const beatsDt = sdt * (level.bpm / 60);
    if (underEnd) state.tidalBeats += beatsDt;
    else if (zEnd && p.grounded && Math.abs(p.vx) > 200) state.tidalGlides += beatsDt;
  }

  // --- v2.1 Maree: water rises and falls with the music; being submerged is fatal.
  if (level.tides) {
    for (const z of level.tides) {
      if (pcx < z.x || pcx > z.x + z.w) continue;
      const wy = tideWaterY(z, beat);
      if (p.y + p.h > wy + 4) {
        kill(state, 'tide');
        return;
      }
    }
  }

  // --- Boss: rhythmic attacks, then the three seals (health steps).
  if (level.boss && state.options.mode === 'boss') {
    // v2.7 Le Miroir: mirror strikes only bite when Lumen jumped in the last 1.25 beats.
    const mirrorArmed = beat - state.lastJumpBeat <= 1.25;
    if (level.bossAttacks) {
      for (let ai = 0; ai < level.bossAttacks.length; ai++) {
        const a = level.bossAttacks[ai];
        if (a.kind === 'mirror') {
          if (mirrorArmed && !state.mirrorReflected[ai] && beat >= a.hitBeat - a.activeBeats / 2 && beat <= a.hitBeat + a.activeBeats / 2) {
            state.mirrorReflected[ai] = true;
            state.mirrorReflections += 1;
            emit(state, 'mirrorReflect');
          }
          if (!mirrorArmed) continue;
        }
        if (p.invuln <= 0 && beat >= a.hitBeat - a.activeBeats / 2 && beat <= a.hitBeat + a.activeBeats / 2) {
        if (a.lanes && !a.lanes.includes(p.lane)) continue;
        if (a.kind === 'strike' || a.kind === 'wave' || a.kind === 'bell' || a.kind === 'tendril' || a.kind === 'root' || a.kind === 'mirror' || a.kind === 'beam') {
          if (overlap(p.x + 3, p.y + 3, p.w - 6, p.h - 6, a.x + 2, a.y, a.w - 4, a.h)) {
            kill(state, 'boss');
            return;
          }
        } else {
          const cx = a.x + a.w / 2;
          const cy = a.y + a.h / 2;
          const r = a.w / 2 - 3;
          const nx = clamp(cx, p.x + 2, p.x + p.w - 2);
          const ny = clamp(cy, p.y + 2, p.y + p.h - 2);
          const dx = cx - nx;
          const dy = cy - ny;
          if (dx * dx + dy * dy <= r * r) {
            kill(state, 'boss');
            return;
          }
        }
        }
      }
    }
    const current = level.boss.phases[state.bossPhase];
    if (current && state.bossHp > 0 && p.x + p.w / 2 >= level.startX + current.coreBeat * level.beatPx) {
      state.bossHp -= 1;
      state.bossHitFlash = 0.75;
      state.bossPhase += 1;
      if (state.bossHp > 0) {
        const next = level.boss.phases[state.bossPhase];
        state.bossPhaseStart = { x: Math.round(level.startX + next.startBeat * level.beatPx), feetY: level.groundY };
        state.player.phase = 0;
        emit(state, 'bossHit');
      } else {
        state.bossDefeated = true;
        emit(state, 'bossDown');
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
  const eligible = mode === 'campaign' || mode === 'mirror';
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
