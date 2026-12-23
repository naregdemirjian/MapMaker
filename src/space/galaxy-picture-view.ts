// A galaxy map seen as its render (D434): the picture made from the working view, laid flat and moved about as a map
// is (dragged, zoomed, turned), with the stars, places and realms drawn over it from the camera it was taken from.
// The flat picture's camera keeps where its middle is as a share of the picture's width and height, so it fits a
// render of any size.
import type { Camera } from '../render-engine/camera.ts';
import { makeSpaceView, type SpaceView, type Vec3 } from './space-view.ts';
import { renderCamera, type GalaxyRender } from './galaxy-look.ts';
import { renderLens } from './galaxy6-view-on.ts';

/** The flat picture's camera at the start: the whole picture in view, level. */
export const pictureCamera = (): Camera => ({ lon: 0, lat: 0, zoom: 0, rotation: 0, projection: 'flat', target: [0.5, 0.5, 0] });
/** Whether a camera is a flat picture's (a shot's camera on a galaxy map with a render). */
export const isPictureCamera = (c: Camera | null | undefined): boolean => c?.projection === 'flat';

/** How a render lies on a frame of w by h: screen pixels per picture pixel, the picture's point in the middle, the turn. */
export interface PictureFit { s: number; cx: number; cy: number; cos: number; sin: number; w: number; h: number }
export function pictureFit(r: Pick<GalaxyRender, 'width' | 'height'>, cam: Camera, w: number, h: number): PictureFit {
  const t = cam.target ?? [0.5, 0.5, 0];
  const s = Math.min(w / r.width, h / r.height) * Math.pow(2, cam.zoom);
  const a = (cam.rotation * Math.PI) / 180;
  return { s, cx: t[0] * r.width, cy: t[1] * r.height, cos: Math.cos(a), sin: Math.sin(a), w, h };
}
/** A point of the picture (its pixels) on the frame. */
export function toScreen(f: PictureFit, px: number, py: number): [number, number] {
  const x = (px - f.cx) * f.s, y = (py - f.cy) * f.s;
  return [f.w / 2 + x * f.cos - y * f.sin, f.h / 2 + x * f.sin + y * f.cos];
}
/** A point of the frame on the picture (its pixels). */
export function toPicture(f: PictureFit, x: number, y: number): [number, number] {
  const dx = (x - f.w / 2) / f.s, dy = (y - f.h / 2) / f.s;
  return [f.cx + dx * f.cos + dy * f.sin, f.cy - dx * f.sin + dy * f.cos];
}

/** A galaxy map's view when it shows its render: what the renderer draws over the picture, and how the picture lies. */
export interface PictureView extends SpaceView { picture: { render: GalaxyRender; fit: PictureFit } }

/** The view of a galaxy map shown as its render, on a frame of w by h. */
export function pictureView(r: GalaxyRender, cam: Camera, w: number, h: number, radius: number): PictureView {
  const base = makeSpaceView(renderCamera(r), r.width, r.height, radius, false, renderLens(r));
  const fit = pictureFit(r, cam, w, h);
  const project = (p: Vec3): [number, number, number] | null => {
    const q = base.project(p);
    if (!q) return null;
    const [x, y] = toScreen(fit, q[0], q[1]);
    return [x, y, q[2]];
  };
  return {
    camera: cam, width: w, height: h, unit: w / 1920, scale: base.scale * fit.s, project,
    right: base.right, up: base.up, forward: base.forward, target: base.target, eye: base.eye, focal: (base.focal ?? 0) * fit.s,
    picture: { render: r, fit },
  };
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
/** The flat picture moved by a drag of (dx, dy) frame pixels (the picture follows the pointer). */
export function panPicture(cam: Camera, r: Pick<GalaxyRender, 'width' | 'height'>, w: number, h: number, dx: number, dy: number): Camera {
  const f = pictureFit(r, cam, w, h);
  const [px, py] = toPicture(f, w / 2 - dx, h / 2 - dy);
  return { ...cam, target: [clamp01(px / r.width), clamp01(py / r.height), 0] };
}
/** The flat picture zoomed by `dz` (doublings) about a point of the frame (it stays under the pointer). */
export function zoomPicture(cam: Camera, r: Pick<GalaxyRender, 'width' | 'height'>, w: number, h: number, dz: number, x = w / 2, y = h / 2): Camera {
  const zoom = Math.max(-1, Math.min(8, cam.zoom + dz));
  const f = pictureFit(r, cam, w, h), [px, py] = toPicture(f, x, y);
  const g = pictureFit(r, { ...cam, zoom }, w, h);
  // (The point under the pointer kept there: the middle moved by as much.)
  const dx = (x - w / 2) / g.s, dy = (y - h / 2) / g.s;
  const cx = px - (dx * g.cos + dy * g.sin), cy = py - (-dx * g.sin + dy * g.cos);
  return { ...cam, zoom, target: [clamp01(cx / r.width), clamp01(cy / r.height), 0] };
}
/** The flat picture turned about the frame's middle by a drag from (x0, y0) to (x1, y1). */
export function turnPicture(cam: Camera, w: number, h: number, x0: number, y0: number, x1: number, y1: number): Camera {
  const a = (Math.atan2(y1 - h / 2, x1 - w / 2) - Math.atan2(y0 - h / 2, x0 - w / 2)) * (180 / Math.PI);
  return { ...cam, rotation: ((((cam.rotation + a) % 360) + 540) % 360) - 180 };
}
