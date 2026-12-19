// Shared types and tuning constants for VELUM.

export const VIEW_W = 1200;
export const VIEW_H = 680;
export const GROUND_Y = 560;
export const START_X = 110;
export const PLAYER_W = 32;
export const PLAYER_H = 42;

export const TICK = 1 / 120;
export const RUN_SPEED = 380;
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
export type Mechanic = 'jump' | 'double' | 'dash' | 'phase' | 'gravity' | 'temp' | 'updraft' | 'bloom' | 'chrono';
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
};

export type GameMode = 'campaign' | 'practice' | 'timeattack' | 'endless' | 'challenge' | 'daily';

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
  type: 'jump' | 'double' | 'dash' | 'phase';
  value?: number;
}

export interface Hint {
  beat: number;
  text: string;
  keys?: string;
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
  generated?: { kind: 'endless' | 'daily'; seed: number };
}

export interface InputFrame {
  left: boolean;
  right: boolean;
  jumpDown: boolean;
  jumpPressed: boolean;
  dashPressed: boolean;
  phasePressed: boolean;
  slowHeld: boolean;
}

export const EMPTY_INPUT: InputFrame = {
  left: false,
  right: false,
  jumpDown: false,
  jumpPressed: false,
  dashPressed: false,
  phasePressed: false,
  slowHeld: false,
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
  groundKind: 'ground' | 'slab' | 'souffle' | null;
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
  bounces: number;
  timeScale: number;
  practiceSlow: boolean;
  finishedWithoutDeath: boolean;
  paused: boolean;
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
