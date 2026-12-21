import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/audio/tracks';
import { simulateBot } from '../src/game/bot';
import { CAMPAIGN_LEVELS } from '../src/game/levels';
import { DIFF_MULT, DIFFICULTIES, GROUND_Y, START_X } from '../src/game/types';
import { dailySeed } from '../src/game/modes';

describe('campagne : 33 niveaux créés à la main', () => {
  it('respecte la structure annoncée (33 niveaux, 8 mondes, identifiants uniques)', () => {
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    expect(new Set(CAMPAIGN_LEVELS.map((l) => l.id)).size).toBe(61);
    expect(CAMPAIGN_LEVELS.map((l) => l.index)).toEqual(Array.from({ length: 61 }, (_, i) => i));
    const perWorld = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const l of CAMPAIGN_LEVELS) perWorld[l.world]++;
    expect(perWorld).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4]);
    // Le Théâtre des Heures (monde VI) introduit la Rature et l'Écho.
    const theatre = CAMPAIGN_LEVELS.filter((l) => l.world === 5);
    expect(theatre).toHaveLength(6);
    const theatreMechs = new Set(theatre.flatMap((l) => l.mechanics));
    expect(theatreMechs.has('rewrite')).toBe(true);
    expect(theatreMechs.has('echo')).toBe(true);
    // Les mécaniques nouvelles n'apparaissent nulle part avant le monde VI.
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 5)) {
      expect(l.mechanics).not.toContain('rewrite');
      expect(l.mechanics).not.toContain('echo');
    }
    // v2.0 : les couloirs 3D n'existent que dans les deux niveaux du monde VII.
    const jardins = CAMPAIGN_LEVELS.filter((l) => l.world === 6);
    expect(jardins.map((l) => l.id)).toEqual(['l28', 'l29']);
    expect(jardins.every((l) => l.lanes === 3 && l.mechanics.includes('lanes'))).toBe(true);
    // v2.1 : le monde VIII (La Mer Sans Fond) reste en couloir unique, avec Marée et Rebond.
    const mer = CAMPAIGN_LEVELS.filter((l) => l.world === 7);
    expect(mer.map((l) => l.id)).toEqual(['l30', 'l31', 'l32', 'l33']);
    const inv = CAMPAIGN_LEVELS.filter((l) => l.world === 8);
    expect(inv.map((l) => l.id)).toEqual(['l34', 'l35', 'l36', 'l37']);
    expect(mer.map((l) => l.difficulty)).toEqual(['Hard', 'Hard', 'Master', 'Master']);
    expect(mer.every((l) => l.lanes === undefined && !l.mechanics.includes('lanes'))).toBe(true);
    expect(mer.every((l) => l.noMirror === true)).toBe(true);
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 7)) {
      expect(l.mechanics, `${l.id} : Marée/Rebond réservés au monde VIII`).not.toContain('tide');
      expect(l.mechanics, `${l.id} : Marée/Rebond réservés au monde VIII`).not.toContain('bounce');
      expect(l.tides, l.id).toBeUndefined();
      expect(l.bounceWalls, l.id).toBeUndefined();
    }
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world < 6)) {
      expect(l.lanes, `${l.id} doit rester en couloir unique`).toBeUndefined();
      expect(l.mechanics).not.toContain('lanes');
      expect(l.hazards.every((h) => h.lanes === undefined), `${l.id} piège de couloir interdit`).toBe(true);
    }
    for (const l of CAMPAIGN_LEVELS) {
      expect(l.finishX).toBeGreaterThan(l.startX + l.beatPx * 40);
      expect(l.shards).toHaveLength(3);
      expect(new Set(l.shards.map((s) => s.index)).size).toBe(3);
      expect(l.hints.length).toBeGreaterThanOrEqual(1);
      expect(l.name.length).toBeGreaterThan(2);
      expect(l.subtitle.length).toBeGreaterThan(5);
      expect(l.cues.length).toBeGreaterThan(10);
      expect(l.finishX).toBeGreaterThan(START_X);
    }
  });

  it('a des difficultés cohérentes et croissantes', () => {
    // Dans chaque monde, la difficulté ne redescend jamais.
    for (let w = 0; w < 8; w++) {
      const ranks = CAMPAIGN_LEVELS.filter((l) => l.world === w).map((l) => DIFFICULTIES.indexOf(l.difficulty));
      expect(ranks.length, `monde ${w}`).toBeGreaterThan(0);
      for (let i = 1; i < ranks.length; i++) expect(ranks[i], `monde ${w}`).toBeGreaterThanOrEqual(ranks[i - 1]);
    }
    const present = new Set(CAMPAIGN_LEVELS.map((l) => l.difficulty));
    for (const d of DIFFICULTIES) expect(present.has(d)).toBe(true);
    // Le premier monde est le plus doux ; les deux derniers seuils du Théâtre sont Master.
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world === 0)) expect(['Easy', 'Normal']).toContain(l.difficulty);
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.index >= 17 && x.world < 5)) expect(['Expert', 'Master']).toContain(l.difficulty);
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.index >= 25 && x.world < 6)) expect(l.difficulty).toBe('Master');
    // Le monde VII : un niveau Hard puis un niveau Master.
    expect(CAMPAIGN_LEVELS.filter((l) => l.world === 6).map((l) => l.difficulty)).toEqual(['Hard', 'Master']);
    const theatre = CAMPAIGN_LEVELS.filter((l) => l.world === 5);
    expect(theatre.filter((l) => l.difficulty === 'Master')).toHaveLength(2);
    expect(theatre.slice(4).every((l) => l.difficulty === 'Master')).toBe(true);
    // Les multiplicateurs de score suivent l'ordre des difficultés.
    expect(DIFF_MULT.Easy).toBeLessThan(DIFF_MULT.Normal);
    expect(DIFF_MULT.Normal).toBeLessThan(DIFF_MULT.Hard);
    expect(DIFF_MULT.Hard).toBeLessThan(DIFF_MULT.Expert);
    expect(DIFF_MULT.Expert).toBeLessThan(DIFF_MULT.Master);
  });

  it('associe à chaque niveau une piste originale au bon tempo', () => {
    const ids = CAMPAIGN_LEVELS.map((l) => l.trackId);
    expect(new Set(ids).size).toBe(61);
    for (const l of CAMPAIGN_LEVELS) {
      const track = TRACKS[l.trackId];
      expect(track, `piste manquante pour ${l.id}`).toBeTruthy();
      expect(track.bpm).toBe(l.bpm);
      expect(track.title.length).toBeGreaterThan(1);
    }
  });

  it('laisse une zone de départ sûre (aucun piège dans les 2 premiers temps)', () => {
    for (const l of CAMPAIGN_LEVELS) {
      const safeX = l.startX + l.beatPx * 2;
      for (const h of l.hazards) expect(h.x, `${l.id} piège au départ`).toBeGreaterThan(safeX);
      for (const s of l.solids) {
        if (s.kind === 'ground') continue;
        // Les plateaux au-dessus du sol ne doivent pas écraser le point de départ.
        if (s.x < l.startX + 60 && s.kind === 'slab') expect(s.y).toBeGreaterThanOrEqual(GROUND_Y - 1);
      }
    }
  });

  it('le bot termine chaque niveau avec les 3 fragments, sans chute, sous le temps de référence', () => {
    for (const level of CAMPAIGN_LEVELS) {
      const r = simulateBot(level);
      const ctx = `${level.id} ${level.name}: finished=${r.finished} deaths=${r.deaths} shards=${r.result.shardCount} time=${r.time.toFixed(2)} par=${level.parTime} cause=${r.deathCause}`;
      expect(r.finished, ctx).toBe(true);
      expect(r.deaths, ctx).toBe(0);
      expect(r.result.shards, ctx).toEqual([true, true, true]);
      expect(r.result.shardCount, ctx).toBe(3);
      expect(r.result.stars, ctx).toBe(3);
      expect(r.time, ctx).toBeLessThanOrEqual(level.parTime);
      expect(r.cueIndex, ctx).toBe(r.cueCount);
      expect(r.result.score, ctx).toBeGreaterThan(2400);
      expect(r.result.accuracy, ctx).toBeGreaterThanOrEqual(0);
      expect(r.result.accuracy, ctx).toBeLessThanOrEqual(100);
    }
  });

  it('les niveaux ne sont pas les mêmes parcours déguisés', () => {
    const signatures = new Set(CAMPAIGN_LEVELS.map((l) => `${l.solids.length}:${l.hazards.length}:${l.shards.map((s) => s.x).join(',')}`));
    expect(signatures.size).toBeGreaterThanOrEqual(18);
  });

  it('le générateur du défi du jour reste déterministe', () => {
    expect(dailySeed('2026-12-19')).toBe(dailySeed('2026-12-19'));
    expect(dailySeed('2026-12-19')).not.toBe(dailySeed('2026-12-20'));
  });
});
