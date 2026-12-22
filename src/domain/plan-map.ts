// The plan's own map (D662, D668): countries cut in two, drawn, joined and taken for a note, beside the project's.
//
// The project is only read: all of it is done on a copy of its parcels (World.copyFor), kept as long as the project stays
// as it is. A note keeps what differs from the project (PlanLand): the countries each country took whole, and the land it
// has beyond that, as outlines. From these who holds each parcel is worked out anew, so taking a step back is showing the
// note as it was, and what is mended in the project later shows in every plan of it. The copy may be cut further than the
// note in hand asks for (by another note, or by a step taken back): a line with one owner on both sides is not seen.
import { instant } from '../core-time/index.ts';
import type { Arrangement, PathStep } from '../geo-kernel/arrangement.ts';
import { angle, arcDirectionAtEnd, cross, e7ToVec, normalize, slerp, vecToLonLat, E7, type Vec3 } from '../geo-kernel/vec.ts';
import { Engine, leafDescendants, type EngineKept, type FaceState, type StateDelta } from '../temporal-engine/engine.ts';
import { MAIN_BRANCH, type EntityRow } from '../world-model/schema.ts';
import type { World } from '../world-model/world.ts';
import { entityStyle, facesInside, ownerReader, PALETTE } from './commands.ts';
import { planId, type PlanLand, type PlanMap } from './plan.ts';

/** Is there land at a place (none: the map has no sea, or it is not known)? */
export type OnLand = (lon: number, lat: number) => boolean;
export const changesLand = (m: PlanMap | undefined): m is PlanMap => !!m && (!!m.coasts || m.lands.length > 0);

// ---------------------------------------------------------------------------------------------------------------------
// Outlines, as a note keeps them.

const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALUE = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) VALUE[DIGITS.charCodeAt(i)] = i;
/** A ring of longitudes and latitudes in ten-millionths of a degree (in turn), as a short text: each place by its step from the one before. */
export function packRing(r: readonly number[]): string {
  let out = '', x = 0, y = 0;
  const put = (d: number) => { let n = d < 0 ? -2 * d - 1 : 2 * d; while (n >= 32) { out += DIGITS[32 + (n % 32)]; n = Math.floor(n / 32); } out += DIGITS[n]; };
  for (let i = 0; i + 1 < r.length; i += 2) { put(r[i] - x); put(r[i + 1] - y); x = r[i]; y = r[i + 1]; }
  return out;
}
/** The ring again (none for a text that is not one). */
export function unpackRing(s: string): number[] {
  const out: number[] = [];
  let n = 0, unit = 1;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i), v = c < 128 ? VALUE[c] : -1;
    if (v < 0 || unit > 2 ** 40) return [];
    n += (v % 32) * unit;
    if (v >= 32) { unit *= 32; continue; }
    out.push((n % 2 ? -(n + 1) / 2 : n / 2) + (out.length >= 2 ? out[out.length - 2] : 0));
    n = 0; unit = 1;
  }
  return unit === 1 && out.length % 2 === 0 ? out : [];
}

/** How finely a kept outline is cut in again (radians): as finely as the map can hold it. */
const FINEST = 5e-9;
const ringsOf = (land: readonly string[]): Vec3[][] => land.map(unpackRing).filter((r) => r.length >= 6).map((r) => Array.from({ length: r.length / 2 }, (_, i) => e7ToVec(r[2 * i], r[2 * i + 1])));

/** The outline of some parcels taken together: closed rings, the parcels on their left. */
function outlineOf(arr: Arrangement, faces: ReadonlySet<number>): string[] {
  const t = arr.topology(), edges: number[] = [], leaving = new Map<number, number[]>();
  const from = (h: number) => { const s = arr.segments.get(h >> 1)!; return (h & 1) === 0 ? s.a : s.b; };
  for (const f of faces) for (const c of t.facesCycles.get(f) ?? []) for (const h of t.cycles.get(c)!) {
    if (faces.has(arr.halfEdgeFace(h ^ 1))) continue;
    edges.push(h);
    const l = leaving.get(from(h));
    if (l) l.push(h); else leaving.set(from(h), [h]);
  }
  const used = new Set<number>(), out: string[] = [];
  for (const first of edges) {
    if (used.has(first)) continue;
    const ring: number[] = [], start = from(first);
    for (let h: number | undefined = first; h !== undefined;) {
      used.add(h);
      const v = arr.vertices.get(from(h))!, to = from(h ^ 1);
      ring.push(v.lon, v.lat);
      h = to === start ? undefined : leaving.get(to)?.find((g) => !used.has(g));
    }
    if (ring.length >= 6) out.push(packRing(ring));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// How much land some parcels hold.

type Ring = Array<[number, number]>;
/** A ring in one run of longitudes; null for one that goes round a pole. */
function unrolled(r: Ring): Ring | null {
  let x = r[0][0];
  const out = r.map(([lon, lat]): [number, number] => { while (lon - x > 180) lon -= 360; while (x - lon > 180) lon += 360; x = lon; return [lon, lat]; });
  return Math.abs(x - out[0][0]) > 180 ? null : out;
}
/**
 * The land in some parcels (steradians, about). Parcels may reach out over the sea, where nothing is seen of them: only
 * land counts, looked for at some places evenly over them. All of them, where land cannot be told from sea.
 */
export function landIn(arr: Arrangement, faces: Iterable<number>, onLand: OnLand | null): number {
  const list = [...faces];
  let whole = 0;
  for (const f of list) whole += arr.faceArea(f);
  if (!onLand || !list.length) return whole;
  const rings: Ring[] = [];
  let mid = 0;
  for (const f of list) for (const r of arr.faceRingsLonLat(f)) {
    const u = unrolled(r);
    if (!u) return whole;
    const m = (Math.min(...u.map((p) => p[0])) + Math.max(...u.map((p) => p[0]))) / 2;
    if (!rings.length) mid = m;
    const k = 360 * Math.round((mid - m) / 360);
    rings.push(k ? u.map(([x, y]): [number, number] => [x + k, y]) : u);
  }
  let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
  for (const r of rings) for (const [x, y] of r) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  if (!(e > w) || !(n > s) || e - w > 360) return whole;
  const ROWS = 160, COLS = 200, dy = (n - s) / ROWS, dx = (e - w) / COLS, at: number[][] = Array.from({ length: ROWS }, () => []);
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const [ax, ay] = r[i], [bx, by] = r[(i + 1) % r.length], lo = Math.min(ay, by), hi = Math.max(ay, by);
    for (let q = Math.max(0, Math.ceil((lo - s) / dy - 0.5)); q < ROWS; q++) { const y = s + (q + 0.5) * dy; if (y >= hi) break; at[q].push(ax + ((y - ay) / (by - ay)) * (bx - ax)); }
  }
  let sum = 0;
  at.forEach((xs, q) => {
    xs.sort((a, b) => a - b);
    const y = s + (q + 0.5) * dy;
    let here = 0;
    for (let i = 0; i + 1 < xs.length; i += 2) for (let c = Math.max(0, Math.ceil((xs[i] - w) / dx - 0.5)); c < COLS; c++) { const x = w + (c + 0.5) * dx; if (x >= xs[i + 1]) break; if (onLand(x, y)) here++; }
    sum += here * Math.cos((y * Math.PI) / 180);
  });
  return sum * dx * dy * (Math.PI / 180) ** 2;
}

// ---------------------------------------------------------------------------------------------------------------------
// Colours.

/** How a colour looks beside another, for telling countries apart (0 to 255 each way). */
function tone(c: string): [number, number, number] {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c);
  const [r, g, b] = m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [128, 128, 128], y = 0.3 * r + 0.59 * g + 0.11 * b;
  return [y * 0.45, (b - y) * 1.1, (r - y) * 1.3];
}
/** Two colours this far apart are told apart at a glance. */
const APART = 90;
/** The software's colour for a new country: one well apart from its neighbours' (as far as may be, where none is), and of those the one that the other countries of the map have least. */
export function colourBeside(neighbours: readonly string[], others: readonly string[] = []): string {
  const away = (a: string, b: string): number => { const p = tone(a), q = tone(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const ranked = PALETTE.map((c) => {
    const far = others.map((o) => away(c, o));
    return { c, near: Math.min(APART, ...neighbours.map((n) => away(c, n))), like: far.filter((d) => d < 25).length, far: Math.min(...far, 1e3) };
  });
  return ranked.reduce((a, b) => (b.near !== a.near ? b.near > a.near : b.like !== a.like ? b.like < a.like : b.far > a.far) ? b : a).c;
}

// ---------------------------------------------------------------------------------------------------------------------
// The map of a note.

/** A planned border: its line, in degrees. */
export type PlanBorder = Array<[number, number]>;

/** A country in a colour of its own, whatever its group's is. */
export const ownColour = (e: EntityRow, color: string): { color: string; style?: string } => ({ color, ...(e.group_id ? { style: JSON.stringify({ ...entityStyle(e), ownColor: true }) } : {}) });
/** Who holds each parcel before the land each country has beyond its own is given: as in the project (`base`), whole countries taken; none on a map of coasts only. */
export function beforeOn(map: PlanMap, base: (face: number) => string | null): (face: number) => string | null {
  const taken = new Map(map.lands.flatMap((l) => (l.takes ?? []).map((id): [string, string] => [id, l.id])));
  return (f) => { const b = map.coasts ? null : base(f); return b === null ? null : taken.get(b) ?? b; };
}
/** Who holds each parcel on a note's map: as `before` says, then the land beyond, in the order of its countries (`within`: the parcels in some outlines, cut in already). */
export function ownersOn(map: PlanMap, faces: Iterable<number>, before: (face: number) => string | null, within: (land: readonly string[]) => Iterable<number>): Map<number, string | null> {
  const of = new Map<number, string | null>();
  for (const f of faces) of.set(f, before(f));
  for (const l of map.lands) if (l.land) for (const f of within(l.land)) of.set(f, l.id);
  return of;
}
/**
 * The outlines of some lands cut into a map by `insert` (null: they could not be), and the parcels in each: all of them at
 * once, much quicker than one by one. Where they do not go in together, or one was too small to be there, each by itself.
 */
export function cutLands(arr: Arrangement, lands: ReadonlyArray<readonly string[]>, insert: (rings: Vec3[][], snap: number) => PathStep[][] | null): Array<Iterable<number>> {
  const rings = lands.map(ringsOf), all = lands.length > 1 ? insert(rings.flat(), FINEST) : null, inside = (paths: PathStep[][] | null) => (paths && facesInside(arr, paths.flat())) ?? [];
  let at = 0;
  if (all?.length === rings.reduce((n, r) => n + r.length, 0)) return rings.map((r) => inside(all.slice(at, (at += r.length))));
  return rings.map((r) => {
    // (As finely as the map allows; a little less so where the project's borders came to lie in its way since.)
    let paths: PathStep[][] | null = null;
    for (let snap = FINEST; r.length && !paths && snap < 1e-5; snap *= 10) paths = insert(r, snap);
    return inside(paths);
  });
}

/** A world with a note's own countries, names and colours in it, and the names it gives. */
export function named(w: World, lands: readonly PlanLand[]): { world: World; names: Map<string, string> } {
  const rows = new Map(w.rows('entity').map((r) => [r.id, r])), names = new Map<string, string>();
  for (const l of lands) {
    const was = rows.get(l.id);
    if (!was && !l.made) continue;
    const row: EntityRow = was ?? { id: l.id, type_id: 'polity', branch_id: MAIN_BRANCH, name: '', color: PALETTE[0], notes: '', created_seq: 1e9, style: '{}', group_id: '' };
    rows.set(l.id, { ...row, name: l.name ?? row.name, ...(l.colour !== undefined ? ownColour(row, l.colour) : {}) });
    if (l.name !== undefined || l.made) names.set(l.id, l.name ?? '');
  }
  return { world: w.withRows('entity', rows.values(), Engine.newStamp()), names };
}

/** Whose all of it is when the border between two goes: (D672) one with a name before one the plan made and nobody has named; else the larger's. */
export function stayer(lands: readonly PlanLand[], a: string, b: string, size: (id: string) => number): string {
  const bare = (id: string) => lands.some((l) => l.id === id && l.made && !l.name?.trim());
  return bare(a) !== bare(b) ? (bare(a) ? b : a) : size(a) >= size(b) ? a : b;
}

/** The map as a note has it: the world and the engine to draw it with, and who holds what. */
export class PlanView {
  readonly ground: PlanGround;
  readonly map: PlanMap;
  /** The project's engine it is seen through. */
  readonly below: Engine;
  readonly world: World;
  readonly engine: Engine;
  private readonly base: (face: number) => string | null;
  /** Who holds a parcel before the land each country has beyond its own is given. */
  readonly before: (face: number) => string | null;
  private readonly taken = new Map<string, string>();
  private own: { at: number; of: Map<number, string | null> } | null = null;
  private shown: { of: Map<number, string | null>; states: Map<number, FaceState> } | null = null;
  private lines: { at: number; borders: PlanBorder[] } | null = null;

  constructor(ground: PlanGround, map: PlanMap, below: Engine) {
    this.ground = ground; this.map = map; this.below = below;
    this.base = map.coasts ? () => null : ownerReader(ground.arr, below.partitionState(ground.space, map.layer, instant(map.day, map.ms)));
    this.before = beforeOn(map, this.base);
    for (const l of map.lands) for (const id of l.takes ?? []) this.taken.set(id, l.id);
    const { world, names } = named(ground.world, map.lands);
    this.world = world;
    this.engine = below.through({ world: this.world, spaceId: ground.space, layer: map.layer, states: () => this.states(), delta: (s) => ground.deltaOf(s), nameAt: (id) => names.get(id), kept: ground.keptFor(below) });
  }

  /** Who holds each parcel here. */
  owners(): Map<number, string | null> {
    const { arr } = this.ground;
    // (Every outline is cut out first: one may split the parcels of another.)
    this.ground.cutOut(this.map.lands.flatMap((l) => (l.land ? [l.land] : [])));
    if (this.own?.at === arr.revision) return this.own.of;
    const of = ownersOn(this.map, arr.leafFaces(), this.before, (land) => this.ground.within(land));
    this.own = { at: arr.revision, of };
    return of;
  }
  private states(): Map<number, FaceState> {
    const of = this.owners();
    if (this.shown?.of !== of) this.shown = { of, states: this.ground.statesOf(this.map.layer, of) };
    return this.shown.states;
  }
  ownerOf(face: number): string | null { return this.owners().get(face) ?? null; }
  /** Whose parcel a place lies in (over the sea too). */
  ownerAt(p: Vec3): string | null { const of = this.owners(); return of.get(this.ground.arr.locate(p)) ?? null; }
  /** The same for many places, each close to one asked for before: that is quickly told, unless a border lies between. */
  ownersNearby(): (p: Vec3) => string | null {
    const { arr } = this.ground;
    let of = this.owners(), at = arr.revision, last: { p: Vec3; face: number } | null = null;
    return (p) => {
      if (at !== arr.revision) { of = this.owners(); at = arr.revision; last = null; }
      const face = last && angle(p, last.p) < 0.05 ? arr.locateBeside(p, last.p, last.face) : arr.locate(p);
      last = { p, face };
      return of.get(face) ?? null;
    };
  }
  /** The countries with land here. */
  holders(): Set<string> { const s = new Set<string>(); for (const o of this.owners().values()) if (o !== null) s.add(o); return s; }
  facesOf(id: string): number[] { const out: number[] = []; for (const [f, o] of this.owners()) if (o === id) out.push(f); return out; }
  name(id: string): string { return this.engine.nameAt(id, instant(this.map.day, this.map.ms)) ?? this.world.get('entity', id)?.name ?? ''; }

  /** The countries on either side of the border nearest a place, within `tol` radians of it (null for land of no one, beside a planned country). */
  borderAt(p: Vec3, tol: number): { a: string; b: string | null } | null {
    const { arr } = this.ground, of = this.owners(), side = (f: number) => of.get(f) ?? null;
    const near = arr.nearestSegment(p, tol, (id) => {
      const s = arr.segments.get(id)!, a = side(s.left_face), b = side(s.right_face);
      return a === b || ((a === null || b === null) && this.base(s.left_face) !== this.base(s.right_face));
    });
    if (!near) return null;
    const a = side(near.s.left_face), b = side(near.s.right_face);
    return a === null ? { a: b!, b: a } : { a, b };
  }

  /** The borders that are the plan's: where the project has none. */
  borders(): PlanBorder[] {
    const at = this.ground.arr.revision, of = this.owners();
    if (this.lines?.at !== at) this.lines = { at, borders: this.linesOf((a, b) => of.get(a) !== of.get(b) && this.base(a) === this.base(b)) };
    return this.lines.borders;
  }
  /** The border between two countries (null: against land of no one). */
  between(a: string, b: string | null): PlanBorder[] {
    const of = this.owners();
    return this.linesOf((l, r) => { const x = of.get(l) ?? null, y = of.get(r) ?? null; return (x === a && y === b) || (x === b && y === a); });
  }
  /** The lines between the parcels chosen, each as long as it goes on without a crossing. */
  private linesOf(chosen: (left: number, right: number) => boolean): PlanBorder[] {
    const { arr } = this.ground, next = new Map<number, Array<[number, number]>>(), all: number[] = [];
    const link = (v: number, seg: number, to: number) => { const l = next.get(v); if (l) l.push([seg, to]); else next.set(v, [[seg, to]]); };
    for (const s of arr.segments.values()) {
      if (s.left_face === s.right_face || !chosen(s.left_face, s.right_face)) continue;
      all.push(s.id); link(s.a, s.id, s.b); link(s.b, s.id, s.a);
    }
    const used = new Set<number>(), lines: PlanBorder[] = [], place = (v: number): [number, number] => { const r = arr.vertices.get(v)!; return [r.lon / E7, r.lat / E7]; };
    const walk = (v: number, seg: number, to: number) => {
      const line = [place(v)];
      for (;;) {
        used.add(seg);
        line.push(place(to));
        const l = next.get(to)!, on = l.length === 2 ? l.find(([s]) => !used.has(s)) : undefined;
        if (!on) break;
        [seg, to] = on;
      }
      lines.push(line);
    };
    // (From where lines end or meet first, then those that go round.)
    for (const [v, l] of next) if (l.length !== 2) for (const [seg, to] of l) if (!used.has(seg)) walk(v, seg, to);
    for (const id of all) if (!used.has(id)) { const s = arr.segments.get(id)!; walk(s.a, id, s.b); }
    return lines;
  }

  /** The outline of all a country holds (null: of the land of no one), over the sea too: the two ends of each stretch of it, in degrees. */
  rimOf(who: string | null): Float64Array {
    const { arr } = this.ground, of = this.owners(), out: number[] = [], is = (f: number) => (of.get(f) ?? null) === who;
    for (const s of arr.segments.values()) {
      if (s.left_face === s.right_face || is(s.left_face) === is(s.right_face)) continue;
      const a = arr.vertices.get(s.a)!, b = arr.vertices.get(s.b)!;
      // (A long stretch is no straight line on the map.)
      if (Math.abs(a.lon - b.lon) + Math.abs(a.lat - b.lat) < 1.5 * E7) { out.push(a.lon / E7, a.lat / E7, b.lon / E7, b.lat / E7); continue; }
      const u = e7ToVec(a.lon, a.lat), v = e7ToVec(b.lon, b.lat), n = Math.ceil(angle(u, v) / 0.017);
      let [x, y] = [a.lon / E7, a.lat / E7];
      for (let i = 1; i <= n; i++) { const [p, q] = i === n ? [b.lon / E7, b.lat / E7] : vecToLonLat(slerp(u, v, i / n)); out.push(x, y, p, q); x = p; y = q; }
    }
    return Float64Array.from(out);
  }

  /** Where this map is another than the project's: places along the edges of the land that changed hands, and of countries with another name or colour. (On a map of coasts only: of its countries.) */
  changedAt(most = 2000): Array<[number, number]> {
    const { arr } = this.ground, named = new Set(this.map.lands.filter((l) => l.name !== undefined || l.colour !== undefined).map((l) => l.id)), faces: number[] = [], out: Array<[number, number]> = [];
    for (const [f, o] of this.owners()) if (o !== this.base(f) || (o !== null && named.has(o))) faces.push(f);
    const each = Math.max(1, Math.ceil(faces.length / most)), places = Math.max(6, Math.floor(most / faces.length));
    for (let i = 0; i < faces.length; i += each) for (const r of arr.faceRingsLonLat(faces[i])) for (let k = 0, step = Math.max(1, Math.floor(r.length / places)); k < r.length; k += step) out.push(r[k]);
    return out;
  }
  /** The countries beside some parcels. */
  beside(faces: ReadonlySet<number>, of: Map<number, string | null> = this.owners()): Set<string> {
    const { arr } = this.ground, t = arr.topology(), out = new Set<string>();
    for (const f of faces) for (const c of t.facesCycles.get(f) ?? []) for (const h of t.cycles.get(c)!) { const g = arr.halfEdgeFace(h ^ 1); if (!faces.has(g)) { const o = of.get(g); if (o) out.add(o); } }
    return out;
  }

  // -------------------------------------------------------------------------------------------------------------------
  // What is done to it: each gives the note's countries anew (null: nothing came of it).

  /** One country takes the land of another, all of it. */
  take(taker: string, taken: string): PlanLand[] | null {
    if (taker === taken) return null;
    const own = new Map(this.owners());
    let some = false;
    for (const [f, o] of own) if (o === taken) { own.set(f, taker); some = true; }
    if (!some) return null;
    const whole = new Map(this.taken);
    for (const [id, by] of whole) if (by === taken) whole.set(id, taker);
    if (!this.map.coasts && !this.map.lands.find((l) => l.id === taken)?.made) whole.set(taken, taker);
    whole.delete(taker);
    return this.written(own, whole, []);
  }
  /** The border between two countries gone: the bigger takes the smaller. Beside land of no one: that country is gone. */
  join(a: string, b: string | null, onLand: OnLand | null): PlanLand[] | null {
    if (b === null) {
      const own = new Map(this.owners());
      for (const [f, o] of own) if (o === a) own.set(f, this.before(f));
      return this.written(own, this.taken, []);
    }
    const { arr } = this.ground, stays = stayer(this.map.lands, a, b, (id) => landIn(arr, this.facesOf(id), onLand));
    return this.take(stays, stays === a ? b : a);
  }

  /** A closed line (the land within on its left): all of it is a new country, whoever holds it. */
  ring(loops: Vec3[][], snap: number): { lands: PlanLand[]; made: string[] } | null {
    const { arr } = this.ground, paths = this.ground.insert(loops, true, snap), faces = new Set<number>();
    if (!paths) return null;
    for (const p of paths) for (const f of facesInside(arr, p) ?? []) faces.add(f);
    return faces.size ? this.given([leafDescendants(arr, faces)]) : null;
  }

  /** The land of no one (or a country's) within some outlines is a new country: each of `parts` some closed lines, the land on their left. */
  carve(who: string | null, parts: Vec3[][][], snap: number): { lands: PlanLand[]; made: string[] } | null {
    const { arr } = this.ground, faces = new Set<number>();
    for (const rings of parts) {
      if (!rings.length) continue;
      const paths = this.ground.insert(rings, true, snap);
      if (!paths) return null;
      for (const f of facesInside(arr, paths.flat()) ?? []) faces.add(f);
    }
    const of = this.owners(), own = new Set([...leafDescendants(arr, faces)].filter((f) => (of.get(f) ?? null) === who));
    return own.size ? this.given([own]) : null;
  }

  /**
   * A line from edge to edge: each of `lands` it parts is in two, and the part with less land a new country. `least`: a
   * part with less land than this (steradians) is none. The line's ends lie outside the land seen there, but maybe still
   * in the country's parcels, over the sea: they are carried on until they leave them.
   */
  cut(line: Vec3[], lands: readonly string[], o: { snap: number; least: number; onLand: OnLand | null }): { lands: PlanLand[]; made: string[] } | null {
    const { arr } = this.ground, parts: Array<Set<number>> = [], on: Vec3[][] = [];
    let wall = this.ground.insert([line], false, o.snap)?.flat();
    if (!wall) return null;
    for (const land of lands) {
      let sides = this.sides(wall, land, o.least / 16);
      if (!sides) {
        const more = [this.outOf(land, line, true, o.onLand).reverse(), this.outOf(land, line, false, o.onLand)].filter((l) => l.length > 1);
        // (All of it once more, each stretch the way the line goes: said in the pieces it is in now.)
        const all = more.length ? this.ground.insert([line, ...on, ...more], false, o.snap)?.flat() : undefined;
        if (all) { on.push(...more); wall = all; sides = this.sides(wall, land, o.least / 16); }
      }
      if (!sides) continue;
      const [l, r] = sides.map((s) => landIn(arr, s, o.onLand));
      if (Math.min(l, r) >= o.least) parts.push(new Set(l <= r ? sides[0] : sides[1]));
    }
    return parts.length ? this.given(parts) : null;
  }

  /**
   * The parcels of a country on the left and on the right of a line (none: the line does not part it). A line drawn by hand
   * runs along an old border for a bit, or back over itself where it was caught by one: what counts is on which side a part
   * has nearly all of the line. `speck`: what is smaller (steradians) and cut off all round goes with what lies beside it.
   */
  private sides(wall: PathStep[], land: string, speck: number): [number[], number[]] | null {
    const { arr } = this.ground, of = this.owners(), t = arr.topology(), barrier = new Set(wall.map((s) => s.seg)), part = new Map<number, number>();
    const parts: Array<{ faces: number[]; l: number; r: number }> = [];
    const partOf = (f: number): number => {
      if (of.get(f) !== land) return -1;
      const known = part.get(f);
      if (known !== undefined) return known;
      const i = parts.length, faces = [f];
      parts.push({ faces, l: 0, r: 0 });
      part.set(f, i);
      for (let k = 0; k < faces.length; k++) for (const c of t.facesCycles.get(faces[k]) ?? []) for (const h of t.cycles.get(c)!) {
        if (barrier.has(h >> 1)) continue;
        const g = arr.halfEdgeFace(h ^ 1);
        if (!part.has(g) && of.get(g) === land) { part.set(g, i); faces.push(g); }
      }
      return i;
    };
    const beside: Array<[number, number, number]> = [], at = (v: number): Vec3 => { const p = arr.vertices.get(v)!; return e7ToVec(p.lon, p.lat); };
    for (const st of wall) {
      const s = arr.segments.get(st.seg);
      if (!s) continue;
      const l = partOf(st.fwd ? s.left_face : s.right_face), r = partOf(st.fwd ? s.right_face : s.left_face), long = angle(at(s.a), at(s.b));
      if (l >= 0) parts[l].l += long;
      if (r >= 0) parts[r].r += long;
      if (l !== r && l >= 0 && r >= 0) beside.push([l, r, long]);
    }
    // (A part that lies along both sides, round an end of the line, is parted by nothing.)
    const small = parts.map((p) => p.faces.length <= 2 && landIn(arr, p.faces, null) < speck), side = parts.map((p, i) => (small[i] ? 0 : p.l > 4 * p.r ? 1 : p.r > 4 * p.l ? 2 : 0));
    parts.forEach((_, i) => {
      if (!small[i]) return;
      const along = [0, 0, 0];
      for (const [a, b, long] of beside) if (a === i && !small[b]) along[side[b]] += long; else if (b === i && !small[a]) along[side[a]] += long;
      side[i] = along[1] >= along[2] ? (along[1] ? 1 : 0) : 2;
    });
    const on = (n: number) => parts.filter((_, i) => side[i] === n).flatMap((p) => p.faces), left = on(1), right = on(2);
    return left.length && right.length ? [left, right] : null;
  }

  /** From an end of a line over the sea out of a country's parcels: straight on if no land lies there, else the shortest way past it. */
  private outOf(land: string, line: Vec3[], start: boolean, onLand: OnLand | null): Vec3[] {
    const n = line.length, end = start ? line[0] : line[n - 1], inside = (p: Vec3) => this.ownerAt(p) === land;
    if (n < 2 || !onLand || !inside(end)) return [];
    const whole = angle(line[0], line[n - 1]) || 1e-6;
    let back = start ? line[1] : line[n - 2];
    for (let i = 1; i < n && angle(back, end) < whole * 0.05; i++) back = start ? line[i] : line[n - 1 - i];
    const ahead = arcDirectionAtEnd(back, end), across = normalize(cross(end, ahead));
    let best: Vec3[] = [], least = Infinity;
    for (let k = 0; k < 24; k++) {
      const turn = ((k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI) / 12, c = Math.cos(turn), s = Math.sin(turn), d: Vec3 = [ahead[0] * c + across[0] * s, ahead[1] * c + across[1] * s, ahead[2] * c + across[2] * s];
      const at = (th: number): Vec3 => normalize([end[0] * Math.cos(th) + d[0] * Math.sin(th), end[1] * Math.cos(th) + d[1] * Math.sin(th), end[2] * Math.cos(th) + d[2] * Math.sin(th)]);
      const way: Vec3[] = [end];
      // (The land is known more coarsely than it was seen: the line may seem to be on it still where it is just past the coast.)
      let step = Math.max(2e-6, Math.min(whole / 20, 5e-3)), th = 0, met = false, out = false, sea = !onLand(...vecToLonLat(end));
      while (th < Math.min(least, Math.PI) && way.length < 400) {
        th += step;
        const p = at(th);
        way.push(p);
        if (!inside(p)) { out = true; break; }
        if (!onLand(...vecToLonLat(p))) sea = true; else if (sea || th > 0.01) { met = true; break; }
        step = Math.min(step * 1.15, 0.02);
      }
      if (!out || met || th >= least) continue;
      best = way; least = th;
      if (!k) break;
    }
    return best;
  }

  /** Some land given to new countries, one for each of `parts`. */
  private given(parts: Array<Set<number>>): { lands: PlanLand[]; made: string[] } {
    const own = new Map(this.owners()), made: PlanLand[] = parts.map((faces) => { const id = planId('c'); for (const f of faces) own.set(f, id); return { id, made: true }; });
    const colours = new Map<string, string>(), colour = (id: string) => colours.get(id) ?? this.world.get('entity', id)?.color ?? '#808080';
    const known = (id: string) => colours.has(id) || !made.some((m) => m.id === id), all = new Set([...own.values()].filter((o): o is string => o !== null));
    made.forEach((l, i) => { l.colour = colourBeside([...this.beside(parts[i], own)].filter(known).map(colour), [...all].filter(known).map(colour)); colours.set(l.id, l.colour); });
    return { lands: this.written(own, this.taken, made), made: made.map((l) => l.id) };
  }

  /** What a note keeps for these owners: whole countries taken, and the land beyond as outlines (those that stayed as they were are kept as they are). */
  private written(own: Map<number, string | null>, whole: Map<string, string>, made: PlanLand[]): PlanLand[] {
    const gains = new Map<string, Set<number>>(), had = new Map<string, number>(), now = this.owners(), holds = new Set<string>();
    for (const [f, o] of own) {
      if (o !== null) holds.add(o);
      const b = this.base(f), before = b === null ? null : whole.get(b) ?? b;
      if (o === before || o === null) continue;
      const g = gains.get(o);
      if (g) g.add(f); else gains.set(o, new Set([f]));
    }
    for (const [f, o] of now) if (o !== null && o !== this.before(f)) had.set(o, (had.get(o) ?? 0) + 1);
    const takes = new Map<string, string[]>();
    for (const [id, by] of whole) if (id !== by) { const l = takes.get(by); if (l) l.push(id); else takes.set(by, [id]); }
    const was = new Map([...this.map.lands, ...made].map((l) => [l.id, l]));
    for (const id of [...takes.keys(), ...gains.keys()]) if (!was.has(id)) was.set(id, { id });
    const out: PlanLand[] = [];
    for (const [id, l] of was) {
      if (l.made && !holds.has(id)) continue;
      const g = gains.get(id), t = takes.get(id);
      const same = !!l.land && !!g && had.get(id) === g.size && [...g].every((f) => now.get(f) === id && this.before(f) !== id);
      const next: PlanLand = { id, ...(l.made ? { made: true } : {}), ...(l.name !== undefined ? { name: l.name } : {}), ...(l.colour !== undefined ? { colour: l.colour } : {}), ...(t ? { takes: t } : {}) };
      if (g) { if (same) next.land = l.land; else { next.land = outlineOf(this.ground.arr, g); this.ground.known(next.land, g); } }
      if (l.made || next.name !== undefined || next.colour !== undefined || next.takes || next.land) out.push(next);
    }
    return out;
  }
}

/** A map's parcels, copied from the project for its plans, and what is worked out on them. */
export class PlanGround {
  readonly space: string;
  /** The project as it was copied. */
  readonly project: World;
  readonly revision: number;
  readonly world: World;
  readonly arr: Arrangement;
  private readonly cuts = new WeakMap<readonly string[], Iterable<number>>();
  private readonly views = new WeakMap<readonly PlanLand[], PlanView>();
  private readonly kept = new WeakMap<Engine, EngineKept>();
  private readonly held = new Map<string | null, FaceState>();
  private readonly layers = new WeakMap<Map<number, FaceState>, string>();
  private readonly last = new Map<string, { of: WeakRef<Map<number, FaceState>>; mark: number }>();
  private readonly deltas = new WeakMap<Map<number, FaceState>, { from: WeakRef<Map<number, FaceState>>; changed: number[]; removed: number[] }>();

  constructor(project: World, space: string) {
    this.space = space; this.project = project; this.revision = project.revision;
    this.world = project.copyFor(space);
    this.arr = this.world.arrangement(space);
    // (Every parcel split keeps its number for the project's own state of it, and its pieces get new ones.)
    this.arr.isReferenced = () => true;
    // (Worked out now, as the copy is: the first line drawn is not to wait for it.)
    this.arr.topology();
  }
  /** Is it still the project's map? */
  holds(project: World, space: string): boolean { return this.project === project && this.revision === project.revision && this.space === space; }

  /** The map as a note has it, seen through the project's engine of its branch. */
  view(map: PlanMap, below: Engine): PlanView {
    let v = this.views.get(map.lands);
    if (!v || v.below !== below || v.map.day !== map.day || v.map.ms !== map.ms || v.map.layer !== map.layer || !v.map.coasts !== !map.coasts) { v = new PlanView(this, map, below); this.views.set(map.lands, v); }
    return v;
  }

  /** Lines cut into the copy (null: they could not be). */
  insert(lines: Vec3[][], closed: boolean, snap: number): PathStep[][] | null {
    this.arr.begin();
    // (On a map of fine borders a firm attempt that does not work out is given up soon: the line is to be there at once.)
    try { const paths = this.arr.insertPaths(lines, { closed, snap, dropTooSmall: true, budget: 500 }); this.arr.commit(); return paths; } catch { this.arr.rollback(); return null; }
  }
  /** The outlines of some lands cut into the map, where they are not yet. */
  cutOut(lands: ReadonlyArray<readonly string[]>): void {
    const all = lands.filter((l) => !this.cuts.has(l));
    cutLands(this.arr, all, (rings, snap) => this.insert(rings, true, snap)).forEach((f, i) => this.cuts.set(all[i], f));
  }
  /** The parcels within a land's outlines. */
  within(land: readonly string[]): Set<number> {
    this.cutOut([land]);
    return leafDescendants(this.arr, this.cuts.get(land)!);
  }
  /** Outlines just made: their parcels are known. */
  known(land: readonly string[], faces: Iterable<number>): void { this.cuts.set(land, faces); }

  keptFor(below: Engine): EngineKept { let k = this.kept.get(below); if (!k) this.kept.set(below, (k = Engine.kept())); return k; }
  /** The state of every parcel, for drawing. */
  statesOf(layer: string, of: Map<number, string | null>): Map<number, FaceState> {
    const states = new Map<number, FaceState>();
    for (const [f, value] of of) { let s = this.held.get(value); if (!s) this.held.set(value, (s = { value, assignment: null })); states.set(f, s); }
    this.layers.set(states, layer);
    return states;
  }
  /**
   * What a state differs by from the one drawn before it, so that only that is drawn anew: the parcels that changed hands,
   * and those whose outline was touched since (a line cut along a border leaves the countries as they were, not their outlines).
   */
  deltaOf(states: Map<number, FaceState>): StateDelta | null {
    const layer = this.layers.get(states);
    if (layer === undefined) return null;
    const last = this.last.get(layer), from = last?.of.deref();
    if (from !== states) {
      const touched = last && from ? this.arr.touchedSince(last.mark) : null;
      this.last.set(layer, { of: new WeakRef(states), mark: this.arr.touchMark() });
      if (from && touched) {
        const changed: number[] = [], removed: number[] = [], again = new Set(touched);
        for (const [f, s] of states) if (again.has(f) || from.get(f) !== s) changed.push(f);
        for (const f of from.keys()) if (!states.has(f)) removed.push(f);
        this.deltas.set(states, { from: new WeakRef(from), changed, removed });
      } else this.deltas.delete(states);
    }
    const d = this.deltas.get(states), was = d?.from.deref();
    return d && was ? { from: was, changed: d.changed, removed: d.removed } : null;
  }
}
