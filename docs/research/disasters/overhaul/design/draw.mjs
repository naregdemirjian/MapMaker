// Draws the designed pictures (page.js, scenes.js) over the app's photographs made by ../backgrounds.mjs.
//   BG_DIR=<the backgrounds' folder> OUT_DIR=<folder> node draw.mjs [scene ...]
import { chromium } from 'playwright';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
const BG = (process.env.BG_DIR ?? 'bg') + '/', OUT = (process.env.OUT_DIR ?? 'design-out') + '/';
const HERE = new URL('.', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1916, height: 1118 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.route('http://c/**', (route) => {
  const name = decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
  if (!name) return route.fulfill({ body: '<!doctype html><html><head><meta charset="utf-8"></head><body><script src="page.js"></script><script src="scenes.js"></script><script src="scenes2.js"></script></body></html>', contentType: 'text/html; charset=utf-8' });
  const f = (name.endsWith('.js') ? HERE : BG) + name;
  if (!existsSync(f)) return route.fulfill({ status: name.endsWith('.js') ? 200 : 404, body: '' });
  return route.fulfill({ path: f, ...(name.endsWith('.js') ? { contentType: 'text/javascript; charset=utf-8' } : {}) });
});
await p.goto('http://c/');
await p.waitForFunction(() => !!window.drawScene);
const names = only.length ? only : await p.evaluate(() => Object.keys(window.SCENES));
for (const n of names) {
  try {
    const r = await p.evaluate((n) => window.drawScene(n), n);
    writeFileSync(`${OUT}${n}.png`, Buffer.from(r.png, 'base64'));
    console.log('drew', n, r.ms + ' ms', JSON.stringify(r.note ?? ''));
  } catch (e) { console.log('failed', n, String(e).slice(0, 400)); }
}
console.log([...new Set(errs)].join('\n').slice(0, 2000));
await b.close();
