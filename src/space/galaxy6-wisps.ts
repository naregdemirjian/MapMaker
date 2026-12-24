import type { Card6, MakeJob, Pic } from './galaxy6-card.ts';

// Look 6 of the galaxies (D3017): the wisps the broad part of the dust is made of. A broad lane is no smooth sheet but many
// clouds at unequal heights, drawn out by the gas's own stirring. A sheet that heaved in small waves stood in for them: seen
// from low down a wave's crest hid behind itself and drew one smooth bar, as if sprayed. Now the sheet lies calm, and this
// tells how each column's dust is shared out over the heights: a body of numbers whose mean is one in every column (weighed
// by the sheet's own bell), so that from above nothing changes. It is laid side by side over the galaxy, turned out of its
// axes and moved by its lot; the columns it shares out are nowhere the same.

/**
 * Cells a side and heights; how wide the body is (units; 2.7 kiloparsecs in the Milky Way) and how many of the sheet's depths
 * it reaches up and down; one such depth as the stirring sees it (units); the most a cell holds against the mean; how
 * unequal the clouds are. `eddies`: how many waves the stirring's two sizes have in its width, and how far they carry (units);
 * `sizes`: the clouds' waves in its width, and how much of each.
 */
export const WISPS = {
  n: 192, high: 24, side: 3.2, top: 3, depth: 0.06, most: 6, rough: 1.5,
  eddies: [[11, 0.055], [31, 0.018]] as ReadonlyArray<readonly [number, number]>, sizes: [[7, 1], [13, 0.8], [27, 0.6], [53, 0.42]] as ReadonlyArray<readonly [number, number]>,
};
export type Wisps = typeof WISPS;

/** A way for each point of a lattice: one of the twelve from a cube's middle to its edges. */
const WX = Float64Array.of(1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0), WY = Float64Array.of(1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1), WZ = Float64Array.of(0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1);
const hash = (i: number, j: number, k: number, s: number): number => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 83492791) + Math.imul(s, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
/** Soft waves (spread about one) that begin again after `m` of them in x and y; `deep`: how many of them up and down. */
export class Waves {
  private m: number; private deep: number; private ways: Uint8Array;
  constructor(m: number, deep: number, seed: number) {
    this.m = m; this.deep = Math.ceil(deep) + 1; const high = 2 * this.deep + 1; this.ways = new Uint8Array(m * m * high);
    for (let k = 0; k < high; k++) for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) this.ways[(k * m + j) * m + i] = hash(i, j, k, seed) % 12;
  }
  /** x, y from 0 to the lattice's width (beyond it: again), z about the middle. */
  at(x: number, y: number, z: number): number {
    const { m, ways } = this, i = Math.floor(x), j = Math.floor(y), k = Math.min(Math.max(Math.floor(z), -this.deep), this.deep - 1), a = x - i, b = y - j, c = z - k, a1 = a - 1, b1 = b - 1, c1 = c - 1;
    const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), w = c * c * c * (c * (c * 6 - 15) + 10);
    const i0 = ((i % m) + m) % m, i1 = i0 + 1 === m ? 0 : i0 + 1, j0 = ((j % m) + m) % m, j1 = j0 + 1 === m ? 0 : j0 + 1, low = (k + this.deep) * m, r0 = (low + j0) * m, r1 = (low + j1) * m, up = m * m;
    let g = ways[r0 + i0]!; const p000 = WX[g]! * a + WY[g]! * b + WZ[g]! * c; g = ways[r0 + i1]!; const p100 = WX[g]! * a1 + WY[g]! * b + WZ[g]! * c;
    g = ways[r1 + i0]!; const p010 = WX[g]! * a + WY[g]! * b1 + WZ[g]! * c; g = ways[r1 + i1]!; const p110 = WX[g]! * a1 + WY[g]! * b1 + WZ[g]! * c;
    g = ways[r0 + i0 + up]!; const p001 = WX[g]! * a + WY[g]! * b + WZ[g]! * c1; g = ways[r0 + i1 + up]!; const p101 = WX[g]! * a1 + WY[g]! * b + WZ[g]! * c1;
    g = ways[r1 + i0 + up]!; const p011 = WX[g]! * a + WY[g]! * b1 + WZ[g]! * c1; g = ways[r1 + i1 + up]!; const p111 = WX[g]! * a1 + WY[g]! * b1 + WZ[g]! * c1;
    const y0 = p000 + u * (p100 - p000), y1 = p010 + u * (p110 - p010), y2 = p001 + u * (p101 - p001), y3 = p011 + u * (p111 - p011), z0 = y0 + v * (y1 - y0);
    return 3.7 * (z0 + w * (y2 + v * (y3 - y2) - z0));
  }
}

/** The body, made a few rows at a time: `cells(from, n)` works them out, `shared()` shares each column's dust out and gives the bytes (255: `most`). */
export class WispBody {
  readonly cells: number; private W: Wisps; private raw: Float32Array; private eddies: Waves[][]; private sizes: Waves[];
  constructor(W: Wisps = WISPS) {
    this.W = W; this.cells = W.n * W.n * W.high; this.raw = new Float32Array(this.cells); const far = W.eddies.reduce((s, [, f]) => s + 3 * f, W.top * W.depth);
    this.eddies = W.eddies.map(([m], i) => [0, 1, 2].map((q) => new Waves(m, (far * m) / W.side, 5000 + 10 * i + q))); this.sizes = W.sizes.map(([m], i) => new Waves(m, (far * m) / W.side, 5100 + i));
  }
  /** How high a slice lies (in the sheet's depths). */
  private height(k: number): number { return (((k + 0.5) / this.W.high) * 2 - 1) * this.W.top; }
  work(from: number, n: number): void {
    const { W, raw, eddies, sizes } = this, N = W.n, one = 1 / Math.hypot(...W.sizes.map(([, a]) => a));
    for (let c = from; c < from + n; c++) {
      const i = c % N, j = Math.floor(c / N) % N, u = this.height(Math.floor(c / (N * N))), t = Math.min(Math.max((Math.abs(u) - 2.2) / 0.7, 0), 1), rough = W.rough * (1 - t); if (rough <= 0) { raw[c] = 1; continue; }          // (at its top and bottom it is even, and joins on to nothing)
      let x = (i + 0.5) / N, y = (j + 0.5) / N, z = (u * W.depth) / W.side;
      for (let e = 0; e < eddies.length; e++) { const [m, far] = W.eddies[e]!, f = far / W.side, [p, q, r] = eddies[e]!, X = x * m, Y = y * m, Z = z * m; x += f * p!.at(X, Y, Z); y += f * q!.at(X, Y, Z); z += 0.5 * f * r!.at(X, Y, Z); }
      let v = 0; for (let s = 0; s < sizes.length; s++) { const [m, a] = W.sizes[s]!; v += a * sizes[s]!.at(x * m, y * m, z * m); }
      raw[c] = Math.min(Math.exp(rough * one * v - 0.5 * rough * rough), W.most);
    }
  }
  shared(): Uint8Array {
    const { W, raw } = this, n = W.n * W.n, bells = Array.from({ length: W.high }, (_, k) => Math.exp(-0.5 * this.height(k) ** 2)), all = bells.reduce((a, b) => a + b, 0), sum = new Float32Array(n), out = new Uint8Array(this.cells);
    for (let k = 0; k < W.high; k++) { const b = bells[k]! / all; for (let i = 0; i < n; i++) sum[i]! += b * raw[k * n + i]!; }
    // (what is over the most a cell can hold goes to the column's other cells)
    for (let i = 0; i < n; i++) for (let turn = 0; turn < 20; turn++) { let s = 0; for (let k = 0; k < W.high; k++) s += (bells[k]! / all) * Math.min(raw[k * n + i]! / sum[i]!, W.most); if (s > 0.995) break; sum[i]! *= s; }
    for (let k = 0; k < W.high; k++) for (let i = 0; i < n; i++) out[k * n + i] = Math.min(Math.round((255 * raw[k * n + i]!) / (sum[i]! * W.most)), 255);
    return out;
  }
}

/** The bytes, once worked out, serve every galaxy. */
let body: Uint8Array | null = null, making: { b: WispBody; done: number } | null = null;
/** Works the body out (if that is not yet done) and gives it as a picture on the card. */
export function wispJobs(card: Card6, then: (p: Pic) => void): MakeJob[] {
  const { n, high } = WISPS, cells = n * n * high;
  return [
    // (two galaxies may be at it by turns: each does what is not yet done)
    ...(body ? [] : [{ kind: 'births', units: cells, step: 4 * n, weight: 8, draw: (from: number, many: number) => { if (body) return; making ??= { b: new WispBody(), done: 0 }; if (from + many > making.done) { making.b.work(making.done, from + many - making.done); making.done = from + many; } } } satisfies MakeJob]),
    card.once(() => { if (!body) { body = making!.b.shared(); making = null; } then(card.body(n, high, body)); }),
  ];
}
/** How the programs find a place's wisps (galaxy6-photo-glsl.ts): the turn and one over the width, and where it begins, by the galaxy's lot. */
export const wispAt = (lot: number): [number, number, number, number] => { const a = 0.5 + (hash(lot, 0, 0, 5200) % 1024) / 1024, s = WISPS.side; return [Math.cos(a) / s, Math.sin(a) / s, (hash(lot, 1, 0, 5200) % 4096) / 4096, (hash(lot, 2, 0, 5200) % 4096) / 4096]; };
