// L'Atelier (v2.2): a complete, mouse-and-touch level editor. A level is a
// small grid of elements; editorToLevel() compiles it into a real playable
// Level (chrono, stars, death, restart), and a short text code lets players
// share it. 20 hand-made example levels show what the editor can do.

import { TRACKS } from '../audio/tracks';
import { LevelBuilder } from './builder';
import { GROUND_Y, Level, Mechanic, PLAYER_H, START_X } from './types';
import { WORLDS } from './worlds';

import {
  EDITOR_BPM_MIN,
  EDITOR_BPM_MAX,
  EDITOR_COLS_MIN,
  EDITOR_COLS_MAX,
  EDITOR_ROWS_MIN,
  EDITOR_ROWS_MAX,
  newEditorId,
  sanitizeEditorLevel,
} from './editor_core';
import type { ElemType, EditorElement, EditorLevel } from './editor_core';
export {
  EDITOR_BPM_MIN,
  EDITOR_BPM_MAX,
  EDITOR_COLS_MIN,
  EDITOR_COLS_MAX,
  EDITOR_ROWS_MIN,
  EDITOR_ROWS_MAX,
  sanitizeEditorLevel,
  normalizeEditorLevels,
} from './editor_core';
export type { ElemType, EditorElement, EditorLevel } from './editor_core';

export interface EditorToolDef {
  t: ElemType | 'erase';
  label: string;
  icon: string;
  hint: string;
}

/** Every element the editor can place, in palette order. */
export const EDITOR_TOOLS: EditorToolDef[] = [
  { t: 'T', label: 'Tuile', icon: 'grid', hint: 'Plateforme surélevée (une ligne au-dessus du sol).' },
  { t: 'P', label: 'Pique', icon: 'flame', hint: 'Piques au sol : saute par-dessus.' },
  { t: 'R', label: 'Ronce', icon: 'leaf', hint: 'Ronces larges : saute par-dessus.' },
  { t: 'B', label: 'Mur de rebond', icon: 'target', hint: 'Mur de tuiles avec ronces : charge-le pour rebondir plus haut.' },
  { t: 'F', label: 'Dalle flottante', icon: 'wave', hint: 'Plateforme qui monte et descend avec la musique.' },
  { t: 'O', label: 'Portail', icon: 'diamond', hint: 'Portail de fin : le niveau s’arrête ici.' },
  { t: 'L', label: 'Zone de couloir', icon: 'mirror', hint: 'Ouvre le niveau en trois couloirs (↑ / ↓).' },
  { t: 'V', label: 'Cruche de vitesse', icon: 'bolt', hint: 'Pad de vitesse : Lumen bondit vers l’avant.' },
  { t: 'W', label: 'Téléporteur', icon: 'sparkles', hint: 'Deux pads : le premier téléporte au second.' },
  { t: 'I', label: 'Bloc de rature', icon: 'quill', hint: 'Mur d’encre : rature-le en l’air (X).' },
  { t: 'E', label: 'Bloc d’écho', icon: 'wave', hint: 'Diapason et rideau : laisse ton écho ouvrir le passage.' },
  { t: 'X', label: 'Trou', icon: 'grid', hint: 'Vide dans le sol : saute-le.' },
  { t: '*', label: 'Fragment', icon: 'shard', hint: 'Fragment d’aurore (3 maximum).' },
  { t: 'erase', label: 'Gomme', icon: 'trash', hint: 'Efface un élément de la case.' },
];

/** v2.9 Atelier libre: the same palette plus crystal platforms and rhythm markers. */
export const LIBRE_TOOLS: EditorToolDef[] = [
  ...EDITOR_TOOLS.filter((t) => t.t !== 'erase'),
  { t: 'C', label: 'Cristal', icon: 'diamond', hint: 'Plateforme de cristal : elle s’éveille sur le tempo, se brise et revient au cycle suivant.' },
  { t: 'M', label: 'Marqueur de rythme', icon: 'wave', hint: 'Poste lumineux posé sur le temps : repère visuel du rythme.' },
  { t: 'erase', label: 'Gomme', icon: 'trash', hint: 'Efface un élément de la case.' },
];

export const EDITOR_TRACKS = ['eveil', 'opaline', 'marees', 'ressac', 'abysses', 'baleine', 'aiguille', 'contretemps', 'heures', 'inverse', 'jardins', 'cime', 'rideau', 'scene', 'verite', 'refraction', 'spectre', 'eclat_blanc', 'couronne_cristal', 'le_prisme'];
/** Height (px) between two grid rows. */
export const EDITOR_ROW_PX = 52;
/** First grid column sits at this beat. */
export const EDITOR_BEAT_OFFSET = 2;

export function newEditorLevel(): EditorLevel {
  return {
    id: newEditorId(),
    name: 'Mon niveau',
    bpm: 130,
    trackId: 'eveil',
    world: 0,
    cols: 24,
    rows: 6,
    elements: [
      { t: '*', c: 6, r: 0 },
      { t: 'P', c: 11, r: 0 },
      { t: '*', c: 16, r: 0 },
      { t: 'O', c: 21, r: 0 },
    ],
    bestTime: null,
    stars: 0,
    completed: false,
  };
}

/** v2.9 Atelier libre: a fresh level with a crystal, a rhythm marker, a trap and a portal. */
export function newLibreLevel(): EditorLevel {
  return {
    id: newEditorId(),
    name: 'Mon niveau libre',
    bpm: 140,
    trackId: 'refraction',
    world: 14,
    cols: 24,
    rows: 6,
    elements: [
      { t: '*', c: 6, r: 0 },
      { t: 'M', c: 8, r: 0 },
      { t: 'P', c: 11, r: 0 },
      { t: 'C', c: 15, r: 0 },
      { t: '*', c: 16, r: 1 },
      { t: 'M', c: 18, r: 0 },
      { t: 'O', c: 21, r: 0 },
    ],
    bestTime: null,
    stars: 0,
    completed: false,
  };
}

// ────────────────────────────────────────────────────────────── Share code

function b64encode(s: string): string {
  return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64decode(s: string): string {
  const p = s.replace(/-/g, '+').replace(/_/g, '/');
  return decodeURIComponent(escape(atob(p + '='.repeat((4 - (p.length % 4)) % 4))));
}

export const EDITOR_CODE_PREFIX = 'VLM3-';
/** v2.5: compressed level code. Also accepts legacy VLM2- codes when decoding. */
export const EDITOR_CODE_PREFIX_V3 = 'VLM3-';
export const EDITOR_CODE_PREFIX_V2 = 'VLM2-';
/** v2.9 Atelier libre: compressed code with crystals and rhythm markers. */
export const LIBRE_CODE_PREFIX = 'VLM9-';
export const LIBRE_CODE_PREFIX_V9 = 'VLM9-';

function bytesToB64(bytes: number[]): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b & 0xff);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64ToBytes(str: string): number[] {
  const p = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(p + '='.repeat((4 - (p.length % 4)) % 4));
  const out: number[] = [];
  for (let i = 0; i < bin.length; i++) out.push(bin.charCodeAt(i));
  return out;
}

/** Tiny LZSS compressor (window 4095, match 3..18 bytes). Pure and synchronous. */
function lzEncode(text: string): string {
  const data: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) data.push(c);
    else if (c < 0x800) data.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else data.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  const out: number[] = [];
  let i = 0;
  while (i < data.length) {
    const flagPos = out.length;
    out.push(0);
    let flags = 0;
    for (let k = 0; k < 8 && i < data.length; k++) {
      let bestLen = 0;
      let bestOff = 0;
      const maxLen = Math.min(18, data.length - i);
      const start = Math.max(0, i - 4095);
      for (let j = i - 1; j >= start; j--) {
        let l = 0;
        while (l < maxLen && data[j + l] === data[i + l]) l++;
        if (l > bestLen) {
          bestLen = l;
          bestOff = i - j;
          if (l === maxLen) break;
        }
      }
      if (bestLen >= 3) {
        out.push((bestOff >> 4) & 0xff, ((bestOff & 0xf) << 4) | (bestLen - 3));
        i += bestLen;
      } else {
        flags |= 1 << k;
        out.push(data[i]);
        i++;
      }
    }
    out[flagPos] = flags;
  }
  return bytesToB64(out);
}

function lzDecode(b64: string): string | null {
  const bytes = b64ToBytes(b64);
  const out: number[] = [];
  let i = 0;
  while (i < bytes.length) {
    const flags = bytes[i++];
    for (let k = 0; k < 8 && i < bytes.length; k++) {
      if (flags & (1 << k)) {
        out.push(bytes[i++]);
      } else {
        if (i + 1 >= bytes.length) return null;
        const b0 = bytes[i++];
        const b1 = bytes[i++];
        const off = (b0 << 4) | (b1 >> 4);
        const len = (b1 & 0xf) + 3;
        if (off <= 0 || off > out.length) return null;
        for (let l = 0; l < len; l++) out.push(out[out.length - off]);
      }
    }
  }
  let text = '';
  for (let j = 0; j < out.length; ) {
    const c = out[j++];
    if (c < 0x80) text += String.fromCharCode(c);
    else if (c < 0xe0 && j < out.length) text += String.fromCharCode(((c & 0x1f) << 6) | (out[j++] & 0x3f));
    else if (j + 1 < out.length) {
      const c2 = out[j++];
      const c3 = out[j++];
      text += String.fromCharCode(((c & 0x0f) << 12) | ((c2 & 0x3f) << 6) | (c3 & 0x3f));
    } else return null;
  }
  try {
    return decodeURIComponent(escape(text));
  } catch {
    return text;
  }
}

interface SharePayload {
  v: number;
  n: unknown;
  b: unknown;
  t: unknown;
  w: unknown;
  c: unknown;
  r: unknown;
  e: unknown;
  a?: unknown;
  s?: unknown;
}

function payloadFromLevel(lv: EditorLevel): Record<string, unknown> {
  return {
    v: 3,
    n: lv.name,
    b: lv.bpm,
    t: lv.trackId,
    w: lv.world,
    c: lv.cols,
    r: lv.rows,
    e: lv.elements.map((e) => [e.t, e.c, e.r]),
  };
}

function levelFromPayload(raw: SharePayload): EditorLevel | null {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.v !== 2 && raw.v !== 3 && raw.v !== 4) return null;
  return sanitizeEditorLevel({
    id: newEditorId(),
    name: raw.n,
    bpm: raw.b,
    trackId: raw.t,
    world: raw.w,
    cols: raw.c,
    rows: raw.r,
    elements: raw.e,
  });
}

/** Short shareable text code: VLM3-<base64url of LZSS-compressed compact JSON>. */
export function encodeEditorCode(lv: EditorLevel): string {
  return EDITOR_CODE_PREFIX_V3 + lzEncode(JSON.stringify(payloadFromLevel(lv)));
}

/** v2.9 Atelier libre code: VLM9-<base64url of LZSS-compressed compact JSON (v4)>. */
export function encodeLibreCode(lv: EditorLevel): string {
  const payload = payloadFromLevel(lv);
  payload.v = 4;
  return LIBRE_CODE_PREFIX_V9 + lzEncode(JSON.stringify(payload));
}

/** Parse an Atelier libre code (VLM9-), also tolerant of legacy VLM3-/VLM2- codes. */
export function decodeLibreCode(code: string): EditorLevel | null {
  const text = code.trim().replace(/\s+/g, '');
  try {
    if (text.startsWith(LIBRE_CODE_PREFIX_V9)) {
      const json = lzDecode(text.slice(LIBRE_CODE_PREFIX_V9.length));
      if (json === null) return null;
      return levelFromPayload(JSON.parse(json) as SharePayload);
    }
    return decodeEditorCode(text);
  } catch {
    return null;
  }
}

/** Challenge code: a full level plus the creator's name and score, still offline. */
export function encodeDefiCode(lv: EditorLevel, author = 'Ami', score = 1500): string {
  const payload = payloadFromLevel(lv);
  payload.v = 3;
  payload.a = String(author || 'Ami').slice(0, 24);
  payload.s = Math.max(0, Math.round(score));
  return EDITOR_CODE_PREFIX_V3 + lzEncode(JSON.stringify(payload));
}

/** Parse a share code (VLM3- compressed, or legacy VLM2-); returns a sanitised EditorLevel or null. */
export function decodeEditorCode(code: string): EditorLevel | null {
  const text = code.trim().replace(/\s+/g, '');
  try {
    if (text.startsWith(EDITOR_CODE_PREFIX_V3) || text.startsWith(LIBRE_CODE_PREFIX_V9)) {
      const prefix = text.startsWith(LIBRE_CODE_PREFIX_V9) ? LIBRE_CODE_PREFIX_V9 : EDITOR_CODE_PREFIX_V3;
      const json = lzDecode(text.slice(prefix.length));
      if (json === null) return null;
      return levelFromPayload(JSON.parse(json) as SharePayload);
    }
    if (text.startsWith(EDITOR_CODE_PREFIX_V2)) {
      const raw = JSON.parse(b64decode(text.slice(EDITOR_CODE_PREFIX_V2.length))) as SharePayload;
      return levelFromPayload(raw);
    }
    return null;
  } catch {
    return null;
  }
}

export interface DefiCode {
  level: EditorLevel;
  author: string;
  score: number;
}

/** Parse a friend-challenge code (VLM3-, or legacy VLM2- without creator metadata). */
export function decodeDefiCode(code: string): DefiCode | null {
  const text = code.trim().replace(/\s+/g, '');
  let raw: SharePayload | null = null;
  try {
    if (text.startsWith(EDITOR_CODE_PREFIX_V3) || text.startsWith(LIBRE_CODE_PREFIX_V9)) {
      const prefix = text.startsWith(LIBRE_CODE_PREFIX_V9) ? LIBRE_CODE_PREFIX_V9 : EDITOR_CODE_PREFIX_V3;
      const json = lzDecode(text.slice(prefix.length));
      if (json === null) return null;
      raw = JSON.parse(json) as SharePayload;
    } else if (text.startsWith(EDITOR_CODE_PREFIX_V2)) {
      raw = JSON.parse(b64decode(text.slice(EDITOR_CODE_PREFIX_V2.length))) as SharePayload;
    } else return null;
  } catch {
    return null;
  }
  if (!raw) return null;
  const level = levelFromPayload(raw);
  if (!level) return null;
  const author = typeof raw.a === 'string' && raw.a.trim() ? raw.a.trim().slice(0, 24) : 'Un ami';
  const score = typeof raw.s === 'number' && Number.isFinite(raw.s) && raw.s >= 0 && raw.s <= 1e9 ? Math.round(raw.s) : 1500;
  return { level, author, score };
}

// ────────────────────────────────────────────────────────────── Compile to Level

export function editorMechanics(lv: EditorLevel): Mechanic[] {
  const set = new Set<Mechanic>(['jump', 'double', 'dash', 'chrono']);
  for (const e of lv.elements) {
    if (e.t === 'B') set.add('bounce');
    if (e.t === 'F') set.add('tide');
    if (e.t === 'I') set.add('rewrite');
    if (e.t === 'E') set.add('echo');
    if (e.t === 'L') set.add('lanes');
    if (e.t === 'C') set.add('crystal');
  }
  return [...set];
}

/** Compile an editor level into a real playable Level with cues, shards and a finish portal. */
export function editorToLevel(lv: EditorLevel): Level {
  const hadLanes = lv.elements.some((e) => e.t === 'L');
  const lengthBeats = lv.cols + 4;
  const meta = {
    id: `ed:${lv.id}`,
    index: 0,
    world: lv.world,
    name: lv.name,
    subtitle: `Niveau de l’Atelier · ${lv.bpm} BPM · ${WORLDS[lv.world]?.name ?? ''}`,
    difficulty: 'Normal' as const,
    bpm: lv.bpm,
    lengthBeats,
    trackId: lv.trackId,
    mechanics: editorMechanics(lv),
    lanes: hadLanes ? 3 : undefined,
    noMirror: true,
  };
  const b = new LevelBuilder(meta);
  const sorted = [...lv.elements].sort((a, b2) => a.c - b2.c || a.r - b2.r);
  // Raised platforms (for bounce ledges): world x ranges at their own height.
  const platforms: { x0: number; x1: number; height: number }[] = [];
  for (const e of sorted) {
    if (e.t === 'T' && e.r >= 1) {
      const bx = b.X(e.c + EDITOR_BEAT_OFFSET);
      platforms.push({ x0: bx, x1: bx + 1.6 * b.bpx, height: e.r * EDITOR_ROW_PX });
    }
  }
  const teleports: { beat: number; height: number }[] = [];
  let portalBeat: number | null = null;
  let echoCount = 0;
  for (const e of sorted) {
    const beat = e.c + EDITOR_BEAT_OFFSET;
    const height = e.r * EDITOR_ROW_PX;
    switch (e.t) {
      case 'X':
        b.gap(beat, 0.8, 'single');
        break;
      case 'T':
        if (e.r >= 1) {
          b.slab(beat, 1.6, height);
          b.cue(beat, 'jump', -62);
        }
        break;
      case 'P':
        b.thorn(beat, { w: 44, h: 32, lead: 88 });
        break;
      case 'R':
        b.thorn(beat, { w: 68, h: 32, lead: 88 });
        break;
      case 'B': {
        b.bounceWall(beat);
        // Ledge jump cue: launched from the nearest raised platform behind the wall (if any).
        const wallFace = b.X(beat) - 21;
        let ledge = platforms.filter((p) => p.x1 <= wallFace - 100).sort((p, q) => q.x1 - p.x1)[0];
        if (ledge) {
          // Jump cue near the platform's right edge, once Lumen has bounced and landed there.
          const dx = ledge.x1 - 6 - b.X(beat);
          b.ledgeJump(beat, dx, Math.max(80, ledge.height - 24));
        } else {
          b.ledgeJump(beat, -190, 80);
        }
        break;
      }
      case 'F':
        b.floatSlab(beat, 1.8, Math.max(14, height), { amp: 8, periodBeats: 4 });
        break;
      case 'V':
        b.boostPad(beat, { height });
        break;
      case 'W':
        teleports.push({ beat, height });
        break;
      case 'I':
        b.rewriteWall(beat);
        break;
      case 'E':
        if (echoCount < 3) {
          b.echoGate(beat);
          b.hint(beat - 0.5, 'Ton écho ouvre le rideau : passe le diapason et laisse-le sonner derrière toi.', 'Écho');
          echoCount++;
        }
        break;
      case 'C':
        b.crystalSlab(beat, 1.8, height, { cue: height > 0, shards: 0 });
        break;
      case 'M':
        b.marker(beat, height);
        break;
      case 'O':
        if (portalBeat === null || beat < portalBeat) portalBeat = beat;
        break;
      case '*':
        b.shardAt(beat, 30 + height);
        break;
      default:
        break;
    }
  }
  for (let i = 0; i + 1 < teleports.length; i += 2) {
    const a = teleports[i];
    const d = teleports[i + 1];
    // Land Lumen standing on the second pad, not inside a pit.
    b.teleportPair(a.beat, d.beat, { heightA: a.height, heightB: d.height });
  }
  const level = b.build();
  if (portalBeat !== null) {
    level.finishX = Math.round(b.X(portalBeat) + 8);
  }
  return level;
}

// ────────────────────────────────────────────────────────────── 20 example levels

function ex(id: string, name: string, world: number, bpm: number, trackId: string, cols: number, extra: [ElemType, number, number][], rows = 6): EditorLevel {
  const elements: EditorElement[] = extra.map(([t, c, r]) => ({ t, c, r }));
  elements.push({ t: 'O', c: cols - 2, r: 0 });
  return { id, name, bpm, trackId, world, cols, rows, elements, bestTime: null, completed: false, stars: 0 };
}

/** 20 hand-made examples showing every element of the editor. */
export const EXAMPLE_LEVELS: EditorLevel[] = [
  ex('ex01', 'Premiers Pas', 0, 110, 'eveil', 28, [
    ['*', 6, 0], ['P', 11, 0], ['*', 16, 0], ['P', 20, 0], ['*', 24, 0],
  ]),
  ex('ex02', 'Saut des Aubes', 0, 120, 'opaline', 30, [
    ['*', 6, 0], ['X', 11, 0], ['*', 15, 0], ['X', 20, 0], ['*', 25, 0],
  ]),
  ex('ex03', 'Ronces Jumelles', 1, 126, 'marees', 30, [
    ['*', 6, 0], ['R', 11, 0], ['*', 15, 0], ['R', 19, 0], ['P', 24, 0], ['*', 26, 0],
  ]),
  ex('ex04', 'Le Mur de Tuiles', 2, 172, 'jardins', 32, [
    ['*', 6, 0], ['T', 10, 3], ['T', 11, 3], ['T', 12, 3], ['T', 13, 3], ['*', 14, 3], ['B', 16, 0], ['R', 24, 0], ['*', 29, 0],
  ]),
  ex('ex05', 'Marées Flottantes', 3, 138, 'ressac', 32, [
    ['*', 6, 0], ['F', 11, 1], ['*', 14, 0], ['F', 19, 2], ['P', 24, 0], ['*', 28, 0],
  ]),
  ex('ex06', 'Trois Voies', 6, 140, 'cime', 32, [
    ['L', 3, 0], ['*', 6, 0], ['P', 12, 0], ['*', 18, 0], ['R', 22, 0], ['*', 28, 0],
  ]),
  ex('ex07', 'Cruche de Vitesse', 7, 146, 'baleine', 34, [
    ['*', 6, 0], ['V', 10, 0], ['P', 17, 0], ['*', 22, 0], ['R', 27, 0], ['*', 30, 0],
  ]),
  ex('ex08', 'Portail Express', 0, 130, 'aiguille', 24, [
    ['*', 5, 0], ['P', 9, 0], ['*', 12, 0], ['R', 15, 0], ['*', 18, 0], ['O', 20, 0],
  ]),
  ex('ex09', 'Rature d’Encre', 5, 134, 'contretemps', 32, [
    ['*', 6, 0], ['I', 13, 0], ['*', 18, 0], ['P', 23, 0], ['*', 28, 0],
  ]),
  ex('ex10', 'Écho du Diapason', 5, 136, 'rideau', 34, [
    ['*', 6, 0], ['E', 11, 0], ['*', 20, 0], ['R', 25, 0], ['*', 30, 0],
  ]),
  ex('ex11', 'Téléporteur', 8, 144, 'heures', 34, [
    ['*', 6, 0], ['W', 10, 0], ['W', 22, 0], ['*', 25, 0], ['P', 28, 0], ['*', 31, 0],
  ]),
  ex('ex12', 'Ronces et Piques', 1, 128, 'marees', 32, [
    ['*', 6, 0], ['R', 10, 0], ['P', 14, 0], ['*', 18, 0], ['R', 21, 0], ['P', 25, 0], ['*', 28, 0],
  ]),
  ex('ex13', 'Corniche', 3, 138, 'opaline', 32, [
    ['T', 11, 1], ['*', 12, 1], ['T', 18, 2], ['*', 19, 2], ['R', 25, 0], ['*', 28, 0],
  ]),
  ex('ex14', 'Double Corniche', 3, 150, 'heures', 34, [
    ['T', 10, 1], ['*', 11, 1], ['T', 15, 2], ['*', 16, 2], ['P', 22, 0], ['T', 25, 1], ['*', 26, 1],
  ]),
  ex('ex15', 'Ronces et Rebond', 2, 172, 'inverse', 34, [
    ['*', 6, 0], ['T', 11, 3], ['T', 12, 3], ['T', 13, 3], ['T', 14, 3], ['*', 15, 3], ['B', 17, 0], ['R', 26, 0], ['*', 31, 0],
  ]),
  ex('ex16', 'Course aux Éclats', 7, 148, 'abysses', 34, [
    ['T', 9, 1], ['*', 10, 1], ['T', 19, 2], ['*', 20, 2], ['P', 25, 0], ['*', 29, 0],
  ]),
  ex('ex17', 'L’Horloge du Portail', 8, 152, 'aiguille', 40, [
    ['*', 6, 0], ['P', 11, 0], ['*', 16, 0], ['R', 21, 0], ['*', 26, 0], ['P', 31, 0], ['T', 34, 1], ['O', 36, 0],
  ]),
  ex('ex18', 'Vitesse et Ronces', 7, 150, 'ressac', 34, [
    ['*', 6, 0], ['V', 9, 0], ['R', 15, 0], ['*', 19, 0], ['P', 24, 0], ['V', 27, 0], ['*', 30, 0],
  ]),
  ex('ex19', 'Tout en Un', 8, 156, 'inverse', 36, [
    ['L', 3, 0], ['*', 6, 0], ['W', 9, 0], ['W', 20, 0], ['V', 23, 0], ['R', 27, 0], ['*', 29, 0], ['P', 32, 0], ['*', 34, 0],
  ]),
  ex('ex20', 'Grande Traversée', 4, 160, 'inverse', 44, [
    ['*', 6, 0], ['P', 10, 0], ['R', 14, 0], ['*', 18, 0], ['F', 22, 1], ['X', 27, 0], ['*', 31, 0], ['T', 32, 3], ['T', 33, 3], ['T', 34, 3], ['T', 35, 3], ['B', 38, 0], ['R', 42, 0],
  ]),
];

export function isExampleId(id: string): boolean {
  return EXAMPLE_LEVELS.some((l) => l.id === id);
}

export function getExampleLevel(id: string): EditorLevel | undefined {
  return EXAMPLE_LEVELS.find((l) => l.id === id);
}

/** Starter palette preview helper: returns a playable Level for an editor level id (example or saved). */
export function editorLevelById(id: string, saved: EditorLevel[]): { level: EditorLevel; example: boolean } | null {
  const e = getExampleLevel(id);
  if (e) return { level: e, example: true };
  const s = saved.find((l) => l.id === id);
  return s ? { level: s, example: false } : null;
}

/** Exposed for tests and the editor preview: player height in px. */
export const EDITOR_PLAYER_H = PLAYER_H;
export const EDITOR_GROUND_Y = GROUND_Y;
export const EDITOR_START_X = START_X;
