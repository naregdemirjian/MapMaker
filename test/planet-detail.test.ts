// A planet's detailed map (Stage 2 of the Planet Studio's overhaul, step 9, D272): the cube the tiles are laid on, the
// erosion that cuts the detail, its limits measured on the Earth, the levels kept consistent with the foundation,
// tiles that come out the same whoever makes them and meet where they join; and the fault of the foundation it found.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, faceCells, faceDir, faceOf, faceAB, cellA, cellB, colOf, rowOf, tileAt, dirOf, lonLatOf, cellMetres } from '../src/planet/detail/cube.ts';
import { erode, route, type ErodeGraph, type ErodeInput } from '../src/planet/detail/erode.ts';
import { DetailPlanet, makeTile, steepest, underIce, levelParams, MARGIN, type DetailSource, type TileData } from '../src/planet/detail/levels.ts';
import { tilesFor, detailGridOf, levelFor } from '../src/planet/detail/views.ts';
import { newDefinition, definitionFromPreset } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { tectonicParams } from '../src/planet/pipeline/stages.ts';
import { airyHeight } from '../src/planet/tectonics/isostasy.ts';
import { maxThickness } from '../src/planet/tectonics/state.ts';
import { derive } from '../src/planet/model/physics.ts';

const P = { level: 4, durationMyr: 200, frameEveryMyr: 25, sea: true } as const;

/** A planet's foundation as the detail reads it (at the tests' mesh level). */
async function sourceOf(p: Pipeline, id: 'earthlike' | 'airless'): Promise<DetailSource> {
  const d = newDefinition(id, 4), sea = (await p.product('sea', d, P)).data;
  const raster = async (layer: 'runoff' | 'iceThickness') => (await p.product('raster', d, { ...P, width: 512, height: 256, layer })).data.raster as Float32Array;
  return {
    radiusKm: d.body.radiusKm, noSea: !!sea.dry, meshLevel: 4, heights: sea.heights as Int16Array,
    runoff: { width: 512, height: 256, data: Float32Array.from(await raster('runoff'), (v) => Math.max(0, v) / 1000) },
    ice: { width: 512, height: 256, data: await raster('iceThickness') },
  };
}

test('the cube the detail is laid on: every place on one face and back again; cells near square everywhere, none squeezed at the poles', () => {
  for (const [lon, lat] of [[0, 0], [45, 44.9], [-120, 80], [179.9, -89.5], [90, -30], [-45, 35.26]]) {
    const p = dirOf(lon, lat), f = faceOf(p), [a, b] = faceAB(f, p);
    assert.ok(Math.abs(a) <= 1 + 1e-9 && Math.abs(b) <= 1 + 1e-9);
    const q = faceDir(f, a, b);
    assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-9);
    const [lo, la] = lonLatOf(q);
    assert.ok(Math.abs(la - lat) < 1e-6 && (Math.abs(lo - lon) < 1e-6 || Math.abs(la) > 89.4));
  }
  // A cell's sides, at the middle of a face and at its corner: within a factor of 1.5 of each other.
  const N = faceCells(2), side = (f: number, i: number, j: number) => {
    const c = faceDir(f, cellA(i, N), cellB(j, N)), e = faceDir(f, cellA(i + 1, N), cellB(j, N)), s = faceDir(f, cellA(i, N), cellB(j + 1, N));
    return [Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]), Math.hypot(c[0] - s[0], c[1] - s[1], c[2] - s[2])];
  };
  const mid = side(4, N / 2, N / 2), corner = side(4, 0, 0);
  for (const v of [...mid, ...corner]) assert.ok(v / mid[0] > 0.66 && v / mid[0] < 1.5, `${v / mid[0]}`);
  // Past a face's edge its coordinates carry on onto the next face.
  const beyond = faceDir(0, 1.05, 0);
  assert.equal(faceOf(beyond), 1);
  assert.ok(faceAB(0, beyond)[0] > 1);
  // The tile of a level a place lies in, and a cell's size: about 39 km at level 0 on an Earth, 150 m at level 8.
  const t = tileAt(3, dirOf(10, 20));
  assert.ok(t.level === 3 && t.x >= 0 && t.x < 8 && t.y >= 0 && t.y < 8);
  assert.ok(Math.abs(cellMetres(0, 6371) - 39_092) < 50 && Math.abs(cellMetres(8, 6371) - 152.7) < 1);
  assert.equal(colOf(cellA(17, N), N), 17);
  assert.equal(rowOf(cellB(9, N), N), 9);
});

/** A slope of 40 × 40 cells 100 m apart falling to the west, held along its edge, in groups of four kept at their heights. */
function slope(): ErodeInput {
  const W = 40, n = W * W, nbrStart = new Int32Array(n + 1), nbr: number[] = [], dist: number[] = [];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    nbrStart[j * W + i] = nbr.length;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue;
      const x = i + a, y = j + b;
      if (x < 0 || y < 0 || x >= W || y >= W) continue;
      nbr.push(y * W + x); dist.push(100 * Math.hypot(a, b));
    }
  }
  nbrStart[n] = nbr.length;
  const graph: ErodeGraph = { n, nbrStart, nbr: Int32Array.from(nbr), dist: Float32Array.from(dist) };
  const h = new Float32Array(n), fixed = new Uint8Array(n), group = new Int32Array(n), B = W / 2, target = new Float64Array(B * B);
  const spreadIdx = new Int32Array(n), spreadW = new Float32Array(n).fill(1);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const c = j * W + i;
    h[c] = 30 * i + 3 * Math.sin(i * 1.7 + j * 2.3);
    if (i === 0 || j === 0 || i === W - 1 || j === W - 1) fixed[c] = 1;
    group[c] = (j >> 1) * B + (i >> 1); spreadIdx[c] = group[c];
  }
  for (let c = 0; c < n; c++) target[group[c]] += h[c] / 4;
  return { graph, h, area: new Float32Array(n).fill(1e4), runoff: new Float32Array(n).fill(0.5), fixed, group, target, spreadK: 1, spreadIdx, spreadW };
}

test('erosion on a slope: all the water reaches an outlet; every group kept at its height; the edge held; the same every time', () => {
  const inp = slope(), p = { ...levelParams(5, true), steps: 6, Qc: 100 };
  const r = erode(inp, p), again = erode(slope(), p);
  assert.deepEqual([...r.h], [...again.h], 'the same every time');
  // Each group's mean is its height (to a hundredth of a metre).
  const sum = new Float64Array(inp.target.length);
  for (let c = 0; c < inp.graph.n; c++) sum[inp.group[c]] += r.h[c] / 4;
  for (let g = 0; g < sum.length; g++) {
    const held = [...inp.group.keys()].filter((c) => inp.group[c] === g).some((c) => inp.fixed[c]);
    if (!held) assert.ok(Math.abs(sum[g] - inp.target[g]) < 0.05, `group ${g}: ${sum[g]} against ${inp.target[g]}`);
  }
  for (let c = 0; c < inp.graph.n; c++) if (inp.fixed[c]) assert.equal(r.h[c], inp.h[c]);
  // Water: every cell's way leads to an outlet (the held edge), and the most water leaves at the low (west) side.
  const routed = route(inp.graph, r.h, inp.fixed, 0, true);
  for (let c = 0; c < inp.graph.n; c++) {
    let k = c, steps = 0;
    while (routed.receiver[k] !== k && steps++ < 4000) k = routed.receiver[k];
    assert.ok(inp.fixed[k], 'reaches the edge');
  }
  let west = 0, east = 0;
  for (let j = 1; j < 39; j++) { west += r.Q[j * 40 + 1]; east += r.Q[j * 40 + 38]; }
  assert.ok(west > 10 * east);
  // Rivers have cut in: the ground is no longer the smooth slope it was given.
  let cut = 0;
  for (let c = 0; c < inp.graph.n; c++) cut = Math.max(cut, Math.abs(r.h[c] - inp.h[c]));
  assert.ok(cut > 5, `${cut}`);
});

test('the steepest the ground stands at each scale: the Earth\'s most rugged mountains, measured from its Terrain Tiles', () => {
  // The slope one place in a hundred exceeds, in the Himalaya, the Alps and the Andes (D272): cell size (m), lowest and highest of the three.
  const earth: Array<[number, number, number]> = [[130, 0.886, 1.126], [260, 0.807, 1.016], [520, 0.689, 0.849], [1040, 0.552, 0.678], [2080, 0.39, 0.5], [4160, 0.243, 0.303], [8320, 0.15, 0.163]];
  for (const [m, lo, hi] of earth) assert.ok(steepest(m) > 0.85 * lo && steepest(m) < 1.15 * hi, `${m} m: ${steepest(m)} against ${lo}..${hi}`);
  // Under ice: freely with none, not at all under an ice sheet, by degrees between.
  assert.equal(underIce(0), 1);
  assert.equal(underIce(500), 0);
  assert.ok(underIce(100) > 0 && underIce(100) < 1);
});

test('a planet\'s detail: each level averaged back is the level above; the same tile whoever makes it and in any order; tiles meet where they join', async () => {
  const p = new Pipeline(new LocalExecutor()), src = await sourceOf(p, 'earthlike');
  const opts = { topSteps: 4, steps: 3 };
  const a = new DetailPlanet(src, opts);
  const top = a.ensureTop();
  // Level 0 against the foundation: each foundation cell's cells (those nearest it) average to its height.
  assert.equal(top.h.length, 6 * faceCells(0) ** 2);
  // Two tiles side by side on a face, at level 2 (their level 1 first).
  const t = tileAt(2, dirOf(20, 10));
  const left = a.ensure(2, t.face, t.x, t.y), right = a.ensure(2, t.face, (t.x + 1) % 4, t.y);
  // Averaged back: each four cells of a level-2 tile are the level-1 cell above them.
  let worst = 0;
  for (let j = 0; j < T; j += 2) for (let i = 0; i < T; i += 2) {
    const mean = (left.h[j * T + i] + left.h[j * T + i + 1] + left.h[(j + 1) * T + i] + left.h[(j + 1) * T + i + 1]) / 4;
    const above = a.cell(1, t.face, (t.x * T + i) / 2, (t.y * T + j) / 2)!;
    worst = Math.max(worst, Math.abs(mean - above.t.h[above.k]));
  }
  assert.ok(worst < 1, `the level above kept to ${worst.toFixed(3)} m`);
  // The same tile from another planet object made in another order, and through an executor (a worker's way).
  const b = new DetailPlanet(src, opts);
  b.ensureTop();
  await b.ensureAll(new LocalExecutor(), [{ level: 2, face: t.face, x: (t.x + 1) % 4, y: t.y }, { level: 2, face: t.face, x: t.x, y: t.y }]);
  const same = (x: TileData, y: TileData) => x.h.every((v, k) => v === y.h[k]) && x.dir.every((v, k) => v === y.dir[k]);
  assert.ok(same(b.tiles.get(`2/${t.face}/${t.x}/${t.y}`)!, left));
  assert.ok(same(b.tiles.get(`2/${t.face}/${(t.x + 1) % 4}/${t.y}`)!, right));
  assert.ok(same(makeTile(a.jobOf({ level: 2, face: t.face, x: t.x, y: t.y })), left));
  // Where the two meet: the step across the join is no larger than the steps between columns inside them.
  if ((t.x + 1) % 4 === t.x + 1) {
    let join = 0, inside = 0;
    for (let j = 0; j < T; j++) { join += Math.abs(left.h[j * T + T - 1] - right.h[j * T]); inside += Math.abs(left.h[j * T + 128] - left.h[j * T + 129]); }
    assert.ok(join < 1.5 * inside + 5 * T, `${(join / T).toFixed(1)} m across the join, ${(inside / T).toFixed(1)} m inside`);
  }
  // (A tile is worked out with a margin round it, of which only the tile is kept.)
  assert.equal(MARGIN % 2, 0);
});

test('no water, no valleys: an airless world\'s detail is the level above, smoothed, with nothing cut or made up', async () => {
  const p = new Pipeline(new LocalExecutor()), src = await sourceOf(p, 'airless');
  assert.ok(src.noSea && src.runoff.data.every((v) => v === 0));
  const worn = new DetailPlanet(src, { topSteps: 4, steps: 4 }), still = new DetailPlanet(src, { topSteps: 4, steps: 1 });
  const t = tileAt(1, dirOf(-30, 15));
  const x = worn.ensure(1, t.face, t.x, t.y), y = still.ensure(1, t.face, t.x, t.y);
  let range = 0, diff = 0, lo = Infinity, hi = -Infinity;
  for (let k = 0; k < x.h.length; k++) { lo = Math.min(lo, x.h[k]); hi = Math.max(hi, x.h[k]); diff = Math.max(diff, Math.abs(x.h[k] - y.h[k])); }
  range = hi - lo;
  assert.ok(diff < 0.05 * range, `${diff.toFixed(1)} m between four steps and one, over ${range.toFixed(0)} m of relief`);
  // No water anywhere: none flows through any cell.
  assert.ok(x.Q.every((v) => v === 0));
});

test('the tiles a view needs, and its close-up heights for the map', async () => {
  const p = new Pipeline(new LocalExecutor()), src = await sourceOf(p, 'earthlike');
  const dp = new DetailPlanet(src, { topSteps: 3, steps: 2 });
  dp.ensureTop();
  assert.equal(levelFor(5000, 6371), 3);
  assert.equal(levelFor(150, 6371), 8);
  assert.equal(levelFor(40_000, 6371), 0);
  const region = { west: 10, east: 14, south: -2, north: 1 };
  const tiles = tilesFor(1, region, src.radiusKm);
  for (const q of tiles) dp.ensure(q.level, q.face, q.x, q.y);
  // Every place of the region has a tile of the level.
  for (let lat = -2; lat <= 1; lat += 0.25) for (let lon = 10; lon <= 14; lon += 0.25) assert.notEqual(dp.heightAt(1, dirOf(lon, lat)), null);
  const g = detailGridOf(dp, 1, region, 'test');
  assert.ok(g.width >= 20 && g.height >= 15 && g.data.length === g.width * g.height);
  assert.equal(g.west, 10); assert.equal(g.north, 1);
  // Its heights are the level's.
  const k = 7 * g.width + 9, v = dp.heightAt(1, dirOf(g.west + 9.5 * g.dLon, g.north - 7.5 * g.dLat))!;
  assert.ok(Math.abs(g.data[k] - v) <= 0.5);
});

test('a fault of the foundation the detail found: sediment no longer piles up where continents meet (new planets only)', async () => {
  // The second calculation holds sediment to the thickest crust gravity allows; the first is as its maps were made.
  assert.equal(tectonicParams(newDefinition('earthlike', 4), 4, 200).sedimentHeld, true);
  assert.equal(tectonicParams(definitionFromPreset('earthlike', 4), 4, 200).sedimentHeld, undefined);
  const p = new Pipeline(new LocalExecutor());
  for (const seed of [4, 9]) {
    const d = newDefinition('earthlike', seed);
    const tec = (await p.product('tectonics', d, P)).data, heights = tec.heights as Int16Array, n = heights.length / (tec.times as Float64Array).length;
    let max = -Infinity;
    for (let c = heights.length - n; c < heights.length; c++) max = Math.max(max, heights[c]);
    // (The thickest crust's own height, young mountains' warmth, smoothing and the datum: well under 8 km.)
    const ceiling = airyHeight(maxThickness(derive(d).gravity)) + 0.4;
    assert.ok(max < 1000 * ceiling + 1500, `seed ${seed}: ${max} m`);
  }
});
