// Weathering a flat map's heights with the planet's engine. node weather.ts <settings.json> <out>
import { Lem } from '/home/user/MapMaker/src/planet/detail/lem.ts';
import { route } from '/home/user/MapMaker/src/planet/detail/erode.ts';
import { recipeHeights } from '/home/user/MapMaker/src/domain/flat-ground.ts';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
const S = JSON.parse(readFileSync(process.argv[2], 'utf8')), out = process.argv[3]; mkdirSync(out, { recursive: true });
function grid(W: number, H: number, dx: number) {
  const n = W * H, nbrStart = new Int32Array(n + 1), nbr = new Int32Array(n * 8), dist = new Float32Array(n * 8); let k = 0;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const x = c + a, y = r + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; nbr[k] = y * W + x; dist[k++] = dx * Math.hypot(a, b); }
    nbrStart[r * W + c + 1] = k;
  }
  return { n, nbrStart, nbr: nbr.slice(0, k), dist: dist.slice(0, k) };
}
/** Mean over a box of +-R cells, twice, of cells with m = 1 only. */
function blur(v: Float32Array, m: Uint8Array, W: number, H: number, R: number, w0?: Float32Array): [Float32Array, Float32Array] {
  let a = new Float32Array(v.length), w = new Float32Array(v.length); for (let i = 0; i < v.length; i++) if (m[i]) { a[i] = v[i]; w[i] = 1; }
  const one = (s: Float32Array) => { const t = new Float32Array(s.length), o = new Float32Array(s.length), L = 2 * R + 1;
    for (let r = 0; r < H; r++) { let q = 0; for (let c = -R; c < W; c++) { if (c + R < W) q += s[r * W + c + R]; if (c - R - 1 >= 0) q -= s[r * W + c - R - 1]; if (c >= 0) t[r * W + c] = q / L; } }
    const q = new Float64Array(W); for (let r = -R; r < H; r++) { for (let c = 0; c < W; c++) { if (r + R < H) q[c] += t[(r + R) * W + c]; if (r - R - 1 >= 0) q[c] -= t[(r - R - 1) * W + c]; if (r >= 0) o[r * W + c] = q[c] / L; } }
    return o; };
  a = one(one(a)); if (w0) w = w0; else w = one(one(w));
  const o = new Float32Array(v.length); for (let i = 0; i < v.length; i++) o[i] = w[i] > 1e-6 ? a[i] / w[i] : 0; return [o, w];
}
const hash = (i: number) => { let t = (i + 1) * 0x6d2b79f5 >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function weather(h0: Float32Array, W: number, H: number, dx: number, s: any, strength?: Float32Array) {
  const t0 = performance.now(), n = W * H, g = grid(W, H, dx), h = Float32Array.from(h0), held = new Uint8Array(n), land = new Uint8Array(n), f = (v: number) => new Float32Array(n).fill(v);
  for (let i = 0; i < n; i++) { const c = i % W, r = (i - c) / W; if (h0[i] < 0 || !c || !r || c === W - 1 || r === H - 1) held[i] = 1; if (h0[i] >= 0) land[i] = 1; }
  if (s.breach) { // (round 2) Hollows let out: half filled, then the way out cut down to them.
    const R = route(g as any, h, held, 0, false);
    for (let i = 0; i < R.count; i++) { const c = R.order[i]; if (!held[c]) h[c] += (1 - s.breach) * Math.max(0, R.filled[c] - h[c]); }
    for (let i = R.count - 1; i >= 0; i--) { const c = R.order[i], r = R.receiver[c]; if (r !== c && !held[r] && h[r] > h[c]) h[r] = Math.max(0.5, h[c] - 0.01); }
    if (strength) for (let i = 0; i < n; i++) h[i] = h0[i] + (h[i] - h0[i]) * strength[i];
  }
  const U = f(0), K = strength ? strength.map((v) => v * s.K) : f(s.K);
  const lem = new Lem({ graph: g, h, area: f(dx * dx), runoff: f(s.runoff), U, K, held, pick: f(0).map((_, i) => hash(i)), group: new Int32Array(n).fill(-1), groups: 1, spreadK: 1, spreadIdx: new Int32Array(n), spreadW: f(0) } as any);
  const p = { dt: s.dt, m: s.m, G: s.G, Sc: s.Sc, channelCells: s.channelCells, D: (s.creep * dx * dx) / s.dt, iso: 0, iters: 2, seaLevel: 0 };
  const [want, w] = blur(h0, land, W, H, s.holdCells), t1 = performance.now(); let tStep = 0;
  for (let k = 0; k < s.steps; k++) {
    const [now] = blur(h, land, W, H, s.holdCells, w);
    for (let i = 0; i < n; i++) U[i] = held[i] ? 0 : (strength ? strength[i] : 1) * Math.max(0, want[i] - now[i]) / (s.relax * s.dt);
    const a = performance.now(); lem.step(p); tStep += performance.now() - a;
  }
  for (let i = 0; i < n; i++) if (land[i] && !held[i] && h[i] < 0.5) h[i] = Math.min(0.5, h0[i]);
  return { h, ms: { setup: t1 - t0, step: tStep / s.steps, run: performance.now() - t0 } };
}
function water(h: Float32Array, W: number, H: number, dx: number) {
  const n = W * H, g = grid(W, H, dx), held = new Uint8Array(n); for (let i = 0; i < n; i++) { const c = i % W, r = (i - c) / W; if (!c || !r || c === W - 1 || r === H - 1) held[i] = 1; }
  const R = route(g as any, h, held, 0, false), A = new Float32Array(n).fill(1); let pits = 0, deep = 0, vol = 0, over5 = 0;
  for (let i = R.count - 1; i >= 0; i--) { const c = R.order[i], r = R.receiver[c]; if (r !== c) A[r] += A[c]; }
  for (let i = 0; i < R.count; i++) { const c = R.order[i], d = R.filled[c] - h[c]; if (d > 0.5) { pits++; if (d > 5) over5++; deep = Math.max(deep, d); vol += d; } }
  // straight runs: how often a river cell (100 cells or more) goes the same way as the last three
  let same = 0, all = 0; for (let i = 0; i < n; i++) { if (A[i] < 100 || h[i] < 0) continue; let c = i, d0 = -1, ok = true; for (let k = 0; k < 6; k++) { const r = R.receiver[c]; if (r === c) { ok = false; d0 = -2; break; } if (k && r - c !== d0) { ok = false; break; } d0 = r - c; c = r; } if (d0 === -2) continue; all++; if (ok) same++; }
  return { receiver: R.receiver, A, pits: { cells: pits, over5m: over5, deepest: deep }, straight6: same / Math.max(1, all) };
}
const stat = (h: Float32Array) => { const l = [...h].filter((v) => v >= 0).sort((a, b) => a - b), q = (p: number) => +l[Math.floor(p * (l.length - 1))].toFixed(1); return { land: l.length, mean: +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1), p5: q(.05), p50: q(.5), p95: q(.95), max: q(1) }; };
const save = (n: string, a: Float32Array | Int32Array) => writeFileSync(`${out}/${n}`, new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
const report: any = {};
for (const c of S.scenes) {
  const s = { ...S.common, ...(c.set ?? {}) }, h0 = recipeHeights({ cols: c.W, rows: c.H, cell: c.dx }, c.recipe, 7, c.relief, 20, 0);
  const r = weather(h0, c.W, c.H, c.dx, s), a = water(h0, c.W, c.H, c.dx), b = water(r.h, c.W, c.H, c.dx);
  let coast = 0; for (let i = 0; i < h0.length; i++) if ((h0[i] >= 0) !== (r.h[i] >= 0)) coast++;
  report[c.name] = { ms: r.ms, before: stat(h0), after: stat(r.h), pitsBefore: a.pits, pitsAfter: b.pits, straight6: [a.straight6, b.straight6], coastCellsChanged: coast };
  save(`${c.name}-before.f32`, h0); save(`${c.name}-after.f32`, r.h); save(`${c.name}-to.i32`, b.receiver); save(`${c.name}-area.f32`, b.A);
  if (c.brush) {
    const N = 256, [bx, by] = c.brush, x0 = bx - N / 2, y0 = by - N / 2, w = new Float32Array(N * N), str = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { w[j * N + i] = h0[(y0 + j) * c.W + x0 + i]; const d = Math.hypot(i - N / 2 + .5, j - N / 2 + .5) * c.dx / 1000, t = Math.max(0, Math.min(1, (60 - d) / 15)); str[j * N + i] = t * t * (3 - 2 * t); }
    weather(w, N, N, c.dx, { ...s, steps: 2 }); // (warm)
    const q = weather(w, N, N, c.dx, s, S.taper ? str : undefined), hb = Float32Array.from(h0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (y0 + j) * c.W + x0 + i; hb[k] = h0[k] + (q.h[j * N + i] - h0[k]) * str[j * N + i]; }
    const v = water(hb, c.W, c.H, c.dx); let ring = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (y0 + j) * c.W + x0 + i, d = Math.hypot(i - N / 2 + .5, j - N / 2 + .5) / 2; if (d > 44 && d < 61) ring = Math.max(ring, Math.abs(hb[k] - h0[k])); }
    report.brush = { ms: q.ms, pits: v.pits, mostChangeInBand: ring }; save('brush-after.f32', hb); save('brush-before.f32', h0); save('brush-to.i32', v.receiver); save('brush-area.f32', v.A);
  }
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1)); console.log(JSON.stringify(report, null, 1));
