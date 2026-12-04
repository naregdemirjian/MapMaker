// Why arc crust goes down again (D328: three fifths of what is fed at sea): for every cell of arc crust that goes down,
// what stood above it (a continent or thick arc, or sea floor), whether the two plates' sides were remembered and
// since when, how long before each of the two plates was made or last split, and whether the plate above is the one
// whose floor fed this arc. By volume. Needs the counters of arc-trials.patch with `downWhy` (this file's own lines
// in the plate step: see arc-why.patch) and the hook that hands out the state.
//   [WELD=...] [SEEDS=1,2,...] MM_ROOT=<copy with the patches> node arc-why.ts
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in sh.WELD)) throw new Error(`No WELD setting ${k}`); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any; G.__mmStep = () => {};
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8').split(',').map(Number);
const all = { vol: [] as number[], why: [] as number[], mem: [] as number[], bl: [] as number[], bu: [] as number[], how: [] as number[], fedT: [] as number[] };
let fed = 0;
for (const seed of seeds) {
  const B = G.__arcB = { fedSea: 0, fedLand: 0, downArc: 0, downArcN: 0, downOther: 0, accreted: 0, promoted: 0, downThick: [] as number[], downSince: [] as number[], downVol: [] as number[], downUpper: [] as number[], downHow: [] as number[], downFedT: [] as number[], downLowerCont: [] as number[], accretedTo: {} as Record<number, number>,
    downWhy: [] as number[], downMemAge: [] as number[], downBornL: [] as number[], downBornU: [] as number[] };
  G.__polSet = new Map<number, number>();
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  fed += B.fedSea;
  for (let i = 0; i < B.downVol.length; i++) { all.vol.push(B.downVol[i]); all.why.push(B.downWhy[i]); all.mem.push(B.downMemAge[i]); all.bl.push(B.downBornL[i]); all.bu.push(B.downBornU[i]); all.how.push(B.downHow[i]); all.fedT.push(B.downFedT[i]); }
}
const tot = all.vol.reduce((s, v) => s + v, 0), share = (f: (i: number) => boolean) => { let s = 0; for (let i = 0; i < all.vol.length; i++) if (f(i)) s += all.vol[i]; return (100 * s / tot).toFixed(0) + ' %'; };
console.log(`${seeds.length} planets: arc crust fed at sea ${(fed / 1e6 / seeds.length).toFixed(0)} million km3 a planet; gone down again ${(tot / 1e6 / seeds.length).toFixed(0)}`);
console.log('what stood above: a continent or thick arc', share((i) => all.why[i] === 0), '| sea floor, the sides remembered', share((i) => all.why[i] === 1), '| sea floor, no side remembered', share((i) => all.why[i] === 3));
for (const [name, w] of [['under a continent or thick arc', 0], ['under sea floor, sides remembered', 1], ['under sea floor, none remembered', 3]] as Array<[string, number]>) {
  const m = (i: number) => all.why[i] === w;
  console.log(`  ${name}: the plate above is the one whose floor fed the arc ${share((i) => m(i) && all.how[i] === 1)}, welded to it ${share((i) => m(i) && all.how[i] === 2)}, another ${share((i) => m(i) && all.how[i] === 3)}`);
  console.log(`      the arc's own plate made or split under 10 Myr before ${share((i) => m(i) && all.bl[i] < 10)}, 10 to 30 ${share((i) => m(i) && all.bl[i] >= 10 && all.bl[i] < 30)}, longer ${share((i) => m(i) && all.bl[i] >= 30)}; the plate above: ${share((i) => m(i) && all.bu[i] < 10)}, ${share((i) => m(i) && all.bu[i] >= 10 && all.bu[i] < 30)}, ${share((i) => m(i) && all.bu[i] >= 30)}`);
  if (w === 1) console.log(`      the sides were set under 10 Myr before ${share((i) => m(i) && all.mem[i] >= 0 && all.mem[i] < 10)}, 10 to 30 ${share((i) => m(i) && all.mem[i] >= 10 && all.mem[i] < 30)}, longer ${share((i) => m(i) && all.mem[i] >= 30)}, passed on by a split ${share((i) => m(i) && all.mem[i] < 0)}`);
}
console.log('fed for under 5 Myr before going down', share((i) => all.fedT[i] < 5), '| 5 to 20', share((i) => all.fedT[i] >= 5 && all.fedT[i] < 20), '| longer', share((i) => all.fedT[i] >= 20));
