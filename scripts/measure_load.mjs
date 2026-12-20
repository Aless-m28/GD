import { chromium } from 'playwright';
const url = process.argv[2];
const rounds = Number(process.argv[3] || 5);
const SYS = '/tmp/sysroot';
process.env.LD_LIBRARY_PATH = `${SYS}/usr/lib/x86_64-linux-gnu:${SYS}/lib/x86_64-linux-gnu:${SYS}/usr/lib`;
process.env.FONTCONFIG_FILE = '/tmp/fonts/fonts.conf';
const browser = await chromium.launch({ headless: true, channel: process.env.PW_CHANNEL || 'chromium-headless-shell', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const out = [];
for (let i = 0; i < rounds; i++) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForSelector('.hero .wordmark', { timeout: 30000 });
  // wait for 2 animation frames so canvas is drawn
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const t = await page.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0];
    const res = performance.getEntriesByType('resource');
    const js = res.filter(r => r.name.endsWith('.js')).reduce((s, r) => s + (r.transferSize || r.decodedBodySize || 0), 0);
    const fonts = res.filter(r => /woff2?$/.test(r.name)).length;
    return {
      domContentLoaded: Math.round(n.domContentLoadedEventEnd),
      loadEvent: Math.round(n.loadEventEnd),
      homeMs: Math.round(performance.now()),
      jsBytes: js,
      fonts,
      resources: res.length,
    };
  });
  out.push(t);
  await ctx.close();
}
await browser.close();
const med = k => out.map(o => o[k]).sort((a,b)=>a-b)[Math.floor(out.length/2)];
console.log(JSON.stringify({ url, rounds, med: { dom: med('domContentLoaded'), load: med('loadEvent'), home: med('homeMs'), jsKB: Math.round(med('jsBytes')/1024), fonts: med('fonts'), resources: med('resources') }, runs: out }, null, 1));
