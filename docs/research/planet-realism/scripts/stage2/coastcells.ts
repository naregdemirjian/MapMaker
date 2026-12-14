// The sea cells beside land of one planet, by what their crust is: how many, how deep, how much sediment, how old.
const R0 = '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`), er = await import(`${R0}/src/planet/tectonics/erode.ts`);
for (const kv of (process.env.SHAPE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); sh.SHAPE[k] = Number(v); }
for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); er.GRADE[k] = Number(v); }
const seed = Number(process.argv[2] ?? 4), def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true };
const pipe = new Pipeline(new LocalExecutor());
const tec = (await pipe.product('tectonics', def, P)).data as any, sea = (await pipe.product('sea', def, P)).data as any;
const mesh = meshAt(5), n = mesh.n, h = sea.heights as Int16Array, KF = tec.kinds.length / n - 1;
const groups = new Map<string, { n: number; depth: number[]; sed: number[]; thick: number[]; age: number[] }>();
for (let c = 0; c < n; c++) {
  if (h[c] > 0 || Math.abs(mesh.lat[c]) > Math.PI / 3) continue;
  let near = false; for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (h[mesh.nbr[e]] > 0) near = true;
  if (!near) continue;
  const kind = tec.kinds[KF * n + c], tags = tec.tags[c], b = tec.boundary[c];
  const name = (kind === 2 ? 'continental' : kind === 3 ? 'arc' : 'oceanic') + (tags & 16 ? ' rifted' : '') + (tags & 32 ? ' arc-built' : '') + (tags & 3 ? ' sutured/accreted' : '') + (b === 2 ? ' | at a convergent boundary' : b === 1 ? ' | at a divergent boundary' : '');
  const g = groups.get(name) ?? { n: 0, depth: [], sed: [], thick: [], age: [] };
  g.n++; g.depth.push(h[c]); g.sed.push(tec.sediment[c]); g.thick.push(tec.thickness[c]); g.age.push(tec.age[c]); groups.set(name, g);
}
const med = (v: number[]) => { v.sort((a, b) => a - b); return v[v.length >> 1]; };
const tot = [...groups.values()].reduce((s, g) => s + g.n, 0);
for (const [k, g] of [...groups.entries()].sort((a, b) => b[1].n - a[1].n)) console.log(`${(100 * g.n / tot).toFixed(0).padStart(3)} %  ${k.padEnd(62)} depth ${med(g.depth).toFixed(0).padStart(6)} m  sediment ${med(g.sed).toFixed(1).padStart(5)} km  crust ${med(g.thick).toFixed(0).padStart(3)} km  age ${med(g.age).toFixed(0)} Myr`);
