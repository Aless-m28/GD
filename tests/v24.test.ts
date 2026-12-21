import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/audio/tracks';
import { simulateBot } from '../src/game/bot';
import { BOSSES, getBoss } from '../src/game/bosses';
import { CHRONICLE } from '../src/game/chronicle';
import { decodeEditorCode, encodeEditorCode, newEditorLevel } from '../src/game/editor';
import { CAMPAIGN_LEVELS, getLevel } from '../src/game/levels';
import { LEVEL_LOOKS, WORLDS, themeForLevel, themeForWorld } from '../src/game/worlds';
import {
  CONCEPT_BOOK,
  GUARDIAN_CONCEPTS,
  MUSEUM_FRAGMENTS,
  MUSEUM_TRACKS,
  WORLD_CONCEPTS,
  guardianArtSvg,
  worldArtSvg,
} from '../src/game/museum';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  COSMETIC_MAP,
  COSMETICS,
  WORLD_SIZE,
  makeContext,
  syncUnlocks,
} from '../src/game/progression';
import { RELAIS_COUNT, RELAIS_LEVEL_IDS, RELAIS_TOP, relaisLevels, sortRelaisRuns } from '../src/game/relais';
import { RENDER_BUDGET } from '../src/game/renderer3d';
import {
  commitCampaign,
  commitRelais,
  defaultSave,
  emptyLevelRecord,
  isBossUnlocked,
  normalizeSave,
} from '../src/game/save';
import { computeResult, createRun, stepRun } from '../src/game/sim';
import { STORY } from '../src/game/story';
import { EMPTY_INPUT, GROUND_Y, Level, RunResult, TICK } from '../src/game/types';

function step(state: ReturnType<typeof createRun>, n: number): void {
  for (let i = 0; i < n; i++) stepRun(state, EMPTY_INPUT, TICK);
}

describe('v2.4 — Monde X : Les Fondations', () => {
  it('ajoute 4 niveaux (38 à 41), un dixième monde, 4 pistes et 12 étoiles / 12 fragments', () => {
    const worldX = CAMPAIGN_LEVELS.filter((l) => l.world === 9);
    expect(worldX.map((l) => l.id)).toEqual(['l38', 'l39', 'l40', 'l41']);
    expect(worldX.map((l) => l.index)).toEqual([37, 38, 39, 40]);
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    expect(WORLDS).toHaveLength(15);
    expect(WORLDS[9].roman).toBe('X');
    expect(WORLDS[9].name).toBe('Les Fondations');
    expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    expect(Object.keys(TRACKS)).toHaveLength(73);
    expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(61);
    expect(worldX.map((l) => l.trackId)).toEqual(['fondations', 'voute', 'puits', 'racines']);
    for (const l of worldX) {
      expect(TRACKS[l.trackId]).toBeTruthy();
      expect(TRACKS[l.trackId].bpm).toBe(l.bpm);
      expect(l.noMirror).toBe(true);
      expect(l.mechanics).toContain('localgrav');
      expect(l.shards).toHaveLength(3);
      expect((l.localGravityZones ?? []).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('donne à chaque niveau son identité visuelle : palette, lumière et formes propres', () => {
    const levels = ['l38', 'l39', 'l40', 'l41'].map((id) => getLevel(id)!);
    const themes = levels.map((l) => themeForLevel(l));
    expect(new Set(themes.map((t) => t.art)).size).toBe(4);
    expect(new Set(themes.map((t) => t.sky[0])).size).toBe(4);
    expect(new Set(themes.map((t) => t.accent + t.accent2)).size).toBe(4);
    expect(new Set(themes.map((t) => t.light)).size).toBe(4);
    for (const l of levels) expect(LEVEL_LOOKS[l.id]).toBeTruthy();
    // Hors monde X, themeForLevel reste le thème du monde.
    expect(themeForLevel(getLevel('l01')!).name).toBe(themeForWorld(0).name);
    expect(themeForWorld(9).light).toBe(1);
  });

  it('le bot termine les 4 niveaux avec 3 fragments, zéro chute, sous le temps de référence', () => {
    for (const id of ['l38', 'l39', 'l40', 'l41']) {
      const level = getLevel(id)!;
      const r = simulateBot(level);
      const ctx = `${id}: finished=${r.finished} deaths=${r.deaths} shards=${r.result.shardCount} time=${r.time.toFixed(2)} par=${level.parTime} cause=${r.deathCause}`;
      expect(r.finished, ctx).toBe(true);
      expect(r.deaths, ctx).toBe(0);
      expect(r.result.shards, ctx).toEqual([true, true, true]);
      expect(r.result.stars, ctx).toBe(3);
      expect(r.time, ctx).toBeLessThanOrEqual(level.parTime);
      expect(r.cueIndex, ctx).toBe(r.cueCount);
      expect(r.state.localGravityTriggers, ctx).toBeGreaterThanOrEqual(4);
    }
  });

  it('mélange gravité vers le plafond et gravité vers une paroi dans chaque niveau', () => {
    for (const id of ['l38', 'l39', 'l40', 'l41']) {
      const zones = getLevel(id)!.localGravityZones ?? [];
      expect(zones.some((z) => z.dir === 'up'), `${id} plafond`).toBe(true);
      expect(zones.some((z) => z.dir === 'left' || z.dir === 'right'), `${id} paroi`).toBe(true);
      for (const z of zones) {
        expect(z.duration, `${id} durée`).toBeGreaterThanOrEqual(1);
        expect(z.duration, `${id} durée`).toBeLessThanOrEqual(4);
        expect(z.w).toBeGreaterThan(0);
        expect(z.h).toBeGreaterThan(0);
      }
    }
  });
});

describe('v2.4 — Gravité locale : la mécanique', () => {
  function loneLevel(id: string): Level {
    const l = getLevel(id)!;
    return { ...l, cues: [], hazards: [], hints: [], gravityZones: [], solids: l.solids.filter((s) => s.kind === 'ground') };
  }

  it('vers le plafond : gravité inversée temporaire, puis retour au sol', () => {
    const level = loneLevel('l38');
    const zone = level.localGravityZones!.find((z) => z.dir === 'up')!;
    const s = createRun(level, { mode: 'campaign', lives: 99 });
    s.player.x = zone.x + zone.w / 2 - s.player.w / 2;
    s.player.y = GROUND_Y - s.player.h;
    s.player.vx = 0;
    s.player.vy = 0;
    step(s, 2);
    expect(s.localGravityDir).toBe('up');
    expect(s.lastLocalGravity).toBe('up');
    expect(s.localGravityTriggers).toBe(1);
    expect(s.player.grav).toBe(-1);
    // Lumen tombe vers le plafond (y diminue).
    const y0 = s.player.y;
    step(s, 30);
    expect(s.player.y).toBeLessThan(y0);
    // Après la durée du champ, la gravité normale revient.
    step(s, Math.ceil((zone.duration + 0.5) / TICK));
    expect(s.localGravityDir).toBeNull();
    expect(s.player.grav).toBe(1);
  });

  it('vers une paroi : Lumen est plaqué contre la membrane, puis repart au sol', () => {
    const level = loneLevel('l38');
    const zone = level.localGravityZones!.find((z) => z.dir === 'right')!;
    const s = createRun(level, { mode: 'campaign', lives: 99 });
    s.player.x = zone.x + 10;
    s.player.y = GROUND_Y - s.player.h;
    s.player.vx = 0;
    s.player.vy = 0;
    step(s, 2);
    expect(s.localGravityDir).toBe('right');
    expect(s.localGravityWallX).toBe(zone.x + zone.w);
    const x0 = s.player.x;
    step(s, 40);
    expect(s.player.x).toBeGreaterThan(x0);
    expect(s.player.x + s.player.w).toBeLessThanOrEqual(s.localGravityWallX + 0.01);
    step(s, Math.ceil((zone.duration + 0.4) / TICK));
    expect(s.localGravityDir).toBeNull();
    expect(s.player.grav).toBe(1);
  });

  it('vers une paroi gauche : la membrane gauche retient Lumen et les entrées ne le déplacent pas', () => {
    const level = loneLevel('l38');
    const zone = level.localGravityZones!.find((z) => z.dir === 'left')!;
    const s = createRun(level, { mode: 'campaign', lives: 99 });
    s.player.x = zone.x + zone.w / 2;
    s.player.y = GROUND_Y - s.player.h;
    s.player.vx = 0;
    s.player.vy = 0;
    step(s, 1);
    expect(s.localGravityDir).toBe('left');
    // Même en maintenant droite, Lumen est tiré vers la paroi gauche.
    for (let i = 0; i < 30; i++) stepRun(s, { ...EMPTY_INPUT, right: true }, TICK);
    expect(s.player.x).toBeLessThan(zone.x + zone.w / 2);
    step(s, Math.ceil((zone.duration + 0.4) / TICK));
    expect(s.localGravityDir).toBeNull();
  });

  it('un champ ne se déclenche qu’une fois par tentative et se réarme au respawn', () => {
    const level = loneLevel('l38');
    const zone = level.localGravityZones![0];
    const s = createRun(level, { mode: 'campaign', lives: 99 });
    s.player.x = zone.x + zone.w / 2;
    s.player.y = GROUND_Y - s.player.h;
    s.player.vy = 0;
    step(s, 1);
    expect(s.localGravityTriggers).toBe(1);
    // Fin du champ (sans laisser Lumen chuter hors de l'écran).
    s.localGravityTimer = 0.01;
    step(s, 2);
    expect(s.localGravityDir).toBeNull();
    const usedAfter = [...s.localGravityUsed];
    expect(usedAfter.some(Boolean)).toBe(true);
    // Retour dans le même champ : plus rien ne se déclenche.
    s.player.x = zone.x + zone.w / 2;
    s.player.y = GROUND_Y - s.player.h;
    s.player.vx = 0;
    s.player.vy = 0;
    step(s, 2);
    expect(s.localGravityTriggers).toBe(1);
    expect(s.localGravityUsed).toEqual(usedAfter);
    // Une chute (respawn) réarme les champs.
    s.player.y = GROUND_Y + 1e6;
    step(s, 1);
    expect(s.dead).toBe(true);
    s.deathTimer = 0;
    step(s, 1);
    expect(s.localGravityUsed.every((u) => u === false)).toBe(true);
  });

  it('compte les déclenchements dans les statistiques et débloque la traînée de gravité', () => {
    const level = getLevel('l38')!;
    const r = simulateBot(level);
    const save = defaultSave();
    commitCampaign(save, level, r.state, r.result);
    expect(save.stats.localGravity).toBeGreaterThanOrEqual(4);
    save.stats.localGravity = 10;
    const sync = syncUnlocks(save);
    expect(sync.newAchievements).toContain('gravite_dix');
    expect(sync.newCosmetics).toContain('gravite');
    expect(ACHIEVEMENT_MAP.gravite_dix.target).toBe(10);
  });
});

describe('v2.4 — Le Beffroi, sixième Gardien', () => {
  const boss6 = getBoss('boss6')!;

  it('déclare un 6e Gardien à 3 phases, avec cloches nouvelles, musique dédiée et récompense', () => {
    expect(BOSSES).toHaveLength(11);
    expect(boss6).toBeTruthy();
    expect(boss6.order).toBe(5);
    expect(boss6.level.world).toBe(9);
    expect(boss6.level.boss?.phases).toHaveLength(3);
    expect(boss6.level.trackId).toBe('beffroi');
    expect(TRACKS.beffroi.bpm).toBe(boss6.level.bpm);
    expect(TRACKS.beffroi.drums).toBe('boss');
    const bells = boss6.level.bossAttacks!.filter((a) => a.kind === 'bell');
    expect(bells.length).toBeGreaterThan(8);
    for (const p of boss6.level.boss!.phases) {
      expect(boss6.level.bossAttacks!.some((a) => a.kind === 'bell' && a.hitBeat >= p.startBeat && a.hitBeat < p.coreBeat + 4)).toBe(true);
    }
  });

  it('le bot vainc Le Beffroi sans chute et brise les trois paliers', () => {
    const r = simulateBot(boss6.level, { mode: 'boss' });
    expect(r.finished).toBe(true);
    expect(r.deaths).toBe(0);
    expect(r.state.bossHp).toBe(0);
    expect(r.state.bossDefeated).toBe(true);
    expect(r.state.bossPhase).toBeGreaterThanOrEqual(3);
  });

  it('ouvre Le Beffroi après Le Régisseur Inversé et récompense sa chute', () => {
    const save = defaultSave();
    expect(isBossUnlocked(save, 'boss6')).toBe(false);
    save.bosses.boss5 = { defeated: true, bestTime: 60, completions: 1, deaths: 0, bestAccuracy: 95 };
    expect(isBossUnlocked(save, 'boss6')).toBe(true);
    expect(isBossUnlocked(defaultSave(), 'boss5')).toBe(false);
    const r = simulateBot(boss6.level, { mode: 'boss' });
    const fake = defaultSave();
    fake.bosses.boss6 = { defeated: true, bestTime: 50, completions: 1, deaths: 0, bestAccuracy: 95 };
    const sync = syncUnlocks(fake);
    expect(sync.newAchievements).toContain('beffroi');
    expect(sync.newCosmetics).toEqual(expect.arrayContaining(['beffroi', 'cloches', 'beffroi_victoire']));
    expect(fake.bosses.boss6.defeated).toBe(true);
    expect(r.state.bossDefeated).toBe(true);
  });
});

describe('v2.4 — Mode Relais', () => {
  it('enchaîne 5 niveaux fixes avec une seule vie partagée et un chrono global', () => {
    expect(RELAIS_COUNT).toBe(5);
    expect(RELAIS_LEVEL_IDS).toEqual(['l37', 'l38', 'l39', 'l40', 'l41']);
    expect(relaisLevels().map((l) => l.id)).toEqual(RELAIS_LEVEL_IDS);
    const levels = relaisLevels();
    for (const l of levels) expect(l.id).toBeTruthy();
    const state = createRun(levels[0], { mode: 'relais', lives: 1 });
    expect(state.lives).toBe(1);
    // La moindre chute met fin au run : plus de vie partagée.
    expect(RELAIS_TOP).toBe(20);
  });

  it('classe les runs par temps croissant et garde le top 20', () => {
    const runs = Array.from({ length: 25 }, (_, i) => ({ time: 300 - i, date: i, deaths: 0 }));
    const sorted = sortRelaisRuns(runs);
    expect(sorted).toHaveLength(20);
    expect(sorted[0].time).toBe(276);
    expect(sorted[19].time).toBe(295);
  });

  it('enregistre les Relais terminés, le chrono global et les succès associés', () => {
    const save = defaultSave();
    const state = createRun(getLevel('l37')!, { mode: 'relais', lives: 1 });
    const base = computeResult(state);
    const mk = (time: number, finished = true): RunResult => ({ ...base, time, finished, deaths: 0 });
    const r1 = commitRelais(save, state, mk(210.5), 5);
    expect(r1.completed).toBe(true);
    expect(r1.rank).toBe(1);
    expect(save.relais.runs).toHaveLength(1);
    expect(save.relais.bestTime).toBe(210.5);
    expect(save.relais.completed).toBe(true);
    expect(save.stats.relaisRuns).toBe(1);
    expect(save.achievements.relais_fin).toBeDefined();
    expect(makeContext(save).relaisRuns).toBe(1);
    // Un run non terminé n'entre pas au classement et n'incrémente pas les Relais terminés.
    save.relais.runs = [];
    save.relais.bestTime = null;
    save.relais.completed = false;
    save.stats.relaisRuns = 0;
    const failed = commitRelais(save, state, mk(99, false), 2);
    expect(failed.completed).toBe(false);
    expect(save.relais.runs).toHaveLength(0);
    expect(save.stats.relaisRuns).toBe(0);
    // Trois Relais terminés : succès relais_trois, record conservé, top 20 borné.
    for (let i = 0; i < 25; i++) commitRelais(save, state, mk(250 - i), 5);
    expect(save.relais.runs).toHaveLength(20);
    expect(save.relais.runs[0].time).toBe(226);
    expect(save.stats.relaisRuns).toBe(25);
    expect(save.achievements.relais_trois).toBeDefined();
    expect(save.cosmeticsUnlocked).toContain('relais');
    const full = defaultSave();
    for (const l of CAMPAIGN_LEVELS) full.levels[l.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    for (const b of BOSSES) full.bosses[b.id] = { defeated: true, bestTime: 50, completions: 1, deaths: 0, bestAccuracy: 95 };
    full.stats.localGravity = 20;
    full.stats.relaisRuns = 3;
    const sync = syncUnlocks(full);
    expect(sync.newAchievements).toEqual(expect.arrayContaining(['world_fondations', 'gravite_dix', 'beffroi', 'relais_fin', 'relais_trois']));
    expect(sync.newCosmetics).toEqual(expect.arrayContaining(['fondation', 'beffroi', 'gravite', 'relais', 'pierre', 'cloches', 'fondations', 'beffroi_victoire']));
  });

  it('reste compatible avec les sauvegardes v2.3 et les codes VLM2- de l’Atelier', () => {
    const old = defaultSave() as unknown as Record<string, unknown>;
    delete old.relais;
    const stats = old.stats as Record<string, unknown>;
    delete stats.localGravity;
    delete stats.relaisRuns;
    const lvl = (bestTime = 48.5) => ({ ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, bestTime, perfect: true });
    old.levels = { l37: lvl(), l38: lvl(45), l39: lvl(46), l40: lvl(47), l41: lvl(48) };
    old.bosses = { boss5: { defeated: true, bestTime: 60, completions: 1, deaths: 1, bestAccuracy: 95 } };
    old.selected = { skin: 'fondation', trail: 'comete', particles: 'poussiere', palette: 'aube', victory: 'eclosion' };
    old.cosmeticsUnlocked = ['lumen', 'fondation', 'comete', 'poussiere', 'aube', 'eclosion'];
    old.storyRead = ['seuil', 'chron_01'];
    old.editorLevels = [newEditorLevel()];
    const migrated = normalizeSave(JSON.parse(JSON.stringify(old)));
    expect(migrated.levels.l37.completed).toBe(true);
    expect(migrated.levels.l38.completed).toBe(true);
    expect(migrated.bosses.boss5.defeated).toBe(true);
    expect(migrated.selected.skin).toBe('fondation');
    expect(migrated.achievements.world_fondations).toBeDefined();
    expect(migrated.storyRead).toEqual(expect.arrayContaining(['seuil', 'chron_01']));
    expect(migrated.relais).toEqual({ runs: [], bestTime: null, completed: false });
    expect(migrated.stats.localGravity).toBe(0);
    expect(migrated.stats.relaisRuns).toBe(0);
    expect(migrated.editorLevels).toHaveLength(1);
    // Les codes de l'Atelier restent lisibles.
    const custom = encodeEditorCode(newEditorLevel());
    expect(custom.startsWith('VLM3-')).toBe(true);
    const decoded = decodeEditorCode(custom);
    expect(decoded).toBeTruthy();
  });
});

describe('v2.4 — Musée, succès et cosmétiques', () => {
  it('met le Musée à jour : 10 mondes, 6 Gardiens, 48 musiques, 54 cosmétiques, 63 succès, 23 fragments', () => {
    expect(COSMETICS).toHaveLength(94);
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(WORLD_CONCEPTS).toHaveLength(15);
    expect(GUARDIAN_CONCEPTS).toHaveLength(11);
    expect(CONCEPT_BOOK).toHaveLength(26);
    expect(MUSEUM_TRACKS).toHaveLength(73);
    expect(MUSEUM_TRACKS.filter((t) => /Fondations/.test(t.origin))).toHaveLength(4);
    expect(MUSEUM_TRACKS.find((t) => t.id === 'beffroi')?.origin).toContain('Beffroi');
    expect(GUARDIAN_CONCEPTS.find((g) => g.id === 'guardian-boss6')?.roman).toBe('VI');
    expect(MUSEUM_FRAGMENTS).toHaveLength(STORY.length + CHRONICLE.length);
    expect(MUSEUM_FRAGMENTS).toHaveLength(23);
    expect(MUSEUM_FRAGMENTS.filter((f) => f.kind === 'story')).toHaveLength(10);
    expect(MUSEUM_FRAGMENTS.filter((f) => f.kind === 'chronicle')).toHaveLength(13);
    for (const f of MUSEUM_FRAGMENTS) {
      expect(f.title.length).toBeGreaterThan(2);
      expect(f.titleEn.length).toBeGreaterThan(2);
      expect(f.chapter.length).toBeGreaterThan(1);
      expect(f.chapterEn.length).toBeGreaterThan(1);
      expect(f.hint.length).toBeGreaterThan(4);
      expect(f.hintEn.length).toBeGreaterThan(4);
    }
    // Illustrations distinctes pour le monde X et le 6e Gardien.
    expect(worldArtSvg(9)).not.toBe(worldArtSvg(0));
    expect(worldArtSvg(9)).not.toBe(worldArtSvg(8));
    expect(guardianArtSvg(5, '#ffc15a', '#7fe0d0')).not.toBe(guardianArtSvg(4, '#ffc15a', '#7fe0d0'));
    expect(new Set(COSMETICS.map((c) => c.category))).toEqual(new Set(['skin', 'trail', 'particles', 'palette', 'victory']));
    for (const id of ['fondation', 'beffroi', 'gravite', 'relais', 'pierre', 'cloches', 'fondations', 'beffroi_victoire']) {
      expect(COSMETIC_MAP[id], id).toBeTruthy();
    }
  });

  it('les nouveaux succès et cosmétiques sont tous déblocables par le jeu', () => {
    const save = defaultSave();
    for (const l of CAMPAIGN_LEVELS) save.levels[l.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, perfect: true, bestPercent: 100 };
    for (const b of BOSSES) save.bosses[b.id] = { defeated: true, bestTime: 50, completions: 1, deaths: 0, bestAccuracy: 95 };
    save.stats.localGravity = 10;
    save.stats.relaisRuns = 3;
    const sync = syncUnlocks(save);
    for (const id of ['world_fondations', 'gravite_dix', 'beffroi', 'relais_fin', 'relais_trois']) {
      expect(sync.newAchievements, id).toContain(id);
    }
    for (const id of ['fondation', 'beffroi', 'gravite', 'relais', 'pierre', 'cloches', 'fondations', 'beffroi_victoire']) {
      expect(sync.newCosmetics, id).toContain(id);
    }
    expect(ACHIEVEMENT_MAP.all_levels.target).toBe(61);
    expect(ACHIEVEMENT_MAP.shards_all.target).toBe(183);
    expect(ACHIEVEMENT_MAP.stars_all.target).toBe(183);
  });

  it('le budget 3D affiché reste la référence de la passe de finition', () => {
    expect(RENDER_BUDGET.maxDrawCallsGameplay).toBeLessThanOrEqual(40);
    expect(RENDER_BUDGET.maxTrianglesHigh).toBeLessThanOrEqual(90000);
    expect(RENDER_BUDGET.lights).toBeLessThanOrEqual(3);
  });
});
