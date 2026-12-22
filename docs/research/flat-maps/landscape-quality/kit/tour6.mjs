// The new drawing (D8001 to D8003), looked at: the Island start in the three views; a far mountain raised (the
// quality drop of D8000) and the same views again; then the test land of land.py in the three views, whole and near.
// node .../tour6.mjs <out> <folder with heights-1000x700.f32>
import { open, wait } from './lib.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const T = await open(4576, 'lq6', process.argv[2], 'Island');
const { page } = T;
const view = async (id) => { await page.evaluate((v) => window.__mapmaker.store.chooseView(v), id); await wait(page, 500); };
const three = async (tag) => { for (const v of ['terrain', 'light', 'flat']) { await view(v); await T.off(); await T.map(`${tag}-${v}`); } await view('terrain'); };
try {
  await page.getByTestId('view-button').click(); await T.shot('n0-view-menu'); await page.keyboard.press('Escape');
  await three('n1-island');
  await T.step('ground');
  await page.getByTestId('ground-mode-brush').click();
  await T.tool({ ground: { brush: 'raise', radius: 25000, strength: 1500 } });
  const t0 = Date.now();
  await T.stroke([[120, -40], [150, 0], [140, 50]]);
  console.log('stroke ms', Date.now() - t0);
  await T.off(); await T.map('n2-island-far-mountain-terrain');
  const b64 = readFileSync(join(process.argv[3], 'heights-1000x700.f32')).toString('base64');
  await page.evaluate((b) => {
    const bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
    const h = new Float32Array(u.buffer); let lo = Infinity, hi = -Infinity; for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const g = new Float32Array(h.length); for (let i = 0; i < h.length; i++) g[i] = (h[i] - lo) / (hi - lo);
    const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.heightsFromPicture(w, s.spaceId, g, 1000, 700, lo, hi));
  }, b64);
  await wait(page, 2500);
  await three('n3-land');
  await T.zoom(25, 5, 5);
  await three('n4-land-near');
} finally { await T.close(); }
