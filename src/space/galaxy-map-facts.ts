// What is measured of a galaxy for the designs of its 2D map that say it (D3063): how much light, dust and gas lies in each ring
// round its middle, how much it shines altogether, the lines of equal light, its bar, and its arms: each traced along the crest
// of its young light, with how steeply it winds. All of it is taken from the layers the map is drawn from
// (galaxy-map-layers.ts) and the plan the galaxy is built by; nothing is made up. Light-years, and Suns.
import { contour, ringsArea, type Ring } from '../star-borders/grid.ts';
import type { GalaxySettings } from './galaxy.ts';
import { LAYER_NAMES, type LayerName, type MapLayers, ofByte } from './galaxy-map-layers.ts';
import { plan6Of } from './galaxy6-view-on.ts';

/** Light-years in a parsec. */
export const PARSEC = 3.26156;
/** An arm as measured: its crest (x, y, x, y… from the middle out), between which distances from the middle it runs, how steeply it winds (degrees; null: too short a stretch to say), whether it is one of the great ones. */
export interface ArmFact { name: string; line: Float64Array; from: number; to: number; pitch: number | null; great: boolean }
export interface GalaxyFacts {
  /** The mean of each layer in rings round the middle, each `step` wide (old and young light: Suns a square parsec). */
  step: number; rings: Readonly<Record<LayerName, Float32Array>>;
  /** All its light (Suns); how far out half of it lies; over which distance the disc's old light falls to a third (e; null: it has no such disc); where on the mean less than a Sun is left to a square parsec. */
  light: number; half: number; falls: number | null; rim: number;
  /** Its bar: half its length, and how it lies (radians, from the right to the left round). */
  bar: { half: number; turn: number } | null;
  arms: readonly ArmFact[];
  /** Lines of equal light, the faintest first: how much (Suns a square parsec), and the outlines round all that has more. Each is 2.512 times the one before: a magnitude. */
  levels: ReadonlyArray<{ value: number; rings: Ring[] }>;
  /** The layers at a place, smoothed over some 700 light-years; and the most there is of each, told so. */
  at(x: number, y: number): readonly [number, number, number, number]; most: readonly [number, number, number, number];
  /** Which of them there is so much of that a map shows it. */
  has: readonly LayerName[];
}
/** A magnitude, as astronomers count light. */
const MAGNITUDE = 10 ** 0.4;
/** The measuring grid's cells a side; how many rings are measured out to the edge of the map. */
const N = 384, RINGS = 120;
const clamp = (v: number, a: number, b: number): number => Math.min(Math.max(v, a), b);

/** A grid blurred by a bell curve of so many cells. */
function blurred(f: Float32Array, sigma: number): Float32Array {
  const r = Math.ceil(3 * sigma), k = Float32Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-0.5 * ((i - r) / sigma) ** 2)), sum = k.reduce((a, b) => a + b, 0); let a = f;
  for (const [along, line] of [[1, N], [N, 1]] as const) { const b = new Float32Array(N * N); for (let q = 0; q < N; q++) for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += k[j + r] * a[q * line + clamp(i + j, 0, N - 1) * along]; b[q * line + i * along] = s / sum; } a = b; } return a;
}

/** How steeply a straight line through points climbs. */
const fit = (pts: ReadonlyArray<readonly [number, number]>): number => { const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n; return pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0); };
/** How far a course turns round the middle at each of its points (radians, to the left), and how far out that is, by powers of e; from so far out on. */
function woundOf(pts: ReadonlyArray<readonly [number, number]>, from: number): Array<readonly [number, number]> { const out: Array<readonly [number, number]> = []; let turn = 0, was: number | null = null; for (const [x, y] of pts) { const a = Math.atan2(y, x), r = Math.hypot(x, y); if (was !== null) turn += Math.atan2(Math.sin(a - was), Math.cos(a - was)); was = a; if (r > from) out.push([turn, Math.log(r)]); } return out; }
/** (D3068) How a galaxy's arms wind: how much farther out they lead, by powers of e, for a radian round to the left; less than 0 where they open the other way, 0 where it has none. The mean of those it is built along, the longer the more. */
export function windsOf(g: GalaxySettings): number {
  let s = 0, w = 0; try { const p = plan6Of(g); for (const c of p.courses) { if (c.n <= 80) continue; const far = p.ly * c.x.reduce((m, x, i) => Math.max(m, Math.hypot(x, c.y[i])), 0), all = woundOf(Array.from(c.x, (x, i) => [x * p.ly, c.y[i] * p.ly] as const), 0.25 * far), span = all.length > 8 ? Math.abs(all[all.length - 1][0] - all[0][0]) : 0; if (span < 0.6) continue; const v = fit(all); if (!Number.isFinite(v)) continue; s += v * span; w += span; } } catch { /* one that has no plan has no arms to wind */ } return w ? s / w : 0;
}

function measuredOf(l: MapLayers, g: GalaxySettings, arms: ReadonlyArray<{ name: string; path?: ReadonlyArray<readonly number[]> }>): GalaxyFacts {
  // ---- the layers on a coarser grid, in true strength; the lower row first
  const lut = LAYER_NAMES.map((n) => Float32Array.from({ length: 256 }, (_, i) => ofByte(n, i))), grids = LAYER_NAMES.map(() => new Float32Array(N * N)), by = l.n / N, some = Math.max(1, Math.floor(by / 4)), h = (2 * l.half) / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let c = 0, a = 0, b = 0, d = 0, e = 0; for (let y = Math.floor(j * by); y < Math.min(l.n, (j + 1) * by); y += some) for (let x = Math.floor(i * by); x < Math.min(l.n, (i + 1) * by); x += some) { const k = 4 * (y * l.n + x); a += lut[0][l.cells[k]]; b += lut[1][l.cells[k + 1]]; d += lut[2][l.cells[k + 2]]; e += lut[3][l.cells[k + 3]]; c++; }
    const o = (N - 1 - j) * N + i; grids[0][o] = a / c; grids[1][o] = b / c; grids[2][o] = d / c; grids[3][o] = e / c;
  }
  // ---- the rings
  const step = l.half / RINGS, count = new Float32Array(RINGS), rings = Object.fromEntries(LAYER_NAMES.map((n) => [n, new Float32Array(RINGS)])) as Record<LayerName, Float32Array>;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = Math.floor((Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) * h) / step); if (r >= RINGS) continue; count[r]++; LAYER_NAMES.forEach((n, c) => { rings[n][r] += grids[c][j * N + i]; }); }
  for (const n of LAYER_NAMES) for (let r = 0; r < RINGS; r++) rings[n][r] /= Math.max(1, count[r]);
  // (a cell in square parsecs; the light of a ring's cells)
  const cell = (h / PARSEC) ** 2, shines = Array.from(count, (n, r) => n * (rings.old[r] + rings.young[r]) * cell), light = shines.reduce((a, b) => a + b, 0), total = (r: number): number => rings.old[r] + rings.young[r];
  let half = 0; for (let r = 0, s = 0; r < RINGS; r++) { if (s + shines[r] >= light / 2) { half = (r + (light / 2 - s) / Math.max(shines[r], 1e-9)) * step; break; } s += shines[r]; }
  let rim = 0; for (let r = RINGS - 1; r > 0; r--) if (total(r) > 1) { rim = (r + 1) * step; break; }
  // (the disc's fall: a straight line through the logarithm of its old light, from a third of the way out to nine tenths)
  const out: Array<readonly [number, number]> = []; for (let r = Math.floor((0.33 * l.radius) / step); r < Math.min(RINGS, (0.8 * l.radius) / step); r++) if (rings.old[r] > 0.05) out.push([(r + 0.5) * step, Math.log(rings.old[r])]); const slope = out.length > 6 ? fit(out) : 0;

  // ---- lines of equal light, of the light as calm as a design's `wide` (galaxy-map-ground.ts), so that a design's own finer lines run between these and never across them
  const all = blurred(grids[0].map((v, k) => v + grids[1][k]), Math.max(1.1, (832 * (l.half / 65231)) / h)), log = all.map((v) => Math.log(Math.max(v, 1e-4))), grid = { x0: -l.half + h / 2, y0: -l.half + h / 2, h, nx: N, ny: N }, brightest = all.reduce((a, b) => Math.max(a, b), 0), levels: Array<{ value: number; rings: Ring[] }> = [];
  for (let value = 1; value < 0.94 * brightest && levels.length < 9; value *= MAGNITUDE) { const at = Math.log(value), r = contour(grid, log.map((v) => v - at)).filter((q) => Math.abs(ringsArea([q])) > 2.4e6 * (l.half / 65231) ** 2); if (r.length) levels.push({ value, rings: r }); }

  // ---- the arms: the lines the galaxy is built along, each point of them moved to the crest of the young light beside it
  const soft = [blurred(grids[0], 1), blurred(grids[1], Math.max(1, 520 / h)), blurred(grids[2], 1), blurred(grids[3], 1)], look = (f: Float32Array, x: number, y: number): number => { const u = clamp((x + l.half) / h - 0.5, 0, N - 1.001), v = clamp((y + l.half) / h - 0.5, 0, N - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + N] * (1 - a) + f[k + N + 1] * a) * b; };
  const p = plan6Of(g), end = 0.88 * l.radius, reach = 0.028 * l.radius, facts: ArmFact[] = [], lines = p.courses.filter((c) => c.n > 80).map((c) => { const pts: Array<[number, number]> = []; for (let i = 0; i < c.n; i++) { const x = c.x[i] * p.ly, y = c.y[i] * p.ly; if (Math.hypot(x, y) <= end) pts.push([x, y]); } return { pts, great: c.wide > 0.5 }; }).filter((q) => q.pts.length > 16);
  for (const [k, { pts, great }] of lines.entries()) {
    const away = pts.map(([x, y], i) => { const a = pts[Math.max(0, i - 3)], b = pts[Math.min(pts.length - 1, i + 3)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d; let best = -1, off = 0; for (let q = -8; q <= 8; q++) { const o = (q / 8) * reach, v = look(soft[1], x + nx * o, y + ny * o) * (1 - 0.35 * (q / 8) ** 2); if (v > best) { best = v; off = o; } } return { nx, ny, off }; });
    const calm = (i: number): number => { let s = 0, w = 0; for (let q = -14; q <= 14; q++) { const at = away[i + q]; if (!at) continue; const v = Math.exp(-0.5 * (q / 6) ** 2); s += v * at.off; w += v; } return s / w; }, moved = pts.map(([x, y], i): [number, number] => { const o = calm(i); return [x + away[i].nx * o, y + away[i].ny * o]; });
    // (its name: that whose own line runs nearest)
    let name = '', least = Infinity; for (const a of arms) { if (!a.path || a.path.length < 3) continue; const n = Math.ceil(a.path.length / 20); let s = 0, c = 0; for (let i = 0; i < a.path.length; i += n) { let d = Infinity; for (const q of pts) d = Math.min(d, Math.hypot(q[0] - a.path[i][0], q[1] - a.path[i][1])); s += d; c++; } if (s / c < least) { least = s / c; name = a.name; } } if (least > 0.07 * l.radius) name = '';
    const wound = woundOf(moved, 0.2 * l.radius);
    const span = wound.length ? Math.abs(wound[wound.length - 1][0] - wound[0][0]) : 0, far = moved.map((q) => Math.hypot(q[0], q[1])); facts.push({ name: name || `Arm ${k + 1}`, line: Float64Array.from(moved.flat()), from: Math.min(...far), to: Math.max(...far), pitch: span > 0.9 ? (Math.atan(Math.abs(fit(wound))) * 180) / Math.PI : null, great });
  }
  const { bar } = p.s, most = soft.map((f) => f.reduce((a, b) => Math.max(a, b), 0)) as unknown as GalaxyFacts['most'];
  return { step, rings, light, half, falls: slope < 0 ? -1 / slope : null, rim: rim || l.radius, bar: bar.on ? { half: bar.half * p.ly, turn: bar.angle } : null, arms: facts, levels, most, has: LAYER_NAMES.filter((n, c) => (n === 'dust' ? l.has.includes(n) : most[c] > 0.5 * l.norm[c])), at: (x, y) => [look(soft[0], x, y), look(soft[1], x, y), look(soft[2], x, y), look(soft[3], x, y)] };
}

const kept = new WeakMap<MapLayers, Map<unknown, GalaxyFacts | null>>();
/** What is measured of a galaxy, once for its layers. */
export function factsOf(l: MapLayers, g: GalaxySettings, arms: ReadonlyArray<{ name: string; path?: ReadonlyArray<readonly number[]> }>): GalaxyFacts | null {
  let of = kept.get(l); if (!of) kept.set(l, of = new Map()); const had = of.get(arms); if (had !== undefined) return had; let f: GalaxyFacts | null = null; try { f = measuredOf(l, g, arms); } catch { /* a galaxy that cannot be measured is drawn without */ } of.set(arms, f); return f;
}
/** What of it is in a ring at a distance from the middle, between the rings measured. */
export function atRing(f: GalaxyFacts, layer: LayerName, r: number): number { const v = f.rings[layer], u = clamp(r / f.step - 0.5, 0, v.length - 1.001), i = Math.floor(u); return v[i] + (v[i + 1] - v[i]) * (u - i); }

/** A number of Suns in words: 21 billion. */
export function saysSuns(v: number): string { const e = v >= 1e12 ? [1e12, 'trillion'] as const : v >= 1e9 ? [1e9, 'billion'] as const : v >= 1e6 ? [1e6, 'million'] as const : null; if (!e) return Math.round(v).toLocaleString('en-GB'); const q = v / e[0]; return `${q >= 10 ? Math.round(q) : q.toFixed(1)} ${e[1]}`; }
/** A distance to three figures: 20,200. */
export function round3(v: number): string { const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 2); return (Math.round(v / p) * p).toLocaleString('en-GB'); }
