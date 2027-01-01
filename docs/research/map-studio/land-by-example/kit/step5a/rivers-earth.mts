// Step 5A, part A (D4067): how the Earth map draws its rivers at each zoom of the plain terrain view at 1,916 x 1,118:
// which of Natural Earth's lines show, how many to a million km² of land, how long together, how thick. The marks for
// a planet's rivers. From the repository's folder:
//   node docs/research/map-studio/land-by-example/kit/step5a/rivers-earth.mts
// (The view shows 0.96 x 1,916 / 360 x 2^zoom pixels to a degree; basemap.ts chooses the 1:50m rivers above 2.5 and the
// 1:10m ones above 14 pixels to a degree, and draws ranks 0 to 2 1.6 pixels wide, 3 to 5 1.05, the rest 0.65.)
import { readFileSync } from 'node:fs';
import { decodeRivers, DETAIL_PIXELS_PER_DEGREE, MEDIUM_PIXELS_PER_DEGREE } from '../../../../../../src/render-engine/basemap.ts';

const file = (s: string) => decodeRivers(JSON.parse(readFileSync(new URL(`../../../../../../data/natural-earth/rivers-${s}.json`, import.meta.url), 'utf8')));
const KM = 111.195;
export const lengthKm = (line: number[][]): number => { let l = 0; for (let k = 0; k + 1 < line.length; k++) { const a = line[k], b = line[k + 1]; l += Math.hypot((b[0] - a[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180), b[1] - a[1]) * KM; } return l; };
/** The Earth's land that can carry a river: all of it but the ice sheets (149 less Antarctica's 14 and Greenland's 2.1 million km²). */
export const EARTH_LAND = 149 - 14 - 2.1;
export const CLASS_PX = [1.6, 1.05, 0.65], classOf = (rank: number) => (rank <= 2 ? 0 : rank <= 5 ? 1 : 2);

if (process.argv[1]?.endsWith('rivers-earth.mts')) {
  const sets = { '50m': file('50m'), '10m': file('10m') };
  for (const [name, r] of Object.entries(sets)) {
    const byRank = new Map<number, [number, number]>();
    r.lines.coordinates.forEach((l, i) => { const e = byRank.get(r.ranks[i]) ?? [0, 0]; e[0]++; e[1] += lengthKm(l); byRank.set(r.ranks[i], e); });
    console.log(`1:${name}: ${r.ranks.length} lines; by rank: ${[...byRank].sort((a, b) => a[0] - b[0]).map(([k, [n, l]]) => `${k}: ${n}, ${Math.round(l).toLocaleString('en')} km`).join('; ')}`);
  }
  console.log('zoom  px/degree  km/px  data   lines  km of river   km to a million km² of land   by width 1.6 / 1.05 / 0.65 px: km, and share');
  for (let z = 0; z <= 8; z += 0.5) {
    const ppd = (0.96 * 1916 / 360) * 2 ** z, name = ppd > DETAIL_PIXELS_PER_DEGREE ? '10m' : ppd > MEDIUM_PIXELS_PER_DEGREE ? '50m' : '110m', r = sets[name === '110m' ? '50m' : name];
    const by = [0, 0, 0];
    let n = 0;
    r.lines.coordinates.forEach((l, i) => { if (name === '110m' && r.ranks[i] > 4) return; n++; by[classOf(r.ranks[i])] += lengthKm(l); });
    const all = by[0] + by[1] + by[2];
    console.log(`${z.toFixed(1).padStart(4)}  ${ppd.toFixed(1).padStart(8)}  ${(KM / ppd).toFixed(2).padStart(6)}  ${name.padEnd(5)}  ${String(n).padStart(5)}  ${Math.round(all).toLocaleString('en').padStart(10)}  ${Math.round(all / EARTH_LAND).toLocaleString('en').padStart(8)}   ${by.map((v) => `${Math.round(v / EARTH_LAND)} (${Math.round((100 * v) / all)} %)`).join(' / ')}`);
  }
}
