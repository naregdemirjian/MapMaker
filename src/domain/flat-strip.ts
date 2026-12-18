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
  | { what: 'gap'; width: number }
  /** Piers out from the line at its other side (the water): land of a cover, each so wide and long, one every so many metres. */
  | { what: 'piers'; cover: string; width: number; length: number; every: number }
  /** Stops along the line: a platform of a cover, so wide and long, one every so many metres. */
  | { what: 'stops'; cover: string; width: number; length: number; every: number };
/** `both`: the bands lie at both sides of the line, the first one on the line itself (a road with what stands along it). */
export interface StripTemplate { id: string; name: string; hint: string; bands: Band[]; both?: boolean }
/** The room a band takes across the strip, metres (piers take none: they lie at the other side). */
export const bandRoom = (b: Band) => Math.max(0, b.what === 'row' ? b.depth : b.what === 'piers' ? 0 : b.width);
export const BAND_NAMES: Record<Band['what'], string> = { land: 'Ground', line: 'Road or line', row: 'Buildings', gap: 'Open space', piers: 'Piers', stops: 'Stops' };
/** The whole width of a strip: at both sides, the first band lies on the line and the others twice. */
export function stripRoom(bands: readonly Band[], both = false): number {
  const all = bands.reduce((s, b) => s + bandRoom(b), 0);
  if (!both || !bands.length) return all;
  const first = bands[0].what === 'row' || bands[0].what === 'stops' || bands[0].what === 'piers' ? 0 : bandRoom(bands[0]);
  return first + 2 * (all - first);
}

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
  // The other strips (D415), from 57 real streets, 41 river banks and quays, 15 marinas and the stops of 8 cities
  // (`strips.json`). Where the map does not show a thing, the hint says it is a guess.
  { id: 'quay', name: 'Quay', hint: 'A paved quay to the water\'s edge, warehouses at its back, a road behind them. Real old port quays (19): the first fronts 25 m from the water (17 to 33), the buildings 26 m long and 31 m deep; the gaps between them and the road behind are a guess',
    bands: [{ what: 'land', cover: 'yard', width: 24 }, { what: 'row', kind: 'warehouse', width: 26, depth: 31, gap: 6, unequal: 3 }, { what: 'line', cls: 'road', width: 14 }] },
  { id: 'marina', name: 'Marina', hint: 'Piers out into the water and a paved quay. Real marinas (15): piers 91 m long (87 to 124), 43 m apart (38 to 47), 3 m wide where their width is mapped (two marinas). The berths between the piers are not made; the quay\'s width is a guess',
    bands: [{ what: 'piers', cover: 'yard', width: 3, length: 91, every: 43 }, { what: 'land', cover: 'yard', width: 12 }] },
  { id: 'riverside', name: 'Riverside walk', hint: 'A walk at the water, a row of trees, a road, then the first fronts. Real city rivers (22): a walk at the water along nine tenths of the bank, a road 27 m from the water (15 to 34) along two thirds, the first fronts at 41 m (21 to 53), the buildings 22 m long and 33 m deep',
    bands: [{ what: 'land', cover: 'yard', width: 10 }, { what: 'line', cls: 'trees', width: 6 }, { what: 'line', cls: 'road', width: 22 }, { what: 'gap', width: 3 }, { what: 'row', kind: 'house', width: 22, depth: 33, gap: 0, unequal: 2.5 }] },
  { id: 'boulevard', name: 'Boulevard', both: true, hint: 'A main road, a row of trees at either side, pavements, unbroken fronts. Real boulevards of the narrower kind (nine, most in Paris): 30 m from front to front, the trees 8.5 m from the middle and 8 m apart, fronts 14 m long, buildings 31 m deep',
    bands: [{ what: 'line', cls: 'main', width: 14 }, { what: 'line', cls: 'trees', width: 3 }, { what: 'gap', width: 5 }, { what: 'row', kind: 'house', width: 14, depth: 31, gap: 0, unequal: 2 }] },
  { id: 'avenue', name: 'Avenue with a middle walk', both: true, hint: 'A walk in the middle, trees, a road at either side, trees again, pavements, fronts. Real wide boulevards (26 measured: 36 to 72 m from front to front, the middle 61): four rows of trees (3 to 6.5), the trees 8 m apart; a walk in the middle in a third of them',
    bands: [{ what: 'land', cover: 'yard', width: 16 }, { what: 'line', cls: 'trees', width: 3 }, { what: 'line', cls: 'road', width: 10 }, { what: 'line', cls: 'trees', width: 3 }, { what: 'gap', width: 6 }, { what: 'row', kind: 'house', width: 14, depth: 31, gap: 0, unequal: 2 }] },
  { id: 'main-street', name: 'Main street', both: true, hint: 'A road with buildings wall to wall at both sides. Real main streets (29, from Oxford Street to small towns): 19 m from front to front (13.5 to 23), fronts 8 m long (8 to 10), buildings 25 m deep (20 to 32); trees in one of five',
    bands: [{ what: 'line', cls: 'road', width: 10 }, { what: 'gap', width: 4.5 }, { what: 'row', kind: 'house', width: 8, depth: 25, gap: 0, unequal: 2 }] },
  { id: 'tram', name: 'Tram line with stops', both: true, hint: 'A track with a platform at either side at each stop. Real tram stops (8 cities): 250 m from the nearest other stop (230 to 280), platforms 44 m long (42 to 46) and 2.8 m wide',
    bands: [{ what: 'line', cls: 'rail', width: 7 }, { what: 'stops', cover: 'yard', width: 2.8, length: 44, every: 250 }] },
  { id: 'metro', name: 'Metro line with stations', both: true, hint: 'A track with a platform at either side at each station. Real metro stations (6 cities): 520 m from the nearest other one (470 to 680), platforms 118 m long (113 to 128) and 8 m wide. Railways: platforms 160 to 275 m long, 9.5 m wide',
    bands: [{ what: 'line', cls: 'rail', width: 9 }, { what: 'stops', cover: 'yard', width: 8, length: 118, every: 520 }] },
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
 * -1, to the right. `both`: at both sides, the first band (a line, land or room) on the line itself, half of it at
 * either side. `keepBuilding`: whether a building may stand (off water, off what is there). Pure but for it.
 */
export function stripAlong(line: readonly number[], bands: readonly Band[], side: 1 | -1, seed: number, o: { straight?: boolean; both?: boolean; keepBuilding?: (ring: number[]) => boolean } = {}): StripMade {
  const made: StripMade = { areas: [], lines: [], buildings: [], length: 0, room: stripRoom(bands, !!o.both) };
  if (line.length < 4) return made;
  const r = ready(line, !!o.straight), rnd = mulberry(seed * 2654435761 + 11);
  made.length = lineLength(r.p);
  const gauss = () => { let u = 0; for (let k = 0; k < 6; k++) u += rnd(); return (u - 3) / Math.sqrt(0.5); };
  /** Points along a line by their distance from its start (asked in rising order). */
  const walker = (c: number[]) => {
    let seg = 0, done = 0;
    return (t: number): [number, number] => {
      while (seg + 5 < c.length && done + Math.hypot(c[seg + 2] - c[seg], c[seg + 3] - c[seg + 1]) < t) { done += Math.hypot(c[seg + 2] - c[seg], c[seg + 3] - c[seg + 1]); seg += 2; }
      const l = Math.hypot(c[seg + 2] - c[seg], c[seg + 3] - c[seg + 1]) || 1, f = Math.max(0, Math.min(1, (t - done) / l));
      return [c[seg] + (c[seg + 2] - c[seg]) * f, c[seg + 1] + (c[seg + 3] - c[seg + 1]) * f];
    };
  };
  /** Boxes along a line, each so long, their far side `deep` metres to the side `sd`: one every `every` metres. */
  const boxes = (c: number[], long: number, deep: number, every: number, sd: number, cover: string, clear = 0) => {
    const L = lineLength(c), n = Math.max(1, Math.round(L / Math.max(long + 1, every))), at = walker(c);
    if (c.length < 4 || L < long || deep <= 0) return;
    let last: [number, number] | null = null;
    for (let k = 0; k < n && made.areas.length < 20_000; k++) {
      const t = Math.max(0, Math.min(L - long, (k + 0.5) * (L / n) - long / 2)), p0 = at(t), p1 = at(t + long), ch = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (ch < long * 0.8) continue;
      const ux = (p1[0] - p0[0]) / ch, uy = (p1[1] - p0[1]) / ch, nx = -uy * sd, ny = ux * sd;
      // (In a bend that closes, the far ends would meet: one that comes too near the last is left out.)
      const far: [number, number] = [(p0[0] + p1[0]) / 2 + nx * deep, (p0[1] + p1[1]) / 2 + ny * deep];
      if (clear > 0 && last && Math.hypot(far[0] - last[0], far[1] - last[1]) < clear) continue;
      last = far;
      made.areas.push({ kind: 'area', props: { cover }, geom: [p0[0], p0[1], p1[0], p1[1], p1[0] + nx * deep, p1[1] + ny * deep, p0[0] + nx * deep, p0[1] + ny * deep].map(r2) });
    }
  };
  const lay = (b: Band, d0: number, sd: 1 | -1) => {
    const room = bandRoom(b), d1 = d0 + room;
    if (b.what === 'gap') return;
    if (b.what === 'piers') { if (!o.both) boxes(r.p, Math.max(0.5, b.width), b.length, b.every, -sd, b.cover, b.every * 0.5); return; }
    if (room <= 0) return;
    if (b.what === 'stops') { boxes(beside(r, d0, sd), Math.max(2, b.length), b.width, b.every, sd, b.cover); return; }
    if (b.what === 'land') {
      const a = beside(r, d0, sd), c = beside(r, d1, sd);
      if (a.length < 4 || c.length < 4) return;
      const ring = a.slice();
      for (let i = c.length - 2; i >= 0; i -= 2) ring.push(c[i], c[i + 1]);
      const g = simplify(ring, 0.4).map(r2);
      if (g.length >= 6) made.areas.push({ kind: 'area', props: { cover: b.cover }, geom: g });
    } else if (b.what === 'line') {
      const g = simplify(beside(r, (d0 + d1) / 2, sd), 0.3).map(r2);
      if (g.length >= 4) made.lines.push({ kind: 'road', props: { cls: b.cls, straight: true }, geom: g });
    } else {
      // A row: along its front line, house after house, each with its front on the line and its depth away from it.
      const c = beside(r, d0, sd), L = lineLength(c);
      if (c.length < 4 || b.width < 2) return;
      const sig = Math.log(Math.max(1, b.unequal)) / 2.563, gap = Math.max(0, b.gap), pointAt = walker(c);
      for (let t = gap / 2; t < L && made.buildings.length < 50_000;) {
        const size = Math.exp(gauss() * sig), w = Math.max(2, Math.min(b.width * 2.2, b.width * Math.sqrt(size))), d = Math.max(2, Math.min(b.depth, b.depth * Math.sqrt(size)));
        if (t + w > L) break;
        const p0 = pointAt(t), p1 = pointAt(t + w), ch = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        t += w + gap;
        // (Where the front line folds in a bend there is no room for a house.)
        if (ch < w * 0.8) continue;
        const ux = (p1[0] - p0[0]) / ch, uy = (p1[1] - p0[1]) / ch, nx = -uy * sd, ny = ux * sd;
        const q = [p0[0], p0[1], p0[0] + ux * w, p0[1] + uy * w, p0[0] + ux * w + nx * d, p0[1] + uy * w + ny * d, p0[0] + nx * d, p0[1] + ny * d].map(r2);
        if (o.keepBuilding && !o.keepBuilding(q)) continue;
        made.buildings.push({ kind: 'building', props: { cls: b.kind }, geom: q });
      }
    }
  };
  let from = 0, rest: readonly Band[] = bands;
  if (o.both && bands.length && (bands[0].what === 'line' || bands[0].what === 'land' || bands[0].what === 'gap')) {
    // The first band on the line itself: a line along it, or land half at either side.
    const b = bands[0], half = bandRoom(b) / 2;
    if (b.what === 'line') {
      const g = simplify(r.p, 0.3).map(r2);
      if (g.length >= 4) made.lines.push({ kind: 'road', props: { cls: b.cls, straight: true }, geom: g });
    } else if (b.what === 'land' && half > 0) {
      const a = beside(r, half, 1), c = beside(r, half, -1);
      if (a.length >= 4 && c.length >= 4) {
        const ring = a.slice();
        for (let i = c.length - 2; i >= 0; i -= 2) ring.push(c[i], c[i + 1]);
        const g = simplify(ring, 0.4).map(r2);
        if (g.length >= 6) made.areas.push({ kind: 'area', props: { cover: b.cover }, geom: g });
      }
    }
    from = half; rest = bands.slice(1);
  }
  for (const sd of (o.both ? [1, -1] : [side]) as Array<1 | -1>) {
    let at = from;
    for (const b of rest) { lay(b, at, sd); at += bandRoom(b); }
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
