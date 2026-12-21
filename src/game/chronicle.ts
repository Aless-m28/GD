// La Chronique de Lumen (v2.3): twelve narrative fragments unlocked with stars
// that tell who Lumen is and why he runs, plus a final epilogue when the five
// Guardians are defeated. Every text exists in French and English.

import type { SaveData } from './save';
import type { StoryFragment } from './story';
import { CHRONICLE_COUNT, CHRONICLE_STAR_THRESHOLDS, GUARDIANS_COUNT } from './chronicleMeta';

export { CHRONICLE_COUNT, CHRONICLE_STAR_THRESHOLDS, GUARDIANS_COUNT };

export interface ChronicleFragment {
  id: string;
  order: number;
  chapter: string;
  chapterEn: string;
  title: string;
  titleEn: string;
  speaker: string;
  speakerEn: string;
  paragraphs: string[];
  paragraphsEn: string[];
  /** Total campaign stars required (0 for the first). */
  stars: number;
  hint: string;
  hintEn: string;
  /** Final epilogue: needs all five Guardians defeated instead of stars. */
  final?: boolean;
}


const RAW: Omit<ChronicleFragment, 'order' | 'stars'>[] = [
  {
    id: 'chron_01',
    chapter: 'Chronique · I',
    chapterEn: 'Chronicle · I',
    title: 'La Fenêtre de l’Atelier',
    titleEn: 'The Workshop Window',
    speaker: 'Narrateur',
    speakerEn: 'Narrator',
    paragraphs: [
      'Bien avant les neuf mondes, l’Atelier des Aubes n’était qu’une verrière oubliée au bord du sommeil. Chaque matin, le soleil y cassait sa lumière en mille éclats roses.',
      'Un jour, un éclat refusa de s’éteindre. Il se blottit entre deux marches, écouta battre le plancher, et décida de rester.',
    ],
    paragraphsEn: [
      'Long before the nine worlds, the Workshop of Dawns was only a forgotten glass roof at the edge of sleep. Each morning, the sun broke its light there into a thousand rosy shards.',
      'One day, a single shard refused to go out. It nestled between two steps, listened to the floor beat, and decided to stay.',
    ],
    hint: 'Toujours disponible',
    hintEn: 'Always available',
  },
  {
    id: 'chron_02',
    chapter: 'Chronique · II',
    chapterEn: 'Chronicle · II',
    title: 'Le Nom qu’on lui donna',
    titleEn: 'The Name He Was Given',
    speaker: 'Plume',
    speakerEn: 'Plume',
    paragraphs: [
      '« Tu n’es pas un garçon, ni une flamme, ni tout à fait une étoile, souffle Plume. Tu es un lumen : la petite lumière qui reste quand la lampe est éteinte. »',
      'Elle rit, de ce rire de papier qui ressemble à une page qu’on tourne. « Alors on t’appellera Lumen. C’est court, et ça tient dans une mesure. »',
    ],
    paragraphsEn: [
      '“You are not a boy, nor a flame, nor quite a star,” whispers Plume. “You are a lumen: the small light that stays when the lamp goes out.”',
      'She laughs, that paper laugh that sounds like a page turning. “So we will call you Lumen. It is short, and it fits inside one bar.”',
    ],
    hint: 'Obtenir 6 étoiles',
    hintEn: 'Earn 6 stars',
  },
  {
    id: 'chron_03',
    chapter: 'Chronique · III',
    chapterEn: 'Chronicle · III',
    title: 'La Première Course',
    titleEn: 'The First Run',
    speaker: 'Narrateur',
    speakerEn: 'Narrator',
    paragraphs: [
      'La première fois qu’il courut, ce ne fut pas pour fuir. La musique avait commencé toute seule, et son corps savait déjà où poser le pied.',
      'Il sauta par-dessus une épine de lumière, roula sur une dalle, et comprit qu’il existait une chose plus belle que dormir : suivre la mesure.',
    ],
    paragraphsEn: [
      'The first time he ran, it was not to flee. The music had started by itself, and his body already knew where to put its foot.',
      'He jumped over a thorn of light, rolled onto a slab, and understood that one thing was more beautiful than sleeping: keeping time.',
    ],
    hint: 'Obtenir 12 étoiles',
    hintEn: 'Earn 12 stars',
  },
  {
    id: 'chron_04',
    chapter: 'Chronique · IV',
    chapterEn: 'Chronicle · IV',
    title: 'Ce que Plume cachait',
    titleEn: 'What Plume Kept Hidden',
    speaker: 'Plume',
    speakerEn: 'Plume',
    paragraphs: [
      '« J’ai été pliée dans la première page du rêve, murmure la grue. Une page qui n’a jamais eu de suite. Alors j’ai décidé de suivre quelqu’un qui pourrait en écrire une. »',
      'Elle regarde Lumen, puis détourne la tête. « Ne me remercie pas. Je ne t’ai pas sauvé. J’ai seulement soufflé dans la bonne direction. »',
    ],
    paragraphsEn: [
      '“I was folded from the first page of the dream,” murmurs the crane. “A page that never got a sequel. So I chose to follow someone who could write one.”',
      'She looks at Lumen, then turns her head away. “Do not thank me. I did not save you. I only blew in the right direction.”',
    ],
    hint: 'Obtenir 20 étoiles',
    hintEn: 'Earn 20 stars',
  },
  {
    id: 'chron_05',
    chapter: 'Chronique · V',
    chapterEn: 'Chronicle · V',
    title: 'L’Éclat qui manquait',
    titleEn: 'The Missing Shard',
    speaker: 'Le Régisseur',
    speakerEn: 'The Stage Manager',
    paragraphs: [
      '« Savez-vous pourquoi vous courez si vite ? » demande l’homme au masque, sans lever les yeux. « Parce qu’il manque un éclat à la dernière heure du Théâtre. Et cet éclat, c’est vous. »',
      'Il referme son carnet. « Tant que vous ne serez pas revenu au sommet de l’horloge, le temps d’ici ne pourra pas finir son tour. »',
    ],
    paragraphsEn: [
      '“Do you know why you run so fast?” asks the masked man, without looking up. “Because the last hour of the Theatre is missing a shard. And that shard is you.”',
      'He closes his notebook. “Until you return to the top of the clock, time here cannot complete its turn.”',
    ],
    hint: 'Obtenir 28 étoiles',
    hintEn: 'Earn 28 stars',
  },
  {
    id: 'chron_06',
    chapter: 'Chronique · VI',
    chapterEn: 'Chronicle · VI',
    title: 'Les Mondes qui se souviennent',
    titleEn: 'The Worlds That Remember',
    speaker: 'Narrateur',
    speakerEn: 'Narrator',
    paragraphs: [
      'Les neuf mondes ne sont pas des lieux : ce sont les neuf battements d’une seule et même respiration. L’Atelier inspire, l’Horloge Inverse expire.',
      'Chaque fois que Lumen franchit un seuil, un monde se souvient un peu mieux de lui. C’est pour cela que les escaliers s’ouvrent sur son passage, et que les Gardiens le connaissent avant de l’avoir vu.',
    ],
    paragraphsEn: [
      'The nine worlds are not places: they are the nine beats of one single breath. The Workshop breathes in, the Reverse Clock breathes out.',
      'Each time Lumen crosses a threshold, a world remembers him a little better. That is why stairs open as he passes, and why the Guardians know him before they see him.',
    ],
    hint: 'Obtenir 38 étoiles',
    hintEn: 'Earn 38 stars',
  },
  {
    id: 'chron_07',
    chapter: 'Chronique · VII',
    chapterEn: 'Chronicle · VII',
    title: 'La Fatigue des Heures',
    titleEn: 'The Weariness of Hours',
    speaker: 'Narrateur',
    speakerEn: 'Narrator',
    paragraphs: [
      'Il y a une chose que Lumen ne dit à personne : courir le fatigue. Pas ses jambes — il n’en a pas vraiment — mais sa petite lumière, qui voudrait parfois se poser.',
      'Pourtant il ne s’arrête jamais. Car il a compris que derrière lui, chaque foulée rallume un rêve que quelqu’un d’autre est en train de perdre.',
    ],
    paragraphsEn: [
      'There is one thing Lumen tells no one: running tires him. Not his legs — he does not really have any — but his small light, which sometimes wishes to rest.',
      'Yet he never stops. For he has understood that behind him, each stride relights a dream that someone else is losing.',
    ],
    hint: 'Obtenir 48 étoiles',
    hintEn: 'Earn 48 stars',
  },
  {
    id: 'chron_08',
    chapter: 'Chronique · VIII',
    chapterEn: 'Chronicle · VIII',
    title: 'Le Miroir et l’Encre',
    titleEn: 'The Mirror and the Ink',
    speaker: 'Plume',
    speakerEn: 'Plume',
    paragraphs: [
      '« Tu t’es déjà demandé pourquoi ton reflet courait aussi vite que toi ? » demande Plume. « Le Miroir n’est pas un autre monde. C’est la partie de toi qui n’a jamais eu peur. »',
      'Elle se pose sur son épaule. « Un jour, tu n’auras plus besoin de lui pour avancer. Ce jour-là, tu seras rentré à la maison. »',
    ],
    paragraphsEn: [
      '“Have you ever wondered why your reflection runs as fast as you?” asks Plume. “The Mirror is not another world. It is the part of you that was never afraid.”',
      'She lands on his shoulder. “One day you will not need it to move forward. On that day, you will be home.”',
    ],
    hint: 'Obtenir 58 étoiles',
    hintEn: 'Earn 58 stars',
  },
  {
    id: 'chron_09',
    chapter: 'Chronique · IX',
    chapterEn: 'Chronicle · IX',
    title: 'La Marée Basse',
    titleEn: 'The Low Tide',
    speaker: 'Narrateur',
    speakerEn: 'Narrator',
    paragraphs: [
      'Au fond de la Mer Sans Fond, Lumen crut entendre une voix qui ressemblait à la sienne. C’était la Baleine, qui garde depuis toujours les choses qu’on ne veut pas perdre.',
      '« Tu cours pour les autres, dit-elle. C’est bien. Mais n’oublie pas de courir aussi pour celui que tu étais au début. »',
    ],
    paragraphsEn: [
      'At the bottom of the Bottomless Sea, Lumen thought he heard a voice that sounded like his own. It was the Whale, who has always kept the things we do not want to lose.',
      '“You run for others,” she says. “That is good. But do not forget to run for who you were at the beginning.”',
    ],
    hint: 'Obtenir 70 étoiles',
    hintEn: 'Earn 70 stars',
  },
  {
    id: 'chron_10',
    chapter: 'Chronique · X',
    chapterEn: 'Chronicle · X',
    title: 'L’Heure Renversée',
    titleEn: 'The Reversed Hour',
    speaker: 'Le Régisseur',
    speakerEn: 'The Stage Manager',
    paragraphs: [
      '« Le Régisseur Inversé me ressemble trop, avoue l’homme au masque. Il a passé tant d’années à remonter les secondes qu’il a oublié qu’on peut aussi les laisser passer. »',
      'Il pose sa main sur un engrenage froid. « Quand vous l’aurez vaincu, ce n’est pas lui que vous aurez guéri. Ce sera la dernière heure du Théâtre. »',
    ],
    paragraphsEn: [
      '“The Reverse Stage Manager looks too much like me,” admits the masked man. “He spent so many years rewinding seconds that he forgot they can also be let go.”',
      'He lays his hand on a cold gear. “When you defeat him, it is not him you will heal. It will be the last hour of the Theatre.”',
    ],
    hint: 'Obtenir 82 étoiles',
    hintEn: 'Earn 82 stars',
  },
  {
    id: 'chron_11',
    chapter: 'Chronique · XI',
    chapterEn: 'Chronicle · XI',
    title: 'Pourquoi il court',
    titleEn: 'Why He Runs',
    speaker: 'Lumen',
    speakerEn: 'Lumen',
    paragraphs: [
      'Pour la première fois, Lumen parle, et sa voix est faite de dix mille petits pas. « Je ne cours pas pour arriver quelque part. Je cours pour que le rêve continue de tourner. »',
      '« Chaque monde que j’ai traversé vit en moi. Si je m’arrête, ils s’endorment. Alors je cours. Et quand la porte s’ouvre, je la franchis pour eux. »',
    ],
    paragraphsEn: [
      'For the first time, Lumen speaks, and his voice is made of ten thousand little steps. “I do not run to arrive somewhere. I run so the dream keeps turning.”',
      '“Every world I crossed lives in me. If I stop, they fall asleep. So I run. And when the door opens, I cross it for them.”',
    ],
    hint: 'Obtenir 94 étoiles',
    hintEn: 'Earn 94 stars',
  },
  {
    id: 'chron_12',
    chapter: 'Chronique · XII',
    chapterEn: 'Chronicle · XII',
    title: 'La Dernière Marche',
    titleEn: 'The Last Step',
    speaker: 'Narrateur',
    speakerEn: 'Narrator',
    paragraphs: [
      'Il existe une dernière marche, tout en haut de l’Atelier, que personne n’a jamais gravie. Elle attend, couverte de poussière d’aube, que quelqu’un ose y poser le pied.',
      'Lumen la regarde longuement. Derrière lui, les neuf mondes retiennent leur souffle. Il sourit, ajuste ses ailes, et s’élance une dernière fois.',
    ],
    paragraphsEn: [
      'There is a last step, at the very top of the Workshop, that no one has ever climbed. It waits, covered in dawn dust, for someone to dare set foot on it.',
      'Lumen looks at it for a long time. Behind him, the nine worlds hold their breath. He smiles, adjusts his wings, and leaps one last time.',
    ],
    hint: 'Obtenir 106 étoiles',
    hintEn: 'Earn 106 stars',
  },
  {
    id: 'epilogue_final',
    chapter: 'Épilogue final',
    chapterEn: 'Final Epilogue',
    title: 'La Cinquième Aiguille',
    titleEn: 'The Fifth Hand',
    speaker: 'Narrateur',
    speakerEn: 'Narrator',
    paragraphs: [
      'Les cinq Gardiens reposent désormais côte à côte sur la scène du Théâtre. Le Métronome, la Cantatrice, l’Horloger Noir, la Baleine et le Régisseur Inversé : cinq aiguilles qui battent enfin à l’unisson.',
      'L’horloge sans aiguilles se met à tourner. Pour la première fois depuis la première aube, la dernière seconde du rêve s’écoule — doucement, sans se retourner.',
      '« Alors voilà, dit le Régisseur en ôtant son masque. Le rêve a trouvé quelqu’un pour le finir. » Plume s’envole, Lumen s’incline, et derrière le rideau qui tombe, une nouvelle verrière s’allume.',
      'Un lumen y attend déjà. Il compte les battements. Il va courir. Fin.',
    ],
    paragraphsEn: [
      'The five Guardians now rest side by side on the stage of the Theatre. The Metronome, the Singer, the Black Clockmaker, the Whale and the Reverse Stage Manager: five hands that finally beat as one.',
      'The handless clock begins to turn. For the first time since the first dawn, the last second of the dream flows — softly, without turning back.',
      '“So there it is,” says the Stage Manager, taking off his mask. “The dream found someone to finish it.” Plume flies off, Lumen bows, and behind the falling curtain, a new glass roof lights up.',
      'A lumen is already waiting there. He counts the beats. He is going to run. The End.',
    ],
    hint: 'Vaincre les cinq Gardiens',
    hintEn: 'Defeat all five Guardians',
    final: true,
  },
];

export const CHRONICLE: ChronicleFragment[] = RAW.map((f, i) => ({
  ...f,
  order: i,
  stars: f.final ? 0 : CHRONICLE_STAR_THRESHOLDS[i] ?? 0,
}));
export const CHRONICLE_FINAL = CHRONICLE[CHRONICLE.length - 1];

export const CHRONICLE_MAP: Record<string, ChronicleFragment> = Object.fromEntries(CHRONICLE.map((f) => [f.id, f]));

export function chronicleIsUnlocked(def: ChronicleFragment, save: SaveData, stars: number, bossesDefeated: number): boolean {
  if (def.final) return bossesDefeated >= GUARDIANS_COUNT;
  return stars >= def.stars;
}

export function unlockedChronicleIds(save: SaveData, stars: number, bossesDefeated: number): string[] {
  return CHRONICLE.filter((f) => chronicleIsUnlocked(f, save, stars, bossesDefeated)).map((f) => f.id);
}

export function unreadChronicleIds(save: SaveData, stars: number, bossesDefeated: number): string[] {
  const read = new Set(save.storyRead ?? []);
  return unlockedChronicleIds(save, stars, bossesDefeated).filter((id) => !read.has(id));
}

/** True when a story id belongs to the v2.3 chronicle (or its final epilogue). */
export function isChronicleId(id: string): boolean {
  return Boolean(CHRONICLE_MAP[id]);
}

/** Convert a chronicle fragment to the legacy StoryFragment shape for the modal. */
export function chronicleAsFragment(def: ChronicleFragment, lang: 'fr' | 'en'): StoryFragment {
  return {
    id: def.id,
    order: def.order,
    chapter: lang === 'en' ? def.chapterEn : def.chapter,
    title: lang === 'en' ? def.titleEn : def.title,
    speaker: lang === 'en' ? def.speakerEn : def.speaker,
    paragraphs: lang === 'en' ? def.paragraphsEn : def.paragraphs,
    unlock: () => true,
    hint: lang === 'en' ? def.hintEn : def.hint,
  };
}
