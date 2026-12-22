// Sharp close-ups (step 9, D8015 on): the same places from afar and at 4 and 8 wheel notches in, in Terrain and Light
// terrain, on Landscape at 4 × 3, 40 × 30 and 500 × 350 km and on Island at 500 × 350 km; and the speeds: moving and
// zooming the map, a live stroke close in, letting it go, and how long the view takes to turn sharp after a zoom.
// node .../tour11.mjs <out> [maps, e.g. L4,L40,L500,I500] [nospeed]
import { open, wait } from './lib.mjs';
const MAPS = { L4: ['Landscape', 4, 3], L40: ['Landscape', 40, 30], L500: ['Landscape', 500, 350], I500: ['Island', 500, 350] };
const which = (process.argv[3] ?? 'L4,L40,L500,I500').split(',');
const speed = process.argv[4] !== 'nospeed';
let port = 4600;
for (const k of which) {
  const [start, w, h] = MAPS[k];
  const T = await open(port++, `lq11-${k}`, process.argv[2], start, null, [w, h]);
  const { page } = T;
  const view = async (id) => { await page.evaluate((v) => window.__mapmaker.store.chooseView(v), id); await wait(page, 400); };
  // The place looked at: a tenth of the map east of the middle, a little north.
  const P = [w * 0.1, h * 0.06];
  // Frame gaps (ms) while something is done: the middle one and the longest.
  const frames = async (fn) => {
    await page.evaluate(() => { const a = (window.__fr = []); let last = performance.now(); window.__frOn = true; const loop = () => { const t = performance.now(); a.push(t - last); last = t; if (window.__frOn) requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    await fn();
    return page.evaluate(() => { window.__frOn = false; const a = window.__fr.slice(1).sort((p, q) => p - q); return { frames: a.length, mid: Math.round(a[a.length >> 1]), p90: Math.round(a[Math.floor(a.length * 0.9)]), max: Math.round(a[a.length - 1]) }; });
  };
  // From now until the painter has nothing left to make sharp (0 where it makes nothing afterwards).
  const sharpIn = () => page.evaluate(() => new Promise((ok) => { const t = performance.now(), p = window.__mapmaker.bench.flat.painter(); let seen = false; const tick = () => { const n = p.lastFine?.pending ?? 0; if (n) seen = true; if (performance.now() - t > 3000 || (!n && (seen || performance.now() - t > 250))) ok(seen ? Math.round(performance.now() - t) : 0); else setTimeout(tick, 8); }; tick(); }));
  try {
    const info = await page.evaluate(() => { const m = window.__mapmaker, s = m.store, hs = m.bench.flat.heightsOf(s.world, s.spaceId); return { cell: hs.cell, cols: hs.cols, rows: hs.rows }; });
    console.log(k, JSON.stringify(info));
    // The same land every time: the start made anew with a fixed seed (a new map's seed is drawn by lot).
    await page.evaluate((recipe) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.applyRecipe(w, s.spaceId, recipe, 7, s.flatTool.ground.relief)); }, start === 'Island' ? 'island' : 'mountains');
    await wait(page, 1500);
    console.log(k, 'heights', JSON.stringify(await page.evaluate(() => { const m = window.__mapmaker, s = m.store, hs = m.bench.flat.heightsOf(s.world, s.spaceId); let sum = 0; for (const v of hs.h) sum += v; return { min: Math.round(hs.min), max: Math.round(hs.max), mean: Math.round(sum / hs.h.length) }; })));
    await T.off();
    for (const v of ['terrain', 'light']) { await view(v); await T.map(`${k}-n0-${v}`); }
    await T.zoom(P[0], P[1], 4); await T.off();
    for (const v of ['light', 'terrain']) { await view(v); await T.map(`${k}-n4-${v}`); }
    if (speed && k === 'I500') {
      // Moving the map (the right button), close in.
      const c = await T.at(P[0] * 1000, P[1] * 1000);
      await page.mouse.move(c[0], c[1]);
      console.log(k, 'moving at 4 notches', JSON.stringify(await frames(async () => { await page.mouse.down({ button: 'right' }); await page.mouse.move(c[0] - 400, c[1] - 200, { steps: 40 }); await page.mouse.move(c[0], c[1], { steps: 40 }); await page.mouse.up({ button: 'right' }); })));
      // A live stroke of a small brush, close in: each piece, and letting go.
      await T.step('ground');
      await page.getByTestId('ground-mode-brush').click();
      await T.tool({ ground: { brush: 'raise', radius: 4000, strength: 150, sizedFor: `${w * 1000}x${h * 1000}` } });
      const a = await T.at((P[0] - 30) * 1000, (P[1] - 10) * 1000), b = await T.at((P[0] + 30) * 1000, (P[1] + 15) * 1000);
      await page.mouse.move(a[0], a[1]); await page.mouse.down();
      console.log(k, 'a live stroke at 4 notches', JSON.stringify(await frames(async () => { await page.mouse.move(b[0], b[1], { steps: 40 }); })));
      const landed = page.evaluate(() => new Promise((ok) => addEventListener('pointerup', () => { const t = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => ok(Math.round(performance.now() - t)))); }, { once: true, capture: true })));
      await wait(page, 150); await page.mouse.up();
      console.log(k, 'let go to picture (ms)', await landed);
      await wait(page, 900);
      await page.keyboard.press('Control+z'); await wait(page, 900);
      await T.tool({ ground: { mode: 'make' } });
    }
    if (speed) {
      // Zooming: four notches in, one after another; then how long until the view is sharp.
      const c = await T.at(P[0] * 1000, P[1] * 1000);
      await page.mouse.move(c[0], c[1]);
      const z = await frames(async () => { for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -240); await wait(page, 120); } });
      console.log(k, 'zooming 4 to 8 notches', JSON.stringify(z), 'sharp after (ms)', await sharpIn());
      await wait(page, 800);
    } else await T.zoom(P[0], P[1], 4);
    if (speed && k === 'I500') {
      const c = await T.at(P[0] * 1000, P[1] * 1000);
      await page.mouse.move(c[0], c[1]);
      console.log(k, 'moving at 8 notches', JSON.stringify(await frames(async () => { await page.mouse.down({ button: 'right' }); await page.mouse.move(c[0] - 400, c[1] - 200, { steps: 40 }); await page.mouse.move(c[0], c[1], { steps: 40 }); await page.mouse.up({ button: 'right' }); })));
      await wait(page, 600);
    }
    await T.off();
    for (const v of ['terrain', 'light']) { await view(v); await T.map(`${k}-n8-${v}`); }
    await view('terrain');
  } finally { await T.close(); }
}
