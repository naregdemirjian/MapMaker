// What each place is, as lines and points, from a planet's plate history (D274; the Planet Studio's overhaul, step
// 11): the plate boundaries of the present as lines, each stretch named by how the two plates move across it and
// with its rate; the volcanoes of the arcs above the trenches; and the volcanoes the mantle's plumes built on the
// plates passing over them, each carried with its plate to where it is now, with its age (chains like Hawaii's).
//
// The lines lie along the edges where the cells of two plates meet, smoothed (corner cutting on the sphere) so that
// they do not follow the mesh's steps; the rest of the planet's detail (steps 12 and on) is built along them. A
// stretch is, by the engine's own rules (tectonics/step.ts):
//  - a spreading ridge where the plates part and either side is oceanic crust; a rift where both sides are continent;
//  - a trench where they close and the side that floats less is oceanic crust, which goes down (continents float
//    best, then arcs and oceanic plateaus, then young ocean: the oldest ocean goes down first); a collision belt where
//    neither side can go down;
//  - a transform fault where the plates slide past each other more than twice as fast as they part or close.
// Arc volcanoes stand on the plate above a trench where its slab reaches about 110 km depth, 110 km / tan(dip) from
// the trench, the slab steeper the older it is (30° when young, 60° at 100 Myr: the engine's own arcs), so 64 to 190
// km (the Earth's: 100 to 300 km); along the arc some 50 km apart, unevenly (the Earth's arcs: 30 to 70 km apart, no
// fixed spacing: de Bremond d'Arcs and others 1995). Hotspot volcanoes: one a million years over each plume while it
// is active (the Hawaiian chain has about 1.6), carried with the plate it was built on; gone where that crust has gone
// down since (the crust there now is younger than the volcano would be).
import type { Mesh } from '../mesh/icosphere.ts';
import { CRUST, quatAxisAngle, quatMul, quatRotate, walkNearest } from './plates.ts';
import { initialState, randomPole, type TectonicParams, type TectonicState } from './state.ts';
import { regimeVigor } from './step.ts';

/** The kinds of line (lineKind). */
export const LINE = { ridge: 1, rift: 2, trench: 3, collision: 4, transform: 5 } as const;
/** The kinds of point (pointKind). */
export const POINT = { arc: 1, hotspot: 2, lesser: 3 } as const;
/**
 * (D335) The lesser plumes. The Earth has some 47 hotspots under its seas (about 66 over the whole planet). A
 * few are strong enough to thicken the crust they pass under (Hawaii's, Iceland's kind: the history's own
 * plumes). Of the rest, measured on the Earth's hotspots at sea (D333's table): 17 of the 47 carry an island of
 * 300 km² or more, 30 carry seamounts and at most small islands. A world with seas has `LESSER_FOR_EACH_PLUME`
 * lesser plumes for each plume; `builders` of them build volcanoes as large as a plume's (so that a planet has
 * the Earth's share of island-building hotspots), the others volcanoes of `others` of that height (the relief
 * makes each volcano that much lower). None lays crust at the cells' size. Their volcanoes are followed over the
 * last `forMyr` (older ones are far under water) and only on the sea floor (on a continent a lesser plume builds
 * nothing that shows at this size).
 */
export const LESSER_FOR_EACH_PLUME = 5.6;
export const LESSER = { builders: 0.25, builder: [0.9, 1.1], others: [0.3, 0.6], forMyr: 60 } as const;

/** Arc volcanoes' mean spacing along their arc (km), and how even it is (the gaps' gamma shape: 4, about ±50 %). */
export const ARC_SPACING_KM = 50;
const ARC_EVENNESS = 4;
/** A hotspot builds one volcano in this many million years. */
export const HOTSPOT_EVERY_MYR = 1;
/** Plates moving against each other at less than this anywhere (mm a year) move together: one plate to the features. */
export const MOVING_TOGETHER = 2;
/** A line's direction is taken over this many edges either way; a stretch shorter than SHORTEST edges takes its neighbours' kind. */
const SMOOTH = 2, SHORTEST = 2;

/** What the features are worked out from: a history (tectonics/history.ts) and its mesh. */
export interface FeatureHistory {
  /** Each picture's moment (Myr ago, the last 0); per picture and cell the plate (255: none) and the kind of crust. */
  times: ArrayLike<number>;
  plates: ArrayLike<number>;
  kinds: ArrayLike<number>;
  /** The present, per cell: the crust's age (Myr) and thickness (km). */
  age: ArrayLike<number>;
  thickness: ArrayLike<number>;
  /** Per picture, each plate's rotation: [q (4), ω (3, rad/Myr), 1 if it exists] at 8·id. */
  frameRotations?: ArrayLike<Float64Array>;
  params: TectonicParams;
}

/** Lines and points, as unit vectors on the sphere. */
export interface Features {
  /** Line i's points are lineXyz[3·lineStart[i]] … up to lineStart[i+1] (x y z each); its kind, rate (mm a year). */
  lineStart: Int32Array;
  lineXyz: Float32Array;
  lineKind: Uint8Array;
  lineRate: Float32Array;
  /** For a trench: the side the plate above it is on, walking along the line (1 left, −1 right); the slab's age (Myr). */
  lineSide: Int8Array;
  lineSlabAge: Float32Array;
  /**
   * Points: x y z, their kind, age (Myr), plume (the hotspot's index; −1 for an arc's; a lesser plume's after the
   * plumes') and size (1; a lesser plume's volcano: its plume's strength, D335).
   */
  pointXyz: Float32Array;
  pointKind: Uint8Array;
  pointAge: Float32Array;
  pointPlume: Int16Array;
  pointSize: Float32Array;
  /** Each kind of line's length (km, by LINE value). */
  lengthKm: Float64Array;
  /** How many plumes the history had, and how many are active now; how many lesser plumes (D335). */
  plumes: number;
  activePlumes: number;
  lesserPlumes: number;
}

/** No features (a planet whose heights were given, with no history). */
export function noFeatures(): Features {
  return {
    lineStart: Int32Array.of(0), lineXyz: new Float32Array(0), lineKind: new Uint8Array(0), lineRate: new Float32Array(0), lineSide: new Int8Array(0),
    lineSlabAge: new Float32Array(0), pointXyz: new Float32Array(0), pointKind: new Uint8Array(0), pointAge: new Float32Array(0), pointPlume: new Int16Array(0),
    pointSize: new Float32Array(0), lengthKm: new Float64Array(6), plumes: 0, activePlumes: 0, lesserPlumes: 0,
  };
}

/** How well crust floats (who stays on top where two plates close): the engine's own order. */
function buoyancy(kind: number, thickness: number, age: number): number {
  if (kind === CRUST.continental) return 1e6 + thickness;
  if (kind === CRUST.arc || thickness > 15) return 1e5 + thickness;
  return 1e4 - age;
}

const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
const cross = (a: ArrayLike<number>, b: ArrayLike<number>) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angle = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));

/** A seeded generator (mulberry32). */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A gamma-distributed number of mean `mean` and shape k (a whole number): the sum of k exponential gaps. */
function gamma(rand: () => number, mean: number, k: number): number {
  let s = 0;
  for (let i = 0; i < k; i++) s -= Math.log(1 - rand());
  return (s / k) * mean;
}

/**
 * A line through the mesh's corners made smooth: each corner first moved towards the middle of its two neighbours
 * three times over (the steps of the mesh's cells taken out: a corner moves less than a cell), then the corners cut
 * twice (Chaikin), on the sphere. A closed line stays closed; an open one keeps its ends.
 */
export function smoothLine(points: number[][], closed: boolean, rounds = 2): number[][] {
  let p = points;
  for (let r = 0; r < 3 && p.length > 2; r++) {
    p = p.map((v, i) => {
      if (!closed && (i === 0 || i === p.length - 1)) return v;
      const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length];
      return norm([0.5 * v[0] + 0.25 * (a[0] + b[0]), 0.5 * v[1] + 0.25 * (a[1] + b[1]), 0.5 * v[2] + 0.25 * (a[2] + b[2])]);
    });
  }
  for (let r = 0; r < rounds && p.length > 2; r++) {
    const out: number[][] = closed ? [] : [p[0]];
    const m = closed ? p.length : p.length - 1;
    for (let i = 0; i < m; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      out.push(norm([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1], 0.75 * a[2] + 0.25 * b[2]]));
      out.push(norm([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1], 0.25 * a[2] + 0.75 * b[2]]));
    }
    if (!closed) out.push(p[p.length - 1]);
    p = out;
  }
  return p;
}

/** A line's length on the unit sphere. */
function lineLength(p: number[][], closed: boolean): number {
  let s = 0;
  for (let i = 0; i + 1 < p.length; i++) s += angle(p[i], p[i + 1]);
  if (closed && p.length > 2) s += angle(p[p.length - 1], p[0]);
  return s;
}

/** The plumes of a history: those it began with (drawn from its seed as it drew them) and those its events placed. */
export function plumesOf(params: TectonicParams): Array<{ x: number; y: number; z: number; strength: number; start: number; end: number }> {
  const out = initialState(params).hotspots.map((h) => ({ x: h.x, y: h.y, z: h.z, strength: h.strength, start: h.start, end: h.end }));
  for (const e of params.events ?? []) {
    if (e.kind !== 'hotspot' || !e.at) continue;
    const lo = (e.at[0] * Math.PI) / 180, la = (e.at[1] * Math.PI) / 180;
    out.push({ x: Math.cos(la) * Math.cos(lo), y: Math.cos(la) * Math.sin(lo), z: Math.sin(la), strength: Math.max(0.1, e.strength), start: e.start, end: e.end });
  }
  return out;
}

/**
 * (D335) The lesser plumes of a history: places over the whole sphere and strengths, drawn from its seed by a
 * draw of their own (the history's draws are not touched: a history is the same with them and without).
 */
export function lesserPlumesOf(params: TectonicParams): Array<{ x: number; y: number; z: number; strength: number }> {
  const count = Math.max(0, Math.round(params.lesser ?? 0));
  if (!count) return [];
  const rng = random(((Math.imul(params.seed | 0, 1597334677) ^ 0x5bd1e995) >>> 0) || 1);
  return Array.from({ length: count }, () => {
    const [x, y, z] = randomPole(rng);
    const [lo, hi] = rng() < LESSER.builders ? LESSER.builder : LESSER.others;
    return { x, y, z, strength: lo + (hi - lo) * rng() };
  });
}

/** The lines and points of a history's present (see above). */
export function featuresOf(h: FeatureHistory, mesh: Mesh): Features {
  const { n, xyz, nbrStart, nbr } = mesh;
  const F = h.times.length, P = F - 1, R = h.params.radiusKm;
  const raw = (c: number) => h.plates[P * n + c];
  const rot = h.frameRotations?.[P];
  const vigor = regimeVigor({ params: h.params, time: h.times[0] } as unknown as TectonicState);
  const omegaOf = (id: number) => (rot && 8 * id + 7 < rot.length && rot[8 * id + 7] === 1 ? [rot[8 * id + 4], rot[8 * id + 5], rot[8 * id + 6]] : null);
  const kindAt = (c: number) => h.kinds[P * n + c];
  const floats = (c: number) => buoyancy(kindAt(c), h.thickness[c], h.age[c]);
  const at = (c: number) => [xyz[3 * c], xyz[3 * c + 1], xyz[3 * c + 2]];

  // 0. The plates as the features see them. Plates that move together (within MOVING_TOGETHER anywhere: welded, or
  // turned alike) are one; and twice over, each cell joins the plate most of its neighbourhood (itself and the cells
  // round it) is of, where more than half is, so that a strip of plate one cell wide, or a single cell standing out of
  // its plate, does not draw a boundary of its own (the history's plates are cells, ragged at their edges).
  const ids = new Set<number>();
  for (let c = 0; c < n; c++) if (raw(c) !== 255) ids.add(raw(c));
  const group = new Map<number, number>();
  const find = (i: number): number => { let r = i; while (group.get(r) !== r) r = group.get(r)!; let j = i; while (group.get(j) !== r) { const k = group.get(j)!; group.set(j, r); j = k; } return r; };
  for (const i of ids) group.set(i, i);
  const list = [...ids].sort((a, b) => a - b);
  for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
    const wa = omegaOf(list[a]), wb = omegaOf(list[b]);
    if (wa && wb && Math.hypot(wa[0] - wb[0], wa[1] - wb[1], wa[2] - wb[2]) * vigor * R < MOVING_TOGETHER) group.set(find(list[b]), find(list[a]));
  }
  let plate = Int32Array.from({ length: n }, (_, c) => (raw(c) === 255 ? -1 : find(raw(c))));
  for (let round = 0; round < 2; round++) {
    const next = plate.slice();
    for (let c = 0; c < n; c++) {
      if (plate[c] < 0) continue;
      const votes = new Map<number, number>([[plate[c], 1]]);
      for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const q = plate[nbr[k]]; if (q >= 0) votes.set(q, (votes.get(q) ?? 0) + 1); }
      const all = nbrStart[c + 1] - nbrStart[c] + 1;
      for (const [q, v] of votes) if (v * 2 > all) next[c] = q;
    }
    plate = next;
  }
  // (Each plate's motion: that of its own plate, or of the plate it moves with.)
  const turning = (g: number) => omegaOf(g);
  const plateAt = (c: number) => plate[c];

  // 1. The edges where two plates meet, each between two corners (the centres of the mesh's triangles).
  const key = (a: number, b: number, c: number) => {
    const t = [a, b, c].sort((x, y) => x - y);
    return t[0] + n * (t[1] + n * t[2]);
  };
  const corner = new Map<number, number[]>();
  const cornerAt = (a: number, b: number, c: number) => {
    const k = key(a, b, c);
    if (!corner.has(k)) corner.set(k, norm([xyz[3 * a] + xyz[3 * b] + xyz[3 * c], xyz[3 * a + 1] + xyz[3 * b + 1] + xyz[3 * c + 1], xyz[3 * a + 2] + xyz[3 * b + 2] + xyz[3 * c + 2]]));
    return k;
  };
  interface Edge { a: number; b: number; c: number; j: number }
  const edges: Edge[] = [];
  for (let c = 0; c < n; c++) {
    const pc = plateAt(c);
    if (pc < 0) continue;
    const s = nbrStart[c], e = nbrStart[c + 1], m = e - s;
    for (let k = s; k < e; k++) {
      const j = nbr[k], pj = plateAt(j);
      if (j < c || pj < 0 || pj === pc) continue;
      const prev = nbr[s + ((k - s - 1 + m) % m)], next = nbr[s + ((k - s + 1) % m)];
      edges.push({ a: cornerAt(c, prev, j), b: cornerAt(c, j, next), c, j });
    }
  }

  // 2. The edges joined into lines between the corners where three plates meet (each line between the same two
  // plates); along each, how the plates move across it, against its direction smoothed over a few edges (not each
  // ragged edge's own); stretches of one kind, a stretch shorter than SHORTEST edges taking its neighbours' kind.
  const at2 = new Map<number, number[]>();
  edges.forEach((e, i) => { for (const v of [e.a, e.b]) { const l = at2.get(v); if (l) l.push(i); else at2.set(v, [i]); } });
  const seen = new Uint8Array(edges.length);
  const lines: Array<{ pts: number[][]; closed: boolean; kind: number; rate: number; side: number; slabAge: number; over: number }> = [];
  for (let e0 = 0; e0 < edges.length; e0++) {
    if (seen[e0]) continue;
    const walk = (from: number, start: number): Array<[number, number]> => {
      const out: Array<[number, number]> = [];
      let cur = from, v = start;
      for (;;) {
        const there = at2.get(v)!;
        if (there.length !== 2) break;
        const o = there[0] === cur ? there[1] : there[0];
        if (seen[o]) break;
        seen[o] = 1;
        const w = edges[o].a === v ? edges[o].b : edges[o].a;
        out.push([o, w]);
        cur = o; v = w;
      }
      return out;
    };
    seen[e0] = 1;
    const fwd = walk(e0, edges[e0].b), back = walk(e0, edges[e0].a);
    const order: number[] = [];
    for (let i = back.length - 1; i >= 0; i--) order.push(back[i][0]);
    order.push(e0);
    for (const x of fwd) order.push(x[0]);
    const first = back.length ? back[back.length - 1][1] : edges[e0].a;
    const keys = [first, ...[...back].reverse().slice(1).map((x) => x[1]), ...(back.length ? [edges[e0].a] : []), edges[e0].b, ...fwd.map((x) => x[1])];
    const closed = keys.length > 3 && keys[0] === keys[keys.length - 1];
    if (closed) keys.pop();
    const K = order.length, pts = keys.map((k) => corner.get(k)!);
    const cornerOf = (i: number) => pts[closed ? ((i % pts.length) + pts.length) % pts.length : Math.max(0, Math.min(pts.length - 1, i))];
    // The two plates (the same all along): which of them is on the left, walking along the line.
    const e = edges[order[0]], A = plateAt(e.c), B = plateAt(e.j);
    const wa = turning(A), wb = turning(B);
    const kinds = new Uint8Array(K), rates = new Float32Array(K), lens = new Float64Array(K);
    for (let i = 0; i < K; i++) {
      const p0 = cornerOf(i), p1 = cornerOf(i + 1), mid = norm([p0[0] + p1[0], p0[1] + p1[1], p0[2] + p1[2]]);
      lens[i] = angle(p0, p1);
      // (The line's direction here, over SMOOTH edges either way.)
      const q0 = cornerOf(i - SMOOTH), q1 = cornerOf(i + 1 + SMOOTH), t = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]];
      const left = norm(cross(mid, t));
      // (The normal from c's plate to j's: c on the left of the line, or on its right.)
      const ed = edges[order[i]], cSide = dot([xyz[3 * ed.c] - mid[0], xyz[3 * ed.c + 1] - mid[1], xyz[3 * ed.c + 2] - mid[2]], left) > 0;
      const nrm = cSide ? [-left[0], -left[1], -left[2]] : left;
      const pc = plateAt(ed.c) === A ? wa : wb, pj = plateAt(ed.c) === A ? wb : wa;
      if (!pc || !pj) { kinds[i] = LINE.transform; continue; }
      const vc = cross(pc, mid), vj = cross(pj, mid), k2 = vigor * R;
      const v = [(vj[0] - vc[0]) * k2, (vj[1] - vc[1]) * k2, (vj[2] - vc[2]) * k2];
      const vn = dot(v, nrm), vt = Math.hypot(v[0] - vn * nrm[0], v[1] - vn * nrm[1], v[2] - vn * nrm[2]);
      if (Math.abs(vn) >= 0.5 * vt && Math.abs(vn) > 0) {
        rates[i] = Math.abs(vn);
        if (vn > 0) kinds[i] = kindAt(ed.c) === CRUST.oceanic || kindAt(ed.j) === CRUST.oceanic ? LINE.ridge : LINE.rift;
        else {
          // The side that floats less goes down, if it is oceanic crust.
          const lo = floats(ed.c) < floats(ed.j) ? ed.c : ed.j;
          kinds[i] = kindAt(lo) === CRUST.oceanic ? LINE.trench : LINE.collision;
        }
      } else { kinds[i] = LINE.transform; rates[i] = vt; }
    }
    // Short stretches take their neighbours' kind (the longer neighbour's where the two differ).
    for (let pass = 0; pass < 2; pass++) {
      const runs: Array<[number, number]> = [];
      for (let i = 0; i < K;) { let j = i; while (j < K && kinds[j] === kinds[i]) j++; runs.push([i, j]); i = j; }
      if (runs.length < 2) break;
      runs.forEach(([i, j], r) => {
        if (j - i >= SHORTEST) return;
        const before = r > 0 ? runs[r - 1] : closed ? runs[runs.length - 1] : null, after = r + 1 < runs.length ? runs[r + 1] : closed ? runs[0] : null;
        const take = !before ? after : !after ? before : before[1] - before[0] >= after[1] - after[0] ? before : after;
        if (take) kinds.fill(kinds[take[0]], i, j);
      });
    }
    // The stretches, each with its rate (mean, by length) and, for a trench, the side the plate above it stands on.
    for (let i = 0; i < K;) {
      let j = i;
      while (j < K && kinds[j] === kinds[i]) j++;
      const kind = kinds[i], whole = closed && i === 0 && j === K;
      let len = 0, rate = 0, side = 0, slab = 0, over = -1;
      for (let k = i; k < j; k++) {
        len += lens[k]; rate += rates[k] * lens[k];
        if (kind !== LINE.trench) continue;
        const ed = edges[order[k]], [lo, hi] = floats(ed.c) < floats(ed.j) ? [ed.c, ed.j] : [ed.j, ed.c];
        const p0 = cornerOf(k), p1 = cornerOf(k + 1), mid = norm([p0[0] + p1[0], p0[1] + p1[1], p0[2] + p1[2]]);
        const left = cross(mid, [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]), o = at(hi);
        side += Math.sign(dot([o[0] - mid[0], o[1] - mid[1], o[2] - mid[2]], left)) * lens[k];
        slab += h.age[lo] * lens[k];
        over = plateAt(hi);
      }
      const run = whole ? pts.slice() : Array.from({ length: j - i + 1 }, (_, k) => cornerOf(i + k));
      lines.push({ pts: smoothLine(run.map((v) => v.slice()), whole), closed: whole, kind, rate: len > 0 ? rate / len : 0, side: side > 0 ? 1 : side < 0 ? -1 : 0, slabAge: len > 0 ? slab / len : 0, over });
      i = j;
    }
  }

  // 3. Arc volcanoes along the trenches, on the plate above.
  const pts: number[][] = [], pKind: number[] = [], pAge: number[] = [], pPlume: number[] = [], pSize: number[] = [];
  let hint = 0;
  lines.forEach((l, li) => {
    if (l.kind !== LINE.trench || !l.side) return;
    const rand = random((h.params.seed * 2654435761 + li * 40503) >>> 0);
    const dip = ((30 + 30 * Math.min(1, l.slabAge / 100)) * Math.PI) / 180, offset = 110 / Math.tan(dip) / R;
    const seq = l.closed ? [...l.pts, l.pts[0]] : l.pts;
    // (How far along the segment the next volcano is, on the unit sphere.)
    let next = (rand() * ARC_SPACING_KM) / R;
    for (let i = 0; i + 1 < seq.length; i++) {
      const p0 = seq[i], p1 = seq[i + 1], seg = angle(p0, p1);
      if (seg <= 0) continue;
      const left = norm(cross(norm([p0[0] + p1[0], p0[1] + p1[1], p0[2] + p1[2]]), [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]));
      while (next < seg) {
        const f = next / seg;
        const p = norm([p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, p0[2] + (p1[2] - p0[2]) * f]);
        const c = Math.cos(offset), s = l.side * Math.sin(offset);
        const q = norm([p[0] * c + left[0] * s, p[1] * c + left[1] * s, p[2] * c + left[2] * s]);
        hint = walkNearest(mesh, q[0], q[1], q[2], hint);
        // (Only where the arc is still on the plate above: not past a narrow plate's far side.)
        if (plateAt(hint) === l.over) { pts.push(q); pKind.push(POINT.arc); pAge.push(0); pPlume.push(-1); pSize.push(1); }
        next += gamma(rand, ARC_SPACING_KM, ARC_EVENNESS) / R;
      }
      next -= seg;
    }
  });

  // 4. Hotspot volcanoes: one each million years over each active plume, carried with its plate to now.
  const plumes = plumesOf(h.params), D = h.times[0];
  let active = 0;
  const rotations = h.frameRotations;
  const conj = (q: ArrayLike<number>) => Float64Array.of(q[0], -q[1], -q[2], -q[3]);
  const turn = (f: number, id: number) => {
    // The plate's turn from picture f to f + 1 (its frame's rotation then, after its rotation now undone).
    const r0 = rotations![f], r1 = rotations![f + 1];
    if (8 * id + 7 >= r0.length || 8 * id + 7 >= r1.length || r0[8 * id + 7] !== 1 || r1[8 * id + 7] !== 1) return null;
    return quatMul(r1.subarray(8 * id, 8 * id + 4), conj(r0.subarray(8 * id, 8 * id + 4)));
  };
  const partOf = (q: Float64Array, share: number) => {
    const w = Math.max(-1, Math.min(1, q[0])), a = 2 * Math.acos(w), s = Math.sin(a / 2);
    if (Math.abs(s) < 1e-12) return Float64Array.of(1, 0, 0, 0);
    return quatAxisAngle(q[1] / s, q[2] / s, q[3] / s, a * share);
  };
  /** Where crust at x, made `ma` million years ago, is now (with the plate it is on); null where its plate is gone. */
  const carry = (x: number[], ma: number): number[] | null => {
    if (!rotations || ma <= 0) return x;
    let f = 0;
    while (f + 1 < F && h.times[f + 1] >= ma) f++;
    if (f >= P) return x;
    let v = x.slice(), cell = walkNearest(mesh, v[0], v[1], v[2], hint);
    const id0 = h.plates[f * n + cell];
    if (id0 === 255) return null;
    const q0 = turn(f, id0);
    if (!q0) return null;
    const share = (ma - h.times[f + 1]) / Math.max(1e-9, h.times[f] - h.times[f + 1]), out = [0, 0, 0];
    quatRotate(partOf(q0, share), v[0], v[1], v[2], out);
    v = out.slice();
    for (let k = f + 1; k < P; k++) {
      cell = walkNearest(mesh, v[0], v[1], v[2], cell);
      const id = h.plates[k * n + cell];
      if (id === 255) return null;
      const q = turn(k, id);
      if (!q) return null;
      quatRotate(q, v[0], v[1], v[2], out);
      v = out.slice();
    }
    hint = cell;
    return v;
  };
  plumes.forEach((pl, i) => {
    const from = Math.max(0, pl.start), to = Math.min(D, pl.end);
    if (to <= from) return;
    if (pl.end >= D) active++;
    let last: number[] | null = null;
    // From the youngest to the oldest volcano (Myr ago).
    for (let ma = D - to; ma <= D - from + 1e-9; ma += HOTSPOT_EVERY_MYR) {
      const now = carry([pl.x, pl.y, pl.z], ma);
      if (!now) continue;
      const c = walkNearest(mesh, now[0], now[1], now[2], hint);
      // (Gone if the crust there now is younger than the volcano: its own crust has gone down since.)
      if (plateAt(c) < 0 || h.age[c] < ma - 12.5) continue;
      // (Over a plate that has not moved, the volcanoes build one ever larger one.)
      if (last && angle(last, now) * R < 0.4 * ARC_SPACING_KM) continue;
      pts.push(now); pKind.push(POINT.hotspot); pAge.push(ma); pPlume.push(i); pSize.push(1);
      last = now;
    }
  });
  // 4b. (D335) The lesser plumes' volcanoes: as the plumes', over the last LESSER.forMyr, on the sea floor only.
  const lesser = lesserPlumesOf(h.params);
  lesser.forEach((pl, i) => {
    let last: number[] | null = null;
    for (let ma = 0; ma <= Math.min(D, LESSER.forMyr) + 1e-9; ma += HOTSPOT_EVERY_MYR) {
      const now = carry([pl.x, pl.y, pl.z], ma);
      if (!now) continue;
      const c = walkNearest(mesh, now[0], now[1], now[2], hint);
      if (plateAt(c) < 0 || h.age[c] < ma - 12.5 || kindAt(c) === CRUST.continental) continue;
      if (last && angle(last, now) * R < 0.4 * ARC_SPACING_KM) continue;
      pts.push(now); pKind.push(POINT.lesser); pAge.push(ma); pPlume.push(plumes.length + i); pSize.push(pl.strength);
      last = now;
    }
  });

  // 5. Packed.
  const lineStart = new Int32Array(lines.length + 1);
  let total = 0;
  lines.forEach((l, i) => { lineStart[i] = total; total += l.pts.length; });
  lineStart[lines.length] = total;
  const lineXyz = new Float32Array(3 * total), lengthKm = new Float64Array(6);
  lines.forEach((l, i) => { l.pts.forEach((p, k) => lineXyz.set(p, 3 * (lineStart[i] + k))); lengthKm[l.kind] += lineLength(l.pts, l.closed) * R; });
  return {
    lineStart, lineXyz, lineKind: Uint8Array.from(lines, (l) => l.kind), lineRate: Float32Array.from(lines, (l) => l.rate),
    lineSide: Int8Array.from(lines, (l) => l.side), lineSlabAge: Float32Array.from(lines, (l) => l.slabAge),
    pointXyz: Float32Array.from(pts.flat()), pointKind: Uint8Array.from(pKind), pointAge: Float32Array.from(pAge), pointPlume: Int16Array.from(pPlume),
    pointSize: Float32Array.from(pSize), lengthKm, plumes: plumes.length, activePlumes: active, lesserPlumes: lesser.length,
  };
}
