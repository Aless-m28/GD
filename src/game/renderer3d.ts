// VELUM v2.0 — real-time 3D renderer (Three.js / WebGL2).
//
// The simulation stays 2D on its original plane (same x / y, 120 Hz, fully
// deterministic). This renderer maps that plane to a 3D world:
//   • x (pixels forward) → +X world units (100 px = 1 unit)
//   • height above ground  → +Y
//   • lane (0 / 1 / 2)     → depth offset along Z, on a gently winding path
// Nothing here feeds back into the simulation: it only reads RunState / Level.
//
// Performance model: the static level is merged into a handful of InstancedMesh
// (one per hazard / decor family), ground slabs are split into chunks so the
// frustum culler can drop them, and the per-frame work is limited to Lumen, the
// trail ribbon, the particle points and the camera. Budget per scene (high):
// ≤ 40 draw calls, ≤ 60 k triangles, 3 lights, 1 shadow map. getStats() returns
// the measured counters of the last frame.

import * as THREE from 'three';
import type { RenderLook } from './look';

// Le moteur 2D de secours (et les portraits) est chargé à la demande : il ne
// fait pas partie du JS initial du premier écran.
type Renderer2D = import('./renderer').Renderer;
import { Crystal, GROUND_Y, Level, PLAYER_H, PLAYER_W, RunState, START_X, TideZone } from './types';
import { beatAtX, crystalPhase, isCrystalActive, isEchoLockSolid, tideWaterY } from './sim';
import type { GhostPose } from './ghost';
import { themeForLevel, themeForWorld, WorldTheme } from './worlds';

export interface Renderer3DStats {
  engine: 'three' | 'canvas2d-fallback';
  quality: Quality;
  drawCalls: number;
  triangles: number;
  lights: number;
  geometries: number;
  textures: number;
  programs: number;
  pixelRatio: number;
  lanes: number;
}

export type Quality = 'low' | 'medium' | 'high';

/** Render budget per gameplay scene (high profile): checked by tests and scripts/perf.mjs. */
export const RENDER_BUDGET = {
  maxDrawCalls: 52,
  maxDrawCallsGameplay: 40,
  maxTrianglesHigh: 90000,
  lights: 3,
  shadowMaps: 1,
  targetFps: 60,
} as const;

const S = 0.01; // pixels → world units
/** v2.4: x of the membrane at a local gravity field's wall side. */
function stateGravityMembraneX(z: { x: number; w: number; dir: 'up' | 'left' | 'right' }): number {
  return z.dir === 'left' ? z.x : z.x + z.w;
}
const LANE_Z = 2.0; // lateral distance between two lanes (world units)
const UP = new THREE.Vector3(0, 1, 0);
const COLORS = {
  danger: '#ff4d6a',
  danger2: '#ff9a5c',
};

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

function curveZ(xu: number): number {
  return 0.95 * Math.sin(xu * 0.27) + 0.4 * Math.sin(xu * 0.12 + 1.3);
}

function curveSlope(xu: number): number {
  return 0.95 * 0.27 * Math.cos(xu * 0.27) + 0.4 * 0.12 * Math.cos(xu * 0.12 + 1.3);
}

/** Pure mapping helpers shared with the tests (no WebGL needed). */
export function worldXOf(px: number): number {
  return (px - START_X) * S;
}
export function worldYOf(py: number): number {
  return (GROUND_Y - py) * S;
}
export function laneDepthOf(lane: number, lanes3: boolean): number {
  return lanes3 ? (lane - 1) * LANE_Z : 0;
}
export function pathZOf(worldX: number): number {
  return curveZ(worldX);
}
export function pathYawOf(worldX: number): number {
  return -Math.atan(curveSlope(worldX));
}

/** Deterministic pseudo-random generator for decor placement. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Instance {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ry?: number;
  rz?: number;
  color?: THREE.Color;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

interface FloatBase {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ry: number;
  amp: number;
  periodBeats: number;
  offsetBeats: number;
  wx: number;
}

interface NeedleBase {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  beat: number;
  period: number;
}

interface CrystalBase {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ry: number;
  crystal: Crystal;
}

interface GameScene {
  levelId: string;
  group: THREE.Group;
  disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[];
  shards: THREE.InstancedMesh | null;
  orbs: { mesh: THREE.InstancedMesh; base: { x: number; y: number; z: number; s: number; amp: number; period: number; offset: number; axis: 'x' | 'y' }[] } | null;
  bossCore: THREE.Mesh | null;
  bossRing: THREE.Mesh | null;
  bossAttacks: THREE.InstancedMesh | null;
  finishRing: THREE.Mesh | null;
  checkpointRing: THREE.Mesh | null;
  /** v2.1: musical tide surfaces (one shader mesh per zone). */
  waters: { mesh: THREE.Mesh; zone: TideZone; mat: THREE.ShaderMaterial }[];
  /** v2.1: floating slabs riding the tide (one instanced mesh). */
  floatSlabs: { mesh: THREE.InstancedMesh; base: FloatBase[] } | null;
  /** v2.1: local best-run ghost (one transparent capsule). */
  ghost: THREE.Mesh | null;
  /** v2.5: panes of glass (one instanced mesh; broken panes are scaled to zero). */
  glass: { mesh: THREE.InstancedMesh; base: Instance[] } | null;
  /** v2.6: rotating needles (one instanced mesh, rotated around Z every frame). */
  needles: { mesh: THREE.InstancedMesh; base: NeedleBase[] } | null;
  /** v2.7: echo lock barriers (one instanced mesh, shown while solid). */
  echoLocks: { mesh: THREE.InstancedMesh; base: { x: number; y: number; z: number; w: number; h: number }[] } | null;
  /** v2.9: crystal platforms (one instanced mesh; they vanish when shattered and return on the beat). */
  crystals: { mesh: THREE.InstancedMesh; base: CrystalBase[] } | null;
  /** v2.9: rhythm markers of the Atelier libre (one instanced mesh, pulsing on the beat). */
  markers: { mesh: THREE.InstancedMesh; base: { x: number; y: number; z: number }[] } | null;
  lane: number;
}

let spriteTexture: THREE.Texture | null = null;
function glowTexture(): THREE.Texture {
  if (spriteTexture) return spriteTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  spriteTexture = new THREE.CanvasTexture(c);
  return spriteTexture;
}

export class Renderer3D {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private fallback: Renderer2D | null = null;
  private fallbackLoading = false;
  private portrait: Renderer2D | null = null;
  private portraitLoading = false;
  private pendingPortrait: { target: HTMLCanvasElement; look: RenderLook; timeMs: number; opts: { skinOnly?: boolean } } | null = null;

  private cssW = 1;
  private cssH = 1;
  private quality: Quality = 'medium';
  private forcedLow = false;
  private qualityOverride: Quality | 'auto' = 'auto';

  private gameScene: GameScene | null = null;
  private gameGroup: THREE.Group | null = null;
  private showcaseGroup: THREE.Group | null = null;
  private showcaseTheme = -1;
  private disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
  private showcaseDisposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private playerLight: THREE.PointLight;

  private skyMat: THREE.ShaderMaterial | null = null;
  private skyMesh: THREE.Mesh | null = null;
  private fog: THREE.FogExp2;
  private stars: THREE.Points | null = null;

  // Lumen
  private lumen = new THREE.Group();
  private lumenBody: THREE.Mesh;
  private lumenInner: THREE.Mesh;
  private wingL = new THREE.Group();
  private wingR = new THREE.Group();
  private halo: THREE.Mesh;
  private lumenAura: THREE.Mesh | null = null;
  private duoSplitRender = false;
  private lumenSprite: THREE.Sprite;
  private bodyMat: THREE.MeshStandardMaterial;
  private innerMat: THREE.MeshBasicMaterial;
  private glowMat: THREE.MeshBasicMaterial;
  private haloMat: THREE.MeshBasicMaterial;
  private spriteMat: THREE.SpriteMaterial;
  // v2.3 Duo: second Lumen (cloned model, own materials) and duo rendering state
  private lumen2: THREE.Group | null = null;
  private lumen2BodyMat: THREE.MeshStandardMaterial | null = null;
  private lumen2InnerMat: THREE.MeshBasicMaterial | null = null;
  private lumen2HaloMat: THREE.MeshBasicMaterial | null = null;
  private lumen2GlowMat: THREE.MeshBasicMaterial | null = null;
  private lumen2SpriteMat: THREE.SpriteMaterial | null = null;
  private lumen2Sprite: THREE.Sprite | null = null;
  private trailMesh: THREE.Mesh | null = null;
  private particlePoints: THREE.Points | null = null;
  private duoLight = false;
  private duoActive = false;
  private inDuoRender = false;
  private duoSplitAspect: number | null = null;
  private duoStats: { drawCalls: number; triangles: number } | null = null;

  // Trail ribbon
  private trailPts: { x: number; y: number; z: number }[] = [];
  private trailGeo: THREE.BufferGeometry;
  private trailPos: Float32Array;
  private trailCol: Float32Array;
  private trailMax = 34;

  // Particles
  private particles: Particle[] = [];
  private pGeo: THREE.BufferGeometry;
  private pPos: Float32Array;
  private pCol: Float32Array;
  private pMax = 140;

  private time = 0;
  private lastMs = 0;
  private runTime = 0;
  private animT = 0;
  private camPos = new THREE.Vector3(0, 3, 8);
  private camLook = new THREE.Vector3(0, 1, 0);
  private camRoll = 0;
  private camReady = false;
  private laneZSmoothed = 0;
  private laneVel = 0;
  private transT = 1;
  private transFrom = new THREE.Vector3();
  private transFromQuat = new THREE.Quaternion();
  private gameplayActive = false;
  private lastLook: RenderLook | null = null;
  private lastState: RunState | null = null;
  private deathT = 0;
  private fovKick = 0;
  private flash = 0;
  private flashCol = new THREE.Color('#ffffff');
  private eventTimer = 0;
  private menuPose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  private reducedShadow = false;
  private tmpObj = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private tmpCam = new THREE.PerspectiveCamera();
  private tmpMat = new THREE.Matrix4();
  private tmpQuat = new THREE.Quaternion();
  private lastStats: Renderer3DStats = {
    engine: 'three',
    quality: 'medium',
    drawCalls: 0,
    triangles: 0,
    lights: 3,
    geometries: 0,
    textures: 0,
    programs: 0,
    pixelRatio: 1,
    lanes: 1,
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    try {
      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
      });
      this.renderer = renderer;
    } catch {
      // No WebGL: keep the game playable with the classic 2D renderer,
      // chargé à la demande pour ne pas peser sur le premier écran.
      this.quality = 'low';
      this.loadFallback(canvas);
    }
    this.camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 320);
    this.scene.fog = new THREE.FogExp2('#1a1632', 0.017);
    this.fog = this.scene.fog as THREE.FogExp2;
    this.hemi = new THREE.HemisphereLight('#ffd9b0', '#221a3a', 0.95);
    this.sun = new THREE.DirectionalLight('#ffe8c8', 1.7);
    this.sun.position.set(10, 18, 8);
    this.playerLight = new THREE.PointLight('#ffaf68', 3.2, 8, 1.8);

    // ── Lumen model
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: '#fff0d2',
      emissive: '#ffaf68',
      emissiveIntensity: 0.5,
      roughness: 0.38,
      metalness: 0.05,
    });
    this.innerMat = new THREE.MeshBasicMaterial({ color: '#fff7e0' });
    this.glowMat = new THREE.MeshBasicMaterial({ color: '#ffe3b0', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    this.haloMat = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
    this.spriteMat = new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffcf8a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });

    const bodyGeo = new THREE.CapsuleGeometry(0.24, 0.3, 5, 12);
    this.lumenBody = new THREE.Mesh(bodyGeo, this.bodyMat);
    this.lumenBody.castShadow = true;
    this.lumen.add(this.lumenBody);
    const headGeo = new THREE.SphereGeometry(0.2, 16, 12);
    const head = new THREE.Mesh(headGeo, this.bodyMat);
    head.position.y = 0.42;
    head.castShadow = false;
    this.lumen.add(head);
    const innerGeo = new THREE.SphereGeometry(0.13, 12, 10);
    this.lumenInner = new THREE.Mesh(innerGeo, this.innerMat);
    this.lumenInner.position.y = 0.12;
    this.lumen.add(this.lumenInner);

    const wingGeo = new THREE.ConeGeometry(0.3, 0.95, 4);
    wingGeo.rotateZ(Math.PI / 2);
    wingGeo.scale(1, 0.16, 1);
    wingGeo.translate(-0.44, 0, 0);
    const wingMat = new THREE.MeshStandardMaterial({
      color: '#fff4dc',
      emissive: '#ffd9a0',
      emissiveIntensity: 0.85,
      roughness: 0.4,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const wl = new THREE.Mesh(wingGeo, wingMat);
    wl.position.set(0.02, 0.14, 0.16);
    wl.rotation.y = 0.5;
    this.wingL.add(wl);
    const wr = new THREE.Mesh(wingGeo, wingMat);
    wr.position.set(0.02, 0.14, -0.16);
    wr.rotation.y = -0.5;
    wr.rotation.x = Math.PI;
    this.wingR.add(wr);
    this.lumen.add(this.wingL, this.wingR);

    const haloGeo = new THREE.TorusGeometry(0.5, 0.035, 8, 32);
    this.halo = new THREE.Mesh(haloGeo, this.haloMat);
    this.halo.position.set(-0.12, 0.18, 0);
    this.halo.rotation.y = Math.PI / 2;
    this.lumen.add(this.halo);

    const auraGeo = new THREE.SphereGeometry(0.62, 16, 12);
    const aura = new THREE.Mesh(auraGeo, this.glowMat);
    this.lumen.add(aura);
    this.lumenAura = aura;
    this.lumenSprite = new THREE.Sprite(this.spriteMat);
    this.lumenSprite.scale.set(2.0, 2.0, 1);
    this.lumen.add(this.lumenSprite);

    // v2.3 Duo: clone the Lumen model for player 2 and give it its own glowing materials.
    const matClones = new Map<THREE.Material, THREE.Material>();
    this.lumen.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((x) => { if (!matClones.has(x)) matClones.set(x, x.clone()); });
      else if (m && !matClones.has(m)) matClones.set(m, m.clone());
    });
    const l2 = this.lumen.clone(true);
    l2.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.castShadow) mesh.castShadow = false;
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) mesh.material = m.map((x) => matClones.get(x) ?? x);
      else if (m) mesh.material = matClones.get(m) ?? m;
      if ((o as THREE.Sprite).isSprite) this.lumen2Sprite = o as THREE.Sprite;
    });
    this.lumen2 = l2;
    this.lumen2BodyMat = matClones.get(this.bodyMat) as THREE.MeshStandardMaterial;
    this.lumen2InnerMat = matClones.get(this.innerMat) as THREE.MeshBasicMaterial;
    this.lumen2HaloMat = matClones.get(this.haloMat) as THREE.MeshBasicMaterial;
    this.lumen2GlowMat = matClones.get(this.glowMat) as THREE.MeshBasicMaterial;
    this.lumen2SpriteMat = matClones.get(this.spriteMat) as THREE.SpriteMaterial;

    // ── Trail ribbon
    this.trailPos = new Float32Array(this.trailMax * 2 * 3);
    this.trailCol = new Float32Array(this.trailMax * 2 * 3);
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3));
    this.trailGeo.setAttribute('color', new THREE.BufferAttribute(this.trailCol, 3));
    const idx: number[] = [];
    for (let i = 0; i < this.trailMax - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.trailGeo.setIndex(idx);
    const trailMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const trailMesh = new THREE.Mesh(this.trailGeo, trailMat);
    trailMesh.frustumCulled = false;
    this.trailMesh = trailMesh;
    this.scene.add(trailMesh);

    // ── Particles
    this.pPos = new Float32Array(this.pMax * 3);
    this.pCol = new Float32Array(this.pMax * 3);
    this.pGeo = new THREE.BufferGeometry();
    this.pGeo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    this.pGeo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    const pMat = new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    const points = new THREE.Points(this.pGeo, pMat);
    points.frustumCulled = false;
    this.particlePoints = points;
    this.scene.add(points);

    this.scene.add(this.lumen);
    this.lumen.visible = false;
    if (this.lumen2) {
      this.scene.add(this.lumen2);
      this.lumen2.visible = false;
    }
    this.scene.add(this.hemi, this.sun, this.sun.target, this.playerLight);

    if (this.renderer) {
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.98;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.autoQuality();
      this.resize();
    }
  }

  // ───────────────────────────────────────────────────────── quality / resize

  private autoQuality(): Quality {
    if (this.qualityOverride !== 'auto') return this.qualityOverride;
    if (this.forcedLow) return 'low';
    const nav = navigator as Navigator & { deviceMemory?: number; maxTouchPoints?: number };
    const cores = nav.hardwareConcurrency ?? 4;
    const mem = nav.deviceMemory ?? 4;
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    let q: Quality = 'medium';
    if (mobileUa || (coarse && cores <= 6) || cores <= 2 || mem <= 2) q = 'low';
    else if (cores >= 8 && mem >= 4 && dpr >= 1.5) q = 'high';
    return q;
  }

  private applyQuality(q: Quality): void {
    this.quality = q;
    const r = this.renderer;
    if (!r) return;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const pr = q === 'low' ? Math.min(dpr, 1) : q === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
    r.setPixelRatio(pr);
    this.pMax = q === 'low' ? 70 : q === 'medium' ? 110 : 140;
    const shadows = q !== 'low';
    if (r.shadowMap.enabled !== shadows) {
      r.shadowMap.enabled = shadows;
      this.sun.castShadow = shadows;
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m) m.needsUpdate = true;
      });
    }
    this.sun.shadow.mapSize.set(q === 'high' ? 2048 : 1024, q === 'high' ? 2048 : 1024);
    this.fog.density = q === 'low' ? 0.02 : q === 'medium' ? 0.016 : 0.013;
    r.toneMappingExposure = q === 'low' ? 1.02 : 0.98;
    if (this.renderer) {
      this.renderer.setSize(this.cssW, this.cssH, false);
    }
  }

  setReducedFx(v: boolean): void {
    this.forcedLow = v;
    if (this.fallback) {
      this.fallback.setReducedFx(v);
      return;
    }
    this.applyQuality(this.autoQuality());
  }

  setQuality(q: Quality | 'auto'): void {
    this.qualityOverride = q;
    if (this.fallback) {
      if (q !== 'auto') this.fallback.setReducedFx(q === 'low');
      return;
    }
    this.applyQuality(this.autoQuality());
  }

  /** v2.3 Duo: lighter decor (no stars, fewer edges, lighter ornamentation) so two views fit the 3D budget. */
  setDuoLight(v: boolean): void {
    if (this.duoLight === v) return;
    this.duoLight = v;
    this.duoActive = false;
    this.duoStats = null;
    if (this.fallback) return;
    if (this.gameScene) this.clearGame();
  }

  resize(): void {
    if (this.fallback) {
      this.fallback.resize();
      return;
    }
    const w = Math.max(320, window.innerWidth || 1200);
    const h = Math.max(240, window.innerHeight || 680);
    if (this.cssW === w && this.cssH === h && this.canvas.clientWidth === w) {
      // Still make sure the aspect matches.
      this.camera.aspect = this.duoSplitAspect ?? w / h;
      this.camera.updateProjectionMatrix();
      return;
    }
    this.cssW = w;
    this.cssH = h;
    if (this.renderer) {
      this.renderer.setSize(w, h, false);
    }
    this.camera.aspect = this.duoSplitAspect ?? w / h;
    this.camera.updateProjectionMatrix();
  }

  getSceneRect(): { x: number; y: number; w: number; h: number } {
    if (this.fallback) return this.fallback.getSceneRect();
    return { x: 0, y: 0, w: this.cssW, h: this.cssH };
  }

  // ───────────────────────────────────────────────────────── stats

  getStats(): Renderer3DStats {
    if (this.fallback) {
      return { engine: 'canvas2d-fallback', quality: 'low', drawCalls: 0, triangles: 0, lights: 0, geometries: 0, textures: 0, programs: 0, pixelRatio: 1, lanes: this.gameScene?.lane ?? 1 };
    }
    const r = this.renderer!;
    const info = r.info;
    const pr = r.getPixelRatio();
    const duo = this.duoActive && this.duoStats ? this.duoStats : null;
    return {
      engine: 'three',
      quality: this.quality,
      drawCalls: duo ? duo.drawCalls : info.render.calls,
      triangles: duo ? duo.triangles : info.render.triangles,
      lights: 3,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
      pixelRatio: pr,
      lanes: this.gameScene?.lane ?? 1,
    };
  }

  // ───────────────────────────────────────────────────────── scene helpers

  private clearShowcase(): void {
    if (this.showcaseGroup) {
      this.scene.remove(this.showcaseGroup);
      this.showcaseGroup = null;
    }
    for (const d of this.showcaseDisposables) d.dispose();
    this.showcaseDisposables = [];
    this.showcaseTheme = -1;
  }

  private clearGame(): void {
    if (this.gameGroup) {
      this.scene.remove(this.gameGroup);
      this.gameGroup = null;
    }
    for (const d of this.gameScene?.disposables ?? []) d.dispose();
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
    this.gameScene = null;
  }

  private setSky(theme: WorldTheme, group: THREE.Group, disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[], radius = 160, center = new THREE.Vector3(0, 0, 0)): THREE.Mesh {
    const geo = new THREE.SphereGeometry(radius, 20, 14);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        cTop: { value: new THREE.Color(theme.sky[0]) },
        cMid: { value: new THREE.Color(theme.sky[2]) },
        cLow: { value: new THREE.Color(theme.sky[3]) },
        cInk: { value: new THREE.Color(theme.ink) },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vP; uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cLow; uniform vec3 cInk;
        void main(){
          float h = clamp((normalize(vP).y + 0.25) / 1.15, 0.0, 1.0);
          vec3 col = mix(cInk, cLow, smoothstep(0.0, 0.35, h));
          col = mix(col, cMid, smoothstep(0.35, 0.62, h));
          col = mix(col, cTop, smoothstep(0.62, 1.0, h));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(center);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    group.add(mesh);
    disposables.push(geo, mat);
    return mesh;
  }

  private addStars(theme: WorldTheme, group: THREE.Group, disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[], center: THREE.Vector3, spread: number, count: number): void {
    const rand = rng(4242);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c1 = new THREE.Color(theme.glow);
    const c2 = new THREE.Color(theme.accent);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = spread * (0.45 + rand() * 0.55);
      const y = 4 + rand() * spread * 0.8;
      pos[i * 3] = center.x + Math.cos(a) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = center.z + Math.sin(a) * r * 0.8;
      const c = rand() < 0.5 ? c1 : c2;
      const b = 0.35 + rand() * 0.65;
      col[i * 3] = c.r * b;
      col[i * 3 + 1] = c.g * b;
      col[i * 3 + 2] = c.b * b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 0.28, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    group.add(pts);
    disposables.push(geo, mat);
  }

  private instanced(geom: THREE.BufferGeometry, mat: THREE.Material, items: Instance[], parent: THREE.Group, disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[], castShadow: boolean, receiveShadow: boolean, withColor: boolean): THREE.InstancedMesh | null {
    if (items.length === 0) return null;
    const mesh = new THREE.InstancedMesh(geom, mat, items.length);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      this.tmpObj.position.set(it.x, it.y, it.z);
      this.tmpObj.rotation.set(0, it.ry ?? 0, it.rz ?? 0);
      this.tmpObj.scale.set(it.sx, it.sy, it.sz);
      this.tmpObj.updateMatrix();
      mesh.setMatrixAt(i, this.tmpObj.matrix);
      if (withColor) {
        this.tmpColor.copy(it.color ?? new THREE.Color('#ffffff'));
        mesh.setColorAt(i, this.tmpColor);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (withColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.frustumCulled = true;
    parent.add(mesh);
    disposables.push(geom, mat);
    return mesh;
  }

  private boxEdges(items: Instance[], color: string, opacity: number, parent: THREE.Group, disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[]): void {
    if (items.length === 0) return;
    const positions: number[] = [];
    const basis = [
      [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5],
      [-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5],
    ];
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    const corners: THREE.Vector3[] = basis.map(() => new THREE.Vector3());
    for (const it of items) {
      this.tmpObj.position.set(it.x, it.y, it.z);
      this.tmpObj.rotation.set(0, it.ry ?? 0, it.rz ?? 0);
      this.tmpObj.scale.set(it.sx, it.sy, it.sz);
      this.tmpObj.updateMatrix();
      for (let i = 0; i < 8; i++) {
        corners[i].set(basis[i][0], basis[i][1], basis[i][2]).applyMatrix4(this.tmpObj.matrix);
      }
      for (const [a, b] of edges) {
        positions.push(corners[a].x, corners[a].y, corners[a].z, corners[b].x, corners[b].y, corners[b].z);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = true;
    parent.add(lines);
    disposables.push(geo, mat);
  }

  // ───────────────────────────────────────────────────────── game scene build

  private ensureGameScene(level: Level, theme: WorldTheme): void {
    if (this.gameScene && this.gameScene.levelId === level.id && this.gameScene.group) {
      return;
    }
    this.clearGame();
    const group = new THREE.Group();
    this.gameGroup = group;
    const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
    this.disposables = disposables;
    const lanes = level.lanes === 3 ? 3 : 1;
    const laneListFor = (hLanes?: number[]): number[] => {
      if (lanes === 1) return [0];
      return hLanes && hLanes.length > 0 ? hLanes : [0, 1, 2];
    };
    const laneOffset = (lane: number): number => (lanes === 3 ? (lane - 1) * LANE_Z : 0);
    const depthGround = lanes === 3 ? 3 * LANE_Z + 2.4 : 3.6;
    const wx = (px: number): number => (px - START_X) * S;
    const wy = (py: number): number => (GROUND_Y - py) * S;
    const place = (px: number, py: number, lane = 1): { x: number; y: number; z: number; ry: number } => {
      const x = wx(px);
      const z = curveZ(x) + laneOffset(lane);
      return { x, y: wy(py), z, ry: -Math.atan(curveSlope(x)) };
    };

    // Sky + fog colours of the world.
    const skyCenter = new THREE.Vector3(wx((level.startX + level.finishX) / 2), 0, 0);
    this.setSky(theme, group, disposables, 210, skyCenter);
    this.scene.background = new THREE.Color(theme.ink);
    this.fog.color.set(theme.mid).lerp(new THREE.Color(theme.ink), 0.35);
    this.hemi.color.set(theme.sky[2]);
    this.hemi.groundColor.set(theme.near);
    const lightMul = theme.light ?? 1;
    this.hemi.intensity = 0.85 * lightMul;
    this.sun.color.set(theme.glow);
    this.sun.intensity = 1.35 * lightMul;
    if (!this.duoLight) this.addStars(theme, group, disposables, skyCenter, 120, this.quality === 'low' ? 220 : 520);

    // ── Ground / platforms: sliced along the winding path, chunked for culling.
    const groundItems: Instance[] = [];
    const slabItems: Instance[] = [];
    const floatItems: Instance[] = [];
    const floatBase: FloatBase[] = [];
    const SLICE_PX = 95;
    const CHUNK_PX = 5200;
    const stone = new THREE.Color(theme.stone);
    const stoneDark = new THREE.Color(theme.mid);
    for (const s of level.solids) {
      const slices = Math.max(1, Math.round(s.w / SLICE_PX));
      const sw = s.w / slices;
      const thickness = s.kind === 'ground' ? Math.max(0.3, Math.min(0.85, s.h * S)) : 0.34;
      const topY = wy(s.y);
      const target = s.kind === 'ground' ? groundItems : slabItems;
      for (let i = 0; i < slices; i++) {
        const cx = s.x + sw * (i + 0.5);
        const p = place(cx, s.y, 1);
        const t = ((i + Math.round(cx / 97)) % 5) / 5;
        const color = stone.clone().lerp(stoneDark, 0.06 + 0.12 * t);
        const item: Instance = {
          x: p.x,
          y: topY - thickness / 2 - 0.005,
          z: p.z,
          sx: sw * S + 0.24,
          sy: thickness,
          sz: s.kind === 'slab' ? Math.min(depthGround, 3.8) : depthGround,
          ry: p.ry,
          color,
        };
        if (s.float) {
          floatItems.push(item);
          floatBase.push({
            x: item.x,
            y: item.y,
            z: item.z,
            sx: item.sx,
            sy: item.sy,
            sz: item.sz,
            ry: p.ry,
            amp: s.float.amp * S,
            periodBeats: s.float.periodBeats,
            offsetBeats: s.float.offsetBeats,
            wx: s.x + s.w / 2,
          });
          continue;
        }
        target.push(item);
      }
    }
    // Chunked ground instances (frustum culling drops the chunks out of view).
    const chunks = new Map<number, Instance[]>();
    for (const it of groundItems) {
      const key = this.duoLight ? 0 : Math.floor((it.x + 40) / (CHUNK_PX * S));
      const arr = chunks.get(key) ?? [];
      arr.push(it);
      chunks.set(key, arr);
    }
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    disposables.push(unitBox);
    const groundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0.04, vertexColors: false });
    const slabMat = new THREE.MeshStandardMaterial({ color: theme.stoneLight, roughness: 0.65, metalness: 0.08, emissive: theme.accent, emissiveIntensity: 0.06 });
    for (const arr of chunks.values()) {
      if (arr.length === 0) continue;
      const g = new THREE.Group();
      const mesh = this.instanced(unitBox.clone(), groundMat.clone(), arr, g, disposables, false, true, true);
      if (mesh) {
        mesh.frustumCulled = true;
      }
      group.add(g);
    }
    if (slabItems.length > 0) {
      const slabMesh = this.instanced(unitBox.clone(), slabMat, slabItems, group, disposables, true, true, false);
      if (slabMesh) slabMesh.frustumCulled = true;
    }
    // Clean outlines on ground slabs (merged line segments = 1 draw call).
    if (!this.duoLight) this.boxEdges(slabItems.slice(0, this.quality === 'low' ? 120 : 400), theme.stoneLight, 0.45, group, disposables);
    // v2.1 floating slabs: their own instanced mesh, moved every frame by the beat.
    let floatSlabs: GameScene['floatSlabs'] = null;
    if (floatItems.length > 0) {
      const floatMat = slabMat.clone();
      floatMat.color.set(theme.stoneLight);
      floatMat.emissive.set(theme.accent2);
      floatMat.emissiveIntensity = 0.16;
      const floatMesh = this.instanced(unitBox.clone(), floatMat, floatItems, group, disposables, true, true, false);
      if (floatMesh) {
        floatMesh.frustumCulled = true;
        floatSlabs = { mesh: floatMesh, base: floatBase };
      }
    }

    // ── v2.1 Rebond walls: tiled stone with thorns on top (1 instanced mesh + 1 outline call).
    const bounceItems: Instance[] = [];
    const bounceBodies: Instance[] = [];
    if (level.bounceWalls && level.bounceWalls.length > 0) {
      const bodyCol = new THREE.Color('#123a55');
      const tileCol = new THREE.Color(theme.accent2);
      for (const bw of level.bounceWalls) {
        const cx = bw.x + bw.w / 2;
        const cy = bw.y + bw.h / 2;
        const p = place(cx, cy, 1);
        const body: Instance = { x: p.x, y: wy(cy), z: p.z, sx: bw.w * S, sy: bw.h * S, sz: 1.5, ry: p.ry, color: bodyCol };
        bounceItems.push(body);
        bounceBodies.push(body);
        // Tiles stuck on the face Lumen charges into (the -x face).
        const rows = 4;
        const rowH = (bw.h * S) / rows;
        for (let r = 0; r < rows; r++) {
          const ty = wy(bw.y) - rowH * (r + 0.5);
          bounceItems.push({ x: p.x - (bw.w * S) / 2 - 0.05, y: ty, z: p.z, sx: 0.16, sy: rowH * 0.72, sz: 1.18, ry: p.ry, color: r % 2 === 0 ? tileCol : bodyCol.clone().lerp(tileCol, 0.45) });
        }
      }
      const bounceMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: theme.accent2, emissiveIntensity: 0.35, roughness: 0.5, metalness: 0.25 });
      const bounceMesh = this.instanced(unitBox.clone(), bounceMat, bounceItems, group, disposables, true, true, true);
      if (bounceMesh) bounceMesh.frustumCulled = true;
      this.boxEdges(bounceBodies, theme.accent2, 0.75, group, disposables);
    }

    // ── v2.1 Maree: water surface per tide zone (simple wave + reflection shader, 1 draw call each).
    const waters: GameScene['waters'] = [];
    if (level.tides && level.tides.length > 0) {
      for (const zone of level.tides) {
        const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uDeep: { value: new THREE.Color('#0b4a74') },
            uCrest: { value: new THREE.Color('#8ff0e0') },
            uFoam: { value: new THREE.Color('#ffffff') },
            uGlow: { value: new THREE.Color(theme.accent2) },
            uLength: { value: Math.max(1, (zone.w * S) / 4) },
          },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `
            varying vec2 vUv; uniform float uTime; uniform vec3 uDeep; uniform vec3 uCrest; uniform vec3 uFoam; uniform vec3 uGlow; uniform float uLength;
            void main(){
              float x = vUv.x * uLength;
              float w1 = sin(x * 2.6 + uTime * 2.2 + sin(vUv.y * 5.0 + uTime * 0.9) * 0.9);
              float w2 = sin(x * 5.1 - uTime * 3.1 + vUv.y * 3.0);
              float wave = 0.5 + 0.5 * (w1 * 0.62 + w2 * 0.38);
              float foam = smoothstep(0.72, 0.98, wave) * (0.55 + 0.45 * sin(uTime * 3.0 + x * 4.0));
              float refl = smoothstep(0.55, 1.0, vUv.y) * (0.35 + 0.25 * sin(x * 1.7 + uTime * 1.3));
              vec3 col = mix(uDeep, uCrest, wave * 0.75 + refl * 0.45);
              col = mix(col, uGlow, refl * 0.25);
              col = mix(col, uFoam, clamp(foam, 0.0, 1.0) * 0.65);
              float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
              gl_FragColor = vec4(col, mix(0.62, 0.9, wave) * edge);
            }
          `,
        });
        const mesh = new THREE.Mesh(geo, mat);
        const cx = zone.x + zone.w / 2;
        const wxC = (cx - START_X) * S;
        mesh.position.set(wxC, wy(zone.lowY), curveZ(wxC));
        mesh.rotation.x = -Math.PI / 2;
        mesh.scale.set(zone.w * S + 0.4, depthGround + 9, 1);
        mesh.renderOrder = 4;
        mesh.frustumCulled = true;
        group.add(mesh);
        disposables.push(geo, mat);
        waters.push({ mesh, zone, mat });
      }
    }

    // ── v2.8 Marées: non-lethal tide surfaces, height follows tideWaterY on the beat.
    if (level.tidals && level.tidals.length > 0) {
      for (const zone of level.tidals) {
        const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uDeep: { value: new THREE.Color('#0a3550') },
            uCrest: { value: new THREE.Color('#9ff0ff') },
            uFoam: { value: new THREE.Color('#ffffff') },
            uGlow: { value: new THREE.Color(theme.accent2) },
            uLength: { value: Math.max(1, (zone.w * S) / 4) },
          },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `
            varying vec2 vUv; uniform float uTime; uniform vec3 uDeep; uniform vec3 uCrest; uniform vec3 uFoam; uniform vec3 uGlow; uniform float uLength;
            void main(){
              float x = vUv.x * uLength;
              float w1 = sin(x * 2.2 + uTime * 1.8 + sin(vUv.y * 4.0 + uTime * 0.8) * 0.8);
              float w2 = sin(x * 4.6 - uTime * 2.6 + vUv.y * 2.4);
              float wave = 0.5 + 0.5 * (w1 * 0.6 + w2 * 0.4);
              float foam = smoothstep(0.74, 0.98, wave) * (0.5 + 0.5 * sin(uTime * 2.6 + x * 3.4));
              float refl = smoothstep(0.5, 1.0, vUv.y) * (0.3 + 0.25 * sin(x * 1.5 + uTime * 1.1));
              vec3 col = mix(uDeep, uCrest, wave * 0.72 + refl * 0.4);
              col = mix(col, uGlow, refl * 0.22);
              col = mix(col, uFoam, clamp(foam, 0.0, 1.0) * 0.7);
              float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
              gl_FragColor = vec4(col, mix(0.55, 0.88, wave) * edge);
            }
          `,
        });
        const mesh = new THREE.Mesh(geo, mat);
        const cx = zone.x + zone.w / 2;
        const wxC = (cx - START_X) * S;
        mesh.position.set(wxC, wy(zone.lowY), curveZ(wxC));
        mesh.rotation.x = -Math.PI / 2;
        mesh.scale.set(zone.w * S + 0.4, depthGround + 9, 1);
        mesh.renderOrder = 4;
        mesh.frustumCulled = true;
        group.add(mesh);
        disposables.push(geo, mat);
        waters.push({ mesh, zone, mat });
      }
    }

    // ── Hazards
    const spikeGeo = new THREE.ConeGeometry(0.5, 1, 5);
    spikeGeo.translate(0, 0.5, 0);
    const hedgeGeo = new THREE.BoxGeometry(1, 1, 1);
    const orbGeo = new THREE.SphereGeometry(0.5, 14, 10);
    const spikeMat = new THREE.MeshStandardMaterial({ color: COLORS.danger, emissive: COLORS.danger, emissiveIntensity: 0.55, roughness: 0.4, metalness: 0.2 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: COLORS.danger2, emissive: COLORS.danger, emissiveIntensity: 0.42, roughness: 0.55, metalness: 0.1 });
    const orbMat = new THREE.MeshStandardMaterial({ color: COLORS.danger, emissive: '#ff2d55', emissiveIntensity: 1.4, roughness: 0.25 });
    const spikes: Instance[] = [];
    const hedges: Instance[] = [];
    const orbsBase: { x: number; y: number; z: number; s: number; amp: number; period: number; offset: number; axis: 'x' | 'y' }[] = [];
    const beatPx = level.beatPx;
    const addLaneVisuals = (h: Level['hazards'][number]): void => {
      const ls = laneListFor(h.lanes);
      const useLanes = lanes === 3 && h.lanes && h.lanes.length > 0 ? h.lanes : ls;
      if (h.kind === 'orb') {
        const cx = h.x + h.w / 2;
        for (const l of useLanes) {
          const p = place(cx, h.y + h.h / 2, lanes === 3 ? l : 1);
          const bob = h.bob;
          orbsBase.push({
            x: p.x,
            y: p.y,
            z: p.z,
            s: Math.max(0.5, (h.w * S) * 1.15),
            amp: bob ? bob.amp * S : 0,
            period: bob ? bob.periodBeats * (60 / level.bpm) : 1,
            offset: bob ? bob.offsetBeats * (60 / level.bpm) : 0,
            axis: bob?.axis ?? 'y',
          });
        }
        return;
      }
      const isWall = h.h > 90 || (lanes === 3 && !!h.lanes && h.h > 70);
      for (const l of useLanes) {
        const cx = h.x + h.w / 2;
        const cy = h.y + h.h / 2;
        const p = place(cx, cy, lanes === 3 ? l : 1);
        if (h.dir === 'down') {
          spikes.push({ x: p.x, y: wy(h.y), z: p.z, sx: h.w * S, sy: -h.h * S, sz: h.w * S, ry: p.ry, rz: Math.PI });
        } else if (isWall) {
          const hw = h.w * S;
          const hh = h.h * S;
          hedges.push({ x: p.x, y: wy(h.y) - hh / 2, z: p.z, sx: hw, sy: hh, sz: 1.55, ry: p.ry });
        } else {
          const count = Math.max(1, Math.round(h.w / 26));
          const sw = h.w / count;
          for (let i = 0; i < count; i++) {
            const sx = h.x + sw * (i + 0.5);
            const sp = place(sx, h.y + h.h, lanes === 3 ? l : 1);
            spikes.push({ x: sp.x, y: sp.y, z: sp.z, sx: sw * S * 1.25, sy: h.h * S, sz: sw * S * 1.25, ry: p.ry + (i % 2) * 0.4 });
          }
        }
      }
    };
    for (const h of level.hazards) {
      if (h.phase !== undefined) continue; // phase barriers are shown as "veils" below
      addLaneVisuals(h);
    }
    const spikeMesh = this.instanced(spikeGeo, spikeMat, spikes, group, disposables, false, false, false);
    if (spikeMesh) spikeMesh.frustumCulled = true;
    const hedgeMesh = this.instanced(hedgeGeo, hedgeMat, hedges, group, disposables, true, true, false);
    if (hedgeMesh) hedgeMesh.frustumCulled = true;
    if (!this.duoLight) this.boxEdges(hedges, '#fff0e0', 0.7, group, disposables);
    const orbMesh = this.instanced(orbGeo, orbMat, orbsBase.map((o) => ({ x: o.x, y: o.y, z: o.z, sx: o.s, sy: o.s, sz: o.s })), group, disposables, false, false, false);
    const orbs = orbMesh ? { mesh: orbMesh, base: orbsBase } : null;

    // ── Shards
    const shardGeo = new THREE.OctahedronGeometry(0.5, 0);
    const shardMat = new THREE.MeshStandardMaterial({ color: theme.collect, emissive: theme.collect, emissiveIntensity: 1.5, roughness: 0.2, metalness: 0.3 });
    const shardItems: Instance[] = level.shards.map((sh) => {
      const p = place(sh.x, sh.y, 1);
      return { x: p.x, y: p.y, z: p.z, sx: 0.5, sy: 0.72, sz: 0.5 };
    });
    const shardMesh = this.instanced(shardGeo, shardMat, shardItems, group, disposables, false, false, false);

    // ── v2.5 glass panes (World XI): translucent crystal walls that vanish when broken.
    let glass: { mesh: THREE.InstancedMesh; base: Instance[] } | null = null;
    if (level.glassWalls && level.glassWalls.length > 0) {
      const glassGeo = new THREE.BoxGeometry(1, 1, 1);
      const glassMat = new THREE.MeshStandardMaterial({ color: theme.accent2, emissive: theme.accent, emissiveIntensity: 0.6, transparent: true, opacity: 0.46, roughness: 0.12, metalness: 0.25 });
      const glassBase: Instance[] = level.glassWalls.map((g) => {
        const p = place(g.x + g.w / 2, g.y + g.h / 2, 1);
        return { x: p.x, y: p.y, z: p.z, sx: g.w * S, sy: g.h * S, sz: 0.8, ry: p.ry };
      });
      const glassMesh = this.instanced(glassGeo, glassMat, glassBase, group, disposables, false, false, false);
      if (glassMesh) glass = { mesh: glassMesh, base: glassBase };
    }

    // ── v2.6 rotating needles (World XII): one instanced bar per needle, spun around Z by the beat.
    let needles: { mesh: THREE.InstancedMesh; base: NeedleBase[] } | null = null;
    if (level.needles && level.needles.length > 0) {
      const needleGeo = new THREE.BoxGeometry(1, 1, 1);
      const needleMat = new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.accent2, emissiveIntensity: 0.85, roughness: 0.28, metalness: 0.55 });
      const needleBase: NeedleBase[] = level.needles.map((n) => {
        const p = place(n.x + n.w / 2, n.y + n.h / 2, 1);
        return { x: p.x, y: p.y, z: p.z, w: n.w * S, h: n.h * S, beat: n.beat, period: n.periodBeats > 0 ? n.periodBeats : 2 };
      });
      const needleItems: Instance[] = needleBase.map((b) => ({ x: b.x, y: b.y, z: b.z, sx: b.w, sy: b.h, sz: 0.45 }));
      const needleMesh = this.instanced(needleGeo, needleMat, needleItems, group, disposables, false, false, false);
      if (needleMesh) needles = { mesh: needleMesh, base: needleBase };
    }
    // ── v2.7 echo locks (World XIII): one instanced barrier per lock, drawn while the passage is closed.
    let echoLocks: { mesh: THREE.InstancedMesh; base: { x: number; y: number; z: number; w: number; h: number }[] } | null = null;
    if (level.echoLocks && level.echoLocks.length > 0) {
      const lockGeo = new THREE.BoxGeometry(1, 1, 1);
      const lockMat = new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.accent2, emissiveIntensity: 0.95, roughness: 0.22, metalness: 0.35, transparent: true, opacity: 0.84 });
      const lockBase = level.echoLocks.map((lk) => {
        const p = place(lk.x + lk.w / 2, lk.y + lk.h / 2, 1);
        return { x: p.x, y: p.y, z: p.z, w: lk.w * S, h: lk.h * S };
      });
      const lockMesh = new THREE.InstancedMesh(lockGeo, lockMat, lockBase.length);
      lockMesh.count = lockBase.length;
      lockMesh.frustumCulled = false;
      for (let i = 0; i < lockBase.length; i++) {
        const b = lockBase[i];
        this.tmpObj.position.set(b.x, b.y, b.z);
        this.tmpObj.rotation.set(0, 0, 0);
        this.tmpObj.scale.set(b.w, b.h, 0.5);
        this.tmpObj.updateMatrix();
        lockMesh.setMatrixAt(i, this.tmpObj.matrix);
      }
      lockMesh.instanceMatrix.needsUpdate = true;
      group.add(lockMesh);
      disposables.push(lockGeo, lockMat);
      echoLocks = { mesh: lockMesh, base: lockBase };
    }
    // ── v2.9 crystal platforms (World XV): faceted octahedra, dragged in and out by the beat.
    let crystals: GameScene['crystals'] = null;
    if (level.crystals && level.crystals.length > 0) {
      const crystalGeo = new THREE.OctahedronGeometry(1, 0);
      const crystalMat = new THREE.MeshStandardMaterial({ color: theme.glow, emissive: theme.accent, emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.86 });
      const crystalBase: CrystalBase[] = level.crystals.map((c) => {
        const p = place(c.x + c.w / 2, c.y + c.h / 2, 1);
        return {
          x: p.x,
          y: p.y,
          z: p.z,
          sx: Math.max(0.3, (c.w * S) * 0.5),
          sy: Math.max(0.2, (c.h * S) * 2.4 * 0.5),
          sz: 1.55,
          ry: p.ry,
          crystal: c,
        };
      });
      const crystalItems: Instance[] = crystalBase.map((b) => ({ x: b.x, y: b.y, z: b.z, sx: b.sx, sy: b.sy, sz: b.sz, ry: b.ry }));
      const crystalMesh = this.instanced(crystalGeo, crystalMat, crystalItems, group, disposables, false, false, false);
      if (crystalMesh) crystals = { mesh: crystalMesh, base: crystalBase };
    }
    // ── v2.9 rhythm markers (Atelier libre): small luminous posts, pulsing on the beat.
    let markers: GameScene['markers'] = null;
    if (level.rhythmMarkers && level.rhythmMarkers.length > 0) {
      const markerGeo = new THREE.ConeGeometry(0.22, 1, 6);
      const markerMat = new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.glow, emissiveIntensity: 1.15, roughness: 0.25, metalness: 0.2 });
      const markerBase = level.rhythmMarkers.map((m) => {
        const p = place(m.x, m.y - 62, 1);
        return { x: p.x, y: p.y, z: p.z };
      });
      const markerItems: Instance[] = markerBase.map((b) => ({ x: b.x, y: b.y, z: b.z, sx: 1, sy: 1.24, sz: 1 }));
      const markerMesh = this.instanced(markerGeo, markerMat, markerItems, group, disposables, false, false, false);
      if (markerMesh) markers = { mesh: markerMesh, base: markerBase };
    }

    // ── Checkpoint arch and finish ring
    let checkpointRing: THREE.Mesh | null = null;
    if (level.checkpoint) {
      const p = place(level.checkpoint.x, level.checkpoint.feetY, 1);
      const geo = new THREE.TorusGeometry(1.9, 0.1, 8, 32);
      const mat = new THREE.MeshStandardMaterial({ color: theme.accent2, emissive: theme.accent2, emissiveIntensity: 1.1, roughness: 0.3 });
      checkpointRing = new THREE.Mesh(geo, mat);
      checkpointRing.position.set(p.x, p.y + 1.9, p.z);
      checkpointRing.rotation.y = p.ry + Math.PI / 2;
      group.add(checkpointRing);
      disposables.push(geo, mat);
    }
    const fp = place(level.finishX, GROUND_Y - 200, 1);
    const finishGeo = new THREE.TorusGeometry(3.4, 0.16, 10, 44);
    const finishMat = new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.accent, emissiveIntensity: 1.35, roughness: 0.25, metalness: 0.4 });
    const finishRing = new THREE.Mesh(finishGeo, finishMat);
    finishRing.position.set(fp.x, fp.y + 0.4, fp.z);
    finishRing.rotation.y = fp.ry + Math.PI / 2;
    group.add(finishRing);
    disposables.push(finishGeo, finishMat);
    // Finish beacon shaft (additive, volumetric feel).
    const beaconGeo = new THREE.CylinderGeometry(2.2, 3.2, 16, 16, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(fp.x, fp.y + 6, fp.z);
    beacon.visible = !this.duoLight;
    group.add(beacon);
    disposables.push(beaconGeo, beaconMat);

    // ── Boss monument (3 bosses: giant clockwork core + orbiting ring).
    let bossCore: THREE.Mesh | null = null;
    let bossRing: THREE.Mesh | null = null;
    let bossAttacks: THREE.InstancedMesh | null = null;
    if (level.boss) {
      const phase = level.boss.phases[level.boss.phases.length - 1];
      const bx = level.startX + phase.coreBeat * beatPx;
      const p = place(bx, GROUND_Y - 230, 1);
      const coreGeo = new THREE.IcosahedronGeometry(1.35, 1);
      const coreMat = new THREE.MeshStandardMaterial({ color: level.boss.palette[0], emissive: level.boss.palette[1], emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.4 });
      bossCore = new THREE.Mesh(coreGeo, coreMat);
      bossCore.position.set(p.x, p.y + 0.2, p.z);
      group.add(bossCore);
      const ringGeo = new THREE.TorusGeometry(2.5, 0.14, 8, 40);
      const ringMat = new THREE.MeshStandardMaterial({ color: level.boss.palette[2], emissive: level.boss.palette[2], emissiveIntensity: 1.0, roughness: 0.3, metalness: 0.5 });
      bossRing = new THREE.Mesh(ringGeo, ringMat);
      bossRing.position.copy(bossCore.position);
      group.add(bossRing);
      disposables.push(coreGeo, coreMat, ringGeo, ringMat);
      const atkGeo = level.boss.id === 'boss6' ? new THREE.ConeGeometry(0.55, 0.95, 10) : level.boss.id === 'boss11' ? new THREE.BoxGeometry(0.7, 1, 0.7) : new THREE.OctahedronGeometry(0.5, 0);
      const atkMat = new THREE.MeshStandardMaterial({ color: COLORS.danger, emissive: '#ff2d55', emissiveIntensity: 1.2, roughness: 0.3 });
      bossAttacks = new THREE.InstancedMesh(atkGeo, atkMat, Math.max(1, level.bossAttacks?.length ?? 1));
      bossAttacks.count = 0;
      bossAttacks.frustumCulled = false;
      group.add(bossAttacks);
      disposables.push(atkGeo, atkMat);
    }
    // v2.1 Mode Fantome: one semi-transparent capsule, shown only while a ghost runs.
    const ghostGeo = new THREE.CapsuleGeometry(0.3, 0.42, 4, 10);
    const ghostMat = new THREE.MeshBasicMaterial({ color: '#8fe8ff', transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending });
    const ghost = new THREE.Mesh(ghostGeo, ghostMat);
    ghost.visible = false;
    group.add(ghost);
    disposables.push(ghostGeo, ghostMat);

    // ── Decor: impossible architecture along the path (arches, stairs, towers, giant rings).
    const rand = rng(1000 + level.world * 77 + (level.mirrored ? 31 : 0));
    const decorDensity = this.duoLight ? 2.8 : this.quality === 'low' ? 1.45 : this.quality === 'high' ? 0.85 : 1.0;
    // v2.4 World X: each level has its own architectural emphasis.
    const fondPiliers = theme.art === 'fond_piliers';
    const fondVoute = theme.art === 'fond_voute';
    const fondPuits = theme.art === 'fond_puits';
    const fondCoeur = theme.art === 'fond_coeur';
    // v2.6 World XII: a clockmakers' skyline — dense dials, tall towers, thin spires.
    const aiguilles = theme.art === 'aiguilles' || theme.art.startsWith('aiguille_');
    const echos = theme.art === 'echos' || theme.art.startsWith('echo_');
    const aigGivre = theme.art === 'aiguille_givre';
    const aigTourbillon = theme.art === 'aiguille_tourbillon';
    // v2.9 World XV: a crystal palace — floating prisms and tall shards around the path.
    const cristaux = theme.art === 'cristaux' || theme.art.startsWith('cristal_');
    const arches: Instance[] = [];
    const rings: Instance[] = [];
    const towers: Instance[] = [];
    const islands: Instance[] = [];
    const stairs: Instance[] = [];
    const shafts: Instance[] = [];
    const archGeo = new THREE.TorusGeometry(2.8, 0.2, 8, 26, Math.PI);
    const ringGeo = new THREE.TorusGeometry(4.6, 0.16, 8, 44);
    const towerGeo = new THREE.CylinderGeometry(0.7, 1.25, 1, 8);
    const islandGeo = new THREE.BoxGeometry(1, 1, 1);
    const stepGeo = new THREE.BoxGeometry(1, 1, 1);
    const shaftGeo = new THREE.PlaneGeometry(1, 1);
    const archMat = new THREE.MeshStandardMaterial({ color: theme.stoneLight, roughness: 0.6, metalness: 0.1, emissive: theme.accent, emissiveIntensity: 0.12 });
    const ringMatDeco = new THREE.MeshStandardMaterial({ color: theme.accent2, emissive: theme.accent2, emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.4 });
    const towerMat = new THREE.MeshStandardMaterial({ color: theme.mid, roughness: 0.8, metalness: 0.08 });
    const islandMat = new THREE.MeshStandardMaterial({ color: theme.far, roughness: 0.9, metalness: 0.05 });
    const shaftMat = new THREE.MeshBasicMaterial({ color: theme.glow, transparent: true, opacity: theme.art.startsWith('fond') ? 0.16 : (aiguilles || echos || cristaux) ? 0.12 : 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const startXu = wx(level.startX) - 6;
    const endXu = wx(level.finishX) + 14;
    const skipDecorUntil = wx(level.startX) + 7;
    let nextArch = startXu + 4;
    let nextRing = startXu + 9;
    let nextTower = startXu + 2;
    let nextIsland = startXu + 5;
    let nextStairs = startXu + 7;
    let nextShaft = startXu + 3;
    let nextPrism = startXu + 4;
    const cristalDeco: Instance[] = [];
    const step = 6.2 * decorDensity;
    for (let xu = startXu; xu < endXu; xu += 1.1) {
      const zc = curveZ(xu);
      if (xu >= nextArch) {
        nextArch += step * ((fondVoute ? 0.65 : 1.2) + rand() * 0.8);
        if (xu < skipDecorUntil) continue;
        const side = rand() < 0.5 ? -1 : 1;
        const laneSpread = lanes === 3 ? 8.2 : 5.6;
        arches.push({ x: xu, y: 0.2 + rand() * 0.6, z: zc + side * (laneSpread + rand() * 3.2), sx: 0.55 + rand() * 0.35, sy: 0.55 + rand() * 0.35, sz: 1, ry: -Math.atan(curveSlope(xu)) + (rand() - 0.5) * 0.3 });
      }
      if (!this.duoLight && xu >= nextRing) {
        nextRing += step * ((fondPuits ? 1.25 : fondPiliers ? 4.2 : (aiguilles || echos) ? (aigGivre ? 0.95 : aigTourbillon ? 0.85 : 1.35) : 2.3) + rand() * 1.3);
        if (xu < skipDecorUntil) continue;
        const side = rand() < 0.5 ? -1 : 1;
        const dial = (aiguilles || echos) ? 1.1 + rand() * 0.55 : 0.45 + rand() * 0.7;
        rings.push({
          x: xu,
          y: ((aiguilles || echos) ? 3.4 : 4.2) + rand() * ((aiguilles || echos) ? 5.8 : 5.0),
          z: zc + side * ((lanes === 3 ? 9.5 : 6.8) + rand() * 5.0),
          sx: dial,
          sy: dial,
          sz: (aiguilles || echos) ? 0.28 : 0.45 + rand() * 0.7,
          ry: rand() * Math.PI,
          rz: rand() * Math.PI,
        });
      }
      if (xu >= nextTower) {
        nextTower += step * ((fondPiliers ? 0.7 : fondVoute || fondPuits ? 2.1 : 1.3) + rand() * 0.8);
        const side = rand() < 0.5 ? -1 : 1;
        const h = (fondPiliers || fondCoeur ? 14 : (aiguilles || echos) ? 18 : 9) + rand() * (fondPiliers || fondCoeur ? 18 : (aiguilles || echos) ? 20 : 13);
        towers.push({ x: xu, y: -h / 2 - 3 - rand() * 4, z: zc + side * ((lanes === 3 ? 8.5 : 6) + rand() * 5), sx: (aiguilles || echos) ? 0.55 + rand() * 0.5 : 0.8 + rand() * 0.9, sy: h, sz: (aiguilles || echos) ? 0.55 + rand() * 0.5 : 0.8 + rand() * 0.9, ry: rand() * 3 });
      }
      if (!this.duoLight && xu >= nextIsland) {
        nextIsland += step * (1.4 + rand() * 0.8);
        const side = rand() < 0.5 ? -1 : 1;
        islands.push({ x: xu, y: -1.6 - rand() * 2.2, z: zc + side * ((lanes === 3 ? 5.4 : 3.6) + rand() * 2.5), sx: 3 + rand() * 4, sy: 0.4 + rand() * 0.3, sz: 2.4 + rand() * 3, ry: -Math.atan(curveSlope(xu)) });
      }
      if (!this.duoLight && xu >= nextStairs) {
        nextStairs += step * (1.8 + rand() * 1.2);
        const side = rand() < 0.5 ? -1 : 1;
        const bx = xu;
        const bz = zc + side * ((lanes === 3 ? 6.8 : 4.6) + rand() * 2.4);
        const dir = rand() < 0.5 ? 1 : -1;
        const steps = 7;
        for (let i = 0; i < steps; i++) {
          stairs.push({ x: bx + i * 0.42, y: 0.4 + i * 0.36, z: bz + dir * i * 0.25, sx: 0.6, sy: 0.32, sz: 1.8, ry: side * 0.25 });
        }
      }
      if (!this.duoLight && xu >= nextShaft) {
        nextShaft += step * ((fondPuits ? 0.8 : fondVoute ? 3.2 : 1.6) + rand() * 1.0);
        if (xu < skipDecorUntil) continue;
        const side = rand() < 0.5 ? -1 : 1;
        shafts.push({ x: xu, y: 5.5, z: zc + side * ((lanes === 3 ? 5.8 : 3.8) + rand() * 3), sx: 2.6 + rand() * 2.4, sy: 15, sz: 1, ry: -Math.atan(curveSlope(xu)) + side * 0.5 });
      }
      if (cristaux && xu >= nextPrism) {
        nextPrism += step * (0.62 + rand() * 0.85);
        if (xu < skipDecorUntil) continue;
        const side = rand() < 0.5 ? -1 : 1;
        const h = 4.5 + rand() * 9.5;
        cristalDeco.push({
          x: xu,
          y: h * 0.34 + rand() * 1.8,
          z: zc + side * ((lanes === 3 ? 7.4 : 5.2) + rand() * 3.6),
          sx: 0.7 + rand() * 1.0,
          sy: h,
          sz: 0.7 + rand() * 1.0,
          ry: rand() * Math.PI,
          rz: (rand() - 0.5) * 0.35,
        });
      }
    }
    // v2.4: local gravity fields are drawn as additive light curtains inside the
    // existing shaft instancing batch (zero extra draw call): a golden arch of
    // light for 'up' fields, a bright turquoise paroi membrane for wall fields.
    for (const z of level.localGravityZones ?? []) {
      const ry = -Math.atan(curveSlope((z.x - START_X) * S));
      const zc = curveZ((z.x - START_X) * S);
      if (z.dir === 'up') {
        const h = (GROUND_Y - z.y) * S;
        shafts.push({ x: (z.x - START_X) * S, y: h / 2, z: zc, sx: 4.4, sy: h, sz: 1, ry });
        shafts.push({ x: (z.x + z.w - START_X) * S, y: h / 2, z: zc, sx: 4.4, sy: h, sz: 1, ry });
      } else {
        const mx = (stateGravityMembraneX(z) - START_X) * S;
        shafts.push({ x: mx, y: 1.9, z: curveZ(mx), sx: 4.2, sy: 3.8, sz: 1, ry });
        shafts.push({ x: mx + 0.12, y: 1.9, z: curveZ(mx), sx: 4.2, sy: 3.8, sz: 1, ry });
      }
    }
    // v2.7 echo pads: a soft column of light marks each trigger pad (same shaft batch).
    for (const lk of level.echoLocks ?? []) {
      const px = (lk.padX + lk.padW / 2 - START_X) * S;
      shafts.push({ x: px, y: 1.2, z: curveZ(px), sx: 1.5, sy: 3.4, sz: 1, ry: -Math.atan(curveSlope(px)) });
    }
    // Three draw families for the decor; each frustum-culled as a whole chunk set.
    const archMesh = this.instanced(archGeo, archMat, arches, group, disposables, false, false, false);
    const ringMeshD = this.instanced(ringGeo, ringMatDeco, rings, group, disposables, false, false, false);
    const towerMesh = this.instanced(towerGeo, towerMat, towers, group, disposables, false, false, false);
    const islandMesh = this.instanced(islandGeo, islandMat, islands, group, disposables, false, false, false);
    const stairsMesh = this.instanced(stepGeo, islandMat.clone(), stairs, group, disposables, false, false, false);
    const shaftMesh = this.instanced(shaftGeo, shaftMat, shafts, group, disposables, false, false, false);
    let prismMesh: THREE.InstancedMesh | null = null;
    if (cristalDeco.length > 0) {
      const prismGeo = new THREE.OctahedronGeometry(0.62, 0);
      const prismMat = new THREE.MeshStandardMaterial({ color: theme.accent2, emissive: theme.accent, emissiveIntensity: 0.75, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.78 });
      prismMesh = this.instanced(prismGeo, prismMat, cristalDeco, group, disposables, false, false, false);
    }
    for (const m of [archMesh, ringMeshD, towerMesh, islandMesh, stairsMesh, shaftMesh, prismMesh]) {
      if (m) m.frustumCulled = true;
    }
    // Make sure unused geos are disposed too.
    disposables.push(hedgeGeo, orbGeo);
    if (!spikeMesh) disposables.push(spikeGeo, spikeMat);
    if (!hedgeMesh) disposables.push(hedgeMat);
    if (!orbs) disposables.push(orbMat);
    if (!shardMesh) disposables.push(shardGeo, shardMat);

    this.scene.add(group);
    this.gameScene = {
      levelId: level.id,
      group,
      disposables,
      shards: shardMesh,
      orbs,
      bossCore,
      bossRing,
      bossAttacks,
      finishRing,
      checkpointRing,
      waters,
      floatSlabs,
      ghost,
      glass,
      needles,
      echoLocks,
      crystals,
      markers,
      lane: lanes,
    };
    this.trailPts = [];
    this.camReady = false;
    this.deathT = 0;
  }

  // ───────────────────────────────────────────────────────── showcase (menu / result)

  private ensureShowcase(theme: WorldTheme, themeIndex: number, look: RenderLook): void {
    if (this.showcaseGroup && this.showcaseTheme === themeIndex) return;
    this.clearShowcase();
    const group = new THREE.Group();
    const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
    this.setSky(theme, group, disposables, 120, new THREE.Vector3(0, 0, 0));
    this.scene.background = new THREE.Color(theme.ink);
    this.fog.color.set(theme.mid).lerp(new THREE.Color(theme.ink), 0.4);
    this.hemi.color.set(theme.sky[2]);
    this.hemi.groundColor.set(theme.near);
    this.sun.color.set(theme.glow);
    this.addStars(theme, group, disposables, new THREE.Vector3(0, 0, 0), 60, this.quality === 'low' ? 180 : 420);

    const rand = rng(777 + themeIndex * 13);
    const arches: Instance[] = [];
    const rings: Instance[] = [];
    const towers: Instance[] = [];
    const islands: Instance[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rand() * 0.4;
      const r = 6.5 + rand() * 4.5;
      arches.push({ x: Math.cos(a) * r, y: 0.4 + rand() * 1.2, z: Math.sin(a) * r, sx: 1 + rand() * 0.8, sy: 1 + rand() * 0.8, sz: 1, ry: -a + Math.PI / 2 });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5 + rand() * 0.4;
      const r = 4.5 + rand() * 5;
      rings.push({ x: Math.cos(a) * r, y: 2.5 + rand() * 5.5, z: Math.sin(a) * r, sx: 0.6 + rand() * 0.9, sy: 0.6 + rand() * 0.9, sz: 0.6 + rand() * 0.9, ry: rand() * 3, rz: rand() * 3 });
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rand();
      const r = 8 + rand() * 4;
      const h = 10 + rand() * 10;
      towers.push({ x: Math.cos(a) * r, y: -h / 2 - 2, z: Math.sin(a) * r, sx: 1 + rand() * 0.7, sy: h, sz: 1 + rand() * 0.7, ry: rand() * 3 });
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rand() * 0.6;
      const r = 4.5 + rand() * 3;
      islands.push({ x: Math.cos(a) * r, y: -1.5 - rand() * 1.6, z: Math.sin(a) * r, sx: 2.4 + rand() * 2, sy: 0.4, sz: 2 + rand() * 2, ry: rand() * 2 });
    }
    const archGeo = new THREE.TorusGeometry(2.8, 0.2, 8, 26, Math.PI);
    const ringGeo = new THREE.TorusGeometry(4.6, 0.16, 8, 44);
    const towerGeo = new THREE.CylinderGeometry(0.7, 1.25, 1, 8);
    const islandGeo = new THREE.BoxGeometry(1, 1, 1);
    const archMat = new THREE.MeshStandardMaterial({ color: theme.stoneLight, roughness: 0.6, emissive: theme.accent, emissiveIntensity: 0.14 });
    const ringMat = new THREE.MeshStandardMaterial({ color: theme.accent2, emissive: theme.accent2, emissiveIntensity: 0.8, roughness: 0.35, metalness: 0.4 });
    const towerMat = new THREE.MeshStandardMaterial({ color: theme.mid, roughness: 0.8 });
    const islandMat = new THREE.MeshStandardMaterial({ color: theme.far, roughness: 0.9 });
    this.instanced(archGeo, archMat, arches, group, disposables, false, false, false);
    this.instanced(ringGeo, ringMat, rings, group, disposables, false, false, false);
    this.instanced(towerGeo, towerMat, towers, group, disposables, false, false, false);
    this.instanced(islandGeo, islandMat, islands, group, disposables, false, false, false);

    // Floating pedestal under Lumen.
    const pedGeo = new THREE.CylinderGeometry(1.1, 1.5, 0.35, 24);
    const pedMat = new THREE.MeshStandardMaterial({ color: theme.stone, roughness: 0.55, metalness: 0.1, emissive: theme.accent, emissiveIntensity: 0.1 });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = -0.2;
    ped.receiveShadow = true;
    group.add(ped);
    const pedRingGeo = new THREE.TorusGeometry(1.75, 0.05, 8, 40);
    const pedRingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(look.paletteAccent), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
    const pedRing = new THREE.Mesh(pedRingGeo, pedRingMat);
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.02;
    group.add(pedRing);
    disposables.push(pedGeo, pedMat, pedRingGeo, pedRingMat);
    group.visible = false;
    this.scene.add(group);
    this.showcaseGroup = group;
    this.showcaseDisposables = disposables;
    this.showcaseTheme = themeIndex;
  }

  private applyLook(look: RenderLook): void {
    this.bodyMat.color.set(look.core);
    this.bodyMat.emissive.set(look.glow);
    this.innerMat.color.set(look.core);
    this.glowMat.color.set(look.glow);
    this.haloMat.color.set(look.accent);
    this.spriteMat.color.set(look.glow);
    this.playerLight.color.set(look.glow);
    this.lastLook = look;
  }

  private loadFallback(canvas: HTMLCanvasElement): void {
    if (this.fallback || this.fallbackLoading) return;
    this.fallbackLoading = true;
    void import('./renderer')
      .then(({ Renderer }) => {
        this.fallbackLoading = false;
        if (this.fallback) return;
        const fb = new Renderer(canvas);
        fb.setReducedFx(this.quality === 'low');
        fb.resize();
        this.fallback = fb;
      })
      .catch(() => {
        this.fallbackLoading = false;
      });
  }

  // ───────────────────────────────────────────────────────── attract / result

  private renderShowcase(timeMs: number, themeIndex: number, bpm: number, look: RenderLook, mode: 'menu' | 'result', finished: boolean): void {
    this.duoActive = false;
    this.duoStats = null;
    this.duoSplitAspect = null;
    if (this.fallback) {
      this.fallback.renderAttractor(timeMs, themeIndex, bpm, look);
      return;
    }
    if (!this.renderer) return;
    this.resize();
    const theme = themeForWorld(themeIndex);
    this.ensureShowcase(theme, themeIndex, look);
    this.applyLook(look);
    const t = timeMs / 1000;
    this.lastMs = timeMs;
    // Hide the game world, show the showcase diorama.
    if (this.gameGroup) this.gameGroup.visible = false;
    if (this.showcaseGroup) this.showcaseGroup.visible = true;
    this.gameplayActive = false;

    this.lumen.visible = true;
    this.lumen.position.set(0, 1.15 + Math.sin(t * 1.3) * 0.12, 0);
    this.lumen.rotation.set(0, Math.sin(t * 0.5) * 0.35 + (mode === 'result' ? t * 0.35 : 0), 0);
    this.lumen.scale.setScalar(mode === 'result' && finished ? 1.22 : 1.05);
    const flap = mode === 'result' && finished ? 0.75 + Math.sin(t * 5) * 0.35 : 0.35 + Math.sin(t * 2.2) * 0.3;
    this.wingL.rotation.z = flap;
    this.wingR.rotation.z = -flap;
    this.wingL.rotation.x = Math.sin(t * 1.1) * 0.12;
    this.wingR.rotation.x = -Math.sin(t * 1.1) * 0.12;
    this.halo.rotation.x = t * 0.8;
    this.bodyMat.emissiveIntensity = 0.52 + Math.sin(t * 2.4) * 0.08;
    this.spriteMat.opacity = 0.46 + Math.sin(t * 2.4) * 0.07;
    this.lumenSprite.scale.setScalar(2.0 + Math.sin(t * 2.4) * 0.16);

    // Camera orbit (elegant, slow for the menu, closer for the result orbit).
    let ang: number;
    let radius: number;
    let height: number;
    if (mode === 'result') {
      ang = t * 0.42 + 0.6;
      radius = 5.4;
      height = 1.9 + Math.sin(t * 0.35) * 0.45;
    } else {
      ang = t * 0.16 + 0.9;
      radius = 8.4 + Math.sin(t * 0.22) * 0.9;
      height = 2.9 + Math.sin(t * 0.31) * 0.6;
    }
    const cx = Math.cos(ang) * radius;
    const cz = Math.sin(ang) * radius;
    this.camera.position.set(cx, height, cz);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, mode === 'result' ? 1.25 : 1.4, 0);
    if (this.camera.fov !== 42) {
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
    }
    this.menuPose.pos.copy(this.camera.position);
    this.menuPose.quat.copy(this.camera.quaternion);

    this.sun.position.set(cx * 0.8 + 5, 13, cz * 0.8 + 5);
    this.sun.target.position.set(0, 1, 0);
    this.playerLight.position.set(0, 1.5, 0.8);
    this.sun.castShadow = !this.reducedShadow && this.quality !== 'low';

    // Idle sparkles drifting around Lumen.
    this.eventTimer -= 0.016;
    if (this.eventTimer <= 0) {
      this.eventTimer = 0.09;
      const a = Math.random() * Math.PI * 2;
      const r = 0.5 + Math.random() * 1.1;
      const col = new THREE.Color(mode === 'result' ? look.paletteAccent : look.glow);
      this.spawnParticle(Math.cos(a) * r, 1.0 + Math.random() * 1.2, Math.sin(a) * r, 0.12, 0.55, 8, col);
    }
    this.trailPts = [];
    this.updateTrail(0.016, true);
    this.updateParticles(0.016);
    this.renderer.render(this.scene, this.camera);
    this.captureStats();
  }

  renderAttractor(timeMs: number, themeIndex: number, bpm: number, look: RenderLook): void {
    this.renderShowcase(timeMs, themeIndex, bpm, look, 'menu', true);
  }

  /** v2.0 result screen: the camera orbits Lumen in 3D. */
  renderResult(timeMs: number, themeIndex: number, _bpm: number, look: RenderLook, finished: boolean): void {
    this.renderShowcase(timeMs, themeIndex, 84, look, 'result', finished);
  }

  // ───────────────────────────────────────────────────────── gameplay

  resetRun(state: RunState): void {
    if (this.fallback) {
      this.fallback.resetRun(state);
      return;
    }
    // Start the camera from the current menu orbit for a smooth menu → game dolly.
    this.transFrom.copy(this.camera.position);
    this.transFromQuat.copy(this.camera.quaternion);
    this.transT = 0;
    this.camReady = false;
    this.runTime = 0;
    this.deathT = 0;
    this.animT = 0;
    this.fovKick = 0;
    this.trailPts = [];
    this.particles = [];
    this.laneZSmoothed = 0;
    this.laneVel = 0;
    this.camRoll = 0;
    this.lastState = state;
    this.gameplayActive = true;
    this.duoActive = false;
    this.duoStats = null;
    if (this.showcaseGroup) this.showcaseGroup.visible = false;
  }

  handleEvents(events: string[], state: RunState, look: RenderLook): void {
    if (this.fallback) {
      this.fallback.handleEvents(events, state, look);
      return;
    }
    if (!this.gameplayActive) return;
    const p = state.player;
    const lx = (p.x + p.w / 2 - state.level.startX) * S;
    const ly = (GROUND_Y - (p.y + p.h / 2)) * S;
    const lz = curveZ(lx) + this.laneWorldZ(p.lane, state.level);
    for (const ev of events) {
      if (ev === 'jump') {
        this.burst(lx, ly - 0.1, lz, 8, 1.6, new THREE.Color(look.glow), 0.4);
        this.fovKick = Math.min(this.fovKick + 1.5, 5);
      } else if (ev === 'double') {
        this.burst(lx, ly, lz, 16, 2.6, new THREE.Color(look.accent), 0.55);
        this.fovKick = Math.min(this.fovKick + 2.5, 7);
      } else if (ev === 'dash') {
        this.burst(lx - 0.3, ly, lz, 18, 3.4, new THREE.Color(look.trailA), 0.5);
        this.fovKick = Math.min(this.fovKick + 6, 10);
      } else if (ev === 'death') {
        this.burst(lx, ly, lz, 30, 4.2, new THREE.Color(COLORS.danger), 0.7);
        this.flash = 0.55;
        this.flashCol.set(COLORS.danger);
        this.deathT = 0;
      } else if (ev === 'shard') {
        this.burst(lx, ly + 0.2, lz, 12, 2.2, new THREE.Color(state.level ? themeForWorld(state.level.world).collect : '#ffe9a0'), 0.5);
      } else if (ev === 'lane') {
        this.burst(lx, ly, lz, 7, 1.4, new THREE.Color(look.accent), 0.35);
      } else if (ev === 'finish' || ev === 'victory') {
        this.burst(lx, ly + 0.4, lz, 36, 4.5, new THREE.Color(look.paletteAccent), 0.9);
        this.flash = 0.4;
        this.flashCol.set(look.paletteAccent);
      } else if (ev === 'checkpoint') {
        this.burst(lx, ly + 0.5, lz, 14, 2.2, new THREE.Color(themeForWorld(state.level.world).accent2), 0.6);
      } else if (ev === 'land') {
        this.burst(lx, ly - 0.25, lz, 5, 1.0, new THREE.Color(look.glow), 0.3);
      }
    }
  }

  private laneWorldZ(lane: number, level: Level): number {
    return level.lanes === 3 ? (lane - 1) * LANE_Z : 0;
  }

  private spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, col: THREE.Color, life = 0.5, size = 0.2): void {
    if (this.particles.length >= this.pMax) this.particles.shift();
    this.particles.push({
      x, y, z, vx, vy, vz,
      life, max: life, size,
      r: col.r, g: col.g, b: col.b,
    });
  }

  private burst(x: number, y: number, z: number, n: number, speed: number, col: THREE.Color, life: number): void {
    const count = this.quality === 'low' ? Math.max(4, Math.round(n * 0.5)) : n;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.2) * 1.4;
      const sp = speed * (0.35 + Math.random() * 0.85);
      this.spawnParticle(x, y, z, Math.cos(a) * sp * 0.7, e * sp + 0.6, Math.sin(a) * sp * 0.7, col, life * (0.6 + Math.random() * 0.6), 0.16 + Math.random() * 0.16);
    }
  }

  private updateParticles(dt: number): void {
    const arr = this.particles;
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.life -= dt;
      if (p.life <= 0) {
        arr.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 2.4 * dt;
    }
    const n = Math.min(arr.length, this.pMax);
    for (let i = 0; i < this.pMax; i++) {
      if (i < n) {
        const p = arr[i];
        const k = Math.max(0, p.life / p.max);
        this.pPos[i * 3] = p.x;
        this.pPos[i * 3 + 1] = p.y;
        this.pPos[i * 3 + 2] = p.z;
        this.pCol[i * 3] = p.r * k;
        this.pCol[i * 3 + 1] = p.g * k;
        this.pCol[i * 3 + 2] = p.b * k;
      } else {
        this.pPos[i * 3] = 0;
        this.pPos[i * 3 + 1] = -999;
        this.pPos[i * 3 + 2] = 0;
        this.pCol[i * 3] = 0;
        this.pCol[i * 3 + 1] = 0;
        this.pCol[i * 3 + 2] = 0;
      }
    }
    this.pGeo.setDrawRange(0, n);
    (this.pGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.pGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateTrail(dt: number, showcase: boolean): void {
    const look = this.lastLook;
    if (!look) return;
    if (!showcase && this.lastState) {
      const s = this.lastState;
      const p = s.player;
      const lx = (p.x + p.w / 2) * S - START_X * S;
      const ly = (GROUND_Y - (p.y + p.h / 2)) * S;
      const lz = curveZ(lx) + this.laneWorldZ(p.lane, s.level);
      const head = this.trailPts[0];
      if (!head || Math.abs(head.x - lx) + Math.abs(head.y - ly) + Math.abs(head.z - lz) > 0.05) {
        this.trailPts.unshift({ x: lx, y: ly, z: lz });
      }
      while (this.trailPts.length > this.trailMax) this.trailPts.pop();
    } else if (showcase) {
      // Soft idle ribbon behind Lumen.
      const t = this.time;
      const lx = 0;
      const ly = 1.15 + Math.sin(t * 1.3) * 0.12 + 0.1;
      const lz = 0;
      const head = this.trailPts[0];
      if (!head || Math.abs(head.x - lx) + Math.abs(head.y - ly) + Math.abs(head.z - lz) > 0.04) {
        this.trailPts.unshift({ x: lx - 0.2, y: ly, z: lz + Math.sin(t * 2.2) * 0.08 });
      }
      while (this.trailPts.length > this.trailMax) this.trailPts.pop();
    }
    const n = Math.min(this.trailPts.length, this.trailMax);
    const cA = new THREE.Color(look.trailA);
    const cB = new THREE.Color(look.trailB);
    const width = 0.2;
    for (let i = 0; i < this.trailMax; i++) {
      const k = i / (this.trailMax - 1);
      const pt = this.trailPts[Math.min(i, n - 1)];
      if (!pt || i >= n) {
        this.trailPos[i * 6] = this.trailPos[i * 6 + 3] = 0;
        this.trailPos[i * 6 + 1] = this.trailPos[i * 6 + 4] = -999;
        this.trailPos[i * 6 + 2] = this.trailPos[i * 6 + 5] = 0;
        this.trailCol[i * 6] = this.trailCol[i * 6 + 3] = 0;
        this.trailCol[i * 6 + 1] = this.trailCol[i * 6 + 4] = 0;
        this.trailCol[i * 6 + 2] = this.trailCol[i * 6 + 5] = 0;
        continue;
      }
      const w = width * (1 - k * 0.75);
      // Ribbon lies flat behind Lumen (width across the lane axis), so the
      // chase camera sees it as a luminous wake on the path.
      this.trailPos[i * 6] = pt.x;
      this.trailPos[i * 6 + 1] = pt.y - 0.05;
      this.trailPos[i * 6 + 2] = pt.z + w;
      this.trailPos[i * 6 + 3] = pt.x;
      this.trailPos[i * 6 + 4] = pt.y - 0.05;
      this.trailPos[i * 6 + 5] = pt.z - w;
      const fade = (1 - k) * (1 - k);
      const r = (cA.r + (cB.r - cA.r) * k) * fade;
      const g = (cA.g + (cB.g - cA.g) * k) * fade;
      const b = (cA.b + (cB.b - cA.b) * k) * fade;
      this.trailCol[i * 6] = this.trailCol[i * 6 + 3] = r;
      this.trailCol[i * 6 + 1] = this.trailCol[i * 6 + 4] = g;
      this.trailCol[i * 6 + 2] = this.trailCol[i * 6 + 5] = b;
    }
    this.trailGeo.setDrawRange(0, Math.max(0, n - 1) * 6);
    (this.trailGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.trailGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  renderGame(state: RunState, look: RenderLook, dtRaw: number, ghostPose: GhostPose | null = null, second?: { state: RunState; look: RenderLook }): void {
    if (this.fallback) {
      this.fallback.renderGame(state, look, dtRaw);
      return;
    }
    if (!this.renderer) return;
    if (!this.inDuoRender) {
      this.duoActive = false;
      this.duoStats = null;
    }
    this.resize();
    if (this.trailMesh) this.trailMesh.visible = !this.duoLight;
    if (this.particlePoints) this.particlePoints.visible = !this.duoLight;
    if (this.lumen2 && !second) this.lumen2.visible = false;
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.time += dt;
    this.runTime += dt;
    this.lastState = state;
    const level = state.level;
    const theme = themeForLevel(level);
    if (!this.gameplayActive) {
      // Coming from the menu on a direct jump: no transition source.
      this.transT = 1;
      this.gameplayActive = true;
    }
    this.ensureGameScene(level, theme);
    this.applyLook(look);
    if (this.showcaseGroup) this.showcaseGroup.visible = false;
    if (this.gameGroup) this.gameGroup.visible = true;
    const sc = this.gameScene!;
    const p = state.player;
    const lanes = sc.lane;
    const laneZ = this.laneWorldZ(p.lane, level);
    const px = p.x + p.w / 2;
    const lx = (px - START_X) * S;
    const ly = (GROUND_Y - (p.y + p.h / 2)) * S;
    const lz = curveZ(lx) + laneZ;

    // Lane smoothing for the camera (gives the soft tilt in lane changes).
    const dz = laneZ - this.laneZSmoothed;
    this.laneZSmoothed += dz * Math.min(1, dt * 11);
    this.laneVel += ((dz / Math.max(dt, 0.001)) - this.laneVel) * Math.min(1, dt * 9);

    // ── Lumen
    this.lumen.visible = true;
    // v2.3 Duo split: each half keeps the essentials (body, head, inner, wings) to stay within 40 draw calls.
    const slim = this.duoSplitRender;
    if (this.lumenAura) this.lumenAura.visible = !slim;
    if (this.halo) this.halo.visible = !slim;
    this.lumenSprite.visible = !slim;
    this.lumenInner.visible = !slim;
    const dead = state.dead && !state.finished;
    if (dead) this.deathT = Math.min(this.deathT + dt, 1.4);
    else if (!state.dead) this.deathT = 0;
    const air = !p.grounded;
    const jumping = air && p.vy < -20;
    const falling = air && p.vy > -20;
    const dashing = p.dashTimer > 0;
    const finished = state.finished;
    this.animT += dt * (p.grounded ? 13.5 : dashing ? 20 : 7);
    const runBob = p.grounded ? Math.abs(Math.sin(this.animT)) * 0.07 : 0;
    const squash = clamp(p.squash, -0.5, 0.6);
    let lxOff = 0;
    let lyOff = ly + runBob + 0.02;
    let rotZ = 0;
    let rotY = -Math.atan(curveSlope(lx)) + Math.sin(this.animT * 0.5) * 0.05;
    let scaleX = 1;
    let scaleY = 1 + squash * 0.25;
    let scaleZ = 1;
    if (dead) {
      const k = this.deathT;
      lyOff = Math.max(0.1, ly - k * k * 9);
      rotZ = k * 6.5;
      rotY += k * 3.2;
      scaleX = Math.max(0.2, 1 - k * 0.45);
      scaleY = scaleX;
      this.spriteMat.opacity = Math.max(0, 0.5 - k * 0.45);
    } else {
      this.spriteMat.opacity = 0.48 + Math.sin(this.time * 5) * 0.07;
      if (jumping) {
        rotZ = -0.18 - clamp(-p.vy / 900, 0, 0.25);
        scaleY = 1.08;
        scaleX = 0.96;
      } else if (falling) {
        rotZ = 0.12;
        scaleY = 0.95;
      }
      if (dashing) {
        scaleX = 1.75;
        scaleY = 0.82;
        scaleZ = 0.9;
        lxOff = 0.15;
      }
      if (finished) {
        lyOff += Math.abs(Math.sin(this.runTime * 4)) * 0.2;
        rotY += Math.sin(this.runTime * 3) * 0.4;
      }
    }
    this.lumen.position.set(lx + lxOff, lyOff, lz);
    this.lumen.rotation.set(0, rotY, rotZ);
    this.lumen.scale.set(scaleX, scaleY, scaleZ);
    const flapBase = dead ? -0.9 : dashing ? -0.9 : jumping ? -0.5 + Math.sin(this.animT * 1.4) * 0.45 : falling ? 0.75 + Math.sin(this.animT) * 0.25 : 0.28 + Math.sin(this.animT) * 0.42;
    this.wingL.rotation.z = flapBase;
    this.wingR.rotation.z = -flapBase;
    this.wingL.rotation.x = Math.sin(this.animT * 0.5) * 0.08;
    this.wingR.rotation.x = -Math.sin(this.animT * 0.5) * 0.08;
    this.halo.rotation.x = this.time * 2.2;
    this.bodyMat.emissiveIntensity = dashing ? 1.05 : dead ? 0.25 : 0.52 + Math.sin(this.time * 5) * 0.08;
    this.innerMat.color.set(look.core);
    this.lumenSprite.scale.setScalar(dashing ? 2.6 : 1.95 + Math.sin(this.time * 5) * 0.12);
    this.playerLight.position.set(lx, ly + 0.4, lz + 0.7);
    this.playerLight.intensity = dead ? 0.8 : dashing ? 6.5 : 3.2;

    // ── v2.3 Duo co-op: player 2's Lumen in the same scene (own wing/trail colour, same camera).
    if (second && this.lumen2) {
      const p2 = second.state.player;
      const px2 = p2.x + p2.w / 2;
      const lx2 = (px2 - START_X) * S;
      const ly2 = (GROUND_Y - (p2.y + p2.h / 2)) * S + 0.05 + Math.abs(Math.sin(this.animT * 0.9 + 1.7)) * (p2.grounded ? 0.07 : 0);
      const lz2 = curveZ(lx2) + this.laneWorldZ(p2.lane, level);
      const dead2 = second.state.dead && !second.state.finished;
      this.lumen2.visible = true;
      this.lumen2.position.set(lx2, dead2 ? Math.max(0.1, ly2 - 0.6) : ly2, lz2);
      this.lumen2.rotation.set(0, -Math.atan(curveSlope(lx2)) + Math.sin(this.animT * 0.5 + 1) * 0.05, 0);
      const dashing2 = p2.dashTimer > 0;
      this.lumen2.scale.set(dashing2 ? 1.5 : 1, dashing2 ? 0.86 : 1, dashing2 ? 0.92 : 1);
      if (this.lumen2BodyMat) {
        this.lumen2BodyMat.color.set(second.look.core);
        this.lumen2BodyMat.emissive.set(second.look.glow);
        this.lumen2BodyMat.emissiveIntensity = dead2 ? 0.25 : 0.55 + Math.sin(this.time * 5 + 1.4) * 0.08;
      }
      this.lumen2InnerMat?.color.set(second.look.core);
      this.lumen2HaloMat?.color.set(second.look.glow);
      this.lumen2GlowMat?.color.set(second.look.glow);
      if (this.lumen2SpriteMat) this.lumen2SpriteMat.color.set(second.look.trailA);
      this.lumen2Sprite?.scale.setScalar(dashing2 ? 2.4 : 1.85 + Math.sin(this.time * 5 + 1.4) * 0.12);
    }

    // ── Animated scene bits
    if (sc.shards) {
      sc.shards.rotation.y = this.time * 1.9;
      const pulse = 1.1 + Math.sin(this.time * 4) * 0.25;
      (sc.shards.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse;
    }
    if (sc.orbs) {
      const t = this.runTime;
      const base = sc.orbs.base;
      for (let i = 0; i < base.length; i++) {
        const b = base[i];
        const ph = (t / b.period) * Math.PI * 2 + b.offset;
        const off = b.amp > 0 ? Math.sin(ph) * b.amp : 0;
        this.tmpObj.position.set(b.x + (b.axis === 'x' ? off : 0), b.y + (b.axis === 'y' ? off : 0), b.z);
        this.tmpObj.rotation.set(0, 0, 0);
        this.tmpObj.scale.setScalar(b.s);
        this.tmpObj.updateMatrix();
        sc.orbs.mesh.setMatrixAt(i, this.tmpObj.matrix);
      }
      sc.orbs.mesh.instanceMatrix.needsUpdate = true;
    }
    if (sc.bossCore) {
      sc.bossCore.rotation.y = this.time * 0.9;
      sc.bossCore.rotation.x = Math.sin(this.time * 0.6) * 0.3;
      if (sc.bossRing) {
        sc.bossRing.rotation.y = this.time * 0.7;
        sc.bossRing.rotation.x = Math.PI / 2 + Math.sin(this.time * 0.9) * 0.35;
      }
      // v2.1 boss 4: the Whale changes lane with each phase (lanes -1 / 0 / +1).
      if (lanes === 3 && level.id === 'boss4') {
        const targetZ = curveZ(sc.bossCore.position.x) + (Math.min(2, state.bossPhase) - 1) * LANE_Z;
        sc.bossCore.position.z += (targetZ - sc.bossCore.position.z) * Math.min(1, dt * 2.4);
        if (sc.bossRing) sc.bossRing.position.z = sc.bossCore.position.z;
      }
    }
    if (sc.bossAttacks && level.bossAttacks && state.options.mode === 'boss') {
      let n = 0;
      for (const a of level.bossAttacks) {
        if (state.beat < a.tellBeat || state.beat > a.hitBeat + a.activeBeats / 2) continue;
        const active = state.beat >= a.hitBeat - a.activeBeats / 2 && state.beat <= a.hitBeat + a.activeBeats / 2;
        const ax = (a.x + a.w / 2 - START_X) * S;
        const ay = (GROUND_Y - (a.y + a.h / 2)) * S;
        const list = a.lanes && lanes === 3 ? a.lanes : [1];
        const s = active ? 1 : 0.45;
        for (const l of list) {
          const az = curveZ(ax) + laneDepthOf(l, lanes === 3);
          this.tmpObj.position.set(ax, ay, az);
          this.tmpObj.rotation.set(this.time, this.time * 1.3, 0);
          if (a.kind === 'wave') this.tmpObj.scale.set(s * (a.w * S), s * (a.h * S), 1.7);
          else if (a.kind === 'bell') this.tmpObj.scale.set(s * (a.w * S) * 0.95, s * (a.h * S) * 0.85, s * (a.w * S) * 0.95);
          else if (a.kind === 'beam') {
            // v2.9 Le Prisme: a tall light beam slices the floor; a low beam is a wide glint just above it.
            this.tmpObj.rotation.set(0, 0, 0);
            if (a.h <= 50) this.tmpObj.scale.set(s * (a.w * S), s * (a.h * S), 1.9);
            else this.tmpObj.scale.set(s * (a.w * S) * 0.55, s * (a.h * S), 1.2);
          } else this.tmpObj.scale.set(s * (a.w * S), s * (a.h * S), s * (a.w * S));
          this.tmpObj.updateMatrix();
          if (n < sc.bossAttacks.instanceMatrix.count) {
            sc.bossAttacks.setMatrixAt(n, this.tmpObj.matrix);
            n++;
          }
        }
      }
      sc.bossAttacks.count = n;
      sc.bossAttacks.instanceMatrix.needsUpdate = true;
    }
    // v2.5 glass panes: broken panes shrink out of sight.
    if (sc.glass) {
      const gw = state.level.glassWalls ?? [];
      for (let i = 0; i < sc.glass.base.length; i++) {
        const b = sc.glass.base[i];
        const broken = Boolean(state.brokenGlass[i]);
        this.tmpObj.position.set(b.x, b.y, b.z);
        this.tmpObj.rotation.set(0, b.ry ?? 0, 0);
        this.tmpObj.scale.set(broken ? 0.0001 : b.sx, broken ? 0.0001 : b.sy, b.sz);
        this.tmpObj.updateMatrix();
        sc.glass.mesh.setMatrixAt(i, this.tmpObj.matrix);
      }
      void gw;
      sc.glass.mesh.instanceMatrix.needsUpdate = true;
    }
    // v2.7 echo locks: visible while the passage is solid, hidden while the echo holds it open.
    if (sc.echoLocks) {
      const locks = state.level.echoLocks ?? [];
      for (let i = 0; i < sc.echoLocks.base.length; i++) {
        const b = sc.echoLocks.base[i];
        const lk = locks[i];
        const solid = lk ? isEchoLockSolid(lk, state.echoArmed[i] ?? false, state.echoActBeats[i] ?? 0, state.beat) : true;
        const sca = solid ? 1 : 0.0001;
        this.tmpObj.position.set(b.x, b.y, b.z);
        this.tmpObj.rotation.set(0, 0, 0);
        this.tmpObj.scale.set(b.w * sca, b.h * sca, 0.5 * sca);
        this.tmpObj.updateMatrix();
        sc.echoLocks.mesh.setMatrixAt(i, this.tmpObj.matrix);
      }
      sc.echoLocks.mesh.instanceMatrix.needsUpdate = true;
    }
    // v2.9 crystals: full and shimmering inside their active window, broken stubs otherwise.
    if (sc.crystals) {
      const base = sc.crystals.base;
      for (let i = 0; i < base.length; i++) {
        const b = base[i];
        const active = isCrystalActive(b.crystal, state.beat);
        this.tmpObj.position.set(b.x, b.y, b.z);
        this.tmpObj.rotation.set(0, b.ry, 0);
        if (active) {
          const phaseBeats = crystalPhase(b.crystal, state.beat) * b.crystal.periodBeats;
          const wake = 0.28 + 0.72 * Math.min(1, phaseBeats / 0.35);
          const shimmer = 0.96 + 0.06 * Math.sin(this.time * 7 + i * 1.7);
          this.tmpObj.scale.set(b.sx * (0.82 + 0.18 * wake), b.sy * wake * shimmer, b.sz);
        } else {
          // Shattered: a few small shards left low on the lane, gone until the next cycle.
          this.tmpObj.position.set(b.x, b.y - b.sy * 1.25, b.z);
          this.tmpObj.scale.set(b.sx * 0.18, b.sy * 0.12, b.sz * 0.18);
        }
        this.tmpObj.updateMatrix();
        sc.crystals.mesh.setMatrixAt(i, this.tmpObj.matrix);
      }
      sc.crystals.mesh.instanceMatrix.needsUpdate = true;
    }
    // v2.9 rhythm markers: pulsing luminous posts on the beat.
    if (sc.markers) {
      const pulse = 0.86 + 0.26 * Math.abs(Math.sin(Math.PI * state.beat));
      for (let i = 0; i < sc.markers.base.length; i++) {
        const b = sc.markers.base[i];
        this.tmpObj.position.set(b.x, b.y, b.z);
        this.tmpObj.rotation.set(0, state.beat * 1.4 + i, 0);
        this.tmpObj.scale.set(1, 1.24 * pulse, 1);
        this.tmpObj.updateMatrix();
        sc.markers.mesh.setMatrixAt(i, this.tmpObj.matrix);
      }
      sc.markers.mesh.instanceMatrix.needsUpdate = true;
    }
    // v2.6 rotating needles: horizontal (open) on the beat, vertical (closed) halfway between beats.
    if (sc.needles) {
      for (let i = 0; i < sc.needles.base.length; i++) {
        const b = sc.needles.base[i];
        const rz = Math.PI / 2 - ((state.beat - b.beat) / b.period) * Math.PI;
        this.tmpObj.position.set(b.x, b.y, b.z);
        this.tmpObj.rotation.set(0, 0, rz);
        this.tmpObj.scale.set(b.w, b.h, 0.45);
        this.tmpObj.updateMatrix();
        sc.needles.mesh.setMatrixAt(i, this.tmpObj.matrix);
      }
      sc.needles.mesh.instanceMatrix.needsUpdate = true;
    }
    // v2.1 floating slabs and tide water follow the beat.
    if (sc.floatSlabs) {
      const base = sc.floatSlabs.base;
      for (let i = 0; i < base.length; i++) {
        const b = base[i];
        const beatR = beatAtX(state.level, b.wx, state.beat);
        const off = b.amp * Math.sin((2 * Math.PI * (beatR + b.offsetBeats)) / b.periodBeats);
        this.tmpObj.position.set(b.x, b.y + off, b.z);
        this.tmpObj.rotation.set(0, b.ry, 0);
        this.tmpObj.scale.set(b.sx, b.sy, b.sz);
        this.tmpObj.updateMatrix();
        sc.floatSlabs.mesh.setMatrixAt(i, this.tmpObj.matrix);
      }
      sc.floatSlabs.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const w of sc.waters) {
      w.mesh.position.y = (GROUND_Y - tideWaterY(w.zone, state.beat)) * S;
      w.mat.uniforms.uTime.value = this.time;
    }
    // v2.1 ghost
    if (sc.ghost) {
      if (ghostPose) {
        const gx = (ghostPose.x + PLAYER_W / 2 - START_X) * S;
        const gy = (GROUND_Y - ghostPose.y) * S + Math.sin(this.time * 4.2) * 0.05;
        const gz = curveZ(gx) + laneDepthOf(Math.round(ghostPose.lane), lanes === 3);
        sc.ghost.position.set(gx, gy, gz);
        sc.ghost.rotation.y = -Math.atan(curveSlope(gx));
        sc.ghost.visible = true;
      } else {
        sc.ghost.visible = false;
      }
    }
    if (sc.finishRing) {
      const mat = sc.finishRing.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.1 + Math.sin(this.time * 3) * 0.35;
    }
    if (sc.checkpointRing) {
      const mat = sc.checkpointRing.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = state.checkpointReached ? 0.5 : 1.1 + Math.sin(this.time * 3.4) * 0.35;
    }

    // ── Trail & particles
    this.updateTrail(dt, false);
    this.eventTimer -= dt;
    if (this.eventTimer <= 0 && !dead && !finished) {
      this.eventTimer = 0.075;
      if (look.particlesId === 'lucioles' || look.particlesId === 'braises' || look.particlesId === 'confettis' || look.particlesId === 'cristaux' || look.particlesId === 'pierre' || look.particlesId === 'cloches' || look.particlesId === 'ondes' || look.particlesId === 'reflets' || look.particlesId === 'embruns' || look.particlesId === 'bulles') {
        const col = look.particlesId === 'lucioles' ? '#fff2a8' : look.particlesId === 'braises' ? '#ffb347' : look.particlesId === 'cristaux' ? '#d6f5ff' : look.particlesId === 'pierre' ? '#e8d2b0' : look.particlesId === 'cloches' ? '#ffc15a' : look.particlesId === 'ondes' ? '#9ad7ff' : look.particlesId === 'reflets' ? '#b99cff' : look.particlesId === 'embruns' ? '#e0ffff' : look.particlesId === 'bulles' ? '#8fe8f0' : '#ffd36a';
        this.spawnParticle(lx - 0.25 + (Math.random() - 0.5) * 0.3, ly + (Math.random() - 0.5) * 0.4, lz + (Math.random() - 0.5) * 0.3, -0.5 - Math.random() * 0.6, 0.2 + Math.random() * 0.5, (Math.random() - 0.5) * 0.4, new THREE.Color(col), 0.55, 0.14);
      }
    }
    this.updateParticles(dt);

    // ── Camera: behind Lumen, slight elevation, soft tilt in turns and falls.
    const speed = clamp(Math.abs(p.vx) / 380, 0, 2.4);
    const back = 5.4;
    const camX = lx - back;
    const camBaseY = 2.55 + ly * 0.2;
    const laneTrack = this.laneZSmoothed;
    // The camera rides the winding path in Lumen's local frame, so Lumen stays
    // centred while the world visibly snakes ahead; lane depth shifts the view.
    const camTarget = new THREE.Vector3(
      camX,
      camBaseY + (p.grounded ? 0 : clamp(ly - 1.6, -1.2, 2.2) * 0.25),
      curveZ(lx) + laneTrack * 0.8 + (curveZ(camX) - curveZ(lx)),
    );
    const lookTarget = new THREE.Vector3(lx + 1.9, ly + 1.0 + (lanes === 3 ? 0.15 : 0), curveZ(lx) + laneTrack * 0.9 + (curveZ(lx + 1.9) - curveZ(lx)));
    if (!this.camReady) {
      this.camPos.copy(camTarget);
      this.camLook.copy(lookTarget);
      this.camReady = true;
    } else {
      const kPos = 1 - Math.exp(-dt * 7.5);
      const kLook = 1 - Math.exp(-dt * 11);
      this.camPos.lerp(camTarget, kPos);
      this.camLook.lerp(lookTarget, kLook);
    }
    // Roll: turns (path slope), lane changes, falls.
    const slope = curveSlope(lx);
    const fallTilt = dead ? clamp(this.deathT * 0.3, 0, 0.3) : air ? clamp(p.vy / 1400, -0.14, 0.16) : 0;
    const rollTarget = clamp(-slope * 0.16 - this.laneVel * 0.045 + fallTilt, -0.2, 0.2);
    this.camRoll += (rollTarget - this.camRoll) * Math.min(1, dt * 5.5);

    this.camera.position.copy(this.camPos);
    this.camera.up.set(0, 1, 0);
    this.tmpCam.position.copy(this.camPos);
    this.tmpCam.up.set(0, 1, 0);
    this.tmpCam.lookAt(this.camLook);
    this.camera.quaternion.copy(this.tmpCam.quaternion);
    this.camera.rotateZ(this.camRoll);

    // Menu → game dolly transition.
    if (this.transT < 1) {
      this.transT = Math.min(1, this.transT + dt / 1.15);
      const e = this.transT < 0.5 ? 4 * this.transT ** 3 : 1 - Math.pow(-2 * this.transT + 2, 3) / 2;
      const tx = this.camera.position.x;
      const ty = this.camera.position.y;
      const tz = this.camera.position.z;
      this.camera.position.set(
        this.transFrom.x + (tx - this.transFrom.x) * e,
        this.transFrom.y + (ty - this.transFrom.y) * e,
        this.transFrom.z + (tz - this.transFrom.z) * e,
      );
      this.camera.quaternion.copy(this.transFromQuat).slerp(this.camera.quaternion, e);
    }

    // FOV breathing: wider with speed and dashes, tighter on death.
    this.fovKick *= Math.exp(-dt * 4.5);
    const fovTarget = 53 + clamp((speed - 1) * 4, 0, 8) + this.fovKick - (dead ? 6 : 0);
    this.camera.fov += (fovTarget - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();

    // Camera shake on death / finish.
    this.flash = Math.max(0, this.flash - dt * 1.8);
    if (this.flash > 0.01) {
      const s = this.flash * 0.22;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.renderer.toneMappingExposure = 1.05 + this.flash * 0.8;
    } else {
      this.renderer.toneMappingExposure = this.quality === 'low' ? 1.1 : 1.05;
    }

    // Sun follows the runner so shadows stay crisp around Lumen.
    this.sun.position.set(lx + 6, 14, curveZ(lx) + 7);
    this.sun.target.position.set(lx + 2, 0.5, curveZ(lx + 2));
    this.sun.target.updateMatrixWorld();
    this.sun.shadow.camera.left = -16;
    this.sun.shadow.camera.right = 16;
    this.sun.shadow.camera.top = 16;
    this.sun.shadow.camera.bottom = -16;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 60;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.castShadow = !this.reducedShadow && this.quality !== 'low' && !this.duoLight;

    // Fog hugs the world theme.
    this.fog.color.set(theme.mid).lerp(new THREE.Color(theme.ink), 0.35);

    this.renderer.render(this.scene, this.camera);
    this.captureStats();
  }

  /** v2.3 Duo: render both runs — horizontal split screen (two scissored views) or co-op (same view, two Lumens). */
  renderDuo(a: RunState, lookA: RenderLook, b: RunState, lookB: RenderLook, dt: number, split: boolean): void {
    if (this.fallback) {
      this.fallback.renderGame(a, lookA, dt);
      return;
    }
    if (!this.renderer) return;
    this.resize();
    this.duoActive = true;
    this.inDuoRender = true;
    if (split) {
      const w = this.cssW;
      const h = this.cssH;
      const half = Math.floor(w / 2);
      this.duoSplitAspect = half / Math.max(1, h);
      const r = this.renderer;
      this.duoSplitRender = true;
      r.setScissorTest(true);
      r.setViewport(0, 0, half, h);
      r.setScissor(0, 0, half, h);
      this.renderGame(a, lookA, dt, null);
      const c1 = r.info.render.calls;
      const t1 = r.info.render.triangles;
      r.setViewport(half, 0, w - half, h);
      r.setScissor(half, 0, w - half, h);
      this.renderGame(b, lookB, dt, null);
      const c2 = r.info.render.calls;
      const t2 = r.info.render.triangles;
      this.duoStats = { drawCalls: c1 + c2, triangles: t1 + t2 };
      this.duoSplitRender = false;
      r.setScissorTest(false);
      r.setViewport(0, 0, w, h);
      this.duoSplitAspect = null;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    } else {
      this.duoStats = null;
      this.renderGame(a, lookA, dt, null, { state: b, look: lookB });
    }
    this.inDuoRender = false;
  }

  private captureStats(): void {
    if (!this.renderer) return;
    const info = this.renderer.info;
    this.lastStats = {
      engine: 'three',
      quality: this.quality,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      lights: 3,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
      pixelRatio: this.renderer.getPixelRatio(),
      lanes: this.gameplayActive ? this.gameScene?.lane ?? 1 : 1,
    };
  }

  // ───────────────────────────────────────────────────────── portraits

  drawPortrait(target: HTMLCanvasElement, look: RenderLook, timeMs: number, opts: { skinOnly?: boolean } = {}): void {
    if (this.portrait) {
      this.portrait.drawPortrait(target, look, timeMs, opts);
      return;
    }
    if (this.portraitLoading) return;
    this.portraitLoading = true;
    // Le portrait est dessiné par le moteur 2D, chargé lui aussi à la demande.
    this.pendingPortrait = { target, look, timeMs, opts };
    void import('./renderer')
      .then(({ Renderer }) => {
        this.portraitLoading = false;
        if (!this.portrait) {
          const c = document.createElement('canvas');
          c.width = 4;
          c.height = 4;
          this.portrait = new Renderer(c);
        }
        const p = this.pendingPortrait;
        this.pendingPortrait = null;
        if (p) this.portrait.drawPortrait(p.target, p.look, p.timeMs, p.opts);
      })
      .catch(() => {
        this.portraitLoading = false;
        this.pendingPortrait = null;
      });
  }

  dispose(): void {
    if (this.fallback) return;
    this.clearGame();
    this.clearShowcase();
    const r = this.renderer;
    if (r) {
      this.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose?.();
      });
      r.dispose();
    }
  }
}
