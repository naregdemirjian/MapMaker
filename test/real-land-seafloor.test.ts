// Land from the real Earth, the open sea (Map Studio, D4069): a planet's trenches and ridges where they lie in the open
// sea, a real line laid along a planet's line the right way round, and no land laid by a piece of the open sea.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirOf, lonLatOf, type V3 } from '../src/planet/detail/cube.ts';
import { EARTH_KM, earthOf, frameAt, kmBetween, laid, sunk, SUNK_M, toPlane, FACTOR_N, OWN_N } from '../src/planet/real-land/pieces.ts';
import { packRecipe, unpackRecipe } from '../src/planet/real-land/kept.ts';
import { ballLine, beside, lineAt, lineKm } from '../src/planet/real-land/ranges.ts';
import { chained, chainRunsOf, gashAt, gashCells, gashesOf, REAL_SEA_LINES, SEA, SEA_ALONG_KM, seaPieceAt, seaRunsOf, strongLines, systemsOf, turnAt, CHAIN_LEAST_KM, GASH_M, TRENCH_LEAST_KM, TRENCH_LEAST_RATE, RIDGE_LEAST_KM } from '../src/planet/real-land/seafloor.ts';
import { POINT } from '../src/planet/tectonics/features.ts';
import { LINE } from '../src/planet/tectonics/features.ts';
import type { PlanetCauses } from '../src/planet/real-land/causes.ts';

const along = (lon0: number, lat0: number, lon1: number, lat1: number, n = 24): Array<[number, number]> => Array.from({ length: n + 1 }, (_, i) => [lon0 + ((lon1 - lon0) * i) / n, lat0 + ((lat1 - lat0) * i) / n]);
const linesOf = (list: Array<{ kind: number; side: number; rate: number; pts: Array<[number, number]> }>): PlanetCauses => {
  const start = [0], xyz: number[] = [];
  for (const l of list) { for (const [lon, lat] of l.pts) xyz.push(...dirOf(lon, lat)); start.push(xyz.length / 3); }
  return { lineStart: Int32Array.from(start), lineXyz: Float32Array.from(xyz), lineKind: Uint8Array.from(list.map((l) => l.kind)), lineRate: Float32Array.from(list.map((l) => l.rate)), lineSide: Int8Array.from(list.map((l) => l.side)) };
};

test('a planet\'s trenches and ridges in the open sea: only where the sea is open, trenches first, in as few pieces as reach it', () => {
  const causes = linesOf([{ kind: LINE.ridge, side: 0, rate: 120, pts: along(-40, -30, -40, 30) }, { kind: LINE.trench, side: 1, rate: 80, pts: along(60, 0, 100, 0) }, { kind: LINE.collision, side: 1, rate: 40, pts: along(0, 50, 30, 50) }]);
  // (The open sea: everywhere west of 80° east.)
  const runs = seaRunsOf(causes, EARTH_KM, (p) => lonLatOf(p as V3)[0] < 80);
  assert.equal(runs.length, 2, 'the ridge and the trench; a collision is no line of the sea floor');
  assert.equal(runs[0].kind, SEA.trench);
  assert.equal(runs[0].side, 1);
  assert.ok(Math.abs(runs[0].to - runs[0].from - 2200) < 120, `the trench only as far as the open sea goes (${Math.round(runs[0].to - runs[0].from)} km of 4,400)`);
  assert.equal(runs[1].kind, SEA.ridge);
  // (D4071: which lines get a real one at all goes by the size of their cause, `strongLines`; here only where along a line. A gap of up to 100 km is closed, a stretch under 300 km is none.)
  const gap = seaRunsOf(linesOf([{ kind: LINE.trench, side: 1, rate: 80, pts: along(60, 0, 80, 0) }]), EARTH_KM, (p) => { const lon = lonLatOf(p as V3)[0]; return lon < 69.6 || lon > 70.2 ? lon < 77 || lon > 79.5 : false; });
  assert.equal(gap.length, 1, 'a gap of 70 km is closed; the 50 km beyond a gap of 280 km are no stretch');
  assert.ok(Math.abs(gap[0].to - gap[0].from - 1890) < 120, `${Math.round(gap[0].to - gap[0].from)} km`);
  assert.equal(seaRunsOf(causes, EARTH_KM, (_p, _d, l) => l === 0).length, 1, 'asked by the line\'s number too');
  assert.equal(runs[1].spots.length, Math.ceil(lineKm(runs[1].line) / SEA_ALONG_KM));
  assert.ok(runs[1].spots.every((km, i) => km > runs[1].from && km < runs[1].to && (i === 0 || km > runs[1].spots[i - 1])));
});

test('a real line laid along a planet\'s line: its way the planet\'s way, its left the planet\'s left, either way along it', () => {
  const line = ballLine(along(20, 10, 50, 35).map(([lon, lat]) => dirOf(lon, lat)), EARTH_KM), real = ballLine(REAL_SEA_LINES.find((l) => l[0] === 'the Tonga and Kermadec Trenches')![4].map(([lon, lat]) => dirOf(lon, lat)), EARTH_KM);
  for (const back of [false, true]) {
    const km = 900, realKm = 700, pc = seaPieceAt(line, km, EARTH_KM, real, realKm, back), l = laid({ at: pc.at, from: pc.from, turn: pc.turn, mirror: pc.mirror }, EARTH_KM);
    const p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0], e = new Float64Array(3), xy = new Float64Array(2), f = frameAt(...pc.at);
    // Its middle: the real line's place.
    lineAt(real, realKm, q);
    assert.ok(kmBetween(pc.from, lonLatOf(q) as [number, number], EARTH_KM) < 1);
    // A place 200 km on along the planet's line lies 200 km on (or back) along the real one.
    lineAt(line, km + 200, p);
    toPlane(f, EARTH_KM, p[0], p[1], p[2], xy); earthOf(l, xy[0], xy[1], e);
    lineAt(real, realKm + (back ? -200 : 200), q);
    assert.ok(kmBetween(lonLatOf([e[0], e[1], e[2]]) as [number, number], lonLatOf(q) as [number, number], EARTH_KM) < 45, `along the line (${back ? 'the other way' : 'its own way'})`);
    // A place 150 km to the planet's line's left lies to the real line's left as it is gone along.
    lineAt(line, km, p, d); beside(p, d, 1, 150, EARTH_KM, q);
    toPlane(f, EARTH_KM, q[0], q[1], q[2], xy); earthOf(l, xy[0], xy[1], e);
    lineAt(real, realKm, p, d); beside(p, d, back ? -1 : 1, 150, EARTH_KM, q);
    assert.ok(kmBetween(lonLatOf([e[0], e[1], e[2]]) as [number, number], lonLatOf(q) as [number, number], EARTH_KM) < 30, 'its left stays its left');
  }
});

test('a piece of the open sea lays no land: an island is laid as a bank under water, the deep floor as it is; and the recipe keeps which pieces are such', () => {
  assert.equal(sunk(-4000), -4000);
  assert.equal(sunk(-SUNK_M), -SUNK_M);
  for (const v of [-150, -1, 0, 5, 300, 2500, 8000]) assert.ok(sunk(v) < -3 && sunk(v) >= -SUNK_M, `${v} m lies under the sea (${sunk(v).toFixed(0)} m)`);
  assert.ok(sunk(2500) > sunk(300) && sunk(300) > sunk(0), 'the higher the island, the shallower its bank: its form is kept');
  const piece = (isSunk: boolean) => ({ at: [10, 20] as [number, number], from: [30, 40] as [number, number], turn: 0.5, mirror: false, ...(isSunk ? { sunk: true } : {}), own: new Uint8Array(OWN_N * OWN_N).fill(200), land: new Float32Array(FACTOR_N * FACTOR_N).fill(1), sea: new Float32Array(FACTOR_N * FACTOR_N).fill(0.9) });
  const back = unpackRecipe(packRecipe({ radiusKm: EARTH_KM, pieces: [piece(false), piece(true)] }));
  assert.equal(back.pieces[0].sunk, undefined);
  assert.equal(back.pieces[1].sunk, true);
  assert.ok(Math.abs(back.pieces[1].sea[7] - 0.9) < 1e-3 && back.pieces[1].turn === 0.5);
});

test('a trench by the size of its cause (D4071): lines joined end to end are one system; a real trench only along a long and fast one, a real ridge only along a long one', () => {
  // Two trenches end to start (the plate above on the same hand), one far off and short, one long and slow; a long ridge in two parts and a short one.
  const causes = linesOf([
    { kind: LINE.trench, side: 1, rate: 60, pts: along(0, 0, 6, 0) }, { kind: LINE.trench, side: 1, rate: 40, pts: along(6.5, 0, 12, 0) },
    { kind: LINE.trench, side: 1, rate: 90, pts: along(60, 30, 65, 30) }, { kind: LINE.trench, side: -1, rate: 10, pts: along(-100, -20, -70, -20) },
    { kind: LINE.ridge, side: 0, rate: 30, pts: along(100, -40, 108, -40) }, { kind: LINE.ridge, side: 0, rate: 50, pts: along(109, -40, 120, -40) }, { kind: LINE.ridge, side: 0, rate: 50, pts: along(150, 10, 158, 10) },
    // (Its end by the first trench's start, but the plate above on the other hand going through: another system.)
    { kind: LINE.trench, side: 1, rate: 80, pts: along(0, -0.5, -5, -0.5) },
  ]);
  const t = systemsOf(causes, EARTH_KM, LINE.trench), strong = strongLines(causes, EARTH_KM);
  assert.ok(Math.abs(t.km[0] - 1279) < 30 && t.km[0] === t.km[1], `the two are one system of some 1,280 km (${Math.round(t.km[0])})`);
  assert.ok(t.rate[0] > 49 && t.rate[0] < 51, `its rate the mean along it (${t.rate[0].toFixed(1)})`);
  assert.ok(t.km[7] < 600, 'a trench that turns the other way round is not joined on');
  assert.ok(TRENCH_LEAST_KM === 1000 && TRENCH_LEAST_RATE === 40 && RIDGE_LEAST_KM === 1500);
  assert.deepEqual([...strong], [1, 1, 0, 0, 1, 1, 0, 0], 'the long fast system; not the short fast one, not the long slow one; the long ridge, not the short');
});

test('the Earth\'s gashes (D4071): floor far below the deep floor round it; the foot of a shelf\'s slope is none, nor a hollow in a shallow sea', () => {
  // A ball of 512 × 256 cells (78 km): deep floor at 4,500 m; a trench 2 cells wide at 7,500 m; a shelf sea at 100 m with a slope down; a hollow of 1,500 m in it.
  const w = 512, h = 256, z = new Float32Array(w * h).fill(-4500), at = (lon: number, lat: number) => Math.floor((90 - lat) / (180 / h)) * w + Math.floor((lon + 180) / (360 / w));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const lon = (i + 0.5) * (360 / w) - 180, lat = 90 - (j + 0.5) * (180 / h); if (lon > 100 && lon < 160 && Math.abs(lat) < 30) z[j * w + i] = lon < 104 ? -100 - ((104 - lon) / 4) * 4400 : -100; if (Math.abs(lon) < 0.8 && Math.abs(lat) < 20) z[j * w + i] = -7500; }
  z[at(130, 0)] = -1500;
  const is = gashCells(z, w, h, (Math.PI * EARTH_KM) / h);
  assert.equal(is[at(0.2, 5)], 1, 'the trench');
  assert.equal(is[at(3, 5)], 0, 'not the floor beside it');
  assert.equal(is[at(100.5, 0)], 0, 'not the foot of the slope');
  assert.equal(is[at(130, 0)], 0, 'not a hollow in a shallow sea');
  assert.ok(GASH_M >= 1000);
  const g = gashesOf((lon, lat) => (Math.abs(lon) < 0.8 && Math.abs(lat) < 20 ? -7500 : -4500), 512);
  assert.ok(gashAt(g, dirOf(0.2, 5)) && gashAt(g, dirOf(1.2, 5)), 'a cell more all round');
  assert.ok(!gashAt(g, dirOf(4, 5)) && !gashAt(g, dirOf(0.2, 40)));
});

test('a system\'s trenches are one line for the builder (D4071): end to end, the one that runs the other way turned, the plate above on one hand all along', () => {
  const causes = linesOf([
    { kind: LINE.trench, side: 1, rate: 60, pts: along(0, 0, 6, 0) },
    // (Its end by the first one's end, the plate above on its other hand: the same trench, listed the other way.)
    { kind: LINE.trench, side: -1, rate: 40, pts: along(12, 0, 6.5, 0) },
    { kind: LINE.ridge, side: 0, rate: 30, pts: along(100, -40, 108, -40) },
  ]);
  const one = chained(causes, EARTH_KM);
  assert.equal(one.lineStart.length - 1, 2, 'the two trenches one line; the ridge as it was');
  const t = [...one.lineKind].indexOf(LINE.trench), pts: Array<[number, number]> = [];
  for (let i = one.lineStart[t]; i < one.lineStart[t + 1]; i++) pts.push(lonLatOf([one.lineXyz[3 * i], one.lineXyz[3 * i + 1], one.lineXyz[3 * i + 2]]) as [number, number]);
  assert.ok(Math.abs(pts[0][0]) < 0.01 && Math.abs(pts[pts.length - 1][0] - 12) < 0.01, 'from the first one\'s start to the second one\'s far end');
  assert.ok(pts.every((q, i) => i === 0 || q[0] > pts[i - 1][0] - 1e-6), 'one way all along');
  assert.equal(one.lineSide[t], 1);
  assert.ok(Math.abs(one.lineRate[t] - 50.4) < 1, `its rate the mean along it (${one.lineRate[t].toFixed(1)})`);
  assert.deepEqual([...strongLines(one, EARTH_KM)].sort(), [0, 1], 'the one trench a strong one; the short ridge not');
});

test('a planet\'s hot spots\' chains (D4071): a plume\'s volcanoes from the youngest on; only a long one in the open sea; not on past a jump', () => {
  // Plume 0: 2,200 km along the equator, a volcano every 110 km. Plume 1: 550 km. Plume 2: 1,100 km, a jump of 2,200 km, 1,100 km more.
  const pts: number[] = [], kind: number[] = [], age: number[] = [], plume: number[] = [];
  const add = (k: number, lon: number, lat: number, a: number) => { pts.push(...dirOf(lon, lat)); kind.push(POINT.lesser); age.push(a); plume.push(k); };
  for (let i = 20; i >= 0; i--) add(0, i, 0, i);
  for (let i = 0; i <= 5; i++) add(1, i, 30, i);
  for (let i = 0; i <= 10; i++) add(2, i, -30, i);
  for (let i = 0; i <= 10; i++) add(2, 30 + i, -30, 11 + i);
  const causes = { ...linesOf([]), pointXyz: Float32Array.from(pts), pointKind: Uint8Array.from(kind), pointAge: Float32Array.from(age), pointPlume: Int16Array.from(plume) };
  const runs = chainRunsOf(causes, EARTH_KM, () => true);
  assert.equal(runs.length, 1, 'the long chain alone');
  assert.equal(runs[0].kind, SEA.chain);
  assert.ok(runs[0].to - runs[0].from >= CHAIN_LEAST_KM && Math.abs(runs[0].to - runs[0].from - 2224) < 120, `${Math.round(runs[0].to - runs[0].from)} km`);
  const p: V3 = [0, 0, 0];
  lineAt(runs[0].line, 0, p);
  assert.ok(Math.abs(lonLatOf(p)[0]) < 0.5, 'from its youngest volcano');
  assert.equal(chainRunsOf(causes, EARTH_KM, (q) => lonLatOf(q as V3)[0] < 9).length, 0, 'not where under 1,500 km of it lie in the open sea');
  assert.equal(chainRunsOf(linesOf([]), EARTH_KM, () => true).length, 0, 'a planet whose hot spots are not known has none');
});

test('how a line turns at a place (D4071): none along a great circle, to the left along a circle gone round anticlockwise', () => {
  assert.ok(Math.abs(turnAt(ballLine(along(0, 0, 30, 0).map(([lon, lat]) => dirOf(lon, lat)), EARTH_KM), 1500, EARTH_KM)) < 0.01);
  // A circle of 8° round 0, 0, anticlockwise seen from above (east, north, west): 400 km along it is 400 / 890 of a radian.
  const ring = ballLine(Array.from({ length: 40 }, (_, i) => dirOf(8 * Math.cos((i * Math.PI) / 40), 8 * Math.sin((i * Math.PI) / 40))), EARTH_KM);
  const t = turnAt(ring, lineKm(ring) / 2, EARTH_KM);
  assert.ok(t > 0.2 && t < 0.3, `to the left (${t.toFixed(2)})`);
});
