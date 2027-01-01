// Land from the real Earth, the open sea (Map Studio, D4069): a planet's trenches and ridges where they lie in the open
// sea, a real line laid along a planet's line the right way round, and no land laid by a piece of the open sea.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirOf, lonLatOf, type V3 } from '../src/planet/detail/cube.ts';
import { EARTH_KM, earthOf, frameAt, kmBetween, laid, sunk, SUNK_M, toPlane, FACTOR_N, OWN_N } from '../src/planet/real-land/pieces.ts';
import { packRecipe, unpackRecipe } from '../src/planet/real-land/kept.ts';
import { ballLine, beside, lineAt, lineKm } from '../src/planet/real-land/ranges.ts';
import { REAL_SEA_LINES, SEA, SEA_ALONG_KM, seaPieceAt, seaRunsOf } from '../src/planet/real-land/seafloor.ts';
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
  // (A trench's stub gets no real trench: a ridge as short does get its floor.)
  const short = seaRunsOf(linesOf([{ kind: LINE.trench, side: 1, rate: 80, pts: along(60, 0, 65, 0) }, { kind: LINE.ridge, side: 0, rate: 80, pts: along(60, 20, 65, 20) }]), EARTH_KM, () => true);
  assert.deepEqual(short.map((r) => r.kind), [SEA.ridge]);
  assert.equal(runs[1].spots.length, Math.ceil(lineKm(runs[1].line) / SEA_ALONG_KM));
  assert.ok(runs[1].spots.every((km, i) => km > runs[1].from && km < runs[1].to && (i === 0 || km > runs[1].spots[i - 1])));
});

test('a real line laid along a planet\'s line: its way the planet\'s way, its left the planet\'s left, either way along it', () => {
  const line = ballLine(along(20, 10, 50, 35).map(([lon, lat]) => dirOf(lon, lat)), EARTH_KM), real = ballLine(REAL_SEA_LINES[0][4].map(([lon, lat]) => dirOf(lon, lat)), EARTH_KM);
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
