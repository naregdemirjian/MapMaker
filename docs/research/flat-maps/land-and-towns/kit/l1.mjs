// Step L1's look in the app: Sea and Land painted with the mouse on a 500 km and a 6 km map, as the user does it.
// node kit/l1.mjs <A: 500 km | B: 6 km | C: a whole coast, 500 km | D: the same, 6 km | F: for the other two scripts> <out folder> [before: the plain cut] [port offset]
import { open, wait } from '../../landscape-quality/kit/lib.mjs';
import { writeFileSync } from 'node:fs';
import { scene } from '../trials/coast/scenes.mjs';
const [k, out, how = 'after', dp = '0'] = process.argv.slice(2), S = k === 'D' ? small(scene('C')) : scene(k === 'F' ? 'A' : k), W = S.size[0], log = { times: {} };
/** A scene of 500 km made one of 6 km. */
function small(s) { const f = 6 / 500, at = ([x, y]) => [x * f, y * f]; return { ...s, size: [6, 4], relief: 73, port: 4881, edits: Object.fromEntries(Object.entries(s.edits).map(([n, e]) => [n, { ...e, R: e.R * f, pts: e.pts.map(at) }])), looks: Object.fromEntries(Object.entries(s.looks).map(([n, p]) => [n, at(p)])) }; }
const T = await open(S.port + (k === 'F' ? 7 : 0) + Number(dp), `l1-${k}${how}${dp}`, out, 'Empty', 7, S.size), { page } = T;
const mid = (p) => { const x = p.map((q) => q[0]), y = p.map((q) => q[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; };
const home = async () => { await page.locator('button[title="Whole map"]').click(); await wait(page, 900); };
/** A number typed into a box of the panel. */
const type = async (id, v) => { await page.getByTestId(id).fill(String(v)); await page.keyboard.press('Enter'); await wait(page, 150); };
/** One stroke with the mouse, a move a frame; how long each piece took with its drawing, and the letting go. */
const paint = async (name, pts, steps = 10) => {
  const ps = []; for (const [x, y] of pts) ps.push(await T.at(x * 1000, y * 1000));
  await page.evaluate(() => { const w = window; w.__t = []; const c = document.querySelector('[data-testid="map-canvas"]'); w.__move = () => { const t = performance.now(); requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = () => w.__t.push(performance.now() - t); m.port2.postMessage(0); }); }; w.addEventListener('pointermove', w.__move, true); });
  await page.mouse.move(ps[0][0], ps[0][1]); await page.mouse.down();
  for (let i = 1; i < ps.length; i++) for (let q = 1; q <= steps; q++) { await page.mouse.move(ps[i - 1][0] + ((ps[i][0] - ps[i - 1][0]) * q) / steps, ps[i - 1][1] + ((ps[i][1] - ps[i - 1][1]) * q) / steps); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r()))); }
  const up = await page.evaluate(() => { const t = performance.now(); window.__up = null; window.addEventListener('pointerup', () => requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = () => { window.__up = performance.now() - window.__u0; }; m.port2.postMessage(0); }), { capture: true, once: true }); window.addEventListener('pointerup', () => { window.__u0 = performance.now(); }, { capture: true, once: true }); return t; });
  await page.mouse.up(); await page.waitForFunction(() => window.__up !== null, null, { timeout: 20000 }).catch(() => {});
  const t = await page.evaluate(() => { window.removeEventListener('pointermove', window.__move, true); return { t: window.__t, up: window.__up }; });
  const s = t.t.slice(1).sort((a, b) => a - b); log.times[name] = { pieces: s.length, first: Math.round(t.t[0]), middle: Math.round(s[s.length >> 1] ?? 0), worst: Math.round(s[s.length - 1] ?? 0), letGo: Math.round(t.up ?? 0) };
  await wait(page, 700); void up;
};
const land = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, h = m.bench.flat.heightsOf(s.world, s.spaceId).h; let n = 0; for (const v of h) if (v >= 0) n++; return n; });
const panel = () => page.evaluate(() => Object.fromEntries(['ground-size', 'ground-strength', 'ground-rough'].map((i) => [i, document.querySelector(`[data-testid="${i}"]`)?.value ?? null]).concat([['bend', document.querySelector('[data-testid="ground-rough-size"]')?.textContent ?? null]])));
export { T, S, W, k, out, how, log, mid, home, type, paint, land, panel, page, wait };
const run = async () => {
  await page.evaluate(([rel, recipe]) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.applyRecipe(w, s.spaceId, recipe, 7, rel)); }, [S.relief, S.recipe]);
  await wait(page, 1200); await T.step('ground'); await page.getByTestId('ground-mode-brush').click(); await home();
  log.opens = await panel(); await T.off(); await T.map(`${k}-start`);
  if (how === 'before') { await page.getByTestId('ground-brush').selectOption('land'); await page.getByTestId('ground-more').click(); await page.getByTestId('ground-fit').uncheck(); }
  for (const [n, e] of Object.entries(S.edits)) {
    await page.getByTestId('ground-brush').selectOption(e.mode); await wait(page, 200);
    await type('ground-size', Math.round(e.R)); log[n] = await panel();
    await paint(n, e.pts, k === 'C' || k === 'D' ? 16 : 10);
  }
  await T.shot(`${k}-${how}-screen`); await T.off(); await T.map(`${k}-${how}-whole`);
  for (const [n, c] of S.looks ? Object.entries(S.looks) : Object.entries(S.edits).map(([q, e]) => [q, mid(e.pts)])) { await T.zoom(c[0], c[1], 3); await T.off(); await T.map(`${k}-${how}-${n}`); if (n === 'bay') log.zoomed = await panel(); await home(); }
};
if (k !== 'F') try { await run(); writeFileSync(`${out}/${k}-${how}.json`, JSON.stringify(log, null, 1)); console.log(k, how, JSON.stringify(log)); } finally { await T.close(); }
