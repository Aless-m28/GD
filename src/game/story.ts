// Le Récit de VELUM — a short French narrative in ten fragments, unlocked by
// playing. Two secondary characters accompany Lumen: Plume, a paper crane who
// blows on the thresholds, and the Régisseur des Heures, who runs the theatre
// where every second is played twice.

import type { SaveData } from './save';

export interface StoryContext {
  save: SaveData;
  worldCompleted: boolean[];
  bossesDefeated: number;
  completed: number;
}

export interface StoryFragment {
  id: string;
  order: number;
  chapter: string;
  title: string;
  speaker: string;
  paragraphs: string[];
  unlock: (c: StoryContext) => boolean;
  hint: string;
}

export interface StoryCharacter {
  id: string;
  name: string;
  role: string;
  description: string;
  color: string;
}

export const STORY_CHARACTERS: StoryCharacter[] = [
  {
    id: 'plume',
    name: 'Plume',
    role: 'Grue de papier, souffleuse des seuils',
    description:
      '',
    color: '#ffe1b0',
  },
  {
    id: 'regisseur',
    name: 'Le Régisseur des Heures',
    role: 'Maître de scène du Théâtre des Heures',
    description:
      '',
    color: '#ff8fa3',
  },
];

export const STORY: StoryFragment[] = [
  {
    id: 'seuil',
    order: 0,
    chapter: 'Prologue',
    title: 'Le Seuil',
    speaker: 'Narrateur',
    paragraphs: [],
    unlock: () => true,
    hint: 'Toujours disponible',
  },
  {
    id: 'grue',
    order: 1,
    chapter: 'Après L’Atelier des Aubes',
    title: 'La Grue de Papier',
    speaker: 'Plume',
    paragraphs: [],
    unlock: (c) => Boolean(c.worldCompleted[0]),
    hint: 'Terminer les 4 niveaux de L’Atelier des Aubes',
  },
  {
    id: 'marees',
    order: 2,
    chapter: 'Après Le Jardin des Marées',
    title: 'Ce que la Mer Retient',
    speaker: 'Plume',
    paragraphs: [],
    unlock: (c) => Boolean(c.worldCompleted[1]),
    hint: 'Terminer les 4 niveaux du Jardin des Marées',
  },
  {
    id: 'encre',
    order: 3,
    chapter: 'Après La Bibliothèque des Échos',
    title: 'L’Encre se Souvient',
    speaker: 'Narrateur',
    paragraphs: [],
    unlock: (c) => Boolean(c.worldCompleted[2]),
    hint: 'Terminer les 4 niveaux de La Bibliothèque des Échos',
  },
  {
    id: 'regisseur',
    order: 4,
    chapter: 'Après L’Horloge de Verre',
    title: 'Le Régisseur des Heures',
    speaker: 'Le Régisseur',
    paragraphs: [],
    unlock: (c) => Boolean(c.worldCompleted[3]),
    hint: 'Terminer les 4 niveaux de L’Horloge de Verre',
  },
  {
    id: 'derniere_aube',
    order: 5,
    chapter: 'Après Le Cœur du Zénith',
    title: 'La Dernière Aube',
    speaker: 'Plume',
    paragraphs: [],
    unlock: (c) => Boolean(c.worldCompleted[4]),
    hint: 'Terminer les 5 niveaux du Cœur du Zénith',
  },
  {
    id: 'theatre',
    order: 6,
    chapter: 'Le Théâtre des Heures',
    title: 'Le Théâtre des Heures',
    speaker: 'Le Régisseur',
    paragraphs: [],
    unlock: (c) => Boolean(c.save.levels['l22']?.completed && c.save.levels['l23']?.completed),
    hint: 'Terminer « Le Rideau se Lève » et « Les Diapasons »',
  },
  {
    id: 'metronome',
    order: 7,
    chapter: 'Après Le Métronome',
    title: 'Le Premier Gardien',
    speaker: 'Le Régisseur',
    paragraphs: [],
    unlock: (c) => Boolean(c.save.bosses['boss1']?.defeated),
    hint: 'Vaincre Le Métronome',
  },
  {
    id: 'gardiens',
    order: 8,
    chapter: 'Après les trois Gardiens',
    title: 'Les Trois Gardiens',
    speaker: 'Plume et le Régisseur',
    paragraphs: [],
    unlock: (c) => c.bossesDefeated >= 3,
    hint: 'Vaincre les trois Gardiens des Heures',
  },
  {
    id: 'epilogue',
    order: 9,
    chapter: 'Épilogue',
    title: 'Quand le Rideau Tombe',
    speaker: 'Narrateur',
    paragraphs: [],
    unlock: (c) => c.completed >= 27 && c.bossesDefeated >= 3,
    hint: 'Terminer les 27 niveaux et vaincre les trois Gardiens',
  },
];

export const STORY_MAP: Record<string, StoryFragment> = Object.fromEntries(STORY.map((f) => [f.id, f]));

export function storyById(id: string): StoryFragment | undefined {
  return STORY_MAP[id];
}

export function storyIsUnlocked(def: StoryFragment, ctx: StoryContext): boolean {
  return def.unlock(ctx);
}

export function unlockedStoryIds(ctx: StoryContext): string[] {
  return STORY.filter((f) => f.unlock(ctx)).map((f) => f.id);
}

/** Fragments unlocked by progress but not read yet. */
export function unreadStoryIds(save: SaveData, ctx: StoryContext): string[] {
  const read = new Set(save.storyRead ?? []);
  return unlockedStoryIds(ctx).filter((id) => !read.has(id));
}
