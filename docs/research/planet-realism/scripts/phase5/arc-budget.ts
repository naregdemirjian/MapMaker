// Where the island arcs' crust goes through a history (million km3, the crust above the sea floor's own 7 km):
// fed to arcs at sea and on continents, gone down again with its plate (arc crust under `arcSink`), joined to
// another plate where plates met, grown past 25 km (counted a continent from then), and what stands at sea today.
// Needs the counters of arc-budget.patch in the plate step (and the hook that hands out the state).
//   [WELD=...] [SEEDS=1,2,...] MM_ROOT=<copy with the patch> node arc-budget.ts
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { CRUST, TAG } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in sh.WELD)) throw new Error(`No WELD setting ${k}`); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any; let S: any = null; G.__mmStep = (state: any) => { S = state; };
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8').split(',').map(Number);
const q = (v: number[], f: number) => { const s = v.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(f * (s.length - 1))] : NaN; };
const rows: number[][] = [], thick: number[] = [], stand: number[] = [], since: number[] = [], vol: number[] = [], upper: number[] = [], how: number[] = [], fedT: number[] = [], liveT: number[] = [], liveThick: number[] = [], lowerCont: number[] = [], standSince: number[] = [];
for (const seed of seeds) {
  const B = G.__arcB = { fedSea: 0, fedLand: 0, downArc: 0, downArcN: 0, downOther: 0, accreted: 0, promoted: 0, downThick: [] as number[], downSince: [] as number[], downVol: [] as number[], downUpper: [] as number[], downHow: [] as number[], downFedT: [] as number[], downLowerCont: [] as number[], accretedTo: {} as Record<number, number> };
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  const { mesh, owner, ref, plates, params } = S, R = params.radiusKm; let standing = 0, cells = 0;
  for (let c = 0; c < mesh.n; c++) { const p = plates[owner[c]]; if (!p) continue; const r = ref[c]; if (p.kind[r] !== CRUST.continental && (p.tags[r] & TAG.arc) && p.thickness[r] > 7.5) { standing += (p.thickness[r] - 7) * mesh.area[c] * R * R; cells++; stand.push(p.thickness[r]); standSince.push(p.orogeny[r]); if (p.orogeny[r] < 1) { liveT.push((p as any).__fedT?.[r] ?? 0); liveThick.push(p.thickness[r]); } } }
  rows.push([B.fedSea, B.fedLand, B.downArc, B.accreted, B.promoted, standing, B.downOther].map((v) => v / 1e6)); for (let i = 0; i < B.downThick.length; i++) { thick.push(B.downThick[i]); since.push(B.downSince[i]); vol.push(B.downVol[i]); upper.push(B.downUpper[i]); how.push(B.downHow[i]); fedT.push(B.downFedT[i]); lowerCont.push(B.downLowerCont[i]); }
  console.log(`seed ${seed}: fed at sea ${(B.fedSea / 1e6).toFixed(0)}, on continents ${(B.fedLand / 1e6).toFixed(0)}; gone down again ${(B.downArc / 1e6).toFixed(0)}; joined to another plate ${(B.accreted / 1e6).toFixed(0)} (the plate above: ${JSON.stringify(B.accretedTo)}); grown past 25 km ${(B.promoted / 1e6).toFixed(0)}; standing at sea today ${(standing / 1e6).toFixed(0)} in ${cells} cells; other thick floor gone down ${(B.downOther / 1e6).toFixed(0)}`);
}
const mid = (i: number) => q(rows.map((r) => r[i]), 0.5).toFixed(0);
console.log(`${seeds.length} planets, the middle (million km3): fed at sea ${mid(0)}, on continents ${mid(1)}; gone down again ${mid(2)}; joined to another plate ${mid(3)}; grown past 25 km ${mid(4)}; standing at sea today ${mid(5)}`);
console.log(`arc crust as it went down, km thick: quarter ${q(thick, 0.25).toFixed(1)}, half ${q(thick, 0.5).toFixed(1)}, three quarters ${q(thick, 0.75).toFixed(1)}, nine tenths ${q(thick, 0.9).toFixed(1)}`);
console.log(`arc crust standing at sea today, km thick: quarter ${q(stand, 0.25).toFixed(1)}, half ${q(stand, 0.5).toFixed(1)}, three quarters ${q(stand, 0.75).toFixed(1)}, nine tenths ${q(stand, 0.9).toFixed(1)}`);
// How long before it went down the arc crust was last fed (by its volume), and under what it went down.
{ const tot = vol.reduce((a, b) => a + b, 0), share = (f: (i: number) => boolean) => (100 * vol.reduce((a, v, i) => a + (f(i) ? v : 0), 0) / tot).toFixed(0);
  console.log(`of the arc crust gone down, by volume: last fed under 5 Myr before ${share((i) => since[i] < 5)} %, 5 to 20 ${share((i) => since[i] >= 5 && since[i] < 20)} %, 20 to 60 ${share((i) => since[i] >= 20 && since[i] < 60)} %, longer ${share((i) => since[i] >= 60)} %; under a continent ${share((i) => upper[i] === 2)} %, under an arc ${share((i) => upper[i] === 3)} %, under sea floor ${share((i) => upper[i] === 1)} %; over 12 km thick ${share((i) => thick[i] > 12)} %`);
  const fresh = (i: number) => since[i] < 5, tf = vol.reduce((a, v, i) => a + (fresh(i) ? v : 0), 0), sf = (f: (i: number) => boolean) => (100 * vol.reduce((a, v, i) => a + (fresh(i) && f(i) ? v : 0), 0) / tf).toFixed(0);
  console.log(`of that fed under 5 Myr before: gone down under the very plate that fed it ${sf((i) => how[i] === 1)} %, under a plate welded to that one ${sf((i) => how[i] === 2)} %, under a third plate ${sf((i) => how[i] === 3)} %; its own plate carries a continent ${sf((i) => lowerCont[i] === 1)} %; under a continent ${sf((i) => upper[i] === 2)} %, an arc ${sf((i) => upper[i] === 3)} %, sea floor ${sf((i) => upper[i] === 1)} %`);
  const n = standSince.length, sh2 = (f: (v: number) => boolean) => (100 * standSince.filter(f).length / n).toFixed(0);
  console.log(`of the arc crust standing at sea today, by cells: fed in the last 5 Myr ${sh2((v) => v < 5)} %, 5 to 20 Myr ago ${sh2((v) => v >= 5 && v < 20)} %, 20 to 60 ${sh2((v) => v >= 20 && v < 60)} %, longer ${sh2((v) => v >= 60)} %`); }
// How long each piece of arc crust was fed in all (the steps it stood within reach of an arc's axis).
console.log(`Myr fed in all: arc crust as it went down: quarter ${q(fedT, 0.25).toFixed(0)}, half ${q(fedT, 0.5).toFixed(0)}, three quarters ${q(fedT, 0.75).toFixed(0)}, nine tenths ${q(fedT, 0.9).toFixed(0)}; arc crust being fed at sea today: quarter ${q(liveT, 0.25).toFixed(0)}, half ${q(liveT, 0.5).toFixed(0)}, three quarters ${q(liveT, 0.75).toFixed(0)}, nine tenths ${q(liveT, 0.9).toFixed(0)} (its thickness: ${q(liveThick, 0.25).toFixed(1)}, ${q(liveThick, 0.5).toFixed(1)}, ${q(liveThick, 0.75).toFixed(1)}, ${q(liveThick, 0.9).toFixed(1)} km)`);
{ const r = liveT.map((t, i) => (liveThick[i] - 7) / Math.max(1, t)); console.log(`crust gained for each Myr fed, arc crust being fed today: quarter ${q(r, 0.25).toFixed(2)}, half ${q(r, 0.5).toFixed(2)}, three quarters ${q(r, 0.75).toFixed(2)} km`); }
