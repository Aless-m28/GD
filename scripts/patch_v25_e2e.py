p='src/ui/app.ts'; s=open(p).read()
s=s.replace("Traversez dix mondes oniriques","Traversez onze mondes oniriques")
open(p,'w').write(s)

p='scripts/e2e.mjs'; s=open(p).read()
fn = r'''
async function v25partage(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  trackErrors(page, errors);
  await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-screen', { timeout: 15000 });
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
  await page.waitForTimeout(750);
  await page.keyboard.up('KeyD');
  const gOn = await page.evaluate(() => {
    const st = window.__velum.session.state;
    return { broken: st.glassBroken, misses: st.glassMisses, deaths: st.deaths, first: st.brokenGlass[0], x: st.player.x };
  });
  check('v2.5 Paroi de verre : frappée sur le temps, la paroi éclate et le passage s’ouvre', gOn.broken >= 1 && gOn.first === true && gOn.misses === 0, `brisées=${gOn.broken} ratées=${gOn.misses} chutes=${gOn.deaths}`);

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
  await page.waitForTimeout(700);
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
    app.render?.();
  });
  await page.waitForSelector('.modes-screen');
  await page.locator('.seg-tab[data-tab="boss"]').click();
  await page.waitForTimeout(300);
  const bossTab = await page.evaluate(() => ({ cards: document.querySelectorAll('.boss-card').length, text: document.querySelector('.modes-screen')?.innerText ?? '', btn: document.querySelectorAll('[data-action="boss-start"][data-id="boss7"]').length }));
  check('v2.5 Gardiens : 7 cartes dont La Jardinière (3 phases, vrilles, racines, piste dédiée) ouverte après les Serres', bossTab.cards === 7 && bossTab.btn === 1 && /La Jardinière/.test(bossTab.text) && /Vrilles/i.test(bossTab.text) && /Racines/i.test(bossTab.text) && /Jardinière/.test(bossTab.text), `cartes=${bossTab.cards} bouton=${bossTab.btn}`);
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
  check('v2.5 Mode Écho : onglet dédié, fantôme du meilleur essai décalé de 1,5 s, niveau choisi', /Mode Écho/i.test(echoPanel) && /1,5\s*s/i.test(echoPanel) && /meilleur essai/i.test(echoPanel) && (await page.locator('.duo-pick').count()) === 45, echoPanel.replace(/\s+/g, ' ').slice(0, 100));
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
  check('v2.5 Musée : 62 cosmétiques, 18 concepts, 53 musiques, 69 succès, 23 fragments, nouveaux cosmétiques des Serres exposés', mStart.cards === 62 && /Cosmétiques 62/.test(mStart.tabs) && /Carnet de concepts 18/.test(mStart.tabs) && /Musiques 53/.test(mStart.tabs) && /Succès 69/.test(mStart.tabs) && /Fragments 23/.test(mStart.tabs) && /Peau de Serre|Aile de la Jardinière|Traînée de Vrille|Floraison de Verre/.test(mStart.text), `cartes=${mStart.cards} onglets=${mStart.tabs}`);
  await page.screenshot({ path: path.join(OUT, 'desktop-v25-musee.png') });
  check('v2.5 Monde XI / Jardinière / VLM3 / Défi / Écho / Musée : aucune erreur console/page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

'''
marker="// SwiftShader gives headless Chromium a real WebGL2 context for the 3D renderer."
assert marker in s
s=s.replace(marker, fn+marker,1)
s=s.replace("  await run('v24foundations', v24foundations);","  await run('v24foundations', v24foundations);\n  await run('v25partage', v25partage);",1)
open(p,'w').write(s)
print('ok')
