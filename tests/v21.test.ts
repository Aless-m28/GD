import { describe, expect, it } from 'vitest';
import { BOSSES, getBoss } from '../src/game/bosses';
import { simulateBot } from '../src/game/bot';
import { LevelBuilder, LevelMeta } from '../src/game/builder';
import { buildGhost, ghostIsFaster, ghostPoseAt, GHOST_DT, normalizeGhost } from '../src/game/ghost';
import { CAMPAIGN_LEVELS, MIRROR_LEVELS, getLevel } from '../src/game/levels';
import { ACHIEVEMENTS, ACHIEVEMENT_MAP, COSMETICS, COSMETIC_MAP, makeContext, syncUnlocks, WORLD_SIZE } from '../src/game/progression';
import { RENDER_BUDGET } from '../src/game/renderer3d';
import {
  commitCampaign,
  commitTimeAttack,
  defaultSave,
  emptyLevelRecord,
  normalizeSave,
  SaveManager,
  timeAttackMedal,
} from '../src/game/save';
import { buildGhost as _unused } from '../src/game/ghost';
import { createRun, drainEvents, floatOffsetY, stepRun, tideWaterY } from '../src/game/sim';
import { BOUNCE_MIN_SPEED, BOUNCE_VX, BOUNCE_VY, EMPTY_INPUT, GROUND_Y, InputFrame, Level, TICK } from '../src/game/types';
import { TRACKS } from '../src/audio/tracks';
import { WORLDS } from '../src/game/worlds';
import { renderBudgetSummary } from './_render_probe';

void _unused;

function meta(overrides: Partial<LevelMeta> = {}): LevelMeta {
  return {
    id: 'test_v21',
    index: 0,
    world: 7,
    name: 'Test v2.1',
    subtitle: 'Niveau de test v2.1',
    difficulty: 'Normal',
    bpm: 120,
    lengthBeats: 24,
    trackId: 'marees',
    mechanics: ['jump', 'double', 'dash', 'tide', 'bounce'],
    ...overrides,
  };
}

function build(builder: (b: LevelBuilder) => void, overrides: Partial<LevelMeta> = {}): Level {
  const b = new LevelBuilder(meta(overrides));
  builder(b);
  return b.build();
}

function frame(patch: Partial<InputFrame> = {}): InputFrame {
  return { ...EMPTY_INPUT, ...patch };
}

function run(state: ReturnType<typeof createRun>, input: (i: number) => InputFrame, ticks: number, stop?: (s: ReturnType<typeof createRun>) => boolean): void {
  for (let i = 0; i < ticks; i++) {
    stepRun(state, input(i), TICK);
    drainEvents(state);
    if (stop && stop(state)) return;
  }
}

// ─────────────────────────────────────────────────────────── Monde VIII

describe('Monde VIII : La Mer Sans Fond (niveaux 30 à 33)', () => {
  it('ajoute 4 niveaux (2 Hard, 2 Master), 4 pistes originales et 12 étoiles / 12 fragments', () => {
    expect(WORLDS).toHaveLength(15);
    expect(WORLDS[7].name).toBe('La Mer Sans Fond');
    expect(WORLDS[7].roman).toBe('VIII');
    expect(WORLDS[7].art).toBe('mer');
    expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    const mer = CAMPAIGN_LEVELS.filter((l) => l.world === 7);
    expect(mer.map((l) => l.id)).toEqual(['l30', 'l31', 'l32', 'l33']);
    expect(mer.map((l) => l.difficulty)).toEqual(['Hard', 'Hard', 'Master', 'Master']);
    expect(mer.map((l) => l.trackId)).toEqual(['marees', 'ressac', 'abysses', 'baleine']);
    for (const l of mer) {
      expect(TRACKS[l.trackId], l.id).toBeTruthy();
      expect(TRACKS[l.trackId].bpm, l.id).toBe(l.bpm);
      expect(l.shards, l.id).toHaveLength(3);
      expect(l.noMirror, l.id).toBe(true);
    }
    // 39 pistes au total (35 historiques + 4) et 33 niveaux → 99 étoiles et 99 fragments.
    expect(Object.keys(TRACKS)).toHaveLength(73);
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    expect(CAMPAIGN_LEVELS.length * 3).toBe(183);
    expect(ACHIEVEMENT_MAP.shards_all.target).toBe(183);
    expect(ACHIEVEMENT_MAP.stars_all.target).toBe(183);
    expect(ACHIEVEMENT_MAP.all_levels.target).toBe(61);
  });

  it('le bot termine les 4 niveaux du monde VIII avec les 3 fragments, sans chute, sous le temps de référence', () => {
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world === 7)) {
      const r = simulateBot(l);
      const ctx = `${l.id}: finished=${r.finished} deaths=${r.deaths} shards=${r.result.shardCount} time=${r.time.toFixed(2)} par=${l.parTime} cause=${r.deathCause}`;
      expect(r.finished, ctx).toBe(true);
      expect(r.deaths, ctx).toBe(0);
      expect(r.result.shards, ctx).toEqual([true, true, true]);
      expect(r.time, ctx).toBeLessThanOrEqual(l.parTime);
      expect(r.cueIndex, ctx).toBe(r.cueCount);
    }
  });

  it('ne casse rien : 29 niveaux historiques, 29 miroirs et 27 pièges de couloirs restent identiques', () => {
    expect(MIRROR_LEVELS).toHaveLength(29);
    expect(MIRROR_LEVELS.map((l) => l.id)).toEqual(CAMPAIGN_LEVELS.slice(0, 29).map((l) => l.id));
    const laneLevels = CAMPAIGN_LEVELS.filter((l) => l.lanes === 3);
    expect(laneLevels.map((l) => l.id)).toEqual(['l28', 'l29', 'l37']);
    for (const id of ['l30', 'l31', 'l32', 'l33']) {
      const l = getLevel(id)!;
      expect(l.lanes, id).toBeUndefined();
      expect(l.mechanics, id).not.toContain('lanes');
    }
    // Marée et Rebond n'existent nulle part avant le monde VIII.
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 7)) {
      expect(l.tides, l.id).toBeUndefined();
      expect(l.bounceWalls, l.id).toBeUndefined();
      expect(l.mechanics, l.id).not.toContain('tide');
      expect(l.mechanics, l.id).not.toContain('bounce');
      expect(l.solids.some((s) => s.float), l.id).toBe(false);
    }
  });
});

// ─────────────────────────────────────────────────────────── Marée

describe('Marée : l’eau monte et descend avec la musique', () => {
  it('tideWaterY oscille entre lowY et highY sur une période de beats, minimum au début', () => {
    const { level30 } = { level30: getLevel('l30')! };
    const zone = level30.tides![0];
    expect(zone.periodBeats).toBe(8);
    const startBeat = (zone.x - level30.startX) / level30.beatPx;
    const low = tideWaterY(zone, startBeat);
    const high = tideWaterY(zone, startBeat + zone.periodBeats / 2);
    const mid = tideWaterY(zone, startBeat + zone.periodBeats * 0.25);
    expect(low).toBeCloseTo(zone.lowY, 4);
    expect(high).toBeCloseTo(zone.highY, 4);
    expect(mid).toBeGreaterThan(high + 1);
    expect(mid).toBeLessThan(low - 1);
    // Redescend : même niveau après une période complète.
    expect(tideWaterY(zone, startBeat + zone.periodBeats)).toBeCloseTo(low, 4);
    // La marée monte de plus de 80 px, assez pour recouvrir le sol.
    expect(zone.lowY - zone.highY).toBeGreaterThan(80);
  });

  it('l’eau recouvre le sol et tue Lumen s’il reste dans la zone à marée haute', () => {
    const level = build((b) => {
      b.tide(6, 16, { lowY: GROUND_Y, highY: GROUND_Y - 100, periodBeats: 4 });
      b.setLength(30);
    });
    const state = createRun(level, { mode: 'campaign' });
    // Lumen court dans la zone puis s'arrête au milieu : la marée monte et le rattrape.
    run(state, () => frame({ right: true }), 800, (s) => s.player.x > level.startX + 6 * level.beatPx + 120);
    expect(state.finished).toBe(false);
    expect(state.dead).toBe(false);
    run(state, () => frame(), 600, (s) => s.dead);
    expect(state.dead).toBe(true);
    expect(state.deathCause).toBe('tide');
  });

  it('les plateformes flottantes montent et descendent avec la marée et portent Lumen', () => {
    const slab = { float: { amp: 9, periodBeats: 4, offsetBeats: 0 } };
    const bpx = 380 * (60 / 120);
    const up = floatOffsetY(slab, 1); // quart de période → maximum (positif = vers le bas)
    const mid = floatOffsetY(slab, 0);
    const down = floatOffsetY(slab, 3);
    expect(mid).toBeCloseTo(0, 5);
    expect(up).toBeCloseTo(9, 5);
    expect(down).toBeCloseTo(-9, 5);
    void bpx;
    const level = build((b) => {
      b.pit(8, 4);
      b.floatSlab(8, 4, 20, { amp: 12, periodBeats: 4 });
      b.setLength(20);
    });
    const r = simulateBot(level, { recordTrajectory: true });
    expect(r.finished).toBe(true);
    expect(r.deaths).toBe(0);
    // Lumen a bien traversé la plateforme flottante au-dessus du vide.
    const ys = r.trajectory.filter((q) => q.x > level.startX + 8 * level.beatPx && q.x < level.startX + 12 * level.beatPx).map((q) => q.y);
    expect(ys.length).toBeGreaterThan(5);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(4);
  });
});

// ─────────────────────────────────────────────────────────── Rebond

describe('Rebond : charger un mur de tuiles renvoie plus haut et plus vite dans l’autre sens', () => {
  const wallLevel = () =>
    build((b) => {
      b.bounceWall(10, { cue: false, thorns: true });
      b.setLength(24);
    }, { mechanics: ['jump', 'double', 'dash', 'bounce'] });

  it('expose ses constantes et n’existe que dans les niveaux du monde VIII', () => {
    expect(BOUNCE_MIN_SPEED).toBe(220);
    expect(BOUNCE_VX).toBeGreaterThan(380);
    expect(BOUNCE_VY).toBeGreaterThan(790);
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 7)) expect(l.bounceWalls, l.id).toBeUndefined();
    const withWalls = CAMPAIGN_LEVELS.filter((l) => (l.bounceWalls?.length ?? 0) > 0).map((l) => l.id);
    expect(withWalls).toEqual(['l31', 'l32', 'l33', 'l37']);
    // Chaque mur porte ses ronces sur le dessus.
    for (const id of withWalls) {
      const l = getLevel(id)!;
      for (const w of l.bounceWalls!) {
        const hasThorns = l.hazards.some((h) => h.kind === 'thorn' && h.y + h.h <= w.y + 2 && h.x <= w.x + 2 && h.x + h.w >= w.x + w.w - 2);
        expect(hasThorns, `${id} mur sans ronces`).toBe(true);
      }
    }
  });

  it('une charge rapide rebondit : vx inversé et accéléré, vy vers le haut, compteur et événement', () => {
    const level = wallLevel();
    const wall = level.bounceWalls![0];
    const state = createRun(level, { mode: 'campaign' });
    let bouncedAt: { vx: number; vy: number; x: number } | null = null;
    for (let i = 0; i < 900 && !bouncedAt; i++) {
      stepRun(state, frame({ right: true }), TICK);
      const ev = drainEvents(state);
      if (ev.includes('bounce')) bouncedAt = { vx: state.player.vx, vy: state.player.vy, x: state.player.x };
    }
    expect(bouncedAt).not.toBeNull();
    expect(state.rebounds).toBe(1);
    expect(bouncedAt!.vx).toBe(-BOUNCE_VX);
    expect(bouncedAt!.vy).toBe(-BOUNCE_VY);
    expect(bouncedAt!.x + state.player.w).toBeLessThanOrEqual(wall.x + 1);
    // Plus vite qu'une course (380 px/s) et plus haut qu'un saut (132 px).
    expect(Math.abs(bouncedAt!.vx)).toBeGreaterThan(380);
    expect((BOUNCE_VY * BOUNCE_VY) / (2 * 1175)).toBeGreaterThan(132);
  });

  it('une charge trop lente ne rebondit pas : le mur bloque simplement', () => {
    const level = wallLevel();
    const wall = level.bounceWalls![0];
    const state = createRun(level, { mode: 'campaign' });
    // Lumen approche le mur presque à l'arrêt (vitesse très inférieure au seuil de rebond).
    state.player.x = wall.x - state.player.w - 4;
    state.player.vx = 120;
    expect(state.player.vx).toBeLessThan(BOUNCE_MIN_SPEED);
    for (let i = 0; i < 30; i++) {
      stepRun(state, frame({ right: true }), TICK);
      drainEvents(state);
    }
    expect(state.rebounds).toBe(0);
    expect(state.player.x + state.player.w).toBeLessThanOrEqual(wall.x + 1);
    expect(state.player.vx).toBe(0);
  });

  it('le mur ne se franchit pas d’un simple saut : ses ronces tuent au-dessus', () => {
    const level = wallLevel();
    const state = createRun(level, { mode: 'campaign' });
    const wall = level.bounceWalls![0];
    // Saute juste devant le mur : les ronces du dessus sont fatales.
    let dead = false;
    for (let i = 0; i < 1200 && !dead; i++) {
      const near = wall.x - (state.player.x + state.player.w) < 46 && state.player.grounded;
      stepRun(state, frame({ right: true, jumpPressed: near, jumpDown: near }), TICK);
      drainEvents(state);
      if (state.dead) dead = true;
    }
    expect(dead).toBe(true);
    expect(state.deathCause).toBe('thorn');
  });

  it('le bot rebondit sur les murs des niveaux 31, 32 et 33 et compte ses rebonds', () => {
    for (const id of ['l31', 'l32', 'l33']) {
      const l = getLevel(id)!;
      const r = simulateBot(l);
      expect(r.finished, id).toBe(true);
      expect(r.deaths, id).toBe(0);
      expect(r.state.rebounds, id).toBeGreaterThanOrEqual((l.bounceWalls?.length ?? 0));
    }
    // Les statistiques cumulent les rebonds.
    const save = defaultSave();
    const l = getLevel('l31')!;
    const r = simulateBot(l);
    commitCampaign(save, l, r.state, r.result);
    expect(save.stats.rebounds).toBe(r.state.rebounds);
    expect(save.stats.rebounds).toBeGreaterThan(0);
  });
});

// ─────────────────────────────────────────────────────────── Baleine

describe('La Baleine des Marées : quatrième Gardienne, 3 phases, vagues en rythme', () => {
  const whale = getBoss('boss4')!;

  it('déclare la quatrième Gardienne : 3 phases, 3 couloirs, piste synchronisée', () => {
    expect(BOSSES).toHaveLength(11);
    expect(whale).toBeTruthy();
    expect(whale.order).toBe(3);
    expect(whale.name).toBe('La Baleine des Marées');
    expect(whale.level.id).toBe('boss4');
    expect(whale.level.world).toBe(7);
    expect(whale.level.lanes).toBe(3);
    expect(whale.level.bpm).toBe(156);
    expect(whale.level.trackId).toBe('baleine');
    expect(TRACKS.baleine.bpm).toBe(whale.level.bpm);
    expect(TRACKS.baleine.drums).toBe('boss');
    const b = whale.level.boss!;
    expect(b.phases).toHaveLength(3);
    expect(b.phases[0].startBeat).toBe(0);
    for (let i = 1; i < b.phases.length; i++) {
      expect(b.phases[i].startBeat).toBeGreaterThan(b.phases[i - 1].coreBeat);
      expect(b.phases[i].coreBeat).toBeGreaterThan(b.phases[i].startBeat);
    }
  });

  it('envoie des vagues basses (sautables) et des lames hautes (à éviter en changeant de couloir), télégraphiées 4 temps avant', () => {
    const atks = whale.level.bossAttacks ?? [];
    expect(atks.length).toBeGreaterThan(15);
    expect(atks.every((a) => a.kind === 'wave')).toBe(true);
    for (const a of atks) {
      expect(a.hitBeat - a.tellBeat).toBeCloseTo(4, 5);
      expect(a.activeBeats).toBeGreaterThan(0);
      expect(a.activeBeats).toBeLessThanOrEqual(1.2);
      if (a.lanes) {
        expect(a.lanes.length).toBeGreaterThan(0);
        expect(a.lanes.length).toBeLessThan(3);
        // Jamais deux fois le même couloir dans une vague.
        expect(new Set(a.lanes).size).toBe(a.lanes.length);
      }
    }
    const low = atks.filter((a) => !a.lanes);
    const tall = atks.filter((a) => !!a.lanes);
    expect(low.length).toBeGreaterThan(8);
    expect(tall.length).toBeGreaterThan(8);
    // Vagues basses : petites, au-dessus du sol (sautables). Lames hautes : 170 px, infranchissables d'un saut.
    for (const a of low) expect(a.h).toBeLessThanOrEqual(40);
    for (const a of tall) expect(a.h).toBeGreaterThanOrEqual(160);
    // Chaque phase contient des attaques.
    for (let p = 0; p < 3; p++) {
      const from = b_(p).startBeat;
      const to = p < 2 ? b_(p + 1).startBeat : whale.level.lengthBeats + 1;
      expect(atks.some((a) => a.hitBeat >= from && a.hitBeat < to), `phase ${p}`).toBe(true);
    }
    function b_(p: number) {
      return whale.level.boss!.phases[p];
    }
  });

  it('phase finale : la même phrase de 8 temps se répète trois fois, toujours prévisible', () => {
    const atks = whale.level.bossAttacks ?? [];
    const last = whale.level.boss!.phases[2];
    const phase3 = atks.filter((a) => a.hitBeat >= last.startBeat && a.hitBeat < whale.level.lengthBeats).sort((a, b) => a.hitBeat - b.hitBeat);
    expect(phase3).toHaveLength(12);
    const sig = (a: (typeof phase3)[number]) => `${a.hitBeat % 8}:${a.lanes ? a.lanes.join('') : 'all'}:${a.h}`;
    for (let k = 0; k < 4; k++) expect(sig(phase3[k])).toBe(sig(phase3[k + 4]));
    for (let k = 0; k < 4; k++) expect(sig(phase3[k])).toBe(sig(phase3[k + 8]));
    // Le schéma alterne lame haute (2 couloirs) et vague basse (tous les couloirs) tous les 2 temps.
    for (let i = 1; i < phase3.length; i++) expect(phase3[i].hitBeat - phase3[i - 1].hitBeat).toBeCloseTo(2, 5);
  });

  it('change de couloir à chaque phase et le bot vainc la Baleine sans chute', () => {
    const r = simulateBot(whale.level, { mode: 'boss' });
    const ctx = `boss4: finished=${r.finished} deaths=${r.deaths} hp=${r.state.bossHp} phase=${r.state.bossPhase} cause=${r.deathCause}`;
    expect(r.finished, ctx).toBe(true);
    expect(r.deaths, ctx).toBe(0);
    expect(r.state.bossHp, ctx).toBe(0);
    expect(r.state.bossDefeated, ctx).toBe(true);
    expect(r.state.bossPhase, ctx).toBeGreaterThanOrEqual(3);
    // Le bot a réellement changé de couloir pour esquiver les lames hautes.
    expect(r.state.laneChanges).toBeGreaterThanOrEqual(6);
  });

  it('une vague ne blesse que les couloirs qu’elle occupe ; une vague basse se saute', () => {
    const waveLevel = (lanes: number[]) =>
      build((b) => {
        b.setBoss({
          id: 'test-whale',
          order: 0,
          name: 'Test',
          epithet: 'Test',
          palette: ['#4fe0ff', '#1b6fa8', '#f0ffff'],
          phases: [
            { startBeat: 0, coreBeat: 6, label: 'I' },
            { startBeat: 7, coreBeat: 12, label: 'II' },
            { startBeat: 13, coreBeat: 18, label: 'III' },
          ],
        });
        b.bossWave(8, lanes, { jump: false, height: 0, h: 170, w: 84 });
        b.setLength(22);
      }, { id: 'test-boss-wave', lanes: 3, mechanics: ['jump', 'double', 'dash', 'lanes'], lengthBeats: 22 });
    // Lame haute sur les couloirs 0 et 1, Lumen reste au couloir 1 : touché.
    const hit = createRun(waveLevel([0, 1]), { mode: 'boss' });
    run(hit, () => frame({ right: true }), 1400, (s) => s.dead);
    expect(hit.dead).toBe(true);
    expect(hit.deathCause).toBe('boss');
    // En glissant au couloir 2 avant la vague, Lumen passe.
    const safe = createRun(waveLevel([0, 1]), { mode: 'boss' });
    let shifted = false;
    run(
      safe,
      () => {
        const f = frame({ right: true });
        if (!shifted && safe.beat > 3.5) {
          f.laneDownPressed = true;
          shifted = true;
        }
        return f;
      },
      1400,
      (s) => s.bossHp < 1 || s.finished,
    );
    expect(safe.dead).toBe(false);
    expect(safe.player.lane).toBe(2);
    expect(safe.bossHp).toBe(0);
    // Vague basse sur tous les couloirs : sauter au bon moment évite le choc.
    const lowLvl = build((b) => {
      b.setBoss({
        id: 'test-whale2',
        order: 0,
        name: 'Test',
        epithet: 'Test',
        palette: ['#4fe0ff', '#1b6fa8', '#f0ffff'],
        phases: [
        { startBeat: 0, coreBeat: 6, label: 'I' },
        { startBeat: 7, coreBeat: 12, label: 'II' },
        { startBeat: 13, coreBeat: 18, label: 'III' },
      ],
      });
      b.bossWave(8, [0, 1, 2], { jump: true });
      b.setLength(22);
    }, { id: 'test-boss-wave2', lanes: 3, mechanics: ['jump', 'double', 'dash', 'lanes'], lengthBeats: 22 });
    const jump = createRun(lowLvl, { mode: 'boss' });
    let jumped = false;
    run(
      jump,
      () => {
        const f = frame({ right: true });
        if (!jumped && jump.beat > 7.05) {
          f.jumpPressed = true;
          f.jumpDown = true;
          jumped = true;
        }
        return f;
      },
      1400,
      (s) => s.bossHp < 1 || s.finished,
    );
    expect(jump.dead).toBe(false);
    expect(jump.bossHp).toBe(0);
    const noJump = createRun(lowLvl, { mode: 'boss' });
    run(noJump, () => frame({ right: true }), 1400, (s) => s.dead);
    expect(noJump.dead).toBe(true);
    expect(noJump.deathCause).toBe('boss');
  });
});

// ─────────────────────────────────────────────────────────── Mode Fantôme

describe('Mode Fantôme : le meilleur parcours est rejoué depuis la sauvegarde locale', () => {
  it('buildGhost / ghostPoseAt : échantillonnage 0,1 s, interpolation linéaire et fin au temps du record', () => {
    const level = getLevel('l30')!;
    const r = simulateBot(level);
    const ghost = buildGhost(r.state, r.result.time);
    expect(ghost.dt).toBe(GHOST_DT);
    expect(ghost.n).toBeGreaterThan(100);
    expect(ghost.n).toBe(Math.min(Math.floor(r.state.ghostRec.length / 4), 2000));
    expect(ghost.time).toBeCloseTo(r.result.time, 2);
    const p0 = ghostPoseAt(ghost, 0);
    expect(p0).not.toBeNull();
    expect(p0!.x).toBe(ghost.x[0]);
    const pMid = ghostPoseAt(ghost, 0.15);
    expect(pMid).not.toBeNull();
    expect(pMid!.x).toBeGreaterThanOrEqual(Math.min(ghost.x[1], ghost.x[2]));
    expect(pMid!.x).toBeLessThanOrEqual(Math.max(ghost.x[1], ghost.x[2]));
    // Le parcours avance globalement vers la droite et finit près de l'arrivée.
    expect(ghost.x[ghost.n - 1]).toBeGreaterThan(ghost.x[0] + 5000);
    expect(ghost.x[ghost.n - 1]).toBeGreaterThan(level.finishX - 200);
    // Après la fin (+ marge), le fantôme disparaît ; avant le départ, rien.
    expect(ghostPoseAt(ghost, -0.1)).toBeNull();
    expect(ghostPoseAt(ghost, ghost.time + 1.5)).toBeNull();
    expect(ghostPoseAt(null, 1)).toBeNull();
    expect(ghostIsFaster(ghost.time - 0.5, ghost)).toBe(true);
    expect(ghostIsFaster(ghost.time + 0.5, ghost)).toBe(false);
  });

  it('le mode fantôme est activé par défaut et se bascule dans les options', () => {
    const save = defaultSave();
    expect(save.settings.ghost).toBe(true);
    save.settings.ghost = false;
    const back = normalizeSave(save);
    expect(back.settings.ghost).toBe(false);
    const off = normalizeSave({ ...defaultSave(), settings: { ...defaultSave().settings, ghost: 'oui' } });
    expect(off.settings.ghost).toBe(true);
  });

  it('commitCampaign enregistre le meilleur parcours avec le meilleur temps, et le remplace seulement si le temps s’améliore', () => {
    const save = defaultSave();
    const level = getLevel('l01')!;
    const r1 = simulateBot(level);
    const out1 = commitCampaign(save, level, r1.state, r1.result);
    const rec1 = save.levels[level.id];
    expect(rec1.completed).toBe(true);
    expect(rec1.ghost).toBeTruthy();
    expect(rec1.ghost!.time).toBeCloseTo(rec1.bestTime!, 1);
    expect(rec1.ghost!.n).toBeGreaterThan(20);
    expect(save.stats.ghostsBeaten).toBe(0);
    expect(out1.newShards).toBeGreaterThanOrEqual(0);
    // Deuxième course plus lente : le fantôme ne change pas et n'est pas « battu ».
    const slow = { ...r1.result, time: r1.result.time + 5 };
    commitCampaign(save, level, r1.state, slow);
    expect(save.levels[level.id].ghost).toBe(rec1.ghost);
    expect(save.stats.ghostsBeaten).toBe(0);
    // Troisième course plus rapide : le fantôme est battu (compteur +1) et remplacé.
    const fast = { ...r1.result, time: r1.result.time - 1.5 };
    commitCampaign(save, level, r1.state, fast);
    expect(save.levels[level.id].ghost!.time).toBeCloseTo(fast.time, 2);
    expect(save.stats.ghostsBeaten).toBe(1);
  });

  it('commitTimeAttack met aussi à jour le fantôme local quand le record tombe', () => {
    const save = defaultSave();
    const level = getLevel('l02')!;
    const r = simulateBot(level);
    commitTimeAttack(save, level, r.state, r.result);
    expect(save.levels[level.id].ghost).toBeTruthy();
    expect(save.levels[level.id].ghost!.time).toBeCloseTo(save.timeAttack[level.id].bestTime, 1);
    expect(save.timeAttack[level.id].medal).toBe(timeAttackMedal(r.result.time, level.parTime));
  });

  it('le fantôme vit uniquement dans la sauvegarde locale et se normalise sans réseau', () => {
    const save = defaultSave();
    const level = getLevel('l30')!;
    const r = simulateBot(level);
    save.levels[level.id] = { ...emptyLevelRecord(), completed: true, bestTime: r.result.time, ghost: buildGhost(r.state, r.result.time) };
    const manager = new SaveManager();
    const text = manager.exportString(save);
    expect(text).not.toMatch(/https?:\/\//);
    const back = manager.importString(text);
    const g = back.levels[level.id].ghost!;
    expect(g.n).toBeGreaterThan(100);
    expect(g.x.length).toBe(g.n);
    expect(g.y.length).toBe(g.n);
    expect(g.lane.length).toBe(g.n);
    expect(g.x.every((v) => Number.isFinite(v))).toBe(true);
    // Un fantôme corrompu est ignoré, le reste de la sauvegarde est conservé.
    const bad = normalizeSave({
      levels: {
        l01: { ...emptyLevelRecord(), completed: true, bestTime: 30, ghost: { time: 30, n: 4, x: [1, 2], y: [1, 2, 3, 4], lane: [1, 1, 1, 1] } },
        l02: { ...emptyLevelRecord(), completed: true, bestTime: 30, ghost: { time: 'x', n: 2 } },
      },
    });
    expect(bad.levels.l01.completed).toBe(true);
    expect(bad.levels.l01.ghost).toBeUndefined();
    expect(bad.levels.l02.ghost).toBeUndefined();
    expect(normalizeGhost(null)).toBeNull();
    expect(normalizeGhost('nope')).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────── Récompenses & compatibilité

function COSMETRIC_ID_OK(save: ReturnType<typeof defaultSave>): boolean {
  return !save.cosmeticsUnlocked.includes('eau') && !save.cosmeticsUnlocked.includes('ondine') && save.cosmeticsUnlocked.includes('echo');
}

describe('Récompenses v2.1 : 5 succès, 6 cosmétiques, sauvegardes v2.0 compatibles', () => {
  it('compte 58 succès et 46 cosmétiques, dont l’Aile Aquatique et la Traînée d’Eau', () => {
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(COSMETICS).toHaveLength(94);
    for (const id of ['world_mer', 'mer_hard', 'baleine', 'rebond_ten', 'ghost_three']) {
      expect(ACHIEVEMENT_MAP[id], id).toBeTruthy();
    }
    const skin = COSMETIC_MAP.ondine;
    expect(skin.category).toBe('skin');
    expect(skin.name).toBe('Aile Aquatique');
    const trail = COSMETIC_MAP.eau;
    expect(trail.category).toBe('trail');
    expect(trail.name).toMatch(/Traînée d.Eau/);
    for (const id of ['ondine', 'spectre', 'eau', 'ecume', 'abysses', 'vague']) expect(COSMETIC_MAP[id], id).toBeTruthy();
    // Les nouveaux cosmétiques sont verrouillés sur une sauvegarde vierge.
    const base = defaultSave();
    for (const id of ['ondine', 'spectre', 'eau', 'ecume', 'abysses', 'vague']) {
      expect(COSMETIC_MAP[id].unlocked(makeContext(base)), id).toBe(false);
    }
  });

  it('débloque les 5 succès et les 6 cosmétiques en jouant le monde VIII et les fantômes', () => {
    const save = defaultSave();
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 7)) save.levels[l.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };
    save.stats.rebounds = 10;
    save.stats.ghostsBeaten = 3;
    for (const id of ['l30', 'l31', 'l32', 'l33']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, bestPercent: 100 };
    expect(COSMETIC_MAP.eau.unlocked(makeContext(save))).toBe(false);
    save.bosses.boss4 = { defeated: true, bestTime: 55, completions: 1, deaths: 1, bestAccuracy: 90 };
    const sync = syncUnlocks(save);
    for (const id of ['world_mer', 'mer_hard', 'baleine', 'rebond_ten', 'ghost_three']) {
      expect(sync.newAchievements, id).toContain(id);
    }
    for (const id of ['ondine', 'spectre', 'eau', 'ecume', 'abysses', 'vague']) {
      expect(sync.newCosmetics, id).toContain(id);
    }
    expect(makeContext(save).baleineDefeated).toBe(1);
  });

  it('une sauvegarde v2.0 (sans fantôme ni réglage ghost) se recharge sans perte', () => {
    // Sauvegarde telle que produite par VELUM v2.0 : pas de levels[id].ghost, pas de settings.ghost,
    // pas de stats.ghostsBeaten/rebounds, pas de niveaux du monde VIII.
    const v20 = defaultSave() as unknown as Record<string, unknown>;
    const data = JSON.parse(JSON.stringify(v20));
    delete data.settings.ghost;
    delete data.stats.ghostsBeaten;
    delete data.stats.rebounds;
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 7)) {
      data.levels[l.id] = {
        completed: true,
        bestPercent: 100,
        stars: 3,
        fragmentsMask: 7,
        bestScore: 4200,
        bestTime: l.parTime - 1,
        bestAccuracy: 92,
        maxCombo: 24,
        completions: 2,
        deaths: 3,
        perfect: true,
      };
    }
    data.bosses.boss1 = { defeated: true, bestTime: 50, completions: 1, deaths: 1, bestAccuracy: 90 };
    data.bosses.boss2 = { defeated: true, bestTime: 55, completions: 1, deaths: 2, bestAccuracy: 88 };
    data.bosses.boss3 = { defeated: true, bestTime: 58, completions: 1, deaths: 1, bestAccuracy: 90 };
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 7)) {
      data.mirror[l.id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7, bestPercent: 100 };
    }
    data.selected = { skin: 'echo', trail: 'constellation', particles: 'lucioles', palette: 'theatre', victory: 'rideau' };
    const text = JSON.stringify({ app: 'velum', version: 1, exportedAt: '2026-12-01T00:00:00.000Z', data });
    const manager = new SaveManager();
    const back = manager.importString(text);
    // Rien de perdu.
    expect(back.levels.l01.completed).toBe(true);
    expect(back.levels.l29.completed).toBe(true);
    expect(back.levels.l29.bestScore).toBe(4200);
    expect(back.bosses.boss1.defeated).toBe(true);
    expect(back.mirror.l01.completed).toBe(true);
    expect(back.selected.skin).toBe('echo');
    // Champs v2.1 : valeurs par défaut sûres.
    expect(back.settings.ghost).toBe(true);
    expect(back.stats.ghostsBeaten).toBe(0);
    expect(back.stats.rebounds).toBe(0);
    expect(back.levels.l01.ghost).toBeUndefined();
    // Le monde VIII est accessible et la compatibilité ne casse pas les décomptes.
    expect(back.levels.l30).toBeUndefined();
    expect(CAMPAIGN_LEVELS.findIndex((l) => l.id === 'l30')).toBe(29);
    expect(makeContext(back).completed).toBe(29);
    expect(makeContext(back).allCompleted).toBe(false);
    // Les succès et cosmétiques du monde VIII restent verrouillés (les 29 seuils historiques ne les donnent pas).
    expect(back.achievements.first_steps).toBeDefined();
    expect(back.achievements.all_levels).toBeUndefined();
    expect(back.achievements.world_mer).toBeUndefined();
    expect(back.achievements.baleine).toBeUndefined();
    expect(back.cosmeticsUnlocked).toContain('echo');
    expect(COSMETRIC_ID_OK(back)).toBe(true);
    expect(COSMETIC_MAP.eau.unlocked(makeContext(back))).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────── Budget 3D

describe('Budget 3D v2.1 : même budget de lumières, qualité auto conservée', () => {
  it('garde 3 lumières, 1 ombre et un plafond de draw calls/triangles compatible avec le monde VIII', () => {
    const r = renderBudgetSummary();
    expect(r.budget.lights).toBe(3);
    expect(r.budget.shadowMaps).toBe(1);
    expect(r.budget.targetFps).toBe(60);
    expect(r.budget.maxDrawCallsGameplay).toBeLessThanOrEqual(40);
    expect(r.budget.maxDrawCalls).toBeLessThanOrEqual(54);
    expect(r.budget.maxTrianglesHigh).toBeLessThanOrEqual(100000);
    expect(RENDER_BUDGET.maxDrawCallsGameplay).toBe(40);
  });

  it('borne le coût des nouveaux objets 3D : eau, dalles flottantes, murs de rebond et fantôme restent discrets', () => {
    for (const id of ['l30', 'l31', 'l32', 'l33']) {
      const l = getLevel(id)!;
      // Une surface d'eau par zone de marée, une seule au plus par niveau (budget 1 draw call par zone).
      expect(l.tides!.length, id).toBeGreaterThanOrEqual(1);
      expect(l.tides!.length, id).toBeLessThanOrEqual(2);
      // Les murs de rebond sont rares et groupés dans un seul mesh instancié.
      expect((l.bounceWalls?.length ?? 0), id).toBeLessThanOrEqual(2);
      // Les dalles flottantes restent peu nombreuses (un seul mesh instancié).
      expect(l.solids.filter((s) => s.float).length, id).toBeLessThanOrEqual(4);
    }
    // Les quatre niveaux gardent un décor mesuré : pas d'explosion du nombre de solides.
    for (const id of ['l30', 'l31', 'l32', 'l33']) {
      expect(getLevel(id)!.solids.length, id).toBeLessThan(40);
    }
    // La Baleine : une seule instance d'attaques (3 vagues simultanées au maximum).
    const whale = getBoss('boss4')!;
    const overlapping: Record<number, number> = {};
    for (const a of whale.level.bossAttacks ?? []) {
      const k = Math.round(a.hitBeat);
      expect(a.lanes?.length ?? 3).toBeLessThanOrEqual(3);
      overlapping[k] = (overlapping[k] ?? 0) + (a.lanes?.length ?? 3);
    }
    expect(Math.max(...Object.values(overlapping))).toBeLessThanOrEqual(3);
  });
});
