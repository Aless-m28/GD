import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/audio/tracks';
import { simulateBot } from '../src/game/bot';
import { BOSSES, getBoss } from '../src/game/bosses';
import { LevelBuilder } from '../src/game/builder';
import { decodeDefiCode, decodeEditorCode, encodeDefiCode, encodeEditorCode, EXAMPLE_LEVELS } from '../src/game/editor';
import { CAMPAIGN_LEVELS, getLevel } from '../src/game/levels';
import { PALETTE_COLORS, SKIN_COLORS, TRAIL_COLORS } from '../src/game/look';
import { CHALLENGES } from '../src/game/modes';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  COSMETIC_MAP,
  COSMETICS,
  WORLD_SIZE,
  cosmeticsByCategory,
  makeContext,
  syncUnlocks,
} from '../src/game/progression';
import { RENDER_BUDGET } from '../src/game/renderer3d';
import {
  commitBoss,
  commitSprint,
  defaultSave,
  emptyLevelRecord,
  isBossUnlocked,
  normalizeSave,
} from '../src/game/save';
import { computeResult, createRun, isNeedleOpen, stepRun } from '../src/game/sim';
import { EMPTY_INPUT, GROUND_Y, TICK } from '../src/game/types';
import {
  SPRINT_LEVEL_COUNT,
  SPRINT_POOL,
  SPRINT_TOP,
  nextSprintSeed,
  pickSprintLevelIds,
  sortSprintRuns,
  sprintChronoMult,
  sprintTimeLimit,
} from '../src/game/sprint';
import { STORY } from '../src/game/story';
import {
  CONCEPT_BOOK,
  GUARDIAN_CONCEPTS,
  MUSEUM_FRAGMENTS,
  MUSEUM_TRACKS,
  WORLD_CONCEPTS,
  guardianArtSvg,
  worldArtSvg,
} from '../src/game/museum';
import { LEVEL_LOOKS, WORLDS, themeForLevel, themeForWorld } from '../src/game/worlds';

const XII = ['l46', 'l47', 'l48', 'l49'];

describe('v2.6 — Monde XII : Les Aiguilles', () => {
  it('ajoute 4 niveaux (46 à 49), un douzième monde, 4 pistes et 5 pistes au total', () => {
    const world = CAMPAIGN_LEVELS.filter((l) => l.world === 11);
    expect(world.map((l) => l.id)).toEqual(XII);
    expect(world.map((l) => l.index)).toEqual([45, 46, 47, 48]);
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    expect(WORLDS).toHaveLength(15);
    expect(WORLDS[11].roman).toBe('XII');
    expect(WORLDS[11].name).toBe('Les Aiguilles');
    expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    expect(Object.keys(TRACKS)).toHaveLength(73);
    expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(61);
    expect(world.map((l) => l.trackId)).toEqual(['minuterie', 'ressort', 'cadran', 'tourbillon']);
    for (const l of world) {
      expect(TRACKS[l.trackId]).toBeTruthy();
      expect(TRACKS[l.trackId].bpm).toBe(l.bpm);
      expect(l.noMirror).toBe(true);
      expect(l.mechanics).toContain('needle');
      expect(l.shards).toHaveLength(3);
      expect((l.needles ?? []).length).toBeGreaterThanOrEqual(8);
    }
    expect(TRACKS.carillonneur.bpm).toBe(168);
  });

  it('donne à chaque niveau des Aiguilles son identité visuelle : art, palette et lumière propres', () => {
    const levels = XII.map((id) => getLevel(id)!);
    const themes = levels.map((l) => themeForLevel(l));
    expect(new Set(themes.map((t) => t.art)).size).toBe(4);
    expect(new Set(themes.map((t) => t.sky[0])).size).toBe(4);
    expect(new Set(themes.map((t) => t.accent + t.accent2)).size).toBe(4);
    expect(new Set(themes.map((t) => t.light)).size).toBe(4);
    for (const l of levels) expect(LEVEL_LOOKS[l.id]).toBeTruthy();
    expect(themeForWorld(11).name).toBe('Les Aiguilles');
  });

  it('le bot termine les 4 niveaux avec 3 fragments, zéro chute et toutes les aiguilles franchies', () => {
    for (const id of XII) {
      const level = getLevel(id)!;
      const r = simulateBot(level);
      const ctx = `${id}: finished=${r.finished} deaths=${r.deaths} shards=${r.result.shardCount} time=${r.time.toFixed(2)} par=${level.parTime} cause=${r.deathCause}`;
      expect(r.finished, ctx).toBe(true);
      expect(r.deaths, ctx).toBe(0);
      expect(r.result.shards, ctx).toEqual([true, true, true]);
      expect(r.result.stars, ctx).toBe(3);
      expect(r.time, ctx).toBeLessThanOrEqual(level.parTime);
      expect(r.cueIndex, ctx).toBe(r.cueCount);
      expect(r.state.needlePassed, ctx).toBe(level.needles!.length);
      expect(r.state.needlePassFlags.every(Boolean), ctx).toBe(true);
    }
  });
});

describe('v2.6 — Aiguilles tournantes : la mécanique', () => {
  function needleLevel(atBeat: number, period = 2, lengthBeats = 10) {
    const b = new LevelBuilder({
      id: 'test-needle',
      index: 0,
      world: 11,
      name: 'Aiguille test',
      subtitle: 'test',
      difficulty: 'Normal',
      bpm: 120,
      lengthBeats,
      trackId: 'minuterie',
      mechanics: ['jump', 'double', 'dash', 'needle'],
      noMirror: true,
    });
    b.needle(atBeat, { period });
    return b.build();
  }

  it('isNeedleOpen ouvre sur le temps et ferme entre deux temps', () => {
    const n = { x: 0, y: 0, w: 24, h: 300, beat: 4, periodBeats: 2, openBeats: 0.5 };
    expect(isNeedleOpen(n, 4)).toBe(true);
    expect(isNeedleOpen(n, 4.25)).toBe(true);
    expect(isNeedleOpen(n, 4.5)).toBe(true);
    expect(isNeedleOpen(n, 4.75)).toBe(false);
    expect(isNeedleOpen(n, 5)).toBe(false);
    expect(isNeedleOpen(n, 5.4)).toBe(false);
    expect(isNeedleOpen(n, 6)).toBe(true);
    // Période plus lente : ouverte tous les 3 temps, fermée entre.
    const slow = { ...n, periodBeats: 3 };
    expect(isNeedleOpen(slow, 7)).toBe(true);
    expect(isNeedleOpen(slow, 8.5)).toBe(false);
    expect(isNeedleOpen(slow, 10)).toBe(true);
  });

  it('sur le temps, l’aiguille est ouverte et le passage libre', () => {
    const level = needleLevel(4);
    const r = simulateBot(level);
    expect(r.finished).toBe(true);
    expect(r.deaths).toBe(0);
    expect(r.state.needlePassed).toBe(1);
    expect(r.state.needlePassFlags).toEqual([true]);
  });

  it('entre deux temps, l’aiguille fermée bloque sans tuer puis s’ouvre sur le temps suivant', () => {
    // Aiguille ouverte au temps 4 (puis 6…) : fermée entre 4,5 et 5,5.
    const level = needleLevel(4);
    const n = level.needles![0];
    const state = createRun(level, { mode: 'campaign' });
    const frame = { ...EMPTY_INPUT, right: true };
    // Lumen est placé juste devant l'aiguille au temps 5 (fermée).
    state.time = 2.5;
    state.realTime = 2.5;
    state.beat = 5;
    state.player.x = n.x - state.player.w - 1;
    state.player.y = GROUND_Y - state.player.h;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.grounded = true;
    for (let i = 0; i < 20; i++) stepRun(state, frame, TICK);
    // Bloqué net devant l'aiguille, sans mourir ni compter de passage.
    expect(state.player.x).toBeLessThanOrEqual(n.x - state.player.w + 0.5);
    expect(state.player.x).toBeGreaterThanOrEqual(n.x - state.player.w - 1.5);
    expect(state.dead).toBe(false);
    expect(state.needlePassed).toBe(0);
    for (let i = 0; i < 400 && state.player.x + state.player.w / 2 <= n.x + n.w / 2; i++) stepRun(state, frame, TICK);
    // Sur le temps suivant (temps 6), l'aiguille s'ouvre : le passage est libre et compté.
    expect(state.player.x + state.player.w / 2).toBeGreaterThan(n.x + n.w / 2);
    expect(state.dead).toBe(false);
    expect(state.needlePassed).toBe(1);
    expect(state.needlePassFlags).toEqual([true]);
  });

  it('le compteur d’aiguilles part à zéro et chaque aiguille n’est comptée qu’une fois', () => {
    const level = needleLevel(4, 2, 14);
    const fresh = createRun(level, { mode: 'campaign' });
    expect(fresh.needlePassed).toBe(0);
    expect(fresh.needlePassFlags).toEqual([false]);
    const r = simulateBot(level);
    expect(r.state.needlePassed).toBe(1);
    expect(r.state.needlePassFlags).toEqual([true]);
    expect(level.needles).toHaveLength(1);
  });
});

describe('v2.6 — Le Carillonneur, huitième Gardien', () => {
  it('déclare un 8e Gardien à 3 phases, avec musique dédiée et récompense', () => {
    expect(BOSSES).toHaveLength(11);
    const boss = getBoss('boss8')!;
    expect(boss.name).toBe('Le Carillonneur');
    expect(boss.order).toBe(7);
    expect(boss.level.world).toBe(11);
    expect(boss.level.boss?.phases).toHaveLength(3);
    expect(boss.level.trackId).toBe('carillonneur');
    expect(TRACKS.carillonneur.title).toBe('Le Carillonneur');
    expect(TRACKS.carillonneur.bpm).toBe(boss.level.bpm);
    const kinds = new Set((boss.level.bossAttacks ?? []).map((a) => a.kind));
    expect(kinds.has('bell')).toBe(true);
    expect(kinds.has('note')).toBe(true);
    expect(kinds.has('strike')).toBe(true);
    expect((boss.level.bossAttacks ?? []).length).toBeGreaterThan(20);
  });

  it('le bot vainc Le Carillonneur sans chute', () => {
    const boss = getBoss('boss8')!;
    const r = simulateBot(boss.level, { mode: 'boss' });
    const ctx = `finished=${r.finished} deaths=${r.deaths} time=${r.time.toFixed(2)} cause=${r.deathCause}`;
    expect(r.finished, ctx).toBe(true);
    expect(r.deaths, ctx).toBe(0);
    expect(r.state.bossDefeated, ctx).toBe(true);
    expect(r.state.bossHp, ctx).toBe(0);
  });

  it('se débloque après les quatre niveaux des Aiguilles et accorde succès et cosmétiques', () => {
    const save = defaultSave();
    expect(isBossUnlocked(save, 'boss8')).toBe(false);
    for (const id of ['l42', 'l43', 'l44', 'l45']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    expect(isBossUnlocked(save, 'boss8')).toBe(false);
    for (const id of XII) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    expect(isBossUnlocked(save, 'boss8')).toBe(true);
    const level = getBoss('boss8')!.level;
    const state = createRun(level, { mode: 'boss' });
    state.finished = true;
    state.bossDefeated = true;
    state.bossHp = 0;
    state.realTime = 50;
    const res = computeResult(state);
    const out = commitBoss(save, 'boss8', state, { ...res, finished: true, time: 50 });
    expect(out.defeated).toBe(true);
    expect(out.sync.newAchievements).toContain('carillonneur');
    expect(out.sync.newCosmetics).toEqual(expect.arrayContaining(['carillonneur', 'clochettes', 'grand_carillon']));
  });
});

describe('v2.6 — Sprint des aiguilles', () => {
  it('tire 3 niveaux distincts des Aiguilles de façon déterministe', () => {
    expect(SPRINT_POOL).toEqual(XII);
    expect(SPRINT_LEVEL_COUNT).toBe(3);
    for (const seed of [1, 42, 999, 123456]) {
      const a = pickSprintLevelIds(seed);
      const b = pickSprintLevelIds(seed);
      expect(a).toEqual(b);
      expect(a).toHaveLength(3);
      expect(new Set(a).size).toBe(3);
      for (const id of a) expect(XII).toContain(id);
    }
    const seen = new Set<string>();
    for (let s = 1; s <= 30; s++) for (const id of pickSprintLevelIds(s)) seen.add(id);
    expect(seen.size).toBe(4);
    expect(nextSprintSeed(1)).not.toBe(1);
  });

  it('accélère le chrono de 15 % à chaque tour réussi', () => {
    expect(sprintChronoMult(0)).toBe(1);
    expect(sprintChronoMult(1)).toBeCloseTo(1.15, 6);
    expect(sprintChronoMult(2)).toBeCloseTo(1.3, 6);
    expect(sprintChronoMult(4)).toBeCloseTo(1.6, 6);
    const level = getLevel('l46')!;
    const base = sprintTimeLimit(level, 0);
    expect(base).toBeCloseTo(((level.lengthBeats * 60) / level.bpm + 3) * 1.8, 1);
    expect(sprintTimeLimit(level, 1)).toBeLessThan(base);
    expect(sprintTimeLimit(level, 1)).toBeCloseTo(base / 1.15, 1);
    expect(sprintTimeLimit(level, 3)).toBeLessThan(sprintTimeLimit(level, 1));
  });

  it('classe les runs par tours puis par temps et garde le top 20', () => {
    const runs = [
      { rounds: 1, cleared: 3, time: 40, date: 1, seed: 1 },
      { rounds: 3, cleared: 9, time: 130, date: 2, seed: 2 },
      { rounds: 2, cleared: 6, time: 95, date: 3, seed: 3 },
      { rounds: 3, cleared: 9, time: 110, date: 4, seed: 4 },
    ];
    const sorted = sortSprintRuns(runs);
    expect(sorted.map((r) => r.seed)).toEqual([4, 2, 3, 1]);
    const many = Array.from({ length: 30 }, (_, i) => ({ rounds: i % 4, cleared: (i % 4) * 3, time: 200 - i, date: i, seed: i + 1 }));
    const top = sortSprintRuns(many);
    expect(top).toHaveLength(SPRINT_TOP);
    expect(top[0].rounds).toBe(3);
  });

  it('enregistre le run, les succès et cosmétiques dédiés dans le top 20 local', () => {
    const save = defaultSave();
    const level = getLevel('l46')!;
    const state = createRun(level, { mode: 'sprint', lives: 1 });
    state.finished = true;
    state.realTime = 100;
    state.needlePassed = 12;
    const res = computeResult(state);
    expect(res.finished).toBe(true);
    // Tour incomplet (0 tour bouclé) : pas de classement.
    const none = commitSprint(save, 7, state, res, 0, 2, 80);
    expect(none.completed).toBe(false);
    expect(save.sprint.runs).toHaveLength(0);
    expect(save.stats.sprintRuns).toBe(0);
    expect(save.stats.needlesPassed).toBe(12);
    // Un tour complet : classé #1, succès « Premier Tour » et Traînée de Sprint.
    const first = commitSprint(save, 7, state, res, 1, 3, 90);
    expect(first.completed).toBe(true);
    expect(first.rank).toBe(1);
    expect(save.sprint.runs).toHaveLength(1);
    expect(save.sprint.bestRounds).toBe(1);
    expect(save.sprint.bestTime).toBe(90);
    expect(save.stats.sprintRuns).toBe(1);
    expect(save.achievements.sprint_un).toBeDefined();
    expect(save.cosmeticsUnlocked).toContain('sprint');
    // Deux tours : succès « Deux Tours ».
    const second = commitSprint(save, 8, state, res, 2, 6, 180);
    expect(second.rank).toBe(1);
    expect(save.sprint.bestRounds).toBe(2);
    expect(save.achievements.sprint_deux).toBeDefined();
    // Trois sprints : succès « Mécanique de Précision ».
    const third = commitSprint(save, 9, state, res, 1, 3, 95);
    expect(third.rank).toBe(3);
    expect(save.stats.sprintRuns).toBe(3);
    expect(save.achievements.sprint_trois).toBeDefined();
    // Le top 20 reste borné.
    for (let i = 0; i < 30; i++) commitSprint(save, 100 + i, state, res, 1, 3, 80 + i);
    expect(save.sprint.runs).toHaveLength(SPRINT_TOP);
    expect(save.sprint.bestRounds).toBe(2);
  });
});

describe('v2.6 — Succès, cosmétiques, Musée et sauvegardes', () => {
  it('ajoute 6 succès (75) et 8 cosmétiques (70), avec des cibles à jour', () => {
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(99);
    expect(COSMETICS).toHaveLength(94);
    expect(new Set(COSMETICS.map((c) => c.id)).size).toBe(94);
    for (const id of ['world_aiguilles', 'aiguille_dix', 'carillonneur', 'sprint_un', 'sprint_deux', 'sprint_trois']) {
      expect(ACHIEVEMENT_MAP[id], id).toBeTruthy();
    }
    for (const id of ['aiguille', 'carillonneur', 'cadran', 'sprint', 'ressorts', 'clochettes', 'aiguilles', 'grand_carillon']) {
      expect(COSMETIC_MAP[id], id).toBeTruthy();
    }
    expect(cosmeticsByCategory('skin')).toHaveLength(27);
    expect(cosmeticsByCategory('trail')).toHaveLength(22);
    expect(cosmeticsByCategory('particles')).toHaveLength(19);
    expect(cosmeticsByCategory('palette')).toHaveLength(14);
    expect(cosmeticsByCategory('victory')).toHaveLength(12);
    expect(ACHIEVEMENT_MAP.all_levels.target).toBe(61);
    expect(ACHIEVEMENT_MAP.shards_all.target).toBe(183);
    expect(ACHIEVEMENT_MAP.stars_all.target).toBe(183);
    expect(SKIN_COLORS.aiguille).toBeTruthy();
    expect(SKIN_COLORS.carillonneur).toBeTruthy();
    expect(TRAIL_COLORS.cadran).toBeTruthy();
    expect(TRAIL_COLORS.sprint).toBeTruthy();
    expect(PALETTE_COLORS.aiguilles).toBeTruthy();
  });

  it('les nouveaux succès et cosmétiques sont tous déblocables par le jeu', () => {
    const base = defaultSave();
    for (const c of COSMETICS) {
      expect(c.unlocked(makeContext(base)), c.id).toBe(base.cosmeticsUnlocked.includes(c.id));
    }
    const save = defaultSave();
    for (const l of CAMPAIGN_LEVELS) save.levels[l.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, bestScore: 3000, bestAccuracy: 95, maxCombo: 20, perfect: true };
    for (const b of BOSSES) save.bosses[b.id] = { defeated: true, bestTime: 50, completions: 1, deaths: 0, bestAccuracy: 95 };
    for (const c of CHALLENGES) save.challenges[c.id] = { completed: true, bestTime: 30 };
    for (const l of CAMPAIGN_LEVELS) save.timeAttack[l.id] = { bestTime: 40, medal: 'or' };
    for (const l of CAMPAIGN_LEVELS) save.mirror[l.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, perfect: true };
    save.endless.bestDistance = 5000;
    for (const day of ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']) save.daily[day] = { completed: true, bestTime: 40, score: 1000 };
    save.storyRead = STORY.map((f) => f.id);
    save.stats.playSeconds = 2000;
    save.stats.maxCombo = 30;
    save.stats.deaths = 60;
    save.stats.rewrites = 20;
    save.stats.echos = 20;
    save.stats.mirrorRuns = 27;
    save.stats.bossRuns = 4;
    save.stats.ghostsBeaten = 3;
    save.stats.rebounds = 10;
    save.stats.marathonRuns = 5;
    save.stats.marathonClean = 1;
    save.stats.editorCompletions = 1;
    save.stats.localGravity = 10;
    save.stats.relaisRuns = 3;
    save.stats.duoRuns = 1;
    save.stats.duoRescues = 5;
    save.stats.epreuveBestTier = 2;
    save.stats.epreuveBestWave = 8;
    save.stats.epreuveBestScore = 7000;
    save.stats.museumVisits = 1;
    save.stats.glassBroken = 20;
    save.stats.echoWon = 1;
    save.stats.defisPlayed = 3;
    save.stats.defisBeaten = 2;
    save.stats.vlm3Shared = 1;
    save.stats.needlesPassed = 12;
    save.stats.sprintRuns = 3;
    save.stats.sprintBestRounds = 2;
    save.stats.echoClones = 20;
    save.stats.echoLocksPassed = 12;
    save.stats.echoCourseRuns = 3;
    save.stats.echoCourseBeaten = 1;
    save.stats.echoCourseBestTime = 50;
    save.stats.tidalBeats = 40;
    save.stats.tidalGlides = 30;
        save.stats.crystalCrossed = 12;
    save.stats.crystalBeats = 30;
    save.stats.libreTries = 1;
    save.stats.libreCompletions = 1;
    save.stats.vlm9Shared = 1;
    save.stats.vlm9Imported = 1;
const ctx = makeContext(save);
    for (const c of COSMETICS) expect(c.unlocked(ctx), c.id).toBe(true);
    const sync = syncUnlocks(save);
    expect(sync.newAchievements).toEqual(expect.arrayContaining(['world_aiguilles', 'aiguille_dix', 'carillonneur', 'sprint_un', 'sprint_deux', 'sprint_trois']));
    expect(sync.newCosmetics).toEqual(expect.arrayContaining(['aiguille', 'carillonneur', 'cadran', 'sprint', 'ressorts', 'clochettes', 'aiguilles', 'grand_carillon']));
  });

  it('met le Musée à jour : 12 mondes, 8 Gardiens, 20 concepts, 58 musiques, 75 succès, 70 cosmétiques', () => {
    expect(WORLD_CONCEPTS).toHaveLength(15);
    expect(GUARDIAN_CONCEPTS).toHaveLength(11);
    expect(CONCEPT_BOOK).toHaveLength(26);
    expect(MUSEUM_TRACKS).toHaveLength(73);
    expect(WORLD_CONCEPTS.find((w) => w.id === 'world-11')?.name).toBe('Les Aiguilles');
    expect(WORLD_CONCEPTS.find((w) => w.id === 'world-11')?.creation.length).toBeGreaterThan(80);
    // Le concept du monde XI, oublié en v2.5, a désormais son texte de création.
    expect(WORLD_CONCEPTS.find((w) => w.id === 'world-10')?.creation).not.toBe(WORLDS[10].blurb);
    const g8 = GUARDIAN_CONCEPTS.find((g) => g.id === 'guardian-boss8')!;
    expect(g8.roman).toBe('VIII');
    expect(g8.name).toBe('Le Carillonneur');
    expect(g8.creation.length).toBeGreaterThan(80);
    expect(MUSEUM_TRACKS.find((t) => t.id === 'minuterie')?.origin).toContain('Aiguilles');
    expect(MUSEUM_TRACKS.find((t) => t.id === 'carillonneur')?.origin).toContain('Carillonneur');
    expect(MUSEUM_TRACKS.filter((t) => /Aiguilles/.test(t.origin))).toHaveLength(4);
    expect(worldArtSvg(11)).toContain('<svg');
    expect(guardianArtSvg(7, '#e8c86a', '#6ad8ff')).toContain('<svg');
    expect(MUSEUM_FRAGMENTS).toHaveLength(23);
  });

  it('reste compatible avec les sauvegardes v2.5 (nouvelles stats à zéro, anciens codes VLM2-/VLM3- lisibles)', () => {
    const old = defaultSave() as unknown as Record<string, unknown>;
    const stats = old.stats as Record<string, unknown>;
    for (const k of ['needlesPassed', 'sprintRuns', 'sprintBestRounds']) delete stats[k];
    delete old.sprint;
    old.levels = { l45: { ...emptyLevelRecord(), completed: true, stars: 3 } };
    old.editorLevels = [EXAMPLE_LEVELS[0]];
    const migrated = normalizeSave(JSON.parse(JSON.stringify(old)));
    expect(migrated.levels.l45.completed).toBe(true);
    expect(migrated.stats.needlesPassed).toBe(0);
    expect(migrated.stats.sprintRuns).toBe(0);
    expect(migrated.stats.sprintBestRounds).toBe(0);
    expect(migrated.sprint.runs).toEqual([]);
    expect(migrated.sprint.bestRounds).toBe(0);
    expect(migrated.sprint.bestTime).toBeNull();
    expect(migrated.editorLevels).toHaveLength(1);
    // Un run de Sprint invalide est écarté, un valide est conservé et trié.
    const withSprint = JSON.parse(JSON.stringify({ ...old, sprint: { runs: [{ rounds: 0, cleared: 0, time: 10, date: 1, seed: 1 }, { rounds: 2, cleared: 6, time: 95, date: 2, seed: 2 }, { rounds: 1, cleared: 3, time: 40, date: 3, seed: 3 }] } }));
    const s2 = normalizeSave(withSprint);
    expect(s2.sprint.runs).toHaveLength(2);
    expect(s2.sprint.runs[0].seed).toBe(2);
    expect(s2.sprint.bestRounds).toBe(2);
    expect(s2.sprint.bestTime).toBe(95);
    expect(s2.sprint.completed).toBe(true);
    // Les codes VLM3- et VLM2- restent lisibles.
    const lv = EXAMPLE_LEVELS[0];
    expect(decodeEditorCode(encodeEditorCode(lv))?.name).toBe(lv.name);
    const defi = encodeDefiCode(lv, 'Alessio', 1800);
    expect(defi.startsWith('VLM3-')).toBe(true);
    expect(decodeDefiCode(defi)?.author).toBe('Alessio');
  });

  it('respecte le budget 3D annoncé', () => {
    expect(RENDER_BUDGET.maxDrawCallsGameplay).toBeLessThanOrEqual(40);
    expect(RENDER_BUDGET.maxTrianglesHigh).toBeLessThanOrEqual(90000);
    expect(RENDER_BUDGET.lights).toBe(3);
  });
});
