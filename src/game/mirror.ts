// Mode Miroir: reflect a hand-authored level around its centre. Geometry, cues,
// checkpoints and hazards are mirrored; the same music and the same rules apply.

import { ECHO_DELAY, GROUND_Y, Level, RUN_SPEED } from './types';

interface Feature {
  near: number;
  far: number;
  /** 'end' = the mirrored cue sits before the mirrored far edge (hazards, gaps); 'start' = before the mirrored near edge (stepped slabs). */
  rule: 'end' | 'start';
}

export function mirrorLevel(level: Level): Level {
  const C = level.startX + level.finishX;
  const mx = (x: number) => C - x;
  const bpx = level.beatPx;

  // Supports (ground + every slab, whatever its phase) give the real voids.
  const supports: [number, number][] = level.solids.map((s) => [s.x, s.x + s.w]);
  supports.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const iv of supports) {
    const last = merged[merged.length - 1];
    if (last && iv[0] <= last[1] + 0.5) last[1] = Math.max(last[1], iv[1]);
    else merged.push([iv[0], iv[1]]);
  }
  const voids: [number, number][] = [];
  for (let i = 0; i < merged.length - 1; i++) {
    const a = merged[i][1];
    const b = merged[i + 1][0];
    if (b - a > 1) voids.push([a, b]);
  }

  // Anchor features used to mirror autopilot cues without breaking their lead.
  const feats: Feature[] = [];
  for (const h of level.hazards) feats.push({ near: h.x, far: h.x + h.w, rule: 'end' });
  for (const w of level.inkWalls ?? []) feats.push({ near: w.x, far: w.x + w.w, rule: 'end' });
  for (const v of voids) feats.push({ near: v[0], far: v[1], rule: 'end' });
  for (const s of level.solids) {
    if (s.kind === 'slab' && s.y < GROUND_Y - 1) feats.push({ near: s.x, far: s.x + s.w, rule: 'start' });
    if (s.kind === 'souffle' && s.temp) feats.push({ near: s.x, far: s.x + s.w, rule: 'end' });
  }
  feats.sort((a, b) => a.near - b.near);

  const solids = level.solids.map((s) => {
    const copy = { ...s, x: mx(s.x + s.w) };
    if (copy.temp && copy.temp.xSyncBeat === undefined) {
      // Breathing bridges wake just before the mirrored runner's nominal arrival.
      const arriveBeat = ((copy.x - 24 - level.startX) / RUN_SPEED) * (level.bpm / 60);
      const period = copy.temp.period;
      const active = copy.temp.active;
      copy.temp = {
        ...copy.temp,
        offset: ((-(arriveBeat + 0.25 - Math.min(0.25, 0.15 * active))) % period + period) % period,
      };
    }
    return copy;
  });
  solids.sort((a, b) => a.x - b.x || a.y - b.y);

  const hazards = level.hazards
    .map((h) => ({ ...h, x: mx(h.x + h.w), ...(h.lanes ? { lanes: h.lanes.map((l) => 2 - l).sort() } : {}) }))
    .sort((a, b) => a.x - b.x);

  const cues = level.cues.map((c) => {
    if (c.type === 'double' || c.type === 'dash') {
      for (const v of voids) {
        if (c.x >= v[0] - 4 && c.x <= v[1] + 4) return { ...c, x: mx(v[1]) + (c.x - v[0]) };
      }
      return { ...c, x: mx(c.x) };
    }
    let best: Feature | null = null;
    for (const f of feats) {
      if (f.near > c.x + 2 && (!best || f.near < best.near)) best = f;
    }
    if (best && best.near - c.x <= 4.5 * bpx) {
      const lead = best.near - c.x;
      return { ...c, x: best.rule === 'end' ? mx(best.far) - lead : mx(best.near) - lead };
    }
    return { ...c, x: mx(c.x) };
  });

  // Bloom-bed thorns had no jump cue (the flower carried the runner over them).
  // In the mirror they come before the flower, so the autopilot gets one jump
  // cue per bed: a single jump clears the thorns and lands before the flower,
  // which then bounces the runner as usual.
  const loose = hazards.filter((h) => {
    if (h.phase !== undefined || h.h > 48 || h.lanes) return false;
    return !cues.some((c) => c.type === 'jump' && c.x >= h.x - 140 && c.x <= h.x + 14);
  });
  const beds: typeof loose[] = [];
  for (const h of loose) {
    const group = beds.find((g) => h.x - (g[g.length - 1].x + g[g.length - 1].w) < 130);
    if (group) group.push(h);
    else beds.push([h]);
  }
  for (const g of beds) {
    const first = g[0];
    cues.push({ x: first.x - 120, type: 'jump' });
  }
  cues.sort((a, b) => a.x - b.x);
  // Lane changes keep the same lead but target the mirrored lane.
  for (const c of cues) {
    if (c.type === 'lane') c.value = 2 - (c.value ?? 1);
  }

  // Curtains of echo are reflected like every obstacle. Their diapason is
  // re-tuned so it sits on the flat ground just before the reflected curtain
  // (the flat ground that followed the original curtain), keeping the same
  // "the echo rings the fork, then the curtain opens" timing.
  const echoGates = level.echoGates ? level.echoGates.map((e) => ({ ...e, x: mx(e.x + e.w) })) : undefined;
  const diapasons = level.diapasons
    ? level.diapasons.map((d, i) => {
        if (!echoGates) return { ...d, x: mx(d.x) };
        const gate = echoGates[i];
        const candidate = gate.x - (ECHO_DELAY * RUN_SPEED + 96);
        let clean = true;
        const from = candidate - 40;
        for (const h of hazards) if (h.x < gate.x && h.x + h.w > from) clean = false;
        for (const w of level.inkWalls ?? []) {
          const wx = mx(w.x + w.w);
          if (wx < gate.x && wx + w.w > from) clean = false;
        }
        for (const g of echoGates) if (g !== gate && g.x < gate.x && g.x + g.w > from) clean = false;
        for (const v of voids) {
          const vx0 = mx(v[1]);
          const vx1 = mx(v[0]);
          if (vx0 < gate.x && vx1 > from) clean = false;
        }
        return { ...d, x: Math.round(clean ? candidate : gate.x - 70) };
      })
    : undefined;

  return {
    ...level,
    solids,
    hazards,
    gravityZones: level.gravityZones.map((z) => ({ ...z, x: mx(z.x + z.w) })),
    updrafts: level.updrafts.map((u) => ({ ...u, x: mx(u.x + u.w) })),
    blooms: level.blooms.map((b) => ({ ...b, x: mx(b.x) })),
    shards: level.shards.map((s) => ({ ...s, x: mx(s.x) })).sort((a, b) => a.index - b.index),
    checkpoint: level.checkpoint ? { ...level.checkpoint, x: mx(level.checkpoint.x) } : null,
    cues,
    inkWalls: level.inkWalls ? level.inkWalls.map((w) => ({ ...w, x: mx(w.x + w.w) })) : undefined,
    diapasons,
    echoGates,
    boss: undefined,
    bossAttacks: undefined,
    mirrored: true,
  };
}
