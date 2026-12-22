// The same start at three sizes (D8014): Landscape at 4 × 3, 40 × 30 and 500 × 350 km, the whole map in Terrain,
// Light terrain and Flat; and how long a stroke takes to land after the button is let go.
// node .../tour10.mjs <out> [sizes, e.g. 4,40,500]
import { open, wait } from './lib.mjs';
const SIZES = { 4: [4, 3], 40: [40, 30], 500: [500, 350] };
const which = (process.argv[3] ?? '4,40,500').split(',');
let port = 4590;
for (const k of which) {
  const [w, h] = SIZES[k];
  const T = await open(port++, `lq10-${k}`, process.argv[2], 'Landscape', null, [w, h]);
  const { page } = T;
  const view = async (id) => { await page.evaluate((v) => window.__mapmaker.store.chooseView(v), id); await wait(page, 500); };
  try {
    const info = await page.evaluate(() => { const m = window.__mapmaker, s = m.store, hs = m.bench.flat.heightsOf(s.world, s.spaceId); return { cell: hs.cell, cols: hs.cols, rows: hs.rows, min: Math.round(hs.min), max: Math.round(hs.max) }; });
    console.log(k, 'km', JSON.stringify(info));
    for (const v of ['terrain', 'light', 'flat']) { await view(v); await T.off(); await T.map(`z${k}-${v}`); }
    await view('terrain');
    // A stroke of the fitted Raise brush across the middle: from letting go to the picture.
    await T.step('ground');
    await page.getByTestId('ground-mode-brush').click();
    await T.tool({ ground: { brush: 'raise' } });
    const a = await T.at(-w * 200, 0), b = await T.at(w * 200, h * 100);
    await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 20 });
    const landed = page.evaluate(() => new Promise((ok) => addEventListener('pointerup', () => { const t = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => ok(Math.round(performance.now() - t)))); }, { once: true, capture: true })));
    await wait(page, 150); await page.mouse.up();
    const ms = await landed;
    console.log(k, 'km: let go to picture (ms)', ms);
  } finally { await T.close(); }
}
