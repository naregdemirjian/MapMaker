// A planet's relief at about 5 km (the Planet Studio's overhaul, Stage 2 step 12, D276): the landscape model (rivers
// that cut and settle over uplift, held to the foundation's mean heights), the planet's relief at the coarsest level
// and in tiles at the relief's level, tiles the same whoever makes them and blended where they join.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lem, type LemInput, type LemParams } from '../src/planet/detail/lem.ts';
import { route, type ErodeGraph } from '../src/planet/detail/erode.ts';
import { DetailPlanet } from '../src/planet/detail/levels.ts';
import { reliefTile, reliefTop, bandWeight, RELIEF, BAND, KEPT, ERODIBLE, GRAIN, type ReliefSource } from '../src/planet/detail/relief.ts';
import { reliefSourceOf } from '../src/planet/detail/source.ts';
import { T, faceCells, faceDir, cellA, cellB, tileAt, dirOf } from '../src/planet/detail/cube.ts';
import { newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { ROCK, ROCK_IDS } from '../src/planet/tectonics/rocks.ts';
import { walkNearest } from '../src/planet/tectonics/plates.ts';

const P = { level: 4, durationMyr: 200, frameEveryMyr: 25, sea: true } as const;

/** A square grid of W × W cells `dx` metres apart, eight neighbours each. */
function grid(W: number, dx: number): ErodeGraph {
  const n = W * W, nbrStart = new Int32Array(n + 1), nbr: number[] = [], dist: number[] = [];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    nbrStart[j * W + i] = nbr.length;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue;
      const x = i + a, y = j + b;
      if (x < 0 || y < 0 || x >= W || y >= W) continue;
      nbr.push(y * W + x); dist.push(dx * Math.hypot(a, b));
    }
  }
  nbrStart[n] = nbr.length;
  return { n, nbrStart, nbr: Int32Array.from(nbr), dist: Float32Array.from(dist) };
}

/** A block of land 60 × 60 cells of 5 km: its west third uplifted, sea along its west edge, one group for isostasy. */
function block(G: number): { inp: LemInput; p: LemParams; W: number } {
  const W = 60, dx = 5000, graph = grid(W, dx), n = W * W;
  const h = new Float32Array(n), U = new Float32Array(n), K = new Float32Array(n).fill(3e-6), held = new Uint8Array(n);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const c = j * W + i;
    h[c] = i < 3 ? -200 : 100 + 3 * i + 2 * Math.sin(i * 1.7 + j * 2.3);
    if (i >= 40) U[c] = 1e-3;
  }
  const inp: LemInput = {
    graph, h, area: new Float32Array(n).fill(dx * dx), runoff: new Float32Array(n).fill(0.4), U, K, held,
    pick: Float32Array.from({ length: n }, (_, c) => ((c * 2654435761) >>> 0) / 4294967296),
    group: new Int32Array(n), groups: 1, spreadK: 1, spreadIdx: new Int32Array(n), spreadW: new Float32Array(n).fill(1),
  };
  const p: LemParams = { dt: 2e5, m: 0.5, G, Sc: 0.25, channelCells: 4, D: 0, iso: 0, iters: 2, seaLevel: 0 };
  return { inp, p, W };
}

test('the landscape model: rivers cut valleys into an uplifted block and carry its rock to the sea; never below the sea; the same every time', () => {
  const run = () => { const { inp, p } = block(1); const lem = new Lem(inp); for (let s = 0; s < 30; s++) lem.step(p); return { h: inp.h, lem, W: 60 }; };
  const a = run(), b = run();
  assert.deepEqual([...a.h], [...b.h], 'the same every time');
  const { h, W } = a;
  // The uplifted east: risen, and cut into ridges and valleys (high relief across it).
  let lo = Infinity, hi = -Infinity;
  for (let j = 5; j < W - 5; j++) for (let i = 45; i < W - 2; i++) { lo = Math.min(lo, h[j * W + i]); hi = Math.max(hi, h[j * W + i]); }
  assert.ok(hi > 1500 && hi - lo > 500, `the uplifted block from ${lo.toFixed(0)} to ${hi.toFixed(0)} m`);
  // Never cut below the sea's level; the sea's cells as they were.
  for (let c = 0; c < W * W; c++) if (c % W >= 3) assert.ok(h[c] >= 0, `${c}: ${h[c]}`); else assert.equal(h[c], -200);
  // All the water reaches the sea (or the grid's edge).
  const routed = route(a.lem.inp.graph, h, a.lem.inp.held, 0, false);
  for (let c = 0; c < W * W; c += 7) {
    let k = c, guard = 0;
    while (routed.receiver[k] !== k && guard++ < 5000) k = routed.receiver[k];
    assert.ok(h[k] < 0 || k % W === 0 || k % W === W - 1 || k < W || k >= W * (W - 1), 'reaches an outlet');
  }
});

test('what rivers carry settles: below the uplifted block the lowland is smoother with settling than without', () => {
  const rough = (G: number) => {
    const { inp, p, W } = block(G), lem = new Lem(inp);
    for (let s = 0; s < 30; s++) lem.step(p);
    // The lowland's roughness: the mean step between neighbours west of the block.
    let sum = 0, k = 0;
    for (let j = 2; j < W - 2; j++) for (let i = 5; i < 38; i++) { const c = j * W + i; sum += Math.abs(inp.h[c + 1] - inp.h[c]) + Math.abs(inp.h[c + W] - inp.h[c]); k++; }
    return sum / k;
  };
  const without = rough(0), withG = rough(1);
  assert.ok(withG < without, `lowland roughness ${withG.toFixed(1)} m with settling, ${without.toFixed(1)} m without`);
});

test('a hollow is a lake that takes what comes in until it brims, then lets the rest through', () => {
  const W = 30, graph = grid(W, 1000), n = W * W, h = new Float32Array(n);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) h[j * W + i] = i === 0 ? -10 : 5 * i + (Math.abs(i - 15) < 3 && Math.abs(j - 15) < 3 ? -60 : 0);
  const U = new Float32Array(n), K = new Float32Array(n).fill(2e-5);
  for (let j = 0; j < W; j++) for (let i = 22; i < W; i++) U[j * W + i] = 2e-3;
  const inp: LemInput = { graph, h, area: new Float32Array(n).fill(1e6), runoff: new Float32Array(n).fill(0.5), U, K, held: new Uint8Array(n), pick: null, group: new Int32Array(n), groups: 1, spreadK: 1, spreadIdx: new Int32Array(n), spreadW: new Float32Array(n).fill(1) };
  const p: LemParams = { dt: 1e5, m: 0.5, G: 1, Sc: 0.5, channelCells: 1, D: 0, iso: 0, iters: 2, seaLevel: 0 };
  const before = h[15 * W + 15], lem = new Lem(inp);
  for (let s = 0; s < 20; s++) lem.step(p);
  // (Filled from what the rivers bring, no higher than where it brims.)
  assert.ok(h[15 * W + 15] > before + 5, `the hollow's floor from ${before.toFixed(0)} to ${h[15 * W + 15].toFixed(0)} m`);
  const routed = route(graph, h, inp.held, 0, false);
  assert.ok(h[15 * W + 15] <= routed.filled[15 * W + 15] + 1e-3);
});

/** The test planet's relief source (at the tests' mesh level). */
async function source(id: 'earthlike' | 'airless' = 'earthlike'): Promise<ReliefSource> {
  const p = new Pipeline(new LocalExecutor());
  return reliefSourceOf(p, newDefinition(id, 4), P);
}

test('the planet at the coarsest level: each foundation cell\'s land keeps its mean height; the land\'s share kept; its water gathered into great rivers', async () => {
  const src = await source(), top = reliefTop(src, 12);
  const N = faceCells(0), n = 6 * N * N, mesh = meshAt(src.meshLevel);
  assert.equal(top.h.length, n);
  // Land and sea: the foundation's share of land, within a few points.
  let land = 0, land0 = 0;
  for (let c = 0; c < n; c++) { if (top.h[c] > 0) land++; if (top.start[c] > 0) land0++; }
  assert.ok(Math.abs(land - land0) < 0.03 * n, `land ${(100 * land / n).toFixed(1)} % against ${(100 * land0 / n).toFixed(1)} % at the start`);
  // Each foundation cell's land (its nearest cells) at its mean height at the start, within a few tens of metres.
  const sum = new Float64Array(mesh.n), sum0 = new Float64Array(mesh.n), k = new Float64Array(mesh.n), p = [0, 0, 0];
  let hint = 0;
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = (f * N + j) * N + i;
    if (!(top.start[c] > 0)) continue;
    const q = faceDir(f, cellA(i, N), cellB(j, N)); p[0] = q[0]; p[1] = q[1]; p[2] = q[2];
    hint = walkNearest(mesh, p[0], p[1], p[2], hint);
    sum[hint] += top.h[c]; sum0[hint] += top.start[c]; k[hint]++;
  }
  let worst = 0, cells = 0;
  for (let m = 0; m < mesh.n; m++) if (k[m] > 20) { cells++; worst = Math.max(worst, Math.abs(sum[m] - sum0[m]) / k[m]); }
  assert.ok(cells > 50 && worst < 60, `${cells} foundation cells' land within ${worst.toFixed(1)} m of their means`);
  // Water flows: every cell's way given, the great rivers carrying the most.
  assert.ok(top.dir.every((d) => d >= 0 && d <= 8));
  let qmax = 0; for (const v of top.Q) qmax = Math.max(qmax, v);
  assert.ok(qmax > 1e10, `the largest river carries ${qmax.toExponential(1)} m³ a year`);
});

test('a tile at the relief\'s level: the same whoever makes it, here or through a worker\'s way; as made away from its edges, blended with the tile beyond within a band of each join', async () => {
  const src = await source(), opts = { topSteps: 6, steps: 6 };
  const a = new DetailPlanet(src, opts);
  a.ensureTop();
  const t = tileAt(RELIEF, dirOf(20, 10));
  const tile = a.ensure(RELIEF, t.face, t.x, t.y);
  assert.equal(tile.h.length, T * T);
  // The same tile made again in another order, through an executor (a worker's way).
  const b = new DetailPlanet(src, opts);
  b.ensureTop();
  await b.ensureAll(new LocalExecutor(), [{ level: RELIEF, face: t.face, x: t.x, y: t.y }]);
  const other = b.tiles.get(`${RELIEF}/${t.face}/${t.x}/${t.y}`)!;
  assert.ok(other.h.every((v, k) => v === tile.h[k]), 'the same heights');
  assert.ok(other.dir.every((v, k) => v === tile.dir[k]), 'the same ways');
  // A raw tile is a pure function of its job.
  const raw = reliefTile(a.reliefJobOf({ level: RELIEF, face: t.face, x: t.x, y: t.y }));
  assert.equal(raw.h.length, KEPT * KEPT);
  assert.ok(raw.h.every((v, k) => v === a.reliefTiles.get(`${RELIEF}/${t.face}/${t.x}/${t.y}`)!.h[k]));
  // Away from its edges a tile is as it was made; within a band of a join, blended with the tile beyond.
  const mid = (T >> 1) * T + (T >> 1);
  assert.equal(tile.h[mid], raw.h[((T >> 1) + BAND) * KEPT + (T >> 1) + BAND]);
  const N = faceCells(RELIEF), edge = faceDir(t.face, cellA(t.x * T + T - 0.5, N), cellB(t.y * T + 100, N));
  assert.ok(Math.abs(bandWeight(t.face, t.x, t.y, edge) - 0.5) < 0.05, 'half its own weight on its edge');
  // Neighbours meet: across the join to the next tile east (when it is on the same face), the step no larger than
  // the steps between columns inside.
  if (t.x + 1 < 2 ** RELIEF) {
    const right = a.ensure(RELIEF, t.face, t.x + 1, t.y);
    let join = 0, inside = 0;
    for (let j = 0; j < T; j++) { join += Math.abs(tile.h[j * T + T - 1] - right.h[j * T]); inside += Math.abs(tile.h[j * T + 128] - tile.h[j * T + 129]); }
    assert.ok(join < 2 * inside + 2 * T, `${(join / T).toFixed(1)} m across the join, ${(inside / T).toFixed(1)} m inside`);
  }
});

test('no water, no valleys: an airless world\'s relief is its foundation with its grain and volcanoes, nothing cut', async () => {
  const src = await source('airless');
  assert.ok(src.noSea && src.runoff.data.every((v) => v === 0));
  const top = reliefTop(src, 6);
  // (Nothing worn and nothing lifted: the relief is where it started.)
  assert.ok(top.h.every((v, k) => v === top.start[k]));
  assert.ok(top.Q.every((v) => v === 0));
});

test('each kind of rock wears as readily as it is weak and has a grain as rugged as it is old and hard', () => {
  for (const id of ROCK_IDS.keys()) { assert.ok(ERODIBLE[id] > 0, `${ROCK_IDS[id]} wears`); assert.ok(GRAIN[id] >= 0); }
  assert.ok(ERODIBLE[ROCK.shale] > ERODIBLE[ROCK.limestone] && ERODIBLE[ROCK.limestone] > ERODIBLE[ROCK.shield]);
  assert.ok(GRAIN[ROCK.metamorphic] > GRAIN[ROCK.platform] && GRAIN[ROCK.oceanFloor] === 0);
});
