// The town builder (D8030, step T1 of `docs/research/flat-maps/land-and-towns/BUILD-PLAN.md`): a painted part
// (an outline, a way of building, a roll) on the real ground becomes ordinary streets and buildings. Pure: a
// window of the ground, the lines and buildings that are there, the numbers and a seed in; things out. So it runs
// in tests and can run in a worker. Stages: the site (slope, water); main streets by cheapest ways; quarters (the
// ground between main streets), each built alone from its own seed; side streets by a pattern; blocks read from
// the street net (`flat-net.ts`); buildings along each block's true sides by the way's recipe (Fill's numbers,
// measured in real cities, D388).
import type { NewThing } from './flat.ts';
import type { Heights } from './flat-ground.ts';
import { lengthOf, type Recipe } from './flat-fill.ts';
import { netOf } from './flat-net.ts';
import { clearOf, Lines } from './flat-town-lines.ts';
import { pointInRing, ringsOverlap } from './flat-things.ts';
import { cutRing } from './flat-divide.ts';
import { connectWay, type ConnectGround } from './flat-connect.ts';
import { builtAt, type Paint } from './flat-paint.ts';

/** The builder's laws: a part remembers the version it was built by, and is built again by that one. */
export const TOWN_VERSION = 1;

export type TownPattern = 'grid' | 'rings' | 'closes' | 'tangled' | 'slope';
export const TOWN_PATTERNS: Array<{ id: TownPattern; name: string; hint: string }> = [
  { id: 'grid', name: 'Grid', hint: 'A lattice of streets at any angle, turned to the nearest main street and bent with the ground' },
  { id: 'rings', name: 'Rings and spokes', hint: 'Ring streets round a middle and streets out from it, by numbers' },
  { id: 'closes', name: 'Closes', hint: 'Bent streets, many of them ending short as closes' },
  { id: 'tangled', name: 'Tangled', hint: 'Blocks cut again and again by streets that end on other streets' },
  { id: 'slope', name: 'Along the slope', hint: 'Streets along the height lines, joined by short steep lanes' },
];
/** What a way of building adds to Fill's recipe: the street pattern and its numbers. */
export interface TownNumbers {
  pattern: TownPattern;
  /** Which way the long sides run, degrees clockwise from north; null: turned to the nearest main street, else along the part. Rings: the first spoke's bearing. */
  turn: number | null;
  /** Bent with the ground, 0 to 100: how far streets give way to follow the land. */
  bend: number;
  /** Rings and spokes: the middle (null: the part's own), and how many streets leave the first ring. */
  centre: [number, number] | null; spokes: number;
  /** Main streets laid where the part has none: so far apart, metres (0: none), of this kind. */
  mainEvery: number; main: string;
  /** Storeys, the fewest and the most (0, 0: the kind's own). */
  floors: [number, number];
  /** (D8034) Building kinds in the mix: each so many buildings in a hundred, by lot; the rest are the recipe's kind. */
  mix?: Array<{ kind: string; share: number }>;
}
const FLOORS: Record<string, [number, number]> = { rows: [2, 3], lots: [1, 2], closes: [1, 2], courts: [4, 7], towers: [6, 45], lanes: [1, 2], slabs: [5, 18], old: [2, 5], walled: [2, 4] };
const PATTERN: Record<string, TownPattern> = { closes: 'closes', old: 'tangled', walled: 'tangled' };
/** The numbers a template starts with. */
export function townDefaults(template: string): TownNumbers {
  return { pattern: PATTERN[template] ?? 'grid', turn: null, bend: 60, centre: null, spokes: 8, mainEvery: 800, main: 'main', floors: FLOORS[template] ?? [0, 0] };
}
/** Numbers as kept or brought in, made whole. */
export function townNumbersFrom(json: unknown, template = ''): TownNumbers {
  const d = townDefaults(template), j = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  const n = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt);
  const c = Array.isArray(j.centre) && j.centre.length === 2 && j.centre.every((v) => typeof v === 'number' && Number.isFinite(v)) ? ([j.centre[0], j.centre[1]] as [number, number]) : null;
  const fl = Array.isArray(j.floors) && j.floors.length === 2 ? ([Math.round(n(j.floors[0], 0, 400, 0)), Math.round(n(j.floors[1], 0, 400, 0))] as [number, number]) : d.floors;
  const mix = (Array.isArray(j.mix) ? j.mix : []).filter((m): m is { kind: string; share: number } => !!m && typeof m === 'object' && typeof (m as { kind?: unknown }).kind === 'string' && /^[\w-]{1,40}$/.test((m as { kind: string }).kind) && n((m as { share?: unknown }).share, 0, 100, 0) > 0).slice(0, 12).map((m) => ({ kind: m.kind, share: n(m.share, 0, 100, 0) }));
  return {
    pattern: TOWN_PATTERNS.some((p) => p.id === j.pattern) ? (j.pattern as TownPattern) : d.pattern, turn: typeof j.turn === 'number' && Number.isFinite(j.turn) ? n(j.turn, 0, 360, 0) : null, bend: n(j.bend, 0, 100, d.bend),
    centre: c, spokes: Math.round(n(j.spokes, 3, 64, d.spokes)), mainEvery: n(j.mainEvery, 0, 5000, d.mainEvery), main: typeof j.main === 'string' && /^[\w-]{1,40}$/.test(j.main) ? j.main : d.main, floors: fl, ...(mix.length ? { mix } : {}),
  };
}

type Box = [number, number, number, number];
/** A window of the ground: heights as the map keeps them (row 0 along the north edge), the sea's level, lakes and rivers as rings. */
export interface TownGround { x0: number; y0: number; cell: number; cols: number; rows: number; h: Float32Array | null; sea: number; waters: Array<{ ring: number[]; box: Box }> }
/** A line that is on the map: as drawn. `main`: a main street (it bounds quarters, side streets join it at its own points). `barrier`: no street may cross it (a wall, a railway). */
export interface TownLine { geom: number[]; cls: string; width: number; main: boolean; barrier?: boolean; /** (D8049) A main street a city laid itself. */ mine?: boolean; /** (D8046) It bounds the ground asked for and is an ordinary street: fronts stand from it as from one. */ side?: boolean; /** (D8034) Side streets meet it every so many metres (a town's own streets keep theirs, so that both sides meet at the same places); absent: as the part has it. */ join?: number; /** (D8047) The blocks along it, for the ways of both its sides: how far apart rows meet it, and how far apart cross streets (absent: as the part has them). */ bay?: readonly [number, number] }
export interface TownAsk {
  outline: number[]; recipe: Recipe; numbers: TownNumbers; seed: number;
  ground: TownGround; lines: TownLine[];
  /** Buildings that stand and stay: nothing is built on them. */
  solids?: number[][];
  /** (D8045) The user's hand in what a town built before. `born`: buildings of its own the user changed or locked: they stand, and their neighbours may touch them. `gone`: outlines of those taken away or moved, `cut`: side streets taken away or moved: nothing comes back in their places. All else comes out as if they were there. */
  born?: number[][]; gone?: number[][]; cut?: number[][];
  /** The density paint (D405). */
  paint?: Paint | null;
  /** Widths of the kinds of line the builder lays, where they are not the app's own. */
  widths?: Record<string, number>;
  /** The outline is a block's edge, the roads round it so far outside: buildings front it, their fronts so far in (absent: the outline is open land, nothing fronts it). */
  edgeHalf?: number;
  /** One quarter alone, by its key. */
  only?: string;
  /** Streets only (the preview), or all. */
  stage?: 'streets' | 'all';
  // (D8034) A part of a town, whose ground the town's own streets cut out:
  /** For each side of the outline the line (its number in `lines`) that it lies on (−1: none). */
  sides?: number[];
  /** Places where streets of the other side end already on main streets (x, y, …): a street of this part ends there too, where one is near. */
  meets?: number[];
  /** A street's end on the outline in open land, no longer than this past its last junction, is left out. */
  trim?: number;
  /** The lattice of main streets goes through this place. */
  through?: [number, number] | null;
  /** Kinds of building with storeys of their own (those in a mix). */
  tall?: string[];
  /** (D8046) The outline is one block of a quarter that stands, by the quarter's key: built with that quarter's roll. */
  as?: string;
}
export interface TownQuarter { key: string; ring: number[]; area: number; streets: number; buildings: number }
export interface TownNotes {
  /** Metres of street laid; of main street laid. */
  streetM: number; mainM: number;
  /** Too steep for their kind: metres made steps, metres left out, metres still over the limit (and the steepest of those, per cent). */
  stepsM: number; droppedM: number; overM: number; steepest: number;
  /** Streets that end as closes, by design. */
  closes: number;
}
export interface TownMade {
  /** Main streets laid, side streets, buildings: ordinary things. Streets carry a stable key (`pk`), buildings their quarter (`q`). */
  mains: NewThing[]; streets: NewThing[]; buildings: NewThing[];
  quarters: TownQuarter[]; blocks: number[][];
  area: number; covered: number; notes: TownNotes;
  ms: { mains: number; streets: number; buildings: number; all: number };
}

// ------------------------------------------------------------------------------------------------ small tools

const RAD = Math.PI / 180;
const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hashOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const lineLen = (g: readonly number[]) => { let L = 0; for (let i = 2; i < g.length; i += 2) L += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]); return L; };
const segDist = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
export const lineDist = (g: readonly number[], px: number, py: number) => { let d = Infinity; for (let i = 0; i + 3 < g.length; i += 2) d = Math.min(d, segDist(px, py, g[i], g[i + 1], g[i + 2], g[i + 3])); return d; };
const boxOf = (g: readonly number[], pad = 0): Box => { const b: Box = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i + 1 < g.length; i += 2) { b[0] = Math.min(b[0], g[i] - pad); b[1] = Math.min(b[1], g[i + 1] - pad); b[2] = Math.max(b[2], g[i] + pad); b[3] = Math.max(b[3], g[i + 1] + pad); } return b; };
const signedArea = (g: readonly number[]) => { let s = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) s += g[j] * g[i + 1] - g[i] * g[j + 1]; return s / 2; };
/** The place so far along a line, and the way the line runs there. */
function pointAt(g: readonly number[], s: number): [number, number, number, number] {
  let i = 0;
  for (; i + 5 < g.length; i += 2) { const l = Math.hypot(g[i + 2] - g[i], g[i + 3] - g[i + 1]); if (s <= l) break; s -= l; }
  const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], l = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(l, s));
  return [g[i] + (dx / l) * t, g[i + 1] + (dy / l) * t, dx / l, dy / l];
}
/** The parts of a line inside a ring. */
export function clipLine(ring: number[], line: readonly number[]): number[][] {
  const out: number[][] = [];
  let piece: number[] = [];
  const flush = () => { if (piece.length >= 4) out.push(piece); piece = []; };
  for (let s = 0; s + 3 < line.length; s += 2) {
    const ax = line[s], ay = line[s + 1], dx = line[s + 2] - ax, dy = line[s + 3] - ay, ts = [0, 1];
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
  return out;
}
/** A line cut where it may not pass: each free run of `least` metres or more. */
function cutWhere(line: readonly number[], bad: (x: number, y: number) => boolean, step: number, least: number): number[][] {
  const out: number[][] = [];
  let run: number[] | null = null, last: [number, number] | null = null;
  const end = () => { if (run && last) { if (Math.hypot(last[0] - run[run.length - 2], last[1] - run[run.length - 1]) > 1e-6) run.push(last[0], last[1]); if (lineLen(run) >= least) out.push(run); } run = null; last = null; };
  for (let i = 0; i + 3 < line.length; i += 2) {
    const L = Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]), n = Math.max(1, Math.ceil(L / step));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const x = line[i] + ((line[i + 2] - line[i]) * k) / n, y = line[i + 1] + ((line[i + 3] - line[i + 1]) * k) / n;
      if (bad(x, y)) { end(); continue; }
      if (!run) run = [x, y]; else if (k === n && i + 4 < line.length) run.push(x, y);
      last = [x, y];
    }
  }
  end();
  return out;
}
/** Points in line with their neighbours go. */
function plain(g: number[], tol = 0.05): number[] {
  const q: number[] = [];
  for (let i = 0; i < g.length; i += 2) {
    if (q.length >= 2 && Math.hypot(g[i] - q[q.length - 2], g[i + 1] - q[q.length - 1]) < 1e-6) continue;
    if (i > 0 && i < g.length - 2 && q.length >= 2) { const ax = q[q.length - 2], ay = q[q.length - 1], bx = g[i + 2], by = g[i + 3], l = Math.hypot(bx - ax, by - ay); if (l > 1e-6 && Math.abs((g[i] - ax) * (by - ay) - (g[i + 1] - ay) * (bx - ax)) / l < tol) continue; }
    q.push(g[i], g[i + 1]);
  }
  return q;
}
/** A line's corners rounded, its ends kept. */
function rounded(g: number[], passes: number): number[] {
  let a = g;
  for (let k = 0; k < passes && a.length >= 6; k++) {
    const b = [a[0], a[1]];
    for (let i = 0; i + 3 < a.length; i += 2) { if (i > 0) b.push(0.75 * a[i] + 0.25 * a[i + 2], 0.75 * a[i + 1] + 0.25 * a[i + 3]); if (i + 5 < a.length) b.push(0.25 * a[i] + 0.75 * a[i + 2], 0.25 * a[i + 1] + 0.75 * a[i + 3]); }
    b.push(a[a.length - 2], a[a.length - 1]);
    a = b;
  }
  return a;
}

/** What each kind of street bears: its width (m) and its steepest slope (per cent). */
const CLASS: Record<string, { width: number; steep: number }> = { main: { width: 12, steep: 8 }, road: { width: 8, steep: 8 }, street: { width: 6, steep: 12 }, lane: { width: 4, steep: 15 }, track: { width: 3, steep: 15 }, path: { width: 1.5, steep: 50 } };
/** The kind steps are laid as. */
const STEPS = 'path';

// ------------------------------------------------------------------------------------------------ the site

interface Join { x: number; y: number; m: number; k: number; /** How far it is to the next. */ J: number; /** A street of the other side ends here already. */ used?: boolean; /** (D8047) A place for a long street of this way of building; for one of its cross streets. */ row?: boolean; col?: boolean }
interface Quarter { key: string; ring: number[]; /** For each side of the ring the main street it lies on or along (−1: the part's outline in open land). */ lines: number[]; /** How far each side lies from its main street's middle (0: on it). */ off: number[]; area: number; seed: number; joins: Join[]; box: Box }
interface Site {
  ask: TownAsk; r: Recipe; N: TownNumbers; outline: number[];
  hAt(x: number, y: number): number; wet(x: number, y: number): boolean; wetNear(x: number, y: number, r: number): boolean; slope(x: number, y: number): [number, number];
  widthOf(cls: string): number; steepOf(cls: string): number;
  /** Whether anything that stands and stays is within `r` of a place; whether a ring touches any. */
  solidNear(x: number, y: number, r: number): boolean; barrierNear(x: number, y: number, r: number): boolean;
  /** (D8045) The same of what the town built itself and the user changed (null: nothing); whether a building would stand where such a one stands, or one was that is gone. */
  bornNear: ((x: number, y: number, r: number) => boolean) | null; shutAt(ring: number[], box: Box): boolean;
  /** The join module: side streets may meet a main street every so many metres along it; every `prime`-th is where a grid's cross streets leave. */
  J: number; prime: number;
}
function siteOf(ask: TownAsk): Site {
  const G = ask.ground, r = ask.recipe;
  const hAt = (x: number, y: number): number => {
    if (!G.h || G.cols < 2 || G.rows < 2) return G.sea + 10;
    const fx = Math.max(0, Math.min(G.cols - 1, (x - G.x0) / G.cell - 0.5)), fy = Math.max(0, Math.min(G.rows - 1, (G.y0 - y) / G.cell - 0.5));
    const c = Math.min(G.cols - 2, Math.floor(fx)), w = Math.min(G.rows - 2, Math.floor(fy)), u = fx - c, v = fy - w, n = G.cols;
    return (G.h[w * n + c] * (1 - u) + G.h[w * n + c + 1] * u) * (1 - v) + (G.h[(w + 1) * n + c] * (1 - u) + G.h[(w + 1) * n + c + 1] * u) * v;
  };
  const wet = (x: number, y: number): boolean => {
    if (G.h && hAt(x, y) < G.sea) return true;
    for (const w of G.waters) if (x >= w.box[0] && x <= w.box[2] && y >= w.box[1] && y <= w.box[3] && pointInRing(w.ring, x, y)) return true;
    return false;
  };
  const wetNear = (x: number, y: number, d: number) => wet(x, y) || wet(x + d, y) || wet(x - d, y) || wet(x, y + d) || wet(x, y - d);
  const sl = Math.max(4, G.cell / 2);
  const slope = (x: number, y: number): [number, number] => [(hAt(x + sl, y) - hAt(x - sl, y)) / (2 * sl), (hAt(x, y + sl) - hAt(x, y - sl)) / (2 * sl)];
  // What stands and stays, by the squares it touches.
  const CELL = 60, key = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768);
  const index = (shapes: Array<{ g: number[]; ring: boolean; half: number }>) => {
    const cells = new Map<number, number[]>();
    shapes.forEach((s, at) => {
      const b = boxOf(s.g, s.half + 12);
      for (let i = Math.floor(b[0] / CELL); i <= Math.floor(b[2] / CELL); i++) for (let j = Math.floor(b[1] / CELL); j <= Math.floor(b[3] / CELL); j++) { const c = key(i, j), l = cells.get(c); if (l) l.push(at); else cells.set(c, [at]); }
    });
    return (x: number, y: number, d: number): boolean => {
      const l = cells.get(key(Math.floor(x / CELL), Math.floor(y / CELL)));
      if (!l) return false;
      for (const at of l) {
        const s = shapes[at], g = s.g, n = g.length / 2;
        if (s.ring && pointInRing(g, x, y)) return true;
        for (let k = 0; k < (s.ring ? n : n - 1); k++) if (segDist(x, y, g[k * 2], g[k * 2 + 1], g[((k + 1) % n) * 2], g[((k + 1) % n) * 2 + 1]) < s.half + Math.min(d, 12)) return true;
      }
      return false;
    };
  };
  const ringsOnly = (l?: number[][]) => (l ?? []).filter((g) => g.length >= 6), asRing = (g: number[]) => ({ g, ring: true, half: 0 }), born = ringsOnly(ask.born);
  const solidNear = index(ringsOnly(ask.solids).map(asRing)), bornNear = born.length ? index(born.map(asRing)) : null;
  // (Places of the town's own buildings that are not to be built on again, by the squares they touch.)
  const shut = [...born, ...ringsOnly(ask.gone)], shutBox = shut.map((g) => boxOf(g)), shutCells = new Map<number, number[]>();
  shutBox.forEach((b, at) => { for (let i = Math.floor(b[0] / CELL); i <= Math.floor(b[2] / CELL); i++) for (let j = Math.floor(b[1] / CELL); j <= Math.floor(b[3] / CELL); j++) { const c = key(i, j), l = shutCells.get(c); if (l) l.push(at); else shutCells.set(c, [at]); } });
  const shutAt = (q: number[], b: Box): boolean => {
    if (!shut.length) return false;
    for (let i = Math.floor(b[0] / CELL); i <= Math.floor(b[2] / CELL); i++) for (let j = Math.floor(b[1] / CELL); j <= Math.floor(b[3] / CELL); j++) for (const at of shutCells.get(key(i, j)) ?? []) { const o = shutBox[at]; if (o[0] < b[2] && b[0] < o[2] && o[1] < b[3] && b[1] < o[3] && ringsOverlap(q, shut[at], -0.3)) return true; }
    return false;
  };
  const barrierNear = index(ask.lines.filter((l) => l.barrier && l.geom.length >= 4).map((l) => ({ g: l.geom, ring: false, half: l.width / 2 })));
  const long = Math.max(20, r.long), short = Math.max(20, r.short), prime = Math.max(1, Math.round((2 * long) / short));
  return {
    ask, r, N: ask.numbers, outline: ask.outline, hAt, wet, wetNear, slope, solidNear, barrierNear, bornNear, shutAt,
    widthOf: (cls) => ask.widths?.[cls] ?? CLASS[cls]?.width ?? 6, steepOf: (cls) => CLASS[cls]?.steep ?? 12,
    J: long / prime, prime,
  };
}
/** The steepest a line climbs, per cent, read over stretches of 25 m (less than that a street is cut or filled level); water counts as level. */
function gradeOf(S: Site, g: readonly number[]): number {
  const L = lineLen(g);
  if (L < 8) return 0;
  const n = Math.max(1, Math.round(L / 12.5)), hs: number[] = [], ws: boolean[] = [];
  for (let k = 0; k <= n; k++) { const p = pointAt(g, (L * k) / n); hs.push(S.hAt(p[0], p[1])); ws.push(S.wet(p[0], p[1])); }
  const span = Math.min(n, 2), d = (L / n) * span;
  let most = 0;
  for (let k = 0; k + span <= n; k++) if (!ws[k] && !ws[k + span]) most = Math.max(most, Math.abs(hs[k + span] - hs[k]) / d);
  return most * 100;
}
/** What a town's own street is marked with: how far apart places on it are, and (D8047) the blocks along it. */
export const streetMark = (kind: string | number, join: number, bay?: readonly [number, number]): string => `m:${kind}:${r2(join)}${bay ? `:${bay[0]}x${bay[1]}` : ''}`;
/** The same read again. */
export function fromMark(pk: string | undefined): { join?: number; bay?: [number, number] } {
  const p = (pk ?? '').split(':'), join = Number(p[2]), [v, w] = (p[3] ?? '').split('x').map(Number);
  return p[0] === 'm' ? { ...(join > 0 ? { join } : {}), ...(v > 0 && w > 0 ? { bay: [v, w] } : {}) } : {};
}
/** (D8047) How a stretch between two junctions is divided into blocks: how many long ones, each so many rows. */
function divided(length: number, bay: readonly [number, number]): [number, number] {
  let best: [number, number] = [1, 1], cost = Infinity;
  for (let n = 1; n <= Math.ceil((1.8 * length) / bay[1]) + 1; n++) for (let per = 1; per <= 6; per++) {
    const c = 2 * Math.abs(Math.log(length / (n * per * bay[0]))) + Math.abs(Math.log(length / (n * bay[1])));
    if (c < cost - 1e-9) { cost = c; best = [n, per]; }
  }
  return best;
}
/**
 * (D8047) Where side streets may meet a main street of a quarter's: each stretch of it from one junction to the next is
 * divided evenly by the blocks that go along it. From the street and what meets it alone, so that the quarters on both
 * its sides find the same places without knowing each other. `corners`: the quarter's own on it (x, y, …), no further
 * from it than `most`.
 */
function placesOn(mains: readonly TownLine[], m: number, corners: readonly number[], most: number, box: Box, r: Recipe): Join[] {
  const g = mains[m].geom, short = Math.max(20, r.short), long = Math.max(20, r.long), bay = mains[m].bay ?? [short, long], from: number[] = [0];
  for (let i = 2; i < g.length; i += 2) from.push(from[from.length - 1] + Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]));
  const L = from[from.length - 1], cuts: number[] = [0, L], out: Join[] = [];
  const where = (x: number, y: number, far: number) => {
    let d = far, at = -1;
    for (let i = 0; i + 3 < g.length; i += 2) { const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], l2 = dx * dx + dy * dy; if (!l2) continue; const t = Math.max(0, Math.min(1, ((x - g[i]) * dx + (y - g[i + 1]) * dy) / l2)), q = Math.hypot(x - g[i] - dx * t, y - g[i + 1] - dy * t); if (q <= d) { d = q; at = from[i / 2] + t * Math.sqrt(l2); } }
    if (at >= 0) cuts.push(at);
  };
  for (let c = 0; c + 1 < corners.length; c += 2) where(corners[c], corners[c + 1], most);
  const inBox = (ax: number, ay: number, bx: number, by: number) => Math.min(ax, bx) <= box[2] + 2 && Math.max(ax, bx) >= box[0] - 2 && Math.min(ay, by) <= box[3] + 2 && Math.max(ay, by) >= box[1] - 2;
  const near: number[] = [];
  for (let i = 0; i + 3 < g.length; i += 2) if (inBox(g[i], g[i + 1], g[i + 2], g[i + 3])) near.push(i);
  for (let k = 0; k < mains.length; k++) {
    if (k === m) continue;
    const o = mains[k].geom;
    for (const e of [0, o.length - 2]) if (inBox(o[e], o[e + 1], o[e], o[e + 1])) where(o[e], o[e + 1], 1.5);
    for (let q = 0; q + 3 < o.length; q += 2) {
      if (!inBox(o[q], o[q + 1], o[q + 2], o[q + 3])) continue;
      const cx = o[q], cy = o[q + 1], ex = o[q + 2] - cx, ey = o[q + 3] - cy;
      for (const i of near) {
        const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((cx - g[i]) * ey - (cy - g[i + 1]) * ex) / den, u = ((cx - g[i]) * dy - (cy - g[i + 1]) * dx) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) cuts.push(from[i / 2] + t * Math.hypot(dx, dy));
      }
    }
  }
  cuts.sort((a, b) => a - b);
  const put = (at: number, J: number, k: number, row: boolean, col: boolean) => { const p = pointAt(g, at); out.push({ x: p[0], y: p[1], m, k, J, row, col }); };
  let s0 = 0;
  for (const s1 of cuts) {
    if (s1 - s0 < 10) continue;
    const s = s1 - s0, [blocks, per] = divided(s, bay), n = blocks * per, V = s / n;
    // (This way's own blocks among them: where they are about twice as deep or as long, at every second place.)
    const deep = 2 ** Math.max(0, Math.round(Math.log2(short / V))), step = Math.max(deep, per * 2 ** Math.round(Math.log2(long / (per * V)))), rows = new Set<number>(), cols = new Set<number>();
    const nr = Math.max(1, Math.round(n / deep)), nc = Math.max(1, Math.round(n / step));
    for (let i = 0; i <= nr; i++) rows.add(Math.round((i * n) / nr));
    for (let i = 0; i <= nc; i++) cols.add(Math.min(n, deep * Math.round((i * n) / (nc * deep))));
    for (let k = s0 > 0 ? 1 : 0; k <= 2 * n; k++) put(s0 + (k * V) / 2, V / 2, k, k % 2 === 0 && rows.has(k / 2), k % 2 === 0 && cols.has(k / 2));
    s0 = s1;
  }
  return out;
}
/** Where side streets may meet a main street: every J metres along it, counted from the end that lies further west (south, if neither does): from the street alone. */
function joinsOf(geom: readonly number[], J: number, m: number): Join[] {
  const n = geom.length;
  let g = geom;
  if (geom[0] > geom[n - 2] || (geom[0] === geom[n - 2] && geom[1] > geom[n - 1])) { const b: number[] = []; for (let i = n - 2; i >= 0; i -= 2) b.push(geom[i], geom[i + 1]); g = b; }
  const L = lineLen(g), out: Join[] = [];
  for (let k = 0; J * (k + 0.5) < L - J * 0.25; k++) { const p = pointAt(g, J * (k + 0.5)); out.push({ x: p[0], y: p[1], m, k, J }); }
  return out;
}

// ------------------------------------------------------------------------------------------------ main streets

/** Main streets laid where the part has none: a lattice of ways so far apart, each the cheapest over the ground through the lattice's crossings. */
function layMains(S: Site): TownLine[] {
  const E = S.N.mainEvery, o = S.outline;
  if (!(E > 0) || S.N.pattern === 'rings') return [];
  if (S.ask.lines.some((l, i) => l.main && !S.ask.sides?.includes(i) && clipLine(o, l.geom).some((p) => lineLen(p) > 50))) return [];
  const b = (S.N.turn ?? lengthOf(o)) * RAD, ux = Math.sin(b), uy = Math.cos(b), vx = -uy, vy = ux;
  let U0 = Infinity, U1 = -Infinity, V0 = Infinity, V1 = -Infinity;
  for (let i = 0; i < o.length; i += 2) { const u = o[i] * ux + o[i + 1] * uy, v = o[i] * vx + o[i + 1] * vy; U0 = Math.min(U0, u); U1 = Math.max(U1, u); V0 = Math.min(V0, v); V1 = Math.max(V1, v); }
  const nU = Math.round((U1 - U0) / E), nV = Math.round((V1 - V0) / E), T = S.ask.through ?? null;
  if (nU < 2 && nV < 2 && !T) return [];
  const at = (u: number, v: number): [number, number] => [u * ux + v * vx, u * uy + v * vy];
  const ok = (x: number, y: number) => pointInRing(o, x, y) && !S.wetNear(x, y, 8);
  /** A place moved onto dry ground inside the part, as near as may be (null: none within 200 m). */
  const dry = (x: number, y: number): [number, number] | null => {
    if (ok(x, y)) return [x, y];
    for (let d = 20; d <= 200; d += 20) for (let a = 0; a < 8; a++) { const px = x + Math.cos((a * Math.PI) / 4) * d, py = y + Math.sin((a * Math.PI) / 4) * d; if (ok(px, py)) return [px, py]; }
    return null;
  };
  const Us: number[] = [], Vs: number[] = [];
  if (T) {
    // (Through a place given: one street of each direction passes there, the others so far apart from it.)
    const cu = T[0] * ux + T[1] * uy, cv = T[0] * vx + T[1] * vy;
    for (let u = cu - Math.floor((cu - U0) / E) * E; u < U1; u += E) if (Math.abs(u - cu) < 1 || (u > U0 + 0.4 * E && u < U1 - 0.4 * E)) Us.push(u);
    for (let v = cv - Math.floor((cv - V0) / E) * E; v < V1; v += E) if (Math.abs(v - cv) < 1 || (v > V0 + 0.4 * E && v < V1 - 0.4 * E)) Vs.push(v);
  } else {
    for (let i = 1; i < nU; i++) Us.push(U0 + (i * (U1 - U0)) / nU);
    for (let j = 1; j < nV; j++) Vs.push(V0 + (j * (V1 - V0)) / nV);
  }
  const nodes = Us.map((u) => Vs.map((v) => { const p = at(u, v), d = dry(p[0], p[1]); return d ? ([r2(d[0]), r2(d[1])] as [number, number]) : null; }));
  const out: TownLine[] = [], lay = layer(S, out), sides = S.ask.sides ? S.ask.lines.filter((l) => l.main) : null;
  /** In a town: a strip too narrow for a main street of its own gets none, and none runs close beside one of the town's. */
  const worth = (p: number[]) => {
    if (!sides) return true;
    const L = lineLen(p), d = Math.hypot(p[p.length - 2] - p[0], p[p.length - 1] - p[1]) || 1, dx = (p[p.length - 2] - p[0]) / d, dy = (p[p.length - 1] - p[1]) / d;
    if (L < 0.5 * E) return false;
    let by = 0, n = 0;
    for (let s = 20; s < L; s += 40) {
      const [x, y] = pointAt(p, s);
      n++;
      if (sides.some(({ geom: g }) => { for (let i = 0; i + 3 < g.length; i += 2) { const l = Math.hypot(g[i + 2] - g[i], g[i + 3] - g[i + 1]) || 1; if (Math.abs(((g[i + 2] - g[i]) * dx + (g[i + 3] - g[i + 1]) * dy) / l) > 0.85 && segDist(x, y, g[i], g[i + 1], g[i + 2], g[i + 3]) < 0.3 * E) return true; } return false; })) by++;
    }
    return by < 0.4 * n;
  };
  Us.forEach((u, i) => { for (const p of clipLine(o, [...at(u, V0 - 10), ...at(u, V1 + 10)])) if (worth(p)) lay(p, nodes[i]); });
  Vs.forEach((v, j) => { for (const p of clipLine(o, [...at(U0 - 10, v), ...at(U1 + 10, v)])) if (worth(p)) lay(p, nodes.map((col) => col[j])); });
  return out;
}
/** Lays a main street from one end of a straight line to the other, the cheapest way over the ground, through some places near it. */
function layer(S: Site, out: TownLine[]): (piece: number[], through: Array<[number, number] | null>) => void {
  const bx = boxOf(S.outline, 300), G = S.ask.ground;
  const hs = G.h ? ({ cols: G.cols, rows: G.rows, cell: G.cell, x0: G.x0, y0: G.y0, h: G.h, key: '', min: 0, max: 0, year: null } as Heights) : null;
  // (In a town, round what stands and what is kept clear.)
  const town = !!S.ask.sides, width = S.widthOf(S.N.main), cg: ConnectGround = { hs, wet: S.wet, built: town ? (x, y) => S.solidNear(x, y, 8) || !!S.bornNear?.(x, y, width / 2) : () => false, bounds: bx };
  return (piece, through) => {
    // (Its ends come in from the outline until they stand dry.)
    const L = lineLen(piece);
    let s0 = 0, s1 = L;
    while (s0 < L && S.wetNear(...(pointAt(piece, s0).slice(0, 2) as [number, number]), 8)) s0 += 10;
    while (s1 > s0 && S.wetNear(...(pointAt(piece, s1).slice(0, 2) as [number, number]), 8)) s1 -= 10;
    if (s1 - s0 < 100) return;
    const A = pointAt(piece, s0), Z = pointAt(piece, s1), dx = Z[0] - A[0], dy = Z[1] - A[1], l2 = dx * dx + dy * dy;
    const pts: Array<[number, number, number]> = [[r2(A[0]), r2(A[1]), 0], [r2(Z[0]), r2(Z[1]), 1]];
    for (const n of through) { if (!n) continue; const t = ((n[0] - A[0]) * dx + (n[1] - A[1]) * dy) / l2; if (t > 0.03 && t < 0.97) pts.push([n[0], n[1], t]); }
    pts.sort((p, q) => p[2] - q[2]);
    const way = connectWay(cg, pts.flatMap((p) => [p[0], p[1]]), { water: 'bridge', steep: S.steepOf(S.N.main), offBuilt: town, width, alt: 0 });
    if (!way || way.line.length < 4) return;
    // (Rounded between the places it passes through, which stay: the search's grid shows as corners otherwise.)
    const g: number[] = [];
    let from = 0;
    for (let k = 2; k < way.line.length; k += 2) {
      if (k < way.line.length - 2 && !pts.some((p) => p[0] === way.line[k] && p[1] === way.line[k + 1])) continue;
      const part = rounded(way.line.slice(from, k + 2), 2);
      g.push(...(g.length ? part.slice(2) : part));
      from = k;
    }
    // (In a town: where its bends leave the ground it is asked for, only what lies inside; beyond is another part's.)
    const inside = town ? clipLine(S.outline, g) : [g];
    for (const p of inside.length === 1 && lineLen(inside[0]) > lineLen(g) - 6 ? [g] : inside) if (p === g || lineLen(p) > 60) out.push({ geom: p.map(r2), cls: S.N.main, width, main: true });
  };
}
/** (D8034) A town's main streets as a lattice (`through`: by way of its middle). */
export const mainLattice = (ask: TownAsk): TownLine[] => (ask.outline.length < 6 ? [] : layMains(siteOf(ask)));
/**
 * (D8034) A town's main streets from its middle out to its edge: `count` of them, at even bearings, each moved to
 * the nearest place where a road comes in (`gates`: x, y, …), if one is about there.
 */
export function mainsFrom(ask: TownAsk, middle: readonly [number, number], count: number, gates: readonly number[] = []): TownLine[] {
  const S = siteOf(ask), o = S.outline, out: TownLine[] = [], lay = layer(S, out), [mx, my] = middle;
  if (o.length < 6 || count < 1) return out;
  const far = o.reduce((m, _, i) => (i % 2 ? m : Math.max(m, Math.hypot(o[i] - mx, o[i + 1] - my))), 0) + 10, came: Array<{ x: number; y: number; b: number }> = [];
  for (let i = 0; i + 1 < gates.length; i += 2) if (Math.hypot(gates[i] - mx, gates[i + 1] - my) > 50) came.push({ x: gates[i], y: gates[i + 1], b: Math.atan2(gates[i] - mx, gates[i + 1] - my) });
  const start = came.length ? came[0].b : lengthOf(o) * RAD, step = (2 * Math.PI) / count, apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (let i = 0; i < count; i++) {
    const b = start + i * step, g = came.filter((c) => apart(c.b, b) < 0.4 * step).sort((p, q) => apart(p.b, b) - apart(q.b, b))[0];
    if (g) { lay([mx, my, g.x, g.y], []); continue; }
    const pieces = clipLine(o, [mx, my, mx + Math.sin(b) * far, my + Math.cos(b) * far]);
    // (Out to where the line first leaves the part.)
    const p = pieces.sort((q, z) => Math.hypot(q[0] - mx, q[1] - my) - Math.hypot(z[0] - mx, z[1] - my))[0];
    if (p) lay(p, []);
  }
  return out;
}

/** (D8048) Whether ground is an outline's own: what the outline goes round (another part, ground that is kept) is closed in by its lines too. */
function lies(ring: number[], area: number, outline: number[]): boolean {
  const [x0, y0, x1, y1] = boxOf(ring), step = Math.max(1, Math.sqrt(area / 60));
  let all = 0, own = 0;
  for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) if (pointInRing(ring, x, y)) { all++; if (pointInRing(outline, x, y)) own++; }
  return !all || own > 0.2 * all;
}
/** The quarters: the ground between the main streets inside the part. */
function quartersOf(S: Site, mains: TownLine[]): Quarter[] {
  const o = S.outline, bound: Array<{ geom: number[]; main: number }> = [], given = S.ask.sides, on = new Set<number>();
  if (!given) bound.push({ geom: [...o, o[0], o[1]], main: -1 });
  else {
    // (A part of a town: its outline in runs, each along one line of the town's, or along none.)
    const n0 = o.length / 2, no = (k: number) => (given[k] >= 0 ? mains.indexOf(S.ask.lines[given[k]]) : -1);
    let k0 = 0;
    while (k0 < n0 && no(k0) === no((k0 + n0 - 1) % n0)) k0++;
    if (k0 === n0) bound.push({ geom: [...o, o[0], o[1]], main: no(0) });
    else for (let c = 0, k = k0; c < n0; ) { const m = no(k), g = [o[k * 2], o[k * 2 + 1]]; do { k = (k + 1) % n0; c++; g.push(o[k * 2], o[k * 2 + 1]); } while (c < n0 && no(k) === m); bound.push({ geom: g, main: m }); }
    for (const b of bound) if (b.main >= 0) on.add(b.main);
  }
  mains.forEach((m, i) => { if (!on.has(i)) for (const p of clipLine(o, m.geom)) if (lineLen(p) > 20) bound.push({ geom: p, main: i }); });
  const net = netOf(bound, { reach: 1 }), keys = new Set<string>(), out: Quarter[] = [];
  for (const b of net.blocks) {
    if (b.area < 400 || !lies(b.ring, b.area, o)) continue;
    const ring = b.ring, lines = b.lines.map((l) => bound[l].main), n = ring.length / 2, off = lines.map(() => 0);
    // (A side of the outline drawn along a main street that is on the map, within a street's width of it: that
    // street's side too, so what joins it joins at the street's own points.)
    for (let k = 0; k < n; k++) {
      if (lines[k] >= 0) continue;
      const ax = ring[k * 2], ay = ring[k * 2 + 1], bx = ring[((k + 1) % n) * 2], by = ring[((k + 1) % n) * 2 + 1];
      if (Math.hypot(bx - ax, by - ay) < 6) continue;
      for (let m = 0; m < mains.length && lines[k] < 0; m++) {
        const lim = mains[m].width / 2 + 15, d0 = lineDist(mains[m].geom, ax, ay), d1 = lineDist(mains[m].geom, bx, by), dm = lineDist(mains[m].geom, (ax + bx) / 2, (ay + by) / 2);
        if (d0 <= lim && d1 <= lim && dm <= lim) { lines[k] = m; off[k] = Math.max(d0, d1, dm); }
      }
    }
    let cx = 0, cy = 0;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) { const w = ring[j] * ring[i + 1] - ring[i] * ring[j + 1]; cx += (ring[j] + ring[i]) * w; cy += (ring[j + 1] + ring[i + 1]) * w; }
    cx /= 6 * b.area; cy /= 6 * b.area;
    let key = S.ask.as ?? `q${Math.round(cx / 10)}_${Math.round(cy / 10)}`;
    while (keys.has(key)) key += 'x';
    keys.add(key);
    // (The joins of its main streets that lie on its own sides, clear of its corners.)
    const corners: number[] = [];
    for (let k = 0; k < n; k++) if (lines[k] !== lines[(k + n - 1) % n]) corners.push(ring[k * 2], ring[k * 2 + 1]);
    const clear = Math.max(12, 0.45 * S.J), mine: Join[] = [], box = boxOf(ring);
    for (const m of new Set(lines)) {
      if (m < 0) continue;
      const on: number[] = [];
      let far = 1.5;
      for (let k = 0; k < n; k++) { if (lines[k] === m) far = Math.max(far, off[k] + 2); if (lines[k] !== lines[(k + n - 1) % n] && (lines[k] === m || lines[(k + n - 1) % n] === m)) on.push(ring[k * 2], ring[k * 2 + 1]); }
      for (const j0 of placesOn(mains, m, on, far, box, S.r)) {
        let d = Infinity, at = -1;
        for (let k = 0; k < n && d > 0.5; k++) if (lines[k] === m) { const q = segDist(j0.x, j0.y, ring[k * 2], ring[k * 2 + 1], ring[((k + 1) % n) * 2], ring[((k + 1) % n) * 2 + 1]); if (q < d) { d = q; at = k; } }
        if (at < 0 || d > 0.5 + off[at] * 1.05) continue;
        let j = j0;
        if (d > 0.5) {
          // (On a side that runs along the street: the street's point carried square across onto the side; none past the side's ends.)
          const ax = ring[at * 2], ay = ring[at * 2 + 1], bx = ring[((at + 1) % n) * 2], by = ring[((at + 1) % n) * 2 + 1], dx = bx - ax, dy = by - ay, t = ((j0.x - ax) * dx + (j0.y - ay) * dy) / (dx * dx + dy * dy);
          if (t < 0 || t > 1) continue;
          j = { ...j0, x: ax + dx * t, y: ay + dy * t };
        }
        let near = false;
        for (let c = 0; c < corners.length && !near; c += 2) near = Math.hypot(corners[c] - j.x, corners[c + 1] - j.y) < clear;
        if (!near) mine.push(j);
      }
    }
    if (S.ask.meets) meetAcross(S.ask.meets, ring, lines, off, mains, S.J, corners, mine);
    out.push({ key, ring, lines, off, area: b.area, seed: hashOf(`${S.ask.seed}|${key}`), joins: mine, box });
  }
  return out.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/**
 * (D8034) Where streets of the other side end already on a quarter's main streets, this side's joins are those
 * places: a join near one gives way to it, so that two streets face each other or stand well apart.
 */
function meetAcross(meets: readonly number[], ring: number[], lines: number[], off: number[], mains: TownLine[], J0: number, corners: number[], mine: Join[]): void {
  const n = ring.length / 2, box = boxOf(ring, 20);
  for (let i = 0; i + 1 < meets.length; i += 2) {
    const x = meets[i], y = meets[i + 1];
    if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) continue;
    let d = Infinity, at = -1;
    for (let k = 0; k < n; k++) { if (lines[k] < 0) continue; const q = segDist(x, y, ring[k * 2], ring[k * 2 + 1], ring[((k + 1) % n) * 2], ring[((k + 1) % n) * 2 + 1]); if (q < d) { d = q; at = k; } }
    if (at < 0 || d > 1 + off[at] * 1.05) continue;
    const m = lines[at], J = mains[m].join ?? J0, ax = ring[at * 2], ay = ring[at * 2 + 1], dx = ring[((at + 1) % n) * 2] - ax, dy = ring[((at + 1) % n) * 2 + 1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const j: Join = { x: ax + dx * t, y: ay + dy * t, m, k: -1, J, used: true };
    let took = Infinity;
    let near = false;
    for (let c = 0; c < corners.length && !near; c += 2) near = Math.hypot(corners[c] - j.x, corners[c + 1] - j.y) < 10;
    if (near || mine.some((o) => o.used && o.m === m && Math.hypot(o.x - j.x, o.y - j.y) < 4)) continue;
    for (let q = mine.length - 1; q >= 0; q--) { const o = mine[q]; if (o.m !== m || o.used) continue; const e = Math.hypot(o.x - j.x, o.y - j.y); if (e < 0.6 * J) { if (e < 0.5 * J && e < took) { took = e; j.row = o.row; j.col = o.col; } mine.splice(q, 1); } }
    mine.push(j);
  }
}

// ------------------------------------------------------------------------------------------------ side streets

/** A street the pattern asks for, before it is fitted to the quarter. `tips`: ends that are closes by design (x, y, …). */
interface Cand { geom: number[]; cls: string; tips?: number[] }

/** The frame of a quarter's lattice: along (u) and across (v), and the main street it is turned to. */
function frameOf(S: Site, Q: Quarter): { ux: number; uy: number; anchor: number } {
  const ring = Q.ring, n = ring.length / 2;
  if (S.N.pattern === 'slope') {
    // (Along the height lines: square to the way the ground falls, taken over the whole quarter.)
    let gx = 0, gy = 0, c = 0;
    for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) { const x = Q.box[0] + ((Q.box[2] - Q.box[0]) * i) / 8, y = Q.box[1] + ((Q.box[3] - Q.box[1]) * j) / 8; if (!pointInRing(ring, x, y) || S.wet(x, y)) continue; const g = S.slope(x, y); gx += g[0]; gy += g[1]; c++; }
    const l = Math.hypot(gx, gy);
    if (c && l / c > 0.02) return { ux: -gy / l, uy: gx / l, anchor: -1 };
  }
  if (S.N.turn !== null) return { ux: Math.sin(S.N.turn * RAD), uy: Math.cos(S.N.turn * RAD), anchor: -1 };
  // (The longest run of its sides along one main street.)
  let best = 0, bx = 0, by = 0, anchor = -1;
  for (let k0 = 0; k0 < n; k0++) {
    if (Q.lines[k0] < 0 || Q.lines[(k0 + n - 1) % n] === Q.lines[k0]) continue;
    let k = k0, len = 0;
    while (Q.lines[k % n] === Q.lines[k0] && k < k0 + n) { len += Math.hypot(ring[((k + 1) % n) * 2] - ring[(k % n) * 2], ring[((k + 1) % n) * 2 + 1] - ring[(k % n) * 2 + 1]); k++; }
    const dx = ring[(k % n) * 2] - ring[k0 * 2], dy = ring[(k % n) * 2 + 1] - ring[k0 * 2 + 1], l = Math.hypot(dx, dy);
    if (len > best && l > 1) { best = len; bx = dx / l; by = dy / l; anchor = Q.lines[k0]; }
  }
  if (anchor >= 0) return { ux: bx, uy: by, anchor };
  const b = lengthOf(ring) * RAD;
  return { ux: Math.sin(b), uy: Math.cos(b), anchor: -1 };
}

/** Grid, closes, along the slope: a lattice of streets, moved by lot and bent with the ground. */
function latticeStreets(S: Site, Q: Quarter, rnd: () => number): Cand[] {
  const r = S.r, pat = S.N.pattern, { ux, uy, anchor } = frameOf(S, Q), vx = -uy, vy = ux, ring = Q.ring;
  const long = Math.max(20, r.long), short = Math.max(20, r.short);
  let U0 = Infinity, U1 = -Infinity, V0 = Infinity, V1 = -Infinity;
  for (let i = 0; i < ring.length; i += 2) { const u = ring[i] * ux + ring[i + 1] * uy, v = ring[i] * vx + ring[i + 1] * vy; U0 = Math.min(U0, u); U1 = Math.max(U1, u); V0 = Math.min(V0, v); V1 = Math.max(V1, v); }
  const along = (x: number, y: number) => x * ux + y * uy, across = (x: number, y: number) => x * vx + y * vy, evenly = (a: number, b: number, size: number) => { const n = Math.max(1, Math.round((b - a) / size)), out: number[] = []; for (let i = 1; i < n; i++) out.push(a + (i * (b - a)) / n); return out; };
  // Cross streets: from the anchor's own places where there is one, else an even division.
  let cs: number[] = [], rs: number[] = [], sv = short;
  if (anchor >= 0) {
    const on = Q.joins.filter((j) => j.m === anchor);
    cs = on.filter((j) => j.col).map((j) => along(j.x, j.y)).sort((a, b) => a - b);
    // (Where the streets across the main street end elsewhere than these would, each goes to the nearest of theirs.)
    const used = on.filter((j) => j.used).map((j) => along(j.x, j.y));
    if (used.length) cs = cs.map((c) => { let to = c, d = 0.35 * long; for (const u of used) if (Math.abs(u - c) < d) { d = Math.abs(u - c); to = u; } return to; });
    cs = cs.filter((c, i) => i === 0 || c - cs[i - 1] > 0.4 * long);
    if (cs.length) { while (cs[0] - long > U0) cs.unshift(cs[0] - long); while (cs[cs.length - 1] + long < U1) cs.push(cs[cs.length - 1] + long); }
    // (D8047) The long streets: from the places of the main street at one end of them (the one that has most), where they come out about as far apart as asked for.
    const ends = new Map<string, number[]>();
    for (const j of Q.joins) { if (!j.row || j.m === anchor) continue; const key = `${j.m}|${along(j.x, j.y) < (U0 + U1) / 2}`, list = ends.get(key); if (list) list.push(across(j.x, j.y)); else ends.set(key, [across(j.x, j.y)]); }
    let most = 0;
    for (const all of ends.values()) {
      const list = all.sort((a, b) => a - b).filter((v, i, l) => i === 0 || v - l[i - 1] > 0.3 * short), reach = list[list.length - 1] - list[0], gap = list.length > 1 ? reach / (list.length - 1) : short;
      if (gap < 0.75 * short || gap > 1.4 * short || reach + gap <= most) continue;
      most = reach + gap; rs = list; sv = gap;
    }
    if (rs.length) {
      while (rs[0] - sv > V0) rs.unshift(rs[0] - sv);
      while (rs[rs.length - 1] + sv < V1) rs.push(rs[rs.length - 1] + sv);
      rs = rs.flatMap((v, i) => (i > 0 && v - rs[i - 1] > 1.6 * sv ? [...evenly(rs[i - 1], v, sv), v] : [v])).filter((v) => v > V0 + 0.5 * sv && v < V1 - 0.5 * sv);
    }
  } else if (S.N.turn !== null) {
    // (D8047) Streets turned one way: one lattice for the whole part, so that they go on from quarter to quarter.
    for (let c = Math.ceil(U0 / long) * long; c < U1; c += long) cs.push(c);
    for (let v = Math.ceil((V0 + 0.3 * short) / short) * short; v < V1 - 0.3 * short; v += short) rs.push(v);
  }
  if (!cs.length) cs = evenly(U0, U1, long);
  cs = cs.filter((c) => c > U0 + 0.25 * long && c < U1 - 0.25 * long);
  if (!rs.length) { rs = evenly(V0, V1, short); sv = (V1 - V0) / (rs.length + 1); }
  // (D8047) Each street goes straight from its place on the one side to its place on the other. `at`: where along it and how far across it its two ends are; `on`: which of them stand on a place.
  interface Fit { at: [number, number, number, number]; on: Array<{ s: number; x: number; y: number }> }
  const n = ring.length / 2, took = new Set<Join>();
  const fitted = (levels: number[], row: boolean): Array<Fit | null> => {
    const lineOf = (t: number) => { const [a, b] = row ? [[U0 - 8, t], [U1 + 8, t]] : [[t, V0 - 8], [t, V1 + 8]]; return [a[0] * ux + a[1] * vx, a[0] * uy + a[1] * vy, b[0] * ux + b[1] * vx, b[0] * uy + b[1] * vy]; };
    const place = (x: number, y: number): [number, number] => (row ? [along(x, y), across(x, y)] : [across(x, y), along(x, y)]);
    const wants: Array<{ i: number; e: number; j: Join; d: number; t: number }> = [], has: Array<{ i: number; e: number; m: number; t: number }> = [];
    const out = levels.map((t, i): Fit | null => {
      const p = clipLine(ring, lineOf(t)).sort((q, z) => lineLen(z) - lineLen(q))[0], len = p ? lineLen(p) : 0;
      if (len < 20) return null;
      for (const e of [0, p.length - 2]) {
        let d = 0.3, m = -1;
        for (let k = 0; k < n; k++) { const q = segDist(p[e], p[e + 1], ring[k * 2], ring[k * 2 + 1], ring[((k + 1) % n) * 2], ring[((k + 1) % n) * 2 + 1]); if (q < d) { d = q; m = Q.lines[k]; } }
        if (m < 0) continue;
        for (const j of Q.joins) {
          if (j.m !== m || took.has(j)) continue;
          const q = Math.hypot(j.x - p[e], j.y - p[e + 1]), good = j.used || (row ? j.row : j.col || j.row);
          // (Where both ways may go on: a cross street would rather meet a cross street's place.)
          if (q <= Math.max(1, Math.min(0.12 * len, (good ? 1.5 : 0.6) * j.J))) wants.push({ i, e: e ? 1 : 0, j, t: place(j.x, j.y)[1], d: q + (j.used ? -0.5 : (row ? j.row : j.col) ? 0 : j.row ? 0.6 : 0.9) * j.J });
        }
      }
      const a = place(p[0], p[1]), b = place(p[p.length - 2], p[p.length - 1]);
      return { at: [a[0], a[1], b[0], b[1]], on: [] };
    });
    wants.sort((a, b) => a.d - b.d || a.i - b.i || a.e - b.e);
    for (const w of wants) {
      // (In their order along the main street, and well apart.)
      if (took.has(w.j) || has.some((h) => h.e === w.e && (h.i === w.i || (h.m === w.j.m && (h.i - w.i) * (h.t - w.t) <= 0) || Math.abs(h.t - w.t) < 0.45 * sv))) continue;
      took.add(w.j); has.push({ i: w.i, e: w.e, m: w.j.m, t: w.t });
      const [a, b] = place(w.j.x, w.j.y), f = out[w.i]!;
      f.at[w.e * 2] = a; f.at[w.e * 2 + 1] = b; f.on.push({ s: a, x: w.j.x, y: w.j.y });
    }
    return out;
  };
  const free = anchor >= 0, colFit = free ? fitted(cs, false) : cs.map(() => null), rowFit = free ? fitted(rs, true) : rs.map(() => null);
  /** A street as a line: how far across it lies at 0 along it, and how that grows. */
  const lineIn = (f: Fit | null, level: number): [number, number] => { if (!f || Math.abs(f.at[2] - f.at[0]) < 1) return [level, 0]; const g = (f.at[3] - f.at[1]) / (f.at[2] - f.at[0]); return [f.at[1] - g * f.at[0], g]; };
  // The nodes: at every cross street and, where streets bend, some between them.
  const bendG = Math.max(0, Math.min(100, S.N.bend)) / 100, bentL = Math.max(pat === 'closes' ? 20 : 0, Math.min(100, r.bent ?? 0)) / 100;
  const cols = [U0 - 8, ...cs, U1 + 8], us: number[] = [], isCol: number[] = [], colLine: Array<[number, number]> = [[U0 - 8, 0], ...cs.map((c, i) => lineIn(colFit[i], c)), [U1 + 8, 0]], ul: Array<[number, number]> = [];
  for (let i = 0; i < cols.length; i++) {
    us.push(cols[i]); isCol.push(i > 0 && i < cols.length - 1 ? i : 0); ul.push(colLine[i]);
    if (i + 1 < cols.length && (bendG > 0 || bentL > 0)) { const gap = cols[i + 1] - cols[i], sub = Math.max(1, Math.round(gap / 60)), [p, q] = [colLine[i], colLine[i + 1]]; for (let k = 1; k < sub; k++) { us.push(cols[i] + (gap * k) / sub); isCol.push(0); ul.push([p[0] + ((q[0] - p[0]) * k) / sub, p[1] + ((q[1] - p[1]) * k) / sub]); } }
  }
  const vs = [V0 - 8, ...rs, V1 + 8], vl: Array<[number, number]> = [[V0 - 8, 0], ...rs.map((v, j) => lineIn(rowFit[j], v)), [V1 + 8, 0]], nu = us.length, nvs = vs.length;
  const X = new Float64Array(nu * nvs), Y = new Float64Array(nu * nvs), X0 = new Float64Array(nu * nvs), Y0 = new Float64Array(nu * nvs), at = (i: number, j: number) => i * nvs + j;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nvs; j++) {
    const inner = i > 0 && i < nu - 1 && j > 0 && j < nvs - 1, step = inner ? Math.min(us[i + 1] - us[i], us[i] - us[i - 1]) : 0;
    const du = inner && bentL ? (rnd() * 2 - 1) * bentL * 0.33 * Math.min(step, long) : 0, dv = inner && bentL ? (rnd() * 2 - 1) * bentL * 0.33 * sv : 0;
    const u = (ul[i][0] + ul[i][1] * vl[j][0]) / (1 - ul[i][1] * vl[j][1]), v = vl[j][0] + vl[j][1] * u;
    X0[at(i, j)] = u * ux + v * vx; Y0[at(i, j)] = u * uy + v * vy;
    X[at(i, j)] = X0[at(i, j)] + du * ux + dv * vx; Y[at(i, j)] = Y0[at(i, j)] + du * uy + dv * vy;
  }
  /** The places at a street's ends that come between two of its nodes. */
  const between = (f: Fit | null, row: boolean, a: number, b: number): number[] => { if (!f || !f.on.length || !(bendG > 0 || bentL > 0)) return []; const s = (q: number) => (row ? along(X[q], Y[q]) : across(X[q], Y[q])), lo = s(a), hi = s(b); return f.on.filter((p) => p.s > lo + 1 && p.s < hi - 1).sort((p, q) => p.s - q.s).flatMap((p) => [p.x, p.y]); };
  // Bent with the ground: along each long street the heights are evened out, each node giving way across the
  // street; what each gives is evened out along the street too, so that it bends and does not zigzag.
  if (bendG > 0 && S.ask.ground.h) {
    const lim = (pat === 'slope' ? 0.45 : 0.28) * sv * bendG, w = pat === 'slope' ? 6 : 3, hs = new Float64Array(nu), ds = new Float64Array(nu);
    for (let pass = 0; pass < 2; pass++) for (let j = 1; j < nvs - 1; j++) {
      for (let i = 0; i < nu; i++) hs[i] = S.hAt(X[at(i, j)], Y[at(i, j)]);
      for (let i = 0; i < nu; i++) {
        ds[i] = 0;
        if (i === 0 || i === nu - 1) continue;
        let t = 0, c = 0;
        for (let k = Math.max(0, i - w); k <= Math.min(nu - 1, i + w); k++) { t += hs[k]; c++; }
        const g = S.slope(X[at(i, j)], Y[at(i, j)]), gv = g[0] * vx + g[1] * vy;
        if (Math.abs(gv) >= 0.05) ds[i] = Math.max(-lim, Math.min(lim, ((t / c - hs[i]) / gv) * 0.6));
      }
      for (let i = 1; i < nu - 1; i++) {
        // (Never past where it began by more than the limit.)
        const x0 = X0[at(i, j)], y0 = Y0[at(i, j)], was = (X[at(i, j)] - x0) * vx + (Y[at(i, j)] - y0) * vy;
        const d = Math.max(-lim - was, Math.min(lim - was, (ds[i - 1] + 2 * ds[i] + ds[i + 1]) / 4));
        X[at(i, j)] += vx * d; Y[at(i, j)] += vy * d;
      }
    }
  }
  const out: Cand[] = [], street = r.street;
  // The long streets; where closes are asked for, a stretch between two cross streets may stop short of one of them.
  const closes = Math.max(pat === 'closes' ? 55 : 0, Math.min(100, r.closes ?? 0)) / 100, stop = Math.max(0, r.fronts) + Math.max(2, r.depth);
  const colAt: number[] = [];
  isCol.forEach((c, i) => { if (c) colAt.push(i); });
  for (let j = 1; j < nvs - 1; j++) {
    let run: number[] = [], tips: number[] = [];
    const flush = () => { if (run.length >= 4) out.push({ geom: plain(run), cls: street, ...(tips.length ? { tips } : {}) }); run = []; tips = []; };
    const shut = new Map<number, 'a' | 'b'>();
    if (closes) for (let c = 0; c + 1 < colAt.length; c++) {
      let len = 0;
      for (let i = colAt[c]; i < colAt[c + 1]; i++) len += Math.hypot(X[at(i + 1, j)] - X[at(i, j)], Y[at(i + 1, j)] - Y[at(i, j)]);
      if (len > 3 * stop && rnd() < closes) shut.set(colAt[c], rnd() < 0.5 ? 'a' : 'b');
    }
    for (let i = 0; i < nu; i++) {
      if (i > 0 && run.length) run.push(...between(rowFit[j - 1], true, at(i - 1, j), at(i, j)));
      run.push(X[at(i, j)], Y[at(i, j)]);
      const how = shut.get(i);
      if (!how) continue;
      // (The stretch from this cross street to the next, as its own line.)
      const next = colAt[colAt.indexOf(i) + 1], g: number[] = [];
      for (let k = i; k <= next; k++) g.push(X[at(k, j)], Y[at(k, j)]);
      const L = lineLen(g);
      if (how === 'a') {
        flush();
        const p = pointAt(g, stop);
        run = [p[0], p[1]]; tips = [p[0], p[1]];
        for (let k = i + 1; k < next; k++) if (lineLen(g.slice(0, (k - i + 1) * 2)) > stop + 1) run.push(X[at(k, j)], Y[at(k, j)]);
      } else {
        const p = pointAt(g, L - stop);
        for (let k = i + 1; k < next; k++) if (lineLen(g.slice(0, (k - i + 1) * 2)) < L - stop - 1) run.push(X[at(k, j)], Y[at(k, j)]);
        run.push(p[0], p[1]); tips.push(p[0], p[1]);
        flush();
      }
      i = next - 1;
    }
    flush();
  }
  // The cross streets. Along the slope they are short lanes, each between two long streets only, in turn.
  colAt.forEach((i, c) => {
    if (pat === 'slope') { for (let j = 0; j + 1 < nvs; j++) if ((c + j) % 2 === 0) out.push({ geom: [X[at(i, j)], Y[at(i, j)], X[at(i, j + 1)], Y[at(i, j + 1)]], cls: 'lane' }); return; }
    const g: number[] = [];
    for (let j = 0; j < nvs; j++) { if (j > 0) g.push(...between(colFit[c], false, at(i, j - 1), at(i, j))); g.push(X[at(i, j)], Y[at(i, j)]); }
    out.push({ geom: plain(g), cls: street });
  });
  return out;
}

/** Rings and spokes, by numbers: ring streets a block's short side apart, spokes a long side apart, more of them further out. */
function ringStreets(S: Site, Q: Quarter): Cand[] {
  const r = S.r, o = S.outline, long = Math.max(20, r.long), short = Math.max(20, r.short), n0 = Math.max(3, S.N.spokes);
  let cx: number, cy: number;
  if (S.N.centre) [cx, cy] = S.N.centre;
  else { const a = signedArea(o); cx = 0; cy = 0; for (let i = 0, j = o.length - 2; i < o.length; j = i, i += 2) { const w = o[j] * o[i + 1] - o[i] * o[j + 1]; cx += (o[j] + o[i]) * w; cy += (o[j + 1] + o[i + 1]) * w; } cx /= 6 * a; cy /= 6 * a; }
  let far = 0;
  for (let i = 0; i < Q.ring.length; i += 2) far = Math.max(far, Math.hypot(Q.ring[i] - cx, Q.ring[i + 1] - cy));
  let near = far;
  if (pointInRing(Q.ring, cx, cy)) near = 0; else for (let i = 0; i < Q.ring.length; i += 2) { const j = (i + 2) % Q.ring.length; near = Math.min(near, segDist(cx, cy, Q.ring[i], Q.ring[i + 1], Q.ring[j], Q.ring[j + 1])); }
  const turn = (S.N.turn ?? 0) * RAD, up = (cls: string) => (cls === 'street' || cls === 'lane' ? 'road' : cls), out: Cand[] = [];
  // (How many spokes there are at a ring: doubled whenever the ground between two has grown wider than a long side and a half.)
  const level = (rad: number) => { let m = 0; while ((2 * Math.PI * rad) / (n0 * 2 ** m) > long * 1.5 && m < 12) m++; return m; };
  const top = level(far + short);
  for (let k = Math.max(1, Math.floor(near / short)); k * short < far + 1; k++) {
    const rad = k * short;
    // (Its corners lie on every spoke, so that the spokes end on it.)
    let N = n0 * 2 ** top;
    while ((2 * Math.PI * rad) / N > 8) N *= 2;
    const g: number[] = [];
    for (let i = 0; i <= N; i++) { const a = turn + (2 * Math.PI * (i % N)) / N; g.push(cx + Math.sin(a) * rad, cy + Math.cos(a) * rad); }
    out.push({ geom: g, cls: k % 3 === 0 ? up(r.street) : r.street });
  }
  for (let m = 0; m <= top; m++) {
    // (The spokes of a level begin at the first ring where they are wanted.)
    let k0 = 1;
    while (level(k0 * short) < m) k0++;
    const count = n0 * 2 ** m;
    for (let i = 0; i < count; i++) {
      if (m > 0 && i % 2 === 0) continue;
      const a = turn + (2 * Math.PI * i) / count;
      out.push({ geom: [cx + Math.sin(a) * k0 * short, cy + Math.cos(a) * k0 * short, cx + Math.sin(a) * (far + 10), cy + Math.cos(a) * (far + 10)], cls: m === 0 ? up(r.street) : r.street });
    }
  }
  return out;
}

/** Tangled: the quarter cut again and again, each cut about square to the block's long side, moved and bent by lot, ending on streets laid before. */
function tangledStreets(S: Site, Q: Quarter, rnd: () => number, taken: Set<Join>): Cand[] {
  const r = S.r, long = Math.max(20, r.long), short = Math.max(20, r.short), target = long * short * 1.15, bent = Math.max(15, Math.min(100, r.bent ?? 40)) / 100;
  const out: Cand[] = [], todo: number[][] = [Q.ring.map(r2)];
  const n = Q.ring.length / 2;
  /** The main street a place on the quarter's edge lies on (−1: none). */
  const mainAt = (x: number, y: number) => { for (let k = 0; k < n; k++) if (Q.lines[k] >= 0 && segDist(x, y, Q.ring[k * 2], Q.ring[k * 2 + 1], Q.ring[((k + 1) % n) * 2], Q.ring[((k + 1) % n) * 2 + 1]) < 0.3) return Q.lines[k]; return -1; };
  let guard = 0;
  while (todo.length && guard++ < 4000) {
    const blk = todo.pop()!, area = Math.abs(signedArea(blk));
    if (area <= target) continue;
    let cx = 0, cy = 0;
    for (let i = 0; i < blk.length; i += 2) { cx += blk[i] / (blk.length / 2); cy += blk[i + 1] / (blk.length / 2); }
    const b = lengthOf(blk) * RAD;
    let lx = Math.sin(b), ly = Math.cos(b);
    // (On steep ground the cut runs along the height lines, where the block is wide enough for it.)
    const g = S.slope(cx, cy), gl = Math.hypot(g[0], g[1]);
    let a0 = Infinity, a1 = -Infinity, c0 = Infinity, c1 = -Infinity;
    for (let i = 0; i < blk.length; i += 2) { const a = blk[i] * lx + blk[i + 1] * ly, c = -blk[i] * ly + blk[i + 1] * lx; a0 = Math.min(a0, a); a1 = Math.max(a1, a); c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
    let along = gl > 0.1 && c1 - c0 > 1.6 * short && Math.abs((g[0] * lx + g[1] * ly) / gl) < 0.5;
    let made = false;
    for (let tries = 0; tries < 3 && !made; tries++) {
      // (The cut: across the long side, or along it; through a place near the middle; turned and bent a little.)
      const f = 0.5 + (rnd() * 2 - 1) * 0.14, turn = (rnd() * 2 - 1) * bent * 14 * RAD, ct = Math.cos(turn), st = Math.sin(turn);
      const px = along ? cx + -ly * ((c0 + (c1 - c0) * f) - (-cx * ly + cy * lx)) : cx + lx * ((a0 + (a1 - a0) * f) - (cx * lx + cy * ly)), py = along ? cy + lx * ((c0 + (c1 - c0) * f) - (-cx * ly + cy * lx)) : cy + ly * ((a0 + (a1 - a0) * f) - (cx * lx + cy * ly));
      const dx0 = along ? lx : -ly, dy0 = along ? ly : lx, dx = dx0 * ct - dy0 * st, dy = dx0 * st + dy0 * ct, R = a1 - a0 + c1 - c0;
      let piece = clipLine(blk, [px - dx * R, py - dy * R, px + dx * R, py + dy * R]).sort((p, q) => segDist(px, py, p[0], p[1], p[p.length - 2], p[p.length - 1]) - segDist(px, py, q[0], q[1], q[q.length - 2], q[q.length - 1]))[0];
      if (!piece) { along = !along; continue; }
      const ends: Array<[number, number]> = [[piece[0], piece[1]], [piece[piece.length - 2], piece[piece.length - 1]]], used: Join[] = [];
      let fits = true;
      // (An end on a main street goes to one of that street's own joins.)
      for (const e of ends) {
        const m = mainAt(e[0], e[1]);
        if (m < 0) continue;
        let best: Join | null = null, bd = 0.6;
        for (const j of Q.joins) { if (j.m !== m || taken.has(j) || used.includes(j)) continue; const d = Math.hypot(j.x - e[0], j.y - e[1]) / j.J - (j.used ? 0.25 : j.row ? 0.2 : 0); if (d < bd) { bd = d; best = j; } }
        if (!best) { fits = false; break; }
        e[0] = best.x; e[1] = best.y; used.push(best);
      }
      if (!fits) { along = !along; continue; }
      const len = Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]);
      if (len < 12) { along = !along; continue; }
      const off = (rnd() * 2 - 1) * bent * 0.07 * len, mx = (ends[0][0] + ends[1][0]) / 2 - ((ends[1][1] - ends[0][1]) / len) * off, my = (ends[0][1] + ends[1][1]) / 2 + ((ends[1][0] - ends[0][0]) / len) * off;
      // (A hair past the block's edge at both ends, so that the cut passes right through.)
      const ex = (ends[1][0] - ends[0][0]) / len, ey = (ends[1][1] - ends[0][1]) / len;
      const parts = cutRing(blk, [ends[0][0] - ex * 0.05, ends[0][1] - ey * 0.05, mx, my, ends[1][0] + ex * 0.05, ends[1][1] + ey * 0.05]);
      // (No slivers: each part a fair share of the block and not a thin strip.)
      if (parts.length !== 2 || parts.some((p) => { const a = Math.abs(signedArea(p)); let per = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; per += Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]); } return a < 0.22 * area || a / (per * per) < 0.018; })) { along = !along; continue; }
      piece = [ends[0][0], ends[0][1], mx, my, ends[1][0], ends[1][1]];
      out.push({ geom: piece, cls: r.street });
      for (const j of used) taken.add(j);
      // (The bigger part first: the order is the same every time.)
      parts.sort((p, q) => Math.abs(signedArea(q)) - Math.abs(signedArea(p)));
      todo.push(parts[1], parts[0]);
      made = true;
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ a quarter

/** (D8045) Beside a street that stands no other is laid nearer than this, kerb to kerb, metres. */
export const BESIDE = 8;
interface QuarterMade { streets: NewThing[]; buildings: NewThing[]; blocks: number[][]; covered: number; notes: TownNotes }
const noNotes = (): TownNotes => ({ streetM: 0, mainM: 0, stepsM: 0, droppedM: 0, overM: 0, steepest: 0, closes: 0 });

/** One quarter, from its own seed and its own edges alone. */
function buildQuarter(S: Site, Q: Quarter, mains: TownLine[], all: boolean, times: { streets: number; buildings: number }): QuarterMade {
  const t0 = now(), rnd = mulberry(Q.seed), r = S.r, pat = S.N.pattern, notes = noNotes(), ring = Q.ring, n = ring.length / 2;
  const taken = new Set<Join>();
  const cands = !r.streets ? [] : pat === 'rings' ? ringStreets(S, Q) : pat === 'tangled' ? tangledStreets(S, Q, rnd, taken) : latticeStreets(S, Q, rnd);
  // Fitted to the quarter: inside it, off water, off what stands, off what may not be crossed.
  const pieces: Array<{ geom: number[]; cls: string }> = [], tips: number[] = [];
  for (const c of cands) {
    const half = S.widthOf(c.cls) / 2;
    if (c.tips) tips.push(...c.tips);
    for (const p of clipLine(ring, c.geom)) for (const run of cutWhere(p, (x, y) => S.wetNear(x, y, half + 2) || S.solidNear(x, y, half + 1) || S.barrierNear(x, y, half + 1), 3, 12)) pieces.push({ geom: run, cls: c.cls });
  }
  // Ends on a main street go to that street's own joins, the nearest first; an end that finds none stops short.
  const sideAt = (x: number, y: number): { d: number; main: number; off: number } => { let d = Infinity, main = -1, off = 0; for (let k = 0; k < n; k++) { const q = segDist(x, y, ring[k * 2], ring[k * 2 + 1], ring[((k + 1) % n) * 2], ring[((k + 1) % n) * 2 + 1]); if (q < d) { d = q; main = Q.lines[k]; off = Q.off[k]; } } return { d, main, off }; };
  const wants: Array<{ p: number; e: number; j: Join; d: number }> = [], open = new Set<string>();
  pieces.forEach((pc, p) => {
    for (const e of [0, pc.geom.length - 2]) {
      const x = pc.geom[e], y = pc.geom[e + 1], s = sideAt(x, y);
      if (s.d > 0.3 || s.main < 0) continue;
      // (D8047) A tangled street stands at the join it took already.
      if (taken.size && Q.joins.some((j) => j.m === s.main && taken.has(j) && Math.hypot(j.x - x, j.y - y) < 0.3)) continue;
      open.add(`${p}:${e}`);
      // (A place where a street ends across the main street is wanted a little more than one where none does.)
      for (const j of Q.joins) { if (j.m !== s.main || taken.has(j)) continue; const d = Math.hypot(j.x - x, j.y - y); if (d <= 0.6 * j.J) wants.push({ p, e, j, d: j.used ? d - 0.25 * j.J : d }); }
    }
  });
  wants.sort((a, b) => a.d - b.d || a.p - b.p || a.e - b.e);
  for (const w of wants) {
    if (!open.has(`${w.p}:${w.e}`) || taken.has(w.j)) continue;
    open.delete(`${w.p}:${w.e}`); taken.add(w.j);
    pieces[w.p].geom[w.e] = w.j.x; pieces[w.p].geom[w.e + 1] = w.j.y;
  }
  for (const id of open) {
    const [p, e] = id.split(':').map(Number), g = pieces[p].geom, L = lineLen(g);
    if (L < 8) { pieces[p].geom = []; continue; }
    const q = e === 0 ? pointAt(g, 3) : pointAt(g, L - 3);
    // (Pulled back from the main street: the stretch that led to it goes with the loose ends.)
    if (e === 0) { let k = 0; while (k + 5 < g.length && lineLen(g.slice(0, k + 4)) <= 3) k += 2; pieces[p].geom = [q[0], q[1], ...g.slice(k + 2)]; }
    else { let k = g.length - 2; while (k >= 4 && L - lineLen(g.slice(0, k)) <= 3) k -= 2; pieces[p].geom = [...g.slice(0, k), q[0], q[1]]; }
  }
  // What is on the map inside the quarter and stays: other lines, and main streets that end inside it.
  const fixed: Array<{ geom: number[]; cls: string; width: number }> = [];
  /** (Cut to the quarter, a line that ends on its edge keeps its own end to the centimetre.) */
  const within = (g: number[]) => { const all = clipLine(ring, g), n = g.length; for (const p of all) for (const [i, k] of [[0, 0], [p.length - 2, n - 2], [0, n - 2], [p.length - 2, 0]]) if (Math.hypot(p[i] - g[k], p[i + 1] - g[k + 1]) < 0.05) { p[i] = g[k]; p[i + 1] = g[k + 1]; } return all; };
  for (const l of S.ask.lines) {
    if (l.barrier) continue;
    for (const p of within(l.geom)) { if (lineLen(p) < 6) continue; const m = pointAt(p, lineLen(p) / 2); if (!l.main || sideAt(m[0], m[1]).d > 1) fixed.push({ geom: p, cls: l.cls, width: l.width }); }
  }
  for (const l of mains) { if (S.ask.lines.includes(l)) continue; for (const p of clipLine(ring, l.geom)) { if (lineLen(p) < 6) continue; const m = pointAt(p, lineLen(p) / 2); if (sideAt(m[0], m[1]).d > 1) fixed.push({ geom: p, cls: l.cls, width: l.width }); } }
  const closed = [...ring, ring[0], ring[1]], first = 1 + fixed.length;
  let kept = pieces.filter((p) => p.geom.length >= 4);
  // (D8045) None goes through a building the town built and the user changed since (looked at now that each has its place: beside its own street it stands well).
  const born = S.bornNear;
  if (born) kept = kept.flatMap((p) => { const half = S.widthOf(p.cls) / 4, runs = cutWhere(p.geom, (x, y) => born(x, y, half), 1.5, 12); return runs.length === 1 && Math.abs(lineLen(runs[0]) - lineLen(p.geom)) < 0.01 ? [p] : runs.map((geom) => ({ geom, cls: p.cls })); });
  // (D8045) No street runs beside one that stands there (a street the user drew or changed): that one is there for it.
  const beside = new Set(S.ask.lines.filter((l) => !l.main && !l.barrier).map((l) => l.cls + l.width)), stands = fixed.map((f) => (beside.has(f.cls + f.width) ? f : { ...f, geom: [] }));
  if (stands.some((f) => f.geom.length)) {
    const at = new Lines(stands), room = (cls: string) => (k: number) => (stands[k].width + S.widthOf(cls)) / 2 + BESIDE, most = Math.max(...stands.map((f) => f.width)) / 2 + 12 + BESIDE;
    kept = kept.flatMap((p) => clearOf(p.geom, at, room(p.cls), most, 12).map((geom) => ({ geom: geom.slice(), cls: p.cls })));
  }
  // Loose ends go (but closes made by design); streets too steep for their kind become steps or go; then again.
  for (let pass = 0; pass < 4; pass++) {
    const net = netOf([{ geom: closed }, ...fixed, ...kept], { reach: 0.5 });
    const deg = net.junctions.map((j) => j.stretches.length), gone = new Uint8Array(net.stretches.length);
    const isTip = (x: number, y: number) => { for (let i = 0; i < tips.length; i += 2) if (Math.hypot(tips[i] - x, tips[i + 1] - y) < 0.5) return true; return false; };
    const queue: number[] = [];
    net.junctions.forEach((j, i) => { if (deg[i] === 1 && !isTip(j.x, j.y)) queue.push(i); });
    while (queue.length) {
      const j = queue.pop()!;
      if (deg[j] !== 1) continue;
      const s = net.junctions[j].stretches.find((k) => !gone[k]);
      if (s === undefined || net.stretches[s].line < first) continue;
      gone[s] = 1;
      const st = net.stretches[s], other = st.from === j ? st.to : st.from;
      deg[j]--; deg[other]--;
      if (deg[other] === 1 && !isTip(net.junctions[other].x, net.junctions[other].y)) queue.push(other);
    }
    // (A short end that runs out to the outline in open land leads nowhere.)
    if (S.ask.trim && pass < 3) net.stretches.forEach((st, s) => {
      if (st.line < first || gone[s] || st.length >= S.ask.trim!) return;
      for (const [a, b] of [[st.from, st.to], [st.to, st.from]]) { const p = net.junctions[a], q = net.junctions[b], e = sideAt(p.x, p.y); if (e.d < 0.3 && e.main < 0 && sideAt(q.x, q.y).d > 1) { gone[s] = 1; return; } }
    });
    let changed = false;
    const next: Array<{ geom: number[]; cls: string }> = [];
    net.stretches.forEach((st, s) => {
      if (st.line < first) return;
      if (gone[s]) { changed = true; return; }
      let cls = kept[st.line - first].cls;
      const grade = gradeOf(S, st.geom);
      // (A street up to half as steep again as its kind likes stays, and is counted and said; steeper, it becomes steps or goes.)
      if (pass < 3 && grade > S.steepOf(cls) * 1.5 && cls !== STEPS) {
        changed = true;
        if (grade <= S.steepOf(STEPS) && (pat === 'tangled' || pat === 'slope' || st.length > 1.3 * Math.max(20, r.short))) { cls = STEPS; notes.stepsM += st.length; }
        else { notes.droppedM += st.length; return; }
      }
      // (Stretches of one street that follow on from each other are one street again.)
      const last = next[next.length - 1];
      if (last && last.cls === cls && (last as { line?: number }).line === st.line && Math.hypot(last.geom[last.geom.length - 2] - st.geom[0], last.geom[last.geom.length - 1] - st.geom[1]) < 1e-6) last.geom.push(...st.geom.slice(2));
      else next.push(Object.assign({ geom: st.geom.slice(), cls }, { line: st.line }));
    });
    kept = next.map((k) => ({ geom: k.geom, cls: k.cls }));
    if (!changed) break;
  }
  kept = kept.map((k) => ({ geom: plain(k.geom).map(r2), cls: k.cls })).filter((k) => k.geom.length >= 4);
  // (D8045) A street taken away by hand counted until here, so that every other one came out as before; now it goes.
  // (What of it lay in this quarter: a street across the main road, straight on from it, is another one.)
  const cut = (S.ask.cut ?? []).filter((g) => { const b = boxOf(g); return b[0] <= Q.box[2] && b[2] >= Q.box[0] && b[1] <= Q.box[3] && b[3] >= Q.box[1]; }).flatMap((g) => clipLine(ring, g)).filter((g) => lineLen(g) > 6);
  if (cut.length) {
    const at = new Lines(cut.map((geom) => ({ geom })));
    kept = kept.flatMap((k) => clearOf(k.geom, at, () => 2.5, 2.5).map((g) => (g === k.geom ? k : { geom: g.map(r2), cls: k.cls })));
  }
  // (Each is known by its place, whatever other streets there are.)
  const nameOf = (g: number[]) => { const m = pointAt(g, lineLen(g) / 2); return `s:${Q.key}:${Math.round(m[0])}_${Math.round(m[1])}`; };
  const streets: NewThing[] = kept.map((k) => ({ kind: 'road', props: { cls: k.cls, straight: true, pk: nameOf(k.geom) }, geom: k.geom }));
  for (const k of kept) {
    const L = lineLen(k.geom), grade = gradeOf(S, k.geom);
    notes.streetM += L;
    if (grade > S.steepOf(k.cls) * 1.02) { notes.overM += L; notes.steepest = Math.max(notes.steepest, grade); }
  }
  for (let i = 0; i < tips.length; i += 2) if (kept.some((k) => Math.hypot(k.geom[0] - tips[i], k.geom[1] - tips[i + 1]) < 0.5 || Math.hypot(k.geom[k.geom.length - 2] - tips[i], k.geom[k.geom.length - 1] - tips[i + 1]) < 0.5)) notes.closes++;
  times.streets += now() - t0;
  const made: QuarterMade = { streets, buildings: [], blocks: [], covered: 0, notes };
  // The blocks: read from the net of the quarter's edge and its streets, dead ends kept in the block they stand in.
  const t1 = now(), net = netOf([{ geom: closed }, ...fixed, ...kept], { reach: 0.5, spikes: true });
  /** A side of a block: how far its buildings' fronts stand from it, and whether it is a street at all (the part's outline is none). */
  const sideOf = (line: number, mx: number, my: number): { half: number; front: boolean } => {
    const front = (w: number) => Math.max(Math.max(0, r.fronts) / 2, w / 2 + 1.5);
    if (line >= first) return { half: front(S.widthOf(kept[line - first].cls)), front: true };
    if (line >= 1) return { half: front(fixed[line - 1].width), front: true };
    const at = sideAt(mx, my), m = at.main;
    return m < 0 ? (S.ask.edgeHalf !== undefined ? { half: Math.max(0.5, S.ask.edgeHalf), front: true } : { half: 1, front: false }) : { half: Math.max(0.5, front(mains[m].width) + (mains[m].side ? 0 : 1.5) - at.off), front: true };
  };
  const ghosts = new Set<NewThing>();
  for (const b of net.blocks) {
    if (b.area < 60 || !lies(b.ring, b.area, ring)) continue;
    made.blocks.push(b.ring.map(r2));
    if (all && r.buildings) made.covered += buildBlock(S, Q, b.ring, b.lines, sideOf, made.buildings, ghosts);
  }
  // The last look: where two buildings still stand in one another (at a sharp bend, where two sides' rows meet),
  // the later one is left out.
  if (made.buildings.length > 1) {
    const C = 60, grid = new Map<number, number[]>(), kept: NewThing[] = [], boxes: Box[] = [];
    for (const bd of made.buildings) {
      const g = bd.geom, bx: Box = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i + 1 < g.length; i += 2) { bx[0] = Math.min(bx[0], g[i]); bx[1] = Math.min(bx[1], g[i + 1]); bx[2] = Math.max(bx[2], g[i]); bx[3] = Math.max(bx[3], g[i + 1]); }
      let hit = false;
      const a0 = Math.floor(bx[0] / C), a1 = Math.floor(bx[2] / C), b0 = Math.floor(bx[1] / C), b1 = Math.floor(bx[3] / C);
      for (let a = a0; a <= a1 && !hit; a++) for (let c = b0; c <= b1 && !hit; c++) for (const j of grid.get(a * 100003 + c) ?? []) {
        const o = boxes[j];
        if (o[0] < bx[2] && bx[0] < o[2] && o[1] < bx[3] && bx[1] < o[3] && ringsOverlap(g, kept[j].geom, -0.06)) { hit = true; break; }
      }
      if (hit) { made.covered -= Math.abs(signedArea(g)); continue; }
      const k = kept.length;
      kept.push(bd); boxes.push(bx);
      for (let a = a0; a <= a1; a++) for (let c = b0; c <= b1; c++) { const key = a * 100003 + c; (grid.get(key) ?? grid.set(key, []).get(key)!).push(k); }
    }
    made.buildings = kept;
  }
  if (ghosts.size) made.buildings = made.buildings.filter((b) => !ghosts.has(b));
  times.buildings += now() - t1;
  return made;
}

// ------------------------------------------------------------------------------------------------ buildings

interface Side { pts: number[]; cum: number[]; len: number; half: number; front: boolean }
/** A place so far along a block's side, and the way the side runs there. */
function alongSide(s: Side, t: number): [number, number, number, number] {
  const c = s.cum;
  let i = 0;
  while (i + 2 < c.length && c[i + 1] < t) i++;
  const l = c[i + 1] - c[i] || 1, ex = (s.pts[i * 2 + 2] - s.pts[i * 2]) / l, ey = (s.pts[i * 2 + 3] - s.pts[i * 2 + 1]) / l, d = Math.max(0, Math.min(l, t - c[i]));
  return [s.pts[i * 2] + ex * d, s.pts[i * 2 + 1] + ey * d, ex, ey];
}

/** What `keep` says of a place that is taken (D8045). */
const SHADE = 2;
/**
 * A block's outline as its own ground alone has it (D8045): without the points on a straight side where a street of
 * the other side ends, begun at its westernmost corner. So its buildings depend on the block, and on no other.
 */
function blockItself(ring: readonly number[], lines: readonly number[]): { ring: number[]; lines: number[] } {
  const p: Array<[number, number, number]> = lines.map((l, k) => [r2(ring[k * 2]), r2(ring[k * 2 + 1]), l]);
  for (let k = 0; k < p.length && p.length > 3; k++) {
    const a = p[(k + p.length - 1) % p.length], b = p[(k + 1) % p.length], c = p[k], ux = c[0] - a[0], uy = c[1] - a[1], vx = b[0] - c[0], vy = b[1] - c[1], la = Math.hypot(ux, uy), lb = Math.hypot(vx, vy);
    if (la < 1e-6 || (a[2] === c[2] && ux * vx + uy * vy > 0 && Math.abs(ux * vy - uy * vx) / Math.max(1e-9, Math.hypot(ux + vx, uy + vy)) < 0.03)) { p.splice(k, 1); k = Math.max(-1, k - 2); }
    else if (lb < 1e-6 && k + 1 < p.length) { p.splice(k, 1); k = Math.max(-1, k - 2); }
  }
  // (A dead end's points come twice: then the one whose next point lies further west.)
  const before = (a: number, b: number): boolean => { for (let s = 0; s < 3; s++) { const u = p[(a + s) % p.length], v = p[(b + s) % p.length]; if (Math.abs(u[0] - v[0]) > 0.02) return u[0] < v[0]; if (Math.abs(u[1] - v[1]) > 0.02) return u[1] < v[1]; } return false; };
  let f = 0;
  for (let k = 1; k < p.length; k++) if (before(k, f)) f = k;
  const q = [...p.slice(f), ...p.slice(0, f)];
  return { ring: q.flatMap((v) => [v[0], v[1]]), lines: q.map((v) => v[2]) };
}
/** The middle of a block's ground. */
function blockMiddle(ring: readonly number[]): [number, number] {
  let x = 0, y = 0, s = 0;
  const ox = ring[0], oy = ring[1];
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) { const w = (ring[j] - ox) * (ring[i + 1] - oy) - (ring[i] - ox) * (ring[j + 1] - oy); x += (ring[j] + ring[i] - 2 * ox) * w; y += (ring[j + 1] + ring[i + 1] - 2 * oy) * w; s += w; }
  return Math.abs(s) < 1e-9 ? [ox, oy] : [ox + x / (3 * s), oy + y / (3 * s)];
}

/**
 * The buildings of one block, along its true sides (Fill's rules and numbers, D400 to D404, on any shape): wall to
 * wall in rows, each on its lot, round a court, or free in open ground. Returns the ground built on.
 */
function buildBlock(S: Site, Q: Quarter, ring0: number[], lines0: number[], sideOf: (line: number, mx: number, my: number) => { half: number; front: boolean }, out: NewThing[], ghosts: Set<NewThing>): number {
  const { ring, lines } = blockItself(ring0, lines0), r = S.r, n = ring.length / 2, paint = S.ask.paint ?? null, seed = S.ask.seed, [bx, by] = blockMiddle(ring);
  const rnd = mulberry(hashOf(`${Q.seed}|${Math.round(bx)},${Math.round(by)}`));
  // The sides: runs of the ring along one line, from corner to corner.
  const info: Array<{ half: number; front: boolean }> = [], segHalf = new Float64Array(n);
  for (let k = 0; k < n; k++) { const j = (k + 1) % n; info.push(sideOf(lines[k], (ring[k * 2] + ring[j * 2]) / 2, (ring[k * 2 + 1] + ring[j * 2 + 1]) / 2)); segHalf[k] = info[k].half; }
  const corner = (k: number): boolean => {
    const p = (k + n - 1) % n, q = (k + 1) % n;
    if (lines[p] !== lines[k] || info[p].front !== info[k].front) return true;
    const ax = ring[k * 2] - ring[p * 2], ay = ring[k * 2 + 1] - ring[p * 2 + 1], cx = ring[q * 2] - ring[k * 2], cy = ring[q * 2 + 1] - ring[k * 2 + 1], la = Math.hypot(ax, ay), lc = Math.hypot(cx, cy);
    return la < 1e-9 || lc < 1e-9 || (ax * cx + ay * cy) / (la * lc) < 0.866;
  };
  let k0 = 0;
  while (k0 < n && !corner(k0)) k0++;
  const sides: Side[] = [];
  for (let c = 0, k = k0 % n; c < n; ) {
    const s: Side = { pts: [ring[k * 2], ring[k * 2 + 1]], cum: [0], len: 0, half: info[k].half, front: info[k].front };
    do { const j = (k + 1) % n; s.len += Math.hypot(ring[j * 2] - ring[k * 2], ring[j * 2 + 1] - ring[k * 2 + 1]); s.pts.push(ring[j * 2], ring[j * 2 + 1]); s.cum.push(s.len); k = j; c++; } while (c < n && !corner(k));
    sides.push(s);
  }
  const m = sides.length, box = boxOf(ring);
  const inside = (x: number, y: number): boolean => {
    if (x < box[0] || x > box[2] || y < box[1] || y > box[3] || !pointInRing(ring, x, y)) return false;
    for (let k = 0; k < n; k++) { const j = (k + 1) % n, h = segHalf[k] - 0.02; if (Math.min(ring[k * 2], ring[j * 2]) - h > x || Math.max(ring[k * 2], ring[j * 2]) + h < x || Math.min(ring[k * 2 + 1], ring[j * 2 + 1]) - h > y || Math.max(ring[k * 2 + 1], ring[j * 2 + 1]) + h < y) continue; if (segDist(x, y, ring[k * 2], ring[k * 2 + 1], ring[j * 2], ring[j * 2 + 1]) < h) return false; }
    return true;
  };
  /**
   * Whether a building may stand: off water, off what stands, and, where "how dense" is painted, by lot (D405).
   * SHADE (D8045): its place is taken by something that stands, or was one that is gone: it counts for all that comes
   * after it and is not built, so that one building changed by hand changes no other.
   */
  const keep = (q: number[], qb: Box): 0 | 1 | typeof SHADE => {
    let mx = 0, my = 0, shade = false;
    for (let i = 0; i < q.length; i += 2) {
      const j = (i + 2) % q.length, ex = (q[i] + q[j]) / 2, ey = (q[i + 1] + q[j + 1]) / 2;
      mx += q[i] / (q.length / 2); my += q[i + 1] / (q.length / 2);
      if (S.wet(q[i], q[i + 1]) || S.wet(ex, ey)) return 0;
      if (!shade) shade = S.solidNear(q[i], q[i + 1], 1) || S.solidNear(ex, ey, 1) || S.barrierNear(q[i], q[i + 1], 1) || S.barrierNear(ex, ey, 1);
    }
    if (S.wet(mx, my) || !builtAt(paint, mx, my, seed)) return 0;
    // (D8047) A street that bends into the block does not run through a long building.
    for (let k = 0; k < n; k++) {
      const x = ring[k * 2], y = ring[k * 2 + 1], h = 0.4 * Math.max(segHalf[k], segHalf[(k + n - 1) % n]);
      if (x > qb[0] - h && x < qb[2] + h && y > qb[1] - h && y < qb[3] + h && (pointInRing(q, x, y) || lineDist(q, x, y) < h)) return 0;
    }
    return shade || S.solidNear(mx, my, 1) || S.barrierNear(mx, my, 1) || S.shutAt(q, qb) ? SHADE : 1;
  };
  // (The same settings are the same object: a square's buildings are kept with their settings written once.)
  // (The same settings are the same object through the whole quarter: things kept by the square kilometre write them once.)
  const propsBy = (Q as Quarter & { props?: Map<number, Record<string, unknown>> }).props ??= new Map<number, Record<string, unknown>>(), lo = S.N.floors[0], hi = Math.max(lo, S.N.floors[1]);
  // (The kinds of a mix are drawn by a lot of their own: a way without a mix builds what it always did.)
  const mix = S.N.mix ?? [], draw = mix.length ? mulberry(hashOf(`mix|${Q.seed}|${Math.round(bx)},${Math.round(by)}`)) : null;
  const kindNow = (): number => { if (!draw) return -1; let v = draw() * 100; for (let i = 0; i < mix.length; i++) { v -= mix[i].share; if (v < 0) return i; } return -1; };
  const props = (size: number): Record<string, unknown> => {
    // (Storeys by lot, the bigger the building the taller; few are very tall.)
    const k = kindNow(), cls = k < 0 ? r.kind : mix[k].kind, own = k >= 0 && !!S.ask.tall?.includes(cls);
    const lot = lo > 0 ? Math.round(lo + (hi - lo) * Math.min(1, Math.pow(rnd(), 2.4) * Math.max(0.6, Math.min(1.6, size)))) : 0, fl = own ? 0 : lot, at = fl + 1000 * (k + 1);
    let p = propsBy.get(at);
    if (!p) propsBy.set(at, (p = fl ? { cls, q: Q.key, floors: fl, sky: 1 } : { cls, q: Q.key }));
    return p;
  };
  const placed: Array<{ ring: number[]; side: number; box: Box }> = [];
  const clash = (q: number[], qb: Box, own: number, turned: boolean, gapOwn: number, gapOther: number): boolean => {
    for (const p of placed) {
      if (p.side === own && !turned) continue;
      const g = p.side === own ? gapOwn : gapOther;
      if (qb[0] > p.box[2] + g || qb[2] < p.box[0] - g || qb[1] > p.box[3] + g || qb[3] < p.box[1] - g) continue;
      if (ringsOverlap(q, p.ring, g)) return true;
    }
    return false;
  };
  /** Put a building in its place, if it may stand there: whether it took the place (a shade does). */
  const put = (q: number[], side: number, size: number): boolean => {
    const b = boxOf(q), k = keep(q, b);
    if (!k) return false;
    const t: NewThing = { kind: 'building', props: props(size), geom: q.map(r2) };
    placed.push({ ring: q, side, box: b }); out.push(t);
    if (k === SHADE) ghosts.add(t);
    return true;
  };
  const sig = Math.log(Math.max(1, r.unequal)) / 2.563, askew = Math.max(0, Math.min(45, r.askew ?? 0)) * RAD;
  const gauss = () => { let s = 0; for (let k = 0; k < 6; k++) s += rnd(); return (s - 3) / Math.sqrt(0.5); };
  let covered = 0;
  const fronts = sides.map((_, i) => i).filter((i) => sides[i].front);
  if (!fronts.length) return 0;
  if (r.stand === 'free') {
    // Free in open ground: sizes drawn until the block's share is reached, the biggest placed first, each by lot
    // along the block or across it, off the streets by the fronts and off the others by the gap; some against another.
    const blockArea = Math.abs(signedArea(ring)), target = (blockArea * Math.max(0, Math.min(90, r.cover ?? 20))) / 100, unit = Math.max(4, r.width * r.depth);
    const lead = sides[fronts.reduce((a, b) => (sides[b].len > sides[a].len ? b : a))], la = alongSide(lead, lead.len / 2), ax0 = la[2], ay0 = la[3];
    const want: number[] = [];
    for (let sum = 0; sum < target && want.length < 500; ) { const a = Math.min(blockArea * 0.4, target - sum + unit * 0.2, unit * Math.max(0.08, Math.min(9, Math.exp(gauss() * sig)))); want.push(a); sum += a; }
    want.sort((x, y) => y - x);
    const gap = Math.max(0.5, r.gap), joined = Math.max(0, Math.min(100, r.joined ?? 0)) * 0.75, onFront = Math.max(0, Math.min(100, r.onFront ?? 0));
    let all = 0;
    for (const i of fronts) all += sides[i].len;
    const free: Array<{ ring: number[]; cx: number; cy: number; fx: number; fy: number; hw: number; hd: number }> = [];
    for (const area of want) {
      const against = free.length > 0 && rnd() * 100 < joined, front = !against && rnd() * 100 < onFront;
      for (let tries = 0; tries < 160; tries++) {
        const k = Math.sqrt(area / unit) * (tries < 110 ? 1 : 0.8), hw = (r.width * k) / 2, hd = (r.depth * k) / 2;
        const host = against && tries < 60 ? free[Math.floor(rnd() * free.length)] : null;
        let fx: number, fy: number, cx: number, cy: number;
        if (host) {
          const end = rnd() < 0.5 ? 1 : -1, square = rnd() < 0.5;
          fx = square ? -host.fy : host.fx; fy = square ? host.fx : host.fy;
          const along = host.hw + (square ? hd : hw), side = (rnd() * 2 - 1) * Math.max(0, (square ? hw : hd) - host.hd) + (square ? 0 : (rnd() * 2 - 1) * Math.min(hd, host.hd) * 0.6);
          cx = host.cx + host.fx * end * along - host.fy * side; cy = host.cy + host.fy * end * along + host.fx * side;
        } else if (front && tries < 60) {
          let pick = rnd() * all, s = sides[fronts[0]];
          for (const i of fronts) { if (pick < sides[i].len) { s = sides[i]; break; } pick -= sides[i].len; }
          const p = alongSide(s, s.half + hw + rnd() * Math.max(0, s.len - 2 * s.half - 2 * hw));
          fx = p[2]; fy = p[3];
          cx = p[0] - fy * (s.half + hd + 0.01); cy = p[1] + fx * (s.half + hd + 0.01);
        } else {
          const across = rnd() < 0.5, turn = (rnd() * 2 - 1) * askew, ct = Math.cos(turn), st = Math.sin(turn), ax = across ? -ay0 : ax0, ay = across ? ax0 : ay0;
          fx = ax * ct - ay * st; fy = ax * st + ay * ct;
          cx = box[0] + rnd() * (box[2] - box[0]); cy = box[1] + rnd() * (box[3] - box[1]);
        }
        const gx = -fy, gy = fx;
        const q = [cx - fx * hw - gx * hd, cy - fy * hw - gy * hd, cx + fx * hw - gx * hd, cy + fy * hw - gy * hd, cx + fx * hw + gx * hd, cy + fy * hw + gy * hd, cx - fx * hw + gx * hd, cy - fy * hw + gy * hd];
        let ok = inside(cx, cy);
        for (let i = 0; i < 8 && ok; i += 2) ok = inside(q[i], q[i + 1]) && inside((q[i] + q[(i + 2) % 8]) / 2, (q[i + 1] + q[(i + 3) % 8]) / 2);
        for (let i = 0; i < free.length && ok; i++) if (ringsOverlap(q, free[i].ring, free[i] === host ? -0.05 : gap)) ok = false;
        if (!ok || !put(q, -1, area / unit)) continue;
        free.push({ ring: q, cx, cy, fx, fy, hw, hd });
        covered += 4 * hw * hd;
        break;
      }
    }
    return covered;
  }
  const depthRow = r.depth * (0.95 + 0.1 * rnd()), court = r.stand === 'court', lot = r.stand === 'lot';
  let longest = 0;
  for (const i of fronts) longest = Math.max(longest, sides[i].len);
  // (Rows and lots: the long sides first, so that the short ends take what is left. Round a court: in order.)
  if (!court) fronts.sort((a, b) => sides[b].len - sides[a].len || a - b);
  for (const si of fronts) {
    const s = sides[si], L = s.len, half = s.half, prev = sides[(si + m - 1) % m], next = sides[(si + 1) % m];
    if (L < half * 2 + r.width) continue;
    // (A short end of a block, where the recipe leaves the ends open.)
    if (!r.ends && L < Math.max(20, r.long) * 0.75 && L < longest * 0.6) continue;
    // (Wall to wall, off square: the side walls of a side lean alike, by lot, as lots laid out askew of their streets.)
    const lean = !lot && askew ? Math.tan((rnd() * 2 - 1) * askew) : 0;
    const t0 = prev.half + (court ? r.depth : 0) + Math.max(0, -lean) * r.depth, t1 = L - next.half - Math.max(0, lean) * r.depth, A = t1 - t0;
    if (A < r.width * 0.8) continue;
    const gap = Math.max(0.5, r.gap), slotW = lot ? r.width + gap : r.width, count = Math.max(1, Math.round(A / slotW));
    const ws: number[] = [], sizes: number[] = [];
    for (let k = 0; k < count; k++) { const g = gauss(); sizes.push(Math.exp(g * sig)); ws.push(lot ? Math.max(0.55, Math.min(2.2, Math.exp(g * sig * 0.4))) : Math.max(Math.max(0.5, Math.exp(-1.8 * sig)), Math.min(Math.exp(2.4 * sig), sizes[k]))); }
    // (Wall to wall, very unequal: a slice under half the usual width is no building of its own; it goes to its
    // neighbour. Fill's own engine leaves such slices 3 to 6 m wide between towers.)
    if (!lot && ws.length > 1) {
      const least = (0.45 * r.width * ws.reduce((x, y) => x + y, 0)) / A;
      for (let k = 0; k < ws.length && ws.length > 1; ) {
        if (ws[k] >= least) { k++; continue; }
        const to = k + 1 < ws.length ? k + 1 : k - 1;
        ws[to] += ws[k]; ws.splice(k, 1); sizes.splice(k, 1);
      }
    }
    const n = ws.length, ways = r.stand === 'row' && r.row > 0 ? Math.floor((n - 1) / r.row) : 0, WAY = 3;
    const fit = (A - ways * WAY) / ws.reduce((x, y) => x + y, 0);
    let t = t0;
    for (let k = 0; k < n; k++) {
      const slot = ws[k] * fit;
      if (ways && k > 0 && k % r.row === 0) t += WAY;
      const ta = t, tb = t + slot, mid = t + slot / 2;
      t += slot;
      if (lot) {
        // Each on its lot: a bigger house is wider, as far as its lot lets it, and deeper; turned off the street by lot.
        const size = sizes[k], turn = askew ? (rnd() * 2 - 1) * askew : 0;
        let w = Math.min(slot - gap, r.width * Math.sqrt(size)), d = Math.max(r.depth * 0.5, Math.min(r.depth * 2.2, (r.width * r.depth * size) / Math.max(1, w)));
        if (w < r.width * 0.6) d = Math.min(d, Math.max(r.depth * 0.5, w * 2.5));
        if (turn) { const ct = Math.cos(turn), st = Math.abs(Math.sin(turn)), fits = (slot - gap - d * st) / ct; if (fits < w && fits >= 2) { d = Math.min(r.depth * 2.2, (w * d) / fits); w = fits; } }
        if (w < r.width * 0.6) d = Math.min(d, Math.max(r.depth * 0.5, w * 2.5));
        if (w < 2 || rnd() * 100 < r.open) continue;
        const p = alongSide(s, mid), ex = p[2], ey = p[3], nx = -ey, ny = ex;
        for (let tries = 3; tries > 0; tries--, d *= 0.72, w = Math.min(w * 0.92, d * 2.2)) {
          const ct = Math.cos(turn), st = Math.sin(turn), hw = w / 2, hd = d / 2, fore = Math.abs(st) * hw + ct * hd;
          const cx = p[0] + nx * (half + fore), cy = p[1] + ny * (half + fore), fx = ex * ct + nx * st, fy = ey * ct + ny * st, gx = -ex * st + nx * ct, gy = -ey * st + ny * ct;
          const q = [cx - fx * hw - gx * hd, cy - fy * hw - gy * hd, cx + fx * hw - gx * hd, cy + fy * hw - gy * hd, cx + fx * hw + gx * hd, cy + fy * hw + gy * hd, cx - fx * hw + gx * hd, cy - fy * hw + gy * hd];
          let ok = true;
          for (let i = 0; i < 8 && ok; i += 2) ok = inside(q[i], q[i + 1]);
          if (!ok || clash(q, boxOf(q), si, true, 0.1, 0.5)) continue;
          if (put(q, si, size)) covered += w * d;
          break;
        }
        continue;
      }
      // Wall to wall: its side walls square to the street where they stand, so that houses share them round a bend.
      if (slot < 2 || rnd() * 100 < r.open) continue;
      const a = alongSide(s, ta), z = alongSide(s, tb);
      for (let tries = 0, d = court ? r.depth : depthRow; tries < 3; tries++, d *= 0.75) {
        const q = [a[0] - a[3] * half, a[1] + a[2] * half, z[0] - z[3] * half, z[1] + z[2] * half, z[0] - z[3] * (half + d) + z[2] * d * lean, z[1] + z[2] * (half + d) + z[3] * d * lean, a[0] - a[3] * (half + d) + a[2] * d * lean, a[1] + a[2] * (half + d) + a[3] * d * lean];
        // (On the inside of a sharp bend the side walls would cross behind the house: no house there.)
        let ok = true;
        for (let i = 0; i < 8 && ok; i += 2) { const j = (i + 2) % 8, l = (i + 4) % 8; ok = (q[j] - q[i]) * (q[l + 1] - q[j + 1]) - (q[j + 1] - q[i + 1]) * (q[l] - q[j]) > 0.05; }
        if (!ok) break;
        for (let i = 0; i < 8 && ok; i += 2) ok = inside(q[i], q[i + 1]);
        if (!ok || clash(q, boxOf(q), si, false, 0.1, court ? -0.05 : 0.5)) continue;
        if (put(q, si, sizes[k])) covered += slot * d;
        break;
      }
    }
  }
  return covered;
}

// ------------------------------------------------------------------------------------------------ the whole part

/** Build a part: its main streets where it has none, then each quarter. The same wishes give the same things. */
export function buildTown(ask: TownAsk): TownMade {
  const t0 = now(), S = siteOf(ask), all = ask.stage !== 'streets';
  const made: TownMade = { mains: [], streets: [], buildings: [], quarters: [], blocks: [], area: Math.abs(signedArea(ask.outline)), covered: 0, notes: noNotes(), ms: { mains: 0, streets: 0, buildings: 0, all: 0 } };
  if (ask.outline.length < 6) return made;
  const own = layMains(S);
  if (ask.sides) {
    // (A part of a town: its own main streets end on the town's streets at those streets' own points, and keep their module.)
    const n = ask.outline.length / 2, o = ask.outline;
    for (const l of own) {
      l.join = S.J;
      for (const e of [0, l.geom.length - 2]) {
        let d = 1, m = -1;
        for (let k = 0; k < n; k++) { if (ask.sides[k] < 0) continue; const q = segDist(l.geom[e], l.geom[e + 1], o[k * 2], o[k * 2 + 1], o[((k + 1) % n) * 2], o[((k + 1) % n) * 2 + 1]); if (q < d) { d = q; m = ask.sides[k]; } }
        if (m < 0) continue;
        const t = ask.lines[m], J = t.join ?? S.J, at = joinsOf(t.geom, J, m).map((j) => [j.x, j.y, Math.hypot(j.x - l.geom[e], j.y - l.geom[e + 1])]).sort((a, b) => a[2] - b[2])[0];
        if (at && at[2] < 0.6 * J && lineLen(l.geom) > 3 * J) { l.geom[e] = r2(at[0]); l.geom[e + 1] = r2(at[1]); }
      }
    }
  }
  const mains = [...ask.lines.filter((l) => l.main), ...own];
  made.mains = own.map((l, i) => ({ kind: 'road', props: { cls: l.cls, straight: true, pk: l.join ? streetMark(i, l.join, l.bay) : `m:${i}` }, geom: l.geom }));
  for (const l of own) { const L = lineLen(l.geom), g = gradeOf(S, l.geom); made.notes.mainM += L; if (g > S.steepOf(l.cls) * 1.02) { made.notes.overM += L; made.notes.steepest = Math.max(made.notes.steepest, g); } }
  const quarters = quartersOf(S, mains);
  made.ms.mains = now() - t0;
  const times = { streets: 0, buildings: 0 };
  for (const Q of quarters) {
    if (ask.only && Q.key !== ask.only) { made.quarters.push({ key: Q.key, ring: Q.ring.map(r2), area: Q.area, streets: 0, buildings: 0 }); continue; }
    const q = buildQuarter(S, Q, mains, all, times);
    made.quarters.push({ key: Q.key, ring: Q.ring.map(r2), area: Q.area, streets: q.streets.length, buildings: q.buildings.length });
    for (const s of q.streets) made.streets.push(s);
    for (const b of q.buildings) made.buildings.push(b);
    for (const b of q.blocks) made.blocks.push(b);
    made.covered += q.covered;
    const a = made.notes, b = q.notes;
    a.streetM += b.streetM; a.stepsM += b.stepsM; a.droppedM += b.droppedM; a.overM += b.overM; a.closes += b.closes; a.steepest = Math.max(a.steepest, b.steepest);
  }
  made.ms.streets = times.streets; made.ms.buildings = times.buildings; made.ms.all = now() - t0;
  return made;
}

/** What a build came to, in plain words (for the result line). */
export function townSaid(made: TownMade): string {
  const n = made.notes, km = (m: number) => (m >= 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`), parts: string[] = [];
  parts.push(`${made.buildings.length.toLocaleString('en')} building${made.buildings.length === 1 ? '' : 's'}`);
  parts.push(`${km(n.streetM + n.mainM)} of street${made.mains.length ? ` (${km(n.mainM)} of it main streets found over the ground)` : ''}`);
  if (made.quarters.length > 1) parts.push(`${made.quarters.length} quarters`);
  if (n.closes) parts.push(`${n.closes} close${n.closes === 1 ? '' : 's'}`);
  let s = parts.join(', ') + '.';
  if (n.stepsM + n.droppedM + n.overM > 0.5) s += ` The land is too steep for some of what was asked: ${[n.stepsM > 0.5 ? `${km(n.stepsM)} made steps` : '', n.droppedM > 0.5 ? `${km(n.droppedM)} left out` : '', n.overM > 0.5 ? `${km(n.overM)} still over its kind's limit (the steepest ${Math.round(n.steepest)} %)` : ''].filter(Boolean).join(', ')}.`;
  return s;
}
