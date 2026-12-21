import { describe, expect, it } from 'vitest';
import { TRACKS, TRACK_IDS, trackFor } from '../src/audio/tracks';
import { CAMPAIGN_LEVELS } from '../src/game/levels';
import { CHALLENGES, buildDaily, buildEndless } from '../src/game/modes';
import { WORLDS, themeForWorld } from '../src/game/worlds';
import {
  ACHIEVEMENTS,
  CATEGORY_LABEL,
  COSMETICS,
  CosmeticCategory,
} from '../src/game/progression';
import { DIFFICULTIES } from '../src/game/types';

describe('contenu original : musiques, mondes et thèmes', () => {
  it('compte 39 pistes synthétisées, toutes complètes et valides', () => {
    // 1 thème de menu + 33 niveaux (29 historiques + 4 pour la Mer Sans Fond) + 5 autres (dont 3 boss historiques) + 1 Endless + 1 Rituel du jour.
    // Note : la Baleine des Marées réutilise la piste « baleine » du niveau 33 (même tempo 156 BPM).
    expect(TRACK_IDS).toHaveLength(73);
    const allowedWave = ['sine', 'triangle', 'sawtooth', 'square'];
    const allowedDrums = ['dawn', 'garden', 'library', 'clock', 'zenith', 'menu', 'theatre', 'boss'];
    for (const id of TRACK_IDS) {
      const t = TRACKS[id];
      expect(t.id, id).toBe(id);
      expect(t.title.length, id).toBeGreaterThan(1);
      expect(t.subtitle.length, id).toBeGreaterThan(2);
      expect(t.bpm, id).toBeGreaterThanOrEqual(60);
      expect(t.bpm, id).toBeLessThanOrEqual(200);
      expect(t.scale.length, id).toBeGreaterThanOrEqual(5);
      expect(t.progression, id).toHaveLength(4);
      expect(t.lead, id).toHaveLength(16);
      expect(t.bass, id).toHaveLength(16);
      expect(t.arp, id).toHaveLength(16);
      expect(t.lead.some((n) => n !== null), id).toBe(true);
      expect(t.bass.some((n) => n !== null), id).toBe(true);
      expect(t.arp.some((n) => n !== null), id).toBe(true);
      expect(allowedWave, id).toContain(t.leadWave);
      expect(allowedWave, id).toContain(t.bassWave);
      expect(allowedWave, id).toContain(t.padWave);
      expect(allowedWave, id).toContain(t.arpWave);
      expect(allowedDrums, id).toContain(t.drums);
      expect(t.leadVolume, id).toBeGreaterThan(0);
      expect(t.padVolume, id).toBeGreaterThan(0);
      expect(t.arpVolume, id).toBeGreaterThan(0);
      expect(t.brightness, id).toBeGreaterThan(0);
      expect(t.brightness, id).toBeLessThanOrEqual(1);
    }
    expect(trackFor('inconnue').id).toBe('vestibule');
  });

  it('utilise 33 pistes distinctes pour les 33 niveaux, plus le menu, l’endless et le journal', () => {
    const campaignTracks = new Set(CAMPAIGN_LEVELS.map((l) => l.trackId));
    expect(campaignTracks.size).toBe(61);
    expect(campaignTracks.has('vestibule')).toBe(false);
    expect(campaignTracks.has('endless')).toBe(false);
    expect(campaignTracks.has('journal')).toBe(false);
    expect(TRACKS.vestibule.drums).toBe('menu');
    expect(buildEndless(1, 80).trackId).toBe('endless');
    expect(buildDaily('2026-12-19').trackId).toBe('journal');
  });

  it('les morceaux de la campagne suivent une montée de tempo cohérente', () => {
    // Le tempo monte à l'intérieur de chaque monde et d'un monde au suivant.
    for (let w = 0; w < 8; w++) {
      const bpms = CAMPAIGN_LEVELS.filter((l) => l.world === w).map((l) => l.bpm);
      expect(bpms.length, `monde ${w}`).toBeGreaterThan(0);
      for (let i = 1; i < bpms.length; i++) expect(bpms[i], `monde ${w}`).toBeGreaterThanOrEqual(bpms[i - 1]);
    }
    // Les cinq premiers mondes montent d'un monde au suivant ; le Théâtre ouvre un nouvel acte.
    const worldFirst = [0, 1, 2, 3, 4].map((w) => CAMPAIGN_LEVELS.find((l) => l.world === w)!.bpm);
    for (let i = 1; i < worldFirst.length; i++) expect(worldFirst[i]).toBeGreaterThan(worldFirst[i - 1]);
    expect(worldFirst[0]).toBeGreaterThanOrEqual(90);
    expect(worldFirst[4]).toBeGreaterThanOrEqual(140);
    const theatreBpms = CAMPAIGN_LEVELS.filter((l) => l.world === 5).map((l) => l.bpm);
    expect(theatreBpms[0]).toBeGreaterThanOrEqual(126);
    expect(theatreBpms[theatreBpms.length - 1]).toBeGreaterThanOrEqual(160);
  });

  it('décrit huit mondes avec une identité visuelle et sonore propre', () => {
    expect(WORLDS).toHaveLength(15);
    expect(new Set(WORLDS.map((w) => w.name)).size).toBe(15);
    expect(new Set(WORLDS.map((w) => w.art)).size).toBe(15);
    expect(new Set(WORLDS.map((w) => w.sky[0])).size).toBe(15);
    expect(WORLDS[6].name).toBe('Les Jardins Suspendus');
    expect(WORLDS[6].roman).toBe('VII');
    expect(WORLDS[7].name).toBe('La Mer Sans Fond');
    expect(WORLDS[7].roman).toBe('VIII');
    const arts = ['dawn', 'garden', 'library', 'clock', 'zenith', 'theatre', 'jardins', 'mer', 'inverse', 'fondations', 'serres', 'aiguilles', 'echos', 'marees', 'cristaux'];
    WORLDS.forEach((w, i) => {
      expect(w.id).toBe(i);
      expect(w.art).toBe(arts[i]);
      expect(w.roman).toBe(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'][i]);
      expect(w.tagline.length).toBeGreaterThan(10);
      expect(w.blurb.length).toBeGreaterThan(40);
      expect(w.music.length).toBeGreaterThan(10);
      expect(w.sky).toHaveLength(4);
      for (const c of [w.ink, w.accent, w.accent2, w.glow, w.danger, w.collect, w.player, w.playerGlow, w.stone, w.stoneEdge]) {
        expect(c, `${w.name}: ${c}`).toMatch(/^#[0-9a-f]{6}$/i);
      }
      // Les couleurs du joueur ne sont pas celles d'un autre monde.
      expect(w.player + w.playerGlow).not.toBe(WORLDS[(i + 1) % WORLDS.length].player + WORLDS[(i + 1) % WORLDS.length].playerGlow);
    });
    expect(themeForWorld(99).id).toBe(14);
    expect(themeForWorld(-5).id).toBe(0);
  });

  it('les niveaux couvrent les huit mondes et toutes les mécaniques', () => {
    for (let w = 0; w < 8; w++) expect(CAMPAIGN_LEVELS.some((l) => l.world === w)).toBe(true);
    const all = new Set(CAMPAIGN_LEVELS.flatMap((l) => l.mechanics));
    for (const m of ['jump', 'double', 'dash', 'phase', 'gravity', 'temp', 'updraft', 'bloom', 'chrono', 'rewrite', 'echo', 'lanes', 'tide', 'bounce', 'localgrav', 'glass', 'needle', 'echolock', 'tidal', 'crystal']) {
      expect(all.has(m as never), m).toBe(true);
    }
    // Le tout premier niveau n'introduit que les bases ; les mécaniques arrivent progressivement.
    const first = CAMPAIGN_LEVELS[0];
    expect(first.mechanics).not.toContain('chrono');
    expect(first.mechanics).not.toContain('rewrite');
    expect(first.mechanics.length).toBeLessThan(9);
    // Les niveaux du monde VII poussent les couloirs 3D au maximum (les 29 seuils historiques restent inchangés).
    const l29 = CAMPAIGN_LEVELS.find((l) => l.id === 'l29')!;
    expect(l29.lanes).toBe(3);
    expect(l29.mechanics).toEqual(expect.arrayContaining(['jump', 'double', 'dash', 'lanes']));
    expect((l29.hazards as { lanes?: number[] }[]).filter((h) => h.lanes).length).toBeGreaterThan(15);
    // Le monde VIII introduit la Marée (niveaux 30 à 33) et le Rebond (niveaux 31 à 33, et sa vignette au 30 non : la Marée seule au 30).
    const mer = CAMPAIGN_LEVELS.filter((l) => l.world === 7);
    expect(mer.every((l) => l.mechanics.includes('tide') && l.tides && l.tides.length > 0)).toBe(true);
    expect(mer.filter((l) => l.mechanics.includes('bounce')).map((l) => l.id)).toEqual(['l31', 'l32', 'l33']);
    expect(CAMPAIGN_LEVELS.filter((l) => l.mechanics.includes('bounce')).map((l) => l.id)).toEqual(['l31', 'l32', 'l33', 'l37']);
    expect(mer.filter((l) => l.bounceWalls && l.bounceWalls.length > 0).map((l) => l.id)).toEqual(['l31', 'l32', 'l33']);
    expect(mer.some((l) => l.solids.some((s) => !!s.float))).toBe(true);
    // Les mécaniques nouvelles arrivent progressivement dans le Théâtre : la Rature avant l'Écho.
    const theatre = CAMPAIGN_LEVELS.filter((l) => l.world === 5);
    const firstRewrite = theatre.findIndex((l) => l.mechanics.includes('rewrite'));
    const firstEcho = theatre.findIndex((l) => l.mechanics.includes('echo'));
    expect(firstRewrite).toBe(0);
    expect(firstEcho).toBeGreaterThan(0);
  });

  it('les difficultés de campagne sont toutes représentées', () => {
    for (const d of DIFFICULTIES) {
      expect(CAMPAIGN_LEVELS.filter((l) => l.difficulty === d).length, d).toBeGreaterThanOrEqual(2);
    }
  });

  it('les cosmétiques sont répartis dans les cinq catégories attendues', () => {
    const cats = Object.keys(CATEGORY_LABEL) as CosmeticCategory[];
    expect(cats).toHaveLength(5);
    for (const c of cats) expect(COSMETICS.filter((x) => x.category === c).length, c).toBeGreaterThanOrEqual(4);
    expect(ACHIEVEMENTS.length).toBe(99);
    expect(COSMETICS.length).toBe(94);
    expect(CHALLENGES.length).toBe(8);
  });
});
