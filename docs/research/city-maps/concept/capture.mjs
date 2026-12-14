// Captures each scene of page.html to a PNG: node capture.mjs <scene[,scene]> [dpr]
// Needs the app's dependencies installed (Playwright) and this folder's own (npm install here: d3 contours and Delaunay).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = new URL('.', import.meta.url).pathname;
const out = (process.env.CONCEPT_DIR ?? `${dir}out`) + '/';
mkdirSync(out, { recursive: true });
const [scenes = 'test', dpr = '1'] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1700, height: 1200 }, deviceScaleFactor: Number(dpr) });
p.on('console', (m) => console.log('page:', m.text()));
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await p.goto(`file://${dir}page.html?scene=${scenes}&dpr=${dpr}`, { waitUntil: 'commit', timeout: 0 });
await p.waitForFunction(() => window.READY !== undefined, null, { timeout: 590000 });
if ((await p.evaluate(() => window.READY)) !== true) { await b.close(); process.exit(1); }
for (const s of scenes.split(',')) {
  const el = p.locator(`#${s}`);
  await el.screenshot({ path: `${out}${s}.png` });
  console.log('shot', s);
}
await b.close();
