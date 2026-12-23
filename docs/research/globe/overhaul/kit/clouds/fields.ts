// The app's own climate on the real Earth's land, month by month, at the climate's cells (level 4, some 440 km): what a
// rule for cloud cover may read. node docs/research/globe/overhaul/kit/clouds/fields.ts <folder>/earth.json
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = new URL('../../../../../..', import.meta.url).pathname.replace(/\/$/, '');
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { sampleGrid, toLevel } = await import(`${R0}/src/planet/mesh/transfer.ts`);
const { definitionFromPreset } = await import(`${R0}/src/planet/model/definition.ts`);
const { derive } = await import(`${R0}/src/planet/model/physics.ts`);
const { seasonalClimate, cloudsByLatitude } = await import(`${R0}/src/planet/climate/ebm.ts`);
const { hydroclimate, convergenceZones } = await import(`${R0}/src/planet/climate/hydroclimate.ts`);
const { orbitAt } = await import(`${R0}/src/planet/climate/insolation.ts`);
const mesh = meshAt(5), n5 = mesh.n, m4 = meshAt(4), n = m4.n;
const t = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
const def: any = definitionFromPreset('earthlike'), h = sampleGrid(mesh, t.data, 4096, 2048, 1);
const x = derive(def), cl = seasonalClimate(mesh, def, x, h), hy = hydroclimate(mesh, def, x, h, cl.monthly, 4, cl.dryWarm);
const down = (f: ArrayLike<number>) => Array.from(toLevel(f, 5, 4), (v: number) => +v.toFixed(3));
const land5 = Float64Array.from(h as ArrayLike<number>, (v) => (v >= 0 ? 1 : 0)), h5 = Float64Array.from(h as ArrayLike<number>, (v) => Math.max(0, v));
const land = down(land5), height = down(h5);
const col = (f: ArrayLike<number>, m: number) => Array.prototype.slice.call(f, m * n5, (m + 1) * n5) as number[];
const itcz: number[][] = [];
for (let m = 0; m < 12; m++) { const o = orbitAt((m - 0.5) / 12, def.orbit.eccentricity, def.orbit.perihelionDeg), decl = (Math.asin(Math.sin((def.body.tiltDeg * Math.PI) / 180) * Math.sin(o.lambda)) * 180) / Math.PI; itcz.push(Array.from(convergenceZones(m4, land, height, decl, 6371), (v: any) => +v.toFixed(2))); }
const comp = (w: ArrayLike<number>, k: number) => { const a = new Float64Array(n5); for (let c = 0; c < n5; c++) a[c] = w[2 * c + k]; return down(a); };
const deg = 180 / Math.PI;
writeFileSync(process.argv[2], JSON.stringify({
  n, lat: Array.from(m4.lat, (v: number) => +(v * deg).toFixed(3)), lon: Array.from(m4.lon, (v: number) => +(v * deg).toFixed(3)), area: Array.from(m4.area), land, height,
  T: Array.from({ length: 12 }, (_, m) => down(col(hy.tempMonthly, m))), P: Array.from({ length: 12 }, (_, m) => down(col(hy.precipMonthly, m))),
  uJan: comp(hy.windJan, 0), vJan: comp(hy.windJan, 1), uJul: comp(hy.windJul, 0), vJul: comp(hy.windJul, 1), currents: down(hy.currents), itcz,
  hadley: x.hadleyEdgeDeg, cells: x.cellsPerHemisphere, clouds: def.atmosphere.clouds, byLat: Array.from(m4.lat, (v: number) => cloudsByLatitude(v * deg, x.hadleyEdgeDeg, def.atmosphere.clouds)),
}));
console.log('cells', n, 'hadley', x.hadleyEdgeDeg, 'cells per hemisphere', x.cellsPerHemisphere, 'mean rain', hy.meanPrecip.toFixed(0));
