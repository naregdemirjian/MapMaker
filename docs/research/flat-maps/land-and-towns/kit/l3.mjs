// Step L3's look in the app: rivers that find their way, and the fitted brushes, by the user's own hands (the mouse on
// the map). Any build of the app can be photographed, so that "before" and "after" are the same strokes.
//   node l3.mjs <app folder (holds dist/)> <projects folder> <port> <out folder> <map> <what> [name before each picture]
// Map: `region` (500 × 350 km), `coast` (the same size by the sea), `town` (6 × 4 km), `grown` (6 × 4 km grown to 60 × 40).
// What: `rivers`; `carry` ("Carry it on" on a map made wider); or strokes, one after another with commas, each with a picture: `range`, `hills`, `valley`, `plain`, `lake`; `land` (step L1's) to compare the times.
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out, kind, what, tag = 'after'] = process.argv.slice(2);
mkdirSync(projects, { recursive: true }); mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000), f = (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }; server.stdout.on('data', f); server.stderr.on('data', f); });
const browser = await launch(), page = await newPage(browser, VIEWPORT), log = { kind, what, tag, times: {}, faults: [] };
page.setDefaultTimeout(20000);
page.on('pageerror', (e) => { log.faults.push(e.message.slice(0, 300)); console.log('PAGE ERROR', e.message.slice(0, 300)); });
const id = (t) => page.getByTestId(t), saved = () => page.evaluate(() => window.__mapmaker.store.queue);
const see = (x, y, mpp) => page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]);
const pageAt = (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)))); }, [x, y]);
const away = async () => { for (let k = 0; k < 12; k++) { const x = id('toast-close').first(); if (!(await x.count())) break; await x.click().catch(() => {}); await wait(page, 120); } };
const off = async () => { const c = await id('map-canvas').boundingBox(); await page.mouse.move(c.x + 14, c.y + 14); };
/** A picture of the map alone, or of the whole screen. */
const shot = async (name, screen = false) => { await off(); if (name.startsWith('rivers')) { await page.keyboard.press('Escape'); await wait(page, 150); } await away(); await wait(page, 900); const p = join(out, `${kind}-${name}-${tag}.png`); if (screen) await page.screenshot({ path: p }); else await id('map-canvas').screenshot({ path: p }); };
const step = (st) => page.evaluate((st) => { const s = window.__mapmaker.store; s.set({ tool: 'build', flatTool: { ...s.flatTool, step: st } }); }, st);
const tool = (patch) => page.evaluate((p) => { const s = window.__mapmaker.store, ft = { ...s.flatTool }; for (const k of Object.keys(p)) ft[k] = { ...ft[k], ...p[k] }; s.set({ flatTool: ft }); }, patch);
/** A stroke with the mouse, a move a frame: how long each piece took with its drawing, and the letting go. */
const paint = async (name, pts, steps = 10) => {
  const ps = []; for (const p of pts) ps.push(await pageAt(...p));
  await page.evaluate(() => { const w = window; w.__t = []; w.__move = () => { const t = performance.now(); requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = () => w.__t.push(performance.now() - t); m.port2.postMessage(0); }); }; w.addEventListener('pointermove', w.__move, true); });
  await page.mouse.move(...ps[0]); await page.mouse.down();
  for (let i = 1; i < ps.length; i++) for (let q = 1; q <= steps; q++) { await page.mouse.move(ps[i - 1][0] + ((ps[i][0] - ps[i - 1][0]) * q) / steps, ps[i - 1][1] + ((ps[i][1] - ps[i - 1][1]) * q) / steps); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r()))); }
  await letGo(name, () => page.mouse.up());
  const t = await page.evaluate(() => { window.removeEventListener('pointermove', window.__move, true); return window.__t; }), s = t.slice(1).sort((a, b) => a - b);
  log.times[name] = { pieces: s.length, first: Math.round(t[0]), middle: Math.round(s[s.length >> 1] ?? 0), worst: Math.round(s[s.length - 1] ?? 0), letGo: log.times[name] };
};
/** How long the app stands still after the button is let go. */
const letGo = async (name, act) => {
  await page.evaluate(() => { window.__up = null; window.addEventListener('pointerup', () => { const t = performance.now(); requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = () => { window.__up = performance.now() - t; }; m.port2.postMessage(0); }); }, { capture: true, once: true }); });
  await act(); await page.waitForFunction(() => window.__up !== null, null, { timeout: 20000 }).catch(() => {});
  log.times[name] = Math.round(await page.evaluate(() => window.__up ?? -1)); await saved(); await wait(page, 500);
};
/** The longest the app shows no new picture in the second and a half after a click, milliseconds. */
const still = async (act) => {
  await page.evaluate(() => { const w = window; w.__gap = 0; w.__on = true; let last = performance.now(); const f = () => { const t = performance.now(); w.__gap = Math.max(w.__gap, t - last); last = t; if (w.__on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await act(); await wait(page, 1500);
  const t = Math.round(await page.evaluate(() => { window.__on = false; return window.__gap; })); await saved(); await wait(page, 300); return t;
};
async function newMap(size, name, w, h, ground) {
  await id(`new-map-${size}`).waitFor({ timeout: 60000 }); await id(`new-map-${size}`).check(); await wait(page, 150);
  await id('new-map-name').fill(name); await id('new-map-width').fill(String(w)); await id('new-map-height').fill(String(h)); await id('flat-start-landscape').click();
  await id('new-map-create').click(); await page.waitForFunction((n) => { const s = window.__mapmaker.store; return s.world?.get('map_space', s.spaceId)?.name === n; }, name); await wait(page, 1200);
  // The same land each time: made by the Ground tool's own rule.
  await page.evaluate((g) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.applyRecipe(w, s.spaceId, g.recipe, g.seed, g.relief)); }, ground); await saved(); await wait(page, 1500);
}
const type = async (t, v) => { await id(t).fill(String(v)); await page.keyboard.press('Enter'); await wait(page, 150); };

const M = { region: { size: ['region', 500, 350], ground: { recipe: 'mountains', seed: 11, relief: 900 } }, coast: { size: ['region', 500, 350], ground: { recipe: 'coast-west', seed: 11, relief: 900 } }, town: { size: ['town', 6, 4], ground: { recipe: 'mountains', seed: 7, relief: 160 } }, grown: { size: ['town', 6, 4], ground: { recipe: 'mountains', seed: 7, relief: 160 } } }[kind];
// Everything below in shares of the map's half width; `U` metres.
let [, w, h] = M.size;
try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await id('project-new').click(); await id('project-name').fill(`L3 ${kind}`); await id('project-create').click();
  await newMap(M.size[0], `A map ${kind}`, w, h, M.ground);
  if (kind === 'grown') { await id('flat-width').click(); await page.keyboard.press('Control+a'); await page.keyboard.type('60'); await page.keyboard.press('Enter'); await wait(page, 3000); await id('flat-height').click(); await page.keyboard.press('Control+a'); await page.keyboard.type('40'); await page.keyboard.press('Enter'); await wait(page, 3500); [w, h] = [60, 40]; }
  const U = w * 500, home = () => see(0, 0, (w * 1000) / 1130), near = (x, y, k = 3) => see(x * U, y * U, (w * 1000) / 1130 / k);
  await home(); await wait(page, 800);
  if (what === 'carry') {
    // A lake against the right edge and rivers that leave by it; the map made half as wide again; each carried on by its button.
    await step('ground'); await id('ground-mode-brush').click(); await id('ground-brush').selectOption('lake'); await wait(page, 200); await type('ground-size', Math.round(0.075 * U));
    await paint('lake at the edge', [[0.88, 0.2], [0.94, 0.22], [0.995, 0.2]].map(([x, y]) => [x * U, y * U]), 8);
    await step('water'); await tool({ water: { mode: 'river', follow: 'downhill', source: kind === 'town' ? 2 : 120, mouth: kind === 'town' ? 12 : 900 } }); await wait(page, 200);
    for (const [x, y] of [[0.86, -0.3], [0.9, -0.5], [0.9, 0.52], [0.8, -0.1]]) { const p = await pageAt(x * U, y * U); await page.mouse.click(...p); await wait(page, 900); }
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ selection: null }); }); await id('flat-width').click(); await page.keyboard.press('Control+a'); await page.keyboard.type(String(w * 1.5)); await page.keyboard.press('Enter'); await wait(page, 4000); await saved();
    const middle = 0; const look = async (n) => { await see(middle, 0, (w * 1500) / 1130); await shot(`carry-${n}-whole`); await see(U * 0.5, 0, (w * 1500) / 1130 / 2.4); await shot(`carry-${n}-close`); };
    await look('1-grown');
    log.open = [];
    const all = await page.evaluate(() => { const s = window.__mapmaker.store; return s.world.rows('flat_thing').filter((t) => t.kind === 'lake' || t.kind === 'river').map((t) => [t.id, t.kind]); });
    for (const [i, k] of all) { await page.evaluate((i) => { window.__mapmaker.store.set({ selection: { kind: 'flat', id: i } }); }, i); await wait(page, 400); const b = id('flat-carry-on'); if (!(await b.count())) { log.open.push(`${k}: no button`); continue; } if (k === 'lake') await page.screenshot({ path: join(out, `${kind}-carry-the-button-${tag}.png`) }); const ms = await still(() => b.click()); log.open.push(`${k}: carried on, ${ms} ms still, button after: ${await b.count()}`); }
    await page.evaluate(() => window.__mapmaker.store.set({ selection: null })); await wait(page, 300); await look('2-now');
  } else if (what === 'rivers') {
    await step('water'); await tool({ water: { mode: 'river', follow: 'downhill', source: kind === 'town' ? 2 : kind === 'grown' ? 8 : 120, mouth: kind === 'town' ? 12 : kind === 'grown' ? 60 : 900 } });
    // (Escape, pressed for the picture, puts the tool away.)
    await shot('rivers-0'); await step('water'); await wait(page, 200);
    for (const [k, [x, y]] of [[-0.55, 0.42], [0.35, 0.3], [0.62, -0.38], [-0.2, -0.28], [-0.72, -0.1], [0.1, 0.05], [0.78, 0.2], [-0.35, 0.12]].entries()) { const p = await pageAt(x * U, y * U); log.times[`river ${k + 1}`] = await still(() => page.mouse.click(...p)); }
    log.rivers = await page.evaluate(() => { const s = window.__mapmaker.store; return s.world.rows('flat_thing').filter((t) => t.kind === 'river').length; });
    await page.keyboard.press('v'); await shot('rivers-1-whole');
    for (const [k, [x, y]] of [[-0.45, 0.25], [0.45, 0.1]].entries()) { await near(x, y, 3.2); await shot(`rivers-${k + 2}-close`); }
  } else {
    await step('ground'); await id('ground-mode-brush').click(); await shot('0-before-painting');
    const S = { range: [[-0.62, 0.3], [-0.4, 0.38], [-0.18, 0.28], [0.05, 0.34]], hills: [[0.3, 0.36], [0.45, 0.22], [0.62, 0.3], [0.5, 0.42]], valley: [[-0.75, -0.02], [-0.45, -0.12], [-0.2, -0.05], [0.02, -0.16]], plain: [[0.25, -0.2], [0.45, -0.3], [0.62, -0.18], [0.4, -0.12]], lake: [[-0.55, -0.42], [-0.35, -0.48], [-0.25, -0.4]], land: [[0.1, 0.05], [0.3, 0.1], [0.5, 0], [0.75, 0.05]] };
    const R = { range: 0.085, hills: 0.085, valley: 0.055, plain: 0.11, lake: 0.06, land: 0.085 };
    const mid = (b) => S[b].reduce((a, p) => [a[0] + p[0] / S[b].length, a[1] + p[1] / S[b].length], [0, 0]);
    // (The same close views before any stroke.)
    for (const b of what.split(',')) { await near(...mid(b), 3); await shot(`${b}-0-close`); }
    for (const b of what.split(',')) {
      await home(); await id('ground-brush').selectOption(b === 'range' ? 'ridge' : b); await wait(page, 200); await type('ground-size', Math.round(R[b] * U));
      const pts = S[b].map(([x, y]) => [x * U, y * U]); await paint(b, pts, 12);
      await shot(`${b}-1-whole`, b === what.split(',')[0]);
      await near(...mid(b), 3); await shot(`${b}-2-close`);
    }
    await home(); await shot('9-all');
  }
} catch (e) { log.faults.push(String(e).slice(0, 400)); console.log(String(e).slice(0, 600)); await page.screenshot({ path: join(out, `${kind}-fault-${tag}.png`) }).catch(() => {}); } finally {
  writeFileSync(join(out, `${kind}-${what.replace(/,/g, '_')}-${tag}.json`), JSON.stringify(log, null, 1)); console.log(JSON.stringify(log));
  await browser.close(); server.kill();
}
