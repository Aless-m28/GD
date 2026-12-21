import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/audio/tracks';
import { simulateBot } from '../src/game/bot';
import { BOSSES, getBoss } from '../src/game/bosses';
import { LevelBuilder } from '../src/game/builder';
import { decodeDefiCode, decodeEditorCode, encodeDefiCode, encodeEditorCode, EXAMPLE_LEVELS } from '../src/game/editor';
import { CAMPAIGN_LEVELS, getLevel } from '../src/game/levels';
import { PALETTE_COLORS, SKIN_COLORS, TRAIL_COLORS } from '../src/game/look';
import { MARATHON_COUNT, MARATHON_TOP, pickMarathonLevels, sortMarathonRuns } from '../src/game/marathon';
import { CHALLENGES } from '../src/game/modes';
import { STORY } from '../src/game/story';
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
  commitMarathon,
  defaultSave,
  emptyLevelRecord,
  isBossUnlocked,
  normalizeSave,
} from '../src/game/save';
import { computeResult, createRun, isTidalUnderwater, stepRun, tidalZoneAt, tideWaterY } from '../src/game/sim';
import {
  EMPTY_INPUT,
  GROUND_Y,
  RUN_SPEED,
  TICK,
  TIDAL_DRAG,
  TIDAL_GLIDE,
  TIDAL_SLOW,
  type Level,
} from '../src/game/types';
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

const XIV = ['l54', 'l55', 'l56', 'l57'];

function tidalTestLevel(opts: { periodBeats?: number; lowY?: number; highY?: number; lengthBeats?: number; zoneBeats?: number } = {}): Level {
  const b = new LevelBuilder({
    id: 'test-tidal',
    index: 0,
    world: 13,
    name: 'Marée test',
    subtitle: 'test',
    difficulty: 'Normal',
    bpm: 120,
    lengthBeats: opts.lengthBeats ?? 16,
    trackId: 'maree_ressac',
    mechanics: ['jump', 'double', 'dash', 'tidal'],
    noMirror: true,
  });
  b.tidal(0, opts.zoneBeats ?? opts.lengthBeats ?? 16, {
    periodBeats: opts.periodBeats ?? 8,
    offsetBeats: 0,
    lowY: opts.lowY ?? GROUND_Y + 20,
    highY: opts.highY ?? GROUND_Y - 80,
  });
  return b.build();
}

describe('v2.8 — Monde XIV : Les Marées', () => {
  it('ajoute 4 niveaux (54 à 57), un quatorzième monde, 5 pistes (68) et 57 niveaux', () => {
    const world = CAMPAIGN_LEVELS.filter((l) => l.world === 13);
    expect(world.map((l) => l.id)).toEqual(XIV);
    expect(world.map((l) => l.index)).toEqual([53, 54, 55, 56]);
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(61);
    expect(WORLDS).toHaveLength(15);
    expect(WORLDS[13].roman).toBe('XIV');
    expect(WORLDS[13].name).toBe('Les Marées');
    expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    expect(Object.keys(TRACKS)).toHaveLength(73);
    expect(world.map((l) => l.trackId)).toEqual(['maree_ressac', 'ecume', 'lame', 'reflux']);
    expect(world.map((l) => l.bpm)).toEqual([152, 158, 164, 170]);
    expect(world.map((l) => l.difficulty)).toEqual(['Hard', 'Hard', 'Master', 'Master']);
    expect(world.map((l) => l.name)).toEqual(['Le Ressac', 'L’Écume', 'La Lame', 'Le Grand Reflux']);
    for (const l of world) {
      expect(TRACKS[l.trackId], l.trackId).toBeTruthy();
      expect(TRACKS[l.trackId].bpm).toBe(l.bpm);
      expect(l.noMirror).toBe(true);
      expect(l.mechanics).toContain('tidal');
      expect(l.shards).toHaveLength(3);
      expect((l.tidals ?? []).length).toBeGreaterThanOrEqual(2);
      expect(l.tidals!.every((z) => z.highY < z.lowY && z.periodBeats >= 6)).toBe(true);
    }
  });

  it('donne à chaque niveau des Marées son identité visuelle : art, palette et lumière propres', () => {
    const levels = XIV.map((id) => getLevel(id)!);
    const themes = levels.map((l) => themeForLevel(l));
    expect(new Set(themes.map((t) => t.art)).size).toBe(4);
    expect(new Set(themes.map((t) => t.sky[0])).size).toBe(4);
    expect(new Set(themes.map((t) => t.accent + t.accent2)).size).toBe(4);
    expect(new Set(themes.map((t) => t.light)).size).toBe(4);
    for (const l of levels) expect(LEVEL_LOOKS[l.id]).toBeTruthy();
    expect(themeForWorld(13).name).toBe('Les Marées');
    expect(themeForWorld(99).id).toBe(14);
  });

  it('le bot termine les 4 niveaux avec 3 fragments, zéro chute, sous le par et après avoir plongé et glissé', () => {
    for (const id of XIV) {
      const level = getLevel(id)!;
      const r = simulateBot(level);
      const ctx = `${id}: finished=${r.finished} deaths=${r.deaths} shards=${r.result.shardCount} time=${r.time.toFixed(2)} par=${level.parTime} cause=${r.deathCause}`;
      expect(r.finished, ctx).toBe(true);
      expect(r.deaths, ctx).toBe(0);
      expect(r.result.shards, ctx).toEqual([true, true, true]);
      expect(r.result.stars, ctx).toBe(3);
      expect(r.time, ctx).toBeLessThanOrEqual(level.parTime);
      expect(r.cueIndex, ctx).toBe(r.cueCount);
      expect(r.state.tidalBeats, ctx).toBeGreaterThan(10);
      expect(r.state.tidalGlides, ctx).toBeGreaterThan(5);
      expect(r.state.underwater, ctx).toBe(false);
    }
  });
});

describe('v2.8 — La marée : la mécanique', () => {
  it('la surface d’eau monte et descend sur le beat entre lowY et highY', () => {
    const level = tidalTestLevel();
    const zone = level.tidals![0];
    const low = tideWaterY(zone, -zone.offsetBeats);
    const high = tideWaterY(zone, -zone.offsetBeats + zone.periodBeats / 2);
    expect(low).toBeCloseTo(zone.lowY, 3);
    expect(high).toBeCloseTo(zone.highY, 3);
    expect(low).toBeGreaterThan(high);
    expect(tideWaterY(zone, -zone.offsetBeats + zone.periodBeats)).toBeCloseTo(zone.lowY, 3);
    // Sous l'eau quand le centre de Lumen passe sous la surface.
    const cx = zone.x + zone.w / 2;
    expect(tidalZoneAt(level, cx)).toBe(zone);
    expect(tidalZoneAt(level, zone.x - 5)).toBeUndefined();
    expect(isTidalUnderwater(zone, zone.highY + 5, -zone.offsetBeats + zone.periodBeats / 2)).toBe(true);
    expect(isTidalUnderwater(zone, zone.lowY - 5, -zone.offsetBeats)).toBe(false);
  });

  it('le constructeur b.tidal pose des valeurs par défaut sûres et expose tidals', () => {
    const b = new LevelBuilder({
      id: 't', index: 0, world: 13, name: 't', subtitle: 't', difficulty: 'Normal', bpm: 120,
      lengthBeats: 16, trackId: 'ecume', mechanics: ['jump', 'tidal'], noMirror: true,
    });
    b.tidal(4, 8);
    const lv = b.build();
    expect(lv.tidals).toHaveLength(1);
    const z = lv.tidals![0];
    expect(z.w).toBeGreaterThan(0);
    expect(z.lowY).toBe(GROUND_Y + 12);
    expect(z.highY).toBe(GROUND_Y - 70);
    expect(z.periodBeats).toBe(8);
    expect(lv.tides).toBeUndefined();
  });

  it('sous l’eau, la vitesse cible est réduite et l’élan du dash est tué par la traînée', () => {
    const level = tidalTestLevel();
    const zone = level.tidals![0];
    // Temps haut : beat 4 (période 8, décalage 0), Lumen est immergé.
    const state = createRun(level, { mode: 'campaign' });
    state.time = (4 * 60) / level.bpm;
    state.beat = 4;
    const frame = { ...EMPTY_INPUT, right: true };
    for (let i = 0; i < 120; i++) stepRun(state, frame, TICK);
    expect(state.underwater).toBe(true);
    expect(state.player.vx).toBeGreaterThan(0);
    expect(state.player.vx).toBeLessThanOrEqual(RUN_SPEED * TIDAL_SLOW + 1);
    expect(state.player.vx).toBeCloseTo(RUN_SPEED * TIDAL_SLOW, 0);

    // Élan : une vitesse de dash (565 px/s) est ramenée au plafond sous l'eau.
    const dash = createRun(level, { mode: 'campaign' });
    dash.time = (4 * 60) / level.bpm;
    dash.beat = 4;
    dash.player.x = zone.x + 20;
    dash.player.vx = 565;
    dash.player.dashTimer = 0;
    for (let i = 0; i < 40; i++) stepRun(dash, EMPTY_INPUT, TICK);
    expect(dash.underwater).toBe(true);
    expect(dash.player.vx).toBeLessThanOrEqual(RUN_SPEED * TIDAL_SLOW + 1);
    expect(565 - dash.player.vx).toBeGreaterThan(TIDAL_DRAG * 0.05);

    // Hors de l'eau, la vitesse cible reste pleine.
    const dry = createRun(level, { mode: 'campaign' });
    dry.time = 0;
    dry.beat = 0;
    dry.player.x = zone.x + 20;
    for (let i = 0; i < 24; i++) stepRun(dry, frame, TICK);
    expect(dry.underwater).toBe(false);
    expect(dry.player.vx).toBeGreaterThan(RUN_SPEED * 0.9);
    expect(dry.player.vx).toBeLessThanOrEqual(RUN_SPEED + 0.01);
  });

  it('hors de l’eau dans une zone de marée, le sol glisse ; hors zone, la friction est normale', () => {
    const level = tidalTestLevel({ lengthBeats: 60, zoneBeats: 30 });
    const zone = level.tidals![0];
    // Beat 0 : marée basse, Lumen au sec dans la zone.
    const slide = createRun(level, { mode: 'campaign' });
    slide.player.x = zone.x + 40;
    slide.player.vx = RUN_SPEED;
    slide.player.y = GROUND_Y - slide.player.h;
    slide.player.grounded = true;
    for (let i = 0; i < 24; i++) stepRun(slide, EMPTY_INPUT, TICK);
    expect(slide.underwater).toBe(false);
    const glideVx = slide.player.vx;
    expect(glideVx).toBeGreaterThan(150);

    // Hors de la zone, même vitesse initiale : la friction normale freine bien plus vite.
    const normal = createRun(level, { mode: 'campaign' });
    normal.player.x = zone.x + zone.w + 400;
    normal.player.vx = RUN_SPEED;
    normal.player.y = GROUND_Y - normal.player.h;
    normal.player.grounded = true;
    for (let i = 0; i < 24; i++) stepRun(normal, EMPTY_INPUT, TICK);
    expect(normal.player.vx).toBeLessThan(80);
    expect(glideVx - normal.player.vx).toBeGreaterThan(80);
    void TIDAL_GLIDE;
  });

  it('la marée est non létale et compte les temps sous l’eau et les temps de glissade', () => {
    const level = tidalTestLevel();
    const zone = level.tidals![0];
    const state = createRun(level, { mode: 'campaign' });
    // Lumen reste immobile sous la surface pendant plus d’un cycle complet : il ne meurt jamais.
    for (let i = 0; i < 720; i++) stepRun(state, { ...EMPTY_INPUT }, TICK);
    expect(state.dead).toBe(false);
    expect(state.deaths).toBe(0);
    expect(state.tidalBeats).toBeGreaterThan(5);
    expect(level.tides).toBeUndefined();

    // Glissade comptée quand il roule au sec dans la zone.
    const glider = createRun(level, { mode: 'campaign' });
    glider.player.x = zone.x + 30;
    glider.player.vx = RUN_SPEED;
    for (let i = 0; i < 60; i++) stepRun(glider, { ...EMPTY_INPUT, right: true }, TICK);
    expect(glider.tidalGlides).toBeGreaterThan(0);
  });
});

describe('v2.8 — La Vague, dixième Gardien', () => {
  it('déclare un 10e Gardien à 3 phases, 176 BPM, piste dédiée et attaques de marée croissantes', () => {
    expect(BOSSES).toHaveLength(11);
    const boss = getBoss('boss10')!;
    expect(boss.name).toBe('La Vague');
    expect(boss.order).toBe(9);
    expect(boss.level.world).toBe(13);
    expect(boss.level.bpm).toBe(176);
    expect(boss.level.lanes).toBe(3);
    expect(boss.level.boss?.phases).toHaveLength(3);
    expect(boss.level.trackId).toBe('la_vague');
    expect(TRACKS.la_vague.title).toBe('La Vague');
    expect(TRACKS.la_vague.bpm).toBe(176);
    const phases = boss.level.boss!.phases;
    const attacks = boss.level.bossAttacks ?? [];
    expect(attacks.length).toBeGreaterThan(20);
    expect(new Set(attacks.map((a) => a.kind))).toEqual(new Set(['wave']));
    const countIn = (from: number, to: number) => attacks.filter((a) => a.hitBeat >= from && a.hitBeat < to).length;
    const p1 = countIn(phases[0].startBeat, phases[0].coreBeat);
    const p2 = countIn(phases[1].startBeat, phases[1].coreBeat);
    const p3 = countIn(phases[2].startBeat, boss.level.lengthBeats);
    expect(p1).toBeGreaterThanOrEqual(5);
    expect(p2).toBeGreaterThan(p1);
    expect(p3).toBeGreaterThan(p2);
    // Chaque phase contient des lames hautes (à esquiver) et des lames basses (à sauter).
    expect(attacks.some((a) => a.h >= 150)).toBe(true);
    expect(attacks.some((a) => a.h <= 50)).toBe(true);
    expect(attacks.some((a) => a.lanes === undefined)).toBe(true);
  });

  it('le bot vainc La Vague sans chute et brise les trois sceaux', () => {
    const boss = getBoss('boss10')!;
    const r = simulateBot(boss.level, { mode: 'boss' });
    const ctx = `finished=${r.finished} deaths=${r.deaths} time=${r.time.toFixed(2)} cause=${r.deathCause}`;
    expect(r.finished, ctx).toBe(true);
    expect(r.deaths, ctx).toBe(0);
    expect(r.state.bossDefeated, ctx).toBe(true);
    expect(r.state.bossHp, ctx).toBe(0);
    expect(r.state.bossPhase, ctx).toBe(3);
  });

  it('se débloque après les quatre niveaux des Marées et accorde succès et cosmétiques', () => {
    const save = defaultSave();
    expect(isBossUnlocked(save, 'boss10')).toBe(false);
    for (const id of ['l50', 'l51', 'l52', 'l53']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    expect(isBossUnlocked(save, 'boss10')).toBe(false);
    for (const id of XIV) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    expect(isBossUnlocked(save, 'boss10')).toBe(true);
    const level = getBoss('boss10')!.level;
    const state = createRun(level, { mode: 'boss' });
    state.finished = true;
    state.bossDefeated = true;
    state.bossHp = 0;
    state.bossPhase = 3;
    state.realTime = 45;
    const res = computeResult(state);
    const out = commitBoss(save, 'boss10', state, { ...res, finished: true, time: 45 });
    expect(out.defeated).toBe(true);
    expect(out.sync.newAchievements).toContain('la_vague');
    expect(out.sync.newCosmetics).toEqual(expect.arrayContaining(['aile_vague', 'bulles', 'deferlante']));
    expect(save.cosmeticsUnlocked).toContain('peau_maree');
  });
});

describe('v2.8 — Marathon : cinq niveaux, difficulté croissante', () => {
  it('tire 5 niveaux distincts, déterministes, triés par difficulté croissante', () => {
    expect(MARATHON_COUNT).toBe(5);
    expect(MARATHON_TOP).toBe(20);
    const rank = { Easy: 0, Normal: 1, Hard: 2, Expert: 3, Master: 4 };
    for (const seed of [1, 42, 12345, 54321, 987654321]) {
      const a = pickMarathonLevels(seed, MARATHON_COUNT);
      const b = pickMarathonLevels(seed, MARATHON_COUNT);
      expect(a).toHaveLength(5);
      expect(new Set(a.map((l) => l.id)).size).toBe(5);
      expect(a.every((l) => CAMPAIGN_LEVELS.includes(l))).toBe(true);
      expect(a.map((l) => l.id)).toEqual(b.map((l) => l.id));
      for (let i = 1; i < a.length; i++) {
        expect(rank[a[i].difficulty], `${seed}: ${a.map((l) => l.difficulty).join(' < ')}`).toBeGreaterThanOrEqual(rank[a[i - 1].difficulty]);
      }
    }
    const a = pickMarathonLevels(12345, MARATHON_COUNT).map((l) => l.id);
    const c = pickMarathonLevels(54321, MARATHON_COUNT).map((l) => l.id);
    expect(a).not.toEqual(c);
  });

  it('conserve un top 20 local hors ligne et débloque les succès dédiés au fil des Marathons', () => {
    const save = defaultSave();
    const run = (time: number) => {
      const state = createRun(getLevel('l01')!, { mode: 'marathon', lives: 1 });
      state.finished = true;
      state.realTime = time;
      state.deaths = 0;
      return commitMarathon(save, 42, state, { ...computeResult(state), finished: true, time, deaths: 0, score: Math.round(time * 10) });
    };
    run(300);
    expect(save.marathon.runs).toHaveLength(1);
    expect(save.stats.marathonRuns).toBe(1);
    expect(save.achievements.marathon_cinq).toBeDefined();
    expect(save.achievements.marathon_deux).toBeUndefined();
    run(280);
    expect(save.achievements.marathon_deux).toBeDefined();
    expect(save.achievements.marathon_souverain).toBeUndefined();
    run(290);
    run(295);
    run(298);
    expect(save.stats.marathonRuns).toBe(5);
    expect(save.achievements.marathon_souverain).toBeDefined();
    expect(save.marathon.bestTime).toBe(280);
    for (let i = 0; i < 30; i++) run(100 + i);
    expect(save.marathon.runs).toHaveLength(MARATHON_TOP);
    expect(sortMarathonRuns(save.marathon.runs)[0].time).toBe(save.marathon.runs[0].time);
  });
});

describe('v2.8 — Succès, cosmétiques, Musée et sauvegardes', () => {
  it('ajoute 8 succès (91) et 8 cosmétiques (86), avec des cibles à jour', () => {
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(99);
    expect(COSMETICS).toHaveLength(94);
    expect(new Set(COSMETICS.map((c) => c.id)).size).toBe(94);
    const newAch = ['world_marees', 'marees_master', 'marees_plongee', 'marees_glisse', 'la_vague', 'marathon_cinq', 'marathon_deux', 'marathon_souverain'];
    for (const id of newAch) expect(ACHIEVEMENT_MAP[id], id).toBeTruthy();
    const newCos = ['peau_maree', 'aile_vague', 'glisse', 'marathon', 'embruns', 'bulles', 'marees', 'deferlante'];
    for (const id of newCos) expect(COSMETIC_MAP[id], id).toBeTruthy();
    expect(cosmeticsByCategory('skin')).toHaveLength(27);
    expect(cosmeticsByCategory('trail')).toHaveLength(22);
    expect(cosmeticsByCategory('particles')).toHaveLength(19);
    expect(cosmeticsByCategory('palette')).toHaveLength(14);
    expect(cosmeticsByCategory('victory')).toHaveLength(12);
    expect(ACHIEVEMENT_MAP.all_levels.target).toBe(61);
    expect(ACHIEVEMENT_MAP.shards_all.target).toBe(183);
    expect(ACHIEVEMENT_MAP.stars_all.target).toBe(183);
    expect(SKIN_COLORS.peau_maree).toBeTruthy();
    expect(SKIN_COLORS.aile_vague).toBeTruthy();
    expect(TRAIL_COLORS.glisse).toBeTruthy();
    expect(TRAIL_COLORS.marathon).toBeTruthy();
    expect(PALETTE_COLORS.marees).toBeTruthy();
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
    expect(ctx.worldCompleted[13]).toBe(true);
    for (const c of COSMETICS) expect(c.unlocked(ctx), c.id).toBe(true);
    const sync = syncUnlocks(save);
    expect(sync.newAchievements).toEqual(expect.arrayContaining(['world_marees', 'marees_master', 'marees_plongee', 'marees_glisse', 'la_vague', 'marathon_cinq', 'marathon_deux', 'marathon_souverain']));
    expect(sync.newCosmetics).toEqual(expect.arrayContaining(['peau_maree', 'aile_vague', 'glisse', 'marathon', 'embruns', 'bulles', 'marees', 'deferlante']));
  });

  it('met le Musée à jour : 14 mondes, 10 Gardiens, 24 concepts, 68 musiques', () => {
    expect(WORLD_CONCEPTS).toHaveLength(15);
    expect(GUARDIAN_CONCEPTS).toHaveLength(11);
    expect(CONCEPT_BOOK).toHaveLength(26);
    expect(MUSEUM_TRACKS).toHaveLength(73);
    const w14 = WORLD_CONCEPTS.find((w) => w.id === 'world-13')!;
    expect(w14.name).toBe('Les Marées');
    expect(w14.creation.length).toBeGreaterThan(80);
    expect(w14.levels).toEqual(['Le Ressac', 'L’Écume', 'La Lame', 'Le Grand Reflux']);
    const g10 = GUARDIAN_CONCEPTS.find((g) => g.id === 'guardian-boss10')!;
    expect(g10.roman).toBe('X');
    expect(g10.name).toBe('La Vague');
    expect(g10.creation.length).toBeGreaterThan(80);
    expect(g10.subtitle).toContain('176 BPM');
    for (const id of ['maree_ressac', 'ecume', 'lame', 'reflux']) {
      expect(MUSEUM_TRACKS.find((t) => t.id === id)?.origin).toContain('Marées');
    }
    expect(MUSEUM_TRACKS.find((t) => t.id === 'la_vague')?.origin).toContain('La Vague');
    expect(MUSEUM_TRACKS.filter((t) => /XIV · Les Marées/.test(t.origin))).toHaveLength(4);
    expect(worldArtSvg(13)).toContain('<svg');
    expect(guardianArtSvg(9, '#4fe0ff', '#7fffd4')).toContain('<svg');
    expect(MUSEUM_FRAGMENTS).toHaveLength(23);
  });

  it('reste compatible avec les sauvegardes v2.7 (nouvelles stats à zéro, codes VLM2-/VLM3- lisibles)', () => {
    const old = defaultSave() as unknown as Record<string, unknown>;
    const stats = old.stats as Record<string, unknown>;
    for (const k of ['tidalBeats', 'tidalGlides']) delete stats[k];
    old.levels = { l53: { ...emptyLevelRecord(), completed: true, stars: 3 } };
    old.editorLevels = [EXAMPLE_LEVELS[0]];
    const migrated = normalizeSave(JSON.parse(JSON.stringify(old)));
    expect(migrated.levels.l53.completed).toBe(true);
    expect(migrated.stats.tidalBeats).toBe(0);
    expect(migrated.stats.tidalGlides).toBe(0);
    expect(migrated.editorLevels).toHaveLength(1);
    expect(isBossUnlocked(migrated, 'boss10')).toBe(false);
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

