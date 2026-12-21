// Level authoring toolkit. Campaign levels call these motif helpers by hand;
// the same helpers emit geometry and the autopilot cues used by the bot tests.

import {
  BLOOM_POWER,
  BossAttack,
  BossSpec,
  BotCue,
  Difficulty,
  ECHO_DELAY,
  EchoDiapason,
  EchoGate,
  GROUND_Y,
  InkWall,
  Hazard,
  Hint,
  Level,
  Mechanic,
  Phase,
  RUN_SPEED,
  Shard,
  Solid,
  START_X,
  TempSpec,
  Bloom,
  GravityZone,
  Updraft,
  TideZone,
  BounceWall,
  ReverseZone,
  BoostPad,
  Teleporter,
  HazardPulse,
  LocalGravityZone,
  GlassWall,
  NeedleGate,
  EchoLock,
  TidalZone,
  Crystal,
  RhythmMarker,
} from './types';

export interface LevelMeta {
  id: string;
  index: number;
  world: number;
  name: string;
  subtitle: string;
  difficulty: Difficulty;
  bpm: number;
  lengthBeats: number;
  trackId: string;
  mechanics: Mechanic[];
  generated?: { kind: 'endless' | 'daily' | 'epreuve'; seed: number };
  /** v2.0: 3 = three lanes (left / centre / right). */
  lanes?: number;
  /** v2.1: level excluded from Mode Miroir (tide / rebound levels). */
  noMirror?: boolean;
}

export type GapMode = 'single' | 'double' | 'dash' | 'doubleDash';

export interface HopItem {
  /** Platform length in beats. */
  len: number;
  /** Gap before this platform, in beats. */
  gap?: number;
  /** Platform height above the main floor. */
  h?: number;
  /** How a gap before this platform is crossed. */
  mode?: GapMode;
}

interface BeatRange {
  a: number;
  b: number;
}

const FLOOR_THICKNESS = 300;
const SLAB_THICKNESS = 26;
/** Player height (px), used to land a teleporter arrival on its pad. */
const PLAYER_H_FOR_TELEPORT = 42;

export class LevelBuilder {
  readonly meta: LevelMeta;
  readonly bpx: number;
  finishBeat: number;
  finishX: number;
  private pits: BeatRange[] = [];
  private solids: Solid[] = [];
  private hazards: Hazard[] = [];
  private gravityZones: GravityZone[] = [];
  private updrafts: Updraft[] = [];
  private blooms: Bloom[] = [];
  private shards: Shard[] = [];
  private inkWalls: InkWall[] = [];
  private diapasons: EchoDiapason[] = [];
  private echoGates: EchoGate[] = [];
  private bossAttacks: BossAttack[] = [];
  private bossSpec: BossSpec | null = null;
  private tides: TideZone[] = [];
  private bounceWalls: BounceWall[] = [];
  private reverseZones: ReverseZone[] = [];
  private boosts: BoostPad[] = [];
  private teleporters: Teleporter[] = [];
  private localGravityZones: LocalGravityZone[] = [];
  private glassWalls: GlassWall[] = [];
  private needles: NeedleGate[] = [];
  private echoLocks: EchoLock[] = [];
  private tidals: TidalZone[] = [];
  private crystals: Crystal[] = [];
  private rhythmMarkers: RhythmMarker[] = [];
  private cues: BotCue[] = [];
  private hints: Hint[] = [];
  private checkpointSpec: { x: number; feetY: number } | null = null;
  private nextId = 1;

  constructor(meta: LevelMeta) {
    this.meta = meta;
    this.bpx = (RUN_SPEED * 60) / meta.bpm;
    this.finishBeat = meta.lengthBeats;
    this.finishX = Math.round(START_X + meta.lengthBeats * this.bpx);
  }

  /** Absolute world x for a beat. */
  X(beat: number): number {
    return START_X + beat * this.bpx;
  }

  /** Set the final length after laying out a generated course. */
  setLength(beats: number): void {
    this.meta.lengthBeats = beats;
    this.finishBeat = beats;
    this.finishX = Math.round(START_X + beats * this.bpx);
  }

  get endX(): number {
    return this.finishX;
  }

  // ---------------------------------------------------------------- primitives

  private addSolid(s: Omit<Solid, 'id'>): Solid {
    const solid = { ...s, id: this.nextId++ };
    this.solids.push(solid);
    return solid;
  }

  private addHazard(h: Omit<Hazard, 'id'>): Hazard {
    const hazard = { ...h, id: this.nextId++ };
    this.hazards.push(hazard);
    return hazard;
  }

  private addShardAt(x: number, y: number): void {
    if (this.shards.length >= 3) return;
    this.shards.push({ x: Math.round(x), y: Math.round(y), index: this.shards.length });
  }

  /** Place a shard at an absolute beat and height above the main floor. */
  shardAt(beat: number, height: number, dx = 0): this {
    this.addShardAt(this.X(beat) + dx, GROUND_Y - height);
    return this;
  }

  cue(beat: number, type: BotCue['type'], dx = 0, value?: number): this {
    this.cues.push({ x: this.X(beat) + dx, type, value });
    return this;
  }

  hint(beat: number, text: string, keys?: string): this {
    this.hints.push({ beat, text, keys });
    return this;
  }

  checkpoint(beat: number): this {
    this.checkpointSpec = { x: Math.round(this.X(beat)), feetY: GROUND_Y };
    return this;
  }

  // ---------------------------------------------------------------- terrain

  /** Remove the main floor over a range of beats. */
  pit(beat: number, beats: number): this {
    this.pits.push({ a: beat, b: beat + beats });
    return this;
  }

  /** A solid slab whose top is `height` px above the main floor. */
  slab(beat: number, beats: number, height = 0, opts: { phase?: Phase; kind?: 'slab' | 'souffle'; temp?: TempSpec } = {}): Solid {
    return this.addSolid({
      x: Math.round(this.X(beat)),
      y: GROUND_Y - height,
      w: Math.round(beats * this.bpx),
      h: SLAB_THICKNESS,
      kind: opts.kind ?? 'slab',
      phase: opts.phase,
      temp: opts.temp,
    });
  }

  // ---------------------------------------------------------------- hazards

  thorn(
    beat: number,
    opts: {
      dx?: number;
      surfaceY?: number;
      dir?: 'up' | 'down';
      phase?: Phase;
      w?: number;
      h?: number;
      jump?: boolean;
      lead?: number;
    } = {},
  ): this {
    const w = opts.w ?? 42;
    const h = opts.h ?? 32;
    const dir = opts.dir ?? 'up';
    const xC = this.X(beat) + (opts.dx ?? 0);
    const surfaceY = opts.surfaceY ?? GROUND_Y;
    const y = dir === 'up' ? surfaceY - h : surfaceY;
    this.addHazard({ kind: 'thorn', x: Math.round(xC - w / 2), y, w, h, dir, phase: opts.phase });
    if (opts.jump !== false) {
      this.cues.push({ x: xC - w / 2 - (opts.lead ?? 88), type: 'jump' });
    }
    return this;
  }

  /** A row of floor thorns starting at `beat`. */
  thorns(
    beat: number,
    count: number,
    spacingBeats: number,
    opts: { phase?: Phase; startOffset?: number; jump?: boolean; lead?: number } = {},
  ): this {
    for (let i = 0; i < count; i++) {
      this.thorn(beat + i * spacingBeats + (opts.startOffset ?? 0), {
        phase: opts.phase,
        jump: opts.jump,
        lead: opts.lead,
      });
    }
    return this;
  }

  /** A row of thorns hanging from a ceiling whose underside is at GROUND_Y - ceilH. */
  ceilingThorns(wellBeat: number, ceilH: number, offsets: number[], opts: { phase?: Phase } = {}): this {
    for (const off of offsets) {
      this.thorn(wellBeat + off, {
        dir: 'down',
        surfaceY: GROUND_Y - ceilH,
        phase: opts.phase,
      });
    }
    return this;
  }

  /** A bobbing bell orb. The autopilot passes underneath when it is placed high enough. */
  orb(
    beat: number,
    height: number,
    opts: { dx?: number; phase?: Phase; phaseOffset?: number; amp?: number; period?: number; radius?: number } = {},
  ): this {
    const r = opts.radius ?? 17;
    const xC = this.X(beat) + (opts.dx ?? 0);
    const yC = GROUND_Y - height;
    this.addHazard({
      kind: 'orb',
      x: Math.round(xC - r),
      y: Math.round(yC - r),
      w: r * 2,
      h: r * 2,
      phase: opts.phase,
      bob: {
        axis: 'y',
        amp: opts.amp ?? 11,
        periodBeats: opts.period ?? 2,
        offsetBeats: opts.phaseOffset ?? 0,
      },
    });
    return this;
  }

  // ---------------------------------------------------------------- melodic motifs

  /** A clean pit crossed with one jump, a double jump, a dash, or a double jump + dash. */
  gap(beat: number, beats: number, mode: GapMode = 'single', opts: { shards?: number; lead?: number } = {}): this {
    const x0 = this.X(beat);
    const w = beats * this.bpx;
    this.pit(beat, beats);
    const lead = opts.lead ?? 24;
    this.cues.push({ x: x0 - lead, type: 'jump' });
    if (mode === 'double') {
      this.cues.push({ x: x0 + w * 0.34, type: 'double' });
    } else if (mode === 'dash') {
      this.cues.push({ x: x0 + Math.min(40, w * 0.2), type: 'dash' });
    } else if (mode === 'doubleDash') {
      this.cues.push({ x: x0 + w * 0.24, type: 'double' });
      this.cues.push({ x: x0 + w * 0.55, type: 'dash' });
    }
    const want = opts.shards ?? 0;
    const spots: Record<GapMode, { fx: number; h: number }[]> = {
      single: [{ fx: 0.45, h: 112 }],
      double: [
        { fx: 0.29, h: 122 },
        { fx: 0.5, h: 124 },
      ],
      dash: [{ fx: 0.52, h: 96 }],
      doubleDash: [
        { fx: 0.24, h: 126 },
        { fx: 0.6, h: 140 },
      ],
    };
    for (let i = 0; i < Math.min(want, spots[mode].length); i++) {
      const s = spots[mode][i];
      this.addShardAt(x0 + w * s.fx, GROUND_Y - s.h);
    }
    return this;
  }

  /**
   * A run of raised slabs over a pit. Each slab starts at the current beat,
   * optionally after a gap that is crossed before landing on it.
   */
  hops(beat: number, items: HopItem[]): number {
    let cb = beat;
    let prevH = 0;
    const startBeat = beat;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const h = it.h ?? 0;
      const gapBeats = it.gap ?? 0;
      const mode = it.mode ?? 'single';
      if (i === 0) {
        if (h > 0) this.cues.push({ x: this.X(cb) - 64, type: 'jump' });
      } else if (gapBeats > 0) {
        const xg = this.X(cb);
        const wg = gapBeats * this.bpx;
        const lead = 24 + Math.max(0, h - prevH) * 0.7;
        this.cues.push({ x: xg - lead, type: 'jump', });
        if (mode === 'double') this.cues.push({ x: xg + wg * 0.34, type: 'double' });
        if (mode === 'dash') this.cues.push({ x: xg + Math.min(38, wg * 0.2), type: 'dash' });
        if (mode === 'doubleDash') {
          this.cues.push({ x: xg + wg * 0.24, type: 'double' });
          this.cues.push({ x: xg + wg * 0.55, type: 'dash' });
        }
      } else if (h > prevH) {
        // Adjacent step up: small hop right before the wall.
        this.cues.push({ x: this.X(cb) - 58, type: 'jump' });
      }
      cb += gapBeats;
      this.addSolid({
        x: Math.round(this.X(cb)),
        y: GROUND_Y - h,
        w: Math.round(it.len * this.bpx),
        h: SLAB_THICKNESS,
        kind: 'slab',
      });
      cb += it.len;
      prevH = h;
    }
    this.pits.push({ a: startBeat, b: cb });
    return cb;
  }

  /**
   * A pit covered by a breathing (temporary) bridge. Unless an explicit offset
   * is given, the bridge wakes just before the runner's nominal arrival.
   */
  tempGap(
    beat: number,
    beats: number,
    opts: { period?: number; active?: number; offset?: number; shards?: number; xSync?: boolean } = {},
  ): this {
    const x0 = this.X(beat);
    const w = beats * this.bpx;
    const period = opts.period ?? 6;
    const active = Math.min(opts.active ?? 4.2, period - 0.4);
    let temp: TempSpec;
    if (opts.xSync) {
      // Generated courses: the bridge wakes as Lumen approaches and stays
      // solid until the far edge is reached, whatever the dash momentum.
      temp = { period, active: beats + 1.25, offset: 0, xSyncBeat: beat };
    } else {
      let offset = opts.offset;
      if (offset === undefined) {
        const arriveBeat = ((x0 - 24 - START_X) / RUN_SPEED) * (this.meta.bpm / 60);
        // Wake the bridge a quarter beat after the nominal arrival, then keep it
        // solid through the crossing window.
        offset = ((-(arriveBeat + 0.25 - Math.min(0.25, 0.15 * active))) % period + period) % period;
      }
      temp = { period, active, offset };
    }
    this.pit(beat, beats);
    this.addSolid({
      x: Math.round(x0),
      y: GROUND_Y,
      w: Math.round(w),
      h: SLAB_THICKNESS,
      kind: 'souffle',
      temp,
    });
    this.cues.push({ x: x0 - 24, type: 'jump' });
    for (let i = 0; i < (opts.shards ?? 0); i++) {
      // The runner lands about 234 px after the take-off cue; put the shard on
      // the bridge, just after that landing point, so it is always reachable.
      const sx = Math.min(x0 + w - 22, Math.max(x0 + w * 0.68, x0 + 252));
      this.addShardAt(sx, GROUND_Y - 34);
    }
    return this;
  }

  /** A chasm kept aloft by an updraft. */
  updraftGap(beat: number, beats: number, opts: { shards?: number; strength?: number } = {}): this {
    const x0 = this.X(beat);
    const w = beats * this.bpx;
    this.pit(beat, beats);
    this.updrafts.push({
      x: Math.round(x0 - 14),
      y: GROUND_Y - 300,
      w: Math.round(w + 28),
      h: 420,
      strength: opts.strength ?? 2950,
    });
    this.cues.push({ x: x0 - 24, type: 'jump' });
    for (let i = 0; i < (opts.shards ?? 0); i++) {
      this.addShardAt(x0 + w * 0.5, GROUND_Y - (280 + i * 34));
    }
    return this;
  }

  /** A gravity tide: inside the band, gravity points upward and the ceiling is the floor. */
  well(beat: number, beats: number, opts: { ceilH?: number; thorns?: number[]; phase?: Phase } = {}): this {
    const ceilH = opts.ceilH ?? 150;
    const x0 = this.X(beat);
    const w = beats * this.bpx;
    this.gravityZones.push({
      x: Math.round(x0),
      y: Math.round(GROUND_Y - ceilH - 500),
      w: Math.round(w),
      h: ceilH + 720,
      dir: -1,
    });
    this.addSolid({
      x: Math.round(x0 - 18),
      y: Math.round(GROUND_Y - ceilH - 28),
      w: Math.round(w + 36),
      h: 28,
      kind: 'slab',
    });
    if (opts.thorns) this.ceilingThorns(beat, ceilH, opts.thorns, { phase: opts.phase });
    return this;
  }

  /** A recall flower: touching it launches Lumen upward and restores air abilities. */
  bloom(beat: number, opts: { dx?: number; power?: number } = {}): this {
    const xC = this.X(beat) + (opts.dx ?? 0);
    this.blooms.push({ x: Math.round(xC), y: GROUND_Y - 15, r: 18, power: opts.power ?? BLOOM_POWER });
    return this;
  }

  /**
   * Automatic bounce over a bed of thorns. No jump cue is emitted: the flower
   * does the work while the runner keeps moving right.
   */
  bloomBed(beat: number, count = 2, spacingBeats = 0.48): this {
    this.bloom(beat);
    for (let i = 0; i < count; i++) {
      this.thorn(beat + 0.58 + i * spacingBeats, { jump: false });
    }
    return this;
  }

  // ---------------------------------------------------------------- world VI

  /** Set the musical boss of this level (boss levels only). */
  setBoss(spec: BossSpec): this {
    this.bossSpec = spec;
    return this;
  }

  /**
   * Rature: a sealed wall of ink. The autopilot jumps before it, presses Rature
   * in the air, returns to the take-off point and walks through the erased wall.
   */
  rewriteWall(beat: number, opts: { dx?: number; w?: number; h?: number; lead?: number } = {}): this {
    const w = opts.w ?? 34;
    const h = opts.h ?? 190;
    const x = Math.round(this.X(beat) + (opts.dx ?? 0) - w / 2);
    this.inkWalls.push({ x, y: GROUND_Y - h, w, h });
    const lead = opts.lead ?? 128;
    this.cues.push({ x: x - lead, type: 'jump' });
    this.cues.push({ x: x - lead + 54, type: 'rewrite' });
    return this;
  }

  /**
   * Écho: a diapason at `beat` and its curtain of echo placed far enough ahead
   * that Lumen's delayed echo (ECHO_DELAY seconds) rings the fork just before
   * the runner reaches the curtain.
   */
  echoGate(beat: number, opts: { dx?: number; extraPx?: number; gateH?: number; diaH?: number } = {}): this {
    const diaX = Math.round(this.X(beat) + (opts.dx ?? 0));
    const gateX = Math.round(diaX + ECHO_DELAY * RUN_SPEED + (opts.extraPx ?? 96));
    const gateH = opts.gateH ?? 236;
    this.diapasons.push({ x: diaX, y: GROUND_Y - (opts.diaH ?? 26), r: 20 });
    this.echoGates.push({ x: gateX, y: GROUND_Y - gateH, w: 22, h: gateH });
    return this;
  }

  /** Boss attack: a rhythmic pillar of light striking the floor on `beat`. */
  bossStrike(beat: number, opts: { dx?: number; w?: number; h?: number; activeBeats?: number; lead?: number; jump?: boolean } = {}): this {
    const w = opts.w ?? 46;
    const h = opts.h ?? 82;
    const x = Math.round(this.X(beat) + (opts.dx ?? 0) - w / 2);
    const activeBeats = opts.activeBeats ?? 0.9;
    this.bossAttacks.push({ id: this.nextId++, kind: 'strike', x, y: GROUND_Y - h, w, h, tellBeat: beat - 4, hitBeat: beat, activeBeats });
    if (opts.jump !== false) this.cues.push({ x: x + w / 2 - (opts.lead ?? 132), type: 'jump' });
    return this;
  }

  /** Boss attack: a low black note that must be jumped over on `beat`. */
  bossNote(beat: number, opts: { dx?: number; height?: number; radius?: number; activeBeats?: number; lead?: number; jump?: boolean } = {}): this {
    const r = opts.radius ?? 22;
    const height = opts.height ?? 58;
    const xC = this.X(beat) + (opts.dx ?? 0);
    const yC = GROUND_Y - height;
    const activeBeats = opts.activeBeats ?? 0.9;
    this.bossAttacks.push({ id: this.nextId++, kind: 'note', x: Math.round(xC - r), y: Math.round(yC - r), w: r * 2, h: r * 2, tellBeat: beat - 4, hitBeat: beat, activeBeats });
    if (opts.jump !== false) this.cues.push({ x: xC - (opts.lead ?? 150), type: 'jump' });
    return this;
  }

  // ---------------------------------------------------------------- world VII (3D lanes)

  /** Pick a free lane for the autopilot: prefer the centre, otherwise the lowest free lane. */
  private freeLane(blocked: number[], prefer?: number): number {
    const free = [0, 1, 2].filter((l) => !blocked.includes(l));
    if (prefer !== undefined && free.includes(prefer)) return prefer;
    if (free.includes(1)) return 1;
    return free[0] ?? 1;
  }

  /**
   * Lane wall (v2.0): a tall hedge that blocks one, two or three of the three
   * lanes. It cannot be jumped; the autopilot gets one lane-change cue toward
   * `to` (or a free lane chosen by the builder). The hazard only exists in the
   * lanes it lists, so Lumen passes safely in any other lane.
   */
  laneWall(beat: number, lanes: number[], opts: { to?: number; w?: number; h?: number; lead?: number; dx?: number } = {}): this {
    const w = opts.w ?? 58;
    const h = opts.h ?? 168;
    const xC = this.X(beat) + (opts.dx ?? 0);
    const x = Math.round(xC - w / 2);
    this.addHazard({ kind: 'thorn', x, y: GROUND_Y - h, w, h, dir: 'up', lanes: [...lanes].sort() });
    const free = [0, 1, 2].filter((l) => !lanes.includes(l));
    if (free.length > 0) {
      const target = this.freeLane(lanes, opts.to);
      this.cues.push({ x: x - (opts.lead ?? 190), type: 'lane', value: target });
    }
    return this;
  }

  /** Lane thorns (v2.0): low thorns on one or two lanes; jumped if asked (default), or avoided by lane. */
  laneThorn(beat: number, lanes: number[], opts: { jump?: boolean; w?: number; h?: number; lead?: number; dx?: number; to?: number } = {}): this {
    const w = opts.w ?? 72;
    const h = opts.h ?? 32;
    const xC = this.X(beat) + (opts.dx ?? 0);
    const x = Math.round(xC - w / 2);
    this.addHazard({ kind: 'thorn', x, y: GROUND_Y - h, w, h, dir: 'up', lanes: [...lanes].sort() });
    if (opts.jump !== false) {
      this.cues.push({ x: x - (opts.lead ?? 88), type: 'jump' });
    } else if (lanes.length < 3) {
      this.cues.push({ x: x - (opts.lead ?? 190), type: 'lane', value: this.freeLane(lanes, opts.to) });
    }
    return this;
  }

  /** Scripted lane change for the autopilot (no obstacle). */
  laneSwitch(beat: number, to: number, dx = 0): this {
    this.cues.push({ x: this.X(beat) + dx, type: 'lane', value: Math.max(0, Math.min(2, to)) });
    return this;
  }

  // ---------------------------------------------------------------- world VIII (v2.1)
  /** Musical tide zone: water rises to highY and falls back to lowY with the beat. */
  tide(beat: number, beats: number, opts: { lowY?: number; highY?: number; periodBeats?: number; offsetBeats?: number } = {}): this {
    const x0 = this.X(beat);
    const periodBeats = opts.periodBeats ?? 8;
    // Default phase: low tide when the zone starts, high tide four beats later (mid-climb).
    const offsetBeats = opts.offsetBeats ?? (((-beat % periodBeats) + periodBeats) % periodBeats);
    this.tides.push({
      x: Math.round(x0),
      w: Math.round(beats * this.bpx),
      lowY: opts.lowY ?? GROUND_Y,
      highY: opts.highY ?? 474,
      periodBeats,
      offsetBeats,
    });
    return this;
  }

  /**
   * v2.8 Marées : zone de marée non létale. L'eau monte jusqu'à highY et
   * redescend jusqu'à lowY avec le beat (basse à l'entrée par défaut).
   */
  tidal(beat: number, beats: number, opts: { lowY?: number; highY?: number; periodBeats?: number; offsetBeats?: number } = {}): this {
    const periodBeats = opts.periodBeats ?? 8;
    // Low tide when the zone starts, high tide half a period later.
    const offsetBeats = opts.offsetBeats ?? (((-beat % periodBeats) + periodBeats) % periodBeats);
    this.tidals.push({
      x: Math.round(this.X(beat)),
      w: Math.round(beats * this.bpx),
      lowY: opts.lowY ?? GROUND_Y + 12,
      highY: opts.highY ?? GROUND_Y - 70,
      periodBeats,
      offsetBeats,
    });
    return this;
  }

  /**
   * v2.9 Cristaux : une plateforme de cristal qui se brise en rythme. Elle est
   * solide pendant `active` temps à partir d'un demi-temps avant l'arrivée
   * nominale, puis elle éclate et revient au cycle suivant (`period` temps).
   */
  crystalSlab(
    beat: number,
    beats: number,
    height = 0,
    opts: { period?: number; active?: number; cue?: boolean; lead?: number; shards?: number } = {},
  ): this {
    const period = opts.period ?? 8;
    const active = Math.min(Math.max(opts.active ?? Math.max(beats + 2, 3), 1), period - 0.5);
    const x0 = this.X(beat);
    const w = Math.round(beats * this.bpx);
    // La fenêtre s'ouvre un demi-temps avant l'arrivée nominale (juste sur le tempo).
    const offsetBeats = (((0.5 - beat) % period) + period) % period;
    this.crystals.push({
      x: Math.round(x0),
      y: GROUND_Y - height,
      w,
      h: SLAB_THICKNESS,
      periodBeats: period,
      activeBeats: active,
      offsetBeats,
    });
    if (opts.cue !== false) this.cues.push({ x: Math.round(x0) - (opts.lead ?? 44), type: 'jump' });
    for (let i = 0; i < (opts.shards ?? 0); i++) {
      this.addShardAt(x0 + Math.min(w - 22, Math.max(w * 0.62, 250 + i * 34)), GROUND_Y - height - 34);
    }
    return this;
  }

  /**
   * v2.9 Cristaux : un gouffre franchi par une plateforme de cristal qui
   * s'éveille sur le tempo, se brise après le passage et revient au cycle suivant.
   */
  crystalBridge(
    beat: number,
    beats = 2.2,
    opts: { period?: number; active?: number; shards?: number; lead?: number } = {},
  ): this {
    const x0 = this.X(beat);
    const w = beats * this.bpx;
    this.pit(beat, beats);
    this.crystalSlab(beat, beats, 0, { ...opts, cue: false });
    this.cues.push({ x: x0 - (opts.lead ?? 24), type: 'jump' });
    for (let i = 0; i < (opts.shards ?? 0); i++) {
      const sx = Math.min(x0 + w - 22, Math.max(x0 + w * 0.68, x0 + 252 + i * 30));
      this.addShardAt(sx, GROUND_Y - 34);
    }
    return this;
  }

  /** v2.9 Atelier libre : un marqueur de rythme (poste lumineux sur le tempo). */
  marker(beat: number, height = 0, dx = 0): this {
    this.rhythmMarkers.push({ x: Math.round(this.X(beat) + dx), y: GROUND_Y - height, beat });
    return this;
  }

  /** Floating platform that rides the tide: its top rises and falls with the beat. */
  floatSlab(beat: number, beats: number, height = 14, opts: { amp?: number; periodBeats?: number; offsetBeats?: number; cue?: boolean; lead?: number } = {}): Solid {
    const solid = this.addSolid({
      x: Math.round(this.X(beat)),
      y: GROUND_Y - height,
      w: Math.round(beats * this.bpx),
      h: SLAB_THICKNESS,
      kind: 'slab',
      float: { amp: opts.amp ?? 8, periodBeats: opts.periodBeats ?? 4, offsetBeats: opts.offsetBeats ?? 0 },
    });
    if (opts.cue !== false) this.cues.push({ x: Math.round(this.X(beat)) - (opts.lead ?? 44), type: 'jump' });
    return solid;
  }

  /**
   * Rebound wall (v2.1): charge into it to fly back, higher and faster.
   * Its face is covered with tiles and its top carries thorns, so it cannot be
   * jumped from the ground: the rebound carries Lumen to a ledge behind it.
   */
  bounceWall(beat: number, opts: { w?: number; h?: number; dx?: number; cue?: boolean; lead?: number; thorns?: boolean } = {}): this {
    const w = opts.w ?? 42;
    const h = opts.h ?? 150;
    const xC = this.X(beat) + (opts.dx ?? 0);
    const x = Math.round(xC - w / 2);
    this.bounceWalls.push({ x, y: GROUND_Y - h, w, h });
    if (opts.thorns !== false) {
      // Thorns on top of the wall: no landing, no jumping over from the ground.
      this.addHazard({ kind: 'thorn', x: x - 6, y: GROUND_Y - h - 22, w: w + 12, h: 22, dir: 'up' });
    }
    if (opts.cue !== false) this.cues.push({ x: x - (opts.lead ?? 84), type: 'bounce' });
    return this;
  }

  /** Jump from an elevated ledge (only fires when Lumen is grounded high above the ground). */
  ledgeJump(beat: number, dx: number, minHeight = 140): this {
    this.cues.push({ x: this.X(beat) + dx, type: 'jump', minHeight });
    return this;
  }

  /** Boss 4 (v2.1): a rhythmic wave covering one, two or three lanes. Low enough to jump. */
  bossWave(beat: number, lanes: number[], opts: { w?: number; h?: number; dx?: number; activeBeats?: number; jump?: boolean; lead?: number; height?: number } = {}): this {
    const w = opts.w ?? 78;
    const h = opts.h ?? 34;
    const height = opts.height ?? 28;
    const xC = this.X(beat) + (opts.dx ?? 0);
    const x = Math.round(xC - w / 2);
    const activeBeats = opts.activeBeats ?? 0.9;
    const ls = [...lanes].sort((a, b) => a - b);
    this.bossAttacks.push({ id: this.nextId++, kind: 'wave', x, y: Math.round(GROUND_Y - height - h), w, h, tellBeat: beat - 4, hitBeat: beat, activeBeats, lanes: ls.length < 3 ? ls : undefined });
    if (opts.jump !== false) this.cues.push({ x: xC - (opts.lead ?? 142), type: 'jump' });
    return this;
  }

  /** Boss 11 (v2.9) : un faisceau de lumière qui découpe le sol sur un ou plusieurs couloirs. */
  bossBeam(beat: number, lanes: number[], opts: { w?: number; h?: number; jump?: boolean; lead?: number; height?: number; activeBeats?: number } = {}): this {
    const w = opts.w ?? 84;
    const h = opts.h ?? 178;
    const height = opts.height ?? 0;
    const xC = this.X(beat);
    const x = Math.round(xC - w / 2);
    const activeBeats = opts.activeBeats ?? 0.9;
    const ls = [...lanes].sort((a, b) => a - b);
    this.bossAttacks.push({ id: this.nextId++, kind: 'beam', x, y: Math.round(GROUND_Y - height - h), w, h, tellBeat: beat - 4, hitBeat: beat, activeBeats, lanes: ls.length < 3 ? ls : undefined });
    if (opts.jump !== false) this.cues.push({ x: xC - (opts.lead ?? 146), type: 'jump' });
    return this;
  }

  // ---------------------------------------------------------------- world IX (v2.2)

  /** Reverse-time zone: time runs backwards between these two beats. */
  reverseZone(beat: number, beats: number): this {
    this.reverseZones.push({ x: Math.round(this.X(beat)), w: Math.round(beats * this.bpx) });
    return this;
  }

  /**
   * Pulsed spike (v2.2): dangerous only during a rhythmic window. The default
   * offset makes it SAFE when the runner reaches it on the beat grid; inside a
   * reverse zone the window is read on the reversed beat, so the spikes relight
   * in reverse order.
   */
  pulseThorn(beat: number, opts: { period?: number; active?: number; lead?: number; w?: number; h?: number; offsetBeats?: number } = {}): this {
    const periodBeats = opts.period ?? 6;
    const activeBeats = Math.min(opts.active ?? 2.4, periodBeats - 0.6);
    // Phase at arrival = activeBeats + half of the safe window.
    const safePhase = activeBeats + (periodBeats - activeBeats) / 2;
    const w = opts.w ?? 44;
    const h = opts.h ?? 34;
    const xC = this.X(beat);
    // Inside a reverse zone the sim reads the pulse on the reversed beat: offset from that beat too.
    const reversed = this.reverseZones.some((z) => xC >= z.x && xC <= z.x + z.w);
    const offsetBeats = opts.offsetBeats ?? (((safePhase - (reversed ? -beat : beat)) % periodBeats) + periodBeats) % periodBeats;
    const pulse: HazardPulse = { periodBeats, activeBeats, offsetBeats };
    this.addHazard({ kind: 'thorn', x: Math.round(xC - w / 2), y: GROUND_Y - h, w, h, dir: 'up', pulse });
    if (opts.lead !== 0) this.cues.push({ x: xC - w / 2 - (opts.lead ?? 88), type: 'jump' });
    return this;
  }

  /** Speed pad ("cruche de vitesse"): forward speed boost for a short time. */
  boostPad(beat: number, opts: { dx?: number; w?: number; h?: number; height?: number; mult?: number } = {}): this {
    const w = opts.w ?? 54;
    const h = opts.h ?? 26;
    const xC = this.X(beat) + (opts.dx ?? 0);
    const feet = GROUND_Y - (opts.height ?? 0);
    this.boosts.push({ x: Math.round(xC - w / 2), y: Math.round(feet - h), w, h, mult: opts.mult ?? 1.3 });
    return this;
  }

  /** Teleporter pair: touching the pad at `beatA` moves Lumen to `beatB`. */
  teleportPair(beatA: number, beatB: number, opts: { heightA?: number; heightB?: number; dx?: number } = {}): this {
    const w = 46;
    const h = 52;
    const xa = this.X(beatA) + (opts.dx ?? 0);
    const xb = this.X(beatB) + (opts.dx ?? 0);
    const ya = GROUND_Y - (opts.heightA ?? 0);
    const yb = GROUND_Y - (opts.heightB ?? 0);
    // Only the entry pad triggers; Lumen materialises standing on the exit pad.
    this.teleporters.push({ x: Math.round(xa - w / 2), y: Math.round(ya - h), w, h, toX: Math.round(xb), toY: Math.round(yb - PLAYER_H_FOR_TELEPORT) });
    return this;
  }

  /**
   * v2.4 Local gravity toward the ceiling: entering the field flips gravity
   * upward for `duration` seconds, so Lumen falls onto a ceiling slab and can
   * jump over ceiling thorns before normal gravity returns.
   */
  localGravityCeiling(beat: number, beats: number, opts: { ceilH?: number; duration?: number; thorns?: number[] } = {}): this {
    const ceilH = opts.ceilH ?? 160;
    const x0 = this.X(beat);
    const w = beats * this.bpx;
    this.localGravityZones.push({
      x: Math.round(x0),
      y: Math.round(GROUND_Y - ceilH - 320),
      w: Math.round(w),
      h: Math.round(ceilH + 360),
      dir: 'up',
      duration: opts.duration ?? 2.8,
    });
    this.addSolid({
      x: Math.round(x0 - 18),
      y: Math.round(GROUND_Y - ceilH - 28),
      w: Math.round(w + 36),
      h: 28,
      kind: 'slab',
    });
    if (opts.thorns) this.ceilingThorns(beat, ceilH, opts.thorns);
    return this;
  }

  /**
   * v2.4 Local gravity toward a side wall: entering the field pulls Lumen
   * sideways onto a wall for `duration` seconds. 'left' uses a tall wall at the
   * field entrance (Lumen is pinned to the wall then resumes); 'right' uses a
   * low wall at the field exit, cleared with a jump once gravity returns.
   */
  localGravityWall(beat: number, beats: number, dir: 'left' | 'right', opts: { wallH?: number; wallW?: number; duration?: number; cue?: boolean } = {}): this {
    const wallW = opts.wallW ?? 30;
    const x0 = this.X(beat);
    const w = beats * this.bpx;
    if (dir === 'left') {
      // The field's left edge is an energy membrane (a paroi): Lumen enters,
      // is pulled back onto it, sticks for the duration, then runs on.
      const lead = 90;
      this.localGravityZones.push({
        x: Math.round(x0 - lead),
        y: Math.round(GROUND_Y - 300),
        w: Math.round(w + lead),
        h: 400,
        dir: 'left',
        duration: opts.duration ?? 1.15,
      });
    } else {
      // The field's right edge is an energy membrane (a paroi): Lumen sticks to
      // it for the duration, then normal gravity returns on the ground.
      const lead = 90;
      this.localGravityZones.push({
        x: Math.round(x0),
        y: Math.round(GROUND_Y - 300),
        w: Math.round(w + lead),
        h: 400,
        dir: 'right',
        duration: opts.duration ?? 1.15,
      });
    }
    return this;
  }

  /** Boss 6 (v2.4): a wide bronze bell that must be jumped over on `beat`. */
  bossBell(beat: number, opts: { w?: number; h?: number; jump?: boolean; lead?: number; activeBeats?: number } = {}): this {
    const w = opts.w ?? 84;
    const h = opts.h ?? 92;
    const xC = this.X(beat);
    const x = Math.round(xC - w / 2);
    const activeBeats = opts.activeBeats ?? 0.9;
    this.bossAttacks.push({ id: this.nextId++, kind: 'bell', x, y: GROUND_Y - h, w, h, tellBeat: beat - 4, hitBeat: beat, activeBeats });
    if (opts.jump !== false) this.cues.push({ x: x + w / 2 - (opts.lead ?? 150), type: 'jump' });
    return this;
  }

  /** v2.5: a pane of glass that shatters when struck on `beat`. */
  glass(beat: number, opts: { w?: number; h?: number } = {}): this {
    const w = opts.w ?? 26;
    const h = opts.h ?? 160;
    const x = Math.round(this.X(beat));
    this.glassWalls.push({ x, y: GROUND_Y - h, w, h, beat });
    return this;
  }

  /** v2.6: a rotating needle that opens the passage on `beat` and closes between beats. */
  needle(beat: number, opts: { w?: number; h?: number; period?: number; open?: number } = {}): this {
    const w = opts.w ?? 24;
    const h = opts.h ?? 300;
    const x = Math.round(this.X(beat) - w / 2);
    this.needles.push({
      x,
      y: GROUND_Y - h,
      w,
      h,
      beat,
      periodBeats: opts.period ?? 2,
      openBeats: opts.open ?? 0.5,
    });
    return this;
  }

  /**
   * v2.7: an echo lock. Running grounded over the pad (placed `delay + 0.5`
   * beats before the lock) releases an echo copy; it acts `delay` beats later
   * (1 to 2) and opens ('open', the default) or closes ('close') the passage
   * for `hold` beats. The barrier blocks without killing.
   */
  echoLock(beat: number, opts: { delay?: number; hold?: number; mode?: 'open' | 'close'; w?: number; h?: number } = {}): this {
    const delay = Math.min(2, Math.max(1, opts.delay ?? 1.5));
    const w = opts.w ?? 24;
    const h = opts.h ?? 300;
    const x = Math.round(this.X(beat) - w / 2);
    const padW = 52;
    const padX = Math.round(this.X(beat - delay - 0.5) - padW / 2);
    this.echoLocks.push({
      x,
      y: GROUND_Y - h,
      w,
      h,
      beat,
      delayBeats: delay,
      holdBeats: opts.hold ?? 2,
      mode: opts.mode ?? 'open',
      padX,
      padW,
    });
    return this;
  }

  /** Boss 9 (v2.7): a mirror strike that only hits if Lumen jumped just before it. */
  bossMirror(beat: number, opts: { w?: number; h?: number; activeBeats?: number } = {}): this {
    const w = opts.w ?? 54;
    const h = opts.h ?? 88;
    const xC = this.X(beat);
    const x = Math.round(xC - w / 2);
    const activeBeats = opts.activeBeats ?? 0.9;
    this.bossAttacks.push({ id: this.nextId++, kind: 'mirror', x, y: GROUND_Y - h, w, h, tellBeat: beat - 4, hitBeat: beat, activeBeats });
    return this;
  }

  /** Boss 7 (v2.5): a tall tendril slam that must be jumped on `beat`. */
  bossTendril(beat: number, opts: { w?: number; h?: number; jump?: boolean; lead?: number; activeBeats?: number } = {}): this {
    const w = opts.w ?? 46;
    const h = opts.h ?? 74;
    const xC = this.X(beat);
    const x = Math.round(xC - w / 2);
    const activeBeats = opts.activeBeats ?? 0.9;
    this.bossAttacks.push({ id: this.nextId++, kind: 'tendril', x, y: GROUND_Y - h, w, h, tellBeat: beat - 4, hitBeat: beat, activeBeats });
    if (opts.jump !== false) this.cues.push({ x: x + w / 2 - (opts.lead ?? 150), type: 'jump' });
    return this;
  }

  /** Boss 7 (v2.5): a low root that sweeps the floor and must be jumped on `beat`. */
  bossRoot(beat: number, opts: { w?: number; h?: number; jump?: boolean; lead?: number; activeBeats?: number } = {}): this {
    const w = opts.w ?? 96;
    const h = opts.h ?? 40;
    const xC = this.X(beat);
    const x = Math.round(xC - w / 2);
    const activeBeats = opts.activeBeats ?? 0.9;
    this.bossAttacks.push({ id: this.nextId++, kind: 'root', x, y: GROUND_Y - h, w, h, tellBeat: beat - 4, hitBeat: beat, activeBeats });
    if (opts.jump !== false) this.cues.push({ x: x + w / 2 - (opts.lead ?? 160), type: 'jump' });
    return this;
  }

  // ---------------------------------------------------------------- build

  private floorIntervals(): BeatRange[] {
    let intervals: BeatRange[] = [{ a: -2, b: this.finishBeat + 5 }];
    for (const pit of this.pits) {
      const next: BeatRange[] = [];
      for (const iv of intervals) {
        if (pit.b <= iv.a || pit.a >= iv.b) {
          next.push(iv);
          continue;
        }
        if (pit.a > iv.a) next.push({ a: iv.a, b: pit.a });
        if (pit.b < iv.b) next.push({ a: pit.b, b: iv.b });
      }
      intervals = next;
    }
    return intervals.filter((iv) => (iv.b - iv.a) * this.bpx > 2);
  }

  build(): Level {
    const floor: Solid[] = this.floorIntervals().map((iv) => ({
      id: this.nextId++,
      x: Math.round(this.X(iv.a)),
      y: GROUND_Y,
      w: Math.round((iv.b - iv.a) * this.bpx),
      h: FLOOR_THICKNESS,
      kind: 'ground' as const,
    }));
    const solids = [...floor, ...this.solids].sort((a, b) => a.x - b.x || a.y - b.y);
    const cues = [...this.cues].sort((a, b) => a.x - b.x);
    const pureRun = this.meta.lengthBeats * (60 / this.meta.bpm);
    // v2.8: tide zones slow the runner down; the par time allows 0.04 s per tidal beat.
    const tidalBeatsTotal = this.meta.mechanics.includes('tidal') ? this.tidals.reduce((sum, z) => sum + z.w / this.bpx, 0) : 0;
    return {
      id: this.meta.id,
      index: this.meta.index,
      world: this.meta.world,
      name: this.meta.name,
      subtitle: this.meta.subtitle,
      difficulty: this.meta.difficulty,
      bpm: this.meta.bpm,
      lengthBeats: this.meta.lengthBeats,
      parTime: Math.round((pureRun + 3 + tidalBeatsTotal * 0.04) * 10) / 10,
      startX: START_X,
      finishX: this.finishX,
      groundY: GROUND_Y,
      beatPx: this.bpx,
      trackId: this.meta.trackId,
      mechanics: [...this.meta.mechanics],
      hints: [...this.hints].sort((a, b) => a.beat - b.beat),
      solids,
      hazards: this.hazards,
      gravityZones: this.gravityZones,
      updrafts: this.updrafts,
      blooms: this.blooms,
      shards: this.shards,
      checkpoint: this.checkpointSpec,
      cues,
      generated: this.meta.generated,
      ...(this.inkWalls.length ? { inkWalls: this.inkWalls } : {}),
      ...(this.diapasons.length ? { diapasons: this.diapasons, echoGates: this.echoGates } : {}),
      ...(this.bossSpec ? { boss: this.bossSpec, bossAttacks: this.bossAttacks } : {}),
      ...(this.meta.lanes ? { lanes: this.meta.lanes } : {}),
      ...(this.meta.noMirror ? { noMirror: true } : {}),
      ...(this.localGravityZones.length ? { localGravityZones: this.localGravityZones } : {}),
      ...(this.glassWalls.length ? { glassWalls: this.glassWalls } : {}),
      ...(this.needles.length ? { needles: this.needles } : {}),
      ...(this.echoLocks.length ? { echoLocks: this.echoLocks } : {}),
      ...(this.tidals.length ? { tidals: this.tidals } : {}),
      ...(this.crystals.length ? { crystals: this.crystals } : {}),
      ...(this.rhythmMarkers.length ? { rhythmMarkers: this.rhythmMarkers } : {}),
      ...(this.tides.length ? { tides: this.tides } : {}),
      ...(this.bounceWalls.length ? { bounceWalls: this.bounceWalls } : {}),
      ...(this.reverseZones.length ? { reverseZones: this.reverseZones } : {}),
      ...(this.boosts.length ? { boosts: this.boosts } : {}),
      ...(this.teleporters.length ? { teleporters: this.teleporters } : {}),
    };
  }
}
