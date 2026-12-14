// A planet's relief at about 5 km (the Planet Studio's overhaul, Stage 2 step 12, D276): the landscape model (rivers
// that cut and settle over uplift, held to the foundation's mean heights), the planet's relief at the coarsest level
// and in tiles at the relief's level, tiles the same whoever makes them and blended where they join; and High's relief
// at about 2.5 km made from it (step 14, D283).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lem, type LemInput, type LemParams } from '../src/planet/detail/lem.ts';
import { route, type ErodeGraph } from '../src/planet/detail/erode.ts';
import { DetailPlanet } from '../src/planet/detail/levels.ts';
import { arcGapAt, hotspotAtSea, hotspotWear, hotspotSink, reliefTile, reliefTop, topGraph, topWindowOf, parentWindowOf, bakeTile, bandWeight, RELIEF, HIGH, BAND, KEPT, ERODIBLE, GRAIN, TRIAL, SETTINGS, type ReliefSource, type ReliefTile, type ReliefTileId, type ReliefJob } from '../src/planet/detail/relief.ts';
import { refineRelief } from '../src/planet/detail/refine.ts';
import { reliefSourceOf } from '../src/planet/detail/source.ts';
import { T, faceCells, faceDir, cellA, cellB, tileAt, dirOf } from '../src/planet/detail/cube.ts';
import { newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { ROCK, ROCK_IDS } from '../src/planet/tectonics/rocks.ts';
import { POINT } from '../src/planet/tectonics/features.ts';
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

test('(D296) sinking crust becomes a plain, not a pit: it sinks no lower than its river\'s way out, and where it would be a hollow it fills as it sinks; without the rule it sinks under the sea\'s level far from the sea; rising crust beside it is cut into hills', () => {
  const run = (basinsFill: boolean) => {
    // A plain 30 × 30 cells of 5 km sloping gently to the sea on its west; its middle sinks, a band east of that rises.
    const W = 30, graph = grid(W, 5000), n = W * W, h = new Float32Array(n), U = new Float32Array(n);
    const mid = (i: number, j: number) => Math.hypot(i - 12, j - 15) < 5;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const c = j * W + i;
      h[c] = i === 0 ? -50 : 200 + 2 * i + Math.sin(i * 1.7 + j * 2.3);
      if (mid(i, j)) U[c] = -3e-4; else if (i >= 20 && i < 27) U[c] = 3e-4;
    }
    const inp: LemInput = { graph, h, area: new Float32Array(n).fill(25e6), runoff: new Float32Array(n).fill(0.4), U, K: new Float32Array(n).fill(3e-6), held: new Uint8Array(n), pick: null, group: new Int32Array(n), groups: 1, spreadK: 1, spreadIdx: new Int32Array(n), spreadW: new Float32Array(n).fill(1) };
    const p: LemParams = { dt: 2e5, m: 0.5, G: 1, Sc: 0.25, channelCells: 4, D: 0, iso: 0, iters: 2, seaLevel: 0, ...(basinsFill ? { basinsFill } : {}) };
    const lem = new Lem(inp);
    for (let s = 0; s < 30; s++) lem.step(p);
    let low = Infinity, hi = -Infinity, lo = Infinity;
    for (let j = 0; j < W; j++) for (let i = 1; i < W; i++) { const v = h[j * W + i]; if (mid(i, j)) low = Math.min(low, v); else if (i >= 21 && i < 26 && j > 3 && j < W - 3) { hi = Math.max(hi, v); lo = Math.min(lo, v); } }
    return { low, hi, lo };
  };
  const kept = run(true), sunk = run(false);
  assert.ok(kept.low >= 0, `the sinking plain's lowest ground at ${kept.low.toFixed(0)} m with the rule: over the sea`);
  assert.ok(sunk.low < 0, `and at ${sunk.low.toFixed(0)} m without it: a sea far from the sea`);
  assert.ok(kept.hi > 600 && kept.hi - kept.lo > 200, `the rising band from ${kept.lo.toFixed(0)} to ${kept.hi.toFixed(0)} m`);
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
  // (D295: land at the sea's level cannot be lowered into it, so a cell of low coast can stand a little over its mean.)
  assert.ok(cells > 50 && worst < 80, `${cells} foundation cells' land within ${worst.toFixed(1)} m of their means`);
  // Water flows: every cell's way given, the great rivers carrying the most.
  assert.ok(top.dir.every((d) => d >= 0 && d <= 8));
  let qmax = 0; for (const v of top.Q) qmax = Math.max(qmax, v);
  assert.ok(qmax > 1e10, `the largest river carries ${qmax.toExponential(1)} m³ a year`);
});

test('(D313) while the sea stands low only a great river cuts its cell below today\'s sea: small streams\' mouths are not flooded when it returns; a great river\'s is; without the rule every stream\'s', () => {
  // The block's land by a sea that stands 120 m low for ten steps (each stream here carries some tens of m³/s).
  const low = (drownQ: [number, number] | null) => {
    const { inp, p } = block(1), lem = new Lem(inp);
    for (let s = 0; s < 10; s++) lem.step({ ...p, seaLevel: -120, drownQ, drownSea: 3 });
    let under = 0, least = Infinity;
    for (let c = 0; c < inp.h.length; c++) if (c % 60 >= 3) { if (inp.h[c] < 0) under++; least = Math.min(least, inp.h[c]); }
    return { h: inp.h, under, least };
  };
  const every = low(null), none = low([1e13, 1e14]), all = low([1, 10]);
  assert.ok(every.under > 20 && every.least < -50, `without the rule ${every.under} cells of land are cut below today's sea (to ${every.least.toFixed(0)} m)`);
  assert.ok(none.under === 0 && none.least >= 3 - 1e-3, `no river great enough: no cell under 3 m over today's sea (least ${none.least.toFixed(1)} m)`);
  assert.deepEqual([...all.h], [...every.h], 'every river great enough: as without the rule');
});

test('(D313) the crust\'s blocks are quiet on low ground by the sea: the coast at the coarsest level is shorter with it, the high ground\'s relief as it was', async () => {
  const src = await source(), { graph } = topGraph(src.radiusKm), n = graph.n;
  // The coast's length in sides of cells (land beside sea), and the high ground's unevenness (m, over 800 m).
  const of = (h: Float32Array) => {
    let coast = 0, sum = 0, k = 0;
    for (let c = 0; c < n; c++) {
      if (!(h[c] > 0)) continue;
      let m = 0, q = 0;
      for (let e = graph.nbrStart[c]; e < graph.nbrStart[c + 1]; e++) { const j = graph.nbr[e]; if (!(h[j] > 0)) coast++; else { m += h[j]; q++; } }
      if (h[c] > 800 && q) { sum += Math.abs(h[c] - m / q); k++; }
    }
    return { coast, rough: sum / Math.max(1, k) };
  };
  const quiet = of(reliefTop(src, 12).h);
  const was = TRIAL.blockLow;
  TRIAL.blockLow = 0;
  let all: ReturnType<typeof of>;
  try { all = of(reliefTop(src, 12).h); } finally { TRIAL.blockLow = was; }
  assert.ok(quiet.coast < all.coast, `the coast ${all.coast} sides with blocks moving everywhere, ${quiet.coast} with low ground quiet`);
  assert.ok(Math.abs(quiet.rough - all.rough) < 0.15 * all.rough, `high ground as uneven: ${all.rough.toFixed(0)} and ${quiet.rough.toFixed(0)} m`);
});

test('(D308) making the cells\' means right shuts no hollows: the land left in hollows at the coarsest level is a fraction of what it was; the land\'s share and its mean height as they were', async () => {
  const src = await source(), { graph, area } = topGraph(src.radiusKm), n = graph.n, none = new Uint8Array(n);
  // Land in hollows over a metre deep (filled to their brims from the sea: Priority-Flood), as a share of the land.
  const inHollows = (h: Float32Array) => {
    const filled = route(graph, h, none, 0, false).filled;
    let land = 0, low = 0;
    for (let c = 0; c < n; c++) if (h[c] > 0) { land += area[c]; if (filled[c] - h[c] > 1) low += area[c]; }
    return low / land;
  };
  const mended = reliefTop(src, 12);
  const was = TRIAL.mend;
  TRIAL.mend = 0;
  let before: ReturnType<typeof reliefTop>;
  try { before = reliefTop(src, 12); } finally { TRIAL.mend = was; }
  const a = inHollows(before.h), b = inHollows(mended.h);
  // (Under half: on D320's test planet 2.1 % of the land before, 0.9 % mended.)
  assert.ok(a > 0.01 && b < 0.5 * a, `land in hollows ${(100 * a).toFixed(1)} % before, ${(100 * b).toFixed(1)} % mended`);
  // The land as it was otherwise: the same share of land, the same heights on average, no cell lowered by the mend.
  let land0 = 0, land1 = 0, sum0 = 0, sum1 = 0;
  for (let c = 0; c < n; c++) { if (before.h[c] > 0) { land0++; sum0 += before.h[c]; } if (mended.h[c] > 0) { land1++; sum1 += mended.h[c]; } }
  assert.ok(Math.abs(land1 - land0) < 0.005 * n && Math.abs(sum1 / land1 - sum0 / land0) < 15, `land ${land0} and ${land1} cells; mean height ${(sum0 / land0).toFixed(0)} and ${(sum1 / land1).toFixed(0)} m`);
});

test('(D296) the crust\'s blocks move: with their slow rising and sinking the land keeps more relief than with a grain given at the start alone; where the plates make mountains under the sea a ridge stands, with troughs beside it that hold as much', async () => {
  const src = await source(), { graph } = topGraph(src.radiusKm), n = graph.n;
  const rate = TRIAL.blockRate, ridge = TRIAL.seaRidge;
  assert.ok(rate > 0 && ridge > 0, 'both are part of the relief');
  // (The blocks move at the two levels that make the land's shapes; finer levels refine those.)
  assert.ok(SETTINGS[0].blocks && SETTINGS[RELIEF].blocks && !SETTINGS[HIGH].blocks);
  try {
    const moved = reliefTop(src, 16);
    TRIAL.blockRate = 0;
    const still = reliefTop(src, 16);
    // The land's roughness: the mean step between neighbours, where both are land in both.
    const rough = (h: Float32Array) => {
      let sum = 0, k = 0;
      for (let c = 0; c < n; c++) {
        if (!(moved.start[c] > 0)) continue;
        for (let e = graph.nbrStart[c]; e < graph.nbrStart[c + 1]; e++) { const o = graph.nbr[e]; if (moved.start[o] > 0) { sum += Math.abs(h[o] - h[c]); k++; } }
      }
      return sum / k;
    };
    const a = rough(moved.h), b = rough(still.h);
    assert.ok(a > 1.08 * b, `the land's mean step between cells ${a.toFixed(0)} m with the blocks moving, ${b.toFixed(0)} m without`);
    // No land sunk under the sea by it: the land's share as it was, within a point.
    let la = 0, lb = 0;
    for (let c = 0; c < n; c++) { if (moved.h[c] > 0) la++; if (still.h[c] > 0) lb++; }
    assert.ok(Math.abs(la - lb) < 0.01 * n, `land on ${la} cells with, ${lb} without`);
    // The ridges under the sea: only the sea's start differs, some of it raised by hundreds of metres, and what is
    // raised and what is lowered nearly even.
    TRIAL.seaRidge = 0;
    const flat = reliefTop(src, 1);
    let up = 0, down = 0, high = 0, changed = 0;
    for (let c = 0; c < n; c++) {
      const d = still.start[c] - flat.start[c];
      if (d === 0) continue;
      changed++;
      if (d > 0) { up += d; if (d > 500) high++; } else down -= d;
    }
    assert.ok(changed < 0.2 * n, `the start differs on ${changed} of ${n} cells: near the plates' edges under the sea only`);
    assert.ok(high > 10, `${high} cells of ridge over 500 m above the sea floor round them`);
    assert.ok(Math.abs(up - down) < 0.5 * Math.max(up, down), `raised ${(up / 1e3).toFixed(0)} km of cells, lowered ${(down / 1e3).toFixed(0)}`);
  } finally { TRIAL.blockRate = rate; TRIAL.seaRidge = ridge; }
});

test('(D328) an island arc\'s ridge under the sea stands twice as high as before: only the sea\'s start near trenches differs, what is raised and what is lowered nearly even, and more of the ridge reaches the sea\'s top', async () => {
  const src = await source(), { graph } = topGraph(src.radiusKm), n = graph.n;
  const set = TRIAL.arcRidge;
  assert.equal(set, 2);
  try {
    const now = reliefTop(src, 1);
    TRIAL.arcRidge = 1;
    const before = reliefTop(src, 1);
    const ridge = TRIAL.seaRidge;
    TRIAL.seaRidge = 0;
    const flat = reliefTop(src, 1);
    TRIAL.seaRidge = ridge;
    let up = 0, down = 0, changed = 0, shoalNow = 0, shoalBefore = 0, landChanged = 0;
    for (let c = 0; c < n; c++) {
      // (Within 300 m of the sea's top, or above it: where islands can stand.)
      // (D350: counted on the ridge itself, where the start is raised. Counted over the whole planet, the troughs
      // beside the ridges, which hold as much as they do, can sink more shallow floor than the crests raise: the
      // planet of this test changed with the plate history's laws, and on the new one they do.)
      const d = now.start[c] - before.start[c];
      if (d > 0 && now.start[c] > -300) shoalNow++;
      if (d > 0 && before.start[c] > -300) shoalBefore++;
      if (d === 0) continue;
      changed++;
      // (Land with no ridge at all: the foundation's own land, and what the grain alone lifts out of a shelf.)
      if (flat.start[c] > 0) landChanged++;
      if (d > 0) up += d; else down -= d;
    }
    assert.ok(changed > 0 && changed < 0.1 * n, `the start differs on ${changed} of ${n} cells: over the arcs under the sea only`);
    assert.ok(landChanged < 0.05 * changed, `${landChanged} of the ${changed} cells stand above the sea without any ridge (the grain on a shelf): the rest are sea floor`);
    assert.ok(Math.abs(up - down) < 0.5 * Math.max(up, down), `raised ${(up / 1e3).toFixed(0)} km of cells, lowered ${(down / 1e3).toFixed(0)}`);
    assert.ok(shoalNow > 1.2 * shoalBefore, `cells of the ridge within 300 m of the sea's top or above it: ${shoalNow} now, ${shoalBefore} before`);
  } finally { TRIAL.arcRidge = set; }
});

test('(D350) no block of the crust and no ridge raised or sunk without limit: with a tighter limit the land ends nearer where it started; without one, further', async () => {
  const src = await source(), set = TRIAL.peakMost, sink = TRIAL.blockSink;
  assert.equal(set, 3000);
  assert.equal(sink, 600);
  // How far above its start the land's highest hundredth ends (m), and the furthest any of it ends above or below.
  const ends = (most: number) => {
    TRIAL.peakMost = most;
    const top = reliefTop(src), d: number[] = [];
    for (let c = 0; c < top.h.length; c++) if (top.start[c] > 0) d.push(top.h[c] - top.start[c]);
    d.sort((a, b) => a - b);
    return { high: d[Math.floor(0.99 * (d.length - 1))], low: -d[Math.floor(0.01 * (d.length - 1))], most: d[d.length - 1] };
  };
  try {
    const free = ends(0), now = ends(3000), tight = ends(600);
    assert.ok(tight.high < 0.8 * free.high && tight.low < 0.8 * free.low, `a limit of 600 m: ${tight.high.toFixed(0)} m up and ${tight.low.toFixed(0)} m down, against ${free.high.toFixed(0)} and ${free.low.toFixed(0)} without`);
    assert.ok(now.high <= free.high + 1 && now.high > 0.85 * free.high, `the limit as set leaves ordinary land nearly as it was: ${now.high.toFixed(0)} m against ${free.high.toFixed(0)}`);
    // The sinking blocks' limit, shown with blocks moving four times as fast: without it whole cells of the
    // foundation sink to the sea and their height is heaped on the land left, far above where it started.
    const rate = TRIAL.blockRate;
    try {
      TRIAL.blockRate = 4 * rate; const held = ends(3000);
      TRIAL.blockSink = 0; const loose = ends(3000);
      assert.ok(held.most < 0.7 * loose.most, `the furthest above its start: ${held.most.toFixed(0)} m, ${loose.most.toFixed(0)} without the limit`);
    } finally { TRIAL.blockRate = rate; }
  } finally { TRIAL.peakMost = set; TRIAL.blockSink = sink; }
});

test('(D333) a hotspot\'s volcano at sea: under water as built, above it a shield\'s gentle slopes, cut back with age, sunk as its plate carries it off the plume\'s swell; on a planet only the sea near hotspot volcanoes starts otherwise, and lower', async () => {
  const set = { flat: TRIAL.hotFlat, wear: TRIAL.hotWear, least: TRIAL.hotWearMin, sink: TRIAL.hotSink, near: TRIAL.hotNear, far: TRIAL.hotFar, scatter: TRIAL.hotScatter, wide: TRIAL.hotWide };
  assert.deepEqual(set, { flat: 0.33, wear: 15, least: 0.2, sink: 1200, near: 300e3, far: 700e3, scatter: 40e3, wide: 0.75 });
  const close = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a}, not ${b}`);
  // The law. A cone 8,000 m high on a floor 4,300 m deep: its 4,300 m under water as built, a third of the rest above.
  close(hotspotAtSea(8000, -4300, 1, 0), 4300 + 0.33 * 3700, 'a young volcano at its plume');
  assert.equal(hotspotAtSea(3000, -4300, 0.5, 0), 3000, 'a cone that does not reach the sea\'s top is as built');
  close(hotspotAtSea(8000, -4300, 0.5, 0), 4300 + 0.33 * 3700 * 0.5, 'cut back with age: what stands above the sea only');
  close(hotspotAtSea(8000, -4300, 1, 1200), 4300 + 0.33 * 3700 - 1200, 'sunk: the whole lower');
  assert.ok(-4300 + hotspotAtSea(8000, -4300, 0.2, 1200) < 0, 'old and far from its plume: under the sea');
  assert.equal(hotspotAtSea(500, -4300, 1, 1200), 0, 'never lower than the floor it stands on');
  assert.equal(hotspotWear(0), 1);
  close(hotspotWear(15), Math.exp(-1), 'at 15 Myr');
  assert.equal(hotspotWear(60), 0.2, 'no lower than a fifth');
  assert.equal(hotspotSink(0), 0);
  assert.equal(hotspotSink(300e3), 0, 'none on the swell');
  close(hotspotSink(500e3), 600, 'half way off it');
  assert.equal(hotspotSink(700e3), 1200);
  assert.equal(hotspotSink(Infinity), 1200, 'no plume building anywhere near: all of it');
  // A planet at the coarsest level, its start with the rule and as before (the plumes' own volcanoes: without the
  // lesser plumes', D335).
  const src = withoutLesser(await source()), { pos } = topGraph(src.radiusKm), n = pos.length / 3, R = src.radiusKm * 1000;
  const hot: number[] = [];
  for (let v = 0; v < src.points.kind.length; v++) if (src.points.kind[v] === POINT.hotspot) hot.push(v);
  assert.ok(hot.length > 10, `${hot.length} hotspot volcanoes on the planet`);
  try {
    const now = reliefTop(src, 1).start;
    TRIAL.hotFlat = 0;
    const before = reliefTop(src, 1).start;
    let changed = 0, farthest = 0, highNow = -Infinity, highBefore = -Infinity, landNow = 0, landBefore = 0;
    for (let c = 0; c < n; c++) {
      if (now[c] === before[c]) continue;
      changed++;
      let best = Infinity;
      for (const v of hot) best = Math.min(best, Math.acos(Math.max(-1, Math.min(1, pos[3 * c] * src.points.xyz[3 * v] + pos[3 * c + 1] * src.points.xyz[3 * v + 1] + pos[3 * c + 2] * src.points.xyz[3 * v + 2]))) * R);
      farthest = Math.max(farthest, best);
      highNow = Math.max(highNow, now[c]); highBefore = Math.max(highBefore, before[c]);
      if (now[c] > 0) landNow++;
      if (before[c] > 0) landBefore++;
    }
    assert.ok(changed > 0 && changed < 0.05 * n, `the start differs on ${changed} of ${n} cells`);
    // (A cone reaches 60 km, it may stand 40 km off its place on the track, and a cell here is some 40 km across.)
    assert.ok(farthest < 150e3, `every cell that differs lies within ${(farthest / 1e3).toFixed(0)} km of a hotspot volcano`);
    assert.ok(highNow < highBefore, `the highest of them stands ${highNow.toFixed(0)} m now, ${highBefore.toFixed(0)} m before`);
    assert.ok(landNow > 0 && landBefore > 0, `${landNow} of them above the sea now, ${landBefore} before`);
  } finally { TRIAL.hotFlat = set.flat; }
});

/** A source without its lesser plumes' volcanoes (D335). */
function withoutLesser(src: ReliefSource): ReliefSource {
  const keep: number[] = [];
  for (let v = 0; v < src.points.kind.length; v++) if (src.points.kind[v] !== POINT.lesser) keep.push(v);
  const size = src.points.size;
  return { ...src, points: {
    xyz: Float32Array.from(keep.flatMap((v) => [src.points.xyz[3 * v], src.points.xyz[3 * v + 1], src.points.xyz[3 * v + 2]])),
    kind: Uint8Array.from(keep, (v) => src.points.kind[v]), age: Float32Array.from(keep, (v) => src.points.age[v]),
    ...(size ? { size: Float32Array.from(keep, (v) => size[v]) } : {}),
  } };
}

test('(D335) the lesser plumes\' volcanoes: seamounts and small islands on the sea floor; no land of the start is touched, nothing is lowered, only the sea near them starts otherwise; a weaker plume\'s stand lower', async () => {
  const src = await source(), { pos } = topGraph(src.radiusKm), n = pos.length / 3, R = src.radiusKm * 1000;
  const less: number[] = [], all: number[] = [];
  for (let v = 0; v < src.points.kind.length; v++) { if (src.points.kind[v] === POINT.lesser) less.push(v); if (src.points.kind[v] !== POINT.arc) all.push(v); }
  assert.ok(less.length > 100 && src.points.size, `${less.length} volcanoes of lesser plumes on the planet, each with its plume's strength`);
  const now = reliefTop(src, 1).start, before = reliefTop(withoutLesser(src), 1).start;
  let changed = 0, farthest = 0, lowered = 0, landTouched = 0, raisedToLand = 0;
  for (let c = 0; c < n; c++) {
    if (now[c] === before[c]) continue;
    changed++;
    if (now[c] < before[c]) lowered++;
    if (before[c] >= 0) landTouched++;
    if (now[c] > 0) raisedToLand++;
    let best = Infinity;
    for (const v of all) best = Math.min(best, Math.acos(Math.max(-1, Math.min(1, pos[3 * c] * src.points.xyz[3 * v] + pos[3 * c + 1] * src.points.xyz[3 * v + 1] + pos[3 * c + 2] * src.points.xyz[3 * v + 2]))) * R);
    farthest = Math.max(farthest, best);
  }
  assert.ok(changed > 0 && changed < 0.1 * n, `the start differs on ${changed} of ${n} cells`);
  assert.equal(lowered, 0, 'nothing stands lower for them');
  assert.equal(landTouched, 0, 'no land of the start is touched');
  assert.ok(raisedToLand > 0 && raisedToLand < 0.05 * changed, `${raisedToLand} of the ${changed} cells stand above the sea: islands, the rest seamounts`);
  assert.ok(farthest < 150e3, `every cell that differs lies within ${(farthest / 1e3).toFixed(0)} km of a plume's volcano`);
  // Every lesser plume half as strong: lower seamounts, fewer islands.
  const size = src.points.size!, weak = { ...src, points: { ...src.points, size: Float32Array.from(size, (s, v) => (src.points.kind[v] === POINT.lesser ? 0.5 * s : s)) } };
  const low = reliefTop(weak, 1).start;
  let islands = 0, islandsWeak = 0, higher = 0;
  for (let c = 0; c < n; c++) {
    if (before[c] < 0 && now[c] > 0) islands++;
    if (before[c] < 0 && low[c] > 0) islandsWeak++;
    if (low[c] > now[c]) higher++;
  }
  assert.equal(higher, 0, 'half as strong: nothing higher');
  assert.ok(islandsWeak < islands, `cells above the sea: ${islands}, ${islandsWeak} with the plumes half as strong`);
});

test('a tile at the relief\'s level: the same whoever makes it, here or through a worker\'s way; as made away from its edges, blended with the tile beyond within a band of each join', async () => {
  const src = await source(), opts = { topSteps: 6, steps: 6 };
  const a = new DetailPlanet(src, opts);
  a.ensureTop();
  // (A tile of land: the test planet's at 20° W, 10° N since its plates are D319's (100° E with D301's); on deep
  // sea floor, as flat as a metre a cell, a join shows as a ramp of a few metres a cell under either law.)
  const t = tileAt(RELIEF, dirOf(-20, 10));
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

test('(D343) at the relief\'s level a stream cuts a valley of its own from 200 km² of drainage: the land between the rivers is cut up, rougher from cell to cell than with valleys from 800 km² only; land and sea and the land\'s height as they were; High\'s own setting as it was', async () => {
  assert.equal(SETTINGS[RELIEF].channelArea, 2e8);
  assert.equal(SETTINGS[HIGH].channelArea, 4e8);
  const src = await source(), t = tileAt(RELIEF, dirOf(-20, 10));
  const make = (channel: number) => {
    const was = TRIAL.channel;
    TRIAL.channel = channel;
    try { const d = new DetailPlanet(src, { topSteps: 6, steps: 12 }); d.ensureTop(); return d.ensure(RELIEF, t.face, t.x, t.y).h; } finally { TRIAL.channel = was; }
  };
  // (The bench's switch at 4: valleys from 800 km², the relief before.)
  const now = make(1), before = make(4);
  const of = (h: Float32Array) => {
    let land = 0, sum = 0, rough = 0, k = 0;
    for (let j = 1; j < T - 1; j++) for (let i = 1; i < T - 1; i++) {
      const c = j * T + i;
      if (h[c] <= 0) continue;
      land++; sum += h[c];
      if (h[c - 1] > 0 && h[c + 1] > 0 && h[c - T] > 0 && h[c + T] > 0) { rough += Math.abs(h[c] - (h[c - 1] + h[c + 1] + h[c - T] + h[c + T]) / 4); k++; }
    }
    return { land: land / ((T - 2) * (T - 2)), mean: sum / land, rough: rough / k };
  };
  const a = of(now), b = of(before);
  assert.ok(a.land > 0.3, `a tile with land (${(100 * a.land).toFixed(0)} %)`);
  assert.ok(a.rough > 1.5 * b.rough, `rougher from cell to cell: ${a.rough.toFixed(1)} m against ${b.rough.toFixed(1)} m`);
  assert.ok(Math.abs(a.land - b.land) < 0.01, `the land's share: ${(100 * a.land).toFixed(1)} % against ${(100 * b.land).toFixed(1)} %`);
  assert.ok(Math.abs(a.mean - b.mean) < 0.03 * b.mean + 5, `the land's mean height: ${a.mean.toFixed(0)} m against ${b.mean.toFixed(0)} m`);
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

test('High (D283): a tile at 2.5 km made from the relief at 5 km, the same whoever makes it, as the relief on average and finer; tiles made through workers and blended at their joins as they come, none left in hand', async (ctx) => {
  const src = await source(), top = reliefTop(src, 6), N3 = faceCells(RELIEF), N4 = faceCells(HIGH);
  // A place with coast and hills (by the coarsest level: under the first High tile, land on near half, the highest
  // over 500 m); four of the relief's tiles (2 × 2) round it, blended where they join: the relief at 5 km there, its
  // water and its ways.
  const N0 = faceCells(0);
  let f = 0, x3 = 0, y3 = 0, best = Infinity;
  for (let ff = 0; ff < 6; ff++) for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    let landN = 0, hi = -Infinity;
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const v = top.h[(ff * N0 + y * 32 + 16 + j) * N0 + x * 32 + 16 + i]; if (v > 0) landN++; hi = Math.max(hi, v); }
    const score = Math.abs(landN / 256 - 0.5);
    if (hi > 500 && score < best) { best = score; f = ff; x3 = x; y3 = y; }
  }
  const raw = new Map<string, ReliefTile>();
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) raw.set(`${f}/${x3 + dx}/${y3 + dy}`, reliefTile({ face: f, x: x3 + dx, y: y3 + dy, src, window: topWindowOf(top, f, x3 + dx, y3 + dy), steps: 6 }));
  const coarse = { radiusKm: src.radiusKm, N: N3, data: new Int16Array(6 * N3 * N3) }, flow = { Q: new Float32Array(6 * N3 * N3), dir: new Int8Array(6 * N3 * N3) };
  for (const [key, r] of raw) {
    const [ff, x, y] = key.split('/').map(Number), h = bakeTile(ff, x, y, (q) => raw.get(`${q.face}/${q.x}/${q.y}`)?.h);
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const c = (ff * N3 + y * T + j) * N3 + x * T + i, k = j * T + i; coarse.data[c] = Math.round(h[k]); flow.Q[c] = r.Q[k]; flow.dir[c] = r.dir[k]; }
  }
  // Two High tiles side by side, their windows within those four.
  const A: ReliefTileId = { face: f, x: 2 * x3 + 1, y: 2 * y3 + 1 }, B: ReliefTileId = { face: f, x: 2 * x3 + 2, y: 2 * y3 + 1 };
  const jobOf = (q: ReliefTileId): ReliefJob => ({
    ...q, src, level: HIGH, steps: 6, heightsOnly: true,
    window: parentWindowOf(HIGH, q.face, q.x, q.y, (w, k) => {
      const c = (w.f[k] * N3 + w.gj[k]) * N3 + w.gi[k];
      assert.ok(w.f[k] === f && w.gi[k] >= x3 * T && w.gi[k] < (x3 + 2) * T && w.gj[k] >= y3 * T && w.gj[k] < (y3 + 2) * T, 'the window within the four tiles');
      w.h[k] = coarse.data[c]; w.Q[k] = flow.Q[c]; w.dir[k] = flow.dir[c];
    }),
  });
  const a = reliefTile(jobOf(A)), b = reliefTile(jobOf(B));
  assert.equal(a.h.length, KEPT * KEPT);
  // A pure function of its job: through a worker's way, the same.
  const other = (await new LocalExecutor().run('reliefTile', jobOf(A))) as ReliefTile;
  assert.ok(other.h.every((v, k) => v === a.h[k]), 'the same heights');
  // Each 2 × 2 of its cells, on average, the relief's cell: land and sea the same, heights within some tens of metres.
  let cells = 0, agree = 0, land = 0, diff = 0, bias = 0;
  for (let j = 0; j < T; j += 2) for (let i = 0; i < T; i += 2) {
    const k = (j + BAND) * KEPT + i + BAND, m = (a.h[k] + a.h[k + 1] + a.h[k + KEPT] + a.h[k + KEPT + 1]) / 4;
    const v = coarse.data[(f * N3 + (A.y * T + j) / 2) * N3 + (A.x * T + i) / 2];
    cells++; if ((m > 0) === (v > 0)) agree++;
    if (v > 0) { land++; diff += Math.abs(m - v); bias += m - v; }
  }
  ctx.diagnostic(`land and sea the same on ${(100 * agree / cells).toFixed(1)} %; ${land} land cells within ${(diff / land).toFixed(1)} m (on average ${(bias / land).toFixed(1)} m)`);
  assert.ok(agree / cells > 0.97, `land and sea the same on ${(100 * agree / cells).toFixed(1)} %`);
  assert.ok(land > 2000 && land < 14000 && diff / land < 60 && Math.abs(bias / land) < 15, `${land} land cells within ${(diff / land).toFixed(1)} m (on average ${(bias / land).toFixed(1)} m)`);
  // Finer: its land rougher from cell to cell (each cell against the four beside it) than the relief at 5 km read
  // smoothly at the same cells. (Not steeper everywhere: on a plain the finer level has nothing to steepen, D298.)
  const steep = (h: (i: number, j: number) => number) => { let s = 0, n = 0; for (let j = 1; j < T - 1; j++) for (let i = 1; i < T - 1; i++) { if (!(h(i, j) > 0)) continue; s += Math.abs(h(i + 1, j) + h(i - 1, j) + h(i, j + 1) + h(i, j - 1) - 4 * h(i, j)); n++; } return s / Math.max(1, n); };
  const fineSteep = steep((i, j) => a.h[(j + BAND) * KEPT + i + BAND]);
  const coarseSteep = steep((i, j) => {
    const x = (A.x * T + i + 0.5) / 2 - 0.5, y = (A.y * T + j + 0.5) / 2 - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0, c = (f * N3 + y0) * N3 + x0, d = coarse.data;
    return (d[c] * (1 - tx) + d[c + 1] * tx) * (1 - ty) + (d[c + N3] * (1 - tx) + d[c + N3 + 1] * tx) * ty;
  });
  ctx.diagnostic(`a cell ${fineSteep.toFixed(1)} m off the four beside it at 2.5 km, ${coarseSteep.toFixed(1)} m read smoothly from 5 km`);
  assert.ok(fineSteep > 1.05 * coarseSteep, `a cell ${fineSteep.toFixed(1)} m off the four beside it at 2.5 km, ${coarseSteep.toFixed(1)} m read smoothly from 5 km`);
  // Through an executor (one tile at a time): each blended at its joins once both are made, none left in hand; the
  // heights as made and blended one by one; the two meeting at their join.
  const { map: fine, held } = await refineRelief(coarse, src, flow, new LocalExecutor(), { tiles: [A, B], steps: 6, inFlight: 1 });
  assert.equal(fine.N, N4);
  assert.ok(held <= 2, `${held} tiles in hand at most`);
  const of = (q: ReliefTileId) => (q.face === f && q.y === A.y ? (q.x === A.x ? a.h : q.x === B.x ? b.h : undefined) : undefined);
  for (const q of [A, B]) {
    const h = bakeTile(q.face, q.x, q.y, of, HIGH);
    let same = 0, n = 0;
    for (let j = 0; j < T; j += 7) for (let i = 0; i < T; i += 3) { n++; if (fine.data[(f * N4 + q.y * T + j) * N4 + q.x * T + i] === Math.round(h[j * T + i])) same++; }
    assert.equal(same, n, 'as made and blended one by one');
  }
  // (The step across the join no larger than each tile, made by itself, has there: no seam.)
  let join = 0, own = 0;
  for (let j = 0; j < T; j++) {
    const row = (f * N4 + A.y * T + j) * N4, k = (j + BAND) * KEPT;
    join += Math.abs(fine.data[row + B.x * T] - fine.data[row + B.x * T - 1]);
    own += (Math.abs(a.h[k + BAND + T] - a.h[k + BAND + T - 1]) + Math.abs(b.h[k + BAND] - b.h[k + BAND - 1])) / 2;
  }
  ctx.diagnostic(`${held} tiles in hand at most; ${(join / T).toFixed(1)} m across the join, each tile by itself ${(own / T).toFixed(1)} m there`);
  assert.ok(join < 1.25 * own + 2 * T, `${(join / T).toFixed(1)} m across the join, each tile by itself ${(own / T).toFixed(1)} m there`);
});

test('an arc stands behind its trench as the Earth\'s do (D321): 140 km in the middle, from 40 to 280 km along a trench, whatever the slab\'s dip', () => {
  const gaps: number[] = [];
  for (let along = 0; along < 40_000e3; along += 50e3) gaps.push(arcGapAt(along) / 1000);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length, least = Math.min(...gaps), most = Math.max(...gaps);
  assert.ok(least >= 40 && most <= 280, `${least.toFixed(0)} to ${most.toFixed(0)} km`);
  assert.ok(mean > 120 && mean < 160 && most - least > 100, `${mean.toFixed(0)} km in the mean, from ${least.toFixed(0)} to ${most.toFixed(0)}`);
  // (Smoothly along the trench: no jumps from one 50 km to the next.)
  let jump = 0;
  for (let k = 1; k < gaps.length; k++) jump = Math.max(jump, Math.abs(gaps[k] - gaps[k - 1]));
  assert.ok(jump < 40, `${jump.toFixed(0)} km at most between places 50 km apart`);
});
