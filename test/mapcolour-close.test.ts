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

/** (D2001) The same patch with mapped ice: its share by a place's column and row (0 to 1), and how bare it lies. */
function withIce(p: LandPatch, share: (u: number, v: number) => number, bare = 0): LandPatch {
  const w = 2 * p.width, h = 4 * p.height, s = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s[y * w + x] = Math.round(255 * share((x + 0.5) / w, (y + 0.5) / h));
  return { ...p, glaciers: { d: p.d, width: p.width, height: p.height, share: s, bare: new Uint8Array(2 * p.width * p.height).fill(Math.round(255 * bare)) } };
}
const level = (h: number, more: Partial<DetailGrid> = {}): DetailGrid => { const width = 160, height = 40; return { width, height, step: 0.005, data: new Float32Array(width * height).fill(h), west: 7.5, north: 46.5, dLon: 0.005, dLat: 0.005, z: 9, key: 'test', ...more } as unknown as DetailGrid; };
const near = (c: number[], hex: string, by = 2) => c.slice(0, 3).every((v, q) => Math.abs(v - parseInt(hex.slice(1 + 2 * q, 3 + 2 * q), 16)) <= by);

test('satellite colours close in: the ice lies where it is mapped (D2001), its edge firm, its tone by how bare it is; walls shed it', () => {
  // Low ground, far under every line: no ice in the west, all of it ice in the east (before, D4012: ice only up to 600 m under the snow line).
  const ground = at(gridColours(level(300), patch(0)), level(300), 80), all = (bare: number) => at(gridColours(level(300), withIce(patch(0), () => 1, bare)), level(300), 80);
  assert.ok(near(all(0), '#eceff3') && near(all(0.4), '#ccd7e1') && near(all(1), '#a2c8e6'), `${all(0)} | ${all(0.4)} | ${all(1)}`);
  const g = level(300, { west: 7, dLon: 0.0125 }), out = gridColours(g, withIce(patch(0), (u) => (u < 0.5 ? 0 : 1)));
  let from = 0, to = 0;
  for (let x = 0; x < g.width; x++) { const f = (at(out, g, x)[2] - ground[2]) / (0xf3 - ground[2]); if (f > 0.05 && !from) from = x; if (f > 0.95 && !to) to = x; }
  assert.ok(Math.abs((from + to) / 2 - 80) <= 1 && (to - from) * g.dLon < 0.6 * (patch().d / 2), `white from cell ${from} to ${to}: within ${((to - from) * g.dLon).toFixed(3)} degrees of the outline`);
  // A wall of 60 degrees keeps next to none of it; a slope of 35 all.
  const side = (deg: number) => { const s = level(0, { dLon: 0.0001, dLat: 0.0001 }), dx = 11.132 * Math.cos((46.498 * Math.PI) / 180); for (let k = 0; k < s.data.length; k++) (s.data as unknown as Float32Array)[k] = 100 + (k % s.width) * dx * Math.tan((deg * Math.PI) / 180); return s; };
  const white = (deg: number) => { const s = side(deg), bare = at(gridColours(s, patch(0)), s, 80), c = at(gridColours(s, withIce(patch(0), () => 1)), s, 80); return (c[2] - bare[2]) / (0xf3 - bare[2]); };
  assert.ok(white(35) > 0.98 && white(60) < 0.2, `${white(35)}, ${white(60)}`);
});

test('satellite colours close in: the far north and south have the mapped ice alone, no snow line; between, both (D2001)', () => {
  const high = (north: number, share: number) => { const g = level(3500, { north }), p = withIce({ ...patch(0), north: north + 0.5 }, () => share); return at(gridColours(g, p), g, 80); };
  assert.ok(near(high(46.5, 0), '#eceff3') && near(high(56, 0), '#eceff3'), 'snow above its line in the middle latitudes');
  assert.ok(!near(high(61, 0), '#eceff3', 40) && !near(high(-61, 0), '#eceff3', 40), 'none beyond 60 degrees where no ice is mapped');
  assert.ok(near(high(61, 1), '#eceff3') && near(high(-75, 1), '#eceff3'));
  const mid = high(58.7, 0); assert.ok(mid[2] > high(61, 0)[2] + 20 && mid[2] < 0xf3 - 20, 'going over between 57 and 60');
  // South of 60 degrees S the ground is the data's own open colour: no woods, no meadow, no rock of the mountains' grey.
  assert.deepEqual(high(-70, 0).slice(0, 3), [100, 125, 60]);
});

test('satellite colours close in: a shore keeps its colours whatever the depth of the water known as such (D2001); an ice cliff is white to its edge', () => {
  const shore = (sea: number) => { const g = level(0), d = g.data as unknown as Float32Array; for (let k = 0; k < d.length; k++) { const x = k % g.width; d[k] = x < 60 ? sea : 5 + (x - 60) * 12 + 40 * Math.sin(k * 0.7); } return g; };
  for (const half of [false, true]) {
    const flat = gridColours(shore(0), patch(), 1, half), deep = gridColours(shore(-901), patch(), 1, half);
    assert.deepEqual(deep, flat, `half ${half}`);
  }
  const cliff = level(0, { dLon: 0.0001, dLat: 0.0001 }), d = cliff.data as unknown as Float32Array;
  for (let k = 0; k < d.length; k++) d[k] = k % cliff.width < 60 ? -301 : 45;
  const out = gridColours(cliff, withIce(patch(0), () => 1), 1, false);
  assert.ok([57, 58, 59, 60, 61, 62].every((x) => near(at(out, cliff, x), '#eceff3')), 'no brown rim on either side of it');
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
  for (const p of [patch(), withIce(patch(), (u, v) => 0.5 + 0.5 * Math.sin(9 * u) * Math.cos(23 * v), 0.3)]) for (const half of [false, true]) {
    const whole = gridColours(g, p, 1, half), banded = gridColours(g, p, 5, half);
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
