// v2.6 — tiny core of the Atelier, kept separate so saves can validate custom
// levels without loading the full editor (codecs, compiler and 20 examples).

import { TRACKS } from '../audio/tracks';
import { WORLDS } from './worlds';

export type ElemType = 'T' | 'P' | 'R' | 'B' | 'F' | 'O' | 'L' | 'V' | 'W' | 'I' | 'E' | 'X' | '*' | 'C' | 'M';

export interface EditorElement {
  t: ElemType;
  c: number;
  r: number;
}

export interface EditorLevel {
  id: string;
  name: string;
  bpm: number;
  trackId: string;
  world: number;
  cols: number;
  rows: number;
  elements: EditorElement[];
  /** v2.2: best local run on this custom level. */
  bestTime?: number | null;
  stars?: number;
  completed?: boolean;
}

export const EDITOR_BPM_MIN = 80;
export const EDITOR_BPM_MAX = 190;
export const EDITOR_COLS_MIN = 12;
export const EDITOR_COLS_MAX = 48;
export const EDITOR_ROWS_MIN = 4;
export const EDITOR_ROWS_MAX = 8;

const VALID_ELEMS = new Set<ElemType>(['T', 'P', 'R', 'B', 'F', 'O', 'L', 'V', 'W', 'I', 'E', 'X', '*', 'C', 'M']);

let editorSeq = 0;
export function newEditorId(): string {
  editorSeq = (editorSeq + 1) % 100000;
  return `e${Date.now().toString(36)}${editorSeq.toString(36)}`;
}

function clampInt(v: unknown, lo: number, hi: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : fallback;
}

function asTrack(v: unknown): string {
  return typeof v === 'string' && TRACKS[v] ? v : 'eveil';
}

export function sanitizeEditorLevel(raw: unknown): EditorLevel | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const cols = clampInt(o.cols, EDITOR_COLS_MIN, EDITOR_COLS_MAX, 24);
  const rows = clampInt(o.rows, EDITOR_ROWS_MIN, EDITOR_ROWS_MAX, 6);
  const elements: EditorElement[] = [];
  if (Array.isArray(o.elements)) {
    let shards = 0;
    for (const e of o.elements.slice(0, 500)) {
      if (!Array.isArray(e) && (typeof e !== 'object' || e === null)) continue;
      const arr = Array.isArray(e) ? e : [e.t, e.c, e.r];
      const t = arr[0] as ElemType;
      if (!VALID_ELEMS.has(t)) continue;
      if (t === '*') {
        shards++;
        if (shards > 3) continue;
      }
      elements.push({ t, c: clampInt(arr[1], 0, cols - 1, 0), r: clampInt(arr[2], 0, rows - 1, 0) });
    }
  }
  return {
    id: typeof o.id === 'string' && /^[\w-]{1,32}$/.test(o.id) ? o.id : newEditorId(),
    name: (typeof o.name === 'string' ? o.name.trim().slice(0, 40) : '') || 'Niveau sans nom',
    bpm: clampInt(o.bpm, EDITOR_BPM_MIN, EDITOR_BPM_MAX, 130),
    trackId: asTrack(o.trackId),
    world: clampInt(o.world, 0, WORLDS.length - 1, 0),
    cols,
    rows,
    elements,
    bestTime: typeof o.bestTime === 'number' && Number.isFinite(o.bestTime) ? o.bestTime : null,
    stars: clampInt(o.stars, 0, 3, 0),
    completed: o.completed === true,
  };
}

export function normalizeEditorLevels(raw: unknown): EditorLevel[] {
  if (!Array.isArray(raw)) return [];
  const out: EditorLevel[] = [];
  const ids = new Set<string>();
  for (const item of raw.slice(0, 60)) {
    const lv = sanitizeEditorLevel(item);
    if (!lv || ids.has(lv.id)) continue;
    ids.add(lv.id);
    out.push(lv);
  }
  return out;
}
