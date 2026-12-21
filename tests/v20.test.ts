import { describe, expect, it } from 'vitest';
import { simulateBot } from '../src/game/bot';
import { CAMPAIGN_LEVELS, getLevel } from '../src/game/levels';
import { mirrorLevel } from '../src/game/mirror';
import { ACHIEVEMENTS, COSMETICS, WORLD_SIZE, makeContext, syncUnlocks } from '../src/game/progression';
import { defaultSave, emptyLevelRecord, isLevelUnlocked, nextLevelIndex } from '../src/game/save';
import { SaveManager } from '../src/game/save';
import { canUseLanes, createRun, stepRun } from '../src/game/sim';
import { EMPTY_INPUT, GROUND_Y, InputFrame, Level, TICK } from '../src/game/types';
import { WORLDS } from '../src/game/worlds';
import { TRACKS } from '../src/audio/tracks';
import { renderBudgetSummary } from './_render_probe';

function frame(patch: Partial<InputFrame> = {}): InputFrame {
  return { ...EMPTY_INPUT, right: true, ...patch };
}

function runUntil(state: ReturnType<typeof createRun>, pred: () => boolean, maxTicks = 120 * 60): void {
  for (let i = 0; i < maxTicks && !pred(); i++) stepRun(state, frame(), TICK);
}

/** A tiny synthetic 3-lane level for deterministic unit tests. */
function laneTestLevel(): Level {
  const base = getLevel('l28')!;
  return {
    ...base,
    id: 'test-lanes',
    lanes: 3,
    hazards: [
      { id: 1, kind: 'thorn', x: 600, y: GROUND_Y - 170, w: 58, h: 170, dir: 'up', lanes: [1] },
      { id: 2, kind: 'thorn', x: 1200, y: GROUND_Y - 170, w: 58, h: 170, dir: 'up', lanes: [0, 1] },
    ],
    cues: [],
    shards: [],
    checkpoint: null,
    boss: undefined,
    bossAttacks: undefined,
  };
}

describe('v2.0 — couloirs 3D', () => {
  it('les niveaux 28 et 29 sont les seuls à trois couloirs, le reste demeure en couloir unique', () => {
    expect(WORLDS).toHaveLength(15);
    expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    const laneLevels = CAMPAIGN_LEVELS.filter((l) => l.lanes === 3);
    expect(laneLevels.map((l) => l.id)).toEqual(['l28', 'l29', 'l37']);
    expect(laneLevels.every((l) => l.world === 6 || l.world === 8)).toBe(true);
    expect(CAMPAIGN_LEVELS.filter((l) => l.world < 6).every((l) => l.lanes === undefined)).toBe(true);
    // Chaque niveau à couloirs utilise des pièges qui n'occupent qu'un ou deux couloirs.
    for (const l of laneLevels) {
      const laneHazards = l.hazards.filter((h) => h.lanes && h.lanes.length > 0);
      expect(laneHazards.length, l.id).toBeGreaterThan(l.world === 6 ? 15 : 5);
      for (const h of laneHazards) {
        expect(h.lanes!.length).toBeGreaterThanOrEqual(1);
        expect(h.lanes!.length).toBeLessThanOrEqual(2);
        for (const ln of h.lanes!) expect(ln).toBeGreaterThanOrEqual(0);
        for (const ln of h.lanes!) expect(ln).toBeLessThanOrEqual(2);
      }
    }
  });

  it('une musique originale par nouveau niveau (39 pistes, 33 de campagne)', () => {
    expect(Object.keys(TRACKS)).toHaveLength(73);
    expect(TRACKS.jardins.bpm).toBe(getLevel('l28')!.bpm);
    expect(TRACKS.cime.bpm).toBe(getLevel('l29')!.bpm);
    expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(61);
  });

  it('le changement de couloir est borné, limité aux niveaux à 3 voies, avec un court délai anti-rebond', () => {
    const lane = laneTestLevel();
    const s = createRun(lane, { mode: 'campaign', modifiers: [], invincible: true, lives: 99 });
    expect(canUseLanes(s)).toBe(true);
    expect(s.player.lane).toBe(1);
    stepRun(s, frame({ laneUpPressed: true }), TICK);
    expect(s.player.lane).toBe(0);
    expect(s.laneChanges).toBe(1);
    // Cooldown : une pression immédiate est mise en tampon, pas perdue.
    stepRun(s, frame({ laneDownPressed: true }), TICK);
    expect(s.player.lane).toBe(0);
    expect(s.player.laneBuffer).toBe(1);
    stepRun(s, frame(), TICK);
    expect(s.player.lane).toBe(0);
    // Le pas en tampon s'applique dès la fin du délai anti-rebond (0,12 s).
    for (let i = 0; i < Math.ceil(0.2 / TICK); i++) stepRun(s, frame(), TICK);
    expect(s.player.lane).toBe(1);
    expect(s.laneChanges).toBe(2);
    // Le pas appliqué depuis le tampon a lui-même ouvert un nouveau délai anti-rebond.
    for (let i = 0; i < Math.ceil(0.2 / TICK); i++) stepRun(s, frame(), TICK);
    // Bornes : impossible de sortir des 3 couloirs à gauche.
    stepRun(s, frame({ laneUpPressed: true }), TICK);
    expect(s.player.lane).toBe(0);
    expect(s.laneChanges).toBe(3);
    for (let i = 0; i < Math.ceil(0.2 / TICK); i++) stepRun(s, frame(), TICK);
    stepRun(s, frame({ laneUpPressed: true }), TICK);
    expect(s.player.lane).toBe(0);
    expect(s.player.laneBuffer).toBe(0);
    expect(s.laneChanges).toBe(3);
    // Deux pas vers la droite après le délai anti-rebond.
    stepRun(s, frame({ laneDownPressed: true }), TICK);
    expect(s.player.lane).toBe(1);
    for (let i = 0; i < Math.ceil(0.2 / TICK); i++) stepRun(s, frame(), TICK);
    stepRun(s, frame({ laneDownPressed: true }), TICK);
    expect(s.player.lane).toBe(2);
    expect(s.laneChanges).toBe(5);
    // Une seule pression ne fait jamais sortir de la borne droite.
    for (let i = 0; i < Math.ceil(0.2 / TICK); i++) stepRun(s, frame(), TICK);
    stepRun(s, frame({ laneDownPressed: true }), TICK);
    expect(s.player.lane).toBe(2);
    expect(s.laneChanges).toBe(5);
    // Niveau classique : les entrées de couloir sont sans effet.
    const classic = createRun(getLevel('l01')!, { mode: 'campaign', modifiers: [], invincible: true, lives: 99 });
    expect(canUseLanes(classic)).toBe(false);
    stepRun(classic, frame({ laneUpPressed: true }), TICK);
    stepRun(classic, frame({ laneDownPressed: true }), TICK);
    expect(classic.player.lane).toBe(1);
    expect(classic.laneChanges).toBe(0);
  });

  it('un piège de couloir ne touche que les couloirs qu’il occupe', () => {
    const lane = laneTestLevel();
    // Couloir central : la haie du centre (x=600) tue.
    const hit = createRun(lane, { mode: 'campaign', modifiers: [], lives: 1 });
    runUntil(hit, () => hit.dead || hit.finished, 120 * 30);
    expect(hit.dead).toBe(true);
    expect(hit.deathCause).toBe('thorn');
    expect(hit.player.x).toBeGreaterThan(560);
    expect(hit.player.x).toBeLessThan(660);
    // Couloir gauche : Lumen passe la première haie, puis meurt sur celle qui occupe [0, 1].
    const left = createRun(lane, { mode: 'campaign', modifiers: [], lives: 1 });
    stepRun(left, frame({ laneUpPressed: true }), TICK);
    expect(left.player.lane).toBe(0);
    runUntil(left, () => left.dead || left.finished, 120 * 30);
    expect(left.dead).toBe(true);
    expect(left.player.x).toBeGreaterThan(1160);
    expect(left.player.x).toBeLessThan(1270);
    // Couloir droit : aucun des deux pièges ne l'atteint.
    const right = createRun(lane, { mode: 'campaign', modifiers: [], lives: 1 });
    stepRun(right, frame({ laneDownPressed: true }), TICK);
    expect(right.player.lane).toBe(2);
    for (let i = 0; i < 120 * 8 && !right.dead; i++) stepRun(right, frame(), TICK);
    expect(right.dead).toBe(false);
    expect(right.player.x).toBeGreaterThan(1500);
  });

  it('le bot termine les 2 niveaux à couloirs et leurs miroirs, sans chute, avec 3 fragments', () => {
    for (const id of ['l28', 'l29']) {
      const level = getLevel(id)!;
      const r = simulateBot(level);
      expect(r.finished, id).toBe(true);
      expect(r.deaths, id).toBe(0);
      expect(r.result.shards, id).toEqual([true, true, true]);
      expect(r.result.stars, id).toBe(3);
      expect(r.time, id).toBeLessThanOrEqual(level.parTime);
      expect(r.state.laneChanges, `${id} doit vraiment changer de couloir`).toBeGreaterThanOrEqual(12);
      expect(r.cueIndex, id).toBe(r.cueCount);
      // Miroir : les couloirs sont inversés (0 ↔ 2) et le bot s'en sort aussi.
      const m = mirrorLevel(level);
      expect(m.lanes, id).toBe(3);
      for (const h of m.hazards) {
        const orig = level.hazards.find((o) => Math.round(level.startX + level.finishX - (o.x + o.w)) === Math.round(h.x) && o.w === h.w);
        if (orig?.lanes) expect(h.lanes, `${id} couloirs miroir`).toEqual(orig.lanes.map((l) => 2 - l).sort());
      }
      const rm = simulateBot(m, { mode: 'mirror' });
      expect(rm.finished, `${id} miroir`).toBe(true);
      expect(rm.deaths, `${id} miroir`).toBe(0);
      expect(rm.result.shards, `${id} miroir`).toEqual([true, true, true]);
      // Les pièges du niveau d'origine ne sont jamais mutés.
      expect(level.lanes).toBe(3);
      expect(level.hazards.some((h) => h.lanes?.includes(0))).toBe(true);
    }
  });

  it('roadmap : le monde VII s’ouvre après le niveau 27, le monde VIII après le 29, avec 58 succès et 46 cosmétiques', () => {
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(COSMETICS).toHaveLength(94);
    const save = defaultSave();
    expect(isLevelUnlocked(save, CAMPAIGN_LEVELS.findIndex((l) => l.id === 'l28'))).toBe(false);
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 6)) save.levels[l.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    expect(isLevelUnlocked(save, CAMPAIGN_LEVELS.findIndex((l) => l.id === 'l28'))).toBe(true);
    expect(nextLevelIndex(save)).toBe(27);
    const ctx = makeContext(save);
    expect(ctx.worldTotals).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    expect(ctx.worldCompleted[6]).toBe(false);
    expect(ctx.allCompleted).toBe(false);
    // Les deux niveaux du monde VII terminés : 29 niveaux, 87 fragments, 87 étoiles ; le monde VIII reste scellé.
    for (const id of ['l28', 'l29']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    const ctxMid = makeContext(save);
    expect(ctxMid.completed).toBe(29);
    expect(ctxMid.fragments).toBe(87);
    expect(ctxMid.stars).toBe(87);
    expect(ctxMid.allCompleted).toBe(false);
    expect(ctxMid.worldCompleted[6]).toBe(true);
    expect(ctxMid.worldCompleted[7]).toBe(false);
    expect(isLevelUnlocked(save, CAMPAIGN_LEVELS.findIndex((l) => l.id === 'l30'))).toBe(true);
    // Les quatre niveaux du monde VIII terminés : 33 niveaux, le monde IX reste scellé.
    for (const id of ['l30', 'l31', 'l32', 'l33']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    const ctx2 = makeContext(save);
    expect(ctx2.completed).toBe(33);
    expect(ctx2.fragments).toBe(99);
    expect(ctx2.stars).toBe(99);
    expect(ctx2.allCompleted).toBe(false);
    expect(ctx2.worldCompleted[7]).toBe(true);
    // Les quatre niveaux du monde IX terminés, puis ceux des Fondations : campagne complète (41 niveaux, 123 fragments, 123 étoiles).
    for (const id of ['l34', 'l35', 'l36', 'l37']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    expect(makeContext(save).completed).toBe(37);
    for (const id of ['l38', 'l39', 'l40', 'l41', 'l42', 'l43', 'l44', 'l45', 'l46', 'l47', 'l48', 'l49', 'l50', 'l51', 'l52', 'l53', 'l54', 'l55', 'l56', 'l57', 'l58', 'l59', 'l60', 'l61']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    const ctx3 = makeContext(save);
    expect(ctx3.completed).toBe(61);
    expect(ctx3.fragments).toBe(183);
    expect(ctx3.stars).toBe(183);
    expect(ctx3.allCompleted).toBe(true);
    expect(ctx3.worldCompleted[8]).toBe(true);
    const sync = syncUnlocks(save);
    expect(sync.newAchievements).toEqual(expect.arrayContaining(['all_levels', 'shards_all', 'stars_all', 'world_mer', 'mer_hard', 'world_inverse', 'inverse_master']));
  });

  it('compatibilité : une sauvegarde v1.1 se recharge telle quelle, sans perte', () => {
    const save = defaultSave();
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 6)) {
      save.levels[l.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, bestPercent: 100, perfect: true };
      save.mirror[l.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, bestPercent: 100, perfect: true };
    }
    save.achievements.first_steps = 1;
    save.selected = { skin: 'echo', trail: 'constellation', particles: 'lucioles', palette: 'theatre', victory: 'rideau' };
    const manager = new SaveManager();
    const raw = manager.exportString(save);
    // Simulation d'un ancien format : on retire les champs additifs v2.0 s'ils existaient.
    const json = JSON.parse(raw);
    delete json.lanes;
    delete json.world7;
    const back = manager.importString(JSON.stringify(json));
    expect(back.levels.l27.completed).toBe(true);
    expect(back.levels.l28).toBeUndefined();
    expect(back.mirror.l21.completed).toBe(true);
    expect(back.selected.skin).toBe('echo');
    expect(back.achievements.first_steps).toBe(1);
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    // L'ancien jeu fini (27 niveaux) : le monde VII s'ouvre sans rien perdre du reste.
    expect(isLevelUnlocked(back, 27)).toBe(true);
    expect(nextLevelIndex(back)).toBe(27);
    const ctx = makeContext(back);
    expect(ctx.worldCompleted.slice(0, 6)).toEqual([true, true, true, true, true, true]);
    expect(COSMETICS.every((c) => c.id !== 'echo' || c.unlocked(ctx))).toBe(true);
  });
});

describe('v2.0 — rendu 3D', () => {
  it('la projection du plan 2D vers la 3D reste stricte et déterministe', () => {
    const r = renderBudgetSummary();
    expect(r.singleLaneZ).toEqual([0, 0, 0]);
    expect(r.laneZ).toEqual([-2, 0, 2]);
    expect(r.higherOnScreenIsHigherIn3D).toBe(true);
    expect(r.forwardIncreasesX).toBe(true);
    expect(r.pathZDeterministic).toBe(true);
    expect(r.pathIsCurved).toBe(true);
    expect(r.pathYawBounded).toBe(true);
    expect(r.budget.lights).toBe(3);
    expect(r.budget.targetFps).toBe(60);
    expect(r.budget.maxDrawCallsGameplay).toBeLessThanOrEqual(40);
    expect(r.budget.maxTrianglesHigh).toBeLessThanOrEqual(100000);
    expect(r.threeImported).toBe(true);
  });
});
