// The app's own climate on the real Earth's land, as the globe's weather takes a planet's (WeatherSpec, D1060): for
// trying the made-up weather over the real Earth, beside NASA's photographs.
//   node docs/research/globe/overhaul/kit/clouds/earth-spec.ts <out.json> [seed]
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = new URL('../../../../../..', import.meta.url).pathname.replace(/\/$/, '');
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { sampleGrid, rasterize } = await import(`${R0}/src/planet/mesh/transfer.ts`);
const { definitionFromPreset } = await import(`${R0}/src/planet/model/definition.ts`);
const { derive } = await import(`${R0}/src/planet/model/physics.ts`);
const { seasonalClimate } = await import(`${R0}/src/planet/climate/ebm.ts`);
const { hydroclimate } = await import(`${R0}/src/planet/climate/hydroclimate.ts`);
const { orbitAt } = await import(`${R0}/src/planet/climate/insolation.ts`);
const W = 256, H = 128, mesh = meshAt(5), n = mesh.n;
const t = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
const def: any = definitionFromPreset('earthlike'), h = sampleGrid(mesh, t.data, 4096, 2048, 1);
const x = derive(def), cl = seasonalClimate(mesh, def, x, h), hy = hydroclimate(mesh, def, x, h, cl.monthly, 4, cl.dryWarm);
const month = (f: ArrayLike<number>, m: number) => Array.from(rasterize(mesh, Array.prototype.slice.call(f, m * n, (m + 1) * n), W, H), (v: number) => +v.toFixed(2));
const cells = (f: (c: number) => number) => Array.from(rasterize(mesh, Float64Array.from({ length: n }, (_, c) => f(c)), W, H), (v: number) => +v.toFixed(3));
writeFileSync(process.argv[2], JSON.stringify({
  W, H, temp: Array.from({ length: 12 }, (_, m) => month(hy.tempMonthly, m)), rain: Array.from({ length: 12 }, (_, m) => month(hy.precipMonthly, m)),
  lambda: Array.from({ length: 12 }, (_, m) => orbitAt((m + 0.5) / 12, def.orbit.eccentricity, def.orbit.perihelionDeg).lambda), monthDays: x.yearDays / 12,
  sea: cells((c) => (h[c] < 0 ? 1 : 0)), heightKm: cells((c) => Math.max(0, h[c]) / 1000), currents: cells((c) => hy.currents[c]),
  radiusKm: def.body.radiusKm, omega: x.omega, retrograde: def.body.tiltDeg > 90, locked: x.tidallyLocked, hadleyDeg: x.hadleyEdgeDeg, cells: x.cellsPerHemisphere,
  gravity: x.gravityEarth, scaleHeightKm: x.air.scaleHeightKm, clouds: def.atmosphere.clouds, cloudAlbedo: def.atmosphere.cloudAlbedo, seed: Number(process.argv[3] ?? 1),
}));
console.log('the Earth: hadley', x.hadleyEdgeDeg.toFixed(1), 'cells', x.cellsPerHemisphere, 'mean rain', hy.meanPrecip.toFixed(0), 'mm a year');
