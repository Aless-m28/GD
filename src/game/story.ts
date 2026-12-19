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
      'Une grue pliée dans une page arrachée au premier rêve. Elle ne parle qu’en soufflant sur les choses, et ses ailes savent reconnaître une porte avant qu’elle n’existe.',
    color: '#ffe1b0',
  },
  {
    id: 'regisseur',
    name: 'Le Régisseur des Heures',
    role: 'Maître de scène du Théâtre des Heures',
    description:
      'Personne ne l’a jamais vu sans son masque ni son carnet. Il compte les secondes comme d’autres comptent les répliques, et il n’aime pas qu’on lui vole la fin d’un acte.',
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
    paragraphs: [
      'Il existe, entre deux battements de cœur, un endroit que personne ne nomme et où tout le monde passe. On y arrive sans s’en rendre compte : on pose le pied sur une première marche, et la musique commence.',
      'Lumen s’éveille au bas de cette première marche, dans la lumière rose de l’Atelier des Aubes. Il ne sait rien de son nom, rien de sa tâche, rien de la porte qui l’attend au bout des cinq mondes. Il sait seulement marcher, sauter, et écouter.',
      'Au-dessus de lui, le rêve s’étire comme une partition. Quelque part, un rideau se lève déjà.',
    ],
    unlock: () => true,
    hint: 'Toujours disponible',
  },
  {
    id: 'grue',
    order: 1,
    chapter: 'Après L’Atelier des Aubes',
    title: 'La Grue de Papier',
    speaker: 'Plume',
    paragraphs: [
      'Quand Lumen franchit le dernier seuil des Aubes, un froissement se fait entendre. Une grue de papier se pose sur son épaule, pliée dans une page arrachée au premier rêve.',
      '« Je m’appelle Plume, souffle-t-elle. Je n’ai pas de voix, seulement du vent. » Elle tourne autour de lui une fois, deux fois. « Tu as réveillé les escaliers. C’est bien. Mais tu n’as encore rien vu : les mondes d’en bas se souviennent de ceux qui montent. »',
      'Avant de s’envoler, elle laisse tomber une phrase, légère comme une plume : « Quand tu ne sauras plus où est la sortie, écoute ton retard. »',
    ],
    unlock: (c) => Boolean(c.worldCompleted[0]),
    hint: 'Terminer les 4 niveaux de L’Atelier des Aubes',
  },
  {
    id: 'marees',
    order: 2,
    chapter: 'Après Le Jardin des Marées',
    title: 'Ce que la Mer Retient',
    speaker: 'Plume',
    paragraphs: [
      '« Tu as traversé le jardin noyé, dit Plume en secouant ses ailes mouillées. Les lotus se sont refermés derrière toi. Tu entends ? L’eau chante encore ta forme. »',
      'Elle explique que les marées retiennent tout : les pas, les chutes, les fleurs qu’on touche. Rien ne s’y perd, rien ne s’y efface. « C’est pour cela que la Bibliothèque peut exister, ajoute-t-elle. Une page est une marée qui a décidé de rester. »',
      'Puis elle devient sérieuse, ce qui, pour une grue de papier, consiste à ne plus bouger du tout : « Là où tu vas, il y a deux vérités pour chaque mur. Ne te fie pas à celle qui te barre la route. »',
    ],
    unlock: (c) => Boolean(c.worldCompleted[1]),
    hint: 'Terminer les 4 niveaux du Jardin des Marées',
  },
  {
    id: 'encre',
    order: 3,
    chapter: 'Après La Bibliothèque des Échos',
    title: 'L’Encre se Souvient',
    speaker: 'Narrateur',
    paragraphs: [
      'Dans la Bibliothèque, les livres volent et les pages se retournent toutes seules. Lumen apprend qu’un même rêve peut s’écrire à l’encre ou à l’or, et qu’il suffit de changer de vérité pour changer de chemin.',
      'Plume l’attend sur une étagère en équilibre. « Les Échos ne sont pas des fantômes, murmure-t-elle. Ce sont des moments qui ont oublié de s’arrêter. » Elle marque une pause. « Bientôt, l’un des tiens te suivra. Ne le chasse pas : il t’ouvrira des portes. »',
      'Tout au fond de la salle, une horloge de verre s’allume. Quelqu’un, derrière elle, referme un carnet.',
    ],
    unlock: (c) => Boolean(c.worldCompleted[2]),
    hint: 'Terminer les 4 niveaux de La Bibliothèque des Échos',
  },
  {
    id: 'regisseur',
    order: 4,
    chapter: 'Après L’Horloge de Verre',
    title: 'Le Régisseur des Heures',
    speaker: 'Le Régisseur',
    paragraphs: [
      '« Vous êtes en avance », dit l’homme au masque, sans lever les yeux de son carnet. Sa voix est précise comme une aiguille. « Sur ma scène, personne n’est jamais en avance. »',
      'Il se présente : Régisseur des Heures, gardien du Théâtre où l’on rejoue chaque seconde jusqu’à ce qu’elle soit juste. « Les cinq mondes que vous venez de traverser ne sont que la salle. Le Théâtre, lui, est derrière le rideau. Et derrière le rideau, il y a trois Gardiens qui n’aiment pas les intrus. »',
      'Plume se pose sur son carnet. Il soupire, déchire la page, la lui donne. « Tenez, grue. Puisque vous tenez à l’accompagner. » Puis, à Lumen : « Finissez le Zénith. Après, nous parlerons de votre dernière heure. »',
    ],
    unlock: (c) => Boolean(c.worldCompleted[3]),
    hint: 'Terminer les 4 niveaux de L’Horloge de Verre',
  },
  {
    id: 'derniere_aube',
    order: 5,
    chapter: 'Après Le Cœur du Zénith',
    title: 'La Dernière Aube',
    speaker: 'Plume',
    paragraphs: [
      'Le soleil noir s’est éteint, et pourtant il fait jour. « Tu as ouvert la dernière porte des cinq mondes, dit Plume. Regarde. »',
      'Devant Lumen, l’aube se plie comme un décor de théâtre. Derrière elle, il y a une scène, des rideaux rouges, une fosse d’orchestre vide et une horloge sans aiguilles. Au centre, un homme au masque attend, son carnet ouvert à la première page.',
      '« Le rêve n’était qu’une répétition, dit le Régisseur. Voici la générale. Il reste six tableaux à jouer, et trois Gardiens à convaincre. » Il sourit sous son masque. « Ne me faites pas regretter de vous avoir laissé entrer. »',
    ],
    unlock: (c) => Boolean(c.worldCompleted[4]),
    hint: 'Terminer les 5 niveaux du Cœur du Zénith',
  },
  {
    id: 'theatre',
    order: 6,
    chapter: 'Le Théâtre des Heures',
    title: 'Le Théâtre des Heures',
    speaker: 'Le Régisseur',
    paragraphs: [
      '« Ici, chaque seconde est jouée deux fois, explique le Régisseur en faisant défiler les tableaux. La première fois, on la vit. La seconde, on la corrige. »',
      'Il montre à Lumen les murs d’encre qui barrent la scène : « Un saut malheureux ? Réécrivez-le. La Rature efface le mur, et vous rend votre élan. » Puis il désigne les diapasons, ces fourches plantées dans le plancher : « Et votre retard, lui, ouvrira les rideaux d’écho. Ce que vous faites maintenant, votre écho le refera dans une seconde. Arrangez-vous pour qu’il vous soit utile. »',
      'Plume souffle sur les rideaux. « Les Gardiens arrivent, dit-elle. Ils comptent les mesures. Toi, tu comptes tes pas. »',
    ],
    unlock: (c) => Boolean(c.save.levels['l22']?.completed && c.save.levels['l23']?.completed),
    hint: 'Terminer « Le Rideau se Lève » et « Les Diapasons »',
  },
  {
    id: 'metronome',
    order: 7,
    chapter: 'Après Le Métronome',
    title: 'Le Premier Gardien',
    speaker: 'Le Régisseur',
    paragraphs: [
      'Le Métronome s’incline, fêlé de la base au sommet, et pour la première fois son tic-tac ralentit. « Trois paliers brisés, trois sceaux. Vous avez tenu la mesure », reconnaît le Régisseur.',
      'Il tend son carnet à Lumen. Une page porte une liste de noms, presque tous raturés. « Les Gardiens ne gardent pas le Théâtre, dit-il. Ils gardent la sortie. Chacun tient une des trois aiguilles de la dernière heure. »',
      'Plume se blottit contre l’épaule de Lumen. « Il en reste deux, murmure-t-elle. Et le dernier ne compte pas les secondes : il les remonte. »',
    ],
    unlock: (c) => Boolean(c.save.bosses['boss1']?.defeated),
    hint: 'Vaincre Le Métronome',
  },
  {
    id: 'gardiens',
    order: 8,
    chapter: 'Après les trois Gardiens',
    title: 'Les Trois Gardiens',
    speaker: 'Plume et le Régisseur',
    paragraphs: [
      'La Cantatrice se tait. L’Horloger Noir repose ses aiguilles. Sur la scène, les trois Gardiens ne sont plus que des statues de cire et d’encre, et l’horloge sans aiguilles attend.',
      '« Vous avez fait ce qu’aucun acteur n’avait réussi, dit le Régisseur en refermant son carnet. Vous avez volé la dernière seconde aux trois Gardiens. » Sa voix tremble un peu. « Ce Théâtre a été bâti pour empêcher le rêve de finir. Mais un rêve qui ne finit jamais n’est plus un rêve : c’est une prison. »',
      'Plume se pose sur le bord de la scène. « Alors on va lui rendre sa fin, dit-elle. Lumen, il reste un dernier tableau à jouer. Celui que personne n’a jamais répété. »',
    ],
    unlock: (c) => c.bossesDefeated >= 3,
    hint: 'Vaincre les trois Gardiens des Heures',
  },
  {
    id: 'epilogue',
    order: 9,
    chapter: 'Épilogue',
    title: 'Quand le Rideau Tombe',
    speaker: 'Narrateur',
    paragraphs: [
      'Lorsque le dernier seuil est franchi, le Théâtre tout entier retient son souffle. Les rideaux s’écartent une dernière fois, et l’horloge sans aiguilles se met enfin à tourner.',
      '« Un rêve n’est pas fait pour être habité, dit le Régisseur en ôtant son masque. Il est fait pour être raconté. » Pour la première fois, son visage est simplement celui d’un homme fatigué, heureux, qui a fini sa journée.',
      'Plume s’envole vers la fosse d’orchestre et, d’un battement d’ailes, donne le premier accord. Lumen regagne le bas de la première marche. Derrière lui, la lumière rose de l’Atelier se lève sur une aube qui ne ressemble à aucune autre : la première qu’il ait jamais vue de l’autre côté.',
      'Le rideau tombe. Quelque part, une première marche attend quelqu’un d’autre. Fin.',
    ],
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
