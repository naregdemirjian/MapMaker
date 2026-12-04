// D331: where a planet's land stands, by the crust under it, and what sets the sea's level. For each planet (the
// history's last moment, at the cells): continental crust and arcs, % of the planet (cont, arc); the land on each and
// on sea floor (landCont, landArc, landOcean); the continents' mean thickness, km, and their crust's volume, km over
// the sphere (thCont, volCont); the sea floor's mean depth and the continents' mean height, m; the floor's mean age;
// the sea's share; continental crust by thickness (t0 under 15 km, t1 to 20, t2 to 25, t3 to 30, t4 to 35, t5 to 40,
// t6 to 50, t7 over 50), % of the planet; floor made, gone down and collided through the history (steradians).
//   [WELD=...] [SUBD=...] [MM_ROOT=<copy>] node land-where.ts 1,2,3,4
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { icosphere } = await import(`${R0}/src/planet/mesh/icosphere.ts`).catch(() => ({ icosphere: null })) as any;
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`), re = await import(`${R0}/src/planet/tectonics/reorganise.ts`);
const set = (env: string | undefined, o: any, name: string) => { for (const kv of (env ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in o)) throw new Error(`No ${name} setting ${k}`); o[k] = Number(v); } };
set(process.env.WELD, sh.WELD, 'WELD'); set(process.env.SUBD, re.SUBDUCTION, 'SUBD');
for (const seed of process.argv[2].split(',').map(Number)) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }, pipe = new Pipeline(new LocalExecutor());
  const tec = (await pipe.product('tectonics', def, P)).data as any, sea = (await pipe.product('sea', def, P)).data as any, F = tec.times.length, n = tec.age.length, o = (F - 1) * n;
  const a = { ocean: 0, cont: 0, arc: 0 }, land = { ocean: 0, cont: 0, arc: 0 }, th = { ocean: 0, cont: 0, arc: 0 }, ht = { ocean: 0, cont: 0, arc: 0 }; let age = 0, thinCont = 0, contLandH = 0;
  const hist = new Array(8).fill(0);        // continental crust by thickness: <15, 15-20, 20-25, 25-30, 30-35, 35-40, 40-50, 50+
  for (let c = 0; c < n; c++) {
    const k = tec.kinds[o + c] === 2 ? 'cont' : tec.kinds[o + c] === 3 ? 'arc' : 'ocean';
    a[k]++; th[k] += tec.thickness[c]; ht[k] += sea.heights[c]; if (sea.heights[c] > 0) land[k]++;
    if (k === 'ocean') age += tec.age[c];
    if (k === 'cont') { const t = tec.thickness[c]; hist[t < 15 ? 0 : t < 20 ? 1 : t < 25 ? 2 : t < 30 ? 3 : t < 35 ? 4 : t < 40 ? 5 : t < 50 ? 6 : 7]++; }
  }
  const r = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d, pc = (x: number) => r(100 * x / n);
  console.log(JSON.stringify({ seed, cont: pc(a.cont), arc: pc(a.arc), landCont: pc(land.cont), landArc: pc(land.arc), landOcean: pc(land.ocean), land: pc(land.cont + land.arc + land.ocean),
    thCont: r(th.cont / a.cont), thArc: r(th.arc / Math.max(1, a.arc)), volCont: r(th.cont / n, 2), volArc: r(th.arc / n, 2), depthOcean: Math.round(-ht.ocean / a.ocean), heightCont: Math.round(ht.cont / a.cont), floorAge: r(age / a.ocean),
    level: Math.round(sea.level), share: r(100 * sea.share), ...Object.fromEntries(hist.map((x, i) => ['t' + i, pc(x)])), made: r(tec.stats.created, 2), gone: r(tec.stats.consumed, 2), collided: r(tec.stats.collided, 3) }));
}
