// Step 1's tools (D4040): which real place of the Earth lies under a place of a planet built from the real Earth, and which
// great lakes of the Earth lie whole on it: to look for shapes a viewer would know, and to say where a picture's land is from.
//   node where.mts <the built land's .mmr, or a folder of build.mts> [lon,lat …]      (no places: its great lakes)
import { readFileSync } from 'node:fs';
import { finder } from '../../../../../../src/planet/real-land/lay.ts';
import { earthOf, planeRead, toPlane, OWN_KM, OWN_N, REACH_KM } from '../../../../../../src/planet/real-land/pieces.ts';
import { carryLakes, earthLakes } from '../../../../../../src/planet/real-land/waters.ts';
import { dirOf } from '../../../../../../src/planet/detail/cube.ts';
import { decodeBasemap, lakeSizes } from '../../../../../../src/render-engine/basemap.ts';
import { recipeOf } from './common.mts';

const [path, ...places] = process.argv.slice(2), recipe = await recipeOf(path), find = finder(recipe), xy = [0, 0], p: [number, number, number] = [0, 0, 0], q = [0, 0, 0];
const deg = (v: ArrayLike<number>) => [(Math.atan2(v[1], v[0]) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, v[2]))) * 180) / Math.PI].map((x) => +x.toFixed(2));
function whereFrom(lon: number, lat: number): { piece: number; from: number[]; turn: number; mirror: boolean } | null {
  dirOf(lon, lat, p);
  for (const n of find.near(p).slice().reverse()) {
    const l = find.laid[n];
    toPlane(l.at, recipe.radiusKm, p[0], p[1], p[2], xy);
    if (Math.hypot(xy[0], xy[1]) > REACH_KM || planeRead(l.piece.own, OWN_N, OWN_KM, xy[0], xy[1]) < 128) continue;
    earthOf(l, xy[0], xy[1], q);
    return { piece: n, from: deg(q), turn: Math.round((l.piece.turn * 180) / Math.PI), mirror: l.piece.mirror };
  }
  return null;
}
for (const t of places) {
  const [lon, lat] = t.split(',').map(Number), w = whereFrom(lon, lat);
  console.log(`${lon}, ${lat}: ${w ? `the Earth's ${w.from[0]}, ${w.from[1]} (piece ${w.piece}, turned ${w.turn}°${w.mirror ? ', mirrored' : ''})` : 'the planet\'s own sea floor'}`);
}
if (!places.length) {
  const file = JSON.parse(readFileSync('data/natural-earth/ne-10m.json', 'utf8'));
  const lakes = carryLakes(recipe, earthLakes(decodeBasemap({ ...file, layers: { lakes: file.layers.lakes } }).lakes.coordinates, lakeSizes)), order = [...lakes.areaKm2.keys()].sort((a, b) => lakes.areaKm2[b] - lakes.areaKm2[a]);
  console.log(`${order.length} lakes; the greatest:`);
  for (const l of order.slice(0, 40)) {
    const k = lakes.lake.indexOf(l), a = lakes.start[k], b = lakes.start[k + 1];
    let lo = 0, la = 0;
    for (let i = a; i < b; i++) { lo += lakes.lon[i]; la += lakes.lat[i]; }
    const at = [+(lo / (b - a)).toFixed(2), +(la / (b - a)).toFixed(2)], w = whereFrom(at[0], at[1]);
    console.log(`  ${Math.round(lakes.areaKm2[l]).toLocaleString('en')} km² at ${at}: the Earth's ${w?.from}`);
  }
}
