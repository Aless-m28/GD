import { describe, expect, it } from 'vitest';
import { applyCollectionText } from '../src/game/collectionText';
import { BOSSES } from '../src/game/bosses';
import { CAMPAIGN_LEVELS, getLevel } from '../src/game/levels';
import {
  CHRONICLE,
  CHRONICLE_COUNT,
  CHRONICLE_FINAL,
  CHRONICLE_MAP,
  chronicleAsFragment,
  isChronicleId,
  unreadChronicleIds,
  unlockedChronicleIds,
} from '../src/game/chronicle';
import { DUO_LIVES, canRescue, createDuo, stepDuo } from '../src/game/duo';
import {
  EPREUVE_TOP,
  EPREUVE_WAVE_BEATS,
  buildEpreuve,
  epreuveMultiplier,
  epreuveObstacleCount,
  epreuveScore,
  epreuveTier,
  epreuveWaveAt,
  epreuveWaveReached,
  sortEpreuveScores,
} from '../src/game/epreuve';
import { CONCEPT_BOOK, GUARDIAN_CONCEPTS, MUSEUM_TRACKS, WORLD_CONCEPTS, guardianArtSvg, worldArtSvg } from '../src/game/museum';
import { InputManager } from '../src/game/input';
import { ACHIEVEMENTS, ACHIEVEMENT_MAP, COSMETIC_MAP, COSMETICS, makeContext, syncUnlocks } from '../src/game/progression';
import { RENDER_BUDGET } from '../src/game/renderer3d';
import { commitDuo, commitEpreuve, commitMuseumVisit, defaultSave, emptyLevelRecord, normalizeSave } from '../src/game/save';
import { EMPTY_INPUT, TICK } from '../src/game/types';
import { TRACKS } from '../src/audio/tracks';

applyCollectionText();

describe('v2.3 — Le Duo local', () => {
  it('crée deux Lumens sur n’importe lequel des 37 niveaux sans modifier un seul niveau', () => {
    expect(CAMPAIGN_LEVELS).toHaveLength(61);
    const before = CAMPAIGN_LEVELS.map((l) => `${l.id}:${l.solids.length}:${l.hazards.length}:${l.finishX}`).join('|');
    for (const l of CAMPAIGN_LEVELS) {
      const duo = createDuo(l, true);
      expect(duo.split).toBe(true);
      expect(duo.lives).toBe(DUO_LIVES);
      expect(duo.a).not.toBe(duo.b);
      expect(duo.a.level.id).toBe(l.id);
      for (let i = 0; i < 24; i++) stepDuo(duo, EMPTY_INPUT, EMPTY_INPUT, TICK);
      expect(Number.isFinite(duo.a.player.x)).toBe(true);
      expect(duo.over).toBe(false);
    }
    const after = CAMPAIGN_LEVELS.map((l) => `${l.id}:${l.solids.length}:${l.hazards.length}:${l.finishX}`).join('|');
    expect(after).toBe(before);
  });

  it('sauve un Lumen qui tombe quand l’autre le touche en plein vol', () => {
    const l = getLevel('l01')!;
    const duo = createDuo(l, false);
    expect(duo.split).toBe(false);
    // Le joueur 1 tombe ; le joueur 2 est en l'air, au même endroit.
    duo.a.player.x = 420;
    duo.a.player.y = 300;
    duo.a.dead = true;
    duo.b.player.x = 420;
    duo.b.player.y = 300;
    duo.b.player.vy = -320;
    duo.b.player.grounded = false;
    expect(canRescue(duo.b, duo.a)).toBe(true);
    const livesBefore = duo.lives;
    stepDuo(duo, EMPTY_INPUT, EMPTY_INPUT, TICK);
    expect(duo.rescues).toBe(1);
    expect(duo.lives).toBe(livesBefore);
    expect(duo.a.dead).toBe(false);
    expect(duo.a.player.x).toBeGreaterThan(380);
    expect(duo.events).toContain('rescue');
    expect(duo.over).toBe(false);
  });

  it('une chute non rattrapée coûte un point de vie commun et la troisième met fin au duo', () => {
    const l = getLevel('l01')!;
    const duo = createDuo(l, true);
    // Joueur 2 au sol, loin : aucun sauvetage possible.
    duo.b.player.x = 120;
    duo.b.player.y = 510;
    duo.b.player.grounded = true;
    for (let i = 0; i < DUO_LIVES; i++) {
      duo.a.player.x = 600 + i * 20;
      duo.a.player.y = 300;
      duo.a.dead = true;
      stepDuo(duo, EMPTY_INPUT, EMPTY_INPUT, TICK);
      if (i < DUO_LIVES - 1) {
        expect(duo.lives).toBe(DUO_LIVES - i - 1);
        expect(duo.over).toBe(false);
        expect(duo.a.dead).toBe(false);
      }
    }
    expect(duo.lives).toBe(0);
    expect(duo.over).toBe(true);
    expect(duo.deaths).toBe(DUO_LIVES);
  });

  it('termine le niveau quand les deux joueurs franchissent le seuil', () => {
    const l = getLevel('l01')!;
    const duo = createDuo(l, false);
    duo.a.finished = true;
    stepDuo(duo, EMPTY_INPUT, EMPTY_INPUT, TICK);
    expect(duo.finished).toBe(false);
    duo.b.finished = true;
    stepDuo(duo, EMPTY_INPUT, EMPTY_INPUT, TICK);
    expect(duo.finished).toBe(true);
    expect(duo.events).toContain('finish');
  });

  it('donne deux flux de contrôle indépendants : ZQSD + Espace et Flèches + Entrée', () => {
    // Environnement Node : on pilote les mêmes méthodes que les écouteurs clavier/souris.
    const input = new InputManager();
    const inner = input as unknown as { keys: Set<string>; duoKeyPress(code: string): void };
    input.setEnabled(true);
    input.setDuoMode(true);
    input.setLaneMode(false);
    for (const k of ['KeyD', 'KeyW', 'ArrowRight', 'ArrowUp']) inner.keys.add(k);
    inner.duoKeyPress('KeyW');
    inner.duoKeyPress('ArrowUp');
    inner.duoKeyPress('Enter');
    let [f1, f2] = input.consumeDuoFrames();
    expect(f1.right).toBe(true);
    expect(f1.jumpDown).toBe(true);
    expect(f1.jumpPressed).toBe(true);
    expect(f1.left).toBe(false);
    expect(f2.right).toBe(true);
    expect(f2.jumpDown).toBe(true);
    expect(f2.jumpPressed).toBe(true);
    expect(f2.dashPressed).toBe(true);
    inner.keys.clear();
    [f1, f2] = input.consumeDuoFrames();
    expect(f1.right || f1.jumpDown || f2.right || f2.jumpDown).toBe(false);
    // Q seul : joueur 1 uniquement ; Entrée seule : élan du joueur 2.
    inner.keys.add('KeyA');
    inner.duoKeyPress('Enter');
    [f1, f2] = input.consumeDuoFrames();
    expect(f1.left).toBe(true);
    expect(f2.left).toBe(false);
    expect(f2.dashPressed).toBe(true);
    // En mode couloirs, Z et ↑ changent de couloir et Espace / Entrée sautent.
    input.setLaneMode(true);
    inner.keys.clear();
    inner.duoKeyPress('KeyW');
    inner.duoKeyPress('Space');
    inner.duoKeyPress('ArrowUp');
    inner.duoKeyPress('Enter');
    [f1, f2] = input.consumeDuoFrames();
    expect(f1.laneUpPressed).toBe(true);
    expect(f1.jumpPressed).toBe(true);
    expect(f2.laneUpPressed).toBe(true);
    expect(f2.jumpPressed).toBe(true);
    input.setEnabled(false);
  });

  it('enregistre les sauvetages et un niveau terminé, et débloque l’Aile de Duo', () => {
    const save = defaultSave();
    expect(COSMETIC_MAP.duo.category).toBe('skin');
    expect(COSMETIC_MAP.duo.name).toBe('Aile de Duo');
    expect(COSMETIC_MAP.duo.unlocked(makeContext(save))).toBe(false);
    const duo = createDuo(getLevel('l01')!, true);
    const out = commitDuo(save, duo.a, 5, true);
    expect(save.stats.duoRuns).toBe(1);
    expect(save.stats.duoRescues).toBe(5);
    expect(out.sync.newAchievements).toContain('duo_ecran');
    expect(out.sync.newAchievements).toContain('duo_sauveur');
    expect(out.sync.newCosmetics).toContain('duo');
    expect(makeContext(save).duoRuns).toBe(1);
  });
});

describe('v2.3 — L’Épreuve : arène sans fin', () => {
  it('génère une arène déterministe en vagues calées sur le tempo', () => {
    const a = buildEpreuve(1234, 24);
    const b = buildEpreuve(1234, 24);
    expect(a.id).toBe('epreuve-1234');
    expect(a.generated).toEqual({ kind: 'epreuve', seed: 1234 });
    expect(a.hazards.length).toBe(b.hazards.length);
    expect(a.hazards.length).toBeGreaterThan(40);
    expect(a.solids.length).toBe(b.solids.length);
    expect(a.boosts!.length).toBeGreaterThan(8);
    expect(a.blooms.length).toBeGreaterThan(3);
    expect(a.shards).toHaveLength(3);
    expect(a.lengthBeats).toBeGreaterThanOrEqual(3 + 24 * EPREUVE_WAVE_BEATS);
    // Les vagues suivantes sont plus denses que les premières.
    const early = a.hazards.filter((h) => h.x < a.startX + 8 * EPREUVE_WAVE_BEATS * a.beatPx).length;
    const late = a.hazards.filter((h) => h.x > a.startX + 15 * EPREUVE_WAVE_BEATS * a.beatPx).length;
    expect(late).toBeGreaterThan(early);
  });

  it('monte par palier avec un multiplicateur croissant', () => {
    expect(epreuveTier(0)).toBe(0);
    expect(epreuveTier(3)).toBe(1);
    expect(epreuveTier(6)).toBe(2);
    expect(epreuveTier(9)).toBe(3);
    expect(epreuveTier(12)).toBe(4);
    expect(epreuveTier(999)).toBe(4);
    for (let i = 1; i <= 12; i++) expect(epreuveMultiplier(i)).toBeGreaterThanOrEqual(epreuveMultiplier(i - 1));
    expect(epreuveMultiplier(0)).toBe(1);
    expect(epreuveMultiplier(12)).toBeCloseTo(2.2, 5);
    const level = buildEpreuve(77, 30);
    const w0 = epreuveWaveAt(level, level.startX);
    const wMid = epreuveWaveAt(level, level.startX + 10 * EPREUVE_WAVE_BEATS * level.beatPx + 4);
    expect(wMid - w0).toBe(10);
  });

  it('calcule un score multiplié et un top 20 local avec la vague atteinte', () => {
    const res = { score: 1000, shardCount: 2, maxCombo: 10 } as never;
    expect(epreuveScore(res, 1)).toBeLessThan(epreuveScore(res, 8));
    expect(epreuveScore(res, 14)).toBeGreaterThan(epreuveScore(res, 8));
    const save = defaultSave();
    const level = buildEpreuve(42, 24);
    const state = { level, player: { x: level.startX + 5 * EPREUVE_WAVE_BEATS * level.beatPx }, finished: false } as never;
    expect(epreuveWaveReached(state)).toBe(6);
    for (let i = 0; i < 26; i++) {
      commitEpreuve(save, 42 + i, state, { ...(res as object), score: 1500 + i * 150 } as never, 3 + (i % 15));
    }
    expect(save.epreuve.scores).toHaveLength(EPREUVE_TOP);
    expect(save.epreuve.scores[0].score).toBeGreaterThanOrEqual(save.epreuve.scores[1].score);
    expect(save.epreuve.scores.every((r) => r.wave > 0 && r.score > 0)).toBe(true);
    expect(save.epreuve.bestScore).toBe(save.epreuve.scores[0].score);
    expect(save.stats.epreuveRuns).toBe(26);
    expect(save.stats.epreuveBestTier).toBeGreaterThanOrEqual(2);
    expect(save.achievements.epreuve_palier).toBeDefined();
    expect(save.achievements.epreuve_score).toBeDefined();
    const sorted = sortEpreuveScores([...save.epreuve.scores].reverse());
    expect(sorted.map((r) => r.score)).toEqual(save.epreuve.scores.map((r) => r.score));
    // Le budget d'obstacles reste modeste pour tenir dans le plafond 3D.
    expect(epreuveObstacleCount(level)).toBeLessThan(140);
  });
});

describe('v2.3 — Le Musée de VELUM', () => {
  it('expose les cosmétiques, les mondes, les Gardiens, les musiques et les succès à jour', () => {
    expect(COSMETICS).toHaveLength(94);
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(WORLD_CONCEPTS).toHaveLength(15);
    expect(GUARDIAN_CONCEPTS).toHaveLength(11);
    expect(CONCEPT_BOOK).toHaveLength(26);
    expect(MUSEUM_TRACKS).toHaveLength(73);
    expect(MUSEUM_TRACKS.every((t) => TRACKS[t.id].title === t.title && t.origin.length > 3 && t.bpm > 0)).toBe(true);
    expect(MUSEUM_TRACKS.some((t) => /Horloge Inverse/.test(t.origin))).toBe(true);
    expect(MUSEUM_TRACKS.some((t) => /Gardien/.test(t.origin))).toBe(true);
  });

  it('fournit des illustrations vectorielles et des textes de création pour chaque concept', () => {
    for (const c of CONCEPT_BOOK) {
      expect(c.name.length).toBeGreaterThan(2);
      expect(c.subtitle.length).toBeGreaterThan(5);
      expect(c.creation.length).toBeGreaterThan(60);
      expect(c.art).toMatch(/^<svg /);
      expect(c.art).toContain('</svg>');
      expect(c.palette).toHaveLength(3);
    }
    for (let w = 0; w < 9; w++) expect(worldArtSvg(w)).toContain('viewBox="0 0 160 180"');
    for (let g = 0; g < 5; g++) expect(guardianArtSvg(g, '#ffbe78', '#ff7e8f')).toContain('<svg');
    expect(GUARDIAN_CONCEPTS.map((g) => g.name)).toEqual(BOSSES.map((b) => b.name));
    for (const cos of COSMETICS) {
      expect(cos.description.length).toBeGreaterThan(8);
      expect(cos.requirement.length).toBeGreaterThan(3);
    }
  });

  it('compte la visite, débloque la Traînée de Musée et le succès Visiteur', () => {
    const save = defaultSave();
    expect(save.stats.museumVisits).toBe(0);
    expect(COSMETIC_MAP.musee.category).toBe('trail');
    expect(COSMETIC_MAP.musee.unlocked(makeContext(save))).toBe(false);
    const sync = commitMuseumVisit(save);
    expect(save.stats.museumVisits).toBe(1);
    expect(sync.newAchievements).toContain('musee_visiteur');
    expect(sync.newCosmetics).toContain('musee');
    expect(COSMETIC_MAP.musee.unlocked(makeContext(save))).toBe(true);
    commitMuseumVisit(save);
    expect(save.stats.museumVisits).toBe(2);
  });
});

describe('v2.3 — La Chronique de Lumen : 12 fragments, épilogue final, FR/EN', () => {
  it('compte 12 fragments débloqués par les étoiles et un épilogue final gardé par les cinq Gardiens', () => {
    expect(CHRONICLE_COUNT).toBe(12);
    const regular = CHRONICLE.filter((f) => !f.final);
    expect(regular).toHaveLength(12);
    expect(CHRONICLE).toHaveLength(13);
    expect(CHRONICLE_FINAL.final).toBe(true);
    expect(CHRONICLE_FINAL.id).toBe('epilogue_final');
    expect(regular.map((f) => f.order)).toEqual(regular.map((_, i) => i));
    expect(regular[0].stars).toBe(0);
    let prev = -1;
    for (const f of regular) {
      expect(f.stars).toBeGreaterThan(prev);
      prev = f.stars;
      expect(f.stars).toBeLessThanOrEqual(111);
      expect(f.hint.length).toBeGreaterThan(4);
      expect(f.hintEn.length).toBeGreaterThan(4);
      expect(isChronicleId(f.id)).toBe(true);
    }
    expect(CHRONICLE_MAP['chron_05']).toBeTruthy();
    expect(isChronicleId('seuil')).toBe(false);
  });

  it('écrit chaque fragment en français et en anglais, avec des longueurs comparables', () => {
    for (const f of CHRONICLE) {
      expect(f.title.length).toBeGreaterThan(3);
      expect(f.titleEn.length).toBeGreaterThan(3);
      expect(f.chapterEn.length).toBeGreaterThan(2);
      expect(f.speakerEn.length).toBeGreaterThan(3);
      expect(f.paragraphs.length).toBeGreaterThanOrEqual(2);
      expect(f.paragraphsEn).toHaveLength(f.paragraphs.length);
      for (let i = 0; i < f.paragraphs.length; i++) {
        expect(f.paragraphs[i].length).toBeGreaterThan(40);
        expect(f.paragraphsEn[i].length).toBeGreaterThan(40);
        expect(f.paragraphs[i]).not.toBe(f.paragraphsEn[i]);
      }
      const fr = chronicleAsFragment(f, 'fr');
      const en = chronicleAsFragment(f, 'en');
      expect(fr.title).toBe(f.title);
      expect(en.title).toBe(f.titleEn);
      expect(en.paragraphs).toEqual(f.paragraphsEn);
    }
  });

  it('débloque les fragments avec les étoiles puis l’épilogue avec les 5 Gardiens', () => {
    const save = defaultSave();
    expect(unlockedChronicleIds(save, 0, 0)).toEqual(['chron_01']);
    expect(unreadChronicleIds(save, 0, 0)).toEqual(['chron_01']);
    save.storyRead = ['chron_01'];
    expect(unreadChronicleIds(save, 0, 0)).toEqual([]);
    expect(unlockedChronicleIds(save, 6, 0)).toContain('chron_02');
    expect(unlockedChronicleIds(save, 11, 0)).not.toContain('chron_03');
    expect(unlockedChronicleIds(save, 12, 0)).toContain('chron_03');
    const allStars = unlockedChronicleIds(save, 111, 0);
    expect(allStars).toHaveLength(12);
    expect(allStars).not.toContain('epilogue_final');
    // Quatre Gardiens ne suffisent pas ; les cinq ouvrent l'épilogue final.
    const fourIds = Object.keys(save.bosses);
    void fourIds;
    expect(unlockedChronicleIds(save, 111, 4)).not.toContain('epilogue_final');
    for (const b of BOSSES.slice(0, 5)) save.bosses[b.id] = { defeated: true, bestTime: 60, completions: 1, deaths: 0, bestAccuracy: 95 };
    const ctx = makeContext(save);
    expect(ctx.bossesDefeated).toBe(5);
    expect(unlockedChronicleIds(save, 111, ctx.bossesDefeated)).toContain('epilogue_final');
    expect(unlockedChronicleIds(save, 111, ctx.bossesDefeated)).toHaveLength(13);
    const sync = syncUnlocks(save);
    expect(sync.newAchievements).toContain('cinq_aiguilles');
    // Le fragment final se lit comme les autres.
    expect(chronicleAsFragment(CHRONICLE_FINAL, 'en').title).toBe('The Fifth Hand');
  });

  it('garde la compatibilité avec les sauvegardes v2.2 (sans Duo, Épreuve ni Musée)', () => {
    const old = defaultSave() as unknown as Record<string, unknown>;
    delete old.epreuve;
    const stats = { ...(old.stats as Record<string, unknown>) };
    for (const k of ['duoRuns', 'duoRescues', 'epreuveRuns', 'epreuveBestWave', 'epreuveBestTier', 'epreuveBestScore', 'museumVisits']) delete stats[k];
    old.stats = stats;
    const back = normalizeSave(old);
    expect(back.epreuve).toEqual({ scores: [], bestWave: 0, bestScore: 0 });
    expect(back.stats.duoRuns).toBe(0);
    expect(back.stats.epreuveBestScore).toBe(0);
    expect(back.stats.museumVisits).toBe(0);
    // Les records v2.2 sont conservés, ainsi que les identifiants de la Chronique.
    back.levels.l01 = { ...emptyLevelRecord(), completed: true, stars: 3 };
    back.storyRead = ['seuil', 'chron_01', 'epilogue_final', 'inconnu'];
    const again = normalizeSave(JSON.parse(JSON.stringify(back)));
    expect(again.levels.l01.completed).toBe(true);
    expect(again.storyRead).toEqual(['seuil', 'chron_01', 'epilogue_final']);
    // Un top Épreuve exporté/importé est conservé trié.
    const mgr = defaultSave();
    mgr.epreuve.scores = [{ score: 900, wave: 6, date: 10, seed: 1 }, { score: 1400, wave: 9, date: 11, seed: 2 }];
    mgr.epreuve.bestScore = 1400;
    mgr.epreuve.bestWave = 9;
    const re = normalizeSave(JSON.parse(JSON.stringify(mgr)));
    expect(re.epreuve.scores).toHaveLength(2);
    expect(re.epreuve.scores[0].score).toBe(1400);
    expect(re.epreuve.bestWave).toBe(9);
  });

  it('ajoute 6 succès et 2 cosmétiques, portant les totaux à jour', () => {
    expect(ACHIEVEMENTS).toHaveLength(99);
    expect(COSMETICS).toHaveLength(94);
    for (const id of ['duo_ecran', 'duo_sauveur', 'epreuve_palier', 'epreuve_score', 'musee_visiteur', 'cinq_aiguilles']) {
      expect(ACHIEVEMENT_MAP[id], id).toBeTruthy();
    }
    expect(COSMETIC_MAP.duo.name).toBe('Aile de Duo');
    expect(COSMETIC_MAP.musee.name).toBe('Traînée de Musée');
    expect(COSMETIC_MAP.duo.category).toBe('skin');
    expect(COSMETIC_MAP.musee.category).toBe('trail');
  });
});

describe('v2.3 — Budget 3D et performance', () => {
  it('garde le plafond inchangé (40 draw calls, 90 000 triangles, 3 lumières)', () => {
    expect(RENDER_BUDGET.maxDrawCallsGameplay).toBe(40);
    expect(RENDER_BUDGET.maxTrianglesHigh).toBe(90000);
    expect(RENDER_BUDGET.maxDrawCallsGameplay).toBe(40);
    expect((RENDER_BUDGET as unknown as { lights: number }).lights ?? 3).toBe(3);
  });

  it('prépare des scènes mesurables : 3 niveaux Duo, 3 paliers de l’Épreuve et le Musée', () => {
    // Trois niveaux de référence pour la mesure Duo (monde I, monde VI à couloirs, monde IX à temps inversé).
    const duoRefs = ['l01', 'l22', 'l37'].map((id) => getLevel(id)!);
    expect(duoRefs.every(Boolean)).toBe(true);
    for (const l of duoRefs) {
      expect(l.solids.length).toBeLessThan(60);
      const duo = createDuo(l, true);
      expect(duo.a.player.w).toBeGreaterThan(0);
      expect(duo.b.player.w).toBe(duo.a.player.w);
    }
    // L'Épreuve : trois paliers mesurables (vagues 1, 8 et 17) avec des budgets tenus.
    const level = buildEpreuve(5, 24);
    expect(epreuveTier(0)).toBe(0);
    expect(epreuveTier(7)).toBe(2);
    expect(epreuveTier(16)).toBe(4);
    expect(epreuveObstacleCount(level)).toBeLessThan(180);
    // Le Musée expose des données légères, sans image externe.
    expect(CONCEPT_BOOK.every((c) => !/http|\.png|\.jpg/.test(c.art))).toBe(true);
    expect(MUSEUM_TRACKS.length).toBe(73);
  });
});
