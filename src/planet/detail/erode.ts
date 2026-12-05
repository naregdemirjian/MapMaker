// The erosion that gives a planet's detailed map its valleys and ridges (D272). One step of refinement takes heights
// at twice the detail of the level above (smoothly from it, so far with nothing of their own) and lets water work on
// them, on any set of cells joined to their neighbours (a tile of a face of the cube, or the whole planet at its
// coarsest level):
//
//  - Water runs to the lowest neighbour way out, depressions filled on the way (Priority-Flood: Barnes, Lehman and
//    Mulla 2014), to the sea or out of the cells' edge, carrying what runs off each cell (the foundation's own
//    run-off, so a wet land has more water and a desert little) and what flows in from beyond (the level above's).
//  - Rivers cut down by the stream-power law, E = K Q^m S (Whipple and Tucker 1999; m = ½, n = 1), solved implicitly
//    from the outlets upwards (Braun and Willett 2013); not where less flows than a stream needs, not under ice.
//  - Hillslopes: no slope steeper than the ground can stand (rock moved down from where it is), and soil creep.
//  - The level above is kept: after every step, each group of cells is brought back to the height of the one cell
//    of the level above it stands for. So the detail is the level above's ground, cut by its water: averaged back it
//    is the level above, exactly; and rock carried away is made up as uplift would, by raising the group, which is
//    how a mountain range keeps its height while its rivers cut deep valleys into it.
//
// What comes out at steady state is set by physics: where the level above is high and steep the rivers must be
// steep to carry away what uplift brings, and the ridges between them stand at the steepest the rock allows; where
// it is low and flat, little is cut and the plains stay plains.
export interface ErodeGraph {
  n: number;
  /** Neighbours of cell c: nbr[nbrStart[c]] … nbr[nbrStart[c + 1] − 1], at distances dist (metres). */
  nbrStart: Int32Array;
  nbr: Int32Array;
  dist: Float32Array;
}

export interface ErodeParams {
  /** Steps of erosion. */
  steps: number;
  /** Erodibility times a step's length, for discharge in m³ a year and slopes in m/m. */
  Kdt: number;
  /** The least discharge (m³ a year) that cuts a channel; less flows over hillslopes. */
  Qc: number;
  /**
   * The least water, in cells' worth, that cuts a valley of its own at this detail: a cell is itself a patch of
   * smaller valleys, so its own water only wears it down as a whole (which the level above's height makes up).
   */
  gatherCells: number;
  /** The steepest slope the ground stands (m/m). */
  Sc: number;
  /** Soil creep: diffusivity times a step's length (m²). */
  Ddt: number;
  /** The sea's level (m); none on a world with no sea. */
  seaLevel: number;
  noSea?: boolean;
}

export interface ErodeInput {
  graph: ErodeGraph;
  /** Heights to start from (m). */
  h: Float32Array;
  /** Each cell's area (m²) and the water running off it (m a year). */
  area: Float32Array;
  runoff: Float32Array;
  /** Cells whose height is held (the edge of a tile): outlets for the water that reaches them. */
  fixed: Uint8Array;
  /** Water flowing in from beyond the cells (m³ a year), where it enters. */
  inject?: Float32Array | null;
  /** How freely each cell erodes (0 under an ice sheet, 1 bare rock); none for 1 everywhere. */
  erodible?: Float32Array | null;
  /** The steepest each cell's ground stands (m/m), where it is less than `Sc`. */
  steepest?: Float32Array | null;
  /** Per cell, a number from 0 to 1 fixed for its place, choosing among the ways down (none: always the steepest). */
  pick?: Float32Array | null;
  /** Groups kept at their height: each cell's group (−1 for none), the groups' heights, and how a group's change spreads to its cells (k entries per cell: group and weight). */
  group: Int32Array;
  target: Float64Array;
  spreadK: number;
  spreadIdx: Int32Array;
  spreadW: Float32Array;
}

export interface ErodeResult {
  h: Float32Array;
  /** Water flowing through each cell (m³ a year) and where it goes (the cell itself for an outlet). */
  Q: Float32Array;
  receiver: Int32Array;
}

/** A binary heap of cells by height, ties broken by cell, so the order never depends on how the heap is kept. */
class Heap {
  k: Float64Array; v: Int32Array; size = 0;
  constructor(n: number) { this.k = new Float64Array(n); this.v = new Int32Array(n); }
  push(key: number, val: number): void {
    const K = this.k, V = this.v;
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (K[p] < key || (K[p] === key && V[p] < val)) break;
      K[i] = K[p]; V[i] = V[p]; i = p;
    }
    K[i] = key; V[i] = val;
  }
  pop(): number {
    const K = this.k, V = this.v, top = V[0], m = --this.size;
    if (m > 0) {
      const key = K[m], val = V[m];
      let i = 0;
      for (;;) {
        const a = 2 * i + 1;
        if (a >= m) break;
        const b = a + 1;
        let j = a;
        if (b < m && (K[b] < K[a] || (K[b] === K[a] && V[b] < V[a]))) j = b;
        if (K[j] > key || (K[j] === key && V[j] > val)) break;
        K[i] = K[j]; V[i] = V[j]; i = j;
      }
      K[i] = key; V[i] = val;
    }
    return top;
  }
}

/**
 * Where water runs over heights `h`: each cell's receiver (itself for an outlet) and the cells from the outlets up
 * (each after its receiver). Outlets are the held cells and the sea's; with neither, the lowest cell.
 */
export function route(g: ErodeGraph, h: Float32Array, fixed: Uint8Array, seaLevel: number, noSea: boolean, out?: { receiver: Int32Array; order: Int32Array; filled: Float64Array; rdist: Float32Array; heap: Heap; done: Uint8Array } | null, pick?: Float32Array | null) {
  const n = g.n;
  const receiver = out?.receiver ?? new Int32Array(n), order = out?.order ?? new Int32Array(n), filled = out?.filled ?? new Float64Array(n);
  const rdist = out?.rdist ?? new Float32Array(n);
  const heap = out?.heap ?? new Heap(n), done = out?.done ?? new Uint8Array(n);
  receiver.fill(-1); heap.size = 0;
  let any = false;
  const { nbrStart, nbr } = g;
  // (D345: which cells are outlets, read once into `done`: 2 for an outlet, to be made 1 or 0 below.)
  if (noSea) for (let c = 0; c < n; c++) done[c] = fixed[c] ? 2 : 0;
  else for (let c = 0; c < n; c++) done[c] = fixed[c] || h[c] < seaLevel ? 2 : 0;
  for (let c = 0; c < n; c++) {
    if (!done[c]) continue;
    receiver[c] = c; filled[c] = h[c]; any = true;
  }
  for (let c = 0; c < n; c++) {
    if (receiver[c] !== c) continue;
    // (Only outlets with a neighbour to drain into them go round: one among outlets alone gives nothing.)
    let inner = true;
    for (let e = nbrStart[c], e1 = nbrStart[c + 1]; e < e1; e++) if (receiver[nbr[e]] < 0) { inner = false; break; }
    if (inner) done[c] = 1; else { done[c] = 0; heap.push(h[c], c); }
  }
  if (!any) {
    let low = 0;
    for (let c = 1; c < n; c++) if (h[c] < h[low]) low = c;
    receiver[low] = low; filled[low] = h[low]; heap.push(h[low], low);
  }
  let k = 0;
  while (heap.size) {
    const c = heap.pop();
    if (done[c]) continue;
    done[c] = 1;
    order[k++] = c;
    const fc = filled[c];
    for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) {
      const j = nbr[e];
      if (receiver[j] >= 0) continue;
      receiver[j] = c;
      // (Flat or filled ground still drains: the least rise keeps the way out downhill.)
      const f = h[j] > fc ? h[j] : fc + 1e-3;
      filled[j] = f;
      heap.push(f, j);
    }
  }
  // Each cell drains to a neighbour nearer the outlet: the steepest, or (given `pick`, a number from 0 to 1 fixed for
  // each place) one of them chosen as often as it is steep, so that a course is not drawn along the grid's eight
  // directions only (stochastic steepest descent, as real ground's small differences turn water).
  const { dist } = g, sl = new Float64Array(8), to = new Int32Array(8);
  for (let i = 0; i < k; i++) {
    const c = order[i];
    if (receiver[c] === c) continue;
    const fc = filled[c];
    let best = receiver[c], bestS = -Infinity, bestD = 0, m = 0, sum = 0;
    for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) {
      const j = nbr[e], fj = filled[j];
      if (fj >= fc) continue;
      const s = (fc - fj) / dist[e];
      if (s > bestS || (s === bestS && j < best)) { bestS = s; best = j; bestD = dist[e]; }
      if (pick && m < 8) { sl[m] = s * s; to[m] = e; sum += s * s; m++; }
    }
    if (pick && m > 1 && sum > 0) {
      let u = pick[c] * sum;
      for (let q = 0; q < m; q++) { u -= sl[q]; if (u <= 0 || q === m - 1) { best = nbr[to[q]]; bestD = dist[to[q]]; break; } }
    }
    receiver[c] = best;
    rdist[c] = bestD;
  }
  return { receiver, order, filled, rdist, count: k, heap, done };
}

/**
 * How much water flows through each cell: what runs off it and everything upstream. On open slopes water spreads
 * over every lower neighbour (by how steeply it falls to each: Quinn and others 1991), as it does on a
 * real hillside, so that a smooth slope wears evenly rather than in parallel grooves; once it has gathered (more
 * than CHANNEL_CELLS cells' worth) it keeps to one course, the steepest.
 */
export const CHANNEL_CELLS = 30;
export function gather(g: ErodeGraph, r: { receiver: Int32Array; order: Int32Array; filled: Float64Array; count: number }, own: Float64Array, Q: Float64Array): void {
  const { nbrStart, nbr, dist } = g, { receiver, order, filled, count } = r;
  for (let c = 0; c < own.length; c++) Q[c] = own[c];
  const w = new Float64Array(8), to = new Int32Array(8);
  for (let i = count - 1; i >= 0; i--) {
    const c = order[i], rc = receiver[c];
    if (rc === c) continue;
    if (Q[c] >= CHANNEL_CELLS * own[c]) { Q[rc] += Q[c]; continue; }
    const fc = filled[c];
    let k = 0, sum = 0;
    for (let e = nbrStart[c]; e < nbrStart[c + 1] && k < 8; e++) {
      const j = nbr[e], drop = fc - filled[j];
      if (drop <= 0) continue;
      const s = drop / dist[e];
      w[k] = s; to[k] = j; sum += s; k++;
    }
    if (!(sum > 0)) { Q[rc] += Q[c]; continue; }
    for (let q = 0; q < k; q++) Q[to[q]] += (Q[c] * w[q]) / sum;
  }
}


/** Brings each group back to its height (`passes` times: the change spread smoothly closes in on exact). */
export function restoreGroups(inp: ErodeInput, h: Float32Array, passes = 1): void {
  const { group, target, spreadK, spreadIdx, spreadW, area, fixed } = inp, n = h.length, G = target.length;
  const sum = new Float64Array(G), wsum = new Float64Array(G), deficit = new Float64Array(G);
  for (let p = 0; p < passes; p++) {
    sum.fill(0); wsum.fill(0);
    for (let c = 0; c < n; c++) { const gi = group[c]; if (gi >= 0) { sum[gi] += h[c] * area[c]; wsum[gi] += area[c]; } }
    for (let gi = 0; gi < G; gi++) deficit[gi] = wsum[gi] > 0 ? target[gi] - sum[gi] / wsum[gi] : 0;
    for (let c = 0; c < n; c++) {
      if (fixed[c]) continue;
      let d = 0;
      for (let q = 0; q < spreadK; q++) { const w = spreadW[c * spreadK + q]; if (w) d += w * deficit[spreadIdx[c * spreadK + q]]; }
      h[c] += d;
    }
  }
}

/** Each group brought to its height exactly, its remaining difference added evenly to its cells (but held ones). */
export function exactGroups(inp: ErodeInput, h: Float32Array): void {
  const { group, target, area, fixed } = inp, n = h.length, G = target.length;
  const sum = new Float64Array(G), wsum = new Float64Array(G), held = new Float64Array(G), heldW = new Float64Array(G);
  for (let c = 0; c < n; c++) {
    const g = group[c];
    if (g < 0) continue;
    sum[g] += h[c] * area[c]; wsum[g] += area[c];
    if (fixed[c]) { held[g] += h[c] * area[c]; heldW[g] += area[c]; }
  }
  // (The held cells keep their heights: the others make up the whole difference.)
  for (let c = 0; c < n; c++) {
    const g = group[c];
    if (g < 0 || fixed[c] || !(wsum[g] > heldW[g])) continue;
    h[c] += (target[g] * wsum[g] - sum[g]) / (wsum[g] - heldW[g]);
  }
}

export function erode(inp: ErodeInput, p: ErodeParams): ErodeResult {
  const g = inp.graph, n = g.n, { nbrStart, nbr, dist } = g;
  const h = Float32Array.from(inp.h), held = Float32Array.from(inp.h);
  const sea = (c: number) => !p.noSea && h[c] < p.seaLevel;
  const own = new Float64Array(n);
  for (let c = 0; c < n; c++) own[c] = Math.max(0, inp.area[c] * inp.runoff[c]) + (inp.inject ? inp.inject[c] : 0);
  const Q = new Float64Array(n), delta = new Float32Array(n);
  let routed = route(g, h, inp.fixed, p.seaLevel, !!p.noSea, null, inp.pick);
  // Soil creep in substeps short enough to be stable.
  let minD = Infinity;
  for (let e = 0; e < dist.length; e++) if (dist[e] < minD) minD = dist[e];
  const creepSub = Math.max(1, Math.ceil(p.Ddt / ((minD * minD) / 6)));
  for (let step = 0; step < p.steps; step++) {
    if (step > 0) routed = route(g, h, inp.fixed, p.seaLevel, !!p.noSea, routed, inp.pick);
    const { receiver, order, count } = routed;
    // Water: what runs off each cell and flows in, gathered downstream.
    gather(g, routed, own, Q);
    const rlen = routed.rdist;
    // Rivers: implicit stream power from the outlets up.
    for (let i = 0; i < count; i++) {
      const c = order[i], r = receiver[c];
      if (r === c || inp.fixed[c] || sea(c) || Q[c] < p.Qc || Q[c] < p.gatherCells * own[c]) continue;
      const hr = sea(r) ? Math.max(h[r], p.seaLevel) : h[r];
      if (h[c] <= hr) continue;
      const F = (p.Kdt * (inp.erodible ? inp.erodible[c] : 1) * Math.sqrt(Q[c])) / rlen[c];
      h[c] = (h[c] + F * hr) / (1 + F);
    }
    // Hillslopes: none steeper than the ground stands. Rock above the limit falls to the lower side (half the excess
    // each way, so the pair ends at the limit), cell by cell, back and forth across the cells so that no direction is
    // favoured; then creep.
    for (let pass = 0; pass < 3; pass++) {
      const fwd = pass % 2 === 0;
      for (let q = 0; q < n; q++) {
        const c = fwd ? q : n - 1 - q;
        if (inp.fixed[c]) continue;
        const sc = sea(c);
        for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) {
          const j = nbr[e];
          if (inp.fixed[j]) continue;
          const sj = sea(j);
          if (sc && sj) continue;
          const dz = h[c] - h[j], lim = (inp.steepest ? Math.min(p.Sc, 0.5 * (inp.steepest[c] + inp.steepest[j])) : p.Sc) * dist[e];
          if (dz > lim) { const m = (dz - lim) / 2; h[c] -= m; if (!sj) h[j] += m; }
        }
      }
    }
    if (p.Ddt > 0) {
      const a = p.Ddt / creepSub;
      for (let s = 0; s < creepSub; s++) {
        delta.fill(0);
        for (let c = 0; c < n; c++) {
          if (inp.fixed[c] || sea(c)) continue;
          let lap = 0;
          for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) { const j = nbr[e], d = dist[e]; lap += (0.5 * (h[j] - h[c])) / (d * d); }
          delta[c] = a * lap;
        }
        for (let c = 0; c < n; c++) h[c] += delta[c];
      }
    }
    // The level above kept; the held cells as they were.
    restoreGroups(inp, h, 1);
    for (let c = 0; c < n; c++) if (inp.fixed[c]) h[c] = held[c];
  }
  // Exactly the level above at the end: spread smoothly, then what is left of each group's difference (a fraction of a
  // metre to a few metres in steep ground) made up evenly across it.
  restoreGroups(inp, h, 8);
  exactGroups(inp, h);
  const last = route(g, h, inp.fixed, p.seaLevel, !!p.noSea, null, inp.pick);
  gather(g, last, own, Q);
  return { h, Q: Float32Array.from(Q), receiver: last.receiver };
}
