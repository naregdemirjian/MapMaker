// The engine's ice sheets over the real Earth's land, in its climate made colder: how much ice grows and where,
// beside the last ice age's (rough boxes).   node ice-earth.ts [level of the ice: 4 or 5]
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { derive } = await import(`${R0}/src/planet/model/physics.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { iceSheets } = await import(`${R0}/src/planet/water/ice.ts`);
const { toLevel } = await import(`${R0}/src/planet/mesh/transfer.ts`);
const MESH = 5, W = 4096, H = 2048, iceLevel = Number(process.argv[2] ?? 4);
const grid = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
const mesh = meshAt(MESH), n = mesh.n, all = new Float64Array(n), sumH = new Float64Array(n);
let cell = 0, rowStart = 0;
for (let j = 0; j < H; j++) {
  const lat = Math.PI / 2 - ((j + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
  cell = rowStart;
  for (let i = 0; i < W; i++) {
    const lon = ((i + 0.5) / W) * 2 * Math.PI - Math.PI;
    cell = walkNearest(mesh, cl * Math.cos(lon), cl * Math.sin(lon), sl, cell);
    if (i === 0) rowStart = cell;
    all[cell] += cl; sumH[cell] += grid.data[j * W + i] * grid.step * cl;
  }
}
const heights = new Int16Array(n), kinds = new Uint8Array(n);
for (let c = 0; c < n; c++) { const h = all[c] > 0 ? sumH[c] / all[c] : 0; heights[c] = Math.round(h); kinds[c] = h > -2000 ? 2 : 1; }
const def = newDefinition('earthlike', 1), x = derive(def);
const params = { level: MESH, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const pipe = new Pipeline(new LocalExecutor());
pipe.adopt('the Earth', [{ key: pipe.keyOf('tectonics', def, params), data: { times: Float64Array.of(0), heights, frameSea: Float64Array.of(0), kinds } }]);
const climate = (await pipe.product('climate', def, params)).data;
const temp = climate.monthly as Float32Array, precip = climate.precipMonthly as Float32Array;
const coarse = meshAt(iceLevel), m = coarse.n;
const down = (f: ArrayLike<number>) => (MESH > iceLevel ? toLevel(f, MESH, iceLevel) : Float64Array.from(f));
const monthsDown = (f: Float32Array) => { const out = new Float64Array(12 * m); for (let k = 0; k < 12; k++) out.set(down(f.subarray(k * n, (k + 1) * n)), k * m); return out; };
const bed = down(Float64Array.from(heights)), T = monthsDown(temp), P = monthsDown(precip);
const lat = new Float64Array(m), lon = new Float64Array(m);
for (let c = 0; c < m; c++) { lat[c] = (Math.asin(coarse.xyz[3 * c + 2]) * 180) / Math.PI; lon[c] = (Math.atan2(coarse.xyz[3 * c + 1], coarse.xyz[3 * c]) * 180) / Math.PI; }
const region = (la: number, lo: number) => la <= -60 ? 'Antarctica' : (lo >= -75 && lo < -10 && la >= 59) ? 'Greenland, Iceland' : (lo > -170 && lo < -50 && la >= 40) ? 'North America' : (lo >= -12 && lo < 110 && la >= 50) ? 'Europe to Taimyr' : (lo > -80 && lo < -62 && la <= -41) ? 'Patagonia' : (la > 25 && la < 45 && lo > 65 && lo < 105) ? 'Tibet and its ranges' : (la >= 50) ? 'Siberia, Alaska (east of Taimyr)' : 'elsewhere';
const names = ['Antarctica', 'Greenland, Iceland', 'North America', 'Europe to Taimyr', 'Patagonia', 'Tibet and its ranges', 'Siberia, Alaska (east of Taimyr)', 'elsewhere'];
// Summer: the three warmest months of each cell.
const jja = (c: number, k: number) => { const v = Array.from({ length: 12 }, (_, i) => T[i * m + c]); const top = [...v].sort((a, b) => b - a)[2]; return v[k] >= top; };
console.log(`ice at level ${iceLevel} (${m} cells); area in million km2 by region (the last ice age: North America about 16, Europe to Taimyr about 7 to 8, Antarctica 14, Greenland 2.3, Patagonia 0.5, Tibet under 1, Siberia and Alaska under 1.5; all about 44, 8.6 % of the surface)`);
console.log('| colder by | ' + names.join(' | ') + ' | all, % of the surface | m of sea |');
for (const [label, dAll, dSummer] of [['0', 0, 0], ['3 K', -3, 0], ['6 K', -6, 0], ['9 K', -9, 0], ['summers 4 K', 0, -4], ['summers 8 K', 0, -8], ['3 K, summers 4 more', -3, -4]] as Array<[string, number, number]>) {
  const t = Float64Array.from(T);
  for (let c = 0; c < m; c++) for (let k = 0; k < 12; k++) t[k * m + c] += dAll + (dSummer !== 0 && jja(c, k) ? dSummer : 0);
  const r = iceSheets({ mesh: coarse, radiusKm: def.body.radiusKm, gravity: x.gravity, bed, temp: t, precip: P, yearDays: x.yearDays, lapse: x.air.lapse, years: 60_000, dt: 500 });
  const by: Record<string, number> = {}; let tot = 0;
  for (let c = 0; c < m; c++) if (r.thickness[c] >= 1) { const a = coarse.area[c] * 6371 * 6371 / 1e6; by[region(lat[c], lon[c])] = (by[region(lat[c], lon[c])] ?? 0) + a; tot += a; }
  console.log(`| ${label} | ` + names.map((k) => (by[k] ?? 0).toFixed(1)).join(' | ') + ` | ${(100 * tot / 510).toFixed(1)} | ${r.seaLevelEquivalent.toFixed(0)} |`);
}
