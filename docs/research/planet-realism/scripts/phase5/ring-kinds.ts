// At the foundation's cells: how high the land stands 1 to 4 cells in from the sea, by the kind of coast: within
// 500 km of a trench or collision belt (active), or far from both (passive). The Earth (the land's own mean in each
// cell; boundaries from Bird's steps) and planets (their own heights and boundary lines).
//   node ringkinds.ts <earth-4096.f32> <steps.json> <seed> ...
import { readFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { featuresOf, LINE } = await import(`${R0}/src/planet/tectonics/features.ts`);
{ const er = await import(`${R0}/src/planet/tectonics/erode.ts`); for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (er.GRADE as any)[k] = Number(v); } }
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); } }
const mesh = meshAt(5), n = mesh.n, W = 4096, H = 2048, { xyz, nbrStart, nbr } = mesh;
const ringsFrom = (seed: (c: number) => boolean, max: number) => { const d = new Int32Array(n).fill(99); let f: number[] = []; for (let c = 0; c < n; c++) if (seed(c)) { d[c] = 0; f.push(c); } for (let r = 1; r <= max; r++) { const nx: number[] = []; for (const c of f) for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) { const j = nbr[e]; if (d[j] > r) { d[j] = r; nx.push(j); } } f = nx; } return d; };
const q = (v: number[], p: number) => { const s = v.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))] : NaN; };
const tally: Record<string, number[][]> = {};
const add = (name: string, h: (c: number) => number, land: (c: number) => boolean, active: Uint8Array) => {
  const d = ringsFrom((c) => !land(c), 4);
  // (A land cell's kind is that of the shore nearest it: carried inward ring by ring.)
  const kind = new Int8Array(n).fill(-1);
  for (let r = 1; r <= 4; r++) for (let c = 0; c < n; c++) { if (d[c] !== r) continue; if (r === 1) { kind[c] = active[c]; continue; } let a = 0, t = 0; for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) { const j = nbr[e]; if (d[j] === r - 1 && kind[j] >= 0) { a += kind[j]; t++; } } kind[c] = t ? (2 * a >= t ? 1 : 0) : 0; }
  for (const k of [1, 0]) { const key = `${name}, ${k ? 'active' : 'passive'}`; tally[key] ??= [[], [], [], [], []]; for (let c = 0; c < n; c++) if (land(c) && d[c] >= 1 && d[c] <= 4 && kind[c] === k && Math.abs(xyz[3 * c + 2]) < 0.82) { tally[key][d[c] - 1].push(h(c)); if (d[c] === 1) tally[key][4].push(1); } }
};
const near = (pts: number[][]) => { const on = new Uint8Array(n); let hint = 0; for (const p of pts) { hint = walkNearest(mesh, p[0], p[1], p[2], hint); on[hint] = 1; } const d = ringsFrom((c) => on[c] === 1, 2); return Uint8Array.from(d, (v) => (v <= 2 ? 1 : 0)); };
// The Earth
{ const g = new Float32Array(readFileSync(process.argv[2]).buffer.slice(0)); const sumL = new Float64Array(n), cntL = new Float64Array(n), cnt = new Float64Array(n); let hint = 0;
  for (let j = 0; j < H; j++) { const la = Math.PI / 2 - (j + 0.5) / H * Math.PI, w = Math.cos(la); for (let i = 0; i < W; i += 2) { const lo = (i + 0.5) / W * 2 * Math.PI - Math.PI; hint = walkNearest(mesh, Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la), hint); const v = g[j * W + i]; cnt[hint] += w; if (v > 0) { sumL[hint] += w * v; cntL[hint] += w; } } }
  const pts: number[][] = []; for (const f of JSON.parse(readFileSync(process.argv[3], 'utf8')).features) { if (!['SUB', 'CCB', 'OCB'].includes(f.properties.STEPCLASS)) continue; const [a, b] = f.geometry.coordinates; for (const t of [0, 0.5, 1]) { const x = (a[0] + (b[0] - a[0]) * t) * Math.PI / 180, y = (a[1] + (b[1] - a[1]) * t) * Math.PI / 180; pts.push([Math.cos(y) * Math.cos(x), Math.cos(y) * Math.sin(x), Math.sin(y)]); } }
  add('the Earth', (c) => sumL[c] / Math.max(1e-9, cntL[c]), (c) => cntL[c] / Math.max(1e-9, cnt[c]) > 0.5, near(pts)); }
for (const seed of process.argv.slice(4).map(Number)) {
  const t = (await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any; const F = t.times.length - 1;
  const f = featuresOf(t, mesh), pts: number[][] = [];
  for (let l = 0; l + 1 < f.lineStart.length; l++) if (f.lineKind[l] === LINE.trench || f.lineKind[l] === LINE.collision) for (let k = f.lineStart[l]; k < f.lineStart[l + 1]; k++) pts.push([f.lineXyz[3 * k], f.lineXyz[3 * k + 1], f.lineXyz[3 * k + 2]]);
  add('planets', (c) => t.heights[F * n + c], (c) => t.heights[F * n + c] > 0, near(pts));
}
let tot: Record<string, number> = {}; for (const k in tally) { const nm = k.split(',')[0]; tot[nm] = (tot[nm] ?? 0) + tally[k][4].length; }
for (const k in tally) console.log(`${k} (${(100 * tally[k][4].length / tot[k.split(',')[0]]).toFixed(0)} % of the coast cells): land cells 1, 2, 3, 4 in: middle (a quarter to nine tenths), m: ${[0, 1, 2, 3].map((r) => `${q(tally[k][r], 0.5).toFixed(0)} (${q(tally[k][r], 0.25).toFixed(0)} to ${q(tally[k][r], 0.9).toFixed(0)})`).join(' | ')}`);
