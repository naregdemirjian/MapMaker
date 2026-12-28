// Close-up terrain (Stage 8, D101): which Terrain Tiles a view needs, their heights, and the grid of
// the region laid from them (the bundled grid kept where sculpted, and where a tile could not be had;
// D2001: the tiles are composed ones, with the ice's surface; past their end the poles' own files).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tileXY, tileLonLat, terrariumHeights, detailNeed, coarserNeed, covers, buildDetail, detailBuilder, detailCells, underIce, detailHeightAt, TILE, SOFTEST, type DetailNeed } from '../src/terrain/detail.ts';
import { MISSING, type EdgeData } from '../src/terrain/edge-tiles.ts';
import type { ElevationGrid } from '../src/terrain/grid.ts';

test('tile coordinates of places and back; heights from a tile\'s colours', () => {
  assert.deepEqual(tileXY(0, 0, 1), [1, 1]);
  const [x, y] = tileXY(-180, 85.0511, 0);
  assert.ok(Math.abs(x) < 1e-9 && Math.abs(y) < 1e-4);
  for (const [lon, lat] of [[2.35, 48.85], [-70.5, -33.4], [179.9, 10], [-179.9, -60]]) {
    const [tx, ty] = tileXY(lon, lat, 9), back = tileLonLat(tx, ty, 9);
    assert.ok(Math.abs(back[0] - lon) < 1e-9 && Math.abs(back[1] - lat) < 1e-9, `${lon}, ${lat}`);
  }
  assert.deepEqual(Array.from(terrariumHeights(new Uint8Array([128, 0, 0, 255, 128, 10, 128, 255, 127, 255, 0, 255]))), [0, 10.5, -1]);
  assert.ok(underIce(-40, 72) && underIce(100, -75) && !underIce(10, 46) && !underIce(-80, 70), 'the ice sheets of Greenland and Antarctica');
});

test('the tiles a view needs: none while the bundled grid will do; about a screen pixel each at every size of view (D355); fewer when the region is too wide', () => {
  const alps = { west: 5, south: 44, east: 15, north: 49 };
  assert.equal(detailNeed(alps, 10000), null, 'zoomed out: the bundled grid');
  assert.equal(detailNeed(alps, 2900), null, 'and still where its relief reads as well as the coarsest tiles\'');
  // The zoom whose heights are no wider than a screen pixel and a quarter, whatever the size of the view.
  const texel = (z: number, lat: number) => (40075016.7 / 256 / 2 ** z) * Math.cos((lat * Math.PI) / 180);
  for (const mpp of [40, 90, 300, 568, 847, 1200, 2000, 2700]) {
    const need = detailNeed({ west: 44 - mpp / 50, south: 42 - mpp / 150, east: 44 + mpp / 50, north: 42 + mpp / 150 }, mpp)!;
    const px = texel(need.z, 42) / mpp;
    assert.ok(need.z === 12 ? px > 0 : px <= SOFTEST && px > SOFTEST / 2, `${mpp} m a pixel: zoom ${need.z}, heights ${px.toFixed(2)} pixels wide`);
  }
  const need = detailNeed(alps, 300)!;
  assert.equal(need.z, 9, 'the Alps at 300 m a pixel: zoom 9 (180 tiles)');
  const [w] = tileLonLat(need.x0, need.y0, need.z), [e] = tileLonLat(need.x1 + 1, need.y1 + 1, need.z);
  assert.ok(w <= 5 && e >= 15, 'the region is covered');
  // More tiles than allowed: the region with less around it, if it will do; else a coarser zoom.
  const tight = { west: 9, south: 46, east: 11, north: 47 };
  assert.equal(detailNeed(alps, 300, 48)!.z, 7, 'zooms 9 and 8 would take too many tiles: zoom 7');
  const inner = detailNeed(alps, 300, 48, tight)!;
  assert.equal(inner.z, 9, 'the smaller region at the zoom wanted');
  assert.ok((inner.x1 - inner.x0 + 1) * (inner.y1 - inner.y0 + 1) <= 48);
  assert.equal(detailNeed(tight, 300)!.key, inner.key);
  const close = detailNeed({ west: 7.1, south: 45.95, east: 7.5, north: 46.15 }, 40)!;
  assert.equal(close.z, 12, 'close in: the finest zoom fetched');
  // Across the 180th meridian: the columns run past the last and round again.
  const fiji = detailNeed({ west: 176, south: -19, east: 182, north: -15 }, 1000)!;
  assert.ok(fiji.x1 >= 2 ** fiji.z && fiji.x0 < 2 ** fiji.z, `columns ${fiji.x0}..${fiji.x1} at zoom ${fiji.z}`);
  assert.equal(detailNeed({ west: -100, south: -40, east: 100, north: 60 }, 3000), null, 'a whole continent: not worth fetching');
  const far = detailNeed(alps, 2700)!;
  assert.equal(far.z, 6, 'the coarsest zoom worth fetching');
  // The same region two zooms coarser (drawn while the tiles are fetched): a sixteenth of the tiles or so.
  const soon = coarserNeed(need)!;
  assert.equal(soon.z, 7);
  const [sw, sn] = tileLonLat(soon.x0, soon.y0, soon.z), [se, ss] = tileLonLat(soon.x1 + 1, soon.y1 + 1, soon.z);
  assert.ok(sw <= 5 && se >= 15 && sn >= 49 && ss <= 44, 'covers the region');
  assert.ok((soon.x1 - soon.x0 + 1) * (soon.y1 - soon.y0 + 1) <= 24);
  assert.equal(coarserNeed(far), null, 'none coarser than the coarsest');
});

const W = 720, H = 360;
/** A bundled grid of half-degree cells, all at one height. */
const flat = (m: number): ElevationGrid => ({ width: W, height: H, step: 1, data: new Int16Array(W * H).fill(m) });
/** Tiles whose heights follow f(lon, lat) at each pixel's centre. */
const tiles = (z: number, f: (lon: number, lat: number) => number, missing?: (x: number, y: number) => boolean) => (x: number, y: number) => {
  if (missing?.(x, y)) return null;
  const out = new Float32Array(TILE * TILE);
  for (let py = 0; py < TILE; py++) for (let px = 0; px < TILE; px++) {
    const [lon, lat] = tileLonLat(x + (px + 0.5) / TILE, y + (py + 0.5) / TILE, z);
    out[py * TILE + px] = f(lon, lat);
  }
  return out;
};
const at = (g: ReturnType<typeof buildDetail>, lon: number, lat: number) => g.data[Math.floor((g.north - lat) / g.dLat) * g.width + Math.floor((lon - g.west) / g.dLon)];

test('a region\'s grid is laid from its tiles: heights where they are, the bundled ones where sculpted and where a tile is missing', () => {
  const ridge = (lon: number, lat: number) => 200 + 1500 * Math.exp(-(((lon - 10) / 0.05) ** 2)) + 100 * lat;
  const need = detailNeed({ west: 9.5, south: 45.6, east: 10.5, north: 46.4 }, 200)!;
  const base = { grid: flat(50), key: 'flat' };
  const g = buildDetail(need, tiles(need.z, ridge), base);
  assert.ok(g.width > 100 && g.height > 100 && g.west <= 9.5 && g.north >= 46.4);
  assert.ok(Math.abs(g.dLat - g.dLon * Math.cos((46 * Math.PI) / 180)) < 0.1 * g.dLat, 'cells square on the ground');
  for (const [lon, lat] of [[9.7, 46.1], [10.0, 46.0], [10.3, 45.8]]) {
    const want = ridge(lon, lat), got = at(g, lon, lat);
    assert.ok(Math.abs(got - want) < 0.06 * want + 30, `${lon}, ${lat}: ${got} m (the tiles say ${Math.round(want)})`);
  }
  assert.ok(at(g, 10.0, 46.0) > 1400, 'the narrow ridge (5 km across) is there, which the bundled grid could not hold');
  assert.equal(g.key, `detail:${need.key}:2048:flat`);
  assert.equal(g.whole, true, 'every height from the tiles, to the region\'s edge (D176)');
  assert.equal(detailHeightAt(g, 10.0, 46.0), at(g, 10.0, 46.0));
  assert.equal(detailHeightAt(g, 12, 46), null, 'outside the region');
  // A missing tile: there, the bundled heights.
  const [mx, my] = tileXY(9.6, 46.3, need.z).map(Math.floor);
  const holed = buildDetail(need, tiles(need.z, ridge, (x, y) => x === mx && y === my), base);
  assert.equal(at(holed, 9.6, 46.3), 50);
  assert.equal(holed.whole, false, 'not fine enough everywhere to draw the coast close in');
  assert.ok(Math.abs(at(holed, 10.3, 45.8) - ridge(10.3, 45.8)) < 0.06 * ridge(10.3, 45.8) + 30, 'elsewhere the tiles');
  // Sculpted cells keep the sculpted heights.
  const touched = new Uint8Array(W * H);
  touched[Math.floor((90 - 46.05) * 2) * W + Math.floor((10.05 + 180) * 2)] = 1;
  const sculpted = buildDetail(need, tiles(need.z, ridge), { ...base, touched });
  assert.equal(at(sculpted, 10.05, 46.05), 50, 'sculpted: the sculpted heights');
  // With the heights from before sculpting (D225): the finer heights with what sculpting did laid over them, smooth
  // between the map's cells: a valley cut 300 m into one cell lowers the ridge there and keeps its shape, with no
  // step at the cell's edge.
  const cut = flat(50), k = Math.floor((90 - 46.05) * 2) * W + Math.floor((10.05 + 180) * 2);
  cut.data[k] = -250;
  const over = buildDetail(need, tiles(need.z, ridge), { grid: cut, key: 'cut', touched, under: base.grid });
  const plain = buildDetail(need, tiles(need.z, ridge), base);
  const mid: [number, number] = [10.25, 46.25];
  assert.ok(Math.abs(at(over, ...mid) - (at(plain, ...mid) - 300)) < 3, `the cell's middle 300 m lower (${at(over, ...mid)} against ${at(plain, ...mid)})`);
  assert.ok(Math.abs(at(over, 10.002, 46.25) - at(over, 9.998, 46.25) - (at(plain, 10.002, 46.25) - at(plain, 9.998, 46.25))) < 8, 'no step at the edge of the cell');
  assert.equal(at(over, 9.7, 45.8), at(plain, 9.7, 45.8), 'away from it, the tiles as they are');
  let shaped = 0;
  for (let x = 10.1; x < 10.45; x += 0.05) if (Math.abs((at(over, x, 46.25) - at(over, x - 0.05, 46.25)) - (at(plain, x, 46.25) - at(plain, x - 0.05, 46.25))) < 60) shaped++;
  assert.ok(shaped >= 6, 'the ground keeps its own shape under the cut');
  assert.equal(over.whole, false);
  // (D2001) Greenland's ice: the composed tiles have its surface; where they could not have it (Mapterhorn out of reach), the bundled grid's.
  const ice = detailNeed({ west: -41, south: 71.8, east: -39, north: 72.2 }, 300)!;
  const icy = buildDetail(ice, tiles(ice.z, () => 3100), { grid: flat(3000), key: 'ice' });
  assert.ok(at(icy, -40, 72) === 3100 && icy.whole === true);
  const hidden = buildDetail(ice, tiles(ice.z, (lon) => (lon < -40 ? 3100 : MISSING)), { grid: flat(3000), key: 'ice' });
  assert.deepEqual([at(hidden, -40.3, 72), at(hidden, -39.7, 72), hidden.whole], [3100, 3000, false]);
  // (D355) Made a part at a time: the same grid.
  const parts = detailBuilder(need, tiles(need.z, ridge), base);
  for (let j = 0; j < parts.grid.height; j += 37) parts.rows(j, j + 37);
  assert.deepEqual(parts.grid.data, g.data);
  assert.equal(parts.grid.whole, true);
});

test('(D2002) a grid is whole though its last row\'s or column\'s middle lies past the region: it takes the last pixels (else the whole view had the coarse coast)', () => {
  const base = { grid: { width: 8, height: 4, step: 1, data: new Int16Array(32).fill(-7) }, key: 'b' }, flat = new Int16Array(TILE * TILE).fill(9);
  let past = 0;
  for (let y0 = 380; y0 < 440; y0++) for (const w of [1, 4]) {
    const need: DetailNeed = { z: 10, x0: 500, x1: 500 + w, y0, y1: y0 + 3, key: 'k' }, inside = (x: number, y: number) => x >= need.x0 && x <= need.x1 && y >= need.y0 && y <= need.y1;
    const c = detailCells(need, 150), g = buildDetail(need, (x, y) => (inside(x, y) ? flat : null), base, 150);
    const [, foot] = tileXY(0, c.north - (c.height - 0.5) * c.dLat, 10), [right] = tileXY(c.west + (c.width - 0.5) * c.dLon, 0, 10);
    if (foot * TILE - 0.5 >= (need.y1 + 1) * TILE || right * TILE - 0.5 >= (need.x1 + 1) * TILE) past++;
    assert.ok(g.whole && g.data.every((h) => h === 9), `${y0}, ${w}`);
  }
  assert.ok(past > 10, `${past} of them reach past their region`);
});

test('the Caspian Sea (D355): where a tile has the water\'s surface and the bundled grid the floor well below, the floor is kept', () => {
  const need = detailNeed({ west: 50.2, south: 41.6, east: 50.8, north: 42.0 }, 300)!;
  // Tiles with the floor (−600 m) west of 50.5° E and the surface (−29 m) east of it; the bundled grid: the floor at −580 m.
  const patchy = tiles(need.z, (lon) => (lon < 50.5 ? -600 : -29));
  const g = buildDetail(need, patchy, { grid: flat(-580), key: 'caspian' });
  assert.equal(at(g, 50.3, 41.8), -600, 'the tiles\' floor where they have it');
  assert.equal(at(g, 50.7, 41.8), -580, 'the bundled floor where they have the surface');
  // The shallows (the bundled grid near the surface too) and every other sea stay as the tiles have them.
  assert.equal(at(buildDetail(need, patchy, { grid: flat(-35), key: 'shallow' }), 50.7, 41.8), -29);
  const aral = detailNeed({ west: 59.2, south: 44.6, east: 59.8, north: 45.0 }, 300)!;
  assert.equal(at(buildDetail(aral, tiles(aral.z, () => -29), { grid: flat(-580), key: 'elsewhere' }), 59.5, 44.8), -29);
});

test('a region across the 180th meridian runs on round the planet', () => {
  const need: DetailNeed = detailNeed({ west: 179, south: -17.5, east: 181, north: -16.5 }, 600)!;
  const g = buildDetail(need, tiles(need.z, (lon) => (Math.abs(lon) > 179.9 ? 900 : 100)), { grid: flat(0), key: 'fiji' });
  assert.ok(g.west < 180 && g.west + g.width * g.dLon > 180);
  assert.ok(at(g, 179.95, -17) === 900 || Math.abs(at(g, 179.95, -17) - 900) < 50, `the meridian's ridge (${at(g, 179.95, -17)})`);
  assert.ok(Math.abs(at(g, 180.5, -17) - 100) < 5, 'and beyond it');
});

test('close in on the Earth, the finer heights draw the coast (D176): when they are all from the tiles, fine enough, at today\'s sea level and unsculpted', async () => {
  const { closeCoastOf, CLOSE_COAST_ZOOM } = await import('../src/render-engine/map-renderer.ts');
  const need = detailNeed({ west: 28.9, south: 41.0, east: 29.0, north: 41.05 }, 10)!;
  assert.ok(need.z >= CLOSE_COAST_ZOOM, `a city's view takes tiles of zoom ${need.z}`);
  const whole = buildDetail(need, tiles(need.z, () => 40), { grid: flat(0), key: 'e' });
  const base = { grid: flat(0), key: 'e', look: null } as const;
  const basemap = {};
  assert.equal(closeCoastOf({ ...base, detail: whole }, basemap, 0), true);
  assert.equal(closeCoastOf({ ...base, detail: whole }, basemap, 12), false, 'another sea level: the terrain decides anyway');
  assert.equal(closeCoastOf({ ...base, detail: whole }, null, 0), false, 'no coastline (a planet): the terrain decides anyway');
  assert.equal(closeCoastOf({ ...base, detail: { ...whole, whole: false } }, basemap, 0), false, 'a tile missing: the coastline');
  assert.equal(closeCoastOf({ ...base, detail: { ...whole, z: CLOSE_COAST_ZOOM - 1, dLat: 0.0021 } }, basemap, 0), false, 'coarser heights: the coastline');
  assert.equal(closeCoastOf({ ...base, detail: { ...whole, z: 8, dLat: 0.00138 } }, basemap, 0), true, '(D2001) a coarser zoom far north or south, with cells as fine: the heights');
  assert.equal(closeCoastOf({ ...base, detail: whole, override: { data: new Uint8Array(1), key: 's' } }, basemap, 0), false, 'sculpted: as before');
  assert.equal(closeCoastOf({ ...base, detail: null }, basemap, 0), false);
});

test('(D2001) a region past the tiles\' end runs on toward the pole, its rows there from the poles\' own files; far north and south more tiles, and each way as fine as it can be', () => {
  const pole = (h: number): ElevationGrid => ({ width: 64, height: 64, step: 1, data: new Int16Array(4096).fill(h) });
  const edge: EdgeData = { mends: null, northSea: pole(-4000), southSea: null, southLand: null, southInner: pole(2800), coast: null };
  const north = detailNeed({ west: 0, south: 84, east: 40, north: 90 }, 600)!, south = detailNeed({ west: 100, south: -86, east: 104, north: -84.4 }, 100)!;
  assert.ok(north.north === 90 && !north.south && north.y0 === 0 && north.key.includes('n90'), JSON.stringify(north));
  assert.ok(south.south! <= -86 && south.south! > -86.1 && !south.north && south.y1 === 2 ** south.z - 1, 'close in no farther than is asked for');
  assert.equal(detailNeed({ west: 100, south: -86.0001, east: 104, north: -84.4 }, 100)!.key, south.key, 'a small move asks for the same');
  assert.deepEqual([coarserNeed(south)!.south, coarserNeed(north)?.north ?? 90], [south.south, 90]);
  const n = buildDetail(north, tiles(north.z, () => 40), { grid: flat(7), key: 'n' }, 512, edge), s = buildDetail(south, tiles(south.z, () => 1500), { grid: flat(7), key: 's' }, 512, edge);
  assert.ok(n.north === 90 && covers(n, { west: 0, south: 84, east: 40, north: 90 }) && n.whole === true);
  assert.ok(at(n, 20, 84.5) === 40 && at(n, 20, 89.9) === -3999 && at(n, 20, 86) === -3999, 'water known as such (an odd number)');
  assert.deepEqual([at(s, 102, -84.6), at(s, 102, -85.9)], [1500, 2800]);
  assert.equal(at(buildDetail(south, tiles(south.z, () => 1500), { grid: flat(7), key: 's' }, 512), 102, -85.9), 7, 'without the file: the bundled heights');
  // At 80° a region of the tiles' own cells has six times as many rows as it shows: more tiles are allowed, and its columns stay as fine as they come.
  const high = { west: 0, south: 76, east: 24, north: 84 };
  const wide = detailNeed(high, 175, 120)!, count = (wide.x1 - wide.x0 + 1) * (wide.y1 - wide.y0 + 1);
  assert.ok(count > 120 && count <= 192 && detailNeed(high, 175, 100)!.z < wide.z, `${count} tiles`);
  const c = detailCells(wide, 4096);
  assert.ok(Math.abs(c.dLon - 360 / (2 ** wide.z * TILE)) < 1e-12 && c.height <= 4096 && c.height > 4000, `${c.width} × ${c.height}`);
  const alps = detailCells(detailNeed({ west: 5, south: 44, east: 15, north: 49 }, 300)!, 2048);
  assert.ok(Math.abs(alps.dLat - alps.dLon * Math.cos(((alps.north - (alps.height * alps.dLat) / 2) * Math.PI) / 180)) < 1e-3 * alps.dLat, 'in the middle latitudes square on the ground, as ever');
});

test('(D2001) close in the shore lies at 0 m: of the sea beside land a tenth of its depth, then two thirds; farther out, and in coarser grids, as it is', () => {
  const deep = tiles(12, (lon) => (lon < 7.3 ? 300 : -901)), need = detailNeed({ west: 7.25, south: 45.98, east: 7.35, north: 46.02 }, 35)!;
  assert.equal(need.z, 12);
  const g = buildDetail(need, deep, { grid: flat(0), key: 'b' }, 4096), row = Math.floor(g.height / 2) * g.width, first = Array.from({ length: g.width }, (_, i) => g.data[row + i]).findIndex((h) => h < 0);
  assert.deepEqual(Array.from(g.data.subarray(row + first, row + first + 4)), [-93, -583, -901, -901]);
  const parts = detailBuilder(need, deep, { grid: flat(0), key: 'b' }, 4096);
  for (const go of [parts.rows, parts.shore]) for (let j = 0; j < parts.grid.height; j += 16) go(j, j + 16);
  assert.deepEqual(parts.grid.data, g.data, 'a part at a time: the same');
  const far = detailNeed({ west: 6.8, south: 45.8, east: 7.8, north: 46.2 }, 300)!, wide = buildDetail(far, tiles(far.z, (lon) => (lon < 7.3 ? 300 : -901)), { grid: flat(0), key: 'b' }, 4096);
  assert.ok(far.z <= 9 && !wide.data.includes(-93) && wide.data.includes(-901));
});
