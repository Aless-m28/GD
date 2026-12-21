import { describe, expect, it } from 'vitest';
import { applyStoryText } from '../src/game/storyText';
import { TRACKS, TRACK_IDS } from '../src/audio/tracks';
import { BOSSES, bossByLevelId, getBoss } from '../src/game/bosses';
import { LevelBuilder, LevelMeta } from '../src/game/builder';
import { simulateBot } from '../src/game/bot';
import { CAMPAIGN_LEVELS, MIRROR_LEVELS, getLevel } from '../src/game/levels';
import { mirrorLevel } from '../src/game/mirror';
import { CHRONO_SEAL_WORLDS, chronoWorlds, makeContext, syncUnlocks } from '../src/game/progression';
import {
  commitBoss,
  commitMirror,
  commitTimeAttack,
  defaultSave,
  emptyLevelRecord,
  isBossUnlocked,
  markStoryRead,
  normalizeSave,
} from '../src/game/save';
import { createRun, drainEvents, respawnRun, stepRun } from '../src/game/sim';
import { STORY, STORY_CHARACTERS, STORY_MAP, unreadStoryIds, unlockedStoryIds } from '../src/game/story';

function track_drums_ok(id: string): boolean {
  return TRACKS[id].drums === 'boss';
}
import {
  ECHO_TICKS,
  EMPTY_INPUT,
  GROUND_Y,
  InputFrame,
  Level,
  PLAYER_H,
  REWRITE_WINDOW,
  RunState,
  TICK,
} from '../src/game/types';

function meta(overrides: Partial<LevelMeta> = {}): LevelMeta {
  return {
    id: 'test_v11',
    index: 0,
    world: 5,
    name: 'Test v1.1',
    subtitle: 'Niveau de test v1.1',
    difficulty: 'Normal',
    bpm: 120,
    lengthBeats: 16,
    trackId: 'rideau',
    mechanics: ['jump', 'double', 'dash', 'rewrite', 'echo'],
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

// ─────────────────────────────────────────────────────────── Rature

applyStoryText();

describe('Rature (nouvelle mécanique : réécrire le dernier saut)', () => {
  it('ramène au point de décollage, restaure saut/double/élan et efface le mur d’encre devant', () => {
    const level = build((b) => {
      b.setLength(14);
      b.rewriteWall(8);
    });
    expect(level.inkWalls).toHaveLength(1);
    const state = createRun(level, { mode: 'campaign' });
    // Court vers la droite puis saute.
    run(state, () => frame({ right: true }), 30);
    stepRun(state, frame({ right: true, jumpPressed: true }), TICK);
    drainEvents(state);
    expect(state.lastJump).toBeTruthy();
    const takeoff = state.lastJump!;
    // Monte dans les airs et consomme double saut + élan.
    run(state, () => frame({ right: true }), 12);
    stepRun(state, frame({ right: true, jumpPressed: true }), TICK);
    stepRun(state, frame({ right: true, dashPressed: true }), TICK);
    run(state, () => frame({ right: true }), 6);
    drainEvents(state);
    const xBefore = state.player.x;
    expect(xBefore).toBeGreaterThan(takeoff.x);
    expect(state.player.doubleAvail || state.player.dashAvail).toBe(false);
    // Rature.
    stepRun(state, frame({ rewritePressed: true }), TICK);
    const events = drainEvents(state);
    expect(events).toContain('rewrite');
    expect(events).toContain('erase');
    expect(state.rewrites).toBe(1);
    expect(state.inkErased).toBe(1);
    expect(state.erasedWalls[0]).toBe(true);
    expect(state.player.x).toBe(takeoff.x);
    expect(state.player.y).toBe(takeoff.feetY - PLAYER_H);
    expect(state.player.doubleAvail).toBe(true);
    expect(state.player.dashAvail).toBe(true);
    expect(state.player.grounded).toBe(true);
    expect(state.lastJump).toBeNull();
    // Le mur effacé ne barre plus la route : on traverse la ligne.
    run(state, () => frame({ right: true }), 1600, (s) => s.player.x > level.inkWalls![0].x + 80 || s.dead);
    expect(state.dead).toBe(false);
    expect(state.player.x).toBeGreaterThan(level.inkWalls![0].x + 80);
  });

  it('refuse la Rature hors de la fenêtre de 2,4 s et n’efface rien sans mur devant', () => {
    // Hors fenêtre : la Rature est refusée, même avec un mur devant.
    const walled = build((b) => {
      b.setLength(14);
      b.rewriteWall(8);
    });
    const s1 = createRun(walled, { mode: 'campaign' });
    run(s1, () => frame({ right: true }), 20);
    stepRun(s1, frame({ right: true, jumpPressed: true }), TICK);
    run(s1, () => frame({ right: true }), 4);
    drainEvents(s1);
    expect(s1.lastJump).toBeTruthy();
    s1.lastJump!.time -= REWRITE_WINDOW + 0.1;
    stepRun(s1, frame({ right: true, rewritePressed: true }), TICK);
    drainEvents(s1);
    expect(s1.rewrites).toBe(0);
    expect(s1.inkErased).toBe(0);
    expect(s1.erasedWalls[0]).toBe(false);

    // Dans la fenêtre mais sans mur d'encre : la position revient, rien n'est effacé.
    const bare = build((b) => b.setLength(14));
    const s2 = createRun(bare, { mode: 'campaign' });
    run(s2, () => frame({ right: true }), 20);
    stepRun(s2, frame({ right: true, jumpPressed: true }), TICK);
    run(s2, () => frame({ right: true }), 4);
    drainEvents(s2);
    const before = s2.player.x;
    stepRun(s2, frame({ right: true, rewritePressed: true }), TICK);
    drainEvents(s2);
    expect(s2.rewrites).toBe(1);
    expect(s2.inkErased).toBe(0);
    expect(s2.player.x).toBeLessThan(before);
  });

  it('n’est disponible que dans les niveaux qui déclarent la mécanique', () => {
    const flat = build((b) => b.setLength(8), { mechanics: ['jump', 'double'] });
    const state = createRun(flat, { mode: 'campaign' });
    run(state, () => frame({ right: true }), 10);
    stepRun(state, frame({ right: true, jumpPressed: true }), TICK);
    run(state, () => frame({ right: true }), 5);
    drainEvents(state);
    const before = state.player.x;
    stepRun(state, frame({ right: true, rewritePressed: true }), TICK);
    expect(state.rewrites).toBe(0);
    expect(state.player.x).toBeGreaterThan(before);
  });
});

// ─────────────────────────────────────────────────────────── Écho

describe('Écho (nouvelle mécanique : l’écho de Lumen rejoue ses trajectoires)', () => {
  it('l’écho retarde de 1,05 s (126 ticks) et règle le diapason qui ouvre le rideau', () => {
    const level = build((b) => {
      b.setLength(14);
      b.echoGate(5);
    });
    expect(level.diapasons).toHaveLength(1);
    expect(level.echoGates).toHaveLength(1);
    const dia = level.diapasons![0];
    const state = createRun(level, { mode: 'campaign' });
    let passTick = -1;
    let openTick = -1;
    let echoEvent = false;
    for (let i = 0; i < 1200 && !state.finished; i++) {
      stepRun(state, frame({ right: true }), TICK);
      const ev = drainEvents(state);
      if (ev.includes('echo')) echoEvent = true;
      if (passTick < 0 && state.player.x > dia.x) passTick = i;
      if (openTick < 0 && state.openedGates[0]) openTick = i;
    }
    expect(passTick).toBeGreaterThanOrEqual(0);
    expect(openTick).toBeGreaterThan(passTick);
    // Le diapason ne peut être réglé que par l'écho, ~126 ticks après le passage du joueur.
    expect(openTick - passTick).toBeGreaterThanOrEqual(ECHO_TICKS - 24);
    expect(openTick - passTick).toBeLessThanOrEqual(ECHO_TICKS + 45);
    expect(echoEvent).toBe(true);
    expect(state.echoTriggers).toBeGreaterThanOrEqual(1);
    expect(state.finished).toBe(true);
    expect(state.deaths).toBe(0);
  });

  it('le rideau d’écho reste infranchissable tant que le diapason n’est pas réglé', () => {
    const level = build((b) => {
      b.setLength(14);
      b.echoGate(5);
    }, { mechanics: ['jump', 'double'] });
    const state = createRun(level, { mode: 'campaign' });
    run(state, () => frame({ right: true }), 400);
    // Sans le mécanisme d'écho, le rideau bloque la course avant la fin.
    expect(state.openedGates[0]).toBe(false);
    expect(state.finished).toBe(false);
    expect(state.player.x).toBeLessThan(level.echoGates![0].x);
  });
});

// ─────────────────────────────────────────────────────────── Boss

describe('Gardiens des Heures : quatre boss musicaux', () => {
  it('déclare 4 Gardiens, 3 phases chacun, 3 paliers et une piste dédiée synchronisée', () => {
    expect(BOSSES).toHaveLength(11);
    const campaignTracks = new Set(CAMPAIGN_LEVELS.map((l) => l.trackId));
    for (const boss of BOSSES) {
      const b = boss.level.boss!;
      expect(bossByLevelId(boss.level.id)?.id).toBe(boss.id);
      expect(b.phases).toHaveLength(3);
      expect(b.phases[0].startBeat).toBe(0);
      for (let i = 1; i < b.phases.length; i++) {
        expect(b.phases[i].startBeat).toBeGreaterThan(b.phases[i - 1].coreBeat);
        expect(b.phases[i].coreBeat).toBeGreaterThan(b.phases[i].startBeat);
      }
      // Attaques rythmiques télégraphiées une mesure (4 temps) à l'avance.
      const atks = boss.level.bossAttacks ?? [];
      expect(atks.length).toBeGreaterThan(8);
      for (const atk of atks) {
        expect(atk.hitBeat - atk.tellBeat).toBeCloseTo(4, 5);
        expect(atk.activeBeats).toBeGreaterThan(0);
        expect(atk.activeBeats).toBeLessThanOrEqual(1.2);
      }
      // Chaque phase contient des attaques.
      for (let p = 0; p < 3; p++) {
        const from = b.phases[p].startBeat;
        const to = p < 2 ? b.phases[p + 1].startBeat : boss.level.lengthBeats + 1;
        expect(atks.some((a) => a.hitBeat >= from && a.hitBeat < to), `${boss.id} phase ${p}`).toBe(true);
      }
      // Piste dédiée, synchronisée sur le tempo du Gardien.
      // v2.1 : la Baleine des Marées (boss 4) partage la piste « baleine » du niveau 33 (même tempo 156 BPM).
      if (boss.id === 'boss4') {
        expect(boss.level.trackId).toBe('baleine');
        expect(boss.level.bpm).toBe(TRACKS.baleine.bpm);
      } else if (boss.id === 'boss5') {
        expect(boss.level.trackId).toBe('inverse');
        expect(boss.level.bpm).toBe(TRACKS.inverse.bpm);
      } else {
        expect(campaignTracks.has(boss.level.trackId)).toBe(false);
        expect(track_drums_ok(boss.level.trackId)).toBe(true);
      }
      const track = TRACKS[boss.level.trackId];
      expect(track, boss.level.trackId).toBeTruthy();
      expect(track.bpm).toBe(boss.level.bpm);
      expect(track.drums).toBe('boss');
    }
    expect(new Set(BOSSES.slice(0, 3).map((b) => b.level.trackId)).size).toBe(3);
    expect(TRACK_IDS).toContain('boss_metronome');
    expect(TRACK_IDS).toContain('boss_cantatrice');
    expect(TRACK_IDS).toContain('boss_horloger');
  });

  it('le bot vainc les quatre Gardiens sans chute et brise les trois paliers', () => {
    for (const boss of BOSSES) {
      const r = simulateBot(boss.level, { mode: 'boss' });
      const ctx = `${boss.id}: finished=${r.finished} deaths=${r.deaths} hp=${r.state.bossHp} phase=${r.state.bossPhase} cause=${r.deathCause}`;
      expect(r.finished, ctx).toBe(true);
      expect(r.deaths, ctx).toBe(0);
      expect(r.state.bossHp, ctx).toBe(0);
      expect(r.state.bossDefeated, ctx).toBe(true);
      expect(r.state.bossPhase, ctx).toBeGreaterThanOrEqual(3);
    }
  });

  it('une chute relance au début de la phase en cours, pas du combat', () => {
    const boss = getBoss('boss2')!;
    const level = boss.level;
    const phases = level.boss!.phases;
    const state = createRun(level, { mode: 'boss' });
    state.bossHp = 2;
    state.bossPhase = 1;
    const phaseStartX = Math.round(level.startX + phases[1].startBeat * level.beatPx);
    state.bossPhaseStart = { x: phaseStartX, feetY: level.groundY };
    state.player.x = phaseStartX + 320;
    state.player.y = GROUND_Y + 600; // chute hors du décor
    state.player.grounded = false;
    state.player.invuln = 0;
    // Un tick pour déclencher la chute, puis attendre la fin du délai de réapparition.
    run(state, () => EMPTY_INPUT, 90, (s) => s.deaths > 0 && !s.dead);
    expect(state.deaths).toBe(1);
    expect(state.bossHp).toBe(2);
    expect(state.bossPhase).toBe(1);
    expect(state.dead).toBe(false);
    expect(state.player.x).toBe(phaseStartX);
    expect(state.player.grounded).toBe(true);
    // Directement via respawnRun : même résultat.
    state.dead = true;
    expect(respawnRun(state)).toBe(true);
    expect(state.player.x).toBe(phaseStartX);
    expect(state.bossHp).toBe(2);
  });

  it('verrouille les Gardiens dans l’ordre : niveau 24, puis Gardien précédent vaincu', () => {
    const save = defaultSave();
    expect(isBossUnlocked(save, 'boss1')).toBe(false);
    expect(isBossUnlocked(save, 'boss2')).toBe(false);
    expect(isBossUnlocked(save, 'boss3')).toBe(false);
    expect(isBossUnlocked(save, 'boss4')).toBe(false);
    save.levels.l24 = { ...emptyLevelRecord(), completed: true };
    expect(isBossUnlocked(save, 'boss1')).toBe(true);
    expect(isBossUnlocked(save, 'boss2')).toBe(false);
    save.bosses.boss1 = { defeated: true, bestTime: 50, completions: 1, deaths: 1, bestAccuracy: 90 };
    expect(isBossUnlocked(save, 'boss2')).toBe(true);
    expect(isBossUnlocked(save, 'boss3')).toBe(false);
    save.bosses.boss2 = { defeated: true, bestTime: 55, completions: 1, deaths: 2, bestAccuracy: 88 };
    expect(isBossUnlocked(save, 'boss3')).toBe(true);
    expect(isBossUnlocked(save, 'boss4')).toBe(false);
    save.bosses.boss3 = { defeated: true, bestTime: 58, completions: 1, deaths: 1, bestAccuracy: 90 };
    expect(isBossUnlocked(save, 'boss4')).toBe(true);
    expect(isBossUnlocked(save, 'inconnu')).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────── Miroir

describe('Mode Miroir : 29 niveaux inversés', () => {
  it('réfléchit la géométrie, garde la musique et les règles', () => {
    expect(MIRROR_LEVELS).toHaveLength(29);
    for (const level of MIRROR_LEVELS) {
      const m = mirrorLevel(level);
      expect(m.mirrored, level.id).toBe(true);
      expect(m.id, level.id).toBe(level.id);
      expect(m.trackId, level.id).toBe(level.trackId);
      expect(m.bpm, level.id).toBe(level.bpm);
      expect(m.startX, level.id).toBe(level.startX);
      expect(m.finishX, level.id).toBe(level.finishX);
      expect(m.index, level.id).toBe(level.index);
      expect(m.world, level.id).toBe(level.world);
      // Les pièges sont le miroir exact de ceux du niveau d'origine.
      const C = level.startX + level.finishX;
      const origHaz = level.hazards.map((h) => `${Math.round(C - (h.x + h.w))}:${h.w}`).sort();
      const mirHaz = m.hazards.map((h) => `${Math.round(h.x)}:${h.w}`).sort();
      expect(mirHaz, `${level.id} pièges`).toEqual(origHaz);
      // Les fragments aussi.
      const origSh = level.shards.map((s) => Math.round(C - s.x)).sort((a, b) => a - b);
      const mirSh = m.shards.map((s) => Math.round(s.x)).sort((a, b) => a - b);
      expect(mirSh, `${level.id} fragments`).toEqual(origSh);
      // Les murs d'encre et rideaux d'écho sont conservés (réfléchis).
      if (level.inkWalls) expect(m.inkWalls?.length, level.id).toBe(level.inkWalls.length);
      if (level.diapasons) expect(m.diapasons?.length, level.id).toBe(level.diapasons.length);
      if (level.echoGates) expect(m.echoGates?.length, level.id).toBe(level.echoGates.length);
      // Le niveau d'origine n'est jamais muté.
      expect(level.mirrored, level.id).toBeUndefined();
      // Les indices sont triés et restent dans les bornes.
      for (let i = 1; i < m.cues.length; i++) expect(m.cues[i].x, `${level.id} cues`).toBeGreaterThanOrEqual(m.cues[i - 1].x);
    }
  });

  it('le bot termine les 29 niveaux miroirs sans chute', () => {
    for (const base of MIRROR_LEVELS) {
      const m = mirrorLevel(base);
      const r = simulateBot(m, { mode: 'mirror' });
      const ctx = `${base.id} miroir: finished=${r.finished} deaths=${r.deaths} t=${r.time.toFixed(2)} par=${m.parTime} cause=${r.deathCause}`;
      expect(r.finished, ctx).toBe(true);
      expect(r.deaths, ctx).toBe(0);
      expect(r.state.level.mirrored, ctx).toBe(true);
    }
  });

  it('les niveaux du Théâtre gardent un sol plat après chaque rideau d’écho, même en miroir', () => {
    for (const base of MIRROR_LEVELS.filter((l) => l.world === 5)) {
      const m = mirrorLevel(base);
      for (const gate of m.echoGates ?? []) {
        const groundAfter = m.solids.some((s) => s.kind === 'ground' && s.x <= gate.x && s.x + s.w >= gate.x + 400);
        expect(groundAfter, `${base.id} miroir rideau ${gate.x}`).toBe(true);
      }
    }
  });
});

// ─────────────────────────────────────────────────────────── Chrono, Récit, sauvegarde

describe('Mode Chrono et Sceau des Cinq Mondes', () => {
  it('suit le meilleur temps et les médailles par monde, et ferme un monde quand tous ses niveaux sont en or', () => {
    const save = defaultSave();
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 5)) {
      save.timeAttack[l.id] = { bestTime: l.parTime * 0.95, medal: 'or' };
    }
    const worlds = chronoWorlds(save);
    expect(worlds).toHaveLength(15);
    for (let w = 0; w < 5; w++) {
      expect(worlds[w].closed, `monde ${w}`).toBe(true);
      expect(worlds[w].recorded).toBe(worlds[w].levels);
      expect(worlds[w].gold).toBe(worlds[w].levels);
      expect(worlds[w].totalTime).toBeGreaterThan(0);
    }
    expect(worlds[5].closed).toBe(false);
    expect(worlds[5].recorded).toBe(0);
    expect(worlds[5].totalTime).toBeNull();
    expect(worlds.filter((w) => w.closed).length).toBeGreaterThanOrEqual(CHRONO_SEAL_WORLDS);
    const sync = syncUnlocks(save);
    expect(sync.newAchievements).toContain('chrono_seal');
    expect(sync.newAchievements).toContain('chrono_world');
    expect(makeContext(save).chronoWorldsClosed).toBe(5);
    // Un seul niveau sans or (argent) et le monde n'est plus bouclé.
    const one = CAMPAIGN_LEVELS.find((l) => l.world === 0)!;
    save.timeAttack[one.id] = { bestTime: one.parTime * 1.2, medal: 'argent' };
    expect(chronoWorlds(save)[0].closed).toBe(false);
  });

  it('le bot réalise un temps chrono valide sur chaque niveau', () => {
    for (const level of [CAMPAIGN_LEVELS[0], CAMPAIGN_LEVELS[20], CAMPAIGN_LEVELS[26]]) {
      const r = simulateBot(level, { mode: 'timeattack' });
      expect(r.finished, level.id).toBe(true);
      expect(r.result.time, level.id).toBeLessThanOrEqual(level.parTime * 1.15 + 0.4);
    }
  });
});

describe('Récit : 10 fragments, 2 personnages secondaires, une fin', () => {
  it('compte 10 fragments français ordonnés, avec prologue, épilogue et deux personnages secondaires', () => {
    expect(STORY).toHaveLength(10);
    expect(STORY.map((f) => f.order)).toEqual(Array.from({ length: 10 }, (_, i) => i));
    expect(new Set(STORY.map((f) => f.id)).size).toBe(10);
    for (const f of STORY) {
      expect(f.title.length).toBeGreaterThan(2);
      expect(f.speaker.length).toBeGreaterThan(2);
      expect(f.paragraphs.length).toBeGreaterThanOrEqual(3);
      for (const p of f.paragraphs) expect(p.length).toBeGreaterThan(60);
      expect(f.hint.length).toBeGreaterThan(4);
    }
    expect(STORY[0].chapter).toBe('Prologue');
    expect(STORY[STORY.length - 1].chapter).toBe('Épilogue');
    expect(STORY_CHARACTERS).toHaveLength(2);
    expect(STORY_CHARACTERS.map((c) => c.name)).toEqual(['Plume', 'Le Régisseur des Heures']);
    for (const c of STORY_CHARACTERS) {
      expect(c.role.length).toBeGreaterThan(5);
      expect(c.description.length).toBeGreaterThan(40);
    }
    expect(STORY_MAP['epilogue']).toBe(STORY[9]);
  });

  it('débloque les fragments avec la progression et suit les fragments non lus', () => {
    const save = defaultSave();
    const ctx0 = makeContext(save);
    expect(unlockedStoryIds(ctx0)).toEqual(['seuil']);
    expect(unreadStoryIds(save, ctx0)).toEqual(['seuil']);
    expect(markStoryRead(save, 'seuil')).toBe(true);
    expect(markStoryRead(save, 'seuil')).toBe(false);
    expect(unreadStoryIds(save, makeContext(save))).toEqual([]);
    // Plume apparaît après le monde I.
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world === 0)) save.levels[l.id] = { ...emptyLevelRecord(), completed: true };
    const ctx1 = makeContext(save);
    expect(unlockedStoryIds(ctx1)).toContain('grue');
    expect(unreadStoryIds(save, ctx1)).toEqual(['grue']);
    // La fin exige les 27 niveaux et les trois Gardiens.
    for (const l of CAMPAIGN_LEVELS) save.levels[l.id] = { ...emptyLevelRecord(), completed: true };
    expect(unlockedStoryIds(makeContext(save))).not.toContain('epilogue');
    for (const b of BOSSES) save.bosses[b.id] = { defeated: true, bestTime: 60, completions: 1, deaths: 0, bestAccuracy: 95 };
    const ctxEnd = makeContext(save);
    expect(unlockedStoryIds(ctxEnd)).toHaveLength(10);
    save.storyRead = STORY.map((f) => f.id);
    expect(unreadStoryIds(save, ctxEnd)).toEqual([]);
    expect(markStoryRead(save, 'inconnu')).toBe(false);
  });
});

describe('Sauvegarde v1.1 : Miroir, Gardiens, Récit', () => {
  it('la sauvegarde par défaut contient les nouveaux champs additifs', () => {
    const s = defaultSave();
    expect(s.version).toBe(1);
    expect(s.mirror).toEqual({});
    expect(s.bosses).toEqual({});
    expect(s.storyRead).toEqual([]);
    expect(s.stats.rewrites).toBe(0);
    expect(s.stats.echos).toBe(0);
    expect(s.stats.erased).toBe(0);
    expect(s.stats.mirrorRuns).toBe(0);
    expect(s.stats.bossRuns).toBe(0);
    const ctx = makeContext(s);
    expect(ctx.mirrorCompleted).toBe(0);
    expect(ctx.bossesDefeated).toBe(0);
    expect(ctx.storyRead).toBe(0);
  });

  it('normalise les nouvelles données douteuses sans casser les anciennes', () => {
    const s = normalizeSave({
      mirror: { l01: { completed: true, bestPercent: 999, stars: 9, fragmentsMask: 7, bestTime: 40 }, l99: { completed: true } },
      bosses: { boss1: { defeated: true, bestTime: 55, completions: 2, deaths: -4, bestAccuracy: 120 }, hack: { defeated: true } },
      storyRead: ['seuil', 'seuil', 'inconnu', 'grue'],
      stats: { rewrites: 4.9, echos: 'x', erased: -2, mirrorRuns: 2.6, bossRuns: 1 },
    });
    expect(s.mirror.l01.completed).toBe(true);
    expect(s.mirror.l01.bestPercent).toBe(100);
    expect(s.mirror.l01.stars).toBe(3);
    expect(s.mirror.l99).toBeUndefined();
    expect(s.bosses.boss1.defeated).toBe(true);
    expect(s.bosses.boss1.bestTime).toBe(55);
    expect(s.bosses.boss1.deaths).toBe(0);
    expect(s.bosses.boss1.bestAccuracy).toBe(100);
    expect(s.bosses.hack).toBeUndefined();
    expect(s.storyRead).toEqual(['seuil', 'grue']);
    expect(s.stats.rewrites).toBe(4);
    expect(s.stats.echos).toBe(0);
    expect(s.stats.erased).toBe(0);
    expect(s.stats.mirrorRuns).toBe(2);
    expect(s.stats.bossRuns).toBe(1);
  });

  it('commitMirror tient des records séparés de la campagne et débloque les succès du Miroir', () => {
    const save = defaultSave();
    const base = getLevel('l01')!;
    const r = simulateBot(mirrorLevel(base), { mode: 'mirror' });
    const before = JSON.stringify(save.levels);
    const out = commitMirror(save, r.state.level, r.state, r.result);
    expect(out.firstClear).toBe(true);
    expect(save.levels.l01).toBeUndefined(); // pas de contamination de la campagne
    expect(JSON.stringify(save.levels)).toBe(before);
    expect(save.mirror.l01.completed).toBe(true);
    expect(save.mirror.l01.bestTime).toBeCloseTo(r.time, 1);
    expect(save.stats.mirrorRuns).toBe(1);
    expect(out.sync.newAchievements).toContain('mirror_first');
    expect(makeContext(save).mirrorCompleted).toBe(1);
    // Rejouer plus lentement ne remplace pas le record.
    const slow = { ...r.result, time: r.time + 5, score: 1 };
    const again = commitMirror(save, r.state.level, r.state, slow);
    expect(again.firstClear).toBe(false);
    expect(save.mirror.l01.completions).toBe(2);
    expect(save.mirror.l01.bestTime).toBeCloseTo(r.time, 1);
  });

  it('commitBoss enregistre la victoire, le meilleur temps et le succès du premier Gardien', () => {
    const save = defaultSave();
    const boss = getBoss('boss1')!;
    const r = simulateBot(boss.level, { mode: 'boss' });
    const out = commitBoss(save, boss.id, r.state, r.result);
    expect(out.defeated).toBe(true);
    expect(out.firstDefeat).toBe(true);
    expect(save.bosses.boss1.defeated).toBe(true);
    expect(save.bosses.boss1.bestTime).toBeCloseTo(r.time, 1);
    expect(save.stats.bossRuns).toBe(1);
    expect(out.sync.newAchievements).toContain('boss_first');
    expect(makeContext(save).bossesDefeated).toBe(1);
    // Une défaite compte une tentative mais ne change pas la victoire.
    const failRes = { ...r.result, finished: false };
    const lost = commitBoss(save, boss.id, r.state, failRes);
    expect(lost.defeated).toBe(false);
    expect(save.bosses.boss1.defeated).toBe(true);
    expect(save.stats.bossRuns).toBe(2);
  });

  it('le Mode Chrono enregistre toujours ses records via commitTimeAttack', () => {
    const save = defaultSave();
    const level = getLevel('l22')!;
    const r = simulateBot(level, { mode: 'timeattack' });
    const out = commitTimeAttack(save, level, r.state, r.result);
    expect(out.medal).toBe('or');
    expect(save.timeAttack.l22.bestTime).toBeCloseTo(r.time, 1);
    expect(chronoWorlds(save)[5].recorded).toBe(1);
  });
});
