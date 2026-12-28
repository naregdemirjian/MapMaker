// Land cover (Stage 8, D100): the colours of the land in the satellite look, laid like the heights
// (equirectangular, from the north-west corner). Earth's is Natural Earth I's land cover recoloured
// (data/terrain/earth-cover-4096.webp, made by scripts/fetch-land-cover.mjs); a generated planet's
// is worked out from its heights (terrain/biomes.ts), once for each set of heights (its own, or
// sculpted), and kept for the last few. The sea has the colour of the land nearest it, shown where
// the sea falls or land is sculpted out of it.
import type { ElevationGrid } from './grid.ts';
import { biomeColours, biomeSteps, type Climate } from './biomes.ts';
import { planetMapColours, planetMapSteps, MAP_BIOMES } from './mapcolour-planet.ts';
import { inPieces } from './pieces.ts';
import { loadEarthPhoto, EARTH_PHOTO_KEY } from './photo-cache.ts';
import { paleoBetween } from './paleo.ts';
import { underBrush, type TerrainStamp } from './sculpt.ts';
import { BIOMES } from './biomes.ts';

/**
 * A world's land cover: RGBA pixels (or a decoded picture), and a name for its content. The Earth's comes with
 * the picture of the whole planet as photographed (D138), drawn instead of it where the look asks for photographs.
 */
export interface TerrainCover {
  width: number; height: number; pixels: Uint8Array | ImageBitmap; key: string; photo?: { pixels: ImageBitmap; key: string } | null;
  /** (D271) Its alpha says whether water standing at each place would lie frozen (a simulated planet's): ice is drawn over the sea there. */
  ice?: boolean;
  /** (D290) Its colours are the ground's own as seen from space: the relief on them is lit by the land's true slopes, not exaggerated. */
  trueLight?: boolean;
  /** (D2001) Laid over the land's colours by height as far as its alpha says (the Earth's mapped ice), not in their place. */
  over?: boolean;
}

export const EARTH_COVER_KEY = 'earth-cover-4096:2';
export const EARTH_MAPCOLOUR_KEY = 'earth-mapcolour-8192:2';
let earth: Promise<TerrainCover> | null = null;

/**
 * (D2001) That land cover has sea where Antarctica's shelves lie, coloured as the land nearest it: brown streaks over
 * them, now that they are land. South of 60 degrees its ground is the ice as mapped, over its own bare rock.
 */
async function withShelves(cover: ImageBitmap): Promise<ImageBitmap> {
  try {
    const ice = await loadEarthIce(), { width, height } = cover, g = new OffscreenCanvas(width, height).getContext('2d')!, top = Math.ceil((height * 150) / 180), from = (top / height) * ice.height;
    g.drawImage(cover, 0, 0);
    g.fillStyle = 'rgb(120, 110, 99)';
    g.fillRect(0, top, width, height - top);
    g.drawImage(ice.pixels as ImageBitmap, 0, from, ice.width, ice.height - from, 0, top, width, height - top);
    return g.canvas.transferToImageBitmap();
  } catch { return cover; }
}

/** Earth's land cover, loaded once (in the browser: the picture is decoded as it is, no colour management). */
export function loadEarthCover(url = 'data/terrain/earth-cover-4096.webp'): Promise<TerrainCover> {
  if (!earth) {
    earth = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error("Earth's land cover could not be loaded.");
      const bitmap = await withShelves(await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
      const photo = await loadEarthPhoto();
      return { width: bitmap.width, height: bitmap.height, pixels: bitmap, key: EARTH_COVER_KEY, photo: photo ? { pixels: photo, key: EARTH_PHOTO_KEY } : null };
    })();
    earth.catch(() => { earth = null; });
  }
  return earth;
}

let earthOwn: Promise<TerrainCover> | null = null;

/** (Map Studio, D4003) The Earth's land in the software's own colours (scripts/build-mapcolour-earth.ts), loaded once. */
export function loadEarthMapColour(url = 'data/terrain/earth-mapcolour-8192.webp'): Promise<TerrainCover> {
  if (!earthOwn) {
    earthOwn = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error("The Earth's satellite colours could not be loaded.");
      const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      return { width: bitmap.width, height: bitmap.height, pixels: bitmap, key: EARTH_MAPCOLOUR_KEY };
    })();
    earthOwn.catch(() => { earthOwn = null; });
  }
  return earthOwn;
}

export const EARTH_ICE_KEY = 'earth-ice-4096';
let earthIce: Promise<TerrainCover> | null = null;

/** (D2001) The Earth's lasting ice as it is mapped, laid over the land in the looks that colour it by its height (docs/research/earth-edges), loaded once. */
export function loadEarthIce(url = 'data/terrain/earth-ice-4096.webp'): Promise<TerrainCover> {
  if (!earthIce) {
    earthIce = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error("The Earth's ice could not be loaded.");
      const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      return { width: bitmap.width, height: bitmap.height, pixels: bitmap, key: EARTH_ICE_KEY, over: true };
    })();
    earthIce.catch(() => { earthIce = null; });
  }
  return earthIce;
}

const kept = new Map<string, TerrainCover | 'working'>();
const KEEP = 3;
function keep(key: string, value: TerrainCover | 'working'): void {
  kept.delete(key);
  kept.set(key, value);
  while (kept.size > KEEP) kept.delete(kept.keys().next().value!);
}
// (Map Studio, D4005: `own`, the land in the satellite colours, by the same climate.)
const coverKey = (key: string, radiusKm: number, climate: Climate, own = false) => `cover:${key}:${radiusKm}:${climate.warmth}:${climate.wetness}:${climate.iceFrom}:${climate.barren ?? ''}${climate.ground ? `:${climate.ground}` : ''}${own ? ':own' : ''}`;
const make = (grid: ElevationGrid, key: string, radiusKm: number, climate: Climate, own = false): TerrainCover => ({ width: grid.width, height: grid.height, pixels: (own ? planetMapColours : biomeColours)(grid, radiusKm, climate), key });

/** A planet's land cover if worked out; otherwise null, and `onReady` is called once it is. */
export function coverSoon(grid: ElevationGrid, key: string, radiusKm: number, climate: Climate, onReady: () => void, own = false): TerrainCover | null {
  const k = coverKey(key, radiusKm, climate, own), have = kept.get(k);
  if (have && have !== 'working') return have;
  if (!have) {
    keep(k, 'working');
    void coverReady(grid, key, radiusKm, climate, own).then(onReady);
  }
  return null;
}

/** The covers being made in pieces: whoever asks for one meanwhile waits for the same. */
const making = new Map<string, Promise<TerrainCover>>();

/** (D1165) A planet's land cover once worked out, a few milliseconds at a time: the page draws and answers meanwhile. */
export function coverReady(grid: ElevationGrid, key: string, radiusKm: number, climate: Climate, own = false): Promise<TerrainCover> {
  const k = coverKey(key, radiusKm, climate, own), have = kept.get(k);
  if (have && have !== 'working') return Promise.resolve(have);
  let p = making.get(k);
  if (!p) {
    p = inPieces((own ? planetMapSteps : biomeSteps)(grid, radiusKm, climate)).then((pixels) => {
      // (Asked for at once meanwhile, coverNow: the one it made stays.)
      const now = kept.get(k), c = now && now !== 'working' ? now : { width: grid.width, height: grid.height, pixels, key: k };
      keep(k, c);
      return c;
    }).finally(() => { making.delete(k); if (kept.get(k) === 'working') kept.delete(k); });
    making.set(k, p);
  }
  return p;
}

/** (Map Studio, D4018) A planet's land cover if it is made already (nothing is started). */
export function coverMade(key: string, radiusKm: number, climate: Climate, own = false): TerrainCover | null {
  const have = kept.get(coverKey(key, radiusKm, climate, own));
  return have && have !== 'working' ? have : null;
}

/** A planet's land cover, worked out now if need be. */
export function coverNow(grid: ElevationGrid, key: string, radiusKm: number, climate: Climate, own = false): TerrainCover {
  const k = coverKey(key, radiusKm, climate, own), have = kept.get(k);
  if (have && have !== 'working') return have;
  const c = make(grid, k, radiusKm, climate, own);
  keep(k, c);
  return c;
}

/**
 * A simulated planet's land seen from space through its history (D167): a cover for each of its pictures, youngest
 * first as its heights' pictures are kept (D156), null until made. `key` names the set.
 */
export interface CoverSet { ages: number[]; covers: Array<TerrainCover | null>; key: string }

/** Steps between two pictures' covers: the colours change in sixteenths of the way from one to the next. */
const BLEND_STEPS = 16;
const blends = new Map<string, TerrainCover>();

/**
 * The land seen from space at an age (million years ago): the covers of the two pictures either side of it blended
 * (as the heights are, D156), or the nearer one while the other is still being made; null when neither is ready.
 */
export function coverAt(set: CoverSet, age: number): TerrainCover | null {
  const { a, b, f } = paleoBetween(set, age);
  const q = Math.round(f * BLEND_STEPS) / BLEND_STEPS;
  const A = set.covers[a], B = set.covers[b];
  if (a === b || q === 0) return A ?? B;
  if (q === 1) return B ?? A;
  if (!A || !B) return (q < 0.5 ? A ?? B : B ?? A);
  if (!(A.pixels instanceof Uint8Array) || !(B.pixels instanceof Uint8Array) || A.width !== B.width || A.height !== B.height) return q < 0.5 ? A : B;
  const key = `${set.key}:${a}:${b}:${q}`, kept = blends.get(key);
  if (kept) { blends.delete(key); blends.set(key, kept); return kept; }
  const pa = A.pixels, pb = B.pixels, out = new Uint8Array(pa.length), wb = Math.round(q * 256), wa = 256 - wb;
  for (let i = 0; i < out.length; i++) out[i] = (pa[i] * wa + pb[i] * wb + 128) >> 8;
  const c: TerrainCover = { width: A.width, height: A.height, pixels: out, key, ...(A.ice || B.ice ? { ice: true } : {}) };
  blends.set(key, c);
  while (blends.size > 4) blends.delete(blends.keys().next().value!);
  return c;
}

const painted = new Map<string, TerrainCover>();

/**
 * A land cover with biomes painted over it (D169): each painted stroke, in order, lays its biome's colour over the
 * cover under its brush, its edge soft. (Covers kept as pixels: a generated or simulated planet's; the Earth's
 * picture is left as it is.) `radiusKm` is the planet's.
 */
export function paintedCover(cover: TerrainCover, paint: readonly TerrainStamp[], radiusKm: number, own = false): TerrainCover {
  const strokes = paint.filter((s) => s.tool === 'biome' && s.biome);
  if (!strokes.length || !(cover.pixels instanceof Uint8Array)) return cover;
  const key = `${cover.key}+paint:${strokes.map((s) => s.id).join(',')}`;
  const have = painted.get(key);
  if (have) { painted.delete(key); painted.set(key, have); return have; }
  const px = cover.pixels.slice(), W = cover.width, H = cover.height;
  for (const s of strokes) {
    const rgb = (own ? MAP_BIOMES : BIOMES)[s.biome!];
    underBrush(W, H, s, radiusKm, (k, w) => {
      const a = Math.min(1, w * 2.5);
      for (let q = 0; q < 3; q++) px[4 * k + q] = Math.round(px[4 * k + q] + (rgb[q] - px[4 * k + q]) * a);
    });
  }
  const out: TerrainCover = { width: W, height: H, pixels: px, key, ...(cover.ice ? { ice: true } : {}) };
  painted.set(key, out);
  while (painted.size > 4) painted.delete(painted.keys().next().value!);
  return out;
}
