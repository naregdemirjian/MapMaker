// The plan's section 11, step 1: how far a planet's plates are in shreds. A plate is what moves as one. For each
// planet today: the greatest plate's share of the planet and the pieces it lies in; the crust lying apart from its
// plate's main piece (million km2) and in how many pieces; plates over 1 million km2; and the middle plate's edge
// over a round plate's of its area. The Earth: 20 plates over 1 million km2, each one piece, the greatest a fifth
// of the planet, an edge about twice a round plate's.
//   [WELD=...] [SUBD=...] [CAPT=...] node shreds.ts <seed> [<seed> ...]
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const set = (env: string | undefined, obj: any) => { for (const kv of (env ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in obj)) throw new Error(`No setting ${k}`); obj[k] = Number(v); } };
set(process.env.WELD, (await import(`${R0}/src/planet/tectonics/shape.ts`)).WELD);
{ const ro = await import(`${R0}/src/planet/tectonics/reorganise.ts`); set(process.env.SUBD, ro.SUBDUCTION); set(process.env.CAPT, ro.CAPTURE); }
const mesh = meshAt(5), n = mesh.n; let tot = 0; for (let c = 0; c < n; c++) tot += mesh.area[c];
const spacing = Math.sqrt((4 * Math.PI) / n) * 6371, rows: number[][] = [], bins = [0, 0, 0, 0, 0, 0, 0, 0];
for (const seed of process.argv.slice(2).map(Number)) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true };
  const tec = (await new Pipeline(new LocalExecutor()).product('tectonics', def, P)).data as any;
  const F = tec.times.length, o = (F - 1) * n, rot = tec.frameRotations[F - 1], ids = new Map<string, number>(), unit = new Int32Array(n);
  for (let c = 0; c < n; c++) { const p = tec.plates[o + c], k = `${rot[8 * p + 4].toPrecision(9)},${rot[8 * p + 5].toPrecision(9)},${rot[8 * p + 6].toPrecision(9)}`; if (!ids.has(k)) ids.set(k, ids.size); unit[c] = ids.get(k)!; }
  const U = ids.size, area = new Float64Array(U), edge = new Float64Array(U), pieces = new Int32Array(U), biggest = new Float64Array(U), seen = new Uint8Array(n);
  let apartPieces = 0; const sizes: number[][] = [];
  for (let c = 0; c < n; c++) {
    area[unit[c]] += (mesh.area[c] / tot) * 510.1e6;
    for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (unit[mesh.nbr[e]] !== unit[c]) edge[unit[c]] += spacing * 0.58;
    if (seen[c]) continue;
    pieces[unit[c]]++; let a = 0; const st = [c]; seen[c] = 1;
    while (st.length) { const x = st.pop()!; a += (mesh.area[x] / tot) * 510.1e6; for (let e = mesh.nbrStart[x]; e < mesh.nbrStart[x + 1]; e++) { const j = mesh.nbr[e]; if (!seen[j] && unit[j] === unit[c]) { seen[j] = 1; st.push(j); } } }
    biggest[unit[c]] = Math.max(biggest[unit[c]], a); sizes.push([unit[c], a, tec.kinds[o + c] === 2 ? 1 : 0]);
  }
  let g = 0, apart = 0; const ratio: number[] = [];
  for (let u = 0; u < U; u++) { if (area[u] > area[g]) g = u; apart += area[u] - biggest[u]; apartPieces += pieces[u] - 1; if (area[u] > 1e6) ratio.push(edge[u] / (2 * Math.sqrt(Math.PI * area[u]))); }
  // The pieces apart from their plate's main piece, by size (million km2): their number and area.
  for (const [u, a] of sizes) { if (a >= biggest[u] - 1) continue; const k = a < 0.2e6 ? 0 : a < 1e6 ? 1 : a < 5e6 ? 2 : 3; bins[2 * k]++; bins[2 * k + 1] += a / 1e6; }
  ratio.sort((a, b) => a - b);
  rows.push([(100 * area[g]) / 510.1e6, pieces[g], apart / 1e6, apartPieces, ratio.length, ratio[Math.floor(ratio.length / 2)]]);
}
const mid = (k: number) => { const v = rows.map((r) => r[k]).sort((a, b) => a - b); return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2; };
console.log(`${rows.length} planets, the middle of each: the greatest plate ${mid(0).toFixed(0)} % of the planet in ${mid(1).toFixed(0)} pieces; crust apart from its plate's main piece ${mid(2).toFixed(0)} M km2 in ${mid(3).toFixed(0)} pieces; plates over 1 M km2 ${mid(4).toFixed(0)}; the middle plate's edge ${mid(5).toFixed(1)} times a round plate's`);
console.log(`   the pieces apart, for each planet: under 0.2 M km2 (one to three cells): ${(bins[0] / rows.length).toFixed(0)} with ${(bins[1] / rows.length).toFixed(1)} M km2; 0.2 to 1: ${(bins[2] / rows.length).toFixed(0)} with ${(bins[3] / rows.length).toFixed(1)}; 1 to 5: ${(bins[4] / rows.length).toFixed(0)} with ${(bins[5] / rows.length).toFixed(1)}; over 5: ${(bins[6] / rows.length).toFixed(1)} with ${(bins[7] / rows.length).toFixed(1)}`);
