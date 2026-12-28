// Step T2's look in the app: a city of five named parts painted with the Town tool on hilly ground by the sea, by a
// script of the user's own actions (mouse and keyboard) at a hand's pace: the pictures at each move, the built city
// at three sizes, one part built again another way with everything outside it compared, the panel's height.
//   node t2.mjs <app folder (holds dist/)> <projects folder> <port> <out folder> [city]
// `city`: stops once the city is built (a quick look).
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
const saved = () => page.evaluate(() => window.__mapmaker.store.queue);
const town = () => page.evaluate(() => { const s = window.__mapmaker.store, r = s.world.all('flat_tile').filter((t) => t.space_id === `${s.spaceId}#town`); return r.map((t) => ({ id: String(t.id).split('#town#')[1], ...JSON.parse(t.data) })); });
/** All things of the map that carry another mark than this: how many, and a sum over all they hold. */
const others = (mark) => page.evaluate((mark) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; let h = 0, n = 0, inside = 0; for (const t of F.thingsIn(s.world, s.spaceId, [-10000, -7000, 10000, 7000])) { if (t.props.fill === mark) { inside++; continue; } n++; const txt = JSON.stringify([t.kind, t.props, t.geom.map((v) => Math.round(v * 100))]); let k = 0; for (let i = 0; i < txt.length; i++) k = (Math.imul(k, 31) + txt.charCodeAt(i)) | 0; h = (h + k) | 0; } return { others: n, sum: h, inside }; }, mark);

// ---- the hand: what it does is counted, at a person's pace
let actions = 0;
const said = (what) => { actions++; console.log(`${String(actions).padStart(3)}. ${what}`); };
const pause = () => wait(page, 350);
/** A stroke over plan places (m), with the left button held: about a second and a half. */
async function stroke(pts) {
  const px = []; for (const [x, y] of pts) px.push(await pageAt(x, y));
  await page.mouse.move(px[0][0], px[0][1], { steps: 4 });
  await page.mouse.down();
  const L = px.slice(1).map((p, i) => Math.hypot(p[0] - px[i][0], p[1] - px[i][1])), all = L.reduce((a, b) => a + b, 0) || 1, steps = 40;
  for (let i = 1; i < px.length; i++) { const n = Math.max(2, Math.round((steps * L[i - 1]) / all)); for (let k = 1; k <= n; k++) { await page.mouse.move(px[i - 1][0] + ((px[i][0] - px[i - 1][0]) * k) / n, px[i - 1][1] + ((px[i][1] - px[i - 1][1]) * k) / n); await wait(page, 25); } }
  await page.mouse.up();
}
async function paint(pts, name) {
  await stroke(pts); said(`paint a part`);
  await id('flat-type-here').waitFor();
  return async () => { await id('flat-type-here').pressSequentially(name, { delay: 70 }); };
}
const click = async (t, what) => { await id(t).click(); said(what); await pause(); };
const sketched = async () => { const t0 = Date.now(); await page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return e && !/Sketching|Building/.test(e.textContent); }, null, { timeout: 20000 }); return Date.now() - t0; };
const height = async (what) => { const r = await page.evaluate(() => { const side = document.querySelector('[data-testid=build-side]'), p = document.querySelector('[data-testid=flat-options]'), b = p.getBoundingClientRect(); return { panel: Math.round(p.scrollHeight), room: Math.round(side.clientHeight), wide: Math.round(b.width), scrolls: side.scrollHeight > side.clientHeight + 1 }; }); console.log(`   the panel ${what}: ${r.panel} px of ${r.room} (${r.wide} wide)${r.scrolls ? ' SCROLLS' : ''}`); return r; };

try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await id('project-new').click(); await id('project-name').fill('T2'); await id('project-create').click();
  await id('new-map-city').waitFor({ timeout: 60000 });
  await id('new-map-city').check(); await wait(page, 200);
  await id('new-map-name').fill('City by the sea'); await id('new-map-width').fill('20'); await id('new-map-height').fill('14');
  await id('new-map-create').click(); await id('map-canvas').waitFor(); await wait(page, 1500);
  // The ground of step T1: hills, the sea to the west.
  await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ tool: 'build', flatTool: { ...s.flatTool, step: 'ground' } }); }); await wait(page, 300);
  if (await id('ground-on').count()) { await id('ground-on').click(); await wait(page, 600); }
  await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ flatTool: { ...s.flatTool, ground: { ...s.flatTool.ground, recipe: 'coast-west', seed: 7, relief: 160, reliefSet: true } } }); });
  await wait(page, 200);
  await id('ground-make').click(); await saved(); await wait(page, 2500);
  await see(-4300, 700, 4.6); await settle(); await away();

  // ---- a city of five named parts, from the first click to built
  const t0 = Date.now();
  await click('build-town', 'take the Town tool');
  await jpeg('1-the-tool');
  await stroke([[-5700, -300], [-3000, -350], [-3100, 300], [-5700, 300], [-5700, 950], [-3000, 900], [-3100, 1500], [-5500, 1550]]); said('paint where the city is');
  await pause();
  const first = await sketched(); console.log(`   sketched ${first} ms after the stroke`);
  await jpeg('2-the-city-painted');
  await click('town-hand-part', 'now its parts');
  const parts = [
    ['Downtown', [[-4750, 250], [-4250, 300], [-4250, 700], [-4750, 650]]],
    ['City blocks', [[-5600, 100], [-5300, 100], [-5300, 750], [-5600, 700]]],
    ['Row houses', [[-5500, 1350], [-4700, 1300], [-4700, 1500], [-5500, 1520]]],
    ['Hill gardens', [[-3950, 1100], [-3150, 1100], [-3150, 1450], [-3950, 1450]]],
    ['Garden rings', [[-3700, 0], [-3300, 0], [-3300, 350], [-3700, 350]]],
  ];
  for (const [i, [name, pts]] of parts.entries()) {
    const type = await paint(pts, name);
    if (i === 0) { await wait(page, 200); await page.keyboard.type('Down', { delay: 70 }); await jpeg('3-a-part-named'); await page.keyboard.type('town', { delay: 70 }); } else await type();
    await page.keyboard.press('Enter'); said(`type its name: ${name}`);
    await pause();
  }
  // One of them in rings and spokes.
  await click('town-more', 'open More'); await id('town-pattern').selectOption('rings'); said('its streets: rings and spokes'); await pause();
  const sk = await sketched(); console.log(`   sketched ${sk} ms after the last choice`);
  await jpeg('4-five-parts-sketched');
  await height('with More open');
  await page.mouse.move(...(await pageAt(-7200, 2300)));
  const b0 = Date.now();
  await page.keyboard.press('Enter'); said('Build (Enter)');
  await page.waitForFunction(() => /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 60000 }); await saved();
  const t1 = Date.now();
  console.log(`BUILT: ${actions} actions, ${((t1 - t0) / 1000).toFixed(1)} s from the first click to built (the building itself ${t1 - b0} ms)`);
  console.log('   said:', (await page.locator('.toast').first().innerText().catch(() => '')).replace(/\s+/g, ' '));
  await settle(); await away();
  await jpeg('5-built');
  const T = (await town())[0];
  console.log('   the plan:', JSON.stringify({ name: T.name, rest: [T.rest.way, T.rest.built?.n], parts: T.parts.map((p) => [p.id, p.name, p.way, p.built?.n]) }));
  if (mode !== 'city') {
    // ---- the built city at three sizes, with no tool in hand
    await page.keyboard.press('v'); await wait(page, 200);
    const c = await id('map-canvas').boundingBox(); await page.mouse.move(c.x + 14, c.y + 14);
    for (const [n, x, y, mpp] of [['6-city', -4350, 650, 3.4], ['7-quarter', -4450, 500, 1.1], ['8-blocks', -4480, 640, 0.4]]) { await see(x, y, mpp); await settle(); await jpeg(n); }
    // ---- one part built again another way: everything outside it as it was
    await see(-4300, 700, 4.6); await settle();
    const p = T.parts[2], mark = `${T.id}.${p.id}`, was = await others(mark);
    actions = 0;
    await click('build-town', 'take the Town tool');
    const q = await pageAt(-5100, 1420); await page.mouse.click(q[0], q[1]); said('click the row houses'); await pause();
    await id('town-way').selectOption('slabs'); said('its way: slabs in open ground'); await pause();
    await sketched(); await jpeg('9-one-part-again');
    await height('with a part in hand');
    await page.keyboard.press('Enter'); said('Build (Enter)');
    await page.waitForFunction(() => /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 60000 }); await saved();
    const now = await others(mark);
    console.log(`ONE PART AGAIN: outside it ${was.others} things before, ${now.others} after, ${was.sum === now.sum && was.others === now.others ? 'IDENTICAL' : 'NOT THE SAME'}; in it ${was.inside} -> ${now.inside}`);
    await settle(); await away(); await jpeg('10-one-part-built-again');
    // ---- the way further in: every number, in groups
    await click('town-all', 'open All numbers');
    for (const g of ['streets', 'roads', 'buildings', 'kinds']) { if (g !== 'streets') await id(`town-group-${g}`).click(); await wait(page, 200); await height(`all numbers, ${g}`); if (g === 'buildings') await jpeg('11-all-numbers'); }
    await id('town-back').click(); await wait(page, 200);
    await id('town-part-rest').click(); await wait(page, 200); await height('with the city in hand');
    await id('town-more').click(); await wait(page, 200); await height('with the city in hand and More open');
    // ---- one Undo
    const n0 = await others(''); await page.keyboard.press('Control+z'); await saved(); await wait(page, 300);
    const n1 = await others(''); console.log(`one Undo: ${n0.others} -> ${n1.others} things (before the part was built again there were ${was.others + was.inside})`);
  }
} catch (e) { console.log('FAILED', String(e.stack ?? e).slice(0, 1800)); await page.screenshot({ path: join(resolve(out), 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); server.kill(); }
