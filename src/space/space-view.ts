// Seeing a space map (Stage 11, D110): a camera circling a point in space. The camera's longitude is
// the direction it looks from (around the galactic pole), its latitude how high above the galactic
// plane (90: straight down from the north), its zoom how close, its rotation a turn of the picture;
// `target` is the point it circles (light-years; the Sun when absent). Gentle perspective: the nearest
// stars of the sphere shown are drawn half as large again as those at its far side.
import type { Camera, Room } from '../render-engine/camera.ts';

export type Vec3 = [number, number, number];

export interface SpaceView {
  camera: Camera; width: number; height: number;
  /** Pixels per design pixel (1 at 1920 wide). */
  unit: number;
  /** Pixels per light-year at the target. */
  scale: number;
  /** A point (light-years) on the picture: x, y and how much nearer than the target it is (the perspective factor), or null behind the camera. */
  project(p: Vec3): [number, number, number] | null;
  /** The camera's axes: right, up (on the picture) and forward (into it). */
  right: Vec3; up: Vec3; forward: Vec3;
  target: Vec3;
  /** Seen as a flat chart (D131). */
  chart?: boolean;
  /** Where the camera is (light-years) and how many pixels a radian spans at the middle of the picture (not on a chart): for drawing the galaxy in three dimensions (D434). */
  eye?: Vec3;
  focal?: number;
  /** The camera's own frame in the view, whose middle is the picture's: all of it, unless more shows round it (`widerSpace`). */
  own?: Frame;
}
interface Frame { x: number; y: number; w: number; h: number }
/** The camera's own frame in a view. */
export const ownFrame = (v: SpaceView): Frame => v.own ?? { x: 0, y: 0, w: v.width, h: v.height };

/** (D666) The same view with more of space round it: every star stays where it is, as large as it is (camera.ts, `widerView`). */
export function widerSpace<V extends SpaceView>(v: V, room: Room): V {
  const { left, top, right, bottom } = room;
  if (!left && !top && !right && !bottom) return v;
  const project = (p: Vec3): [number, number, number] | null => { const q = v.project(p); return q && [q[0] + left, q[1] + top, q[2]]; };
  return { ...v, width: v.width + left + right, height: v.height + top + bottom, own: { x: left, y: top, w: v.width, h: v.height }, project };
}

/**
 * (D671) The place under a point of the picture that is as far in as `by` is (as what the camera circles): on the plane
 * through it that faces the camera; on a chart, at its height. The same for every kind of view: the stars, a chart, a
 * galaxy's own picture. (Null: `by` is behind the camera.)
 */
export function facingPoint(v: SpaceView, x: number, y: number, by: Vec3 = v.target): Vec3 | null {
  const d = 1 / v.scale, at = (i: number, j: number): Vec3 => [0, 1, 2].map((n) => by[n] + (v.right[n] * i + v.up[n] * j) * d) as Vec3;
  const o = v.project(by), a = v.project(at(1, 0)), b = v.project(at(0, 1));
  if (!o || !a || !b) return null;
  const ax = a[0] - o[0], ay = a[1] - o[1], bx = b[0] - o[0], byy = b[1] - o[1], k = ax * byy - ay * bx, dx = x - o[0], dy = y - o[1];
  return at((dx * byy - dy * bx) / k, (ax * dy - ay * dx) / k);
}
/** (D671) The place under a point of the picture on the disc itself (the planets' plane, a galaxy's), or null: there is none, or it is further than `reach` from the middle. */
export function discPoint(v: SpaceView, x: number, y: number, reach: number): Vec3 | null {
  const f = facingPoint(v, x, y), e = v.eye;
  if (!f) return null;
  if (!e || v.chart) return [f[0], f[1], 0];
  const s = e[2] / (e[2] - f[2]), p: Vec3 = [e[0] + s * (f[0] - e[0]), e[1] + s * (f[1] - e[1]), 0];
  return s > 0 && Math.hypot(p[0], p[1]) <= reach ? p : null;
}

/** How far the camera stands from what it circles, in radii of the space shown. */
export const CAMERA_DISTANCE = 3;

/** A camera for a new star map: from above the galactic plane, at an angle, the whole sphere in view (`zoom`: a galaxy opens a little nearer, `galaxyOpens`). */
export const spaceCamera = (zoom = 0): Camera => ({ lon: -60, lat: 28, zoom, rotation: 0, projection: 'equirectangular' });

/**
 * A view of a space map. `chart` (D131): seen as a flat chart, straight down from above the galactic plane
 * and without perspective (every star as large wherever it stands), the way to the galactic centre (+x) to
 * the right; the camera's longitude and latitude are not used, its rotation turns the chart. `distance` (D3011): how far
 * off the eye stands, in radii (a galaxy's lens: galaxy6-view-on.ts); what it circles is as large whatever it is.
 */
export function makeSpaceView(cam: Camera, width: number, height: number, radiusLy = 50, chart = false, distance = CAMERA_DISTANCE): SpaceView {
  if (chart) {
    const target: Vec3 = cam.target ?? [0, 0, 0];
    const scale = ((Math.min(width, height) * 0.46) / radiusLy) * Math.pow(2, cam.zoom);
    const cx = width / 2, cy = height / 2;
    const rot = (cam.rotation * Math.PI) / 180, cr = Math.cos(rot), sr = Math.sin(rot);
    const project = (p: Vec3): [number, number, number] => {
      const x = (p[0] - target[0]) * scale, y = -(p[1] - target[1]) * scale;
      return [cx + x * cr - y * sr, cy + x * sr + y * cr, 1];
    };
    return { camera: cam, width, height, unit: width / 1920, scale, project, right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], target, chart: true };
  }
  const yaw = (cam.lon * Math.PI) / 180, pitch = (Math.max(-90, Math.min(90, cam.lat)) * Math.PI) / 180;
  const toCam: Vec3 = [Math.cos(pitch) * Math.cos(yaw), Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch)];
  const forward: Vec3 = [-toCam[0], -toCam[1], -toCam[2]];
  // Right is level with the galactic plane (also when looking straight down); up completes the axes.
  const right: Vec3 = [-Math.sin(yaw), Math.cos(yaw), 0];
  const up: Vec3 = [right[1] * forward[2] - right[2] * forward[1], right[2] * forward[0] - right[0] * forward[2], right[0] * forward[1] - right[1] * forward[0]];
  const target: Vec3 = cam.target ?? [0, 0, 0];
  const D = distance * radiusLy;
  const eye: Vec3 = [target[0] + toCam[0] * D, target[1] + toCam[1] * D, target[2] + toCam[2] * D];
  const scale = ((Math.min(width, height) * 0.46) / radiusLy) * Math.pow(2, cam.zoom);
  const cx = width / 2, cy = height / 2;
  const rot = (cam.rotation * Math.PI) / 180, cr = Math.cos(rot), sr = Math.sin(rot);
  const project = (p: Vec3): [number, number, number] | null => {
    const vx = p[0] - eye[0], vy = p[1] - eye[1], vz = p[2] - eye[2];
    const depth = vx * forward[0] + vy * forward[1] + vz * forward[2];
    if (depth <= D * 0.05) return null;
    const k = D / depth;
    const x = (vx * right[0] + vy * right[1] + vz * right[2]) * scale * k;
    const y = -(vx * up[0] + vy * up[1] + vz * up[2]) * scale * k;
    return [cx + x * cr - y * sr, cy + x * sr + y * cr, k];
  };
  return { camera: cam, width, height, unit: width / 1920, scale, project, right, up, forward, target, eye, focal: scale * D };
}

/**
 * Home (D215): the whole map in view from where a new map starts, level (no turn), round its middle; a chart keeps the
 * side it is seen from (its longitude and latitude are not used) but is turned straight again. `zoom`: as near as that map opens.
 */
export function homeCamera(cam: Camera, chart: boolean, zoom = 0): Camera {
  const start = spaceCamera();
  return { ...cam, lon: chart ? cam.lon : start.lon, lat: chart ? cam.lat : start.lat, zoom, rotation: 0, target: undefined };
}

/** The camera brought to a star (D215): turning round it, close enough to see its neighbours (never further out than it was). */
export function cameraToStar(cam: Camera, p: Vec3, closeness = 0.12): Camera {
  return { ...cam, target: [p[0], p[1], p[2]], zoom: Math.max(cam.zoom, Math.log2(1 / closeness)) };
}

/** Where the view looks for a star or body: at its place; at the rim of a Sun of which only the edge is in the picture (D208). */
export const placeOf = (st: { x: number; y: number; z: number; radius?: number; limb?: boolean }): Vec3 => [st.x + (st.limb ? st.radius ?? 0 : 0), st.y, st.z];
/** The camera brought to a star or body (as cameraToStar), no nearer than it says the view may come (D5000). */
export function cameraToBody(cam: Camera, st: Parameters<typeof placeOf>[0] & { close?: number }): Camera {
  const c = cameraToStar(cam, placeOf(st));
  return st.close ? { ...c, zoom: Math.min(c.zoom, Math.log2(1 / st.close)) } : c;
}

/** The camera turned by a drag of (dx, dy) pixels: around the pole sideways, up and down over the plane. */
export function orbitCamera(cam: Camera, dx: number, dy: number): Camera {
  const lon = ((((cam.lon - dx * 0.35) % 360) + 540) % 360) - 180;
  return { ...cam, lon, lat: Math.max(-89.9, Math.min(89.9, cam.lat + dy * 0.35)) };
}

/** A chart (D131) turned about its middle by a drag from (x0, y0) to (x1, y1): as far round as the pointer went round the middle. */
export function turnChart(cam: Camera, view: SpaceView, x0: number, y0: number, x1: number, y1: number): Camera {
  const o = ownFrame(view), cx = o.x + o.w / 2, cy = o.y + o.h / 2;
  const a = (Math.atan2(y1 - cy, x1 - cx) - Math.atan2(y0 - cy, x0 - cx)) * (180 / Math.PI);
  return { ...cam, rotation: ((((cam.rotation + a) % 360) + 540) % 360) - 180 };
}

/** The camera's target moved by a drag of (dx, dy) pixels across the picture (the picture follows the pointer). */
export function panSpaceCamera(cam: Camera, view: SpaceView, dx: number, dy: number): Camera {
  const t = view.target, k = 1 / view.scale;
  const rot = (cam.rotation * Math.PI) / 180, ux = dx * Math.cos(rot) + dy * Math.sin(rot), uy = -dx * Math.sin(rot) + dy * Math.cos(rot);
  return { ...cam, target: [t[0] - (view.right[0] * ux - view.up[0] * uy) * k, t[1] - (view.right[1] * ux - view.up[1] * uy) * k, t[2] - (view.right[2] * ux - view.up[2] * uy) * k] };
}

/**
 * The camera moved forward or back (D231), as a middle-button drag moves it: the point it circles carried along the
 * way it looks, so the camera travels through the stars (they come nearer and pass by), where the wheel's zoom only
 * enlarges the picture. A drag of `dy` pixels up moves it forward by as many light-years as `dy` pixels span at the
 * point it circles, twice over; down, back.
 */
export function dollySpaceCamera(cam: Camera, view: SpaceView, dy: number): Camera {
  const t = view.target, d = (-dy / view.scale) * 2;
  return { ...cam, target: [t[0] + view.forward[0] * d, t[1] + view.forward[1] * d, t[2] + view.forward[2] * d] };
}
