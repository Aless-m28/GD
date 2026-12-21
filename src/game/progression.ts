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
  // ── v2.9
  crystalCrossed: number;
  crystalBeats: number;
  libreTries: number;
  libreCompletions: number;
  vlm9Shared: number;
  vlm9Imported: number;
}

export const WORLD_SIZE = [4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4, 4, 4, 4, 4];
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
    crystalCrossed: save.stats.crystalCrossed ?? 0,
    crystalBeats: save.stats.crystalBeats ?? 0,
    libreTries: save.stats.libreTries ?? 0,
    libreCompletions: save.stats.libreCompletions ?? 0,
    vlm9Shared: save.stats.vlm9Shared ?? 0,
    vlm9Imported: save.stats.vlm9Imported ?? 0,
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
  { id: 'first_steps', name: 'Premier Souffle', description: '', icon: 'spark', target: 1, unit: '', value: (c) => c.completed },
  { id: 'world_dawn', name: 'Les Aubes', description: '', icon: 'sun', target: 4, unit: '', value: (c) => c.worldCounts[0] },
  { id: 'world_tide', name: 'Jardin Secret', description: '', icon: 'flower', target: 4, unit: '', value: (c) => c.worldCounts[1] },
  { id: 'world_echo', name: "Lecteur d'Échos", description: '', icon: 'book', target: 4, unit: '', value: (c) => c.worldCounts[2] },
  { id: 'world_glass', name: "Briseur d'Horloge", description: '', icon: 'clock', target: 4, unit: '', value: (c) => c.worldCounts[3] },
  { id: 'world_zenith', name: 'Cœur du Zénith', description: '', icon: 'crown', target: 5, unit: '', value: (c) => c.worldCounts[4] },
  { id: 'world_theatre', name: 'Maître de Scène', description: '', icon: 'mask', target: 6, unit: '', value: (c) => c.worldCounts[5] },
  { id: 'ten_levels', name: 'Initié', description: '', icon: 'feather', target: 10, unit: '', value: (c) => c.completed },
  { id: 'all_levels', name: 'Architecte des Rêves', description: '', icon: 'infinity', target: 61, unit: '', value: (c) => c.completed },
  { id: 'clean_one', name: 'Sans Faute', description: '', icon: 'star', target: 1, unit: '', value: (c) => c.perfects },
  { id: 'clean_five', name: 'Main de Lumière', description: '', icon: 'star', target: 5, unit: '', value: (c) => c.perfects },
  { id: 'clean_ten', name: 'Perfectionniste', description: '', icon: 'star', target: 10, unit: '', value: (c) => c.perfects },
  { id: 'shards_15', name: "Chasseur d'Aurore", description: '', icon: 'shard', target: 15, unit: '', value: (c) => c.fragments },
  { id: 'shards_30', name: 'Reliquaire', description: '', icon: 'shard', target: 30, unit: '', value: (c) => c.fragments },
  { id: 'shards_all', name: 'Reliquaire Céleste', description: '', icon: 'shard', target: 183, unit: '', value: (c) => c.fragments },
  { id: 'stars_15', name: 'Étoile Montante', description: '', icon: 'star', target: 15, unit: '', value: (c) => c.stars },
  { id: 'stars_40', name: 'Ciel Étoilé', description: '', icon: 'star', target: 40, unit: '', value: (c) => c.stars },
  { id: 'stars_all', name: "Couronne d'Aurore", description: '', icon: 'crown', target: 183, unit: '', value: (c) => c.stars },
  { id: 'rhythm_15', name: 'Rythme Infini', description: '', icon: 'wave', target: 15, unit: '', value: (c) => c.save.stats.maxCombo },
  { id: 'metronome', name: 'Métronome', description: '', icon: 'clock', target: 1, unit: '', value: (c) => c.levelsWithAccuracy90 },
  { id: 'chrono_first', name: 'Premier Chrono', description: '', icon: 'hourglass', target: 1, unit: '', value: (c) => c.timeAttackRecords },
  { id: 'chrono_five', name: 'Sprinteur', description: '', icon: 'hourglass', target: 5, unit: '', value: (c) => c.timeAttackRecords },
  { id: 'gold_three', name: 'Éclair', description: '', icon: 'medal', target: 3, unit: '', value: (c) => c.timeAttackGold },
  { id: 'trial_three', name: 'Funambule', description: '', icon: 'flame', target: 3, unit: '', value: (c) => c.challengesCompleted },
  { id: 'trial_all', name: 'Maître des Contraintes', description: '', icon: 'flame', target: 8, unit: '', value: (c) => c.challengesCompleted },
  { id: 'endless_1000', name: 'Au-delà', description: '', icon: 'infinity', target: 1000, unit: '', value: (c) => c.bestEndless },
  { id: 'endless_2500', name: 'Sans Fin', description: '', icon: 'infinity', target: 2500, unit: '', value: (c) => c.bestEndless },
  { id: 'daily_one', name: 'Rituel', description: '', icon: 'moon', target: 1, unit: '', value: (c) => c.dailyCompleted },
  { id: 'daily_five', name: 'Assidu', description: '', icon: 'moon', target: 5, unit: '', value: (c) => c.dailyCompleted },
  { id: 'phoenix', name: 'Phénix', description: '', icon: 'feather', target: 50, unit: '', value: (c) => c.save.stats.deaths },
  { id: 'voyager', name: 'Grand Voyageur', description: '', icon: 'compass', target: 900, unit: '', value: (c) => Math.floor(c.save.stats.playSeconds) },
  // ── v1.1 achievements (8 campaign/modes + 3 mirror)
  { id: 'boss_first', name: 'Premier Gardien', description: '', icon: 'crown', target: 1, unit: '', value: (c) => c.bossesDefeated },
  { id: 'boss_all', name: 'Les Trois Gardiens', description: '', icon: 'crown', target: 3, unit: '', value: (c) => c.bossesDefeated },
  { id: 'rewrite_ten', name: 'Raturier', description: '', icon: 'quill', target: 10, unit: '', value: (c) => c.rewrites },
  { id: 'echo_ten', name: 'Chœur d’Échos', description: '', icon: 'wave', target: 10, unit: '', value: (c) => c.echos },
  { id: 'chrono_world', name: 'Monde Bouclé', description: '', icon: 'hourglass', target: 1, unit: '', value: (c) => c.chronoWorldsClosed },
  { id: 'chrono_seal', name: 'Sceau des Cinq Mondes', description: '', icon: 'medal', target: CHRONO_SEAL_WORLDS, unit: '', value: (c) => Math.min(c.chronoWorldsClosed, CHRONO_SEAL_WORLDS) },
  { id: 'story_all', name: 'Conteur', description: '', icon: 'book', target: 10, unit: '', value: (c) => c.storyRead },
  { id: 'mirror_first', name: 'Reflet', description: '', icon: 'mirror', target: 1, unit: '', value: (c) => c.mirrorCompleted },
  { id: 'mirror_perfect', name: 'Miroir Parfait', description: '', icon: 'mirror', target: 1, unit: '', value: (c) => c.mirrorPerfects },
  { id: 'mirror_all', name: 'Symétrie', description: '', icon: 'mirror', target: 27, unit: '', value: (c) => c.mirrorCompleted },
  // ── v2.1 achievements (5): world VIII, the whale, the rebound, the ghosts
  { id: 'world_mer', name: 'La Mer Sans Fond', description: '', icon: 'wave', target: 4, unit: '', value: (c) => c.worldCounts[7] ?? 0 },
  { id: 'mer_hard', name: 'Contre-Marée', description: '', icon: 'wave', target: 2, unit: '', value: (c) => c.merHardCompleted },
  { id: 'baleine', name: 'La Baleine des Marées', description: '', icon: 'crown', target: 1, unit: '', value: (c) => c.baleineDefeated },
  { id: 'rebond_ten', name: 'Effet Ressac', description: '', icon: 'feather', target: 10, unit: '', value: (c) => c.rebonds },
  { id: 'ghost_three', name: 'Chasseur de Fantômes', description: '', icon: 'hourglass', target: 3, unit: '', value: (c) => c.ghostsBeaten },
  // ── v2.2 achievements (6): world IX, the inverse clock, the marathon, the Atelier
  { id: 'world_inverse', name: "L'Heure Renversée", description: '', icon: 'clock', target: 4, unit: '', value: (c) => c.worldCounts[8] ?? 0 },
  { id: 'inverse_master', name: 'Contre le Temps', description: '', icon: 'hourglass', target: 2, unit: '', value: (c) => ['l36', 'l37'].filter((id) => c.save.levels[id]?.completed).length },
  { id: 'regisseur', name: 'Le Régisseur Inversé', description: '', icon: 'crown', target: 1, unit: '', value: (c) => (c.save.bosses?.['boss5']?.defeated ? 1 : 0) },
  { id: 'marathon_clean', name: 'Sans une Seule Chute', description: '', icon: 'flame', target: 1, unit: '', value: (c) => c.save.stats.marathonClean ?? 0 },
  { id: 'marathon_three', name: 'Marathonien', description: '', icon: 'infinity', target: 3, unit: '', value: (c) => c.save.stats.marathonRuns ?? 0 },
  { id: 'atelier_tester', name: "L'Atelier s'éveille", description: '', icon: 'quill', target: 1, unit: '', value: (c) => c.save.stats.editorCompletions ?? 0 },
  // ── v2.3 achievements (6): the Duo, L'Épreuve, the Museum, the five Guardians
  { id: 'duo_ecran', name: 'Deux Lumières', description: '', icon: 'gamepad', target: 1, unit: '', value: (c) => c.duoRuns },
  { id: 'duo_sauveur', name: "L'Une pour l'Autre", description: '', icon: 'heart', target: 5, unit: '', value: (c) => c.duoRescues },
  { id: 'epreuve_palier', name: "L'Épreuve des Trois", description: '', icon: 'flame', target: 2, unit: '', value: (c) => c.epreuveBestTier },
  { id: 'epreuve_score', name: "Maître de l'Arène", description: '', icon: 'trophy', target: 6000, unit: '', value: (c) => c.epreuveBestScore },
  { id: 'musee_visiteur', name: 'Visiteur du Musée', description: '', icon: 'palette', target: 1, unit: '', value: (c) => c.museumVisits },
  { id: 'cinq_aiguilles', name: 'Les Cinq Aiguilles', description: '', icon: 'crown', target: 5, unit: '', value: (c) => c.bossesDefeated },
  // ── v2.4 achievements (5): Les Fondations, local gravity, Le Beffroi, Relais
  { id: 'world_fondations', name: 'Les Fondations', description: '', icon: 'grid', target: 4, unit: '', value: (c) => c.worldCounts[9] ?? 0 },
  { id: 'gravite_dix', name: 'Sens Dessus Dessous', description: '', icon: 'feather', target: 10, unit: '', value: (c) => c.localGravity },
  { id: 'beffroi', name: 'Le Beffroi', description: '', icon: 'crown', target: 1, unit: '', value: (c) => (c.save.bosses?.['boss6']?.defeated ? 1 : 0) },
  { id: 'relais_fin', name: 'Passer le Relais', description: '', icon: 'flame', target: 1, unit: '', value: (c) => c.relaisRuns },
  { id: 'relais_trois', name: 'Relais de Maître', description: '', icon: 'infinity', target: 3, unit: '', value: (c) => c.relaisRuns },
  // ── v2.5 achievements (6): Les Serres de Verre, glass, La Jardinière, Écho, Défi, partage
  { id: 'world_serres', name: 'Les Serres de Verre', description: '', icon: 'grid', target: 4, unit: '', value: (c) => c.worldCounts[10] ?? 0 },
  { id: 'verre_dix', name: 'Briseur de Verre', description: '', icon: 'star', target: 10, unit: '', value: (c) => c.glassBroken },
  { id: 'jardiniere', name: 'La Jardinière', description: '', icon: 'crown', target: 1, unit: '', value: (c) => (c.save.bosses?.['boss7']?.defeated ? 1 : 0) },
  { id: 'echo_battu', name: 'Plus Fort que Soi', description: '', icon: 'hourglass', target: 1, unit: '', value: (c) => c.echoWon },
  { id: 'defi_ami', name: 'Défi Relevé', description: '', icon: 'flame', target: 1, unit: '', value: (c) => c.defisBeaten },
  { id: 'partage_vlm3', name: 'Partageur', description: '', icon: 'quill', target: 1, unit: '', value: (c) => c.vlm3Shared },
  // ── v2.6 achievements (6): Les Aiguilles, needles, Le Carillonneur, Sprint
  { id: 'world_aiguilles', name: 'Les Aiguilles', description: '', icon: 'grid', target: 4, unit: '', value: (c) => c.worldCounts[11] ?? 0 },
  { id: 'aiguille_dix', name: 'Maître du Cadran', description: '', icon: 'clock', target: 10, unit: '', value: (c) => c.needlesPassed },
  { id: 'carillonneur', name: 'Le Carillonneur', description: '', icon: 'crown', target: 1, unit: '', value: (c) => (c.save.bosses?.['boss8']?.defeated ? 1 : 0) },
  { id: 'sprint_un', name: 'Premier Tour', description: '', icon: 'flame', target: 1, unit: '', value: (c) => c.sprintBestRounds },
  { id: 'sprint_deux', name: 'Deux Tours', description: '', icon: 'flame', target: 2, unit: '', value: (c) => c.sprintBestRounds },
  { id: 'sprint_trois', name: 'Mécanique de Précision', description: '', icon: 'bolt', target: 3, unit: '', value: (c) => c.sprintRuns },
  // ── v2.7
  { id: 'world_echos', name: 'Les Échos', description: '', icon: 'grid', target: 4, unit: '', value: (c) => c.worldCounts[12] ?? 0 },
  { id: 'echo_dix', name: 'Chœur d’Échos', description: '', icon: 'wave', target: 10, unit: '', value: (c) => c.echoLocksPassed },
  { id: 'le_miroir', name: 'Le Miroir', description: '', icon: 'crown', target: 1, unit: '', value: (c) => (c.save.bosses?.['boss9']?.defeated ? 1 : 0) },
  { id: 'course_echo_un', name: 'Première Course', description: '', icon: 'flame', target: 1, unit: '', value: (c) => c.echoCourseRuns },
  { id: 'course_echo_deux', name: 'Deux Courses', description: '', icon: 'flame', target: 2, unit: '', value: (c) => c.echoCourseRuns },
  { id: 'course_echo_trois', name: 'Trois Courses', description: '', icon: 'bolt', target: 3, unit: '', value: (c) => c.echoCourseRuns },
  { id: 'course_echo_battu', name: 'Plus Vite que l’Écho', description: '', icon: 'trophy', target: 1, unit: '', value: (c) => c.echoCourseBeaten },
  { id: 'course_echo_rapide', name: 'Course éclair', description: '', icon: 'clock', target: 1, unit: '', value: (c) => (c.echoCourseBestTime !== null && c.echoCourseBestTime <= 54 ? 1 : 0) },
  // ── v2.8 Les Marées
  { id: 'world_marees', name: 'Les Marées', description: '', icon: 'wave', target: 4, unit: '', value: (c) => c.worldCounts[13] ?? 0 },
  { id: 'marees_master', name: 'Grand Reflux', description: '', icon: 'clock', target: 2, unit: '', value: (c) => ['l56', 'l57'].filter((id) => c.save.levels[id]?.completed).length },
  { id: 'marees_plongee', name: 'Marée Haute', description: '', icon: 'wave', target: 32, unit: '', value: (c) => c.tidalBeats },
  { id: 'marees_glisse', name: 'Reflux Glissé', description: '', icon: 'feather', target: 24, unit: '', value: (c) => c.tidalGlides },
  { id: 'la_vague', name: 'La Vague', description: '', icon: 'crown', target: 1, unit: '', value: (c) => (c.save.bosses?.['boss10']?.defeated ? 1 : 0) },
  { id: 'marathon_cinq', name: 'Cinq d’Affilée', description: '', icon: 'flame', target: 1, unit: '', value: (c) => c.save.stats.marathonRuns ?? 0 },
  { id: 'marathon_deux', name: 'Deux Marathons', description: '', icon: 'flame', target: 2, unit: '', value: (c) => c.save.stats.marathonRuns ?? 0 },
  { id: 'marathon_souverain', name: 'Souverain des Marées', description: '', icon: 'trophy', target: 5, unit: '', value: (c) => c.save.stats.marathonRuns ?? 0 },
  // ── v2.9 Les Cristaux et l'Atelier libre
  { id: 'world_cristaux', name: 'Les Cristaux', description: '', icon: 'diamond', target: 4, unit: '', value: (c) => c.worldCounts[14] ?? 0 },
  { id: 'cristaux_master', name: 'Éclat Blanc', description: '', icon: 'diamond', target: 2, unit: '', value: (c) => ['l60', 'l61'].filter((id) => c.save.levels[id]?.completed).length },
  { id: 'cristaux_bris', name: 'Marcheur de Cristal', description: '', icon: 'diamond', target: 12, unit: '', value: (c) => c.crystalCrossed },
  { id: 'cristaux_danse', name: 'Danse des Éclats', description: '', icon: 'clock', target: 24, unit: '', value: (c) => Math.floor(c.crystalBeats) },
  { id: 'le_prisme', name: 'Le Prisme', description: '', icon: 'crown', target: 1, unit: '', value: (c) => (c.save.bosses?.['boss11']?.defeated ? 1 : 0) },
  { id: 'libre_test', name: 'Atelier Libre', description: '', icon: 'quill', target: 1, unit: '', value: (c) => c.libreCompletions },
  { id: 'libre_partage', name: 'Code VLM9', description: '', icon: 'download', target: 1, unit: '', value: (c) => c.vlm9Shared },
  { id: 'libre_import', name: 'Niveau reçu', description: '', icon: 'upload', target: 1, unit: '', value: (c) => c.vlm9Imported },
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
  { id: 'lumen', category: 'skin', name: 'Lumen', description: '', requirement: '', preview: [], unlocked: () => true },
  { id: 'aurore', category: 'skin', name: 'Aurore', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[0] },
  { id: 'sylve', category: 'skin', name: 'Sylve', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[1] },
  { id: 'encre', category: 'skin', name: 'Encre', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[2] },
  { id: 'prisme', category: 'skin', name: 'Prisme', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[3] },
  { id: 'zenith', category: 'skin', name: 'Zénith', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[4] },
  { id: 'chroniqueur', category: 'skin', name: 'Chroniqueur', description: '', requirement: '', preview: [], unlocked: (c) => c.challengesCompleted >= 3 },
  { id: 'veilleur', category: 'skin', name: 'Veilleur', description: '', requirement: '', preview: [], unlocked: (c) => c.bestEndless >= 2000 },

  // Trails
  { id: 'comete', category: 'trail', name: 'Comète', description: '', requirement: '', preview: [], unlocked: () => true },
  { id: 'soie', category: 'trail', name: 'Soie', description: '', requirement: '', preview: [], unlocked: (c) => c.stars >= 10 },
  { id: 'or', category: 'trail', name: 'Pluie d’Or', description: '', requirement: '', preview: [], unlocked: (c) => c.stars >= 40 },
  { id: 'givre', category: 'trail', name: 'Givre', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[3] },
  { id: 'constellation', category: 'trail', name: 'Constellation', description: '', requirement: '', preview: [], unlocked: (c) => c.allCompleted },

  // Particles
  { id: 'poussiere', category: 'particles', name: 'Poussière d’Aube', description: '', requirement: '', preview: [], unlocked: () => true },
  { id: 'lucioles', category: 'particles', name: 'Lucioles', description: '', requirement: '', preview: [], unlocked: (c) => c.fragments >= 15 },
  { id: 'cristaux', category: 'particles', name: 'Cristaux', description: '', requirement: '', preview: [], unlocked: (c) => c.fragments >= 30 },
  { id: 'braises', category: 'particles', name: 'Braises', description: '', requirement: '', preview: [], unlocked: (c) => c.difficultyCompleted.Expert >= 4 },

  // Palettes
  { id: 'aube', category: 'palette', name: 'Aube', description: '', requirement: '', preview: [], unlocked: () => true },
  { id: 'maree', category: 'palette', name: 'Marée', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[1] },
  { id: 'glyphe', category: 'palette', name: 'Glyphe', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[2] },
  { id: 'verre', category: 'palette', name: 'Verre', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[3] },
  { id: 'eclipse', category: 'palette', name: 'Éclipse', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[4] },

  // Victory animations
  { id: 'eclosion', category: 'victory', name: 'Éclosion', description: '', requirement: '', preview: [], unlocked: () => true },
  { id: 'victoire_constellation', category: 'victory', name: 'Constellation', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[2] },
  { id: 'maree_victoire', category: 'victory', name: 'Marée', description: '', requirement: '', preview: [], unlocked: (c) => c.timeAttackRecords >= 3 },
  { id: 'apotheose', category: 'victory', name: 'Apothéose', description: '', requirement: '', preview: [], unlocked: (c) => c.challengesCompleted >= 8 },

  // ── v1.1 cosmetics (10), all earned by playing
  { id: 'regisseur', category: 'skin', name: 'Régisseur', description: '', requirement: '', preview: [], unlocked: (c) => c.worldCompleted[5] },
  { id: 'gardien', category: 'skin', name: 'Gardien', description: '', requirement: '', preview: [], unlocked: (c) => c.bossesDefeated >= 3 },
  { id: 'echo', category: 'skin', name: 'Écho', description: '', requirement: '', preview: [], unlocked: (c) => c.mirrorCompleted >= 27 },
  { id: 'plume', category: 'trail', name: 'Plume', description: '', requirement: '', preview: [], unlocked: (c) => c.storyRead >= 10 },
  { id: 'ruban', category: 'trail', name: 'Ruban des Cinq Mondes', description: '', requirement: '', preview: [], unlocked: (c) => c.chronoWorldsClosed >= CHRONO_SEAL_WORLDS },
  { id: 'confettis', category: 'particles', name: 'Confettis', description: '', requirement: '', preview: [], unlocked: (c) => c.bossesDefeated >= 1 },
  { id: 'sablier', category: 'particles', name: 'Sable d’Or', description: '', requirement: '', preview: [], unlocked: (c) => c.chronoWorldsClosed >= 1 },
  { id: 'theatre', category: 'palette', name: 'Théâtre', description: '', requirement: '', preview: [], unlocked: (c) => c.theatreMaster >= 2 },
  { id: 'miroir', category: 'palette', name: 'Miroir', description: '', requirement: '', preview: [], unlocked: (c) => c.mirrorCompleted >= 5 },
  { id: 'rideau', category: 'victory', name: 'Lever de Rideau', description: '', requirement: '', preview: [], unlocked: (c) => c.bossesDefeated >= 3 },

  // ── v2.1 cosmetics (6): the mer, the whale, the ghosts
  { id: 'ondine', category: 'skin', name: 'Aile Aquatique', description: '', requirement: '', preview: [], unlocked: (c) => (c.worldCounts[7] ?? 0) >= 4 },
  { id: 'spectre', category: 'skin', name: 'Spectre', description: '', requirement: '', preview: [], unlocked: (c) => c.ghostsBeaten >= 3 },
  { id: 'eau', category: 'trail', name: 'Traînée d’Eau', description: '', requirement: '', preview: [], unlocked: (c) => c.baleineDefeated >= 1 },
  { id: 'ecume', category: 'particles', name: 'Écume', description: '', requirement: '', preview: [], unlocked: (c) => ['l32', 'l33'].every((id) => c.save.levels[id]?.completed) },
  { id: 'abysses', category: 'palette', name: 'Abysses', description: '', requirement: '', preview: [], unlocked: (c) => (c.worldCounts[7] ?? 0) >= 4 },
  // ── v2.2 cosmetics (2): the gear wing and the time trail
  { id: 'engrenage', category: 'skin', name: "Aile d'Engrenage", description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[8]) },
  { id: 'temps', category: 'trail', name: 'Traînée de Temps', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss5']?.defeated) },
  { id: 'vague', category: 'victory', name: 'Grande Vague', description: '', requirement: '', preview: [], unlocked: (c) => c.baleineDefeated >= 1 },
  // ── v2.3 cosmetics (2): the Duo wing and the Museum trail
  { id: 'duo', category: 'skin', name: 'Aile de Duo', description: '', requirement: '', preview: [], unlocked: (c) => c.duoRuns >= 1 },
  { id: 'musee', category: 'trail', name: 'Traînée de Musée', description: '', requirement: '', preview: [], unlocked: (c) => c.museumVisits >= 1 },
  // ── v2.4 cosmetics (8): World X, Le Beffroi, local gravity, Relay
  { id: 'fondation', category: 'skin', name: 'Fondation', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[9]) },
  { id: 'beffroi', category: 'skin', name: 'Aile du Beffroi', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss6']?.defeated) },
  { id: 'gravite', category: 'trail', name: 'Traînée de Gravité', description: '', requirement: '', preview: [], unlocked: (c) => c.localGravity >= 10 },
  { id: 'relais', category: 'trail', name: 'Traînée de Relais', description: '', requirement: '', preview: [], unlocked: (c) => c.relaisRuns >= 1 },
  { id: 'pierre', category: 'particles', name: 'Éclats de Pierre', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[9]) },
  { id: 'cloches', category: 'particles', name: 'Cloches de Bronze', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss6']?.defeated) },
  { id: 'fondations', category: 'palette', name: 'Fondations', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[9]) },
  { id: 'beffroi_victoire', category: 'victory', name: 'Grand Tocsin', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss6']?.defeated) },
  // ── v2.5 cosmetics (8): World XI, La Jardinière, Écho, Défi d'un ami, partage
  { id: 'serre', category: 'skin', name: 'Peau de Serre', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[10]) },
  { id: 'jardiniere', category: 'skin', name: 'Aile de la Jardinière', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss7']?.defeated) },
  { id: 'vrille', category: 'trail', name: 'Traînée de Vrille', description: '', requirement: '', preview: [], unlocked: (c) => c.defisBeaten >= 1 },
  { id: 'petales', category: 'trail', name: 'Traînée de Pétales', description: '', requirement: '', preview: [], unlocked: (c) => c.echoWon >= 1 },
  { id: 'graines', category: 'particles', name: 'Graines de Lumière', description: '', requirement: '', preview: [], unlocked: (c) => c.vlm3Shared >= 1 },
  { id: 'roses', category: 'particles', name: 'Roses de Verre', description: '', requirement: '', preview: [], unlocked: (c) => c.defisPlayed >= 1 },
  { id: 'serres', category: 'palette', name: 'Serres', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[10]) },
  { id: 'floraison', category: 'victory', name: 'Floraison de Verre', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss7']?.defeated) },
  // ── v2.6 cosmetics (8): World XII, Le Carillonneur, needles, Sprint
  { id: 'aiguille', category: 'skin', name: 'Peau d’Aiguille', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[11]) },
  { id: 'carillonneur', category: 'skin', name: 'Aile du Carillonneur', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss8']?.defeated) },
  { id: 'cadran', category: 'trail', name: 'Traînée de Cadran', description: '', requirement: '', preview: [], unlocked: (c) => c.needlesPassed >= 10 },
  { id: 'sprint', category: 'trail', name: 'Traînée de Sprint', description: '', requirement: '', preview: [], unlocked: (c) => c.sprintRuns >= 1 },
  { id: 'ressorts', category: 'particles', name: 'Ressorts d’Acier', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[11]) },
  { id: 'clochettes', category: 'particles', name: 'Clochettes d’Argent', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss8']?.defeated) },
  { id: 'aiguilles', category: 'palette', name: 'Aiguilles', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[11]) },
  { id: 'grand_carillon', category: 'victory', name: 'Grand Carillon', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss8']?.defeated) },
  // ── v2.7 Les Échos
  { id: 'peau_echo', category: 'skin', name: 'Peau d’Écho', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[12]) },
  { id: 'aile_miroir', category: 'skin', name: 'Aile du Miroir', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss9']?.defeated) },
  { id: 'clone', category: 'trail', name: 'Traînée de Clone', description: '', requirement: '', preview: [], unlocked: (c) => c.echoLocksPassed >= 10 },
  { id: 'course_echo', category: 'trail', name: 'Traînée de Course', description: '', requirement: '', preview: [], unlocked: (c) => c.echoCourseRuns >= 1 },
  { id: 'ondes', category: 'particles', name: 'Ondes de Verre', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[12]) },
  { id: 'reflets', category: 'particles', name: 'Reflets Retardés', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss9']?.defeated) },
  { id: 'echos', category: 'palette', name: 'Échos', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[12]) },
  { id: 'grand_miroir', category: 'victory', name: 'Grand Miroir', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss9']?.defeated) },
  // ── v2.8 Les Marées
  { id: 'peau_maree', category: 'skin', name: 'Peau des Marées', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[13]) },
  { id: 'aile_vague', category: 'skin', name: 'Aile de la Vague', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss10']?.defeated) },
  { id: 'glisse', category: 'trail', name: 'Traînée de Glisse', description: '', requirement: '', preview: [], unlocked: (c) => c.tidalGlides >= 24 },
  { id: 'marathon', category: 'trail', name: 'Traînée de Marathon', description: '', requirement: '', preview: [], unlocked: (c) => (c.save.stats.marathonRuns ?? 0) >= 1 },
  { id: 'embruns', category: 'particles', name: 'Embruns', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[13]) },
  { id: 'bulles', category: 'particles', name: 'Bulles Marines', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss10']?.defeated) },
  { id: 'marees', category: 'palette', name: 'Marées', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[13]) },
  { id: 'deferlante', category: 'victory', name: 'Déferlante', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss10']?.defeated) },
  // ── v2.9 Les Cristaux et l'Atelier libre
  { id: 'peau_cristal', category: 'skin', name: 'Peau de Cristal', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[14]) },
  { id: 'aile_prisme', category: 'skin', name: 'Aile du Prisme', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss11']?.defeated) },
  { id: 'faisceau', category: 'trail', name: 'Traînée de Faisceau', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss11']?.defeated) },
  { id: 'eclat_cristal', category: 'trail', name: 'Traînée d’Éclats', description: '', requirement: '', preview: [], unlocked: (c) => c.crystalCrossed >= 12 },
  { id: 'mille_eclats', category: 'particles', name: 'Mille Éclats', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[14]) },
  { id: 'faisceaux', category: 'particles', name: 'Faisceaux de Lumière', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss11']?.defeated) },
  { id: 'quartz', category: 'palette', name: 'Quartz', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.worldCompleted[14]) },
  { id: 'grand_prisme', category: 'victory', name: 'Grand Prisme', description: '', requirement: '', preview: [], unlocked: (c) => Boolean(c.save.bosses?.['boss11']?.defeated) },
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
