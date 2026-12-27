// The globe's pictures (D444): read from data/globe (pack.py made them) and the app's own heights of the Earth, made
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
 * The stars (sky-stars.bin and its two companions, D444, D1040): each one point, where it stands on the star map
 * (texels from the top left, in sixteenths of a texel) and its light, three bytes of log2 from 2^-16 to 2^10
 * (`starLight`).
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

/** Several files' stars as one run, one file after the other (they share the star map's size). */
export function joinStarPoints(sets: { w: number; h: number; x: Float32Array; y: Float32Array; light: Uint8Array }[]): { w: number; h: number; x: Float32Array; y: Float32Array; light: Uint8Array } {
  const n = sets.reduce((a, s) => a + s.x.length, 0), x = new Float32Array(n), y = new Float32Array(n), light = new Uint8Array(n * 3);
  let at = 0;
  for (const s of sets) {
    if (s.w !== sets[0].w || s.h !== sets[0].h) throw new Error('The stars\u2019 files are not of one size.');
    x.set(s.x, at); y.set(s.y, at); light.set(s.light, at * 3); at += s.x.length;
  }
  return { w: sets[0].w, h: sets[0].h, x, y, light };
}

/** A star's light from its byte (the stars' files): linear, in the star map's units summed over its texels. */
export const starLight = (b: number): number => Math.pow(2, (b / 255) * 26 - 16);

/** What brings pictures: `nextFrame` resolves at the next frame (the caller's, so that the page goes on being drawn), `step` hears what has come. */
type Bring = [r: GlobeRenderer, nextFrame: () => Promise<void>, step: (what: string) => void, base?: string];
/** A large picture sent to the card, a slice of rows a frame. */
async function inSlices([r, nextFrame, step]: Bring, name: string, img: Promise<ImageBitmap>, channels: 'rgb' | 'r', what: string): Promise<void> {
  const upload = r.uploadSlices(name, await img, channels);
  while (!(await upload())) await nextFrame();
  step(what);
  await nextFrame();
}
/** What every globe needs: the stars, the Sun's face, and the Earth small (512 dots across, its clouds in it), for until its own pictures have come (2 steps). */
export async function loadSky(...on: Bring): Promise<void> {
  const [r, nextFrame, step, base = GLOBE_DATA] = on, small = bitmap(`${base}earth-face.webp`);
  // (D1040) The sky is the app's own (sky-maker.ts): its glow, its faint stars for every world, and the bright stars
  // in two kinds: the real ones at their true places for the real solar system's worlds, invented ones for the rest.
  const glow = bitmap(`${base}sky-glow.webp`), points = [bytes(`${base}sky-stars.bin`), bytes(`${base}sky-stars-earth.bin`), bytes(`${base}sky-stars-own.bin`)];
  const sun = bitmap('data/solar-textures/2k_sun.jpg');
  const [faint, real, invented] = await Promise.all(points.map(async (f) => decodeStarPoints(await f, inflateInBrowser)));
  r.starField('stars', await glow, joinStarPoints([faint, real, invented]), { common: faint.x.length, real: real.x.length, invented: invented.x.length });
  step('The stars');
  await nextFrame();
  r.imageTexture('sun', await sun, true, 'repeat');
  r.imageTexture('earth:small', await small, true, 'repeat');
  step('The Sun');
}
/**
 * (D1222) The real Earth's own pictures, some 340 MB on the card: only where a world is shown that has them (4 steps). Told back: how many
 * rows its heights have and how high its highest land is there (km; D1220).
 */
export async function loadEarth(...on: Bring): Promise<{ rows: number; top: number }> {
  const [r, nextFrame, step, base = GLOBE_DATA] = on;
  // (Everything is asked for at once; each is used as it comes.)
  const day = bitmap(`${base}earth-day-8k.webp`), night = bitmap(`${base}earth-night-8k.webp`), clouds = bitmap(`${base}earth-clouds-8k.webp`);
  const water = bitmap(`${base}earth-water-4k.png`), heights = bytes('data/terrain/earth-4096.bin');
  await inSlices(on, 'day', day, 'rgb', 'The Earth by day');
  // The relief: the app's own heights of land and sea floor, with where water is.
  const grid = await decodeTerrain(await heights, inflateInBrowser);
  await nextFrame();
  const hk = new Float32Array(grid.width * grid.height);
  for (let i = 0; i < hk.length; i++) hk[i] = (grid.data[i] * grid.step) / 1000;
  await nextFrame();
  const waterTex = r.imageTexture('water', await water, false, 'repeat');
  r.heightNormals('nrm', grid.width, grid.height, hk, R_EARTH, waterTex);
  // (The water mask has been drawn into the relief; it is not needed again.)
  r.drop('water');
  await nextFrame();
  const high = { rows: grid.height, top: r.heights('high', grid.width, grid.height, hk) };
  step('The relief');
  await nextFrame();
  await inSlices(on, 'clouds', clouds, 'r', 'The clouds');
  await inSlices(on, 'night', night, 'r', 'The lights at night');
  return high;
}
/** The Moon's, some 55 MB: only for the Earth itself, in whose sky it stands (2 steps). */
export async function loadMoon(...on: Bring): Promise<void> {
  const [r, , step, base = GLOBE_DATA] = on, moon = bitmap(`${base}moon-4k.webp`), moonH = bytes(`${base}moon-heights-2k.bin`);
  await inSlices(on, 'moon', moon, 'rgb', 'The Moon');
  const mh = await decodeMoonHeights(await moonH, inflateInBrowser);
  r.heightNormals('moonNrm', mh.w, mh.h, mh.km, R_MOON, null);
  step('The Moon’s relief');
}

/**
 * (D1211) How many fully clear dots a row of a picture (four bytes a dot) begins with, and the colour of what stands beside them. The
 * picture of Saturn's rings holds white under its clear ones: the smaller copies the card makes of it mixed that into the faint ring
 * beside them, and from afar there was a bright hairline inside the rings.
 */
export function clearStart(row: ArrayLike<number>): { dots: number; under: [number, number, number] } {
  const n = row.length / 4, under: [number, number, number] = [0, 0, 0]; let dots = 0, beside = 0;
  while (dots < n && row[4 * dots + 3] === 0) dots++;
  for (let x = dots; x < Math.min(n, dots + 16); x++) if (row[4 * x + 3] > 0) { beside++; for (let k = 0; k < 3; k++) under[k] += row[4 * x + k]; }
  return { dots, under: beside ? [Math.round(under[0] / beside), Math.round(under[1] / beside), Math.round(under[2] / beside)] : [0, 0, 0] };
}
/** (D447) A planet's picture and its ring's, read the first time it is shown (2,048 across: a moment). */
export async function loadWorld(r: GlobeRenderer, w: { id: string; picture: string | null; ring: { picture: string | null } | null }): Promise<void> {
  if (w.picture && !r.tex[`world:${w.id}`]) r.imageTexture(`world:${w.id}`, await bitmap(w.picture), true, 'repeat');
  if (w.ring?.picture && !r.tex[`ring:${w.id}`]) {
    const img = await bitmap(w.ring.picture), c = new OffscreenCanvas(img.width, 1).getContext('2d')!;
    c.drawImage(img, 0, img.height >> 1, img.width, 1, 0, 0, img.width, 1);
    r.imageTexture(`ring:${w.id}`, img, true, 'clamp', clearStart(c.getImageData(0, 0, img.width, 1).data));
  }
}
