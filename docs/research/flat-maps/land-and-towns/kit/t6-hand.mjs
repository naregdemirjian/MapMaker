// Step T6: what the user does by hand to a great city's main roads stays, and what the tool says of a city too large for one project:
//   node t6-hand.mjs <app folder (holds dist/)> <projects folder> <port> <out folder>
// Each line says what was done and what stands; NOT RIGHT where something is not as it should be.
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out] = process.argv.slice(2);
mkdirSync(projects, { recursive: true }); mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
const browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(20000);
page.on('console', (m) => { if (m.type() === 'error') console.log('   the page says:', m.text().slice(0, 300)); });
const id = (t) => page.getByTestId(t), t0 = Date.now(), say = (what, ok = true) => console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${ok ? '' : 'NOT RIGHT: '}${what}`);
const flush = () => page.evaluate(() => window.__mapmaker.store.flush());
const ready = () => page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return e && !/Laying|Sketching/.test(e.textContent); }, null, { timeout: 120000 });
const built = async () => { await wait(page, 400); await page.waitForFunction(() => !document.querySelector('[data-testid=town-progress]'), null, { timeout: 240000 }); await flush(); await wait(page, 300); };
/** The map seen with a plan place (m) in the middle, at so many metres a pixel; and where such a place is on the page. */
const see = async (x, y, mpp) => { await page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]); await wait(page, 900); };
const screen = (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)))); }, [x, y]);
/** The city's main roads as they stand (kept thing by thing, with or without the tool's mark), by their id. (A quarter's own streets are kept by the square.) */
const roads = () => page.evaluate(() => { const s = window.__mapmaker.store, r = {}; for (const t of s.world.rows('flat_thing')) { if (t.space_id !== s.spaceId || t.kind !== 'road') continue; const p = JSON.parse(t.props); r[t.id] = { fill: p.fill ?? null, pk: p.pk ?? null, geom: JSON.parse(t.geom).map((v) => Math.round(v * 10) / 10) }; } return r; });
const newMap = async (name, w, h) => { await id('new-map-city').waitFor({ timeout: 60000 }); await id('new-map-city').check(); await wait(page, 200); await id('new-map-name').fill(name); await id('new-map-width').fill(String(w)); await id('new-map-height').fill(String(h)); await id('new-map-create').click(); await id('map-canvas').waitFor(); await wait(page, 1200); };
const paint = async (size, pts) => { const box = await id('map-canvas').boundingBox(), at = (x, y) => [box.x + box.width * x, box.y + box.height * y]; await id('town-size').fill(String(size)); await page.mouse.move(...at(...pts[0])); await page.mouse.down(); for (const p of pts.slice(1)) { await page.mouse.move(...at(...p), { steps: 10 }); await wait(page, 60); } await page.mouse.up(); };

try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await id('project-new').click(); await id('project-name').fill('Hand'); await id('project-create').click();
  await newMap('City', 14, 10.5);
  await id('build-town').click(); await paint(170, [[0.36, 0.42], [0.5, 0.36], [0.64, 0.45], [0.6, 0.62], [0.42, 0.62]]);
  await id('town-mains').selectOption('mesh'); await ready(); await page.keyboard.press('Enter'); await built();
  say(`built: "${await id('town-build').innerText()}"`, /All built/.test(await id('town-build').innerText()));
  // ---- a main road dragged by one of its points
  const was = await roads(), one = Object.entries(was).filter(([, r]) => r.geom.length >= 6).sort((a, b) => Math.hypot(a[1].geom[0], a[1].geom[1]) - Math.hypot(b[1].geom[0], b[1].geom[1]))[0], g = one[1].geom, k = 2 * Math.floor(g.length / 4);
  await page.keyboard.press('v'); await see(g[k], g[k + 1], 1);
  await page.mouse.click(...await screen((g[k] + g[k - 2]) / 2, (g[k + 1] + g[k - 1]) / 2)); await wait(page, 400);
  await page.mouse.move(...await screen(g[k], g[k + 1])); await page.mouse.down(); const to = await screen(g[k] + 90, g[k + 1] + 60); await page.mouse.move(...to, { steps: 8 }); await page.mouse.up(); await flush(); await wait(page, 300);
  const after = await roads(), moved = after[one[0]];
  say(`a main road's point dragged: ${moved && JSON.stringify(moved.geom) !== JSON.stringify(g) ? 'moved' : 'not moved'}, the tool's mark ${moved?.fill ? 'still on it' : 'gone'}`, !!moved && JSON.stringify(moved.geom) !== JSON.stringify(g) && !moved.fill);
  await page.screenshot({ path: join(resolve(out), 'dragged.png') });
  await id('build-town').click(); await ready(); say(`Town then: "${await id('town-build').innerText()}"`, /Build \d+ quarter/.test(await id('town-build').innerText()));
  await page.screenshot({ path: join(resolve(out), 'to-build.png') });
  await id('town-build').click(); await built(); const b = await roads();
  say(`built: the road as the user left it: ${JSON.stringify(b[one[0]]?.geom) === JSON.stringify(moved.geom)}; main roads ${Object.keys(was).length} before, ${Object.keys(b).length} now; "${await id('town-build').innerText()}"`, JSON.stringify(b[one[0]]?.geom) === JSON.stringify(moved.geom) && Object.keys(b).length === Object.keys(was).length);
  await page.screenshot({ path: join(resolve(out), 'dragged-built.png') });
  // ---- another one taken away
  const two = Object.entries(b).filter(([i, r]) => i !== one[0] && r.fill && r.geom.length >= 4).sort((a, c) => Math.hypot(a[1].geom[0] - g[0], a[1].geom[1] - g[1]) - Math.hypot(c[1].geom[0] - g[0], c[1].geom[1] - g[1]))[3], h = two[1].geom;
  await page.keyboard.press('v'); await see((h[0] + h[2]) / 2, (h[1] + h[3]) / 2, 1); await page.mouse.click(...await screen((h[0] + h[2]) / 2, (h[1] + h[3]) / 2)); await wait(page, 300); await page.keyboard.press('Delete'); await flush(); await wait(page, 300);
  const d = await roads(); say(`a main road taken away: ${d[two[0]] ? 'still there' : 'gone'}`, !d[two[0]]);
  await id('build-town').click(); await ready(); const says = await id('town-build').innerText(); await id('town-build').click(); await built(); const e = await roads();
  const fresh = Object.entries(e).filter(([i]) => !b[i]);
  say(`"${says}"; built: main roads ${Object.keys(b).length} before, ${Object.keys(e).length} now, ${fresh.length} of them new: it stays away`, Object.keys(e).length === Object.keys(b).length - 1);
  if (fresh.length) console.log('   gone:', JSON.stringify(two[1]).slice(0, 300), '\n   new:', fresh.map(([, r]) => JSON.stringify(r).slice(0, 200)).join('\n        '));
  await page.screenshot({ path: join(resolve(out), 'taken-away-built.png') });
  // ---- a city too large for one project
  await id('dock-tab-maps').click(); await page.getByRole('button', { name: '+ Map' }).click(); await newMap('Too large', 160, 120);
  await id('build-town').click(); await paint(200, [[0.2, 0.25], [0.8, 0.25], [0.8, 0.5], [0.2, 0.5], [0.2, 0.75], [0.8, 0.75]]);
  await id('town-way').selectOption('lanes').catch(() => {}); await id('town-mains').selectOption('grid'); await ready();
  await id('town-guess').waitFor({ timeout: 60000 }).catch(() => {}); await wait(page, 500);
  say(`160 km across: ${await id('town-sketch').innerText()} ${await id('town-guess').innerText().catch(() => '')} | ${await id('town-too-large').innerText().catch(() => '(no word of the size)')}`, (await id('town-too-large').count()) === 1);
  await page.screenshot({ path: join(resolve(out), 'too-large.png') });
} catch (e) { console.log('FAILED', String(e.stack ?? e).slice(0, 1500)); await page.screenshot({ path: join(resolve(out), 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); server.kill(); }
