import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/audio/tracks';
import { simulateBot } from '../src/game/bot';
import { BOSSES, getBoss } from '../src/game/bosses';
import { LevelBuilder } from '../src/game/builder';
import {
  decodeDefiCode,
  decodeEditorCode,
  decodeLibreCode,
  EDITOR_TOOLS,
  encodeDefiCode,
  encodeEditorCode,
  encodeLibreCode,
  EXAMPLE_LEVELS,
  LIBRE_CODE_PREFIX,
  LIBRE_TOOLS,
  editorToLevel,
  newLibreLevel,
} from '../src/game/editor';
import { CAMPAIGN_LEVELS, getLevel } from '../src/game/levels';
import { PALETTE_COLORS, SKIN_COLORS, TRAIL_COLORS } from '../src/game/look';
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
  commitEditorPlay,
  commitLibreImport,
  commitLibreShare,
  defaultSave,
  emptyLevelRecord,
  isBossUnlocked,
  normalizeSave,
} from '../src/game/save';
import { computeResult, createRun, crystalPhase, isCrystalActive, stepRun } from '../src/game/sim';
import { EMPTY_INPUT, GROUND_Y, TICK, type Level } from '../src/game/types';
import {
  CONCEPT_BOOK,
  GUARDIAN_CONCEPTS,
  MUSEUM_TRACKS,
  WORLD_CONCEPTS,
  guardianArtSvg,
  worldArtSvg,
} from '../src/game/museum';
import { LEVEL_LOOKS, WORLDS, themeForLevel, themeForWorld } from '../src/game/worlds';

const XV = ['l58', 'l59', 'l60', 'l61'];

function crystalTestLevel(opts: { periodBeats?: number; activeBeats?: number } = {}): Level {
  const b = new LevelBuilder({
    id: 'test-crystal',
    index: 0,
    world: 14,
    name: 'Cristal test',
    subtitle: 'test',
    difficulty: 'Normal',
    bpm: 120,
    lengthBeats: 20,
    trackId: 'refraction',
    mechanics: ['jump', 'double', 'dash', 'crystal'],
    noMirror: true,
  });
  b.crystalSlab(4, 2, 80, { period: opts.periodBeats ?? 8, active: opts.activeBeats ?? 3 });
  return b.build();
}

describe('v2.9 — Monde XV : Les Cristaux', () => {
  it('ajoute 4 niveaux (58 à 61), un quinzième monde, 5 pistes (73) et 61 niveaux', () => {
    const world = CAMPAIGN_LEVELS.filter((l) => l.world === 14);
    expect(world.map((l) => l.id)).toEqual(XV);
    expect(world.map((l) => l.index)).toEqual([57, 58, 59, 60]);
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(61);
    expect(WORLDS).toHaveLength(15);
    expect(WORLDS[14].roman).toBe('XV');
    expect(WORLDS[14].name).toBe('Les Cristaux');
    expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    expect(Object.keys(TRACKS)).toHaveLength(73);
    expect(world.map((l) => l.trackId)).toEqual(['refraction', 'spectre', 'eclat_blanc', 'couronne_cristal']);
    expect(world.map((l) => l.bpm)).toEqual([172, 176, 180, 184]);
    expect(world.map((l) => l.difficulty)).toEqual(['Hard', 'Hard', 'Master', 'Master']);
    expect(world.map((l) => l.name)).toEqual(['Le Seuil de Quartz', 'La Galerie de Verre', 'Le Cœur de Prisme', 'La Couronne d’Éclats']);
    for (const l of world) {
      expect(TRACKS[l.trackId], l.trackId).toBeTruthy();
      expect(TRACKS[l.trackId].bpm).toBe(l.bpm);
      expect(l.noMirror).toBe(true);
      expect(l.mechanics).toContain('crystal');
      expect(l.shards).toHaveLength(3);
      expect((l.crystals ?? []).length).toBeGreaterThanOrEqual(2);
      expect(l.crystals!.every((c) => c.periodBeats >= 6 && c.activeBeats > 0 && c.activeBeats < c.periodBeats)).toBe(true);
    }
  });

  it('donne à chaque niveau des Cristaux son identité visuelle : art, palette et lumière propres', () => {
    const levels = XV.map((id) => getLevel(id)!);
    const themes = levels.map((l) => themeForLevel(l));
    expect(new Set(themes.map((t) => t.art)).size).toBe(4);
    expect(new Set(themes.map((t) => t.sky[0])).size).toBe(4);
    expect(new Set(themes.map((t) => t.accent + t.accent2)).size).toBe(4);
    expect(new Set(themes.map((t) => t.light)).size).toBe(4);
    for (const l of levels) expect(LEVEL_LOOKS[l.id]).toBeTruthy();
    expect(themeForWorld(14).name).toBe('Les Cristaux');
    expect(themeForWorld(99).id).toBe(14);
  });

  it('le bot termine les 4 niveaux avec 3 fragments, zéro chute, sous le par et après avoir traversé les cristaux', () => {
    for (const id of XV) {
      const level = getLevel(id)!;
      const r = simulateBot(level);
      const ctx = `${id}: finished=${r.finished} deaths=${r.deaths} shards=${r.result.shardCount} time=${r.time.toFixed(2)} par=${level.parTime} cause=${r.deathCause}`;
      expect(r.finished, ctx).toBe(true);
      expect(r.deaths, ctx).toBe(0);
      expect(r.result.shards, ctx).toEqual([true, true, true]);
      expect(r.result.stars, ctx).toBe(3);
      expect(r.time, ctx).toBeLessThanOrEqual(level.parTime);
      expect(r.cueIndex, ctx).toBe(r.cueCount);
      expect(r.state.crystalCrossed, ctx).toBeGreaterThanOrEqual(5);
      expect(r.state.crystalBeats, ctx).toBeGreaterThan(1);
      expect(r.state.crystalFell, ctx).toBe(0);
    }
  });
});

describe('v2.9 — Les cristaux : la mécanique', () => {
  it('un cristal est solide pendant sa fenêtre active puis se brise et revient au cycle suivant', () => {
    const level = crystalTestLevel({ periodBeats: 8, activeBeats: 3 });
    const c = level.crystals![0];
    // Le builder ouvre la fenêtre un demi-temps avant l'arrivée nominale (beat 4).
    expect(isCrystalActive(c, 3.5)).toBe(true);
    expect(isCrystalActive(c, 4)).toBe(true);
    expect(isCrystalActive(c, 6)).toBe(true);
    expect(isCrystalActive(c, 6.6)).toBe(false);
    expect(isCrystalActive(c, 10)).toBe(false);
    expect(isCrystalActive(c, 11.5)).toBe(true);
    expect(isCrystalActive(c, 11.5 + 8)).toBe(true);
    expect(crystalPhase(c, 3.5)).toBe(0);
    expect(crystalPhase(c, 6.5)).toBeLessThan(1);
  });

  it('le constructeur b.crystalSlab pose des valeurs sûres et expose crystals', () => {
    const b = new LevelBuilder({
      id: 't', index: 0, world: 14, name: 't', subtitle: 't', difficulty: 'Normal', bpm: 140,
      lengthBeats: 16, trackId: 'spectre', mechanics: ['jump', 'crystal'], noMirror: true,
    });
    b.crystalSlab(4, 2);
    b.marker(6, 52);
    const lv = b.build();
    expect(lv.crystals).toHaveLength(1);
    const c = lv.crystals![0];
    expect(c.periodBeats).toBe(8);
    expect(c.activeBeats).toBe(4);
    expect(c.y).toBe(GROUND_Y);
    expect(lv.rhythmMarkers).toHaveLength(1);
    expect(lv.rhythmMarkers![0].beat).toBe(6);
    expect(lv.rhythmMarkers![0].y).toBe(GROUND_Y - 52);
    expect(lv.tidals).toBeUndefined();
  });

  it('Lumen tient sur le cristal éveillé, compte les temps, puis tombe quand le cristal se brise', () => {
    const level = crystalTestLevel({ periodBeats: 8, activeBeats: 3 });
    const c = level.crystals![0];
    // Pose Lumen sur le cristal pendant sa fenêtre active (beat 3.5 → 6.5).
    const state = createRun(level, { mode: 'campaign' });
    state.time = (3.5 * 60) / level.bpm;
    state.beat = 3.5;
    state.player.x = c.x + 10;
    state.player.y = c.y - state.player.h;
    state.player.vx = 0;
    state.player.vy = 0;
    for (let i = 0; i < 60; i++) {
      stepRun(state, EMPTY_INPUT, TICK);
    }
    // Toujours sur le cristal : pas de chute, traversée comptée.
    expect(state.crystalCrossed).toBe(1);
    expect(state.crystalBeats).toBeGreaterThan(0.5);
    expect(state.dead).toBe(false);
    expect(state.crystalFell).toBe(0);
    // Avance jusqu'à la fin de la fenêtre : le cristal éclate sous ses pieds.
    let broke = false;
    for (let i = 0; i < 480 && !broke; i++) {
      stepRun(state, EMPTY_INPUT, TICK);
      if (state.crystalFell > 0) broke = true;
    }
    expect(broke).toBe(true);
    expect(state.crystalFell).toBe(1);
    // Il tombe ensuite sous le niveau du cristal.
    for (let i = 0; i < 30; i++) stepRun(state, EMPTY_INPUT, TICK);
    expect(state.player.y).toBeGreaterThan(c.y - state.player.h + 4);
  });

  it('hors de sa fenêtre, un cristal n’est plus une plateforme : Lumen le traverse', () => {
    const level = crystalTestLevel({ periodBeats: 8, activeBeats: 3 });
    const c = level.crystals![0];
    const state = createRun(level, { mode: 'campaign' });
    state.time = (8.2 * 60) / level.bpm;
    state.beat = 8.2;
    state.player.x = c.x + 10;
    state.player.y = c.y - state.player.h - 10;
    state.player.vx = 0;
    state.player.vy = 0;
    for (let i = 0; i < 20; i++) stepRun(state, EMPTY_INPUT, TICK);
    expect(state.crystalCrossed).toBe(0);
    expect(state.player.y).toBeGreaterThan(c.y - state.player.h + 4);
  });
});

describe('v2.9 — Le Prisme, onzième Gardien', () => {
  it('déclare un 11e Gardien à 3 phases, 182 BPM, piste dédiée et faisceaux croissants', () => {
    expect(BOSSES).toHaveLength(11);
    const boss = getBoss('boss11')!;
    expect(boss.name).toBe('Le Prisme');
    expect(boss.order).toBe(10);
    expect(boss.level.world).toBe(14);
    expect(boss.level.bpm).toBe(182);
    expect(boss.level.lanes).toBe(3);
    expect(boss.level.boss?.phases).toHaveLength(3);
    expect(boss.level.trackId).toBe('le_prisme');
    expect(TRACKS.le_prisme.title).toBe('Le Prisme');
    expect(TRACKS.le_prisme.bpm).toBe(182);
    const phases = boss.level.boss!.phases;
    const attacks = boss.level.bossAttacks ?? [];
    expect(attacks.length).toBeGreaterThan(20);
    expect(new Set(attacks.map((a) => a.kind))).toEqual(new Set(['beam']));
    const countIn = (from: number, to: number) => attacks.filter((a) => a.hitBeat >= from && a.hitBeat < to).length;
    const p1 = countIn(phases[0].startBeat, phases[0].coreBeat);
    const p2 = countIn(phases[1].startBeat, phases[1].coreBeat);
    const p3 = countIn(phases[2].startBeat, boss.level.lengthBeats);
    expect(p1).toBeGreaterThanOrEqual(5);
    expect(p2).toBeGreaterThan(p1);
    expect(p3).toBeGreaterThan(p2);
    // Faisceaux hauts (à esquiver) et faisceaux bas (à sauter), dans les trois couloirs.
    expect(attacks.some((a) => a.h >= 150)).toBe(true);
    expect(attacks.some((a) => a.h <= 50)).toBe(true);
    expect(attacks.some((a) => a.lanes === undefined)).toBe(true);
    expect(attacks.some((a) => a.lanes !== undefined)).toBe(true);
  });

  it('le bot vainc Le Prisme sans chute et brise les trois sceaux', () => {
    const boss = getBoss('boss11')!;
    const r = simulateBot(boss.level, { mode: 'boss' });
    const ctx = `finished=${r.finished} deaths=${r.deaths} time=${r.time.toFixed(2)} cause=${r.deathCause}`;
    expect(r.finished, ctx).toBe(true);
    expect(r.deaths, ctx).toBe(0);
    expect(r.state.bossDefeated, ctx).toBe(true);
    expect(r.state.bossHp, ctx).toBe(0);
    expect(r.state.bossPhase, ctx).toBe(3);
  });

  it('se débloque après les quatre niveaux des Cristaux et accorde succès et cosmétiques', () => {
    const save = defaultSave();
    expect(isBossUnlocked(save, 'boss11')).toBe(false);
    for (const id of ['l54', 'l55', 'l56', 'l57']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    expect(isBossUnlocked(save, 'boss11')).toBe(false);
    for (const id of XV) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    expect(isBossUnlocked(save, 'boss11')).toBe(true);
    const level = getBoss('boss11')!.level;
    const state = createRun(level, { mode: 'boss' });
    state.finished = true;
    state.bossDefeated = true;
    state.bossHp = 0;
    state.bossPhase = 3;
    state.realTime = 44;
    const res = computeResult(state);
    const out = commitBoss(save, 'boss11', state, { ...res, finished: true, time: 44 });
    expect(out.defeated).toBe(true);
    expect(out.sync.newAchievements).toContain('le_prisme');
    expect(out.sync.newCosmetics).toEqual(expect.arrayContaining(['aile_prisme', 'faisceau', 'faisceaux', 'grand_prisme']));
    expect(save.cosmeticsUnlocked).toContain('peau_cristal');
  });
});

describe('v2.9 — Atelier libre : éditeur, test immédiat, VLM9-', () => {
  it('ajoute les outils Cristal et Marqueur de rythme sans casser les 14 outils de l’Atelier', () => {
    expect(EDITOR_TOOLS).toHaveLength(14);
    expect(EDITOR_TOOLS.some((t) => t.t === 'C')).toBe(false);
    expect(LIBRE_TOOLS.some((t) => t.t === 'C')).toBe(true);
    expect(LIBRE_TOOLS.some((t) => t.t === 'M')).toBe(true);
    expect(LIBRE_TOOLS.some((t) => t.t === 'erase')).toBe(true);
    expect(LIBRE_TOOLS.length).toBe(16);
    const lv = newLibreLevel();
    expect(lv.elements.some((e) => e.t === 'C')).toBe(true);
    expect(lv.elements.some((e) => e.t === 'M')).toBe(true);
    expect(lv.world).toBe(14);
  });

  it('compile un niveau libre en niveau jouable avec cristaux et marqueurs de rythme', () => {
    const lv = newLibreLevel();
    const level = editorToLevel(lv);
    expect(level.id).toBe(`ed:${lv.id}`);
    expect(level.mechanics).toContain('crystal');
    expect((level.crystals ?? []).length).toBeGreaterThanOrEqual(1);
    expect((level.rhythmMarkers ?? []).length).toBeGreaterThanOrEqual(2);
    expect(level.rhythmMarkers!.every((m) => Number.isFinite(m.x) && Number.isFinite(m.beat))).toBe(true);
    expect(level.finishX).toBeLessThanOrEqual(level.startX + (lv.cols + 4) * level.beatPx + 1);
  });

  it('encode et décode un code VLM9- court qui conserve cristaux et marqueurs', () => {
    const lv = newLibreLevel();
    lv.name = 'Prisme libre';
    const code = encodeLibreCode(lv);
    expect(code.startsWith(LIBRE_CODE_PREFIX)).toBe(true);
    expect(LIBRE_CODE_PREFIX).toBe('VLM9-');
    expect(code.length).toBeLessThan(500);
    expect(/\s/.test(code)).toBe(false);
    const back = decodeLibreCode(code);
    expect(back).toBeTruthy();
    expect(back!.name).toBe('Prisme libre');
    expect(back!.world).toBe(14);
    expect(back!.elements.some((e) => e.t === 'C')).toBe(true);
    expect(back!.elements.some((e) => e.t === 'M')).toBe(true);
    expect(decodeEditorCode(code)?.elements.some((e) => e.t === 'C')).toBe(true);
  });

  it('reste compatible avec les codes VLM3- et VLM2- de l’Atelier', () => {
    const lv = EXAMPLE_LEVELS[0];
    const v3 = encodeEditorCode(lv);
    expect(v3.startsWith('VLM3-')).toBe(true);
    expect(decodeEditorCode(v3)?.name).toBe(lv.name);
    expect(decodeLibreCode(v3)?.name).toBe(lv.name);
    const v2 = 'VLM2-' + btoa(unescape(encodeURIComponent(JSON.stringify({ v: 2, n: 'Ancien', b: 120, t: 'eveil', w: 0, c: 24, r: 6, e: [['O', 21, 0]] })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeEditorCode(v2)?.name).toBe('Ancien');
    expect(decodeLibreCode(v2)?.name).toBe('Ancien');
    const defi = encodeDefiCode(lv, 'Alessio', 1800);
    expect(decodeDefiCode(defi)?.author).toBe('Alessio');
  });

  it('enregistre le niveau libre en local, compte le test terminé et les partages VLM9-', () => {
    const save = defaultSave();
    const lv = newLibreLevel();
    save.libreLevels.push(lv);
    expect(save.editorLevels).toHaveLength(0);
    const level = editorToLevel(lv);
    const state = createRun(level, { mode: 'editor' });
    state.finished = true;
    state.realTime = 18.5;
    state.deaths = 0;
    const res = computeResult(state);
    const out = commitEditorPlay(save, lv.id, state, { ...res, finished: true, time: 18.5, stars: 3 });
    expect(out.sync.newAchievements).toContain('libre_test');
    expect(save.stats.libreCompletions).toBe(1);
    expect(save.stats.libreTries).toBe(1);
    expect(save.stats.editorCompletions).toBe(0);
    expect(save.libreLevels[0].completed).toBe(true);
    expect(save.libreLevels[0].stars).toBe(3);
    const share = commitLibreShare(save);
    expect(share.newAchievements).toContain('libre_partage');
    expect(save.stats.vlm9Shared).toBe(1);
    const imp = commitLibreImport(save);
    expect(imp.newAchievements).toContain('libre_import');
    expect(save.stats.vlm9Imported).toBe(1);
  });
});

describe('v2.9 — Succès, cosmétiques, Musée et sauvegardes', () => {
  it('ajoute 8 succès (99) et 8 cosmétiques (94), avec des cibles à jour', () => {
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(99);
    expect(COSMETICS).toHaveLength(94);
    expect(new Set(COSMETICS.map((c) => c.id)).size).toBe(94);
    const newAch = ['world_cristaux', 'cristaux_master', 'cristaux_bris', 'cristaux_danse', 'le_prisme', 'libre_test', 'libre_partage', 'libre_import'];
    for (const id of newAch) expect(ACHIEVEMENT_MAP[id], id).toBeTruthy();
    const newCos = ['peau_cristal', 'aile_prisme', 'faisceau', 'eclat_cristal', 'mille_eclats', 'faisceaux', 'quartz', 'grand_prisme'];
    for (const id of newCos) expect(COSMETIC_MAP[id], id).toBeTruthy();
    expect(cosmeticsByCategory('skin')).toHaveLength(27);
    expect(cosmeticsByCategory('trail')).toHaveLength(22);
    expect(cosmeticsByCategory('particles')).toHaveLength(19);
    expect(cosmeticsByCategory('palette')).toHaveLength(14);
    expect(cosmeticsByCategory('victory')).toHaveLength(12);
    expect(ACHIEVEMENT_MAP.all_levels.target).toBe(61);
    expect(ACHIEVEMENT_MAP.shards_all.target).toBe(183);
    expect(ACHIEVEMENT_MAP.stars_all.target).toBe(183);
    expect(SKIN_COLORS.peau_cristal).toBeTruthy();
    expect(SKIN_COLORS.aile_prisme).toBeTruthy();
    expect(TRAIL_COLORS.faisceau).toBeTruthy();
    expect(TRAIL_COLORS.eclat_cristal).toBeTruthy();
    expect(PALETTE_COLORS.quartz).toBeTruthy();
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
    save.stats.libreCompletions = 1;
    save.stats.vlm9Shared = 1;
    save.stats.vlm9Imported = 1;
    const ctx = makeContext(save);
    expect(ctx.worldCompleted[14]).toBe(true);
    for (const c of COSMETICS) expect(c.unlocked(ctx), c.id).toBe(true);
    const sync = syncUnlocks(save);
    expect(sync.newAchievements).toEqual(expect.arrayContaining(['world_cristaux', 'cristaux_master', 'cristaux_bris', 'cristaux_danse', 'le_prisme', 'libre_test', 'libre_partage', 'libre_import']));
    expect(sync.newCosmetics).toEqual(expect.arrayContaining(['peau_cristal', 'aile_prisme', 'faisceau', 'eclat_cristal', 'mille_eclats', 'faisceaux', 'quartz', 'grand_prisme']));
  });

  it('met le Musée à jour : 15 mondes, 11 Gardiens, 26 concepts, 73 musiques', () => {
    expect(WORLD_CONCEPTS).toHaveLength(15);
    expect(GUARDIAN_CONCEPTS).toHaveLength(11);
    expect(CONCEPT_BOOK).toHaveLength(26);
    expect(MUSEUM_TRACKS).toHaveLength(73);
    const w15 = WORLD_CONCEPTS.find((w) => w.id === 'world-14')!;
    expect(w15.name).toBe('Les Cristaux');
    expect(w15.roman).toBe('XV');
    expect(w15.creation.length).toBeGreaterThan(80);
    expect(w15.levels).toEqual(['Le Seuil de Quartz', 'La Galerie de Verre', 'Le Cœur de Prisme', 'La Couronne d’Éclats']);
    const g11 = GUARDIAN_CONCEPTS.find((g) => g.id === 'guardian-boss11')!;
    expect(g11.roman).toBe('XI');
    expect(g11.name).toBe('Le Prisme');
    expect(g11.creation.length).toBeGreaterThan(80);
    expect(g11.subtitle).toContain('182 BPM');
    for (const id of ['refraction', 'spectre', 'eclat_blanc', 'couronne_cristal']) {
      expect(MUSEUM_TRACKS.find((t) => t.id === id)?.origin).toContain('Cristaux');
    }
    expect(MUSEUM_TRACKS.find((t) => t.id === 'le_prisme')?.origin).toContain('Le Prisme');
    expect(MUSEUM_TRACKS.filter((t) => /XV · Les Cristaux/.test(t.origin))).toHaveLength(4);
    expect(worldArtSvg(14)).toContain('<svg');
    expect(guardianArtSvg(10, '#ffb86b', '#8fd8ff')).toContain('<svg');
  });

  it('reste compatible avec les sauvegardes v2.8 (libreLevels et nouvelles stats à zéro)', () => {
    const old = defaultSave() as unknown as Record<string, unknown>;
    delete old.libreLevels;
    const stats = old.stats as Record<string, unknown>;
    for (const k of ['crystalCrossed', 'crystalBeats', 'libreTries', 'libreCompletions', 'vlm9Shared', 'vlm9Imported']) delete stats[k];
    old.levels = { l57: { ...emptyLevelRecord(), completed: true, stars: 3 } };
    old.editorLevels = [EXAMPLE_LEVELS[0]];
    const migrated = normalizeSave(JSON.parse(JSON.stringify(old)));
    expect(migrated.levels.l57.completed).toBe(true);
    expect(migrated.stats.crystalCrossed).toBe(0);
    expect(migrated.stats.crystalBeats).toBe(0);
    expect(migrated.stats.libreCompletions).toBe(0);
    expect(migrated.stats.vlm9Shared).toBe(0);
    expect(migrated.stats.vlm9Imported).toBe(0);
    expect(migrated.libreLevels).toEqual([]);
    expect(migrated.editorLevels).toHaveLength(1);
    expect(isBossUnlocked(migrated, 'boss11')).toBe(false);
    // Un niveau libre VLM9- importé survit au rechargement.
    const lv = newLibreLevel();
    const back = decodeLibreCode(encodeLibreCode(lv))!;
    migrated.libreLevels.push(back);
    const again = normalizeSave(JSON.parse(JSON.stringify(migrated)));
    expect(again.libreLevels).toHaveLength(1);
    expect(again.libreLevels[0].elements.some((e) => e.t === 'C')).toBe(true);
    expect(again.libreLevels[0].elements.some((e) => e.t === 'M')).toBe(true);
  });

  it('respecte le budget 3D annoncé', () => {
    expect(RENDER_BUDGET.maxDrawCallsGameplay).toBeLessThanOrEqual(40);
    expect(RENDER_BUDGET.maxTrianglesHigh).toBeLessThanOrEqual(90000);
    expect(RENDER_BUDGET.lights).toBe(3);
  });
});
