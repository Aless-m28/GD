// Shared types and tuning constants for VELUM.

export const VIEW_W = 1200;
export const VIEW_H = 680;
export const GROUND_Y = 560;
export const START_X = 110;
export const PLAYER_W = 32;
export const PLAYER_H = 42;

export const TICK = 1 / 120;
export const RUN_SPEED = 380;
/** v2.8 Marées : sous l'eau, vitesse cible et accélération réduites, élan tué par un fort frein. */
export const TIDAL_SLOW = 0.6;
export const TIDAL_ACCEL = 0.6;
export const TIDAL_DRAG = 2800;
/** v2.8 Marées : hors de l'eau dans une zone de marée, la friction au sol devient glissante. */
export const TIDAL_GLIDE = 0.22;
export const RUN_ACCEL = 3400;
export const AIR_ACCEL = 2500;
export const FRICTION = 4200;
export const AIR_FRICTION = 900;
export const GRAVITY = 2350;
export const MAX_FALL = 980;
export const JUMP_V = 790;
export const DOUBLE_V = 720;
export const JUMP_CUT = 265;
export const JUMP_HOLD = 0.6;
export const COYOTE_TIME = 0.09;
export const JUMP_BUFFER = 0.11;
export const DASH_SPEED = 900;
export const DASH_TIME = 0.16;
export const DASH_COOLDOWN = 0.26;
export const DASH_CARRY = 565;
export const BLOOM_POWER = 930;
export const CHRONO_DRAIN = 34;
export const CHRONO_REGEN = 5.5;
export const CHRONO_SCALE = 0.45;
export const UPDRIFT_CAP = 430;
/** Delay between Lumen and its echo (seconds of real time). */
export const ECHO_DELAY = 1.05;
/** v2.5 Mode Écho: the best-run ghost replays this many seconds behind Lumen. */
export const ECHO_DELAY_MODE = 1.5;
/** Delay in simulation ticks at TICK = 1/120 s. */
export const ECHO_TICKS = 126;
/** Recording window of the echo ring buffer. */
export const ECHO_CAP = 144;
/** How long a jump can be rewritten with Rature (seconds of game time). */
export const REWRITE_WINDOW = 2.4;
/** v2.1 Rebond: vitesse minimale vers le mur pour rebondir, et vitesses de départ. */
export const BOUNCE_MIN_SPEED = 220;
export const BOUNCE_VX = 640;
export const BOUNCE_VY = 980;

export type Difficulty = 'Easy' | 'Normal' | 'Hard' | 'Expert' | 'Master';
export const DIFFICULTIES: Difficulty[] = ['Easy', 'Normal', 'Hard', 'Expert', 'Master'];
export const DIFF_MULT: Record<Difficulty, number> = {
  Easy: 1,
  Normal: 1.25,
  Hard: 1.5,
  Expert: 1.8,
  Master: 2.2,
};
export const DIFF_COLOR: Record<Difficulty, string> = {
  Easy: '#8fe3c0',
  Normal: '#8cc8ff',
  Hard: '#ffc56e',
  Expert: '#ff8f7a',
  Master: '#e6a2ff',
};

export type Phase = 0 | 1;
export type Mechanic = 'jump' | 'double' | 'dash' | 'phase' | 'gravity' | 'temp' | 'updraft' | 'bloom' | 'chrono' | 'rewrite' | 'echo' | 'lanes' | 'tide' | 'bounce' | 'reverse' | 'localgrav' | 'glass' | 'needle' | 'echolock' | 'tidal' | 'crystal';
export const MECHANIC_LABEL: Record<Mechanic, string> = {
  jump: 'Saut',
  double: 'Double saut',
  dash: 'Élan',
  phase: 'Voile',
  gravity: 'Marée haute',
  temp: 'Souffles',
  updraft: 'Courants',
  bloom: 'Fleur de rappel',
  chrono: 'Chronostase',
  lanes: 'Couloirs 3D',
  tide: 'Marée',
  bounce: 'Rebond',
  reverse: 'Temps inversé',
  rewrite: 'Rature',
  echo: 'Écho',
  localgrav: 'Gravité locale',
  glass: 'Verre',
  needle: 'Aiguilles',
  echolock: 'Échos',
  tidal: 'Marées',
  crystal: 'Cristaux',
};

export type GameMode = 'campaign' | 'practice' | 'timeattack' | 'endless' | 'challenge' | 'daily' | 'mirror' | 'boss' | 'editor' | 'marathon' | 'duo' | 'epreuve' | 'relais' | 'echo' | 'defi' | 'sprint' | 'course';

export interface TempSpec {
  period: number;
  active: number;
  offset: number;
  /**
   * Generated courses sync Souffles to the runner's position instead of the
   * music clock, so dash momentum can never desynchronise an Endless run.
   * Value = beat at which the bridge starts.
   */
  xSyncBeat?: number;
}

export interface Solid {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'ground' | 'slab' | 'souffle';
  phase?: Phase;
  temp?: TempSpec;
  /** v2.1: floating platform whose height follows the music (amplitude in px, vertical). */
  float?: { amp: number; periodBeats: number; offsetBeats: number };
}

/** v2.1: a musical tide zone. Water surface oscillates between highY (high tide) and lowY (low tide). */
export interface TideZone {
  x: number;
  w: number;
  /** Water surface y (px) at low tide (largest y = lowest water). */
  lowY: number;
  /** Water surface y (px) at high tide (smallest y = highest water). */
  highY: number;
  periodBeats: number;
  offsetBeats: number;
}

/**
 * v2.8: a non-lethal musical tide zone (World XIV). The water surface rises to
 * highY and falls back to lowY with the beat. Under water Lumen slows down and
 * loses momentum; out of water inside the zone the ground is slippery.
 */
export interface TidalZone {
  x: number;
  w: number;
  /** Water surface y (px) at low tide (largest y = lowest water). */
  lowY: number;
  /** Water surface y (px) at high tide (smallest y = highest water). */
  highY: number;
  periodBeats: number;
  offsetBeats: number;
}

/** v2.1: a rebound wall. Charging into it with enough speed throws Lumen back, higher and faster. */
export interface BounceWall {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** v2.2: a zone where time runs backwards. Decor scrolls back, floating platforms move in reverse and pulsed spikes relight in reverse order. */
export interface ReverseZone {
  x: number;
  w: number;
}

/**
 * v2.4: local gravity field (World X). Entering the field pulls Lumen toward a
 * ceiling ('up') or a side wall ('left' / 'right') for a few seconds, then
 * normal gravity returns. Each field triggers once per attempt.
 */
export interface LocalGravityZone {
  x: number;
  y: number;
  w: number;
  h: number;
  dir: 'up' | 'left' | 'right';
  /** How long the pull lasts, in seconds of game time. */
  duration: number;
}

/** v2.2: a speed pad ("cruche de vitesse"): touching it boosts forward speed for a short time. */
export interface BoostPad {
  x: number;
  y: number;
  w: number;
  h: number;
  mult: number;
}

/** v2.2: a teleporter pad; touching it moves Lumen to (toX, toY). */
export interface Teleporter {
  x: number;
  y: number;
  w: number;
  h: number;
  toX: number;
  toY: number;
}

/** v2.2: a hazard that turns on and off with the beat (reverse-clock pulsed spikes in world IX). */
export interface HazardPulse {
  periodBeats: number;
  activeBeats: number;
  offsetBeats: number;
}

export interface Hazard {
  id: number;
  kind: 'thorn' | 'orb';
  x: number;
  y: number;
  w: number;
  h: number;
  dir?: 'up' | 'down' | 'left' | 'right';
  phase?: Phase;
  /** Orb-only: bobbing movement around the base centre. */
  bob?: { axis: 'x' | 'y'; amp: number; periodBeats: number; offsetBeats: number };
  /** v2.0 lane depth: lanes this hazard occupies (0 = left, 1 = centre, 2 = right). Absent = all lanes. */
  lanes?: number[];
  /** v2.2: rhythmic on/off hazard (pulses, reversed inside a reverse zone). */
  pulse?: HazardPulse;
}

export interface GravityZone {
  x: number;
  y: number;
  w: number;
  h: number;
  dir: -1;
}

export interface Updraft {
  x: number;
  y: number;
  w: number;
  h: number;
  strength: number;
}

export interface Bloom {
  x: number;
  y: number;
  r: number;
  power: number;
}

export interface Shard {
  x: number;
  y: number;
  index: number;
}

export interface BotCue {
  x: number;
  type: 'jump' | 'double' | 'dash' | 'phase' | 'rewrite' | 'lane' | 'bounce';
  value?: number;
  /** v2.1: for a 'jump' cue, only fire when grounded at least this high above the ground (ledge jump). */
  minHeight?: number;
}

export interface Hint {
  beat: number;
  text: string;
  keys?: string;
}

/** A sealed wall of ink that only Rature can erase. */
export interface InkWall {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A tuning-fork the echo must touch to open its gate. */
export interface EchoDiapason {
  x: number;
  y: number;
  r: number;
}

/** A curtain of echo, solid until the echo rings its diapason. */
export interface EchoGate {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** v2.5: a pane of glass that shatters when struck on the beat. */
export interface GlassWall {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Beat on which the pane can be shattered. */
  beat: number;
}

/**
 * v2.6: a rotating clock needle. It opens the passage on the beat (around
 * `beat`, then every `periodBeats`) and closes it between beats. When closed it
 * is a solid barrier: it blocks, never kills.
 */
export interface NeedleGate {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Beat at which the needle is open (passage free). */
  beat: number;
  /** Beats per half-turn: the needle is open again every `periodBeats`. */
  periodBeats: number;
  /** Half-width of the open window around each opening beat, in beats. */
  openBeats: number;
}

/**
 * v2.7: an echo lock. The player triggers the echo by running over its pad
 * (at `beat - delayBeats`); the echo copy then replays the jump `delayBeats`
 * later and opens ('open') or closes ('close') the passage at `x` for
 * `holdBeats`. A closed passage is a solid barrier: it blocks, never kills.
 */
export interface EchoLock {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Beat at which the echo acts. */
  beat: number;
  /** Delay between the trigger pad and the echo acting, in beats (1 to 2). */
  delayBeats: number;
  /** Beats the passage stays open (or closed) once the echo has acted. */
  holdBeats: number;
  /** 'open': solid until the echo opens it. 'close': free until the echo closes it. */
  mode: 'open' | 'close';
  /** World x of the trigger pad: running over it grounded releases the echo. */
  padX: number;
  /** World x of the trigger pad's centre (for tests and rendering). */
  padW: number;
}

/**
 * v2.9: a crystal platform. It is solid only during the active window of its
 * cycle (phase = (beat + offsetBeats) mod periodBeats < activeBeats). On the
 * beat it wakes intact, then shatters when its window ends and returns on the
 * next cycle. Outside its window Lumen falls through it.
 */
export interface Crystal {
  x: number;
  y: number;
  w: number;
  h: number;
  periodBeats: number;
  activeBeats: number;
  offsetBeats: number;
}

/** v2.9: a rhythm marker placed in the Atelier libre — a luminous beat post. */
export interface RhythmMarker {
  x: number;
  y: number;
  beat: number;
}

export interface BossAttack {
  id: number;
  kind: 'strike' | 'note' | 'wave' | 'bell' | 'tendril' | 'root' | 'mirror' | 'beam';
  x: number;
  y: number;
  w: number;
  h: number;
  /** Beat at which the telegraph starts (one full measure before the hit). */
  tellBeat: number;
  /** Beat at which the attack strikes. */
  hitBeat: number;
  /** Duration of the active window, in beats. */
  activeBeats: number;
  /** v2.1: lanes this attack occupies (absent = all lanes). */
  lanes?: number[];
}

export interface BossPhase {
  /** Beat where the phase (and its respawn anchor) begins. */
  startBeat: number;
  /** Beat where the player breaks one of the boss's three seals. */
  coreBeat: number;
  label: string;
}

export interface BossSpec {
  id: string;
  order: number;
  name: string;
  epithet: string;
  /** Primary, secondary and glow colours used by the renderer and HUD. */
  palette: [string, string, string];
  phases: BossPhase[];
}

export type EndlessModifier = 'none' | 'noChrono' | 'noLeft' | 'noHud' | 'fragmentsRequired' | 'noCheckpoint';

export interface Level {
  id: string;
  index: number;
  world: number;
  name: string;
  subtitle: string;
  difficulty: Difficulty;
  bpm: number;
  lengthBeats: number;
  parTime: number;
  startX: number;
  finishX: number;
  groundY: number;
  beatPx: number;
  trackId: string;
  mechanics: Mechanic[];
  hints: Hint[];
  solids: Solid[];
  hazards: Hazard[];
  gravityZones: GravityZone[];
  updrafts: Updraft[];
  blooms: Bloom[];
  shards: Shard[];
  checkpoint: { x: number; feetY: number } | null;
  cues: BotCue[];
  generated?: { kind: 'endless' | 'daily' | 'epreuve'; seed: number };
  /** World VI mechanics (absent on older levels so their shape stays stable). */
  inkWalls?: InkWall[];
  diapasons?: EchoDiapason[];
  echoGates?: EchoGate[];
  /** Musical boss data (boss levels only). */
  boss?: BossSpec;
  bossAttacks?: BossAttack[];
  /** True for a Mode Miroir run: the level data and decor are reflected. */
  mirrored?: boolean;
  /** v2.0: 3 = three lanes (left / centre / right). Absent = the classic single lane. */
  lanes?: number;
  /** v2.1: musical tide zones (World VIII). */
  tides?: TideZone[];
  /** v2.1: rebound walls (World VIII). */
  bounceWalls?: BounceWall[];
  /** v2.1: levels that use tide/bounce do not enter Mode Miroir. */
  noMirror?: boolean;
  /** v2.2: reverse-time zones (World IX). */
  reverseZones?: ReverseZone[];
  /** v2.2: speed pads and teleporters (Atelier levels and World IX extras). */
  boosts?: BoostPad[];
  teleporters?: Teleporter[];
  /** v2.4: local gravity fields (World X). */
  localGravityZones?: LocalGravityZone[];
  /** v2.5: panes of glass (World XI). */
  glassWalls?: GlassWall[];
  /** v2.6: rotating needles (World XII). */
  needles?: NeedleGate[];
  /** v2.7: echo locks (World XIII). */
  echoLocks?: EchoLock[];
  /** v2.8: non-lethal tide zones (World XIV). */
  tidals?: TidalZone[];
  /** v2.9: rhythmic crystal platforms (World XV). */
  crystals?: Crystal[];
  /** v2.9: rhythm markers (Atelier libre). */
  rhythmMarkers?: RhythmMarker[];
}

export interface InputFrame {
  left: boolean;
  right: boolean;
  jumpDown: boolean;
  jumpPressed: boolean;
  dashPressed: boolean;
  phasePressed: boolean;
  rewritePressed: boolean;
  slowHeld: boolean;
  laneUpPressed: boolean;
  laneDownPressed: boolean;
}

export const EMPTY_INPUT: InputFrame = {
  left: false,
  right: false,
  jumpDown: false,
  jumpPressed: false,
  dashPressed: false,
  phasePressed: false,
  rewritePressed: false,
  slowHeld: false,
  laneUpPressed: false,
  laneDownPressed: false,
};

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  grav: 1 | -1;
  grounded: boolean;
  groundKind: 'ground' | 'slab' | 'souffle' | 'cristal' | null;
  coyote: number;
  jumpBuffer: number;
  doubleAvail: boolean;
  dashAvail: boolean;
  /** True only while rising from a jump or double jump (allows the short-hop cut). */
  jumpCut: boolean;
  dashTimer: number;
  dashDir: number;
  dashCooldown: number;
  facing: 1 | -1;
  phase: Phase;
  chrono: number;
  chronoActive: boolean;
  chronoUsed: number;
  bloomCooldown: number;
  invuln: number;
  airTime: number;
  anim: number;
  squash: number;
  /** v2.0 lane index: 0 = left, 1 = centre, 2 = right (always 1 on single-lane levels). */
  lane: number;
  laneCooldown: number;
  /** Pending lane step (-1, 0, +1): a press made during the cooldown is buffered, never lost. */
  laneBuffer: number;
}

export interface RunOptions {
  mode: GameMode;
  practice?: boolean;
  modifiers?: EndlessModifier[];
  timeLimit?: number;
  lives?: number;
  invincible?: boolean;
  startPhase?: Phase;
}

export interface RunState {
  level: Level;
  options: RunOptions;
  player: PlayerState;
  time: number; // world time (slowed by chrono / practice slow)
  realTime: number; // wall time of the attempt, includes respawns
  attemptTime: number;
  beat: number;
  finished: boolean;
  dead: boolean;
  deathCause: string | null;
  deathTimer: number;
  deaths: number;
  lives: number;
  progress: number;
  bestProgress: number;
  shards: [boolean, boolean, boolean];
  shardCount: number;
  checkpointReached: boolean;
  checkpoint: { x: number; feetY: number } | null;
  practiceCheckpoint: { x: number; feetY: number; phase: Phase } | null;
  finishedAtX: number;
  jumps: number;
  dashes: number;
  actions: number;
  onBeat: number;
  combo: number;
  maxCombo: number;
  lastSafe: { x: number; feetY: number; phase: Phase };
  safeTimer: number;
  missingShardNotice: number;
  score: number;
  blocks: number;
  chronoSeconds: number;
  lastEvent: string | null;
  events: string[];
  phaseChanges: number;
  laneChanges: number;
  bounces: number;
  timeScale: number;
  practiceSlow: boolean;
  finishedWithoutDeath: boolean;
  paused: boolean;
  // ── Rature
  /** Take-off snapshot of the last ground jump, if it can still be rewritten. */
  lastJump: { x: number; feetY: number; time: number; phase: Phase } | null;
  rewrites: number;
  erasedWalls: boolean[];
  inkErased: number;
  // ── Écho (preallocated ring buffer: no allocation inside the step loop)
  echoBuf: Float32Array;
  echoHead: number;
  echoCount: number;
  echoX: number;
  echoY: number;
  echoPhase: Phase;
  echoActive: boolean;
  openedGates: boolean[];
  echoTriggers: number;
  // ── Boss
  bossHp: number;
  bossPhase: number;
  bossPhaseStart: { x: number; feetY: number };
  bossHitFlash: number;
  bossDefeated: boolean;
  /** v2.1: rebounds performed this run. */
  rebounds: number;
  /** v2.1 ghost recording: flat samples [t(centiseconds), x, y, lane] every 0.1 s. */
  ghostRec: number[];
  ghostNext: number;
  /** v2.2: remaining speed-pad boost (seconds) and its multiplier. */
  speedBoost: number;
  boostMult: number;
  teleportCooldown: number;
  /** v2.2: beats spent inside reverse-time zones. */
  reverseBeats: number;
  /** v2.4: active local gravity direction, remaining seconds, one-shot flags and trigger counter. */
  localGravityDir: 'up' | 'left' | 'right' | null;
  localGravityTimer: number;
  localGravityUsed: boolean[];
  localGravityTriggers: number;
  /** x of the membrane (left fields) or solid wall face (right fields) that stops the sideways fall. */
  localGravityWallX: number;
  /** v2.4: last local gravity direction seen, for HUD and tests. */
  lastLocalGravity: 'up' | 'left' | 'right' | null;
  /** v2.5: glass panes smashed / attempts lost on a pane. */
  brokenGlass: boolean[];
  glassBroken: number;
  glassMisses: number;
  /** v2.6: rotating needles passed (once per needle) and per-needle flags. */
  needlePassed: number;
  needlePassFlags: boolean[];
  /** v2.7: echo locks — released echoes, action beats, passed flags and counters. */
  echoArmed: boolean[];
  echoFlags: boolean[];
  echoTriggerBeats: number[];
  echoActBeats: number[];
  echoPassed: number;
  echoClones: number;
  /** v2.7: beat of the last jump (ground or double), for the Mirror's reflections. */
  lastJumpBeat: number;
  mirrorReflections: number;
  mirrorReflected: boolean[];
  /** v2.8: Marées — sous l'eau (ralenti + perte d'élan) et compteurs de marée. */
  underwater: boolean;
  tidalBeats: number;
  tidalGlides: number;
  /** v2.9: Cristaux — plateformes franchies, temps passés dessus, cristaux brisés sous Lumen. */
  crystalCrossed: number;
  crystalBeats: number;
  crystalFell: number;
  crystalFlags: boolean[];
  crystalOn: number;
}

export interface RunResult {
  levelId: string;
  mode: GameMode;
  finished: boolean;
  time: number;
  realTime: number;
  accuracy: number;
  score: number;
  shards: [boolean, boolean, boolean];
  shardCount: number;
  deaths: number;
  maxCombo: number;
  stars: number;
  perfect: boolean;
  rank: string;
  jumps: number;
  distance: number;
  tier: number;
  cuesFired?: number;
}
