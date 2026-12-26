// The Space maps drawn over the globe far out (D448): past the Moon, the solar system true to scale (D208), then the
// nearby stars (D110), then the Milky Way (D116, D193), each faded into the next as the camera goes out (far.ts), drawn
// by the Space maps' own renderer through views that see as the globe's camera sees. The world, its Moon and its Sun
// are left to the globe while it draws them a pixel or more across, then drawn here, where they are.
// (D1185) And round a solar system of the user's own the maps the user linked it to, each as it is drawn by itself: a star map
// with its countries, lanes and names, a galaxy with its star systems.
import { SpaceRenderer, type SpaceDrawOptions } from '../space/space-renderer.ts';
import type { SpaceView } from '../space/space-view.ts';
import type { Camera } from '../render-engine/camera.ts';
import { solarCatalogue, solarOrbits, MOONS, RADIUS_KM } from '../space/solar.ts';
import { decodeStars, loadNearbyStars, type Star, type StarCatalogue } from '../space/catalogue.ts';
import { galaxyCached, DEFAULT_GALAXY, type GalaxySettings } from '../space/galaxy.ts';
import { draws6, newMilkyWay } from '../space/galaxy6-view-on.ts';
import { galaxyImageNow, galaxyImageReady } from '../space/galaxy-pictures.ts';
import { presetLook, type SkyLook } from '../space/sky-look.ts';
import { instant, type Instant } from '../core-time/index.ts';
import { spaceScene } from '../space/scene.ts';
import type { SpaceSettings } from '../world-model/world-settings.ts';
import { farWeights, FAR_KM, LY_KM, AU_KM, GALACTIC, SUN_FROM_CENTRE_LY, type FarCamera, type Vec3 } from '../globe3d/far.ts';

/** The Milky Way of new maps: with its new arms once the new look draws it (D3015). */
const milkyWay = (): GalaxySettings => ({ ...DEFAULT_GALAXY, ...newMilkyWay() });
/**
 * (D1188) The stars round the Sun as the globe has them, out to 50 light-years: a list of the app's own, made from Wikidata, whose data
 * is free of terms (scripts/fetch-near-stars.mjs). The user's star maps of the nearby stars keep theirs (space/catalogue.ts), whose numbers
 * their links and countries hold.
 */
let near: StarCatalogue | null = null, nearAsked: Promise<void> | null = null;
export const nearStars = (): Promise<void> => (nearAsked ??= fetch('data/stars/near-free-50ly.json').then(async (r) => { if (!r.ok) throw new Error(`Could not load the stars round the Sun (${r.status}).`); near = roundTheSun(await r.json()); }));
/** ...read. (A star with nothing but a number of some long list is not named: the drawing knows the known lists' numbers, and leaves the faint ones of those out itself.) */
export function roundTheSun(file: Parameters<typeof decodeStars>[0]): StarCatalogue {
  const cat = decodeStars(file);
  for (const s of cat.stars) if (s.id && !/[a-zà-ž]{3}/.test(s.name) && !/^(Gl|GJ|HD|HIP) /.test(s.name)) s.minor = true;
  return cat;
}
/** The bodies of the solar system maps by the globe's worlds. */
const BODY_OF: Record<string, number> = { mercury: 1, venus: 2, earth: 3, mars: 4, jupiter: 5, saturn: 6, uranus: 7, neptune: 8 };
const EPS = (23.4392911 * Math.PI) / 180, CE = Math.cos(EPS), SE = Math.sin(EPS);

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
/** The ecliptic's axes (au) on the equator's (km). */
const eclToEq = (p: Vec3, k: number): Vec3 => [p[0] * k, (p[1] * CE - p[2] * SE) * k, (p[1] * SE + p[2] * CE) * k];
/** The galactic axes (light-years) on the equator's (km). */
const galToEq = (p: Vec3, k: number): Vec3 => {
  const [x, y, z] = GALACTIC;
  return [(p[0] * x[0] + p[1] * y[0] + p[2] * z[0]) * k, (p[0] * x[1] + p[1] * y[1] + p[2] * z[1]) * k, (p[0] * x[2] + p[1] * y[2] + p[2] * z[2]) * k];
};
/** The equator's axes on the galactic ones. */
const eqToGal = (v: Vec3): Vec3 => [dot(GALACTIC[0], v), dot(GALACTIC[1], v), dot(GALACTIC[2], v)];

/** The camera's focal length in pixels (its field of view is across the picture, as the globe's). */
const focal = (c: FarCamera, W: number) => W / 2 / Math.tan((c.fov * Math.PI) / 360);

/**
 * A view of a map whose points (in its own units and axes) are carried onto the camera's axes by `toCam`: right, up and
 * ahead, km from the camera. `k` is how much nearer than `near` a point is (the renderer draws nearer stars larger),
 * held between 0.3 and 2; `axes` the camera's right, up and forward on the map's axes; `scale` pixels a map unit at
 * `near`.
 */
function pinhole(c: FarCamera, W: number, H: number, toCam: (p: Vec3) => Vec3, axes: [Vec3, Vec3, Vec3], near: number, unitKm: number, key: Vec3): SpaceView {
  const f = focal(c, W);
  const project = (p: Vec3): [number, number, number] | null => {
    const q = toCam(p);
    if (q[2] <= 1e-9 * near) return null;
    return [W / 2 + (q[0] / q[2]) * f, H / 2 - (q[1] / q[2]) * f, Math.max(0.3, Math.min(2, near / q[2]))];
  };
  // (The renderer keeps a galaxy's picture while its camera is the same: this one says where the globe's camera is,
  // rounded far below a pixel, so that the same view in the numbers' last digits is the same. D3015: how far off, too: it was
  // left out, and while the globe's camera went straight out or in the galaxy's picture stood still under its names.)
  const ang = (x: number) => Math.round(x * 1e6) / 1e6, at = (x: number) => Number(x.toPrecision(9));
  const camera: Camera = { lon: ang(Math.atan2(axes[2][1], axes[2][0])), lat: ang(Math.asin(Math.max(-1, Math.min(1, axes[2][2])))), zoom: 0, rotation: ang(Math.atan2(axes[1][0], axes[1][1])), projection: 'equirectangular', target: [at(key[0]), at(key[1]), at(key[2])] };
  const [w, h] = c.own ?? [W, H];
  return { camera, width: W, height: H, own: c.own && { x: (W - w) / 2, y: (H - h) / 2, w, h }, unit: w / 1920, scale: (f * unitKm) / near, project, right: axes[0], up: axes[1], forward: axes[2], target: [0, 0, 0] };
}

/** The look of the maps over the globe: as photographed (the planets as their pictures, stars as points of light). */
let photoLook: SkyLook | null = null;
const look = (): SkyLook => (photoLook ??= presetLook('photographic'));

/** A layer of its own for each map (faded as a whole), and a renderer for each (each keeps its own pictures). */
interface Layer { canvas: HTMLCanvasElement; r: SpaceRenderer }
const layers = new Map<string, Layer>();
function layerOf(id: string, W: number, H: number): { ctx: CanvasRenderingContext2D; r: SpaceRenderer; canvas: HTMLCanvasElement } {
  let l = layers.get(id);
  if (!l) layers.set(id, (l = { canvas: document.createElement('canvas'), r: new SpaceRenderer() }));
  if (l.canvas.width !== W || l.canvas.height !== H) { l.canvas.width = W; l.canvas.height = H; }
  const ctx = l.canvas.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  return { ctx, r: l.r, canvas: l.canvas };
}

/** A map drawn on its layer and laid over a picture at its share. Whether it was (under a two hundred and fiftieth part nothing would be seen). */
function layOver(ctx: CanvasRenderingContext2D, id: string, share: number, W: number, H: number, draw: (g: CanvasRenderingContext2D, r: SpaceRenderer) => void): boolean {
  if (share < 0.004) return false;
  const l = layerOf(id, W, H);
  draw(l.ctx, l.r);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = Math.min(1, share);
  ctx.drawImage(l.canvas, 0, 0);
  ctx.restore();
  return true;
}

/** An instant of the maps from a time (ms). */
function instantAt(time: number) {
  const day = Math.floor(time / 864e5);
  return instant(day, Math.min(864e5 - 1, Math.max(0, Math.round(time - day * 864e5))));
}

/**
 * The solar system true to scale on the camera's axes (km): the Sun, the planets and their large moons where they are
 * (the world itself at its middle, the Earth's Moon where the globe has it), their orbits; the world, its Moon and its
 * Sun only once the globe draws them smaller than a pixel and a half.
 */
export function solarLayer(c: FarCamera, W: number, H: number): { cat: StarCatalogue; orbits: Array<{ color: string; points: Vec3[]; small?: boolean }>; view: SpaceView } {
  const t = instantAt(c.time), f = focal(c, W);
  const own = BODY_OF[c.world] ?? 3;
  // (Heliocentric, ecliptic au to the camera's axes: to the equator, from the Sun to the world, from the world to the camera.)
  const onCam = (q: Vec3): Vec3 => { const d = sub(q, c.eye); return [dot(d, c.right), dot(d, c.up), dot(d, c.fwd)]; };
  const helio = (p: Vec3): Vec3 => { const e = eclToEq(p, AU_KM); return onCam([e[0] + c.sun[0], e[1] + c.sun[1], e[2] + c.sun[2]]); };
  const shown = (q: Vec3, R: number) => q[2] <= 0 || (R / q[2]) * f < 1.5;
  const stars: Star[] = [];
  for (const s of solarCatalogue(t, 'true').stars) {
    let q: Vec3;
    if (s.id === own) q = onCam([0, 0, 0]);
    else if (s.id === 31 && c.moon) q = onCam(c.moon);
    else q = helio([s.x, s.y, s.z]);
    const R = RADIUS_KM[s.id] ?? 1000;
    // (The world, its Moon and its Sun are the globe's while it draws them a pixel or more across.)
    if ((s.id === own || s.id === 0 || (s.id === 31 && own === 3)) && !shown(q, R)) continue;
    stars.push({ ...s, x: q[0], y: q[1], z: q[2], radius: R });
  }
  const orbits: Array<{ color: string; points: Vec3[]; small?: boolean }> = [];
  for (const o of solarOrbits(t, 'true')) {
    const moon = MOONS.find((m) => m.id === o.id);
    // The Moon's orbit through the Moon, about the Earth, in the plane it goes round in now.
    if (o.id === 31 && c.moon && c.moonPole && own === 3) {
      const r = len(c.moon), a: Vec3 = [c.moon[0] / r, c.moon[1] / r, c.moon[2] / r], p = c.moonPole;
      const b: Vec3 = [p[1] * a[2] - p[2] * a[1], p[2] * a[0] - p[0] * a[2], p[0] * a[1] - p[1] * a[0]];
      orbits.push({ color: o.color, small: true, points: Array.from({ length: 97 }, (_, i) => { const th = (i / 96) * 2 * Math.PI, cs = Math.cos(th) * r, sn = Math.sin(th) * r; return onCam([a[0] * cs + b[0] * sn, a[1] * cs + b[1] * sn, a[2] * cs + b[2] * sn]); }) });
      continue;
    }
    // (The other worlds' moons are drawn round their planet where it is: the world's own about its middle.)
    if (moon && moon.planet === own && own === 3) continue;
    orbits.push({ color: o.color, small: o.small, points: o.points.map((p) => helio(p)) });
  }
  const cat: StarCatalogue = { radiusLy: 50, stars, byId: new Map(stars.map((s) => [s.id, s])) };
  const near = Math.max(len(c.eye), 1);
  return { cat, orbits, view: pinhole(c, W, H, (p) => p, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], near, 1, c.eye) };
}

/** A map on the galactic axes (light-years; `origin` added makes a point's place from the Sun) seen from the camera. */
export function galacticView(c: FarCamera, W: number, H: number, origin: Vec3, near: number): SpaceView {
  // (The camera's axes on the galactic ones: rows of the map from the galactic axes onto the camera's.)
  const r = eqToGal(c.right), u = eqToGal(c.up), w = eqToGal(c.fwd);
  // The Sun from the camera (km, galactic axes), and the map's origin from the Sun (km).
  const s = eqToGal(sub(c.sun, c.eye));
  const o: Vec3 = [origin[0] * LY_KM + s[0], origin[1] * LY_KM + s[1], origin[2] * LY_KM + s[2]];
  const toCam = (p: Vec3): Vec3 => {
    const q: Vec3 = [p[0] * LY_KM + o[0], p[1] * LY_KM + o[1], p[2] * LY_KM + o[2]];
    return [dot(q, r), dot(q, u), dot(q, w)];
  };
  const eye = eqToGal(c.eye);
  return pinhole(c, W, H, toCam, [r, u, w], near, LY_KM, [eye[0] / LY_KM, eye[1] / LY_KM, eye[2] / LY_KM]);
}

/**
 * The maps over the globe for a camera: drawn on `ctx` (the picture as the globe drew it, W by H), each map on a
 * layer of its own laid over at its share. Nothing near the world, or round the project's invented planet. Returns
 * whether anything was drawn.
 */
export function drawSpaceOn(ctx: CanvasRenderingContext2D, c: FarCamera, W: number, H: number, onLoad?: () => void): boolean {
  const d = len(c.eye);
  if (d < FAR_KM || c.world === 'invented' || !(c.world in BODY_OF)) return false;
  const wgt = farWeights(d), sky = look();
  let drawn = false;
  const lay = (id: 'solar' | 'stars' | 'galaxy', share: number, draw: (g: CanvasRenderingContext2D, r: SpaceRenderer) => void) => { if (layOver(ctx, id, share, W, H, draw)) drawn = true; };
  lay('solar', wgt.solar, (g, r) => {
    const s = solarLayer(c, W, H);
    r.render(g, s.view, s.cat, { transparent: true, grid: false, dropLines: false, names: 'auto', orbits: s.orbits, look: sky });
  });
  lay('stars', wgt.stars, (g, r) => {
    const cat = near;
    if (!cat) { if (!nearAsked) void nearStars().then(() => onLoad?.(), () => undefined); return; }
    // (Stars nearer than 15 light-years drawn larger, further ones smaller.)
    r.render(g, galacticView(c, W, H, [0, 0, 0], 15 * LY_KM), cat, { transparent: true, grid: false, dropLines: false, names: 'auto', look: sky });
  });
  lay('galaxy', wgt.galaxy, (g, r) => {
    const g6 = milkyWay(), gx = galaxyCached(g6), pic = galaxyImageNow(g6, true);
    // (The galaxy's axes have their origin at its middle, the Sun 26,670 light-years toward -x.)
    const view = galacticView(c, W, H, [SUN_FROM_CENTRE_LY, 0, 0], 60000 * LY_KM);
    r.render(g, view, gx.cat, { transparent: true, grid: false, dropLines: false, names: 'auto', dust: gx.dust, picture: pic, armNames: gx.arms, look: sky, ...(draws6(g6) ? { atlas: { home: [-SUN_FROM_CENTRE_LY, 0, 0] as Vec3, homeName: 'Sun', clear: true } } : {}) });
  });
  return drawn;
}

/**
 * What the maps over the globe need before a film's first frame, for a film that goes out among the stars: the nearby
 * stars loaded and the galaxy's picture in full detail (painted once on this computer and kept, as for the Space maps'
 * films: a film is never made from the draft, D193). What cannot be had is left out, as on the screen.
 */
export async function spaceReady(galaxy = true): Promise<void> {
  // (D442: the galaxy only where the camera may go that far.)
  await Promise.all([nearStars().catch(() => null), galaxy ? galaxyImageReady(milkyWay(), true).catch(() => null) : null]);
}

// ---------------------------------------------------------------- the user's own maps further out (D1185)
/**
 * A map the solar system on the globe is linked to, as its own view has it now: its settings, the moment it is seen at, what
 * its stars belong to; where the system is on it (light-years, its own axes) and the star there; its middle from the
 * system's (km, the system's axes) and how far it reaches (km).
 */
export interface OutMap { settings: SpaceSettings; time: Instant; here: Vec3; body: number; at: Vec3; R: number; held: Pick<SpaceDrawOptions, 'holdings' | 'lanes' | 'wars'> }
/**
 * These maps over the globe, each at its share (`FarCamera.shares`), as `drawSpaceOn` does the real sky's: the widest first,
 * a star map over the galaxy it is in. Each by its own map's drawing, from where the globe's camera is.
 */
export function drawOutwardOn(ctx: CanvasRenderingContext2D, c: FarCamera, W: number, H: number, maps: readonly OutMap[], onLoad?: () => void): boolean {
  let drawn = false;
  for (let i = maps.length - 1; i >= 0; i--) if (layOver(ctx, `own${i}`, c.shares?.[i] ?? 0, W, H, (g, r) => { drawOutMap(g, r, c, W, H, maps[i], onLoad); })) drawn = true;
  return drawn;
}
/** One of them on a layer of its own. False: its stars are not loaded yet. */
function drawOutMap(g: CanvasRenderingContext2D, r: SpaceRenderer, c: FarCamera, W: number, H: number, m: OutMap, onLoad?: () => void): boolean {
  const scene = spaceScene(m.settings, m.time, onLoad), off = len(sub(m.at, c.eye));
  if (!scene.cat) return false;
  // (Sizes as the map itself has them from there: its own eye stands three of its radii from the middle where all of it is seen.)
  const v = galacticView(c, W, H, [-m.here[0], -m.here[1], -m.here[2]], Math.max(0.3 * m.R, off)), zoom = scene.galaxy ? 0 : Math.max(0, Math.min(4, Math.log2((3 * m.R) / Math.max(1, off))));
  const pic = scene.galaxy && galaxyImageNow(scene.galaxy, true);
  r.render(g, { ...v, camera: { ...v.camera, zoom: Math.round(zoom * 64) / 64 } }, scene.cat, {
    transparent: true, grid: false, dropLines: false, names: 'auto', selected: scene.galaxy ? null : m.body, realmReach: scene.realmReach, planets: scene.planets, look: m.settings.look, ...m.held,
    ...(scene.galaxy ? { dust: scene.dust, picture: pic || undefined, armNames: scene.armNames, atlas: scene.atlas } : {}),
  });
  return true;
}
/**
 * (D1191) One of them drawn where nobody sees it, the way the camera looks now and from as far as all of it is seen. What a browser and a card prepare when
 * something is drawn for the first time (glows, letters, borders, a galaxy's picture laid in space) is prepared then, and the first way out does
 * not stand still for it. False: its stars, or its galaxy's picture, are not there yet (they are on their way then).
 */
export function tryOutward(c: FarCamera, W: number, H: number, m: OutMap, i: number): boolean {
  const g = m.settings.catalogue === 'galaxy' ? m.settings.galaxy : null;
  if (g && !galaxyImageNow(g, true)) return false;
  const l = layerOf(`own${i}`, W, H), k = 3 * m.R;
  if (!drawOutMap(l.ctx, l.r, { ...c, eye: [m.at[0] - k * c.fwd[0], m.at[1] - k * c.fwd[1], m.at[2] - k * c.fwd[2]] }, W, H, m)) return false;
  // (Laid over another at a share, as on the way; and asked for as a picture, for else the browser puts the drawing off until it is seen.)
  const o = layerOf('tried', 32, 32);
  o.ctx.globalAlpha = 0.5; o.ctx.drawImage(l.canvas, 0, 0); o.ctx.globalAlpha = 1;
  void createImageBitmap(o.canvas).then((b) => b.close(), () => undefined);
  return true;
}
/** What they need before a film's or a still's first frame (as `spaceReady`). */
export async function outwardReady(maps: readonly OutMap[]): Promise<void> {
  await Promise.all(maps.flatMap((m) => [m.settings.catalogue === 'nearby' ? loadNearbyStars().catch(() => null) : null, m.settings.catalogue === 'galaxy' && m.settings.galaxy ? galaxyImageReady(m.settings.galaxy, true).catch(() => null) : null]));
}
