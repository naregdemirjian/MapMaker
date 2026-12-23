// How a galaxy map looks in three dimensions and what its render keeps (D434): pure data, checked when read, shared
// by the map's settings, its commands, the graphics card's drawing and the exports.
import type { Camera } from '../render-engine/camera.ts';
import type { GalaxySettings } from './galaxy.ts';
import { LOOK_OPTIONS } from './galaxy-options.ts';
import { shapeKeyOf } from './galaxy-design.ts';

/**
 * How a galaxy looks, beyond its shape: how bright the picture is (on top of the exposure set from its light, as a
 * photographer would), how much dust, glowing gas, young stars, light in the middle and single stars it shows, the far
 * galaxies behind it, and the glow a camera's optics spread round bright parts. 1 is the natural amount of each.
 */
export interface GalaxyAppearance { exposure: number; dust: number; gas: number; young: number; core: number; stars: number; background: number; glow: number }
export const DEFAULT_APPEARANCE: GalaxyAppearance = { exposure: 1, dust: 1, gas: 1, young: 1, core: 1, stars: 1, background: 1, glow: 1 };
/** The parts of the appearance, with their bounds (for the Look panel and for checking): from the settings list (D901). */
export const APPEARANCE_PARTS: Array<{ key: keyof GalaxyAppearance; label: string; min: number; max: number; tip: string }> =
  LOOK_OPTIONS.map((o) => ({ key: o.key as keyof GalaxyAppearance, label: o.name, min: o.min, max: o.max, tip: o.tip }));
/** Each part of the appearance kept within bounds. */
export function appearanceOf(o: unknown): GalaxyAppearance {
  const x = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_APPEARANCE };
  for (const p of APPEARANCE_PARTS) {
    const v = x[p.key];
    if (typeof v === 'number' && Number.isFinite(v)) out[p.key] = Math.min(p.max, Math.max(p.min, v));
  }
  return out;
}
export const sameAppearance = (a: GalaxyAppearance, b: GalaxyAppearance): boolean => APPEARANCE_PARTS.every((p) => a[p.key] === b[p.key]);

/**
 * What a galaxy's look in three dimensions depends on: its shape (not its star systems). Today's key for today's shape
 * ("milkyway", "own|seed|arms|pitch|radiusLy|bar"), a studio galaxy's drawn by it too (D901).
 */
export function galaxyShapeKey(g: Pick<GalaxySettings, 'kind' | 'seed' | 'arms' | 'pitch' | 'radiusLy' | 'bar' | 'layout' | 'v' | 'design'>): string {
  return shapeKeyOf(g);
}

/**
 * A galaxy map's render (D434): the galaxy seen from the working view's camera, worked on until it looks like a
 * photograph, kept with the project as a picture; the map is then that picture, flat, with the stars, places and
 * realms drawn over it from the same camera.
 */
export interface GalaxyRender {
  /** The picture, among the project's files; its size, px. */
  file: string; width: number; height: number;
  /** The camera it was taken from (in three dimensions). */
  camera: { lon: number; lat: number; zoom: number; rotation: number; target?: [number, number, number] };
  /** The galaxy's shape it shows: a render of another shape is not shown. */
  shape: string;
  /** The look it was made with, the exposure its light called for, and its samples per pixel. */
  appearance: GalaxyAppearance; exposure: number; samples: number;
  /** How far off the eye stood, in the galaxy's radii (D3011; none: 3). */
  lens?: number;
  /** When it was made. */
  at: string;
}

/** A render as kept, checked (null if it is not one). */
export function galaxyRenderOf(o: unknown): GalaxyRender | null {
  if (!o || typeof o !== 'object') return null;
  const r = o as Record<string, unknown>, c = (r.camera ?? {}) as Record<string, unknown>;
  const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (typeof r.file !== 'string' || !r.file || !fin(r.width) || !fin(r.height) || r.width < 1 || r.height < 1 || typeof r.shape !== 'string') return null;
  if (!fin(c.lon) || !fin(c.lat) || !fin(c.zoom) || !fin(c.rotation)) return null;
  const t = Array.isArray(c.target) && c.target.length === 3 && c.target.every(fin) ? (c.target as [number, number, number]) : undefined;
  return {
    file: r.file, width: Math.round(r.width), height: Math.round(r.height),
    camera: { lon: c.lon, lat: c.lat, zoom: c.zoom, rotation: c.rotation, ...(t ? { target: t } : {}) },
    shape: r.shape, appearance: appearanceOf(r.appearance), exposure: fin(r.exposure) ? r.exposure : 1, samples: fin(r.samples) ? Math.round(r.samples) : 0,
    ...(fin(r.lens) && r.lens > 0.5 && r.lens < 1000 ? { lens: r.lens } : {}),
    at: typeof r.at === 'string' ? r.at : '',
  };
}

/** The render's camera as a camera of the map in three dimensions. */
export const renderCamera = (r: GalaxyRender): Camera => ({ ...r.camera, projection: 'equirectangular' });

/** A galaxy map's render if it shows the galaxy as it is now (its shape unchanged), else null. */
export function currentRender(g: GalaxySettings | undefined): GalaxyRender | null {
  return g?.render && g.render.shape === galaxyShapeKey(g) ? g.render : null;
}
