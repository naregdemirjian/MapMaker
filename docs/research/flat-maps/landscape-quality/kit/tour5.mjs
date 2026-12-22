// The test landscape of land.py in the app as it is today (D8000): its heights given to the map, then the lake, the
// river and the wood drawn with today's tools; whole and near, as made and with the ground's colours switched off.
// node .../tour5.mjs <out> <folder with heights-1000x700.f32>
import { open, wait } from './lib.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const T = await open(4575, 'lq5', process.argv[2], 'Empty');
const { page } = T;
try {
  const b64 = readFileSync(join(process.argv[3], 'heights-1000x700.f32')).toString('base64');
  await page.evaluate((b) => {
    const bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
    const h = new Float32Array(u.buffer); let lo = Infinity, hi = -Infinity; for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const g = new Float32Array(h.length); for (let i = 0; i < h.length; i++) g[i] = (h[i] - lo) / (hi - lo);
    const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.heightsFromPicture(w, s.spaceId, g, 1000, 700, lo, hi));
  }, b64);
  await wait(page, 2500);
  await T.step('water');
  await page.getByTestId('water-draw-lake').click();
  await T.clicks([[40, -60], [60, -50], [75, -62], [70, -80], [52, -88], [38, -76]]);
  await page.getByTestId('water-river').click();
  await T.tool({ water: { follow: 'line' } });
  await T.clicks([[24, 50], [40, 20], [30, -20], [52, -55]]);
  await T.clicks([[66, -84], [90, -110], [128, -118]]);
  await T.step('land');
  await T.clicks([[-180, 0], [-150, 20], [-110, 10], [-100, -15], [-140, -30], [-175, -20]]);
  await T.step('ground'); await page.keyboard.press('Escape'); await T.off();
  const box = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId)); const r = document.querySelector('[data-testid=map-canvas]').getBoundingClientRect(); const a = m.pageToLonLat(r.left, r.top), b = m.pageToLonLat(r.right, r.bottom), p = F.planOf(a[0], a[1], R), q = F.planOf(b[0], b[1], R); return [p[0] / 1000, p[1] / 1000, q[0] / 1000, q[1] / 1000, r.width, r.height]; });
  const views = {};
  const both = async (tag) => {
    await T.off(); await T.map(`${tag}-whole`); views.whole = await box();
    await T.zoom(32, 5, 4); await T.off(); await T.map(`${tag}-near`); views.near = await box();
    await T.zoom(32, 5, -4);
  };
  await T.shot('d0-screen');
  await both('d1-today');
  await page.evaluate(() => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.setFlat(w, s.spaceId, { ground: { colours: false, shading: false } }, 'Ground switches')); });
  await both('d2-today-plain');
  await page.evaluate(() => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.setFlat(w, s.spaceId, { ground: { colours: false, shading: false, contours: false, spots: false } }, 'Ground switches')); });
  await both('d3-today-bare');
  writeFileSync(join(process.argv[2], 'views.json'), JSON.stringify(views));
  console.log(JSON.stringify(views));
} finally { await T.close(); }
