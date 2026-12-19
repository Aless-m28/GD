// End-to-end verification of VELUM in real Chromium (desktop, tablet, mobile).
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
  check('Accueil : 8 tuiles de menu', tileCount === 8, `tuiles=${tileCount}`);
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
  await page.waitForTimeout(900);
  await page.keyboard.press('Space');
  await page.waitForTimeout(400);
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
  check('Niveaux : grille de 21 niveaux', (await page.locator('.grid-card').count()) === 21);
  await page.locator('.filter-chip[data-filter="Master"]').click();
  await page.waitForTimeout(200);
  const masterCount = await page.locator('.grid-card').count();
  check('Niveaux : filtre Master', masterCount >= 2 && masterCount < 21, `${masterCount} niveaux`);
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
  check('Modes : Contre-la-montre (21 lignes)', (await page.locator('.ta-row').count()) === 21);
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
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyD');
  await page.locator('.practice-bar [data-action="practice-checkpoint"]').click();
  await page.waitForTimeout(120);
  const cpNote = await page.locator('[data-hud="cpNote"]').innerText();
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
  check('Personnalisation : 8 apparences', (await page.locator('.cos-card').count()) === 8);
  check('Personnalisation : aperçu portrait dessiné', await page.evaluate(() => {
    const c = document.getElementById('portrait-canvas');
    return Boolean(c && c.width > 100 && c.height > 100);
  }));
  await page.locator('.seg-tab[data-cat="victory"]').click();
  await page.waitForTimeout(200);
  check('Personnalisation : 4 animations de victoire', (await page.locator('.cos-card').count()) === 4);
  await page.screenshot({ path: path.join(OUT, 'desktop-customize.png') });

  // Succès.
  await page.locator('.nav-item[data-screen="achievements"]').click();
  await page.waitForSelector('.achievements-screen');
  check('Succès : 30 cartes', (await page.locator('.ach-card').count()) === 30);

  // Statistiques.
  await page.locator('.nav-item[data-screen="stats"]').click();
  await page.waitForSelector('.stats-screen');
  check('Statistiques : cartes et mondes', (await page.locator('.stat-card').count()) >= 12 && (await page.locator('.world-stat').count()) === 5, `${await page.locator('.stat-card').count()} cartes`);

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
  check('Persistance : progression rechargée après reload', /4\/21/.test(heroChips), heroChips.replace(/\s+/g, ' '));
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
  check('Mobile : tuiles accessibles', tilesMobile === 8);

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
  await holdTouch(page, '.touch-ui [data-touch="right"]', 700);
  await page.waitForTimeout(250);
  const pctT = await page.locator('[data-hud="pct"]').innerText();
  check('Tablette : course tactile fonctionnelle', parseInt(pctT, 10) > 0, `progression=${pctT}`);
  await page.screenshot({ path: path.join(OUT, 'tablet-game.png') });
  check('Tablette : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

// PW_CHANNEL / PW_EXECUTABLE allow running against the lightweight headless shell
// or a custom Chromium build when full Chromium's system libraries are missing.
const launchOptions = { args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] };
if (process.env.PW_CHANNEL) launchOptions.channel = process.env.PW_CHANNEL;
if (process.env.PW_EXECUTABLE) launchOptions.executablePath = process.env.PW_EXECUTABLE;
const browser = await chromium.launch(launchOptions);
try {
  console.log(`VELUM e2e — ${BASE}`);
  await desktop(browser);
  await mobile(browser);
  await tablet(browser);
} catch (err) {
  failed++;
  results.push(`  FAIL exception: ${err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : err}`);
} finally {
  await browser.close();
}
console.log(results.join('\n'));
console.log(failed === 0 ? `\nE2E OK (${results.length} vérifications)` : `\nE2E FAILED (${failed} échec(s) sur ${results.length})`);
process.exit(failed === 0 ? 0 : 1);
