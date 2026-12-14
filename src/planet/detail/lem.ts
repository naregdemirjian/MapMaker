// The landscape model of a planet's detailed map (D276): on any set of cells joined to their neighbours (a tile of a
// face of the cube with its margin, or the whole planet at the coarsest level), rivers cut and what they carry
// settles again, over uplift, for a span of time in steps:
//
//  - water runs to the lowest way out, hollows filled on the way (Priority-Flood: Barnes, Lehman and Mulla 2014), each
//    cell's way down chosen among the lower neighbours as often as each is steep, fixed for the place;
//  - rivers cut by the stream-power law and what they carry settles where the flow is weak for its load (Yuan and
//    others 2019: dh/dt = U − K Q^m S + G Qs / A), solved implicitly from the outlets up (Braun and Willett 2013),
//    a few times over for the load; a hollow on the way is a lake, which takes what comes in until it brims; and only
//    water gathered from several cells cuts a valley of its own (a cell is itself a patch of smaller valleys);
//  - no slope steeper than the ground stands; soil creep wears the slopes of a cell's size;
//  - isostasy: of what is worn away (or laid down) the crust gives back (or sinks by) most, over the reach of its
//    stiffness (here the foundation's cells, spread smoothly between them);
//  - the sea's cells are the base level: their surface at the sea's level, so the land is never cut below it.
import { route, type ErodeGraph } from './erode.ts';
import { LemKernel } from './lem-kernel.ts';

/** Where water runs: each cell's receiver (itself for an outlet), the cells from the outlets up (`count` of them), each cell's height with hollows filled and the length of its way down. */
export interface Routed { receiver: Int32Array; order: Int32Array; filled: Float64Array; rdist: Float32Array; count: number }

export interface LemInput {
  graph: ErodeGraph;
  /** Heights (m), worked on in place. */
  h: Float32Array;
  /** Each cell's area (m²), the water running off it (m a year) and what flows in from beyond (m³ a year). */
  area: Float32Array;
  runoff: Float32Array;
  inject?: Float32Array | null;
  /** Uplift (m a year: the caller may change it between steps) and erodibility (for Q in m³ a year; 0 under ice). */
  U: Float32Array;
  K: Float32Array;
  /** Cells held where they are (a tile's edge): outlets for what reaches them. */
  held: Uint8Array;
  /** Per cell, a number from 0 to 1 fixed for its place: which way down where there is a choice. */
  pick?: Float32Array | null;
  /**
   * Groups (the foundation's cells): each cell's own (−1 for none), and how a group's value spreads to its cells
   * (`spreadK` groups and weights a cell, the weights adding up to 1).
   */
  group: Int32Array;
  groups: number;
  spreadK: number;
  spreadIdx: Int32Array;
  spreadW: Float32Array;
}

export interface LemParams {
  /** Years a step. */
  dt: number;
  /** The water's power in the stream-power law (E = K Q^m S). */
  m: number;
  /** How readily what is carried settles (Yuan and others 2019: 1 is much, 0 none). */
  G: number;
  /** The steepest slope the ground stands (m/m). */
  Sc: number;
  /** Cells' worth of drainage below which water does not cut a valley of its own. */
  channelCells: number;
  /** Soil creep (m² a year). */
  D: number;
  /** The share of what is worn away that the crust gives back. */
  iso: number;
  /** Times the load is worked out again within a step. */
  iters: number;
  /** The sea's level (m); none on a world without a sea. */
  seaLevel: number;
  noSea?: boolean;
  /**
   * (D296) Hollows fill as they sink: where the crust sinks under a hollow, what rivers and still water lay down
   * keeps its floor where it was (a basin on sinking crust is a plain of what was laid down in it), so that no
   * hollow deepens without end.
   */
  basinsFill?: boolean;
  /**
   * (D312, D313) While the sea stands low (`seaLevel` under `drownSea`), only a river great enough cuts its cell below
   * `drownSea`, the sea's level afterwards: a cell is kilometres wide and a small stream's valley is not, so the
   * stream's cut does not make the cell sea when the sea returns. No cutting below `drownSea` under `drownQ[0]`
   * m³ a year of water, down to `seaLevel` from `drownQ[1]`, between them by the water's logarithm.
   */
  drownQ?: [number, number] | null;
  drownSea?: number;
}

export class Lem {
  readonly inp: LemInput;
  readonly n: number;
  /** Water through each cell (m³ a year) and where it goes (the cell itself for an outlet), as of the last step. */
  readonly Q: Float64Array;
  receiver: Int32Array;
  private A: Float64Array; private qin: Float64Array; private old: Float32Array; private tmp: Float32Array; private stay: Uint8Array;
  private gsum: Float64Array; private garea: Float64Array;
  // (D345) Kept between steps: which cells the sea covers this step; each way's length squared, the shortest way's
  // length, and the steepest drop along each way for the steepest slope last asked for.
  private seaNow: Uint8Array; private dist2: Float64Array; private minDist: number; private drop: Float64Array; private dropSc = NaN;
  private routed: ReturnType<typeof route> | null = null;
  // (D345) The same work as WebAssembly, where it can be (lem-kernel.ts); what it routes is kept here.
  private readonly kernel: LemKernel | null; private kept: Routed | null = null;

  constructor(inp: LemInput) {
    this.inp = inp; const n = (this.n = inp.graph.n);
    this.Q = new Float64Array(n); this.A = new Float64Array(n); this.qin = new Float64Array(n);
    this.old = new Float32Array(n); this.tmp = new Float32Array(n); this.stay = new Uint8Array(n);
    this.gsum = new Float64Array(inp.groups); this.garea = new Float64Array(inp.groups);
    this.receiver = new Int32Array(n);
    const dist = inp.graph.dist, E = dist.length;
    this.seaNow = new Uint8Array(n); this.dist2 = new Float64Array(E); this.drop = new Float64Array(E);
    let minD = Infinity;
    for (let e = 0; e < E; e++) { this.dist2[e] = dist[e] * dist[e]; if (dist[e] < minD) minD = dist[e]; }
    this.minDist = minD;
    this.kernel = LemKernel.for(inp);
  }

  /** Where water runs now: each cell's receiver, the cells from the outlets up, and how much flows through each. */
  flow(p: LemParams): Routed {
    const { graph, h, held, pick, area, runoff, inject } = this.inp, n = this.n;
    if (this.kernel) {
      const out = (this.kept ??= { receiver: this.receiver, order: new Int32Array(n), filled: new Float64Array(n), rdist: new Float32Array(n), count: 0 });
      out.count = this.kernel.flow(p, out, this.Q);
      return out;
    }
    this.routed = route(graph, h, held, p.seaLevel, !!p.noSea, this.routed, pick ?? null);
    const { receiver, order, count } = this.routed, Q = this.Q, A = this.A;
    for (let c = 0; c < n; c++) { A[c] = area[c]; Q[c] = Math.max(0, runoff[c]) * area[c] + (inject ? inject[c] : 0); }
    for (let i = count - 1; i >= 0; i--) { const c = order[i], r = receiver[c]; if (r !== c) { A[r] += A[c]; Q[r] += Q[c]; } }
    this.receiver = receiver;
    return this.routed;
  }

  /** One step of `p.dt` years. */
  step(p: LemParams): void {
    if (this.kernel) { this.kernel.step(p, this.receiver, this.Q); return; }
    const inp = this.inp, { graph, h, held, area, U, K } = inp, n = this.n, sea = p.seaLevel, dry = !!p.noSea;
    const { receiver, order, filled, rdist, count } = this.flow(p);
    const A = this.A, Q = this.Q, qin = this.qin, old = this.old, fill = !!p.basinsFill, stay = this.stay;
    const top = p.drownSea ?? 0, drown = !dry && p.drownQ && sea < top ? p.drownQ : null;
    old.set(h);
    if (fill) stay.fill(0);
    qin.fill(0);
    // (Which cells the sea covers through this step, read once: as their heights were when it began.)
    const seaNow = this.seaNow;
    if (dry) seaNow.fill(0); else for (let c = 0; c < n; c++) seaNow[c] = old[c] < sea ? 1 : 0;
    for (let it = 0; it < p.iters; it++) {
      // From the outlets up, with the load coming in as the last time round left it.
      for (let i = 0; i < count; i++) {
        const c = order[i], r = receiver[c];
        if (r === c) { h[c] = old[c]; continue; }
        const h0 = old[c], hr = !dry && h[r] < sea ? sea : h[r];
        if (filled[c] > h0 + 1e-6) {
          // A lake (or a hollow on the way to one): no cutting; what comes in settles, up to the brim.
          if (fill && U[c] < 0) { stay[c] = 1; h[c] = Math.min(filled[c], h0 + (p.dt * qin[c]) / area[c]); } else h[c] = Math.min(filled[c], h0 + (p.dt * qin[c]) / area[c] + p.dt * U[c]);
          continue;
        }
        const F = A[c] < p.channelCells * area[c] ? 0 : (K[c] * p.dt * (p.m === 0.5 ? Math.sqrt(Q[c]) : Math.pow(Q[c], p.m))) / rdist[c];
        const g = (p.G * area[c]) / A[c];
        let d = (p.dt * U[c] * (1 + g) - F * (h0 - hr) + (p.dt * p.G * qin[c]) / A[c]) / (1 + F + g);
        // (Never cut below its way out.)
        if (h0 + d < hr) d = hr - h0;
        if (drown && h0 + d < top) {
          const t = Q[c] <= drown[0] ? 0 : Q[c] >= drown[1] ? 1 : Math.log(Q[c] / drown[0]) / Math.log(drown[1] / drown[0]);
          const floor = top + t * (sea - top);
          // (No lower than that; and where the cell already lies lower, no lower still.)
          d = Math.max(d, Math.min(0, floor - h0));
        }
        h[c] = h0 + d;
      }
      // What each cell sends on: what came in, and what it lost (less what it kept).
      qin.fill(0);
      for (let i = count - 1; i >= 0; i--) {
        const c = order[i], r = receiver[c];
        if (r === c) continue;
        const out = qin[c] + ((stay[c] ? 0 : U[c]) - (h[c] - old[c]) / p.dt) * area[c];
        if (out > 0) qin[r] += out;
      }
    }
    for (let c = 0; c < n; c++) if (held[c]) h[c] = old[c];
    const { nbrStart, nbr, dist } = graph;
    // Slopes no steeper than the ground stands: rock above the limit falls to the lower side (into the sea, if the
    // lower side is sea: there it is gone), back and forth across the cells so that no direction is favoured.
    const drop = this.drop;
    if (this.dropSc !== p.Sc) { for (let e = 0; e < dist.length; e++) drop[e] = p.Sc * dist[e]; this.dropSc = p.Sc; }
    for (let pass = 0; pass < 2; pass++) {
      for (let q = 0; q < n; q++) {
        const c = pass ? n - 1 - q : q;
        if (held[c] || seaNow[c]) continue;
        for (let e = nbrStart[c], e1 = nbrStart[c + 1]; e < e1; e++) {
          const j = nbr[e], sj = seaNow[j], hj = sj ? sea : h[j], lim = drop[e];
          if (h[c] - hj <= lim) continue;
          const ex = (h[c] - hj - lim) / 2;
          h[c] -= ex;
          if (!sj && !held[j]) h[j] += ex;
        }
      }
    }
    // Creep: slopes of a cell's size worn by D (the sea's surface the land's edge), in steps short enough to be stable.
    if (p.D > 0) {
      const minD = this.minDist, dist2 = this.dist2;
      const sub = Math.max(1, Math.ceil((p.D * p.dt) / ((minD * minD) / 6))), a = (p.D * p.dt) / sub, lap = this.tmp;
      for (let s = 0; s < sub; s++) {
        for (let c = 0; c < n; c++) {
          lap[c] = 0;
          if (held[c] || seaNow[c]) continue;
          let l = 0;
          const hc = h[c];
          for (let e = nbrStart[c], e1 = nbrStart[c + 1]; e < e1; e++) { const j = nbr[e], hj = seaNow[j] ? sea : h[j]; l += (0.5 * (hj - hc)) / dist2[e]; }
          lap[c] = a * l;
        }
        for (let c = 0; c < n; c++) h[c] += lap[c];
      }
    }
    // Isostasy: the mean worn away (or laid down) over each group's land, spread smoothly and given back.
    if (p.iso > 0) {
      const { group, spreadK, spreadIdx, spreadW } = inp, gs = this.gsum, ga = this.garea;
      gs.fill(0); ga.fill(0);
      for (let c = 0; c < n; c++) {
        const g = group[c];
        if (g < 0 || held[c] || seaNow[c]) continue;
        gs[g] += (old[c] + (stay[c] ? 0 : p.dt * U[c]) - h[c]) * area[c]; ga[g] += area[c];
      }
      for (let g = 0; g < gs.length; g++) gs[g] = ga[g] > 0 ? gs[g] / ga[g] : 0;
      for (let c = 0; c < n; c++) {
        if (held[c] || seaNow[c]) continue;
        let e = 0;
        for (let q = 0; q < spreadK; q++) { const w = spreadW[c * spreadK + q]; if (w) e += w * gs[spreadIdx[c * spreadK + q]]; }
        h[c] += p.iso * e;
      }
    }
  }
}
