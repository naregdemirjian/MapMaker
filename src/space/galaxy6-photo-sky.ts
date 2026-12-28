// Look 6 of the galaxies (D3010; the study's `kit5/sky8.py`): the sky a galaxy stands in, fixed on the sphere. Each far
// galaxy behind it and each star before it has its direction, its size and its light once and for all, by keys of its own;
// turning the view slides them as it should, going nearer spreads them apart. Far galaxies shine through the disc, dimmed
// by its dust. How many and how bright: by the real sky's counts for a galaxy 60 million parsecs off.
import type { Card6, Pic } from './galaxy6-card.ts';
import { small6 } from './galaxy6-light.ts';
import { between, changed } from './galaxy6-live-glsl.ts';
import { gauss, uni } from './galaxy6-lots.ts';
import { middleOf, type Eye6, type Facts6, type PhotoJob } from './galaxy6-photo.ts';
import { PLAIN_PRINT, type Print6 } from './galaxy6-print.ts';
import { eyeKey } from './galaxy6-view-eye.ts';

/** Far galaxies and stars in front over the whole sphere, for an eye fifteen radii off (it sees a twenty-fifth of the sky it would from three): some 1,100 (most of them mere specks) and 60 in a first view. */
export const FAR_GALAXIES = 400_000, FRONT_STARS = 21_000;
/** As far as a stamp goes (pixels), and the light that is left out beyond it (of 1; the picture's last step in the dark is ten times that). */
const REACH = 90, NOTHING = 6e-4;
/** The kinds of thing in the sky: a round galaxy; a disc, and one near enough to show its arms; a knot of an unruly one; a star. */
export const SKY = { round: 0, disc: 1, arms: 2, knot: 3, star: 4 } as const;
/** Numbers for one thing: its place and reach (pixels) and kind; size (pixels), flatness, slant, the arms' beginning; its colours. */
export const SKY_NUMBERS = 12;

/** The directions of everything in the sky, for a lot: three numbers each, first the far galaxies, then the stars. */
export function skyDirections(lot: number, galaxies = FAR_GALAXIES, stars = FRONT_STARS): Float32Array {
  const D = new Float32Array(3 * (galaxies + stars));
  for (let n = 0; n < galaxies + stars; n++) {
    const star = n >= galaxies, i = star ? n - galaxies : n, s = seed(lot, star), z = 2 * uni(i, 0, 0, s) - 1, a = 2 * Math.PI * uni(i, 0, 1, s), r = Math.sqrt(1 - z * z);
    D[3 * n] = r * Math.cos(a); D[3 * n + 1] = r * Math.sin(a); D[3 * n + 2] = z;
  }
  return D;
}
const seed = (lot: number, star: boolean): number => 1000 * lot + (star ? 811 : 810);
/** How far from its middle a law falls under NOTHING. */
const reach = (r: number): number => Math.min(REACH, Math.ceil(r + 1.5));

/** The directions by the part of the sphere they lie in (the six sides of a cube, each in PARTS by PARTS): the first number of each part in `order`, the parts' middles, how far (its cosine and sine) their things lie from these. */
interface Parts6 { first: Uint32Array; order: Uint32Array; middle: Float64Array; wide: Float64Array }
const PARTS = 28, partsOf = new WeakMap<Float32Array, Parts6>();
function skyParts(D: Float32Array): Parts6 {
  const had = partsOf.get(D); if (had) return had; const n = D.length / 3, all = 6 * PARTS * PARTS, of = new Uint16Array(n), first = new Uint32Array(all + 1), order = new Uint32Array(n), middle = new Float64Array(3 * all), wide = new Float64Array(2 * all).fill(1);
  const cell = (a: number): number => Math.min(Math.floor(((a + 1) / 2) * PARTS), PARTS - 1);
  for (let i = 0; i < n; i++) {
    const x = D[3 * i], y = D[3 * i + 1], z = D[3 * i + 2], a = Math.abs(x), b = Math.abs(y), c = Math.abs(z), k = a >= b && a >= c ? (x < 0 ? 1 : 0) : b >= c ? (y < 0 ? 3 : 2) : z < 0 ? 5 : 4, m = Math.max(a, b, c), [u, v] = k < 2 ? [y, z] : k < 4 ? [z, x] : [x, y];
    const p = (of[i] = (k * PARTS + cell(v / m)) * PARTS + cell(u / m)); first[p + 1]++; middle[3 * p] += x; middle[3 * p + 1] += y; middle[3 * p + 2] += z;
  }
  for (let p = 0; p < all; p++) { first[p + 1] += first[p]; const l = Math.hypot(middle[3 * p], middle[3 * p + 1], middle[3 * p + 2]) || 1; for (let q = 0; q < 3; q++) middle[3 * p + q] /= l; }
  const at = first.slice(); for (let i = 0; i < n; i++) { const p = of[i]; order[at[p]++] = i; wide[2 * p] = Math.min(wide[2 * p], D[3 * i] * middle[3 * p] + D[3 * i + 1] * middle[3 * p + 1] + D[3 * i + 2] * middle[3 * p + 2]); }
  for (let p = 0; p < all; p++) { wide[2 * p] -= 1e-6; wide[2 * p + 1] = Math.sqrt(Math.max(1 - wide[2 * p] ** 2, 0)); }
  const o = { first, order, middle, wide }; partsOf.set(D, o); return o;
}
/** Those that may lie within a cone round a direction (the cosine and sine of its half width), in the order of their numbers. */
function skyNear(D: Float32Array, F: readonly number[], c: number, s: number): Uint32Array {
  const { first, order, middle, wide } = skyParts(D), on: number[] = []; let n = 0;
  for (let p = 0; p < first.length - 1; p++) if (first[p + 1] > first[p] && middle[3 * p] * F[0] + middle[3 * p + 1] * F[1] + middle[3 * p + 2] * F[2] >= c * wide[2 * p] - s * wide[2 * p + 1]) { on.push(p); n += first[p + 1] - first[p]; }
  const out = new Uint32Array(n); n = 0; for (const p of on) { out.set(order.subarray(first[p], first[p + 1]), n); n += first[p + 1] - first[p]; } return out.sort();
}

/** What of the sky is in the picture: SKY_NUMBERS each. `big`: how large what counts in pixels is drawn in it; `print`: how much of it a galaxy's photographs show; `unit`: how large the galaxy is: of a small one's sky a photograph shows but a patch, with hardly a star of our own before it, faint and pale (D3024). */
export function skyInView(D: Float32Array, lot: number, e: Eye6, galaxies = FAR_GALAXIES, big = 1, print: Pick<Print6, 'front' | 'far'> = PLAIN_PRINT, unit = 1): number[] {
  const out: number[] = [], { right: R, up: U, forward: F, width: W, height: H } = e, f = e.focal, [mx, my] = middleOf(e), far = REACH * Math.max(big, 1), share = e.sky ?? 1, few = share * print.far * galaxies, small = small6(unit), m = Math.min(D.length / 3, galaxies + share * print.front * FRONT_STARS * (1 - 0.88 * small));
  // (D3031: only what lies in the parts of the sphere the picture may show is looked at, in the same order: all of it took some milliseconds of every frame)
  const t = Math.hypot(Math.max(mx, W - mx) + far, Math.max(my, H - my) + far) / f, near = t < 1 ? skyNear(D, F, 1 / Math.sqrt(1 + t * t), t / Math.sqrt(1 + t * t)) : null;
  for (let i = 0, all = near ? near.length : D.length / 3; i < all; i++) {
    const n = near ? near[i] : i; if (n >= m) break; if (n >= few && n < galaxies) continue;
    const x = D[3 * n], y = D[3 * n + 1], z = D[3 * n + 2], d = x * F[0] + y * F[1] + z * F[2];
    if (d < 0.2) continue;
    const a = (f * (x * R[0] + y * R[1] + z * R[2])) / d, b = (f * (x * U[0] + y * U[1] + z * U[2])) / d;
    const px = mx + a, py = my + b; if (px < -far || py < -far || px > W + far || py > H + far) continue;
    if (n < galaxies) farGalaxy(out, n, lot, px, py, big); else frontStar(out, n - galaxies, lot, px, py, small);
  }
  return out;
}
/** One far galaxy: three in ten round, half of them discs, the others unruly knots; redder the farther, the larger ones nearer. */
function farGalaxy(out: number[], i: number, lot: number, x: number, y: number, big: number): void {
  const s = seed(lot, false), u = (k: number): number => uni(i, 1, k, s), g = (k: number): number => gauss(i, 2, 2 * k, s);
  const a = 0.4 * (1 - u(0) * (1 - (8 / 0.4) ** -1.9)) ** (-1 / 1.9), kind = u(1), far = u(4) ** (a < 1.5 ? 0.6 : 1.8), bright = 1.4 * Math.exp(0.55 * g(0)) * (a > 1.2 ? 1 : 1.6), slant = Math.PI * u(2);
  if (kind < 0.3) out.push(x, y, reach(a * (Math.log((1.5 * bright) / NOTHING) / 1.7) ** (1 / 0.65)), SKY.round, a, 0.6 + 0.4 * u(3), slant, 0, bright, far, 0, 0);
  else if (kind < 0.84) {
    const q = Math.max(0.13, u(3)), arms = a > 2 && q > 0.3;
    out.push(x, y, reach((a * Math.log((1.4 * bright) / NOTHING)) / 1.3), arms ? SKY.arms : SKY.disc, a, q, slant, 2 * Math.PI * u(6), bright, far, u(5) < 0.5 ? 1 : -1, 0);
  } else for (let m = 0, n = 2 + Math.floor(4 * u(7)); m < n; m++) {
    const w = a * (0.25 + 0.4 * u(8 + (m % 5))), l = 0.5 * bright * u(12 - (m % 5));
    out.push(x + 0.8 * a * big * g(1 + 2 * m), y + 0.8 * a * big * g(2 + 2 * m), reach(w * Math.sqrt(2 * Math.log(Math.max(l / NOTHING, 2))) + 1), SKY.knot, w, 1, 0, 0, 0.55 * l, 0.78 * l, l, 0);
  }
}
/** One star before the galaxy: many faint ones to a bright one; golden, red or blue. */
function frontStar(out: number[], i: number, lot: number, x: number, y: number, small: number): void {
  const s = seed(lot, true), l = 1.5 * (1 - 0.7 * small) * (1 - uni(i, 1, 0, s) * (1 - 800 ** -0.42)) ** (-1 / 0.42), t = uni(i, 1, 1, s), k = uni(i, 1, 2, s);
  const c = k < 0.55 ? [1, 0.7 + 0.3 * t, 0.36 + 0.72 * t] : k < 0.72 ? [1, 0.56 + 0.1 * t, 0.24 + 0.14 * t] : [0.66 + 0.22 * t, 0.82 + 0.1 * t, 1];
  if (small > 0) for (let q = 0; q < 3; q++) c[q] += (0.9 - c[q]) * 0.75 * small;
  out.push(x, y, reach(3.5 * ((0.018 * l) / NOTHING) ** (1 / 1.7)), SKY.star, 1, 1, 0, 0, l * c[0], l * c[1], l * c[2], 0);
}

export const SKY_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 a_at; layout(location = 1) in vec4 a_shape; layout(location = 2) in vec4 a_light;
uniform vec2 u_size; uniform float u_big; flat out vec4 v_shape, v_light; flat out int v_kind; out vec2 v_p;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0; v_p = c * a_at.z; v_shape = a_shape; v_light = a_light; v_kind = int(a_at.w + 0.5);
  gl_Position = vec4((a_at.xy + v_p * u_big) / (0.5 * u_size) - 1.0, 0.0, 1.0);
}`;
/** The things in the sky, each with the lens's own softness (0.38 of a pixel) in it. */
export const SKY_FS = `#version 300 es
precision highp float; precision highp int;
flat in vec4 v_shape, v_light; flat in int v_kind; in vec2 v_p; uniform sampler2D u_through; uniform float u_gain; out vec4 o;
vec3 galaxy(vec2 p) {
  float a = v_shape.x, far = v_light.y, c = cos(v_shape.z), s = sin(v_shape.z); vec2 q = vec2(p.x * c + p.y * s, (p.y * c - p.x * s) / v_shape.y) / a; float r = max(length(q), 1e-4); vec3 warm = vec3(1.0, 0.78 - 0.34 * far, 0.55 - 0.38 * far);
  if (v_kind == ${SKY.round}) return warm * 1.5 * exp(-1.7 * pow(r, 0.65));
  float d = exp(-1.3 * r); if (v_kind == ${SKY.arms}) d *= clamp(0.75 + 0.75 * cos(2.0 * atan(q.y, q.x) - v_light.z * 4.2 * log(r + 0.25) + v_shape.w) * clamp(r / 0.5, 0.0, 1.0), 0.1, 2.0);
  return 0.55 * d * mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.74, 0.5), far) + 0.8 * exp(-pow(r / 0.3, 1.2)) * warm;
}
void main() {
  vec2 p = v_p; float r2 = dot(p, p); vec3 c = vec3(0.0), t = texelFetch(u_through, ivec2(gl_FragCoord.xy), 0).rgb;
  if (v_kind == ${SKY.star}) {
    // a sharp middle, a faint wide glow, and the telescope's four rays, aslant, falling off as the square: as long as the star is bright, longer in red than in blue
    vec2 a = abs(vec2(0.81388 * p.x - 0.58104 * p.y, 0.58104 * p.x + 0.81388 * p.y)); vec3 w = vec3(3.5, 3.0, 2.5); float end = pow(clamp(1.0 - sqrt(r2) / ${REACH.toFixed(1)}, 0.0, 1.0), 1.5);
    c = v_light.rgb * (0.7563 * exp(-r2 / 1.19) + 0.022 / pow(1.0 + r2 / 3.0, 1.4) + 0.01322 * end * (exp(-a.y * a.y / 0.63) / (1.0 + pow(a.x / w, vec3(1.7))) + exp(-a.x * a.x / 0.63) / (1.0 + pow(a.y / w, vec3(1.7))))); t = vec3(1.0);
  } else if (v_kind == ${SKY.knot}) { float s = v_shape.x * v_shape.x + 0.15; c = v_light.rgb * s / (s + 0.145) * exp(-0.5 * r2 / (s + 0.145)); }
  else {
    for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) c += galaxy(p + 0.6 * vec2(i, j)) * (i == 0 ? 0.5972 : 0.2014) * (j == 0 ? 0.5972 : 0.2014);
    c *= v_light.x;
  }
  o = vec4(c * t * u_gain, 0.0);
}`;

/**
 * The sky last drawn (D3029): its directions, and what of it was in the view. A dial's every place is a new galaxy under the
 * same sky, seen from the same place, and both are the page's own time: some 30 ms a picture.
 */
const lastly = { of: '', D: null as Float32Array | null, view: '', a: null as Float32Array | null };
/** (D3030) The sky of a galaxy of this lot, as its photographs show it: what its directions are worked out from (a worker does, galaxy6-view-work.ts, and the page is given them). */
export const skyOf = (lot: number, print: Pick<Print6, 'front'>): { lot: number; stars: number } => ({ lot, stars: Math.ceil(FRONT_STARS * Math.max(print.front, 1)) });
const nameOf = (s: ReturnType<typeof skyOf>): string => `${s.lot} ${s.stars}`;
export const skyKnown = (s: ReturnType<typeof skyOf>): boolean => lastly.of === nameOf(s);
export function skyGiven(s: ReturnType<typeof skyOf>, D: Float32Array): void { if (!skyKnown(s)) { lastly.of = nameOf(s); lastly.D = D; } }

/** (D3033) The same for a moving view: the lens's softness by nine looks only where a galaxy's light changes from pixel to pixel, at its middle and across a thin disc; beyond that by one, which tells the same there: a third of the time. */
export const SKY_SWIFT_FS = changed(SKY_FS, ['  else {\n    for (int j', '  else if (r2 > 10.0 && (v_shape.x * v_shape.y > 2.0 || abs(p.y * cos(v_shape.z) - p.x * sin(v_shape.z)) > 2.5)) c = v_light.x * galaxy(p);\n  else {\n    for (int j']);
/** (D3031) And before its few rays. */
export const SKY_FEW_FS = between(SKY_SWIFT_FS);
/** The sky of one galaxy: its directions once, and what of it is in a view, drawn into a picture (added to what is there). */
export class Sky6 {
  private card: Card6; private of: Pick<Facts6, 'lot' | 'print' | 'unit'>; private D: Float32Array | null = null; private box: WebGLBuffer; private hand: WebGLVertexArrayObject;
  /** How many things were in the last picture. */
  many = 0;
  constructor(card: Card6, of: Pick<Facts6, 'lot' | 'print' | 'unit'>) {
    const gl = card.gl;
    this.card = card; this.of = of; this.box = gl.createBuffer()!; this.hand = gl.createVertexArray()!;
    gl.bindVertexArray(this.hand); gl.bindBuffer(gl.ARRAY_BUFFER, this.box);
    for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 4 * SKY_NUMBERS, 16 * k); gl.vertexAttribDivisor(k, 1); }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }
  /** `through`: what the galaxy's dust leaves of the light behind it (the rays' second picture); `gain`: how strong the sky is; `big`: how large a pixel of the finished picture is in this one (a picture of fewer pixels, to be brought up). `few`: `through` is that of rays so many pixels apart, the first at that place (a moving view's, D3031); `moves`: such a view's, seen from above. */
  draw(e: Eye6, through: Pic, gain: number, into: Pic, big = 1, few: readonly [number, number, number, number] | null = null, moves = false): PhotoJob {
    const gl = this.card.gl, fs = few ? SKY_FEW_FS : moves ? SKY_SWIFT_FS : SKY_FS;
    return {
      kind: 'sky', units: 1, step: 1, weight: 1, ready: () => this.card.ahead(SKY_VS, fs),
      draw: () => {
        if (e.chart) return;
        const p = this.card.program(SKY_VS, fs), { lot, print, unit } = this.of, sky = skyOf(lot, print), of = nameOf(sky), view = [of, eyeKey(e), e.sky ?? 1, big, print.front, print.far, unit].join();
        if (!this.D) { if (!skyKnown(sky)) skyGiven(sky, skyDirections(lot, FAR_GALAXIES, sky.stars)); this.D = lastly.D!; }
        if (lastly.view !== view) { lastly.a = new Float32Array(skyInView(this.D, lot, e, FAR_GALAXIES, big, print, unit)); lastly.view = view; }
        const a = lastly.a!;
        this.many = a.length / SKY_NUMBERS;
        this.card.into(into); this.card.use(p, { u_size: [e.width, e.height], u_big: big, u_through: through, u_gain: gain, ...(few ? { u_few: few } : {}) });
        gl.bindVertexArray(this.hand); gl.bindBuffer(gl.ARRAY_BUFFER, this.box); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STREAM_DRAW);
        gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.many); gl.disable(gl.BLEND);
        gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
      },
    };
  }
  free(): void { this.card.gl.deleteBuffer(this.box); this.card.gl.deleteVertexArray(this.hand); this.D = null; }
}
