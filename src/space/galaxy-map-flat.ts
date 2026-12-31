// A galaxy as flat shapes (D3049), for a design that draws it as a diagram: its arms as ribbons along the very lines it is
// built from (galaxy6-plan.ts), each as wide as it is great, narrowing to a point where the disc ends; its bar and its middle
// where their own light is the greater, by the laws they are made with (galaxy6-glsl.ts, `LIGHT_FS`), not measured off a
// picture. One without arms: the lines of equal light of what was made. Outlines in light-years from the middle, y up.
import { contour, ringsArea, type Ring } from '../star-borders/grid.ts';
import type { GalaxySettings } from './galaxy.ts';
import { type MapLayers, ofByte } from './galaxy-map-layers.ts';
import { lawOf, strengthOf } from './galaxy6-body.ts';
import type { Course6 } from './galaxy6-courses.ts';
import { gamma } from './galaxy6-light.ts';
import type { Plan6 } from './galaxy6-plan.ts';
import { type Make6, RADIUS } from './galaxy6-settings.ts';
import { plan6Key, plan6Of } from './galaxy6-view-on.ts';

/** An arm (or a piece of one beside the arms, or a ring): its outline, the line along the middle of it where it is wide enough for its name, how great it is (0 to 1). */
export interface Ribbon { kind: 'arm' | 'piece' | 'ring'; firm: number; outline: Float64Array; line: Float64Array }
export interface FlatGalaxy {
  /** Where its disc ends, and two rings within it (radii, the outermost first); for one without arms its shape instead, from the outermost line of equal light in, and whether the innermost are a middle of old stars. */
  discs: number[]; levels: Ring[][]; old: boolean;
  /** The faintest first, so that a great one lies over a small. */
  ribbons: Ribbon[];
  /** The bar with the middle, and the middle alone, where they outshine the disc. */
  bar: Ring | null; middle: Ring | null;
}

const clamp = (v: number, a: number, b: number): number => Math.min(Math.max(v, a), b), norm = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), smooth = (v: number): number => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
/** Where the disc of a galaxy with arms ends on the map: a share of its radius. */
export const DISC = 0.88;

/** A course's points with what of it is seen: from where it first carries stars (a great arm: from where it begins) to where the disc ends; its line smoothed. */
function drawn(c: Course6, end: number, whole = false): Array<[number, number]> {
  const n = c.n, most = c.old.reduce((a, b) => Math.max(a, b), 0); let from = 0, to = n - 1; while (!whole && from < to && c.old[from] < 0.12 * most) from++; while (to > from && Math.hypot(c.x[to], c.y[to]) > end) to--;
  const out: Array<[number, number]> = []; for (let i = from; i <= to; i++) { let x = 0, y = 0, w = 0; const reach = Math.min(n > 80 ? 12 : 4, i - from, to - i); for (let j = -reach; j <= reach; j++) { const q = 1 - Math.abs(j) / (reach + 1); x += q * c.x[i + j]; y += q * c.y[i + j]; w += q; } out.push([x / w, y / w]); } return out;
}
/** A ribbon round a line, half as wide at each point as `half` says: up its left side, down its right. */
function ribbon(line: ReadonlyArray<readonly [number, number]>, half: (i: number) => number, ly: number): Float64Array {
  const n = line.length, out = new Float64Array(4 * n);
  for (let i = 0; i < n; i++) { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, h = half(i), nx = (-dy / d) * h, ny = (dx / d) * h, [x, y] = line[i]; out[2 * i] = (x + nx) * ly; out[2 * i + 1] = (y + ny) * ly; out[4 * n - 2 - 2 * i] = (x - nx) * ly; out[4 * n - 1 - 2 * i] = (y - ny) * ly; }
  return out;
}
const flatLine = (line: ReadonlyArray<readonly [number, number]>, ly: number): Float64Array => Float64Array.from(line.flatMap(([x, y]) => [x * ly, y * ly]));

/** Half the width of an arm by how wide its gas lies; of a piece beside the arms. */
const ARM = (wide: number): number => 0.09 + 0.43 * wide, PIECE = (wide: number): number => 0.05 + 0.3 * wide;
/** A great arm's line begun at the end of the bar it trails from (`tip`: how far out that is, and `way`, the bar's angle): its first stretch led out from there. */
function sprung(line: Array<[number, number]>, tip: number, way: number): Array<[number, number]> {
  const a0 = Math.atan2(line[0][1], line[0][0]), run = Math.sign(norm(Math.atan2(line[8][1], line[8][0]) - a0)), end = Math.abs(norm(a0 - way)) < Math.PI / 2 ? way : way + Math.PI, on = ([x, y]: [number, number]): number => norm(Math.atan2(y, x) - end) * run;
  if (Math.hypot(...line[0]) > 1.7 * tip || Math.abs(on(line[0])) > 0.7) return line; let from = 0; while (from < line.length - 12 && on(line[from]) < 0) from++;
  const led = line.slice(from).map(([x, y], i, all): [number, number] => { const t = i < 40 && on([x, y]) < 0.75 && on([x, y]) >= 0 && (i === 0 || on(all[i - 1]) >= 0) ? smooth(on([x, y]) / 0.75) : 1, r = Math.hypot(x, y), q = (0.86 * tip + (r - 0.86 * tip) * t) / r; return [x * q, y * q]; });
  return [...[0.5, 0.62, 0.74].map((q): [number, number] => [q * tip * Math.cos(end), q * tip * Math.sin(end)]), ...led];
}
/** The arms, then the pieces beside them that stand clear of the arms and of one another, the strongest first and no more than read as spurs. */
function ribbonsOf(p: Plan6, tip: number): Ribbon[] {
  const { s, courses, ly } = p, end = DISC * RADIUS, out: Ribbon[] = [], had: Array<{ line: Array<[number, number]>; half: number }> = [], isArm = (c: Course6): boolean => c.n > 80, step = 0.25;
  const near = (x: number, y: number, by: number): boolean => had.some((h) => h.line.some(([u, v]) => (u - x) ** 2 + (v - y) ** 2 < (h.half + by) ** 2));
  for (const c of courses.filter(isArm)) {
    const firm = clamp((c.wide - 0.3) / 0.5, 0, 1), half = ARM(c.wide); let line = drawn(c, end, firm > 0.1); if (line.length < 12) continue; if (tip && firm > 0.1) line = sprung(line, tip, s.bar.angle);
    // (as wide as it is great, a lesser one rising to that; narrower from half way out, and at an end before it is a hair)
    const width = (i: number): number => { const r = Math.hypot(line[i][0], line[i][1]) / end; return half * Math.min((firm > 0.1 ? 0.7 : 0.12) + (0.9 * i * step) / 4, 1) * smooth((1 - r) / 0.6) ** 0.7; }; let n = line.length; while (n > 12 && width(n - 1) < 0.16 * half) n--; line = line.slice(0, n); had.push({ line, half });
    let wide = n; while (wide > 0.45 * n && width(wide - 1) < 0.72 * half) wide--;
    out.push({ kind: 'arm', firm, line: flatLine(line.slice(0, wide), ly), outline: ribbon(line, width, ly) });
  }
  // (none of them where there is no arm to stand beside: there the lines of equal light show what it is)
  const pieces = (had.length ? courses : []).filter((c) => !isArm(c) && c.n >= 10).map((c) => ({ c, much: (c.old.reduce((a, b) => a + b, 0) / c.n) * Math.sqrt(c.n) })).sort((a, b) => b.much - a.much); let many = 0;
  for (const { c, much } of pieces) {
    if (many >= 16 || much < 0.03 * pieces[0].much) break; const line = drawn(c, 0.8 * end), n = line.length, half = PIECE(c.wide); if (n < 9) continue;
    // (what of it lies on or close beside something greater would only blur that: most of it stands clear)
    const close = line.filter(([x, y]) => near(x, y, half + 0.35)).length; if (close > 0.3 * n) continue; many++; had.push({ line, half });
    out.push({ kind: 'piece', firm: clamp(much / pieces[0].much, 0, 1), line: flatLine(line, ly), outline: ribbon(line, (i) => half * Math.sin(Math.PI * clamp((i + 0.4) / n, 0, 1)) ** 0.55, ly) });
  }
  for (const g of s.rings ?? []) {
    const n = g.x.length - (Math.hypot(g.x[0] - g.x[g.x.length - 1], g.y[0] - g.y[g.y.length - 1]) < 1e-6 ? 1 : 0), line = Array.from({ length: n + 1 }, (_, i): [number, number] => [g.x[i % n], g.y[i % n]]); if (n < 8) continue;
    out.push({ kind: 'ring', firm: g.kind === 0 ? 1 : 0.7, line: flatLine(line, ly), outline: ribbon(line, () => ARM(g.wide), ly) });
  }
  return out.reverse();
}

/** The light of the middle at a place of the plan (Suns a square parsec, as the smooth lights are laid): the bar's; all that is round about the middle; the old disc's, smooth. (`leans`: the bar's ends turned over into the arms, as they are.) */
export function middleLight(s: Make6, leans = true): (x: number, y: number) => { bar: number; round: number; disc: number } {
  const l = s.light, on = s.bar.on ? 1 : 0, B = l.barLong * s.bar.half, ca = Math.cos(s.bar.angle), sa = Math.sin(s.bar.angle), with_ = (k: number): number => 1 + (k - 1) * on, h = l.length * s.scale;
  const n = l.ballN, b = 2 * n - 1 / 3 + 0.009876 / n, half = 2.03 * l.ballR, ball = (((l.ball / 1e6) * l.bulge * b ** (2 * n)) / (2 * Math.PI * n * half ** 2 * gamma(2 * n))) * with_(l.ballBar), boxR = on ? [l.boxA * B, l.boxB * B] : [1.6 * l.bulgeR, 1.6 * l.bulgeR];
  // (a body in three dimensions: seen through from above)
  const t = s.body, law = t && lawOf(t), strong = t ? strengthOf(t) : 0, cw = Math.cos(t?.way ?? 0), sw = Math.sin(t?.way ?? 0);
  const through = (u: number): number => { if (!t || !law) return 0; let sum = 0, at = 0; for (let i = 0; i < 40; i++) { const z = 0.03 * 1.16 ** i, dz = z - at; sum += law(Math.hypot(u, z - dz / 2)) * dz; at = z; } return 2 * sum * strong * t.size * t.axes[2]; };
  return (x, y) => {
    const u = x - l.off[0], v = y - l.off[1], R = Math.hypot(u, v) + 1e-3, turn = (leans ? l.turn : 0) * on * smooth((R / B - 0.5) / 0.75), ct = Math.cos(turn), st = Math.sin(turn), p = ct * u - st * v, q = st * u + ct * v, bx = Math.abs(p * ca + q * sa), by = Math.abs(q * ca - p * sa);
    const wide = l.barW * B * (1 - l.taper * Math.min((bx / B) ** 2, 1)), in_ = smooth((l.cut - R) / 2), o = Math.sqrt(l.oval), O = Math.sqrt(l.boxOval), R2 = l.oval < 1 ? Math.hypot((u * ca + v * sa) * o, (v * ca - u * sa) / o) + 1e-3 : R;
    const bar = on ? l.bar * Math.exp(-((bx / (l.barSoft[0] * B)) ** l.barSoft[1]) - (by / wide) ** l.barSoft[2]) : 0, box = l.box * l.bulge * with_(l.boxBar) * Math.exp(-Math.hypot((bx * O) / boxR[0], by / O / boxR[1]));
    return { bar, round: box + l.wing * l.bulge * with_(l.wingBar) * Math.exp(-R2 / l.wingR) * in_ + ball * Math.exp(-b * Math.max(R2 / half, 0.012) ** (1 / n)) * in_ + (t ? through(Math.hypot((u * cw + v * sw) / t.axes[0], (v * cw - u * sw) / t.axes[1]) / t.size) : 0), disc: l.sun * Math.exp(-(R - 8.18) / h) };
  };
}
/** The outline round the middle inside which something is over 0, looked for outward along rays (none: there is no such place), no nearer than `least`. */
function outline(is: (x: number, y: number) => number, most: number, least: number, at: readonly [number, number], ly: number): Ring | null {
  const n = 144, r = new Float64Array(n); let any = false;
  for (let i = 0; i < n; i++) { const a = (2 * Math.PI * i) / n, c = Math.cos(a), s = Math.sin(a), f = (q: number): number => is(at[0] + q * c, at[1] + q * s); let q = 0; while (q < most && f(q + 0.08) > 0) q += 0.08; if (q > 0) { any = true; let lo = q, hi = q + 0.08; for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } q = lo; } r[i] = Math.max(q, least); }
  if (!any && !least) return null; const out = new Float64Array(2 * n); for (let i = 0; i < n; i++) { const a = (2 * Math.PI * i) / n; out[2 * i] = at[0] + r[i] * Math.cos(a); out[2 * i + 1] = at[1] + r[i] * Math.sin(a); } return rounded(out, ly);
}
/** An outline with points at even distances and its corners rounded off. */
function rounded(r: Float64Array, ly: number): Ring {
  const n = r.length / 2, m = 120, at = [0]; for (let i = 1; i <= n; i++) at.push(at[i - 1] + Math.hypot(r[2 * (i % n)] - r[2 * i - 2], r[2 * (i % n) + 1] - r[2 * i - 1])); let a = new Float64Array(2 * m);
  for (let k = 0, i = 1; k < m; k++) { const s = (at[n] * k) / m; while (at[i] < s) i++; const f = (s - at[i - 1]) / (at[i] - at[i - 1] || 1); for (const o of [0, 1]) a[2 * k + o] = (r[2 * i - 2 + o] * (1 - f) + r[2 * (i % n) + o] * f) * ly; }
  for (let k = 0; k < 6; k++) { const b = new Float64Array(2 * m); for (let i = 0; i < 2 * m; i++) b[i] = 0.5 * a[i] + 0.25 * (a[(i + 2) % (2 * m)] + a[(i + 2 * m - 2) % (2 * m)]); a = b; } return a;
}

/** The lines of equal light of a galaxy without arms, from the outermost in: each round as much of it as a circle of a share of its radius would be. */
const RINGS = [0.86, 0.68, 0.52, 0.37, 0.235, 0.12] as const;
export function levelsOf(l: MapLayers): Ring[][] {
  // (the light of old and young, over cells a fortieth of the radius wide, smoothed)
  const N = 220, by = l.n / N, f = new Float32Array(N * N), old = Float32Array.from({ length: 256 }, (_, i) => ofByte('old', i)), young = Float32Array.from({ length: 256 }, (_, i) => ofByte('young', i)), some = Math.max(1, Math.floor(by / 6));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, c = 0; for (let y = Math.floor(j * by); y < Math.min(l.n, (j + 1) * by); y += some) for (let x = Math.floor(i * by); x < Math.min(l.n, (i + 1) * by); x += some) { const k = 4 * (y * l.n + x); s += old[l.cells[k]] + 0.6 * young[l.cells[k + 1]]; c++; } f[j * N + i] = Math.log1p(s / c); }
  const g = new Float32Array(N * N), blur = (a: Float32Array, b: Float32Array, dx: number, r: number): void => { const dy = dx === 1 ? N : 1; for (let q = 0; q < N; q++) { let s = 0; for (let i = -r; i <= r; i++) s += a[q * dy + clamp(i, 0, N - 1) * dx]; for (let i = 0; i < N; i++) { b[q * dy + i * dx] = s / (2 * r + 1); s += a[q * dy + Math.min(N - 1, i + r + 1) * dx] - a[q * dy + Math.max(0, i - r) * dx]; } } };
  for (let k = 0; k < 2; k++) { blur(f, g, 1, 3); blur(g, f, N, 3); }
  // (how bright the brightest cells are that together are as large as a circle of each radius)
  const sorted = Float32Array.from(f).sort(), h = (2 * l.half) / N, grid = { x0: -l.half + h / 2, y0: -l.half + h / 2, h, nx: N, ny: N };
  return RINGS.map((r) => { const cells = (Math.PI * (r * l.radius) ** 2) / h ** 2, level = sorted[clamp(Math.round(N * N - cells), 0, N * N - 1)], over = Float32Array.from(f, (v) => v - level); return contour(grid, over).filter((q) => Math.abs(ringsArea([q])) > 0.0016 * Math.PI * l.radius ** 2); });
}

/** Outlines as smooth lines, through the middles between their points (`by`: light-years for one of theirs). */
export function softPath(rings: ReadonlyArray<ArrayLike<number>>, by: number): Path2D {
  const p = new Path2D(), u = by / 2;
  for (const r of rings) { const n = r.length / 2; for (let i = 0; i <= n; i++) { const a = 2 * (i % n), b = 2 * ((i + 1) % n), x = (r[a] + r[b]) * u, y = (r[a + 1] + r[b + 1]) * u; if (i) p.quadraticCurveTo(r[a] * by, r[a + 1] * by, x, y); else p.moveTo(x, y); } p.closePath(); } return p;
}
const named = new WeakMap<FlatGalaxy, Map<object, Array<{ name: string; path: number[][] }>>>();
/** The arms' names with the ribbons they belong to: each along the one that runs nearest its own line. */
export function armsIn(g: FlatGalaxy, arms: ReadonlyArray<{ name: string; path?: ReadonlyArray<readonly number[]> }>): Array<{ name: string; path: number[][] }> {
  let all = named.get(g); if (!all) named.set(g, all = new Map()); const had = all.get(arms); if (had) return had; const lines = g.ribbons.filter((r) => r.kind !== 'ring').map((r) => r.line);
  const out = arms.flatMap(({ name, path }) => {
    if (!path || path.length < 3) return []; const some = path.filter((_, i) => i % Math.ceil(path.length / 24) === 0); let least = Infinity, best: Float64Array | null = null;
    for (const l of lines) { let s = 0; for (const [x, y] of some) { let d = Infinity; for (let i = 0; i < l.length; i += 4) d = Math.min(d, (l[i] - x) ** 2 + (l[i + 1] - y) ** 2); s += Math.sqrt(d); if (s >= least) break; } if (s < least) { least = s; best = l; } }
    return best ? [{ name, path: Array.from({ length: best.length / 2 }, (_, i) => [best![2 * i], best![2 * i + 1]]) }] : [];
  });
  all.set(arms, out); return out;
}

const kept = new Map<string, FlatGalaxy>();
/** A galaxy's flat shapes (the last few kept). One without arms has none until its layers are there (null). */
export function flatGalaxy(g: GalaxySettings, layers: MapLayers | null): FlatGalaxy | null {
  const p = plan6Of(g), ribbons = p.courses.some((c) => c.n > 80), key = `${plan6Key(g)}|${ribbons ? '' : layers?.key ?? ''}`, had = kept.get(key); if (had) return had; if (!ribbons && !layers) return null;
  // (the bar as far as it has a quarter of its light, straight; the arms take up at its ends)
  const { s, ly } = p, light = middleLight(s, false), at = s.light.off, small = 0.024 * RADIUS, bar = s.bar.on ? outline((x, y) => { const q = light(x, y); return q.bar + q.round - 0.26 * s.light.bar; }, 0.8 * RADIUS, 0, at, 1) : null, out: FlatGalaxy = {
    discs: ribbons ? [DISC, 0.64, 0.4].map((r) => r * RADIUS * ly) : [], levels: ribbons ? [] : levelsOf(layers!), old: !ribbons && !s.bar.on, ribbons: ribbonsOf(p, bar ? bar.reduce((m, _, i) => (i % 2 ? m : Math.max(m, Math.hypot(bar[i] - at[0], bar[i + 1] - at[1]))), 0) : 0),
    bar: bar && bar.map((v) => v * ly),
    middle: ribbons || s.bar.on ? outline((x, y) => { const q = light(x, y); return q.round - 1.1 * light(at[0], at[1]).disc; }, 0.6 * RADIUS, small, at, ly) : null,
  };
  kept.set(key, out); if (kept.size > 8) kept.delete(kept.keys().next().value!); return out;
}
