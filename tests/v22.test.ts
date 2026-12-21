import { describe, expect, it } from 'vitest';
import { BOSSES, getBoss } from '../src/game/bosses';
import { simulateBot } from '../src/game/bot';
import { LevelBuilder } from '../src/game/builder';
import {
  decodeEditorCode,
  EDITOR_BPM_MAX,
  EDITOR_BPM_MIN,
  EDITOR_CODE_PREFIX,
  EDITOR_COLS_MAX,
  EDITOR_COLS_MIN,
  EDITOR_ROWS_MAX,
  EDITOR_ROWS_MIN,
  EDITOR_TOOLS,
  EXAMPLE_LEVELS,
  editorMechanics,
  editorToLevel,
  encodeEditorCode,
  newEditorLevel,
  sanitizeEditorLevel,
} from '../src/game/editor';
import { CAMPAIGN_LEVELS, getLevel } from '../src/game/levels';
import { MARATHON_COUNT, MARATHON_TOP, pickMarathonLevels, sortMarathonRuns } from '../src/game/marathon';
import { ACHIEVEMENTS, ACHIEVEMENT_MAP, COSMETICS, COSMETIC_MAP, makeContext, syncUnlocks, WORLD_SIZE } from '../src/game/progression';
import { RENDER_BUDGET } from '../src/game/renderer3d';
import { commitEditorPlay, commitMarathon, defaultSave, normalizeSave, SaveManager, emptyLevelRecord } from '../src/game/save';
import { beatAtX, createRun, floatOffsetAt, inReverseAt, pulseDangerous } from '../src/game/sim';
import { GROUND_Y, Level, TICK, EMPTY_INPUT, InputFrame } from '../src/game/types';
import { TRACKS } from '../src/audio/tracks';
import { WORLDS, themeForWorld } from '../src/game/worlds';
import { renderBudgetSummary } from './_render_probe';

describe('v2.2 — L’Atelier : éditeur complet', () => {
  it('propose tous les éléments du jeu, une grille bornée et un niveau neuf jouable', () => {
    const types = EDITOR_TOOLS.map((t) => t.t);
    for (const t of ['T', 'P', 'R', 'B', 'F', 'O', 'L', 'V', 'W', 'I', 'E', '*', 'erase']) expect(types, t).toContain(t);
    expect(EDITOR_TOOLS.every((t) => t.label.length > 2 && t.icon.length > 2 && t.hint.length > 6)).toBe(true);
    const lv = newEditorLevel();
    expect(lv.cols).toBeGreaterThanOrEqual(EDITOR_COLS_MIN);
    expect(lv.cols).toBeLessThanOrEqual(EDITOR_COLS_MAX);
    expect(lv.rows).toBeGreaterThanOrEqual(EDITOR_ROWS_MIN);
    expect(lv.rows).toBeLessThanOrEqual(EDITOR_ROWS_MAX);
    expect(lv.trackId).toBeTruthy();
    expect(TRACKS[lv.trackId]).toBeTruthy();
    // Bornes et assainissement.
    const clamped = sanitizeEditorLevel({ id: 'x', name: '', bpm: 999, cols: 999, rows: 1, world: 99, trackId: 'inconnu', elements: [{ t: 'P', c: 500, r: 99 }, { t: '*', c: 1, r: 1 }, { t: '*', c: 2, r: 1 }, { t: '*', c: 3, r: 1 }, { t: '*', c: 4, r: 1 }, { t: 'Z', c: 0, r: 0 }] })!;
    expect(clamped.bpm).toBe(EDITOR_BPM_MAX);
    expect(clamped.cols).toBe(EDITOR_COLS_MAX);
    expect(clamped.rows).toBe(EDITOR_ROWS_MIN);
    expect(clamped.world).toBe(WORLDS.length - 1);
    expect(clamped.trackId).toBe('eveil');
    expect(clamped.elements.filter((e) => e.t === '*').length).toBe(3);
    expect(clamped.elements.every((e) => e.t !== ('Z' as never))).toBe(true);
    expect(sanitizeEditorLevel({ bpm: 1 } as never)!.bpm).toBe(EDITOR_BPM_MIN);
    // Un niveau neuf se compile en vrai niveau : chrono, étoiles, porte de fin.
    const level = editorToLevel(lv);
    expect(level.id).toBe(`ed:${lv.id}`);
    expect(level.noMirror).toBe(true);
    expect(level.finishX).toBeGreaterThan(level.startX);
    expect(level.shards.length).toBe(2);
    expect(level.trackId).toBe(lv.trackId);
    expect(editorMechanics(lv)).toEqual(expect.arrayContaining(['jump', 'double', 'dash', 'chrono']));
  });

  it('exporte et importe un code texte court, et refuse les codes invalides', () => {
    for (const ex of EXAMPLE_LEVELS) {
      const code = encodeEditorCode(ex);
      expect(code.startsWith(EDITOR_CODE_PREFIX)).toBe(true);
      expect(code.length).toBeLessThanOrEqual(400);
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
      const a = editorToLevel(ex);
      const b = editorToLevel(back);
      expect(b.finishX).toBe(a.finishX);
      expect(b.hazards.length).toBe(a.hazards.length);
      expect(b.solids.length).toBe(a.solids.length);
      expect(b.shards.length).toBe(a.shards.length);
    }
    expect(decodeEditorCode('')).toBeNull();
    expect(decodeEditorCode('VLM1-abc')).toBeNull();
    expect(decodeEditorCode('VLM2-@@@')).toBeNull();
    expect(decodeEditorCode(`${EDITOR_CODE_PREFIX}${btoa('{"v":1}')}`)).toBeNull();
  });

  it('offre 20 exemples variés couvrant tous les éléments', () => {
    expect(EXAMPLE_LEVELS).toHaveLength(20);
    expect(new Set(EXAMPLE_LEVELS.map((l) => l.id)).size).toBe(20);
    const used = new Set(EXAMPLE_LEVELS.flatMap((l) => l.elements.map((e) => e.t)));
    for (const t of ['T', 'P', 'R', 'B', 'F', 'O', 'L', 'V', 'W', 'I', 'E', 'X', '*']) expect(used, t).toContain(t);
    const worlds = new Set(EXAMPLE_LEVELS.map((l) => l.world));
    expect(worlds.size).toBeGreaterThanOrEqual(7);
    expect(new Set(EXAMPLE_LEVELS.map((l) => l.bpm)).size).toBeGreaterThanOrEqual(10);
  });

  it('chaque exemple est jouable comme un vrai niveau : le bot termine avec 3 fragments et zéro chute', () => {
    for (const ex of EXAMPLE_LEVELS) {
      const level = editorToLevel(ex);
      const r = simulateBot(level);
      expect(r.finished, `${ex.id} ${ex.name}`).toBe(true);
      expect(r.deaths, `${ex.id}`).toBe(0);
      expect(r.result.shardCount, `${ex.id}`).toBe(3);
      expect(r.result.stars, `${ex.id}`).toBe(3);
    }
  }, 180000);

  it('enregistre les essais et les étoiles d’un niveau de l’Atelier dans la sauvegarde', () => {
    const save = defaultSave();
    const lv = JSON.parse(JSON.stringify(EXAMPLE_LEVELS[0])) as ReturnType<typeof newEditorLevel>;
    save.editorLevels.push(lv);
    const level = editorToLevel(lv);
    const r = simulateBot(level);
    const out = commitEditorPlay(save, lv.id, r.state, r.result);
    expect(out.bestTime).toBeGreaterThan(0);
    expect(out.stars).toBe(3);
    expect(save.editorLevels[0].completed).toBe(true);
    expect(save.stats.editorTries).toBe(1);
    expect(save.stats.editorCompletions).toBe(1);
    expect(out.sync.newAchievements).toContain('atelier_tester');
    // Un abandon compte comme essai mais ne complète pas.
    const failRes = { ...r.result, finished: false };
    const r2 = simulateBot(level);
    r2.result.finished = false;
    commitEditorPlay(save, lv.id, r2.state, { ...failRes, finished: false });
    expect(save.stats.editorTries).toBe(2);
    expect(save.stats.editorCompletions).toBe(1);
  }, 60000);

  it('conserve les niveaux de l’Atelier et le marathon dans une sauvegarde exportée/importée', () => {
    const save = defaultSave();
    const lv = newEditorLevel();
    lv.name = 'Mon seuil';
    lv.elements.push({ t: 'T', c: 8, r: 3 }, { t: 'R', c: 13, r: 0 });
    save.editorLevels.push(lv);
    save.marathon.runs = [{ time: 320.5, seed: 42, date: 1000, deaths: 0 }];
    save.marathon.bestTime = 320.5;
    save.marathon.completed = true;
    const mgr = new SaveManager();
    const back = mgr.importString(mgr.exportString(save));
    expect(back.editorLevels).toHaveLength(1);
    expect(back.editorLevels[0].name).toBe('Mon seuil');
    expect(back.editorLevels[0].elements).toHaveLength(lv.elements.length);
    expect(back.marathon.runs).toHaveLength(1);
    expect(back.marathon.bestTime).toBe(320.5);
  });
});

describe('v2.2 — Monde IX : L’Horloge Inverse', () => {
  it('ajoute 4 niveaux, 4 musiques, un neuvième monde et une mécanique de temps inversé', () => {
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    expect(WORLDS).toHaveLength(15);
    expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    expect(Object.keys(TRACKS)).toHaveLength(73);
    expect(WORLDS[8].roman).toBe('IX');
    expect(WORLDS[8].name).toBe("L'Horloge Inverse");
    expect(WORLDS[8].art).toBe('inverse');
    const inv = CAMPAIGN_LEVELS.filter((l) => l.world === 8);
    expect(inv.map((l) => l.id)).toEqual(['l34', 'l35', 'l36', 'l37']);
    expect(inv.map((l) => l.trackId)).toEqual(['aiguille', 'contretemps', 'heures', 'inverse']);
    expect(inv.map((l) => l.bpm)).toEqual([TRACKS.aiguille.bpm, TRACKS.contretemps.bpm, TRACKS.heures.bpm, TRACKS.inverse.bpm]);
    expect(inv.every((l) => l.mechanics.includes('reverse') && l.noMirror)).toBe(true);
    expect(inv.filter((l) => l.difficulty === 'Master').map((l) => l.id)).toEqual(['l36', 'l37']);
    for (const l of inv) {
      expect(l.reverseZones && l.reverseZones.length, l.id).toBeGreaterThan(0);
      expect(l.hazards.some((h) => h.pulse), `${l.id} pulse`).toBe(true);
    }
    // Le niveau 37 mêle rebond, couloirs et temps inversé.
    const last = getLevel('l37')!;
    expect(last.mechanics).toEqual(expect.arrayContaining(['bounce', 'lanes', 'reverse']));
    expect(last.lanes).toBe(3);
    expect((last.bounceWalls ?? []).length).toBeGreaterThan(0);
    // L'Atelier peut régler son tempo et sa musique sur ces nouvelles pistes.
    expect(TRACKS.contretemps.bpm).toBe(160);
    expect(TRACKS.heures.bpm).toBe(166);
    expect(TRACKS.inverse.bpm).toBe(172);
    expect(themeForWorld(8).id).toBe(8);
  });

  it('le temps remonte : beat nié en zone inversée, piques dans l’ordre inverse, plateformes à l’envers', () => {
    const l34 = getLevel('l34')!;
    const z = l34.reverseZones![0];
    expect(inReverseAt(l34, z.x + z.w / 2)).toBe(true);
    expect(inReverseAt(l34, z.x - 20)).toBe(false);
    expect(beatAtX(l34, z.x + 10, 12.5)).toBe(-12.5);
    expect(beatAtX(l34, z.x - 10, 12.5)).toBe(12.5);
    // Pulsation : une pique allumée sur le beat normal est éteinte sur le beat inversé.
    const p = { periodBeats: 6, activeBeats: 2.4, offsetBeats: 0 };
    expect(pulseDangerous(p, 1, false)).toBe(true);
    expect(pulseDangerous(p, 1, true)).toBe(pulseDangerous(p, -1, false));
    expect(pulseDangerous(p, 1, true)).not.toBe(pulseDangerous(p, 1, false));
    // Dalle flottante : dans une zone inversée, son offset est celui du beat opposé.
    const b = new LevelBuilder({ id: 'rev_test', index: 0, world: 8, name: 'Rev', subtitle: 'test', difficulty: 'Normal', bpm: 120, lengthBeats: 64, trackId: 'inverse', mechanics: ['jump', 'reverse'] });
    b.reverseZone(10, 8);
    b.floatSlab(12, 1.6, 60, { amp: 10, periodBeats: 4 });
    b.floatSlab(20, 1.6, 60, { amp: 10, periodBeats: 4 });
    const lvl = b.build();
    const slabIn = lvl.solids.find((s) => s.float && s.x > b.X(10) && s.x < b.X(18))!;
    const slabOut = lvl.solids.find((s) => s.float && s.x > b.X(19))!;
    expect(slabIn && slabOut).toBeTruthy();
    expect(floatOffsetAt(lvl, slabIn, 2.5)).toBeCloseTo(floatOffsetAt(lvl, slabOut, -2.5), 6);
    expect(floatOffsetAt(lvl, slabIn, 2.5)).not.toBeCloseTo(floatOffsetAt(lvl, slabOut, 2.5), 6);
  });

  it('le bot termine les quatre niveaux du monde IX sans chute', () => {
    for (const id of ['l34', 'l35', 'l36', 'l37']) {
      const r = simulateBot(getLevel(id)!);
      expect(r.finished, id).toBe(true);
      expect(r.deaths, id).toBe(0);
    }
  }, 180000);
});

describe('v2.2 — Le Régisseur Inversé et le Marathon', () => {
  it('déclare le cinquième Gardien : 3 phases lisibles, 3 couloirs, piste dédiée', () => {
    expect(BOSSES).toHaveLength(11);
    const boss = getBoss('boss5')!;
    expect(boss.name).toMatch(/Régisseur Inversé/);
    expect(boss.order).toBe(4);
    expect(boss.level.boss!.phases).toHaveLength(3);
    expect(boss.level.boss!.phases[2].label.length).toBeGreaterThan(4);
    expect(boss.level.lanes).toBe(3);
    expect(boss.level.trackId).toBe('inverse');
    expect(TRACKS.inverse.drums).toBe('boss');
    expect(boss.level.bossAttacks!.length).toBeGreaterThan(12);
    // Les attaques hautes sont annoncées une mesure à l'avance.
    for (const a of boss.level.bossAttacks!) {
      expect(a.hitBeat - a.tellBeat).toBeCloseTo(4, 5);
    }
  });

  it('le bot vainct Le Régisseur Inversé en brisant ses trois paliers', () => {
    const boss = getBoss('boss5')!;
    const r = simulateBot(boss.level, { mode: 'boss' });
    expect(r.finished).toBe(true);
    expect(r.deaths).toBe(0);
    expect(r.state.bossHp).toBe(0);
  }, 60000);

  it('tire 5 niveaux distincts, déterministes et à difficulté croissante pour le Marathon', () => {
    const a = pickMarathonLevels(12345, MARATHON_COUNT);
    const b = pickMarathonLevels(12345, MARATHON_COUNT);
    const c = pickMarathonLevels(54321, MARATHON_COUNT);
    expect(a).toHaveLength(5);
    expect(a.every((l) => CAMPAIGN_LEVELS.includes(l))).toBe(true);
    expect(new Set(a.map((l) => l.id)).size).toBe(5);
    expect(a.map((l) => l.id)).toEqual(b.map((l) => l.id));
    expect(a.map((l) => l.id)).not.toEqual(c.map((l) => l.id));
  });

  it('classe les runs dans un top 20 local et débloque les succès du Marathon', () => {
    expect(MARATHON_TOP).toBe(20);
    const save = defaultSave();
    const state = createRun(getLevel('l01')!, { mode: 'marathon', lives: 1 });
    const res = { finished: true, time: 100, deaths: 0, shards: [true, true, true], stars: 3, score: 1000, accuracy: 95, shardCount: 3, maxCombo: 5, rank: 'S', perfect: true } as never;
    for (let i = 0; i < 24; i++) {
      const out = commitMarathon(save, 1000 + i, state, { ...(res as object), time: 300 - i } as never);
      expect(out.improved).toBe(true);
    }
    expect(save.marathon.runs).toHaveLength(20);
    expect(save.marathon.runs[0].time).toBe(277);
    expect(save.marathon.bestTime).toBe(277);
    expect(save.stats.marathonRuns).toBe(24);
    expect(save.stats.marathonClean).toBe(24);
    expect(save.achievements.marathon_clean).toBeDefined();
    expect(save.achievements.marathon_three).toBeDefined();
    // Un run raté n'entre pas au classement.
    const before = save.marathon.runs.length;
    commitMarathon(save, 7, state, { ...(res as object), finished: false, time: 10 } as never);
    expect(save.marathon.runs).toHaveLength(before);
    expect(save.stats.marathonRuns).toBe(24);
    expect(sortMarathonRuns(save.marathon.runs).map((r) => r.time)).toEqual(save.marathon.runs.map((r) => r.time));
  });

  it('compte 58 succès, 46 cosmétiques, dont l’Aile d’Engrenage et la Traînée de Temps', () => {
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(COSMETICS).toHaveLength(94);
    for (const id of ['world_inverse', 'inverse_master', 'regisseur', 'marathon_clean', 'marathon_three', 'atelier_tester']) expect(ACHIEVEMENT_MAP[id], id).toBeTruthy();
    expect(COSMETIC_MAP.engrenage.category).toBe('skin');
    expect(COSMETIC_MAP.engrenage.name).toBe("Aile d'Engrenage");
    expect(COSMETIC_MAP.temps.category).toBe('trail');
    expect(COSMETIC_MAP.temps.name).toBe('Traînée de Temps');
    const save = defaultSave();
    expect(COSMETIC_MAP.engrenage.unlocked(makeContext(save))).toBe(false);
    expect(COSMETIC_MAP.temps.unlocked(makeContext(save))).toBe(false);
    for (const id of ['l34', 'l35', 'l36', 'l37']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    save.bosses.boss5 = { defeated: true, bestTime: 50, completions: 1, deaths: 0, bestAccuracy: 95 };
    const sync = syncUnlocks(save);
    for (const id of ['world_inverse', 'inverse_master', 'regisseur']) expect(sync.newAchievements, id).toContain(id);
    for (const id of ['engrenage', 'temps']) expect(sync.newCosmetics, id).toContain(id);
  });

  it('reste compatible avec les sauvegardes v2.1 (sans Atelier ni Marathon)', () => {
    const old = defaultSave() as unknown as Record<string, unknown>;
    delete old.editorLevels;
    delete old.marathon;
    const stats = { ...(old.stats as Record<string, unknown>) };
    delete stats.marathonRuns;
    delete stats.marathonClean;
    delete stats.editorTries;
    delete stats.editorCompletions;
    old.stats = stats;
    const save = normalizeSave(old);
    expect(save.editorLevels).toEqual([]);
    expect(save.marathon).toEqual({ runs: [], bestTime: null, completed: false });
    expect(save.stats.marathonRuns).toBe(0);
    expect(save.stats.editorCompletions).toBe(0);
    // Les records v2.1 sont conservés.
    save.levels.l01 = { ...emptyLevelRecord(), completed: true, stars: 3 };
    expect(makeContext(save).completed).toBe(1);
    expect(normalizeSave(JSON.parse(JSON.stringify(save))).levels.l01.completed).toBe(true);
  });

  it('garde le plafond 3D inchangé pour les nouveaux niveaux, le Gardien et l’Atelier', () => {
    const r = renderBudgetSummary();
    expect(r.budget.lights).toBe(3);
    expect(r.budget.maxDrawCallsGameplay).toBe(40);
    expect(RENDER_BUDGET.maxDrawCallsGameplay).toBe(40);
    expect(RENDER_BUDGET.maxTrianglesHigh).toBe(90000);
    // Les nouveaux niveaux restent mesurés : peu de solides, peu de pièges à pulsation, une seule piste de boss.
    for (const id of ['l34', 'l35', 'l36', 'l37']) {
      const l = getLevel(id)!;
      expect(l.solids.length, id).toBeLessThan(40);
      expect(l.hazards.filter((h) => h.pulse).length, id).toBeLessThanOrEqual(12);
      expect(l.reverseZones!.length, id).toBeLessThanOrEqual(4);
      expect(l.tides?.length ?? 0, id).toBe(0);
    }
    const ex = editorToLevel(EXAMPLE_LEVELS[19]);
    expect(ex.solids.length).toBeLessThan(40);
    expect(GROUND_Y).toBe(560);
    expect(typeof EMPTY_INPUT).toBe('object');
    void (null as unknown as InputFrame);
    void TICK;
    void (null as unknown as Level);
  });
});
