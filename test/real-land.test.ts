// Land from the real Earth (Map Studio, D4040): a planet's land built from real pieces of the Earth. The way between the
// planet and the Earth, laying the same land at any fineness, choosing the pieces, the file they are kept in, close-ups
// laid from the Earth map's tiles, and the choice itself: off unless asked for, and everything as it was once taken back.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { decodeTerrain, type ElevationGrid } from '../src/terrain/grid.ts';
import { frameAt, fromPlane, kmBetween, laid, earthOf, toPlane, EARTH_KM, FACTOR_N, OWN_N, REACH_KM, type Piece } from '../src/planet/real-land/pieces.ts';
import { finder, gridRaster, layHeights, lonLatCells, type EarthRaster, type Recipe } from '../src/planet/real-land/lay.ts';
import { packRecipe, unpackRecipe } from '../src/planet/real-land/kept.ts';
import { choosePieces, libraryOf } from '../src/planet/real-land/choose.ts';
import { shapeOfGrid } from '../src/planet/real-land/describe.ts';
import { layClose } from '../src/planet/real-land/maker.ts';
import { tileRaster } from '../src/planet/real-land/tiles.ts';
import { cheapestCut } from '../src/planet/real-land/cut.ts';
import { easeJoins } from '../src/planet/real-land/ease.ts';
import { carryLakes, type EarthLakes } from '../src/planet/real-land/waters.ts';
import { LANDMARKS, LESSER, OUTLINES, OUTLINE_SHARE, UPRIGHT } from '../src/planet/real-land/famous.ts';
import { dirOf, lonLatOf, faceCells } from '../src/planet/detail/cube.ts';
import { RELIEF } from '../src/planet/detail/relief.ts';
import { closeLevelFor } from '../src/planet/detail/closeup-map.ts';
import { encodeRelief, decodeRelief, type ReliefMap } from '../src/planet/detail/relief-map.ts';
import { setTileDecoder } from '../src/terrain/detail-maker.ts';
import { tileLonLat, TILE } from '../src/terrain/detail.ts';
import { definitionOf, newDefinition } from '../src/planet/model/definition.ts';
import { foundationKey } from '../src/planet/foundation.ts';
import { World } from '../src/world-model/world.ts';
import { seedProject, createPlanet, createSimPlanet, setRealLand, setWorldTerrain, createWorld, addTerrainStamp } from '../src/domain/commands.ts';
import { terrainLook, simOf, sculptOf } from '../src/world-model/world-settings.ts';
import { handLandKept, handLandOf, heightsMadeFrom } from '../src/world-model/hand-land.ts';
import { generatePlanet, planetParamsOf } from '../src/terrain/planet.ts';
import { BUILT, sculpted } from '../src/terrain/sculpt-cache.ts';
import { reliefAt } from '../src/planet/detail/relief-map.ts';
import { ownFrom } from '../src/planet/real-land/maker.ts';

/** A piece all of whose disc is its own, with factors of 1. */
const pieceOf = (over: Partial<Piece>): Piece => {
  const own = new Uint8Array(OWN_N * OWN_N), h = (OWN_N - 1) / 2;
  for (let j = 0; j < OWN_N; j++) for (let i = 0; i < OWN_N; i++) if (Math.hypot(i - h, j - h) * 10 <= REACH_KM) own[j * OWN_N + i] = 255;
  return { at: [0, 0], from: [0, 0], turn: 0, mirror: false, own, land: new Float32Array(FACTOR_N * FACTOR_N).fill(1), sea: new Float32Array(FACTOR_N * FACTOR_N).fill(1), ...over };
};
/** Heights that are a smooth function of the place on the Earth, some 100 km from crest to crest. */
const heightAt = (p: ArrayLike<number>) => 900 + 700 * Math.sin(55 * p[0] + 21 * p[2]) + 150 * Math.cos(60 * p[1]);
const field = (W: number, H: number): ElevationGrid => {
  const data = new Int16Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) data[j * W + i] = Math.round(heightAt(dirOf(-180 + ((i + 0.5) * 360) / W, 90 - ((j + 0.5) * 180) / H)));
  return { width: W, height: H, step: 1, data };
};

test('the way from the planet to the Earth keeps distances, turns and mirrors about a piece\'s middle, over a pole and the date line too', () => {
  for (const at of [[20, 30], [179.5, -10], [0, 89], [-77, -88]] as Array<[number, number]>) {
    const f = frameAt(...at), out = new Float64Array(3), back = new Float64Array(2);
    for (const [x, y] of [[0, 0], [300, -450], [-640, 20]]) {
      fromPlane(f, 6371, x, y, out);
      toPlane(f, 6371, out[0], out[1], out[2], back);
      assert.ok(Math.hypot(back[0] - x, back[1] - y) < 1e-6);
      assert.ok(Math.abs(kmBetween(at, lonLatOf(out), 6371) - Math.hypot(x, y)) < 1e-3);
    }
    for (const mirror of [false, true]) {
      const l = laid(pieceOf({ at, from: [100, 47], turn: 1.1, mirror }), 6371), e = new Float64Array(3);
      earthOf(l, 0, 0, e);
      const [lon, lat] = lonLatOf(e);
      assert.ok(kmBetween([lon, lat], [100, 47], EARTH_KM) < 1e-3, 'its middle is the real place\'s');
      earthOf(l, 500, 0, e);
      assert.ok(Math.abs(kmBetween(lonLatOf(e), [100, 47], EARTH_KM) - 500) < 1e-3);
    }
  }
});

test('laid at any fineness it is the same land: a real place\'s heights, turned and mirrored, at the planet\'s place', () => {
  const raster = gridRaster(field(2880, 1440)), recipe: Recipe = { radiusKm: 6371, pieces: [pieceOf({ at: [30, 40], from: [-100, 35], turn: 0.7, mirror: true })] }, find = finder(recipe), l = find.laid[0];
  const p = new Float64Array(2), e = new Float64Array(3);
  for (const [w, d] of [[40, 0.1], [40, 0.01], [40, 0.0005]] as const) {
    const cells = lonLatCells(31, 41, d, d, w, w, 6371), out = new Float32Array(w * w), dir = [0, 0, 0] as [number, number, number];
    layHeights(find, cells, raster, out);
    let worst = 0;
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      cells.dir(i, j, dir); toPlane(l.at, 6371, dir[0], dir[1], dir[2], p); earthOf(l, p[0], p[1], e);
      worst = Math.max(worst, Math.abs(out[j * w + i] - heightAt(e)));
    }
    assert.ok(worst < 25, `cells of ${d}°: within ${worst.toFixed(1)} m of 1,700 m from trough to crest`);
  }
  // Where no piece lies the planet's own ground stays; without one it is told as empty.
  const far = lonLatCells(-90, 0, 0.1, 0.1, 4, 4, 6371), out = new Float32Array(16);
  layHeights(find, far, raster, out, { own: () => -3210 });
  assert.ok(out.every((v) => v === -3210));
  layHeights(find, far, raster, out);
  assert.ok(out.every((v) => Number.isNaN(v)));
});

test('a real lake comes with its piece, turned and mirrored as its land is; one that a join cuts through is left out whole', () => {
  const round = (lon: number, lat: number, km: number) => {
    const f = frameAt(lon, lat), at = [0, 0, 0], ring = Array.from({ length: 48 }, (_, k) => { const a = (k / 48) * 2 * Math.PI; fromPlane(f, EARTH_KM, km * Math.cos(a), 0.5 * km * Math.sin(a), at); return lonLatOf(at); });
    return { lon: Float64Array.from(ring, (p) => p[0]), lat: Float64Array.from(ring, (p) => p[1]) };
  };
  // Two lakes 200 km east and 540 km west of the real place's middle, the first with an island; one far away.
  const earth: EarthLakes = { rings: [round(12.67, 10, 40), round(12.67, 10, 8), round(5.89, 10, 40), round(60, 10, 40)], lake: Int32Array.from([0, 0, 2, 3]), areaKm2: Float64Array.from([2500, 0, 2513, 2513]) };
  const p = pieceOf({ at: [179.9, 40], from: [10.84, 10], turn: Math.PI / 2, mirror: true });
  const got = carryLakes({ radiusKm: 6371, pieces: [p] }, earth);
  assert.equal(got.areaKm2.length, 2);
  assert.deepEqual([...got.lake], [0, 0, 1]);
  assert.deepEqual([...got.areaKm2], [2500, 2513]);
  // (Mirrored, its east is west; turned a quarter, its west is south.)
  const mid = (k: number) => { let lon = 0, lat = 0; for (let i = got.start[k]; i < got.start[k + 1]; i++) { lon += got.lon[i]; lat += got.lat[i]; } const n = got.start[k + 1] - got.start[k]; return [lon / n, lat / n]; };
  const near = (km: number) => { const out = [0, 0, 0]; fromPlane(frameAt(179.9, 40), 6371, 0, km, out); return lonLatOf(out); };
  assert.ok(kmBetween(mid(0) as [number, number], near(-200), 6371) < 3, 'the lake to the east lies to the south');
  assert.ok(kmBetween(mid(2) as [number, number], near(542), 6371) < 12, 'the lake to the west lies to the north');
  for (let k = 0; k + 1 < got.start.length; k++) for (let i = got.start[k] + 1; i < got.start[k + 1]; i++) assert.ok(Math.abs(got.lon[i] - got.lon[i - 1]) < 5, 'no shore jumps across the date line');
  // Another piece laid over the south: the first lake is cut, the second whole.
  const over = pieceOf({ at: [179.9, 32.6], from: [60, -30] });
  const cut = carryLakes({ radiusKm: 6371, pieces: [p, over] }, earth);
  assert.deepEqual([...cut.areaKm2], [2513]);
});

test('the cheapest cut goes round what is dear, and keeps to what must be each side\'s', () => {
  // 20 × 20: the left column must be old, the right one new; dear everywhere but along two columns that step aside half way.
  const n = 20, must = new Uint8Array(n * n), cost = new Float32Array(n * n).fill(10), gap = (j: number) => (j < 10 ? 8 : 9);
  for (let j = 0; j < n; j++) { must[j * n] = 2; must[j * n + n - 1] = 1; cost[j * n + gap(j)] = cost[j * n + gap(j) + 1] = 0.01; }
  const { mine } = cheapestCut(n, must, cost);
  for (let j = 0; j < n; j++) { assert.equal(mine[j * n], 0); assert.equal(mine[j * n + n - 1], 1); const at = Array.from({ length: n }, (_, i) => mine[j * n + i]).indexOf(1); assert.equal(at, gap(j) + 1, `row ${j}`); }
});

test('two places of very different height meet on a slope, not at a wall; away from the join, and at every shore, nothing changes', () => {
  // An Earth with a plateau of 3,000 m in the west and a plain of 200 m in the east, in it a narrow sea with an island.
  const W = 1440, H = 720, data = new Int16Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const lon = -180 + ((i + 0.5) * 360) / W; data[j * W + i] = lon < 0 ? 3000 : lon > 95.25 && lon < 96.75 && (lon < 95.75 || lon > 96.25) ? -100 : 200; }
  const earth: ElevationGrid = { width: W, height: H, step: 1, data }, raster = gridRaster(earth), es = shapeOfGrid(earth, EARTH_KM);
  // The plain's piece laid first; the plateau's over its western half, cut straight.
  const half = pieceOf({ at: [-3, 0], from: [-90, 0] }), h = (OWN_N - 1) / 2;
  half.own = half.own.map((v, k) => ((k % OWN_N) - h > 0 ? 0 : v)) as Uint8Array;
  const make = (): Recipe => ({ radiusKm: 6371, pieces: [pieceOf({ at: [2, 0], from: [100, 0] }), { ...half, land: half.land.slice() }] });
  const line = (r: Recipe) => { const out = new Float32Array(1400); layHeights(finder(r), lonLatCells(-10, 0.05, 0.01, 0.1, 1400, 1, 6371), raster, out, { own: () => -4000 }); return out; };
  const cut = make(), eased = make();
  easeJoins(eased, es);
  const a = line(cut), b = line(eased), steepest = (v: Float32Array) => { let s = 0; for (let i = 100; i < 1360; i++) s = Math.max(s, Math.abs(v[i] - v[i - 9]) / 10); return s; };
  assert.ok(steepest(a) > 80 && steepest(b) < 30, `${steepest(a).toFixed(0)} m/km as cut, ${steepest(b).toFixed(0)} eased`);
  // (Some 400 km into the plateau, 300 km into the plain: as they were.)
  assert.ok(Math.abs(b[340] - a[340]) < 90 && Math.abs(b[960] - a[960]) < 20, `${a[340]} ${b[340]} ${a[960]} ${b[960]}`);
  a.forEach((v, i) => assert.equal(v > 0, b[i] > 0, 'no shore moves'));
  // Nothing to ease: nothing changed.
  const alone: Recipe = { radiusKm: 6371, pieces: [pieceOf({ at: [2, 0], from: [100, 0] })] };
  easeJoins(alone, es);
  assert.ok(alone.pieces[0].land.every((v) => Math.abs(v - 1) < 1e-3));
});

const kept: Recipe = { radiusKm: 6000, pieces: [pieceOf({ at: [1.5, -2.25], from: [100.125, 47], turn: 2.5, mirror: true }), pieceOf({ at: [170, 80], land: Float32Array.from({ length: FACTOR_N * FACTOR_N }, (_, k) => 0.6 + (0.9 * k) / (FACTOR_N * FACTOR_N)), sea: Float32Array.from({ length: FACTOR_N * FACTOR_N }, (_, k) => 2 - (1.5 * (k % 41)) / 41) })] };
const same = (a: Recipe, b: Recipe) => {
  assert.equal(a.radiusKm, b.radiusKm); assert.equal(a.pieces.length, b.pieces.length);
  a.pieces.forEach((p, i) => { const q = b.pieces[i]; assert.deepEqual([p.at, p.from, p.turn, p.mirror], [q.at, q.from, q.turn, q.mirror]); assert.deepEqual(p.own, q.own); for (const k of ['land', 'sea'] as const) p[k].forEach((v, j) => assert.ok(Math.abs(v - q[k][j]) < 1e-4)); });
};
test('the pieces are kept with the planet\'s relief, and read back the same; a relief without them is written as ever', async () => {
  same(unpackRecipe(packRecipe(kept)), kept);
  const N = 32, m: ReliefMap = { radiusKm: 6000, N, data: Int16Array.from({ length: 6 * N * N }, (_, k) => (k % 700) - 300), base: { width: 16, height: 8, step: 1, data: new Int16Array(128).fill(5) } };
  const zip = (b: Uint8Array) => new Uint8Array(deflateSync(b)), un = (b: Uint8Array) => new Uint8Array(inflateSync(b));
  const back = (await decodeRelief(await encodeRelief({ ...m, land: kept }, zip), un))!;
  same(back.land!, kept);
  assert.deepEqual(back.data, m.data); assert.deepEqual(back.base!.data, m.base!.data);
  const plain = await encodeRelief(m, zip), head = JSON.parse(new TextDecoder().decode(plain.subarray(8, 8 + new DataView(plain.buffer).getUint32(4, true))));
  assert.deepEqual(Object.keys(head), ['radiusKm', 'N', 'noSea', 'version', 'base', 'faces']);
  assert.equal((await decodeRelief(plain, un))!.land, undefined);
  // With the heights its water is worked out from as well (High's).
  const both = (await decodeRelief(await encodeRelief({ ...m, waterBase: m.data.map((v) => v + 1), land: kept }, zip), un))!;
  assert.deepEqual(both.waterBase, m.data.map((v) => v + 1)); same(both.land!, kept);
});

test('real pieces chosen for a small planet of its own: each fits, none twice near itself, none known at a glance, none left out', async () => {
  const whole = await decodeTerrain(new Uint8Array(readFileSync(new URL('../data/terrain/earth-4096.bin', import.meta.url))), (z) => new Uint8Array(inflateSync(z)));
  // (The shipped Earth at a quarter of its fineness: enough to try the choosing, in a tenth of the time.)
  const earth: ElevationGrid = { width: 1024, height: 512, step: whole.step, data: new Int16Array(1024 * 512) };
  for (let j = 0; j < 512; j++) for (let i = 0; i < 1024; i++) { let s = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += whole.data[(4 * j + b) * 4096 + 4 * i + a]; earth.data[j * 1024 + i] = Math.round(s / 16); }
  // One round land of some 1,200 km with a range in its middle, in a deep sea.
  const km = (lon: number, lat: number) => kmBetween([lon, lat], [40, 10], 6371), H = (d: number) => (d < 1200 ? 200 + 2200 * Math.exp(-((d / 300) ** 2)) : d < 1500 ? -((d - 1200) / 300) * 4000 : -4000);
  const planet: ElevationGrid = { width: 1024, height: 512, step: 1, data: new Int16Array(1024 * 512) };
  for (let j = 0; j < 512; j++) for (let i = 0; i < 1024; i++) planet.data[j * 1024 + i] = Math.round(H(km(-180 + ((i + 0.5) * 360) / 1024, 90 - ((j + 0.5) * 180) / 512)));
  const raster = gridRaster(earth), es = shapeOfGrid(earth, EARTH_KM), lib = libraryOf(es, raster, 400), ps = shapeOfGrid(planet, 6371), own = (p: ArrayLike<number>) => H(km(...lonLatOf(p))), out = (lon: number, lat: number) => lat > 45;
  const make = (seed: number, only?: (lon: number, lat: number) => boolean) => choosePieces(ps, own, es, raster, lib, { seed, without: out, only, noSea: true });
  const a = await make(3);
  // (D4060: the pieces of places as before; beside them small ones along the shore, where the outline was not the planet's.)
  const kindOf = (i: number) => a.chosen[i].kind, broad = a.chosen.filter((c) => !c.kind).length;
  assert.ok(broad >= 6 && broad <= 24 && a.recipe.pieces.length <= 80, `${broad} pieces of places, ${a.recipe.pieces.length} in all`);
  assert.ok(a.chosen.every((c) => c.kind !== 'island'), 'no island where the planet has none');
  assert.equal(a.bare, 0, 'no place left without a piece');
  a.recipe.pieces.forEach((p, i) => {
    assert.ok(p.from[1] <= 45, 'none from what was left out');
    a.recipe.pieces.slice(0, i).forEach((q, j) => assert.ok(kmBetween(p.from, q.from, EARTH_KM) >= (kindOf(i) || kindOf(j) ? 249 : 849) || kmBetween(p.at, q.at, 6371) >= 5199, 'no real place twice near itself'));
    for (const f of [...p.land]) assert.ok(f >= 0.6 * 0.12 - 1e-6 && f <= 1.9 + 1e-6);
  });
  // Nor any ground of it: what one piece shows, no other shows again (all of this planet's lie near each other).
  const l2 = finder(a.recipe).laid, q3 = new Float64Array(3), q2 = new Float64Array(2), at = (l: (typeof l2)[number], x: number, y: number) => { const i = Math.round(x / 10 + (OWN_N - 1) / 2), j = Math.round((OWN_N - 1) / 2 - y / 10); return i >= 0 && j >= 0 && i < OWN_N && j < OWN_N ? l.piece.own[j * OWN_N + i] : 0; };
  l2.forEach((l, i) => l2.slice(0, i).forEach((b, j) => {
    let all = 0, twice = 0;
    for (let y = -700; y <= 700; y += 40) for (let x = -700; x <= 700; x += 40) if (at(l, x, y) > 127) {
      all++; earthOf(l, x, y, q3);
      if (q3[0] * b.from.c[0] + q3[1] * b.from.c[1] + q3[2] * b.from.c[2] < 0.99) continue;
      toPlane(b.from, EARTH_KM, q3[0], q3[1], q3[2], q2);
      if (at(b, b.a * q2[0] + b.c * q2[1], b.b * q2[0] + b.d * q2[1]) > 127) twice++;
    }
    assert.ok(twice <= 0.03 * all + 2, `pieces ${i} and ${j} show ${twice} of ${all} places both`);
  }));
  // The land stands where the planet's stood, and the open sea far from it is the planet's own.
  const cells = lonLatCells(-180, 90, 1, 1, 360, 180, 6371), h = new Float32Array(360 * 180), which = new Int32Array(360 * 180);
  layHeights(finder(a.recipe), cells, raster, h, { own, which });
  let land = 0, all = 0, far = 0;
  for (let j = 0; j < 180; j++) for (let i = 0; i < 360; i++) { const d = km(-179.5 + i, 89.5 - j), c = Math.cos(((89.5 - j) * Math.PI) / 180), k = j * 360 + i; if (d < 900) { all += c; if (h[k] > 0) land += c; } if (d > 2900) { far++; assert.equal(which[k], -1); assert.ok(Math.abs(h[k] + 4000) < 1); } }
  assert.ok(land / all > 0.75 && far > 1000, `${((100 * land) / all).toFixed(0)} % of its middle is land`);
  // Nothing known at a glance: of no famous outline or landmark does a piece show the greater part.
  const back = new Float64Array(2), spot = new Float64Array(3);
  for (const l of finder(a.recipe).laid) for (const [name, lon, lat, wide] of [...OUTLINES, ...LANDMARKS, ...(!l.piece.mirror && Math.cos(l.piece.turn) > Math.cos(UPRIGHT) ? LESSER : [])]) {
    let on = 0, all = 0;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y <= 17) {
      fromPlane(frameAt(lon, lat), EARTH_KM, (x * wide) / 4, (y * wide) / 4, spot);
      if (spot[0] * l.from.c[0] + spot[1] * l.from.c[1] + spot[2] * l.from.c[2] < 0.9) { all++; continue; }
      toPlane(l.from, EARTH_KM, spot[0], spot[1], spot[2], back);
      const i = Math.round((l.a * back[0] + l.c * back[1]) / 10 + (OWN_N - 1) / 2), j = Math.round((OWN_N - 1) / 2 - (l.b * back[0] + l.d * back[1]) / 10);
      all++;
      if (i >= 0 && j >= 0 && i < OWN_N && j < OWN_N && l.piece.own[j * OWN_N + i] > 127) on++;
    }
    assert.ok(on / all < OUTLINE_SHARE + 0.06, `${name}: ${Math.round((100 * on) / all)} % of it shown`);
  }
  // The same planet and seed give the same land; another seed another.
  const near = (lon: number, lat: number) => km(lon, lat) < 700, b = await make(3, near), again = await make(3, near), c = await make(4, near), told = (r: typeof b) => r.recipe.pieces.map((p) => [p.at, p.from, p.turn, p.mirror]);
  assert.ok(b.recipe.pieces.length >= 1 && b.recipe.pieces.length < a.recipe.pieces.length, 'only where asked');
  assert.deepEqual(told(again), told(b));
  assert.notDeepEqual(told(c), told(b));
});

test('a middling island of a planet is laid as one whole real island of about its size, its own sea round it (D4060)', async () => {
  const whole = await decodeTerrain(new Uint8Array(readFileSync(new URL('../data/terrain/earth-4096.bin', import.meta.url))), (z) => new Uint8Array(inflateSync(z)));
  const earth: ElevationGrid = { width: 2048, height: 1024, step: whole.step, data: new Int16Array(2048 * 1024) };
  for (let j = 0; j < 1024; j++) for (let i = 0; i < 2048; i++) { let s = 0; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) s += whole.data[(2 * j + b) * 4096 + 2 * i + a]; earth.data[j * 2048 + i] = Math.round(s / 4); }
  // An island 330 by 130 km, lying aslant in a deep sea: some 34,000 km².
  const f = frameAt(40, 10), xy = new Float64Array(2), turn = 0.6;
  const H = (p: ArrayLike<number>) => { toPlane(f, 6371, p[0], p[1], p[2], xy); const u = xy[0] * Math.cos(turn) + xy[1] * Math.sin(turn), v = xy[1] * Math.cos(turn) - xy[0] * Math.sin(turn), d = Math.hypot(u / 165, v / 65); return p[0] * f.c[0] + p[1] * f.c[1] + p[2] * f.c[2] < 0.9 ? -4000 : d < 1 ? 50 + 900 * (1 - d) : Math.max(-4000, -(d - 1) * 3000); };
  const planet: ElevationGrid = { width: 2048, height: 1024, step: 1, data: new Int16Array(2048 * 1024) };
  for (let j = 0; j < 1024; j++) for (let i = 0; i < 2048; i++) planet.data[j * 2048 + i] = Math.round(H(dirOf(-180 + ((i + 0.5) * 360) / 2048, 90 - ((j + 0.5) * 180) / 1024)));
  const raster = gridRaster(earth), es = shapeOfGrid(earth, EARTH_KM), lib = libraryOf(es, raster, 400), ps = shapeOfGrid(planet, 6371);
  assert.ok(lib.islands.length > 100, `${lib.islands.length} real islands known`);
  const a = await choosePieces(ps, H, es, raster, lib, { seed: 3 });
  assert.equal(a.chosen[0].kind, 'island');
  const isle = a.recipe.pieces[0], real = lib.islands.find((r) => kmBetween(r.at, isle.from, EARTH_KM) < 1)!;
  assert.ok(real && real.km2 > 0.5 * 34000 && real.km2 < 2 * 34000, `a real island of ${Math.round(real?.km2)} km²`);
  // What is laid: one land of about that size, and open sea all round it.
  const N = 200, h = new Float32Array(N * N);
  layHeights(finder(a.recipe), { width: N, height: N, km: 5, dir: (i, j, out) => { fromPlane(f, 6371, (i - N / 2 + 0.5) * 5, (N / 2 - 0.5 - j) * 5, out); } }, raster, h, { own: H });
  let land = 0, rim = 0;
  for (let k = 0; k < N * N; k++) if (h[k] > 0) { land++; const i = k % N, j = Math.floor(k / N); if (i < 4 || j < 4 || i >= N - 4 || j >= N - 4) rim++; }
  assert.ok(land * 25 > 0.4 * real.km2 && land * 25 < 2.5 * real.km2 && rim === 0, `${land * 25} km² of land laid for a real island of ${Math.round(real.km2)} km²; ${rim} cells of it at the edge`);
  // None where it is not wanted.
  assert.ok((await choosePieces(ps, H, es, raster, lib, { seed: 3, noIslands: true })).chosen.every((c) => c.kind !== 'island'));
});

const realFetch = globalThis.fetch;
after(() => { globalThis.fetch = realFetch; });
test('a close-up laid from the Earth map\'s tiles: only the tiles it needs, the real place\'s heights; without them the shipped Earth\'s', async () => {
  let asked: string[] = [], lost = false;
  setTileDecoder(async (b) => { const [z, x, y] = new Uint32Array(b.slice().buffer), h = new Float32Array(TILE * TILE); for (let j = 0, k = 0; j < TILE; j++) for (let i = 0; i < TILE; i++, k++) h[k] = heightAt(dirOf(...(tileLonLat(x + (i + 0.5) / TILE, y + (j + 0.5) / TILE, z) as [number, number]))); return h; });
  globalThis.fetch = (async (url: string) => {
    const m = /^api\/terrain-tiles\/(\d+)\?t=([^&]*)/.exec(String(url));
    if (!m) throw new Error(`unexpected ${url}`);
    const list = m[2].split(','), head = Buffer.alloc(4 * list.length), body: Buffer[] = [];
    list.forEach((t, i) => { asked.push(`${m[1]}/${t}`); if (lost) return; head.writeUInt32LE(12, 4 * i); body.push(Buffer.from(new Uint32Array([Number(m[1]), ...t.split('.').map(Number)]).buffer)); });
    return new Response(Buffer.concat([head, ...body]));
  }) as typeof fetch;
  const recipe: Recipe = { radiusKm: 6371, pieces: [pieceOf({ at: [30, 40], from: [-100, 35], turn: 0.7, mirror: true })] }, find = finder(recipe), l = find.laid[0], shipped = field(1440, 720);
  const land = { key: 'k', find, radiusKm: 6371, own: () => -10, shipped }, ask = { region: { west: 31, east: 31.4, south: 40.8, north: 41.1 }, level: 8.5, maxCells: 4096, prio: 0, slice: 0 };
  const made = (await layClose(land, ask))!, g = made.grid, p = new Float64Array(2), e = new Float64Array(3);
  assert.equal(made.holes, false);
  let worst = 0;
  for (let j = 5; j < g.height; j += 37) for (let i = 5; i < g.width; i += 37) {
    const d = dirOf(g.west + (i + 0.5) * g.dLon, g.north - (j + 0.5) * g.dLat);
    toPlane(l.at, 6371, d[0], d[1], d[2], p); earthOf(l, p[0], p[1], e);
    worst = Math.max(worst, Math.abs(g.data[j * g.width + i] - heightAt(e)));
  }
  assert.ok(worst < 4, `within ${worst.toFixed(1)} m`);
  assert.ok(asked.length >= 2 && asked.length <= 12 && new Set(asked).size === asked.length, asked.join(' '));
  assert.ok(g.key.startsWith('closeup:k:8.5:') && g.levels!.length > 5);
  // No internet: the shipped Earth's own heights, and told so.
  lost = true; asked = [];
  const bare = (await layClose(land, { ...ask, region: { west: 32, east: 32.4, south: 41.8, north: 42.1 } }))!;
  assert.equal(bare.holes, true);
  const d = dirOf(32.2, 41.95), k = Math.floor((bare.grid.north - 41.95) / bare.grid.dLat) * bare.grid.width + Math.floor((32.2 - bare.grid.west) / bare.grid.dLon);
  toPlane(l.at, 6371, d[0], d[1], d[2], p); earthOf(l, p[0], p[1], e);
  assert.ok(Math.abs(bare.grid.data[k] - heightAt(e)) < 60);
  // Given up: nothing.
  assert.equal(await layClose(land, ask, { alive: false, done: 0, total: 0 }), undefined);
});

test('where a tile has only the Caspian\'s surface, the shipped Earth\'s floor is kept, as on the Earth map; anywhere else a tile\'s heights are as they are', () => {
  // (A tile of one height everywhere: the Caspian's surface. The shipped Earth: 600 m deep in the south, shallow beside its north shore.)
  const z = 7, W = 2 ** z * TILE, flat = new Int16Array(TILE * TILE).fill(-28), floor: ElevationGrid = { width: 720, height: 360, step: 1, data: new Int16Array(720 * 360) };
  for (let j = 0; j < 360; j++) floor.data.fill(90 - (j + 0.5) / 2 > 44 ? -33 : -600, j * 720, (j + 1) * 720);
  const r = tileRaster(z, () => flat, floor), at = new Float64Array(2), one = new Float32Array(1);
  const read = (lon: number, lat: number) => { const d = dirOf(lon, lat); r.place(d[0], d[1], d[2], at, 0); assert.ok(at[0] > 0 && at[0] < W); assert.equal(r.read(Math.round(at[0]), Math.round(at[1]), 1, 1, one), true); return one[0]; };
  assert.equal(read(51.5, 38.3), -600);
  assert.equal(read(51, 46), -28, 'shallow water stays as the tile has it');
  assert.equal(read(56, 38.3), -28, 'east of it'); assert.equal(read(51.5, 36), -28, 'south of it');
});

test('how fine a close-up is: as the Earth map, cells of about a pixel; a planet\'s own land by its own rule as before', () => {
  const own: ReliefMap = { radiusKm: 6371, N: faceCells(RELIEF), data: new Int16Array(0) }, real = { ...own, land: kept };
  assert.equal(closeLevelFor(real, 2900), null, 'as far as the Earth map shows its shipped heights');
  for (const mpp of [2700, 1000, 300, 100, 40]) {
    const at = closeLevelFor(real, mpp)!, metres = ((Math.PI / 2) * 6371000) / (2048 * 2 ** (at - RELIEF));
    assert.ok(metres <= 1.25 * mpp && metres > 0.6 * mpp, `${mpp} m a pixel: cells of ${metres.toFixed(0)} m`);
  }
  assert.ok(closeLevelFor(real, 200, 2)! > closeLevelFor(real, 200)!, 'finer on a sharper screen');
  assert.equal(closeLevelFor(own, 1000), closeLevelFor(own, 1000, 2));
  assert.equal(closeLevelFor(own, 100), 8);
});

test('the choice: none unless asked for; the planet stays the same planet; taken back, everything is as it was', () => {
  const def = newDefinition('earthlike', 11);
  assert.equal('land' in definitionOf(def)!, false);
  const real = definitionOf({ ...def, land: { from: 'earth' } })!;
  assert.deepEqual(real.land, { from: 'earth' });
  assert.deepEqual(definitionOf({ ...def, land: { from: 'earth', outline: 3 } })!.land, { from: 'earth', outline: 3 });
  assert.equal(definitionOf({ ...def, land: { from: 'mars' } })!.land, undefined);
  assert.equal(foundationKey(real, { level: 4 }), foundationKey(def, { level: 4 }), 'the same foundation');
  const w = new World();
  seedProject(w, 'Planets');
  const id = createSimPlanet(w, 'Planet', def).result, rows = () => w.get('map_space', id)!, lookNow = () => terrainLook(rows());
  setWorldTerrain(w, id, { palette: 'natural' });
  // (The Earth's richer relief: not for a planet's own land.)
  setWorldTerrain(w, id, { rich: true });
  assert.equal(lookNow()!.rich, undefined);
  const before = JSON.parse(rows().settings);
  setRealLand(w, id, { from: 'earth' });
  assert.deepEqual(simOf(rows())!.land, { from: 'earth' });
  assert.equal(lookNow()!.rich, true); assert.equal(lookNow()!.palette, 'natural');
  setWorldTerrain(w, id, { rich: false });
  assert.ok(!lookNow()!.rich, 'and it can be turned off');
  setRealLand(w, id, null);
  assert.deepEqual(JSON.parse(rows().settings), before);
  const earth = createWorld(w, 'Earth', 6371, 'natural-earth').result;
  assert.throws(() => setRealLand(w, earth, { from: 'earth' }));
});

test('on a map made by hand the choice is off unless asked for, holds for the heights it was built from, and is taken back whole', () => {
  const w = new World();
  seedProject(w, 'By hand');
  const params = planetParamsOf({ preset: 'earthlike', seed: 5, sea: 0.7, continents: 5, mountains: 1, roughness: 1, ice: 0.1 })!, id = createPlanet(w, 'Drawn', 6371, params).result, rows = () => w.get('map_space', id)!, now = { day: 0, ms: 0 };
  const stroke = (tool: 'mountains' | 'river' | 'biome', lat: number, more: object = {}) => addTerrainStamp(w, id, { tool, path: [[10, lat], [20, lat]], radiusKm: 300, strength: 2000, seed: 1, from: null, ...more } as Parameters<typeof addTerrainStamp>[2]).result;
  stroke('mountains', 10);
  setWorldTerrain(w, id, { palette: 'natural' });
  assert.equal(handLandOf(rows(), now), null, 'none on a map never asked');
  const before = JSON.parse(rows().settings), of = heightsMadeFrom(rows(), now)!.of, land = { from: 'earth' as const, outline: 3, of };
  assert.throws(() => setRealLand(w, id, { from: 'earth' }), 'which heights must be said');
  setRealLand(w, id, land);
  const def = handLandOf(rows(), now)!;
  assert.deepEqual(def.land, land); assert.equal(def.body.radiusKm, 6371); assert.equal(terrainLook(rows())!.rich, true);
  // A river drawn runs on the built land; a stroke that changes the heights shows the map's own land, until built again.
  stroke('river', 0);
  assert.ok(handLandOf(rows(), now), 'a river changes nothing of it');
  stroke('mountains', -20, { from: { day: 400, ms: 0 } });
  assert.ok(handLandOf(rows(), now) && !handLandOf(rows(), { day: 500, ms: 0 }), 'at dates before the new stroke it still holds');
  stroke('mountains', 30);
  assert.equal(handLandOf(rows(), now), null);
  assert.deepEqual(handLandKept(rows())!.land, land, 'and it is not forgotten');
  // The strokes are in the built heights already: only the rivers drawn are laid on them.
  const base: ElevationGrid = { width: 256, height: 128, step: 1, data: new Int16Array(256 * 128).fill(500) }, strokes = sculptOf(rows());
  assert.ok(sculpted(base, 'planet:x', strokes, 6371).touched);
  const on = sculpted(base, `${BUILT}x`, strokes, 6371), high = Math.max(...on.grid.data);
  assert.equal(on.rivers.length, 1); assert.ok(high <= 500);
  setRealLand(w, id, null);
  const { sculpt: _s, ...rest } = JSON.parse(rows().settings), { sculpt: _t, ...was } = before;
  assert.deepEqual(rest, was);
  // Its heights as the building reads them: on the relief's cells, as the map's own picture has them.
  const g = generatePlanet(params), own = ownFrom(g, 6371), n = 40;
  let off = 0;
  for (let k = 0; k < n; k++) { const i = (k * 977) % g.width, j = 40 + ((k * 331) % (g.height - 80)); off += Math.abs(reliefAt(own as ReliefMap, dirOf(-180 + ((i + 0.5) * 360) / g.width, 90 - ((j + 0.5) * 180) / g.height)) - g.data[j * g.width + i] * g.step); }
  assert.ok(off / n < 60, `${(off / n).toFixed(0)} m off`);
});
