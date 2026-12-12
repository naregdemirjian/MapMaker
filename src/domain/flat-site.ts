// Site (D414): one bounded place made inside an outline the user gives: a park, a square, a sports ground, a
// school, a cemetery, a car park, a market. A template is a set of numbers that comes with the app, measured on
// real sites of eight cities (`docs/research/city-maps/real/sites.json`) where the map shows them, and said to be a
// guess where it does not: a starting point, every number shown and changed. Nothing is on the map before Keep;
// what is made is ordinary things (land, lines, buildings).
import type { World } from '../world-model/world.ts';
import type { CommandResult } from './commands.ts';
import type { NewThing } from './flat.ts';
import { addMany } from './flat-stamps.ts';
import { pointInRing, ringArea, densify } from './flat-things.ts';
import { insetRing } from './flat-walled.ts';

export interface SiteRecipe {
  /** The ground of the whole place: a kind of land ('': none, what is there stays). */
  ground: string;
  /** A line round it: a wall, a hedge ('': none). */
  edge: string;
  /** Paths: metres a hectare, their kind, one round inside the edge, straight in a grid or winding from side to side. */
  paths: number; path: string; ring: boolean; straight: boolean;
  /** Trees in clumps: the share of the ground under them, %, and their kind of land. */
  trees: number; tree: string;
  /** Pitches: how many at most, each so long and wide, m, and their kind of land. */
  pitches: number; pitchLong: number; pitchShort: number; pitchCover: string;
  /** Buildings: the share of the ground built on, %, in so many buildings of a kind. */
  built: number; buildings: number; building: string;
  /** Aisles of a car park: metres from one to the next (0: none), and their kind of line. */
  aisles: number; aisle: string;
  /** Stalls of a market in double rows: each so wide, m (0: none), the way between the rows, m, and their kind of building. */
  stalls: number; between: number; stall: string;
}
export interface SiteTemplate { id: string; name: string; hint: string; recipe: SiteRecipe }
const NONE: SiteRecipe = { ground: '', edge: '', paths: 0, path: 'path', ring: false, straight: false, trees: 0, tree: 'wood', pitches: 0, pitchLong: 28, pitchShort: 16, pitchCover: 'pitch', built: 0, buildings: 1, building: 'hall', aisles: 0, aisle: 'lane', stalls: 0, between: 4, stall: 'barn' };
/**
 * The starter sites. Measured (2026, eight cities, a square of 3 km of each): 138 parks, 12 cemeteries, 208 schools,
 * 82 car parks (51 with their aisles mapped), 77 squares at least 40 m wide, 13 marketplaces, 500 pitches.
 */
export const SITE_TEMPLATES: SiteTemplate[] = [
  { id: 'park', name: 'Park', hint: 'Lawn, a path round and winding paths across, trees in clumps. Real city parks: 310 to 630 m of path a hectare in small ones, 140 to 350 in parks over 4 ha; hardly a building; 20 to 66 trees a hectare where they are mapped (the share under trees is worked out from that)',
    recipe: { ...NONE, ground: 'park', paths: 450, ring: true, trees: 15 } },
  { id: 'square', name: 'Square', hint: 'Paved ground with nothing on it. Real squares at least 40 m wide: 0.17 to 0.4 ha, about 110 × 50 m; trees on half of them (the middle: 9 a hectare)',
    recipe: { ...NONE, ground: 'yard' } },
  { id: 'sports', name: 'Sports ground', hint: 'Grass, a hedge round it, a path round inside, pitches side by side. The pitch is a full football pitch (100 × 64 m, by the game\'s rules: not measured); the pitches measured inside cities are small ones (below)',
    recipe: { ...NONE, ground: 'meadow', edge: 'hedge', paths: 0, ring: true, pitches: 4, pitchLong: 100, pitchShort: 64 } },
  { id: 'school', name: 'School', hint: 'A yard, the buildings at one side, a small pitch. Real schools: 0.3 to 0.75 ha, a third of the ground built on (17 to 49 %), one to three buildings, the biggest about 1,000 m²; one in three has a pitch',
    recipe: { ...NONE, ground: 'yard', edge: 'hedge', built: 34, buildings: 2, pitches: 1, pitchLong: 28, pitchShort: 16 } },
  { id: 'cemetery', name: 'Cemetery', hint: 'A wall, straight paths in a grid, a small building, trees. Real cemeteries: 1 to 5 ha, 280 to 650 m of path a hectare, one to four small buildings (about 100 m²)',
    recipe: { ...NONE, ground: 'cemetery', edge: 'wall', paths: 440, ring: true, straight: true, trees: 10, built: 0.5, buildings: 1 } },
  { id: 'carpark', name: 'Car park', hint: 'Hard ground and aisles side by side. Real car parks: 0.18 to 0.35 ha, an aisle every 15 to 25 m (the middle 17 m: two rows of cars and the way between)',
    recipe: { ...NONE, ground: 'parking', aisles: 17 } },
  { id: 'market', name: 'Market', hint: 'Paved ground with stalls in double rows. Real marketplaces: 0.1 to 0.6 ha of open ground; their stalls are not on the map, so stalls of 3 m with 4 m between the rows are a guess',
    recipe: { ...NONE, ground: 'yard', stalls: 3, between: 4 } },
];
export const siteTemplate = (id: string) => SITE_TEMPLATES.find((t) => t.id === id) ?? SITE_TEMPLATES[0];
/** Pitch sizes to pick from, long × short, m. Measured ones are the middles of real pitches of eight cities. */
export const PITCH_SIZES: Array<{ name: string; long: number; short: number; measured: boolean }> = [
  { name: 'Football, full size', long: 100, short: 64, measured: false },
  { name: 'Small football pitch', long: 28, short: 16, measured: true },
  { name: 'Tennis court', long: 24, short: 11, measured: true },
  { name: 'Basketball court', long: 23, short: 13, measured: true },
];
const num = (v: unknown, d: number, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const word = (v: unknown, d: string) => (typeof v === 'string' && /^[\w-]{0,40}$/.test(v) ? v : d);
/** A recipe cleaned: every number within what makes sense. */
export function siteFrom(v: Partial<SiteRecipe> | null | undefined): SiteRecipe {
  const r = v ?? {};
  return {
    ground: word(r.ground, ''), edge: word(r.edge, ''), paths: num(r.paths, 0, 0, 3000), path: word(r.path, 'path') || 'path', ring: !!r.ring, straight: !!r.straight,
    trees: num(r.trees, 0, 0, 90), tree: word(r.tree, 'wood') || 'wood',
    pitches: Math.round(num(r.pitches, 0, 0, 60)), pitchLong: num(r.pitchLong, 28, 2, 400), pitchShort: num(r.pitchShort, 16, 2, 400), pitchCover: word(r.pitchCover, 'pitch') || 'pitch',
    built: num(r.built, 0, 0, 90), buildings: Math.round(num(r.buildings, 1, 1, 40)), building: word(r.building, 'hall') || 'hall',
    aisles: num(r.aisles, 0, 0, 200), aisle: word(r.aisle, 'lane') || 'lane',
    stalls: num(r.stalls, 0, 0, 30), between: num(r.between, 4, 1, 30), stall: word(r.stall, 'barn') || 'barn',
  };
}

export interface SiteMade {
  /** Land (the ground first, then pitches and trees), lines (edge, paths, aisles), buildings (and stalls). */
  areas: NewThing[]; lines: NewThing[]; buildings: NewThing[];
  /** The place's size, ha; the paths made, m; pitches placed; the share built on, %. */
  ha: number; pathM: number; pitches: number; built: number; stalls: number;
}

function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
type Box = [number, number, number, number];

/** The way a place lies: its middle, the direction of its long side (u) and across (v), and its half sizes. */
function frameOf(ring: readonly number[]) {
  const n = ring.length / 2;
  let best = { area: Infinity, ux: 1, uy: 0, box: [0, 0, 0, 0] as Box };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, dx = ring[j * 2] - ring[i * 2], dy = ring[j * 2 + 1] - ring[i * 2 + 1], l = Math.hypot(dx, dy);
    if (l < 1e-6) continue;
    const ux = dx / l, uy = dy / l, b: Box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let k = 0; k < n; k++) { const a = ring[k * 2] * ux + ring[k * 2 + 1] * uy, c = -ring[k * 2] * uy + ring[k * 2 + 1] * ux; b[0] = Math.min(b[0], a); b[1] = Math.min(b[1], c); b[2] = Math.max(b[2], a); b[3] = Math.max(b[3], c); }
    const area = (b[2] - b[0]) * (b[3] - b[1]);
    if (area < best.area - 1e-6) best = { area, ux, uy, box: b };
  }
  let { ux, uy } = best, [a0, c0, a1, c1] = best.box;
  // (u along the long side.)
  if (c1 - c0 > a1 - a0) { [ux, uy] = [-uy, ux]; [a0, c0, a1, c1] = [c0, -a1, c1, -a0]; }
  const mu = (a0 + a1) / 2, mv = (c0 + c1) / 2;
  return {
    hu: (a1 - a0) / 2, hv: (c1 - c0) / 2,
    /** From the place's own measure (along, across) to the map. */
    at: (u: number, v: number): [number, number] => [(mu + u) * ux - (mv + v) * uy, (mu + u) * uy + (mv + v) * ux],
    /** And back. */
    of: (x: number, y: number): [number, number] => [x * ux + y * uy - mu, -x * uy + y * ux - mv],
  };
}
/** The pieces of the stretch from a to b that lie inside a ring. */
function clip(ring: readonly number[], ax: number, ay: number, bx: number, by: number): number[][] {
  const ts = [0, 1], n = ring.length / 2, dx = bx - ax, dy = by - ay;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, px = ring[i * 2], py = ring[i * 2 + 1], ex = ring[j * 2] - px, ey = ring[j * 2 + 1] - py, den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((px - ax) * ey - (py - ay) * ex) / den, s = ((px - ax) * dy - (py - ay) * dx) / den;
    if (t > 0 && t < 1 && s >= 0 && s <= 1) ts.push(t);
  }
  ts.sort((p, q) => p - q);
  const out: number[][] = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    const m = (ts[i] + ts[i + 1]) / 2;
    if (ts[i + 1] - ts[i] > 1e-6 && pointInRing(ring as number[], ax + dx * m, ay + dy * m)) {
      const last = out[out.length - 1], x0 = ax + dx * ts[i], y0 = ay + dy * ts[i], x1 = ax + dx * ts[i + 1], y1 = ay + dy * ts[i + 1];
      if (last && Math.hypot(last[2] - x0, last[3] - y0) < 1e-6) { last[2] = x1; last[3] = y1; } else out.push([x0, y0, x1, y1]);
    }
  }
  return out;
}
const lengthOf = (g: readonly number[]) => { let l = 0; for (let i = 2; i < g.length; i += 2) l += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]); return l; };
/** The point of a ring nearest to a point. */
function nearestOn(ring: readonly number[], x: number, y: number): [number, number, number] {
  let best: [number, number, number] = [ring[0], ring[1], Infinity];
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = ring[i * 2], ay = ring[i * 2 + 1], dx = ring[j * 2] - ax, dy = ring[j * 2 + 1] - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), px = ax + dx * t, py = ay + dy * t, d = Math.hypot(px - x, py - y);
    if (d < best[2]) best = [px, py, d];
  }
  return best;
}
/** A point so far along a ring (0 to 1). */
function along(ring: readonly number[], f: number): [number, number] {
  const n = ring.length / 2;
  let per = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; per += Math.hypot(ring[j * 2] - ring[i * 2], ring[j * 2 + 1] - ring[i * 2 + 1]); }
  let want = (((f % 1) + 1) % 1) * per;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, l = Math.hypot(ring[j * 2] - ring[i * 2], ring[j * 2 + 1] - ring[i * 2 + 1]);
    if (want <= l) { const t = l ? want / l : 0; return [ring[i * 2] + (ring[j * 2] - ring[i * 2]) * t, ring[i * 2 + 1] + (ring[j * 2 + 1] - ring[i * 2 + 1]) * t]; }
    want -= l;
  }
  return [ring[0], ring[1]];
}

/**
 * What a recipe makes inside an outline. Buildings stand at one side, pitches at the other, paths keep off both,
 * trees keep off everything; all of it inside the outline. `seed` draws the lot again.
 */
export function siteIn(outline: readonly number[], recipe: SiteRecipe, seed = 1): SiteMade {
  const r = siteFrom(recipe), made: SiteMade = { areas: [], lines: [], buildings: [], ha: 0, pathM: 0, pitches: 0, built: 0, stalls: 0 };
  const ring = outline.slice(0, outline.length - (outline.length % 2));
  if (ring.length >= 8 && ring[0] === ring[ring.length - 2] && ring[1] === ring[ring.length - 1]) ring.length -= 2;
  const A = Math.abs(ringArea(ring));
  if (ring.length < 6 || A < 20) return made;
  made.ha = A / 1e4;
  const rnd = mulberry(seed * 2246822519 + 31), fr = frameOf(ring);
  const round = (g: number[]) => g.map(r2);
  if (r.ground) made.areas.push({ kind: 'area', props: { cover: r.ground }, geom: round(ring) });
  if (r.edge) made.lines.push({ kind: 'road', props: { cls: r.edge, straight: true }, geom: round([...ring, ring[0], ring[1]]) });
  // (Room kept from the edge: for buildings and pitches 4 m, for paths and trees less.)
  const within = (d: number) => insetRing(ring, d) ?? null;
  const inner = within(4) ?? ring, side = Math.sqrt(A);
  /** Boxes in the place's own measure that are taken: [u0, v0, u1, v1]. */
  const taken: Box[] = [];
  const free = (b: Box, gap: number) => taken.every((t) => b[2] + gap <= t[0] || b[0] - gap >= t[2] || b[3] + gap <= t[1] || b[1] - gap >= t[3]);
  const boxRing = (b: Box) => [...fr.at(b[0], b[1]), ...fr.at(b[2], b[1]), ...fr.at(b[2], b[3]), ...fr.at(b[0], b[3])];
  const fits = (b: Box, inRing: readonly number[]) => {
    const g = densify([...boxRing(b), ...fr.at(b[0], b[1])], Math.max(2, Math.min(b[2] - b[0], b[3] - b[1]) / 4));
    for (let i = 0; i < g.length; i += 2) if (!pointInRing(inRing as number[], g[i], g[i + 1])) return false;
    return true;
  };
  /** The first free place for a box of w × d, looked for from a corner (su, sv: -1 or 1) along the long side first. */
  const place = (w: number, d: number, su: number, sv: number, gap: number): Box | null => {
    const step = Math.max(2, Math.min(w, d) / 4);
    for (let v = -fr.hv + d / 2; v <= fr.hv - d / 2 + 1e-6; v += step) {
      for (let u = -fr.hu + w / 2; u <= fr.hu - w / 2 + 1e-6; u += step) {
        const b: Box = [su * u - w / 2, sv * v - d / 2, su * u + w / 2, sv * v + d / 2];
        if (free(b, gap) && fits(b, inner)) return b;
      }
    }
    return null;
  };
  // Buildings: at the low corner, their long sides along the place's.
  if (r.built > 0) {
    const each = (r.built / 100) * A / r.buildings;
    let builtOn = 0;
    for (let i = 0; i < r.buildings; i++) {
      let b: Box | null = null, k = 1;
      for (let t = 0; t < 7 && !b; t++, k *= 0.85) {
        const d = Math.sqrt((each * k) / 2), w = 2 * d;
        b = place(w, d, -1, -1, 6) ?? place(d, w, -1, -1, 6);
      }
      if (!b) break;
      taken.push(b);
      builtOn += (b[2] - b[0]) * (b[3] - b[1]);
      made.buildings.push({ kind: 'building', props: { cls: r.building }, geom: round(boxRing(b)) });
    }
    made.built = (builtOn / A) * 100;
  }
  // Pitches: from the other corner, side by side.
  for (let i = 0; i < r.pitches; i++) {
    const b = place(r.pitchLong, r.pitchShort, 1, 1, 6) ?? place(r.pitchShort, r.pitchLong, 1, 1, 6);
    if (!b) break;
    taken.push(b);
    made.pitches++;
    made.areas.push({ kind: 'area', props: { cover: r.pitchCover }, geom: round(boxRing(b)) });
  }
  // Stalls of a market: double rows along the long side, a way across every eighth stall.
  if (r.stalls > 0) {
    const s = r.stalls, pair = 2 * s + r.between, rows = Math.max(1, Math.floor((2 * fr.hv - 8 + r.between) / pair)), stallRing = within(3) ?? ring;
    const cols = Math.floor((2 * fr.hu - 8) / (s + 0.4));
    for (let j = 0; j < rows && made.stalls < 4000; j++) {
      const v0 = (j - (rows - 1) / 2) * pair;
      for (let i = 0; i < cols; i++) {
        if (i % 9 === 8) continue;
        const u0 = (i - (cols - 1) / 2) * (s + 0.4);
        for (const dv of [-s / 2, s / 2]) {
          const b: Box = [u0 - s / 2, v0 + dv - s / 2 + 0.1, u0 + s / 2, v0 + dv + s / 2 - 0.1];
          if (!free(b, 2) || !fits(b, stallRing)) continue;
          made.stalls++;
          made.buildings.push({ kind: 'building', props: { cls: r.stall }, geom: round(boxRing(b)) });
        }
      }
    }
  }
  // Lines keep off what is taken: a line is cut where it would cross a building or a pitch.
  const blocked = (x: number, y: number, gap: number) => { const [u, v] = fr.of(x, y); return taken.some((t) => u > t[0] - gap && u < t[2] + gap && v > t[1] - gap && v < t[3] + gap); };
  const lines: number[][] = [];
  const lay = (g: number[], least = 8) => {
    const p = densify(g, 2);
    let run: number[] = [];
    const end = () => { if (run.length >= 4 && lengthOf(run) >= least) lines.push(run); run = []; };
    for (let i = 0; i < p.length; i += 2) { if (blocked(p[i], p[i + 1], 1.5)) end(); else run.push(p[i], p[i + 1]); }
    end();
  };
  // Aisles of a car park: side by side along the long side, one across at an end to join them, and a way out.
  if (r.aisles > 0) {
    // (Each aisle with a row of cars at either side: as many as the width holds, spread evenly over it.)
    const room = within(5) ?? ring, n = Math.max(1, Math.floor((2 * fr.hv) / r.aisles + 0.15)), reach = fr.hu + 5;
    for (let i = 0; i < n; i++) {
      const v = (i + 0.5) * ((2 * fr.hv) / n) - fr.hv;
      for (const c of clip(room, ...fr.at(-reach, v), ...fr.at(reach, v))) lay(c);
    }
    const u = -fr.hu + Math.min(8, fr.hu / 2);
    for (const c of clip(room, ...fr.at(u, -fr.hv - 5), ...fr.at(u, fr.hv + 5))) lay(c);
    const out = clip(ring, ...fr.at(-fr.hu - 5, 0), ...fr.at(u, 0));
    if (out.length) lay(out[0], 2);
    for (const l of lines.splice(0)) made.lines.push({ kind: 'road', props: { cls: r.aisle }, geom: round(l) });
  }
  // Paths: one round inside the edge, then across until there are as many metres as asked.
  const want = r.paths * made.ha;
  if (r.ring || want > 0) {
    const inset = Math.max(3, Math.min(12, side * 0.06)), loop = within(inset) ?? within(inset / 2);
    let total = 0;
    const count = () => { total = lines.reduce((s, l) => s + lengthOf(l), 0); return total; };
    if (loop && r.ring) lay([...loop, loop[0], loop[1]]);
    const room = loop ?? ring;
    if (r.straight && want > count()) {
      // A grid: so far apart that the metres asked are met (2 × the ground ÷ the spacing), the middle line a way in at both ends.
      const s = Math.max(10, (2 * A) / Math.max(1, want - total)), nu = Math.max(1, Math.round((2 * fr.hv) / s)), nv = Math.max(1, Math.round((2 * fr.hu) / s));
      for (let i = 0; i < nu; i++) {
        const v = (i - (nu - 1) / 2) * ((2 * fr.hv) / nu), mid = i === Math.floor((nu - 1) / 2);
        for (const c of clip(mid ? ring : room, ...fr.at(-fr.hu - 5, v), ...fr.at(fr.hu + 5, v))) lay(c);
      }
      for (let i = 0; i < nv; i++) {
        const u = (i - (nv - 1) / 2) * ((2 * fr.hu) / nv);
        for (const c of clip(room, ...fr.at(u, -fr.hv - 5), ...fr.at(u, fr.hv + 5))) lay(c);
      }
    } else if (want > count()) {
      // Winding: from a point of the round path to one across from it, bent towards a place by lot; each kept only if it stays inside.
      let gates = 0;
      for (let tries = 0; tries < 400 && count() < want; tries++) {
        const f0 = rnd(), a = along(room, f0), b = along(room, f0 + 0.3 + rnd() * 0.4);
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
        if (l < Math.min(30, side * 0.3)) continue;
        const bend = (rnd() - 0.5) * 0.7 * l, cx = mx - (dy / l) * bend, cy = my + (dx / l) * bend, g: number[] = [];
        const steps = Math.max(6, Math.round(l / 4));
        let ok = true;
        for (let k = 0; k <= steps && ok; k++) {
          const t = k / steps, x = (1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * cx + t * t * b[0], y = (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * cy + t * t * b[1];
          if (k > 0 && k < steps && !pointInRing(room as number[], x, y)) ok = false;
          g.push(x, y);
        }
        if (!ok) continue;
        // (The first paths reach the edge at both ends: the ways in.)
        if (gates < 4) { const e0 = nearestOn(ring, a[0], a[1]), e1 = nearestOn(ring, b[0], b[1]); g.unshift(e0[0], e0[1]); g.push(e1[0], e1[1]); gates += 2; }
        lay(g, 12);
      }
    }
    made.pathM = count();
    for (const l of lines.splice(0)) made.lines.push({ kind: 'road', props: { cls: r.path }, geom: round(l) });
  }
  // Trees in clumps: by lot, off the paths, the buildings and the pitches, inside the edge.
  if (r.trees > 0) {
    const room = within(3) ?? ring, wantA = (r.trees / 100) * A, big = Math.max(1, Math.sqrt(wantA / 1500 / 200));
    const cell = 8, near = new Map<string, number[]>();
    for (const l of made.lines) { if (l.props?.cls === r.edge) continue; const p = densify(l.geom, 3); for (let i = 0; i < p.length; i += 2) { const k = `${Math.floor(p[i] / cell)},${Math.floor(p[i + 1] / cell)}`; let a = near.get(k); if (!a) near.set(k, (a = [])); a.push(p[i], p[i + 1]); } }
    const offPaths = (x: number, y: number, d: number) => {
      const reach = Math.ceil(d / cell);
      for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) { const a = near.get(`${Math.floor(x / cell) + i},${Math.floor(y / cell) + j}`); if (a) for (let k = 0; k < a.length; k += 2) if (Math.hypot(a[k] - x, a[k + 1] - y) < d) return false; }
      return true;
    };
    const clumps: Array<[number, number, number]> = [];
    let got = 0;
    for (let tries = 0; tries < 30000 && got < wantA; tries++) {
      const [x, y] = fr.at((rnd() * 2 - 1) * fr.hu, (rnd() * 2 - 1) * fr.hv), rad = (5 + rnd() * 6) * big;
      if (!pointInRing(room as number[], x, y) || nearestOn(room, x, y)[2] < rad * 0.9 || blocked(x, y, rad + 2) || !offPaths(x, y, rad + 1.5)) continue;
      if (clumps.some((c) => Math.hypot(c[0] - x, c[1] - y) < (c[2] + rad) * 0.85)) continue;
      clumps.push([x, y, rad]);
      const g: number[] = [], p1 = rnd() * 6.28, p2 = rnd() * 6.28;
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, q = rad * (1 + 0.16 * Math.sin(2 * a + p1) + 0.1 * Math.sin(3 * a + p2)); g.push(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      got += Math.abs(ringArea(g));
      made.areas.push({ kind: 'area', props: { cover: r.tree }, geom: round(g) });
    }
  }
  return made;
}

/** Put what was made on the map: ordinary things, in one step. */
export function siteOnMap(world: World, spaceId: string, made: SiteMade, name: string, onto?: (things: NewThing[]) => NewThing[]): CommandResult<string[]> {
  const things = [...made.areas, ...made.lines, ...made.buildings];
  if (!things.length) throw new Error('Nothing would be made there: the place is too small for this, or every part is switched off.');
  return addMany(world, spaceId, onto ? onto(things) : things, `Site: ${name}`);
}
