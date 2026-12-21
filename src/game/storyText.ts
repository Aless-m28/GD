// Story paragraphs and character portraits, split from story.ts so the home
// bundle stays small. Loaded on demand when a Récit fragment is opened.

import { STORY_CHARACTERS, STORY_MAP } from './story';

const STORY_PARAGRAPHS: Record<string, string[]> = {
  seuil: [
      'Il existe, entre deux battements de cœur, un endroit que personne ne nomme et où tout le monde passe. On y arrive sans s’en rendre compte : on pose le pied sur une première marche, et la musique commence.',
      'Lumen s’éveille au bas de cette première marche, dans la lumière rose de l’Atelier des Aubes. Il ne sait rien de son nom, rien de sa tâche, rien de la porte qui l’attend au bout des cinq mondes. Il sait seulement marcher, sauter, et écouter.',
      'Au-dessus de lui, le rêve s’étire comme une partition. Quelque part, un rideau se lève déjà.',
  ],
  grue: [
      'Quand Lumen franchit le dernier seuil des Aubes, un froissement se fait entendre. Une grue de papier se pose sur son épaule, pliée dans une page arrachée au premier rêve.',
      '« Je m’appelle Plume, souffle-t-elle. Je n’ai pas de voix, seulement du vent. » Elle tourne autour de lui une fois, deux fois. « Tu as réveillé les escaliers. C’est bien. Mais tu n’as encore rien vu : les mondes d’en bas se souviennent de ceux qui montent. »',
      'Avant de s’envoler, elle laisse tomber une phrase, légère comme une plume : « Quand tu ne sauras plus où est la sortie, écoute ton retard. »',
  ],
  marees: [
      '« Tu as traversé le jardin noyé, dit Plume en secouant ses ailes mouillées. Les lotus se sont refermés derrière toi. Tu entends ? L’eau chante encore ta forme. »',
      'Elle explique que les marées retiennent tout : les pas, les chutes, les fleurs qu’on touche. Rien ne s’y perd, rien ne s’y efface. « C’est pour cela que la Bibliothèque peut exister, ajoute-t-elle. Une page est une marée qui a décidé de rester. »',
      'Puis elle devient sérieuse, ce qui, pour une grue de papier, consiste à ne plus bouger du tout : « Là où tu vas, il y a deux vérités pour chaque mur. Ne te fie pas à celle qui te barre la route. »',
  ],
  encre: [
      'Dans la Bibliothèque, les livres volent et les pages se retournent toutes seules. Lumen apprend qu’un même rêve peut s’écrire à l’encre ou à l’or, et qu’il suffit de changer de vérité pour changer de chemin.',
      'Plume l’attend sur une étagère en équilibre. « Les Échos ne sont pas des fantômes, murmure-t-elle. Ce sont des moments qui ont oublié de s’arrêter. » Elle marque une pause. « Bientôt, l’un des tiens te suivra. Ne le chasse pas : il t’ouvrira des portes. »',
      'Tout au fond de la salle, une horloge de verre s’allume. Quelqu’un, derrière elle, referme un carnet.',
  ],
  regisseur: [
      '« Vous êtes en avance », dit l’homme au masque, sans lever les yeux de son carnet. Sa voix est précise comme une aiguille. « Sur ma scène, personne n’est jamais en avance. »',
      'Il se présente : Régisseur des Heures, gardien du Théâtre où l’on rejoue chaque seconde jusqu’à ce qu’elle soit juste. « Les cinq mondes que vous venez de traverser ne sont que la salle. Le Théâtre, lui, est derrière le rideau. Et derrière le rideau, il y a trois Gardiens qui n’aiment pas les intrus. »',
      'Plume se pose sur son carnet. Il soupire, déchire la page, la lui donne. « Tenez, grue. Puisque vous tenez à l’accompagner. » Puis, à Lumen : « Finissez le Zénith. Après, nous parlerons de votre dernière heure. »',
  ],
  derniere_aube: [
      'Le soleil noir s’est éteint, et pourtant il fait jour. « Tu as ouvert la dernière porte des cinq mondes, dit Plume. Regarde. »',
      'Devant Lumen, l’aube se plie comme un décor de théâtre. Derrière elle, il y a une scène, des rideaux rouges, une fosse d’orchestre vide et une horloge sans aiguilles. Au centre, un homme au masque attend, son carnet ouvert à la première page.',
      '« Le rêve n’était qu’une répétition, dit le Régisseur. Voici la générale. Il reste six tableaux à jouer, et trois Gardiens à convaincre. » Il sourit sous son masque. « Ne me faites pas regretter de vous avoir laissé entrer. »',
  ],
  theatre: [
      '« Ici, chaque seconde est jouée deux fois, explique le Régisseur en faisant défiler les tableaux. La première fois, on la vit. La seconde, on la corrige. »',
      'Il montre à Lumen les murs d’encre qui barrent la scène : « Un saut malheureux ? Réécrivez-le. La Rature efface le mur, et vous rend votre élan. » Puis il désigne les diapasons, ces fourches plantées dans le plancher : « Et votre retard, lui, ouvrira les rideaux d’écho. Ce que vous faites maintenant, votre écho le refera dans une seconde. Arrangez-vous pour qu’il vous soit utile. »',
      'Plume souffle sur les rideaux. « Les Gardiens arrivent, dit-elle. Ils comptent les mesures. Toi, tu comptes tes pas. »',
  ],
  metronome: [
      'Le Métronome s’incline, fêlé de la base au sommet, et pour la première fois son tic-tac ralentit. « Trois paliers brisés, trois sceaux. Vous avez tenu la mesure », reconnaît le Régisseur.',
      'Il tend son carnet à Lumen. Une page porte une liste de noms, presque tous raturés. « Les Gardiens ne gardent pas le Théâtre, dit-il. Ils gardent la sortie. Chacun tient une des trois aiguilles de la dernière heure. »',
      'Plume se blottit contre l’épaule de Lumen. « Il en reste deux, murmure-t-elle. Et le dernier ne compte pas les secondes : il les remonte. »',
  ],
  gardiens: [
      'La Cantatrice se tait. L’Horloger Noir repose ses aiguilles. Sur la scène, les trois Gardiens ne sont plus que des statues de cire et d’encre, et l’horloge sans aiguilles attend.',
      '« Vous avez fait ce qu’aucun acteur n’avait réussi, dit le Régisseur en refermant son carnet. Vous avez volé la dernière seconde aux trois Gardiens. » Sa voix tremble un peu. « Ce Théâtre a été bâti pour empêcher le rêve de finir. Mais un rêve qui ne finit jamais n’est plus un rêve : c’est une prison. »',
      'Plume se pose sur le bord de la scène. « Alors on va lui rendre sa fin, dit-elle. Lumen, il reste un dernier tableau à jouer. Celui que personne n’a jamais répété. »',
  ],
  epilogue: [
      'Lorsque le dernier seuil est franchi, le Théâtre tout entier retient son souffle. Les rideaux s’écartent une dernière fois, et l’horloge sans aiguilles se met enfin à tourner.',
      '« Un rêve n’est pas fait pour être habité, dit le Régisseur en ôtant son masque. Il est fait pour être raconté. » Pour la première fois, son visage est simplement celui d’un homme fatigué, heureux, qui a fini sa journée.',
      'Plume s’envole vers la fosse d’orchestre et, d’un battement d’ailes, donne le premier accord. Lumen regagne le bas de la première marche. Derrière lui, la lumière rose de l’Atelier se lève sur une aube qui ne ressemble à aucune autre : la première qu’il ait jamais vue de l’autre côté.',
      'Le rideau tombe. Quelque part, une première marche attend quelqu’un d’autre. Fin.',
  ],
};

const CHARACTER_DESCRIPTIONS: Record<string, string> = {
  "plume": 'Une grue pliée dans une page arrachée au premier rêve. Elle ne parle qu’en soufflant sur les choses, et ses ailes savent reconnaître une porte avant qu’elle n’existe.',
  "regisseur": 'Personne ne l’a jamais vu sans son masque ni son carnet. Il compte les secondes comme d’autres comptent les répliques, et il n’aime pas qu’on lui vole la fin d’un acte.',
};

let applied = false;

export function applyStoryText(): void {
  if (applied) return;
  applied = true;
  for (const [id, paragraphs] of Object.entries(STORY_PARAGRAPHS)) {
    const def = STORY_MAP[id];
    if (def) def.paragraphs = paragraphs;
  }
  for (const c of STORY_CHARACTERS) {
    const desc = CHARACTER_DESCRIPTIONS[c.id];
    if (desc) c.description = desc;
  }
}

export function storyParagraphs(id: string): string[] {
  return STORY_PARAGRAPHS[id] ?? [];
}
