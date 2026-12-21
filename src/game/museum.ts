// Le Musée de VELUM (v2.9): a sober, fast gallery inside the menus, loaded on
// demand. It exposes the 94 cosmetics with their descriptions, a concept book
// for the fifteen worlds and the eleven Guardians (inline vector illustrations
// + creation notes), the 73 tracks (playable, with name and world of origin),
// the 99 achievements and every story/chronicle fragment (read or locked, FR/EN).

import { BOSSES } from './bosses';
import { CAMPAIGN_LEVELS } from './levels';
import { WORLDS, themeForWorld } from './worlds';
import { STORY } from './story';
import { CHRONICLE } from './chronicle';
import { TRACKS, TrackDef } from '../audio/tracks';

export interface ConceptEntry {
  id: string;
  kind: 'world' | 'guardian';
  roman: string;
  name: string;
  subtitle: string;
  creation: string;
  palette: [string, string, string];
  art: string;
  levels?: string[];
}

const WORLD_CREATION: string[] = [
  "Premier monde et premier souvenir de Lumen. L'Atelier des Aubes est né d'une contrainte simple : apprendre à sauter sans jamais punir. Ses arches de plâtre rose tiennent sur une mer de nuages, et chaque obstacle y est une leçon de mesure.",
  "Le monde de l'eau et de la mémoire. Les Jardins suspendus ont été dessinés autour de la marée : le sol monte et descend au rythme de la musique, et la gravité se retourne comme une vague. Les lotus y retiennent les chutes.",
  "La Bibliothèque est le monde de l'encre et de l'or. Deux vérités y cohabitent : le Voile permet de passer de l'une à l'autre, la Rature efface les murs d'encre et l'Écho rejoue chaque geste avec une seconde de retard.",
  "L'Horloge de Verre a été conçue comme une mécanique de précision : ses plateformes battent la mesure, ses aiguilles tournent dans le ciel, et ses souffles s'ouvrent exactement sur le temps fort.",
  "Le Cœur du Zénith est le soleil noir de VELUM. On y a rassemblé les courants ascendants, les fleurs de rappel et les grands vides : c'est le monde de l'élan pur, celui qui apprend à lâcher prise.",
  "Le Théâtre des Heures est le cœur dramatique du jeu : rideaux rouges, fosse vide, masques et partitions. Ses six niveaux introduisent la Rature, l'Écho et les trois premiers Gardiens, chacun sur une scène dédiée.",
  "Les Jardins Suspendus sont un rêve de jour : les premiers couloirs à trois voies et la mode Miroir. On y apprend à se déplacer de gauche à droite sans jamais perdre la mesure.",
  "La Mer Sans Fond a apporté la marée et le rebond : dalles flottantes, eaux montantes, murs de tuiles à charger. Son décor abyssal est éclairé par les méduses et la lumière de la Baleine.",
  "Le monde le plus récent : L'Horloge Inverse retourne le temps à l'intérieur de ses zones inversées. Le décor recule, les piques se rallument à l'envers et la dernière scène mêle rebond, couloirs et temps remonté.",
  "Sous les neuf mondes, Les Fondations sont nées d'une seule idée : que la gravité pouvait changer de direction sans changer de monde. Quatre assises de pierre — piliers ocre, voûte de turquoise, puits violet et cœur de bronze — y abritent des champs de gravité locale qui font tomber Lumen vers un plafond ou une paroi pendant quelques secondes. Au centre sonne Le Beffroi, sixième Gardien.",
  "Les Serres de Verre sont nées de l'idée d'un tempo visible : des parois de cristal qui cèdent quand on les frappe sur le temps et résistent quand on les frappe à contretemps. Quatre serres — verre, rosiers, glycine et dôme — chacune avec sa lumière et ses vitraux, gardées par La Jardinière, septième Gardienne.",
  "Les Aiguilles ferment le grand tour du rêve : au sommet se dresse un cadran géant dont les aiguilles tournent en cadence. Ouvertes sur le temps, elles donnent le passage ; refermées entre deux temps, elles le gardent sans jamais tuer. Quatre niveaux — minuterie, ressort, givre et tourbillon — mènent au Carillonneur, huitième Gardien.",
  "Les Échos ouvrent un sanctuaire de miroirs derrière les Aiguilles. Lumen y déclenche des échos : des copies qui rejouent son saut précédent un à deux temps plus tard et ouvrent ou referment le passage. Quatre niveaux — murmure, reflet retardé, galerie des ondes et chœur des éclats — mènent au Miroir, neuvième Gardien, dont la phase finale renvoie les sauts du joueur.",
  "Les Marées sont le monde de l'eau vivante. La marée y monte et redescend sur le tempo : sous l'eau, Lumen ralentit et perd son élan ; hors de l'eau, la pierre mouillée le fait glisser. Quatre niveaux — ressac, écume, lame et grand reflux — mènent à La Vague, dixième Gardien, dont les lames de marée montent à chaque phase.",
  "Les Cristaux ferment le palais du rêve : un monde de quartz et de lumière où les plateformes de cristal s'éveillent sur le tempo, restent solides quelques temps, se brisent en éclats puis reviennent au cycle suivant. Quatre niveaux — seuil de quartz, galerie de verre, cœur de prisme et couronne d'éclats — chacun avec sa palette et sa musique, mènent à Le Prisme, onzième Gardien, dont les faisceaux découpent le sol en trois couloirs.",
];

const GUARDIAN_CREATION: Record<string, string> = {
  boss1:
    "Le Métronome devait être le premier obstacle du Théâtre : un gardien-musique qui compte chaque seconde à voix haute. Son corps de balancier, ses trois paliers et ses frappes annoncées une mesure à l'avance ont servi de modèle à tous les suivants.",
  boss2:
    "La Cantatrice est née d'une question : et si un Gardien ne frappait pas, mais chantait ? Ses notes basses roulent au sol et ses aigus percent le plafond ; il faut passer entre les deux.",
  boss3:
    "L'Horloger Noir assemble les deux premiers Gardiens en un seul mécanisme : trois phases, des aiguilles croisées et une dernière boucle lisible comme une évidence.",
  boss4:
    "La Baleine des Marées est la Gardienne du monde VIII. Elle nage d'un couloir à l'autre à chaque phase ; ses vagues basses se sautent, ses lames hautes s'esquivent, et son chant est une nappe d'eau qui monte.",
  boss5:
    "Le Régisseur Inversé est le cinquième et dernier Gardien. Son idée de création : rejouer les attaques du joueur à l'envers. Ses trois phases, « La Partition Miroir », « Les Répliques » et « Le Dernier Rappel », se lisent dans le temps inversé de l'Horloge.",
  boss6:
    "Le Beffroi est le sixième Gardien, gardien des Fondations. Sa musique dédiée, « Le Beffroi », bat à 166 BPM sur des percussions de bronze. Ses trois phases — « Le Carillon », « Les Trois Cloches » et « Le Grand Tocsin » — introduisent une attaque nouvelle : la cloche, large de quatre-vingt-quatre pixels, annoncée une mesure à l'avance et à enjamber d'un saut. Le vaincre offre l'Aile du Beffroi et quatre cosmétiques des Fondations.",
  boss7:
    'Septième Gardienne : La Jardinière est née des Serres de Verre. Ses vrilles cinglent comme des colonnes et ses racines balaient le sol comme des vagues basses ; chaque attaque s’annonce une mesure à l’avance, et ses pétales de verre rose éclairent les trois sceaux. La vaincre offre l’Aile de la Jardinière, la Floraison de Verre et les cosmétiques des Serres.',
  boss8:
    'Huitième Gardien : Le Carillonneur veille au sommet des Aiguilles. Sa musique dédiée bat à 168 BPM sur des cloches de bronze ; ses trois phases — « Le Premier Coup », « Les Douze Coups » et « Le Grand Carillon » — font répondre piliers, notes et grandes cloches, toujours annoncés une mesure à l’avance. Le vaincre offre l’Aile du Carillonneur, le Grand Carillon et les cosmétiques des Aiguilles.',
  boss9:
    'Neuvième Gardien : Le Miroir veille au fond des Échos. Sa musique dédiée bat à 170 BPM sur des reflets de verre ; ses trois phases — « Le Premier Reflet », « Les Copies Croisées » et « Le Grand Miroir » — renvoient les sauts du joueur : un reflet ne frappe que si Lumen a sauté dans les deux derniers temps. Le vaincre offre l’Aile du Miroir, le Grand Miroir et les cosmétiques des Échos.',
  boss10:
    'Dixième Gardien : La Vague veille au large des Marées. Sa musique dédiée bat à 176 BPM sur un ressac de cuivre ; ses trois phases — « Le Ressac », « L’Écume » et « La Déferlante » — font monter les lames de marée : sept attaques au Ressac, douze à L’Écume, vingt à La Déferlante. Les lames basses se sautent, les lames hautes s’esquivent dans les trois couloirs, toujours annoncées une mesure à l’avance. Le vaincre offre l’Aile de la Vague, la Déferlante et les cosmétiques des Marées.',
  boss11:
    'Onzième Gardien : Le Prisme veille au cœur des Cristaux. Sa musique dédiée bat à 182 BPM sur des prismes frottés et des éclats de verre ; ses trois phases — « La Réfraction », « Le Spectre » et « L’Éclat Blanc » — découpent le sol en faisceaux de lumière : faisceaux bas à sauter dans les trois couloirs, faisceaux hauts à esquiver d’un changement de couloir, toujours annoncés une mesure à l’avance. Le vaincre offre l’Aile du Prisme, le Grand Prisme et les cosmétiques des Cristaux.',
};

export const WORLD_CONCEPTS: ConceptEntry[] = WORLDS.map((w, i) => ({
  id: `world-${i}`,
  kind: 'world' as const,
  roman: w.roman,
  name: w.name,
  subtitle: `${w.tagline} · ${w.music}`,
  creation: WORLD_CREATION[i] ?? w.blurb,
  palette: [w.accent, w.accent2, w.ink],
  art: worldArtSvg(i),
  levels: CAMPAIGN_LEVELS.filter((l) => l.world === i).map((l) => l.name),
}));

export const GUARDIAN_CONCEPTS: ConceptEntry[] = BOSSES.map((b) => ({
  id: `guardian-${b.id}`,
  kind: 'guardian' as const,
  roman: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][b.order] ?? String(b.order + 1),
  name: b.name,
  subtitle: `${b.epithet} · ${b.level.bpm} BPM`,
  creation: GUARDIAN_CREATION[b.id] ?? b.blurb,
  palette: [b.accent, b.accent2, themeForWorld(b.level.world).ink],
  art: guardianArtSvg(b.order, b.accent, b.accent2),
}));

export const CONCEPT_BOOK: ConceptEntry[] = [...WORLD_CONCEPTS, ...GUARDIAN_CONCEPTS];

export interface MuseumTrack {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  worldId: number | null;
  origin: string;
  drums: string;
}

function trackOrigin(track: TrackDef): { worldId: number | null; origin: string } {
  const lvl = CAMPAIGN_LEVELS.find((l) => l.trackId === track.id);
  if (lvl) return { worldId: lvl.world, origin: `${WORLDS[lvl.world].roman} · ${WORLDS[lvl.world].name}` };
  const boss = BOSSES.find((b) => b.level.trackId === track.id);
  if (boss) return { worldId: boss.level.world, origin: `Gardien · ${boss.name}` };
  const special: Record<string, string> = {
    vestibule: 'Menu · Vestibule de VELUM',
    journal: 'Rituel du jour',
    endless: 'La Course sans Fin · L’Épreuve',
    miroir: 'Mode Miroir · Les Jardins Suspendus',
    atelier: 'Atelier · Créations',
  };
  return { worldId: null, origin: special[track.id] ?? 'Atelier de VELUM' };
}

export const MUSEUM_TRACKS: MuseumTrack[] = Object.values(TRACKS).map((t) => {
  const o = trackOrigin(t);
  return { id: t.id, title: t.title, subtitle: t.subtitle, bpm: t.bpm, worldId: o.worldId, origin: o.origin, drums: t.drums };
});

/** Compact inline SVG motif for a world (uses the world palette, no external asset). */
export function worldArtSvg(worldIndex: number): string {
  const t = themeForWorld(worldIndex);
  const [a, b, c] = [t.accent, t.accent2, t.ink];
  const motifs = [
    // I — arches and dawn
    `<path d="M20 150 A60 60 0 0 1 140 150" fill="none" stroke="${a}" stroke-width="5"/><path d="M45 150 A35 35 0 0 1 115 150" fill="none" stroke="${b}" stroke-width="4"/><circle cx="80" cy="58" r="20" fill="${a}" opacity=".9"/><path d="M10 158 H150" stroke="${c}" stroke-width="3"/>`,
    // II — lotus and tide
    `<path d="M8 120 Q45 96 80 120 T152 120" fill="none" stroke="${a}" stroke-width="5"/><path d="M24 142 Q52 124 80 142 T136 142" fill="none" stroke="${b}" stroke-width="4"/><circle cx="80" cy="70" r="17" fill="${b}" opacity=".85"/><path d="M80 92 Q64 112 80 128 Q96 112 80 92Z" fill="${a}"/>`,
    // III — open book and glyph
    `<path d="M80 52 L34 66 V140 L80 126 L126 140 V66 Z" fill="none" stroke="${a}" stroke-width="5"/><path d="M80 52 V126" stroke="${b}" stroke-width="4"/><path d="M46 86 H68 M46 102 H68 M92 86 H114 M92 102 H114" stroke="${b}" stroke-width="4"/>`,
    // IV — clock hands
    `<circle cx="80" cy="96" r="48" fill="none" stroke="${a}" stroke-width="5"/><path d="M80 96 V62 M80 96 L108 108" stroke="${b}" stroke-width="6" stroke-linecap="round"/><path d="M80 40 V48 M136 96 H128 M80 152 V144 M24 96 H32" stroke="${a}" stroke-width="4"/>`,
    // V — black sun
    `<circle cx="80" cy="96" r="34" fill="${c}" stroke="${a}" stroke-width="5"/><path d="M80 36 V54 M80 138 V156 M20 96 H38 M122 96 H140 M38 54 L50 66 M110 126 L122 138 M122 54 L110 66 M50 126 L38 138" stroke="${b}" stroke-width="4"/>`,
    // VI — theatre masks
    `<path d="M42 58 Q80 44 118 58 V100 Q118 136 80 148 Q42 136 42 100Z" fill="none" stroke="${a}" stroke-width="5"/><path d="M58 86 Q66 78 74 86 M86 86 Q94 78 102 86" stroke="${b}" stroke-width="4" fill="none"/><path d="M64 112 Q80 126 96 112" stroke="${a}" stroke-width="4" fill="none"/>`,
    // VII — suspended leaves
    `<path d="M80 156 V54" stroke="${a}" stroke-width="4"/><path d="M80 78 Q52 70 46 46 Q74 50 80 78Z" fill="${a}" opacity=".9"/><path d="M80 104 Q108 96 114 72 Q86 76 80 104Z" fill="${b}" opacity=".9"/><path d="M80 132 Q52 124 46 100 Q74 104 80 132Z" fill="${b}" opacity=".7"/>`,
    // VIII — wave and whale
    `<path d="M8 122 Q40 98 72 122 T136 122 Q152 122 152 138 H8Z" fill="${a}" opacity=".55"/><path d="M36 100 Q64 72 104 88 Q120 94 122 76 Q136 90 132 108 Q86 114 36 100Z" fill="${b}"/><circle cx="112" cy="90" r="3" fill="${c}"/>`,
    // IX — reverse clock
    `<circle cx="80" cy="96" r="46" fill="none" stroke="${a}" stroke-width="5"/><path d="M80 132 V96 L54 82" stroke="${b}" stroke-width="6" stroke-linecap="round"/><path d="M106 60 L116 46 M116 46 L102 46 M116 46 L116 60" stroke="${a}" stroke-width="4" fill="none"/>`,
    // X — foundations: pillars, inverted ceiling slab and a bronze bell
    `<path d="M22 152 H138" stroke="${a}" stroke-width="4"/><path d="M22 44 H138" stroke="${a}" stroke-width="4"/><rect x="34" y="44" width="10" height="108" fill="${b}"/><rect x="116" y="44" width="10" height="108" fill="${b}"/><path d="M62 66 Q62 52 78 52 H82 Q98 52 98 66 L104 104 H56Z" fill="${a}"/><circle cx="80" cy="112" r="6" fill="${b}"/><path d="M80 44 V52" stroke="${b}" stroke-width="4"/>`,
    // XI — glasshouse: dome of glass, pane and a flowering tendril
    `<path d="M26 148 V84 A54 54 0 0 1 134 84 V148" fill="none" stroke="${a}" stroke-width="5"/><path d="M50 148 V86 A30 30 0 0 1 110 86 V148" fill="none" stroke="${b}" stroke-width="3" opacity=".8"/><path d="M80 44 V148 M26 96 H134 M42 72 H118" stroke="${b}" stroke-width="3" opacity=".7"/><path d="M80 148 Q92 118 108 110 Q98 132 80 148Z" fill="${a}"/><circle cx="108" cy="108" r="8" fill="${b}"/><path d="M66 110 L74 118 M66 118 L74 110" stroke="${b}" stroke-width="3"/>`,
    // XII — clock face with two rotating needles and a bell
    `<circle cx="80" cy="96" r="52" fill="none" stroke="${a}" stroke-width="5"/><path d="M80 96 V56" stroke="${a}" stroke-width="7" stroke-linecap="round"/><path d="M80 96 L116 108" stroke="${b}" stroke-width="6" stroke-linecap="round"/><circle cx="80" cy="96" r="8" fill="${b}"/><path d="M80 30 V44 M134 96 H140 M80 152 V158 M20 96 H26" stroke="${a}" stroke-width="4"/><path d="M62 70 Q62 58 80 58 Q98 58 98 70 L104 86 H56Z" fill="${c}" opacity=".0"/>`,
    // XIII — two facing mirrors and an echo wave
    `<rect x="30" y="36" width="36" height="108" rx="8" fill="none" stroke="${a}" stroke-width="5"/><rect x="94" y="36" width="36" height="108" rx="8" fill="none" stroke="${b}" stroke-width="5"/><path d="M66 66 H94 M66 86 H94 M66 106 H94" stroke="${a}" stroke-width="3" opacity=".8"/><path d="M80 62 V142" stroke="${b}" stroke-width="4" stroke-linecap="round"/><circle cx="80" cy="54" r="10" fill="${a}" opacity=".9"/>`,
    // XIV — rising tide: cresting waves, foam and a moon over the swell
    `<circle cx="112" cy="48" r="16" fill="${b}" opacity=".85"/><path d="M8 118 Q34 92 60 112 Q76 124 92 104 Q106 88 128 100 Q142 108 152 98 V126 Q110 136 64 126 Q32 120 8 128Z" fill="${a}" opacity=".6"/><path d="M14 142 Q44 128 74 142 T134 142 T154 140" fill="none" stroke="${b}" stroke-width="4"/><path d="M18 154 Q48 144 78 154 T138 154" fill="none" stroke="${a}" stroke-width="3" opacity=".7"/><circle cx="44" cy="88" r="4" fill="${b}"/><circle cx="56" cy="78" r="3" fill="${a}"/>`,
    // XV — crystals: a tall prism splitting a beam of light into shards
    `<path d="M80 34 L116 84 L80 152 L44 84 Z" fill="none" stroke="${a}" stroke-width="5"/><path d="M80 34 V152 M44 84 H116" stroke="${b}" stroke-width="3" opacity=".8"/><path d="M18 70 L44 84 L22 104" fill="none" stroke="${b}" stroke-width="4"/><path d="M116 84 L144 62 M116 84 L146 92 M116 84 L140 112" stroke="${a}" stroke-width="4" stroke-linecap="round"/><path d="M62 128 L74 150 M98 128 L86 150" stroke="${b}" stroke-width="3" opacity=".7"/><circle cx="146" cy="60" r="4" fill="${b}"/><circle cx="148" cy="94" r="4" fill="${a}"/><circle cx="142" cy="114" r="3" fill="${b}"/>`,
  ];
  return `<svg class="museum-svg" viewBox="0 0 160 180" role="img" aria-hidden="true"><defs><radialGradient id="mg${worldIndex}" cx="50%" cy="45%" r="65%"><stop offset="0%" stop-color="${b}" stop-opacity=".35"/><stop offset="100%" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><rect width="160" height="180" rx="14" fill="${c}"/><rect width="160" height="180" rx="14" fill="url(#mg${worldIndex})"/>${motifs[worldIndex] ?? motifs[0]}</svg>`;
}

/** Compact inline SVG emblem for a Guardian. */
export function guardianArtSvg(order: number, accent: string, accent2: string): string {
  const motifs = [
    `<path d="M80 30 L92 150 H68Z" fill="${accent}"/><circle cx="80" cy="44" r="16" fill="${accent2}"/><path d="M40 156 H120" stroke="${accent2}" stroke-width="5"/>`,
    `<path d="M56 140 Q56 62 80 40 Q104 62 104 140Z" fill="none" stroke="${accent}" stroke-width="6"/><circle cx="80" cy="86" r="18" fill="${accent2}"/><path d="M40 150 Q80 126 120 150" fill="none" stroke="${accent}" stroke-width="4"/>`,
    `<circle cx="80" cy="96" r="44" fill="none" stroke="${accent}" stroke-width="6"/><path d="M80 96 V58 M80 96 L110 110" stroke="${accent2}" stroke-width="6"/><circle cx="80" cy="96" r="7" fill="${accent2}"/>`,
    `<path d="M24 112 Q60 70 112 86 Q132 92 136 70 Q152 88 146 110 Q94 126 24 112Z" fill="${accent}"/><path d="M30 140 Q72 118 124 134" fill="none" stroke="${accent2}" stroke-width="5"/><circle cx="122" cy="92" r="4" fill="${accent2}"/>`,
    `<circle cx="80" cy="96" r="46" fill="none" stroke="${accent}" stroke-width="6" stroke-dasharray="10 7"/><path d="M80 130 V96 L112 78" stroke="${accent2}" stroke-width="7" stroke-linecap="round"/><path d="M44 52 L60 62 M116 52 L100 62" stroke="${accent}" stroke-width="4"/>`,
    `<path d="M52 64 Q52 42 80 42 Q108 42 108 64 L118 122 H42Z" fill="${accent}"/><circle cx="80" cy="136" r="9" fill="${accent2}"/><path d="M80 42 V28 M60 152 Q80 162 100 152" stroke="${accent2}" stroke-width="5" fill="none"/>`,
    `<path d="M80 156 Q72 110 80 70 Q88 44 104 36" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round"/><path d="M80 100 Q52 94 44 70 Q70 72 80 100Z" fill="${accent2}"/><path d="M84 76 Q110 70 120 48 Q94 50 84 76Z" fill="${accent}" opacity=".85"/><circle cx="106" cy="34" r="12" fill="${accent2}"/><circle cx="106" cy="34" r="5" fill="${accent}"/><path d="M52 148 Q80 164 108 148" fill="none" stroke="${accent2}" stroke-width="5"/>`,
    `<circle cx="80" cy="94" r="44" fill="none" stroke="${accent}" stroke-width="6"/><path d="M80 94 L80 60 M80 94 L108 106" stroke="${accent2}" stroke-width="6" stroke-linecap="round"/><path d="M54 44 Q54 28 80 28 Q106 28 106 44 L114 70 H46Z" fill="${accent}"/><circle cx="80" cy="80" r="7" fill="${accent2}"/><path d="M80 28 V18 M56 152 Q80 162 104 152" stroke="${accent2}" stroke-width="5" fill="none"/>`,
    `<ellipse cx="80" cy="92" rx="42" ry="54" fill="none" stroke="${accent}" stroke-width="6"/><path d="M80 48 V136" stroke="${accent2}" stroke-width="4"/><path d="M56 72 Q68 60 80 72 Q92 60 104 72" fill="none" stroke="${accent2}" stroke-width="5"/><path d="M56 112 Q68 124 80 112 Q92 124 104 112" fill="none" stroke="${accent}" stroke-width="5"/><circle cx="80" cy="92" r="10" fill="${accent2}"/>`,
    `<path d="M16 136 Q40 100 70 112 Q92 120 102 92 Q114 60 138 70 Q124 84 128 100 Q134 124 150 128 Q112 150 66 144 Q36 140 16 136Z" fill="${accent}"/><path d="M22 148 Q60 136 96 146 T150 144" fill="none" stroke="${accent2}" stroke-width="5"/><circle cx="120" cy="96" r="5" fill="${accent2}"/><circle cx="104" cy="116" r="4" fill="${accent2}" opacity=".8"/><circle cx="48" cy="122" r="4" fill="${accent2}" opacity=".8"/>`,
    `<path d="M80 28 L128 78 L80 154 L32 78 Z" fill="none" stroke="${accent}" stroke-width="6"/><path d="M80 28 V154 M32 78 H128" stroke="${accent2}" stroke-width="3" opacity=".85"/><path d="M10 64 L32 78 L14 98" fill="none" stroke="${accent2}" stroke-width="5"/><path d="M128 78 L152 56 M128 78 L154 86 M128 78 L148 108" stroke="${accent}" stroke-width="5" stroke-linecap="round"/><circle cx="154" cy="54" r="5" fill="${accent2}"/><circle cx="156" cy="88" r="4" fill="${accent}"/><circle cx="150" cy="110" r="4" fill="${accent2}"/>`,
  ];
  const motif = motifs[Math.min(order, motifs.length - 1)];
  return `<svg class="museum-svg" viewBox="0 0 160 180" role="img" aria-hidden="true"><defs><radialGradient id="gb${order}" cx="50%" cy="45%" r="65%"><stop offset="0%" stop-color="${accent2}" stop-opacity=".35"/><stop offset="100%" stop-color="#0c0a1c" stop-opacity="0"/></radialGradient></defs><rect width="160" height="180" rx="14" fill="#0c0a1c"/><rect width="160" height="180" rx="14" fill="url(#gb${order})"/>${motif}</svg>`;
}

/** v2.4: every fragment in the Museum — 10 story chapters + 12 chronicle + epilogue. */
export interface MuseumFragment {
  id: string;
  kind: 'story' | 'chronicle';
  order: number;
  chapter: string;
  chapterEn: string;
  title: string;
  titleEn: string;
  speaker: string;
  speakerEn: string;
  hint: string;
  hintEn: string;
  stars: number;
  isFinal: boolean;
}

export const MUSEUM_FRAGMENTS: MuseumFragment[] = [
  ...STORY.map((f) => ({
    id: f.id,
    kind: 'story' as const,
    order: f.order,
    chapter: f.chapter,
    chapterEn: f.chapter,
    title: f.title,
    titleEn: f.title,
    speaker: f.speaker,
    speakerEn: f.speaker,
    hint: f.hint,
    hintEn: f.hint,
    stars: 0,
    isFinal: false,
  })),
  ...CHRONICLE.map((f) => ({
    id: f.id,
    kind: 'chronicle' as const,
    order: f.order,
    chapter: f.chapter,
    chapterEn: f.chapterEn,
    title: f.title,
    titleEn: f.titleEn,
    speaker: f.speaker,
    speakerEn: f.speakerEn,
    hint: f.hint,
    hintEn: f.hintEn,
    stars: f.stars,
    isFinal: Boolean(f.final),
  })),
];

/** A small color swatch row for a cosmetic preview. */
export function swatchHtml(preview: string[]): string {
  return `<span class="museum-swatches">${preview.map((c) => `<i style="background:${c}"></i>`).join('')}</span>`;
}
