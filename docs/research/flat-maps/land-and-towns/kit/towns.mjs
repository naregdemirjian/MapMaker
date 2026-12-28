// The towns the look is judged on (step T3): a modern city made with the app's own Fill templates and a skyline, and an
// old town inside a wall, each on a map of its own; and their pictures at five sizes on screen.
//   node towns.mjs make  <app folder (holds dist/)> <projects folder> <port>
//   node towns.mjs shots <app folder> <projects folder> <port> <out folder> [modern|old|both] [sizes, m a pixel] [look] [theme]
// `look`: leave out for the map as it is kept; 'roofs', 'plan', 'heights' (roofs in the colours of their heights) or 'old'
// to choose a town drawing first. `theme`: the map's colours (topographic, old, blueprint, film, plain).
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [what, app, projects, port, out, which = 'both', sizes = '0.3,1,4,12,40', look = '', theme = ''] = process.argv.slice(2);
mkdirSync(projects, { recursive: true });

async function serve() {
  const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
  return { base, stop: () => server.kill() };
}
const srv = await serve(), browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(12000);
const settle = async () => { for (let k = 0; k < 200; k++) { await wait(page, 60); if (!(await page.evaluate(() => window.__mapmaker.store.renderer?.flatPainter.lastCity.pending))) break; } await wait(page, 350); };

/** The map seen with a plan place (m) in the middle, at so many metres a pixel. */
const see = (x, y, mpp) => page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]);

const tool = async (step) => { await page.evaluate((step) => { const s = window.__mapmaker.store; s.set({ tool: 'build', flatTool: { ...s.flatTool, step } }); }, step); await wait(page, 200); };
/** Fill an outline with a template, as the Fill tool does, and keep it with Enter. */
async function fill(outline, template, patch = {}, seed = 1) {
  await tool('fill');
  await page.getByTestId(`fill-template-${template}`).click(); await wait(page, 100);
  await page.evaluate(([outline, patch, seed]) => { const s = window.__mapmaker.store, t = s.flatTool.fill; s.set({ flatTool: { ...s.flatTool, fill: { ...t, seed, recipe: { ...t.recipe, ...patch } } }, flatFill: { space: s.spaceId, outline, inset: 0 } }); }, [outline, patch, seed]);
  await page.getByTestId('fill-made').waitFor({ timeout: 60000 });
  const said = await page.getByTestId('fill-made').innerText();
  await page.getByTestId('fill-keep').click(); await page.evaluate(() => window.__mapmaker.store.queue); await wait(page, 200);
  console.log(`  ${template}: ${said.replace(/\s+/g, ' ')}`);
}
const roads = (list, label) => page.evaluate(([list, label]) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.addThings(w, s.spaceId, list, label)); return s.queue; }, [list, label]);
const box = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];
async function newMap(name, w, h) {
  await page.getByTestId('new-map-city').waitFor({ timeout: 60000 });
  await page.getByTestId('new-map-city').check(); await wait(page, 200);
  await page.getByTestId('new-map-name').fill(name); await page.getByTestId('new-map-width').fill(String(w)); await page.getByTestId('new-map-height').fill(String(h));
  await page.getByTestId('new-map-create').click(); await page.getByTestId('map-canvas').waitFor(); await wait(page, 1200);
}

try {
  await page.goto(srv.base); await page.waitForFunction(() => !!window.__mapmaker);
  if (what === 'make') {
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Towns'); await page.getByTestId('project-create').click();
    // The modern city: 14 by 10 km of map, some 8 by 6 km of city; main roads between the parts, a river through it.
    await newMap('Modern city', 14, 10);
    const M = { kind: 'road', props: { cls: 'main' } }, ring = [-4200, -4200, 4300, -4200], X = [-4200, -2300, -700, 700, 2300, 4300], Y = [-3200, -1700, -500, 700, 1900, 3200];
    void ring;
    await roads([{ kind: 'river', props: { w0: 60, w1: 110 }, geom: [-7000, 2600, -5200, 2350, -3600, 2560, -1900, 2150, -300, 2420, 1300, 2100, 2900, 2500, 4600, 2300, 7000, 2700] }], 'The river');
    await roads([...X.map((x) => ({ ...M, geom: [x, x === -4200 || x === 4300 ? -3200 : -5000, x, x === -4200 || x === 4300 ? 1900 : 5000] })), ...Y.slice(0, 5).map((y) => ({ ...M, geom: [y === -500 || y === 700 ? -7000 : -4200, y, y === -500 || y === 700 ? 7000 : 4300, y] }))], 'Main roads');
    const g = 14, cell = (i, j) => box(X[i] + g, Y[j] + g, X[i + 1] - g, Y[j + 1] - g);
    await fill(cell(2, 2), 'towers', {}, 3);
    for (const [i, j, t, p, sd] of [[2, 1, 'towers', { width: 26 }, 5], [2, 3, 'courts', {}, 2], [1, 2, 'courts', {}, 3], [3, 2, 'courts', { short: 120, long: 160 }, 4], [1, 1, 'courts', {}, 6], [3, 1, 'slabs', { cover: 22 }, 2], [3, 3, 'slabs', {}, 5], [1, 3, 'rows', {}, 2], [0, 2, 'rows', {}, 3], [0, 1, 'rows', {}, 4], [0, 3, 'lots', {}, 2], [4, 2, 'lots', {}, 3], [4, 1, 'closes', {}, 4], [4, 3, 'closes', {}, 5], [2, 0, 'slabs', { long: 200 }, 7], [1, 0, 'rows', {}, 8], [3, 0, 'lots', {}, 9], [0, 0, 'closes', {}, 10], [4, 0, 'closes', {}, 11]]) await fill(cell(i, j), t, p, sd);
    // Works sheds by the river, large and low.
    await page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, list = []; let a = 5; const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; for (let x = 800; x < 2200; x += 120) for (let y = 2700; y < 3100; y += 110) { const w = 50 + 50 * r(), d = 30 + 45 * r(); list.push({ kind: 'building', props: { cls: 'warehouse' }, geom: [x, y, x + w, y, x + w, y + d, x, y + d] }); } s.execute((w) => F.addThings(w, s.spaceId, list, 'Sheds by the river')); return s.queue; });
    // A skyline over the middle: a great peak and a smaller one, as the Skyline tool keeps it.
    await tool('skyline');
    await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ flatSkyline: { space: s.spaceId, peaks: [{ x: 50, y: 100, height: 220, reach: 2200 }, { x: 1500, y: -1000, height: 90, reach: 1100 }] } }); });
    await page.getByTestId('skyline-made').waitFor({ timeout: 60000 }); console.log('  skyline:', (await page.getByTestId('skyline-made').innerText()).replace(/\s+/g, ' '));
    await page.getByTestId('skyline-keep').click(); await page.evaluate(() => window.__mapmaker.store.queue); await wait(page, 400);
    await page.screenshot({ path: join(resolve(projects), 'made-modern.png') });
    // The old town: 3 by 3 km, a wall of some 700 m across, a river beside it, roads to its gates, a church and a castle.
    await page.evaluate(() => window.__mapmaker.store.openGallery()); await wait(page, 500);
    await newMap('Old town', 3, 3);
    await roads([{ kind: 'river', props: { w0: 25, w1: 38 }, geom: [-1500, -620, -900, -520, -300, -560, 300, -470, 900, -560, 1500, -420] }, { kind: 'road', props: { cls: 'main' }, geom: [-1500, 60, -800, 30, -390, 10] }, { kind: 'road', props: { cls: 'main' }, geom: [385, 20, 900, 80, 1500, 40] }, { kind: 'road', props: { cls: 'road' }, geom: [10, 420, 60, 900, 20, 1500] }], 'The land');
    const wall = []; for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, r = 370 + 45 * Math.sin(a * 2 + 0.7) + 25 * Math.sin(a * 3); wall.push(Math.round(Math.cos(a) * r * 1.05), Math.round(Math.sin(a) * r)); }
    await fill(wall, 'walled', {}, 2);
    await fill([430, 60, 900, 100, 900, 330, 430, 300], 'lots', {}, 2);
    await page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; const rect = (x, y, w, d, a) => { const c = Math.cos(a), q = Math.sin(a); return [[-w, -d], [w, -d], [w, d], [-w, d]].flatMap(([u, v]) => [x + (u * c - v * q) / 2, y + (u * q + v * c) / 2]); }; s.execute((w) => F.addThings(w, s.spaceId, [{ kind: 'building', name: 'Castle', props: { cls: 'castle' }, geom: rect(-560, 330, 60, 45, 0.4) }, { kind: 'building', name: 'Church', props: { cls: 'church' }, geom: rect(620, -120, 34, 15, 0.1) }, { kind: 'building', props: { cls: 'barn' }, geom: rect(-700, -200, 24, 11, 0.5) }, { kind: 'building', props: { cls: 'barn' }, geom: rect(-740, -230, 18, 9, 1.9) }], 'Landmarks')); return s.queue; });
    await page.screenshot({ path: join(resolve(projects), 'made-old.png') });
    console.log('things:', await page.evaluate(() => { const w = window.__mapmaker.store.world; return JSON.stringify({ single: w.all('flat_thing').length, squares: w.all('flat_chunk').length }); }));
  } else {
    mkdirSync(out, { recursive: true });
    await page.getByTestId('project-Towns').dblclick(); await page.waitForFunction(() => window.__mapmaker.store.world?.all('map_space').length); await wait(page, 1500);
    for (const [id, name, at] of [['modern', 'Modern city', [120, 60]], ['old', 'Old town', [60, 40]]]) {
      if (which !== 'both' && which !== id) continue;
      await page.evaluate((name) => { const s = window.__mapmaker.store, sp = s.world.all('map_space').find((x) => x.name === name); s.openMap(sp.id); s.jumpTo('map'); s.set({ home: null, dialog: null }); }, name);
      await wait(page, 700); await page.keyboard.press('v');
      if (look && (await page.evaluate(() => !!window.__mapmaker.bench.flat.setFlatView))) { await page.evaluate((look) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.setFlatView(w, s.spaceId, look === 'old' ? { town: 0 } : { town: 1, townLook: look === 'plan' ? 'plan' : 'roofs', heights: look === 'heights' }, 'The town drawing')); }, look); await wait(page, 300); }
      if (theme) { await page.evaluate((theme) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.setFlat(w, s.spaceId, { look: theme }, 'The theme')); }, theme); await wait(page, 300); }
      const b = await page.getByTestId('map-canvas').boundingBox(); await page.mouse.move(b.x + 14, b.y + 14);
      for (const m of sizes.split(',').map(Number)) { await see(at[0], at[1], m); await settle(); await page.getByTestId('map-canvas').screenshot({ path: join(out, `${id}-${m}.png`) }); }
    }
  }
} catch (e) { console.log('FAILED', String(e.message ?? e).slice(0, 1200)); await page.screenshot({ path: join(resolve(projects), 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); srv.stop(); }
