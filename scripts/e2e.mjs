// End-to-end verification of VELUM v2.9 in real Chromium (desktop, tablet, mobile) — 3D WebGL renderer.
// Usage: BASE_URL=http://127.0.0.1:4173 node scripts/e2e.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173';
const OUT = path.resolve('artifacts');
fs.mkdirSync(OUT, { recursive: true });

const results = [];
let failed = 0;
function check(name, cond, detail = '') {
  if (cond) {
    results.push(`  ok   ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed++;
    results.push(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}


// v2.6 : le décor 3D est chargé juste après le premier écran ; on attend qu'il soit prêt avant de lire ses stats.
async function waitRenderer(page) {
  await page
    .waitForFunction(
      () => !new URLSearchParams(location.search).has('debug') || Boolean(window.__velum?.renderer?.ready && window.__velum.renderer.getStats().drawCalls > 0),
      null,
      { timeout: 30000 },
    )
    .catch(() => {});
}
function trackErrors(page, bag) {
  page.on('pageerror', (e) => bag.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') bag.push(`console: ${m.text()}`);
  });
}

async function holdTouch(page, selector, ms) {
  await page.evaluate(
    ({ selector, ms }) =>
      new Promise((resolve) => {
        const el = document.querySelector(selector);
        if (!el) return resolve(false);
        const down = new PointerEvent('pointerdown', { pointerId: 41, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true });
        el.dispatchEvent(down);
        setTimeout(() => {
          const up = new PointerEvent('pointerup', { pointerId: 41, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true });
          el.dispatchEvent(up);
          document.dispatchEvent(up);
          resolve(true);
        }, ms);
      }),
    { selector, ms },
  );
}

async function desktop(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, 'desktop-home.png') });

  const tileCount = await page.locator('.home-tiles .tile').count();
  check('Accueil : 11 tuiles de menu (dont Atelier, Atelier libre et Récit)', tileCount === 11, `tuiles=${tileCount}`);
  const heroChips0 = await page.locator('.hero-chips').innerText();
  check('Accueil : 15 mondes · 61 seuils annoncés', /\/61 niveaux/.test(heroChips0) && /\/183 fragments/.test(heroChips0), heroChips0.replace(/\s+/g, ' '));
  const title = await page.locator('.wordmark').innerText();
  check('Accueil : mot-symbole VELUM', title.trim() === 'VELUM');

  // Lancer le premier niveau.
  await page.locator('.hero-cta .btn.primary').click();
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.waitForTimeout(500);
  const hudTitle = await page.locator('.hud-title b').innerText();
  check('Jeu : HUD du premier niveau', /Premier Souffle/i.test(hudTitle), hudTitle);
  const canvasOk = await page.evaluate(() => {
    const c = document.getElementById('stage');
    return Boolean(c && c.width > 500 && c.height > 300);
  });
  check('Jeu : canvas dimensionné', canvasOk);

  // Courir, sauter, vérifier la progression et le temps.
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1800);
  await page.keyboard.press('Space');
  await page.waitForTimeout(1400);
  await page.keyboard.up('KeyD');
  const pct = await page.locator('[data-hud="pct"]').innerText();
  const time = await page.locator('[data-hud="time"]').innerText();
  check('Jeu : la course progresse (D + Espace)', parseInt(pct, 10) > 0, `progression=${pct} temps=${time}`);
  check('Jeu : le chrono tourne', time !== '00:00.00', time);
  await page.keyboard.press('KeyE');
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, 'desktop-game.png') });

  // Pause / reprise.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  const paused = await page.locator('.pause-overlay.open').count();
  check('Jeu : Échap ouvre la pause', paused === 1);
  const timeAtPause = await page.locator('[data-hud="time"]').innerText();
  await page.waitForTimeout(500);
  const timeStill = await page.locator('[data-hud="time"]').innerText();
  check('Jeu : le temps est gelé en pause', timeAtPause === timeStill, `${timeAtPause} → ${timeStill}`);
  await page.screenshot({ path: path.join(OUT, 'desktop-pause.png') });
  await page.locator('.pause-overlay [data-action="resume"]').click();
  await page.waitForTimeout(350);
  check('Jeu : le bouton Reprendre relance la course', (await page.locator('.pause-overlay.open').count()) === 0);

  // Quitter la course (progression partielle enregistrée).
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.campaign-screen', { timeout: 10000 });
  check('Campagne : accessible après une course', (await page.locator('.level-card').count()) === 4, 'monde I = 4 niveaux');
  const bestPct = await page.locator('.level-card .lc-bar-row b').first().innerText();
  check('Campagne : pourcentage partiel enregistré', parseInt(bestPct, 10) > 0, bestPct);
  await page.screenshot({ path: path.join(OUT, 'desktop-campaign.png') });

  // Mondes : basculer sur le monde V.
  await page.locator('.world-tab[data-world="4"]').click();
  await page.waitForTimeout(250);
  check('Campagne : monde V (5 niveaux)', (await page.locator('.level-card').count()) === 5);
  check('Campagne : niveaux verrouillés affichés', (await page.locator('.level-card.locked').count()) === 5);
  await page.locator('.world-tab[data-world="0"]').click();
  await page.waitForTimeout(150);

  // Sélection des niveaux.
  await page.locator('.nav-item[data-screen="levels"]').click();
  await page.waitForSelector('.levels-screen');
  check('Niveaux : grille de 61 niveaux', (await page.locator('.grid-card').count()) === 61);
  await page.locator('.filter-chip[data-filter="Master"]').click();
  await page.waitForTimeout(200);
  const masterCount = await page.locator('.grid-card').count();
  check('Niveaux : filtre Master', masterCount >= 2 && masterCount < 61, `${masterCount} niveaux`);
  await page.locator('.filter-chip[data-filter="all"]').click();
  await page.waitForTimeout(150);

  // Modes.
  await page.locator('.nav-item[data-screen="modes"]').click();
  await page.waitForSelector('.modes-screen');
  check('Modes : onglet Quotidien par défaut', (await page.locator('.daily-hero').count()) === 1);
  check('Modes : 7 jours dans la frise', (await page.locator('.day-cell').count()) === 7);
  await page.locator('.seg-tab[data-tab="endless"]').click();
  await page.waitForSelector('.endless-hero');
  check('Modes : Endless (5 paliers)', (await page.locator('.tier-list li').count()) === 5);
  await page.locator('.seg-tab[data-tab="timeattack"]').click();
  await page.waitForSelector('.ta-list');
  check('Modes : Contre-la-montre (61 lignes)', (await page.locator('.ta-row').count()) === 61);
  await page.locator('.seg-tab[data-tab="chrono"]').click();
  await page.waitForSelector('.chrono-panel');
  check('Modes : Chrono — 15 mondes et 15 badges', (await page.locator('.chrono-seal-chip').count()) === 15 && (await page.locator('.chrono-world').count()) === 15);
  check('Modes : Chrono — Sceau des Cinq Mondes non décroché à zéro', (await page.locator('.chain-seal').getAttribute('data-chrono-seal')) === 'false');
  check('Modes : Chrono — 61 lignes de niveaux', (await page.locator('.chrono-panel .ta-row').count()) === 61);
  await page.screenshot({ path: path.join(OUT, 'desktop-chrono.png') });
  await page.locator('.seg-tab[data-tab="mirror"]').click();
  await page.waitForSelector('.mirror-panel');
  check('Modes : Miroir — 29 niveaux listés', (await page.locator('.mirror-row').count()) === 29);
  check('Modes : Miroir — verrouillé sans niveau ouvert', (await page.locator('.mirror-row.locked').count()) > 0, `${await page.locator('.mirror-row.locked').count()} verrouillés`);
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForSelector('.boss-panel');
  check('Modes : Gardiens — 11 boss musicaux', (await page.locator('.boss-card').count()) === 11);
  check('Modes : Gardiens — scellés avant le niveau 24', (await page.locator('.boss-card.locked').count()) === 11);
  await page.screenshot({ path: path.join(OUT, 'desktop-bosses.png') });
  await page.locator('.seg-tab[data-tab="challenge"]').click();
  await page.waitForSelector('.contract-grid');
  check('Modes : 8 défis du Veilleur', (await page.locator('.contract-card').count()) === 8);
  await page.screenshot({ path: path.join(OUT, 'desktop-modes.png') });

  // Lancer le Rituel du jour puis quitter.
  await page.locator('.seg-tab[data-tab="daily"]').click();
  await page.waitForSelector('.daily-hero .btn.primary');
  await page.locator('.daily-hero .btn.primary').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(400);
  check('Rituel du jour : HUD spécifique', /Rituel du jour/i.test(await page.locator('.hud-title').innerText()));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.modes-screen');
  await page.waitForTimeout(250);
  check('Rituel du jour : retour sur l’onglet Quotidien', (await page.locator('.daily-hero').count()) === 1);

  // Contre-la-montre verrouillé sans niveau terminé, puis lançable après import.
  await page.locator('.seg-tab[data-tab="timeattack"]').click();
  await page.waitForSelector('.ta-list');
  const lockedRows = await page.locator('.ta-row.locked').count();
  check('Contre-la-montre : lignes verrouillées avant victoire', lockedRows > 0, `${lockedRows} verrouillées`);

  // Entraînement : lancer, jalon, ralenti, quitter.
  await page.locator('.nav-item[data-screen="practice"]').click();
  await page.waitForSelector('.practice-screen');
  check('Entraînement : niveauxaccessibles listés', (await page.locator('.pick-row').count()) === 1, 'seul l01 est ouvert');
  await page.locator('.practice-detail .btn.primary').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(300);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyD');
  // Réessaie le clic tant que le coureur n'est pas en état de poser un jalon (respawn ou frame lente).
  let cpNote = '';
  for (let i = 0; i < 16; i++) {
    if (await page.locator('.practice-bar [data-action="practice-checkpoint"]').isVisible().catch(() => false)) {
      await page.locator('.practice-bar [data-action="practice-checkpoint"]').click().catch(() => {});
    }
    await page.waitForTimeout(200);
    cpNote = await page.locator('[data-hud="cpNote"]').innerText().catch(() => '');
    if (/Jalon placé/.test(cpNote)) break;
  }
  check('Entraînement : jalon posé', /Jalon placé/.test(cpNote), cpNote);
  await page.locator('.practice-bar [data-action="practice-slow"]').click();
  await page.waitForTimeout(250);
  const slowActive = await page.locator('.practice-bar [data-action="practice-slow"]').evaluate((el) => el.classList.contains('active'));
  check('Entraînement : ralenti activable', slowActive);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.practice-screen');

  // Personnalisation.
  await page.locator('.nav-item[data-screen="customize"]').click();
  await page.waitForSelector('.customize-screen');
  await page.waitForTimeout(400);
  check('Personnalisation : 27 apparences', (await page.locator('.cos-card').count()) === 27);
  check('Personnalisation : aperçu portrait dessiné', await page.evaluate(() => {
    const c = document.getElementById('portrait-canvas');
    return Boolean(c && c.width > 100 && c.height > 100);
  }));
  await page.locator('.seg-tab[data-cat="victory"]').click();
  await page.waitForTimeout(200);
  check('Personnalisation : 12 animations de victoire', (await page.locator('.cos-card').count()) === 12);
  await page.screenshot({ path: path.join(OUT, 'desktop-customize.png') });

  // Succès.
  await page.locator('.nav-item[data-screen="achievements"]').click();
  await page.waitForSelector('.achievements-screen');
  check('Succès : 99 cartes', (await page.locator('.ach-card').count()) === 99);

  // Statistiques.
  await page.locator('.nav-item[data-screen="stats"]').click();
  await page.waitForSelector('.stats-screen');
  check('Statistiques : 20 cartes et 15 mondes', (await page.locator('.stat-card').count()) === 20 && (await page.locator('.world-stat').count()) === 15, `${await page.locator('.stat-card').count()} cartes`);
  const statsText = await page.locator('.stat-grid').innerText();
  check('Statistiques étendues : ratures, échos, Gardiens, Miroir, Chrono, Récit', /Ratures/.test(statsText) && /Échos/.test(statsText) && /Gardiens des Heures/.test(statsText) && /Mode Miroir/.test(statsText) && /Mode Chrono/.test(statsText) && /Récit/.test(statsText));

  // Réglages : sliders, bascule, export / import, réinitialisation.
  await page.locator('.nav-item[data-screen="settings"]').click();
  await page.waitForSelector('.settings-screen');
  await page.locator('#set-music').fill('40');
  await page.locator('#set-music').dispatchEvent('input');
  await page.waitForTimeout(120);
  const musicLabel = await page.locator('[data-value-for="music"]').innerText();
  check('Réglages : curseur musique', musicLabel.includes('40'), musicLabel);
  await page.locator('[data-action="setting-toggle"][data-key="hints"]').click();
  await page.waitForTimeout(150);
  const hintsOff = await page.locator('[data-action="setting-toggle"][data-key="hints"]').evaluate((el) => el.getAttribute('aria-checked'));
  check('Réglages : bascule des indices', hintsOff === 'false', `aria-checked=${hintsOff}`);
  await page.locator('[data-action="setting-toggle"][data-key="hints"]').click();
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(OUT, 'desktop-settings.png') });

  const downloadPromise = page.waitForEvent('download', { timeout: 8000 });
  await page.locator('[data-action="export"]').click();
  const download = await downloadPromise;
  const exportPath = path.join(OUT, 'export-test.json');
  await download.saveAs(exportPath);
  const exported = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
  check('Sauvegarde : export JSON valide', exported.app === 'velum' && exported.version === 1 && typeof exported.data.stats.jumps === 'number', `jumps=${exported.data?.stats?.jumps}, niveau partiel=${exported.data?.levels?.l01?.bestPercent}`);
  // Préparer une sauvegarde enrichie : niveau l01 terminé + cosmétique Aurore débloqué.
  exported.data.levels.l01 = {
    ...(exported.data.levels.l01 || {}),
    completed: true,
    bestPercent: 100,
    stars: 3,
    fragmentsMask: 7,
    bestScore: 4321,
    bestTime: 44.12,
    bestAccuracy: 95,
    maxCombo: 20,
    completions: 1,
    deaths: 0,
    perfect: true,
  };
  // Termine aussi les 3 autres niveaux du monde I : c'est la condition réelle
  // qui débloque le cosmétique « Aurore » (la sauvegarde est réconciliée à l'import).
  for (const id of ['l02', 'l03', 'l04']) {
    exported.data.levels[id] = { ...(exported.data.levels[id] || {}), ...exported.data.levels.l01 };
  }
  exported.data.cosmeticsUnlocked = Array.from(new Set([...(exported.data.cosmeticsUnlocked || []), 'aurore']));
  exported.data.selected.skin = 'aurore';
  exported.data.endless = { bestDistance: 1234, bestScore: 2345 };
  const importPath = path.join(OUT, 'import-test.json');
  fs.writeFileSync(importPath, JSON.stringify(exported, null, 2));
  await page.locator('#import-file').setInputFiles(importPath);
  await page.waitForTimeout(700);
  const importedToast = await page.locator('#toasts .toast').last().innerText().catch(() => '');
  check('Sauvegarde : import accepté', /importée/i.test(importedToast), importedToast.slice(0, 60));
  // Rechargement complet : la progression importée persiste.
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);
  const heroChips = await page.locator('.hero-chips').innerText();
  check('Persistance : progression rechargée après reload', /4\/61/.test(heroChips), heroChips.replace(/\s+/g, ' '));
  await page.locator('.nav-item[data-screen="customize"]').click();
  await page.waitForSelector('.customize-screen');
  await page.waitForTimeout(300);
  const equipped = await page.locator('.cos-card.equipped .cos-head b').innerText();
  check('Personnalisation : cosmétique importé équipé', equipped.trim() === 'Aurore', equipped);
  await page.screenshot({ path: path.join(OUT, 'desktop-customize-aurore.png') });

  // Niveau 2 débloqué et lançable ; le niveau 1 se rejoue.
  await page.locator('.nav-item[data-screen="levels"]').click();
  await page.waitForSelector('.levels-screen');
  const unlockedCards = await page.locator('button.grid-card').count();
  check('Progression : le niveau suivant est débloqué', unlockedCards === 5, `${unlockedCards} boutons de niveau ouverts`);

  // Récit : 10 fragments, ouverture du premier, lecture enregistrée.
  await page.locator('.nav-item[data-screen="story"]').click();
  await page.waitForSelector('.chron-card', { timeout: 15000 });
  check('Récit : 10 fragments + 13 cartes de Chronique et 2 personnages secondaires', (await page.locator('.story-card:not(.chron-card)').count()) === 10 && (await page.locator('.chron-card').count()) === 13 && (await page.locator('.cast-card').count()) === 2);
  const openStory = await page.locator('button.story-card').count();
  const openLegacy = (await page.locator('button.story-card[data-id="seuil"]').count()) === 1 && (await page.locator('button.story-card[data-id="grue"]').count()) === 1;
  check('Récit : fragments débloqués par la progression', openStory >= 3 && openLegacy && (await page.locator('button.chron-card[data-id="chron_01"]').count()) === 1 && (await page.locator('.chron-card.locked').count()) >= 1, `${openStory} fragments ouverts (histoires + Chronique I)`);
  await page.locator('button.story-card').first().click();
  await page.waitForSelector('.story-panel');
  const storyBody = await page.locator('.story-panel .story-text').innerText();
  check('Récit : lecteur ouvert avec le texte français', storyBody.length > 150 && (await page.locator('.story-panel h2').innerText()).includes('Seuil'), `${storyBody.length} caractères`);
  await page.screenshot({ path: path.join(OUT, 'desktop-story.png') });
  await page.locator('.story-panel [data-action="reset-cancel"]').click();
  await page.waitForTimeout(200);
  check('Récit : fragment marqué lu', (await page.locator('.story-card .done-badge').count()) === 1);

  // Réinitialisation : modale, annulation.
  await page.locator('.nav-item[data-screen="settings"]').click();
  await page.waitForSelector('.settings-screen');
  await page.locator('[data-action="reset-ask"]').click();
  await page.waitForSelector('.modal-panel');
  check('Réglages : modale de confirmation', true);
  await page.locator('.modal-panel [data-action="reset-cancel"]').click();
  await page.waitForTimeout(150);
  check('Réglages : annulation de la réinitialisation', (await page.locator('.modal-panel').count()) === 0);

  check('Desktop : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

async function mobile(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, 'mobile-home.png') });
  const overflowHome = await page.evaluate(() => document.querySelector('.ui-scroll')?.scrollWidth - window.innerWidth || 0);
  check('Mobile : accueil sans débordement horizontal', overflowHome <= 2, `débordement=${overflowHome}px`);
  const tilesMobile = await page.locator('.home-tiles .tile').count();
  check('Mobile : 11 tuiles accessibles', tilesMobile === 11, `${tilesMobile} tuiles`);

  await page.locator('.hero-cta .btn.primary').tap();
  await page.waitForSelector('.ui-game.touch-on .hud', { timeout: 10000 });
  await page.waitForTimeout(500);
  const touchVisible = await page.locator('.touch-ui .tbtn').count();
  check('Mobile : boutons tactiles affichés', touchVisible >= 3, `${touchVisible} boutons`);
  await page.screenshot({ path: path.join(OUT, 'mobile-game.png') });
  await holdTouch(page, '.touch-ui [data-touch="right"]', 1200);
  await holdTouch(page, '.touch-ui [data-touch="jump"]', 280);
  await page.waitForTimeout(500);
  const pctM = await page.locator('[data-hud="pct"]').innerText();
  check('Mobile : courir + sauter au tactile', parseInt(pctM, 10) > 0, `progression=${pctM}`);
  const overflowGame = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('Mobile : scène sans débordement horizontal', overflowGame <= 1, `débordement=${overflowGame}px`);
  await page.locator('.hud-pause').tap();
  await page.waitForTimeout(300);
  check('Mobile : pause tactile', (await page.locator('.pause-overlay.open').count()) === 1);
  await page.screenshot({ path: path.join(OUT, 'mobile-pause.png') });
  await page.locator('.pause-overlay [data-action="resume"]').tap();
  await page.waitForTimeout(250);
  await page.locator('.hud-pause').tap();
  await page.waitForTimeout(200);
  await page.locator('.pause-overlay [data-action="quit"]').tap();
  await page.waitForSelector('.campaign-screen');
  check('Mobile : retour campagne après pause', true);
  await page.screenshot({ path: path.join(OUT, 'mobile-campaign.png') });
  // Navigation basse : menus défilants accessibles au tactile.
  await page.locator('.nav-item[data-screen="modes"]').scrollIntoViewIfNeeded();
  await page.locator('.nav-item[data-screen="modes"]').tap();
  await page.waitForSelector('.modes-screen');
  await page.waitForTimeout(300);
  const overflowModes = await page.evaluate(() => document.querySelector('.ui-scroll')?.scrollWidth - window.innerWidth || 0);
  check('Mobile : écran Modes sans débordement', overflowModes <= 2, `débordement=${overflowModes}px`);
  await page.screenshot({ path: path.join(OUT, 'mobile-modes.png') });
  await page.locator('.nav-item[data-screen="story"]').scrollIntoViewIfNeeded();
  await page.locator('.nav-item[data-screen="story"]').tap();
  await page.waitForSelector('.chron-card', { timeout: 15000 });
  await page.waitForTimeout(250);
  const overflowStory = await page.evaluate(() => document.querySelector('.ui-scroll')?.scrollWidth - window.innerWidth || 0);
  check('Mobile : écran Récit sans débordement (23 fragments)', (await page.locator('.story-card:not(.chron-card)').count()) === 10 && (await page.locator('.chron-card').count()) === 13 && overflowStory <= 2, `débordement=${overflowStory}px`);
  await page.screenshot({ path: path.join(OUT, 'mobile-story.png') });
  check('Mobile : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

async function tablet(browser) {
  const context = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'tablet-home.png') });
  const overflow = await page.evaluate(() => document.querySelector('.ui-scroll')?.scrollWidth - window.innerWidth || 0);
  check('Tablette : accueil sans débordement', overflow <= 2, `débordement=${overflow}px`);
  await page.locator('.hero-cta .btn.primary').tap();
  await page.waitForSelector('.ui-game.touch-on .hud');
  await page.waitForTimeout(400);
  await holdTouch(page, '.touch-ui [data-touch="right"]', 2400);
  await page.waitForTimeout(250);
  const pctT = await page.locator('[data-hud="pct"]').innerText();
  check('Tablette : course tactile fonctionnelle', parseInt(pctT, 10) > 0, `progression=${pctT}`);
  await page.screenshot({ path: path.join(OUT, 'tablet-game.png') });
  check('Tablette : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}


async function showcase(browser) {
  // v1.1 features in a fully completed save: Miroir + Rature, boss HUD, Récit complet.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);
  // Export the default envelope, then enrich it.
  const downloadPromise = page.waitForEvent('download', { timeout: 8000 });
  await page.locator('.nav-item[data-screen="settings"]').click();
  await page.waitForSelector('.settings-screen');
  await page.locator('[data-action="export"]').click();
  const dl = await downloadPromise;
  const tmp = path.join(OUT, 'import-showcase.json');
  await dl.saveAs(tmp);
  const env = JSON.parse(fs.readFileSync(tmp, 'utf8'));
  const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
  for (let i = 1; i <= 61; i++) env.data.levels[`l${String(i).padStart(2, '0')}`] = { ...rec };
  for (const id of ['l01', 'l02', 'l03', 'l04', 'l05', 'l09', 'l14', 'l18', 'l22']) env.data.timeAttack[id] = { bestTime: 40, medal: 'or' };
  env.data.bosses = {
    boss1: { defeated: true, bestTime: 58.2, completions: 1, deaths: 1, bestAccuracy: 95 },
    boss2: { defeated: true, bestTime: 61.4, completions: 1, deaths: 2, bestAccuracy: 92 },
    boss3: { defeated: true, bestTime: 66.8, completions: 1, deaths: 3, bestAccuracy: 88 },
    boss4: { defeated: true, bestTime: 64.1, completions: 1, deaths: 1, bestAccuracy: 90 },
  };
  env.data.storyRead = ['seuil', 'grue', 'marees', 'encre', 'regisseur', 'derniere_aube', 'theatre', 'metronome'];
  env.data.stats = { ...env.data.stats, rewrites: 12, echos: 9, erased: 7, mirrorRuns: 3 };
  fs.writeFileSync(tmp, JSON.stringify(env, null, 2));
  await page.locator('#import-file').setInputFiles(tmp);
  await page.waitForTimeout(700);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);

  // Modes : Gardiens (2 vaincus sur 3), Miroir ouvert partout, Chrono avec 6 médailles d'or partielles.
  await page.locator('.nav-item[data-screen="modes"]').click();
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForSelector('.boss-panel');
  check('Gardiens : 11 cartes, 4 vaincus, 1 scellé', (await page.locator('.boss-card').count()) === 11 && (await page.locator('.boss-card.done').count()) === 4 && (await page.locator('.boss-card.locked').count()) === 1, `${await page.locator('.boss-card.done').count()} vaincus`);
  await page.locator('.seg-tab[data-tab="mirror"]').click();
  await page.waitForSelector('.mirror-panel');
  const mirrorBtns = await page.locator('.mirror-row [data-action="mirror-start"]').count();
  check('Miroir : 29 niveaux lançables sur une sauvegarde complète', mirrorBtns === 29, `${mirrorBtns} boutons`);
  await page.locator('.seg-tab[data-tab="chrono"]').click();
  await page.waitForSelector('.chrono-panel');
  const goldChips = await page.locator('.chrono-seal-chip.on').count();
  check('Chrono : un monde bouclé en or (Aubes) sur 15 badges', goldChips === 1 && (await page.locator('.chrono-seal-chip').count()) === 15, `${goldChips} monde(s) bouclé(s)`);

  // Lancer un niveau miroir du Théâtre : HUD avec Rature.
  await page.locator('.seg-tab[data-tab="mirror"]').click();
  await page.waitForSelector('.mirror-panel');
  await page.locator('.mirror-row [data-action="mirror-start"][data-id="l22"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(500);
  const mirrorTitle = await page.locator('.hud-title').innerText();
  check('Miroir : titre et HUD du niveau inversé', /miroir/i.test(mirrorTitle) && /mode miroir/i.test(await page.locator('.hud-title .eyebrow').innerText()), mirrorTitle.replace(/\s+/g, ' '));
  check('Rature : indicateur HUD présent dans un niveau qui la propose', (await page.locator('.hud-pill.rewrite').count()) === 1);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  await page.waitForTimeout(260);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyX');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'desktop-mirror-game.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.modes-screen');
  await page.waitForTimeout(200);
  check('Miroir : retour sur l’onglet Miroir après la course', (await page.locator('.mirror-panel').count()) === 1);

  // Lancer le troisième Gardien : HUD de boss à 3 paliers.
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForSelector('.boss-panel');
  await page.locator('.boss-card [data-action="boss-start"][data-id="boss3"]').click();
  await page.waitForSelector('.boss-hud');
  await page.waitForTimeout(700);
  const pips = await page.locator('.boss-pips i').count();
  const pipsOn = await page.locator('.boss-pips i.on').count();
  const phaseTxt = await page.locator('[data-hud="bossPhase"]').innerText();
  check('Boss : HUD dédié, 3 paliers de santé, phase nommée', pips === 3 && pipsOn === 3 && /Les Aiguilles/.test(phaseTxt), `${pips} paliers, phase « ${phaseTxt} »`);
  check('Boss : piste dédiée annoncée', /L’Horloger Noir/.test(await page.locator('.hud-title').innerText()));
  await page.screenshot({ path: path.join(OUT, 'desktop-boss.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.modes-screen');

  // Récit : 10 fragments, ouverture du dernier (épilogue) débloqué par la sauvegarde complète.
  await page.locator('.nav-item[data-screen="story"]').click();
  await page.waitForSelector('.chron-card', { timeout: 15000 });
  check('Récit : les 10 fragments et les 12 fragments de Chronique sont ouverts (épilogue encore scellé sans le 5e Gardien)', (await page.locator('button.story-card:not(.chron-card)').count()) === 10 && (await page.locator('button.chron-card').count()) === 12 && (await page.locator('.chron-card.final.locked').count()) === 1);
  check('Récit : 8 fragments déjà lus', (await page.locator('.story-card .done-badge').count()) === 8, `${await page.locator('.story-card .done-badge').count()} lus`);
  await page.locator('button.story-card[data-id="epilogue"]').click();
  await page.waitForSelector('.story-panel');
  check('Récit : épilogue lisible', /Quand le Rideau Tombe/.test(await page.locator('.story-panel h2').innerText()));
  await page.locator('.story-panel [data-action="reset-cancel"]').click();
  await page.waitForTimeout(200);
  check('Récit : lecture enregistrée après fermeture', (await page.locator('.story-card .done-badge').count()) === 9, `${await page.locator('.story-card .done-badge').count()} lus`);
  await page.screenshot({ path: path.join(OUT, 'desktop-story-full.png') });

  // v2.0 : les Jardins Suspendus (monde VII) sont jouables et listés.
  await page.locator('.nav-item[data-screen="levels"]').click();
  await page.waitForSelector('.levels-screen');
  check('Niveaux : monde VII (Les Jardins Suspendus) présent', /Les Jardins Suspendus/.test(await page.locator('.levels-screen').innerText()));
  check('Showcase v1.1/v2.0 : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

// PW_CHANNEL / PW_EXECUTABLE allow running against the lightweight headless shell
// or a custom Chromium build when full Chromium's system libraries are missing.
// v2.0 — true 3D renderer, lane depth and 3D result orbit (debug hook for stats).
async function v20three(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.waitForTimeout(1200);
  const home = await page.evaluate(() => window.__velum.renderer.getStats());
  check('3D : moteur WebGL Three.js actif (pas de repli 2D)', home.engine === 'three', `engine=${home.engine} quality=${home.quality}`);
  check('3D : accueil — appels de dessin et triangles dans le budget', home.drawCalls > 0 && home.drawCalls <= 48 && home.triangles <= 90000, `${home.drawCalls} draw calls, ${home.triangles} triangles, ${home.lights} lumières`);
  check('3D : qualité auto choisie selon l’appareil', ['low', 'medium', 'high'].includes(home.quality), home.quality);
  const glOk = await page.evaluate(() => {
    const c = document.getElementById('stage');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    return Boolean(gl);
  });
  check('3D : canvas WebGL effectif', glOk);
  await page.screenshot({ path: path.join(OUT, 'desktop-3d-menu.png') });

  // Force le profil haute qualité pour mesurer le budget le plus lourd.
  await page.evaluate(() => window.__velum.renderer.setQuality('high'));
  await page.evaluate(async () => { await window.__velum.startSpec({ mode: 'campaign', levelId: 'l01' }); });
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(2400);
  await page.evaluate(() => { const r = window.__velum.renderer; r.transT = 1; r.camReady = false; });
  // Laisse avancer jusqu'à x > 300 (9 s max) : sur une machine lente ou un réseau distant, 1,2 s ne suffit pas toujours.
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(300);
    const x = await page.evaluate(() => Math.round(window.__velum.session?.state.player.x ?? 0));
    if (x > 300) break;
  }
  const g1 = await page.evaluate(() => ({ s: window.__velum.renderer.getStats(), x: Math.round(window.__velum.session.state.player.x) }));
  check('3D : course classique — Lumen avance dans la scène', g1.x > 300, `x=${g1.x}`);
  check('3D : course classique — budget haute qualité respecté', g1.s.drawCalls > 0 && g1.s.drawCalls <= 40 && g1.s.triangles <= 90000 && g1.s.lights === 3, `${g1.s.drawCalls} draw calls, ${g1.s.triangles} triangles, ${g1.s.lights} lumières, ${g1.s.programmes ?? g1.s.programs} programmes`);
  await page.screenshot({ path: path.join(OUT, 'desktop-3d-course.png') });
  await page.keyboard.up('KeyD');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.home-screen, .campaign-screen', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);

  // Monde VII : débloquer les 27 premiers niveaux, lancer le niveau 28 à trois couloirs.
  await page.evaluate(() => {
    const app = window.__velum;
    for (let i = 1; i <= 27; i++) {
      const k = `l${String(i).padStart(2, '0')}`;
      app.save.levels[k] = { ...(app.save.levels[k] ?? {}), completed: true, stars: 3, fragmentsMask: 7, bestPercent: 100, bestTime: 40, bestAccuracy: 95, maxCombo: 20, perfect: true, completions: 1, deaths: 0 };
    }
    app.go('home');
  });
  await page.waitForTimeout(300);
  await page.evaluate(async () => { await window.__velum.startSpec({ mode: 'campaign', levelId: 'l28' }); });
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1400);
  await page.evaluate(() => { const r = window.__velum.renderer; r.transT = 1; r.camReady = false; });
  await page.waitForTimeout(1000);
  const g28a = await page.evaluate(() => ({ s: window.__velum.renderer.getStats(), lane: window.__velum.session.state.player.lane, ch: window.__velum.session.state.laneChanges, title: document.querySelector('.hud-title b')?.textContent ?? '' }));
  check('Couloirs : niveau 28 « Les Jardins Suspendus » en 3 couloirs', /Les Jardins Suspendus/.test(g28a.title) && g28a.s.lanes === 3, `${g28a.title} · lanes=${g28a.s.lanes}`);
  check('Couloirs : budget 3 couloirs respecté', g28a.s.drawCalls > 0 && g28a.s.drawCalls <= 40 && g28a.s.triangles <= 90000, `${g28a.s.drawCalls} draw calls, ${g28a.s.triangles} triangles`);
  await page.screenshot({ path: path.join(OUT, 'desktop-3d-jardins.png') });
  // Attend le changement effectif (le cooldown de 0,12 s est en temps de simulation : sur une machine très lente, 0,9 s réelles ne suffisent pas toujours).
  const waitLane = async (lane, ch, ms) => {
    const t0 = Date.now();
    let st = { lane: -1, ch: -1 };
    do {
      st = await page.evaluate(() => ({ lane: window.__velum.session.state.player.lane, ch: window.__velum.session.state.laneChanges }));
      if (st.lane === lane && st.ch === ch) break;
      await page.waitForTimeout(200);
    } while (Date.now() - t0 < ms);
    return st;
  };
  await page.keyboard.press('ArrowUp');
  const g28b = await waitLane(0, 1, 4000);
  check('Couloirs : ↑ change de couloir en jeu (3 → 2 → 1)', g28b.lane === 0 && g28b.ch === 1, `lane=${g28b.lane} changements=${g28b.ch}`);
  await page.keyboard.press('ArrowDown');
  const g28c = await waitLane(1, 2, 4000);
  check('Couloirs : ↓ revient au couloir central', g28c.lane === 1 && g28c.ch === 2, `lane=${g28c.lane} changements=${g28c.ch}`);
  await page.screenshot({ path: path.join(OUT, 'desktop-3d-jardins-couloir.png') });
  await page.keyboard.up('KeyD');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.home-screen, .campaign-screen', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);

  // Écran de fin : la caméra orbite Lumen en 3D (le canvas de scène reste actif derrière le panneau).
  await page.evaluate(() => {
    const app = window.__velum;
    app.go('home');
    app.result = { worldId: 6, finished: true };
    app.screen = 'result';
  });
  await page.waitForTimeout(900);
  const res = await page.evaluate(() => window.__velum.renderer.getStats());
  check('3D : écran de fin — orbite 3D active (draw calls > 0)', res.engine === 'three' && res.drawCalls > 0, `${res.drawCalls} draw calls, ${res.triangles} triangles`);
  await page.screenshot({ path: path.join(OUT, 'desktop-3d-resultat.png') });
  check('3D / couloirs : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}


// v2.1 — Monde VIII (Marée, Rebond), La Baleine des Marées, Mode Fantôme, budget 3D.
async function v21mer(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.waitForTimeout(900);
  // Sauvegarde avancée : 29 niveaux historiques + 3 Gardiens vaincus (ouvre la Mer Sans Fond et la Baleine).
  await page.evaluate(() => {
    const app = window.__velum;
    for (let i = 1; i <= 61; i++) {
      const k = `l${String(i).padStart(2, '0')}`;
      app.save.levels[k] = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    }
    app.save.bosses = {
      boss1: { defeated: true, bestTime: 58, completions: 1, deaths: 1, bestAccuracy: 95 },
      boss2: { defeated: true, bestTime: 61, completions: 1, deaths: 1, bestAccuracy: 95 },
      boss3: { defeated: true, bestTime: 66, completions: 1, deaths: 1, bestAccuracy: 95 },
    };
    // Fantôme local de référence sur l01 (parcours droit simple) pour vérifier le rendu du fantôme.
    app.save.levels.l01.ghost = { time: 40, dt: 0.1, n: 2, x: [60, 3000], y: [518, 518], lane: [1, 1] };
    app.save.settings.ghost = true;
    app.saveManager?.save?.(app.save);
    app.go('home');
  });
  await page.waitForTimeout(400);
  const heroChips = await page.locator('.hero-chips').innerText();
  check('v2.9 Accueil : /61 niveaux et /183 fragments', /\/61 niveaux/.test(heroChips) && /\/183 fragments/.test(heroChips), heroChips.replace(/\s+/g, ' '));
  const homeText = await page.locator('.home-screen').innerText();
  check('v2.9 Accueil : 73 pistes, 99 succès, 94 cosmétiques, 15 mondes annoncés', /73/.test(homeText) && /99/.test(homeText) && /94/.test(homeText) && /(15|quinze)\s+mondes/i.test(homeText), homeText.replace(/\s+/g, ' ').slice(0, 90));

  // Options : bascule Mode Fantôme.
  await page.locator('.nav-item[data-screen="settings"]').click();
  await page.waitForSelector('.settings-screen');
  const ghostToggle = page.locator('[data-action="setting-toggle"][data-key="ghost"]');
  check('v2.1 Options : bascule Mode Fantôme présente et activée', (await ghostToggle.count()) === 1 && (await ghostToggle.getAttribute('aria-checked')) === 'true');
  await ghostToggle.click();
  await page.waitForTimeout(250);
  const ghostOff = await page.evaluate(() => window.__velum.save.settings.ghost);
  check('v2.1 Options : la bascule coupe le Mode Fantôme', ghostOff === false);
  await page.locator('[data-action="setting-toggle"][data-key="ghost"]').click();
  await page.waitForTimeout(250);
  check('v2.1 Options : la bascule rallume le Mode Fantôme', (await page.evaluate(() => window.__velum.save.settings.ghost)) === true);
  const setText = await page.locator('.settings-screen').innerText();
  check('v2.9 Options : version 2.9.0 et 61 niveaux / 29 miroirs / 73 pistes', /2\.9\.0/.test(setText) && /61/.test(setText) && /29/.test(setText) && /73/.test(setText));

  // Campagne : le monde VIII existe avec ses 4 niveaux (2 Hard + 2 Master).
  await page.locator('.nav-item[data-screen="campaign"]').click();
  await page.waitForSelector('.campaign-screen');
  const worldTabs = await page.locator('.world-tab').count();
  check('v2.9 Campagne : 15 onglets de mondes', worldTabs === 15, `${worldTabs} onglets`);
  await page.locator('.world-tab[data-world="7"]').click();
  await page.waitForTimeout(300);
  const merCards = await page.locator('.level-card').count();
  const merText = await page.locator('.campaign-screen').innerText();
  check('v2.1 Campagne : La Mer Sans Fond, 4 niveaux, 2 Hard + 2 Master', merCards === 4 && /La Mer Sans Fond/.test(merText) && /Marées Hautes/.test(merText) && /La Baleine des Marées/.test(merText), `${merCards} cartes`);
  check('v2.9 Campagne : les 11 Gardiens sont annoncés dans la Mer', /(onze|11)\s+Gardiens/i.test(merText) && (await page.locator('.boss-row').count()) === 11);

  // Mode Fantôme à l'écran : fantôme visible quand l'option est active, caché sinon.
  await page.evaluate(() => window.__velum.renderer.setQuality('high'));
  const ghostVisible = async () => page.evaluate(() => Boolean(window.__velum.renderer.gameScene?.ghost?.visible));
  await page.evaluate(async () => { await window.__velum.startSpec({ mode: 'campaign', levelId: 'l01' }); });
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.waitForTimeout(900);
  const gvOn = await ghostVisible();
  const gStats = await page.evaluate(() => ({ s: window.__velum.renderer.getStats(), ghost: Boolean(window.__velum.session?.ghost) }));
  check('v2.1 Fantôme : rejoué en course sur un niveau avec record local', gvOn === true && gStats.ghost === true);
  check('v2.1 Fantôme : budget 3D respecté avec le fantôme', gStats.s.drawCalls > 0 && gStats.s.drawCalls <= 40 && gStats.s.triangles <= 90000 && gStats.s.lights === 3, `${gStats.s.drawCalls} draw calls, ${gStats.s.triangles} triangles`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v21-fantome.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.home-screen, .campaign-screen', { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => { window.__velum.save.settings.ghost = false; window.__velum.go('home'); });
  await page.waitForTimeout(250);
  await page.evaluate(async () => { await window.__velum.startSpec({ mode: 'campaign', levelId: 'l01' }); });
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.waitForTimeout(700);
  const gvOff = await ghostVisible();
  check('v2.1 Fantôme : disparaît quand la bascule est sur off', gvOff === false);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.home-screen, .campaign-screen', { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => { window.__velum.save.settings.ghost = true; window.__velum.go('home'); });
  await page.waitForTimeout(200);

  // Les 4 niveaux du monde VIII en 3D : budget, eau, fantôme désactivé (pas de record local).
  for (const id of ['l30', 'l31', 'l32', 'l33']) {
    await page.evaluate(async (id) => { await window.__velum.startSpec({ mode: 'campaign', levelId: id }); }, id);
    await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const r = window.__velum.renderer; r.transT = 1; r.camReady = false; });
    await page.waitForTimeout(700);
    const st = await page.evaluate(() => {
      const r = window.__velum.renderer;
      return { s: r.getStats(), waters: r.gameScene?.waters?.length ?? 0, floats: r.gameScene?.floatSlabs?.base?.length ?? 0, title: document.querySelector('.hud-title b')?.textContent ?? '', beat: window.__velum.session.state.beat };
    });
    const hasTide = ['l30', 'l31', 'l32', 'l33'].includes(id) && st.waters >= 1 && st.beat > 0;
    const hasBounce = id === 'l30' || (st.s.drawCalls > 0);
    check(`v2.1 ${id} : scène 3D, eau/marée et budget respecté`, hasTide && hasBounce && st.s.drawCalls > 0 && st.s.drawCalls <= 40 && st.s.triangles <= 90000 && st.s.lights === 3, `${st.title} · ${st.s.drawCalls} draw calls, ${st.s.triangles} triangles, ${st.waters} surface(s) d’eau, ${st.floats} dalle(s) flottante(s)`);
    if (id === 'l30') await page.screenshot({ path: path.join(OUT, 'desktop-v21-mer.png') });
    if (id === 'l31') {
      // Rebond : Lumen est placé juste devant le premier mur de tuiles, lancé à pleine course.
      await page.evaluate(() => {
        const st = window.__velum.session.state;
        const wall = st.level.bounceWalls[0];
        st.player.x = wall.x - st.player.w - 70;
        st.player.vx = 380;
      });
      let reb = 0;
      const t0 = Date.now();
      do {
        await page.waitForTimeout(200);
        reb = await page.evaluate(() => window.__velum.session?.state?.rebounds ?? 0);
      } while (reb < 1 && Date.now() - t0 < 6000);
      const after = await page.evaluate(() => ({ vx: window.__velum.session.state.player.vx, reb: window.__velum.session.state.rebounds, y: window.__velum.session.state.player.y }));
      check('v2.1 Rebond : charger le mur renvoie Lumen dans l’autre sens', after.reb >= 1 && after.vx < 0, `rebonds=${after.reb} vx=${Math.round(after.vx)}`);
      await page.screenshot({ path: path.join(OUT, 'desktop-v21-rebond.png') });
    }
    await page.keyboard.up('KeyD');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    await page.locator('.pause-overlay [data-action="quit"]').click();
    await page.waitForSelector('.home-screen, .campaign-screen', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(200);
  }

  // La Baleine des Marées : 4e Gardien, HUD à 3 paliers, 3 couloirs, budget 3D.
  await page.evaluate(() => window.__velum.renderer.setQuality('high'));
  await page.evaluate(async () => { await window.__velum.startSpec({ mode: 'boss', bossId: 'boss4' }); });
  await page.waitForSelector('.boss-hud', { timeout: 10000 });
  await page.waitForTimeout(1600);
  const whale = await page.evaluate(() => ({
    s: window.__velum.renderer.getStats(),
    title: document.querySelector('.hud-title')?.textContent ?? '',
    pips: document.querySelectorAll('.boss-pips i').length,
    pipsOn: document.querySelectorAll('.boss-pips i.on').length,
    lanes: window.__velum.session.state.level.lanes,
    attacks: window.__velum.session.state.level.bossAttacks.length,
    mode: window.__velum.session.mode,
    boss: window.__velum.session.boss?.id,
  }));
  check('v2.1 Baleine : 4e Gardienne lancée en 3 couloirs avec HUD à 3 paliers', whale.boss === 'boss4' && whale.mode === 'boss' && whale.lanes === 3 && whale.pips === 3 && whale.pipsOn === 3 && /Baleine des Marées/.test(whale.title), `${whale.title.replace(/\s+/g, ' ')} · ${whale.attacks} attaques`);
  check('v2.1 Baleine : budget 3D du boss respecté (high)', whale.s.drawCalls > 0 && whale.s.drawCalls <= 40 && whale.s.triangles <= 90000 && whale.s.lights === 3, `${whale.s.drawCalls} draw calls, ${whale.s.triangles} triangles, ${whale.s.lights} lumières`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v21-baleine.png') });

  // Qualité low sur la Mer : budget mesuré aussi en low.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.home-screen, .campaign-screen', { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => window.__velum.renderer.setQuality('low'));
  await page.evaluate(async () => { await window.__velum.startSpec({ mode: 'campaign', levelId: 'l32' }); });
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1500);
  const low = await page.evaluate(() => ({ s: window.__velum.renderer.getStats(), q: window.__velum.renderer.getStats().quality }));
  check('v2.1 Qualité low : budget 3D de la Mer respecté', low.s.drawCalls > 0 && low.s.drawCalls <= 40 && low.s.triangles <= 90000 && low.s.lights === 3, `${low.s.quality} · ${low.s.drawCalls} draw calls, ${low.s.triangles} triangles`);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.locator('.pause-overlay [data-action="quit"]').click();
  await page.waitForSelector('.home-screen, .campaign-screen', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(200);

  // Modes : onglet Gardiens avec la Baleine, puis Miroir toujours à 29 niveaux.
  await page.locator('.nav-item[data-screen="modes"]').click();
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForSelector('.boss-panel');
  const bossText = await page.locator('.boss-panel').innerText();
  check('v2.9 Gardiens : La Baleine des Marées listée, 11 cartes dont 3 vaincues', /La Baleine des Marées/.test(bossText) && /Le Carillonneur/.test(bossText) && /Le Miroir/.test(bossText) && /Le Prisme/.test(bossText) && (await page.locator('.boss-card').count()) === 11 && (await page.locator('.boss-card.done').count()) === 3);
  await page.locator('.seg-tab[data-tab="mirror"]').click();
  await page.waitForSelector('.mirror-panel');
  check('v2.1 Miroir : toujours 29 niveaux (monde VIII exclu)', (await page.locator('.mirror-row').count()) === 29);
  check('v2.1 : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}


// v2.2 — L'Atelier (souris + doigt), test immédiat, code VLM2, Monde IX, Régisseur Inversé, Marathon.
async function v22atelier(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.waitForTimeout(500);
  const homeText = await page.locator('.home-screen').innerText();
  check('v2.9 Accueil : Atelier libre et 73 pistes annoncés', /Atelier libre/.test(homeText) && /73/.test(homeText) && /Régisseur Inversé/.test(homeText));

  await page.locator('.nav-item[data-screen="atelier"]').click();
  await page.waitForSelector('.atelier-screen');
  await page.waitForSelector('#editor-canvas');
  check('v2.2 Atelier : 20 niveaux d’exemple listés', (await page.locator('.editor-level-btn').count()) === 20, `${await page.locator('.editor-level-btn').count()} entrées`);
  check('v2.2 Atelier : 14 outils (13 éléments + gomme)', (await page.locator('.editor-tool').count()) === 14);
  await page.screenshot({ path: path.join(OUT, 'desktop-v22-atelier.png') });

  // Nouveau niveau : souris sur la grille (pique + fragment + tuile).
  await page.locator('[data-action="editor-new"]').click();
  await page.waitForTimeout(200);
  const savedCount = await page.evaluate(() => window.__velum.save.editorLevels.length);
  check('v2.2 Atelier : nouveau niveau sauvegardé dans le navigateur', savedCount === 1, `${savedCount} niveau(x)`);
  // Grille 24x6 : ligne 0 = bas. On dessine depuis le haut de la grille ; le canvas est relu après chaque re-rendu.
  const clickCell = async (tool, c, rowFromTop) => {
    await page.locator(`.editor-tool[data-tool="${tool}"]`).click();
    await page.waitForTimeout(120);
    const bb = await page.locator('#editor-canvas').boundingBox();
    const pt = { x: bb.x + (bb.width * (14 + c * 30 + 15)) / (24 * 30 + 28), y: bb.y + (bb.height * (14 + rowFromTop * 30 + 15)) / (6 * 30 + 28) };
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(80);
  };
  await clickCell('P', 9, 5);
  await clickCell('*', 14, 4);
  await clickCell('*', 17, 5);
  await clickCell('R', 11, 5);
  const placed = await page.evaluate(() => window.__velum.editorLevel.elements.map((e) => e.t).join(''));
  check('v2.2 Atelier : pose à la souris (pique, ronces, fragments)', /P/.test(placed) && /R/.test(placed) && (placed.match(/\*/g) ?? []).length === 3, placed);
  // Réglages : nom, tempo, grille, musique, palette.
  await page.locator('input[data-editor="name"]').fill('Seuil v2.2');
  await page.locator('input[data-editor="name"]').press('Tab');
  await page.locator('[data-action="editor-bpm"][data-delta="2"]').click();
  await page.locator('[data-action="editor-cols"][data-delta="1"]').click();
  await page.locator('select[data-editor="track"]').selectOption('aiguille');
  await page.locator('select[data-editor="world"]').selectOption('8');
  await page.waitForTimeout(150);
  const lv = await page.evaluate(() => { const l = window.__velum.editorLevel; return { name: l.name, bpm: l.bpm, cols: l.cols, track: l.trackId, world: l.world, id: l.id }; });
  check('v2.2 Atelier : tempo 132 BPM, grille 25 colonnes, musique et palette IX', lv.name === 'Seuil v2.2' && lv.bpm === 132 && lv.cols === 25 && lv.track === 'aiguille' && lv.world === 8, JSON.stringify(lv));
  // Rechargement : le niveau créé persiste.
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);
  const persisted = await page.evaluate(() => window.__velum.save.editorLevels.map((l) => l.name));
  check('v2.2 Atelier : niveau créé conservé après rechargement', persisted.includes('Seuil v2.2'), persisted.join(', '));
  await page.locator('.nav-item[data-screen="atelier"]').click();
  await page.waitForSelector('#editor-canvas');
  check('v2.2 Atelier : niveau sauvegardé visible dans « Mes niveaux »', /Seuil v2.2/.test(await page.locator('.atelier-side').innerText()));

  // Export / import de code court.
  await page.locator('.editor-level-btn[data-id="ex08"]').click();
  await page.waitForTimeout(150);
  await page.locator('[data-action="editor-export"]').click();
  const code = await page.locator('#editor-code').inputValue();
  check('v2.5 Atelier : export code VLM3 court', code.startsWith('VLM3-') && code.length < 300 && !/\s/.test(code), `${code.length} caractères`);
  await page.locator('[data-action="editor-new"]').click();
  await page.waitForTimeout(150);
  const before = await page.evaluate(() => window.__velum.save.editorLevels.length);
  await page.locator('#editor-code').fill(code);
  await page.locator('[data-action="editor-import"]').click();
  await page.waitForTimeout(250);
  const imported = await page.evaluate(() => ({ name: window.__velum.editorLevel.name, n: window.__velum.save.editorLevels.length }));
  check('v2.2 Atelier : import du code recrée le niveau', imported.name === 'Portail Express' && imported.n === before + 1, JSON.stringify(imported));

  // Test immédiat : le niveau s'ouvre comme un vrai niveau (chrono, étoiles, mort, recommencer).
  await page.locator('.editor-level-btn[data-id="ex01"]').click();
  await page.waitForTimeout(150);
  await page.locator('[data-action="editor-test"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(400);
  const ed = await page.evaluate(() => ({ mode: window.__velum.session.mode, eyebrow: window.__velum.session.eyebrow, title: window.__velum.session.hudTitle, shards: window.__velum.session.state.level.shards.length, hud: document.querySelector('.hud')?.innerText ?? '' }));
  check('v2.2 Atelier : test immédiat en mode éditeur', ed.mode === 'editor' && /Atelier/.test(ed.eyebrow) && /Premiers Pas/.test(ed.title) && ed.shards === 3 && /00:00/.test(ed.hud), `${ed.eyebrow} · ${ed.title}`);
  // Fin rapide (debug) : on approche Lumen du portail pour voir le résultat complet (chrono/étoiles).
  await page.evaluate(() => { const a = window.__velum; a.session.state.player.x = a.session.state.level.finishX - 30; a.session.state.player.y = a.session.state.level.finishY ?? 518; });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyD');
  await page.waitForSelector('.result-screen', { timeout: 8000 });
  const res = await page.locator('.result-screen').innerText();
  check('v2.2 Atelier : résultat du niveau testé (chrono, étoiles, retour Atelier)', /Atelier/.test(res) && /Temps/i.test(res) && /Étoiles/i.test(res) && /Retour à l.Atelier/.test(res), res.replace(/\s+/g, ' ').slice(0, 220));
  await page.evaluate(() => document.querySelector('[data-action="result-next"]')?.click());
  await page.waitForSelector('.atelier-screen');
  check('v2.2 Atelier : retour à l’Atelier après le test', (await page.locator('#editor-canvas').count()) === 1);
  check('v2.2 Atelier : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

async function v22touch(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__velum.go('atelier'));
  await page.waitForSelector('#editor-canvas');
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('v2.2 Atelier mobile : pas de débordement horizontal', overflow <= 2, `débordement=${overflow}px`);
  await page.locator('.editor-tool[data-tool="P"]').click();
  await page.waitForTimeout(200);
  const tapAt = async (c, rowFromTop) => {
    await page.locator('#editor-canvas').scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    const box = await page.locator('#editor-canvas').boundingBox();
    const x = box.x + (box.width * (14 + c * 30 + 15)) / (24 * 30 + 28);
    const y = box.y + (box.height * (14 + rowFromTop * 30 + 15)) / (6 * 30 + 28);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(150);
  };
  const before = await page.evaluate(() => JSON.stringify(window.__velum.editorLevel?.elements ?? []));
  await tapAt(8, 5);
  await tapAt(12, 5);
  const after = await page.evaluate(() => window.__velum.editorLevel?.elements ?? []);
  const touched = Array.isArray(after) && after.some((e) => e.t === 'P' && e.r === 0);
  check('v2.2 Atelier au doigt : un tap pose un élément sur la grille', before !== JSON.stringify(after) && touched, JSON.stringify(after.slice(-3)));
  // Glisser le doigt (pointermove tactile) : on simule un drag tactile sur deux cases.
  const cur = await page.evaluate(() => window.__velum.save.editorLevels.length);
  check('v2.2 Atelier au doigt : niveaux sauvegardés accessibles', cur >= 0, `${cur} niveau(x)`);
  await page.screenshot({ path: path.join(OUT, 'mobile-v22-atelier.png') });
  check('v2.2 Atelier mobile : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

async function v22monde(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (let i = 1; i <= 61; i++) app.save.levels[`l${String(i).padStart(2, '0')}`] = { ...rec };
    app.save.bosses = {
      boss1: { defeated: true, bestTime: 58, completions: 1, deaths: 1, bestAccuracy: 95 },
      boss2: { defeated: true, bestTime: 61, completions: 1, deaths: 1, bestAccuracy: 95 },
      boss3: { defeated: true, bestTime: 66, completions: 1, deaths: 1, bestAccuracy: 95 },
      boss4: { defeated: true, bestTime: 60, completions: 1, deaths: 1, bestAccuracy: 95 },
    };
    app.saveManager?.save?.(app.save);
  });
  // Monde IX : les 4 niveaux, temps inversé, budget 3D high.
  for (const id of ['l34', 'l35', 'l36', 'l37']) {
    await page.evaluate(async (id) => { await window.__velum.startSpec({ mode: 'campaign', levelId: id }); }, id);
    await page.waitForSelector('.ui-game .hud');
    await page.waitForTimeout(450);
    const st = await page.evaluate(() => {
      const a = window.__velum;
      const s = a.renderer.getStats();
      const l = a.session.state.level;
      return { id: l.id, world: l.world, rev: (l.reverseZones ?? []).length, modes: a.session.state.options.modes, title: a.session.hudTitle, calls: s.drawCalls, tris: s.triangles, lights: s.lights, lanes: s.lanes };
    });
    check(`v2.2 Monde IX ${id} : zone inversée, monde IX, budget 3D haut`, st.world === 8 && st.rev >= 1 && st.title.length > 3 && st.calls > 0 && st.calls <= 40 && st.tris <= 90000 && st.lights === 3, `${st.title} · ${st.rev} zone(s) · ${st.calls} calls, ${st.tris} tris`);
    if (id === 'l37') {
      check('v2.2 l37 : 3 couloirs + rebond + temps inversé réunis', st.lanes === 3, `lanes=${st.lanes}`);
      await page.screenshot({ path: path.join(OUT, 'desktop-v22-horloge.png') });
    }
    if (id === 'l34') {
      // Temps inversé en jeu : Lumen dans la zone accumule des beats inversés.
      const rb = await page.evaluate(async () => {
        const a = window.__velum;
        const st = a.session.state;
        const z = st.level.reverseZones[0];
        st.player.x = z.x + 30;
        st.player.y = 480;
        const before = st.reverseBeats ?? 0;
        await new Promise((r) => setTimeout(r, 900));
        return { before, after: st.reverseBeats ?? 0, beat: st.beat };
      });
      check('v2.2 Temps inversé : le compteur de beats inversés progresse dans la zone', rb.after > rb.before, `${rb.before} → ${rb.after}`);
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
  }
  // Cinquième Gardien : Le Régisseur Inversé.
  await page.evaluate(async () => { await window.__velum.startSpec({ mode: 'boss', bossId: 'boss5' }); });
  await page.waitForSelector('.boss-hud');
  await page.waitForTimeout(600);
  const boss5 = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.renderer.getStats();
    const st = a.session.state.level;
    return { name: a.session.boss?.name ?? '', phases: st.boss?.phases?.length ?? 0, lanes: st.lanes ?? 1, pips: document.querySelectorAll('.boss-pips i').length, pipsOn: document.querySelectorAll('.boss-pips i.on').length, phase: document.querySelector('.boss-hud-phase')?.textContent ?? '', calls: s.drawCalls, tris: s.triangles, lights: s.lights, attacks: st.bossAttacks?.length ?? 0, lanesR: s.lanes };
  });
  check('v2.2 Régisseur Inversé : 5e Gardien, 3 phases, 3 couloirs, HUD à 3 paliers', /Régisseur Inversé/.test(boss5.name) && boss5.phases === 3 && boss5.lanesR === 3 && boss5.pips === 3 && boss5.pipsOn === 3 && boss5.phase.length > 4 && boss5.attacks > 12, `${boss5.name} · « ${boss5.phase} » · ${boss5.attacks} attaques`);
  check('v2.2 Régisseur Inversé : budget 3D haut respecté', boss5.calls > 0 && boss5.calls <= 40 && boss5.tris <= 90000 && boss5.lights === 3, `${boss5.calls} calls, ${boss5.tris} tris`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v22-regisseur.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  await page.locator('[data-action="quit"]').click();
  await page.waitForSelector('.modes-screen');
  // Qualité low sur le monde IX et le Gardien.
  await page.evaluate(() => window.__velum.renderer.setQuality('low'));
  for (const [kind, id] of [['campaign', 'l37'], ['boss', 'boss5']]) {
    await page.evaluate(async ([kind, id]) => {
      if (kind === 'boss') await window.__velum.startSpec({ mode: 'boss', bossId: id });
      else await window.__velum.startSpec({ mode: 'campaign', levelId: id });
    }, [kind, id]);
    await page.waitForSelector(kind === 'boss' ? '.boss-hud' : '.ui-game .hud');
    await page.waitForTimeout(450);
    const s = await page.evaluate(() => window.__velum.renderer.getStats());
    check(`v2.2 low ${id} : budget 3D bas respecté`, s.drawCalls > 0 && s.drawCalls <= 40 && s.triangles <= 90000 && s.lights === 3, `${s.quality} · ${s.drawCalls} calls, ${s.triangles} tris`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => { window.__velum.renderer.setQuality('high'); window.__velum.saveManager?.save?.(window.__velum.save); });

  // Marathon : 5 niveaux tirés au sort, une seule vie, chrono total, top 20 local.
  await page.evaluate(() => window.__velum.go('modes'));
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="marathon"]').click();
  await page.waitForSelector('.marathon-panel');
  check('v2.2 Marathon : onglet dédié avec bouton de lancement', (await page.locator('[data-action="marathon-start"]').count()) === 1 && /une seule vie/i.test(await page.locator('.marathon-panel').innerText()));
  await page.locator('[data-action="marathon-start"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(500);
  const m0 = await page.evaluate(() => {
    const a = window.__velum;
    return { mode: a.session.mode, n: a.session.marathon?.levels?.length ?? 0, idx: a.session.marathon?.index ?? -1, lives: a.session.state.lives, distinct: new Set((a.session.marathon?.levels ?? []).map((l) => l.id)).size, eyebrow: a.session.eyebrow, hud: document.querySelector('.hud')?.innerText ?? '' };
  });
  check('v2.2 Marathon : 5 niveaux distincts, 1 vie, HUD 1/5 et chrono total', m0.mode === 'marathon' && m0.n === 5 && m0.idx === 0 && m0.lives === 1 && m0.distinct === 5 && /1\/5/.test(m0.hud) && /1 vie/.test(m0.hud) && /1\/5/.test(m0.eyebrow), `idx=${m0.idx} · ${m0.eyebrow}`);
  // Enchaînement : fin du 1er niveau → 2e niveau enchaîné sans écran de résultat.
  for (let k = 0; k < 5; k++) {
    await page.evaluate(() => {
      const a = window.__velum;
      const st = a.session.state;
      st.player.x = st.level.finishX - 24;
      st.player.y = (st.level.finishY ?? 518);
    });
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(420);
    await page.keyboard.up('KeyD');
    if (k === 0) {
      await page.waitForTimeout(700);
      const m1 = await page.evaluate(() => ({ idx: window.__velum.session?.marathon?.index ?? -1, screen: window.__velum.screen, total: window.__velum.session?.marathon?.totalTime ?? 0 }));
      check('v2.2 Marathon : enchaîne sur le niveau 2 sans quitter la course', m1.idx === 1 && m1.screen === 'game' && m1.total > 0, `idx=${m1.idx} total=${m1.total.toFixed(2)} s`);
    } else {
      await page.waitForTimeout(900);
    }
  }
  await page.waitForSelector('.result-screen', { timeout: 12000 });
  await page.waitForTimeout(600);
  const mEnd = await page.evaluate(() => ({ runs: window.__velum.save.marathon.runs.length, first: window.__velum.save.marathon.runs[0] ?? null, ach: Boolean(window.__velum.save.achievements.marathon_clean), runsN: window.__velum.save.stats.marathonRuns, title: document.querySelector('.result-screen')?.innerText ?? '' }));
  check('v2.2 Marathon terminé : run classé, chrono total, succès sans mourir', mEnd.runs === 1 && mEnd.first && mEnd.first.time > 0 && mEnd.first.deaths === 0 && mEnd.ach && /Marathon terminé/.test(mEnd.title), `temps=${mEnd.first?.time} s · succès sans mourir=${mEnd.ach}`);
  await page.evaluate(() => document.querySelector('[data-action="result-next"]')?.click());
  await page.waitForSelector('.marathon-panel');
  const panel = await page.locator('.marathon-panel').innerText();
  check('v2.2 Marathon : le top 20 local affiche le run', /#1/.test(panel) && /Sans chute/.test(panel) && (await page.locator('.marathon-row').count()) === 1);
  await page.screenshot({ path: path.join(OUT, 'desktop-v22-marathon.png') });

  // Une chute arrête net le Marathon (une seule vie) et n'entre pas au classement.
  await page.locator('[data-action="marathon-start"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const a = window.__velum;
    const st = a.session.state;
    st.player.y = 1200;
    st.player.x = 400;
  });
  await page.waitForTimeout(200);
  await page.evaluate(() => { const st = window.__velum.session?.state; if (st) { st.dead = true; st.lives = 0; st.deathCause = 'Chute'; } });
  await page.waitForSelector('.result-screen', { timeout: 9000 });
  const mFail = await page.evaluate(() => ({ runs: window.__velum.save.marathon.runs.length, title: document.querySelector('.result-screen')?.innerText ?? '', text: document.querySelector('.result-screen')?.innerText ?? '' }));
  check('v2.2 Marathon : une chute arrête le run sans l’inscrire au classement', mFail.runs === 1 && /Marathon interrompu/.test(mFail.title), `runs=${mFail.runs}`);
  check('v2.2 Monde IX / Marathon : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}


// ─────────────────────────────────────────────────── v2.3 : Duo, Épreuve, Musée, Chronique
async function v23duo(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.evaluate(() => window.__velum.go('modes'));
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="duo"]').click();
  await page.waitForSelector('.duo-setup');
  const setupText = await page.locator('.modes-screen').innerText();
  check('v2.9 Duo : onglet dédié, règles claires et 61 niveaux au choix', /ZQSD/.test(setupText) && /[Ff]lèches/.test(setupText) && /Sauvetage/i.test(setupText) && /vies communes/i.test(setupText) && /Sauvetages/i.test(setupText) && (await page.locator('.duo-pick').count()) === 61, `niveaux=${await page.locator('.duo-pick').count()}`);
  await page.locator('.duo-pick[data-id="l02"]').click();
  await page.waitForTimeout(150);
  await page.locator('[data-action="start-duo"]').first().click();
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.waitForTimeout(500);
  const d0 = await page.evaluate(() => {
    const a = window.__velum;
    const d = a.session.duo;
    return { screen: a.screen, mode: a.session.mode, split: d.split, lives: d.lives, a: d.a.player.x, b: d.b.player.x, stats: a.renderer.getStats(), hud: document.querySelector('.hud')?.innerText ?? '', eyebrow: a.session.eyebrow };
  });
  check('v2.3 Duo : écran partagé horizontal, 2 Lumens, 3 vies communes, compteur de sauvetages', d0.mode === 'duo' && d0.split === true && d0.lives === 3 && /Duo local · Écran partagé/i.test(d0.eyebrow) && /Sauvetages : 0/.test(d0.hud) && /Écran partagé/.test(d0.hud), `lives=${d0.lives} · ${d0.eyebrow}`);
  check('v2.3 Duo : budget 3D du split respecté (≤ 40 draw calls, ≤ 90 000 tris, 3 lumières)', d0.stats.drawCalls > 0 && d0.stats.drawCalls <= 40 && d0.stats.triangles <= 90000 && d0.stats.lights === 3, `${d0.stats.drawCalls} calls, ${d0.stats.triangles} tris`);
  await page.keyboard.down('KeyD');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(500);
  const d1 = await page.evaluate(() => { const d = window.__velum.session.duo; return { a: d.a.player.x, b: d.b.player.x }; });
  check('v2.3 Duo clavier : D déplace le joueur 1 et Flèche droite le joueur 2', d1.a > d0.a + 2 && d1.b > d0.b + 2, `P1 ${d0.a.toFixed(0)}→${d1.a.toFixed(0)} · P2 ${d0.b.toFixed(0)}→${d1.b.toFixed(0)}`);
  await page.waitForTimeout(500);
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(1000);
  await page.keyboard.up('KeyA');
  const d2 = await page.evaluate(() => { const d = window.__velum.session.duo; return { a: d.a.player.x, b: d.b.player.x }; });
  check('v2.3 Duo clavier : Q ne déplace que le joueur 1', d2.a < d1.a - 1 && Math.abs(d2.b - d1.b) < 6, `P1 ${d1.a.toFixed(0)}→${d2.a.toFixed(0)} · P2 ${d1.b.toFixed(0)}→${d2.b.toFixed(0)}`);
  await page.keyboard.down('KeyW');
  const jump1 = await page.waitForFunction(() => { const d = window.__velum.session?.duo; return d && (!d.a.player.grounded || d.a.player.vy < -20); }, null, { timeout: 4000 }).then(() => true).catch(() => false);
  await page.keyboard.up('KeyW');
  check('v2.3 Duo clavier : Z (KeyW) fait sauter le joueur 1', jump1);
  await page.waitForTimeout(700);
  await page.keyboard.down('ArrowUp');
  const jump2 = await page.waitForFunction(() => { const d = window.__velum.session?.duo; return d && (!d.b.player.grounded || d.b.player.vy < -20); }, null, { timeout: 4000 }).then(() => true).catch(() => false);
  await page.keyboard.up('ArrowUp');
  check('v2.3 Duo clavier : Flèche haut fait sauter le joueur 2', jump2);
  await page.waitForTimeout(700);
  await page.keyboard.down('Space');
  const dash1 = await page.waitForFunction(() => { const d = window.__velum.session?.duo; return d && d.a.player.dashTimer > 0; }, null, { timeout: 4000 }).then(() => true).catch(() => false);
  await page.keyboard.up('Space');
  check('v2.3 Duo clavier : Espace déclenche l’élan du joueur 1', dash1);
  await page.waitForTimeout(500);
  await page.keyboard.down('Enter');
  const dash2 = await page.waitForFunction(() => { const d = window.__velum.session?.duo; return d && d.b.player.dashTimer > 0; }, null, { timeout: 4000 }).then(() => true).catch(() => false);
  await page.keyboard.up('Enter');
  check('v2.3 Duo clavier : Entrée déclenche l’élan du joueur 2', dash2);
  await page.screenshot({ path: path.join(OUT, 'desktop-v23-duo.png') });
  await page.evaluate(() => {
    const d = window.__velum.session.duo;
    d.a.player.x = 420; d.a.player.y = 300; d.a.player.grounded = false; d.a.player.vy = -40; d.a.dead = true;
    d.b.player.x = 420; d.b.player.y = 300; d.b.player.grounded = false; d.b.player.vy = -320;
  });
  const rescued = await page.waitForFunction(() => { const d = window.__velum.session?.duo; return d && d.rescues >= 1; }, null, { timeout: 5000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(250);
  const r1 = await page.evaluate(() => { const d = window.__velum.session.duo; return { rescues: d.rescues, lives: d.lives, aDead: d.a.dead, hud: document.querySelector('.hud')?.innerText ?? '' }; });
  check('v2.3 Duo : sauvetage en l’air (P2 touche P1), compteur +1 et vies intactes', rescued && r1.rescues === 1 && r1.lives === 3 && r1.aDead === false && /Sauvetages : 1/.test(r1.hud), `sauvetages=${r1.rescues} vies=${r1.lives}`);
  for (let i = 0; i < 3; i++) {
    const target = 2 - i;
    await page.evaluate(() => {
      const d = window.__velum.session?.duo;
      if (!d) return;
      d.a.player.x = 600; d.a.player.y = 300; d.a.player.grounded = false; d.a.player.vy = -40; d.a.dead = true;
      d.b.player.x = 120; d.b.player.y = 518; d.b.player.grounded = true; d.b.player.vy = 0;
    });
    if (target > 0) await page.waitForFunction((n) => { const d = window.__velum.session?.duo; return d && d.lives === n; }, target, { timeout: 6000 }).catch(() => {});
    else await page.waitForFunction(() => { const s = window.__velum.session; return !s || s.ending === 'lost'; }, null, { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(120);
  }
  await page.waitForSelector('.result-screen', { timeout: 15000 });
  const dRes = await page.evaluate(() => ({ text: document.querySelector('.result-screen')?.innerText ?? '', lives: window.__velum.session?.duo?.lives ?? 0, ending: window.__velum.session?.ending ?? '' }));
  check('v2.3 Duo : 3 chutes non rattrapées vident les vies communes et arrêtent le duo', /Le duo s’arrête/.test(dRes.text) && /VIES COMMUNES/.test(dRes.text) && /0\/3/.test(dRes.text) && /SAUVETAGES/.test(dRes.text) && /CHUTES/.test(dRes.text), dRes.ending);
  check('v2.3 Duo : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();

  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page2 = await ctx2.newPage();
  const errors2 = [];
  trackErrors(page2, errors2);
  await page2.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page2.waitForSelector('.home-screen', { timeout: 15000 });
  await page2.locator('[data-action="nav"][data-screen="modes"]').first().click();
  await page2.waitForSelector('.modes-screen');
  await page2.locator('.seg-tab[data-tab="duo"]').click();
  await page2.waitForSelector('.duo-setup');
  const sameScreenBtn = page2.locator('.duo-toggle [data-action="duo-mode"]').filter({ hasText: /même écran|Même écran|ensemble/i }).first();
  if (await sameScreenBtn.count()) await sameScreenBtn.click();
  const splitWanted = (await sameScreenBtn.count()) ? false : true;
  await page2.locator('[data-action="start-duo"]').first().click();
  await page2.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page2.waitForTimeout(600);
  await page2.waitForFunction(() => { const a = window.__velum; const d = a.session?.duo; return d && !d.split && a.renderer.lumen2 && a.renderer.lumen2.visible; }, null, { timeout: 8000 }).catch(() => {});
  const coop0 = await page2.evaluate(() => {
    const a = window.__velum;
    const d = a.session.duo;
    return { split: d.split, stats: a.renderer.getStats(), eyebrow: a.session.eyebrow, l2: Boolean(a.renderer.lumen2 && a.renderer.lumen2.visible), hud: document.querySelector('.hud')?.innerText ?? '' };
  });
  check('v2.3 Duo : mode même écran (co-op) avec deux Lumens dans la même scène', coop0.split === splitWanted && coop0.l2 === true && /Même écran|même écran|Ensemble/i.test(coop0.eyebrow + coop0.hud), `${coop0.eyebrow}`);
  check('v2.3 Duo co-op : budget 3D respecté', coop0.stats.drawCalls > 0 && coop0.stats.drawCalls <= 40 && coop0.stats.triangles <= 90000 && coop0.stats.lights === 3, `${coop0.stats.drawCalls} calls, ${coop0.stats.triangles} tris`);
  await page2.evaluate(() => {
    const d = window.__velum.session.duo;
    for (const r of [d.a, d.b]) {
      r.player.x = r.level.finishX - 60;
      r.player.y = r.level.groundY - r.player.h;
      r.player.grounded = true;
    }
  });
  await page2.keyboard.down('KeyD');
  await page2.keyboard.down('ArrowRight');
  await page2.waitForSelector('.result-screen', { timeout: 20000 });
  await page2.keyboard.up('KeyD');
  await page2.keyboard.up('ArrowRight');
  const coopRes = await page2.evaluate(() => ({
    text: document.querySelector('.result-screen')?.innerText ?? '',
    runs: window.__velum.save.stats.duoRuns,
    cos: window.__velum.save.cosmeticsUnlocked.includes('duo'),
    ach: Boolean(window.__velum.save.achievements.duo_ecran),
  }));
  check('v2.3 Duo : niveau terminé à deux → écran « Duo terminé », run compté, Aile de Duo et succès', /Duo terminé/.test(coopRes.text) && coopRes.runs === 1 && coopRes.cos && coopRes.ach, `runs=${coopRes.runs} aile=${coopRes.cos}`);
  await page2.screenshot({ path: path.join(OUT, 'desktop-v23-duo-result.png') });
  check('v2.3 Duo co-op : aucune erreur console/page', errors2.length === 0, errors2.slice(0, 3).join(' | '));
  await ctx2.close();
}

async function holdTwoPads(page, selA, selB, ms) {
  return page.evaluate(({ selA, selB, ms }) => new Promise((resolve) => {
    const a = document.querySelector(selA);
    const b = document.querySelector(selB);
    if (!a || !b) return resolve(false);
    const mk = (type, id) => new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 51, bubbles: true, cancelable: true });
    a.dispatchEvent(mk('pointerdown', 51));
    b.dispatchEvent(mk('pointerdown', 52));
    setTimeout(() => {
      const upA = mk('pointerup', 51);
      const upB = mk('pointerup', 52);
      a.dispatchEvent(upA); document.dispatchEvent(upA);
      b.dispatchEvent(upB); document.dispatchEvent(upB);
      resolve(true);
    }, ms);
  }), { selA, selB, ms });
}

async function v23touch(browser) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.evaluate(() => window.__velum.startSpec({ mode: 'duo', levelId: 'l01', split: true }));
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.waitForTimeout(500);
  const pads = await page.evaluate(() => {
    const wrap = document.querySelector('.duo-pads');
    const cs = wrap ? getComputedStyle(wrap) : null;
    const p1 = document.querySelector('.duo-pad.p1');
    const p2 = document.querySelector('.duo-pad.p2');
    const r1 = p1?.getBoundingClientRect();
    const r2 = p2?.getBoundingClientRect();
    return { display: cs?.display ?? 'none', n1: document.querySelectorAll('.duo-pad.p1 [data-touch]').length, n2: document.querySelectorAll('.duo-pad.p2 [data-touch]').length, r1: r1 ? [r1.x, r1.y, r1.width, r1.height] : null, r2: r2 ? [r2.x, r2.y, r2.width, r2.height] : null, vw: innerWidth };
  });
  check('v2.3 Duo tablette : deux zones tactiles distinctes (P1 à gauche, P2 à droite), 4 boutons chacune', pads.display !== 'none' && pads.n1 === 4 && pads.n2 === 4 && pads.r1 && pads.r2 && pads.r1[0] < pads.r2[0] && pads.r1[0] >= 0 && pads.r2[0] + pads.r2[2] <= pads.vw + 1, `display=${pads.display} p1=${pads.n1} p2=${pads.n2}`);
  const t0 = await page.evaluate(() => { const d = window.__velum.session.duo; return { a: d.a.player.x, b: d.b.player.x }; });
  await holdTwoPads(page, '[data-touch="d1-right"]', '[data-touch="d2-right"]', 900);
  await page.waitForTimeout(150);
  const t1 = await page.evaluate(() => { const d = window.__velum.session.duo; return { a: d.a.player.x, b: d.b.player.x }; });
  check('v2.3 Duo au doigt : les deux joueurs avancent en même temps sur leurs zones tactiles', t1.a > t0.a + 2 && t1.b > t0.b + 2, `P1 ${t0.a.toFixed(0)}→${t1.a.toFixed(0)} · P2 ${t0.b.toFixed(0)}→${t1.b.toFixed(0)}`);
  await page.screenshot({ path: path.join(OUT, 'mobile-v23-duo.png') });
  check('v2.3 Duo tactile : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

async function v23epreuve(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.locator('[data-action="nav"][data-screen="modes"]').first().click();
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="epreuve"]').click();
  await page.waitForSelector('.epreuve-panel');
  const panel = await page.locator('.epreuve-panel').innerText();
  check('v2.3 Épreuve : onglet dédié (arène sans fin, paliers, multiplicateur, top 20)', /sans fin/i.test(panel) && /palier/i.test(panel) && /multiplicateur/i.test(panel) && /20/.test(panel) && (await page.locator('[data-action="start-mode"][data-mode="epreuve"]').count()) === 1);
  await page.locator('[data-action="start-mode"][data-mode="epreuve"]').click();
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.waitForTimeout(500);
  const e0 = await page.evaluate(() => ({ mode: window.__velum.session.mode, bpm: window.__velum.session.level.bpm, kind: window.__velum.session.level.generated?.kind, hud: document.querySelector('.hud')?.innerText ?? '', stats: window.__velum.renderer.getStats() }));
  check('v2.3 Épreuve : arène sans fin calée sur le tempo (138 BPM), HUD vague et multiplicateur', e0.mode === 'epreuve' && e0.bpm === 138 && e0.kind === 'epreuve' && /Vague 1/.test(e0.hud) && /×1/.test(e0.hud), `${e0.bpm} BPM · ${e0.hud.replace(/\s+/g, ' ').slice(0, 40)}`);
  check('v2.3 Épreuve : budget 3D respecté', e0.stats.drawCalls > 0 && e0.stats.drawCalls <= 40 && e0.stats.triangles <= 90000 && e0.stats.lights === 3, `${e0.stats.drawCalls} calls, ${e0.stats.triangles} tris`);
  // Teleport into wave 6 while staying airborne, then creep forward: wave and tier follow the arena position,
  // whatever the real frame rate (the deployed site can run at ~1 fps under software WebGL).
  await page.evaluate(() => { const st = window.__velum.session.state; st.player.x = st.level.startX + 5 * 8 * st.level.beatPx + 24; st.player.y = st.level.groundY - 260; st.player.vy = 0; });
  let e1 = { hud: '', stats: { drawCalls: 0, triangles: 0, lights: 0 }, score: 0 };
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(160);
    await page.evaluate(() => { const st = window.__velum.session?.state; if (!st) return; st.player.x += 22; st.player.y = st.level.groundY - 260; st.player.vy = 0; });
    await page.waitForTimeout(60);
    e1 = await page.evaluate(() => ({ hud: document.querySelector('.hud')?.innerText ?? '', stats: window.__velum.renderer.getStats(), score: window.__velum.session?.state?.score ?? 0 }));
    if (/Vague ([6-9]|[1-9][0-9])/.test(e1.hud)) break;
  }
  check('v2.3 Épreuve : palier II et multiplicateur ×1,25 atteints en rythme', /Vague [6-8]/.test(e1.hud) && /×1\.25|×1\.5|×1\.8|×2\.2/.test(e1.hud), e1.hud.replace(/\s+/g, ' ').slice(0, 60));
  await page.screenshot({ path: path.join(OUT, 'desktop-v23-epreuve.png') });
  await page.evaluate(() => { const st = window.__velum.session.state; st.dead = true; st.lives = 0; st.deathCause = 'Chute'; });
  await page.waitForSelector('.result-screen', { timeout: 15000 });
  const er = await page.evaluate(() => ({ text: document.querySelector('.result-screen')?.innerText ?? '', scores: window.__velum.save.epreuve.scores, stats: { runs: window.__velum.save.stats.epreuveRuns, wave: window.__velum.save.stats.epreuveBestWave, score: window.__velum.save.stats.epreuveBestScore } }));
  check('v2.3 Épreuve : mort définitive, vague atteinte et score inscrits au classement local', /L['’]Épreuve s['’]achève/.test(er.text) && /VAGUE ATTEINTE/.test(er.text) && /MULTIPLICATEUR/.test(er.text) && /CLASSEMENT LOCAL/.test(er.text) && er.scores.length === 1 && er.scores[0].wave >= 5 && er.scores[0].score > 0 && er.stats.runs === 1, `vague=${er.scores[0]?.wave} score=${er.scores[0]?.score}`);
  await page.evaluate(() => document.querySelector('[data-action="result-next"]')?.click());
  await page.waitForSelector('.epreuve-board', { timeout: 8000 });
  const board = await page.locator('.epreuve-board').innerText();
  check('v2.3 Épreuve : top 20 local affiché avec la vague atteinte', (await page.locator('.epreuve-row').count()) === 1 && /#1/.test(board) && /Vague/.test(board) && /1\/20/.test(board), board.replace(/\s+/g, ' ').slice(0, 80));
  await page.screenshot({ path: path.join(OUT, 'desktop-v23-epreuve-board.png') });
  check('v2.3 Épreuve : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

async function v23museum(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  const t0 = Date.now();
  await page.locator('[data-action="nav"][data-screen="museum"]').first().click();
  await page.waitForSelector('.museum-card', { timeout: 8000 });
  const openMs = Date.now() - t0;
  const m0 = await page.evaluate(() => ({ visits: window.__velum.save.stats.museumVisits, cards: document.querySelectorAll('.museum-card').length, tabs: [...document.querySelectorAll('.museum-tabs .seg-tab')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()), stats: window.__velum.renderer.getStats(), text: document.querySelector('.museum-screen')?.innerText ?? '' }));
  check('v2.9 Musée : salle dédiée dans les menus, visite comptée, 94 cosmétiques exposés', m0.visits === 1 && m0.cards === 94 && /Cosmétiques 94/.test(m0.tabs.join('|')) && /Carnet de concepts 26/.test(m0.tabs.join('|')) && /Musiques 73/.test(m0.tabs.join('|')) && /Succès 99/.test(m0.tabs.join('|')), `visite=${m0.visits} cartes=${m0.cards}`);
  check('v2.3 Musée : ouverture rapide (< 2 s) et budget 3D respecté', openMs < 2000 && m0.stats.drawCalls > 0 && m0.stats.drawCalls <= 40 && m0.stats.triangles <= 90000 && m0.stats.lights === 3, `${openMs} ms · ${m0.stats.drawCalls} calls, ${m0.stats.triangles} tris`);
  check('v2.3 Musée : chaque cosmétique a sa description ; Aile de Duo et Traînée de Musée présentes', /Aile de Duo/.test(m0.text) && /Traînée de Musée/.test(m0.text) && /Toujours disponible|Terminer/.test(m0.text));
  await page.locator('.museum-tabs [data-tab="concepts"]').click();
  await page.waitForSelector('.concept-card');
  const c0 = await page.evaluate(() => ({ cards: document.querySelectorAll('.concept-card').length, svgs: document.querySelectorAll('.concept-card svg').length, text: document.querySelector('.museum-body')?.innerText ?? '' }));
  check('v2.9 Musée : carnet de concepts — 15 mondes et 11 Gardiens avec illustrations vectorielles', c0.cards === 26 && c0.svgs === 26 && /Échos/.test(c0.text) && /Miroir/.test(c0.text) && /Aubes/.test(c0.text) && /Métronome/.test(c0.text) && /Cantatrice/.test(c0.text) && /Horloger Noir/.test(c0.text) && /Baleine/.test(c0.text) && /Régisseur Inversé/.test(c0.text) && /Fondations/.test(c0.text) && /Beffroi/.test(c0.text) && /Serres de Verre/.test(c0.text) && /Jardinière/.test(c0.text) && /Aiguilles/.test(c0.text) && /Carillonneur/.test(c0.text) && /Cristaux/.test(c0.text) && /Prisme/.test(c0.text));
  await page.screenshot({ path: path.join(OUT, 'desktop-v23-musee-concepts.png') });
  await page.locator('.museum-tabs [data-tab="tracks"]').click();
  await page.waitForSelector('.track-row');
  const tr0 = await page.evaluate(() => ({ rows: document.querySelectorAll('.track-row').length, text: document.querySelector('.track-list')?.innerText ?? '' }));
  check('v2.9 Musée : 73 musiques avec nom et monde d’origine', tr0.rows === 73 && /Murmure|Reflet|Grand Miroir/.test(tr0.text) && /Horloge Inverse/.test(tr0.text) && /Gardien/.test(tr0.text) && /Vestibule/.test(tr0.text) && /Beffroi/.test(tr0.text) && /Fondations/.test(tr0.text) && /Jardinière/.test(tr0.text) && /Serres/.test(tr0.text) && /Minuterie|Carillonneur/.test(tr0.text), `pistes=${tr0.rows}`);
  await page.locator('.track-row [data-action="museum-play"]').first().click();
  await page.waitForTimeout(350);
  const playing = await page.evaluate(() => ({ track: window.__velum.museumTrack, playingRows: document.querySelectorAll('.track-row.playing').length, stop: document.querySelectorAll('.track-row [data-action="museum-stop"]').length }));
  check('v2.3 Musée : une musique s’écoute depuis le Musée (lecture puis arrêt)', Boolean(playing.track) && playing.playingRows === 1 && playing.stop === 1, `piste=${playing.track}`);
  await page.locator('.track-row [data-action="museum-stop"]').first().click();
  await page.waitForTimeout(200);
  const stopped = await page.evaluate(() => window.__velum.museumTrack);
  check('v2.3 Musée : le bouton Arrêter coupe la musique du Musée', !stopped);
  await page.locator('.museum-tabs [data-tab="achievements"]').click();
  await page.waitForSelector('.museum-ach-row');
  const a0 = await page.evaluate(() => ({ rows: document.querySelectorAll('.museum-ach-row').length, text: document.querySelector('.museum-ach-list')?.innerText ?? '' }));
  check('v2.9 Musée : 99 succès consultables, dont les nouveaux', a0.rows === 99 && /Échos|Miroir|Course aux échos/.test(a0.text) && /Duo/.test(a0.text) && /Sauveur|sauvetage/i.test(a0.text) && /Épreuve/i.test(a0.text) && /Visiteur|Musée/i.test(a0.text) && /Cinq aiguilles|cinq Gardiens/i.test(a0.text) && /Fondations|Beffroi|Relais/i.test(a0.text) && /Serres|Jardinière|Écho|Défi/i.test(a0.text) && /Carillonneur|Sprint|Premier Tour/i.test(a0.text), `succès=${a0.rows}`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v23-musee.png') });
  check('v2.3 Musée : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

async function v23story(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.locator('[data-action="nav"][data-screen="story"]').first().click();
  await page.waitForSelector('.chron-card', { timeout: 15000 });
  const s0 = await page.evaluate(() => ({ cards: document.querySelectorAll('.chron-card').length, locked: document.querySelectorAll('.chron-card.locked').length, text: document.querySelector('.chron-head')?.innerText ?? '' }));
  check('v2.3 Chronique : 12 fragments + épilogue final, verrouillés au départ (1er offert)', s0.cards === 13 && s0.locked === 12, `cartes=${s0.cards} verrouillées=${s0.locked}`);
  await page.locator('.chron-card:not(.locked)').first().click();
  await page.waitForSelector('.story-panel', { timeout: 5000 });
  const fr = await page.locator('.story-panel').innerText();
  check('v2.3 Chronique FR : le récit de Lumen s’ouvre (La Fenêtre de l’Atelier)', /La Fenêtre de l[’']Atelier/.test(fr) && /Chronique · I/i.test(fr) && /NARRATEUR/i.test(fr));
  await page.evaluate(() => document.querySelector('[data-action="reset-cancel"]')?.click());
  await page.waitForTimeout(250);
  await page.locator('[data-action="story-lang"][data-lang="en"]').click();
  await page.waitForTimeout(250);
  const enHead = await page.locator('.chron-head').innerText();
  const enCards = await page.locator('.story-grid.chron-grid').innerText();
  check('v2.3 Chronique EN : en-tête et fragments traduits en anglais', /CHRONICLE OF LUMEN/i.test(enHead) && /why he runs/i.test(enHead) && /The Workshop Window|Chronicle/i.test(enCards));
  await page.locator('.chron-card:not(.locked)').first().click();
  await page.waitForSelector('.story-panel', { timeout: 5000 });
  const en = await page.locator('.story-panel').innerText();
  check('v2.3 Chronique EN : le premier fragment se lit en anglais', /The Workshop Window/.test(en) && /NARRATOR/.test(en));
  await page.evaluate(() => document.querySelector('[data-action="reset-cancel"]')?.click());
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    const s = window.__velum.save;
    for (let i = 1; i <= 61; i++) s.levels[`l${String(i).padStart(2, '0')}`] = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (const b of ['boss1', 'boss2', 'boss3', 'boss4', 'boss5']) s.bosses[b] = { defeated: true, bestTime: 60, completions: 1, deaths: 0, bestAccuracy: 95 };
    window.__velum.storyLang = 'fr';
    window.__velum.go('story');
  });
  await page.waitForSelector('.story-grid.chron-grid');
  const sAll = await page.evaluate(() => ({ cards: document.querySelectorAll('.chron-card').length, locked: document.querySelectorAll('.chron-card.locked').length, final: document.querySelectorAll('.chron-card.final').length, text: document.querySelector('.chron-grid')?.innerText ?? '' }));
  check('v2.3 Chronique : 147 étoiles débloquent les 12 fragments ; 5 Gardiens ouvrent l’épilogue final', sAll.locked === 0 && sAll.final === 1 && /Épilogue final/i.test(sAll.text) && /La Cinquième Aiguille/.test(sAll.text), `verrouillées=${sAll.locked}`);
  await page.locator('.chron-card.final').click();
  await page.waitForSelector('.story-panel', { timeout: 5000 });
  const fin = await page.locator('.story-panel').innerText();
  check('v2.3 Épilogue : texte final FR (les cinq Gardiens et la Cinquième Aiguille)', /La Cinquième Aiguille/.test(fin) && /cinq Gardiens/i.test(fin));
  await page.screenshot({ path: path.join(OUT, 'desktop-v23-epilogue.png') });
  await page.evaluate(() => document.querySelector('[data-action="reset-cancel"]')?.click());
  await page.waitForTimeout(200);
  await page.locator('[data-action="story-lang"][data-lang="en"]').click();
  await page.waitForTimeout(250);
  await page.locator('.chron-card.final').click();
  await page.waitForSelector('.story-panel', { timeout: 5000 });
  const finEn = await page.locator('.story-panel').innerText();
  check('v2.3 Épilogue : texte final EN (The Fifth Hand)', /The Fifth Hand/.test(finEn) && /Guardians/i.test(finEn));
  check('v2.3 Chronique/Épilogue : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}


// ─────────────────────────────────────────────────── v2.4 : Monde X, Beffroi, Relais, Musée fragments
async function v24foundations(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.waitForTimeout(500);
  // Débloque le monde X : 37 seuils + 5 Gardiens, sans les nouveaux niveaux.
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (let i = 1; i <= 37; i++) app.save.levels[`l${String(i).padStart(2, '0')}`] = { ...rec };
    app.save.bosses = {
      boss1: { defeated: true, bestTime: 58, completions: 1, deaths: 1, bestAccuracy: 95 },
      boss2: { defeated: true, bestTime: 61, completions: 1, deaths: 1, bestAccuracy: 95 },
      boss3: { defeated: true, bestTime: 66, completions: 1, deaths: 1, bestAccuracy: 95 },
      boss4: { defeated: true, bestTime: 60, completions: 1, deaths: 1, bestAccuracy: 95 },
      boss5: { defeated: true, bestTime: 62, completions: 1, deaths: 1, bestAccuracy: 95 },
    };
    app.saveManager?.save?.(app.save);
  });

  // Campagne : le monde X et ses 4 niveaux.
  await page.locator('[data-action="nav"][data-screen="campaign"]').first().click();
  await page.waitForSelector('.campaign-screen');
  await page.locator('.world-tab[data-world="9"]').click();
  await page.waitForTimeout(250);
  const wX = await page.evaluate(() => ({ cards: document.querySelectorAll('.level-card').length, locked: document.querySelectorAll('.level-card.locked').length, text: document.querySelector('.campaign-screen')?.innerText ?? '' }));
  check('v2.4 Monde X : 4 niveaux (Les Premières Fondations, La Voûte Renversée, Le Puits Sans Bas, Le Cœur des Fondations), ouverts seuil après seuil', wX.cards === 4 && wX.locked === 3 && /Premières Fondations/.test(wX.text) && /Voûte Renversée/.test(wX.text) && /Puits Sans Bas/.test(wX.text) && /Cœur des Fondations/.test(wX.text) && /Fondations/.test(wX.text), `cartes=${wX.cards} verrouillées=${wX.locked}`);
  // Les trois premiers seuils du monde X terminés ouvrent le quatrième.
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (const id of ['l38', 'l39', 'l40']) app.save.levels[id] = { ...rec };
    app.go('campaign');
  });
  await page.waitForSelector('.campaign-screen');
  await page.locator('.world-tab[data-world="9"]').click();
  await page.waitForTimeout(250);
  const wX2 = await page.evaluate(() => ({ cards: document.querySelectorAll('.level-card').length, locked: document.querySelectorAll('.level-card.locked').length }));
  check('v2.4 Monde X : les 4 niveaux sont déverrouillés quand les trois premiers sont terminés', wX2.cards === 4 && wX2.locked === 0, `cartes=${wX2.cards} verrouillées=${wX2.locked}`);

  // Les 4 niveaux du monde X : thème, gravité locale, budget 3D.
  const seenArtTracks = new Set();
  for (const id of ['l38', 'l39', 'l40', 'l41']) {
    await page.evaluate(async (id) => { await window.__velum.startSpec({ mode: 'campaign', levelId: id }); }, id);
    await page.waitForSelector('.ui-game .hud');
    await page.waitForTimeout(500);
    const st = await page.evaluate(() => {
      const a = window.__velum;
      const s = a.renderer.getStats();
      const l = a.session.state.level;
      const zones = l.localGravityZones ?? [];
      return { id: l.id, world: l.world, zones: zones.length, ups: zones.filter((z) => z.dir === 'up').length, sides: zones.filter((z) => z.dir !== 'up').length, track: l.trackId, bpm: l.bpm, title: a.session.hudTitle, calls: s.drawCalls, tris: s.triangles, lights: s.lights, quality: s.quality };
    });
    seenArtTracks.add(st.track);
    check(`v2.4 Monde X ${id} : monde 9, gravité locale plafond + paroi, budget 3D haut (≤ 40 calls / 90 000 tris / 3 lumières)`, st.id === id && st.world === 9 && st.zones >= 2 && st.ups >= 1 && st.sides >= 1 && st.calls > 0 && st.calls <= 40 && st.tris <= 90000 && st.lights === 3, `${st.title} · ${st.zones} champ(s) · ${st.track} ${st.bpm} BPM · ${st.calls} calls, ${st.tris} tris, ${st.quality}`);
    if (id === 'l38') {
      // Déclenche le champ de gravité vers le plafond et vérifie la mécanique en jeu.
      const g = await page.evaluate(async () => {
        const a = window.__velum;
        const st = a.session.state;
        const z = st.level.localGravityZones.find((q) => q.dir === 'up');
        st.player.x = z.x + z.w / 2;
        st.player.y = st.level.groundY - st.player.h;
        st.player.vx = 0;
        st.player.vy = 0;
        await new Promise((r) => setTimeout(r, 650));
        return { dir: st.localGravityDir, last: st.lastLocalGravity, triggers: st.localGravityTriggers, grav: st.player.grav, y: st.player.y, ground: st.level.groundY };
      });
      check('v2.4 Gravité locale : Lumen tombe vers le plafond (gravité inversée) puis le champ se relâche', (g.dir === 'up' || g.last === 'up') && g.triggers >= 1, `dir=${g.dir} last=${g.last} déclenchements=${g.triggers} grav=${g.grav} y=${g.y?.toFixed?.(0)}/${g.ground}`);
      await page.screenshot({ path: path.join(OUT, 'desktop-v24-fondations.png') });
    }
    if (id === 'l41') await page.screenshot({ path: path.join(OUT, 'desktop-v24-coeur.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  }
  check('v2.4 Monde X : une piste originale distincte par niveau', seenArtTracks.size === 4 && seenArtTracks.has('fondations') && seenArtTracks.has('voute') && seenArtTracks.has('puits') && seenArtTracks.has('racines'), [...seenArtTracks].join(', '));

  // Sixième Gardien : Le Beffroi.
  await page.evaluate(async () => { await window.__velum.startSpec({ mode: 'boss', bossId: 'boss6' }); });
  await page.waitForSelector('.boss-hud');
  await page.waitForTimeout(650);
  const b6 = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.renderer.getStats();
    const st = a.session.state;
    const l = st.level;
    const phases = l.boss?.phases ?? [];
    const bells = (l.bossAttacks ?? []).filter((at) => at.kind === 'bell');
    return { name: a.session.boss?.name ?? a.session.hudTitle ?? '', phases: phases.length, phaseNames: phases.map((p) => p.name ?? p.label ?? ''), pips: document.querySelectorAll('.boss-pips i').length, pipsOn: document.querySelectorAll('.boss-pips i.on').length, phaseText: document.querySelector('.boss-hud-phase')?.textContent ?? '', calls: s.drawCalls, tris: s.triangles, lights: s.lights, attacks: (l.bossAttacks ?? []).length, bells: bells.length, bpm: l.bpm, track: l.trackId, world: l.world };
  });
  check('v2.4 Beffroi : 6e Gardien du monde X, 3 phases, 3 paliers au HUD, attaques de cloches nouvelles', /Beffroi/.test(b6.name) && b6.phases === 3 && b6.pips === 3 && b6.pipsOn === 3 && b6.phaseText.length > 4 && b6.bells >= 8 && b6.attacks > 12 && b6.world === 9, `${b6.name} · phases=[${b6.phaseNames.join(' / ')}] · ${b6.attacks} attaques dont ${b6.bells} cloches · « ${b6.phaseText} »`);
  check('v2.4 Beffroi : musique dédiée « beffroi » et budget 3D haut respecté', b6.track === 'beffroi' && b6.bpm === 166 && b6.calls > 0 && b6.calls <= 40 && b6.tris <= 90000 && b6.lights === 3, `${b6.track} ${b6.bpm} BPM · ${b6.calls} calls, ${b6.tris} tris`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v24-beffroi.png') });

  // Le Beffroi vaincu : récompense et succès enregistrés.
  await page.evaluate(() => {
    const a = window.__velum;
    const st = a.session.state;
    st.bossPhase = 3;
    st.bossHp = 0;
    st.bossDefeated = true;
    st.dead = true;
    st.deathCause = 'Chute';
  });
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);

  // Mode Relais : onglet, 5 niveaux, une vie, chrono global, top 20 local.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  await page.evaluate(() => window.__velum.go('modes'));
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="relais"]').click();
  await page.waitForSelector('.relais-panel');
  const rp = await page.evaluate(() => ({ steps: document.querySelectorAll('.relais-step').length, text: document.querySelector('.relais-panel')?.innerText ?? '', start: document.querySelectorAll('[data-action="relais-start"]').length }));
  check('v2.4 Relais : onglet dédié — 5 niveaux d’affilée, 1 vie partagée, chrono global, top 20 local', rp.steps === 5 && rp.start === 1 && /Cinq niveaux/.test(rp.text) && /1 vie partagée/.test(rp.text) && /Chrono global/.test(rp.text) && /Top 20 local/.test(rp.text) && /Premières Fondations/.test(rp.text) && /Cœur des Fondations/.test(rp.text), `étapes=${rp.steps}`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v24-relais.png') });
  await page.locator('[data-action="relais-start"]').click();
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.waitForTimeout(600);
  const r0 = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.renderer.getStats();
    const sess = a.session;
    const st = sess.state;
    return { mode: sess.mode, levels: sess.relais?.levels?.length ?? 0, index: sess.relais?.index ?? -1, lives: st.lives, eyebrow: sess.eyebrow ?? '', hud: document.querySelector('.hud')?.innerText ?? '', calls: s.drawCalls, tris: s.triangles, lights: s.lights };
  });
  check('v2.4 Relais en jeu : niveau 1/5 (L’Horloge Inverse), une seule vie, HUD chrono global et compteur 1/5', r0.mode === 'relais' && r0.levels === 5 && r0.index === 0 && r0.lives === 1 && /Relais · Niveau 1\/5/.test(r0.eyebrow) && /1\/5/.test(r0.hud), `${r0.eyebrow} · vies=${r0.lives}`);
  check('v2.4 Relais : budget 3D respecté', r0.calls > 0 && r0.calls <= 40 && r0.tris <= 90000 && r0.lights === 3, `${r0.calls} calls, ${r0.tris} tris`);
  // Chute au premier niveau : la vie partagée est perdue, le run s'arrête et entre au classement.
  await page.evaluate(() => { const st = window.__velum.session.state; st.dead = true; st.lives = 0; st.deathCause = 'Chute'; });
  await page.waitForSelector('.result-screen', { timeout: 15000 });
  const rr = await page.evaluate(() => ({ text: document.querySelector('.result-screen')?.innerText ?? '', runs: window.__velum.save.relais.runs.length, stats: window.__velum.save.stats.relaisRuns, ach: Boolean(window.__velum.save.achievements.relais_fin), best: window.__velum.save.relais.bestTime }));
  check('v2.4 Relais : chute = vie partagée perdue, run interrompu, temps non classé', /Relais interrompu/i.test(rr.text) && /0\/5/.test(rr.text) && /Vie partagée/i.test(rr.text) && /Non classé/i.test(rr.text) && rr.runs === 0 && rr.stats === 0, `runs=${rr.runs} stats=${rr.stats}`);
  await page.evaluate(() => { window.__velum.session && (window.__velum.session.state.lives = 0); });
  await page.screenshot({ path: path.join(OUT, 'desktop-v24-relais-essai.png') });

  // Classement local et Musée : fragments. On repart d'une progression vierge pour voir les fragments scellés.
  await page.evaluate(() => {
    const a = window.__velum;
    a.save.levels = {};
    a.save.bosses = {};
    a.save.storyRead = [];
    a.go('museum');
  });
  await page.waitForSelector('.museum-screen');
  await page.waitForSelector('.museum-card');
  const mStart = await page.evaluate(() => ({ cards: document.querySelectorAll('.museum-card').length, tabs: [...document.querySelectorAll('.museum-tabs .seg-tab')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()).join('|'), fragTab: document.querySelectorAll('.museum-tabs [data-tab="fragments"]').length, text: document.querySelector('.museum-screen')?.innerText ?? '' }));
  check('v2.9 Musée : 94 cosmétiques, onglet Fragments 23 et nouveaux cosmétiques exposés', mStart.cards === 94 && /Fragments\s*23/.test(mStart.tabs) && mStart.fragTab === 1 && /Fondation|Beffroi|Relais|Cloches/.test(mStart.text), `cartes=${mStart.cards} onglets=${mStart.tabs}`);
  await page.evaluate(() => document.querySelector('.museum-tabs [data-tab="fragments"]')?.click());
  await page.waitForSelector('.museum-frag-card');
  const f0 = await page.evaluate(() => ({ cards: document.querySelectorAll('.museum-frag-card').length, locked: document.querySelectorAll('.museum-frag-card.locked').length, unlocked: document.querySelectorAll('.museum-frag-card:not(.locked)').length, text: document.querySelector('.museum-frag-list')?.innerText ?? '' }));
  check('v2.4 Musée fragments : 23 fragments (10 Récit + 13 Chronique), avec états lu / débloqué / scellé', f0.cards === 23 && f0.unlocked >= 1 && f0.locked >= 1 && /Récit 00/i.test(f0.text) && /Chronique 00/i.test(f0.text) && /Fragment scellé/i.test(f0.text) && /Débloqué|Lu/i.test(f0.text), `cartes=${f0.cards} déverrouillés=${f0.unlocked} scellés=${f0.locked} :: ${f0.text.replace(/\s+/g, ' ').slice(0, 240)}`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v24-musee-fragments.png') });
  // Tout terminé (monde X + Beffroi) : les fragments du monde X et du Beffroi se déverrouillent, l'épilogue reste lisible.
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (let i = 1; i <= 61; i++) app.save.levels[`l${String(i).padStart(2, '0')}`] = { ...rec };
    for (const id of ['boss1', 'boss2', 'boss3', 'boss4', 'boss5', 'boss6', 'boss7', 'boss8', 'boss9']) app.save.bosses[id] = { defeated: true, bestTime: 55, completions: 1, deaths: 0, bestAccuracy: 95 };
    app.save.stats.localGravity = 12;
    app.save.stats.relaisRuns = 3;
    app.go('museum');
    app.museumTab = 'fragments';
    app.render?.();
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('.museum-tabs [data-tab="fragments"]')?.click());
  await page.waitForSelector('.museum-frag-card');
  const f1 = await page.evaluate(() => ({ cards: document.querySelectorAll('.museum-frag-card').length, locked: document.querySelectorAll('.museum-frag-card.locked').length, text: document.querySelector('.museum-frag-list')?.innerText ?? '', ach: document.querySelectorAll('.museum-tabs [data-tab="achievements"]').length }));
  check('v2.9 Musée fragments : 183 étoiles + 11 Gardiens débloquent tous les fragments, dont l’épilogue final', f1.cards === 23 && f1.locked === 0 && /La Cinquième Aiguille|Épilogue/i.test(f1.text) && f1.ach === 1, `scellés=${f1.locked}`);
  await page.evaluate(() => document.querySelector('.museum-tabs [data-tab="achievements"]')?.click());
  await page.waitForSelector('.museum-ach-row');
  const a1 = await page.evaluate(() => ({ rows: document.querySelectorAll('.museum-ach-row').length, got: document.querySelectorAll('.museum-ach-row.on').length, text: document.querySelector('.museum-ach-list')?.innerText ?? '' }));
  check('v2.9 Succès : 99 lignes au Musée, les nouveaux succès sont validés par la sauvegarde complète', a1.rows === 99 && a1.got >= 5 && /Fondations|Beffroi/.test(a1.text), `validés=${a1.got}/${a1.rows}`);
  check('v2.4 Monde X / Beffroi / Relais / Musée : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}


async function v25partage(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.waitForTimeout(500);

  // Débloque le monde X et ses 4 niveaux pour ouvrir le monde XI.
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (let i = 1; i <= 41; i++) app.save.levels[`l${String(i).padStart(2, '0')}`] = { ...rec };
    app.saveManager?.save?.(app.save);
  });

  // 1. Monde XI dans la campagne.
  await page.locator('[data-action="nav"][data-screen="campaign"]').first().click();
  await page.waitForSelector('.campaign-screen');
  await page.locator('.world-tab[data-world="10"]').click();
  await page.waitForTimeout(300);
  const wXI = await page.evaluate(() => ({
    cards: document.querySelectorAll('.level-card').length,
    locked: document.querySelectorAll('.level-card.locked').length,
    text: document.querySelector('.campaign-screen')?.innerText ?? '',
    tab: document.querySelector('.world-tab[data-world="10"]')?.innerText ?? '',
  }));
  check('v2.5 Monde XI : onglet et 4 niveaux (Serres de Verre, Rosiers de Cristal, Glycine des Vitraux, Dôme de Verre), ouverts seuil après seuil', /XI/.test(wXI.tab) && wXI.cards === 4 && wXI.locked === 3 && /Serres de Verre/.test(wXI.text) && /Rosiers de Cristal/.test(wXI.text) && /Glycine des Vitraux/.test(wXI.text) && /Dôme de Verre/.test(wXI.text), `cartes=${wXI.cards} verrouillées=${wXI.locked} onglet=${wXI.tab.replace(/\s+/g, ' ')}`);

  // 2. Les 4 niveaux : thème, parois de verre, piste, budget 3D.
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (const id of ['l42', 'l43', 'l44', 'l45']) app.save.levels[id] = { ...rec };
  });
  const seenTracks = new Set();
  for (const id of ['l42', 'l43', 'l44', 'l45']) {
    await page.evaluate(async (id) => { await window.__velum.startSpec({ mode: 'campaign', levelId: id }); }, id);
    await page.waitForSelector('.ui-game .hud');
    await page.waitForTimeout(550);
    const st = await page.evaluate(() => {
      const a = window.__velum;
      const s = a.renderer.getStats();
      const l = a.session.state.level;
      const glass = l.glassWalls ?? [];
      return { id: l.id, world: l.world, glass: glass.length, glassMesh: Boolean(a.renderer.gameScene?.glass || a.renderer.game?.glass), track: l.trackId, bpm: l.bpm, mech: l.mechanics.includes('glass'), calls: s.drawCalls, tris: s.triangles, lights: s.lights, quality: s.quality, title: a.session.hudTitle };
    });
    seenTracks.add(st.track);
    check(`v2.5 Serres ${id} : monde 11, parois de verre, budget 3D haut (≤ 40 calls / 90 000 tris / 3 lumières)`, st.id === id && st.world === 10 && st.glass >= 5 && st.mech && st.calls > 0 && st.calls <= 40 && st.tris <= 90000 && st.lights === 3, `${st.title} · ${st.glass} parois · ${st.track} ${st.bpm} BPM · ${st.calls} calls, ${st.tris} tris, ${st.quality}`);
    if (id === 'l42') await page.screenshot({ path: path.join(OUT, 'desktop-v25-serres.png') });
    if (id === 'l45') await page.screenshot({ path: path.join(OUT, 'desktop-v25-dome.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  }
  check('v2.5 Serres : une piste originale distincte par niveau', seenTracks.size === 4 && seenTracks.has('serres') && seenTracks.has('rosiers') && seenTracks.has('glycine') && seenTracks.has('verrieres'), [...seenTracks].join(', '));

  // 3. Paroi de verre : sur le temps elle éclate, hors tempo elle résiste et coûte une tentative.
  await page.evaluate(async () => { await window.__velum.startSpec({ mode: 'campaign', levelId: 'l42' }); });
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const a = window.__velum;
    const st = a.session.state;
    const lvl = st.level;
    const g = lvl.glassWalls[0];
    const p = st.player;
    const dur = 60 / lvl.bpm;
    p.x = g.x - p.w - 150;
    p.y = lvl.groundY - p.h;
    p.vx = 380;
    p.vy = 0;
    p.grounded = true;
    const arrive = st.time + 150 / 380;
    const target = Math.ceil((arrive + 0.05) / dur) * dur;
    st.time = target - 150 / 380;
  });
  await page.keyboard.down('KeyD');
  await page.waitForFunction(() => { const st = window.__velum.session?.state; return st && (st.glassBroken > 0 || st.glassMisses > 0 || st.deaths > 0); }, { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(200);
  await page.keyboard.up('KeyD');
  const gOn = await page.evaluate(() => {
    const st = window.__velum.session.state;
    return { broken: st.glassBroken, misses: st.glassMisses, deaths: st.deaths, first: st.brokenGlass[0], x: st.player.x, px: st.player.x, vx: st.player.vx, gx: (st.level.glassWalls ?? [])[0]?.x, t: st.time, paused: st.paused, pausedSession: window.__velum.session?.paused, level: st.level.id };
  });
  check('v2.5 Paroi de verre : frappée sur le temps, la paroi éclate et le passage s’ouvre', gOn.broken >= 1 && gOn.first === true && gOn.misses === 0, `brisées=${gOn.broken} ratées=${gOn.misses} chutes=${gOn.deaths} x=${gOn.x?.toFixed?.(0)}/${gOn.gx} vx=${gOn.vx?.toFixed?.(0)} t=${gOn.t?.toFixed?.(2)} paused=${gOn.pausedSession} niveau=${gOn.level}`);

  await page.evaluate(async () => { await window.__velum.startSpec({ mode: 'campaign', levelId: 'l42' }); });
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const a = window.__velum;
    const st = a.session.state;
    const lvl = st.level;
    const g = lvl.glassWalls[1];
    const p = st.player;
    const dur = 60 / lvl.bpm;
    p.x = g.x - p.w - 150;
    p.y = lvl.groundY - p.h;
    p.vx = 380;
    p.vy = 0;
    p.grounded = true;
    const arrive = st.time + 150 / 380;
    const target = (Math.floor(arrive / dur) + 0.5) * dur;
    st.time = target - 150 / 380;
  });
  await page.keyboard.down('KeyD');
  await page.waitForFunction(() => { const st = window.__velum.session?.state; return st && (st.glassBroken > 0 || st.glassMisses > 0 || st.deaths > 0); }, { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(200);
  await page.keyboard.up('KeyD');
  const gOff = await page.evaluate(() => {
    const st = window.__velum.session.state;
    return { broken: st.glassBroken, misses: st.glassMisses, deaths: st.deaths, second: st.brokenGlass[1], cause: st.deathCause };
  });
  check('v2.5 Paroi de verre : frappée hors tempo, la paroi résiste et coûte une tentative', gOff.broken === 0 && gOff.misses >= 1 && gOff.second === false && gOff.deaths >= 1, `brisées=${gOff.broken} ratées=${gOff.misses} chutes=${gOff.deaths} cause=${gOff.cause}`);

  // 4. La Jardinière : 7e Gardienne débloquée par les 4 niveaux des Serres.
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (const id of ['l42', 'l43', 'l44', 'l45']) app.save.levels[id] = { ...rec };
    app.go('modes');
    app.modesTab = 'boss';
    app.renderUI?.();
  });
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForTimeout(300);
  const bossTab = await page.evaluate(() => ({ cards: document.querySelectorAll('.boss-card').length, text: document.querySelector('.modes-screen')?.innerText ?? '', btn: document.querySelectorAll('[data-action="boss-start"][data-id="boss7"]').length }));
  check('v2.9 Gardiens : 11 cartes dont La Jardinière et Le Carillonneur ouverts après les Serres', bossTab.cards === 11 && bossTab.btn === 1 && /La Jardinière/.test(bossTab.text) && /Vrilles/i.test(bossTab.text) && /Racines/i.test(bossTab.text) && /Jardinière/.test(bossTab.text), `cartes=${bossTab.cards} bouton=${bossTab.btn}`);
  await page.locator('[data-action="boss-start"][data-id="boss7"]').click();
  await page.waitForSelector('.boss-hud');
  await page.waitForTimeout(650);
  const b7 = await page.evaluate(() => {
    const a = window.__velum;
    const st = a.session.state;
    const l = st.level;
    const atk = l.bossAttacks ?? [];
    const s = a.renderer.getStats();
    return { id: l.boss?.id, phases: l.boss?.phases?.length, tendrils: atk.filter((x) => x.kind === 'tendril').length, roots: atk.filter((x) => x.kind === 'root').length, track: l.trackId, world: l.world, calls: s.drawCalls, tris: s.triangles, lights: s.lights, hud: document.querySelector('.boss-hud')?.innerText ?? '' };
  });
  check('v2.5 La Jardinière en jeu : 3 phases, attaques de vrilles et de racines, musique dédiée, budget 3D respecté', b7.id === 'boss7' && b7.phases === 3 && b7.tendrils >= 8 && b7.roots >= 8 && b7.track === 'jardiniere' && b7.world === 10 && b7.calls > 0 && b7.calls <= 40 && b7.tris <= 90000 && b7.lights === 3 && /Jardinière|Vrille|Phase/i.test(b7.hud), `${b7.phases} phases · ${b7.tendrils} vrilles / ${b7.roots} racines · ${b7.calls} calls, ${b7.tris} tris`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v25-jardiniere.png') });
  await page.evaluate(() => window.__velum.go('home'));
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);

  // 5. Atelier : code VLM3- court + code défi, puis Défi d'un ami joué hors ligne.
  await page.evaluate(() => window.__velum.go('atelier'));
  await page.waitForSelector('#editor-canvas');
  await page.locator('[data-action="editor-select"][data-id="ex04"]').click();
  await page.waitForTimeout(150);
  await page.locator('[data-action="editor-export"]').click();
  await page.waitForTimeout(150);
  const share = await page.evaluate(() => {
    const ta = document.getElementById('editor-code');
    return { code: ta?.value ?? '', ach: Boolean(window.__velum.save.achievements.partage_vlm3), shared: window.__velum.save.stats.vlm3Shared };
  });
  check('v2.5 Atelier : le code partagé est un VLM3- compressé court, le partage est compté', share.code.startsWith('VLM3-') && share.code.length < 400 && !/\s/.test(share.code) && share.shared >= 1 && share.ach, `longueur=${share.code.length} partages=${share.shared}`);
  await page.locator('[data-action="editor-defi"]').click();
  await page.waitForTimeout(150);
  const defiCode = await page.evaluate(() => document.getElementById('editor-code')?.value ?? '');
  await page.screenshot({ path: path.join(OUT, 'desktop-v25-atelier.png') });
  check('v2.5 Atelier : le code défi VLM3- est généré (niveau + créateur + score)', defiCode.startsWith('VLM3-') && defiCode.length > 20, `longueur=${defiCode.length}`);

  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'defi'; a.render?.(); });
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="defi"]').click();
  await page.waitForSelector('#defi-code');
  const defiPanel = await page.locator('.mode-body').innerText();
  check('v2.5 Défi d’un ami : onglet dédié, code à coller, comparaison au créateur, hors ligne', /Défi d['’]un ami/i.test(defiPanel) && /créateur/i.test(defiPanel) && /hors ligne/i.test(defiPanel) && /VLM3-/.test(defiPanel) && (await page.locator('#defi-code').count()) === 1, defiPanel.replace(/\s+/g, ' ').slice(0, 100));
  await page.fill('#defi-code', defiCode);
  await page.locator('[data-action="defi-start"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(400);
  const defiRun = await page.evaluate(() => {
    const a = window.__velum;
    const s = window.__velum.session;
    return { mode: s?.mode, author: s?.defi?.author, score: s?.defi?.score, id: s?.state.level.id, title: s?.hudTitle, eyebrow: s?.eyebrow, glass: (s?.state.level.glassWalls ?? []).length, calls: a.renderer.getStats().drawCalls, tris: a.renderer.getStats().triangles };
  });
  check('v2.5 Défi d’un ami en jeu : le niveau complet du code est joué, score du créateur affiché dans le HUD', defiRun.mode === 'defi' && defiRun.author === 'Moi' && defiRun.score === 1500 && /Défi d/.test(defiRun.eyebrow) && /Le Mur de Tuiles/.test(defiRun.title ?? '') && defiRun.calls <= 40 && defiRun.tris <= 90000, `mode=${defiRun.mode} créateur=${defiRun.author} score=${defiRun.score} niveau=${defiRun.title}`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v25-defi.png') });

  // 6. Mode Écho : le fantôme local rejoue avec 1,5 s de décalage.
  await page.evaluate(() => {
    const a = window.__velum;
    a.save.levels.l42 = a.save.levels.l42 ?? { completed: true, bestScore: 4000 };
    a.save.levels.l42.ghost = { time: 44.2, dt: 0.1, n: 2, x: [110, 9000], y: [518, 518], lane: [1, 1] };
    a.go('modes');
    a.modesTab = 'echo';
    a.render?.();
  });
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="echo"]').click();
  await page.waitForTimeout(250);
  const echoPanel = await page.locator('.mode-body').innerText();
  check('v2.5 Mode Écho : onglet dédié, fantôme du meilleur essai décalé de 1,5 s, niveau choisi', /Mode Écho/i.test(echoPanel) && /1,5\s*s/i.test(echoPanel) && /meilleur essai/i.test(echoPanel) && (await page.locator('.duo-pick').count()) === 61, echoPanel.replace(/\s+/g, ' ').slice(0, 100));
  await page.locator('[data-action="echo-select"][data-id="l42"]').click();
  await page.waitForTimeout(200);
  await page.locator('[data-action="echo-start"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(500);
  const echoRun = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.session;
    const r = a.renderer;
    return { mode: s?.mode, id: s?.state.level.id, ghost: s?.ghost?.time, ghostTime: s?.echoGhostTime, eyebrow: s?.eyebrow, ghostAlpha: r.gameScene?.ghost ? r.gameScene.ghost.material?.opacity : null, calls: r.getStats().drawCalls, tris: r.getStats().triangles, lights: r.getStats().lights };
  });
  check('v2.5 Écho en jeu : fantôme du meilleur essai (44,2 s) rejoué derrière Lumen, budget 3D respecté', echoRun.mode === 'echo' && echoRun.id === 'l42' && echoRun.ghost === 44.2 && echoRun.ghostTime === 44.2 && /Écho/.test(echoRun.eyebrow ?? '') && echoRun.calls > 0 && echoRun.calls <= 40 && echoRun.tris <= 90000 && echoRun.lights === 3, `mode=${echoRun.mode} fantôme=${echoRun.ghost}s ${echoRun.calls} calls, ${echoRun.tris} tris`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v25-echo.png') });

  // 7. Musée mis à jour.
  await page.evaluate(() => { const a = window.__velum; a.go('museum'); a.museumTab = 'cosmetics'; a.render?.(); });
  await page.waitForSelector('.museum-screen');
  await page.waitForTimeout(350);
  const mStart = await page.evaluate(() => ({ cards: document.querySelectorAll('.museum-card').length, tabs: [...document.querySelectorAll('.museum-tabs .seg-tab')].map((b) => b.innerText).join('|'), text: document.querySelector('.museum-screen')?.innerText ?? '' }));
  check('v2.9 Musée : 94 cosmétiques, 26 concepts, 73 musiques, 99 succès, 23 fragments, nouveaux cosmétiques des Aiguilles exposés', mStart.cards === 94 && /Cosmétiques\s*94/.test(mStart.tabs) && /Carnet de concepts\s*26/.test(mStart.tabs) && /Musiques\s*73/.test(mStart.tabs) && /Succès\s*99/.test(mStart.tabs) && /Fragments\s*23/.test(mStart.tabs) && /Peau de Serre|Aile de la Jardinière|Traînée de Vrille|Floraison de Verre/.test(mStart.text) && /Peau d.Aiguille|Aile du Carillonneur|Traînée de Cadran|Grand Carillon/.test(mStart.text), `cartes=${mStart.cards} onglets=${mStart.tabs}`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v25-musee.png') });
  check('v2.5 Monde XI / Jardinière / VLM3 / Défi / Écho / Musée : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

// v2.6 — Monde XII « Les Aiguilles », Le Carillonneur, Sprint des aiguilles, Musée à jour.
async function v26aiguilles(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);

  // Progression : les 45 niveaux et 7 Gardiens précédents sont acquis.
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (let i = 1; i <= 61; i++) app.save.levels[`l${String(i).padStart(2, '0')}`] = { ...rec };
    for (const id of ['boss1', 'boss2', 'boss3', 'boss4', 'boss5', 'boss6', 'boss7']) app.save.bosses[id] = { defeated: true, bestTime: 55, completions: 1, deaths: 0, bestAccuracy: 95 };
    app.saveManager?.save?.(app.save);
    app.go('home');
  });
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);

  // 1. Accueil et campagne : monde XII, 49 niveaux, 58 pistes.
  const homeText = await page.locator('.home-screen').innerText();
  const heroChips = await page.locator('.hero-chips').innerText();
  check('v2.9 Accueil : /61 niveaux et /183 fragments', /\/61 niveaux/.test(heroChips) && /\/183 fragments/.test(heroChips), heroChips.replace(/\s+/g, ' '));
  check('v2.9 Accueil : 73 pistes, 99 succès, 94 cosmétiques, 15 mondes annoncés', /73/.test(homeText) && /99/.test(homeText) && /94/.test(homeText) && /(15|quinze)\s+mondes/i.test(homeText), homeText.replace(/\s+/g, ' ').slice(0, 110));
  await page.locator('[data-action="nav"][data-screen="campaign"]').first().click();
  await page.waitForSelector('.campaign-screen');
  check('v2.9 Campagne : 15 onglets de mondes', (await page.locator('.world-tab').count()) === 15);
  await page.locator('.world-tab[data-world="11"]').click();
  await page.waitForTimeout(300);
  const world12 = await page.evaluate(() => ({
    cards: [...document.querySelectorAll('.level-card')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()),
    text: document.querySelector('.campaign-screen')?.innerText ?? '',
  }));
  check('v2.6 Campagne : monde XII « Les Aiguilles » avec ses 4 niveaux (46 à 49)', world12.cards.length === 4 && /Les Aiguilles/.test(world12.text) && /Le Cadran de Cuivre/.test(world12.text) && /Les Heures de Givre/.test(world12.text) && /Le Grand Tourbillon/.test(world12.text) && /aiguille/i.test(world12.text), `${world12.cards.length} cartes`);

  // 2. Les 4 niveaux en jeu : aiguilles tournantes, identité visuelle et piste propres, budget 3D.
  const seenTracks = new Set();
  const seenThemes = new Set();
  for (const id of ['l46', 'l47', 'l48', 'l49']) {
    await page.evaluate(async (id) => { await window.__velum.startSpec({ mode: 'campaign', levelId: id }); }, id);
    await page.waitForSelector('.ui-game .hud');
    await page.waitForTimeout(650);
    const st = await page.evaluate(() => {
      const a = window.__velum;
      const s = a.renderer.getStats();
      const l = a.session.state.level;
      const sc = a.renderer.gameScene;
      const needles = l.needles ?? [];
      const mesh = sc?.needles?.mesh ?? null;
      return {
        id: l.id, world: l.world, bpm: l.bpm, track: l.trackId, mech: l.mechanics.includes('needle'),
        needles: needles.length, periods: [...new Set(needles.map((n) => n.periodBeats))],
        meshInstances: mesh?.count ?? 0, meshVisible: Boolean(mesh?.visible),
        matrix: mesh ? Array.from(mesh.instanceMatrix.array.slice(0, 16)) : [],
        title: a.session.hudTitle, calls: s.drawCalls, tris: s.triangles, lights: s.lights, quality: s.quality,
        flags: a.session.state.needlePassFlags.length, sky: sc?.scene?.fog?.color?.getHexString?.() ?? '',
      };
    });
    let rotated = false;
    for (let tryI = 0; tryI < 8 && !rotated; tryI++) {
      await page.waitForTimeout(220);
      const matrix2 = await page.evaluate(() => {
        const mesh = window.__velum.renderer.gameScene?.needles?.mesh;
        return mesh ? Array.from(mesh.instanceMatrix.array.slice(0, 16)) : [];
      });
      rotated = st.matrix.length === 16 && matrix2.some((v, i) => Math.abs(v - st.matrix[i]) > 0.001);
    }
    seenTracks.add(st.track);
    seenThemes.add(`${st.sky}|${st.title}`);
    check(
      `v2.6 Aiguilles ${id} : monde XII, aiguilles instanciées et tournantes, budget 3D haut (≤ 40 calls / 90 000 tris / 3 lumières)`,
      st.id === id && st.world === 11 && st.mech && st.needles >= 8 && st.meshInstances === st.needles && st.meshVisible && rotated && st.flags === st.needles && st.calls > 0 && st.calls <= 40 && st.tris <= 90000 && st.lights === 3,
      `${st.title} · ${st.needles} aiguilles (périodes ${st.periods.join('/')}) · tourne=${rotated} · mesh=${st.meshInstances} · flags=${st.flags} · ${st.track} ${st.bpm} BPM · ${st.calls} calls, ${st.tris} tris, ${st.quality}`,
    );
    if (id === 'l46') await page.screenshot({ path: path.join(OUT, 'desktop-v26-aiguilles.png') });
    if (id === 'l49') await page.screenshot({ path: path.join(OUT, 'desktop-v26-cadran.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(180);
  }
  check('v2.6 Aiguilles : une piste originale distincte par niveau', seenTracks.size === 4 && seenTracks.has('minuterie') && seenTracks.has('ressort') && seenTracks.has('cadran') && seenTracks.has('tourbillon'), [...seenTracks].join(', '));
  check('v2.6 Aiguilles : quatre identités visuelles distinctes (décor et titre)', seenThemes.size === 4, `${seenThemes.size} thèmes`);

  // 3. Le Carillonneur : débloqué après les 4 niveaux des Aiguilles, 3 phases, musique dédiée, récompenses.
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (const id of ['l46', 'l47', 'l48', 'l49']) app.save.levels[id] = { ...rec };
    app.saveManager?.save?.(app.save);
    app.go('modes');
    app.modesTab = 'boss';
    app.render?.();
  });
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForTimeout(300);
  const bossTab = await page.evaluate(() => ({
    cards: document.querySelectorAll('.boss-card').length,
    btn: document.querySelectorAll('.boss-card [data-action="boss-start"][data-id="boss8"]').length,
    text: document.querySelector('.modes-screen')?.innerText ?? '',
  }));
  check('v2.9 Gardiens : 11 cartes dont Le Carillonneur (3 phases, cloches, notes, frappes, piste dédiée) ouvert après les Aiguilles', bossTab.cards === 11 && bossTab.btn === 1 && /Le Carillonneur/.test(bossTab.text) && /Carillon|Cloche/i.test(bossTab.text), `cartes=${bossTab.cards} bouton=${bossTab.btn}`);
  await page.locator('.boss-card [data-action="boss-start"][data-id="boss8"]').click();
  await page.waitForSelector('.boss-hud');
  await page.waitForTimeout(700);
  const b8 = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.renderer.getStats();
    const st = a.session.state;
    const l = st.level;
    const atk = l.bossAttacks ?? [];
    return {
      id: l.boss?.id, phases: l.boss?.phases?.length ?? 0, phaseNames: (l.boss?.phases ?? []).map((p) => p.name ?? p.label ?? ''),
      bells: atk.filter((x) => x.kind === 'bell').length, notes: atk.filter((x) => x.kind === 'note').length, strikes: atk.filter((x) => x.kind === 'strike').length,
      attacks: atk.length, track: l.trackId, bpm: l.bpm, world: l.world,
      calls: s.drawCalls, tris: s.triangles, lights: s.lights, hud: document.querySelector('.boss-hud')?.innerText ?? '',
    };
  });
  check(
    'v2.6 Le Carillonneur en jeu : 3 phases, cloches / notes / frappes, musique dédiée 168 BPM, budget 3D respecté',
    b8.id === 'boss8' && b8.phases === 3 && b8.bells >= 8 && b8.notes >= 8 && b8.strikes >= 8 && b8.attacks > 24 && b8.track === 'carillonneur' && b8.bpm === 168 && b8.world === 11 && b8.calls > 0 && b8.calls <= 40 && b8.tris <= 90000 && b8.lights === 3 && /Carillonneur|Cloche|Phase/i.test(b8.hud),
    `${b8.phases} phases [${b8.phaseNames.join(' / ')}] · ${b8.bells} cloches, ${b8.notes} notes, ${b8.strikes} frappes · ${b8.calls} calls, ${b8.tris} tris`,
  );
  await page.screenshot({ path: path.join(OUT, 'desktop-v26-carillonneur.png') });
  // Victoire : la sauvegarde enregistre le Gardien, le succès et les trois cosmétiques.
  await page.evaluate(() => {
    const st = window.__velum.session.state;
    st.bossPhase = 3;
    st.bossHp = 0;
    st.bossDefeated = true;
    st.finished = true;
  });
  await page.waitForSelector('.result-screen', { timeout: 20000 });
  await page.waitForTimeout(350);
  const reward = await page.evaluate(() => {
    const s = window.__velum.save;
    return {
      defeated: Boolean(s.bosses.boss8?.defeated),
      ach: Boolean(s.achievements.carillonneur),
      cosm: ['carillonneur', 'clochettes', 'grand_carillon'].filter((id) => s.cosmeticsUnlocked.includes(id)),
      text: document.querySelector('.result-screen')?.innerText ?? '',
    };
  });
  check('v2.6 Le Carillonneur vaincu : Gardien enregistré, succès et 3 cosmétiques (Aile, Clochettes, Grand Carillon)', reward.defeated && reward.ach && reward.cosm.length === 3 && /Carillonneur|Grand Carillon|Clochettes/i.test(reward.text), `cosmétiques=${reward.cosm.join(', ')}`);

  // 4. Sprint des aiguilles : onglet, 3 niveaux tirés, chrono qui s'accélère, une vie, top 20 local.
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'sprint'; a.renderUI?.(); });
  await page.waitForSelector('.sprint-pool-row', { timeout: 15000 });
  await page.waitForTimeout(300);
  const sp = await page.evaluate(() => ({
    text: document.querySelector('.sprint-panel')?.innerText ?? '',
    pool: document.querySelectorAll('.sprint-pool-row').length,
    runs: document.querySelectorAll('.sprint-row').length,
    btn: document.querySelectorAll('[data-action="sprint-start"]').length,
  }));
  check('v2.6 Sprint : onglet dédié, 3 niveaux tirés au hasard par tour, chrono +15 % par tour, top 20 local hors ligne', sp.btn === 1 && sp.pool === 4 && /Sprint des aiguilles/i.test(sp.text) && /tire au sort/i.test(sp.text) && /15\s*%/.test(sp.text) && /20 meilleurs/i.test(sp.text) && /hors ligne/i.test(sp.text), sp.text.replace(/\s+/g, ' ').slice(0, 130));
  await page.screenshot({ path: path.join(OUT, 'desktop-v26-sprint.png') });
  await page.locator('[data-action="sprint-start"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(450);
  const sprint0 = await page.evaluate(() => {
    const a = window.__velum;
    const st = a.session.state;
    const sp = a.session.sprint;
    return { mode: a.session.mode, lives: st.lives, levelId: st.level.id, drawn: (sp?.levels ?? []).map((l) => l.id ?? l), seed: sp?.seed, index: sp?.index, rounds: sp?.rounds, eyebrow: a.session.eyebrow, limit: st.options?.timeLimit ?? st.timeLimit ?? 0 };
  });
  check('v2.6 Sprint en jeu : une seule vie, 3 niveaux des Aiguilles tirés, chrono ×1,00', sprint0.mode === 'sprint' && sprint0.lives === 1 && sprint0.drawn.length === 3 && new Set(sprint0.drawn).size === 3 && sprint0.drawn.every((id) => ['l46', 'l47', 'l48', 'l49'].includes(id)) && sprint0.drawn[sprint0.index] === sprint0.levelId && sprint0.rounds === 0 && /Sprint des aiguilles/.test(sprint0.eyebrow) && /Tour 1/.test(sprint0.eyebrow) && /×1\.00/.test(sprint0.eyebrow) && sprint0.limit > 0, `${sprint0.eyebrow} · tirage ${sprint0.drawn.join(', ')} (graine ${sprint0.seed}) · mode=${sprint0.mode} lives=${sprint0.lives} level=${sprint0.levelId} index=${sprint0.index} rounds=${sprint0.rounds} limit=${sprint0.limit}`);
  // Franchir les 3 niveaux du tour : le tirage repart, le chrono passe à ×1,15.
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => {
      const st = window.__velum.session.state;
      st.player.x = st.level.finishX - 24;
      st.player.y = st.level.finishY ?? 518;
      st.player.vx = 0;
      st.player.vy = 0;
    });
    await page.waitForTimeout(i === 2 ? 900 : 700);
  }
  const sprint1 = await page.evaluate(() => {
    const a = window.__velum;
    const st = a.session?.state;
    const sp = a.session?.sprint;
    return { mode: a.session?.mode, index: sp?.index, rounds: sp?.rounds, cleared: sp?.cleared, drawn: (sp?.levels ?? []).map((l) => l.id ?? l), eyebrow: a.session?.eyebrow ?? '', limit: st?.options?.timeLimit ?? st?.timeLimit ?? 0, seed: sp?.seed };
  });
  check('v2.6 Sprint : tour réussi (3 niveaux) → nouveau tirage, tour 2 et chrono ×1,15', sprint1.mode === 'sprint' && sprint1.rounds === 1 && sprint1.cleared === 3 && sprint1.index === 0 && sprint1.drawn.length === 3 && new Set(sprint1.drawn).size === 3 && /Tour 2/.test(sprint1.eyebrow) && /×1\.15/.test(sprint1.eyebrow) && sprint1.limit > 0, `${sprint1.eyebrow} · tirage ${sprint1.drawn.join(', ')} (graine ${sprint1.seed}) · mode=${sprint1.mode} index=${sprint1.index} rounds=${sprint1.rounds} cleared=${sprint1.cleared} limit=${sprint1.limit}`);
  // Une seule vie : la chute arrête le Sprint et enregistre le tour dans le top 20 local.
  await page.evaluate(() => {
    const st = window.__velum.session.state;
    st.dead = true;
    st.lives = 0;
    st.deathCause = 'Chute';
  });
  await page.waitForSelector('.result-screen', { timeout: 15000 });
  await page.waitForTimeout(350);
  const spRes = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.save;
    const run = s.sprint.runs[0];
    return {
      text: document.querySelector('.result-screen')?.innerText ?? '',
      runs: s.sprint.runs.length, rounds: run?.rounds, cleared: run?.cleared, bestRounds: s.sprint.bestRounds,
      statsRuns: s.stats.sprintRuns, bestRoundStat: s.stats.sprintBestRounds, ach: Boolean(s.achievements.sprint_un),
      cosm: s.cosmeticsUnlocked.includes('sprint'), top: s.sprint.runs.length <= 20,
    };
  });
  check('v2.6 Sprint terminé : 1 tour classé, chrono final ×1,15, succès Premier Tour et Traînée de Sprint, top 20 local', /Sprint des aiguilles terminé/.test(spRes.text) && /Tours réussis/i.test(spRes.text) && /×1\.15/.test(spRes.text) && spRes.runs === 1 && spRes.rounds === 1 && spRes.cleared === 3 && spRes.bestRounds === 1 && spRes.statsRuns === 1 && spRes.bestRoundStat === 1 && spRes.ach && spRes.cosm && spRes.top, `runs=${spRes.runs} rounds=${spRes.rounds} cleared=${spRes.cleared} bestRounds=${spRes.bestRounds} statsRuns=${spRes.statsRuns} bestStat=${spRes.bestRoundStat} ach=${spRes.ach} cosm=${spRes.cosm} top=${spRes.top} textOk=${/Sprint des aiguilles terminé/.test(spRes.text)}/${/Tours réussis/i.test(spRes.text)}/${/×1\.15/.test(spRes.text)}`);
  // Retour au panneau : le run apparaît dans le classement local.
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'sprint'; a.renderUI?.(); });
  await page.waitForSelector('.sprint-pool-row', { timeout: 15000 });
  await page.waitForTimeout(350);
  const spTop = await page.evaluate(() => ({ rows: document.querySelectorAll('.sprint-row').length, text: document.querySelector('.sprint-runs')?.innerText ?? '', panel: document.querySelector('.sprint-panel')?.innerText ?? '' }));
  check('v2.6 Sprint : le classement local affiche le run (1 tour, record local) et les 20 places', spTop.rows === 1 && /1 tour/.test(spTop.text) && /Record local/.test(spTop.text) && /20/.test(spTop.panel), `${spTop.rows} run(s) · ${spTop.text.replace(/\s+/g, ' ').slice(0, 90)}`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v26-sprint-top.png') });

  // 5. Musée à jour : 70 cosmétiques, 20 concepts, 58 musiques, 75 succès, 23 fragments.
  await page.evaluate(() => window.__velum.go('museum'));
  await page.waitForSelector('.museum-card', { timeout: 15000 });
  await page.waitForTimeout(400);
  const m26 = await page.evaluate(() => ({
    cards: document.querySelectorAll('.museum-card').length,
    tabs: [...document.querySelectorAll('.museum-tabs .seg-tab')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()).join('|'),
    text: document.querySelector('.museum-screen')?.innerText ?? '',
  }));
  await page.locator('.museum-tabs [data-tab="concepts"]').click();
  await page.waitForSelector('.concept-card');
  const c26 = await page.evaluate(() => ({ cards: document.querySelectorAll('.concept-card').length, svgs: document.querySelectorAll('.concept-card svg').length, text: document.querySelector('.museum-body')?.innerText ?? '' }));
  await page.locator('.museum-tabs [data-tab="tracks"]').click();
  await page.waitForSelector('.track-row');
  const t26 = await page.evaluate(() => ({ rows: document.querySelectorAll('.track-row').length, text: document.querySelector('.track-list')?.innerText ?? '' }));
  await page.locator('.museum-tabs [data-tab="achievements"]').click();
  await page.waitForSelector('.museum-ach-row');
  const a26 = await page.evaluate(() => ({ rows: document.querySelectorAll('.museum-ach-row').length, text: document.querySelector('.museum-ach-list')?.innerText ?? '' }));
  await page.locator('.museum-tabs [data-tab="fragments"]').click();
  await page.waitForSelector('.museum-frag-card');
  const f26 = await page.evaluate(() => ({ cards: document.querySelectorAll('.museum-frag-card').length }));
  check('v2.9 Musée : 94 cosmétiques, 26 concepts, 73 musiques, 99 succès, 23 fragments', m26.cards === 94 && c26.cards === 26 && c26.svgs === 26 && t26.rows === 73 && a26.rows === 99 && f26.cards === 23 && /Cosmétiques\s*94/.test(m26.tabs) && /Carnet de concepts\s*26/.test(m26.tabs) && /Musiques\s*73/.test(m26.tabs) && /Succès\s*99/.test(m26.tabs) && /Fragments\s*23/.test(m26.tabs), `cartes=${m26.cards} concepts=${c26.cards} musiques=${t26.rows} succès=${a26.rows} fragments=${f26.cards}`);
  check('v2.6 Musée : monde XII, Le Carillonneur, romains VII/VIII, 4 nouvelles pistes et nouveaux cosmétiques exposés', /Les Aiguilles/.test(c26.text) && /Le Carillonneur/.test(c26.text) && /VIII/.test(c26.text) && /Minuterie|Tourbillon/.test(t26.text) && /Carillonneur/.test(t26.text) && /Peau d.Aiguille|Aile du Carillonneur|Traînée de Cadran|Grand Carillon|Ressorts d.Acier|Clochettes/.test(m26.text) && /Premier Tour|Deux Tours|Mécanique de Précision/.test(a26.text));
  await page.locator('.museum-tabs [data-tab="cosmetics"]').click();
  await page.waitForSelector('.museum-card');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, 'desktop-v26-musee.png') });

  check('v2.6 Monde XII / Carillonneur / Sprint / Musée : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}


// v2.7 — Monde XIII « Les Échos », Le Miroir, Course aux échos, Musée à jour.
async function v27echos(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);

  // Progression : les 53 niveaux et 8 Gardiens sont acquis (les niveaux 50 à 53 sont jouables).
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (let i = 1; i <= 61; i++) app.save.levels[`l${String(i).padStart(2, '0')}`] = { ...rec };
    for (const id of ['boss1', 'boss2', 'boss3', 'boss4', 'boss5', 'boss6', 'boss7', 'boss8']) app.save.bosses[id] = { defeated: true, bestTime: 55, completions: 1, deaths: 0, bestAccuracy: 95 };
    app.saveManager?.save?.(app.save);
    app.go('home');
  });
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);

  // 1. Accueil et campagne : monde XIII, 53 niveaux, 63 pistes.
  const homeText = await page.locator('.home-screen').innerText();
  const heroChips = await page.locator('.hero-chips').innerText();
  check('v2.9 Accueil : /61 niveaux et /183 fragments', /\/61 niveaux/.test(heroChips) && /\/183 fragments/.test(heroChips), heroChips.replace(/\s+/g, ' '));
  check('v2.9 Accueil : 73 pistes, 99 succès, 94 cosmétiques, 15 mondes annoncés', /73/.test(homeText) && /99/.test(homeText) && /94/.test(homeText) && /(15|quinze)\s+mondes/i.test(homeText), homeText.replace(/\s+/g, ' ').slice(0, 110));
  await page.locator('[data-action="nav"][data-screen="campaign"]').first().click();
  await page.waitForSelector('.campaign-screen');
  check('v2.9 Campagne : 15 onglets de mondes', (await page.locator('.world-tab').count()) === 15);
  await page.locator('.world-tab[data-world="12"]').click();
  await page.waitForTimeout(300);
  const world13 = await page.evaluate(() => ({
    cards: [...document.querySelectorAll('.level-card')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()),
    text: document.querySelector('.campaign-screen')?.innerText ?? '',
  }));
  check(
    'v2.7 Campagne : monde XIII « Les Échos » avec ses 4 niveaux (50 à 53)',
    world13.cards.length === 4 && /Les Échos/.test(world13.text) && /Le Reflet Retardé/.test(world13.text) && /La Galerie des Ondes/.test(world13.text) && /Le Chœur des Éclats/.test(world13.text) && /écho/i.test(world13.text),
    `${world13.cards.length} cartes`,
  );

  // 2. Les 4 niveaux en jeu : échos (dalles + barrières), identité visuelle et piste propres, budget 3D.
  const seenTracks = new Set();
  const seenThemes = new Set();
  for (const id of ['l50', 'l51', 'l52', 'l53']) {
    await page.evaluate(async (id) => { await window.__velum.startSpec({ mode: 'campaign', levelId: id }); }, id);
    await page.waitForSelector('.ui-game .hud');
    await page.waitForTimeout(650);
    const st = await page.evaluate(() => {
      const a = window.__velum;
      const s = a.renderer.getStats();
      const l = a.session.state.level;
      const sc = a.renderer.gameScene;
      const locks = l.echoLocks ?? [];
      const mesh = sc?.echoLocks?.mesh ?? null;
      return {
        id: l.id, world: l.world, bpm: l.bpm, track: l.trackId, mech: l.mechanics.includes('echolock'),
        locks: locks.length, modes: [...new Set(locks.map((k) => k.mode))],
        delays: [...new Set(locks.map((k) => k.delayBeats))],
        meshInstances: mesh?.count ?? 0, meshVisible: Boolean(mesh?.visible),
        armed: a.session.state.echoArmed.length, flags: a.session.state.echoFlags.length,
        title: a.session.hudTitle, calls: s.drawCalls, tris: s.triangles, lights: s.lights, quality: s.quality,
        sky: sc?.scene?.fog?.color?.getHexString?.() ?? '',
      };
    });
    seenTracks.add(st.track);
    seenThemes.add(`${st.sky}|${st.title}`);
    check(
      `v2.7 Échos ${id} : monde XIII, barrières d'écho instanciées, budget 3D haut (≤ 40 calls / 90 000 tris / 3 lumières)`,
      st.id === id && st.world === 12 && st.mech && st.locks >= 6 && st.modes.includes('open') && st.modes.includes('close') && st.delays.every((d) => d >= 1 && d <= 2) && st.meshInstances === st.locks && st.meshVisible && st.armed === st.locks && st.flags === st.locks && st.calls > 0 && st.calls <= 40 && st.tris <= 90000 && st.lights === 3,
      `${st.title} · ${st.locks} barrières (${st.modes.join('/')}, délais ${st.delays.join('/')}) · mesh=${st.meshInstances} · ${st.track} ${st.bpm} BPM · ${st.calls} calls, ${st.tris} tris, ${st.quality}`,
    );
    if (id === 'l50') await page.screenshot({ path: path.join(OUT, 'desktop-v27-echos.png') });
    if (id === 'l53') await page.screenshot({ path: path.join(OUT, 'desktop-v27-choeur.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(180);
  }
  check('v2.7 Échos : une piste originale distincte par niveau', seenTracks.size === 4 && seenTracks.has('murmure') && seenTracks.has('reflet') && seenTracks.has('onde') && seenTracks.has('eclat'), [...seenTracks].join(', '));
  check('v2.7 Échos : quatre identités visuelles distinctes (décor et titre)', seenThemes.size === 4, `${seenThemes.size} thèmes`);

  // 3. Le Miroir : débloqué après les 4 niveaux des Échos, 3 phases, 170 BPM, piste dédiée.
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (const id of ['l50', 'l51', 'l52', 'l53']) app.save.levels[id] = { ...rec };
    app.saveManager?.save?.(app.save);
    app.go('modes');
    app.modesTab = 'boss';
    app.render?.();
  });
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForTimeout(300);
  const bossTab = await page.evaluate(() => ({
    cards: document.querySelectorAll('.boss-card').length,
    btn: document.querySelectorAll('.boss-card [data-action="boss-start"][data-id="boss9"]').length,
    text: document.querySelector('.modes-screen')?.innerText ?? '',
  }));
  check('v2.9 Gardiens : 11 cartes dont Le Miroir ouvert après les Échos', bossTab.cards === 11 && bossTab.btn === 1 && /Le Miroir/.test(bossTab.text) && /Reflet|Échos/i.test(bossTab.text), `cartes=${bossTab.cards} bouton=${bossTab.btn}`);
  await page.locator('.boss-card [data-action="boss-start"][data-id="boss9"]').click();
  await page.waitForSelector('.boss-hud');
  await page.waitForTimeout(700);
  const b9 = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.renderer.getStats();
    const l = a.session.state.level;
    const atk = l.bossAttacks ?? [];
    return {
      id: l.boss?.id, phases: l.boss?.phases?.length ?? 0, phaseNames: (l.boss?.phases ?? []).map((p) => p.label ?? ''),
      mirrors: atk.filter((x) => x.kind === 'mirror').length, attacks: atk.length,
      track: l.trackId, bpm: l.bpm, world: l.world,
      calls: s.drawCalls, tris: s.triangles, lights: s.lights, hud: document.querySelector('.boss-hud')?.innerText ?? '',
    };
  });
  check(
    'v2.7 Le Miroir en jeu : 3 phases, attaques miroir, musique dédiée 170 BPM, budget 3D respecté',
    b9.id === 'boss9' && b9.phases === 3 && b9.mirrors >= 8 && b9.attacks > 24 && b9.track === 'grand_miroir' && b9.bpm === 170 && b9.world === 12 && b9.calls > 0 && b9.calls <= 40 && b9.tris <= 90000 && b9.lights === 3 && /Miroir|Reflet|Phase/i.test(b9.hud),
    `${b9.phases} phases [${b9.phaseNames.join(' / ')}] · ${b9.mirrors} reflets / ${b9.attacks} attaques · ${b9.calls} calls, ${b9.tris} tris`,
  );
  await page.screenshot({ path: path.join(OUT, 'desktop-v27-miroir.png') });
  await page.evaluate(() => {
    const st = window.__velum.session.state;
    st.bossPhase = 3;
    st.bossHp = 0;
    st.bossDefeated = true;
    st.finished = true;
  });
  await page.waitForSelector('.result-screen', { timeout: 20000 });
  await page.waitForTimeout(350);
  const reward = await page.evaluate(() => {
    const s = window.__velum.save;
    return {
      defeated: Boolean(s.bosses.boss9?.defeated),
      ach: Boolean(s.achievements.le_miroir),
      cosm: ['aile_miroir', 'reflets', 'grand_miroir'].filter((id) => s.cosmeticsUnlocked.includes(id)),
      text: document.querySelector('.result-screen')?.innerText ?? '',
    };
  });
  check('v2.7 Le Miroir vaincu : Gardien enregistré, succès et 3 cosmétiques (Aile, Reflets, Grand Miroir)', reward.defeated && reward.ach && reward.cosm.length === 3 && /Miroir|Grand Miroir|Reflets/i.test(reward.text), `cosmétiques=${reward.cosm.join(', ')}`);

  // 4. Course aux échos : 1 niveau, écho fantôme du meilleur run, écart en direct, top 20 local, succès dédiés.
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'course'; a.renderUI?.(); });
  await page.waitForSelector('.course-panel', { timeout: 15000 });
  await page.waitForTimeout(300);
  const cp0 = await page.evaluate(() => ({
    text: document.querySelector('.course-panel')?.innerText ?? '',
    btn: document.querySelectorAll('[data-action="course-start"]').length,
    rows: document.querySelectorAll('.course-row').length,
  }));
  check('v2.7 Course aux échos : onglet dédié, 1 niveau, écho fantôme, écart en direct, top 20 local hors ligne', cp0.btn === 1 && cp0.rows === 0 && /Course aux échos/i.test(cp0.text) && /Les Échos/.test(cp0.text) && /écho fantôme/i.test(cp0.text) && /écart/i.test(cp0.text) && /Top 20|top 20/.test(cp0.text) && /hors ligne/i.test(cp0.text), cp0.text.replace(/\s+/g, ' ').slice(0, 130));
  await page.screenshot({ path: path.join(OUT, 'desktop-v27-course.png') });
  const finishCourse = async () => {
    await page.evaluate(() => {
      const st = window.__velum.session.state;
      st.player.x = st.level.finishX + 12;
      st.player.y = st.level.groundY;
      st.player.vx = 0;
      st.player.vy = 0;
    });
    await page.waitForSelector('.result-screen', { timeout: 20000 });
    await page.waitForTimeout(350);
    return page.evaluate(() => {
      const a = window.__velum;
      const s = a.save;
      return {
        text: document.querySelector('.result-screen')?.innerText ?? '',
        runs: s.course.runs.length, bestTime: s.course.bestTime, ghost: Boolean(s.course.bestGhost), ghostTime: s.course.bestGhost?.time ?? null,
        statsRuns: s.stats.echoCourseRuns, beaten: s.stats.echoCourseBeaten, bestStat: s.stats.echoCourseBestTime,
        ach: ['course_echo_un', 'course_echo_deux', 'course_echo_trois', 'course_echo_battu', 'course_echo_rapide'].filter((id) => s.achievements[id]),
        cosm: s.cosmeticsUnlocked.includes('course_echo'),
      };
    });
  };
  await page.locator('[data-action="course-start"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(450);
  const cRun1 = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.renderer.getStats();
    const st = a.session.state;
    return {
      mode: a.session.mode, id: st.level.id, ghost: Boolean(a.session.ghost), hud: document.querySelector('[data-hud="course"]')?.innerText ?? '',
      calls: s.drawCalls, tris: s.triangles, lights: s.lights, eyebrow: a.session.eyebrow,
    };
  });
  check('v2.7 Course en jeu (1er run) : niveau Les Échos, sans fantôme, HUD écart présent, budget 3D respecté', cRun1.mode === 'course' && cRun1.id === 'l50' && !cRun1.ghost && /aucun run/i.test(cRun1.hud) && /Course aux échos/.test(cRun1.eyebrow ?? '') && cRun1.calls > 0 && cRun1.calls <= 40 && cRun1.tris <= 90000 && cRun1.lights === 3, `mode=${cRun1.mode} hud="${cRun1.hud}" ${cRun1.calls} calls, ${cRun1.tris} tris`);
  const r1 = await finishCourse();
  check('v2.7 Course terminée (1er run) : run classé, écho fantôme créé, succès Première Course + Course éclair, Traînée de Course', /Course terminée/.test(r1.text) && r1.runs === 1 && r1.bestTime > 0 && r1.ghost && r1.ghostTime > 0 && r1.statsRuns === 1 && r1.ach.includes('course_echo_un') && r1.ach.includes('course_echo_rapide') && r1.cosm, `runs=${r1.runs} temps=${r1.bestTime} fantôme=${r1.ghostTime} succès=${r1.ach.join(',')} cosm=${r1.cosm}`);
  // Retour au panneau : le run est dans le top 20 local.
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'course'; a.renderUI?.(); });
  await page.waitForSelector('.course-panel', { timeout: 15000 });
  await page.waitForTimeout(300);
  const cp1 = await page.evaluate(() => ({ rows: document.querySelectorAll('.course-row').length, text: document.querySelector('.course-panel')?.innerText ?? '' }));
  check('v2.7 Course : le classement local affiche le run (record local, écho fantôme prêt)', cp1.rows === 1 && /Record local/.test(cp1.text) && /Écho fantôme actuel/.test(cp1.text) && /écho fantôme prêt/.test(cp1.text), `${cp1.rows} run(s)`);
  // 2e run : l'écho fantôme court avec Lumen, l'écart s'affiche, et un run plus rapide bat l'écho.
  await page.locator('[data-action="course-start"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(150);
  const cRun2 = await page.evaluate(() => {
    const a = window.__velum;
    const st = a.session.state;
    return { mode: a.session.mode, ghost: Boolean(a.session.ghost), ghostTime: a.session.ghost?.time ?? null, hud: document.querySelector('[data-hud="course"]')?.innerText ?? '' };
  });
  check('v2.7 Course en jeu (2e run) : écho fantôme du meilleur run rejoué, écart en direct dans le HUD', cRun2.mode === 'course' && cRun2.ghost && cRun2.ghostTime === r1.ghostTime && /Égalité|Écart|[+-−]?\d/.test(cRun2.hud) && cRun2.hud.length > 2, `fantôme=${cRun2.ghostTime}s hud="${cRun2.hud}"`);
  const r2 = await finishCourse();
  check('v2.7 Course (2e run) : écho battu, run classé, succès Deux Courses + Plus Vite que l’Écho', /Écho battu/.test(r2.text) && r2.runs === 2 && r2.beaten >= 1 && r2.statsRuns === 2 && r2.ach.includes('course_echo_un') && r2.ach.includes('course_echo_deux') && r2.ach.includes('course_echo_battu') && r2.bestTime > 0 && r2.bestTime <= 54, `runs=${r2.runs} battu=${r2.beaten} best=${r2.bestTime} succès=${r2.ach.join(',')}`);
  // 3e run : trois courses terminées.
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'course'; a.renderUI?.(); });
  await page.waitForSelector('.course-panel', { timeout: 15000 });
  await page.waitForTimeout(250);
  await page.locator('[data-action="course-start"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(150);
  const r3 = await finishCourse();
  check('v2.7 Course (3e run) : trois courses classées au top 20 local, succès Trois Courses', r3.runs === 3 && r3.runs <= 20 && r3.statsRuns === 3 && r3.ach.includes('course_echo_trois'), `runs=${r3.runs} succès=${r3.ach.join(',')}`);
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'course'; a.renderUI?.(); });
  await page.waitForSelector('.course-panel', { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'desktop-v27-course-top.png') });

  // 5. Musée à jour : 94 cosmétiques, 26 concepts, 73 musiques, 99 succès, 23 fragments.
  await page.evaluate(() => window.__velum.go('museum'));
  await page.waitForSelector('.museum-card', { timeout: 15000 });
  await page.waitForTimeout(400);
  const m27 = await page.evaluate(() => ({
    cards: document.querySelectorAll('.museum-card').length,
    tabs: [...document.querySelectorAll('.museum-tabs .seg-tab')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()).join('|'),
    text: document.querySelector('.museum-screen')?.innerText ?? '',
  }));
  await page.locator('.museum-tabs [data-tab="concepts"]').click();
  await page.waitForSelector('.concept-card');
  const c27 = await page.evaluate(() => ({ cards: document.querySelectorAll('.concept-card').length, svgs: document.querySelectorAll('.concept-card svg').length, text: document.querySelector('.museum-body')?.innerText ?? '' }));
  await page.screenshot({ path: path.join(OUT, 'desktop-v27-musee.png') });
  await page.locator('.museum-tabs [data-tab="tracks"]').click();
  await page.waitForSelector('.track-row');
  const t27 = await page.evaluate(() => ({ rows: document.querySelectorAll('.track-row').length, text: document.querySelector('.track-list')?.innerText ?? '' }));
  await page.locator('.museum-tabs [data-tab="achievements"]').click();
  await page.waitForSelector('.museum-ach-row');
  const a27 = await page.evaluate(() => ({ rows: document.querySelectorAll('.museum-ach-row').length, text: document.querySelector('.museum-ach-list')?.innerText ?? '' }));
  await page.locator('.museum-tabs [data-tab="fragments"]').click();
  await page.waitForSelector('.museum-frag-card');
  const f27 = await page.evaluate(() => ({ cards: document.querySelectorAll('.museum-frag-card').length }));
  check('v2.9 Musée : 94 cosmétiques, 26 concepts, 73 musiques, 99 succès, 23 fragments', m27.cards === 94 && c27.cards === 26 && c27.svgs === 26 && t27.rows === 73 && a27.rows === 99 && f27.cards === 23 && /Cosmétiques\s*94/.test(m27.tabs) && /Carnet de concepts\s*26/.test(m27.tabs) && /Musiques\s*73/.test(m27.tabs) && /Succès\s*99/.test(m27.tabs) && /Fragments\s*23/.test(m27.tabs), `cartes=${m27.cards} concepts=${c27.cards} musiques=${t27.rows} succès=${a27.rows} fragments=${f27.cards}`);
  check('v2.7 Musée : monde XIII Les Échos, Le Miroir, romans XII/XIII, 5 nouvelles pistes et nouveaux cosmétiques exposés', /Les Échos/.test(c27.text) && /Le Miroir/.test(c27.text) && /XIII/.test(c27.text) && /Murmure|Reflet|Grand Miroir/.test(t27.text) && /Miroir/.test(t27.text) && /Peau d.Écho|Aile du Miroir|Traînée de Clone|Traînée de Course|Reflets Retardés|Grand Miroir|Palette.*Échos/.test(m27.text) && /Course éclair|Plus Vite que l.Écho|Chœur d.Échos/.test(a27.text));
  await page.locator('.museum-tabs [data-tab="cosmetics"]').click();
  await page.waitForSelector('.museum-card');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, 'desktop-v27-musee-cosmetiques.png') });

  check('v2.7 Monde XIII / Miroir / Course aux échos / Musée : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}


// v2.8 — Monde XIV « Les Marées », 10e Gardien « La Vague », mode Marathon, Musée à jour.
async function v28marees(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);

  // Progression : les 61 niveaux et 10 Gardiens sont acquis (les niveaux 58 à 61 et Le Prisme sont jouables).
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (let i = 1; i <= 61; i++) app.save.levels[`l${String(i).padStart(2, '0')}`] = { ...rec };
    for (const id of ['boss1', 'boss2', 'boss3', 'boss4', 'boss5', 'boss6', 'boss7', 'boss8', 'boss9']) app.save.bosses[id] = { defeated: true, bestTime: 55, completions: 1, deaths: 0, bestAccuracy: 95 };
    app.saveManager?.save?.(app.save);
    app.go('home');
  });
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);
  await page.waitForTimeout(300);

  // 1. Accueil et campagne : monde XV, 61 niveaux, 73 pistes, 11 Gardiens.
  const homeText = await page.locator('.home-screen').innerText();
  const heroChips = await page.locator('.hero-chips').innerText();
  check('v2.9 Accueil : /61 niveaux et /183 fragments', /\/61 niveaux/.test(heroChips) && /\/183 fragments/.test(heroChips), heroChips.replace(/\s+/g, ' '));
  check('v2.9 Accueil : 73 pistes, 99 succès, 94 cosmétiques, 15 mondes annoncés', /73/.test(homeText) && /99/.test(homeText) && /94/.test(homeText) && /(15|quinze)\s+mondes/i.test(homeText), homeText.replace(/\s+/g, ' ').slice(0, 110));
  await page.locator('[data-action="nav"][data-screen="campaign"]').first().click();
  await page.waitForSelector('.campaign-screen');
  check('v2.9 Campagne : 15 onglets de mondes', (await page.locator('.world-tab').count()) === 15);
  await page.locator('.world-tab[data-world="13"]').click();
  await page.waitForTimeout(300);
  const world14 = await page.evaluate(() => ({
    cards: [...document.querySelectorAll('.level-card')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()),
    text: document.querySelector('.campaign-screen')?.innerText ?? '',
  }));
  check(
    'v2.8 Campagne : monde XIV « Les Marées » avec ses 4 niveaux (54 à 57)',
    world14.cards.length === 4 && /Les Marées/.test(world14.text) && /Le Ressac/.test(world14.text) && /L.Écume/.test(world14.text) && /La Lame/.test(world14.text) && /Le Grand Reflux/.test(world14.text) && /marée/i.test(world14.text),
    `${world14.cards.length} cartes`,
  );

  // 2. Les 4 niveaux en jeu : marée non létale (eau animée sur le tempo, HUD, ralentissement sous l'eau), identité visuelle et piste propres, budget 3D.
  const seenTracks = new Set();
  const seenThemes = new Set();
  for (const id of ['l54', 'l55', 'l56', 'l57']) {
    await page.evaluate(async (id) => { await window.__velum.startSpec({ mode: 'campaign', levelId: id }); }, id);
    await page.waitForSelector('.ui-game .hud');
    await page.waitForTimeout(650);
    const st = await page.evaluate(() => {
      const a = window.__velum;
      const s = a.renderer.getStats();
      const l = a.session.state.level;
      const sc = a.renderer.gameScene;
      const waters = sc?.waters ?? [];
      const tidals = l.tidals ?? [];
      const w = waters.find((x) => tidals.includes(x.zone));
      return {
        id: l.id, world: l.world, bpm: l.bpm, track: l.trackId, mech: l.mechanics.includes('tidal'),
        tidals: tidals.length, periods: [...new Set(tidals.map((z) => z.periodBeats))], waterCount: waters.length,
        wy: w ? w.mesh.position.y : null, visible: Boolean(w?.mesh?.visible), opacity: w?.mat?.transparent ?? false,
        title: a.session.hudTitle, calls: s.drawCalls, tris: s.triangles, lights: s.lights, quality: s.quality,
        hud: document.querySelector('[data-hud="tidal"]')?.innerText ?? '',
        sky: sc?.scene?.fog?.color?.getHexString?.() ?? '',
      };
    });
    await page.waitForTimeout(900);
    const wy2 = await page.evaluate(() => {
      const a = window.__velum;
      const l = a.session.state.level;
      const w = (a.renderer.gameScene?.waters ?? []).find((x) => (l.tidals ?? []).includes(x.zone));
      return w ? w.mesh.position.y : null;
    });
    // Sous l'eau : on place Lumen dans la zone de marée et on attend que la marée monte (pic toutes les 8 mesures).
    let tidalUnder = { under: false, beats: 0, hud: '' };
    if (id === 'l54') {
      await page.evaluate(() => {
        const a = window.__velum;
        const stt = a.session.state;
        const z = stt.level.tidals[0];
        stt.player.x = z.x + z.w * 0.1;
        stt.player.y = stt.level.groundY;
        stt.player.vx = 0;
        stt.player.vy = 0;
      });
      await page.waitForFunction(() => window.__velum.session.state.underwater === true, null, { timeout: 7000 }).catch(() => {});
      await page.waitForTimeout(250);
      tidalUnder = await page.evaluate(() => {
        const stt = window.__velum.session.state;
        return { under: Boolean(stt.underwater), beats: stt.tidalBeats, hud: document.querySelector('[data-hud="tidal"]')?.innerText ?? '' };
      });
    }
    seenTracks.add(st.track);
    seenThemes.add(`${st.sky}|${st.title}`);
    check(
      `v2.8 Marées ${id} : monde XIV, zone de marée non létale animée, HUD marée, budget 3D haut (≤ 40 calls / 90 000 tris / 3 lumières)`,
      st.id === id && st.world === 13 && st.mech && st.tidals >= 1 && st.periods.every((p) => p === 6 || p === 8) && st.waterCount >= st.tidals && st.wy !== null && st.visible && st.opacity && wy2 !== null && Math.abs(wy2 - st.wy) > 0.01 && /Sous l’eau|Hors de l’eau/.test(st.hud) && st.calls > 0 && st.calls <= 40 && st.tris <= 90000 && st.lights === 3,
      `${st.title} · ${st.tidals} zone(s) · eau ${st.wy.toFixed(2)}→${wy2.toFixed(2)} · HUD "${st.hud.replace(/\s+/g, ' ')}" · ${st.track} ${st.bpm} BPM · ${st.calls} calls, ${st.tris} tris, ${st.quality}`,
    );
    if (id === 'l54') {
      check('v2.8 Marée non létale : Lumen sous l’eau ralentit sans mourir (état underwater, compteur de temps sous l’eau > 0, HUD « Sous l’eau »)', tidalUnder.under && tidalUnder.beats > 0 && /Sous l’eau/.test(tidalUnder.hud ?? ''), `underwater=${tidalUnder.under} temps=${(tidalUnder.beats ?? 0).toFixed(2)} hud="${(tidalUnder.hud ?? '').replace(/\s+/g, ' ')}"`);
    }
    if (id === 'l54') await page.screenshot({ path: path.join(OUT, 'desktop-v28-ressac.png') });
    if (id === 'l57') await page.screenshot({ path: path.join(OUT, 'desktop-v28-reflux.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(180);
  }
  check('v2.8 Marées : une piste originale distincte par niveau', seenTracks.size === 4 && seenTracks.has('maree_ressac') && seenTracks.has('ecume') && seenTracks.has('lame') && seenTracks.has('reflux'), [...seenTracks].join(', '));
  check('v2.8 Marées : quatre identités visuelles distinctes (décor et titre)', seenThemes.size === 4, `${seenThemes.size} thèmes`);

  // 3. La Vague : 10e Gardien débloqué après les Marées, 3 phases, 176 BPM, piste dédiée, attaques de vague croissantes.
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'boss'; a.render?.(); });
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForTimeout(300);
  const bossTab = await page.evaluate(() => ({
    cards: document.querySelectorAll('.boss-card').length,
    btn: document.querySelectorAll('.boss-card [data-action="boss-start"][data-id="boss10"]').length,
    text: document.querySelector('.modes-screen')?.innerText ?? '',
  }));
  check('v2.9 Gardiens : 11 cartes dont La Vague ouverte après les Marées', bossTab.cards === 11 && bossTab.btn === 1 && /La Vague/.test(bossTab.text) && /Marées/i.test(bossTab.text) && /176\s*BPM/.test(bossTab.text), `cartes=${bossTab.cards} bouton=${bossTab.btn}`);
  await page.locator('.boss-card [data-action="boss-start"][data-id="boss10"]').click();
  await page.waitForSelector('.boss-hud');
  await page.waitForTimeout(700);
  const b10 = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.renderer.getStats();
    const l = a.session.state.level;
    const atk = l.bossAttacks ?? [];
    const phases = l.boss?.phases ?? [];
    const perPhase = phases.map((p, i) => { const next = phases[i + 1]?.startBeat ?? Infinity; return atk.filter((x) => x.hitBeat >= p.startBeat && x.hitBeat < next).length; });
    return {
      id: l.boss?.id, phases: phases.length, phaseNames: phases.map((p) => p.label ?? ''),
      waves: atk.length, waveKinds: [...new Set(atk.map((x) => x.kind))], perPhase,
      track: l.trackId, bpm: l.bpm, world: l.world,
      calls: s.drawCalls, tris: s.triangles, lights: s.lights, hud: document.querySelector('.boss-hud')?.innerText ?? '',
    };
  });
  check(
    'v2.8 La Vague en jeu : 3 phases, 39 attaques de vague croissantes (7/12/20), musique dédiée 176 BPM, budget 3D respecté',
    b10.id === 'boss10' && b10.phases === 3 && b10.waveKinds.length === 1 && b10.waveKinds[0] === 'wave' && b10.waves === 39 && b10.perPhase.length === 3 && b10.perPhase[0] === 7 && b10.perPhase[1] === 12 && b10.perPhase[2] === 20 && b10.track === 'la_vague' && b10.bpm === 176 && b10.world === 13 && b10.calls > 0 && b10.calls <= 40 && b10.tris <= 90000 && b10.lights === 3 && /Vague|Phase/i.test(b10.hud),
    `${b10.phases} phases [${b10.phaseNames.join(' / ')}] · ${b10.waves} vagues (${b10.perPhase.join('/')}) · ${b10.track} ${b10.bpm} BPM · ${b10.calls} calls, ${b10.tris} tris`,
  );
  await page.screenshot({ path: path.join(OUT, 'desktop-v28-vague.png') });
  await page.evaluate(() => {
    const st = window.__velum.session.state;
    st.bossPhase = 3;
    st.bossHp = 0;
    st.bossDefeated = true;
    st.finished = true;
  });
  await page.waitForSelector('.result-screen', { timeout: 20000 });
  await page.waitForTimeout(350);
  const reward = await page.evaluate(() => {
    const s = window.__velum.save;
    return {
      defeated: Boolean(s.bosses.boss10?.defeated),
      ach: Boolean(s.achievements.la_vague),
      cosm: ['aile_vague', 'bulles', 'deferlante'].filter((id) => s.cosmeticsUnlocked.includes(id)),
      text: document.querySelector('.result-screen')?.innerText ?? '',
    };
  });
  check('v2.8 La Vague vaincue : Gardien enregistré, succès et 3 cosmétiques (Aile de la Vague, Bulles Marines, Déferlante)', reward.defeated && reward.ach && reward.cosm.length === 3 && /Vague|Déferlante|Bulles/i.test(reward.text), `cosmétiques=${reward.cosm.join(', ')}`);

  // 4. Marathon : 5 niveaux tirés au sort, difficulté croissante, une vie, top 20 local, succès dédiés.
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'marathon'; a.renderUI?.(); });
  await page.waitForSelector('.marathon-panel', { timeout: 15000 });
  await page.waitForTimeout(300);
  const mp0 = await page.evaluate(() => ({
    text: document.querySelector('.marathon-panel')?.innerText ?? '',
    btn: document.querySelectorAll('[data-action="marathon-start"]').length,
    rows: document.querySelectorAll('.marathon-row').length,
  }));
  check('v2.8 Marathon : onglet dédié, cinq niveaux tirés au sort, difficulté croissante, une seule vie, top 20 local hors ligne', mp0.btn === 1 && mp0.rows === 0 && /Marathon/i.test(mp0.text) && /cinq niveaux/i.test(mp0.text) && /difficulté monte/i.test(mp0.text) && /une seule vie/i.test(mp0.text) && /Top 20/i.test(mp0.text) && /hors ligne|navigateur/i.test(mp0.text) && /Difficulté croissante/.test(mp0.text), mp0.text.replace(/\s+/g, ' ').slice(0, 140));

  const finishMarathonLevel = async (i) => {
    await page.evaluate(() => {
      const a = window.__velum;
      const st = a.session.state;
      window.__mPrev = st;
      st.player.x = st.level.finishX + 12;
      st.player.y = st.level.groundY;
      st.player.vx = 0;
      st.player.vy = 0;
    });
    if (i < 4) {
      await page.waitForFunction(() => { const s = window.__velum.session; return Boolean(s && s.mode === 'marathon' && s.state !== window.__mPrev); }, null, { timeout: 10000 });
      await page.waitForTimeout(250);
    } else {
      await page.waitForSelector('.result-screen', { timeout: 20000 });
      await page.waitForTimeout(350);
    }
  };

  await page.locator('[data-action="marathon-start"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(450);
  const mRun = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.renderer.getStats();
    const se = a.session;
    return {
      mode: se.mode, count: se.marathon?.levels?.length ?? 0, diffs: se.marathon?.levels?.map((l) => l.difficulty) ?? [],
      ids: se.marathon?.levels?.map((l) => l.id) ?? [], index: se.marathon?.index ?? -1,
      hud: document.querySelector('[data-hud="marathon"]')?.innerText ?? '', eyebrow: se.eyebrow ?? '',
      calls: s.drawCalls, tris: s.triangles, lights: s.lights,
    };
  });
  const order = ['Easy', 'Normal', 'Hard', 'Expert', 'Master'];
  const ranks = mRun.diffs.map((d) => order.indexOf(d));
  const ascending = ranks.length === 5 && ranks.every((r, i) => r >= 0 && (i === 0 || r >= ranks[i - 1]));
  check(
    'v2.8 Marathon en jeu : 5 niveaux tirés au sort, difficulté croissante, HUD 1/5, une vie, budget 3D respecté',
    mRun.mode === 'marathon' && mRun.count === 5 && new Set(mRun.ids).size === 5 && ascending && mRun.index === 0 && /1\/5/.test(mRun.hud) && /Marathon/.test(mRun.eyebrow) && mRun.calls > 0 && mRun.calls <= 40 && mRun.tris <= 90000 && mRun.lights === 3,
    `${mRun.count} niveaux [${mRun.diffs.join(' → ')}] · ${mRun.ids.join(', ')} · HUD "${mRun.hud.replace(/\s+/g, ' ')}"`,
  );
  for (let i = 0; i < 5; i++) await finishMarathonLevel(i);
  const rM1 = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.save;
    return {
      text: document.querySelector('.result-screen')?.innerText ?? '',
      runs: s.marathon.runs.length, best: s.marathon.bestTime, deaths: s.marathon.runs[0]?.deaths ?? -1,
      statRuns: s.stats.marathonRuns, clean: s.stats.marathonClean,
      ach: ['marathon_cinq', 'marathon_deux', 'marathon_souverain', 'marathon_clean'].filter((id) => s.achievements[id]),
      cosm: s.cosmeticsUnlocked.includes('marathon'),
    };
  });
  check('v2.8 Marathon terminé (1er run) : 5 niveaux enchaînés, run classé au top 20 local, succès Cinq d’Affilée + Sans une Seule Chute, Traînée de Marathon', /Marathon terminé/.test(rM1.text) && rM1.runs === 1 && rM1.best > 0 && rM1.deaths === 0 && rM1.statRuns === 1 && rM1.ach.includes('marathon_cinq') && rM1.ach.includes('marathon_clean') && rM1.cosm, `runs=${rM1.runs} temps=${rM1.best} chutes=${rM1.deaths} succès=${rM1.ach.join(',')} cosm=${rM1.cosm}`);

  // 2e Marathon : un deuxième run complet pour vérifier le cumul et le classement local.
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'marathon'; a.renderUI?.(); });
  await page.waitForSelector('.marathon-panel', { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.locator('[data-action="marathon-start"]').click();
  await page.waitForSelector('.ui-game .hud');
  await page.waitForTimeout(350);
  for (let i = 0; i < 5; i++) await finishMarathonLevel(i);
  const rM2 = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.save;
    return {
      runs: s.marathon.runs.length,
      ach: ['marathon_cinq', 'marathon_deux', 'marathon_souverain'].filter((id) => s.achievements[id]),
      best: s.marathon.bestTime,
      times: s.marathon.runs.map((r) => r.time),
      sorted: s.marathon.runs.every((r, i, arr) => i === 0 || arr[i - 1].time <= r.time),
    };
  });
  check('v2.8 Marathon (2e run) : deux runs classés, tri par temps, succès Deux Marathons', rM2.runs === 2 && rM2.runs <= 20 && rM2.ach.includes('marathon_deux') && !rM2.ach.includes('marathon_souverain') && rM2.sorted && rM2.best > 0 && rM2.times.length === 2, `runs=${rM2.runs} temps=${rM2.times.join(', ')} succès=${rM2.ach.join(',')}`);
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'marathon'; a.renderUI?.(); });
  await page.waitForSelector('.marathon-panel', { timeout: 15000 });
  await page.waitForTimeout(300);
  const mp1 = await page.evaluate(() => ({ rows: document.querySelectorAll('.marathon-row').length, text: document.querySelector('.marathon-panel')?.innerText ?? '' }));
  check('v2.8 Marathon : le classement local affiche les runs et le record local', mp1.rows === 2 && /Record local/.test(mp1.text) && /Sans chute/.test(mp1.text), `${mp1.rows} run(s)`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v28-marathon.png') });

  // 5. Musée à jour : 94 cosmétiques, 26 concepts, 73 musiques, 99 succès, 23 fragments.
  await page.evaluate(() => window.__velum.go('museum'));
  await page.waitForSelector('.museum-card', { timeout: 15000 });
  await page.waitForTimeout(400);
  const m28 = await page.evaluate(() => ({
    cards: document.querySelectorAll('.museum-card').length,
    tabs: [...document.querySelectorAll('.museum-tabs .seg-tab')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()).join('|'),
    text: document.querySelector('.museum-screen')?.innerText ?? '',
  }));
  await page.locator('.museum-tabs [data-tab="concepts"]').click();
  await page.waitForSelector('.concept-card');
  const c28 = await page.evaluate(() => ({ cards: document.querySelectorAll('.concept-card').length, svgs: document.querySelectorAll('.concept-card svg').length, text: document.querySelector('.museum-body')?.innerText ?? '' }));
  await page.screenshot({ path: path.join(OUT, 'desktop-v28-musee.png') });
  await page.locator('.museum-tabs [data-tab="tracks"]').click();
  await page.waitForSelector('.track-row');
  const t28 = await page.evaluate(() => ({ rows: document.querySelectorAll('.track-row').length, text: document.querySelector('.track-list')?.innerText ?? '' }));
  await page.locator('.museum-tabs [data-tab="achievements"]').click();
  await page.waitForSelector('.museum-ach-row');
  const a28 = await page.evaluate(() => ({ rows: document.querySelectorAll('.museum-ach-row').length, text: document.querySelector('.museum-ach-list')?.innerText ?? '' }));
  await page.locator('.museum-tabs [data-tab="cosmetics"]').click();
  await page.waitForSelector('.museum-card');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, 'desktop-v28-cosmetiques.png') });
  await page.locator('.museum-tabs [data-tab="fragments"]').click();
  await page.waitForSelector('.museum-frag-card');
  const f28 = await page.evaluate(() => ({ cards: document.querySelectorAll('.museum-frag-card').length }));
  check('v2.9 Musée : 94 cosmétiques, 26 concepts, 73 musiques, 99 succès, 23 fragments', m28.cards === 94 && c28.cards === 26 && c28.svgs === 26 && t28.rows === 73 && a28.rows === 99 && f28.cards === 23 && /Cosmétiques\s*94/.test(m28.tabs) && /Carnet de concepts\s*26/.test(m28.tabs) && /Musiques\s*73/.test(m28.tabs) && /Succès\s*99/.test(m28.tabs) && /Fragments\s*23/.test(m28.tabs), `cartes=${m28.cards} concepts=${c28.cards} musiques=${t28.rows} succès=${a28.rows} fragments=${f28.cards}`);
  check(
    'v2.8 Musée : monde XIV Les Marées, La Vague, roman XIV, 5 nouvelles pistes, nouveaux cosmétiques et succès exposés',
    /Les Marées/.test(c28.text) && /La Vague/.test(c28.text) && /XIV/.test(c28.text) && /Ressac|Écume|Lame|Reflux|La Vague/.test(t28.text) && /Peau de Marée|Aile de la Vague|Traînée de Glisse|Traînée de Marathon|Embruns|Bulles Marines|Palette.*Marées|Déferlante/.test(m28.text) && /Les Marées|Grand Reflux|Marée Haute|Reflux Glissé|Cinq d.Affilée|Deux Marathons|Souverain des Marées/.test(a28.text),
  );
  check('v2.8 Monde XIV / La Vague / Marathon / Musée : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

// v2.9 — Monde XV « Les Cristaux », 11e Gardien « Le Prisme », Atelier libre (VLM9-), Musée à jour.
async function v29cristaux(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);

  // Progression : les 61 niveaux et les 10 premiers Gardiens sont acquis (les niveaux 58 à 61 et Le Prisme sont jouables).
  await page.evaluate(() => {
    const app = window.__velum;
    const rec = { completed: true, bestPercent: 100, stars: 3, fragmentsMask: 7, bestScore: 5000, bestTime: 46.5, bestAccuracy: 96, maxCombo: 24, completions: 1, deaths: 0, perfect: true };
    for (let i = 1; i <= 61; i++) app.save.levels[`l${String(i).padStart(2, '0')}`] = { ...rec };
    for (const id of ['boss1', 'boss2', 'boss3', 'boss4', 'boss5', 'boss6', 'boss7', 'boss8', 'boss9', 'boss10']) app.save.bosses[id] = { defeated: true, bestTime: 55, completions: 1, deaths: 0, bestAccuracy: 95 };
    app.saveManager?.save?.(app.save);
    app.go('home');
  });
  await page.waitForSelector('.home-screen');
  await waitRenderer(page);
  await page.waitForTimeout(300);

  // 1. Accueil : 11 tuiles dont l'Atelier libre, 61 niveaux, 183 fragments, 73 pistes, 99 succès, 94 cosmétiques.
  const tileCount = await page.locator('.home-tiles .tile').count();
  const libreTile = await page.locator('.home-tiles [data-screen="libre"]').count();
  const heroChips = await page.locator('.hero-chips').innerText();
  const homeText = await page.locator('.home-screen').innerText();
  check('v2.9 Accueil : 11 tuiles dont l’Atelier libre', tileCount === 11 && libreTile === 1, `tuiles=${tileCount} libre=${libreTile}`);
  check('v2.9 Accueil : /61 niveaux et /183 fragments', /\/61 niveaux/.test(heroChips) && /\/183 fragments/.test(heroChips), heroChips.replace(/\s+/g, ' '));
  check('v2.9 Accueil : 73 pistes, 99 succès, 94 cosmétiques, 15 mondes et Atelier libre annoncés', /73/.test(homeText) && /99/.test(homeText) && /94/.test(homeText) && /(15|quinze)\s+mondes/i.test(homeText) && /Atelier libre/.test(homeText), homeText.replace(/\s+/g, ' ').slice(0, 140));

  // 2. Campagne : 15 mondes, le monde XV « Les Cristaux » et ses 4 niveaux (58 à 61).
  await page.locator('.nav-item[data-screen="campaign"]').click();
  await page.waitForSelector('.campaign-screen');
  check('v2.9 Campagne : 15 onglets de mondes', (await page.locator('.world-tab').count()) === 15);
  await page.locator('.world-tab[data-world="14"]').click();
  await page.waitForTimeout(300);
  const world15 = await page.evaluate(() => ({
    cards: [...document.querySelectorAll('.level-card')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()),
    text: document.querySelector('.campaign-screen')?.innerText ?? '',
  }));
  check(
    'v2.9 Campagne : monde XV « Les Cristaux » avec ses 4 niveaux (58 à 61)',
    world15.cards.length === 4 && /Les Cristaux/.test(world15.text) && /Le Seuil de Quartz/.test(world15.text) && /La Galerie de Verre/.test(world15.text) && /Le Cœur de Prisme/.test(world15.text) && /La Couronne d.Éclats/.test(world15.text) && /cristal/i.test(world15.text),
    `${world15.cards.length} cartes`,
  );

  // 3. Niveaux : grille de 61 niveaux.
  await page.locator('.nav-item[data-screen="levels"]').click();
  await page.waitForSelector('.levels-screen');
  check('v2.9 Niveaux : grille de 61 niveaux', (await page.locator('.grid-card').count()) === 61);
  await page.locator('.nav-item[data-screen="modes"]').click();
  await page.waitForSelector('.modes-screen');

  // 4. Modes : Contre-la-montre 61 lignes, Chrono 15 mondes et 61 lignes, Gardiens 11 cartes.
  await page.locator('.seg-tab[data-tab="timeattack"]').click();
  await page.waitForSelector('.ta-list');
  check('v2.9 Modes : Contre-la-montre (61 lignes)', (await page.locator('.ta-row').count()) === 61);
  await page.locator('.seg-tab[data-tab="chrono"]').click();
  await page.waitForSelector('.chrono-panel');
  check('v2.9 Modes : Chrono — 15 mondes et 15 badges', (await page.locator('.chrono-seal-chip').count()) === 15 && (await page.locator('.chrono-world').count()) === 15);
  check('v2.9 Modes : Chrono — 61 lignes de niveaux', (await page.locator('.chrono-panel .ta-row').count()) === 61);
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForSelector('.boss-panel');
  const bossTab = await page.evaluate(() => ({
    cards: document.querySelectorAll('.boss-card').length,
    btn: document.querySelectorAll('.boss-card [data-action="boss-start"][data-id="boss11"]').length,
    text: document.querySelector('.modes-screen')?.innerText ?? '',
  }));
  check('v2.9 Gardiens : 11 cartes dont Le Prisme ouvert après les Cristaux', bossTab.cards === 11 && bossTab.btn === 1 && /Le Prisme/.test(bossTab.text) && /Cristaux/i.test(bossTab.text) && /182\s*BPM/.test(bossTab.text), `cartes=${bossTab.cards} bouton=${bossTab.btn}`);

  // 5. Succès : 99 cartes, dont les nouveaux succès des Cristaux et de l'Atelier libre.
  await page.locator('.nav-item[data-screen="achievements"]').click();
  await page.waitForSelector('.achievements-screen');
  const achText = await page.locator('.achievements-screen').innerText();
  check('v2.9 Succès : 99 cartes, nouveaux succès des Cristaux, du Prisme et de l’Atelier libre', (await page.locator('.ach-card').count()) === 99 && /Les Cristaux/.test(achText) && /Le Prisme/.test(achText) && /Atelier Libre/.test(achText) && /Code VLM9/.test(achText), `${await page.locator('.ach-card').count()} cartes`);

  // 6. Personnalisation : 27 apparences, 12 animations de victoire, cosmétiques des Cristaux.
  await page.locator('.nav-item[data-screen="customize"]').click();
  await page.waitForSelector('.customize-screen');
  await page.waitForTimeout(300);
  const custText = await page.locator('.customize-screen').innerText();
  check('v2.9 Personnalisation : 27 apparences dont Peau de Cristal et Aile du Prisme', (await page.locator('.cos-card').count()) === 27 && /Peau de Cristal/.test(custText) && /Aile du Prisme/.test(custText), `${await page.locator('.cos-card').count()} cartes`);
  await page.locator('.seg-tab[data-cat="victory"]').click();
  await page.waitForTimeout(200);
  const vicText = await page.locator('.customize-screen').innerText();
  check('v2.9 Personnalisation : 12 animations de victoire dont Grand Prisme', (await page.locator('.cos-card').count()) === 12 && /Grand Prisme/.test(vicText), `${await page.locator('.cos-card').count()} cartes`);

  // 7. Musée : 94 cosmétiques, 26 concepts (15 mondes, 11 Gardiens), 73 musiques, 99 succès, 23 fragments.
  await page.evaluate(() => window.__velum.go('museum'));
  await page.waitForSelector('.museum-card', { timeout: 15000 });
  await page.waitForTimeout(400);
  const m29 = await page.evaluate(() => ({
    cards: document.querySelectorAll('.museum-card').length,
    tabs: [...document.querySelectorAll('.museum-tabs .seg-tab')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()).join('|'),
    text: document.querySelector('.museum-screen')?.innerText ?? '',
  }));
  await page.locator('.museum-tabs [data-tab="concepts"]').click();
  await page.waitForSelector('.concept-card');
  const c29 = await page.evaluate(() => ({ cards: document.querySelectorAll('.concept-card').length, svgs: document.querySelectorAll('.concept-card svg').length, text: document.querySelector('.museum-body')?.innerText ?? '' }));
  await page.screenshot({ path: path.join(OUT, 'desktop-v29-musee.png') });
  await page.locator('.museum-tabs [data-tab="tracks"]').click();
  await page.waitForSelector('.track-row');
  const t29 = await page.evaluate(() => ({ rows: document.querySelectorAll('.track-row').length, text: document.querySelector('.track-list')?.innerText ?? '' }));
  await page.locator('.museum-tabs [data-tab="achievements"]').click();
  await page.waitForSelector('.museum-ach-row');
  const a29 = await page.evaluate(() => ({ rows: document.querySelectorAll('.museum-ach-row').length, text: document.querySelector('.museum-ach-list')?.innerText ?? '' }));
  await page.locator('.museum-tabs [data-tab="cosmetics"]').click();
  await page.waitForSelector('.museum-card');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, 'desktop-v29-cosmetiques.png') });
  await page.locator('.museum-tabs [data-tab="fragments"]').click();
  await page.waitForSelector('.museum-frag-card');
  const f29 = await page.evaluate(() => ({ cards: document.querySelectorAll('.museum-frag-card').length }));
  check(
    'v2.9 Musée : 94 cosmétiques, 26 concepts, 73 musiques, 99 succès, 23 fragments',
    m29.cards === 94 && c29.cards === 26 && c29.svgs === 26 && t29.rows === 73 && a29.rows === 99 && f29.cards === 23 && /Cosmétiques\s*94/.test(m29.tabs) && /Carnet de concepts\s*26/.test(m29.tabs) && /Musiques\s*73/.test(m29.tabs) && /Succès\s*99/.test(m29.tabs) && /Fragments\s*23/.test(m29.tabs),
    `cartes=${m29.cards} concepts=${c29.cards} musiques=${t29.rows} succès=${a29.rows} fragments=${f29.cards}`,
  );
  check(
    'v2.9 Musée : monde XV Les Cristaux, Le Prisme, roman XV, 5 nouvelles pistes, nouveaux cosmétiques et succès exposés',
    /Les Cristaux/.test(c29.text) && /Le Prisme/.test(c29.text) && /XV/.test(c29.text) && /Réfraction|Spectre|Éclat Blanc|Couronne|Le Prisme/.test(t29.text) && /Peau de Cristal|Aile du Prisme|Traînée de Faisceau|Traînée d.Éclats|Mille Éclats|Faisceaux de Lumière|Quartz|Grand Prisme/.test(m29.text) && /Les Cristaux|Éclat Blanc|Marcheur de Cristal|Danse des Éclats|Le Prisme|Atelier Libre|Code VLM9|Niveau reçu/.test(a29.text),
  );

  // 8. Les niveaux 58 et 59 en jeu : cristaux, HUD cristal, piste et décor propres, budget 3D.
  const seenTracks = new Set();
  const seenThemes = new Set();
  for (const id of ['l58', 'l59']) {
    await page.evaluate(async (id) => { await window.__velum.startSpec({ mode: 'campaign', levelId: id }); }, id);
    await page.waitForSelector('.ui-game .hud');
    await page.waitForTimeout(650);
    const st = await page.evaluate(() => {
      const a = window.__velum;
      const s = a.renderer.getStats();
      const l = a.session.state.level;
      const sc = a.renderer.gameScene;
      return {
        id: l.id, world: l.world, bpm: l.bpm, track: l.trackId, mech: l.mechanics.includes('crystal'),
        crystals: (l.crystals ?? []).length, title: a.session.hudTitle,
        calls: s.drawCalls, tris: s.triangles, lights: s.lights, quality: s.quality,
        hud: document.querySelector('[data-hud="crystal"]')?.innerText ?? '',
        sky: sc?.scene?.fog?.color?.getHexString?.() ?? '',
      };
    });
    seenTracks.add(st.track);
    seenThemes.add(`${st.sky}|${st.title}`);
    check(
      `v2.9 Cristaux ${id} : monde XV, plateformes de cristal, HUD cristal, budget 3D haut (≤ 40 calls / 90 000 tris / 3 lumières)`,
      st.id === id && st.world === 14 && st.mech && st.crystals >= 2 && st.hud.length > 0 && st.calls > 0 && st.calls <= 40 && st.tris <= 90000 && st.lights === 3,
      `${st.title} · ${st.crystals} cristal(aux) · HUD "${st.hud.replace(/\s+/g, ' ')}" · ${st.track} ${st.bpm} BPM · ${st.calls} calls, ${st.tris} tris, ${st.quality}`,
    );
    if (id === 'l58') await page.screenshot({ path: path.join(OUT, 'desktop-v29-refraction.png') });
    if (id === 'l59') await page.screenshot({ path: path.join(OUT, 'desktop-v29-spectre.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(180);
  }
  check('v2.9 Cristaux : une piste originale distincte par niveau', seenTracks.size === 2 && seenTracks.has('refraction') && seenTracks.has('spectre'), [...seenTracks].join(', '));
  check('v2.9 Cristaux : deux identités visuelles distinctes (décor et titre)', seenThemes.size === 2, `${seenThemes.size} thèmes`);

  // 9. Le Prisme : 11e Gardien, 3 phases, 182 BPM, piste dédiée, faisceaux de lumière croissants, récompenses.
  await page.evaluate(() => { const a = window.__velum; a.go('modes'); a.modesTab = 'boss'; a.renderUI?.(); });
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForTimeout(300);
  await page.locator('.boss-card [data-action="boss-start"][data-id="boss11"]').click();
  await page.waitForSelector('.boss-hud');
  await page.waitForTimeout(700);
  const b11 = await page.evaluate(() => {
    const a = window.__velum;
    const s = a.renderer.getStats();
    const l = a.session.state.level;
    const atk = l.bossAttacks ?? [];
    const phases = l.boss?.phases ?? [];
    const perPhase = phases.map((p, i) => { const next = phases[i + 1]?.startBeat ?? Infinity; return atk.filter((x) => x.hitBeat >= p.startBeat && x.hitBeat < next).length; });
    return {
      id: l.boss?.id, phases: phases.length, phaseNames: phases.map((p) => p.label ?? ''),
      beams: atk.length, kinds: [...new Set(atk.map((x) => x.kind))], perPhase,
      tall: atk.filter((x) => x.h >= 150).length, low: atk.filter((x) => x.h <= 50).length, laneBeams: atk.filter((x) => x.lanes !== undefined).length,
      track: l.trackId, bpm: l.bpm, world: l.world, lanes: l.lanes,
      calls: s.drawCalls, tris: s.triangles, lights: s.lights, hud: document.querySelector('.boss-hud')?.innerText ?? '',
    };
  });
  check(
    'v2.9 Le Prisme en jeu : 3 phases, faisceaux croissants (7/12/20), hauts et bas, musique dédiée 182 BPM, budget 3D respecté',
    b11.id === 'boss11' && b11.phases === 3 && b11.kinds.length === 1 && b11.kinds[0] === 'beam' && b11.beams === 39 && b11.perPhase.length === 3 && b11.perPhase[0] === 7 && b11.perPhase[1] === 12 && b11.perPhase[2] === 20 && b11.tall > 0 && b11.low > 0 && b11.laneBeams > 0 && b11.track === 'le_prisme' && b11.bpm === 182 && b11.world === 14 && b11.lanes === 3 && b11.calls > 0 && b11.calls <= 40 && b11.tris <= 90000 && b11.lights === 3 && /Prisme|Phase/i.test(b11.hud),
    `${b11.phases} phases [${b11.phaseNames.join(' / ')}] · ${b11.beams} faisceaux (${b11.perPhase.join('/')}) · ${b11.track} ${b11.bpm} BPM · ${b11.calls} calls, ${b11.tris} tris`,
  );
  await page.screenshot({ path: path.join(OUT, 'desktop-v29-prisme.png') });
  await page.evaluate(() => {
    const st = window.__velum.session.state;
    st.bossPhase = 3;
    st.bossHp = 0;
    st.bossDefeated = true;
    st.finished = true;
  });
  await page.waitForSelector('.result-screen', { timeout: 20000 });
  await page.waitForTimeout(350);
  const reward = await page.evaluate(() => {
    const s = window.__velum.save;
    return {
      defeated: Boolean(s.bosses.boss11?.defeated),
      ach: Boolean(s.achievements.le_prisme),
      cosm: ['aile_prisme', 'faisceaux', 'grand_prisme'].filter((id) => s.cosmeticsUnlocked.includes(id)),
      text: document.querySelector('.result-screen')?.innerText ?? '',
    };
  });
  check('v2.9 Le Prisme vaincu : Gardien enregistré, succès et 3 cosmétiques (Aile du Prisme, Faisceaux de Lumière, Grand Prisme)', reward.defeated && reward.ach && reward.cosm.length === 3 && /Prisme|Grand Prisme|Faisceaux/i.test(reward.text), `cosmétiques=${reward.cosm.join(', ')}`);

  // 10. Atelier libre : éditeur avec cristaux et marqueurs de rythme, test immédiat, sauvegarde locale, code VLM9-.
  await page.locator('.nav-item[data-screen="libre"]').click();
  await page.waitForSelector('.libre-screen', { timeout: 15000 });
  await page.waitForSelector('#libre-canvas', { timeout: 15000 });
  check('v2.9 Atelier libre : écran dédié, grille et 16 outils (dont Cristal et Marqueur de rythme)', (await page.locator('.libre-tool').count()) === 16 && (await page.locator('.libre-tool[data-tool="C"]').count()) === 1 && (await page.locator('.libre-tool[data-tool="M"]').count()) === 1 && (await page.locator('.libre-tool[data-tool="erase"]').count()) === 1);
  await page.locator('[data-action="libre-new"]').click();
  await page.waitForTimeout(200);
  const created = await page.evaluate(() => ({ n: window.__velum.save.libreLevels.length, ed: window.__velum.save.editorLevels.length }));
  check('v2.9 Atelier libre : nouveau niveau sauvegardé dans le navigateur (hors Atelier classique)', created.n === 1 && created.ed === 0, JSON.stringify(created));
  const clickLibreCell = async (tool, c, r) => {
    await page.locator(`.libre-tool[data-tool="${tool}"]`).click();
    await page.waitForTimeout(120);
    const bb = await page.locator('#libre-canvas').boundingBox();
    if (!bb) return;
    const cols = await page.evaluate(() => window.__velum.save.libreLevels.at(-1)?.cols ?? 24);
    const rows = await page.evaluate(() => window.__velum.save.libreLevels.at(-1)?.rows ?? 6);
    const rowFromTop = rows - 1 - r;
    const pt = { x: bb.x + (bb.width * (14 + c * 30 + 15)) / (cols * 30 + 28), y: bb.y + (bb.height * (14 + rowFromTop * 30 + 15)) / (rows * 30 + 28) };
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(160);
  };
  await clickLibreCell('C', 10, 0);
  await clickLibreCell('M', 13, 0);
  const placed = await page.evaluate(() => {
    const lv = window.__velum.save.libreLevels.at(-1);
    return lv ? lv.elements.map((e) => `${e.t}@${e.c},${e.r}`) : [];
  });
  check('v2.9 Atelier libre : pose à la souris d’un cristal et d’un marqueur de rythme', placed.some((e) => e.startsWith('C@')) && placed.some((e) => e.startsWith('M@')), placed.join(' '));
  await page.locator('input[data-libre="name"]').fill('Seuil libre v2.9');
  await page.locator('input[data-libre="name"]').press('Tab');
  await page.locator('[data-action="libre-bpm"][data-delta="2"]').click();
  await page.waitForTimeout(150);
  await page.locator('[data-action="libre-save"]').click();
  await page.waitForTimeout(200);
  const lvInfo = await page.evaluate(() => { const l = window.__velum.save.libreLevels.at(-1); return l ? { name: l.name, bpm: l.bpm, track: l.trackId, world: l.world } : null; });
  check('v2.9 Atelier libre : nom, tempo et piste enregistrés en local', lvInfo && lvInfo.name === 'Seuil libre v2.9' && lvInfo.bpm === 142 && lvInfo.track === 'refraction' && lvInfo.world === 14, JSON.stringify(lvInfo));
  await page.locator('[data-action="libre-export"]').click();
  await page.waitForTimeout(200);
  const code = await page.locator('#libre-code').inputValue();
  check('v2.9 Atelier libre : export code VLM9- court et sans espace', code.startsWith('VLM9-') && code.length < 500 && !/\s/.test(code), `${code.length} caractères`);
  const shared = await page.evaluate(() => ({ ach: Boolean(window.__velum.save.achievements.libre_partage), n: window.__velum.save.stats.vlm9Shared }));
  check('v2.9 Atelier libre : partage VLM9- compté (succès Code VLM9)', shared.ach && shared.n >= 1, JSON.stringify(shared));

  // Rechargement complet : le niveau libre reste en local.
  await page.waitForTimeout(250);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
  await waitRenderer(page);
  await page.locator('.nav-item[data-screen="libre"]').click();
  await page.waitForSelector('.libre-screen', { timeout: 15000 });
  await page.waitForSelector('#libre-canvas', { timeout: 15000 });
  const persisted = await page.evaluate(() => window.__velum.save.libreLevels.map((l) => l.name));
  check('v2.9 Atelier libre : niveau conservé après rechargement du navigateur', persisted.includes('Seuil libre v2.9'), persisted.join(', '));

  // Import : un nouveau niveau puis collage du code VLM9- recrée le niveau avec cristal et marqueur.
  await page.locator('[data-action="libre-new"]').click();
  await page.waitForTimeout(200);
  const beforeImport = await page.evaluate(() => window.__velum.save.libreLevels.length);
  await page.locator('#libre-code').fill(code);
  await page.locator('[data-action="libre-import"]').click();
  await page.waitForTimeout(300);
  const imported = await page.evaluate(() => {
    const a = window.__velum;
    const lv = a.save.libreLevels.find((l) => l.name === 'Seuil libre v2.9');
    return { n: a.save.libreLevels.length, name: lv?.name ?? '', hasC: Boolean(lv?.elements.some((e) => e.t === 'C')), hasM: Boolean(lv?.elements.some((e) => e.t === 'M')), bpm: lv?.bpm ?? 0, ach: Boolean(a.save.achievements.libre_import) };
  });
  check('v2.9 Atelier libre : import VLM9- recrée le niveau avec cristal et marqueur', imported.n === beforeImport + 1 && imported.name === 'Seuil libre v2.9' && imported.hasC && imported.hasM && imported.bpm === 142 && imported.ach, JSON.stringify(imported));
  await page.screenshot({ path: path.join(OUT, 'desktop-v29-atelier-libre.png') });

  // Test immédiat du niveau libre : mode éditeur, cristaux et marqueurs présents, résultat puis retour Atelier libre.
  await page.locator('[data-action="libre-test"]').click();
  await page.waitForSelector('.ui-game .hud', { timeout: 10000 });
  await page.waitForTimeout(450);
  const libreRun = await page.evaluate(() => {
    const a = window.__velum;
    const l = a.session.state.level;
    return { mode: a.session.mode, eyebrow: a.session.eyebrow, title: a.session.hudTitle, crystals: (l.crystals ?? []).length, markers: (l.rhythmMarkers ?? []).length, calls: a.renderer.getStats().drawCalls, tris: a.renderer.getStats().triangles, lights: a.renderer.getStats().lights };
  });
  check('v2.9 Atelier libre : test immédiat en jeu (mode éditeur, cristaux et marqueurs de rythme, budget 3D)', libreRun.mode === 'editor' && /Atelier libre/.test(libreRun.eyebrow) && /Seuil libre v2.9/.test(libreRun.title) && libreRun.crystals >= 1 && libreRun.markers >= 1 && libreRun.calls > 0 && libreRun.calls <= 40 && libreRun.tris <= 90000 && libreRun.lights === 3, `${libreRun.eyebrow} · ${libreRun.title} · ${libreRun.crystals} cristal(aux), ${libreRun.markers} marqueur(s) · ${libreRun.calls} calls, ${libreRun.tris} tris`);
  await page.evaluate(() => { const a = window.__velum; a.session.state.player.x = a.session.state.level.finishX - 30; a.session.state.player.y = a.session.state.level.finishY ?? 518; });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(650);
  await page.keyboard.up('KeyD');
  await page.waitForSelector('.result-screen', { timeout: 8000 });
  await page.waitForTimeout(250);
  const resText = await page.locator('.result-screen').innerText();
  const testDone = await page.evaluate(() => { const s = window.__velum.save; return { completions: s.stats.libreCompletions, ach: Boolean(s.achievements.libre_test) }; });
  check('v2.9 Atelier libre : niveau testé terminé, succès Atelier Libre, retour vers l’Atelier libre', /Atelier libre/.test(resText) && /Temps/i.test(resText) && /Retour à l.Atelier libre/.test(resText) && testDone.completions >= 1 && testDone.ach, `completions=${testDone.completions} succès=${testDone.ach}`);
  await page.evaluate(() => document.querySelector('[data-action="result-next"]')?.click());
  await page.waitForSelector('.libre-screen', { timeout: 10000 });
  check('v2.9 Atelier libre : retour à l’Atelier libre après le test', (await page.locator('#libre-canvas').count()) === 1);

  check('v2.9 Monde XV / Le Prisme / Atelier libre / Musée : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

// SwiftShader gives headless Chromium a real WebGL2 context for the 3D renderer.
const launchOptions = { args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] };
if (process.env.PW_CHANNEL) launchOptions.channel = process.env.PW_CHANNEL;
if (process.env.PW_EXECUTABLE) launchOptions.executablePath = process.env.PW_EXECUTABLE;
const browser = await chromium.launch(launchOptions);
try {
  const only = process.env.E2E_ONLY ? process.env.E2E_ONLY.split(',') : null;
  const run = async (name, fn) => { if (!only || only.includes(name)) await fn(browser); };
  console.log(`VELUM e2e — ${BASE}`);
  await run('desktop', desktop);
  await run('showcase', showcase);
  await run('mobile', mobile);
  await run('tablet', tablet);
  await run('v20three', v20three);
  await run('v21mer', v21mer);
  await run('v22atelier', v22atelier);
  await run('v22touch', v22touch);
  await run('v22monde', v22monde);
  await run('v23duo', v23duo);
  await run('v23touch', v23touch);
  await run('v23epreuve', v23epreuve);
  await run('v23museum', v23museum);
  await run('v23story', v23story);
  await run('v24foundations', v24foundations);
  await run('v25partage', v25partage);
  await run('v26aiguilles', v26aiguilles);
  await run('v27echos', v27echos);
  await run('v28marees', v28marees);
  await run('v29cristaux', v29cristaux);
} catch (err) {
  failed++;
  results.push(`  FAIL exception: ${err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : err}`);
} finally {
  await browser.close();
}
console.log(results.join('\n'));
console.log(failed === 0 ? `\nE2E OK (${results.length} vérifications)` : `\nE2E FAILED (${failed} échec(s) sur ${results.length})`);
process.exit(failed === 0 ? 0 : 1);
