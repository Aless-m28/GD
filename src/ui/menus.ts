// v2.6 — menus loaded on demand (Écho, Défi d'un ami, Sprint des aiguilles).
// Kept out of the home bundle so the first screen stays light.

import { icon } from './icons';
import { CAMPAIGN_LEVELS, getLevel } from '../game/levels';
import { themeForWorld } from '../game/worlds';
import { displayTime } from '../game/save';
import type { SaveData } from '../game/save';
import { SPRINT_LEVEL_COUNT, SPRINT_POOL, SPRINT_TOP, sprintChronoMult, sprintTimeLimit } from '../game/sprint';
import { COURSE_FAST_TIME, COURSE_LEVEL_ID, COURSE_TOP, formatGap } from '../game/course';

function esc(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function echoPanel(save: SaveData, echoLevelId: string): string {
  const level = getLevel(echoLevelId) ?? getLevel('l42') ?? CAMPAIGN_LEVELS[0];
  const ghost = save.levels[level.id]?.ghost ?? null;
  const withGhost = CAMPAIGN_LEVELS.filter((l) => Boolean(save.levels[l.id]?.ghost));
  const pick = CAMPAIGN_LEVELS.map((l) => {
    const w = themeForWorld(l.world);
    const g = save.levels[l.id]?.ghost ?? null;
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
            <span class="chip">${icon('trophy', 13)} ${save.stats.echoWon} victoire(s) en Écho</span>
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

export function defiPanel(save: SaveData): string {
  const st = save.stats;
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

export function sprintPanel(save: SaveData): string {
  const sp = save.sprint ?? { runs: [], bestRounds: 0, bestTime: null, completed: false };
  const st = save.stats;
  const pool = SPRINT_POOL.map((id) => getLevel(id)).filter((l): l is NonNullable<typeof l> => Boolean(l));
  const poolHtml = pool
    .map((l) => {
      const w = themeForWorld(l.world);
      return `<div class="ta-row sprint-pool-row" style="--wa:${w.accent}"><span class="ta-num">${String(l.index + 1).padStart(2, '0')}</span><span class="ta-name"><b>${esc(l.name)}</b><small>Monde ${w.roman} · ${esc(w.short)} · ${l.bpm} BPM</small></span><span class="chip mini">${icon('clock', 12)} Base ${displayTime(sprintTimeLimit(l, 0))}</span><span class="ta-rec">${esc(w.roman)} · ${l.difficulty}</span></div>`;
    })
    .join('');
  const rows = sp.runs.length > 0
    ? sp.runs
        .map((r, i) => `<div class="ta-row marathon-row sprint-row"><span class="ta-num">#${i + 1}</span><span class="ta-name"><b>${r.rounds} tour${r.rounds > 1 ? 's' : ''} · ${displayTime(r.time)}</b><small>${r.cleared} niveau(x) franchi(s) · graine ${r.seed} · ${new Date(r.date).toLocaleDateString('fr-FR')}</small></span><span class="chip mini">${icon('bolt', 12)} chrono final ×${sprintChronoMult(r.rounds).toFixed(2)}</span><span class="ta-rec">${i === 0 ? 'Record local' : ''}</span></div>`)
        .join('')
    : '<p class="empty-note">Aucun Sprint terminé pour le moment. Lance-toi : trois niveaux tirés au sort, une seule vie, et un chrono qui se resserre à chaque tour réussi.</p>';
  return `
    <section class="glass mode-panel sprint-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('bolt', 14)} Sprint des aiguilles</span>
          <h2>Trois niveaux tirés au sort, un chrono qui se resserre</h2>
          <p>Le Sprint des aiguilles tire au sort ${SPRINT_LEVEL_COUNT} niveaux des Aiguilles (46 à 49) et les enchaîne sans pause : une seule vie pour tout le sprint, un chrono par niveau qui se resserre de 15 % après chaque tour réussi. Le tour est complet après ${SPRINT_LEVEL_COUNT} niveaux ; le tirage repart ensuite avec une nouvelle graine, et le chrono continue de s'accélérer. Les ${SPRINT_TOP} meilleurs résultats restent dans ce navigateur, hors ligne.</p>
          <div class="mode-facts">
            <span class="chip">${icon('map', 13)} ${SPRINT_LEVEL_COUNT} niveaux tirés au sort</span>
            <span class="chip">${icon('heart', 13)} 1 seule vie</span>
            <span class="chip">${icon('hourglass', 13)} Chrono ×1,15 par tour réussi</span>
            <span class="chip">${icon('trophy', 13)} Top ${SPRINT_TOP} local · hors ligne</span>
          </div>
        </div>
        <div class="head-stat"><b>${sp.bestRounds}</b><span>meilleur tour(s) · ${displayTime(sp.bestTime)} · ${st.sprintRuns} sprint(s)</span></div>
      </div>
      <div class="marathon-cta"><button class="btn primary lg" data-action="sprint-start">${icon('play', 18)} Lancer un Sprint</button></div>
      <h3 class="marathon-title">Les quatre cadrans du tirage</h3>
      <div class="ta-list sprint-pool">${poolHtml}</div>
      <h3 class="marathon-title">Classement local — top ${SPRINT_TOP}</h3>
      <div class="ta-list sprint-runs">${rows}</div>
    </section>`;
}

export function coursePanel(save: SaveData): string {
  const co = save.course ?? { runs: [], bestTime: null, bestGhost: null, completed: false };
  const st = save.stats;
  const level = getLevel(COURSE_LEVEL_ID) ?? CAMPAIGN_LEVELS[0];
  const w = themeForWorld(level.world);
  const rows = co.runs.length > 0
    ? co.runs
        .map((r, i) => `<div class="ta-row marathon-row course-row"><span class="ta-num">#${i + 1}</span><span class="ta-name"><b>${displayTime(r.time)}</b><small>${new Date(r.date).toLocaleDateString('fr-FR')} · ${r.deaths} chute(s) · précision ${r.accuracy} %</small></span><span class="chip mini">${icon('wave', 12)} ${i === 0 ? 'Écho fantôme actuel' : r.time > co.runs[0].time ? formatGap(r.time - co.runs[0].time) : '—'}</span><span class="ta-rec">${i === 0 ? 'Record local' : ''}</span></div>`)
        .join('')
    : '<p class="empty-note">Aucune Course aux échos terminée pour le moment. Lance-toi : ton premier run devient l’écho fantôme du suivant.</p>';
  return `
    <section class="glass mode-panel sprint-panel course-panel">
      <div class="mp-head">
        <div>
          <span class="eyebrow">${icon('wave', 14)} Course aux échos</span>
          <h2>Un niveau, ton meilleur run en écho fantôme, et l’écart en direct</h2>
          <p>La Course aux échos se court sur un seul niveau, « ${esc(level.name)} » (monde ${w.roman} · ${esc(w.short)}). L’écho fantôme de ton meilleur run court avec toi, en temps réel, et l’écart s’affiche en direct dans le HUD. Chaque course terminée entre dans le top ${COURSE_TOP} local ; le meilleur run enregistre son fantôme. Tout reste dans ce navigateur, hors ligne : rien n’est envoyé. Passe sous ${COURSE_FAST_TIME} s pour le succès « Course éclair ».</p>
          <div class="mode-facts">
            <span class="chip">${icon('map', 13)} 1 niveau · ${esc(level.name)} · ${level.bpm} BPM</span>
            <span class="chip">${icon('wave', 13)} Écho fantôme de ton meilleur run</span>
            <span class="chip">${icon('clock', 13)} Écart affiché en temps réel</span>
            <span class="chip">${icon('trophy', 13)} Top ${COURSE_TOP} local · hors ligne</span>
          </div>
        </div>
        <div class="head-stat"><b>${co.bestTime !== null ? displayTime(co.bestTime) : '—'}</b><span>meilleur run · ${st.echoCourseRuns} course(s) · ${co.bestGhost ? 'écho fantôme prêt' : 'sans fantôme'}</span></div>
      </div>
      <div class="marathon-cta"><button class="btn primary lg" data-action="course-start">${icon('play', 18)} Lancer la Course aux échos</button></div>
      <h3 class="marathon-title">Classement local — top ${COURSE_TOP}</h3>
      <div class="ta-list course-runs">${rows}</div>
    </section>`;
}

/** Placeholder shown while an on-demand panel is loading. */
export function loadingPanel(title: string): string {
  return `<section class="glass mode-panel loading-panel"><div class="mp-head"><div><span class="eyebrow">${icon('hourglass', 14)} ${esc(title)}</span><h2>Chargement…</h2><p class="soft-note">Le panneau arrive dans un instant.</p></div></div></section>`;
}

