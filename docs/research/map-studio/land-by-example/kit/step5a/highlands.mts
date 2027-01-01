// Step 5A, part B (D4068): the high lands of a ball, the Earth's and a planet's own alike: each connected ground whose
// land stands above a level (as it reads at some 50 km), with its middle, size, length and breadth and mean height.
//   node highlands.mts [<name>=<heights.i16 (4096 × 2048)> …]        (the shipped Earth first)
// LEVELS=1500,2500,3500 (m), LEAST=20000 (km²). PICTURE=<folder>: a picture of each ball with its high lands' outlines.
import { islandsOf } from '../../../../../../src/planet/real-land/islands.ts';
import { ballRead } from '../../../../../../src/planet/real-land/ball.ts';
import { EARTH_KM } from '../../../../../../src/planet/real-land/pieces.ts';
import { dirOf, type V3 } from '../../../../../../src/planet/detail/cube.ts';
import { earthGrid, planetGrid, shape } from '../step1/common.mts';
import type { ElevationGrid } from '../../../../../../src/terrain/grid.ts';

const LEVELS = (process.env.LEVELS ?? '1500,2500,3500').split(',').map(Number), LEAST = Number(process.env.LEAST ?? 20000), N = 256;
export function highlandsOfGrid(g: ElevationGrid, level: number, least = LEAST) {
  const s = shape(g, EARTH_KM), d: V3 = [0, 0, 0], one = new Float32Array(2);
  return islandsOf((lon, lat) => { dirOf(lon, lat, d); ballRead(N, [s.tall, s.share], d, one); return one[1] > 0.5 ? one[0] - level : -1; }, EARTH_KM, least, 1e9, 2048, 66);
}
if (process.argv[1]?.endsWith('highlands.mts')) {
  const balls: Array<[string, ElevationGrid]> = [...(process.env.NOEARTH ? [] : [['the Earth', await earthGrid()] as [string, ElevationGrid]]), ...process.argv.slice(2).map((a) => { const [name, path] = a.split('='); return [name, planetGrid(path)] as [string, ElevationGrid]; })];
  for (const [name, g] of balls) for (const level of LEVELS) {
    const hs = highlandsOfGrid(g, level).sort((a, b) => b.km2 - a.km2);
    console.log(`${name}, above ${level} m: ${hs.length} high lands of ${LEAST.toLocaleString('en')} km² and more, ${(hs.reduce((s, h) => s + h.km2, 0) / 1e6).toFixed(2)} million km²`);
    for (const h of hs.slice(0, Number(process.env.SHOW ?? 14))) console.log(`   ${h.at[0].toFixed(0).padStart(5)}, ${h.at[1].toFixed(0).padStart(4)}: ${(h.km2 / 1000).toFixed(0).padStart(5)} thousand km², ${Math.round(2 * h.long)} by ${Math.round(2 * h.wide)} km, reach ${Math.round(h.reach)} km, ${Math.round(level + h.high)} m`);
  }
}
