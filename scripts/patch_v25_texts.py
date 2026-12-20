p='src/ui/app.ts'
s=open(p).read()
def rep(a,b):
    global s
    assert a in s, a[:80]
    s=s.replace(a,b)
rep("VELUM · Un rêve rythmique en dix mondes","VELUM · Un rêve rythmique en onze mondes")
rep("Dix mondes, quarante et un seuils à réveiller un par un.","Onze mondes, quarante-cinq seuils à réveiller un par un.")
rep("Plateforme 3D · 10 mondes · 41 seuils · 6 Gardiens","Plateforme 3D · 11 mondes · 45 seuils · 7 Gardiens")
rep("et enfin sous les mondes, aux Fondations, où la gravité locale fait tomber Lumen vers un plafond ou une paroi face au Beffroi. Et créez vos propres seuils dans l'Atelier.","sous les mondes, aux Fondations, où la gravité locale fait tomber Lumen vers un plafond ou une paroi face au Beffroi, et enfin dans Les Serres de Verre, où les parois de verre se brisent sur le temps face à La Jardinière. Et créez vos propres seuils dans l'Atelier, puis partagez-les par code VLM3- ou défiez un ami avec son score.","et enfin sous les mondes") if False else None
# lede replacement separately
rep("et enfin sous les mondes, aux Fondations, où la gravité locale fait tomber Lumen vers un plafond ou une paroi face au Beffroi. Et créez vos propres seuils dans l'Atelier.","sous les mondes, aux Fondations, où la gravité locale fait tomber Lumen vers un plafond ou une paroi face au Beffroi, et enfin dans Les Serres de Verre, où les parois de verre se brisent sur le temps face à La Jardinière. Et créez vos propres seuils dans l'Atelier, puis partagez-les par code VLM3- ou défiez un ami avec son score.")
rep("<div class=\"sig-row\"><b>48</b><span>pistes originales synthétisées</span></div>","<div class=\"sig-row\"><b>53</b><span>pistes originales synthétisées</span></div>")
rep("<h1>Le chemin des neuf mondes</h1>","<h1>Le chemin des onze mondes</h1>")
rep("Trente-sept niveaux créés à la main, classés par difficulté réelle.","Quarante-cinq niveaux créés à la main, classés par difficulté réelle.")
rep("sur n'importe lequel des 37 niveaux existants","sur n'importe lequel des 45 niveaux existants")
rep("<h2>Six boss musicaux, six pistes dédiées</h2>","<h2>Sept boss musicaux, sept pistes dédiées</h2>")
rep("Lumen traverse dix mondes d'architecture impossible","Lumen traverse onze mondes d'architecture impossible")
rep("et Le Beffroi ; la musique est composée en direct par un synthétiseur Web Audio à partir de 48 partitions originales.","Le Beffroi, puis aux Serres de Verre, leurs parois de verre et La Jardinière ; la musique est composée en direct par un synthétiseur Web Audio à partir de 53 partitions originales.")
rep("<div><b>48</b><span>pistes originales synthétisées</span></div>","<div><b>53</b><span>pistes originales synthétisées</span></div>")
rep("Version 2.4.0 « Les Fondations, Le Beffroi et Le Relais ».","Version 2.5.0 « Le Partage ».")
rep("Onze façons de repousser le rêve, chacune avec ses règles propres et ses récompenses réelles — dont le Duo local, L'Épreuve et le Relais.","Treize façons de repousser le rêve, chacune avec ses règles propres et ses récompenses réelles — dont le Duo local, L'Épreuve, le Relais, le Mode Écho et le Défi d'un ami.")
rep("Le Rai",'Le Rai') if False else None
open(p,'w').write(s)

# package
import json
for f in ['package.json','package-lock.json']:
    d=json.load(open(f))
    d['version']='2.5.0'
    if f=='package-lock.json' and '' in d: d['']['version']='2.5.0'
    json.dump(d,open(f,'w'),indent=2,ensure_ascii=False)
    open(f,'a').write('\n')

# perf
p='scripts/perf.mjs'; s=open(p).read()
s=s.replace("// Real frame-time + 3D render budget measurements in Chromium (41 levels + Endless + 6 bosses + a mirror,","// Real frame-time + 3D render budget measurements in Chromium (45 levels + Endless + 7 bosses + a mirror,")
s=s.replace("plus low-quality passes, v2.3 Duo/L'Épreuve/Musée and v2.4 Monde X + Beffroi + Relais).","plus low-quality passes, v2.3 Duo/L'Épreuve/Musée, v2.4 Monde X + Beffroi + Relais and v2.5 Les Serres de Verre + La Jardinière).")
s=s.replace("const levelIds = Array.from({ length: 41 },","const levelIds = Array.from({ length: 45 },")
s=s.replace("const lowScenes = ['l38', 'l39', 'l40', 'l41', 'boss6',","const lowScenes = ['l42', 'l43', 'l44', 'l45', 'boss7', 'l38', 'l39', 'l40', 'l41', 'boss6',")
s=s.replace("    for (let i = 1; i <= 41; i++) s.levels[","    for (let i = 1; i <= 45; i++) s.levels[")
s=s.replace("      boss6: { defeated: true, bestTime: 64, completions: 1, deaths: 1, bestAccuracy: 95 },","      boss6: { defeated: true, bestTime: 64, completions: 1, deaths: 1, bestAccuracy: 95 },\n      boss7: { defeated: true, bestTime: 49, completions: 1, deaths: 1, bestAccuracy: 95 },")
s=s.replace("  await launchSpec(page, { mode: 'mirror', levelId: 'l22' });","  await launchSpec(page, { mode: 'boss', bossId: 'boss7' });\n  await page.waitForSelector('.boss-hud');\n  await page.waitForTimeout(250);\n  await measure(page, 'boss7');\n  await launchSpec(page, { mode: 'mirror', levelId: 'l22' });")
s=s.replace("    v24: results.filter((r) => /^(l3[89]|l4[01]|boss6|low l3[89]|low l4[01]|low boss6|relais)/.test(r.label)),","    v24: results.filter((r) => /^(l3[89]|l4[01]|boss6|low l3[89]|low l4[01]|low boss6|relais)/.test(r.label)),\n    v25: results.filter((r) => /^(l4[2-5]|boss7|low l4[2-5]|low boss7)/.test(r.label)),")
open(p,'w').write(s)

# e2e old values
p='scripts/e2e.mjs'; s=open(p).read()
pairs=[
 ("check('Accueil : 10 mondes · 41 seuils annoncés', /\\/41 niveaux/.test(heroChips0) && /\\/123 fragments/.test(heroChips0)","check('Accueil : 11 mondes · 45 seuils annoncés', /\\/45 niveaux/.test(heroChips0) && /\\/135 fragments/.test(heroChips0)"),
 ("check('Niveaux : grille de 41 niveaux', (await page.locator('.grid-card').count()) === 41);","check('Niveaux : grille de 45 niveaux', (await page.locator('.grid-card').count()) === 45);"),
 ("masterCount >= 2 && masterCount < 41","masterCount >= 2 && masterCount < 45"),
 ("check('Modes : Contre-la-montre (41 lignes)', (await page.locator('.ta-row').count()) === 41);","check('Modes : Contre-la-montre (45 lignes)', (await page.locator('.ta-row').count()) === 45);"),
 ("check('Modes : Chrono — 41 lignes de niveaux', (await page.locator('.chrono-panel .ta-row').count()) === 41);","check('Modes : Chrono — 45 lignes de niveaux', (await page.locator('.chrono-panel .ta-row').count()) === 45);"),
 ("check('Succès : 63 cartes', (await page.locator('.ach-card').count()) === 63);","check('Succès : 69 cartes', (await page.locator('.ach-card').count()) === 69);"),
 ("check('Persistance : progression rechargée après reload', /4\\/41/.test(heroChips)","check('Persistance : progression rechargée après reload', /4\\/45/.test(heroChips)"),
 ("  for (let i = 1; i <= 41; i++) env.data.levels[","  for (let i = 1; i <= 45; i++) env.data.levels["),
 ("    for (let i = 1; i <= 41; i++) {\n","    for (let i = 1; i <= 45; i++) {\n"),
 ("check('v2.4 Accueil : /41 niveaux et /123 fragments', /\\/41 niveaux/.test(heroChips) && /\\/123 fragments/.test(heroChips)","check('v2.5 Accueil : /45 niveaux et /135 fragments', /\\/45 niveaux/.test(heroChips) && /\\/135 fragments/.test(heroChips)"),
 ("check('v2.4 Accueil : 48 pistes, 63 succès, 54 cosmétiques, 10 mondes annoncés', /48/.test(homeText) && /63/.test(homeText) && /54/.test(homeText) && /10\\s+mondes/i.test(homeText)","check('v2.5 Accueil : 53 pistes, 69 succès, 62 cosmétiques, 11 mondes annoncés', /53/.test(homeText) && /69/.test(homeText) && /62/.test(homeText) && /11\\s+mondes/i.test(homeText)"),
 ("check('v2.4 Options : version 2.4.0 et 41 niveaux / 29 miroirs / 48 pistes', /2\\.4\\.0/.test(setText) && /41/.test(setText) && /29/.test(setText) && /48/.test(setText));","check('v2.5 Options : version 2.5.0 et 45 niveaux / 29 miroirs / 53 pistes', /2\\.5\\.0/.test(setText) && /45/.test(setText) && /29/.test(setText) && /53/.test(setText));"),
 ("check('v2.4 Accueil : Atelier et 48 pistes annoncés', /Atelier/.test(homeText) && /48/.test(homeText)","check('v2.5 Accueil : Atelier et 53 pistes annoncés', /Atelier/.test(homeText) && /53/.test(homeText)"),
 ("    for (let i = 1; i <= 41; i++) app.save.levels[","    for (let i = 1; i <= 45; i++) app.save.levels["),
 ("check('v2.4 Duo : onglet dédié, règles claires et 41 niveaux au choix', /ZQSD/.test(setupText) && /[Ff]lèches/.test(setupText) && /Sauvetage/i.test(setupText) && /vies communes/i.test(setupText) && /Sauvetages/i.test(setupText) && (await page.locator('.duo-pick').count()) === 41","check('v2.5 Duo : onglet dédié, règles claires et 45 niveaux au choix', /ZQSD/.test(setupText) && /[Ff]lèches/.test(setupText) && /Sauvetage/i.test(setupText) && /vies communes/i.test(setupText) && /Sauvetages/i.test(setupText) && (await page.locator('.duo-pick').count()) === 45"),
 ("check('v2.4 Musée : salle dédiée dans les menus, visite comptée, 54 cosmétiques exposés', m0.visits === 1 && m0.cards === 54 && /Cosmétiques 54/.test(m0.tabs.join('|')) && /Carnet de concepts 16/.test(m0.tabs.join('|')) && /Musiques 48/.test(m0.tabs.join('|')) && /Succès 63/.test(m0.tabs.join('|'))","check('v2.5 Musée : salle dédiée dans les menus, visite comptée, 62 cosmétiques exposés', m0.visits === 1 && m0.cards === 62 && /Cosmétiques 62/.test(m0.tabs.join('|')) && /Carnet de concepts 18/.test(m0.tabs.join('|')) && /Musiques 53/.test(m0.tabs.join('|')) && /Succès 69/.test(m0.tabs.join('|'))"),
 ("check('v2.4 Musée : carnet de concepts — 10 mondes et 6 Gardiens avec illustrations vectorielles', c0.cards === 16 && c0.svgs === 16","check('v2.5 Musée : carnet de concepts — 11 mondes et 7 Gardiens avec illustrations vectorielles', c0.cards === 18 && c0.svgs === 18"),
 ("&& /Fondations/.test(c0.text) && /Beffroi/.test(c0.text));","&& /Fondations/.test(c0.text) && /Beffroi/.test(c0.text) && /Serres de Verre/.test(c0.text) && /Jardinière/.test(c0.text));"),
 ("check('v2.4 Musée : 48 musiques avec nom et monde d’origine', tr0.rows === 48","check('v2.5 Musée : 53 musiques avec nom et monde d’origine', tr0.rows === 53"),
 ("&& /Beffroi/.test(tr0.text) && /Fondations/.test(tr0.text), `pistes=${tr0.rows}`);","&& /Beffroi/.test(tr0.text) && /Fondations/.test(tr0.text) && /Jardinière/.test(tr0.text) && /Serres/.test(tr0.text), `pistes=${tr0.rows}`);"),
 ("check('v2.4 Musée : 63 succès consultables, dont les 6 nouveaux', a0.rows === 63","check('v2.5 Musée : 69 succès consultables, dont les nouveaux', a0.rows === 69"),
 ("&& /Fondations|Beffroi|Relais/i.test(a0.text), `succès=${a0.rows}`);","&& /Fondations|Beffroi|Relais/i.test(a0.text) && /Serres|Jardinière|Écho|Défi/i.test(a0.text), `succès=${a0.rows}`);"),
 ("    for (let i = 1; i <= 41; i++) s.levels[","    for (let i = 1; i <= 45; i++) s.levels["),
 ("check('v2.3 Chronique : 123 étoiles débloquent les 12 fragments ; 5 Gardiens ouvrent l’épilogue final'","check('v2.3 Chronique : 135 étoiles débloquent les 12 fragments ; 5 Gardiens ouvrent l’épilogue final'"),
 ("check('v2.4 Musée fragments : 123 étoiles + 6 Gardiens débloquent tous les fragments, dont l’épilogue final'","check('v2.5 Musée fragments : 135 étoiles + 7 Gardiens débloquent tous les fragments, dont l’épilogue final'"),
 ("for (const id of ['boss1', 'boss2', 'boss3', 'boss4', 'boss5', 'boss6']) app.save.bosses[id]","for (const id of ['boss1', 'boss2', 'boss3', 'boss4', 'boss5', 'boss6', 'boss7']) app.save.bosses[id]"),
 ("check('v2.4 Succès : 63 lignes au Musée, les 5 nouveaux succès sont validés par la sauvegarde complète', a1.rows === 63","check('v2.5 Succès : 69 lignes au Musée, les nouveaux succès sont validés par la sauvegarde complète', a1.69 === undefined || a1.rows === 69" if False else "check('v2.5 Succès : 69 lignes au Musée, les nouveaux succès sont validés par la sauvegarde complète', a1.rows === 69"),
]
for a,b in pairs:
    if a not in s: print("MISS e2e:", a[:70])
    s=s.replace(a,b)
open(p,'w').write(s)
print("done")
