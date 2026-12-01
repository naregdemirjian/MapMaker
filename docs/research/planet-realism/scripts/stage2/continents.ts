// Continents (D298): the foundation's large shapes for several seeds of the Earth-like preset against the Earth's as a
// foundation would hold it (earth-src.bin), and what the plates' crust is at the coasts and inland.
//   SHAPE='key=value,...' GRADE='key=value,...' node continents.ts <earth-src.bin> [seeds, default 1..8]
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
import { levels } from './found-stats.ts';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const er = await import(`${R0}/src/planet/tectonics/erode.ts`);
let sh: any = null;
try { sh = await import(`${R0}/src/planet/tectonics/shape.ts`); } catch { /* not there yet */ }
const set = (env: string | undefined, obj: any, name: string) => { for (const kv of (env ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (obj && k in obj) obj[k] = Number(v); else throw new Error(`No ${name} setting ${k}`); } };
set(process.env.GRADE, er.GRADE, 'GRADE'); set(process.env.SHAPE, sh?.SHAPE, 'SHAPE'); set(process.env.WELD, sh?.WELD, 'WELD');
const earth = deserialize(readFileSync(process.argv[2])), seeds = (process.argv[3] ?? '1,2,3,4,5,6,7,8').split(',').map(Number);
const rows: Array<Record<string, unknown>> = [], t0 = performance.now(), mesh = meshAt(5), n = mesh.n;
function shelfOf(d: number): number { return d > -1500 ? (d / 1500) * 130 : d > -3500 ? -130 - ((-1500 - d) / 2000) * 3370 : d; }
for (const seed of seeds) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
  const pipe = new Pipeline(new LocalExecutor());
  const sea = (await pipe.product('sea', def, P)).data, tec = (await pipe.product('tectonics', def, P)).data as any;
  const h = sea.heights as Int16Array, row = levels(h, 5) as Record<string, unknown>;
  // The crust: the continents' share, how much of it lies under the sea and how deep; the sea beside land by its crust;
  // the land's crust by how far from the sea.
  const KF = tec.kinds.length / n - 1, cont = (c: number) => tec.kinds[KF * n + c] === 2;
  let all = 0, contA = 0, contSea = 0, besideC = 0, besideAll = 0;
  const depth: number[] = [], thickSea: number[] = [], sedSea: number[] = [], besideCont: number[] = [], besideOc: number[] = [];
  const hops = new Int32Array(n); let front: number[] = [];
  for (let c = 0; c < n; c++) if (h[c] > 0) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (h[mesh.nbr[e]] <= 0) { hops[c] = 1; front.push(c); break; }
  for (let k = 2; front.length; k++) { const next: number[] = []; for (const c of front) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const o = mesh.nbr[e]; if (h[o] > 0 && !hops[o]) { hops[o] = k; next.push(o); } } front = next; }
  const thickBy: number[][] = [[], [], [], []], sedBy: number[][] = [[], [], [], []];
  for (let c = 0; c < n; c++) {
    if (Math.abs(mesh.lat[c]) > Math.PI / 3) continue;
    all += mesh.area[c];
    if (cont(c)) contA += mesh.area[c];
    if (h[c] > 0) { if (hops[c]) { thickBy[Math.min(4, hops[c]) - 1].push(tec.thickness[c]); sedBy[Math.min(4, hops[c]) - 1].push(tec.sediment[c]); } continue; }
    if (cont(c)) { contSea += mesh.area[c]; depth.push(h[c]); thickSea.push(tec.thickness[c]); sedSea.push(tec.sediment[c]); }
    let near = false; for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (h[mesh.nbr[e]] > 0) near = true;
    if (near) { besideAll++; if (cont(c)) { besideC++; besideCont.push(h[c]); } else besideOc.push(h[c]); }
  }
  const q = (v: number[], ps = [0.25, 0.5, 0.75]) => { v.sort((a, b) => a - b); return ps.map((p) => Math.round(10 * (v[Math.floor(p * v.length)] ?? NaN)) / 10); };
  row["continents' crust % of the surface"] = Math.round((1000 * contA) / all) / 10;
  row["of it under the sea, % of the surface"] = Math.round((1000 * contSea) / all) / 10;
  row["continents' crust under the sea: depth m (25/50/75)"] = q(depth);
  row['its thickness km'] = q(thickSea); row['its sediment km'] = q(sedSea);
  row['sea beside land on the continents\' crust %'] = Math.round((1000 * besideC) / besideAll) / 10;
  row['its depth there m'] = q(besideCont); row['and on the ocean\'s m'] = q(besideOc);
  row['land\'s crust km by cells from the sea 1/2/3/4+ (median)'] = thickBy.map((v) => q(v, [0.5])[0]);
  row['land\'s sediment km by cells from the sea (median)'] = sedBy.map((v) => q(v, [0.5])[0]);
  row['the sea against the crust\'s datum m'] = Math.round(1000 * tec.seaLevels[tec.seaLevels.length - 1]);
  row['rock worn in the history, million km3 a Myr'] = Math.round((100 * tec.stats.eroded) / 1e6 / Math.max(1, P.durationMyr + 200)) / 100;
  // (As the relief lays shelves, D276: the sea over the continents' crust down to 1,500 m drawn 0 to 130 m deep.)
  { const h2 = Float32Array.from(h); for (let c = 0; c < n; c++) if (h[c] < 0 && cont(c)) h2[c] = shelfOf(h[c]);
    const l2 = levels(h2, 5) as any; row['with the relief\'s shelves: steepness near the sea m/km (25/50/75)'] = l2['its steepness m/km (25/50/75)']; row['with shelves: step to sea beside it m (25/50/75)'] = l2['to sea beside it m (25/50/75)']; }
  rows.push(row);
}
const keys = Object.keys(rows[0]), E = levels(earth.heights, earth.meshLevel) as Record<string, unknown>;
{ const h2 = Float32Array.from(earth.heights as ArrayLike<number>); for (let c = 0; c < h2.length; c++) if (h2[c] < 0 && earth.continental[c]) h2[c] = shelfOf(h2[c]);
  const l2 = levels(h2, earth.meshLevel) as any; E['with the relief\'s shelves: steepness near the sea m/km (25/50/75)'] = l2['its steepness m/km (25/50/75)']; E['with shelves: step to sea beside it m (25/50/75)'] = l2['to sea beside it m (25/50/75)']; }
const mean = (k: string) => { const v = rows.map((r) => r[k]); return Array.isArray(v[0]) ? (v[0] as number[]).map((_, i) => Math.round((10 * v.reduce((a, b) => a + (b as number[])[i], 0)) / v.length) / 10) : Math.round((10 * (v as number[]).reduce((a, b) => a + b, 0)) / v.length) / 10; };
console.log(`settings: SHAPE ${process.env.SHAPE ?? '(as set)'} GRADE ${process.env.GRADE ?? '(as set)'}; ${seeds.length} seeds in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
// How far from the Earth's, as one number (each mark's miss against what planets differ by; the smaller the better).
{
  const m = (k: string) => mean(k) as any, e = (k: string) => E[k] as any;
  const parts: Record<string, number> = {
    'low land': Math.abs(m('under 200 m %') - e('under 200 m %')) / 5,
    middle: Math.abs(m('height centiles 10/25/50/75/90/99')[2] - e('height centiles 10/25/50/75/90/99')[2]) / 60,
    high: Math.abs(m('height centiles 10/25/50/75/90/99')[3] - e('height centiles 10/25/50/75/90/99')[3]) / 150 + Math.abs(m('height centiles 10/25/50/75/90/99')[4] - e('height centiles 10/25/50/75/90/99')[4]) / 300,
    rings: [0, 1, 2, 3].reduce((s, i) => s + Math.abs(m('its middle height m')[i] - e('its middle height m')[i]) / 80, 0) / 2,
    'low inland': Math.abs(m('low land (under 300 m) 3+ cells from the sea, % of land') - e('low land (under 300 m) 3+ cells from the sea, % of land')) / 4,
    'near the sea': 2 * [0, 1, 2].reduce((s, i) => s + Math.abs(Math.log(m('its steepness m/km (25/50/75)')[i] / e('its steepness m/km (25/50/75)')[i])) / 0.3, 0) / 3,
    'shelves drawn': 2 * [0, 1, 2].reduce((s, i) => s + Math.abs(Math.log(m("with the relief's shelves: steepness near the sea m/km (25/50/75)")[i] / e("with the relief's shelves: steepness near the sea m/km (25/50/75)")[i])) / 0.3, 0) / 3,
    peaks: [1, 2, 3, 4].reduce((s, i) => s + Math.abs(Math.log(m('land above its neighbours m rms, by height 0-500/-1000/-1500/-2500/over')[i] / e('land above its neighbours m rms, by height 0-500/-1000/-1500/-2500/over')[i])) / 0.3, 0) / 2,
    bands: [1, 2, 3, 4].reduce((s, i) => s + Math.abs(m('land % by height 0-500/-1000/-1500/-2500/over')[i] - e('land % by height 0-500/-1000/-1500/-2500/over')[i]) / 3, 0) / 2,
    'sea beside': Math.abs(m('sea cells beside land m')[1] - e('sea cells beside land m')[1]) / 250 + Math.abs(m('sea cells beside land m')[2] - e('sea cells beside land m')[2]) / 80,
  };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  console.log(`SCORE ${total.toFixed(2)}  (${Object.entries(parts).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')})  | under200 ${m('under 200 m %')} centiles ${JSON.stringify(m('height centiles 10/25/50/75/90/99'))} rings ${JSON.stringify(m('its middle height m'))} lowfar ${m('low land (under 300 m) 3+ cells from the sea, % of land')} steep ${JSON.stringify(m('its steepness m/km (25/50/75)'))} sea ${JSON.stringify(m('sea cells beside land m'))} land ${m('land % (under 60 deg)')} peaks ${JSON.stringify(m('land above its neighbours m rms, by height 0-500/-1000/-1500/-2500/over'))} bands ${JSON.stringify(m('land % by height 0-500/-1000/-1500/-2500/over'))} drawn ${JSON.stringify(m("with the relief's shelves: steepness near the sea m/km (25/50/75)"))} E ${JSON.stringify(e("with the relief's shelves: steepness near the sea m/km (25/50/75)"))}`);
}
for (const k of keys) console.log(`${k.padEnd(58)} Earth ${JSON.stringify(E[k] ?? '').padEnd(30)} planets ${JSON.stringify(mean(k))}`);
