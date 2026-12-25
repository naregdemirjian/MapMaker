// (D1185) Outward from a solar system of the user's own, along the links the user made: the star map its star is on, the
// galaxy that star map (or the system) is in. Numbers only, no drawing and nothing of the project: where each of these maps
// lies about the system and how large it is, how much of each shows at a distance, from where all of one is seen, how far
// out the camera may go. Shared by the globe (its camera, its sky) and the app, which draws the maps over it.
//
// A place is km from the system's middle on the system's axes, which are the sky's (far.ts: the equator's); a map of stars
// or a galaxy has the galaxy's axes, turned to those by GALACTIC, so what is seen far out stands where the sky had it.
import { AU_KM, GALACTIC, LY_KM, type Vec3 } from './far.ts';

/** A map further out: its number as the camera's place (OUTSIDE - 1, and so on outward), what it is, its middle and how far it reaches from that (km). */
export interface Level { id: number; kind: 'stars' | 'galaxy'; at: Vec3; R: number }
/** The number of the `i`th map outward (OUTSIDE is the system itself, seen whole). */
export const levelId = (i: number): number => -2 - i;

const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec3): Vec3 => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; };
/** The galaxy's axes on the system's, exactly square to one another: GALACTIC is told to ten digits, and what those leave over is, at a galaxy's distance, some ten million kilometres. */
const AXES: Vec3[] = (() => {
  const x = unit(GALACTIC[0] as Vec3), b = GALACTIC[1], d = x[0] * b[0] + x[1] * b[1] + x[2] * b[2], y = unit([b[0] - d * x[0], b[1] - d * x[1], b[2] - d * x[2]]);
  return [x, y, [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]];
})();
/** A way or place on the galaxy's axes, on the system's; and back. */
export const fromGalactic = (v: Vec3): Vec3 => [0, 1, 2].map((i) => v[0] * AXES[0][i] + v[1] * AXES[1][i] + v[2] * AXES[2][i]) as Vec3;
export const toGalactic = (v: Vec3): Vec3 => AXES.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as Vec3;
/** The turning from the system's axes to the galaxy's (rows). */
export const GALACTIC_TURN: readonly number[] = AXES.flat();

/** A smooth step between two distances, on their logarithms. */
export const ramp = (d: number, a: number, b: number): number => {
  const t = Math.max(0, Math.min(1, (Math.log(Math.max(d, 1)) - Math.log(a)) / (Math.log(b) - Math.log(a))));
  return t * t * (3 - 2 * t);
};

/** Between which distances from the system's middle a map comes in, and goes again before the next. */
export interface Range { in: [number, number]; out: [number, number] | null }
/**
 * As the real maps round the real Earth (far.ts `farWeights`): a star map from 300 times the Earth's distance from the Sun
 * (or well outside the system, `edge`: from where that is seen whole) to a light-year, gone again where it has become a
 * speck; a galaxy as the camera leaves its disc. Each only once the one before has been seen whole.
 */
export function rangesOf(levels: readonly Level[], edge: number): Range[] {
  return levels.map((l, i) => {
    const before = levels[i - 1], least = before ? 4 * before.R : 4 * edge;
    const a = l.kind === 'galaxy' ? Math.max(0.16 * l.R, least) : Math.max(300 * AU_KM, least);
    const b = l.kind === 'galaxy' ? Math.max(0.8 * l.R, 5 * a) : before ? 3 * a : Math.max(LY_KM, 4 * a);
    return { in: [a, b], out: i < levels.length - 1 ? [4 * l.R, 40 * l.R] : null };
  });
}

/** What shows at a distance from the system's middle (each 0 to 1). */
export interface Shown {
  /** Each map. */
  shares: number[];
  /** The sky's own stars as points: they give way to a star map's, which stand in the same places; the whole sky: it gives way to the galaxy. */
  points: number; gain: number;
  /** The system's orbits' lines and its worlds' names; the mark and the name where the system is, but where a star map marks its star. */
  lines: number; mark: number;
  /** The system's stars and worlds are not drawn any more: a map draws its star, or it is too faint to be seen. */
  gone: boolean;
}
export function shownAt(d: number, levels: readonly Level[], ranges: readonly Range[], edge: number): Shown {
  if (!levels.length) return { shares: [], points: 1, gain: 1, lines: 1, mark: 0, gone: false };
  const come = ranges.map((r) => ramp(d, ...r.in)), shares = ranges.map((r, i) => come[i] * (r.out ? 1 - ramp(d, ...r.out) : 1));
  const most = (kind: Level['kind'], v: number[]) => levels.reduce((m, l, i) => (l.kind === kind ? Math.max(m, v[i]) : m), 0), left = ramp(d, 2.3 * edge, 12 * edge);
  return {
    shares, points: 1 - most('stars', shares), gain: 1 - most('galaxy', come), lines: 1 - left, mark: left * (1 - Math.min(1, 2.5 * most('stars', shares))),
    gone: d > (levels[0].kind === 'stars' ? ranges[0].in[1] : Math.min(ranges[0].in[0], 1000 * LY_KM)),
  };
}

/** Which map is before the camera at a distance: the system itself (-1), or the `i`th outward. */
export function levelAt(d: number, ranges: readonly Range[]): number {
  let i = -1;
  ranges.forEach((r, k) => { if (d > Math.sqrt(r.in[0] * r.in[1])) i = k; });
  return i;
}

/** How far from the system's middle the camera may go: until all of the last map is well in the picture, whichever way it looks. */
export function outermost(levels: readonly Level[], ranges: readonly Range[]): number {
  const l = levels[levels.length - 1];
  return l ? Math.max(3.6 * l.R + len(l.at), 1.5 * ranges[ranges.length - 1].in[1]) : 0;
}

/**
 * How much there is to be seen on the way at a distance from the middle, for a flight's pace: much where the whole system or
 * a map fills the picture, little in the emptiness between (what one step of the distance counts, against one near a world).
 */
export function sightsAt(d: number, levels: readonly Level[], ranges: readonly Range[], edge: number): number {
  const hump = (a: number, b: number, c: number, e: number) => ramp(d, a, b) * (1 - ramp(d, c, e));
  return Math.max(
    0.25, 2 * hump(0.15 * edge, 0.5 * edge, 2 * edge, 8 * edge),
    ...levels.map((l, i) => { const a = Math.max(0.04 * l.R, 0.3 * ranges[i].in[0]); return (l.kind === 'stars' ? 1.7 : 2) * hump(a, 4 * a, 4 * l.R, 14 * l.R); }),
  );
}

/** From how high over a map's plane, and from which side of it (degrees), all of it is seen: as the map itself opens (space-view.ts `spaceCamera`); a galaxy, laid flat on its disc, from higher. */
export const OPENS = { stars: [28, -60], galaxy: [42, -60] } as const;
const ring = (f: (a: number) => Vec3): Vec3[] => Array.from({ length: 49 }, (_, i) => f((i / 24) * Math.PI));
/** What has to be in the picture for all of a map to be seen (on its own axes, from its middle): a galaxy's disc to its rim, a star map's ball. */
export function outline(l: Level): Vec3[][] {
  if (l.kind === 'galaxy') return [ring((a) => [0.97 * l.R * Math.cos(a), 0.97 * l.R * Math.sin(a), 0])];
  return [0, 30, 60, 90, 120, 150].map((lon) => ring((a) => [l.R * Math.cos(a) * Math.cos((lon * Math.PI) / 180), l.R * Math.cos(a) * Math.sin((lon * Math.PI) / 180), l.R * Math.sin(a)]));
}
