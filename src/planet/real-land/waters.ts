// Land from the real Earth (Map Studio, D4040): the real lakes that come with its pieces. The lakes the software works out
// for a planet's own land lie on cells of 20 km, and on real land show as round discs where no lake is. The real ones are in
// the app already (Natural Earth, the Earth map's own): each is carried with the piece it lies on, turned and mirrored with
// it. A lake that a join cuts through is left out whole: half a lake with a straight shore is worse than none.
import { toPlane, fromPlane, planeRead, EARTH_KM, OWN_KM, OWN_N, REACH_KM } from './pieces.ts';
import { finder, type Recipe } from './lay.ts';
import type { PlanetLakes } from '../detail/lakes.ts';

/** The Earth's lakes: their rings (degrees; closed, the first point not repeated), which lake each ring is of, and each lake's area (km²). */
export interface EarthLakes { rings: Array<{ lon: Float64Array; lat: Float64Array }>; lake: Int32Array; areaKm2: Float64Array }
/** The least share of a lake's shore that must lie on its own piece for it to be carried. */
export const LAKE_WHOLE = 0.97;
/** How many points of a shore are asked for that. */
const ASKED = 160;

/** The lakes of a planet whose land is built from pieces of the Earth. */
export function carryLakes(recipe: Recipe, earth: EarthLakes): PlanetLakes {
  const find = finder(recipe), RAD = Math.PI / 180, of = new Map<number, number[]>();
  earth.lake.forEach((l, k) => { const r = of.get(l); if (r) r.push(k); else of.set(l, [k]); });
  const lon: number[] = [], lat: number[] = [], start = [0], lake: number[] = [], areaKm2: number[] = [];
  const p: number[] = [0, 0, 0], xy: number[] = [0, 0];
  for (const [id, rings] of of) {
    // Its middle, and how far it reaches.
    let n = 0;
    for (const k of rings) n += earth.rings[k].lon.length;
    const dir = new Float64Array(3 * n), mid = [0, 0, 0];
    let at = 0;
    for (const k of rings) {
      const r = earth.rings[k];
      for (let i = 0; i < r.lon.length; i++, at += 3) {
        const c = Math.cos(r.lat[i] * RAD);
        dir[at] = c * Math.cos(r.lon[i] * RAD); dir[at + 1] = c * Math.sin(r.lon[i] * RAD); dir[at + 2] = Math.sin(r.lat[i] * RAD);
        for (let q = 0; q < 3; q++) mid[q] += dir[at + q];
      }
    }
    const len = Math.hypot(mid[0], mid[1], mid[2]);
    if (!(len > 0)) continue;
    let least = 1;
    for (let i = 0; i < 3 * n; i += 3) least = Math.min(least, (dir[i] * mid[0] + dir[i + 1] * mid[1] + dir[i + 2] * mid[2]) / len);
    const reach = EARTH_KM * Math.acos(Math.max(-1, least)), far = Math.cos(Math.min(Math.PI, REACH_KM / EARTH_KM));
    // (On its piece's plane a lake wider than the piece cannot be whole.)
    if (reach > REACH_KM) continue;
    for (let q = 0; q < find.laid.length; q++) {
      const l = find.laid[q];
      if ((l.from.c[0] * mid[0] + l.from.c[1] * mid[1] + l.from.c[2] * mid[2]) / len < far) continue;
      // Its shore on the piece's plane, turned as the piece is, and how much of it no other piece hides.
      const flat = new Float64Array(2 * n), step = Math.max(1, Math.floor(n / ASKED));
      for (let i = 0; i < n; i++) {
        toPlane(l.from, EARTH_KM, dir[3 * i], dir[3 * i + 1], dir[3 * i + 2], xy);
        flat[2 * i] = l.a * xy[0] + l.c * xy[1]; flat[2 * i + 1] = l.b * xy[0] + l.d * xy[1];
      }
      let seen = 0, asked = 0;
      for (let i = 0; i < n; i += step) {
        asked++;
        const x = flat[2 * i], y = flat[2 * i + 1];
        let w = Math.hypot(x, y) > REACH_KM ? 0 : Math.min(1, planeRead(l.piece.own, OWN_N, OWN_KM, x, y) / 255);
        if (w > 0) {
          fromPlane(l.at, recipe.radiusKm, x, y, p);
          for (const other of find.near(p)) {
            if (other <= q) continue;
            const o = find.laid[other];
            toPlane(o.at, recipe.radiusKm, p[0], p[1], p[2], xy);
            if (Math.hypot(xy[0], xy[1]) < REACH_KM) w *= 1 - Math.min(1, planeRead(o.piece.own, OWN_N, OWN_KM, xy[0], xy[1]) / 255);
          }
        }
        seen += w;
        // (Hidden for the most part already: no need to ask further.)
        if (asked >= 12 && seen < 0.5 * asked) break;
      }
      if (seen < LAKE_WHOLE * asked) continue;
      let i = 0;
      for (const k of rings) {
        const m = earth.rings[k].lon.length;
        let before = NaN;
        for (let e = i + m; i < e; i++) {
          fromPlane(l.at, recipe.radiusKm, flat[2 * i], flat[2 * i + 1], p);
          let lo = Math.atan2(p[1], p[0]) / RAD;
          // (A ring that crosses the 180th meridian carries its longitudes on past it.)
          if (before === before) lo += 360 * Math.round((before - lo) / 360);
          before = lo;
          lon.push(lo); lat.push(Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD);
        }
        start.push(lon.length); lake.push(areaKm2.length);
      }
      areaKm2.push(earth.areaKm2[id]);
    }
  }
  return { radiusKm: recipe.radiusKm, lon: Float64Array.from(lon), lat: Float64Array.from(lat), start: Int32Array.from(start), lake: Int32Array.from(lake), areaKm2: Float32Array.from(areaKm2), salt: new Uint8Array(areaKm2.length) };
}

/** The lakes of the Earth's basemap (Natural Earth, its own finest scale's file), for `carryLakes`. */
export function earthLakes(polygons: ReadonlyArray<ReadonlyArray<ReadonlyArray<readonly number[]>>>, sizes: (rings: Array<{ lon: Float64Array; lat: Float64Array }>, polyOf: Int32Array) => { size: Float64Array; lake: Int32Array }): EarthLakes {
  const rings: EarthLakes['rings'] = [], poly: number[] = [];
  polygons.forEach((rs, i) => { for (const r of rs) {
    const last = r.length - 1, n = last > 0 && r[0][0] === r[last][0] && r[0][1] === r[last][1] ? last : r.length;
    rings.push({ lon: Float64Array.from({ length: n }, (_, k) => r[k][0]), lat: Float64Array.from({ length: n }, (_, k) => r[k][1]) });
    poly.push(i);
  } });
  const { size, lake } = sizes(rings, Int32Array.from(poly)), areaKm2 = new Float64Array(poly.length ? poly[poly.length - 1] + 1 : 0);
  lake.forEach((l, k) => { areaKm2[l] = size[k]; });
  return { rings, lake, areaKm2 };
}
