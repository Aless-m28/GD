import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/audio/tracks';
import { simulateBot } from '../src/game/bot';
import { BOSSES, getBoss } from '../src/game/bosses';
import { LevelBuilder } from '../src/game/builder';
import {
  decodeDefiCode,
  decodeEditorCode,
  encodeDefiCode,
  encodeEditorCode,
  EXAMPLE_LEVELS,
  newEditorLevel,
} from '../src/game/editor';
import { CAMPAIGN_LEVELS, getLevel } from '../src/game/levels';
import { CHALLENGES } from '../src/game/modes';
import { STORY } from '../src/game/story';
import { RENDER_BUDGET } from '../src/game/renderer3d';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  COSMETIC_MAP,
  COSMETICS,
  WORLD_SIZE,
  makeContext,
  syncUnlocks,
} from '../src/game/progression';
import {
  commitDefi,
  commitEcho,
  commitShare,
  defaultSave,
  emptyLevelRecord,
  isBossUnlocked,
  normalizeSave,
} from '../src/game/save';
import { computeResult, createRun, isOnBeat } from '../src/game/sim';
import {
  CONCEPT_BOOK,
  GUARDIAN_CONCEPTS,
  MUSEUM_FRAGMENTS,
  MUSEUM_TRACKS,
  WORLD_CONCEPTS,
  guardianArtSvg,
  worldArtSvg,
} from '../src/game/museum';
import { ECHO_DELAY_MODE, GROUND_Y, TICK } from '../src/game/types';
import { LEVEL_LOOKS, WORLDS, themeForLevel, themeForWorld } from '../src/game/worlds';

describe('v2.5 — Monde XI : Les Serres de Verre', () => {
  it('ajoute 4 niveaux (42 à 45), un onzième monde, 4 pistes et 5 pistes au total', () => {
    const worldXI = CAMPAIGN_LEVELS.filter((l) => l.world === 10);
    expect(worldXI.map((l) => l.id)).toEqual(['l42', 'l43', 'l44', 'l45']);
    expect(worldXI.map((l) => l.index)).toEqual([41, 42, 43, 44]);
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    expect(WORLDS).toHaveLength(15);
    expect(WORLDS[10].roman).toBe('XI');
    expect(WORLDS[10].name).toBe('Les Serres de Verre');
    expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    expect(Object.keys(TRACKS)).toHaveLength(73);
    expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(61);
    expect(worldXI.map((l) => l.trackId)).toEqual(['serres', 'rosiers', 'glycine', 'verrieres']);
    for (const l of worldXI) {
      expect(TRACKS[l.trackId]).toBeTruthy();
      expect(TRACKS[l.trackId].bpm).toBe(l.bpm);
      expect(l.noMirror).toBe(true);
      expect(l.mechanics).toContain('glass');
      expect(l.shards).toHaveLength(3);
      expect((l.glassWalls ?? []).length).toBeGreaterThanOrEqual(5);
    }
    expect(TRACKS.jardiniere.bpm).toBe(160);
  });

  it('donne à chaque niveau des Serres son identité visuelle : art, palette et lumière propres', () => {
    const levels = ['l42', 'l43', 'l44', 'l45'].map((id) => getLevel(id)!);
    const themes = levels.map((l) => themeForLevel(l));
    expect(new Set(themes.map((t) => t.art)).size).toBe(4);
    expect(new Set(themes.map((t) => t.sky[0])).size).toBe(4);
    expect(new Set(themes.map((t) => t.accent + t.accent2)).size).toBe(4);
    expect(new Set(themes.map((t) => t.light)).size).toBe(4);
    for (const l of levels) expect(LEVEL_LOOKS[l.id]).toBeTruthy();
    expect(themeForWorld(10).name).toBe('Les Serres de Verre');
  });

  it('le bot termine les 4 niveaux avec 3 fragments, zéro chute et toutes les parois brisées en rythme', () => {
    for (const id of ['l42', 'l43', 'l44', 'l45']) {
      const level = getLevel(id)!;
      const r = simulateBot(level);
      const ctx = `${id}: finished=${r.finished} deaths=${r.deaths} shards=${r.result.shardCount} time=${r.time.toFixed(2)} par=${level.parTime} cause=${r.deathCause}`;
      expect(r.finished, ctx).toBe(true);
      expect(r.deaths, ctx).toBe(0);
      expect(r.result.shards, ctx).toEqual([true, true, true]);
      expect(r.result.stars, ctx).toBe(3);
      expect(r.time, ctx).toBeLessThanOrEqual(level.parTime);
      expect(r.cueIndex, ctx).toBe(r.cueCount);
      expect(r.state.glassBroken, ctx).toBeGreaterThanOrEqual(5);
      expect(r.state.glassMisses, ctx).toBe(0);
    }
  });
});

describe('v2.5 — Parois de verre : la mécanique', () => {
  function glassLevel(atBeat: number) {
    const b = new LevelBuilder({
      id: 'test-glass',
      index: 0,
      world: 10,
      name: 'Verre test',
      subtitle: 'test',
      difficulty: 'Normal',
      bpm: 120,
      lengthBeats: 8,
      trackId: 'serres',
      mechanics: ['jump', 'double', 'dash', 'glass'],
      noMirror: true,
    });
    b.glass(atBeat);
    return b.build();
  }

  it('sur le temps, la paroi éclate et le passage reste libre', () => {
    const level = glassLevel(4);
    const r = simulateBot(level);
    expect(r.finished).toBe(true);
    expect(r.deaths).toBe(0);
    expect(r.state.glassBroken).toBe(1);
    expect(r.state.glassMisses).toBe(0);
    expect(r.state.brokenGlass).toEqual([true]);
  });

  it('hors tempo, la paroi résiste et coûte une tentative', () => {
    const level = glassLevel(4.5);
    const r = simulateBot(level, { stopOnFirstDeath: true });
    expect(r.finished).toBe(false);
    expect(r.deathCause).toBe('glass');
    expect(r.state.glassMisses).toBe(1);
    expect(r.state.glassBroken).toBe(0);
    expect(r.state.deaths).toBeGreaterThanOrEqual(1);
  });

  it('isOnBeat accepte le temps et refuse le contretemps', () => {
    const level = getLevel('l42')!;
    expect(isOnBeat(level, 60 / level.bpm)).toBe(true);
    expect(isOnBeat(level, 0.5 * (60 / level.bpm))).toBe(false);
  });
});

describe('v2.5 — La Jardinière, septième Gardienne', () => {
  it('déclare un 7e Gardien à 3 phases avec vrilles, racines, musique dédiée et récompense', () => {
    expect(BOSSES).toHaveLength(11);
    const boss = getBoss('boss7')!;
    expect(boss.name).toBe('La Jardinière');
    expect(boss.order).toBe(6);
    expect(boss.level.boss!.phases).toHaveLength(3);
    expect(boss.level.trackId).toBe('jardiniere');
    expect(boss.level.boss!.palette[0]).toBe('#8df5c4');
    const kinds = new Set((boss.level.bossAttacks ?? []).map((a) => a.kind));
    expect(kinds.has('tendril')).toBe(true);
    expect(kinds.has('root')).toBe(true);
    expect((boss.level.bossAttacks ?? []).filter((a) => a.kind === 'tendril').length).toBeGreaterThan(8);
    expect((boss.level.bossAttacks ?? []).filter((a) => a.kind === 'root').length).toBeGreaterThan(8);
    expect(TRACKS[boss.level.trackId].title).toBe('La Jardinière');
  });

  it('le bot vainc La Jardinière sans chute', () => {
    const boss = getBoss('boss7')!;
    const r = simulateBot(boss.level, { mode: 'boss' });
    const ctx = `finished=${r.finished} deaths=${r.deaths} time=${r.time.toFixed(2)} cause=${r.deathCause}`;
    expect(r.finished, ctx).toBe(true);
    expect(r.deaths, ctx).toBe(0);
    expect(r.state.bossDefeated, ctx).toBe(true);
    expect(r.state.bossHp, ctx).toBe(0);
  });

  it('se débloque après les quatre niveaux des Serres et accorde succès et cosmétiques', () => {
    const save = defaultSave();
    expect(isBossUnlocked(save, 'boss7')).toBe(false);
    for (const id of ['l42', 'l43', 'l44', 'l45', 'l46', 'l47', 'l48', 'l49']) {
      save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    }
    expect(isBossUnlocked(save, 'boss7')).toBe(true);
    save.bosses.boss7 = { defeated: true, bestTime: 45, completions: 1, deaths: 0, bestAccuracy: 95 };
    const sync = syncUnlocks(save);
    expect(sync.newAchievements).toEqual(expect.arrayContaining(['jardiniere', 'world_serres']));
    expect(sync.newCosmetics).toEqual(expect.arrayContaining(['jardiniere', 'floraison', 'serre', 'serres']));
    expect(COSMETIC_MAP.jardiniere.category).toBe('skin');
    expect(COSMETIC_MAP.floraison.category).toBe('victory');
  });
});

describe('v2.5 — Partage VLM3- et Défi d’un ami', () => {
  it('encode et décode chaque exemple en VLM3-, plus court qu’un code VLM2- équivalent', () => {
    for (const ex of EXAMPLE_LEVELS) {
      const code = encodeEditorCode(ex);
      expect(code.startsWith('VLM3-')).toBe(true);
      expect(code).not.toMatch(/\s/);
      const back = decodeEditorCode(`  ${code}\n`)!;
      expect(back).toBeTruthy();
      expect(back.name).toBe(ex.name);
      expect(back.bpm).toBe(ex.bpm);
      expect(back.trackId).toBe(ex.trackId);
      expect(back.world).toBe(ex.world);
      expect(back.cols).toBe(ex.cols);
      expect(back.rows).toBe(ex.rows);
      expect(back.elements).toEqual(ex.elements);
    }
    // Un niveau dense : VLM3- doit battre le VLM2- non compressé.
    const lv = newEditorLevel();
    lv.cols = 44;
    lv.elements = [];
    for (let c = 4; c < 40; c += 2) lv.elements.push({ t: 'T', c, r: 2 });
    for (let c = 3; c < 40; c += 3) lv.elements.push({ t: 'P', c, r: 0 });
    const v3 = encodeEditorCode(lv);
    const min = { v: 2, n: lv.name, b: lv.bpm, t: lv.trackId, w: lv.world, c: lv.cols, r: lv.rows, e: lv.elements.map((e) => [e.t, e.c, e.r]) };
    const v2 = 'VLM2-' + btoa(unescape(encodeURIComponent(JSON.stringify(min)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(v3.length).toBeLessThan(v2.length);
  });

  it('reste compatible avec les codes VLM2- existants', () => {
    const lv = EXAMPLE_LEVELS[0];
    const min = { v: 2, n: lv.name, b: lv.bpm, t: lv.trackId, w: lv.world, c: lv.cols, r: lv.rows, e: lv.elements.map((e) => [e.t, e.c, e.r]) };
    const legacy = 'VLM2-' + btoa(unescape(encodeURIComponent(JSON.stringify(min)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const back = decodeEditorCode(legacy)!;
    expect(back).toBeTruthy();
    expect(back.name).toBe(lv.name);
    expect(back.elements).toEqual(lv.elements);
    expect(decodeEditorCode('VLM3-@@@')).toBeNull();
    expect(decodeEditorCode('VLM2-@@@')).toBeNull();
  });

  it('le code défi contient le niveau complet, le créateur et son score, hors ligne', () => {
    const lv = EXAMPLE_LEVELS[3];
    const code = encodeDefiCode(lv, 'Alessio', 4200);
    expect(code.startsWith('VLM3-')).toBe(true);
    const defi = decodeDefiCode(code)!;
    expect(defi).toBeTruthy();
    expect(defi.author).toBe('Alessio');
    expect(defi.score).toBe(4200);
    expect(defi.level.name).toBe(lv.name);
    expect(defi.level.elements).toEqual(lv.elements);
    // Un simple code de niveau reste jouable en défi (créateur par défaut).
    const plain = decodeDefiCode(encodeEditorCode(lv))!;
    expect(plain.author).toBe('Un ami');
    expect(plain.score).toBe(1500);
    expect(decodeDefiCode('n’importe quoi')).toBeNull();
  });

  it('compare le score au créateur et débloque succès et cosmétiques', () => {
    const level = getLevel('l01')!;
    const save = defaultSave();
    const state = createRun(level, { mode: 'defi' });
    state.finished = true;
    state.realTime = 30;
    state.score = 5000;
    const res = { ...computeResult(state), finished: true, score: 5000 };
    const win = commitDefi(save, state, res, 3000, 'Alessio');
    expect(win.beaten).toBe(true);
    expect(win.score).toBe(5000);
    expect(win.creatorScore).toBe(3000);
    expect(save.stats.defisPlayed).toBe(1);
    expect(save.stats.defisBeaten).toBe(1);
    expect(save.achievements.defi_ami).toBeDefined();
    expect(save.cosmeticsUnlocked).toEqual(expect.arrayContaining(['vrille', 'roses']));
    const lose = commitDefi(save, state, { ...res, score: 2000 }, 3000, 'Alessio');
    expect(lose.beaten).toBe(false);
    expect(save.stats.defisBeaten).toBe(1);
  });

  it('compte les partages VLM3- et débloque « Partageur » et les Graines de Lumière', () => {
    const save = defaultSave();
    commitShare(save);
    expect(save.stats.vlm3Shared).toBe(1);
    expect(save.achievements.partage_vlm3).toBeDefined();
    expect(save.cosmeticsUnlocked).toContain('graines');
  });
});

describe('v2.5 — Mode Écho', () => {
  it('le fantôme rejoue avec 1,5 s de décalage et battre son fantôme débloque succès et cosmétique', () => {
    expect(ECHO_DELAY_MODE).toBe(1.5);
    const level = getLevel('l01')!;
    const save = defaultSave();
    const state = createRun(level, { mode: 'echo' });
    state.finished = true;
    state.realTime = 28;
    const res = computeResult(state);
    const win = commitEcho(save, state, { ...res, finished: true, time: 28 }, 30);
    expect(win.beaten).toBe(true);
    expect(save.stats.echoRuns).toBe(1);
    expect(save.stats.echoWon).toBe(1);
    expect(save.achievements.echo_battu).toBeDefined();
    expect(save.cosmeticsUnlocked).toContain('petales');
    // Terminer derrière le fantôme ne compte pas comme une victoire.
    const lose = commitEcho(save, state, { ...res, finished: true, time: 33 }, 30);
    expect(lose.beaten).toBe(false);
    expect(save.stats.echoWon).toBe(1);
    // Sans fantôme enregistré, pas de victoire.
    const none = commitEcho(save, state, { ...res, finished: true, time: 10 }, null);
    expect(none.beaten).toBe(false);
  });
});

describe('v2.5 — Succès, cosmétiques, Musée et sauvegardes', () => {
  it('ajoute 6 succès et 8 cosmétiques, tous déblocables par le jeu', () => {
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(COSMETICS).toHaveLength(94);
    for (const id of ['world_serres', 'verre_dix', 'jardiniere', 'echo_battu', 'defi_ami', 'partage_vlm3']) {
      expect(ACHIEVEMENT_MAP[id], id).toBeTruthy();
    }
    for (const id of ['serre', 'jardiniere', 'vrille', 'petales', 'graines', 'roses', 'serres', 'floraison']) {
      expect(COSMETIC_MAP[id], id).toBeTruthy();
    }
    expect(ACHIEVEMENT_MAP.all_levels.target).toBe(61);
    expect(ACHIEVEMENT_MAP.shards_all.target).toBe(183);
    expect(ACHIEVEMENT_MAP.stars_all.target).toBe(183);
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
    save.stats.needlesPassed = 10;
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
    expect(sync.newAchievements).toEqual(expect.arrayContaining(['world_serres', 'verre_dix', 'jardiniere', 'echo_battu', 'defi_ami', 'partage_vlm3']));
  });

  it('met le Musée à jour : 11 mondes, 7 Gardiens, 53 musiques, 69 succès, 62 cosmétiques', () => {
    expect(WORLD_CONCEPTS).toHaveLength(15);
    expect(GUARDIAN_CONCEPTS).toHaveLength(11);
    expect(CONCEPT_BOOK).toHaveLength(26);
    expect(MUSEUM_TRACKS).toHaveLength(73);
    expect(MUSEUM_TRACKS.filter((t) => /Serres/.test(t.origin))).toHaveLength(4);
    expect(MUSEUM_TRACKS.find((t) => t.id === 'jardiniere')?.origin).toContain('Jardinière');
    expect(GUARDIAN_CONCEPTS.find((g) => g.id === 'guardian-boss7')?.roman).toBe('VII');
    expect(WORLD_CONCEPTS.find((w) => w.id === 'world-10')?.name).toBe('Les Serres de Verre');
    expect(worldArtSvg(10)).toContain('<svg');
    expect(guardianArtSvg(6, '#8df5c4', '#ff8fb8')).toContain('<svg');
    expect(MUSEUM_FRAGMENTS).toHaveLength(23);
  });

  it('reste compatible avec les sauvegardes v2.4 (nouvelles stats à zéro, anciens codes lisibles)', () => {
    const old = defaultSave() as unknown as Record<string, unknown>;
    const stats = old.stats as Record<string, unknown>;
    for (const k of ['glassBroken', 'glassMisses', 'echoRuns', 'echoWon', 'defisPlayed', 'defisBeaten', 'vlm3Shared']) delete stats[k];
    old.levels = { l41: { ...emptyLevelRecord(), completed: true, stars: 3 } };
    const migrated = normalizeSave(JSON.parse(JSON.stringify(old)));
    expect(migrated.levels.l41.completed).toBe(true);
    expect(migrated.stats.glassBroken).toBe(0);
    expect(migrated.stats.glassMisses).toBe(0);
    expect(migrated.stats.echoRuns).toBe(0);
    expect(migrated.stats.echoWon).toBe(0);
    expect(migrated.stats.defisPlayed).toBe(0);
    expect(migrated.stats.defisBeaten).toBe(0);
    expect(migrated.stats.vlm3Shared).toBe(0);
    expect(migrated.bosses.boss7).toBeUndefined();
    expect(migrated.stats.relaisRuns).toBe(0);
  });

  it('respecte le budget 3D annoncé', () => {
    expect(RENDER_BUDGET.maxDrawCallsGameplay).toBeLessThanOrEqual(40);
    expect(RENDER_BUDGET.maxTrianglesHigh).toBeLessThanOrEqual(90000);
    expect(RENDER_BUDGET.lights).toBe(3);
  });
});

describe('v2.5 — Gain de rythme sur les Serres', () => {
  it('franchir une paroi sur le temps augmente le compteur de combo rythmique', () => {
    for (const id of ['l42', 'l43', 'l44', 'l45']) {
      const r = simulateBot(getLevel(id)!);
      expect(r.state.maxCombo, id).toBeGreaterThanOrEqual(1);
      expect(r.result.accuracy, id).toBeGreaterThan(15);
    }
  });
});
