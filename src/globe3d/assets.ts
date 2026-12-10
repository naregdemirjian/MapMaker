// The globe's pictures (D401): read from data/globe (pack.py made them) and the app's own heights of the Earth, made
// into textures without a long stall (P8): the pictures are decoded off the page's thread, then sent to the card a
// slice of rows a frame; the relief's normals and the sky's glow are made on the card, the stars kept as points.
import { decodeTerrain, inflateInBrowser } from '../terrain/grid.ts';
import { R_EARTH, R_MOON } from './astro.ts';
import type { GlobeRenderer } from './renderer.ts';

/** Where the globe's files are, relative to the page. */
export const GLOBE_DATA = 'data/globe/';

export interface Progress { done: number; total: number; what: string }

const fetchOk = async (url: string): Promise<Response> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`The globe's picture ${url.split('/').pop()} could not be read (${r.status}).`);
  return r;
};
const bitmap = async (url: string): Promise<ImageBitmap> =>
  createImageBitmap(await (await fetchOk(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
const bytes = async (url: string): Promise<Uint8Array> => new Uint8Array(await (await fetchOk(url)).arrayBuffer());

/** The Moon's heights (moon-heights-2k.bin): km, rows from the north. */
export async function decodeMoonHeights(file: Uint8Array, inflate: (z: Uint8Array) => Uint8Array | Promise<Uint8Array>): Promise<{ w: number; h: number; km: Float32Array }> {
  if (String.fromCharCode(...file.subarray(0, 4)) !== 'MHT1') throw new Error('The Moon’s heights are not in the expected form.');
  const dv = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const w = dv.getInt32(4, true), h = dv.getInt32(8, true);
  const raw = await inflate(file.subarray(12));
  const d = new Int16Array(raw.buffer, raw.byteOffset, w * h);
  const km = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    let v = 0;
    for (let x = 0; x < w; x++) { v += d[y * w + x]; km[y * w + x] = v * 0.002; }
  }
  return { w, h, km };
}

/**
 * The stars (stars-points.bin, D401): each one point, where it stands on the star map (texels from the top left, in
 * sixteenths of a texel) and its light, three bytes of log2 from 2^-16 to 2^10 (`starLight`).
 */
export async function decodeStarPoints(file: Uint8Array, inflate: (z: Uint8Array) => Uint8Array | Promise<Uint8Array>): Promise<{ w: number; h: number; x: Float32Array; y: Float32Array; light: Uint8Array }> {
  if (String.fromCharCode(...file.subarray(0, 4)) !== 'STP2') throw new Error('The star map is not in the expected form.');
  const dv = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const n = dv.getInt32(4, true), w = dv.getInt32(8, true), h = dv.getInt32(12, true);
  const raw = await inflate(file.subarray(16));
  const gaps = new DataView(raw.buffer, raw.byteOffset, n * 4);
  const x = new Float32Array(n), y = new Float32Array(n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    k += gaps.getUint32(i * 4, true);
    const sub = raw[n * 4 + i];
    // (The middle of its sixteenth.)
    x[i] = (k % w) + ((sub >> 4) + 0.5) / 16;
    y[i] = Math.floor(k / w) + ((sub & 15) + 0.5) / 16;
  }
  return { w, h, x, y, light: raw.slice(n * 5, n * 8) };
}

/** A star's light from its byte (stars-points.bin): linear, in the star map's units summed over its texels. */
export const starLight = (b: number): number => Math.pow(2, (b / 255) * 26 - 16);

/**
 * Loads the Earth, the Moon, the Sun's face and the stars onto the card. `nextFrame` resolves at the next frame (the
 * caller's, so that the page goes on being drawn); `progress` hears how far it has got.
 */
export async function loadEarth(r: GlobeRenderer, nextFrame: () => Promise<void>, progress: (p: Progress) => void, base = GLOBE_DATA): Promise<void> {
  const total = 9;
  let done = 0;
  const step = (what: string) => progress({ done: ++done, total, what });
  progress({ done, total, what: 'Reading the pictures' });
  // (Everything is asked for at once; each is used as it comes.)
  const day = bitmap(`${base}earth-day-8k.webp`), night = bitmap(`${base}earth-night-8k.webp`), clouds = bitmap(`${base}earth-clouds-8k.webp`);
  const water = bitmap(`${base}earth-water-4k.png`), moon = bitmap(`${base}moon-4k.webp`), moonH = bytes(`${base}moon-heights-2k.bin`);
  const glow = bitmap(`${base}stars-glow-2k.webp`), points = bytes(`${base}stars-points.bin`);
  const sun = bitmap('data/solar-textures/2k_sun.jpg');
  const heights = bytes('data/terrain/earth-4096.bin');
  const slices = async (name: string, img: Promise<ImageBitmap>, channels: 'rgb' | 'r', what: string) => {
    const upload = r.uploadSlices(name, await img, channels);
    while (!(await upload())) await nextFrame();
    step(what);
    await nextFrame();
  };
  await slices('day', day, 'rgb', 'The Earth by day');
  // The relief: the app's own heights of land and sea floor, with where water is.
  const grid = await decodeTerrain(await heights, inflateInBrowser);
  await nextFrame();
  const hk = new Float32Array(grid.width * grid.height);
  for (let i = 0; i < hk.length; i++) hk[i] = (grid.data[i] * grid.step) / 1000;
  const waterTex = r.imageTexture('water', await water, false, 'repeat');
  r.heightNormals('nrm', grid.width, grid.height, hk, R_EARTH, waterTex);
  step('The relief');
  await nextFrame();
  await slices('clouds', clouds, 'r', 'The clouds');
  await slices('night', night, 'r', 'The lights at night');
  const stars = await decodeStarPoints(await points, inflateInBrowser);
  r.starField('stars', await glow, stars);
  step('The stars');
  await nextFrame();
  await slices('moon', moon, 'rgb', 'The Moon');
  const mh = await decodeMoonHeights(await moonH, inflateInBrowser);
  r.heightNormals('moonNrm', mh.w, mh.h, mh.km, R_MOON, null);
  step('The Moon’s relief');
  r.imageTexture('sun', await sun, true, 'repeat');
  step('The Sun');
  // (The water mask has been drawn into the relief; it is not needed again.)
  r.drop('water');
  step('Ready');
}

/** (D404) A planet's picture and its ring's, read the first time it is shown (2,048 across: a moment). */
export async function loadWorld(r: GlobeRenderer, w: { id: string; picture: string | null; ring: { picture: string | null } | null }): Promise<void> {
  if (w.picture && !r.tex[`world:${w.id}`]) r.imageTexture(`world:${w.id}`, await bitmap(w.picture), true, 'repeat');
  if (w.ring?.picture && !r.tex[`ring:${w.id}`]) r.imageTexture(`ring:${w.id}`, await bitmap(w.ring.picture), true, 'clamp');
}
