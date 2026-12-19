import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/audio/tracks';
import { simulateBot } from '../src/game/bot';
import { CAMPAIGN_LEVELS } from '../src/game/levels';
import { DIFF_MULT, DIFFICULTIES, GROUND_Y, START_X } from '../src/game/types';
import { dailySeed } from '../src/game/modes';

describe('campagne : 21 niveaux créés à la main', () => {
  it('respecte la structure annoncée (21 niveaux, 5 mondes, identifiants uniques)', () => {
    expect(CAMPAIGN_LEVELS).toHaveLength(21);
    expect(new Set(CAMPAIGN_LEVELS.map((l) => l.id)).size).toBe(21);
    expect(CAMPAIGN_LEVELS.map((l) => l.index)).toEqual(Array.from({ length: 21 }, (_, i) => i));
    const perWorld = [0, 0, 0, 0, 0];
    for (const l of CAMPAIGN_LEVELS) perWorld[l.world]++;
    expect(perWorld).toEqual([4, 4, 4, 4, 5]);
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
    let prev = 0;
    for (const l of CAMPAIGN_LEVELS) {
      const rank = DIFFICULTIES.indexOf(l.difficulty);
      expect(rank).toBeGreaterThanOrEqual(prev);
      prev = rank;
    }
    const present = new Set(CAMPAIGN_LEVELS.map((l) => l.difficulty));
    for (const d of DIFFICULTIES) expect(present.has(d)).toBe(true);
    // Le premier monde est le plus doux, le dernier le plus exigeant.
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.world === 0)) expect(['Easy', 'Normal']).toContain(l.difficulty);
    for (const l of CAMPAIGN_LEVELS.filter((x) => x.index >= 17)) expect(['Expert', 'Master']).toContain(l.difficulty);
    // Les multiplicateurs de score suivent l'ordre des difficultés.
    expect(DIFF_MULT.Easy).toBeLessThan(DIFF_MULT.Normal);
    expect(DIFF_MULT.Normal).toBeLessThan(DIFF_MULT.Hard);
    expect(DIFF_MULT.Hard).toBeLessThan(DIFF_MULT.Expert);
    expect(DIFF_MULT.Expert).toBeLessThan(DIFF_MULT.Master);
  });

  it('associe à chaque niveau une piste originale au bon tempo', () => {
    const ids = CAMPAIGN_LEVELS.map((l) => l.trackId);
    expect(new Set(ids).size).toBe(21);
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
