// End-to-end verification of VELUM v2.1 in real Chromium (desktop, tablet, mobile) — 3D WebGL renderer.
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
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, 'desktop-home.png') });

  const tileCount = await page.locator('.home-tiles .tile').count();
  check('Accueil : 9 tuiles de menu (dont Récit)', tileCount === 9, `tuiles=${tileCount}`);
  const heroChips0 = await page.locator('.hero-chips').innerText();
  check('Accueil : 8 mondes · 33 seuils annoncés', /\/33 niveaux/.test(heroChips0) && /\/99 fragments/.test(heroChips0), heroChips0.replace(/\s+/g, ' '));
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
  check('Niveaux : grille de 33 niveaux', (await page.locator('.grid-card').count()) === 33);
  await page.locator('.filter-chip[data-filter="Master"]').click();
  await page.waitForTimeout(200);
  const masterCount = await page.locator('.grid-card').count();
  check('Niveaux : filtre Master', masterCount >= 2 && masterCount < 33, `${masterCount} niveaux`);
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
  check('Modes : Contre-la-montre (33 lignes)', (await page.locator('.ta-row').count()) === 33);
  await page.locator('.seg-tab[data-tab="chrono"]').click();
  await page.waitForSelector('.chrono-panel');
  check('Modes : Chrono — 8 mondes et 8 badges', (await page.locator('.chrono-seal-chip').count()) === 8 && (await page.locator('.chrono-world').count()) === 8);
  check('Modes : Chrono — Sceau des Cinq Mondes non décroché à zéro', (await page.locator('.chain-seal').getAttribute('data-chrono-seal')) === 'false');
  check('Modes : Chrono — 33 lignes de niveaux', (await page.locator('.chrono-panel .ta-row').count()) === 33);
  await page.screenshot({ path: path.join(OUT, 'desktop-chrono.png') });
  await page.locator('.seg-tab[data-tab="mirror"]').click();
  await page.waitForSelector('.mirror-panel');
  check('Modes : Miroir — 29 niveaux listés', (await page.locator('.mirror-row').count()) === 29);
  check('Modes : Miroir — verrouillé sans niveau ouvert', (await page.locator('.mirror-row.locked').count()) > 0, `${await page.locator('.mirror-row.locked').count()} verrouillés`);
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForSelector('.boss-panel');
  check('Modes : Gardiens — 4 boss musicaux', (await page.locator('.boss-card').count()) === 4);
  check('Modes : Gardiens — scellés avant le niveau 24', (await page.locator('.boss-card.locked').count()) === 4);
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
  check('Personnalisation : 13 apparences', (await page.locator('.cos-card').count()) === 13);
  check('Personnalisation : aperçu portrait dessiné', await page.evaluate(() => {
    const c = document.getElementById('portrait-canvas');
    return Boolean(c && c.width > 100 && c.height > 100);
  }));
  await page.locator('.seg-tab[data-cat="victory"]').click();
  await page.waitForTimeout(200);
  check('Personnalisation : 6 animations de victoire', (await page.locator('.cos-card').count()) === 6);
  await page.screenshot({ path: path.join(OUT, 'desktop-customize.png') });

  // Succès.
  await page.locator('.nav-item[data-screen="achievements"]').click();
  await page.waitForSelector('.achievements-screen');
  check('Succès : 46 cartes', (await page.locator('.ach-card').count()) === 46);

  // Statistiques.
  await page.locator('.nav-item[data-screen="stats"]').click();
  await page.waitForSelector('.stats-screen');
  check('Statistiques : 20 cartes et 8 mondes', (await page.locator('.stat-card').count()) === 20 && (await page.locator('.world-stat').count()) === 8, `${await page.locator('.stat-card').count()} cartes`);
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
  const heroChips = await page.locator('.hero-chips').innerText();
  check('Persistance : progression rechargée après reload', /4\/33/.test(heroChips), heroChips.replace(/\s+/g, ' '));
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
  await page.waitForSelector('.story-screen');
  check('Récit : 10 fragments et 2 personnages secondaires', (await page.locator('.story-card').count()) === 10 && (await page.locator('.cast-card').count()) === 2);
  const openStory = await page.locator('button.story-card').count();
  check('Récit : fragments débloqués par la progression', openStory === 2, `${openStory} fragments ouverts (seuil + grue)`);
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
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, 'mobile-home.png') });
  const overflowHome = await page.evaluate(() => document.querySelector('.ui-scroll')?.scrollWidth - window.innerWidth || 0);
  check('Mobile : accueil sans débordement horizontal', overflowHome <= 2, `débordement=${overflowHome}px`);
  const tilesMobile = await page.locator('.home-tiles .tile').count();
  check('Mobile : 9 tuiles accessibles', tilesMobile === 9, `${tilesMobile} tuiles`);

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
  await page.waitForSelector('.story-screen');
  await page.waitForTimeout(250);
  const overflowStory = await page.evaluate(() => document.querySelector('.ui-scroll')?.scrollWidth - window.innerWidth || 0);
  check('Mobile : écran Récit sans débordement (10 fragments)', (await page.locator('.story-card').count()) === 10 && overflowStory <= 2, `débordement=${overflowStory}px`);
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
  for (let i = 1; i <= 33; i++) env.data.levels[`l${String(i).padStart(2, '0')}`] = { ...rec };
  for (const id of ['l01', 'l02', 'l03', 'l04', 'l05', 'l09', 'l14', 'l18', 'l22']) env.data.timeAttack[id] = { bestTime: 40, medal: 'or' };
  env.data.bosses = {
    boss1: { defeated: true, bestTime: 58.2, completions: 1, deaths: 1, bestAccuracy: 95 },
    boss2: { defeated: true, bestTime: 61.4, completions: 1, deaths: 2, bestAccuracy: 92 },
    boss3: { defeated: true, bestTime: 66.8, completions: 1, deaths: 3, bestAccuracy: 88 },
  };
  env.data.storyRead = ['seuil', 'grue', 'marees', 'encre', 'regisseur', 'derniere_aube', 'theatre', 'metronome'];
  env.data.stats = { ...env.data.stats, rewrites: 12, echos: 9, erased: 7, mirrorRuns: 3 };
  fs.writeFileSync(tmp, JSON.stringify(env, null, 2));
  await page.locator('#import-file').setInputFiles(tmp);
  await page.waitForTimeout(700);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen');

  // Modes : Gardiens (2 vaincus sur 3), Miroir ouvert partout, Chrono avec 6 médailles d'or partielles.
  await page.locator('.nav-item[data-screen="modes"]').click();
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForSelector('.boss-panel');
  check('Gardiens : 4 cartes, 3 vaincus, aucun scellé', (await page.locator('.boss-card').count()) === 4 && (await page.locator('.boss-card.done').count()) === 3 && (await page.locator('.boss-card.locked').count()) === 0, `${await page.locator('.boss-card.done').count()} vaincus`);
  await page.locator('.seg-tab[data-tab="mirror"]').click();
  await page.waitForSelector('.mirror-panel');
  const mirrorBtns = await page.locator('.mirror-row [data-action="mirror-start"]').count();
  check('Miroir : 29 niveaux lançables sur une sauvegarde complète', mirrorBtns === 29, `${mirrorBtns} boutons`);
  await page.locator('.seg-tab[data-tab="chrono"]').click();
  await page.waitForSelector('.chrono-panel');
  const goldChips = await page.locator('.chrono-seal-chip.on').count();
  check('Chrono : un monde bouclé en or (Aubes) sur 8 badges', goldChips === 1 && (await page.locator('.chrono-seal-chip').count()) === 8, `${goldChips} monde(s) bouclé(s)`);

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
  await page.waitForSelector('.story-screen');
  check('Récit : les 10 fragments sont ouverts sur une sauvegarde complète', (await page.locator('button.story-card').count()) === 10);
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
  await page.waitForTimeout(900);
  // Sauvegarde avancée : 29 niveaux historiques + 3 Gardiens vaincus (ouvre la Mer Sans Fond et la Baleine).
  await page.evaluate(() => {
    const app = window.__velum;
    for (let i = 1; i <= 33; i++) {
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
  check('v2.1 Accueil : /33 niveaux et /99 fragments', /\/33 niveaux/.test(heroChips) && /\/99 fragments/.test(heroChips), heroChips.replace(/\s+/g, ' '));
  const homeText = await page.locator('.home-screen').innerText();
  check('v2.1 Accueil : 39 pistes, 46 succès, 42 cosmétiques, 8 mondes annoncés', /39/.test(homeText) && /46/.test(homeText) && /42/.test(homeText) && /8\s+mondes/i.test(homeText), homeText.replace(/\s+/g, ' ').slice(0, 90));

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
  check('v2.1 Options : version 2.1.0 et 33 niveaux / 29 miroirs / 39 pistes', /2\.1\.0/.test(setText) && /33/.test(setText) && /29/.test(setText) && /39/.test(setText));

  // Campagne : le monde VIII existe avec ses 4 niveaux (2 Hard + 2 Master).
  await page.locator('.nav-item[data-screen="campaign"]').click();
  await page.waitForSelector('.campaign-screen');
  const worldTabs = await page.locator('.world-tab').count();
  check('v2.1 Campagne : 8 onglets de mondes', worldTabs === 8, `${worldTabs} onglets`);
  await page.locator('.world-tab[data-world="7"]').click();
  await page.waitForTimeout(300);
  const merCards = await page.locator('.level-card').count();
  const merText = await page.locator('.campaign-screen').innerText();
  check('v2.1 Campagne : La Mer Sans Fond, 4 niveaux, 2 Hard + 2 Master', merCards === 4 && /La Mer Sans Fond/.test(merText) && /Marées Hautes/.test(merText) && /La Baleine des Marées/.test(merText), `${merCards} cartes`);
  check('v2.1 Campagne : les 4 Gardiens sont annoncés dans la Mer', /Les quatre Gardiens/.test(merText) && (await page.locator('.boss-row').count()) === 4);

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
  check('v2.1 Gardiens : La Baleine des Marées listée, 4 cartes dont 3 vaincues', /La Baleine des Marées/.test(bossText) && (await page.locator('.boss-card').count()) === 4 && (await page.locator('.boss-card.done').count()) === 3);
  await page.locator('.seg-tab[data-tab="mirror"]').click();
  await page.waitForSelector('.mirror-panel');
  check('v2.1 Miroir : toujours 29 niveaux (monde VIII exclu)', (await page.locator('.mirror-row').count()) === 29);
  check('v2.1 : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

// SwiftShader gives headless Chromium a real WebGL2 context for the 3D renderer.
const launchOptions = { args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] };
if (process.env.PW_CHANNEL) launchOptions.channel = process.env.PW_CHANNEL;
if (process.env.PW_EXECUTABLE) launchOptions.executablePath = process.env.PW_EXECUTABLE;
const browser = await chromium.launch(launchOptions);
try {
  console.log(`VELUM e2e — ${BASE}`);
  await desktop(browser);
  await showcase(browser);
  await mobile(browser);
  await tablet(browser);
  await v20three(browser);
  await v21mer(browser);
} catch (err) {
  failed++;
  results.push(`  FAIL exception: ${err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : err}`);
} finally {
  await browser.close();
}
console.log(results.join('\n'));
console.log(failed === 0 ? `\nE2E OK (${results.length} vérifications)` : `\nE2E FAILED (${failed} échec(s) sur ${results.length})`);
process.exit(failed === 0 ? 0 : 1);
