// Draws the disaster concept pictures (page.js in the scratch folder) over the app's own pictures.
import { chromium } from 'playwright';
import { writeFileSync, existsSync } from 'node:fs';
const S = (process.env.CONCEPT_DIR ?? 'concept-out') + '/';
const HERE = new URL('.', import.meta.url).pathname;
const only = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1916, height: 1118 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.route('http://c/**', (route) => {
  const name = decodeURIComponent(new URL(route.request().url()).pathname.slice(1)), f = (name === 'page.js' ? HERE : S) + name;
  if (f.endsWith('/') ) return route.fulfill({ body: '<!doctype html><html><body><script src="page.js"></script></body></html>', contentType: 'text/html' });
  if (!existsSync(f)) return route.fulfill({ status: 404, body: 'no' });
  return route.fulfill({ path: f });
});
await p.goto('http://c/');
await p.waitForFunction(() => !!window.drawScene);
const names = only.length ? only : await p.evaluate(() => window.sceneNames);
for (const n of names) {
  const t0 = Date.now();
  try {
    const [name, clean] = n.split(':');
    const b64 = await p.evaluate(([n, c]) => window.drawScene(n, c), [name, !!clean]);
    writeFileSync(`${S}out-${name}${clean ? '-clean' : ''}.png`, Buffer.from(b64, 'base64'));
    console.log('drew', n, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  } catch (e) { console.log('failed', n, String(e).slice(0, 300)); }
}
console.log([...new Set(errs)].join('\n').slice(0, 2000));
await b.close();
