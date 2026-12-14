// At the foundation's cells: how ragged the lands' outlines are. Land cells, the edges between land and sea for
// each land cell, sea cells with land on 3 sides or more (gulfs), on 5 or more (holes), land cells with sea on 4
// sides or more (spits and specks), and shallow sea (0 to -200 m, by the cell's mean) as a share of the sea.
//   node ragged.ts <earth-4096.f32> <seed> ...
import { readFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
{ const er = await import(`${R0}/src/planet/tectonics/erode.ts`); for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (er.GRADE as any)[k] = Number(v); } }
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); } }
const mesh = meshAt(5), n = mesh.n, W = 4096, H = 2048, { xyz, nbrStart, nbr } = mesh;
const rows: number[][] = [];
const show = (name: string, land: (c: number) => boolean, mean: (c: number) => number, quiet = false) => {
  let L = 0, E = 0, gulf = 0, hole = 0, spit = 0, sea = 0, shallow = 0, inland = 0;
  for (let c = 0; c < n; c++) { if (Math.abs(xyz[3 * c + 2]) > 0.87) continue; let ln = 0, k = 0; for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++, k++) if (land(nbr[e])) ln++;
    if (land(c)) { L++; E += k - ln; if (k - ln >= 4) spit++; if (ln === k) inland++; } else { sea++; if (ln >= 3) gulf++; if (ln >= 5) hole++; if (mean(c) > -200) shallow++; } }
  // Lands by size: the greatest lands' own outline (edges for each cell, lands of 100 cells and more), and how many
  // lands of 1, 2 to 5, 6 to 30 cells there are for each 1,000 land cells, and the share of the land in lands under 30.
  const lab = new Int32Array(n).fill(-1); const sizes: number[] = [], edges: number[] = [];
  for (let c0 = 0; c0 < n; c0++) { if (!land(c0) || lab[c0] >= 0) continue; const id = sizes.length; let sz = 0, ed = 0; const st = [c0]; lab[c0] = id; while (st.length) { const c = st.pop()!; sz++; for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) { const j = nbr[e]; if (!land(j)) ed++; else if (lab[j] < 0) { lab[j] = id; st.push(j); } } } sizes.push(sz); edges.push(ed); }
  let bigC = 0, bigE = 0, n1 = 0, n5 = 0, n30 = 0, small = 0, tot = 0; sizes.forEach((sz, i) => { tot += sz; if (sz >= 100) { bigC += sz; bigE += edges[i]; } if (sz === 1) n1++; else if (sz <= 5) n5++; else if (sz <= 30) n30++; if (sz <= 30) small += sz; });
  const r = [100 * L / (L + sea), E / L, 100 * gulf / L, 100 * hole / L, 100 * spit / L, 100 * inland / L, 100 * shallow / sea, bigE / Math.max(1, bigC), 1000 * n1 / tot, 1000 * n5 / tot, 1000 * n30 / tot, 100 * small / tot]; rows.push(r);
  if (!quiet) console.log(`${name}: great lands' own outline ${r[7].toFixed(2)} edges for each cell; lands of 1 cell ${r[8].toFixed(1)}, of 2 to 5 ${r[9].toFixed(1)}, of 6 to 30 ${r[10].toFixed(1)} for each 1,000 land cells; ${r[11].toFixed(1)} % of the land in lands of 30 cells or fewer`);
  if (!quiet) console.log(`${name}: land ${r[0].toFixed(1)} % of the cells; coast edges for each land cell ${r[1].toFixed(2)}; for each 100 land cells: gulf cells ${r[2].toFixed(1)}, holes ${r[3].toFixed(1)}, spits and specks ${r[4].toFixed(1)}, land cells with no sea beside them ${r[5].toFixed(0)}; shallow sea ${r[6].toFixed(1)} % of the sea`);
};
{ const g = new Float32Array(readFileSync(process.argv[2]).buffer.slice(0)); const sum = new Float64Array(n), cntL = new Float64Array(n), cnt = new Float64Array(n); let hint = 0;
  for (let j = 0; j < H; j++) { const la = Math.PI / 2 - (j + 0.5) / H * Math.PI, w = Math.cos(la); for (let i = 0; i < W; i += 2) { const lo = (i + 0.5) / W * 2 * Math.PI - Math.PI; hint = walkNearest(mesh, Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la), hint); const v = g[j * W + i]; cnt[hint] += w; sum[hint] += w * v; if (v > 0) cntL[hint] += w; } }
  show('the Earth (a cell is land if over half of it is)', (c) => cntL[c] / Math.max(1e-9, cnt[c]) > 0.5, (c) => sum[c] / Math.max(1e-9, cnt[c]));
  show('the Earth (a cell is land if its mean height is above the sea)', (c) => sum[c] / Math.max(1e-9, cnt[c]) > 0, (c) => sum[c] / Math.max(1e-9, cnt[c])); rows.length = 0; }
for (const seed of process.argv.slice(3).map(Number)) {
  const t = (await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any; const F = t.times.length - 1;
  show(`planet ${seed}`, (c) => t.heights[F * n + c] > 0, (c) => t.heights[F * n + c], true);
}
if (process.env.ROWS) (await import('node:fs')).appendFileSync(process.env.ROWS, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
const med = (k: number) => rows.map((r) => r[k]).sort((a, b) => a - b)[rows.length >> 1], lo = (k: number) => Math.min(...rows.map((r) => r[k])), hi = (k: number) => Math.max(...rows.map((r) => r[k]));
console.log(`planets: great lands' own outline ${med(7).toFixed(2)} (${lo(7).toFixed(2)} to ${hi(7).toFixed(2)}); lands of 1 cell ${med(8).toFixed(1)}, of 2 to 5 ${med(9).toFixed(1)}, of 6 to 30 ${med(10).toFixed(1)} for each 1,000 land cells; ${med(11).toFixed(1)} % (${lo(11).toFixed(1)} to ${hi(11).toFixed(1)}) of the land in lands of 30 cells or fewer`);
console.log(`planets (${rows.length}), middle (least to most): land ${med(0).toFixed(1)} (${lo(0).toFixed(1)} to ${hi(0).toFixed(1)}); coast edges for each land cell ${med(1).toFixed(2)} (${lo(1).toFixed(2)} to ${hi(1).toFixed(2)}); gulf cells ${med(2).toFixed(1)} (${lo(2).toFixed(1)} to ${hi(2).toFixed(1)}), holes ${med(3).toFixed(1)} (${lo(3).toFixed(1)} to ${hi(3).toFixed(1)}), spits ${med(4).toFixed(1)} (${lo(4).toFixed(1)} to ${hi(4).toFixed(1)}), land with no sea beside ${med(5).toFixed(0)} (${lo(5).toFixed(0)} to ${hi(5).toFixed(0)}); shallow sea ${med(6).toFixed(1)} (${lo(6).toFixed(1)} to ${hi(6).toFixed(1)})`);
