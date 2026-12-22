// The pictures of docs/research/looks/PLAN.md, made from page.html over a photograph of the app (its path is the first argument).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const root = new URL('../../../../', import.meta.url).pathname, base = process.argv[2], out = process.argv[3] ?? new URL('../', import.meta.url).pathname;
const type = (p) => (p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html' : p.endsWith('.woff2') ? 'font/woff2' : 'image/png');
const srv = createServer(async (q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(p === '/__base.png' ? base : root + (p.startsWith('/src/ui/data/') ? p.slice(8) : p.slice(1))); r.writeHead(200, { 'content-type': type(p) }); r.end(b); } catch { r.writeHead(404); r.end(); }
}).listen(0);
const port = srv.address().port, b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1916, height: 1118 } });
for (const [v, name] of [['1', 'design-1-press-a-border'], ['2', 'design-2-border-change'], ['3', 'design-3-detonation'], ['4', 'design-4-many-at-once'], ['5', 'design-5-effects']]) {
  await pg.setViewportSize(v === '5' ? { width: 1268, height: 940 } : { width: 1916, height: 1118 });
  await pg.goto(`http://127.0.0.1:${port}/docs/research/looks/design/page.html?v=${v}`);
  await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(200);
  await pg.screenshot({ path: `${out}${name}.jpg`, type: 'jpeg', quality: 84 });
}
await b.close(); srv.close();
