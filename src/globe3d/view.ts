// The globe on the screen (D444): a canvas of its own in a box of the page, the camera moved by the pointer and the
// keys, the time running, and frames drawn only when something changes (P5): quick while moving, sharp half a second
// after it stops (P7), the picture a little smaller while the card falls behind (P6). Also the speed test (P12) and
// pictures out. Knows nothing of the app: the Globe studio drives it (entry.ts, src/ui/components/Globe*.tsx).
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import { GlobeRenderer, QUICK, SHARP, STILL, sceneOf, type Frame, type Quality, type Slot, type Vec4 } from './renderer.ts';
import type { SceneKind } from './shaders.ts';
import { makeFrame, fromEarth, air as makeAir, EARTH_AIR, AIRGLOW, subSolar, moonAge, type Camera, type FrameOptions, type LightOptions } from './scene.ts';
import { darkTarget, darkMost, darkMore, easeEye, EYE_HOLDS, NIGHT_SHOWN, LAMP_FILM, GLASS_FILM, GLASS_SHOWN } from './light.ts';
import { DAY_ROWS, DAY_STEPS, declinationAt, glows, monthsAt, noonK, placePicture, storedHeat, type HeatSpec } from './heat.ts';
import { prepareWeather, weatherSteps, type Weather, type WeatherFields, type WeatherSpec } from './weather.ts';
import { WeatherMaker, cloudPictureWidth, type CloudJob } from './weather-gl.ts';
import { loadEarth, loadWorld, type Progress } from './assets.ts';
import { EARTH, worldOf, subSolarOn, toOwn, toWorld, inventedWorld, type World, type InventedSpec } from './worlds.ts';
import { mapAir } from './air.ts';
import { aroundAt, nextMeeting, type Around, type Meeting, type Pair, type Sun, type SystemOf } from './bodies.ts';
import { groundAt, inSky, meetingFrom, meetingView, listed, pressedIn, viewTo, type InSky, type Listed } from './sky.ts';
import { BALLS_TWIN } from './shaders.ts';
import * as C from './camera.ts';
import { startPath, pathView, movesAlone, lookOn, outDone, amongStars, type PathKind, type PathStart } from './paths.ts';
import { ownSky, farWeights, SKY_ONLY_KM, REACH_KM, type FarCamera, type Reach } from './far.ts';
import { DEFAULT_SETTINGS, PRESETS, EARTH_SKY, hexLinear, lampLit, mapPictureOf, lightText, type GlobeSettings, type Stats, type SpeedRow, type Preset, type MapLook, type MapPicture, type CameraKind } from './settings.ts';

export { DEFAULT_SETTINGS, PRESETS, type GlobeSettings, type Stats, type SpeedRow, type Preset };

/** The shader's way of laying the map over the ground, for each look (D445). */
const OV_MODE: Record<MapLook, number> = { photo: 0, atlas: 1, tint: 2, night: 3, glass: 4, map: 5 };

/**
 * A lamp for the looks lit like a globe on a desk (D445): from over the viewer's left shoulder, 29° off the line of
 * sight (world axes). Further round (53° was tried), the edge of the light crosses the globe's face and the air there
 * glows red like a sunset.
 */
export const lampAt = (cam: Camera): Vec3 => A.add(A.add(A.scale(cam.right, -0.38), A.scale(cam.up, 0.3)), A.scale(cam.fwd, -0.875));

const RAD = Math.PI / 180;

/** (D447) A project's invented planet for the globe: its pictures (made by the app) and its numbers. */
export interface InventedPictures {
  key: string; spec: InventedSpec; colour: ImageData; water: ImageData;
  heights: { width: number; height: number; km: Float32Array };
}
/** (D447) Rings given to the invented planet: Saturn's picture of its own, coloured as the look says. */
const RING_PICTURE = worldOf('saturn').ring!.picture;
/** (D447) An invented planet nothing is known of yet: the Earth's size, day and year (awaits: as soon as something is). */
const PENDING: World = inventedWorld({ name: 'Your planet', R: A.R_EARTH, tiltDeg: 23.44, dayHours: 23.934, yearDays: 365.25, au: 1, locked: false, pressureBar: 1.013, gravityEarth: 1, scaleHeightKm: 8.5 });

/** A preset's view for a moment: placed against where the Sun is, so it is always well lit. */
export function presetView(p: Preset, time: number, w: World = EARTH): C.View {
  // (D447) On another world, placed by where its own Sun stands (the camera in the Earth's units: its sizes alike).
  const [sLon, sLat] = w.id === 'earth' ? subSolar(new Date(time)) : subSolarOn(w, A.moment(new Date(time)).jdTT);
  const wrap = (x: number) => ((x + 540) % 360) - 180;
  switch (p) {
    case 'photo': {
      // (D447) A ringed world: far enough for the rings to be whole, from the side the Sun lights them.
      if (w.ring) return C.overPlace(wrap(sLon + 50), (sLat < 0 ? -1 : 1) * Math.min(40, Math.abs(sLat) + 22), (2.6 * w.ring.outer - 1) * A.R_EARTH, 0, -90, 58);
      return C.overPlace(wrap(sLon + 62), Math.max(-35, Math.min(35, sLat + 18)), 2.6 * A.R_EARTH, 0, -90, 58);
    }
    case 'station': {
      // Late afternoon below (the Sun 6° up), looking back toward it from a little to its right: the Sun high in the
      // picture's left, over the horizon, its glint on the sea between.
      const [lon, lat] = C.travel(sLon, sLat, 75, 84);
      return C.overPlace(lon, lat, 420, C.bearingTo(lon, lat, sLon, sLat) + 16, -10, 74);
    }
    // (D447) Elsewhere from 2,500 km: closer, the pictures' pixels (10 km and more) show.
    case 'down': return C.overPlace(wrap(sLon + 35), Math.max(-50, Math.min(50, sLat + 10)), w.id === 'earth' ? 420 : 2500, 0, -90, 74);
    case 'night': return C.overPlace(wrap(sLon + 180 - 20), Math.max(-40, Math.min(40, -sLat + 25)), 9000, 0, -90, 58);
    case 'moon': return w.moon ? C.moonView(time) : presetView('photo', time, w);
    case 'sun': return w.id === 'earth' ? C.sunriseView(time) : C.sunriseOver(sLon, sLat);
  }
}

/** (D1169) All that the view keeps of one invented planet; its pictures on the card have names that end with `tag`. */
interface Worn {
  tag: string;
  /** (D447) The planet, once its pictures are on the card, and what they show. (D1014) The planet whose pictures are being made, plain grey (awaits). */
  invented: World | null; coming: World; key: string; spec: InventedSpec | null;
  /** (D1135) Its own colour from afar and the light it sends back, by its map: what lights its moons' dark sides. */
  seen: { hue: Vec3; albedo: number } | undefined;
  /**
   * (D1008) Its heat, as the app worked it out (null: none; 'waiting': being worked out), and what of it is on the card: the
   * place on its orbit its picture by place is for, the star's height over its equator its table of stored heat is for (in the
   * steps below), and the tables made so far.
   */
  heat: HeatSpec | 'waiting' | null;
  heatOn: { place: number; day: number; tables: Map<number, Float32Array>; picture: Float32Array | null };
  /** (D1060) Its weather, as the app told it (null: none: no air, or no clouds); whether that is still being worked out; the month its cloud picture on the card is of (-1: none there), and how many clouds that has. */
  weather: Weather | null; weatherKey: string; weatherAwaited: boolean; cloudsOf: number; cloudsDrawn: number;
  /**
   * (D1087) The month whose picture of the clouds with height (two layers) is on the card (-1: none): a second picture of the
   * same weather, made when the eye first comes close enough to see it. From afar the clouds are drawn from the first.
   */
  heightOf: number;
}
const bare = (tag = ''): Worn => ({
  tag, invented: null, coming: PENDING, key: '', spec: null, seen: undefined, heat: null, heatOn: { place: NaN, day: NaN, tables: new Map(), picture: null },
  weather: null, weatherKey: '', weatherAwaited: false, cloudsOf: -1, cloudsDrawn: 0, heightOf: -1,
});

interface MapSlot {
  key: string; kind: MapPicture | ''; box: [number, number, number, number] | null;
  pending: { key: string; kind: MapPicture | ''; box: [number, number, number, number] | null; cancel: () => void } | null;
}

/**
 * (D448) A film: the path it follows from where it began, the clock's moment at its first frame and its speed (the
 * clock's seconds a second of film), its frames a second and size; `decade`, the seconds of film each ten-fold takes
 * on the way out.
 */
export interface FilmPlan { start: PathStart; time0: number; speed: number; fps: number; W: number; H: number; decade?: number }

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
  /** (D1007) Called if the card cannot prepare the drawing of a kind of world first shown after the globe was ready (said to the user). */
  onError?: (message: string) => void;
  /** Called after each frame drawn on the screen, with where places are on it (D445: the names drawn over it). */
  onFrame?: (at: C.Projector, W: number, H: number, far: FarCamera) => void;
  /** (D448) The camera's path stopped (the camera moved by hand, or another world shown). */
  onPathChange?: (kind: PathKind) => void;
  /** (D439, D442) How far out the camera may go (to the galaxy where nothing is said): past the Moon only where the map is linked on. */
  reach?: Reach;
  /** (D1120) The star system round the invented planet (`setSystem`); (D1135) or round the real planet shown (`systemOf`). */
  system?: SystemOf | null;
  systemOf?: string;
}

/**
 * (D671) Another hand on the globe, where something else than turning it is done there (the plan): it has the left button,
 * and the pointer while no button is down, and the keyboard stays where it is. The other buttons move the camera: the right
 * one turns the globe, and one that did not move is said; the middle one, or Shift, looks round. (In the page's own pixels.)
 */
export interface GlobeHand { down(x: number, y: number): void; move(x: number, y: number): void; up(x: number, y: number): void; still(e: PointerEvent, x: number, y: number): void; leaves(): void; stops(): void; cursor(): string }
/** (D9018) What of the map on the globe can be pressed: told where the pointer is while no button is down (its answer: the cursor, null: the globe's own), and of a press that moved nothing. (In the page's own pixels.) */
export interface GlobePoints { moves(x: number, y: number): string | null; pressed(e: PointerEvent, x: number, y: number): void; leaves(): void }

/** (D1137) The worlds in the sky that can be pressed: told where the pointer is (its answer: the cursor, null: none there), and of a press that moved nothing (its answer: whether one was pressed). */
export interface GlobeWorlds { moves(x: number, y: number): string | null; pressed(x: number, y: number): boolean; leaves(): void }

export class GlobeView {
  readonly canvas: HTMLCanvasElement;
  hand: GlobeHand | null = null;
  points: GlobePoints | null = null;
  worlds: GlobeWorlds | null = null;
  private worldPressed = -1e9;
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
  private pointer: { id: number; x: number; y: number; look: boolean; hand?: boolean; still?: boolean; /** How far it has gone since it went down. */ gone?: number } | null = null;
  private anim: { from: C.View; to: C.View; t0: number; ms: number } | null = null;
  private resizeObs: ResizeObserver;
  private statsTimer = 0;
  private viewTimer = 0;
  /** Counts the camera's moves (D445): work begun at rest is given up if the camera has moved since. */
  private moveCount = 0;
  private timeReported = 0;
  private busy = false;
  private attached = true;
  /**
   * The map's pictures on the card (D445): what each shows, of what kind, where (the sharper one's box, degrees), and
   * the one being sent in its place.
   */
  private maps: Record<'base' | 'detail', MapSlot> = { base: { key: '', kind: '', box: null, pending: null }, detail: { key: '', kind: '', box: null, pending: null } };
  /** (D447) The project's invented planet as the globe wears it; (D1169) in a system of the user's own the one the camera is at, or the one being drawn (wearing). */
  private worn: Worn = bare();
  /** (D1060) The picture of clouds being made: whose, its month; the reckoning still to do, step by step; then the weather for the card; then the card's own drawing, strip by strip. */
  private cloudsMaking: { worn: Worn; month: number; high: boolean; steps: Generator<void, WeatherFields, void> | null; fields: WeatherFields | null; job: CloudJob | null; rows: number; at: number } | null = null;
  /** (For the kit, whose test browser draws slowly: the cloud picture's width, in place of what the card would get; the one of clouds with height half as wide, 2,048 at least.) */
  cloudsWidth: number | null = null;
  /** (D1061) Close in, the Earth's own cloud picture gets fine shapes as an invented planet's weather has (the app's switch says). */
  cloudsFine = false;
  /** (D1081) Clouds with height close in (the app's switch says): an invented planet's weather then gets their picture too. */
  cloudsDeep = false;
  private weatherMaker: WeatherMaker | null = null;
  private weatherFailed = false;
  /** (D448) The camera's path, where it began and the seconds of the screen it has run. */
  private path: { start: PathStart; seconds: number } | null = null;
  /** (D448) A film is being made: nothing else is drawn meanwhile. */
  private filming = false;
  /**
   * (D1001) The eye's camera: how far it has opened in the dark (stops over the day's setting) and where it is heading
   * (the meter's last word); the setting the picture on the screen was drawn with, and which frames the meter was
   * asked about and has answered for (by their count).
   */
  private eye = { stops: 0, target: 0, shown: 0, asked: -1, read: -1, askedSharp: false };
  /** (D1001) The same for a film, on the film's own clock: its last frame, the eye's setting in it and where it was heading. */
  private filmEye: { i: number; stops: number; target: number } | null = null;
  /**
   * (D666) The view's own frame, in the middle of a box that shows more round it (Plan's, D662): its width and height
   * (the page's pixels). The view, its field of view with it, stays that frame's: the globe keeps its size on the screen.
   */
  private own: [number, number] | null = null;

  constructor(host: HTMLElement, o: GlobeViewOptions = {}) {
    this.host = host;
    this.o = o;
    this.settings = { ...DEFAULT_SETTINGS, time: Date.now(), ...o.settings };
    this.reach = o.reach ?? 'galaxy';
    this.view = o.view && C.sound(o.view) ? o.view : presetView('photo', this.settings.time, this.world());
    // (D439) A view kept from far out, where the camera may no longer go: the whole world instead.
    if (C.altitude(this.view) > this.topAlt() * 1.001) this.view = presetView('photo', this.settings.time, this.world());
    const canvas = document.createElement('canvas');
    canvas.className = 'globe-canvas';
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'The globe: drag to turn, right-drag to look around, scroll to come closer, W A S D to fly');
    canvas.dataset.testid = 'globe-canvas';
    canvas.style.cssText = 'display:block;width:100%;height:100%;outline:none;touch-action:none;cursor:grab;background:#000';
    host.appendChild(canvas);
    this.canvas = canvas;
    this.renderer = new GlobeRenderer(canvas);
    if (o.system) this.setSystem(o.system, false, o.systemOf);
    // (D1007) The scene's programs for the kind of world shown first are given to the card now, with the others.
    this.renderer.prepare(this.scene());
    // (Not when the globe itself let go of it, on being put away: D437, a globe that failed was made again without end.)
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!this.disposed) this.o.onLost?.(); });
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
    while (!this.disposed && !this.renderer.ready(this.scene())) await frame();
    this.loaded = true;
    this.invalidate();
  }

  /** Changes settings; the globe is drawn again. */
  set(s: Partial<GlobeSettings>): void {
    const was = this.settings.world, ringsWere = this.settings.rings;
    // (A path belongs to the world it began on.)
    if (s.world !== undefined && s.world !== was) this.stopPath();
    const t0 = this.settings.time;
    this.settings = { ...this.settings, ...s };
    // (D448) A moment chosen: past the Moon the camera stays where it is among the stars.
    if (s.time !== undefined && this.settings.world === was && !this.path && !this.anim) this.view = amongStars(this.view, this.world(), t0, this.settings.time);
    if (s.time !== undefined) this.timeReported = s.time;
    if (this.settings.world !== was) this.foreseeBodies();
    if (this.settings.world !== was || (this.settings.rings && !ringsWere)) void this.worldPictures();
    this.touch();
  }

  /** (D1169) A picture of the planet worn, by its name on the card. */
  private mine(name: string): string { return name + this.worn.tag; }
  /**
   * (D447) The world shown (the invented planet plain grey while its pictures are being made; with the rings its look
   * gives it).
   */
  world(): World {
    const s = this.settings;
    if (s.world !== 'invented') return worldOf(s.world);
    const w = this.worn.invented ?? this.worn.coming;
    return s.rings ? { ...w, ring: { inner: s.ringInner, outer: s.ringOuter, opacity: s.ringOpacity, picture: RING_PICTURE, color: hexLinear(s.ringColour) } } : w;
  }

  /**
   * (D1014) The invented planet whose pictures are being made: as large as it is, lit by its own star, in its own air,
   * its ground plain grey. So nothing else stands in for it, and nothing jumps when its ground comes.
   */
  awaits(spec: InventedSpec): void {
    this.worn.coming = inventedWorld(spec);
    if (!this.renderer.tex[this.mine('world:coming')]) this.renderer.imageTexture(this.mine('world:coming'), new ImageData(new Uint8ClampedArray([112, 112, 112, 255]), 1, 1), true);
    this.touch();
  }

  /**
   * (D1120) The star system round the invented planet (bodies.ts; src/ui/globe-bodies.ts reads it from the project): with
   * two stars or more, each lights it and is seen. Null, or a system of one: its own star, as its description has it.
   * The drawing with several suns is given to the card at once (as D1010's), with hot ground's where it may glow.
   * (D1135) With the bodies in it: moons, the planet the world goes round, its sister worlds; `of`: the world it is round (the
   * invented one, or a real planet with its own moons). Whether it is another than before (or seen from another of its worlds).
   */
  setSystem(system: SystemOf | null, mayGlow = false, of = 'invented'): boolean {
    const s = system && (system.stars.length > 1 || system.bodies.length) ? system : null;
    // (By what is seen of it: its stars and bodies, and where they and the world are at two moments.)
    const key = s ? JSON.stringify([of, s.home, s.up, s.mains, s.stars, s.bodies, ...[0, 1e11].map((t) => { const at = s.places(t); return [s.home, ...s.stars.map((x) => x.id), ...s.bodies.map((x) => x.id)].map((id) => at.get(id)); })]) : '';
    this.mayGlow = mayGlow;
    if (key === this.systemKey) return false;
    this.systemKey = key;
    this.system = s; this.systemOf = of; this.standing = null;
    if (this.severalStars() && !this.oneSun) this.renderer.foresee(mayGlow && this.settings.heatGlow > 0 ? 'hotSuns' : 'inventedSuns');
    this.foreseeBodies();
    this.touch();
    return true;
  }
  /** (D1135) The drawing with the bodies round the world is given to the card with, and after, the one without them. */
  private foreseeBodies(): void {
    if (!this.system?.bodies.length || !this.settings.worlds || this.systemOf !== this.settings.world) return;
    const glow = this.mayGlow && this.settings.heatGlow > 0, suns = this.severalStars() && !this.oneSun;
    const plain: SceneKind = this.systemOf !== 'invented' ? 'planet' : suns ? (glow ? 'hotSuns' : 'inventedSuns') : glow ? 'hot' : 'invented';
    this.renderer.foresee(plain);
    this.renderer.foresee(BALLS_TWIN[plain]!);
  }
  private mayGlow = false;
  private systemOf = 'invented';
  private severalStars(): boolean { return !!this.system && this.systemOf === 'invented' && this.system.stars.length > 1; }
  private system: SystemOf | null = null;
  private systemKey = '';
  /** (D1120) The card refused the drawing with several suns: one star then, with the light of all, as before. */
  private oneSun = false;
  /** (D1120) The suns of the world shown at a moment, where it is drawn with two or more (null: with its one star, or by a lamp). */
  private sunsAt(w: World, time: number): Sun[] | null {
    if (!this.severalStars() || this.oneSun || w.id !== 'invented' || lampLit(this.settings.mapLook)) return null;
    const { suns } = this.around(w, time);
    return suns.length > 1 ? suns : null;
  }
  /** (D1135) What stands round the world shown at a moment (kept for the frame: it is asked for more than once). */
  private around(w: World, time: number): Around {
    const was = this.standing;
    if (was && was.time === time && was.id === w.id && was.star === w.star && was.R === w.R) return was.a;
    const a = aroundAt(w, this.system && this.systemOf === w.id ? this.system : null, time);
    this.standing = { time, id: w.id, star: w.star, R: w.R, a };
    return a;
  }
  private standing: { time: number; id: string; star: World['star']; R: number; a: Around } | null = null;
  /** (D1135) The bodies a frame is drawn with: those round the world, or its rings' light alone; none round the Earth (its Moon is its own), nor under a lamp. */
  private bodiesFor(w: World, time: number): FrameOptions['bodies'] {
    if (w.id === 'earth' || (w.id === 'invented' && lampLit(this.settings.mapLook))) return null;
    const has = this.settings.worlds && this.systemOf === w.id && !!this.system?.bodies.length;
    if (!has && !this.ringOf(w)) return null;
    const a = this.around(w, time);
    return { around: has ? a : { ...a, balls: [] }, self: this.worn.seen };
  }
  /** (D1135) A world's rings as a frame draws them: none until their picture is on the card, so that no plain stripes stand in for it (they do where it cannot be read). */
  private ringOf(w: World): World['ring'] {
    const r = w.ring;
    return !r || !r.picture || this.ringsLost || this.renderer.tex[`ring:${w.id === 'invented' ? 'saturn' : w.id}`] ? r : null;
  }
  private ringsLost = false;

  // ---------------------------------------------------------------- the worlds in its sky, to use (D1137)
  /** What stands round the world shown, by its names (null: nothing the user named, under a lamp, or not drawn). */
  private named(time: number): Around | null {
    const w = this.world(), s = this.system;
    if (!s || s.unnamed || this.systemOf !== w.id || !this.settings.worlds || (w.id === 'invented' && lampLit(this.settings.mapLook))) return null;
    return this.around(w, time);
  }
  /** The worlds and suns now, whether in the picture or not: for the lists (empty: none). */
  skyList(): Listed[] {
    const a = this.named(this.settings.time), home = this.skyHome();
    return a && home ? listed(a, home) : [];
  }
  /** The body the world shown is, in its system: its id and name there, and what it goes round (null: no system). */
  skyHome(): { id: number; name: string; around: number } | null {
    const s = this.system;
    return s && this.named(this.settings.time) ? { id: s.home, name: s.homeName ?? this.world().name, around: s.homeAround ?? 0 } : null;
  }
  /** Those to be seen in the picture of a camera (the one on the screen, at its size, where nothing is said). */
  skyNow(cam: FarCamera = this.farCamera(this.seen()), W = this.canvas.width, H = this.canvas.height): InSky[] {
    const a = this.named(cam.time);
    return a && !this.far(cam).hidden ? inSky(a, cam, W, H, cam.R) : [];
  }
  /** The world at a place of the picture on the screen (its dots; null: none, or the globe itself is before it), a small one within `reach` of it. */
  worldAt(x: number, y: number, reach: number): number | null {
    const cam = this.farCamera(this.seen()), W = this.canvas.width, H = this.canvas.height;
    return pressedIn(this.skyNow(cam, W, H), x, y, reach, groundAt(cam, W, H, x, y, cam.R))?.id ?? null;
  }
  /** The camera turned to a world in the sky, and round the globe where that hides it. False: it is not there. */
  turnTo(id: number, now = false): boolean {
    const time = this.settings.time, a = this.named(time), w = this.world(), o = a && (a.suns.find((s) => s.id === id) ?? a.balls.find((b) => b.id === id));
    if (!o) return false;
    const k = A.R_EARTH / w.R;
    this.goTo(viewTo(this.view, A.scale(this.onGlobe(o.at, time), k), o.R * k), now);
    return true;
  }
  /** A place or way on the world's axes, on the globe's turning ones. */
  private onGlobe(v: Vec3, time: number): Vec3 { return toOwn(this.world().axes(A.moment(new Date(time)).jdTT).frame, v); }
  /** The next time a pair stands in line after `from` (the last before it: `dir` -1), within `years`: null: not then. */
  meetingOf(pair: Pair, from: number, dir: 1 | -1, years: number): Meeting | null {
    const w = this.world(), s = this.system;
    return s && this.systemOf === w.id ? nextMeeting(w, s, pair, from, dir, years) : null;
  }
  /** Where a meeting is greatest on the ground (degrees), and from where it can be seen. */
  meetingAt(m: Meeting): { lon: number; lat: number; from: Array<'space' | 'ground'> } {
    const p = this.onGlobe(m.place, m.time), w = this.world();
    return { lon: Math.atan2(p[1], p[0]) / RAD, lat: Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD, from: meetingFrom(m, this.around(w, m.time), w.R) };
  }
  /** The camera goes to see a meeting (the clock is the caller's to set). */
  seeMeeting(m: Meeting, from: 'space' | 'ground'): void {
    const w = this.world();
    this.goTo(meetingView(m, this.around(w, m.time), (v) => this.onGlobe(v, m.time), w.R, from));
  }

  /**
   * (D447) The project's invented planet: its colours and its relief (from its heights, with where water stands) put
   * on the card, its size, day, year, tilt and air taken; null lets them go.
   */
  setInvented(p: InventedPictures | null): void {
    const r = this.renderer;
    if (!p) {
      this.setHeat(null);
      this.setWeather(null);
      if (!this.worn.key) return;
      r.drop(this.mine('world:invented')); r.drop(this.mine('nrm:invented'));
      this.worn.invented = null; this.worn.key = '';
      this.touch();
      return;
    }
    if (p.key === this.worn.key) return;
    r.imageTexture(this.mine('world:invented'), p.colour, true, 'repeat');
    const water = r.imageTexture(this.mine('water:invented'), p.water, false, 'repeat');
    r.heightNormals(this.mine('nrm:invented'), p.heights.width, p.heights.height, p.heights.km, p.spec.R, water);
    r.drop(this.mine('water:invented'));
    this.worn.invented = inventedWorld(p.spec);
    this.worn.spec = p.spec;
    this.worn.key = p.key;
    this.touch();
  }
  /**
   * (D1065, for the kit's sheets alone: nothing in the app calls it) The invented planet shown with some of its facts
   * changed (its gases, say, which the Planet Studio has no control for); null: as it is.
   */
  trialAir(patch: Partial<InventedSpec> | null): void {
    if (!this.worn.spec) return;
    this.worn.invented = inventedWorld({ ...this.worn.spec, ...(patch ?? {}) });
    this.touch();
  }
  /** (D447) What the invented planet's pictures on the card show ('' none). */
  inventedShown(): string { return this.worn.key; }

  /**
   * (D1008) The invented planet's heat, for its ground's glow (heat.ts): its numbers and fields by place, from the
   * planet's own model (the app's); null where nothing of it can glow; 'waiting' while the app works it out.
   */
  setHeat(h: HeatSpec | 'waiting' | null): void {
    const next = h === 'waiting' ? h : glows(h) ? h : null;
    if (next === this.worn.heat) return;
    this.worn.heat = next;
    this.worn.heatOn = { place: NaN, day: NaN, tables: new Map(), picture: null };
    if (!next || next === 'waiting') { this.renderer.drop(this.mine('heat:place')); this.renderer.drop(this.mine('heat:day')); }
    this.touch();
  }
  /**
   * (D1060) The invented planet's weather, for its clouds (weather.ts): its climate by place and month and its own
   * numbers, from the planet's own model (the app's); null where it has none (no air, or no clouds asked). Its cloud
   * picture is made for the month shown, in small steps between the globe's own pictures, and kept on the card.
   */
  setWeather(spec: WeatherSpec | null, key = ''): void {
    this.worn.weatherAwaited = false;
    if (!spec && !this.worn.weather) return;
    // (The same planet's weather told again: its picture stays.)
    if (spec && key && key === this.worn.weatherKey) return;
    this.cloudsStop();
    this.renderer.drop(this.mine('clouds:invented')); this.renderer.drop(this.mine('clouds:height'));
    this.worn.cloudsOf = this.worn.heightOf = -1;
    this.worn.weather = spec ? prepareWeather(spec) : null;
    this.worn.weatherKey = spec ? key : '';
    this.touch();
  }
  /**
   * (D1060, for the kit's sheets alone: nothing in the app calls it) A made-up weather drawn over the Earth's own
   * ground in place of its clouds' photograph, to be judged beside that photograph and NASA's; null: the Earth's own
   * clouds again.
   */
  trialWeather(spec: WeatherSpec | null): void { this.weatherTrial = !!spec; this.setWeather(spec); }
  private weatherTrial = false;
  /** (D1060) The app is working out the planet's weather: the picture is not settled until it has said (settled). */
  expectWeather(): void { this.worn.weatherAwaited = true; }
  /** (D1060) Whether the invented planet's clouds are drawn now: 'none' (it has no weather), 'off' (the setting, or a look lit by a lamp), 'making' (their picture is being made), 'on'. */
  cloudsShown(): 'none' | 'off' | 'making' | 'on' {
    if (!(this.world().id === 'invented' || this.weatherTrial) || !this.worn.weather) return 'none';
    const month = this.cloudsMonth(new Date(this.settings.time));
    return month < 0 ? 'off' : this.worn.cloudsOf === month && !this.cloudsMaking && !this.heightDue(month) ? 'on' : this.weatherFailed ? 'off' : 'making';
  }
  /** (D1087) Whether a month's clouds with height are still to be made: their picture is not on the card, and the frame last drawn (or the still to come: `close`) is near enough to ask for it. */
  private heightDue(month: number, close = this.renderer.cloudsClose): boolean { return this.cloudsDeep && close && this.worn.heightOf !== month; }
  /** (D1060) What the globe was told of the planet's weather, and what its picture came to (for the kit's logs and the tests). */
  weatherTold(): { shown: string; month: number; asked: number; drawn: number; belts: number[]; storms: number; size: number; hours: number } | null {
    const w = this.worn.weather;
    if (!w) return null;
    return { shown: this.cloudsShown(), month: this.worn.cloudsOf, asked: w.asked, drawn: this.worn.cloudsDrawn, belts: w.circulation.belts, storms: w.storms.length, size: w.circulation.size, hours: w.circulation.hours };
  }
  /** (D1060) The month whose weather the clouds of a moment are (-1: no clouds are drawn: none, switched off, or a look lit by a lamp). */
  private cloudsMonth(date: Date): number {
    const w = this.world(), look = this.settings.mapLook, has = w.id === 'invented' ? !!this.worn.invented : this.weatherTrial && w.id === 'earth';
    if (!has || !this.worn.weather || !this.settings.clouds || !(look === 'photo' || look === 'tint' || look === 'night')) return -1;
    const sun = w.sun(A.moment(date).jdTT), m = monthsAt(this.worn.weather.spec.lambda, Math.atan2(sun[1], sun[0]));
    return m.t < 0.5 ? m.a : m.b;
  }
  private cloudsStop(): void {
    const m = this.cloudsMaking;
    if (m?.job && !m.job.done) this.renderer.gl.deleteTexture(m.job.texture);
    this.cloudsMaking = null;
  }
  /**
   * (D1060) The clouds' picture, a step further (called before each of the globe's pictures): the weather's
   * reckoning for some milliseconds, then the card's programs (prepared on its own threads where it can), then a
   * strip of the picture. True while more is to do.
   */
  private cloudsWork(time = this.settings.time, wait = false, close = this.renderer.cloudsClose): boolean {
    if (this.weatherFailed || !this.worn.weather) return false;
    const month = this.cloudsMonth(new Date(time));
    if (month < 0) { this.cloudsStop(); return false; }
    // (D1087) First the picture the clouds are drawn from at any distance; then, once the eye is close, that of the clouds
    // with height. (Meanwhile, and in another month's first moments, what is on the card is drawn on.)
    const first = this.worn.cloudsOf !== month;
    if (this.cloudsMaking && (this.cloudsMaking.month !== month || (first && this.cloudsMaking.high))) this.cloudsStop();
    if (!this.cloudsMaking) {
      if (!first && !this.heightDue(month, close)) return false;
      this.cloudsMaking = { worn: this.worn, month, high: !first, steps: weatherSteps(this.worn.weather, this.worn.weather.spec.lambda[month], 0), fields: null, job: null, rows: 0, at: 0 };
    }
    const m = this.cloudsMaking!, r = this.renderer;
    try {
      if (m.steps) {
        const t0 = performance.now();
        do { const s = m.steps.next(); if (s.done) { m.fields = s.value; m.steps = null; break; } } while (performance.now() - t0 < 6);
        return true;
      }
      const maker = (this.weatherMaker ??= new WeatherMaker(r.gl));
      if (!m.job) {
        if (!maker.ready(wait)) return true;
        const asked = this.cloudsWidth && (m.high ? Math.max(2048, this.cloudsWidth / 2) : this.cloudsWidth);
        m.job = maker.begin(m.fields!, asked || cloudPictureWidth(r.gl, m.high), 16, undefined, m.high);
        // (The weather's numbers are kept where the clouds with height come next, from the same.)
        if (m.high || !this.heightDue(month, close)) m.fields = null;
        m.rows = 0; m.at = 0;
        return true;
      }
      // (As many rows a picture of the globe as keep it at its pace: half a million dots to begin with, as a strip
      // of old; more while the pictures come quickly, fewer when one came late. A still's are made at once.)
      const now = performance.now(), gap = now - m.at, least = Math.max(8, Math.round(60000 / m.job.width));
      m.rows = wait ? m.job.height : !m.rows ? Math.round(524288 / m.job.width) : gap > 26 ? Math.max(least, m.rows / 2) : gap < 15 ? Math.min(m.job.height / 8, m.rows * 1.5) : m.rows;
      m.at = now;
      if (!m.job.step(m.rows)) return true;
      const name = m.high ? this.mine('clouds:height') : this.mine('clouds:invented');
      r.drop(name);
      r.keep(name, m.job.texture);
      this.cloudsMaking = null;
      if (m.high) this.worn.heightOf = month;
      else {
        this.worn.cloudsOf = month; this.worn.cloudsDrawn = m.job.drawn;
        // (Another month's clouds with height stay in the picture while the eye is among them, till this month's are made.)
        if (!close) { r.drop(this.mine('clouds:height')); this.worn.heightOf = -1; }
      }
      this.touch();
      if (m.fields && this.heightDue(month, close)) { this.cloudsMaking = { worn: this.worn, month, high: true, steps: null, fields: m.fields, job: null, rows: 0, at: 0 }; return true; }
      maker.rest();
    } catch (e) {
      // (A card that cannot: the planet without clouds, said once; D1087: or its clouds without their height.)
      this.cloudsMaking = null;
      if (m.high) this.cloudsDeep = false; else this.weatherFailed = true;
      console.error(e);
    }
    return false;
  }

  /** (D1060) The clouds of a moment, made to the end now: before a still or a film's frame of it (the same picture every time). (D1087) With their height, where that picture is near enough to show it. */
  private cloudsFor(time: number, W: number, H: number, view: C.View): void {
    const make = (close: boolean) => { for (let i = 0; i < 5000 && this.cloudsWork(time, true, close); i++); };
    make(false);
    if (this.cloudsDeep && this.renderer.cloudsNear(this.frame(W, H, view, time))) make(true);
  }

  /**
   * (D1010) The planet to come may glow: the card gets the drawing of hot ground to prepare now, while the planet's
   * pictures are being made or its map is shown under the lamp, so that the glow is there when it is wanted.
   */
  expectHeat(): void { if (this.settings.heatGlow > 0) { this.mayGlow = true; this.renderer.foresee(this.severalStars() && !this.oneSun ? 'hotSuns' : 'hot'); this.foreseeBodies(); } }
  /** (D1008) Whether hot ground's glow is drawn now: 'waiting' for the planet's heat, 'none' (nothing hot enough), 'off' (the setting, or a look lit by a lamp), 'on'. */
  heatShown(): 'waiting' | 'none' | 'off' | 'on' {
    if (this.world().id !== 'invented' || !this.worn.heat) return 'none';
    return this.worn.heat === 'waiting' ? 'waiting' : this.glowing() ? 'on' : 'off';
  }
  /** (D1008) What the globe was told of the planet's heat (for the kit's logs and the tests). */
  heatTold(): { shown: string; strength: number; mostK: number; noonK: number; thin: number; locked: boolean; starK: number; daySeconds: number } | null {
    const h = this.worn.heat;
    if (!h || h === 'waiting') return null;
    return { shown: this.heatShown(), strength: this.settings.heatGlow, mostK: h.mostK, noonK: noonK(h), thin: h.thin, locked: h.locked, starK: h.starK, daySeconds: h.daySeconds };
  }
  /** (D1008) Whether the frames of the world shown now carry its ground's glow (in its own star's light only). */
  private glowing(): boolean {
    return this.world().id === 'invented' && !!this.worn.heat && this.worn.heat !== 'waiting' && this.settings.heatGlow > 0 && !lampLit(this.settings.mapLook);
  }
  /**
   * (D1008) The heat's two pictures on the card for a moment, and its numbers for the frame (null: no glow). By the
   * moment alone, so that a still is the same every time: the picture by place for the place on the orbit (in steps
   * of half a degree: the months between which it lies, blended), the table of stored heat for the star's height
   * over the equator (in steps of a degree; each made once, 30 ms or so, and kept).
   */
  private heatFor(date: Date, w: World): FrameOptions['heat'] {
    const h = this.worn.heat;
    if (!h || h === 'waiting' || !this.glowing()) return null;
    const r = this.renderer, on = this.worn.heatOn, sun = w.sun(A.moment(date).jdTT);
    const STEP = Math.PI / 360, at = Math.round(Math.atan2(sun[1], sun[0]) / STEP);
    // (Ground with no air to even its day has nothing by place that changes with the seasons.)
    const place = h.thin < 1 ? at : 0;
    if (on.place !== place || !r.tex[this.mine('heat:place')]) {
      on.picture = placePicture(h, place * STEP, on.picture ?? undefined);
      r.numbers(this.mine('heat:place'), h.W, h.H, on.picture, 4);
      on.place = place;
    }
    const turns = h.thin > 0 && !h.locked && h.daySeconds > 0;
    if (turns) {
      const day = Math.round(declinationAt(h, at * STEP) / RAD);
      if (on.day !== day || !r.tex[this.mine('heat:day')]) {
        let table = on.tables.get(day);
        if (!table) { table = storedHeat(h, day * RAD); on.tables.set(day, table); }
        r.numbers(this.mine('heat:day'), DAY_STEPS, DAY_ROWS, table, 1);
        on.day = day;
      }
    }
    return { noonK: noonK(h), thin: h.thin, starK: h.starK, turns, rock: h.rock, bare: h.bare, mostK: h.mostK, leastK: h.leastK, strength: this.settings.heatGlow };
  }

  /** (D1007) The kind of world shown: which of the scene's programs draws it (as `sceneOf` says of its frames). */
  private scene(): SceneKind {
    const w = this.world();
    if (w.id !== 'invented') return sceneOf({ planet: { kind: w.kind } });
    // (D1008) ...an invented planet whose ground glows, the kind with its heat (not far out, where its star gives no light here).
    if (this.far(this.cameraFor(this.seen(), new Date(this.settings.time), w)).hidden) return 'invented';
    // (D1120) ...and one of several suns, those with them.
    return this.sunsAt(w, this.settings.time) ? (this.glowing() ? 'hotSuns' : 'inventedSuns') : this.glowing() ? 'hot' : 'invented';
  }
  /**
   * (D1007) Whether the card has prepared the drawing of the kind of world shown: a kind shown for the first time is
   * prepared then, and it is not drawn meanwhile (a plain ball, D1014). A card that cannot is said, once.
   */
  private prepared(): boolean {
    if (this.failed) return false;
    const kind = this.scene();
    try { return this.renderer.ready(kind); } catch (e) {
      console.error(e);
      // (D1120) A card that cannot draw several suns: the planet in its one star's light, as before.
      if (kind === 'inventedSuns' || kind === 'hotSuns') { this.oneSun = true; return false; }
      this.failed = true;
      this.o.onError?.(e instanceof Error ? e.message : String(e));
      return false;
    }
  }
  private failed = false;
  private preparing = false;
  /** (D1014) The world whose picture is on the canvas ('' none yet), and whether a plain ball stands there for the one shown now. */
  private pictured = '';
  private ball = false;

  /** (D447) The camera for a view (on the world's own axes, in the Earth's units) at a moment: the world's axes and size. */
  /**
   * (D448) Far out the globe's own sky gives way to the Space maps drawn over it (far.ts): its stars as points to the
   * nearby stars drawn where they are (and back as those dwindle to a speck: a sky of stars until the galaxy comes
   * in), its sky as a whole to the galaxy's picture; beyond SKY_ONLY_KM it draws only the sky (the camera brought in
   * along its line, the Sun dark: the world, its Moon and its Sun are the maps').
   */
  private far(cam: Camera): { cam: Camera; hidden: boolean; gain: number; points: number } {
    const d = A.len(cam.eye), sky = ownSky(d), hidden = d > SKY_ONLY_KM;
    return { cam: hidden ? { ...cam, eye: A.scale(cam.eye, SKY_ONLY_KM / d) } : cam, hidden, ...sky };
  }

  /** (D448) Where the camera is among the stars (the world's axes, true km), for the Space maps drawn over the globe. */
  farCamera(view: C.View = this.view, time = this.settings.time): FarCamera {
    const date = new Date(time), w = this.world(), m = A.moment(date), cam = this.cameraFor(view, date, w), earth = w.id === 'earth';
    const moon = earth ? m.moon : null;
    const pole = moon ? A.normalize(A.cross(moon, A.moonPosition(m.jdTT + 1 / 24))) : null;
    return { eye: cam.eye, right: cam.right, up: cam.up, fwd: cam.fwd, fov: cam.fov, world: w.id, R: w.R, sun: earth ? m.sun : w.sun(m.jdTT), moon, moonPole: pole, time, own: this.own ? this.shownSize() : undefined };
  }

  /** (D448) Whether the camera may go on out past the Moon to the galaxy: round the Earth and the planets, not the project's invented one. */
  goesFar(): boolean { return this.reach !== 'moon' && this.world().id !== 'invented'; }
  private reach: Reach = 'galaxy';
  /** (D442) How far out the camera may go from this world, in true km from its ground (0: no further than its Moon). */
  private reachKm(): number { return this.reach !== 'moon' && this.goesFar() ? REACH_KM[this.reach] : 0; }
  /** …and as a height in the globe's own measure (the Earth's units of this world). */
  private topAlt(): number { const km = this.reachKm(); return km ? km / (this.world().R / A.R_EARTH) : C.MAX_ALT; }
  /**
   * (D439, D442) How far out the camera may go: where it is further out than it may be, it comes back to the whole
   * world; a path out stops (it was timed for the way it had).
   */
  setReach(reach: Reach): void {
    if (this.reach === reach) return;
    this.reach = reach;
    if (this.path?.start.kind === 'out') this.setPath('still');
    if (C.altitude(this.view) > this.topAlt() * 1.001) this.goToPreset('photo', true);
  }

  /** (D448) Drawn again (the Space maps over it have what they waited for). */
  redraw(): void { this.touch(); }

  private cameraFor(view: C.View, date: Date, w: World): Camera {
    if (w.id === 'earth') {
      const g = A.moment(date).gmst;
      return { eye: fromEarth(view.pos, g), fwd: fromEarth(view.fwd, g), up: fromEarth(view.up, g), right: fromEarth(C.rightOf(view), g), fov: view.fov };
    }
    const f = w.axes(A.moment(date).jdTT).frame, k = w.R / A.R_EARTH;
    return { eye: A.scale(toWorld(f, view.pos), k), fwd: toWorld(f, view.fwd), up: toWorld(f, view.up), right: toWorld(f, C.rightOf(view)), fov: view.fov };
  }

  /** (D447) A planet's pictures, read the first time it is shown; drawn again once they are on the card. */
  private async worldPictures(): Promise<void> {
    const w = this.world();
    if (w.id === 'earth') return;
    // (The invented planet's own pictures are made by the app: only its rings' picture is read, Saturn's.)
    const what = w.id !== 'invented' ? w : w.ring ? { id: 'saturn', picture: null, ring: w.ring } : null;
    if (!what) return;
    try { await loadWorld(this.renderer, what); } catch (e) { console.error(e); this.ringsLost = true; }
    // (Drawn again: the frame drawn meanwhile was without them.)
    this.touch();
  }

  /**
   * (D448) The camera carried along a path from the view and the moment now ('still': where it is, as it is put).
   * Moving the camera by hand, or going to a view, stops it.
   */
  setPath(kind: PathKind): void {
    if (kind === 'still') { this.stopPath(false); this.touch(); return; }
    if (kind === 'out' && !this.goesFar()) return;
    this.anim = null;
    this.path = { start: startPath(kind, this.view, this.settings.time, this.world(), this.reachKm() || undefined), seconds: 0 };
    this.cameraMoves();
    this.touch();
  }
  /** (D448) The path the camera is on ('still': none). */
  get pathKind(): PathKind { return this.path?.start.kind ?? 'still'; }
  private stopPath(tell = true): void {
    if (!this.path) return;
    this.path = null;
    this.viewMoved();
    if (tell) this.o.onPathChange?.('still');
  }

  /** Goes to a view, smoothly unless `now`. */
  goTo(v: C.View, now = false, ms = 1600): void {
    this.stopPath();
    if (now) { this.anim = null; this.view = v; this.viewMoved(); } else { this.anim = { from: this.view, to: v, t0: performance.now(), ms }; this.cameraMoves(); }
    this.touch();
  }
  goToPreset(p: Preset, now = false): void { this.goTo(presetView(p, this.settings.time, this.world()), now); }

  /**
   * One of the map's pictures laid over the globe (D445): the whole world's ('base': longitude -180 to 180 across,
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

  /** What the globe shows of the Earth now (D445): for the map's sharper picture of it. */
  footprintNow(): C.Footprint | null { const [W, H] = this.size(); return C.footprint(this.seen(), W, H); }

  /** Where places are on the globe as drawn now, for drawing over it. */
  projectorNow(): [C.Projector, number, number] { const [W, H] = this.size(); return [C.projector(this.seen(), W, H), W, H]; }

  // ---------------------------------------------------------------- drawing
  /** Something changed: draw a quick frame now and a sharp one when still. */
  private touch() { this.moving = true; this.lastMove = performance.now(); this.invalidate(); }
  invalidate(): void {
    if (this.disposed || !this.attached || this.raf) return;
    this.raf = requestAnimationFrame((t) => { this.raf = 0; this.tick(t); });
  }

  /** (D666) The view's own frame in its box (none: the whole box): drawn at once, in the same picture on the screen as the box's own change. */
  setOwnFrame(own: [number, number] | null): void {
    if (own?.[0] === this.own?.[0] && own?.[1] === this.own?.[1]) return;
    this.own = own;
    this.touch();
    if (!this.raf) return;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.tick(performance.now());
  }

  /** The view as the whole box shows it: its field of view as much wider as the box is. */
  private seen(): C.View {
    const v = this.view;
    if (!this.own) return v;
    return { ...v, fov: (2 * Math.atan(Math.tan((v.fov * Math.PI) / 360) * (this.size()[0] / this.shownSize()[0])) * 180) / Math.PI };
  }

  /** The size of the view's own frame now (pixels of the screen). */
  shownSize(): [number, number] {
    const [W, H] = this.size(), o = this.own;
    if (!o) return [W, H];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return [Math.max(16, Math.round(o[0] * dpr)), Math.max(16, Math.round(o[1] * dpr))];
  }

  private size(): [number, number] {
    const r = this.host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return [Math.max(16, Math.round(r.width * dpr)), Math.max(16, Math.round(r.height * dpr))];
  }

  private textures(): Frame['textures'] & Record<string, WebGLTexture> {
    const t = this.renderer.tex, w = this.world(), own = w.id === 'invented';
    if (w.id !== 'earth' && !own) {
      // (D447) Another planet: its picture (grey until it is on the card) and its ring's.
      const own: Partial<Record<Slot, WebGLTexture>> = { u_stars: t.stars, u_sunTex: t.sun };
      if (t[`world:${w.id}`]) own.u_day = t[`world:${w.id}`];
      if (t[`ring:${w.id}`]) own.u_ringTex = t[`ring:${w.id}`];
      return own as Frame['textures'] & Record<string, WebGLTexture>;
    }
    const look = this.settings.mapLook, photo = look === 'photo' || look === 'tint' || look === 'night';
    // (D447) The invented planet: its own colours and relief (none until made), no clouds, lights or Moon.
    const out: Partial<Record<Slot, WebGLTexture>> = own ? { u_stars: t.stars, u_sunTex: t.sun } : { u_day: t.day, u_nrm: t.nrm, u_stars: t.stars, u_sunTex: t.sun };
    if (own && t[this.mine('world:invented')] && this.worn.invented) { out.u_day = t[this.mine('world:invented')]; out.u_nrm = t[this.mine('nrm:invented')]; }
    else if (own && t[this.mine('world:coming')]) out.u_day = t[this.mine('world:coming')];
    if (own && w.ring && t['ring:saturn']) out.u_ringTex = t['ring:saturn'];
    // (D1008) Its heat's pictures, where made for the moment (heatFor).
    if (own && t[this.mine('heat:place')]) { out.u_heat = t[this.mine('heat:place')]; if (t[this.mine('heat:day')]) out.u_heatDay = t[this.mine('heat:day')]; }
    // (The looks lit by a lamp have no clouds and no night: their pictures are not read.)
    if (!own && this.settings.clouds && photo) out.u_clouds = this.weatherTrial && w.id === 'earth' ? t[this.mine('clouds:invented')] : t.clouds;
    // (D1060) The invented planet's own weather, once its picture is made.
    if (own && this.worn.invented && this.worn.weather && this.settings.clouds && photo && t[this.mine('clouds:invented')]) out.u_clouds = t[this.mine('clouds:invented')];
    // (D1087) ...and beside it, once made, the picture of its clouds with height.
    if (this.cloudsDeep && out.u_clouds && out.u_clouds === t[this.mine('clouds:invented')] && t[this.mine('clouds:height')]) out.u_cloudsHigh = t[this.mine('clouds:height')];
    if (!own && t.night && photo) out.u_night = t.night;
    if (!own && t.moon) { out.u_moonCol = t.moon; out.u_moonNrm = t.moonNrm; }
    const need = mapPictureOf(look);
    if (need && this.maps.base.kind === need && t.overlay) out.u_overlay = t.overlay;
    if (need && this.maps.detail.kind === need && t.ovDetail) out.u_ovDetail = t.ovDetail;
    return out as Frame['textures'] & Record<string, WebGLTexture>;
  }

  /**
   * (D1001) The camera and the light for a frame of a world at a moment (none: everything visible, as before): what
   * the world gets from its star, and the eye's opening (`eyeStops`) or the fixed setting.
   */
  private lightFor(w: World, date: Date, starsShown: number, eyeStops: number): LightOptions | undefined {
    const s = this.settings;
    if (s.camera === 'visible') return undefined;
    const eye = s.camera === 'eye';
    return {
      camera: s.camera, S: w.id === 'earth' ? 1 : w.light(A.moment(date).jdTT), stops: eye ? eyeStops : s.trueStops,
      glare: s.glare, trueSky: !eye || s.trueSky, stars: s.stars * starsShown, lights: s.lights,
    };
  }
  /** (D1001) How far the eye may open in the dark (stops). */
  private eyeMost(view: C.View = this.view, time = this.settings.time): number {
    const solar = farWeights(A.len(this.cameraFor(view, new Date(time), this.world()).eye)).solar, most = darkMost(this.settings.trueSky, solar);
    // (D1008) Before a world whose ground glows, as far as from the Earth's night: its glow is seen in its dark.
    return this.glowing() ? most + darkMore(this.world().light(A.moment(new Date(time)).jdTT), solar) : most;
  }
  /**
   * (D1001) Where the eye should head after a reading; the same, unless the reading asks for clearly more or less (or
   * for the day's setting again). A reading of a quick frame (drawn while something moves) must ask for much more or
   * less: it reads a little otherwise than the sharp frame that follows, and the two would send the eye to and fro.
   */
  private eyeHeading(peak: number, used: number, heading: number, sharp = true, most = this.eyeMost()): number {
    const t = darkTarget(peak, used, most);
    return Math.abs(t - heading) > (sharp ? EYE_HOLDS : 4 * EYE_HOLDS) || (t === 0 && heading !== 0 && sharp) ? t : heading;
  }

  /** The renderer's frame for the settings and the view now, at a size (`eyeStops`: how far the eye's camera has opened). */
  frame(W: number, H: number, view: C.View = this.view, time = this.settings.time, eyeStops = this.eye.stops): Frame {
    const s = this.settings;
    const date = new Date(time);
    const w = this.world(), earth = w.id === 'earth';
    if (!earth && w.id !== 'invented') return this.planetFrame(W, H, view, date, w, eyeStops);
    // (D447) The Earth, or the project's invented planet drawn as the Earth is: its own size, axes, Sun and air.
    const far = this.far(this.cameraFor(view, date, w)), cam = far.cam;
    const look = s.mapLook;
    // (D1067) A hot planet's closed cloud deck, drawn with its clouds: then the air above the deck alone is over it.
    const deck = !earth && !lampLit(look) && s.clouds && s.cloudAmount > 0 ? w.deck ?? null : null;
    const wa = earth ? {} : deck ? deck.air : w.air;
    // (D447) The invented planet's look: the colour its air scatters, its sea's and land's colours, its rings.
    // (D1065: over its own air, whatever that is made of: the user's settings come last.)
    const sky = !earth && s.skyColour !== EARTH_SKY ? hexLinear(s.skyColour) : null, top = sky ? Math.max(...sky, 1e-6) : 1;
    const airOf = (f: number, a = wa) => (!a ? null : makeAir(w.R, { ...a, k: (a.k ?? 1) * f * s.airThickness, dust: (a.dust ?? 1) * f * s.haze, sky: sky ? [sky[0] / top, sky[1] / top, sky[2] / top] : undefined }));
    const atmosphere = !s.air ? null : earth && s.airThickness === 1 && s.haze === 1 ? EARTH_AIR : airOf(1);
    const tints = earth ? {} : { oceanTint: [...hexLinear(s.seaColour), s.seaStrength] as Vec4, landTint: [...hexLinear(s.landColour), s.landStrength] as Vec4 };
    const rings = this.ringOf(w), ring = rings ? { inner: rings.inner, outer: rings.outer, opacity: rings.opacity, color: rings.color, tint: !earth } : null;
    // (D1008) Hot ground's glow: its pictures made for the moment first, then named with the others.
    const heat = earth ? null : this.heatFor(date, w);
    const k = s.mapStrength, textures = this.textures();
    const ovMode = textures.u_overlay || textures.u_ovDetail ? OV_MODE[look] : 0;
    const ovDetail = textures.u_ovDetail && this.maps.detail.box ? { box: this.maps.detail.box } : null;
    const ev = Math.pow(2, s.exposure);
    // (D445) The looks lit by a lamp: the map as drawn and the atlas, a globe on a desk; glass, dark and glowing.
    if (lampLit(look)) {
      const glass = look === 'glass';
      return makeFrame({
        // (Half the air: a thin halo, and the map's colours clear through it. D1070: and never more than half the
        // Earth's, however thick the planet's own: no air may hide the user's map.)
        W, H, cam, date, sunAt: lampAt(cam), moon: false, textures, ovDetail, world: w, sunHidden: far.hidden,
        air: glass || !s.air ? null : airOf(0.5, earth ? wa : w.air && mapAir(w.air)),
        look: glass
          ? { ovMode, ovOpacity: 2.4 * k, fill: 0, relief: 0, glint: 0, cloudGain: 0, cloudShadow: 0, lights: 0, starGain: 0.04 * s.stars * far.gain, starPoints: far.points }
          : { ovMode, ovOpacity: k, fill: 0.32, relief: (look === 'atlas' ? 5 : 2.5) * s.relief, glint: 0, cloudGain: 0, cloudShadow: 0, lights: 0, starGain: 0.04 * NIGHT_SHOWN * s.stars * far.gain, starPoints: far.points, ring },
        exposure: (glass ? 7 * GLASS_SHOWN : 4.4) * ev, bloom: (glass ? 0.06 / GLASS_SHOWN : 0.03) * s.glow, grain: 0.004 * s.grain,
        // (D1026) Under the lamp the map's own colours are to come out as drawn: a film without the soft top and the
        // dark foot, squarely lit paper just white. Glass glows: all of the glow, and no dark foot either.
        ...(glass ? { glowKept: 1, film: GLASS_FILM } : { film: LAMP_FILM }),
      });
    }
    return makeFrame({
      W, H, cam, date, air: atmosphere, moon: earth && s.moon && !far.hidden, textures, ovDetail, world: w, sunHidden: far.hidden,
      look: {
        lights: 0.28 * NIGHT_SHOWN * s.lights * (look === 'night' ? 0.6 : 1), relief: 2.5 * s.relief, glint: s.sunOnSea ? 1 : 0, cloudGain: s.clouds ? s.cloudAmount : 0,
        cloudShadow: s.clouds && s.cloudShadows ? 0.5 : 0, starGain: 0.12 * NIGHT_SHOWN * s.stars * far.gain, starPoints: far.points, airglow: s.airglow ? AIRGLOW : [0, 0, 0],
        ovMode, ovOpacity: (look === 'night' ? 1.8 : 0.55) * k, ring, ...tints,
        // (D1060) An invented planet's clouds stand as high as its air is deep (the Earth's: 8 km).
        ...(!earth && this.worn.weather ? { cloudH: Math.max(2, Math.min(24, 0.94 * this.worn.weather.spec.scaleHeightKm)) } : {}),
        // (D1067) Its deck: an even layer, as closed as it is.
        ...(deck ? { cloudCover: deck.cover, cloudH: deck.cloudH } : {}),
      },
      exposure: 5.5 * ev, bloom: 0.03 * s.glow, grain: 0.004 * s.grain,
      light: this.lightFor(w, date, far.gain, eyeStops), ...(earth ? {} : { suns: this.sunsAt(w, time) ?? undefined, bodies: this.bodiesFor(w, time) }), starGrain: s.starFace, heat, cloudsMade: !earth || this.weatherTrial, cloudsFine: this.cloudsFine, cloudsDeep: this.cloudsDeep && (!earth || this.weatherTrial),
    });
  }

  /**
   * (D447) Another planet's frame: the camera in the Earth's units made the planet's (the same views at the same
   * share of its size), on its own turning axes; its picture lit by its Sun, its air and ring as it has them.
   */
  private planetFrame(W: number, H: number, view: C.View, date: Date, w: World, eyeStops: number): Frame {
    const s = this.settings, far = this.far(this.cameraFor(view, date, w)), cam = far.cam;
    const a = w.air;
    const atmosphere = s.air && a ? makeAir(w.R, { ...a, k: (a.k ?? 1) * s.airThickness, dust: (a.dust ?? 1) * s.haze }) : null;
    const rings = this.ringOf(w), ring = rings ? { inner: rings.inner, outer: rings.outer, opacity: rings.opacity, color: rings.color } : null;
    return makeFrame({
      W, H, cam, date, world: w, air: atmosphere, moon: false, textures: this.textures(), sunHidden: far.hidden,
      look: {
        lights: 0, relief: 0, glint: 0, cloudGain: 0, cloudShadow: 0, starGain: 0.12 * NIGHT_SHOWN * s.stars * far.gain, starPoints: far.points, airglow: [0, 0, 0], ovMode: 0,
        saturation: w.saturation, ring,
      },
      exposure: w.exposure * Math.pow(2, s.exposure), bloom: 0.03 * s.glow, grain: 0.004 * s.grain,
      light: this.lightFor(w, date, far.gain, eyeStops), bodies: this.bodiesFor(w, date.getTime()),
    });
  }

  // ---------------------------------------------------------------- the eye (D1001)
  /**
   * The eye's camera between frames: a reading come back from the card says where the eye is heading, and it eases
   * there by the clock (`dt` seconds). True when its setting changed: the picture is to be drawn again.
   */
  private eyeTick(dt: number): boolean {
    const r = this.renderer, e = this.eye;
    const got = r.meterPoll();
    if (this.settings.camera !== 'eye') { e.stops = e.target = 0; return false; }
    if (got) { e.read = e.asked; e.target = this.eyeHeading(got.peak, got.tag, e.target, e.askedSharp); }
    if (e.stops === e.target) return false;
    e.stops = easeEye(e.stops, e.target, dt);
    return true;
  }
  /** After a frame, or at rest: the meter is asked about the picture on the screen, if it has not been. True while an answer is awaited. */
  private eyeAsk(): boolean {
    const r = this.renderer, e = this.eye;
    if (this.settings.camera !== 'eye') return false;
    if (!r.meterPending && e.asked !== this.drawn && r.meterBegin(e.shown)) { e.asked = this.drawn; e.askedSharp = this.kind === 'sharp'; }
    return r.meterPending;
  }
  /** Whether the picture on the screen is the eye's settled one (always, under the other cameras): for tests and pictures. */
  settled(): boolean {
    const e = this.eye, w = this.world();
    // (D1135) ...its rings' picture is there, and the drawing with the worlds round it.
    if ((w.ring && !this.ringOf(w)) || this.renderer.ballsWait()) return false;
    // (D1060) ...and an invented planet's clouds are made, where it has or may yet get any.
    if ((w.id === 'invented' || this.weatherTrial) && (this.worn.weatherAwaited || this.cloudsShown() === 'making')) return false;
    if (this.settings.camera !== 'eye') return true;
    return !this.renderer.meterPending && e.read === this.drawn && e.stops === e.target && e.shown === e.stops;
  }
  /**
   * Where the eye comes to rest on a view at a moment: found on small pictures, from the day's setting, so the same
   * every time whatever the screen showed before (stills, and a film's first frame).
   */
  private eyeAtRest(view: C.View, time: number, W: number, H: number): number {
    if (this.settings.camera !== 'eye') return 0;
    const r = this.renderer, w = Math.min(W, 960), h = Math.max(16, Math.round((w * H) / W));
    let stops = 0;
    for (let i = 0; i < 20; i++) {
      const f = this.frame(w, h, view, time, stops);
      if (!f.meter) return 0;
      r.render(f, { ...SHARP, scale: 1 });
      const peak = r.meterNow();
      if (peak === null) return stops;
      const t = darkTarget(peak, stops, this.eyeMost(view, time));
      if (Math.abs(t - stops) < 0.05) return t;
      stops = t;
    }
    return stops;
  }
  /** The light the world shown gets from its star (the Earth's sunlight 1; D1120: `suns`, from each of two or more) in words, the camera, and the eye's opening (stops). */
  light(): { S: number; suns?: number[]; text: string; camera: CameraKind; eyeStops: number; settled: boolean } {
    const w = this.world(), S = w.id === 'earth' ? 1 : w.light(A.moment(new Date(this.settings.time)).jdTT), suns = this.sunsAt(w, this.settings.time)?.map((s) => s.S);
    return { S, suns, text: lightText(S, suns), camera: this.settings.camera, eyeStops: this.eye.stops, settled: this.settled() };
  }

  private tick(now: number) {
    if (this.disposed || this.filming) return;
    const dt = this.lastFrameAt ? Math.min(0.1, (now - this.lastFrameAt) / 1000) : 1 / 60;
    let changed = false;
    // (D1060) An invented planet's clouds in the making: a step further, and on with it next time.
    if (this.loaded && this.cloudsWork()) this.invalidate();
    // The time runs on.
    if (this.settings.speed) {
      const t0 = this.settings.time;
      this.settings = { ...this.settings, time: t0 + this.settings.speed * dt * 1000 };
      // (D448) Past the Moon the camera stays where it is among the stars as the clock runs.
      if (!this.path && !this.anim) this.view = amongStars(this.view, this.world(), t0, this.settings.time);
      changed = true;
      if (performance.now() - this.lastReportAt > 200) this.reportTime();
    }
    // (D448) The camera on its path: by the clock, and by the seconds of the screen.
    if (this.path) {
      this.path.seconds += dt;
      this.view = pathView(this.path.start, this.settings.time, this.path.seconds, this.world());
      this.cameraMoves();
      changed = true;
      // (Out as far as it goes: the camera stays there, free again.)
      if (this.path.start.kind === 'out' && outDone(this.path.start, this.path.seconds)) this.stopPath();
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
    // (D1001) The eye: by the clock's true seconds (a slow card's eye is as quick as a fast one's).
    if (this.eyeTick(this.lastFrameAt ? Math.min(5, (now - this.lastFrameAt) / 1000) : 1 / 60)) changed = true;
    // (D1083) The clouds' height has come from the card: the picture drawn without it is drawn again. (D1087: where their
    // picture is made too; else it is drawn again when that is.)
    if (this.renderer.twinCame() && this.worn.heightOf >= 0) changed = true;
    // (D1135) ...and so have the worlds round this one.
    if (this.renderer.ballsCame()) changed = true;
    if (changed) { this.moving = true; this.lastMove = performance.now(); }
    const [W, H] = this.size();
    if (`${W}x${H}` !== this.drawnSize) { changed = true; this.drawnSize = `${W}x${H}`; }
    if (!this.loaded) { this.lastFrameAt = now; if (changed) this.invalidate(); return; }
    // (D1007) A kind of world shown for the first time: asked again each frame until the card has prepared it. No
    // frame of it is drawn yet, and the stats say so. (D1014) The world seen before never stands there for it: a plain
    // ball does; where the processor draws, for its first frame's seconds too.
    const w = this.world(), another = this.pictured !== w.id;
    if ((another && this.renderer.software && !this.ball) || !this.prepared()) {
      if (another) {
        const seen = this.seen();
        this.renderer.ball(this.frame(W, H, seen), this.far(this.cameraFor(seen, new Date(this.settings.time), w)).hidden);
        this.ball = true;
      }
      this.lastFrameAt = now; this.kind = 'none'; this.preparing = true;
      if (!this.failed) this.invalidate();
      return;
    }
    this.preparing = this.ball = false;
    const still = performance.now() - this.lastMove > 450;
    const q = this.settings.quality;
    const sharp = q === 'sharp' || (q === 'auto' && still && !this.pointer);
    if (sharp && this.kind === 'sharp' && this.lastSharp >= this.lastMove && !changed) {
      this.lastFrameAt = now;
      // (D1001) At rest, the eye's meter still has its word to say about the picture shown. (D1083: and the card,
      // while it prepares the clouds' height for it.)
      if (this.eyeAsk() || this.renderer.twinWaits()) this.invalidate();
      return;
    }
    // P6: while moving, the picture gives way when the card falls behind (and comes back when it keeps up).
    if (!sharp) this.adapt(now);
    else this.frameGaps = [];
    const quality: Quality = sharp ? { ...SHARP, scale: 1 } : { ...QUICK, scale: this.scale };
    const seen = this.seen();
    const frame = this.frame(W, H, seen);
    this.renderer.render(frame, quality, this.renderer.software && sharp ? 8 : 1);
    this.pictured = w.id;
    this.kind = sharp ? 'sharp' : 'quick';
    this.drawn++;
    // (D1001) What the eye's meter will be asked about; a frame without one (a lamp's light, far out) leaves the eye at the day's setting.
    if (!frame.meter) { this.eye.stops = this.eye.target = 0; this.eye.asked = this.eye.read = this.drawn; }
    this.eye.shown = frame.meter ? frame.light.stops : 0;
    this.o.onFrame?.(C.projector(seen, W, H), W, H, this.farCamera(seen));
    if (sharp) { this.lastSharp = performance.now(); this.moving = false; }
    this.lastFrameAt = now;
    // Keep drawing while anything moves; once still, one more frame (the sharp one) after a pause.
    // (D1001) ...and while the eye's meter is awaited, or the eye is on its way.
    // (D1087) ...and while the clouds' height is to be made for what the eye has come close to.
    // (D1138) ...and, once still, while the card prepares the worlds round this one or the clouds' height: a camera without a
    // meter asks nothing else, and the picture stood without them until something moved.
    const eyeBusy = (frame.meter && this.eyeAsk()) || this.eye.stops !== this.eye.target;
    if (this.settings.speed || this.anim || this.keyMove() || (this.path && movesAlone(this.path.start.kind)) || eyeBusy || this.cloudsShown() === 'making' || ((sharp || q === 'quick') && this.renderer.twinWaits())) this.invalidate();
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
    const at = (e: MouseEvent) => { const r = c.getBoundingClientRect(); const k = c.width / Math.max(1, r.width); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k] as const; };
    const own = (e: MouseEvent) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('mousedown', (e) => { if (this.hand) e.preventDefault(); });
    c.addEventListener('pointerdown', (e) => {
      if (this.pointer) return;
      const hand = this.hand, menu = e.button === 2 || (e.ctrlKey && /mac/i.test(navigator.platform));
      if (!hand) c.focus();
      c.setPointerCapture(e.pointerId);
      const [x, y] = at(e);
      if (hand && e.button === 0 && !menu) { this.pointer = { id: e.pointerId, x, y, look: false, hand: true }; hand.down(...own(e)); c.style.cursor = hand.cursor(); return; }
      this.anim = null;
      const look = hand ? e.button === 1 || e.shiftKey : e.button === 2 || e.shiftKey;
      // (On the station's orbit, looking around turns the way the camera looks, and the station flies on.)
      if (!(look && this.path?.start.station)) this.stopPath();
      this.pointer = { id: e.pointerId, x, y, look, still: !!hand && menu };
      c.style.cursor = this.pointer.look ? 'move' : 'grabbing';
      this.touch();
    });
    c.addEventListener('pointermove', (e) => {
      if (this.hand && (!this.pointer || this.pointer.hand)) { this.hand.move(...own(e)); c.style.cursor = this.hand.cursor(); return; }
      if (!this.pointer && (this.points || this.worlds)) c.style.cursor = this.worlds?.moves(...own(e)) ?? this.points?.moves(...own(e)) ?? 'grab';
      if (!this.pointer || e.pointerId !== this.pointer.id) return;
      const [x, y] = at(e);
      const p = this.pointer;
      p.gone = (p.gone ?? 0) + Math.hypot(x - p.x, y - p.y);
      // (A press that asks for the menu moves nothing until it has gone a few pixels.)
      if (p.still) { if (Math.hypot(x - p.x, y - p.y) < 4) return; p.still = false; }
      const seen = this.seen();
      this.view = { ...(p.look ? C.look(seen, c.width, x - p.x, y - p.y) : C.drag(seen, c.width, c.height, p.x, p.y, x, y)), fov: this.view.fov };
      const st = this.path?.start.station;
      if (this.path && st) this.path.start = { ...this.path.start, station: { ...st, look: lookOn(st, this.view, this.settings.time, this.world()) } };
      p.x = x; p.y = y;
      this.cameraMoves();
      this.touch();
    });
    const up = (e: PointerEvent) => {
      if (!this.pointer || e.pointerId !== this.pointer.id) return;
      const was = this.pointer, hand = this.hand, gone = e.type === 'pointercancel';
      this.pointer = null;
      c.style.cursor = hand ? hand.cursor() : 'grab';
      if (was.hand || was.still) {
        if (gone) hand?.stops(); else if (was.hand) hand?.up(...own(e)); else hand?.still(e, ...own(e));
        if (hand) c.style.cursor = hand.cursor();
        return;
      }
      if (e.button === 0 && !was.look && !gone && (was.gone ?? 0) < 4) {
        // (D1137) A world in the sky first (its view is on its way: nothing else moves the camera now); else what of the map is there.
        if (this.worlds?.pressed(...own(e))) { this.worldPressed = performance.now(); return; }
        this.points?.pressed(e, ...own(e));
      }
      this.viewMoved();
      this.touch();
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => { if (!this.pointer) { this.worlds?.leaves(); (this.hand ?? this.points)?.leaves(); } });
    // (input-29, D497) A double-click flies closer to the place under the pointer: it comes to the middle, at half the height.
    c.addEventListener('dblclick', (e) => {
      if (e.button !== 0 || e.shiftKey || this.hand || performance.now() - this.worldPressed < 700) return;
      const [x, y] = at(e);
      this.goTo(C.zoom({ ...C.drag(this.seen(), c.width, c.height, x, y, c.width / 2, c.height / 2), fov: this.view.fov }, 4, this.topAlt()), false, 700);
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.anim = null;
      this.stopPath();
      const steps = -e.deltaY / (e.deltaMode === 1 ? 3 : 100);
      // (D448) Out past the Moon to the galaxy, round the Earth and the planets.
      this.view = C.zoom(this.view, Math.max(-4, Math.min(4, steps)), this.topAlt());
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
        if (k !== 'shift') this.stopPath();
        this.touch();
      } else if (k === ' ') {
        e.preventDefault(); e.stopPropagation();
        // (Only the first press, D497: a key held a moment too long would switch the clock on and off again and again.)
        if (e.repeat) return;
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

  /** How many times the camera has moved (D445), and whether it is at rest: not held, gliding or flown by keys. */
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
      light: earth ? 1 : w.light(A.moment(date).jdTT), suns: this.sunsAt(w, this.settings.time)?.map((s) => s.S), eyeStops: this.eye.stops, preparing: this.preparing && !this.failed,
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
  async picture(W: number, H: number, over?: (ctx: CanvasRenderingContext2D, at: C.Projector, W: number, H: number, far: FarCamera) => void): Promise<Blob> {
    // (D1135) The rings' picture first, where it is still on its way.
    if (this.world().ring && !this.ringOf(this.world())) await this.worldPictures();
    this.cloudsFor(this.settings.time, W, H, this.view);
    // (D1001) The eye's camera: settled first, the same every time.
    const f = this.frame(W, H, this.view, this.settings.time, this.eyeAtRest(this.view, this.settings.time, W, H));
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
    over?.(ctx, C.projector(this.view, W, H), W, H, this.farCamera());
    this.touch();
    return await new Promise<Blob>((res, rej) => off.toBlob((b) => (b ? res(b) : rej(new Error('The picture could not be made.'))), 'image/png'));
  }

  // ---------------------------------------------------------------- films (D448)
  /**
   * A film begins: the path it follows starts from the view and the moment now (`time0`: its first frame's, for a film
   * round a moment), and nothing else is drawn until it ends. Null while the globe is busy or not yet loaded.
   */
  beginFilm(kind: PathKind, time0 = this.settings.time): PathStart | null {
    if (this.busy || !this.loaded || this.filming) return null;
    this.busy = this.filming = true;
    this.filmEye = null;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    // (A film of the station's orbit the camera is on goes on along it, looking as it looks.)
    const live = this.path?.start;
    return kind === 'station' && live?.station && time0 === this.settings.time ? live : startPath(kind, this.view, time0, this.world(), this.reachKm() || undefined);
  }

  /**
   * The film's frame `i`, drawn at full quality at its size into the globe's canvas (to be copied out at once): the
   * view and the moment its path and clock give, and where places are on it.
   */
  filmFrame(f: FilmPlan, i: number): { view: C.View; time: number; at: C.Projector; far: FarCamera } {
    const time = f.time0 + (i / f.fps) * f.speed * 1000;
    const view = pathView(f.start, time, i / f.fps, this.world(), f.decade);
    const r = this.renderer, q: Quality = f.W * f.H > 4.2e6 ? { ...STILL, scale: 1 } : STILL;
    this.cloudsFor(time, f.W, f.H, view);
    // (D1001) The eye's camera on the film's own clock: settled at its first frame (or after a gap), then eased a
    // frame's time each frame toward what the meter said of the frame before: the same film every time.
    let eye = this.filmEye;
    if (this.settings.camera !== 'eye') eye = null;
    else if (!eye || eye.i !== i - 1) { const at = this.eyeAtRest(view, time, f.W, f.H); eye = { i, stops: at, target: at }; }
    else eye = { i, stops: easeEye(eye.stops, eye.target, 1 / f.fps), target: eye.target };
    const frame = this.frame(f.W, f.H, view, time, eye?.stops ?? 0);
    r.render(frame, q, Math.max(1, Math.ceil((f.W * f.H * q.scale * q.scale) / (r.software ? 0.25e6 : 2e6))));
    if (eye && frame.meter) { const peak = r.meterNow(); if (peak !== null) eye.target = this.eyeHeading(peak, eye.stops, eye.target, true, this.eyeMost(view, time)); }
    this.filmEye = eye;
    return { view, time, at: C.projector(view, f.W, f.H), far: this.farCamera(view, time) };
  }

  /** The film has ended (made or stopped): the globe is drawn again as it was. */
  endFilm(): void {
    if (!this.filming) return;
    this.busy = this.filming = false;
    this.lastFrameAt = 0;
    this.touch();
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.clearInterval(this.statsTimer);
    window.clearTimeout(this.viewTimer);
    this.resizeObs.disconnect();
    this.weatherMaker?.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}

export { RAD };
