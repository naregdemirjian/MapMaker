// Step T6 in the app: a great city laid out and built by a script of the user's own actions (mouse and keyboard, at a
// hand's pace) while the map is moved about: the actions, the time, the buildings, the slowest frame while it builds,
// pictures; then the same city built in another order, one quarter and one part again, and another layout on it.
//   node t6.mjs <app folder (holds dist/)> <projects folder> <port> <out folder> [map's width, km: 44] [city: only the first build] [layout: mesh]
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out, wide = '44', mode = '', layout = 'mesh'] = process.argv.slice(2), W = Number(wide) * 1000, H = W * 0.75, S = W / 44000;
mkdirSync(projects, { recursive: true }); mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
const browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(20000);
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('   the page says:', m.text().slice(0, 300)); });
const id = (t) => page.getByTestId(t);
const settle = async () => { for (let k = 0; k < 200; k++) { await wait(page, 60); if (!(await page.evaluate(() => window.__mapmaker.store.renderer?.flatPainter?.lastCity?.pending))) break; } await wait(page, 400); };
/** The map seen with a plan place (m) in the middle, at so many metres a pixel. */
const see = (x, y, mpp) => page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]);
const pageAt = (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)))); }, [x, y]);
const jpeg = async (name) => { const p = join(out, `${name}.jpg`); let q = 82; for (;;) { await page.screenshot({ path: p, type: 'jpeg', quality: q }); if (statSync(p).size < 395_000 || q <= 40) break; q -= 8; } console.log(`   picture ${name}.jpg (${Math.round(statSync(p).size / 1024)} KB)`); };
const away = async () => { for (let k = 0; k < 12; k++) { const x = id('toast-close').first(); if (!(await x.count())) break; await x.click().catch(() => {}); await wait(page, 120); } };
const saved = () => page.evaluate(() => window.__mapmaker.store.flush());
/** All things of the map (but those `not` names): how many, and a sum over all they hold, whatever order they were made in. */
const sum = (not = null) => page.evaluate((not) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; let h = 0, n = 0, b = 0; F.eachThing(s.world, s.spaceId, (t) => { if (not && Object.entries(not).every(([k, v]) => t.props[k] === v)) return; const x = JSON.stringify([t.kind, t.name, t.props, t.geom]); let k = 0; for (let i = 0; i < x.length; i++) k = (Math.imul(k, 31) + x.charCodeAt(i)) | 0; h = (h + k) | 0; n++; if (t.kind === 'building') b++; }); return { n, h, b }; }, not);
let actions = 0;
const said = (what) => { actions++; console.log(`${String(actions).padStart(3)}. ${what}`); };
const pause = () => wait(page, 350);
async function stroke(pts) {
  const px = []; for (const [x, y] of pts) px.push(await pageAt(x * S, y * S));
  await page.mouse.move(px[0][0], px[0][1], { steps: 4 });
  await page.mouse.down();
  for (let i = 1; i < px.length; i++) for (let k = 1; k <= 12; k++) { await page.mouse.move(px[i - 1][0] + ((px[i][0] - px[i - 1][0]) * k) / 12, px[i - 1][1] + ((px[i][1] - px[i - 1][1]) * k) / 12); await wait(page, 25); }
  await page.mouse.up();
}
const click = async (t, what) => { await id(t).click(); said(what); await pause(); };
const ready = async () => { const t0 = Date.now(); await page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return e && !/Laying|Sketching/.test(e.textContent); }, null, { timeout: 120000 }); return Date.now() - t0; };
const progress = () => page.evaluate(() => { const e = document.querySelector('[data-testid=town-progress]'); return e ? { done: Number(e.dataset.done), all: Number(e.dataset.all), text: e.textContent } : null; });
/** Until the build is over, or so much of it done (0 to 1); `look`: what the hand does meanwhile, again and again. */
const until = async (share = 2, look = null, ms = 900000) => { const t0 = Date.now(); for (let k = 0; ; k++) { const p = await progress(); if (!p) break; if (p.all && p.done / p.all >= share) break; if (Date.now() - t0 > ms) throw new Error(`still building: ${p.text}`); if (look) await look(k); else await wait(page, 150); } };
/** Frames watched from now on: the longest and how many over 50 ms, till `frames()` reads them. */
const watch = () => page.evaluate(() => { const w = (window.__frames = { max: 0, over: 0, n: 0, sum: 0, longest: [], on: true }); let last = performance.now(); const f = () => { const t = performance.now(), d = t - last; last = t; w.n++; w.sum += d; w.max = Math.max(w.max, d); if (d > 50) w.over++; w.longest.push(Math.round(d)); if (w.longest.length > 4000) w.longest = w.longest.sort((a, b) => b - a).slice(0, 50); if (w.on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
const frames = () => page.evaluate(() => { const w = window.__frames; w.on = false; return { frames: w.n, mean: Math.round(w.sum / w.n), slowest: Math.round(w.max), over50: w.over, longest: w.longest.sort((a, b) => b - a).slice(0, 8) }; });
const built = () => page.evaluate(() => window.__mapmaker.store && window.__mapmaker.bench.flat.cityBuilt?.());
const size = () => { let n = 0; const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (/^project\.db/.test(e.name)) n += statSync(p).size; } }; walk(resolve(projects)); return Math.round(n / 1e6); };

try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await id('project-new').click(); await id('project-name').fill('T6'); await id('project-create').click();
  await id('new-map-city').waitFor({ timeout: 60000 });
  await id('new-map-city').check(); await wait(page, 200);
  await id('new-map-name').fill('Great city'); await id('new-map-width').fill(String(W / 1000)); await id('new-map-height').fill(String(H / 1000));
  await id('new-map-create').click(); await id('map-canvas').waitFor(); await wait(page, 1500);
  await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ tool: 'build', flatTool: { ...s.flatTool, step: 'ground' } }); }); await wait(page, 300);
  if (await id('ground-on').count()) { await id('ground-on').click(); await wait(page, 600); }
  await page.evaluate((relief) => { const s = window.__mapmaker.store; s.set({ flatTool: { ...s.flatTool, ground: { ...s.flatTool.ground, recipe: 'coast-west', seed: 7, relief, reliefSet: true } } }); }, Math.min(420, W / 60));
  await wait(page, 200);
  await id('ground-make').click(); await saved(); await wait(page, 2500);
  await page.evaluate((m) => { const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat; s.execute((w) => F.addThings(w, s.spaceId, [{ kind: 'river', props: { source: 60, mouth: 260 }, geom: [0.45, 0.33, 0.3, 0.2, 0.2, 0.14, 0.05, 0.1, -0.1, 0.02, -0.2, 0.03, -0.33, -0.02].map((v) => v * m) }], 'River')); }, W);
  const whole = [-1000 * S, 0, 33 * S]; await see(...whole); await settle(); await away();

  // ---- the city laid out
  const t0 = Date.now();
  await click('build-town', 'take the Town tool');
  await id('town-size').evaluate((e) => { e.focus(); }); await id('town-size').fill('170'); said('a wide brush');
  await stroke([[-11500, 4500], [0, 8000], [13000, 6000], [15000, -3000], [6000, -8500], [-6000, -7500], [-11500, -3000], [0, 0]]); said('paint where the city is'); await pause();
  await id('town-mains').selectOption(layout); said(`main roads: ${await id('town-mains').locator('option:checked').innerText()}`); await pause();
  console.log(`   the main roads sketched after ${await ready()} ms: ${await id('town-sketch').innerText()}`);
  await away(); await jpeg('1-layout-sketched');
  await click('town-hand-part', 'now its parts');
  await id('town-size').fill('46'); said('a narrower brush');
  // (No stroke begins on the part in hand: there it would widen it.)
  for (const [name, pts] of [['Downtown', [[-4300, 1200], [-3300, 1500]]], ['Inner blocks', [[-9000, -1500], [-5000, -2600], [-800, -2200]]], ['Harbour blocks', [[-13500, 4000], [-12800, 7000]]], ['North terraces', [[-3500, 9500], [2000, 10500], [5000, 9500]]], ['Estates', [[4000, -8000], [9000, -7500], [6500, -9500]]], ['Closes', [[14500, 3500], [17000, 1500], [15500, -1500]]], ['Old town', [[1500, 4200], [2300, 4500]]], ['Lanes', [[-9000, -8500], [-5000, -9500]]]]) {
    await stroke(pts); said('paint a part'); await id('flat-type-here').waitFor(); await id('flat-type-here').pressSequentially(name, { delay: 40 }); await page.keyboard.press('Enter'); said(`type its name: ${name}`); await pause();
  }
  console.log(`   ready ${await ready()} ms after the last part: ${await id('town-sketch').innerText()}`);
  const guess = await id('town-guess').waitFor({ timeout: 20000 }).then(() => id('town-guess').innerText(), () => '(nothing said: a small build)'); console.log('   said before it:', guess);
  await away(); await jpeg('2-parts');
  // ---- built, the map moved about meanwhile
  await watch();
  const b0 = Date.now();
  await page.keyboard.press('Enter'); said('Build (Enter)');
  await id('town-progress').waitFor({ timeout: 60000 }); console.log(`   the first quarters in the line after ${Date.now() - b0} ms`);
  const c = await id('map-canvas').boundingBox(), mid = [c.x + c.width / 2, c.y + c.height / 2];
  const wander = async (k) => {
    await page.mouse.move(mid[0], mid[1]);
    if (k % 6 < 3) { await page.keyboard.down('Space'); await page.mouse.down(); for (let i = 0; i < 14; i++) { await page.mouse.move(mid[0] + 160 * Math.sin((k + i / 14) * 1.7), mid[1] + 110 * Math.cos((k + i / 14) * 1.3) - 110); await wait(page, 16); } await page.mouse.up(); await page.keyboard.up('Space'); }
    else { await page.mouse.wheel(0, k % 6 === 3 ? -400 : k % 6 === 4 ? -300 : 700); await wait(page, 250); }
  };
  await until(0.45, wander);
  await see(...whole); await settle(); await away(); await jpeg('3-half-built');
  await until(2, wander);
  const b1 = Date.now(), fr = await frames(); await saved();
  console.log(`BUILT: ${actions} actions, ${((b1 - t0) / 1000).toFixed(1)} s from the first click to built (the building itself ${((b1 - b0) / 1000).toFixed(1)} s)`);
  console.log('   frames while it built:', JSON.stringify(fr));
  console.log('   said:', (await page.locator('.toast').first().innerText().catch(() => '')).replace(/\s+/g, ' '));
  const all = await sum(); console.log(`   ${all.b.toLocaleString('en')} buildings, ${all.n.toLocaleString('en')} things; project.db ${size()} MB`);
  await page.keyboard.press('v'); await wait(page, 200); await away(); await page.mouse.move(c.x + 14, c.y + 14);
  for (const [n, x, y, mpp] of [['4-whole', ...whole], ['5-part', -3800 * S, 900 * S, 5], ['6-streets', -3900 * S, 1300 * S, 0.8]]) { await see(x, y, mpp); await settle(); await jpeg(n); }
  const tick = async (name, on) => { await id('view-button').click(); await id(`flat-${name}`).setChecked(on); await page.keyboard.press('Escape'); await id('view-menu').waitFor({ state: 'detached' }); };
  await tick('tilt', true); await see(-4200 * S, 1000 * S, 2.2); await page.mouse.move(c.x + 14, c.y + 14); await settle(); await wait(page, 1500); await jpeg('7-tilted'); await tick('tilt', false); await wait(page, 500);
  if (mode !== 'city') {
    await click('build-town', 'take the Town tool');
    await see(...whole);
    // ---- one Undo, then the same city in another order: the view far off in a corner
    let u = Date.now(); await page.keyboard.press('Control+z'); await saved(); await wait(page, 300);
    const none = await sum(); console.log(`one Undo: ${all.n} -> ${none.n} things, ${((Date.now() - u) / 1000).toFixed(1)} s`);
    await see(12000 * S, -6000 * S, 10); await ready(); await page.keyboard.press('Enter'); await id('town-progress').waitFor({ timeout: 60000 }); await until();
    await saved(); const other = await sum(); console.log(`THE SAME CITY IN ANOTHER ORDER: ${other.h === all.h && other.n === all.n ? 'THE SAME' : `NOT THE SAME ${JSON.stringify([all, other])}`}`);
    // ---- one quarter again
    await see(...whole); await away();
    await click('town-hand-quarter', 'the hand Quarter');
    const p = await pageAt(2500 * S, 500 * S); await page.mouse.click(p[0], p[1]); said('click a quarter'); await pause();
    const q = await page.evaluate(() => window.__mapmaker.store.flatTool.town.quarter), o0 = await sum({ q });
    await click('town-quarter-another', 'Another one'); await wait(page, 300); await until(); await saved();
    const o1 = await sum({ q }), a1 = await sum(); console.log(`ONE QUARTER AGAIN: outside it ${o0.h === o1.h && o0.n === o1.n ? 'IDENTICAL' : 'NOT THE SAME'}; in it ${a1.h === all.h ? 'the same (!)' : 'another roll'}`);
    await jpeg('8-one-quarter');
    // ---- one part again, another way
    await click('town-hand-part', 'the hand Part');
    const r = await pageAt(6500 * S, -8000 * S); await page.mouse.click(r[0], r[1]); said('click a part'); await pause();
    const part = await page.evaluate(() => { const s = window.__mapmaker.store, t = JSON.parse(s.world.all('flat_tile').find((x) => x.space_id === `${s.spaceId}#town`).data); return [`${s.world.all('flat_tile').find((x) => x.space_id === `${s.spaceId}#town`).id.split('#town#')[1]}.${s.flatTool.town.part}`, t.parts.length]; });
    const p0 = await sum({ fill: part[0] }); await id('town-way').selectOption('rows'); said('its way: row houses'); await pause(); await ready();
    await page.keyboard.press('Enter'); said('Build (Enter)'); await id('town-progress').waitFor({ timeout: 60000 }).catch(() => {}); await until(); await saved();
    const p1 = await sum({ fill: part[0] }); console.log(`ONE PART ANOTHER WAY (${part[0]}): every other thing ${p0.h === p1.h && p0.n === p1.n ? 'IDENTICAL' : `NOT THE SAME ${JSON.stringify([p0, p1])}`}`);
    // ---- the user's own hand work, then another layout
    await page.evaluate((S) => { const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat; const ids = s.execute((w) => F.addThings(w, s.spaceId, [{ kind: 'building', props: { cls: 'house', mine: 1 }, geom: [2000 * S, 3000 * S, 2020 * S, 3000 * S, 2020 * S, 3000 * S + 14, 2000 * S, 3000 * S + 14] }], 'My house')); return ids?.length; }, S);
    await id('town-part-rest').click(); await pause(); await id('town-mains').selectOption('rings'); said('main roads: rings and spokes, on the built city'); console.log(`   laid after ${await ready()} ms`); await wait(page, 400); await away(); await jpeg('9-another-layout');
    await page.keyboard.press('Enter'); said('Build (Enter)'); await id('town-progress').waitFor({ timeout: 60000 }); await until(); await saved();
    const still = await page.evaluate(() => { const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat, q = new Set(JSON.parse([...s.world.rows('flat_chunk')].find((r) => r.id.endsWith('#frame')).data).quarters.map((x) => x.id)); let mine = 0, left = 0; F.eachThing(s.world, s.spaceId, (t) => { if (t.props.mine) mine++; else if (typeof t.props.fill === 'string' && !t.props.fill.endsWith('.frame') && !q.has(t.props.q)) left++; }); return { mine, left }; });
    console.log(`ANOTHER LAYOUT ON A BUILT CITY: my own house ${still.mine === 1 ? 'STAYS' : 'IS GONE'}; left of the city before: ${still.left}; ${JSON.stringify(await sum())}; said: ${(await page.locator('.toast').first().innerText().catch(() => '')).replace(/\s+/g, ' ')}`);
    await settle(); await away(); await jpeg('10-another-layout-built');
  }
  console.log(`project.db ${size()} MB at the end`);
} catch (e) { console.log('FAILED', String(e.stack ?? e).slice(0, 1800)); await page.screenshot({ path: join(resolve(out), 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); server.kill(); }
