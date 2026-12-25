// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2, A): the courses a galaxy's gas and old
// light lie along: its great arms, and by lot spurs leaving them, broken pieces of arm, and short bits all over the outer
// disc (from the study's kit: kinds8.layout_d, make7.more_courses, make8.courses). The default Milky Way's are kept as data
// (galaxy6-milky-way.ts); a studio galaxy's arms are the app's own (galaxy-shape.ts, galaxy-arms.ts), where its star
// systems ride. Every number of chance has a key: the course, the place along it.
import { gauss, uni } from './galaxy6-lots.ts';
import { RADIUS, type Make6 } from './galaxy6-settings.ts';

/** A course: points evenly apart (some COURSE_STEP units), from its inner end out, how wide its gas and its old light lie, and at each point how much old light and gas it carries and how strongly its lane pulls. */
export interface Course6 { n: number; wide: number; wideOld: number; x: Float64Array; y: Float64Array; old: Float64Array; gas: Float64Array; lane: Float64Array }
export const COURSE_STEP = 0.25;

const smooth = (x: number): number => { const t = Math.min(Math.max(x, 0), 1); return t * t * (3 - 2 * t); };
/** A number wandering along a line of n points: mean 0, spread 1, the same for the same key; `long`: how long its waves are, in points. */
export function wander(n: number, long: number, a: number, b: number, lot: number): Float64Array {
  const r = Math.ceil(3.5 * long), k = Float64Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-0.5 * ((i - r) / long) ** 2)), s = 1 / Math.sqrt(k.reduce((t, v) => t + v * v, 0)), w = Float64Array.from({ length: n + 2 * r }, (_, i) => gauss(i - r, a, 2 * b, lot)), out = new Float64Array(n);
  for (let i = 0; i < n; i++) { let t = 0; for (let j = 0; j <= 2 * r; j++) t += k[j] * w[i + j]; out[i] = t * s; }
  return out;
}

/** A line as it is drawn, before its strengths: its places, its weight (gas; old light), how wide it is, how its ends fade (shares of its length). */
interface Line { x: number[]; y: number[]; weight: number; old: number; wide: number; wideOld: number; fade: readonly [number, number]; short?: boolean; /** (An arm of a studio galaxy) how much it is a great one, 0 to 1; the number its lots go by. */ firm?: number; key?: number }
/** The most gas a short piece carries at any place: by lot one in fifty would carry thrice that and shine as a bright dash by itself. */
const SHORT_MOST = 2.4;

/** A line's course: evenly spaced points, and what it carries at each: fading at its ends, wandering along its way, with gaps. */
function courseOf(s: Make6, l: Line, k: number): Course6 {
  const m = l.x.length, seg = new Float64Array(m), g = s.gas, lot = s.lot * 1000 + 700;
  for (let i = 1; i < m; i++) seg[i] = seg[i - 1] + Math.hypot(l.x[i] - l.x[i - 1], l.y[i] - l.y[i - 1]);
  const L = seg[m - 1], n = Math.max(3, Math.round(L / COURSE_STEP) + 1), c: Course6 = { n, wide: l.wide, wideOld: l.wideOld, x: new Float64Array(n), y: new Float64Array(n), old: new Float64Array(n), gas: new Float64Array(n), lane: new Float64Array(n) };
  const at = (units: number): number => units / (L / (n - 1)), a = wander(n, at(5), k, 0, lot), b = wander(n, at(1.6), k, 1, lot), p = wander(n, at(1.2), k, 2, lot), q = wander(n, at(2.2), k, 3, lot), r = wander(n, at(1.5), k, 4, lot);
  for (let i = 0, j = 1; i < n; i++) {
    const d = (L * i) / (n - 1), f = d / L; while (j < m - 1 && seg[j] < d) j++;
    const t = (d - seg[j - 1]) / (seg[j] - seg[j - 1] || 1), x = c.x[i] = l.x[j - 1] * (1 - t) + l.x[j] * t, y = c.y[i] = l.y[j - 1] * (1 - t) + l.y[j] * t, R = Math.hypot(x, y), ends = smooth(f / l.fade[0]) * smooth((1 - f) / l.fade[1]), on = smooth((R - g.armFrom) / g.armRise), firm = l.firm ?? (l.weight < 1 ? 0 : 1);
    let w = ends * Math.exp(g.vary * (0.8 * a[i] + 0.5 * b[i]));
    if (firm < 1) w *= 1 - (1 - firm) * g.patch * smooth((f - 0.55) / 0.4) * smooth(0.5 + 1.5 * p[i]);
    c.old[i] = l.old ** 1.2 * w * (firm > 0 ? 1 - firm * (1 - smooth((R - g.strongFrom) / g.strongRise)) : 1);
    c.gas[i] = l.weight * w * on * (1 - g.gap * smooth(1.4 * q[i] - 0.9));
    c.lane[i] = ends * on * Math.min(Math.max(0.9 + 0.3 * r[i], 0), 1) * Math.min(1, 0.55 + 0.45 * l.weight);          // the lane breaks and mends along its way
  }
  const f = l.short ? SHORT_MOST / Math.max(...c.gas) : 1;
  if (f < 1) for (let i = 0; i < n; i++) { c.gas[i] *= f; c.old[i] *= f; }
  return c;
}

/** A great arm as the app draws it: its places from its inner end out (units of the plan), whether it is one of the strong ones. (A studio galaxy's, D3020: how much gas it carries, the strongest 1.25; a branch leaves an arm; a piece is one of the many short ones of a fleecy pattern; the number its lots go by.) */
export interface Arm6 { x: number[]; y: number[]; strong: boolean; weight?: number; part?: 'branch' | 'piece'; key?: number }
/** An arm's places along a spiral: from `r0` at angle `th` outward to `r1`, its pitch in degrees (the app's trailing sense). */
export function spiralArm(r0: number, r1: number, th: number, pitch: number, strong = true): Arm6 {
  const n = 500, t = Math.tan((pitch * Math.PI) / 180), a: Arm6 = { x: [], y: [], strong };
  for (let i = 0; i < n; i++) { const u = (Math.log(r1 / r0) * i) / (n - 1), r = r0 * Math.exp(u), h = th + u / t; a.x.push(r * Math.cos(h)); a.y.push(r * Math.sin(h)); }
  return a;
}

/** Everything by lot along a line that starts at a place and winds outward with its own pitch (radians along the way). */
function drawn(r0: number, th0: number, long: number, m: number, pitch: (u: number, i: number) => number): { x: number[]; y: number[] } {
  const x: number[] = [], y: number[] = [], ds = long / m;
  for (let i = 0, r = r0, th = th0; i < m; i++) { const p = pitch(i / (m - 1), i); r += Math.sin(p) * ds; th += (Math.cos(p) / r) * ds; x.push(r * Math.cos(th)); y.push(r * Math.sin(th)); }
  return { x, y };
}

/** A design's courses: its arms (each wandering a little by itself; the lesser ones fainter, thinner and shorter; the fleecier the pattern the fainter all), spurs, pieces and bits. */
export function courses6(s: Make6, arms: readonly Arm6[]): Course6[] {
  // (a studio galaxy's arms lie where its shape says, D3020: they carry their own weights, and what lies beside them has its own numbers, whatever arms there are)
  const own = arms.some((a) => a.weight !== undefined);
  const lines: Line[] = [], great: Arm6[] = [], rad = Math.PI / 180, lot = s.lot * 1000 + 710, g = Math.max(1 - s.arms.fleece, 0), U = (k: number, m: number): number => uni(k, m, 0, lot), between = (k: number, m: number, a: number, b: number): number => a + (b - a) * U(k, m), four = (k: number, m: number): number => -[0, 1, 2, 3].reduce((t, i) => t + Math.log(U(k, m + i)), 0);
  // (many arms, or tight ones, lie closer together: each is narrower, with dark between them still)
  const apart = (2 * Math.PI * 8.5 * Math.tan((s.arms.pitch / 0.8) * (Math.PI / 180))) / Math.max(s.arms.n, 1), slim = Math.min(Math.max((apart / 5.5) ** 0.7, 0.4), 1);
  if (own) for (const a of arms) {
    const w = a.weight!, firm = smooth((w - 0.6) / 0.6), key = a.key!; if (w < 0.03) continue;
    if (a.part === 'piece') { const wide = between(5000 + key, 6, 0.16, 0.34); lines.push({ ...a, weight: w, old: 0.5 * w, wide, wideOld: 1.3 * wide, fade: [0.35, 0.45], short: true, firm: 0, key }); continue; }
    if (a.strong && !a.part && w > 0.5) great.push(a);
    lines.push({ ...a, weight: w, old: 1.04 * w, wide: slim * (0.35 + 0.45 * firm), wideOld: slim * (0.4 + 0.5 * firm), fade: a.part ? [0.12, 0.5] : [0.06, 0.2], firm, key });
  } else if (s.arms.n > 0) arms.forEach((a, k) => {
    const n = a.x.length, w1 = wander(n, (0.23 * n), k, 5, lot), w2 = wander(n, 0.071 * n, k, 6, lot), w = (i: number): number => s.arms.sway * (0.8 * w1[i] + 0.5 * w2[i]), weight = (a.strong ? 1.25 : 0.6) * g; if (weight <= 0.15) return;
    const R = a.x.map((x, i) => Math.hypot(x, a.y[i])), r0 = R[0] * (a.strong ? 1 : 1.25), r1 = R[n - 1] * (a.strong ? 1 : 0.68), x: number[] = [], y: number[] = [];
    for (let i = 0; i < n; i++) if (R[i] >= r0 && R[i] <= r1) { const f = Math.exp(w(i) - w(0)); x.push(a.x[i] * f); y.push(a.y[i] * f); }
    if (x.length < 4) return;
    if (weight >= 1) great.push({ x, y, strong: true });
    lines.push({ x, y, weight, old: 1.04 * weight, wide: weight > 0.7 ? 0.8 : 0.35, wideOld: weight > 0.7 ? 0.9 : 0.4, fade: [0.06, 0.3] });
  });
  const spurs = great.length ? s.arms.spurs : 0;
  for (let k = 0; k < spurs + s.arms.pieces; k++) {
    const q = 100 + k, spur = k < spurs;          // a spur leaves a great arm's outer side steeply and bends over to trail; a piece is a short faint arm of its own
    let r0 = Math.sqrt(between(q, 0, 4.2 ** 2, 16.5 ** 2)), th = between(q, 1, 0, 2 * Math.PI), a = (8 + 2.2 * four(q, 8)) * s.arms.pieceOpen, b = a, long = between(q, 2, 3, 9), w = between(q, 3, 0.3, 0.75);
    if (spur) { const p = great[Math.floor(U(q, 0) * great.length)], i = Math.floor(p.x.length * between(q, 1, 0.02, 0.75)); r0 = Math.hypot(p.x[i], p.y[i]); th = Math.atan2(p.y[i], p.x[i]); b = between(q, 5, 9, 16) * s.arms.pieceOpen; a = Math.max(between(q, 4, 32, 48), Math.min(b + 15, 65)); long = between(q, 2, 1.6, 5); w = between(q, 3, 0.35, 0.8); }
    if (r0 > 12) w *= 0.8; w *= s.arms.beside;
    const m = 100, n = wander(m, 0.2 * m, q, 7, lot), wide = between(q, 6, 0.18, 0.34);
    lines.push({ ...drawn(r0, th, long, m, (u, i) => rad * (a + (b - a) * smooth(1.6 * u)) + 0.12 * n[i]), weight: w, old: 0.6 * w, wide, wideOld: 1.3 * wide, fade: spur ? [0.1, 0.6] : [0.35, 0.45], short: true });
  }
  // the outer disc of real spirals is no even shade but short broken pieces of arm of many sizes with gaps between them
  const { bits, bitR, bitLength, bitPitch, bitWide } = s.arms;
  for (let k = 0; k < bits; k++) {
    const q = 1000 + k, m = 60, n = wander(m, m / 3, q, 7, lot), p = rad * (bitPitch[0] + bitPitch[1] * four(q, 8)), w = s.arms.beside * between(q, 3, 0.8, 2.2), wide = bitWide * between(q, 6, 0.1, 0.24);
    lines.push({ ...drawn(Math.sqrt(between(q, 0, bitR[0] ** 2, bitR[1] ** 2)), between(q, 1, 0, 2 * Math.PI), bitLength[0] * (bitLength[1] / bitLength[0]) ** U(q, 2), m, (_, i) => p + 0.18 * n[i]), weight: w, old: 0.4 * w, wide, wideOld: 1.3 * wide, fade: [0.35, 0.45], short: true });
  }
  let k = own ? 400 : 0; return lines.map((l) => courseOf(s, l, l.key ?? k++));
}

/** A strand of the app's arms (galaxy-arms.ts): its own arms come first, then the short pieces of a fleecy pattern, then the branches. */
interface Strand6 { arm: number; k: number; from: number; to: number; weight: number }
/** How much gas the strongest arm carries, and one of the others; a branch or a short piece, for the strength the app gives it. */
const STRONG = 1.25, LESSER = 0.95, OTHER = 0.875, BRANCH = 1.6, PIECE = 1.7;
/**
 * The app's own arms as the making wants them (galaxy-arms.ts's strands and their places, light-years): the pattern's
 * arms, its branches and the short pieces of a fleecy one. `placed`: where a place of the pattern is drawn, and its star
 * systems with it (galaxy-ride.ts, `unpush`): the arms' own sway.
 */
export function armsOf<S extends Strand6>(m: { radiusLy: number; arms: readonly unknown[] }, strands: readonly S[], courseAt: (s: S, beta: number) => [number, number], placed: (x: number, y: number) => readonly [number, number]): Arm6[] {
  const f = RADIUS / m.radiusLy, arms = m.arms.length; let last = 0;
  return strands.map((s) => {
    // (a piece spans 60 degrees at the most, a branch 85 and more)
    const part = s.k < arms ? undefined : s.to - s.from > 70 ? 'branch' as const : 'piece' as const, strong = arms < 3 || (part ? s.arm : s.k) < 2, n = part === 'piece' ? 24 : part ? 80 : 240;
    if (part === 'branch' && !last) last = s.k;
    const a: Arm6 = { x: [], y: [], strong, ...(part ? { part } : {}), weight: part ? (part === 'piece' ? PIECE : BRANCH) * s.weight : (strong ? STRONG : LESSER / OTHER) * s.weight, key: part === 'piece' ? 700 + s.k - arms : part ? 100 + s.k - last : s.k };
    for (let i = 0; i < n; i++) { const [x, y] = placed(...courseAt(s, s.to + ((s.from - s.to) * i) / (n - 1))); a.x.push(x * f); a.y.push(y * f); }
    return a;
  });
}
