// (D344) Small bends in a planet's rivers as its map draws them: the user's choice of 5 December 2026, made knowing
// that they are shapes drawn by lot, not from a cause in the planet (against D194). A planet's rivers are worked out
// on the map's cells (10 km); the Earth's own rivers wind most in bends smaller than 5 km (a river's own meanders,
// small valleys: D337), which no cell of the map holds. So the lines a map draws are bent a little by a field that
// moves each place on the planet by a few kilometres at most, the same field for every river: rivers that join
// still meet at one point, a river's mouth moves along with its place by a few kilometres, the field is gentle
// enough that a line hardly ever loops over itself (two small loops on a whole planet), and the same planet has the same bends
// every time. Which rivers there are, where they run cell by cell and the water they carry do not change; nor what
// is reckoned cell by cell (the land rivers water): only the lines drawn, exported and followed by the smart brushes.
import type { RiverLines } from './rivers.ts';
import { whole, type Steps } from './pieces.ts';

/** (D344) The bends' sizes: each an octave of the field, its wavelength (km) and how far it moves a place (km). */
export const RIVER_BENDS: ReadonlyArray<{ km: number; by: number }> = [
  { km: 4, by: 0.4 },
  { km: 8, by: 0.9 },
  { km: 16, by: 2.2 },
];
/** (D344) The longest piece of a bent line (km): a few to the smallest bend. */
const PIECE_KM = 0.6;

// A smooth random field over the sphere: values at the corners of a lattice of cubes (by lot, the same every time),
// blended smoothly between them; -1 to 1.
function hash(i: number, j: number, k: number, s: number): number {
  let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(k, 0x9e3779b1) ^ Math.imul(s, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
function field(x: number, y: number, z: number, s: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = fade(x - i), v = fade(y - j), w = fade(z - k);
  const at = (a: number, b: number, c: number) => hash(i + a, j + b, k + c, s);
  const x00 = at(0, 0, 0) + (at(1, 0, 0) - at(0, 0, 0)) * u, x10 = at(0, 1, 0) + (at(1, 1, 0) - at(0, 1, 0)) * u;
  const x01 = at(0, 0, 1) + (at(1, 0, 1) - at(0, 0, 1)) * u, x11 = at(0, 1, 1) + (at(1, 1, 1) - at(0, 1, 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}

/** (D344) How far (km, east and north) the field moves the place at `lon`, `lat` on a planet of `radiusKm`. */
export function bendAt(lon: number, lat: number, radiusKm: number, bends = RIVER_BENDS): [number, number] {
  const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180, c = Math.cos(b);
  const X = radiusKm * c * Math.cos(a), Y = radiusKm * c * Math.sin(a), Z = radiusKm * Math.sin(b);
  let e = 0, n = 0;
  bends.forEach(({ km, by }, o) => {
    // (A value field's spread is narrower than its range: scaled so that `by` is about its largest move.)
    const f = 1 / km;
    e += by * 1.6 * field(X * f, Y * f, Z * f, 2 * o + 1);
    n += by * 1.6 * field(X * f + 17.3, Y * f, Z * f, 2 * o + 2);
  });
  return [e, n];
}

/**
 * (D344) A planet's rivers with small bends: each line cut into pieces no longer than `PIECE_KM` and each point moved
 * by the field (`bendAt`); the water carried, evenly between. `radiusKm`: the planet's.
 */
export function withBends(r: RiverLines, radiusKm = 6371, bends = RIVER_BENDS): RiverLines {
  return whole(bendSteps(r, radiusKm, bends));
}

/** The same in steps of 64 points (D1166), for whoever runs them in pieces. */
export function* bendSteps(r: RiverLines, radiusKm = 6371, bends = RIVER_BENDS): Steps<RiverLines> {
  const kmPerDeg = (Math.PI * radiusKm) / 180;
  const lines: GeoJSON.Position[][] = [], flows: number[][] = [];
  let points = 0;
  for (const [q, line] of r.lines.coordinates.entries()) {
    const flow = r.flows?.[q], out: GeoJSON.Position[] = [], f: number[] = [];
    const put = (lon: number, lat: number, w: number) => {
      const [e, n] = bendAt(lon, lat, radiusKm, bends), c = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
      out.push([lon + e / (kmPerDeg * c), Math.max(-90, Math.min(90, lat + n / kmPerDeg))]);
      f.push(w);
    };
    for (let i = 0; i + 1 < line.length; i++) {
      const [x0, y0] = line[i], [x1, y1] = line[i + 1];
      const c = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
      const km = Math.hypot((x1 - x0) * c, y1 - y0) * kmPerDeg, pieces = Math.max(1, Math.ceil(km / PIECE_KM));
      for (let p = 0; p < pieces; p++) {
        const t = p / pieces;
        put(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, flow ? flow[i] + (flow[i + 1] - flow[i]) * t : 0);
        if (!(++points & 63)) yield;
      }
    }
    const last = line[line.length - 1];
    put(last[0], last[1], flow ? flow[flow.length - 1] : 0);
    lines.push(out);
    flows.push(f);
  }
  return { lines: { type: 'MultiLineString', coordinates: lines }, ranks: r.ranks, ...(r.flows ? { flows } : {}) };
}
