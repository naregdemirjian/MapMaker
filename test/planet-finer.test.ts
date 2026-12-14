// (D369) The land's finer pattern seen from space (detail/finer.ts): the Earth's file read back; a planet's pattern the
// same wherever and however it is asked for, by its seed; none on the sea, lakes or near the poles; about as strong
// as the Earth's; laid in region pictures with the fine pattern only, and not in pictures too coarse for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeEarthFiner, planetFiner, finerRest, finerRestRow, finerRule, finerRuleOver, gridAdd, finerKind, finerLake, FINER_WIDTH, type PlanetFiner } from '../src/planet/detail/finer.ts';
import { reliefMapOf, reliefDetail, reliefAt } from '../src/planet/detail/relief-map.ts';
import { T, faceCells, faceDir, cellA, cellB, dirOf } from '../src/planet/detail/cube.ts';
import { RELIEF } from '../src/planet/detail/relief.ts';

const raw = new Uint8Array(inflateSync(readFileSync('data/terrain/earth-finer.bin')));
const earth = decodeEarthFiner(raw);
const D2 = 360 / FINER_WIDTH;

/** A made-up planet's whole pictures (W x H): land in smooth swells (about half), its colour a green by its height. */
function world(W: number, H: number, sea = false) {
  const heights = new Int16Array(W * H), pixels = new Uint8Array(4 * W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const lon = -180 + ((i + 0.5) * 360) / W, lat = 90 - ((j + 0.5) * 180) / H, k = j * W + i;
    const h = sea ? -200 : Math.round(1200 * Math.sin((3 * lon * Math.PI) / 180) * Math.cos((2 * lat * Math.PI) / 180) + 300 * Math.sin((17 * lon + 11 * lat) * Math.PI / 180));
    heights[k] = h;
    pixels.set([70 + Math.max(0, Math.min(60, h / 30)), 95, 60, 255], 4 * k);
  }
  return { heights, colour: { width: W, height: H, pixels } };
}
const made = world(1024, 512);
const finerOf = (seed: number, w = made, lakes: Uint8Array | null = null): PlanetFiner => planetFiner(earth, seed, w.colour, w.heights, lakes);
const restAt = (f: PlanetFiner, lon: number, lat: number, half = false) => { const o = [0, 0, 0]; finerRest(f, lon, lat, half, o); return o; };
const landAt = (lon: number, lat: number) => made.heights[Math.min(511, Math.floor(((90 - lat) / 180) * 512)) * 1024 + Math.min(1023, Math.floor(((lon + 180) / 360) * 1024))] > 0;

test('the Earth\'s finer pattern ships with the app and reads back: its pieces, their features and strength, its rules', () => {
  const e = earth, A = e.P * e.P, B = A / 4;
  assert.deepEqual([e.P, e.K, e.S, e.OV], [64, 12, 48, 16]);
  assert.ok(e.n > 800 && e.n < 2000, `${e.n} pieces`);
  assert.ok(e.gain > 1 && e.gain < 2 && e.cap > 5 && e.cap < 20);
  assert.equal(e.pieces.length, 3 * e.n * A);
  assert.equal(e.half.length, 3 * e.n * B);
  assert.equal(e.feat.length, 6 * e.n);
  assert.ok(e.rule2.length === 54 && e.rule4.length === 54 && e.strength.length === 13 && e.scale.length === 6);
  assert.ok([...e.rule2, ...e.rule4, ...e.strength, ...e.scale, ...e.feat].every(Number.isFinite));
  for (let p = 0; p < e.n; p++) {
    const f = e.feat.subarray(6 * p, 6 * p + 6);
    assert.ok(f[0] >= 0 && f[0] <= 255 && f[1] >= 0 && f[1] <= 255 && f[2] >= 0 && f[2] <= 255 && f[3] >= 0 && f[4] >= 0 && f[5] >= 0 && f[5] <= 1, `piece ${p}'s features`);
  }
  // The pieces' strengths (of 255): a few at the most, none empty.
  const rms = Array.from(e.unit, (u) => 1 / u).sort((a, b) => a - b);
  assert.ok(rms[0] >= 0.5 && rms[rms.length - 1] < 40, `${rms[0]} to ${rms[rms.length - 1]}`);
  const mid = rms[rms.length >> 1];
  assert.ok(mid > 2 && mid < 12, `the middle one ${mid.toFixed(2)}`);
  // The half-fine pieces are the full ones' 2 x 2 means.
  for (const p of [0, e.n >> 1, e.n - 1]) for (const [y, x] of [[0, 0], [7, 20], [31, 31]]) for (let c = 0; c < 3; c++) {
    const a = 3 * (p * A + 2 * y * e.P + 2 * x) + c, m = (e.pieces[a] + e.pieces[a + 3] + e.pieces[a + 3 * e.P] + e.pieces[a + 3 * e.P + 3]) / 4;
    assert.ok(Math.abs(e.half[3 * (p * B + y * (e.P / 2) + x) + c] - m) <= 0.5);
  }
  // Another file, or a damaged one, is refused.
  assert.throws(() => decodeEarthFiner(new Uint8Array(64)), /not the Earth/);
  const other = raw.slice(); other[4] = 2;
  assert.throws(() => decodeEarthFiner(other), /not the Earth/);
  const kind = raw.slice(); kind[16] = 7;
  assert.throws(() => decodeEarthFiner(kind), /another kind/);
  assert.throws(() => decodeEarthFiner(raw.subarray(0, raw.length - 10)), /damaged/);
});

test('a finer pattern\'s file as the build writes it: each piece\'s brightness in full and its colour at half the fineness, as PNG\'s Paeth leaves them', () => {
  const n = 2, P = 4, Q = 2, A = P * P;
  // Pieces whose colour is the same over each 2 x 2 block (red = v + a - c, green = v + 2c, blue = v - a - c) come
  // back exactly.
  const want = new Int16Array(3 * n * A), Y = new Int8Array(n * A), Co = new Int8Array(n * Q * Q), Cg = new Int8Array(n * Q * Q);
  for (let p = 0; p < n; p++) for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
    const v = ((p * 37 + y * 11 + x * 5) % 41) - 20, blk = p * Q * Q + (y >> 1) * Q + (x >> 1), a = (blk % 5) - 2, c = (blk % 3) - 1, k = p * A + y * P + x;
    want.set([v + a - c, v + 2 * c, v - a - c], 3 * k);
    Y[k] = v; Co[blk] = 2 * a; Cg[blk] = 3 * c;
  }
  const paeth = (plane: Int8Array, side: number) => {
    const out = new Uint8Array(plane.length);
    for (let p = 0; p < plane.length / (side * side); p++) for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const k = p * side * side + y * side + x, a = x ? plane[k - 1] : 0, b = y ? plane[k - side] : 0, c = x && y ? plane[k - side - 1] : 0;
      const g = a + b - c, pa = Math.abs(g - a), pb = Math.abs(g - b), pc = Math.abs(g - c), guess = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      out[k] = (plane[k] - guess) & 255;
    }
    return out;
  };
  const floats = new Float32Array(6 + 13 + 54 + 54 + 6 * n).fill(0.5), head = new DataView(new ArrayBuffer(48));
  [...'MMF1'].forEach((ch, i) => head.setUint8(i, ch.charCodeAt(0)));
  [[4, 1], [8, n], [12, P], [16, 6], [20, 13], [24, 18], [36, 12], [40, 3], [44, 1]].forEach(([at, v]) => head.setUint32(at, v, true));
  head.setFloat32(28, 1.4, true); head.setFloat32(32, 12, true);
  const parts = [new Uint8Array(head.buffer), new Uint8Array(floats.buffer), paeth(Y, P), paeth(Co, Q), paeth(Cg, Q)];
  const bytes = new Uint8Array(parts.reduce((s, b) => s + b.length, 0));
  parts.reduce((at, b) => (bytes.set(b, at), at + b.length), 0);
  const e = decodeEarthFiner(bytes);
  assert.deepEqual([e.n, e.P, e.K, e.S, e.OV], [n, P, 12, 3, 1]);
  assert.ok(Math.abs(e.gain - 1.4) < 1e-6 && e.cap === 12);
  assert.deepEqual(Array.from(e.pieces), Array.from(want));
});

test('a planet\'s finer pattern is its own: the same at a place however it is asked for, another with another seed', () => {
  const a = finerOf(7), b = finerOf(7), c = finerOf(8);
  let differ = 0, laid = 0;
  for (let k = 0; k < 300; k++) {
    const lon = -170 + ((k * 37.31) % 340), lat = -60 + ((k * 13.7) % 120);
    const x = restAt(a, lon, lat), y = restAt(b, lon, lat), z = restAt(c, lon, lat);
    assert.deepEqual(x, y);
    if (x.some((v) => v !== 0)) laid++;
    if (x.some((v, i) => Math.abs(v - z[i]) > 0.5)) differ++;
  }
  assert.ok(laid > 100, `${laid} places with a pattern`);
  assert.ok(differ > laid / 2, `another seed, another pattern at ${differ} of ${laid}`);
  // Along a row of cells, as at each place alone; and the same in two pictures whose cells meet the same places.
  const row1 = new Float32Array(3 * 400), row2 = new Float32Array(3 * 350);
  finerRestRow(a, 12.3, 10, 0.01, 400, false, null, 0, row1, 0);
  finerRestRow(a, 12.3, 10.5, 0.01, 350, false, null, 0, row2, 0);
  let worst = 0;
  for (let i = 0; i < 350; i++) for (let ch = 0; ch < 3; ch++) worst = Math.max(worst, Math.abs(row1[3 * (i + 50) + ch] - row2[3 * i + ch]));
  for (const i of [0, 123, 399]) { const one = restAt(a, 10 + (i + 0.5) * 0.01, 12.3); for (let ch = 0; ch < 3; ch++) worst = Math.max(worst, Math.abs(one[ch] - row1[3 * i + ch])); }
  assert.ok(worst < 1e-3, `${worst}`);
  // And on round the world: the same at 180 degrees east as at 180 west.
  const east = restAt(a, 179.995, 30), west = restAt(a, -180.005, 30);
  assert.ok(east.every((v, i) => Math.abs(v - west[i]) < 1e-3));
  // Where only some cells are wanted, only those.
  const want = new Uint8Array(400).map((_, i) => (i % 3 === 0 ? 1 : 0)), some = new Float32Array(3 * 400);
  finerRestRow(a, 12.3, 10, 0.01, 400, false, want, 0, some, 0);
  for (let i = 0; i < 400; i++) for (let ch = 0; ch < 3; ch++) assert.equal(some[3 * i + ch], want[i] ? row1[3 * i + ch] : 0);
});

test('none on the sea, none near the poles; lakes as the planet\'s ground lays them; about as strong as the Earth\'s', () => {
  const dry = finerOf(3, world(256, 128, true));
  for (let k = 0; k < 100; k++) assert.deepEqual(restAt(dry, -170 + k * 3.4, -60 + k * 1.2), [0, 0, 0]);
  const f = finerOf(3);
  for (const lon of [-150, -20, 40, 170]) { assert.deepEqual(restAt(f, lon, 85), [0, 0, 0]); assert.deepEqual(restAt(f, lon, -88), [0, 0, 0]); }
  // The lakes: where the ground's pixels say so.
  const lakes = new Uint8Array(1024 * 512); lakes[256 * 1024 + 512] = 1;
  const wet = finerOf(3, made, lakes);
  assert.ok(finerLake(wet, 0.1, -0.1) && !finerLake(wet, 1, -1) && !finerLake(f, 0.1, -0.1));
  // Its strength on land, full and at half the fineness: as the Earth's band beyond its 10 km pixels (some 5 to 10 of
  // 255 at 2.44 km, less at 4.9 km).
  let s2 = 0, h2 = 0, n = 0;
  for (let k = 0; k < 4000; k++) {
    const lon = -179 + ((k * 7.919) % 358), lat = -70 + ((k * 3.137) % 140);
    if (!landAt(lon, lat)) continue;
    const full = restAt(f, lon, lat), half = restAt(f, lon, lat, true);
    s2 += full[0] ** 2 + full[1] ** 2 + full[2] ** 2; h2 += half[0] ** 2 + half[1] ** 2 + half[2] ** 2; n += 3;
  }
  const rms = Math.sqrt(s2 / n), hrms = Math.sqrt(h2 / n);
  assert.ok(rms > 2.5 && rms < 15, `full ${rms.toFixed(2)}`);
  assert.ok(hrms > 1.5 && hrms < rms, `half ${hrms.toFixed(2)}`);
});

test('the tie: nothing on flat land or the sea; the same for the same cells in any grid; read smoothly between its cells', () => {
  const f = finerOf(5), W = 80, H = 60, R = 6371, dLat = (2.443 / R) * (180 / Math.PI);
  const g = (west: number) => ({ west, north: 20, dLon: dLat, dLat, width: W, height: H });
  const flat = finerRule(f, g(30), new Int16Array(W * H).fill(800), R);
  assert.ok(flat.every((v) => v === 0), 'flat land');
  const hill = (lon: number, lat: number) => Math.round(900 + 500 * Math.sin(lon * 40) * Math.cos(lat * 37) + 200 * Math.sin(lon * 131 + lat * 97));
  const field = (gg: ReturnType<typeof g>, seaWest = -1) => { const h = new Int16Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) h[j * W + i] = i < seaWest ? -50 : hill(gg.west + (i + 0.5) * gg.dLon, gg.north - (j + 0.5) * gg.dLat); return h; };
  const a = finerRule(f, g(30), field(g(30), 10), R);
  for (let j = 0; j < H; j++) for (let i = 0; i < 10; i++) assert.deepEqual([a[3 * (j * W + i)], a[3 * (j * W + i) + 1], a[3 * (j * W + i) + 2]], [0, 0, 0]);
  let rms = 0;
  for (let k = 0; k < a.length; k++) rms += a[k] ** 2;
  rms = Math.sqrt(rms / a.length);
  assert.ok(rms > 0.2 && rms < 30, `the tie on hills: ${rms.toFixed(2)}`);
  // A grid ten cells further east: its cells away from either grid's edges have the same tie.
  const b = finerRule(f, g(30 + 10 * dLat), field(g(30 + 10 * dLat)), R), c = finerRule(f, g(30), field(g(30)), R);
  let worst = 0;
  for (let j = 4; j < H - 4; j++) for (let i = 4; i < W - 14; i++) for (let ch = 0; ch < 3; ch++) worst = Math.max(worst, Math.abs(c[3 * (j * W + i + 10) + ch] - b[3 * (j * W + i) + ch]));
  assert.ok(worst < 1e-3, `${worst}`);
  // At the relief's own fineness over a region, read smoothly: at a cell's middle, the cell's own.
  const over = finerRuleOver(f, (p) => hill(Math.atan2(p[1], p[0]) * 180 / Math.PI, Math.asin(p[2]) * 180 / Math.PI), R, { west: 30, south: 19.5, east: 30.6, north: 20 }, 2443);
  const o = [0, 0, 0], at = 7 * over.grid.width + 9;
  gridAdd(over.grid, over.rgb, over.grid.west + 9.5 * over.grid.dLon, over.grid.north - 7.5 * over.grid.dLat, o);
  assert.ok(o.every((v, ch) => Math.abs(v - over.rgb[3 * at + ch]) < 1e-4));
});

test('pictures take the pattern by their fineness: in full to 1.5 lattice pixels, at half to 3, none coarser', () => {
  assert.equal(finerKind(D2), 'full');
  assert.equal(finerKind(1.4 * D2), 'full');
  assert.equal(finerKind(2 * D2), 'half');
  assert.equal(finerKind(3.2 * D2), 'none');
  assert.equal(finerKind(0.1 * D2), 'full');
});

/** A relief of hills and sea (as the relief map's own tests make one), with its ground in one colour and a fine pattern. */
function hillyRelief() {
  const N = faceCells(RELIEF), q = [0, 0, 0] as [number, number, number];
  const m = reliefMapOf((fc, x, y) => {
    const h = new Float32Array(T * T);
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { faceDir(fc, cellA(x * T + i, N), cellB(y * T + j, N), q); h[j * T + i] = 1500 * q[0] + 400 * Math.sin(40 * q[1]) * Math.cos(37 * q[2]); }
    return { h, Q: new Float32Array(0), dir: new Int8Array(0) };
  }, 6371);
  m.ground = new Uint8Array(3 * m.data.length);
  for (let c = 0; c < m.data.length; c++) m.ground.set([110, 120, 70], 3 * c);
  m.pattern = new Int8Array(3 * 4096 * 2048);
  // Its whole pictures for the finer pattern (at 512 x 256, from the relief itself).
  const W = 512, H = 256, heights = new Int16Array(W * H), pixels = new Uint8Array(4 * W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { heights[j * W + i] = Math.round(reliefAt(m, dirOf(-180 + ((i + 0.5) * 360) / W, 90 - ((j + 0.5) * 180) / H))); pixels.set([110, 120, 70, 255], 4 * (j * W + i)); }
  return { m, whole: { colour: { width: W, height: H, pixels }, heights } };
}

test('region pictures: the finer pattern on the land of those as fine as the relief, with the fine pattern; not on the sea, not when coarse', () => {
  const { m, whole } = hillyRelief(), cover = { width: 64, height: 32, pixels: new Uint8Array(4 * 64 * 32).fill(200) };
  const withFiner = { ...m, finer: planetFiner(earth, 9, whole.colour, whole.heights, null) };
  const r = { west: -20, east: 20, south: -10, north: 10 };
  const plain = reliefDetail(m, r, 'test', 2048, cover), finer = reliefDetail(withFiner, r, 'test', 2048, cover);
  assert.equal(finerKind(finer.dLat), 'half', 'the relief\'s cells of about 4.9 km');
  let land = 0, changed = 0;
  for (let k = 0; k < plain.width * plain.height; k++) {
    const same = [0, 1, 2, 3].every((c) => plain.colour![4 * k + c] === finer.colour![4 * k + c]);
    if (plain.data[k] > 0) { land++; if (!same) changed++; } else if (plain.data[k] < 0) assert.ok(same, 'the sea as it was');
  }
  assert.ok(land > 1000 && changed > land / 2, `${changed} of ${land} land cells`);
  // Without the fine pattern (the map's "grain" off), none of it either.
  assert.deepEqual(reliefDetail(withFiner, r, 'test', 2048, cover, false).colour, reliefDetail(m, r, 'test', 2048, cover, false).colour);
  // A picture coarser than three of the lattice's pixels: as without it.
  const wide = { west: -120, east: 120, south: -60, north: 60 };
  const coarse = reliefDetail(withFiner, wide, 'test', 512, cover);
  assert.equal(finerKind(coarse.dLat), 'none');
  assert.deepEqual(coarse.colour, reliefDetail(m, wide, 'test', 512, cover).colour);
});

test('exports of a planet whose land shows its fine pattern credit the photographs it was learned from', async () => {
  const { creditIdsFor } = await import('../src/presentation/export-driver.ts');
  const { creditLine } = await import('../src/presentation/poster.ts');
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { defaultShot } = await import('../src/presentation/sequence.ts');
  const { newDefinition } = await import('../src/planet/model/definition.ts');
  const { gregorian } = await import('../src/core-time/index.ts');
  const world = new World();
  cmd.seedProject(world, 'Credits');
  const space = cmd.createSimPlanet(world, 'Aster', newDefinition('earthlike', 4)).result;
  const t = gregorian.fromCivil({ year: 2000 });
  const shot = defaultShot(space, { lon: 0, lat: 0, zoom: 3, rotation: 0, projection: 'equirectangular' }, t, t, 25, 4);
  const ground = (fine: boolean) => ({ grid: { width: 2, height: 1, data: new Int16Array(2) }, key: 'sim:test', relief: { groundBaseFine: fine ? { width: 1, height: 1, pixels: new Uint8ClampedArray(4) } : undefined } }) as never;
  const ids = creditIdsFor(world, shot, ground(true), null);
  assert.ok(ids.has('s2cloudless') && ids.has('blue-marble-ng'), [...ids].join(', '));
  // (The poster's corner names them too: the records read as the app reads them.)
  const real = globalThis.fetch;
  globalThis.fetch = (async () => new Response(readFileSync('data/datasets.json'))) as typeof fetch;
  try { assert.match(await creditLine(ids), /EOX.*Blue Marble/); } finally { globalThis.fetch = real; }
  // Not when the planet's ground has no fine pattern, nor when the exports leave it out.
  assert.ok(!creditIdsFor(world, shot, ground(false), null).has('blue-marble-ng'));
  cmd.setWorldShow(world, space, { export: { grain: false } });
  const hidden = creditIdsFor(world, shot, ground(true), null);
  assert.ok(!hidden.has('s2cloudless') && !hidden.has('blue-marble-ng'));
});
