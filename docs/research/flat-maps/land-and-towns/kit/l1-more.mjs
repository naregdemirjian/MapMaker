// Step L1, the rest looked at in the app: rivers and a lake that strokes cross, one click, a small island from near, and the project opened again.
// node kit/l1-more.mjs F <out folder> after [port offset]
import { T, S, out, log, home, paint, panel, page, wait } from './l1.mjs';
const sum = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, h = m.bench.flat.heightsOf(s.world, s.spaceId).h; let a = 0; for (let i = 0; i < h.length; i++) a = (Math.imul(a, 31) + Math.round(h[i] * 100)) | 0; return a; });
const misfits = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, w = F.thingsOf(s.world, s.spaceId).filter((t) => t.kind === 'river' || t.kind === 'lake'); return [w.length, F.waterMisfits(s.world, s.spaceId, w).length]; });
const brush = async (b, size) => { await page.getByTestId('ground-brush').selectOption(b); await wait(page, 150); if (size) { await page.getByTestId('ground-size').fill(String(size)); await page.keyboard.press('Enter'); await wait(page, 150); } };
try {
  await page.evaluate(([rel, recipe]) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.applyRecipe(w, s.spaceId, recipe, 7, rel)); }, [S.relief, S.recipe]);
  await wait(page, 1000);
  // Rivers that find their way down (the app's own tool), and a lake drawn.
  await T.step('water'); for (const [x, y] of [[40, 60], [-60, -60], [-90, 120]]) { const p = await T.at(x * 1000, y * 1000); await page.mouse.click(p[0], p[1]); await wait(page, 700); }
  await page.evaluate(() => { const m = window.__mapmaker, s = m.store, ring = []; for (let q = 0; q < 14; q++) { const a = (q / 14) * 2 * Math.PI; ring.push(-92000 + 9000 * Math.cos(a), -8000 + 6000 * Math.sin(a)); } s.execute((w) => m.bench.flat.addThings(w, s.spaceId, [{ kind: 'lake', geom: ring, props: {} }])); });
  await wait(page, 500); log.start = await misfits();
  await T.step('ground'); await page.getByTestId('ground-mode-brush').click(); await home(); await T.off(); await T.map('W-1-start');
  await brush('sea', 14000); await paint('bay', S.edits.bay.pts, 8); await brush('land', 9000); await paint('hills', [[-235, -60], [-212, -66], [-196, -58]], 10); log.after = await misfits();
  await T.off(); await T.map('W-2-painted');
  // One click makes an island; an own size of the user's stays with the map.
  const p = await T.at(-225000, 95000); await page.mouse.click(p[0], p[1]); await wait(page, 900); await T.off(); await T.map('W-3-click');
  // From near.
  await page.evaluate(() => { const s = window.__mapmaker.store, g = s.flatTool.ground; s.set({ flatTool: { ...s.flatTool, ground: { ...g, sizedFor: '', strengthFor: '' } } }); });
  for (let i = 0; i < 5; i++) await T.zoom(-222, -120, 2);
  const c = await page.getByTestId('map-canvas').boundingBox(), mid = [c.x + c.width / 2, c.y + c.height / 2], q = await T.at(-222000, -120000);
  await page.mouse.move(q[0], q[1]); await page.mouse.down({ button: 'middle' }); await page.mouse.move(mid[0], mid[1], { steps: 6 }); await page.mouse.up({ button: 'middle' }); await wait(page, 700);
  log.near = await panel(); log.outOfView = await page.getByTestId('ground-form-another').isDisabled(); await paint('near', [[-223, -119.2], [-222.1, -119.6], [-221.6, -120.6]], 14); await T.shot('W-4-near-screen');
  // Closed and opened again: the ground is as it was painted.
  const was = await sum(); await page.evaluate(() => window.__mapmaker.store.flush?.()); await wait(page, 1500); await page.reload(); await page.locator('.project-row').first().dblclick(); await page.waitForFunction(() => !!window.__mapmaker?.store?.world, null, { timeout: 60000 }).catch(() => {}); await wait(page, 4000);
  log.openedAgain = await page.evaluate(() => { const s = window.__mapmaker?.store; return { open: !!s?.world, page: s?.pageNow?.() }; });
  if (log.openedAgain.open) log.same = (await sum().catch((e) => String(e).slice(0, 80))) === was;
  console.log(JSON.stringify(log));
} finally { await T.close(); }
