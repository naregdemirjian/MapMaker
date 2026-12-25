// (D1085) The Windows check's invented planet with its weather, drawn in the test browser here by the globe alone, without the
// app about it (a minute; the whole check does not run through here: the drawing is lost on the way). From the repository's root:
//   node --disable-warning=ExperimentalWarning docs/research/globe/overhaul/kit/clouds/check-planet.ts <out> <port> [<root of a built copy>]
// Its four pictures as the check names them (from afar and from 410 km up, without the clouds' height and with it), to be laid
// beside a run's artifact, and how pale each is, counted as the check counts.
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { checkWeather } from '../../../../../../e2e/globe-weather-card.ts';

const [OUT, PORT, ROOT = '.'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = createServer((q, r) => {
  const u = decodeURIComponent((q.url ?? '/').split('?')[0]);
  if (u === '/') { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><body style="margin:0"><div id="h" style="width:713px;height:410px"></div></body>'); return; }
  try { const b = readFileSync(join(resolve(ROOT), 'dist/ui', u)); r.setHeader('content-type', TYPES[extname(u)] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(Number(PORT));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 713, height: 410 } });
page.on('pageerror', (e) => console.log('page error', e.message.slice(0, 300)));
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.evaluate(async () => {
  const A = await import(new URL('globe3d.js', document.baseURI).href), set = { world: 'invented', camera: 'eye', glare: 1, mapLook: 'photo' };
  const g = ((window as any).__globe = new A.GlobeView(document.getElementById('h')!, { settings: { ...set, time: Date.UTC(2026, 11, 24, 10, 30), speed: 0 } }));
  const W = 128, H = 64, colour = new ImageData(W, H), water = new ImageData(W, H);
  for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; colour.data.set([70 + ((x * 7 + y * 3) % 90), 105, 60, 255], 4 * i); water.data.set([0, 0, 0, 255], 4 * i); }
  g.setInvented({ key: 'test-sun', colour, water, heights: { width: 32, height: 16, km: new Float32Array(32 * 16) }, spec: { name: 'Test', R: 6371, tiltDeg: 10, dayHours: 24, yearDays: 40, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 } });
  g.set(set);
  await g.load();
});
/** The eye straight over the middle of its day, so many km up. */
const over = (km: number) => page.evaluate(async (km) => {
  const A = await import(new URL('globe3d.js', document.baseURI).href), g = (window as any).__globe, f = g.frame(640, 360), m = f.planet.frame, p = f.sun.p, deg = 180 / Math.PI;
  const own = [0, 3, 6].map((r) => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2]);
  g.goTo(A.overPlace(Math.atan2(own[1], own[0]) * deg, Math.asin(own[2] / Math.hypot(own[0], own[1], own[2])) * deg, km, 0, -90, 58), true);
}, km);
const picture = async (name: string) => {
  await page.waitForTimeout(700);
  await page.waitForFunction(() => (window as any).__globe.settled(), undefined, { timeout: 300000, polling: 300 });
  await page.waitForTimeout(1500);
  const shot = (await page.locator('.globe-canvas').screenshot({ path: join(OUT, `${name}.png`) })).toString('base64');
  console.log(name, await page.evaluate(async (b64) => {
    const img = new Image();
    await new Promise((r) => { img.onload = r; img.src = `data:image/png;base64,${b64}`; });
    const c = document.createElement('canvas'), x = c.getContext('2d')!;
    c.width = img.width; c.height = img.height; x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let pale = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 480 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 40) pale++;
    return `pale as cloud ${((100 * pale) / (c.width * c.height)).toFixed(1)} %, drawn by ${(window as any).__globe.renderer.drawnBy}`;
  }, shot));
};
for (const deep of [false, true]) {
  await page.evaluate(([deep, weather]) => { const g = (window as any).__globe; g.cloudsWidth = 2048; g.cloudsDeep = deep; g.set({ clouds: true, cloudShadows: true }); g.setWeather((0, eval)(`(${weather})`)(), deep ? 'check-height' : 'check'); }, [deep, checkWeather.toString()] as const);
  await over(2.6 * 6371);
  await page.waitForFunction(() => (window as any).__globe.cloudsShown() !== 'making', undefined, { timeout: 600000, polling: 300 });
  await picture(deep ? 'weather-height' : 'weather');
  await over(410);
  if (deep) await page.waitForFunction(() => /Deep$/.test(String((window as any).__globe.renderer.drawnBy)), undefined, { timeout: 240000, polling: 200 }).catch(() => console.log('the clouds\' height was not drawn'));
  await picture(deep ? 'weather-near' : 'weather-near-flat');
}
await browser.close(); server.close(); process.exit(0);
