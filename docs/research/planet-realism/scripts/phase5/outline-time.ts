// The lands' outline through a history: at each kept moment, the great lands' own outline (edges for each cell, lands
// of 100 cells and more), lands of 1 to 30 cells for each 1,000 land cells, and the land's share. Middle of the planets.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
{ const er = await import(`${R0}/src/planet/tectonics/erode.ts`); for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (er.GRADE as any)[k] = Number(v); } }
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); } }
const mesh = meshAt(5), n = mesh.n, { xyz, nbrStart, nbr } = mesh; const per: number[][][] = [], perC: number[][][] = []; let times: number[] = [];
for (const seed of process.argv.slice(2).map(Number)) {
  const t = (await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any; times = Array.from(t.times);
  for (let F = 0; F < t.times.length; F++) for (const what of [0, 1]) { const land = (c: number) => (what ? t.kinds[F * n + c] === 2 : t.heights[F * n + c] > 0) && Math.abs(xyz[3 * c + 2]) <= 0.87;
    const lab = new Int32Array(n).fill(-1); let bigC = 0, bigE = 0, small = 0, tot = 0, cells = 0;
    for (let c0 = 0; c0 < n; c0++) { if (Math.abs(xyz[3 * c0 + 2]) <= 0.87) cells++; if (!land(c0) || lab[c0] >= 0) continue; let sz = 0, ed = 0; const st = [c0]; lab[c0] = 1; while (st.length) { const c = st.pop()!; sz++; for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) { const j = nbr[e]; if (!land(j)) ed++; else if (lab[j] < 0) { lab[j] = 1; st.push(j); } } } tot += sz; if (sz >= 100) { bigC += sz; bigE += ed; } else if (sz <= 30) small++; }
    ((what ? perC : per)[F] ??= []).push([bigE / Math.max(1, bigC), 1000 * small / Math.max(1, tot), 100 * tot / cells]); }
}
const med = (v: number[]) => v.slice().sort((a, b) => a - b)[v.length >> 1];
per.forEach((rows, F) => { if (F % 2 === 0) console.log(`${String(Math.round(times[F])).padStart(5)} Myr: great lands' outline ${med(rows.map((r) => r[0])).toFixed(2)}; small lands ${med(rows.map((r) => r[1])).toFixed(1)} for each 1,000 land cells; land ${med(rows.map((r) => r[2])).toFixed(1)} %  |  continental crust: outline ${med(perC[F].map((r) => r[0])).toFixed(2)}; small pieces ${med(perC[F].map((r) => r[1])).toFixed(1)}; ${med(perC[F].map((r) => r[2])).toFixed(1)} %`); });
