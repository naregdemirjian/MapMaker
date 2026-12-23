// Look 6 in the app's maps (D3011): from the map's own view of space to the photograph's camera, so that every place lies
// under its mark; where a picture taken from one side lies in another view (so that the last picture follows the map until
// the next is there); how much of the galaxy a view shows; and the one exposure of a galaxy, by the height it is seen from.
import { ownFrame, type SpaceView } from './space-view.ts';
import { FAR_OFF, type Eye6, type V3 } from './galaxy6-photo.ts';
import { armsLight, curveOf, DEVELOP, heldShare } from './galaxy6-photo-tone.ts';
import { EXT, RADIUS } from './galaxy6-settings.ts';

const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A flat chart is seen from straight above, from so far off (the galaxy's radii) that nothing shows its height. */
const CHART_FAR = 4000;

/** The camera of a view of a galaxy, `k` pixels to one of the view's, `ly` light-years to a unit of the plan. The view's own middle is the picture's: where it is not the middle of the window (Plan's margins), the picture is larger and `at` says where in it the window lies. */
export function eyeOf(view: SpaceView, k: number, ly: number): { eye: Eye6; at: readonly [number, number]; w: number; h: number } {
  const r = (view.camera.rotation * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), o = ownFrame(view), w = Math.max(1, Math.ceil(view.width * k)), h = Math.max(1, Math.ceil(view.height * k));
  // (the picture turned on the screen: its own right and up turned the other way)
  const right = view.right.map((v, i) => v * c + view.up[i] * s) as unknown as V3, up = view.up.map((v, i) => v * c - view.right[i] * s) as unknown as V3;
  const target = view.target.map((v) => v / ly) as unknown as V3, chart = !view.eye;
  const distance = chart ? CHART_FAR * RADIUS : Math.hypot(...view.eye!.map((v, i) => v - view.target[i])) / ly, focal = chart ? view.scale * k * ly * distance : view.focal! * k;
  const cx = (o.x + o.w / 2) * k, cy = (o.y + o.h / 2) * k, width = Math.round(2 * Math.max(cx, w - cx)), height = Math.round(2 * Math.max(cy, h - cy));
  // (from a chart's distance the sky would be a single point: it is seen as from any map of a galaxy)
  const sky = chart ? { sky: (view.scale * k * ly * FAR_OFF * RADIUS) / 2 ** view.camera.zoom } : {};
  return { eye: { right, up, forward: view.forward, target, distance, focal, width, height, ...sky }, at: [width / 2 - cx, height / 2 - (h - cy)], w, h };
}
/** The same view in more or fewer pixels. */
export const eyeAt = (e: Eye6, f: number): Eye6 => ({ ...e, width: Math.max(1, Math.ceil(e.width * f)), height: Math.max(1, Math.ceil(e.height * f)), focal: e.focal * f, ...(e.sky ? { sky: e.sky * f } : {}) });
/** The same view, its middle moved by parts of a pixel. */
export function eyeMoved(e: Eye6, x: number, y: number): Eye6 { const p = e.distance / e.focal; return { ...e, target: e.target.map((v, i) => v + p * (x * e.right[i] + y * e.up[i])) as unknown as V3 }; }
export const eyeKey = (e: Eye6): string => [e.width, e.height, e.focal, e.distance, ...e.right, ...e.up, ...e.target].join(',');

/** Nine numbers, column by column, as the card takes them. */
export type M3 = readonly number[];
const mul = (a: M3, b: M3): number[] => [0, 1, 2].flatMap((c) => [0, 1, 2].map((r) => a[r] * b[3 * c] + a[3 + r] * b[3 * c + 1] + a[6 + r] * b[3 * c + 2]));
function inverse(m: M3): number[] {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / D);
}
/** From a sheet through `o` along `u` and `v` to the picture: its middle nought, y upward (pixels, and the third number to divide by). */
const seenOf = (e: Eye6, o: V3, u: V3, v: V3): number[] => {
  const q = o.map((x, i) => x - e.target[i]) as unknown as V3;
  return [e.focal * dot(e.right, u), e.focal * dot(e.up, u), dot(e.forward, u), e.focal * dot(e.right, v), e.focal * dot(e.up, v), dot(e.forward, v), e.focal * dot(e.right, q), e.focal * dot(e.up, q), e.distance + dot(e.forward, q)];
};
/**
 * Where in an older picture (`then`: 0 to 1 across it) a place of the view of now lies (pixels from its lower left
 * corner): by the galaxy's disc, which lies in both; seen from near its edge, by the sheet that faces the eye. Null where
 * neither tells anything.
 */
export function follows(now: Eye6, then: Eye6): number[] | null {
  const flat = Math.min(Math.abs(now.forward[2]), Math.abs(then.forward[2])) > 0.12, t = now.target;
  const [o, u, v]: [V3, V3, V3] = flat ? [[t[0], t[1], 0], [1, 0, 0], [0, 1, 0]] : [t, now.right, now.up];
  const a = seenOf(now, o, u, v), b = flat ? seenOf(then, o, u, v) : seenOf(then, t, then.right, then.up);
  const from = mul(a, [1, 0, 0, 0, 1, 0, 0, 0, 1]), back = inverse(from), m = mul(b, back);
  // (from the pixels of now to pixels from its middle, and from those of then to shares of its width and height)
  const pre = [1, 0, 0, 0, 1, 0, -now.width / 2, -now.height / 2, 1], post = [1 / then.width, 0, 0, 0, 1 / then.height, 0, 0.5, 0.5, 1];
  const out = mul(post, mul(m, pre)); return out.every(Number.isFinite) ? out : null;
}
/** Where a place of space lies in a picture (pixels, y upward), and how much nearer than what the camera looks at (1). */
export function placeIn(e: Eye6, p: V3): [number, number, number] {
  const q = p.map((v, i) => v - e.target[i]) as unknown as V3, d = e.distance + dot(q, e.forward), s = e.focal / d;
  return [e.width / 2 + s * dot(q, e.right), e.height / 2 + s * dot(q, e.up), e.distance / d];
}

/**
 * The square of the galaxy's plane (its middle x, y and half its width, units) in which all lies that a view shows: `more`
 * times as wide, so that the view may move in it; null: nearly the whole galaxy, whatever is asked for.
 */
export function spreadOf(e: Eye6, more = 1): readonly [number, number, number] | null {
  let far = 0; const high = 0.6, [x0, y0] = e.target;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    // (where the corner's ray passes the layer's two faces)
    const d = [0, 1, 2].map((i) => e.forward[i] * e.focal + (sx * e.width * e.right[i] + sy * e.height * e.up[i]) / 2), eye = [0, 1, 2].map((i) => e.target[i] - e.distance * e.forward[i]);
    for (const z of [-high, high]) { const t = (z - eye[2]) / d[2]; if (!(t > 0) || !Number.isFinite(t)) return null; far = Math.max(far, Math.abs(eye[0] + t * d[0] - x0), Math.abs(eye[1] + t * d[1] - y0)); }
  }
  const half = far * more; return half > 0.6 * EXT ? null : [x0, y0, half];
}
/** Whether one such square lies in another. */
export const within = (a: readonly [number, number, number] | null, b: readonly [number, number, number] | null): boolean => !b || (!!a && Math.abs(a[0] - b[0]) + a[2] <= b[2] && Math.abs(a[1] - b[1]) + a[2] <= b[2]);
/** The camera that sees just such a square, straight from above and from very far: for the counting of what stands in it. */
export function above(q: readonly [number, number, number] | null): Eye6 {
  const [x, y, half] = q ?? [0, 0, 1.5 * EXT], distance = CHART_FAR * RADIUS, side = 2000;
  return { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], target: [x, y, 0], distance, focal: (side / (2 * half)) * distance, width: side, height: side };
}

/** The heights over the disc (degrees) at which a galaxy's exposure is measured, and what is found there: the arms' broad light, and how far the bright middle is held back (galaxy6-photo-tone.ts). */
export const METERED = [0, 5, 12, 28, 50, 90] as const;
export interface Meter6 { level: number[]; share: number[] }
/** The exposure from any side: between two measured heights in proportion. */
export function exposureAt(m: Meter6, e: Eye6): { level: number; share: number } {
  const lat = (Math.asin(Math.min(Math.abs(e.forward[2]), 1)) * 180) / Math.PI; let i = 0; while (i < METERED.length - 2 && lat > METERED[i + 1]) i++;
  const t = Math.min(Math.max((lat - METERED[i]) / (METERED[i + 1] - METERED[i]), 0), 1), s = t * t * (3 - 2 * t);
  return { level: Math.exp(Math.log(m.level[i]) * (1 - s) + Math.log(m.level[i + 1]) * s), share: m.share[i] * (1 - s) + m.share[i + 1] * s };
}
/**
 * What the camera sets itself to for a small picture of the whole galaxy (all its light smooth; four numbers a cell: red,
 * green, blue, the young stars' light), one cell of it for 4 by 4 pixels of a map 1,118 pixels high. The same rules as the
 * developing's own (Tone6), on the processor.
 */
export function measured(a: Float32Array, w: number, h: number): { level: number; share: number } {
  const bw = Math.floor(w / 4), bh = Math.floor(h / 4), blocks = new Float32Array(bw * bh * 4);
  for (let j = 0; j < bh * 4; j++) for (let i = 0; i < bw * 4; i++) { const o = 4 * ((j >> 2) * bw + (i >> 2)), c = 4 * (j * w + i); for (let q = 0; q < 4; q++) blocks[o + q] += a[c + q] / 16; }
  const level = armsLight(blocks), dark = curveOf().dark, logs = new Float32Array(w * h), two = new Float32Array(w * h);
  for (let c = 0; c < logs.length; c++) { const v = Math.log(Math.max((a[4 * c] + a[4 * c + 1] + a[4 * c + 2]) / 3, 0) / level + dark + 1e-9); logs[c] = v; two[c] = v * v; }
  // (the mean that keeps edges: He and others 2010)
  const m = square(logs, w, h), v = square(two, w, h), A = new Float32Array(w * h), B = new Float32Array(w * h);
  for (let c = 0; c < A.length; c++) { const q = Math.max(v[c] - m[c] * m[c], 0); A[c] = q / (q + DEVELOP.edge); B[c] = m[c] * (1 - A[c]); }
  const a2 = square(A, w, h), b2 = square(B, w, h); return { level, share: heldShare(a2.map((x, c) => x * logs[c] + b2[c])) };
}
/** Means over a square of 30.5 cells, both ways. */
function square(a: Float32Array, w: number, h: number): Float32Array {
  const one = (src: Float32Array, n: number, step: number, lines: number, next: number): Float32Array => {
    const out = new Float32Array(src.length);
    for (let l = 0; l < lines; l++) {
      const at = (i: number): number => src[l * next + Math.min(Math.max(i, 0), n - 1) * step]; let s = 0; for (let k = -14; k < 15; k++) s += at(k);
      for (let i = 0; i < n; i++) { out[l * next + i * step] = (s + 0.75 * (at(i - 15) + at(i + 15))) / 30.5; s += at(i + 15) - at(i - 14); }
    }
    return out;
  };
  return one(one(a, w, 1, h, w), h, w, w, 1);
}
