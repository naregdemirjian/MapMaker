// The globe on the screen (D401): a canvas of its own in a box of the page, the camera moved by the pointer and the
// keys, the time running, and frames drawn only when something changes (P5): quick while moving, sharp half a second
// after it stops (P7), the picture a little smaller while the card falls behind (P6). Also the speed test (P12) and
// pictures out. Knows nothing of the app: the Globe studio drives it (entry.ts, src/ui/components/Globe*.tsx).
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import { GlobeRenderer, QUICK, SHARP, STILL, type Frame, type Quality, type Slot, type Vec4 } from './renderer.ts';
import { makeFrame, fromEarth, air as makeAir, EARTH_AIR, AIRGLOW, subSolar, moonAge, type Camera } from './scene.ts';
import { loadEarth, loadWorld, type Progress } from './assets.ts';
import { EARTH, worldOf, subSolarOn, toWorld, inventedWorld, type World, type InventedSpec } from './worlds.ts';
import * as C from './camera.ts';
import { DEFAULT_SETTINGS, PRESETS, EARTH_SKY, hexLinear, lampLit, mapPictureOf, type GlobeSettings, type Stats, type SpeedRow, type Preset, type MapLook, type MapPicture } from './settings.ts';

export { DEFAULT_SETTINGS, PRESETS, type GlobeSettings, type Stats, type SpeedRow, type Preset };

/** The shader's way of laying the map over the ground, for each look (D402). */
const OV_MODE: Record<MapLook, number> = { photo: 0, atlas: 1, tint: 2, night: 3, glass: 4, map: 5 };

/**
 * A lamp for the looks lit like a globe on a desk (D402): from over the viewer's left shoulder, 29° off the line of
 * sight (world axes). Further round (53° was tried), the edge of the light crosses the globe's face and the air there
 * glows red like a sunset.
 */
export const lampAt = (cam: Camera): Vec3 => A.add(A.add(A.scale(cam.right, -0.38), A.scale(cam.up, 0.3)), A.scale(cam.fwd, -0.875));

const RAD = Math.PI / 180;

/** (D404) A project's invented planet for the globe: its pictures (made by the app) and its numbers. */
export interface InventedPictures {
  key: string; spec: InventedSpec; colour: ImageData; water: ImageData;
  heights: { width: number; height: number; km: Float32Array };
}
/** (D404) The invented planet shown while its pictures are being made: the Earth's size, day and year, grey. */
/** (D404) Rings given to the invented planet: Saturn's picture of its own, coloured as the look says. */
const RING_PICTURE = worldOf('saturn').ring!.picture;
const PENDING: World = inventedWorld({ name: 'Your planet', R: A.R_EARTH, tiltDeg: 23.44, dayHours: 23.934, yearDays: 365.25, au: 1, locked: false, pressureBar: 1.013, gravityEarth: 1, scaleHeightKm: 8.5 });

/** A preset's view for a moment: placed against where the Sun is, so it is always well lit. */
export function presetView(p: Preset, time: number, w: World = EARTH): C.View {
  // (D404) On another world, placed by where its own Sun stands (the camera in the Earth's units: its sizes alike).
  const [sLon, sLat] = w.id === 'earth' ? subSolar(new Date(time)) : subSolarOn(w, A.moment(new Date(time)).jdTT);
  const wrap = (x: number) => ((x + 540) % 360) - 180;
  switch (p) {
    case 'photo': {
      // (D404) A ringed world: far enough for the rings to be whole, from the side the Sun lights them.
      if (w.ring) return C.overPlace(wrap(sLon + 50), (sLat < 0 ? -1 : 1) * Math.min(40, Math.abs(sLat) + 22), (2.6 * w.ring.outer - 1) * A.R_EARTH, 0, -90, 58);
      return C.overPlace(wrap(sLon + 62), Math.max(-35, Math.min(35, sLat + 18)), 2.6 * A.R_EARTH, 0, -90, 58);
    }
    case 'station': {
      // Late afternoon below (the Sun 6° up), looking back toward it from a little to its right: the Sun high in the
      // picture's left, over the horizon, its glint on the sea between.
      const [lon, lat] = C.travel(sLon, sLat, 75, 84);
      return C.overPlace(lon, lat, 420, C.bearingTo(lon, lat, sLon, sLat) + 16, -10, 74);
    }
    // (D404) Elsewhere from 2,500 km: closer, the pictures' pixels (10 km and more) show.
    case 'down': return C.overPlace(wrap(sLon + 35), Math.max(-50, Math.min(50, sLat + 10)), w.id === 'earth' ? 420 : 2500, 0, -90, 74);
    case 'night': return C.overPlace(wrap(sLon + 180 - 20), Math.max(-40, Math.min(40, -sLat + 25)), 9000, 0, -90, 58);
    case 'moon': return w.moon ? C.moonView(time) : presetView('photo', time, w);
    case 'sun': return w.id === 'earth' ? C.sunriseView(time) : C.sunriseOver(sLon, sLat);
  }
}

interface MapSlot {
  key: string; kind: MapPicture | ''; box: [number, number, number, number] | null;
  pending: { key: string; kind: MapPicture | ''; box: [number, number, number, number] | null; cancel: () => void } | null;
}

export interface GlobeViewOptions {
  settings?: Partial<GlobeSettings>;
  view?: C.View | null;
  onStats?: (s: Stats) => void;
  onProgress?: (p: Progress) => void;
  /** Called when the camera has moved (after it stops), to keep it. */
  onViewChange?: (v: C.View) => void;
  /** Called when the time has run on (while playing, a few times a second). */
  onTimeChange?: (t: number) => void;
  /** The clock started or stopped by Space on the globe. */
  onSpeedChange?: (speed: number) => void;
  /** Called if the graphics card lets go of the drawing (a driver reset): the studio makes the globe again. */
  onLost?: () => void;
  /** Called after each frame drawn on the screen, with where places are on it (D402: the names drawn over it). */
  onFrame?: (at: C.Projector, W: number, H: number) => void;
}

export class GlobeView {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: GlobeRenderer;
  private host: HTMLElement;
  private o: GlobeViewOptions;
  settings: GlobeSettings;
  view: C.View;
  private loaded = false;
  private drawnSize = '';
  /** Frames drawn so far (for tests: a new one has been drawn when this has grown). */
  drawn = 0;
  private lastReportAt = 0;
  private disposed = false;
  private raf = 0;
  private lastMove = 0;
  private lastSharp = -1;
  private moving = false;
  private kind: Stats['kind'] = 'none';
  private scale = 1;
  private frameGaps: number[] = [];
  private lastFrameAt = 0;
  private keys = new Set<string>();
  private pointer: { id: number; x: number; y: number; look: boolean } | null = null;
  private anim: { from: C.View; to: C.View; t0: number; ms: number } | null = null;
  private resizeObs: ResizeObserver;
  private statsTimer = 0;
  private viewTimer = 0;
  /** Counts the camera's moves (D402): work begun at rest is given up if the camera has moved since. */
  private moveCount = 0;
  private timeReported = 0;
  private busy = false;
  private attached = true;
  /**
   * The map's pictures on the card (D402): what each shows, of what kind, where (the sharper one's box, degrees), and
   * the one being sent in its place.
   */
  private maps: Record<'base' | 'detail', MapSlot> = { base: { key: '', kind: '', box: null, pending: null }, detail: { key: '', kind: '', box: null, pending: null } };
  /** (D404) The project's invented planet, once its pictures are on the card, and what they show. */
  private invented: World | null = null;
  private inventedKey = '';

  constructor(host: HTMLElement, o: GlobeViewOptions = {}) {
    this.host = host;
    this.o = o;
    this.settings = { ...DEFAULT_SETTINGS, time: Date.now(), ...o.settings };
    this.view = o.view && C.sound(o.view) ? o.view : presetView('photo', this.settings.time, this.world());
    const canvas = document.createElement('canvas');
    canvas.className = 'globe-canvas';
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'The globe: drag to turn, right-drag to look around, scroll to come closer, W A S D to fly');
    canvas.dataset.testid = 'globe-canvas';
    canvas.style.cssText = 'display:block;width:100%;height:100%;outline:none;touch-action:none;cursor:grab;background:#000';
    host.appendChild(canvas);
    this.canvas = canvas;
    this.renderer = new GlobeRenderer(canvas);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.o.onLost?.(); });
    this.listen();
    this.resizeObs = new ResizeObserver(() => this.invalidate());
    this.resizeObs.observe(host);
    this.statsTimer = window.setInterval(() => this.report(), 250);
  }

  /** Moves the globe into a box of the page (the studio's panel, made again after a change of page). */
  attach(host: HTMLElement): void {
    this.resizeObs.disconnect();
    this.host = host;
    if (this.canvas.parentElement !== host) host.appendChild(this.canvas);
    this.resizeObs.observe(host);
    this.attached = true;
    this.touch();
  }

  /** Out of the page: nothing is drawn and the clock stops; the pictures stay on the card for the next visit. */
  detach(): void {
    this.attached = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.keys.clear();
    this.pointer = null;
    this.lastFrameAt = 0;
    this.canvas.remove();
  }

  /** Loads the pictures (once); the globe is drawn as soon as they and the shaders are ready. */
  async load(): Promise<void> {
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    await loadEarth(this.renderer, frame, (p) => this.o.onProgress?.(p));
    await this.worldPictures();
    // (The shaders were given to the card first; they may still be preparing.)
    while (!this.disposed && !this.renderer.ready()) await frame();
    this.loaded = true;
    this.invalidate();
  }

  /** Changes settings; the globe is drawn again. */
  set(s: Partial<GlobeSettings>): void {
    const was = this.settings.world, ringsWere = this.settings.rings;
    this.settings = { ...this.settings, ...s };
    if (s.time !== undefined) this.timeReported = s.time;
    if (this.settings.world !== was || (this.settings.rings && !ringsWere)) void this.worldPictures();
    this.touch();
  }

  /**
   * (D404) The world shown (the invented planet grey, as large as the Earth, while its pictures are being made; with
   * the rings its look gives it).
   */
  world(): World {
    const s = this.settings;
    if (s.world !== 'invented') return worldOf(s.world);
    const w = this.invented ?? PENDING;
    return s.rings ? { ...w, ring: { inner: s.ringInner, outer: s.ringOuter, opacity: s.ringOpacity, picture: RING_PICTURE, color: hexLinear(s.ringColour) } } : w;
  }

  /**
   * (D404) The project's invented planet: its colours and its relief (from its heights, with where water stands) put
   * on the card, its size, day, year, tilt and air taken; null lets them go.
   */
  setInvented(p: InventedPictures | null): void {
    const r = this.renderer;
    if (!p) {
      if (!this.inventedKey) return;
      r.drop('world:invented'); r.drop('nrm:invented');
      this.invented = null; this.inventedKey = '';
      this.touch();
      return;
    }
    if (p.key === this.inventedKey) return;
    r.imageTexture('world:invented', p.colour, true, 'repeat');
    const water = r.imageTexture('water:invented', p.water, false, 'repeat');
    r.heightNormals('nrm:invented', p.heights.width, p.heights.height, p.heights.km, p.spec.R, water);
    r.drop('water:invented');
    this.invented = inventedWorld(p.spec);
    this.inventedKey = p.key;
    this.touch();
  }
  /** (D404) What the invented planet's pictures on the card show ('' none). */
  inventedShown(): string { return this.inventedKey; }

  /** (D404) The camera for a view (on the world's own axes, in the Earth's units) at a moment: the world's axes and size. */
  private cameraFor(view: C.View, date: Date, w: World): Camera {
    if (w.id === 'earth') {
      const g = A.moment(date).gmst;
      return { eye: fromEarth(view.pos, g), fwd: fromEarth(view.fwd, g), up: fromEarth(view.up, g), right: fromEarth(C.rightOf(view), g), fov: view.fov };
    }
    const f = w.axes(A.moment(date).jdTT).frame, k = w.R / A.R_EARTH;
    return { eye: A.scale(toWorld(f, view.pos), k), fwd: toWorld(f, view.fwd), up: toWorld(f, view.up), right: toWorld(f, C.rightOf(view)), fov: view.fov };
  }

  /** (D404) A planet's pictures, read the first time it is shown; drawn again once they are on the card. */
  private async worldPictures(): Promise<void> {
    const w = this.world();
    if (w.id === 'earth') return;
    // (The invented planet's own pictures are made by the app: only its rings' picture is read, Saturn's.)
    const what = w.id !== 'invented' ? w : w.ring ? { id: 'saturn', picture: null, ring: w.ring } : null;
    if (!what) return;
    try { await loadWorld(this.renderer, what); } catch (e) { console.error(e); }
    // (Drawn again: the frame drawn meanwhile was without them.)
    this.touch();
  }

  /** Goes to a view, smoothly unless `now`. */
  goTo(v: C.View, now = false, ms = 1600): void {
    if (now) { this.anim = null; this.view = v; this.viewMoved(); } else { this.anim = { from: this.view, to: v, t0: performance.now(), ms }; this.cameraMoves(); }
    this.touch();
  }
  goToPreset(p: Preset, now = false): void { this.goTo(presetView(p, this.settings.time, this.world()), now); }

  /**
   * One of the map's pictures laid over the globe (D402): the whole world's ('base': longitude -180 to 180 across,
   * north at the top) or a sharper one of what is in view ('detail', its box in degrees: west, south, east, north;
   * all the way round when 360 wide). Sent to the card a slice a frame; the picture before stays in use until this one
   * is all there. `key` says what it shows (the same key again sends nothing), `kind` what of the map it draws: a look
   * uses only pictures of its own kind. Null takes the picture away.
   */
  async setMapPicture(slot: 'base' | 'detail', img: ImageBitmap | null, key: string, kind: MapPicture | '', box: [number, number, number, number] | null = null): Promise<void> {
    const m = this.maps[slot], name = slot === 'base' ? 'overlay' : 'ovDetail';
    if (img && (key === m.key || key === m.pending?.key)) return;
    m.pending?.cancel();
    m.pending = null;
    if (!img) { this.renderer.drop(name); this.maps[slot] = { key: '', kind: '', box: null, pending: null }; this.touch(); return; }
    const round = !box || box[2] - box[0] >= 359.999;
    const step = this.renderer.uploadSlices(name, img, 'rgba', 256, round ? 'repeat' : 'clamp');
    const mine = { key, kind, box, cancel: step.cancel };
    m.pending = mine;
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    while (!(await step())) {
      if (m.pending !== mine || this.disposed) return;
      await frame();
    }
    if (this.maps[slot] !== m || m.pending !== mine || this.disposed) return;
    this.maps[slot] = { key, kind, box, pending: null };
    this.touch();
  }
  /** What a picture of the map on the card shows ('' none yet), and its kind. */
  mapShown(slot: 'base' | 'detail'): { key: string; kind: MapPicture | '' } { const m = this.maps[slot]; return { key: m.key, kind: m.kind }; }

  /** What the globe shows of the Earth now (D402): for the map's sharper picture of it. */
  footprintNow(): C.Footprint | null { const [W, H] = this.size(); return C.footprint(this.view, W, H); }

  /** Where places are on the globe as drawn now, for drawing over it. */
  projectorNow(): [C.Projector, number, number] { const [W, H] = this.size(); return [C.projector(this.view, W, H), W, H]; }

  // ---------------------------------------------------------------- drawing
  /** Something changed: draw a quick frame now and a sharp one when still. */
  private touch() { this.moving = true; this.lastMove = performance.now(); this.invalidate(); }
  invalidate(): void {
    if (this.disposed || !this.attached || this.raf) return;
    this.raf = requestAnimationFrame((t) => { this.raf = 0; this.tick(t); });
  }

  /** The size the globe is drawn at now (pixels of the screen). */
  shownSize(): [number, number] { return this.size(); }

  private size(): [number, number] {
    const r = this.host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return [Math.max(16, Math.round(r.width * dpr)), Math.max(16, Math.round(r.height * dpr))];
  }

  private textures(): Frame['textures'] & Record<string, WebGLTexture> {
    const t = this.renderer.tex, w = this.world(), own = w.id === 'invented';
    if (w.id !== 'earth' && !own) {
      // (D404) Another planet: its picture (grey until it is on the card) and its ring's.
      const own: Partial<Record<Slot, WebGLTexture>> = { u_stars: t.stars, u_sunTex: t.sun };
      if (t[`world:${w.id}`]) own.u_day = t[`world:${w.id}`];
      if (t[`ring:${w.id}`]) own.u_ringTex = t[`ring:${w.id}`];
      return own as Frame['textures'] & Record<string, WebGLTexture>;
    }
    const look = this.settings.mapLook, photo = look === 'photo' || look === 'tint' || look === 'night';
    // (D404) The invented planet: its own colours and relief (none until made), no clouds, lights or Moon.
    const out: Partial<Record<Slot, WebGLTexture>> = own ? { u_stars: t.stars, u_sunTex: t.sun } : { u_day: t.day, u_nrm: t.nrm, u_stars: t.stars, u_sunTex: t.sun };
    if (own && t['world:invented'] && this.invented) { out.u_day = t['world:invented']; out.u_nrm = t['nrm:invented']; }
    if (own && w.ring && t['ring:saturn']) out.u_ringTex = t['ring:saturn'];
    // (The looks lit by a lamp have no clouds and no night: their pictures are not read.)
    if (!own && this.settings.clouds && photo) out.u_clouds = t.clouds;
    if (!own && t.night && photo) out.u_night = t.night;
    if (!own && t.moon) { out.u_moonCol = t.moon; out.u_moonNrm = t.moonNrm; }
    const need = mapPictureOf(look);
    if (need && this.maps.base.kind === need && t.overlay) out.u_overlay = t.overlay;
    if (need && this.maps.detail.kind === need && t.ovDetail) out.u_ovDetail = t.ovDetail;
    return out as Frame['textures'] & Record<string, WebGLTexture>;
  }

  /** The renderer's frame for the settings and the view now, at a size. */
  frame(W: number, H: number, view: C.View = this.view, time = this.settings.time): Frame {
    const s = this.settings;
    const date = new Date(time);
    const w = this.world(), earth = w.id === 'earth';
    if (!earth && w.id !== 'invented') return this.planetFrame(W, H, view, date, w);
    // (D404) The Earth, or the project's invented planet drawn as the Earth is: its own size, axes, Sun and air.
    const cam = this.cameraFor(view, date, w);
    const wa = earth ? {} : w.air;
    // (D404) The invented planet's look: the colour its air scatters, its sea's and land's colours, its rings.
    const sky = !earth && s.skyColour !== EARTH_SKY ? hexLinear(s.skyColour) : null, top = sky ? Math.max(...sky, 1e-6) : 1;
    const airOf = (f: number) => (!wa ? null : makeAir(w.R, { ...wa, k: (wa.k ?? 1) * f * s.airThickness, dust: (wa.dust ?? 1) * f * s.haze, sky: sky ? [sky[0] / top, sky[1] / top, sky[2] / top] : undefined }));
    const atmosphere = !s.air ? null : earth && s.airThickness === 1 && s.haze === 1 ? EARTH_AIR : airOf(1);
    const tints = earth ? {} : { oceanTint: [...hexLinear(s.seaColour), s.seaStrength] as Vec4, landTint: [...hexLinear(s.landColour), s.landStrength] as Vec4 };
    const ring = w.ring ? { inner: w.ring.inner, outer: w.ring.outer, opacity: w.ring.opacity, color: w.ring.color, tint: !earth } : null;
    const look = s.mapLook, k = s.mapStrength, textures = this.textures();
    const ovMode = textures.u_overlay || textures.u_ovDetail ? OV_MODE[look] : 0;
    const ovDetail = textures.u_ovDetail && this.maps.detail.box ? { box: this.maps.detail.box } : null;
    const ev = Math.pow(2, s.exposure);
    // (D402) The looks lit by a lamp: the map as drawn and the atlas, a globe on a desk; glass, dark and glowing.
    if (lampLit(look)) {
      const glass = look === 'glass';
      return makeFrame({
        // (Half the air: a thin halo, and the map's colours clear through it.)
        W, H, cam, date, sunAt: lampAt(cam), moon: false, textures, ovDetail, world: w,
        air: glass || !s.air ? null : airOf(0.5),
        look: glass
          ? { ovMode, ovOpacity: 2.4 * k, fill: 0, relief: 0, glint: 0, cloudGain: 0, cloudShadow: 0, lights: 0, starGain: 0.04 * s.stars }
          : { ovMode, ovOpacity: k, fill: 0.32, relief: (look === 'atlas' ? 5 : 2.5) * s.relief, glint: 0, cloudGain: 0, cloudShadow: 0, lights: 0, starGain: 0.04 * s.stars, power: 1.05, sat: 1.05, ring },
        exposure: (glass ? 7 : 4.4) * ev, bloom: (glass ? 0.06 : 0.03) * s.glow, grain: 0.004 * s.grain,
      });
    }
    return makeFrame({
      W, H, cam, date, air: atmosphere, moon: earth && s.moon, textures, ovDetail, world: w,
      look: {
        lights: 0.28 * s.lights * (look === 'night' ? 0.6 : 1), relief: 2.5 * s.relief, glint: s.sunOnSea ? 1 : 0, cloudGain: s.clouds ? s.cloudAmount : 0,
        cloudShadow: s.clouds && s.cloudShadows ? 0.5 : 0, starGain: 0.12 * s.stars, airglow: s.airglow ? AIRGLOW : [0, 0, 0],
        ovMode, ovOpacity: (look === 'night' ? 1.8 : 0.55) * k, ring, ...tints,
      },
      exposure: 5.5 * ev, bloom: 0.03 * s.glow, grain: 0.004 * s.grain,
    });
  }

  /**
   * (D404) Another planet's frame: the camera in the Earth's units made the planet's (the same views at the same
   * share of its size), on its own turning axes; its picture lit by its Sun, its air and ring as it has them.
   */
  private planetFrame(W: number, H: number, view: C.View, date: Date, w: World): Frame {
    const s = this.settings, cam = this.cameraFor(view, date, w);
    const a = w.air;
    const atmosphere = s.air && a ? makeAir(w.R, { ...a, k: (a.k ?? 1) * s.airThickness, dust: (a.dust ?? 1) * s.haze }) : null;
    const ring = w.ring ? { inner: w.ring.inner, outer: w.ring.outer, opacity: w.ring.opacity, color: w.ring.color } : null;
    return makeFrame({
      W, H, cam, date, world: w, air: atmosphere, moon: false, textures: this.textures(),
      look: {
        lights: 0, relief: 0, glint: 0, cloudGain: 0, cloudShadow: 0, starGain: 0.12 * s.stars, airglow: [0, 0, 0], ovMode: 0,
        saturation: w.saturation, ring,
      },
      exposure: w.exposure * Math.pow(2, s.exposure), bloom: 0.03 * s.glow, grain: 0.004 * s.grain,
    });
  }

  private tick(now: number) {
    if (this.disposed) return;
    const dt = this.lastFrameAt ? Math.min(0.1, (now - this.lastFrameAt) / 1000) : 1 / 60;
    let changed = false;
    // The time runs on.
    if (this.settings.speed) {
      this.settings = { ...this.settings, time: this.settings.time + this.settings.speed * dt * 1000 };
      changed = true;
      if (performance.now() - this.lastReportAt > 200) this.reportTime();
    }
    // The camera: a smooth move to a view, or flying with keys held.
    if (this.anim) {
      const t = Math.min(1, (now - this.anim.t0) / this.anim.ms);
      this.view = C.between(this.anim.from, this.anim.to, t);
      if (t >= 1) { this.view = this.anim.to; this.anim = null; this.viewMoved(); } else this.cameraMoves();
      changed = true;
    }
    const move = this.keyMove();
    if (move) { this.view = C.fly(this.view, move, dt, this.keys.has('shift')); changed = true; this.viewMoved(); }
    if (changed) { this.moving = true; this.lastMove = performance.now(); }
    const [W, H] = this.size();
    if (`${W}x${H}` !== this.drawnSize) { changed = true; this.drawnSize = `${W}x${H}`; }
    if (!this.loaded || !this.renderer.ready()) { this.lastFrameAt = now; if (changed) this.invalidate(); return; }
    const still = performance.now() - this.lastMove > 450;
    const q = this.settings.quality;
    const sharp = q === 'sharp' || (q === 'auto' && still && !this.pointer);
    if (sharp && this.kind === 'sharp' && this.lastSharp >= this.lastMove && !changed) { this.lastFrameAt = now; return; }
    // P6: while moving, the picture gives way when the card falls behind (and comes back when it keeps up).
    if (!sharp) this.adapt(now);
    else this.frameGaps = [];
    const quality: Quality = sharp ? { ...SHARP, scale: 1 } : { ...QUICK, scale: this.scale };
    this.renderer.render(this.frame(W, H), quality, this.renderer.software && sharp ? 8 : 1);
    this.kind = sharp ? 'sharp' : 'quick';
    this.drawn++;
    this.o.onFrame?.(C.projector(this.view, W, H), W, H);
    if (sharp) { this.lastSharp = performance.now(); this.moving = false; }
    this.lastFrameAt = now;
    // Keep drawing while anything moves; once still, one more frame (the sharp one) after a pause.
    if (this.settings.speed || this.anim || this.keyMove()) this.invalidate();
    else if (!sharp && q !== 'quick') window.setTimeout(() => this.invalidate(), 480);
  }

  private adapt(now: number) {
    const gap = now - this.lastFrameAt;
    if (this.lastFrameAt && gap < 250) this.frameGaps.push(gap);
    if (this.frameGaps.length > 12) this.frameGaps.shift();
    if (this.frameGaps.length < 6) return;
    const sorted = [...this.frameGaps].sort((a, b) => a - b), mid = sorted[sorted.length >> 1];
    const gpu = this.renderer.gpuMs;
    const slow = gpu !== null ? gpu > 13 : mid > 19;
    const quick = gpu !== null ? gpu < 8 : mid < 15;
    const min = this.renderer.software ? 0.35 : 0.5;
    if (slow && this.scale > min) { this.scale = Math.max(min, this.scale * 0.88); this.frameGaps = []; }
    else if (quick && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.06); this.frameGaps = []; }
  }

  // ---------------------------------------------------------------- the pointer and the keys
  private listen() {
    const c = this.canvas;
    const at = (e: PointerEvent | WheelEvent) => { const r = c.getBoundingClientRect(); const k = c.width / Math.max(1, r.width); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k] as const; };
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      if (this.pointer) return;
      c.focus();
      c.setPointerCapture(e.pointerId);
      const [x, y] = at(e);
      this.anim = null;
      this.pointer = { id: e.pointerId, x, y, look: e.button === 2 || e.shiftKey };
      c.style.cursor = this.pointer.look ? 'move' : 'grabbing';
      this.touch();
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.pointer || e.pointerId !== this.pointer.id) return;
      const [x, y] = at(e);
      const p = this.pointer;
      this.view = p.look ? C.look(this.view, c.width, x - p.x, y - p.y) : C.drag(this.view, c.width, c.height, p.x, p.y, x, y);
      p.x = x; p.y = y;
      this.cameraMoves();
      this.touch();
    });
    const up = (e: PointerEvent) => {
      if (!this.pointer || e.pointerId !== this.pointer.id) return;
      this.pointer = null;
      c.style.cursor = 'grab';
      this.viewMoved();
      this.touch();
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.anim = null;
      const steps = -e.deltaY / (e.deltaMode === 1 ? 3 : 100);
      this.view = C.zoom(this.view, Math.max(-4, Math.min(4, steps)));
      this.viewMoved();
      this.touch();
    }, { passive: false });
    const FLY: Record<string, true> = { w: true, a: true, s: true, d: true, r: true, f: true, arrowup: true, arrowdown: true, arrowleft: true, arrowright: true };
    c.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (FLY[k] || k === 'shift') {
        // (The app's own keys, such as the arrows that step the map's date, are not wanted here.)
        e.preventDefault(); e.stopPropagation();
        this.keys.add(k);
        this.anim = null;
        this.touch();
      } else if (k === ' ') {
        e.preventDefault(); e.stopPropagation();
        this.set({ speed: this.settings.speed ? 0 : 60 });
        this.reportTime();
        this.o.onSpeedChange?.(this.settings.speed);
      }
    });
    c.addEventListener('keyup', (e) => { this.keys.delete(e.key.toLowerCase()); if (e.key === 'Shift') this.keys.delete('shift'); this.touch(); });
    c.addEventListener('blur', () => { this.keys.clear(); });
  }

  private keyMove(): Vec3 | null {
    const k = this.keys;
    const f = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
    const r = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
    const u = (k.has('r') ? 1 : 0) - (k.has('f') ? 1 : 0);
    return f || r || u ? [f, r, u] : null;
  }

  /** The camera moves: no word of a new view until it has rested. */
  private cameraMoves() {
    this.moveCount++;
    window.clearTimeout(this.viewTimer);
  }

  /** The camera has moved: a word of the new view once it has rested 0.4 s. */
  private viewMoved() {
    this.cameraMoves();
    this.viewTimer = window.setTimeout(() => this.o.onViewChange?.(this.view), 400);
  }

  /** How many times the camera has moved (D402), and whether it is at rest: not held, gliding or flown by keys. */
  get moves(): number { return this.moveCount; }
  get resting(): boolean { return !this.pointer && !this.anim && !this.keyMove(); }

  private reportTime() {
    this.timeReported = this.settings.time;
    this.lastReportAt = performance.now();
    this.o.onTimeChange?.(this.settings.time);
  }

  private report() {
    if (!this.o.onStats || this.disposed || !this.attached) return;
    const gaps = this.frameGaps;
    const moving = this.kind === 'quick' && gaps.length > 1;
    const [lon, lat] = C.under(this.view);
    const date = new Date(this.settings.time);
    const w = this.world(), earth = w.id === 'earth';
    const [sunLon, sunLat] = earth ? subSolar(date) : subSolarOn(w, A.moment(date).jdTT);
    this.o.onStats({
      fps: moving ? Math.round(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)) : null,
      longest: moving ? Math.round(Math.max(...gaps)) : null,
      gpuMs: this.renderer.gpuMs, scale: this.scale, kind: this.kind,
      altitude: C.altitude(this.view) * (w.R / A.R_EARTH), lon, lat, sunLon, sunLat, moonDays: earth ? moonAge(date) : NaN,
      software: this.renderer.software, card: this.renderer.card, drawn: this.drawn,
    });
  }

  // ---------------------------------------------------------------- the speed test (P12) and pictures out
  /**
   * Draws each preset many times at a size, quick and sharp, and times them (a read from the card at the end of each
   * run waits for it to finish): milliseconds a frame. Nothing else is drawn meanwhile.
   */
  async speedTest(sizes: Array<[number, number]>, frames = 24, onRow?: (r: SpeedRow) => void): Promise<SpeedRow[]> {
    if (this.busy || !this.loaded) return [];
    this.busy = true;
    const rows: SpeedRow[] = [];
    const wait = () => new Promise<void>((r) => setTimeout(r, 30));
    try {
      for (const [W, H] of sizes) {
        for (const p of ['photo', 'station', 'down'] as Preset[]) {
          const f = this.frame(W, H, presetView(p, this.settings.time, this.world()));
          const run = (q: Quality, n: number) => {
            this.renderer.render(f, q); this.renderer.sync();       // (the first prepares the targets)
            const t0 = performance.now();
            for (let i = 0; i < n; i++) this.renderer.render(f, q);
            this.renderer.sync();
            return (performance.now() - t0) / n;
          };
          const n = this.renderer.software ? 2 : frames;
          const quickMs = run(QUICK, n);
          await wait();
          this.renderer.pollTimings();
          const gpuQuickMs = this.renderer.gpuMs;
          const sharpMs = run(SHARP, Math.max(1, Math.round(n / 2)));
          const row = { view: PRESETS.find((x) => x.id === p)!.name, size: `${W.toLocaleString('en-GB')} × ${H.toLocaleString('en-GB')}`, quickMs, sharpMs, gpuQuickMs };
          rows.push(row);
          onRow?.(row);
          await wait();
        }
      }
    } finally {
      this.busy = false;
      this.kind = 'none';
      this.touch();
    }
    return rows;
  }

  /** A still at full quality (four samples a pixel, more steps through the air), as a PNG; `over` draws on it (the names). */
  async picture(W: number, H: number, over?: (ctx: CanvasRenderingContext2D, at: C.Projector, W: number, H: number) => void): Promise<Blob> {
    const f = this.frame(W, H);
    const off = document.createElement('canvas');
    const r = this.renderer;
    // (Four samples a pixel up to about 4 million pixels; beyond, one. Drawn in bands, so that no single piece of
    // work holds the card long enough for the system to think it has stopped.)
    const q: Quality = W * H > 4.2e6 ? { ...STILL, scale: 1 } : STILL;
    const px = W * H * q.scale * q.scale;
    r.render(f, q, Math.max(1, Math.ceil(px / (r.software ? 0.25e6 : 2e6))));
    // (Copied out at once, while the drawing is still there to read.)
    off.width = W; off.height = H;
    const ctx = off.getContext('2d')!;
    ctx.drawImage(this.canvas, 0, 0);
    over?.(ctx, C.projector(this.view, W, H), W, H);
    this.touch();
    return await new Promise<Blob>((res, rej) => off.toBlob((b) => (b ? res(b) : rej(new Error('The picture could not be made.'))), 'image/png'));
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.clearInterval(this.statsTimer);
    window.clearTimeout(this.viewTimer);
    this.resizeObs.disconnect();
    this.renderer.dispose();
    this.canvas.remove();
  }
}

export { RAD };
