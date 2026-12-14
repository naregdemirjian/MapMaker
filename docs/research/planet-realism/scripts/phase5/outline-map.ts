// Pictures of the foundation's cells: land, shallow sea over continental crust, deep sea; the Earth and planets.
//   node ragmap.ts <earth-4096.f32> <out folder> <seed> ...   (writes <name>.rgb, 720 x 360)
import { readFileSync, writeFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
{ const er = await import(`${R0}/src/planet/tectonics/erode.ts`); for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (er.GRADE as any)[k] = Number(v); } }
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); } }
const mesh = meshAt(5), n = mesh.n, W = 4096, H = 2048, PW = 720, PH = 360;
const G = globalThis as any; let S: any = null; G.__mmStep = (st: any) => { S = st; };
const draw = (name: string, cat: (c: number) => number) => { const out = new Uint8Array(3 * PW * PH); let hint = 0; const col = [[24, 52, 110], [150, 196, 232], [226, 212, 170], [150, 110, 70], [70, 120, 190]];
  for (let j = 0; j < PH; j++) { const la = Math.PI / 2 - (j + 0.5) / PH * Math.PI; for (let i = 0; i < PW; i++) { const lo = (i + 0.5) / PW * 2 * Math.PI - Math.PI; hint = walkNearest(mesh, Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la), hint); out.set(col[cat(hint)], 3 * (j * PW + i)); } }
  writeFileSync(`${process.argv[3]}/${name}.rgb`, out); };
{ const g = new Float32Array(readFileSync(process.argv[2]).buffer.slice(0)); const sum = new Float64Array(n), cnt = new Float64Array(n); let hint = 0;
  for (let j = 0; j < H; j++) { const la = Math.PI / 2 - (j + 0.5) / H * Math.PI, w = Math.cos(la); for (let i = 0; i < W; i += 2) { const lo = (i + 0.5) / W * 2 * Math.PI - Math.PI; hint = walkNearest(mesh, Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la), hint); cnt[hint] += w; sum[hint] += w * g[j * W + i]; } }
  draw('earth', (c) => { const h = sum[c] / Math.max(1e-9, cnt[c]); return h > 1500 ? 3 : h > 0 ? 2 : h > -200 ? 1 : h > -1500 ? 4 : 0; }); }
for (const seed of process.argv.slice(4).map(Number)) {
  const t = (await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any; const F = t.times.length - 1;
  draw(`planet${seed}`, (c) => { const h = t.heights[F * n + c]; return h > 1500 ? 3 : h > 0 ? 2 : h > -200 ? 1 : h > -1500 ? 4 : 0; });
  if (S) { const st = S; draw(`crust${seed}`, (c) => { const h = (st.height[c] - st.seaLevel) * 1000, o = st.owner[c], cont = o >= 0 && st.plates[o].kind[st.ref[c]] === 1; return h > 0 ? (cont ? 2 : 3) : cont ? 1 : 0; }); }
}
