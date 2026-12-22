// The looks a flat map has today (D8000): the Landscape start in each of the five themes, whole and near.
// node .../tour4.mjs <out>
import { open, wait } from './lib.mjs';
const T = await open(4574, 'lq4', process.argv[2], process.argv[3] ?? 'Landscape');
const { page } = T;
try {
  await page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; s.execute((w) => F.applyRecipe(w, s.spaceId, 'mountains', 7, 500)); });
  await T.step('water'); await page.getByTestId('water-river').click();
  await T.clicks([[-60, 60]], false); await T.clicks([[90, 40]], false);
  await T.step('ground'); await T.off();
  for (const look of ['topographic', 'old', 'blueprint', 'film', 'plain']) {
    await page.evaluate((l) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.setFlat(w, s.spaceId, { look: l, own: '' }, 'Change the look')); }, look);
    await T.off(); await T.map(`c-${look}-whole`);
    await T.zoom(-40, 30, 4); await T.off(); await T.map(`c-${look}-near`);
    await T.zoom(-40, 30, -4);
  }
  await page.evaluate(() => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.setFlat(w, s.spaceId, { look: 'topographic', own: '' }, 'Change the look')); });
  await T.zoom(-40, 30, 8); await T.off(); await T.map('c-topographic-nearest');
} finally { await T.close(); }
