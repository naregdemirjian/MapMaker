// Step T6: what happens to a great city's build when it is held, stopped, taken back, left half way or worked beside:
//   node t6-stops.mjs <app folder (holds dist/)> <projects folder> <port> <out folder> [map's width, km: 30]
// Each line says what was done and what stands; NOT RIGHT where something is not as it should be.
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out, wide = '30'] = process.argv.slice(2), W = Number(wide) * 1000;
mkdirSync(projects, { recursive: true }); mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
const browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(20000);
page.on('console', (m) => { if (m.type() === 'error') console.log('   the page says:', m.text().slice(0, 300)); });
const id = (t) => page.getByTestId(t), t0 = Date.now(), say = (what, ok = true) => console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${ok ? '' : 'NOT RIGHT: '}${what}`);
const flush = () => page.evaluate(() => window.__mapmaker.store.flush());
const now = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store; const row = [...s.world.rows('flat_chunk')].find((r) => r.space_id === `${s.spaceId}#town` && r.id.endsWith('#done')), p = document.querySelector('[data-testid=town-progress]'); return { things: m.bench.flat.thingCount(s.world, s.spaceId), quarters: row ? Object.keys(JSON.parse(row.data).done).length : 0, progress: p ? p.textContent : null, build: document.querySelector('[data-testid=town-build]')?.textContent ?? null, toast: document.querySelector('.toast')?.textContent ?? '' }; });
const done = async (share, ms = 240000) => { const s = Date.now(); for (;;) { const p = await page.evaluate(() => { const e = document.querySelector('[data-testid=town-progress]'); return e ? Number(e.dataset.done) / Number(e.dataset.all) : null; }); if (p === null || p >= share) return p; if (Date.now() - s > ms) throw new Error('still building'); await wait(page, 100); } };
const change = (label, fn, arg) => page.evaluate(([label, fn, arg]) => { const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat; return s.execute((w) => new Function('F', 'w', 'space', 'arg', `return (${fn})(F, w, space, arg)`)(F, w, s.spaceId, arg)) !== undefined; }, [label, String(fn), arg]);
const ready = () => page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return e && !/Laying|Sketching/.test(e.textContent); }, null, { timeout: 120000 });

try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await id('project-new').click(); await id('project-name').fill('Stops'); await id('project-create').click();
  await id('new-map-city').waitFor({ timeout: 60000 }); await id('new-map-city').check(); await wait(page, 200);
  await id('new-map-name').fill('Great city'); await id('new-map-width').fill(String(W / 1000)); await id('new-map-height').fill(String((W * 0.75) / 1000));
  await id('new-map-create').click(); await id('map-canvas').waitFor(); await wait(page, 1200);
  await id('build-town').click(); await id('town-size').fill('170');
  const box = await id('map-canvas').boundingBox(), at = (x, y) => [box.x + box.width * x, box.y + box.height * y];
  await page.mouse.move(...at(0.36, 0.42)); await page.mouse.down(); for (const p of [[0.5, 0.36], [0.64, 0.45], [0.6, 0.62], [0.42, 0.62]]) { await page.mouse.move(...at(...p), { steps: 10 }); await wait(page, 60); } await page.mouse.up();
  await id('town-mains').selectOption('grid'); await ready(); const plan = await now(); say(`laid out: ${await id('town-sketch').innerText()}`);
  // ---- held
  await page.keyboard.press('Enter'); await done(0.15); await id('town-pause').click(); await wait(page, 2500); await flush(); const h0 = await now(); await wait(page, 2000); const h1 = await now();
  say(`held: ${h0.progress}; two seconds later the same: ${h0.things === h1.things}`, h0.things === h1.things && h0.quarters > 0);
  // ---- worked beside: the user's own road through quarters that wait, and a house
  await change('My own road', (F, w, space, m) => F.addThings(w, space, [{ kind: 'road', props: { cls: 'street', mine: 1 }, geom: [0.12 * m, 0.02 * m, 0.2 * m, 0.05 * m] }, { kind: 'building', props: { cls: 'house', mine: 1 }, geom: [0.15 * m, 0.06 * m, 0.15 * m + 14, 0.06 * m, 0.15 * m + 14, 0.06 * m + 12, 0.15 * m, 0.06 * m + 12] }], 'My own road'), W);
  await id('town-pause').click(); await done(0.4);
  // ---- stopped
  await id('town-stop').click(); await id('town-build').waitFor({ timeout: 30000 }); await flush(); const s0 = await now();
  say(`stopped: ${s0.quarters} quarters stand, ${s0.things.toLocaleString('en')} things; the button says "${s0.build}"; said: ${s0.toast}`, s0.quarters > 0 && /rest/i.test(s0.build ?? ''));
  await page.screenshot({ path: join(resolve(out), 'stopped.png') });
  // ---- the project left half way: gone on with, the page opened again in the middle of it
  await page.keyboard.press('Enter'); await done(0.35); await page.reload(); await page.waitForFunction(() => !!window.__mapmaker); await wait(page, 1500);
  if (await id('project-Stops').count()) await id('project-Stops').dblclick();
  await page.waitForFunction(() => !!window.__mapmaker.store.world && !!window.__mapmaker.store.spaceId, null, { timeout: 60000 }); await wait(page, 1500);
  await page.evaluate(() => window.__mapmaker.store.jumpTo('map')); await id('build-town').click();
  await id('town-foot').waitFor(); await ready(); const r0 = await now();
  say(`opened again: ${r0.quarters} quarters stand, ${r0.things.toLocaleString('en')} things; the button says "${r0.build}"`, r0.quarters >= s0.quarters && r0.things >= s0.things && /rest/i.test(r0.build ?? ''));
  // ---- the rest
  await id('town-build').click(); await wait(page, 500); await done(2); await flush(); await wait(page, 300); const e0 = await now(), mine = await page.evaluate(() => { const s = window.__mapmaker.store; let n = 0; window.__mapmaker.bench.flat.eachThing(s.world, s.spaceId, (t) => { if (t.props.mine) n++; }); return n; });
  say(`the rest built: ${e0.quarters} quarters, ${e0.things.toLocaleString('en')} things; the button says "${e0.build}"; my own road and house: ${mine} of 2`, /All built/.test(e0.build ?? '') && mine === 2);
  // ---- taken back while it builds
  await page.keyboard.press('Control+z'); await flush(); await wait(page, 400); const u0 = await now(); say(`Undo takes back the last build alone: ${u0.quarters} quarters, ${u0.things.toLocaleString('en')} things`, u0.quarters === r0.quarters && u0.things === r0.things);
  await page.keyboard.press('Control+Shift+z'); await flush(); await wait(page, 600); const u1 = await now(); say(`Redo: ${u1.quarters} quarters, ${u1.things.toLocaleString('en')} things`, u1.things === e0.things);
  await page.keyboard.press('Control+z'); await flush(); await wait(page, 400);
  await ready(); await id('town-build').click(); await wait(page, 200); await done(0.3); await page.keyboard.press('Control+z'); await wait(page, 2500); await flush(); const u2 = await now();
  say(`Undo in the middle of a build: ${u2.quarters} quarters, ${u2.things.toLocaleString('en')} things; ${u2.progress ? 'still building' : 'the build has ended'}; said: ${u2.toast}`, u2.things === r0.things && !u2.progress);
  // ---- a part's way changed while its quarters wait
  await id('town-build').click(); await wait(page, 200); await done(0.2); await id('town-way').selectOption('rows'); await wait(page, 300); await done(2); await flush(); await wait(page, 300); const c0 = await now();
  say(`its way changed while it built: the button says "${c0.build}"; ${c0.quarters} quarters stand`, /Build/.test(c0.build ?? ''));
  await id('town-build').click(); await wait(page, 300); await done(2); await flush(); await wait(page, 300); const c1 = await now(); say(`built again: "${c1.build}", ${c1.things.toLocaleString('en')} things`, /All built/.test(c1.build ?? ''));
  await page.screenshot({ path: join(resolve(out), 'end.png') });
  void plan;
} catch (e) { console.log('FAILED', String(e.stack ?? e).slice(0, 1500)); await page.screenshot({ path: join(resolve(out), 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); server.kill(); }
