// What becomes of an arc's strip that comes away from its plate (the trial switch `backarc`, backarc-trial.patch): for
// every strip, its cells, those of continental crust and those above the sea when it comes away and 5, 10, 20, 40, 80,
// 160 Myr later (the history's own plate number stays with the strip's crust), and how much new floor lies behind it.
//   MM_ROOT=<copy with the patch> WELD=backarc=0.5[,backarcBow=1] node strip-life.ts <seeds, e.g. 1,2,3,4>
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (k in sh.WELD) sh.WELD[k] = Number(v); else throw new Error(`No WELD setting ${k}`); }
const mesh = meshAt(5), n = mesh.n, AGES = [0, 5, 10, 20, 40, 80, 160];
const sum = AGES.map(() => ({ k: 0, cells: 0, cont: 0, land: 0, young: 0 }));
let events = 0;
for (const seed of (process.argv[2] ?? '1').split(',').map(Number)) {
  const ev: Array<{ t: number; q: number }> = [];
  (globalThis as any).__mmBack = (state: any, _p: any, q: any) => { ev.push({ t: state.time, q: q.id }); };
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 5, sea: true };
  const tec = (await new Pipeline(new LocalExecutor()).product('tectonics', def, P)).data as any, F = tec.times.length;
  // (With the bow form the hook is given the plate left behind; the strips are then the plates born at that time: skip.)
  // (The frames are told in Myr before today; the history's own clock runs forward from 0 at its start.)
  const t0 = 0, at = (f: number) => tec.times[0] - tec.times[f];
  for (const e of ev) {
    const f0 = tec.times.findIndex((_: number, f: number) => at(f) >= e.t - t0); if (f0 < 0) continue;
    let base = 0; for (let c = 0; c < n; c++) if (tec.plates[f0 * n + c] === e.q) base++;
    if (!base) continue;
    events++;
    AGES.forEach((a, i) => {
      const f = tec.times.findIndex((_: number, g: number) => at(g) >= at(f0) + a); if (f < 0) return;
      let cells = 0, cont = 0, land = 0;
      for (let c = 0; c < n; c++) if (tec.plates[f * n + c] === e.q) { cells++; if (tec.kinds[f * n + c] === 2) cont++; if (tec.heights[f * n + c] > 0) land++; }
      sum[i].k++; sum[i].cells += cells / base; sum[i].cont += cont / base; sum[i].land += land / base;
    });
  }
  console.log(`seed ${seed}: ${ev.length} strips came away`);
}
console.log(`${events} strips followed. Myr after | strips still in the history's span | cells, continental cells, cells above the sea (each over the strip's cells at the start)`);
AGES.forEach((a, i) => { const s = sum[i]; if (s.k) console.log(`${String(a).padStart(4)} | ${s.k} | ${(s.cells / s.k).toFixed(2)} | ${(s.cont / s.k).toFixed(2)} | ${(s.land / s.k).toFixed(2)}`); });
