// (D1186) The stars of the user's own star map in the sky of a solar system that stands on it: each a point of light where
// it is from there, as bright as its own light and its distance make it, in its colour. Numbers only.
import { skyColour, starMapLight, type V3 } from './sky-maker.ts';
import { fromGalactic } from './outward.ts';

/** What a star of a star map is to the sky: its place (light-years, the map's axes), its own brightness (absolute magnitude), its kind ("G2V"). */
export interface MapStar { id: number; name: string; x: number; y: number; z: number; absmag: number; spect: string }
/** One as seen: toward where on the sky's axes, how bright (magnitude), how hot (kelvin), how far (light-years). */
export interface SeenStar { id: number; name: string; to: V3; mag: number; teff: number; far: number }

/** How hot the stars of each class are, from its hottest number (0) to the next class (a dwarf's; giants of the cool classes are a little cooler). */
const HOT: Record<string, [number, number]> = { O: [46000, 31500], B: [30000, 10000], A: [9700, 7400], F: [7250, 6000], G: [5950, 5300], K: [5250, 3900], M: [3850, 2500], L: [2300, 1400], T: [1300, 700], Y: [600, 400], W: [60000, 40000] };
/** A star's temperature by its spectral type ("G2V", "M5.5Ve", "K0III", "DA2"); the Sun's where the type says nothing. */
export function teffOfType(spect: string): number {
  const s = spect.trim();
  // (A white dwarf's number is 50,400 K shared by its temperature.)
  if (/^W?D[ABOQZCXP]?/.test(s) && !/^WD?[NC]/.test(s)) { const n = parseFloat(/[\d.]+/.exec(s)?.[0] ?? '5'); return Math.max(4000, Math.min(60000, 50400 / Math.max(n, 0.8))); }
  const m = /^(?:sd|d|esd|g|c)?\s*([OBAFGKMLTYW])\s*(\d+(?:\.\d+)?)?/.exec(s), h = m && HOT[m[1]];
  if (!m || !h) return 5800;
  const t = h[0] * Math.pow(h[1] / h[0], Math.min(parseFloat(m[2] ?? '5'), 10) / 10);
  return /I{2,3}/.test(s) && 'GK'.includes(m[1]) ? 0.92 * t : t;
}

/** The stars of a map as seen from a place on it (light-years, the map's axes), but for those within `out` light-years of it: the system's own suns, and what is one with them. */
export function starsSeen(stars: readonly MapStar[], from: V3, own: ReadonlySet<number>, out = 0.02): SeenStar[] {
  return stars.flatMap((s) => {
    const v: V3 = [s.x - from[0], s.y - from[1], s.z - from[2]], far = Math.hypot(...v);
    if (own.has(s.id) || far < out || !Number.isFinite(s.absmag)) return [];
    return [{ id: s.id, name: s.name, far, to: fromGalactic([v[0] / far, v[1] / far, v[2] / far]) as V3, mag: s.absmag + 5 * Math.log10(far / 32.6156), teff: teffOfType(s.spect) }];
  });
}
/** Fainter than this none is drawn (the sky's own faintest). */
export const FAINTEST = 10;
/** Such stars for the card (six numbers each, sky-place.ts `starPoints`; `texel`: a dot's share of the sky, as told there), the brightest first. */
export function seenPoints(stars: readonly SeenStar[], texel: number, faintest = FAINTEST): Float32Array {
  const s = stars.filter((x) => x.mag <= faintest).sort((a, b) => a.mag - b.mag), out = new Float32Array(6 * s.length);
  s.forEach((x, i) => {
    const c = skyColour(x.teff), k = starMapLight(x.mag) / ((0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) * texel * Math.max(Math.hypot(x.to[0], x.to[1]), 1e-3));
    out.set([x.to[0], x.to[1], x.to[2], c[0] * k, c[1] * k, c[2] * k], 6 * i);
  });
  return out;
}

/**
 * The real sky's bright stars (six numbers each, as above) without those that are also on a star map: a map of the real
 * stars about the Sun has the nearest of them at their true places, and from another of these stars they stand elsewhere.
 * Known by where the Sun sees them, and how bright.
 */
export function withoutThose(real: Float32Array, texel: number, stars: readonly SeenStar[]): Float32Array {
  const light = (x: SeenStar): number => starMapLight(x.mag), near = stars.filter((s) => s.mag < 7.2), taken = new Set<number>();
  for (const s of near) {
    let best = -1, most = Math.cos((0.35 * Math.PI) / 180);
    for (let i = 0; i < real.length / 6; i++) {
      const c = real[6 * i] * s.to[0] + real[6 * i + 1] * s.to[1] + real[6 * i + 2] * s.to[2];
      if (c <= most || taken.has(i)) continue;
      const l = (0.2126 * real[6 * i + 3] + 0.7152 * real[6 * i + 4] + 0.0722 * real[6 * i + 5]) * texel * Math.max(Math.hypot(real[6 * i], real[6 * i + 1]), 1e-3);
      if (Math.abs(Math.log2(l / light(s))) < 1.6) { best = i; most = c; }
    }
    if (best >= 0) taken.add(best);
  }
  const out = new Float32Array(real.length - 6 * taken.size);
  for (let i = 0, k = 0; i < real.length / 6; i++) if (!taken.has(i)) out.set(real.subarray(6 * i, 6 * i + 6), 6 * k++);
  return out;
}
