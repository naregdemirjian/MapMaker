// Draws the concept pictures in a test browser (software graphics: slow, but the same shaders a graphics card runs).
//   node capture.mjs <prepared pictures folder> <shot[,shot...]> [out folder]
// Bundles shots.js with esbuild, serves this folder, the pictures and the repository, and saves each shot as a PNG.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
const here = new URL('.', import.meta.url).pathname;
const repo = resolve(here, '../../../..');
const require = createRequire(join(repo, 'package.json'));
const { chromium } = require('playwright');
const esbuild = require('esbuild');
const [gdir, list = 'test', outArg] = process.argv.slice(2);
const out = resolve(outArg ?? join(here, 'out'));
await mkdir(out, { recursive: true });
await esbuild.build({ entryPoints: [join(here, 'shots.js')], bundle: true, format: 'esm', outfile: join(here, 'out/bundle.js'), logLevel: 'warning' });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const roots = { '/g/': resolve(gdir), '/repo/': repo, '/data/': join(repo, 'data'), '/': here };
const server = createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const key = Object.keys(roots).find((k) => url.startsWith(k));
  try {
    const file = join(roots[key], url.slice(key.length));
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const port = server.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
const p = await b.newPage({ viewport: { width: 800, height: 600 } });
p.on('console', (m) => console.log('page:', m.text()));
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await p.goto(`http://localhost:${port}/page.html`);
await p.waitForFunction(() => window.READY === true, null, { timeout: 60000 });
console.log(await p.evaluate(() => window.API.init()));
for (const spec of list.split(',')) {
  const [name, ...args] = spec.split(':');
  const t0 = Date.now();
  let r;
  try { r = await p.evaluate(([n, a]) => window.API.shot(n, ...a.map(Number)), [name, args]); }
  catch (e) { console.log(spec, 'FAILED', e.message.split('\n')[0]); continue; }
  await writeFile(join(out, `${spec.replace(/:/g, '_')}.png`), Buffer.from(r.png.split(',')[1], 'base64'));
  console.log(spec, `${((Date.now() - t0) / 1000).toFixed(1)} s`, JSON.stringify(Object.fromEntries(Object.entries(r.times).map(([k, v]) => [k, Math.round(v)]))));
}
await b.close();
server.close();
