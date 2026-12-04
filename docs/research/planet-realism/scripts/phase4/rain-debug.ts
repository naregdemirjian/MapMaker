// Looks inside the rain model over the Earth (a copy of the sources with a hook: MM_ROOT): for a month, along a line
// of places: the convergence zone's latitude, the wind (east, north, m/s), the vapour aloft (mm), the month's rain.
//   MM_ROOT=<sources with the hook> node rain-debug.ts <month 0..11> "name,lon,lat" ...
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT!;
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { sampleGrid } = await import(`${R0}/src/planet/mesh/transfer.ts`);
const { definitionFromPreset } = await import(`${R0}/src/planet/model/definition.ts`);
const { derive } = await import(`${R0}/src/planet/model/physics.ts`);
const { seasonalClimate } = await import(`${R0}/src/planet/climate/ebm.ts`);
const hc = await import(`${R0}/src/planet/climate/hydroclimate.ts`);
const set = JSON.parse(process.env.SET ?? '{}'); for (const k of Object.keys(set)) Object.assign(hc[k], set[k]);
const mesh = meshAt(5);
const h = sampleGrid(mesh, (await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b)))).data, 4096, 2048, 1);
const def = definitionFromPreset('earthlike'), x = derive(def), cl = seasonalClimate(mesh, def, x, h);
const dbg: any[] = []; (globalThis as any).__rainDebug = dbg;
hc.hydroclimate(mesh, def, x, h, cl.monthly, 4, cl.dryWarm);
const month = Number(process.argv[2]), D = dbg.find((d) => d.m === month);
console.log(`month ${month}; hadley edge ${x.hadleyEdgeDeg.toFixed(1)}`);
console.log('place'.padEnd(26) + 'cell lat  lon   land  height  itcz    u     v     W    T    rain/month');
for (const arg of process.argv.slice(3)) {
  const [name, lo, la] = arg.split(','); const lon = (Number(lo) * Math.PI) / 180, lat = (Number(la) * Math.PI) / 180;
  let best = 0, bd = -2;
  for (let c = 0; c < D.n; c++) { const d = Math.sin(lat) * Math.sin(D.lat[c]) + Math.cos(lat) * Math.cos(D.lat[c]) * Math.cos(lon - D.lon[c]); if (d > bd) { bd = d; best = c; } }
  const c = best, u = D.wind[3 * c] * D.east[3 * c] + D.wind[3 * c + 1] * D.east[3 * c + 1] + D.wind[3 * c + 2] * D.east[3 * c + 2], v = D.wind[3 * c] * D.north[3 * c] + D.wind[3 * c + 1] * D.north[3 * c + 1] + D.wind[3 * c + 2] * D.north[3 * c + 2];
  console.log(name.padEnd(26) + `${((D.lat[c] * 180) / Math.PI).toFixed(0).padStart(6)} ${((D.lon[c] * 180) / Math.PI).toFixed(0).padStart(5)} ${D.land[c].toFixed(2).padStart(5)} ${D.height[c].toFixed(0).padStart(6)} ${D.itcz[c].toFixed(1).padStart(6)} ${u.toFixed(1).padStart(5)} ${v.toFixed(1).padStart(5)} ${D.W[c].toFixed(0).padStart(5)} ${D.T[c].toFixed(0).padStart(4)} ${D.P[c].toFixed(0).padStart(6)}`);
}
