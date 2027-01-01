// Step 5A, part A (D4067): the Earth map's lakes beside a planet's rule for its own (basemap.ts leastLakeKm2: a lake
// shows from 3 pixels of area). How many lakes the Earth map's data holds at each scale, to a million km² of land, and
// how many a planet's rule would leave of them at each zoom of the plain terrain view at 1,916 x 1,118.
//   node docs/research/map-studio/land-by-example/kit/step5a/lakes-earth.mts [<folder> <land> …]   (a planet's lakes: <land>-lakes.json of ../step1/app.e2e.ts RIVERS=)
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { decodeBasemap, ringAreaKm2, leastLakeKm2, DETAIL_PIXELS_PER_DEGREE, MEDIUM_PIXELS_PER_DEGREE } from '../../../../../../src/render-engine/basemap.ts';
import { EARTH_LAND } from './rivers-earth.mts';

const areasOf = (s: string): number[] => {
  const b = decodeBasemap(JSON.parse(readFileSync(new URL(`../../../../../../data/natural-earth/ne-${s}.json`, import.meta.url), 'utf8')));
  return b.lakes.coordinates.map((poly) => poly.reduce((a, ring, i) => a + (i ? -1 : 1) * ringAreaKm2({ lon: Float64Array.from(ring, (q) => q[0]), lat: Float64Array.from(ring, (q) => q[1]) }), 0));
};
const sets: Record<string, number[]> = { '110m': areasOf('110m'), '50m': areasOf('50m'), '10m': areasOf('10m') };
for (const [k, v] of Object.entries(sets)) console.log(`the Earth map 1:${k}: ${v.length} lake shapes; the least ${Math.round(Math.min(...v))} km², the middle one ${Math.round([...v].sort((a, b) => a - b)[v.length >> 1])} km²`);
const [folder, ...lands] = process.argv.slice(2);
const planets = lands.filter((l) => existsSync(join(folder, `${l}-lakes.json`))).map((l) => {
  const head = JSON.parse(readFileSync(join(folder, `${l}.json`), 'utf8')), hb = readFileSync(join(folder, `${l}-heights.i16`)), h = new Int16Array(hb.buffer.slice(hb.byteOffset, hb.byteOffset + 2 * head.width * head.height)), KM = (Math.PI * head.radiusKm) / 180;
  let landKm2 = 0;
  for (let j = 0; j < head.height; j++) { const a = ((KM * 180) / head.height) * ((KM * 360) / head.width) * Math.cos(((90 - ((j + 0.5) * 180) / head.height) * Math.PI) / 180); for (let i = 0; i < head.width; i++) if (h[j * head.width + i] > 0) landKm2 += a; }
  return { name: l, areaKm2: (JSON.parse(readFileSync(join(folder, `${l}-lakes.json`), 'utf8')) as { areaKm2: number[] }).areaKm2, landKm2 };
});
for (const p of planets) console.log(`${p.name}: ${p.areaKm2.length} lakes on ${(p.landKm2 / 1e6).toFixed(1)} million km² of land`);
console.log(`zoom  km/px  least km² by the planets' rule   the Earth map: shapes drawn, to a million km² of land${planets.map((p) => `   ${p.name}: lakes drawn, to a million km²`).join('')}`);
for (let z = 0; z <= 6; z += 0.5) {
  const ppd = (0.96 * 1916 / 360) * 2 ** z, mpp = (111195 / ppd) * (1916 / 1920), name = ppd > DETAIL_PIXELS_PER_DEGREE ? '10m' : ppd > MEDIUM_PIXELS_PER_DEGREE ? '50m' : '110m', least = leastLakeKm2(mpp, 0);
  console.log(`${z.toFixed(1).padStart(4)}  ${(mpp / 1000).toFixed(2).padStart(5)}  ${String(least).padStart(8)}   ${String(sets[name].length).padStart(6)} (1:${name}), ${(sets[name].length / EARTH_LAND).toFixed(1)}${planets.map((p) => { const n = p.areaKm2.filter((a) => a >= least).length; return `   ${String(n).padStart(6)}, ${(n / (p.landKm2 / 1e6)).toFixed(1)}`; }).join('')}`);
}
