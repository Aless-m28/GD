import { describe, expect, it } from 'vitest';
import { applyCollectionText } from '../src/game/collectionText';
import { TRACKS } from '../src/audio/tracks';
import { simulateBot } from '../src/game/bot';
import { CAMPAIGN_LEVELS, getLevel } from '../src/game/levels';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  COSMETICS,
  COSMETIC_MAP,
  CATEGORY_LABEL,
  CosmeticCategory,
  achievementProgress,
  chronoWorlds,
  cosmeticsByCategory,
  dailyStreakFrom,
  makeContext,
  syncUnlocks,
} from '../src/game/progression';
import { BOSSES, getBoss } from '../src/game/bosses';
import { STORY } from '../src/game/story';
import { mirrorLevel } from '../src/game/mirror';
import {
  KVStorage,
  SAVE_KEY,
  SaveData,
  SaveManager,
  allLevelFragments,
  allLevelStars,
  commitCampaign,
  commitChallenge,
  commitDaily,
  commitEndless,
  commitTimeAttack,
  defaultSave,
  displayDistance,
  displayScore,
  displayTime,
  emptyLevelRecord,
  isChallengeUnlocked,
  isLevelUnlocked,
  nextLevelIndex,
  normalizeSave,
  timeAttackMedal,
} from '../src/game/save';
import { CHALLENGES, buildDaily, buildEndless, challengeLevel, dailyModifier } from '../src/game/modes';
import { createRun } from '../src/game/sim';
import { GROUND_Y, PLAYER_H, RunResult, RunState } from '../src/game/types';

class FakeStorage implements KVStorage {
  map = new Map<string, string>();
  failWrites = false;
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('quota');
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function freshManager(): { mgr: SaveManager; storage: FakeStorage; save: SaveData } {
  const storage = new FakeStorage();
  const mgr = new SaveManager(storage);
  const save = mgr.load();
  return { mgr, storage, save };
}

function campaignClear(save: SaveData, levelId: string, opts: { clean?: boolean; shards?: boolean } = {}): { result: RunResult; state: RunState } {
  const level = getLevel(levelId)!;
  const r = simulateBot(level);
  // Les courses du bot sont propres et complètes ; on permet de simuler des cas dégradés.
  const state = r.state;
  const result = { ...r.result };
  if (opts.clean === false) {
    state.deaths = 2;
    state.finishedWithoutDeath = false;
    result.deaths = 2;
    result.perfect = false;
  }
  if (opts.shards === false) {
    state.shards = [true, false, false];
    state.shardCount = 1;
  }
  const shardsMask: [boolean, boolean, boolean] = [Boolean(state.shards[0]), Boolean(state.shards[1]), Boolean(state.shards[2])];
  result.shards = shardsMask;
  result.shardCount = state.shardCount;
  result.finished = true;
  result.time = r.time;
  result.rank = state.deaths === 0 && state.shardCount === 3 ? 'S' : 'B';
  result.stars = (function () {
    let s = 1;
    if (state.shardCount === 3) s++;
    if (state.deaths === 0) s++;
    return s;
  })();
  return { result, state };
}

applyCollectionText();

describe('sauvegarde locale, export et import', () => {
  it('démarre avec une sauvegarde par défaut saine', () => {
    const s = defaultSave();
    expect(s.version).toBe(1);
    expect(Object.keys(s.levels)).toHaveLength(0);
    expect(s.cosmeticsUnlocked).toEqual(['lumen', 'comete', 'poussiere', 'aube', 'eclosion']);
    expect(s.selected.skin).toBe('lumen');
    expect(s.settings.music).toBeGreaterThan(0.2);
    expect(s.settings.sfx).toBeGreaterThan(0.2);
    expect(s.stats.jumps).toBe(0);
    // Aucun succès offert gratuitement au départ.
    const ctx = makeContext(s);
    for (const a of ACHIEVEMENTS) expect(achievementProgress(a, ctx).done, a.id).toBe(false);
  });

  it('enregistre et recharge via LocalStorage (stockage simulé)', () => {
    const { mgr, storage, save } = freshManager();
    save.settings.music = 0.33;
    save.settings.sfx = 0.44;
    save.levels.l01 = emptyLevelRecord();
    mgr.save(save);
    expect(storage.getItem(SAVE_KEY)).toBeTruthy();
    const loaded = new SaveManager(storage).load();
    expect(loaded.settings.music).toBe(0.33);
    expect(loaded.settings.sfx).toBe(0.44);
    expect(loaded.levels.l01).toBeTruthy();
  });

  it('exporte une enveloppe JSON lisible puis l’importe à l’identique', () => {
    const { mgr, save } = freshManager();
    save.selected.skin = 'lumen';
    save.levels.l01 = { ...emptyLevelRecord(), completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 4321, bestTime: 44.12, bestAccuracy: 92, maxCombo: 20, completions: 1, perfect: true };
    save.achievements.first_steps = 123456;
    const text = mgr.exportString(save);
    const parsed = JSON.parse(text);
    expect(parsed.app).toBe('velum');
    expect(parsed.version).toBe(1);
    expect(typeof parsed.exportedAt).toBe('string');

    const other = freshManager();
    const imported = other.mgr.importString(text);
    expect(imported.levels.l01.completed).toBe(true);
    expect(imported.levels.l01.stars).toBe(3);
    expect(imported.levels.l01.fragmentsMask).toBe(7);
    expect(imported.levels.l01.bestScore).toBe(4321);
    expect(imported.achievements.first_steps).toBe(123456);
    // L'import est persisté immédiatement.
    const reloaded = new SaveManager(other.storage).load();
    expect(reloaded.levels.l01.completed).toBe(true);
  });

  it('refuse les fichiers invalides sans écraser la sauvegarde', () => {
    const { mgr, save } = freshManager();
    save.stats.jumps = 12;
    mgr.save(save);
    expect(() => mgr.importString('pas du json')).toThrow(/JSON/);
    expect(() => mgr.importString('[]')).toThrow();
    expect(() => mgr.importString(JSON.stringify({ app: 'autre', version: 1, data: {} }))).toThrow(/VELUM/);
    expect(() => mgr.importString(JSON.stringify({ app: 'velum', version: 99, data: {} }))).toThrow(/Version/);
    expect(() => mgr.importString(JSON.stringify({ app: 'velum', version: 1, data: { foo: 1 } }))).toThrow(/incomplète/);
    expect(mgr.load().stats.jumps).toBe(12);
  });

  it('normalise les données douteuses (bornes, identifiants inconnus, valeurs négatives)', () => {
    const raw = {
      levels: {
        l01: { completed: true, bestPercent: 999, stars: 42, fragmentsMask: 99, bestScore: -50, bestTime: -3, bestAccuracy: 180, completions: 1.9, perfect: true },
        l99: { completed: true },
      },
      stats: { playSeconds: -10, jumps: 5.7, dashes: 'x' },
      settings: { music: 4, sfx: -1, shake: 'yes', hints: false, touch: 'bogus', quality: 'low' },
      achievements: { first_steps: 1000, hack: 5 },
      daily: { 'not-a-date': { completed: true }, '2026-12-19': { completed: true, bestTime: 42.5, score: 2000 } },
      challenges: { ch01: { completed: true, bestTime: 40 }, nope: { completed: true } },
      timeAttack: { l01: { bestTime: 44, medal: 'or' }, l02: { bestTime: 50, medal: 'platine' } },
    };
    const s = normalizeSave(raw);
    expect(s.levels.l01.bestPercent).toBe(100);
    expect(s.levels.l01.stars).toBe(3);
    expect(s.levels.l01.fragmentsMask).toBe(7);
    expect(s.levels.l01.bestScore).toBe(0);
    expect(s.levels.l01.bestTime).toBe(0.01);
    expect(s.levels.l01.bestAccuracy).toBe(100);
    expect(s.levels.l01.completions).toBe(1);
    expect(s.levels.l99).toBeUndefined();
    expect(s.stats.playSeconds).toBe(0);
    expect(s.stats.jumps).toBe(5);
    expect(s.stats.dashes).toBe(0);
    expect(s.settings.music).toBe(1);
    expect(s.settings.sfx).toBe(0);
    expect(s.settings.shake).toBe(true);
    expect(s.settings.hints).toBe(false);
    expect(s.settings.touch).toBe('auto');
    expect(s.settings.quality).toBe('low');
    expect(s.achievements.hack).toBeUndefined();
    expect(s.daily['not-a-date']).toBeUndefined();
    expect(s.daily['2026-12-19'].completed).toBe(true);
    expect(s.challenges.nope).toBeUndefined();
    expect(s.timeAttack.l02.medal).toBe('bronze');
    expect(normalizeSave(null)).toBeTruthy();
    expect(normalizeSave('nope').levels).toEqual({});
  });

  it('réinitialise la sauvegarde', () => {
    const { mgr, save } = freshManager();
    save.stats.jumps = 99;
    mgr.save(save);
    const reset = mgr.reset();
    expect(reset.stats.jumps).toBe(0);
    expect(mgr.load().stats.jumps).toBe(0);
  });

  it('bascule en mémoire si le stockage est indisponible', () => {
    const storage = new FakeStorage();
    storage.failWrites = true;
    const mgr = new SaveManager(storage);
    mgr.save(defaultSave());
    expect(mgr.isMemoryOnly).toBe(true);
  });
});

describe('progression de campagne', () => {
  it('débloque les niveaux dans l’ordre et suit le prochain seuil', () => {
    const { save } = freshManager();
    expect(isLevelUnlocked(save, 0)).toBe(true);
    expect(isLevelUnlocked(save, 1)).toBe(false);
    expect(nextLevelIndex(save)).toBe(0);

    const { result, state } = campaignClear(save, 'l01');
    const out = commitCampaign(save, getLevel('l01')!, state, result);
    expect(out.starsGained).toBe(3);
    expect(out.newShards).toBe(3);
    expect(save.levels.l01.completed).toBe(true);
    expect(save.levels.l01.stars).toBe(3);
    expect(save.levels.l01.fragmentsMask).toBe(7);
    expect(save.levels.l01.perfect).toBe(true);
    expect(isLevelUnlocked(save, 1)).toBe(true);
    expect(isLevelUnlocked(save, 2)).toBe(false);
    expect(nextLevelIndex(save)).toBe(1);
    expect(allLevelStars(save)).toBe(3);
    expect(allLevelFragments(save)).toBe(3);
    expect(out.sync.newAchievements).toContain('first_steps');
    expect(out.sync.newAchievements).toContain('clean_one');

    // Rejouer ne rajoute pas d'étoiles mais compte une réussite.
    const again = commitCampaign(save, getLevel('l01')!, state, result);
    expect(again.starsGained).toBe(0);
    expect(again.newShards).toBe(0);
    expect(save.levels.l01.completions).toBe(2);
  });

  it('mémorise le meilleur pourcentage même sans terminer', () => {
    const { save } = freshManager();
    const level = getLevel('l01')!;
    const state = createRun(level, { mode: 'campaign' });
    state.bestProgress = 63.4;
    const res: RunResult = { ...createRun(level, { mode: 'campaign' }) && { levelId: 'l01', mode: 'campaign', finished: false, time: 12, realTime: 12, accuracy: 50, score: 0, shards: [false, false, false], shardCount: 0, deaths: 1, maxCombo: 3, stars: 0, perfect: false, rank: '—', jumps: 4, distance: 1200, tier: 0 } };
    const out = commitCampaign(save, level, state, res);
    expect(out.starsGained).toBe(0);
    expect(save.levels.l01.completed).toBe(false);
    expect(save.levels.l01.bestPercent).toBeCloseTo(63.4, 1);
    expect(save.levels.l01.stars).toBe(0);
    expect(isLevelUnlocked(save, 1)).toBe(false);
  });

  it('une course avec chute ou fragments incomplets rapporte moins d’étoiles', () => {
    const { save } = freshManager();
    const { result, state } = campaignClear(save, 'l01', { clean: false, shards: false });
    const out = commitCampaign(save, getLevel('l01')!, state, result);
    expect(out.starsGained).toBe(1);
    expect(save.levels.l01.stars).toBe(1);
    expect(save.levels.l01.fragmentsMask).toBe(1);
    expect(save.levels.l01.perfect).toBe(false);
    expect(out.sync.newAchievements).not.toContain('clean_one');
  });

  it('termine les 4 niveaux des Aubes et débloque les cosmétiques du monde', () => {
    const { save } = freshManager();
    const world0 = CAMPAIGN_LEVELS.filter((l) => l.world === 0);
    for (const level of world0) {
      const { result, state } = campaignClear(save, level.id);
      commitCampaign(save, level, state, result);
    }
        save.stats.crystalCrossed = 12;
    save.stats.crystalBeats = 30;
    save.stats.libreTries = 1;
    save.stats.libreCompletions = 1;
    save.stats.vlm9Shared = 1;
    save.stats.vlm9Imported = 1;
const ctx = makeContext(save);
    expect(ctx.worldCompleted[0]).toBe(true);
    expect(ctx.worldCounts[0]).toBe(4);
    expect(ctx.completed).toBe(4);
    expect(ctx.stars).toBe(12);
    expect(ctx.fragments).toBe(12);
    expect(save.achievements.world_dawn).toBeDefined();
    expect(save.cosmeticsUnlocked).toContain('aurore');
  });
});

describe('modes : records et statistiques', () => {
  it('Contre-la-montre : médailles, record personnel et meilleur temps', () => {
    expect(timeAttackMedal(46.0, 46.2)).toBe('or');
    expect(timeAttackMedal(46.2, 46.2)).toBe('or');
    expect(timeAttackMedal(52.0, 46.2)).toBe('argent');
    expect(timeAttackMedal(60.0, 46.2)).toBe('bronze');

    const { save } = freshManager();
    const level = getLevel('l01')!;
    const r = simulateBot(level, { mode: 'timeattack' });
    const first = commitTimeAttack(save, level, r.state, r.result);
    expect(first.medal).toBe('or');
    expect(first.beatRecord).toBe(true);
    expect(save.timeAttack.l01.bestTime).toBeCloseTo(r.time, 1);
    expect(save.stats.timeAttackRuns).toBe(1);

    // Une course plus lente ne remplace pas le record.
    const slowState = r.state;
    const slowResult = { ...r.result, time: r.time + 8 };
    const second = commitTimeAttack(save, level, slowState, slowResult);
    expect(second.beatRecord).toBe(false);
    expect(save.timeAttack.l01.bestTime).toBeCloseTo(r.time, 1);
    expect(save.stats.timeAttackRuns).toBe(2);
  });

  it('Défis : marque le contrat réussi et le meilleur temps', () => {
    const { save } = freshManager();
    const def = CHALLENGES[0];
    const level = challengeLevel(def);
    // Le défi n'est pas encore débloqué tant que son niveau n'est pas terminé.
    expect(isChallengeUnlocked(save, def)).toBe(false);
    const cleared = campaignClear(save, level.id);
    commitCampaign(save, level, cleared.state, cleared.result);
    expect(isChallengeUnlocked(save, def)).toBe(true);

    const r = simulateBot(level, { mode: 'challenge', modifiers: def.modifiers, timeLimit: def.timeLimit });
    const out = commitChallenge(save, def, r.state, r.result);
    expect(out.completed).toBe(true);
    expect(save.challenges[def.id].completed).toBe(true);
    expect(save.challenges[def.id].bestTime).toBeCloseTo(r.time, 1);
    expect(save.stats.challengeRuns).toBe(1);
  });

  it('Rituel du jour : enregistre le jour, le score et la série', () => {
    const { save } = freshManager();
    const date = '2026-12-19';
    const level = buildDaily(date);
    const mod = dailyModifier(date);
    const r = simulateBot(level, { mode: 'daily', modifiers: [mod] });
    const out = commitDaily(save, date, r.state, r.result);
    expect(out.completed).toBe(true);
    expect(save.daily[date].completed).toBe(true);
    expect(save.daily[date].bestTime).toBeCloseTo(r.time, 1);
    expect(save.daily[date].score).toBeGreaterThan(0);
    expect(save.stats.dailyRuns).toBe(1);
    expect(dailyStreakFrom(save, '2026-12-19')).toBe(1);
    expect(save.achievements.daily_one).toBeDefined();
  });

  it('la série de jours consécutifs se calcule correctement', () => {
    const { save } = freshManager();
    save.daily['2026-12-18'] = { completed: true, bestTime: 40, score: 1000 };
    save.daily['2026-12-19'] = { completed: true, bestTime: 41, score: 1200 };
    save.daily['2026-12-17'] = { completed: true, bestTime: 42, score: 900 };
    save.daily['2026-12-15'] = { completed: true, bestTime: 42, score: 800 };
    expect(dailyStreakFrom(save, '2026-12-19')).toBe(3);
    expect(dailyStreakFrom(save, '2026-12-20')).toBe(3);
    expect(dailyStreakFrom(save, '2026-12-21')).toBe(0);
  });

  it('Endless : distance, score, palier et records', () => {
    const { save } = freshManager();
    const level = buildEndless(77, 140);
    const r = simulateBot(level, { mode: 'endless' });
    const out = commitEndless(save, r.state, r.result);
    expect(out.distance).toBeGreaterThan(500);
    expect(out.score).toBeGreaterThan(500);
    expect(out.tier).toBeGreaterThanOrEqual(0);
    expect(save.endless.bestDistance).toBe(out.distance);
    expect(save.endless.bestScore).toBe(out.score);
    expect(save.stats.endlessRuns).toBe(1);
    expect(save.achievements.endless_1000).toBeDefined();

    // Une course plus courte ne remplace pas les records.
    const shortLevel = buildEndless(77, 60);
    const st = createRun(shortLevel, { mode: 'endless', lives: 0 });
    st.dead = true;
    st.player.x = shortLevel.startX + 500;
    const shortRes: RunResult = { levelId: shortLevel.id, mode: 'endless', finished: false, time: 5, realTime: 5, accuracy: 50, score: 0, shards: [false, false, false], shardCount: 0, deaths: 1, maxCombo: 1, stars: 0, perfect: false, rank: '—', jumps: 1, distance: 50, tier: 0 };
    const second = commitEndless(save, st, shortRes);
    expect(second.newRecord).toBe(false);
    expect(save.endless.bestDistance).toBe(out.distance);
    expect(save.stats.endlessRuns).toBe(2);
  });
});

describe('succès et cosmétiques', () => {
  it('compte 58 succès uniques et 46 cosmétiques répartis en 5 catégories', () => {
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(99);
    expect(COSMETICS).toHaveLength(94);
    expect(new Set(COSMETICS.map((c) => c.id)).size).toBe(94);
    const cats: CosmeticCategory[] = ['skin', 'trail', 'particles', 'palette', 'victory'];
    for (const c of cats) expect(cosmeticsByCategory(c).length).toBeGreaterThanOrEqual(4);
    expect(cosmeticsByCategory('skin')).toHaveLength(27);
    expect(cosmeticsByCategory('trail')).toHaveLength(22);
    expect(cosmeticsByCategory('particles')).toHaveLength(19);
    expect(cosmeticsByCategory('palette')).toHaveLength(14);
    expect(cosmeticsByCategory('victory')).toHaveLength(12);
    for (const c of COSMETICS) {
      expect(CATEGORY_LABEL[c.category]).toBeTruthy();
      expect(c.requirement.length).toBeGreaterThan(3);
      expect(c.description.length).toBeGreaterThan(8);
      expect(c.preview.length).toBeGreaterThanOrEqual(2);
    }
    for (const a of ACHIEVEMENTS) {
      expect(a.target).toBeGreaterThan(0);
      expect(ACHIEVEMENT_MAP[a.id]).toBe(a);
    }
  });

  it('chaque cosmétique a une condition réellement atteignable', () => {
    // Sur une sauvegarde vierge, seuls les 5 cosmétiques de départ sont acquis.
    const base = defaultSave();
    for (const c of COSMETICS) {
      const def = COSMETIC_MAP[c.id];
      expect(def).toBeTruthy();
      const shouldBeBase = base.cosmeticsUnlocked.includes(c.id);
      expect(def.unlocked(makeContext(base)), c.id).toBe(shouldBeBase);
    }
    // Après avoir tout complété, tout est débloqué.
    const full = defaultSave();
    for (const level of CAMPAIGN_LEVELS) full.levels[level.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, perfect: true, bestPercent: 100, bestAccuracy: 95, maxCombo: 20 };
    for (const c of CHALLENGES) full.challenges[c.id] = { completed: true, bestTime: 40 };
    for (const level of CAMPAIGN_LEVELS) full.timeAttack[level.id] = { bestTime: 40, medal: 'or' };
    full.endless.bestDistance = 5000;
    full.stats.playSeconds = 2000;
    full.stats.maxCombo = 30;
    full.stats.deaths = 60;
    for (const day of ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']) {
      full.daily[day] = { completed: true, bestTime: 40, score: 1000 };
    }
    // v1.1 : Miroir, Gardiens, Ratures/Échos et Récit.
    for (const level of CAMPAIGN_LEVELS) full.mirror[level.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, perfect: true, bestPercent: 100, bestAccuracy: 95, maxCombo: 20 };
    for (const b of BOSSES) full.bosses[b.id] = { defeated: true, bestTime: 60, completions: 1, deaths: 2, bestAccuracy: 95 };
    full.storyRead = STORY.map((f) => f.id);
    full.stats.rewrites = 20;
    full.stats.echos = 20;
    full.stats.mirrorRuns = 27;
    full.stats.bossRuns = 4;
    full.stats.ghostsBeaten = 3;
    full.stats.rebounds = 10;
    full.stats.marathonRuns = 5;
    full.stats.marathonClean = 1;
    full.stats.editorCompletions = 1;
    full.stats.localGravity = 10;
    full.stats.relaisRuns = 3;
    full.stats.duoRuns = 1;
    full.stats.duoRescues = 5;
    full.stats.epreuveBestTier = 2;
    full.stats.epreuveBestWave = 8;
    full.stats.epreuveBestScore = 7000;
    full.stats.museumVisits = 1;
    full.stats.glassBroken = 10;
    full.stats.echoWon = 1;
    full.stats.defisPlayed = 3;
    full.stats.defisBeaten = 1;
    full.stats.vlm3Shared = 1;
    full.stats.needlesPassed = 10;
    full.stats.sprintRuns = 3;
    full.stats.sprintBestRounds = 2;
    full.stats.echoClones = 20;
    full.stats.echoLocksPassed = 12;
    full.stats.echoCourseRuns = 3;
    full.stats.echoCourseBeaten = 1;
    full.stats.echoCourseBestTime = 50;
    full.stats.tidalBeats = 40;
    full.stats.tidalGlides = 30;
    full.stats.crystalCrossed = 12;
    full.stats.crystalBeats = 30;
    full.stats.libreCompletions = 1;
    full.stats.vlm9Shared = 1;
    full.stats.vlm9Imported = 1;
    const ctx = makeContext(full);
    for (const c of COSMETICS) expect(c.unlocked(ctx), c.id).toBe(true);
    const sync = syncUnlocks(full);
    expect(sync.newCosmetics.length).toBeGreaterThan(0);
    for (const a of ACHIEVEMENTS) expect(full.achievements[a.id], a.id).toBeDefined();
  });

  it('syncUnlocks ne redonne pas deux fois les mêmes déblocages', () => {
    const save = defaultSave();
    const first = syncUnlocks(save);
    expect(first.newAchievements).toHaveLength(0);
    expect(first.newCosmetics).toHaveLength(0);
    save.levels.l01 = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, perfect: true, bestPercent: 100 };
    const second = syncUnlocks(save);
    expect(second.newAchievements).toContain('first_steps');
    const third = syncUnlocks(save);
    expect(third.newAchievements).toHaveLength(0);
    expect(third.newCosmetics).toHaveLength(0);
  });

  it('remet une sélection invalide sur un cosmétique acquis', () => {
    const save = defaultSave();
    save.selected.skin = 'zenith';
    save.selected.trail = 'inconnu';
    syncUnlocks(save);
    expect(save.selected.skin).toBe('lumen');
    expect(save.selected.trail).toBe('comete');
  });

  it('formate les valeurs pour l’interface française', () => {
    expect(displayTime(0)).toBe('00:00.00');
    expect(displayTime(61.5)).toBe('01:01.50');
    expect(displayTime(null)).toBe('—');
    expect(displayScore(12345)).toMatch(/12\s?345/);
    expect(displayDistance(1500)).toMatch(/1\s?500 m/);
    expect(TRACKS.vestibule).toBeTruthy();
    expect(GROUND_Y - PLAYER_H).toBe(518);
  });
});
