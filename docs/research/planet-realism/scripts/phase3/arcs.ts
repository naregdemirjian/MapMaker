// Today's crust above the trenches: cells tagged as arcs (thickened over a slab), by kind; their thickness and height
// beside the continents' other crust; and how much of the land over 1,500 m is arc, suture (collision) or neither.
const R0 = '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { TAG } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const mesh = meshAt(5), n = mesh.n; let tot = 0; for (let c = 0; c < n; c++) tot += mesh.area[c];
const q = (v: number[], p: number) => { v.sort((a, b) => a - b); return v.length ? v[Math.floor(p * (v.length - 1))] : NaN; };
for (const seed of (process.argv[2] ?? '1').split(',').map(Number)) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }, pipe = new Pipeline(new LocalExecutor());
  const tec = (await pipe.product('tectonics', def, P)).data as any, sea = (await pipe.product('sea', def, P)).data as any, F = tec.times.length, o = (F - 1) * n, h = sea.heights;
  const share = (f: (c: number) => boolean) => { let a = 0; for (let c = 0; c < n; c++) if (f(c)) a += mesh.area[c]; return (100 * a) / tot; };
  const cont = (c: number) => tec.kinds[o + c] === 2, arc = (c: number) => (tec.tags[c] & TAG.arc) !== 0, sut = (c: number) => (tec.tags[c] & (TAG.suture | TAG.accreted)) !== 0;
  const th = (f: (c: number) => boolean) => { const v: number[] = []; for (let c = 0; c < n; c++) if (f(c)) v.push(tec.thickness[c]); return `${q(v, 0.25).toFixed(0)}/${q(v, 0.5).toFixed(0)}/${q(v, 0.9).toFixed(0)}`; };
  const hh = (f: (c: number) => boolean) => { const v: number[] = []; for (let c = 0; c < n; c++) if (f(c)) v.push(h[c]); return `${q(v, 0.25).toFixed(0)}/${q(v, 0.5).toFixed(0)}/${q(v, 0.9).toFixed(0)}`; };
  const land = (c: number) => h[c] > 0, high = (c: number) => h[c] >= 1500;
  console.log(`seed ${seed}: of the surface: continental ${share(cont).toFixed(1)} %, tagged arc ${share(arc).toFixed(1)} % (continental and arc ${share((c) => cont(c) && arc(c)).toFixed(1)}, arc crust kind 3: ${share((c) => tec.kinds[o + c] === 3).toFixed(1)}, ocean floor tagged arc ${share((c) => tec.kinds[o + c] === 1 && arc(c)).toFixed(1)})`);
  console.log(`   continental crust tagged arc: thickness km 25/50/90 ${th((c) => cont(c) && arc(c))}, height m ${hh((c) => cont(c) && arc(c))}; not tagged: thickness ${th((c) => cont(c) && !arc(c) && !sut(c))}, height ${hh((c) => cont(c) && !arc(c) && !sut(c))}; sutures: thickness ${th((c) => cont(c) && sut(c))}, height ${hh((c) => cont(c) && sut(c))}`);
  const hi = share(high);
  console.log(`   land over 1,500 m: ${hi.toFixed(2)} % of the surface: on sutures ${((100 * share((c) => high(c) && sut(c))) / hi).toFixed(0)} %, on arcs only ${((100 * share((c) => high(c) && arc(c) && !sut(c))) / hi).toFixed(0)} %, neither ${((100 * share((c) => high(c) && !arc(c) && !sut(c))) / hi).toFixed(0)} %; land that is arc ${((100 * share((c) => land(c) && arc(c))) / share(land)).toFixed(0)} % of the land`);
}
