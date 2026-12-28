// The Earth's close-in heights put together at the map's edges, by the coasts and over the sea floor (D2001): the rules
// on made-up tiles, and three real ones as the reference has them (docs/research/earth-edges/kit/compose_tiles.py;
// check_tiles.py there compares fifty and made these).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeTerrain, type ElevationGrid } from '../src/terrain/grid.ts';
import { BLOCKS_X, BLOCKS_Y, NO_MENDS, readSeaMends, type SeaMends } from '../src/terrain/sea-mends.ts';
import { beyondRow, between, blocksOf, bridged, byBasin, coarseMarks, coarseOf, composeTile, filesOf, landBy, markShores, MISSING, seasOver, shoal, southCoast, trueLand, usesOld, type EdgeData, type Heights, type SouthCoast, type TileParts } from '../src/terrain/edge-tiles.ts';
import { tileXY } from '../src/terrain/detail.ts';

const N = 256, even = (h: number) => (h & 1) === 0;
/** A square of heights `n` cells wide. */
const field = (f: (i: number, j: number) => number, n = N) => { const a = new Float32Array(n * n); for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) a[o] = f(i, j); return a; };
const flat = (h: number, n = N) => field(() => h, n);
const pole = (h: number): ElevationGrid => ({ width: 64, height: 64, step: 1, data: new Int16Array(4096).fill(h) });
const none: EdgeData = { mends: NO_MENDS, northSea: null, southSea: null, southLand: null, southInner: null, coast: null };
const parts = (old: Heights | null, parent: TileParts['parent'] = null, coarse: TileParts['coarse'] = () => null): TileParts => ({ old, parent, coarse });
/** The tile at a place. */
const at = (z: number, lon: number, lat: number): [number, number, number] => { const [x, y] = tileXY(lon, lat, z); return [z, Math.floor(x), Math.floor(y)]; };
const make = (t: [number, number, number], p: TileParts, d: EdgeData = none) => composeTile(...t, p, d)!;
const every = (a: ArrayLike<number>, f: (h: number, i: number, j: number) => boolean) => { for (let o = 0; o < a.length; o++) if (!f(a[o], o % N, Math.floor(o / N))) return false; return true; };
/** Mends that are the same everywhere, but for the tiles named. */
const mends = (depth: number, weight: number, islands: number[] = [], low: number[] = [], inland: number[] = []): SeaMends =>
  ({ index: new Int32Array(BLOCKS_X * BLOCKS_Y), depth: new Int16Array(100).fill(depth), weight: new Uint8Array(100).fill(weight), islands: new Set(islands), low: new Set(low), inland: new Set(inland), lands: [], plates: new Map(), seams: new Float64Array(0), seas: new Float64Array(0) });
const key8 = (t: [number, number, number]) => (t[2] >> (t[0] - 8)) * 256 + (t[1] >> (t[0] - 8));

test('whose land a tile has: Mapterhorn\'s far north and south, by the date line and on the small islands; the old tiles\' elsewhere', () => {
  for (const z of [6, 8, 10]) {
    assert.ok(trueLand(...at(z, -40, 72), NO_MENDS) && trueLand(...at(z, 15, 78), NO_MENDS) && trueLand(...at(z, 100, -75), NO_MENDS));
    assert.ok(trueLand(...at(z, -72, -53), NO_MENDS) && trueLand(...at(z, 170, -44), NO_MENDS));
    assert.ok(!trueLand(...at(z, 8, 46.5), NO_MENDS) && !trueLand(...at(z, 175, -37), NO_MENDS));
  }
  assert.ok(trueLand(...at(8, 179.9, -17), NO_MENDS) && trueLand(...at(11, -179.9, -17), NO_MENDS), 'both sides of the date line');
  assert.ok(!trueLand(...at(8, 178, -17), NO_MENDS) && !trueLand(...at(7, 179.9, -17), NO_MENDS), 'not beside it, nor in coarser zooms');
  assert.ok(trueLand(8, 76, 159, NO_MENDS) && trueLand(10, 304, 636, NO_MENDS) && !trueLand(8, 76, 158, NO_MENDS) && !trueLand(10, 304, 635, NO_MENDS), 'from 39.9 degrees south on, in all the finer zooms alike');
  const isle = at(8, -28.5, 38.5), sea = mends(-9, 0, [key8(isle)]);
  assert.ok(trueLand(...isle, sea) && trueLand(...at(11, -28.5, 38.5), sea) && !trueLand(...isle, NO_MENDS) && !trueLand(...isle, null));
  assert.ok(usesOld(8, at(8, 0, 50)[2]) && usesOld(6, at(6, 0, 60.4)[2]) && !usesOld(8, at(8, 0, 70)[2]) && !usesOld(8, at(8, 0, -70)[2]));
  assert.deepEqual(filesOf(8, at(8, 0, 45)[2]), []);
  assert.deepEqual(filesOf(8, at(8, 0, 70)[2]), ['northSea']);
  assert.deepEqual(filesOf(8, at(8, 0, -70)[2]), ['southSea', 'southLand', 'coast']);
  assert.ok(filesOf(8, at(8, 0, -84.9)[2]).includes('southInner'));
});

test('ordinary land stays as it was, to the metre; low lands stay a question for the coastline, water is water', () => {
  const inland = field((i, j) => 0.5 + ((i * 7 + j * 13) % 900) + 0.25), t = at(9, 8, 46.5);
  assert.ok(every(make(t, parts(inland)), (h, i, j) => h === Math.floor(inland[j * N + i] + 0.5)));
  // A polder at -4 m, a dike, a square of 0 m and the sea (zoom 8, so that no coarser tile has a say).
  const shore = field((i) => (i < 64 ? -3.6 : i < 128 ? 5.4 : i < 192 ? 0 : -21.7)), out = make(at(8, 4.9, 52.4), parts(shore));
  assert.ok(every(out, (h, i) => (i < 64 ? h < 0 && even(h) : i < 128 ? h === 5 : i < 192 ? h === -1 : h === -22 && even(h))), 'even below the sea, odd where nothing is known to be land');
  assert.equal(composeTile(...t, parts(null), none), null, 'a tile that could not be had');
});

test('from zoom 9 on the sea floor is zoom 8\'s, smoothly: no squares of 0 m by the shore, no cracks at 90 degrees; by the shore the finer one\'s own', () => {
  const coarse = (z: number) => (z === 8 ? flat(-300) : null);
  const t = at(9, 100, 5), squares = field((i, j) => (i < 40 ? 12 : (i >> 4) % 2 === (j >> 4) % 2 ? 0 : -302)), out = make(t, parts(squares, null, coarse));
  assert.ok(every(out, (h, i, j) => (i < 40 ? h === 12 : h <= -299 && h >= -301 && even(h) === (squares[j * N + i] < 0))), 'the squares are filled; what the old tile has below the sea stays even');
  const crack = at(9, 90.01, 5), lon = (i: number) => ((crack[1] + (i + 0.5) / N) / 512) * 360 - 180, ditch = field((i) => (Math.abs(lon(i) - 90) < 0.005 ? -5000 : -310)), mended = make(crack, parts(ditch, null, coarse));
  assert.ok(Math.min(...ditch) === -5000 && every(mended, (h) => h > -320), 'the crack is closed');
  const near = make(t, parts(field((i) => (i < 40 ? 12 : -9)), null, (z) => (z === 8 ? flat(-9.4) : null)));
  assert.ok(every(near, (h, i) => (i < 40 ? h === 12 : h <= -9 && h >= -10)));
  // Where the finer zoom plainly knows better, its own stands over -20 m or not: a channel zoom 8 has not.
  assert.ok(every(make(t, parts(flat(-60), null, (z) => (z === 8 ? flat(-10) : null))), (h) => h === -60));
});

test('at the edges the land is Mapterhorn\'s: over 60° N the old goes over into it; where it has nothing all is sea; without it, the old, but not the rock under the ice', () => {
  const d: EdgeData = { ...none, northSea: pole(-800) }, arctic = at(8, 15, 78), ground = field((i) => (i < 256 ? 0 : 700), 2 * N);
  // (The tile is the right or the left half of its parent, by its number.)
  const out = make(arctic, parts(null, ground), d), right = (arctic[1] & 1) === 1;
  assert.ok(every(out, (h) => (right ? h === 700 : h === -799 || h === -801)));
  assert.ok(every(make(arctic, parts(null, 'sea'), d), (h) => h < 0 && !even(h)), 'nothing there: water');
  const nordic = at(9, 10.6, 59.6), blend = make(nordic, parts(flat(100), flat(300, 2 * N)), d);
  assert.ok(blend[0] > blend[N * N - 1] && blend[N * N - 1] >= 100 && blend[0] <= 300, 'from 100 m in the south to 300 m in the north');
  assert.ok(every(blend, (h, i, j) => j === 0 || h <= blend[(j - 1) * N + i]), 'without a step');
  // Where land is says Mapterhorn from the band's first row on: a fjord the old tile has filled is water, for certain, and low land it has not is land.
  const fjord = make(nordic, parts(field((i) => (i < 128 ? 12 : -4)), field((i) => (i % 256 < 128 ? 0 : 3), 2 * N)), d);
  assert.ok(every(fjord, (h, i) => (i < 128 ? h < 0 && !even(h) : h === 3)));
  // Mapterhorn out of reach: Norway as before, Greenland and Antarctica not had.
  assert.ok(every(make(at(8, 15, 66), parts(flat(320)), d), (h) => h === 320));
  assert.ok(every(make(at(8, -40, 72), parts(flat(-200)), d), (h) => h === MISSING));
  assert.ok(every(make(at(8, 100, -75), parts(flat(40)), none), (h) => h === MISSING));
});

test('a small island\'s land is Mapterhorn\'s, and goes over into the old within 24 cells of a tile beside it', () => {
  const isle = at(8, -28.5, 38.5), m = mends(-50, 0, [key8(isle)]), out = make(isle, parts(flat(100), flat(400, 2 * N)), { ...none, mends: m });
  assert.equal(out[128 * N + 128], 400);
  assert.ok(out[128 * N] < 120 && out[128 * N + 12] > out[128 * N] && out[128 * N + 12] < 400 && out[128 * N + 30] === 400, 'over its western edge');
  // With the tile to the west an island too, no edge there.
  const two = mends(-50, 0, [key8(isle), key8(isle) - 1]);
  assert.equal(make(isle, parts(flat(100), flat(400, 2 * N)), { ...none, mends: two })[128 * N], 400);
});

test('an island Mapterhorn has nothing of is there all the same, from its own heights; round it the sea, and nothing where Mapterhorn has land (D2002)', () => {
  // (A cone of 900 m on cells of a quarter of a minute, 40 by 40 of them, the sea 300 m deep about it.)
  const S = 40, lon0 = -27.3, lat0 = -56.6, heights = Int16Array.from({ length: S * S }, (_, o) => { const r = Math.hypot((o % S) - 20, (Math.floor(o / S) - 20) * 1.8) / 12; return Math.max(-300, Math.round(900 * (1 - r))); });
  const m: SeaMends = { ...mends(-50, 0), lands: [{ x: (lon0 + 180) * 240, y: (90 - lat0) * 240, w: S, h: S, heights }] }, peak = at(9, lon0 + 20.5 / 240, lat0 - 20.5 / 240);
  const out = make(peak, parts(flat(-1500), 'sea'), { ...none, mends: m }), top = out.reduce((a, b) => Math.max(a, b)), land = out.filter((h) => h >= 1).length;
  assert.ok(top > 780 && top <= 900, `its top ${top} m`);
  // (12 cells across from its middle, 6.7 down: 251 of its own cells, each 1.52 by 2.76 of the tile's.)
  assert.ok(land > 980 && land < 1130, `${land} cells of land`);
  assert.ok(every(out, (h) => h >= 1 || (h < 0 && !even(h))), 'and water for certain round it');
  assert.ok(every(make(peak, parts(flat(-1500), flat(40, 2 * N)), { ...none, mends: m }), (h) => h === 40), 'where Mapterhorn has land it stands');
  assert.ok(every(make(at(9, 10, -56.7), parts(flat(-1500), 'sea'), { ...none, mends: m }), (h) => h < 0), 'and nowhere else');
});

test('a groove between two surveys in Mapterhorn\'s land is gone over along its line, and nowhere else (D2002)', () => {
  const t = at(10, -141, 61), [, x, y] = t, n = 2 ** 9, across = ((x >> 1) + 200 / 512) / n; assert.equal(x & 1, 0);
  // (A slope, with a groove 60 m deep and two cells wide; the seam from above the tile to three quarters down the half that is asked for.)
  const slope = (i: number) => 500 + 0.5 * i, land = field((i) => slope(i) - (i === 199 || i === 200 ? 60 : 0), 2 * N), down = (j: number) => ((y >> 1) + ((y & 1) * N + j) / 512) / n;
  const seams = new Float64Array([across, down(-90), across, down(192), 140]), as = (s: Float64Array) => make(t, parts(null, land), { ...none, mends: { ...NO_MENDS, seams: s } });
  const mended = as(seams), before = as(new Float64Array(0));
  assert.ok(every(before, (h, i) => h === Math.floor(slope(i) - (i === 199 || i === 200 ? 60 : 0) + 0.5)), 'without the seam the groove is there');
  assert.ok(every(mended, (h, i, j) => (j < 190 ? Math.abs(h - slope(i)) <= 0.51 : j < 194 || h === before[j * N + i])), 'over the line the slope goes on, below its end nothing is touched');
  // A step: from the one side's height to the other's in a straight way; and land far from any seam is the very same array.
  const step = bridged(field((i) => (i < 200 ? 100 : 300), 2 * N), new Float64Array([across, down(-90), across, down(600), 400]), 9, x >> 1, y >> 1), o = ((y & 1) * N + 100) * 512, row = Array.from({ length: 20 }, (_, i) => step[o + 190 + i]);
  assert.ok(row[0] === 100 && row[19] === 300 && row.every((h, i) => !i || (h >= row[i - 1] && h - row[i - 1] < 25)), row.join(' '));
  assert.equal(bridged(land, seams, 9, (x >> 1) + 2, y >> 1), land);
});

test('water that stands over the sea in Mapterhorn\'s own land is water, with its lower rim: level ground at the height named, no single cells of it (D2002)', () => {
  const t = at(10, -69.6, 47.9), k = key8(t); assert.deepEqual([t[1] & 1, t[2] & 1], [0, 0]);
  const lone = (i: number, j: number) => (i === 200 || i === 201) && (j === 100 || j === 101), land = field((i, j) => (j === 30 && i < 120 ? 0 : j === 31 && i < 120 ? 1.8 : i < 120 || lone(i, j) ? 3 : 3.6 + 0.5 * (i - 120)), 2 * N);
  const as = (plates: Map<number, number>) => make(t, parts(flat(5), land), { ...none, mends: { ...mends(-1, 0, [k]), plates } });
  const now = as(new Map([[k, 1 << 3]]));
  assert.ok(every(now, (h, i) => (i < 120 ? h < 0 : h >= 3)) && now[100 * N + 200] === 3);
  const there = (h: number, i: number, j: number) => (j === 30 && i < 120 ? h < 0 : h >= (j === 31 ? 2 : 3));
  assert.ok(every(as(new Map()), there), 'not named: land, as Mapterhorn has it');
  assert.ok(every(as(new Map([[k, 1 << 2]])), there), 'and at no other height');
});

test('where a survey has its sea a metre or two high, waves and all, what is no higher is water within the box named, level or not; low land outside it stays (D2002)', () => {
  const t = at(11, -13.7, 29.05), k = key8(t), n = 2 ** 11, box = (i0: number, j0: number, i1: number, j1: number, metres: number) => [(t[1] + i0 / N) / n, (t[2] + j0 / N) / n, (t[1] + i1 / N) / n, (t[2] + j1 / N) / n, metres];
  // (A coast that climbs from the left; before it the sea at 1 m, with waves up to 2 m.)
  const ground = (i: number, j: number) => (i < 100 ? 1 + ((i * 7 + j * 3) % 5) / 4 : 2.5 + (i - 100)), land = field((i, j) => ground(i & 255, j & 255), 2 * N);
  const as = (...seas: number[][]) => make(t, parts(flat(5), land), { ...none, mends: { ...mends(-1, 0, [k]), seas: Float64Array.from(seas.flat()) } });
  assert.ok(every(as(), (h, i, j) => h === Math.floor(ground(i, j) + 0.5)), 'no such place: land, as Mapterhorn has it');
  assert.ok(every(as(box(-500, -500, 500, 500, 2)), (h, i, j) => (i < 100 ? h < 0 && !even(h) : h === Math.floor(ground(i, j) + 0.5))), 'the sea is water for certain, the land stays');
  assert.ok(every(as(box(20, 40, 60, 90, 2)), (h, i, j) => (i >= 20 && i < 60 && j >= 40 && j < 90 ? h < 0 : h >= 1)), 'and only within the box, to the cell');
  assert.ok(every(as(box(-500, -500, 500, 500, 1)), (h, i, j) => (i < 100 && ground(i, j) <= 1 ? h < 0 : h >= 1)), 'nor higher than it says');
  assert.equal(seasOver(Float64Array.from(box(300, 0, 400, 200, 2)), ...t), null);
});

test('the far south\'s land is Mapterhorn\'s too, over into the old at 39.9° S; dry land below the sea stays a question for the coastline there', () => {
  const first = make([8, 76, 159], parts(flat(100), flat(400, 2 * N)));
  assert.ok(first[128] < 120 && first[12 * N + 128] > first[128] && first[12 * N + 128] < 400 && first[30 * N + 128] === 400, 'over its northern edge');
  assert.ok(first[128 * N] === 400 && first[128 * N + 255] === 400 && first[255 * N + 128] === 400, 'and no other');
  assert.ok(every(make([8, 76, 158], parts(flat(100))), (h) => h === 100));
  // The Gran Bajo de San Julián: 109 m below the sea in both, its rim a metre above it in the old one alone; then the sea, 0 m to the bit in Mapterhorn's.
  const t = at(8, -68.35, -49.58), old = field((i) => (i < 80 ? 12 : i < 160 ? -109 : i < 170 ? 1 : -40)), theirs = field((i) => (i % N < 80 ? 14 : i % N < 170 ? -108 : 0), 2 * N), out = make(t, parts(old, theirs));
  assert.ok(every(out, (h, i) => (i < 80 ? h === 14 : i < 160 ? h === -110 : i < 170 ? h < 0 && even(h) : h === -39)));
});

test('round a dry basin the ground crosses 0 m as ground, no dotted line of water; elsewhere it is water as it always was', () => {
  const t = at(9, 89.3, 42.7), listed = mends(-9, 0, [], [key8(t)]), old = field((i) => (i < 100 ? 20 : i < 103 ? 0.3 : i < 200 ? -60 : i < 240 ? 0 : -60)), coarse = () => flat(-60);
  assert.ok(byBasin(...t, listed) && !byBasin(...t, NO_MENDS) && !byBasin(7, 0, 0, mends(-9, 0, [], [0])));
  const by = make(t, parts(old, null, coarse), { ...none, mends: listed }), else_ = make(t, parts(old, null, coarse));
  assert.ok(every(by, (h, i, j) => (i < 100 ? h === 20 : i < 103 ? h === -2 : i < 200 || i >= 240 ? h === -60 : h < 0 && even(h) === ((i < 204 || i >= 236) && (j < 4 || j > N - 5)))), 'between the land and the lower land: ground; beside the lower land alone: not, but at the edge, where land may lie beyond');
  assert.ok(every(else_, (h, i) => (i >= 100 && i < 103 ? h < 0 && !even(h) : true)), 'elsewhere water');
  // Where no sea comes near, all that lies at 0 m is ground, however wide (the steppe by the Caspian).
  assert.ok(every(make(t, parts(old, null, coarse), { ...none, mends: mends(-9, 0, [], [key8(t)], [key8(t)]) }), (h, i) => h === (i < 100 ? 20 : i < 103 || (i >= 200 && i < 240) ? -2 : -60)));
  // The same between a tile's pixels: three metres above the sea beside four below it.
  assert.deepEqual([between(3, -4, 3, -4, 0.43, 0.5, true), between(3, -4, 3, -4, 0.43, 0.5)], [-4, -3]);
  assert.deepEqual([between(3, -5, 3, -5, 0.43, 0.5, true), between(3, -5, 3, -5, 0.43, 0.5)], [between(3, -5, 3, -5, 0.43, 0.5), between(3, -5, 3, -5, 0.43, 0.5, true)], 'water that is certain stays water');
});

test('Antarctica: land is what its outline says; Mapterhorn\'s height, else the shipped one\'s; the sea floor of the pole\'s own file', () => {
  const t = at(8, 100, -70), S = 256, west = (t[1] + 0.25) / S, east = (t[1] + 0.75) / S, top = (t[2] + 0.25) / S, low = (t[2] + 0.75) / S;
  const coast: SouthCoast = { edges: Float64Array.from([west, top, west, low, east, low, east, top]) }, d: EdgeData = { ...none, southSea: pole(-600), southLand: pole(55), southInner: pole(2800), coast };
  const inside = (i: number, j: number) => i >= 64 && i < 192 && j >= 64 && j < 192, land = landBy(coast, ...t);
  assert.ok(every(land, (v, i, j) => (v === 1) === inside(i, j)));
  const out = make(t, parts(null, field((i) => (i % N < 100 ? 0 : 900), 2 * N)), d);
  assert.ok(every(out, (h, i, j) => (inside(i, j) ? h === (i < 100 ? 55 : 900) : h === -599 || h === -601)));
  // Near the pole the inner file's.
  const far = at(8, 100, -84.99), whole = { edges: Float64Array.from([0, 0, 0, 1, 1, 1, 1, 0]) };
  const plateau = make(far, parts(null, flat(2000, 2 * N)), { ...d, coast: whole });
  assert.ok(plateau[0] < plateau[N * N - 1] && plateau[N * N - 1] > 2750, `${plateau[0]} to ${plateau[N * N - 1]} m`);
});

test('the mends: their depth by their weight, and no land where they say so', () => {
  const t = at(8, 100, 5), old = field((i) => (i < 128 ? 30 : 0));
  assert.ok(every(make(t, parts(old), { ...none, mends: mends(-401, 15) }), (h, i) => (i < 128 ? h === 30 : h === -401)));
  assert.ok(every(make(t, parts(old), { ...none, mends: mends(-401, 31) }), (h) => h === -401), 'land that is none goes');
  assert.ok(every(make(t, parts(flat(-101)), { ...none, mends: mends(-401, 0) }), (h) => h === -102), 'weight nought: the tile\'s own (even: the old tile has it below the sea)');
  // The old heights' dip beside steep land (-1.3 m) over a sea 182 m deep is water, a polder by a shallow one is a question still, and so is all round the dry basins.
  const dip = field((i) => (i < 128 ? 14 : i < 131 ? -1.3 : 0)), by = (depth: number, low: number[] = []) => make(t, parts(dip), { ...none, mends: mends(depth, 15, [], low) });
  assert.ok(every(by(-182), (h, i) => (i < 128 ? h === 14 : h < -170 && !even(h))));
  assert.ok(every(by(-20), (h, i) => (i < 128 ? h === 14 : even(h) === i < 131)));
  assert.ok(every(by(-182, [key8(t)]), (h, i, j) => (i < 128 ? h === 14 : i < 131 ? even(h) : i < 132 || (i < 135 && (j < 4 || j > N - 5)) ? h === -2 : !even(h))), 'and the rim of the lower ground (D2002)');
});

test('every coarser tile the composer asks for is named beforehand', () => {
  for (const z of [8, 9, 10, 11, 12]) for (const [lon, lat] of [[179.99, -17], [-179.99, -17], [178, -17], [-178, 10], [100, 5], [100.2, 5.1], [-36.5, -54.4], [0.01, 0.01], [-0.01, -0.01], [12, 60.2]]) {
    const t = at(z, lon, lat), named = new Set(coarseOf(...t).map((k) => k.join('/'))), asked = new Set<string>();
    make(t, parts(flat(0), flat(0, 2 * N), (...k) => { asked.add(k.join('/')); return flat(-100); }), { ...none, northSea: pole(-5) });
    for (const k of asked) assert.ok(named.has(k), `${t.join('/')} asks for ${k}`);
    assert.ok(z === 8 ? named.size <= 6 : asked.size > 0 && named.size <= 13, `${t.join('/')}: ${named.size} named, ${asked.size} asked for`);
  }
  assert.deepEqual(coarseOf(...at(9, 15, 78)), [], 'none where the old tiles have no say');
});

test('between the pixels water counts as 0 m beside land, and the sea keeps its depth; close in the shore lies at 0 m', () => {
  assert.equal(between(100, 200, 300, 400, 0.5, 0.5), 250);
  assert.equal(between(100, -4001, 100, -4001, 0.5, 0.5), 50, 'land beside deep water: as when the sea was 0 m there');
  assert.equal(between(1, -4001, 1, -4001, 0.9, 0.5), -4001, 'mostly water: the depth of the water');
  assert.equal(between(-4, -4, -4, -4, 0.3, 0.3), -4, 'low land stays a question');
  assert.equal(between(-4, -4, -31, -31, 0.5, 0.25), -12, 'more low land than water: a question still');
  assert.ok(even(between(-4, -4, -31, -31, 0.5, 0.1)));
  const w = 9, g = new Int16Array(w * w).fill(-1001);
  for (let j = 0; j < w; j++) { g[j * w] = 40; g[j * w + 8] = -500; }
  shoal(g, w, w);
  assert.deepEqual(Array.from(g.subarray(4 * w, 5 * w)), [40, -103, -649, -1001, -1001, -1001, -1001, -1001, -500]);
  const low = Int16Array.from([5, -6, -6, 5, -6, -6, 5, -6, -6]), was = low.slice();
  shoal(low, 3, 3);
  assert.deepEqual(low, was, 'what may be low land is left as it is');
});

test('for the light the texture\'s heights say how near a shore is, in what they stand above the depth; low land and coarser numbers say nothing', () => {
  // (Water east of a coast, and round a single cell of land; what the texture says above the depth along a row.)
  const W = 40, H = 31, q = 0.75, row = (depth: number, cell?: number, speck = false) => {
    const d = new Int16Array(W * H).fill(depth), level = new Float32Array(W * H), from = 15 * W + 10;
    if (speck) d[from - 1] = 7; else for (let o = 0; o < d.length; o++) if (o % W < 10) d[o] = 7;
    level.set(d); markShores(level, d, W, H, cell);
    return Array.from(level.subarray(from, from + 16), (h) => h - depth);
  };
  const says = (a: number[], b: number[], why?: string) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 0.02), `${why}: ${a}`);
  const reach = (cells: number, fade: number) => Array.from({ length: 16 }, (_, k) => q * Math.max(0, Math.min(1, (cells - 1 - k) / fade)));
  says(row(-31), reach(12, 5), 'all of it for seven cells, then less from cell to cell');
  says(row(-31, 130), row(-31), 'over as many cells where they are wider');
  says(row(-31, 19), reach(24, 10), 'over twice as many of half the size');
  says(row(-7001), row(-31), 'at any depth');
  says(row(-31, 38, true), reach(7.1, 5), 'round a speck of land not as far');
  assert.deepEqual(row(-32), Array(16).fill(0), 'what may be low land');
  assert.ok([-1, -31, -511, -7001].every((v) => row(v).every((h) => Math.floor(v + h) === v)), 'the depth is the whole number below');
  const held = Float32Array.from([12, -30, -30.25, -30.4, -700.25, -700.6, -1500.3]);
  coarseMarks(held);
  assert.deepEqual([...held], [12, -30, -30.25, -30.5, -700.5, -701, -1501], 'as half floats hold them, never the next depth');
});

test('a finished grid is looked through by blocks, and every shore is found wherever it lies in them', () => {
  // (Against the rules said cell by cell: a coast across many blocks, specks of land on their corners and edges, low land.)
  const W = 150, H = 110, d = new Int16Array(W * H).fill(-1001), at = (i: number, j: number) => j * W + i;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (i + 14 * Math.sin(j / 17) < 22) d[at(i, j)] = 300;
  for (const [i, j] of [[63, 31], [64, 64], [96, 33], [95, 95], [149, 0], [149, 109], [120, 50]]) d[at(i, j)] = 5;
  for (let i = 78; i < 90; i++) d[at(i, 63)] = -40;
  const land = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < H && d[at(i, j)] >= 1, reach = new Float64Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (land(i, j)) { let n = 0; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (land(i + x, j + y)) n++; reach[at(i, j)] = Math.round(5 * (7 + 5 * Math.min(1, n / 42.25))); }
  const whole = d.slice(), parts = d.slice(), blocks = blocksOf(parts, W, H), level = Float32Array.from(d);
  shoal(whole, W, H);
  for (let j = 0; j < H; j += 16) shoal(parts, W, H, j, j + 16, blocks);
  markShores(level, d, W, H);
  assert.deepEqual(parts, whole, 'a part at a time');
  let by = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let near = 3, left = 0;
    for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) if (land(i + x, j + y)) { const far = Math.max(Math.abs(x), Math.abs(y)); near = Math.min(near, far); left = Math.max(left, reach[at(i + x, j + y)] - 5 * far - 2 * Math.min(Math.abs(x), Math.abs(y))); }
    const h = d[at(i, j)], sea = h === -1001;
    assert.equal(whole[at(i, j)], sea ? [h, -103, -649, h][near] : h, `the depth at ${i}, ${j}`);
    assert.ok(Math.abs(level[at(i, j)] - h - (sea ? 0.75 * Math.min(1, left / 25) : 0)) < 1e-3, `the mark at ${i}, ${j}`);
    if (sea && left > 0) by++;
  }
  assert.ok(by > 1500 && by < 6000, `${by} cells by a shore`);
});

test('beyond the tiles\' last row: the sea floor in the north, the ice in the south; not had without the files', () => {
  const lon = [-3, -1, 0, 1, 2, 3], sin = lon.map(Math.sin), cos = lon.map(Math.cos), out = new Int16Array(6);
  beyondRow({ ...none, northSea: pole(-4200) }, 87, sin, cos, out, 0);
  assert.ok(out.every((h) => h === -4199 || h === -4201));
  beyondRow({ ...none, southInner: pole(2830) }, -89.5, sin, cos, out, 0);
  assert.ok(out.every((h) => h === 2830));
  beyondRow(none, -89.5, sin, cos, out, 0);
  assert.ok(out.every((h) => h === MISSING));
});

const read = async (f: string) => decodeTerrain(readFileSync(new URL(f, import.meta.url)), (z) => inflateSync(z, { maxOutputLength: 1 << 28 }));

test('three real tiles as the reference has them: the mouths of the Ganges at 90° E, South Georgia, McMurdo', async () => {
  const bin = (n: string) => read(`../data/terrain/${n}.bin`);
  const all: EdgeData = { mends: readSeaMends(await bin('sea-mends')), northSea: null, southSea: await bin('pole-s-sea'), southLand: await bin('pole-s-land'), southInner: null, coast: southCoast(JSON.parse(readFileSync(new URL('../data/natural-earth/ne-10m.json', import.meta.url), 'utf8'))) };
  const m = all.mends!;
  assert.deepEqual([m.depth.length / 100, m.islands.size, m.low.size, m.inland.size, m.lands.length], [44743, 1869, 526, 350, 1]);
  assert.ok([...m.inland].every((t) => m.low.has(t)));
  assert.ok(m.depth.every((d) => d < 0 && d > -7000) && m.weight.every((w) => w < 32) && m.index.filter((b) => b >= 0).length === 44743);
  // (The Saint Lawrence's mouth stands 3 m high in Mapterhorn; the seam runs along Alaska's border, 141 to 130° W, 70 to 55.9° N, and is gone over by 140 m to either side, one strip by 400; the last piece is a false needle of land off Cacouna.)
  assert.equal(m.plates.size, 14); assert.equal(m.plates.get(89 * 256 + 78), (1 << 1) | (1 << 3)); assert.ok([...m.plates.keys()].every((t) => m.islands.has(t)));
  assert.equal(m.seams.length, 5 * 108);
  // (Surveys whose sea stands a metre or more too high: the Canaries' at 2 m; none lies over the Netherlands, the Ganges' mouths or the Mississippi's.)
  const seaAt = (lon: number, lat: number) => { const [x, y] = tileXY(lon, lat, 0), q = m.seas; let v = 0; for (let o = 0; o < q.length; o += 5) if (x > q[o] && x < q[o + 2] && y > q[o + 1] && y < q[o + 3]) v = Math.max(v, q[o + 4]); return v; };
  assert.ok(m.seas.length === 5 * 43 && seaAt(-13.65, 29.04) === 2 && seaAt(-122.9, 48.5) === 2 && seaAt(-131.5, 52.6) === 2);
  assert.deepEqual([seaAt(4.8, 52.5), seaAt(90, 22), seaAt(-89.5, 29.5), seaAt(-122.45, 48.4)], [0, 0, 0, 0]);
  const needle = [...m.seams.subarray(5 * 107)], cacouna = [...tileXY(-69.5229, 47.9936, 0), ...tileXY(-69.5177, 47.9444, 0)];
  assert.ok(needle[4] === 350 && cacouna.every((c, q) => Math.abs(needle[q] - c) < 1e-6), needle.join(' '));
  for (let q = 0; q < 5 * 107; q += 5) {
    const [x0, y0, x1, y1, far] = m.seams.subarray(q, q + 5);
    for (const [x, y] of [[x0, y0], [x1, y1]]) assert.ok(x > 38.9 / 360 && x < 50.1 / 360 && y > tileXY(0, 70, 0)[1] && y < tileXY(0, 55.9, 0)[1], `${x}, ${y}`);
    assert.ok(far === 140 || (far === 400 && q === 5 * 106));
  }
  const places: Array<[string, [number, number, number], Array<[number, number, number]>]> = [
    ['bengal', [9, 384, 223], [[9, 384, 223], [8, 191, 111], [8, 191, 112], [8, 192, 111], [8, 192, 112]]],
    ['south-georgia', [9, 204, 348], [[9, 204, 348], [8, 101, 173], [8, 101, 174], [8, 102, 173], [8, 102, 174]]],
    ['mcmurdo', [9, 493, 438], []],
  ];
  for (const [name, t, tiles] of places) {
    const g = await read(`./fixtures/edge-tile-${name}.bin`), size = N * N, cut = (k: number) => g.data.subarray(k * size, (k + 1) * size), of = new Map(tiles.map((k, i) => [k.join('/'), cut(i)]));
    let parent: Float32Array | null = null;
    if (trueLand(...t, m)) { const q = cut(tiles.length); parent = field((i, j) => (i >> 8 === (t[1] & 1) && j >> 8 === (t[2] & 1) ? q[(j & 255) * N + (i & 255)] : 0), 2 * N); }
    const answer = cut(tiles.length + (parent ? 1 : 0)), out = make(t, { old: of.get(t.join('/')) ?? null, parent, coarse: (...k) => of.get(k.join('/')) ?? null }, all);
    let off = 0, most = 0;
    for (let o = 0; o < size; o++) if (out[o] !== answer[o]) { off++; most = Math.max(most, Math.abs(out[o] - answer[o])); }
    assert.ok(off <= size * 0.0002 && most <= 2, `${name}: ${off} cells differ, by ${most} m at most`);
  }
});
