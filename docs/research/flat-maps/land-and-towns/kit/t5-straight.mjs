// Step T5, streets across a main road, in the app: the same city in quarters (blocks round courtyards, row houses in its
// east, main roads on a grid) painted and built by hand, and pictures of it. Run with the app before and the app now.
//   node t5-straight.mjs <app folder (holds dist/)> <projects folder> <port> <out folder>
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out] = process.argv.slice(2);
mkdirSync(projects, { recursive: true }); mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
const browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(30000);
const id = (t) => page.getByTestId(t);
const settle = async () => { for (let k = 0; k < 200; k++) { await wait(page, 60); if (!(await page.evaluate(() => window.__mapmaker.store.renderer?.flatPainter?.lastCity?.pending))) break; } await wait(page, 300); };
const see = async (x, y, mpp) => { await page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]); await settle(); };
const at = (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)))); }, [x, y]);
const jpeg = async (name) => { await settle(); const p = join(out, `${name}.jpg`); let q = 82; for (;;) { await page.screenshot({ path: p, type: 'jpeg', quality: q }); if (statSync(p).size < 395_000 || q <= 40) break; q -= 8; } console.log(`picture ${name}.jpg (${Math.round(statSync(p).size / 1024)} KB)`); };
const stroke = async (pts) => { const px = []; for (const [x, y] of pts) px.push(await at(x, y)); await page.mouse.move(...px[0], { steps: 3 }); await page.mouse.down(); for (const p of px.slice(1)) await page.mouse.move(...p, { steps: 10 }); await page.mouse.up(); await wait(page, 200); };
try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await id('project-new').click(); await id('project-name').fill('Straight'); await id('project-create').click();
  await id('new-map-city').waitFor({ timeout: 60000 }); await id('new-map-city').check(); await wait(page, 200);
  await id('new-map-name').fill('City'); await id('new-map-width').fill('12'); await id('new-map-height').fill('8'); await id('new-map-create').click(); await id('map-canvas').waitFor(); await wait(page, 1500);
  await see(0, 0, 8);
  await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ tool: 'build', selection: null, flatMany: [], flatTool: { ...s.flatTool, step: 'town', town: { ...s.flatTool.town, size: { city: 150, part: 120, clear: 40 } } } }); }); await wait(page, 300);
  await stroke([[-2600, -600], [2600, -400], [2600, 800], [-2600, 700]]); await id('town-hand-part').click(); await stroke([[1700, -700], [2500, -600], [2500, 900], [1700, 900]]); await id('flat-type-here').waitFor(); await page.keyboard.type('Row houses', { delay: 20 }); await page.keyboard.press('Enter'); await wait(page, 300);
  await id('town-part-rest').click(); await id('town-mains').selectOption('grid').catch(() => {}); if ((await id('town-mains').inputValue()) !== 'grid') throw new Error('no grid'); await wait(page, 500);
  const kinds = await id('town-mains').locator('option').evaluateAll((l) => l.map((o) => `${o.value}: ${o.textContent}`)); console.log(kinds.join(' | '));
  await page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-build]'); return e && !e.disabled; }); await wait(page, 1500);
  await id('town-build').click(); await page.waitForFunction(() => /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 60000 }); await page.evaluate(() => window.__mapmaker.store.flush());
  for (let k = 0; k < 8; k++) { const x = id('toast-close').first(); if (!(await x.count())) break; await x.click().catch(() => {}); await wait(page, 120); }
  await page.keyboard.press('Escape'); await page.keyboard.press('v'); await see(0, 0, 6.4); await jpeg('straight-1-whole'); await see(-200, 100, 2.2); await jpeg('straight-2-near'); await see(1500, 100, 2.2); await jpeg('straight-3-two-ways');
} catch (e) { console.log('FAILED', String(e.stack ?? e).slice(0, 1200)); await page.screenshot({ path: join(resolve(out), 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); server.kill(); }
