// The landscape model's heavy parts run as WebAssembly (D345; wasm/lem.c: where water runs, and one step of the
// model): a tile's, and the whole planet's at the coarsest level (D389). The same numbers to the last bit as lem.ts
// and erode.ts, which stay the reference and are used wherever WebAssembly cannot be (a browser's main thread, a
// model too large, `LEM_KERNEL.on` false). In the app's own engine the model's loops over typed arrays ran no faster
// for being rewritten; as WebAssembly they take two thirds of the time.
//
// One model at a time holds the worker's kernel's memory: one that finds another has used it since lays its arrays in
// again. A model too large for it has a kernel of its own, with a memory of its own that goes when the model goes
// (D389): the worker's memory, once grown, would keep that size for good.
import { LEM_WASM } from './wasm/lem-wasm.ts';
import type { LemInput, LemParams } from './lem.ts';

/** The bins the flood's waiting cells are kept in (wasm/lem.c BINS). */
const BINS = 32768;
/** `on`: false keeps every model in JavaScript (the tests that hold the two together; and the way out if they ever part). */
export const LEM_KERNEL = { on: true };
/**
 * The most memory a model may take in the worker's kernel (bytes): a tile's takes some 50 MB. (D389) A larger model
 * (the whole planet at the coarsest level, 180 MB) has a kernel of its own, up to OWN_BYTES; one larger still is left
 * to JavaScript.
 */
const MOST_BYTES = 96 * 1024 * 1024, OWN_BYTES = 512 * 1024 * 1024;

interface Wasm {
  memory: WebAssembly.Memory; heapBase: number;
  set(n: number, groups: number, spreadK: number, hasPick: number, table: number): void;
  flow(sea: number, noSea: number): number;
  step(dt: number, m: number, G: number, Sc: number, channelCells: number, D: number, iso: number, iters: number, sea: number, dry: number, fill: number, drown: number, drown0: number, drown1: number, top: number): void;
  owner: object | null;
}
/** The kernel's code, compiled once (null where it cannot be). */
let code: WebAssembly.Module | null | undefined;
/** The worker's kernel, which the models small enough for it take in turn. */
let wasm: Wasm | null | undefined;
/** A kernel with a memory of its own of `pages` pages (64 KiB each); null where there is no WebAssembly. */
function kernelOf(pages: number): Wasm | null {
  if (code === undefined) {
    try {
      const text = atob(LEM_WASM), bytes = new Uint8Array(text.length);
      for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
      // (Compiled at once: allowed in a worker and in Node; a browser's main thread refuses and keeps JavaScript.)
      code = new WebAssembly.Module(bytes);
    } catch { code = null; }
  }
  if (!code) return null;
  const memory = new WebAssembly.Memory({ initial: pages });
  const inst = new WebAssembly.Instance(code, { env: { memory, log: Math.log, pow: Math.pow } });
  const ex = inst.exports as unknown as { lem_set: Wasm['set']; lem_flow: Wasm['flow']; lem_step: Wasm['step']; __heap_base: WebAssembly.Global };
  return { memory, heapBase: Number(ex.__heap_base.value), set: ex.lem_set, flow: ex.lem_flow, step: ex.lem_step, owner: null };
}
function load(): Wasm | null {
  if (wasm !== undefined) return wasm;
  try { wasm = kernelOf(4); } catch { wasm = null; }
  return wasm;
}

/** Where a model's arrays lie in the kernel's memory (bytes from its start), in the order wasm/lem.c `lem_set` reads them. */
const ARRAYS = ['nbrStart', 'nbr', 'dist', 'dist2', 'drop', 'h', 'area', 'runoff', 'inject', 'U', 'K', 'held', 'pick', 'group', 'spreadIdx', 'spreadW', 'receiver', 'order', 'filled', 'rdist', 'heapK', 'heapV', 'done', 'Q', 'A', 'qin', 'old', 'tmp', 'stay', 'seaNow', 'gsum', 'garea', 'nextIn', 'bins'] as const;
type ArrayName = (typeof ARRAYS)[number];

export class LemKernel {
  private readonly w: Wasm;
  private readonly inp: LemInput;
  private readonly at = {} as Record<ArrayName, number>;
  private readonly table: number;
  private readonly n: number;

  /** A kernel for a model, or null where there is none for it. */
  static for(inp: LemInput): LemKernel | null {
    if (!LEM_KERNEL.on) return null;
    const w = load();
    if (!w) return null;
    try { return new LemKernel(w, inp); } catch { return null; }
  }

  private constructor(w: Wasm, inp: LemInput) {
    this.inp = inp;
    const n = (this.n = inp.graph.n), E = inp.graph.nbr.length, G = Math.max(1, inp.groups), S = n * inp.spreadK;
    const size: Record<ArrayName, number> = {
      nbrStart: 4 * (n + 1), nbr: 4 * E, dist: 4 * E, dist2: 8 * E, drop: 8 * E, h: 4 * n, area: 4 * n, runoff: 4 * n, inject: 4 * n, U: 4 * n, K: 4 * n, held: n, pick: 4 * n,
      group: 4 * n, spreadIdx: 4 * S, spreadW: 4 * S, receiver: 4 * n, order: 4 * n, filled: 8 * n, rdist: 4 * n, heapK: 8 * n, heapV: 4 * n, done: n, Q: 8 * n, A: 8 * n, qin: 8 * n,
      old: 4 * n, tmp: 4 * n, stay: n, seaNow: n, gsum: 8 * G, garea: 8 * G, nextIn: 4 * n, bins: 4 * BINS,
    };
    let p = (w.heapBase + 15) & ~15;
    this.table = p; p += 4 * ARRAYS.length; p = (p + 15) & ~15;
    for (const name of ARRAYS) { this.at[name] = p; p = (p + size[name] + 15) & ~15; }
    if (p - w.heapBase > MOST_BYTES) {
      // (D389) Too large for the worker's kernel: a kernel of its own, as large as the model needs, which goes when the
      // model goes. (The same code: its arrays lie where they would in the worker's.)
      if (p - w.heapBase > OWN_BYTES) throw new Error('too large for a kernel');
      const own = kernelOf(Math.ceil(p / 65536));
      if (!own || own.heapBase !== w.heapBase) throw new Error('no kernel of its own');
      w = own;
    }
    this.w = w;
    const have = w.memory.buffer.byteLength;
    if (p > have) w.memory.grow(Math.ceil((p - have) / 65536));
    this.lay();
  }

  /** The model's own arrays laid into the kernel's memory (those that do not change from step to step), and the kernel told where all of them are. */
  private lay(): void {
    const { w, inp, at, n } = this, buf = w.memory.buffer, g = inp.graph;
    new Int32Array(buf, at.nbrStart, n + 1).set(g.nbrStart); new Int32Array(buf, at.nbr, g.nbr.length).set(g.nbr); new Float32Array(buf, at.dist, g.dist.length).set(g.dist);
    new Float32Array(buf, at.area, n).set(inp.area); new Float32Array(buf, at.runoff, n).set(inp.runoff);
    if (inp.inject) new Float32Array(buf, at.inject, n).set(inp.inject); else new Float32Array(buf, at.inject, n).fill(0);
    new Uint8Array(buf, at.held, n).set(inp.held);
    if (inp.pick) new Float32Array(buf, at.pick, n).set(inp.pick);
    new Int32Array(buf, at.group, n).set(inp.group);
    new Int32Array(buf, at.spreadIdx, n * inp.spreadK).set(inp.spreadIdx.subarray(0, n * inp.spreadK)); new Float32Array(buf, at.spreadW, n * inp.spreadK).set(inp.spreadW.subarray(0, n * inp.spreadK));
    const table = new Int32Array(buf, this.table, ARRAYS.length);
    ARRAYS.forEach((name, i) => { table[i] = at[name]; });
    w.set(n, inp.groups, inp.spreadK, inp.pick ? 1 : 0, this.table);
    w.owner = this;
  }

  /** What changes between calls laid in: the heights always; the uplift and erodibility for a step. */
  private bring(step: boolean): ArrayBuffer {
    if (this.w.owner !== this) this.lay();
    const buf = this.w.memory.buffer, { at, n, inp } = this;
    new Float32Array(buf, at.h, n).set(inp.h);
    if (step) { new Float32Array(buf, at.U, n).set(inp.U); new Float32Array(buf, at.K, n).set(inp.K); }
    return buf;
  }

  /** `Lem.flow`: the routing into `out`'s arrays, the water through each cell into `Q`; the count of cells in order. */
  flow(p: LemParams, out: { receiver: Int32Array; order: Int32Array; filled: Float64Array; rdist: Float32Array }, Q: Float64Array): number {
    const buf = this.bring(false), { at, n } = this, count = this.w.flow(p.seaLevel, p.noSea ? 1 : 0);
    out.receiver.set(new Int32Array(buf, at.receiver, n)); out.order.set(new Int32Array(buf, at.order, n));
    out.filled.set(new Float64Array(buf, at.filled, n)); out.rdist.set(new Float32Array(buf, at.rdist, n));
    Q.set(new Float64Array(buf, at.Q, n));
    return count;
  }

  /** `Lem.step`: the heights after it into the model's own; the ways and the water of the step into `receiver` and `Q`. */
  step(p: LemParams, receiver: Int32Array, Q: Float64Array): void {
    const buf = this.bring(true), { at, n, inp } = this, sea = p.seaLevel, dry = !!p.noSea, top = p.drownSea ?? 0;
    const drown = !dry && p.drownQ && sea < top ? p.drownQ : null;
    this.w.step(p.dt, p.m, p.G, p.Sc, p.channelCells, p.D, p.iso, p.iters, sea, dry ? 1 : 0, p.basinsFill ? 1 : 0, drown ? 1 : 0, drown ? drown[0] : 0, drown ? drown[1] : 0, top);
    inp.h.set(new Float32Array(buf, at.h, n));
    receiver.set(new Int32Array(buf, at.receiver, n)); Q.set(new Float64Array(buf, at.Q, n));
  }
}
