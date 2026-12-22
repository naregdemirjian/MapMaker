// The design of the editing place: a photograph of the app with a strike chosen (../today-editing.mjs makes
// edit-0-clean.png and editing.json), the designed panel drawn over its right-hand dock in the app's own plain style,
// and the strike on the map in the look being picked. A mock-up, not the app.
//   BG_DIR=<backgrounds> SHOT_DIR=<today's photographs> OUT_DIR=<folder> node panel.mjs
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const BG = (process.env.BG_DIR ?? 'bg') + '/', SHOT = (process.env.SHOT_DIR ?? 'out') + '/', OUT = (process.env.OUT_DIR ?? 'design-out') + '/';
const HERE = new URL('.', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const rects = JSON.parse(readFileSync(SHOT + 'editing.json', 'utf8')).rects;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 2552, height: 1308 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.route('http://c/**', (route) => {
  const name = decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
  if (!name) return route.fulfill({ body: readFileSync(HERE + 'panel.html', 'utf8'), contentType: 'text/html; charset=utf-8' });
  const f = name.endsWith('.js') ? HERE + name : name.startsWith('edit-') ? SHOT + name : BG + name;
  if (!existsSync(f)) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ path: f, ...(name.endsWith('.js') ? { contentType: 'text/javascript; charset=utf-8' } : {}) });
});
await p.goto('http://c/');
await p.waitForFunction(() => !!window.kit);
await p.evaluate((r) => window.build(r), rects);
await p.waitForTimeout(800);
writeFileSync(OUT + 'editing-place.png', await p.screenshot());
console.log('drew editing-place', errs.join('\n'));
await b.close();
