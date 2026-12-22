// Where a place is on the picture of a map, and what place is under a point of it (D671): all that the plan's hand and its
// pens ask of a map, so that they are the same on every kind of it: a flat map, a town, the stars in three dimensions, the
// globe, the picture of a shot. What a place is, domain/plan.ts says (`Spot`).
import type { Pt } from '../../domain/plan-line.ts';
import type { Spot } from '../../domain/plan.ts';
import type { Projector } from '../../globe3d/camera.ts';
import { lonLatToScreen, screenToLonLat, type View } from '../../render-engine/camera.ts';
import { discPoint, facingPoint, type SpaceView, type Vec3 } from '../../space/space-view.ts';

export interface Picture {
  /** Another one for another picture: the map moved, another size. */
  key: string;
  width: number; height: number;
  /** Where a place is on it (null: out of sight, behind the globe or the one who looks). */
  on(at: Spot): Pt | null;
  /** The place under a point of it (null: there is none). `by`: as far in as that place is, and one nearby where there is none (the end of an arrow). */
  at(x: number, y: number, by?: Spot): Spot | null;
}

/** A flat map, a town, a star map with borders (seen in three dimensions, too: a place of its floor). */
export const mapPicture = (v: View): Picture => ({ key: v.key, width: v.width, height: v.height, on: (p) => lonLatToScreen(v, p[0], p[1]), at: (x, y) => screenToLonLat(v, x, y) });

/** The picture of a shot, lying at `f` on the map's box: places are shares of its width and height. */
export const shotPicture = (f: { x: number; y: number; w: number; h: number }, id: string): Picture => ({
  key: `${id}|${f.x}|${f.y}|${f.w}|${f.h}`, width: f.w, height: f.h,
  on: (p) => [f.x + p[0] * f.w, f.y + p[1] * f.h],
  at: (x, y, by) => { const u = (x - f.x) / f.w, v = (y - f.y) / f.h; return by || (u >= 0 && u <= 1 && v >= 0 && v <= 1) ? [u, v] : null; },
});

/**
 * A map of space: stars, a galaxy, a solar system. A place is as far in as the star or the body beside it (`near`: there is
 * one), else it is on the disc (`disc`: how far that reaches; null: the map has none), else as far in as what is looked at.
 */
export function spacePicture(v: SpaceView, key: string, near: (x: number, y: number) => Vec3 | null, disc: number | null): Picture {
  const at3 = (p: Spot): Vec3 => [p[0], p[1], p[2] ?? 0];
  return {
    key, width: v.width, height: v.height,
    on: (p) => { const q = v.project(at3(p)); return q && [q[0], q[1]]; },
    at: (x, y, by) => { const with_ = by ? at3(by) : near(x, y); return with_ ? facingPoint(v, x, y, with_) : (disc !== null && discPoint(v, x, y, disc)) || facingPoint(v, x, y); },
  };
}

/** The globe, drawn with `k` of its pixels to one of the page's: the same places as on the flat map. */
export const globePicture = (g: Projector, w: number, h: number, k: number, key: string): Picture => ({
  key, width: w / k, height: h / k,
  on: (p) => { const q = g(p[0], p[1]); return q && q[2] > 0 ? [q[0] / k, q[1] / k] : null; },
  at: (x, y, by) => g.under(x * k, y * k, !!by),
});

/** A place as it is kept: to a metre or so of the ground, to a share of a pixel elsewhere. */
export const kept = (p: Spot): Spot => p.map((v) => (p.length === 2 ? Math.round(v * 1e5) / 1e5 : Number(v.toPrecision(8)))) as Spot;
/** Half way between two places (the bend of an arrow is about as far in). */
export const between = (a: Spot, b: Spot): Spot => a.map((v, i) => (v + (b[i] ?? 0)) / 2) as Spot;
