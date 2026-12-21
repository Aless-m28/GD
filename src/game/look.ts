// Small, dependency-free cosmetic look resolver. Kept out of renderer.ts so
// the first screen does not need to load the Canvas 2D renderer (v2.4).

import { SelectedCosmetics } from './save';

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

export const SKIN_COLORS: Record<string, [string, string, string]> = {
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
  peau_echo: ['#eaf6ff', '#9ad7ff', '#ffffff'],
  aile_miroir: ['#e8f4ff', '#b99cff', '#9ad7ff'],
  ondine: ['#f0ffff', '#4fe0ff', '#ffe08a'],
  spectre: ['#e8f6ff', '#8fb8ff', '#ffffff'],
  engrenage: ['#fff1d6', '#d98b4a', '#b46ad6'],
  duo: ['#fff3dc', '#ffcf7a', '#7ad7ff'],
  fondation: ['#fff1d8', '#d9a45a', '#7fe0d0'],
  beffroi: ['#ffe6b0', '#ffc15a', '#7fe0d0'],
  serre: ['#eafff5', '#8df5c4', '#4fd6e8'],
  jardiniere: ['#fff0f6', '#ff8fb8', '#8df5c4'],
  aiguille: ['#fff6e4', '#e8c86a', '#6ad8ff'],
  carillonneur: ['#fff1cc', '#e8c86a', '#6ad8ff'],
  miroir: ['#e8f4ff', '#b99cff', '#9ad7ff'],
  peau_maree: ['#f0ffff', '#4fe0ff', '#186a8c'],
  aile_vague: ['#f0ffff', '#7fffd4', '#3aa8e0'],
  peau_cristal: ['#f6f8ff', '#ffb86b', '#8fd8ff'],
  aile_prisme: ['#fff4e0', '#ffb86b', '#8fd8ff'],
};

export const TRAIL_COLORS: Record<string, [string, string]> = {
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
  gravite: ['#ffe0a0', '#ffc15a'],
  relais: ['#fff3dc', '#ffb04a'],
  vrille: ['#eafff5', '#8df5c4'],
  petales: ['#fff0f6', '#ffb4d2'],
  cadran: ['#fff2cc', '#9fe8ff'],
  sprint: ['#ffd27a', '#6ad8ff'],
  clone: ['#eaf6ff', '#9ad7ff'],
  course_echo: ['#9ad7ff', '#ffd27a'],
  glisse: ['#d8f8ff', '#5fd0e8'],
  marathon: ['#fff1c8', '#4fe0ff'],
  faisceau: ['#ffd8a0', '#8fd8ff'],
  eclat_cristal: ['#f4f8ff', '#ffb86b'],
};

export const PALETTE_COLORS: Record<string, [string, string, string]> = {
  aube: ['#ffbe78', '#ff7e8f', '#ffe8bd'],
  maree: ['#7df0c8', '#ffd67a', '#c8fff0'],
  glyphe: ['#b99cff', '#ffc978', '#ffe6b8'],
  verre: ['#7ee8ff', '#ff90c8', '#d9f8ff'],
  eclipse: ['#ffc65c', '#ff6a4d', '#ffe2a1'],
  theatre: ['#ffc76a', '#ff5e86', '#ffe8b8'],
  miroir: ['#9ad7ff', '#b99cff', '#e8f4ff'],
  abysses: ['#4fe0ff', '#ffe08a', '#d8ffff'],
  temps: ['#d98b4a', '#b46ad6', '#ffe7c4'],
  fondations: ['#ffc15a', '#7fe0d0', '#ffe4b0'],
  serres: ['#8df5c4', '#ffb4d2', '#eafff5'],
  aiguilles: ['#e8c86a', '#6ad8ff', '#fff2cc'],
  echos: ['#9ad7ff', '#b99cff', '#070b1c'],
  marees: ['#4fe0ff', '#f0ffff', '#e8fbff'],
  quartz: ['#ffb86b', '#8fd8ff', '#0b0a24'],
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
