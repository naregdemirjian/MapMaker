// Fill (D400): an area filled with streets and buildings from a recipe. A recipe is numbers and choices among the
// user's own kinds; a template is a recipe that comes with the app, named by what it is, its numbers measured in
// real cities (`docs/research/city-maps/real/`): a starting point, every number shown and changed. Nothing is on
// the map before Keep; what is made is ordinary things.
import type { World } from '../world-model/world.ts';
import type { CommandResult } from './commands.ts';
import { thingsIn, type NewThing, type Thing } from './flat.ts';
import { addMany } from './flat-stamps.ts';
import { ringsOverlap, pointInRing, ringArea, smoothRoad } from './flat-things.ts';
import { simplify } from './flat-ground.ts';

/** How the buildings stand: wall to wall in rows; each on its lot; round a court; (more with the later templates). */
export type Stand = 'row' | 'lot' | 'court';
export const STANDS: Array<{ id: Stand; name: string; hint: string }> = [
  { id: 'row', name: 'In rows, wall to wall', hint: 'Houses share their side walls and stand in rows along the streets, yards behind' },
  { id: 'lot', name: 'Each on its lot', hint: 'Each house stands free on its own lot, a gap to the next' },
  { id: 'court', name: 'Round a court', hint: 'Buildings wall to wall all round the block, a courtyard inside' },
];
export interface Recipe {
  /** Streets: made or not; a block from street middle to street middle, its short and its long side (m); which way
   * the long side runs (degrees clockwise from north; null: along the area's own length); their kind of line. */
  streets: boolean; short: number; long: number; turn: number | null; street: string;
  /** A street along the outline too (for an area drawn in open land; a block between streets has them already). */
  edge: boolean;
  /** Buildings: made or not; how they stand; their kind. */
  buildings: boolean; stand: Stand; kind: string;
  /** From front to front across a street (m): each front stands half of it from the street's middle. */
  fronts: number;
  /** A building's width along the street and its depth (m); the gap to the next (each on its lot). */
  width: number; depth: number; gap: number;
  /** The big against the small: the footprints of the biggest tenth against the smallest tenth (1: all alike). */
  unequal: number;
  /** Rows: so many houses, then a way through (0: unbroken). Lots left open, per cent. Houses on a block's short ends too. */
  row: number; open: number; ends: boolean;
}
/** The templates so far: three fabrics. `family`: the real places it was measured from (`numbers.json`). */
export const FILL_TEMPLATES: Array<{ id: string; name: string; hint: string; family: string; recipe: Recipe }> = [
  { id: 'rows', name: 'Row houses', family: 'Row houses', hint: 'Narrow houses wall to wall along both sides of long blocks, yards behind (measured in Philadelphia, London, Amsterdam)',
    recipe: { streets: true, short: 58, long: 150, turn: null, street: 'street', edge: false, buildings: true, stand: 'row', kind: 'house', fronts: 13, width: 5.2, depth: 12, gap: 0, unequal: 2, row: 9, open: 6, ends: false } },
  { id: 'lots', name: 'Houses on lots, on a grid', family: 'Houses on lots, grid', hint: 'A house on each lot, set back from the street, on a grid of long blocks (measured in Chicago, Portland, Lakewood, near Paris, Auckland)',
    recipe: { streets: true, short: 82, long: 200, turn: null, street: 'street', edge: false, buildings: true, stand: 'lot', kind: 'house', fronts: 28, width: 10, depth: 13.5, gap: 2, unequal: 4, row: 0, open: 3, ends: true } },
  { id: 'courts', name: 'Blocks round courtyards', family: 'Blocks round courtyards', hint: 'Buildings wall to wall round every block, courtyards inside (measured in Barcelona, Paris, Berlin, Amsterdam, Madrid)',
    recipe: { streets: true, short: 110, long: 140, turn: null, street: 'street', edge: false, buildings: true, stand: 'court', kind: 'house', fronts: 20, width: 15, depth: 18, gap: 0, unequal: 4, row: 0, open: 2, ends: true } },
];
export const fillTemplate = (id: string) => FILL_TEMPLATES.find((t) => t.id === id) ?? FILL_TEMPLATES[0];

/** What a fill made (before Keep): streets, buildings, the blocks between the streets, and what it comes to. */
export interface FillMade { streets: NewThing[]; buildings: NewThing[]; blocks: number[][]; area: number; covered: number; usual: number; /** More buildings than one fill makes: the first so many. */ cut: boolean }
/** The most buildings one fill makes. */
export const FILL_MOST = 200_000;

function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
const RAD = Math.PI / 180;

/** Which way an area runs: the bearing of the long side of the smallest rectangle round it (0 to 180). */
export function lengthOf(outline: readonly number[]): number {
  let best = 0, bestArea = Infinity;
  for (let i = 0; i < outline.length; i += 2) {
    const j = (i + 2) % outline.length, dx = outline[j] - outline[i], dy = outline[j + 1] - outline[i + 1], l = Math.hypot(dx, dy);
    if (l < 1e-6) continue;
    const ux = dx / l, uy = dy / l;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let k = 0; k < outline.length; k += 2) { const u = outline[k] * ux + outline[k + 1] * uy, v = -outline[k] * uy + outline[k + 1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const a = (u1 - u0) * (v1 - v0);
    if (a < bestArea - 1e-6) { bestArea = a; const along = u1 - u0 >= v1 - v0; best = (Math.atan2(along ? ux : -uy, along ? uy : ux) / RAD + 360) % 180; }
  }
  return Math.round(best * 10) / 10;
}

/** A ring cut to one side of a line (kept where `side` ≥ 0). */
function cut(ring: number[], side: (x: number, y: number) => number): number[] {
  const out: number[] = [];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length, ax = ring[i], ay = ring[i + 1], bx = ring[j], by = ring[j + 1], sa = side(ax, ay), sb = side(bx, by);
    if (sa >= 0) out.push(ax, ay);
    if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push(ax + (bx - ax) * t, ay + (by - ay) * t); }
  }
  return out;
}
const distSeg = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); };

/**
 * Fill an area. All in the area's own frame (u along the long side of the blocks, v across), turned back at the
 * end. `streetFree` says of a place whether a street may pass it (a street is cut where it may not), `keepBuilding`
 * of a building's outline whether it may stand there (off water, off what is on the map already). `inset`: the
 * outline lies so far inside the middles of the streets round it (a block clicked on the map lies at their edges).
 */
export function fillArea(outline: readonly number[], r: Recipe, seed: number, o: { inset?: number; streetFree?: (x: number, y: number) => boolean; keepBuilding?: (ring: number[]) => boolean } = {}): FillMade {
  const made: FillMade = { streets: [], buildings: [], blocks: [], area: 0, covered: 0, usual: 0, cut: false };
  if (outline.length < 6) return made;
  const b = (r.turn ?? lengthOf(outline)) * RAD, ux = Math.sin(b), uy = Math.cos(b), vx = uy, vy = -ux;
  // (The outline in the frame, running anticlockwise.)
  let ring: number[] = [];
  for (let i = 0; i < outline.length; i += 2) ring.push(outline[i] * ux + outline[i + 1] * uy, outline[i] * vx + outline[i + 1] * vy);
  let sa = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) sa += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  if (sa < 0) { const g: number[] = []; for (let i = ring.length - 2; i >= 0; i -= 2) g.push(ring[i], ring[i + 1]); ring = g; }
  made.area = Math.abs(sa) / 2;
  const back = (u: number, v: number): [number, number] => [r2(u * ux + v * vx), r2(u * uy + v * vy)];
  let U0 = Infinity, U1 = -Infinity, V0 = Infinity, V1 = -Infinity;
  for (let i = 0; i < ring.length; i += 2) { U0 = Math.min(U0, ring[i]); U1 = Math.max(U1, ring[i]); V0 = Math.min(V0, ring[i + 1]); V1 = Math.max(V1, ring[i + 1]); }
  const long = Math.max(10, r.long), short = Math.max(10, r.short);
  const nu = r.streets ? Math.max(1, Math.round((U1 - U0) / long)) : 1, nv = r.streets ? Math.max(1, Math.round((V1 - V0) / short)) : 1;
  if (nu * nv > 40000) return made;
  const su = (U1 - U0) / nu, sv = (V1 - V0) / nv;
  const rnd = mulberry(seed * 7919 + 13);

  // The streets: every line of the grid but the outermost, the part of it inside the outline.
  if (r.streets) {
    const lines: Array<[number, number, number, number]> = [];
    const across = (fixed: number, alongU: boolean) => {
      // (Where a line of the frame crosses the outline, in pairs: in, out.)
      const hits: number[] = [];
      for (let i = 0; i < ring.length; i += 2) {
        const j = (i + 2) % ring.length, a0 = alongU ? ring[i + 1] : ring[i], a1 = alongU ? ring[j + 1] : ring[j];
        if ((a0 <= fixed) === (a1 <= fixed)) continue;
        const t = (fixed - a0) / (a1 - a0);
        hits.push(alongU ? ring[i] + (ring[j] - ring[i]) * t : ring[i + 1] + (ring[j + 1] - ring[i + 1]) * t);
      }
      hits.sort((p, q) => p - q);
      for (let k = 0; k + 1 < hits.length; k += 2) if (hits[k + 1] - hits[k] > 4) lines.push(alongU ? [hits[k], fixed, hits[k + 1], fixed] : [fixed, hits[k], fixed, hits[k + 1]]);
    };
    for (let j = 1; j < nv; j++) across(V0 + j * sv, true);
    for (let i = 1; i < nu; i++) across(U0 + i * su, false);
    for (const l of lines) {
      if (!o.streetFree) { made.streets.push({ kind: 'road', props: { cls: r.street, straight: true }, geom: [...back(l[0], l[1]), ...back(l[2], l[3])] }); continue; }
      // (Cut where it may not pass: each free stretch of 12 m or more is a street.)
      const L = Math.hypot(l[2] - l[0], l[3] - l[1]), n = Math.max(1, Math.ceil(L / 3));
      let from = -1;
      for (let k = 0; k <= n + 1; k++) {
        const t = k / n, p = k <= n ? back(l[0] + (l[2] - l[0]) * t, l[1] + (l[3] - l[1]) * t) : null;
        const free = !!p && o.streetFree(p[0], p[1]);
        if (free && from < 0) from = k;
        if (!free && from >= 0) {
          const a = from === 0 ? 0 : (from + 0.5) / n, c = k > n ? 1 : (k - 1.5) / n;
          if ((c - a) * L >= 12) made.streets.push({ kind: 'road', props: { cls: r.street, straight: true }, geom: [...back(l[0] + (l[2] - l[0]) * a, l[1] + (l[3] - l[1]) * a), ...back(l[0] + (l[2] - l[0]) * c, l[1] + (l[3] - l[1]) * c)] });
          from = -1;
        }
      }
    }
    if (r.edge) { const g: number[] = []; for (let i = 0; i < ring.length; i += 2) g.push(...back(ring[i], ring[i + 1])); g.push(g[0], g[1]); made.streets.push({ kind: 'road', props: { cls: r.street, straight: true }, geom: g }); }
  }

  // The blocks: each cell of the grid, cut to the outline.
  const blocks: number[][] = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const u0 = U0 + i * su, u1 = u0 + su, v0 = V0 + j * sv, v1 = v0 + sv;
    let p = ring;
    if (nu > 1 || nv > 1) { p = cut(p, (x) => x - u0); p = cut(p, (x) => u1 - x); p = cut(p, (_x, y) => y - v0); p = cut(p, (_x, y) => v1 - y); }
    if (p.length >= 6 && Math.abs(ringArea(p)) > 30) blocks.push(p);
  }
  for (const p of blocks) { const g: number[] = []; for (let i = 0; i < p.length; i += 2) g.push(...back(p[i], p[i + 1])); made.blocks.push(g); }
  if (!r.buildings) return made;

  // The buildings, block by block: along each edge, their fronts half the front-to-front distance from it.
  const half = Math.max(0, r.fronts) / 2, halfOut = Math.max(0.5, half - (o.inset ?? 0)), sig = Math.log(Math.max(1, r.unequal)) / 2.563;
  // (An edge of a block along a street made here lies on that street's middle; one along the outline may lie inside it.)
  const onGrid = (a: number, lo: number, step: number, n: number) => { const k = Math.round((a - lo) / step); return k > 0 && k < n && Math.abs(a - (lo + k * step)) < 0.01; };
  // (A size by lot whose biggest tenth is `unequal` times its smallest: mostly in the width, a little in the depth.)
  const gauss = () => { let s = 0; for (let k = 0; k < 6; k++) s += rnd(); return (s - 3) / Math.sqrt(0.5); };
  const areas: number[] = [];
  for (const p of blocks) {
    const n = p.length / 2, placed: Array<{ ring: number[]; edge: number }> = [];
    const edges: Array<{ k: number; len: number }> = [], eh: number[] = [];
    for (let k = 0; k < n; k++) {
      const a = k * 2, c = ((k + 1) % n) * 2; edges.push({ k, len: Math.hypot(p[c] - p[a], p[c + 1] - p[a + 1]) });
      const inner = r.streets && ((Math.abs(p[a] - p[c]) < 0.01 && onGrid(p[a], U0, su, nu)) || (Math.abs(p[a + 1] - p[c + 1]) < 0.01 && onGrid(p[a + 1], V0, sv, nv)));
      eh.push(inner ? half : halfOut);
    }
    // (Rows and lots: the long edges first, so that the short ends take what is left. Round a court: in order.)
    if (r.stand !== 'court') edges.sort((x, y) => y.len - x.len);
    const inside = (x: number, y: number) => {
      if (!pointInRing(p, x, y)) return false;
      for (let k = 0; k < n; k++) { const a = k * 2, c = ((k + 1) % n) * 2; if (distSeg(x, y, p[a], p[a + 1], p[c], p[c + 1]) < eh[k] - 0.02) return false; }
      return true;
    };
    const depthRow = r.depth * (0.95 + 0.1 * rnd());
    for (const e of edges) {
      const a = e.k * 2, c = ((e.k + 1) % n) * 2, L = e.len, half = eh[e.k];
      if (made.cut || L < half * 2 + r.width) continue;
      const ex = (p[c] - p[a]) / L, ey = (p[c + 1] - p[a + 1]) / L, nx = -ey, ny = ex;
      // (A short end of a block: an edge that runs across, where the recipe leaves the ends open.)
      if (!r.ends && Math.abs(ey) > 0.94 && L < long * 0.75) continue;
      // (From the front line of the edge before to that of the edge after; round a court the corner is the edge before's.)
      const t0 = eh[(e.k + n - 1) % n] + (r.stand === 'court' ? r.depth : 0), t1 = L - eh[(e.k + 1) % n], A = t1 - t0;
      if (A < r.width * 0.8) continue;
      const lot = r.stand === 'lot' ? r.width + Math.max(0.5, r.gap) : r.width;
      const count = Math.max(1, Math.round(A / lot));
      // (Widths by lot, then fitted to the run; rows are broken by a way through every so many houses.)
      const ws: number[] = [];
      // (Lots are near alike, the houses on them unequal; wall to wall the widths are unequal, none a sliver.)
      for (let k = 0; k < count; k++) ws.push(r.stand === 'lot' ? 0.92 + 0.16 * rnd() : Math.max(0.62, Math.min(1.9, Math.exp(gauss() * sig))));
      const ways = r.stand === 'row' && r.row > 0 ? Math.floor((count - 1) / r.row) : 0, WAY = 3;
      const fit = (A - ways * WAY) / ws.reduce((x, y) => x + y, 0);
      let t = t0;
      for (let k = 0; k < count; k++) {
        const slot = ws[k] * fit;
        if (ways && k > 0 && k % r.row === 0) t += WAY;
        // (Each on its lot: a bigger house is wider, as far as its lot lets it, and deeper; a smaller one narrower and shallower.)
        const size = r.stand === 'lot' ? Math.exp(gauss() * sig) : 1;
        const w = r.stand === 'lot' ? Math.min(slot - Math.max(0.5, r.gap), r.width * Math.sqrt(size)) : slot;
        const d = r.stand === 'lot' ? Math.max(r.depth * 0.5, Math.min(r.depth * 2.2, (r.width * r.depth * size) / Math.max(1, w))) : r.stand === 'row' ? depthRow : r.depth;
        const mid = t + slot / 2;
        t += slot;
        if (w < 2 || rnd() * 100 < r.open) continue;
        const cx = p[a] + ex * mid + nx * (half + d / 2), cy = p[a + 1] + ey * mid + ny * (half + d / 2), hw = w / 2, hd = d / 2;
        const q = [cx - ex * hw - nx * hd, cy - ey * hw - ny * hd, cx + ex * hw - nx * hd, cy + ey * hw - ny * hd, cx + ex * hw + nx * hd, cy + ey * hw + ny * hd, cx - ex * hw + nx * hd, cy - ey * hw + ny * hd];
        let ok = true;
        for (let m = 0; m < 8 && ok; m += 2) ok = inside(q[m], q[m + 1]);
        // (Clear of the buildings along the block's other edges; those of its own row stand wall to wall.)
        for (let m = 0; m < placed.length && ok; m++) if (placed[m].edge !== e.k && ringsOverlap(q, placed[m].ring, r.stand === 'court' ? -0.05 : 0.5)) ok = false;
        if (!ok) continue;
        const g: number[] = [];
        for (let m = 0; m < 8; m += 2) g.push(...back(q[m], q[m + 1]));
        if (o.keepBuilding && !o.keepBuilding(g)) continue;
        if (made.buildings.length >= FILL_MOST) { made.cut = true; break; }
        placed.push({ ring: q, edge: e.k });
        made.buildings.push({ kind: 'building', props: { cls: r.kind }, geom: g });
        areas.push(w * d);
      }
    }
  }
  made.covered = areas.reduce((x, y) => x + y, 0);
  areas.sort((x, y) => x - y);
  made.usual = areas.length ? areas[Math.floor(areas.length / 2)] : 0;
  return made;
}

/** A ring with the small steps of its outline taken out (a block found on the map is traced cell by cell). */
export function plainRing(ring: readonly number[], tol: number): number[] {
  if (ring.length <= 8) return ring.slice();
  // (In two halves, from the first point to the one farthest from it and back: a line simplifies between two ends.)
  let far = 0, fd = -1;
  for (let i = 2; i < ring.length; i += 2) { const d = Math.hypot(ring[i] - ring[0], ring[i + 1] - ring[1]); if (d > fd) { fd = d; far = i; } }
  let g = [...simplify(ring.slice(0, far + 2), tol).slice(0, -2), ...simplify([...ring.slice(far), ring[0], ring[1]], tol).slice(0, -2)];
  // (Where the tracing began is no corner: any point in line with its neighbours goes.)
  for (let again = true; again && g.length > 6; ) {
    again = false;
    for (let i = 0; i < g.length && g.length > 6; i += 2) {
      const n = g.length, ax = g[(i - 2 + n) % n], ay = g[(i - 1 + n) % n], bx = g[(i + 2) % n], by = g[(i + 3) % n], l = Math.hypot(bx - ax, by - ay);
      if (l > 1e-6 && Math.abs((g[i] - ax) * (by - ay) - (g[i + 1] - ay) * (bx - ax)) / l < tol) { g = [...g.slice(0, i), ...g.slice(i + 2)]; again = true; break; }
    }
  }
  return g;
}

/**
 * The streets a fill made, their ends carried on to the road they stop short of (within `reach` metres, straight
 * on): a street of a block clicked on the map ends at the edge of the road round it, and belongs on its middle.
 */
export function joinEnds(world: World, spaceId: string, streets: NewThing[], reach: number): NewThing[] {
  if (!streets.length) return streets;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of streets) for (let i = 0; i < s.geom.length; i += 2) { x0 = Math.min(x0, s.geom[i]); x1 = Math.max(x1, s.geom[i]); y0 = Math.min(y0, s.geom[i + 1]); y1 = Math.max(y1, s.geom[i + 1]); }
  const segs: number[] = [];
  for (const t of thingsIn(world, spaceId, [x0 - reach, y0 - reach, x1 + reach, y1 + reach])) {
    if (t.kind !== 'road') continue;
    const g = smoothRoad(t as Thing);
    for (let i = 0; i + 3 < g.length; i += 2) if (Math.max(g[i], g[i + 2]) >= x0 - reach && Math.min(g[i], g[i + 2]) <= x1 + reach && Math.max(g[i + 1], g[i + 3]) >= y0 - reach && Math.min(g[i + 1], g[i + 3]) <= y1 + reach) segs.push(g[i], g[i + 1], g[i + 2], g[i + 3]);
  }
  if (!segs.length) return streets;
  // (From an end, straight on: the nearest crossing with a road's middle.)
  const meet = (ex: number, ey: number, dx: number, dy: number): [number, number] | null => {
    let best = Infinity;
    for (let i = 0; i < segs.length; i += 4) {
      const sx = segs[i + 2] - segs[i], sy = segs[i + 3] - segs[i + 1], den = dx * sy - dy * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((segs[i] - ex) * sy - (segs[i + 1] - ey) * sx) / den, u = ((segs[i] - ex) * dy - (segs[i + 1] - ey) * dx) / den;
      if (t > 0.05 && t <= reach && u >= 0 && u <= 1 && t < best) best = t;
    }
    return best < Infinity ? [r2(ex + dx * best), r2(ey + dy * best)] : null;
  };
  return streets.map((s) => {
    if (s.geom.length !== 4) return s;
    const [ax, ay, bx, by] = s.geom, L = Math.hypot(bx - ax, by - ay);
    if (L < 1e-6) return s;
    const dx = (bx - ax) / L, dy = (by - ay) / L, a = meet(ax, ay, -dx, -dy), b = meet(bx, by, dx, dy);
    return a || b ? { ...s, geom: [...(a ?? [ax, ay]), ...(b ?? [bx, by])] } : s;
  });
}

/** Put what a fill made on the map: one step. */
export function fillOnMap(world: World, spaceId: string, made: FillMade, name: string, onto?: (things: NewThing[]) => NewThing[]): CommandResult<string[]> {
  const things = [...made.streets, ...made.buildings];
  if (!things.length) throw new Error('Nothing would be made there: the area is too small for this recipe, or everything in it is taken.');
  return addMany(world, spaceId, onto ? onto(things) : things, `Fill with ${name}`);
}
