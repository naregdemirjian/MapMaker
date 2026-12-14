// At the cells, by how far in from the sea a land cell lies (1 to 4 cells): its crust's thickness, its sediment,
// how long since it was last in a mountain belt, and what marks it carries (rifted, arc-fed, suture).
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { TAG } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const G = globalThis as any; let S: any = null; G.__mmStep = (st: any) => { S = st; };
const acc = [1, 2, 3, 4].map(() => ({ thick: [] as number[], sed: [] as number[], orog: [] as number[], h: [] as number[], rift: 0, arc: 0, sut: 0, n: 0 }));
for (const seed of (process.env.SEEDS ?? '1,2,3,4,5,6').split(',').map(Number)) {
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  const st = S, { mesh, owner, ref, plates } = st, { n, nbrStart, nbr } = mesh; const h = (c: number) => (st.height[c] - st.seaLevel) * 1000;
  const d = new Int32Array(n).fill(99); let f: number[] = []; for (let c = 0; c < n; c++) if (!(h(c) > 0)) { d[c] = 0; f.push(c); }
  for (let r = 1; r <= 4; r++) { const nx: number[] = []; for (const c of f) for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (d[j] > r) { d[j] = r; nx.push(j); } } f = nx; }
  for (let c = 0; c < n; c++) { if (d[c] < 1 || d[c] > 4 || owner[c] < 0) continue; const p = plates[owner[c]], r = ref[c], a = acc[d[c] - 1]; a.n++; a.thick.push(p.thickness[r]); a.sed.push(p.sediment[r]); a.orog.push(p.orogeny[r]); a.h.push(h(c)); if (p.tags[r] & TAG.rift) a.rift++; if (p.tags[r] & TAG.arc) a.arc++; if (p.tags[r] & TAG.suture) a.sut++; }
}
const med = (v: number[]) => v.slice().sort((x, y) => x - y)[v.length >> 1];
acc.forEach((a, k) => console.log(`land ${k + 1} cells in from the sea: height ${med(a.h).toFixed(0)} m; crust ${med(a.thick).toFixed(1)} km; sediment ${med(a.sed).toFixed(2)} km; ${med(a.orog).toFixed(0)} Myr since a mountain belt; rifted ${(100 * a.rift / a.n).toFixed(0)} %, arc-fed ${(100 * a.arc / a.n).toFixed(0)} %, suture ${(100 * a.sut / a.n).toFixed(0)} %`));
