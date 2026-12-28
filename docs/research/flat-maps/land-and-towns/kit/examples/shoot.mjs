// node shoot.mjs <projects folder> <project> <port> <out folder> <views json: [[name,x,y,mpp],...]> [theme] [dpr]
import { chromium } from '../../../../../../node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { join, resolve } from 'node:path';
const [projects, project, port, out, viewsJ, theme = '', dpr = '1', size = '1916x1118', ui = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', new URL('../../../../../../dist/server.mjs', import.meta.url).pathname, '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
const [W, H] = size.split('x').map(Number);
const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +dpr })).newPage();
page.setDefaultTimeout(60000); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
const settle = async () => { for (let k = 0; k < 160; k++) { await page.waitForTimeout(50); if (!(await page.evaluate(() => window.__mapmaker.store.renderer?.flatPainter?.lastCity?.pending))) break; } await page.waitForTimeout(700); };
const see = (x, y, mpp) => page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera; s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]);
const T0 = Date.now();
try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId(`project-${project}`).dblclick(); await page.waitForFunction(() => window.__mapmaker.store.world?.all('map_space').length); await page.waitForTimeout(1500);
  await page.evaluate(() => { const s = window.__mapmaker.store, sp = s.world.all('map_space').find((x) => x.kind === 'plane'); s.openMap(sp.id); s.jumpTo('map'); s.set({ home: null, dialog: null }); });
  await page.waitForTimeout(900); await page.keyboard.press('v');
  if (theme) { await page.evaluate((theme) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.setFlat(w, s.spaceId, { look: theme }, 'The theme')); }, theme); await page.waitForTimeout(400); }
  console.log('open', Date.now() - T0, 'ms');
  const b = await page.getByTestId('map-canvas').boundingBox(); await page.mouse.move(b.x + 14, b.y + 14);
  for (const [n, x, y, m, how] of JSON.parse(viewsJ)) { if (how) { await page.evaluate((how) => { const mm = window.__mapmaker, st = mm.store; st.execute((w) => mm.bench.flat.setFlatView(w, st.spaceId, how, 'See')); }, how); await page.waitForTimeout(300); } const t0 = Date.now(); await see(x, y, m); await settle(); const t1 = Date.now() - t0; await (ui ? page.screenshot({ path: join(out, `${n}.png`) }) : page.getByTestId('map-canvas').screenshot({ path: join(out, `${n}.png`) })); console.log(n, t1, Date.now() - t0 - t1, 'ms'); }
} catch (e) { console.log('FAILED', String(e.message ?? e).slice(0, 900)); await page.screenshot({ path: join(out, 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); server.kill(); }
