// The continents' crust under the sea at the cells: what it is. By depth: its thickness, the share that an arc fed, that was stretched (thin), and how far it lies from land.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { TAG } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any; let S: any = null; G.__mmStep = (st: any) => { S = st; };
const B = [[0, 200], [200, 500], [500, 1500], [1500, 9000]];
const acc = B.map(() => ({ n: 0, thick: [] as number[], arc: 0, far: 0, orog: [] as number[] })); let seaCells = 0, seeds = 0;
for (const seed of (process.env.SEEDS ?? '1,2,3,4,5,6').split(',').map(Number)) {
  seeds++;
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  const st = S, { mesh, owner, ref, plates } = st, { n, nbrStart, nbr } = mesh;
  const h = (c: number) => (st.height[c] - st.seaLevel) * 1000;
  const d = new Int32Array(n).fill(99); let f: number[] = []; for (let c = 0; c < n; c++) if (h(c) >= 0) { d[c] = 0; f.push(c); }
  for (let r = 1; r <= 3; r++) { const nx: number[] = []; for (const c of f) for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (d[j] > r) { d[j] = r; nx.push(j); } } f = nx; }
  for (let c = 0; c < n; c++) {
    if (h(c) >= 0) continue; seaCells++;
    const p = plates[owner[c]], r = ref[c]; if (p.kind[r] !== 2) continue;
    const k = B.findIndex(([lo, hi]) => -h(c) >= lo && -h(c) < hi), a = acc[k];
    a.n++; a.thick.push(p.thickness[r]); if (p.tags[r] & TAG.arc) a.arc++; if (d[c] > 2) a.far++;
  }
}
const med = (v: number[]) => v.slice().sort((x, y) => x - y)[v.length >> 1];
B.forEach(([lo, hi], k) => { const a = acc[k]; console.log(`continental crust ${lo}-${hi} m under the sea: ${((100 * a.n) / seaCells).toFixed(1)} % of the sea; thickness ${med(a.thick)?.toFixed(0)} km in the middle; fed by an arc ${((100 * a.arc) / Math.max(1, a.n)).toFixed(0)} %; over 500 km from any land ${((100 * a.far) / Math.max(1, a.n)).toFixed(0)} %`); });
