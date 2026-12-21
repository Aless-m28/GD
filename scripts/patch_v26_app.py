import re

p = 'src/ui/app.ts'
s = open(p).read()


def rep(old, new, count=1):
    global s
    n = s.count(old)
    assert n == count, f"expected {count}, got {n} for: {old[:90]!r}"
    s = s.replace(old, new)


# 1. imports
rep("import { CONCEPT_BOOK, MUSEUM_FRAGMENTS, MUSEUM_TRACKS, guardianArtSvg, swatchHtml, worldArtSvg } from '../game/museum';\n", "")
old_editor = """import {
  decodeDefiCode,
  decodeEditorCode,
  encodeDefiCode,
  EDITOR_BPM_MAX,
  EDITOR_BPM_MIN,
  EDITOR_COLS_MAX,
  EDITOR_COLS_MIN,
  EDITOR_ROWS_MAX,
  EDITOR_ROWS_MIN,
  EDITOR_TOOLS,
  EDITOR_TRACKS,
  EditorLevel,
  ElemType,
  EXAMPLE_LEVELS,
  editorToLevel,
  encodeEditorCode,
  newEditorLevel,
} from '../game/editor';
"""
rep(old_editor, "import type { EditorLevel, ElemType } from '../game/editor';\nimport { SPRINT_LEVEL_COUNT, SPRINT_TOP, nextSprintSeed, pickSprintLevelIds, sprintChronoMult, sprintTimeLimit } from '../game/sprint';\n")
rep("  commitShare,\n  commitBoss,", "  commitShare,\n  commitSprint,\n  commitBoss,")

# 2. types
rep("type ModesTab = 'daily' | 'endless' | 'timeattack' | 'chrono' | 'mirror' | 'boss' | 'challenge' | 'marathon' | 'duo' | 'epreuve' | 'relais' | 'echo' | 'defi';",
    "type ModesTab = 'daily' | 'endless' | 'timeattack' | 'chrono' | 'mirror' | 'boss' | 'challenge' | 'marathon' | 'duo' | 'epreuve' | 'relais' | 'echo' | 'defi' | 'sprint';")

rep("""interface RelaisState {
  levels: Level[];
  index: number;
  totalTime: number;
  deaths: number;
}
""", """interface RelaisState {
  levels: Level[];
  index: number;
  totalTime: number;
  deaths: number;
}

interface SprintState {
  seed: number;
  roundSeed: number;
  rounds: number;
  levels: Level[];
  index: number;
  totalTime: number;
  cleared: number;
  deaths: number;
}
""")
rep("""  /** v2.4: Relais state (five fixed levels, one shared life, global chrono). */
  relais?: RelaisState;
""", """  /** v2.4: Relais state (five fixed levels, one shared life, global chrono). */
  relais?: RelaisState;
  /** v2.6: Sprint des aiguilles (three drawn levels per round, one life, tightening chrono). */
  sprint?: SprintState;
""")

# icons + palette
rep("const WORLD_ICONS = ['sun', 'flower', 'book', 'clock', 'crown', 'mask', 'leaf', 'wave', 'hourglass', 'grid'];",
    "const WORLD_ICONS = ['sun', 'flower', 'book', 'clock', 'crown', 'mask', 'leaf', 'wave', 'hourglass', 'grid', 'leaf', 'bolt'];")
rep("const WORLD_PALETTE_THEME: Record<string, number> = { aube: 0, maree: 1, glyphe: 2, verre: 3, eclipse: 4, theatre: 5, miroir: 5, abysses: 7, temps: 8, fondations: 9 };",
    "const WORLD_PALETTE_THEME: Record<string, number> = { aube: 0, maree: 1, glyphe: 2, verre: 3, eclipse: 4, theatre: 5, miroir: 5, abysses: 7, temps: 8, fondations: 9, serres: 10, aiguilles: 11 };")

# fields
rep("""  private storyLang: 'fr' | 'en' = 'fr';
  private museumTab:""", """  private storyLang: 'fr' | 'en' = 'fr';
  // v2.6 — heavy modules loaded on demand (code splitting)
  private museumMod: typeof import('../game/museum') | null = null;
  private editorMod: typeof import('../game/editor') | null = null;
  private menusMod: typeof import('./menus') | null = null;
  private museumTab:""")

# ensure methods
rep("""  private reconcileSave(): SaveData {""", """  private async ensureMuseum(): Promise<void> {
    if (!this.museumMod) this.museumMod = await import('../game/museum');
  }

  private async ensureEditor(): Promise<typeof import('../game/editor')> {
    if (!this.editorMod) this.editorMod = await import('../game/editor');
    return this.editorMod;
  }

  private async ensureMenus(): Promise<void> {
    if (!this.menusMod) this.menusMod = await import('./menus');
  }

  private reconcileSave(): SaveData {""")

# bindEvents bpm limits
rep("this.editorLevel.bpm = Math.max(EDITOR_BPM_MIN, Math.min(EDITOR_BPM_MAX, v));", "this.editorLevel.bpm = Math.max(80, Math.min(190, v));")

# go() lazy triggers
rep("""    if (screen === 'museum') {
      if (this.museumTrack) this.museumTrack = null;
      commitMuseumVisit(this.save);
      this.saveManager.save(this.save);
      this.look = lookFromSelected(this.save.selected);
    }
    if (screen !== 'museum' && this.museumTrack) this.museumTrack = null;
    this.audio.playMusic('vestibule', false);
    this.renderUI();""", """    if (screen === 'museum') {
      if (this.museumTrack) this.museumTrack = null;
      commitMuseumVisit(this.save);
      this.saveManager.save(this.save);
      this.look = lookFromSelected(this.save.selected);
      if (!this.museumMod) {
        void this.ensureMuseum().then(() => {
          if (this.screen === 'museum') this.renderUI();
        }).catch(() => undefined);
      }
    }
    if (screen === 'atelier' && !this.editorMod) {
      void this.ensureEditor().then(() => {
        if (this.screen === 'atelier') this.renderUI();
      }).catch(() => undefined);
    }
    if (screen !== 'museum' && this.museumTrack) this.museumTrack = null;
    this.audio.playMusic('vestibule', false);
    this.renderUI();""")

# handleAction
rep("""    await this.ensureAudio();
    const id = data.id ?? '';
    switch (action) {""", """    await this.ensureAudio();
    const id = data.id ?? '';
    const needsEditor = action.startsWith('editor-') || action === 'defi-start';
    const ed = needsEditor ? await this.ensureEditor() : null;
    switch (action) {""")
rep("        const lv = newEditorLevel();", "        const lv = ed!.newEditorLevel();")
rep("        const ex = EXAMPLE_LEVELS.find((l) => l.id === id);", "        const ex = ed!.EXAMPLE_LEVELS.find((l) => l.id === id);")
rep("        if (EDITOR_TOOLS.some((x) => x.t === t)) this.editorTool = t;", "        if (ed!.EDITOR_TOOLS.some((x) => x.t === t)) this.editorTool = t;")
rep("this.editorLevel.bpm = Math.max(EDITOR_BPM_MIN, Math.min(EDITOR_BPM_MAX, this.editorLevel.bpm + Number(data.delta || 0)));",
    "this.editorLevel.bpm = Math.max(ed!.EDITOR_BPM_MIN, Math.min(ed!.EDITOR_BPM_MAX, this.editorLevel.bpm + Number(data.delta || 0)));")
rep("this.editorLevel.cols = Math.max(EDITOR_COLS_MIN, Math.min(EDITOR_COLS_MAX, old + Number(data.delta || 0)));",
    "this.editorLevel.cols = Math.max(ed!.EDITOR_COLS_MIN, Math.min(ed!.EDITOR_COLS_MAX, old + Number(data.delta || 0)));")
rep("this.editorLevel.rows = Math.max(EDITOR_ROWS_MIN, Math.min(EDITOR_ROWS_MAX, this.editorLevel.rows + Number(data.delta || 0)));",
    "this.editorLevel.rows = Math.max(ed!.EDITOR_ROWS_MIN, Math.min(ed!.EDITOR_ROWS_MAX, this.editorLevel.rows + Number(data.delta || 0)));")
rep("          ta.value = encodeEditorCode(this.editorLevel);", "          ta.value = ed!.encodeEditorCode(this.editorLevel);")
rep("""        if (!this.editorLevel) this.editorLevel = EXAMPLE_LEVELS[0];
        const ta = document.getElementById('editor-code') as HTMLTextAreaElement | null;
        const code = encodeDefiCode(this.editorLevel, 'Moi', 1500);""",
    """        if (!this.editorLevel) this.editorLevel = ed!.EXAMPLE_LEVELS[0];
        const ta = document.getElementById('editor-code') as HTMLTextAreaElement | null;
        const code = ed!.encodeDefiCode(this.editorLevel, 'Moi', 1500);""")
rep("        const lv = ta ? decodeEditorCode(ta.value) : null;", "        const lv = ta ? ed!.decodeEditorCode(ta.value) : null;")
rep("""        if (!this.editorLevel) this.editorLevel = EXAMPLE_LEVELS[0];
        this.persistEditor();""", """        if (!this.editorLevel) this.editorLevel = ed!.EXAMPLE_LEVELS[0];
        this.persistEditor();""")
rep("        const parsed = ta ? decodeDefiCode(ta.value) : null;", "        const parsed = ta ? ed!.decodeDefiCode(ta.value) : null;")
rep("""      case 'relais-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'relais' });
        break;""", """      case 'relais-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'relais' });
        break;
      case 'sprint-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'sprint' });
        break;""")
rep("        if (MUSEUM_TRACKS.some((t) => t.id === id)) {", "        if (this.museumMod?.MUSEUM_TRACKS.some((t) => t.id === id)) {")

# startSpec
rep("""    let marathon: MarathonState | undefined;
    let relais: RelaisState | undefined;""", """    let marathon: MarathonState | undefined;
    let relais: RelaisState | undefined;
    let sprint: SprintState | undefined;""")
rep("""    } else if (mode === 'editor') {
      if (!this.editorLevel) this.editorLevel = newEditorLevel();
      const lv = this.editorLevel;
      editorLevelId = lv.id;
      level = editorToLevel(lv);
      retry = { mode: 'editor', levelId: lv.id };""", """    } else if (mode === 'editor') {
      const ed = await this.ensureEditor();
      if (!this.editorLevel) this.editorLevel = ed.newEditorLevel();
      const lv = this.editorLevel;
      editorLevelId = lv.id;
      level = ed.editorToLevel(lv);
      retry = { mode: 'editor', levelId: lv.id };""")
rep("""      relais = { levels, index: 0, totalTime: 0, deaths: 0 };
      level = levels[0];
      lives = 1;
      retry = { mode: 'relais' };
    } else if (mode === 'duo') {""", """      relais = { levels, index: 0, totalTime: 0, deaths: 0 };
      level = levels[0];
      lives = 1;
      retry = { mode: 'relais' };
    } else if (mode === 'sprint') {
      const seed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
      const levels = pickSprintLevelIds(seed, SPRINT_LEVEL_COUNT)
        .map((id) => getLevel(id))
        .filter((l): l is Level => Boolean(l));
      if (levels.length < SPRINT_LEVEL_COUNT) {
        this.showToast('Sprint indisponible.', 'bad');
        return;
      }
      sprint = { seed, roundSeed: seed, rounds: 0, levels, index: 0, totalTime: 0, cleared: 0, deaths: 0 };
      level = levels[0];
      lives = 1;
      timeLimit = sprintTimeLimit(level, 0);
      retry = { mode: 'sprint' };
    } else if (mode === 'duo') {""")
rep("""      level = editorToLevel(this.pendingDefi.lv);
      retry = { mode: 'defi' };""", """      const ed = await this.ensureEditor();
      level = ed.editorToLevel(this.pendingDefi.lv);
      retry = { mode: 'defi' };""")
rep("""      echo: `Mode Écho · ${WORLDS[level.world].roman} · ${WORLDS[level.world].short}`,
      defi: `Défi d’un ami · ${this.pendingDefi?.author ?? 'Ami'}`,
    };""", """      echo: `Mode Écho · ${WORLDS[level.world].roman} · ${WORLDS[level.world].short}`,
      defi: `Défi d’un ami · ${this.pendingDefi?.author ?? 'Ami'}`,
      sprint: `Sprint des aiguilles · Tour 1 · Niveau 1/${SPRINT_LEVEL_COUNT} · chrono ×${sprintChronoMult(0).toFixed(2)}`,
    };""")
rep("""      echo: `${level.name} · écho`,
      defi: level.name,
    };""", """      echo: `${level.name} · écho`,
      defi: level.name,
      sprint: level.name,
    };""")
rep("""      marathon,
      relais,
      duo,""", """      marathon,
      relais,
      sprint,
      duo,""")

# commits
rep("""    } else if (s.mode === 'relais' && s.relais) {
      commitRelais(this.save, s.state, res, s.relais.index + (res.finished ? 1 : 0));
    }
  }""", """    } else if (s.mode === 'relais' && s.relais) {
      commitRelais(this.save, s.state, res, s.relais.index + (res.finished ? 1 : 0));
    } else if (s.mode === 'sprint' && s.sprint) {
      const totalTime = Math.round((s.sprint.totalTime + res.time) * 100) / 100;
      commitSprint(this.save, s.sprint.seed, s.state, { ...res, time: totalTime, deaths: s.sprint.deaths + res.deaths }, s.sprint.rounds, s.sprint.cleared, totalTime);
    }
  }""")
rep("s.mode === 'duo' || s.mode === 'epreuve' || s.mode === 'relais') return;", "s.mode === 'duo' || s.mode === 'epreuve' || s.mode === 'relais' || s.mode === 'sprint') return;")
rep("    else if (s.mode === 'defi') this.modesTab = 'defi';", "    else if (s.mode === 'defi') this.modesTab = 'defi';\n    else if (s.mode === 'sprint') this.modesTab = 'sprint';")

# checkForEnding
rep("""      if (s.mode === 'marathon' && s.marathon && s.marathon.index + 1 < s.marathon.levels.length) {""", """      if (s.mode === 'sprint' && s.sprint) {
        // Sprint des aiguilles: next drawn level, or new round with a tighter chrono.
        s.sprint.totalTime += st.realTime;
        s.sprint.cleared += 1;
        if (s.sprint.index + 1 < SPRINT_LEVEL_COUNT) {
          s.sprint.index += 1;
        } else {
          s.sprint.rounds += 1;
          s.sprint.index = 0;
          s.sprint.roundSeed = nextSprintSeed(s.sprint.roundSeed);
          const drawn = pickSprintLevelIds(s.sprint.roundSeed, SPRINT_LEVEL_COUNT)
            .map((id) => getLevel(id))
            .filter((l): l is Level => Boolean(l));
          if (drawn.length === SPRINT_LEVEL_COUNT) s.sprint.levels = drawn;
        }
        const nextLevel = s.sprint.levels[s.sprint.index];
        const nextState = createRun(nextLevel, { mode: 'sprint', lives: 1, timeLimit: sprintTimeLimit(nextLevel, s.sprint.rounds) });
        s.level = nextLevel;
        s.state = nextState;
        s.eyebrow = `Sprint des aiguilles · Tour ${s.sprint.rounds + 1} · Niveau ${s.sprint.index + 1}/${SPRINT_LEVEL_COUNT} · chrono ×${sprintChronoMult(s.sprint.rounds).toFixed(2)}`;
        s.hudTitle = nextLevel.name;
        s.trackId = nextLevel.trackId;
        s.ghost = null;
        s.hintIndex = -2;
        s.acc = 0;
        this.renderer.resetRun(nextState);
        this.input.clearQueues();
        this.input.setLaneMode(nextLevel.lanes === 3);
        this.audio.playMusic(nextLevel.trackId, true);
        return;
      }
      if (s.mode === 'marathon' && s.marathon && s.marathon.index + 1 < s.marathon.levels.length) {""")

# finishSession sprint
rep("""    } else if (s.mode === 'echo') {
      const ghostTime = s.echoGhostTime ?? null;""", """    } else if (s.mode === 'sprint' && s.sprint) {
      const fin = Boolean(res.finished);
      const cleared = s.sprint.cleared + (fin ? 1 : 0);
      const roundsCleared = s.sprint.rounds + (fin && s.sprint.index + 1 >= SPRINT_LEVEL_COUNT ? 1 : 0);
      const totalTime = Math.round((s.sprint.totalTime + res.time) * 100) / 100;
      const total = { ...res, time: totalTime, deaths: s.sprint.deaths + res.deaths };
      const outcome = commitSprint(this.save, s.sprint.seed, st, total, roundsCleared, cleared, totalTime);
      sync = outcome.sync;
      newRecord = outcome.newRecord;
      badgeMain = outcome.completed && outcome.rank > 0 ? `#${outcome.rank}` : '—';
      badgeSub = 'Sprint';
      badgeColor = outcome.completed ? '#ffd36a' : '#ff8f7a';
      title = outcome.completed ? 'Sprint des aiguilles terminé' : 'Sprint interrompu';
      cells = [
        { label: 'Tours réussis', value: String(roundsCleared), hint: `Record : ${outcome.bestRounds}` },
        { label: 'Niveaux franchis', value: String(cleared) },
        { label: 'Temps total', value: displayTime(totalTime), hint: `Meilleur : ${displayTime(outcome.bestTime)}` },
        { label: 'Chrono final', value: `×${sprintChronoMult(s.sprint.rounds).toFixed(2)}`, hint: '×1,15 après chaque tour réussi' },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Classement local', value: outcome.completed && outcome.rank > 0 ? `${outcome.rank}${outcome.rank === 1 ? 'er' : 'e'} / ${SPRINT_TOP}` : 'Non classé' },
      ];
      note = outcome.completed
        ? `Trois niveaux tirés au sort par tour (graine ${s.sprint.seed}), une seule vie, chrono qui s'accélère de 15 % après chaque tour réussi.`
        : `Échec au tour ${s.sprint.rounds + 1}, niveau ${s.sprint.index + 1}/${SPRINT_LEVEL_COUNT} · ${level.name}. Une seule vie : le Sprint s'arrête ici.`;
      next = { label: 'Retour au Sprint', act: 'modes', tab: 'sprint' };
    } else if (s.mode === 'echo') {
      const ghostTime = s.echoGhostTime ?? null;""")
rep("|| s.mode === 'relais' || s.mode === 'echo' || s.mode === 'defi')) {", "|| s.mode === 'relais' || s.mode === 'sprint' || s.mode === 'echo' || s.mode === 'defi')) {")

# home / texts
rep("<span>VELUM · Un rêve rythmique en onze mondes</span>", "<span>VELUM · Un rêve rythmique en douze mondes</span>")
rep("desc: 'Onze mondes, quarante-cinq seuils à réveiller un par un.'", "desc: 'Douze mondes, quarante-neuf seuils à réveiller un par un.'")
rep("desc: 'Rituel, Endless, Contre-la-montre, Chrono, Miroir, Gardiens, Défis, Marathon et Relais.'", "desc: 'Rituel, Endless, Contre-la-montre, Chrono, Miroir, Gardiens, Défis, Marathon, Relais, Écho, Défi d’un ami et Sprint des aiguilles.'")
rep("meta: `${EXAMPLE_LEVELS.length} exemples · ${this.save.editorLevels.length} créés`", "meta: `20 exemples · ${this.save.editorLevels.length} créés`")
rep("<span class=\"eyebrow\">Plateforme 3D · 11 mondes · 45 seuils · 7 Gardiens</span>", "<span class=\"eyebrow\">Plateforme 3D · 12 mondes · 49 seuils · 8 Gardiens</span>")
rep("Traversez onze mondes oniriques", "Traversez douze mondes oniriques")
rep("et enfin dans Les Serres de Verre, où les parois de verre se brisent sur le temps face à La Jardinière.", "dans Les Serres de Verre, où les parois de verre se brisent sur le temps face à La Jardinière, et enfin dans Les Aiguilles, où les aiguilles tournantes ouvrent et ferment le passage sur le temps face au Carillonneur.")
rep("<div class=\"sig-row\"><b>53</b><span>pistes originales synthétisées</span></div>", "<div class=\"sig-row\"><b>58</b><span>pistes originales synthétisées</span></div>")
rep("<div class=\"sig-row\"><b>6</b><span>Gardiens musicaux, du Théâtre aux Fondations</span></div>", "<div class=\"sig-row\"><b>8</b><span>Gardiens musicaux, du Théâtre aux Aiguilles</span></div>")
rep("<div class=\"sig-row\"><b>11</b><span>modes de défi, plus l'Atelier et la campagne</span></div>", "<div class=\"sig-row\"><b>14</b><span>modes de défi, plus l'Atelier et la campagne</span></div>")
rep("<h2>Les sept Gardiens</h2>", "<h2>Les huit Gardiens</h2>")
rep("Cinq niveaux de boss musicaux : une entité qui attaque en rythme", "Huit niveaux de boss musicaux : une entité qui attaque en rythme")
rep("et à La Jardinière, dont les vrilles et les racines défendent les Serres de Verre. Une chute relance au début de la phase en cours.", "à La Jardinière, dont les vrilles et les racines défendent les Serres de Verre, et au Carillonneur, dont les cloches de bronze règlent chaque heure au sommet des Aiguilles. Une chute relance au début de la phase en cours.")
rep("<h1>Le chemin des onze mondes</h1>", "<h1>Le chemin des douze mondes</h1>")
rep("${this.selectedWorld === 5 || this.selectedWorld === 7 || this.selectedWorld === 8 || this.selectedWorld === 9 || this.selectedWorld === 10 ? this.bossesCallout() : ''}",
    "${this.selectedWorld === 5 || this.selectedWorld === 7 || this.selectedWorld === 8 || this.selectedWorld === 9 || this.selectedWorld === 10 || this.selectedWorld === 11 ? this.bossesCallout() : ''}")
rep("<p>Quarante-cinq niveaux créés à la main, classés par difficulté réelle.", "<p>Quarante-neuf niveaux créés à la main, classés par difficulté réelle.")
rep("sur n'importe lequel des 45 niveaux existants", "sur n'importe lequel des 49 niveaux existants")
rep("<span class=\"eyebrow\">Niveau (37 seuils)</span>", "<span class=\"eyebrow\">Niveau (49 seuils)</span>")

# modes tabs
rep("""      ['echo', 'Écho', 'wave'],
      ['defi', 'Défi d’un ami', 'flame'],
    ];""", """      ['echo', 'Écho', 'wave'],
      ['defi', 'Défi d’un ami', 'flame'],
      ['sprint', 'Sprint des aiguilles', 'bolt'],
    ];""")
rep("""    else if (this.modesTab === 'echo') body = this.viewEcho();
    else if (this.modesTab === 'defi') body = this.viewDefi();
    else body = this.viewChallenges();""", """    else if (this.modesTab === 'echo') body = this.viewEcho();
    else if (this.modesTab === 'defi') body = this.viewDefi();
    else if (this.modesTab === 'sprint') body = this.viewSprint();
    else body = this.viewChallenges();""")
rep("      (this.save.stats.relaisRuns ?? 0);", "      (this.save.stats.relaisRuns ?? 0) +\n      (this.save.stats.sprintRuns ?? 0);")
rep("<p>Treize façons de repousser le rêve, chacune avec ses règles propres et ses récompenses réelles — dont le Duo local, L'Épreuve, le Relais, le Mode Écho et le Défi d'un ami.</p>",
    "<p>Quatorze façons de repousser le rêve, chacune avec ses règles propres et ses récompenses réelles — dont le Duo local, L'Épreuve, le Relais, le Mode Écho, le Défi d'un ami et le Sprint des aiguilles.</p>")

# viewEcho + viewDefi -> lazy delegates + viewSprint
start = s.index("  private viewEcho(): string {")
end = s.index("  private viewDuo(): string {")
new_views = """  private viewEcho(): string {
    if (!this.menusMod) {
      void this.ensureMenus().then(() => {
        if (this.screen === 'modes' && (this.modesTab === 'echo' || this.modesTab === 'defi' || this.modesTab === 'sprint')) this.renderUI();
      }).catch(() => undefined);
      return `<section class="glass mode-panel echo-panel loading-panel"><div class="mp-head"><div><span class="eyebrow">${icon('wave', 14)} Mode Écho</span><h2>Chargement…</h2><p class="soft-note">Le panneau arrive dans un instant.</p></div></div></section>`;
    }
    return this.menusMod.echoPanel(this.save, this.echoLevelId);
  }

  private viewDefi(): string {
    if (!this.menusMod) {
      void this.ensureMenus().then(() => {
        if (this.screen === 'modes' && (this.modesTab === 'echo' || this.modesTab === 'defi' || this.modesTab === 'sprint')) this.renderUI();
      }).catch(() => undefined);
      return `<section class="glass mode-panel defi-panel loading-panel"><div class="mp-head"><div><span class="eyebrow">${icon('flame', 14)} Défi d’un ami</span><h2>Chargement…</h2><p class="soft-note">Le panneau arrive dans un instant.</p></div></div></section>`;
    }
    return this.menusMod.defiPanel(this.save);
  }

  private viewSprint(): string {
    if (!this.menusMod) {
      void this.ensureMenus().then(() => {
        if (this.screen === 'modes' && (this.modesTab === 'echo' || this.modesTab === 'defi' || this.modesTab === 'sprint')) this.renderUI();
      }).catch(() => undefined);
      return `<section class="glass mode-panel sprint-panel loading-panel"><div class="mp-head"><div><span class="eyebrow">${icon('bolt', 14)} Sprint des aiguilles</span><h2>Chargement…</h2><p class="soft-note">Le panneau arrive dans un instant.</p></div></div></section>`;
    }
    return this.menusMod.sprintPanel(this.save);
  }

"""
s = s[:start] + new_views + s[end:]

# viewMuseum lazy
rep("""  private viewMuseum(): string {
    const ctx = makeContext(this.save);
    const unlockedCos = new Set(this.save.cosmeticsUnlocked);
    const tabs: ['cosmetics' | 'concepts' | 'tracks' | 'achievements' | 'fragments', string, string, string][] = [
      ['cosmetics', 'Cosmétiques', 'palette', `${COSMETICS.length}`],
      ['concepts', 'Carnet de concepts', 'book', `${CONCEPT_BOOK.length}`],
      ['tracks', 'Musiques', 'sound', `${MUSEUM_TRACKS.length}`],
      ['achievements', 'Succès', 'trophy', `${ACHIEVEMENTS.length}`],
      ['fragments', 'Fragments', 'quill', `${MUSEUM_FRAGMENTS.length}`],
    ];""", """  private viewMuseum(): string {
    const mm = this.museumMod;
    if (!mm) {
      void this.ensureMuseum().then(() => {
        if (this.screen === 'museum') this.renderUI();
      }).catch(() => undefined);
      return `<main class="screen page museum-screen"><div class="page-head"><div><span class="eyebrow">Le Musée de VELUM</span><h1>La salle des choses gardées</h1><p class="soft-note">Ouverture du Musée…</p></div></div></main>`;
    }
    const { CONCEPT_BOOK, MUSEUM_FRAGMENTS, MUSEUM_TRACKS, guardianArtSvg, swatchHtml, worldArtSvg } = mm;
    const ctx = makeContext(this.save);
    const unlockedCos = new Set(this.save.cosmeticsUnlocked);
    const tabs: ['cosmetics' | 'concepts' | 'tracks' | 'achievements' | 'fragments', string, string, string][] = [
      ['cosmetics', 'Cosmétiques', 'palette', `${COSMETICS.length}`],
      ['concepts', 'Carnet de concepts', 'book', `${CONCEPT_BOOK.length}`],
      ['tracks', 'Musiques', 'sound', `${MUSEUM_TRACKS.length}`],
      ['achievements', 'Succès', 'trophy', `${ACHIEVEMENTS.length}`],
      ['fragments', 'Fragments', 'quill', `${MUSEUM_FRAGMENTS.length}`],
    ];""")
rep("guardianArtSvg(Number(c.roman ? ['I', 'II', 'III', 'IV', 'V', 'VI'].indexOf(c.roman) : 0), c.palette[0], c.palette[1])",
    "guardianArtSvg(Number(c.roman ? ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].indexOf(c.roman) : 0), c.palette[0], c.palette[1])")

# viewAtelier lazy guard
rep("""  private viewAtelier(): string {
    if (!this.editorLevel) this.editorLevel = JSON.parse(JSON.stringify(EXAMPLE_LEVELS[0])) as EditorLevel;
    const lv = this.editorLevel;""", """  private viewAtelier(): string {
    const ed = this.editorMod;
    if (!ed) {
      void this.ensureEditor().then(() => {
        if (this.screen === 'atelier') this.renderUI();
      }).catch(() => undefined);
      return `<main class="screen page atelier-screen"><div class="page-head"><div><span class="eyebrow">L'Atelier</span><h1>Crée ton propre seuil</h1><p class="soft-note">Ouverture de l'Atelier…</p></div></div></main>`;
    }
    if (!this.editorLevel) this.editorLevel = JSON.parse(JSON.stringify(ed.EXAMPLE_LEVELS[0])) as EditorLevel;
    const lv = this.editorLevel;""")
rep("    const examplesHtml = EXAMPLE_LEVELS.map((l) => listBtn(l, false)).join('');", "    const examplesHtml = ed.EXAMPLE_LEVELS.map((l) => listBtn(l, false)).join('');")
rep("    const toolsHtml = EDITOR_TOOLS.map(", "    const toolsHtml = ed.EDITOR_TOOLS.map(")
rep("    const trackOpts = EDITOR_TRACKS.map(", "    const trackOpts = ed.EDITOR_TRACKS.map(")
rep("<div class=\"head-stat\"><b>${EXAMPLE_LEVELS.length}</b><span>exemples offerts", "<div class=\"head-stat\"><b>${ed.EXAMPLE_LEVELS.length}</b><span>exemples offerts")
rep("    if (EXAMPLE_LEVELS.some((e) => e.id === lv.id)) return;", "    if (this.editorMod?.EXAMPLE_LEVELS.some((e) => e.id === lv.id)) return;")

# HUD sprint
rep("""          ${s.mode === 'relais' ? `<span class="hud-pill lives" data-hud="lives"></span><span class="hud-pill marathon-pill" data-hud="relais"></span>` : ''}""",
    """          ${s.mode === 'relais' ? `<span class="hud-pill lives" data-hud="lives"></span><span class="hud-pill marathon-pill" data-hud="relais"></span>` : ''}
          ${s.mode === 'sprint' ? `<span class="hud-pill lives" data-hud="lives"></span><span class="hud-pill marathon-pill" data-hud="sprint"></span>` : ''}""")
rep("s.mode !== 'relais' && s.mode !== 'marathon' ? `<button class=\"btn ghost\" data-action=\"to-practice\">", "s.mode !== 'relais' && s.mode !== 'marathon' && s.mode !== 'sprint' ? `<button class=\"btn ghost\" data-action=\"to-practice\">")
rep("""    if (h.lives && s.mode === 'endless') {""", """    if (h.lives && s.mode === 'sprint' && s.sprint) {
      h.lives.innerHTML = `${icon('heart', 12)} 1 vie`;
      h.lives.classList.toggle('low', true);
      const sp = this.ui.querySelector<HTMLElement>('[data-hud="sprint"]');
      if (sp) sp.innerHTML = `${icon('bolt', 12)} Tour ${s.sprint.rounds + 1} · ${s.sprint.index + 1}/${SPRINT_LEVEL_COUNT} · ×${sprintChronoMult(s.sprint.rounds).toFixed(2)}`;
    }
    if (h.lives && s.mode === 'endless') {""")

# about text
rep("Lumen traverse onze mondes d'architecture impossible", "Lumen traverse douze mondes d'architecture impossible")
rep("puis aux Serres de Verre, leurs parois de verre et La Jardinière ; la musique est composée en direct par un synthétiseur Web Audio à partir de 53 partitions originales.",
    "aux Serres de Verre, leurs parois de verre et La Jardinière, puis aux Aiguilles, leurs aiguilles tournantes et Le Carillonneur ; la musique est composée en direct par un synthétiseur Web Audio à partir de 58 partitions originales.")
rep("<div><b>53</b><span>pistes originales synthétisées</span></div>", "<div><b>58</b><span>pistes originales synthétisées</span></div>")
rep("Version 2.5.0 « Le Partage ».", "Version 2.6.0 « Les Aiguilles ».")
open(p, 'w').write(s)

p2 = 'src/ui/menus.ts'
m = open(p2).read()
m = m.replace("import { WORLDS, themeForWorld } from '../game/worlds';", "import { themeForWorld } from '../game/worlds';")
m = m.replace("\nexport type MenuWorld = typeof WORLDS[number];\n", "\n")
open(p2, 'w').write(m)
print('app + menus patched ok')
