// Lightweight metadata for La Chronique de Lumen (v2.8): the full bilingual
// texts live in chronicle.ts, loaded on demand with the story screen / museum.
// This tiny module lets the save, progression and menus know which chronicle
// fragments exist and when they unlock without pulling the texts into the home JS.

export const CHRONICLE_STAR_THRESHOLDS = [0, 6, 12, 20, 28, 38, 48, 58, 70, 82, 94, 106];
export const GUARDIANS_COUNT = 5;
export const CHRONICLE_COUNT = 12;
export const CHRONICLE_TOTAL = 13;
export const CHRONICLE_FINAL_ID = 'epilogue_final';
export const CHRONICLE_STAR_IDS: string[] = CHRONICLE_STAR_THRESHOLDS.map((_, i) => `chron_${String(i + 1).padStart(2, '0')}`);
export const CHRONICLE_IDS: string[] = [...CHRONICLE_STAR_IDS, CHRONICLE_FINAL_ID];

/** Ids of the chronicle fragments unlocked by a star count and a guardian count. */
export function chronicleIdsUnlocked(stars: number, bossesDefeated: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < CHRONICLE_STAR_IDS.length; i++) {
    if (stars >= CHRONICLE_STAR_THRESHOLDS[i]) out.push(CHRONICLE_STAR_IDS[i]);
  }
  if (bossesDefeated >= GUARDIANS_COUNT) out.push(CHRONICLE_FINAL_ID);
  return out;
}

export function isChronicleFragmentId(id: string): boolean {
  return CHRONICLE_IDS.includes(id);
}
