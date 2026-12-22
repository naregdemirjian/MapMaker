// Satellite colours close in (Map Studio, D4004): a finer grid's colours from its heights and the rule's shipped parts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gridColourer, gridColours, finerPatch, finerFor, treeLine, type LandPatch } from '../src/terrain/mapcolour-close.ts';
import { tileParts } from '../src/terrain/mapcolour-tiles.ts';
import { MAP_COLOURS } from '../src/terrain/mapcolour.ts';
import type { DetailGrid } from '../src/terrain/detail.ts';

/** A patch of forest land at the Alps' latitude: green open land, dark woods everywhere, the snow line at 2,900 m. */
function patch(share = 230): LandPatch {
  const w = 8, h = 8, n = w * h, fill = (v: number[]) => { const o = new Uint8Array(v.length * n); for (let i = 0; i < n; i++) o.set(v, i * v.length); return o; };
  return { west: 7, north: 47, d: 0.25, width: w, height: h, open: fill([100, 125, 60]), woods: fill([40, 72, 58]), share: fill([share]), ice: fill([0]), plants: fill([200]), snowLine: fill([2900 / 25]) };
}
/** A mountain side: heights rising evenly from 300 m in the west to `top` in the east. */
function slope(top: number, width = 160, height = 40): DetailGrid {
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = 300 + ((top - 300) * x) / (width - 1);
  return { width, height, step: 0.005, data, west: 7.5, north: 46.5, dLon: 0.005, dLat: 0.005, z: 9, key: 'test' } as unknown as DetailGrid;
}
const at = (out: Uint8Array, g: DetailGrid, x: number): number[] => { const i = 4 * (Math.floor(g.height / 2) * g.width + x); return [out[i], out[i + 1], out[i + 2], out[i + 3]]; };
const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

test('satellite colours close in: woods below the tree line, then meadow and rock, snow above the snow line', () => {
  const g = slope(4000), col = gridColourer(g, patch());
  col.rows(0, g.height);
  const xAt = (m: number) => Math.round(((m - 300) / 3700) * (g.width - 1));
  const low = at(col.out, g, xAt(1000)), meadow = at(col.out, g, xAt(2500)), high = at(col.out, g, xAt(3700));
  assert.equal(low[3], 255);
  assert.ok(lum(low) < 90 && low[1] > low[0], 'forest: dark and green');
  assert.ok(lum(meadow) > lum(low) + 15, 'above the tree line the woods are gone');
  assert.ok(high.slice(0, 3).every((v, q) => Math.abs(v - MAP_COLOURS.snow[q] * 255) < 6), 'lasting snow at the top');
  assert.ok(treeLine(46) > 2000 && treeLine(46) < 2300);
});

test('satellite colours close in: no jump along a steady slope, and the same result in slices as at once', () => {
  const g = slope(4000), a = gridColourer(g, patch()), b = gridColourer(g, patch());
  a.rows(0, g.height);
  for (let y = 0; y < g.height; y += 7) b.rows(y, y + 7);
  assert.deepEqual(a.out, b.out);
  let worst = 0;
  for (let x = 1; x < g.width; x++) { const p = at(a.out, g, x - 1), q = at(a.out, g, x); worst = Math.max(worst, ...p.map((v, k) => Math.abs(v - q[k]))); }
  assert.ok(worst < 40, `the colour changes steadily (largest step ${worst})`);
});

test('satellite colours close in: flat low land is the open land and the woods by their share, nothing more', () => {
  const g = slope(300), col = gridColourer(g, patch(0));
  col.rows(0, g.height);
  assert.deepEqual(at(col.out, g, 50).slice(0, 3), [100, 125, 60]);
});

test('satellite colours close in: a patch made finer stays within its values, and a tile splits into its six parts', () => {
  const p = patch(), f = finerPatch(p, finerFor(p, { dLon: 0.005 }));
  assert.equal(f.width, p.width * 4);
  assert.ok(f.share.every((v) => v === 230) && f.open[1] === 125);
  const T = 1024, rgba = new Uint8Array(4 * T * 6 * T);
  for (let k = 0; k < 6; k++) rgba.fill(10 * (k + 1), 4 * k * T * T, 4 * (k + 1) * T * T);
  const t = tileParts(rgba);
  assert.deepEqual([t.open[0], t.woods[5], t.share[7], t.ice[0], t.plants[9], t.snowLine[T * T - 1]], [10, 20, 30, 40, 50, 60]);
});

test('satellite colours close in: a grid coloured in bands is the same as coloured whole, at full and at half the cells', () => {
  const width = 96, height = 420, data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = 1800 + 1500 * Math.sin(x * 0.11) * Math.cos(y * 0.05) + 200 * Math.sin(x * 0.25 + y * 0.3);
  const g = { width, height, step: 0.005, data, west: 7.5, north: 46.9, dLon: 0.004, dLat: 0.004, z: 9, key: 'bands' } as unknown as DetailGrid;
  for (const half of [false, true]) {
    const whole = gridColours(g, patch(), 1, half), banded = gridColours(g, patch(), 5, half);
    let worst = 0;
    for (let i = 0; i < whole.length; i++) worst = Math.max(worst, Math.abs(whole[i] - banded[i]));
    assert.equal(worst, 0, `half ${half}: no seam between bands`);
  }
  // Half the cells: close to the full work (the same picture, a little softer).
  const full = gridColours(g, patch(), 1, false), halfC = gridColours(g, patch(), 1, true);
  let sum = 0;
  for (let i = 0; i < full.length; i++) sum += Math.abs(full[i] - halfC[i]);
  assert.ok(sum / full.length < 6, `mean difference ${sum / full.length}`);
});
