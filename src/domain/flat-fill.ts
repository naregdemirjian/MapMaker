// Fill (D400): an area filled with streets and buildings from a recipe. A recipe is numbers and choices among the
// user's own kinds; a template is a recipe that comes with the app, named by what it is, its numbers measured in
// real cities (`docs/research/city-maps/real/`): a starting point, every number shown and changed. Nothing is on
// the map before Keep; what is made is ordinary things.
import { newId, type World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { thingsIn, removeThings, addThings, type NewThing, type Thing } from './flat.ts';
import { addMany } from './flat-stamps.ts';
import { ringsOverlap, pointInRing, ringArea, smoothRoad } from './flat-things.ts';
import { walledFill } from './flat-walled.ts';
import { simplify } from './flat-ground.ts';
import { townNumbersFrom, type TownNumbers } from './flat-town.ts';

/** How the buildings stand: wall to wall in rows; each on its lot; round a court; (more with the later templates). */
export type Stand = 'row' | 'lot' | 'court' | 'free';
export const STANDS: Array<{ id: Stand; name: string; hint: string }> = [
  { id: 'row', name: 'In rows, wall to wall', hint: 'Houses share their side walls and stand in rows along the streets, yards behind' },
  { id: 'lot', name: 'Each on its lot', hint: 'Each house stands free on its own lot, a gap to the next' },
  { id: 'court', name: 'Round a court', hint: 'Buildings wall to wall all round the block, a courtyard inside' },
  { id: 'free', name: 'Free, in open ground', hint: 'Buildings stand free inside the block, placed by lot along it or across it, until so much of its ground is built on' },
];
export interface Recipe {
  /** Streets: made or not; a block from street middle to street middle, its short and its long side (m); which way
   * the long side runs (degrees clockwise from north; null: along the area's own length); their kind of line. */
  streets: boolean; short: number; long: number; turn: number | null; street: string;
  /** Streets bent by lot: each crossing moved by up to so many per cent of a third of its block (0: straight). */
  bent?: number;
  /** Streets that end (closes): so many stretches in a hundred of the streets along the blocks' long sides stop short
   * of the street they would meet, at one of their ends by lot; a house stands across the end where houses stand on
   * the blocks' short ends (0 or absent: every street runs through). */
  closes?: number;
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
  /** Off square by lot, by up to so many degrees (0: square): each on its lot, the house is turned off the street; wall to wall, the side walls of a side of a block lean. */
  askew?: number;
  /** Free in open ground: so much of a block's ground is built on (per cent); so many buildings in a hundred stand against another. */
  cover?: number; joined?: number;
  /** Free in open ground: so many buildings in a hundred stand with their front on a street's front line, the rest inside the block. */
  onFront?: number;
  /** A wall round it (D410): a line of this kind along the outline, the fill a little inside it (absent: none). */
  wall?: string;
  /** Gates in the wall: so many, at streets' ends, spread round it; or where the user clicked (each so far round the outline, 0 to 1). */
  gates?: number; gateAt?: number[];
  /** A square: the block nearest the middle is left open, paved. */
  square?: boolean;
}
/** The templates so far: eight fabrics. `family`: the real places it was measured from (`numbers.json`). */
export const FILL_TEMPLATES: Array<{ id: string; name: string; hint: string; family: string; recipe: Recipe }> = [
  { id: 'rows', name: 'Row houses', family: 'Row houses', hint: 'Narrow houses wall to wall along both sides of long blocks, yards behind (measured in Philadelphia, London, Amsterdam)',
    recipe: { streets: true, short: 58, long: 150, turn: null, street: 'street', edge: false, buildings: true, stand: 'row', kind: 'house', fronts: 13, width: 5.2, depth: 12, gap: 0, unequal: 2, row: 9, open: 6, ends: false } },
  { id: 'lots', name: 'Houses on lots, on a grid', family: 'Houses on lots, grid', hint: 'A house on each lot, set back from the street, on a grid of long blocks (measured in Chicago, Portland, Lakewood, near Paris, Auckland)',
    recipe: { streets: true, short: 82, long: 200, turn: null, street: 'street', edge: false, buildings: true, stand: 'lot', kind: 'house', fronts: 28, width: 10, depth: 13.5, gap: 2, unequal: 4, row: 0, open: 3, ends: true } },
  { id: 'closes', name: 'Houses on lots, in closes', family: 'Houses on lots, closes', hint: 'Bigger houses on bigger lots, a little off their streets; many streets end short of the next, a house across the end (measured in Santa Clarita and Auckland)',
    recipe: { streets: true, short: 85, long: 238, turn: null, street: 'street', edge: false, bent: 15, closes: 30, buildings: true, stand: 'lot', kind: 'house', fronts: 30, width: 14, depth: 17.5, gap: 5, unequal: 3, row: 0, open: 11, ends: true, askew: 12 } },
  { id: 'courts', name: 'Blocks round courtyards', family: 'Blocks round courtyards', hint: 'Buildings wall to wall round every block, courtyards inside (measured in Barcelona, Paris, Berlin, Amsterdam, Madrid)',
    recipe: { streets: true, short: 110, long: 140, turn: null, street: 'street', edge: false, buildings: true, stand: 'court', kind: 'house', fronts: 20, width: 15, depth: 18, gap: 0, unequal: 4, row: 0, open: 2, ends: true } },
  { id: 'towers', name: 'Towers on a grid', family: 'Towers on a grid', hint: 'Big buildings wall to wall, very unequal, filling the blocks of a grid (measured in New York, Chicago, Hong Kong)',
    recipe: { streets: true, short: 80, long: 190, turn: null, street: 'road', edge: false, buildings: true, stand: 'row', kind: 'hall', fronts: 20, width: 22, depth: 25, gap: 0, unequal: 24, row: 0, open: 8, ends: true } },
  { id: 'old', name: 'Old centre', family: 'Old centre', hint: 'Small blocks between narrow bent streets, built up wall to wall, very unequal (measured in Amsterdam and Rome)',
    recipe: { streets: true, short: 62, long: 130, turn: null, street: 'lane', edge: false, bent: 60, buildings: true, stand: 'court', kind: 'house', fronts: 8, width: 10, depth: 22, gap: 0, unequal: 20, row: 0, open: 2, ends: true, askew: 14 } },
  { id: 'walled', name: 'Old town inside a wall', family: 'Old town inside a wall', hint: 'A wall where you draw it, gates, a lane inside the wall, small blocks between narrow bent lanes built up wall to wall, a square in the middle (measured in 15 walled towns, among them Lucca, Siena, York, Tallinn, Dubrovnik, Pingyao, Khiva)',
    recipe: { streets: true, short: 63, long: 101, turn: null, street: 'lane', edge: true, bent: 50, closes: 15, buildings: true, stand: 'court', kind: 'house', fronts: 11, width: 12, depth: 15.5, gap: 0, unequal: 8, row: 0, open: 4, ends: true, askew: 14, wall: 'wall', gates: 5, square: true } },
  { id: 'lanes', name: 'Small houses on narrow lanes', family: 'Small houses, narrow lanes', hint: 'Small houses close together, each a little off the lane it stands on (measured in Tokyo and Nairobi)',
    recipe: { streets: true, short: 54, long: 95, turn: null, street: 'lane', edge: false, buildings: true, stand: 'lot', kind: 'house', fronts: 10, width: 7.4, depth: 10.5, gap: 0.6, unequal: 7, row: 0, open: 3, ends: true, askew: 14 } },
  { id: 'slabs', name: 'Slabs and towers in open ground', family: 'Slabs and towers in open ground', hint: 'Long slabs and towers standing free in open ground, along their block or across it, some joined end to end (measured in New York, Brasília, Berlin, Singapore, Moscow)',
    recipe: { streets: true, short: 95, long: 240, turn: null, street: 'street', edge: false, buildings: true, stand: 'free', kind: 'house', fronts: 30, width: 60, depth: 13, gap: 12, unequal: 20, row: 0, open: 0, ends: true, askew: 12, cover: 17, joined: 20 } },
];
export const fillTemplate = (id: string) => FILL_TEMPLATES.find((t) => t.id === id) ?? FILL_TEMPLATES[0];

/** What a fill made (before Keep): streets, buildings, the blocks between the streets, and what it comes to. */
export interface FillMade { streets: NewThing[]; buildings: NewThing[]; /** A wall's lines, a square's area, where the gates are (x, y, …): D410. */ walls?: NewThing[]; areas?: NewThing[]; gates?: number[]; blocks: number[][]; area: number; covered: number; usual: number; /** More buildings than one fill makes: the first so many. */ cut: boolean; /** (D8031) Built on the land by the town builder: what it came to, in words. */ said?: string }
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
export function fillArea(outline: readonly number[], r: Recipe, seed: number, o: { inset?: number; streetFree?: (x: number, y: number) => boolean; keepBuilding?: (ring: number[]) => boolean; /** The fill alone, without its wall and square (as `walledFill` asks for it). */ plain?: boolean } = {}): FillMade {
  if ((r.wall || r.square) && !o.plain) return walledFill(fillArea as never, outline, r, seed, o);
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
  const rnd = mulberry(seed * 7919 + 13), rndG = mulberry(seed * 104729 + 7);
  // The crossings of the grid; bent by lot, each inner one is moved by up to a third of its block.
  const bent = Math.max(0, Math.min(100, r.bent ?? 0)) / 100;
  const NU: number[] = [], NV: number[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const inner = i > 0 && i < nu && j > 0 && j < nv;
    NU.push(U0 + i * su + (inner ? (rndG() * 2 - 1) * bent * 0.33 * su : 0)); NV.push(V0 + j * sv + (inner ? (rndG() * 2 - 1) * bent * 0.33 * sv : 0));
  }
  const at = (i: number, j: number) => i * (nv + 1) + j;

  // The streets: every line of the grid but the outermost, the parts of it inside the outline.
  const rndC = mulberry(seed * 15485863 + 3), half0c = Math.max(0, r.fronts) / 2, endHouses: number[][] = [];
  if (r.streets) {
    const street = (g: number[]) => { if (g.length >= 4) made.streets.push({ kind: 'road', props: { cls: r.street, straight: true }, geom: g }); };
    // (A line of the frame as a street or several: cut where it may not pass, each free stretch of 12 m or more kept.)
    const lay = (p: number[]) => {
      // (Points in line with their neighbours go: a straight street is two points.)
      const q: number[] = [];
      for (let i = 0; i < p.length; i += 2) {
        if (i > 0 && i < p.length - 2) { const ax = q[q.length - 2], ay = q[q.length - 1], bx = p[i + 2], by = p[i + 3], l = Math.hypot(bx - ax, by - ay); if (l > 1e-6 && Math.abs((p[i] - ax) * (by - ay) - (p[i + 1] - ay) * (bx - ax)) / l < 0.01) continue; }
        q.push(p[i], p[i + 1]);
      }
      const world = (g: number[]) => { const w: number[] = []; for (let i = 0; i < g.length; i += 2) w.push(...back(g[i], g[i + 1])); return w; };
      if (!o.streetFree) { street(world(q)); return; }
      let run: number[] | null = null, len = 0, last: [number, number] | null = null;
      const end = () => { if (run && last) { run.push(last[0], last[1]); if (len >= 12) street(world(run)); } run = null; len = 0; };
      for (let i = 0; i + 3 < q.length; i += 2) {
        const L = Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1]), n = Math.max(1, Math.ceil(L / 3));
        for (let k = i ? 1 : 0; k <= n; k++) {
          const x = q[i] + ((q[i + 2] - q[i]) * k) / n, y = q[i + 1] + ((q[i + 3] - q[i + 1]) * k) / n, w = back(x, y);
          if (o.streetFree(w[0], w[1])) {
            if (!run) run = [x, y]; else { len += Math.hypot(x - last![0], y - last![1]); if (k === n && i + 4 < q.length) run.push(x, y); }
            last = [x, y];
          } else end();
        }
      }
      if (run && last && run.length >= 2) { if (Math.hypot(last[0] - run[run.length - 2], last[1] - run[run.length - 1]) < 1e-6) run.length -= 2; end(); }
    };
    // (A line through the crossings, the parts of it inside the outline.)
    const through = (pts: number[]) => {
      let piece: number[] = [];
      const flush = () => { if (piece.length >= 4) { let l = 0; for (let i = 0; i + 3 < piece.length; i += 2) l += Math.hypot(piece[i + 2] - piece[i], piece[i + 3] - piece[i + 1]); if (l > 4) lay(piece); } piece = []; };
      for (let s = 0; s + 3 < pts.length; s += 2) {
        const ax = pts[s], ay = pts[s + 1], dx = pts[s + 2] - ax, dy = pts[s + 3] - ay, ts = [0, 1];
        for (let i = 0; i < ring.length; i += 2) {
          const j = (i + 2) % ring.length, ex = ring[j] - ring[i], ey = ring[j + 1] - ring[i + 1], den = dx * ey - dy * ex;
          if (Math.abs(den) < 1e-12) continue;
          const t = ((ring[i] - ax) * ey - (ring[i + 1] - ay) * ex) / den, w = ((ring[i] - ax) * dy - (ring[i + 1] - ay) * dx) / den;
          if (t > 0 && t < 1 && w >= 0 && w <= 1) ts.push(t);
        }
        ts.sort((p, q) => p - q);
        for (let k = 0; k + 1 < ts.length; k++) {
          if (ts[k + 1] - ts[k] < 1e-9) continue;
          const m = (ts[k] + ts[k + 1]) / 2;
          if (!pointInRing(ring, ax + dx * m, ay + dy * m)) { flush(); continue; }
          if (!piece.length) piece.push(ax + dx * ts[k], ay + dy * ts[k]);
          piece.push(ax + dx * ts[k + 1], ay + dy * ts[k + 1]);
          if (ts[k + 1] < 1) flush();
        }
      }
      flush();
    };
    const closes = Math.max(0, Math.min(100, r.closes ?? 0)) / 100;
    for (let j = 1; j < nv; j++) {
      const p: number[] = [];
      for (let i = 0; i <= nu; i++) p.push(NU[at(i, j)], NV[at(i, j)]);
      if (!closes) { through(p); continue; }
      // Closes: a stretch from one crossing to the next may stop short of one of the two (never of both); the house
      // across its end stands in the row of the street it does not reach.
      const hw = Math.min(r.width, r.fronts - 2 * Math.max(1, r.gap)), hd = Math.max(2, r.depth);
      /** The end of a close at the crossing `ci`, the close leaving it along (dx, dy): the house across it, its front
       * half the fronts from the cross street as that bends, and how far from the crossing the street stops (the
       * house's back half the fronts from its end). At the outline there is no house. */
      const endAt = (ci: number, dx: number, dy: number): number => {
        if (ci <= 0 || ci >= nu) return 2 * half0c + hd;
        const cx = NU[at(ci, j)], cy = NV[at(ci, j)], nx = -dy, ny = dx;
        const off = (x: number, y: number) => Math.min(distSeg(x, y, NU[at(ci, j - 1)], NV[at(ci, j - 1)], cx, cy), distSeg(x, y, cx, cy, NU[at(ci, j + 1)], NV[at(ci, j + 1)]));
        let front = half0c;
        for (let pass = 0; pass < 4; pass++) {
          const fx = cx + dx * front, fy = cy + dy * front, lack = half0c - Math.min(off(fx - (nx * hw) / 2, fy - (ny * hw) / 2), off(fx + (nx * hw) / 2, fy + (ny * hw) / 2));
          if (lack <= 0.01) break;
          front += lack * 1.1 + 0.02;
        }
        const fx = cx + dx * front, fy = cy + dy * front, ex = fx + dx * hd, ey = fy + dy * hd;
        if (hw >= 2) endHouses.push([fx - (nx * hw) / 2, fy - (ny * hw) / 2, fx + (nx * hw) / 2, fy + (ny * hw) / 2, ex + (nx * hw) / 2, ey + (ny * hw) / 2, ex - (nx * hw) / 2, ey - (ny * hw) / 2]);
        return front + hd + half0c;
      };
      let run: number[] = [p[0], p[1]];
      for (let i = 0; i < nu; i++) {
        const ax = p[i * 2], ay = p[i * 2 + 1], bx = p[i * 2 + 2], by = p[i * 2 + 3], len = Math.hypot(bx - ax, by - ay);
        const shut = len > 3 * (2 * half0c + hd) && rndC() < closes ? (rndC() < 0.5 ? 'a' : 'b') : '';
        if (!shut) { run.push(bx, by); continue; }
        const dx = (bx - ax) / len, dy = (by - ay) / len;
        if (shut === 'a') { const stop = endAt(i, dx, dy); if (run.length >= 4) through(run); run = [ax + dx * stop, ay + dy * stop, bx, by]; } else { const stop = endAt(i + 1, -dx, -dy); run.push(bx - dx * stop, by - dy * stop); through(run); run = [bx, by]; }
      }
      if (run.length >= 4) through(run);
    }
    for (let i = 1; i < nu; i++) { const p: number[] = []; for (let j = 0; j <= nv; j++) p.push(NU[at(i, j)], NV[at(i, j)]); through(p); }
    if (r.edge) { const g: number[] = []; for (let i = 0; i < ring.length; i += 2) g.push(...back(ring[i], ring[i + 1])); g.push(g[0], g[1]); made.streets.push({ kind: 'road', props: { cls: r.street, straight: true }, geom: g }); }
  }

  // The blocks: each cell of the grid, cut to the outline; `inner`: its sides that lie on a street made here.
  const blocks: Array<{ p: number[]; inner: boolean[] }> = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], lines: Array<[number, number, number, number, boolean]> = [];
    for (let k = 0; k < 4; k++) lines.push([NU[c[k]], NV[c[k]], NU[c[(k + 1) % 4]], NV[c[(k + 1) % 4]], r.streets && (k === 0 ? j > 0 : k === 1 ? i + 1 < nu : k === 2 ? j + 1 < nv : i > 0)]);
    let p = ring;
    if (nu > 1 || nv > 1) for (const l of lines) { p = cut(p, (x, y) => (l[2] - l[0]) * (y - l[1]) - (l[3] - l[1]) * (x - l[0])); if (p.length < 6) break; }
    if (p.length < 6 || Math.abs(ringArea(p)) <= 30) continue;
    const inner: boolean[] = [], n = p.length / 2;
    const on = (x: number, y: number, l: [number, number, number, number, boolean]) => Math.abs((l[2] - l[0]) * (y - l[1]) - (l[3] - l[1]) * (x - l[0])) / (Math.hypot(l[2] - l[0], l[3] - l[1]) || 1) < 0.02;
    for (let k = 0; k < n; k++) { const a = k * 2, e = ((k + 1) % n) * 2; inner.push(lines.some((l) => l[4] && on(p[a], p[a + 1], l) && on(p[e], p[e + 1], l))); }
    blocks.push({ p, inner });
  }
  for (const { p } of blocks) { const g: number[] = []; for (let i = 0; i < p.length; i += 2) g.push(...back(p[i], p[i + 1])); made.blocks.push(g); }
  if (!r.buildings) return made;

  // The buildings, block by block: along each side, their fronts half the front-to-front distance from a street's
  // middle (a side along the outline may lie inside that already).
  const half0 = Math.max(0, r.fronts) / 2, halfOut = Math.max(0.5, half0 - (o.inset ?? 0)), sig = Math.log(Math.max(1, r.unequal)) / 2.563;
  const askew = Math.max(0, Math.min(45, r.askew ?? 0)) * RAD;
  const gauss = () => { let s = 0; for (let k = 0; k < 6; k++) s += rnd(); return (s - 3) / Math.sqrt(0.5); };
  const areas: number[] = [];
  for (const { p, inner } of blocks) {
    const n = p.length / 2, placed: Array<{ ring: number[]; edge: number }> = [];
    const edges: Array<{ k: number; len: number }> = [], eh: number[] = [];
    for (let k = 0; k < n; k++) { const a = k * 2, c = ((k + 1) % n) * 2; edges.push({ k, len: Math.hypot(p[c] - p[a], p[c + 1] - p[a + 1]) }); eh.push(inner[k] ? half0 : halfOut); }
    // (Rows and lots: the long sides first, so that the short ends take what is left. Round a court: in order.)
    if (r.stand !== 'court') edges.sort((x, y) => y.len - x.len);
    const inside = (x: number, y: number) => {
      if (!pointInRing(p, x, y)) return false;
      for (let k = 0; k < n; k++) { const a = k * 2, c = ((k + 1) % n) * 2; if (distSeg(x, y, p[a], p[a + 1], p[c], p[c + 1]) < eh[k] - 0.02) return false; }
      return true;
    };
    if (r.stand === 'free') {
      // Free in open ground: sizes drawn until the block's share is reached, the biggest placed first, each by lot
      // along the block or across it, off the streets by the fronts and off the others by the gap; some against another.
      const blockArea = Math.abs(ringArea(p)), target = (blockArea * Math.max(0, Math.min(90, r.cover ?? 20))) / 100, unit = Math.max(4, r.width * r.depth);
      const lead = edges[0], la = lead.k * 2, lc = ((lead.k + 1) % n) * 2, bx = (p[lc] - p[la]) / lead.len, by = (p[lc + 1] - p[la + 1]) / lead.len;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
      const want: number[] = [];
      for (let sum = 0; sum < target && want.length < 500; ) { const a = Math.min(blockArea * 0.4, target - sum + unit * 0.2, unit * Math.max(0.08, Math.min(9, Math.exp(gauss() * sig)))); want.push(a); sum += a; }
      want.sort((x, y) => y - x);
      // (One that stands against another makes two that do, but not every one drawn finds room against another.)
      const gap = Math.max(0.5, r.gap), joined = Math.max(0, Math.min(100, r.joined ?? 0)) * 0.75, onFront = Math.max(0, Math.min(100, r.onFront ?? 0));
      let all = 0;
      for (const e of edges) all += e.len;
      const free: Array<{ ring: number[]; cx: number; cy: number; fx: number; fy: number; hw: number; hd: number }> = [];
      for (const area of want) {
        if (made.cut) break;
        const against = free.length > 0 && rnd() * 100 < joined, front = !against && rnd() * 100 < onFront;
        for (let tries = 0; tries < 160; tries++) {
          const k = Math.sqrt(area / unit) * (tries < 110 ? 1 : 0.8), hw = (r.width * k) / 2, hd = (r.depth * k) / 2;
          const host = against && tries < 60 ? free[Math.floor(rnd() * free.length)] : null;
          let fx: number, fy: number, cx: number, cy: number;
          if (host) {
            // (Against another: on in line with it, a little to one side, or square to it at its end.)
            const end = rnd() < 0.5 ? 1 : -1, square = rnd() < 0.5;
            fx = square ? -host.fy : host.fx; fy = square ? host.fx : host.fy;
            const along = host.hw + (square ? hd : hw), side = (rnd() * 2 - 1) * Math.max(0, (square ? hw : hd) - host.hd) + (square ? 0 : (rnd() * 2 - 1) * Math.min(hd, host.hd) * 0.6);
            cx = host.cx + host.fx * end * along - host.fy * side; cy = host.cy + host.fy * end * along + host.fx * side;
          } else if (front && tries < 60) {
            // (On a street's front line: along a side of the block drawn by its length, its wide side to the street.)
            let pick = rnd() * all, e = edges[0];
            for (const x of edges) { if (pick < x.len) { e = x; break; } pick -= x.len; }
            const a = e.k * 2, c = ((e.k + 1) % n) * 2, ex = (p[c] - p[a]) / e.len, ey = (p[c + 1] - p[a + 1]) / e.len, t = eh[(e.k + n - 1) % n] + hw + rnd() * Math.max(0, e.len - eh[(e.k + n - 1) % n] - eh[(e.k + 1) % n] - 2 * hw);
            fx = ex; fy = ey;
            cx = p[a] + ex * t - ey * (eh[e.k] + hd + 0.01); cy = p[a + 1] + ey * t + ex * (eh[e.k] + hd + 0.01);
          } else {
            const across = rnd() < 0.5, turn = (rnd() * 2 - 1) * askew, ct = Math.cos(turn), st = Math.sin(turn), ax = across ? -by : bx, ay = across ? bx : by;
            fx = ax * ct - ay * st; fy = ax * st + ay * ct;
            cx = x0 + rnd() * (x1 - x0); cy = y0 + rnd() * (y1 - y0);
          }
          const gx = -fy, gy = fx;
          const q = [cx - fx * hw - gx * hd, cy - fy * hw - gy * hd, cx + fx * hw - gx * hd, cy + fy * hw - gy * hd, cx + fx * hw + gx * hd, cy + fy * hw + gy * hd, cx - fx * hw + gx * hd, cy - fy * hw + gy * hd];
          let ok = inside(cx, cy);
          for (let m = 0; m < 8 && ok; m += 2) ok = inside(q[m], q[m + 1]) && inside((q[m] + q[(m + 2) % 8]) / 2, (q[m + 1] + q[(m + 3) % 8]) / 2);
          for (let m = 0; m < free.length && ok; m++) if (ringsOverlap(q, free[m].ring, free[m] === host ? -0.05 : gap)) ok = false;
          if (!ok) continue;
          const g: number[] = [];
          for (let m = 0; m < 8; m += 2) g.push(...back(q[m], q[m + 1]));
          if (o.keepBuilding && !o.keepBuilding(g)) continue;
          if (made.buildings.length >= FILL_MOST) { made.cut = true; break; }
          free.push({ ring: q, cx, cy, fx, fy, hw, hd });
          made.buildings.push({ kind: 'building', props: { cls: r.kind }, geom: g });
          areas.push(4 * hw * hd);
          break;
        }
      }
      continue;
    }
    const depthRow = r.depth * (0.95 + 0.1 * rnd());
    // (Wall to wall, off square: the side walls of a block lean alike, by lot, as lots laid out askew of their streets.)
    const lean = r.stand !== 'lot' && askew ? Math.tan((rnd() * 2 - 1) * askew) : 0;
    for (const e of edges) {
      const a = e.k * 2, c = ((e.k + 1) % n) * 2, L = e.len, half = eh[e.k];
      if (made.cut || L < half * 2 + r.width) continue;
      const ex = (p[c] - p[a]) / L, ey = (p[c + 1] - p[a + 1]) / L, nx = -ey, ny = ex;
      // (A short end of a block: a side that runs across, where the recipe leaves the ends open.)
      if (!r.ends && Math.abs(ey) > 0.94 && L < long * 0.75) continue;
      // (From the front line of the side before to that of the side after; round a court the corner is the side before's.)
      // (Leaning walls: the run is shorter by what the lean takes at its ends.)
      const t0 = eh[(e.k + n - 1) % n] + (r.stand === 'court' ? r.depth : 0) + Math.max(0, -lean) * r.depth, t1 = L - eh[(e.k + 1) % n] - Math.max(0, lean) * r.depth, A = t1 - t0;
      if (A < r.width * 0.8) continue;
      const gap = Math.max(0.5, r.gap), lot = r.stand === 'lot' ? r.width + gap : r.width;
      const count = Math.max(1, Math.round(A / lot));
      // (Wall to wall the widths are unequal, none a sliver. Each on its lot: the houses are unequal, and a bigger
      // house has a somewhat wider lot.)
      const ws: number[] = [], sizes: number[] = [];
      for (let k = 0; k < count; k++) {
        const g = gauss();
        sizes.push(Math.exp(g * sig));
        ws.push(r.stand === 'lot' ? Math.max(0.55, Math.min(2.2, Math.exp(g * sig * 0.4))) : Math.max(Math.max(0.5, Math.exp(-1.8 * sig)), Math.min(Math.exp(2.4 * sig), sizes[k])));
      }
      const ways = r.stand === 'row' && r.row > 0 ? Math.floor((count - 1) / r.row) : 0, WAY = 3;
      const fit = (A - ways * WAY) / ws.reduce((x, y) => x + y, 0);
      let t = t0;
      for (let k = 0; k < count; k++) {
        const slot = ws[k] * fit;
        if (ways && k > 0 && k % r.row === 0) t += WAY;
        // (Each on its lot: a bigger house is wider, as far as its lot lets it, and deeper; a smaller one narrower
        // and shallower. Turned off the street by lot, it is narrower by what its turn takes, and as much deeper.)
        const size = r.stand === 'lot' ? sizes[k] : 1, turn = r.stand === 'lot' && askew ? (rnd() * 2 - 1) * askew : 0;
        let w = r.stand === 'lot' ? Math.min(slot - gap, r.width * Math.sqrt(size)) : slot;
        let d = r.stand === 'lot' ? Math.max(r.depth * 0.5, Math.min(r.depth * 2.2, (r.width * r.depth * size) / Math.max(1, w))) : r.stand === 'row' ? depthRow : r.depth;
        // (A house much narrower than usual, on a narrow lot, is no deeper than two and a half times its width: no
        // sliver running back from the street.)
        if (r.stand === 'lot' && w < r.width * 0.6) d = Math.min(d, Math.max(r.depth * 0.5, w * 2.5));
        if (turn) { const ct = Math.cos(turn), st = Math.abs(Math.sin(turn)), fits = (slot - gap - d * st) / ct; if (fits < w && fits >= 2) { d = Math.min(r.depth * 2.2, (w * d) / fits); w = fits; } }
        if (r.stand === 'lot' && w < r.width * 0.6) d = Math.min(d, Math.max(r.depth * 0.5, w * 2.5));
        const mid = t + slot / 2;
        t += slot;
        if (w < 2 || rnd() * 100 < r.open) continue;
        // (Its four corners round its middle; turned, it stands back until its foremost corner is on the front line.
        // Clear of the buildings along the block's other sides; those of its own row stand wall to wall. A house on
        // its lot that finds no room is tried twice more, smaller.)
        let q: number[] = [], ok = false;
        // (Made shallower it is made narrower too, so that no house becomes a sliver along its street.)
        for (let tries = r.stand === 'lot' ? 3 : 1; tries > 0 && !ok; tries--, d *= 0.72, w = Math.min(w * 0.92, d * 2.2)) {
          const ct = Math.cos(turn), st = Math.sin(turn), hw = w / 2, hd = d / 2, fore = Math.abs(st) * hw + ct * hd;
          const cx = p[a] + ex * mid + nx * (half + fore), cy = p[a + 1] + ey * mid + ny * (half + fore);
          const fx = ex * ct + nx * st, fy = ey * ct + ny * st, gx = -ex * st + nx * ct, gy = -ey * st + ny * ct;
          q = [cx - fx * hw - gx * hd, cy - fy * hw - gy * hd, cx + fx * hw - gx * hd, cy + fy * hw - gy * hd, cx + fx * hw + gx * hd, cy + fy * hw + gy * hd, cx - fx * hw + gx * hd, cy - fy * hw + gy * hd];
          if (lean) for (const m of [4, 6]) { q[m] += ex * d * lean; q[m + 1] += ey * d * lean; }
          ok = true;
          for (let m = 0; m < 8 && ok; m += 2) ok = inside(q[m], q[m + 1]);
          for (let m = 0; m < placed.length && ok; m++) if ((placed[m].edge !== e.k || turn) && ringsOverlap(q, placed[m].ring, r.stand === 'court' ? -0.05 : placed[m].edge === e.k ? 0.1 : 0.5)) ok = false;
          if (ok) areas.push(w * d);
        }
        if (!ok) continue;
        const g: number[] = [];
        for (let m = 0; m < 8; m += 2) g.push(...back(q[m], q[m + 1]));
        if (o.keepBuilding && !o.keepBuilding(g)) { areas.pop(); continue; }
        if (made.buildings.length >= FILL_MOST) { areas.pop(); made.cut = true; break; }
        placed.push({ ring: q, edge: e.k });
        made.buildings.push({ kind: 'building', props: { cls: r.kind }, geom: g });
      }
    }
  }
  // The houses across the ends of closes: in the row of the street the close does not reach, facing it.
  if (r.ends && (r.stand === 'lot' || r.stand === 'row')) for (const q of endHouses) {
    if (made.buildings.length >= FILL_MOST) continue;
    let ok = true;
    for (let m = 0; m < 8 && ok; m += 2) ok = pointInRing(ring, q[m], q[m + 1]);
    if (!ok) continue;
    const g: number[] = [];
    for (let m = 0; m < 8; m += 2) g.push(...back(q[m], q[m + 1]));
    if (o.keepBuilding && !o.keepBuilding(g)) continue;
    areas.push(Math.abs(ringArea(q)));
    made.buildings.push({ kind: 'building', props: { cls: r.kind }, geom: g });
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
export function joinEnds(world: World, spaceId: string, streets: NewThing[], reach: number, not?: (t: Thing) => boolean): NewThing[] {
  if (!streets.length) return streets;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of streets) for (let i = 0; i < s.geom.length; i += 2) { x0 = Math.min(x0, s.geom[i]); x1 = Math.max(x1, s.geom[i]); y0 = Math.min(y0, s.geom[i + 1]); y1 = Math.max(y1, s.geom[i + 1]); }
  const segs: number[] = [];
  for (const t of thingsIn(world, spaceId, [x0 - reach, y0 - reach, x1 + reach, y1 + reach])) {
    if (t.kind !== 'road' || not?.(t)) continue;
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
    const g = s.geom, n = g.length;
    if (n < 4) return s;
    // (Each end straight on from its last stretch.)
    const end = (x: number, y: number, px: number, py: number) => { const l = Math.hypot(x - px, y - py); return l < 1e-6 ? null : meet(x, y, (x - px) / l, (y - py) / l); };
    const a = end(g[0], g[1], g[2], g[3]), b = end(g[n - 2], g[n - 1], g[n - 4], g[n - 3]);
    return a || b ? { ...s, geom: [...(a ?? [g[0], g[1]]), ...g.slice(2, n - 2), ...(b ?? [g[n - 2], g[n - 1]])] } : s;
  });
}

/** Put what a fill made on the map: one step. */
export function fillOnMap(world: World, spaceId: string, made: FillMade, name: string, onto?: (things: NewThing[]) => NewThing[], remember?: Omit<Filled, 'id' | 'name' | 'n'>): CommandResult<string[]> {
  let things = [...(made.areas ?? []), ...made.streets, ...(made.walls ?? []), ...made.buildings];
  if (!things.length) throw new Error('Nothing would be made there: the area is too small for this recipe, or everything in it is taken.');
  if (!remember) return addMany(world, spaceId, onto ? onto(things) : things, `Fill with ${name}`);
  // Remembered (D407): its things carry its id, and how it was made is kept beside the map.
  const id = newId('fl'), n = fillsOf(world, spaceId).reduce((m, f) => Math.max(m, f.n), 0) + 1;
  // (The same settings stay the same object: things kept by the square kilometre write them once.)
  const marked = new Map<unknown, Record<string, unknown>>();
  things = things.map((t) => { let p = marked.get(t.props); if (!p) marked.set(t.props, (p = { ...t.props, fill: id })); return { ...t, props: p }; });
  // (D8031) A part built on the land is kept by the square kilometre whatever its size, as the town builder's later steps expect.
  const add = remember.town ? addThings(world, spaceId, onto ? onto(things) : things, `Fill with ${name}`, { packed: true }) : addMany(world, spaceId, onto ? onto(things) : things, `Fill with ${name}`);
  const rec = run(world, add.label, (tx) => { tx.insert('flat_tile', { id: fillRow(spaceId, id), space_id: fillsSpace(spaceId), i: n, j: 0, data: JSON.stringify({ name, template: remember.template, outline: remember.outline.map(r2), inset: remember.inset, recipe: remember.recipe, seed: remember.seed, ...(remember.town ? { town: remember.town } : {}) }) }); });
  return { label: add.label, diffs: [...add.diffs, ...rec.diffs], result: add.result };
}

// ------------------------------------------------------------------------------------------------ fills remembered (D407)

/**
 * A fill as it was kept: where, with which recipe, which try. What it made carries its id (`props.fill`) until a
 * thing is changed by hand: then it is the user's own. So a fill can be changed long afterwards, round what was
 * locked or changed. (Kept in one row each beside the ground's tiles, under the map's id and `#fill`: the map's own.)
 */
export interface Filled { id: string; name: string; template: string; outline: number[]; inset: number; recipe: Recipe; seed: number; /** Its number among the map's fills: later ones are found first. */ n: number; /** (D8031) A part built on the land by the town builder: the builder's version and its numbers. A fill without it was made by Fill's own engine and is changed by that. */ town?: { v: number; numbers: TownNumbers } }
const fillsSpace = (spaceId: string) => `${spaceId}#fill`;
const fillRow = (spaceId: string, id: string) => `${spaceId}#fill#${id}`;
let fillsKept: { world: World; rev: number; by: Map<string, Filled[]> } | null = null;
/** The fills a map remembers, the latest first. */
export function fillsOf(world: World, spaceId: string): readonly Filled[] {
  const rev = world.tableRevision('flat_tile');
  if (!fillsKept || fillsKept.world !== world || fillsKept.rev !== rev) {
    const by = new Map<string, Filled[]>();
    for (const row of world.rows('flat_tile')) {
      if (!row.space_id.endsWith('#fill')) continue;
      try {
        const j = JSON.parse(row.data) as Partial<Filled>, recipe = recipeFrom(j.recipe);
        if (!recipe || !Array.isArray(j.outline) || j.outline.length < 6 || j.outline.some((v) => typeof v !== 'number' || !Number.isFinite(v))) continue;
        const space = row.space_id.slice(0, -5), list = by.get(space) ?? [];
        const town = j.town && typeof j.town === 'object' ? { v: Number((j.town as { v?: unknown }).v) || 1, numbers: townNumbersFrom((j.town as { numbers?: unknown }).numbers, String(j.template ?? '')) } : null;
        list.push({ id: row.id.slice(row.id.lastIndexOf('#') + 1), name: String(j.name ?? 'a recipe'), template: String(j.template ?? ''), outline: j.outline, inset: Number(j.inset) || 0, recipe, seed: Number(j.seed) || 1, n: row.i, ...(town ? { town } : {}) });
        by.set(space, list);
      } catch { /* (a row that cannot be read is no fill) */ }
    }
    for (const list of by.values()) list.sort((a, b) => b.n - a.n);
    fillsKept = { world, rev, by };
  }
  return fillsKept.by.get(spaceId) ?? [];
}
/** What a remembered fill made and is still its own (not changed by hand since). */
export function fillThings(world: World, spaceId: string, fill: Filled): Thing[] {
  const g = fill.outline, box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.length; i += 2) { box[0] = Math.min(box[0], g[i] - 60); box[1] = Math.min(box[1], g[i + 1] - 60); box[2] = Math.max(box[2], g[i] + 60); box[3] = Math.max(box[3], g[i + 1] + 60); }
  return thingsIn(world, spaceId, box).filter((t) => t.props.fill === fill.id);
}
/** The remembered fill at a place: the latest whose area holds the point and that still has things of its own. */
export function fillAt(world: World, spaceId: string, x: number, y: number): { fill: Filled; things: Thing[] } | null {
  for (const fill of fillsOf(world, spaceId)) {
    if (!pointInRing(fill.outline, x, y)) continue;
    const things = fillThings(world, spaceId, fill);
    if (things.length) return { fill, things };
  }
  return null;
}
/** Which of a remembered fill's things go when it is taken out or changed: its own, but for those locked (or those `ok` leaves out: on a locked layer). */
export const fillGoes = (fill: Pick<Filled, 'id'>, ok: (t: Thing) => boolean = () => true) => (t: Thing) => t.props.fill === fill.id && t.props.locked !== true && ok(t);
/**
 * Take a remembered fill out (one step): its things, but for those locked or changed by hand since (and those `ok`
 * leaves out: on a locked layer), and its record. Returns how many went and how many of its own stay.
 */
export function takeOutFill(world: World, spaceId: string, id: string, ok: (t: Thing) => boolean = () => true): CommandResult<{ taken: number; left: number }> {
  const fill = fillsOf(world, spaceId).find((f) => f.id === id);
  if (!fill) throw new Error('That fill is no longer remembered.');
  const all = fillThings(world, spaceId, fill), free = all.filter(fillGoes(fill, ok));
  const label = `Take out the fill with ${fill.name}`;
  const gone = free.length ? removeThings(world, free.map((t) => t.id), label) : null;
  const rec = run(world, label, (tx) => { tx.remove('flat_tile', fillRow(spaceId, id)); });
  return { label, diffs: [...(gone?.diffs ?? []), ...rec.diffs], result: { taken: free.length, left: all.length - free.length } };
}
/**
 * Change a remembered fill (one step): what it made goes (but for what is locked or was changed by hand), what was
 * tried in its place comes, remembered in its turn. `made` is to be tried with the going things counted as not there.
 */
export function changeFillOnMap(world: World, spaceId: string, id: string, made: FillMade, name: string, o: { ok?: (t: Thing) => boolean; onto?: (things: NewThing[]) => NewThing[]; remember: Omit<Filled, 'id' | 'name' | 'n'> }): CommandResult<string[]> {
  if (!made.streets.length && !made.buildings.length) throw new Error('Nothing would be made there: the area is too small for this recipe, or everything in it is taken.');
  const out = takeOutFill(world, spaceId, id, o.ok);
  const add = fillOnMap(world, spaceId, made, name, o.onto, o.remember);
  return { label: add.label, diffs: [...out.diffs, ...add.diffs], result: add.result };
}

// ------------------------------------------------------------------------------------------------ templates of your own (D403)

/** A recipe kept under a name ("Save as my template…"): it belongs to the project, and goes with its library into a pack. */
export interface MyRecipe { id: string; name: string; recipe: Recipe }
const RECIPE_BLOCK = 'recipe';
/** A recipe as kept or brought in, made whole: every number within its bounds, what is missing as in the first template. */
export function recipeFrom(json: unknown): Recipe | null {
  const j = json as Partial<Record<keyof Recipe, unknown>> | null;
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
  const d = FILL_TEMPLATES[0].recipe;
  const n = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt);
  const id = (v: unknown, dflt: string) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : dflt);
  const r: Recipe = {
    streets: j.streets !== false, short: n(j.short, 10, 2000, d.short), long: n(j.long, 10, 4000, d.long), turn: typeof j.turn === 'number' && Number.isFinite(j.turn) ? n(j.turn, 0, 180, 0) : null,
    street: id(j.street, d.street), edge: j.edge === true, buildings: j.buildings !== false, stand: STANDS.some((s) => s.id === j.stand) ? (j.stand as Stand) : d.stand, kind: id(j.kind, d.kind),
    fronts: n(j.fronts, 0, 400, d.fronts), width: n(j.width, 2, 400, d.width), depth: n(j.depth, 2, 400, d.depth), gap: n(j.gap, 0, 200, 0), unequal: n(j.unequal, 1, 30, 1),
    row: n(j.row, 0, 200, 0), open: n(j.open, 0, 95, 0), ends: j.ends !== false,
  };
  const closes = n(j.closes, 0, 100, 0);
  if (closes) r.closes = closes;
  const bent = n(j.bent, 0, 100, 0), askew = n(j.askew, 0, 45, 0), cover = n(j.cover, 1, 90, 0), joined = n(j.joined, 0, 100, 0), onFront = n(j.onFront, 0, 100, 0);
  if (bent) r.bent = bent;
  if (askew) r.askew = askew;
  if (cover) r.cover = cover;
  if (joined) r.joined = joined;
  if (onFront) r.onFront = onFront;
  if (typeof j.wall === 'string' && /^[\w-]{1,40}$/.test(j.wall)) r.wall = j.wall;
  const gates = Math.round(n(j.gates, 0, 200, 0));
  if (gates) r.gates = gates;
  if (Array.isArray(j.gateAt)) { const at = j.gateAt.filter((v): v is number => typeof v === 'number' && v >= 0 && v <= 1).slice(0, 200).map((v) => Math.round(v * 1e5) / 1e5); if (at.length) r.gateAt = at; }
  if (j.square === true) r.square = true;
  return r;
}
/** Whether two recipes ask for the same (however each was written down). */
export const sameRecipe = (a: Recipe, b: Recipe) => JSON.stringify(recipeFrom(a)) === JSON.stringify(recipeFrom(b));
/** The project's own templates, in the order they were saved. */
export function myRecipes(world: World): MyRecipe[] {
  const out: MyRecipe[] = [];
  for (const row of [...world.rows('flat_kind')].sort((a, b) => a.created_seq - b.created_seq)) {
    if (row.block !== RECIPE_BLOCK || row.gone) continue;
    try { const recipe = recipeFrom(JSON.parse(row.props)); if (recipe) out.push({ id: row.kind_id, name: row.name, recipe }); } catch { /* a row that cannot be read is left out */ }
  }
  return out;
}
/** A template by what the Fill tool calls it: one of the app's by its id, one of yours as `my:` and its id. */
export function templateOf(world: World | null | undefined, id: string): { id: string; name: string; hint: string; recipe: Recipe; mine: boolean } | null {
  if (id.startsWith('my:')) {
    const m = world ? myRecipes(world).find((x) => x.id === id.slice(3)) : null;
    return m ? { id, name: m.name, hint: 'A template of yours', recipe: m.recipe, mine: true } : null;
  }
  const t = FILL_TEMPLATES.find((x) => x.id === id);
  return t ? { id: t.id, name: t.name, hint: t.hint, recipe: t.recipe, mine: false } : null;
}
/** Keep a recipe under a name (the same name again: written over). Returns its id. */
export function saveRecipe(world: World, name: string, recipe: Recipe): CommandResult<string> {
  // (Gates clicked belong to the place they were clicked on, not to a template.)
  const n = name.trim().replace(/\s+/g, ' ').slice(0, 60), whole = recipeFrom({ ...recipe, gateAt: undefined });
  if (!n) throw new Error('A template needs a name.');
  if (!whole) throw new Error('There is no recipe to keep.');
  return run(world, `Save the template ${n}`, (tx) => {
    const was = tx.world.rows('flat_kind').find((x) => x.block === RECIPE_BLOCK && !x.gone && x.name.toLowerCase() === n.toLowerCase());
    const props = JSON.stringify(whole);
    if (was) { tx.update('flat_kind', { ...was, props }); return was.kind_id; }
    let id = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'template';
    for (let k = 2; tx.world.get('flat_kind', `${RECIPE_BLOCK}:${id}`); k++) id = `${id.replace(/-\d+$/, '')}-${k}`;
    tx.insert('flat_kind', { id: `${RECIPE_BLOCK}:${id}`, block: RECIPE_BLOCK, kind_id: id, name: n, props, gone: 0, into_id: '', created_seq: tx.world.rows('flat_kind').reduce((m, x) => Math.max(m, x.created_seq), 0) + 1 });
    return id;
  });
}
export function deleteRecipe(world: World, id: string): CommandResult<void> {
  const row = world.get('flat_kind', `${RECIPE_BLOCK}:${id}`);
  if (!row) throw new Error('That template is no longer there.');
  return run(world, `Delete the template ${row.name}`, (tx) => { tx.remove('flat_kind', row.id); });
}
