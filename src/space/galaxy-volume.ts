// A galaxy drawn in three dimensions by the graphics card (D434). Its face-on maps (young stars, glowing gas, dust,
// the old disc's grain) are painted once on the card; then each picture of it is made of samples: for every pixel the
// ray from the camera through the galaxy, its light added up as the dust in front dims and reddens it, and its single
// stars as points. Each sample is taken a little differently (where in the pixel, where along the ray), and their mean
// grows smooth: the working view adds a sample a frame while the camera rests, and a render takes many, in tiles, for
// a picture as large as wanted. Close in, a finer map of the part of the disc in view is painted besides (D435), so
// that a close view is as sharp as a far one. Where WebGL2 or float targets are missing there is no volume (the
// caller draws the galaxy's flat picture instead).
import { makeSpaceView, ownFrame, type SpaceView, type Vec3 } from './space-view.ts';
import { drawnModel, galaxyLookOf, noiseSeedOf, type GalaxyModel, type GalaxySettings, type StudioModel } from './galaxy.ts';
import type { GalaxyLook } from './galaxy-design.ts';
import { starCloudsOf, CLOUD_FLOATS } from './galaxy-clouds.ts';
import { cloudsAndDustOf, cloudsAndDust5Of } from './galaxy-dust.ts';
import type { OlderParts } from './galaxy-older.ts';
import { armPieces, patternOf, ARM_PIECE_FLOATS } from './galaxy-arms.ts';
import { ringPieces } from './galaxy-ring-light.ts';
import { raggedLight, raggedNumbers } from './galaxy-ragged.ts';
import { cloudShare } from './galaxy-clouds.ts';
import { CAMERA4, DUST4, FRONT_FLOATS, FRONT_STARS, frontCellCones, frontCellStarts, frontReach, frontStars, grainSeedOf } from './galaxy-camera.ts';
import { newDesign } from './galaxy-design.ts';
import * as GLSL from './galaxy-glsl.ts';
import { galaxyShapeKey } from './galaxy-look.ts';
import { pictureExtent } from './galaxy-picture.ts';
import { clusterData, type AroundPart } from './galaxy-around.ts';
import { clearTouches, touchPieces } from './galaxy-touches.ts';
import { armUniforms, cloudData, DEFAULT_APPEARANCE, innerOf, lastMeter, METER, meterLight, noiseLayers, noiseVolume, starData, streakWinding, volumeParams, type GalaxyAppearance, type VolumeParams } from './galaxy-content.ts';
import { guessCosts, seedCosts, SLICE_AIM, SLICE_MOST, SliceCosts, sliceRows, sliceUnits, splitTime, type SliceKind } from './galaxy-slices.ts';
import { Card6, doJobs } from './galaxy6-card.ts';
import { packing } from './galaxy-map-pack.ts';
import { LOST_MS } from './galaxy6-marks.ts';
import { type About6, Final6, type FinalAsk6 } from './galaxy6-final.ts';
import { Galaxy6, guessCosts6, type Kind6, type Parts6 } from './galaxy6-ready.ts';
import { SHELF, View6 } from './galaxy6-view.ts';
import { Costs6 } from './galaxy6-view-costs.ts';
import { eyeOfShot } from './galaxy6-view-eye.ts';
import { Small6 } from './galaxy6-small.ts';
import { draws6, finesOf, galaxyLens, look6, plan6Key, plan6Of, small6 } from './galaxy6-view-on.ts';
import { askOlder } from './galaxy6-view-work.ts';

/** How finely a galaxy is prepared: while working, or for a render. */
export type GalaxyDetail = 'work' | 'render';
/** The face-on maps' size (texels across); the steps along each ray; the samples a view takes before it rests. */
export const DETAIL = {
  work: { map: 2048, steps: 40, samples: 40 },
  render: { map: 4096, steps: 96, samples: 160 },
} as const;
/** How long after the last change a view counts as moving (ms): the map's, the Galaxy Studio's at least (D491). */
const MOVING_MS = 140, DESIGN_MOVING_MS = 300, DESIGN_SETTLE_MS = 200;
/** (D3041) A camera straight above a galaxy. */
const ABOVE = { lon: 0, lat: 90, zoom: 0, rotation: 0, projection: 'equirectangular' } as const;
/** (D3051) A galaxy's 2D map that is moved where its ground takes longer than a frame has: for so long (ms) nothing is made beside it (small pictures, the galaxy itself), or what comes in sight would wait behind each slice of that. (A render goes on.) */
export const leaveCard = (ms: number): void => { leftUntil = performance.now() + ms; };
let leftUntil = 0;
/** (D3030) A view of a look before look 6 at rest that gives way to a picture made beside it: asked again after so long (ms). */
const ASIDE_MS = 251;
/**
 * The Galaxy Studio's picture (D491): the draft maps' texels across (painted at once when the shape changes, 0.16 s
 * without a graphics card); the 3D's pixels while moving on a card; the quick picture's most pixels; the 3D's samples
 * before it takes over from the draft, and how long that cross-fade takes (ms).
 */
const DRAFT_MAP = 512, THUMB_MAP = 256, WARM_MAP = 64, LOW_PIXELS = 0.6e6, QUICK_PIXELS = 4.2e6, FADE_AT = 5, FADE_MS = 320;
/** (Look 5, D915) The arms' field's side at most (texels; its arms are smooth at that, read between texels). */
const ARM_FIELD = 1024;
/** The quick picture's sizes while moving (shares of the whole picture's each way), and its time for each picture (ms). */
const QUICK_SCALES = [1, 0.75, 0.6, 0.5, 0.4, 0.3], QUICK_BUDGET = 40;
/** The face-on picture's size (px across, D901), and its rows drawn at a time (each waited for: D900). */
export const FACE_SIZE = 2048;
const FACE_ROWS = 128;
/** The shot of a face-on picture: straight down on the galaxy's middle, `size` px square spanning ±`extent` light-years (north up, as the flat picture). */
export function faceShot(size: number, extent: number): GalaxyShot {
  return { width: size, height: size, eye: [0, 0, 1e7], right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1], focal: 1, centre: [size / 2, size / 2], rot: [1, 0], ortho: [1, 0, 0, size / (2 * extent)] };
}
/** A shot's camera and size, as a key. */
export const shotKey = (s: GalaxyShot): string => `${s.width}x${s.height}|${s.eye.join(',')}|${s.fwd.join(',')}|${s.focal}|${s.rot.join(',')}|${s.ortho.join(',')}`;
/** What the light gathered depends on of a look: all but its brightness and glow, which act on the picture alone (D491). */
export const lightKey = (look: GalaxyAppearance): string => JSON.stringify({ ...look, exposure: 0, glow: 0 });
/** (D3030) What a small picture of a galaxy of a look before look 6 is of. */
const smallKeyOf = (g: GalaxySettings, look: GalaxyAppearance, shot: GalaxyShot): string => ['older', volumeKey(g), JSON.stringify(look), shotKey(shot)].join('|'), never = (): boolean => false;
/** (D3030) What a still's picture is of. */
const stillKey = (g: GalaxySettings, look: GalaxyAppearance, shot: GalaxyShot, alpha: boolean, samples: number): string => [volumeKey(g), JSON.stringify(look), shotKey(shot), alpha, samples].join('|');

/** How much of the working view's resolution is used while resting: on cards fast enough for it, and on slower ones. */
const PACE_LEVELS = [1, 0.72, 0.5, 0.36];
/**
 * A close map (D435): texels across; how much finer than the whole galaxy's it must be to be worth painting; how much
 * further than the part in view it reaches while working (so that a little moving keeps it).
 */
const CLOSE_SIZE = 2048, CLOSE_GAIN = 1.6, CLOSE_ROOM = 1.3;
/** How many single stars a galaxy has (the same while working and in a render, so that both look alike). */
export const STAR_COUNT = 200000;
/**
 * A small copy of each picture gives its glow (worked out small, so that it spreads as far for any size) and its
 * exposure (as a photographer would set it, from its light): its longer side, px, and its samples.
 */
const SMALL_SIZE = 384, SMALL_SAMPLES = 24;

/** A view as the graphics card takes it: the picture's size and its camera, in device pixels. */
export interface GalaxyShot {
  width: number; height: number;
  eye: Vec3; right: Vec3; up: Vec3; fwd: Vec3;
  /** Pixels a radian spans at the middle of the picture; the middle; the picture's turn (cos, sin). */
  focal: number; centre: [number, number]; rot: [number, number];
  /** A flat chart: 1, the point in the middle (x, y), pixels per light-year. Else all 0. */
  ortho: [number, number, number, number];
  /** (D3014) How far off (light-years) what it looks at is. */
  far?: number;
}

/** A view (`k` device pixels to one of the view's) as the graphics card takes it. */
/** (D3014) A film's frames before and after one (how many off it each is), and how many a change of fineness takes: a galaxy of look 6 passes softly from one to the next. */
export interface ShotsAbout { frames: ReadonlyArray<{ shot: GalaxyShot; off: number }>; over: number }
/** Those within half a second of one (`at`: a frame's shot, null where it is this one's own; `loops`: the last frame is followed by the first). None: undefined. */
export function shotsAbout(at: (frame: number) => GalaxyShot | null, i: number, frames: number, fps: number, loops = false): ShotsAbout | undefined {
  const over = Math.max(1, Math.round(fps / 2)), out: Array<{ shot: GalaxyShot; off: number }> = [];
  for (let k = Math.ceil(i - over); k <= i + over; k++) { const off = k - i, j = loops ? ((k % frames) + frames) % frames : k; if (Math.abs(off) < 1e-6 || Math.abs(off) >= over || j < 0 || j > frames - 1) continue; const shot = at(j); if (shot) out.push({ shot, off }); }
  return out.length ? { frames: out, over } : undefined;
}
export function shotOf(view: SpaceView, k = 1): GalaxyShot {
  const r = (view.camera.rotation * Math.PI) / 180, o = ownFrame(view);
  return {
    width: Math.max(1, Math.ceil(view.width * k)), height: Math.max(1, Math.ceil(view.height * k)),
    eye: view.eye ?? [view.target[0], view.target[1], 1e7], right: view.right, up: view.up, fwd: view.forward,
    focal: (view.focal ?? 1) * k, centre: [(o.x + o.w / 2) * k, (o.y + o.h / 2) * k], rot: [Math.cos(r), Math.sin(r)],
    ortho: view.chart ? [1, view.target[0], view.target[1], view.scale * k] : [0, 0, 0, 0],
    ...(view.eye ? { far: Math.hypot(...view.eye.map((v, i) => v - view.target[i])) } : {}),
  };
}

/** The same shot, every length in pixels times `s` (a smaller or larger copy of the same picture). */
export function scaledShot(s: GalaxyShot, f: number): GalaxyShot {
  return {
    ...s, width: Math.max(1, Math.round(s.width * f)), height: Math.max(1, Math.round(s.height * f)),
    focal: s.focal * f, centre: [s.centre[0] * f, s.centre[1] * f], ortho: [s.ortho[0], s.ortho[1], s.ortho[2], s.ortho[3] * f],
  };
}

/** The ray through a point of a shot's picture (px, from the top left), as the shaders make it: where from and which way. */
export function rayAt(s: GalaxyShot, x: number, y: number): { ro: Vec3; rd: Vec3 } {
  const dx = x - s.centre[0], dy = y - s.centre[1];
  const cx = dx * s.rot[0] + dy * s.rot[1], cy = -dx * s.rot[1] + dy * s.rot[0];
  if (s.ortho[0] > 0.5) return { ro: [s.ortho[1] + cx / s.ortho[3], s.ortho[2] - cy / s.ortho[3], 1e6], rd: [0, 0, -1] };
  const a = cx / s.focal, b = cy / s.focal;
  const d: Vec3 = [s.fwd[0] + s.right[0] * a - s.up[0] * b, s.fwd[1] + s.right[1] * a - s.up[1] * b, s.fwd[2] + s.right[2] * a - s.up[2] * b];
  const n = Math.hypot(d[0], d[1], d[2]) || 1;
  return { ro: s.eye, rd: [d[0] / n, d[1] / n, d[2] / n] };
}

/**
 * The part of the disc a shot's tile (x0, y0, w by h px) shows (D435): the square round where its rays cross the disc
 * (within `zd` of the plane and `rMax` of the middle) and the fewest light-years a pixel spans there. Null when the
 * tile shows none of the disc.
 */
export function discFootprint(s: GalaxyShot, x0: number, y0: number, w: number, h: number, zd: number, rMax: number): { x: number; y: number; side: number; foot: number } | null {
  let xa = Infinity, ya = Infinity, xb = -Infinity, yb = -Infinity, foot = Infinity;
  const N = 10;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const { ro, rd } = rayAt(s, x0 + (w * i) / N, y0 + (h * j) / N);
    let t0 = 0, t1 = Infinity;
    if (Math.abs(rd[2]) > 1e-9) { const a = (-zd - ro[2]) / rd[2], b = (zd - ro[2]) / rd[2]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    else if (Math.abs(ro[2]) > zd) continue;
    const A = rd[0] * rd[0] + rd[1] * rd[1], B = ro[0] * rd[0] + ro[1] * rd[1], C = ro[0] * ro[0] + ro[1] * ro[1] - rMax * rMax;
    if (A > 1e-12) { const q = B * B - A * C; if (q < 0) continue; const r = Math.sqrt(q); t0 = Math.max(t0, (-B - r) / A); t1 = Math.min(t1, (-B + r) / A); }
    else if (C > 0) continue;
    if (!(t1 > t0)) continue;
    for (const t of [t0, t1]) {
      const x = ro[0] + rd[0] * t, y = ro[1] + rd[1] * t;
      xa = Math.min(xa, x); xb = Math.max(xb, x); ya = Math.min(ya, y); yb = Math.max(yb, y);
    }
    foot = Math.min(foot, s.ortho[0] > 0.5 ? 1 / s.ortho[3] : t0 / s.focal);
  }
  if (!Number.isFinite(xa)) return null;
  // (The rays sampled miss a little between them.)
  const side = Math.max(xb - xa, yb - ya) * 1.06 + 1;
  return { x: (xa + xb) / 2 - side / 2, y: (ya + yb) / 2 - side / 2, side, foot: Math.max(foot, 0.25) };
}

/**
 * The close map a shot's tile wants (D435): its square and texel, `room` times the part in view; or null when the
 * whole galaxy's map (of texel `whole`) is nearly as fine.
 */
export function closeWanted(s: GalaxyShot, x0: number, y0: number, w: number, h: number, q: VolumeParams, whole: number, room = 1): { rect: [number, number, number]; texel: number } | null {
  const f = discFootprint(s, x0, y0, w, h, q.h[0] * 3, q.rMax);
  if (!f) return null;
  const texel = Math.max(f.foot * 0.75, (f.side * room) / CLOSE_SIZE);
  if (texel * CLOSE_GAIN > whole) return null;
  const side = texel * CLOSE_SIZE, cx = f.x + f.side / 2, cy = f.y + f.side / 2;
  return { rect: [cx - side / 2, cy - side / 2, side], texel };
}

/**
 * A final picture's tiles (D909, the plan's "One final path"): each drawn with this many pixels round it and only its
 * middle kept, so that the single stars (points, which a card drops whole once their middle is outside what it draws)
 * reach across the tiles' joins as across any other pixel.
 */
export const FINAL_GUARD = 8;
/** (D909) A final picture's close maps: their corners and sides on this grid of their texels, so that all their smaller copies line up. */
export const CLOSE_GRID = 128;
/** (D909) A tile whose part of the disc a close map cannot hold is drawn in quarters, down to this many pixels a side. */
export const FINAL_SMALLEST = 32;

/**
 * (D909) The texel of a final picture's close maps (light-years), one for the whole picture: from the finest a pixel spans
 * over its disc, as the working view's close map takes it (three quarters of it), in halvings of the whole galaxy's
 * map's texel `whole`, so that every tile's close map lies on one grid of texels; 0 where the whole map is nearly as
 * fine (no close maps). At most a 64th of the whole map's.
 */
export function finalCloseTexel(s: GalaxyShot, q: VolumeParams, whole: number): number {
  const f = discFootprint(s, 0, 0, s.width, s.height, q.h[0] * 3, q.rMax);
  if (!f) return 0;
  const want = f.foot * 0.75;
  if (want * CLOSE_GAIN > whole) return 0;
  const n = Math.max(1, Math.min(6, Math.round(Math.log2(whole / want))));
  return whole / 2 ** n;
}

/**
 * (D909) The part of the disc a final picture's tile (x0, y0, w by h px) wants a close map for: the square round where
 * its rays cross the disc while a pixel there spans less than 1.45 of the whole map's texels `whole` (beyond, the
 * volume reads the whole map alone: a close map's share is 0 from 1.4). Null where it wants none.
 */
export function closeNeed(s: GalaxyShot, x0: number, y0: number, w: number, h: number, q: VolumeParams, whole: number): { x: number; y: number; side: number } | null {
  const zd = q.h[0] * 3, rMax = q.rMax, ortho = s.ortho[0] > 0.5;
  if (ortho && 1 / s.ortho[3] >= whole * 1.45) return null;
  const tMax = ortho ? Infinity : whole * 1.45 * s.focal;
  let xa = Infinity, ya = Infinity, xb = -Infinity, yb = -Infinity;
  const N = Math.max(10, Math.ceil(Math.max(w, h) / 32));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const { ro, rd } = rayAt(s, x0 + (w * i) / N, y0 + (h * j) / N);
    let t0 = 0, t1 = tMax;
    if (Math.abs(rd[2]) > 1e-9) { const a = (-zd - ro[2]) / rd[2], b = (zd - ro[2]) / rd[2]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    else if (Math.abs(ro[2]) > zd) continue;
    const A = rd[0] * rd[0] + rd[1] * rd[1], B = ro[0] * rd[0] + ro[1] * rd[1], C = ro[0] * ro[0] + ro[1] * ro[1] - rMax * rMax;
    if (A > 1e-12) { const qq = B * B - A * C; if (qq < 0) continue; const r = Math.sqrt(qq); t0 = Math.max(t0, (-B - r) / A); t1 = Math.min(t1, (-B + r) / A); }
    else if (C > 0) continue;
    if (!(t1 > t0)) continue;
    for (const t of [t0, t1]) {
      const x = ro[0] + rd[0] * t, y = ro[1] + rd[1] * t;
      xa = Math.min(xa, x); xb = Math.max(xb, x); ya = Math.min(ya, y); yb = Math.max(yb, y);
    }
  }
  if (!Number.isFinite(xa)) return null;
  // (The rays sampled miss a little between them: one and a half of their gaps more each way.)
  const pad = (Math.max(xb - xa, yb - ya) / N) * 1.5 + 1;
  const side = Math.max(xb - xa, yb - ya) + 2 * pad;
  return { x: (xa + xb) / 2 - side / 2, y: (ya + yb) / 2 - side / 2, side };
}

/**
 * (D909) The close map that holds a tile's part of the disc `need` at texel `texel`: a square on the grid of CLOSE_GRID
 * texels (its corner and side), wide enough that the part needed lies inside where the volume fades a close map in from
 * its edges (6 % of its side), so that two tiles' close maps give the same light at every point they share. Null when
 * it would be more than CLOSE_SIZE texels across.
 */
export function latticeRect(need: { x: number; y: number; side: number }, texel: number): { rect: [number, number, number]; size: number } | null {
  const cell = CLOSE_GRID * texel, edge = 0.0625;
  let n = Math.ceil(need.side / (1 - 2 * edge) / cell) + 1;
  for (; n * CLOSE_GRID <= CLOSE_SIZE; n++) {
    const side = n * cell, inset = side * edge;
    const cx = need.x + need.side / 2, cy = need.y + need.side / 2;
    const x = Math.floor((cx - side / 2) / cell) * cell, y = Math.floor((cy - side / 2) / cell) * cell;
    if (x + inset <= need.x && y + inset <= need.y && x + side - inset >= need.x + need.side && y + side - inset >= need.y + need.side) return { rect: [x, y, side], size: n * CLOSE_GRID };
  }
  return null;
}

/** Whether a close map holds a wanted one: the same part of the disc or more, and nearly as fine. */
const closeHolds = (c: Painted, want: { rect: [number, number, number]; texel: number }): boolean =>
  c.texel <= want.texel * 1.5 && c.rect[0] <= want.rect[0] + want.texel && c.rect[1] <= want.rect[1] + want.texel
  && c.rect[0] + c.rect[2] >= want.rect[0] + want.rect[2] - want.texel && c.rect[1] + c.rect[2] >= want.rect[1] + want.rect[2] - want.texel;

/** What a galaxy's look in three dimensions depends on: its shape (not its star systems). */
export const volumeKey = (g: GalaxySettings): string => galaxyShapeKey(g);
/** (Look 4) What a design's one exposure is kept by: its shape and the amounts of its light (D906). */
const exposureKey = (g: GalaxySettings, look: GalaxyAppearance): string => `${volumeKey(g)}|${look.dust}|${look.young}|${look.gas}|${look.core}`;
/** The seed of a galaxy's clouds and stars (as its flat picture's). */
const seedOf = (g: GalaxySettings): number => noiseSeedOf(g);
/**
 * (Step 12a, D918) The galaxy a design's one exposure is metered from: without its rings, and with its new stars on the
 * arms (or scattered, past Sd) rather than crowded in the middle; (D920) without its little galaxies, its glow round it
 * and how faint it is; (D921) without its strokes; null where it has none of them (metered as it is, as before).
 */
export function meterBase(g: GalaxySettings): GalaxySettings | null {
  const d = g.kind === 'invented' && g.v === 2 ? g.design : undefined;
  if (!d || d.gen.shape < 1) return null;
  const rings = d.parts.some((p) => p.type === 'ring'), burst = (d.dials.where ?? 0.5) < 0.5;
  // (D920: and as an ordinary galaxy without its glow round it and its little galaxies, so that How faint dims it after
  // the meter (a faint galaxy stays faint) and neither a bright glow nor a bright neighbour darkens it.)
  const little = d.parts.some((p) => p.type === 'little'), around = d.dials.faint !== undefined || d.dials.halo !== undefined || d.dials.haloSize !== undefined;
  // (D921: and without its strokes, so that painting never darkens or brightens the whole galaxy.)
  const touched = !!d.touches?.length;
  if (!rings && !burst && !little && !around && !touched) return null;
  const { faint: _f, halo: _h, haloSize: _s, ...dials } = d.dials;
  const { touches: _t, ...rest } = d;
  return { ...g, design: { ...rest, parts: d.parts.filter((p) => p.type !== 'ring' && p.type !== 'little'), dials: burst ? { ...dials, where: 0.5 } : dials } };
}

interface Prog { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }
interface Target { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }
/**
 * A set of targets for taking samples of one picture (or one tile of it): what its light shows, the samples in its mean,
 * and (D900) the sample being taken a slice at a time, the rows' costs as measured for what it shows (ms a row, 0 not
 * yet), when its mean last took a sample in, and how long that sample took from its first slice.
 */
interface Accumulator {
  sample: Target; acc: [Target, Target]; out: Target | null; n: number; cur: number; key: string;
  job: SampleJob | null; rowMs: Float32Array; costKey: string; at: number; took: number;
  /** The shot its latest sample was taken in. */
  shot: GalaxyShot | null;
}
/** What a sample is taken of (D900): what it shows (the accumulator's key), the maps and look, the shot and its tile, the detail, the far galaxies behind, the close map. */
interface SampleSpec { key: string; p: Prepared; look: GalaxyAppearance; shot: GalaxyShot; x0: number; y0: number; detail: GalaxyDetail; background: boolean; close: Painted | null }
/** A sample being taken a slice at a time (D900): its number, the next row of its volume, the stars added so far, when it began, what its slices were expected to cost (ms). */
interface SampleJob extends SampleSpec { i: number; row: number; star: number; began: number; est: number }
/** A part of a slice (D900): its kind, what it was expected to cost (ms), its units (0: none to learn from); the rows of a sample it drew. */
interface SlicePart { kind: SliceKind; est: number; units: number; rows?: { acc: Accumulator; key: string; r0: number; r1: number }; /** (D3011) Look 6's own kind of work, learned in its own book. */ six?: Kind6 }
/**
 * The slices sent to the card in one frame (D900): which frame, when, their expected cost, their parts, the sync object
 * after them, who had one; when the card was seen to have done them (a fine timer looks every few ms).
 */
interface Batch { tick: number; sent: number; spent: number; parts: SlicePart[]; fence: WebGLSync | null; served: Set<string>; done: number; aim: number; /** (D3011) What the page's own frame may have taken of its time. */ page?: number; /** (D3030) A program was used in it for the first time: nobody knows how long that takes. */ first?: boolean; /** (D3030) Look 6's: a sync object before its first draw; when its own work was last seen waiting, first seen begun, last seen under way. */ before?: WebGLSync | null; waited?: number; begun?: number; busy?: number; /** (D3033) It was waited for with all the card had, and still not told of. */ awaited?: boolean; lost?: boolean }
/** A picture's small copy: its samples, its glow, and the exposure its light calls for (read back without waiting). */
interface Small { acc: Accumulator; glow: Target; tmp: Target; key: string; exposure: number; metered: number; fence: WebGLSync | null; pbo: WebGLBuffer | null; pending: string; blurred: number; got: number }

/**
 * A face-on map on the card: the whole galaxy's, or a close one of a square of its disc (D435): its texels across, the
 * square (corner x, y and side, light-years), its texel, and the rows painted so far (then its clouds laid on).
 */
interface Painted { tex: WebGLTexture; fb: WebGLFramebuffer; size: number; rect: [number, number, number]; texel: number; rows: number; clouds: number; done: boolean; touched?: number }
/** A close map, and which galaxy's it is. */
interface CloseMap extends Painted { key: string; id: number }
/**
 * (D909) A final picture being made (the plan's "One final path"): renders, posters and zoomable pictures alike. Its
 * size, its one exposure, and the texel of its close maps (light-years; 0: none).
 */
export interface FinalPass { readonly width: number; readonly height: number; readonly exposure: number; readonly closeTexel: number }
/** (D909) What a final picture holds on the card while it is made: its own maps, its small copy's glow, its close map, its tile's targets. */
interface FinalState extends FinalPass {
  g: GalaxySettings; look: GalaxyAppearance; shot: GalaxyShot; p: Prepared; sm: Small;
  samples: number; alpha: boolean; background: boolean;
  closeMap: CloseMap | null; acc: Accumulator | null;
  turn: () => Promise<void>; check: () => void;
  /** The small copy's samples (fewer for the tests). */
  smallSamples: number;
  /** (D922, step 17b) A film's: one exposure held for every frame (absent: metered), and one grain (absent: the shot's own). */
  heldExposure?: number; grainSeed?: number;
}
/** A galaxy made ready on the card: its maps (painted in strips, then its clouds laid on) and its stars. */
interface Prepared {
  key: string; size: number; tex: WebGLTexture; fb: WebGLFramebuffer; texel: number; rect: [number, number, number];
  model: GalaxyModel; params: VolumeParams; seed: number;
  /** Rows of the maps painted so far; how many of the clouds are laid on (look 1: all at once, then 1); whether the smaller copies are made too. */
  rows: number; clouds: number; done: boolean;
  stars: WebGLVertexArrayObject; starBuf: WebGLBuffer; starCount: number;
  /** The look that draws it (D904 to D906); look 2's clouds (look 3's with its dust) on the card (galaxy-clouds.ts: CLOUD_FLOATS each), how many, and their numbers. */
  look: GalaxyLook; cloud2: { buf: WebGLBuffer; n: number; data: Float32Array } | null;
  /** (Look 5, D915) The arms' field: each strand laid as pieces (galaxy-arms.ts), read by the maps in place of the arms' formula. */
  field: ArmField | null;
  /** (Step 11a, D917) The rings' field (galaxy-ring-light.ts), read beside the arms' by MAP5R_FS; none without rings. */
  rings: ArmField | null;
  /**
   * (Step 16a, D921) The brushes' strokes (galaxy-touches.ts): their pieces for the face-on maps, laid after the clouds
   * (TOUCH5_FS); Tint's map, read by the 3D and the quick picture. None without strokes.
   */
  touch?: { buf: WebGLBuffer; n: number; data: Float32Array } | null;
  tint?: ArmField | null;
}
/** (D921) The least the young light's and dust's factors are on a galaxy with strokes (a smooth galaxy's are none). */
export const TOUCH_FLOOR = 0.02;
/**
 * (D921) Strokes' pieces lifted by the galaxy's own factors on what they paint (star birth and the kind's fades on young
 * light and glowing gas, the kind's on dust: as `body` and `galaxy` set them), so that a stroke paints as bright and as
 * dark on any galaxy as its strength says.
 */
export function touchLift(data: Float32Array, q: VolumeParams): Float32Array {
  const young = 1 / Math.max((q.birth ?? 1) * (q.smooth ? q.smooth.disc : 1), q.touched ?? TOUCH_FLOOR), dust = 1 / Math.max(q.smooth ? q.smooth.dust : 1, q.touched ?? TOUCH_FLOOR);
  if (young === 1 && dust === 1) return data;
  const out = data.slice();
  for (let o = 0; o < out.length; o += CLOUD_FLOATS) { const k = out[o + 5]; out[o + 4] *= k < 2.5 ? young : k < 5.5 ? dust : 1; }
  return out;
}
/** (D921) A galaxy without its strokes: its clouds, dust and single stars are made under its key so, and kept while strokes are painted. */
const untouched = (g: GalaxySettings): GalaxySettings => (g.design?.touches ? { ...g, design: clearTouches(g.design) } : g);
/** (D3030) What the processor's part of a galaxy's maps hangs on: the galaxy without its strokes, its look, how many single stars, the smallest clusters or not. */
const partsKey = (g: GalaxySettings, size: number, stars: number): string => [galaxyLookOf(g), volumeKey(untouched(g)), stars, size >= 1024].join('|');
/**
 * (Look 5, D915) The arms' share of the old disc's light (look 4's 0.35): more where few stars are born (tidy arms are in
 * old stars, L28), less as the pattern grows fleecy (fleecy arms are young light, L28).
 */
export const armsOldLight = (m: StudioModel): number => GLSL.LOOK5.oldArms * (1 - 0.7 * patternOf(m).fleece) * (1 + 0.8 * (1 - cloudShare(m.birth ?? 1) / cloudShare(1)));
/** (Look 5, D915) The arms' field on the card: its texture, its side (texels) and its square (corner x, y and side, ly). */
interface ArmField { tex: WebGLTexture; size: number; rect: [number, number, number] }

/** What the computer test measured on the card (D900; ms, each slice waited for). */
export interface GalaxyCardTimes {
  /** The card, as the browser names it; whether it is drawn by the processor. */
  renderer: string; soft: boolean;
  /** The shot's size and its small copy's (px); the maps' (texels across); the single stars. */
  width: number; height: number; small: [number, number]; map: number; stars: number;
  /** What was left to wait for of the drawing programs' first use (made with the 3D, a cost once a session); a drawing program built anew and used for a few rows. */
  firstUse: number; program: number;
  /** The slices of: the maps of a new shape; a sample of the shot (the first, then with its rows' costs known); the small copy's sample; a 512² tile at render detail. */
  maps: number[];
  /** The first pass of the 3D over the new maps, at a quarter of the size each way (a cost once a shape where the card prepares new maps on first reading). */
  firstPass: number; firstSample: number[]; sample: number[]; smallSample: number[]; render: number[];
  /** The quick picture of the shot, at once. */
  quick: number;
  /** MiB asked for and held. */
  memory: { asked: number; held: number };
  /** Each kind's cost as measured (ms a unit), kept for this card; and as known before the test. */
  units: Record<SliceKind, number>; before: Record<SliceKind, number>;
}
/** What the Galaxy Studio's picture shows (D491). */
export interface DesignFrame {
  canvas: OffscreenCanvas | ImageBitmap;
  /** The 3D's samples gathered (0 while moving); whether the picture rests, sharp. */
  samples: number; done: boolean;
  /** The draft shown while moving and until the 3D is cleaner, and how far the 3D has taken over from it (0 to 1). */
  draft: 'quick' | 'low'; shown: number;
  /** Whether the full maps are painted (else the draft maps); whether the canvas holds a new picture (else as before). */
  full: boolean; fresh: boolean;
  /** (D909) Whether the 3D waits for a final picture being made (the quick picture shown meanwhile). */
  held?: boolean;
}
/** The quick picture's parts: its light, its small copy's (its glow drawn from it), and the exposure that calls for. */
interface QuickParts {
  light: Target | null; small: Target | null; glow: Target | null; tmp: Target | null; exposure: number;
  /** What it shows (the studio's), the shot it was drawn in, whether at rest (full size, with the far galaxies); how many times drawn, and at which the glow was blurred. */
  for: string; shot: GalaxyShot | null; whole: boolean; drawn: number; blurred: number;
}
const quickParts = (): QuickParts => ({ light: null, small: null, glow: null, tmp: null, exposure: 1, for: '', shot: null, whole: false, drawn: 0, blurred: -1 });
/** Waits for the card to finish what it was given (reading one pixel of a float target). */
function waitFor(gl: WebGL2RenderingContext, fb: WebGLFramebuffer): void {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
/** The quick picture's steps along a ray near edge on (D491; the 3D's working view takes 40). */
const QUICK_STEPS = 16;
const thickShares = new WeakMap<VolumeParams, number>();
/**
 * The thick disc's light within the space the 3D's rays cross (it fades out before the top and bottom, D487), as a
 * share of all of it: the quick picture sums its layer through its whole height.
 */
export function thickShare(q: VolumeParams): number {
  let v = thickShares.get(q);
  if (v === undefined) {
    const h = q.thick[1], N = 400;
    v = 0;
    for (let i = 0; i < N; i++) {
      const z = ((i + 0.5) / N) * q.zMax, e = Math.exp((-2 * z) / h);
      const x = Math.min(1, Math.max(0, (z / q.zMax - 0.55) / 0.45)), fade = 1 - x * x * (3 - 2 * x);
      v += ((4 * e) / ((1 + e) * (1 + e)) / (2 * h)) * fade * (q.zMax / N) * 2;
    }
    thickShares.set(q, v);
  }
  return v;
}

/**
 * How many of look 2's clouds from `first` fit a slice of about `budget` texels of a map (the square `rect`, `size`
 * texels across), as the card draws them: each its quad (at least 3 texels each way) where it meets the map, a little
 * (its corners) where it does not (D904).
 */
export function cloudSlice(data: Float32Array, first: number, rect: readonly [number, number, number], size: number, budget: number): { n: number; texels: number } {
  const total = data.length / CLOUD_FLOATS, texel = rect[2] / size;
  let n = 0, texels = 0;
  for (let i = first; i < total; i++) {
    const o = i * CLOUD_FLOATS, ra = Math.max(data[o + 2] * 2.2, texel * 1.5), rb = Math.max(data[o + 3] * 2.2, texel * 1.5);
    // (Its quad's reach, whichever way it is turned.)
    const reach = Math.max(ra, rb), x = data[o], y = data[o + 1];
    const meets = x + reach > rect[0] && x - reach < rect[0] + rect[2] && y + reach > rect[1] && y - reach < rect[1] + rect[2];
    const t = meets ? Math.min(size * size, Math.max(9, (4 * ra * rb) / (texel * texel))) : 0.05;
    if (n > 0 && texels + t > budget) break;
    texels += t;
    n++;
  }
  return { n, texels };
}

/** (Look 4, D906) The sky's cells as cones round their middles (galaxy-camera.ts). */
const FRONT_CONES = frontCellCones();

const halton = (i: number, b: number): number => {
  let f = 1, r = 0;
  for (let n = i; n > 0; n = Math.floor(n / b)) { f /= b; r += f * (n % b); }
  return r;
};

export class GalaxyVolume {
  readonly canvas: OffscreenCanvas;
  /** Whether the card is drawn by the processor (no graphics card: D491). */
  readonly soft: boolean; private apart: boolean;
  /** The card's name, as the browser gives it (D900: the computer test's costs are kept for it). */
  readonly renderer: string;
  private gl: WebGL2RenderingContext;
  /** (D3030: these are the looks before's, there from the first galaxy of theirs on: `before`.) */
  private prog!: Record<'map' | 'cloud' | 'volume' | 'stars' | 'accum' | 'down' | 'blur' | 'display', Prog>;
  private noise!: WebGLTexture;
  private empty: WebGLVertexArrayObject;
  private cloudVao!: WebGLVertexArrayObject;
  private cloudBuf!: WebGLBuffer;
  private prepared: Prepared | null = null;
  /**
   * Close maps (D435): the working view's (the one in use, and the next being painted), a still's. A final picture's are
   * its own (D909), as are its maps, so that no view takes them from it.
   */
  private closes: { work: CloseMap | null; next: CloseMap | null; still: CloseMap | null } = { work: null, next: null, still: null };
  /** (D909) The final pictures being made: while any is, the working view and the studio's 3D wait. */
  private finals = new Set<FinalState | Final6>();
  private closeIds = 0;
  private aniso: { key: number; most: number } | null;
  private lost = false;
  /**
   * The working view: what it shows, when that last changed, its samples (at rest and moving), its small copy; how long
   * its resting samples take (ms, from their first slice: D900) and how many running were slow; its level of pixels.
   */
  private work: { key: string; changed: number; accs: Accumulator[]; small: Small | null; pace: number; slow: number; level: number } = { key: '', changed: 0, accs: [], small: null, pace: 0, slow: 0, level: 0 };
  /** Rows of the maps painted in one go by the computer test's timing (D900: else as many as fit a slice). */
  private stripRows = 128;
  /** What each kind of work costs on this card (D900), learned as its slices land. */
  readonly costs: SliceCosts;
  /** (D3011) Look 6's galaxies: their making and their pictures, in these slices; what their kinds of work cost here. */
  private six: View6 | null = null;
  private costs6: Costs6<Kind6>;
  /** After a frame of the working view: nothing new to show for so long (ms; 0: ask again at once). */
  later = 0;
  /** (Tests) How look 6's galaxy stands. */
  get look6State(): (View6['state'] & { costs: Record<string, number>; slices: Costs6<Kind6>['lately']; batch: string }) | null { const s = this.six?.state, b = this.batch; return s ? { ...s, costs: this.costs6.book, slices: this.costs6.lately, batch: b ? `tick ${b.tick} of ${this.tick}, ${b.parts.length} parts, ${b.fence ? 'fenced' : 'no fence'}, ${b.done ? 'done' : 'under way'}, sent ${Math.round(performance.now() - b.sent)} ms ago; frame ${Math.round(performance.now() - this.frameAt)} ms ago; finals ${this.finals.size}; small ${this.smalls?.asked ?? 0}; ${this.ok ? 'ok' : 'LOST'}` : 'none' } : null; }
  /** The frame (D900): each call of the working view, the studio's picture or a render's turn is one; the slices sent in it are one batch. */
  private tick = 0;
  /** The slices sent and not known to be done (D900). */
  private batch: Batch | null = null;
  /** (D3030) The batch before it, still being drawn while the last one waits behind it (look 6 at rest); when the card was last seen to end one. */
  private under: Batch | null = null; private ended = 0;
  /** Who asked for a slice lately and when (D900): they share a frame's slices. */
  private wanting = new Map<string, number>();
  /** How long the card took for the slices lately, as seen (ms, a frame's wait included: D900), for the tests. */
  readonly sliceTimes: number[] = [];
  /** When each of them was learned (ms, the page's clock), for the tests: how busy the card was kept. */
  readonly sliceEnds: number[] = [];

  /** `apart` (D3030): one of its own, for the computer test to time a galaxy on: it neither fetches nor lays anything on this computer; `over`: it is let go of. */
  constructor(apart = false) {
    this.apart = apart; this.canvas = new OffscreenCanvas(1, 1);
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 is not available');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('float targets are not available');
    gl.getExtension('OES_texture_float_linear');
    // (Maps read at a slant: sharp across the way the ray goes, smooth along it, D435. Not where the card is drawn by
    // the processor, for which it is many times slower.)
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    // (Drawn by the processor, D491: the Galaxy Studio shows the quick picture while things move.)
    this.soft = /swiftshader|llvmpipe|software/i.test(renderer);
    this.aniso = aniso && !this.soft ? { key: aniso.TEXTURE_MAX_ANISOTROPY_EXT, most: Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) } : null;
    // (The costs this card's computer test measured, if it ran on this card: D900; else a cautious guess.)
    this.renderer = renderer;
    this.costs = new SliceCosts(seedCosts(renderer) ?? guessCosts(this.soft));
    this.costs6 = new Costs6(guessCosts6(this.soft), !this.soft);
    this.gl = gl;
    this.canvas.addEventListener?.('webglcontextlost', () => { this.lost = true; });
    this.empty = gl.createVertexArray()!;
  }

  /** (D3030) What the looks before look 6 are drawn with, made when the first galaxy of theirs is to be: a map of a new galaxy waited for all of it, and had none of it. */
  private before(): void {
    const gl = this.gl, make = (vs: string, fs: string, name: string): Prog => this.program(vs, fs, name);
    this.prog = {
      map: make(GLSL.FULLSCREEN_VS, GLSL.MAP_FS, 'map'),
      cloud: make(GLSL.CLOUD_VS, GLSL.CLOUD_FS, 'cloud'),
      volume: make(GLSL.FULLSCREEN_VS, GLSL.VOLUME_FS, 'volume'),
      stars: make(GLSL.STARS_VS, GLSL.STARS_FS, 'stars'),
      accum: make(GLSL.FULLSCREEN_VS, GLSL.ACCUM_FS, 'accum'),
      down: make(GLSL.FULLSCREEN_VS, GLSL.DOWN_FS, 'down'),
      blur: make(GLSL.FULLSCREEN_VS, GLSL.BLUR_FS, 'blur'),
      display: make(GLSL.FULLSCREEN_VS, GLSL.DISPLAY_FS, 'display'),
    };
    // The block of noise that makes the dust clumpy (tiling in every direction).
    const N = 64;
    this.noise = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, this.noise);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, N, N, N, 0, gl.RG, gl.UNSIGNED_BYTE, this.block?.row === N ? this.block.of.out : noiseVolume(N, 5)); this.block = null;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
    // The clouds: a quad drawn once for each.
    this.cloudVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.cloudVao);
    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const cp = this.prog.cloud.p;
    const aCorner = gl.getAttribLocation(cp, 'a_corner');
    gl.enableVertexAttribArray(aCorner);
    gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 8, 0);
    this.cloudBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudBuf);
    const aCloud = gl.getAttribLocation(cp, 'a_cloud'), aMore = gl.getAttribLocation(cp, 'a_more');
    gl.enableVertexAttribArray(aCloud);
    gl.vertexAttribPointer(aCloud, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribDivisor(aCloud, 1);
    gl.enableVertexAttribArray(aMore);
    gl.vertexAttribPointer(aMore, 2, gl.FLOAT, false, 24, 16);
    gl.vertexAttribDivisor(aMore, 1);
    gl.bindVertexArray(null);
    this.warm();
  }

  /**
   * Each drawing program used once, on a tiny galaxy, when it is made (D900): a card prepares a program the first
   * time it is used (1.6 s in the test browser, measured), which would otherwise be taken for the cost of the first
   * slices and make the next ones far too small. Sent without waiting for it; no slice is sent before it is done, and
   * nothing is learned from it.
   */
  private warm(): void { this.warmWith({ kind: 'invented', seed: 1, systems: 0, arms: 2, pitch: 14, radiusLy: 50000, bar: true }); }
  /** The warming of `warm`, on a tiny galaxy of a look (look 2's programs are warmed on one of theirs, D904). */
  private warmWith(g: GalaxySettings): void {
    if (this.cold.held) { this.cold.of.push(g); return; }
    const t0 = performance.now(); for (const _ of this.warming(g)) { /* (all of it at once) */ } this.warmed(t0);
  }
  /** (D3030) The same part by part, each with programs that are used the first time. */
  private *warming(g: GalaxySettings): Generator<void> {
    const gl = this.gl;
    const p = this.makePrepared(g, WARM_MAP, WARM_MAP);
    if (!p) return;
    // (A tiny flat chart: measured, larger maps or a larger picture seen at a slant changed nothing.)
    const E = p.params.E;
    const shot: GalaxyShot = { width: 16, height: 16, eye: [0, 0, 1e7], right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1], focal: 1, centre: [8, 8], rot: [1, 0], ortho: [1, 0, 0, 16 / (2 * E)] };
    const a = this.accumulator(16, 16, true), glow = this.target(16, 16, gl.RGBA16F, gl.LINEAR), tmp = this.target(16, 16, gl.RGBA16F, gl.LINEAR);
    a.key = 'warm';
    while (!p.done) { this.paintParts(p, p, 1e9); yield; }
    const j: SampleJob = { key: 'warm', p, look: DEFAULT_APPEARANCE, shot, x0: 0, y0: 0, detail: 'work', background: true, close: null, i: 1, row: 0, star: 0, began: 0, est: 0 };
    while (!this.sampleParts(a, j, 1e9).done) { /* (all at once) */ }
    yield;
    this.drawQuick(p, DEFAULT_APPEARANCE, shot, a.sample, true, null);
    yield;
    this.blurGlow(this.mean(a), glow, tmp);
    yield;
    this.display(this.mean(a), glow, DEFAULT_APPEARANCE, 1, shot, 0, 0, false, a.out!.fb, 7, GRAIN, { p, sky: true });
    this.freePrepared(p); this.freeAccumulator(a); this.free(glow); this.free(tmp);
  }
  /** What was drawn so (from when) is not waited for, and nothing is learned from it. */
  private warmed(t0: number): void {
    const gl = this.gl;
    for (const b of [this.under, this.batch]) { if (b?.fence) gl.deleteSync(b.fence); if (b?.before) gl.deleteSync(b.before); }
    this.under = null; this.batch = { tick: -1, sent: t0, spent: 0, parts: [], fence: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), served: new Set(), done: 0, aim: 0 };
    gl.flush();
    this.watch();
  }
  /**
   * (D3030) Whether the card has what this galaxy of a look before look 6 is drawn with; else the next step of making it, nothing waited for: its programs begun all at once, asked for when they are there; then the
   * tiny galaxies of `warm`, part by part, each part once the card has done the last (they call for programs of their own). Made where they were first asked for, all at once, they held the page for seconds.
   */
  private older(g: GalaxySettings): boolean {
    const shape = volumeKey(g), cold = this.cold; if (this.olderFor === shape || !this.ok) return true;
    if (!this.prog && this.block?.row !== 64) { const b = (this.block ??= { of: noiseLayers(64, 5), row: 0 }), t0 = performance.now(); while (b.row < 64 && performance.now() - t0 < 12) b.of.layer(b.row++); }
    const left = [g, ...cold.of].map((x) => this.wanted(x)).find((l) => l.length);
    if (left) {
      // (all of them there before the first is asked for: the card answers nothing while it is at another)
      const there = left.flatMap(([list]) => list.map(([vs, fs]) => this.ahead(vs, fs))).every(Boolean), [, go, first] = left[0]; if ((first && this.block?.row !== 64) || !there || !this.landed()) return false;
      cold.held = true; try { go(); } catch (e) { if (!first) throw e; console.warn('The galaxies of before cannot be drawn on this card:', e); this.lost = true; } finally { cold.held = false; }
      return false;
    }
    if (!this.landed()) return false;
    if (!cold.of.length) { this.olderFor = shape; return true; }
    if (!cold.now && !this.partsThere(cold.of[0], WARM_MAP, WARM_MAP)) return false;
    const t0 = performance.now(); if ((cold.now ??= this.warming(cold.of[0])).next().done) { cold.of.shift(); cold.now = null; } this.warmed(t0); return false;
  }
  /** (D3030) The programs this galaxy asks for that are not made yet, group by group (the first: of every look), and what makes them. */
  private wanted(g: GalaxySettings): Array<[Array<[string, string]>, () => unknown, boolean]> {
    const look = galaxyLookOf(g), model = drawnModel(g) as StudioModel, q = volumeParams(model, DEFAULT_APPEARANCE, look), five = look >= 5, rag = five && !!model.ragged, rings = five && !!model.rings?.length, F = GLSL.FULLSCREEN_VS, G = GLSL;
    const all: Array<[boolean, unknown, Array<[string, string]>, () => unknown]> = [
      [true, this.prog, [[F, G.MAP_FS], [G.CLOUD_VS, G.CLOUD_FS], [F, G.VOLUME_FS], [G.STARS_VS, G.STARS_FS], [F, G.ACCUM_FS], [F, G.DOWN_FS], [F, G.BLUR_FS], [F, G.DISPLAY_FS]], () => this.before()],
      [look < 2, this.extra, [[F, G.QUICK_FS], [F, G.COPY_FS]], () => this.extras()],
      [look >= 3, this.look3, [[F, G.MAP3_FS], [G.CLOUD3_VS, G.CLOUD3_FS]], () => this.three()],
      [look === 2 || look === 3, this.look2, [[F, G.MAP2_FS], [G.CLOUD2_VS, G.CLOUD2_FS], [F, G.VOLUME2_FS], [F, G.QUICK2_FS]], () => this.two()],
      [look >= 4, this.look4, [[F, G.VOLUME4_FS], [F, G.QUICK4_FS], [G.STARS4_VS, G.STARS_FS], [G.FRONT_VS, G.FRONT_FS], [F, G.DISPLAY4_FS]], () => this.four()],
      [look >= 4 && !!q.smooth, this.look4s, [[F, G.VOLUME4S_FS], [F, G.QUICK4S_FS]], () => this.fourSmooth()],
      [five, this.look5, [[F, G.MAP5_FS], [G.CLOUD5_VS, G.CLOUD5_FS], [G.ARMS5_VS, G.ARMS5_FS]], () => this.five()],
      [!!q.side, q.smooth ? this.look5ws : this.look5w, q.smooth ? [[F, G.VOLUME5WS_FS], [F, G.QUICK5WS_FS]] : [[F, G.VOLUME5W_FS], [F, G.QUICK5W_FS]], () => this.fiveSide(!!q.smooth)],
      [!!q.side, this.stars5w, [[G.STARS5W_VS, G.STARS_FS]], () => this.fiveSideStars()],
      [rings && !rag, this.look5r, [[F, G.MAP5R_FS]], () => this.fiveRings()],
      [rag, rings ? this.look5gr : this.look5g, [[F, rings ? G.MAP5GR_FS : G.MAP5G_FS]], () => this.fiveRagged(rings)],
      [five && !!model.touches?.length, this.touch5, [[G.CLOUD5_VS, G.TOUCH5_FS]], () => this.touchKit()],
    ];
    return all.flatMap(([on, made, list, go], i): Array<[Array<[string, string]>, () => unknown, boolean]> => (on && !made ? [[list, go, !i]] : []));
  }
  /** (D3030) The galaxy whose programs were last found to be there; the tiny galaxies still to be drawn once (`held`: they are laid by here), the one under way; the block of noise, worked out layer by layer. */
  private olderFor = ''; private cold: { of: GalaxySettings[]; now: Generator<void> | null; held: boolean } = { of: [], now: null, held: false }; private block: { of: ReturnType<typeof noiseLayers>; row: number } | null = null;
  /** (D3030) Programs begun and not asked for yet; whether this one is ready (where the browser cannot tell: at once). */
  private early = new Map<string, { p: WebGLProgram; parts: WebGLShader[] }>(); private beside: { COMPLETION_STATUS_KHR: number } | null | undefined;
  private ahead(vs: string, fs: string): boolean {
    const gl = this.gl, key = vs + fs; let e = this.early.get(key);
    if (!e) {
      const p = gl.createProgram()!; e = { p, parts: ([[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const).map(([type, src]) => { const x = gl.createShader(type)!; gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(p, x); return x; }) };
      gl.linkProgram(p); this.early.set(key, e);
    }
    this.beside ??= gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    return !this.beside || gl.isContextLost() || !!gl.getProgramParameter(e.p, this.beside.COMPLETION_STATUS_KHR);
  }
  /** A program of the card's, from its two shaders (an error says which failed). */
  private program(vs: string, fs: string, name: string): Prog {
    const gl = this.gl, had = this.early.get(vs + fs);
    const shader = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(`galaxy ${name} shader: ${gl.getShaderInfoLog(sh)}`);
      return sh;
    };
    // (D3030: begun ahead, if it was; one that failed is made again here, for the error to say where)
    this.early.delete(vs + fs); const good = !!had && !!gl.getProgramParameter(had.p, gl.LINK_STATUS), p = good ? had.p : gl.createProgram()!;
    if (!good) {
      gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`galaxy ${name} program: ${gl.getProgramInfoLog(p)}`);
    }
    const locs = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n) => { if (!locs.has(n)) locs.set(n, gl.getUniformLocation(p, n)); return locs.get(n)!; } };
  }
  /** The quick picture's program and the one laying a picture over another (D491), made when first wanted. */
  private extra: { quick: Prog; copy: Prog } | null = null;
  private extras(): { quick: Prog; copy: Prog } {
    return this.extra ??= { quick: this.program(GLSL.FULLSCREEN_VS, GLSL.QUICK_FS, 'quick'), copy: this.program(GLSL.FULLSCREEN_VS, GLSL.COPY_FS, 'copy') };
  }

  /** Whether the card can still draw (it can lose its context, for instance when the computer sleeps or the card resets). */
  get ok(): boolean { return !this.lost && !this.gl.isContextLost(); }
  /** Loses the card's context on purpose (D900: the tests of what a reset does). */
  loseForTest(): boolean {
    const ext = this.gl.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    this.lost = true;
    return true;
  }

  private target(w: number, h: number, format: number, filter: number): Target {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('galaxy target incomplete');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, w, h };
  }
  private free(t: Target | null): void {
    if (!t) return;
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fb);
  }
  private accumulator(w: number, h: number, out: boolean): Accumulator {
    const gl = this.gl;
    return {
      sample: this.target(w, h, gl.RGBA16F, gl.NEAREST),
      acc: [this.target(w, h, gl.RGBA32F, gl.NEAREST), this.target(w, h, gl.RGBA32F, gl.NEAREST)],
      out: out ? this.target(w, h, gl.RGBA8, gl.NEAREST) : null,
      n: 0, cur: 0, key: '', job: null, rowMs: new Float32Array(h), costKey: '', at: 0, took: 0, shot: null,
    };
  }
  private freeAccumulator(a: Accumulator | null): void {
    if (!a) return;
    this.free(a.sample); this.free(a.acc[0]); this.free(a.acc[1]); this.free(a.out);
  }
  /** The mean of an accumulator's samples so far. */
  private mean(a: Accumulator): Target { return a.acc[a.cur]; }

  /**
   * The time (ms) `who` may give the card now for a slice of its work (D900; 0: not now). Not while the card is still
   * drawing an earlier frame's slices; then, within this frame, those who asked lately and have had none in it share
   * what is left of a slice's aim, in the order they ask. The aim is SLICE_AIM, up to SLICE_MOST where frames come
   * further apart (a page busy drawing much else: the card would wait idle between short slices).
   */
  private allow(who: string, now = performance.now(), six = false): number {
    if (performance.now() < leftUntil && who !== 'final' && who !== 'render') return 0;
    let b = this.batch, aim = SLICE_AIM;
    if (b && b.tick !== this.tick) {
      if (!this.landed(now)) {
        // (D3030) Look 6 at rest: a second batch waits behind the one being drawn, or the card stood idle after each until the page had seen it (a seventh of all the time). Each is a good half as long: together no longer than one was.
        const last = this.batch; if (!six || !last || this.under || !last.fence || last.first || !last.parts.every((p) => p.six) || !this.six?.still) { this.wanting.set(who, now); return 0; }
        this.under = last;
      }
      b = null;
    }
    if (six && this.six?.still) aim *= 0.6;
    if (!b) {
      const gap = now - this.opened;
      this.opened = now;
      b = this.batch = { tick: this.tick, sent: now, spent: 0, parts: [], fence: null, served: new Set(), done: 0, aim: Math.max(aim, Math.min(SLICE_MOST * 0.8, gap * 0.6)) };
      if (six) b.before = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    }
    const left = b.aim - b.spent;
    if (b.parts.length && left < SLICE_AIM * 0.15) { this.wanting.set(who, now); return 0; }
    let others = 0;
    for (const [w, t] of this.wanting) if (w !== who && now - t < 400 && !b.served.has(w)) others++;
    b.served.add(who);
    this.wanting.delete(who);
    return left / (1 + others);
  }
  /** When the last batch of slices began (D900). */
  private opened = 0;
  /** Slices sent (D900, after their draws): parts of this frame's batch, and a sync object after them, to know when they are done. */
  private sent(parts: SlicePart[]): void {
    const b = this.batch, gl = this.gl;
    if (!b || !parts.length) return;
    for (const part of parts) { b.spent += part.est; b.parts.push(part); }
    const firsts = this.six?.card.firsts ?? 0; if (firsts !== this.firsts) { this.firsts = firsts; b.first = true; }
    if (b.fence) gl.deleteSync(b.fence);
    b.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    this.watch();
    if (!this.under && !this.behind && parts[0].six && this.six?.still) this.behind = setTimeout(() => { this.behind = 0; if (!this.under) this.pumpOn(); }, 0) as unknown as number;
  }
  /** (D3030) How many programs look 6 had used by then. */
  private firsts = 0;
  /** (D3030) The next batch about to be sent behind the one just sent. */
  private behind = 0;
  /**
   * Looks every few ms whether the card has done the slices sent (D900), to time them closely: a frame's wait would
   * make a fast card's slices look several times as costly as they are, and the next ones needlessly small.
   */
  private watch(): void {
    if (this.watching || typeof setTimeout === 'undefined') return;
    const look = (): void => {
      this.watching = 0;
      const b = this.under && !this.under.done ? this.under : this.batch, gl = this.gl;
      if (!b || !b.fence || b.done || !this.ok) return;
      if (this.asked(b, performance.now()) === gl.TIMEOUT_EXPIRED) { this.watching = setTimeout(look, 2) as unknown as number; return; }
      b.done = performance.now(); b.page = this.pageIn(b.sent);
      this.pumpOn(); this.watch();
    };
    this.watching = setTimeout(look, 2) as unknown as number;
  }
  private watching = 0;
  /**
   * The work at rest that goes on between frames (D900): each piece the latest frame asked a slice for, with its own
   * check that it is still wanted. Once the card has done the last slice, the next is sent at once: waiting for the
   * next frame left the card idle (measured: the studio sharp in 110–128 s without a graphics card, 47 s before slices).
   */
  private pumps = new Map<string, () => void>();
  /** When the latest frame came (pumps stop a moment after the last: a view no longer drawn). */
  private frameAt = 0; private glanced = 0;
  /** A frame of the working view or the studio's picture (D900): a new batch of slices; the pumps are its to set. */
  private frame(now: number): void { this.tick++; this.pumps.clear(); this.frameGap = now - this.frameAt; this.frameAt = now; }
  /** How far that frame came after the one before. */
  private frameGap = 0;
  /** How much of a slice's time may be the page's own (D3011): a frame came while it ran, or just before (0: none did). (At most a slice's most: a slice longer than that and its aim is too long whoever took it.) */
  private pageIn(sent: number): number { return this.frameAt > sent - 60 ? Math.min(1.3 * this.frameGap, SLICE_MOST) : 0; }
  /** A piece of work at rest to go on with between frames (not a render's: it keeps its own count). */
  private pump(who: string, f: () => void): void { if (who !== 'render') this.pumps.set(who, f); }
  private pumpOn(): void {
    if (!this.pumps.size || !this.ok || performance.now() - Math.max(this.frameAt, this.glanced) > 300) return;
    this.tick++;
    for (const f of [...this.pumps.values()]) f();
  }
  /** Whether a galaxy's maps and close map are still those on the card (a pump's work is dropped if not). */
  private live(p: Prepared, close: Painted | null = null): boolean {
    return (p === this.prepared || p === this.studio.draftMaps) && (!close || close === this.closes.work);
  }
  /**
   * Whether the card has finished the slices sent (D900): asked without waiting (the browser answers between tasks),
   * and what they cost learned once it has.
   */
  private landed(now = performance.now()): boolean {
    if (this.under) { if (!this.drawn(this.under, now)) return false; this.under = null; }
    if (this.batch) { if (!this.drawn(this.batch, now)) return false; this.batch = null; }
    return true;
  }
  /** Whether this batch is; and what it cost (from when it was sent, or from the end of the one it waited behind; look 6: from when it was last seen waiting). */
  private drawn(b: Batch, now: number): boolean {
    const gl = this.gl;
    if (!b.fence) { if (b.before) gl.deleteSync(b.before); b.before = null; return true; }
    const st = b.lost ? gl.WAIT_FAILED : b.done ? gl.ALREADY_SIGNALED : this.asked(b, now);
    if (st === gl.TIMEOUT_EXPIRED) return false;
    const end = b.done || now, own = b.begun !== undefined, from = Math.max(b.sent, own ? b.waited ?? 0 : Math.min(this.ended, end)), next = this.batch;
    gl.deleteSync(b.fence); this.ended = end;
    // (what is behind it had not begun while this one was seen under way)
    if (next && next !== b) next.waited = Math.max(next.waited ?? 0, b.busy ?? b.waited ?? 0);
    if (st !== gl.WAIT_FAILED) this.learn(b.parts, end - from, b.page ?? this.pageIn(b.sent), own ? Math.max(0, (b.busy ?? 0) - b.begun!) : undefined);
    return true;
  }
  /** The state of a batch's sync object; (D3030) noted: when its own work was last seen waiting for its turn, first seen begun, and last seen under way. */
  private asked(b: Batch, now: number): number {
    const gl = this.gl, late = now - b.sent > LOST_MS;
    if (b.before) {
      if (gl.clientWaitSync(b.before, 0, 0) === gl.TIMEOUT_EXPIRED && !late) { b.waited = now; return gl.TIMEOUT_EXPIRED; }
      gl.deleteSync(b.before); b.before = null; b.begun = now;
    }
    const st = gl.clientWaitSync(b.fence!, 0, 0); if (st !== gl.TIMEOUT_EXPIRED) return st; b.busy = now;
    // (D3033) So late a mark may be lost (galaxy6-marks.ts), and the galaxy's work stood still for good. All the card has is waited for once; one that is still not told of then is, and nothing is learned from it.
    if (late) { if (b.awaited) { b.lost = true; return gl.WAIT_FAILED; } b.awaited = true; gl.finish(); }
    return st;
  }
  /**
   * What slices of these parts took (ms): each part's share by what it was expected to cost (D900). A part small both
   * ways (expected and found under a quarter of a slice: a sample's last rows, a tiny draw) teaches nothing, its time
   * being mostly the slice's own.
   */
  private learn(parts: SlicePart[], ms: number, page = 0, seen?: number): void {
    if (!parts.length) return;
    this.sliceTimes.push(ms);
    this.sliceEnds.push(performance.now());
    if (this.sliceTimes.length > 400) { this.sliceTimes.shift(); this.sliceEnds.shift(); }
    if (parts[0].six) { this.costs6.learn(parts.map((p) => ({ kind: p.six!, est: p.est, units: p.units })), ms, page, seen); return; }
    const shares = splitTime(ms, parts);
    parts.forEach((part, i) => {
      if (part.est < SLICE_AIM / 4 && shares[i] < SLICE_AIM / 4) return;
      this.costs.learn(part.kind, shares[i], part.units);
      const r = part.rows;
      if (r && r.acc.costKey === r.key) r.acc.rowMs.fill(shares[i] / (r.r1 - r.r0), r.r0, r.r1);
    });
  }

  /**
   * Makes a galaxy ready on the card: true once it is. `size`: its maps' texels across (a larger one made before serves
   * too). `who`: painted a slice at a time, in the time given to it (D900); null: at once (each slice waited for).
   */
  private prepare(g: GalaxySettings, size: number, who: string | null): Prepared | null {
    const key = volumeKey(g);
    let p = this.prepared;
    // (D3030: in slices, the processor's part first, by a worker)
    if (who && !(p && p.key === key && p.size >= size) && !this.partsThere(g, size, STAR_COUNT)) return null;
    if (p && (p.key !== key || p.size < size)) {
      // (Another galaxy, or finer maps wanted: the card holds one galaxy's at a time.)
      this.freePrepared(p);
      // (Close maps are of one galaxy too: D435.)
      if (p.key !== key) this.freeCloses();
      p = this.prepared = null;
    }
    if (!p) {
      p = this.prepared = this.makePrepared(g, size, STAR_COUNT);
      if (!p) return null;
    }
    if (p.done) return p;
    if (who) {
      this.paintSlice(p, p, who);
      const q = p;
      this.pump(who, () => { if (this.prepared === q && !q.done) this.paintSlice(q, q, who); });
    } else this.paintAll(p, p);
    return p.done ? p : null;
  }

  /** A galaxy's maps on the card, to paint (`size` texels across), and its single stars (`stars` of them; none: 0). */
  private makePrepared(g: GalaxySettings, size: number, stars: number): Prepared | null {
    if (!this.prog) try { this.before(); } catch (e) { console.warn('The galaxies of before cannot be drawn on this card:', e); this.lost = true; }
    if (this.lost) return null;
    const gl = this.gl, key = volumeKey(g);
    const look = galaxyLookOf(g), model = drawnModel(g), seed = seedOf(g), params0 = volumeParams(model, DEFAULT_APPEARANCE, look);
    // (D921: with strokes, the young light's and dust's factors at least TOUCH_FLOOR, so that strokes on a smooth galaxy are seen.)
    const params: VolumeParams = look >= 5 && (model as StudioModel).touches?.length ? { ...params0, touched: TOUCH_FLOOR } : params0;
    // (Look 4's programs, made and used once before anything of this galaxy's is bound: making them draws a tiny galaxy, D906.)
    if (look >= 4) this.four();
    // (D919: likewise the side view's.)
    if (params.side) { this.fiveSide(!!params.smooth); this.fiveSideStars(); }
    const levels = Math.floor(Math.log2(size)) + 1;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA16F, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.key, this.aniso.most);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // The single stars.
    // (D920: the star clusters round it after them, where the design keeps any: their light their own, not the disc's.)
    const around = look >= 5 ? (model as { around?: AroundPart }).around : undefined, nClusters = stars > 0 && around ? Math.round(around.clusters) : 0;
    // (D921: the galaxy's own clouds, dust and single stars made under its key without its strokes, so that a stroke more
    // makes only its own pieces.)
    const touches = look >= 5 ? (model as StudioModel).touches : undefined, baseKey = touches?.length ? volumeKey(untouched(g)) : key;
    const given = this.parts.get(partsKey(g, size, stars)), starsOnly = stars > 0 ? (given?.stars.length ? given.stars : this.starsMadeOf(baseKey, model, seed, stars)) : new Float32Array(6);
    const data = nClusters > 0 ? (() => {
      const c = clusterData(nClusters, model.radiusLy / 1.2, around!.haloSize, seed), f = params.faint ? params.faint[0] : 1;
      for (let i = 0; i < nClusters; i++) for (let k = 3; k < 6; k++) c[i * 6 + k] /= f;
      const all = new Float32Array(starsOnly.length + c.length); all.set(starsOnly); all.set(c, starsOnly.length); return all;
    })() : starsOnly;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const starBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    // (Look 4's single stars are dimmed by its own dust: their program's places, D906.)
    // (D919: the side view's, which lift them with the bent plane.)
    const sp = (params.side ? this.fiveSideStars() : look >= 4 ? this.four().stars : this.prog.stars).p, aPos = gl.getAttribLocation(sp, 'a_pos'), aCol = gl.getAttribLocation(sp, 'a_col');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 24, 12);
    gl.bindVertexArray(null);
    // Look 2's clouds (D904), look 3's with the dust they place (D905): made once for the galaxy, the same for its whole
    // maps and its close ones.
    let cloud2: Prepared['cloud2'] = null;
    if (look >= 2) {
      // (Look 4 draws with its own 3D and quick picture: look 2's are not needed, D906.)
      if (look <= 3) this.two();
      if (look >= 3 && look <= 4) this.three();
      if (look >= 5) this.five();
      // (Maps too coarse for the smallest clusters, the studio's draft ones, without them: their light in their groups.
      // Look 5's laid along its strands, D915.)
      const data = given?.clouds ?? (look >= 5 ? cloudsAndDust5Of(baseKey, model as StudioModel, seed, size >= 1024) : look >= 3 ? cloudsAndDustOf(key, model as StudioModel, seed, size >= 1024) : starCloudsOf(key, model as StudioModel, seed, size >= 1024)), buf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      cloud2 = { buf, n: data.length / CLOUD_FLOATS, data };
    }
    // (Look 5, D915: the arms' field, painted at once: a few thousand pieces at most.)
    const field = look >= 5 ? this.paintArmField(model as StudioModel, Math.min(ARM_FIELD, size), [-params.E, -params.E, 2 * params.E]) : null;
    // (Step 11a, D917: the rings' field beside it, only for a galaxy with rings.)
    const rings = look >= 5 && (model as StudioModel).rings?.length ? this.paintRingField(model as StudioModel, Math.min(ARM_FIELD, size), [-params.E, -params.E, 2 * params.E]) : null;
    // (Step 16a, D921: the strokes' pieces, laid after the clouds; Tint's map beside the arms' field, on the same square.)
    let touch: Prepared['touch'] = null, tint: ArmField | null = null;
    if (touches?.length) {
      const tp = touchPieces(touches);
      const maps = touchLift(tp.maps, params);
      if (maps.length) { const buf = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, maps, gl.STATIC_DRAW); touch = { buf, n: maps.length / CLOUD_FLOATS, data: maps }; }
      if (tp.tint.length) tint = this.paintTint(tp.tint, Math.min(ARM_FIELD, size), [-params.E, -params.E, 2 * params.E], seed);
    }
    if (gl.getError() !== gl.NO_ERROR) { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); gl.deleteBuffer(starBuf); gl.deleteVertexArray(vao); if (cloud2) gl.deleteBuffer(cloud2.buf); if (field) gl.deleteTexture(field.tex); if (rings) gl.deleteTexture(rings.tex); if (touch) gl.deleteBuffer(touch.buf); if (tint) gl.deleteTexture(tint.tex); return null; }
    return { key, size, tex, fb, texel: (2 * params.E) / size, rect: [-params.E, -params.E, 2 * params.E], model, params, seed, rows: 0, clouds: 0, done: false, stars: vao, starBuf, starCount: stars + nClusters, look, cloud2, field, rings, touch, tint };
  }
  private freePrepared(p: Prepared | null): void {
    if (!p) return;
    const gl = this.gl;
    gl.deleteTexture(p.tex); gl.deleteFramebuffer(p.fb); gl.deleteBuffer(p.starBuf); gl.deleteVertexArray(p.stars);
    if (p.cloud2) gl.deleteBuffer(p.cloud2.buf);
    if (p.field) gl.deleteTexture(p.field.tex);
    if (p.rings) gl.deleteTexture(p.rings.tex);
    if (p.touch) gl.deleteBuffer(p.touch.buf);
    if (p.tint) gl.deleteTexture(p.tint.tex);
  }
  /**
   * (D3030) Whether the processor's part of a galaxy's maps is there, a worker having worked it out; else asked for. (Kept for the last few, by what it is of; `makePrepared` works out itself what is not there.)
   */
  private parts = new Map<string, OlderParts | null>();
  private partsThere(g: GalaxySettings, size: number, stars: number): boolean {
    const key = partsKey(g, size, stars), had = this.parts.get(key); if (had) return true;
    if (had === undefined) {
      const seed = seedOf(g); this.parts.set(key, null); if (this.parts.size > 6) this.parts.delete(this.parts.keys().next().value!);
      void askOlder(g, stars, size >= 1024, galaxyLookOf(g) >= 4 && this.frontBuf?.seed !== seed).then((p) => { this.parts.set(key, p); if (p.front) this.frontMade = { seed, data: p.front }; }, (e) => { console.warn('The parts of a galaxy could not be made beside the page:', e); this.parts.set(key, { stars: new Float32Array(0), clouds: null, front: null }); });
    }
    return false;
  }
  private frontMade: { seed: number; data: Float32Array } | null = null;
  /** (D921) A galaxy's single stars, kept for the last two galaxies (by its key without strokes): painting strokes makes none anew. */
  private starsMade: Array<{ key: string; n: number; data: Float32Array }> = [];
  private starsMadeOf(key: string, model: GalaxyModel, seed: number, n: number): Float32Array {
    const hit = this.starsMade.find((s) => s.key === key && s.n === n);
    if (hit) return hit.data;
    const data = starData(model, seed, n);
    this.starsMade = [{ key, n, data }, ...this.starsMade].slice(0, 2);
    return data;
  }
  /** (Step 16a, D921) The program that lays the strokes' pieces (TOUCH5_FS: look 5's clouds and dust, old light and tint), and its corners and numbers. */
  private touch5: { prog: Prog; vao: WebGLVertexArrayObject; aCloud: number; aMore: number } | null = null;
  private touchKit(): { prog: Prog; vao: WebGLVertexArrayObject; aCloud: number; aMore: number } {
    if (this.touch5) return this.touch5;
    const gl = this.gl;
    this.five();
    const prog = this.program(GLSL.CLOUD5_VS, GLSL.TOUCH5_FS, 'strokes (look 5)');
    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const aCorner = gl.getAttribLocation(prog.p, 'a_corner'), aCloud = gl.getAttribLocation(prog.p, 'a_cloud'), aMore = gl.getAttribLocation(prog.p, 'a_more');
    gl.enableVertexAttribArray(aCorner);
    gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 8, 0);
    gl.enableVertexAttribArray(aCloud);
    gl.vertexAttribDivisor(aCloud, 1);
    gl.enableVertexAttribArray(aMore);
    gl.vertexAttribDivisor(aMore, 1);
    gl.bindVertexArray(null);
    return (this.touch5 = { prog, vao, aCloud, aMore });
  }
  /** Lays `n` of the strokes' pieces (from `first`, of `data` in `buf`) onto a target of `size` texels over `rect` (the maps, or Tint's map). */
  private layTouch(buf: WebGLBuffer, fb: WebGLFramebuffer, size: number, rect: readonly [number, number, number], texel: number, seed: number, R: number, first: number, n: number): void {
    const gl = this.gl, k = this.touchKit(), P = k.prog;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, size, size);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.blendEquation(gl.FUNC_ADD);
    gl.useProgram(P.p);
    gl.uniform1f(P.u('u_px'), texel);
    gl.uniform4f(P.u('u_rect'), rect[0], rect[1], rect[2], 0);
    gl.uniform1ui(P.u('u_seed'), seed);
    // (The dust's finer bending as the galaxy's own: layClouds2's.)
    const w = Math.sqrt(Math.min(1, R / 60000));
    gl.uniform4f(P.u('u_warp'), 110 * w, 450 * w, 60 * w, 0);
    gl.bindVertexArray(k.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.vertexAttribPointer(k.aCloud, 4, gl.FLOAT, false, CLOUD_FLOATS * 4, first * CLOUD_FLOATS * 4);
    gl.vertexAttribPointer(k.aMore, 4, gl.FLOAT, false, CLOUD_FLOATS * 4, first * CLOUD_FLOATS * 4 + 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** (D921) Tint's map: its dabs laid at once into a map of its own (`size` texels over `rect`). */
  private paintTint(data: Float32Array, size: number, rect: [number, number, number], seed: number): ArmField | null {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, size, size);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    this.layTouch(buf, fb, size, rect, rect[2] / size, seed, rect[2] / 2.6, 0, data.length / CLOUD_FLOATS);
    gl.deleteBuffer(buf);
    gl.deleteFramebuffer(fb);
    return { tex, size, rect };
  }
  /** (D921) A blank texture for Tint's sampler where a galaxy has none (each program's samplers bound to something). */
  private blank: WebGLTexture | null = null;
  private blankTex(): WebGLTexture {
    if (this.blank) return this.blank;
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return (this.blank = t);
  }

  /**
   * (Look 5, D915) A galaxy's arms' field: each strand's pieces (galaxy-arms.ts `armPieces`) added into a map of its own,
   * `size` texels across the square `rect`, read by the face-on maps (whole and close) where the push takes each texel.
   */
  private paintArmField(m: StudioModel, size: number, rect: [number, number, number]): ArmField | null {
    return this.paintPieces([{ data: armPieces(m) }], size, rect);
  }
  /**
   * (Step 11a, D917) A galaxy's rings' field: their pieces (galaxy-ring-light.ts `ringPieces`) laid with the arms'
   * program, their young light and glowing band in one pass, their old light in another.
   */
  private paintRingField(m: StudioModel, size: number, rect: [number, number, number]): ArmField | null {
    const r = ringPieces(m);
    return this.paintPieces([{ data: r.young, mask: [true, false, true, false] }, { data: r.old, mask: [false, true, false, false] }], size, rect);
  }
  /** Pieces laid into a field of their own (the arms' program), each pass into the channels its mask says. */
  private paintPieces(passes: Array<{ data: Float32Array; mask?: [boolean, boolean, boolean, boolean] }>, size: number, rect: [number, number, number]): ArmField | null {
    const gl = this.gl, f = this.five();
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, size, size);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const { data, mask } of passes) {
      const n = data.length / ARM_PIECE_FLOATS;
      if (!(n > 0)) continue;
      if (mask) gl.colorMask(...mask);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.blendEquation(gl.FUNC_ADD);
      gl.useProgram(f.field.p);
      gl.uniform4f(f.field.u('u_rect'), rect[0], rect[1], rect[2], 0);
      gl.bindVertexArray(f.fieldVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, f.fieldBuf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
      if (mask) gl.colorMask(true, true, true, true);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    return { tex, size, rect };
  }

  /**
   * The next slice of a face-on map's painting (the whole galaxy's or a close one's: D900), within `ms`: as many rows
   * as fit; once all are painted, its clouds (look 1: one draw, a slice of its own; look 2, D904: as many as fit each
   * slice); then its smaller copies (one more). The parts drawn.
   */
  private paintParts(p: Prepared, into: Painted, ms: number): SlicePart[] {
    const gl = this.gl;
    if (into.done) return [];
    if (into.rows < into.size) {
      const per = this.costs.unit('map') * into.size, n = sliceUnits(into.size - into.rows, ms, per);
      this.paintStrip(p, into, into.rows, into.rows + n);
      into.rows += n;
      return [{ kind: 'map', est: n * per, units: n * into.size }];
    }
    if (p.cloud2 && into.clouds < p.cloud2.n) {
      const per = this.costs.unit('clouds'), { n, texels } = cloudSlice(p.cloud2.data, into.clouds, into.rect, into.size, ms / per);
      this.layClouds2(p, into, into.clouds, n);
      into.clouds += n;
      return [{ kind: 'clouds', est: texels * per, units: texels }];
    }
    if (!p.cloud2 && !into.clouds) { this.layClouds(p, into); into.clouds = 1; return [{ kind: 'map', est: ms, units: 0 }]; }
    // (Step 16a, D921: the strokes' pieces after the clouds, as many as fit each slice.)
    if (p.touch && (into.touched ?? 0) < p.touch.n) {
      const from = into.touched ?? 0, per = this.costs.unit('clouds'), { n, texels } = cloudSlice(p.touch.data, from, into.rect, into.size, ms / per);
      this.layTouch(p.touch.buf, into.fb, into.size, into.rect, into.texel, p.seed, p.model.radiusLy, from, n);
      into.touched = from + n;
      return [{ kind: 'clouds', est: texels * per, units: texels }];
    }
    gl.bindTexture(gl.TEXTURE_2D, into.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    into.done = true;
    return [{ kind: 'map', est: ms, units: 0 }];
  }
  /** A slice more of a face-on map's painting, if `who` may have one now (D900). True once it is done. */
  private paintSlice(p: Prepared, into: Painted, who: string, now = performance.now()): boolean {
    if (into.done) return true;
    const ms = this.allow(who, now);
    if (ms > 0) this.sent(this.paintParts(p, into, ms));
    return into.done;
  }
  /** A face-on map painted at once (D900): a slice at a time all the same, each waited for and timed. The slices' times (ms). */
  private paintAll(p: Prepared, into: Painted): number[] {
    const times: number[] = [];
    // (Programs just made and used once, look 2's (D904): waited for first, nothing learned from them.)
    if (this.batch?.tick === -1) { waitFor(this.gl, into.fb); this.landed(); }
    while (!into.done) {
      const t0 = performance.now(), parts = this.paintParts(p, into, SLICE_AIM);
      waitFor(this.gl, into.fb);
      const ms = performance.now() - t0;
      this.learn(parts, ms);
      times.push(ms);
    }
    return times;
  }

  /** A close map of a square of a galaxy's disc (D435), to paint. */
  private closeMap(p: Prepared, rect: [number, number, number], size: number): CloseMap | null {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(size)) + 1, gl.RGBA16F, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.key, this.aniso.most);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (gl.getError() !== gl.NO_ERROR) { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); return null; }
    return { tex, fb, size, rect, texel: rect[2] / size, rows: 0, clouds: 0, done: false, key: p.key, id: ++this.closeIds };
  }
  private freeClose(c: CloseMap | null): void {
    if (!c) return;
    this.gl.deleteTexture(c.tex);
    this.gl.deleteFramebuffer(c.fb);
  }
  private freeCloses(): void {
    for (const c of Object.values(this.closes)) this.freeClose(c);
    this.closes = { work: null, next: null, still: null };
  }

  /**
   * The working view's close map (D435): the one to draw with now (painted), if any. While the view rests, one for what
   * it shows now is painted a slice at a time (D900) when the one in use does not hold it; then it is used instead.
   */
  private workClose(p: Prepared, s: GalaxyShot, moving: boolean): CloseMap | null {
    const c = this.closes;
    const want = closeWanted(s, 0, 0, s.width, s.height, p.params, p.texel, CLOSE_ROOM);
    if (!want || (c.work && closeHolds(c.work, want))) {
      // (One being painted for a view left before it was done: let go, or the view would never rest.)
      if (c.next) { this.freeClose(c.next); c.next = null; }
      return want ? c.work : null;
    }
    if (!moving) {
      if (c.next && !closeHolds(c.next, want)) { this.freeClose(c.next); c.next = null; }
      c.next ??= this.closeMap(p, want.rect, CLOSE_SIZE);
      if (c.next && this.paintSlice(p, c.next, 'close')) { this.freeClose(c.work); c.work = c.next; c.next = null; return c.work; }
      const n = c.next;
      if (n) this.pump('close', () => { if (this.closes.next === n && this.prepared === p && !n.done) this.paintSlice(p, n, 'close'); });
    }
    // (Until then the one before, where it reaches.)
    return c.work;
  }

  /**
   * (D909) A final picture's close map for a tile's area (x0, y0, w by h px of the whole picture, its guard included):
   * on the picture's one grid of texels, painted at once (with pauses; the one before kept while it holds the next
   * tile's part); null where the whole map will do; 'split' where one cannot hold the tile's part (drawn in quarters).
   */
  private async finalClose(f: FinalState, x0: number, y0: number, w: number, h: number): Promise<CloseMap | null | 'split'> {
    if (!f.closeTexel) return null;
    const need = closeNeed(f.shot, x0, y0, w, h, f.p.params, f.p.texel);
    if (!need) return null;
    const at = latticeRect(need, f.closeTexel);
    if (!at) return 'split';
    const c = f.closeMap;
    if (c?.done && c.texel === f.closeTexel && c.rect[0] <= at.rect[0] && c.rect[1] <= at.rect[1] && c.rect[0] + c.rect[2] >= at.rect[0] + at.rect[2] && c.rect[1] + c.rect[2] >= at.rect[1] + at.rect[2]) return c;
    this.freeClose(c);
    f.closeMap = this.closeMap(f.p, at.rect, at.size);
    if (!f.closeMap) return null;
    // (Its texel the picture's own, exactly: the volume's level of detail in it reads it.)
    f.closeMap.texel = f.closeTexel;
    while (!this.paintSlice(f.p, f.closeMap, 'final')) await f.turn();
    return f.closeMap;
  }

  /** Paints rows y0..y1 of a galaxy's face-on maps (the whole galaxy's or a close one's). */
  private paintStrip(p: Prepared, into: Painted, y0: number, y1: number): void {
    const rag = p.look >= 5 ? (p.model as StudioModel).ragged : undefined;
    const gl = this.gl, P = rag ? this.fiveRagged(!!p.rings) : p.rings ? this.fiveRings() : p.look >= 5 ? this.five().map : p.look >= 3 ? this.three().map : p.look >= 2 ? this.two().map : this.prog.map, m = p.model, q = p.params;
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
    gl.viewport(0, 0, into.size, into.size);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, y0, into.size, y1 - y0);
    gl.disable(gl.BLEND);
    gl.useProgram(P.p);
    const arms = armUniforms(m), cot = streakWinding(m);
    gl.uniform2f(P.u('u_size'), into.size, into.size);
    gl.uniform4f(P.u('u_rect'), into.rect[0], into.rect[1], into.rect[2], 0);
    gl.uniform1f(P.u('u_E'), q.E); gl.uniform1f(P.u('u_R'), q.R); gl.uniform1f(P.u('u_S'), q.S); gl.uniform1f(P.u('u_px'), into.texel);
    gl.uniform1f(P.u('u_bulge'), m.bulge); gl.uniform1f(P.u('u_disc'), m.disc); gl.uniform1f(P.u('u_inner'), innerOf(m));
    gl.uniform1i(P.u('u_nArms'), arms.n);
    gl.uniform4fv(P.u('u_armA[0]'), arms.a); gl.uniform4fv(P.u('u_armB[0]'), arms.b);
    gl.uniform4f(P.u('u_bar'), q.bar[0], q.bar[1], q.bar[2], q.bar[3]);
    gl.uniform2f(P.u('u_cot'), cot[0], cot[1]);
    gl.uniform1ui(P.u('u_seed'), p.seed);
    if (p.field) {
      // (Look 5, D915: the arms from their field; their smooth young light as look 4's; their old light stronger where few
      // stars are born (tidy arms are in old stars, L28: a big-middled spiral's arms smooth and faint), fading as the
      // pattern grows fleecy (fleecy arms are young light, L28).)
      const f = p.field, sm = m as StudioModel;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, f.tex);
      gl.uniform1i(P.u('u_arms'), 0);
      gl.uniform4f(P.u('u_armsRect'), f.rect[0], f.rect[1], f.rect[2], 0);
      gl.uniform1f(P.u('u_smooth'), GLSL.LOOK5.smooth);
      gl.uniform1f(P.u('u_oldArms'), armsOldLight(sm));
    }
    if (p.rings) {
      // (D917: the rings' field beside the arms', on the same square.)
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, p.rings.tex);
      gl.uniform1i(P.u('u_rings'), 1);
      gl.activeTexture(gl.TEXTURE0);
      const rs = ((m as StudioModel).rings ?? []).slice(0, GLSL.MAX_RINGS), A = new Float32Array(GLSL.MAX_RINGS * 4), gap = new Float32Array(GLSL.MAX_RINGS);
      rs.forEach((r, i) => { A.set([r.r, r.axis, Math.cos(r.angle), Math.sin(r.angle)], i * 4); gap[i] = r.gap; });
      gl.uniform1i(P.u('u_nRings'), rs.length);
      gl.uniform4fv(P.u('u_ringA[0]'), A);
      gl.uniform1fv(P.u('u_ringGap[0]'), gap);
    }
    if (rag) {
      // (D918: the ragged part's numbers, galaxy-ragged.ts: the same for the whole maps and the close ones.)
      const n = raggedNumbers(rag, m.radiusLy, m.disc), lit = raggedLight(rag, m.radiusLy, m.disc);
      gl.uniform4f(P.u('u_ragOld'), n.old[0], n.old[1], n.old[2], n.old[3]);
      gl.uniform1f(P.u('u_ragRag'), n.rag);
      gl.uniform4f(P.u('u_ragYoung'), n.young[0], n.young[1], n.young[2], n.young[5]);
      gl.uniform2f(P.u('u_ragAxis'), n.young[3], n.young[4]);
      gl.uniform4f(P.u('u_ragShare'), n.share[2], n.share[3], lit.scattered, lit.burst);
      gl.uniform2f(P.u('u_ragDust'), GLSL.RAGGED.dust * n.share[1], GLSL.RAGGED.burstDust * n.share[0]);
    }
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Lays a galaxy's glowing clouds and young clusters onto its maps (the whole galaxy's or a close one's). */
  private layClouds(p: Prepared, into: Painted): void {
    const gl = this.gl, P = this.prog.cloud;
    const data = cloudData(p.model, p.seed);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
    gl.viewport(0, 0, into.size, into.size);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.blendEquation(gl.FUNC_ADD);
    gl.useProgram(P.p);
    gl.uniform1f(P.u('u_E'), p.params.E); gl.uniform1f(P.u('u_px'), into.texel);
    gl.uniform4f(P.u('u_rect'), into.rect[0], into.rect[1], into.rect[2], 0);
    gl.uniform1ui(P.u('u_seed'), p.seed);
    gl.bindVertexArray(this.cloudVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, data.length / 6);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Lays `n` of look 2's clouds (look 3's and its dust: D905) from `first` onto a galaxy's maps (the whole galaxy's or a close one's: D904). */
  private layClouds2(p: Prepared, into: Painted, first: number, n: number): void {
    const gl = this.gl, two = p.look >= 5 ? this.five() : p.look >= 3 ? this.three() : this.two(), P = two.cloud, c = p.cloud2!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
    gl.viewport(0, 0, into.size, into.size);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.blendEquation(gl.FUNC_ADD);
    gl.useProgram(P.p);
    gl.uniform1f(P.u('u_px'), into.texel);
    gl.uniform4f(P.u('u_rect'), into.rect[0], into.rect[1], into.rect[2], 0);
    gl.uniform1ui(P.u('u_seed'), p.seed);
    // (Look 5, D915: the dust's finer bending, from about 450 light-years down (the larger meander is in its courses:
    // galaxy-dust.ts), less in a small galaxy.)
    if (p.look >= 5) { const k = Math.sqrt(Math.min(1, p.model.radiusLy / 60000)); gl.uniform4f(P.u('u_warp'), 110 * k, 450 * k, 60 * k, 0); }
    gl.bindVertexArray(two.vao);
    // (From the first of them: the clouds' numbers read from there.)
    gl.bindBuffer(gl.ARRAY_BUFFER, c.buf);
    gl.vertexAttribPointer(two.aCloud, 4, gl.FLOAT, false, CLOUD_FLOATS * 4, first * CLOUD_FLOATS * 4);
    gl.vertexAttribPointer(two.aMore, 4, gl.FLOAT, false, CLOUD_FLOATS * 4, first * CLOUD_FLOATS * 4 + 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /**
   * Look 2's programs (D904: its maps, its clouds, its 3D and quick picture), made when a galaxy of look 2 is first made
   * ready, and used once at once on a tiny one, as `warm` does the others: a card prepares a program the first time it
   * is used.
   */
  private look2: { map: Prog; cloud: Prog; volume: Prog; quick: Prog; vao: WebGLVertexArrayObject; aCloud: number; aMore: number } | null = null;
  private two(): { map: Prog; cloud: Prog; volume: Prog; quick: Prog; vao: WebGLVertexArrayObject; aCloud: number; aMore: number } {
    if (this.look2) return this.look2;
    const gl = this.gl;
    const map = this.program(GLSL.FULLSCREEN_VS, GLSL.MAP2_FS, 'map (look 2)'), cloud = this.program(GLSL.CLOUD2_VS, GLSL.CLOUD2_FS, 'cloud (look 2)');
    const volume = this.program(GLSL.FULLSCREEN_VS, GLSL.VOLUME2_FS, 'volume (look 2)'), quick = this.program(GLSL.FULLSCREEN_VS, GLSL.QUICK2_FS, 'quick (look 2)');
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aCorner = gl.getAttribLocation(cloud.p, 'a_corner'), aCloud = gl.getAttribLocation(cloud.p, 'a_cloud'), aMore = gl.getAttribLocation(cloud.p, 'a_more');
    gl.enableVertexAttribArray(aCorner);
    gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 8, 0);
    gl.enableVertexAttribArray(aCloud);
    gl.vertexAttribDivisor(aCloud, 1);
    gl.enableVertexAttribArray(aMore);
    gl.vertexAttribDivisor(aMore, 1);
    gl.bindVertexArray(null);
    this.look2 = { map, cloud, volume, quick, vao, aCloud, aMore };
    // (Used once, on a tiny galaxy of look 2, without waiting: no slice is sent before it is done, D900.)
    const small: GalaxySettings = { kind: 'invented', seed: 1, systems: 0, arms: 2, pitch: 14, radiusLy: 5000, bar: true }, d = newDesign(small, 1);
    this.warmWith({ ...small, v: 2, design: { ...d, gen: { ...d.gen, look: 2 } } });
    return this.look2;
  }

  /**
   * Look 3's programs (D905: its maps and its clouds with their dust; its 3D and quick picture are look 2's, its colours
   * and the dust's dimming by band given to them), made when a galaxy of look 3 is first made ready and used once at once
   * on a tiny one, as look 2's.
   */
  private look3: { map: Prog; cloud: Prog; vao: WebGLVertexArrayObject; aCloud: number; aMore: number } | null = null;
  private three(): { map: Prog; cloud: Prog; vao: WebGLVertexArrayObject; aCloud: number; aMore: number } {
    if (this.look3) return this.look3;
    const gl = this.gl;
    const map = this.program(GLSL.FULLSCREEN_VS, GLSL.MAP3_FS, 'map (look 3)'), cloud = this.program(GLSL.CLOUD3_VS, GLSL.CLOUD3_FS, 'cloud (look 3)');
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aCorner = gl.getAttribLocation(cloud.p, 'a_corner'), aCloud = gl.getAttribLocation(cloud.p, 'a_cloud'), aMore = gl.getAttribLocation(cloud.p, 'a_more');
    gl.enableVertexAttribArray(aCorner);
    gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 8, 0);
    gl.enableVertexAttribArray(aCloud);
    gl.vertexAttribDivisor(aCloud, 1);
    gl.enableVertexAttribArray(aMore);
    gl.vertexAttribDivisor(aMore, 1);
    gl.bindVertexArray(null);
    this.look3 = { map, cloud, vao, aCloud, aMore };
    // (On a galaxy of look 3: new designs are look 4's since D906.)
    const small: GalaxySettings = { kind: 'invented', seed: 1, systems: 0, arms: 2, pitch: 14, radiusLy: 5000, bar: true }, d = newDesign(small, 1);
    this.warmWith({ ...small, v: 2, design: { ...d, gen: { ...d.gen, look: 3 } } });
    return this.look3;
  }

  /**
   * Look 5's programs (D915: its maps reading the arms' field, its clouds with the dust bent, the field's pieces; its 3D
   * and quick picture are look 4's), made when a galaxy of look 5 is first made ready and used once at once on a tiny one.
   */
  private look5: { map: Prog; cloud: Prog; field: Prog; vao: WebGLVertexArrayObject; aCloud: number; aMore: number; fieldVao: WebGLVertexArrayObject; fieldBuf: WebGLBuffer } | null = null;
  private five(): { map: Prog; cloud: Prog; field: Prog; vao: WebGLVertexArrayObject; aCloud: number; aMore: number; fieldVao: WebGLVertexArrayObject; fieldBuf: WebGLBuffer } {
    if (this.look5) return this.look5;
    const gl = this.gl;
    const map = this.program(GLSL.FULLSCREEN_VS, GLSL.MAP5_FS, 'map (look 5)'), cloud = this.program(GLSL.CLOUD5_VS, GLSL.CLOUD5_FS, 'cloud (look 5)');
    const field = this.program(GLSL.ARMS5_VS, GLSL.ARMS5_FS, 'arms (look 5)');
    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const aCorner = gl.getAttribLocation(cloud.p, 'a_corner'), aCloud = gl.getAttribLocation(cloud.p, 'a_cloud'), aMore = gl.getAttribLocation(cloud.p, 'a_more');
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.enableVertexAttribArray(aCorner);
    gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 8, 0);
    gl.enableVertexAttribArray(aCloud);
    gl.vertexAttribDivisor(aCloud, 1);
    gl.enableVertexAttribArray(aMore);
    gl.vertexAttribDivisor(aMore, 1);
    // (The field's pieces: their corners, then each piece's numbers from a buffer of their own.)
    const fieldVao = gl.createVertexArray()!, fieldBuf = gl.createBuffer()!;
    gl.bindVertexArray(fieldVao);
    const fCorner = gl.getAttribLocation(field.p, 'a_corner'), aP = gl.getAttribLocation(field.p, 'a_p'), aQ = gl.getAttribLocation(field.p, 'a_q');
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.enableVertexAttribArray(fCorner);
    gl.vertexAttribPointer(fCorner, 2, gl.FLOAT, false, 8, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, fieldBuf);
    gl.enableVertexAttribArray(aP);
    gl.vertexAttribPointer(aP, 4, gl.FLOAT, false, ARM_PIECE_FLOATS * 4, 0);
    gl.vertexAttribDivisor(aP, 1);
    gl.enableVertexAttribArray(aQ);
    gl.vertexAttribPointer(aQ, 4, gl.FLOAT, false, ARM_PIECE_FLOATS * 4, 16);
    gl.vertexAttribDivisor(aQ, 1);
    gl.bindVertexArray(null);
    this.look5 = { map, cloud, field, vao, aCloud, aMore, fieldVao, fieldBuf };
    // (On a galaxy of look 5: new designs are look 5's since D915.)
    const small: GalaxySettings = { kind: 'invented', seed: 1, systems: 0, arms: 2, pitch: 14, radiusLy: 5000, bar: true };
    this.warmWith({ ...small, v: 2, design: newDesign(small, 1) });
    return this.look5;
  }

  /** (Step 11a, D917) Look 5's maps with rings (MAP5R_FS), made when a galaxy with rings is first drawn. */
  private look5r: Prog | null = null;
  private fiveRings(): Prog {
    this.five();
    return this.look5r ??= this.program(GLSL.FULLSCREEN_VS, GLSL.MAP5R_FS, 'map (look 5, rings)');
  }
  /** (Step 12a, D918) Look 5's maps for a ragged galaxy or a starburst (MAP5G_FS; with rings MAP5GR_FS), made when one is first drawn. */
  private look5g: Prog | null = null;
  private look5gr: Prog | null = null;
  private fiveRagged(rings: boolean): Prog {
    this.five();
    return rings ? (this.look5gr ??= this.program(GLSL.FULLSCREEN_VS, GLSL.MAP5GR_FS, 'map (look 5, ragged, rings)')) : (this.look5g ??= this.program(GLSL.FULLSCREEN_VS, GLSL.MAP5G_FS, 'map (look 5, ragged)'));
  }

  /**
   * Look 4's programs (D906: its 3D, quick picture and single stars, its dust's clumps never repeating; its stars in front;
   * its developing with the camera's sky and grain; its maps and clouds are look 3's), made when a galaxy of look 4 is
   * first made ready and used once at once on a tiny one, as look 2's and 3's.
   */
  private look4: { volume: Prog; quick: Prog; stars: Prog; front: Prog; display: Prog; vao: WebGLVertexArrayObject; aStar: number; aCol: number } | null = null;
  private four(): { volume: Prog; quick: Prog; stars: Prog; front: Prog; display: Prog; vao: WebGLVertexArrayObject; aStar: number; aCol: number } {
    if (this.look4) return this.look4;
    const gl = this.gl;
    this.three();
    const volume = this.program(GLSL.FULLSCREEN_VS, GLSL.VOLUME4_FS, 'volume (look 4)'), quick = this.program(GLSL.FULLSCREEN_VS, GLSL.QUICK4_FS, 'quick (look 4)');
    const stars = this.program(GLSL.STARS4_VS, GLSL.STARS_FS, 'stars (look 4)'), front = this.program(GLSL.FRONT_VS, GLSL.FRONT_FS, 'stars in front (look 4)');
    const display = this.program(GLSL.FULLSCREEN_VS, GLSL.DISPLAY4_FS, 'display (look 4)');
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aCorner = gl.getAttribLocation(front.p, 'a_corner'), aStar = gl.getAttribLocation(front.p, 'a_star'), aCol = gl.getAttribLocation(front.p, 'a_col');
    gl.enableVertexAttribArray(aCorner);
    gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 8, 0);
    gl.enableVertexAttribArray(aStar);
    gl.vertexAttribDivisor(aStar, 1);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribDivisor(aCol, 1);
    gl.bindVertexArray(null);
    this.look4 = { volume, quick, stars, front, display, vao, aStar, aCol };
    const small: GalaxySettings = { kind: 'invented', seed: 1, systems: 0, arms: 2, pitch: 14, radiusLy: 5000, bar: true }, d = newDesign(small, 1);
    this.warmWith({ ...small, v: 2, design: { ...d, gen: { ...d.gen, look: 4 } } });
    return this.look4;
  }

  /**
   * Look 4's programs for a smooth middle (D914: its 3D and quick picture; the rest look 4's), made when such a galaxy is
   * first drawn and used once at once on a tiny one, as look 4's.
   */
  private look4s: { volume: Prog; quick: Prog } | null = null;
  private fourSmooth(): { volume: Prog; quick: Prog } {
    if (this.look4s) return this.look4s;
    this.four();
    this.look4s = { volume: this.program(GLSL.FULLSCREEN_VS, GLSL.VOLUME4S_FS, 'volume (look 4, smooth)'), quick: this.program(GLSL.FULLSCREEN_VS, GLSL.QUICK4S_FS, 'quick (look 4, smooth)') };
    const small: GalaxySettings = { kind: 'invented', seed: 1, systems: 0, arms: 2, pitch: 14, radiusLy: 5000, bar: false }, d = newDesign(small, 1);
    this.warmWith({ ...small, v: 2, design: { ...d, gen: { ...d.gen, look: 4 }, dials: { ...d.dials, kind: -5, sersic: 4, round: 1 } } });
    return this.look4s;
  }

  /**
   * (D919) Look 5's side programs (its 3D and quick picture with the bent edges, the flare, the peanut and the threads of
   * dust; galaxy-glsl.ts `sideOf`), from today's middle or the smooth one, made when first drawn and used once at once on a
   * tiny galaxy, as look 4's.
   */
  private look5w: { volume: Prog; quick: Prog } | null = null;
  private look5ws: { volume: Prog; quick: Prog } | null = null;
  private fiveSide(smooth: boolean): { volume: Prog; quick: Prog } {
    if (smooth ? this.look5ws : this.look5w) return (smooth ? this.look5ws : this.look5w)!;
    if (smooth) this.fourSmooth(); else this.four();
    const made = smooth
      ? { volume: this.program(GLSL.FULLSCREEN_VS, GLSL.VOLUME5WS_FS, 'volume (look 5, side, smooth)'), quick: this.program(GLSL.FULLSCREEN_VS, GLSL.QUICK5WS_FS, 'quick (look 5, side, smooth)') }
      : { volume: this.program(GLSL.FULLSCREEN_VS, GLSL.VOLUME5W_FS, 'volume (look 5, side)'), quick: this.program(GLSL.FULLSCREEN_VS, GLSL.QUICK5W_FS, 'quick (look 5, side)') };
    if (smooth) this.look5ws = made; else this.look5w = made;
    const small: GalaxySettings = { kind: 'invented', seed: 1, systems: 0, arms: 2, pitch: 14, radiusLy: 5000, bar: !smooth }, d = newDesign(small, 1);
    this.warmWith({ ...small, v: 2, design: smooth ? { ...d, dials: { ...d.dials, kind: -5, sersic: 4, round: 1 } } : d });
    return made;
  }

  /** (D919) Look 5's single stars in the side view (lifted with the bent plane, spread up with the flare). */
  private stars5w: Prog | null = null;
  private fiveSideStars(): Prog {
    this.four();
    return (this.stars5w ??= this.program(GLSL.STARS5W_VS, GLSL.STARS_FS, 'stars (look 5, side)'));
  }

  /** The camera's uniforms, for a tile at (x0, y0) of w by h of the shot. */
  private camera(P: Prog, s: GalaxyShot, x0: number, y0: number, w: number, h: number, jitter: [number, number]): void {
    const gl = this.gl;
    gl.uniform2f(P.u('u_tile'), w, h);
    gl.uniform2f(P.u('u_offset'), x0, y0);
    gl.uniform2f(P.u('u_jitter'), jitter[0], jitter[1]);
    gl.uniform3fv(P.u('u_eye'), s.eye); gl.uniform3fv(P.u('u_right'), s.right); gl.uniform3fv(P.u('u_up'), s.up); gl.uniform3fv(P.u('u_fwd'), s.fwd);
    gl.uniform1f(P.u('u_focal'), s.focal);
    gl.uniform2f(P.u('u_centre'), s.centre[0], s.centre[1]);
    gl.uniform2f(P.u('u_rot'), s.rot[0], s.rot[1]);
    gl.uniform4fv(P.u('u_ortho'), s.ortho);
  }
  /** The galaxy's uniforms shared by the volume and the stars. */
  private galaxy(P: Prog, p: Prepared, look: GalaxyAppearance, close: Painted | null = null): void {
    const gl = this.gl, q = p.params;
    // (Step 16a, D921: Tint's map, where the galaxy has one; a blank one bound else, and none read.)
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, p.tint ? p.tint.tex : this.blankTex());
    gl.uniform1i(P.u('u_tint'), 3);
    if (p.tint) gl.uniform4f(P.u('u_tintAt'), p.tint.rect[0], p.tint.rect[1], p.tint.rect[2], 1);
    else gl.uniform4f(P.u('u_tintAt'), 0, 0, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, this.noise);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, close?.done ? close.tex : p.tex);
    gl.uniform1i(P.u('u_map'), 0); gl.uniform1i(P.u('u_noise'), 1); gl.uniform1i(P.u('u_close'), 2);
    if (close?.done) gl.uniform4f(P.u('u_closeAt'), close.rect[0], close.rect[1], close.rect[2], close.texel);
    else gl.uniform4f(P.u('u_closeAt'), 0, 0, 0, 0);
    gl.uniform1f(P.u('u_E'), q.E); gl.uniform1f(P.u('u_R'), q.R); gl.uniform1f(P.u('u_texel'), p.texel);
    gl.uniform4fv(P.u('u_h'), q.h);
    gl.uniform4f(P.u('u_dust'), q.dust[0] * look.dust * Math.max(q.smooth ? q.smooth.dust : 1, q.touched ?? 0), q.dust[1], q.dust[2], q.dust[3]);
    gl.uniform3fv(P.u('u_kappa'), q.kappa);
    // (Look 4's flat clouds of dust, D906; other looks' programs have none.)
    gl.uniform2f(P.u('u_flat'), DUST4.flat, DUST4.born);
    // (D919: the side view's, in the side programs alone.)
    if (q.side) { gl.uniform4fv(P.u('u_side'), q.side.side); gl.uniform4fv(P.u('u_side2'), q.side.side2); }
  }

  /** The galaxy's parts as the volume and the quick picture take them: its middle, discs, halo, colours and gains. */
  private body(P: Prog, q: VolumeParams, look: GalaxyAppearance): void {
    const gl = this.gl;
    gl.uniform1f(P.u('u_Zmax'), q.zMax); gl.uniform1f(P.u('u_Rmax'), q.rMax);
    // (D920: how faint the galaxy is, after the meter: its disc's light and its middle's (and halo's) dimmed; none: 1.)
    const fd = q.faint ? q.faint[0] : 1, fm = q.faint ? q.faint[1] : 1;
    gl.uniform4fv(P.u('u_thick'), [q.thick[0], q.thick[1], q.thick[2] * look.core * fm, q.thick[3]]);
    gl.uniform4fv(P.u('u_disc'), q.disc);
    gl.uniform4fv(P.u('u_bulge'), q.bulge);
    gl.uniform4fv(P.u('u_bar'), q.bar);
    gl.uniform4fv(P.u('u_barI'), q.barI);
    const c = q.colours;
    gl.uniform3fv(P.u('u_cOld'), c.old); gl.uniform3fv(P.u('u_cOldOut'), c.oldOut); gl.uniform3fv(P.u('u_cYoung'), c.young); gl.uniform3fv(P.u('u_cHii'), c.hii);
    gl.uniform3fv(P.u('u_cBulge'), c.bulge); gl.uniform3fv(P.u('u_cBar'), c.bar); gl.uniform3fv(P.u('u_cCore'), c.core); gl.uniform3fv(P.u('u_cHalo'), c.halo);
    // (D914: a smooth galaxy's middle, and the kind's fades: its disc's light and its dust.)
    const sm = q.smooth;
    if (sm) { gl.uniform4fv(P.u('u_mid'), sm.mid); gl.uniform4fv(P.u('u_mid2'), sm.mid2); }
    const disc = sm ? sm.disc : 1;
    // (D921: with strokes, at least `touched`.)
    const yb = Math.max((q.birth ?? 1) * disc, q.touched ?? 0);
    gl.uniform4f(P.u('u_gain'), look.young * yb * fd, look.gas * yb * fd, disc * fd, look.core * fm);
    // (D920: round the galaxy, in the side programs alone: the wide halo and the little galaxies; none, nothing drawn.)
    if (q.side) {
      const a = q.around;
      gl.uniform4f(P.u('u_halo'), a ? a.halo[0] * look.core * fm : 0, a ? a.halo[1] : 0, a ? a.halo[2] : 0, a ? a.halo[3] : 0);
      gl.uniform1i(P.u('u_litN'), a ? a.n : 0);
      if (a && a.n > 0) gl.uniform4fv(P.u('u_lit'), a.lit);
    }
  }

  /**
   * One sample of a shot's tile (x0, y0, w by h) into an accumulator, all at once: the volume, then the stars over it,
   * then into the running mean. (Drawn so where the card is waited for anyway: a still, the computer test. Elsewhere a
   * sample is taken a slice at a time, `sampleSlice`: D900.)
   */
  private sample(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, a: Accumulator, x0: number, y0: number, detail: GalaxyDetail, background: boolean, close: Painted | null = null): void {
    const i = a.n + 1;
    this.volumeRows(p, look, s, a, x0, y0, detail, background, close, i, 0, a.sample.h);
    this.starsOver(p, look, s, a, x0, y0, detail, i);
    this.accumulate(a, i, i);
  }
  /** The volume's light for rows y0..y1 of a sample's target (rows from the top, as the picture's), sample `i`. */
  private volumeRows(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, a: Accumulator, x0: number, y0: number, detail: GalaxyDetail, background: boolean, close: Painted | null, i: number, r0: number, r1: number, P = p.params.side ? this.fiveSide(!!p.params.smooth).volume : p.look >= 4 ? (p.params.smooth ? this.fourSmooth().volume : this.four().volume) : p.look >= 2 ? this.two().volume : this.prog.volume): void {
    const gl = this.gl, q = p.params, w = a.sample.w, h = a.sample.h;
    const jitter: [number, number] = [halton(i, 2), halton(i, 3)];
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.sample.fb);
    gl.viewport(0, 0, w, h);
    // (Rows counted from the top; the target's from the bottom. The whole: no scissor, as before slices.)
    const part = r0 > 0 || r1 < h;
    if (part) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, h - r1, w, r1 - r0); }
    gl.disable(gl.BLEND);
    gl.useProgram(P.p);
    this.camera(P, s, x0, y0, w, h, jitter);
    this.galaxy(P, p, look, close);
    this.body(P, q, look);
    gl.uniform1f(P.u('u_detail'), detail === 'render' ? 1 : 0);
    gl.uniform1i(P.u('u_steps'), DETAIL[detail].steps);
    gl.uniform1ui(P.u('u_sample'), i);
    gl.uniform1f(P.u('u_bg'), background ? look.background : 0);
    // (Single stars in the plane, D435: each class a 4.5 % share of the disc's light, the brightest a star to 400
    // light-years' cell; the disc's brightness at the Sun's distance.)
    gl.uniform4f(P.u('u_plane'), 0.045, 400 * q.S, Math.exp((-0.43 * q.R) / q.disc[0]), look.stars);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (part) gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /**
   * The single stars added over a sample's volume (sample `i`): `count` of them from `first` (D900: a share at a time,
   * in the same order, so that the sum is the same).
   */
  private starsOver(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, a: Accumulator, x0: number, y0: number, detail: GalaxyDetail, i: number, first = 0, count = p.starCount): void {
    this.starsTo(p, look, s, a.sample, x0, y0, detail, i, first, count);
  }
  /** The single stars added over a target's light (`starsOver`'s, into any target: the face-on picture's too, D901). */
  private starsTo(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, t: Target, x0: number, y0: number, detail: GalaxyDetail, i: number, first = 0, count = p.starCount): void {
    if (!(look.stars > 0 && p.starCount > 0) || count <= 0) return;
    const gl = this.gl, w = t.w, h = t.h, P = p.params.side ? this.fiveSideStars() : p.look >= 4 ? this.four().stars : this.prog.stars;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.viewport(0, 0, w, h);
    gl.useProgram(P.p);
    this.camera(P, s, x0, y0, w, h, [halton(i, 2), halton(i, 3)]);
    this.galaxy(P, p, look);
    gl.uniform1f(P.u('u_psf'), 0.62);
    // (D920: a faint galaxy's single stars as dim as its disc; its clusters, among them, made as much brighter beforehand.)
    gl.uniform1f(P.u('u_flux'), look.stars * (p.params.faint ? p.params.faint[0] : 1));
    gl.uniform1f(P.u('u_detail'), detail === 'render' ? 1 : 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(p.stars);
    gl.drawArrays(gl.POINTS, first, count);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /**
   * A sample's target into the running mean: the mean of `n` samples (n 1: the sample alone) and the sample's number
   * `i` kept as the count (D900: a slice of a view left behind, finished while moving, is shown as `n` 1 and counts none).
   */
  private accumulate(a: Accumulator, n: number, i: number): void {
    const gl = this.gl, P = this.prog.accum;
    const src = a.acc[a.cur], dst = a.acc[1 - a.cur];
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
    gl.viewport(0, 0, dst.w, dst.h);
    gl.disable(gl.BLEND);
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, a.sample.tex);
    gl.uniform1i(P.u('u_prev'), 0); gl.uniform1i(P.u('u_sample'), 1);
    gl.uniform1f(P.u('u_n'), n);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    a.cur = 1 - a.cur;
    a.n = i;
  }

  /** How many single stars a sample of this galaxy adds over its volume (none when the look has none). */
  private starsOf(j: SampleSpec): number { return j.look.stars > 0 ? j.p.starCount : 0; }
  /**
   * The next slice of a sample (D900), within `ms`: as many rows of its volume as fit (by this view's rows' costs once
   * measured, else the costliest pixel lately); once all are drawn, its stars, a share at a time; once all are added,
   * into the mean (a sample of a view left behind, `stale`, as the mean's only sample, counting none). The parts drawn,
   * and whether the sample is in the mean (its light on its way: the card draws in order).
   */
  private sampleParts(a: Accumulator, j: SampleJob, ms: number): { parts: SlicePart[]; done: boolean } {
    const parts: SlicePart[] = [], w = a.sample.w, h = a.sample.h;
    let left = ms;
    if (j.row < h) {
      if (a.costKey !== j.key) { a.costKey = j.key; a.rowMs.fill(0); }
      const per = this.costs.unit(j.detail), n = sliceRows(j.row, h, w, left, per, a.rowMs);
      let est = 0;
      for (let r = j.row; r < j.row + n; r++) est += a.rowMs[r] > 0 ? a.rowMs[r] : per * w;
      this.volumeRows(j.p, j.look, j.shot, a, j.x0, j.y0, j.detail, j.background, j.close, j.i, j.row, j.row + n);
      parts.push({ kind: j.detail, est, units: n * w, rows: { acc: a, key: j.key, r0: j.row, r1: j.row + n } });
      j.row += n;
      left -= est;
    }
    const stars = this.starsOf(j);
    if (j.row >= h && j.star < stars) {
      const per = this.costs.unit('stars');
      const m = parts.length ? Math.min(stars - j.star, Math.floor(left / per)) : sliceUnits(stars - j.star, left, per);
      if (m > 0) {
        this.starsOver(j.p, j.look, j.shot, a, j.x0, j.y0, j.detail, j.i, j.star, m);
        parts.push({ kind: 'stars', est: m * per, units: m });
        j.star += m;
      }
    }
    if (j.row < h || j.star < stars) return { parts, done: false };
    const own = j.key === a.key;
    this.accumulate(a, own ? j.i : 1, own ? j.i : a.n);
    a.at = performance.now();
    a.shot = j.shot;
    return { parts, done: true };
  }
  /**
   * A slice more of a sample into an accumulator, if `who` may have one now (D900). True once the sample is in the
   * mean (its time from the first slice kept as `took`). A sample begun for a view since left is dropped, unless
   * `stale` (while moving, with nothing newer to show): then it is finished and shown, so that a picture keeps coming
   * (true too; the accumulator's count stays 0).
   */
  private sampleSlice(who: string, a: Accumulator, spec: SampleSpec, stale = false, now = performance.now()): boolean {
    let j = a.job;
    if (j && j.key !== spec.key && !(stale && a.n === 0 && j.p === spec.p && j.close === spec.close)) j = a.job = null;
    const ms = this.allow(who, now);
    if (!ms) return false;
    j ??= a.job = { ...spec, i: a.n + 1, row: 0, star: 0, began: now, est: 0 };
    const { parts, done } = this.sampleParts(a, j, ms);
    this.sent(parts);
    for (const part of parts) j.est += part.est;
    if (!done) return false;
    a.job = null;
    // (From its first slice to its last; on a fast card all in one, its slices' expected time.)
    a.took = Math.max(now - j.began, j.est);
    return true;
  }
  /**
   * A sample taken at once into an accumulator (D900; of what it shows, whatever `spec.key` says): a slice at a time all
   * the same, each waited for and timed. The slices' times (ms).
   */
  private sampleAll(a: Accumulator, spec: SampleSpec, teach = true): number[] {
    const j: SampleJob = { ...spec, key: a.key, i: a.n + 1, row: 0, star: 0, began: 0, est: 0 }, times: number[] = [];
    a.job = null;
    for (let done = false; !done;) {
      const t0 = performance.now(), r = this.sampleParts(a, j, SLICE_AIM);
      waitFor(this.gl, a.sample.fb);
      const ms = performance.now() - t0;
      if (teach) this.learn(r.parts, ms);
      times.push(ms);
      done = r.done;
    }
    return times;
  }

  /** The glow round bright parts, from the small picture's light: blurred twice each way. */
  private blurGlow(src: Target, out: Target, tmp: Target): void {
    const gl = this.gl, P = this.prog.blur;
    gl.useProgram(P.p);
    gl.bindVertexArray(this.empty);
    gl.disable(gl.BLEND);
    gl.uniform1i(P.u('u_src'), 0);
    gl.activeTexture(gl.TEXTURE0);
    let from = src;
    for (let pass = 0; pass < 2; pass++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, tmp.fb); gl.viewport(0, 0, tmp.w, tmp.h);
      gl.bindTexture(gl.TEXTURE_2D, from.tex);
      gl.uniform2f(P.u('u_dir'), (pass + 1) / from.w, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, out.w, out.h);
      gl.bindTexture(gl.TEXTURE_2D, tmp.tex);
      gl.uniform2f(P.u('u_dir'), 0, (pass + 1) / tmp.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      from = out;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /**
   * From an accumulator's light to a picture, into `fb` (null: the canvas). `cam` (D906): the galaxy shown, for look 4's
   * developing, and whether its picture has the camera's sky (its level, grain and stars in front: not a picture laid
   * over another, `alpha`, nor the face-on picture laid on the plane).
   */
  private display(src: Target, glow: Target | null, look: GalaxyAppearance, exposure: number, s: GalaxyShot, x0: number, y0: number, alpha: boolean, fb: WebGLFramebuffer | null, seed: number, grain = GRAIN, cam: { p: Prepared; sky: boolean; grain?: number } | null = null): void {
    const four = !!cam && cam.p.look >= 4, sky = four && cam.sky && !alpha;
    // (Look 4's stars in front, drawn first: their own target, D906.)
    const front = sky ? this.frontTarget(cam!.p, s, x0, y0, src.w, src.h) : null;
    const gl = this.gl, P = four ? this.four().display : this.prog.display, w = src.w, h = src.h;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glow ? glow.tex : src.tex);
    gl.uniform1i(P.u('u_acc'), 0); gl.uniform1i(P.u('u_glow'), 1);
    gl.uniform2f(P.u('u_tile'), w, h); gl.uniform2f(P.u('u_offset'), x0, y0); gl.uniform2f(P.u('u_size'), s.width, s.height);
    gl.uniform1f(P.u('u_exposure'), look.exposure * exposure);
    gl.uniform1f(P.u('u_glowAmount'), glow ? look.glow * GLOW : 0);
    gl.uniform1f(P.u('u_grain'), grain);
    gl.uniform1f(P.u('u_sat'), SATURATION);
    gl.uniform2f(P.u('u_stretch'), STRETCH[0], STRETCH[1]);
    gl.uniform1i(P.u('u_alpha'), alpha ? 1 : 0);
    gl.uniform1ui(P.u('u_seed'), seed);
    if (four) {
      // (Look 4, D906: the camera's grain in the light before the stretch, from what the picture shows; no grain after it.)
      gl.uniform1f(P.u('u_grain'), 0);
      // (D922: a film's one grain for every frame, so that nothing flickers; else the shot's own.)
      gl.uniform1ui(P.u('u_seed'), cam!.grain ?? grainSeedOf(shotKey(s)));
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, front ? front.tex : src.tex);
      gl.uniform1i(P.u('u_front'), 2);
      gl.uniform4f(P.u('u_sky'), CAMERA4.sky.level, CAMERA4.sky.photon, CAMERA4.sky.floor, sky ? 1 : 0);
      gl.uniform1f(P.u('u_frontGain'), look.exposure * look.background);
    }
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** (Look 4, D906) Targets of stars in front lately drawn, by what they show. */
  private fronts: Array<{ key: string; t: Target }> = [];
  /**
   * Look 4's stars in front for a shot's tile (x0, y0, w by h px) of a galaxy (D906): drawn into a target of their own
   * (kept for the next frames that show the same), their light after the exposure (the developing adds them).
   */
  private frontTarget(p: Prepared, s: GalaxyShot, x0: number, y0: number, w: number, h: number): Target {
    // (By the galaxy's seed, not its shape: a dial moving the shape keeps them, D906.)
    const key = `${p.seed}|${shotKey(s)}|${x0},${y0}|${w}x${h}`;
    const had = this.fronts.find((f) => f.key === key);
    if (had) return had.t;
    const gl = this.gl, F = this.four(), P = F.front, t = this.target(w, h, gl.RGBA16F, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    // (A flat chart has no sky: none.)
    if (s.ortho[0] < 0.5) {
      const fr = this.frontStarsOf(p.seed);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.blendEquation(gl.FUNC_ADD);
      gl.useProgram(P.p);
      this.camera(P, s, x0, y0, w, h, [0, 0]);
      const C = CAMERA4, size = Math.max(s.width, s.height), k = size / C.refSize;
      gl.uniform4f(P.u('u_front'), C.core, C.halo.share, C.halo.size, k);
      gl.uniform4f(P.u('u_spikes'), C.spikes.share, C.spikes.width, C.spikes.length, (C.spikes.turn * Math.PI) / 180);
      gl.bindVertexArray(F.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, fr.buf);
      // (Only the sky's cells the picture shows, its brightest star's reach round it: each a cone round its middle.)
      const half = Math.atan(Math.hypot(s.width, s.height) / 2 / s.focal) + frontReach(FRONT_STARS.brightest, size) / s.focal;
      const cones = FRONT_CONES, cells = fr.starts.length - 1;
      let from = -1;
      for (let c = 0; c <= cells; c++) {
        const o = c * 4, near = c < cells && Math.acos(Math.max(-1, Math.min(1, cones[o] * s.fwd[0] + cones[o + 1] * s.fwd[1] + cones[o + 2] * s.fwd[2]))) < half + cones[o + 3];
        if (near && from < 0) from = c;
        if (!near && from >= 0) {
          const first = fr.starts[from], n = fr.starts[c] - first;
          if (n > 0) {
            gl.vertexAttribPointer(F.aStar, 4, gl.FLOAT, false, FRONT_FLOATS * 4, first * FRONT_FLOATS * 4);
            gl.vertexAttribPointer(F.aCol, 3, gl.FLOAT, false, FRONT_FLOATS * 4, first * FRONT_FLOATS * 4 + 16);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
          }
          from = -1;
        }
      }
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.fronts.unshift({ key, t });
    for (const old of this.fronts.splice(4)) this.free(old.t);
    return t;
  }
  /** (Look 4, D906) The stars in front of the galaxy of a seed on the card (its own field of them), and where each cell of the sky begins among them. */
  private frontBuf: { seed: number; buf: WebGLBuffer; starts: Uint32Array } | null = null;
  private frontStarsOf(seed: number): { buf: WebGLBuffer; starts: Uint32Array } {
    if (this.frontBuf?.seed === seed) return this.frontBuf;
    const gl = this.gl, data = this.frontMade?.seed === seed ? this.frontMade.data : frontStars(seed);
    const buf = this.frontBuf?.buf ?? gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    this.frontBuf = { seed, buf, starts: frontCellStarts(data) };
    return this.frontBuf;
  }

  /** (Look 4, D906) Each design's one exposure, by its shape and the amounts of its light; the last one found. */
  private exposures = new Map<string, number>();
  private lastExposure = 1;
  /** (Look 4) The maps the exposure is metered from: 512 texels across, the same whatever else is painted. */
  private meterMaps: Prepared | null = null;
  /**
   * (Look 4) The light an exposure is metered from, drawn and read back a slice at a time (D900): for which design, how
   * many of its rows are drawn, then its buffer and its fence.
   */
  private meterRead: { key: string; light: Target; row: number; pbo: WebGLBuffer | null; fence: WebGLSync | null } | null = null;
  private dropMeterRead(): void {
    const r = this.meterRead;
    if (!r) return;
    this.free(r.light);
    if (r.pbo) this.gl.deleteBuffer(r.pbo);
    if (r.fence) this.gl.deleteSync(r.fence);
    this.meterRead = null;
  }
  /** (Look 4) The galaxy (its seed) the last exposure found was for: another galaxy's is no stand-in (D906). */
  private lastExposureSeed = NaN;
  private keepExposure(key: string, e: number, seed: number, metered = false): number {
    if (this.exposures.size > 64) { this.exposures.clear(); this.caps.clear(); }
    this.exposures.set(key, e);
    if (metered) this.caps.set(key, METER.white / Math.max(lastMeter.top, 1e-6));
    this.lastExposureSeed = seed;
    return (this.lastExposure = e);
  }
  /** (Look 4) Whether a design's one exposure is metered (a view is not done before: D906). */
  private metered(g: GalaxySettings, look: GalaxyAppearance): boolean { return this.exposures.has(exposureKey(g, look)); }
  /**
   * Look 4's one exposure for a design (D906; the plan's "One exposure per design"): metered once, face on, from its
   * spread-out light only (the quick picture of its 512² maps from straight above, 384 px across, without the bright point
   * in the middle, its single stars or the far galaxies), and used for every view, tile and frame. Kept by its shape and
   * the amounts of its light (dust, young stars, glowing gas, the middle). `when`: `now`, its maps painted at once if need
   * be (a still, a render, a face-on picture: they wait anyway); `slice`, a slice of them at a time (D900: the working
   * view and the studio at rest), the last one found meanwhile; `last`, never painted (the studio while a dial moves);
   * `ahead`, as `slice`, begun while the working view's own maps are painted. Only the same galaxy's last one stands in:
   * for another galaxy, `slice` and `last` meter at once (its first picture, after its maps are painted).
   */
  designExposure(g: GalaxySettings, look: GalaxyAppearance, when: 'now' | 'slice' | 'last' | 'ahead' = 'now'): number {
    const key = exposureKey(g, look), base = meterBase(g);
    if (!base) return this.meterOne(g, look, when, key);
    // (Step 12a, D918: a galaxy with rings or a starburst's crowded middle metered as it would be without them, so that a
    // small bright part does not darken the rest (D917: the default spiral 7.7 → 5.0 with an outer ring); its brightest
    // pixels kept from burning out by the galaxy as it is (METER.white). First the one, then the other, a slice at a time.)
    const had = this.exposures.get(key);
    if (had !== undefined) { this.lastExposureSeed = seedOf(g); return (this.lastExposure = had); }
    const kb = `base|${key}`, kf = `full|${key}`;
    const eb = this.meterOne(base, look, when, kb);
    if (!this.exposures.has(kb)) return eb;
    const ef = this.meterOne(g, look, when, kf);
    if (!this.exposures.has(kf)) return ef;
    return this.keepExposure(key, Math.max(METER.least, Math.min(eb, this.caps.get(kf) ?? eb)), seedOf(g));
  }
  /** (D918) The brightest pixels' limit on a design's exposure, by its key (METER.white over its brightest share). */
  private caps = new Map<string, number>();
  /** Look 4's one exposure for a galaxy as it is, kept under `key` (designExposure's before step 12a). */
  private meterOne(g: GalaxySettings, look: GalaxyAppearance, when: 'now' | 'slice' | 'last' | 'ahead', key: string): number {
    const shape = volumeKey(g), seed = seedOf(g);
    const had = this.exposures.get(key);
    if (had !== undefined) { this.lastExposureSeed = seed; return (this.lastExposure = had); }
    if ((when === 'slice' || when === 'last') && this.lastExposureSeed !== seed) when = 'now';
    if (when === 'last') return this.lastExposure;
    const gl = this.gl, size = SMALL_SIZE;
    if (this.meterRead && this.meterRead.key !== key) this.dropMeterRead();
    if (this.meterMaps && this.meterMaps.key !== shape) { this.freePrepared(this.meterMaps); this.meterMaps = null; }
    if (!this.meterMaps && when !== 'now' && !this.partsThere(g, DRAFT_MAP, 0)) return this.lastExposure;
    this.meterMaps ??= this.makePrepared(g, DRAFT_MAP, 0);
    const p = this.meterMaps;
    if (!p) return this.lastExposure;
    const shot = faceShot(size, pictureExtent(p.model));
    if (when === 'now') {
      this.dropMeterRead();
      if (!p.done) this.paintAll(p, p);
      const light = this.target(size, size, gl.RGBA16F, gl.NEAREST);
      try {
        this.drawQuick(p, look, shot, light, false, null, 0, size, false);
        const px = new Float32Array(size * size * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, light.fb);
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, px);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return this.keepExposure(key, meterLight(px), seed, true);
      } finally {
        this.free(light);
      }
    }
    // A slice at a time (D900), the last one found meanwhile: its maps, then its picture's rows, then its light read back
    // once the card has it, each in the time this frame gives it.
    this.pump('meter', () => { if (this.meterMaps === p) this.meterOne(g, look, 'ahead', key); });
    if (!p.done && !this.paintSlice(p, p, 'meter')) return this.lastExposure;
    const m = (this.meterRead ??= { key, light: this.target(size, size, gl.RGBA16F, gl.NEAREST), row: 0, pbo: null, fence: null });
    if (m.row < size) {
      const ms = this.allow('meter');
      if (ms > 0) {
        const per = this.costs.unit('quick'), n = sliceRows(m.row, size, size, ms, per, null);
        this.drawQuick(p, look, shot, m.light, false, null, m.row, m.row + n, false);
        this.sent([{ kind: 'quick', est: n * size * per, units: n * size }]);
        m.row += n;
      }
      if (m.row < size) return this.lastExposure;
    }
    if (!m.fence) {
      m.pbo = gl.createBuffer()!;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, m.pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, size * size * 16, gl.STREAM_READ);
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.light.fb);
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      m.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!;
      gl.flush();
      return this.lastExposure;
    }
    const st = gl.clientWaitSync(m.fence, 0, 0);
    if (st === gl.TIMEOUT_EXPIRED) return this.lastExposure;
    let e = this.lastExposure;
    if (st !== gl.WAIT_FAILED) {
      const px = new Float32Array(size * size * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, m.pbo);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      e = this.keepExposure(key, meterLight(px), seed, true);
    }
    this.dropMeterRead();
    return e;
  }

  /** A small copy of a shot (for its glow and its exposure). */
  private small(s: GalaxyShot): GalaxyShot { return scaledShot(s, SMALL_SIZE / Math.max(s.width, s.height)); }
  private smallCopy(w: number, h: number): Small {
    const gl = this.gl;
    return { acc: this.accumulator(w, h, false), glow: this.target(w, h, gl.RGBA16F, gl.LINEAR), tmp: this.target(w, h, gl.RGBA16F, gl.LINEAR), key: '', exposure: 1, metered: 0, fence: null, pbo: null, pending: '', blurred: -1, got: 0 };
  }
  private freeSmall(sm: Small | null): void {
    if (!sm) return;
    this.freeAccumulator(sm.acc); this.free(sm.glow); this.free(sm.tmp);
    if (sm.fence) this.gl.deleteSync(sm.fence);
    if (sm.pbo) this.gl.deleteBuffer(sm.pbo);
  }
  /** Asks the card for the small copy's light, to read once it is there (without waiting for it). */
  private meterStart(sm: Small): void {
    const gl = this.gl, t = this.mean(sm.acc);
    sm.pbo ??= gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, sm.pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, t.w * t.h * 16, gl.STREAM_READ);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    sm.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    sm.pending = sm.key;
    gl.flush();
  }
  /** The small copy's light, once the card has it: the exposure it calls for. */
  private meterPoll(sm: Small): void {
    const gl = this.gl;
    if (!sm.fence) return;
    const st = gl.clientWaitSync(sm.fence, 0, 0);
    if (st === gl.TIMEOUT_EXPIRED) return;
    gl.deleteSync(sm.fence);
    sm.fence = null;
    if (st === gl.WAIT_FAILED || sm.pending !== sm.key) return;
    const t = this.mean(sm.acc), data = new Float32Array(t.w * t.h * 4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, sm.pbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, data);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    sm.exposure = meterLight(data);
    sm.got++;
  }

  /**
   * The galaxy seen in a view while working, on this object's canvas (until the next call), or null while it is not
   * ready yet. Each call adds a sample while the view is still (and paints a strip of the maps first, while they are
   * being made); `done` once it has enough. Moving, it is drawn at half the pixels, for speed. `k`: device pixels to
   * one of the view's; `alpha`: its light as its opacity.
   */
  view(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number, alpha: boolean, now = performance.now()): { canvas: OffscreenCanvas | ImageBitmap; samples: number; done: boolean; close: number; held?: boolean; draft?: boolean; share?: number } | null {
    this.later = 0;
    if (!this.ok) return null;
    // (D3011) A galaxy of look 6 is made and drawn by its own (galaxy6-view.ts), in these slices.
    if (draws6(g) && !this.six?.failed(plan6Key(g))) return this.view6(g, look, view, k, alpha, now);
    if (!this.finals.size) this.six?.clear();
    // (D909) While a final picture is made, the working view waits: the latest picture it made of this galaxy stays.
    if (this.finals.size) return this.heldView(g, look, shotOf(view, k), alpha);
    this.heldDrawn = '';
    this.frame(now);
    const wk = this.work;
    // (D3030: its programs first, step by step)
    if (!this.older(g)) { this.pump('maps', () => { this.older(g); }); return null; }
    // (The maps a slice at a time: D900. Look 4: its one exposure's too, meanwhile: D906.)
    const p = this.prepare(g, DETAIL.work.map, 'maps');
    // (D3030: and until it is there, of a galaxy that has none yet: metered at once, it held the page.)
    if (!p || (p.look >= 4 && this.lastExposureSeed !== seedOf(g) && !this.metered(g, look))) { if (galaxyLookOf(g) >= 4) this.designExposure(g, look, 'ahead'); return null; }
    // (The key of what its light shows: any change starts the samples again. Brightness and glow act on the picture
    // alone, so the light gathered is kept: D491.)
    const full = shotOf(view, k);
    const key = `${p.key}|${p.size}|${shotKey(full)}|${lightKey(look)}|${alpha ? 1 : 0}`;
    const moving = this.pace(key, now);
    // (Without a graphics card the resting view has its fewest pixels from the start, as the studio's (D491): where
    // three slow samples a level brought it before, a minute or so after each new start, as after a card reset: D900.)
    if (this.soft) wk.level = PACE_LEVELS.length - 1;
    const cap = Math.min(1, Math.sqrt(4.2e6 / (full.width * full.height)));
    const shot = scaledShot(full, moving ? cap * 0.5 * Math.min(1, PACE_LEVELS[wk.level] * 1.4) : cap * PACE_LEVELS[wk.level]);
    // Close in, a close map (D435): a new one starts the samples again.
    const close = this.workClose(p, full, moving);
    const acc = this.workAcc(shot, `${key}|${close?.id ?? 0}`);
    const max = DETAIL.work.samples;
    // (A slice a frame, D900: while moving, a sample of a view just left is finished rather than dropped, so that the
    // picture follows, a little behind, where a sample takes more than one slice.)
    const vspec: SampleSpec = { key: acc.key, p, look, shot, x0: 0, y0: 0, detail: 'work', background: !alpha, close };
    if (acc.n < (moving ? 1 : max) && !this.givesWay(acc) && this.sampleSlice('view', acc, vspec, moving, now) && !moving && acc.n > 0) this.tookSample(acc.took);
    if (!moving) this.pump('view', () => { if (acc.key === vspec.key && acc.n < max && this.live(p, close) && !this.givesWay(acc) && this.sampleSlice('view', acc, vspec) && acc.n > 0) this.tookSample(acc.took); });
    const sm = this.smallStep(p, look, full, key);
    // (Until this view has a sample, the latest picture there is: D900.)
    const shown = this.latest(acc);
    if (this.canvas.width !== shown.sample.w || this.canvas.height !== shown.sample.h) { this.canvas.width = shown.sample.w; this.canvas.height = shown.sample.h; }
    // (Look 4: the design's one exposure, whatever the view: D906.)
    const exposure = p.look >= 4 ? this.designExposure(g, look, 'slice') : sm.exposure;
    this.display(this.mean(shown), look.glow > 0 ? sm.glow : null, look, exposure, shown.shot ?? shot, 0, 0, alpha, null, 7, GRAIN, { p, sky: !alpha });
    const done = !moving && acc.n >= max && this.smallDone(sm) && !this.closes.next && (p.look < 4 || this.metered(g, look));
    const there = !moving && acc.n > 0 && sm.acc.n > 0; this.olderView = { at: now, there }; if (there && this.asides) this.later = ASIDE_MS;
    return { canvas: this.canvas, samples: acc.n, done, close: close?.texel ?? 0 };
  }
  /** The map's view of the galaxies of look 6 (it does nothing, between two frames either, while a final picture has the card and its galaxy). */
  private view6Of(): View6 { return (this.six ??= new View6(new Card6(this.gl), this.canvas, { allow: () => this.allow('six', undefined, true), sent: this.sent6, pump: (f) => this.pump('six', () => { if (!this.finals.size) f(); }), unit: this.unit6, apart: this.apart }, this.soft)); }
  private sent6 = (parts: Parts6): void => this.sent(parts.map((p) => ({ kind: 'work', est: p.est, units: p.units, six: p.kind })));
  private unit6 = (kind: Kind6): number => this.costs6.unit(kind);
  /** (D3014) A final picture of a galaxy of look 6 begun (galaxy6-final.ts): of the galaxy the map's view has, or of one made for it. */
  private async final6(g: GalaxySettings, look: GalaxyAppearance, shot: GalaxyShot, ask: FinalAsk6, turn: () => Promise<void>, check: () => void, ready?: (share: number) => void, about?: ShotsAbout): Promise<Final6> {
    // (one at a time: they share the galaxy and what is kept of it on the card; D3030: with a small picture too, which gives it back at once)
    this.asked6++; try { while ([...this.finals].some((f) => f instanceof Final6) || this.smalls?.borrows || this.packing) await turn(); } finally { this.asked6--; }
    // (of a galaxy the map does not show only the finished one is made)
    // (the map's view may have begun a picture while this one waited: what that draws into is let go of when this one ends)
    this.six?.rest();
    const six = this.view6Of(), key = plan6Key(g), plan = plan6Of(g), { whole } = look6()!, lent = six.lend(key, () => new Galaxy6(six.card, key, plan, finesOf(g), this.soft, true, 'whole', SHELF));
    // (D3030: told four times a second, not with every slice: each time the window is drawn anew, and the next slice waited for that)
    let told = 0; const tell = ready && ((share: number): void => { const now = performance.now(); if (share < 1 && now - told < 250) return; told = now; ready(share); });
    const f = new Final6(six.card, { allow: () => this.allow('final', undefined, true), sent: this.sent6, unit: this.unit6, turn, check, ready: tell }, lent ?? new Galaxy6(six.card, key, plan, { draft: whole, whole }, this.soft, true, 'whole', SHELF), !lent, look, ask);
    this.finals.add(f);
    try { return await f.begin(eyeOfShot(shot, plan.ly), this.about6(about, plan.ly)); } catch (e) { this.finalEnd(f); throw e; }
  }
  private about6(a: ShotsAbout | undefined, ly: number): About6 | undefined { return a && { over: a.over, frames: a.frames.map((f) => ({ eye: eyeOfShot(f.shot, ly), off: f.off })) }; }
  /** (D3030) How many final pictures wait for the galaxy. */
  private asked6 = 0;
  /** (D3030) Whether the map is being looked at and its galaxy, this one, or its picture is still on its way: a small picture of it waits for that, and is taken from it. */
  comes6(g: GalaxySettings | null | undefined): boolean { return !!g && this.ok && draws6(g) && this.six?.rested(plan6Key(g)) === 'soon'; }
  /** (D3014) Small pictures of galaxies of look 6: their maker, and those lately made. */
  private smalls: Small6 | null = null; private smallKept = new Map<string, OffscreenCanvas>();
  /** (D3029) The name of the galaxy they are taken of: how finely it is made too, for it is kept a while for the next one, and the tests go from small galaxies to whole ones. */
  private smallOf(g: GalaxySettings): string { return `${plan6Key(g)}|${small6().gas}`; }
  private smallKey(g: GalaxySettings, look: GalaxyAppearance, shot: GalaxyShot, o: { over?: boolean; alpha?: boolean }): string { return `${this.smallOf(g)}|${JSON.stringify(look)}|${shotKey(shot)}|${o.over ? 'over' : ''}${o.alpha ? 'alpha' : ''}`; }
  /**
   * (D3014) A small picture of a galaxy: as `thumb` gives it at once, but those of look 6 are made first (of the map's own
   * galaxy if that is finished, D3030, else of one made for them, in the slices the map's view leaves; `thumb` then has them). `over`: laid over a sky, its own
   * dark one is taken off; `alpha`: its light as its opacity. Null where the card cannot draw it.
   */
  async thumbSoon(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, o: { over?: boolean; alpha?: boolean } = {}): Promise<OffscreenCanvas | null> {
    const shot = shotOf(view, 1); return !this.ok ? null : draws6(g) ? this.small6(g, look, shot, o) : this.after(() => this.thumbMade(g, look, shot), 1);
  }
  private async small6(g: GalaxySettings, look: GalaxyAppearance, shot: GalaxyShot, o: { over?: boolean; alpha?: boolean }): Promise<OffscreenCanvas | null> {
    const key = this.smallKey(g, look, shot, o), had = this.smallKept.get(key); if (had) return had;
    const plan = plan6Of(g), { card } = this.view6Of(), { width: w, height: h } = shot, mine = plan6Key(g);
    this.smalls ??= new Small6(card, {
      allow: () => (this.finals.size || this.six?.moves ? 0 : this.allow('small', undefined, true)), sent: this.sent6, unit: this.unit6, check: () => { if (!this.ok) throw Object.assign(new Error('The graphics card was lost'), { name: 'CardLost' }); },
      turn: async () => { await new Promise<void>((r) => setTimeout(r, 0)); this.tick++; },
    }, (k, p) => { const small = small6(); return new Galaxy6(card, k, p, { draft: small, whole: small }, this.soft, false); });
    try {
      const px = await this.smalls.picture(this.smallOf(g), plan, eyeOfShot(shot, plan.ly), look, { rays: 4, over: !!o.over, alpha: !!o.alpha }, (lent) => (this.finals.size || this.asked6 ? 'held' : this.six?.rested(mine, lent) ?? null)), c = new OffscreenCanvas(w, h);
      c.getContext('2d')!.putImageData(new ImageData(px, w, h), 0, 0); this.smallKept.set(key, c); if (this.smallKept.size > 60) this.smallKept.delete(this.smallKept.keys().next().value!);
      return c;
    } catch (e) { if (this.ok) console.warn('A small picture of a galaxy could not be made:', e); return null; }
  }
  /**
   * (D3041) The map's own galaxy made on while the map is seen as a 2D one (galaxy-map-source.ts), in the way the 3D view has it made: it is asked for a picture of a few pixels, from straight
   * above, that nobody sees. How far it is (of 1); null: it cannot be made here.
   */
  makes6(g: GalaxySettings, now = performance.now()): number | null {
    if (!this.ok || !draws6(g)) return null; const r = this.view(g, DEFAULT_APPEARANCE, makeSpaceView(ABOVE, 64, 64, pictureExtent(drawnModel(g)), true, galaxyLens(g)), 1, false, now);
    return this.six?.failed(plan6Key(g)) ? null : r?.share ?? this.six?.state?.done ?? 0;
  }
  /** (D3041) The layers of a galaxy's 2D map, taken of the map's own galaxy, a draft or (`whole`) the finished one; null: that is not there, or a picture is being made of it. */
  async layers6(g: GalaxySettings, whole: boolean): Promise<{ n: number; half: number; cells: Uint8Array } | null> {
    const six = this.six, one = this.ok && six && !this.finals.size && !this.asked6 && !this.packing ? six.made(plan6Key(g), whole) : null; if (!one) return null;
    const made = one.now!.made; this.packing = one.lent = true; let p: ReturnType<typeof packing> | null = null;
    try {
      p = packing(six!.card, made, one.now!.h.facts.own); const at = { n: 0 };
      // (as small pictures have the card: the map comes first; whoever has it on loan too long loses it)
      while (p.list.length) { if (!this.ok || !one.lent) return null; const ms = this.allow('small', undefined, true); if (ms > 0) { const did = doJobs<Kind6>(p.list, at, ms, this.unit6); if (did.length) this.sent6(did); } await new Promise<void>((r) => setTimeout(r, 0)); this.tick++; }
      return { n: p.n, half: made.half, cells: p.cells };
    } finally { if (this.ok) p?.free(); this.packing = one.lent = false; if (one.orphan) one.free(); }
  }
  private packing = false;
  /** (D3020) Whether the map's view has all of this galaxy of look 6 (or cannot make it): what else is made of it no longer keeps it waiting. */
  finished6(g: GalaxySettings): boolean { const key = plan6Key(g); return !this.ok || !!this.six?.failed(key) || !!this.six?.has(key); }
  /** (D3030) Whether the map's galaxy of look 6, once finished, is still to be kept on this computer. */
  lays6(g: GalaxySettings): boolean { return this.ok && !!this.six?.lays(plan6Key(g)); }
  /** (D3014) A galaxy's face from above, as `face` gives it at once: that of a galaxy of look 6 is made first. */
  async faceSoon(g: GalaxySettings, look: GalaxyAppearance, size = FACE_SIZE): Promise<{ canvas: OffscreenCanvas; extent: number } | null> {
    if (!this.ok) return null; if (!draws6(g)) { this.facing++; this.asides++; try { return await this.faceMade(g, look, size); } finally { this.facing--; this.asides--; } }
    const extent = pictureExtent(drawnModel(g)), canvas = await this.small6(g, { ...look, background: 0 }, faceShot(size, extent), { over: true }); return canvas && { canvas, extent };
  }
  /** (D3011) The working view of a galaxy of look 6: the card holds one galaxy's at a time, so today's looks' are let go of; while a final picture is made it shows its latest (D909). */
  /** (What today's looks hold on the card.) */
  private before6(): void {
    const wk = this.work;
    if (this.prepared || wk.accs.length) { this.freePrepared(this.prepared); this.prepared = null; this.freeCloses(); for (const a of wk.accs.splice(0)) this.freeAccumulator(a); this.freeSmall(wk.small); wk.small = null; wk.key = ''; }
  }
  private view6(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number, alpha: boolean, now: number): { canvas: OffscreenCanvas | ImageBitmap; samples: number; done: boolean; close: number; held?: boolean; draft?: boolean; share: number } | null {
    const held = this.finals.size > 0; if (!held) { this.frame(now); this.before6(); }
    const r = this.view6Of().view(plan6Key(g), () => plan6Of(g), finesOf(g), look, view, k, alpha, now, held);
    this.later = this.six!.later;
    // (finished, it counts as many samples as a finished picture of today's looks: the tests wait for those)
    return r && { ...r, samples: r.done ? DETAIL.work.samples : r.samples, close: 0, ...(held ? { held } : {}) };
  }
  /** (D3031) Whether the map's galaxy moves, every frame of the screen a picture of its own; and whether it has the one for this frame already (galaxy6-view.ts). */
  get lively6(): boolean { return this.ok && !!this.six?.lively; }
  get early6(): boolean { return this.ok && !!this.six?.early; }
  /** (D3030) The map at rest asks this in place of a frame while its galaxy of look 6 is made (`View6.waits`): so long till it is to ask again (ms); 0: a frame is wanted. */
  waits(now = performance.now()): number {
    // (one of the looks before that gives way to a picture made beside it has nothing new; its frames would only take that picture's time)
    if (this.later === ASIDE_MS) { this.glanced = this.olderView.at = now; return this.ok && this.asides && !this.finals.size ? ASIDE_MS : 0; }
    if (!this.ok || !this.six) return 0; this.tick++; this.glanced = now; return this.six.waits(now, this.finals.size > 0); }
  /** (D909) What the working view showed while it waited for a final picture (drawn again only when that changes). */
  private heldDrawn = '';
  /**
   * (D909) The working view while a final picture is made: no samples taken and no maps painted (the card is the final
   * picture's), the latest picture it made of this very view (this galaxy, camera and size) shown as it was; null when
   * it has none (never another view's picture).
   */
  private heldView(g: GalaxySettings, look: GalaxyAppearance, full: GalaxyShot, alpha: boolean): { canvas: OffscreenCanvas; samples: number; done: boolean; close: number; held: boolean } | null {
    const p = this.prepared, shape = volumeKey(g);
    if (!p || p.key !== shape) return null;
    const mine = `${p.key}|${p.size}|${shotKey(full)}|${lightKey(look)}|${alpha ? 1 : 0}|`;
    let best: Accumulator | null = null;
    for (const a of this.work.accs) if (a.n > 0 && a.shot && a.key.startsWith(mine) && (!best || a.at > best.at)) best = a;
    if (!best) return null;
    const sm = this.work.small, exposure = p.look >= 4 ? this.designExposure(g, look, 'last') : sm?.exposure ?? 1;
    const key = `${best.key}|${best.n}|${exposure}|${look.exposure}|${look.glow}|${alpha ? 1 : 0}`;
    if (key !== this.heldDrawn) {
      this.heldDrawn = key;
      if (this.canvas.width !== best.sample.w || this.canvas.height !== best.sample.h) { this.canvas.width = best.sample.w; this.canvas.height = best.sample.h; }
      this.display(this.mean(best), look.glow > 0 && sm ? sm.glow : null, look, exposure, best.shot!, 0, 0, alpha, null, 7, GRAIN, { p, sky: !alpha });
    }
    return { canvas: this.canvas, samples: best.n, done: false, close: 0, held: true };
  }
  /**
   * The working view's accumulator to show (D900): this view's once it has a sample, else the one whose mean took a
   * sample in last (the view just left, or a smaller copy of this one taken while moving).
   */
  private latest(acc: Accumulator): Accumulator {
    if (acc.n > 0) return acc;
    let best = acc;
    for (const a of this.work.accs) if (a.at > best.at && (a.n > 0 || a.at > 0)) best = a;
    return best;
  }

  /**
   * The working view's pace (D435): whether it is moving (what it shows changed within the last moment, `key` naming
   * that). A new view after a card too slow for the last: one level of pixels finer again, to see whether it keeps up.
   */
  private pace(key: string, now: number, hold = MOVING_MS): boolean {
    const wk = this.work;
    if (key !== wk.key) {
      if (now - wk.changed > hold && wk.level > 0 && wk.pace < 45) wk.level--;
      wk.key = key; wk.changed = now;
    }
    return now - wk.changed < hold;
  }
  /**
   * A resting sample of the working view came in, `took` ms after its first slice (D900: its slices and the frames
   * between them; before slices, the frames' own gaps). On a card too slow for the view's size (three running over
   * 150 ms) the resting view is made with fewer pixels, so that it sharpens in good time.
   */
  private tookSample(took: number): void {
    const wk = this.work;
    wk.pace = wk.pace * 0.7 + Math.min(took, 2000) * 0.3;
    wk.slow = took > 150 ? wk.slow + 1 : 0;
    if (wk.slow >= 3 && wk.level < PACE_LEVELS.length - 1) { wk.level++; wk.slow = 0; }
  }
  /** The working view's samples for a shot's size (two sizes kept: resting and moving), started again for a new `key`. */
  private workAcc(shot: GalaxyShot, key: string): Accumulator {
    const wk = this.work;
    let acc = wk.accs.find((a) => a.sample.w === shot.width && a.sample.h === shot.height);
    if (!acc) {
      acc = this.accumulator(shot.width, shot.height, false);
      wk.accs.unshift(acc);
      for (const old of wk.accs.splice(2)) this.freeAccumulator(old);
    }
    // (A sample being taken keeps its own key: D900.)
    if (acc.key !== key) { acc.key = key; acc.n = 0; }
    return acc;
  }
  /**
   * The working view's small copy, a sample more: its glow (blurred again whenever it has more light, or the glow is
   * turned on: D491), and the exposure it calls for (read back a frame or two later). `key`: what its light shows.
   */
  private smallStep(p: Prepared, look: GalaxyAppearance, full: GalaxyShot, key: string, more = true): Small {
    const wk = this.work;
    const ss = this.small(full);
    if (!wk.small || wk.small.acc.sample.w !== ss.width || wk.small.acc.sample.h !== ss.height) { this.freeSmall(wk.small); wk.small = this.smallCopy(ss.width, ss.height); }
    const sm = wk.small;
    this.meterPoll(sm);
    if (sm.key !== key) { sm.key = sm.acc.key = key; sm.acc.n = 0; sm.metered = 0; sm.blurred = -1; sm.got = 0; }
    // (A slice at a time, D900.)
    const sspec: SampleSpec = { key, p, look, shot: ss, x0: 0, y0: 0, detail: 'work', background: false, close: null };
    if (more && sm.acc.n < SMALL_SAMPLES) {
      if (!this.givesWay(sm.acc)) this.sampleSlice('small', sm.acc, sspec);
      this.pump('small', () => { if (this.work.small === sm && sm.key === key && sm.acc.n < SMALL_SAMPLES && this.live(p) && !this.givesWay(sm.acc)) this.sampleSlice('small', sm.acc, sspec); });
    }
    if (sm.acc.n < 1) return sm;
    if (look.glow > 0 && sm.blurred !== sm.acc.n) { this.blurGlow(this.mean(sm.acc), sm.glow, sm.tmp); sm.blurred = sm.acc.n; }
    const want = sm.acc.n >= 8 ? 8 : 1;
    if (!sm.fence && sm.metered < want) { this.meterStart(sm); sm.metered = want; }
    return sm;
  }
  private smallDone(sm: Small): boolean { return sm.acc.n >= SMALL_SAMPLES && sm.metered >= 8 && !sm.fence; }

  /**
   * The Galaxy Studio's picture (D491; the plan's step 2a), on this object's canvas until the next call, or null while
   * nothing can be shown yet. While a dial or the view moves, and until the 3D is cleaner, a draft: without a graphics
   * card the quick picture (`quick`: the face-on maps laid through the camera, the middle and the halo along each ray),
   * on a card the 3D at low detail (`low`: about 0.6 million pixels, scaled up). A new shape is drawn first from draft
   * maps of 512² (painted at once); at rest the full maps are painted a strip or two a frame, then the 3D gathers its
   * samples as the working view's, the draft staying until the 3D has five, then one cross-fade. Brightness and glow act
   * on the picture alone: nothing starts again. `draft` chooses the draft (tests; else by the card); `again`: the
   * picture is wanted even if it is what the last frame showed (a new canvas to copy it to).
   */
  design(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number, now = performance.now(), o: { draft?: 'quick' | 'low'; again?: boolean } = {}): DesignFrame | null {
    if (!this.ok) return null;
    if (draws6(g) && !this.six?.failed(plan6Key(g))) {
      // (D3020) look 6: a soft picture of the very galaxy that is made as the dials rest
      // (D3029: a frame counts beside a render too, or the page's own drawing would be taken for the soft picture's cost, and that grow without end)
      const held = this.finals.size > 0, six = this.view6Of(), cost = six.beside; this.frame(now); if (!held) this.before6();
      const r = six.view(plan6Key(g), () => plan6Of(g), finesOf(g), look, view, k, false, now, held, true, !!o.again); this.heldSpent += six.beside - cost;
      // (D3029: its samples as the old looks count them, by how far the finished galaxy is: the bar under the picture goes by them)
      const all = DETAIL.work.samples; return r && { canvas: r.canvas, samples: r.done ? all : r.samples && Math.min(Math.max(Math.round(r.share * all), 1), all - 1), done: r.done, draft: 'quick', shown: r.samples ? 1 : 0, full: !r.draft, fresh: r.fresh, ...(held ? { held } : {}) };
    }
    this.six?.rest();
    this.frame(now);
    this.heldDrawn = '';
    if (!this.older(g)) { this.pump('maps', () => { this.older(g); }); return null; }
    const gl = this.gl, wk = this.work, st = this.studio;
    if (o.again) st.drawn = '';
    // (D909) While a final picture is made, the 3D waits and the quick picture follows the dials (its slices shared
    // with the final picture's): on a graphics card too, the low 3D being the 3D.
    const held = this.finals.size > 0;
    const draft = held ? 'quick' : o.draft ?? (this.soft ? 'quick' : 'low');
    const full = shotOf(view, k), shape = volumeKey(g);
    const key = `${shape}|${shotKey(full)}|${lightKey(look)}`;
    if (this.facing && !o.again && st.rest?.key === key) return { ...st.rest.frame, fresh: false };
    // (Moving until 0.3 s after the last change, or two and a half frames where frames are slower: a dial dragged on
    // a computer without a graphics card is not taken for one at rest between two of its frames.)
    if (now - st.last < 2000 && now - wk.changed < 2000) st.gap = st.gap * 0.6 + (now - st.last) * 0.4;
    st.last = now;
    const hold = Math.max(DESIGN_MOVING_MS, Math.min(1500, st.gap * 2.5)), moving = this.pace(key, now, hold);
    // (Without a graphics card the resting 3D is drawn with its fewest pixels, so that it sharpens in good time; since
    // D900 a slice at a time, so that a dial taken meanwhile answers at once. The quick picture is drawn at full size
    // at rest, a slice at a time too.)
    if (draft === 'quick') wk.level = PACE_LEVELS.length - 1;
    const cap = Math.min(1, Math.sqrt(QUICK_PIXELS / (full.width * full.height)));
    const whole = scaledShot(full, cap);
    // The draft's size: the quick picture while moving as large as it can be drawn in about 40 ms (from how long it took
    // before), at rest the whole picture's; the low 3D about 0.6 million pixels.
    const f = draft === 'low' ? Math.min(1, Math.sqrt(LOW_PIXELS / (whole.width * whole.height)))
      : !moving ? 1 : QUICK_SCALES.find((x) => (whole.width * whole.height * x * x * 1.1) / 1e6 * st.quickMs <= QUICK_BUDGET) ?? QUICK_SCALES[QUICK_SCALES.length - 1];
    // The maps: the full ones once painted (at rest, a strip or two a frame); until then, and while the shape moves, the
    // draft maps (for the quick picture, drawn small while moving, 256², a quarter of the time of 512²).
    let big = !held && this.prepared && this.prepared.key === shape && this.prepared.done ? this.prepared : null;
    // (Begun once the studio has rested a moment longer than a dial's pause: making them holds the page about 0.2 s
    // without a graphics card (their single stars and clouds), and a drag's next step waited for it, D906.)
    if (!big && !held && !moving && now - wk.changed >= hold + DESIGN_SETTLE_MS) big = this.prepare(g, DETAIL.work.map, 'maps');
    let dShot = scaledShot(whole, f);
    // (D909) While a final picture is made, the quick picture follows a moving dial at most a tenth of the time (its
    // draft maps and its drawing both): until then, the one before stays (the plan: "the flat picture follows only if it
    // costs under 10 %").
    if (held && moving && now < st.heldNext && st.quick.light) return { canvas: this.canvas, samples: 0, done: false, draft, shown: 0, full: false, fresh: false, held };
    const tHeld = performance.now();
    const maps = big ?? this.prepareDraft(g, draft === 'quick' ? DRAFT_MAP / 2 : DRAFT_MAP);
    if (!maps) return null;
    // Close in, a close map (D435), the quick picture's too: painted at rest, a new one starting the 3D again.
    const close = big ? this.workClose(big, full, moving) : null;
    // The draft, drawn again only when what it shows changes (moving, at the size chosen then; at rest, at full size).
    const dKey = `${key}|${maps.size}|${draft === 'quick' ? close?.id ?? 0 : 0}`;
    let draftLight: Target, draftGlow: Target | null, draftExposure: number, drawnDraft: string;
    if (draft === 'quick') {
      const q = st.quick;
      // (D909) While a final picture is made, the quick picture follows a moving dial at most a tenth of the time: the
      // one before shown until then (the plan: "the flat picture follows only if it costs under 10 %").
      if (q.for === dKey && (moving || q.whole) && q.light) dShot = q.shot!;
      else if (moving || !q.light) {
        const t0 = performance.now();
        this.quickPicture(maps, look, dShot, q, !moving, close);
        // (Its time per million pixels, the small copy's included: the read-back waits for both, the maps being painted
        // before, and at most one batch of slices: D900.)
        st.quickMs = st.quickMs * 0.6 + ((performance.now() - t0) / ((dShot.width * dShot.height * 1.1) / 1e6)) * 0.4;
        if (held) { const spent = performance.now() - tHeld; st.heldNext = performance.now() + spent * 10; this.heldSpent += spent; }
        q.for = dKey; q.shot = dShot; q.whole = !moving; q.drawn = ++st.quickDrawn;
        st.quickJob = null;
      } else {
        // At rest, the picture at full size a slice at a time (D900; 0.5–0.8 s in one go in the test browser), the one
        // before shown meanwhile.
        const r = st.quickNext;
        if (this.quickSlice(maps, look, dShot, r, close, dKey, now)) {
          r.for = dKey; r.shot = dShot; r.whole = true; r.drawn = ++st.quickDrawn;
          st.quickNext = q; st.quick = r; st.quickJob = null;
        } else dShot = q.shot!;
      }
      const qq = st.quick;
      if (look.glow > 0 && qq.blurred !== qq.drawn) { this.blurGlow(qq.small!, qq.glow!, qq.tmp!); qq.blurred = qq.drawn; }
      // (Look 4: the design's one exposure, metered once the studio has rested long enough for its picture at full size:
      // not between a dial's steps, D906.)
      draftLight = qq.light!; draftGlow = look.glow > 0 ? qq.glow : null; draftExposure = maps.look >= 4 ? this.designExposure(g, look, !moving && qq.whole && qq.for === dKey ? 'slice' : 'last') : qq.exposure; drawnDraft = `q${qq.drawn}`;
    } else {
      if (!st.low || st.low.sample.w !== dShot.width || st.low.sample.h !== dShot.height) { this.freeAccumulator(st.low); st.low = this.accumulator(dShot.width, dShot.height, false); }
      const low = st.low;
      if (low.key !== dKey) { low.key = dKey; low.n = 0; }
      // (A slice a frame, D900; a sample of a view just left finished and shown rather than dropped.)
      if (low.n < 1 && this.sampleSlice('low', low, { key: dKey, p: maps, look, shot: dShot, x0: 0, y0: 0, detail: 'work', background: true, close: null }, true, now)) st.lowDrawn++;
      if (low.shot) dShot = low.shot;
      if (moving || !big) {
        // (Its exposure and glow from the small copy of what it shows; kept at rest, when the small copy is the 3D's.)
        const sm = this.smallStep(maps, look, full, dKey);
        st.lowExposure = sm.exposure;
      }
      draftLight = this.mean(low); draftGlow = look.glow > 0 && wk.small ? wk.small.glow : null; draftExposure = maps.look >= 4 ? this.designExposure(g, look, !moving && low.n >= 1 ? 'slice' : 'last') : st.lowExposure;
      drawnDraft = `l${st.lowDrawn}|${wk.small?.blurred}`;
    }
    /** What a frame shows: when it is what the canvas holds already, the canvas is left as it is (`fresh` false). */
    const shows = (what: string): boolean => {
      const d = `${what}|${look.exposure}|${look.glow}`;
      if (d === st.drawn) return false;
      st.drawn = d;
      return true;
    };
    /** (D3030) A frame at rest noted, if its draft is whole: the one that stays while a picture from above is waited for. */
    const rests = (frame: DesignFrame): DesignFrame => { st.rest = !moving && (draft === 'low' || (st.quick.whole && st.quick.for === dKey)) ? { key, frame } : null; return frame; };
    const fit = (s: GalaxyShot) => { if (this.canvas.width !== s.width || this.canvas.height !== s.height) { this.canvas.width = s.width; this.canvas.height = s.height; } };
    if (moving || !big) {
      const fresh = shows(`d|${drawnDraft}|${draftExposure}`);
      if (fresh) { fit(dShot); this.display(draftLight, draftGlow, look, draftExposure, dShot, 0, 0, false, null, 7, GRAIN, { p: maps, sky: true }); }
      return rests({ canvas: this.canvas, samples: 0, done: false, draft, shown: 0, full: !!big, fresh, held });
    }
    // At rest: the 3D gathers light; the draft stays until it is cleaner, then one cross-fade (no samples meanwhile, so
    // that the fade is seen without a graphics card too).
    const shot = scaledShot(full, cap * PACE_LEVELS[wk.level]);
    const acc = this.workAcc(shot, `${key}|${close?.id ?? 0}`);
    const max = DETAIL.work.samples;
    // (Once a view has faded to the 3D, a close map painted later starts its samples again without the draft coming back.)
    if (st.fadeKey !== key && acc.n >= FADE_AT && wk.small?.key === `${key}|full` && wk.small.got > 0) { st.fadeKey = key; st.fadeFrom = now; }
    // (From the frame it starts in: no sample is taken in that one either, or without a graphics card the fade would be
    // over before the next frame.)
    const fade = st.fadeKey === key && acc.n >= Math.min(FADE_AT, max) ? Math.min(1, Math.max(0.02, (now - st.fadeFrom) / FADE_MS)) : 0;
    const fading = fade > 0 && fade < 1;
    // (A slice a frame: D900.)
    const dspec: SampleSpec = { key: acc.key, p: big, look, shot, x0: 0, y0: 0, detail: 'work', background: true, close };
    if (!fading && acc.n < max && !this.givesWay(acc) && this.sampleSlice('3d', acc, dspec, false, now) && acc.n > 0) this.tookSample(acc.took);
    if (!fading) this.pump('3d', () => { if (acc.key === dspec.key && acc.n < max && this.live(big, close) && !this.givesWay(acc) && this.sampleSlice('3d', acc, dspec) && acc.n > 0) this.tookSample(acc.took); });
    const sm = this.smallStep(big, look, full, `${key}|full`, !fading);
    // (Look 4: the design's one exposure for the 3D as for the drafts, D906: metered by the draft's frames before the 3D is seen.)
    const exposure = big.look >= 4 ? this.designExposure(g, look, fade > 0 ? 'slice' : 'last') : sm.exposure;
    let fresh: boolean;
    if (fade >= 1) {
      fresh = shows(`s|${acc.key}|${acc.n}|${exposure}|${sm.blurred}`);
      if (fresh) { fit(shot); this.display(this.mean(acc), look.glow > 0 ? sm.glow : null, look, exposure, shot, 0, 0, false, null, 7, GRAIN, { p: big, sky: true }); }
    } else if (fade > 0) {
      fresh = shows(`f|${fade}`);
      fit(whole);
      const t = st.sharp = this.sized(st.sharp, shot.width, shot.height, gl.RGBA8, gl.LINEAR);
      this.display(this.mean(acc), look.glow > 0 ? sm.glow : null, look, exposure, shot, 0, 0, false, t.fb, 7, GRAIN, { p: big, sky: true });
      this.lay(t, whole, 1);
      const u = st.shown = this.sized(st.shown, dShot.width, dShot.height, gl.RGBA8, gl.LINEAR);
      this.display(draftLight, draftGlow, look, draftExposure, dShot, 0, 0, false, u.fb, 7, GRAIN, { p: maps, sky: true });
      this.lay(u, whole, 1 - fade);
    } else {
      fresh = shows(`d|${drawnDraft}|${draftExposure}`);
      if (fresh) { fit(dShot); this.display(draftLight, draftGlow, look, draftExposure, dShot, 0, 0, false, null, 7, GRAIN, { p: maps, sky: true }); }
    }
    const done = fade >= 1 && acc.n >= max && this.smallDone(sm) && !this.closes.next && (big.look < 4 || this.metered(g, look));
    const frame = { canvas: this.canvas, samples: acc.n, done, draft, shown: fade, full: true, fresh }; return fading ? frame : rests(frame);
  }
  /** The Galaxy Studio's own parts (D491): its draft maps, its quick picture, its low picture, its cross-fade. */
  private studio: {
    draftMaps: Prepared | null;
    /** The quick picture shown, the next one at rest being drawn a slice at a time (D900) and how far, how many drawn. */
    quick: QuickParts; quickNext: QuickParts; quickJob: { for: string; row: number; done: boolean } | null; quickDrawn: number; quickMs: number;
    low: Accumulator | null; lowExposure: number; lowDrawn: number;
    shown: Target | null; sharp: Target | null; fadeKey: string; fadeFrom: number; drawn: string;
    /** When the last frame was asked for, and the time between frames (ms). */
    last: number; gap: number;
    /** (D909) While a final picture is made: the earliest the quick picture may be drawn again (its time a tenth of all). */
    heldNext: number;
    /** (D3030) The last frame at rest, and what it shows. */
    rest: { key: string; frame: DesignFrame } | null;
  } = { draftMaps: null, quick: quickParts(), quickNext: quickParts(), quickJob: null, quickDrawn: 0, quickMs: 120, low: null, lowExposure: 1, lowDrawn: 0, shown: null, sharp: null, fadeKey: '', fadeFrom: 0, drawn: '', last: 0, gap: 16, heldNext: 0, rest: null };

  /** A target of this size kept (or made again at another). */
  private sized(t: Target | null, w: number, h: number, format: number, filter: number): Target {
    if (t && t.w === w && t.h === h) return t;
    this.free(t);
    return this.target(w, h, format, filter);
  }
  /** A picture laid over the canvas (the whole shot's size), scaled, as `share` of what is seen there. */
  private lay(src: Target, whole: GalaxyShot, share: number): void {
    const gl = this.gl, P = this.extras().copy;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, whole.width, whole.height);
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(P.u('u_src'), 0);
    gl.uniform2f(P.u('u_size'), whole.width, whole.height);
    if (share < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, share); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
    else gl.disable(gl.BLEND);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }

  /**
   * A galaxy's draft maps (D491): `size`² (or finer ones made before), no single stars, painted at once; null if the
   * card cannot hold them. Without a graphics card it waits for them, so that the quick picture's time is its own.
   */
  private prepareDraft(g: GalaxySettings, size: number): Prepared | null {
    const st = this.studio, key = volumeKey(g);
    if (st.draftMaps && (st.draftMaps.key !== key || st.draftMaps.size < size)) { this.freePrepared(st.draftMaps); st.draftMaps = null; }
    st.draftMaps ??= this.makePrepared(g, size, 0);
    const d = st.draftMaps;
    if (!d) return null;
    // (A slice at a time, each waited for: D900.)
    if (!d.done) this.paintAll(d, d);
    return d.done ? d : null;
  }

  /**
   * The quick picture's light in a shot (D491), into a target of its size; `background`: the far galaxies behind. Rows
   * r0..r1 of it (from the top; D900: a slice at a time at rest), else the whole.
   */
  private drawQuick(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, into: Target, background: boolean, close: Painted | null, r0 = 0, r1 = into.h, core = true): void {
    const gl = this.gl, P = p.params.side ? this.fiveSide(!!p.params.smooth).quick : p.look >= 4 ? (p.params.smooth ? this.fourSmooth().quick : this.four().quick) : p.look >= 2 ? this.two().quick : this.extras().quick, q = p.params;
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
    gl.viewport(0, 0, into.w, into.h);
    const part = r0 > 0 || r1 < into.h;
    if (part) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, into.h - r1, into.w, r1 - r0); }
    gl.disable(gl.BLEND);
    gl.useProgram(P.p);
    this.camera(P, s, 0, 0, into.w, into.h, [0.5, 0.5]);
    this.galaxy(P, p, look, close);
    this.body(P, q, look);
    if (!core) gl.uniform4f(P.u('u_barI'), q.barI[0], q.barI[1], 0, q.barI[3]);
    gl.uniform1f(P.u('u_bg'), background ? look.background : 0);
    gl.uniform4f(P.u('u_quick'), thickShare(q), QUICK_STEPS, DETAIL.work.steps, 0);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (part) gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /**
   * The quick picture of a shot into its parts: its light, and its small copy's (for its glow and the exposure its light
   * calls for, read back at once: it is small and quick).
   */
  private quickPicture(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, qp: QuickParts, background = true, close: Painted | null = null): void {
    const gl = this.gl;
    qp.light = this.sized(qp.light, s.width, s.height, gl.RGBA16F, gl.NEAREST);
    this.drawQuick(p, look, s, qp.light, background, close);
    this.quickSmall(p, look, s, qp, background);
  }
  /**
   * The quick picture at rest, at full size, a slice at a time (D900), into `qp`: true once whole (with its small copy
   * and exposure, made then at once: small and quick). `forKey`: what it shows (a new one starts again).
   */
  private quickSlice(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, qp: QuickParts, close: Painted | null, forKey: string, now: number): boolean {
    const gl = this.gl, st = this.studio;
    if (!st.quickJob || st.quickJob.for !== forKey) {
      st.quickJob = { for: forKey, row: 0, done: false };
      qp.light = this.sized(qp.light, s.width, s.height, gl.RGBA16F, gl.NEAREST);
    }
    const j = st.quickJob;
    // (Done between frames: told to the frame after, D900.)
    if (j.done) return true;
    this.pump('quick', () => { if (st.quickJob === j && !j.done && this.live(p, close)) this.quickSlice(p, look, s, qp, close, forKey, performance.now()); });
    const ms = this.allow('quick', now);
    if (!ms) return false;
    if (j.row < s.height) {
      const per = this.costs.unit('quick'), n = sliceRows(j.row, s.height, s.width, ms, per, null);
      this.drawQuick(p, look, s, qp.light!, true, close, j.row, j.row + n);
      this.sent([{ kind: 'quick', est: n * s.width * per, units: n * s.width }]);
      j.row += n;
      if (j.row < s.height) return false;
    }
    this.quickSmall(p, look, s, qp, true);
    j.done = true;
    return true;
  }
  /** The quick picture's small copy (its glow and the exposure its light calls for, read back at once: it is small and quick). */
  private quickSmall(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, qp: QuickParts, background: boolean): void {
    const gl = this.gl;
    // (Its small copy as the 3D's; while moving (drawn without the far galaxies), smaller: its glow a little softer. Without
    // the close map, as the 3D's small copies are: look 2's compact clouds, sharper in a close map, set the exposure
    // otherwise, D904.)
    const ss = scaledShot(s, (background ? SMALL_SIZE : SMALL_SIZE * 0.66) / Math.max(s.width, s.height));
    qp.small = this.sized(qp.small, ss.width, ss.height, gl.RGBA16F, gl.LINEAR);
    qp.glow = this.sized(qp.glow, ss.width, ss.height, gl.RGBA16F, gl.LINEAR);
    qp.tmp = this.sized(qp.tmp, ss.width, ss.height, gl.RGBA16F, gl.LINEAR);
    this.drawQuick(p, look, ss, qp.small, false, null);
    const light = new Float32Array(ss.width * ss.height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, qp.small.fb);
    gl.readPixels(0, 0, ss.width, ss.height, gl.RGBA, gl.FLOAT, light);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    qp.exposure = meterLight(light);
  }

  /**
   * The quick picture of a view at once (D491: for the tests, beside `still`), with the full maps: on this object's
   * canvas until the next call; null if the card cannot draw it.
   */
  quick(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number): OffscreenCanvas | null {
    if (!this.ok) return null;
    if (draws6(g)) return this.thumb(g, look, view);
    const p = this.prepare(g, DETAIL.work.map, null);
    if (!p) return null;
    const shot = shotOf(view, k), qp = this.quickOwn;
    this.quickPicture(p, look, shot, qp, true, this.closeAtOnce(p, shot));
    if (look.glow > 0) this.blurGlow(qp.small!, qp.glow!, qp.tmp!);
    if (this.canvas.width !== shot.width || this.canvas.height !== shot.height) { this.canvas.width = shot.width; this.canvas.height = shot.height; }
    this.display(qp.light!, look.glow > 0 ? qp.glow : null, look, p.look >= 4 ? this.designExposure(g, look) : qp.exposure, shot, 0, 0, false, null, 7, GRAIN, { p, sky: true });
    return this.canvas;
  }
  private quickOwn: QuickParts = quickParts();

  /**
   * (D913) A small picture of a galaxy at once: a starting point, a variation, My galaxies (the
   * plan, section 4: "variations, hovers and snapshots use a small lane of their own"). The quick picture from small maps
   * of its own (256², no single stars), with the design's one exposure; the working view's maps are left alone. On a
   * canvas of its own; null if the card cannot draw it.
   */
  thumb(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, o: { over?: boolean; alpha?: boolean } = {}): OffscreenCanvas | null {
    if (!this.ok) return null;
    // (D3014) Those of look 6 are made before (`thumbSoon`).
    if (draws6(g)) return this.smallKept.get(this.smallKey(g, look, shotOf(view, 1), o)) ?? null;
    const key = volumeKey(g), made = this.smallKept.get(smallKeyOf(g, look, shotOf(view, 1))); if (made) return made;
    if (this.thumbMaps && this.thumbMaps.key !== key) { this.freePrepared(this.thumbMaps); this.thumbMaps = null; }
    this.thumbMaps ??= this.makePrepared(g, THUMB_MAP, 0);
    const p = this.thumbMaps;
    if (!p) return null;
    if (!p.done) this.paintAll(p, p);
    if (!p.done) return null;
    const shot = shotOf(view, 1), qp = this.thumbOwn;
    this.quickPicture(p, look, shot, qp, true, null);
    if (look.glow > 0) this.blurGlow(qp.small!, qp.glow!, qp.tmp!);
    // (Look 4's one exposure as the design's is found, face on, from its own small maps: the working view's metering is
    // left alone. The design's own where it is known already.)
    const exposure = p.look >= 4 ? this.exposures.get(exposureKey(g, look)) ?? this.thumbExposure(g, p, look) : qp.exposure;
    if (this.canvas.width !== shot.width || this.canvas.height !== shot.height) { this.canvas.width = shot.width; this.canvas.height = shot.height; }
    this.display(qp.light!, look.glow > 0 ? qp.glow : null, look, exposure, shot, 0, 0, false, null, 7, GRAIN, { p, sky: true });
    if (!this.ok) return null;
    const out = new OffscreenCanvas(shot.width, shot.height);
    out.getContext('2d')!.drawImage(this.canvas, 0, 0);
    return out;
  }
  /** A small picture's exposure (look 4): its light face on, metered as `designExposure` meters a design's. */
  private thumbMeter(p: Prepared, look: GalaxyAppearance): number {
    const gl = this.gl, size = SMALL_SIZE, shot = faceShot(size, pictureExtent(p.model));
    const light = this.target(size, size, gl.RGBA16F, gl.NEAREST);
    try {
      this.drawQuick(p, look, shot, light, false, null, 0, size, false);
      const px = new Float32Array(size * size * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, light.fb);
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return meterLight(px);
    } finally {
      this.free(light);
    }
  }
  /**
   * (D918) A small picture's exposure as `designExposure` finds a design's: a galaxy with rings or a burst metered as
   * without them (from small maps of its own, made and let go), its brightest pixels' limit from itself; else as before.
   */
  private thumbExposure(g: GalaxySettings, p: Prepared, look: GalaxyAppearance): number {
    const base = meterBase(g);
    if (!base) return this.thumbMeter(p, look);
    const ef = this.thumbMeter(p, look), cap = METER.white / Math.max(lastMeter.top, 1e-6);
    const pb = this.makePrepared(base, THUMB_MAP, 0);
    if (!pb) return ef;
    try {
      this.paintAll(pb, pb);
      return pb.done ? Math.max(METER.least, Math.min(this.thumbMeter(pb, look), cap)) : ef;
    } finally {
      this.freePrepared(pb);
    }
  }
  private thumbOwn: QuickParts = quickParts();
  /** (D3030) `thumb`'s picture, to the last bit, in slices beside the views; `thumb` has it then. (Maps of its own, kept for the next picture of the same galaxy.) */
  private smallMaps: Prepared | null = null;
  private async thumbMade(g: GalaxySettings, look: GalaxyAppearance, shot: GalaxyShot): Promise<OffscreenCanvas | null> {
    const name = smallKeyOf(g, look, shot), had = this.smallKept.get(name); if (had) return had;
    if (!(await this.each(never, () => this.older(g)))) return null;
    if (this.smallMaps && this.smallMaps.key !== volumeKey(g)) { this.freePrepared(this.smallMaps); this.smallMaps = null; }
    if (!(await this.each(never, () => this.partsThere(g, THUMB_MAP, 0)))) return null;
    const p = (this.smallMaps ??= this.makePrepared(g, THUMB_MAP, 0)); if (!p || !(await this.each(never, () => this.paintSlice(p, p, 'small')))) return null;
    const c = await this.quickMade(p, look, shot, true, async (own) => (p.look >= 4 ? this.exposures.get(exposureKey(g, look)) ?? (await this.smallExposure(g, p, look)) : own));
    if (c) { this.smallKept.set(name, c); if (this.smallKept.size > 60) this.smallKept.delete(this.smallKept.keys().next().value!); } return c;
  }
  /** (D3030) `face`'s, likewise. */
  private async faceMade(g: GalaxySettings, look: GalaxyAppearance, size: number): Promise<{ canvas: OffscreenCanvas; extent: number } | null> {
    if (!(await this.each(never, () => this.older(g), true))) return null;
    if (!(await this.each(never, () => (this.prepared?.key === volumeKey(g) && this.prepared.size >= DETAIL.work.map) || this.partsThere(g, DETAIL.work.map, STAR_COUNT), true))) return null;
    const mine = !(this.prepared?.key === volumeKey(g) && this.prepared.size >= DETAIL.work.map), p = mine ? this.makePrepared(g, DETAIL.work.map, STAR_COUNT) : this.prepared, over = (): boolean => !mine && this.prepared !== p; if (!p) return null;
    try {
      if (!(await this.each(over, () => this.paintSlice(p, p, 'small'), true))) return null;
      const extent = pictureExtent(p.model), canvas = await this.quickMade(p, look, faceShot(size, extent), false, async (own) => {
        if (p.look >= 4 && !(await this.each(over, () => { if (!this.metered(g, look)) this.designExposure(g, look, 'ahead'); return this.metered(g, look); }, true))) return null;
        return p.look >= 4 ? this.designExposure(g, look) : own;
      }, over);
      return canvas && { canvas, extent };
    } finally {
      // (painted whole, they are the working view's from now on: the map that opens shows this very galaxy)
      const had = this.prepared, same = had?.key === p.key;
      if (mine && this.ok) { if (p.done && !this.finals.size && !(same && had!.size >= p.size)) { this.freePrepared(had); if (!same) this.freeCloses(); this.prepared = p; } else this.freePrepared(p); }
    }
  }
  /** (D3030) A quick picture on a canvas of its own (`small`: a small one, the far galaxies behind it and the camera's grain on it; else a face, with its single stars). */
  private async quickMade(p: Prepared, look: GalaxyAppearance, shot: GalaxyShot, small: boolean, exposed: (own: number) => Promise<number | null>, over = never): Promise<OffscreenCanvas | null> {
    const gl = this.gl, who = 'small', first = !small, each = (step: () => boolean): Promise<boolean> => this.each(over, step, first), ss = scaledShot(shot, (small ? SMALL_SIZE : SMALL_SIZE * 0.66) / Math.max(shot.width, shot.height)), light = this.target(shot.width, shot.height, gl.RGBA16F, gl.NEAREST), out = this.target(shot.width, shot.height, gl.RGBA8, gl.NEAREST), [few, glow, tmp] = [0, 1, 2].map(() => this.target(ss.width, ss.height, gl.RGBA16F, gl.LINEAR));
    try {
      if (!(await each(this.rowsOf(who, p, look, shot, light, small)))) return null;
      let star = small ? p.starCount : 0;
      if (!(await each(() => {
        if (star >= p.starCount) return true;
        const ms = this.allow(who); if (!(ms > 0)) return false;
        const per = this.costs.unit('stars'), n = sliceUnits(p.starCount - star, ms, per); this.starsTo(p, look, shot, light, 0, 0, 'work', 1, star, n); this.sent([{ kind: 'stars', est: n * per, units: n }]); star += n; return star >= p.starCount;
      }))) return null;
      if (!(await each(this.rowsOf(who, p, look, ss, few, false)))) return null;
      const px = await this.lightOf(few, over, first); if (!px) return null;
      const exposure = await exposed(meterLight(px)); if (exposure === null) return null;
      if (look.glow > 0) this.blurGlow(few, glow, tmp);
      if (!(await each(() => this.landed()))) return null;
      // (developed into a target of its own and read once it is there, its rows upwards: taken from the canvas, a picture from above held the page a sixth of a second)
      this.display(light, look.glow > 0 ? glow : null, look, exposure, shot, 0, 0, false, out.fb, 7, small ? GRAIN : 0, { p, sky: small });
      const w = shot.width, h = shot.height, up = await this.readOf(out, over, new Uint8Array(w * h * 4), first); if (!up || !this.ok) return null;
      const c = new OffscreenCanvas(w, h), down = new Uint8ClampedArray(up.length); for (let y = 0; y < h; y++) down.set(up.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
      c.getContext('2d')!.putImageData(new ImageData(down, w, h), 0, 0); return c;
    } finally { if (this.ok) for (const t of [light, out, few, glow, tmp]) this.free(t); }
  }
  /** (D3030) `thumbExposure`'s, likewise. */
  private async smallExposure(g: GalaxySettings, p: Prepared, look: GalaxyAppearance): Promise<number | null> {
    const base = meterBase(g), full = await this.smallMeter(p, look); if (!base || !full) return full && full[0];
    if (!(await this.each(never, () => this.partsThere(base, THUMB_MAP, 0)))) return null;
    const pb = this.makePrepared(base, THUMB_MAP, 0); if (!pb) return full[0];
    try { if (!(await this.each(never, () => this.paintSlice(pb, pb, 'small')))) return null; const b = await this.smallMeter(pb, look); return b && Math.max(METER.least, Math.min(b[0], METER.white / Math.max(full[1], 1e-6))); } finally { if (this.ok) this.freePrepared(pb); }
  }
  private async smallMeter(p: Prepared, look: GalaxyAppearance): Promise<[number, number] | null> {
    const light = this.target(SMALL_SIZE, SMALL_SIZE, this.gl.RGBA16F, this.gl.NEAREST);
    try { if (!(await this.each(never, this.rowsOf('small', p, look, faceShot(SMALL_SIZE, pictureExtent(p.model)), light, false, false)))) return null; const px = await this.lightOf(light, never); if (!px) return null; const e = meterLight(px); return [e, lastMeter.top]; } finally { if (this.ok) this.free(light); }
  }
  private thumbMaps: Prepared | null = null;

  /**
   * The galaxy in a view at once, with `samples` samples (an export's frame, a poster): on this object's canvas until
   * the next call; null if the card cannot draw it. The maps are made first if need be (which takes a moment once).
   */
  still(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number, alpha: boolean, samples = 24): OffscreenCanvas | null {
    if (!this.ok) return null;
    // (D3014: a galaxy of look 6 is never drawn at once: what `thumbSoon` made, or the caller's flat picture.)
    if (draws6(g)) return this.thumb(g, look, view, { over: true, alpha });
    const gl = this.gl, shot = shotOf(view, k); if (this.stillHad?.key === stillKey(g, look, shot, alpha, samples)) return this.stillHad.canvas;
    const p = this.prepare(g, DETAIL.work.map, null);
    if (!p) return null;
    // (Its own targets, so that the working view's samples are kept.)
    const st = this.stillParts;
    if (!st.acc || st.acc.sample.w !== shot.width || st.acc.sample.h !== shot.height) { this.freeAccumulator(st.acc); st.acc = this.accumulator(shot.width, shot.height, false); }
    const ss = this.small(shot);
    if (!st.small || st.small.acc.sample.w !== ss.width || st.small.acc.sample.h !== ss.height) { this.freeSmall(st.small); st.small = this.smallCopy(ss.width, ss.height); }
    const a = st.acc, sm = st.small;
    a.n = 0; sm.acc.n = 0;
    // (Each sample a slice at a time, each waited for: D900.)
    for (let i = 0; i < Math.max(1, Math.min(samples, 12)); i++) this.sampleAll(sm.acc, { key: 'still', p, look, shot: ss, x0: 0, y0: 0, detail: 'work', background: false, close: null });
    if (look.glow > 0) this.blurGlow(this.mean(sm.acc), sm.glow, sm.tmp);
    const t = this.mean(sm.acc), light = new Float32Array(t.w * t.h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, light);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // (Look 4: the design's one exposure, D906.)
    const exposure = p.look >= 4 ? this.designExposure(g, look) : meterLight(light);
    // (Close in, a close map, painted at once: D435.)
    const close = this.closeAtOnce(p, shot);
    for (let i = 0; i < Math.max(1, samples); i++) this.sampleAll(a, { key: 'still', p, look, shot, x0: 0, y0: 0, detail: 'work', background: !alpha, close });
    if (this.canvas.width !== shot.width || this.canvas.height !== shot.height) { this.canvas.width = shot.width; this.canvas.height = shot.height; }
    this.display(this.mean(a), look.glow > 0 ? sm.glow : null, look, exposure, shot, 0, 0, alpha, null, 7, GRAIN, { p, sky: !alpha });
    return this.canvas;
  }
  private stillParts: { acc: Accumulator | null; small: Small | null } = { acc: null, small: null };
  /**
   * (D3030) `still`'s picture made before it is asked for, in slices, the page and the views going on meanwhile; `still` has it then, the same to the last bit (it keeps the last one made so). At once it
   * held the page for two minutes without a graphics card, for the estimate of a shot's size alone. One after the other; `gone`: nobody wants it any more. If its galaxy's maps are taken from it, or the card is lost, `still` makes it as before.
   */
  stillSoon(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number, alpha: boolean, samples = 24, gone: () => boolean = () => false): Promise<void> {
    if (draws6(g)) return this.thumbSoon(g, look, view, { over: true, alpha }).then(() => undefined);
    return this.after(() => this.stillMade(g, look, shotOf(view, k), alpha, samples, gone)).then(() => undefined);
  }
  private lines: Promise<unknown>[] = [Promise.resolve(), Promise.resolve()];
  /** (D3030) How many pictures are being made beside the views; a view at rest that shows something by now waits with its next samples until they are there: they had the card for themselves when they held the page. */
  private asides = 0;
  /** (D3030) When a map's view of a look before was last drawn, and whether it showed something: until it does the pictures made beside it wait. */
  private olderView = { at: -1e9, there: true };
  private givesWay(a: Accumulator): boolean { return this.asides > 0 && a.n > 0; }
  /**
   * (D3030) How many pictures from above are being made (the studio closes once its galaxy's is there: somebody waits). They go before a render and before every other picture made beside the views, and the
   * studio's own picture stays as it is meanwhile: it took the card's time from what it waited for (14 s for 4), and behind a render the click waited for the whole of it.
   */
  private facing = 0;
  /**
   * (D3030) A step of a picture made beside the views, again and again until it says that it is done; false: `over`, nobody wants it any more. `first`: a picture from above, which somebody waits for. The others
   * wait for that, for a view that moves and for one that has nothing to show yet; beside a final picture they share the card with it (waiting for it, a list stayed empty for as long as a render took).
   */
  private async each(over: () => boolean, step: () => boolean, first = false): Promise<boolean> {
    for (;;) {
      if (over() || !this.ok) return false;
      const now = performance.now(), view = this.olderView;
      if ((first || (!this.facing && now - this.work.changed >= MOVING_MS && (view.there || now - view.at > 1000))) && step()) return true;
      await new Promise<void>((r) => setTimeout(r, 0)); this.tick++;
    }
  }
  private stillHad: { key: string; canvas: OffscreenCanvas } | null = null;
  /** (D3030) Pictures of the looks before made beside the views: one after the other, the small ones (`line` 1) in a line of their own, for a still can take minutes. */
  private after<T>(f: () => Promise<T>, line = 0): Promise<T | null> { const p = this.lines[line].then(() => { this.asides++; return f().finally(() => { this.asides--; }); }).catch((e) => { if (this.ok) console.warn('A picture of a galaxy could not be made ahead:', e); return null; }); this.lines[line] = p; return p; }
  /** (D3030) A quick picture's rows drawn into a target, a slice at each turn: true once all are there. */
  private rowsOf(who: string, p: Prepared, look: GalaxyAppearance, s: GalaxyShot, into: Target, background: boolean, core = true): () => boolean {
    let r = 0; return () => {
      const ms = this.allow(who); if (!(ms > 0)) return false;
      const per = this.costs.unit('quick'), n = sliceRows(r, into.h, into.w, ms, per, null); this.drawQuick(p, look, s, into, background, null, r, r + n, core); this.sent([{ kind: 'quick', est: n * into.w * per, units: n * into.w }]); r += n; return r >= into.h;
    };
  }
  /** (D3030) A target's light, read once the card has it; null: `over`. */
  private lightOf(t: Target, over: () => boolean, first = false): Promise<Float32Array | null> { return this.readOf(t, over, new Float32Array(t.w * t.h * 4), first); }
  /** (D3030) What a target holds, likewise, into `px`: its light, or the colours of one of eight bits. */
  private async readOf<T extends Float32Array | Uint8Array>(t: Target, over: () => boolean, px: T, first = false): Promise<T | null> {
    const gl = this.gl, b = gl.createBuffer()!;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, px.byteLength, gl.STREAM_READ); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.readPixels(0, 0, t.w, t.h, gl.RGBA, px instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.FLOAT, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!; gl.flush();
    try { if (!(await this.each(over, () => gl.clientWaitSync(f, 0, 0) !== gl.TIMEOUT_EXPIRED, first))) return null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return px; } finally { gl.deleteSync(f); gl.deleteBuffer(b); }
  }
  private async stillMade(g: GalaxySettings, look: GalaxyAppearance, shot: GalaxyShot, alpha: boolean, samples: number, gone: () => boolean): Promise<void> {
    const key = stillKey(g, look, shot, alpha, samples); if (gone() || !this.ok || this.stillHad?.key === key || !(await this.each(gone, () => this.older(g)))) return;
    // (the working view's maps, if they are this galaxy's; else maps of its own, let go of at the end)
    if (!(await this.each(gone, () => (this.prepared?.key === volumeKey(g) && this.prepared.size >= DETAIL.work.map) || this.partsThere(g, DETAIL.work.map, STAR_COUNT)))) return;
    const mine = !(this.prepared?.key === volumeKey(g) && this.prepared.size >= DETAIL.work.map), p = mine ? this.makePrepared(g, DETAIL.work.map, STAR_COUNT) : this.prepared; if (!p) return;
    const who = 'still', ss = this.small(shot), sm = this.smallCopy(ss.width, ss.height), a = this.accumulator(shot.width, shot.height, false); sm.key = sm.acc.key = `${who} small`; a.key = who;
    let own: CloseMap | null = null; const each = (step: () => boolean): Promise<boolean> => this.each(() => gone() || (!mine && this.prepared !== p), step);
    try {
      if (!(await each(() => this.paintSlice(p, p, who)))) return;
      for (let i = 0; i < Math.max(1, Math.min(samples, 12)); i++) if (!(await each(() => this.sampleSlice(who, sm.acc, { key: sm.key, p, look, shot: ss, x0: 0, y0: 0, detail: 'work', background: false, close: null })))) return;
      if (look.glow > 0) this.blurGlow(this.mean(sm.acc), sm.glow, sm.tmp);
      if (p.look >= 4) { if (!(await each(() => { if (!this.metered(g, look)) this.designExposure(g, look, 'ahead'); return this.metered(g, look); }))) return; }
      else { this.meterStart(sm); if (!(await each(() => { this.meterPoll(sm); return !sm.fence; }))) return; }
      const want = closeWanted(shot, 0, 0, shot.width, shot.height, p.params, p.texel); let close: CloseMap | null = null;
      if (want) {
        close = !mine && this.closes.still?.done && closeHolds(this.closes.still, want) ? this.closes.still : this.closeMap(p, want.rect, CLOSE_SIZE);
        if (close && close !== this.closes.still) { own = close; if (!(await each(() => this.paintSlice(p, close!, who)))) return; if (!mine) { this.freeClose(this.closes.still); this.closes.still = close; own = null; } }
      }
      const held = (): boolean => !close || close === own || close === this.closes.still;
      for (let i = 0; i < Math.max(1, samples); i++) if (!(await each(() => !held() || this.sampleSlice(who, a, { key: a.key, p, look, shot, x0: 0, y0: 0, detail: 'work', background: !alpha, close }))) || !held()) return;
      // (what is drawn on the canvas is waited for: once the card has done all it was given)
      if (!(await each(() => this.landed()))) return;
      if (this.canvas.width !== shot.width || this.canvas.height !== shot.height) { this.canvas.width = shot.width; this.canvas.height = shot.height; }
      this.display(this.mean(a), look.glow > 0 ? sm.glow : null, look, p.look >= 4 ? this.designExposure(g, look) : sm.exposure, shot, 0, 0, alpha, null, 7, GRAIN, { p, sky: !alpha });
      const canvas = new OffscreenCanvas(shot.width, shot.height); canvas.getContext('2d')!.drawImage(this.canvas, 0, 0); if (this.ok) this.stillHad = { key, canvas };
    } finally { if (this.ok) { this.freeAccumulator(a); this.freeSmall(sm); this.freeClose(own); if (mine) this.freePrepared(p); } }
  }

  /**
   * The galaxy seen straight down (D901): the face-on picture kept with a studio galaxy at Use or Apply, for computers
   * without 3D graphics, which lay it on the galactic plane as they laid the flat picture. Its light as the quick picture
   * draws it from above (within half a level in 255 of the 3D's there, D491), drawn a band of rows at a time, each waited
   * for (D900); the single stars over it, once; its exposure from its own light and its glow from its small copy, as a
   * still's. Without the far galaxies behind it (a picture laid flat would carry them with it as it tilts) and without
   * grain. `size` px square, `extent` light-years from its middle to each side. On a canvas of its own; null if the card
   * cannot draw it.
   */
  face(g: GalaxySettings, look: GalaxyAppearance, size = FACE_SIZE): { canvas: OffscreenCanvas; extent: number } | null {
    if (!this.ok) return null;
    const gl = this.gl, p = this.prepare(g, DETAIL.work.map, null);
    if (!p) return null;
    const extent = pictureExtent(p.model), shot = faceShot(size, extent), qp = quickParts();
    try {
      const light = qp.light = this.target(size, size, gl.RGBA16F, gl.NEAREST);
      for (let r = 0; r < size; r += FACE_ROWS) {
        this.drawQuick(p, look, shot, light, false, null, r, Math.min(size, r + FACE_ROWS));
        waitFor(gl, light.fb);
      }
      const per = Math.ceil(p.starCount / 8);
      for (let first = 0; first < p.starCount; first += per) { this.starsTo(p, look, shot, light, 0, 0, 'work', 1, first, Math.min(per, p.starCount - first)); waitFor(gl, light.fb); }
      this.quickSmall(p, look, shot, qp, false);
      if (look.glow > 0) this.blurGlow(qp.small!, qp.glow!, qp.tmp!);
      if (this.canvas.width !== size || this.canvas.height !== size) { this.canvas.width = size; this.canvas.height = size; }
      this.display(light, look.glow > 0 ? qp.glow : null, look, p.look >= 4 ? this.designExposure(g, look) : qp.exposure, shot, 0, 0, false, null, 7, 0, { p, sky: false });
      // (A card lost meanwhile drew nothing: no picture rather than a black one, D900.)
      if (!this.ok) return null;
      const out = new OffscreenCanvas(size, size);
      out.getContext('2d')!.drawImage(this.canvas, 0, 0);
      return { canvas: out, extent };
    } finally {
      this.free(qp.light); this.free(qp.small); this.free(qp.glow); this.free(qp.tmp);
    }
  }
  /** A still's close map for a shot (D435), painted at once; null where the whole galaxy's map will do. */
  private closeAtOnce(p: Prepared, shot: GalaxyShot): CloseMap | null {
    const want = closeWanted(shot, 0, 0, shot.width, shot.height, p.params, p.texel);
    if (!want) return null;
    if (!(this.closes.still?.done && closeHolds(this.closes.still, want))) {
      this.freeClose(this.closes.still);
      this.closes.still = this.closeMap(p, want.rect, CLOSE_SIZE);
      if (this.closes.still) this.paintAll(p, this.closes.still);
    }
    return this.closes.still;
  }

  /** (D3030) Whether one of look 6's programs is still in the making. */
  get making6(): boolean { return !!this.six?.making; }
  over(): void { this.six?.clear(); this.lost = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }

  /**
   * The computer test's part on the card (D900): each piece of the work done as the studio does it, in slices, each
   * waited for and timed (ms). A drawing program built anew (unlike any built before, so that no store of built
   * programs answers) and used once: what a new kind of part costs. The face-on maps of a new shape at `map` texels.
   * A sample of the shot at working detail, twice (its first slices sized by the costs known so far, the second by its
   * rows' own); its small copy's; the quick picture at once; a 512² tile at render detail. Then the most memory a
   * studio beside a big picture holds (`memory` MiB), asked for in 64 MiB pieces, each filled; how much it held. The
   * costs measured are kept for this card's first slices next time.
   */
  cardTest(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number, o: { map?: number; memory?: number } = {}): GalaxyCardTimes | null {
    if (!this.ok) return null;
    const gl = this.gl, size = o.map ?? DETAIL.work.map;
    const before = {} as Record<SliceKind, number>;
    for (const kind of ['work', 'render', 'map', 'stars', 'quick'] as const) before[kind] = this.costs.unit(kind);
    const p = this.makePrepared(g, size, STAR_COUNT);
    if (!p) return null;
    const shot = shotOf(view, k), ss = this.small(shot);
    const a = this.accumulator(shot.width, shot.height, false), sm = this.accumulator(ss.width, ss.height, false);
    const tile = this.accumulator(512, 512, false), light = this.target(shot.width, shot.height, gl.RGBA16F, gl.NEAREST);
    const held: Target[] = [];
    try {
      a.key = 'test'; sm.key = 'test'; tile.key = 'test';
      const spec = (x: Accumulator, s: GalaxyShot, detail: GalaxyDetail, maps = p): SampleSpec => ({ key: x.key, p: maps, look, shot: s, x0: 0, y0: 0, detail, background: true, close: null });
      // (The drawing programs' first use, made when the 3D was: what is left of it waited for.)
      let t0 = performance.now();
      waitFor(gl, a.sample.fb);
      const firstUse = performance.now() - t0;
      // A new kind of part: a drawing program unlike any built before (its last line changed, so that no store of built
      // programs answers), built and used for a few rows of the picture.
      t0 = performance.now();
      const built = this.program(GLSL.FULLSCREEN_VS, GLSL.VOLUME_FS.replace('  o = vec4(L, (T.r + T.g + T.b) / 3.0);', `  o = vec4(L * ${(1 + Math.random() * 1e-3).toFixed(7)}, (T.r + T.g + T.b) / 3.0);`), 'volume (timed)');
      this.volumeRows(p, look, shot, a, 0, 0, 'work', true, null, 1, Math.floor(shot.height / 2), Math.floor(shot.height / 2) + 2, built);
      waitFor(gl, a.sample.fb);
      const program = performance.now() - t0;
      gl.deleteProgram(built.p);
      // The maps of a new shape.
      const maps = this.paintAll(p, p);
      // The first pass over new maps, at a quarter of the size each way (without a graphics card the card prepares maps it
      // has painted the first time they are read: 0.15 to 3.5 s, measured, once a shape; not a slice's cost).
      const q = this.accumulator(Math.max(1, shot.width >> 2), Math.max(1, shot.height >> 2), false);
      q.key = 'first pass';
      t0 = performance.now();
      this.sampleAll(q, { key: q.key, p, look, shot: scaledShot(shot, 0.25), x0: 0, y0: 0, detail: 'work', background: true, close: null }, false);
      const firstPass = performance.now() - t0;
      this.freeAccumulator(q);
      // A sample, twice; its small copy.
      const firstSample = this.sampleAll(a, spec(a, shot, 'work'));
      const sample = this.sampleAll(a, spec(a, shot, 'work'));
      const small = this.sampleAll(sm, spec(sm, ss, 'work'));
      // The quick picture at once.
      waitFor(gl, light.fb);
      t0 = performance.now();
      this.drawQuick(p, look, shot, light, true, null);
      waitFor(gl, light.fb);
      const quick = performance.now() - t0;
      this.costs.learn('quick', quick, shot.width * shot.height);
      // A tile at render detail, where the picture's middle is.
      const ts: GalaxyShot = { ...shot, centre: [256, 256], width: 512, height: 512 };
      const render = this.sampleAll(tile, spec(tile, ts, 'render'));
      // Memory: pieces of 64 MiB, each filled (a card gives memory only when it is used), until one fails.
      let mib = 0;
      const want = o.memory ?? 704;
      while (gl.getError() !== gl.NO_ERROR) { /* (errors before this, set aside) */ }
      while (mib < want) {
        let t: Target;
        try { t = this.target(2048, 2048, gl.RGBA32F, gl.NEAREST); } catch { break; }
        held.push(t);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        gl.viewport(0, 0, 2048, 2048);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        waitFor(gl, t.fb);
        if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) break;
        mib += 64;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const units = {} as Record<SliceKind, number>;
      for (const kind of ['work', 'render', 'map', 'stars', 'quick'] as const) units[kind] = this.costs.unit(kind);
      return { renderer: this.renderer, soft: this.soft, width: shot.width, height: shot.height, small: [ss.width, ss.height], map: size, stars: p.starCount, firstUse, program, maps, firstPass, firstSample, sample, smallSample: small, quick, render, memory: { asked: want, held: mib }, units, before };
    } finally {
      for (const t of held) this.free(t);
      this.freePrepared(p);
      this.freeAccumulator(a); this.freeAccumulator(sm); this.freeAccumulator(tile); this.free(light);
    }
  }

  /** (D909) Whether a final picture is being made (the working view and the studio's 3D wait meanwhile). */
  get finalBusy(): boolean { return this.finals.size > 0; }
  /** (D909) The time the studio's quick picture took while final pictures were made (ms, its draft maps included), for the tests. */
  heldSpent = 0;

  /**
   * (D909, the plan's "One final path") A final picture begun: renders, posters and zoomable pictures alike. The galaxy's
   * maps at full detail, its own (no view takes them from it, as the working view's are taken by a view of another
   * galaxy); its small copy, whose glow every tile adds and which meters its one exposure (look 4: the design's, D906);
   * the texel of its close maps, one for the whole picture. Then each tile (`finalTile`) is drawn in the whole
   * picture's own coordinates, so that the tiles meet without a seam, whatever pieces they are cut into. Rejects when
   * `signal` aborts it or the card is lost (an error named `CardLost`, D900). End it with `finalEnd`.
   */
  async finalBegin(g: GalaxySettings, look: GalaxyAppearance, shot: GalaxyShot, o: { samples?: number; alpha?: boolean; background?: boolean; map?: number; signal?: AbortSignal; pause?: () => Promise<void>; smallSamples?: number; exposure?: number; grainSeed?: number; over?: boolean; about?: ShotsAbout; /** (D3014) Told how far getting ready is (of 1), until the first tile can be drawn: look 6 makes its galaxy then. */ onReady?: (share: number) => void } = {}): Promise<FinalPass> {
    const alpha = !!o.alpha;
    const pause = o.pause ?? (() => new Promise<void>((r) => setTimeout(r, 0)));
    const check = (): void => {
      if (o.signal?.aborted) throw new DOMException('The render was stopped', 'AbortError');
      if (!this.ok) throw Object.assign(new Error('The graphics card was lost'), { name: 'CardLost' });
    };
    // (A turn: the next slice is sent once the card has done the last, D900.)
    const turn = async (): Promise<void> => { check(); await pause(); this.tick++; };
    check();
    this.six?.rest();
    // (D3014) A galaxy of look 6 has its own way to its pictures, in these slices. (`over`: the picture is laid over the map's own sky.)
    if (draws6(g) && !this.six?.failed(plan6Key(g))) return this.final6(g, look, shot, { rays: raysOf(o.samples ?? DETAIL.render.samples), over: !!o.over, alpha }, turn, check, o.onReady, o.about);
    const p = this.makePrepared(g, o.map ?? DETAIL.render.map, STAR_COUNT);
    if (!p) throw new Error('The graphics card could not hold the galaxy');
    const ss = this.small(shot);
    const f: FinalState = {
      width: shot.width, height: shot.height, exposure: 1, closeTexel: 0,
      g, look, shot, p, sm: this.smallCopy(ss.width, ss.height), samples: Math.max(1, o.samples ?? DETAIL.render.samples), alpha, background: o.background ?? !alpha,
      closeMap: null, acc: null, turn, check, smallSamples: o.smallSamples ?? SMALL_SAMPLES * 2,
      // (D922: a film's frames, one exposure and one grain; absent, as every picture before.)
      ...(o.exposure !== undefined ? { heldExposure: o.exposure } : {}), ...(o.grainSeed !== undefined ? { grainSeed: o.grainSeed } : {}),
    };
    this.finals.add(f);
    try {
      // The maps at full detail, a slice at a time.
      while (!this.paintSlice(p, p, 'final')) await turn();
      await this.finalSmall(f);
      return f;
    } catch (e) {
      this.finalEnd(f);
      throw e;
    }
  }

  /**
   * (D910, step 6b) A final picture begun, aimed at another shot: the next frame of a shot whose camera or picture
   * moves on, or the same view drawn with its light as its opacity (a see-through frame). The maps at full detail are
   * kept (painted once for every picture of a shot); the small copy, its glow and its one exposure are the new shot's
   * (look 4: the design's, the same for every view, D906), and the close maps' grid of texels too (a close map on the
   * same grid is kept). Rejects as `finalBegin` does.
   */
  async finalAim(pass: FinalPass, shot: GalaxyShot, o: { alpha?: boolean; background?: boolean; exposure?: number; about?: ShotsAbout } = {}): Promise<FinalPass> {
    const f = pass as FinalState;
    if (!this.finals.has(f)) throw new Error('This picture is no longer being made.');
    if (pass instanceof Final6) { try { return await pass.aim(eyeOfShot(shot, pass.ly), { ...(o.alpha === undefined ? {} : { alpha: o.alpha }) }, this.about6(o.about, pass.ly)); } catch (e) { this.finalEnd(pass); throw e; } }
    f.check();
    // (D922: a film holds its first frame's exposure for every frame after it.)
    if (o.exposure !== undefined) { f.heldExposure = o.exposure; (f as { exposure: number }).exposure = o.exposure; }
    const alpha = o.alpha ?? f.alpha;
    Object.assign(f, { alpha, background: o.background ?? !alpha });
    if (shotKey(shot) === shotKey(f.shot)) return f;
    f.shot = shot;
    Object.assign(f as { width: number; height: number }, { width: shot.width, height: shot.height });
    const ss = this.small(shot);
    if (f.sm.acc.sample.w !== ss.width || f.sm.acc.sample.h !== ss.height) { this.freeSmall(f.sm); f.sm = this.smallCopy(ss.width, ss.height); }
    try {
      await this.finalSmall(f);
    } catch (e) {
      this.finalEnd(f);
      throw e;
    }
    return f;
  }

  /** (D909) A final picture's small copy of its whole shot: its glow, and the one exposure it calls for; the close maps' texel. */
  private async finalSmall(f: FinalState): Promise<void> {
    const gl = this.gl, { p, look, g, shot } = f, ss = this.small(shot), sm = f.sm;
    sm.acc.key = 'final small';
    sm.acc.n = 0; sm.acc.job = null;
    for (let i = 0; i < f.smallSamples; i++) while (!this.sampleSlice('final', sm.acc, { key: sm.acc.key, p, look, shot: ss, x0: 0, y0: 0, detail: 'render', background: false, close: null })) await f.turn();
    f.check();
    if (look.glow > 0) this.blurGlow(this.mean(sm.acc), sm.glow, sm.tmp);
    const t = this.mean(sm.acc), light = new Float32Array(t.w * t.h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, light);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // (Look 4: the design's one exposure, D906.)
    (f as { exposure: number }).exposure = f.heldExposure ?? (p.look >= 4 ? this.designExposure(g, look) : meterLight(light));
    (f as { closeTexel: number }).closeTexel = finalCloseTexel(shot, p.params, p.texel);
  }

  /**
   * (D909) A tile of a final picture: x0, y0, w by h px of the whole picture; its pixels (red, green, blue, opacity),
   * top row first. Drawn with FINAL_GUARD pixels round it in the whole picture's coordinates (its rays, its samples'
   * places in their pixels, the stars in front, the grain and the glow all by where a pixel is in the whole picture);
   * its close map on the picture's one grid of texels. A tile whose part of the disc no close map holds is drawn in
   * quarters. Rejects as `finalBegin` does.
   */
  async finalTile(pass: FinalPass, x0: number, y0: number, w: number, h: number): Promise<Uint8ClampedArray<ArrayBuffer>> {
    const f = pass as FinalState, G = FINAL_GUARD;
    if (!this.finals.has(f)) throw new Error('This picture is no longer being made.');
    if (pass instanceof Final6) return pass.tile(x0, y0, w, h);
    f.check();
    const X = x0 - G, Y = y0 - G, W = w + 2 * G, H = h + 2 * G;
    const close = await this.finalClose(f, X, Y, W, H);
    if (close === 'split' && Math.max(w, h) > FINAL_SMALLEST) {
      // (In quarters, each with its own close map: the same pixels, as every tile's are the whole picture's.)
      const out = new Uint8ClampedArray(w * h * 4), wa = Math.ceil(w / 2), ha = Math.ceil(h / 2);
      for (const [qx, qy, qw, qh] of [[0, 0, wa, ha], [wa, 0, w - wa, ha], [0, ha, wa, h - ha], [wa, ha, w - wa, h - ha]] as const) {
        if (qw < 1 || qh < 1) continue;
        const px = await this.finalTile(f, x0 + qx, y0 + qy, qw, qh);
        for (let r = 0; r < qh; r++) out.set(px.subarray(r * qw * 4, (r + 1) * qw * 4), ((qy + r) * w + qx) * 4);
      }
      return out;
    }
    const gl = this.gl;
    if (!f.acc || f.acc.sample.w !== W || f.acc.sample.h !== H) { this.freeAccumulator(f.acc); f.acc = null; f.acc = this.accumulator(W, H, true); }
    const a = f.acc;
    a.n = 0; a.key = `final ${x0},${y0},${w}x${h}`; a.job = null;
    const spec: SampleSpec = { key: a.key, p: f.p, look: f.look, shot: f.shot, x0: X, y0: Y, detail: 'render', background: f.background, close: close === 'split' ? null : close };
    for (let i = 0; i < f.samples; i++) while (!this.sampleSlice('final', a, spec)) await f.turn();
    f.check();
    this.display(this.mean(a), f.look.glow > 0 ? f.sm.glow : null, f.look, f.exposure, f.shot, X, Y, f.alpha, a.out!.fb, 7, GRAIN, { p: f.p, sky: f.background, grain: f.grainSeed });
    const px = new Uint8ClampedArray(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.out!.fb);
    // (Its middle, without the guard; the target's rows come bottom first.)
    gl.readPixels(G, G, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    f.check();
    const out = new Uint8ClampedArray(w * h * 4);
    for (let r = 0; r < h; r++) out.set(px.subarray((h - 1 - r) * w * 4, (h - r) * w * 4), r * w * 4);
    return out;
  }

  /** (D909) A final picture ended (made, stopped or failed): what it held on the card let go; the views go on. */
  finalEnd(pass: FinalPass): void {
    const f = pass as FinalState;
    if (!this.finals.delete(f)) return;
    if (pass instanceof Final6) { pass.free(); return; }
    if (this.ok) {
      this.freeAccumulator(f.acc);
      this.freeSmall(f.sm);
      this.freeClose(f.closeMap);
      this.freePrepared(f.p);
    }
    f.acc = null; f.closeMap = null;
  }

  /**
   * A render: the galaxy in a shot, at full detail, `samples` samples a pixel, in tiles of `tile` px through the final
   * path (D909: each in the whole picture's coordinates, so they meet without a seam; each told to `onTile` as it is
   * done, with how far the whole has come), on a canvas. Resolves to the picture, or rejects when `signal` aborts it, or
   * the card is lost (an error named `CardLost`, D900: the tiles told so far stand, and a render given them as `done`,
   * with the picture so far as `into`, makes only the rest). Drawn a slice at a time, each sent once the card has done
   * the last. `smallSamples`: the samples of the small copy that sets its exposure and glow (fewer for the tests).
   */
  async render(g: GalaxySettings, look: GalaxyAppearance, shot: GalaxyShot, o: { samples?: number; tile?: number; alpha?: boolean; background?: boolean; /** (D3014) Laid over the map's own sky (it is, but where a test compares it with a picture that is not). */ over?: boolean; map?: number; signal?: AbortSignal; onTile?: (x: number, y: number, pixels: ImageData, progress: number) => void; onCanvas?: (c: OffscreenCanvas) => void; pause?: () => Promise<void>; done?: ReadonlySet<string>; into?: OffscreenCanvas; smallSamples?: number; onReady?: (share: number) => void } = {}): Promise<{ canvas: OffscreenCanvas; exposure: number }> {
    const T = o.tile ?? 512;
    const pass = await this.finalBegin(g, look, shot, { ...o, over: o.over ?? true });
    try {
      const out = o.into && o.into.width === shot.width && o.into.height === shot.height ? o.into : new OffscreenCanvas(shot.width, shot.height);
      const ctx = out.getContext('2d')!;
      o.onCanvas?.(out);
      const cols = Math.ceil(shot.width / T), rows = Math.ceil(shot.height / T);
      let done = 0, tiles = cols * rows;
      // (Tiles from the middle outward, so the part that matters most shows first.)
      const order: Array<[number, number]> = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) order.push([i, j]);
      const mid = [(cols - 1) / 2, (rows - 1) / 2];
      order.sort((u, v) => Math.hypot(u[0] - mid[0], u[1] - mid[1]) - Math.hypot(v[0] - mid[0], v[1] - mid[1]));
      // (D3014: one of look 6 in the parts it is drawn in, whatever tiles are asked for: a part is worked out whole.)
      const parts = pass instanceof Final6 ? pass.tiles : null;
      if (parts) { const off = ([x, y, w, h]: readonly number[]): number => Math.hypot(x + w / 2 - shot.width / 2, y + h / 2 - shot.height / 2); parts.sort((a, b) => off(a) - off(b)); tiles = parts.length; }
      for (const [x0, y0, w, h] of parts ?? order.map(([i, j]) => [i * T, j * T, Math.min(T, shot.width - i * T), Math.min(T, shot.height - j * T)])) {
        // (Made before the card was lost: kept as it is, D900.)
        if (o.done?.has(`${x0},${y0}`) && out === o.into) { done++; continue; }
        const img = new ImageData(await this.finalTile(pass, x0, y0, w, h), w, h);
        ctx.putImageData(img, x0, y0);
        done++;
        o.onTile?.(x0, y0, img, done / tiles);
      }
      return { canvas: out, exposure: pass.exposure };
    } finally {
      this.finalEnd(pass);
    }
  }
}

/** (D3014) Rays a pixel of a picture of look 6 for a final picture's samples: never fewer than the map has at rest, but in the tests. */
export const raysOf = (samples: number): number => (samples < 4 ? samples : samples <= 64 ? 4 : samples <= 160 ? 7 : 12);
/** How strong the glow is, the grain and the colours (the appearance's 1); the stretch's softening and white (of the middle tone, 1). */
const GLOW = 0.12, GRAIN = 0.012, SATURATION = 0.9, STRETCH: [number, number] = [0.15, 60];

let shared: GalaxyVolume | null | undefined;
let off = false;
/**
 * The galaxy in three dimensions on the graphics card (null where it cannot be, while switched off for a test, or for
 * a moment after the card was lost). A card that resets loses everything on it (D900): a moment later the galaxy is
 * made ready on it again (tried a few times, a second apart, while the card comes back), and whoever waits for it is
 * told (`whenCardBack`). A card that keeps losing what it drew: after a few times, the galaxy is drawn flat instead.
 */
export function galaxyVolume(): GalaxyVolume | null {
  if (off || typeof OffscreenCanvas === 'undefined') return null;
  const now = performance.now();
  if (shared && !shared.ok) { losses++; shared = undefined; retryAt = now + 1000; tries = 0; }
  if (shared === undefined) {
    if (losses > 3) { shared = null; return null; }
    if (now < retryAt) { waitForCard(); return null; }
    try {
      shared = new GalaxyVolume();
      if (losses > 0) for (const f of [...backs]) f();
    } catch (e) {
      if (losses > 0 && ++tries < 5) { retryAt = now + 1000; waitForCard(); return null; }
      console.warn('The galaxy in three dimensions is not available:', e);
      shared = null;
    }
  }
  return shared;
}
let losses = 0, retryAt = 0, tries = 0, waiting = 0;
const backs = new Set<() => void>();
/** Tries the card again once its moment has passed (so that those waiting are told, even if nothing else asks). */
function waitForCard(): void {
  if (waiting || typeof setTimeout === 'undefined') return;
  waiting = setTimeout(() => { waiting = 0; if (backs.size) galaxyVolume(); }, Math.max(50, retryAt - performance.now() + 20)) as unknown as number;
}
/** Told when the galaxy is made ready on a card again after it was lost (D900). Returns how to stop listening. */
export function whenCardBack(f: () => void): () => void {
  backs.add(f);
  return () => { backs.delete(f); };
}
/**
 * The galaxy's 3D once the graphics card is back after a reset (D900; D909: every final picture's): asked again every
 * half second, for up to 20 s. Rejects when `signal` aborts the wait, or the card does not come back.
 */
export async function cardBack(signal?: AbortSignal): Promise<GalaxyVolume> {
  for (let i = 0; i < 40; i++) {
    if (signal?.aborted) throw new DOMException('The render was stopped', 'AbortError');
    await new Promise((r) => setTimeout(r, 500));
    const v = galaxyVolume();
    if (v?.ok) return v;
  }
  throw new Error('the graphics card did not come back after it was reset');
}
/** The card lost on purpose, for the tests (D900: as a reset would). False where it cannot be. */
export function loseCardForTest(): boolean { return shared?.loseForTest() ?? false; }
/** Draw galaxies without the volume (for tests of that way). */
export function setGalaxyVolume(on: boolean): void { off = !on; }
let draftChoice: 'quick' | 'low' | undefined;
/** The Galaxy Studio's draft chosen for the tests (D491: the low 3D tried without a graphics card too); else by the card. */
export function setDesignDraft(d: 'quick' | 'low' | null): void { draftChoice = d ?? undefined; }
export const designDraft = (): 'quick' | 'low' | undefined => draftChoice;
