// The lands' outline at the size of the foundation's cells, of worlds given as grids of heights (the Earth's, or a
// relief's): a cell is land if over half of it is. The same numbers as outline.ts, each world a row kept in ROWS.
//   node outline-grid.ts name=<heights .f32 or .i16> ...
import { readFileSync, appendFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const mesh = meshAt(5), n = mesh.n, { xyz, nbrStart, nbr } = mesh; const rows: number[][] = [];
for (const a of process.argv.slice(2)) {
  const [name, file] = a.split('='), buf = readFileSync(file), g = file.endsWith('.f32') ? new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)) : new Int16Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  const H = Math.round(Math.sqrt(g.length / 2)), W = 2 * H, step = Math.max(1, W >> 11);
  const cntL = new Float64Array(n), cnt = new Float64Array(n), sum = new Float64Array(n); let hint = 0;
  for (let j = 0; j < H; j += step) { const la = Math.PI / 2 - (j + 0.5) / H * Math.PI, w = Math.cos(la); for (let i = 0; i < W; i += step) { const lo = (i + 0.5) / W * 2 * Math.PI - Math.PI; hint = walkNearest(mesh, Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la), hint); const v = g[j * W + i]; cnt[hint] += w; sum[hint] += w * v; if (v > 0) cntL[hint] += w; } }
  const land = (c: number) => cntL[c] / Math.max(1e-9, cnt[c]) > 0.5, mean = (c: number) => sum[c] / Math.max(1e-9, cnt[c]);
  let L = 0, E = 0, gulf = 0, hole = 0, spit = 0, sea = 0, shallow = 0, inland = 0;
  for (let c = 0; c < n; c++) { if (Math.abs(xyz[3 * c + 2]) > 0.87) continue; let ln = 0, k = 0; for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++, k++) if (land(nbr[e])) ln++;
    if (land(c)) { L++; E += k - ln; if (k - ln >= 4) spit++; if (ln === k) inland++; } else { sea++; if (ln >= 3) gulf++; if (ln >= 5) hole++; if (mean(c) > -200) shallow++; } }
  const lab = new Int32Array(n).fill(-1); const sizes: number[] = [], edges: number[] = [];
  for (let c0 = 0; c0 < n; c0++) { if (!land(c0) || lab[c0] >= 0) continue; const id = sizes.length; let sz = 0, ed = 0; const st = [c0]; lab[c0] = id; while (st.length) { const c = st.pop()!; sz++; for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) { const j = nbr[e]; if (!land(j)) ed++; else if (lab[j] < 0) { lab[j] = id; st.push(j); } } } sizes.push(sz); edges.push(ed); }
  let bigC = 0, bigE = 0, n1 = 0, n5 = 0, n30 = 0, small = 0, tot = 0; sizes.forEach((sz, i) => { tot += sz; if (sz >= 100) { bigC += sz; bigE += edges[i]; } if (sz === 1) n1++; else if (sz <= 5) n5++; else if (sz <= 30) n30++; if (sz <= 30) small += sz; });
  const r = [100 * L / (L + sea), E / L, 100 * gulf / L, 100 * hole / L, 100 * spit / L, 100 * inland / L, 100 * shallow / sea, bigE / Math.max(1, bigC), 1000 * n1 / tot, 1000 * n5 / tot, 1000 * n30 / tot, 100 * small / tot]; rows.push(r);
  console.log(`${name}: land ${r[0].toFixed(1)} %; coast edges for each land cell ${r[1].toFixed(2)}; gulf cells ${r[2].toFixed(1)}, holes ${r[3].toFixed(1)}, spits ${r[4].toFixed(1)}, no sea beside ${r[5].toFixed(0)} %; shallow sea ${r[6].toFixed(1)} %; great lands' outline ${r[7].toFixed(2)}; lands of 1 cell ${r[8].toFixed(1)}, 2 to 5 ${r[9].toFixed(1)}, 6 to 30 ${r[10].toFixed(1)}; in small lands ${r[11].toFixed(1)} %`);
}
if (process.env.ROWS) appendFileSync(process.env.ROWS, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
