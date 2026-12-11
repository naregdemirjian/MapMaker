// Phase 4 of the foundation plan: how wet the land is, the real Earth and invented planets through the same climate
// and water (the engine's own, at the foundation's cells of 240 km). For each world: the land's share, its mean rain
// and run-off (mm a year), and the same by distance from the sea (over land, in steps of a cell).
// Measured on the real Earth: rain on land about 800 mm a year, run-off 316 (HydroRIVERS, sinks.py).
//   node rain.ts earth | <seed> ...
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { sampleGrid } = await import(`${R0}/src/planet/mesh/transfer.ts`);
const { definitionFromPreset, newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { derive } = await import(`${R0}/src/planet/model/physics.ts`);
const { seasonalClimate } = await import(`${R0}/src/planet/climate/ebm.ts`);
const { hydroclimate } = await import(`${R0}/src/planet/climate/hydroclimate.ts`);
const { insolationCells, sunlightOf } = await import(`${R0}/src/planet/climate/insolation.ts`);
const { hydrology } = await import(`${R0}/src/planet/water/hydrology.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const mesh = meshAt(5), n = mesh.n, STEPS = [[0, 1], [2, 3], [4, 6], [7, 99]], NAMES = ['to 360 km', '360 to 840', '840 to 1,560', 'beyond 1,560'];
const rows: number[][] = [];
for (const arg of process.argv.slice(2)) {
  let def: any, h: ArrayLike<number>;
  if (arg === 'earth') {
    const t = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
    def = definitionFromPreset('earthlike'); h = sampleGrid(mesh, t.data, 4096, 2048, 1);
  } else {
    def = newDefinition('earthlike', Number(arg));
    h = ((await new Pipeline(new LocalExecutor()).product('sea', def, { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any).heights;
  }
  const x = derive(def), cl = seasonalClimate(mesh, def, x, h), hy = hydroclimate(mesh, def, x, h, cl.monthly, 4, cl.dryWarm);
  const sun = insolationCells(mesh, sunlightOf(def, x), 0, n);
  const w = hydrology({ mesh, radiusKm: 6371, height: h, temp: hy.tempMonthly, precip: hy.precipMonthly, sun: sun.monthly, yearDays: x.yearDays });
  // Steps from the sea over land (the Earth's ice-covered south left out, as the mapped rivers leave it out).
  const land = (c: number) => h[c] > 0 && mesh.lat[c] > (-60 * Math.PI) / 180, far = new Int32Array(n).fill(-1);
  let front: number[] = [];
  for (let c = 0; c < n; c++) if (land(c)) { for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (!(h[mesh.nbr[e]] > 0)) { far[c] = 0; front.push(c); break; } }
  for (let d = 1; front.length; d++) { const next: number[] = []; for (const c of front) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const j = mesh.nbr[e]; if (land(j) && far[j] < 0) { far[j] = d; next.push(j); } } front = next; }
  let A = 0, all = 0, P = 0, Q = 0; const a = STEPS.map(() => 0), p = STEPS.map(() => 0), q = STEPS.map(() => 0);
  for (let c = 0; c < n; c++) {
    all += mesh.area[c];
    if (!land(c) || far[c] < 0) continue;
    const ar = mesh.area[c], k = STEPS.findIndex(([lo, hi]) => far[c] >= lo && far[c] <= hi);
    A += ar; P += ar * hy.precipAnnual[c]; Q += ar * w.balance.runoff[c]; a[k] += ar; p[k] += ar * hy.precipAnnual[c]; q[k] += ar * w.balance.runoff[c];
  }
  rows.push([100 * A / all, P / A, Q / A, ...STEPS.flatMap((_, k) => [100 * a[k] / A, a[k] ? p[k] / a[k] : NaN, a[k] ? q[k] / a[k] : NaN])]);
}
const mid = (k: number) => { const v = rows.map((r) => r[k]).filter((u) => !Number.isNaN(u)).sort((u, w) => u - w); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : NaN; };
console.log(`${rows.length} world(s), the middle of each: land ${mid(0).toFixed(1)} % (south of 60 S left out); rain on land ${mid(1).toFixed(0)} mm a year, run-off ${mid(2).toFixed(0)}`);
NAMES.forEach((nm, k) => console.log(`  ${nm.padEnd(14)} ${mid(3 + 3 * k).toFixed(0).padStart(3)} % of the land   rain ${mid(4 + 3 * k).toFixed(0).padStart(5)}   run-off ${mid(5 + 3 * k).toFixed(0).padStart(4)}`));
