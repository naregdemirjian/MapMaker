// Phase 3 of the foundation plan: a planet's plates today, for a picture and in numbers. Writes, for each cell of the
// foundation, the plate it moves with (plates that move as one numbered alike), its crust and its height; and
// today's boundary lines by kind. Prints how broken the plates are: each one's area, the pieces it lies in, and the
// length of its edge against a round plate's of the same area.
//   [WELD=...] node plates.ts <seed> <out.json>      (then plates.py draws it)
import { writeFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in sh.WELD)) throw new Error(`No WELD setting ${k}`); sh.WELD[k] = Number(v); } }
const mesh = meshAt(5), n = mesh.n, seed = Number(process.argv[2]); let tot = 0; for (let c = 0; c < n; c++) tot += mesh.area[c];
const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }, pipe = new Pipeline(new LocalExecutor());
const tec = (await pipe.product('tectonics', def, P)).data as any, sea = (await pipe.product('sea', def, P)).data as any, ft = (await pipe.product('features', def, P)).data as any;
const F = tec.times.length, o = (F - 1) * n, rot = tec.frameRotations[F - 1], ids = new Map<string, number>(), unit = new Int32Array(n);
for (let c = 0; c < n; c++) { const p = tec.plates[o + c], k = `${rot[8 * p + 4].toPrecision(9)},${rot[8 * p + 5].toPrecision(9)},${rot[8 * p + 6].toPrecision(9)}`; if (!ids.has(k)) ids.set(k, ids.size); unit[c] = ids.get(k)!; }
// Each plate: its area, its pieces (connected parts), its edge (cell sides against another plate, km).
const U = ids.size, area = new Float64Array(U), edge = new Float64Array(U), pieces = new Int32Array(U), seen = new Uint8Array(n), biggest = new Float64Array(U);
const spacing = Math.sqrt((4 * Math.PI) / n) * 6371;
for (let c = 0; c < n; c++) {
  area[unit[c]] += (mesh.area[c] / tot) * 510.1e6;
  for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (unit[mesh.nbr[e]] !== unit[c]) edge[unit[c]] += spacing * 0.58;
  if (seen[c]) continue;
  pieces[unit[c]]++; let a = 0; const st = [c]; seen[c] = 1;
  while (st.length) { const x = st.pop()!; a += (mesh.area[x] / tot) * 510.1e6; for (let e = mesh.nbrStart[x]; e < mesh.nbrStart[x + 1]; e++) { const j = mesh.nbr[e]; if (!seen[j] && unit[j] === unit[c]) { seen[j] = 1; st.push(j); } } }
  biggest[unit[c]] = Math.max(biggest[unit[c]], a);
}
const order = [...Array(U).keys()].sort((a, b) => area[b] - area[a]);
console.log(`seed ${seed}: ${U} plates. area M km2 (pieces; edge over a round plate's): ` + order.slice(0, 14).map((u) => `${(area[u] / 1e6).toFixed(1)} (${pieces[u]}; ${(edge[u] / (2 * Math.sqrt(Math.PI * area[u]))).toFixed(1)})`).join('  '));
const small = order.filter((u) => area[u] < 1e6), odd = order.reduce((s, u) => s + area[u] - biggest[u], 0);
console.log(`   plates under 1 M km2: ${small.length}; crust lying apart from its plate's main piece: ${(odd / 1e6).toFixed(1)} M km2 in ${order.reduce((s, u) => s + pieces[u] - 1, 0)} pieces; all edges ${(order.reduce((s, u) => s + edge[u], 0) / 2 / 1000).toFixed(0)}k km; lines: ${['', 'ridge', 'rift', 'trench', 'collision', 'slide'].map((nm, k) => (k ? `${nm} ${Math.round(ft.lengthKm[k] / 1000)}k` : '')).filter(Boolean).join(', ')}`);
const lines: any[] = [];
for (let l = 0; l + 1 < ft.lineStart.length; l++) { const pts: number[][] = []; for (let k = ft.lineStart[l]; k < ft.lineStart[l + 1]; k++) pts.push([Math.atan2(ft.lineXyz[3 * k + 1], ft.lineXyz[3 * k]) * 180 / Math.PI, Math.asin(ft.lineXyz[3 * k + 2]) * 180 / Math.PI]); lines.push({ kind: ft.lineKind[l], pts }); }
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify({ lon: Array.from(mesh.lon, (v: number) => +(v * 180 / Math.PI).toFixed(3)), lat: Array.from(mesh.lat, (v: number) => +(v * 180 / Math.PI).toFixed(3)), unit: Array.from(unit), kind: Array.from(tec.kinds.subarray(o, o + n)), h: Array.from(sea.heights), lines }));
