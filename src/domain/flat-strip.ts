// Strip (D409): bands side by side along a line the user draws: a shore, a river bank, a road. A band is land of a
// cover, a line of a kind, a row of buildings, or room left empty; each so wide, laid one after the other away from
// the line, on the side the user says. A template is a list of bands that comes with the app, its widths measured
// on real seafronts (`docs/research/city-maps/real/`): a starting point, every band shown and changed. Nothing is
// on the map before Keep; what is made is ordinary things.
import type { World } from '../world-model/world.ts';
import type { CommandResult } from './commands.ts';
import type { NewThing } from './flat.ts';
import { addMany } from './flat-stamps.ts';
import { chaikin, densify, lineLength, segDist } from './flat-things.ts';
import { simplify } from './flat-ground.ts';

export type Band =
  /** Land of a cover (sand, a park, a paved walk), so wide. */
  | { what: 'land'; cover: string; width: number }
  /** A line of a kind (a road, a path, a wall) in the middle of the room it is given. */
  | { what: 'line'; cls: string; width: number }
  /** A row of buildings, their fronts towards the line: each so wide and deep, a gap between, as unequal as said. */
  | { what: 'row'; kind: string; width: number; depth: number; gap: number; unequal: number }
  /** Room left as it is. */
  | { what: 'gap'; width: number };
export interface StripTemplate { id: string; name: string; hint: string; bands: Band[] }
/** The room a band takes across the strip, metres. */
export const bandRoom = (b: Band) => Math.max(0, b.what === 'row' ? b.depth : b.width);
export const BAND_NAMES: Record<Band['what'], string> = { land: 'Land', line: 'Line', row: 'Buildings', gap: 'Empty' };

/**
 * The starter strips, from 14 real seafronts measured across the shore every 20 m (`numbers.json`, "fronts"): the
 * sand's width, where the first walk and the first road lie, where the first fronts stand, how big the front row is.
 */
export const STRIP_TEMPLATES: StripTemplate[] = [
  { id: 'beach', name: 'Beach', hint: 'Sand along the shore, 95 m wide (the middle of twelve real beaches, 35 to 204 m)',
    bands: [{ what: 'land', cover: 'sand', width: 95 }] },
  { id: 'walk', name: 'Coast walk', hint: 'No sand: a walk on a sea wall, a main road, the first fronts some 50 m from the water (measured in Havana and Mumbai: 47 and 58 m)',
    bands: [{ what: 'land', cover: 'yard', width: 14 }, { what: 'line', cls: 'main', width: 22 }, { what: 'gap', width: 14 }, { what: 'row', kind: 'house', width: 25, depth: 18, gap: 4, unequal: 3 }] },
  { id: 'beach-walk', name: 'Beach and coast walk', hint: 'Sand, a walk at its back, a road, then the first fronts some 55 m behind the sand (measured in Nice, Rio, Brighton, Tel Aviv: 49 to 76 m)',
    bands: [{ what: 'land', cover: 'sand', width: 90 }, { what: 'land', cover: 'yard', width: 10 }, { what: 'line', cls: 'road', width: 24 }, { what: 'gap', width: 22 }, { what: 'row', kind: 'house', width: 20, depth: 16.5, gap: 4, unequal: 3 }] },
  { id: 'beach-park', name: 'Beach and park', hint: 'Wide sand, a park with a path behind it, a road, the first fronts at the road (measured in Santa Monica, Venice, Miami Beach, Bondi)',
    bands: [{ what: 'land', cover: 'sand', width: 150 }, { what: 'land', cover: 'park', width: 35 }, { what: 'line', cls: 'path', width: 6 }, { what: 'land', cover: 'park', width: 35 }, { what: 'line', cls: 'road', width: 20 }, { what: 'row', kind: 'house', width: 15, depth: 15, gap: 5, unequal: 4 }] },
];
export const stripTemplate = (id: string) => STRIP_TEMPLATES.find((t) => t.id === id) ?? STRIP_TEMPLATES[0];

export interface StripMade { areas: NewThing[]; lines: NewThing[]; buildings: NewThing[]; /** The line's length and the strip's whole width, metres. */ length: number; room: number }

function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r2 = (v: number) => Math.round(v * 100) / 100 + 0;

/** A line made ready: smoothed where it bends, a point every few metres, the way to its left at each. */
function ready(line: readonly number[], straight: boolean): { p: number[]; n: number[] } {
  const g = straight || line.length <= 4 ? line.slice() : chaikin(line.slice(), 3), L = lineLength(g);
  const p = densify(g, Math.max(4, L / 1200)), n: number[] = [];
  for (let i = 0; i < p.length; i += 2) {
    const a = Math.max(0, i - 2), b = Math.min(p.length - 2, i + 2), dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], l = Math.hypot(dx, dy) || 1;
    n.push(-dy / l, dx / l);
  }
  return { p, n };
}
/** A line evened out: each point the mean of those within `reach` metres along it (less near the ends, which stay). */
function evened(g: number[], reach: number): number[] {
  const n = g.length / 2;
  if (n < 5 || reach < 4) return g;
  const s = [0];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(g[2 * i] - g[2 * i - 2], g[2 * i + 1] - g[2 * i - 1]));
  const out: number[] = [];
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const h = Math.min(reach, s[i], s[n - 1] - s[i]);
    while (s[a] < s[i] - h) a++;
    while (b + 1 < n && s[b + 1] <= s[i] + h) b++;
    let x = 0, y = 0;
    for (let j = a; j <= b; j++) { x += g[2 * j]; y += g[2 * j + 1]; }
    out.push(x / (b - a + 1), y / (b - a + 1));
  }
  return out;
}
/**
 * The line moved sideways by `d` metres; where it would fold over itself in a bend, those points are left out, and
 * the further from the line the smoother it runs (a road 200 m behind a shore does not follow its every turn).
 */
function beside(r: { p: number[]; n: number[] }, d: number, side: number): number[] {
  if (d <= 0) return r.p.slice();
  const out: number[] = [], p = r.p;
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i] + side * d * r.n[i], y = p[i + 1] + side * d * r.n[i + 1];
    let near = Infinity;
    // (Only the stretch of the line within reach can be nearer than it should.)
    for (let k = Math.max(0, i - 400); k + 3 < Math.min(p.length, i + 402) && near >= d - 0.5; k += 2) near = Math.min(near, segDist(x, y, p[k], p[k + 1], p[k + 2], p[k + 3]));
    if (near >= d - 0.5) out.push(x, y);
  }
  return evened(out, d * 0.5);
}

/**
 * The bands along a line: what each would make. `side`: 1, the bands lie to the left of the way the line was drawn;
 * -1, to the right. `keepBuilding`: whether a building may stand (off water, off what is there). Pure but for it.
 */
export function stripAlong(line: readonly number[], bands: readonly Band[], side: 1 | -1, seed: number, o: { straight?: boolean; keepBuilding?: (ring: number[]) => boolean } = {}): StripMade {
  const made: StripMade = { areas: [], lines: [], buildings: [], length: 0, room: bands.reduce((s, b) => s + bandRoom(b), 0) };
  if (line.length < 4) return made;
  const r = ready(line, !!o.straight), rnd = mulberry(seed * 2654435761 + 11);
  made.length = lineLength(r.p);
  const gauss = () => { let u = 0; for (let k = 0; k < 6; k++) u += rnd(); return (u - 3) / Math.sqrt(0.5); };
  let at = 0;
  for (const b of bands) {
    const room = bandRoom(b), d0 = at, d1 = at + room;
    at = d1;
    if (room <= 0 || b.what === 'gap') continue;
    if (b.what === 'land') {
      const a = beside(r, d0, side), c = beside(r, d1, side);
      if (a.length < 4 || c.length < 4) continue;
      const ring = a.slice();
      for (let i = c.length - 2; i >= 0; i -= 2) ring.push(c[i], c[i + 1]);
      const g = simplify(ring, 0.4).map(r2);
      if (g.length >= 6) made.areas.push({ kind: 'area', props: { cover: b.cover }, geom: g });
    } else if (b.what === 'line') {
      const g = simplify(beside(r, (d0 + d1) / 2, side), 0.3).map(r2);
      if (g.length >= 4) made.lines.push({ kind: 'road', props: { cls: b.cls, straight: true }, geom: g });
    } else {
      // A row: along its front line, house after house, each with its front on the line and its depth away from it.
      const c = beside(r, d0, side), L = lineLength(c);
      if (c.length < 4 || b.width < 2) continue;
      const sig = Math.log(Math.max(1, b.unequal)) / 2.563, gap = Math.max(0, b.gap);
      let seg = 0, done = 0;
      const pointAt = (t: number): [number, number] => {
        while (seg + 5 < c.length && done + Math.hypot(c[seg + 2] - c[seg], c[seg + 3] - c[seg + 1]) < t) { done += Math.hypot(c[seg + 2] - c[seg], c[seg + 3] - c[seg + 1]); seg += 2; }
        const l = Math.hypot(c[seg + 2] - c[seg], c[seg + 3] - c[seg + 1]) || 1, f = Math.max(0, Math.min(1, (t - done) / l));
        return [c[seg] + (c[seg + 2] - c[seg]) * f, c[seg + 1] + (c[seg + 3] - c[seg + 1]) * f];
      };
      for (let t = gap / 2; t < L && made.buildings.length < 50_000;) {
        const size = Math.exp(gauss() * sig), w = Math.max(2, Math.min(b.width * 2.2, b.width * Math.sqrt(size))), d = Math.max(2, Math.min(b.depth, b.depth * Math.sqrt(size)));
        if (t + w > L) break;
        const p0 = pointAt(t), p1 = pointAt(t + w), ch = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        t += w + gap;
        // (Where the front line folds in a bend there is no room for a house.)
        if (ch < w * 0.8) continue;
        const ux = (p1[0] - p0[0]) / ch, uy = (p1[1] - p0[1]) / ch, nx = -uy * side, ny = ux * side;
        const q = [p0[0], p0[1], p0[0] + ux * w, p0[1] + uy * w, p0[0] + ux * w + nx * d, p0[1] + uy * w + ny * d, p0[0] + nx * d, p0[1] + ny * d].map(r2);
        if (o.keepBuilding && !o.keepBuilding(q)) continue;
        made.buildings.push({ kind: 'building', props: { cls: b.kind }, geom: q });
      }
    }
  }
  return made;
}

/** Which side of a line is the drier: 1 (left of the way it was drawn), -1 (right); probed at three distances. */
export function drySide(line: readonly number[], wet: (x: number, y: number) => boolean): 1 | -1 {
  if (line.length < 4) return 1;
  const r = ready(line, true), step = Math.max(2, Math.floor(r.p.length / 2 / 40) * 2);
  let left = 0, right = 0;
  for (let i = 0; i < r.p.length; i += step) for (const d of [15, 45, 100]) {
    if (wet(r.p[i] + d * r.n[i], r.p[i + 1] + d * r.n[i + 1])) left++;
    if (wet(r.p[i] - d * r.n[i], r.p[i + 1] - d * r.n[i + 1])) right++;
  }
  return left > right ? -1 : 1;
}

/**
 * A line moved onto the water's edge: each point of it that has the edge within `reach` metres across the line goes
 * there (the offsets evened out, so one stray reading makes no kink); the rest stays as drawn. `moved`: how many
 * metres of the line went more than a metre.
 */
export function toShore(line: readonly number[], wet: (x: number, y: number) => boolean, reach = 80): { line: number[]; moved: number } {
  if (line.length < 4) return { line: line.slice(), moved: 0 };
  const r = ready(line, false), all = r.p.length / 2, every = Math.max(1, Math.round(8 / Math.max(0.01, lineLength(r.p) / Math.max(1, all - 1))));
  const at: number[] = [], off: Array<number | null> = [];
  for (let i = 0; i < all; i += every) at.push(i);
  if (at[at.length - 1] !== all - 1) at.push(all - 1);
  for (const i of at) {
    const x = r.p[2 * i], y = r.p[2 * i + 1], nx = r.n[2 * i], ny = r.n[2 * i + 1], w0 = wet(x, y);
    let found: number | null = null;
    for (let d = 2; d <= reach && found === null; d += 2) for (const sg of [1, -1]) {
      if (wet(x + sg * d * nx, y + sg * d * ny) === w0) continue;
      let lo = d - 2, hi = d;
      for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (wet(x + sg * m * nx, y + sg * m * ny) === w0) lo = m; else hi = m; }
      found = sg * (lo + hi) / 2;
      break;
    }
    off.push(found);
  }
  // Evened out: the middle of five, then the mean of three (where the edge was found; the ends as they are).
  const last = off.length - 1, mid = off.map((v, k) => { if (v === null) return null; const w: number[] = [], h = Math.min(2, k, last - k); for (let j = k - h; j <= k + h; j++) { const u = off[j]; if (u !== null && u !== undefined) w.push(u); } w.sort((p, q) => p - q); return w[w.length >> 1]; });
  const even = mid.map((v, k) => { if (v === null) return 0; let s = 0, c = 0; const h = Math.min(1, k, last - k); for (let j = k - h; j <= k + h; j++) { const u = mid[j]; if (u !== null && u !== undefined) { s += u; c++; } } return s / c; });
  const out: number[] = [];
  let moved = 0;
  at.forEach((i, k) => {
    out.push(r2(r.p[2 * i] + even[k] * r.n[2 * i]), r2(r.p[2 * i + 1] + even[k] * r.n[2 * i + 1]));
    if (Math.abs(even[k]) > 1 && k) moved += Math.hypot(r.p[2 * i] - r.p[2 * at[k - 1]], r.p[2 * i + 1] - r.p[2 * at[k - 1] + 1]);
  });
  return { line: simplify(out, 0.3), moved };
}

/** Put a strip on the map: its land, its lines, its buildings, ordinary things, one step. */
export function stripOnMap(world: World, spaceId: string, made: StripMade, name: string, onto?: (things: NewThing[]) => NewThing[]): CommandResult<string[]> {
  const things = [...made.areas, ...made.lines, ...made.buildings];
  if (!things.length) throw new Error('Nothing would be made there: the line is too short for these bands, or they are all empty.');
  return addMany(world, spaceId, onto ? onto(things) : things, `Strip: ${name}`);
}
