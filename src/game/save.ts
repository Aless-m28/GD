// Persistent progression. LocalStorage is the primary store; export/import
// produces a portable JSON envelope. Every commit function is pure and
// deterministic, which keeps it easy to test in Node.

import { BOSSES, getBoss } from './bosses';
import { CAMPAIGN_LEVELS, MIRROR_LEVELS, getLevel } from './levels';
import { buildGhost, GhostData, normalizeGhost } from './ghost';
import { normalizeEditorLevels, EditorLevel } from './editor_core';
import { MarathonRun, MARATHON_TOP, sortMarathonRuns } from './marathon';
import { SprintRun, SPRINT_TOP, sortSprintRuns } from './sprint';
import { CHALLENGES, ChallengeDef, ENDLESS_TIER_ACCENTS, endlessTier } from './modes';
import { ACHIEVEMENT_MAP, COSMETIC_MAP, makeContext, syncUnlocks, SyncResult } from './progression';
import { STORY_MAP } from './story';
import { isChronicleFragmentId } from './chronicleMeta';
import { EpreuveScore, EPREUVE_TOP, epreuveMultiplier, epreuveScore, epreuveTier, sortEpreuveScores } from './epreuve';
import { RelaisRun, RELAIS_TOP, sortRelaisRuns } from './relais';
import { CourseRun, COURSE_TOP, sortCourseRuns } from './course';
import { Difficulty, GameMode, Level, RunResult, RunState } from './types';
import { starsFor } from './sim';

export type Medal = 'or' | 'argent' | 'bronze' | 'none';

export const MEDAL_LABEL: Record<Medal, string> = {
  or: 'Or',
  argent: 'Argent',
  bronze: 'Bronze',
  none: '—',
};

export const MEDAL_COLOR: Record<Medal, string> = {
  or: '#ffd36a',
  argent: '#d7e2f2',
  bronze: '#e2a276',
  none: '#7d7b92',
};

export interface LevelRecord {
  completed: boolean;
  bestPercent: number;
  stars: number;
  fragmentsMask: number;
  bestScore: number;
  bestTime: number | null;
  bestAccuracy: number;
  maxCombo: number;
  completions: number;
  deaths: number;
  perfect: boolean;
  /** v2.1: path of the best run, replayed as a ghost (local only). */
  ghost?: GhostData | null;
}

export interface TimeAttackRecord {
  bestTime: number;
  medal: Medal;
}

export interface DailyRecord {
  completed: boolean;
  bestTime: number | null;
  score: number;
}

/** Boss record: a Guardian stays defeated once its three seals are broken. */
export interface BossRecord {
  defeated: boolean;
  bestTime: number | null;
  completions: number;
  deaths: number;
  bestAccuracy: number;
}

export interface Settings {
  music: number;
  sfx: number;
  shake: boolean;
  hints: boolean;
  touch: 'auto' | 'on' | 'off';
  quality: 'auto' | 'high' | 'low';
  /** v2.1: replay the local best-run ghost during runs. */
  ghost: boolean;
}

export interface SelectedCosmetics {
  skin: string;
  trail: string;
  particles: string;
  palette: string;
  victory: string;
  [key: string]: string;
}

export interface StatsData {
  playSeconds: number;
  jumps: number;
  dashes: number;
  deaths: number;
  maxCombo: number;
  phases: number;
  chronoSeconds: number;
  bounces: number;
  endlessRuns: number;
  timeAttackRuns: number;
  challengeRuns: number;
  dailyRuns: number;
  // ── v1.1
  rewrites: number;
  echos: number;
  erased: number;
  mirrorRuns: number;
  bossRuns: number;
  // ── v2.1
  ghostsBeaten: number;
  rebounds: number;
  // ── v2.2
  marathonRuns: number;
  marathonClean: number;
  editorTries: number;
  editorCompletions: number;
  // ── v2.3
  duoRuns: number;
  duoRescues: number;
  epreuveRuns: number;
  epreuveBestWave: number;
  epreuveBestTier: number;
  epreuveBestScore: number;
  museumVisits: number;
  // ── v2.4
  localGravity: number;
  relaisRuns: number;
  // ── v2.5
  glassBroken: number;
  glassMisses: number;
  echoRuns: number;
  echoWon: number;
  defisPlayed: number;
  defisBeaten: number;
  vlm3Shared: number;
  // ── v2.6
  needlesPassed: number;
  sprintRuns: number;
  sprintBestRounds: number;
  // ── v2.7
  echoClones: number;
  echoLocksPassed: number;
  echoCourseRuns: number;
  echoCourseBeaten: number;
  echoCourseBestTime: number;
  // ── v2.8
  tidalBeats: number;
  tidalGlides: number;
  // ── v2.9
  crystalCrossed: number;
  crystalBeats: number;
  libreTries: number;
  libreCompletions: number;
  vlm9Shared: number;
  vlm9Imported: number;
}

export interface SaveData {
  version: 1;
  createdAt: number;
  updatedAt: number;
  levels: Record<string, LevelRecord>;
  stats: StatsData;
  achievements: Record<string, number>;
  cosmeticsUnlocked: string[];
  selected: SelectedCosmetics;
  timeAttack: Record<string, TimeAttackRecord>;
  challenges: Record<string, { completed: boolean; bestTime: number | null }>;
  daily: Record<string, DailyRecord>;
  endless: { bestDistance: number; bestScore: number };
  settings: Settings;
  /** Mode Miroir records, keyed by the original campaign level id. */
  mirror: Record<string, LevelRecord>;
  /** Boss records, keyed by boss id. */
  bosses: Record<string, BossRecord>;
  /** Story fragments already read. */
  storyRead: string[];
  /** v2.2: levels saved in the Atelier (local browser). */
  editorLevels: EditorLevel[];
  /** v2.9: levels saved in the Atelier libre (local browser). */
  libreLevels: EditorLevel[];
  /** v2.2: Marathon local leaderboard (top 20). */
  marathon: { runs: MarathonRun[]; bestTime: number | null; completed: boolean };
  /** v2.3: L'Épreuve local leaderboard (top 20, score and wave reached). */
  epreuve: { scores: EpreuveScore[]; bestWave: number; bestScore: number };
  /** v2.4: Relais local leaderboard (top 20, total time of the five levels). */
  relais: { runs: RelaisRun[]; bestTime: number | null; completed: boolean };
  /** v2.6: Sprint des aiguilles local leaderboard (top 20, rounds then total time). */
  sprint: { runs: SprintRun[]; bestRounds: number; bestTime: number | null; completed: boolean };
  /** v2.7: Course aux échos local leaderboard (top 20), best run and its ghost. */
  course: { runs: CourseRun[]; bestTime: number | null; bestGhost: GhostData | null; completed: boolean };
}

export const SAVE_KEY = 'velum.save.v1';

export function emptyLevelRecord(): LevelRecord {
  return {
    completed: false,
    bestPercent: 0,
    stars: 0,
    fragmentsMask: 0,
    bestScore: 0,
    bestTime: null,
    bestAccuracy: 0,
    maxCombo: 0,
    completions: 0,
    deaths: 0,
    perfect: false,
  };
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    levels: {},
    stats: {
      playSeconds: 0,
      jumps: 0,
      dashes: 0,
      deaths: 0,
      maxCombo: 0,
      phases: 0,
      chronoSeconds: 0,
      bounces: 0,
      endlessRuns: 0,
      timeAttackRuns: 0,
      challengeRuns: 0,
      dailyRuns: 0,
      rewrites: 0,
      echos: 0,
      erased: 0,
      mirrorRuns: 0,
      bossRuns: 0,
      ghostsBeaten: 0,
      rebounds: 0,
      marathonRuns: 0,
      marathonClean: 0,
      editorTries: 0,
      editorCompletions: 0,
      duoRuns: 0,
      duoRescues: 0,
      epreuveRuns: 0,
      epreuveBestWave: 0,
      epreuveBestTier: 0,
      epreuveBestScore: 0,
      museumVisits: 0,
      localGravity: 0,
      relaisRuns: 0,
      glassBroken: 0,
      glassMisses: 0,
      echoRuns: 0,
      echoWon: 0,
      defisPlayed: 0,
      defisBeaten: 0,
      vlm3Shared: 0,
      needlesPassed: 0,
      sprintRuns: 0,
      sprintBestRounds: 0,
      echoClones: 0,
      echoLocksPassed: 0,
      echoCourseRuns: 0,
      echoCourseBeaten: 0,
      echoCourseBestTime: 0,
      tidalBeats: 0,
      tidalGlides: 0,
      crystalCrossed: 0,
      crystalBeats: 0,
      libreTries: 0,
      libreCompletions: 0,
      vlm9Shared: 0,
      vlm9Imported: 0,
    },
    achievements: {},
    cosmeticsUnlocked: ['lumen', 'comete', 'poussiere', 'aube', 'eclosion'],
    selected: { skin: 'lumen', trail: 'comete', particles: 'poussiere', palette: 'aube', victory: 'eclosion' },
    timeAttack: {},
    challenges: {},
    daily: {},
    endless: { bestDistance: 0, bestScore: 0 },
    mirror: {},
    bosses: {},
    storyRead: [],
    editorLevels: [],
    libreLevels: [],
    marathon: { runs: [], bestTime: null, completed: false },
    epreuve: { scores: [], bestWave: 0, bestScore: 0 },
    relais: { runs: [], bestTime: null, completed: false },
    sprint: { runs: [], bestRounds: 0, bestTime: null, completed: false },
    course: { runs: [], bestTime: null, bestGhost: null, completed: false },
    settings: {
      music: 0.65,
      sfx: 0.8,
      shake: true,
      hints: true,
      touch: 'auto',
      quality: 'auto',
      ghost: true,
    },
  };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number, lo = -Infinity, hi = Infinity): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

const VALID_LEVEL_IDS = new Set(CAMPAIGN_LEVELS.map((l) => l.id));
const VALID_CHALLENGE_IDS = new Set(CHALLENGES.map((c) => c.id));
const VALID_BOSS_IDS = new Set(BOSSES.map((b) => b.id));

function normalizeLevelRecord(value: Record<string, unknown>): LevelRecord {
  const ghost = normalizeGhost(value.ghost);
  return {
    completed: bool(value.completed, false),
    bestPercent: num(value.bestPercent, 0, 0, 100),
    stars: Math.floor(num(value.stars, 0, 0, 3)),
    fragmentsMask: Math.floor(num(value.fragmentsMask, 0, 0, 7)),
    bestScore: num(value.bestScore, 0, 0, 10_000_000),
    bestTime: value.bestTime === null || value.bestTime === undefined ? null : num(value.bestTime, 0, 0.01, 100000),
    bestAccuracy: num(value.bestAccuracy, 0, 0, 100),
    maxCombo: Math.floor(num(value.maxCombo, 0, 0, 100000)),
    completions: Math.floor(num(value.completions, 0, 0, 100000)),
    deaths: Math.floor(num(value.deaths, 0, 0, 10_000_000)),
    perfect: bool(value.perfect, false),
    ...(ghost ? { ghost } : {}),
  };
}

/** Validate and merge an unknown object onto a fresh save. */
export function normalizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!isObj(raw)) return base;
  const src = isObj(raw.data) && raw.app === 'velum' ? raw.data : raw;
  base.createdAt = num(src.createdAt, base.createdAt, 0);
  base.updatedAt = num(src.updatedAt, Date.now(), 0);

  if (isObj(src.levels)) {
    for (const [id, value] of Object.entries(src.levels)) {
      if (!VALID_LEVEL_IDS.has(id) || !isObj(value)) continue;
      base.levels[id] = normalizeLevelRecord(value);
    }
  }
  if (isObj(src.stats)) {
    const s = src.stats;
    base.stats = {
      playSeconds: num(s.playSeconds, 0, 0, 1e9),
      jumps: Math.floor(num(s.jumps, 0, 0, 1e9)),
      dashes: Math.floor(num(s.dashes, 0, 0, 1e9)),
      deaths: Math.floor(num(s.deaths, 0, 0, 1e9)),
      maxCombo: Math.floor(num(s.maxCombo, 0, 0, 1e6)),
      phases: Math.floor(num(s.phases, 0, 0, 1e9)),
      chronoSeconds: num(s.chronoSeconds, 0, 0, 1e9),
      bounces: Math.floor(num(s.bounces, 0, 0, 1e9)),
      endlessRuns: Math.floor(num(s.endlessRuns, 0, 0, 1e6)),
      timeAttackRuns: Math.floor(num(s.timeAttackRuns, 0, 0, 1e6)),
      challengeRuns: Math.floor(num(s.challengeRuns, 0, 0, 1e6)),
      dailyRuns: Math.floor(num(s.dailyRuns, 0, 0, 1e6)),
      rewrites: Math.floor(num(s.rewrites, 0, 0, 1e9)),
      echos: Math.floor(num(s.echos, 0, 0, 1e9)),
      erased: Math.floor(num(s.erased, 0, 0, 1e9)),
      mirrorRuns: Math.floor(num(s.mirrorRuns, 0, 0, 1e6)),
      bossRuns: Math.floor(num(s.bossRuns, 0, 0, 1e6)),
      ghostsBeaten: Math.floor(num(s.ghostsBeaten, 0, 0, 1e9)),
      rebounds: Math.floor(num(s.rebounds, 0, 0, 1e9)),
      marathonRuns: Math.floor(num(s.marathonRuns, 0, 0, 1e6)),
      marathonClean: Math.floor(num(s.marathonClean, 0, 0, 1e6)),
      editorTries: Math.floor(num(s.editorTries, 0, 0, 1e6)),
      editorCompletions: Math.floor(num(s.editorCompletions, 0, 0, 1e6)),
      duoRuns: Math.floor(num(s.duoRuns, 0, 0, 1e6)),
      duoRescues: Math.floor(num(s.duoRescues, 0, 0, 1e9)),
      epreuveRuns: Math.floor(num(s.epreuveRuns, 0, 0, 1e6)),
      epreuveBestWave: Math.floor(num(s.epreuveBestWave, 0, 0, 1e6)),
      epreuveBestTier: Math.floor(num(s.epreuveBestTier, 0, 0, 4)),
      epreuveBestScore: Math.floor(num(s.epreuveBestScore, 0, 0, 1e9)),
      museumVisits: Math.floor(num(s.museumVisits, 0, 0, 1e6)),
      localGravity: Math.floor(num(s.localGravity, 0, 0, 1e9)),
      relaisRuns: Math.floor(num(s.relaisRuns, 0, 0, 1e6)),
      glassBroken: Math.floor(num(s.glassBroken, 0, 0, 1e9)),
      glassMisses: Math.floor(num(s.glassMisses, 0, 0, 1e9)),
      echoRuns: Math.floor(num(s.echoRuns, 0, 0, 1e6)),
      echoWon: Math.floor(num(s.echoWon, 0, 0, 1e6)),
      defisPlayed: Math.floor(num(s.defisPlayed, 0, 0, 1e6)),
      defisBeaten: Math.floor(num(s.defisBeaten, 0, 0, 1e6)),
      vlm3Shared: Math.floor(num(s.vlm3Shared, 0, 0, 1e6)),
      needlesPassed: Math.floor(num(s.needlesPassed, 0, 0, 1e9)),
      sprintRuns: Math.floor(num(s.sprintRuns, 0, 0, 1e6)),
      sprintBestRounds: Math.floor(num(s.sprintBestRounds, 0, 0, 1e6)),
      echoClones: Math.floor(num(s.echoClones, 0, 0, 1e9)),
      echoLocksPassed: Math.floor(num(s.echoLocksPassed, 0, 0, 1e9)),
      echoCourseRuns: Math.floor(num(s.echoCourseRuns, 0, 0, 1e6)),
      echoCourseBeaten: Math.floor(num(s.echoCourseBeaten, 0, 0, 1e6)),
      echoCourseBestTime: num(s.echoCourseBestTime, 0, 0, 100000),
      tidalBeats: num(s.tidalBeats, 0, 0, 1e9),
      tidalGlides: num(s.tidalGlides, 0, 0, 1e9),
      crystalCrossed: Math.floor(num(s.crystalCrossed, 0, 0, 1e9)),
      crystalBeats: num(s.crystalBeats, 0, 0, 1e9),
      libreTries: Math.floor(num(s.libreTries, 0, 0, 1e6)),
      libreCompletions: Math.floor(num(s.libreCompletions, 0, 0, 1e6)),
      vlm9Shared: Math.floor(num(s.vlm9Shared, 0, 0, 1e6)),
      vlm9Imported: Math.floor(num(s.vlm9Imported, 0, 0, 1e6)),
    };
  }
  if (isObj(src.mirror)) {
    for (const [id, value] of Object.entries(src.mirror)) {
      if (!VALID_LEVEL_IDS.has(id) || !isObj(value)) continue;
      base.mirror[id] = normalizeLevelRecord(value);
    }
  }
  if (isObj(src.bosses)) {
    for (const [id, value] of Object.entries(src.bosses)) {
      if (!VALID_BOSS_IDS.has(id) || !isObj(value)) continue;
      base.bosses[id] = {
        defeated: bool(value.defeated, false),
        bestTime: value.bestTime === null || value.bestTime === undefined ? null : num(value.bestTime, 0, 0.01, 100000),
        completions: Math.floor(num(value.completions, 0, 0, 100000)),
        deaths: Math.floor(num(value.deaths, 0, 0, 10_000_000)),
        bestAccuracy: num(value.bestAccuracy, 0, 0, 100),
      };
    }
  }
  if (Array.isArray(src.storyRead)) {
    base.storyRead = Array.from(new Set(src.storyRead.filter((x): x is string => typeof x === 'string' && (Boolean(STORY_MAP[x]) || isChronicleFragmentId(x)))));
  }
  if (isObj(src.achievements)) {
    for (const [id, ts] of Object.entries(src.achievements)) {
      if (ACHIEVEMENT_MAP[id] && typeof ts === 'number' && Number.isFinite(ts) && ts > 0) base.achievements[id] = ts;
    }
  }
  if (Array.isArray(src.cosmeticsUnlocked)) {
    base.cosmeticsUnlocked = Array.from(new Set(src.cosmeticsUnlocked.filter((x): x is string => typeof x === 'string' && Boolean(COSMETIC_MAP[x]))));
  }
  if (isObj(src.selected)) {
    for (const key of ['skin', 'trail', 'particles', 'palette', 'victory']) {
      if (typeof src.selected[key] === 'string') base.selected[key] = src.selected[key] as string;
    }
  }
  if (isObj(src.timeAttack)) {
    for (const [id, value] of Object.entries(src.timeAttack)) {
      if (!VALID_LEVEL_IDS.has(id) || !isObj(value)) continue;
      const medal = value.medal;
      if (typeof value.bestTime === 'number' && Number.isFinite(value.bestTime)) {
        base.timeAttack[id] = {
          bestTime: num(value.bestTime, 0, 0.01, 100000),
          medal: medal === 'or' || medal === 'argent' || medal === 'bronze' ? medal : 'bronze',
        };
      }
    }
  }
  if (isObj(src.challenges)) {
    for (const [id, value] of Object.entries(src.challenges)) {
      if (!VALID_CHALLENGE_IDS.has(id) || !isObj(value)) continue;
      base.challenges[id] = {
        completed: bool(value.completed, false),
        bestTime: typeof value.bestTime === 'number' ? num(value.bestTime, 0, 0.01, 100000) : null,
      };
    }
  }
  if (isObj(src.daily)) {
    for (const [date, value] of Object.entries(src.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isObj(value)) continue;
      base.daily[date] = {
        completed: bool(value.completed, false),
        bestTime: typeof value.bestTime === 'number' ? num(value.bestTime, 0, 0.01, 100000) : null,
        score: num(value.score, 0, 0, 10_000_000),
      };
    }
  }
  if (isObj(src.endless)) {
    base.endless = {
      bestDistance: Math.floor(num(src.endless.bestDistance, 0, 0, 1e7)),
      bestScore: Math.floor(num(src.endless.bestScore, 0, 0, 1e8)),
    };
  }
  if (isObj(src.settings)) {
    const st = src.settings;
    base.settings = {
      music: num(st.music, base.settings.music, 0, 1),
      sfx: num(st.sfx, base.settings.sfx, 0, 1),
      shake: bool(st.shake, true),
      hints: bool(st.hints, true),
      touch: st.touch === 'on' || st.touch === 'off' || st.touch === 'auto' ? st.touch : 'auto',
      quality: st.quality === 'high' || st.quality === 'low' || st.quality === 'auto' ? st.quality : 'auto',
      ghost: bool(st.ghost, true),
    };
  }
  // v2.2: Atelier levels and Marathon leaderboard (absent from v2.1 saves).
  base.editorLevels = normalizeEditorLevels(src.editorLevels);
  base.libreLevels = normalizeEditorLevels(src.libreLevels);
  if (isObj(src.marathon)) {
    const runs: MarathonRun[] = [];
    if (Array.isArray(src.marathon.runs)) {
      for (const r of src.marathon.runs.slice(0, MARATHON_TOP * 2)) {
        if (!isObj(r)) continue;
        const time = num(r.time, 0, 0.01, 100000);
        if (!(time > 0)) continue;
        runs.push({
          time: Math.round(time * 100) / 100,
          seed: Math.floor(num(r.seed, 1, 0, 0xffffffff)),
          date: Math.floor(num(r.date, 0, 0, 1e15)),
          deaths: Math.floor(num(r.deaths, 0, 0, 1000)),
        });
      }
    }
    const sorted = sortMarathonRuns(runs);
    base.marathon = {
      runs: sorted,
      bestTime: sorted.length > 0 ? sorted[0].time : null,
      completed: bool(src.marathon.completed, sorted.length > 0),
    };
  }
  // v2.3: L'Épreuve leaderboard and Duo/Museum counters (absent from v2.2 saves).
  if (isObj(src.epreuve)) {
    const scores: EpreuveScore[] = [];
    if (Array.isArray(src.epreuve.scores)) {
      for (const r of src.epreuve.scores.slice(0, EPREUVE_TOP * 2)) {
        if (!isObj(r)) continue;
        const score = Math.floor(num(r.score, 0, 0, 1e9));
        const wave = Math.floor(num(r.wave, 0, 0, 1e6));
        if (score <= 0 || wave <= 0) continue;
        scores.push({
          score,
          wave,
          date: Math.floor(num(r.date, 0, 0, 1e15)),
          seed: Math.floor(num(r.seed, 1, 0, 0xffffffff)),
        });
      }
    }
    const sorted = sortEpreuveScores(scores);
    base.epreuve = {
      scores: sorted,
      bestWave: Math.max(Math.floor(num(src.epreuve.bestWave, 0, 0, 1e6)), ...sorted.map((r) => r.wave), 0),
      bestScore: Math.max(Math.floor(num(src.epreuve.bestScore, 0, 0, 1e9)), ...sorted.map((r) => r.score), 0),
    };
  }
  // v2.4: Relais leaderboard (absent from v2.3 saves).
  if (isObj(src.relais)) {
    const runs: RelaisRun[] = [];
    if (Array.isArray(src.relais.runs)) {
      for (const r of src.relais.runs.slice(0, RELAIS_TOP * 2)) {
        if (!isObj(r)) continue;
        const time = num(r.time, 0, 0.01, 100000);
        if (!(time > 0)) continue;
        runs.push({
          time: Math.round(time * 100) / 100,
          date: Math.floor(num(r.date, 0, 0, 1e15)),
          deaths: Math.floor(num(r.deaths, 0, 0, 1000)),
        });
      }
    }
    const sorted = sortRelaisRuns(runs);
    base.relais = {
      runs: sorted,
      bestTime: sorted.length > 0 ? sorted[0].time : null,
      completed: bool(src.relais.completed, sorted.length > 0),
    };
  }
  // v2.6: Sprint des aiguilles leaderboard (absent from v2.5 saves).
  if (isObj(src.sprint)) {
    const runs: SprintRun[] = [];
    if (Array.isArray(src.sprint.runs)) {
      for (const r of src.sprint.runs.slice(0, SPRINT_TOP * 2)) {
        if (!isObj(r)) continue;
        const time = num(r.time, 0, 0.01, 100000);
        const rounds = Math.floor(num(r.rounds, 0, 0, 1e6));
        if (!(time > 0) || rounds < 1) continue;
        runs.push({
          rounds,
          cleared: Math.floor(num(r.cleared, rounds * 3, 0, 1e7)),
          time: Math.round(time * 100) / 100,
          date: Math.floor(num(r.date, 0, 0, 1e15)),
          seed: Math.floor(num(r.seed, 1, 0, 0xffffffff)),
        });
      }
    }
    const sorted = sortSprintRuns(runs);
    base.sprint = {
      runs: sorted,
      bestRounds: Math.max(Math.floor(num(src.sprint.bestRounds, 0, 0, 1e6)), ...sorted.map((r) => r.rounds), 0),
      bestTime: sorted.length > 0 ? sorted[0].time : null,
      completed: bool(src.sprint.completed, sorted.length > 0),
    };
  }
  // v2.7: Course aux échos leaderboard, best time and best-run ghost.
  if (isObj(src.course)) {
    const runs: CourseRun[] = [];
    if (Array.isArray(src.course.runs)) {
      for (const r of src.course.runs.slice(0, COURSE_TOP * 2)) {
        if (!isObj(r)) continue;
        if (typeof r.time !== 'number' || !Number.isFinite(r.time) || r.time <= 0.01) continue;
        const time = num(r.time, 0, 0.01, 100000);
        runs.push({
          time: Math.round(time * 100) / 100,
          deaths: Math.floor(num(r.deaths, 0, 0, 1000)),
          accuracy: Math.floor(num(r.accuracy, 0, 0, 100)),
          date: Math.floor(num(r.date, 0, 0, 1e15)),
        });
      }
    }
    const sorted = sortCourseRuns(runs);
    const ghost = normalizeGhost(src.course.bestGhost);
    base.course = {
      runs: sorted,
      bestTime: sorted.length > 0 ? sorted[0].time : null,
      bestGhost: ghost,
      completed: bool(src.course.completed, sorted.length > 0),
    };
  }
  // The import may contain unlocked tables that are older than the records.
  syncUnlocks(base);
  return base;
}

export interface KVStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class MemoryStorage implements KVStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function browserStorage(): KVStorage {
  try {
    const ls = window.localStorage;
    const probe = '__velum_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return new MemoryStorage();
  }
}

export interface SaveEnvelope {
  app: 'velum';
  version: 1;
  exportedAt: string;
  data: SaveData;
}

export class SaveManager {
  readonly storage: KVStorage;
  private memoryFallback = false;

  constructor(storage?: KVStorage) {
    this.storage = storage ?? (typeof window !== 'undefined' ? browserStorage() : new MemoryStorage());
  }

  load(): SaveData {
    try {
      const text = this.storage.getItem(SAVE_KEY);
      if (!text) return defaultSave();
      return normalizeSave(JSON.parse(text));
    } catch {
      this.memoryFallback = true;
      return defaultSave();
    }
  }

  save(data: SaveData): void {
    data.updatedAt = Date.now();
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      this.memoryFallback = true;
    }
  }

  get isMemoryOnly(): boolean {
    return this.memoryFallback;
  }

  reset(): SaveData {
    try {
      this.storage.removeItem(SAVE_KEY);
    } catch {
      this.memoryFallback = true;
    }
    const fresh = defaultSave();
    this.save(fresh);
    return fresh;
  }

  exportString(data: SaveData): string {
    const env: SaveEnvelope = { app: 'velum', version: 1, exportedAt: new Date().toISOString(), data };
    return JSON.stringify(env, null, 2);
  }

  importString(text: string): SaveData {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('Fichier illisible : ce n’est pas du JSON valide.');
    }
    if (!isObj(parsed)) throw new Error('Sauvegarde invalide : objet attendu.');
    if (parsed.app !== undefined && parsed.app !== 'velum') throw new Error("Ce fichier n'est pas une sauvegarde VELUM.");
    if (parsed.version !== undefined && parsed.version !== 1) throw new Error('Version de sauvegarde non prise en charge.');
    const inner = isObj(parsed.data) ? parsed.data : parsed;
    if (!isObj(inner.settings) && !isObj(inner.levels) && !isObj(inner.stats)) {
      throw new Error('Sauvegarde incomplète : niveaux, statistiques ou réglages manquants.');
    }
    const save = normalizeSave(parsed);
    this.save(save);
    return save;
  }
}

// ────────────────────────────────────────────────────────────── progression helpers

export function isLevelUnlocked(save: SaveData, index: number): boolean {
  if (index <= 0) return true;
  return Boolean(save.levels[CAMPAIGN_LEVELS[index - 1]?.id]?.completed);
}

export function isLevelRecordUnlocked(save: SaveData, levelId: string): boolean {
  const index = CAMPAIGN_LEVELS.findIndex((l) => l.id === levelId);
  return index >= 0 && isLevelUnlocked(save, index);
}

export function nextLevelIndex(save: SaveData): number {
  for (let i = 0; i < CAMPAIGN_LEVELS.length; i++) {
    if (isLevelUnlocked(save, i) && !save.levels[CAMPAIGN_LEVELS[i].id]?.completed) return i;
  }
  return CAMPAIGN_LEVELS.length - 1;
}

export function isChallengeUnlocked(save: SaveData, def: ChallengeDef): boolean {
  const level = getLevel(def.levelId);
  if (!level) return false;
  return isLevelUnlocked(save, level.index) && Boolean(save.levels[level.id]?.completed);
}

export function timeAttackMedal(time: number, parTime: number): Medal {
  if (time <= parTime) return 'or';
  if (time <= parTime * 1.15 + 0.4) return 'argent';
  return 'bronze';
}

export function maskFromShards(shards: [boolean, boolean, boolean]): number {
  return (shards[0] ? 1 : 0) | (shards[1] ? 2 : 0) | (shards[2] ? 4 : 0);
}

export function displayScore(score: number): string {
  return Math.round(score).toLocaleString('fr-FR');
}

export function displayTime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function displayDistance(meters: number): string {
  return `${Math.floor(meters).toLocaleString('fr-FR')} m`;
}

function addCommonStats(save: SaveData, state: RunState): void {
  const st = save.stats;
  st.playSeconds += state.realTime;
  st.jumps += state.jumps;
  st.dashes += state.dashes;
  st.deaths += state.deaths;
  st.maxCombo = Math.max(st.maxCombo, state.maxCombo);
  st.phases += state.phaseChanges;
  st.chronoSeconds += state.chronoSeconds;
  st.bounces += state.bounces;
  st.rebounds += state.rebounds;
  st.rewrites += state.rewrites;
  st.echos += state.echoTriggers;
  st.erased += state.inkErased;
  st.localGravity += state.localGravityTriggers;
  st.glassBroken += state.glassBroken;
  st.glassMisses += state.glassMisses;
  st.needlesPassed += state.needlePassed;
  st.echoClones += state.echoClones;
  st.echoLocksPassed += state.echoPassed;
  st.tidalBeats += state.tidalBeats;
  st.tidalGlides += state.tidalGlides;
  st.crystalCrossed += state.crystalCrossed;
  st.crystalBeats += state.crystalBeats;
}

export interface CommitOutcome {
  sync: SyncResult;
  newRecord: boolean;
  improved: boolean;
  starsGained: number;
  newShards: number;
}

/** v2.1: the ghost of a level is the path of its best run (local save only). */
function updateGhost(save: SaveData, level: Level, state: RunState, result: RunResult): void {
  if (!result.finished) return;
  const rec = save.levels[level.id];
  if (!rec) return;
  const prev = rec.ghost ?? null;
  if (prev && result.time < prev.time - 1e-6) save.stats.ghostsBeaten += 1;
  if (!prev || result.time < prev.time) {
    const g = buildGhost(state, result.time);
    if (g.n > 0) rec.ghost = g;
  }
}

export function commitCampaign(save: SaveData, level: Level, state: RunState, result: RunResult): CommitOutcome {
  const prev = save.levels[level.id] ?? emptyLevelRecord();
  const rec = { ...prev };
  addCommonStats(save, state);
  rec.bestPercent = Math.max(prev.bestPercent, Math.min(100, state.bestProgress));
  rec.maxCombo = Math.max(prev.maxCombo, state.maxCombo);
  rec.deaths += state.deaths;
  let starsGained = 0;
  let newShards = 0;
  let improved = false;
  let newRecord = false;
  if (result.finished) {
    rec.completed = true;
    rec.bestPercent = 100;
    rec.completions += 1;
    const mask = maskFromShards(result.shards);
    const freshMask = mask & ~prev.fragmentsMask;
    newShards = (freshMask & 1 ? 1 : 0) + (freshMask & 2 ? 1 : 0) + (freshMask & 4 ? 1 : 0);
    rec.fragmentsMask = prev.fragmentsMask | mask;
    const newStars = Math.max(prev.stars, result.stars);
    rec.stars = newStars;
    starsGained = newStars - prev.stars;
    rec.perfect = prev.perfect || result.perfect;
    if (result.score > prev.bestScore) {
      rec.bestScore = result.score;
      improved = true;
      newRecord = true;
    }
    if (prev.bestTime === null || result.time < prev.bestTime) {
      if (prev.bestTime !== null) newRecord = true;
      rec.bestTime = Math.round(result.time * 100) / 100;
    }
    rec.bestAccuracy = Math.max(prev.bestAccuracy, result.accuracy);
  }
  save.levels[level.id] = rec;
  updateGhost(save, level, state, result);
  const sync = syncUnlocks(save);
  return { sync, newRecord, improved, starsGained, newShards };
}

/** Mode Miroir: same star rules as the campaign, stored in their own table. */
export function commitMirror(save: SaveData, level: Level, state: RunState, result: RunResult): CommitOutcome & { firstClear: boolean } {
  const prev = save.mirror[level.id] ?? emptyLevelRecord();
  const rec = { ...prev };
  addCommonStats(save, state);
  save.stats.mirrorRuns += 1;
  rec.bestPercent = Math.max(prev.bestPercent, Math.min(100, state.bestProgress));
  rec.maxCombo = Math.max(prev.maxCombo, state.maxCombo);
  rec.deaths += state.deaths;
  let starsGained = 0;
  let newShards = 0;
  let improved = false;
  let newRecord = false;
  if (result.finished) {
    const firstClear = !prev.completed;
    rec.completed = true;
    rec.bestPercent = 100;
    rec.completions += 1;
    const mask = maskFromShards(result.shards);
    const freshMask = mask & ~prev.fragmentsMask;
    newShards = (freshMask & 1 ? 1 : 0) + (freshMask & 2 ? 1 : 0) + (freshMask & 4 ? 1 : 0);
    rec.fragmentsMask = prev.fragmentsMask | mask;
    const newStars = Math.max(prev.stars, result.stars);
    rec.stars = newStars;
    starsGained = newStars - prev.stars;
    rec.perfect = prev.perfect || result.perfect;
    if (result.score > prev.bestScore) {
      rec.bestScore = result.score;
      improved = true;
      newRecord = true;
    }
    if (prev.bestTime === null || result.time < prev.bestTime) {
      if (prev.bestTime !== null) newRecord = true;
      rec.bestTime = Math.round(result.time * 100) / 100;
    }
    rec.bestAccuracy = Math.max(prev.bestAccuracy, result.accuracy);
    save.mirror[level.id] = rec;
    const sync = syncUnlocks(save);
    return { sync, newRecord, improved, starsGained, newShards, firstClear };
  }
  save.mirror[level.id] = rec;
  const sync = syncUnlocks(save);
  return { sync, newRecord, improved, starsGained, newShards, firstClear: false };
}

/** Boss levels: the three seals broken = the Guardian is defeated. */
export function commitBoss(
  save: SaveData,
  bossId: string,
  state: RunState,
  result: RunResult,
): CommitOutcome & { defeated: boolean; firstDefeat: boolean } {
  const prev = save.bosses[bossId] ?? { defeated: false, bestTime: null, completions: 0, deaths: 0, bestAccuracy: 0 };
  const rec = { ...prev };
  addCommonStats(save, state);
  save.stats.bossRuns += 1;
  rec.deaths += state.deaths;
  const firstDefeat = result.finished && !prev.defeated;
  if (result.finished) {
    rec.defeated = true;
    rec.completions += 1;
    if (rec.bestTime === null || result.time < rec.bestTime) rec.bestTime = Math.round(result.time * 100) / 100;
    rec.bestAccuracy = Math.max(rec.bestAccuracy, result.accuracy);
  }
  save.bosses[bossId] = rec;
  const sync = syncUnlocks(save);
  return { sync, newRecord: firstDefeat, improved: result.finished, starsGained: 0, newShards: 0, defeated: Boolean(result.finished), firstDefeat };
}

/** Mark a story fragment as read (returns true if it was new). */
export function markStoryRead(save: SaveData, fragmentId: string): boolean {
  if (!STORY_MAP[fragmentId]) return false;
  if (save.storyRead.includes(fragmentId)) return false;
  save.storyRead.push(fragmentId);
  syncUnlocks(save);
  return true;
}

/** A Guardian opens once the previous one has fallen (the first needs level 24). */
export function isBossUnlocked(save: SaveData, bossId: string): boolean {
  const boss = getBoss(bossId);
  if (!boss) return false;
  if (boss.order === 0) return Boolean(save.levels['l24']?.completed);
  if (boss.id === 'boss7') return ['l42', 'l43', 'l44', 'l45'].every((id) => Boolean(save.levels[id]?.completed));
  if (boss.id === 'boss8') return ['l46', 'l47', 'l48', 'l49'].every((id) => Boolean(save.levels[id]?.completed));
  if (boss.id === 'boss9') return ['l50', 'l51', 'l52', 'l53'].every((id) => Boolean(save.levels[id]?.completed));
  if (boss.id === 'boss10') return ['l54', 'l55', 'l56', 'l57'].every((id) => Boolean(save.levels[id]?.completed));
  if (boss.id === 'boss11') return ['l58', 'l59', 'l60', 'l61'].every((id) => Boolean(save.levels[id]?.completed));
  const prev = BOSSES[boss.order - 1];
  return Boolean(prev && save.bosses[prev.id]?.defeated);
}

export function mirrorCompletedCount(save: SaveData): number {
  return MIRROR_LEVELS.filter((l) => save.mirror[l.id]?.completed).length;
}

export function bossesDefeatedCount(save: SaveData): number {
  return BOSSES.filter((b) => save.bosses[b.id]?.defeated).length;
}

export function commitTimeAttack(
  save: SaveData,
  level: Level,
  state: RunState,
  result: RunResult,
): CommitOutcome & { medal: Medal; time: number; beatRecord: boolean } {
  addCommonStats(save, state);
  save.stats.timeAttackRuns += 1;
  const prev = save.timeAttack[level.id];
  const medal = result.finished ? timeAttackMedal(result.time, level.parTime) : 'none';
  let beatRecord = false;
  if (result.finished) {
    if (!prev || result.time < prev.bestTime) {
      save.timeAttack[level.id] = { bestTime: Math.round(result.time * 100) / 100, medal };
      beatRecord = true;
      const lrec = save.levels[level.id] ?? emptyLevelRecord();
      if (lrec.bestTime === null || result.time < lrec.bestTime) lrec.bestTime = Math.round(result.time * 100) / 100;
      save.levels[level.id] = lrec;
      updateGhost(save, level, state, result);
    } else if (medal !== 'none' && timeAttackRank(medal) > timeAttackRank(prev.medal)) {
      save.timeAttack[level.id] = { ...prev, medal };
    }
  }
  const sync = syncUnlocks(save);
  return { sync, newRecord: beatRecord, improved: beatRecord, starsGained: 0, newShards: 0, medal, time: result.time, beatRecord };
}

function timeAttackRank(m: Medal): number {
  return m === 'or' ? 3 : m === 'argent' ? 2 : m === 'bronze' ? 1 : 0;
}

export function commitChallenge(
  save: SaveData,
  def: ChallengeDef,
  state: RunState,
  result: RunResult,
): CommitOutcome & { completed: boolean } {
  addCommonStats(save, state);
  save.stats.challengeRuns += 1;
  const prev = save.challenges[def.id] ?? { completed: false, bestTime: null };
  let improved = false;
  if (result.finished) {
    const bestTime = prev.bestTime === null ? Math.round(result.time * 100) / 100 : Math.min(prev.bestTime, Math.round(result.time * 100) / 100);
    improved = !prev.completed || bestTime < (prev.bestTime ?? Infinity);
    save.challenges[def.id] = { completed: true, bestTime };
  } else {
    save.challenges[def.id] = prev;
  }
  const sync = syncUnlocks(save);
  return { sync, newRecord: result.finished && !prev.completed, improved, starsGained: 0, newShards: 0, completed: Boolean(result.finished) };
}

export function commitDaily(save: SaveData, dateKey: string, state: RunState, result: RunResult): CommitOutcome & { completed: boolean } {
  addCommonStats(save, state);
  save.stats.dailyRuns += 1;
  const prev = save.daily[dateKey];
  let improved = false;
  if (result.finished) {
    const bestTime = prev?.bestTime === null || prev?.bestTime === undefined ? Math.round(result.time * 100) / 100 : Math.min(prev.bestTime, Math.round(result.time * 100) / 100);
    improved = !prev?.completed || result.score > (prev?.score ?? 0);
    save.daily[dateKey] = { completed: true, bestTime, score: Math.max(prev?.score ?? 0, result.score) };
  }
  const sync = syncUnlocks(save);
  return { sync, newRecord: result.finished && !prev?.completed, improved, starsGained: 0, newShards: 0, completed: Boolean(result.finished) };
}

export function endlessScoreFor(state: RunState, result: RunResult): { distance: number; score: number; tier: number } {
  const distance = Math.max(0, Math.floor((Math.max(state.player.x, state.bestProgress > 0 ? state.level.startX + (state.bestProgress / 100) * (state.level.finishX - state.level.startX) : 0) - state.level.startX) / 10));
  const tier = endlessTier(state.beat);
  const score = Math.floor(distance + result.shardCount * 150 + tier * 200 + state.maxCombo * 10 + (state.finished ? 1000 : 0));
  return { distance, score, tier };
}

export function commitEndless(save: SaveData, state: RunState, result: RunResult): CommitOutcome & { distance: number; score: number; tier: number } {
  addCommonStats(save, state);
  save.stats.endlessRuns += 1;
  const { distance, score, tier } = endlessScoreFor(state, result);
  const newRecord = distance > save.endless.bestDistance;
  save.endless.bestDistance = Math.max(save.endless.bestDistance, distance);
  save.endless.bestScore = Math.max(save.endless.bestScore, score);
  const sync = syncUnlocks(save);
  return { sync, newRecord, improved: newRecord, starsGained: 0, newShards: 0, distance, score, tier };
}

/** v2.2 Atelier: record a finished or abandoned try on a custom level. */
export function commitEditorPlay(
  save: SaveData,
  levelId: string,
  state: RunState,
  result: RunResult,
): CommitOutcome & { bestTime: number | null; stars: number } {
  addCommonStats(save, state);
  const rec = save.editorLevels.find((l) => l.id === levelId);
  const libreRec = rec ? undefined : save.libreLevels.find((l) => l.id === levelId);
  if (libreRec) save.stats.libreTries += 1;
  else save.stats.editorTries += 1;
  const target = rec ?? libreRec;
  let bestTime: number | null = target?.bestTime ?? null;
  let stars = target?.stars ?? 0;
  if (target && result.finished) {
    target.completed = true;
    if (libreRec) save.stats.libreCompletions += 1;
    else save.stats.editorCompletions += 1;
    stars = Math.max(stars, result.stars);
    target.stars = stars;
    if (bestTime === null || result.time < bestTime) bestTime = Math.round(result.time * 100) / 100;
    target.bestTime = bestTime;
  }
  const sync = syncUnlocks(save);
  return { sync, newRecord: Boolean(result.finished && bestTime === Math.round(result.time * 100) / 100), improved: Boolean(result.finished), starsGained: 0, newShards: 0, bestTime, stars };
}

/** v2.9 Atelier libre: count a VLM9- code copied and an imported code. */
export function commitLibreShare(save: SaveData): SyncResult {
  save.stats.vlm9Shared += 1;
  return syncUnlocks(save);
}

export function commitLibreImport(save: SaveData): SyncResult {
  save.stats.vlm9Imported += 1;
  return syncUnlocks(save);
}

/** v2.2 Marathon: record a finished run in the local top 20. */
export function commitMarathon(
  save: SaveData,
  seed: number,
  state: RunState,
  result: RunResult,
): CommitOutcome & { rank: number; bestTime: number | null; clean: boolean } {
  addCommonStats(save, state);
  let rank = 0;
  let clean = false;
  let newRecord = false;
  if (result.finished) {
    const time = Math.round(result.time * 100) / 100;
    const run: MarathonRun = { time, seed, date: Date.now(), deaths: result.deaths };
    const prevBest = save.marathon.bestTime;
    save.marathon.runs = sortMarathonRuns([...save.marathon.runs, run]);
    save.marathon.completed = true;
    save.marathon.bestTime = save.marathon.runs[0]?.time ?? time;
    save.stats.marathonRuns += 1;
    clean = result.deaths === 0;
    if (clean) save.stats.marathonClean += 1;
    rank = save.marathon.runs.findIndex((r) => r.time === time && r.seed === seed) + 1;
    if (rank === 0) rank = save.marathon.runs.length + 1;
    newRecord = prevBest === null || time < prevBest;
  }
  const sync = syncUnlocks(save);
  return { sync, newRecord, improved: Boolean(result.finished), starsGained: 0, newShards: 0, rank, bestTime: save.marathon.bestTime, clean };
}

/** v2.3 L'Épreuve: record a run in the local top 20 with the wave reached. */
export function commitEpreuve(
  save: SaveData,
  seed: number,
  state: RunState,
  result: RunResult,
  wave: number,
): CommitOutcome & { score: number; wave: number; rank: number; tier: number; mult: number } {
  addCommonStats(save, state);
  save.stats.epreuveRuns += 1;
  const w = Math.max(1, Math.floor(wave));
  const score = Math.max(0, epreuveScore(result, w));
  const tier = epreuveTier(Math.max(0, w - 1));
  const mult = epreuveMultiplier(Math.max(0, w - 1));
  const entry: EpreuveScore = { score, wave: w, date: Date.now(), seed: seed >>> 0 };
  const prevBest = save.epreuve.bestScore;
  save.epreuve.scores = sortEpreuveScores([...save.epreuve.scores, entry]);
  save.epreuve.bestWave = Math.max(save.epreuve.bestWave, w);
  save.epreuve.bestScore = Math.max(save.epreuve.bestScore, score);
  save.stats.epreuveBestWave = Math.max(save.stats.epreuveBestWave, w);
  save.stats.epreuveBestTier = Math.max(save.stats.epreuveBestTier, tier);
  save.stats.epreuveBestScore = Math.max(save.stats.epreuveBestScore, score);
  const rank = save.epreuve.scores.findIndex((r) => r === entry) + 1;
  const sync = syncUnlocks(save);
  return { sync, newRecord: score > prevBest, improved: score > prevBest, starsGained: 0, newShards: 0, score, wave: w, rank, tier, mult };
}

/** v2.3 Duo: record the shared rescues and a completed run. */
export function commitDuo(
  save: SaveData,
  state: RunState,
  rescues: number,
  finished: boolean,
): CommitOutcome & { rescues: number } {
  addCommonStats(save, state);
  save.stats.duoRescues += Math.max(0, Math.floor(rescues));
  if (finished) save.stats.duoRuns += 1;
  const sync = syncUnlocks(save);
  return { sync, newRecord: false, improved: false, starsGained: 0, newShards: 0, rescues: Math.max(0, Math.floor(rescues)) };
}

/** v2.4 Relais: record a finished five-level relay in the local top 20. */
export function commitRelais(
  save: SaveData,
  state: RunState,
  result: RunResult,
  levelsCleared: number,
): CommitOutcome & { rank: number; bestTime: number | null; completed: boolean; levelsCleared: number } {
  addCommonStats(save, state);
  let rank = 0;
  let newRecord = false;
  let completed = false;
  if (result.finished) {
    completed = true;
    const time = Math.round(result.time * 100) / 100;
    const run: RelaisRun = { time, date: Date.now(), deaths: result.deaths };
    const prevBest = save.relais.bestTime;
    save.relais.runs = sortRelaisRuns([...save.relais.runs, run]);
    save.relais.completed = true;
    save.relais.bestTime = save.relais.runs[0]?.time ?? time;
    save.stats.relaisRuns += 1;
    const idx = save.relais.runs.indexOf(run);
    rank = idx >= 0 ? idx + 1 : save.relais.runs.length + 1;
    newRecord = prevBest === null || time < prevBest;
  }
  const sync = syncUnlocks(save);
  return { sync, newRecord, improved: completed, starsGained: 0, newShards: 0, rank, bestTime: save.relais.bestTime, completed, levelsCleared };
}

/** v2.3 Musée: count a visit and reconcile unlocks. */
export function commitMuseumVisit(save: SaveData): SyncResult {
  save.stats.museumVisits += 1;
  return syncUnlocks(save);
}

export function allLevelStars(save: SaveData): number {
  return CAMPAIGN_LEVELS.reduce((sum, l) => sum + (save.levels[l.id]?.stars ?? 0), 0);
}

export function allLevelFragments(save: SaveData): number {
  return CAMPAIGN_LEVELS.reduce((sum, l) => {
    const m = save.levels[l.id]?.fragmentsMask ?? 0;
    return sum + (m & 1 ? 1 : 0) + (m & 2 ? 1 : 0) + (m & 4 ? 1 : 0);
  }, 0);
}

export function campaignSummary(save: SaveData) {
  return makeContext(save);
}

export const STAR_MAX = CAMPAIGN_LEVELS.length * 3;

export function ensureStarsFor(result: RunResult, state: RunState): number {
  return starsFor(state, 'campaign') || result.stars;
}

export { ENDLESS_TIER_ACCENTS };

/** v2.5 Écho: record an Echo-mode attempt and whether it beat the local best ghost. */
export function commitEcho(
  save: SaveData,
  state: RunState,
  result: RunResult,
  ghostTime: number | null,
): CommitOutcome & { beaten: boolean; ghostTime: number | null } {
  addCommonStats(save, state);
  save.stats.echoRuns += 1;
  const beaten = Boolean(result.finished && ghostTime !== null && result.time < ghostTime - 1e-6);
  if (beaten) save.stats.echoWon += 1;
  const sync = syncUnlocks(save);
  return { sync, newRecord: beaten, improved: beaten, starsGained: 0, newShards: 0, beaten, ghostTime };
}

/** v2.5 Défi d'un ami: record a friend-challenge attempt and whether it beat the creator's score. */
export function commitDefi(
  save: SaveData,
  state: RunState,
  result: RunResult,
  creatorScore: number,
  author: string,
): CommitOutcome & { beaten: boolean; creatorScore: number; score: number; author: string } {
  addCommonStats(save, state);
  save.stats.defisPlayed += 1;
  const beaten = Boolean(result.finished && result.score > creatorScore);
  if (beaten) save.stats.defisBeaten += 1;
  const sync = syncUnlocks(save);
  return { sync, newRecord: beaten, improved: beaten, starsGained: 0, newShards: 0, beaten, creatorScore, score: result.score, author };
}

/** v2.5 Partage: count a VLM3 share code copied in the Atelier. */
export function commitShare(save: SaveData): SyncResult {
  save.stats.vlm3Shared += 1;
  return syncUnlocks(save);
}

/**
 * v2.7 Course aux échos: record a finished run in the local top 20 (fastest
 * first), keep the ghost of the best run and count whether it beat the
 * previous best ghost.
 */
export function commitCourse(
  save: SaveData,
  state: RunState,
  result: RunResult,
): CommitOutcome & { rank: number; bestTime: number | null; completed: boolean; beaten: boolean; previousTime: number | null; time: number } {
  addCommonStats(save, state);
  const previousTime = save.course?.bestGhost?.time ?? save.course?.bestTime ?? null;
  let rank = 0;
  let beaten = false;
  if (!save.course) save.course = { runs: [], bestTime: null, bestGhost: null, completed: false };
  if (result.finished) {
    const time = Math.round(result.time * 100) / 100;
    const run: CourseRun = { time, deaths: result.deaths, accuracy: result.accuracy, date: Date.now() };
    save.course.runs = sortCourseRuns([...save.course.runs, run]);
    const idx = save.course.runs.indexOf(run);
    rank = idx >= 0 ? idx + 1 : save.course.runs.length + 1;
    save.course.completed = true;
    save.course.bestTime = save.course.runs[0]?.time ?? time;
    beaten = previousTime !== null && time < previousTime - 1e-6;
    if (save.course.bestGhost === null || time < save.course.bestGhost.time - 1e-6) {
      const g = buildGhost(state, time);
      if (g.n > 0) save.course.bestGhost = g;
    }
    save.stats.echoCourseRuns += 1;
    if (beaten) save.stats.echoCourseBeaten += 1;
    save.stats.echoCourseBestTime = save.stats.echoCourseBestTime > 0 ? Math.min(save.stats.echoCourseBestTime, time) : time;
  }
  const sync = syncUnlocks(save);
  return { sync, newRecord: beaten, improved: result.finished, starsGained: 0, newShards: 0, rank, bestTime: save.course.bestTime, completed: result.finished, beaten, previousTime, time: Math.round(result.time * 100) / 100 };
}

/** v2.6 Sprint des aiguilles: record a run in the local top 20 (rounds first, then time). */
export function commitSprint(
  save: SaveData,
  seed: number,
  state: RunState,
  result: RunResult,
  roundsCleared: number,
  levelsCleared: number,
  totalTime: number,
): CommitOutcome & { rank: number; bestRounds: number; bestTime: number | null; completed: boolean; rounds: number; cleared: number } {
  addCommonStats(save, state);
  const rounds = Math.max(0, Math.floor(roundsCleared));
  const cleared = Math.max(0, Math.floor(levelsCleared));
  let rank = 0;
  let newRecord = false;
  if (rounds >= 1) {
    let time = Math.round(totalTime * 100) / 100;
    if (!(time > 0)) time = Math.round(result.time * 100) / 100;
    const run: SprintRun = { rounds, cleared, time, date: Date.now(), seed: seed >>> 0 };
    const prevBest = save.sprint.bestRounds;
    save.sprint.runs = sortSprintRuns([...save.sprint.runs, run]);
    save.sprint.completed = true;
    save.sprint.bestRounds = Math.max(save.sprint.bestRounds, rounds, ...save.sprint.runs.map((r) => r.rounds));
    save.sprint.bestTime = save.sprint.runs[0]?.time ?? null;
    save.stats.sprintRuns += 1;
    save.stats.sprintBestRounds = Math.max(save.stats.sprintBestRounds, rounds);
    const idx = save.sprint.runs.indexOf(run);
    rank = idx >= 0 ? idx + 1 : save.sprint.runs.length + 1;
    newRecord = rounds > prevBest;
  }
  const sync = syncUnlocks(save);
  return { sync, newRecord, improved: rounds >= 1, starsGained: 0, newShards: 0, rank, bestRounds: save.sprint.bestRounds, bestTime: save.sprint.bestTime, completed: rounds >= 1, rounds, cleared };
}
