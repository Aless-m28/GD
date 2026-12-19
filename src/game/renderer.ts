// Canvas 2D renderer for VELUM. Everything is drawn procedurally: skies,
// impossible architecture, Lumen, trail, particles, hazards and weather.
// The same code draws the animated menu backdrop and the in-game scene.

import { SelectedCosmetics } from './save';
import { tempAlpha } from './sim';
import { GROUND_Y, Level, Phase, RunState, VIEW_H, VIEW_W } from './types';
import { themeForWorld, WorldTheme } from './worlds';

export interface RenderLook {
  skinId: string;
  core: string;
  glow: string;
  accent: string;
  trailId: string;
  trailA: string;
  trailB: string;
  particlesId: string;
  paletteId: string;
  paletteAccent: string;
  paletteAccent2: string;
  paletteGlow: string;
  victoryId: string;
}

const SKIN_COLORS: Record<string, [string, string, string]> = {
  lumen: ['#fff0d2', '#ffaf68', '#ff7e8f'],
  aurore: ['#ffe4c4', '#ff9c6b', '#ffd27a'],
  sylve: ['#e9fff4', '#39d6b0', '#b8ffde'],
  encre: ['#2b1b56', '#b99cff', '#ffc978'],
  prisme: ['#dff5ff', '#52c8ff', '#ff8fd0'],
  zenith: ['#1d1524', '#ffb03a', '#ff6a4d'],
  chroniqueur: ['#2f2a5c', '#ffcf7a', '#f7f1ff'],
  veilleur: ['#15113a', '#a6ecff', '#ff9ad5'],
  regisseur: ['#2b1830', '#ff8fa3', '#ffe6b8'],
  gardien: ['#1a1430', '#ffd36a', '#7ad7ff'],
  echo: ['#eaf6ff', '#9ad7ff', '#ffffff'],
  ondine: ['#f0ffff', '#4fe0ff', '#ffe08a'],
  spectre: ['#e8f6ff', '#8fb8ff', '#ffffff'],
  engrenage: ['#fff1d6', '#d98b4a', '#b46ad6'],
  duo: ['#fff3dc', '#ffcf7a', '#7ad7ff'],
};
const TRAIL_COLORS: Record<string, [string, string]> = {
  comete: ['#ffd9a0', '#ff8a6b'],
  soie: ['#fff2c4', '#e6b25c'],
  or: ['#ffe27a', '#ffae36'],
  givre: ['#e6f9ff', '#6fdcff'],
  constellation: ['#ffffff', '#b99cff'],
  plume: ['#fff4dc', '#ffb0b8'],
  ruban: ['#ffd36a', '#ff8fa3'],
  eau: ['#bff4ff', '#2aa8e0'],
  temps: ['#d6b8ff', '#ffb46a'],
  musee: ['#f4f0ff', '#c9b8ff'],
};
const PALETTE_COLORS: Record<string, [string, string, string]> = {
  aube: ['#ffbe78', '#ff7e8f', '#ffe8bd'],
  maree: ['#7df0c8', '#ffd67a', '#c8fff0'],
  glyphe: ['#b99cff', '#ffc978', '#ffe6b8'],
  verre: ['#7ee8ff', '#ff90c8', '#d9f8ff'],
  eclipse: ['#ffc65c', '#ff6a4d', '#ffe2a1'],
  theatre: ['#ffc76a', '#ff5e86', '#ffe8b8'],
  miroir: ['#9ad7ff', '#b99cff', '#e8f4ff'],
  abysses: ['#4fe0ff', '#ffe08a', '#d8ffff'],
  temps: ['#d98b4a', '#b46ad6', '#ffe7c4'],
};

export function lookFromSelected(sel: SelectedCosmetics): RenderLook {
  const skin = SKIN_COLORS[sel.skin] ?? SKIN_COLORS.lumen;
  const trail = TRAIL_COLORS[sel.trail] ?? TRAIL_COLORS.comete;
  const pal = PALETTE_COLORS[sel.palette] ?? PALETTE_COLORS.aube;
  return {
    skinId: sel.skin,
    core: skin[0],
    glow: skin[1],
    accent: skin[2],
    trailId: sel.trail,
    trailA: trail[0],
    trailB: trail[1],
    particlesId: sel.particles,
    paletteId: sel.palette,
    paletteAccent: pal[0],
    paletteAccent2: pal[1],
    paletteGlow: pal[2],
    victoryId: sel.victory,
  };
}

interface Particle {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  shape: 'dot' | 'spark' | 'diamond' | 'petal' | 'line' | 'ring' | 'star';
  gravity: number;
  drag: number;
  rot: number;
  vr: number;
}

interface TrailPoint {
  x: number;
  y: number;
  life: number;
  max: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  p: number;
  s: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
function mod(v: number, m: number): number {
  return ((v % m) + m) % m;
}
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/** A small luminous spirit: core, wings, face and sparkle. */
export function drawLumenSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  look: RenderLook,
  opts: { time: number; squash?: number; tilt?: number; grav?: 1 | -1; phase?: Phase; dash?: number; alpha?: number; chrono?: boolean; grounded?: boolean; flap?: number } = { time: 0 },
): void {
  const { time, squash = 0, tilt = 0, grav = 1, phase = 0, dash = 0, alpha = 1, chrono = false, grounded = false, flap = 0 } = opts;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha *= alpha;

  // Halo.
  const haloR = 48 * scale;
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, haloR);
  halo.addColorStop(0, rgba(look.paletteGlow, 0.5));
  halo.addColorStop(0.4, rgba(look.glow, 0.26));
  halo.addColorStop(1, rgba(look.glow, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(scale, scale);
  ctx.rotate(tilt);
  ctx.scale(1, grav);

  // Wings / ribbons.
  const flapAngle = grounded ? 0.12 + Math.sin(time * 5) * 0.05 : 0.35 + flap * 0.35 + Math.sin(time * 16) * 0.12;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(-flapAngle);
    const wingGrad = ctx.createLinearGradient(6, -8, 38, -26);
    wingGrad.addColorStop(0, rgba(look.paletteAccent, 0.88));
    wingGrad.addColorStop(0.55, rgba(look.paletteAccent2, 0.58));
    wingGrad.addColorStop(1, rgba(look.paletteAccent2, 0));
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(4, -6);
    ctx.bezierCurveTo(16, -30, 36, -34, 42, -20 + Math.sin(time * 9 + side) * 3);
    ctx.bezierCurveTo(32, -18, 26, -8, 22, 2);
    ctx.bezierCurveTo(16, -4, 10, -6, 4, -6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(look.paletteGlow, 0.5);
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  // Body: teardrop seed, squashed by motion.
  const sy = 1 + squash * 0.28 - clamp(dash, 0, 1) * 0.1;
  const sx = 1 - squash * 0.2 + clamp(dash, 0, 1) * 0.22;
  ctx.save();
  ctx.scale(sx, sy);
  const bodyGrad = ctx.createRadialGradient(-5, -8, 2, 0, 0, 26);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.28, look.core);
  bodyGrad.addColorStop(0.78, look.glow);
  bodyGrad.addColorStop(1, look.accent);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.bezierCurveTo(15, -22, 22, -6, 19, 9);
  ctx.bezierCurveTo(16, 22, 6, 26, 0, 27);
  ctx.bezierCurveTo(-6, 26, -16, 22, -19, 9);
  ctx.bezierCurveTo(-22, -6, -15, -22, 0, -23);
  ctx.closePath();
  ctx.fill();
  // Rim light.
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (look.skinId === 'encre' || look.skinId === 'zenith' || look.skinId === 'veilleur') {
    // Luminous patterns across dark skins.
    ctx.strokeStyle = rgba(look.accent, 0.85);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 2, 11, 0.2, 1.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 2, 11, Math.PI + 0.2, Math.PI + 1.3);
    ctx.stroke();
    ctx.fillStyle = look.core;
    ctx.beginPath();
    ctx.arc(0, -10, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-7, -10, 5.5, 8, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Face: two calm eyes and a tiny smile.
  ctx.fillStyle = look.skinId === 'encre' || look.skinId === 'zenith' || look.skinId === 'veilleur' ? '#fff6df' : '#2b2140';
  ctx.beginPath();
  ctx.ellipse(-6.5, 2, 1.9, 3.1, 0.1, 0, Math.PI * 2);
  ctx.ellipse(6.5, 2, 1.9, 3.1, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = look.skinId === 'encre' || look.skinId === 'zenith' || look.skinId === 'veilleur' ? 'rgba(255,246,223,0.8)' : 'rgba(43,33,64,0.72)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 6.5, 3.2, 0.25, Math.PI - 0.25);
  ctx.stroke();

  // Phase mark: a small crescent when Lumen walks in the second reality.
  if (phase === 1) {
    ctx.strokeStyle = rgba(look.paletteAccent, 0.9);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -4, 25, -1.15, -0.2);
    ctx.stroke();
  }
  ctx.restore();

  // Core sparkle.
  const star = ctx.createRadialGradient(0, 0, 0, 0, 0, 10);
  star.addColorStop(0, 'rgba(255,255,255,0.85)');
  star.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = star;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();

  if (chrono) {
    ctx.strokeStyle = rgba(look.paletteGlow, 0.75);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 34, time * 1.6, time * 1.6 + Math.PI * 1.6);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cssW = 1;
  private cssH = 1;
  private dpr = 1;
  private scale = 1;
  private ox = 0;
  private oy = 0;

  private stars: Star[] = [];
  private particles: Particle[] = [];
  private trail: TrailPoint[] = [];
  private trailTimer = 0;
  private emitTimer = 0;
  private cameraX = 0;
  private cameraY = 0;
  private camReady = false;
  private shake = 0;
  private flash = 0;
  private flashColor = '#ffffff';
  private time = 0;
  private lastState: RunState | null = null;
  private lastLook: RenderLook | null = null;
  private reducedFx = false;
  private ambientDust: { x: number; y: number; s: number; p: number; r: number }[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D non disponible');
    this.ctx = ctx;
    let seed = 1234567;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 110; i++) this.stars.push({ x: rand() * VIEW_W, y: rand() * 420, r: 0.5 + rand() * 1.7, p: rand() * 6.28, s: 0.5 + rand() * 1.6 });
    for (let i = 0; i < 46; i++) this.ambientDust.push({ x: rand() * VIEW_W, y: rand() * VIEW_H, s: 0.6 + rand() * 1.8, p: rand() * 6.28, r: 12 + rand() * 36 });
    this.resize();
  }

  setReducedFx(v: boolean): void {
    this.reducedFx = v;
  }

  resize(): void {
    const w = Math.max(320, window.innerWidth || 1200);
    const h = Math.max(240, window.innerHeight || 680);
    const dpr = Math.min(window.devicePixelRatio || 1, this.reducedFx ? 1 : 2);
    if (this.cssW === w && this.cssH === h && this.dpr === dpr && this.canvas.width === Math.round(w * dpr)) return;
    this.cssW = w;
    this.cssH = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.scale = Math.min(w / VIEW_W, h / VIEW_H);
    this.ox = (w - VIEW_W * this.scale) / 2;
    const portrait = w / h < 0.95;
    this.oy = (h - VIEW_H * this.scale) * (portrait ? 0.24 : 0.5);
  }

  /** Build the on-screen rectangle of the 16:9-ish scene in CSS pixels. */
  getSceneRect(): { x: number; y: number; w: number; h: number } {
    return { x: this.ox, y: this.oy, w: VIEW_W * this.scale, h: VIEW_H * this.scale };
  }

  resetRun(state: RunState): void {
    this.camReady = false;
    this.trail = [];
    this.particles = [];
    this.trailTimer = 0;
    this.emitTimer = 0;
    this.flash = 0;
    this.shake = 0;
    this.lastState = state;
  }

  private fillFullBackground(theme: WorldTheme): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const g = ctx.createLinearGradient(0, 0, this.cssW * 0.25, this.cssH);
    g.addColorStop(0, theme.ink);
    g.addColorStop(0.55, theme.far);
    g.addColorStop(1, theme.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    // Soft light blooms outside the scene (visible on wide or portrait screens).
    const bloom = ctx.createRadialGradient(this.cssW * 0.8, this.cssH * 0.18, 10, this.cssW * 0.8, this.cssH * 0.18, Math.max(this.cssW, this.cssH) * 0.7);
    bloom.addColorStop(0, rgba(theme.accent, 0.24));
    bloom.addColorStop(0.45, rgba(theme.accent2, 0.07));
    bloom.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, this.cssW, this.cssH);
  }

  private beginScene(): void {
    const ctx = this.ctx;
    const shx = this.shake > 0.05 ? (Math.random() - 0.5) * this.shake : 0;
    const shy = this.shake > 0.05 ? (Math.random() - 0.5) * this.shake : 0;
    ctx.setTransform(this.scale * this.dpr, 0, 0, this.scale * this.dpr, (this.ox + shx) * this.dpr, (this.oy + shy) * this.dpr);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-2, -2, VIEW_W + 4, VIEW_H + 4);
    ctx.clip();
  }

  private endScene(theme: WorldTheme): void {
    const ctx = this.ctx;
    // Vignette inside the scene.
    const v = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, rgba(theme.ink, 0.62));
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (this.flash > 0.01) {
      ctx.fillStyle = rgba(this.flashColor, Math.min(0.65, this.flash));
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    ctx.restore();
    // Thin luminous frame of the scene.
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.strokeStyle = rgba(theme.stone, 0.22);
    ctx.lineWidth = 1;
    ctx.strokeRect(this.ox + 0.5, this.oy + 0.5, VIEW_W * this.scale - 1, VIEW_H * this.scale - 1);
  }

  // ──────────────────────────────────────────────────────────── attract mode

  renderAttractor(timeMs: number, themeIndex: number, bpm: number, look: RenderLook): void {
    const dt = Math.min(0.05, Math.max(0.001, timeMs / 1000 - this.time || 0.016));
    this.time = timeMs / 1000;
    this.resize();
    const theme = themeForWorld(themeIndex);
    const ctx = this.ctx;
    const beat = (this.time * bpm) / 60;
    this.fillFullBackground(theme);
    this.beginScene();

    const camX = 420 + this.time * 21;
    const camY = 90 + Math.sin(this.time * 0.23) * 24;
    this.drawBackdrop(theme, camX, camY, this.time, beat, true);

    // A sweeping impossible staircase in the mid-ground.
    const drift = mod(camX * 0.28, 720);
    for (let k = -1; k < 3; k++) {
      const baseX = k * 720 - drift;
      this.drawAttractStairs(baseX + 250, 470 + Math.sin(this.time * 0.3 + k) * 10, theme, beat, 1 - (k % 2 === 0 ? 0 : 0));
    }

    // Ambient motes.
    ctx.globalCompositeOperation = 'lighter';
    for (const d of this.ambientDust) {
      const x = mod(d.x + this.time * d.r, VIEW_W + 60) - 30;
      const y = mod(d.y - this.time * 12, VIEW_H + 60) - 30;
      ctx.fillStyle = rgba(theme.glow, 0.15 + 0.15 * Math.sin(this.time * 0.8 + d.p));
      ctx.beginPath();
      ctx.arc(x, y, d.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    // The drifting guardian, large and serene.
    const lx = 860 + Math.sin(this.time * 0.21) * 52;
    const ly = 252 + Math.sin(this.time * 0.36) * 28;
    // Its trail.
    this.drawMenuTrail(lx, ly, look, theme);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawLumenSprite(ctx, lx, ly, 2.15 + Math.sin(this.time * 1.5) * 0.03, look, {
      time: this.time,
      squash: 0.05,
      tilt: Math.sin(this.time * 0.6) * 0.1,
      flap: 0.4 + Math.sin(this.time * 2.1) * 0.3,
      chrono: false,
    });
    ctx.restore();

    // Foreground light shafts.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const x = 200 + i * 380 + Math.sin(this.time * 0.15 + i) * 60;
      const shaft = ctx.createLinearGradient(x, 0, x + 120, VIEW_H);
      shaft.addColorStop(0, rgba(theme.accent, 0.09));
      shaft.addColorStop(1, rgba(theme.accent, 0));
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 110, 0);
      ctx.lineTo(x + 280, VIEW_H);
      ctx.lineTo(x + 90, VIEW_H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    void dt;
    this.endScene(theme);
  }

  private drawMenuTrail(lx: number, ly: number, look: RenderLook, theme: WorldTheme): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 18; i >= 1; i--) {
      const t = i / 18;
      const x = lx - i * 19 - Math.sin(this.time * 0.9 + i * 0.4) * 16;
      const y = ly + Math.sin(this.time * 1.2 - i * 0.35) * (14 + i * 3.2);
      const r = (15 - i * 0.5) * (1 - t * 0.35);
      ctx.fillStyle = rgba(i % 3 === 0 ? look.trailA : look.trailB, (1 - t) * 0.2);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.5, r * 0.8), 0, Math.PI * 2);
      ctx.fill();
      if (i % 4 === 0) {
        ctx.fillStyle = rgba(theme.glow, (1 - t) * 0.55);
        ctx.beginPath();
        ctx.arc(x + 12, y - 8, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawAttractStairs(x: number, y: number, theme: WorldTheme, beat: number, _depth: number): void {
    const ctx = this.ctx;
    const pulse = Math.pow(1 - (beat % 1), 3);
    ctx.save();
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < 7; i++) {
      const w = 150 - i * 8;
      const px = x + i * 78;
      const py = y + i * 34;
      ctx.fillStyle = rgba(theme.near, 0.82);
      roundRect(ctx, px, py, w, 22, 4);
      ctx.fill();
      const g = ctx.createLinearGradient(px, py, px, py + 22);
      g.addColorStop(0, rgba(theme.stoneLight, 0.9));
      g.addColorStop(0.25, rgba(theme.stone, 0.8));
      g.addColorStop(0.3, rgba(theme.near, 0.95));
      g.addColorStop(1, rgba(theme.ink, 0.95));
      ctx.fillStyle = g;
      roundRect(ctx, px, py, w, 22, 4);
      ctx.fill();
      ctx.strokeStyle = rgba(theme.accent, 0.4 + pulse * 0.35);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px + 10, py + 1);
      ctx.lineTo(px + w - 10, py + 1);
      ctx.stroke();
      // A tiny glowing rune on every other step.
      if (i % 2 === 0) {
        ctx.fillStyle = rgba(theme.glow, 0.7);
        ctx.beginPath();
        ctx.arc(px + w * 0.5, py - 8 - pulse * 3, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ──────────────────────────────────────────────────────────── game mode

  renderGame(state: RunState, look: RenderLook, dtRaw: number): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.time += dt;
    this.resize();
    this.lastState = state;
    this.lastLook = look;
    const level = state.level;
    const theme = themeForWorld(level.world);
    const ctx = this.ctx;
    const p = state.player;

    // Camera.
    const lookAhead = clamp(p.vx * 0.09, -20, 46);
    const targetX = Math.max(-36, p.x - 360 + lookAhead);
    const targetY = p.y - 420 + (p.grav < 0 ? -26 : 0) + (state.options.mode === 'practice' ? 0 : 0);
    if (!this.camReady) {
      this.cameraX = targetX;
      this.cameraY = targetY;
      this.camReady = true;
    } else {
      const kx = 1 - Math.exp(-7.5 * dt);
      const ky = 1 - Math.exp(-4.6 * dt);
      this.cameraX += (targetX - this.cameraX) * kx;
      this.cameraY += (targetY - this.cameraY) * ky;
    }
    // On death, ease the camera slightly toward the fall while the burst plays.
    this.shake *= Math.exp(-7 * dt);
    this.flash *= Math.exp(-6 * dt);

    this.fillFullBackground(theme);
    this.beginScene();

    const beat = state.beat;
    if (level.mirrored) {
      // Mode Miroir: the whole backdrop is reflected around the scene centre.
      ctx.save();
      ctx.translate(VIEW_W, 0);
      ctx.scale(-1, 1);
      this.drawBackdrop(theme, this.cameraX, this.cameraY, this.time, beat, false);
      ctx.restore();
    } else {
      this.drawBackdrop(theme, this.cameraX, this.cameraY, this.time, beat, false);
    }

    // World layer: everything offset by the camera.
    ctx.save();
    ctx.translate(-Math.round(this.cameraX), -Math.round(this.cameraY));

    this.drawDecorLayer(level, theme, beat);
    this.drawGravityAndUpdrafts(state, theme, look, beat);
    this.drawFinishGate(level, state, theme, look, beat);
    this.drawCheckpoint(state, theme, look, beat);
    this.drawSolids(state, theme, look, beat);
    this.drawBlooms(state, theme, beat);
    this.drawInkAndEcho(state, theme, look, beat);
    this.drawHazards(state, theme, look, beat);
    this.drawBossAttacks(state, beat);
    this.drawShards(state, theme, look, beat);
    this.updateAndDrawTrail(state, look, dt);
    this.updateAndDrawParticles(dt);
    this.drawEcho(state, look, theme);
    this.drawPlayer(state, look, theme);

    ctx.restore();

    // The Guardian of the Hours watches from the flies (boss levels only).
    if (level.boss) this.drawBossEntity(state, theme, beat, dt);

    // Chrono overlay: cool vignette and slowed rain.
    if (p.chronoActive) {
      ctx.fillStyle = 'rgba(12,18,48,0.22)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.strokeStyle = rgba(look.paletteGlow, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.47, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = rgba(look.paletteAccent, 0.4);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.455, 0, Math.PI * 2);
      ctx.stroke();
      // Tick marks like a glass clock.
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + this.time * 0.4;
        const r1 = VIEW_H * 0.472;
        const r2 = VIEW_H * (i % 6 === 0 ? 0.492 : 0.484);
        ctx.beginPath();
        ctx.moveTo(VIEW_W / 2 + Math.cos(a) * r1, VIEW_H / 2 + Math.sin(a) * r1);
        ctx.lineTo(VIEW_W / 2 + Math.cos(a) * r2, VIEW_H / 2 + Math.sin(a) * r2);
        ctx.stroke();
      }
    }

    // Practice slow tint.
    if (state.options.mode === 'practice' && state.practiceSlow) {
      ctx.fillStyle = 'rgba(40,70,110,0.10)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    this.endScene(theme);
  }

  // ──────────────────────────────────────────────────────────── backdrop

  private drawBackdrop(theme: WorldTheme, camX: number, camY: number, time: number, beat: number, attract: boolean): void {
    const ctx = this.ctx;
    const pulse = Math.pow(1 - mod(beat, 1), 2.4);
    const horizon = 508 + (90 - camY) * 0.06;

    // Sky gradient.
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, theme.sky[0]);
    sky.addColorStop(0.36, theme.sky[1]);
    sky.addColorStop(0.7, theme.sky[2]);
    sky.addColorStop(1, theme.sky[3]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Stars / dust (parallax 0.025 horizontally, 0.03 vertically).
    for (const s of this.stars) {
      const x = mod(s.x - camX * 0.025, VIEW_W + 40) - 20;
      const y = mod(s.y - camY * 0.03 + 20, 440) - 10;
      const tw = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * s.s + s.p));
      ctx.fillStyle = rgba(i_themeStar(theme), tw * 0.8);
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Art-specific celestial body and silhouettes.
    const art = theme.art;
    const wrap = (base: number, par: number, span = VIEW_W + 520) => mod(base - camX * par, span) - 260;

    if (art === 'dawn') {
      const sx = wrap(900, 0.035);
      const sy = 160 + (90 - camY) * 0.05;
      this.drawSun(sx, sy, 104, theme, pulse, time, '#fff3dc', theme.accent2);
      this.drawCloudBands(theme, camX, time, horizon, '#ffd4b0');
      this.drawFarArches(theme, camX, camY, horizon, 0.1, 430, 'arch');
      this.drawFarArches(theme, camX, camY, horizon + 34, 0.2, 310, 'stairs');
    } else if (art === 'garden') {
      const mx = wrap(910, 0.03);
      const my = 154 + (90 - camY) * 0.05;
      this.drawMoon(mx, my, 92, '#e9fff6', theme.accent, pulse, time, true);
      this.drawFarReeds(theme, camX, camY, horizon, 0.1, time);
      this.drawWaterShimmer(theme, camX, camY, horizon + 58, time, beat);
      this.drawFarArches(theme, camX, camY, horizon + 26, 0.22, 380, 'lotus');
      if (!attract) this.drawLightningBugs(theme, camX, time, horizon);
    } else if (art === 'library') {
      this.drawHangingOrb(theme, wrap(820, 0.04), 120 + (90 - camY) * 0.05, 46, pulse, time);
      this.drawFarArches(theme, camX, camY, horizon, 0.08, 360, 'shelves');
      this.drawFloatingBooks(theme, camX, camY, time, 0.2);
      this.drawFarArches(theme, camX, camY, horizon + 34, 0.22, 300, 'arch');
      this.drawPaperSheets(theme, camX, camY, time);
    } else if (art === 'clock') {
      this.drawClockFace(theme, wrap(860, 0.035), 196 + (90 - camY) * 0.05, 150, time, pulse, beat);
      this.drawGears(theme, camX, camY, time, 0.1);
      this.drawFarArches(theme, camX, camY, horizon + 20, 0.18, 390, 'glass');
      this.drawGears(theme, camX, camY, time + 9, 0.24, true);
    } else if (art === 'zenith') {
      const ex = wrap(850, 0.03);
      const ey = 168 + (90 - camY) * 0.05;
      this.drawEclipse(ex, ey, 118, theme, pulse, time);
      this.drawObsidianPillars(theme, camX, camY, horizon, 0.1);
      this.drawFarArches(theme, camX, camY, horizon + 34, 0.2, 340, 'spikes');
      this.drawEmbers(theme, camX, time, beat);
    } else {
      // theatre
      this.drawTheatreBackdrop(theme, camX, camY, time, beat, horizon);
    }

    // Atmospheric horizon haze.
    const haze = ctx.createLinearGradient(0, horizon - 130, 0, horizon + 150);
    haze.addColorStop(0, rgba(theme.sky[2], 0));
    haze.addColorStop(0.52, rgba(theme.sky[3], 0.22));
    haze.addColorStop(1, rgba(theme.ink, 0.55));
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizon - 130, VIEW_W, 280);
  }

  /** World VI backdrop: proscenium curtains, footlights, a great stage clock. */
  private drawTheatreBackdrop(theme: WorldTheme, camX: number, camY: number, time: number, beat: number, horizon: number): void {
    const ctx = this.ctx;
    const pulse = Math.pow(1 - mod(beat, 1), 2.2);
    // Great clock of the Hours, like a moon behind the stage.
    const cx = 860 - (mod(camX * 0.03, 1600) - 200);
    const cy = 176 + (90 - camY) * 0.05;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, 190);
    halo.addColorStop(0, rgba(theme.accent, 0.32));
    halo.addColorStop(0.5, rgba(theme.accent2, 0.12));
    halo.addColorStop(1, rgba(theme.accent2, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = rgba(theme.glow, 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 112, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba(theme.accent, 0.32);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 92, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.strokeStyle = rgba(theme.glow, i % 3 === 0 ? 0.65 : 0.28);
      ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 96, cy + Math.sin(a) * 96);
      ctx.lineTo(cx + Math.cos(a) * 108, cy + Math.sin(a) * 108);
      ctx.stroke();
    }
    // Golden hands driven by the beat.
    const beatPos = time * 0.35 + beat * 0.02;
    for (const [len, speed, width, alpha] of [[70, 1, 3.4, 0.85], [52, -1.6, 2.4, 0.65]] as [number, number, number, number][]) {
      const a = beatPos * speed;
      ctx.strokeStyle = rgba(theme.accent, alpha + pulse * 0.1);
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(theme.glow, 0.9);
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Far stage arches and a row of footlights.
    this.drawFarArches(theme, camX, camY, horizon + 10, 0.12, 380, 'arch');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const fx = mod(i * 118 - camX * 0.3, VIEW_W + 118) - 60;
      const flick = 0.4 + 0.35 * Math.sin(time * 2.1 + i * 1.7) + pulse * 0.25;
      const g = ctx.createRadialGradient(fx, horizon + 26, 1, fx, horizon + 26, 46);
      g.addColorStop(0, rgba(theme.accent, 0.5 * flick));
      g.addColorStop(0.4, rgba(theme.accent2, 0.16 * flick));
      g.addColorStop(1, rgba(theme.accent2, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, horizon + 26, 46, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Side curtains of red velvet, breathing with the music.
    const sway = Math.sin(time * 0.7) * 14 + pulse * 6;
    for (const side of [0, 1]) {
      ctx.save();
      if (side === 1) {
        ctx.translate(VIEW_W, 0);
        ctx.scale(-1, 1);
      }
      const g = ctx.createLinearGradient(0, 0, 150, 0);
      g.addColorStop(0, rgba(theme.accent2, 0.72));
      g.addColorStop(0.55, rgba(theme.accent2, 0.3));
      g.addColorStop(1, rgba(theme.accent2, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(150 + sway, 0);
      ctx.quadraticCurveTo(104 + sway * 0.4, 220, 74 - sway * 0.3, 400);
      ctx.quadraticCurveTo(48, 560, 0, 680);
      ctx.closePath();
      ctx.fill();
      for (let k = 0; k < 4; k++) {
        ctx.strokeStyle = rgba(theme.ink, 0.28);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(30 + k * 26, 0);
        ctx.quadraticCurveTo(24 + k * 22 + sway * 0.5, 260, 8 + k * 16, 560 + k * 12);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Golden dust drifting across the stage.
    for (let i = 0; i < 26; i++) {
      const dx = mod(hash(i * 7.3) * (VIEW_W + 80) - camX * 0.16 - time * (8 + (i % 5) * 4), VIEW_W + 80) - 40;
      const dy = mod(hash(i * 3.1) * VIEW_H + Math.sin(time * 0.8 + i) * 26 - camY * 0.08, VIEW_H);
      const tw = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(time * 2 + i * 1.9));
      ctx.fillStyle = rgba(theme.glow, tw * 0.7);
      ctx.beginPath();
      ctx.arc(dx, dy, 1.4 + (i % 3) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Walls of ink, curtains of echo and their diapasons. */
  private drawInkAndEcho(state: RunState, theme: WorldTheme, look: RenderLook, beat: number): void {
    const ctx = this.ctx;
    const level = state.level;
    const pulse = Math.pow(1 - mod(beat, 1), 2.4);
    // Diapasons (tuning forks planted in the stage).
    const dias = level.diapasons;
    if (dias) {
      for (let i = 0; i < dias.length; i++) {
        const d = dias[i];
        const opened = state.openedGates[i];
        const col = opened ? theme.accent : look.paletteGlow;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(d.x, d.y - 8, 2, d.x, d.y - 8, 52);
        g.addColorStop(0, rgba(col, opened ? 0.42 : 0.22 + pulse * 0.14));
        g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(d.x, d.y - 8, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = rgba(theme.ink, 0.9);
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(d.x - 9, d.y + 16);
        ctx.lineTo(d.x - 9, d.y - 20);
        ctx.moveTo(d.x + 9, d.y + 16);
        ctx.lineTo(d.x + 9, d.y - 20);
        ctx.stroke();
        ctx.strokeStyle = rgba(col, 0.95);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(d.x - 9, d.y + 14);
        ctx.lineTo(d.x - 9, d.y - 20);
        ctx.moveTo(d.x + 9, d.y + 14);
        ctx.lineTo(d.x + 9, d.y - 20);
        ctx.moveTo(d.x - 9, d.y + 12);
        ctx.quadraticCurveTo(d.x, d.y + 22, d.x + 9, d.y + 12);
        ctx.stroke();
        ctx.fillStyle = rgba(opened ? theme.accent : look.paletteGlow, 0.7 + pulse * 0.25);
        ctx.beginPath();
        ctx.arc(d.x, d.y - 24, 3.2, 0, Math.PI * 2);
        ctx.fill();
        if (opened) {
          const ripple = mod(this.time * 0.9 + i * 0.3, 1);
          ctx.strokeStyle = rgba(theme.accent, (1 - ripple) * 0.6);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(d.x, d.y - 6, 14 + ripple * 44, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    // Curtains of echo.
    const gates = level.echoGates;
    if (gates) {
      for (let i = 0; i < gates.length; i++) {
        const gate = gates[i];
        const opened = state.openedGates[i];
        ctx.save();
        if (opened) {
          const g = ctx.createLinearGradient(gate.x, 0, gate.x + gate.w, 0);
          g.addColorStop(0, rgba(theme.accent, 0.45));
          g.addColorStop(0.5, rgba(theme.glow, 0.12));
          g.addColorStop(1, rgba(theme.accent, 0.45));
          ctx.fillStyle = g;
          ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
          ctx.strokeStyle = rgba(theme.glow, 0.5);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(gate.x + 2, gate.y);
          ctx.lineTo(gate.x + 2, gate.y + gate.h);
          ctx.moveTo(gate.x + gate.w - 2, gate.y);
          ctx.lineTo(gate.x + gate.w - 2, gate.y + gate.h);
          ctx.stroke();
        } else {
          const g = ctx.createLinearGradient(0, gate.y, 0, gate.y + gate.h);
          g.addColorStop(0, rgba(theme.ink, 0.75));
          g.addColorStop(0.35, rgba(look.paletteAccent, 0.75));
          g.addColorStop(1, rgba(theme.accent2, 0.9));
          ctx.fillStyle = g;
          roundRect(ctx, gate.x, gate.y, gate.w, gate.h, 9);
          ctx.fill();
          ctx.strokeStyle = rgba(look.paletteGlow, 0.55 + pulse * 0.3);
          ctx.lineWidth = 1.8;
          roundRect(ctx, gate.x + 1, gate.y + 1, gate.w - 2, gate.h - 2, 8);
          ctx.stroke();
          for (let k = 0; k < 4; k++) {
            ctx.strokeStyle = rgba('#ffffff', 0.14 + 0.1 * Math.sin(this.time * 3 + k + i));
            ctx.beginPath();
            ctx.moveTo(gate.x + 5 + k * 4, gate.y + 10);
            ctx.quadraticCurveTo(gate.x + 2 + k * 5 + Math.sin(this.time * 2 + k) * 3, gate.y + gate.h * 0.5, gate.x + 6 + k * 4, gate.y + gate.h - 8);
            ctx.stroke();
          }
          ctx.fillStyle = rgba('#ffffff', 0.7 + pulse * 0.25);
          ctx.beginPath();
          ctx.arc(gate.x + gate.w / 2, gate.y + gate.h * 0.42, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    // Walls of ink.
    const walls = level.inkWalls;
    if (walls) {
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        const erased = state.erasedWalls[i];
        if (erased) {
          ctx.save();
          ctx.fillStyle = rgba(theme.ink, 0.55);
          for (let k = 0; k < 5; k++) {
            const dx = w.x + 4 + ((k * 37 + i * 11) % Math.max(8, w.w - 4));
            ctx.beginPath();
            ctx.ellipse(dx, GROUND_Y - 3, 5 + (k % 3), 2.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          continue;
        }
        ctx.save();
        const g = ctx.createLinearGradient(w.x, 0, w.x + w.w, 0);
        g.addColorStop(0, '#1a0d2e');
        g.addColorStop(0.5, '#3a1c58');
        g.addColorStop(1, '#120819');
        ctx.fillStyle = g;
        roundRect(ctx, w.x, w.y, w.w, w.h, 8);
        ctx.fill();
        ctx.strokeStyle = rgba(look.paletteAccent, 0.5 + pulse * 0.3);
        ctx.lineWidth = 1.6;
        roundRect(ctx, w.x + 1, w.y + 1, w.w - 2, w.h - 2, 7);
        ctx.stroke();
        for (let k = 0; k < 3; k++) {
          ctx.strokeStyle = rgba(theme.accent2, 0.35 + 0.2 * Math.sin(this.time * 2.2 + k * 1.7 + i));
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let yy = 0; yy <= 10; yy++) {
            const py = w.y + 10 + (yy / 10) * (w.h - 20);
            const px = w.x + w.w / 2 + Math.sin(yy * 0.9 + this.time * 1.6 + k * 2.1 + i) * (w.w * 0.22);
            if (yy === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        // Golden quill glyph: this wall can be rewritten.
        ctx.fillStyle = rgba(look.paletteGlow, 0.75 + pulse * 0.2);
        ctx.beginPath();
        ctx.moveTo(w.x + w.w / 2, w.y + 30);
        ctx.quadraticCurveTo(w.x + w.w / 2 + 12, w.y + 50, w.x + w.w / 2 + 2, w.y + 72);
        ctx.quadraticCurveTo(w.x + w.w / 2 - 4, w.y + 50, w.x + w.w / 2, w.y + 30);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  /** Telegraphs and impacts of the boss's rhythmic attacks. */
  private drawBossAttacks(state: RunState, beat: number): void {
    const level = state.level;
    const att = level.bossAttacks;
    if (!att || !level.boss) return;
    const ctx = this.ctx;
    const pal = level.boss.palette;
    const pulse = Math.pow(1 - mod(beat, 1), 2);
    for (const a of att) {
      const activeStart = a.hitBeat - a.activeBeats / 2;
      const activeEnd = a.hitBeat + a.activeBeats / 2;
      if (beat < a.tellBeat || beat > activeEnd + 0.05) continue;
      const cx = a.x + a.w / 2;
      if (a.kind === 'strike') {
        if (beat < activeStart) {
          const k = clamp((beat - a.tellBeat) / Math.max(0.01, activeStart - a.tellBeat), 0, 1);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba(pal[0], 0.3 + 0.5 * k + pulse * 0.15);
          ctx.lineWidth = 2 + pulse * 2;
          ctx.beginPath();
          ctx.ellipse(cx, GROUND_Y - 3, a.w / 2 + 12, 8, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = rgba(pal[1], 0.05 + 0.16 * k + pulse * 0.04);
          roundRect(ctx, cx - 5 - k * 9, a.y - 170, 10 + k * 18, 170 + a.h, 8);
          ctx.fill();
          ctx.strokeStyle = rgba(pal[0], 0.2 + 0.35 * k);
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.moveTo(cx, a.y - 176);
          ctx.lineTo(cx, a.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createLinearGradient(0, a.y - 160, 0, GROUND_Y);
          g.addColorStop(0, rgba(pal[0], 0));
          g.addColorStop(0.3, rgba(pal[0], 0.7));
          g.addColorStop(1, rgba(pal[2], 0.95));
          ctx.fillStyle = g;
          roundRect(ctx, a.x - 3, a.y - 170, a.w + 6, a.h + 170, 9);
          ctx.fill();
          ctx.fillStyle = rgba('#ffffff', 0.85);
          roundRect(ctx, cx - 5, a.y - 140, 10, a.h + 140, 5);
          ctx.fill();
          ctx.restore();
        }
      } else if (beat < activeStart) {
        const k = clamp((beat - a.tellBeat) / Math.max(0.01, activeStart - a.tellBeat), 0, 1);
        const cy = a.y + a.h / 2 - (1 - k) * 140;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(pal[0], 0.25 + 0.45 * k + pulse * 0.12);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, a.y + a.h / 2, a.w / 2 + 6 + (1 - k) * 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = rgba(pal[1], 0.12 + 0.2 * k);
        roundRect(ctx, cx - 6, cy - 18, 12, a.y + a.h / 2 - cy + 18, 6);
        ctx.fill();
        ctx.fillStyle = rgba('#ffffff', 0.35 + 0.5 * k);
        ctx.beginPath();
        ctx.arc(cx, cy, a.w / 2 - 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const cy = a.y + a.h / 2;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, a.w / 2 + 14);
        g.addColorStop(0, rgba('#ffffff', 0.95));
        g.addColorStop(0.45, rgba(pal[0], 0.8));
        g.addColorStop(1, rgba(pal[1], 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, a.w / 2 + 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  /** Lumen's echo: a pale afterimage replaying the run 1.05 s late. */
  private drawEcho(state: RunState, look: RenderLook, theme: WorldTheme): void {
    if (!state.echoActive || state.dead || state.options.mode === 'boss') return;
    const ctx = this.ctx;
    const ex = state.echoX + 16;
    const ey = state.echoY + 21;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(ex, ey, 2, ex, ey, 46);
    g.addColorStop(0, rgba(look.paletteGlow, 0.28));
    g.addColorStop(1, rgba(theme.accent, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawLumenSprite(ctx, ex, ey, 0.84, look, {
      time: this.time + 1.1,
      alpha: 0.3,
      squash: 0,
      tilt: Math.sin(this.time * 2) * 0.06,
      grav: 1,
      phase: state.echoPhase,
      dash: 0,
      chrono: false,
      grounded: true,
      flap: 0.4,
    });
    ctx.save();
    ctx.strokeStyle = rgba(look.paletteGlow, 0.4);
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 9]);
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(state.player.x + 16, state.player.y + 21);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  /** The Guardian itself, drawn in screen space in the upper right flies. */
  private drawBossEntity(state: RunState, theme: WorldTheme, beat: number, _dt: number): void {
    const spec = state.level.boss;
    if (!spec) return;
    const ctx = this.ctx;
    const pal = spec.palette;
    const hp = Math.max(0, state.bossHp);
    const intro = clamp((state.time - 0.2) / 1.4, 0, 1);
    const open = intro * intro * (3 - 2 * intro);
    const bob = Math.sin(beat * Math.PI * 0.5) * 8;
    const cx = VIEW_W - 148 + (hp === 0 ? 60 * clamp(state.bossHitFlash / 0.75, 0, 1) : 0);
    const cy = 152 + bob - (1 - open) * 120;
    const pulse = Math.pow(1 - mod(beat, 1), 2);
    const hitShake = state.bossHitFlash > 0 ? Math.sin(this.time * 70) * 7 * (state.bossHitFlash / 0.75) : 0;
    const alive = hp > 0 && !state.bossDefeated;
    ctx.save();
    ctx.translate(cx + hitShake, cy);
    ctx.globalAlpha = open * (hp === 0 ? 0.35 : 1);
    // Aura.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 112);
    aura.addColorStop(0, rgba(pal[0], alive ? 0.4 + pulse * 0.15 : 0.16));
    aura.addColorStop(0.55, rgba(pal[1], 0.16));
    aura.addColorStop(1, rgba(pal[1], 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 112, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Halo disc.
    const disc = ctx.createLinearGradient(0, -64, 0, 64);
    disc.addColorStop(0, rgba(theme.ink, 0.92));
    disc.addColorStop(0.55, rgba(pal[1], 0.85));
    disc.addColorStop(1, rgba(theme.ink, 0.95));
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(pal[0], alive ? 0.9 : 0.4);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba(pal[2], 0.45 + pulse * 0.3);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.stroke();
    // Face of the Guardian, different for each of the three.
    ctx.fillStyle = rgba(pal[2], alive ? 0.95 : 0.5);
    if (spec.order === 0) {
      // Le Métronome: a pendulum eye.
      const swing = alive ? Math.sin(beat * Math.PI * 0.5) * 0.5 : 0.5;
      ctx.save();
      ctx.rotate(swing);
      ctx.fillRect(-3, -42, 6, 58);
      ctx.beginPath();
      ctx.arc(0, 20, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = rgba(theme.ink, 0.9);
      ctx.beginPath();
      ctx.arc(0, 20, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (spec.order === 1) {
      // La Cantatrice: an open mouth of embers.
      const sing = alive ? 0.55 + 0.45 * Math.sin(beat * Math.PI) : 0.2;
      ctx.beginPath();
      ctx.ellipse(0, 12, 16, 22 * sing + 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(theme.ink, 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 14, 9, 13 * sing + 1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(pal[2], 0.95);
      for (const sx of [-20, 20]) {
        ctx.beginPath();
        ctx.arc(sx, -16, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // L'Horloger: a single turning gear-eye.
      const ang = alive ? beat * Math.PI * 0.5 : 0.4;
      ctx.save();
      ctx.rotate(ang);
      for (let k = 0; k < 8; k++) {
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-3.5, -34, 7, 12);
      }
      ctx.restore();
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(theme.ink, 0.9);
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // The three seals (health steps) orbiting the Guardian.
    for (let i = 0; i < 3; i++) {
      const a = beat * 0.6 + (i / 3) * Math.PI * 2 - Math.PI / 2;
      const sx = Math.cos(a) * 82;
      const sy = Math.sin(a) * 82;
      const broken = i >= hp;
      ctx.save();
      ctx.translate(sx, sy);
      if (broken) {
        ctx.rotate(this.time * 0.5 + i);
        ctx.strokeStyle = rgba(pal[2], 0.35);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-8, -5);
        ctx.lineTo(8, 5);
        ctx.moveTo(8, -5);
        ctx.lineTo(-8, 5);
        ctx.stroke();
      } else {
        ctx.fillStyle = rgba(pal[0], 0.85 + pulse * 0.15);
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? 10 : 4.5;
          const ang2 = (k / 8) * Math.PI * 2;
          const px = Math.cos(ang2) * r;
          const py = Math.sin(ang2) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgba('#ffffff', 0.7);
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawSun(x: number, y: number, r: number, theme: WorldTheme, pulse: number, time: number, color: string, ring: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.5);
    halo.addColorStop(0, rgba(ring, 0.42 + pulse * 0.14));
    halo.addColorStop(0.45, rgba(ring, 0.16));
    halo.addColorStop(1, rgba(ring, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const disc = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    disc.addColorStop(0, '#fffdf6');
    disc.addColorStop(0.45, color);
    disc.addColorStop(1, ring);
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(x, y, r * (1 + pulse * 0.015), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rgba('#ffffff', 0.32);
    ctx.lineWidth = 1.5;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(x, y, r + i * 26 + Math.sin(time * 0.5 + i) * 4 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Distant birds.
    ctx.strokeStyle = rgba(theme.ink, 0.55);
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 5; i++) {
      const bx = mod(x - 300 - time * (12 + i * 3) + i * 74, VIEW_W + 100) - 50;
      const by = y - 70 + i * 22 + Math.sin(time * 0.7 + i) * 8;
      const flap = Math.sin(time * 4 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by - flap);
      ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 4, bx + 9, by - flap);
      ctx.stroke();
    }
  }

  private drawCloudBands(theme: WorldTheme, camX: number, time: number, horizon: number, color: string): void {
    const ctx = this.ctx;
    ctx.save();
    for (let layer = 0; layer < 3; layer++) {
      const par = 0.04 + layer * 0.035;
      const off = mod(camX * par + time * (4 + layer * 3), 520);
      ctx.fillStyle = rgba(color, 0.13 - layer * 0.03);
      for (let i = -1; i < 4; i++) {
        const cx = i * 520 - off + 200;
        const cy = horizon - 50 + layer * 36;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 260 - layer * 20, 34 + layer * 8, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 170, cy + 8, 170, 26, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 150, cy + 12, 140, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawFarArches(theme: WorldTheme, camX: number, camY: number, baseY: number, parallax: number, period: number, style: 'arch' | 'stairs' | 'lotus' | 'shelves' | 'glass' | 'spikes'): void {
    const ctx = this.ctx;
    const off = mod(camX * parallax, period);
    const y0 = baseY + (90 - camY) * parallax * 0.22;
    ctx.save();
    const color = parallax > 0.15 ? theme.mid : theme.far;
    for (let i = -1; i < Math.ceil(VIEW_W / period) + 2; i++) {
      const x = i * period - off;
      ctx.fillStyle = rgba(color, parallax > 0.15 ? 0.62 : 0.5);
      ctx.strokeStyle = rgba(theme.accent, parallax > 0.15 ? 0.24 : 0.13);
      ctx.lineWidth = 1.4;
      const seed = Math.round((i * period + Math.round(camX * parallax / period) * period) / period) + 17;
      if (style === 'arch' || style === 'glass') {
        const h = 120 + hash(seed) * 80;
        const w = period * (0.52 + hash(seed + 2) * 0.16);
        // Two pillars and a pointed arch.
        ctx.beginPath();
        ctx.moveTo(x, y0 + 160);
        ctx.lineTo(x, y0);
        ctx.quadraticCurveTo(x + w / 2, y0 - h, x + w, y0);
        ctx.lineTo(x + w, y0 + 160);
        ctx.lineTo(x + w - 16, y0 + 160);
        ctx.lineTo(x + w - 16, y0 + 12);
        ctx.quadraticCurveTo(x + w / 2, y0 - h + 30, x + 16, y0 + 12);
        ctx.lineTo(x + 16, y0 + 160);
        ctx.closePath();
        ctx.fill();
        if (style === 'glass') {
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + w / 2, y0 - h + 34);
          ctx.lineTo(x + w / 2, y0 + 140);
          ctx.stroke();
        }
        // Floating staircase fragment attached to the arch.
        if (hash(seed + 5) > 0.45) {
          const sx = x + w + 24;
          const sy = y0 - 36 - hash(seed + 6) * 40;
          for (let s = 0; s < 4; s++) {
            ctx.fillStyle = rgba(color, 0.5);
            roundRect(ctx, sx + s * 26, sy - s * 16, 36, 10, 2);
            ctx.fill();
          }
        }
      } else if (style === 'stairs') {
        const steps = 5 + Math.floor(hash(seed) * 4);
        const baseX = x + 40;
        const baseYY = y0 + 20;
        for (let s = 0; s < steps; s++) {
          const w = period * 0.5 - s * 15;
          if (w < 24) break;
          ctx.fillStyle = rgba(color, 0.45);
          roundRect(ctx, baseX + s * 26, baseYY - s * 24, w, 16, 3);
          ctx.fill();
          ctx.strokeStyle = rgba(theme.accent, 0.12);
          ctx.beginPath();
          ctx.moveTo(baseX + s * 26 + 6, baseYY - s * 24 + 1);
          ctx.lineTo(baseX + s * 26 + w - 6, baseYY - s * 24 + 1);
          ctx.stroke();
        }
      } else if (style === 'lotus') {
        const cx = x + period * 0.5;
        const r = 52 + hash(seed) * 40;
        for (let k = 0; k < 7; k++) {
          const a = Math.PI + (k / 6) * Math.PI;
          const px = cx + Math.cos(a) * r * 0.7;
          const py = y0 + 20 + Math.sin(a) * r * 0.7;
          ctx.fillStyle = rgba(color, 0.6);
          ctx.beginPath();
          ctx.ellipse(px, py, r * 0.52, r * 0.17, a, 0, Math.PI * 2);
          ctx.fill();
        }
        // Reeds.
        ctx.strokeStyle = rgba(color, 0.66);
        ctx.lineWidth = 3;
        for (let rr = 0; rr < 4; rr++) {
          const rx = x + 20 + rr * (period * 0.2);
          const rh = 70 + hash(seed + rr) * 90;
          ctx.beginPath();
          ctx.moveTo(rx, y0 + 80);
          ctx.quadraticCurveTo(rx + 10, y0 + 80 - rh * 0.6, rx - 4 + Math.sin(this.time * 0.9 + rr) * 12, y0 + 80 - rh);
          ctx.stroke();
        }
      } else if (style === 'shelves') {
        const h = 150 + hash(seed) * 110;
        const w = period * 0.7;
        ctx.fillStyle = rgba(color, 0.56);
        ctx.fillRect(x, y0 - h, w, h + 220);
        for (let row = 0; row < 4; row++) {
          const sy = y0 - h + 24 + row * 38;
          ctx.fillStyle = rgba(theme.sky[1], 0.5);
          ctx.fillRect(x + 14, sy, w - 28, 6);
          for (let b = 0; b < 7; b++) {
            const bw = 8 + hash(seed + row * 13 + b) * 8;
            const bh = 18 + hash(seed + row * 7 + b * 3) * 12;
            ctx.fillStyle = rgba(b % 3 === 0 ? theme.accent : b % 3 === 1 ? theme.stone : theme.stoneEdge, 0.36);
            ctx.fillRect(x + 20 + b * ((w - 40) / 7), sy - bh, bw, bh);
          }
        }
        // Hanging lamp.
        ctx.strokeStyle = rgba(theme.stone, 0.25);
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y0 - h - 50);
        ctx.lineTo(x + w / 2, y0 - h + 10);
        ctx.stroke();
        ctx.fillStyle = rgba(theme.glow, 0.7);
        ctx.beginPath();
        ctx.arc(x + w / 2, y0 - h + 18, 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Obsidian spikes.
        const n = 4;
        for (let s = 0; s < n; s++) {
          const sx = x + s * (period / n);
          const sh = 80 + hash(seed + s * 3) * 150;
          ctx.fillStyle = rgba(color, 0.62);
          ctx.beginPath();
          ctx.moveTo(sx, y0 + 90);
          ctx.lineTo(sx + period * 0.1, y0 + 90 - sh);
          ctx.lineTo(sx + period * 0.24, y0 + 90);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = rgba(theme.accent, 0.16);
          ctx.beginPath();
          ctx.moveTo(sx + period * 0.1, y0 + 90 - sh);
          ctx.lineTo(sx + period * 0.16, y0 + 90);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  private drawMoon(x: number, y: number, r: number, color: string, accent: string, pulse: number, time: number, ringed: boolean): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.8);
    halo.addColorStop(0, rgba(accent, 0.34 + pulse * 0.12));
    halo.addColorStop(0.5, rgba(accent, 0.1));
    halo.addColorStop(1, rgba(accent, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const disc = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    disc.addColorStop(0, '#ffffff');
    disc.addColorStop(0.55, color);
    disc.addColorStop(1, '#9ccfc7');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Craters.
    ctx.fillStyle = 'rgba(80,140,140,0.16)';
    for (let i = 0; i < 7; i++) {
      const a = hash(i + 3) * 6.28;
      const rr = hash(i + 11) * r * 0.68;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, r * (0.06 + hash(i + 7) * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
    if (ringed) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.32 + Math.sin(time * 0.2) * 0.04);
      ctx.strokeStyle = rgba(accent, 0.36 + pulse * 0.1);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.65, r * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.18);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.82, r * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawFarReeds(theme: WorldTheme, camX: number, camY: number, baseY: number, parallax: number, time: number): void {
    const ctx = this.ctx;
    const period = 120;
    const off = mod(camX * parallax, period);
    const y0 = baseY + 90 + (90 - camY) * 0.05;
    ctx.save();
    ctx.strokeStyle = rgba(theme.far, 0.72);
    for (let i = -1; i < VIEW_W / period + 2; i++) {
      const x = i * period - off;
      for (let k = 0; k < 5; k++) {
        const rx = x + k * 26 + hash(i * 7 + k) * 18;
        const rh = 100 + hash(i * 3 + k + 5) * 110;
        ctx.lineWidth = 4 - k * 0.4;
        ctx.beginPath();
        ctx.moveTo(rx, y0);
        ctx.quadraticCurveTo(rx + 14, y0 - rh * 0.55, rx - 10 + Math.sin(time * 0.8 + i + k) * 16, y0 - rh);
        ctx.stroke();
        // Cattail.
        ctx.fillStyle = rgba(theme.far, 0.8);
        ctx.beginPath();
        ctx.ellipse(rx - 10 + Math.sin(time * 0.8 + i + k) * 16, y0 - rh, 5, 17, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawWaterShimmer(theme: WorldTheme, camX: number, camY: number, y0: number, time: number, beat: number): void {
    const ctx = this.ctx;
    const startY = y0 + (90 - camY) * 0.03;
    ctx.save();
    const water = ctx.createLinearGradient(0, startY, 0, VIEW_H);
    water.addColorStop(0, rgba(theme.mid, 0.55));
    water.addColorStop(1, rgba(theme.ink, 0.9));
    ctx.fillStyle = water;
    ctx.fillRect(0, startY, VIEW_W, VIEW_H - startY + 10);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 22; i++) {
      const y = startY + 8 + i * 8.5;
      const x = mod(hash(i * 2.3) * VIEW_W - camX * 0.14 + Math.sin(time * 0.7 + i) * 40, VIEW_W + 240) - 120;
      const w = 70 + hash(i + 4) * 160 + Math.sin(beat * Math.PI + i) * 18;
      ctx.strokeStyle = rgba(theme.accent, 0.08 + 0.1 * hash(i + 9));
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.quadraticCurveTo(x, y - 3, x + w / 2, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawLightningBugs(theme: WorldTheme, camX: number, time: number, horizon: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const x = mod(hash(i * 5.3) * VIEW_W + Math.sin(time * (0.3 + hash(i) * 0.4) + i) * 70 - camX * 0.18, VIEW_W + 40) - 20;
      const y = horizon - 40 - hash(i * 2.1) * 190 + Math.sin(time * 0.9 + i * 2) * 22;
      const a = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(time * 2.4 + i * 4.1));
      const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
      g.addColorStop(0, rgba('#fff7ba', a * 0.9));
      g.addColorStop(0.35, rgba(theme.accent2, a * 0.5));
      g.addColorStop(1, rgba(theme.accent2, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawHangingOrb(theme: WorldTheme, x: number, y: number, r: number, pulse: number, time: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = rgba(theme.accent, 0.25);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, -20);
    ctx.lineTo(x, y - r);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 3.6);
    halo.addColorStop(0, rgba(theme.accent, 0.4 + pulse * 0.14));
    halo.addColorStop(0.4, rgba(theme.accent, 0.12));
    halo.addColorStop(1, rgba(theme.accent, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const orb = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r);
    orb.addColorStop(0, '#fff9e8');
    orb.addColorStop(0.5, theme.accent);
    orb.addColorStop(1, theme.accent2);
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(x, y + Math.sin(time * 0.8) * 5, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(theme.glow, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + Math.sin(time * 0.8) * 5, r + 14 + pulse * 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawFloatingBooks(theme: WorldTheme, camX: number, camY: number, time: number, parallax: number): void {
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < 15; i++) {
      const span = 1700;
      const bx = mod(hash(i * 3.7 + 2) * span - camX * parallax + time * (5 + hash(i) * 8), span) - 150;
      const by = 170 + hash(i * 5.1 + 3) * 270 + Math.sin(time * 0.8 + i * 1.7) * 16 - (camY - 90) * 0.04;
      const rot = Math.sin(time * 0.5 + i) * 0.25 - 0.15;
      const s = 0.8 + hash(i + 9) * 0.7;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rot);
      ctx.scale(s, s);
      // Cover.
      ctx.fillStyle = rgba(i % 3 === 0 ? theme.accent : i % 3 === 1 ? theme.mid : theme.stoneEdge, 0.75);
      roundRect(ctx, -22, -15, 44, 30, 3);
      ctx.fill();
      // Pages.
      ctx.fillStyle = rgba(theme.stoneLight, 0.8);
      roundRect(ctx, -18, -11, 38, 22, 2);
      ctx.fill();
      ctx.strokeStyle = rgba(theme.ink, 0.3);
      ctx.lineWidth = 1;
      for (let l = 0; l < 3; l++) {
        ctx.beginPath();
        ctx.moveTo(-12, -5 + l * 5);
        ctx.lineTo(13, -5 + l * 5);
        ctx.stroke();
      }
      ctx.fillStyle = rgba(theme.ink, 0.85);
      ctx.fillRect(-22, -15, 5, 30);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawPaperSheets(theme: WorldTheme, camX: number, camY: number, time: number): void {
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const span = 1500;
      const x = mod(hash(i * 7.7 + 1) * span - camX * 0.34 + time * (16 + hash(i) * 12), span) - 80;
      const y = 90 + hash(i * 4.2 + 2) * 430 + Math.sin(time * 1.1 + i) * 20 - (camY - 90) * 0.08;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * (0.3 + hash(i) * 0.5) + i);
      ctx.fillStyle = rgba(theme.stoneLight, 0.34);
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(9, -7);
      ctx.lineTo(8, 6);
      ctx.lineTo(-8, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawClockFace(theme: WorldTheme, x: number, y: number, r: number, time: number, pulse: number, beat: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.85;
    const halo = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.9);
    halo.addColorStop(0, rgba(theme.accent, 0.22 + pulse * 0.12));
    halo.addColorStop(0.6, rgba(theme.accent2, 0.08));
    halo.addColorStop(1, rgba(theme.accent2, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Glass disc.
    const disc = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 4, x, y, r);
    disc.addColorStop(0, rgba(theme.stoneLight, 0.16));
    disc.addColorStop(0.7, rgba(theme.mid, 0.22));
    disc.addColorStop(1, rgba(theme.ink, 0.36));
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(theme.accent, 0.5 + pulse * 0.2);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = rgba(theme.stoneLight, 0.28);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r - 14, 0, Math.PI * 2);
    ctx.stroke();

    // Roman-style ticks.
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const long = i % 5 === 0;
      const r1 = r - (long ? 28 : 14);
      const r2 = r - 6;
      ctx.strokeStyle = rgba(long ? theme.glow : theme.stoneLight, long ? 0.7 : 0.28);
      ctx.lineWidth = long ? 3 : 1.2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
      ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
      ctx.stroke();
    }
    // Hands: one follows real time, the other pulses with the beat.
    const hAngle = time * 0.06 - 1.2;
    const mAngle = beat * 0.52 - 0.6;
    const hand = (angle: number, len: number, width: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(angle) * 12, y - Math.sin(angle) * 12);
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      ctx.stroke();
    };
    hand(hAngle, r * 0.5, 5, rgba(theme.glow, 0.78));
    hand(mAngle, r * 0.76, 3, rgba(theme.accent2, 0.9));
    ctx.fillStyle = rgba(theme.stoneLight, 0.9);
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawGear(cx: number, cy: number, r: number, teeth: number, angle: number, color: string, alpha: number, stroke: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = rgba(color, alpha);
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.35) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.85) / teeth) * Math.PI * 2;
      const ro = r;
      const ri = r * 0.82;
      ctx.lineTo(Math.cos(a0) * ri, Math.sin(a0) * ri);
      ctx.lineTo(Math.cos(a1) * ro, Math.sin(a1) * ro);
      ctx.lineTo(Math.cos(a2) * ro, Math.sin(a2) * ro);
      ctx.lineTo(Math.cos(a3) * ri, Math.sin(a3) * ri);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(stroke, alpha * 0.8);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Inner ring and spokes.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.16, r * 0.09, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = rgba(stroke, alpha);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawGears(theme: WorldTheme, camX: number, camY: number, time: number, parallax: number, foreground = false): void {
    const span = 1500;
    const specs = foreground
      ? [
          { x: 300, y: 560, r: 150, teeth: 14, dir: -1, seed: 1.3 },
          { x: 1180, y: 590, r: 110, teeth: 11, dir: 1, seed: 4.2 },
        ]
      : [
          { x: 180, y: 250, r: 95, teeth: 12, dir: 1, seed: 2.2 },
          { x: 610, y: 150, r: 64, teeth: 10, dir: -1, seed: 5.8 },
          { x: 1220, y: 300, r: 120, teeth: 14, dir: 1, seed: 8.4 },
        ];
    for (const g of specs) {
      const x = mod(g.x - camX * parallax + g.seed * 91, span) - 200;
      const y = g.y - (camY - 90) * parallax * 0.25;
      const alpha = foreground ? 0.34 : 0.42;
      this.drawGear(x, y, g.r, g.teeth, time * 0.12 * g.dir + g.seed, foreground ? theme.ink : theme.far, alpha, foreground ? theme.accent : theme.accent);
    }
  }

  private drawEclipse(x: number, y: number, r: number, theme: WorldTheme, pulse: number, time: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const corona = ctx.createRadialGradient(x, y, r * 0.82, x, y, r * 2.25);
    corona.addColorStop(0, rgba('#fff0c0', 0.95));
    corona.addColorStop(0.26, rgba(theme.accent, 0.62 + pulse * 0.14));
    corona.addColorStop(0.55, rgba(theme.accent2, 0.2));
    corona.addColorStop(1, rgba(theme.accent2, 0));
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.25, 0, Math.PI * 2);
    ctx.fill();
    // Rays.
    ctx.strokeStyle = rgba(theme.accent, 0.22 + pulse * 0.12);
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + time * 0.05;
      const r1 = r * 1.16;
      const r2 = r * (1.42 + (i % 3) * 0.18 + pulse * 0.07);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
      ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
    // Dark disc with a diamond ring.
    ctx.fillStyle = '#05040b';
    ctx.beginPath();
    ctx.arc(x, y, r * (1 + pulse * 0.012), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffe9a8', 0.95);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba(theme.accent2, 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.55, r * 0.42, -0.22, 0, Math.PI * 2);
    ctx.stroke();
    // Bright diamond at the top right of the disc.
    const dx = x + Math.cos(-0.62) * r * 1.02;
    const dy = y + Math.sin(-0.62) * r * 1.02;
    ctx.fillStyle = '#fff9e3';
    ctx.beginPath();
    ctx.moveTo(dx, dy - 16 - pulse * 4);
    ctx.lineTo(dx + 10, dy);
    ctx.lineTo(dx, dy + 16 + pulse * 4);
    ctx.lineTo(dx - 10, dy);
    ctx.closePath();
    ctx.fill();
  }

  private drawObsidianPillars(theme: WorldTheme, camX: number, camY: number, baseY: number, parallax: number): void {
    const ctx = this.ctx;
    const period = 460;
    const off = mod(camX * parallax, period);
    const y0 = baseY + 120 + (90 - camY) * 0.06;
    ctx.save();
    for (let i = -1; i < VIEW_W / period + 2; i++) {
      const x = i * period - off;
      const seed = i + Math.floor(camX * parallax / period) + 31;
      const h = 190 + hash(seed * 1.7) * 160;
      for (let p = 0; p < 3; p++) {
        const px = x + p * 86 + hash(seed + p) * 30;
        const ph = h * (0.6 + hash(seed + p * 3) * 0.5);
        const w = 24 + hash(seed + p * 7) * 22;
        const grad = ctx.createLinearGradient(px, y0 - ph, px + w, y0);
        grad.addColorStop(0, rgba(theme.mid, 0.76));
        grad.addColorStop(0.55, rgba(theme.far, 0.7));
        grad.addColorStop(1, rgba(theme.ink, 0.9));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(px, y0);
        ctx.lineTo(px + 6, y0 - ph * 0.86);
        ctx.lineTo(px + w * 0.5, y0 - ph);
        ctx.lineTo(px + w - 4, y0 - ph * 0.82);
        ctx.lineTo(px + w, y0);
        ctx.closePath();
        ctx.fill();
        // A molten vein.
        ctx.strokeStyle = rgba(theme.accent, 0.3 + hash(seed + p + 4) * 0.2);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px + w * 0.5, y0 - ph + 14);
        ctx.lineTo(px + w * 0.4, y0 - ph * 0.6);
        ctx.lineTo(px + w * 0.56, y0 - ph * 0.3);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawEmbers(theme: WorldTheme, camX: number, time: number, beat: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) {
      const x = mod(hash(i * 3.9) * VIEW_W - camX * 0.08 + Math.sin(time * 0.6 + i) * 34, VIEW_W + 40) - 20;
      const y = mod(VIEW_H - hash(i * 7.1) * VIEW_H - time * (14 + hash(i) * 22) * (0.7 + (beat % 1) * 0.1), VIEW_H + 40) - 20;
      const a = 0.25 + 0.5 * hash(i + 5);
      ctx.fillStyle = rgba(i % 3 === 0 ? theme.accent : theme.accent2, a);
      ctx.beginPath();
      ctx.arc(x, y, 1 + hash(i + 2) * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ──────────────────────────────────────────────────────────── world drawing

  private drawDecorLayer(level: Level, theme: WorldTheme, beat: number): void {
    const ctx = this.ctx;
    // Distant floating arches behind the playfield, anchored to the level rhythm.
    const pulse = Math.pow(1 - mod(beat, 1), 3);
    ctx.save();
    for (let b = 0; b < level.lengthBeats + 6; b += 8) {
      const mb = level.mirrored ? level.lengthBeats - b : b;
      const x = level.startX + mb * level.beatPx + 30;
      if (x < this.cameraX - 250 || x > this.cameraX + VIEW_W + 250) continue;
      const y = 170 + Math.sin(b * 1.7 + level.world) * 50 - (this.cameraY - 90) * 0.18;
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = theme.mid;
      ctx.beginPath();
      ctx.ellipse(x, y, 110, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = theme.near;
      roundRect(ctx, x - 60, y - 12, 120, 14, 4);
      ctx.fill();
      ctx.strokeStyle = rgba(theme.accent, 0.45 + pulse * 0.2);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 48, y - 11);
      ctx.lineTo(x + 48, y - 11);
      ctx.stroke();
      // Hanging dust.
      for (let k = 0; k < 3; k++) {
        const dx = x - 34 + k * 34;
        const dh = 20 + hash(b + k) * 32;
        ctx.strokeStyle = rgba(theme.accent, 0.18);
        ctx.beginPath();
        ctx.moveTo(dx, y + 2);
        ctx.lineTo(dx, y + 2 + dh + Math.sin(this.time * 1.2 + b + k) * 4);
        ctx.stroke();
        ctx.fillStyle = rgba(theme.glow, 0.5 + pulse * 0.3);
        ctx.beginPath();
        ctx.arc(dx, y + 2 + dh + Math.sin(this.time * 1.2 + b + k) * 4, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawGravityAndUpdrafts(state: RunState, theme: WorldTheme, look: RenderLook, beat: number): void {
    const ctx = this.ctx;
    const level = state.level;
    // Gravity tide bands.
    for (const z of level.gravityZones) {
      if (z.x + z.w < this.cameraX - 60 || z.x > this.cameraX + VIEW_W + 60) continue;
      const top = z.y;
      const bottom = GROUND_Y + 10;
      ctx.save();
      const g = ctx.createLinearGradient(0, top, 0, bottom);
      g.addColorStop(0, rgba(look.paletteAccent, 0.2));
      g.addColorStop(0.55, rgba(look.paletteAccent, 0.07));
      g.addColorStop(1, rgba(look.paletteAccent, 0.2));
      ctx.fillStyle = g;
      ctx.fillRect(z.x, top, z.w, bottom - top);
      // Vertical edges.
      ctx.strokeStyle = rgba(look.paletteGlow, 0.45);
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 12]);
      ctx.lineDashOffset = -this.time * 40;
      ctx.beginPath();
      ctx.moveTo(z.x, top);
      ctx.lineTo(z.x, bottom);
      ctx.moveTo(z.x + z.w, top);
      ctx.lineTo(z.x + z.w, bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      // Rising motes.
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 26; i++) {
        const mx = z.x + hash(i * 3.1 + z.x) * z.w;
        const my = bottom - mod(hash(i * 7.3 + z.x) * (bottom - top) + this.time * (90 + hash(i) * 60), bottom - top);
        ctx.fillStyle = rgba(look.paletteGlow, 0.5 + 0.3 * Math.sin(this.time * 2 + i));
        ctx.beginPath();
        ctx.ellipse(mx, my, 1.8, 5 + hash(i + 2) * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // Updrafts.
    for (const u of level.updrafts) {
      if (u.x + u.w < this.cameraX - 80 || u.x > this.cameraX + VIEW_W + 80) continue;
      ctx.save();
      const g = ctx.createLinearGradient(0, u.y + u.h, 0, u.y);
      g.addColorStop(0, rgba(look.paletteAccent, 0.02));
      g.addColorStop(0.5, rgba(look.paletteAccent, 0.12));
      g.addColorStop(1, rgba(look.paletteGlow, 0.02));
      ctx.fillStyle = g;
      ctx.fillRect(u.x, u.y, u.w, u.h);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(look.paletteGlow, 0.35);
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const sx = u.x + 16 + hash(i * 2.7 + u.x) * (u.w - 32);
        const phase = mod(hash(i * 5.1 + u.x) + this.time * (0.35 + hash(i) * 0.3), 1);
        const sy = u.y + u.h - phase * u.h;
        const len = 26 + hash(i + 3) * 34;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.7;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + 8, sy - len * 0.5, sx + Math.sin(this.time * 2 + i) * 8, sy - len);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawFinishGate(level: Level, state: RunState, theme: WorldTheme, look: RenderLook, beat: number): void {
    const x = level.finishX;
    if (x < this.cameraX - 180 || x > this.cameraX + VIEW_W + 240) return;
    const ctx = this.ctx;
    const pulse = Math.pow(1 - mod(beat, 1), 2.5);
    ctx.save();
    // Light curtain.
    ctx.globalCompositeOperation = 'lighter';
    const curtain = ctx.createLinearGradient(x - 70, 0, x + 70, 0);
    curtain.addColorStop(0, rgba(look.paletteAccent, 0));
    curtain.addColorStop(0.5, rgba(look.paletteGlow, 0.28 + pulse * 0.12));
    curtain.addColorStop(1, rgba(look.paletteAccent, 0));
    ctx.fillStyle = curtain;
    ctx.fillRect(x - 70, GROUND_Y - 240, 140, 240);
    for (let i = 0; i < 9; i++) {
      const yy = GROUND_Y - 228 + i * 24;
      const ww = 44 + Math.sin(this.time * 2 + i) * 10;
      ctx.fillStyle = rgba(i % 2 === 0 ? look.paletteAccent : look.paletteGlow, 0.24 + pulse * 0.18);
      ctx.beginPath();
      ctx.ellipse(x, yy, ww, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // Pillars.
    for (const side of [-1, 1]) {
      const px = x + side * 76;
      const grad = ctx.createLinearGradient(px - 12, 0, px + 12, 0);
      grad.addColorStop(0, theme.ink);
      grad.addColorStop(0.5, theme.stone);
      grad.addColorStop(1, theme.near);
      ctx.fillStyle = grad;
      roundRect(ctx, px - 12, GROUND_Y - 248, 24, 248, 5);
      ctx.fill();
      ctx.fillStyle = rgba(look.paletteAccent, 0.85);
      roundRect(ctx, px - 16, GROUND_Y - 258, 32, 12, 4);
      ctx.fill();
      ctx.fillStyle = theme.stoneEdge;
      roundRect(ctx, px - 16, GROUND_Y - 10, 32, 10, 3);
      ctx.fill();
      // A small star finial.
      ctx.fillStyle = rgba(look.paletteGlow, 0.9);
      ctx.beginPath();
      ctx.arc(px, GROUND_Y - 268 - pulse * 4, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Arch beam.
    ctx.strokeStyle = rgba(look.paletteAccent, 0.9);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 76, GROUND_Y - 252);
    ctx.quadraticCurveTo(x, GROUND_Y - 322 - pulse * 5, x + 76, GROUND_Y - 252);
    ctx.stroke();
    ctx.strokeStyle = rgba(theme.stoneLight, 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 76, GROUND_Y - 258);
    ctx.quadraticCurveTo(x, GROUND_Y - 330 - pulse * 5, x + 76, GROUND_Y - 258);
    ctx.stroke();
    ctx.fillStyle = '#fff7de';
    ctx.beginPath();
    ctx.arc(x, GROUND_Y - 312 - pulse * 5, 7 + pulse * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    void state;
  }

  private drawCheckpoint(state: RunState, theme: WorldTheme, look: RenderLook, beat: number): void {
    const cp = state.level.checkpoint;
    if (!cp) return;
    if (cp.x < this.cameraX - 100 || cp.x > this.cameraX + VIEW_W + 100) return;
    const ctx = this.ctx;
    const active = state.checkpointReached;
    const pulse = Math.pow(1 - mod(beat, 1), 3);
    ctx.save();
    ctx.translate(cp.x + 16, cp.feetY);
    // Obelisk.
    const grad = ctx.createLinearGradient(-10, -120, 12, 0);
    grad.addColorStop(0, active ? theme.stoneLight : theme.mid);
    grad.addColorStop(1, active ? theme.stoneEdge : theme.near);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-7, -98);
    ctx.lineTo(0, -118);
    ctx.lineTo(7, -98);
    ctx.lineTo(10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(active ? look.paletteAccent : theme.accent, active ? 0.9 : 0.3);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Floating diamond.
    ctx.globalCompositeOperation = 'lighter';
    const fy = -142 + Math.sin(this.time * 2.1) * 5;
    const g = ctx.createRadialGradient(0, fy, 0, 0, fy, active ? 42 : 20);
    g.addColorStop(0, rgba(look.paletteGlow, active ? 0.7 + pulse * 0.2 : 0.18));
    g.addColorStop(1, rgba(look.paletteAccent, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, fy, active ? 42 : 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = active ? rgba(look.paletteGlow, 0.95) : rgba(theme.stone, 0.35);
    ctx.beginPath();
    ctx.moveTo(0, fy - 11);
    ctx.lineTo(7, fy);
    ctx.lineTo(0, fy + 11);
    ctx.lineTo(-7, fy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawSolids(state: RunState, theme: WorldTheme, look: RenderLook, beat: number): void {
    const ctx = this.ctx;
    const level = state.level;
    const viewL = this.cameraX - 80;
    const viewR = this.cameraX + VIEW_W + 80;
    const pulse = Math.pow(1 - mod(beat, 1), 3);
    const xBeatCam = (this.cameraX + VIEW_W * 0.42 - level.startX) / level.beatPx;

    for (const s of level.solids) {
      if (s.x + s.w < viewL || s.x > viewR) continue;
      if (s.phase !== undefined && s.phase !== state.player.phase) {
        // Ghost outline of the other reality.
        ctx.save();
        ctx.globalAlpha = 0.13;
        ctx.strokeStyle = rgba(theme.accent, 0.8);
        ctx.setLineDash([7, 9]);
        ctx.lineWidth = 1.5;
        roundRect(ctx, s.x, s.y, s.w, Math.min(s.h, 30), 6);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      if (s.kind === 'ground') {
        // Body gradient.
        const g = ctx.createLinearGradient(0, s.y, 0, s.y + Math.min(s.h, 230));
        g.addColorStop(0, rgba(theme.near, 0.98));
        g.addColorStop(0.22, rgba(theme.ink, 0.97));
        g.addColorStop(1, rgba(theme.ink, 1));
        ctx.fillStyle = g;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        // Inlaid arches inside the floor.
        const startTile = Math.ceil((Math.max(s.x, viewL) - s.x - 55) / 110) * 110 + s.x;
        for (let tx = startTile; tx < Math.min(s.x + s.w, viewR) - 40; tx += 110) {
          ctx.strokeStyle = rgba(theme.stoneEdge, 0.16);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx + 55, s.y + 58, 38, Math.PI, 0, true);
          ctx.stroke();
          ctx.strokeStyle = rgba(theme.accent, 0.1 + pulse * 0.05);
          ctx.beginPath();
          ctx.arc(tx + 55, s.y + 58, 26, Math.PI, 0, true);
          ctx.stroke();
          ctx.fillStyle = rgba(theme.accent, 0.28);
          ctx.beginPath();
          ctx.arc(tx + 55, s.y + 20, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        // Top stone band.
        const top = ctx.createLinearGradient(0, s.y, 0, s.y + 20);
        top.addColorStop(0, theme.stoneLight);
        top.addColorStop(0.35, theme.stone);
        top.addColorStop(0.8, theme.stoneEdge);
        top.addColorStop(1, rgba(theme.ink, 0.95));
        ctx.fillStyle = top;
        ctx.fillRect(s.x, s.y, s.w, 20);
        ctx.fillStyle = rgba(theme.glow, 0.72 + pulse * 0.2);
        ctx.fillRect(s.x, s.y, s.w, 2.2);
        // Small joints on the top slab.
        ctx.fillStyle = rgba(theme.ink, 0.28);
        const jStart = Math.ceil((Math.max(s.x, viewL) - s.x - 40) / 80) * 80 + s.x;
        for (let jx = jStart; jx < Math.min(s.x + s.w, viewR) - 10; jx += 80) {
          ctx.fillRect(jx, s.y + 2, 1.5, 16);
        }
        // Soft motes rising off the floor.
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < Math.min(10, Math.ceil(s.w / 160)); i++) {
          const bx = mod(hash(i * 3.3 + s.x) * s.w + s.x + this.time * 6, s.w) + Math.min(Math.max(viewL, s.x), viewR) - Math.min(0, 0);
          const x = clamp(bx, s.x, s.x + s.w);
          const yy = s.y - 6 - mod(hash(i + 2) * 46 + this.time * (10 + hash(i) * 10), 46);
          ctx.fillStyle = rgba(theme.glow, 0.22 + pulse * 0.15);
          ctx.beginPath();
          ctx.arc(x, yy, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (s.kind === 'souffle') {
        const xb = state.options.mode === 'endless' || state.options.mode === 'daily' ? xBeatCam : undefined;
        const a = s.temp ? (s.temp.xSyncBeat !== undefined ? tempAlpha(s.temp, beat, xb ?? xBeatCam) : tempAlpha(s.temp, beat)) : 1;
        const active = a > 0.02;
        ctx.save();
        // Ghost always visible so the player can read the rhythm.
        ctx.strokeStyle = rgba(look.paletteAccent, 0.18 + pulse * 0.12);
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 10]);
        ctx.lineDashOffset = -this.time * 24;
        roundRect(ctx, s.x, s.y + 2, s.w, 16, 8);
        ctx.stroke();
        ctx.setLineDash([]);
        if (active) {
          ctx.globalAlpha = 0.88 * a;
          const grad = ctx.createLinearGradient(0, s.y, 0, s.y + 26);
          grad.addColorStop(0, rgba(look.paletteGlow, 0.96));
          grad.addColorStop(0.35, rgba(look.paletteAccent, 0.9));
          grad.addColorStop(1, rgba(look.paletteAccent2, 0.25));
          ctx.fillStyle = grad;
          roundRect(ctx, s.x, s.y, s.w, 22, 10);
          ctx.fill();
          ctx.fillStyle = rgba('#ffffff', 0.5);
          roundRect(ctx, s.x + 8, s.y + 2, Math.max(0, s.w - 16), 3, 2);
          ctx.fill();
          // Feather scales.
          ctx.strokeStyle = rgba('#ffffff', 0.36);
          ctx.lineWidth = 1.2;
          const count = Math.max(2, Math.floor(s.w / 34));
          for (let i = 0; i < count; i++) {
            const fx = s.x + ((i + 0.5) / count) * s.w;
            ctx.beginPath();
            ctx.arc(fx, s.y + 17, 12, Math.PI * 1.08, Math.PI * 1.92);
            ctx.stroke();
          }
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 5; i++) {
            const fx = s.x + hash(i * 3.1 + s.x) * s.w;
            const fy = s.y - 6 - mod(this.time * 26 + hash(i) * 30, 30);
            ctx.fillStyle = rgba(look.paletteGlow, 0.4 * a);
            ctx.beginPath();
            ctx.arc(fx, fy, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      } else {
        // Solid slab.
        const grad = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
        grad.addColorStop(0, theme.stoneLight);
        grad.addColorStop(0.32, theme.stone);
        grad.addColorStop(0.7, theme.stoneEdge);
        grad.addColorStop(1, theme.near);
        ctx.fillStyle = grad;
        roundRect(ctx, s.x, s.y, s.w, s.h, 8);
        ctx.fill();
        ctx.fillStyle = rgba(theme.ink, 0.38);
        roundRect(ctx, s.x + 4, s.y + s.h - 9, s.w - 8, 6, 3);
        ctx.fill();
        ctx.fillStyle = rgba(theme.glow, 0.78 + pulse * 0.18);
        roundRect(ctx, s.x + 8, s.y + 1, Math.max(0, s.w - 16), 2.4, 2);
        ctx.fill();
        // Keystone ornaments.
        ctx.fillStyle = rgba(theme.accent, 0.55);
        ctx.beginPath();
        ctx.moveTo(s.x + s.w / 2 - 7, s.y + 10);
        ctx.lineTo(s.x + s.w / 2, s.y + 5);
        ctx.lineTo(s.x + s.w / 2 + 7, s.y + 10);
        ctx.lineTo(s.x + s.w / 2, s.y + 15);
        ctx.closePath();
        ctx.fill();
        // Small hanging drops.
        for (let i = 0; i < 3; i++) {
          const dx = s.x + ((i + 1) / 4) * s.w;
          const len = 10 + hash(i + s.x) * 22;
          ctx.strokeStyle = rgba(theme.accent, 0.24);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(dx, s.y + s.h);
          ctx.lineTo(dx, s.y + s.h + len + Math.sin(this.time * 1.5 + i) * 3);
          ctx.stroke();
          ctx.fillStyle = rgba(theme.glow, 0.65);
          ctx.beginPath();
          ctx.arc(dx, s.y + s.h + len + Math.sin(this.time * 1.5 + i) * 3, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  private drawThorn(theme: WorldTheme, look: RenderLook, hz: { x: number; y: number; w: number; h: number; dir?: string; phase?: Phase }, beat: number): void {
    const ctx = this.ctx;
    const pulse = Math.pow(1 - mod(beat + (hz.phase ?? 0) * 0.5, 1), 2.2);
    const danger = hz.phase !== undefined ? '#ff7ab5' : theme.danger;
    const tall = hz.h > hz.w * 1.4;
    ctx.save();
    ctx.translate(hz.x, hz.y);
    const flip = hz.dir === 'down' ? -1 : 1;
    if (flip < 0) {
      ctx.translate(0, hz.h);
      ctx.scale(1, -1);
    }
    // Local coords: base at y=0, spikes extend up to -h.
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createLinearGradient(0, 0, 0, -hz.h);
    glow.addColorStop(0, rgba(danger, 0.32 + pulse * 0.16));
    glow.addColorStop(1, rgba(danger, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(-hz.w * 0.7, -hz.h - 16, hz.w * 1.4, hz.h + 24);
    ctx.globalCompositeOperation = 'source-over';

    const grad = ctx.createLinearGradient(0, 0, 0, -hz.h);
    grad.addColorStop(0, rgba(danger, 0.98));
    grad.addColorStop(0.55, rgba(theme.accent2, 0.92));
    grad.addColorStop(1, rgba(theme.glow, 0.95));
    if (!tall) {
      const n = 3;
      for (let i = 0; i < n; i++) {
        const cx = ((i + 0.5) / n) * hz.w;
        const half = hz.w / n / 2 + 1;
        const tipH = hz.h * (i === 1 ? 1.04 : 0.84);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(cx - half, 0);
        ctx.quadraticCurveTo(cx - half * 0.45, -tipH * 0.55, cx, -tipH);
        ctx.quadraticCurveTo(cx + half * 0.4, -tipH * 0.5, cx + half, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgba('#ffffff', 0.45);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - 2, -2);
        ctx.lineTo(cx, -tipH * 0.82);
        ctx.stroke();
      }
      // Dark base.
      ctx.fillStyle = rgba(theme.ink, 0.75);
      roundRect(ctx, 2, -3, hz.w - 4, 6, 3);
      ctx.fill();
    } else {
      // A tall crystal lattice: an otherworldly "Voile" thicket.
      const cols = Math.max(2, Math.round(hz.w / 20));
      const rows = Math.max(2, Math.round(hz.h / 26));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const sx = ((c + 0.5) / cols) * hz.w + ((r % 2 ? 1 : -1) * hz.w) / cols / 4;
          const sy = -r * (hz.h / rows) - 2;
          const sh = (hz.h / rows) * 1.35;
          const sw = (hz.w / cols) * 0.72;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(sx, sy - sh);
          ctx.lineTo(sx + sw * 0.5, sy - sh * 0.45);
          ctx.lineTo(sx, sy);
          ctx.lineTo(sx - sw * 0.5, sy - sh * 0.45);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = rgba('#ffffff', 0.24);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      // Phase rune floating beside the gate.
      ctx.fillStyle = rgba('#ffffff', 0.8);
      ctx.beginPath();
      ctx.arc(hz.w / 2, -hz.h * 0.5, 9 + pulse * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(theme.ink, 0.9);
      ctx.font = `700 ${Math.round(11)}px "Outfit", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hz.phase === 0 ? '0' : '1', hz.w / 2, -hz.h * 0.5 + 0.5);
    }
    ctx.restore();
    void look;
  }

  private drawHazards(state: RunState, theme: WorldTheme, look: RenderLook, beat: number): void {
    const ctx = this.ctx;
    const viewL = this.cameraX - 120;
    const viewR = this.cameraX + VIEW_W + 120;
    const pulse = Math.pow(1 - mod(beat, 1), 2.2);
    for (const h of state.level.hazards) {
      if (h.x + h.w < viewL || h.x > viewR) continue;
      if (h.kind === 'thorn') {
        this.drawThorn(theme, look, h, beat);
      } else {
        const cx = h.x + h.w / 2;
        let cy = h.y + h.h / 2;
        if (h.bob) cy += h.bob.amp * Math.sin((Math.PI * 2 * beat) / h.bob.periodBeats + h.bob.offsetBeats);
        const r = h.w / 2;
        const danger = h.phase !== undefined ? '#ff7ab5' : theme.danger;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(beat * 0.7);
        ctx.globalCompositeOperation = 'lighter';
        const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.4);
        halo.addColorStop(0, rgba(danger, 0.38 + pulse * 0.14));
        halo.addColorStop(1, rgba(danger, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        // Four blade petals.
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i / 4) * Math.PI * 2);
          ctx.fillStyle = rgba(danger, 0.86);
          ctx.beginPath();
          ctx.moveTo(0, -r * 1.9);
          ctx.lineTo(r * 0.5, -r * 0.7);
          ctx.lineTo(0, -r * 0.2);
          ctx.lineTo(-r * 0.5, -r * 0.7);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        const orb = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
        orb.addColorStop(0, '#fff7ec');
        orb.addColorStop(0.45, theme.accent2);
        orb.addColorStop(1, danger);
        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(0, 0, r * (1 + pulse * 0.06), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rgba('#ffffff', 0.55);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawBlooms(state: RunState, theme: WorldTheme, beat: number): void {
    const ctx = this.ctx;
    const pulse = Math.pow(1 - mod(beat, 1), 2.5);
    for (const b of state.level.blooms) {
      if (b.x < this.cameraX - 80 || b.x > this.cameraX + VIEW_W + 80) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 46 + pulse * 8);
      halo.addColorStop(0, rgba(theme.accent2, 0.55 + pulse * 0.2));
      halo.addColorStop(0.5, rgba(theme.accent, 0.18));
      halo.addColorStop(1, rgba(theme.accent, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 46 + pulse * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      // Petals opening around the centre.
      const open = 0.55 + pulse * 0.25;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * open * 0.62;
        ctx.save();
        ctx.rotate(a + Math.PI / 2);
        const g = ctx.createLinearGradient(0, 0, 0, -28);
        g.addColorStop(0, rgba(theme.accent2, 0.92));
        g.addColorStop(1, rgba(theme.glow, 0.9));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-11, -14, 0, -30);
        ctx.quadraticCurveTo(11, -14, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgba('#ffffff', 0.4);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.arc(0, -2, 7.5 + pulse * 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Leaves under the flower.
      ctx.fillStyle = rgba(theme.mid, 0.85);
      ctx.beginPath();
      ctx.ellipse(-15, 8, 16, 6, 0.35, 0, Math.PI * 2);
      ctx.ellipse(15, 8, 16, 6, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawShards(state: RunState, theme: WorldTheme, look: RenderLook, beat: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < state.level.shards.length; i++) {
      if (state.shards[i]) continue;
      const s = state.level.shards[i];
      if (s.x < this.cameraX - 60 || s.x > this.cameraX + VIEW_W + 60) continue;
      const yy = s.y + Math.sin(this.time * 2.4 + i * 2.1) * 6;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 3 + i);
      ctx.save();
      ctx.translate(s.x, yy);
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 38 + pulse * 8);
      halo.addColorStop(0, rgba(theme.collect, 0.65));
      halo.addColorStop(0.4, rgba(look.paletteAccent, 0.2));
      halo.addColorStop(1, rgba(look.paletteAccent, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 38 + pulse * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.rotate(this.time * 1.2 + i);
      // Four-point star.
      const g = ctx.createLinearGradient(-16, -16, 16, 16);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, theme.collect);
      g.addColorStop(1, look.paletteAccent);
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const r = k % 2 === 0 ? 17 : 6.5;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba('#ffffff', 0.6);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  // ──────────────────────────────────────────────────────────── player & fx

  private updateAndDrawTrail(state: RunState, look: RenderLook, dt: number): void {
    const ctx = this.ctx;
    const p = state.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    if (!state.dead && !state.finished) {
      this.trailTimer += dt;
      while (this.trailTimer >= 0.022) {
        this.trailTimer -= 0.022;
        this.trail.push({ x: cx, y: cy, life: 0.62, max: 0.62 });
      }
    }
    for (const t of this.trail) t.life -= dt;
    this.trail = this.trail.filter((t) => t.life > 0);
    while (this.trail.length > 34) this.trail.shift();

    if (this.trail.length < 2) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const style = look.trailId;
    const n = this.trail.length;
    if (style === 'soie' || style === 'constellation') {
      ctx.lineCap = 'round';
      for (let i = 1; i < n; i++) {
        const a = this.trail[i - 1];
        const b = this.trail[i];
        const k = i / n;
        ctx.strokeStyle = rgba(i % 3 === 0 ? look.trailA : look.trailB, k * 0.5);
        ctx.lineWidth = 1 + k * 5.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + b.x) / 2 - (a.y - b.y) * 0.25, (a.y + b.y) / 2 + (a.x - b.x) * 0.25, b.x, b.y);
        ctx.stroke();
      }
      if (style === 'constellation') {
        ctx.fillStyle = rgba('#ffffff', 0.85);
        for (let i = 0; i < n; i += 4) {
          const t = this.trail[i];
          ctx.beginPath();
          ctx.arc(t.x, t.y, 2.2 * (i / n), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (style === 'or') {
      for (let i = 0; i < n; i += 2) {
        const t = this.trail[i];
        const k = i / n;
        ctx.fillStyle = rgba(i % 4 === 0 ? look.trailA : look.trailB, k * 0.6);
        ctx.beginPath();
        ctx.ellipse(t.x, t.y + Math.sin(this.time * 6 + i) * 8 * (1 - k), 2 + k * 2.4, 5 + k * 5, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'givre') {
      for (let i = 0; i < n; i += 2) {
        const t = this.trail[i];
        const k = i / n;
        const ang = Math.atan2(cy - t.y, cx - t.x) + Math.PI / 2;
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(ang + i * 0.3);
        ctx.fillStyle = rgba(i % 3 === 0 ? look.trailA : look.trailB, k * 0.55);
        ctx.beginPath();
        ctx.moveTo(0, -6 - k * 10);
        ctx.lineTo(3.5 + k * 3, 0);
        ctx.lineTo(0, 6 + k * 10);
        ctx.lineTo(-3.5 - k * 3, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Comet ribbon.
      for (let i = 0; i < n; i++) {
        const t = this.trail[i];
        const k = i / n;
        const r = 1.5 + k * 13;
        const g = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, r);
        g.addColorStop(0, rgba(i % 3 === 0 ? look.trailA : look.paletteGlow, k * 0.38));
        g.addColorStop(0.5, rgba(look.trailB, k * 0.22));
        g.addColorStop(1, rgba(look.trailB, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private spawn(x: number, y: number, count: number, color: string, opts: Partial<Particle> & { spread?: number; speed?: number; up?: number } = {}): void {
    const ctx = this.ctx;
    void ctx;
    count = this.reducedFx ? Math.ceil(count / 2) : count;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.speed ?? 160) * (0.35 + Math.random() * 0.85);
      const life = (opts.max ?? 0.6) * (0.6 + Math.random() * 0.7);
      const p: Particle = {
        x: x + (Math.random() - 0.5) * (opts.spread ?? 10),
        y: y + (Math.random() - 0.5) * (opts.spread ?? 10),
        px: 0,
        py: 0,
        vx: (opts.vx ?? 0) + Math.cos(a) * sp,
        vy: (opts.vy ?? 0) + Math.sin(a) * sp - (opts.up ?? 0),
        life,
        max: life,
        size: opts.size ?? 3,
        color: i % 3 === 1 ? opts.color ?? '#fff2c8' : i % 3 === 2 ? lookAccentOr(this.lastLook, color) : color,
        shape: opts.shape ?? 'dot',
        gravity: opts.gravity ?? 300,
        drag: opts.drag ?? 1.4,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * (opts.vr ?? 8),
      };
      if (this.particles.length > 420) this.particles.shift();
      this.particles.push(p);
    }
  }

  private updateAndDrawParticles(dt: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      p.px = p.x;
      p.py = p.y;
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.vx *= Math.exp(-p.drag * dt);
      p.vy *= Math.exp(-p.drag * 0.35 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const k = clamp(p.life / p.max, 0, 1);
      const a = Math.min(1, k * 1.6);
      ctx.fillStyle = rgba(p.color, a);
      ctx.strokeStyle = rgba(p.color, a);
      switch (p.shape) {
        case 'line':
          ctx.lineWidth = Math.max(0.8, p.size * 0.55);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
          ctx.stroke();
          break;
        case 'diamond':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 1.6);
          ctx.lineTo(p.size, 0);
          ctx.lineTo(0, p.size * 1.6);
          ctx.lineTo(-p.size, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          break;
        case 'petal':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.7, p.size * 0.75, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        case 'ring':
          ctx.lineWidth = Math.max(0.8, p.size * 0.35);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 + (1 - k) * 4), 0, Math.PI * 2);
          ctx.stroke();
          break;
        default:
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.5, p.size * (0.4 + k * 0.8)), 0, Math.PI * 2);
          ctx.fill();
      }
    }
    ctx.restore();
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  private drawPlayer(state: RunState, look: RenderLook, theme: WorldTheme): void {
    const ctx = this.ctx;
    const p = state.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    if (state.dead) return;
    if (state.options.invincible) {
      // Used by tests only; no visual.
    }

    const dashT = p.dashTimer > 0 ? p.dashTimer / 0.16 : 0;
    // Dash silhouette streak.
    if (dashT > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 4; i++) {
        const g = ctx.createLinearGradient(cx - p.dashDir * i * 36, cy, cx - p.dashDir * (i * 36 + 50), cy);
        g.addColorStop(0, rgba(look.paletteAccent, 0.3 - i * 0.05));
        g.addColorStop(1, rgba(look.paletteAccent, 0));
        ctx.strokeStyle = g;
        ctx.lineWidth = 10 - i * 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - p.dashDir * i * 26, cy - 6 + i * 4);
        ctx.lineTo(cx - p.dashDir * (i * 26 + 46), cy - 6 + i * 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Chrono runs leave ghost afterimages handled by particles; draw Lumen.
    ctx.save();
    const alpha = p.invuln > 0 ? 0.55 + 0.35 * Math.sin(this.time * 34) : 1;
    const tilt = clamp(p.vx / 1250, -0.28, 0.28) * (p.dashTimer > 0 ? 1.7 : 1) + (p.grounded ? Math.sin(p.anim) * 0.025 : 0);
    const grounded = p.grounded;
    const squashBase = p.squash;
    const airStretch = grounded ? 0 : clamp(Math.abs(p.vy) / 2600, 0, 0.16) * (p.vy * p.grav > 0 ? 1 : -1);
    drawLumenSprite(ctx, cx, cy, 1, look, {
      time: this.time,
      squash: squashBase + airStretch,
      tilt,
      grav: p.grav,
      phase: p.phase,
      dash: dashT,
      alpha,
      chrono: p.chronoActive,
      grounded,
      flap: p.airTime > 0 ? clamp(p.airTime * 1.8, 0, 1) : 0,
    });
    ctx.restore();

    // Active Chronostase crown ring.
    if (p.chronoActive) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(look.paletteGlow, 0.75);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 30 + Math.sin(this.time * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    void theme;
  }

  /** Emit particles and feedback for simulation events. Call every frame with drained events. */
  handleEvents(events: string[], state: RunState, look: RenderLook): SyncEventResult {
    const theme = themeForWorld(state.level.world);
    const p = state.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    // Continuous cosmetic particles.
    const wantEmit = this.emitTimer <= 0 && !state.dead && !state.finished;
    if (wantEmit) {
      this.emitTimer = 0.055;
      const vx = -clamp(p.vx, -400, 400) * 0.16;
      switch (look.particlesId) {
        case 'lucioles':
          this.spawn(cx + (Math.random() - 0.5) * 24, cy + (Math.random() - 0.5) * 24, 1, '#fff2a8', { speed: 26, max: 0.9, size: 2.2, gravity: -40, shape: 'dot', vx });
          break;
        case 'cristaux':
          this.spawn(cx + (Math.random() - 0.5) * 18, cy + 10, 1, Math.random() < 0.5 ? '#d6f5ff' : '#ff9dd6', { speed: 34, max: 0.65, size: 2.4, gravity: 440, shape: 'diamond', vx });
          break;
        case 'braises':
          this.spawn(cx + (Math.random() - 0.5) * 20, cy + 6, 1, Math.random() < 0.5 ? '#ffb347' : '#ff6a4d', { speed: 30, max: 0.7, size: 2.2, gravity: -120, shape: 'dot', vx });
          break;
        case 'confettis': {
          const cols = ['#ffd36a', '#ff7a8c', '#7ad7ff', '#fff3d6'];
          this.spawn(cx + (Math.random() - 0.5) * 24, cy - 4 + (Math.random() - 0.5) * 16, 1, cols[Math.floor(Math.random() * cols.length)], { speed: 40, max: 0.85, size: 3.2, gravity: 300, shape: 'petal', vx, vr: 9 });
          break;
        }
        case 'sablier':
          this.spawn(cx + (Math.random() - 0.5) * 18, cy + 8, 1, Math.random() < 0.5 ? '#ffe6a8' : '#ffb45a', { speed: 22, max: 0.9, size: 2.2, gravity: 260, shape: 'diamond', vx });
          break;
        default:
          this.spawn(cx - p.facing * 10, cy + 8, 1, theme.glow, { speed: 26, max: 0.5, size: 1.8, gravity: 50, shape: 'dot', vx });
      }
    }

    let shakeAdd = 0;
    let flashAdd = 0;
    let flashColor = look.paletteGlow;
    for (const ev of events) {
      switch (ev) {
        case 'jump':
          this.spawn(cx, p.y + p.h, 7, look.paletteGlow, { speed: 90, max: 0.36, size: 2.2, gravity: 160, spread: 18, up: 30 });
          break;
        case 'double':
          this.spawn(cx, cy, 12, look.paletteAccent, { speed: 150, max: 0.45, size: 2.6, gravity: 40, shape: 'petal', spread: 14 });
          this.spawn(cx, cy, 1, look.paletteGlow, { speed: 0, max: 0.34, size: 10, gravity: 0, shape: 'ring', spread: 0 });
          break;
        case 'dash':
          for (let i = 0; i < 12; i++) {
            this.spawn(cx, cy + (Math.random() - 0.5) * 26, 1, look.paletteAccent, { speed: 60, max: 0.34, size: 2.8, gravity: 0, shape: 'line', vx: -p.dashDir * (140 + Math.random() * 160), spread: 22 });
          }
          this.spawn(cx, cy, 1, look.paletteGlow, { speed: 0, max: 0.3, size: 10, gravity: 0, shape: 'ring', spread: 0 });
          shakeAdd = 5;
          break;
        case 'land':
          this.spawn(cx, p.y + p.h, 5, theme.stoneLight, { speed: 60, max: 0.3, size: 1.8, gravity: 120, spread: 16, up: 10 });
          break;
        case 'bloom':
          this.spawn(cx, p.y + p.h - 8, 16, theme.accent2, { speed: 210, max: 0.6, size: 3.2, gravity: 280, shape: 'petal', spread: 18 });
          this.spawn(cx, cy, 1, theme.glow, { speed: 0, max: 0.38, size: 12, gravity: 0, shape: 'ring', spread: 0 });
          shakeAdd = 3;
          break;
        case 'shard':
          this.spawn(cx, cy, 20, theme.collect, { speed: 210, max: 0.7, size: 2.6, gravity: 180, shape: 'diamond', spread: 8 });
          this.spawn(cx, cy, 1, '#fff7de', { speed: 0, max: 0.5, size: 14, gravity: 0, shape: 'ring', spread: 0 });
          flashAdd = 0.16;
          flashColor = theme.collect;
          break;
        case 'checkpoint':
          this.spawn(cx, cy, 14, look.paletteAccent, { speed: 130, max: 0.8, size: 2.4, gravity: -40, spread: 12 });
          break;
        case 'phase0':
        case 'phase1':
          this.spawn(cx, cy, 14, ev === 'phase1' ? look.paletteAccent : look.paletteAccent2, { speed: 170, max: 0.55, shape: 'diamond', size: 2.6, gravity: 0, spread: 20 });
          this.spawn(cx, cy, 1, look.paletteGlow, { speed: 0, max: 0.4, size: 12, gravity: 0, shape: 'ring', spread: 0 });
          flashAdd = 0.16;
          break;
        case 'phaseBlocked':
          this.spawn(cx, cy, 5, '#ff7ab5', { speed: 60, max: 0.3, size: 2, gravity: 0, shape: 'dot', spread: 10 });
          break;
        case 'gravityUp':
        case 'gravityDown':
          this.spawn(cx, cy, 16, look.paletteAccent, { speed: 150, max: 0.6, size: 2.4, gravity: ev === 'gravityUp' ? -260 : 260, shape: 'dot', spread: 22 });
          flashAdd = 0.1;
          break;
        case 'death':
          this.spawn(cx, cy, 30, look.paletteAccent, { speed: 320, max: 0.85, size: 3.6, gravity: 520, shape: 'diamond', spread: 16 });
          this.spawn(cx, cy, 14, '#fff2d8', { speed: 200, max: 0.5, size: 2.4, gravity: 200, shape: 'dot', spread: 8 });
          this.spawn(cx, cy, 1, theme.danger, { speed: 0, max: 0.55, size: 18, gravity: 0, shape: 'ring', spread: 0 });
          shakeAdd = 12;
          flashAdd = 0.5;
          flashColor = theme.danger;
          break;
        case 'rewrite':
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            this.spawn(cx, cy, 1, i % 2 ? look.paletteAccent : '#ffffff', { speed: 150 + Math.random() * 90, max: 0.4, size: 2.6, gravity: 0, shape: 'line', vx: -Math.cos(a) * 26, spread: 6 });
          }
          this.spawn(cx, cy, 1, look.paletteGlow, { speed: 0, max: 0.4, size: 14, gravity: 0, shape: 'ring', spread: 0 });
          flashAdd = 0.12;
          break;
        case 'erase':
          for (let i = 0; i < 18; i++) {
            this.spawn(cx + 20 + Math.random() * 150, cy + (Math.random() - 0.5) * 120, 1, i % 3 === 0 ? '#ffd36a' : '#2a1640', { speed: 120, max: 0.7, size: 3.4, gravity: 340, shape: 'dot', vx: -60 });
          }
          break;
        case 'echo':
          for (let i = 0; i < 3; i++) {
            this.spawn(cx - 120 - i * 30, cy - 10, 1, 'rgba(190,230,255,0.9)', { speed: 0, max: 0.55 + i * 0.12, size: 16 + i * 8, gravity: 0, shape: 'ring', spread: 0 });
          }
          break;
        case 'bossHit':
          for (let i = 0; i < 30; i++) {
            const a = Math.random() * Math.PI * 2;
            this.spawn(cx, cy, 1, [look.paletteAccent, '#ffffff', look.paletteGlow][i % 3], { speed: 180 + Math.random() * 240, max: 0.8, size: 3.2, gravity: 120, shape: i % 2 ? 'star' : 'diamond', spread: 10 });
          }
          shakeAdd = 12;
          flashAdd = 0.34;
          break;
        case 'bossDown':
          for (let i = 0; i < 72; i++) {
            const col = ['#ffd36a', '#ff8fa3', '#7ad7ff', '#ffffff', look.paletteGlow][i % 5];
            this.spawn(cx + (Math.random() - 0.5) * 200, cy + (Math.random() - 0.5) * 140, 1, col, { speed: 260 + Math.random() * 220, max: 1.5, size: 3.6, gravity: 220, drag: 1.0, shape: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'diamond' : 'petal', spread: 26, up: 160, vr: 10 });
          }
          shakeAdd = 16;
          flashAdd = 0.5;
          break;
        case 'finish':
          for (let i = 0; i < 46; i++) {
            const col = [look.paletteAccent, look.paletteAccent2, look.paletteGlow, '#ffffff', theme.collect][i % 5];
            this.spawn(cx + (Math.random() - 0.5) * 120, cy + (Math.random() - 0.5) * 80, 1, col, { speed: 280, max: 1.3, size: 3.2, gravity: 240, drag: 1.1, shape: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'diamond' : 'petal', spread: 20, up: 180, vr: 12 });
          }
          shakeAdd = 4;
          flashAdd = 0.28;
          break;
        default:
          break;
      }
    }
    this.emitTimer -= 1 / 60;
    if (flashAdd > 0) {
      this.flash = Math.max(this.flash, flashAdd);
      this.flashColor = flashColor;
    }
    if (shakeAdd > 0) this.shake = Math.max(this.shake, shakeAdd);
    return { shake: this.shake };
  }

  /** Draw the cosmetic portrait shown in Customization. */
  drawPortrait(target: HTMLCanvasElement, look: RenderLook, timeMs: number, opts: { skinOnly?: boolean } = {}): void {
    const ctx = target.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = target.clientWidth || 280;
    const cssH = target.clientHeight || 240;
    if (target.width !== Math.round(cssW * dpr) || target.height !== Math.round(cssH * dpr)) {
      target.width = Math.round(cssW * dpr);
      target.height = Math.round(cssH * dpr);
    }
    const t = timeMs / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    const g = ctx.createRadialGradient(cssW * 0.5, cssH * 0.55, 10, cssW * 0.5, cssH * 0.5, cssW * 0.7);
    g.addColorStop(0, rgba(look.paletteAccent, 0.3));
    g.addColorStop(0.5, 'rgba(14,12,34,0.7)');
    g.addColorStop(1, 'rgba(8,7,22,0.96)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cssW, cssH);
    // Halo rings.
    ctx.save();
    ctx.translate(cssW / 2, cssH * 0.52);
    ctx.strokeStyle = rgba(look.paletteAccent, 0.25);
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 46 + i * 22 + Math.sin(t * 1.2 + i) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Trail behind the sprite.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 14; i >= 1; i--) {
      const x = -i * 11 - 18;
      const y = Math.sin(t * 1.6 - i * 0.5) * (8 + i * 1.8) + 10;
      ctx.fillStyle = rgba(i % 3 === 0 ? look.trailA : look.trailB, (1 - i / 15) * 0.24);
      ctx.beginPath();
      ctx.arc(x, y, 6 - i * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    const spriteScale = Math.min(cssW, cssH) / 128;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawLumenSprite(ctx, cssW / 2 + Math.sin(t * 0.8) * 4, cssH * 0.54 + Math.sin(t * 1.4) * 5, spriteScale * 1.35, look, {
      time: t,
      squash: 0.05 + Math.sin(t * 2.2) * 0.04,
      tilt: Math.sin(t * 0.7) * 0.08,
      flap: 0.35 + Math.sin(t * 2.4) * 0.35,
    });
    ctx.restore();
    // Sparkles.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) {
      const x = mod(hash(i * 3.1) * cssW + t * (6 + i), cssW);
      const y = mod(hash(i * 7.7) * cssH - t * (12 + i * 2), cssH);
      ctx.fillStyle = rgba(i % 2 ? look.paletteGlow : look.paletteAccent, 0.35 + 0.3 * Math.sin(t * 2 + i));
      ctx.beginPath();
      ctx.arc(x, y, 1.2 + hash(i) * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    void opts;
  }
}

interface SyncEventResult {
  shake: number;
}

function i_themeStar(theme: WorldTheme): string {
  return theme.stoneLight;
}

function lookAccentOr(look: RenderLook | null, fallback: string | undefined): string {
  return look?.paletteGlow ?? fallback ?? '#ffffff';
}
