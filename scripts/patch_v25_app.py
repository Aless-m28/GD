p='src/ui/app.ts'
s=open(p).read()
def rep(a,b,cnt=1):
    global s
    assert a in s, a[:80]
    s=s.replace(a,b,cnt)

rep("  decodeEditorCode,\n","  decodeDefiCode,\n  decodeEditorCode,\n  encodeDefiCode,\n")
rep("  commitDuo,\n","  commitDefi,\n  commitDuo,\n  commitEcho,\n")
rep("  commitRelais,\n  commitBoss,","  commitRelais,\n  commitShare,\n  commitBoss,")
rep("  Difficulty,\n  DIFFICULTIES,\n  EndlessModifier,","  Difficulty,\n  DIFFICULTIES,\n  ECHO_DELAY_MODE,\n  EndlessModifier,")
rep("type ModesTab = 'daily' | 'endless' | 'timeattack' | 'chrono' | 'mirror' | 'boss' | 'challenge' | 'marathon' | 'duo' | 'epreuve' | 'relais';",
    "type ModesTab = 'daily' | 'endless' | 'timeattack' | 'chrono' | 'mirror' | 'boss' | 'challenge' | 'marathon' | 'duo' | 'epreuve' | 'relais' | 'echo' | 'defi';")
rep("  eyebrow: string;\n  hudTitle: string;\n}","  eyebrow: string;\n  hudTitle: string;\n  /** v2.5 Écho: time of the local best ghost replayed 1.5 s behind Lumen. */\n  echoGhostTime?: number | null;\n  /** v2.5 Défi d'un ami: creator name and score embedded in the VLM3- code. */\n  defi?: { author: string; score: number };\n}")
rep("  private duoLevelId = 'l01';","  private echoLevelId = 'l42';\n  private pendingDefi: { lv: EditorLevel; author: string; score: number } | null = null;\n  private duoLevelId = 'l01';")
rep("""          this.audio.playSfx('unlock');
          this.showToast('Code du niveau généré (copié si autorisé).', 'good', 'download');
        }
        break;
      }
      case 'editor-import': {""","""          commitShare(this.save);
          this.saveManager.save(this.save);
          this.audio.playSfx('unlock');
          this.showToast('Code VLM3- généré et copié (si autorisé).', 'good', 'download');
        }
        break;
      }
      case 'editor-defi': {
        if (!this.editorLevel) this.editorLevel = EXAMPLE_LEVELS[0];
        const ta = document.getElementById('editor-code') as HTMLTextAreaElement | null;
        const code = encodeDefiCode(this.editorLevel, 'Moi', 1500);
        if (ta) {
          ta.value = code;
          ta.select();
        }
        try {
          navigator.clipboard?.writeText(code).catch(() => undefined);
        } catch {
          /* clipboard optional */
        }
        commitShare(this.save);
        this.saveManager.save(this.save);
        this.audio.playSfx('unlock');
        this.showToast('Code défi VLM3- copié : ton ami peut le coller dans « Défi d’un ami ».', 'good', 'flame');
        break;
      }
      case 'editor-import': {""")
rep("          this.showToast('Code VLM2 invalide ou illisible.', 'bad', 'info');","          this.showToast('Code VLM3- ou VLM2- invalide ou illisible.', 'bad', 'info');")
rep("""      case 'relais-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'relais' });
        break;""","""      case 'relais-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'relais' });
        break;
      case 'echo-select':
        if (getLevel(id)) {
          this.echoLevelId = id;
          this.audio.playSfx('ui');
          this.renderUI();
        }
        break;
      case 'echo-start':
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'echo', levelId: this.echoLevelId });
        break;
      case 'defi-start': {
        const ta = document.getElementById('defi-code') as HTMLTextAreaElement | null;
        const parsed = ta ? decodeDefiCode(ta.value) : null;
        if (!parsed) {
          this.showToast('Code VLM3- invalide ou illisible.', 'bad', 'info');
          break;
        }
        this.pendingDefi = { lv: parsed.level, author: parsed.author, score: parsed.score };
        this.audio.playSfx('start');
        await this.startSpec({ mode: 'defi' });
        break;
      }""")
rep("""    } else if (mode === 'epreuve') {
      epreuveSeed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
      epreuveWaves = 24;
      level = buildEpreuve(epreuveSeed, epreuveWaves);
      lives = 1;
      retry = { mode: 'epreuve' };
    }
""","""    } else if (mode === 'epreuve') {
      epreuveSeed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
      epreuveWaves = 24;
      level = buildEpreuve(epreuveSeed, epreuveWaves);
      lives = 1;
      retry = { mode: 'epreuve' };
    } else if (mode === 'echo') {
      level = getLevel(spec.levelId ?? this.echoLevelId);
      if (!level) {
        this.showToast('Niveau introuvable.', 'bad');
        return;
      }
      if (!isLevelUnlocked(this.save, level.index)) {
        this.showToast('Ce seuil est encore scellé : terminez le niveau précédent.', 'bad', 'lock');
        return;
      }
      retry = { mode: 'echo', levelId: level.id };
    } else if (mode === 'defi') {
      if (!this.pendingDefi) {
        this.showToast('Colle d’abord un code défi VLM3- dans « Défi d’un ami ».', 'bad', 'info');
        return;
      }
      level = editorToLevel(this.pendingDefi.lv);
      retry = { mode: 'defi' };
    }
""")
rep("      epreuve: \"L'Épreuve · Arène sans fin\",\n    };","      epreuve: \"L'Épreuve · Arène sans fin\",\n      echo: `Mode Écho · ${WORLDS[level.world].roman} · ${WORLDS[level.world].short}`,\n      defi: `Défi d’un ami · ${this.pendingDefi?.author ?? 'Ami'}`,\n    };")
rep("      epreuve: \"L'Épreuve\",\n    };","      epreuve: \"L'Épreuve\",\n      echo: `${level.name} · écho`,\n      defi: level.name,\n    };")
rep("    const ghost: GhostData | null = this.save.settings.ghost && (mode === 'campaign' || mode === 'timeattack') ? ghostRec : null;",
    "    const ghost: GhostData | null = mode === 'echo' ? ghostRec : this.save.settings.ghost && (mode === 'campaign' || mode === 'timeattack') ? ghostRec : null;")
rep("      eyebrow: eyebrowMap[mode],\n      hudTitle: titleMap[mode],\n    };","      eyebrow: eyebrowMap[mode],\n      hudTitle: titleMap[mode],\n      echoGhostTime: mode === 'echo' ? ghostRec?.time ?? null : undefined,\n      defi: mode === 'defi' && this.pendingDefi ? { author: this.pendingDefi.author, score: this.pendingDefi.score } : undefined,\n    };")
rep("    else if (s.mode === 'relais') this.modesTab = 'relais';\n    this.renderer.setDuoLight(false);","    else if (s.mode === 'relais') this.modesTab = 'relais';\n    else if (s.mode === 'echo') this.modesTab = 'echo';\n    else if (s.mode === 'defi') this.modesTab = 'defi';\n    this.renderer.setDuoLight(false);")
rep("    const ghostPose = s.ghost && this.save.settings.ghost ? ghostPoseAt(s.ghost, st.realTime) : null;",
    "    const ghostPose = s.ghost && (this.save.settings.ghost || s.mode === 'echo') ? ghostPoseAt(s.ghost, st.realTime - (s.mode === 'echo' ? ECHO_DELAY_MODE : 0)) : null;")
rep("""    } else {
      // Practice: no save commit, no statistics.""","""    } else if (s.mode === 'echo') {
      const ghostTime = s.echoGhostTime ?? null;
      const outcome = commitEcho(this.save, st, res, ghostTime);
      sync = outcome.sync;
      newRecord = outcome.beaten;
      improved = outcome.beaten;
      badgeMain = outcome.beaten ? '✓' : '—';
      badgeSub = 'Écho';
      badgeColor = outcome.beaten ? '#8fe3c0' : '#ff8f7a';
      title = outcome.beaten ? 'Fantôme battu' : res.finished ? 'Le fantôme garde l’avance' : 'Écho interrompu';
      cells = [
        { label: 'Temps', value: displayTime(res.time), hint: ghostTime !== null ? `Fantôme : ${displayTime(ghostTime)}` : undefined },
        { label: 'Décalage du fantôme', value: '1,5 s' },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Fragments', value: `${res.shardCount}/3` },
        { label: 'Chutes', value: String(res.deaths) },
        { label: 'Verre brisé', value: String(st.glassBroken) },
      ];
      note = ghostTime !== null
        ? `Mode Écho : ton meilleur essai (${displayTime(ghostTime)}) rejoue en fantôme avec 1,5 s de décalage. Termine devant lui pour débloquer le succès « Plus Fort que Soi ».`
        : "Aucun fantôme local pour ce niveau : termine-le une première fois en campagne pour enregistrer ton meilleur essai.";
      next = { label: 'Retour aux modes', act: 'modes', tab: 'echo' };
    } else if (s.mode === 'defi' && s.defi) {
      const outcome = commitDefi(this.save, st, res, s.defi.score, s.defi.author);
      sync = outcome.sync;
      newRecord = outcome.beaten;
      improved = outcome.beaten;
      badgeMain = outcome.beaten ? '✓' : '—';
      badgeSub = 'Défi';
      badgeColor = outcome.beaten ? '#8fe3c0' : '#ff8f7a';
      title = outcome.beaten ? 'Défi remporté' : res.finished ? 'Le créateur garde l’avance' : 'Défi interrompu';
      cells = [
        { label: 'Ton score', value: displayScore(outcome.score), hint: `Créateur : ${displayScore(outcome.creatorScore)}` },
        { label: 'Écart', value: `${outcome.score - outcome.creatorScore >= 0 ? '+' : '−'}${displayScore(Math.abs(outcome.score - outcome.creatorScore))}` },
        { label: 'Créateur', value: s.defi.author },
        { label: 'Précision rythmique', value: `${res.accuracy} %` },
        { label: 'Temps', value: displayTime(res.time) },
        { label: 'Chutes', value: String(res.deaths) },
      ];
      note = `Défi d’un ami, hors ligne : le niveau complet tient dans le code VLM3- et le score se compare à celui de ${s.defi.author} (${displayScore(s.defi.score)}).`;
      next = { label: 'Retour aux modes', act: 'modes', tab: 'defi' };
    } else {
      // Practice: no save commit, no statistics.""")
rep("if (newRecord && (s.mode === 'campaign' || s.mode === 'timeattack' || s.mode === 'mirror' || s.mode === 'editor' || s.mode === 'marathon' || s.mode === 'epreuve' || s.mode === 'relais')) {",
    "if (newRecord && (s.mode === 'campaign' || s.mode === 'timeattack' || s.mode === 'mirror' || s.mode === 'editor' || s.mode === 'marathon' || s.mode === 'epreuve' || s.mode === 'relais' || s.mode === 'echo' || s.mode === 'defi')) {")
rep("      ['relais', 'Relais', 'bolt'],\n    ];","      ['relais', 'Relais', 'bolt'],\n      ['echo', 'Écho', 'wave'],\n      ['defi', 'Défi d’un ami', 'flame'],\n    ];")
rep("    else if (this.modesTab === 'relais') body = this.viewRelais();\n    else body = this.viewChallenges();","    else if (this.modesTab === 'relais') body = this.viewRelais();\n    else if (this.modesTab === 'echo') body = this.viewEcho();\n    else if (this.modesTab === 'defi') body = this.viewDefi();\n    else body = this.viewChallenges();")
rep("  private viewDuo(): string {","""  private viewEcho(): string {
    const level = getLevel(this.echoLevelId) ?? getLevel('l42') ?? CAMPAIGN_LEVELS[0];
    const ghost = this.save.levels[level.id]?.ghost ?? null;
    const withGhost = CAMPAIGN_LEVELS.filter((l) => Boolean(this.save.levels[l.id]?.ghost));
    const pick = CAMPAIGN_LEVELS.map((l) => {
      const w = themeForWorld(l.world);
      const g = this.save.levels[l.id]?.ghost ?? null;
      return `<button class="duo-pick ${l.id === level.id ? 'active' : ''}" data-action="echo-select" data-id="${l.id}" style="--wa:${w.accent}">
        <span class="dp-num">${String(l.index + 1).padStart(2, '0')}</span>
        <span class="dp-name">${esc(l.name)}${g ? ' · 👻' : ''}</span>
        <small>${w.roman} · ${g ? displayTime(g.time) : 'sans fantôme'}</small>
      </button>`;
    }).join('');
    return `
    <section class="glass mode-panel echo-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('wave', 14)} Mode Écho</span>
          <h2>Rejoue ton meilleur essai… et bats-le</h2>
          <p>Le Mode Écho rejoue le niveau choisi avec le fantôme de ton meilleur essai local, décalé de 1,5 seconde derrière Lumen. Le fantôme suit exactement ta meilleure trace (sauts, chutes comprises). Termine devant lui pour décrocher le succès « Plus Fort que Soi » et des cosmétiques. Tout reste dans ce navigateur, rien n'est envoyé en ligne.</p>
          <div class="mode-facts">
            <span class="chip">${icon('clock', 13)} Fantôme décalé de 1,5 s</span>
            <span class="chip">${icon('map', 13)} ${CAMPAIGN_LEVELS.length} niveaux disponibles</span>
            <span class="chip">${icon('wave', 13)} ${withGhost.length} fantôme(s) enregistré(s)</span>
            <span class="chip">${icon('trophy', 13)} ${this.save.stats.echoWon} victoire(s) en Écho</span>
          </div>
        </div>
        <div class="head-stat"><b>${ghost ? displayTime(ghost.time) : '—'}</b><span>meilleur essai sur ${esc(level.name)}</span></div>
      </div>
      <div class="marathon-cta">
        <button class="btn primary lg" data-action="echo-start">${icon('play', 18)} Lancer le Mode Écho · ${esc(level.name)}</button>
      </div>
      <h3 class="marathon-title">Choisis un niveau</h3>
      <div class="duo-picks">${pick}</div>
    </section>`;
  }

  private viewDefi(): string {
    const st = this.save.stats;
    return `
    <section class="glass mode-panel defi-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('flame', 14)} Défi d’un ami</span>
          <h2>Colle un code VLM3- et compare ton score</h2>
          <p>Un ami t'envoie un code VLM3- (ou un ancien code VLM2-) : il contient le niveau complet, le nom du créateur et son score. Colle-le ci-dessous, joue le niveau, et ton score final se compare à celui du créateur. Aucun serveur, aucun compte : le code suffit, même hors ligne.</p>
          <div class="mode-facts">
            <span class="chip">${icon('quill', 13)} Code VLM3- compressé</span>
            <span class="chip">${icon('flame', 13)} ${st.defisPlayed} défi(s) relevé(s)</span>
            <span class="chip">${icon('trophy', 13)} ${st.defisBeaten} créateur(s) battu(s)</span>
            <span class="chip">${icon('wave', 13)} Hors ligne · sans serveur</span>
          </div>
        </div>
        <div class="head-stat"><b>${st.defisPlayed}</b><span>défis d’amis lancés</span></div>
      </div>
      <label class="editor-field defi-field"><span>Code de défi (VLM3-…)</span>
        <textarea id="defi-code" class="editor-code" rows="4" placeholder="Colle ici le code VLM3- de ton ami…" aria-label="Code défi"></textarea>
      </label>
      <div class="marathon-cta">
        <button class="btn primary lg" data-action="defi-start">${icon('flame', 18)} Relever le défi</button>
        <button class="btn ghost" data-action="nav" data-screen="atelier">${icon('quill', 16)} Créer un code défi dans l’Atelier</button>
      </div>
      <p class="soft-note">Astuce : dans l’Atelier, « Exporter le code » produit un VLM3- court pour partager ton niveau, et « Code défi (VLM3-) » y ajoute ton nom et ton score.</p>
    </section>`;
  }

  private viewDuo(): string {""")
rep("""            <button class="btn ghost" data-action="editor-export">${icon('download', 16)} Exporter le code</button>
            <button class="btn ghost" data-action="editor-import">${icon('upload', 16)} Importer le code</button>""","""            <button class="btn ghost" data-action="editor-export">${icon('download', 16)} Exporter le code</button>
            <button class="btn gold" data-action="editor-defi">${icon('flame', 16)} Code défi (VLM3-)</button>
            <button class="btn ghost" data-action="editor-import">${icon('upload', 16)} Importer le code</button>""")
rep('placeholder="Colle ici un code VLM2-… puis clique sur Importer le code."','placeholder="Colle ici un code VLM3- (ou VLM2-)… puis clique sur Importer le code."')
rep("""<p class="soft-note">Code court : préfixe VLM2- suivi du niveau encodé en base64. Donne-le à un ami : il le colle ici et joue ton niveau à l'identique.</p>""","""<p class="soft-note">Code court compressé VLM3- (les anciens codes VLM2- restent lisibles) : il contient le niveau complet. Donne-le à un ami : il le colle ici ou dans « Défi d'un ami » et joue ton niveau à l'identique, hors ligne.</p>""")
rep("${this.selectedWorld === 5 || this.selectedWorld === 7 || this.selectedWorld === 8 || this.selectedWorld === 9 ? this.bossesCallout() : ''}","${this.selectedWorld === 5 || this.selectedWorld === 7 || this.selectedWorld === 8 || this.selectedWorld === 9 || this.selectedWorld === 10 ? this.bossesCallout() : ''}")
rep("<h2>Les six Gardiens</h2>","<h2>Les sept Gardiens</h2>")
rep("jusqu'à La Baleine des Marées, qui change de couloir et envoie des vagues à esquiver en rythme, au Régisseur Inversé, qui rejoue vos attaques à l'envers, et au Beffroi, dont les cloches de bronze battent la mesure sous Les Fondations.","jusqu'à La Baleine des Marées, qui change de couloir et envoie des vagues à esquiver en rythme, au Régisseur Inversé, qui rejoue vos attaques à l'envers, au Beffroi, dont les cloches de bronze battent la mesure sous Les Fondations, et à La Jardinière, dont les vrilles et les racines défendent les Serres de Verre.")
rep("Gardien ${['I', 'II', 'III', 'IV', 'V'][b.order]}","Gardien ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][b.order]}")
open(p,'w').write(s)

p='src/game/types.ts'
s=open(p).read()
s=s.replace("export const ECHO_DELAY = 1.05;","export const ECHO_DELAY = 1.05;\n/** v2.5 Mode Écho: the best-run ghost replays this many seconds behind Lumen. */\nexport const ECHO_DELAY_MODE = 1.5;")
open(p,'w').write(s)
p='src/game/worlds.ts'
s=open(p).read()
s=s.replace("    | 'serre_verrieres';","    | 'serre_verrieres'\n    | 'serres';")
open(p,'w').write(s)
print("ok")
