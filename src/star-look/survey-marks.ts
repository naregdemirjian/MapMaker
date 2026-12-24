// (D6019) The Survey chart's arithmetic: a star as a measured disc. Its size is read off one curve from its true
// brightness (absolute magnitude; lower is brighter), its colour is its class's, and a small mark says how far it
// stands above or below the map's plane. Plain arithmetic on a look's values and a star's own row: nothing is
// invented and nothing is random. Drawn in render-engine/star-survey.ts.

import { mix } from './colour.ts';

/** Reads one value of a look (`Look.get`, or a stored look over its theme). */
export type Reader = (key: string) => unknown;

const num = (v: unknown, or: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------- size by true brightness

/**
 * The curve from brightness to size: a star of magnitude `bright` (or brighter) is drawn `large` design pixels in
 * radius, one of magnitude `dim` (or fainter) `small`; `bend` shapes the way between (1: even steps; more: the faint
 * stars closer together in size, so that the bright ones stand out).
 */
export interface SizeCurve { large: number; small: number; bright: number; dim: number; bend: number }

export function sizeCurve(get: Reader): SizeCurve {
  const small = Math.max(0.3, num(get('survey.small'), 1.7)), large = Math.max(small, num(get('survey.large'), 9.3));
  const bright = num(get('survey.bright'), 0.5), dim = Math.max(bright + 0.5, num(get('survey.dim'), 15.5));
  return { large, small, bright, dim, bend: clamp(num(get('survey.bend'), 1.25), 0.2, 5) };
}

/** The radius of a star's disc (design pixels) by its absolute magnitude. Never grows with a fainter star. */
export function discRadius(c: SizeCurve, absMag: number): number {
  const m = Number.isFinite(absMag) ? absMag : c.dim;
  const t = clamp((c.dim - m) / (c.dim - c.bright), 0, 1);
  return c.small + (c.large - c.small) * Math.pow(t, c.bend);
}

/**
 * The same with the look's general sizes applied: `contrast` (`stars.contrast`: at 0 every disc has the middle size,
 * at 1 the curve's own), `size` (`stars.size`) and the star's own scale.
 */
export function sizedRadius(c: SizeCurve, absMag: number, contrast: number, size: number, own: number): number {
  const mid = (c.large + c.small) / 2, r = mid + (discRadius(c, absMag) - mid) * clamp(contrast, 0, 2);
  return Math.max(0.6, r) * Math.max(0.05, size) * Math.max(0.05, own);
}

/** The magnitudes the key shows a disc for: even steps of whole magnitudes from the curve's bright end to its faint end, five or six at most. */
export function keyMagnitudes(c: SizeCurve): number[] {
  const span = c.dim - c.bright;
  const step = [1, 2, 4, 5, 10].find((s) => span / s <= 4.5) ?? 10;
  const out: number[] = [];
  for (let m = Math.floor(c.bright / step) * step; m < c.dim + step - 1e-9; m += step) out.push(m);
  return out;
}

// ---------------------------------------------------------------- colour by class

/** The classes a star's row can have, hottest first; `?` is a star of unknown class. */
export const SURVEY_CLASSES = ['O', 'B', 'A', 'F', 'G', 'K', 'M', 'L', 'T', 'W', '?'] as const;

/**
 * The true colours of the classes (render-engine/stars.ts: `STAR_COLOURS`) made strong enough to read on white
 * paper: the same hues, deeper. The look's values start from these (`survey.O` … `survey.other`).
 */
export const CLASS_INK: Record<string, string> = {
  O: '#5478e2', B: '#7496ec', A: '#a0baf4', F: '#eee2a0', G: '#f4c440', K: '#ec8a38', M: '#d64a30',
  L: '#8c4e2e', T: '#8a3e62', W: '#b0bacc', '?': '#9aa0a8',
};

/** The setting that holds a class's colour. */
export function classKey(cls: string): string {
  return `survey.${cls === '?' || !Object.prototype.hasOwnProperty.call(CLASS_INK, cls) ? 'other' : cls}`;
}

/** The colour of a class's disc in this look; a class the look does not know is drawn as an unknown one. */
export function classColour(get: Reader, cls: string): string {
  const v = get(classKey(cls));
  return typeof v === 'string' && v ? v : CLASS_INK[cls] ?? CLASS_INK['?'];
}

/** The rim of a disc: its own colour taken `share` of the way to the ink. */
export function rimColour(colour: string, ink: string, share: number): string {
  return mix(colour, ink, clamp(share, 0, 1));
}

// ---------------------------------------------------------------- the height mark

/** A height mark: `dir` 1 for a star above the plane (drawn upwards), −1 below (downwards), 0 for none; `length` in design pixels, from the disc's rim. */
export interface HeightMark { dir: -1 | 0 | 1; length: number }

/**
 * The mark of a star `height` light-years off the plane: none within `least` light-years of it; else `scale` design
 * pixels to a light-year on top of a short stub, and never longer than `most`.
 */
export function heightMark(height: number, scale: number, most: number, least: number): HeightMark {
  if (!Number.isFinite(height) || Math.abs(height) < Math.max(0, least)) return { dir: 0, length: 0 };
  const top = Math.max(0, most), stub = Math.min(4, top);
  return { dir: height > 0 ? 1 : -1, length: Math.min(top, stub + Math.abs(height) * Math.max(0, scale)) };
}

// ---------------------------------------------------------------- thinning by brightness

/**
 * (`names.thin`) Which stars a crowded chart singles out, so that it reads from afar and tells more closer in: the
 * truly brightest of the whole map and the nearest to its middle. How many depends on the zoom alone (never on
 * where the picture is slid to), so no name comes or goes while the map is slid.
 */
export interface Thinning {
  /** How many stars are singled out by brightness, and how many by nearness. */
  brightest: number; nearest: number;
  /** The faintest magnitude among the `share` × brightest stars singled out (Infinity when that is every star). */
  magnitude(share?: number): number;
  /** The farthest of the nearest singled out, in light-years from the middle (−1: none). */
  reach: number;
  /** Whether a star is singled out: among the `share` × brightest, or among the nearest. */
  has(s: { absMag: number; x: number; y: number; height?: number }, share?: number): boolean;
}

/**
 * `most`: how many stars are singled out when the whole map fills a picture 1,920 wide (its farthest star half the
 * picture's height from the middle); four times as many each time the map is seen twice as large. `near`: the share
 * of them given to the stars nearest the middle (the rest go by brightness). `pxPerLy`: design pixels to a light-year.
 */
export function thinningOf(stars: ReadonlyArray<{ absMag: number; x: number; y: number; height?: number }>, pxPerLy: number, most: number, near: number): Thinning {
  const far = (s: { x: number; y: number; height?: number }): number => Math.hypot(s.x, s.y, s.height ?? 0);
  let edge = 0;
  for (const s of stars) edge = Math.max(edge, Math.hypot(s.x, s.y));
  const zoom = edge > 0 ? (Math.max(1e-6, pxPerLy) * edge) / 540 : 1;
  const count = Math.max(1, most) * zoom * zoom, share = clamp(near, 0, 1);
  const nearest = Math.min(stars.length, Math.round(count * share)), brightest = Math.min(stars.length, Math.max(1, Math.round(count * (1 - share))));
  const mags = stars.map((s) => (Number.isFinite(s.absMag) ? s.absMag : Infinity)).sort((a, b) => a - b);
  const dists = nearest > 0 ? stars.map(far).sort((a, b) => a - b) : [];
  const reach = nearest > 0 ? dists[nearest - 1] : -1;
  const magnitude = (f = 1): number => { const n = Math.round(brightest * Math.max(0, f)); return n <= 0 ? -Infinity : n >= mags.length ? Infinity : mags[n - 1]; };
  return { brightest, nearest, magnitude, reach, has: (s, f = 1) => s.absMag <= magnitude(f) || far(s) <= reach };
}

/** A star's height as a signed number of light-years: "+12.3 ly", "−8.2 ly", "0 ly" in the plane. */
export function signedHeight(height: number): string {
  if (!Number.isFinite(height)) return '';
  const v = Math.abs(height) < 0.05 ? 0 : height;
  return v === 0 ? '0 ly' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)} ly`;
}

/** A star's true brightness as a bare figure: "4.8", "−1.4"; '' where the row has none. */
export function magnitudeFigure(absMag: number): string {
  if (!Number.isFinite(absMag)) return '';
  const v = Math.abs(absMag) < 0.05 ? 0 : absMag;
  return `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`;
}
