// A planet's small lands at the foundation's cells (groups of 1 to 6 land cells of 240 km, standing alone in the
// sea) and its narrow necks and gulfs there, against what the relief shows at those places: how much of each small
// land's area is land in the relief.
//   node cell-islands.ts <source.bin> <relief folder>
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const src = deserialize(readFileSync(process.argv[2])), mesh = meshAt(src.meshLevel), n = mesh.n;
const W = 4096, H = 2048, hts = new Int16Array(readFileSync(`${process.argv[3]}/heights.i16`).buffer.slice(0));
const land = (c: number) => src.heights[c] > 0;
// components of land cells
const comp = new Int32Array(n).fill(-1); const sizes: number[] = [];
for (let s = 0; s < n; s++) { if (!land(s) || comp[s] >= 0) continue; const id = sizes.length; let k = 0; const st = [s]; comp[s] = id; while (st.length) { const c = st.pop()!; k++; for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const j = mesh.nbr[e]; if (land(j) && comp[j] < 0) { comp[j] = id; st.push(j); } } } sizes.push(k); }
// the relief's land share within 110 km of each cell's centre
const share = (c: number) => { const x = mesh.xyz[3 * c], y = mesh.xyz[3 * c + 1], z = mesh.xyz[3 * c + 2]; const lat = Math.asin(z), lon = Math.atan2(y, x); let a = 0, t = 0;
  const dj = Math.ceil((110 / 6371) / (Math.PI / H)), di = Math.ceil(dj / Math.max(0.2, Math.cos(lat)));
  const j0 = Math.round((Math.PI / 2 - lat) / Math.PI * H - 0.5), i0 = Math.round((lon + Math.PI) / (2 * Math.PI) * W - 0.5);
  for (let j = Math.max(0, j0 - dj); j <= Math.min(H - 1, j0 + dj); j++) for (let i = i0 - di; i <= i0 + di; i++) { const la = Math.PI / 2 - (j + 0.5) / H * Math.PI, lo = (((i % W) + W) % W + 0.5) / W * 2 * Math.PI - Math.PI;
    const d = Math.acos(Math.min(1, Math.sin(la) * z + Math.cos(la) * (Math.cos(lo) * x + Math.sin(lo) * y))) * 6371; if (d > 110) continue; t++; if (hts[j * W + (((i % W) + W) % W)] > 0) a++; }
  return t ? a / t : 0; };
const B = [[1, 1], [2, 3], [4, 6], [7, 1e9]]; const out = B.map(() => ({ lands: 0, cells: 0, shown: 0, gone: 0 }));
const perComp = sizes.map(() => 0);
for (let c = 0; c < n; c++) if (comp[c] >= 0) { const k = B.findIndex(([lo, hi]) => sizes[comp[c]] >= lo && sizes[comp[c]] <= hi), s = share(c); out[k].cells++; out[k].shown += s; perComp[comp[c]] += s; }
sizes.forEach((sz, id) => { const k = B.findIndex(([lo, hi]) => sz >= lo && sz <= hi); out[k].lands++; if (perComp[id] / sz < 0.1) out[k].gone++; });
// sea cells: gulfs and straits (a sea cell with land cells on two opposite sides): how much sea the relief shows there
let narrow = 0, narrowSea = 0;
for (let c = 0; c < n; c++) { if (land(c)) continue; let ln = 0; for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (land(mesh.nbr[e])) ln++; if (ln >= 3) { narrow++; narrowSea += 1 - share(c); } }
console.log(B.map(([lo, hi], k) => `lands of ${lo}${hi > 1e8 ? '+' : hi > lo ? '-' + hi : ''} cells: ${out[k].lands}, the relief shows ${(100 * out[k].shown / Math.max(1, out[k].cells)).toFixed(0)} % of their area as land, ${out[k].gone} gone (under a tenth)`).join('; '));
console.log(`sea cells with land on three sides or more (gulfs, straits): ${narrow}; the relief shows ${(100 * narrowSea / Math.max(1, narrow)).toFixed(0)} % of their area as sea`);
