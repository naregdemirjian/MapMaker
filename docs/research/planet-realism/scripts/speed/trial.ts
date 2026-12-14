import { readFileSync } from 'node:fs';
const { route } = await import('/home/user/MapMaker/src/planet/detail/erode.ts');
const W = 320, n = W * W;
// A made-up land: hills of several sizes with hollows, the edge held; the ways' lengths as a tile's.
const h = new Float32Array(n), fixed = new Uint8Array(n), pick = new Float32Array(n);
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const c = j * W + i; h[c] = 600 + 500 * Math.sin(i / 37) * Math.cos(j / 29) + 200 * Math.sin(i / 7 + j / 11) + 40 * rnd() - (i < 60 ? 900 : 0); pick[c] = rnd(); if (!i || !j || i === W - 1 || j === W - 1) fixed[c] = 1; }
const nbrStart = new Int32Array(n + 1), nbrL: number[] = [], distL: number[] = [];
for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { nbrStart[j * W + i] = nbrL.length; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= W) continue; nbrL.push(b * W + a); distL.push(5000 * Math.hypot(di, dj) * (1 + 0.01 * rnd())); } }
nbrStart[n] = nbrL.length;
const g = { n, nbrStart, nbr: Int32Array.from(nbrL), dist: Float32Array.from(distL) }, E = g.nbr.length;
// JS
let out: any = null, t0 = performance.now(); const R = 60;
for (let r = 0; r < R; r++) out = route(g, h, fixed, 0, false, out, pick);
const js = (performance.now() - t0) / R;
// WASM
const memory = new WebAssembly.Memory({ initial: 512 });
const inst = (await WebAssembly.instantiate(readFileSync(new URL('./route.wasm', import.meta.url)), { env: { memory } })).instance, ex: any = inst.exports;
let ptr = (ex.__heap_base.value + 15) & ~15; const alloc = (bytes: number) => { const p = ptr; ptr += (bytes + 15) & ~15; return p; };
const put = (a: any) => { const p = alloc(a.byteLength); new Uint8Array(memory.buffer, p, a.byteLength).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); return p; };
const pS = put(nbrStart), pN = put(g.nbr), pD = put(g.dist), pH = put(h), pF = put(fixed), pP = put(pick);
const pR = alloc(4 * n), pO = alloc(4 * n), pFi = alloc(8 * n), pRd = alloc(4 * n), pHk = alloc(8 * n), pHv = alloc(4 * n), pDn = alloc(n);
let count = 0; t0 = performance.now();
for (let r = 0; r < R; r++) count = ex.route(n, pS, pN, pD, pH, pF, 0, 0, pR, pO, pFi, pRd, pHk, pHv, pDn, pP);
const wa = (performance.now() - t0) / R;
const eq = (a: any, b: any, m: number) => { for (let i = 0; i < m; i++) if (a[i] !== b[i]) return false; return true; };
console.log(`route: JS ${js.toFixed(1)} ms, WebAssembly ${wa.toFixed(1)} ms (${(js / wa).toFixed(2)} times); same: count ${count === out.count}, receiver ${eq(new Int32Array(memory.buffer, pR, n), out.receiver, n)}, order ${eq(new Int32Array(memory.buffer, pO, n), out.order, count)}, filled ${eq(new Float64Array(memory.buffer, pFi, n), out.filled, n)}, rdist ${eq(new Float32Array(memory.buffer, pRd, n), out.rdist, n)}`);
