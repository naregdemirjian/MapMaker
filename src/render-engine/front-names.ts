// Where a country's name stands while borders move (docs/research/borders/PLAN.md, section 12; D9011). For new work only.
//
// At rest a name stands where its country has the most room for it (label-place.ts). During a move it glided in a straight
// line from its place before to its place after, whatever the land between showed: over the sea, over land already taken,
// ahead of its own front; and it jumped where a further move set off or the first arrived. Here:
//  - The glide goes through the places at rest after each change still being shown, in the record's order, each change
//    counted by how much of its land has fallen and never more than the one before it. So nothing jumps where a move sets
//    off or arrives, however many overlap: a change that sets off counts nothing yet, one that has arrived counts whole.
//  - A name keeps to that glide for as long as it stands there on land shown as its country's, with room for it. Where it
//    does not, it stands at the nearest place that has the room: pushed on before a front that takes its land, held back
//    behind one that wins it land. It is as large as fits there.
//  - Where it would have to cross land or sea that is not its country's (its main land lies overseas now, a front has cut
//    its land in two), it fades out in the one place and in again in the other. With nothing left of its land it is gone.
//  - A picture's name depends on how far its country's moves have come, and on nothing else: the same scrubbed, played and
//    in a film.
//
// Worked out on a coarse grid over the land concerned, for at most thirteen moments between one setting off or arrival
// and the next; a picture reads between them. No grid is made where no moving land lies near a name's glide (most names).
import type { GeoProjection } from 'd3-geo';
import type { Vec3 } from '../geo-kernel/vec.ts';
import { compare } from '../core-time/index.ts';
import type { Assignment, CompiledTransition, FaceState } from '../temporal-engine/engine.ts';
import { levelAt, type FrontField } from './front-field.ts';
import { underOf } from './front-layers.ts';
import { easeOf } from './front-moves.ts';
import { blockHeightEm, textWidthEm } from './label-place.ts';

const RAD = Math.PI / 180;
const toVec = (lon: number, lat: number): Vec3 => { const a = lon * RAD, b = lat * RAD; return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)]; };
const lonLat = (v: Vec3): [number, number] => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [Math.atan2(v[1], v[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, v[2] / l))) / RAD]; };
const smooth = (x: number): number => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); };
/** The room a name of a size asks for: half the height of the widest shape like it that fits (label-place.ts lets a name spill a little). */
const roomFor = (font: number, high: number): number => (font * high) / (Math.SQRT2 * 1.15);

// ---- the land

/** What lies on a parcel, for one country: the moves under way on it, the upper first (`mine`: it gives the land to the country), and whether the land is the country's where none of them has come. */
export interface Stack { moves: ReadonlyArray<{ move: number; mine: boolean }>; base: boolean }

/** The cells of a grid in the plane: their size, the first one's corner, and how many. */
export interface Cells { s: number; x0: number; y0: number; nx: number; ny: number }

export interface GroundSource {
  /** The plane names are placed in (label-place.ts), and the cells of it that count. */
  projection: GeoProjection;
  cells: Cells;
  parcelAt(lon: number, lat: number): number;
  /** Null: never the country's while these moves are under way. */
  stackOf(parcel: number): Stack | null;
  /** When a move's front comes to a place (0 to 1). */
  levelAt(move: number, lon: number, lat: number): number;
  /** Whether a name's middle may stand there (null: anywhere). */
  onLand: ((lon: number, lat: number) => boolean) | null;
}

/** About how many cells a grid has. */
const CELLS = 2000;

/** The cells for a box of the plane. They have one of a row of sizes and lie on one lattice, so that the grids of the same land under other moves agree; `loose`: with some to spare, for a view that moves on. */
export function cellsFor(box: readonly [number, number, number, number], loose = false): Cells {
  const w = Math.max(1e-9, box[2] - box[0]), h = Math.max(1e-9, box[3] - box[1]);
  // (Long narrow land has at least ten cells across.)
  const want = Math.max(Math.min(Math.sqrt((w * h) / CELLS), Math.min(w, h) / 10), Math.sqrt((w * h) / (3 * CELLS)));
  const s = 2 ** (Math.round(2 * Math.log2(want)) / 2), step = loose ? 8 * s : s, x0 = Math.floor(box[0] / step) * step, y0 = Math.floor(box[1] / step) * step;
  const many = (l: number) => Math.max(1, Math.ceil(l / step)) * Math.round(step / s);
  return { s, x0, y0, nx: many(box[2] - x0), ny: many(box[3] - y0) };
}

/** A measure of the room at each cell, and how much of it a name asks for. */
export interface Room { room: Float32Array; need: number }

/** The land a country has, wins or loses while some moves are under way, on a coarse grid of the plane. */
export class Ground {
  readonly cells: Cells;
  readonly projection: GeoProjection;
  private readonly parcel: Int32Array;
  private readonly of: Int16Array;
  private readonly stacks: Stack[] = [];
  private readonly levels: Float32Array[] = [];
  private readonly land: Uint8Array;
  private readonly places: Float32Array;

  constructor(o: GroundSource) {
    const { s, x0, y0, nx, ny } = (this.cells = o.cells), n = nx * ny, at = new Map<Stack, number>();
    this.projection = o.projection;
    this.parcel = new Int32Array(n).fill(-1);
    this.of = new Int16Array(n).fill(-1);
    this.land = new Uint8Array(n);
    this.places = new Float32Array(2 * n);
    for (let j = 0, c = 0; j < ny; j++) for (let i = 0; i < nx; i++, c++) {
      const ll = o.projection.invert?.([x0 + (i + 0.5) * s, y0 + (j + 0.5) * s]);
      if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) continue;
      const f = o.parcelAt(ll[0], ll[1]), st = o.stackOf(f);
      this.parcel[c] = f; this.places[2 * c] = ll[0]; this.places[2 * c + 1] = ll[1];
      if (!st) continue;
      let k = at.get(st);
      if (k === undefined) { at.set(st, (k = this.stacks.length)); this.stacks.push(st); }
      this.of[c] = k;
      for (let d = 0; d < st.moves.length; d++) (this.levels[d] ??= new Float32Array(n))[c] = o.levelAt(st.moves[d].move, ll[0], ll[1]);
      if (!o.onLand || o.onLand(ll[0], ll[1])) this.land[c] = 1;
    }
  }

  /** The cells that show as the country's when each move has come so far (0 to 1). */
  shown(come: ArrayLike<number>): Uint8Array {
    const out = new Uint8Array(this.of.length);
    for (let c = 0; c < out.length; c++) {
      if (this.of[c] < 0) continue;
      const st = this.stacks[this.of[c]];
      let v = st.base;
      for (let d = 0; d < st.moves.length; d++) { const e = come[st.moves[d].move]; if (e >= 1 || (e > 0 && this.levels[d][c] <= e)) { v = st.moves[d].mine; break; } }
      if (v) out[c] = 1;
    }
    return out;
  }
  /** The cells on these parcels. */
  on(holds: (parcel: number) => boolean): Uint8Array {
    const known = new Map<number, number>();
    return Uint8Array.from(this.parcel, (f) => { let v = known.get(f); if (v === undefined) known.set(f, (v = f >= 0 && holds(f) ? 1 : 0)); return v; });
  }

  /** From the middle of each of these cells, how far it is to where they end, across counted `aspect` times shorter: the room there for a name's shape (0 beside them). */
  room(own: Uint8Array, aspect: number): Float32Array {
    const { nx, ny, s } = this.cells, far = new Float32Array(nx * ny), k = (s / aspect) * (s / aspect), q = s * s;
    for (let j = 0; j < ny; j++) {
      let d = 0;
      for (let i = 0, c = j * nx; i < nx; i++, c++) { d = own[c] ? d + 1 : 0; far[c] = d; }
      d = 0;
      for (let i = nx - 1, c = j * nx + i; i >= 0; i--, c--) { d = own[c] ? d + 1 : 0; if (d < far[c]) far[c] = d; }
    }
    // (Down each column: the lowest of the parabolas that stand on the rows, and on the grid's edges.)
    const f = new Float64Array(ny + 2), v = new Int32Array(ny + 2), z = new Float64Array(ny + 3);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) { const d = far[j * nx + i]; f[j + 1] = d * d * k; }
      f[0] = f[ny + 1] = 0;
      let m = 0;
      v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
      for (let j = 1; j < ny + 2; j++) {
        let x = (f[j] + q * j * j - f[v[m]] - q * v[m] * v[m]) / (2 * q * (j - v[m]));
        while (x <= z[m]) { m--; x = (f[j] + q * j * j - f[v[m]] - q * v[m] * v[m]) / (2 * q * (j - v[m])); }
        m++; v[m] = j; z[m] = x; z[m + 1] = Infinity;
      }
      m = 0;
      // (The middle of the next cell that is not one of them lies half a cell beyond where they end.)
      for (let j = 1; j <= ny; j++) { while (z[m + 1] < j) m++; const d = j - v[m], c = (j - 1) * nx + i; far[c] = own[c] ? Math.max(0.1 * s, Math.sqrt(q * d * d + f[v[m]]) - 0.5 * s) : 0; }
    }
    return far;
  }

  toPlane(v: Vec3): [number, number] | null { const p = this.projection(lonLat(v)); return p && Number.isFinite(p[0]) ? [p[0], p[1]] : null; }
  toVec(x: number, y: number): Vec3 | null { const ll = this.projection.invert?.([x, y]); return ll && Number.isFinite(ll[0]) ? toVec(ll[0], ll[1]) : null; }
  private cellAt(x: number, y: number): number { const { s, x0, y0, nx, ny } = this.cells, i = Math.floor((x - x0) / s), j = Math.floor((y - y0) / s); return i >= 0 && j >= 0 && i < nx && j < ny ? j * nx + i : -1; }
  /** The room at a place, read between the middles of the cells round it. */
  roomAt(room: Float32Array, x: number, y: number): number {
    const { s, x0, y0, nx, ny } = this.cells, u = (x - x0) / s - 0.5, v = (y - y0) / s - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const at = (p: number, r: number) => (p >= 0 && r >= 0 && p < nx && r < ny ? room[r * nx + p] : 0);
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  }
  /** Which cells a name's middle may stand in, `shows` telling what of them the view shows (asked for few of them, and kept). */
  stands(shows: ((lon: number, lat: number) => boolean) | null): (c: number) => boolean {
    if (!shows) return (c) => this.land[c] === 1;
    const known = new Uint8Array(this.land.length);
    return (c) => { if (!this.land[c]) return false; if (!known[c]) known[c] = shows(this.places[2 * c], this.places[2 * c + 1]) ? 2 : 1; return known[c] === 2; };
  }
  /** The most room a name's middle can have (`also`: where it has what it asks for by these). */
  most(room: Float32Array, stands: (c: number) => boolean, also: readonly Room[] = []): number { let best = 0; for (let c = 0; c < room.length; c++) if (room[c] > best && also.every((q) => q.room[c] >= q.need) && stands(c)) best = room[c]; return best; }
  /** The place nearest to one where a name's middle may stand with this much room (more than none) by each measure: that place itself where it may. */
  nearest(rooms: readonly Room[], stands: (c: number) => boolean, x: number, y: number): [number, number] | null {
    const { s, x0, y0, nx } = this.cells, first = rooms[0], fits = (px: number, py: number) => { const c = this.cellAt(px, py); return c >= 0 && rooms.every((q) => this.roomAt(q.room, px, py) >= q.need) && stands(c); };
    if (fits(x, y)) return [x, y];
    let best = -1, least = Infinity;
    for (let c = 0; c < first.room.length; c++) {
      if (first.room[c] < first.need) continue;
      const dx = x0 + ((c % nx) + 0.5) * s - x, dy = y0 + (Math.floor(c / nx) + 0.5) * s - y, d = dx * dx + dy * dy;
      if (d < least && rooms.every((q) => q.room[c] >= q.need) && stands(c)) { least = d; best = c; }
    }
    if (best < 0) return null;
    // (Between the middles of cells too: as near as the room allows, so that a name does not go in steps.)
    const cx = x0 + ((best % nx) + 0.5) * s, cy = y0 + (Math.floor(best / nx) + 0.5) * s;
    let lo = 0, hi = 1;
    for (let k = 0; k < 7; k++) { const t = (lo + hi) / 2; if (fits(cx + (x - cx) * t, cy + (y - cy) * t)) lo = t; else hi = t; }
    return [cx + (x - cx) * lo, cy + (y - cy) * lo];
  }
  /** Whether a straight way from one moment to the next lies on land shown as the country's: the first half of it at the first, the other at the second (but for a step here and there, no more than a cell). */
  joins(a: Uint8Array, b: Uint8Array, p: readonly [number, number], q: readonly [number, number]): boolean {
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (0.7 * this.cells.s));
    for (let k = 1, off = 0; k < n; k++) { const c = this.cellAt(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n); if (c >= 0 && (2 * k < n ? a : b)[c] && this.land[c]) off = 0; else if (++off > 1) return false; }
    return true;
  }
}

// ---- one name

/** A name at rest: its place after one of the changes being shown (or before the first of them). */
export interface RestPlace {
  pos: Vec3;
  /** Its size there (in the plane at scale 1), the width to height of its text, and the height of its lines in font sizes. */
  font: number; aspect: number; high: number;
  lines: readonly string[];
  /** The land its size is worked from, and that of the piece it stands in. */
  total: number; area: number;
}
/** Where a glide goes at a moment, and the name's shape there. */
export interface GlidePlace { pos: Vec3; font: number; aspect: number; high: number }
/** Which of the places at rest count in a stretch of time (from the first to the last), and which moves are under way in it and have arrived by then. */
export interface Among { first: number; last: number; on: readonly number[]; done: readonly number[] }

export interface NameSource {
  /** Before the first change, and after each, in the record's order. Null: it has no place then (its country holds nothing). */
  rests: ReadonlyArray<RestPlace | null>;
  /** Each change's land: so much of it falls to it once any of these moves has come (none named: it has fallen). */
  changes: ReadonlyArray<ReadonlyArray<{ area: number; by: readonly number[] }>>;
  /** The moves under way: how many of the changes were recorded before each, when it sets off and arrives (on one clock). */
  moves: ReadonlyArray<{ change: number; from: number; to: number; ease(raw: number): number }>;
  /** Which connected part of all the land concerned each place at rest stands in. */
  parts(s: Among): readonly number[];
  /** The land of one part; null: none of it near these places of the glide changes hands. */
  ground(s: Among, part: number, glide: readonly GlidePlace[]): Ground | null;
  /** Whether the view shows a place (null: it shows all of the land). */
  shows: ((lon: number, lat: number) => boolean) | null;
  /** Whether a parcel is the country's at one of the rests. */
  holds(rest: number, parcel: number): boolean;
  /** How large a name so much land asks for (in the plane at scale 1). */
  wanted(total: number): number;
}

export interface NamePlace { pos: Vec3; font: number; total: number; area: number; lines: readonly string[]; /** How clearly it is written (0: not at all; 1: fully). */ clear: number }

/** A place is worked out for this many moments (and one) in the time the quickest move takes. */
const MOMENTS = 12;
/** A name keeps so many times its own room between itself and what is not its country's, where there is as much; and as if it were so many times as tall. */
const MARGIN = 2.5, AIR = 3;
/** A name that has to leave one place for another fades out, and in, over so many of them. */
const FADE = 1.5;

/** The glide at a moment: how much each place at rest counts, and the part of the land it goes through. */
interface Glide extends GlidePlace { w: readonly number[]; part: number; lines: readonly string[]; total: number; area: number; clear: number }
/** A name's place at a moment, and the land it was worked out on. */
interface Moment extends NamePlace { part: number; wide: number; at: [number, number] | null; own: Uint8Array | null; ground: Ground | null }
/** A stretch of time with the same moves under way, from the last setting off to the first arrival. */
interface Span extends Among { from: number; to: number; n: number; moments: Array<Moment | null | undefined>; parts: readonly number[]; grounds: Map<number, Known | null> }
/** What is known of a part's land in a stretch: the room each place at rest has on the grid, for the name and for it with a line to spare above and below; how the name's size there stands to that; and where a name may stand. */
interface Known { ground: Ground; rests: Array<{ rest: number; room: number; air: number; fits: number }>; stands: (c: number) => boolean }

/** A country's name for as long as the same moves of its land are under way. */
export class NamePlan {
  private readonly o: NameSource;
  private readonly spans = new Map<string, Span>();

  constructor(o: NameSource) { this.o = o; }

  private span(on: readonly number[], done: readonly number[] = []): Span {
    const key = `${on.join(',')}|${done.join(',')}`;
    let s = this.spans.get(key);
    if (!s) {
      // (Counted as by the plan of that time itself: the changes from the earliest one under way on, none that has not set off.)
      const { moves, rests } = this.o, its = on.map((i) => moves[i]), waits = moves.filter((_, i) => !on.includes(i) && !done.includes(i));
      const from = Math.max(...its.map((m) => m.from)), to = Math.max(from + 1e-6, Math.min(...its.map((m) => m.to)));
      const among: Among = { on, done, first: Math.min(...its.map((m) => m.change)), last: Math.min(rests.length - 1, ...waits.map((m) => m.change)) };
      const n = Math.max(1, Math.min(MOMENTS, Math.round((MOMENTS * (to - from)) / Math.min(...its.map((m) => m.to - m.from)))));
      this.spans.set(key, (s = { ...among, from, to, n, moments: new Array<Moment | null | undefined>(n + 1), parts: this.o.parts(among), grounds: new Map() }));
    }
    return s;
  }
  private when(s: Span, j: number): number { return s.from + ((s.to - s.from) * j) / s.n; }

  /** How far each move has come at a moment of a stretch. */
  private come(s: Span, x: number): number[] { return this.o.moves.map((m, i) => (s.done.includes(i) ? 1 : !s.on.includes(i) || x <= m.from ? 0 : x >= m.to ? 1 : m.ease((x - m.from) / (m.to - m.from)))); }

  /** How much each place at rest counts at a moment: a change by how much of its land has fallen, never more than the one before it. */
  private weights(s: Span, x: number): number[] {
    const come = this.come(s, x), w: number[] = [];
    let before = 1;
    this.o.changes.forEach((its, i) => {
      let had = 0, all = 0;
      for (const l of its) { all += l.area; had += l.area * (l.by.length ? Math.max(...l.by.map((m) => come[m])) : 1); }
      const q = i < s.first ? 1 : i >= s.last ? 0 : Math.min(before, all > 0 ? had / all : 1);
      w.push(before - q);
      before = q;
    });
    w.push(before);
    return w;
  }

  /** The glide at a moment; null: the country has no place for its name. */
  private glide(s: Span, x: number): Glide | null {
    const { rests } = this.o, w = this.weights(s, x), parts = new Map<number, number>(), written = new Map<readonly string[], number>();
    let alive = 0, total = 0, area = 0;
    rests.forEach((r, i) => { if (r && w[i] > 0) { alive += w[i]; total += w[i] * r.total; area += w[i] * r.area; parts.set(s.parts[i], (parts.get(s.parts[i]) ?? 0) + w[i]); } });
    if (!(alive > 1e-6)) return null;
    // In the part that counts most, in the lines that count most there.
    const most = <T>(m: Map<T, number>): T => [...m].reduce((a, b) => (b[1] > a[1] ? b : a))[0], part = most(parts), p = [0, 0, 0];
    rests.forEach((r, i) => { if (r && w[i] > 0 && s.parts[i] === part) { for (let k = 0; k < 3; k++) p[k] += w[i] * r.pos[k]; written.set(r.lines, (written.get(r.lines) ?? 0) + w[i]); } });
    const lines = most(written), main = written.get(lines)!, l = Math.hypot(p[0], p[1], p[2]) || 1;
    let font = 0, aspect = 0, high = 0;
    rests.forEach((r, i) => { if (r && w[i] > 0 && s.parts[i] === part && r.lines === lines) { font += w[i] * r.font; aspect += w[i] * r.aspect; high += w[i] * r.high; } });
    return { w, pos: [p[0] / l, p[1] / l, p[2] / l], font: font / main, aspect: aspect / main, high: high / main, lines, part, total, area, clear: smooth(alive / 0.2) };
  }

  private groundOf(s: Span, part: number): Known | null {
    let got = s.grounds.get(part);
    if (got === undefined) {
      const ground = this.o.ground(s, part, Array.from({ length: s.n + 1 }, (_, j) => this.glide(s, this.when(s, j))).filter((g): g is Glide => g?.part === part));
      got = ground && { ground, rests: [], stands: ground.stands(this.o.shows) };
      if (ground) for (let i = s.first; i <= s.last; i++) {
        const r = this.o.rests[i], p = r && s.parts[i] === part ? ground.toPlane(r.pos) : null;
        if (!r || !p) continue;
        const own = ground.on((f) => this.o.holds(i, f)), room = ground.roomAt(ground.room(own, r.aspect), p[0], p[1]), air = ground.roomAt(ground.room(own, r.aspect / AIR), p[0], p[1]);
        // (Room for more than the size its land asks for is not always measured at rest.)
        got!.rests.push({ rest: i, room, air, fits: Math.max(r.font < 0.98 * this.o.wanted(r.total) ? 0.6 : 1, Math.min(1.6, room > 0 ? roomFor(r.font, r.high) / room : 1)) });
      }
      s.grounds.set(part, got);
    }
    return got;
  }

  /** The name's place at a moment of a stretch, apart from what comes before and after; null: none. */
  private place(s: Span, x: number): Moment | null {
    const g = this.glide(s, x);
    if (!g) return null;
    const known = this.groundOf(s, g.part), ground = known?.ground ?? null, at = ground ? ground.toPlane(g.pos) : null;
    const m: Moment = { pos: g.pos, font: g.font, total: g.total, area: g.area, lines: g.lines, clear: g.clear, part: g.part, wide: g.aspect * g.high, at, own: ground ? ground.shown(this.come(s, x)) : null, ground };
    // (Nothing on the move near it; or every change arrived or not begun: the place at rest, to the letter.)
    if (!known || !ground || g.w.some((w) => w > 1 - 1e-6)) return m;
    const room = ground.room(m.own!, g.aspect), best = ground.most(room, known.stands);
    if (!at || !(best > 0)) return null;
    let sum = 0, had = 0, free = 0, fits = 0;
    for (const r of known.rests) { const w = g.w[r.rest]; sum += w; had += w * r.room; free += w * r.air; fits += w * r.fits; }
    if (!(sum > 0)) return m;
    // The room it asks for: for the size its land asks for and a wide margin, but no more than nearly the most there is, nor than it has at rest. So too with a line to spare above and below.
    const { stands } = known, wants = roomFor(this.o.wanted(g.total), g.high) / (fits / sum), name: Room = { room, need: Math.max(1e-9, Math.min(MARGIN * wants, 0.85 * best, 0.97 * (had / sum))) };
    const tall = ground.room(m.own!, g.aspect / AIR), air: Room = { room: tall, need: Math.min(AIR * Math.min(wants, best), 0.85 * ground.most(tall, stands, [name]), 0.97 * (free / sum)) };
    const p = ground.nearest([name, air], stands, at[0], at[1]), v = p && ground.toVec(p[0], p[1]);
    return p && v ? { ...m, pos: v, at: p, font: (ground.roomAt(room, p[0], p[1]) * (fits / sum) * Math.SQRT2 * 1.15) / g.high } : null;
  }

  private moment(s: Span, j: number): Moment | null {
    let m = s.moments[j];
    if (m === undefined) {
      // Where a further move sets off, and where the first arrives, a stretch agrees with the one beside it: the name stands where it does without that move.
      const x = this.when(s, j), its = this.o.moves, beside = j === 0 ? s.on.filter((i) => its[i].from < s.from - 1e-6) : j === s.n ? s.on.filter((i) => its[i].to > s.to + 1e-6) : [];
      if (beside.length) {
        const got = this.read(this.span(beside, j ? [...s.done, ...s.on.filter((i) => !beside.includes(i))].sort((a, b) => a - b) : s.done), x), part = this.glide(s, x)?.part, ground = part === undefined ? null : this.groundOf(s, part)?.ground ?? null;
        m = got && { ...got, part: part ?? -1, ground, at: ground ? ground.toPlane(got.pos) : null, own: ground ? ground.shown(this.come(s, x)) : null };
      } else m = this.place(s, x);
      s.moments[j] = m;
    }
    return m;
  }
  /** Whether a name goes from its place at one moment to its place at the next over its country's own land, written alike. */
  private linked(s: Span, j: number): boolean {
    const a = this.moment(s, j), b = this.moment(s, j + 1);
    if (!a || !b) return !a && !b;
    if (a.part !== b.part || a.lines !== b.lines) return false;
    if (!a.ground || !a.at || !b.at) return true;
    return Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) <= Math.max(2.5 * a.ground.cells.s, Math.min(a.wide * a.font, b.wide * b.font)) && a.ground.joins(a.own!, b.own!, a.at, b.at);
  }

  /** The name's place at a moment of a stretch: a smooth curve through its moments; paler toward a time between two of them that do not go over into each other, and clearer again after it. */
  private read(s: Span, x: number): (NamePlace & { wide: number }) | null {
    const { n } = s, u = Math.max(0, Math.min(1, (x - s.from) / (s.to - s.from))) * n, mid = Math.min(n, Math.round(u)), here = this.moment(s, mid);
    if (!here) return null;
    let pale = 1, sum = 0, font = 0, total = 0, area = 0, clear = 0, wide = 0;
    for (let j = Math.max(0, mid - 2); j < Math.min(n, mid + 2); j++) { const d = Math.abs(u - (j + 0.5)), far = Math.min(FADE, u < j + 0.5 ? j + 0.5 : n - j - 0.5); if (d < far && !this.linked(s, j)) pale *= smooth(d / far); }
    const p = [0, 0, 0];
    for (const [j, k] of curve(u, mid, n)) {
      const m = k !== 0 && (j === mid || this.linked(s, Math.min(j, mid))) ? this.moment(s, j) : null;
      if (!m) continue;
      sum += k; font += k * m.font; total += k * m.total; area += k * m.area; clear += k * m.clear; wide += k * m.wide;
      for (let i = 0; i < 3; i++) p[i] += k * m.pos[i];
    }
    const l = Math.hypot(p[0], p[1], p[2]) || 1;
    return { pos: [p[0] / l, p[1] / l, p[2] / l], font: Math.max(0, font / sum), total: total / sum, area: area / sum, lines: here.lines, clear: (clear / sum) * pale, wide: wide / sum };
  }

  /** The name's place at a moment. Null: it has none. */
  at(x: number): NamePlace | null { return this.read(this.span(this.o.moves.map((_, i) => i)), x); }
}

/** A smooth curve's weights for the moments round one: exactly the first and the last at the ends. */
function curve(u: number, m: number, n: number): Array<[number, number]> {
  const x = u - m;
  if (n === 1 || Math.abs(x) > 0.5) return x === 0 ? [[m, 1]] : x > 0 ? [[m, 1 - x], [m + 1, x]] : [[m, 1 + x], [m - 1, -x]];
  const a = 0.5 * (0.5 - x) * (0.5 - x), c = 0.5 * (0.5 + x) * (0.5 + x), b = 1 - a - c;
  return m === 0 ? [[0, b + 2 * a], [1, c - a]] : m === n ? [[n - 1, a - c], [n, b + 2 * c]] : [[m - 1, a], [m, b], [m + 1, c]];
}

// ---- a layer's names

/** A move under way as a picture draws it. */
export interface MoveNow { a: Assignment; /** New work: its move's name; absent: made before the overhaul. */ move?: string; spec: CompiledTransition; /** How far it has come, eased, and before that. */ progress: number; raw?: number; advance: boolean; field?: FrontField | null }
/** A connected piece of a country's land, as names are placed in it. */
export interface PieceLike { box: readonly [number, number, number, number]; centreLon: number; total: number; area: number }
/** A name's place at rest in a piece: its size in the plane at scale 1. */
export interface Rest<P> { pos: readonly [number, number]; font: number; lines: string[]; piece: P }
/** The part of the plane in view, and whether a place is. */
export interface ViewPart { key: string; box(p: GeoProjection): [number, number, number, number] | null; shows(lon: number, lat: number): boolean }

/** One picture of a layer, for the names whose countries' land is on the move. */
export interface NamesNow<P extends PieceLike> {
  /** Names the record and the parcels. */
  record: string;
  /** What stays the same while the same moves are under way (names what is kept), and the states of its parcels. */
  snap: { after: ReadonlyMap<string, { faces: readonly number[] }>; groupOf: ReadonlyMap<number, { id: string }> };
  states: ReadonlyMap<number, FaceState>;
  moves: ReadonlyMap<string, MoveNow>;
  /** How long a move takes by the picture's clock (any unit, the same for all). */
  lengthOf(m: MoveNow): number;
  /** The change of a parcel recorded before one of them. */
  before(parcel: number, a: Assignment): Assignment | null;
  parcelAt(lon: number, lat: number): number;
  areaOf(parcel: number): number;
  /** Which connected part of these parcels each lies in. */
  partsOf(parcels: number[]): (parcel: number) => number;
  pieceOf(owner: string, parcels: number[]): P | null;
  inPiece(piece: P, lon: number, lat: number): boolean;
  /** Where a name's middle may stand (on land). */
  onLand: ((lon: number, lat: number) => boolean) | null;
  /** Names what pieces and planes depend on (land mask, projection). */
  kind: string;
  /** The plane names are placed in, turned to a longitude. */
  plane(centreLon: number): GeoProjection;
  /** Where the view shows only a part of these pieces: which (null: it shows them whole, or a name at rest stands outside it). */
  viewOf(rests: Array<Rest<P>>): ViewPart | null;
}

/** How a country's name is written: `rest` places it in a piece of its land as if nothing moved, `asks` tells how large a name so much land asks for (both in the plane at scale 1), `key` names what both depend on. */
export interface NameLook<P> { key: string; letterSpacing: number; rest(piece: P): Rest<P> | null; asks(total: number): number }

interface Under { moves: Array<{ group: string; a: Assignment; to: string | null }>; base: string | null }
interface Chain { all: Assignment[]; base: string | null }
interface Country<P> {
  groups: string[];
  /** Its piece before the first change and after each. */
  pieces: Array<P | null>;
  holds(rest: number, parcel: number): boolean;
  changes: Array<Array<{ area: number; by: number[] }>>;
  /** How many of its changes were recorded before each of its moves (a move of others' may be none of them). */
  changeOf: number[];
  /** Every parcel it holds at one of these rests. */
  all(first: number, last: number): number[];
  stacks: Map<number, Stack | null>;
  rests: { key: string; at: Array<Rest<P> | null> } | null;
}
interface Stretch { parcels: Map<number, Under>; by: Map<string, Set<string>>; concerned: Set<string>; chains: Map<number, Chain> | null; countries: Map<string, unknown>; plans: Map<string, NamePlan>; grounds: Map<string, Ground> }

export class MovingNames {
  private readonly kept = new WeakMap<object, Stretch>();
  /** A country's piece after a moment of the record. */
  private readonly pieces = new Map<string, unknown>();

  private stretch(now: NamesNow<PieceLike>): Stretch {
    let s = this.kept.get(now.snap);
    if (!s) {
      s = { parcels: new Map(), by: new Map(), concerned: new Set(), chains: null, countries: new Map(), plans: new Map(), grounds: new Map() };
      for (const [f, g] of now.snap.groupOf) {
        const st = now.states.get(f);
        if (!st?.transition || !st.assignment) continue;
        const under = underOf(st) ?? [], p: Under = { moves: [{ group: g.id, a: st.assignment, to: st.value }, ...under.map((u) => ({ group: u.move, a: u.a, to: u.a.value }))], base: under.length ? under[under.length - 1].from : st.transition.from };
        // (Land its new owner held already changes in the record alone.)
        if (p.moves.every((m) => m.to === p.base)) continue;
        s.parcels.set(f, p);
        for (const who of new Set([p.base, ...p.moves.map((m) => m.to)])) if (who) { let l = s.by.get(who); if (!l) s.by.set(who, (l = new Set())); for (const m of p.moves) l.add(m.group); }
      }
      for (const [id, groups] of s.by) if ([...groups].every((g) => now.moves.get(g)?.move !== undefined)) s.concerned.add(id);
      this.kept.set(now.snap, s);
    }
    return s;
  }

  /** The countries whose names go by the rule here: land of theirs is on the move, all of it as new work. */
  concerned(now: NamesNow<PieceLike>): ReadonlySet<string> { return this.stretch(now).concerned; }

  /** Whose land shows at a place now: how much of it is a country's own and how much another's (each 0 to 1, going over gently as a front passes). */
  sharesAt(now: NamesNow<PieceLike>, id: string, lon: number, lat: number): [own: number, other: number] {
    const f = now.parcelAt(lon, lat), p = this.stretch(now).parcels.get(f);
    if (!p) { const v = now.states.get(f)?.value; return [v === id ? 1 : 0, v && v !== id ? 1 : 0]; }
    let left = 1, own = 0, other = 0;
    const add = (v: string | null, w: number) => { if (v === id) own += w; else if (v) other += w; };
    for (const m of p.moves) { const g = now.moves.get(m.group), r = g ? smooth((g.progress - level(g, lon, lat) * (1 - 2 * SOFT)) / (2 * SOFT)) : 1; add(m.to, left * r); left *= 1 - r; if (left <= 0) break; }
    add(p.base, left);
    return [own, other];
  }

  /** What was recorded for each parcel since the first of the changes on their way. */
  private chains(now: NamesNow<PieceLike>, s: Stretch): Map<number, Chain> {
    if (!s.chains) {
      s.chains = new Map();
      let first: Assignment | null = null;
      for (const m of now.moves.values()) if (m.move !== undefined && (!first || compare(m.a.t, first.t) < 0)) first = m.a;
      if (first) for (const [f, st] of now.states) {
        let a = st.assignment;
        if (!a || compare(a.t, first.t) < 0) continue;
        const all: Assignment[] = [];
        for (; a && compare(a.t, first.t) >= 0; a = now.before(f, a)) all.push(a);
        s.chains.set(f, { all: all.reverse(), base: a ? a.value : null });
      }
    }
    return s.chains;
  }

  /** What is known of a country's land while these moves are under way. */
  private country<P extends PieceLike>(now: NamesNow<P>, s: Stretch, id: string): Country<P> {
    const key = `${id}|${now.kind}`, hit = s.countries.get(key) as Country<P> | undefined;
    if (hit) return hit;
    const groups = [...s.by.get(id)!].sort(), index = new Map(groups.map((g, i) => [g, i]));
    let first = now.moves.get(groups[0])!.a;
    for (const g of groups) { const a = now.moves.get(g)!.a; if (compare(a.t, first.t) < 0) first = a; }
    // Its changes since then, those of one moment together, each with the land it wins or loses by them.
    const moments = new Map<string, { a: Assignment; land: Map<string, { area: number; by: number[] }> }>();
    const turns = new Map<number, { was: boolean; to: Array<{ a: Assignment; mine: boolean }> }>();
    for (const [f, c] of this.chains(now, s)) {
      const size = now.areaOf(f);
      if (!(size > 0) || size > 2 * Math.PI) continue;
      let k = 0, mine = c.base === id;
      for (; k < c.all.length && compare(c.all[k].t, first.t) < 0; k++) mine = c.all[k].value === id;
      const its: { was: boolean; to: Array<{ a: Assignment; mine: boolean }> } = { was: mine, to: [] }, under = s.parcels.get(f);
      for (; k < c.all.length; k++) {
        const a = c.all[k];
        // (Of several of one moment the last.)
        if ((a.value === id) === mine || (k + 1 < c.all.length && compare(c.all[k + 1].t, a.t) === 0)) continue;
        its.to.push({ a, mine: (mine = !mine) });
        // (Fallen to it, or to any recorded after it there.)
        const by: number[] = [];
        let done = false;
        for (let q = k; q < c.all.length && !done; q++) { const m = under?.moves.find((x) => x.a.effectId === c.all[q].effectId && x.a.value === c.all[q].value), i = m && index.get(m.group); if (i === undefined) done = true; else by.push(i); }
        const day = `${a.t.day}:${a.t.ms}`, what = done ? '' : by.join(',');
        let e = moments.get(day);
        if (!e) moments.set(day, (e = { a, land: new Map() }));
        const l = e.land.get(what);
        if (l) l.area += size; else e.land.set(what, { area: size, by: done ? [] : by });
      }
      if (its.to.length) turns.set(f, its);
    }
    const steps = [...moments.values()].sort((x, y) => compare(x.a.t, y.a.t)), still = (now.snap.after.get(id)?.faces ?? []).filter((f) => !turns.has(f));
    let own: Set<number> | null = null;
    const turned = (i: number, t: { was: boolean; to: Array<{ a: Assignment; mine: boolean }> }): boolean => { let mine = t.was; for (const x of t.to) { if (i === 0 || compare(x.a.t, steps[i - 1].a.t) > 0) break; mine = x.mine; } return mine; };
    const sorted = (l: Iterable<number>) => [...l].sort((x, y) => x - y);
    const pieces = Array.from({ length: steps.length + 1 }, (_, i): P | null => {
      const t = steps[Math.max(0, i - 1)]?.a.t, name = `${now.record}|${key}|${t ? `${i ? 'after' : 'before'}|${t.day}:${t.ms}` : `|${still.length}`}`;
      let p = t ? (this.pieces.get(name) as P | null | undefined) : undefined;
      if (p === undefined) {
        const has = sorted([...still, ...[...turns].filter(([, x]) => turned(i, x)).map(([f]) => f)]);
        p = has.length ? now.pieceOf(id, has) : null;
      } else this.pieces.delete(name);
      this.pieces.set(name, p);
      if (this.pieces.size > 300) this.pieces.delete(this.pieces.keys().next().value!);
      return p;
    });
    const c: Country<P> = {
      groups, pieces, changes: steps.map((e) => [...e.land.values()]), stacks: new Map(), rests: null,
      changeOf: groups.map((g) => { const a = now.moves.get(g)!.a; return steps.filter((e) => compare(e.a.t, a.t) < 0).length; }),
      holds: (i, f) => { const t = turns.get(f); return t ? turned(i, t) : (own ??= new Set(still)).has(f); },
      all: (first, last) => sorted([...still, ...[...turns].filter(([, x]) => { for (let i = first; i <= last; i++) if (turned(i, x)) return true; return false; }).map(([f]) => f)]),
    };
    s.countries.set(key, c);
    return c;
  }

  /** Which of these places at rest lie in one connected part of all the land concerned: each place's part. */
  private partsAmong<P extends PieceLike>(now: NamesNow<P>, c: Country<P>, rests: Array<Rest<P> | null>, first: number, end: number): number[] {
    const out: number[] = [], names = new Map<number, number>();
    let last = -1, part: ((parcel: number) => number) | null = null;
    rests.forEach((r, i) => {
      out[i] = i;
      if (!r || i < first || i > end) return;
      const b = last >= 0 ? rests[last]! : null, a = last;
      last = i;
      if (!b) return;
      // (One of the two pieces holds both places: most of the time.)
      if (now.inPiece(b.piece, r.pos[0], r.pos[1]) || now.inPiece(r.piece, b.pos[0], b.pos[1])) { out[i] = out[a]; return; }
      part ??= now.partsOf(c.all(first, end));
      const of = (x: Rest<P>) => part!(now.parcelAt(x.pos[0], x.pos[1]));
      if (!names.has(of(b))) names.set(of(b), out[a]);
      out[i] = names.get(of(r)) ?? i;
      names.set(of(r), out[i]);
    });
    return out;
  }

  /** A name's place in this picture (null: it has none). */
  place<P extends PieceLike>(now: NamesNow<P>, id: string, look: NameLook<P>): NamePlace | null {
    const s = this.stretch(now), c = this.country(now, s, id);
    if (c.rests?.key !== look.key) c.rests = { key: look.key, at: c.pieces.map((p) => (p ? look.rest(p) : null)) };
    const rests = c.rests.at, there = rests.flatMap((r) => (r ? [r] : []));
    if (!there.length) return null;
    const moves = c.groups.map((g) => now.moves.get(g)!), raws = moves.map((m) => Math.max(0, Math.min(1, m.raw ?? m.progress)));
    // The clock of these moves: the quickest takes 1 and set off at 0.
    let lengths = moves.map((m) => now.lengthOf(m));
    if (!lengths.every((l) => l > 0 && Number.isFinite(l))) lengths = moves.map(() => 1);
    const q = lengths.indexOf(Math.min(...lengths)), x = raws[q], times = moves.map((m, i) => { const long = lengths[i] / lengths[q], from = x - raws[i] * long; return { from, to: from + long, m }; });
    const view = now.viewOf(there);
    const key = `${id}|${now.kind}|${look.letterSpacing}|${look.asks(1).toPrecision(4)}|${rests.map((r) => (r ? `${r.pos[0].toFixed(4)},${r.pos[1].toFixed(4)},${r.font.toPrecision(5)},${r.lines.join('/')}` : '-')).join(';')}|${times.map((t) => `${t.from.toFixed(3)},${t.to.toFixed(3)},${t.m.field?.nx ?? 0}`).join(';')}|${view?.key ?? ''}`;
    let plan = s.plans.get(key);
    if (!plan) {
      if (s.plans.size > 200) s.plans.clear();
      s.plans.set(key, (plan = new NamePlan(this.source(now, s, id, c, rests, look, times, view))));
    }
    return plan.at(x);
  }

  private source<P extends PieceLike>(now: NamesNow<P>, s: Stretch, id: string, c: Country<P>, at: Array<Rest<P> | null>, look: NameLook<P>, times: Array<{ from: number; to: number; m: MoveNow }>, view: ViewPart | null): NameSource {
    const { parcelAt, onLand } = now;
    /** What lies on a parcel, for this country (null: never its own). */
    const stackOf = (f: number): Stack | null => {
      let st = c.stacks.get(f);
      if (st === undefined) {
        const p = s.parcels.get(f);
        if (p) st = p.base === id || p.moves.some((m) => m.to === id) ? { moves: p.moves.map((m) => ({ move: c.groups.indexOf(m.group), mine: m.to === id })), base: p.base === id } : null;
        else st = now.states.get(f)?.value === id ? STILL : null;
        c.stacks.set(f, st);
      }
      return st;
    };
    const lines = new Map<string, readonly string[]>(), parts = new Map<string, number[]>();
    const rests = at.map((r): RestPlace | null => {
      if (!r) return null;
      const name = r.lines.join('\n'), high = blockHeightEm(r.lines.length);
      if (!lines.has(name)) lines.set(name, r.lines);
      return { pos: toVec(r.pos[0], r.pos[1]), font: r.font, aspect: Math.max(0.2, Math.max(...r.lines.map((l) => textWidthEm(l, false, look.letterSpacing))) / high), high, lines: lines.get(name)!, total: r.piece.total, area: r.piece.area };
    });
    const src: NameSource = {
      rests, changes: c.changes, wanted: look.asks, holds: c.holds, shows: view ? view.shows : null,
      moves: times.map(({ from, to, m }, i) => ({ change: c.changeOf[i], from, to, ease: (raw) => (m.spec.shot || m.spec.style === 'border' || m.spec.style === 'advance' || m.spec.style === 'dissolve' ? easeOf(m.spec.easing, raw) : raw) })),
      parts: ({ first, last }) => { const k = `${first},${last}`; let p = parts.get(k); if (!p) parts.set(k, (p = this.partsAmong(now, c, at, first, last))); return p; },
      ground: (span, part, glide) => {
        const its = src.parts(span), there = at.flatMap((r, i) => (r && its[i] === part && i >= span.first && i <= span.last ? [r] : []));
        // (The plane of the first of its places in that part, turned by whole tens of degrees: the same for the next moves of this land.)
        const lon = 10 * Math.round(there[0].piece.centreLon / 10), plane = now.plane(lon);
        /** Whether a place is the country's, with none of the moves under way on it. */
        const calm = (x: number, y: number): boolean | null => { const st = stackOf(parcelAt(x, y)); if (!st) return false; for (const m of st.moves) { if (span.done.includes(m.move)) return m.mine; if (span.on.includes(m.move)) return null; } return st.base; };
        if (glide.every((p) => quiet(p, plane, calm))) return null;
        const box = boxOf(there.map((r) => r.piece.box), plane, view), cells = box && cellsFor(box, !!view);
        if (!cells) return null;
        const key = `${id}|${now.kind}|${lon}|${cells.s}|${cells.x0}|${cells.y0}|${cells.nx}|${cells.ny}|${times.map((t) => t.m.field?.nx ?? 0).join(',')}`;
        let g = s.grounds.get(key);
        if (!g) {
          g = new Ground({ projection: plane, cells, parcelAt, stackOf, levelAt: (m, x, y) => level(times[m].m, x, y), onLand });
          if (s.grounds.size > 60) s.grounds.clear();
          s.grounds.set(key, g);
        }
        return g;
      },
    };
    return src;
  }
}

const STILL: Stack = { moves: [], base: true };
/** How wide a front is for a small name's box (sharesAt), in shares of the move. */
const SOFT = 0.05;
/** When a move comes to a place: its front, or about half-way for one that comes to all of its land alike (a fade, patches; no round number: another change often sets off just half-way through). */
const level = (m: MoveNow, lon: number, lat: number): number => (m.advance && m.field && m.spec.style !== 'dissolve' ? between(m.field, lon, lat) : 0.4871);
/** A front's field read between the middles of its cells (levelAt reads the cell a place lies in). */
function between(f: FrontField, lon: number, lat: number): number {
  const turn = 360 * Math.round((f.west + (f.nx * f.dlon) / 2 - lon) / 360), u = (lon + turn - f.west) / f.dlon - 0.5, v = (f.north - lat) / f.dlat - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  let sum = 0, all = 0;
  for (const [p, q, w] of [[i, j, (1 - a) * (1 - b)], [i + 1, j, a * (1 - b)], [i, j + 1, (1 - a) * b], [i + 1, j + 1, a * b]]) { const c = q * f.nx + p; if (p >= 0 && q >= 0 && p < f.nx && q < f.ny && f.inside[c] && Number.isFinite(f.at[c])) { sum += w * f.at[c]; all += w; } }
  return all > 1e-6 ? sum / all : levelAt(f, lon, lat);
}

/** The box of the plane that holds these boxes of longitudes and latitudes, as far as the view shows them. */
function boxOf(boxes: Array<readonly [number, number, number, number]>, plane: GeoProjection, view: ViewPart | null): [number, number, number, number] | null {
  let b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [w, so, e, no] of boxes) for (let k = 0; k <= 8; k++) for (const [lon, lat] of [[w + ((e - w) * k) / 8, so], [w + ((e - w) * k) / 8, no], [w, so + ((no - so) * k) / 8], [e, so + ((no - so) * k) / 8]]) {
    const p = plane([lon, Math.max(-85, Math.min(85, lat))]);
    if (p && Number.isFinite(p[0]) && Number.isFinite(p[1])) b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])];
  }
  const seen = view?.box(plane);
  if (seen) b = [Math.max(b[0], seen[0]), Math.max(b[1], seen[1]), Math.min(b[2], seen[2]), Math.min(b[3], seen[3])];
  return b[2] > b[0] && b[3] > b[1] ? b : null;
}

/** Whether a name at a place of its glide stands on its country's own land with nothing on the move beneath it (`calm`: true: its own, null: on the move). */
function quiet(g: GlidePlace, plane: GeoProjection, calm: (lon: number, lat: number) => boolean | null): boolean {
  const ll = lonLat(g.pos), p = plane(ll);
  if (!p || !calm(ll[0], ll[1])) return false;
  const r = 1.15 * roomFor(g.font, g.high);
  for (let q = 0; q < 16; q++) { const c = Math.cos((q * Math.PI) / 8), h = Math.sin((q * Math.PI) / 8); for (const z of [0.55, 1]) { const at = plane.invert?.([p[0] + c * r * g.aspect * z, p[1] + h * r * z]); if (at && calm(at[0], at[1]) === null) return false; } }
  return true;
}
