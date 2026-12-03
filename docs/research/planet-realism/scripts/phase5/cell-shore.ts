// At the foundation's cells: how high the land stands in the first, second and third cell in from the sea.
// For the Earth: each cell's land by its true heights (the mean of the land in it, and the land's share of it),
// from the 10 km grid; for planets: the foundation's own heights (their histories' last picture).
//   node cellshore.ts <earth-4096.f32> <seed> ...
import { readFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
{ const er = await import(`${R0}/src/planet/tectonics/erode.ts`); for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (er.GRADE as any)[k] = Number(v); } const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); } for (const kv of (process.env.SHAPE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.SHAPE as any)[k] = Number(v); } }
const mesh = meshAt(5), n = mesh.n, W = 4096, H = 2048;
const rings = (land: (c: number) => boolean) => { const d = new Int32Array(n).fill(99); let f: number[] = []; for (let c = 0; c < n; c++) if (!land(c)) { d[c] = 0; f.push(c); } for (let r = 1; r <= 4; r++) { const nx: number[] = []; for (const c of f) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const j = mesh.nbr[e]; if (d[j] > r) { d[j] = r; nx.push(j); } } f = nx; } return d; };
const q = (v: number[], p: number) => { const s = v.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))] : NaN; };
const show = (name: string, h: (c: number) => number, land: (c: number) => boolean) => { const d = rings(land); const out: string[] = []; for (const r of [1, 2, 3, 4]) { const v: number[] = []; for (let c = 0; c < n; c++) if (land(c) && d[c] === r && Math.abs(mesh.xyz[3 * c + 2]) < 0.82) v.push(h(c)); out.push(`${q(v, 0.5).toFixed(0)} (${q(v, 0.25).toFixed(0)} to ${q(v, 0.9).toFixed(0)})`); } console.log(`${name}: land cells 1, 2, 3, 4 in from the sea: middle height (a quarter to nine tenths), m: ${out.join(' | ')}`); };
// The Earth
{ const g = new Float32Array(readFileSync(process.argv[2]).buffer.slice(0)); const sumL = new Float64Array(n), cntL = new Float64Array(n), cnt = new Float64Array(n); let hint = 0;
  for (let j = 0; j < H; j++) { const la = Math.PI / 2 - (j + 0.5) / H * Math.PI, w = Math.cos(la); for (let i = 0; i < W; i += 2) { const lo = (i + 0.5) / W * 2 * Math.PI - Math.PI; hint = walkNearest(mesh, Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la), hint); cnt[hint] += w; const v = g[j * W + i]; if (v > 0) { cntL[hint] += w; sumL[hint] += w * v; } } }
  const share = (c: number) => cntL[c] / Math.max(1e-9, cnt[c]);
  show('the Earth, cells over half land, the land in them', (c) => sumL[c] / Math.max(1e-9, cntL[c]), (c) => share(c) > 0.5); }
for (const seed of process.argv.slice(3).map(Number)) {
  const t = (await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any; const F = t.times.length - 1;
  show(`planet ${seed}`, (c) => t.heights[F * n + c], (c) => t.heights[F * n + c] > 0);
}
