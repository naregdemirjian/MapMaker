// Land from the real Earth, mountains as ranges (Map Studio, D4045): the lines of a planet a range belongs on, the real
// ranges laid along them (the right way round, the high side on the planet's high side), and the choice with them.
import { test } from 'node:test';
import { definitionOf, newDefinition } from '../src/planet/model/definition.ts';
import { reliefKey, reliefKeysKept } from '../src/ui/planet-relief.ts';
import { landKeyPart, REAL_LAND_VERSION, REAL_LAND_VERSIONS_KEPT } from '../src/ui/real-land.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeTerrain, type ElevationGrid } from '../src/terrain/grid.ts';
import { dirOf, lonLatOf } from '../src/planet/detail/cube.ts';
import { frameAt, kmBetween, laid, earthOf, toPlane, EARTH_KM } from '../src/planet/real-land/pieces.ts';
import { gridRaster } from '../src/planet/real-land/lay.ts';
import { choosePieces, libraryOf } from '../src/planet/real-land/choose.ts';
import { shapeOfGrid } from '../src/planet/real-land/describe.ts';
import { RANGE, REAL_RANGES, beside, lineAt, lineKm, realRanges } from '../src/planet/real-land/ranges.ts';
import { causesOf, rangeLinesOf, COAST_KM, type PlanetCauses } from '../src/planet/real-land/causes.ts';
import { middleOf, pieceOf, runsFor, spotsAlong } from '../src/planet/real-land/guide.ts';
import { LINE } from '../src/planet/tectonics/features.ts';

type V3 = [number, number, number];
/** Plate lines as a planet's features give them, from lists of longitude and latitude. */
const linesOf = (list: Array<{ kind: number; side: number; pts: Array<[number, number]> }>): PlanetCauses => {
  const start = [0], xyz: number[] = [];
  for (const l of list) { for (const [lon, lat] of l.pts) xyz.push(...dirOf(lon, lat)); start.push(xyz.length / 3); }
  return { lineStart: Int32Array.from(start), lineXyz: Float32Array.from(xyz), lineKind: Uint8Array.from(list.map((l) => l.kind)), lineRate: Float32Array.from(list.map(() => 60)), lineSide: Int8Array.from(list.map((l) => l.side)) };
};
const along = (lon0: number, lat0: number, lon1: number, lat1: number, n = 24): Array<[number, number]> => Array.from({ length: n + 1 }, (_, i) => [lon0 + ((lon1 - lon0) * i) / n, lat0 + ((lat1 - lat0) * i) / n]);
/** A planet: a land from 0 to 60° east and 30° south to 30° north, 300 m high, with higher ground north of the equator between 15 and 55° east; a deep sea round it. */
const planetGrid = (): ElevationGrid => {
  const W = 1024, H = 512, data = new Int16Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const lon = -180 + ((i + 0.5) * 360) / W, lat = 90 - ((j + 0.5) * 180) / H, land = lon >= 0 && lon <= 60 && Math.abs(lat) <= 30;
    data[j * W + i] = land ? (lon >= 15 && lon <= 55 && lat > 0 && lat < 10 ? 1500 : 300) : -4000;
  }
  return { width: W, height: H, step: 1, data };
};
const earthGrid = async (): Promise<ElevationGrid> => {
  const whole = await decodeTerrain(new Uint8Array(readFileSync(new URL('../data/terrain/earth-4096.bin', import.meta.url))), (z) => new Uint8Array(inflateSync(z)));
  const earth: ElevationGrid = { width: 1024, height: 512, step: whole.step, data: new Int16Array(1024 * 512) };
  for (let j = 0; j < 512; j++) for (let i = 0; i < 1024; i++) { let s = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += whole.data[(4 * j + b) * 4096 + 4 * i + a]; earth.data[j * 1024 + i] = Math.round(s / 16); }
  return earth;
};

test('where a planet\'s history gives a reason for a range: a trench by a coast, a collision on land; none at a trench far out at sea', () => {
  const shape = shapeOfGrid(planetGrid(), 6371);
  // A trench 440 km west of the west coast, going north (the plate above it on its right); one far out at sea; a collision along the equator, going east.
  const causes = linesOf([
    { kind: LINE.trench, side: -1, pts: along(-4, -25, -4, 25) },
    { kind: LINE.trench, side: -1, pts: along(-100, -25, -100, 25) },
    { kind: LINE.collision, side: 0, pts: along(20, 0, 50, 0) },
    { kind: LINE.ridge, side: 0, pts: along(-60, -25, -60, 25) },
  ]);
  const lines = rangeLinesOf(causes, shape);
  assert.equal(lines.length, 2, `${lines.length} lines`);
  const coast = lines.find((l) => l.kind === RANGE.coast)!, belt = lines.find((l) => l.kind === RANGE.collision)!;
  assert.ok(coast && belt);
  // The coast's line: the trench brought to 150 km off the coast, the high ground on the land's side.
  assert.ok(lineKm(coast.line) > 4000 && lineKm(coast.line) < 5700, `${lineKm(coast.line)} km`);
  const p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
  for (const km of [1000, lineKm(coast.line) / 2, lineKm(coast.line) - 1000]) {
    lineAt(coast.line, km, p, d);
    const [lon, lat] = lonLatOf(p), off = kmBetween([lon, lat], [0, lat], 6371);
    assert.ok(lon < 0 && Math.abs(off - COAST_KM) < 60, `${off.toFixed(0)} km off the coast`);
    beside(p, d, coast.side, 400, 6371, q);
    assert.ok(lonLatOf(q)[0] > 0, 'its high side is the land');
  }
  // The collision's: on the line, its high side the higher land's (the north).
  assert.ok(lineKm(belt.line) > 2500 && lineKm(belt.line) < 3500);
  lineAt(belt.line, lineKm(belt.line) / 2, p, d);
  assert.ok(Math.abs(lonLatOf(p)[1]) < 1);
  assert.notEqual(belt.side, 0);
  beside(p, d, belt.side, 300, 6371, q);
  assert.ok(lonLatOf(q)[1] > 1.5, 'its high side is the north');
  // What a planet's history is told as: today's crust of its cells, only where the history is on those cells.
  const cells = Float64Array.from([...dirOf(10, 0), ...dirOf(20, 0)]), told = causesOf(causes, { times: [0, 1, 2], kinds: Uint8Array.from([1, 1, 1, 2, 2, 1]), tags: Uint8Array.from([0, 1]) }, cells);
  assert.deepEqual([...told.cellKind!], [2, 1]);
  assert.deepEqual([...told.cellTags!], [0, 1]);
  assert.equal(causesOf(causes, { times: [0], kinds: new Uint8Array(5), tags: new Uint8Array(5) }, cells).cellKind, undefined);
  assert.equal(causesOf(causes, null, cells).cellTags, undefined);
});

test('a real range laid along a planet\'s line: it runs the line\'s way, its high side on the planet\'s high side, one piece carrying on where the last stopped', async () => {
  const earth = await earthGrid(), raster = gridRaster(earth), read = (v: ArrayLike<number>) => { const [lon, lat] = lonLatOf(v); const i = Math.min(1023, Math.max(0, Math.floor(((lon + 180) / 360) * 1024))), j = Math.min(511, Math.max(0, Math.floor(((90 - lat) / 180) * 512))); return earth.data[j * 1024 + i] * earth.step; };
  assert.ok(raster);
  const ranges = realRanges(read, EARTH_KM);
  assert.equal(ranges.length, REAL_RANGES.length);
  const andes = ranges.find((r) => r.name.includes('Andes'))!;
  assert.ok(andes && andes.kind === RANGE.coast && lineKm(andes.line) > 5000, 'the Andes are in the list, a coast\'s range');
  assert.ok(Math.max(...andes.crest) > 4000 && andes.shore > 50 && andes.shore < 250);
  // The planet's coast line of the test before.
  const shape = shapeOfGrid(planetGrid(), 6371), line = rangeLinesOf(linesOf([{ kind: LINE.trench, side: -1, pts: along(-4, -25, -4, 25) }]), shape)[0];
  const spots = spotsAlong(line.line), runs = runsFor(line, spots, 0, ranges);
  assert.ok(spots.length >= 5 && runs.length > 20, `${spots.length} places, ${runs.length} runs`);
  const p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0], e: V3 = [0, 0, 0], two = new Float64Array(2), spot = new Float64Array(3);
  let mirrored = 0, plain = 0;
  for (const run of [...runs.filter((r) => r.count === 3 && r.shore === undefined).slice(0, 60), ...runs.filter((r) => r.shore !== undefined).slice(0, 30)]) {
    const real = ranges[run.range];
    run.mirror ? mirrored++ : plain++;
    for (let k = 0; k < run.count; k++) {
      const piece = pieceOf(run, real, line, spots[k], spots[0], 6371), l = laid(piece, 6371);
      // (D4053: the piece's middle lies where the real belt's middle lies from its line.)
      assert.deepEqual(piece.at, middleOf(line, spots[k], 6371, run.offP));
      assert.ok(run.offP >= 0 && run.offP <= 450 && run.core[0] <= 0 && run.core[1] >= 400 && run.core[1] <= run.offP + 520);
      // A point of the planet's line, and one 200 km farther along it: on the Earth, on the real line's side of the piece, the same way along it.
      const real0 = run.start + run.travel * (spots[k] - spots[0]);
      for (const step of [-200, 0, 200]) {
        lineAt(line.line, spots[k] + step, p, d);
        toPlane(l.at, 6371, p[0], p[1], p[2], two); earthOf(l, two[0], two[1], spot);
        lineAt(real.line, real0 + run.travel * step, q);
        // (The real line lies `shift` and the real coast's own distance farther from the piece's middle: within that, the same place.)
        const off = kmBetween(lonLatOf(spot) as [number, number], lonLatOf(q) as [number, number], EARTH_KM);
        // (D4053: a real range without a high side lies with its axis in the middle of the planet's belt, that much from the planet's line.)
        assert.ok(off < Math.abs(run.shift) + Math.abs((run.shore ?? real.shore) - COAST_KM) + Math.abs(run.offP - run.offR) + 60, `${real.name}: ${off.toFixed(0)} km from the real line`);
        // The planet's high side there is the real range's high side.
        // (Of a range by a sea the planet's line lies off its coast, the real one behind it: so much farther in.)
        beside(p, d, line.side, 300 + (run.shore !== undefined ? COAST_KM - run.shore : 0), 6371, e);
        toPlane(l.at, 6371, e[0], e[1], e[2], two); earthOf(l, two[0], two[1], spot);
        lineAt(real.line, real0 + run.travel * step, q, d);
        const left: V3 = [q[1] * d[2] - q[2] * d[1], q[2] * d[0] - q[0] * d[2], q[0] * d[1] - q[1] * d[0]];
        const lean = (spot[0] - q[0]) * left[0] + (spot[1] - q[1]) * left[1] + (spot[2] - q[2]) * left[2];
        if (real.side) assert.ok(Math.sign(lean) === real.side, `${real.name}: the high side`);
        // (Of a range of another kind by a sea: its sea on the side of the planet's sea.)
        if (run.shore !== undefined && !step) {
          assert.ok(real.kind !== RANGE.coast && run.shore < 0 && run.shore >= -320);
          const end = run.start + run.travel * (spots[run.count - 1] - spots[0]), lo = Math.round(Math.min(run.start, end) / real.line.stepKm), hi = Math.round(Math.max(run.start, end) / real.line.stepKm);
          let has = 0;
          for (let i = lo; i <= hi; i++) if (Number.isFinite(real.sea![lean > 0 ? 1 : 0][i])) has++;
          assert.ok(has >= 0.8 * (hi - lo + 1), `${real.name}: its sea all along, ${has} of ${hi - lo + 1}`);
        }
      }
    }
  }
  assert.ok(mirrored > 0 && plain > 0, 'both as it is and mirrored');
  // One real range for places in a row only where it is long enough; a range of another kind on a coast only where it stands by a sea itself; an island arc never.
  assert.ok(runs.some((r) => r.shore !== undefined) && runs.some((r) => r.shore === undefined));
  for (const run of runs) { const real = ranges[run.range]; assert.ok(real.kind === RANGE.coast ? run.shore === undefined : (real.kind === RANGE.collision || real.kind === RANGE.old) && run.shore !== undefined); const end = run.start + run.travel * (spots[run.count - 1] - spots[0]); assert.ok(Math.min(run.start, end) >= 0 && Math.max(run.start, end) <= lineKm(real.line)); }
  assert.ok(frameAt(0, 0));
});

test('the choice with a planet\'s lines: real ranges along them first, named; without lines the land is chosen as before', async () => {
  const earth = await earthGrid(), raster = gridRaster(earth), es = shapeOfGrid(earth, EARTH_KM), lib = libraryOf(es, raster, 400);
  const grid = planetGrid(), ps = shapeOfGrid(grid, 6371), own = (v: ArrayLike<number>) => { const [lon, lat] = lonLatOf(v); return lon >= 0 && lon <= 60 && Math.abs(lat) <= 30 ? (lon >= 15 && lon <= 55 && lat > 0 && lat < 10 ? 1500 : 300) : -4000; };
  const only = (lon: number, lat: number) => lon > -12 && lon < 14 && Math.abs(lat) < 24;
  const causes = linesOf([{ kind: LINE.trench, side: -1, pts: along(-4, -25, -4, 25) }]);
  const told: string[] = [];
  const a = await choosePieces(ps, own, es, raster, lib, { seed: 5, only, causes, tell: (s) => told.push(s) });
  const ranged = a.chosen.filter((c) => c.range);
  assert.ok(ranged.length >= 3, `${ranged.length} pieces along the line: ${told.join('; ')}`);
  // Each a piece of a real range (a coast's, or one that stands by a sea), its middle on the land's side of the planet's line; in the order laid, the first.
  for (const c of ranged) { assert.ok(REAL_RANGES.some((r) => r[0] === c.range && r[1] !== RANGE.arc), String(c.range)); assert.ok(c.at[0] > -1 && c.at[0] < 4, `${c.at[0]}° east`); }
  assert.ok(a.chosen.slice(0, ranged.length).every((c) => c.range), 'laid first');
  // Places in a row from one real range, each carrying on from the last.
  const rows = new Map<string, typeof ranged>();
  for (const c of ranged) rows.set(c.range!, [...(rows.get(c.range!) ?? []), c]);
  let carried = 0;
  for (const r of rows.values()) for (let i = 1; i < r.length; i++) if (kmBetween(r[i].at, r[i - 1].at, 6371) < 1100 && Math.abs(kmBetween(r[i].from, r[i - 1].from, EARTH_KM) - kmBetween(r[i].at, r[i - 1].at, 6371)) < 200) carried++;
  assert.ok(carried >= 1, `a range across pieces: ${told.join('; ')}`);
  // The same again; and without lines, or with lines that give no range, the choice of step 1.
  const again = await choosePieces(ps, own, es, raster, lib, { seed: 5, only, causes });
  // (D4069: the open sea's pieces are laid last and change nothing of the land's: the land's pieces are compared.)
  const key = (r: typeof a) => r.recipe.pieces.filter((_, i) => r.chosen[i].kind !== 'sea').map((p) => [p.at, p.from, p.turn, p.mirror]);
  assert.deepEqual(key(again), key(a));
  assert.deepEqual(again.recipe.pieces.map((p) => [p.at, p.from, p.turn, !!p.sunk]), a.recipe.pieces.map((p) => [p.at, p.from, p.turn, !!p.sunk]), 'the sea the same again too');
  assert.ok(a.recipe.pieces.every((p, i) => !!p.sunk === (a.chosen[i].kind === 'sea')), 'a piece of the open sea lays no land, and no other piece is such');
  const plain = await choosePieces(ps, own, es, raster, lib, { seed: 5, only }), none = await choosePieces(ps, own, es, raster, lib, { seed: 5, only, causes: linesOf([{ kind: LINE.ridge, side: 0, pts: along(-4, -25, -4, 25) }]) });
  assert.ok(plain.chosen.every((c) => !c.range));
  assert.deepEqual(key(none), key(plain));
  assert.ok(none.chosen.some((c) => c.kind === 'sea'), 'a ridge in the open sea: real sea floor along it');
  assert.notDeepEqual(key(a), key(plain));
});

test('land built by an earlier version and kept in a project stays in use: it is looked for under its own name, after today\'s', () => {
  const def = newDefinition('earthlike', 11), real = definitionOf({ ...def, land: { from: 'earth' } })!;
  // A planet with its own land: its names as ever, none of them a built land's.
  const own = reliefKeysKept(def, 'high'), keys = reliefKeysKept(real, 'high');
  assert.equal(own[0], reliefKey(def, 'high'));
  assert.ok(keys.every((k) => !own.includes(k)));
  assert.equal(keys[0], reliefKey(real, 'high'));
  assert.equal(keys.length, 1 + REAL_LAND_VERSIONS_KEPT.length);
  assert.equal(new Set(keys).size, keys.length, 'each its own');
  assert.ok(REAL_LAND_VERSION > Math.max(...REAL_LAND_VERSIONS_KEPT) && REAL_LAND_VERSIONS_KEPT.includes(1) && REAL_LAND_VERSIONS_KEPT.includes(2) && REAL_LAND_VERSIONS_KEPT.includes(3) && REAL_LAND_VERSIONS_KEPT.includes(4) && REAL_LAND_VERSIONS_KEPT.includes(5));
  // (The name says the version: version 1's is what it was before there was a second.)
  assert.deepEqual(landKeyPart({ from: 'earth' }, 1), { realLand: 1, from: 'earth' });
  assert.deepEqual(landKeyPart({ from: 'earth' }), { realLand: REAL_LAND_VERSION, from: 'earth' });
});
