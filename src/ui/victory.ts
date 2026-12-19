// Animated victory banner shown on the result screen. Each cosmetic victory
// animation is a small procedural scene drawn on its own canvas.

import { RenderLook } from '../game/renderer';

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export function drawVictory(canvas: HTMLCanvasElement, victoryId: string, timeMs: number, look: RenderLook, success: boolean): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = canvas.clientWidth || 640;
  const cssH = canvas.clientHeight || 200;
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }
  const t = timeMs / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  const cx = cssW / 2;
  const cy = cssH * 0.56;
  const unit = Math.min(cssW, cssH * 2.2) / 640;

  // Base glow.
  const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, cssW * 0.6);
  if (success) {
    bg.addColorStop(0, rgba(look.paletteAccent, 0.34));
    bg.addColorStop(0.45, rgba(look.paletteAccent2, 0.14));
    bg.addColorStop(1, 'rgba(8,7,22,0)');
  } else {
    bg.addColorStop(0, 'rgba(120,130,170,0.22)');
    bg.addColorStop(1, 'rgba(8,7,22,0)');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cssW, cssH);

  // The threshold: a luminous arch that opens when the run is a success.
  ctx.save();
  ctx.translate(cx, cy + 8 * unit);
  const open = success ? 1 : 0.35;
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const r = (74 - k * 16) * unit;
    ctx.strokeStyle = rgba(k === 0 ? look.paletteAccent : look.paletteGlow, success ? 0.7 - k * 0.18 : 0.22);
    ctx.lineWidth = (k === 0 ? 3 : 1.6) * unit;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (0.55 + open * 0.25), r, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const drawPetal = (x: number, y: number, r: number, rot: number, color: string, alpha: number): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = rgba(color, alpha);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.9, -r * 0.25, 0, r);
    ctx.quadraticCurveTo(-r * 0.9, -r * 0.25, 0, -r);
    ctx.fill();
    ctx.restore();
  };

  const id = victoryId;

  if (id === 'constellation' || id === 'victoire_constellation') {
    // Stars joined by threads, breathing around the threshold.
    const pts: { x: number; y: number; p: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.sin(i * 2.3) * 0.3 + t * 0.06;
      const rad = (0.35 + 0.65 * ((i * 7) % 11) / 11) * Math.min(cssW * 0.42, 280 * unit);
      pts.push({ x: cx + Math.cos(a) * rad * 1.35, y: cy - 12 * unit + Math.sin(a) * rad * 0.72, p: i });
    }
    ctx.lineWidth = 1 * unit;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d < 120 * unit) {
          ctx.strokeStyle = rgba(look.paletteAccent, 0.32 * (1 - d / (120 * unit)) * (0.6 + 0.4 * Math.sin(t * 1.4 + i)));
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[j].x, pts[j].y);
          ctx.stroke();
        }
      }
    }
    for (const p of pts) {
      const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + p.p);
      const col = p.p % 3 === 0 ? look.paletteAccent2 : look.paletteGlow;
      ctx.fillStyle = rgba(col, 0.8 * tw);
      ctx.beginPath();
      ctx.arc(p.x, p.y, (2.2 + tw * 1.6) * unit, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 14 * unit);
      g.addColorStop(0, rgba(col, 0.35 * tw));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'maree_victoire') {
    // Rising waves of light.
    for (let layer = 0; layer < 5; layer++) {
      const baseY = cy + (22 + layer * 13) * unit + Math.sin(t * 0.9 + layer) * 8 * unit;
      const amp = (14 + layer * 5) * unit * (0.7 + 0.3 * Math.sin(t * 0.7 + layer * 1.3));
      const grad = ctx.createLinearGradient(0, baseY - amp, 0, baseY + 40 * unit);
      grad.addColorStop(0, rgba(layer % 2 === 0 ? look.paletteAccent : look.paletteAccent2, 0.42 - layer * 0.05));
      grad.addColorStop(1, rgba(look.paletteAccent2, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, cssH);
      for (let x = 0; x <= cssW; x += 10) {
        const y = baseY + Math.sin(x * 0.014 + t * (1.2 + layer * 0.17) + layer * 1.7) * amp + Math.sin(x * 0.004 - t * 0.6) * amp * 0.5;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(cssW, cssH);
      ctx.closePath();
      ctx.fill();
    }
    // Foam drops.
    for (let i = 0; i < 20; i++) {
      const phase = (t * 0.35 + i * 0.137) % 1;
      const x = cx + Math.sin(i * 9.7) * cssW * 0.4;
      const y = cy + 20 * unit - phase * 95 * unit;
      ctx.fillStyle = rgba(look.paletteGlow, (1 - phase) * 0.55);
      ctx.beginPath();
      ctx.arc(x, y, 1.8 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'apotheose') {
    // Black sun burst with golden feathers.
    const pulse = 0.85 + 0.15 * Math.sin(t * 2.4);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.15);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const len = (i % 2 === 0 ? 185 : 118) * unit * pulse;
      const grad = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      grad.addColorStop(0, rgba(look.paletteAccent, 0.5));
      grad.addColorStop(1, rgba(look.paletteAccent2, 0));
      ctx.strokeStyle = grad;
      ctx.lineWidth = (i % 2 === 0 ? 3.4 : 1.6) * unit;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 24 * unit, Math.sin(a) * 24 * unit);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.restore();
    // Dark heart.
    ctx.globalCompositeOperation = 'source-over';
    const heart = ctx.createRadialGradient(cx, cy, 2, cx, cy, 46 * unit);
    heart.addColorStop(0, '#1b0c18');
    heart.addColorStop(0.72, '#2a0f1c');
    heart.addColorStop(1, 'rgba(42,15,28,0)');
    ctx.fillStyle = heart;
    ctx.beginPath();
    ctx.arc(cx, cy, 48 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(look.paletteAccent, 0.85);
    ctx.lineWidth = 2.2 * unit;
    ctx.beginPath();
    ctx.arc(cx, cy, 40 * unit, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    // Feathers spiralling out.
    for (let i = 0; i < 14; i++) {
      const phase = (t * 0.22 + i / 14) % 1;
      const a = i * 2.4 + phase * 2.2 + t * 0.2;
      const rad = (60 + phase * 190) * unit;
      drawPetal(cx + Math.cos(a) * rad * 1.35, cy + Math.sin(a) * rad * 0.62, (8 - phase * 4) * unit, a + 1.1, i % 2 === 0 ? look.paletteAccent : look.paletteAccent2, (1 - phase) * 0.8);
    }
  } else if (id === 'rideau') {
    // Lever de Rideau: curtains part on golden confetti and footlights.
    const opening = success ? 0.55 + 0.45 * (0.5 - 0.5 * Math.cos(t * 0.9)) : 0.2;
    // Spotlight cone.
    const cone = ctx.createLinearGradient(0, 0, 0, cssH);
    cone.addColorStop(0, rgba('#ffe6a8', 0.42));
    cone.addColorStop(1, rgba('#ffc76a', 0));
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(cx - 26 * unit, 0);
    ctx.lineTo(cx + 26 * unit, 0);
    ctx.lineTo(cx + (130 + 26 * Math.sin(t)) * unit, cssH);
    ctx.lineTo(cx - (130 + 26 * Math.sin(t)) * unit, cssH);
    ctx.closePath();
    ctx.fill();
    // Confetti drifting down.
    for (let i = 0; i < 44; i++) {
      const phase = (t * (0.22 + (i % 5) * 0.035) + i * 0.173) % 1;
      const x = cx + Math.sin(i * 12.3) * cssW * 0.42 + Math.sin(t + i) * 10 * unit;
      const y = phase * cssH;
      const col = ['#ffd36a', '#ff5e86', '#7ad7ff', '#fff3d6'][i % 4];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * (2 + (i % 3)) + i);
      ctx.fillStyle = rgba(col, 0.85 * Math.sin(phase * Math.PI));
      ctx.fillRect(-3.5 * unit, -1.6 * unit, 7 * unit, 3.2 * unit);
      ctx.restore();
    }
    // Footlights along the stage edge.
    for (let i = 0; i < 9; i++) {
      const x = cx + (i - 4) * 42 * unit;
      const glow = ctx.createRadialGradient(x, cssH - 10 * unit, 1, x, cssH - 10 * unit, 24 * unit);
      glow.addColorStop(0, rgba('#ffe6a8', 0.7));
      glow.addColorStop(1, rgba('#ffc76a', 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, cssH - 10 * unit, 24 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
    // Heavy velvet curtains, left and right (drawn opaque, then back to additive).
    ctx.globalCompositeOperation = 'source-over';
    const gap = (0.05 + opening * 0.36) * cssW;
    for (const side of [0, 1]) {
      ctx.save();
      if (side === 1) {
        ctx.translate(cssW, 0);
        ctx.scale(-1, 1);
      }
      const edge = Math.max(30 * unit, cx - gap);
      const grad = ctx.createLinearGradient(0, 0, edge, 0);
      grad.addColorStop(0, '#4a1226');
      grad.addColorStop(0.55, '#b02a44');
      grad.addColorStop(1, '#ff5e86');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(edge, 0);
      ctx.quadraticCurveTo(edge - 26 * unit, cssH * 0.5, edge + 12 * unit, cssH);
      ctx.lineTo(0, cssH);
      ctx.closePath();
      ctx.fill();
      for (let k = 1; k < 4; k++) {
        ctx.strokeStyle = rgba('#3a0d1e', 0.38);
        ctx.lineWidth = 2 * unit;
        ctx.beginPath();
        ctx.moveTo(edge * (1 - k / 4), 0);
        ctx.quadraticCurveTo(edge * (1 - k / 4) - 18 * unit, cssH * 0.5, edge * (1 - k / 4) * 0.35 + 6 * unit, cssH);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffd36a';
      ctx.lineWidth = 3 * unit;
      ctx.beginPath();
      ctx.moveTo(edge - 8 * unit, cssH * 0.3);
      ctx.lineTo(edge - 8 * unit, cssH * 0.3 + 18 * unit);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
  } else {
    // Éclosion (default): petals of light opening around the threshold.
    const count = 18;
    for (let i = 0; i < count; i++) {
      const phase = (t * 0.34 + i * 0.055) % 1;
      const a = (i / count) * Math.PI * 2 + Math.sin(i * 3.1) * 0.2;
      const rad = (46 + phase * 230) * unit;
      const x = cx + Math.cos(a) * rad * 1.45;
      const y = cy - 8 * unit + Math.sin(a) * rad * 0.68;
      const size = (11 - phase * 5) * unit;
      const col = i % 3 === 0 ? look.paletteAccent2 : i % 3 === 1 ? look.paletteAccent : look.paletteGlow;
      drawPetal(x, y + Math.sin(t * 1.5 + i) * 5 * unit, size, a + Math.PI / 2 + Math.sin(t + i) * 0.4, col, (1 - phase) * 0.85);
    }
    // Central blossom.
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + t * 0.25;
      const len = (30 + Math.sin(t * 2 + k) * 5) * unit;
      drawPetal(cx + Math.cos(a) * len * 0.7, cy - 2 * unit + Math.sin(a) * len * 0.5, 13 * unit, a + Math.PI / 2, k % 2 === 0 ? look.paletteAccent : look.paletteAccent2, 0.75);
    }
    const core = ctx.createRadialGradient(cx, cy - 2 * unit, 0, cx, cy - 2 * unit, 34 * unit);
    core.addColorStop(0, rgba('#ffffff', 0.9));
    core.addColorStop(0.4, rgba(look.paletteGlow, 0.5));
    core.addColorStop(1, rgba(look.paletteGlow, 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy - 2 * unit, 34 * unit, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lumen rising through the gate on success.
  if (success) {
    const lift = Math.sin(t * 1.3) * 4 * unit;
    const g = ctx.createRadialGradient(cx, cy - 24 * unit + lift, 0, cx, cy - 24 * unit + lift, 34 * unit);
    g.addColorStop(0, rgba(look.core, 0.95));
    g.addColorStop(0.35, rgba(look.glow, 0.55));
    g.addColorStop(1, rgba(look.glow, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy - 24 * unit + lift, 34 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.9);
    ctx.beginPath();
    ctx.ellipse(cx, cy - 24 * unit + lift, 5 * unit, 8 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
