// Step L1's panel in the app: the last stroke formed again (slider, Another one, a typed height), Undo, the brush from near, waters crossed, the project opened again.
// node kit/l1-panel.mjs F <out folder> after [port offset]
import { T, S, out, log, home, paint, panel, page, wait } from './l1.mjs';
const heights = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, h = m.bench.flat.heightsOf(s.world, s.spaceId).h; let a = 0, land = 0; for (let i = 0; i < h.length; i++) { a = (Math.imul(a, 31) + Math.round(h[i] * 100)) | 0; if (h[i] >= 0) land++; } return `${land}:${a}`; });
const say = (n, v) => { log[n] = v; console.log(n, JSON.stringify(v)); };
/** How long until the map shows it: from the event to the frame after. */
const timed = async (fn) => { await page.evaluate(() => { window.__f = []; const w = window; w.__on = () => { const t = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = () => w.__f.push(Math.round(performance.now() - t)); m.port2.postMessage(0); })); }; for (const e of ['input', 'click']) document.addEventListener(e, w.__on, true); }); await fn(); await wait(page, 900); return page.evaluate(() => { for (const e of ['input', 'click']) document.removeEventListener(e, window.__on, true); return window.__f; }); };
const undoLabel = () => page.evaluate(() => { const s = window.__mapmaker.store; return [s.canUndo ?? null, document.querySelector('.statusbar, [data-testid="status-bar"]')?.textContent?.match(/Last change: ([^U]*)/)?.[1] ?? null]; });
try {
  await page.evaluate(([rel, recipe]) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.applyRecipe(w, s.spaceId, recipe, 7, rel)); }, [S.relief, S.recipe]);
  await wait(page, 1000); await T.step('ground'); await page.getByTestId('ground-mode-brush').click(); await home();
  await page.getByTestId('ground-brush').selectOption('sea'); await wait(page, 200);
  say('before painting', { panel: await panel(), another: await page.getByTestId('ground-form-another').isDisabled() });
  const h0 = await heights(); await paint('bay', S.edits.bay.pts, 8); const h1 = await heights();
  say('painted', { changed: h0 !== h1, undo: await undoLabel() }); await T.off(); await T.map('F-1-painted');
  // The slider, moved with the mouse from the middle to the right end, and let go.
  const b = await page.getByTestId('ground-rough').boundingBox(), y = b.y + b.height / 2, x = (v) => b.x + 8 + (b.width - 16) * v;
  const frames = await timed(async () => { await page.mouse.move(x(0.5), y); await page.mouse.down(); for (let v = 0.55; v <= 1.001; v += 0.05) { await page.mouse.move(x(v), y); await wait(page, 60); } });
  const shown = await heights(), held = await panel(); const t = Date.now(); await page.mouse.up(); await page.waitForFunction(() => !window.__mapmaker.bench.flat.heightsOf(window.__mapmaker.store.world, window.__mapmaker.store.spaceId).live); const kept = Date.now() - t; await wait(page, 500); const h2 = await heights();
  say('roughness 1', { frames, held, letGoMs: kept, shownIsKept: shown === h2, differs: h2 !== h1, undo: await undoLabel() }); await T.off(); await T.map('F-2-rough');
  const another = await timed(async () => { await page.getByTestId('ground-form-another').click(); }); const h3 = await heights();
  say('another one', { ms: another, differs: h3 !== h2 }); await T.off(); await T.map('F-3-another');
  await page.getByTestId('ground-strength').fill('60'); await page.keyboard.press('Enter'); await wait(page, 700); const h4 = await heights(); say('depth 60', { differs: h4 !== h3, panel: await panel() });
  await T.off(); await page.locator('body').press('Escape').catch(() => {});
  const undo = async () => { await page.evaluate(() => window.__mapmaker.store.undo()); await wait(page, 700); };
  await undo(); const u1 = await heights(), p1 = await panel(); await undo(); const u2 = await heights(); await undo(); const u3 = await heights(), p3 = await panel(); await undo(); const u4 = await heights();
  say('undo', { depth: u1 === h3, another: u2 === h2, slider: u3 === h1, stroke: u4 === h0, panelAfter1: p1, panelAfter3: p3, nothingToForm: await page.getByTestId('ground-form-another').isDisabled() });
  for (let i = 0; i < 4; i++) { await page.evaluate(() => window.__mapmaker.store.redo()); await wait(page, 500); }
  say('redo', { all: (await heights()) === h4, forms: !(await page.getByTestId('ground-form-another').isDisabled()) });
  // Another tool settles it.
  await T.step('water'); await T.step('ground'); say('another tool, and back', { settled: await page.getByTestId('ground-form-another').isDisabled(), as: (await heights()) === h4 });
  // From near: the size follows, and a small island is made of finer cells.
  await page.getByTestId('ground-brush').selectOption('land'); const sizes = [(await panel())['ground-size']];
  for (let i = 0; i < 4; i++) { await T.zoom(-212, 40, 2); sizes.push((await panel())['ground-size']); } say('size as the map is zoomed', { sizes, panel: await panel() });
  await T.off(); await T.map('F-4-near-start'); await paint('near', [[-213, 40.6], [-212.2, 40], [-212, 39.2]], 12); await T.shot('F-5-near-screen'); await T.off(); await T.map('F-5-near');
  say('near', { times: log.times, rows: await page.evaluate(() => window.__mapmaker.store.world.rows('flat_tile').length) });
  console.log(JSON.stringify(log.times));
} finally { await T.close(); }
