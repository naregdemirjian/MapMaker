// (D1186) The worker that makes the sky of a place in a galaxy of the user's own (sky-place.ts), off the interface's thread:
// built to dist/ui/sky-worker.js by scripts/build.mjs, some of them side by side, each asked for one piece after the other
// (src/ui/globe-place-sky.ts). One of them reads a sky that is kept on this computer, and keeps a new one once it is whole.
import { PlaceSky, STAR_BYTES, starPoints, type PlaceJob } from './sky-place.ts';
import { deflated, inflated, keepSky, keptSky } from './sky-keep.ts';
import { decodeStarPoints, starLight } from './assets.ts';
import { seenPoints, starsSeen, withoutThose, type MapStar, type SeenStar } from './sky-near.ts';
import type { V3 } from './sky-maker.ts';

/** The stars of the user's star maps about a system: each map's, from where they are seen, the numbers of the system's own; `real`: the maps are of the real stars about the Sun, whose far bright stars are in this file (a whole address). */
export interface NearAsk { maps: Array<{ stars: MapStar[]; from: V3; own: number[] }>; real: string | null }
/** What it is asked: the near stars; the sky kept under a name; to get ready to make one; a piece of it; to put a made piece by, and to keep them all. */
export type SkyAsk =
  | { near: NearAsk }
  | { kept: string }
  | { job: PlaceJob; W: number; H: number }
  | { piece: [number, number]; size: number }
  | { put: { x: number; y: number; size: number; rgba: Uint8Array; stars: Uint8Array } }
  | { keep: string; W: number; H: number };
/** What it answers: the near stars as points and as they are seen, the brightest first; a part of the picture and stars as points, more to come or not (`whole`: a kept sky, all of it); no such sky; ready to make; a made piece (its stars also as they are kept, and how long it took); kept. */
export type SkyTell =
  | { near: Float32Array; seen: SeenStar[] }
  | { at: { x: number; y: number; w: number; h: number; rgba: Uint8Array } | null; points: Float32Array | null; made?: { size: number; stars: Uint8Array; ms: number }; whole?: boolean }
  | { none: true } | { ready: { shown: number; limit: number }; ms: number } | { kept: number; ms: number };

const scope = self as unknown as { postMessage(m: SkyTell, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<SkyAsk>) => void) | null };
const buf = (a: ArrayBufferView | null): Transferable[] => (a ? [a.buffer as ArrayBuffer] : []);
let sky: PlaceSky | null = null, W = 0, H = 0;
/** The pieces put by for keeping, on one picture, and their stars. */
let whole: Uint8ClampedArray<ArrayBuffer> | null = null, stars: Uint8Array[] = [];
/** How many rows of a kept picture, and how many of its stars, are given at once. */
const ROWS = 64, MANY = 40000;

scope.onmessage = async (e) => {
  const m = e.data, t = performance.now();
  if ('near' in m) { const { points, seen } = await nearOf(m.near); scope.postMessage({ near: points, seen }, buf(points)); }
  else if ('kept' in m) { if (!(await give(m.kept))) scope.postMessage({ none: true }); }
  else if ('job' in m) { W = m.W; H = m.H; sky = new PlaceSky(m.job); scope.postMessage({ ready: { shown: sky.found.shown, limit: sky.found.limit }, ms: performance.now() - t }); }
  else if ('piece' in m) {
    if (!sky) return;
    const [x, y] = m.piece, p = sky.piece(W, H, x, y, m.size, m.size), points = starPoints(p.stars, W, H);
    scope.postMessage({ at: { x, y, w: m.size, h: m.size, rgba: p.rgba }, points, made: { size: m.size, stars: p.stars, ms: performance.now() - t } }, [...buf(p.rgba), ...buf(points), ...buf(p.stars)]);
  } else if ('put' in m) {
    const { x, y, size, rgba } = m.put;
    whole ??= new Uint8ClampedArray(W * H * 4);
    for (let j = 0; j < size; j++) whole.set(rgba.subarray(4 * j * size, 4 * (j + 1) * size), 4 * ((y + j) * W + x));
    stars.push(m.put.stars);
  } else if ('keep' in m) {
    let bytes = 0;
    try {
      const cv = new OffscreenCanvas(m.W, m.H);
      cv.getContext('2d')!.putImageData(new ImageData(whole!, m.W, m.H), 0, 0);
      whole = null;
      const glow = await cv.convertToBlob({ type: 'image/webp', quality: 1 }), all = new Uint8Array(stars.reduce((n, s) => n + s.length, 0));
      let at = 0;
      for (const s of stars) { all.set(s, at); at += s.length; }
      const small = await deflated(all);
      if (await keepSky(m.keep, { glow, stars: small, W: m.W, H: m.H })) bytes = glow.size + small.size;
    } catch (err) { console.error(err); }
    whole = null; stars = [];
    scope.postMessage({ kept: bytes, ms: performance.now() - t });
  }
};

/** A dot's share of the sky the near stars' light is told by (any will do: the globe is told the same). */
export const NEAR_TEXEL = ((2 * Math.PI) / 4096) * (Math.PI / 2048);
async function nearOf(n: NearAsk): Promise<{ points: Float32Array; seen: SeenStar[] }> {
  const seen = n.maps.flatMap((m) => starsSeen(m.stars, m.from, new Set(m.own))).sort((a, b) => a.mag - b.mag), points = seenPoints(seen, NEAR_TEXEL);
  if (!n.real) return { points, seen: seen.slice(0, 60) };
  const f = await decodeStarPoints(new Uint8Array(await (await fetch(n.real)).arrayBuffer()), (z) => inflated(new Blob([z as Uint8Array<ArrayBuffer>]))), real = new Float32Array(6 * f.x.length), k = (((2 * Math.PI) / f.w) * (Math.PI / f.h)) / NEAR_TEXEL;
  for (let i = 0; i < f.x.length; i++) {
    const ra = (0.5 - f.x[i] / f.w) * 2 * Math.PI, dec = (0.5 - f.y[i] / f.h) * Math.PI;
    real.set([Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec), k * starLight(f.light[3 * i]), k * starLight(f.light[3 * i + 1]), k * starLight(f.light[3 * i + 2])], 6 * i);
  }
  // (The far ones as from the Sun; the near ones, and the Sun among them, as from here.)
  const far = withoutThose(real, NEAR_TEXEL, n.maps.flatMap((m) => starsSeen(m.stars, [0, 0, 0], new Set([0])))), all = new Float32Array(points.length + far.length);
  all.set(points); all.set(far, points.length);
  return { points: all, seen: seen.slice(0, 60) };
}

/** A sky kept on this computer, given part by part; false: there is none. */
async function give(key: string): Promise<boolean> {
  const k = await keptSky(key);
  if (!k) return false;
  try {
    const pic = await createImageBitmap(k.glow, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), all = await inflated(k.stars);
    if (pic.width !== k.W || pic.height !== k.H || all.length % STAR_BYTES) return false;
    const cv = new OffscreenCanvas(k.W, ROWS), g = cv.getContext('2d', { willReadFrequently: true })!;
    for (let y = 0; y < k.H; y += ROWS) {
      g.drawImage(pic, 0, -y);
      const rgba = new Uint8Array(g.getImageData(0, 0, k.W, ROWS).data.buffer);
      scope.postMessage({ at: { x: 0, y, w: k.W, h: ROWS, rgba }, points: null }, buf(rgba));
    }
    for (let i = 0; i < all.length; i += MANY * STAR_BYTES) { const points = starPoints(all.subarray(i, i + MANY * STAR_BYTES), k.W, k.H); scope.postMessage({ at: null, points }, buf(points)); }
    scope.postMessage({ at: null, points: null, whole: true });
    return true;
  } catch (err) { console.error(err); return false; }
}
