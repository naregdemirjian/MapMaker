// Step T1's look in the app: a city map of 20 by 14 km with hills and the sea to the west, parts of about 2 km²
// built on the land through Fill's "On the land" switch, and their pictures at three sizes.
//   node t1.mjs <app folder (holds dist/)> <projects folder> <port> <out folder> [probe]
// `probe`: only makes the ground and prints its heights every kilometre.
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out, mode = ''] = process.argv.slice(2);
mkdirSync(projects, { recursive: true }); mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
const browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(15000);
const settle = async () => { for (let k = 0; k < 200; k++) { await wait(page, 60); if (!(await page.evaluate(() => window.__mapmaker.store.renderer?.flatPainter?.lastCity?.pending))) break; } await wait(page, 500); };
/** The map seen with a plan place (m) in the middle, at so many metres a pixel. */
const see = (x, y, mpp) => page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]);
const pageAt = (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)))); }, [x, y]);
const tool = async (step) => { await page.evaluate((step) => { const s = window.__mapmaker.store; s.set({ tool: 'build', flatTool: { ...s.flatTool, step } }); }, step); await wait(page, 250); };
const count = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store; return m.bench.flat.thingCount(s.world, s.spaceId); });
const jpeg = async (name) => { const p = join(out, `${name}.jpg`); let q = 82; for (;;) { await page.screenshot({ path: p, type: 'jpeg', quality: q }); if (statSync(p).size < 395_000 || q <= 40) break; q -= 8; } return `${name}.jpg (${Math.round(statSync(p).size / 1024)} KB)`; };
const box = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];

/** A part built on the land through the Fill panel: its outline given, the way and the pattern chosen, the preview read, kept. */
async function part(name, outline, template, pattern, seed = 1) {
  await tool('fill');
  await page.getByTestId(`fill-template-${template}`).click(); await wait(page, 120);
  if (!(await page.getByTestId('fill-land').isChecked())) await page.getByTestId('fill-land').check();
  await page.getByTestId('fill-town-pattern').selectOption(pattern); await wait(page, 100);
  const before = await count(), t0 = Date.now();
  await page.evaluate(([outline, seed]) => { const s = window.__mapmaker.store, t = s.flatTool.fill; s.set({ flatTool: { ...s.flatTool, fill: { ...t, seed } }, flatFill: { space: s.spaceId, outline, inset: 0 } }); }, [outline, seed]);
  await page.getByTestId('fill-town-said').waitFor({ timeout: 120000 });
  const shown = Date.now() - t0, said = (await page.getByTestId('fill-town-said').innerText()).replace(/\s+/g, ' ');
  let cx = 0, cy = 0; for (let i = 0; i < outline.length; i += 2) { cx += outline[i] / (outline.length / 2); cy += outline[i + 1] / (outline.length / 2); }
  await away(); await see(cx, cy, 1.45); await settle();
  const pre = await jpeg(`${name}-0-preview`);
  const t1 = Date.now();
  await page.getByTestId('fill-keep').click(); await page.evaluate(() => window.__mapmaker.store.queue); await wait(page, 300);
  const kept = Date.now() - t1, after = await count();
  console.log(`${name} (${template}, ${pattern}): ${said}\n   in the app: shown after ${shown} ms, kept in ${kept} ms; things ${before} -> ${after}; ${pre}`);
  return { name, outline, cx, cy, before, after };
}
/** The messages put away, so they do not cover the map. */
const away = async () => { for (let k = 0; k < 12; k++) { const x = page.getByTestId('toast-close').first(); if (!(await x.count())) break; await x.click().catch(() => {}); await wait(page, 120); } };
/** Three sizes of a part: the whole, a quarter, a few blocks. */
async function shots(p) {
  await page.keyboard.press('v'); await wait(page, 200);
  await away();
  const b = await page.getByTestId('map-canvas').boundingBox(); await page.mouse.move(b.x + 14, b.y + 14);
  const names = [];
  // (The close ones a little off the middle: a part by rings has an open place there.)
  for (const [n, mpp, dx, dy] of [['1-whole', 1.45, 0, 0], ['2-quarter', 0.5, 200, 140], ['3-blocks', 0.2, 260, 180]]) { await see(p.cx + dx, p.cy + dy, mpp); await settle(); names.push(await jpeg(`${p.name}-${n}`)); }
  console.log(`   pictures: ${names.join(', ')}`);
}

try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('T1'); await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-city').waitFor({ timeout: 60000 });
  await page.getByTestId('new-map-city').check(); await wait(page, 200);
  await page.getByTestId('new-map-name').fill('City by the sea'); await page.getByTestId('new-map-width').fill('20'); await page.getByTestId('new-map-height').fill('14');
  await page.getByTestId('new-map-create').click(); await page.getByTestId('map-canvas').waitFor(); await wait(page, 1500);
  // The ground: hills, the sea to the west.
  await tool('ground');
  if (await page.getByTestId('ground-on').count()) { await page.getByTestId('ground-on').click(); await wait(page, 600); }
  await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ flatTool: { ...s.flatTool, ground: { ...s.flatTool.ground, recipe: 'coast-west', seed: 7, relief: 160, reliefSet: true } } }); });
  await wait(page, 200);
  await page.getByTestId('ground-make').click(); await page.evaluate(() => window.__mapmaker.store.queue); await wait(page, 2500);
  const heights = await page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, hs = F.heightsOf(s.world, s.spaceId), rows = []; for (let y = 6000; y >= -6000; y -= 1000) { const r = []; for (let x = -9000; x <= 0; x += 1000) r.push(Math.round(F.heightAt(hs, x, y))); rows.push(`${String(y).padStart(6)}: ${r.map((v) => String(v).padStart(4)).join(' ')}`); } return { cell: hs.cell, sea: F.flatOf(s.world.get('map_space', s.spaceId)).ground.sea, rows }; });
  console.log(`ground: cells of ${heights.cell} m, the sea at ${heights.sea} m; heights (m) every km, x from -9 to 0 km:\n${heights.rows.join('\n')}`);
  if (mode === 'probe') { await see(-5000, 0, 6); await settle(); console.log(await jpeg('ground')); }
  else {
    // Four parts of about 2 km² each, side by side from the shore up the hills.
    const A = await part('towers-grid', [-6000, -625, -4400, -545, -4340, 625, -5960, 565], 'towers', 'grid');
    const B = await part('courts-rings', box(-4250, -700, -2700, 600), 'courts', 'rings');
    const C = await part('lots-slope', box(-6000, 700, -4400, 1950), 'lots', 'slope');
    const D = await part('slabs-grid', box(-4250, 700, -2700, 1950), 'slabs', 'grid');
    for (const p of [A, B, C, D]) await shots(p);
    await see(-4350, 650, 2.9); await settle(); console.log(`   all four: ${await jpeg('all-four')}`);
    // One Undo takes a part back; again brings it back.
    const all = await count();
    await page.keyboard.press('Control+z'); await page.evaluate(() => window.__mapmaker.store.queue); await wait(page, 500);
    const undone = await count();
    await page.keyboard.press('Control+Shift+z'); await page.evaluate(() => window.__mapmaker.store.queue); await wait(page, 500);
    console.log(`one Undo: ${all} -> ${undone} things (the last part made ${D.after - D.before}); again: ${await count()}`);
    // The first part built again with another try: every other thing is as it was.
    const snap = () => page.evaluate((id) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; let h = 0, n = 0; for (const t of F.thingsIn(s.world, s.spaceId, [-10000, -7000, 10000, 7000])) { if (t.props.fill === id) continue; n++; const txt = JSON.stringify([t.kind, t.props, t.geom]); let k = 0; for (let i = 0; i < txt.length; i++) k = (k * 31 + txt.charCodeAt(i)) | 0; h = (h + k) | 0; } return `${n} things, sum ${h}`; }, fillA);
    const fills = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store; return s.world.all('flat_tile').filter((t) => t.space_id === `${s.spaceId}#fill`).map((t) => ({ id: String(t.id).split('#fill#')[1], ...JSON.parse(t.data) })).map((f) => ({ id: f.id, template: f.template, seed: f.seed, town: !!f.town, pattern: f.town?.numbers?.pattern })); });
    let fillA = (await fills()).find((f) => f.template === 'towers').id;
    const others = await snap();
    await tool('fill');
    await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ flatTool: { ...s.flatTool, fill: { ...s.flatTool.fill, pick: true } } }); });
    await see(A.cx, A.cy, 1.1); await settle();
    const c = await pageAt(A.cx + 37, A.cy + 23); await page.mouse.click(c[0], c[1]); await wait(page, 600);
    await page.getByTestId('fill-old-change').click(); await wait(page, 300);
    await page.getByTestId('fill-town-said').waitFor({ timeout: 120000 });
    await page.getByTestId('fill-another').click(); await wait(page, 300);
    await page.getByTestId('fill-town-said').waitFor({ timeout: 120000 });
    await page.getByTestId('fill-keep').click(); await page.evaluate(() => window.__mapmaker.store.queue); await wait(page, 400);
    const now = await fills(), newA = now.find((f) => f.template === 'towers');
    fillA = newA.id;
    console.log(`built again: the towers part is try ${newA.seed} now (${JSON.stringify(now)}); the other things before: ${others}; after: ${await snap()}`);
    // A thing changed by hand is the user's own.
    console.log('by hand:', await page.evaluate((id) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, all = () => F.thingsIn(s.world, s.spaceId, [-10000, -7000, 10000, 7000]), one = all().find((t) => t.props.fill === id && t.kind === 'building'); s.execute((w) => F.updateThing(w, one.id, { name: 'The exchange' })); const mine = all().find((t) => t.name === 'The exchange'); return `fill mark before ${one.props.fill ? 'yes' : 'no'}, after ${mine?.props.fill ? 'yes' : 'no'}`; }, fillA));
  }
} catch (e) { console.log('FAILED', String(e.message ?? e).slice(0, 1500)); await page.screenshot({ path: join(resolve(out), 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); server.kill(); }
