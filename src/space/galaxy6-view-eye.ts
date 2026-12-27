// Look 6 in the app's maps (D3011): from the map's own view of space to the photograph's camera, so that every place lies
// under its mark; where a picture taken from one side lies in another view (so that the last picture follows the map until
// the next is there); how much of the galaxy a view shows; and the one exposure of a galaxy, by the height it is seen from.
import { ownFrame, type SpaceView } from './space-view.ts';
import type { GalaxyShot } from './galaxy-volume.ts';
import { slight } from './galaxy6-light.ts';
import { FAR_OFF, longLens, middleOf, type Eye6, type Facts6, type V3 } from './galaxy6-photo.ts';
import { armsLight, curveOf, DEVELOP, heldShare, type Like6 } from './galaxy6-photo-tone.ts';
import { PLAIN_PRINT, type Print6 } from './galaxy6-print.ts';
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
  return { eye: { right, up, forward: view.forward, target, distance, focal, width, height, ...(chart ? { chart } : {}) }, at: [width / 2 - cx, height / 2 - (h - cy)], w, h };
}
/** The camera of a picture other than the map's view (a render, a poster, a film's frame), as `eyeOf` has it of the view it was taken from. */
export function eyeOfShot(s: GalaxyShot, ly: number): Eye6 {
  const [c, n] = s.rot, chart = !!s.ortho[0], turned = (a: V3, b: V3, k: number): V3 => a.map((v, i) => v * c + k * b[i] * n) as unknown as V3;
  // (what it looks at: as far off as the view said; else where its line of sight passes the galaxy's middle. An eye nearer
  // than the map's (a film's, flying through) looks at the galaxy's plane there, which tells how fine that is to be drawn;
  // its wider lens sees more of the sky than the map's: as many of its stars are left out)
  const said = s.far ?? Math.max(-dot(s.eye, s.fwd), 1), lens = said / (FAR_OFF * RADIUS * ly), near = !chart && lens < 0.9, down = s.fwd[2] ? -s.eye[2] / s.fwd[2] : -1, off = near && down > 0 ? Math.min(down, said) : said, target = (chart ? [s.ortho[1] / ly, s.ortho[2] / ly, 0] : s.eye.map((v, i) => (v + off * s.fwd[i]) / ly)) as unknown as V3;
  const distance = chart ? CHART_FAR * RADIUS : off / ly, focal = chart ? s.ortho[3] * ly * distance : s.focal, [x, y] = s.centre, w = 2 * x, h = 2 * (s.height - y);
  return { right: turned(s.right, s.up, 1), up: turned(s.up, s.right, -1), forward: s.fwd, target, distance, focal, width: s.width, height: s.height, ...(chart ? { chart } : {}), ...(near ? { sky: lens * lens } : {}), ...(w === s.width && h === s.height ? {} : { part: { x: 0, y: 0, w, h } }) };
}
/** The same view in more or fewer pixels. */
export const eyeAt = (e: Eye6, f: number): Eye6 => ({ ...e, width: Math.max(1, Math.ceil(e.width * f)), height: Math.max(1, Math.ceil(e.height * f)), focal: e.focal * f, ...(e.part ? { part: { x: e.part.x * f, y: e.part.y * f, w: e.part.w * f, h: e.part.h * f } } : {}) });
/** The same view, its middle moved by parts of a pixel. */
export function eyeMoved(e: Eye6, x: number, y: number): Eye6 { const p = e.distance / e.focal; return { ...e, target: e.target.map((v, i) => v + p * (x * e.right[i] + y * e.up[i])) as unknown as V3 }; }
export const eyeKey = (e: Eye6): string => [e.width, e.height, ...middleOf(e), e.focal, e.distance, ...e.right, ...e.up, ...e.target].join(',');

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

/** The corners of what a view shows of the galaxy: a flat box round it (`high`: half its height, units), cut by the picture's four sides. */
function shownPart(e: Eye6, high = 1): V3[] {
  const from = (p: V3): number[] => { const q = p.map((v, i) => v - e.target[i]) as unknown as V3, d = e.distance + dot(q, e.forward), x = (2 * e.focal * dot(q, e.right)) / e.width, y = (2 * e.focal * dot(q, e.up)) / e.height; return [d - x, d + x, d - y, d + y]; };
  return [0, 1, 2].flatMap((a) => [-1, 1].flatMap((side) => {
    let face = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => { const p = [0, 0, 0]; p[a] = side; p[(a + 1) % 3] = u; p[(a + 2) % 3] = v; return [p[0] * EXT, p[1] * EXT, p[2] * high] as unknown as V3; });
    for (let k = 0; k < 4; k++) face = face.flatMap((p, i) => {
      const q = face[(i + 1) % face.length], f = from(p)[k], g = from(q)[k], cut = p.map((v, c) => v + (q[c] - v) * (f / (f - g))) as unknown as V3;
      return f >= 0 ? (g >= 0 ? [p] : [p, cut]) : g >= 0 ? [cut] : [];
    });
    return face;
  }));
}
/** Whether all that a view shows of the galaxy lies in the picture of another one as well. */
export const shownIn = (now: Eye6, then: Eye6, high?: number): boolean => shownPart(now, high).every((p) => { const [x, y] = placeIn(then, p); return x >= 0 && y >= 0 && x <= then.width && y <= then.height; });

/** The heights over the disc (degrees) at which a galaxy's exposure is measured, and what is found there: the arms' broad light, and how far the bright middle is held back (galaxy6-photo-tone.ts). */
export const METERED = [0, 5, 12, 28, 50, 90] as const;
export interface Meter6 { level: number[]; share: number[] }
const latOf = (e: Eye6): number => (Math.asin(Math.min(Math.abs(e.forward[2]), 1)) * 180) / Math.PI;
/** The two of these heights a view lies between. */
export const heightsAbout = (e: Eye6): readonly [number, number] => { const lat = latOf(e); let i = 0; while (i < METERED.length - 2 && lat > METERED[i + 1]) i++; return [i, i + 1]; };
/** The exposure from any side: between two measured heights in proportion. */
export function exposureAt(m: Meter6, e: Eye6): { level: number; share: number } {
  const lat = latOf(e), [i] = heightsAbout(e);
  const t = Math.min(Math.max((lat - METERED[i]) / (METERED[i + 1] - METERED[i]), 0), 1), s = t * t * (3 - 2 * t);
  return { level: Math.exp(Math.log(m.level[i]) * (1 - s) + Math.log(m.level[i + 1]) * s), share: m.share[i] * (1 - s) + m.share[i + 1] * s };
}
/** How far a burst of stars in the middle (`far` units) shows in the small picture `high` pixels high, seen from so high (degrees). */
export const burstIn = (far: number | undefined, lat: number, high: number): readonly [number, number] | undefined => { if (!far) return undefined; const r = (far * 0.46 * high) / RADIUS; return [r, r * Math.max(Math.sin((lat * Math.PI) / 180), 0.25)]; };
/** (D3024) What the camera is told of a galaxy beside its picture. */
export const likeOf = (f: Pick<Facts6, 'unit' | 'blaze'>): Like6 => ({ few: slight(f.unit), blaze: f.blaze ?? 0 });
/**
 * What the camera sets itself to for a small picture of the whole galaxy (all its light smooth; four numbers a cell: red,
 * green, blue, the young stars' light), one cell of it for 4 by 4 pixels of a map 1,118 pixels high. The same rules as the
 * developing's own (Tone6), on the processor. `by`: the picture is so many times smaller still (4 at the most). `burst`: how
 * far, across and up from the middle (pixels), a burst of stars in the middle shows. `ringed`: how much of each place of the
 * plane is lit by its rings (galaxy6-touches.ts, `coveredIn`), and the height the picture is taken from. `set`: the camera is
 * set already, and only what is bright is still to be held back (that of a galaxy with something painted in it). `like`: how
 * far it is a small galaxy, how far one that is all a burst (`likeOf`).
 */
export function measured(a: Float32Array, w: number, h: number, print: Print6 = PLAIN_PRINT, by = 1, burst?: readonly [number, number], ringed?: { plane: Float32Array; lat: number } | null, set?: number, like?: Like6): { level: number; share: number } {
  const n = 4 / by, bw = Math.floor(w / n), bh = Math.floor(h / n), blocks = new Float32Array(bw * bh * 4);
  for (let j = 0; j < bh * n; j++) for (let i = 0; i < bw * n; i++) { const o = 4 * (Math.floor(j / n) * bw + Math.floor(i / n)), c = 4 * (j * w + i); for (let q = 0; q < 4; q++) blocks[o + q] += a[c + q] / (n * n); }
  const inBurst = burst && ((k: number): boolean => (((k % bw) + 0.5 - bw / 2) * n / burst[0]) ** 2 + ((Math.floor(k / bw) + 0.5 - bh / 2) * n / burst[1]) ** 2 < 1);
  const level = set ?? armsLight(blocks, inBurst, ringed ? litIn(ringed.plane, longLens(ringed.lat, -60, 0, w, h), n) : undefined, like), film = curveOf(print), { dark } = film, logs = new Float32Array(w * h), two = new Float32Array(w * h);
  for (let c = 0; c < logs.length; c++) { const v = Math.log(Math.max((a[4 * c] + a[4 * c + 1] + a[4 * c + 2]) / 3, 0) / level + dark + 1e-9); logs[c] = v; two[c] = v * v; }
  // (the mean that keeps edges: He and others 2010)
  const m = square(logs, w, h, by), v = square(two, w, h, by), A = new Float32Array(w * h), B = new Float32Array(w * h);
  for (let c = 0; c < A.length; c++) { const q = Math.max(v[c] - m[c] * m[c], 0); A[c] = q / (q + DEVELOP.edge); B[c] = m[c] * (1 - A[c]); }
  const a2 = square(A, w, h, by), b2 = square(B, w, h, by); return { level, share: heldShare(a2.map((x, c) => x * logs[c] + b2[c]), 0, 1, film) };
}
/** How much of what each block of a picture (`n` pixels) shows of the plane is lit by rings, by the disc's light there. */
function litIn(plane: Float32Array, e: Eye6, n: number): Float32Array {
  const bw = Math.floor(e.width / n), bh = Math.floor(e.height / n), side = Math.round(Math.sqrt(plane.length)), on = new Float32Array(bw * bh), all = new Float32Array(bw * bh);
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const x = ((i + 0.5) / side) * 2 * EXT - EXT, y = ((j + 0.5) / side) * 2 * EXT - EXT, r = Math.hypot(x, y); if (r > RADIUS) continue;
    const [u, v] = placeIn(e, [x, y, 0]), k = Math.floor(v / n) * bw + Math.floor(u / n), light = Math.exp(-r / 4); if (u < 0 || v < 0 || u >= bw * n || v >= bh * n) continue; on[k] += light * plane[j * side + i]; all[k] += light;
  }
  // (over and under the plane, and where no cell's middle came to lie: as the nearest block up or down)
  const at = (k: number): number => (all[k] > 0 ? on[k] / all[k] : -1);
  return all.map((_, k) => { for (let d = 0; d <= 3; d++) for (const q of d ? [k - d * bw, k + d * bw] : [k]) if (q >= 0 && q < all.length && at(q) >= 0) return at(q); return 0; });
}
/** Means over a square of 30.5 cells (of a picture `by` times smaller so many fewer), both ways. */
function square(a: Float32Array, w: number, h: number, by: number): Float32Array {
  const wide = 30.5 / by, reach = Math.ceil((wide - 1) / 2), edge = (wide - (2 * reach - 1)) / 2;
  const one = (src: Float32Array, n: number, step: number, lines: number, next: number): Float32Array => {
    const out = new Float32Array(src.length);
    for (let l = 0; l < lines; l++) {
      const at = (i: number): number => src[l * next + Math.min(Math.max(i, 0), n - 1) * step]; let s = 0; for (let k = 1 - reach; k < reach; k++) s += at(k);
      for (let i = 0; i < n; i++) { out[l * next + i * step] = (s + edge * (at(i - reach) + at(i + reach))) / wide; s += at(i + reach) - at(i - reach + 1); }
    }
    return out;
  };
  return one(one(a, w, 1, h, w), h, w, w, 1);
}

/** A picture (W by H pixels) made `by` times smaller about its middle, w by h: each pixel the mean of all it covers (their colour by how much of it there is, where some are see-through). */
export function shrunk(px: Uint8Array | Uint8ClampedArray, W: number, H: number, w: number, h: number, by: number): Uint8ClampedArray<ArrayBuffer> {
  // (one way, then the other: which pixels each new one covers, and how much of them)
  const covers = (n: number, N: number): Array<[number, number][]> => Array.from({ length: n }, (_, i) => { const a = (N - n * by) / 2 + i * by, b = a + by, out: [number, number][] = []; for (let k = Math.max(Math.floor(a), 0); k < Math.min(Math.ceil(b), N); k++) { const part = Math.min(k + 1, b) - Math.max(k, a); if (part > 1e-6) out.push([k, part]); } return out; });
  const across = covers(w, W), down = covers(h, H), rows = new Float32Array(4 * w * H), out = new Uint8ClampedArray(4 * w * h);
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, a = 0; for (const [i, f] of across[x]) { const k = 4 * (y * W + i), o = f * px[k + 3]; r += o * px[k]; g += o * px[k + 1]; b += o * px[k + 2]; a += o; } const k = 4 * (y * w + x); rows[k] = r; rows[k + 1] = g; rows[k + 2] = b; rows[k + 3] = a; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, a = 0; for (const [j, f] of down[y]) { const k = 4 * (j * w + x); r += f * rows[k]; g += f * rows[k + 1]; b += f * rows[k + 2]; a += f * rows[k + 3]; } const k = 4 * (y * w + x); if (a) { out[k] = r / a; out[k + 1] = g / a; out[k + 2] = b / a; out[k + 3] = a / (by * by); } }
  return out;
}
