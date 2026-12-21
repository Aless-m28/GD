// The five worlds of VELUM and their visual identities.

export interface WorldTheme {
  id: number;
  roman: string;
  name: string;
  short: string;
  tagline: string;
  blurb: string;
  music: string;
  /** Sky gradient stops, top to horizon. */
  sky: [string, string, string, string];
  ink: string;
  far: string;
  mid: string;
  near: string;
  stone: string;
  stoneLight: string;
  stoneEdge: string;
  accent: string;
  accent2: string;
  glow: string;
  danger: string;
  collect: string;
  player: string;
  playerGlow: string;
  art:
    | 'dawn'
    | 'garden'
    | 'library'
    | 'clock'
    | 'zenith'
    | 'theatre'
    | 'jardins'
    | 'mer'
    | 'inverse'
    | 'fondations'
    | 'fond_piliers'
    | 'fond_voute'
    | 'fond_puits'
    | 'fond_coeur'
    | 'serre_verre'
    | 'serre_roses'
    | 'serre_glycine'
    | 'serre_verrieres'
    | 'serres'
    | 'aiguilles'
    | 'aiguille_minuterie'
    | 'aiguille_ressort'
    | 'aiguille_givre'
    | 'aiguille_tourbillon'
    | 'echos'
    | 'echo_murmure'
    | 'echo_reflet'
    | 'echo_onde'
    | 'echo_eclat'
    | 'marees'
    | 'maree_ressac'
    | 'maree_ecume'
    | 'maree_lame'
    | 'maree_reflux'
    | 'cristaux'
    | 'cristal_refraction'
    | 'cristal_spectre'
    | 'cristal_eclat'
    | 'cristal_couronne';
  /** v2.4: lighting multiplier (sun + hemisphere intensity), per level look. */
  light?: number;
}

export const WORLDS: WorldTheme[] = [
  {
    id: 0,
    roman: 'I',
    name: "L'Atelier des Aubes",
    short: 'Les Aubes',
    tagline: 'Là où les escaliers apprennent à respirer.',
    blurb:
      "Des arches de plâtre rose suspendues au-dessus d'une mer de nuages. Lumen s'éveille ici, et chaque saut réveille une aurore.",
    music: 'Harpe de brume, cordes chaudes, percussions de bois',
    sky: ['#171233', '#452a5e', '#b4597a', '#ffb37a'],
    ink: '#0d0a20',
    far: '#3b2a5f',
    mid: '#6b3e6f',
    near: '#1f1736',
    stone: '#f4dcc6',
    stoneLight: '#fff3e2',
    stoneEdge: '#e59b7c',
    accent: '#ffbe78',
    accent2: '#ff7e8f',
    glow: '#ffe8bd',
    danger: '#ff5e78',
    collect: '#ffe59a',
    player: '#fff0d2',
    playerGlow: '#ffaf68',
    art: 'dawn',
  },
  {
    id: 1,
    roman: 'II',
    name: 'Le Jardin des Marées',
    short: 'Les Marées',
    tagline: 'Le ciel monte, l’eau se souvient.',
    blurb:
      "Un jardin noyé sous une lune trop proche. Les lotus retiennent les chutes, les courants chantent, et la gravité obéit aux marées.",
    music: 'Koto liquide, basses profondes, chœurs de roseaux',
    sky: ['#061923', '#0d3b46', '#1d7a78', '#9fe6c4'],
    ink: '#04151c',
    far: '#0d3540',
    mid: '#176260',
    near: '#08242c',
    stone: '#d3f1e2',
    stoneLight: '#f1fff6',
    stoneEdge: '#5fbfa4',
    accent: '#7df0c8',
    accent2: '#ffd67a',
    glow: '#c8fff0',
    danger: '#ff6f91',
    collect: '#ffe7a0',
    player: '#e9fff4',
    playerGlow: '#5fe8c1',
    art: 'garden',
  },
  {
    id: 2,
    roman: 'III',
    name: 'La Bibliothèque des Échos',
    short: 'Les Échos',
    tagline: 'Chaque page ouverte est une autre dimension.',
    blurb:
      "Une bibliothèque sans plafond, où les livres flottent comme des oiseaux. Le Voile sépare deux versions du même rêve : l'Encre et l'Or.",
    music: 'Clavecin spectral, harpe inversée, chœurs de papier',
    sky: ['#0c0a2c', '#241a5c', '#56358f', '#e3a16b'],
    ink: '#080718',
    far: '#1f1a55',
    mid: '#44307e',
    near: '#120f2d',
    stone: '#e7dcff',
    stoneLight: '#fbf7ff',
    stoneEdge: '#9d86f2',
    accent: '#ffc978',
    accent2: '#b99cff',
    glow: '#ffe6b8',
    danger: '#ff5d8f',
    collect: '#ffe7aa',
    player: '#fff4e0',
    playerGlow: '#ffc46f',
    art: 'library',
  },
  {
    id: 3,
    roman: 'IV',
    name: "L'Horloge de Verre",
    short: 'Le Verre',
    tagline: 'Chaque seconde est un cristal à ne pas briser.',
    blurb:
      "Une horloge astronomique taillée dans le verre. Les engrenages tournent au rythme du cœur, et le temps lui-même accepte de ralentir.",
    music: 'Célesta de cristal, synthés soyeux, percussions d’horlogerie',
    sky: ['#0a0922', '#1d1d5c', '#3d4aa3', '#ff8fc4'],
    ink: '#070718',
    far: '#161747',
    mid: '#2b2f76',
    near: '#0b0c27',
    stone: '#dcefff',
    stoneLight: '#f7fdff',
    stoneEdge: '#7ecbff',
    accent: '#7ee8ff',
    accent2: '#ff90c8',
    glow: '#d9f8ff',
    danger: '#ff547e',
    collect: '#ffe8b0',
    player: '#f2fbff',
    playerGlow: '#78e3ff',
    art: 'clock',
  },
  {
    id: 4,
    roman: 'V',
    name: 'Le Cœur du Zénith',
    short: 'Le Zénith',
    tagline: 'Au bout de la nuit, une dernière aube.',
    blurb:
      "Le sommet de tout : un soleil noir entouré d'or fondu. Ici, chaque mécanique du rêve se répond, et VELUM garde sa dernière porte.",
    music: 'Orchestre d’éclipses, orgue d’obsidienne, chœurs d’or',
    sky: ['#07060f', '#1b1124', '#5a2320', '#ffb03a'],
    ink: '#06050b',
    far: '#221522',
    mid: '#4a2421',
    near: '#100b17',
    stone: '#f6e3c2',
    stoneLight: '#fff5df',
    stoneEdge: '#d69b4a',
    accent: '#ffc65c',
    accent2: '#ff6a4d',
    glow: '#ffe2a1',
    danger: '#ff4d5e',
    collect: '#fff0b8',
    player: '#fff6dc',
    playerGlow: '#ffb03a',
    art: 'zenith',
  },
  {
    id: 5,
    roman: 'VI',
    name: 'Le Théâtre des Heures',
    short: 'Le Théâtre',
    tagline: 'Ici, chaque seconde est jouée deux fois.',
    blurb:
      "Un théâtre suspendu dont la scène avance toute seule. Les murs d'encre cèdent sous la Rature, les diapasons répondent à l'Écho de Lumen, et trois Gardiens y dirigent le temps comme un orchestre.",
    music: 'Cordes de scène, célesta de fosse, percussions de rideau',
    sky: ['#120a1e', '#33123a', '#8a2748', '#ffb46a'],
    ink: '#0b0614',
    far: '#2a1236',
    mid: '#6a2246',
    near: '#170b22',
    stone: '#f7e2c8',
    stoneLight: '#fff6e6',
    stoneEdge: '#e08a54',
    accent: '#ffc76a',
    accent2: '#ff5e86',
    glow: '#ffe8b8',
    danger: '#ff4d6a',
    collect: '#ffe9a6',
    player: '#fff3dd',
    playerGlow: '#ffb45a',
    art: 'theatre',
  },
  {
    id: 6,
    roman: 'VII',
    name: 'Les Jardins Suspendus',
    short: 'Les Jardins',
    tagline: 'Trois couloirs pour une seule lumière.',
    blurb:
      "Des jardins en terrasses flottent au-dessus du vide, reliés par des arches de verdure, des escaliers de pierre claire et des anneaux géants. La voie s'ouvre sur trois couloirs : haies de lumière, ronces basses et passerelles se répondent jusqu'à la cime.",
    music: 'Harpe cristalline, cordes de verdure, percussions de pluie',
    sky: ['#071a2c', '#12404a', '#2a7c68', '#ffe0a0'],
    ink: '#051018',
    far: '#0f3240',
    mid: '#1f6a5c',
    near: '#0a2230',
    stone: '#d8f0d8',
    stoneLight: '#f2fff0',
    stoneEdge: '#6ac89a',
    accent: '#ffd36a',
    accent2: '#5fe0b0',
    glow: '#eaffd0',
    danger: '#ff5e6a',
    collect: '#ffe9a0',
    player: '#f6ffe8',
    playerGlow: '#9cf0b8',
    art: 'jardins',
  },
  {
    id: 7,
    roman: 'VIII',
    name: 'La Mer Sans Fond',
    short: 'La Mer',
    tagline: 'La marée monte avec la musique. Cours vers la lumière.',
    blurb:
      "Sous une lune d'écume, une mer sans horizon recouvre des cités englouties. La marée monte et descend en rythme : les plateformes flottent, l'eau monte à chaque mesure, et des murs de tuiles renvoient Lumen plus haut, plus vite, dans l'autre sens. Au fond dort La Baleine des Marées.",
    music: 'Nappes d’écume, basses abyssales, carillons de ressac',
    sky: ['#04121f', '#0b2a4a', '#176a8c', '#8ff0e0'],
    ink: '#020b14',
    far: '#082a42',
    mid: '#12587a',
    near: '#041a2c',
    stone: '#d6f2f4',
    stoneLight: '#f0ffff',
    stoneEdge: '#5ec8d8',
    accent: '#ffe08a',
    accent2: '#4fe0ff',
    glow: '#d8ffff',
    danger: '#ff5e78',
    collect: '#fff0b0',
    player: '#f0ffff',
    playerGlow: '#58e0ff',
    art: 'mer',
  },
  {
    id: 8,
    roman: 'IX',
    name: "L'Horloge Inverse",
    short: "L'Horloge Inverse",
    tagline: 'Le temps remonte, et chaque aiguille se souvient de demain.',
    blurb:
      "Derrière la mer, une horloge colossale tourne à l'envers dans un ciel de cuivre et de nuit. Dans ses zones inversées, le décor recule, les dalles flottent à rebours et les piques se rallument dans l'ordre inverse, toujours calées sur le rythme. Au sommet veille Le Régisseur Inversé, qui rejoue les attaques du joueur en sens inverse.",
    music: 'Carillons renversés, basses miroir, percussions à rebours',
    sky: ['#0e0a1c', '#2a1638', '#6a3a6a', '#ffc27a'],
    ink: '#080612',
    far: '#1e1338',
    mid: '#4a2658',
    near: '#140b24',
    stone: '#f0e2f4',
    stoneLight: '#fff4ff',
    stoneEdge: '#b07ad0',
    accent: '#ffd27a',
    accent2: '#c58aff',
    glow: '#f4e0ff',
    danger: '#ff5878',
    collect: '#ffeab0',
    player: '#fff2ff',
    playerGlow: '#d09aff',
    art: 'inverse',
  },
  {
    id: 9,
    roman: 'X',
    name: 'Les Fondations',
    short: 'Les Fondations',
    tagline: 'Sous le monde, la gravité se souvient.',
    blurb:
      "Sous les neuf mondes dorment quatre assises de pierre : piliers, voûte renversée, puits sans bas et cœur de bronze. La gravité locale y bascule le temps de quelques secondes : Lumen tombe vers un plafond ou une paroi, puis le sol le reprend. Au centre veille Le Beffroi, sixième Gardien, dont les cloches battent la mesure.",
    music: 'Bourdons de pierre, cloches de bronze, percussions de puits',
    sky: ['#0f0b0a', '#2a1c18', '#6b4a2e', '#ffd08a'],
    ink: '#0a0705',
    far: '#2a1a12',
    mid: '#5a3a22',
    near: '#17100c',
    stone: '#e8d2b0',
    stoneLight: '#fff1d8',
    stoneEdge: '#c08a4a',
    accent: '#ffc15a',
    accent2: '#7fe0d0',
    glow: '#ffe4b0',
    danger: '#ff5a4d',
    collect: '#ffe6a0',
    player: '#fff4dc',
    playerGlow: '#ffb84a',
    art: 'fondations',
    light: 1,
  },
  {
    id: 10,
    roman: 'XI',
    name: 'Les Serres de Verre',
    short: 'Les Serres',
    tagline: 'Le verre chante juste quand tu frappes à temps.',
    blurb:
      "Une cathédrale de verre et de verdure suspendue au-dessus des nuages. Les parois de verre y gardent le tempo : frappées sur le temps, elles volent en éclats ; hors tempo, elles résistent et te coûtent une tentative.",
    music: 'Cristaux frottés, harpe de serre, percussions de pluie sur le verre',
    sky: ['#04140f', '#0c3a2c', '#1f7a5c', '#b8f5cf'],
    ink: '#03100c',
    far: '#0a2f26',
    mid: '#145a46',
    near: '#071d17',
    stone: '#d9f5e6',
    stoneLight: '#f4fff8',
    stoneEdge: '#6fd6a8',
    accent: '#8df5c4',
    accent2: '#ffd9e8',
    glow: '#e6fff2',
    danger: '#ff6f91',
    collect: '#ffe9a8',
    player: '#f2fff8',
    playerGlow: '#7ff0c0',
    art: 'serres',
  },
  {
    id: 11,
    roman: 'XII',
    name: 'Les Aiguilles',
    short: 'Les Aiguilles',
    tagline: 'Chaque seconde tourne, et le passage s’ouvre sur le temps.',
    blurb:
      "Au sommet du rêve se dresse une horloge géante. Ses aiguilles de cuivre et de givre tournent en cadence : ouvertes sur le temps, elles livrent le passage ; refermées entre deux temps, elles le gardent. Au centre sonne Le Carillonneur, huitième Gardien.",
    music: 'Aiguilles de cuivre, ressorts d’acier, carillons d’argent',
    sky: ['#0b0d1a', '#1c2440', '#3d4f7a', '#e8d9b0'],
    ink: '#070912',
    far: '#141b33',
    mid: '#2a3a63',
    near: '#0b1020',
    stone: '#ece6d8',
    stoneLight: '#fbf7ec',
    stoneEdge: '#c9a45a',
    accent: '#e8c86a',
    accent2: '#6ad8ff',
    glow: '#fff2cc',
    danger: '#ff5e78',
    collect: '#ffe9a0',
    player: '#fff6e4',
    playerGlow: '#ffd27a',
    art: 'aiguilles',
    light: 1.0,
  },
  {
    id: 12,
    roman: 'XIII',
    name: 'Les Échos',
    short: 'Les Échos',
    tagline: 'Chaque saut laisse une copie derrière toi, et cette copie ouvre le chemin.',
    blurb:
      "Derrière le monde des Aiguilles s’ouvre un sanctuaire de miroirs et de rideaux d’onde. Lumen y croise ses propres échos : des copies qui rejouent son saut précédent un à deux temps plus tard, ouvrant ou refermant le passage. Au fond du chœur veille Le Miroir, neuvième Gardien.",
    music: 'Murmures cristallins, reflets retardés, ondes de verre, éclats de chœur',
    sky: ['#070b1c', '#14204a', '#334c8a', '#cfe6ff'],
    ink: '#050814',
    far: '#101a3c',
    mid: '#22386e',
    near: '#0a1128',
    stone: '#e6f0ff',
    stoneLight: '#f6fbff',
    stoneEdge: '#8fb8ff',
    accent: '#9ad7ff',
    accent2: '#b99cff',
    glow: '#e8f4ff',
    danger: '#ff5e78',
    collect: '#ffe9a0',
    player: '#eaf6ff',
    playerGlow: '#9ad7ff',
    art: 'echos',
    light: 0.96,
  },
  {
    id: 13,
    roman: 'XIV',
    name: 'Les Marées',
    short: 'Les Marées',
    tagline: 'L’eau monte avec la musique : ralentis sous la vague, glisse quand elle se retire.',
    blurb:
      "Derrière le sanctuaire des Échos s’ouvre un océan de pierre où la marée respire au rythme des vagues. Sous l’eau, Lumen ralentit et perd son élan ; hors de l’eau, le sol glisse comme une plage mouillée. Au large monte La Vague, dixième Gardien.",
    music: 'Ressac profond, écume cristalline, lames de cuivre, reflux de marée',
    sky: ['#031824', '#0a3a52', '#16688a', '#a8ecff'],
    ink: '#02121c',
    far: '#0a2c44',
    mid: '#145a78',
    near: '#062030',
    stone: '#d8f2ff',
    stoneLight: '#f2fcff',
    stoneEdge: '#5ec8e8',
    accent: '#4fe0ff',
    accent2: '#7fffd4',
    glow: '#e0ffff',
    danger: '#ff5e78',
    collect: '#ffe9a0',
    player: '#f0ffff',
    playerGlow: '#4fe0ff',
    art: 'marees',
    light: 1.0,
  },
  {
    id: 14,
    roman: 'XV',
    name: 'Les Cristaux',
    short: 'Les Cristaux',
    tagline: 'Chaque cristal se brise en rythme : traverse quand la lumière tient.',
    blurb:
      "Au sommet des Marées brille un palais de cristal taillé en prismes géants. Ses plateformes de cristal s'éveillent sur le tempo, se brisent en éclats quand la mesure tourne, puis reviennent à la mesure suivante : Lumen doit traverser pendant que la lumière tient. Au centre du prisme veille Le Prisme, onzième Gardien, dont les faisceaux découpent le sol.",
    music: 'Prismes frottés, éclats de verre, basses de quartz, chœurs de lumière',
    sky: ['#0b0a24', '#231a52', '#5a3a96', '#ffe2b8'],
    ink: '#070618',
    far: '#1a1550',
    mid: '#3a2c7a',
    near: '#0e0c2a',
    stone: '#e8ecff',
    stoneLight: '#f8faff',
    stoneEdge: '#8fa8ff',
    accent: '#ffb86b',
    accent2: '#8fd8ff',
    glow: '#fff0d8',
    danger: '#ff5e8a',
    collect: '#ffe9a0',
    player: '#f6f8ff',
    playerGlow: '#ffb86b',
    art: 'cristaux',
    light: 1.04,
  },
];

/** v2.4: each level of World X has its own palette, light and architectural forms. */
export const LEVEL_LOOKS: Record<string, Partial<WorldTheme>> = {
  l38: {
    art: 'fond_piliers',
    accent: '#ffc15a',
    accent2: '#e08a3a',
    glow: '#ffe0a0',
    sky: ['#140d08', '#33201a', '#7a4a2c', '#ffcf8a'],
    light: 1.05,
  },
  l39: {
    art: 'fond_voute',
    accent: '#7fe8d8',
    accent2: '#3fa8a0',
    glow: '#d8fff6',
    sky: ['#08151a', '#12343a', '#236268', '#a8ead8'],
    stone: '#d8ece6',
    stoneEdge: '#5ec0b4',
    light: 0.88,
  },
  l40: {
    art: 'fond_puits',
    accent: '#c9a0ff',
    accent2: '#7a5ae0',
    glow: '#f0dcff',
    sky: ['#0c0a1e', '#221848', '#4a3480', '#d0a8ff'],
    stone: '#e4dcf8',
    stoneEdge: '#9a80e0',
    light: 0.92,
  },
  l41: {
    art: 'fond_coeur',
    accent: '#ffb04a',
    accent2: '#ff5a48',
    glow: '#ffe0a8',
    sky: ['#160808', '#3a1412', '#7a2c1c', '#ffb060'],
    stone: '#f2d8bc',
    stoneEdge: '#e07a44',
    light: 1.12,
  },
  // v2.5 World XI: each glasshouse level has its own palette, light and glass tint.
  l42: {
    art: 'serre_verre',
    accent: '#8df5c4',
    accent2: '#4fd6e8',
    glow: '#e6fff2',
    sky: ['#04140f', '#0c3a2c', '#1f7a5c', '#b8f5cf'],
    light: 1.0,
  },
  l43: {
    art: 'serre_roses',
    accent: '#ffb4d2',
    accent2: '#ff7aa8',
    glow: '#ffe6f0',
    sky: ['#1a0a16', '#4a1638', '#9a3a68', '#ffc4dc'],
    stone: '#ffe6f0',
    stoneEdge: '#ff8fb8',
    light: 0.94,
  },
  l44: {
    art: 'serre_glycine',
    accent: '#c9a0ff',
    accent2: '#8d7cff',
    glow: '#f0e0ff',
    sky: ['#0c0a24', '#28205a', '#5a44a8', '#d8c0ff'],
    stone: '#ece2ff',
    stoneEdge: '#a98cff',
    light: 0.9,
  },
  l45: {
    art: 'serre_verrieres',
    accent: '#ffd27a',
    accent2: '#8df5c4',
    glow: '#fff2cc',
    sky: ['#0a1410', '#1c3a2c', '#3a7a5a', '#ffe2a8'],
    stone: '#f6efd8',
    stoneEdge: '#e0b868',
    light: 1.14,
  },
  // v2.6 World XII: each clock level has its own palette, light and needle tint.
  l46: {
    art: 'aiguille_minuterie',
    accent: '#e8c86a',
    accent2: '#6ad8ff',
    glow: '#fff2cc',
    sky: ['#0b0d1a', '#1c2440', '#3d4f7a', '#e8d9b0'],
    light: 1.0,
  },
  l47: {
    art: 'aiguille_ressort',
    accent: '#e0914a',
    accent2: '#ffd27a',
    glow: '#ffe6bc',
    sky: ['#140f0a', '#33241a', '#7a4f2c', '#ffd9a0'],
    stone: '#f4e0c4',
    stoneEdge: '#d09a5a',
    light: 0.92,
  },
  l48: {
    art: 'aiguille_givre',
    accent: '#9fe8ff',
    accent2: '#d6e8ff',
    glow: '#e8f8ff',
    sky: ['#081220', '#12304a', '#2a6a8c', '#c8f0ff'],
    stone: '#e4f2fa',
    stoneEdge: '#8ecbe8',
    light: 0.86,
  },
  l49: {
    art: 'aiguille_tourbillon',
    accent: '#e6a2ff',
    accent2: '#e8c86a',
    glow: '#f6e2ff',
    sky: ['#0f0a20', '#2a1c4a', '#5a3a8a', '#f0d8ff'],
    stone: '#ece2ff',
    stoneEdge: '#b08ae0',
    light: 1.12,
  },
  // v2.7 World XIII: each echo level has its own palette, light and echo tint.
  l50: {
    art: 'echo_murmure',
    accent: '#9ad7ff',
    accent2: '#b99cff',
    glow: '#e8f4ff',
    sky: ['#070b1c', '#14204a', '#334c8a', '#cfe6ff'],
    light: 0.96,
  },
  l51: {
    art: 'echo_reflet',
    accent: '#c9a8ff',
    accent2: '#ff9ad5',
    glow: '#f3e6ff',
    sky: ['#100a24', '#2a1a52', '#5a3a96', '#e6ccff'],
    stone: '#efe4ff',
    stoneEdge: '#b08cff',
    light: 0.9,
  },
  l52: {
    art: 'echo_onde',
    accent: '#7be8e0',
    accent2: '#8fb8ff',
    glow: '#e0fff8',
    sky: ['#041420', '#0c3446', '#1f6a82', '#b8f0f0'],
    stone: '#dcf4f2',
    stoneEdge: '#5ec8d0',
    light: 0.88,
  },
  l53: {
    art: 'echo_eclat',
    accent: '#ffd27a',
    accent2: '#ff8fb8',
    glow: '#fff2dc',
    sky: ['#170a18', '#3c1840', '#80407a', '#ffd0c0'],
    stone: '#f6e6e0',
    stoneEdge: '#e0a07a',
    light: 1.08,
  },
  // v2.8 World XIV: each tide level has its own palette, light and water tint.
  l54: {
    art: 'maree_ressac',
    accent: '#4fe0ff',
    accent2: '#7fffd4',
    glow: '#e0ffff',
    sky: ['#031824', '#0a3a52', '#16688a', '#a8ecff'],
    light: 1.0,
  },
  l55: {
    art: 'maree_ecume',
    accent: '#9ff8ff',
    accent2: '#d8ffff',
    glow: '#f2ffff',
    sky: ['#051a2a', '#124a66', '#2a86a6', '#e0faff'],
    stone: '#e4f8ff',
    stoneEdge: '#7fd8e8',
    light: 1.04,
  },
  l56: {
    art: 'maree_lame',
    accent: '#5fb8ff',
    accent2: '#9fffd0',
    glow: '#e6f6ff',
    sky: ['#020f22', '#0a2e56', '#1a5e96', '#b0e4ff'],
    stone: '#d8ecff',
    stoneEdge: '#5a9ee0',
    light: 0.92,
  },
  l57: {
    art: 'maree_reflux',
    accent: '#7fffd4',
    accent2: '#4fb8ff',
    glow: '#e8fff8',
    sky: ['#041420', '#0c3844', '#1f6a78', '#c0fff4'],
    stone: '#dcf8f4',
    stoneEdge: '#62d0d8',
    light: 1.1,
  },
  // v2.9 World XV: each crystal level has its own palette, light and crystal tint.
  l58: {
    art: 'cristal_refraction',
    accent: '#ffb86b',
    accent2: '#8fd8ff',
    glow: '#fff0d8',
    sky: ['#0b0a24', '#231a52', '#5a3a96', '#ffe2b8'],
    light: 1.04,
  },
  l59: {
    art: 'cristal_spectre',
    accent: '#c9a8ff',
    accent2: '#8fe8e0',
    glow: '#f3e8ff',
    sky: ['#140a2c', '#34205e', '#6a48a8', '#e6d0ff'],
    stone: '#eee6ff',
    stoneEdge: '#b090ff',
    light: 0.94,
  },
  l60: {
    art: 'cristal_eclat',
    accent: '#8fe8ff',
    accent2: '#ffd27a',
    glow: '#e8fbff',
    sky: ['#041426', '#0c3456', '#206a9c', '#d0f4ff'],
    stone: '#e0f4ff',
    stoneEdge: '#68b8e8',
    light: 0.9,
  },
  l61: {
    art: 'cristal_couronne',
    accent: '#ffd27a',
    accent2: '#ff9ad5',
    glow: '#fff4dc',
    sky: ['#1a0a20', '#3e1844', '#84407e', '#ffd8c4'],
    stone: '#f8e8e4',
    stoneEdge: '#e8a87a',
    light: 1.12,
  },
};

export function themeForWorld(id: number): WorldTheme {
  return WORLDS[Math.max(0, Math.min(WORLDS.length - 1, id))];
}

/** Theme for a specific level: World X levels override palette, light and forms. */
export function themeForLevel(level: { id: string; world: number }): WorldTheme {
  const base = themeForWorld(level.world);
  const look = LEVEL_LOOKS[level.id];
  return look ? { ...base, ...look } : base;
}
