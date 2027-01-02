// Land from the real Earth, ranges (Map Studio, D4045): where a planet's own history gives a reason for a mountain range.
//
// A simulated planet knows its plate boundaries of the present as lines, each stretch with its kind and rate
// (tectonics/features.ts), and of every cell of its crust what happened to it. Read here into the lines a range belongs on:
//  - a trench with land on the plate above it: a chain along that coast (the Andes' cause);
//  - a collision line with land to both sides: a belt, with the high land behind it on the side that stands higher;
//  - (old joins of the crust, far from today's lines: worn ranges; from the cells' marks.)
// Nothing of the planet's history is changed: this is only how the builder reads it.
import { ballRead } from './ball.ts';
import { SHAPE_N, SHAPE_WIDE, type Shape } from './describe.ts';
import { acrossOf, ballLine, beside, lineAt, lineKm, strengthsOf, HIGH, RANGE, STEP_KM, type BallLine } from './ranges.ts';
import type { V3 } from '../detail/cube.ts';

/** The kinds of a planet's plate lines as tectonics/features.ts names them (`LINE` there). */
const TRENCH = 3, COLLISION = 4;
/** What happened to a cell of crust (`TAG` in tectonics/plates.ts), and continental crust (`CRUST`). */
const SUTURE = 1, CONTINENTAL = 2, ARC = 3;

/** What the builder is told of a planet beside its heights: its plate lines (as tectonics/features.ts gives them) and, where known, its crust's cells. */
export interface PlanetCauses {
  lineStart: Int32Array; lineXyz: Float32Array; lineKind: Uint8Array; lineRate: Float32Array; lineSide: Int8Array;
  /** The crust's cells: where they lie (x y z each), their kind of crust and what happened to them. */
  cellXyz?: Float64Array | Float32Array; cellKind?: Uint8Array; cellTags?: Uint8Array;
  /** (D4071) Its volcanoes away from plate lines, as tectonics/features.ts lists them: where each stands today, its kind (`POINT` there), its age (Myr) and which plume made it. */
  pointXyz?: Float32Array; pointKind?: Uint8Array; pointAge?: Float32Array; pointPlume?: Int16Array;
}

/** What the builder is told, from a planet's lines (tectonics/features.ts) and, where it has one, its history (the crust's kinds through time, the last today's; what happened to each cell) on its mesh's cells (`cellXyz`). */
export function causesOf(lines: Pick<PlanetCauses, 'lineStart' | 'lineXyz' | 'lineKind' | 'lineRate' | 'lineSide' | 'pointXyz' | 'pointKind' | 'pointAge' | 'pointPlume'>, history: { times: ArrayLike<number>; kinds: Uint8Array; tags: Uint8Array } | null, cellXyz: Float64Array | Float32Array): PlanetCauses {
  const out: PlanetCauses = { lineStart: lines.lineStart, lineXyz: lines.lineXyz, lineKind: lines.lineKind, lineRate: lines.lineRate, lineSide: lines.lineSide };
  if (lines.pointXyz && lines.pointKind && lines.pointAge && lines.pointPlume) { out.pointXyz = lines.pointXyz; out.pointKind = lines.pointKind; out.pointAge = lines.pointAge; out.pointPlume = lines.pointPlume; }
  const n = cellXyz.length / 3;
  if (history && history.tags.length === n && history.kinds.length === n * history.times.length) { out.cellXyz = cellXyz; out.cellKind = history.kinds.slice((history.times.length - 1) * n); out.cellTags = history.tags; }
  return out;
}

/** A line of a planet that a range belongs on. */
export interface RangeLine {
  kind: number; /** The side its high ground lies on, walking along it (1 left, −1 right, 0 not known). */ side: number; rate: number; line: BallLine;
  /** (D4053) What stands across it on the planet's own land (`acrossOf`), and the size of its cause at each of its points and as a whole (`strengthOf`: from 0 to 1). */
  across: ReturnType<typeof acrossOf>; strength: Float32Array; size: number;
  /** (D4053) Whether it belongs to one of the planet's few great systems of ranges (`GREAT_SIZE`), and to which system of lines (−1: none). */
  great: boolean; system: number;
  /** (D4061) How great its system is, from 0 (none: `GREAT_FROM` and less) to 1 (`GREAT_SIZE` and more): a nearly great cause gets a nearly great range. */
  greatness: number;
}
/**
 * Lines with a high cause that come within `JOIN_KM` of each other (the breadth of a highland with lines on both its
 * sides) are one system of ranges, as the Andes' stretches are, or the Himalaya with the Karakoram. A system's size is
 * how much crust it has raised: each line's strength squared (a range's height times its breadth) times its length
 * (km), all together. From `GREAT_SIZE` on it is a great one. On the Earth, by its own plate lines, the Himalaya's
 * system comes to some 2,700 and the Andes' to 2,100; the next, the Zagros, to 300: so the Earth has two. The bar stands at half
 * the Andes': a planet has as many great systems as its history gives it, some none (four test planets: 3, 0, 1 and 4; at
 * 1,400 it was 2, 0, 1 and 1, half the Earth's, and planet 5's high land was half lost).
 */
export const JOIN_KM = 900, GREAT_SIZE = 1000;
/**
 * (D4061) No hard bar: from this size on a system is the greater the nearer it comes to `GREAT_SIZE` (planet 7's massif, a
 * system of 858, had got none of a great range's height or breadth). The Earth's third, the Zagros at 300, stays at none:
 * its two stand far above the rest as before.
 */
export const GREAT_FROM = 500;
/** Outside a great system no line asks for a cause greater than this (so a planet's few great ranges stand where its history made them, and high ranges elsewhere). */
export const LESSER_STRENGTH = 0.6;
/** What a line asks for, for the order the lines are laid in: its strength, outside a great system no more than `LESSER_STRENGTH`. */
export const askOf = (l: RangeLine) => Math.min(l.size, LESSER_STRENGTH + l.greatness * (1 - LESSER_STRENGTH));
function systemsOf(lines: RangeLine[], R: number): void {
  const strong = lines.map((_, i) => i).filter((i) => lines[i].size >= HIGH && lines[i].kind !== RANGE.arc), of = new Map<number, number>(strong.map((i) => [i, i])), near = Math.cos(JOIN_KM / R);
  const root = (i: number): number => { while (of.get(i) !== i) i = of.get(i)!; return i; };
  const touch = (a: BallLine, b: BallLine) => { for (let i = 0; i < a.n; i += 2) for (let j = 0; j < b.n; j += 2) if (a.xyz[3 * i] * b.xyz[3 * j] + a.xyz[3 * i + 1] * b.xyz[3 * j + 1] + a.xyz[3 * i + 2] * b.xyz[3 * j + 2] > near) return true; return false; };
  for (let a = 0; a < strong.length; a++) for (let b = a + 1; b < strong.length; b++) if (root(strong[a]) !== root(strong[b]) && touch(lines[strong[a]].line, lines[strong[b]].line)) of.set(root(strong[b]), root(strong[a]));
  const sum = new Map<number, number>();
  for (const i of strong) sum.set(root(i), (sum.get(root(i)) ?? 0) + lines[i].size ** 2 * lineKm(lines[i].line));
  for (const i of strong) { const size = sum.get(root(i))!; lines[i].system = root(i); lines[i].great = size >= GREAT_SIZE; lines[i].greatness = Math.max(0, Math.min(1, (size - GREAT_FROM) / (GREAT_SIZE - GREAT_FROM))); }
}
/** The size of the system a line belongs to (a line of none: its own). */
export function systemSize(lines: RangeLine[], l: RangeLine): number {
  return l.system < 0 ? l.size ** 2 * lineKm(l.line) : lines.reduce((s, o) => s + (o.system === l.system ? o.size ** 2 * lineKm(o.line) : 0), 0);
}
/** A line with the size of its cause read from the planet's own land. */
function sized(planet: Shape, l: Pick<RangeLine, 'kind' | 'side' | 'rate' | 'line'>): RangeLine {
  const across = acrossOf(planet, l.line, l.kind === RANGE.arc ? 0 : l.side), st = strengthsOf(l.kind, l.rate, across, l.line.stepKm);
  return { ...l, across, strength: st.at, size: st.whole, great: false, system: -1, greatness: 0 };
}

/** The least length of such a line (km): a trench's, a collision's. */
const LEAST_COAST = 500, LEAST_COLLISION = 300;
/** How far from its trench (km) a coast may lie and still be that trench's; and how far off a coast a real trench lies (the line a coast's range is laid along is the planet's trench brought that near to its coast). */
const COAST_FAR = 700;
/**
 * An island arc: the share of land near (within some 100 km) that says islands stand there, and the most of it (where more
 * land stands above a trench at sea, a great island, real arcs of small islands would take its land away: its land is
 * chosen as everywhere); how far above its trench the islands may stand (km); the least length of one (km).
 */
const ISLES = 0.02, ARC_MOST = 0.3, ARC_FAR = 400, LEAST_ARC = 500;
export const COAST_KM = 150;

const two = new Float32Array(2);
/** The lines of a planet that a range belongs on, the one that asks for the greatest range first (D4053: `askOf`; of two alike the stronger, then the longer). `planet`: its land described (describe.ts). */
export function rangeLinesOf(c: PlanetCauses, planet: Shape): RangeLine[] {
  const R = planet.radiusKm, out: Bare[] = [], p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
  const landAt = (v: ArrayLike<number>) => { ballRead(SHAPE_N, [planet.near], v, two); return two[0]; };
  const highAt = (v: ArrayLike<number>) => { ballRead(SHAPE_WIDE, [planet.high, planet.wide], v, two); return two[1] > 0.05 ? two[0] : 0; };
  for (let i = 0; i + 1 < c.lineStart.length; i++) {
    const kind = c.lineKind[i];
    if (kind !== TRENCH && kind !== COLLISION) continue;
    const pts: V3[] = [];
    for (let k = c.lineStart[i]; k < c.lineStart[i + 1]; k++) pts.push([c.lineXyz[3 * k], c.lineXyz[3 * k + 1], c.lineXyz[3 * k + 2]]);
    if (pts.length < 2) continue;
    const raw = ballLine(pts, R, STEP_KM, 100), on = new Uint8Array(raw.n), lean = new Float32Array(raw.n), far = new Float32Array(raw.n), side = c.lineSide[i];
    if (kind === TRENCH && !side) continue;
    // (A trench at sea: where the planet's own islands stand above it, and how far from it.)
    const isles = new Uint8Array(raw.n), islesFar = new Float32Array(raw.n);
    for (let k = 0; k < raw.n; k++) {
      lineAt(raw, k * STEP_KM, p, d);
      if (kind === TRENCH) {
        // (Its coast: the first place on the plate above where half the ground near is land, with land behind it.)
        for (let off = 0; off <= COAST_FAR && !on[k]; off += 25) {
          beside(p, d, side, off, R, q);
          if (landAt(q) < 0.5) continue;
          beside(p, d, side, off + 150, R, q);
          if (landAt(q) >= 0.5) { on[k] = 1; far[k] = off; }
        }
        if (!on[k]) { let most = ISLES; for (let off = 50; off <= ARC_FAR; off += 25) { beside(p, d, side, off, R, q); const l = landAt(q); if (l > most) { most = l; isles[k] = 1; islesFar[k] = off; } } if (most > ARC_MOST) isles[k] = 0; }
      } else { let s = 0; for (const g of [1, -1]) { beside(p, d, g, 150, R, q); s += landAt(q) / 2; beside(p, d, g, 300, R, q); lean[k] += g * highAt(q); } on[k] = s >= 0.5 ? 1 : 0; }
    }
    // Gaps of up to 150 km closed; then each stretch long enough.
    for (let k = 1; k + 1 < raw.n; k++) if (!on[k] && on[k - 1]) { let e = k; while (e < raw.n && !on[e]) e++; if (e < raw.n && e - k <= 3) { on.fill(1, k, e); far.fill((far[k - 1] + far[e]) / 2, k, e); } }
    for (let k = 0; k < raw.n;) {
      if (!on[k]) { k++; continue; }
      let e = k; while (e < raw.n && on[e]) e++;
      const km = (e - 1 - k) * STEP_KM;
      if (km >= (kind === TRENCH ? LEAST_COAST : LEAST_COLLISION)) {
        const part: V3[] = []; let l = 0;
        for (let m = k; m < e; m++) {
          l += lean[m];
          if (kind !== TRENCH) { part.push([raw.xyz[3 * m], raw.xyz[3 * m + 1], raw.xyz[3 * m + 2]]); continue; }
          // (The trench brought to where a real one lies off its coast: by the coast's distance, evened along the line.)
          let s = 0, w = 0;
          for (let a = Math.max(k, m - 4); a <= Math.min(e - 1, m + 4); a++) { s += far[a]; w++; }
          lineAt(raw, m * STEP_KM, p, d); beside(p, d, side, s / w - COAST_KM, R, q);
          part.push([q[0], q[1], q[2]]);
        }
        l /= e - k;
        out.push({ kind: kind === TRENCH ? RANGE.coast : RANGE.collision, side: kind === TRENCH ? side : l > 250 ? 1 : l < -250 ? -1 : 0, rate: c.lineRate[i], line: ballLine(part, R, STEP_KM, 250) });
      }
      k = e;
    }
    // The island arcs: the stretches of a trench at sea with the planet's own islands above it; the line is brought to where they stand.
    if (kind === TRENCH) {
      for (let k = 1; k + 1 < raw.n; k++) if (!isles[k] && !on[k] && isles[k - 1]) { let e = k; while (e < raw.n && !isles[e] && !on[e]) e++; if (e < raw.n && isles[e] && e - k <= 6) { isles.fill(1, k, e); islesFar.fill((islesFar[k - 1] + islesFar[e]) / 2, k, e); } }
      for (let k = 0; k < raw.n;) {
        if (!isles[k]) { k++; continue; }
        let e = k; while (e < raw.n && isles[e]) e++;
        if ((e - 1 - k) * STEP_KM >= LEAST_ARC) {
          const part: V3[] = [];
          for (let m = k; m < e; m++) {
            let s = 0, w = 0;
            for (let a = Math.max(k, m - 6); a <= Math.min(e - 1, m + 6); a++) { s += islesFar[a]; w++; }
            lineAt(raw, m * STEP_KM, p, d); beside(p, d, side, s / w, R, q);
            part.push([q[0], q[1], q[2]]);
          }
          out.push({ kind: RANGE.arc, side, rate: c.lineRate[i], line: ballLine(part, R, STEP_KM, 250) });
        }
        k = e;
      }
    }
  }
  out.push(...oldJoins(c, planet, out.filter((l) => l.kind !== RANGE.arc)));
  const sizedLines = out.map((l) => sized(planet, l)).sort((a, b) => b.size - a.size || lineKm(b.line) - lineKm(a.line));
  systemsOf(sizedLines, R);
  // (The great systems' lines first, so that the greatest real ranges go to them; then by what each asks for.)
  // (D4061: the wholly great first, as before the sliding scale: a nearly great system's strongest line does not take the Earth's greatest range from them.)
  return sizedLines.sort((a, b) => (b.great ? 1 : 0) - (a.great ? 1 : 0) || askOf(b) - askOf(a) || b.size - a.size || lineKm(b.line) - lineKm(a.line));
}

/** How far from a line of today (km) an old join still counts as that line's own, and the least length of an old range (km). */
const OLD_CLEAR = 500, LEAST_OLD = 500;
type Bare = Pick<RangeLine, 'kind' | 'side' | 'rate' | 'line'>;
/** An old join whose land still stands this high along it (m, the mean of its highest) counts as a young one. */
const YOUNG_M = 1800;
/** Land of a planet that stands this high (m, within some 50 km) far from every line above is a range's too. */
const STAND_M = 1300;
/**
 * Old joins of the crust: continental cells that were joined on in a collision long ago, in rows far from today's
 * trenches and collisions by land. Each group of such cells touching each other gives the line through it along which it
 * is longest. Then the same of the planet's other high land far from all these lines: whatever in its history raised it,
 * its mountains are a range along the way it is longest.
 */
function oldJoins(c: PlanetCauses, planet: Shape, today: Bare[]): Bare[] {
  const joins = through(c, planet, today, false);
  return [...joins, ...through(c, planet, [...today, ...joins], true)];
}
function through(c: PlanetCauses, planet: Shape, today: Bare[], standing: boolean): Bare[] {
  const { cellXyz: xyz, cellKind: kinds, cellTags: tags } = c;
  if (!xyz || !kinds || !tags) return [];
  const R = planet.radiusKm, n = kinds.length, cellKm = Math.sqrt((4 * Math.PI * R * R) / n), out: Bare[] = [];
  const far = Math.cos(OLD_CLEAR / R), near: number[] = [];
  for (const t of today) for (let k = 0; k < t.line.n; k += 2) near.push(t.line.xyz[3 * k], t.line.xyz[3 * k + 1], t.line.xyz[3 * k + 2]);
  const cells: number[] = [];
  for (let k = 0; k < n; k++) {
    if (standing ? kinds[k] !== CONTINENTAL && kinds[k] !== ARC : kinds[k] !== CONTINENTAL || !(tags[k] & SUTURE)) continue;
    const x = xyz[3 * k], y = xyz[3 * k + 1], z = xyz[3 * k + 2];
    ballRead(SHAPE_N, [planet.near, planet.tall], [x, y, z], two);
    if (two[0] < 0.6 || (standing && two[1] < STAND_M)) continue;
    let clear = true;
    for (let q = 0; q < near.length && clear; q += 3) if (near[q] * x + near[q + 1] * y + near[q + 2] * z > far) clear = false;
    if (clear) cells.push(k);
  }
  // Groups of cells within a cell and a half of each other.
  const touch = Math.cos((1.6 * cellKm) / R), group = new Int32Array(cells.length).fill(-1);
  let groups = 0;
  for (let a = 0; a < cells.length; a++) {
    if (group[a] >= 0) continue;
    const stack = [a]; group[a] = groups;
    while (stack.length) { const u = stack.pop()!, ku = cells[u]; for (let b = 0; b < cells.length; b++) if (group[b] < 0 && xyz[3 * ku] * xyz[3 * cells[b]] + xyz[3 * ku + 1] * xyz[3 * cells[b] + 1] + xyz[3 * ku + 2] * xyz[3 * cells[b] + 2] > touch) { group[b] = groups; stack.push(b); } }
    groups++;
  }
  for (let g = 0; g < groups; g++) {
    const mine = cells.filter((_, a) => group[a] === g);
    if (mine.length < 3) continue;
    // Its middle, and the direction it is longest in (the greatest spread of its cells about the middle).
    const m = [0, 0, 0];
    for (const k of mine) { m[0] += xyz[3 * k]; m[1] += xyz[3 * k + 1]; m[2] += xyz[3 * k + 2]; }
    const ml = Math.hypot(m[0], m[1], m[2]); m[0] /= ml; m[1] /= ml; m[2] /= ml;
    const e = Math.abs(m[2]) < 0.9 ? [-m[1], m[0], 0] : [1, 0, 0], el = Math.hypot(e[0], e[1], e[2]); e[0] /= el; e[1] /= el; e[2] /= el;
    const nn = [m[1] * e[2] - m[2] * e[1], m[2] * e[0] - m[0] * e[2], m[0] * e[1] - m[1] * e[0]];
    let sxx = 0, syy = 0, sxy = 0;
    const at = mine.map((k) => { const x = xyz[3 * k] * e[0] + xyz[3 * k + 1] * e[1] + xyz[3 * k + 2] * e[2], y = xyz[3 * k] * nn[0] + xyz[3 * k + 1] * nn[1] + xyz[3 * k + 2] * nn[2]; sxx += x * x; syy += y * y; sxy += x * y; return [x, y]; });
    const a = 0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(a), sa = Math.sin(a);
    // The cells in rows across that direction, a cell wide: the line goes through each row's middle.
    const rows = new Map<number, { t: number; u: number; c: number }>();
    for (const [x, y] of at) { const t = (x * ca + y * sa) * R, u = (-x * sa + y * ca) * R, r = Math.round(t / cellKm), w = rows.get(r) ?? { t: 0, u: 0, c: 0 }; w.t += t; w.u += u; w.c++; rows.set(r, w); }
    const order = [...rows.keys()].sort((x, y) => x - y);
    if ((order[order.length - 1] - order[0]) * cellKm < LEAST_OLD) continue;
    const pts: V3[] = order.map((r) => { const w = rows.get(r)!, t = w.t / w.c / R, u = w.u / w.c / R, x = t * ca - u * sa, y = t * sa + u * ca, v = [m[0] + x * e[0] + y * nn[0], m[1] + x * e[1] + y * nn[1], m[2] + x * e[2] + y * nn[2]], l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l] as V3; });
    // (A join that still stands high is a young one: its range is a collision's, with its high land to the higher side.)
    const line = ballLine(pts, R, STEP_KM, 300), p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
    let top = 0, lean = 0;
    for (let k = 0; k < line.n; k++) {
      lineAt(line, k * STEP_KM, p, d);
      let here = 0;
      for (const g2 of [1, -1]) for (const km of [0, 100, 200, 300]) { beside(p, d, g2, km, R, q); ballRead(SHAPE_N, [planet.tall, planet.near], q, two); if (two[1] > 0.3 && two[0] > here) here = two[0]; if (km === 300) { ballRead(SHAPE_WIDE, [planet.high, planet.wide], q, two); lean += g2 * (two[1] > 0.05 ? two[0] : 0); } }
      top += here;
    }
    top /= line.n; lean /= line.n;
    out.push(top >= YOUNG_M ? { kind: RANGE.collision, side: lean > 250 ? 1 : lean < -250 ? -1 : 0, rate: 0, line } : { kind: RANGE.old, side: 0, rate: 0, line });
  }
  return out;
}
