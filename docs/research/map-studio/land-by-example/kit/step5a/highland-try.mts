// Step 5A, part B (D4068): a planet's high lands and, for each, the real high ground that lies most like it
// (src/planet/real-land/highlands.ts), without building anything: to see what the Earth has for them.
//   node highland-try.mts <planet-heights.i16> [how many lumps] [how many real places each]
import { highLandsOf, likeHighLands, rootsOf, HIGH_M, FOOT_M } from '../../../../../../src/planet/real-land/highlands.ts';
import { evenPlaces, SHAPE_N } from '../../../../../../src/planet/real-land/describe.ts';
import { ballCell } from '../../../../../../src/planet/real-land/ball.ts';
import { EARTH_KM } from '../../../../../../src/planet/real-land/pieces.ts';
import { dirOf, type V3 } from '../../../../../../src/planet/detail/cube.ts';
import { earthGrid, planetGrid, shape, timed } from '../step1/common.mts';

const [path, lumps = '12', each = '5'] = process.argv.slice(2), R = 6371;
const es = shape(await earthGrid(), EARTH_KM), ps = shape(planetGrid(path), R), er = rootsOf(es), pr = rootsOf(ps), d: V3 = [0, 0, 0];
const free = (lon: number, lat: number) => !(lat < -56 || lat > 74 || (lat > 59 && lon > -75 && lon < -10));
const places = evenPlaces(EARTH_KM, 80, 0.53).filter(([lon, lat]) => free(lon, lat) && er[ballCell(SHAPE_N, dirOf(lon, lat, d))] >= Math.sqrt(FOOT_M));
console.log(`the Earth's high places: ${places.length}`);
const highs = highLandsOf(ps);
console.log(`the planet's high lands above ${HIGH_M} m: ${highs.length}, ${(highs.reduce((s, h) => s + h.km2, 0) / 1e6).toFixed(2)} million km²`);
let seed = 7;
const lot = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
for (const h of highs.slice(0, Number(lumps))) {
  console.log(`${h.at[0].toFixed(0)}, ${h.at[1].toFixed(0)}: ${(h.km2 / 1000).toFixed(0)} thousand km², ${Math.round(2 * h.long)} by ${Math.round(2 * h.wide)} km, reach ${Math.round(h.reach)} km, ${Math.round(HIGH_M + h.high)} m`);
  const found = timed('   looked for', () => likeHighLands(pr, er, places, h.at, h.reach, R, lot, Number(each)));
  for (const c of found) console.log(`     from ${c.from[0].toFixed(1)}, ${c.from[1].toFixed(1)}, turned ${Math.round((c.turn * 180) / Math.PI)}°${c.mirror ? ', mirrored' : ''}, lifted ${c.lift.toFixed(2)}: unlike ${c.unlike.toFixed(0)}`);
}
// (MORE=1: for the first lumps, of 60 real places each: how much of the lump the real high ground covers, how much of the
// ring 60 to 240 km outside it is high too (an edge that would be a cut), and how rough the real ground is.)
if (process.env.MORE) {
  const { frameAt, fromPlane, laid, earthOf } = await import('../../../../../../src/planet/real-land/pieces.ts');
  const { ballRead } = await import('../../../../../../src/planet/real-land/ball.ts');
  const two = new Float32Array(3), p = new Float64Array(3), e = new Float64Array(3);
  for (const h of highs.slice(0, Number(lumps))) {
    const f0 = frameAt(...h.at), BK = 30, M = Math.ceil((h.reach + 300) / BK), nb = 2 * M + 1, inside = new Uint8Array(nb * nb), dist = new Int16Array(nb * nb).fill(999), queue: number[] = [];
    for (let j = 0, k = 0; j < nb; j++) for (let i = 0; i < nb; i++, k++) { fromPlane(f0, R, (i - M) * BK, (M - j) * BK, p); ballRead(SHAPE_N, [ps.tall, ps.share], p, two); if (two[1] > 0.5 && two[0] >= HIGH_M && Math.hypot(i - M, j - M) * BK <= h.reach + 40) { inside[k] = 1; dist[k] = 0; queue.push(k); } }
    for (let q = 0; q < queue.length; q++) { const k = queue[q], x = k % nb; for (const m of [x > 0 ? k - 1 : -1, x < nb - 1 ? k + 1 : -1, k >= nb ? k - nb : -1, k < nb * nb - nb ? k + nb : -1]) if (m >= 0 && dist[m] === 999) { dist[m] = dist[k] + 1; queue.push(m); } }
    const found = likeHighLands(pr, er, places, h.at, h.reach, R, lot, 60).map((c) => {
      const l = laid({ at: h.at, from: c.from, turn: c.turn, mirror: c.mirror }, R);
      let cover = 0, all = 0, over = 0, ring = 0, rough = 0;
      for (let j = 0, k = 0; j < nb; j++) for (let i = 0; i < nb; i++, k++) {
        if (!inside[k] && !(dist[k] >= 2 && dist[k] <= 8)) continue;
        earthOf(l, (i - M) * BK, (M - j) * BK, e); ballRead(SHAPE_N, [es.tall, es.share, es.rough], e, two);
        const v = two[1] > 0.5 ? c.lift * two[0] : 0;
        if (inside[k]) { all++; if (v >= HIGH_M) cover++; rough += two[2]; } else { ring++; if (v >= 0.75 * HIGH_M) over++; }
      }
      return { ...c, cover: cover / all, over: over / ring, rough: rough / all };
    }).sort((a, b) => b.cover - 1.5 * b.over - (a.cover - 1.5 * a.over));
    console.log(`${h.at[0].toFixed(0)}, ${h.at[1].toFixed(0)} (${Math.round(HIGH_M + h.high)} m):`);
    for (const c of found.slice(0, 14)) console.log(`     from ${c.from[0].toFixed(1).padStart(6)}, ${c.from[1].toFixed(1).padStart(5)}, turned ${String(Math.round((c.turn * 180) / Math.PI)).padStart(4)}°${c.mirror ? ' m' : '  '}, lifted ${c.lift.toFixed(2)}: unlike ${c.unlike.toFixed(0).padStart(4)}; covers ${(100 * c.cover).toFixed(0).padStart(3)} %, ring high ${(100 * c.over).toFixed(0).padStart(3)} %, rough ${c.rough.toFixed(1)}`);
  }
}
