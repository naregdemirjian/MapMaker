// Step 5B, the sea (D4071): every real trench of the list (`REAL_SEA_LINES`, src/planet/real-land/seafloor.ts) checked against
// the real floor: every 100 km along it the depth at the line, the deepest within 120 km across and where, the far floor of
// the plate going down, and how the line turns. A good line lies on the deepest all along and turns gently.
//   node reallines.mts
import { EARTH_KM } from '../../../../../../src/planet/real-land/pieces.ts';
import { realSeaLines, SEA, turnAt } from '../../../../../../src/planet/real-land/seafloor.ts';
import { beside, lineAt, lineKm } from '../../../../../../src/planet/real-land/ranges.ts';
import { lonLatOf, type V3 } from '../../../../../../src/planet/detail/cube.ts';
import { earthGrid, readerOf, shape } from '../step1/common.mts';
const earth = await earthGrid(), es = shape(earth, EARTH_KM), read = readerOf(earth), p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
for (const l of realSeaLines(es)) {
  if (l.kind !== SEA.trench) continue;
  const L = lineKm(l.line); let row = '';
  for (let km = 0; km <= L; km += 100) {
    lineAt(l.line, km, p, d);
    let best = 0, at = 0, here = read(p);
    for (let off = -120; off <= 120; off += 10) { beside(p, d, 1, off, EARTH_KM, q); const v = read(q); if (v < best) { best = v; at = off; } }
    let far = 0, c = 0; for (const off of [300, 400]) { beside(p, d, -(l.side || 1), off, EARTH_KM, q); far += read(q); c++; }
    const [lon, lat] = lonLatOf(p);
    row += `\n   ${String(km).padStart(5)} km (${lon.toFixed(1)}, ${lat.toFixed(1)}): at the line ${Math.round(here)} m, deepest ${Math.round(best)} m at ${at} km, far floor ${Math.round(far / c)} m, turns ${(turnAt(l.line, km, EARTH_KM) * 57.3).toFixed(0)}°`;
  }
  console.log(`${l.name} (${Math.round(L)} km, side ${l.side}${l.byLand ? ', by land' : ''})${row}`);
}
