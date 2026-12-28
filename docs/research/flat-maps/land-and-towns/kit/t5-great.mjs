// Step T5 on the great city that kit/t6.mjs left in its projects folder: an avenue drawn through it by hand and the
// blocks beside it refitted. How many actions, how long, how many blocks, what else changed; one Undo each.
//   node t5-great.mjs <app folder (holds dist/)> <projects folder with T6> <port> <out folder> [km across the picture]
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out, km = '5'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
const browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(15000);
page.on('console', (m) => { if (m.type() === 'error') console.log('   the page says:', m.text().slice(0, 300)); });
const id = (t) => page.getByTestId(t), t0 = Date.now(), say = (w, ok = true) => console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${ok ? '' : 'NOT RIGHT: '}${w}`);
const settle = async () => { for (let k = 0; k < 400; k++) { await wait(page, 60); if (!(await page.evaluate(() => window.__mapmaker.store.renderer?.flatPainter?.lastCity?.pending))) break; } await wait(page, 300); };
const see = async (x, y, mpp) => { await page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]); await settle(); };
const at = (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)))); }, [x, y]);
const jpeg = async (name) => { await settle(); const p = join(out, `${name}.jpg`); let q = 82; for (;;) { await page.screenshot({ path: p, type: 'jpeg', quality: q }); if (statSync(p).size < 395_000 || q <= 34) break; q -= 8; } console.log(`        picture ${name}.jpg (${Math.round(statSync(p).size / 1024)} KB)`); };
/** Every thing as a number, sorted and kept in the page under a name: a million of them, compared without their words. */
const keep = (name) => page.evaluate((name) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, l = []; F.eachThing(s.world, s.spaceId, (t) => { const w = JSON.stringify([t.kind, t.name, t.props, t.geom]); let a = 2166136261, b = 5381; for (let i = 0; i < w.length; i++) { const c = w.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; } l.push((a >>> 0) * 2097152 + ((b >>> 0) % 2097152)); }); const f = Float64Array.from(l).sort(); (window.__kept ??= {})[name] = f; return f.length; }, name);
const differ = (a, b) => page.evaluate(([a, b]) => { const A = window.__kept[a], B = window.__kept[b]; let i = 0, j = 0, went = 0, came = 0, same = 0; while (i < A.length || j < B.length) { if (j >= B.length || A[i] < B[j]) { went++; i++; } else if (i >= A.length || A[i] > B[j]) { came++; j++; } else { same++; i++; j++; } } return { went, came, same }; }, [a, b]);
try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker); await id('project-T6').dblclick();
  await page.getByRole('button', { name: 'Open the map' }).click(); await id('map-canvas').waitFor(); await wait(page, 500); await page.evaluate(() => window.__mapmaker.store.jumpTo('map')); await page.waitForFunction(() => window.__mapmaker.store.world?.rows('flat_chunk').length > 100); await wait(page, 2500);
  const W = Number(km) * 1000, k = W / 5000, pts = [[-2050, 1250], [-900, 700], [350, -150], [1900, -1150]].map(([x, y]) => [x * k + 2200, y * k - 2300]);
  say(`opened: ${(await keep('start')).toLocaleString('en')} things`);
  await see(2200, -2300, W / 1160); await jpeg('great-1-before');
  // The Roads tool, a main road (two clicks by hand); four points and Enter; the button.
  await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ tool: 'build', selection: null, flatMany: [], flatTool: { ...s.flatTool, step: 'roads', roads: { ...s.flatTool.roads, mode: 'road', cls: 'main', width: 24, straight: false } } }); }); await wait(page, 300);
  let actions = 2, s0 = Date.now();
  for (const [x, y] of pts) { const p = await at(x, y); await page.mouse.move(...p, { steps: 3 }); await page.mouse.click(...p); await wait(page, 260); actions++; }
  s0 = Date.now(); await page.keyboard.press('Enter'); actions++;
  await id('chosen-bar-refit').or(id('refit')).first().waitFor(); const shown = Date.now() - s0;
  await page.evaluate(() => window.__mapmaker.store.flush());
  const drawn = await keep('drawn'), d0 = await differ('start', 'drawn'); say(`drawn: the button is there ${shown} ms after Enter; ${JSON.stringify(d0)}`, d0.went === 0 && d0.came === 1 && drawn > 0);
  await jpeg('great-2-marked');
  const where = (await id('chosen-bar-refit').count()) ? 'chosen-bar-refit' : 'refit';
  s0 = Date.now(); await id(where).first().click(); actions++;
  await page.waitForFunction(() => !document.querySelector('[data-testid=refit], [data-testid=chosen-bar-refit]')); const ms = Date.now() - s0; await page.evaluate(() => window.__mapmaker.store.flush()); const kept = Date.now() - s0;
  const told = (await page.locator('.toast, .result-line, [data-testid=result]').allInnerTexts().catch(() => [])).join(' | ').replace(/\s+/g, ' ').slice(0, 260);
  await keep('after'); const d = await differ('drawn', 'after');
  say(`REFITTED: ${actions} actions, ${ms} ms, kept in the project after ${kept} ms: ${d.went.toLocaleString('en')} things went, ${d.came.toLocaleString('en')} came, ${d.same.toLocaleString('en')} the very same. Said: ${told}`);
  for (let q = 0; q < 8; q++) { const x = id('toast-close').first(); if (!(await x.count())) break; await x.click().catch(() => {}); await wait(page, 120); }
  await page.keyboard.press('Escape'); await page.keyboard.press('v'); await jpeg('great-3-after');
  await see(pts[1][0] + 300, pts[1][1] - 250, 1.1); await jpeg('great-4-close');
  await page.keyboard.press('Control+z'); await wait(page, 1500); await page.evaluate(() => window.__mapmaker.store.flush()); await keep('back'); const u = await differ('drawn', 'back'); say(`one Undo: ${JSON.stringify(u)}`, u.went === 0 && u.came === 0);
} catch (e) { console.log('FAILED', String(e.stack ?? e).slice(0, 1500)); await page.screenshot({ path: join(resolve(out), 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); server.kill(); }
