// Phase 3 of the foundation plan: what a planet's trenches lie between. Every stretch of trench today by the smaller
// of the two plates it parts (plates by what moves as one) and by whether a continent lies within 300 km of it; and
// the same for every boundary line by kind. Summed over the seeds given, thousand km for each planet.
//   [WELD=...] node trench-kinds.ts <seed> [<seed> ...]
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in sh.WELD)) throw new Error(`No WELD setting ${k}`); sh.WELD[k] = Number(v); } }
const mesh = meshAt(5), n = mesh.n; let tot = 0; for (let c = 0; c < n; c++) tot += mesh.area[c];
const KIND = ['', 'ridge', 'rift', 'trench', 'collision', 'slide'], SIZE = ['under 1', '1 to 5', '5 to 20', 'over 20'];
const sizeOf = (a: number) => (a < 1e6 ? 0 : a < 5e6 ? 1 : a < 20e6 ? 2 : 3);
const sum: Record<string, number> = {}, add = (k: string, v: number) => { sum[k] = (sum[k] ?? 0) + v; };
const seeds = process.argv.slice(2).map(Number);
for (const seed of seeds) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }, pipe = new Pipeline(new LocalExecutor());
  const tec = (await pipe.product('tectonics', def, P)).data as any, ft = (await pipe.product('features', def, P)).data as any;
  const F = tec.times.length, o = (F - 1) * n, rot = tec.frameRotations[F - 1], ids = new Map<string, number>(), unit = new Int32Array(n);
  for (let c = 0; c < n; c++) { const p = tec.plates[o + c], k = `${rot[8 * p + 4].toPrecision(9)},${rot[8 * p + 5].toPrecision(9)},${rot[8 * p + 6].toPrecision(9)}`; if (!ids.has(k)) ids.set(k, ids.size); unit[c] = ids.get(k)!; }
  const area = new Float64Array(ids.size);
  for (let c = 0; c < n; c++) area[unit[c]] += (mesh.area[c] / tot) * 510.1e6;
  const cont = (c: number) => tec.kinds[o + c] === 2;
  // The cells within two steps of a cell (about 500 km across at this size of cell).
  const near = (c: number) => { const s = new Set<number>([c]); for (let d = 0; d < 2; d++) for (const x of [...s]) for (let e = mesh.nbrStart[x]; e < mesh.nbrStart[x + 1]; e++) s.add(mesh.nbr[e]); return [...s]; };
  let hint = 0;
  for (let l = 0; l + 1 < ft.lineStart.length; l++) {
    const kind = KIND[ft.lineKind[l]] ?? 'other';
    for (let k = ft.lineStart[l]; k + 1 < ft.lineStart[l + 1]; k++) {
      const ax = ft.lineXyz[3 * k], ay = ft.lineXyz[3 * k + 1], az = ft.lineXyz[3 * k + 2], bx = ft.lineXyz[3 * k + 3], by = ft.lineXyz[3 * k + 4], bz = ft.lineXyz[3 * k + 5];
      const len = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by + az * bz))) * 6371 / 1000;
      const m = Math.hypot(ax + bx, ay + by, az + bz) || 1;
      hint = walkNearest(mesh, (ax + bx) / m, (ay + by) / m, (az + bz) / m, hint);
      const cells = near(hint), units = new Map<number, number>();
      for (const c of cells) units.set(unit[c], (units.get(unit[c]) ?? 0) + 1);
      // The two plates most of the cells round the stretch are on.
      const two = [...units.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map((e) => area[e[0]]);
      const least = Math.min(...two), where = cells.some(cont) ? 'by a continent' : 'at sea';
      add(`${kind} | all`, len); add(`${kind} | ${where}`, len); add(`${kind} | smaller plate ${SIZE[sizeOf(least)]} M km2`, len);
      if (kind === 'trench') add(`trench ${where} | smaller plate ${SIZE[sizeOf(least)]} M km2`, len);
    }
  }
  add('plates | all', ids.size); for (const a of area) add(`plates | ${SIZE[sizeOf(a)]} M km2`, 1);
}
console.log(`${seeds.length} planets, for each planet (thousand km of line; plates in number):`);
for (const k of Object.keys(sum).sort()) console.log(`  ${k.padEnd(52)} ${(sum[k] / seeds.length).toFixed(1)}`);
