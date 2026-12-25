// Look 6 of the galaxies (D3021): bodies of old stars in three dimensions: a round galaxy, the large middle of a lens-shaped
// one, the faint glow round any. The light of such a body hangs on one oval radius alone, so that from any side it is an
// oval of known light. A ray meets the thin dust somewhere on its way: what of the body lies before the dust and what behind
// is told exactly by one small table (how near the ray comes to the middle, by how far along it one is): no steps, no
// grain, no box round it. Its axes, its half-light radius and its fall-off are the app's own (galaxy-smooth.ts, galaxy-around.ts).
import type { Card6, Pic, Value } from './galaxy6-card.ts';

/** A body: its light in all (Suns a square parsec times units squared); its axes (units of space to a unit of the oval radius: along `way`, across it, upwards) and which way the first lies (radians); its half-light radius or its core (units); its law (`beta`, `nu`, `core` of the oval radius: exp(-beta (r / size)^(1/nu)); without `nu`: (1 + r^2)^-1.75); from where to where it thins out to nothing (in `size`). */
export interface Body6 { light: number; axes: readonly [number, number, number]; way: number; size: number; beta: number; nu: number | null; core: number; ends: readonly [number, number] }

const smooth = (x: number): number => { const t = Math.min(Math.max(x, 0), 1); return t * t * (3 - 2 * t); };
/** Its light at an oval radius (in `size`; 1 at the heart of a law without a core). */
export function lawOf(b: Pick<Body6, 'beta' | 'nu' | 'core' | 'ends'>): (r: number) => number {
  const [from, to] = b.ends;
  return (r) => (r >= to ? 0 : (b.nu === null ? (1 + r * r) ** -1.75 : Math.exp(-b.beta * Math.hypot(r, b.core) ** (1 / b.nu))) * (r > from ? 1 - smooth((r - from) / (to - from)) : 1));
}
/** All its light for a law of 1 at the heart, in `size` cubed and for axes of 1. */
export function lawSum(b: Pick<Body6, 'beta' | 'nu' | 'core' | 'ends'>): number {
  // (evenly by the radius' logarithm: its heart is a thousand times smaller than its reach)
  const f = lawOf(b), n = 1200, a = Math.log(1e-6 * b.ends[1]), z = Math.log(b.ends[1]), d = (z - a) / n; let s = 0;
  for (let i = 0; i < n; i++) { const r = Math.exp(a + (i + 0.5) * d); s += f(r) * r ** 3 * d; }
  return 4 * Math.PI * s;
}
/** How strong its law is so that it gives that light in all (Suns a square parsec a unit deep, at the law's 1). */
export const strengthOf = (b: Body6): number => b.light / (lawSum(b) * b.size ** 3 * b.axes[0] * b.axes[1] * b.axes[2]);

/** The table's cells: along the way (or by how much of the light), by how near a ray comes to the middle. */
export const TABLE = { wide: 128, high: 160 } as const;
/** How finely the table tells the innermost (a ray's nearest place, in `size`; and the way along it). */
const NEAR = 0.004;
/** For each nearest place: 1 how much of the light on one side of it lies within a way along the ray; 2 the other way round; 3 the logarithm of all of it on one side. By u: way = e sinh(u a), e = hypot(nearest, NEAR), a = asinh(the most / e). */
export function bodyTable(b: Pick<Body6, 'beta' | 'nu' | 'core' | 'ends'>): Float32Array {
  const { wide: W, high: H } = TABLE, out = new Float32Array(W * H * 4), f = lawOf(b), most = b.ends[1], A = Math.asinh(most / NEAR), N = 4 * (W - 1), sum = new Float64Array(N + 1);
  for (let j = 0; j < H; j++) {
    const x = NEAR * Math.sinh((A * j) / (H - 1)), e = Math.hypot(x, NEAR), a = Math.asinh(most / e), at = (u: number): number => e * Math.sinh(u * a);
    // (three points a step: Simpson's rule in u)
    let was = f(x) * e * a; for (let i = 1; i <= N; i++) { const u = (i - 0.5) / N, v = i / N, mid = f(Math.hypot(x, at(u))) * e * a * Math.cosh(u * a), now = f(Math.hypot(x, at(v))) * e * a * Math.cosh(v * a); sum[i] = sum[i - 1] + (was + 4 * mid + now) / (6 * N); was = now; }
    const all = Math.max(sum[N], 1e-30); let k = 1;
    for (let i = 0; i < W; i++) {
      const c = 4 * (j * W + i), want = (i / (W - 1)) * all; while (k < N && sum[k] < want) k++;
      out[c] = sum[4 * i] / all; out[c + 1] = (k - 1 + Math.min(Math.max((want - sum[k - 1]) / Math.max(sum[k] - sum[k - 1], 1e-30), 0), 1)) / N; out[c + 2] = Math.max(Math.log(all), -60); out[c + 3] = 1;
    }
  }
  return out;
}

const tables = new WeakMap<Card6, Map<string, Pic>>();
/** The table on the card, made once for a law (forty small ones are kept: some 6 MB). */
export function tableOf(card: Card6, b: Body6): Pic {
  let m = tables.get(card); if (!m) tables.set(card, (m = new Map()));
  const key = [b.beta, b.nu, b.core, ...b.ends].map((v) => (typeof v === 'number' ? v.toPrecision(5) : v)).join(); let p = m.get(key);
  if (!p) { p = card.pic(TABLE.wide, TABLE.high, card.gl.RGBA16F, true, bodyTable(b)); if (m.size >= 40) { const [old, was] = m.entries().next().value!; card.free(was); m.delete(old); } } else m.delete(key);
  m.set(key, p); return p;
}

/**
 * What the camera's programs ask of a body: how a ray (o + t d) lies in it (`Oval`), all of its light on that ray, how much
 * of it lies before a place on it; and over a place of the plane how high one of its stars stands, by lot.
 */
export const BODIES = `
struct Body { vec3 x, y, z; float most; };          // (from space into the body's oval radii; the farthest)
struct Oval { float t, k, e, a, row, all; };
Body bodyOf(vec4 axes, vec2 way, float most) { return Body(vec3(way.x, way.y, 0.0) * axes.x, vec3(-way.y, way.x, 0.0) * axes.y, vec3(0.0, 0.0, axes.z), most); }
vec3 into(Body b, vec3 p) { return vec3(dot(b.x, p), dot(b.y, p), dot(b.z, p)); }
float rowOf(float x, float most) { return (asinh(x / ${NEAR}) / asinh(most / ${NEAR}) * ${(TABLE.high - 1).toFixed(1)} + 0.5) / ${TABLE.high.toFixed(1)}; }
float cellOf(float u) { return (clamp(u, 0.0, 1.0) * ${(TABLE.wide - 1).toFixed(1)} + 0.5) / ${TABLE.wide.toFixed(1)}; }
// (blur: how far apart the rays are, in the same units as the way: nothing narrower than that shows)
Oval ovalOf(Body b, sampler2D laws, float strength, vec3 o, vec3 d, float blur) {
  vec3 p = into(b, o), q = into(b, d); float k = length(q), x = length(cross(p, q)) / k; x = sqrt(x * x + 0.1 * blur * blur * k * k);
  if (x >= b.most) return Oval(0.0, k, 1.0, 1.0, 1.0, 0.0);
  float e = sqrt(x * x + ${(NEAR * NEAR).toExponential()}), row = rowOf(x, b.most); return Oval(-dot(p, q) / (k * k), k, e, asinh(b.most / e), row, 2.0 * strength / k * exp(textureLod(laws, vec2(0.5, row), 0.0).z));
}
// how much of it lies between the ray's nearest place and t (-0.5 to 0.5)
float partTo(Oval v, sampler2D laws, float t) { float s = (t - v.t) * v.k; return 0.5 * sign(s) * textureLod(laws, vec2(cellOf(asinh(abs(s) / v.e) / v.a), v.row), 0.0).x; }
// where along a ray one of its stars stands, by a lot of its own
float standsAt(Oval v, sampler2D laws, float lot) { float q = 2.0 * lot - 1.0; return v.t + sign(q) * v.e * sinh(textureLod(laws, vec2(cellOf(abs(q)), v.row), 0.0).y * v.a) / v.k; }
`;
/** Its numbers as the programs take them: one over its axes (over its size), its way, the farthest, its strength. */
export const bodyValues = (name: string, b: Body6 | null, card: Card6): Record<string, Value> => (b
  ? { [`u_${name}`]: tableOf(card, b), [`u_${name}Axes`]: [...b.axes.map((a) => 1 / (a * b.size)), b.ends[1]], [`u_${name}Way`]: [Math.cos(b.way), Math.sin(b.way)], [`u_${name}Light`]: strengthOf(b) }
  : { [`u_${name}`]: tableOf(card, NONE), [`u_${name}Axes`]: [1, 1, 1, 1], [`u_${name}Way`]: [1, 0], [`u_${name}Light`]: 0 });
const NONE: Body6 = { light: 0, axes: [1, 1, 1], way: 0, size: 1, beta: 0, nu: null, core: 0, ends: [0.5, 1] };
