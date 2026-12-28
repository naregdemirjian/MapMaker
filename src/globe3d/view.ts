// The globe on the screen (D444): a canvas of its own in a box of the page, the camera moved by the pointer and the
// keys, the time running, and frames drawn only when something changes (P5): quick while moving, sharp half a second
// after it stops (P7), the picture a little smaller while the card falls behind (P6). Also the speed test (P12) and
// pictures out. Knows nothing of the app: the Globe studio drives it (entry.ts, src/ui/components/Globe*.tsx).
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import { GlobeRenderer, OWN_PICTURE, OWN_PICTURES, QUICK, SHARP, STILL, sceneOf, type Frame, type Mat3, type OwnDraw, type Quality, type Slot, type Vec4 } from './renderer.ts';
import type { SceneKind } from './shaders.ts';
import type { TownLights } from './towns.ts';
import { makeFrame, fromEarth, air as makeAir, EARTH_AIR, AIRGLOW, subSolar, moonAge, type Camera, type FrameOptions, type LightOptions } from './scene.ts';
import { darkTarget, darkMost, darkMore, groundOpen, easeEye, EYE_HOLDS, NIGHT_SHOWN, LAMP_FILM, GLASS_FILM, GLASS_SHOWN } from './light.ts';
import { DAY_ROWS, DAY_STEPS, declinationAt, glows, monthsAt, noonK, placePicture, storedHeat, type HeatSpec } from './heat.ts';
import { prepareSteps, prepareWeather, weatherSteps, type Weather, type WeatherFields, type WeatherSpec } from './weather.ts';
import { WeatherMaker, cloudPictureWidth, type CloudJob } from './weather-gl.ts';
import { loadSky, loadEarth, loadMoon, loadWorld, type Progress } from './assets.ts';
import { EARTH, worldOf, subSolarOn, toOwn, toWorld, inventedWorld, type World, type InventedSpec } from './worlds.ts';
import { mapAir } from './air.ts';
import { aroundAt, nextMeeting, type Around, type Meeting, type Pair, type Sun, type SystemOf } from './bodies.ts';
import { groundAt, inSky, meetingFrom, meetingView, listed, pressedIn, viewTo, type InSky, type Listed } from './sky.ts';
import { BALLS_TWIN } from './shaders.ts';
import { WORN_BALLS, fillLight, type OwnPicture } from './bodies-frame.ts';
import * as V from './system-view.ts';
import { OUTSIDE, SystemCamera, type OwnSystem } from './system-flight.ts';
import * as Hand from './hand.ts';
import { overSystem, type InSystem, type Over } from './system-over.ts';
import * as C from './camera.ts';
import { startPath, pathView, movesAlone, lookOn, outDone, amongStars, axesAt, carry, type PathKind, type PathStart } from './paths.ts';
import { counts, fineness } from './pace.ts';
import * as Ground from './stand.ts';
import * as Films from './system-films.ts';
import type { SkyField } from './sky-field.ts';
import { ownSky, farWeights, SKY_ONLY_KM, REACH_KM, type FarCamera, type Reach } from './far.ts';
import { airOfLook, dyedFace, dyes, ringsOfLook } from './world-look.ts';
import { DEFAULT_SETTINGS, GLOBE_WORLDS, PRESETS, CLOCK_RUNS, CLOCK_OUTSIDE, CLOCK_FASTEST, PLAIN_LOOK, hexLinear, lampLit, mapPictureOf, lightText, worldLookOf, type GlobeSettings, type Stats, type SpeedRow, type Preset, type MapLook, type MapPicture, type CameraKind, type WorldLook } from './settings.ts';

export { DEFAULT_SETTINGS, PRESETS, OUTSIDE, type GlobeSettings, type OwnSystem, type Stats, type SpeedRow, type Preset };

/** The shader's way of laying the map over the ground, for each look (D445). */
const OV_MODE: Record<MapLook, number> = { photo: 0, atlas: 1, tint: 2, night: 3, glass: 4, map: 5 };

/**
 * A lamp for the looks lit like a globe on a desk (D445): from over the viewer's left shoulder, 29° off the line of
 * sight (world axes). Further round (53° was tried), the edge of the light crosses the globe's face and the air there
 * glows red like a sunset.
 */
export const lampAt = (cam: Camera): Vec3 => A.add(A.add(A.scale(cam.right, -0.38), A.scale(cam.up, 0.3)), A.scale(cam.fwd, -0.875));

const RAD = Math.PI / 180;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** (D447) A project's invented planet for the globe: its pictures (made by the app) and its numbers. */
export interface InventedPictures {
  key: string; spec: InventedSpec; colour: ImageData; water: ImageData;
  heights: { width: number; height: number; km: Float32Array };
}
/** (D1204) No larger a world has ground to stand on (km: as large as the planet maker makes them; own-system.ts mapProblem). */
const GROUND_KM = 20000;
const worldNamed = (id: GlobeSettings['world']) => GLOBE_WORLDS.find((w) => w.id === id);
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
  /** In a system of the user's own: which of its bodies it is (null: a planet alone), when it was last wanted (the one wanted least gives way to another), and how much of its picture has come (0 to 1: until all of it is there it is a ball; then it comes over that in half a second). */
  body: number | null; used: number; came: number;
  /** ...and the mark that its pictures' keys begin with (`OwnSystem.mark`; '': alone). */
  mark: string;
  /** (D447) The planet, once its pictures are on the card, and what they show. (D1014) The planet whose pictures are being made, plain grey (awaits). */
  invented: World | null; coming: World; key: string; spec: InventedSpec | null;
  /** (D1220) Its heights on the card (`high:invented`): how many rows they have and how high the highest land is (km); null: not there. */
  high: { rows: number; top: number } | null;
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
  /** (D1169) ...how wide that is (dots). */
  cloudsWide: number;
  /**
   * (D1087) The month whose picture of the clouds with height (two layers) is on the card (-1: none): a second picture of the
   * same weather, made when the eye first comes close enough to see it. From afar the clouds are drawn from the first.
   */
  heightOf: number;
  /** (Map Studio, D4033) The lights of its towns on its night side (null: none were given it). */
  towns: TownLights | null;
}
const bare = (tag = '', body: number | null = null): Worn => ({
  tag, body, used: 0, came: 0, mark: '', invented: null, coming: PENDING, key: '', spec: null, high: null, seen: undefined, heat: null, heatOn: { place: NaN, day: NaN, tables: new Map(), picture: null },
  weather: null, weatherKey: '', weatherAwaited: false, cloudsOf: -1, cloudsDrawn: 0, cloudsWide: 0, heightOf: -1, towns: null,
});
/** (D1169) Nothing: open space's. */
const OPEN = bare('@');
/** (D1169) The names of a planet's pictures on the card (`mine`). */
const PICTURES = ['world:invented', 'nrm:invented', 'high:invented', 'water:invented', 'clouds:invented', 'clouds:height', 'heat:place', 'heat:day', 'world:coming'];
/** (D1169) So many worlds of a system are kept on the card, the one the camera is at among them. */
export const WORLDS_KEPT = 3;
/** (D1169) A world's picture that comes late comes over its ball in so many seconds. */
const COMES_IN = 0.5;
/** (D1186) ...and over how many a place's sky, once made, over the app's own. */
const SKY_TURNS = 1.2;
/** (D1206) From the ground a ray takes all its steps through the air: a short one took a third of them, too few for dust as low as Mars has (a check pattern in its sky). */
const allSteps = (v: C.View, q: Quality): Quality => (Ground.looksOut(v) ? { ...q, stepsMin: q.steps } : q);
/** (D1169) How wide the clouds' picture is of a world the camera is not at (or still flying to). */
const CLOUDS_AFAR = 2048;
/** (D1169) What the space of a system gives a frame of one of its worlds, in place of what the view knows of a world alone. */
interface Among { around: Around; celestial: Mat3; eyeS: number; closes?: number; open?: boolean; alone?: boolean; empty?: boolean; even?: boolean; fill?: number; starlight?: number | null; glareWide?: number; faces?: NonNullable<FrameOptions['system']>['faces']; pics?: NonNullable<FrameOptions['system']>['pics']; rings?: NonNullable<FrameOptions['system']>['rings']; /** (D1185) What the maps further out leave of the sky (its stars as points, all of it), and whether the system's own stars and worlds are gone. */ sky?: { points: number; gain: number; gone: boolean } }
/** (D1169) How a frame's picture is to be shown: how wide it is where the frame is a smaller one of it (which world is drawn in full goes by that), how many dots of the drawing a dot of it has. */
interface Dots { wide?: number; scale?: number }

interface MapSlot {
  key: string; kind: MapPicture | ''; box: [number, number, number, number] | null;
  pending: { key: string; kind: MapPicture | ''; box: [number, number, number, number] | null; cancel: () => void } | null;
}

/**
 * (D448) A film: the path it follows from where it began, the clock's moment at its first frame and its speed (the
 * clock's seconds a second of film), its frames a second and size; `decade`, the seconds of film each ten-fold takes
 * on the way out.
 */
export interface FilmPlan { start: PathStart; time0: number; speed: number; fps: number; W: number; H: number; decade?: number; /** (D1185) How long the way out of a solar system of the user's own takes (seconds). */ way?: number; /** (D1253) A ready film's part: what it shows, and the film's second at which it begins. */ shot?: Films.Shot; from?: number }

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
  /** (D1169) In a system of the user's own: the camera has set out for a body, has come to it, or was stopped on the way (`GlobeView.at`, `flying`). */
  onTravel?: () => void;
  /** (D439, D442) How far out the camera may go (to the galaxy where nothing is said): past the Moon only where the map is linked on. */
  reach?: Reach;
  /** (D1120) The star system round the invented planet (`setSystem`); (D1135) or round the real planet shown (`systemOf`). */
  system?: SystemOf | null;
  systemOf?: string;
}

/**
 * (D671) Another hand on the globe, where something else than turning it is done there (the plan): it has the left button,
 * and the pointer while no button is down, and the keyboard stays where it is. The other buttons move the camera: the right
 * one turns it (D1256: as the left one does elsewhere), and one that did not move is said; the middle one flies on and back, with
 * Shift moves aside. (In the page's own pixels.)
 */
export interface GlobeHand { down(x: number, y: number): void; move(x: number, y: number): void; up(x: number, y: number): void; still(e: PointerEvent, x: number, y: number): void; leaves(): void; stops(): void; cursor(): string }
/** (D9018) What of the map on the globe can be pressed: told where the pointer is while no button is down (its answer: the cursor, null: the globe's own), and of a press that moved nothing (its answer: whether it was for something of the map; else the ground has it, D1209). (In the page's own pixels.) */
export interface GlobePoints { moves(x: number, y: number): string | null; pressed(e: PointerEvent, x: number, y: number): boolean; leaves(): void }

/** (D1137) The worlds in the sky that can be pressed: told where the pointer is (its answer: the cursor, null: none there), of a press that moved nothing (its answer: whether one is there), and (D1256) of a double click (its answer: whether that was for a world there, or for the empty sky). */
export interface GlobeWorlds { moves(x: number, y: number): string | null; pressed(x: number, y: number): boolean; double(x: number, y: number): boolean; leaves(): void }
/** (D1256) What a drag does with the camera: round what is selected, aside, on and back, about where it stands (as on the ground, or free), or something else's. */
type Drag = 'round' | 'slide' | 'ahead' | 'look' | 'sky' | 'hand';
/** (D1204) The ground of the world shown, where it has any: told of a press there that moved nothing and was for nothing else (the place, in degrees, and where it is in the page's own pixels; either button). `cursor`: over the globe while a place is asked for. */
export interface GlobeGround { pressed(lon: number, lat: number, x: number, y: number): void; cursor?: string }

export class GlobeView {
  readonly canvas: HTMLCanvasElement;
  hand: GlobeHand | null = null;
  points: GlobePoints | null = null;
  worlds: GlobeWorlds | null = null;
  grounds: GlobeGround | null = null;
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
  /** The sharp picture at rest to be drawn once more, with nothing moving. */
  private once = false;
  private lastSharp = -1;
  private moving = false;
  private kind: Stats['kind'] = 'none';
  private scale = 1;
  private frameGaps: number[] = [];
  private lastFrameAt = 0;
  private keys = new Set<string>();
private pointer: { id: number; x: number; y: number; how: Drag; still?: boolean; /** The upright axis of the drag, kept to its end. */ axis?: Vec3; /** How far it has gone since it went down. */ gone?: number } | null = null;
  /**
   * (D1256) What is selected, and the hand goes round: the world shown ('own', where it stands alone), or a body by its number (in a
   * system also the middle of a map further out); null: nothing, the camera is free. Nothing in the picture tells of it.
   */
  private held: 'own' | number | null = 'own';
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
  private cloudsMaking: { worn: Worn; month: number; high: boolean; steps: Generator<void, WeatherFields, void> | null; fields: WeatherFields | null; begun?: Generator<void, CloudJob | null, void> | null; job: CloudJob | null; rows: number; at: number } | null = null;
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
  /** (D1185) The film being made goes out from the user's own system: where the camera stood before. */
  private wayOut: { at: number; left: number } | null = null;
  /** (D448) A film is being made: nothing else is drawn meanwhile. */
  private filming = false;
  /**
   * (D1001) The eye's camera: how far it has opened in the dark (stops over the day's setting) and where it is heading
   * (the meter's last word); the setting the picture on the screen was drawn with, and which frames the meter was
   * asked about and has answered for (by their count).
   */
  private eye = { stops: 0, target: 0, shown: 0, asked: -1, read: -1, askedSharp: false, day: 0 };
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
    this.onFeet = Ground.looksOut(this.view);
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
    // (D1230) A system opened at a world of its own that wears the real Earth waits for the Earth's pictures as the Earth's own globe does: the Earth is then the first picture seen.
    const earth = this.settings.world === 'earth', own = !earth && this.earthWaits();
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r())), total = earth ? 9 : own ? 7 : 3;
    let done = 0;
    const step = (what: string) => this.o.onProgress?.({ done: ++done, total, what });
    this.o.onProgress?.({ done, total, what: 'Reading the pictures' });
    // (All of it is asked for at once, and sent to the card as it comes: the Earth's own only where it is the world shown.)
    await Promise.all([loadSky(this.renderer, frame, step), earth || own ? this.bringEarth(earth, step) : null]);
    step('Ready');
    await this.worldPictures();
    if (own && this.sys && !this.disposed) this.layEarth(this.sys.at);
    // (The shaders were given to the card first; they may still be preparing.)
    while (!this.disposed && !this.renderer.ready(this.scene())) await frame();
    this.loaded = true;
    this.invalidate();
  }
  /**
   * (D1222) The real Earth's pictures (its ground, relief, heights, clouds and lights; `moon`: its Moon's too) are brought when a world is
   * shown that has them, once, and stay: the Earth itself, or a world of a system's that wears it. (Before, every globe held them.) Until
   * they have all come the Earth is drawn with a small picture of itself, so it is seen as soon as it ever was.
   */
  private bringEarth(moon: boolean, step: (what: string) => void = () => {}): Promise<unknown> {
    const r = this.renderer, frame = () => new Promise<void>((go) => requestAnimationFrame(() => go()));
    this.earthComing ??= loadEarth(r, frame, step).then((h) => { this.earthHigh = h; this.touch(); });
    if (moon) this.moonComing ??= loadMoon(r, frame, step).then(() => { this.moonThere = true; this.touch(); });
    return Promise.all([this.earthComing, moon ? this.moonComing : null]);
  }
  private earthComing: Promise<void> | null = null;
  private moonComing: Promise<void> | null = null;
  private moonThere = false;
  /** ...and whether the world shown waits for them (a still waits with it). */
  private earthWaits(): boolean {
    const e = this.settings.world === 'earth';
    return e ? !this.earthHigh || !this.moonThere : !this.earthHigh && !!this.sys && !!this.sys.sys.seat(this.sys.at)?.world?.wears;
  }
  /** ...waited for: by a still, a film, the speed test. */
  async earthHere(): Promise<void> { if (this.earthWaits()) await this.bringEarth(this.settings.world === 'earth'); }
  /** ...asked for, once the globe is open; it says so where they cannot be read. */
  private earthSoon(moon: boolean, then?: () => void): void {
    this.bringEarth(moon).then(() => { if (!this.disposed) then?.(); }, (e) => {
      this.earthComing = this.moonComing = null;
      if (this.disposed) return;
      console.error(e);
      this.o.onError?.(e instanceof Error ? e.message : String(e));
    });
  }

  /** Changes settings; the globe is drawn again. */
  set(s: Partial<GlobeSettings>): void {
    const was = this.settings.world, ringsWere = this.dressed().rings;
    // (A path belongs to the world it began on.)
    if (s.world !== undefined && s.world !== was) this.stopPath();
    const t0 = this.settings.time;
    this.settings = { ...this.settings, ...s };
    // (D448) A moment chosen: past the Moon the camera stays where it is among the stars.
    if (s.time !== undefined && this.settings.world === was && !this.path && !this.anim) this.view = this.onWith(t0, this.settings.time);
    if (s.time !== undefined) this.timeReported = s.time;
    if (this.settings.world !== was) this.foreseeBodies();
    if (this.settings.world === 'earth' && was !== 'earth') this.earthSoon(true);
    if (this.settings.world !== was || (this.dressed().rings && !ringsWere)) void this.worldPictures();
    this.touch();
  }

  /** The view as the clock moves (paths.ts amongStars; D1169: in a system, SystemCamera.carried). */
  private onWith(t0: number, t1: number): C.View { return !this.sys && typeof this.held === 'number' ? this.withHeld(t0, t1) : this.sys ? (this.sys.flight ? this.view : this.sys.carried(this.view, t0, t1)) : amongStars(this.view, this.world(), t0, t1); }
  /** (D1169) A picture of the planet worn, by its name on the card. */
  private mine(name: string): string { return name + this.worn.tag; }
  /** (D1169) The way the map is laid over the world worn: in a system only over the one whose map is open, and by a lamp's light only where the camera is at rest there. */
  private look(): MapLook {
    const l = this.settings.mapLook;
    if (!this.sys || l === 'photo') return l;
    return this.worn.body === null || this.worn.body !== this.home || (lampLit(l) && (this.sys.at !== this.home || !!this.sys.flight)) ? 'photo' : l;
  }
  /**
   * (D447) The world shown (the invented planet plain grey while its pictures are being made; with the rings its look
   * gives it).
   */
  world(): World {
    if (this.settings.world !== 'invented') return worldOf(this.settings.world);
    if (this.sys && this.worn.body === null) return this.standIn(this.sys);
    const w = this.worn.invented ?? this.worn.coming, rings = ringsOfLook(this.dressed());
    const here = this.sys ? { ...w, light: () => this.sys!.lit(this.worn.body!, this.settings.time) } : w;
    return rings ? { ...here, ring: { ...rings, picture: RING_PICTURE } } : here;
  }

  // ---------------------------------------------------------------- each world's own look (D1200)
  /**
   * What each world of a system wears (settings.ts WORLD_LOOK_KEYS), by its body; one not told of is plain. A world shown alone
   * wears what is told with the settings.
   */
  private looks: ReadonlyMap<number, WorldLook> = new Map();
  /** (D1208) The world that is about to be given rings: the camera comes to it as far off as they need, so that they are seen whole when they come. */
  ringsFor: number | null = null;
  private lookedAs = new Map<number, { of: GlobeSettings; look: Readonly<WorldLook>; all: GlobeSettings }>();
  /** The settings for the world worn (or another that is kept): the eye's, with the look of that world. */
  private dressed(b = this.worn): GlobeSettings {
    if (!this.sys) return this.settings;
    const id = b.body ?? OUTSIDE, look = this.looks.get(id) ?? PLAIN_LOOK, was = this.lookedAs.get(id);
    if (was && was.of === this.settings && was.look === look) return was.all;
    const all = { ...this.settings, ...look };
    this.lookedAs.set(id, { of: this.settings, look, all });
    return all;
  }
  /** The looks of the system's worlds changed: each is drawn with its own from now on, from afar and on a flight too. */
  setLooks(looks: ReadonlyMap<number, WorldLook>): void {
    const was = this.looks, other = (a: Readonly<WorldLook> = PLAIN_LOOK, b: Readonly<WorldLook> = PLAIN_LOOK) => a !== b && JSON.stringify(worldLookOf(a)) !== JSON.stringify(worldLookOf(b));
    const changed = [...new Set([...was.keys(), ...looks.keys()])].filter((id) => other(was.get(id), looks.get(id)));
    if (!changed.length) return;
    this.looks = looks;
    if (!this.sys) return;
    if (this.ringed()) void this.worldPictures();
    for (const b of this.bags.values()) if (changed.includes(b.body!) && this.dressed(b).heatGlow > 0 && b.heat && b.heat !== 'waiting') { this.renderer.foresee(this.kindOf(b)); this.renderer.foresee(BALLS_TWIN[this.kindOf(b)]!); }
    // (Its face from afar once the hand lets go: it is not seen as a ball while it is changed.)
    window.clearTimeout(this.dressing);
    for (const id of changed) this.undressed.add(id);
    this.dressing = window.setTimeout(() => this.dressFaces(), 250);
    this.touch();
  }
  private dressing = 0;
  private undressed = new Set<number>();
  /** Whether any world of the system has rings. */
  private ringed(): boolean { return !!this.sys && this.sys.course.space.bodies.some((b) => this.looks.get(b.id)?.rings); }
  /** The faces of the worlds whose looks have changed: their colours, their air, and their light from afar with both. */
  private dressFaces(): void {
    window.clearTimeout(this.dressing);
    const ids = [...this.undressed];
    this.undressed.clear();
    if (!this.sys || this.disposed) return;
    for (const id of ids) this.dressFace(id);
    this.touch();
  }
  private dressFace(id: number): void {
    const mark = this.sys!.sys.mark(id), f = mark ? this.faces.get(mark) : undefined, seat = this.sys!.sys.seat(id), b = this.sys!.course.space.bodies.find((x) => x.id === id), s = this.looks.get(id) ?? PLAIN_LOOK;
    if (!f || !seat || !b) return;
    const ink = f.sea && dyes(s) ? JSON.stringify([s.seaColour, s.seaStrength, s.landColour, s.landStrength]) : '', new1 = ink !== f.ink;
    if (new1) { const d = ink ? dyedFace({ width: f.w, height: f.h, ...f.bare }, f.sea!, s) : f.bare; f.ink = ink; f.data = d.data; f.mean = d.mean; }
    f.air = s.air && seat.world.air ? V.airDepth({ R: seat.world.R, air: airOfLook(seat.world.air, s) }) : [0, 0, 0];
    Object.assign(b, V.afar(f.mean, f.air));
    if (new1 && f.layer >= 0) this.renderer.faceLayer(f.layer, f.w, f.h, f.data);
  }
  /** Rings round the balls of a frame, by the body (none until their picture is there): the way their plane faces on the frame's axes (`turn`: from those onto the body's own). */
  private ballRings(turn: (id: number) => Mat3): NonNullable<FrameOptions['system']>['rings'] {
    if (!this.ringed() || !(this.ringsLost || this.renderer.tex['ring:saturn'])) return undefined;
    return (id) => { const r = this.looks.get(id), rings = r && ringsOfLook(r); if (!rings) return null; const m = turn(id); return { ...rings, axis: [m[6], m[7], m[8]] }; };
  }

  /**
   * (D1014) The invented planet whose pictures are being made: as large as it is, lit by its own star, in its own air,
   * its ground plain grey. So nothing else stands in for it, and nothing jumps when its ground comes.
   */
  awaits(spec: InventedSpec): void {
    this.worn.coming = inventedWorld(spec);
    this.worn.came = 1;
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
  private severalStars(): boolean { return this.sys ? this.sys.course.space.stars.length > 1 : !!this.system && this.systemOf === 'invented' && this.system.stars.length > 1; }
  /** The system round a world as bodies.ts takes it (null: there is none). (D1169: in a system of the user's own, that of the body the camera is at.) */
  private round(w: World): SystemOf | null { return this.sys ? this.sys.sys.seat(this.sys.at)?.sys ?? null : this.systemOf === w.id ? this.system : null; }
  private system: SystemOf | null = null;
  private systemKey = '';
  /** (D1120) The card refused the drawing with several suns: one star then, with the light of all, as before. */
  private oneSun = false;
  /** (D1120) The suns of the world shown at a moment, where it is drawn with two or more (null: with its one star, or by a lamp). */
  private sunsAt(w: World, time: number): Sun[] | null {
    if (!this.severalStars() || this.oneSun || w.id !== 'invented' || lampLit(this.look())) return null;
    const { suns } = this.around(w, time);
    return suns.length > 1 ? suns : null;
  }
  /** (D1135) What stands round the world shown at a moment (kept for the frame: it is asked for more than once). */
  private around(w: World, time: number): Around {
    const was = this.standing, body = this.sys ? this.worn.body ?? this.sys.at : null;
    if (was && was.time === time && was.id === w.id && was.star === w.star && was.R === w.R && was.body === body) return was.a;
    // (D1169) In a system of the user's own, from where everything in it is.
    const a = this.sys ? V.roundAbout(this.sys.course.space, w, this.sys.stand(time, body!), time).around : aroundAt(w, this.round(w), time);
    this.standing = { time, id: w.id, star: w.star, R: w.R, body, a };
    return a;
  }
  private standing: { time: number; id: string; star: World['star']; R: number; body: number | null; a: Around } | null = null;
  /** (D1135) The bodies a frame is drawn with: those round the world, or its rings' light alone; none round the Earth (its Moon is its own), nor under a lamp. */
  private bodiesFor(w: World, time: number): FrameOptions['bodies'] {
    if (w.id === 'earth' || (w.id === 'invented' && lampLit(this.look()))) return null;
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
  /** Whether rings to be drawn wait for their picture still. */
  private ringsWait(): boolean { const w = this.world(); return (!!w.ring && !this.ringOf(w)) || (this.ringed() && !this.ringsLost && !this.renderer.tex['ring:saturn']); }

  // ---------------------------------------------------------------- the worlds in its sky, to use (D1137)
  /** What stands round the world shown, by its names (null: nothing the user named, under a lamp, or not drawn). */
  private named(time: number): Around | null {
    const w = this.world(), s = this.round(w);
    if (!s || s.unnamed || !this.settings.worlds || (w.id === 'invented' && lampLit(this.look()))) return null;
    return this.around(w, time);
  }
  /** The worlds and suns now, whether in the picture or not: for the lists (empty: none). */
  skyList(): Listed[] {
    const a = this.named(this.settings.time), home = this.skyHome();
    return a && home ? listed(a, home) : [];
  }
  /** The body the world shown is, in its system: its id and name there, and what it goes round (null: no system). */
  skyHome(): { id: number; name: string; around: number } | null {
    const s = this.round(this.world());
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
    return pressedIn(this.skyNow(cam, W, H), x, y, reach, groundAt(cam, W, H, x, y, cam.R))?.id ?? (this.onMoon(x, y, reach) ? 1 : null);
  }
  /** (D1256) The real Earth's Moon there, where it is drawn, and not behind the Earth. (No name of the user's is on it: it is in no list.) */
  private onMoon(x: number, y: number, reach: number): boolean {
    if (this.sys || this.world().id !== 'earth' || !this.moonDrawn()) return false;
    const v = this.seen(), W = this.canvas.width, H = this.canvas.height, o = this.overhead()[1], to = A.sub(o.at, v.pos), z = A.dot(to, v.fwd), t = Math.tan((v.fov * Math.PI) / 360);
    if (z <= 0) return false;
    const px = W * (0.5 + A.dot(to, C.rightOf(v)) / z / t / 2), py = H / 2 - (W * A.dot(to, v.up)) / z / t / 2;
    return Math.hypot(x - px, y - py) <= Math.max(reach, (W * o.R) / z / t / 2) && (groundAt(this.farCamera(v), W, H, x, y, A.R_EARTH) === Infinity || A.len(to) < A.len(v.pos));
  }
  private moonDrawn(): boolean { return this.settings.moon && this.settings.world === 'earth' && !lampLit(this.look()) && !this.far(this.farCamera(this.seen())).hidden;
  }
  /** The camera turned to a world in the sky, and round the globe where that hides it. False: it is not there. */
  turnTo(id: number, now = false): boolean {
    // (D1204: at a body of a system that has no map, from where everything in the system is.)
    if (this.sys && this.worn.body !== this.sys.at) { const o = this.overhead().find((x) => x.id === id); if (o) this.goTo(viewTo(this.view, o.at, o.R), now); return !!o; }
    const time = this.settings.time, a = this.named(time), w = this.world(), o = a && (a.suns.find((s) => s.id === id) ?? a.balls.find((b) => b.id === id));
    if (!o) return false;
    const k = A.R_EARTH / w.R;
    this.goTo(viewTo(this.view, A.scale(this.onGlobe(o.at, time), k), o.R * k), now);
    return true;
  }
  /** A place or way on the world's axes, on the globe's turning ones. */
  private onGlobe(v: Vec3, time: number): Vec3 { return toOwn(this.world().axes(A.moment(new Date(time)).jdTT).frame, v); }
  /**
   * (D1250) The moment within the 24 hours from `from` when the place under the camera has its morning, its star some 40 degrees
   * up; or (`dark`) its evening, the star well down. Null: it is so already, or never in that time.
   */
  hourFor(from: number, dark = false): number | null { return C.hourBy((t) => this.sunHigh(t), this.settings.time, from, dark); }
  /** How high its star stands over a place (that under the camera) at a time (degrees; the highest of several). */
  sunHigh(t = this.settings.time, up: Vec3 = A.normalize(this.view.pos)): number {
    const w = this.world();
    const suns = w.id === 'earth' ? [C.placePoint(...subSolar(new Date(t)), 0)] : this.around(w, t).suns.filter((s, i, all) => i === 0 || s.S > 0.1 * all[0].S).map((s) => this.onGlobe(s.at, t));
    return Math.asin(Math.max(-1, ...suns.map((s) => Math.min(1, A.dot(A.normalize(s), up))))) / RAD;
  }
  /**
   * (Map Studio, D4034) Which of some places to see by night, each with its weight: the heaviest that has its night now, else the heaviest
   * that has one within a day (`time`: then; null: now). Null: none ever has.
   */
  nightOver(places: ReadonlyArray<{ lon: number; lat: number; weight: number }>): { lon: number; lat: number; time: number | null } | null {
    const by = [...places].sort((a, b) => b.weight - a.weight).slice(0, 60), up = (p: { lon: number; lat: number }) => A.normalize(C.placePoint(p.lon, p.lat, 0)), now = this.settings.time;
    const dark = by.find((p) => this.sunHigh(now, up(p)) < -12);
    if (dark) return { ...dark, time: null };
    for (const p of by.slice(0, 8)) { const time = C.hourBy((t) => this.sunHigh(t, up(p)), now, Math.floor(now / 86400000) * 86400000, true); if (time !== null) return { ...p, time }; }
    return null;
  }
  /** The next time a pair stands in line after `from` (the last before it: `dir` -1), within `years`: null: not then. */
  meetingOf(pair: Pair, from: number, dir: 1 | -1, years: number): Meeting | null {
    const w = this.world(), s = this.round(w);
    return s ? nextMeeting(w, s, pair, from, dir, years) : null;
  }
  /** Where a meeting is greatest on the ground (degrees), and from where it can be seen. */
  meetingAt(m: Meeting): { lon: number; lat: number; from: Array<'space' | 'ground'> } {
    const p = this.onGlobe(m.place, m.time), w = this.world();
    return { lon: Math.atan2(p[1], p[0]) / RAD, lat: Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD, from: meetingFrom(m, this.around(w, m.time), w.R) };
  }
  /** The camera goes to see a meeting (the clock is the caller's to set). */
  seeMeeting(m: Meeting, from: 'space' | 'ground', now = false): void {
    const w = this.world();
    this.goTo(meetingView(m, this.around(w, m.time), (v) => this.onGlobe(v, m.time), w.R, from), now);
  }

  // ---------------------------------------------------------------- standing on its ground (D1204)
  /** From where the camera came down to the ground, and at which world: there leaving it goes back to. */
  private cameDown: { view: C.View; at: number | string } | null = null;
  /** Standing: the view it came down from (null: it does not stand, or was there from the start). */
  get cameFrom(): C.View | null { return (this.stands && this.cameDown?.view) || null; }
  private get whose(): number | string { return this.sys?.at ?? this.settings.world; }
  /** Whether the world the camera is at has ground to stand on (no star has, nor a planet too large for the planet maker). */
  hasGround(): boolean {
    const sys = this.sys;
    if (!sys) return this.settings.world === 'invented' ? !!this.worn.invented : !!worldNamed(this.settings.world)?.ground;
    return !sys.flight && sys.at > OUTSIDE && !sys.isStar(sys.at) && (sys.course.space.ownR?.(sys.at) ?? sys.stand(this.settings.time).R) <= GROUND_KM;
  }
  /** The camera came to the ground by a view of it (or was kept there, looking out). Scrolled down to it, it is as at any height. */
  private onFeet = false;
  /** Whether the camera stands there, under the world's own light. The hand then turns the sky, the wheel the lens. */
  get stands(): boolean { return this.onFeet && C.altitude(this.view) <= Ground.STANDS_KM && !lampLit(this.look()) && this.hasGround(); }
  /** The camera comes down to a place of the ground (degrees), and looks to what there is to see (stand.ts). */
  standAt(lon: number, lat: number, now = false): void {
    if (!this.hasGround()) return;
    const from = this.stands ? this.cameDown : { view: this.view, at: this.whose };
    this.goTo(Ground.standView(lon, lat, this.aspect(), { sky: this.overhead(), rings: this.ringsHere(), was: C.headingPitch(this.view)[0] }), now, 2400);
    this.cameDown = from;
  }
  /** ...and goes back up to where it came from; else to where the whole world is seen, over the place. */
  leaveGround(now = false): void {
    const from = this.cameDown, [lon, lat] = C.under(this.view), rings = this.ringsHere();
    this.goTo(from?.at === this.whose ? from.view : C.overPlace(lon, lat, (rings ? Math.max(2.6, 2.6 * rings[1] - 1) : 2.6) * A.R_EARTH, 0, -90, 58), now, 2000);
    this.cameDown = null;
  }
  /** The edges of the rings of the world the camera is at (in its radii; null: it has none). */
  private ringsHere(): [number, number] | null {
    const bare = this.sys && this.worn.body !== this.sys.at ? this.looks.get(this.sys.at) : null, r = this.sys && this.worn.body !== this.sys.at ? bare && ringsOfLook(bare) : this.world().ring;
    return r ? [r.inner, r.outer] : null;
  }
  /** (D1209) Rings just given to the world shown are to be seen: where they are not (from their edge a hairline, from low over the ground nothing), the camera glides to where they are whole. */
  showRings(): void {
    const r = this.ringsHere();
    if (!r || this.stands || this.path || !this.resting) return;
    const star = this.overhead().find((x) => x.star), to = C.toSeeRings(this.view, r[0], r[1], this.aspect(), star ? Math.sign(star.at[2]) : 0);
    if (to) this.goTo(to);
  }
  /** All that stands round it, each with its number. */
  private overhead(time = this.settings.time): Array<Ground.Over & { id: number }> {
    const sys = this.sys, w = this.world(), k = A.R_EARTH / w.R, own = (v: Vec3) => A.scale(this.onGlobe(v, time), k);
    if (sys) {
      const st = sys.stand(time), m = A.R_EARTH / st.R;
      return sys.course.discs(time).filter((d) => d.id !== sys.at).map((d) => ({ id: d.id, at: A.scale(toOwn(st.own, A.sub(d.at, st.at)), m), R: d.R * m, star: d.star }));
    }
    if (w.id === 'earth') { const { sun, moon } = C.skyAt(time); return [{ id: 0, at: sun, R: A.R_SUN, star: true }, { id: 1, at: moon, R: A.R_MOON, star: false }]; }
    const a = this.around(w, time);
    return [...a.suns.map((s) => ({ id: s.id, at: own(s.at), R: s.R * k, star: true })), ...a.balls.map((b) => ({ id: b.id, at: own(b.at), R: b.R * k, star: false }))];
  }
  /** The place of the ground under a point of the picture on the screen (the page's own dots; null: the sky, or no ground). */
  private groundUnder(x: number, y: number): [number, number] | null {
    if (!this.hasGround()) return null;
    const c = this.canvas, k = c.width / Math.max(1, c.getBoundingClientRect().width);
    return C.projector(this.seen(), c.width, c.height).under(x * k, y * k);
  }

  // ---------------------------------------------------------------- a solar system of the user's own (D1169)
  /** The camera in it (null: the globe shows a world alone), the body whose map is open, and what the view keeps of each of its worlds that was shown (WORLDS_KEPT at most). */
  private sys: SystemCamera | null = null;
  private home: number | null = null;
  private bags = new Map<number, Worn>();
  private uses = 0;
  /** What the balls wear of their worlds' maps, by the mark of each map's pictures: the face, how deep the air over it is, its layer on the card (-1: none), how much of it has come; (D1200) the face as it was made, how much of each dot of it is water, and the colours of the look that are in it ('': none). */
  private faces = new Map<string, { data: Uint8ClampedArray; w: number; h: number; mean: Vec3; air: Vec3; layer: number; came: number; bare: { data: Uint8ClampedArray; mean: Vec3; clouded?: boolean }; sea?: Uint8Array | Uint8ClampedArray; ink: string }>();

  /**
   * A solar system of the user's own round what the globe shows: every world in one space, the camera at one of its bodies
   * (`at`: its number, or OUTSIDE), with a view of that (left out: the whole of it). `home`: the body whose map is open.
   * `other`: it is another system than the one shown before, and nothing of where the camera stood in that means anything here.
   * Null: the globe shows a world alone again, the planet the camera was at. Pictures on the card stay with their worlds.
   * (D1200) `looks`: what its worlds wear (`setLooks`).
   */
  setOwnSystem(own: OwnSystem | null, o: { at?: number; view?: C.View | null; home?: number | null; other?: boolean; looks?: ReadonlyMap<number, WorldLook> } = {}): void {
    const was = this.sys, time = this.settings.time;
    if (!own && !was) return;
    if (own && was && was.sys.key === own.key && (o.at === undefined || o.at === was.at) && !o.view) { if (o.looks) this.setLooks(o.looks); if (this.home !== (o.home ?? null)) { this.home = o.home ?? null; this.touch(); } return; }
    if (!own || o.other || (o.at !== undefined && o.at !== was?.at)) this.stopFlight(false);
    const glide = this.anim;
    this.anim = null;
    this.looks = own ? o.looks ?? this.looks : new Map(); this.lookedAs.clear(); this.undressed.clear();
    if (!own) {
      const keep = this.bags.get(was!.at) ?? null;
      for (const b of this.bags.values()) if (b !== keep) this.letGo(b);
      this.bags.clear(); this.faces.clear(); this.renderer.drop('faces');
      this.sys = null; this.home = null; this.standing = null; this.held = 'own';
      this.worn = keep ?? bare();
      if (keep) this.rename(keep, '');
      if (!keep || C.altitude(this.view) > this.topAlt()) this.view = presetView('photo', time, this.world());
      this.touch();
      return;
    }
    const cam = was && !o.other && was.at === OUTSIDE && !was.flight ? was.cam(this.view, time) : null, next = new SystemCamera(own, o.at ?? was?.at ?? OUTSIDE);
    // (D1242) The world the camera is at has got a map, or lost it: it stands turned otherwise now, and the same place over it is another side of it.
    const turned = was && !o.other && !was.flight && !this.stands && next.at === was.at && next.at > OUTSIDE && was.sys.mark(next.at) !== own.mark(next.at);
    // (A flight goes on, where the worlds still stand as they did: with other sizes it is there at once.)
    const same = !was || !!was.sys.space.even === !!own.space.even;
    if (was?.flight && same && next.at === was.at && next.has(was.flight.f.from || OUTSIDE)) next.flight = was.flight;
    // (Each world whose pictures are on the card keeps them, whichever body of the new system it is.)
    const all = was ? [...this.bags.values()] : [this.worn];
    this.bags = new Map();
    for (const b of all) {
      const id = own.space.bodies.find((x) => { const m = own.mark(x.id); return m !== null && !this.bags.has(x.id) && (b.mark ? b.mark === m : b.key.startsWith(m)); })?.id;
      if (id === undefined) { this.letGo(b); continue; }
      b.body = id; b.mark = own.mark(id)!; b.came = b.invented ? 1 : 0;
      this.bags.set(id, b);
    }
    const marks = new Set(own.space.bodies.map((x) => own.mark(x.id)));
    for (const m of [...this.faces.keys()]) if (!marks.has(m)) this.faces.delete(m);
    next.course.ring = (id) => { const r = this.looks.get(id); return r?.rings ? r.ringOuter : id === this.ringsFor ? PLAIN_LOOK.ringOuter : 0; };
    this.sys = next; this.home = o.home ?? null;
    // (D1256: opened at a world, that is what the hand goes round; what is no longer there is let go.)
    if (!was || o.other || next.at !== was.at) this.held = next.at === OUTSIDE ? null : next.at;
    else if (typeof this.held !== 'number' || !next.has(this.held)) this.held = null;
    for (const b of own.space.bodies) this.dressFace(b.id);
    // (D1222) A system with the real Earth among its worlds: its pictures are brought before anyone flies there (D1230: where the globe opens at it, `load` brings them, and its drawing is asked of the card before all others).
    if (!this.loaded && this.earthWaits()) this.foreseeEarth(next.at);
    else if (!this.earthHigh && !this.earthComing && own.space.bodies.some((b) => own.seat(b.id)?.world?.wears)) this.earthSoon(false);
    this.wearHere();
    if (this.ringed()) void this.worldPictures();
    let fitted = false;
    const whole = cam && same && next.at === OUTSIDE && !o.view ? next.wholeAfter(was!, this.fitted?.moves === this.moveCount, !!glide && glide.to === this.fits) : null, shape = this.fitted?.aspect;
    if (o.view) this.view = next.clear(o.view, time);
    // (Outside, with other sizes: the whole of it in the picture again, from where the hand had turned it to.)
    else if (cam && next.at === OUTSIDE && !same && this.fitted?.moves === this.moveCount) { this.view = next.arrival(OUTSIDE, this.view, time, this.aspect()); fitted = true; }
    // (D1243) ...and where a world came or went, or got another orbit, while nobody had moved the camera since: it draws back, or comes closer, until all of it is in the picture again.
    else if (cam && whole === 'again') this.view = next.view(cam, time);
    else if (cam && next.at === OUTSIDE) this.view = next.view(same ? cam : { ...cam, eye: A.scale(cam.eye, next.reach / was!.reach) }, time);
    else if (turned) this.view = next.again(was, this.view, time);
    // (On the globe of a planet's own map: as that opens without a system.)
    else if (!was && next.at === this.home) this.view = presetView('photo', time, this.world());
    else if (!was || o.other || next.at !== was.at || (was.flight && !next.flight)) { this.view = next.arrival(next.at, this.view, time, this.aspect()); fitted = true; }
    // (D1185: no longer linked so far out as the camera is: back to where it may be.)
    else if (C.altitude(this.view) > next.top(time) * 1.001) { this.view = next.arrival(next.at, this.view, time, this.aspect()); fitted = true; }
    // (D1209: a glide at one of its worlds goes on, where only what the project says of the system is another.)
    if (glide && was && same && !fitted && !turned && !o.view && !was.flight && next.at === was.at && next.at > OUTSIDE) this.anim = glide;
    if (!was) { this.renderer.foresee(this.kindOf(null)); this.renderer.foresee(BALLS_TWIN[this.kindOf(null)]!); }
    // (D1185: far out no star of the system is drawn, however many it has.)
    if (next.beyond.length) this.renderer.foresee('invented');
    this.layFaces();
    this.cameraMoves();
    this.fitted = fitted || whole === 'still' ? { moves: this.moveCount, aspect: (whole === 'still' && shape) || this.aspect() } : null;
    // (At once where the globe is not on the page.)
    if (whole === 'again') this.toWhole(!this.attached);
    this.touch();
  }
  /** (D1170) The view a system was opened with, and the one from outside, while nobody has moved the camera: made anew where the picture has got another shape since (the list of worlds takes its room). */
  private fitted: { moves: number; aspect: number } | null = null;
  /** (D1243) The view from outside that the camera glides to: there, it is one nobody has moved. */
  private fits: C.View | null = null;
  private toWhole(now = false): void {
    const v = this.fits = this.sys!.arrival(OUTSIDE, this.view, this.settings.time, this.aspect());
    this.goTo(v, now);
    if (now) this.fitted = { moves: this.moveCount, aspect: this.aspect() };
  }
  private fitsAgain(sys: SystemCamera): boolean {
    const f = this.fitted, now = this.aspect();
    if (!f || f.moves !== this.moveCount || sys.flight || this.path || this.anim) { this.fitted = null; return false; }
    if (Math.abs(now / f.aspect - 1) < 0.01) return false;
    this.view = sys.arrival(sys.at, this.view, this.settings.time, now);
    f.aspect = now;
    return true;
  }
  /** The body the camera is at, or flies to (OUTSIDE: the whole system; null: the globe shows a world alone), and whether it is on its way. */
  get at(): number | null { return this.sys?.at ?? null; }
  /** (D1191) What `view` is told from: what the camera is at, but on the way to a map further out the whole system. A view kept with this one is the same picture again. */
  get toldFrom(): number | null { return this.sys?.base ?? null; }
  get flying(): boolean { return !!this.sys?.flight; }
  /** The camera in the space as the picture on the screen has it (for what the app draws over it), with the light its eye is set for and how far it has opened. Null: no system is drawn. */
  inSystem(view: C.View = this.seen(), time = this.settings.time): InSystem | null {
    const c = this.sys;
    if (!c || lampLit(this.look())) return null;
    const cam = c.cam(view, time);
    return { sys: c.sys, course: c.course, cam, time, at: c.at, focus: c.focus(), eyeS: c.lightNow(view, time), stops: this.settings.camera === 'eye' ? this.eye.stops : 0, ...(c.beyond.length ? { shown: c.shown(cam.eye) } : {}) };
  }
  /** (D1185) Of a system linked further out: which of its maps is before the camera (-1: the system itself; null: it is linked no further). */
  levelAt(view: C.View = this.view, time = this.settings.time): number | null { const c = this.sys; return c?.beyond.length && !lampLit(this.look()) ? c.levelAt(c.cam(view, time).eye) : null; }
  private aspect(): number { const [W, H] = this.size(); return W / H; }
  /** (D1170) The lines of the system's orbits and the names of its worlds, over a picture of it. Null: no system is drawn. */
  over(ctx: CanvasRenderingContext2D, W: number, H: number, o: Over, view: C.View = this.seen(), time = this.settings.time): ReturnType<typeof overSystem> | null {
    const on = this.inSystem(view, time);
    return on && overSystem(ctx, on, W, H, o);
  }

  /**
   * The camera flies to a body of the system, or outside (4 to 6 seconds; at once: `now`); a flight under way is turned to it.
   * At the body it is at already, it goes to where a flight there ends. False: there is no such body.
   */
  flyTo(id: number, now = false): boolean {
    const sys = this.sys, time = this.settings.time;
    // (D1253: no flight while a film is made: it would leave the worlds it is of.)
    if (!sys || !sys.has(id) || this.filming) return false;
    this.stopPath();
    this.held = id === OUTSIDE ? null : id;
    if (!sys.flight && id === sys.at && !sys.away(this.view, time)) { if (id === OUTSIDE) this.toWhole(now); else this.goTo(sys.arrival(id, this.view, time, this.aspect()), now); return true; }
    this.anim = null;
    if (now) {
      const view = sys.arrival(id, this.view, time, this.aspect());
      sys.flight = null; sys.eyeS = null; sys.at = id;
      this.wearHere(); this.view = view; this.layFaces(); this.viewMoved();
    } else {
      if (!sys.fly(id, this.view, time, this.aspect())) return false;
      this.wearHere();
      this.view = sys.view(V.flightAt(sys.flight!.f, sys.course, 0, time), time);
      this.cameraMoves();
    }
    this.o.onTravel?.();
    this.touch();
    return true;
  }

  // ---------------------------------------------------------------- what is selected (D1256)
  /** What is selected: a body's number (or a map further out), 'own' (the world shown, alone), null: nothing. */
  get selected(): 'own' | number | null { return this.held; }
  /** Selected where the camera is, or (null) let go: the camera stays as it is. (Of a world alone, 'own' is that one.) */
  select(id: 'own' | number | null): void { if (id === null || (this.sys ? typeof id === 'number' && this.sys.has(id) : id === 'own')) this.held = id; }
  /** Beside a world alone: a world in its sky selected, and the camera glides to it. One too far off to go to (its star) is turned to, and what was selected stays. */
  selectInSky(id: number, now = false): boolean {
    const all = this.sys || this.filming ? [] : this.overhead(), o = all.find((x) => x.id === id);
    if (!o) return false;
    if (!o.star && this.world().id === 'earth' && !this.moonDrawn()) return false;
    const off = 4.2 * o.R, star = all.find((x) => x.star), way = A.normalize(A.sub(this.view.pos, o.at));
    if (o.star || A.len(o.at) + off > A.R_EARTH + this.topAlt()) return this.turnTo(id, now);
    // (From the side it is seen from, and its lit one.)
    const from = A.normalize(A.add(way, A.scale(star ? A.normalize(A.sub(star.at, o.at)) : way, 0.9)));
    this.goTo(Hand.clearOf(C.viewAt(A.add(o.at, A.scale(from, off)), o.at, 50), this.solid(), this.topAlt()), now, 2600);
    this.held = id;
    return true;
  }
  /** The view as the clock moves, a world in the sky selected: beside it, still among the stars, as that goes its way. */
  private withHeld(t0: number, t1: number): C.View {
    const w = this.world(), f0 = axesAt(w, t0), f = axesAt(w, t1), at = (t: number) => this.overhead(t).find((x) => x.id === this.held)?.at, a = at(t0), b = at(t1);
    if (!a || !b || t0 === t1) return this.view;
    const v = carry(this.view, f0, f), was = carry({ ...this.view, pos: a }, f0, f).pos;
    return C.orthonormal({ ...v, pos: A.add(v.pos, A.sub(b, was)) });
  }
  /** What is selected as the hand goes round it: its middle and its size, as the view is told. */
  private about(): Hand.About {
    const o = !this.sys && typeof this.held === 'number' ? this.overhead().find((x) => x.id === this.held) : null;
    return o ?? { at: [0, 0, 0], R: A.R_EARTH };
  }
  /** All the camera cannot go into, the world its view is told from first. */
  private solid(): Hand.About[] { return [{ at: [0, 0, 0], R: A.R_EARTH }, ...(this.sys && this.sys.at < OUTSIDE ? [] : this.overhead())]; }
  /** How far off the nearest ground the camera is: a free camera's pace. */
  private offAll(): number { return Hand.offGround(this.view, this.solid()); }
  /** The ways that may be up: the world's own axis, and that of what it is in. */
  private ups(): Vec3[] {
    const w = this.world(), time = this.settings.time, z: Vec3 = [0, 0, 1];
    return [z, this.sys ? toOwn(this.sys.stand(time).own, z) : this.onGlobe(z, time)];
  }
  private uprightHere(): Vec3 {
    const d = A.len(this.view.pos), low = !this.sys || this.sys.at > OUTSIDE ? d - A.R_EARTH < 0.15 * A.R_EARTH : false;
    return Hand.uprightHere(this.view, low ? A.normalize(this.view.pos) : null, this.ups());
  }
  /**
   * In a system the camera's view is told from the body that is selected, before the hand moves it; with nothing selected, from the
   * one it has come close to: its pictures are then brought, and it turns with it. Where the camera stands and looks stays.
   */
  private toldAnew(): void {
    const sys = this.sys, time = this.settings.time;
    if (!sys || sys.flight || this.filming) return;
    let to = this.held;
    if (to === null) {
      const eye = sys.cam(this.view, time).eye, off = (d: { at: Vec3; R: number }) => A.len(A.sub(eye, d.at)) / d.R, all = sys.course.discs(time), here = all.find((d) => d.id === sys.at);
      if (sys.at < OUTSIDE) return;
      const near = all.sort((a, b) => off(a) - off(b))[0];
      if (!near || off(near) > 60 || (here && off(near) > 0.5 * off(here))) return;
      to = near.id;
    }
    if (typeof to !== 'number' || to === sys.at || !sys.has(to)) return;
    const cam = sys.cam(this.view, time), S = sys.lightNow(this.view, time);
    sys.at = to; sys.eyeS = S;
    this.wearHere();
    this.view = sys.view(cam, time);
    this.layFaces();
    this.o.onTravel?.();
  }
  /** The wheel, `by` closer: to what is selected; free, on the way the camera looks, or, with what it is told from before it, to that. */
  private wheel(by: number): C.View {
    const v = this.view, sys = this.sys, time = this.settings.time;
    if (!sys && typeof this.held === 'number') return Hand.closer(v, by, this.about());
    const before = A.dot(v.fwd, A.scale(v.pos, -1 / A.len(v.pos))) > 0.82;
    if (this.held === null && !before && !(sys?.beyond.length && by < 0)) {
      const off = this.offAll();
      return { ...v, pos: A.add(v.pos, A.scale(v.fwd, off * (1 - Math.pow(0.85, by)))) };
    }
    return sys?.beyond.length && !lampLit(this.look()) ? sys.zoomed(v, by, time) : C.zoom(v, by, this.topAlt());
  }

  private stopFlight(tell = true): void {
    if (!this.sys?.flight) return;
    this.view = this.sys.stop(this.view, this.settings.time);
    this.wearHere();
    this.viewMoved();
    if (tell) this.o.onTravel?.();
  }
  /** The body at a place of the picture on the screen (its dots), a small one within `reach` of it; the nearest to the camera where one stands before another. Null: none, or the world the camera is at, large before it. (D1185) Far out, where all of the system is one point: that (OUTSIDE). */
  bodyAt(x: number, y: number, reach: number): number | null {
    const on = this.inSystem(), W = this.canvas.width, H = this.canvas.height, discs = on ? on.course.discs(on.time) : [];
    if (on?.shown && on.shown.lines < 0.5) { const p = V.onPicture(on.cam, W, H, [0, 0, 0]); return p && Math.hypot(p[0] - x, p[1] - y) <= reach ? OUTSIDE : null; }
    const id = on ? V.pressedOn(on.cam, W, H, discs, x, y, reach) : null, me = id !== null && id === on!.at ? discs.find((d) => d.id === id) : undefined;
    // (Not the ground of the world it is at: that is what the hand turns.)
    return me && V.dotsOf(on!.cam.eye, me, on!.cam.fov, W) > 0.15 * H ? null : id;
  }

  /** (D1244) Whether nothing of a system is at a place of the picture on the screen (its dots): no world, the one the camera is at neither, and no star. */
  emptyAt(x: number, y: number): boolean {
    const on = this.inSystem(), W = this.canvas.width, H = this.canvas.height;
    if (!this.sys) { const cam = this.farCamera(this.seen()); return !this.stands && groundAt(cam, W, H, x, y, cam.R) === Infinity && this.worldAt(x, y, 0) === null; }
    return !!on && !this.stands && V.pressedOn(on.cam, W, H, on.course.discs(on.time), x, y, 0) === null;
  }

  /** For one of the system's worlds (its body's number): what is said in `f` is said of it, not of the world the camera is at. */
  of<T>(body: number, f: () => T): T { return this.sys ? this.wearing(this.bag(body), f) : f(); }
  /** Whether a world's pictures are on the card (or it is at least kept: `any`). */
  has(body: number, any = false): boolean { const b = this.bags.get(body); return !!b && (any || !!b.invented); }
  private wearing<T>(b: Worn, f: () => T): T {
    const was = this.worn;
    this.worn = b;
    try { return f(); } finally { this.worn = was; }
  }
  /** What the view keeps of a body's world; new, it takes the place of the one wanted least where WORLDS_KEPT are kept. */
  private bag(id: number): Worn {
    let b = this.bags.get(id);
    if (!b) {
      const { at, sys } = this.sys!, from = this.sys!.flight?.f.from;
      while (this.bags.size >= WORLDS_KEPT) {
        const out = [...this.bags.values()].filter((x) => x.body !== at && x.body !== from).sort((p, q) => p.used - q.used)[0];
        if (!out) break;
        this.letGo(out); this.bags.delete(out.body!);
      }
      b = { ...bare([...this.bags.values()].some((x) => !x.tag) ? `@${id}` : '', id), mark: sys.mark(id) ?? '', coming: sys.seat(id)?.world ?? PENDING };
      this.bags.set(id, b);
    }
    b.used = ++this.uses;
    return b;
  }
  /** All of a world's pictures off the card. */
  private letGo(b: Worn): void {
    if (this.cloudsMaking?.worn === b) this.cloudsStop();
    for (const n of PICTURES) this.renderer.drop(n + b.tag);
    b.towns?.dispose(); b.towns = null;
  }
  private rename(b: Worn, tag: string): void {
    const t = this.renderer.tex;
    if (b.tag !== tag) for (const n of PICTURES) if (t[n + b.tag]) { t[n + tag] = t[n + b.tag]; delete t[n + b.tag]; }
    b.tag = tag; b.body = null; b.mark = '';
  }
  /** The view wears the world the camera is at (nothing, at a body without one). */
  private wearHere(): void {
    const { at, sys } = this.sys!;
    this.worn = at > OUTSIDE && sys.seat(at) ? this.bag(at) : bare('@');
    this.standing = null;
  }
  /** What stands in for a world where the camera is at a body without one of the globe's: as large, without air, still. */
  private standIn(sys: SystemCamera): World {
    const time = this.settings.time, st = sys.stand(time), name = sys.course.space.bodies.find((b) => b.id === st.id)?.name ?? '', sun = sys.sunFrom(st.id, time);
    return { ...V.SPECK, name, R: st.R, gravity: (9.81 * st.R) / A.R_EARTH, sun: () => sun, light: () => sys.lit(st.id, time) };
  }

  /** A world's face for its ball: a small picture of its own map (longitude -180 to 180 across, rows from the north), and its colour from afar as the space tells it from now on. (D1200) `sea`: how much of each dot is water, for a look that colours it (`clouded`: its clouds are on it). */
  setFace(body: number, face: { width: number; height: number; data: Uint8ClampedArray; mean: Vec3; sea?: Uint8Array | Uint8ClampedArray; clouded?: boolean }): void {
    const mark = this.sys?.sys.mark(body), was = mark ? this.faces.get(mark) : undefined;
    if (!mark || !this.sys?.sys.seat(body) || !this.sys.course.space.bodies.some((x) => x.id === body)) return;
    this.faces.set(mark, { data: face.data, w: face.width, h: face.height, mean: face.mean, air: [0, 0, 0], layer: -1, came: was?.came ?? 0, bare: { data: face.data, mean: face.mean, clouded: face.clouded }, sea: face.sea, ink: '' });
    this.dressFace(body);
    this.faces.get(mark)!.layer = was?.layer ?? -1;
    this.layFaces(body);
    this.touch();
  }
  /** Whether a world's face is known (`sea`: its sea apart too). */
  hasFace(body: number, sea = false): boolean { const m = this.sys?.sys.mark(body), f = m ? this.faces.get(m) : undefined; return !!f && (!sea || !!f.sea); }
  /** The faces of the bodies that look the largest from where the camera is are laid on the card (as many as there are balls); `again`: this one's is new. */
  private layFaces(again?: number): void {
    const sys = this.sys, r = this.renderer;
    if (!sys) return;
    const time = this.settings.time, cam = sys.cam(this.view, time), marked = (id: number) => { const m = sys.sys.mark(id); return m ? this.faces.get(m) : undefined; };
    const want = sys.course.discs(time).filter((d) => !d.star && marked(d.id)).sort((a, b) => V.dotsOf(cam.eye, b, cam.fov, 1000) - V.dotsOf(cam.eye, a, cam.fov, 1000)).slice(0, WORN_BALLS).map((d) => d.id), on = new Set(want.map((id) => marked(id)!));
    for (const f of this.faces.values()) if (!on.has(f)) { f.layer = -1; f.came = 0; }
    const lay = want.filter((id) => marked(id)!.layer < 0 || id === again);
    lay.forEach((id, i) => {
      const f = marked(id)!, used = new Set([...this.faces.values()].map((x) => x.layer));
      if (f.layer < 0) f.layer = [...Array(WORN_BALLS).keys()].find((l) => !used.has(l))!;
      r.faceLayer(f.layer, f.w, f.h, f.data, i === lay.length - 1);
    });
  }

  /** The kind that draws one of the system's worlds (null: open space), as `sceneOf` says of its frame, without the bodies round it. */
  private kindOf(b: Worn | null): SceneKind {
    const many = this.severalStars() && !this.oneSun, hot = !!b && !!b.heat && b.heat !== 'waiting' && this.dressed(b).heatGlow > 0;
    if (b?.invented?.wears) return many ? 'citiesSuns' : 'cities';
    return many ? (hot ? 'hotSuns' : 'inventedSuns') : hot ? 'hot' : 'invented';
  }
  /** Whether a world can be drawn in full now: all of it has come, and the card has its drawing prepared. */
  private there(id: number, some = false): boolean {
    const b = this.bags.get(id), r = this.renderer;
    if (!b || !(some ? b.came > 0 && b.came < 1 : b.came >= 1)) return false;
    if (!b.invented) return !!r.tex['world:coming' + b.tag];
    // (D1230) The first picture of all: no ball stands there for it, its own drawing is what is waited for (`prepared`), and the worlds round it come into the picture after it.
    if (b === this.first && id === this.sys!.at) { const kind = this.kindOf(b); return r.able(kind) || !r.refused(kind); }
    return !this.awaitsCard(b) && !r.refused(this.drawnIn(b));
  }
  /** (D1230) The world the globe opened at, where it is there before anything was drawn. */
  private first: Worn | null = null;
  /** The drawing a world is drawn in full by: the one with the worlds round it, or where the card has refused that, the one without. */
  private drawnIn(b: Worn): SceneKind { const kind = this.kindOf(b), twin = BALLS_TWIN[kind]!; return this.renderer.refused(twin) ? kind : twin; }
  /**
   * (D1230) Whether the card still prepares a world's drawing (asked without waiting). The world stands there as a ball meanwhile, and is drawn as soon as
   * the card has it. (Before, nothing drew the picture again then: the first time a kind of world was shown, it stayed a plain ball until something moved.)
   */
  private awaitsCard(b: Worn): boolean { const by = this.drawnIn(b), awaits = !this.renderer.able(by) && !this.renderer.refused(by); this.cardAwaited ||= awaits; return awaits; }
  /** ...one of them, when the clock last turned. */
  private cardAwaited = false;
  /** Which worlds a frame draws in full: one, and which by themselves for their balls (those still coming first). */
  private stage(cam: V.Cam, time: number, W: number, H: number): V.Stage {
    const sys = this.sys!, st = sys.stage(cam, time, W, H, (id) => this.there(id), (id) => !!this.bags.get(id)!.invented);
    // (The world the globe opened at is drawn from the first, its card's drawing awaited: `prepared`.)
    const come = [...this.bags.keys()].filter((id) => this.there(id, true) && sys.course.discs(time).some((d) => d.id === id && V.inView(cam, W / H, d) && V.dotsOf(cam.eye, d, cam.fov, W) >= 1));
    return come.length ? { full: st.full, small: [...come, ...st.small] } : st;
  }

  /**
   * A frame of the system: the world that looks the largest drawn in full with all else round it, the next ones by themselves
   * and small for their balls (`Frame.own`); where none is large, open space.
   */
  private systemFrame(W: number, H: number, view: C.View, time: number, eyeStops: number, o: Dots): Frame {
    const sys = this.sys!, date = new Date(time), space = sys.course.space, cam = sys.cam(view, time), wide = o.wide ?? W, { full, small } = this.stage(cam, time, wide, (wide * H) / W);
    const open = full === null ? V.openSpace(cam) : null, home = open ? open.stand : sys.stand(time, full!), undo = V.back(home.globe), eyeS = sys.lightNow(view, time);
    const of = (id: number, W1: number, H1: number, c: V.Cam, more: Partial<Among>): Frame => this.wearing(this.bags.get(id)!, () => {
      this.worn.used = ++this.uses;
      const st = sys.stand(time, id), { world, around } = V.roundAbout(space, this.world(), st, time), bare1 = !this.settings.worlds && !sys.flight && sys.at === this.home;
      return this.worldFrame(W1, H1, this.cameraFor(V.viewOf(st, c), date, world), time, world, eyeStops, { around: bare1 ? { ...around, balls: [] } : around, celestial: V.skyOf(st), eyeS, even: space.even, ...more });
    });
    const own: OwnDraw[] = [], pics = new Map<number, OwnPicture>();
    small.slice(0, OWN_PICTURES).forEach((id, layer) => {
      const b = this.bags.get(id)!, st = sys.stand(time, id), w = b.invented!, to = A.sub(st.at, cam.eye), air = this.dressed(b).air ? w.air : null, top = air ? (air.top ?? 100) / w.R : 0;
      const sin = Math.min(0.98, (1.01 * st.R * (1 + top)) / A.len(to)), tan = sin / Math.sqrt(1 - sin * sin);
      // (As many dots as it has in the picture, a quarter more; its camera square: its lens may be a fraction of a degree wide, and the least slant of its up would show.)
      const n = Math.min(OWN_PICTURE, Math.max(16, 8 * Math.ceil((1.25 * (tan / Math.tan((cam.fov * RAD) / 2)) * W * (o.scale ?? 1)) / 8)));
      const fwd = A.normalize(to), up = A.cross(A.normalize(A.cross(fwd, cam.up)), fwd), f = of(id, n, n, { eye: cam.eye, fwd, up, fov: (2 * Math.atan(tan)) / RAD }, { alone: true, ...(space.even ? { fill: fillLight(2 * V.dotsOf(cam.eye, st, cam.fov, 1)) } : {}) });
      const turn = (v: Vec3): Vec3 => toOwn(home.globe, toWorld(st.globe, v));
      own.push({ layer, f });
      pics.set(id, { layer, share: n / OWN_PICTURE, right: turn(f.camera.right), up: turn(f.camera.up), fwd: turn(f.camera.fwd), tan, top, gain: f.light.gain, came: b.came });
    });
    const shown = sys.beyond.length ? sys.shown(cam.eye) : null;
    const more: Partial<Among> = {
      ...(shown ? { sky: { points: shown.points, gain: shown.gain, gone: shown.gone } } : {}),
      closes: sys.closes(view, time, W / H), starlight: sys.starlight(view, time), glareWide: sys.glareWide(),
      faces: (id) => { const m = sys.sys.mark(id), f = m ? this.faces.get(m) : undefined; return f && f.layer >= 0 ? { layer: f.layer, turn: V.after(sys.stand(time, id).own, undo), air: f.air, came: f.came, ...(this.looks.get(id)?.air === false ? { airOff: true } : {}) } : null; },
      pics: (id) => pics.get(id) ?? null,
      rings: this.ballRings((id) => V.after(sys.stand(time, id).own, undo)),
    };
    let frame: Frame;
    if (open) {
      const { world, around: all } = V.roundAbout(space, open.world, open.stand, time), around = shown?.gone ? { suns: all.suns.slice(0, 1), balls: [] } : all, v = V.viewOf(open.stand, cam);
      frame = this.wearing(OPEN, () => this.worldFrame(W, H, this.cameraFor(v, date, world), time, world, eyeStops, { around, celestial: V.skyOf(open.stand), eyeS, even: space.even, open: true, empty: space.empty, ...more }));
    } else frame = of(full!, W, H, cam, more);
    return own.length ? { ...frame, own } : frame;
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
      this.noTowns();
      if (!this.worn.key) return;
      r.drop(this.mine('world:invented')); r.drop(this.mine('nrm:invented')); r.drop(this.mine('high:invented')); this.worn.high = null;
      this.worn.invented = null; this.worn.key = ''; this.worn.came = 0;
      this.touch();
      return;
    }
    if (p.key === this.worn.key) return;
    r.imageTexture(this.mine('world:invented'), p.colour, true, 'repeat');
    const water = r.imageTexture(this.mine('water:invented'), p.water, false, 'repeat');
    r.heightNormals(this.mine('nrm:invented'), p.heights.width, p.heights.height, p.heights.km, p.spec.R, water);
    r.drop(this.mine('water:invented'));
    this.layHeights(p);
    this.worn.invented = inventedWorld(p.spec);
    this.worn.spec = p.spec;
    this.worn.key = p.key;
    this.touch();
  }
  /** (Map Studio, D4034) How far the land is seen by night (0: not at all, as it is): while a planet's lights are being set. */
  private nightLand = 0;
  seeNightLand(v: number): void { if (this.nightLand !== v) { this.nightLand = v; this.touch(); } }
  /** (Map Studio, D4033) The lights of the planet's towns, to be told of what shines there (`f`); the picture is drawn again. */
  townLights(f: (lights: TownLights) => void): void {
    f(this.worn.towns ??= this.renderer.newTowns());
    this.touch();
  }
  /** ...and none any more: another planet comes, or one without ground to live on. */
  noTowns(): void { if (this.worn.towns) { this.worn.towns.dispose(); this.worn.towns = null; this.touch(); } }
  /** (D1220) ...its heights with them, for the shadows its land throws at a low star. */
  private layHeights({ heights: h }: InventedPictures): void {
    this.worn.high = { rows: h.height, top: this.renderer.heights(this.mine('high:invented'), h.width, h.height, h.km) };
  }
  /** (D1170) The same for a world of the system: each picture laid on the card between two of the globe's frames, so that none waits long. False: that world was let go meanwhile. */
  async layInvented(body: number, p: InventedPictures): Promise<boolean> {
    const r = this.renderer, b = this.sys ? this.bag(body) : null, there = () => !!b && !this.disposed && this.bags.get(body) === b;
    if (!b || p.key === b.key) return !!b;
    let water: WebGLTexture | null = null;
    const steps = [
      () => { r.imageTexture(this.mine('world:invented'), p.colour, true, 'repeat'); },
      () => { water = r.imageTexture(this.mine('water:invented'), p.water, false, 'repeat'); },
      () => { r.heightNormals(this.mine('nrm:invented'), p.heights.width, p.heights.height, p.heights.km, p.spec.R, water); r.drop(this.mine('water:invented')); },
      () => { this.layHeights(p); },
    ];
    for (const step of steps) {
      await this.between();
      if (!there()) return false;
      this.wearing(b, step);
    }
    b.invented = inventedWorld(p.spec); b.spec = p.spec; b.key = p.key;
    this.touch();
    return true;
  }
  /** (D1187) The same for a world that wears the real Earth: nothing is made for it. (D1222) Its pictures are brought the first time, and laid when they have come. False: not there yet, or no such world is. */
  layEarth(body: number): boolean {
    const world = this.sys?.sys.seat(body)?.world;
    if (!world?.wears) return false;
    const b = this.bag(body);
    if (b.invented === world) return true;
    this.foreseeEarth(body);
    if (!this.earthHigh) { this.earthSoon(false, () => { this.layEarth(body); }); return false; }
    b.invented = world; b.key = `${b.mark}earth`;
    if (!this.pictured) { b.came = 1; this.first = b; }
    this.touch();
    return true;
  }
  /** (D1230) ...its drawing asked of the card at once, while its pictures are on their way: both take seconds. */
  private foreseeEarth(body: number): void {
    const world = this.sys?.sys.seat(body)?.world;
    if (!world?.wears) return;
    const kind = this.kindOf({ ...bare(), invented: world });
    this.renderer.foresee(kind); this.renderer.foresee(BALLS_TWIN[kind]!);
  }
  /** (D1170) ...and its weather made ready in steps (null: it has none), if its pictures are still those of `pictures`. */
  async layWeather(body: number, pictures: string, spec: WeatherSpec | null, key = ''): Promise<void> {
    const there = () => !this.disposed && this.bags.get(body)?.key === pictures, steps = spec ? prepareSteps(spec) : null;
    let made: Weather | null = null;
    while (steps && there()) { await this.between(); const r = steps.next(); if (r.done) { made = r.value; break; } }
    if (there()) this.wearing(this.bags.get(body)!, () => this.setWeather(spec, key, made));
  }
  /** After the next of the globe's frames (or a moment, where none is drawn). */
  private between(): Promise<void> {
    return new Promise((go) => { let gone = false; const on = () => { if (!gone) { gone = true; go(); } }; requestAnimationFrame(() => setTimeout(on, 0)); setTimeout(on, 200); });
  }
  /** (D1170) Whether the planet worn is seen as itself by now (in a system: its pictures have come over its ball). */
  isSeen(): boolean { return !!this.worn.invented && this.worn.came > 0; }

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
  /** (D1241) What of its look the planet worn has, as it is on the card: air, ground hot enough to glow, weather its clouds come from. */
  inventedHas(): { air: boolean; hot: boolean; clouds: boolean } {
    const { spec, heat, weather } = this.worn;
    return { air: !!spec && spec.pressureBar > 0.0005, hot: !!heat && heat !== 'waiting', clouds: !!weather };
  }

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
  setWeather(spec: WeatherSpec | null, key = '', made: Weather | null = null): void {
    this.worn.weatherAwaited = false;
    if (!spec && !this.worn.weather) return;
    // (The same planet's weather told again: its picture stays.)
    if (spec && key && key === this.worn.weatherKey) return;
    this.cloudsStop();
    this.renderer.drop(this.mine('clouds:invented')); this.renderer.drop(this.mine('clouds:height'));
    this.worn.cloudsOf = this.worn.heightOf = -1;
    this.worn.weather = spec ? made ?? prepareWeather(spec) : null;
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
    return month < 0 ? 'off' : this.cloudsThere(month) && !this.cloudsMaking && !this.heightDue(month) ? 'on' : this.weatherFailed ? 'off' : 'making';
  }
  /** (D1087) Whether a month's clouds with height are still to be made: their picture is not on the card, and the frame last drawn (or the still to come: `close`) is near enough to ask for it. */
  private heightDue(month: number, close = this.renderer.cloudsClose): boolean { return this.cloudsDeep && close && this.worn.heightOf !== month && !this.passing(); }
  /** (D1169) Whether the world worn is one the camera is not at, or only flying to: its clouds are drawn from a smaller picture. */
  private passing(): boolean { return !!this.sys && (this.worn.body !== this.sys.at || !!this.sys.flight); }
  /** (D1169) How wide the picture of the worn planet's clouds is to be (dots). */
  private cloudsAsked(high = false): number {
    const asked = (this.cloudsWidth && (high ? Math.max(2048, this.cloudsWidth / 2) : this.cloudsWidth)) || cloudPictureWidth(this.renderer.gl, high);
    return this.passing() ? Math.min(CLOUDS_AFAR, asked) : asked;
  }
  /** (D1169) Whether the planet worn has the clouds of a month on the card, as wide as they are to be. */
  private cloudsThere(month: number): boolean { return this.worn.cloudsOf === month && this.worn.cloudsWide >= this.cloudsAsked(); }
  /** (D1060) What the globe was told of the planet's weather, and what its picture came to (for the kit's logs and the tests). */
  weatherTold(): { shown: string; month: number; asked: number; drawn: number; belts: number[]; storms: number; size: number; hours: number } | null {
    const w = this.worn.weather;
    if (!w) return null;
    return { shown: this.cloudsShown(), month: this.worn.cloudsOf, asked: w.asked, drawn: this.worn.cloudsDrawn, belts: w.circulation.belts, storms: w.storms.length, size: w.circulation.size, hours: w.circulation.hours };
  }
  /** (D1060) The month whose weather the clouds of a moment are (-1: no clouds are drawn: none, switched off, or a look lit by a lamp). */
  private cloudsMonth(date: Date): number {
    const w = this.world(), look = this.look(), has = w.id === 'invented' ? !!this.worn.invented : this.weatherTrial && w.id === 'earth';
    if (!has || !this.worn.weather || !this.dressed().clouds || !(look === 'photo' || look === 'tint' || look === 'night')) return -1;
    const sun = w.sun(A.moment(date).jdTT), m = monthsAt(this.worn.weather.spec.lambda, Math.atan2(sun[1], sun[0]));
    return m.t < 0.5 ? m.a : m.b;
  }
  private cloudsStop(): void {
    const m = this.cloudsMaking;
    m?.begun?.return(null);
    if (m?.job && !m.job.done) m.job.drop();
    this.cloudsMaking = null;
  }
  /**
   * (D1060) The clouds' picture, a step further (called before each of the globe's pictures): the weather's
   * reckoning for some milliseconds, then the card's programs (prepared on its own threads where it can), then a
   * strip of the picture. True while more is to do.
   */
  private cloudsWork(time = this.settings.time, wait = false, close = this.renderer.cloudsClose): boolean {
    if (this.weatherFailed || !this.worn.weather) return false;
    // (D1171) While the days fly past, a system seen from outside, no month's clouds would be done before the next one's: those on the card are drawn on.
    if (!wait && Math.abs(this.settings.speed) > CLOCK_FASTEST) { this.cloudsStop(); return false; }
    const month = this.cloudsMonth(new Date(time));
    if (month < 0) { this.cloudsStop(); return false; }
    // (D1087) First the picture the clouds are drawn from at any distance; then, once the eye is close, that of the clouds
    // with height. (Meanwhile, and in another month's first moments, what is on the card is drawn on.)
    const first = !this.cloudsThere(month);
    if (this.cloudsMaking && (this.cloudsMaking.worn !== this.worn || this.cloudsMaking.month !== month || (first && this.cloudsMaking.high))) this.cloudsStop();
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
        if (!m.begun || wait) {
          const wide = this.cloudsAsked(m.high);
          // (D1169) Of a system's worlds only the one the camera is at has them so wide: those left are drawn on from smaller ones, first.
          if (this.sys && (m.high || wide > CLOUDS_AFAR)) for (const b of this.bags.values()) if (b !== this.worn) this.lessClouds(b);
          m.begun?.return(null);
          m.begun = maker.beginSteps(m.fields!, wide, 16, undefined, m.high, wait);
        }
        // (D1171: what the picture is measured by comes back from the card in its own time, the page not waiting for it; a still's at once.)
        const s = m.begun.next();
        if (!s.done) return true;
        m.begun = null; m.job = s.value!;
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
        this.worn.cloudsOf = month; this.worn.cloudsDrawn = m.job.drawn; this.worn.cloudsWide = m.job.width;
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

  /** (D1169) A world's clouds as they are drawn from afar: that picture a smaller copy of itself, none of those with height. */
  private lessClouds(b: Worn): void {
    this.renderer.drop('clouds:height' + b.tag); b.heightOf = -1;
    if (b.cloudsWide <= CLOUDS_AFAR) return;
    this.renderer.smallerLayer('clouds:invented' + b.tag, b.cloudsWide, CLOUDS_AFAR);
    b.cloudsWide = CLOUDS_AFAR;
  }
  /** (D1169) In a system: the clouds begun first, then those of the world the camera is at (or flies to), then of the others in the picture. True while more is to do. */
  private cloudsTurn(): boolean {
    if (!this.sys) return this.cloudsWork();
    const on = this.cloudsMaking?.worn, all = [...this.bags.values()].filter((b) => b.invented).sort((p, q) => Number(q === this.worn) - Number(p === this.worn) || q.used - p.used);
    return (on && all.includes(on) ? [on, ...all] : all).some((b) => this.wearing(b, () => this.cloudsWork()));
  }

  /** (D1060) The clouds of a moment, made to the end now: before a still or a film's frame of it (the same picture every time). (D1087) With their height, where that picture is near enough to show it. */
  private cloudsFor(time: number, W: number, H: number, view: C.View): void {
    const make = (close: boolean) => { for (let i = 0; i < 5000 && this.cloudsWork(time, true, close); i++); };
    if (this.sys) for (const b of this.bags.values()) if (b.invented) this.wearing(b, () => make(false));
    make(false);
    if (this.cloudsDeep && !this.passing() && this.renderer.cloudsNear(this.frame(W, H, view, time))) make(true);
  }

  /**
   * (D1010) The planet to come may glow: the card gets the drawing of hot ground to prepare now, while the planet's
   * pictures are being made or its map is shown under the lamp, so that the glow is there when it is wanted.
   */
  expectHeat(): void { if (this.dressed().heatGlow > 0) { this.mayGlow = true; if (this.sys) this.renderer.foresee(BALLS_TWIN[this.severalStars() && !this.oneSun ? 'hotSuns' : 'hot']!); this.renderer.foresee(this.severalStars() && !this.oneSun ? 'hotSuns' : 'hot'); this.foreseeBodies(); } }
  /** (D1008) Whether hot ground's glow is drawn now: 'waiting' for the planet's heat, 'none' (nothing hot enough), 'off' (the setting, or a look lit by a lamp), 'on'. */
  heatShown(): 'waiting' | 'none' | 'off' | 'on' {
    if (this.world().id !== 'invented' || !this.worn.heat) return 'none';
    return this.worn.heat === 'waiting' ? 'waiting' : this.glowing() ? 'on' : 'off';
  }
  /** (D1008) What the globe was told of the planet's heat (for the kit's logs and the tests). */
  heatTold(): { shown: string; strength: number; mostK: number; noonK: number; thin: number; locked: boolean; starK: number; daySeconds: number } | null {
    const h = this.worn.heat;
    if (!h || h === 'waiting') return null;
    return { shown: this.heatShown(), strength: this.dressed().heatGlow, mostK: h.mostK, noonK: noonK(h), thin: h.thin, locked: h.locked, starK: h.starK, daySeconds: h.daySeconds };
  }
  /** (D1008) Whether the frames of the world shown now carry its ground's glow (in its own star's light only). */
  private glowing(): boolean {
    return this.world().id === 'invented' && !!this.worn.heat && this.worn.heat !== 'waiting' && this.dressed().heatGlow > 0 && !lampLit(this.look());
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
    return { noonK: noonK(h), thin: h.thin, starK: h.starK, turns, rock: h.rock, bare: h.bare, mostK: h.mostK, leastK: h.leastK, strength: this.dressed().heatGlow };
  }

  /** (D1007) The kind of world shown: which of the scene's programs draws it (as `sceneOf` says of its frames). */
  private scene(): SceneKind {
    const w = this.world();
    if (w.id !== 'invented') return sceneOf({ planet: { kind: w.kind } });
    // (D1169) ...in a system of the user's own, that of the world drawn in full.
    if (this.sys && !lampLit(this.look())) { const full = this.fullNow(); return this.kindOf(full === null ? null : this.bags.get(full)!); }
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
    try {
      if (!this.renderer.ready(kind)) return false;
      // (D1169) Open space is nothing without what is in it: the drawing with that is waited for.
      const twin = this.sys && !lampLit(this.look()) && this.fullNow() === null ? BALLS_TWIN[kind]! : null;
      return !twin || this.renderer.able(twin) || this.renderer.refused(twin);
    } catch (e) {
      console.error(e);
      // (D1120) A card that cannot draw several suns: the planet in its one star's light, as before.
      if (kind === 'inventedSuns' || kind === 'hotSuns') { this.oneSun = true; return false; }
      this.failed = true;
      this.o.onError?.(e instanceof Error ? e.message : String(e));
      return false;
    }
  }
  private failed = false;
  /** (D1169) The world of the system that is drawn in full now (null: none, open space). */
  private fullNow(): number | null {
    const [W, H] = this.size(), time = this.settings.time;
    return this.stage(this.sys!.cam(this.seen(), time), time, W, H).full;
  }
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
    // (D1169) In a system of the user's own the camera is among its worlds, however far from the one it is at.
    if (this.sys) return { cam, hidden: false, gain: 1, points: 1 };
    const d = A.len(cam.eye), sky = ownSky(d), hidden = d > SKY_ONLY_KM;
    return { cam: hidden ? { ...cam, eye: A.scale(cam.eye, SKY_ONLY_KM / d) } : cam, hidden, ...sky };
  }

  /** (D448) Where the camera is among the stars (the world's axes, true km), for the Space maps drawn over the globe. */
  farCamera(view: C.View = this.view, time = this.settings.time): FarCamera {
    // (D1185) In a system linked further out: on the system's own axes, from its middle, where its star stands.
    if (this.sys?.beyond.length && !lampLit(this.look())) {
      const c = this.sys.cam(view, time), s = this.sys.shown(c.eye);
      return { eye: c.eye, right: A.normalize(A.cross(c.fwd, c.up)), up: c.up, fwd: c.fwd, fov: c.fov, world: 'system', R: 0, sun: [0, 0, 0], moon: null, moonPole: null, time, own: this.own ? this.shownSize() : undefined, shares: s.shares };
    }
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
  private topAlt(): number { if (this.sys) return this.sys.top(this.settings.time, lampLit(this.look())); const km = this.reachKm(); return km ? km / (this.world().R / A.R_EARTH) : C.MAX_ALT; }
  /**
   * (D439, D442) How far out the camera may go: where it is further out than it may be, it comes back to the whole
   * world; a path out stops (it was timed for the way it had).
   */
  setReach(reach: Reach): void {
    if (this.reach === reach) return;
    this.reach = reach;
    if (this.path?.start.kind === 'out') this.setPath('still');
    if (!this.sys && C.altitude(this.view) > this.topAlt() * 1.001) this.goToPreset('photo', true);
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
    // (The invented planet's own pictures are made by the app: only its rings' picture is read, Saturn's; D1200: or those of any world of its system.)
    const what = w.id !== 'invented' ? w : w.ring || this.ringed() ? { id: 'saturn', picture: null, ring: { picture: RING_PICTURE } } : null;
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
    this.stopFlight();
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
    this.stopFlight();
    // (D1191: a view kept from farther out than the links lead now: all of what the camera is at.)
    if (this.sys && C.altitude(v) > this.sys.top(this.settings.time) * 1.001) v = this.sys.arrival(this.sys.at, this.view, this.settings.time, this.aspect());
    this.onFeet = Ground.looksOut(v);
    // (D1256: a view of a world alone is a view of that, whatever was selected before.)
    if (!this.sys) this.held = 'own';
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
    // (D1191) Where a processor draws it is given no third picture while it has two: the browser, which draws with it too, waited for them all.
    this.raf = requestAnimationFrame((t) => { this.raf = 0; if (this.renderer.behind()) this.invalidate(); else this.tick(t); });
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

  // ---------------------------------------------------------------- the sky of a place (D1186)
  /** The sky's glow a frame reads: the app's own, or as much of a place's as shows. */
  private get glow(): WebGLTexture { return this.renderer.sky?.glow ?? this.renderer.tex.stars; }
  /** The sky of the place the system is in, for the app to lay as it is made or read (sky-field.ts); it shows once whole, the app's own passing into it. */
  get skyField(): SkyField { return this.renderer.skyField; }
  /** Whether anything was ever laid there. */
  get hasSky(): boolean { return !!this.renderer.sky; }
  /** How much of a place's sky shows; null: none is to. */
  get skyShare(): number | null { const f = this.renderer.sky; return f?.key ? f.share : null; }
  /** Something of the sky was changed that is not eased: drawn anew. */
  skyChanged(): void { if (this.loaded) this.touch(); }
  /** The place's sky, once whole, comes over the app's own: a little further (`dt` seconds; at once where the processor draws, or `now`). True when the picture changes. */
  skyTurns(dt: number, now = false): boolean {
    const f = this.renderer.sky;
    if (!f?.whole || f.share >= 1 || !this.loaded || !this.renderer.tex.stars) return false;
    return f.show(now || this.renderer.software || !this.drawn ? 1 : f.share + dt / SKY_TURNS, this.renderer.tex.stars);
  }

  /** (D1220) A world's heights for the shadows of its land: its own, or the Earth's, where it is the Earth or wears it (then its slopes are the Earth's, whatever its size). */
  private landHigh(w: World): Frame['high'] {
    const t = this.renderer.tex, earths = w.id === 'earth' || !!w.wears, tex = earths ? t.high : w.id === 'invented' ? t[this.mine('high:invented')] : null, h = earths ? this.earthHigh : this.worn.high;
    return tex && h ? { tex, top: h.top, cell: (Math.PI * w.R) / h.rows, tall: earths ? w.R / A.R_EARTH : 1 } : undefined;
  }
  private earthHigh: Worn['high'] = null;
  private textures(): Frame['textures'] & Record<string, WebGLTexture> {
    const t = this.renderer.tex, w = this.world(), own = w.id === 'invented', wears = !!w.wears, clouds = this.dressed().clouds;
    if (w.id !== 'earth' && !own) {
      // (D447) Another planet: its picture (grey until it is on the card) and its ring's.
      const own: Partial<Record<Slot, WebGLTexture>> = { u_stars: this.glow, u_sunTex: t.sun };
      if (t[`world:${w.id}`]) own.u_day = t[`world:${w.id}`];
      if (t[`ring:${w.id}`]) own.u_ringTex = t[`ring:${w.id}`];
      return own as Frame['textures'] & Record<string, WebGLTexture>;
    }
    const look = this.look(), photo = look === 'photo' || look === 'tint' || look === 'night';
    // (D447) The invented planet: its own colours and relief (none until made), no clouds, lights or Moon.
    const out: Partial<Record<Slot, WebGLTexture>> = { u_stars: this.glow, u_sunTex: t.sun };
    // (D1222: the Earth, while its pictures are on their way, small, its clouds in it.)
    const come = !own && !!this.earthHigh;
    if (come) { out.u_day = t.day; out.u_nrm = t.nrm; } else if (!own && t['earth:small']) out.u_day = t['earth:small'];
    if (own && t[this.mine('world:invented')] && this.worn.invented) { out.u_day = t[this.mine('world:invented')]; out.u_nrm = t[this.mine('nrm:invented')]; }
    else if (own && t[this.mine('world:coming')]) out.u_day = t[this.mine('world:coming')];
    // (D1187) A world of the user's own system that wears the real Earth: the Earth's own pictures, its clouds' photograph and its lights with them.
    if (wears) { out.u_day = t.day; out.u_nrm = t.nrm; if (clouds && photo) out.u_clouds = t.clouds; if (photo) out.u_night = t.night; }
    if (own && (w.ring || this.ringed()) && t['ring:saturn']) out.u_ringTex = t['ring:saturn'];
    // (D1008) Its heat's pictures, where made for the moment (heatFor).
    if (own && t[this.mine('heat:place')]) { out.u_heat = t[this.mine('heat:place')]; if (t[this.mine('heat:day')]) out.u_heatDay = t[this.mine('heat:day')]; }
    // (The looks lit by a lamp have no clouds and no night: their pictures are not read.)
    if (come && clouds && photo) out.u_clouds = this.weatherTrial && w.id === 'earth' ? t[this.mine('clouds:invented')] : t.clouds;
    // (D1060) The invented planet's own weather, once its picture is made.
    if (own && this.worn.invented && this.worn.weather && clouds && photo && t[this.mine('clouds:invented')]) out.u_clouds = t[this.mine('clouds:invented')];
    // (D1087) ...and beside it, once made, the picture of its clouds with height.
    if (this.cloudsDeep && out.u_clouds && out.u_clouds === t[this.mine('clouds:invented')] && t[this.mine('clouds:height')]) out.u_cloudsHigh = t[this.mine('clouds:height')];
    if (come && photo) out.u_night = t.night;
    if (!own && this.moonThere) { out.u_moonCol = t.moon; out.u_moonNrm = t.moonNrm; }
    const need = this.sys && this.worn.body !== this.home ? null : mapPictureOf(look);
    if (need && this.maps.base.kind === need && t.overlay) out.u_overlay = t.overlay;
    if (need && this.maps.detail.kind === need && t.ovDetail) out.u_ovDetail = t.ovDetail;
    return out as Frame['textures'] & Record<string, WebGLTexture>;
  }

  /**
   * (D1001) The camera and the light for a frame of a world at a moment (none: everything visible, as before): what
   * the world gets from its star, and the eye's opening (`eyeStops`) or the fixed setting.
   */
  private lightFor(w: World, date: Date, starsShown: number, eyeStops: number, on?: Among): LightOptions | undefined {
    const s = this.dressed();
    if (s.camera === 'visible') return undefined;
    const eye = s.camera === 'eye';
    return {
      camera: s.camera, S: w.id === 'earth' ? 1 : w.light(A.moment(date).jdTT), stops: eye ? eyeStops : s.trueStops,
      glare: s.glare, trueSky: !eye || s.trueSky, stars: s.stars * starsShown, lights: s.lights, ...(on ? { eyeS: on.eyeS, closes: on.closes } : {}),
    };
  }
  /** (D1001) How far the eye may open in the dark (stops). */
  private eyeMost(view: C.View = this.view, time = this.settings.time): number {
    const solar = this.sys ? 0 : farWeights(A.len(this.cameraFor(view, new Date(time), this.world()).eye)).solar, most = darkMost(this.settings.trueSky, solar);
    // (D1008) Before a world whose ground glows, as far as from the Earth's night: its glow is seen in its dark.
    const all = this.glowing() ? most + darkMore(this.world().light(A.moment(new Date(time)).jdTT), solar) : most;
    return this.sys ? all * this.sys.by(view, time) : all;
  }
  /** (D1254) How far day stands over a camera on the ground (light.ts groundOpen goes by it). */
  private dayOver(f: Frame, view: C.View): number { return C.altitude(view) <= Ground.STANDS_KM ? f.under : 0; }
  /**
   * (D1001) Where the eye should head after a reading; the same, unless the reading asks for clearly more or less (or
   * for the day's setting again). A reading of a quick frame (drawn while something moves) must ask for much more or
   * less: it reads a little otherwise than the sharp frame that follows, and the two would send the eye to and fro.
   */
  private eyeHeading(got: { peak: number; mid: number }, used: number, heading: number, day: number, sharp = true, view: C.View = this.view, time = this.settings.time): number {
    const t = Math.max(groundOpen(day, view.fov, got.mid / Math.pow(2, used)), darkTarget(got.peak, used, this.eyeMost(view, time)));
    return Math.abs(t - heading) > (sharp ? EYE_HOLDS : 4 * EYE_HOLDS) || (t === 0 && heading !== 0 && sharp) ? t : heading;
  }

  /** The renderer's frame for the settings and the view now, at a size (`eyeStops`: how far the eye's camera has opened). */
  frame(W: number, H: number, view: C.View = this.view, time = this.settings.time, eyeStops = this.eye.stops, dots: Dots = {}): Frame {
    const date = new Date(time), w = this.world();
    if (w.id !== 'earth' && w.id !== 'invented') return this.planetFrame(W, H, view, date, w, eyeStops);
    // (D1169) A solar system of the user's own: all its worlds. (Under a lamp the one whose map is open, alone.)
    if (this.sys && !lampLit(this.look())) return this.systemFrame(W, H, view, time, eyeStops, dots);
    return this.worldFrame(W, H, this.cameraFor(view, date, w), time, w, eyeStops);
  }

  /** The Earth's frame, or an invented planet's, seen by a camera (on its axes, km). (D1169) `on`: in a system, what stands round it and how it is lit there. */
  private worldFrame(W: number, H: number, at: Camera, time: number, w: World, eyeStops: number, on?: Among): Frame {
    const s = this.dressed(), date = new Date(time), earth = w.id === 'earth';
    // (D447) The Earth, or the project's invented planet drawn as the Earth is: its own size, axes, Sun and air.
    const far = on?.sky ? { cam: at, hidden: on.sky.gone, ...on.sky } : this.far(at), cam = far.cam;
    const look = this.look();
    // (D1067) A hot planet's closed cloud deck, drawn with its clouds: then the air above the deck alone is over it.
    const deck = !earth && !lampLit(look) && s.clouds && s.cloudAmount > 0 ? w.deck ?? null : null;
    const wa = earth ? {} : deck ? deck.air : w.air;
    // (D447) The invented planet's look: the colour its air scatters, its sea's and land's colours, its rings.
    // (D1065: over its own air, whatever that is made of: the user's settings come last.)
    const airOf = (f: number, a = wa) => (!a ? null : makeAir(w.R, airOfLook(a, earth ? { ...s, skyColour: PLAIN_LOOK.skyColour } : s, f)));
    const atmosphere = !s.air ? null : earth && s.airThickness === 1 && s.haze === 1 ? EARTH_AIR : airOf(1);
    const tints = earth ? {} : { oceanTint: [...hexLinear(s.seaColour), s.seaStrength] as Vec4, landTint: [...hexLinear(s.landColour), s.landStrength] as Vec4 };
    const rings = this.ringOf(w), ring = rings ? { inner: rings.inner, outer: rings.outer, opacity: rings.opacity, color: rings.color, tint: !earth, ...(on?.alone ? { shadeOnly: true } : {}) } : null;
    // (D1008) Hot ground's glow: its pictures made for the moment first, then named with the others.
    const heat = earth || on?.open ? null : this.heatFor(date, w);
    const k = s.mapStrength, textures = on?.open ? ({ u_stars: this.glow, u_sunTex: this.renderer.tex.sun, ...(on.rings ? { u_ringTex: this.renderer.tex['ring:saturn'] } : {}) } as Frame['textures'] & Record<string, WebGLTexture>) : this.textures();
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
    // (Map Studio, D4033) The lights of a planet of the user's own: no other world's, though its own be kept meanwhile.
    const own = w.id === 'invented' && !w.wears, towns = own ? this.worn.towns : null;
    return makeFrame({
      W, H, cam, date, air: atmosphere, moon: earth && s.moon && !far.hidden, textures, ovDetail, world: w, sunHidden: far.hidden || !!on?.empty,
      look: {
        lights: 0.28 * NIGHT_SHOWN * s.lights * (look === 'night' ? 0.6 : 1), relief: 2.5 * s.relief, glint: s.sunOnSea ? 1 : 0, cloudGain: s.clouds ? s.cloudAmount : 0,
        cloudShadow: s.clouds && s.cloudShadows ? 0.5 : 0, starGain: 0.12 * NIGHT_SHOWN * s.stars * far.gain, starPoints: far.points, airglow: s.airglow ? AIRGLOW : [0, 0, 0],
        // (D1249: the borders of "Night lines" as bright as they were before the picture had a film, whose dark tones are darker (D1023): they were 30 of 255.)
        ovMode, ovOpacity: (look === 'night' ? 6 : 0.55) * k, ring, ...tints,
        // (D1060) An invented planet's clouds stand as high as its air is deep (the Earth's: 8 km).
        ...(!earth && this.worn.weather ? { cloudH: Math.max(2, Math.min(24, 0.94 * this.worn.weather.spec.scaleHeightKm)) } : {}),
        // (Map Studio, D4033) The colours of its towns' lights, and how far its land is seen round them.
        ...(towns ? { lightTint: towns.tint, lightHeart: towns.heart } : {}), landSeen: own ? 0.19 * Math.max(this.nightLand, towns?.land ?? 0) : 0,
        // (D1067) Its deck: an even layer, as closed as it is.
        ...(deck ? { cloudCover: deck.cover, cloudH: deck.cloudH } : {}),
      },
      exposure: 5.5 * ev, bloom: 0.03 * s.glow, grain: 0.004 * s.grain,
      light: this.lightFor(w, date, far.gain, eyeStops, on), ...(on ? this.amongThem(on) : earth ? {} : { suns: this.sunsAt(w, time) ?? undefined, bodies: this.bodiesFor(w, time) }), starGrain: s.starFace, heat, ...(on?.open ? {} : { high: this.landHigh(w), ...(towns ? { towns } : {}) }), cloudsMade: (!earth && !w.wears) || this.weatherTrial, cloudsFine: this.cloudsFine, cloudsDeep: this.cloudsDeep && (!earth || this.weatherTrial),
    });
  }

  /** (D1169) What a frame of a world of a system is told of the space it is in. */
  private amongThem(on: Among): Pick<FrameOptions, 'suns' | 'bodies' | 'system'> {
    const me = this.worn.body === null ? undefined : this.sys!.course.space.bodies.find((b) => b.id === this.worn.body);
    return {
      suns: on.around.suns.length > 1 && !this.oneSun ? on.around.suns : undefined, bodies: { around: on.around, ...(me ? { self: { hue: me.hue, albedo: me.albedo } } : {}) },
      system: { celestial: on.celestial, open: on.open, alone: on.alone, even: on.even, fill: on.fill, starlight: on.starlight, glareWide: on.glareWide, faces: on.faces, pics: on.pics, rings: on.rings, ...(on.sky?.gone ? { left: this.kindOf(null) } : {}) },
    };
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
    // (D1169) On a flight it closes to the day's setting and reads nothing: the sky would pump as stars and worlds go by.
    if (this.sys?.flight) { e.read = e.asked; e.target = 0; } else if (got) { e.read = e.asked; e.target = this.eyeHeading(got, got.tag, e.target, e.day, e.askedSharp); }
    if (e.stops === e.target) return false;
    e.stops = easeEye(e.stops, e.target, dt);
    // (D1174) A little more or less asked for by a sharp picture at rest: eased in sharp pictures, however few a second, for nothing
    // else moves. In quick ones the picture went soft for a second just after it had become sharp.
    if (this.kind === 'sharp' && this.lastSharp >= this.lastMove) { this.once = true; return false; }
    return true;
  }
  /** After a frame, or at rest: the meter is asked about the picture on the screen, if it has not been. True while an answer is awaited. */
  private eyeAsk(): boolean {
    const r = this.renderer, e = this.eye;
    if (this.settings.camera !== 'eye' || this.sys?.flight) return false;
    if (!r.meterPending && e.asked !== this.drawn && r.meterBegin(e.shown)) { e.asked = this.drawn; e.askedSharp = this.kind === 'sharp'; }
    return r.meterPending;
  }
  /** Whether the picture on the screen is the eye's settled one (always, under the other cameras): for tests and pictures. */
  settled(): boolean {
    const e = this.eye, w = this.world();
    // (D1186) ...a place's sky has come over the app's own.
    if (this.renderer.sky?.whole && this.renderer.sky.share < 1) return false;
    // (D1169) ...the camera is at rest in its system, and every picture that was made for one of its worlds has come.
    if (this.sys && (this.sys.flight || this.sys.eyeS !== null || [...this.bags.values()].some((b) => b.invented && b.came < 1) || [...this.faces.values()].some((f) => f.layer >= 0 && f.came < 1))) return false;
    // (D1135) ...its rings' picture is there, and the drawing with the worlds round it.
    if (this.ringsWait() || this.renderer.ballsWait() || this.earthWaits() || this.cardAwaited) return false;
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
      const f = this.frame(w, h, view, time, stops, { wide: W });
      if (!f.meter) return 0;
      r.render(f, { ...SHARP, scale: 1 });
      const got = r.meterNow();
      if (!got) return stops;
      const t = Math.max(groundOpen(this.dayOver(f, view), view.fov, got.mid / Math.pow(2, stops)), darkTarget(got.peak, stops, this.eyeMost(view, time)));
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
    const dt = this.lastFrameAt ? Math.min(0.1, (now - this.lastFrameAt) / 1000) : 1 / 60, awaited = this.cardAwaited;
    let changed = false;
    this.cardAwaited = false;
    // (D1060) An invented planet's clouds in the making: a step further, and on with it next time.
    if (this.loaded && this.cloudsTurn()) this.invalidate();
    // The time runs on. (D1169: on a flight no faster than time itself.)
    if (this.settings.speed) {
      // (D1171) The clock that sent a system's worlds round is a blur at any of them: slowed on the way in.
      if (Math.abs(this.settings.speed) > CLOCK_FASTEST && !(this.sys && this.sys.at <= OUTSIDE)) { this.settings = { ...this.settings, speed: Math.sign(this.settings.speed) * CLOCK_FASTEST }; this.o.onSpeedChange?.(this.settings.speed); }
      const t0 = this.settings.time, speed = this.sys?.flight ? Math.max(-V.FLIGHT_CLOCK, Math.min(V.FLIGHT_CLOCK, this.settings.speed)) : this.settings.speed;
      this.settings = { ...this.settings, time: t0 + speed * dt * 1000 };
      // (D448) Past the Moon the camera stays where it is among the stars as the clock runs.
      if (!this.path && !this.anim) this.view = this.onWith(t0, this.settings.time);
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
    if (this.sys && this.fitted && this.fitsAgain(this.sys)) changed = true;
    if (this.sys && this.travels(this.sys, dt)) changed = true;
    if (!this.sys?.flight && this.skyTurns(dt)) changed = true;
    // The camera: a smooth move to a view, or flying with keys held.
    if (this.anim) {
      const t = Math.min(1, (now - this.anim.t0) / this.anim.ms);
      this.view = C.between(this.anim.from, this.anim.to, t);
      if (t >= 1) { const whole = this.anim.to === this.fits; this.view = this.anim.to; this.anim = null; this.viewMoved(); if (whole && this.sys?.at === OUTSIDE) this.fitted = { moves: this.moveCount, aspect: this.aspect() }; } else this.cameraMoves();
      changed = true;
    }
    const move = this.keyMove();
    // (D1256: with nothing selected they fly the way the camera looks; else round the world, the horizon level, as ever.)
    if (move) {
      const fast = this.keys.has('shift'), round = this.sys ? this.held === this.sys.at && this.held > OUTSIDE : this.held === 'own';
      if (this.stands || round) this.view = this.free(C.fly(this.view, move, dt, fast));
      else { this.toldAnew(); this.view = this.bounded(Hand.flyFree(this.view, move, dt, this.offAll(), fast)); }
      changed = true; this.viewMoved();
    }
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
    // (D1230) The card has the drawing a world was waiting for as a ball.
    if (awaited && !this.cardAwaited) changed = true;
    const still = performance.now() - this.lastMove > 450;
    const q = this.settings.quality;
    const sharp = q === 'sharp' || (q === 'auto' && still && !this.pointer);
    if (sharp && this.kind === 'sharp' && this.lastSharp >= this.lastMove && !changed && !this.once) {
      this.lastFrameAt = now;
      // (D1001) At rest, the eye's meter still has its word to say about the picture shown. (D1083: and the card,
      // while it prepares the clouds' height for it; D1230: or the drawing of a world.)
      if (this.eyeAsk() || this.renderer.twinWaits() || this.cardAwaited) this.invalidate();
      return;
    }
    this.once = false;
    // P6: while moving, the picture gives way when the card falls behind (and comes back when it keeps up).
    if (!sharp) this.adapt(now);
    else this.frameGaps = [];
    const quality = allSteps(this.view, sharp ? { ...SHARP, scale: 1 } : { ...QUICK, scale: this.scale });
    const seen = this.seen();
    const frame = this.frame(W, H, seen, this.settings.time, this.eye.stops, { scale: quality.scale });
    this.eye.day = this.dayOver(frame, seen);
    this.renderer.render(frame, quality, this.renderer.software && sharp ? 8 : 1);
    this.renderer.mark();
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
    if (this.settings.speed || this.anim || this.sys?.flight || this.keyMove() || (this.path && movesAlone(this.path.start.kind)) || eyeBusy || this.cloudsShown() === 'making' || ((sharp || q === 'quick') && (this.renderer.twinWaits() || this.cardAwaited))) this.invalidate();
    else if (!sharp && q !== 'quick') window.setTimeout(() => this.invalidate(), 480);
  }

  /**
   * (D1169) In a system, between two frames: the flight a little further (at its end the camera is at rest, and the app told),
   * the eye after one given up, and what has come of the worlds' pictures over their balls. True when the picture changes.
   */
  private travels(sys: SystemCamera, dt: number): boolean {
    let changed = false;
    if (sys.flight) {
      this.view = sys.step(dt, this.settings.time);
      this.cameraMoves();
      changed = true;
      if (!sys.flight) { this.standing = null; this.layFaces(); this.viewMoved(); if (sys.at <= OUTSIDE) this.fitted = { moves: this.moveCount, aspect: this.aspect() }; this.o.onTravel?.(); }
    }
    if (sys.eases(this.view, this.settings.time, dt)) changed = true;
    const comes = (x: { came: number }) => { x.came = Math.min(1, x.came + dt / COMES_IN); changed = true; };
    for (const b of this.bags.values()) if (b.invented && b.came < 1 && (b.came > 0 || this.whole(b))) comes(b);
    for (const f of this.faces.values()) if (f.layer >= 0 && f.came < 1) comes(f);
    return changed;
  }
  /** (D1169) Whether all that is seen of a world from space is on the card: its ground, its heat, its clouds (D1230: and what it is drawn by). */
  private whole(b: Worn): boolean {
    if (b.weatherAwaited || b.heat === 'waiting') return false;
    return this.wearing(b, () => { const month = this.cloudsMonth(new Date(this.settings.time)); return month < 0 || this.weatherFailed || b.cloudsOf >= 0; }) && !this.awaitsCard(b);
  }
  /** (D1169) A view the hand has moved: in a system never inside one of its bodies. */
  private free(v: C.View): C.View { return this.sys ? this.sys.clear(v, this.settings.time) : v; }
  /** (D1256) ...and by the drags and the flights that go any way: out of the ground too, and no further off than it may be. */
  private bounded(v: C.View): C.View { return this.free(Hand.clearOf(v, this.sys ? this.solid().slice(0, 1) : this.solid(), Math.max(this.topAlt(), C.altitude(this.view)))); }

  private adapt(now: number) {
    const gap = now - this.lastFrameAt, soft = this.renderer.software;
    if (this.lastFrameAt && counts(gap, soft)) this.frameGaps.push(gap);
    if (this.frameGaps.length > 12) this.frameGaps.shift();
    const to = fineness(this.scale, this.frameGaps, this.renderer.gpuMs, soft);
    if (to !== this.scale) { this.scale = to; this.frameGaps = []; }
  }

  // ---------------------------------------------------------------- the pointer and the keys
  private listen() {
    const c = this.canvas;
    const at = (e: MouseEvent) => { const r = c.getBoundingClientRect(); const k = c.width / Math.max(1, r.width); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k] as const; };
    const own = (e: MouseEvent) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    // (The middle button's own scrolling of a page is not wanted.)
    c.addEventListener('mousedown', (e) => { if (this.hand || e.button === 1) e.preventDefault(); });
    /**
     * (D1256) What a button does, wherever the pointer is: the left one goes round what is selected (nothing: turns the camera where it
     * stands), the right one moves aside, the middle one on and back; Shift looks about from anywhere. On the ground, and
     * riding an orbit, the camera is held where it is, and is only turned.
     */
    const howOf = (button: number, shift: boolean): Drag => {
      const turns: Drag = this.held === null ? 'look' : 'round';
      if (this.hand) return button === 1 ? (shift ? 'slide' : 'ahead') : shift ? 'look' : turns;
      if (this.stands) return button === 0 && !shift ? 'sky' : 'look';
      if (button === 0) return shift || this.path?.start.station ? 'look' : turns;
      return button === 1 ? 'ahead' : 'slide';
    };
    c.addEventListener('pointerdown', (e) => {
      if (this.pointer) return;
      const hand = this.hand, menu = e.button === 2 || (e.ctrlKey && /mac/i.test(navigator.platform));
      if (!hand) c.focus();
      c.setPointerCapture(e.pointerId);
      const [x, y] = at(e);
      if (hand && e.button === 0 && !menu) { this.pointer = { id: e.pointerId, x, y, how: 'hand' }; hand.down(...own(e)); c.style.cursor = hand.cursor(); return; }
      this.anim = null;
      const how = howOf(menu ? 2 : e.button, e.shiftKey);
      // (On the station's orbit, looking around turns the way the camera looks, and the station flies on.)
      if (!(how === 'look' && this.path?.start.station)) this.stopPath();
      this.stopFlight();
      this.toldAnew();
      const axis = how === 'round' ? Hand.uprightRound(this.view, this.about().at, this.ups()) : how === 'look' ? this.uprightHere() : undefined;
      this.pointer = { id: e.pointerId, x, y, how, axis, still: !!hand && menu };
      c.style.cursor = how === 'round' || how === 'sky' ? 'grabbing' : 'move';
      this.touch();
    });
    c.addEventListener('pointermove', (e) => {
      if (this.hand && (!this.pointer || this.pointer.how === 'hand')) { this.hand.move(...own(e)); c.style.cursor = this.hand.cursor(); return; }
      if (!this.pointer && (this.points || this.worlds || this.grounds)) c.style.cursor = this.worlds?.moves(...own(e)) ?? this.points?.moves(...own(e)) ?? this.grounds?.cursor ?? 'grab';
      if (!this.pointer || e.pointerId !== this.pointer.id) return;
      const [x, y] = at(e);
      const p = this.pointer, dx = x - p.x, dy = y - p.y;
      p.gone = (p.gone ?? 0) + Math.hypot(dx, dy);
      // (A press that asks for the menu moves nothing until it has gone a few pixels.)
      if (p.still) { if (Math.hypot(dx, dy) < 4) return; p.still = false; }
      const seen = this.seen(), about = this.about(), [W] = this.size(), off = () => (this.held === null ? this.offAll() : Hand.offGround(this.view, [about]));
      if (p.how === 'look' || p.how === 'slide') this.sys?.looks();
      const next = p.how === 'look' ? Hand.lookAbout(seen, W, dx, dy, p.axis!) : p.how === 'sky' ? Ground.turned(seen, W, dx, dy) : p.how === 'slide' ? Hand.slide(seen, W, dx, dy, off())
        : p.how === 'ahead' ? Hand.ahead(seen, c.height, dy, off()) : Hand.round(seen, W, dx, dy, about, p.axis!);
      this.view = { ...(p.how === 'look' || p.how === 'sky' ? this.free(next) : this.bounded(next)), fov: this.view.fov };
      const st = this.path?.start.station;
      if (this.path && st) this.path.start = { ...this.path.start, station: { ...st, look: lookOn(st, this.view, this.settings.time, this.world()) } };
      p.x = x; p.y = y;
      this.cameraMoves();
      this.touch();
    });
    // (D1204) A press on the ground itself.
    const onGround = (e: PointerEvent) => { const at = this.grounds && this.groundUnder(...own(e)); if (at) this.grounds!.pressed(...at, ...own(e)); };
    const up = (e: PointerEvent) => {
      if (!this.pointer || e.pointerId !== this.pointer.id) return;
      const was = this.pointer, hand = this.hand, gone = e.type === 'pointercancel';
      this.pointer = null;
      c.style.cursor = hand ? hand.cursor() : 'grab';
      if (was.how === 'hand' || was.still) {
        if (gone) hand?.stops(); else if (was.how === 'hand') hand?.up(...own(e)); else hand?.still(e, ...own(e));
        if (hand) c.style.cursor = hand.cursor();
        return;
      }
      if (e.button === 0 && !e.shiftKey && !hand && !gone && (was.gone ?? 0) < 4) {
        // (D1204) A place asked for before all else.
        if (this.grounds?.cursor) { onGround(e); this.viewMoved(); this.touch(); return; }
        // (D1137) A world in the sky first (D1256: a single click on it does nothing, a double one selects it); else what of the map is there.
        if (!this.worlds?.pressed(...own(e)) && !this.points?.pressed(e, ...own(e))) onGround(e);
      } else if (e.button === 2 && !hand && !gone && (was.gone ?? 0) < 4) onGround(e);
      this.viewMoved();
      this.touch();
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => { if (!this.pointer) { this.worlds?.leaves(); (this.hand ?? this.points)?.leaves(); } });
    // (D1256) A double click selects the world there and flies to it, or on the empty sky lets go; on the one selected (input-29,
    // D497) it flies closer to the place under the pointer: that comes to the middle, at half the height.
    c.addEventListener('dblclick', (e) => {
      if (e.button !== 0 || e.shiftKey || this.hand || this.grounds?.cursor) return;
      const away = !this.sys && typeof this.held === 'number';
      if (this.worlds?.double(...own(e)) || this.stands) return;
      // (From beside its moon back to the world itself: all of it is seen first.)
      if (away) { this.goTo(C.viewAt(A.scale(A.normalize(this.view.pos), 3.4 * A.R_EARTH), [0, 0, 0], this.view.fov), false, 2600); return; }
      const [x, y] = at(e);
      this.goTo(C.zoom({ ...C.drag(this.seen(), c.width, c.height, x, y, c.width / 2, c.height / 2), fov: this.view.fov }, 4, this.topAlt()), false, 700);
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.anim = null;
      this.stopPath();
      this.stopFlight();
      const steps = -e.deltaY / (e.deltaMode === 1 ? 3 : 100);
      // (D1204) On the ground the wheel is the lens; from the widest on, the way back up.
      if (this.stands) {
        const v = Ground.lens(this.view, Math.max(-4, Math.min(4, steps)));
        if (v) { this.view = v; this.viewMoved(); this.touch(); } else this.leaveGround();
        return;
      }
      // (D448) Out past the Moon to the galaxy, round the Earth and the planets.
      this.toldAnew();
      const by = Math.max(-4, Math.min(4, steps)), was = this.sys?.at;
      this.view = this.bounded(this.wheel(by));
      if (this.sys && was !== this.sys.at) this.held = this.sys.at > OUTSIDE ? this.sys.at : null;
      this.viewMoved();
      // (D1185: home from a map further out.)
      if (this.sys && was !== this.sys.at) { this.wearHere(); this.layFaces(); this.o.onTravel?.(); }
      this.touch();
    }, { passive: false });
    const FLY: Record<string, true> = { w: true, a: true, s: true, d: true, r: true, f: true, arrowup: true, arrowdown: true, arrowleft: true, arrowright: true };
    c.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (FLY[k] || k === 'shift') {
        // (The app's own keys, such as the arrows that step the map's date, are not wanted here.)
        e.preventDefault(); e.stopPropagation();
        // (D1204: up from the ground, back to where the camera came from.)
        if (k === 'r' && this.stands) { this.leaveGround(); return; }
        this.keys.add(k);
        this.anim = null;
        if (k !== 'shift') { this.stopPath(); this.stopFlight(); }
        this.touch();
      } else if (k === ' ') {
        e.preventDefault(); e.stopPropagation();
        // (Only the first press, D497: a key held a moment too long would switch the clock on and off again and again.)
        if (e.repeat) return;
        this.set({ speed: this.settings.speed ? 0 : this.sys && this.sys.at <= OUTSIDE && !this.sys.flight ? CLOCK_OUTSIDE : CLOCK_RUNS });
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
    this.movedAt = performance.now();
    window.clearTimeout(this.viewTimer);
  }

  /** The camera has moved: a word of the new view once it has rested 0.4 s. */
  private viewMoved() {
    this.cameraMoves();
    this.viewTimer = window.setTimeout(() => this.o.onViewChange?.(this.view), 400);
  }

  /** How many times the camera has moved (D445), and whether it is at rest: not held, gliding or flown by keys. */
  get moves(): number { return this.moveCount; }
  /** (D1170) When it moved last (performance.now's ms). */
  movedAt = 0;
  get resting(): boolean { return !this.pointer && !this.anim && !this.sys?.flight && !this.keyMove(); }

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
    const over = !this.sys || this.sys.flight || !(this.sys.at > OUTSIDE) || this.worn.body !== this.sys.at ? undefined : this.around(w, this.settings.time).suns.filter((s, i, all) => i === 0 || s.S > 0.003 * all[0].S)
      .map((s) => { const p = this.onGlobe(s.at, this.settings.time); return { name: s.name, lon: Math.atan2(p[1], p[0]) / RAD, lat: Math.asin(p[2] / A.len(p)) / RAD }; });
    this.o.onStats({
      fps: moving ? Math.round(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)) : null,
      longest: moving ? Math.round(Math.max(...gaps)) : null,
      gpuMs: this.renderer.gpuMs, scale: this.scale, kind: this.kind,
      altitude: C.altitude(this.view) * (w.R / A.R_EARTH), lon, lat, sunLon, sunLat, ...(over?.length ? { over } : {}), moonDays: earth ? moonAge(date) : NaN,
      software: this.renderer.software, card: this.renderer.card, drawn: this.drawn,
      light: earth ? 1 : w.light(A.moment(date).jdTT), suns: this.sunsAt(w, this.settings.time)?.map((s) => s.S), eyeStops: this.eye.stops, preparing: this.preparing && !this.failed,
      free: this.held === null, stands: this.stands, ground: this.hasGround(), ringed: this.ringed(), whole: this.sys?.at === OUTSIDE && this.fitted?.moves === this.moveCount,
    });
  }

  // ---------------------------------------------------------------- the speed test (P12) and pictures out
  /**
   * Draws each preset many times at a size, quick and sharp, and times them (a read from the card at the end of each
   * run waits for it to finish): milliseconds a frame. Nothing else is drawn meanwhile.
   */
  async speedTest(sizes: Array<[number, number]>, frames = 24, onRow?: (r: SpeedRow) => void): Promise<SpeedRow[]> {
    await this.earthHere();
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
    if (this.ringsWait()) await this.worldPictures();
    await this.earthHere();
    // (D1186) No sky caught half way between two.
    this.skyTurns(0, true);
    this.cloudsFor(this.settings.time, W, H, this.view);
    // (Four samples a pixel up to about 4 million pixels; beyond, one. Drawn in bands, so that no single piece of
    // work holds the card long enough for the system to think it has stopped.)
    const q = allSteps(this.view, W * H > 4.2e6 ? { ...STILL, scale: 1 } : STILL);
    // (D1001) The eye's camera: settled first, the same every time. (D1169: on a flight as it is on the way.)
    const f = this.frame(W, H, this.view, this.settings.time, this.sys?.flight ? this.eye.stops : this.eyeAtRest(this.view, this.settings.time, W, H), { scale: q.scale });
    const off = document.createElement('canvas');
    const r = this.renderer;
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
   * (`aspect`: the film's own shape, width over height, for a way that ends with all of a map in the picture.)
   */
  beginFilm(kind: PathKind, time0 = this.settings.time, aspect = this.aspect()): PathStart | null {
    if (this.busy || !this.loaded || this.filming) return null;
    this.stopFlight();
    this.busy = this.filming = true;
    this.filmEye = null;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    // (A film of the station's orbit the camera is on goes on along it, looking as it looks.)
    const live = this.path?.start;
    // (D1185: out from a solar system of the user's own: the flight to the last map it is linked to.)
    if (kind === 'out' && this.sys?.beyond.length) {
      this.wayOut = { at: this.sys.at, left: this.sys.left };
      this.sys.fly(this.sys.beyond[this.sys.beyond.length - 1].id, this.view, time0, aspect);
      this.wearHere();
    }
    return kind === 'station' && live?.station && time0 === this.settings.time ? live : startPath(kind, this.view, time0, this.world(), this.reachKm() || undefined);
  }

  /**
   * The film's frame `i`, drawn at full quality at its size into the globe's canvas (to be copied out at once): the
   * view and the moment its path and clock give, and where places are on it.
   */
  filmFrame(f: FilmPlan, i: number): { view: C.View; time: number; at: C.Projector; far: FarCamera } {
    const shot = f.shot?.(i / f.fps - (f.from ?? 0)), time = shot?.time ?? f.time0 + (i / f.fps) * f.speed * 1000;
    // (D1169: in a system the film's clock is the space's, for what goes by the time of the settings; a camera that stands still far from a world stays among the stars.)
    const was = this.settings.time;
    if (this.sys) this.settings = { ...this.settings, time };
    const view = shot ? shot.view : this.wayOut ? this.sys!.at1(i / f.fps / (f.way ?? 10), time) : this.sys && f.start.kind === 'still' ? this.sys.carried(f.start.view, f.start.time, time) : this.free(pathView(f.start, time, i / f.fps, this.world(), f.decade));
    const r = this.renderer, q = allSteps(view, f.W * f.H > 4.2e6 ? { ...STILL, scale: 1 } : STILL);
    this.cloudsFor(time, f.W, f.H, view);
    // (D1001) The eye's camera on the film's own clock: settled at its first frame (or after a gap), then eased a
    // frame's time each frame toward what the meter said of the frame before: the same film every time.
    let eye = this.filmEye;
    if (this.settings.camera !== 'eye') eye = null;
    else if (!eye || eye.i !== i - 1) { const at = this.eyeAtRest(view, time, f.W, f.H); eye = { i, stops: at, target: at }; }
    else eye = { i, stops: easeEye(eye.stops, eye.target, 1 / f.fps), target: eye.target };
    const frame = this.frame(f.W, f.H, view, time, eye?.stops ?? 0, { scale: q.scale });
    r.render(frame, q, Math.max(1, Math.ceil((f.W * f.H * q.scale * q.scale) / (r.software ? 0.25e6 : 2e6))));
    if (eye && frame.meter) { const got = r.meterNow(); if (got) eye.target = this.eyeHeading(got, eye.stops, eye.target, this.dayOver(frame, view), true, view, time); }
    this.filmEye = eye;
    const drawn = { view, time, at: C.projector(view, f.W, f.H), far: this.farCamera(view, time) };
    if (this.sys) this.settings = { ...this.settings, time: was };
    return drawn;
  }

  // (D1253) The ready films of a solar system of the user's own (system-films.ts). Between their parts the globe is itself again: it
  // goes to the next place and is drawn on the screen until all that is seen there has come, as for any flight; then the film goes on.
  private filmHome: (Films.FilmAt & { time: number; feet: boolean; down: GlobeView['cameDown'] }) | null = null;
  /** Where the camera of a film begun stands. It comes back there when the film ends. */
  filmFrom(): Films.FilmAt | null {
    const sys = this.sys;
    if (!sys || !this.filming) return null;
    const at: Films.FilmAt = { at: sys.at, left: sys.left, view: this.view };
    this.filmHome = { ...at, time: this.settings.time, feet: this.onFeet, down: this.cameDown };
    return at;
  }
  filmRests(go: () => void): void { this.busy = this.filming = false; this.lastFrameAt = 0; go(); this.touch(); }
  filmGoesOn(): void { this.stopFlight(); this.anim = null; this.busy = this.filming = true; cancelAnimationFrame(this.raf); this.raf = 0; }
  /** The part of a film past worlds at one of them; a year of one seen from outside; an eclipse from the ground (with how long it lasts there, ms). */
  legShot(leg: Films.Leg, was: Films.FilmAt, clock: (s: number) => number, aspect: number): Films.Shot { return Films.legShot(this.sys!, leg, was, clock, aspect); }
  yearShot(id: number, seconds: number, time0: number, days: number, aspect: number): Films.Shot { return Films.yearShot(this.sys!, id, seconds, time0, days, aspect); }
  /** The world whose year is filmed from where the camera is (null: nothing goes round a star). */
  yearOf(id: number): number | null { return this.sys && Films.yearOf(this.sys, id); }
  /** An eclipse as it is filmed from the ground (null: it cannot be). */
  filmable(m: Meeting): Meeting | null { const w = this.world(); return Films.filmable(m, this.around(w, m.time), w.R); }
  eclipseShot(m: Meeting, seconds: number): Films.Shot | null {
    if (!('front' in m.pair)) return null;
    const w = this.world(), { front, back } = m.pair, first = meetingView(m, this.around(w, m.time), (v) => this.onGlobe(v, m.time), w.R, 'ground');
    const pos = A.scale(first.pos, w.R / A.R_EARTH), up = A.normalize(first.pos);
    const at = (t: number): Films.Pass => { const a = this.around(w, t), of = (id: number) => { const o = a.suns.find((s) => s.id === id) ?? a.balls.find((b) => b.id === id)!; return { at: A.sub(this.onGlobe(o.at, t), pos), R: o.R }; }; return { star: of(back), ball: of(front) }; };
    const { clock } = Films.eclipseClock(at, (t) => Math.asin(A.dot(A.normalize(at(t).star.at), up)) - 1.5 * RAD, m.time, seconds);
    return Films.eclipseShot(first, m.time, at, (t) => w.axes(A.moment(new Date(t)).jdTT).frame, clock);
  }

  /** The film has ended (made or stopped): the globe is drawn again as it was. */
  endFilm(): void {
    const home = this.filmHome;
    if (home) {
      // (D1253: also where it was stopped between two parts.)
      this.filmHome = null; this.busy = this.filming = false;
      this.anim = null; this.settings = { ...this.settings, time: home.time };
      if (this.sys?.has(home.at)) { this.sys.stands(home.at, home.left); this.view = home.view; this.onFeet = home.feet; this.cameDown = home.down; this.wearHere(); this.layFaces(); this.viewMoved(); this.o.onTravel?.(); }
      this.lastFrameAt = 0;
      this.touch();
    }
    if (!this.filming) return;
    this.busy = this.filming = false;
    if (this.wayOut) { this.sys?.stands(this.wayOut.at, this.wayOut.left); this.wayOut = null; this.wearHere(); }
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
