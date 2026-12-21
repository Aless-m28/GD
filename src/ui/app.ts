// VELUM application shell: screens, HUD, input routing, audio and persistence.

import { AudioEngine, SfxName } from '../audio/AudioEngine';
import { trackFor } from '../audio/tracks';
import { BOSSES, BossDef, getBoss } from '../game/bosses';
import { InputManager } from '../game/input';
import { mirrorLevel } from '../game/mirror';
import { STORY, STORY_CHARACTERS, STORY_MAP, StoryFragment, unreadStoryIds, unlockedStoryIds } from '../game/story';
import { CHRONICLE_TOTAL, chronicleIdsUnlocked, isChronicleFragmentId } from '../game/chronicleMeta';
import { DUO_LIVES, DuoState, createDuo, duoFrameFor, stepDuo } from '../game/duo';
import { EPREUVE_TIER_ACCENTS, EPREUVE_TIER_NAMES, EPREUVE_TOP, buildEpreuve, epreuveTier, epreuveWaveReached } from '../game/epreuve';
import { RELAIS_COUNT, RELAIS_TOP, relaisLevels } from '../game/relais';
import type { EditorLevel, ElemType } from '../game/editor';
import { SPRINT_LEVEL_COUNT, SPRINT_TOP, nextSprintSeed, pickSprintLevelIds, sprintChronoMult, sprintTimeLimit } from '../game/sprint';
import { COURSE_FAST_TIME, COURSE_LEVEL_ID, COURSE_TOP, formatGap, ghostGapAt } from '../game/course';
import { MARATHON_COUNT, MARATHON_TOP, pickMarathonLevels } from '../game/marathon';
import { CAMPAIGN_LEVELS, MIRROR_LEVELS, getLevel, levelByIndex } from '../game/levels';
import { ghostPoseAt, type GhostData } from '../game/ghost';
import {
  CHALLENGES,
  ChallengeDef,
  ENDLESS_TIER_ACCENTS,
  MODIFIER_LABEL,
  TIER_NAMES,
  buildDaily,
  buildEndless,
  challengeLevel,
  dailyModifier,
  dailySeed,
  dateKeyUTC,
  endlessTier,
} from '../game/modes';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  CATEGORY_ICON,
  CATEGORY_LABEL,
  COSMETICS,
  COSMETIC_MAP,
  CosmeticCategory,
  chronoWorlds,
  CHRONO_SEAL_WORLDS,
  dailyStreakFrom,
  makeContext,
  SyncResult,
  achievementProgress,
  cosmeticsByCategory,
} from '../game/progression';
import { RenderLook, lookFromSelected } from '../game/look';
import type { Renderer3D, Renderer3DStats } from '../game/renderer3d';
import {
  MEDAL_COLOR,
  MEDAL_LABEL,
  Medal,
  STAR_MAX,
  SaveData,
  SaveManager,
  allLevelFragments,
  allLevelStars,
  commitCampaign,
  commitChallenge,
  commitDaily,
  commitDefi,
  commitDuo,
  commitEcho,
  commitEditorPlay,
  commitLibreImport,
  commitLibreShare,
  commitEndless,
  commitEpreuve,
  commitMarathon,
  commitMuseumVisit,
  commitRelais,
  commitShare,
  commitSprint,
  commitCourse,
  commitBoss,
  commitMirror,
  commitTimeAttack,
  displayDistance,
  displayScore,
  displayTime,
  isBossUnlocked,
  isChallengeUnlocked,
  isLevelUnlocked,
  markStoryRead,
  nextLevelIndex,
  timeAttackMedal,
} from '../game/save';
import {
  canUseChrono,
  canUseDash,
  canUseLanes,
  canUsePhase,
  canUseRewrite,
  computeResult,
  createRun,
  drainEvents,
  hasModifier,
  isCrystalActive,
  isRunOver,
  setPracticeCheckpoint,
  stepRun,
} from '../game/sim';
import {
  DIFF_COLOR,
  Difficulty,
  DIFFICULTIES,
  ECHO_DELAY_MODE,
  EndlessModifier,
  GameMode,
  Hint,
  Level,
  MECHANIC_LABEL,
  REWRITE_WINDOW,
  RunResult,
  RunState,
  TICK,
} from '../game/types';
import { WORLDS, themeForLevel, themeForWorld } from '../game/worlds';
import { icon } from './icons';

type Screen = 'home' | 'campaign' | 'levels' | 'modes' | 'practice' | 'story' | 'atelier' | 'libre' | 'museum' | 'customize' | 'achievements' | 'stats' | 'settings' | 'game' | 'result';
type ModesTab = 'daily' | 'endless' | 'timeattack' | 'chrono' | 'mirror' | 'boss' | 'challenge' | 'marathon' | 'duo' | 'epreuve' | 'relais' | 'echo' | 'defi' | 'sprint' | 'course';

interface RetrySpec {
  mode: GameMode;
  levelId?: string;
  challengeId?: string;
  bossId?: string;
  /** v2.3 Duo: true = horizontal split screen, false = both on one screen. */
  split?: boolean;
}

interface NextSpec {
  label: string;
  act: 'level' | 'campaign' | 'practice' | 'modes' | 'challenge' | 'mirror' | 'boss' | 'atelier' | 'libre' | 'marathon' | 'duo' | 'epreuve' | 'museum';
  id?: string;
  tab?: ModesTab;
}

interface ResultCell {
  label: string;
  value: string;
  hint?: string;
}

interface ResultView {
  mode: GameMode;
  finished: boolean;
  title: string;
  kicker: string;
  levelName: string;
  levelSubtitle: string;
  worldId: number;
  difficulty: Difficulty;
  badgeMain: string;
  badgeSub: string;
  badgeColor: string;
  cells: ResultCell[];
  note: string;
  rewards: string[];
  rewardIcons: string[];
  stars: number;
  storyId?: string;
  retry: RetrySpec;
  next: NextSpec;
}

interface MarathonState {
  seed: number;
  levels: Level[];
  index: number;
  totalTime: number;
  deaths: number;
}

interface RelaisState {
  levels: Level[];
  index: number;
  totalTime: number;
  deaths: number;
}

interface SprintState {
  seed: number;
  roundSeed: number;
  rounds: number;
  levels: Level[];
  index: number;
  totalTime: number;
  cleared: number;
  deaths: number;
}

interface Session {
  mode: GameMode;
  state: RunState;
  level: Level;
  look: RenderLook;
  challenge?: ChallengeDef;
  dailyKey?: string;
  dailyModifier?: EndlessModifier;
  boss?: BossDef;
  /** v2.1: local best-run ghost replayed during this run (null when off or absent). */
  ghost: GhostData | null;
  retry: RetrySpec;
  trackId: string;
  paused: boolean;
  ending: 'none' | 'finish' | 'lost' | 'failed';
  endingTimer: number;
  acc: number;
  hintIndex: number;
  endlessSeed?: number;
  endlessTarget?: number;
  editorLevelId?: string;
  marathon?: MarathonState;
  /** v2.4: Relais state (five fixed levels, one shared life, global chrono). */
  relais?: RelaisState;
  /** v2.6: Sprint des aiguilles (three drawn levels per round, one life, tightening chrono). */
  sprint?: SprintState;
  /** v2.3: Duo state (both players + shared lives + rescues). */
  duo?: DuoState;
  /** v2.3: L'Épreuve arena seed and wave count (the arena extends while alive). */
  epreuveSeed?: number;
  epreuveWaves?: number;
  eyebrow: string;
  hudTitle: string;
  /** v2.5 Écho: time of the local best ghost replayed 1.5 s behind Lumen. */
  echoGhostTime?: number | null;
  /** v2.5 Défi d'un ami: creator name and score embedded in the VLM3- code. */
  defi?: { author: string; score: number };
}

interface HudRefs {
  fill: HTMLElement;
  pct: HTMLElement;
  time: HTMLElement;
  shards: HTMLElement[];
  combo: HTMLElement | null;
  chronoFill: HTMLElement | null;
  chronoPill: HTMLElement | null;
  phaseText: HTMLElement | null;
  phasePill: HTMLElement | null;
  hint: HTMLElement | null;
  hintKeys: HTMLElement | null;
  hintText: HTMLElement | null;
  lives: HTMLElement | null;
  tier: HTMLElement | null;
  limit: HTMLElement | null;
  cpNote: HTMLElement | null;
  slowBtn: HTMLElement | null;
  rewritePill: HTMLElement | null;
  bossPips: HTMLElement[];
  bossPhase: HTMLElement | null;
  pauseOverlay: HTMLElement;
}

const WORLD_ICONS = ['sun', 'flower', 'book', 'clock', 'crown', 'mask', 'leaf', 'wave', 'hourglass', 'grid', 'leaf', 'bolt', 'wave', 'wave', 'diamond'];
const WORLD_PALETTE_THEME: Record<string, number> = { aube: 0, maree: 1, glyphe: 2, verre: 3, eclipse: 4, theatre: 5, miroir: 5, abysses: 7, temps: 8, fondations: 9, serres: 10, aiguilles: 11, echos: 12, marees: 13, quartz: 14 };
const EDITOR_CELL = 30;
const EDITOR_PAD = 14;
const EDITOR_COLORS: Record<string, string> = { T: '#ffcf7a', P: '#ff7e8f', R: '#7ee08a', B: '#7ad7ff', F: '#8fd7ff', O: '#ffd36a', L: '#b99cff', V: '#ffb347', W: '#9ad7ff', I: '#c8b8ff', E: '#8ff0e0', X: '#3a3558', '*': '#ffe9a0', C: '#8fd8ff', M: '#ffb86b' };

const MODIFIER_HELP: Record<string, string> = {
  none: 'Aucune contrainte : le rêve tel quel.',
  noChrono: 'La Chronostase est scellée. Seul ton sens du rythme ralentit le monde.',
  noLeft: 'Interdiction de reculer : Lumen avance toujours.',
  noHud: "Les indicateurs s'effacent ; la musique seule te guide.",
  fragmentsRequired: "Les trois fragments d'aurore sont exigés pour ouvrir le seuil.",
  noCheckpoint: "Aucune ancre : chaque chute ramène au début.",
};

const SFX_BY_EVENT: Record<string, SfxName> = {
  jump: 'jump',
  double: 'double',
  dash: 'dash',
  land: 'land',
  shard: 'shard',
  death: 'death',
  gravityUp: 'gravityUp',
  gravityDown: 'gravityDown',
  phase1: 'phase',
  phase0: 'phase',
  phaseBlocked: 'phaseBlocked',
  checkpoint: 'checkpoint',
  bloom: 'bloom',
  finish: 'finish',
  missingShards: 'miss',
  rewrite: 'rewrite',
  erase: 'erase',
  echo: 'echo',
  bossHit: 'bossHit',
  bossDown: 'bossDown',
};

function esc(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function diffBadge(d: Difficulty): string {
  return `<span class="diff" style="--dc:${DIFF_COLOR[d]}">${d}</span>`;
}

function starsHtml(n: number, size = 13): string {
  let out = '';
  for (let i = 0; i < 3; i++) out += `<span class="star ${i < n ? 'on' : ''}">${icon('star', size)}</span>`;
  return `<span class="stars-row" aria-label="${n} étoile${n > 1 ? 's' : ''} sur 3">${out}</span>`;
}

function shardsHtml(shards: [boolean, boolean, boolean] | boolean[], size = 14): string {
  let out = '';
  for (let i = 0; i < 3; i++) out += `<span class="shard-pip ${shards[i] ? 'on' : ''}">${icon('shard', size)}</span>`;
  return `<span class="shards-row" aria-label="${shards.filter(Boolean).length} fragment(s) sur 3">${out}</span>`;
}

function maskShards(mask: number): [boolean, boolean, boolean] {
  return [Boolean(mask & 1), Boolean(mask & 2), Boolean(mask & 4)];
}

function mechChips(mechanics: string[], max = 9): string {
  const shown = mechanics.slice(0, max).map((m) => `<span class="chip mini">${MECHANIC_LABEL[m as keyof typeof MECHANIC_LABEL] ?? m}</span>`).join('');
  const more = mechanics.length > max ? `<span class="chip mini">+${mechanics.length - max}</span>` : '';
  return `<span class="chips-row">${shown}${more}</span>`;
}

function formatFrDate(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  try {
    return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d);
  } catch {
    return key;
  }
}

function playTimeLabel(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return `${m} min ${String(s % 60).padStart(2, '0')} s`;
  return `${s} s`;
}

function medalChip(medal: Medal): string {
  if (medal === 'none') return '';
  return `<span class="medal-chip" style="--mc:${MEDAL_COLOR[medal]}">${icon('medal', 13)} ${MEDAL_LABEL[medal]}</span>`;
}

/**
 * v2.4: the first screen must not download or parse Three.js / the 3D renderer.
 * This synchronous facade queues the few setup calls made before the real
 * Renderer3D chunk arrives, then forwards everything directly.
 */
class DeferredRenderer {
  private impl: Renderer3D | null = null;
  private quality: 'auto' | 'high' | 'low' = 'auto';
  private pending: [string, unknown[]][] = [];

  attach(impl: Renderer3D): void {
    this.impl = impl;
    impl.setQuality(this.quality);
    for (const [method, args] of this.pending) {
      (impl as unknown as Record<string, (...a: unknown[]) => unknown>)[method](...args);
    }
    this.pending = [];
  }

  private queue(method: string, ...args: unknown[]): void {
    if (this.impl) (this.impl as unknown as Record<string, (...a: unknown[]) => unknown>)[method](...args);
    else this.pending.push([method, args]);
  }

  private live(method: string, ...args: unknown[]): void {
    if (!this.impl) return;
    (this.impl as unknown as Record<string, (...a: unknown[]) => unknown>)[method](...args);
  }

  setQuality(q: 'auto' | 'high' | 'low'): void {
    this.quality = q;
    if (this.impl) this.impl.setQuality(q);
  }
  renderResult(ts: number, theme: number, bpm: number, look: RenderLook, finished: boolean): void { this.live('renderResult', ts, theme, bpm, look, finished); }
  renderAttractor(ts: number, theme: number, bpm: number, look: RenderLook): void { this.live('renderAttractor', ts, theme, bpm, look); }
  drawPortrait(target: HTMLCanvasElement, look: RenderLook, ts: number): void { this.live('drawPortrait', target, look, ts); }
  setDuoLight(on: boolean): void { this.queue('setDuoLight', on); }
  resetRun(state: RunState): void { this.queue('resetRun', state); }
  renderGame(state: RunState, look: RenderLook, dt: number, ghostPose?: unknown): void { this.live('renderGame', state, look, dt, ghostPose ?? null); }
  renderDuo(a: RunState, lookA: RenderLook, b: RunState, lookB: RenderLook, dt: number, split: boolean): void { this.live('renderDuo', a, lookA, b, lookB, dt, split); }
  handleEvents(events: string[], state: RunState, look: RenderLook): void { this.queue('handleEvents', events, state, look); }
  get ready(): boolean {
    return this.impl !== null;
  }
  getStats(): Renderer3DStats {
    if (this.impl) return this.impl.getStats();
    return { engine: 'three', quality: 'low', drawCalls: 0, triangles: 0, lights: 0, geometries: 0, textures: 0, programs: 0, pixelRatio: 1, lanes: 1 };
  }
  // v2.4: debug/E2E hook — keep read/write access to the live renderer's scene fields.
  private liveField(name: string): unknown {
    return this.impl ? (this.impl as unknown as Record<string, unknown>)[name] : undefined;
  }
  private setLiveField(name: string, value: unknown): void {
    if (this.impl) (this.impl as unknown as Record<string, unknown>)[name] = value;
  }
  get gameScene(): unknown { return this.liveField('gameScene') ?? null; }
  get lumen2(): unknown { return this.liveField('lumen2') ?? null; }
  get transT(): number { return Number(this.liveField('transT') ?? 0); }
  set transT(v: number) { this.setLiveField('transT', v); }
  get camReady(): boolean { return this.liveField('camReady') === undefined ? true : Boolean(this.liveField('camReady')); }
  set camReady(v: boolean) { this.setLiveField('camReady', v); }
}

class VelumApp {
  private save: SaveData;
  private saveManager = new SaveManager();
  private audio = new AudioEngine();
  private renderer: DeferredRenderer;
  private input: InputManager;
  private ui: HTMLElement;
  private toastRoot: HTMLElement;
  private modalRoot: HTMLElement;
  private screen: Screen = 'home';
  private modalOpen = false;
  private lastRenderedScreen: Screen | null = null;
  private look: RenderLook;
  private session: Session | null = null;
  private hud: HudRefs | null = null;
  private result: ResultView | null = null;
  private selectedWorld = 0;
  private modesTab: ModesTab = 'daily';
  private levelFilter: 'all' | Difficulty = 'all';
  private practiceId = 'l01';
  private editorLevel: EditorLevel | null = null;
  private libreLevel: EditorLevel | null = null;
  private editorTool: ElemType | 'erase' = 'T';
  private editorPainting = false;
  private cosmeticCat: CosmeticCategory = 'skin';
  // v2.3
  private echoLevelId = 'l42';
  private pendingDefi: { lv: EditorLevel; author: string; score: number } | null = null;
  private duoLevelId = 'l01';
  private duoSplit = true;
  private storyLang: 'fr' | 'en' = 'fr';
  // v2.6 — heavy modules loaded on demand (code splitting)
  private museumMod: typeof import('../game/museum') | null = null;
  private editorMod: typeof import('../game/editor') | null = null;
  private menusMod: typeof import('./menus') | null = null;
  private chronicleMod: typeof import('../game/chronicle') | null = null;
  private collectionMod: typeof import('../game/collectionText') | null = null;
  private storyTextMod: typeof import('../game/storyText') | null = null;
  private museumTab: 'cosmetics' | 'concepts' | 'tracks' | 'achievements' | 'fragments' = 'cosmetics';
  private museumTrack: string | null = null;
  private lastTs = 0;

  constructor() {
    this.save = this.saveManager.load();
    this.renderer = new DeferredRenderer();
    this.look = lookFromSelected(this.save.selected);
    this.audio.applySettings(this.save.settings.music, this.save.settings.sfx);
    this.applyQuality();

    const next = levelByIndex(nextLevelIndex(this.save));
    this.selectedWorld = next.world;
    this.practiceId = next.id;

    this.ui = document.getElementById('ui') as HTMLElement;
    this.toastRoot = document.createElement('div');
    this.toastRoot.id = 'toasts';
    this.toastRoot.setAttribute('aria-live', 'polite');
    this.modalRoot = document.createElement('div');
    this.modalRoot.id = 'modal-root';
    document.getElementById('app')!.appendChild(this.toastRoot);
    document.getElementById('app')!.appendChild(this.modalRoot);

    this.input = new InputManager({
      onPause: () => this.onPauseKey(),
      onCheckpoint: () => this.onCheckpointKey(),
      onRestart: () => this.onRestartKey(),
    });
    this.bindEvents();

    // If the save contains progress made before newer unlocks existed.
    this.save = this.reconcileSave();

    // Test hook: always on in dev, and on the built site only with ?debug=1 (used by scripts/perf.mjs).
    const debugHook =
      import.meta.env.DEV ||
      (typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'));
    if (debugHook) {
      (window as unknown as { __velum?: VelumApp }).__velum = this;
    }

    this.go('home');
    requestAnimationFrame((ts) => {
      this.lastTs = ts;
      requestAnimationFrame(this.frame);
    });
    // v2.6: le premier écran (titre + menu) est peint avant de télécharger et
    // d'initialiser Three.js / le décor 3D, qui arrive juste après.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.setTimeout(() => void this.loadRenderer(), 300);
        // Display texts (achievement/cosmetic descriptions, story paragraphs)
        // live in lazy chunks; warm them once the home screen is painted.
        window.setTimeout(() => void this.ensureCollectionText().catch(() => undefined), 900);
      });
    });
  }

  private async loadRenderer(): Promise<void> {
    try {
      const mod = await import('../game/renderer3d');
      const stage = document.getElementById('stage') as HTMLCanvasElement;
      this.renderer.attach(new mod.Renderer3D(stage));
    } catch (err) {
      console.error('Renderer3D indisponible', err);
    }
  }

  private async ensureChronicle(): Promise<void> {
    if (!this.chronicleMod) this.chronicleMod = await import('../game/chronicle');
  }

  private async ensureMuseum(): Promise<void> {
    if (!this.museumMod) this.museumMod = await import('../game/museum');
  }

  private async ensureCollectionText(): Promise<void> {
    if (!this.collectionMod) {
      const mod = await import('../game/collectionText');
      mod.applyCollectionText();
      this.collectionMod = mod;
    }
  }

  private async ensureStoryText(): Promise<void> {
    if (!this.storyTextMod) {
      const mod = await import('../game/storyText');
      mod.applyStoryText();
      this.storyTextMod = mod;
    }
  }

  private async ensureEditor(): Promise<typeof import('../game/editor')> {
    if (!this.editorMod) this.editorMod = await import('../game/editor');
    return this.editorMod;
  }

  private async ensureMenus(): Promise<void> {
    if (!this.menusMod) this.menusMod = await import('./menus');
  }

  private reconcileSave(): SaveData {
    try {
      const res = this.saveManager.importString(this.saveManager.exportString(this.save));
      return res;
    } catch {
      return this.save;
    }
  }

  private applyQuality(): void {
    // The 3D renderer picks its own profile in auto mode (low / medium / high)
    // from the device: cores, memory, pixel ratio and pointer type.
    this.renderer.setQuality(this.save.settings.quality);
  }

  // ─────────────────────────────────────────────────────────── events

  private bindEvents(): void {
    document.addEventListener('click', (e) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>('[data-action]');
      if (!el || el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return;
      e.preventDefault();
      void this.handleAction(el.dataset.action ?? '', el.dataset);
    });
    const paintAt = (ev: PointerEvent): void => {
      const libre = this.screen === 'libre';
      const cvs = document.getElementById(libre ? 'libre-canvas' : 'editor-canvas') as HTMLCanvasElement | null;
      const lv = libre ? this.libreLevel : this.editorLevel;
      if (!cvs || !lv) return;
      const rect = cvs.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = ((ev.clientX - rect.left) / rect.width) * cvs.width;
      const y = ((ev.clientY - rect.top) / rect.height) * cvs.height;
      const c = Math.floor((x - EDITOR_PAD) / EDITOR_CELL);
      const fromTop = Math.floor((y - EDITOR_PAD) / EDITOR_CELL);
      const r = lv.rows - 1 - fromTop;
      if (c < 0 || c >= lv.cols || r < 0 || r >= lv.rows) return;
      this.paintEditorCell(c, r, libre);
    };
    this.ui.addEventListener('pointerdown', (e) => {
      const t = e.target as Element | null;
      if (!t || (!t.closest('#editor-canvas') && !t.closest('#libre-canvas'))) return;
      e.preventDefault();
      this.editorPainting = true;
      paintAt(e as PointerEvent);
    });
    this.ui.addEventListener('pointermove', (e) => {
      if (!this.editorPainting || (this.screen !== 'atelier' && this.screen !== 'libre')) return;
      paintAt(e as PointerEvent);
    });
    window.addEventListener('pointerup', () => {
      this.editorPainting = false;
    });
    this.ui.addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement | null;
      if (!el || el.dataset.setting === undefined) return;
      const key = el.dataset.setting;
      const value = Math.max(0, Math.min(100, Number(el.value))) / 100;
      if (key === 'music' || key === 'sfx') {
        this.save.settings[key] = value;
        this.audio.applySettings(this.save.settings.music, this.save.settings.sfx);
        const val = this.ui.querySelector(`[data-value-for="${key}"]`);
        if (val) val.textContent = `${Math.round(value * 100)} %`;
        this.saveManager.save(this.save);
      }
    });
    this.ui.addEventListener('change', (e) => {
      const el = e.target as HTMLInputElement | null;
      if (!el) return;
      if (el.dataset.setting === 'sfx') {
        this.audio.playSfx('ui');
      }
      if (el.id === 'import-file') void this.importFile(el);
      if (el.dataset.editor === 'name' && this.editorLevel) {
        this.editorLevel.name = (el.value || 'Niveau sans nom').slice(0, 40);
        this.persistEditor();
      }
      if (el.dataset.editor === 'bpm' && this.editorLevel) {
        const v = Math.round(Number(el.value));
        if (Number.isFinite(v)) this.editorLevel.bpm = Math.max(80, Math.min(190, v));
        this.persistEditor();
        this.renderUI();
      }
      if (el.dataset.editor === 'track' && this.editorLevel) {
        this.editorLevel.trackId = el.value;
        this.persistEditor();
      }
      if (el.dataset.editor === 'world' && this.editorLevel) {
        this.editorLevel.world = Math.max(0, Math.min(WORLDS.length - 1, Number(el.value)));
        this.persistEditor();
        this.renderUI();
      }
      const lv = this.libreLevel;
      if (lv && el.dataset.libre === 'name') {
        lv.name = (el.value || 'Niveau sans nom').slice(0, 40);
        this.persistLibre();
      }
      if (lv && el.dataset.libre === 'bpm') {
        const v = Math.round(Number(el.value));
        if (Number.isFinite(v)) lv.bpm = Math.max(80, Math.min(190, v));
        this.persistLibre();
        this.renderUI();
      }
      if (lv && el.dataset.libre === 'track') {
        lv.trackId = el.value;
        this.persistLibre();
      }
      if (lv && el.dataset.libre === 'world') {
        lv.world = Math.max(0, Math.min(WORLDS.length - 1, Number(el.value)));
        this.persistLibre();
        this.renderUI();
      }
    });
  }

  private frame = (ts: number): void => {
    const raw = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, Number.isFinite(raw) && raw > 0 ? raw : 0.016));
    if (this.screen === 'game' && this.session) {
      this.updateGame(dt);
    } else {
      if (this.screen === 'result' && this.result) {
        // v2.0: 3D result screen — the camera orbits Lumen.
        this.renderer.renderResult(ts, this.themeForScreen(), 96, this.look, this.result.finished);
      } else {
        this.renderer.renderAttractor(ts, this.themeForScreen(), 84, this.look);
        if (this.screen === 'customize') {
          const pc = document.getElementById('portrait-canvas') as HTMLCanvasElement | null;
          if (pc) this.renderer.drawPortrait(pc, this.look, ts);
        }
      }
    }
    requestAnimationFrame(this.frame);
  };

  private themeForScreen(): number {
    switch (this.screen) {
      case 'home':
        return 0;
      case 'campaign':
      case 'levels':
        return this.selectedWorld;
      case 'modes':
        if (this.modesTab === 'daily') return dailySeed(dateKeyUTC()) % 5;
        if (this.modesTab === 'endless') return 4;
        return 3;
      case 'practice': {
        const lvl = getLevel(this.practiceId) ?? levelByIndex(nextLevelIndex(this.save));
        return lvl.world;
      }
      case 'customize':
        return WORLD_PALETTE_THEME[this.save.selected.palette] ?? 0;
      case 'achievements':
        return 2;
      case 'stats':
        return 3;
      case 'settings':
        return 1;
      case 'atelier':
        return this.editorLevel?.world ?? 8;
      case 'libre':
        return this.libreLevel?.world ?? 14;
      case 'result':
        return this.result?.worldId ?? 0;
      default:
        return 0;
    }
  }

  private touchActive(): boolean {
    const mode = this.save.settings.touch;
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    if (typeof window === 'undefined') return false;
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return coarse || (navigator.maxTouchPoints ?? 0) > 0;
  }

  private async ensureAudio(): Promise<void> {
    const ok = await this.audio.ensure();
    if (!ok) return;
    this.audio.applySettings(this.save.settings.music, this.save.settings.sfx);
    if (this.screen === 'game' && this.session) {
      this.audio.playMusic(this.session.trackId, false);
      if (this.session.paused) this.audio.pause();
      else this.audio.resume();
    } else {
      this.audio.playMusic('vestibule', false);
      this.audio.setDuck(this.screen === 'result' ? 0.72 : 1);
    }
  }

  private pulseCurtain(): void {
    const c = document.getElementById('curtain');
    if (!c) return;
    c.classList.remove('pulse');
    void c.offsetWidth;
    c.classList.add('pulse');
  }

  // ─────────────────────────────────────────────────────────── actions

  private async handleAction(action: string, data: DOMStringMap): Promise<void> {
    this.modalRoot.innerHTML = '';
    this.modalOpen = false;
    await this.ensureAudio();
    const id = data.id ?? '';
    const needsEditor = action.startsWith('editor-') || action.startsWith('libre-') || action === 'defi-start';
    const ed = needsEditor ? await this.ensureEditor() : null;
    if (action.startsWith('libre-') && ed) {
      await this.handleLibreAction(action.slice(6), data, ed);
      return;
    }
    switch (action) {
      case 'nav':
        this.audio.playSfx('ui');
        this.go(data.screen as Screen);
        break;
      case 'play':
        this.audio.playSfx('start');
        this.playNext();
        break;
      case 'set-world': {
        this.selectedWorld = Math.max(0, Math.min(WORLDS.length - 1, Number(data.world)));
        this.audio.playSfx('ui');
        this.renderUI();
        break;
      }
      case 'level-filter':
        this.levelFilter = (data.filter as 'all' | Difficulty) ?? 'all';
        this.audio.playSfx('ui');
        this.renderUI();
        break;
      case 'play-level': {
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'campaign', levelId: id });
        break;
      }
      case 'practice-select':
        if (getLevel(id)) {
          this.practiceId = id;
          this.audio.playSfx('ui');
          this.renderUI();
        }
        break;
      case 'practice-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'practice', levelId: this.practiceId });
        break;
      case 'modes-tab':
        this.modesTab = data.tab as ModesTab;
        this.audio.playSfx('ui');
        this.renderUI();
        break;
      case 'modes-tab-go':
        this.modesTab = data.tab as ModesTab;
        this.audio.playSfx('ui');
        this.go('modes');
        break;
      case 'start-mode': {
        const mode = data.mode as GameMode;
        this.audio.playSfx('start');
        await this.startSpec({ mode });
        break;
      }
      case 'timeattack-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'timeattack', levelId: id });
        break;
      case 'challenge-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'challenge', challengeId: id });
        break;
      case 'mirror-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'mirror', levelId: id });
        break;
      case 'boss-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'boss', bossId: id });
        break;
      case 'editor-new': {
        const lv = ed!.newEditorLevel();
        this.save.editorLevels.push(lv);
        this.editorLevel = lv;
        this.editorTool = 'T';
        this.persistEditor();
        this.audio.playSfx('ui');
        this.renderUI();
        break;
      }
      case 'editor-select': {
        const ex = ed!.EXAMPLE_LEVELS.find((l) => l.id === id);
        const saved = this.save.editorLevels.find((l) => l.id === id);
        const lv = saved ?? ex;
        if (lv) {
          this.editorLevel = JSON.parse(JSON.stringify(lv)) as EditorLevel;
          this.audio.playSfx('ui');
          this.renderUI();
        }
        break;
      }
      case 'editor-tool': {
        const t = data.tool as ElemType | 'erase';
        if (ed!.EDITOR_TOOLS.some((x) => x.t === t)) this.editorTool = t;
        this.audio.playSfx('ui');
        this.renderUI();
        break;
      }
      case 'editor-bpm': {
        if (this.editorLevel) {
          this.editorLevel.bpm = Math.max(ed!.EDITOR_BPM_MIN, Math.min(ed!.EDITOR_BPM_MAX, this.editorLevel.bpm + Number(data.delta || 0)));
          this.persistEditor();
          this.renderUI();
        }
        break;
      }
      case 'editor-cols': {
        if (this.editorLevel) {
          const old = this.editorLevel.cols;
          this.editorLevel.cols = Math.max(ed!.EDITOR_COLS_MIN, Math.min(ed!.EDITOR_COLS_MAX, old + Number(data.delta || 0)));
          const keep = this.editorLevel.cols;
          this.editorLevel.elements = this.editorLevel.elements.filter((e) => e.c < keep);
          if (this.editorLevel.cols < old) this.editorLevel.elements.push({ t: 'O', c: keep - 2, r: 0 });
          this.persistEditor();
          this.renderUI();
        }
        break;
      }
      case 'editor-rows': {
        if (this.editorLevel) {
          this.editorLevel.rows = Math.max(ed!.EDITOR_ROWS_MIN, Math.min(ed!.EDITOR_ROWS_MAX, this.editorLevel.rows + Number(data.delta || 0)));
          this.editorLevel.elements = this.editorLevel.elements.filter((e) => e.r < this.editorLevel!.rows);
          this.persistEditor();
          this.renderUI();
        }
        break;
      }
      case 'editor-clear': {
        if (this.editorLevel) {
          this.editorLevel.elements = [{ t: 'O', c: this.editorLevel.cols - 2, r: 0 }];
          this.persistEditor();
          this.renderUI();
        }
        break;
      }
      case 'editor-save': {
        if (this.editorLevel) {
          this.persistEditor();
          this.showToast(`Niveau « ${this.editorLevel.name} » enregistré dans le navigateur.`, 'good', 'check');
          this.renderUI();
        }
        break;
      }
      case 'editor-delete': {
        if (this.editorLevel) {
          const idx = this.save.editorLevels.findIndex((l) => l.id === this.editorLevel!.id);
          if (idx >= 0) this.save.editorLevels.splice(idx, 1);
          this.saveManager.save(this.save);
          this.editorLevel = null;
          this.showToast('Niveau supprimé.', 'info', 'trash');
          this.renderUI();
        }
        break;
      }
      case 'editor-export': {
        const ta = document.getElementById('editor-code') as HTMLTextAreaElement | null;
        if (ta && this.editorLevel) {
          ta.value = ed!.encodeEditorCode(this.editorLevel);
          ta.select();
          try {
            navigator.clipboard?.writeText(ta.value).catch(() => undefined);
          } catch {
            /* clipboard optional */
          }
          commitShare(this.save);
          this.saveManager.save(this.save);
          this.audio.playSfx('unlock');
          this.showToast('Code VLM3- généré et copié (si autorisé).', 'good', 'download');
        }
        break;
      }
      case 'editor-defi': {
        if (!this.editorLevel) this.editorLevel = ed!.EXAMPLE_LEVELS[0];
        const ta = document.getElementById('editor-code') as HTMLTextAreaElement | null;
        const code = ed!.encodeDefiCode(this.editorLevel, 'Moi', 1500);
        if (ta) {
          ta.value = code;
          ta.select();
        }
        try {
          navigator.clipboard?.writeText(code).catch(() => undefined);
        } catch {
          /* clipboard optional */
        }
        commitShare(this.save);
        this.saveManager.save(this.save);
        this.audio.playSfx('unlock');
        this.showToast('Code défi VLM3- copié : ton ami peut le coller dans « Défi d’un ami ».', 'good', 'flame');
        break;
      }
      case 'editor-import': {
        const ta = document.getElementById('editor-code') as HTMLTextAreaElement | null;
        const lv = ta ? ed!.decodeEditorCode(ta.value) : null;
        if (!lv) {
          this.showToast('Code VLM3- ou VLM2- invalide ou illisible.', 'bad', 'info');
          break;
        }
        if (!this.save.editorLevels.some((l) => l.id === lv.id)) this.save.editorLevels.push(lv);
        this.editorLevel = JSON.parse(JSON.stringify(lv)) as EditorLevel;
        this.persistEditor();
        this.audio.playSfx('unlock');
        this.showToast(`Niveau « ${lv.name} » importé.`, 'good', 'upload');
        this.renderUI();
        break;
      }
      case 'editor-test': {
        if (!this.editorLevel) this.editorLevel = ed!.EXAMPLE_LEVELS[0];
        this.persistEditor();
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'editor', levelId: this.editorLevel.id });
        break;
      }
      case 'relais-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'relais' });
        break;
      case 'sprint-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'sprint' });
        break;
      case 'course-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'course' });
        break;
      case 'echo-select':
        if (getLevel(id)) {
          this.echoLevelId = id;
          this.audio.playSfx('ui');
          this.renderUI();
        }
        break;
      case 'echo-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'echo', levelId: this.echoLevelId });
        break;
      case 'defi-start': {
        const ta = document.getElementById('defi-code') as HTMLTextAreaElement | null;
        const parsed = ta ? ed!.decodeDefiCode(ta.value) : null;
        if (!parsed) {
          this.showToast('Code VLM3- invalide ou illisible.', 'bad', 'info');
          break;
        }
        this.pendingDefi = { lv: parsed.level, author: parsed.author, score: parsed.score };
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'defi' });
        break;
      }
      case 'marathon-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'marathon' });
        break;
      case 'duo-select':
        if (getLevel(id)) {
          this.duoLevelId = id;
          this.audio.playSfx('ui');
          this.renderUI();
        }
        break;
      case 'duo-mode':
        this.duoSplit = data.split !== '0';
        this.audio.playSfx('ui');
        this.renderUI();
        break;
      case 'start-duo':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'duo', levelId: this.duoLevelId, split: this.duoSplit });
        break;
      case 'story-lang':
        this.storyLang = data.lang === 'en' ? 'en' : 'fr';
        this.audio.playSfx('ui');
        this.renderUI();
        break;
      case 'museum-tab':
        this.museumTab = (data.tab as 'cosmetics' | 'concepts' | 'tracks' | 'achievements' | 'fragments') ?? 'cosmetics';
        this.audio.playSfx('ui');
        this.renderUI();
        break;
      case 'museum-play':
        if (this.museumMod?.MUSEUM_TRACKS.some((t) => t.id === id)) {
          this.museumTrack = id;
          this.audio.playMusic(id, true);
          this.renderUI();
        }
        break;
      case 'museum-stop':
        this.museumTrack = null;
        this.audio.playMusic('vestibule', false);
        this.renderUI();
        break;
      case 'story-open':
        this.openStoryModal(id);
        break;
      case 'story-read':
        this.openStoryModal(id);
        break;
      case 'pause':
        this.togglePause();
        break;
      case 'resume':
        this.togglePause(false);
        break;
      case 'restart':
        this.audio.playSfx('ui');
        void this.restartSession();
        break;
      case 'to-practice':
        await this.convertToPractice();
        break;
      case 'quit':
        this.quitSession();
        break;
      case 'practice-checkpoint':
        this.manualCheckpoint();
        break;
      case 'practice-slow':
        this.togglePracticeSlow();
        break;
      case 'retry':
        this.audio.playSfx('start');
        void this.retryFromResult();
        break;
      case 'result-next':
        this.audio.playSfx('ui');
        void this.followNext();
        break;
      case 'cosmetic-cat':
        this.cosmeticCat = data.cat as CosmeticCategory;
        this.audio.playSfx('ui');
        this.renderUI();
        break;
      case 'select-cosmetic':
        this.chooseCosmetic(id);
        break;
      case 'setting-toggle':
        if (data.key === 'hints' || data.key === 'shake' || data.key === 'ghost') {
          this.save.settings[data.key] = !this.save.settings[data.key];
          this.settingsChanged();
          this.audio.playSfx('ui');
          this.renderUI();
        }
        break;
      case 'set-touch':
        if (data.value === 'auto' || data.value === 'on' || data.value === 'off') {
          this.save.settings.touch = data.value;
          this.settingsChanged();
          this.audio.playSfx('ui');
          this.renderUI();
        }
        break;
      case 'set-quality':
        if (data.value === 'auto' || data.value === 'high' || data.value === 'low') {
          this.save.settings.quality = data.value;
          this.settingsChanged();
          this.applyQuality();
          this.audio.playSfx('ui');
          this.renderUI();
        }
        break;
      case 'export':
        this.exportSave();
        break;
      case 'reset-ask':
        this.showResetModal();
        break;
      case 'reset-cancel':
        this.hideModal();
        break;
      case 'reset-confirm':
        this.resetSave();
        break;
      default:
        break;
    }
  }

  private settingsChanged(): void {
    this.audio.applySettings(this.save.settings.music, this.save.settings.sfx);
    this.saveManager.save(this.save);
  }

  private showModal(html: string, panelClass = ''): void {
    // No inline stopPropagation here: actions are delegated on document, so the
    // buttons inside the panel must be allowed to bubble up to the click handler.
    this.modalRoot.innerHTML = `<div class="modal-scrim" data-action="reset-cancel"><div class="modal-panel ${panelClass}" role="dialog" aria-modal="true">${html}</div></div>`;
    this.modalOpen = true;
  }

  private hideModal(): void {
    this.modalRoot.innerHTML = '';
    this.modalOpen = false;
    if (this.screen === 'story') this.renderUI();
  }

  /** Open one Récit or Chronique fragment in the reader; opening counts as reading it. */
  private openStoryModal(id: string): void {
    const legacy = STORY_MAP[id];
    if (legacy && !this.storyTextMod) {
      void this.ensureStoryText().then(() => this.openStoryModal(id)).catch(() => undefined);
      return;
    }
    const chron = this.chronicleMod?.CHRONICLE_MAP[id];
    if (!legacy && !chron && !this.chronicleMod && isChronicleFragmentId(id)) {
      void this.ensureChronicle().then(() => this.openStoryModal(id)).catch(() => undefined);
      return;
    }
    const def = legacy ?? (chron && this.chronicleMod ? this.chronicleMod.chronicleAsFragment(chron, this.storyLang) : undefined);
    if (!def) return;
    const ctx = makeContext(this.save);
    if (legacy) {
      if (!unlockedStoryIds(ctx).includes(id)) {
        this.showToast('Ce fragment du Récit est encore scellé.', 'bad', 'lock');
        return;
      }
    } else {
      if (!chronicleIdsUnlocked(ctx.stars, ctx.bossesDefeated).includes(id)) {
        this.showToast(this.storyLang === 'en' ? 'This chronicle fragment is still sealed.' : 'Ce fragment de la Chronique est encore scellé.', 'bad', 'lock');
        return;
      }
    }
    const isNew = markStoryRead(this.save, id);
    if (isNew) {
      this.saveManager.save(this.save);
      this.audio.playSfx('unlock');
    } else {
      this.audio.playSfx('ui');
    }
    this.showModal(
      `
      <span class="eyebrow">${legacy ? `Récit · ${esc(def.chapter)}` : esc(def.chapter)}</span>
      <h2>${esc(def.title)}</h2>
      <p class="story-speaker">${icon('feather', 14)} ${esc(def.speaker)}</p>
      <div class="story-text">${def.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
      <div class="modal-actions">
        <span class="story-count">${this.save.storyRead.length}/${STORY.length + CHRONICLE_TOTAL} fragments lus</span>
        <button class="btn gold" data-action="reset-cancel">${icon('check', 16)} ${this.storyLang === 'en' ? 'Continue' : 'Continuer'}</button>
      </div>
      `,
      'story-panel',
    );
  }

  private showResetModal(): void {
    this.showModal(`
      <span class="eyebrow">Sauvegarde</span>
      <h2>Réinitialiser tout le voyage ?</h2>
      <p>Niveaux, étoiles, fragments, records, succès, cosmétiques et statistiques seront effacés. Cette action est irréversible.</p>
      <div class="modal-actions">
        <button class="btn ghost" data-action="reset-cancel">Annuler</button>
        <button class="btn danger" data-action="reset-confirm">${icon('trash', 16)} Tout effacer</button>
      </div>
    `);
  }

  private resetSave(): void {
    this.hideModal();
    this.save = this.saveManager.reset();
    this.look = lookFromSelected(this.save.selected);
    this.audio.applySettings(this.save.settings.music, this.save.settings.sfx);
    this.applyQuality();
    this.practiceId = 'l01';
    this.selectedWorld = 0;
    this.audio.playSfx('back');
    this.renderUI();
    this.showToast('Sauvegarde réinitialisée. Le rêve commence à nouveau.', 'info', 'spark');
  }

  private exportSave(): void {
    try {
      const text = this.saveManager.exportString(this.save);
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `velum-sauvegarde-${dateKeyUTC()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      this.audio.playSfx('unlock');
      this.showToast('Sauvegarde exportée en JSON.', 'good', 'download');
    } catch {
      this.showToast("L'export a échoué sur ce navigateur.", 'bad', 'info');
    }
  }

  private async importFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = this.saveManager.importString(text);
      this.save = imported;
      this.look = lookFromSelected(this.save.selected);
      this.audio.applySettings(this.save.settings.music, this.save.settings.sfx);
      this.applyQuality();
      const next = levelByIndex(nextLevelIndex(this.save));
      this.practiceId = next.id;
      this.selectedWorld = next.world;
      await this.ensureAudio();
      this.audio.playSfx('unlock');
      this.renderUI();
      this.showToast('Sauvegarde importée avec succès.', 'good', 'upload');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Import impossible.';
      this.showToast(msg, 'bad', 'info');
      input.value = '';
    }
  }

  private showToast(text: string, tone: 'info' | 'good' | 'bad' = 'info', iconName = 'spark'): void {
    while (this.toastRoot.children.length >= 4) this.toastRoot.firstElementChild?.remove();
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.innerHTML = `<span class="toast-ico">${icon(iconName, 16)}</span><span>${esc(text)}</span>`;
    this.toastRoot.appendChild(el);
    window.setTimeout(() => {
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 320);
    }, 3400);
  }

  // ─────────────────────────────────────────────────────────── navigation

  private go(screen: Screen): void {
    this.session = null;
    this.hud = null;
    this.result = null;
    this.input.setEnabled(false);
    this.renderer.setDuoLight(false);
    this.screen = screen;
    this.audio.setDuck(1);
    if (screen === 'museum') {
      if (this.museumTrack) this.museumTrack = null;
      commitMuseumVisit(this.save);
      this.saveManager.save(this.save);
      this.look = lookFromSelected(this.save.selected);
      if (!this.museumMod) {
        void this.ensureMuseum().then(() => {
          if (this.screen === 'museum') this.renderUI();
        }).catch(() => undefined);
      }
    }
    if ((screen === 'customize' || screen === 'achievements' || screen === 'museum') && !this.collectionMod) {
      void this.ensureCollectionText().then(() => {
        if (this.screen === screen) this.renderUI();
      }).catch(() => undefined);
    }
    if ((screen === 'atelier' || screen === 'libre') && !this.editorMod) {
      void this.ensureEditor().then(() => {
        if (this.screen === screen) this.renderUI();
      }).catch(() => undefined);
    }
    if (screen !== 'museum' && this.museumTrack) this.museumTrack = null;
    this.audio.playMusic('vestibule', false);
    this.renderUI();
  }

  private playNext(): void {
    const idx = nextLevelIndex(this.save);
    const level = levelByIndex(idx);
    void this.startSpec({ mode: 'campaign', levelId: level.id });
  }

  // ─────────────────────────────────────────────────────────── sessions

  private async startSpec(spec: RetrySpec): Promise<void> {
    await this.ensureAudio();
    let level: Level | undefined;
    let mode: GameMode = spec.mode;
    let modifiers: EndlessModifier[] = [];
    let timeLimit: number | undefined;
    let lives: number | undefined;
    let challenge: ChallengeDef | undefined;
    let dailyKey: string | undefined;
    let dailyMod: EndlessModifier | undefined;
    let endlessSeed: number | undefined;
    let bossDef: BossDef | undefined;
    let editorLevelId: string | undefined;
    let marathon: MarathonState | undefined;
    let relais: RelaisState | undefined;
    let sprint: SprintState | undefined;
    let duo: DuoState | undefined;
    let epreuveSeed: number | undefined;
    let epreuveWaves: number | undefined;
    let retry: RetrySpec = { ...spec };

    if (mode === 'campaign' || mode === 'practice' || mode === 'timeattack') {
      level = getLevel(spec.levelId ?? '') ?? getLevel(this.practiceId);
      if (!level) {
        this.showToast('Niveau introuvable.', 'bad');
        return;
      }
      if (!isLevelUnlocked(this.save, level.index)) {
        this.showToast('Ce seuil est encore scellé : terminez le niveau précédent.', 'bad', 'lock');
        return;
      }
      if (mode === 'timeattack' && !this.save.levels[level.id]?.completed) {
        // Time Attack needs the level to have been completed at least once.
        this.showToast('Terminez d’abord ce niveau en campagne pour courir contre le temps.', 'bad', 'lock');
        return;
      }
      retry = { mode, levelId: level.id };
    } else if (mode === 'mirror') {
      const base = getLevel(spec.levelId ?? '');
      if (!base) {
        this.showToast('Niveau introuvable.', 'bad');
        return;
      }
      if (!isLevelUnlocked(this.save, base.index)) {
        this.showToast('Ce niveau est encore scellé en campagne.', 'bad', 'lock');
        return;
      }
      level = mirrorLevel(base);
      retry = { mode: 'mirror', levelId: base.id };
    } else if (mode === 'boss') {
      bossDef = getBoss(spec.bossId ?? '');
      if (!bossDef) {
        this.showToast('Gardien introuvable.', 'bad');
        return;
      }
      if (!isBossUnlocked(this.save, bossDef.id)) {
        this.showToast(`Gardien scellé : ${bossDef.unlockHint}.`, 'bad', 'lock');
        return;
      }
      level = bossDef.level;
      retry = { mode: 'boss', bossId: bossDef.id };
    } else if (mode === 'challenge') {
      challenge = CHALLENGES.find((c) => c.id === spec.challengeId);
      if (!challenge) {
        this.showToast('Défi introuvable.', 'bad');
        return;
      }
      if (!isChallengeUnlocked(this.save, challenge)) {
        this.showToast('Défi verrouillé : terminez le niveau associé en campagne.', 'bad', 'lock');
        return;
      }
      level = challengeLevel(challenge);
      modifiers = challenge.modifiers;
      timeLimit = challenge.timeLimit;
      retry = { mode, challengeId: challenge.id };
    } else if (mode === 'daily') {
      dailyKey = dateKeyUTC();
      const built = buildDaily(dailyKey);
      dailyMod = dailyModifier(dailyKey);
      level = built;
      modifiers = [dailyMod];
      retry = { mode };
    } else if (mode === 'endless') {
      endlessSeed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
      level = buildEndless(endlessSeed, 320);
      lives = 3;
      retry = { mode };
    } else if (mode === 'editor') {
      const ed = await this.ensureEditor();
      const lv = (spec.levelId && this.save.libreLevels.find((l) => l.id === spec.levelId))
        || (spec.levelId && this.editorLevel?.id === spec.levelId ? this.editorLevel : null)
        || this.editorLevel || ed.newEditorLevel();
      editorLevelId = lv.id;
      level = ed.editorToLevel(lv);
      retry = { mode: 'editor', levelId: lv.id };
    } else if (mode === 'marathon') {
      const seed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
      const levels = pickMarathonLevels(seed, MARATHON_COUNT);
      marathon = { seed, levels, index: 0, totalTime: 0, deaths: 0 };
      level = levels[0];
      lives = 1;
      retry = { mode: 'marathon' };
    } else if (mode === 'relais') {
      const levels = relaisLevels();
      if (levels.length < RELAIS_COUNT) {
        this.showToast('Relais indisponible.', 'bad');
        return;
      }
      relais = { levels, index: 0, totalTime: 0, deaths: 0 };
      level = levels[0];
      lives = 1;
      retry = { mode: 'relais' };
    } else if (mode === 'sprint') {
      const seed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
      const levels = pickSprintLevelIds(seed, SPRINT_LEVEL_COUNT)
        .map((id) => getLevel(id))
        .filter((l): l is Level => Boolean(l));
      if (levels.length < SPRINT_LEVEL_COUNT) {
        this.showToast('Sprint indisponible.', 'bad');
        return;
      }
      sprint = { seed, roundSeed: seed, rounds: 0, levels, index: 0, totalTime: 0, cleared: 0, deaths: 0 };
      level = levels[0];
      lives = 1;
      timeLimit = sprintTimeLimit(level, 0);
      retry = { mode: 'sprint' };
    } else if (mode === 'course') {
      level = getLevel(COURSE_LEVEL_ID) ?? CAMPAIGN_LEVELS[0];
      retry = { mode: 'course' };
    } else if (mode === 'duo') {
      level = getLevel(spec.levelId ?? this.duoLevelId) ?? CAMPAIGN_LEVELS[0];
      const split = spec.split ?? this.duoSplit;
      duo = createDuo(level, split);
      this.duoLevelId = level.id;
      this.duoSplit = split;
      retry = { mode: 'duo', levelId: level.id, split };
    } else if (mode === 'epreuve') {
      epreuveSeed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
      epreuveWaves = 24;
      level = buildEpreuve(epreuveSeed, epreuveWaves);
      lives = 1;
      retry = { mode: 'epreuve' };
    } else if (mode === 'echo') {
      level = getLevel(spec.levelId ?? this.echoLevelId);
      if (!level) {
        this.showToast('Niveau introuvable.', 'bad');
        return;
      }
      if (!isLevelUnlocked(this.save, level.index)) {
        this.showToast('Ce seuil est encore scellé : terminez le niveau précédent.', 'bad', 'lock');
        return;
      }
      retry = { mode: 'echo', levelId: level.id };
    } else if (mode === 'defi') {
      if (!this.pendingDefi) {
        this.showToast('Colle d’abord un code défi VLM3- dans « Défi d’un ami ».', 'bad', 'info');
        return;
      }
      const ed = await this.ensureEditor();
      level = ed.editorToLevel(this.pendingDefi.lv);
      retry = { mode: 'defi' };
    }

    if (!level) return;
    mode = spec.mode;
    const state = mode === 'duo' && duo ? duo.a : createRun(level, { mode, modifiers, timeLimit, lives });
    const eyebrowMap: Record<GameMode, string> = {
      campaign: `Monde ${WORLDS[level.world].roman} · ${WORLDS[level.world].short}`,
      practice: 'Entraînement',
      timeattack: 'Contre-la-montre',
      endless: 'Mode Endless',
      challenge: 'Défi du Veilleur',
      daily: 'Rituel du jour',
      mirror: `Mode Miroir · Monde ${WORLDS[level.world].roman} · ${WORLDS[level.world].short}`,
      boss: bossDef?.id === 'boss4' ? 'Gardienne des Profondeurs · La Mer Sans Fond' : bossDef?.id === 'boss5' ? "Gardien de l'Horloge Inverse · L'Horloge Inverse" : bossDef?.id === 'boss6' ? 'Gardien des Fondations · Les Fondations' : bossDef?.id === 'boss7' ? 'Gardienne des Serres · Les Serres de Verre' : bossDef?.id === 'boss8' ? 'Gardien des Aiguilles · Les Aiguilles' : bossDef?.id === 'boss9' ? 'Gardien des Échos · Les Échos' : bossDef?.id === 'boss10' ? 'Gardien des Marées · Les Marées' : bossDef?.id === 'boss11' ? 'Gardien des Cristaux · Les Cristaux' : 'Gardien des Heures · Théâtre des Heures',
      editor: editorLevelId && this.save.libreLevels.some((l) => l.id === editorLevelId) ? `Atelier libre · ${WORLDS[level.world]?.name ?? ''}` : `Atelier · ${WORLDS[level.world]?.name ?? ''}`,
      marathon: `Marathon · Niveau 1/${MARATHON_COUNT} · ${WORLDS[level.world].roman}`,
      relais: `Relais · Niveau 1/${RELAIS_COUNT} · ${WORLDS[level.world].roman}`,
      duo: duo && duo.split ? 'Duo local · Écran partagé' : 'Duo local · Même écran',
      epreuve: "L'Épreuve · Arène sans fin",
      echo: `Mode Écho · ${WORLDS[level.world].roman} · ${WORLDS[level.world].short}`,
      defi: `Défi d’un ami · ${this.pendingDefi?.author ?? 'Ami'}`,
      sprint: `Sprint des aiguilles · Tour 1 · Niveau 1/${SPRINT_LEVEL_COUNT} · chrono ×${sprintChronoMult(0).toFixed(2)}`,
      course: `Course aux échos · ${WORLDS[level.world].roman} · ${WORLDS[level.world].short}`,
    };
    const titleMap: Record<GameMode, string> = {
      campaign: level.name,
      practice: `${level.name} · libre`,
      timeattack: level.name,
      endless: 'La Course sans Fin',
      challenge: challenge?.name ?? 'Défi',
      daily: `Journal du ${dailyKey}`,
      mirror: `${level.name} · miroir`,
      boss: bossDef?.name ?? level.name,
      editor: level.name,
      marathon: level.name,
      relais: level.name,
      duo: level.name,
      epreuve: "L'Épreuve",
      echo: `${level.name} · écho`,
      defi: level.name,
      sprint: level.name,
      course: `${level.name} · course`,
    };

    // v2.1 Mode Fantome: local save only. Campaign and time attack replay the best run if the option is on.
    const ghostRec = this.save.levels[level.id]?.ghost ?? null;
    const courseGhost = mode === 'course' ? (this.save.course?.bestGhost ?? null) : null;
    const ghost: GhostData | null = mode === 'course' ? courseGhost : mode === 'echo' ? ghostRec : this.save.settings.ghost && (mode === 'campaign' || mode === 'timeattack') ? ghostRec : null;
    this.result = null;
    this.session = {
      mode,
      state,
      level,
      look: this.look,
      challenge,
      dailyKey,
      dailyModifier: dailyMod,
      boss: bossDef,
      ghost,
      retry,
      trackId: level.trackId,
      paused: false,
      ending: 'none',
      endingTimer: 0,
      acc: 0,
      hintIndex: -2,
      endlessSeed,
      endlessTarget: 320,
      editorLevelId,
      marathon,
      relais,
      sprint,
      duo,
      epreuveSeed,
      epreuveWaves,
      eyebrow: eyebrowMap[mode],
      hudTitle: titleMap[mode],
      echoGhostTime: mode === 'echo' ? ghostRec?.time ?? null : undefined,
      defi: mode === 'defi' && this.pendingDefi ? { author: this.pendingDefi.author, score: this.pendingDefi.score } : undefined,
    };
    this.screen = 'game';
    this.renderGameUI(this.session);
    this.input.clearQueues();
    this.input.setDuoMode(mode === 'duo');
    this.input.setLaneMode(level.lanes === 3);
    this.input.setEnabled(true);
    this.renderer.setDuoLight(mode === 'duo');
    this.renderer.resetRun(state);
    this.audio.setDuck(1);
    this.audio.playMusic(level.trackId, true);
    this.pulseCurtain();
  }

  private commitAbandoned(s: Session): void {
    if (s.mode === 'practice') return;
    const res = computeResult(s.state);
    this.commitNonFinished(s, res);
    this.saveManager.save(this.save);
    this.look = lookFromSelected(this.save.selected);
  }

  private commitNonFinished(s: Session, res: RunResult): void {
    if (s.mode === 'campaign') commitCampaign(this.save, s.level, s.state, res);
    else if (s.mode === 'mirror') commitMirror(this.save, s.level, s.state, res);
    else if (s.mode === 'boss' && s.boss) commitBoss(this.save, s.boss.id, s.state, res);
    else if (s.mode === 'timeattack') commitTimeAttack(this.save, s.level, s.state, res);
    else if (s.mode === 'challenge' && s.challenge) commitChallenge(this.save, s.challenge, s.state, res);
    else if (s.mode === 'daily' && s.dailyKey) commitDaily(this.save, s.dailyKey, s.state, res);
    else if (s.mode === 'endless') commitEndless(this.save, s.state, res);
    else if (s.mode === 'editor') {
      if (s.editorLevelId && (this.save.editorLevels.some((l) => l.id === s.editorLevelId) || this.save.libreLevels.some((l) => l.id === s.editorLevelId))) {
        commitEditorPlay(this.save, s.editorLevelId, s.state, res);
      } else {
        this.save.stats.editorTries += 1;
      }
    } else if (s.mode === 'marathon') {
      if (res.finished && s.marathon) {
        const total = { ...res, time: s.marathon.totalTime + res.time };
        commitMarathon(this.save, s.marathon.seed, s.state, total);
      }
    } else if (s.mode === 'duo' && s.duo) {
      commitDuo(this.save, s.duo.a, s.duo.rescues, false);
    } else if (s.mode === 'epreuve' && s.epreuveSeed !== undefined) {
      commitEpreuve(this.save, s.epreuveSeed, s.state, res, epreuveWaveReached(s.state));
    } else if (s.mode === 'relais' && s.relais) {
      commitRelais(this.save, s.state, res, s.relais.index + (res.finished ? 1 : 0));
    } else if (s.mode === 'sprint' && s.sprint) {
      const totalTime = Math.round((s.sprint.totalTime + res.time) * 100) / 100;
      commitSprint(this.save, s.sprint.seed, s.state, { ...res, time: totalTime, deaths: s.sprint.deaths + res.deaths }, s.sprint.rounds, s.sprint.cleared, totalTime);
    }
  }

  private async restartSession(): Promise<void> {
    const s = this.session;
    if (!s) return;
    this.commitAbandoned(s);
    this.session = null;
    this.input.setEnabled(false);
    await this.startSpec(s.retry);
  }

  private async convertToPractice(): Promise<void> {
    const s = this.session;
    if (!s || s.level.generated || s.mode === 'mirror' || s.mode === 'boss' || s.mode === 'marathon' || s.mode === 'editor' || s.mode === 'duo' || s.mode === 'epreuve' || s.mode === 'relais' || s.mode === 'sprint' || s.mode === 'course') return;
    const levelId = s.level.id;
    this.commitAbandoned(s);
    this.audio.setDuck(1);
    this.audio.resume();
    this.practiceId = levelId;
    this.session = null;
    this.input.setEnabled(false);
    await this.startSpec({ mode: 'practice', levelId });
  }

  private quitSession(): void {
    const s = this.session;
    if (!s) return;
    this.commitAbandoned(s);
    const dest: Screen = s.mode === 'campaign' ? 'campaign' : s.mode === 'practice' ? 'practice' : s.mode === 'editor' ? (s.editorLevelId && this.save.libreLevels.some((l) => l.id === s.editorLevelId) ? 'libre' : 'atelier') : 'modes';
    if (s.mode === 'timeattack') this.modesTab = 'timeattack';
    else if (s.mode === 'challenge') this.modesTab = 'challenge';
    else if (s.mode === 'daily') this.modesTab = 'daily';
    else if (s.mode === 'endless') this.modesTab = 'endless';
    else if (s.mode === 'mirror') this.modesTab = 'mirror';
    else if (s.mode === 'boss') this.modesTab = 'boss';
    else if (s.mode === 'marathon') this.modesTab = 'marathon';
    else if (s.mode === 'duo') this.modesTab = 'duo';
    else if (s.mode === 'epreuve') this.modesTab = 'epreuve';
    else if (s.mode === 'relais') this.modesTab = 'relais';
    else if (s.mode === 'echo') this.modesTab = 'echo';
    else if (s.mode === 'course') this.modesTab = 'course';
    else if (s.mode === 'defi') this.modesTab = 'defi';
    else if (s.mode === 'sprint') this.modesTab = 'sprint';
    this.renderer.setDuoLight(false);
    this.audio.setDuck(1);
    this.audio.resume();
    this.go(dest);
  }

  private onPauseKey(): void {
    if (this.screen === 'game' && this.session && this.session.ending === 'none') this.togglePause();
  }

  private onRestartKey(): void {
    if (this.screen === 'game' && this.session && !this.session.paused && this.session.ending === 'none' && this.session.mode !== 'practice') {
      void this.restartSession();
    }
  }

  private onCheckpointKey(): void {
    if (this.screen === 'game' && this.session && this.session.mode === 'practice' && !this.session.paused && this.session.ending === 'none') {
      this.manualCheckpoint();
    }
  }

  private togglePause(force?: boolean): void {
    const s = this.session;
    if (!s || s.ending !== 'none') return;
    const next = force ?? !s.paused;
    if (next === s.paused) return;
    s.paused = next;
    s.state.paused = next;
    this.input.clearQueues();
    const overlay = this.hud?.pauseOverlay;
    if (overlay) {
      overlay.classList.toggle('open', next);
      overlay.setAttribute('aria-hidden', next ? 'false' : 'true');
    }
    if (next) {
      this.audio.pause();
    } else {
      this.audio.resume();
      s.acc = 0;
    }
    this.audio.playSfx('ui');
  }

  private manualCheckpoint(): void {
    const s = this.session;
    if (!s || s.mode !== 'practice' || s.paused || s.state.dead) return;
    setPracticeCheckpoint(s.state);
    this.consumeEvents(s, drainEvents(s.state));
  }

  private togglePracticeSlow(): void {
    const s = this.session;
    if (!s || s.mode !== 'practice') return;
    s.state.practiceSlow = !s.state.practiceSlow;
    this.audio.playSfx('ui');
    if (this.hud?.slowBtn) {
      this.hud.slowBtn.classList.toggle('active', s.state.practiceSlow);
      this.hud.slowBtn.setAttribute('aria-pressed', s.state.practiceSlow ? 'true' : 'false');
    }
    this.ui.querySelectorAll<HTMLElement>('.practice-bar [data-action="practice-slow"], .touch-ui [data-action="practice-slow"]').forEach((b) => {
      b.classList.toggle('active', s.state.practiceSlow);
      b.setAttribute('aria-pressed', s.state.practiceSlow ? 'true' : 'false');
    });
    this.showHintToast(s.state.practiceSlow ? 'Ralenti activé (×0,65).' : 'Ralenti désactivé.');
  }

  private showHintToast(text: string): void {
    if (this.hud?.cpNote) this.hud.cpNote.textContent = text;
  }

  private async retryFromResult(): Promise<void> {
    const spec = this.result?.retry;
    if (!spec) return;
    await this.startSpec(spec);
  }

  private async followNext(): Promise<void> {
    const next = this.result?.next;
    if (!next) {
      this.go('home');
      return;
    }
    if (next.act === 'level' && next.id) {
      await this.startSpec({ mode: 'campaign', levelId: next.id });
    } else if (next.act === 'campaign') {
      this.go('campaign');
    } else if (next.act === 'practice') {
      this.go('practice');
    } else if (next.act === 'challenge' && next.id) {
      await this.startSpec({ mode: 'challenge', challengeId: next.id });
    } else if (next.act === 'mirror' && next.id) {
      await this.startSpec({ mode: 'mirror', levelId: next.id });
    } else if (next.act === 'boss' && next.id) {
      await this.startSpec({ mode: 'boss', bossId: next.id });
    } else if (next.act === 'atelier') {
      this.go('atelier');
    } else if (next.act === 'libre') {
      this.go('libre');
    } else if (next.act === 'marathon') {
      await this.startSpec({ mode: 'marathon' });
    } else if (next.act === 'duo') {
      await this.startSpec({ mode: 'duo', levelId: this.duoLevelId, split: this.duoSplit });
    } else if (next.act === 'epreuve') {
      await this.startSpec({ mode: 'epreuve' });
    } else if (next.act === 'museum') {
      this.go('museum');
    } else if (next.act === 'modes') {
      this.modesTab = next.tab ?? this.modesTab;
      this.go('modes');
    }
  }

  private chooseCosmetic(id: string): void {
    const def = COSMETIC_MAP[id];
    if (!def || def.category !== this.cosmeticCat) return;
    const ctx = makeContext(this.save);
    if (!def.unlocked(ctx)) {
      this.showToast(`Verrouillé : ${def.requirement}`, 'bad', 'lock');
      return;
    }
    this.save.selected[def.category] = def.id;
    this.look = lookFromSelected(this.save.selected);
    this.saveManager.save(this.save);
    this.audio.playSfx('phase');
    this.renderUI();
  }

  // ─────────────────────────────────────────────────────────── game loop

  private updateGame(dt: number): void {
    const s = this.session;
    if (!s) return;
    const st = s.state;
    if (s.mode === 'duo' && s.duo) {
      this.updateDuo(s, dt);
      return;
    }

    const ghostPose = s.ghost && (s.mode === 'course' || this.save.settings.ghost || s.mode === 'echo') ? ghostPoseAt(s.ghost, st.realTime - (s.mode === 'echo' ? ECHO_DELAY_MODE : 0)) : null;
    if (s.paused) {
      this.renderer.renderGame(st, s.look, dt, ghostPose);
      return;
    }

    if (s.ending !== 'none') {
      s.endingTimer -= dt;
      this.renderer.renderGame(st, s.look, dt, ghostPose);
      this.updateHud();
      if (s.endingTimer <= 0) this.finishSession();
      return;
    }

    s.acc += dt;
    let steps = 0;
    while (s.acc >= TICK && steps < 10 && s.ending === 'none') {
      const frame = this.input.consumeFrame();
      stepRun(st, frame, TICK);
      const events = drainEvents(st);
      if (events.length > 0) this.consumeEvents(s, events);
      this.checkForEnding(s);
      s.acc -= TICK;
      steps++;
    }
    if (steps >= 10) s.acc = 0;

    this.renderer.renderGame(st, s.look, dt, ghostPose);
    this.updateHud();
  }

  /** v2.3 Duo frame: two input frames per tick, shared lives, mid-air rescues, split or co-op rendering. */
  private updateDuo(s: Session, dt: number): void {
    const duo = s.duo!;
    const lookB = this.duoLookB(s.look);
    if (s.paused) {
      this.renderer.renderDuo(duo.a, s.look, duo.b, lookB, dt, duo.split);
      return;
    }
    if (s.ending !== 'none') {
      s.endingTimer -= dt;
      this.renderer.renderDuo(duo.a, s.look, duo.b, lookB, dt, duo.split);
      this.updateHud();
      if (s.endingTimer <= 0) {
        this.renderer.setDuoLight(false);
        this.finishSession();
      }
      return;
    }
    s.acc += dt;
    let steps = 0;
    while (s.acc >= TICK && steps < 10 && s.ending === 'none') {
      const [fa, fb] = this.input.consumeDuoFrames();
      stepDuo(duo, duoFrameFor(duo.a, fa), duoFrameFor(duo.b, fb), TICK);
      const evA = drainEvents(duo.a);
      const evB = drainEvents(duo.b);
      if (evA.length > 0) this.consumeEvents(s, evA);
      if (evB.length > 0) this.renderer.handleEvents(evB, duo.b, lookB);
      for (const ev of duo.events) {
        if (ev === 'rescue') {
          this.audio.playSfx('checkpoint');
          s.hintIndex = -2;
        } else if (ev === 'life') {
          this.audio.playSfx('death');
        } else if (ev === 'finish') {
          s.ending = 'finish';
          s.endingTimer = 0.95;
          this.input.clearQueues();
          this.input.setEnabled(false);
          this.audio.setDuck(0.55);
        } else if (ev === 'over') {
          s.ending = 'lost';
          s.endingTimer = 0.9;
          this.input.clearQueues();
          this.input.setEnabled(false);
          this.audio.setDuck(0.6);
        }
      }
      s.state = duo.a;
      s.acc -= TICK;
      steps++;
    }
    if (steps >= 10) s.acc = 0;
    this.renderer.renderDuo(duo.a, s.look, duo.b, lookB, dt, duo.split);
    this.updateHud();
  }

  /** Player 2 gets its own colour pair so the two Lumens read clearly at a glance. */
  private duoLookB(base: RenderLook): RenderLook {
    return { ...base, skinId: 'duo', core: '#eaf8ff', glow: '#63cfff', accent: '#ffd68a', trailId: 'eau', trailA: '#c8f4ff', trailB: '#4fc8f0', particlesId: 'lucioles' };
  }

  private consumeEvents(s: Session, events: string[]): void {
    this.renderer.handleEvents(events, s.state, s.look);
    for (const ev of events) {
      const sfx = SFX_BY_EVENT[ev];
      if (sfx) this.audio.playSfx(sfx);
    }
  }

  private checkForEnding(s: Session): void {
    const st = s.state;
    if (s.ending !== 'none') return;

    if (st.finished) {
      if (s.mode === 'relais' && s.relais && s.relais.index + 1 < s.relais.levels.length) {
        // Relais: next of the five fixed levels, one shared life, total chrono.
        s.relais.totalTime += st.realTime;
        s.relais.index += 1;
        const nextLevel = s.relais.levels[s.relais.index];
        const nextState = createRun(nextLevel, { mode: 'relais', lives: 1 });
        s.level = nextLevel;
        s.state = nextState;
        s.eyebrow = `Relais · Niveau ${s.relais.index + 1}/${RELAIS_COUNT} · ${WORLDS[nextLevel.world].roman}`;
        s.hudTitle = nextLevel.name;
        s.trackId = nextLevel.trackId;
        s.ghost = null;
        s.hintIndex = -2;
        s.acc = 0;
        this.renderer.resetRun(nextState);
        this.input.clearQueues();
        this.input.setLaneMode(nextLevel.lanes === 3);
        this.audio.playMusic(nextLevel.trackId, true);
        return;
      }
      if (s.mode === 'sprint' && s.sprint) {
        // Sprint des aiguilles: next drawn level, or new round with a tighter chrono.
        s.sprint.totalTime += st.realTime;
        s.sprint.cleared += 1;
        if (s.sprint.index + 1 < SPRINT_LEVEL_COUNT) {
          s.sprint.index += 1;
        } else {
          s.sprint.rounds += 1;
          s.sprint.index = 0;
          s.sprint.roundSeed = nextSprintSeed(s.sprint.roundSeed);
          const drawn = pickSprintLevelIds(s.sprint.roundSeed, SPRINT_LEVEL_COUNT)
            .map((id) => getLevel(id))
            .filter((l): l is Level => Boolean(l));
          if (drawn.length === SPRINT_LEVEL_COUNT) s.sprint.levels = drawn;
        }
        const nextLevel = s.sprint.levels[s.sprint.index];
        const nextState = createRun(nextLevel, { mode: 'sprint', lives: 1, timeLimit: sprintTimeLimit(nextLevel, s.sprint.rounds) });
        s.level = nextLevel;
        s.state = nextState;
        s.eyebrow = `Sprint des aiguilles · Tour ${s.sprint.rounds + 1} · Niveau ${s.sprint.index + 1}/${SPRINT_LEVEL_COUNT} · chrono ×${sprintChronoMult(s.sprint.rounds).toFixed(2)}`;
        s.hudTitle = nextLevel.name;
        s.trackId = nextLevel.trackId;
        s.ghost = null;
        s.hintIndex = -2;
        s.acc = 0;
        this.renderer.resetRun(nextState);
        this.input.clearQueues();
        this.input.setLaneMode(nextLevel.lanes === 3);
        this.audio.playMusic(nextLevel.trackId, true);
        return;
      }
      if (s.mode === 'marathon' && s.marathon && s.marathon.index + 1 < s.marathon.levels.length) {
        // Marathon: chain straight into the next drawn level, one life, total chrono.
        s.marathon.totalTime += st.realTime;
        s.marathon.index += 1;
        const nextLevel = s.marathon.levels[s.marathon.index];
        const nextState = createRun(nextLevel, { mode: 'marathon', lives: 1 });
        s.level = nextLevel;
        s.state = nextState;
        s.eyebrow = `Marathon · Niveau ${s.marathon.index + 1}/${MARATHON_COUNT} · ${WORLDS[nextLevel.world].roman}`;
        s.hudTitle = nextLevel.name;
        s.trackId = nextLevel.trackId;
        s.ghost = null;
        s.hintIndex = -2;
        s.acc = 0;
        this.renderer.resetRun(nextState);
        this.input.clearQueues();
        this.input.setLaneMode(nextLevel.lanes === 3);
        this.audio.playMusic(nextLevel.trackId, true);
        return;
      }
      s.ending = 'finish';
      s.endingTimer = 0.95;
      this.input.clearQueues();
      this.input.setEnabled(false);
      this.audio.setDuck(0.55);
      return;
    }
    if (isRunOver(st)) {
      s.ending = 'lost';
      s.endingTimer = 0.9;
      this.input.clearQueues();
      this.input.setEnabled(false);
      this.audio.setDuck(0.6);
      return;
    }
    if (st.dead && st.deathCause === 'Temps écoulé' && st.options.timeLimit) {
      s.ending = 'failed';
      s.endingTimer = 0.5;
      this.input.clearQueues();
      this.input.setEnabled(false);
      this.audio.setDuck(0.6);
      return;
    }
    // L'Épreuve: the arena extends by 30 waves while the runner stays alive.
    if (s.mode === 'epreuve' && s.epreuveSeed !== undefined && !st.dead) {
      const level = st.level;
      if (st.player.x > level.finishX - 26 * level.beatPx) {
        s.epreuveWaves = (s.epreuveWaves ?? 24) + 30;
        st.level = buildEpreuve(s.epreuveSeed, s.epreuveWaves);
      }
    }
    // Endless: seamlessly extend the course when approaching the end.
    if (s.mode === 'endless' && s.endlessSeed !== undefined && !st.dead) {
      const level = st.level;
      if (st.player.x > level.finishX - 26 * level.beatPx) {
        s.endlessTarget = (s.endlessTarget ?? 320) + 280;
        st.level = buildEndless(s.endlessSeed, s.endlessTarget);
      }
    }
  }

  private finishSession(): void {
    const s = this.session;
    if (!s) return;
    const st = s.state;
    const level = st.level;
    const res = computeResult(st);
    const world = themeForWorld(level.world);
    let sync: SyncResult = { newAchievements: [], newCosmetics: [] };
    let newRecord = false;
    let improved = false;
    let starsGained = 0;
    let newShards = 0;
    let score = res.score;
    let stars = 0;

    let badgeMain = '✓';
    let badgeSub = 'Seuil';
    let badgeColor = '#8fe3c0';
    let cells: ResultCell[] = [];
    let note = '';
    let ghostBeat = false;
    let title = 'Seuil franchi';
    let next: NextSpec = { label: 'Retour aux modes', act: 'modes', tab: 'daily' };

    if (s.mode === 'campaign') {
      const prevGhost = this.save.levels[level.id]?.ghost ?? null;
      ghostBeat = Boolean(res.finished && prevGhost && res.time < prevGhost.time - 1e-6);
      const outcome = commitCampaign(this.save, level, st, res);
      sync = outcome.sync;
      newRecord = outcome.newRecord;
      improved = outcome.improved;
      starsGained = outcome.starsGained;
      newShards = outcome.newShards;
      stars = res.stars;
      const rec = this.save.levels[level.id];
      const rankColors: Record<string, string> = { S: '#ffd36a', A: '#8fe3c0', B: '#8cc8ff', C: '#d7c8ee' };
      badgeMain = res.rank;
      badgeSub = 'Rang';
      badgeColor = rankColors[res.rank] ?? '#ffd36a';
      title = 'Seuil franchi';
      cells = [
        { label: 'Score', value: displayScore(score), hint: `Meilleur : ${displayScore(rec.bestScore)}` },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Temps', value: displayTime(res.time), hint: `Seuil d'or : ${displayTime(level.parTime)}` },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Chutes', value: String(res.deaths) },
        { label: 'Combo max', value: `×${res.maxCombo}` },
      ];
      note = `Meilleur temps : ${displayTime(rec.bestTime)} · Meilleur score : ${displayScore(rec.bestScore)} · Réussites : ${rec.completions}${ghostBeat ? ' · Fantôme battu !' : ''}`;
      const nextLevel = level.index + 1 < CAMPAIGN_LEVELS.length ? CAMPAIGN_LEVELS[level.index + 1] : null;
      next = nextLevel ? { label: 'Niveau suivant', act: 'level', id: nextLevel.id } : { label: 'Retour à la carte', act: 'campaign' };
    } else if (s.mode === 'timeattack') {
      const prevGhost = this.save.levels[level.id]?.ghost ?? null;
      ghostBeat = Boolean(res.finished && prevGhost && res.time < prevGhost.time - 1e-6);
      const outcome = commitTimeAttack(this.save, level, st, res);
      sync = outcome.sync;
      newRecord = outcome.beatRecord;
      const medal = outcome.medal;
      stars = 0;
      badgeMain = res.finished ? MEDAL_LABEL[medal] : '—';
      badgeSub = 'Médaille';
      badgeColor = MEDAL_COLOR[medal];
      title = res.finished ? 'Temps inscrit' : 'Course interrompue';
      const rec = this.save.timeAttack[level.id];
      cells = [
        { label: 'Temps', value: displayTime(res.time), hint: `Seuil d'or : ${displayTime(level.parTime)}` },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Chutes', value: String(res.deaths) },
        { label: 'Combo max', value: `×${res.maxCombo}` },
        { label: 'Record personnel', value: displayTime(rec?.bestTime ?? null) },
      ];
      note = `Médailles : Or ≤ ${displayTime(level.parTime)} · Argent ≤ ${displayTime(level.parTime * 1.15 + 0.4)} · Bronze au-delà. La Chronostase est scellée.${ghostBeat ? ' Fantôme battu !' : ''}`;
      next = { label: 'Retour aux modes', act: 'modes', tab: 'timeattack' };
    } else if (s.mode === 'challenge' && s.challenge) {
      const outcome = commitChallenge(this.save, s.challenge, st, res);
      sync = outcome.sync;
      newRecord = outcome.newRecord;
      badgeMain = res.finished ? '✓' : '✕';
      badgeSub = 'Contrat';
      badgeColor = res.finished ? '#ffd36a' : '#ff8f7a';
      title = res.finished ? 'Défi réussi' : 'Le seuil s’est refermé';
      const crec = this.save.challenges[s.challenge.id];
      cells = [
        { label: 'Temps', value: displayTime(res.time), hint: s.challenge.timeLimit ? `Limite : ${displayTime(s.challenge.timeLimit)}` : undefined },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Chutes', value: String(res.deaths) },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Meilleur temps', value: displayTime(crec?.bestTime ?? null) },
        { label: 'Statut', value: crec?.completed ? 'Réussi' : 'À reprendre' },
      ];
      note = `Contrat : ${s.challenge.modifiers.map((m) => MODIFIER_LABEL[m]).join(' · ')}${s.challenge.timeLimit ? ` · Limite ${displayTime(s.challenge.timeLimit)}` : ''}.`;
      const idx = CHALLENGES.findIndex((c) => c.id === s.challenge!.id);
      const following = CHALLENGES[idx + 1];
      next = following && isChallengeUnlocked(this.save, following) ? { label: 'Défi suivant', act: 'challenge', id: following.id } : { label: 'Retour aux défis', act: 'modes', tab: 'challenge' };
    } else if (s.mode === 'daily' && s.dailyKey) {
      const outcome = commitDaily(this.save, s.dailyKey, st, res);
      sync = outcome.sync;
      newRecord = outcome.newRecord;
      badgeMain = res.finished ? '✓' : '✕';
      badgeSub = 'Rituel';
      badgeColor = res.finished ? '#8cc8ff' : '#ff8f7a';
      title = res.finished ? 'Rituel accompli' : 'Le jour se referme';
      const drec = this.save.daily[s.dailyKey];
      const streak = dailyStreakFrom(this.save);
      cells = [
        { label: 'Temps', value: displayTime(res.time) },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Chutes', value: String(res.deaths) },
        { label: 'Meilleur score du jour', value: displayScore(drec?.score ?? res.score) },
        { label: 'Série en cours', value: `${streak} jour${streak > 1 ? 's' : ''}` },
      ];
      note = `Contrainte du jour : ${MODIFIER_LABEL[s.dailyModifier ?? 'none']} — ${MODIFIER_HELP[s.dailyModifier ?? 'none']}`;
      next = { label: 'Retour aux modes', act: 'modes', tab: 'daily' };
    } else if (s.mode === 'endless') {
      const outcome = commitEndless(this.save, st, res);
      sync = outcome.sync;
      newRecord = outcome.newRecord;
      score = outcome.score;
      const tier = outcome.tier;
      badgeMain = ['I', 'II', 'III', 'IV', 'V'][tier] ?? 'I';
      badgeSub = 'Palier';
      badgeColor = ENDLESS_TIER_ACCENTS[tier] ?? '#ffc65c';
      title = 'La course s’achève';
      cells = [
        { label: 'Distance', value: displayDistance(outcome.distance), hint: `Record : ${displayDistance(this.save.endless.bestDistance)}` },
        { label: 'Score', value: displayScore(outcome.score), hint: `Record : ${displayScore(this.save.endless.bestScore)}` },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Combo max', value: `×${res.maxCombo}` },
        { label: 'Palier atteint', value: TIER_NAMES[tier] ?? TIER_NAMES[0] },
      ];
      note = s.ending === 'finish' ? 'Vous avez franchi la course !' : 'Trois souffles épuisés. Le Zénith se souvient de chaque foulée.';
      next = { label: 'Retour aux modes', act: 'modes', tab: 'endless' };
    } else if (s.mode === 'mirror') {
      const outcome = commitMirror(this.save, level, st, res);
      sync = outcome.sync;
      newRecord = outcome.newRecord;
      improved = outcome.improved;
      starsGained = outcome.starsGained;
      newShards = outcome.newShards;
      stars = res.stars;
      const rec = this.save.mirror[level.id];
      const rankColors: Record<string, string> = { S: '#ffd36a', A: '#8fe3c0', B: '#8cc8ff', C: '#d7c8ee' };
      badgeMain = res.rank;
      badgeSub = 'Miroir';
      badgeColor = rankColors[res.rank] ?? '#9ad7ff';
      title = res.finished ? 'Reflet franchi' : 'Le miroir se referme';
      cells = [
        { label: 'Score', value: displayScore(score), hint: `Meilleur miroir : ${displayScore(rec?.bestScore ?? 0)}` },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Temps', value: displayTime(res.time), hint: `Seuil d'or : ${displayTime(level.parTime)}` },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Chutes', value: String(res.deaths) },
        { label: 'Combo max', value: `×${res.maxCombo}` },
      ];
      note = `Mode Miroir : décor et obstacles réfléchis, même musique. Meilleur temps miroir : ${displayTime(rec?.bestTime ?? null)} · Réussites : ${rec?.completions ?? 0}`;
      const nextLevel = level.index + 1 < CAMPAIGN_LEVELS.length ? CAMPAIGN_LEVELS[level.index + 1] : null;
      next = nextLevel && isLevelUnlocked(this.save, nextLevel.index)
        ? { label: 'Niveau miroir suivant', act: 'mirror', id: nextLevel.id }
        : { label: 'Retour aux modes', act: 'modes', tab: 'mirror' };
    } else if (s.mode === 'boss' && s.boss) {
      const outcome = commitBoss(this.save, s.boss.id, st, res);
      sync = outcome.sync;
      newRecord = outcome.firstDefeat;
      badgeMain = res.finished ? '✦' : '—';
      badgeSub = 'Gardien';
      badgeColor = s.boss.accent;
      title = res.finished ? 'Gardien vaincu' : 'Le rideau retombe';
      const rec = this.save.bosses[s.boss.id];
      const phases = level.boss?.phases ?? [];
      const phaseLabel = phases[Math.min(st.bossPhase, Math.max(0, phases.length - 1))]?.label ?? '—';
      cells = [
        { label: 'Paliers brisés', value: `${Math.max(0, 3 - st.bossHp)}/3`, hint: st.bossHp > 0 ? `Phase en cours : ${phaseLabel}` : 'Les trois sceaux sont brisés' },
        { label: 'Temps', value: displayTime(res.time), hint: `Meilleur temps : ${displayTime(rec?.bestTime ?? null)}` },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Chutes', value: String(res.deaths), hint: 'Chaque chute relance la phase en cours' },
        { label: 'Phase atteinte', value: phaseLabel },
        { label: 'Combo max', value: `×${res.maxCombo}` },
      ];
      note = `${s.boss.name} — ${s.boss.epithet}. Trois paliers de santé ; chaque chute relance au début de la phase en cours.`;
      const nextBoss = BOSSES.find((b) => b.order === s.boss!.order + 1);
      next = nextBoss && isBossUnlocked(this.save, nextBoss.id)
        ? { label: 'Gardien suivant', act: 'boss', id: nextBoss.id }
        : { label: 'Retour aux Gardiens', act: 'modes', tab: 'boss' };
    } else if (s.mode === 'editor') {
      const savedLibre = s.editorLevelId ? this.save.libreLevels.find((l) => l.id === s.editorLevelId) : undefined;
      const saved = (s.editorLevelId ? this.save.editorLevels.find((l) => l.id === s.editorLevelId) : undefined) ?? savedLibre;
      const libreRun = Boolean(savedLibre);
      const outcome = saved && s.editorLevelId ? commitEditorPlay(this.save, s.editorLevelId, st, res) : null;
      if (outcome) {
        sync = outcome.sync;
        newRecord = outcome.newRecord;
      } else {
        this.save.stats.editorTries += 1;
        sync = { newAchievements: [], newCosmetics: [] };
      }
      stars = res.finished ? res.stars : 0;
      badgeMain = res.finished ? res.rank : '—';
      badgeSub = libreRun ? 'Atelier libre' : 'Atelier';
      badgeColor = res.finished ? '#ffd36a' : '#ff8f7a';
      title = res.finished ? (libreRun ? "Seuil franchi dans l'Atelier libre" : "Seuil franchi dans l'Atelier") : 'Niveau interrompu';
      cells = [
        { label: 'Temps', value: displayTime(res.time), hint: `Meilleur : ${displayTime(saved?.bestTime ?? null)}` },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Chutes', value: String(res.deaths) },
        { label: 'Étoiles', value: `${stars}/3` },
        { label: 'Combo max', value: `×${res.maxCombo}` },
      ];
      note = `Niveau de l’${libreRun ? 'Atelier libre' : 'Atelier'} « ${level.name} » · ${level.bpm} BPM · ${trackFor(level.trackId).title}. Le niveau est enregistré dans le navigateur avec ses étoiles et son meilleur temps.`;
      next = libreRun ? { label: "Retour à l'Atelier libre", act: 'libre' } : { label: "Retour à l'Atelier", act: 'atelier' };
    } else if (s.mode === 'marathon' && s.marathon) {
      const totalTime = s.marathon.totalTime + res.time;
      const total = { ...res, time: totalTime, deaths: res.finished ? 0 : 1 };
      const outcome = commitMarathon(this.save, s.marathon.seed, st, total);
      sync = outcome.sync;
      newRecord = outcome.newRecord;
      badgeMain = res.finished && outcome.rank > 0 ? `#${outcome.rank}` : '—';
      badgeSub = 'Marathon';
      badgeColor = res.finished ? '#ffd36a' : '#ff8f7a';
      title = res.finished ? 'Marathon terminé' : 'Marathon interrompu';
      cells = [
        { label: 'Temps total', value: displayTime(totalTime), hint: `Record : ${displayTime(outcome.bestTime)}` },
        { label: 'Niveaux franchis', value: `${s.marathon.index + (res.finished ? 1 : 0)}/${MARATHON_COUNT}` },
        { label: 'Vies restantes', value: res.finished ? '1' : '0', hint: 'Une seule vie : la moindre chute arrête le Marathon' },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Classement local', value: res.finished && outcome.rank > 0 ? `${outcome.rank}${outcome.rank === 1 ? 'er' : 'e'} / ${MARATHON_TOP}` : 'Non classé' },
        { label: 'Combos', value: `×${res.maxCombo}` },
      ];
      note = res.finished
        ? `Cinq niveaux tirés au sort à difficulté croissante (graine ${s.marathon.seed}), un seul souffle. ${outcome.clean ? 'Terminé sans aucune chute !' : ''}`.trim()
        : `Chute au niveau ${s.marathon.index + 1}/${MARATHON_COUNT} · ${level.name}. Une seule vie : le Marathon s'arrête ici.`;
      next = { label: 'Retour aux modes', act: 'modes', tab: 'marathon' };
    } else if (s.mode === 'epreuve') {
      const wave = epreuveWaveReached(st);
      const outcome = commitEpreuve(this.save, s.epreuveSeed ?? 1, st, res, wave);
      sync = outcome.sync;
      newRecord = outcome.newRecord;
      score = outcome.score;
      const tier = outcome.tier;
      badgeMain = ['I', 'II', 'III', 'IV', 'V'][tier] ?? 'I';
      badgeSub = 'Palier';
      badgeColor = EPREUVE_TIER_ACCENTS[tier] ?? '#ffc65c';
      title = "L'Épreuve s'achève";
      cells = [
        { label: 'Score', value: displayScore(outcome.score), hint: `Record : ${displayScore(this.save.epreuve.bestScore)}` },
        { label: 'Vague atteinte', value: String(wave), hint: `Record : vague ${this.save.epreuve.bestWave}` },
        { label: 'Palier', value: EPREUVE_TIER_NAMES[tier] ?? EPREUVE_TIER_NAMES[0] },
        { label: 'Multiplicateur', value: `×${outcome.mult}` },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Classement local', value: outcome.rank > 0 ? `${outcome.rank}${outcome.rank === 1 ? 'er' : 'e'} / ${EPREUVE_TOP}` : 'Non classé' },
      ];
      note = `Arène sans fin : vagues calées sur le tempo, difficulté par palier, bonus à ramasser. Une seule vie — la moindre chute met fin à L'Épreuve.`;
      next = { label: 'Retour aux modes', act: 'modes', tab: 'epreuve' };
    } else if (s.mode === 'duo' && s.duo) {
      const d = s.duo;
      const finished = d.finished;
      const outcome = commitDuo(this.save, d.a, d.rescues, finished);
      sync = outcome.sync;
      stars = 0;
      badgeMain = finished ? '✦' : '—';
      badgeSub = 'Duo';
      badgeColor = finished ? '#ffd36a' : '#ff8f7a';
      title = finished ? 'Duo terminé' : 'Le duo s’arrête';
      cells = [
        { label: 'Temps', value: displayTime(finished ? d.a.realTime : Math.max(d.a.realTime, d.b.realTime)) },
        { label: 'Sauvetages', value: String(d.rescues), hint: 'Toucher l’autre Lumen en plein vol' },
        { label: 'Vies communes', value: `${d.lives}/${DUO_LIVES}` },
        { label: 'Chutes', value: String(d.deaths) },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Combo max', value: `×${Math.max(d.a.maxCombo, d.b.maxCombo)}` },
      ];
      note = `Duo local à deux sur ${level.name} (${d.split ? 'écran partagé horizontal' : 'même écran'}). Chaque chute non rattrapée coûte une vie commune ; toucher l’autre en l’air le sauve.`;
      next = { label: 'Retour au Duo', act: 'modes', tab: 'duo' };
    } else if (s.mode === 'relais' && s.relais) {
      const totalTime = Math.round((s.relais.totalTime + res.time) * 100) / 100;
      const total = { ...res, time: totalTime, deaths: s.relais.deaths + res.deaths };
      const cleared = s.relais.index + (res.finished ? 1 : 0);
      const outcome = commitRelais(this.save, st, total, cleared);
      sync = outcome.sync;
      newRecord = outcome.newRecord;
      badgeMain = res.finished && outcome.rank > 0 ? `#${outcome.rank}` : '—';
      badgeSub = 'Relais';
      badgeColor = res.finished ? '#ffd36a' : '#ff8f7a';
      title = res.finished ? 'Relais terminé' : 'Relais interrompu';
      cells = [
        { label: 'Temps total', value: displayTime(totalTime), hint: `Record : ${displayTime(outcome.bestTime)}` },
        { label: 'Niveaux franchis', value: `${cleared}/${RELAIS_COUNT}` },
        { label: 'Vie partagée', value: res.finished ? '1' : '0', hint: 'Une seule vie pour les cinq niveaux' },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Classement local', value: res.finished && outcome.rank > 0 ? `${outcome.rank}${outcome.rank === 1 ? 'er' : 'e'} / ${RELAIS_TOP}` : 'Non classé' },
      ];
      note = res.finished
        ? `Cinq niveaux d'affilée (${s.relais.levels.map((l) => l.name).join(' → ')}), une seule vie partagée et un chrono global.`
        : `Chute au niveau ${s.relais.index + 1}/${RELAIS_COUNT} · ${level.name}. La vie partagée est perdue : le Relais s'arrête ici.`;
      next = { label: 'Retour aux modes', act: 'modes', tab: 'relais' };
    } else if (s.mode === 'sprint' && s.sprint) {
      const fin = Boolean(res.finished);
      const cleared = s.sprint.cleared + (fin ? 1 : 0);
      const roundsCleared = s.sprint.rounds + (fin && s.sprint.index + 1 >= SPRINT_LEVEL_COUNT ? 1 : 0);
      const totalTime = Math.round((s.sprint.totalTime + res.time) * 100) / 100;
      const total = { ...res, time: totalTime, deaths: s.sprint.deaths + res.deaths };
      const outcome = commitSprint(this.save, s.sprint.seed, st, total, roundsCleared, cleared, totalTime);
      sync = outcome.sync;
      newRecord = outcome.newRecord;
      badgeMain = outcome.completed && outcome.rank > 0 ? `#${outcome.rank}` : '—';
      badgeSub = 'Sprint';
      badgeColor = outcome.completed ? '#ffd36a' : '#ff8f7a';
      title = outcome.completed ? 'Sprint des aiguilles terminé' : 'Sprint interrompu';
      cells = [
        { label: 'Tours réussis', value: String(roundsCleared), hint: `Record : ${outcome.bestRounds}` },
        { label: 'Niveaux franchis', value: String(cleared) },
        { label: 'Temps total', value: displayTime(totalTime), hint: `Meilleur : ${displayTime(outcome.bestTime)}` },
        { label: 'Chrono final', value: `×${sprintChronoMult(s.sprint.rounds).toFixed(2)}`, hint: '×1,15 après chaque tour réussi' },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Classement local', value: outcome.completed && outcome.rank > 0 ? `${outcome.rank}${outcome.rank === 1 ? 'er' : 'e'} / ${SPRINT_TOP}` : 'Non classé' },
      ];
      note = outcome.completed
        ? `Trois niveaux tirés au sort par tour (graine ${s.sprint.seed}), une seule vie, chrono qui s'accélère de 15 % après chaque tour réussi.`
        : `Échec au tour ${s.sprint.rounds + 1}, niveau ${s.sprint.index + 1}/${SPRINT_LEVEL_COUNT} · ${level.name}. Une seule vie : le Sprint s'arrête ici.`;
      next = { label: 'Retour au Sprint', act: 'modes', tab: 'sprint' };
    } else if (s.mode === 'course') {
      const prevBest = this.save.course?.bestTime ?? null;
      const outcome = commitCourse(this.save, st, res);
      sync = outcome.sync;
      newRecord = res.finished && (outcome.rank === 1 || outcome.beaten);
      improved = res.finished;
      badgeMain = res.finished && outcome.rank > 0 ? `#${outcome.rank}` : '—';
      badgeSub = 'Course';
      badgeColor = res.finished ? '#9ad7ff' : '#ff8f7a';
      title = res.finished ? (outcome.beaten ? 'Écho battu' : 'Course terminée') : 'Course interrompue';
      cells = [
        { label: 'Temps', value: displayTime(res.time), hint: prevBest !== null ? `Écho : ${displayTime(prevBest)}` : undefined },
        { label: 'Écart avec l’écho', value: res.finished && prevBest !== null ? formatGap(res.time - prevBest) : '—', hint: prevBest !== null ? (res.time <= prevBest ? 'Devant ton écho fantôme' : 'Derrière ton écho fantôme') : 'Aucun fantôme enregistré' },
        { label: 'Classement local', value: res.finished && outcome.rank > 0 ? `${outcome.rank}${outcome.rank === 1 ? 'er' : 'e'} / ${COURSE_TOP}` : 'Non classé' },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Chutes', value: String(res.deaths) },
      ];
      note = prevBest !== null
        ? `Course aux échos : ton meilleur run (${displayTime(prevBest)}) court avec toi en écho fantôme. Le top ${COURSE_TOP} reste dans ce navigateur, hors ligne ; passe sous ${COURSE_FAST_TIME} s pour « Course éclair ».`
        : `Première Course aux échos terminée : ton run devient l’écho fantôme du prochain essai. Le top ${COURSE_TOP} reste dans ce navigateur, hors ligne ; passe sous ${COURSE_FAST_TIME} s pour « Course éclair ».`;
      next = { label: 'Retour à la Course', act: 'modes', tab: 'course' };
    } else if (s.mode === 'echo') {
      const ghostTime = s.echoGhostTime ?? null;
      const outcome = commitEcho(this.save, st, res, ghostTime);
      sync = outcome.sync;
      newRecord = outcome.beaten;
      improved = outcome.beaten;
      badgeMain = outcome.beaten ? '✓' : '—';
      badgeSub = 'Écho';
      badgeColor = outcome.beaten ? '#8fe3c0' : '#ff8f7a';
      title = outcome.beaten ? 'Fantôme battu' : res.finished ? 'Le fantôme garde l’avance' : 'Écho interrompu';
      cells = [
        { label: 'Temps', value: displayTime(res.time), hint: ghostTime !== null ? `Fantôme : ${displayTime(ghostTime)}` : undefined },
        { label: 'Décalage du fantôme', value: '1,5 s' },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Chutes', value: String(res.deaths) },
        { label: 'Verre brisé', value: String(st.glassBroken) },
      ];
      note = ghostTime !== null
        ? `Mode Écho : ton meilleur essai (${displayTime(ghostTime)}) rejoue en fantôme avec 1,5 s de décalage. Termine devant lui pour débloquer le succès « Plus Fort que Soi ».`
        : "Aucun fantôme local pour ce niveau : termine-le une première fois en campagne pour enregistrer ton meilleur essai.";
      next = { label: 'Retour aux modes', act: 'modes', tab: 'echo' };
    } else if (s.mode === 'defi' && s.defi) {
      const outcome = commitDefi(this.save, st, res, s.defi.score, s.defi.author);
      sync = outcome.sync;
      newRecord = outcome.beaten;
      improved = outcome.beaten;
      badgeMain = outcome.beaten ? '✓' : '—';
      badgeSub = 'Défi';
      badgeColor = outcome.beaten ? '#8fe3c0' : '#ff8f7a';
      title = outcome.beaten ? 'Défi remporté' : res.finished ? 'Le créateur garde l’avance' : 'Défi interrompu';
      cells = [
        { label: 'Ton score', value: displayScore(outcome.score), hint: `Créateur : ${displayScore(outcome.creatorScore)}` },
        { label: 'Écart', value: `${outcome.score - outcome.creatorScore >= 0 ? '+' : '−'}${displayScore(Math.abs(outcome.score - outcome.creatorScore))}` },
        { label: 'Créateur', value: s.defi.author },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Temps', value: displayTime(res.time) },
        { label: 'Chutes', value: String(res.deaths) },
      ];
      note = `Défi d’un ami, hors ligne : le niveau complet tient dans le code VLM3- et le score se compare à celui de ${s.defi.author} (${displayScore(s.defi.score)}).`;
      next = { label: 'Retour aux modes', act: 'modes', tab: 'defi' };
    } else {
      // Practice: no save commit, no statistics.
      stars = res.finished ? res.stars : 0;
      badgeMain = '∞';
      badgeSub = 'Libre';
      badgeColor = '#d7c8ee';
      title = res.finished ? 'Seuil franchi en entraînement' : 'Entraînement terminé';
      cells = [
        { label: 'Temps', value: displayTime(res.time) },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Chutes', value: String(res.deaths) },
        { label: 'Combo max', value: `×${res.maxCombo}` },
        { label: 'Jalons', value: st.practiceCheckpoint ? '1 placé' : 'Aucun' },
      ];
      note = "Entraînement libre : aucune statistique, aucun record et aucun succès ne sont enregistrés.";
      next = { label: "Retour à l'entraînement", act: 'practice' };
    }

    if (s.mode !== 'practice') {
      if (s.mode === 'editor' && s.editorLevelId) this.persistEditor(Boolean(this.save.libreLevels.some((l) => l.id === s.editorLevelId)));
      this.saveManager.save(this.save);
      this.look = lookFromSelected(this.save.selected);
    }

    const rewards: string[] = [];
    const rewardIcons: string[] = [];
    if (newRecord && (s.mode === 'campaign' || s.mode === 'timeattack' || s.mode === 'mirror' || s.mode === 'editor' || s.mode === 'marathon' || s.mode === 'epreuve' || s.mode === 'relais' || s.mode === 'sprint' || s.mode === 'echo' || s.mode === 'defi' || s.mode === 'course')) {
      rewards.push('Nouveau record');
      rewardIcons.push('trophy');
    }
    if (s.mode === 'endless' && newRecord) {
      rewards.push('Nouvelle distance record');
      rewardIcons.push('trophy');
    }
    if (starsGained > 0) {
      rewards.push(`+${starsGained} étoile${starsGained > 1 ? 's' : ''}`);
      rewardIcons.push('star');
    }
    if (newShards > 0) {
      rewards.push(`+${newShards} fragment${newShards > 1 ? 's' : ''} d'aurore`);
      rewardIcons.push('shard');
    }
    for (const id of sync.newAchievements) {
      const def = ACHIEVEMENT_MAP[id];
      rewards.push(`Succès : ${def?.name ?? id}`);
      rewardIcons.push(def?.icon ?? 'trophy');
    }
    for (const id of sync.newCosmetics) {
      const def = COSMETIC_MAP[id];
      rewards.push(`Cosmétique : ${def?.name ?? id}`);
      rewardIcons.push(CATEGORY_ICON[def?.category ?? 'skin']);
    }
    if (improved && s.mode === 'campaign' && !newRecord) {
      // A better score is still a reward worth showing.
      if (!rewards.some((r) => r.includes('record'))) {
        rewards.push('Meilleur score personnel');
        rewardIcons.push('chart');
      }
    }

    let storyId: string | undefined;
    if (s.mode !== 'practice') {
      const sctx = makeContext(this.save);
      const unread = unreadStoryIds(this.save, sctx);
      const readSet = new Set(this.save.storyRead ?? []);
      const unreadC = chronicleIdsUnlocked(sctx.stars, sctx.bossesDefeated).filter((id) => !readSet.has(id));
      if (unread.length > 0) {
        storyId = unread[0];
        rewards.push(`Récit : ${STORY_MAP[storyId]?.title ?? 'nouveau fragment'}`);
        rewardIcons.push('book');
      } else if (unreadC.length > 0) {
        storyId = unreadC[0];
        const cdef = this.chronicleMod?.CHRONICLE_MAP[storyId];
        rewards.push(`Chronique : ${(this.storyLang === 'en' ? cdef?.titleEn : cdef?.title) ?? 'nouveau fragment'}`);
        rewardIcons.push('book');
      }
    }

    this.result = {
      mode: s.mode,
      finished: res.finished,
      title,
      kicker:
        s.mode === 'campaign'
          ? `${world.roman} · ${world.name}`
          : s.mode === 'mirror'
            ? `Mode Miroir · ${world.roman} · ${world.name}`
            : s.mode === 'boss' && s.boss
              ? `${s.boss.name} · ${s.boss.epithet}`
              : s.eyebrow,
      levelName: s.mode === 'challenge' && s.challenge ? s.challenge.name : s.hudTitle,
      levelSubtitle: s.mode === 'endless' ? 'Le Zénith se souvient de chaque foulée.' : s.mode === 'boss' && s.boss ? s.boss.blurb : level.subtitle,
      worldId: level.world,
      difficulty: s.mode === 'campaign' || s.mode === 'practice' || s.mode === 'mirror' || s.mode === 'boss' || s.mode === 'editor' ? level.difficulty : 'Normal',
      badgeMain,
      badgeSub,
      badgeColor,
      cells,
      note,
      rewards,
      rewardIcons,
      stars,
      storyId,
      retry: s.retry,
      next,
    };

    this.renderer.setDuoLight(false);
    this.session = null;
    this.hud = null;
    this.input.setEnabled(false);
    this.screen = 'result';
    this.audio.setDuck(0.72);
    this.audio.playMusic('vestibule', false);
    this.renderUI();
    this.pulseCurtain();

    // Unlock toasts (staggered).
    let delay = 450;
    for (const id of sync.newAchievements) {
      const def = ACHIEVEMENT_MAP[id];
      if (def) {
        window.setTimeout(() => this.showToast(`Succès débloqué : ${def.name}`, 'good', def.icon), delay);
        delay += 520;
      }
    }
    for (const id of sync.newCosmetics) {
      const def = COSMETIC_MAP[id];
      if (def) {
        window.setTimeout(() => this.showToast(`Cosmétique débloqué : ${def.name}`, 'good', CATEGORY_ICON[def.category]), delay);
        delay += 520;
      }
    }
    if (sync.newAchievements.length + sync.newCosmetics.length > 0) {
      window.setTimeout(() => this.audio.playSfx('unlock'), 460);
    }
    if (storyId) {
      const sid = storyId;
      window.setTimeout(() => {
        if (this.screen === 'result' && !this.modalOpen) this.openStoryModal(sid);
      }, 1600);
    }
  }

  // ─────────────────────────────────────────────────────────── UI rendering

  private renderUI(): void {
    const changed = this.lastRenderedScreen !== this.screen;
    this.lastRenderedScreen = this.screen;
    if (this.screen === 'game' && this.session) {
      this.renderGameUI(this.session);
    } else {
      this.hud = null;
      this.ui.className = 'ui-screen';
      let inner = '';
      switch (this.screen) {
        case 'home':
          inner = this.viewHome();
          break;
        case 'campaign':
          inner = this.viewCampaign();
          break;
        case 'levels':
          inner = this.viewLevels();
          break;
        case 'modes':
          inner = this.viewModes();
          break;
        case 'practice':
          inner = this.viewPractice();
          break;
        case 'atelier':
          inner = this.viewAtelier();
          break;
        case 'libre':
          inner = this.viewLibre();
          break;
        case 'story':
          inner = this.viewStory();
          break;
        case 'museum':
          inner = this.viewMuseum();
          break;
        case 'customize':
          inner = this.viewCustomize();
          break;
        case 'achievements':
          inner = this.viewAchievements();
          break;
        case 'stats':
          inner = this.viewStats();
          break;
        case 'settings':
          inner = this.viewSettings();
          break;
        case 'result':
          inner = this.viewResult();
          break;
        default:
          inner = this.viewHome();
      }
      this.ui.innerHTML = this.shell(inner);
      if (this.screen === 'atelier') this.drawEditorCanvas();
      else if (this.screen === 'libre') this.drawEditorCanvas('libre-canvas', this.libreLevel);
    }
    if (changed) this.pulseCurtain();
  }

  private topbar(): string {
    const ctx = makeContext(this.save);
    const nav: [Screen, string, string][] = [
      ['campaign', 'Campagne', 'map'],
      ['levels', 'Niveaux', 'grid'],
      ['modes', 'Modes', 'gamepad'],
      ['practice', 'Entraînement', 'target'],
      ['atelier', 'Atelier', 'quill'],
      ['libre', 'Atelier libre', 'sparkles'],
      ['story', 'Récit', 'book'],
      ['museum', 'Musée', 'diamond'],
      ['customize', 'Personnalisation', 'palette'],
      ['achievements', 'Succès', 'trophy'],
      ['stats', 'Statistiques', 'chart'],
      ['settings', 'Réglages', 'settings'],
    ];
    const unread = unreadStoryIds(this.save, ctx).length;
    const navHtml = nav
      .map(([scr, label, ic]) => `<button class="nav-item ${this.screen === scr ? 'active' : ''}" data-action="nav" data-screen="${scr}">${icon(ic, 16)}<span>${label}${scr === 'story' && unread > 0 ? `<i class="nav-dot" title="${unread} fragment(s) non lu(s)">${unread}</i>` : ''}</span></button>`)
      .join('');
    const chip =
      ctx.dailyStreak > 0
        ? `<span class="chip top-chip" title="Série de défis du jour">${icon('moon', 14)} ${ctx.dailyStreak} jour${ctx.dailyStreak > 1 ? 's' : ''}</span>`
        : `<span class="chip top-chip" title="Étoiles de la campagne">${icon('star', 14)} ${ctx.stars}/${STAR_MAX}</span>`;
    return `
      <header class="topbar">
        <button class="brand" data-action="nav" data-screen="home" aria-label="Retour à l'accueil VELUM">
          <span class="brand-mark">${icon('sparkles', 22)}</span>
          <span class="brand-text"><b>VELUM</b><i>Architectures impossibles</i></span>
        </button>
        <nav class="nav" aria-label="Navigation principale">${navHtml}</nav>
        <div class="top-actions">${chip}</div>
      </header>`;
  }

  private shell(inner: string): string {
    return `<div class="ui-scroll">${this.topbar()}<div class="content">${inner}</div><footer class="site-foot"><span>VELUM · Un rêve rythmique en quinze mondes</span><span>Conçu et développé par Alessio · Web Audio, sans aucun fichier audio</span></footer></div>`;
  }

  private viewHome(): string {
    const ctx = makeContext(this.save);
    const nextIdx = nextLevelIndex(this.save);
    const nextLevel = levelByIndex(nextIdx);
    const nextWorld = themeForWorld(nextLevel.world);
    const nextRec = this.save.levels[nextLevel.id];
    const isReplay = ctx.allCompleted || Boolean(nextRec?.completed);
    const playLabel = ctx.allCompleted ? 'Rejouer le dernier seuil' : isReplay ? 'Rejouer ce seuil' : 'Jouer';
    const total = CAMPAIGN_LEVELS.length;
    const totalShards = total * 3;
    const tiles: { scr: Screen; icon: string; title: string; desc: string; meta: string }[] = [
      { scr: 'campaign', icon: 'map', title: 'Campagne', desc: 'Quinze mondes, soixante et un seuils à réveiller un par un.', meta: `${ctx.completed}/${total} seuils` },
      { scr: 'levels', icon: 'grid', title: 'Sélection des niveaux', desc: 'Tous les seuils, tes records, tes étoiles et tes fragments.', meta: `${allLevelStars(this.save)}/${STAR_MAX} étoiles` },
      { scr: 'modes', icon: 'gamepad', title: 'Modes', desc: 'Rituel, Endless, Contre-la-montre, Chrono, Miroir, Gardiens, Défis, Marathon, Relais, Écho, Défi d’un ami, Sprint des aiguilles et Course aux échos.', meta: `${ctx.dailyCompleted} rituels · ${this.save.marathon.runs.length} marathons` },
      { scr: 'practice', icon: 'target', title: 'Entraînement', desc: 'Pose tes propres jalons, ralentis le temps, apprends chaque motif.', meta: 'Jalons & ralenti' },
      { scr: 'atelier', icon: 'quill', title: 'Atelier', desc: 'Crée tes propres niveaux à la souris ou au doigt, teste-les et partage-les par code.', meta: `20 exemples · ${this.save.editorLevels.length} créés` },
      { scr: 'libre', icon: 'sparkles', title: 'Atelier libre', desc: 'Blocs, pièges, cristaux et marqueurs de rythme : teste, enregistre et partage par code VLM9-.', meta: `VLM9- · ${this.save.libreLevels.length} créé${this.save.libreLevels.length > 1 ? 's' : ''}` },
      { scr: 'story', icon: 'book', title: 'Récit', desc: 'Dix fragments entre les mondes, avec Plume et le Régisseur des Heures.', meta: `${ctx.storyRead}/${STORY.length} lus` },
      { scr: 'customize', icon: 'palette', title: 'Personnalisation', desc: 'Apparences, traînées, particules, palettes et animations de victoire.', meta: `${this.save.cosmeticsUnlocked.length}/${COSMETICS.length} cosmétiques` },
      { scr: 'achievements', icon: 'trophy', title: 'Succès', desc: `${ACHIEVEMENTS.length} défis de rêve à accomplir en jouant.`, meta: `${Object.keys(this.save.achievements).length}/${ACHIEVEMENTS.length} succès` },
      { scr: 'stats', icon: 'chart', title: 'Statistiques', desc: 'Temps de jeu, sauts, ratures, échos, combos et records.', meta: playTimeLabel(this.save.stats.playSeconds) },
      { scr: 'settings', icon: 'settings', title: 'Réglages', desc: 'Volume musique et effets, confort visuel, tactile, sauvegarde.', meta: 'Audio · tactile · export' },
    ];
    const tilesHtml = tiles
      .map(
        (t) => `
      <button class="tile" data-action="nav" data-screen="${t.scr}">
        <span class="tile-ico">${icon(t.icon, 22)}</span>
        <span class="tile-body"><b>${t.title}</b><span>${t.desc}</span></span>
        <span class="tile-meta">${t.meta} ${icon('arrow-right', 14)}</span>
      </button>`,
      )
      .join('');
    return `
    <main class="screen home-screen">
      <section class="hero">
        <div class="hero-copy">
          <span class="eyebrow">Plateforme 3D · ${WORLDS.length} mondes · ${CAMPAIGN_LEVELS.length} seuils · ${BOSSES.length} Gardiens</span>
          <h1 class="wordmark" aria-label="VELUM">VELUM</h1>
          <p class="lede">Lumen, un souffle de lumière, s'éveille dans une architecture impossible. Traversez quatorze mondes oniriques — jusqu'au Théâtre des Heures et aux Jardins Suspendus, où la voie s'ouvre en trois couloirs, au fond de La Mer Sans Fond, où la marée monte avec la musique, où les murs de tuiles renvoient Lumen plus haut et où un fantôme rejoue votre meilleur parcours, puis jusqu'à L'Horloge Inverse, où le temps remonte en rythme face au Régisseur Inversé, sous les mondes, aux Fondations, où la gravité locale fait tomber Lumen vers un plafond ou une paroi face au Beffroi, dans Les Serres de Verre, où les parois de verre se brisent sur le temps face à La Jardinière, dans Les Aiguilles, où les aiguilles tournantes ouvrent et ferment le passage sur le temps face au Carillonneur, dans Les Marées, où la marée monte et descend sur le temps face à La Vague, et enfin dans Les Cristaux, où les plateformes de cristal se brisent et reviennent sur le tempo face au Prisme. Et créez vos propres seuils dans l'Atelier, ou dans l'Atelier libre avec cristaux, marqueurs de rythme et code VLM9-, puis partagez-les ou défiez un ami avec son score. Chaque saut, chaque élan et chaque voile suivent la musique : les musiques sont composées en direct par le jeu.</p>
          <div class="hero-cta">
            <button class="btn primary xl" data-action="play">${icon('play', 20)} ${playLabel}</button>
            <button class="btn ghost lg" data-action="nav" data-screen="modes">${icon('gamepad', 18)} Découvrir les modes</button>
          </div>
          <div class="hero-chips">
            <span class="chip">${icon('map', 14)} ${ctx.completed}/${total} niveaux</span>
            <span class="chip">${icon('star', 14)} ${allLevelStars(this.save)}/${STAR_MAX} étoiles</span>
            <span class="chip">${icon('shard', 14)} ${allLevelFragments(this.save)}/${totalShards} fragments</span>
            <span class="chip">${icon('trophy', 14)} ${Object.keys(this.save.achievements).length}/${ACHIEVEMENTS.length} succès</span>
          </div>
        </div>
        <aside class="hero-side">
          <div class="glass next-card">
            <span class="eyebrow">${isReplay ? 'Dernier seuil' : 'Prochain seuil'}</span>
            <div class="next-world"><span class="roman">${nextWorld.roman}</span><span>${nextWorld.name}</span></div>
            <h2>${esc(nextLevel.name)}</h2>
            <p>${esc(nextLevel.subtitle)}</p>
            <div class="next-meta">${diffBadge(nextLevel.difficulty)}<span class="chip mini">${icon('wave', 12)} ${nextLevel.bpm} BPM</span><span class="chip mini">${icon('clock', 12)} ${displayTime(nextLevel.parTime)}</span></div>
            <div class="next-record">
              <div class="bar"><i style="width:${nextRec?.bestPercent ?? 0}%"></i></div>
              <span>${Math.floor(nextRec?.bestPercent ?? 0)} %</span>
              ${starsHtml(nextRec?.stars ?? 0)}
            </div>
            <button class="btn gold" data-action="play-level" data-id="${nextLevel.id}">${icon('play', 16)} ${ctx.allCompleted ? 'Rejouer' : nextRec?.completed ? 'Rejouer ce seuil' : 'Ouvrir ce seuil'}</button>
          </div>
          <div class="glass signature-card">
            <span class="eyebrow">Le rêve en chiffres</span>
            <div class="sig-row"><b>73</b><span>pistes originales synthétisées</span></div>
            <div class="sig-row"><b>${ACHIEVEMENTS.length}</b><span>succès · ${COSMETICS.length} cosmétiques</span></div>
            <div class="sig-row"><b>${BOSSES.length}</b><span>Gardiens musicaux, du Théâtre aux Cristaux</span></div>
            <div class="sig-row"><b>14</b><span>modes de défi, l'Atelier, l'Atelier libre et la campagne</span></div>
            <p class="sig-note">Aucun achat, aucune monnaie : tout se gagne en jouant.</p>
          </div>
        </aside>
      </section>
      <section class="home-tiles" aria-label="Menu principal">${tilesHtml}</section>
    </main>`;
  }

  private bossesCallout(): string {
    const rows = BOSSES.map((b) => {
      const unlocked = isBossUnlocked(this.save, b.id);
      const rec = this.save.bosses[b.id];
      return `<div class="boss-row ${unlocked ? '' : 'locked'} ${rec?.defeated ? 'done' : ''}" style="--ba:${b.accent};--ba2:${b.accent2}">
        <span class="boss-glyph">${icon('mask', 22)}</span>
        <div class="boss-row-copy">
          <b>${esc(b.name)}</b>
          <small>${esc(b.epithet)} · ${b.level.bpm} BPM · ${trackFor(b.level.trackId).title}</small>
        </div>
        ${rec?.defeated ? `<span class="done-badge">${icon('check', 13)} Vaincu</span>` : unlocked ? '<span class="open-badge">Ouvert</span>' : `<span class="lock-pill">${icon('lock', 13)} ${esc(b.unlockHint)}</span>`}
        ${unlocked ? `<button class="btn ${rec?.defeated ? 'ghost' : 'primary'} sm" data-action="boss-start" data-id="${b.id}">${icon(rec?.defeated ? 'retry' : 'play', 14)} ${rec?.defeated ? 'Rejouer' : 'Affronter'}</button>` : '<span></span>'}
      </div>`;
    }).join('');
    return `<section class="glass bosses-callout">
      <div class="bc-head">
        <div>
          <span class="eyebrow">${icon('mask', 14)} Derrière le rideau</span>
          <h2>Les onze Gardiens</h2>
          <p>Onze niveaux de boss musicaux : une entité qui attaque en rythme, des phases qui changent à chaque mesure, trois paliers de santé et une piste dédiée par Gardien — jusqu'à La Baleine des Marées, qui change de couloir et envoie des vagues à esquiver en rythme, au Régisseur Inversé, qui rejoue vos attaques à l'envers, au Beffroi, dont les cloches de bronze battent la mesure sous Les Fondations, à La Jardinière, dont les vrilles et les racines défendent les Serres de Verre, au Carillonneur, dont les cloches de bronze règlent chaque heure au sommet des Aiguilles, au Miroir, qui renvoie vos propres sauts au fond des Échos, à La Vague, qui soulève la mer sur le tempo, et enfin au Prisme, qui découpe le sol en faisceaux de lumière dorée et bleue. Une chute relance au début de la phase en cours.</p>
        </div>
        <button class="btn ghost" data-action="modes-tab-go" data-tab="boss">${icon('mask', 15)} Ouvrir l'onglet Gardiens</button>
      </div>
      <div class="boss-rows">${rows}</div>
    </section>`;
  }

  private viewCampaign(): string {
    const world = WORLDS[this.selectedWorld];
    const ctx = makeContext(this.save);
    const levels = CAMPAIGN_LEVELS.filter((l) => l.world === this.selectedWorld);
    const nextIdx = nextLevelIndex(this.save);
    const tabs = WORLDS.map((w, i) => {
      const done = ctx.worldCounts[i];
      return `<button class="world-tab ${i === this.selectedWorld ? 'active' : ''}" data-action="set-world" data-world="${i}" style="--wc:${w.accent}">
        <span class="wt-roman">${w.roman}</span>
        <span class="wt-name">${w.short}</span>
        <span class="wt-count">${done}/${ctx.worldTotals[i]} ${icon(WORLD_ICONS[i], 13)}</span>
      </button>`;
    }).join('');

    const cards = levels
      .map((l) => {
        const unlocked = isLevelUnlocked(this.save, l.index);
        const rec = this.save.levels[l.id];
        const done = Boolean(rec?.completed);
        const isNext = unlocked && !done && l.index === nextIdx;
        const recordHtml = unlocked
          ? `<div class="lc-record">
               <div class="lc-bar-row"><div class="bar"><i style="width:${Math.floor(rec?.bestPercent ?? 0)}%"></i></div><b>${Math.floor(rec?.bestPercent ?? 0)} %</b></div>
               <div class="lc-badges">${starsHtml(rec?.stars ?? 0)}${shardsHtml(maskShards(rec?.fragmentsMask ?? 0))}</div>
               <span class="lc-best">${rec?.bestTime ? `Meilleur temps · ${displayTime(rec.bestTime)}` : 'Aucun temps inscrit'}</span>
             </div>
             <div class="lc-action"><button class="btn ${isNext ? 'primary' : 'ghost'}" data-action="play-level" data-id="${l.id}">${icon(done ? 'retry' : 'play', 15)} ${done ? 'Rejouer' : 'Jouer'}</button></div>`
          : `<div class="lc-record locked-note">${icon('lock', 15)} <span>Terminez le seuil précédent pour ouvrir celui-ci.</span></div>
             <div class="lc-action"><span class="lock-pill">${icon('lock', 14)} Scellé</span></div>`;
        return `
        <article class="level-card ${unlocked ? '' : 'locked'} ${done ? 'done' : ''} ${isNext ? 'is-next' : ''}">
          <div class="lc-num"><span>${String(l.index + 1).padStart(2, '0')}</span>${isNext ? '<i class="next-dot">Prochain</i>' : done ? '<i class="done-dot">Franchi</i>' : ''}</div>
          <div class="lc-main">
            <div class="lc-head"><h3>${esc(l.name)}</h3>${diffBadge(l.difficulty)}</div>
            <p class="lc-sub">${esc(l.subtitle)}</p>
            <div class="lc-meta">
              <span class="chip mini">${icon('wave', 12)} ${l.bpm} BPM</span>
              <span class="chip mini">${icon('clock', 12)} ${displayTime(l.parTime)}</span>
              <span class="chip mini">${icon('spark', 12)} ${trackFor(l.trackId).title}</span>
            </div>
            ${mechChips(l.mechanics)}
          </div>
          ${recordHtml}
        </article>`;
      })
      .join('');

    return `
    <main class="screen page campaign-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">Campagne</span>
          <h1>Le chemin des quinze mondes</h1>
          <p>Chaque seuil franchi ouvre le suivant. Décrochez une étoile en terminant, une deuxième en cueillant les trois fragments d'aurore, une troisième sans jamais tomber. Au Théâtre des Heures, la Rature et l'Écho rebattent les cartes.</p>
        </div>
        <div class="head-stat"><b>${ctx.completed}/${CAMPAIGN_LEVELS.length}</b><span>seuils franchis</span></div>
      </div>
      <div class="world-tabs" role="tablist" aria-label="Mondes">${tabs}</div>
      <section class="world-hero" style="--wa:${world.accent};--wa2:${world.accent2}">
        <div class="wh-roman">${world.roman}</div>
        <div class="wh-copy">
          <span class="eyebrow">Monde ${world.roman} · ${ctx.worldCounts[this.selectedWorld]}/${ctx.worldTotals[this.selectedWorld]} seuils</span>
          <h2>${world.name}</h2>
          <p class="wh-tag">« ${world.tagline} »</p>
          <p>${world.blurb}</p>
          <p class="wh-music">${icon('wave', 14)} ${world.music}</p>
        </div>
        <div class="wh-progress">
          <div class="ring" style="--p:${Math.round((ctx.worldCounts[this.selectedWorld] / ctx.worldTotals[this.selectedWorld]) * 100)}"><span>${Math.round((ctx.worldCounts[this.selectedWorld] / ctx.worldTotals[this.selectedWorld]) * 100)}<small>%</small></span></div>
          <span>Progression du monde</span>
        </div>
      </section>
      <div class="level-list">${cards}</div>
      ${this.selectedWorld === 5 || this.selectedWorld === 7 || this.selectedWorld === 8 || this.selectedWorld === 9 || this.selectedWorld === 10 || this.selectedWorld === 11 ? this.bossesCallout() : ''}
    </main>`;
  }

  private viewLevels(): string {
    const ctx = makeContext(this.save);
    const filters: ('all' | Difficulty)[] = ['all', ...DIFFICULTIES];
    const filterHtml = filters
      .map((f) => {
        const count = f === 'all' ? CAMPAIGN_LEVELS.length : CAMPAIGN_LEVELS.filter((l) => l.difficulty === f).length;
        const active = this.levelFilter === f;
        return `<button class="filter-chip ${active ? 'active' : ''}" data-action="level-filter" data-filter="${f}" ${f !== 'all' ? `style="--dc:${DIFF_COLOR[f]}"` : ''}>${f === 'all' ? 'Tous' : f}<span>${count}</span></button>`;
      })
      .join('');
    const list = CAMPAIGN_LEVELS.filter((l) => this.levelFilter === 'all' || l.difficulty === this.levelFilter);
    const cards = list
      .map((l) => {
        const unlocked = isLevelUnlocked(this.save, l.index);
        const rec = this.save.levels[l.id];
        const world = themeForWorld(l.world);
        const inner = `
          <span class="gc-top"><span class="gc-world">${world.roman} · ${world.short}</span>${diffBadge(l.difficulty)}</span>
          <span class="gc-num">Seuil ${String(l.index + 1).padStart(2, '0')}</span>
          <b class="gc-name">${esc(l.name)}</b>
          <span class="gc-sub">${esc(l.subtitle)}</span>
          <span class="gc-meta"><span>${icon('wave', 12)} ${l.bpm} BPM</span><span>${icon('clock', 12)} ${displayTime(l.parTime)}</span></span>
          ${
            unlocked
              ? `<span class="gc-record"><span class="bar"><i style="width:${Math.floor(rec?.bestPercent ?? 0)}%"></i></span><span class="gc-pct">${Math.floor(rec?.bestPercent ?? 0)} %</span></span>
                 <span class="gc-badges">${starsHtml(rec?.stars ?? 0)}${shardsHtml(maskShards(rec?.fragmentsMask ?? 0))}</span>
                 <span class="gc-cta">${icon(rec?.completed ? 'retry' : 'play', 14)} ${rec?.completed ? 'Rejouer' : 'Jouer'}</span>`
              : `<span class="gc-locked">${icon('lock', 16)} Terminez le niveau précédent</span>`
          }`;
        return unlocked
          ? `<button class="grid-card" data-action="play-level" data-id="${l.id}" style="--wa:${world.accent}">${inner}</button>`
          : `<div class="grid-card locked" aria-disabled="true" style="--wa:${world.far}">${inner}</div>`;
      })
      .join('');
    return `
    <main class="screen page levels-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">Sélection des niveaux</span>
          <h1>Tous les seuils</h1>
          <p>Cinquante-sept niveaux créés à la main, classés par difficulté réelle. Cliquez sur un seuil ouvert pour le parcourir en campagne.</p>
        </div>
        <div class="head-stat"><b>${allLevelStars(this.save)}/${STAR_MAX}</b><span>étoiles · ${ctx.completed}/${CAMPAIGN_LEVELS.length} franchis</span></div>
      </div>
      <div class="filter-row">${filterHtml}</div>
      <div class="level-grid">${cards || '<p class="empty-note">Aucun niveau pour ce filtre.</p>'}</div>
    </main>`;
  }

  private modesTabs(): string {
    const tabs: [ModesTab, string, string][] = [
      ['daily', 'Rituel du jour', 'moon'],
      ['endless', 'Mode Endless', 'infinity'],
      ['timeattack', 'Contre-la-montre', 'hourglass'],
      ['chrono', 'Mode Chrono', 'clock'],
      ['mirror', 'Mode Miroir', 'mirror'],
      ['boss', 'Gardiens des Heures', 'mask'],
      ['challenge', 'Défis du Veilleur', 'flame'],
      ['marathon', 'Marathon', 'infinity'],
      ['duo', 'Duo local', 'heart'],
      ['epreuve', "L'Épreuve", 'flame'],
      ['relais', 'Relais', 'bolt'],
      ['echo', 'Écho', 'wave'],
      ['defi', 'Défi d’un ami', 'flame'],
      ['sprint', 'Sprint des aiguilles', 'bolt'],
      ['course', 'Course aux échos', 'wave'],
    ];
    return `<div class="seg-tabs" role="tablist" aria-label="Modes de jeu">${tabs
      .map(([t, label, ic]) => `<button class="seg-tab ${this.modesTab === t ? 'active' : ''}" role="tab" aria-selected="${this.modesTab === t}" data-action="modes-tab" data-tab="${t}">${icon(ic, 16)} ${label}</button>`)
      .join('')}</div>`;
  }

  private viewModes(): string {
    let body = '';
    if (this.modesTab === 'daily') body = this.viewDaily();
    else if (this.modesTab === 'endless') body = this.viewEndless();
    else if (this.modesTab === 'timeattack') body = this.viewTimeAttack();
    else if (this.modesTab === 'chrono') body = this.viewChrono();
    else if (this.modesTab === 'mirror') body = this.viewMirror();
    else if (this.modesTab === 'boss') body = this.viewBosses();
    else if (this.modesTab === 'marathon') body = this.viewMarathon();
    else if (this.modesTab === 'duo') body = this.viewDuo();
    else if (this.modesTab === 'epreuve') body = this.viewEpreuve();
    else if (this.modesTab === 'relais') body = this.viewRelais();
    else if (this.modesTab === 'echo') body = this.viewEcho();
    else if (this.modesTab === 'defi') body = this.viewDefi();
    else if (this.modesTab === 'sprint') body = this.viewSprint();
    else if (this.modesTab === 'course') body = this.viewCourse();
    else body = this.viewChallenges();
    const attempts =
      this.save.stats.endlessRuns +
      this.save.stats.timeAttackRuns +
      this.save.stats.challengeRuns +
      this.save.stats.dailyRuns +
      (this.save.stats.mirrorRuns ?? 0) +
      (this.save.stats.bossRuns ?? 0) +
      (this.save.stats.marathonRuns ?? 0) +
      (this.save.stats.duoRuns ?? 0) +
      (this.save.stats.epreuveRuns ?? 0) +
      (this.save.stats.relaisRuns ?? 0) +
      (this.save.stats.sprintRuns ?? 0) +
      (this.save.stats.echoCourseRuns ?? 0);
    return `
    <main class="screen page modes-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">Modes</span>
          <h1>Au-delà de la campagne</h1>
          <p>Quinze façons de repousser le rêve, chacune avec ses règles propres et ses récompenses réelles — dont le Duo local, L'Épreuve, le Relais, le Mode Écho, le Défi d'un ami, le Sprint des aiguilles et la Course aux échos.</p>
        </div>
        <div class="head-stat"><b>${attempts}</b><span>tentatives en modes</span></div>
      </div>
      ${this.modesTabs()}
      <div class="mode-body">${body}</div>
    </main>`;
  }

  private viewEcho(): string {
    if (!this.menusMod) {
      void this.ensureMenus().then(() => {
        if (this.screen === 'modes' && (this.modesTab === 'echo' || this.modesTab === 'defi' || this.modesTab === 'sprint')) this.renderUI();
      }).catch(() => undefined);
      return `<section class="glass mode-panel echo-panel loading-panel"><div class="mp-head"><div><span class="eyebrow">${icon('wave', 14)} Mode Écho</span><h2>Chargement…</h2><p class="soft-note">Le panneau arrive dans un instant.</p></div></div></section>`;
    }
    return this.menusMod.echoPanel(this.save, this.echoLevelId);
  }

  private viewDefi(): string {
    if (!this.menusMod) {
      void this.ensureMenus().then(() => {
        if (this.screen === 'modes' && (this.modesTab === 'echo' || this.modesTab === 'defi' || this.modesTab === 'sprint')) this.renderUI();
      }).catch(() => undefined);
      return `<section class="glass mode-panel defi-panel loading-panel"><div class="mp-head"><div><span class="eyebrow">${icon('flame', 14)} Défi d’un ami</span><h2>Chargement…</h2><p class="soft-note">Le panneau arrive dans un instant.</p></div></div></section>`;
    }
    return this.menusMod.defiPanel(this.save);
  }

  private viewSprint(): string {
    if (!this.menusMod) {
      void this.ensureMenus().then(() => {
        if (this.screen === 'modes' && (this.modesTab === 'echo' || this.modesTab === 'defi' || this.modesTab === 'sprint')) this.renderUI();
      }).catch(() => undefined);
      return `<section class="glass mode-panel sprint-panel loading-panel"><div class="mp-head"><div><span class="eyebrow">${icon('bolt', 14)} Sprint des aiguilles</span><h2>Chargement…</h2><p class="soft-note">Le panneau arrive dans un instant.</p></div></div></section>`;
    }
    return this.menusMod.sprintPanel(this.save);
  }

  private viewCourse(): string {
    if (!this.menusMod) {
      void this.ensureMenus().then(() => {
        if (this.screen === 'modes' && (this.modesTab === 'echo' || this.modesTab === 'defi' || this.modesTab === 'sprint' || this.modesTab === 'course')) this.renderUI();
      }).catch(() => undefined);
      return `<section class="glass mode-panel sprint-panel loading-panel"><div class="mp-head"><div><span class="eyebrow">${icon('wave', 14)} Course aux échos</span><h2>Chargement…</h2><p class="soft-note">Le panneau arrive dans un instant.</p></div></div></section>`;
    }
    return this.menusMod.coursePanel(this.save);
  }

  private viewDuo(): string {
    const st = this.save.stats;
    const level = getLevel(this.duoLevelId) ?? CAMPAIGN_LEVELS[0];
    const world = themeForWorld(level.world);
    const pick = CAMPAIGN_LEVELS.map((l) => {
      const w = themeForWorld(l.world);
      return `<button class="duo-pick ${l.id === this.duoLevelId ? 'active' : ''}" data-action="duo-select" data-id="${l.id}" style="--wa:${w.accent}">
        <span class="dp-num">${String(l.index + 1).padStart(2, '0')}</span>
        <span class="dp-name">${esc(l.name)}</span>
        <small>${w.roman} · ${l.bpm} BPM</small>
      </button>`;
    }).join('');
    return `
    <section class="glass mode-panel duo-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('heart', 14)} Duo local</span>
          <h2>Deux Lumens, un seul rêve</h2>
          <p>Deux joueurs sur le même écran, sur n'importe lequel des 49 niveaux existants — sans qu'aucun niveau ne soit modifié. Choisissez l'écran partagé horizontal (chacun sa vue, son Lumen et sa couleur) ou le mode solidaire (les deux Lumens courent côte à côte dans la même vue).</p>
          <div class="mode-facts">
            <span class="chip">${icon('heart', 13)} ${DUO_LIVES} vies communes</span>
            <span class="chip">${icon('feather', 13)} Sauvetage en plein vol</span>
            <span class="chip">${icon('gamepad', 13)} ZQSD + Espace · Flèches + Entrée</span>
            <span class="chip">${icon('touch', 13)} Deux zones tactiles</span>
          </div>
        </div>
        <div class="head-stat"><b>${st.duoRuns}/${st.duoRescues}</b><span>niveaux terminés · sauvetages</span></div>
      </div>
      <div class="duo-rules">
        <div class="duo-rule"><span class="dr-ico">${icon('heart', 18)}</span><b>Vies communes</b><p>Les deux joueurs partagent ${DUO_LIVES} vies. Une chute non rattrapée retire un point au duo ; à zéro, le duo s'arrête.</p></div>
        <div class="duo-rule"><span class="dr-ico">${icon('feather', 18)}</span><b>Sauvetage en l'air</b><p>Si l'un tombe alors que l'autre est en plein vol et le touche, il le relance : pas de vie perdue, un sauvetage de plus au compteur.</p></div>
        <div class="duo-rule"><span class="dr-ico">${icon('gamepad', 18)}</span><b>Contrôles</b><p>Joueur 1 : <kbd>Q</kbd><kbd>D</kbd> courir, <kbd>Z</kbd> sauter, <kbd>Espace</kbd> élan. Joueur 2 : <kbd>←</kbd><kbd>→</kbd> courir, <kbd>↑</kbd> sauter, <kbd>Entrée</kbd> élan. Sur tablette : une zone tactile par joueur.</p></div>
        <div class="duo-rule"><span class="dr-ico">${icon('trophy', 18)}</span><b>Récompenses</b><p>Terminer un niveau débloque le succès « Deux Lumières » ; 5 sauvetages débloquent « L'Une pour l'Autre » et le niveau terminé ouvre l'Aile de Duo.</p></div>
      </div>
      <div class="duo-layout">
        <div class="duo-setup glass">
          <span class="eyebrow">Écran</span>
          <div class="duo-toggle">
            <button class="btn ${this.duoSplit ? 'primary' : 'ghost'}" data-action="duo-mode" data-split="1">${icon('grid', 15)} Écran partagé</button>
            <button class="btn ${!this.duoSplit ? 'primary' : 'ghost'}" data-action="duo-mode" data-split="0">${icon('heart', 15)} Même écran</button>
          </div>
          <span class="eyebrow">Niveau (49 seuils)</span>
          <div class="duo-picks">${pick}</div>
        </div>
        <div class="duo-side glass" style="--wa:${world.accent};--wa2:${world.accent2}">
          <span class="eyebrow">Monde ${world.roman} · ${world.name}</span>
          <h3>${esc(level.name)}</h3>
          <p class="wh-tag">« ${esc(level.subtitle)} »</p>
          <div class="next-meta">${diffBadge(level.difficulty)}<span class="chip mini">${icon('wave', 12)} ${level.bpm} BPM</span><span class="chip mini">${icon('spark', 12)} ${trackFor(level.trackId).title}</span><span class="chip mini">${icon('clock', 12)} ${displayTime(level.parTime)}</span></div>
          <p class="soft-note">${this.duoSplit ? 'Écran partagé horizontal : Joueur 1 à gauche, Joueur 2 à droite.' : 'Même écran : les deux Lumens courent ensemble dans la même scène.'} Le niveau d'origine n'est pas modifié : mêmes obstacles, même musique, même rythme.</p>
          <button class="btn primary lg" data-action="start-duo">${icon('play', 18)} Lancer le Duo</button>
          <div class="duo-mini-stats">
            <div><b>${st.duoRuns}</b><span>niveaux terminés en Duo</span></div>
            <div><b>${st.duoRescues}</b><span>sauvetages réussis</span></div>
          </div>
        </div>
      </div>
    </section>`;
  }

  private viewRelais(): string {
    const r = this.save.relais;
    const st = this.save.stats;
    const levels = relaisLevels();
    const chain = levels
      .map((l, i) => `<div class="ta-row relais-step"><span class="ta-num">${i + 1}</span><span class="ta-name"><b>${esc(l.name)}</b><small>Monde ${WORLDS[l.world].roman} · ${esc(WORLDS[l.world].short)} · ${l.bpm} BPM</small></span><span class="chip mini">${icon('clock', 12)} ${displayTime(l.parTime)}</span><span class="ta-rec">${esc(trackFor(l.trackId).title)}</span></div>`)
      .join('');
    const rows = r.runs.length > 0
      ? r.runs.map((run, i) => `<div class="ta-row marathon-row relais-row"><span class="ta-num">#${i + 1}</span><span class="ta-name"><b>${displayTime(run.time)}</b><small>${new Date(run.date).toLocaleDateString('fr-FR')}</small></span><span class="chip mini">${run.deaths === 0 ? 'Sans chute' : `${run.deaths} chute`}</span><span class="ta-rec">${i === 0 ? 'Record local' : ''}</span></div>`).join('')
      : '<p class="empty-note">Aucun Relais terminé pour le moment. Cinq niveaux d\'affilée, une seule vie : lance-toi.</p>';
    return `
    <section class="glass mode-panel marathon-panel relais-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('bolt', 14)} Mode Relais</span>
          <h2>Cinq niveaux d'affilée, une vie partagée</h2>
          <p>Le Relais enchaîne cinq niveaux fixes sans pause : le dernier seuil de L'Horloge Inverse, puis les quatre niveaux des Fondations. Une seule vie est partagée entre les cinq niveaux : la moindre chute arrête le run. Un chrono global continue d'un seuil à l'autre, et les ${RELAIS_TOP} meilleurs temps sont conservés dans ce navigateur.</p>
          <div class="mode-facts">
            <span class="chip">${icon('map', 13)} ${RELAIS_COUNT} niveaux d'affilée</span>
            <span class="chip">${icon('heart', 13)} 1 vie partagée</span>
            <span class="chip">${icon('clock', 13)} Chrono global</span>
            <span class="chip">${icon('trophy', 13)} Top ${RELAIS_TOP} local</span>
          </div>
        </div>
        <div class="head-stat"><b>${displayTime(r.bestTime)}</b><span>meilleur Relais · ${st.relaisRuns} terminé(s)</span></div>
      </div>
      <div class="marathon-cta"><button class="btn primary lg" data-action="relais-start">${icon('play', 18)} Lancer le Relais</button></div>
      <h3 class="marathon-title">Les cinq relais</h3>
      <div class="ta-list">${chain}</div>
      <h3 class="marathon-title">Classement local — top ${RELAIS_TOP}</h3>
      <div class="ta-list">${rows}</div>
    </section>`;
  }

  private viewEpreuve(): string {
    const ep = this.save.epreuve;
    const st = this.save.stats;
    const tiers = EPREUVE_TIER_NAMES.map((name, i) => `<li style="--tc:${EPREUVE_TIER_ACCENTS[i]}"><span class="tier-roman">${['I', 'II', 'III', 'IV', 'V'][i]}</span><span><b>${name}</b><small>vagues ${i * 3 + 1} à ${(i + 1) * 3} · multiplicateur ×${[1, 1.25, 1.5, 1.8, 2.2][i]}</small></span></li>`).join('');
    const rows = ep.scores.length
      ? ep.scores
          .map((r, i) => `<div class="epreuve-row"><span class="er-rank">#${i + 1}</span><b class="er-score">${displayScore(r.score)}</b><span class="er-wave">Vague ${r.wave}</span><span class="er-tier">${EPREUVE_TIER_NAMES[epreuveTier(Math.max(0, r.wave - 1))]}</span><small>${new Date(r.date).toLocaleDateString('fr-FR')}</small></div>`)
          .join('')
      : '<p class="empty-note">Aucun score inscrit. L\'arène attend son premier souffle.</p>';
    return `
    <section class="glass mode-panel epreuve-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('flame', 14)} L'Épreuve</span>
          <h2>L'arène sans fin</h2>
          <p>Des vagues d'obstacles générées en rythme, calées sur le tempo (138 BPM, 8 temps par vague). La difficulté monte par palier : chaque palier ajoute orbes, fossés, doubles sauts, rangs de ronces et fleurs de rappel. Des bonus (cruches de vitesse, fleurs, fragments d'aurore) parsèment l'arène, et un multiplicateur récompense les paliers élevés.</p>
          <div class="mode-facts">
            <span class="chip">${icon('heart', 13)} Une seule vie — mort définitive</span>
            <span class="chip">${icon('flame', 13)} 5 paliers · multiplicateur ×1 à ×2,2</span>
            <span class="chip">${icon('shard', 13)} Bonus à ramasser</span>
            <span class="chip">${icon('trophy', 13)} Top ${EPREUVE_TOP} local avec vague atteinte</span>
          </div>
          <div class="record-row">
            <div class="record-box"><span class="eyebrow">Meilleur score</span><b>${displayScore(st.epreuveBestScore)}</b></div>
            <div class="record-box"><span class="eyebrow">Meilleure vague</span><b>${st.epreuveBestWave}</b></div>
            <div class="record-box"><span class="eyebrow">Runs lancés</span><b>${st.epreuveRuns}</b></div>
          </div>
          <div class="mode-actions">
            <button class="btn primary lg" data-action="start-mode" data-mode="epreuve">${icon('play', 18)} Entrer dans l'arène</button>
            <span class="soft-note">Chaque chute met fin au run : le score et la vague atteinte entrent au classement local.</span>
          </div>
        </div>
        <aside class="mh-side">
          <div class="mini-panel">
            <span class="eyebrow">Les cinq paliers</span>
            <ol class="tier-list">${tiers}</ol>
          </div>
        </aside>
      </div>
      <div class="epreuve-board glass">
        <div class="eb-head"><span class="eyebrow">${icon('trophy', 14)} Classement local · Top ${EPREUVE_TOP}</span><span class="chip mini">${ep.scores.length}/${EPREUVE_TOP}</span></div>
        <div class="epreuve-rows">${rows}</div>
      </div>
    </section>`;
  }

  private viewMuseum(): string {
    const mm = this.museumMod;
    if (!mm) {
      void this.ensureMuseum().then(() => {
        if (this.screen === 'museum') this.renderUI();
      }).catch(() => undefined);
      return `<main class="screen page museum-screen"><div class="page-head"><div><span class="eyebrow">Le Musée de VELUM</span><h1>La salle des choses gardées</h1><p class="soft-note">Ouverture du Musée…</p></div></div></main>`;
    }
    const { CONCEPT_BOOK, MUSEUM_FRAGMENTS, MUSEUM_TRACKS, guardianArtSvg, swatchHtml, worldArtSvg } = mm;
    const ctx = makeContext(this.save);
    const unlockedCos = new Set(this.save.cosmeticsUnlocked);
    const tabs: ['cosmetics' | 'concepts' | 'tracks' | 'achievements' | 'fragments', string, string, string][] = [
      ['cosmetics', 'Cosmétiques', 'palette', `${COSMETICS.length}`],
      ['concepts', 'Carnet de concepts', 'book', `${CONCEPT_BOOK.length}`],
      ['tracks', 'Musiques', 'sound', `${MUSEUM_TRACKS.length}`],
      ['achievements', 'Succès', 'trophy', `${ACHIEVEMENTS.length}`],
      ['fragments', 'Fragments', 'quill', `${MUSEUM_FRAGMENTS.length}`],
    ];
    let body = '';
    if (this.museumTab === 'cosmetics') {
      const cats: [CosmeticCategory, string][] = [
        ['skin', 'Apparences'],
        ['trail', 'Traînées'],
        ['particles', 'Particules'],
        ['palette', 'Palettes'],
        ['victory', 'Victoires'],
      ];
      body = cats
        .map(([cat, label]) => {
          const cards = cosmeticsByCategory(cat)
            .map((c) => {
              const open = c.unlocked(ctx) || unlockedCos.has(c.id);
              return `<article class="museum-card cos-card ${open ? '' : 'locked'}">
                <div class="mc-top">${swatchHtml(c.preview)}${open ? `<span class="done-badge">${icon('check', 12)} ${this.save.cosmeticsUnlocked.includes(c.id) ? (this.save.selected[cat] === c.id ? 'Porté' : 'Acquis') : 'Débloqué'}</span>` : `<span class="lock-pill">${icon('lock', 12)} Scellé</span>`}</div>
                <h4>${esc(c.name)}</h4>
                <p>${esc(c.description)}</p>
                <small class="mc-req">${icon(open ? 'check' : 'lock', 11)} ${esc(c.requirement)}</small>
              </article>`;
            })
            .join('');
          return `<div class="museum-cat"><span class="eyebrow">${label} · ${cosmeticsByCategory(cat).length}</span><div class="museum-grid">${cards}</div></div>`;
        })
        .join('');
    } else if (this.museumTab === 'concepts') {
      body = `<div class="concept-grid">${CONCEPT_BOOK.map(
        (c) => `<article class="concept-card ${c.kind}" style="--ca:${c.palette[0]};--cb:${c.palette[1]}">
          <div class="concept-art">${c.kind === 'world' ? worldArtSvg(Number(c.id.split('-')[1])) : guardianArtSvg(Number(c.roman ? ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].indexOf(c.roman) : 0), c.palette[0], c.palette[1])}</div>
          <div class="concept-copy">
            <span class="eyebrow">${c.kind === 'world' ? 'Monde' : 'Gardien'} ${esc(c.roman)}</span>
            <h3>${esc(c.name)}</h3>
            <p class="cc-sub">${esc(c.subtitle)}</p>
            <p>${esc(c.creation)}</p>
            ${c.levels && c.levels.length ? `<div class="concept-levels">${c.levels.map((n) => `<span class="chip mini">${esc(n)}</span>`).join('')}</div>` : ''}
          </div>
        </article>`,
      ).join('')}</div>`;
    } else if (this.museumTab === 'tracks') {
      const rows = MUSEUM_TRACKS.map(
        (t, i) => `<div class="track-row ${this.museumTrack === t.id ? 'playing' : ''}">
          <span class="tr-num">${String(i + 1).padStart(2, '0')}</span>
          <span class="tr-name"><b>${esc(t.title)}</b><small>${esc(t.subtitle)}</small></span>
          <span class="tr-origin">${esc(t.origin)}</span>
          <span class="tr-bpm">${t.bpm} BPM</span>
          <button class="btn ${this.museumTrack === t.id ? 'primary' : 'ghost'} sm" data-action="${this.museumTrack === t.id ? 'museum-stop' : 'museum-play'}" data-id="${t.id}">${icon(this.museumTrack === t.id ? 'pause' : 'play', 13)} ${this.museumTrack === t.id ? 'Arrêter' : 'Écouter'}</button>
        </div>`,
      ).join('');
      body = `<div class="track-list">${rows}</div>`;
    } else if (this.museumTab === 'fragments') {
      const english = this.storyLang === 'en';
      const storyUnlocked = new Set(unlockedStoryIds(ctx));
      const chronUnlocked = new Set(chronicleIdsUnlocked(ctx.stars, ctx.bossesDefeated));
      const read = new Set(this.save.storyRead ?? []);
      const cards = MUSEUM_FRAGMENTS.map((f) => {
        const unlocked = f.kind === 'story' ? storyUnlocked.has(f.id) : chronUnlocked.has(f.id);
        const isRead = read.has(f.id);
        const title = english ? f.titleEn : f.title;
        const chapter = english ? f.chapterEn : f.chapter;
        const hint = english ? f.hintEn : f.hint;
        const kind = f.kind === 'story' ? 'Récit' : english ? 'Chronicle' : 'Chronique';
        const status = isRead
          ? `${icon('check', 12)} ${english ? 'Read' : 'Lu'}`
          : unlocked
            ? english ? 'Unlocked · not read' : 'Débloqué · non lu'
            : f.kind === 'chronicle' && f.isFinal
              ? english ? 'Defeat the five Guardians' : 'Vaincre les cinq Gardiens'
              : f.kind === 'chronicle'
                ? `${icon('star', 11)} ${f.stars} ${english ? 'stars' : 'étoiles'}`
                : english ? 'Campaign progress' : 'Progression de la campagne';
        return `<article class="museum-frag-card ${unlocked ? '' : 'locked'} ${isRead ? 'read' : ''}">
          <span class="eyebrow">${kind} ${String(f.order).padStart(2, '0')} · ${esc(chapter)}</span>
          <h4>${unlocked ? esc(title) : `${icon('lock', 13)} ${english ? 'Locked fragment' : 'Fragment scellé'}`}</h4>
          <p>${esc(hint)}</p>
          <small>${status}</small>
        </article>`;
      }).join('');
      body = `<div class="museum-frag-list">${cards}</div>`;
    } else {
      const rows = ACHIEVEMENTS.map((a) => {
        const prog = achievementProgress(a, ctx);
        const got = Boolean(this.save.achievements[a.id]) || prog.done;
        return `<div class="museum-ach-row ${got ? 'on' : ''}" style="${got ? '--ac:' + (prog.done ? '#ffd36a' : '#8fe3c0') : ''}">
          <span class="ma-ico">${icon(a.icon, 18)}</span>
          <span class="ma-copy"><b>${esc(a.name)}</b><small>${esc(a.description)}</small></span>
          <span class="ma-prog">${got ? icon('check', 14) : `${prog.value}/${prog.target}`}</span>
          <span class="ma-unit">${esc(a.unit)}</span>
        </div>`;
      }).join('');
      body = `<div class="museum-ach-list">${rows}</div>`;
    }
    return `
    <main class="screen page museum-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">${icon('diamond', 14)} Le Musée de VELUM</span>
          <h1>La salle des choses gardées</h1>
          <p>Une galerie sobre et rapide : les ${COSMETICS.length} cosmétiques avec leur description, le carnet de concepts des ${WORLDS.length} mondes et des ${BOSSES.length} Gardiens, les ${MUSEUM_TRACKS.length} musiques écoutables avec leur monde d'origine, les ${ACHIEVEMENTS.length} succès consultables et les ${MUSEUM_FRAGMENTS.length} fragments du Récit et de la Chronique, en français et en anglais.</p>
        </div>
        <div class="head-stat"><b>${Object.keys(this.save.achievements).length}/${ACHIEVEMENTS.length}</b><span>succès · ${this.save.stats.museumVisits} visite${this.save.stats.museumVisits > 1 ? 's' : ''}</span></div>
      </div>
      <div class="seg-tabs museum-tabs" role="tablist" aria-label="Salles du Musée">
        ${tabs.map(([t, label, ic, count]) => `<button class="seg-tab ${this.museumTab === t ? 'active' : ''}" role="tab" aria-selected="${this.museumTab === t}" data-action="museum-tab" data-tab="${t}">${icon(ic, 16)} ${label} <i class="tab-count">${count}</i></button>`).join('')}
      </div>
      <section class="museum-body glass" data-museum-tab="${this.museumTab}">${body}</section>
    </main>`;
  }

  private viewMirror(): string {
    const ctx = makeContext(this.save);
    const rows = MIRROR_LEVELS.map((l) => {
      const unlocked = isLevelUnlocked(this.save, l.index);
      const rec = this.save.mirror?.[l.id];
      const world = themeForWorld(l.world);
      if (!unlocked) {
        return `<div class="ta-row locked mirror-row"><span class="ta-num">${String(l.index + 1).padStart(2, '0')}</span><span class="ta-name"><b>${esc(l.name)}</b><small>${world.roman} · ${world.short}</small></span>${diffBadge(l.difficulty)}<span class="ta-rec">${icon('lock', 14)} Scellé en campagne</span><span class="ta-go"></span></div>`;
      }
      return `<div class="ta-row mirror-row">
        <span class="ta-num">${String(l.index + 1).padStart(2, '0')}</span>
        <span class="ta-name"><b>${esc(l.name)}</b><small>${world.roman} · ${world.short} · ${displayTime(l.parTime)} pour l'or</small></span>
        ${diffBadge(l.difficulty)}
        <span class="ta-par">${rec?.completed ? `${starsHtml(rec.stars ?? 0)} ${shardsHtml(maskShards(rec.fragmentsMask ?? 0), 12)}` : '<span class="muted">Reflet intact</span>'}</span>
        <span class="ta-rec">${rec?.bestTime ? `${icon('clock', 14)} ${displayTime(rec.bestTime)}` : '<span class="muted">Aucun record miroir</span>'}</span>
        <span class="ta-go"><button class="btn ${rec?.completed ? 'ghost' : 'primary'} sm" data-action="mirror-start" data-id="${l.id}">${icon('mirror', 14)} ${rec?.completed ? 'Refaire' : 'Inverser'}</button></span>
      </div>`;
    }).join('');
    return `
    <section class="glass mode-panel mirror-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('mirror', 14)} Mode Miroir</span>
          <h2>Le rêve, vu de l'autre côté</h2>
          <p>Chaque niveau historique de la campagne (29 seuils) se rejoue inversé : décor et obstacles sont réfléchis avec leurs cues, les forteresses et les diapasons sont ré-accordés, la musique reste exactement la même. Les records miroir sont conservés à part, avec leurs propres étoiles et trois succès dédiés.</p>
          <div class="mode-facts">
            <span class="chip">${icon('map', 13)} ${ctx.mirrorCompleted}/${MIRROR_LEVELS.length} reflets franchis</span>
            <span class="chip">${icon('star', 13)} Mêmes règles d'étoiles</span>
            <span class="chip">${icon('trophy', 13)} 3 succès du Miroir</span>
          </div>
        </div>
        <div class="head-stat"><b>${ctx.mirrorCompleted}/${MIRROR_LEVELS.length}</b><span>niveaux miroir terminés</span></div>
      </div>
      <div class="ta-list">${rows}</div>
    </section>`;
  }

  private viewChrono(): string {
    const worlds = chronoWorlds(this.save);
    const closedCount = worlds.filter((w) => w.closed && w.world < CHRONO_SEAL_WORLDS).length;
    const seal = closedCount >= CHRONO_SEAL_WORLDS;
    const chips = worlds
      .map((w) => {
        const def = WORLDS[w.world];
        const required = w.world < CHRONO_SEAL_WORLDS;
        return `<div class="chrono-seal-chip ${w.closed ? 'on' : ''} ${required ? '' : 'bonus'}" style="--wa:${def.accent}" data-chrono-world="${w.world}" data-chrono-closed="${w.closed}">
          <span class="csc-roman">${def.roman}</span>
          <span class="csc-name">${def.short}</span>
          <span class="csc-state">${w.closed ? `${icon('check', 12)} Bouclé` : `${w.gold}/${w.levels} or${required ? '' : ' · bonus'}`}</span>
        </div>`;
      })
      .join('');
    const sections = worlds
      .map((w) => {
        const def = WORLDS[w.world];
        const required = w.world < CHRONO_SEAL_WORLDS;
        const levels = CAMPAIGN_LEVELS.filter((l) => l.world === w.world);
        const rows = levels
          .map((l) => {
            const unlocked = isLevelUnlocked(this.save, l.index) && Boolean(this.save.levels[l.id]?.completed);
            const rec = this.save.timeAttack[l.id];
            if (!unlocked) {
              return `<div class="ta-row locked"><span class="ta-num">${String(l.index + 1).padStart(2, '0')}</span><span class="ta-name"><b>${esc(l.name)}</b><small>${def.roman} · ${def.short}</small></span>${diffBadge(l.difficulty)}<span class="ta-rec">${icon('lock', 14)} À débloquer</span><span class="ta-go"></span></div>`;
            }
            return `<div class="ta-row">
              <span class="ta-num">${String(l.index + 1).padStart(2, '0')}</span>
              <span class="ta-name"><b>${esc(l.name)}</b><small>Or ≤ ${displayTime(l.parTime)}</small></span>
              ${diffBadge(l.difficulty)}
              <span class="ta-rec">${rec ? `${icon('clock', 14)} ${displayTime(rec.bestTime)} ${medalChip(rec.medal)}` : '<span class="muted">Aucun temps</span>'}</span>
              <span class="ta-go"><button class="btn primary sm" data-action="timeattack-start" data-id="${l.id}">${icon('play', 14)} Courir</button></span>
            </div>`;
          })
          .join('');
        return `<div class="chrono-world" data-chrono-section="${w.world}">
          <div class="cw-head" style="--wa:${def.accent}">
            <div class="cw-title"><span class="cw-ico">${icon(WORLD_ICONS[w.world], 18)}</span><div><b>${def.roman} · ${def.name}</b><small>${w.recorded}/${w.levels} temps inscrits · ${w.gold}/${w.levels} médailles d'or · meilleur temps du monde : ${w.totalTime !== null ? displayTime(w.totalTime) : '—'}</small></div></div>
            ${w.closed ? `<span class="done-badge">${icon('check', 13)} Monde bouclé${required ? '' : ' (bonus)'}</span>` : `<span class="open-badge">${w.gold}/${w.levels} or</span>`}
          </div>
          <div class="ta-list">${rows}</div>
        </div>`;
      })
      .join('');
    return `
    <section class="glass mode-panel chrono-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('clock', 14)} Mode Chrono</span>
          <h2>Le meilleur temps, niveau par niveau, monde par monde</h2>
          <p>Chaque niveau terminé en campagne ouvre sa course chronométrée : la Chronostase est scellée, le chrono tourne en temps réel, et chaque course réussie inscrit ton meilleur temps pour le niveau et pour son monde. Un monde est <b>bouclé</b> quand tous ses niveaux ont leur médaille d'or. Boucle les cinq premiers mondes pour décrocher le <b>Sceau des Cinq Mondes</b>.</p>
        </div>
        <div class="chain-seal ${seal ? 'on' : ''}" data-chrono-seal="${seal}">
          <span class="cs-ico">${icon('medal', 30)}</span>
          <b>Sceau des Cinq Mondes</b>
          <small>${seal ? 'Décroché — les cinq mondes sont bouclés en or.' : `${closedCount}/${CHRONO_SEAL_WORLDS} mondes bouclés en or`}</small>
        </div>
      </div>
      <div class="chrono-seals">${chips}</div>
      <div class="chrono-worlds">${sections}</div>
    </section>`;
  }

  private viewBosses(): string {
    const cards = BOSSES.map((b) => {
      const unlocked = isBossUnlocked(this.save, b.id);
      const rec = this.save.bosses[b.id];
      const done = Boolean(rec?.defeated);
      const phaseChips = (b.level.boss?.phases ?? []).map((p) => `<span class="chip mini">${esc(p.label)}</span>`).join('');
      const action = unlocked
        ? `<button class="btn ${done ? 'ghost' : 'primary'} lg" data-action="boss-start" data-id="${b.id}">${icon(done ? 'retry' : 'mask', 18)} ${done ? 'Réaffronter' : 'Affronter le Gardien'}</button>`
        : `<span class="lock-pill">${icon('lock', 14)} ${esc(b.unlockHint)}</span>`;
      return `<article class="glass boss-card ${unlocked ? '' : 'locked'} ${done ? 'done' : ''}" style="--ba:${b.accent};--ba2:${b.accent2}">
        <div class="boss-card-art"><span class="boss-orbit"></span>${icon('mask', 44)}</div>
        <div class="boss-card-copy">
          <span class="eyebrow">Gardien ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][b.order]} · ${esc(b.epithet)}</span>
          <div class="boss-card-title"><h2>${esc(b.name)}</h2>${done ? `<span class="done-badge">${icon('check', 13)} Vaincu</span>` : unlocked ? '<span class="open-badge">Ouvert</span>' : ''}</div>
          <p>${esc(b.blurb)}</p>
          <div class="boss-phases">${phaseChips}</div>
          <div class="boss-facts">
            <span class="chip mini">${icon('heart', 12)} 3 paliers de santé</span>
            <span class="chip mini">${icon('wave', 12)} ${b.level.bpm} BPM</span>
            <span class="chip mini">${icon('spark', 12)} ${trackFor(b.level.trackId).title}</span>
            <span class="chip mini">${diffBadge(b.level.difficulty)}</span>
          </div>
          <div class="boss-record">
            <span>${rec?.bestTime ? `${icon('clock', 13)} Meilleur temps : ${displayTime(rec.bestTime)}` : 'Aucun temps inscrit'}</span>
            <span>${rec ? `${rec.completions} victoire${rec.completions > 1 ? 's' : ''} · ${rec.deaths} chute${rec.deaths > 1 ? 's' : ''}` : 'Jamais affronté'}</span>
          </div>
          <div class="boss-actions">${action}</div>
        </div>
      </article>`;
    }).join('');
    return `
    <section class="mode-panel plain boss-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('mask', 14)} Gardiens des Heures</span>
          <h2>Dix boss musicaux, dix pistes dédiées</h2>
          <p>Chaque Gardien attaque en rythme : ses colonnes de lumière et ses notes noires s'annoncent une mesure à l'avance, et chaque mesure change de phrase à chaque phase. Trois paliers de santé à briser ; une chute relance au début de la phase en cours, pas du combat. Chaque Gardien a sa propre piste, synchronisée, avec montées et transitions.</p>
        </div>
        <div class="head-stat"><b>${BOSSES.filter((b) => this.save.bosses[b.id]?.defeated).length}/${BOSSES.length}</b><span>Gardiens vaincus</span></div>
      </div>
      <div class="boss-grid">${cards}</div>
    </section>`;
  }

  private viewDaily(): string {
    const key = dateKeyUTC();
    const level = buildDaily(key);
    const mod = dailyModifier(key);
    const world = themeForWorld(level.world);
    const rec = this.save.daily[key];
    const streak = dailyStreakFrom(this.save);
    const now = new Date();
    const days: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      d.setUTCDate(d.getUTCDate() - i);
      days.push(dateKeyUTC(d));
    }
    const strip = days
      .map((k) => {
        const done = Boolean(this.save.daily[k]?.completed);
        const isToday = k === key;
        const d = new Date(`${k}T12:00:00Z`);
        const wd = new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow', timeZone: 'UTC' }).format(d);
        return `<div class="day-cell ${done ? 'done' : ''} ${isToday ? 'today' : ''}" title="${k}${done ? ' · réussi' : ''}"><span>${wd}</span><b>${d.getUTCDate()}</b>${done ? icon('check', 12) : ''}</div>`;
      })
      .join('');
    const mods: EndlessModifier[] = ['noChrono', 'noLeft', 'noHud', 'fragmentsRequired'];
    return `
    <section class="glass mode-hero daily-hero" style="--wa:${world.accent};--wa2:${world.accent2}">
      <div class="mh-copy">
        <span class="eyebrow">${icon('moon', 14)} Rituel du jour · ${formatFrDate(key)}</span>
        <h2>${esc(level.name)}</h2>
        <p class="wh-tag">« ${esc(level.subtitle)} »</p>
        <p>Chaque jour à minuit (heure universelle), le Journal compose un nouveau parcours déterministe à partir de motifs éprouvés. Même date, même chemin pour tout le monde.</p>
        <div class="constraint-box">
          <span class="cb-label">Contrainte du jour</span>
          <b>${MODIFIER_LABEL[mod]}</b>
          <p>${MODIFIER_HELP[mod]}</p>
        </div>
        <div class="mode-facts">
          <span class="chip">${icon('map', 13)} Monde ${world.roman} · ${world.short}</span>
          <span class="chip">${icon('wave', 13)} 124 BPM</span>
          <span class="chip">${icon('shard', 13)} 3 fragments à cueillir</span>
          <span class="chip">${icon('flame', 13)} Série : ${streak} jour${streak > 1 ? 's' : ''}</span>
        </div>
        <div class="mode-actions">
          <button class="btn primary lg" data-action="start-mode" data-mode="daily">${icon('play', 18)} ${rec?.completed ? 'Refaire le rituel' : 'Accomplir le rituel'}</button>
          ${rec?.completed ? `<span class="done-badge">${icon('check', 14)} Rituel accompli · meilleur score ${displayScore(rec.score)}</span>` : ''}
        </div>
      </div>
      <aside class="mh-side">
        <div class="mini-panel">
          <span class="eyebrow">Les sept derniers jours</span>
          <div class="week-strip">${strip}</div>
        </div>
        <div class="mini-panel">
          <span class="eyebrow">Contraintes qui tournent</span>
          <ul class="plain-list">${mods.map((m) => `<li class="${m === mod ? 'current' : ''}">${icon(m === mod ? 'check' : 'spark', 13)} <span><b>${MODIFIER_LABEL[m]}</b> — ${MODIFIER_HELP[m]}</span></li>`).join('')}</ul>
        </div>
      </aside>
    </section>`;
  }

  private viewEndless(): string {
    const st = this.save.stats;
    const tiers = TIER_NAMES.map((name, i) => {
      const from = 3 + i * 28;
      return `<li style="--tc:${ENDLESS_TIER_ACCENTS[i]}"><span class="tier-roman">${['I', 'II', 'III', 'IV', 'V'][i]}</span><span><b>${name}</b><small>à partir de ${from} temps · palier ${i + 1}/5</small></span></li>`;
    }).join('');
    return `
    <section class="glass mode-hero endless-hero">
      <div class="mh-copy">
        <span class="eyebrow">${icon('infinity', 14)} Mode Endless</span>
        <h2>La Course sans Fin</h2>
        <p class="wh-tag">« Le Zénith se souvient de chaque foulée. »</p>
        <p>Un parcours assemblé en continu à partir de motifs faits main. La difficulté grimpe à chaque palier : souffles, fleurs de rappel, courants, puits et marées s'enchaînent de plus en plus vite. Vous disposez de trois souffles : chaque chute consumée vous renvoie au dernier sol sûr.</p>
        <div class="mode-facts">
          <span class="chip">${icon('wave', 13)} 138 BPM</span>
          <span class="chip">${icon('heart', 13)} 3 souffles</span>
          <span class="chip">${icon('flame', 13)} Difficulté croissante par palier</span>
          <span class="chip">${icon('clock', 13)} 0,43 s par temps</span>
        </div>
        <div class="record-row">
          <div class="record-box"><span class="eyebrow">Meilleure distance</span><b>${displayDistance(this.save.endless.bestDistance)}</b></div>
          <div class="record-box"><span class="eyebrow">Meilleur score</span><b>${displayScore(this.save.endless.bestScore)}</b></div>
          <div class="record-box"><span class="eyebrow">Courses lancées</span><b>${st.endlessRuns}</b></div>
        </div>
        <div class="mode-actions">
          <button class="btn primary lg" data-action="start-mode" data-mode="endless">${icon('play', 18)} Lancer la course</button>
          <span class="soft-note">Le parcours s'allonge sans fin : chaque palier franchie ajoute un nouveau tronçon.</span>
        </div>
      </div>
      <aside class="mh-side">
        <div class="mini-panel">
          <span class="eyebrow">Les cinq paliers</span>
          <ol class="tier-list">${tiers}</ol>
        </div>
        <div class="mini-panel">
          <span class="eyebrow">Barème du score</span>
          <ul class="plain-list">
            <li>${icon('arrow-right', 13)} <span>1 point par décimètre parcouru</span></li>
            <li>${icon('shard', 13)} <span>+150 par fragment d'aurore cueilli</span></li>
            <li>${icon('flame', 13)} <span>+200 par palier atteint</span></li>
            <li>${icon('wave', 13)} <span>+10 par combo rythmique maximal</span></li>
            <li>${icon('trophy', 13)} <span>+1 000 si la course est terminée</span></li>
          </ul>
          <p class="soft-note">Chaque palier franchi ajoute un nouveau tronçon au parcours.</p>
        </div>
      </aside>
    </section>`;
  }

  private viewTimeAttack(): string {
    const rows = CAMPAIGN_LEVELS.map((l) => {
      const unlocked = isLevelUnlocked(this.save, l.index) && Boolean(this.save.levels[l.id]?.completed);
      const rec = this.save.timeAttack[l.id];
      const world = themeForWorld(l.world);
      if (!unlocked) {
        return `<div class="ta-row locked"><span class="ta-num">${String(l.index + 1).padStart(2, '0')}</span><span class="ta-name"><b>${esc(l.name)}</b><small>${world.roman} · ${world.short}</small></span>${diffBadge(l.difficulty)}<span class="ta-par">Or : ${displayTime(l.parTime)}</span><span class="ta-rec">${icon('lock', 14)} À débloquer</span><span class="ta-go"></span></div>`;
      }
      return `<div class="ta-row">
        <span class="ta-num">${String(l.index + 1).padStart(2, '0')}</span>
        <span class="ta-name"><b>${esc(l.name)}</b><small>${world.roman} · ${world.short} · ${displayTime(l.parTime)} pour l'or</small></span>
        ${diffBadge(l.difficulty)}
        <span class="ta-par">Argent ≤ ${displayTime(l.parTime * 1.15 + 0.4)}</span>
        <span class="ta-rec">${rec ? `${icon('clock', 14)} ${displayTime(rec.bestTime)} ${medalChip(rec.medal)}` : '<span class="muted">Aucun record</span>'}</span>
        <span class="ta-go"><button class="btn primary sm" data-action="timeattack-start" data-id="${l.id}">${icon('play', 14)} Courir</button></span>
      </div>`;
    }).join('');
    return `
    <section class="glass mode-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('hourglass', 14)} Contre-la-montre</span>
          <h2>Une seule règle : le chrono</h2>
          <p>Le temps réel s'écoule sans ralentissement : la Chronostase est scellée et les chutes reprennent au début ou à l'ancre du niveau. Chaque niveau terminé en campagne débloque sa course. Décrochez l'or, l'argent ou le bronze selon le temps.</p>
        </div>
        <div class="medal-legend">
          <span class="medal-chip" style="--mc:${MEDAL_COLOR.or}">${icon('medal', 14)} Or</span>
          <span class="medal-chip" style="--mc:${MEDAL_COLOR.argent}">${icon('medal', 14)} Argent</span>
          <span class="medal-chip" style="--mc:${MEDAL_COLOR.bronze}">${icon('medal', 14)} Bronze</span>
          <small>Or : temps de référence · Argent : +15 % et 0,4 s · Bronze : au-delà</small>
        </div>
      </div>
      <div class="ta-list">${rows}</div>
    </section>`;
  }

  private viewChallenges(): string {
    const cards = CHALLENGES.map((c) => {
      const level = getLevel(c.levelId)!;
      const world = themeForWorld(level.world);
      const unlocked = isChallengeUnlocked(this.save, c);
      const rec = this.save.challenges[c.id];
      const done = Boolean(rec?.completed);
      const actions = unlocked
        ? `<button class="btn ${done ? 'ghost' : 'primary'}" data-action="challenge-start" data-id="${c.id}">${icon(done ? 'retry' : 'flame', 15)} ${done ? 'Refaire le défi' : 'Relever le défi'}</button>`
        : `<span class="lock-pill">${icon('lock', 14)} Terminez « ${esc(level.name)} » en campagne</span>`;
      return `
      <article class="contract-card ${unlocked ? '' : 'locked'} ${done ? 'done' : ''}">
        <div class="cc-top">
          <span class="cc-num">Contrat ${String(c.index + 1).padStart(2, '0')}</span>
          ${done ? `<span class="done-badge">${icon('check', 13)} Réussi</span>` : unlocked ? '<span class="open-badge">Ouvert</span>' : `<span class="lock-pill">${icon('lock', 13)} Scellé</span>`}
        </div>
        <h3>${esc(c.name)}</h3>
        <p class="cc-lore">« ${esc(c.lore)} »</p>
        <div class="cc-level">
          <span class="chip mini">${icon('map', 12)} ${world.roman} · ${esc(level.name)}</span>
          ${diffBadge(level.difficulty)}
          <span class="chip mini">${icon('clock', 12)} Seuil d'or : ${displayTime(level.parTime)}</span>
          ${c.timeLimit ? `<span class="chip mini danger">${icon('hourglass', 12)} Limite : ${displayTime(c.timeLimit)}</span>` : ''}
        </div>
        <div class="cc-mods">${c.modifiers.map((m) => `<span class="mod-chip" title="${MODIFIER_HELP[m]}">${MODIFIER_LABEL[m]}</span>`).join('')}</div>
        <p class="cc-help">${c.modifiers.map((m) => MODIFIER_HELP[m]).join(' ')}</p>
        <div class="cc-foot">
          <span class="cc-best">${rec?.bestTime !== null && rec?.bestTime !== undefined ? `${icon('clock', 13)} Meilleur temps : ${displayTime(rec.bestTime)}` : done ? 'Réussi' : 'Aucun temps inscrit'}</span>
          ${actions}
        </div>
      </article>`;
    }).join('');
    return `
    <section class="mode-panel plain">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('flame', 14)} Défis du Veilleur</span>
          <h2>Huit contrats, huit manières de plier le rêve</h2>
          <p>Chaque contrat reprend un niveau de la campagne avec des contraintes signées. Tous ont été vérifiés par le pilote automatique de VELUM, du premier saut au seuil final. Un défi se débloque en terminant son niveau en campagne.</p>
        </div>
        <div class="head-stat"><b>${makeContext(this.save).challengesCompleted}/8</b><span>défis réussis</span></div>
      </div>
      <div class="contract-grid">${cards}</div>
    </section>`;
  }

  private viewStory(): string {
    if (!this.chronicleMod) {
      void this.ensureChronicle().then(() => {
        if (this.screen === 'story') this.renderUI();
      }).catch(() => undefined);
      return `<section class="glass mode-panel loading-panel"><div class="mp-head"><div><span class="eyebrow">Récit · Chronique de Lumen</span><h2>Chargement…</h2><p class="soft-note">La Chronique arrive dans un instant.</p></div></div></section>`;
    }
    if (!this.storyTextMod) {
      void this.ensureStoryText().then(() => {
        if (this.screen === 'story') this.renderUI();
      }).catch(() => undefined);
    }
    const CHRONICLE = this.chronicleMod.CHRONICLE;
    const chronicleAsFragment = this.chronicleMod.chronicleAsFragment;
    const ctx = makeContext(this.save);
    const english = this.storyLang === 'en';
    const unlocked = new Set(unlockedStoryIds(ctx));
    const read = new Set(this.save.storyRead ?? []);
    const nextUnread = STORY.find((f) => unlocked.has(f.id) && !read.has(f.id));
    const readCount = STORY.filter((f) => read.has(f.id)).length;
    const casts = STORY_CHARACTERS.map(
      (c) => `<article class="glass cast-card" style="--cc:${c.color}">
        <span class="cast-art">${icon(c.id === 'plume' ? 'feather' : 'mask', 30)}</span>
        <div><span class="eyebrow">${esc(c.role)}</span><h3>${esc(c.name)}</h3><p>${esc(c.description)}</p></div>
      </article>`,
    ).join('');
    const cards = STORY.map((f) => {
      const open = unlocked.has(f.id);
      const isRead = read.has(f.id);
      const isNext = open && !isRead;
      const inner = `
        <span class="st-order">${String(f.order + 1).padStart(2, '0')}</span>
        <div class="st-copy">
          <span class="st-chapter">${esc(f.chapter)}</span>
          <h3>${esc(f.title)}</h3>
          <p class="st-speaker">${icon('feather', 13)} ${esc(f.speaker)}</p>
          <p class="st-excerpt">${open ? esc((f.paragraphs[0] ?? f.hint).slice(0, 150)) + '…' : `${icon('lock', 13)} ${esc(f.hint)}`}</p>
        </div>
        <span class="st-state">${isRead ? `<span class="done-badge">${icon('check', 13)} ${english ? 'Read' : 'Lu'}</span>` : open ? `<span class="open-badge">${english ? 'To read' : 'À lire'}</span>` : `<span class="lock-pill">${icon('lock', 13)} ${english ? 'Sealed' : 'Scellé'}</span>`}</span>`;
      return open
        ? `<button class="story-card ${isRead ? 'read' : ''} ${isNext ? 'is-next' : ''}" data-action="story-open" data-id="${f.id}">${inner}</button>`
        : `<div class="story-card locked" aria-disabled="true">${inner}</div>`;
    }).join('');
    // v2.3: La Chronique de Lumen — 12 fragments débloqués par les étoiles + épilogue final (5 Gardiens).
    const chronUnlocked = new Set(chronicleIdsUnlocked(ctx.stars, ctx.bossesDefeated));
    const chronRead = CHRONICLE.filter((f) => read.has(f.id)).length;
    const chronCards = CHRONICLE.map((f) => {
      const open = chronUnlocked.has(f.id);
      const isRead = read.has(f.id);
      const view = chronicleAsFragment(f, this.storyLang);
      const inner = `
        <span class="st-order">${f.final ? '✦' : String(f.order + 1).padStart(2, '0')}</span>
        <div class="st-copy">
          <span class="st-chapter">${esc(view.chapter)}</span>
          <h3>${esc(view.title)}</h3>
          <p class="st-speaker">${icon('feather', 13)} ${esc(view.speaker)}</p>
          <p class="st-excerpt">${open ? esc(view.paragraphs[0].slice(0, 150)) + '…' : `${icon(f.final ? 'crown' : 'star', 13)} ${esc(view.hint)}`}</p>
        </div>
        <span class="st-state">${isRead ? `<span class="done-badge">${icon('check', 13)} ${english ? 'Read' : 'Lu'}</span>` : open ? `<span class="open-badge">${english ? 'To read' : 'À lire'}</span>` : `<span class="lock-pill">${icon('lock', 13)} ${english ? 'Sealed' : 'Scellé'}</span>`}</span>`;
      return open
        ? `<button class="story-card chron-card ${f.final ? 'final' : ''} ${isRead ? 'read' : ''} ${!isRead ? 'is-next' : ''}" data-action="story-open" data-id="${f.id}">${inner}</button>`
        : `<div class="story-card chron-card locked ${f.final ? 'final' : ''}" aria-disabled="true">${inner}</div>`;
    }).join('');
    const total = STORY.length + CHRONICLE_TOTAL;
    return `
    <main class="screen page story-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">Récit · Chronique de Lumen · FR / EN</span>
          <h1>${english ? 'The Story of VELUM' : 'Le Récit de VELUM'}</h1>
          <p>${english
            ? 'Ten story fragments unlock as you cross the worlds and defeat the Guardians. Twelve more chronicle fragments unlock with your stars and tell who Lumen is and why he runs; a final epilogue opens when all five Guardians are defeated. All chronicle texts exist in French and English.'
            : 'Dix fragments d’histoire se débloquent en traversant les mondes et en vainquant les Gardiens. Douze fragments de la Chronique de Lumen se débloquent avec les étoiles et racontent qui est Lumen et pourquoi il court ; un épilogue final s’ouvre quand les cinq Gardiens sont vaincus. Tous les textes de la Chronique existent en français et en anglais.'}</p>
          <div class="story-lang">
            <button class="btn ${!english ? 'primary' : 'ghost'} sm" data-action="story-lang" data-lang="fr">FR</button>
            <button class="btn ${english ? 'primary' : 'ghost'} sm" data-action="story-lang" data-lang="en">EN</button>
          </div>
        </div>
        <div class="head-stat"><b>${readCount + chronRead}/${total}</b><span>${english ? 'fragments read' : 'fragments lus'}</span></div>
      </div>
      <section class="story-cast">${casts}</section>
      <div class="story-progress glass">
        <div class="bar"><i style="width:${Math.round((readCount / STORY.length) * 100)}%"></i></div>
        <span>${readCount}/${STORY.length} ${english ? 'story fragments read' : 'fragments du Récit lus'}${nextUnread ? ` · ${english ? 'next' : 'prochain'} : « ${esc(nextUnread.title)} »` : readCount >= STORY.length ? (english ? ' · Story complete' : ' · Récit complet') : ''}</span>
      </div>
      <div class="story-grid">${cards}</div>
      <div class="chron-head glass">
        <div>
          <span class="eyebrow">${icon('star', 14)} ${english ? 'Chronicle of Lumen' : 'Chronique de Lumen'}</span>
          <h2>${english ? 'Who Lumen is, and why he runs' : 'Qui est Lumen, et pourquoi il court'}</h2>
          <p>${english ? 'Twelve fragments unlock with your stars (6, 12, 20, 28, 38, 48, 58, 70, 82, 94, 106) ; the final epilogue opens when the five Guardians are defeated.' : 'Douze fragments se débloquent avec tes étoiles (6, 12, 20, 28, 38, 48, 58, 70, 82, 94, 106) ; l’épilogue final s’ouvre quand les cinq Gardiens sont vaincus.'}</p>
          <div class="bar"><i style="width:${Math.round((chronRead / CHRONICLE.length) * 100)}%"></i></div>
          <span class="chron-count">${chronRead}/${CHRONICLE.length} ${english ? 'chronicle fragments read' : 'fragments de la Chronique lus'} · ${icon('star', 12)} ${ctx.stars}/${STAR_MAX} · ${icon('crown', 12)} ${ctx.bossesDefeated}/${BOSSES.length}</span>
        </div>
      </div>
      <div class="story-grid chron-grid">${chronCards}</div>
    </main>`;
  }

  private viewPractice(): string {
    const unlocked = CAMPAIGN_LEVELS.filter((l) => isLevelUnlocked(this.save, l.index));
    if (!unlocked.some((l) => l.id === this.practiceId)) {
      this.practiceId = unlocked[Math.min(unlocked.length - 1, nextLevelIndex(this.save))]?.id ?? 'l01';
    }
    const level = getLevel(this.practiceId) ?? CAMPAIGN_LEVELS[0];
    const world = themeForWorld(level.world);
    const options = unlocked
      .map(
        (l) => `<button class="pick-row ${l.id === this.practiceId ? 'active' : ''}" data-action="practice-select" data-id="${l.id}">
          <span class="pr-num">${String(l.index + 1).padStart(2, '0')}</span>
          <span class="pr-name">${esc(l.name)}<small>${WORLDS[l.world].roman} · ${WORLDS[l.world].short}</small></span>
          ${diffBadge(l.difficulty)}
          ${l.id === this.practiceId ? icon('check', 16) : ''}
        </button>`,
      )
      .join('');
    return `
    <main class="screen page practice-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">Entraînement</span>
          <h1>Apprenez le rêve, sans pression</h1>
          <p>Un mode libre pour dompter chaque motif : posez vos propres jalons, ralentissez le temps et recommencez autant que nécessaire. Rien n'est enregistré dans vos statistiques.</p>
        </div>
        <div class="head-stat"><b>${unlocked.length}/${CAMPAIGN_LEVELS.length}</b><span>niveaux accessibles</span></div>
      </div>
      <div class="practice-layout">
        <section class="glass practice-pick">
          <span class="eyebrow">Choisir un niveau</span>
          <div class="pick-list">${options}</div>
        </section>
        <section class="glass practice-detail" style="--wa:${world.accent};--wa2:${world.accent2}">
          <span class="eyebrow">Monde ${world.roman} · ${world.name}</span>
          <h2>${esc(level.name)}</h2>
          <p class="wh-tag">« ${esc(level.subtitle)} »</p>
          <div class="next-meta">${diffBadge(level.difficulty)}<span class="chip mini">${icon('wave', 12)} ${level.bpm} BPM</span><span class="chip mini">${icon('clock', 12)} ${displayTime(level.parTime)}</span><span class="chip mini">${icon('spark', 12)} ${trackFor(level.trackId).title}</span></div>
          <div class="mech-list">${level.mechanics.map((m) => `<span class="chip">${MECHANIC_LABEL[m]}</span>`).join('')}</div>
          <button class="btn primary lg" data-action="practice-start">${icon('target', 18)} S'entraîner sur ce niveau</button>
          <div class="practice-tips">
            <div><span class="tip-ico">${icon('target', 18)}</span><b>Jalons</b><p>Touche <kbd>C</kbd> ou bouton « Jalon » en jeu : Lumen réapparaîtra à cet endroit après chaque chute.</p></div>
            <div><span class="tip-ico">${icon('hourglass', 18)}</span><b>Ralenti</b><p>Le bouton « Ralenti » passe le temps à ×0,65. Le temps ne compte plus, la musique ralentit avec toi.</p></div>
            <div><span class="tip-ico">${icon('keyboard', 18)}</span><b>Contrôles</b><p><kbd>A</kbd>/<kbd>D</kbd> ou flèches pour courir, <kbd>Espace</kbd> pour sauter (double saut en l'air), <kbd>Maj</kbd>/<kbd>K</kbd> pour l'élan, <kbd>E</kbd> pour le voile, <kbd>↑</kbd>/<kbd>↓</kbd> pour changer de couloir (Jardins Suspendus), <kbd>Q</kbd> pour la Chronostase, <kbd>X</kbd> pour la Rature, <kbd>Échap</kbd> pour la pause.</p></div>
          </div>
        </section>
      </div>
    </main>`;
  }

  private cosmeticSwatch(defId: string): string {
    const def = COSMETIC_MAP[defId];
    if (!def) return '';
    const p = def.preview;
    if (def.category === 'skin' || def.category === 'palette') {
      return `<span class="swatch ${def.category}" style="--c1:${p[0]};--c2:${p[1] ?? p[0]};--c3:${p[2] ?? p[1] ?? p[0]}"><i></i><i></i><i></i></span>`;
    }
    if (def.category === 'trail') return `<span class="swatch trail" style="--c1:${p[0]};--c2:${p[1] ?? p[0]}"><i></i></span>`;
    if (def.category === 'particles') return `<span class="swatch particles" style="--c1:${p[0]};--c2:${p[1] ?? p[0]};--c3:${p[2] ?? p[0]}"><i></i><i></i><i></i></span>`;
    return `<span class="swatch victory" style="--c1:${p[0]};--c2:${p[1] ?? p[0]};--c3:${p[2] ?? p[0]}">${icon('crown', 30)}</span>`;
  }

  private viewCustomize(): string {
    const ctx = makeContext(this.save);
    const cats: CosmeticCategory[] = ['skin', 'trail', 'particles', 'palette', 'victory'];
    const tabs = cats
      .map((c) => {
        const list = cosmeticsByCategory(c);
        const owned = list.filter((x) => x.unlocked(ctx)).length;
        return `<button class="seg-tab ${this.cosmeticCat === c ? 'active' : ''}" data-action="cosmetic-cat" data-cat="${c}">${icon(CATEGORY_ICON[c], 16)} ${CATEGORY_LABEL[c]}<span class="tab-count">${owned}/${list.length}</span></button>`;
      })
      .join('');
    const list = cosmeticsByCategory(this.cosmeticCat);
    const cards = list
      .map((def) => {
        const unlocked = def.unlocked(ctx);
        const equipped = this.save.selected[def.category] === def.id;
        const swatch = `<div class="cos-art ${def.category}">${this.cosmeticSwatch(def.id)}</div>`;
        const info = `<div class="cos-info"><div class="cos-head"><b>${esc(def.name)}</b>${equipped ? `<span class="eq-badge">${icon('check', 12)} Équipé</span>` : ''}</div><p>${esc(def.description)}</p><span class="cos-req">${unlocked ? (equipped ? 'Porté par Lumen' : 'Disponible · cliquez pour équiper') : `${icon('lock', 12)} ${esc(def.requirement)}`}</span></div>`;
        return unlocked
          ? `<button class="cos-card ${equipped ? 'equipped' : ''}" data-action="select-cosmetic" data-id="${def.id}" aria-pressed="${equipped}">${swatch}${info}</button>`
          : `<div class="cos-card locked" aria-disabled="true">${swatch}${info}</div>`;
      })
      .join('');
    const selName = (cat: CosmeticCategory) => COSMETIC_MAP[this.save.selected[cat]]?.name ?? '—';
    return `
    <main class="screen page customize-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">Personnalisation</span>
          <h1>L'apparence de votre lumière</h1>
          <p>Apparences, traînées, particules, couleurs et animations de victoire se gagnent uniquement en jouant. Aucun achat, aucune monnaie.</p>
        </div>
        <div class="head-stat"><b>${this.save.cosmeticsUnlocked.length}/${COSMETICS.length}</b><span>cosmétiques débloqués</span></div>
      </div>
      <div class="custom-layout">
        <aside class="glass portrait-panel">
          <span class="eyebrow">Aperçu en direct</span>
          <canvas id="portrait-canvas" class="portrait-canvas" aria-label="Aperçu de Lumen"></canvas>
          <div class="portrait-list">
            <div><span>Apparence</span><b>${esc(selName('skin'))}</b></div>
            <div><span>Traînée</span><b>${esc(selName('trail'))}</b></div>
            <div><span>Particules</span><b>${esc(selName('particles'))}</b></div>
            <div><span>Couleurs</span><b>${esc(selName('palette'))}</b></div>
            <div><span>Victoire</span><b>${esc(selName('victory'))}</b></div>
          </div>
          <p class="soft-note">L'aperçu réagit à la musique du menu.</p>
        </aside>
        <section class="custom-main">
          <div class="seg-tabs wrap">${tabs}</div>
          <div class="cos-grid">${cards}</div>
        </section>
      </div>
    </main>`;
  }

  private viewAchievements(): string {
    const ctx = makeContext(this.save);
    const earned = ACHIEVEMENTS.filter((a) => this.save.achievements[a.id] !== undefined).length;
    const cards = ACHIEVEMENTS.map((a) => {
      const raw = Math.max(0, a.value(ctx));
      const value = Math.min(a.target, raw);
      const done = value >= a.target;
      const pct = Math.round((value / a.target) * 100);
      const ts = this.save.achievements[a.id];
      const date = ts ? new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
      const unit = a.unit;
      return `
      <article class="ach-card ${done ? 'done' : ''}">
        <span class="ach-ico">${icon(a.icon, 22)}</span>
        <div class="ach-body">
          <div class="ach-head"><h3>${esc(a.name)}</h3>${done ? `<span class="done-badge">${icon('check', 12)} ${date}</span>` : `<span class="ach-pct">${pct} %</span>`}</div>
          <p>${esc(a.description)}</p>
          <div class="bar"><i style="width:${pct}%"></i></div>
          <span class="ach-progress">${done ? 'Accompli' : `${value.toLocaleString('fr-FR')} / ${a.target.toLocaleString('fr-FR')} ${unit}`}</span>
        </div>
      </article>`;
    }).join('');
    return `
    <main class="screen page achievements-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">Succès</span>
          <h1>Les ${ACHIEVEMENTS.length} murmures du rêve</h1>
          <p>Chaque succès se débloque automatiquement dès que sa condition est remplie. La progression est enregistrée dans votre sauvegarde locale.</p>
        </div>
        <div class="head-stat"><b>${earned}/${ACHIEVEMENTS.length}</b><span>succès débloqués</span></div>
      </div>
      <div class="ach-grid">${cards}</div>
    </main>`;
  }

  private viewStats(): string {
    const ctx = makeContext(this.save);
    const st = this.save.stats;
    const total = CAMPAIGN_LEVELS.length;
    const worlds = chronoWorlds(this.save);
    const sealedWorlds = worlds.filter((w) => w.closed && w.world < CHRONO_SEAL_WORLDS).length;
    const bossCount = BOSSES.filter((b) => this.save.bosses[b.id]?.defeated).length;
    const mainCards: { ic: string; label: string; value: string; sub: string }[] = [
      { ic: 'clock', label: 'Temps de jeu', value: playTimeLabel(st.playSeconds), sub: 'Toutes sessions enregistrées' },
      { ic: 'map', label: 'Niveaux terminés', value: `${ctx.completed}/${total}`, sub: `${Math.round((ctx.completed / total) * 100)} % de la campagne` },
      { ic: 'star', label: 'Étoiles', value: `${ctx.stars}/${STAR_MAX}`, sub: `${ctx.perfects} niveau(x) sans faute` },
      { ic: 'shard', label: "Fragments d'aurore", value: `${ctx.fragments}/${total * 3}`, sub: 'Trois par niveau de campagne' },
      { ic: 'wave', label: 'Combo rythmique record', value: `×${st.maxCombo}`, sub: 'Actions dans la fenêtre du tempo' },
      { ic: 'trophy', label: 'Score cumulé', value: displayScore(ctx.totalScore), sub: 'Somme des meilleurs scores' },
      { ic: 'infinity', label: 'Mode Endless', value: displayDistance(this.save.endless.bestDistance), sub: `${st.endlessRuns} courses · record ${displayScore(this.save.endless.bestScore)} pts` },
      { ic: 'hourglass', label: 'Contre-la-montre', value: `${ctx.timeAttackRecords}/${total}`, sub: `${ctx.timeAttackGold} médaille(s) d'or · ${st.timeAttackRuns} courses` },
      { ic: 'clock', label: 'Mode Chrono', value: `${sealedWorlds}/${CHRONO_SEAL_WORLDS}`, sub: sealedWorlds >= CHRONO_SEAL_WORLDS ? 'Sceau des Cinq Mondes décroché' : `${ctx.chronoWorldsClosed}/${WORLDS.length} mondes bouclés en or` },
      { ic: 'mirror', label: 'Mode Miroir', value: `${ctx.mirrorCompleted}/${MIRROR_LEVELS.length}`, sub: `${ctx.mirrorPerfects} reflet(s) parfait(s) · ${st.mirrorRuns ?? 0} courses` },
      { ic: 'mask', label: 'Gardiens des Heures', value: `${bossCount}/${BOSSES.length}`, sub: `${st.bossRuns ?? 0} affrontement(s)` },
      { ic: 'flame', label: 'Défis du Veilleur', value: `${ctx.challengesCompleted}/8`, sub: `${st.challengeRuns} tentatives` },
      { ic: 'moon', label: 'Rituels du jour', value: `${ctx.dailyCompleted}`, sub: `Série actuelle : ${ctx.dailyStreak} jour(s) · ${st.dailyRuns} tentatives` },
      { ic: 'quill', label: 'Ratures', value: (st.rewrites ?? 0).toLocaleString('fr-FR'), sub: `${(st.erased ?? 0).toLocaleString('fr-FR')} mur(s) d'encre effacé(s)` },
      { ic: 'sparkles', label: 'Échos', value: (st.echos ?? 0).toLocaleString('fr-FR'), sub: 'Diapasons réglés par ton propre retard' },
      { ic: 'book', label: 'Récit', value: `${ctx.storyRead}/${STORY.length}`, sub: ctx.storyRead >= STORY.length ? 'Tous les fragments lus' : 'Fragments lus' },
      { ic: 'target', label: 'Sauts', value: st.jumps.toLocaleString('fr-FR'), sub: `${st.dashes.toLocaleString('fr-FR')} élans · ${st.bounces} fleurs de rappel` },
      { ic: 'feather', label: 'Chutes', value: st.deaths.toLocaleString('fr-FR'), sub: `${st.phases.toLocaleString('fr-FR')} bascules de voile ou de marée` },
      { ic: 'spark', label: 'Chronostase', value: `${Math.round(st.chronoSeconds)} s`, sub: 'Temps passé à ralentir le rêve' },
      { ic: 'trophy', label: 'Succès', value: `${Object.keys(this.save.achievements).length}/${ACHIEVEMENTS.length}`, sub: `${this.save.cosmeticsUnlocked.length}/${COSMETICS.length} cosmétiques débloqués` },
    ];
    const worldsHtml = WORLDS.map((w, i) => {
      const pct = Math.round((ctx.worldCounts[i] / ctx.worldTotals[i]) * 100);
      return `<div class="world-stat" style="--wa:${w.accent}"><span class="ws-ico">${icon(WORLD_ICONS[i], 18)}</span><div class="ws-main"><div class="ws-head"><b>${w.roman} · ${w.name}</b><span>${ctx.worldCounts[i]}/${ctx.worldTotals[i]}</span></div><div class="bar"><i style="width:${pct}%"></i></div></div></div>`;
    }).join('');
    const diffHtml = DIFFICULTIES.map((d) => {
      const totalD = CAMPAIGN_LEVELS.filter((l) => l.difficulty === d).length;
      return `<div class="diff-stat" style="--dc:${DIFF_COLOR[d]}"><b>${d}</b><span>${ctx.difficultyCompleted[d]}/${totalD}</span></div>`;
    }).join('');
    return `
    <main class="screen page stats-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">Statistiques</span>
          <h1>La mémoire du voyage</h1>
          <p>Tout ce que Lumen a traversé, enregistré automatiquement dans la sauvegarde locale : campagne, modes, Ratures, Échos, Gardiens, Miroir, Chrono et Récit.</p>
        </div>
        <div class="head-stat"><b>${playTimeLabel(st.playSeconds)}</b><span>de rêve éveillé</span></div>
      </div>
      <div class="stat-grid">${mainCards
        .map((c) => `<article class="stat-card"><span class="stat-ico">${icon(c.ic, 18)}</span><span class="stat-label">${c.label}</span><b class="stat-value">${c.value}</b><span class="stat-sub">${c.sub}</span></article>`)
        .join('')}</div>
      <div class="stats-two">
        <section class="glass stat-panel">
          <span class="eyebrow">Progression par monde</span>
          <div class="world-stat-list">${worldsHtml}</div>
        </section>
        <section class="glass stat-panel">
          <span class="eyebrow">Répartition par difficulté</span>
          <div class="diff-stat-row">${diffHtml}</div>
          <p class="soft-note">Easy : Aubes · Normal : Marées, Échos et début du Théâtre · Hard : fin des Échos et du Théâtre · Expert : Horloge de Verre, fin du Zénith et premiers Gardiens · Master : Cœur du Zénith, les deux derniers seuils du Théâtre et L'Horloger Noir.</p>
          <div class="next-meta">
            <span class="chip">${icon('check', 13)} 3 étoiles : terminer, 3 fragments, zéro chute</span>
            <span class="chip">${icon('wave', 13)} Précision : actions dans la fenêtre rythmique</span>
          </div>
        </section>
      </div>
    </main>`;
  }

  private viewSettings(): string {
    const s = this.save.settings;
    const seg = (action: string, key: string, value: string, label: string, current: string) =>
      `<button class="seg-btn ${current === value ? 'active' : ''}" data-action="${action}" data-value="${value}" aria-pressed="${current === value}">${label}</button>`;
    return `
    <main class="screen page settings-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">Réglages</span>
          <h1>Accorder le rêve</h1>
          <p>Volumes séparés pour la musique et les effets, confort visuel, contrôles tactiles et sauvegarde portable. Tout est conservé automatiquement sur cet appareil.</p>
        </div>
      </div>
      <div class="settings-grid">
        <section class="glass set-card">
          <div class="set-head"><span class="set-ico">${icon('sound', 20)}</span><div><h2>Audio</h2><p>Musique et effets sont synthétisés en direct (Web Audio) et réglables séparément.</p></div></div>
          <label class="range-row" for="set-music">
            <span class="range-label">${icon('wave', 16)} Musique <i>Volume de la bande-son</i></span>
            <input id="set-music" type="range" min="0" max="100" step="1" value="${Math.round(s.music * 100)}" data-setting="music" />
            <output class="range-val" data-value-for="music">${Math.round(s.music * 100)} %</output>
          </label>
          <label class="range-row" for="set-sfx">
            <span class="range-label">${icon('spark', 16)} Effets <i>Sauts, chocs, fragments, succès</i></span>
            <input id="set-sfx" type="range" min="0" max="100" step="1" value="${Math.round(s.sfx * 100)}" data-setting="sfx" />
            <output class="range-val" data-value-for="sfx">${Math.round(s.sfx * 100)} %</output>
          </label>
          <p class="soft-note">Astuce : relâchez le curseur des effets pour entendre un soupçon de confirmation.</p>
        </section>

        <section class="glass set-card">
          <div class="set-head"><span class="set-ico">${icon('eye', 20)}</span><div><h2>Confort de jeu</h2><p>Des aides visuelles et des options d'accessibilité, sans jamais modifier la physique.</p></div></div>
          <div class="set-row"><div><b>Indices de mécanique</b><p>Affiche les rappels de contrôle au moment où chaque mécanique apparaît.</p></div><button class="toggle ${s.hints ? 'on' : ''}" data-action="setting-toggle" data-key="hints" role="switch" aria-checked="${s.hints}" aria-label="Indices de mécanique"><i></i><span>${s.hints ? 'Activés' : 'Masqués'}</span></button></div>
          <div class="set-row"><div><b>Tremblement d'écran</b><p>Secousses caméra lors des chocs et des fleurs de rappel.</p></div><button class="toggle ${s.shake ? 'on' : ''}" data-action="setting-toggle" data-key="shake" role="switch" aria-checked="${s.shake}" aria-label="Tremblement d'écran"><i></i><span>${s.shake ? 'Activé' : 'Masqué'}</span></button></div>
          <div class="set-row"><div><b>Mode Fantôme</b><p>Un fantôme semi-transparent rejoue votre meilleur parcours sur chaque niveau, à partir de la sauvegarde locale (aucun classement en ligne).</p></div><button class="toggle ${s.ghost ? 'on' : ''}" data-action="setting-toggle" data-key="ghost" role="switch" aria-checked="${s.ghost}" aria-label="Mode Fantôme"><i></i><span>${s.ghost ? 'Activé' : 'Masqué'}</span></button></div>
          <div class="set-row"><div><b>Qualité graphique</b><p>« Auto » réduit les effets sur les appareils modestes.</p></div><div class="seg">${seg('set-quality', 'quality', 'auto', 'Auto', s.quality)}${seg('set-quality', 'quality', 'high', 'Haute', s.quality)}${seg('set-quality', 'quality', 'low', 'Basse', s.quality)}</div></div>
          <div class="set-row"><div><b>Boutons tactiles</b><p>« Auto » les affiche sur téléphone et tablette, les masque sur ordinateur.</p></div><div class="seg">${seg('set-touch', 'touch', 'auto', 'Auto', s.touch)}${seg('set-touch', 'touch', 'on', 'Toujours', s.touch)}${seg('set-touch', 'touch', 'off', 'Jamais', s.touch)}</div></div>
        </section>

        <section class="glass set-card">
          <div class="set-head"><span class="set-ico">${icon('download', 20)}</span><div><h2>Sauvegarde</h2><p>Progression, records, succès, cosmétiques, réglages et statistiques sont stockés dans le navigateur (LocalStorage) et mis à jour à chaque événement important.</p></div></div>
          <div class="save-summary">
            <span class="chip">${icon('check', 13)} Dernière mise à jour : ${new Date(this.save.updatedAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</span>
            <span class="chip">${icon('map', 13)} ${makeContext(this.save).completed}/${CAMPAIGN_LEVELS.length} niveaux</span>
            ${this.saveManager.isMemoryOnly ? `<span class="chip danger">${icon('info', 13)} Stockage local indisponible : sauvegarde en mémoire seulement</span>` : `<span class="chip">${icon('check', 13)} Enregistrement local actif</span>`}
          </div>
          <div class="save-actions">
            <button class="btn primary" data-action="export">${icon('download', 16)} Exporter la sauvegarde</button>
            <label class="btn ghost file-label" for="import-file">${icon('upload', 16)} Importer une sauvegarde<input id="import-file" type="file" accept="application/json,.json" /></label>
            <button class="btn ghost" data-action="reset-ask">${icon('trash', 16)} Réinitialiser</button>
          </div>
          <p class="soft-note">L'export produit un fichier JSON lisible (application « velum », version 1). L'import valide et fusionne les données avec une sauvegarde neuve : aucun fichier étranger n'est accepté.</p>
        </section>

        <section class="glass set-card">
          <div class="set-head"><span class="set-ico">${icon('keyboard', 20)}</span><div><h2>Commandes</h2><p>Toutes les actions sont disponibles au clavier, à la souris et au tactile.</p></div></div>
          <div class="controls-table">
            <div><span>Courir à gauche / droite</span><kbd>A</kbd> <kbd>D</kbd> ou <kbd>←</kbd> <kbd>→</kbd> <i>ou pad tactile</i></div>
            <div><span>Sauter / double saut</span><kbd>Espace</kbd> <kbd>W</kbd> <kbd>↑</kbd> <i>ou clic gauche / pad Saut (maintenir pour sauter plus haut)</i></div>
            <div><span>Changer de couloir (niveaux 28–29)</span><kbd>↑</kbd> <kbd>↓</kbd> <i>ou glissement vertical sur la scène / pads Gauche et Droite</i></div>
            <div><span>Élan (dash)</span><kbd>Maj</kbd> <kbd>K</kbd> <i>ou clic droit / pad Élan</i></div>
            <div><span>Basculer le Voile</span><kbd>E</kbd> <kbd>S</kbd> <kbd>↓</kbd> <i>ou pad Voile (↓ sert aux couloirs sur les niveaux 28–29)</i></div>
            <div><span>Chronostase (ralentir)</span><kbd>Q</kbd> <kbd>L</kbd> <i>maintenir, ou pad Chrono</i></div>
            <div><span>Rature (dernier saut)</span><kbd>X</kbd> <i>ou bouton Rature — revient au décollage du dernier saut et efface le mur d'encre le plus proche</i></div>
            <div><span>Jalon d'entraînement</span><kbd>C</kbd> <i>ou bouton Jalon</i></div>
            <div><span>Pause / reprendre</span><kbd>Échap</kbd> <kbd>P</kbd> <i>ou bouton pause</i></div>
            <div><span>Recommencer</span><kbd>R</kbd> <i>en jeu, hors entraînement</i></div>
          </div>
        </section>

        <section class="glass set-card about-card">
          <div class="set-head"><span class="set-ico">${icon('sparkles', 20)}</span><div><h2>À propos de VELUM</h2><p>Un jeu de plateforme rythmique original : aucun cube, aucun portail, aucun fichier audio. Lumen traverse quinze mondes d'architecture impossible, rendus en vraie 3D — jusqu'au Théâtre des Heures, ses Gardiens, aux Jardins Suspendus à trois couloirs, à La Mer Sans Fond, sa marée musicale, son Rebond et son Mode Fantôme, puis aux Fondations, leur gravité locale Le Beffroi, aux Serres de Verre, leurs parois de verre et La Jardinière, aux Aiguilles, leurs aiguilles tournantes et Le Carillonneur, puis aux Échos, leurs copies de Lumen et Le Miroir, aux Marées, leur marée vivante et La Vague, et enfin aux Cristaux, leurs plateformes de cristal et Le Prisme ; la musique est composée en direct par un synthétiseur Web Audio à partir de 73 partitions originales. L'Atelier permet de créer ses propres niveaux par code VLM3-, l'Atelier libre ajoute cristaux, marqueurs de rythme et code VLM9-, le Marathon enchaîne cinq niveaux tirés au sort à difficulté croissante avec une seule vie et le Relais enchaîne cinq niveaux avec une vie partagée.</p></div></div>
          <div class="about-facts">
            <div><b>${CAMPAIGN_LEVELS.length}</b><span>niveaux de campagne faits main</span></div>
            <div><b>${BOSSES.length}</b><span>boss musicaux · ${BOSSES.length} pistes dédiées</span></div>
            <div><b>73</b><span>pistes originales synthétisées</span></div>
            <div><b>${MIRROR_LEVELS.length}</b><span>niveaux miroirs historiques</span></div>
            <div><b>${ACHIEVEMENTS.length}</b><span>succès · ${COSMETICS.length} cosmétiques</span></div>
            <div><b>${MIRROR_LEVELS.length}</b><span>niveaux rejouables en Miroir</span></div>
            <div><b>${STORY.length}</b><span>fragments de Récit en français</span></div>
          </div>
          <p class="soft-note">Version 2.9.0 « Les Cristaux ». Création, design, code et direction artistique : Alessio. Rendu : WebGL 3D (Three.js) et Canvas 2D procédural. Typographie : Cormorant Garamond et Outfit (licence SIL Open Font License). Code sous licence MIT.</p>
        </section>
      </div>
    </main>`;
  }

  // ─────────────────────────────────────────────────────────── Atelier & Marathon

  private persistEditor(libre = this.screen === 'libre'): void {
    const lv = libre ? this.libreLevel : this.editorLevel;
    if (!lv) return;
    if (!libre && this.editorMod?.EXAMPLE_LEVELS.some((e) => e.id === lv.id)) return;
    const list = libre ? this.save.libreLevels : this.save.editorLevels;
    const idx = list.findIndex((l) => l.id === lv.id);
    if (idx >= 0) list[idx] = lv;
    else list.push(lv);
    this.saveManager.save(this.save);
  }

  private persistLibre(): void {
    this.persistEditor(true);
  }

  private paintEditorCell(c: number, r: number, libre = false): void {
    const lv = libre ? this.libreLevel : this.editorLevel;
    if (!lv) return;
    const tool = this.editorTool;
    if (tool === 'erase') {
      lv.elements = lv.elements.filter((e) => !(e.c === c && e.r === r));
    } else {
      const existing = lv.elements.find((e) => e.c === c && e.r === r && e.t === tool);
      if (existing) return;
      if (tool === '*') {
        const shards = lv.elements.filter((e) => e.t === '*').length;
        if (shards >= 3) {
          this.showToast('Trois fragments au maximum par niveau.', 'info', 'shard');
          return;
        }
      }
      lv.elements = lv.elements.filter((e) => !(e.c === c && e.r === r));
      lv.elements.push({ t: tool, c, r });
    }
    this.persistEditor(libre);
    this.drawEditorCanvas(libre ? 'libre-canvas' : 'editor-canvas', lv);
  }

  private drawEditorCanvas(canvasId = 'editor-canvas', lv: EditorLevel | null = this.editorLevel): void {
    const cvs = document.getElementById(canvasId) as HTMLCanvasElement | null;
    if (!cvs) return;
    if (!cvs || !lv) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    const CELL = EDITOR_CELL;
    const PAD = EDITOR_PAD;
    const w = cvs.width;
    const h = cvs.height;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#15112c');
    g.addColorStop(1, '#0b0a18');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let c = 0; c <= lv.cols; c++) {
      const x = PAD + c * CELL + 0.5;
      ctx.strokeStyle = c % 4 === 0 ? 'rgba(160,150,220,0.24)' : 'rgba(160,150,220,0.1)';
      ctx.beginPath();
      ctx.moveTo(x, PAD);
      ctx.lineTo(x, PAD + lv.rows * CELL);
      ctx.stroke();
    }
    for (let r = 0; r <= lv.rows; r++) {
      const y = PAD + r * CELL + 0.5;
      ctx.strokeStyle = r === lv.rows - 1 ? 'rgba(255,190,120,0.35)' : 'rgba(160,150,220,0.1)';
      ctx.beginPath();
      ctx.moveTo(PAD, y);
      ctx.lineTo(PAD + lv.cols * CELL, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,190,120,0.16)';
    ctx.fillRect(PAD, PAD + (lv.rows - 1) * CELL + 2, lv.cols * CELL, CELL - 2);
    ctx.fillStyle = 'rgba(190,180,240,0.55)';
    ctx.font = '10px Outfit, sans-serif';
    ctx.fillText('Départ', PAD + 2, PAD + (lv.rows - 1) * CELL - 4);
    for (const e of lv.elements) {
      if (e.c < 0 || e.c >= lv.cols || e.r < 0 || e.r >= lv.rows) continue;
      const x = PAD + e.c * CELL;
      const y = PAD + (lv.rows - 1 - e.r) * CELL;
      const col = EDITOR_COLORS[e.t] ?? '#ffffff';
      ctx.globalAlpha = e.t === 'T' ? 0.9 : 1;
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      if (e.t === 'T') {
        ctx.fillRect(x + 2, y + CELL - 12, CELL - 4, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(x + 2, y + CELL - 12, CELL - 4, 2);
      } else if (e.t === 'X') {
        ctx.fillStyle = '#05040d';
        ctx.fillRect(x + 2, y + CELL - 12, CELL - 4, 10);
      } else if (e.t === 'P') {
        ctx.beginPath();
        ctx.moveTo(x + 6, y + CELL - 4);
        ctx.lineTo(x + CELL / 2, y + CELL - 20);
        ctx.lineTo(x + CELL - 6, y + CELL - 4);
        ctx.closePath();
        ctx.fill();
      } else if (e.t === 'R') {
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(x + 5 + k * 7, y + CELL - 4);
          ctx.lineTo(x + 9 + k * 7, y + CELL - 17);
          ctx.lineTo(x + 13 + k * 7, y + CELL - 4);
          ctx.closePath();
          ctx.fill();
        }
      } else if (e.t === 'B') {
        ctx.fillRect(x + 8, y + 2, CELL - 16, CELL - 4);
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 2);
        ctx.lineTo(x + CELL / 2, y - 6);
        ctx.lineTo(x + CELL - 8, y + 2);
        ctx.closePath();
        ctx.fill();
      } else if (e.t === 'F') {
        ctx.fillRect(x + 3, y + CELL / 2 - 4, CELL - 6, 7);
        ctx.beginPath();
        ctx.moveTo(x + 3, y + CELL / 2 + 3);
        ctx.lineTo(x + 9, y + CELL / 2 - 4);
        ctx.lineTo(x + 15, y + CELL / 2 + 3);
        ctx.lineTo(x + 21, y + CELL / 2 - 4);
        ctx.stroke();
      } else if (e.t === 'O') {
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x + CELL / 2, y + CELL / 2, 9, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.t === 'L') {
        ctx.lineWidth = 1.5;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(x + 4, y + CELL / 2 + k * 6);
          ctx.lineTo(x + CELL - 4, y + CELL / 2 + k * 6);
          ctx.stroke();
        }
      } else if (e.t === 'W') {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + CELL / 2, y + CELL / 2, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + CELL / 2, y + CELL / 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.t === '*') {
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? 9 : 4;
          const ang = (k * Math.PI) / 4;
          const px = x + CELL / 2 + Math.cos(ang) * rad;
          const py = y + CELL / 2 + Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else if (e.t === 'C') {
        ctx.beginPath();
        ctx.moveTo(x + CELL / 2, y + 4);
        ctx.lineTo(x + CELL - 5, y + CELL / 2);
        ctx.lineTo(x + CELL / 2, y + CELL - 4);
        ctx.lineTo(x + 5, y + CELL / 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + CELL / 2, y + 4);
        ctx.lineTo(x + CELL / 2, y + CELL - 4);
        ctx.moveTo(x + 5, y + CELL / 2);
        ctx.lineTo(x + CELL - 5, y + CELL / 2);
        ctx.stroke();
      } else if (e.t === 'M') {
        ctx.fillRect(x + CELL / 2 - 1.5, y + 7, 3, CELL - 15);
        ctx.beginPath();
        ctx.arc(x + CELL / 2, y + 8, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(x + 6, y + 6, CELL - 12, CELL - 12);
      }
      ctx.globalAlpha = 1;
      if (e.t !== 'T' && e.t !== 'X' && e.t !== 'P' && e.t !== 'R' && e.t !== '*' && e.t !== 'C' && e.t !== 'M') {
        ctx.fillStyle = '#0b0a18';
        ctx.font = 'bold 11px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(e.t, x + CELL / 2, y + CELL / 2 + 1);
        ctx.textAlign = 'start';
        ctx.textBaseline = 'alphabetic';
      }
    }
    ctx.strokeStyle = 'rgba(255,210,140,0.35)';
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }

  private viewAtelier(): string {
    const ed = this.editorMod;
    if (!ed) {
      void this.ensureEditor().then(() => {
        if (this.screen === 'atelier') this.renderUI();
      }).catch(() => undefined);
      return `<main class="screen page atelier-screen"><div class="page-head"><div><span class="eyebrow">L'Atelier</span><h1>Crée ton propre seuil</h1><p class="soft-note">Ouverture de l'Atelier…</p></div></div></main>`;
    }
    if (!this.editorLevel) this.editorLevel = JSON.parse(JSON.stringify(ed.EXAMPLE_LEVELS[0])) as EditorLevel;
    const lv = this.editorLevel;
    const savedIds = new Set(this.save.editorLevels.map((l) => l.id));
    const isSaved = savedIds.has(lv.id);
    const canvasW = lv.cols * EDITOR_CELL + EDITOR_PAD * 2;
    const canvasH = lv.rows * EDITOR_CELL + EDITOR_PAD * 2;
    const world = WORLDS[lv.world] ?? WORLDS[0];
    const listBtn = (l: EditorLevel, saved: boolean): string =>
      `<button class="editor-level-btn ${l.id === lv.id ? 'active' : ''}" data-action="editor-select" data-id="${esc(l.id)}"><b>${esc(l.name)}</b><small>${saved ? 'Créé' : 'Exemple'} · ${l.bpm} BPM · ${l.cols}×${l.rows}</small></button>`;
    const examplesHtml = ed.EXAMPLE_LEVELS.map((l) => listBtn(l, false)).join('');
    const savedHtml = this.save.editorLevels.length > 0 ? this.save.editorLevels.map((l) => listBtn(l, true)).join('') : '<p class="empty-note">Aucun niveau créé pour le moment.</p>';
    const toolsHtml = ed.EDITOR_TOOLS.map(
      (t) => `<button class="editor-tool ${this.editorTool === t.t ? 'active' : ''}" data-action="editor-tool" data-tool="${t.t}" title="${esc(t.hint)}">${icon(t.icon, 15)}<span>${esc(t.label)}</span></button>`,
    ).join('');
    const trackOpts = ed.EDITOR_TRACKS.map((tid) => `<option value="${tid}" ${tid === lv.trackId ? 'selected' : ''}>${esc(trackFor(tid).title ?? tid)}</option>`).join('');
    const worldOpts = WORLDS.map((w, i) => `<option value="${i}" ${i === lv.world ? 'selected' : ''}>${w.roman} · ${esc(w.name)}</option>`).join('');
    const shardCount = lv.elements.filter((e) => e.t === '*').length;
    return `
    <main class="screen page atelier-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">${icon('quill', 14)} L'Atelier</span>
          <h1>Crée ton propre seuil</h1>
          <p>Pose les éléments du jeu à la souris ou au doigt sur la grille, règle le tempo, la musique et la palette d'un des neuf mondes, puis teste ton niveau immédiatement : chrono, étoiles, mort et recommencer, comme un vrai niveau. Tes créations restent dans le navigateur et se partagent par un code texte court.</p>
        </div>
        <div class="head-stat"><b>${ed.EXAMPLE_LEVELS.length}</b><span>exemples offerts · ${this.save.editorLevels.length} niveau(x) créé(s)</span></div>
      </div>
      <div class="atelier-layout">
        <aside class="glass atelier-side editor-levels">
          <div class="set-head"><span class="set-ico">${icon('book', 18)}</span><div><h2>Niveaux d'exemple</h2><p>Faits main pour montrer chaque élément.</p></div></div>
          <div class="editor-level-list">${examplesHtml}</div>
          <div class="set-head"><span class="set-ico">${icon('quill', 18)}</span><div><h2>Mes niveaux</h2><p>Sauvegardés dans ce navigateur.</p></div></div>
          <div class="editor-level-list">${savedHtml}</div>
          <div class="editor-side-actions">
            <button class="btn primary" data-action="editor-new">${icon('sparkles', 16)} Nouveau niveau</button>
            ${isSaved ? `<button class="btn ghost danger-ghost" data-action="editor-delete">${icon('trash', 15)} Supprimer</button>` : ''}
          </div>
        </aside>
        <section class="glass atelier-main">
          <div class="editor-top">
            <label class="editor-field"><span>Nom</span><input type="text" data-editor="name" maxlength="40" value="${esc(lv.name)}" aria-label="Nom du niveau" /></label>
            <div class="editor-field"><span>Tempo</span><div class="editor-stepper"><button class="btn ghost sm" data-action="editor-bpm" data-delta="-2" aria-label="Tempo moins">−</button><b data-editor-bpm>${lv.bpm}</b><button class="btn ghost sm" data-action="editor-bpm" data-delta="2" aria-label="Tempo plus">+</button><small>BPM</small></div></div>
            <div class="editor-field"><span>Grille</span><div class="editor-stepper"><button class="btn ghost sm" data-action="editor-cols" data-delta="-1" aria-label="Moins de colonnes">−</button><b data-editor-cols>${lv.cols}×${lv.rows}</b><button class="btn ghost sm" data-action="editor-cols" data-delta="1" aria-label="Plus de colonnes">+</button><button class="btn ghost sm" data-action="editor-rows" data-delta="-1" aria-label="Moins de lignes">↕−</button><button class="btn ghost sm" data-action="editor-rows" data-delta="1" aria-label="Plus de lignes">↕+</button></div></div>
            <label class="editor-field"><span>Musique</span><select data-editor="track" aria-label="Musique">${trackOpts}</select></label>
            <label class="editor-field"><span>Palette</span><select data-editor="world" aria-label="Palette du monde" style="--wa:${world.accent}">${worldOpts}</select></label>
          </div>
          <div class="editor-palette" role="toolbar" aria-label="Outils de l'Atelier">${toolsHtml}</div>
          <div class="editor-canvas-wrap">
            <canvas id="editor-canvas" width="${canvasW}" height="${canvasH}" style="max-width:${canvasW}px" aria-label="Grille du niveau"></canvas>
            <p class="soft-note">${icon('target', 13)} Clique ou glisse ton doigt sur la grille pour poser l'élément sélectionné. La ligne du bas est le sol ; la porte dorée termine le niveau. ${shardCount}/3 fragments posés.</p>
          </div>
          <div class="editor-bottom">
            <button class="btn primary lg" data-action="editor-test">${icon('play', 18)} Tester le niveau</button>
            <button class="btn gold" data-action="editor-save">${icon('check', 16)} Enregistrer</button>
            <button class="btn ghost" data-action="editor-export">${icon('download', 16)} Exporter le code</button>
            <button class="btn gold" data-action="editor-defi">${icon('flame', 16)} Code défi (VLM3-)</button>
            <button class="btn ghost" data-action="editor-import">${icon('upload', 16)} Importer le code</button>
            <button class="btn ghost" data-action="editor-clear">${icon('trash', 16)} Vider</button>
          </div>
          <textarea id="editor-code" class="editor-code" rows="2" placeholder="Colle ici un code VLM3- (ou VLM2-)… puis clique sur Importer le code." aria-label="Code du niveau"></textarea>
          <p class="soft-note">Code court compressé VLM3- (les anciens codes VLM2- restent lisibles) : il contient le niveau complet. Donne-le à un ami : il le colle ici ou dans « Défi d'un ami » et joue ton niveau à l'identique, hors ligne.</p>
        </section>
      </div>
    </main>`;
  }

  private async handleLibreAction(kind: string, data: DOMStringMap, ed: typeof import('../game/editor')): Promise<void> {
    const id = data.id ?? '';
    const lv = this.libreLevel;
    if (kind === 'new') {
      const fresh = ed.newLibreLevel();
      this.save.libreLevels.push(fresh);
      this.libreLevel = fresh;
      this.editorTool = 'T';
      this.persistLibre();
    } else if (kind === 'select') {
      const found = this.save.libreLevels.find((l) => l.id === id);
      if (!found) return;
      this.libreLevel = JSON.parse(JSON.stringify(found)) as EditorLevel;
    } else if (kind === 'tool') {
      const t = data.tool as ElemType | 'erase';
      if (ed.LIBRE_TOOLS.some((x) => x.t === t)) this.editorTool = t;
    } else if (kind === 'bpm' && lv) {
      lv.bpm = Math.max(ed.EDITOR_BPM_MIN, Math.min(ed.EDITOR_BPM_MAX, lv.bpm + Number(data.delta || 0)));
      this.persistLibre();
    } else if (kind === 'cols' && lv) {
      const old = lv.cols;
      lv.cols = Math.max(ed.EDITOR_COLS_MIN, Math.min(ed.EDITOR_COLS_MAX, old + Number(data.delta || 0)));
      lv.elements = lv.elements.filter((e) => e.c < lv.cols);
      if (lv.cols < old) lv.elements.push({ t: 'O', c: lv.cols - 2, r: 0 });
      this.persistLibre();
    } else if (kind === 'rows' && lv) {
      lv.rows = Math.max(ed.EDITOR_ROWS_MIN, Math.min(ed.EDITOR_ROWS_MAX, lv.rows + Number(data.delta || 0)));
      lv.elements = lv.elements.filter((e) => e.r < lv.rows);
      this.persistLibre();
    } else if (kind === 'clear' && lv) {
      lv.elements = [{ t: 'O', c: lv.cols - 2, r: 0 }];
      this.persistLibre();
    } else if (kind === 'save' && lv) {
      this.persistLibre();
      this.showToast(`Niveau libre « ${lv.name} » enregistré dans le navigateur.`, 'good', 'check');
    } else if (kind === 'delete' && lv) {
      this.save.libreLevels = this.save.libreLevels.filter((l) => l.id !== lv.id);
      this.saveManager.save(this.save);
      this.libreLevel = null;
      this.showToast('Niveau libre supprimé.', 'info', 'trash');
    } else if (kind === 'export' && lv) {
      const ta = document.getElementById('libre-code') as HTMLTextAreaElement | null;
      const code = ed.encodeLibreCode(lv);
      if (ta) {
        ta.value = code;
        ta.select();
      }
      try {
        navigator.clipboard?.writeText(code).catch(() => undefined);
      } catch {
        /* clipboard optional */
      }
      commitLibreShare(this.save);
      this.saveManager.save(this.save);
      this.audio.playSfx('unlock');
      this.showToast('Code VLM9- généré et copié (si autorisé).', 'good', 'download');
      return;
    } else if (kind === 'import') {
      const ta = document.getElementById('libre-code') as HTMLTextAreaElement | null;
      const imported = ta ? ed.decodeLibreCode(ta.value) : null;
      if (!imported) {
        this.showToast('Code VLM9- invalide ou illisible.', 'bad', 'info');
        return;
      }
      if (!this.save.libreLevels.some((l) => l.id === imported.id)) this.save.libreLevels.push(imported);
      this.libreLevel = JSON.parse(JSON.stringify(imported)) as EditorLevel;
      this.persistLibre();
      commitLibreImport(this.save);
      this.saveManager.save(this.save);
      this.audio.playSfx('unlock');
      this.showToast(`Niveau « ${imported.name} » importé.`, 'good', 'upload');
    } else if (kind === 'test') {
      if (!this.libreLevel) this.libreLevel = ed.newLibreLevel();
      this.persistLibre();
      this.audio.playSfx('start');
      await this.startSpec({ mode: 'editor', levelId: this.libreLevel.id });
      return;
    } else {
      return;
    }
    this.audio.playSfx('ui');
    this.renderUI();
  }

  private viewLibre(): string {
    const ed = this.editorMod;
    if (!ed) {
      void this.ensureEditor().then(() => {
        if (this.screen === 'libre') this.renderUI();
      }).catch(() => undefined);
      return `<main class="screen page atelier-screen libre-screen"><div class="page-head"><div><span class="eyebrow">Atelier libre</span><h1>Pose, teste, partage en VLM9-</h1><p class="soft-note">Ouverture de l'Atelier libre…</p></div></div></main>`;
    }
    if (!this.libreLevel) this.libreLevel = ed.newLibreLevel();
    const lv = this.libreLevel;
    const isSaved = this.save.libreLevels.some((l) => l.id === lv.id);
    const canvasW = lv.cols * EDITOR_CELL + EDITOR_PAD * 2;
    const canvasH = lv.rows * EDITOR_CELL + EDITOR_PAD * 2;
    const world = WORLDS[lv.world] ?? WORLDS[0];
    const savedHtml = this.save.libreLevels.length > 0
      ? this.save.libreLevels.map((l) => `<button class="editor-level-btn ${l.id === lv.id ? 'active' : ''}" data-action="libre-select" data-id="${esc(l.id)}"><b>${esc(l.name)}</b><small>${l.completed ? `${l.stars ?? 0}★` : 'Libre'} · ${l.bpm} BPM · ${l.cols}×${l.rows}</small></button>`).join('')
      : '<p class="empty-note">Aucun niveau libre pour le moment.</p>';
    const toolsHtml = ed.LIBRE_TOOLS.map(
      (t) => `<button class="editor-tool libre-tool ${this.editorTool === t.t ? 'active' : ''}" data-action="libre-tool" data-tool="${t.t}" title="${esc(t.hint)}">${icon(t.icon, 15)}<span>${esc(t.label)}</span></button>`,
    ).join('');
    const trackOpts = ed.EDITOR_TRACKS.map((tid) => `<option value="${tid}" ${tid === lv.trackId ? 'selected' : ''}>${esc(trackFor(tid).title ?? tid)}</option>`).join('');
    const worldOpts = WORLDS.map((w, i) => `<option value="${i}" ${i === lv.world ? 'selected' : ''}>${w.roman} · ${esc(w.name)}</option>`).join('');
    const shardCount = lv.elements.filter((e) => e.t === '*').length;
    return `
    <main class="screen page atelier-screen libre-screen">
      <div class="page-head">
        <div>
          <span class="eyebrow">${icon('sparkles', 14)} Atelier libre</span>
          <h1>Pose, teste, partage en VLM9-</h1>
          <p>Pose blocs, pièges, cristaux et marqueurs de rythme à la souris ou au doigt sur la grille, règle le tempo, la musique et la palette, puis teste ton niveau tout de suite. Tes créations restent dans ce navigateur, hors ligne, et s'exportent ou s'importent par un code texte court préfixé VLM9-, partageable sans compte.</p>
        </div>
        <div class="head-stat"><b>${this.save.libreLevels.length}</b><span>niveau(x) libre(s) créé(s) · hors ligne · VLM9-</span></div>
      </div>
      <div class="atelier-layout">
        <aside class="glass atelier-side libre-side editor-levels">
          <div class="set-head"><span class="set-ico">${icon('quill', 18)}</span><div><h2>Mes niveaux libres</h2><p>Sauvegardés dans ce navigateur.</p></div></div>
          <div class="editor-level-list">${savedHtml}</div>
          <div class="editor-side-actions">
            <button class="btn primary" data-action="libre-new">${icon('sparkles', 16)} Nouveau niveau libre</button>
            ${isSaved ? `<button class="btn ghost danger-ghost" data-action="libre-delete">${icon('trash', 15)} Supprimer</button>` : ''}
          </div>
        </aside>
        <section class="glass atelier-main">
          <div class="editor-top">
            <label class="editor-field"><span>Nom</span><input type="text" data-libre="name" maxlength="40" value="${esc(lv.name)}" aria-label="Nom du niveau libre" /></label>
            <div class="editor-field"><span>Tempo</span><div class="editor-stepper"><button class="btn ghost sm" data-action="libre-bpm" data-delta="-2" aria-label="Tempo moins">−</button><b data-libre-bpm>${lv.bpm}</b><button class="btn ghost sm" data-action="libre-bpm" data-delta="2" aria-label="Tempo plus">+</button><small>BPM</small></div></div>
            <div class="editor-field"><span>Grille</span><div class="editor-stepper"><button class="btn ghost sm" data-action="libre-cols" data-delta="-1" aria-label="Moins de colonnes">−</button><b data-libre-cols>${lv.cols}×${lv.rows}</b><button class="btn ghost sm" data-action="libre-cols" data-delta="1" aria-label="Plus de colonnes">+</button><button class="btn ghost sm" data-action="libre-rows" data-delta="-1" aria-label="Moins de lignes">↕−</button><button class="btn ghost sm" data-action="libre-rows" data-delta="1" aria-label="Plus de lignes">↕+</button></div></div>
            <label class="editor-field"><span>Musique</span><select data-libre="track" aria-label="Musique du niveau libre">${trackOpts}</select></label>
            <label class="editor-field"><span>Palette</span><select data-libre="world" aria-label="Palette du monde libre" style="--wa:${world.accent}">${worldOpts}</select></label>
          </div>
          <div class="editor-palette" role="toolbar" aria-label="Outils de l'Atelier libre">${toolsHtml}</div>
          <div class="editor-canvas-wrap">
            <canvas id="libre-canvas" width="${canvasW}" height="${canvasH}" style="max-width:${canvasW}px" aria-label="Grille du niveau libre"></canvas>
            <p class="soft-note">${icon('diamond', 13)} Clique ou glisse ton doigt pour poser l'élément sélectionné. Le cristal (C) s'éveille sur le tempo, se brise et revient ; le marqueur (M) marque le rythme. ${shardCount}/3 fragments posés.</p>
          </div>
          <div class="editor-bottom">
            <button class="btn primary lg" data-action="libre-test">${icon('play', 18)} Tester le niveau</button>
            <button class="btn gold" data-action="libre-save">${icon('check', 16)} Enregistrer</button>
            <button class="btn ghost" data-action="libre-export">${icon('download', 16)} Exporter le code VLM9-</button>
            <button class="btn ghost" data-action="libre-import">${icon('upload', 16)} Importer le code</button>
            <button class="btn ghost" data-action="libre-clear">${icon('trash', 16)} Vider</button>
          </div>
          <textarea id="libre-code" class="editor-code" rows="2" placeholder="Colle ici un code VLM9-… puis clique sur Importer le code." aria-label="Code VLM9 du niveau libre"></textarea>
          <p class="soft-note">Code court compressé VLM9- : il contient le niveau complet, cristaux et marqueurs compris. Donne-le à un ami : il le colle ici et joue ton niveau à l'identique, hors ligne, sans compte.</p>
        </section>
      </div>
    </main>`;
  }

  private viewMarathon(): string {
    const m = this.save.marathon;
    const rows = m.runs.length > 0
      ? m.runs.map((r, i) => `<div class="ta-row marathon-row"><span class="ta-num">#${i + 1}</span><span class="ta-name"><b>${displayTime(r.time)}</b><small>Graine ${r.seed} · ${new Date(r.date).toLocaleDateString('fr-FR')}</small></span><span class="chip mini">${r.deaths === 0 ? 'Sans chute' : `${r.deaths} chute`}</span><span class="ta-rec">${i === 0 ? 'Record local' : ''}</span></div>`).join('')
      : '<p class="empty-note">Aucun Marathon terminé pour le moment. Lance-toi : cinq niveaux tirés au sort, une seule vie.</p>';
    return `
    <section class="glass mode-panel marathon-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('infinity', 14)} Mode Marathon</span>
          <h2>Cinq niveaux d'affilée, une seule vie</h2>
          <p>Le Marathon tire au sort cinq niveaux de la campagne et les enchaîne sans pause, du plus accessible au plus difficile : la difficulté monte à chaque niveau. Une seule vie, un chrono total qui continue d'un seuil à l'autre. La moindre chute arrête le run. Les ${MARATHON_TOP} meilleurs temps sont conservés dans ce navigateur, et des succès dédiés récompensent les Marathons terminés, sans chute et en série.</p>
          <div class="mode-facts">
            <span class="chip">${icon('map', 13)} ${MARATHON_COUNT} niveaux tirés au sort</span>
            <span class="chip">${icon('flame', 13)} Difficulté croissante</span>
            <span class="chip">${icon('heart', 13)} 1 seule vie</span>
            <span class="chip">${icon('clock', 13)} Chrono total</span>
            <span class="chip">${icon('trophy', 13)} Top ${MARATHON_TOP} local</span>
          </div>
        </div>
        <div class="head-stat"><b>${displayTime(m.bestTime)}</b><span>meilleur Marathon · ${m.runs.length} run(s)</span></div>
      </div>
      <div class="marathon-cta"><button class="btn primary lg" data-action="marathon-start">${icon('play', 18)} Lancer un Marathon</button></div>
      <h3 class="marathon-title">Classement local — top ${MARATHON_TOP}</h3>
      <div class="ta-list">${rows}</div>
    </section>`;
  }

  private viewResult(): string {
    const r = this.result;
    if (!r) return '';
    const rewardsHtml =
      r.rewards.length > 0
        ? r.rewards
            .map((text, i) => `<span class="reward-chip">${medallionSmall(r.rewardIcons[i] ?? 'spark')} ${esc(text)}</span>`)
            .join('')
        : `<span class="reward-none">${r.mode === 'practice' ? 'Mode entraînement : rien à débloquer.' : 'Aucune nouvelle récompense — le rêve se souvient déjà de toi.'}</span>`;
    return `
    <main class="screen result-screen">
      <div class="result-wrap">
        <section class="result-hero" style="--wa:${themeForWorld(r.worldId).accent};--wa2:${themeForWorld(r.worldId).accent2}">
          <canvas id="victory-canvas" class="victory-canvas" aria-hidden="true"></canvas>
          <div class="result-hero-copy">
            <span class="eyebrow">${esc(r.kicker)}</span>
            <h1>${esc(r.title)}</h1>
            <p class="result-level">${esc(r.levelName)}</p>
            <p class="result-sub">${esc(r.levelSubtitle)}</p>
            ${r.mode === 'campaign' || r.mode === 'practice' || r.mode === 'mirror' || r.mode === 'editor' ? `<div class="result-stars">${starsHtml(r.stars, 26)}</div>` : ''}
            ${r.mode === 'campaign' || r.mode === 'mirror' || r.mode === 'editor' ? '<p class="star-legend">1 · terminer &nbsp; 2 · trois fragments &nbsp; 3 · zéro chute</p>' : ''}
          </div>
        </section>
        <section class="result-body">
          <div class="result-top">
            <div class="badge-ring" style="--bc:${r.badgeColor}"><span class="badge-sub">${esc(r.badgeSub)}</span><b>${esc(r.badgeMain)}</b><span class="badge-diff">${r.difficulty}</span></div>
            <div class="result-cells">
              ${r.cells.map((c) => `<div class="result-cell"><span>${esc(c.label)}</span><b>${esc(c.value)}</b>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}</div>`).join('')}
            </div>
          </div>
          <p class="result-note">${esc(r.note)}</p>
          <div class="result-rewards">
            <span class="eyebrow">Récompenses</span>
            <div class="reward-list">${rewardsHtml}</div>
          </div>
          <div class="result-actions">
            <button class="btn primary lg" data-action="retry">${icon('retry', 18)} Recommencer</button>
            <button class="btn gold lg" data-action="result-next">${icon(r.next.act === 'level' || r.next.act === 'challenge' ? 'next' : 'arrow-right', 18)} ${esc(r.next.label)}</button>
            <button class="btn ghost lg" data-action="nav" data-screen="home">${icon('home', 18)} Accueil</button>
          </div>
        </section>
      </div>
    </main>`;
  }

  // ─────────────────────────────────────────────────────────── game HUD

  private renderGameUI(s: Session): void {
    const st = s.state;
    const level = st.level;
    const touch = this.touchActive();
    const noHud = hasModifier(st, 'noHud');
    const phaseOk = canUsePhase(st);
    const chronoOk = canUseChrono(st);
    const rewriteOk = canUseRewrite(st);
    const boss = s.boss && s.boss.level.boss ? s.boss : null;
    const hintsOn = this.save.settings.hints && !noHud;
    this.ui.className = `ui-game${touch ? ' touch-on' : ''}${noHud ? ' no-hud' : ''}`;
    this.ui.innerHTML = `
      <div class="hud">
        <div class="hud-top">
          <button class="glass-btn hud-pause" data-action="pause" aria-label="Pause">${icon('pause', 20)}</button>
          <div class="hud-title"><span class="eyebrow">${esc(s.eyebrow)}</span><b>${esc(s.hudTitle)}</b></div>
          <div class="hud-metrics">
            <div class="hud-bar-wrap">
              <div class="hud-bar"><i data-hud="fill"></i>${st.checkpoint ? `<b class="cp-marker" style="left:${Math.max(0, Math.min(100, ((st.checkpoint.x - level.startX) / (level.finishX - level.startX)) * 100))}%" title="Ancre"></b>` : ''}</div>
              <span class="hud-pct" data-hud="pct">0 %</span>
            </div>
            <span class="hud-time" data-hud="time">00:00.00</span>
            <div class="hud-shards" title="Fragments d'aurore">
              <span class="hud-shard" data-hud="shard0">${icon('shard', 15)}</span>
              <span class="hud-shard" data-hud="shard1">${icon('shard', 15)}</span>
              <span class="hud-shard" data-hud="shard2">${icon('shard', 15)}</span>
            </div>
          </div>
        </div>
        <div class="hud-sub">
          <span class="hud-combo" data-hud="combo"></span>
          ${phaseOk ? `<span class="hud-pill phase" data-hud="phasePill">${icon('moon', 13)}<span>Voile</span><b data-hud="phaseText">Encre</b></span>` : ''}
          ${chronoOk ? `<span class="hud-pill chrono" data-hud="chronoPill"><span>Chrono</span><i><b data-hud="chronoFill"></b></i></span>` : ''}
          ${s.level.tidals && s.level.tidals.length ? `<span class="hud-pill tidal-pill" data-hud="tidal"></span>` : ''}
          ${s.level.crystals && s.level.crystals.length ? `<span class="hud-pill crystal-pill" data-hud="crystal"></span>` : ''}
          ${s.mode === 'endless' ? `<span class="hud-pill live-tier" data-hud="tier"></span><span class="hud-pill lives" data-hud="lives"></span>` : ''}
          ${s.mode === 'marathon' ? `<span class="hud-pill lives" data-hud="lives"></span><span class="hud-pill marathon-pill" data-hud="marathon"></span>` : ''}
          ${s.mode === 'relais' ? `<span class="hud-pill lives" data-hud="lives"></span><span class="hud-pill marathon-pill" data-hud="relais"></span>` : ''}
          ${s.mode === 'sprint' ? `<span class="hud-pill lives" data-hud="lives"></span><span class="hud-pill marathon-pill" data-hud="sprint"></span>` : ''}
          ${s.mode === 'course' ? `<span class="hud-pill marathon-pill" data-hud="course"></span>` : ''}
          ${s.mode === 'duo' ? `<span class="hud-pill lives" data-hud="lives"></span><span class="hud-pill duo-pill" data-hud="duo"></span>` : ''}
          ${s.mode === 'epreuve' ? `<span class="hud-pill lives" data-hud="lives"></span><span class="hud-pill live-tier" data-hud="tier"></span><span class="hud-pill epreuve-pill" data-hud="epreuve"></span>` : ''}
          ${st.options.timeLimit ? `<span class="hud-pill limit" data-hud="limit"></span>` : ''}
          ${rewriteOk ? `<span class="hud-pill rewrite" data-hud="rewritePill">${icon('quill', 13)}<span>Rature</span><kbd>X</kbd></span>` : ''}
          ${s.mode === 'practice' ? `<span class="hud-pill cp-note" data-hud="cpNote"></span>` : ''}
        </div>
        ${
          boss
            ? `<div class="boss-hud" data-hud="bossHud" style="--ba:${boss.accent};--ba2:${boss.accent2}">
                 <span class="boss-hud-glyph">${icon('mask', 18)}</span>
                 <div class="boss-hud-main">
                   <span class="boss-hud-name">${esc(boss.name)} <small>${esc(boss.epithet)}</small></span>
                   <div class="boss-pips" data-hud="bossPips"><i></i><i></i><i></i></div>
                 </div>
                 <span class="boss-hud-phase" data-hud="bossPhase"></span>
               </div>`
            : ''
        }
        ${hintsOn ? `<div class="hud-hint" data-hud="hint"><span class="hint-keys" data-hud="hintKeys"></span><span class="hint-text" data-hud="hintText"></span></div>` : ''}
        ${
          s.mode === 'practice'
            ? `<div class="practice-bar">
                 <button class="glass-btn" data-action="practice-checkpoint">${icon('target', 16)} Jalon <kbd>C</kbd></button>
                 <button class="glass-btn" data-action="practice-slow" data-hud="slowBtn" aria-pressed="${st.practiceSlow}">${icon('hourglass', 16)} Ralenti</button>
               </div>`
            : ''
        }
        ${s.mode === 'duo' ? `<div class="duo-pads" aria-hidden="true">
          <div class="duo-pad p1">
            <span class="duo-tag">Joueur 1</span>
            <button class="tbtn tleft" data-touch="d1-left" aria-label="Joueur 1 reculer">${icon('arrow-left', 22)}</button>
            <button class="tbtn tright" data-touch="d1-right" aria-label="Joueur 1 avancer">${icon('arrow-right', 22)}</button>
            <button class="tbtn tdash" data-touch="d1-dash" aria-label="Joueur 1 élan">${icon('bolt', 18)}</button>
            <button class="tbtn tjump" data-touch="d1-jump" aria-label="Joueur 1 sauter">${icon('spark', 22)}</button>
          </div>
          <div class="duo-pad p2">
            <span class="duo-tag">Joueur 2</span>
            <button class="tbtn tleft" data-touch="d2-left" aria-label="Joueur 2 reculer">${icon('arrow-left', 22)}</button>
            <button class="tbtn tright" data-touch="d2-right" aria-label="Joueur 2 avancer">${icon('arrow-right', 22)}</button>
            <button class="tbtn tdash" data-touch="d2-dash" aria-label="Joueur 2 élan">${icon('bolt', 18)}</button>
            <button class="tbtn tjump" data-touch="d2-jump" aria-label="Joueur 2 sauter">${icon('spark', 22)}</button>
          </div>
        </div>` : `<div class="touch-ui" aria-hidden="true">
          <div class="touch-pad touch-left">
            <button class="tbtn tleft" data-touch="left" aria-label="Reculer">${icon('arrow-left', 26)}</button>
            <button class="tbtn tright" data-touch="right" aria-label="Avancer">${icon('arrow-right', 26)}</button>
          </div>
          <div class="touch-pad touch-right">
            ${canUseLanes(st) ? `<button class="tbtn tsmall tlane tlaneup" data-touch="laneUp" aria-label="Couloir gauche">${icon('arrow-up', 19)}<span>Gauche</span></button><button class="tbtn tsmall tlane tlanedown" data-touch="laneDown" aria-label="Couloir droit">${icon('arrow-down', 19)}<span>Droite</span></button>` : ''}
            ${canUseDash(st) ? `<button class="tbtn tsmall tdash" data-touch="dash" aria-label="Élan">${icon('bolt', 19)}<span>Élan</span></button>` : ''}
            ${phaseOk ? `<button class="tbtn tsmall tphase" data-touch="phase" aria-label="Voile">${icon('moon', 19)}<span>Voile</span></button>` : ''}
            ${rewriteOk ? `<button class="tbtn tsmall twrite" data-touch="rewrite" aria-label="Rature">${icon('quill', 19)}<span>Rature</span></button>` : ''}
            ${s.mode === 'practice' ? `<button class="tbtn tsmall tslow" data-action="practice-slow" aria-label="Ralenti">${icon('hourglass', 19)}<span>Ralenti</span></button>` : chronoOk ? `<button class="tbtn tsmall tslow" data-touch="slow" aria-label="Chronostase">${icon('hourglass', 19)}<span>Chrono</span></button>` : ''}
            <button class="tbtn tjump" data-touch="jump" aria-label="Sauter">${icon('spark', 26)}<span>Saut</span></button>
          </div>
        </div>`}
        <div class="pause-overlay" data-hud="pauseOverlay" aria-hidden="true">
          <div class="pause-panel" role="dialog" aria-modal="true" aria-label="Pause">
            <span class="eyebrow">Pause</span>
            <h2>${esc(s.hudTitle)}</h2>
            <p class="pause-sub">${esc(level.subtitle)}</p>
            <div class="pause-actions">
              <button class="btn primary lg" data-action="resume">${icon('play', 18)} Reprendre</button>
              <button class="btn ghost" data-action="restart">${icon('retry', 16)} Recommencer</button>
              ${!level.generated && s.mode !== 'mirror' && s.mode !== 'boss' && s.mode !== 'duo' && s.mode !== 'epreuve' && s.mode !== 'relais' && s.mode !== 'marathon' && s.mode !== 'sprint' && s.mode !== 'course' ? `<button class="btn ghost" data-action="to-practice">${icon('target', 16)} Passer en entraînement</button>` : ''}
              <button class="btn ghost" data-action="quit">${icon('arrow-left', 16)} Quitter</button>
            </div>
            <p class="pause-tip">${icon('keyboard', 14)} <kbd>Échap</kbd> ou <kbd>P</kbd> pour reprendre · <kbd>R</kbd> pour recommencer</p>
            ${s.mode === 'challenge' && s.challenge ? `<div class="pause-contract"><b>Contrat : ${esc(s.challenge.name)}</b><span>${s.challenge.modifiers.map((m) => MODIFIER_LABEL[m]).join(' · ')}</span></div>` : ''}
          </div>
        </div>
      </div>`;

    const q = <T extends HTMLElement>(sel: string): T | null => this.ui.querySelector<T>(sel);
    const overlay = q<HTMLElement>('[data-hud="pauseOverlay"]')!;
    this.hud = {
      fill: q<HTMLElement>('[data-hud="fill"]')!,
      pct: q<HTMLElement>('[data-hud="pct"]')!,
      time: q<HTMLElement>('[data-hud="time"]')!,
      shards: [q<HTMLElement>('[data-hud="shard0"]')!, q<HTMLElement>('[data-hud="shard1"]')!, q<HTMLElement>('[data-hud="shard2"]')!],
      combo: q<HTMLElement>('[data-hud="combo"]'),
      chronoFill: q<HTMLElement>('[data-hud="chronoFill"]'),
      chronoPill: q<HTMLElement>('[data-hud="chronoPill"]'),
      phaseText: q<HTMLElement>('[data-hud="phaseText"]'),
      phasePill: q<HTMLElement>('[data-hud="phasePill"]'),
      hint: q<HTMLElement>('[data-hud="hint"]'),
      hintKeys: q<HTMLElement>('[data-hud="hintKeys"]'),
      hintText: q<HTMLElement>('[data-hud="hintText"]'),
      lives: q<HTMLElement>('[data-hud="lives"]'),
      tier: q<HTMLElement>('[data-hud="tier"]'),
      limit: q<HTMLElement>('[data-hud="limit"]'),
      cpNote: q<HTMLElement>('[data-hud="cpNote"]'),
      slowBtn: q<HTMLElement>('[data-hud="slowBtn"]'),
      rewritePill: q<HTMLElement>('[data-hud="rewritePill"]'),
      bossPips: Array.from(this.ui.querySelectorAll<HTMLElement>('[data-hud="bossPips"] i')),
      bossPhase: q<HTMLElement>('[data-hud="bossPhase"]'),
      pauseOverlay: overlay,
    };
    this.updateHud();
  }

  private updateHud(): void {
    const s = this.session;
    const h = this.hud;
    if (!s || !h) return;
    const st = s.state;
    const p = st.player;
    const level = st.level;
    const prog = Math.max(0, Math.min(100, st.finished ? 100 : st.progress));
    h.fill.style.width = `${prog}%`;
    h.pct.textContent = `${Math.floor(prog)} %`;
    h.time.textContent = displayTime(st.realTime);
    for (let i = 0; i < 3; i++) h.shards[i].classList.toggle('on', st.shards[i]);

    if (h.combo) {
      const show = s.mode !== 'endless' && st.combo >= 2 && !st.dead;
      h.combo.classList.toggle('show', show);
      if (show) h.combo.innerHTML = `${icon('wave', 13)} Combo ×${st.combo}`;
    }
    if (h.phaseText && h.phasePill) {
      const or = p.phase === 1;
      h.phaseText.textContent = or ? 'Or' : 'Encre';
      h.phasePill.classList.toggle('flip', or);
      h.phasePill.classList.toggle('blocked', st.lastEvent === 'phaseBlocked' && st.blocks > 0 && st.dead === false);
    }
    if (h.chronoFill) {
      h.chronoFill.style.width = `${Math.max(0, Math.min(100, p.chrono))}%`;
      h.chronoPill?.classList.toggle('active', p.chronoActive);
    }
    if (st.level.tidals && st.level.tidals.length) {
      const tp = this.ui.querySelector<HTMLElement>('[data-hud="tidal"]');
      if (tp) {
        tp.innerHTML = `${icon('wave', 12)} ${st.underwater ? 'Sous l’eau · ralenti' : 'Hors de l’eau · glisse'}`;
        tp.classList.toggle('active', st.underwater);
      }
    }
    if (st.level.crystals && st.level.crystals.length) {
      const cp = this.ui.querySelector<HTMLElement>('[data-hud="crystal"]');
      if (cp) {
        const nextC = st.level.crystals.find((c, i) => !st.crystalFlags[i]) ?? st.level.crystals[0];
        const awake = isCrystalActive(nextC, st.beat);
        cp.innerHTML = `${icon('diamond', 12)} ${awake ? 'Cristal · éveillé' : 'Cristal · brisé'}`;
        cp.classList.toggle('active', awake);
      }
    }
    if (h.lives && s.mode === 'marathon' && s.marathon) {
      h.lives.innerHTML = `${icon('heart', 12)} 1 vie`;
      h.lives.classList.toggle('low', true);
      const mp = this.ui.querySelector<HTMLElement>('[data-hud="marathon"]');
      if (mp) mp.innerHTML = `${icon('infinity', 12)} ${s.marathon.index + 1}/${MARATHON_COUNT} · ${displayTime(s.marathon.totalTime + st.realTime)}`;
    }
    if (h.lives && s.mode === 'relais' && s.relais) {
      h.lives.innerHTML = `${icon('heart', 12)} 1 vie`;
      h.lives.classList.toggle('low', true);
      const rp = this.ui.querySelector<HTMLElement>('[data-hud="relais"]');
      if (rp) rp.innerHTML = `${icon('bolt', 12)} ${s.relais.index + 1}/${RELAIS_COUNT} · ${displayTime(s.relais.totalTime + st.realTime)}`;
    }
    if (h.lives && s.mode === 'sprint' && s.sprint) {
      h.lives.innerHTML = `${icon('heart', 12)} 1 vie`;
      h.lives.classList.toggle('low', true);
      const sp = this.ui.querySelector<HTMLElement>('[data-hud="sprint"]');
      if (sp) sp.innerHTML = `${icon('bolt', 12)} Tour ${s.sprint.rounds + 1} · ${s.sprint.index + 1}/${SPRINT_LEVEL_COUNT} · ×${sprintChronoMult(s.sprint.rounds).toFixed(2)}`;
    }
    if (s.mode === 'course') {
      const cp = this.ui.querySelector<HTMLElement>('[data-hud="course"]');
      if (cp) {
        const g = this.save.course?.bestGhost ?? null;
        if (g) {
          const gap = ghostGapAt(g, st.realTime, p.x + p.w / 2);
          const ahead = gap !== null && gap < -0.005;
          cp.innerHTML = gap === null ? `${icon('wave', 12)} Écho ${displayTime(g.time)}` : `${icon('wave', 12)} ${gap === 0 ? 'Égalité' : formatGap(gap)}`;
          cp.classList.toggle('ahead', ahead);
          cp.classList.toggle('behind', !ahead && gap !== null && gap > 0.005);
          cp.setAttribute('title', `Écart avec ton écho fantôme (${displayTime(g.time)})`);
        } else {
          cp.innerHTML = `${icon('wave', 12)} Écho fantôme : aucun run`;
          cp.classList.remove('ahead', 'behind');
        }
      }
    }
    if (h.lives && s.mode === 'endless') {
      const lives = Math.max(0, st.lives);
      h.lives.innerHTML = `${icon('heart', 12)} ${'◆ '.repeat(lives).trim() || '—'}`;
      h.lives.classList.toggle('low', lives <= 1);
    }
    if (s.mode === 'duo' && s.duo) {
      const d = s.duo;
      if (h.lives) {
        h.lives.innerHTML = `${icon('heart', 12)} ${'◆ '.repeat(Math.max(0, d.lives)).trim() || '—'}`;
        h.lives.classList.toggle('low', d.lives <= 1);
      }
      const dp = this.ui.querySelector<HTMLElement>('[data-hud="duo"]');
      if (dp) {
        dp.innerHTML = `${icon('feather', 12)} Sauvetages : ${d.rescues} · ${d.split ? 'Écran partagé' : 'Même écran'}`;
        dp.classList.toggle('flash', d.rescueFlash > 0);
      }
    }
    if (s.mode === 'epreuve') {
      const wave = epreuveWaveReached(st);
      const tier = epreuveTier(Math.max(0, wave - 1));
      if (h.lives) {
        h.lives.innerHTML = `${icon('heart', 12)} ${st.dead ? '—' : '1 vie'}`;
        h.lives.classList.toggle('low', true);
      }
      if (h.tier) {
        h.tier.innerHTML = `${icon('flame', 12)} ${EPREUVE_TIER_NAMES[tier]}`;
        h.tier.style.setProperty('--tc', EPREUVE_TIER_ACCENTS[tier]);
      }
      const ep = this.ui.querySelector<HTMLElement>('[data-hud="epreuve"]');
      if (ep) ep.innerHTML = `${icon('wave', 12)} Vague ${wave} · ×${[1, 1.25, 1.5, 1.8, 2.2][tier]}`;
    }
    if (h.tier && s.mode === 'endless') {
      const tier = endlessTier(st.beat);
      h.tier.innerHTML = `${icon('flame', 12)} ${TIER_NAMES[tier]}`;
      h.tier.style.setProperty('--tc', ENDLESS_TIER_ACCENTS[tier]);
    }
    if (h.limit && st.options.timeLimit) {
      const remaining = Math.max(0, st.options.timeLimit - st.realTime);
      h.limit.innerHTML = `${icon('hourglass', 12)} Seuil : ${remaining.toFixed(1)} s`;
      h.limit.classList.toggle('danger', remaining < 5);
    }
    if (h.cpNote && s.mode === 'practice') {
      h.cpNote.innerHTML = st.practiceCheckpoint ? `${icon('target', 12)} Jalon placé` : 'Aucun jalon';
      h.cpNote.classList.toggle('placed', Boolean(st.practiceCheckpoint));
    }
    if (h.slowBtn) {
      h.slowBtn.classList.toggle('active', st.practiceSlow);
      h.slowBtn.setAttribute('aria-pressed', st.practiceSlow ? 'true' : 'false');
    }
    if (h.rewritePill) {
      const ready = Boolean(st.lastJump) && st.time - (st.lastJump?.time ?? -99) <= REWRITE_WINDOW && !st.dead;
      h.rewritePill.classList.toggle('ready', ready);
    }
    if (h.bossPips.length > 0) {
      for (let i = 0; i < h.bossPips.length; i++) h.bossPips[i].classList.toggle('on', i < st.bossHp);
      if (h.bossPhase) {
        const phases = level.boss?.phases ?? [];
        const label = st.bossDefeated ? 'Vaincu — les trois sceaux sont brisés' : (phases[Math.min(st.bossPhase, Math.max(0, phases.length - 1))]?.label ?? '');
        h.bossPhase.textContent = label;
        h.bossPhase.classList.toggle('down', Boolean(st.bossDefeated));
      }
    }
    if (h.hint && h.hintKeys && h.hintText) {
      let active: Hint | null = null;
      let activeIdx = -1;
      for (let i = 0; i < level.hints.length; i++) {
        const hnt = level.hints[i];
        if (st.beat >= hnt.beat - 0.45 && st.beat <= hnt.beat + 5.2) {
          active = hnt;
          activeIdx = i;
        }
      }
      if (activeIdx !== s.hintIndex) {
        s.hintIndex = activeIdx;
        if (active) {
          h.hintKeys.textContent = active.keys ?? '';
          h.hintText.textContent = active.text;
          h.hint.classList.add('show');
        } else {
          h.hint.classList.remove('show');
        }
      }
    }
    // Keep the touch slow button in sync during practice.
    this.ui.querySelectorAll<HTMLElement>('.touch-ui [data-action="practice-slow"]').forEach((b) => {
      b.classList.toggle('active', st.practiceSlow);
    });
  }
}

function medallionSmall(iconName: string): string {
  return `<span class="reward-ico">${icon(iconName, 14)}</span>`;
}

export function bootVelum(): void {
  new VelumApp();
}
