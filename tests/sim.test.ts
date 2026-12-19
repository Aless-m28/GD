import { describe, expect, it } from 'vitest';
import { LevelBuilder, LevelMeta } from '../src/game/builder';
import {
  BEAT_WINDOW,
  accuracyOf,
  canUseChrono,
  computeResult,
  createRun,
  drainEvents,
  isRunOver,
  isTempActive,
  setPracticeCheckpoint,
  starsFor,
  stepRun,
  tempAlpha,
} from '../src/game/sim';
import {
  CHRONO_SCALE,
  EMPTY_INPUT,
  GROUND_Y,
  InputFrame,
  Level,
  PLAYER_H,
  RunOptions,
  RunState,
  START_X,
  TICK,
} from '../src/game/types';

function meta(overrides: Partial<LevelMeta> = {}): LevelMeta {
  return {
    id: 'test',
    index: 0,
    world: 0,
    name: 'Test',
    subtitle: 'Niveau de test',
    difficulty: 'Easy',
    bpm: 120,
    lengthBeats: 10,
    trackId: 'eveil',
    mechanics: ['jump', 'double', 'dash', 'phase', 'gravity', 'temp', 'updraft', 'bloom', 'chrono'],
    ...overrides,
  };
}

function build(builder: (b: LevelBuilder) => void, overrides: Partial<LevelMeta> = {}): Level {
  const b = new LevelBuilder(meta(overrides));
  builder(b);
  return b.build();
}

function frame(partial: Partial<InputFrame> = {}): InputFrame {
  return { ...EMPTY_INPUT, ...partial };
}

function run(state: RunState, input: (tick: number) => InputFrame, ticks: number, stop?: (s: RunState) => boolean): void {
  for (let i = 0; i < ticks; i++) {
    stepRun(state, input(i), TICK);
    drainEvents(state);
    if (stop && stop(state)) return;
  }
}

describe('physique et collisions', () => {
  it('un niveau plat sans piège se termine en courant vers la droite', () => {
    const level = build((b) => b.setLength(8));
    const state = createRun(level, { mode: 'campaign' });
    expect(state.finished).toBe(false);
    run(state, () => frame({ right: true }), 1000, (s) => s.finished);
    expect(state.finished).toBe(true);
    expect(state.progress).toBe(100);
    expect(state.deaths).toBe(0);
    expect(state.realTime).toBeLessThan(6);
  });

  it('sauter quitte le sol, retombe, et le double saut consomme la ressource aérienne', () => {
    const level = build((b) => b.setLength(20));
    const state = createRun(level, { mode: 'campaign' });
    const groundY = state.player.y;
    // Saut maintenu quelques ticks.
    run(state, (i) => frame({ jumpPressed: i === 0, jumpDown: i < 20, right: true }), 20);
    expect(state.player.grounded).toBe(false);
    expect(state.player.y).toBeLessThan(groundY - 20);
    expect(state.jumps).toBe(1);
    // Relâcher puis rappuyer en l'air : double saut (la ressource aérienne reste disponible).
    expect(state.player.doubleAvail).toBe(true);
    run(state, (i) => frame({ jumpPressed: i === 4, jumpDown: i >= 4, right: true }), 10);
    expect(state.jumps).toBe(2);
    expect(state.player.doubleAvail).toBe(false);
    // Un troisième appui en l'air ne donne pas de saut supplémentaire.
    run(state, (i) => frame({ jumpPressed: i === 2, jumpDown: true, right: true }), 6);
    expect(state.jumps).toBe(2);
    // Laisser retomber.
    run(state, () => frame({ right: true }), 400);
    expect(state.player.grounded).toBe(true);
    expect(state.player.y).toBeCloseTo(groundY, 0);
    expect(state.finished).toBe(false);
  });

  it('un saut trop court (relâché aussitôt) monte moins haut qu’un saut maintenu', () => {
    const level = (() => {
      const b = new LevelBuilder(meta({ lengthBeats: 30 }));
      b.setLength(30);
      return b.build();
    })();
    const low = createRun(level, { mode: 'campaign' });
    run(low, (i) => frame({ jumpPressed: i === 0, jumpDown: i < 2 }), 40);
    const high = createRun(level, { mode: 'campaign' });
    run(high, (i) => frame({ jumpPressed: i === 0, jumpDown: i < 40 }), 40);
    expect(low.player.y).toBeGreaterThan(high.player.y + 20);
  });

  it('tomber dans un gouffre tue, puis la reprise ramène au départ', () => {
    const level = build((b) => {
      b.gap(3, 2, 'single');
      b.setLength(10);
    });
    const state = createRun(level, { mode: 'campaign' });
    run(state, () => frame({ right: true }), 600, (s) => s.dead);
    expect(state.dead).toBe(true);
    expect(state.deaths).toBe(1);
    expect(state.deathCause).toBe('fall');
    expect(state.lives).toBe(Number.POSITIVE_INFINITY);
    // Attendre la fin de la pause de mort.
    run(state, () => EMPTY_INPUT, 400, (s) => !s.dead);
    expect(state.dead).toBe(false);
    expect(state.player.x).toBeCloseTo(START_X, 0);
    expect(state.player.y).toBeCloseTo(GROUND_Y - PLAYER_H, 0);
    expect(state.shardCount).toBe(0);
  });

  it('une épine tue au contact', () => {
    const level = build((b) => {
      b.thorn(3, { jump: false });
      b.setLength(8);
    });
    const state = createRun(level, { mode: 'campaign' });
    run(state, () => frame({ right: true }), 500, (s) => s.dead);
    expect(state.dead).toBe(true);
    expect(state.deathCause).toBe('thorn');
    expect(state.deaths).toBe(1);
  });

  it('le Voile laisse passer une épine d’Encre quand on bascule dans l’Or', () => {
    const level = build((b) => {
      b.thorn(3, { phase: 0, jump: false });
      b.setLength(8);
    });
    const first = createRun(level, { mode: 'campaign' });
    run(first, () => frame({ right: true }), 500, (s) => s.dead);
    expect(first.dead).toBe(true);

    const second = createRun(level, { mode: 'campaign' });
    run(second, (i) => frame({ right: true, phasePressed: i === 3 }), 900, (s) => s.finished || s.dead);
    expect(second.player.phase).toBe(1);
    expect(second.phaseChanges).toBe(1);
    expect(second.dead).toBe(false);
    expect(second.finished).toBe(true);
  });

  it('l’Élan propulse à la vitesse de dash et consomme une charge aérienne', () => {
    const level = build((b) => b.setLength(20));
    const state = createRun(level, { mode: 'campaign' });
    run(state, () => frame({ right: true }), 40);
    const x0 = state.player.x;
    run(state, (i) => frame({ right: true, dashPressed: i === 0 }), 1);
    expect(state.dashes).toBe(1);
    expect(Math.abs(state.player.vx)).toBeGreaterThan(800);
    expect(state.player.dashAvail).toBe(false);
    run(state, () => frame({ right: true }), 30);
    expect(state.player.x).toBeGreaterThan(x0 + 100);
  });

  it('le modificateur « marche forcée » empêche de reculer', () => {
    const level = build((b) => b.setLength(20));
    const state = createRun(level, { mode: 'challenge', modifiers: ['noLeft'] });
    run(state, () => frame({ right: true }), 60);
    const x = state.player.x;
    expect(x).toBeGreaterThan(START_X + 40);
    run(state, () => frame({ left: true }), 120);
    expect(state.player.x).toBeGreaterThanOrEqual(x - 40);
    // Sans le modificateur, reculer fonctionne.
    const free = createRun(level, { mode: 'campaign' });
    run(free, () => frame({ right: true }), 60);
    const xf = free.player.x;
    run(free, () => frame({ left: true }), 120);
    expect(free.player.x).toBeLessThan(xf - 60);
  });

  it('la Chronostase ralentit le temps, se désactive en Contre-la-montre, et se recharge', () => {
    const level = build((b) => b.setLength(30));
    const state = createRun(level, { mode: 'campaign' });
    run(state, () => frame({ right: true, slowHeld: true }), 60);
    expect(canUseChrono(state)).toBe(true);
    expect(state.player.chronoActive).toBe(true);
    expect(state.timeScale).toBe(CHRONO_SCALE);
    expect(state.time).toBeLessThan(state.realTime * 0.75);
    expect(state.chronoSeconds).toBeGreaterThan(0.3);
    expect(state.player.chrono).toBeLessThan(100);

    const ta = createRun(level, { mode: 'timeattack' });
    run(ta, () => frame({ right: true, slowHeld: true }), 30);
    expect(canUseChrono(ta)).toBe(false);
    expect(ta.player.chronoActive).toBe(false);
    expect(ta.timeScale).toBe(1);
  });

  it('le mode Practice place un jalon et y fait réapparaître Lumen', () => {
    const level = build((b) => {
      b.thorn(6, { jump: false });
      b.setLength(12);
    });
    const state = createRun(level, { mode: 'practice' });
    let marked = false;
    run(
      state,
      (i) => {
        if (!marked && state.player.x > START_X + 300 && state.player.grounded) {
          setPracticeCheckpoint(state);
          marked = true;
        }
        return frame({ right: true });
      },
      600,
      (s) => s.dead,
    );
    expect(marked).toBe(true);
    expect(state.dead).toBe(true);
    expect(state.practiceCheckpoint).not.toBeNull();
    const cpX = state.practiceCheckpoint!.x;
    expect(cpX).toBeGreaterThan(START_X + 250);
    expect(cpX).toBeLessThan(START_X + 500);
    run(state, () => EMPTY_INPUT, 400, (s) => !s.dead);
    expect(state.player.x).toBeCloseTo(cpX, 0);
    // Le ralenti d'entraînement ralentit aussi le temps.
    state.practiceSlow = true;
    const t0 = state.time;
    const r0 = state.realTime;
    run(state, () => frame({ right: true }), 60);
    expect(state.time - t0).toBeLessThan((state.realTime - r0) * 0.8);
  });

  it('le mode Practice ne peut pas poser de jalon hors entraînement', () => {
    const level = build((b) => b.setLength(10));
    const state = createRun(level, { mode: 'campaign' });
    run(state, () => frame({ right: true }), 30);
    setPracticeCheckpoint(state);
    expect(state.practiceCheckpoint).toBeNull();
  });

  it('un plafond inversé (puits) fait basculer la gravité', () => {
    const level = build((b) => {
      b.well(3, 4, { ceilH: 160, thorns: [] });
      b.setLength(9);
    });
    const state = createRun(level, { mode: 'campaign' });
    // Téléporter Lumen au centre du bassin pour isoler la collision de zone.
    const zone = level.gravityZones[0];
    expect(zone).toBeTruthy();
    state.player.x = zone.x + zone.w / 2 - state.player.w / 2;
    state.player.y = GROUND_Y - 90;
    state.player.grounded = false;
    stepRun(state, EMPTY_INPUT, TICK);
    expect(state.player.grav).toBe(-1);
    // Sortir de la zone par le haut rétablit la gravité normale.
    state.player.x = START_X;
    state.player.y = GROUND_Y - 60;
    stepRun(state, EMPTY_INPUT, TICK);
    expect(state.player.grav).toBe(1);
  });

  it('les fragments requis bloquent le seuil puis le libèrent', () => {
    const level = build((b) => b.setLength(8));
    const blocked = createRun(level, { mode: 'challenge', modifiers: ['fragmentsRequired'] });
    blocked.player.x = level.finishX - 50;
    blocked.player.y = GROUND_Y - PLAYER_H;
    blocked.player.vx = 380;
    run(blocked, () => frame({ right: true }), 40, (s) => s.dead);
    expect(blocked.finished).toBe(false);
    expect(blocked.dead).toBe(true);
    expect(blocked.deathCause).toBe('Fragments manquants');

    const open = createRun(level, { mode: 'challenge', modifiers: ['fragmentsRequired'] });
    open.shards = [true, true, true];
    open.shardCount = 3;
    open.player.x = level.finishX - 50;
    open.player.y = GROUND_Y - PLAYER_H;
    open.player.vx = 380;
    run(open, () => frame({ right: true }), 50, (s) => s.finished);
    expect(open.finished).toBe(true);
  });

  it('les Souffles temporaires s’activent et s’éteignent selon le tempo', () => {
    // Cycle : 2 temps éveillé, 2 temps endormi, décalé de 1 temps.
    const temp = { period: 4, active: 2, offset: 1 };
    expect(isTempActive(temp, 0.5)).toBe(true);
    expect(isTempActive(temp, 0.9)).toBe(true);
    expect(isTempActive(temp, 1.0)).toBe(false);
    expect(isTempActive(temp, 1.2)).toBe(false);
    expect(isTempActive(temp, 2.5)).toBe(false);
    expect(isTempActive(temp, 3.5)).toBe(true);
    expect(tempAlpha(temp, 0.9)).toBeGreaterThan(0);
    expect(tempAlpha(temp, 1.0)).toBe(0);
    expect(tempAlpha(temp, 1.2)).toBe(0);
    expect(tempAlpha(temp, -10)).toBeGreaterThanOrEqual(0);
    // Version synchronisée sur la position (parcours générés) : active de xBeat 2.55 à 4.55.
    const synced = { period: 4, active: 2, offset: 0, xSyncBeat: 3 };
    expect(isTempActive(synced, 0, 3)).toBe(true);
    expect(isTempActive(synced, 0, 5.2)).toBe(false);
    expect(isTempActive(synced, 0, 6.6)).toBe(true);
    // Un niveau construit avec tempGap contient bien un Souffle doté d’un cycle.
    const level = build((b) => {
      b.tempGap(3, 2.3);
      b.setLength(8);
    });
    const tempSolid = level.solids.find((s) => s.kind === 'souffle');
    expect(tempSolid?.temp).toBeTruthy();
    expect(tempSolid!.temp!.period).toBeGreaterThan(0);
    expect(tempSolid!.temp!.active).toBeLessThanOrEqual(tempSolid!.temp!.period);
  });

  it('la limite de temps d’un défi tue avec la cause « Temps écoulé »', () => {
    const level = build((b) => b.setLength(25));
    const state = createRun(level, { mode: 'challenge', modifiers: [], timeLimit: 0.15 });
    run(state, () => frame({ right: true }), 60, (s) => s.dead);
    expect(state.dead).toBe(true);
    expect(state.deathCause).toBe('Temps écoulé');
    expect(isRunOver(state)).toBe(false);
  });

  it('en Endless, trois souffles épuisés terminent la course', () => {
    const level = build((b) => {
      b.thorn(3, { jump: false });
      b.setLength(8);
    });
    const state = createRun(level, { mode: 'endless', lives: 3 });
    expect(state.lives).toBe(3);
    // Première chute : on réapparaît au dernier sol sûr, avec un souffle en moins.
    run(state, () => frame({ right: true }), 500, (s) => s.dead);
    expect(state.lives).toBe(2);
    run(state, () => EMPTY_INPUT, 400, (s) => !s.dead);
    expect(state.player.invuln).toBeGreaterThan(0);
    // Deux autres chutes consomment les souffles restants.
    let guard = 0;
    while (state.lives > 0 && guard++ < 6) {
      state.player.invuln = 0;
      run(state, () => frame({ right: true }), 900, (s) => s.dead);
      if (state.lives > 0) run(state, () => EMPTY_INPUT, 600, (s) => !s.dead);
    }
    expect(state.lives).toBe(0);
    expect(isRunOver(state)).toBe(true);
  });
});

describe('score, étoiles et précision', () => {
  it('accorde 1 à 3 étoiles selon finish, fragments et absence de chute', () => {
    const level = build((b) => b.setLength(8));
    const s = createRun(level, { mode: 'campaign' });
    s.player.x = level.finishX - 50;
    s.player.y = GROUND_Y - PLAYER_H;
    s.player.vx = 380;
    run(s, () => frame({ right: true }), 40, (x) => x.finished);
    expect(s.finished).toBe(true);
    // Terminer sans chute ni fragment : 1 étoile de finish + 1 étoile de course propre.
    expect(s.shardCount).toBe(0);
    expect(starsFor(s)).toBe(2);

    const base = createRun(level, { mode: 'campaign' });
    base.finished = true;
    base.deaths = 2;
    base.shards = [true, false, false];
    base.shardCount = 1;
    expect(starsFor(base)).toBe(1);
    base.shards = [true, true, true];
    base.shardCount = 3;
    expect(starsFor(base)).toBe(2);
    base.deaths = 0;
    expect(starsFor(base)).toBe(3);
    base.finished = false;
    expect(starsFor(base)).toBe(0);

    const practice = createRun(level, { mode: 'practice' });
    practice.finished = true;
    practice.shardCount = 3;
    expect(starsFor(practice)).toBe(0);
  });

  it('calcule un score plus élevé pour une course propre et complète', () => {
    const level = build((b) => b.setLength(8));
    const clean = createRun(level, { mode: 'campaign' });
    clean.finished = true;
    clean.shards = [true, true, true];
    clean.shardCount = 3;
    clean.realTime = 5;
    clean.actions = 10;
    clean.onBeat = 9;
    const messy = createRun(level, { mode: 'campaign' });
    messy.finished = true;
    messy.deaths = 4;
    messy.realTime = 30;
    messy.actions = 10;
    messy.onBeat = 2;
    const a = computeResult(clean);
    const b = computeResult(messy);
    expect(a.score).toBeGreaterThan(b.score);
    expect(a.stars).toBe(3);
    expect(b.stars).toBe(1);
    expect(a.rank).toBe('S');
    expect(a.accuracy).toBe(90);
    expect(b.accuracy).toBe(20);
    expect(accuracyOf(createRun(level, { mode: 'campaign' }))).toBe(100);
  });

  it('la fenêtre rythmique est une demi-seconde autour du temps', () => {
    expect(BEAT_WINDOW).toBeGreaterThan(0.15);
    expect(BEAT_WINDOW).toBeLessThan(0.5);
  });
});

describe('options de course', () => {
  it('une course sans fin de vie ne se termine pas sur une chute', () => {
    const level = build((b) => {
      b.thorn(3, { jump: false });
      b.setLength(8);
    });
    const s: RunState = createRun(level, { mode: 'campaign', invincible: false } as RunOptions);
    run(s, () => frame({ right: true }), 900, (x) => x.dead);
    expect(s.dead).toBe(true);
    expect(isRunOver(s)).toBe(false);
  });
});
