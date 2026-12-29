// Step T4 in the app: the ground under a city. The great city of t6.mjs or the town of t2.mjs, by the same strokes and
// names, with "Ground under it" as asked for; its numbers, pictures at the same places; then, with `checks`, Undo, Leave
// after Ease and the city taken out, the land compared to the last bit.
//   node t4.mjs <app folder (holds dist/)> <projects folder> <port> <out folder> <city|town|village> <leave|ease|level|old> [checks]
// (`old`: an app without the control, for the times before.)
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out, what, way, mode = ''] = process.argv.slice(2), great = what === 'city', small = what === 'village';
const W = great ? 44000 : small ? 8000 : 20000, H = great ? 33000 : small ? 6000 : 14000;
mkdirSync(projects, { recursive: true }); mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
const browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(20000);
page.on('console', (m) => { if (m.type() === 'error') console.log('   the page says:', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('   the page fails:', String(e.stack ?? e).slice(0, 600)));
const id = (t) => page.getByTestId(t);
const settle = async () => { for (let k = 0; k < 200; k++) { await wait(page, 60); if (!(await page.evaluate(() => window.__mapmaker.store.renderer?.flatPainter?.lastCity?.pending))) break; } await wait(page, 500); };
const see = (x, y, mpp) => page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]);
const pageAt = (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)))); }, [x, y]);
const jpeg = async (name) => { const p = join(out, `${what}-${name}-${way}.jpg`); let q = 82; for (;;) { await page.screenshot({ path: p, type: 'jpeg', quality: q }); if (statSync(p).size < 395_000 || q <= 40) break; q -= 8; } console.log(`   picture ${what}-${name}-${way}.jpg (${Math.round(statSync(p).size / 1024)} KB)`); };
const away = async () => { for (let k = 0; k < 12; k++) { const x = id('toast-close').first(); if (!(await x.count())) break; await x.click().catch(() => {}); await wait(page, 120); } };
const saved = () => page.evaluate(() => window.__mapmaker.store.flush());
const pause = () => wait(page, 300);
async function stroke(pts) {
  const px = []; for (const [x, y] of pts) px.push(await pageAt(x, y));
  await page.mouse.move(px[0][0], px[0][1], { steps: 4 });
  await page.mouse.down();
  for (let i = 1; i < px.length; i++) for (let k = 1; k <= 12; k++) { await page.mouse.move(px[i - 1][0] + ((px[i][0] - px[i - 1][0]) * k) / 12, px[i - 1][1] + ((px[i][1] - px[i - 1][1]) * k) / 12); await wait(page, 20); }
  await page.mouse.up();
}
const ready = async () => { const t0 = Date.now(); await page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return e && !/Laying|Sketching/.test(e.textContent); }, null, { timeout: 120000 }); return Date.now() - t0; };
const size = () => { let n = 0; const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (/^project\.db/.test(e.name)) n += statSync(p).size; } }; walk(resolve(projects)); return (n / 1e6).toFixed(1); };
/** The ground as it is read now, kept under a name; how it differs from one kept. */
const keepGround = (name) => page.evaluate((name) => { const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat; (window.__ground ??= {})[name] = new Int32Array(F.heightsOf(s.world, s.spaceId).h.slice().buffer); }, name);
const differs = (name) => page.evaluate((name) => { const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat, a = window.__ground[name], b = new Int32Array(F.heightsOf(s.world, s.spaceId).h.slice().buffer); let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n ? `${n} of ${a.length} cells differ` : 'THE SAME TO THE LAST BIT'; }, name);
const isBuilt = async () => { if (great) { await id('town-progress').waitFor({ timeout: 60000 }).catch(() => {}); await page.waitForFunction(() => !document.querySelector('[data-testid=town-progress]'), null, { timeout: 600000 }); } else await page.waitForFunction(() => /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 90000 }); };
/** What stands: buildings, km of street; of them in water; how sharply the city's own main roads turn. */
const count = () => page.evaluate(() => {
  const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat, hs = F.heightsOf(s.world, s.spaceId), sea = F.flatOf(s.world.get('map_space', s.spaceId)).ground.sea ?? 0, r = { buildings: 0, streets: 0, main: 0, sharp: 0, housesUnder: 0, things: 0 };
  F.eachThing(s.world, s.spaceId, (t) => {
    r.things++;
    if (t.kind === 'building') { r.buildings++; if (F.heightAt(hs, t.geom[0], t.geom[1]) < sea - 0.2) r.housesUnder++; }
    if (t.kind !== 'road') return;
    let L = 0; const g = t.geom; for (let i = 2; i < g.length; i += 2) L += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]);
    r.streets += L;
    if (typeof t.props.fill !== 'string' || !t.props.fill.endsWith('.frame')) return;
    r.main += L;
    // Every 20 m: the way before against the way after, 80 m each; more than 45 degrees within that is a sharp turn.
    const P = []; let d = 0; for (let i = 2; i < g.length; i += 2) { const l = Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]); while (d < l) { P.push([g[i - 2] + ((g[i] - g[i - 2]) * d) / l, g[i - 1] + ((g[i + 1] - g[i - 1]) * d) / l]); d += 20; } d -= l; }
    let last = -99;
    for (let i = 4; i + 4 < P.length; i++) { const a = Math.atan2(P[i][1] - P[i - 4][1], P[i][0] - P[i - 4][0]), b = Math.atan2(P[i + 4][1] - P[i][1], P[i + 4][0] - P[i][0]); let k = Math.abs(b - a); if (k > Math.PI) k = 2 * Math.PI - k; if (k > Math.PI / 4 && i - last > 8) { r.sharp++; last = i; } }
  });
  return { ...r, streets: Math.round(r.streets / 1000), main: Math.round(r.main / 1000) };
});

try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await id('project-new').click(); await id('project-name').fill('T4'); await id('project-create').click();
  await id('new-map-city').waitFor({ timeout: 60000 });
  await id('new-map-city').check(); await wait(page, 200);
  await id('new-map-name').fill('City'); await id('new-map-width').fill(String(W / 1000)); await id('new-map-height').fill(String(H / 1000));
  await id('new-map-create').click(); await id('map-canvas').waitFor(); await wait(page, 1500);
  await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ tool: 'build', flatTool: { ...s.flatTool, step: 'ground' } }); }); await wait(page, 300);
  if (await id('ground-on').count()) { await id('ground-on').click(); await wait(page, 600); }
  await page.evaluate((relief) => { const s = window.__mapmaker.store; s.set({ flatTool: { ...s.flatTool, ground: { ...s.flatTool.ground, recipe: 'coast-west', seed: 7, relief, reliefSet: true } } }); }, great ? 420 : small ? 110 : 160);
  await wait(page, 200);
  await id('ground-make').click(); await saved(); await wait(page, 2500);
  if (great) await page.evaluate((m) => { const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat; s.execute((w) => F.addThings(w, s.spaceId, [{ kind: 'river', props: { source: 60, mouth: 260 }, geom: [0.45, 0.33, 0.3, 0.2, 0.2, 0.14, 0.05, 0.1, -0.1, 0.02, -0.2, 0.03, -0.33, -0.02].map((v) => v * m) }], 'River')); }, W);
  await keepGround('land');
  const whole = great ? [-1000, 0, 33] : small ? [300, 300, 1.8] : [-4300, 700, 4.6]; await see(...whole); await settle(); await away();
  console.log(`   the empty map: project.db ${size()} MB`);

  // ---- the plan, by the strokes of t6.mjs and t2.mjs
  await id('build-town').click(); await pause();
  if (great) {
    await id('town-size').evaluate((e) => { e.focus(); }); await id('town-size').fill('170');
    await stroke([[-11500, 4500], [0, 8000], [13000, 6000], [15000, -3000], [6000, -8500], [-6000, -7500], [-11500, -3000], [0, 0]]); await pause();
    await id('town-mains').selectOption('mesh'); await pause();
  } else if (small) await stroke([[-300, -200], [900, -200], [900, 300], [-300, 300], [-300, 800], [900, 800]]);
  else await stroke([[-5700, -300], [-3000, -350], [-3100, 300], [-5700, 300], [-5700, 950], [-3000, 900], [-3100, 1500], [-5500, 1550]]);
  await pause();
  if (way !== 'old') { await id('town-ground').waitFor(); if ((await id('town-ground').inputValue()) !== way) { await id('town-ground').selectOption(way); await pause(); } }
  const first = await ready(); await id('town-hand-part').click();
  if (great) await id('town-size').fill('46');
  const parts = great ? [['Downtown', [[-4300, 1200], [-3300, 1500]]], ['Inner blocks', [[-9000, -1500], [-5000, -2600], [-800, -2200]]], ['Harbour blocks', [[-13500, 4000], [-12800, 7000]]], ['North terraces', [[-3500, 9500], [2000, 10500], [5000, 9500]]], ['Estates', [[4000, -8000], [9000, -7500], [6500, -9500]]], ['Closes', [[14500, 3500], [17000, 1500], [15500, -1500]]], ['Old town', [[1500, 4200], [2300, 4500]]], ['Lanes', [[-9000, -8500], [-5000, -9500]]]]
    : small ? [['Old town', [[250, 250], [400, 300]]], ['Row houses', [[-250, 700], [150, 750]]], ['Gardens', [[750, 700], [850, 300]]]]
    : [['Downtown', [[-4750, 250], [-4250, 300], [-4250, 700], [-4750, 650]]], ['City blocks', [[-5600, 100], [-5300, 100], [-5300, 750], [-5600, 700]]], ['Row houses', [[-5500, 1350], [-4700, 1300], [-4700, 1500], [-5500, 1520]]], ['Hill gardens', [[-3950, 1100], [-3150, 1100], [-3150, 1450], [-3950, 1450]]], ['Garden rings', [[-3700, 0], [-3300, 0], [-3300, 350], [-3700, 350]]]];
  for (const [name, pts] of parts) { await stroke(pts); await id('flat-type-here').waitFor(); await id('flat-type-here').pressSequentially(name, { delay: 25 }); await page.keyboard.press('Enter'); await pause(); }
  if (!great && !small) { await id('town-more').click(); await id('town-pattern').selectOption('rings'); await pause(); await id('town-more').click(); }
  await id('town-part-rest').click(); await pause();
  console.log(`   sketched ${first} ms after the city, ${await ready()} ms after its last part; the ground before Build: ${await differs('land')}`);
  await away(); await jpeg('1-plan');
  const c = await id('map-canvas').boundingBox(), b0 = Date.now();
  await page.mouse.move(c.x + 14, c.y + 14);
  await page.keyboard.press('Enter'); await isBuilt(); const ms = Date.now() - b0; await saved();
  console.log(`BUILT (${what}, ${way}) in ${(ms / 1000).toFixed(1)} s; project.db ${size()} MB`);
  console.log('   said:', (await page.locator('.toast').first().innerText().catch(() => '')).replace(/\s+/g, ' '));
  console.log('   ', JSON.stringify(await count()));
  console.log('    the ground against the land before:', await differs('land'));
  await keepGround('built');

  // ---- pictures, no tool in hand
  await page.keyboard.press('v'); await wait(page, 200); await away(); await page.mouse.move(c.x + 14, c.y + 14);
  const places = great ? [['2-whole', ...whole], ['3-hills', 9000, 3000, 8], ['4-edge', 15200, 4200, 8], ['5-quarters', 8800, 3200, 2.4], ['6-streets', 8900, 3300, 0.6]] : small ? [['2-whole', ...whole], ['3-quarters', 100, 600, 0.8], ['4-edge', 1000, 600, 0.8], ['5-streets', -50, 650, 0.3]] : [['2-whole', ...whole], ['3-quarters', -3700, 900, 1.6], ['4-edge', -2700, 900, 1.6], ['5-streets', -3550, 1250, 0.45]];
  for (const [n, ...at] of places) { await see(...at); await settle(); await jpeg(n); }
  const tick = async (name, on) => { await id('view-button').click(); await id(`flat-${name}`).setChecked(on); await page.keyboard.press('Escape'); await id('view-menu').waitFor({ state: 'detached' }); };
  await tick('tilt', true); await see(...(great ? [9000, 2600, 3] : small ? [100, 600, 0.8] : [-3700, 900, 1.6])); await page.mouse.move(c.x + 14, c.y + 14); await settle(); await wait(page, 1500); await jpeg('7-tilted'); await tick('tilt', false); await wait(page, 400);

  if (mode === 'checks') {
    await page.keyboard.press('Control+z'); await saved(); await wait(page, 500); console.log('ONE UNDO: the land', await differs('land'), JSON.stringify(await count()));
    await page.keyboard.press('Control+Shift+z'); await saved(); await wait(page, 500); console.log('REDO: the ground as built', await differs('built'));
    await id('build-town').click(); await pause(); await id('town-part-rest').click(); await pause();
    await id('town-ground').selectOption('leave'); await pause(); await ready(); await page.keyboard.press('Enter'); await wait(page, 300); await isBuilt(); await saved(); console.log('LEAVE AFTER IT, built: the land', await differs('land'));
    await id('town-ground').selectOption('ease'); await pause(); await ready(); await page.keyboard.press('Enter'); await wait(page, 300); await isBuilt(); await saved(); console.log('EASE again: the ground as built', await differs('built'));
    await id('town-menu').click(); await id('town-out').click(); await wait(page, 500); await saved(); console.log('THE CITY TAKEN OUT: the land', await differs('land'), JSON.stringify(await count()));
  }
} catch (e) { console.log('FAILED', String(e.stack ?? e).slice(0, 1800)); await page.screenshot({ path: join(resolve(out), 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); server.kill(); }
