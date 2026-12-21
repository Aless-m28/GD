import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/audio/tracks';
import { simulateBot } from '../src/game/bot';
import { BOSSES, getBoss } from '../src/game/bosses';
import { LevelBuilder } from '../src/game/builder';
import {
  COURSE_FAST_TIME,
  COURSE_LEVEL_ID,
  COURSE_TOP,
  formatGap,
  ghostGapAt,
  sortCourseRuns,
  type CourseRun,
} from '../src/game/course';
import { decodeDefiCode, decodeEditorCode, encodeDefiCode, encodeEditorCode, EXAMPLE_LEVELS } from '../src/game/editor';
import { buildGhost } from '../src/game/ghost';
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
  commitCourse,
  defaultSave,
  emptyLevelRecord,
  isBossUnlocked,
  normalizeSave,
} from '../src/game/save';
import { computeResult, createRun, isEchoLockSolid, stepRun } from '../src/game/sim';
import { EMPTY_INPUT, GROUND_Y, TICK } from '../src/game/types';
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

const XIII = ['l50', 'l51', 'l52', 'l53'];

describe('v2.7 — Monde XIII : Les Échos', () => {
  it('ajoute 4 niveaux (50 à 53), un treizième monde, 5 pistes (63) et 53 niveaux', () => {
    const world = CAMPAIGN_LEVELS.filter((l) => l.world === 12);
    expect(world.map((l) => l.id)).toEqual(XIII);
    expect(world.map((l) => l.index)).toEqual([49, 50, 51, 52]);
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    expect(WORLDS).toHaveLength(15);
    expect(WORLDS[12].roman).toBe('XIII');
    expect(WORLDS[12].name).toBe('Les Échos');
    expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    expect(Object.keys(TRACKS)).toHaveLength(73);
    expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(61);
    expect(world.map((l) => l.trackId)).toEqual(['murmure', 'reflet', 'onde', 'eclat']);
    for (const l of world) {
      expect(TRACKS[l.trackId]).toBeTruthy();
      expect(TRACKS[l.trackId].bpm).toBe(l.bpm);
      expect(l.noMirror).toBe(true);
      expect(l.mechanics).toContain('echolock');
      expect(l.shards).toHaveLength(3);
      expect((l.echoLocks ?? []).length).toBeGreaterThanOrEqual(5);
    }
    expect(TRACKS.grand_miroir.bpm).toBe(170);
  });

  it('donne à chaque niveau des Échos son identité visuelle : art, palette et lumière propres', () => {
    const levels = XIII.map((id) => getLevel(id)!);
    const themes = levels.map((l) => themeForLevel(l));
    expect(new Set(themes.map((t) => t.art)).size).toBe(4);
    expect(new Set(themes.map((t) => t.sky[0])).size).toBe(4);
    expect(new Set(themes.map((t) => t.accent + t.accent2)).size).toBe(4);
    expect(new Set(themes.map((t) => t.light)).size).toBe(4);
    for (const l of levels) expect(LEVEL_LOOKS[l.id]).toBeTruthy();
    expect(themeForWorld(12).name).toBe('Les Échos');
    expect(themeForWorld(99).id).toBe(14);
  });

  it('le bot termine les 4 niveaux avec 3 fragments, zéro chute et tous les échos franchis', () => {
    for (const id of XIII) {
      const level = getLevel(id)!;
      const r = simulateBot(level);
      const ctx = `${id}: finished=${r.finished} deaths=${r.deaths} shards=${r.result.shardCount} time=${r.time.toFixed(2)} par=${level.parTime} cause=${r.deathCause}`;
      expect(r.finished, ctx).toBe(true);
      expect(r.deaths, ctx).toBe(0);
      expect(r.result.shards, ctx).toEqual([true, true, true]);
      expect(r.result.stars, ctx).toBe(3);
      expect(r.time, ctx).toBeLessThanOrEqual(level.parTime);
      expect(r.cueIndex, ctx).toBe(r.cueCount);
      expect(r.state.echoPassed, ctx).toBe(level.echoLocks!.length);
      expect(r.state.echoFlags.every(Boolean), ctx).toBe(true);
      expect(r.state.echoClones, ctx).toBe(level.echoLocks!.length);
      expect(r.state.echoActBeats.every((b, i) => b - r.state.echoTriggerBeats[i] === level.echoLocks![i].delayBeats), ctx).toBe(true);
    }
  });
});

describe('v2.7 — Échos : la mécanique', () => {
  function echoLevel(beat: number, mode: 'open' | 'close', delay = 1.5, hold = 2, lengthBeats = 14) {
    const b = new LevelBuilder({
      id: 'test-echo',
      index: 0,
      world: 12,
      name: 'Écho test',
      subtitle: 'test',
      difficulty: 'Normal',
      bpm: 120,
      lengthBeats,
      trackId: 'murmure',
      mechanics: ['jump', 'double', 'dash', 'echolock'],
      noMirror: true,
    });
    b.echoLock(beat, { delay, hold, mode });
    return b.build();
  }

  it('est solide par défaut en mode open, ouvert par l’écho, puis se referme', () => {
    const lock = { x: 0, y: 0, w: 24, h: 300, beat: 6, delayBeats: 1.5, holdBeats: 2, mode: 'open' as const, padX: 0, padW: 52 };
    expect(isEchoLockSolid(lock, false, 0, 3)).toBe(true);
    expect(isEchoLockSolid(lock, false, 0, 6)).toBe(true);
    // Déclenché au temps 4, l'écho agit à 5,5 : ouvert de 5,38 à 7,5.
    expect(isEchoLockSolid(lock, true, 5.5, 5.3)).toBe(true);
    expect(isEchoLockSolid(lock, true, 5.5, 5.4)).toBe(false);
    expect(isEchoLockSolid(lock, true, 5.5, 6)).toBe(false);
    expect(isEchoLockSolid(lock, true, 5.5, 7.5)).toBe(false);
    expect(isEchoLockSolid(lock, true, 5.5, 7.6)).toBe(true);
  });

  it('est libre par défaut en mode close, refermé par l’écho, puis se rouvre', () => {
    const lock = { x: 0, y: 0, w: 24, h: 300, beat: 6, delayBeats: 1, holdBeats: 1.8, mode: 'close' as const, padX: 0, padW: 52 };
    expect(isEchoLockSolid(lock, false, 0, 3)).toBe(false);
    expect(isEchoLockSolid(lock, true, 4, 3.8)).toBe(false);
    expect(isEchoLockSolid(lock, true, 4, 3.9)).toBe(true);
    expect(isEchoLockSolid(lock, true, 4, 5)).toBe(true);
    expect(isEchoLockSolid(lock, true, 4, 5.81)).toBe(false);
  });

  it('borne le délai entre 1 et 2 temps et place la dalle avant le passage', () => {
    const fast = echoLevel(6, 'open', 0.2);
    const slow = echoLevel(6, 'open', 5);
    expect(fast.echoLocks![0].delayBeats).toBe(1);
    expect(slow.echoLocks![0].delayBeats).toBe(2);
    const lock = fast.echoLocks![0];
    expect(lock.padX + lock.padW / 2).toBeLessThan(lock.x);
    expect(lock.y + lock.h).toBe(GROUND_Y);
  });

  it('un écho ouvert : la barrière bloque sans tuer avant l’écho, puis l’écho ouvre le passage', () => {
    const level = echoLevel(6, 'open', 1.5, 2);
    const lock = level.echoLocks![0];
    const state = createRun(level, { mode: 'campaign' });
    const frame = { ...EMPTY_INPUT, right: true };
    // Lumen est posé juste devant la barrière, l'écho n'a pas été déclenché.
    state.player.x = lock.x - state.player.w - 1;
    state.player.y = GROUND_Y - state.player.h;
    state.player.vx = 0;
    state.player.grounded = true;
    for (let i = 0; i < 30; i++) stepRun(state, frame, TICK);
    expect(state.player.x).toBeLessThanOrEqual(lock.x - state.player.w + 0.5);
    expect(state.dead).toBe(false);
    expect(state.echoPassed).toBe(0);
    // L'écho est déclenché : il agit 1,5 temps plus tard et ouvre le passage.
    state.echoArmed[0] = true;
    state.echoTriggerBeats[0] = state.beat;
    state.echoActBeats[0] = state.beat + lock.delayBeats;
    for (let i = 0; i < 600 && state.player.x + state.player.w / 2 <= lock.x + lock.w / 2; i++) stepRun(state, frame, TICK);
    expect(state.player.x + state.player.w / 2).toBeGreaterThan(lock.x + lock.w / 2);
    expect(state.dead).toBe(false);
    expect(state.echoPassed).toBe(1);
    expect(state.echoFlags).toEqual([true]);
  });

  it('un écho refermé : le passage est libre, l’écho le ferme puis le rouvre, et le bot passe sans mourir', () => {
    const level = echoLevel(6, 'close', 1, 1.8);
    const r = simulateBot(level);
    expect(r.finished).toBe(true);
    expect(r.deaths).toBe(0);
    expect(r.state.echoPassed).toBe(1);
    expect(r.state.echoClones).toBe(1);
    // Pendant la fermeture, Lumen est bloqué sans mourir.
    const lock = level.echoLocks![0];
    const state = createRun(level, { mode: 'campaign' });
    const frame = { ...EMPTY_INPUT, right: true };
    state.player.x = lock.x - state.player.w - 1;
    state.player.y = GROUND_Y - state.player.h;
    state.player.grounded = true;
    state.echoArmed[0] = true;
    state.echoTriggerBeats[0] = 0;
    state.time = (1.5 * 60) / level.bpm;
    state.beat = 1.5;
    state.echoActBeats[0] = 1.5;
    for (let i = 0; i < 10; i++) stepRun(state, frame, TICK);
    expect(state.time * 2).toBeGreaterThan(1.5);
    expect(state.time * 2).toBeLessThan(3.2);
    expect(state.player.x).toBeCloseTo(lock.x - state.player.w, 0);
    expect(state.dead).toBe(false);
  });

  it('compte chaque écho déclenché et chaque passage une seule fois', () => {
    const level = echoLevel(6, 'open', 1.5, 2);
    const fresh = createRun(level, { mode: 'campaign' });
    expect(fresh.echoClones).toBe(0);
    expect(fresh.echoPassed).toBe(0);
    expect(fresh.echoArmed).toEqual([false]);
    expect(fresh.echoFlags).toEqual([false]);
    const r = simulateBot(level);
    expect(r.state.echoClones).toBe(1);
    expect(r.state.echoPassed).toBe(1);
  });
});

describe('v2.7 — Le Miroir, neuvième Gardien', () => {
  it('déclare un 9e Gardien à 3 phases, 170 BPM, musique dédiée et reflets', () => {
    expect(BOSSES).toHaveLength(11);
    const boss = getBoss('boss9')!;
    expect(boss.name).toBe('Le Miroir');
    expect(boss.order).toBe(8);
    expect(boss.level.world).toBe(12);
    expect(boss.level.bpm).toBe(170);
    expect(boss.level.boss?.phases).toHaveLength(3);
    expect(boss.level.trackId).toBe('grand_miroir');
    expect(TRACKS.grand_miroir.title).toBe('Le Miroir');
    expect(TRACKS.grand_miroir.bpm).toBe(170);
    const attacks = boss.level.bossAttacks ?? [];
    const mirrors = attacks.filter((a) => a.kind === 'mirror');
    expect(mirrors.length).toBeGreaterThan(10);
    const kinds = new Set(attacks.map((a) => a.kind));
    expect(kinds.has('mirror')).toBe(true);
    expect(kinds.has('strike')).toBe(true);
    expect(kinds.has('note')).toBe(true);
    // La phase III (après le beat 80) renvoie les sauts à chaque mesure.
    const phase3 = mirrors.filter((a) => a.hitBeat >= 86 && a.hitBeat <= 116);
    expect(phase3.length).toBeGreaterThanOrEqual(10);
  });

  it('le bot vainc Le Miroir sans chute ni reflet déclenché', () => {
    const boss = getBoss('boss9')!;
    const r = simulateBot(boss.level, { mode: 'boss' });
    const ctx = `finished=${r.finished} deaths=${r.deaths} time=${r.time.toFixed(2)} cause=${r.deathCause}`;
    expect(r.finished, ctx).toBe(true);
    expect(r.deaths, ctx).toBe(0);
    expect(r.state.bossDefeated, ctx).toBe(true);
    expect(r.state.bossHp, ctx).toBe(0);
    expect(r.state.bossPhase, ctx).toBe(3);
    // Le bot ne saute jamais à contretemps : aucun reflet ne s'arme contre lui.
    expect(r.state.mirrorReflections).toBe(0);
  });

  it('un reflet ne frappe que si Lumen vient de sauter', () => {
    const boss = getBoss('boss9')!;
    const level = boss.level;
    const mirror = (level.bossAttacks ?? []).find((a) => a.kind === 'mirror')!;
    const place = (state: ReturnType<typeof createRun>) => {
      state.player.x = mirror.x + 4;
      state.player.y = GROUND_Y - state.player.h;
      state.player.vx = 0;
      state.player.vy = 0;
      state.player.grounded = true;
      state.player.invuln = 0;
      state.time = ((mirror.hitBeat - 0.05) * 60) / level.bpm;
      state.beat = mirror.hitBeat - 0.05;
    };
    const calm = createRun(level, { mode: 'boss' });
    place(calm);
    calm.lastJumpBeat = -99;
    for (let i = 0; i < 14; i++) stepRun(calm, { ...EMPTY_INPUT, right: false }, TICK);
    expect(calm.dead).toBe(false);
    expect(calm.mirrorReflections).toBe(0);

    const jumped = createRun(level, { mode: 'boss' });
    place(jumped);
    jumped.lastJumpBeat = mirror.hitBeat - 0.4;
    for (let i = 0; i < 14 && !jumped.dead; i++) stepRun(jumped, { ...EMPTY_INPUT, right: false }, TICK);
    expect(jumped.dead).toBe(true);
    expect(jumped.deathCause).toBe('boss');
    expect(jumped.mirrorReflections).toBeGreaterThanOrEqual(1);
  });

  it('se débloque après les quatre niveaux des Échos et accorde succès et cosmétiques', () => {
    const save = defaultSave();
    expect(isBossUnlocked(save, 'boss9')).toBe(false);
    for (const id of ['l46', 'l47', 'l48', 'l49']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    expect(isBossUnlocked(save, 'boss9')).toBe(false);
    for (const id of XIII) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    expect(isBossUnlocked(save, 'boss9')).toBe(true);
    const level = getBoss('boss9')!.level;
    const state = createRun(level, { mode: 'boss' });
    state.finished = true;
    state.bossDefeated = true;
    state.bossHp = 0;
    state.bossPhase = 3;
    state.realTime = 50;
    const res = computeResult(state);
    const out = commitBoss(save, 'boss9', state, { ...res, finished: true, time: 50 });
    expect(out.defeated).toBe(true);
    expect(out.sync.newAchievements).toContain('le_miroir');
    expect(out.sync.newCosmetics).toEqual(expect.arrayContaining(['aile_miroir', 'reflets', 'grand_miroir']));
  });
});

describe('v2.7 — Course aux échos', () => {
  const run = (time: number, date = 1): CourseRun => ({ time, deaths: 0, accuracy: 95, date });
  function ghostOf(time: number, x0 = 110, step = 38) {
    const n = 20;
    return { time, dt: 0.1, n, x: Array.from({ length: n }, (_, i) => x0 + i * step), y: Array.from({ length: n }, () => GROUND_Y - 21), lane: Array.from({ length: n }, () => 1) };
  }

  it('court sur un seul niveau (50 · Les Échos) avec un top 20 local', () => {
    expect(COURSE_LEVEL_ID).toBe('l50');
    expect(getLevel(COURSE_LEVEL_ID)).toBeTruthy();
    expect(COURSE_TOP).toBe(20);
    expect(COURSE_FAST_TIME).toBeLessThanOrEqual(getLevel('l50')!.parTime + 10);
  });

  it('classe les courses par temps et garde le top 20', () => {
    const sorted = sortCourseRuns([run(52, 1), run(48, 2), run(50, 3), run(48, 4)]);
    expect(sorted.map((r) => r.date)).toEqual([4, 2, 3, 1]);
    const many = Array.from({ length: 35 }, (_, i) => run(100 - i, i + 1));
    const top = sortCourseRuns(many);
    expect(top).toHaveLength(COURSE_TOP);
    expect(top[0].time).toBe(66);
    expect(top[COURSE_TOP - 1].time).toBe(85);
  });

  it('calcule l’écart en temps réel : négatif devant l’écho, positif derrière', () => {
    const g = ghostOf(20);
    expect(ghostGapAt(null, 1, 200)).toBeNull();
    // À t = 1,9 s, l'écho est à x = 110 + 19*38 = 832 px.
    expect(ghostGapAt(g, 1.9, 832)).toBeCloseTo(0, 3);
    // Lumen plus loin que l'écho : il est en avance (écart négatif).
    expect(ghostGapAt(g, 1.9, 870)).toBeCloseTo(-0.1, 3);
    // Lumen moins loin : il est en retard (écart positif).
    expect(ghostGapAt(g, 1.9, 794)).toBeCloseTo(0.1, 3);
    expect(formatGap(-0.42)).toBe('−0,42 s');
    expect(formatGap(0.42)).toBe('+0,42 s');
    expect(formatGap(0)).toBe('0,00 s');
  });

  it('enregistre le run, l’écho fantôme, les succès et cosmétiques dédiés', () => {
    const save = defaultSave();
    const level = getLevel('l50')!;
    const r = simulateBot(level);
    expect(r.finished).toBe(true);
    expect(r.time).toBeLessThanOrEqual(COURSE_FAST_TIME);
    const state = r.state;
    state.finished = true;
    const res = computeResult(state);
    expect(res.finished).toBe(true);
    // Premier run : classé #1, fantôme enregistré, succès « Première Course », « Course éclair » et Traînée de Course.
    const first = commitCourse(save, state, res);
    expect(first.completed).toBe(true);
    expect(first.rank).toBe(1);
    expect(first.beaten).toBe(false);
    expect(save.course.runs).toHaveLength(1);
    expect(save.course.bestTime).toBeCloseTo(r.time, 2);
    expect(save.course.bestGhost).toBeTruthy();
    expect(save.course.bestGhost!.n).toBeGreaterThan(100);
    expect(save.course.completed).toBe(true);
    expect(save.stats.echoCourseRuns).toBe(1);
    expect(save.stats.echoCourseBestTime).toBeCloseTo(r.time, 2);
    expect(save.stats.echoClones).toBeGreaterThanOrEqual(5);
    expect(save.stats.echoLocksPassed).toBe(level.echoLocks!.length);
    expect(save.achievements.course_echo_un).toBeDefined();
    expect(save.achievements.course_echo_rapide).toBeDefined();
    expect(save.cosmeticsUnlocked).toContain('course_echo');
    // Deuxième run plus rapide : écho battu, succès « Deux Courses » et « Plus Vite que l’Écho ».
    const fasterState = createRun(level, { mode: 'course' });
    fasterState.ghostRec = state.ghostRec.slice();
    fasterState.finished = true;
    fasterState.realTime = r.time - 0.5;
    const fasterRes = computeResult(fasterState);
    const second = commitCourse(save, fasterState, fasterRes);
    expect(second.beaten).toBe(true);
    expect(second.rank).toBe(1);
    expect(save.course.runs[0].time).toBeCloseTo(r.time - 0.5, 2);
    expect(save.course.bestGhost!.time).toBeCloseTo(r.time - 0.5, 2);
    expect(save.stats.echoCourseBeaten).toBe(1);
    expect(save.achievements.course_echo_deux).toBeDefined();
    expect(save.achievements.course_echo_battu).toBeDefined();
    // Troisième course : « Trois Courses ».
    commitCourse(save, fasterState, fasterRes);
    expect(save.stats.echoCourseRuns).toBe(3);
    expect(save.achievements.course_echo_trois).toBeDefined();
    // Un run non terminé ne salit pas le classement.
    const failed = createRun(level, { mode: 'course' });
    const failedRes = computeResult(failed);
    const none = commitCourse(save, failed, failedRes);
    expect(none.completed).toBe(false);
    expect(save.stats.echoCourseRuns).toBe(3);
    // Le top 20 reste borné.
    for (let i = 0; i < 30; i++) {
      const s = createRun(level, { mode: 'course' });
      s.ghostRec = state.ghostRec.slice();
      s.finished = true;
      s.realTime = 40 + i;
      commitCourse(save, s, computeResult(s));
    }
    expect(save.course.runs).toHaveLength(COURSE_TOP);
  });

  it('reste hors ligne : le fantôme vit dans la sauvegarde locale et se normalise', () => {
    const save = defaultSave();
    const level = getLevel('l50')!;
    const r = simulateBot(level);
    r.state.finished = true;
    commitCourse(save, r.state, computeResult(r.state));
    const raw = JSON.parse(JSON.stringify(save));
    const loaded = normalizeSave(raw);
    expect(loaded.course.runs).toHaveLength(1);
    expect(loaded.course.bestGhost).toBeTruthy();
    expect(loaded.course.bestGhost!.n).toBe(save.course.bestGhost!.n);
    expect(ghostGapAt(loaded.course.bestGhost, 2, 500)).not.toBeNull();
    expect(buildGhost(r.state, r.time).n).toBeGreaterThan(0);
  });
});

describe('v2.7 — Succès, cosmétiques, Musée et sauvegardes', () => {
  it('ajoute 8 succès (83) et 8 cosmétiques (78), avec des cibles à jour', () => {
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(99);
    expect(COSMETICS).toHaveLength(94);
    expect(new Set(COSMETICS.map((c) => c.id)).size).toBe(94);
    const newAch = ['world_echos', 'echo_dix', 'le_miroir', 'course_echo_un', 'course_echo_deux', 'course_echo_trois', 'course_echo_battu', 'course_echo_rapide'];
    for (const id of newAch) expect(ACHIEVEMENT_MAP[id], id).toBeTruthy();
    const newCos = ['peau_echo', 'aile_miroir', 'clone', 'course_echo', 'ondes', 'reflets', 'echos', 'grand_miroir'];
    for (const id of newCos) expect(COSMETIC_MAP[id], id).toBeTruthy();
    expect(cosmeticsByCategory('skin')).toHaveLength(27);
    expect(cosmeticsByCategory('trail')).toHaveLength(22);
    expect(cosmeticsByCategory('particles')).toHaveLength(19);
    expect(cosmeticsByCategory('palette')).toHaveLength(14);
    expect(cosmeticsByCategory('victory')).toHaveLength(12);
    expect(ACHIEVEMENT_MAP.all_levels.target).toBe(61);
    expect(ACHIEVEMENT_MAP.shards_all.target).toBe(183);
    expect(ACHIEVEMENT_MAP.stars_all.target).toBe(183);
    expect(ACHIEVEMENT_MAP.echo_dix.target).toBe(10);
    expect(ACHIEVEMENT_MAP.course_echo_trois.target).toBe(3);
    expect(SKIN_COLORS.peau_echo).toBeTruthy();
    expect(SKIN_COLORS.aile_miroir).toBeTruthy();
    expect(TRAIL_COLORS.clone).toBeTruthy();
    expect(TRAIL_COLORS.course_echo).toBeTruthy();
    expect(PALETTE_COLORS.echos).toBeTruthy();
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
    expect(sync.newAchievements).toEqual(expect.arrayContaining(['world_echos', 'echo_dix', 'le_miroir', 'course_echo_un', 'course_echo_deux', 'course_echo_trois', 'course_echo_battu', 'course_echo_rapide']));
    expect(sync.newCosmetics).toEqual(expect.arrayContaining(['peau_echo', 'aile_miroir', 'clone', 'course_echo', 'ondes', 'reflets', 'echos', 'grand_miroir']));
  });

  it('met le Musée à jour : 13 mondes, 9 Gardiens, 22 concepts, 63 musiques', () => {
    expect(WORLD_CONCEPTS).toHaveLength(15);
    expect(GUARDIAN_CONCEPTS).toHaveLength(11);
    expect(CONCEPT_BOOK).toHaveLength(26);
    expect(MUSEUM_TRACKS).toHaveLength(73);
    const w13 = WORLD_CONCEPTS.find((w) => w.id === 'world-12')!;
    expect(w13.name).toBe('Les Échos');
    expect(w13.creation.length).toBeGreaterThan(80);
    expect(w13.levels).toEqual(['Les Échos', 'Le Reflet Retardé', 'La Galerie des Ondes', 'Le Chœur des Éclats']);
    const g9 = GUARDIAN_CONCEPTS.find((g) => g.id === 'guardian-boss9')!;
    expect(g9.roman).toBe('IX');
    expect(g9.name).toBe('Le Miroir');
    expect(g9.creation.length).toBeGreaterThan(80);
    expect(g9.subtitle).toContain('170 BPM');
    for (const id of ['murmure', 'reflet', 'onde', 'eclat']) {
      expect(MUSEUM_TRACKS.find((t) => t.id === id)?.origin).toContain('Échos');
    }
    expect(MUSEUM_TRACKS.find((t) => t.id === 'grand_miroir')?.origin).toContain('Miroir');
    expect(MUSEUM_TRACKS.filter((t) => /XIII · Les Échos/.test(t.origin))).toHaveLength(4);
    expect(worldArtSvg(12)).toContain('<svg');
    expect(guardianArtSvg(8, '#9ad7ff', '#b99cff')).toContain('<svg');
    expect(MUSEUM_FRAGMENTS).toHaveLength(23);
  });

  it('reste compatible avec les sauvegardes v2.6 (nouvelles stats à zéro, anciens codes VLM2-/VLM3- lisibles)', () => {
    const old = defaultSave() as unknown as Record<string, unknown>;
    const stats = old.stats as Record<string, unknown>;
    for (const k of ['echoClones', 'echoLocksPassed', 'echoCourseRuns', 'echoCourseBeaten', 'echoCourseBestTime']) delete stats[k];
    delete old.course;
    old.levels = { l49: { ...emptyLevelRecord(), completed: true, stars: 3 } };
    old.editorLevels = [EXAMPLE_LEVELS[0]];
    const migrated = normalizeSave(JSON.parse(JSON.stringify(old)));
    expect(migrated.levels.l49.completed).toBe(true);
    expect(migrated.stats.echoClones).toBe(0);
    expect(migrated.stats.echoLocksPassed).toBe(0);
    expect(migrated.stats.echoCourseRuns).toBe(0);
    expect(migrated.stats.echoCourseBeaten).toBe(0);
    expect(migrated.stats.echoCourseBestTime).toBe(0);
    expect(migrated.course.runs).toEqual([]);
    expect(migrated.course.bestTime).toBeNull();
    expect(migrated.course.bestGhost).toBeNull();
    expect(migrated.course.completed).toBe(false);
    expect(migrated.editorLevels).toHaveLength(1);
    // Un run de Course invalide est écarté, un valide est conservé et trié.
    const g = { time: 48, dt: 0.1, n: 2, x: [110, 148], y: [539, 539], lane: [1, 1] };
    const withCourse = JSON.parse(JSON.stringify({ ...old, course: { runs: [{ time: 0, deaths: 0, accuracy: 90, date: 1 }, { time: 52, deaths: 1, accuracy: 80, date: 2 }, { time: 47, deaths: 0, accuracy: 95, date: 3 }], bestGhost: g } }));
    const s2 = normalizeSave(withCourse);
    expect(s2.course.runs).toHaveLength(2);
    expect(s2.course.runs[0].time).toBe(47);
    expect(s2.course.bestTime).toBe(47);
    expect(s2.course.bestGhost?.n).toBe(2);
    expect(s2.course.completed).toBe(true);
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
