// Achievements, cosmetics and derived progress. Everything here is earned by
// playing: there is no currency and nothing to buy.

import { BOSSES } from './bosses';
import { CAMPAIGN_LEVELS, MIRROR_LEVELS } from './levels';
import { CHALLENGES, dateKeyUTC } from './modes';
import type { SaveData } from './save';
import { DIFFICULTIES, Difficulty } from './types';

export type CosmeticCategory = 'skin' | 'trail' | 'particles' | 'palette' | 'victory';

export const CATEGORY_LABEL: Record<CosmeticCategory, string> = {
  skin: 'Apparences',
  trail: 'Traînées',
  particles: 'Particules',
  palette: 'Couleurs',
  victory: 'Victoires',
};

export const CATEGORY_ICON: Record<CosmeticCategory, string> = {
  skin: 'spark',
  trail: 'wing',
  particles: 'moon',
  palette: 'sun',
  victory: 'crown',
};

export interface ProgressContext {
  save: SaveData;
  completed: number;
  stars: number;
  fragments: number;
  perfects: number;
  worldCompleted: boolean[];
  worldCounts: number[];
  worldTotals: number[];
  difficultyCompleted: Record<Difficulty, number>;
  allCompleted: boolean;
  bestEndless: number;
  bestEndlessScore: number;
  challengesCompleted: number;
  dailyCompleted: number;
  dailyStreak: number;
  timeAttackRecords: number;
  timeAttackGold: number;
  levelsWithAccuracy90: number;
  totalScore: number;
  // ── v1.1
  theatreCompleted: number;
  theatreMaster: number;
  bossesDefeated: number;
  mirrorCompleted: number;
  mirrorPerfects: number;
  chronoWorldsClosed: number;
  storyRead: number;
  rewrites: number;
  echos: number;
  // ── v2.1
  baleineDefeated: number;
  merHardCompleted: number;
  ghostsBeaten: number;
  rebonds: number;
  // ── v2.3
  duoRuns: number;
  duoRescues: number;
  epreuveBestTier: number;
  epreuveBestWave: number;
  epreuveBestScore: number;
  museumVisits: number;
  // ── v2.4
  localGravity: number;
  relaisRuns: number;
  relaisBestTime: number | null;
  // ── v2.5
  glassBroken: number;
  echoWon: number;
  defisPlayed: number;
  defisBeaten: number;
  vlm3Shared: number;
  // ── v2.6
  needlesPassed: number;
  sprintRuns: number;
  sprintBestRounds: number;
  // ── v2.7
  echoClones: number;
  echoLocksPassed: number;
  echoCourseRuns: number;
  echoCourseBeaten: number;
  echoCourseBestTime: number | null;
  // ── v2.8
  tidalBeats: number;
  tidalGlides: number;
}

export const WORLD_SIZE = [4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4];
/** The five historical worlds whose Chrono completion earns the Sceau des Cinq Mondes. */
export const CHRONO_SEAL_WORLDS = 5;

export interface ChronoWorldStatus {
  world: number;
  levels: number;
  recorded: number;
  gold: number;
  totalTime: number | null;
  closed: boolean;
}

/** Chrono (Contre-la-montre) status per world: best time of the world and its badge. */
export function chronoWorlds(save: SaveData): ChronoWorldStatus[] {
  return WORLD_SIZE.map((count, world) => {
    const levels = CAMPAIGN_LEVELS.filter((l) => l.world === world);
    let recorded = 0;
    let gold = 0;
    let total = 0;
    for (const l of levels) {
      const rec = save.timeAttack?.[l.id];
      if (!rec) continue;
      recorded++;
      total += rec.bestTime;
      if (rec.medal === 'or') gold++;
    }
    return {
      world,
      levels: count,
      recorded,
      gold,
      totalTime: recorded > 0 ? Math.round(total * 100) / 100 : null,
      closed: recorded === count && gold === count,
    };
  });
}

export function dailyStreakFrom(save: SaveData, today: string = dateKeyUTC()): number {
  let streak = 0;
  const cursor = new Date(`${today}T00:00:00Z`);
  // Today counts if done; otherwise start counting from yesterday.
  if (!save.daily[today]?.completed) cursor.setUTCDate(cursor.getUTCDate() - 1);
  for (let i = 0; i < 400; i++) {
    const key = dateKeyUTC(cursor);
    if (save.daily[key]?.completed) {
      streak++;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else break;
  }
  return streak;
}

export function makeContext(save: SaveData): ProgressContext {
  const worldCounts: number[] = WORLD_SIZE.map(() => 0);
  const worldCompleted: boolean[] = WORLD_SIZE.map(() => false);
  const difficultyCompleted: Record<Difficulty, number> = { Easy: 0, Normal: 0, Hard: 0, Expert: 0, Master: 0 };
  let completed = 0;
  let stars = 0;
  let fragments = 0;
  let perfects = 0;
  let levelsWithAccuracy90 = 0;
  let totalScore = 0;
  for (const level of CAMPAIGN_LEVELS) {
    const rec = save.levels[level.id];
    if (!rec) continue;
    stars += rec.stars ?? 0;
    fragments += popcount(rec.fragmentsMask ?? 0);
    totalScore += rec.bestScore ?? 0;
    if (rec.bestAccuracy >= 90) levelsWithAccuracy90++;
    if (rec.perfect) perfects++;
    if (rec.completed) {
      completed++;
      worldCounts[level.world]++;
      difficultyCompleted[level.difficulty]++;
    }
  }
  for (let w = 0; w < WORLD_SIZE.length; w++) worldCompleted[w] = worldCounts[w] >= WORLD_SIZE[w];
  const challengesCompleted = CHALLENGES.filter((c) => save.challenges[c.id]?.completed).length;
  const dailyCompleted = Object.values(save.daily).filter((d) => d.completed).length;
  const timeAttackRecords = Object.keys(save.timeAttack ?? {}).length;
  const timeAttackGold = Object.values(save.timeAttack ?? {}).filter((r) => r.medal === 'or').length;
  return {
    save,
    completed,
    stars,
    fragments,
    perfects,
    worldCompleted,
    worldCounts,
    worldTotals: [...WORLD_SIZE],
    difficultyCompleted,
    allCompleted: completed >= CAMPAIGN_LEVELS.length,
    bestEndless: save.endless.bestDistance,
    bestEndlessScore: save.endless.bestScore,
    challengesCompleted,
    dailyCompleted,
    dailyStreak: dailyStreakFrom(save),
    timeAttackRecords,
    timeAttackGold,
    levelsWithAccuracy90,
    totalScore,
    theatreCompleted: worldCounts[5] ?? 0,
    theatreMaster: ['l26', 'l27'].filter((id) => save.levels[id]?.completed).length,
    bossesDefeated: BOSSES.filter((b) => save.bosses?.[b.id]?.defeated).length,
    mirrorCompleted: MIRROR_LEVELS.filter((l) => save.mirror?.[l.id]?.completed).length,
    mirrorPerfects: MIRROR_LEVELS.filter((l) => (save.mirror?.[l.id]?.stars ?? 0) >= 3).length,
    chronoWorldsClosed: chronoWorlds(save).filter((w) => w.closed).length,
    storyRead: (save.storyRead ?? []).length,
    rewrites: save.stats.rewrites ?? 0,
    echos: save.stats.echos ?? 0,
    baleineDefeated: save.bosses?.['boss4']?.defeated ? 1 : 0,
    merHardCompleted: ['l30', 'l31'].filter((id) => save.levels[id]?.completed).length,
    ghostsBeaten: save.stats.ghostsBeaten ?? 0,
    rebonds: save.stats.rebounds ?? 0,
    duoRuns: save.stats.duoRuns ?? 0,
    duoRescues: save.stats.duoRescues ?? 0,
    epreuveBestTier: save.stats.epreuveBestTier ?? 0,
    epreuveBestWave: save.stats.epreuveBestWave ?? 0,
    epreuveBestScore: save.stats.epreuveBestScore ?? 0,
    museumVisits: save.stats.museumVisits ?? 0,
    localGravity: save.stats.localGravity ?? 0,
    relaisRuns: save.stats.relaisRuns ?? 0,
    relaisBestTime: save.relais?.bestTime ?? null,
    glassBroken: save.stats.glassBroken ?? 0,
    echoWon: save.stats.echoWon ?? 0,
    defisPlayed: save.stats.defisPlayed ?? 0,
    defisBeaten: save.stats.defisBeaten ?? 0,
    vlm3Shared: save.stats.vlm3Shared ?? 0,
    needlesPassed: save.stats.needlesPassed ?? 0,
    sprintRuns: save.stats.sprintRuns ?? 0,
    sprintBestRounds: save.stats.sprintBestRounds ?? 0,
    echoClones: save.stats.echoClones ?? 0,
    echoLocksPassed: save.stats.echoLocksPassed ?? 0,
    echoCourseRuns: save.stats.echoCourseRuns ?? 0,
    echoCourseBeaten: save.stats.echoCourseBeaten ?? 0,
    echoCourseBestTime: (save.stats.echoCourseBestTime ?? 0) > 0 ? save.stats.echoCourseBestTime : null,
    tidalBeats: save.stats.tidalBeats ?? 0,
    tidalGlides: save.stats.tidalGlides ?? 0,
  };
}

export function popcount(n: number): number {
  let c = 0;
  for (let i = 0; i < 3; i++) if (n & (1 << i)) c++;
  return c;
}

// ────────────────────────────────────────────────────────────── Achievements

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  target: number;
  unit: string;
  value: (ctx: ProgressContext) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_steps', name: 'Premier Souffle', description: 'Terminer un niveau de la campagne.', icon: 'spark', target: 1, unit: 'niveau', value: (c) => c.completed },
  { id: 'world_dawn', name: 'Les Aubes', description: "Terminer les 4 niveaux de L'Atelier des Aubes.", icon: 'sun', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[0] },
  { id: 'world_tide', name: 'Jardin Secret', description: 'Terminer les 4 niveaux du Jardin des Marées.', icon: 'flower', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[1] },
  { id: 'world_echo', name: "Lecteur d'Échos", description: 'Terminer les 4 niveaux de la Bibliothèque des Échos.', icon: 'book', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[2] },
  { id: 'world_glass', name: "Briseur d'Horloge", description: "Terminer les 4 niveaux de L'Horloge de Verre.", icon: 'clock', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[3] },
  { id: 'world_zenith', name: 'Cœur du Zénith', description: 'Terminer les 5 niveaux du Cœur du Zénith.', icon: 'crown', target: 5, unit: 'niveaux', value: (c) => c.worldCounts[4] },
  { id: 'world_theatre', name: 'Maître de Scène', description: 'Terminer les 6 niveaux du Théâtre des Heures.', icon: 'mask', target: 6, unit: 'niveaux', value: (c) => c.worldCounts[5] },
  { id: 'ten_levels', name: 'Initié', description: 'Terminer 10 niveaux de la campagne.', icon: 'feather', target: 10, unit: 'niveaux', value: (c) => c.completed },
  { id: 'all_levels', name: 'Architecte des Rêves', description: 'Terminer les 57 niveaux de la campagne.', icon: 'infinity', target: 57, unit: 'niveaux', value: (c) => c.completed },
  { id: 'clean_one', name: 'Sans Faute', description: "Terminer un niveau sans jamais tomber.", icon: 'star', target: 1, unit: 'niveau', value: (c) => c.perfects },
  { id: 'clean_five', name: 'Main de Lumière', description: 'Terminer 5 niveaux sans jamais tomber.', icon: 'star', target: 5, unit: 'niveaux', value: (c) => c.perfects },
  { id: 'clean_ten', name: 'Perfectionniste', description: 'Terminer 10 niveaux sans jamais tomber.', icon: 'star', target: 10, unit: 'niveaux', value: (c) => c.perfects },
  { id: 'shards_15', name: "Chasseur d'Aurore", description: "Cueillir 15 fragments d'aurore.", icon: 'shard', target: 15, unit: 'fragments', value: (c) => c.fragments },
  { id: 'shards_30', name: 'Reliquaire', description: "Cueillir 30 fragments d'aurore.", icon: 'shard', target: 30, unit: 'fragments', value: (c) => c.fragments },
  { id: 'shards_all', name: 'Reliquaire Céleste', description: "Cueillir les 171 fragments d'aurore de la campagne.", icon: 'shard', target: 171, unit: 'fragments', value: (c) => c.fragments },
  { id: 'stars_15', name: 'Étoile Montante', description: 'Obtenir 15 étoiles.', icon: 'star', target: 15, unit: 'étoiles', value: (c) => c.stars },
  { id: 'stars_40', name: 'Ciel Étoilé', description: 'Obtenir 40 étoiles.', icon: 'star', target: 40, unit: 'étoiles', value: (c) => c.stars },
  { id: 'stars_all', name: "Couronne d'Aurore", description: 'Obtenir les 171 étoiles de la campagne.', icon: 'crown', target: 171, unit: 'étoiles', value: (c) => c.stars },
  { id: 'rhythm_15', name: 'Rythme Infini', description: 'Atteindre un combo rythmique de 15.', icon: 'wave', target: 15, unit: 'combo', value: (c) => c.save.stats.maxCombo },
  { id: 'metronome', name: 'Métronome', description: 'Terminer un niveau avec au moins 90 % de précision rythmique.', icon: 'clock', target: 1, unit: 'niveau', value: (c) => c.levelsWithAccuracy90 },
  { id: 'chrono_first', name: 'Premier Chrono', description: 'Établir un record en Contre-la-montre.', icon: 'hourglass', target: 1, unit: 'record', value: (c) => c.timeAttackRecords },
  { id: 'chrono_five', name: 'Sprinteur', description: 'Établir un record en Contre-la-montre sur 5 niveaux.', icon: 'hourglass', target: 5, unit: 'records', value: (c) => c.timeAttackRecords },
  { id: 'gold_three', name: 'Éclair', description: 'Décrocher 3 médailles d’or en Contre-la-montre.', icon: 'medal', target: 3, unit: 'médailles', value: (c) => c.timeAttackGold },
  { id: 'trial_three', name: 'Funambule', description: 'Réussir 3 défis du Veilleur.', icon: 'flame', target: 3, unit: 'défis', value: (c) => c.challengesCompleted },
  { id: 'trial_all', name: 'Maître des Contraintes', description: 'Réussir les 8 défis du Veilleur.', icon: 'flame', target: 8, unit: 'défis', value: (c) => c.challengesCompleted },
  { id: 'endless_1000', name: 'Au-delà', description: 'Parcourir 1 000 mètres en Mode Endless.', icon: 'infinity', target: 1000, unit: 'm', value: (c) => c.bestEndless },
  { id: 'endless_2500', name: 'Sans Fin', description: 'Parcourir 2 500 mètres en Mode Endless.', icon: 'infinity', target: 2500, unit: 'm', value: (c) => c.bestEndless },
  { id: 'daily_one', name: 'Rituel', description: 'Réussir un Défi du jour.', icon: 'moon', target: 1, unit: 'jour', value: (c) => c.dailyCompleted },
  { id: 'daily_five', name: 'Assidu', description: 'Réussir 5 Défis du jour.', icon: 'moon', target: 5, unit: 'jours', value: (c) => c.dailyCompleted },
  { id: 'phoenix', name: 'Phénix', description: 'Renaître de 50 chutes toutes modes confondus.', icon: 'feather', target: 50, unit: 'chutes', value: (c) => c.save.stats.deaths },
  { id: 'voyager', name: 'Grand Voyageur', description: 'Cumuler 15 minutes de jeu.', icon: 'compass', target: 900, unit: 'secondes', value: (c) => Math.floor(c.save.stats.playSeconds) },
  // ── v1.1 achievements (8 campaign/modes + 3 mirror)
  { id: 'boss_first', name: 'Premier Gardien', description: 'Vaincre un Gardien des Heures.', icon: 'crown', target: 1, unit: 'gardien', value: (c) => c.bossesDefeated },
  { id: 'boss_all', name: 'Les Trois Gardiens', description: 'Vaincre les trois Gardiens des Heures.', icon: 'crown', target: 3, unit: 'gardiens', value: (c) => c.bossesDefeated },
  { id: 'rewrite_ten', name: 'Raturier', description: 'Utiliser la Rature 10 fois.', icon: 'quill', target: 10, unit: 'ratures', value: (c) => c.rewrites },
  { id: 'echo_ten', name: 'Chœur d’Échos', description: 'Réveiller 10 diapasons avec ton écho.', icon: 'wave', target: 10, unit: 'diapasons', value: (c) => c.echos },
  { id: 'chrono_world', name: 'Monde Bouclé', description: 'Décrocher l’or sur tous les niveaux d’un monde en Contre-la-montre.', icon: 'hourglass', target: 1, unit: 'monde', value: (c) => c.chronoWorldsClosed },
  { id: 'chrono_seal', name: 'Sceau des Cinq Mondes', description: 'Boucler les cinq premiers mondes en Contre-la-montre.', icon: 'medal', target: CHRONO_SEAL_WORLDS, unit: 'mondes', value: (c) => Math.min(c.chronoWorldsClosed, CHRONO_SEAL_WORLDS) },
  { id: 'story_all', name: 'Conteur', description: 'Lire les 10 fragments du Récit.', icon: 'book', target: 10, unit: 'fragments', value: (c) => c.storyRead },
  { id: 'mirror_first', name: 'Reflet', description: 'Terminer un niveau en Mode Miroir.', icon: 'mirror', target: 1, unit: 'niveau', value: (c) => c.mirrorCompleted },
  { id: 'mirror_perfect', name: 'Miroir Parfait', description: 'Obtenir les 3 étoiles sur un niveau en Mode Miroir.', icon: 'mirror', target: 1, unit: 'niveau', value: (c) => c.mirrorPerfects },
  { id: 'mirror_all', name: 'Symétrie', description: 'Terminer les 27 niveaux en Mode Miroir.', icon: 'mirror', target: 27, unit: 'niveaux', value: (c) => c.mirrorCompleted },
  // ── v2.1 achievements (5): world VIII, the whale, the rebound, the ghosts
  { id: 'world_mer', name: 'La Mer Sans Fond', description: 'Terminer les 4 niveaux de La Mer Sans Fond.', icon: 'wave', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[7] ?? 0 },
  { id: 'mer_hard', name: 'Contre-Marée', description: 'Terminer les deux niveaux Hard de La Mer Sans Fond.', icon: 'wave', target: 2, unit: 'niveaux', value: (c) => c.merHardCompleted },
  { id: 'baleine', name: 'La Baleine des Marées', description: 'Vaincre La Baleine des Marées, quatrième Gardienne.', icon: 'crown', target: 1, unit: 'gardienne', value: (c) => c.baleineDefeated },
  { id: 'rebond_ten', name: 'Effet Ressac', description: 'Rebondir 10 fois sur les murs de tuiles.', icon: 'feather', target: 10, unit: 'rebonds', value: (c) => c.rebonds },
  { id: 'ghost_three', name: 'Chasseur de Fantômes', description: 'Battre 3 fantômes en course.', icon: 'hourglass', target: 3, unit: 'fantômes', value: (c) => c.ghostsBeaten },
  // ── v2.2 achievements (6): world IX, the inverse clock, the marathon, the Atelier
  { id: 'world_inverse', name: "L'Heure Renversée", description: "Terminer les 4 niveaux de L'Horloge Inverse.", icon: 'clock', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[8] ?? 0 },
  { id: 'inverse_master', name: 'Contre le Temps', description: "Terminer les deux niveaux Master de L'Horloge Inverse.", icon: 'hourglass', target: 2, unit: 'niveaux', value: (c) => ['l36', 'l37'].filter((id) => c.save.levels[id]?.completed).length },
  { id: 'regisseur', name: 'Le Régisseur Inversé', description: 'Vaincre Le Régisseur Inversé, cinquième Gardien.', icon: 'crown', target: 1, unit: 'gardien', value: (c) => (c.save.bosses?.['boss5']?.defeated ? 1 : 0) },
  { id: 'marathon_clean', name: 'Sans une Seule Chute', description: 'Terminer un Marathon sans jamais tomber.', icon: 'flame', target: 1, unit: 'marathon', value: (c) => c.save.stats.marathonClean ?? 0 },
  { id: 'marathon_three', name: 'Marathonien', description: 'Terminer 3 Marathons.', icon: 'infinity', target: 3, unit: 'marathons', value: (c) => c.save.stats.marathonRuns ?? 0 },
  { id: 'atelier_tester', name: "L'Atelier s'éveille", description: "Terminer un niveau créé dans l'Atelier.", icon: 'quill', target: 1, unit: 'niveau', value: (c) => c.save.stats.editorCompletions ?? 0 },
  // ── v2.3 achievements (6): the Duo, L'Épreuve, the Museum, the five Guardians
  { id: 'duo_ecran', name: 'Deux Lumières', description: 'Terminer un niveau en Duo local.', icon: 'gamepad', target: 1, unit: 'niveau', value: (c) => c.duoRuns },
  { id: 'duo_sauveur', name: "L'Une pour l'Autre", description: 'Réussir 5 sauvetages en plein vol en Duo.', icon: 'heart', target: 5, unit: 'sauvetages', value: (c) => c.duoRescues },
  { id: 'epreuve_palier', name: "L'Épreuve des Trois", description: "Atteindre le palier III de L'Épreuve.", icon: 'flame', target: 2, unit: 'palier', value: (c) => c.epreuveBestTier },
  { id: 'epreuve_score', name: "Maître de l'Arène", description: "Dépasser 6 000 points dans L'Épreuve.", icon: 'trophy', target: 6000, unit: 'points', value: (c) => c.epreuveBestScore },
  { id: 'musee_visiteur', name: 'Visiteur du Musée', description: 'Entrer dans le Musée de VELUM.', icon: 'palette', target: 1, unit: 'visite', value: (c) => c.museumVisits },
  { id: 'cinq_aiguilles', name: 'Les Cinq Aiguilles', description: 'Vaincre les cinq Gardiens.', icon: 'crown', target: 5, unit: 'Gardiens', value: (c) => c.bossesDefeated },
  // ── v2.4 achievements (5): Les Fondations, local gravity, Le Beffroi, Relais
  { id: 'world_fondations', name: 'Les Fondations', description: 'Terminer les 4 niveaux des Fondations.', icon: 'grid', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[9] ?? 0 },
  { id: 'gravite_dix', name: 'Sens Dessus Dessous', description: 'Déclencher 10 champs de gravité locale.', icon: 'feather', target: 10, unit: 'champs', value: (c) => c.localGravity },
  { id: 'beffroi', name: 'Le Beffroi', description: 'Vaincre Le Beffroi, sixième Gardien.', icon: 'crown', target: 1, unit: 'gardien', value: (c) => (c.save.bosses?.['boss6']?.defeated ? 1 : 0) },
  { id: 'relais_fin', name: 'Passer le Relais', description: 'Terminer un Relais, cinq niveaux d’affilée.', icon: 'flame', target: 1, unit: 'relais', value: (c) => c.relaisRuns },
  { id: 'relais_trois', name: 'Relais de Maître', description: 'Terminer 3 Relais.', icon: 'infinity', target: 3, unit: 'relais', value: (c) => c.relaisRuns },
  // ── v2.5 achievements (6): Les Serres de Verre, glass, La Jardinière, Écho, Défi, partage
  { id: 'world_serres', name: 'Les Serres de Verre', description: 'Terminer les 4 niveaux des Serres de Verre.', icon: 'grid', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[10] ?? 0 },
  { id: 'verre_dix', name: 'Briseur de Verre', description: 'Briser 10 parois de verre en rythme.', icon: 'star', target: 10, unit: 'parois', value: (c) => c.glassBroken },
  { id: 'jardiniere', name: 'La Jardinière', description: 'Vaincre La Jardinière, septième Gardienne.', icon: 'crown', target: 1, unit: 'gardienne', value: (c) => (c.save.bosses?.['boss7']?.defeated ? 1 : 0) },
  { id: 'echo_battu', name: 'Plus Fort que Soi', description: 'Battre son meilleur fantôme en mode Écho.', icon: 'hourglass', target: 1, unit: 'écho', value: (c) => c.echoWon },
  { id: 'defi_ami', name: 'Défi Relevé', description: 'Battre le créateur d’un Défi d’un ami.', icon: 'flame', target: 1, unit: 'défi', value: (c) => c.defisBeaten },
  { id: 'partage_vlm3', name: 'Partageur', description: 'Copier un code VLM3- de l’Atelier à partager.', icon: 'quill', target: 1, unit: 'partage', value: (c) => c.vlm3Shared },
  // ── v2.6 achievements (6): Les Aiguilles, needles, Le Carillonneur, Sprint
  { id: 'world_aiguilles', name: 'Les Aiguilles', description: 'Terminer les 4 niveaux des Aiguilles.', icon: 'grid', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[11] ?? 0 },
  { id: 'aiguille_dix', name: 'Maître du Cadran', description: 'Franchir 10 aiguilles tournantes.', icon: 'clock', target: 10, unit: 'aiguilles', value: (c) => c.needlesPassed },
  { id: 'carillonneur', name: 'Le Carillonneur', description: 'Vaincre Le Carillonneur, huitième Gardien.', icon: 'crown', target: 1, unit: 'gardien', value: (c) => (c.save.bosses?.['boss8']?.defeated ? 1 : 0) },
  { id: 'sprint_un', name: 'Premier Tour', description: 'Terminer un tour du Sprint des aiguilles.', icon: 'flame', target: 1, unit: 'tour', value: (c) => c.sprintBestRounds },
  { id: 'sprint_deux', name: 'Deux Tours', description: 'Réussir deux tours d’affilée au Sprint des aiguilles.', icon: 'flame', target: 2, unit: 'tours', value: (c) => c.sprintBestRounds },
  { id: 'sprint_trois', name: 'Mécanique de Précision', description: 'Lancer 3 Sprints des aiguilles.', icon: 'bolt', target: 3, unit: 'sprints', value: (c) => c.sprintRuns },
  // ── v2.7
  { id: 'world_echos', name: 'Les Échos', description: 'Terminer les 4 niveaux des Échos.', icon: 'grid', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[12] ?? 0 },
  { id: 'echo_dix', name: 'Chœur d’Échos', description: 'Franchir 10 passages d’échos.', icon: 'wave', target: 10, unit: 'échos', value: (c) => c.echoLocksPassed },
  { id: 'le_miroir', name: 'Le Miroir', description: 'Vaincre Le Miroir, neuvième Gardien.', icon: 'crown', target: 1, unit: 'gardien', value: (c) => (c.save.bosses?.['boss9']?.defeated ? 1 : 0) },
  { id: 'course_echo_un', name: 'Première Course', description: 'Terminer une Course aux échos.', icon: 'flame', target: 1, unit: 'course', value: (c) => c.echoCourseRuns },
  { id: 'course_echo_deux', name: 'Deux Courses', description: 'Terminer deux Courses aux échos.', icon: 'flame', target: 2, unit: 'courses', value: (c) => c.echoCourseRuns },
  { id: 'course_echo_trois', name: 'Trois Courses', description: 'Terminer trois Courses aux échos.', icon: 'bolt', target: 3, unit: 'courses', value: (c) => c.echoCourseRuns },
  { id: 'course_echo_battu', name: 'Plus Vite que l’Écho', description: 'Battre ton écho fantôme en Course aux échos.', icon: 'trophy', target: 1, unit: 'victoire', value: (c) => c.echoCourseBeaten },
  { id: 'course_echo_rapide', name: 'Course éclair', description: 'Terminer la Course aux échos en moins de 54 secondes.', icon: 'clock', target: 1, unit: 'course', value: (c) => (c.echoCourseBestTime !== null && c.echoCourseBestTime <= 54 ? 1 : 0) },
  // ── v2.8 Les Marées
  { id: 'world_marees', name: 'Les Marées', description: 'Terminer les 4 niveaux des Marées.', icon: 'wave', target: 4, unit: 'niveaux', value: (c) => c.worldCounts[13] ?? 0 },
  { id: 'marees_master', name: 'Grand Reflux', description: 'Terminer les deux niveaux Master des Marées.', icon: 'clock', target: 2, unit: 'niveaux', value: (c) => ['l56', 'l57'].filter((id) => c.save.levels[id]?.completed).length },
  { id: 'marees_plongee', name: 'Marée Haute', description: 'Passer 32 temps sous l’eau dans les zones de marée.', icon: 'wave', target: 32, unit: 'temps', value: (c) => c.tidalBeats },
  { id: 'marees_glisse', name: 'Reflux Glissé', description: 'Glisser 24 temps hors de l’eau dans les zones de marée.', icon: 'feather', target: 24, unit: 'temps', value: (c) => c.tidalGlides },
  { id: 'la_vague', name: 'La Vague', description: 'Vaincre La Vague, dixième Gardien.', icon: 'crown', target: 1, unit: 'gardien', value: (c) => (c.save.bosses?.['boss10']?.defeated ? 1 : 0) },
  { id: 'marathon_cinq', name: 'Cinq d’Affilée', description: 'Terminer un Marathon de cinq niveaux.', icon: 'flame', target: 1, unit: 'marathon', value: (c) => c.save.stats.marathonRuns ?? 0 },
  { id: 'marathon_deux', name: 'Deux Marathons', description: 'Terminer deux Marathons.', icon: 'flame', target: 2, unit: 'marathons', value: (c) => c.save.stats.marathonRuns ?? 0 },
  { id: 'marathon_souverain', name: 'Souverain des Marées', description: 'Terminer cinq Marathons.', icon: 'trophy', target: 5, unit: 'marathons', value: (c) => c.save.stats.marathonRuns ?? 0 },
];

export function achievementProgress(def: AchievementDef, ctx: ProgressContext): { value: number; target: number; done: boolean } {
  const value = Math.min(def.target, Math.max(0, def.value(ctx)));
  return { value, target: def.target, done: value >= def.target };
}

// ────────────────────────────────────────────────────────────── Cosmetics

export interface CosmeticDef {
  id: string;
  category: CosmeticCategory;
  name: string;
  description: string;
  requirement: string;
  preview: string[];
  unlocked: (ctx: ProgressContext) => boolean;
}

export const COSMETICS: CosmeticDef[] = [
  // Skins
  { id: 'lumen', category: 'skin', name: 'Lumen', description: 'Le veilleur des seuils, tel qu’il s’éveille.', requirement: 'Toujours disponible', preview: ['#fff0d2', '#ffaf68', '#ff7e8f'], unlocked: () => true },
  { id: 'aurore', category: 'skin', name: 'Aurore', description: 'Une peau de pêche et d’or pour les premiers pas.', requirement: "Terminer L'Atelier des Aubes", preview: ['#ffe4c4', '#ff9c6b', '#ffd27a'], unlocked: (c) => c.worldCompleted[0] },
  { id: 'sylve', category: 'skin', name: 'Sylve', description: 'La sève des lotus et la lumière des lucioles.', requirement: 'Terminer Le Jardin des Marées', preview: ['#e9fff4', '#39d6b0', '#b8ffde'], unlocked: (c) => c.worldCompleted[1] },
  { id: 'encre', category: 'skin', name: 'Encre', description: 'Un corps d’encre vive, bordé d’or.', requirement: 'Terminer La Bibliothèque des Échos', preview: ['#2b1b56', '#b99cff', '#ffc978'], unlocked: (c) => c.worldCompleted[2] },
  { id: 'prisme', category: 'skin', name: 'Prisme', description: 'Le verre de l’Horloge, taillé en mille feux.', requirement: "Terminer L'Horloge de Verre", preview: ['#dff5ff', '#52c8ff', '#ff8fd0'], unlocked: (c) => c.worldCompleted[3] },
  { id: 'zenith', category: 'skin', name: 'Zénith', description: 'Une écorce d’obsidienne et un cœur de soleil noir.', requirement: 'Terminer Le Cœur du Zénith', preview: ['#1d1524', '#ffb03a', '#ff6a4d'], unlocked: (c) => c.worldCompleted[4] },
  { id: 'chroniqueur', category: 'skin', name: 'Chroniqueur', description: 'La livrée de celles et ceux qui ont plié tous les défis.', requirement: 'Réussir 3 défis du Veilleur', preview: ['#2f2a5c', '#ffcf7a', '#f7f1ff'], unlocked: (c) => c.challengesCompleted >= 3 },
  { id: 'veilleur', category: 'skin', name: 'Veilleur', description: 'Une constellation vivante pour ceux qui ne s’arrêtent jamais.', requirement: 'Parcourir 2 000 m en Endless', preview: ['#15113a', '#a6ecff', '#ff9ad5'], unlocked: (c) => c.bestEndless >= 2000 },

  // Trails
  { id: 'comete', category: 'trail', name: 'Comète', description: 'Le ruban naturel de Lumen.', requirement: 'Toujours disponible', preview: ['#ffd9a0', '#ff8a6b'], unlocked: () => true },
  { id: 'soie', category: 'trail', name: 'Soie', description: 'Un fil de soie dorée qui flotte derrière chaque saut.', requirement: 'Obtenir 10 étoiles', preview: ['#fff2c4', '#e6b25c'], unlocked: (c) => c.stars >= 10 },
  { id: 'or', category: 'trail', name: 'Pluie d’Or', description: 'Des paillettes d’or fondu à chaque battement.', requirement: 'Obtenir 40 étoiles', preview: ['#ffe27a', '#ffae36'], unlocked: (c) => c.stars >= 40 },
  { id: 'givre', category: 'trail', name: 'Givre', description: 'Un sillage de cristaux froids qui éclate en poussière de verre.', requirement: "Terminer L'Horloge de Verre", preview: ['#e6f9ff', '#6fdcff'], unlocked: (c) => c.worldCompleted[3] },
  { id: 'constellation', category: 'trail', name: 'Constellation', description: 'Le rêve entier tissé en une traînée d’étoiles.', requirement: 'Terminer les 29 niveaux', preview: ['#ffffff', '#b99cff', '#7ee8ff'], unlocked: (c) => c.allCompleted },

  // Particles
  { id: 'poussiere', category: 'particles', name: 'Poussière d’Aube', description: 'Les minuscules étincelles du sillage.', requirement: 'Toujours disponible', preview: ['#ffe8bd', '#ffb37a'], unlocked: () => true },
  { id: 'lucioles', category: 'particles', name: 'Lucioles', description: 'Des lanternes vivantes qui accompagnent chacun de tes pas.', requirement: "Cueillir 15 fragments d'aurore", preview: ['#d8ffa8', '#ffe37e'], unlocked: (c) => c.fragments >= 15 },
  { id: 'cristaux', category: 'particles', name: 'Cristaux', description: 'Des éclats de verre qui chantent en tombant.', requirement: "Cueillir 30 fragments d'aurore", preview: ['#d6f5ff', '#9bd7ff', '#ff9dd6'], unlocked: (c) => c.fragments >= 30 },
  { id: 'braises', category: 'particles', name: 'Braises', description: 'Des étincelles de soleil noir qui dansent autour de Lumen.', requirement: 'Terminer les 4 niveaux Expert', preview: ['#ffb347', '#ff5a3c'], unlocked: (c) => c.difficultyCompleted.Expert >= 4 },

  // Palettes
  { id: 'aube', category: 'palette', name: 'Aube', description: 'La palette d’origine : pêche, or et rose tendre.', requirement: 'Toujours disponible', preview: ['#ffbe78', '#ff7e8f', '#fff0d2'], unlocked: () => true },
  { id: 'maree', category: 'palette', name: 'Marée', description: 'Le turquoise profond et l’écume des jardins noyés.', requirement: 'Terminer Le Jardin des Marées', preview: ['#7df0c8', '#1d7a78', '#ffd67a'], unlocked: (c) => c.worldCompleted[1] },
  { id: 'glyphe', category: 'palette', name: 'Glyphe', description: 'L’encre violette et les caractères d’or de la Bibliothèque.', requirement: 'Terminer La Bibliothèque des Échos', preview: ['#b99cff', '#ffc978', '#2b1b56'], unlocked: (c) => c.worldCompleted[2] },
  { id: 'verre', category: 'palette', name: 'Verre', description: 'Le cyan glacé et le rose des aiguilles de l’Horloge.', requirement: "Terminer L'Horloge de Verre", preview: ['#7ee8ff', '#ff90c8', '#dcefff'], unlocked: (c) => c.worldCompleted[3] },
  { id: 'eclipse', category: 'palette', name: 'Éclipse', description: 'L’or fondu et la cendre rouge du Zénith.', requirement: 'Terminer Le Cœur du Zénith', preview: ['#ffc65c', '#ff6a4d', '#1b1124'], unlocked: (c) => c.worldCompleted[4] },

  // Victory animations
  { id: 'eclosion', category: 'victory', name: 'Éclosion', description: 'Des pétales de lumière s’ouvrent autour du seuil franchi.', requirement: 'Toujours disponible', preview: ['#fff0d2', '#ffbe78'], unlocked: () => true },
  { id: 'victoire_constellation', category: 'victory', name: 'Constellation', description: 'Les étoiles du rêve se relient en une figure éphémère.', requirement: 'Terminer La Bibliothèque des Échos', preview: ['#b99cff', '#ffe6b8'], unlocked: (c) => c.worldCompleted[2] },
  { id: 'maree_victoire', category: 'victory', name: 'Marée', description: 'Des vagues de lumière montent et redescendent en cadence.', requirement: 'Établir 3 records en Contre-la-montre', preview: ['#7df0c8', '#ffe7a0'], unlocked: (c) => c.timeAttackRecords >= 3 },
  { id: 'apotheose', category: 'victory', name: 'Apothéose', description: 'Un soleil noir explose en plumes d’or : la récompense des Maîtres.', requirement: 'Réussir les 8 défis du Veilleur', preview: ['#ffc65c', '#ff6a4d', '#fff6dc'], unlocked: (c) => c.challengesCompleted >= 8 },

  // ── v1.1 cosmetics (10), all earned by playing
  { id: 'regisseur', category: 'skin', name: 'Régisseur', description: 'Un manteau de scène, un masque d’ivoire et le carnet des heures.', requirement: 'Terminer Le Théâtre des Heures', preview: ['#2b1830', '#ff8fa3', '#ffe6b8'], unlocked: (c) => c.worldCompleted[5] },
  { id: 'gardien', category: 'skin', name: 'Gardien', description: 'L’éclat des trois paliers brisés, cousu dans la lumière.', requirement: 'Vaincre les trois Gardiens des Heures', preview: ['#1a1430', '#ffd36a', '#7ad7ff'], unlocked: (c) => c.bossesDefeated >= 3 },
  { id: 'echo', category: 'skin', name: 'Écho', description: 'Un corps translucide qui répète chacun de tes gestes.', requirement: 'Terminer les 27 niveaux en Mode Miroir', preview: ['#eaf6ff', '#9ad7ff', '#ffffff'], unlocked: (c) => c.mirrorCompleted >= 27 },
  { id: 'plume', category: 'trail', name: 'Plume', description: 'Un sillage de plumes de papier soufflées par la grue.', requirement: 'Lire les 10 fragments du Récit', preview: ['#fff4dc', '#ffb0b8'], unlocked: (c) => c.storyRead >= 10 },
  { id: 'ruban', category: 'trail', name: 'Ruban des Cinq Mondes', description: 'Cinq couleurs de scène pour qui a bouclé les cinq mondes.', requirement: 'Boucler les 5 mondes en Contre-la-montre', preview: ['#ffd36a', '#ff8fa3', '#7ad7ff'], unlocked: (c) => c.chronoWorldsClosed >= CHRONO_SEAL_WORLDS },
  { id: 'confettis', category: 'particles', name: 'Confettis', description: 'Des éclats de scène dorés qui pleuvent à chaque pas.', requirement: 'Vaincre un Gardien des Heures', preview: ['#ffd36a', '#ff7a8c', '#7ad7ff'], unlocked: (c) => c.bossesDefeated >= 1 },
  { id: 'sablier', category: 'particles', name: 'Sable d’Or', description: 'Le sable doré d’une horloge qui a enfin trouvé son heure.', requirement: 'Boucler un monde en Contre-la-montre', preview: ['#ffe6a8', '#ffb45a'], unlocked: (c) => c.chronoWorldsClosed >= 1 },
  { id: 'theatre', category: 'palette', name: 'Théâtre', description: 'L’or des rampes, le rouge des rideaux et le velours de la scène.', requirement: 'Terminer les deux niveaux Master du Théâtre', preview: ['#ffc76a', '#ff5e86', '#33123a'], unlocked: (c) => c.theatreMaster >= 2 },
  { id: 'miroir', category: 'palette', name: 'Miroir', description: 'L’argent bleu des reflets et le lilas des choses inversées.', requirement: 'Terminer 5 niveaux en Mode Miroir', preview: ['#e8f4ff', '#9ad7ff', '#b99cff'], unlocked: (c) => c.mirrorCompleted >= 5 },
  { id: 'rideau', category: 'victory', name: 'Lever de Rideau', description: 'Les rideaux s’ouvrent sur une pluie de confettis d’or : la fin du Théâtre.', requirement: 'Vaincre les trois Gardiens des Heures', preview: ['#ffc76a', '#ff5e86', '#33123a'], unlocked: (c) => c.bossesDefeated >= 3 },

  // ── v2.1 cosmetics (6): the mer, the whale, the ghosts
  { id: 'ondine', category: 'skin', name: 'Aile Aquatique', description: 'Des ailes de nacre et d’écume, taillées pour fendre la marée.', requirement: 'Terminer les 4 niveaux de La Mer Sans Fond', preview: ['#f0ffff', '#4fe0ff', '#ffe08a'], unlocked: (c) => (c.worldCounts[7] ?? 0) >= 4 },
  { id: 'spectre', category: 'skin', name: 'Spectre', description: 'Un corps de brume bleue, comme un fantôme qui aurait gagné la course.', requirement: 'Battre 3 fantômes en course', preview: ['#e8f6ff', '#8fb8ff', '#ffffff'], unlocked: (c) => c.ghostsBeaten >= 3 },
  { id: 'eau', category: 'trail', name: 'Traînée d’Eau', description: 'Un ruban d’eau vive et de gouttelettes qui suit chacun de tes sauts.', requirement: 'Vaincre La Baleine des Marées', preview: ['#bff4ff', '#2aa8e0'], unlocked: (c) => c.baleineDefeated >= 1 },
  { id: 'ecume', category: 'particles', name: 'Écume', description: 'Des embruns salés qui pétillent autour de Lumen.', requirement: 'Terminer les deux niveaux Master de La Mer Sans Fond', preview: ['#ffffff', '#9fe8ff'], unlocked: (c) => ['l32', 'l33'].every((id) => c.save.levels[id]?.completed) },
  { id: 'abysses', category: 'palette', name: 'Abysses', description: 'Le bleu sans fond, l’écume pâle et l’or des profondeurs.', requirement: 'Terminer La Mer Sans Fond', preview: ['#4fe0ff', '#ffe08a', '#04121f'], unlocked: (c) => (c.worldCounts[7] ?? 0) >= 4 },
  // ── v2.2 cosmetics (2): the gear wing and the time trail
  { id: 'engrenage', category: 'skin', name: "Aile d'Engrenage", description: "Des ailes de cuivre et de rouages, taillées pour l'Horloge Inverse.", requirement: "Terminer L'Horloge Inverse", preview: ['#fff1d6', '#d98b4a', '#b46ad6'], unlocked: (c) => Boolean(c.worldCompleted[8]) },
  { id: 'temps', category: 'trail', name: 'Traînée de Temps', description: "Un ruban d'heures qui remonte derrière chaque saut.", requirement: 'Vaincre Le Régisseur Inversé', preview: ['#d6b8ff', '#ffb46a'], unlocked: (c) => Boolean(c.save.bosses?.['boss5']?.defeated) },
  { id: 'vague', category: 'victory', name: 'Grande Vague', description: 'Une lame de lumière monte, se brise et retombe en écume d’étoiles.', requirement: 'Vaincre La Baleine des Marées', preview: ['#8ff0e0', '#ffe08a', '#176a8c'], unlocked: (c) => c.baleineDefeated >= 1 },
  // ── v2.3 cosmetics (2): the Duo wing and the Museum trail
  { id: 'duo', category: 'skin', name: 'Aile de Duo', description: 'Deux ailes jumelles, l’une d’or et l’autre de roseau, pour courir à deux sur le même écran.', requirement: 'Terminer un niveau en Duo local', preview: ['#fff3dc', '#ffcf7a', '#7ad7ff'], unlocked: (c) => c.duoRuns >= 1 },
  { id: 'musee', category: 'trail', name: 'Traînée de Musée', description: 'Un fil de lumière pâle, comme la trace d’un pinceau sur le mur d’une galerie.', requirement: 'Entrer dans le Musée de VELUM', preview: ['#f4f0ff', '#c9b8ff', '#ffe6b8'], unlocked: (c) => c.museumVisits >= 1 },
  // ── v2.4 cosmetics (8): World X, Le Beffroi, local gravity, Relay
  { id: 'fondation', category: 'skin', name: 'Fondation', description: 'Une peau de travertin et d’or vieux, taillée dans les assises du monde X.', requirement: 'Terminer Les Fondations', preview: ['#fff1d8', '#d9a45a', '#7fe0d0'], unlocked: (c) => Boolean(c.worldCompleted[9]) },
  { id: 'beffroi', category: 'skin', name: 'Aile du Beffroi', description: 'Des ailes de bronze et de vitrail, offertes par la chute du sixième Gardien.', requirement: 'Vaincre Le Beffroi', preview: ['#ffe6b0', '#ffc15a', '#7fe0d0'], unlocked: (c) => Boolean(c.save.bosses?.['boss6']?.defeated) },
  { id: 'gravite', category: 'trail', name: 'Traînée de Gravité', description: 'Un ruban d’or qui plonge vers le plafond puis remonte vers le sol.', requirement: 'Déclencher 10 champs de gravité locale', preview: ['#ffe0a0', '#ffc15a', '#7fe0d0'], unlocked: (c) => c.localGravity >= 10 },
  { id: 'relais', category: 'trail', name: 'Traînée de Relais', description: 'Cinq éclats de lumière qui se passent le flambeau derrière Lumen.', requirement: 'Terminer un Relais', preview: ['#fff3dc', '#ffb04a', '#ff5a48'], unlocked: (c) => c.relaisRuns >= 1 },
  { id: 'pierre', category: 'particles', name: 'Éclats de Pierre', description: 'Des éclats de travertin et de turquoise qui s’élèvent à chaque saut.', requirement: 'Terminer Les Fondations', preview: ['#e8d2b0', '#7fe0d0'], unlocked: (c) => Boolean(c.worldCompleted[9]) },
  { id: 'cloches', category: 'particles', name: 'Cloches de Bronze', description: 'De minuscules cloches tintent autour de Lumen à chaque temps fort.', requirement: 'Vaincre Le Beffroi', preview: ['#ffc15a', '#7fe0d0'], unlocked: (c) => Boolean(c.save.bosses?.['boss6']?.defeated) },
  { id: 'fondations', category: 'palette', name: 'Fondations', description: 'L’ocre des piliers, le turquoise de la voûte et le bronze du cœur.', requirement: 'Terminer Les Fondations', preview: ['#ffc15a', '#7fe0d0', '#2a1c18'], unlocked: (c) => Boolean(c.worldCompleted[9]) },
  { id: 'beffroi_victoire', category: 'victory', name: 'Grand Tocsin', description: 'Une onde de bronze et d’or parcourt l’écran : la sixième cloche a sonné.', requirement: 'Vaincre Le Beffroi', preview: ['#ffc15a', '#7fe0d0', '#fff1d8'], unlocked: (c) => Boolean(c.save.bosses?.['boss6']?.defeated) },
  // ── v2.5 cosmetics (8): World XI, La Jardinière, Écho, Défi d'un ami, partage
  { id: 'serre', category: 'skin', name: 'Peau de Serre', description: 'Un émail vert-de-verre et rosée, comme une feuille prise dans le cristal.', requirement: 'Terminer Les Serres de Verre', preview: ['#eafff5', '#8df5c4', '#4fd6e8'], unlocked: (c) => Boolean(c.worldCompleted[10]) },
  { id: 'jardiniere', category: 'skin', name: 'Aile de la Jardinière', description: 'Des pétales de verre rose et de vrilles d’argent, offertes par la septième Gardienne.', requirement: 'Vaincre La Jardinière', preview: ['#fff0f6', '#ff8fb8', '#8df5c4'], unlocked: (c) => Boolean(c.save.bosses?.['boss7']?.defeated) },
  { id: 'vrille', category: 'trail', name: 'Traînée de Vrille', description: 'Une vrille de lumière verte qui s’enroule derrière Lumen à chaque saut.', requirement: 'Battre le créateur d’un Défi d’un ami', preview: ['#eafff5', '#8df5c4', '#ff8fb8'], unlocked: (c) => c.defisBeaten >= 1 },
  { id: 'petales', category: 'trail', name: 'Traînée de Pétales', description: 'Des pétales de verre rose se détachent derrière Lumen, comme un écho qui s’effeuille.', requirement: 'Battre son fantôme en mode Écho', preview: ['#fff0f6', '#ffb4d2', '#ff7aa8'], unlocked: (c) => c.echoWon >= 1 },
  { id: 'graines', category: 'particles', name: 'Graines de Lumière', description: 'De petites graines d’or et de mousse s’élèvent à chaque temps fort.', requirement: 'Copier un code VLM3- dans l’Atelier', preview: ['#fff3d0', '#8df5c4'], unlocked: (c) => c.vlm3Shared >= 1 },
  { id: 'roses', category: 'particles', name: 'Roses de Verre', description: 'Des éclats de roses de verre tournoient autour de Lumen.', requirement: 'Relever un Défi d’un ami', preview: ['#ffd9e8', '#ff8fb8'], unlocked: (c) => c.defisPlayed >= 1 },
  { id: 'serres', category: 'palette', name: 'Serres', description: 'Le vert des serres, le rose des rosiers et le violet des vitraux.', requirement: 'Terminer Les Serres de Verre', preview: ['#8df5c4', '#ffb4d2', '#c9a0ff'], unlocked: (c) => Boolean(c.worldCompleted[10]) },
  { id: 'floraison', category: 'victory', name: 'Floraison de Verre', description: 'Une pluie de pétales de verre et de lumière verte célèbre la septième Gardienne.', requirement: 'Vaincre La Jardinière', preview: ['#8df5c4', '#ff8fb8', '#fff1d8'], unlocked: (c) => Boolean(c.save.bosses?.['boss7']?.defeated) },
  // ── v2.6 cosmetics (8): World XII, Le Carillonneur, needles, Sprint
  { id: 'aiguille', category: 'skin', name: 'Peau d’Aiguille', description: 'Un émail d’or pâle et de cuivre poli, comme une aiguille qui vient de s’arrêter sur l’heure.', requirement: 'Terminer Les Aiguilles', preview: ['#fff6e4', '#e8c86a', '#6ad8ff'], unlocked: (c) => Boolean(c.worldCompleted[11]) },
  { id: 'carillonneur', category: 'skin', name: 'Aile du Carillonneur', description: 'Des ailes de bronze et de givre, offertes par la chute du huitième Gardien.', requirement: 'Vaincre Le Carillonneur', preview: ['#fff1cc', '#e8c86a', '#6ad8ff'], unlocked: (c) => Boolean(c.save.bosses?.['boss8']?.defeated) },
  { id: 'cadran', category: 'trail', name: 'Traînée de Cadran', description: 'Un ruban de givre et d’or qui marque chaque seconde comme une aiguille sur le cadran.', requirement: 'Franchir 10 aiguilles tournantes', preview: ['#fff2cc', '#9fe8ff', '#e8c86a'], unlocked: (c) => c.needlesPassed >= 10 },
  { id: 'sprint', category: 'trail', name: 'Traînée de Sprint', description: 'Trois éclats de lumière dorée filent derrière Lumen, comme un chrono qui se resserre.', requirement: 'Terminer un tour du Sprint des aiguilles', preview: ['#ffd27a', '#6ad8ff', '#ff7a8c'], unlocked: (c) => c.sprintRuns >= 1 },
  { id: 'ressorts', category: 'particles', name: 'Ressorts d’Acier', description: 'De minuscules ressorts étincelants sautent autour de Lumen à chaque temps fort.', requirement: 'Terminer Les Aiguilles', preview: ['#e8c86a', '#6ad8ff'], unlocked: (c) => Boolean(c.worldCompleted[11]) },
  { id: 'clochettes', category: 'particles', name: 'Clochettes d’Argent', description: 'De petites clochettes de bronze et d’argent tintent autour de Lumen à chaque saut.', requirement: 'Vaincre Le Carillonneur', preview: ['#fff1cc', '#6ad8ff'], unlocked: (c) => Boolean(c.save.bosses?.['boss8']?.defeated) },
  { id: 'aiguilles', category: 'palette', name: 'Aiguilles', description: 'L’or du cadran, le givre des heures et le bleu profond du tourbillon.', requirement: 'Terminer Les Aiguilles', preview: ['#e8c86a', '#6ad8ff', '#0b0d1a'], unlocked: (c) => Boolean(c.worldCompleted[11]) },
  { id: 'grand_carillon', category: 'victory', name: 'Grand Carillon', description: 'Douze coups de bronze et de givre traversent l’écran : la huitième lumière est libre.', requirement: 'Vaincre Le Carillonneur', preview: ['#e8c86a', '#6ad8ff', '#fff6e4'], unlocked: (c) => Boolean(c.save.bosses?.['boss8']?.defeated) },
  // ── v2.7 Les Échos
  { id: 'peau_echo', category: 'skin', name: 'Peau d’Écho', description: 'Un voile de verre bleu pâle et de lumière blanche, comme une copie de Lumen qui vient de se détacher.', requirement: 'Terminer Les Échos', preview: ['#eaf6ff', '#9ad7ff', '#ffffff'], unlocked: (c) => Boolean(c.worldCompleted[12]) },
  { id: 'aile_miroir', category: 'skin', name: 'Aile du Miroir', description: 'Des ailes d’argent et de violet offertes par la chute du neuvième Gardien.', requirement: 'Vaincre Le Miroir', preview: ['#e8f4ff', '#b99cff', '#9ad7ff'], unlocked: (c) => Boolean(c.save.bosses?.['boss9']?.defeated) },
  { id: 'clone', category: 'trail', name: 'Traînée de Clone', description: 'Une traînée bleu pâle qui se détache derrière Lumen comme une copie retardée.', requirement: 'Franchir 10 passages d’échos', preview: ['#eaf6ff', '#9ad7ff', '#b99cff'], unlocked: (c) => c.echoLocksPassed >= 10 },
  { id: 'course_echo', category: 'trail', name: 'Traînée de Course', description: 'Deux rubans d’onde filent derrière Lumen pour marquer chaque seconde de la Course aux échos.', requirement: 'Terminer une Course aux échos', preview: ['#9ad7ff', '#ffd27a', '#e8f4ff'], unlocked: (c) => c.echoCourseRuns >= 1 },
  { id: 'ondes', category: 'particles', name: 'Ondes de Verre', description: 'De petites ondes de verre bleu se propagent autour de Lumen à chaque saut.', requirement: 'Terminer Les Échos', preview: ['#9ad7ff', '#b99cff'], unlocked: (c) => Boolean(c.worldCompleted[12]) },
  { id: 'reflets', category: 'particles', name: 'Reflets Retardés', description: 'Des éclats de miroir rejouent chaque saut une fraction de seconde après Lumen.', requirement: 'Vaincre Le Miroir', preview: ['#e8f4ff', '#9ad7ff'], unlocked: (c) => Boolean(c.save.bosses?.['boss9']?.defeated) },
  { id: 'echos', category: 'palette', name: 'Échos', description: 'Le verre bleu des copies, le violet des reflets et le noir profond du sanctuaire.', requirement: 'Terminer Les Échos', preview: ['#9ad7ff', '#b99cff', '#070b1c'], unlocked: (c) => Boolean(c.worldCompleted[12]) },
  { id: 'grand_miroir', category: 'victory', name: 'Grand Miroir', description: 'Un miroir de lumière bleue et violette se brise en mille reflets : la neuvième lumière est libre.', requirement: 'Vaincre Le Miroir', preview: ['#9ad7ff', '#b99cff', '#e8f4ff'], unlocked: (c) => Boolean(c.save.bosses?.['boss9']?.defeated) },
  // ── v2.8 Les Marées
  { id: 'peau_maree', category: 'skin', name: 'Peau des Marées', description: 'Un émail d’écume et de turquoise profond, poli par le reflux.', requirement: 'Terminer Les Marées', preview: ['#f0ffff', '#4fe0ff', '#186a8c'], unlocked: (c) => Boolean(c.worldCompleted[13]) },
  { id: 'aile_vague', category: 'skin', name: 'Aile de la Vague', description: 'Des ailes d’écume et de lame bleue offertes par la chute de La Vague.', requirement: 'Vaincre La Vague', preview: ['#f0ffff', '#7fffd4', '#3aa8e0'], unlocked: (c) => Boolean(c.save.bosses?.['boss10']?.defeated) },
  { id: 'glisse', category: 'trail', name: 'Traînée de Glisse', description: 'Un ruban d’eau lisse qui glisse derrière Lumen comme sur la pierre mouillée.', requirement: 'Glisser 24 temps hors de l’eau', preview: ['#d8f8ff', '#5fd0e8'], unlocked: (c) => c.tidalGlides >= 24 },
  { id: 'marathon', category: 'trail', name: 'Traînée de Marathon', description: 'Cinq éclats de lumière qui s’allument l’un après l’autre derrière Lumen.', requirement: 'Terminer un Marathon', preview: ['#fff1c8', '#4fe0ff', '#ff8f7a'], unlocked: (c) => (c.save.stats.marathonRuns ?? 0) >= 1 },
  { id: 'embruns', category: 'particles', name: 'Embruns', description: 'De fines gouttes d’embrun jaillissent autour de Lumen à chaque temps fort.', requirement: 'Terminer Les Marées', preview: ['#ffffff', '#8fe8f0'], unlocked: (c) => Boolean(c.worldCompleted[13]) },
  { id: 'bulles', category: 'particles', name: 'Bulles Marines', description: 'De petites bulles montent autour de Lumen comme sous la vague.', requirement: 'Vaincre La Vague', preview: ['#e0ffff', '#4fe0ff'], unlocked: (c) => Boolean(c.save.bosses?.['boss10']?.defeated) },
  { id: 'marees', category: 'palette', name: 'Marées', description: 'Le turquoise de la lame, l’écume blanche et le bleu profond du large.', requirement: 'Terminer Les Marées', preview: ['#4fe0ff', '#f0ffff', '#0a2a44'], unlocked: (c) => Boolean(c.worldCompleted[13]) },
  { id: 'deferlante', category: 'victory', name: 'Déferlante', description: 'Une vague immense monte, se brise et couvre l’écran d’écume lumineuse : la dixième lumière est libre.', requirement: 'Vaincre La Vague', preview: ['#4fe0ff', '#7fffd4', '#f0ffff'], unlocked: (c) => Boolean(c.save.bosses?.['boss10']?.defeated) },
];

export const COSMETIC_MAP: Record<string, CosmeticDef> = Object.fromEntries(COSMETICS.map((c) => [c.id, c]));
export const ACHIEVEMENT_MAP: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

export function cosmeticsByCategory(category: CosmeticCategory): CosmeticDef[] {
  return COSMETICS.filter((c) => c.category === category);
}

export interface SyncResult {
  newAchievements: string[];
  newCosmetics: string[];
}

/**
 * Reconcile unlock tables with the current save. Returns the ids that became
 * unlocked during this call. Also validates the selected cosmetics.
 */
export function syncUnlocks(save: SaveData, now = Date.now()): SyncResult {
  const ctx = makeContext(save);
  const newAchievements: string[] = [];
  const newCosmetics: string[] = [];
  if (!save.achievements) save.achievements = {};
  for (const def of ACHIEVEMENTS) {
    if (achievementProgress(def, ctx).done && save.achievements[def.id] === undefined) {
      save.achievements[def.id] = now;
      newAchievements.push(def.id);
    }
  }
  if (!Array.isArray(save.cosmeticsUnlocked)) save.cosmeticsUnlocked = [];
  // Unlock tables are always reconciled from the actual records: an imported
  // save cannot keep a cosmetic that its progress has not earned.
  const earned = new Set<string>();
  for (const def of COSMETICS) {
    if (def.unlocked(ctx)) {
      earned.add(def.id);
      if (!save.cosmeticsUnlocked.includes(def.id)) {
        save.cosmeticsUnlocked.push(def.id);
        newCosmetics.push(def.id);
      }
    }
  }
  save.cosmeticsUnlocked = save.cosmeticsUnlocked.filter((id) => earned.has(id));
  // Defaults are always selectable; invalid or locked selections fall back.
  for (const cat of Object.keys(CATEGORY_LABEL) as CosmeticCategory[]) {
    const current = COSMETIC_MAP[save.selected[cat]];
    if (!current || current.category !== cat || !current.unlocked(ctx)) {
      save.selected[cat] = COSMETICS.find((c) => c.category === cat && c.unlocked(ctx))!.id;
    }
  }
  return { newAchievements, newCosmetics };
}

export function isCosmeticUnlocked(save: SaveData, id: string): boolean {
  const def = COSMETIC_MAP[id];
  if (!def) return false;
  return def.unlocked(makeContext(save));
}

export { DIFFICULTIES };
