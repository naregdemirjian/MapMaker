// Renders the mock-up pictures of docs/STAR_MAPS_PLAN.md into the folder above this one.
// Throwaway prototype: not part of the product, not covered by the test suite.
//   node docs/star-maps-plan/prototype/shoot.mjs            (all pictures)
//   node docs/star-maps-plan/prototype/shoot.mjs hero tilt  (some)   --k=3 for larger pictures
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const dir = import.meta.dirname, repo = path.resolve(dir, '../../..'), out = path.resolve(dir, '..');
const { chromium } = createRequire(path.join(repo, 'package.json'))('playwright');
const raw = JSON.parse(readFileSync(path.join(repo, 'data/stars/hyg-50ly.json'), 'utf8')).stars;
const all = ['hero', 'concept', 'status', 'change', 'themes', 'tilt', 'workspace'];
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const scenes = asked.length ? asked : all;
const k = Number((process.argv.find((a) => a.startsWith('--k=')) || '--k=2').slice(4));
const fonts = ['600 20px Rajdhani', '700 20px Rajdhani', '500 20px Rajdhani', '600 20px Cinzel', 'italic 600 20px "Cormorant Garamond"', '500 20px "Cormorant Garamond"', '500 20px Inter', '600 20px Inter', '700 20px Inter', '500 20px "JetBrains Mono"'];
const loadFonts = async (fonts) => { for (const f of fonts) { try { await document.fonts.load(f); } catch { /* falls back to a system font */ } } };
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto('file://' + path.join(dir, 'page.html'));
await page.evaluate(loadFonts, fonts);
await page.evaluate((raw) => window.MOCK.prep(raw), raw);
for (const name of scenes.filter((s) => s !== 'workspace')) {
  const url = await page.evaluate(([name, k]) => window.MOCK.SCENES[name](k).toDataURL('image/jpeg', 0.88), [name, k]);
  writeFileSync(path.join(out, `${name}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  console.log(name);
}
if (scenes.includes('workspace')) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 760 }, deviceScaleFactor: 2 });
  const ws = await ctx.newPage();
  ws.on('pageerror', (e) => console.log('[page error]', e.message));
  await ws.goto('file://' + path.join(dir, 'workspace.html'));
  await ws.evaluate(loadFonts, fonts);
  await ws.evaluate((raw) => window.build(raw), raw);
  await ws.screenshot({ path: path.join(out, 'workspace.jpg'), type: 'jpeg', quality: 88 });
  console.log('workspace');
}
await browser.close();
