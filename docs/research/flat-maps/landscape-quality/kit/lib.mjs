// Shared by the tours of D8000: a new project with a Region map, and the user's hands on it (mouse on the map).
import { startServer, launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
export { wait };
export async function open(port, name, out, start = 'Landscape', seed = null, size = null, kind = 'region') {
  mkdirSync(out, { recursive: true });
  const srv = await startServer(port, name), browser = await launch(), page = await newPage(browser, VIEWPORT);
  await page.goto(srv.base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill('Landscape test');
  await page.getByTestId('project-create').click();
  await page.getByTestId(`new-map-${kind}`).waitFor({ timeout: 60000 });
  await page.getByTestId(`new-map-${kind}`).check();
  await wait(page, 300);
  // (A size of its own, in the form's unit: kilometres for a region.)
  if (size) { await page.getByTestId('new-map-width').fill(String(size[0])); await page.getByTestId('new-map-height').fill(String(size[1])); await wait(page, 200); }
  if (start) await page.getByTestId('flat-starts').getByText(start, { exact: true }).click();
  await wait(page, 500);
  await page.getByTestId('new-map-create').click();
  await wait(page, 6000);
  const T = {
    page, out,
    shot: async (n) => { await wait(page, 900); await page.screenshot({ path: join(out, `${n}.png`) }); },
    /** The map alone (its canvas). */
    map: async (n) => { await wait(page, 900); await page.getByTestId('map-canvas').screenshot({ path: join(out, `${n}.png`) }); },
    at: (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; const [lon, lat] = F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId))); return m.lonLatToPage(lon, lat); }, [x, y]),
    /** Clicks at plan places (km east and north of the middle). */
    clicks: async (pts, finish = true) => { for (const [x, y] of pts) { const p = await T.at(x * 1000, y * 1000); await page.mouse.click(p[0], p[1]); await wait(page, 120); } if (finish) { await page.keyboard.press('Enter'); await wait(page, 500); } },
    /** A drag through plan places (km), as one stroke. */
    stroke: async (pts) => { const ps = []; for (const [x, y] of pts) ps.push(await T.at(x * 1000, y * 1000)); await page.mouse.move(ps[0][0], ps[0][1]); await page.mouse.down(); for (const p of ps.slice(1)) await page.mouse.move(p[0], p[1], { steps: 12 }); await page.mouse.up(); await wait(page, 700); },
    step: async (id) => { await page.getByTestId(`build-${id}`).click(); await wait(page, 400); },
    tool: (patch) => page.evaluate((p) => { const s = window.__mapmaker.store, ft = { ...s.flatTool }; for (const k of Object.keys(p)) ft[k] = { ...ft[k], ...p[k] }; s.set({ flatTool: ft }); }, patch),
    /** The wheel at a plan place: `n` notches in (positive) or out. */
    zoom: async (x, y, n) => { const p = await T.at(x * 1000, y * 1000); await page.mouse.move(p[0], p[1]); for (let i = 0; i < Math.abs(n); i++) { await page.mouse.wheel(0, n > 0 ? -240 : 240); await wait(page, 150); } await wait(page, 800); },
    off: async () => { const b = await page.getByTestId('map-canvas').boundingBox(); await page.mouse.move(b.x + 12, b.y + 12); },
    close: async () => { await browser.close(); try { srv.stop(); } catch { rmSync(join('.tmp', `uitour-${name}`), { recursive: true, force: true }); } },
  };
  return T;
}
