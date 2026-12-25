// The Globe view's state (D444; a view of the map open since D439): its settings and camera, kept on this computer apart from any project; what the
// loading, the frame meter and the speed test show. Kept apart from the app's store, so that the meter's readings,
// four a second, redraw the globe's own panels only. The globe itself (src/globe3d/, its own bundle) is loaded the
// first time the studio opens (P11) and stays loaded, out of the page, while another studio is open.
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { cleanSettings, cleanLooks, cleanChosen, openingLook, planetLookOf, mapPictureOf, paleNames, lampLit, SPEED_SIZES, type GlobeSettings, type KeptLook, type Stats, type SpeedRow, type Preset } from '../globe3d/settings.ts';
import { globeScope } from './map-views.ts';
import type { GlobeHand, GlobePoints, GlobeView } from '../globe3d/view.ts';
import type { View, Projector } from '../globe3d/camera.ts';
import type { Eclipse, EclipseKind } from '../globe3d/eclipses.ts';
import type { PathKind } from '../globe3d/paths.ts';
import { MapRenderer } from '../render-engine/map-renderer.ts';
import { drawFlatMap, globeMapProblem, mapContentKey, newDrawer, ofMapOpen, playMoment, setMapPlanned, unplanned, type Drawer, type FlatMap, type MapPlanned } from './globe-map.ts';
import { flatToLonLat, pictureSize, holds, inBox, mapNext } from './globe-boxes.ts';
import { calendarNow } from './calendar-now.ts';
import { store } from './store.ts';
import { saveToExports } from './save-export.ts';
import { inventedNow, openMayGlow, openSpec, openSystem } from './globe-planet.ts';
import { realMoons } from './globe-bodies.ts';
import { askable, drawSkyNames, findMeeting, meetingWords, skyHand, skyLayer, worldWords, writeNames, type Asked } from './globe-sky.ts';
import type { Meeting } from '../globe3d/bodies.ts';
import type { PlanetId } from '../globe3d/worlds.ts';
import { cloudHeight, cloudWidthAsked, ownClouds } from './globe-weather.ts';
import { bareMap } from './globe-paint.ts';
import { photoFirst } from './globe-heat.ts';
import { borderPlayRuns } from './border-play.ts';
import { looksUnderWay } from './disaster-globe.ts';
import { planNow } from './plan/plan.ts';
import { planVideo, VideoFileEncoder } from '../presentation/video-encoder.ts';
import { videoSize, type VideoFormat, type VideoQuality } from '../export/video-codecs.ts';
import { MemoryFile } from '../export/memory-file.ts';
import { drawSpaceOn, spaceReady } from './globe-space.ts';
import { onGalaxyPictures } from '../space/galaxy-pictures.ts';
import { REACH_KM, FAR_KM, type FarCamera, type Reach } from '../globe3d/far.ts';
import { globeReach } from '../domain/links.ts';

type GlobeApi = typeof import('../globe3d/entry.ts');

/** (D1137) An eclipse or a passage gone to: which, when, where it is best seen, from where it can be and is. */
export interface SkyMeeting { m: Meeting; what: string; lon: number; lat: number; ways: Array<'space' | 'ground'>; from: 'space' | 'ground' }
export interface GlobeUi {
  settings: GlobeSettings;
  stats: Stats | null;
  /** The pictures being loaded (null once loaded, or before). */
  progress: { done: number; total: number; what: string } | null;
  /** Why the globe cannot be shown (null: it can). */
  error: string | null;
  ready: boolean;
  /** The frame meter's numbers shown over the globe. */
  meter: boolean;
  speed: { running: boolean; rows: SpeedRow[] };
  /** A picture being made. */
  saving: boolean;
  /** (D445) The project's map on the globe: why it cannot go there (null: it can), whether it is being drawn, its date. */
  map: { problem: string | null; drawing: boolean; date: string };
  /** (D446) The eclipse last gone to, and from where it is seen; null when none was found (said in `eclipseNone`). */
  eclipse: (Eclipse & { from: 'space' | 'ground' }) | null;
  eclipseNone: string | null;
  /** (D1137) The worlds in the sky: whether there are any the user named; the one last turned to; and what the finder of eclipses and passages was asked for ('any'), found, or says. */
  sky: { any: boolean; turned: { id: number; name: string; words: string } | null; asked: string; found: SkyMeeting | null; says: string | null };
  /** (D447) The project's invented planet: its name, whether it has air, why it cannot be shown, or what it waits for. */
  /** (hot: its ground glows, D1008; clouds: it has weather the globe draws clouds from, D1060.) */
  invented: { name: string; air: boolean; problem: string | null; waiting: string | null; hot?: boolean; clouds?: boolean };
  /** (D447) Looks of the invented planet kept by name (on this computer, for any planet). */
  looks: KeptLook[];
  /** (D448) The camera's path ('still': where it is put). Never kept: each visit starts still. */
  path: PathKind;
  /** (D448) A film being made (frames done of all, when it began, in performance.now's ms), and what was last said of one. */
  film: { running: boolean; done: number; total: number; started: number; note: string | null; prep?: string | null };
  /**
   * (D439) What the globe is a view of: a planet map's own world (the Earth, or its invented planet), or one of a
   * solar-system map's planets (chosen in its look); null before any. And whether the camera may go on out past the
   * Moon: only where the map is linked on (D438); a solar system's planet may, into its own system. `reach` (D442)
   * is how far: into the solar system, on to the stars, on to the galaxy, each along a link.
   */
  scope: 'earth' | 'invented' | 'solar' | null;
  far: boolean;
  reach: Reach;
}

const KEY = 'mapmaker.globe';

function kept(): { settings: unknown; view: unknown; meter: unknown; frameMeter?: unknown; looks: unknown; chosen?: unknown } {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}; } catch { return { settings: null, view: null, meter: null, looks: null }; }
}

const first = kept();
let state: GlobeUi = {
  settings: cleanSettings(first.settings, Date.now()),
  stats: null, progress: null, error: null, ready: false,
  // (D548, planets-13) Off at first; ticked in Pictures and films › Drawing (the tick kept before D548 counted as the old default).
  meter: first.frameMeter === true,
  speed: { running: false, rows: [] },
  saving: false,
  map: { problem: null, drawing: false, date: '' },
  eclipse: null, eclipseNone: null,
  sky: { any: false, turned: null, asked: 'any', found: null, says: null },
  invented: { name: '', air: true, problem: null, waiting: null },
  looks: cleanLooks(first.looks),
  path: 'still',
  film: { running: false, done: 0, total: 0, started: 0, note: null },
  scope: null, far: false, reach: 'moon',
};
let keptView: unknown = first.view;
/** (D1013) How the globe is shown ("Shown as"), as chosen by map, on this computer; and as last chosen on any (openingLook). */
let chosen = cleanChosen(first.chosen), lastLook = state.settings.mapLook;
const subs = new Set<() => void>();

function set(patch: Partial<GlobeUi>): void {
  state = { ...state, ...patch };
  for (const f of subs) f();
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const globeUi = (): GlobeUi => state;
export function useGlobe(): GlobeUi {
  return useSyncExternalStore(subscribe, globeUi);
}

/** The settings the globe is drawn with: a solar system's planet carries no map of the project (the photograph). */
const drawn = (): GlobeSettings => (state.scope === 'solar' && state.settings.mapLook !== 'photo' ? { ...state.settings, mapLook: 'photo' } : state.settings);

let saveTimer = 0;
function save(): void { window.clearTimeout(saveTimer); saveTimer = window.setTimeout(saveNow, 300); }
function saveNow(): void {
  window.clearTimeout(saveTimer);
  // (The time is not kept: each visit starts at the moment it is opened.)
  const { time: _t, speed: _s, ...settings } = state.settings;
  try { localStorage.setItem(KEY, JSON.stringify({ settings: { ...settings, mapLook: lastLook }, view: keptView, frameMeter: state.meter, looks: state.looks, chosen })); } catch { /* storage may be unavailable */ }
}

// ---------------------------------------------------------------- the globe itself
let api: Promise<GlobeApi> | null = null;
let view: GlobeView | null = null;
let host: HTMLElement | null = null;
let starting = false;
/** When the graphics card last let go of the globe's drawing (D437). */
let losses: number[] = [];

/** The globe's bundle, loaded once (dist/ui/globe3d.js beside the app's). */
function loadApi(): Promise<GlobeApi> {
  // (A name the bundler leaves alone: the globe is built apart, scripts/build.mjs.)
  const url = new URL('globe3d.js', document.baseURI).href;
  api ??= (import(url) as Promise<GlobeApi>).catch((e: unknown) => { api = null; throw e; });
  return api;
}

/** The globe shown in a box of the page (its panel): made the first time, moved there afterwards. */
export function showGlobe(box: HTMLElement): void {
  host = box;
  globeForMap();
  // (space-94) The globe opens at the map's date, the day History and the time bar show, keeping only its own hour.
  const at = mapMoment(state.settings.time);
  if (at !== null && at !== state.settings.time) setGlobe({ time: at });
  if (view) {
    view.attach(box);
    layOver(box);
    void goOver();
    // (The map may have changed meanwhile, in another studio; and with it the invented planet shown.)
    void refreshInvented().then(() => refreshMap());
    return;
  }
  void start();
}

/**
 * (D439) The globe is a view of the map open: a planet map's own world (the Earth, or its invented planet: no other
 * can be chosen there), or the planet chosen of a solar-system map. Called when the view opens and when another map
 * is opened under it.
 */
export function globeForMap(): void {
  const sp = store.world?.get('map_space', store.spaceId);
  const scope = globeScope(sp);
  // (D438, D442: nothing beyond the planet unless the map is linked on, and then as far as its links lead; a solar
  // system's planet is in its system.)
  const reach: Reach = store.world ? globeReach(store.world, sp) : 'moon', far = reach !== 'moon';
  const changed = scope !== state.scope;
  if (changed || reach !== state.reach) set({ scope, far, reach });
  view?.setReach(reach);
  if (sp && scope !== 'solar') { lookAsOpened(); if (view) letOthersGo(view, scope === 'invented'); }
  const world = scope === 'earth' ? 'earth' : scope === 'invented' ? 'invented' : state.settings.world === 'invented' ? 'earth' : state.settings.world;
  if (changed) view?.set({ mapLook: drawn().mapLook });
  if (world !== state.settings.world) setGlobe({ world });
  else if (view && state.ready) void refreshInvented().then(() => refreshMap());
}

/** (D1013) The map open shown as a map opens (openingLook), unless it is already. Whether that changed it. */
function lookAsOpened(): boolean {
  const id = store.spaceId, own = state.scope === 'invented', plan = planNow(), space = own ? store.world!.get('map_space', id) : undefined;
  const mapLook = openingLook({ chosen: chosen[id], last: lastLook, own, bare: !!space && photoFirst(space) && bareMap(store.world!, id, plan.key === store.projectId ? plan.book.notes : []) });
  if (mapLook === state.settings.mapLook) return false;
  set({ settings: { ...state.settings, mapLook } });
  view?.set({ mapLook });
  return true;
}

/**
 * (D1014) What another map left on the globe goes as this one opens, and what was in the making for it is not laid: never
 * another planet, or another's map. A planet of the user's (`own`; its pictures wait while the Earth's globe is seen) is a
 * plain ball of its own size until its ground is there, seen whole and by day from the start; the drawing of hot ground is
 * asked for at once where it may glow (D1010).
 */
function letOthersGo(v: GlobeView, own: boolean): void {
  const here = `${store.projectId}|${store.spaceId}|`;
  if (openedFor !== here) {
    openedFor = here;
    ++mapJob;
    if (flat.base && !ofMapOpen(flat.base.key)) noMapOn(v);
    if (own && !v.inventedShown().startsWith(here)) {
      ++inventedJob;
      v.setInvented(null);
      setInvented({ name: '', hot: false, clouds: false });
      const spec = openSpec();
      if (spec) v.awaits(spec);
      broughtTo = null;
      v.goToPreset('photo', true);
    }
  }
  tellSystem(v);
  if (own && openMayGlow()) v.expectHeat();
}
/** (D1120, D1135) What stands round the world shown: the planet's own star system, or a real planet's own moons. */
function tellSystem(v: GlobeView): void {
  const world = state.settings.world, invented = world === 'invented' || state.scope === 'invented', now = invented ? openSystem() : world === 'earth' ? null : realMoons(world as PlanetId);
  // (What was found or turned to in another world's sky, or before its system was changed, goes with it.)
  const other = invented ? v.setSystem(now, openMayGlow()) : v.setSystem(now, false, world), any = !!now && !now.unnamed;
  if (other || any !== state.sky.any) forgetSky({ any, asked: 'any' });
}
/** The map the globe was last opened for. */
let openedFor = '';

/**
 * (D439) The globe opens over the place the flat map was looking at, about as close (the same map, on a globe), in
 * the looks a lamp lights. A look the Sun lights opens as it was left, on its day side: the place may be in the night.
 */
let openOver: { lon: number; lat: number; zoom: number } | null = null;
export function globeOpensOver(lon: number, lat: number, zoom: number): void {
  openOver = { lon, lat, zoom };
  if (view && state.ready) void goOver();
}
/** (space-94) The map's day with the globe's own time of day (null: no day the globe's clock can show). */
function mapMoment(time: number): number | null {
  const day = store.time.day;
  if (!Number.isFinite(day) || Math.abs(day) > 1e8) return null;
  return day * DAY_MS + (((time % DAY_MS) + DAY_MS) % DAY_MS);
}
const DAY_MS = 86400000;

/** (D682) The globe's own camera as it stands, and the globe brought to one kept (a saved view): as it opens, else at once. */
export const globeViewNow = (): unknown => (host && view ? view.view : keptView);
let openAt: unknown = null;
export function globeOpensAt(v: unknown): void { openAt = v; if (view && state.ready) void goOver(); }
/** (D1011) Where the globe was brought as it opened: to the place its flat map was close over, or to a saved view; null else, and once another world is chosen. */
let broughtTo: 'map' | 'saved' | null = null;
/**
 * (D1011) Whether the globe stays there once an invented planet is laid on it: a saved view's always; its flat map's
 * place under the lamp, and by day where its star lights it (at night its ground is black: the whole planet instead).
 */
function staysThere(v: GlobeView): boolean {
  if (broughtTo !== 'map' || lampLit(state.settings.mapLook)) return broughtTo !== null;
  const f = v.frame(64, 36), down = f.planet.c, sun = f.sun.c;
  return down[0] * sun[0] + down[1] * sun[1] + down[2] * sun[2] < 0;
}

async function goOver(): Promise<void> {
  const o = openOver, v = view, at = openAt;
  openOver = null;
  if (at && v && state.ready) {
    openAt = null;
    const A = await loadApi();
    if (view === v && A.soundView(at)) { broughtTo = 'saved'; v.goTo(at as View, true); return; }
  }
  // (planets-12) Over the place the flat map showed in every look, the Sun's too (before, a look the Sun lights opened
  // where it was left, which was often wherever the Sun stood, over open sea).
  if (!o || !v || !state.ready || state.scope === 'solar') return;
  const A = await loadApi();
  if (view !== v) return;
  const alt = Math.max(600, Math.min(16500, 16500 / Math.pow(2, Math.max(0, o.zoom - 0.5))));
  broughtTo = alt < 16500 ? 'map' : null;
  v.goTo(A.overPlace(o.lon, o.lat, alt, 0, -90), true);
  // (D447, D1011) An own planet opened the first time, or in a look its star lights: whole and by day, where it does not stay.
  if (state.settings.world === 'invented' && !(v.inventedShown() && lampLit(state.settings.mapLook)) && !staysThere(v)) v.goToPreset('photo', true);
}

// (D671) Where places are on the globe as it stands, for what the page lays over it (the plan's words and arrows): only
// worked out while somebody asks, and said only as it changes. Null: no globe yet, or so far out that no place is seen.
export interface GlobeSeen { at: Projector; W: number; H: number; /** Its pixels to one of the page's. */ k: number }
let seenNow: GlobeSeen | null = null;
const seeing = new Set<() => void>();
function see(at: Projector, W: number, H: number, far: FarCamera): void {
  const k = Math.min(window.devicePixelRatio || 1, 2), next = tooFar(far) ? null : { at, W, H, k };
  if (next?.at.key === seenNow?.at.key && next?.k === seenNow?.k) return;
  seenNow = next;
  for (const f of seeing) f();
}
const hearSeen = (f: () => void) => { seeing.add(f); return () => { seeing.delete(f); }; }, deaf = () => () => undefined;
const seenHere = () => seenNow, unseen = () => null;
/** (D676) The same without drawing anything again for it: how it is seen now, and a word whenever that changes. */
export const globeSeenNow = (): GlobeSeen | null => { if (view && state.ready) see(...view.projectorNow(), view.farCamera()); return seenNow; };
export const hearGlobe = hearSeen;
export function useGlobeSeen(on: boolean): GlobeSeen | null {
  const ready = state.ready;
  useLayoutEffect(() => { if (on && ready && view) see(...view.projectorNow(), view.farCamera()); }, [on, ready]);
  return useSyncExternalStore(on ? hearSeen : deaf, on ? seenHere : unseen);
}
let hand: GlobeHand | null = null;
/** (D671) The plan's hand on the globe, or none. */
export function globeHand(h: GlobeHand | null): void { hand = h; if (view) view.hand = h; }
let points: GlobePoints | null = null;
/** (D9018) What of the map on the globe can be pressed (History's borders), or nothing. */
export function globePoints(p: GlobePoints | null): void { points = p; if (view) view.points = p; }
/** (D9018) The renderer that drew the map as the globe shows it at a place (null: no map is on it). */
export const globeRendererAt = (lon: number, lat: number): MapRenderer | null => (flat.detail && inBox(flat.detail, lon, lat) ? flat.detail : flat.base)?.renderer ?? null;

/** (D666) The view's own frame in the middle of the globe's box, where the box shows more round it (Plan's). */
let ownFrame: [number, number] | null = null;
export function globeFrame(own: [number, number] | null): void { ownFrame = own; view?.setOwnFrame(own); }

/** What is drawn over the globe, on canvases of their own: at its first opening as at every one after (the Space maps, the map's names, the worlds' in the sky). */
function layOver(box: HTMLElement): void {
  if (space) box.appendChild(space);
  if (names) box.appendChild(names);
  skyLayer(box);
}
/** The panel has gone (another view chosen, or another page): the globe stops drawing and waits out of the page. */
export function hideGlobe(box: HTMLElement): void {
  if (host !== box) return;
  host = null;
  view?.detach();
  space?.remove();
  names?.remove();
  skyLayer(null);
  letDrawersGo();
}

async function start(): Promise<void> {
  if (starting) return;
  starting = true;
  set({ error: null, ready: false, progress: { done: 0, total: 9, what: 'Loading the globe' } });
  try {
    const A = await loadApi();
    if (!host) return;
    view = new A.GlobeView(host, {
      settings: { ...drawn(), time: mapMoment(Date.now()) ?? Date.now() },
      reach: state.reach,
      view: A.soundView(keptView) ? keptView : null,
      onStats: (s) => set({ stats: s }),
      onProgress: (p) => set({ progress: p }),
      onViewChange: (v: View) => { keptView = v; save(); void refreshDetail(mapJob); },
      onFrame: (at, W, H, far) => { drawSpace(far, W, H); drawNames(at, W, H, far); skyNames(W, H, far); if (seeing.size) see(at, W, H, far); },
      onTimeChange: (t) => set({ settings: { ...state.settings, time: t } }),
      onSpeedChange: (speed) => setGlobe({ speed }),
      onPathChange: (path) => set({ path }),
      // (D1007) The card cannot prepare the drawing of a kind of world: said, with the button to try again.
      onError: (message) => set({ error: message, progress: null }),
      onLost: () => {
        // (The graphics card let go of the drawing, as after a driver reset: the globe is made again. Not without end,
        // D437: a card that lets go three times in a minute is said to, with a button to try again.)
        const v = view;
        view = null;
        v?.dispose();
        // (D1063) The map's pictures went with the card's drawing: the globe made again is given them anew. (Before, it
        // came back in "Your map" with the photograph's ground and no map on it, until the map changed.)
        letDrawersGo();
        flat.base = flat.detail = flat.turned = null;
        set({ ready: false, stats: null });
        const now = Date.now();
        losses = [...losses.filter((t) => now - t < 60000), now];
        if (losses.length >= 3) { losses = []; set({ error: 'The graphics card let go of the globe three times in a minute. Closing other programs that use it may help.', progress: null }); return; }
        if (host) void start();
      },
    });
    // (D1061) Close in, the Earth's clouds have fine shapes where invented planets have their weather (one switch).
    view.cloudsFine = ownClouds(); view.cloudsWidth = cloudWidthAsked(); view.cloudsDeep = ownClouds() && cloudHeight();
    view.setOwnFrame(ownFrame);
    view.hand = hand;
    view.points = points;
    openedFor = '';
    letOthersGo(view, state.scope === 'invented');
    // (For the app's tests, as window.__mapmaker is: the globe itself, to read.)
    (window as unknown as { __globe?: GlobeView }).__globe = view;
    (window as unknown as { __globeMap?: typeof globeMapInfo }).__globeMap = globeMapInfo;
    (window as unknown as { __globeFilm?: typeof makeFilm }).__globeFilm = makeFilm;
    set({ settings: { ...state.settings, time: view.settings.time } });
    // (D448) Far out, the Space maps are drawn over the globe, on a canvas of their own that lets the pointer through.
    space ??= Object.assign(document.createElement('canvas'), { className: 'globe-space' });
    space.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';
    space.dataset.testid = 'globe-space';
    galaxyWatch ??= onGalaxyPictures(() => view?.redraw());
    // (The map's names are drawn over the globe, on a canvas of their own that lets the pointer through.)
    names ??= Object.assign(document.createElement('canvas'), { className: 'globe-names' });
    names.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    names.dataset.testid = 'globe-names';
    layOver(host);
    view.worlds = skyHand(() => (state.sky.any ? view : null), turnToWorld);
    await view.load();
    set({ ready: true, progress: null });
    void goOver();
    void refreshInvented().then(() => refreshMap());
    // (D447) The invented planet's pictures follow the project: its relief and ground arrive while the studio is open.
    dateWatch ??= store.subscribeLive(followMap);
    storeWatch ??= store.subscribe(() => {
      window.clearTimeout(storeTimer);
      storeTimer = window.setTimeout(() => { if (host && state.settings.world === 'invented') void refreshInvented().then((changed) => { if (changed) void refreshMap(); }); }, 400);
    });
  } catch (e) {
    const v = view;
    view = null;
    v?.dispose();
    set({ error: e instanceof Error ? e.message : String(e), progress: null, ready: false });
  } finally {
    starting = false;
  }
}

/**
 * (D448) The camera carried along a path from where it is: round the world, along the station's orbit, over the Moon's
 * shadow, or out to the galaxy ('still' stops it). A path the clock carries starts the clock if it is stopped (the
 * station at a minute a second, the shadow at ten).
 */
export function setGlobePath(kind: PathKind, clock = PATH_CLOCK[kind]): void {
  if (!view) return;
  view.setPath(kind);
  set({ path: view.pathKind });
  if (kind !== 'still' && clock && !state.settings.speed) setGlobe({ speed: clock });
}
/** (D448) The clock's speed a path starts when the clock is stopped (as paths.ts's PATH_SPEED; kept here, as the main bundle does not load the globe's). */
const PATH_CLOCK: Record<PathKind, number> = { still: 0, orbit: 0, station: 60, shadow: 600, out: 0 };

/** Tries again after a failure. */
export function retryGlobe(): void {
  if (host && !view) void start();
}

// ---------------------------------------------------------------- what the studio does
/** Settings changed (kept on this computer, except the time). */
export function setGlobe(patch: Partial<GlobeSettings>): void {
  const look = state.settings.mapLook, speed = Math.abs(state.settings.speed), world = state.settings.world;
  set({ settings: { ...state.settings, ...patch } });
  // (D1013) A way to be shown chosen on this map is kept for it, the newest last; and is where the other maps start.
  if (patch.mapLook !== undefined && state.scope !== 'solar') {
    const { [store.spaceId]: _before, ...others } = chosen;
    chosen = cleanChosen({ ...others, [store.spaceId]: patch.mapLook });
    lastLook = patch.mapLook;
    saveNow();
  }
  // (A solar system's planet is shown as photographed whatever look the planet maps have.)
  const { mapLook: _look, ...rest } = patch;
  view?.set(state.scope === 'solar' ? rest : patch);
  if (patch.world !== undefined && patch.world !== world && view) tellSystem(view);
  save();
  if (patch.world !== undefined && patch.world !== world) {
    // (D447) Another world: seen whole, at once; the eclipse noted was the Earth's.
    broughtTo = null;
    view?.goToPreset('photo', true);
    set({ eclipse: null, eclipseNone: null });
    forgetSky();
    void refreshInvented().then(() => refreshMap());
  } else if (patch.mapLook !== undefined && patch.mapLook !== look) void refreshMap();
  // (The clock slowed: the sharper picture it waited for.)
  else if (patch.speed !== undefined && speed > CLOCK_SEEN && Math.abs(patch.speed) <= CLOCK_SEEN) void refreshDetail(mapJob);
}

/** (D447) The invented planet's look now, kept by a name (one of the same name is replaced). */
export function keepLook(name: string): void {
  const n = name.trim().slice(0, 40);
  if (!n) return;
  const looks = cleanLooks([{ name: n, look: planetLookOf(state.settings) }, ...state.looks.filter((l) => l.name !== n)]);
  set({ looks });
  save();
}
/** (D447) A kept look shown again. */
export function showLook(name: string): void {
  const l = state.looks.find((x) => x.name === name);
  if (l) setGlobe({ ...l.look });
}
/** (D447) A kept look let go. */
export function forgetLook(name: string): void {
  set({ looks: state.looks.filter((l) => l.name !== name) });
  save();
}

// ---------------------------------------------------------------- the project's map on the globe (D445)
/** The map's flat pictures on the globe: the whole world's, and the sharper one of what was in view when it rested. */
const flat: { base: FlatMap | null; detail: FlatMap | null; /** (D672) ... of the project, while a note in hand has borders of its own; in Work, the note's. */ turned: FlatMap | null } = { base: null, detail: null, turned: null };
/** The canvas the names are drawn on, over the globe. */
let names: HTMLCanvasElement | null = null;
/** (D448) The Space maps over the globe far out, and the watch on the galaxy's picture being made. */
let space: HTMLCanvasElement | null = null;
let galaxyWatch: (() => void) | null = null;
/** (D1012) What draws the pictures of what is in view (the whole world's: FlatMap.by), with the ground it keeps from one to the next. */
let viewDrawer: Drawer | null = null;
/** ... let go where the globe shows no map or has left the page: the pictures on it stay, and their names. */
function letDrawersGo(): void {
  for (const d of [flat.base?.by, flat.turned?.by, viewDrawer]) d?.renderer.letKeptGo();
}
/** The newest drawing of the map asked for: an older one still under way gives way to it. */
let mapJob = 0;
/** The whole world's picture: 4,096 by 2,048. */
const BASE_PER_RAD = 4096 / (2 * Math.PI);

function setMap(patch: Partial<GlobeUi['map']>): void { set({ map: { ...state.map, ...patch } }); }

/** (D447) Whether the world shown carries the project's map: the Earth, or the invented planet (the other planets have none). */
const mapOnWorld = (): boolean => state.settings.world === 'earth' || state.settings.world === 'invented';

// ---------------------------------------------------------------- the project's invented planet (D447)
let storeWatch: (() => void) | null = null;
/** (D1012) The project's changes and its date, heard at once (followMap). */
let dateWatch: (() => void) | null = null;
let storeTimer = 0;
let inventedJob = 0;
/** (D1008) The planet's heat on its way to the globe, where it took longer than its pictures (none: null). */
let heatComing: Promise<void> | null = null;
/** (D1060) The planet's weather on its way to the globe (none: null). */
let weatherComing: Promise<void> | null = null;
function setInvented(patch: Partial<GlobeUi['invented']>): void {
  const next = { ...state.invented, ...patch };
  if (Object.keys(next).some((k) => next[k as keyof typeof next] !== state.invented[k as keyof typeof next])) set({ invented: next });
}

/**
 * The invented planet's pictures for the globe, made again where the map open, its heights or its colours have
 * changed (a simulated planet's relief and ground arrive in the background; drawn as soon as each is there). True
 * when new pictures were put on the globe.
 */
async function refreshInvented(): Promise<boolean> {
  const v = view;
  if (!v || !state.ready || state.settings.world !== 'invented') return false;
  const now = inventedNow();
  tellSystem(v);
  if (!now.ready) {
    setInvented({ problem: now.problem, waiting: now.waiting, ...(now.problem ? { name: '' } : {}) });
    if (now.problem) v.setInvented(null);
    return false;
  }
  if (v.inventedShown() === now.key) { setInvented({ name: now.name, problem: null, waiting: null }); return false; }
  const job = ++inventedJob;
  setInvented({ name: now.name, problem: null, waiting: 'Laying its pictures on the globe…' });
  await new Promise((r) => setTimeout(r, 30));
  if (job !== inventedJob) return false;
  // (D1008) Its heat with its pictures, so that hot ground does not show as bright paint first: waited for a
  // moment (its model's results are there already, as a rule); what takes longer is put on the globe when it comes.
  const heat = now.heat().catch((e) => { console.error(e); return null; });
  if (openMayGlow()) v.expectHeat();
  const p = await now.make();
  if (job !== inventedJob || view !== v || state.settings.world !== 'invented') return false;
  const soon = await Promise.race([heat, new Promise<'late'>((r) => setTimeout(() => r('late'), 1500))]);
  if (job !== inventedJob || view !== v || state.settings.world !== 'invented') return false;
  v.setInvented(p);
  v.setHeat(soon === 'late' ? 'waiting' : soon);
  // (A still or a film asked for meanwhile waits for it: the same picture every time.)
  heatComing = soon !== 'late' ? null : heat.then((h) => { if (job === inventedJob && view === v && v.inventedShown() === now.key) { v.setHeat(h); setInvented({ hot: !!h }); } });
  // (D1060) Its weather for its clouds, when it comes (its model's results are there already, as a rule).
  v.expectWeather();
  weatherComing = now.weather().then((w) => { if (job === inventedJob && view === v && v.inventedShown() === now.key) { v.setWeather(w?.spec ?? null, w?.key); setInvented({ clouds: !!w }); } }).catch((e) => { console.error(e); if (view === v) v.setWeather(null); });
  setInvented({ name: now.name, air: p.spec.pressureBar > 0.0005, hot: soon !== 'late' && !!soon, problem: null, waiting: null });
  return true;
}

/** (D672) In Plan the map on the globe has the countries of the note in hand (null: the project's); (D1013) seen as such, where the planet was bare before. */
export function globePlanned(p: MapPlanned | null): void {
  if (!setMapPlanned(p) || !view || !state.ready) return;
  if (state.scope === 'invented') lookAsOpened();
  void refreshMap();
}

/** The date the map is shown at: History's, in the map's own calendar. */
function mapDate(): string {
  try { return calendarNow().format(store.time, 'day'); } catch { return ''; }
}

/**
 * The map's pictures for the look shown, drawn again where the map or the look has changed: the whole world's, then
 * the sharper one of what is in view (D1012: close in that one first; `quick`, while the date moves, it alone). In the
 * photo's look none is needed: the pictures are let go.
 */
async function refreshMap(quick = false): Promise<void> {
  if (following) return drawMap(quick);
  // (D1016: asked for by itself, another look chosen, say: of the moment it is drawn at; what came meanwhile follows.)
  playMoment();
  await drawMap(quick);
  followMap();
}
async function drawMap(quick: boolean): Promise<void> {
  const v = view;
  if (!v || !state.ready) return;
  // (Another planet: the map's pictures wait on the card for the Earth's return.)
  if (!mapOnWorld()) { ++mapJob; clearNames(); setMap({ drawing: false }); return; }
  const kind = mapPictureOf(drawn().mapLook);
  const job = ++mapJob;
  if (!kind) { noMapOn(v); viewDrawer = null; setMap({ drawing: false }); return; }
  const problem = globeMapProblem(state.settings.world === 'invented' ? 'invented' : 'earth');
  setMap({ problem, date: problem ? '' : mapDate() });
  if (problem) { noMapOn(v); return; }
  const key = `${mapContentKey()}|${kind}`;
  if (flat.base && flat.base.key !== key && flat.base.kind === kind && closeIn(v)) {
    await refreshDetail(job, quick);
    if (job !== mapJob) return;
    if (quick) { setMap({ drawing: false }); return; }
  }
  if (flat.base?.key !== key) {
    // (D672) Turned over between Work and Plan where the note has borders of its own: the other side's picture is at hand.
    const was = flat.base, there = flat.turned?.key === key ? flat.turned : null;
    const work = unplanned(key), sides = [flat.turned, was].filter((x) => x && x.key !== key && unplanned(x.key) === work);
    const other = sides.find((x) => x!.key === work) ?? sides.pop() ?? null;
    let m = there;
    if (!m) {
      if (!quick) {
        setMap({ drawing: true });
        // (A moment for the panel to say so before the drawing holds the page.)
        await new Promise((r) => setTimeout(r, 30));
        if (job !== mapJob) return;
      }
      const [W] = v.shownSize();
      // (D1012: by the drawer of a picture that is let go; the other side's keeps its names in its own.)
      const by = [was?.by, flat.turned?.by].find((d) => d && d !== other?.by) ?? newDrawer();
      m = await drawFlatMap(kind, [-180, -90, 180, 90], true, BASE_PER_RAD, W / 1920, 9e6, by, () => job === mapJob);
      if (job !== mapJob || view !== v) return;
      if (!m) { setMap({ drawing: false }); return; }
    }
    flat.turned = other;
    flat.base = { ...m, key };
    const bmp = await createImageBitmap(m.picture);
    await v.setMapPicture('base', bmp, key, kind);
    if (job !== mapJob) return;
  }
  await refreshDetail(job);
  if (job === mapJob) setMap({ drawing: false });
  v.invalidate();
}

/** Whether the whole world's picture is not sharp enough for what is in view (the sharper one is wanted). */
const closeIn = (v: GlobeView): boolean => { const fp = v.footprintNow(); return !!fp && fp.perRad > BASE_PER_RAD * 1.3; };

/**
 * The sharper picture of what the globe shows, drawn when it rests (as D127's globe): where the whole world's picture
 * is not sharp enough there, and the last one drawn does not hold all in view about as sharply. `quick` (D1012): while
 * the date moves, with fewer pixels.
 */
async function refreshDetail(job: number, quick = false): Promise<void> {
  const v = view;
  const kind = mapPictureOf(drawn().mapLook);
  const base = flat.base;
  if (!v || !kind || !base || job !== mapJob || state.map.problem || !mapOnWorld()) return;
  const fp = v.footprintNow();
  if (!fp) return;
  // (The same picture serves while the globe turns a little: what is in view and a share round it, on a grid of 2°.)
  const grow = 0.2, g = 2;
  const w0 = fp.east - fp.west, h0 = fp.north - fp.south;
  let west = Math.floor((fp.west - grow * w0) / g) * g, east = Math.ceil((fp.east + grow * w0) / g) * g;
  const south = Math.max(-90, Math.floor((fp.south - grow * h0) / g) * g), north = Math.min(90, Math.ceil((fp.north + grow * h0) / g) * g);
  const round = fp.round || east - west >= 360;
  if (round) { west = -180; east = 180; }
  const need = fp.perRad;
  // The whole world's picture is sharp enough: no other is wanted.
  if (need <= base.perRad * 1.3) {
    if (flat.detail) { flat.detail = null; void v.setMapPicture('detail', null, '', ''); }
    return;
  }
  const dj = ++detailJob, key = `${mapContentKey()}|${kind}`, most = quick ? QUICK_PIXELS : DETAIL_PIXELS;
  const cur = flat.detail;
  if (cur && cur.key === key && holds(cur, fp) && (quick || (cur.perRad <= need * 2.5 && (cur.perRad >= need * 0.75 || cur.perRad >= pictureSize(cur.box, cur.round, need, DETAIL_PIXELS).perRad * 0.95)))) return;
  // Drawing it holds the page for a moment (0.3 to 1 s in software): never while the camera moves, nor while the clock
  // runs fast enough for the Sun to be seen moving (then when the clock slows); given up if the camera moves first.
  const moves = v.moves;
  const free = () => job === mapJob && dj === detailJob && view === v && v.moves === moves && v.resting && Math.abs(state.settings.speed) <= CLOCK_SEEN;
  if (!free()) return;
  const [W] = v.shownSize();
  const size = pictureSize([west, south, east, north], round, need, most);
  // (Lines and names as wide and as large where the ground is nearest as on a flat map of the globe's size, D127.)
  const unit = (W / 1920) * (size.perRad / need);
  if (!quick) {
    setMap({ drawing: true });
    await new Promise((r) => setTimeout(r, 30));
    if (!free()) { if (job === mapJob && dj === detailJob) setMap({ drawing: false }); return; }
  }
  const m = await drawFlatMap(kind, [west, south, east, north], round, need, unit, most, viewDrawer ??= newDrawer());
  if (job !== mapJob || dj !== detailJob || view !== v || !m || flat.base !== base) { if (job === mapJob && dj === detailJob) setMap({ drawing: false }); return; }
  flat.detail = { ...m, key };
  const dkey = `${key}|${m.box.join(',')}|${m.perRad.toFixed(2)}`;
  await v.setMapPicture('detail', await createImageBitmap(m.picture), dkey, kind, m.box);
  if (job === mapJob && !quick) setMap({ drawing: false });
}
/** The sharper picture's pixels at most, and while the date moves. */
const DETAIL_PIXELS = 12e6, QUICK_PIXELS = 4e6;
/** The clock's speed (times) from which the Sun is seen to move: the sharper picture waits for it to slow. */
const CLOCK_SEEN = 60;
/** The newest sharper picture asked for. */
let detailJob = 0;

// (D1012) The map on the globe follows the project: History's date played, dragged or set, and whatever is changed on
// the map while the globe shows it. Heard at every change of the store; the pictures are drawn one after the other, each
// of the newest state, with the page left free between them.
let following = false, dateSeen = '', dateMovedAt = -Infinity;
/** The date has rested when it has not moved for so long (ms). */
const DATE_RESTS = 300;
function followMap(): void {
  const date = `${store.time.day}|${store.time.ms}`;
  if (date !== dateSeen) { dateSeen = date; dateMovedAt = performance.now(); }
  if (!following && host && view && state.ready && mapPictureOf(drawn().mapLook) && mapOnWorld() && (borderPlayRuns() || looksUnderWay() || !flat.base?.key.startsWith(mapContentKey()))) void follow();
}
async function follow(): Promise<void> {
  following = true;
  try {
    // (`missed`: pictures asked for that never came; the map cannot be drawn now, and the next change asks again.)
    for (let missed = 0; missed < 4;) {
      const v = view, kind = mapPictureOf(drawn().mapLook);
      if (!v || !host || !state.ready || !kind || !mapOnWorld() || state.map.problem) return;
      // (D1016: borders on their way too, by the clock of History's Play; it runs on for a moment after the date stands.)
      const moves = playMoment() || store.historyPlay.on || performance.now() - dateMovedAt < DATE_RESTS, now = `${mapContentKey()}|${kind}`;
      const next = mapNext({ now, world: flat.base?.key ?? '', view: flat.detail?.key ?? '', moves, close: closeIn(v), held: !v.resting });
      if (next === 'done') return;
      let rest = 60;
      if (next !== 'wait') {
        const t0 = performance.now();
        await refreshMap(moves);
        missed = flat.base?.key === now || flat.detail?.key === now || `${mapContentKey()}|${kind}` !== now ? 0 : missed + 1;
        rest = Math.max(16, Math.min(250, (performance.now() - t0) / 3));
      }
      await new Promise((r) => setTimeout(r, rest));
    }
  } finally { following = false; }
}

/** The map's pictures and names taken off the globe. */
function noMapOn(v: GlobeView): void {
  flat.base = flat.detail = flat.turned = null;
  void v.setMapPicture('base', null, '', '');
  void v.setMapPicture('detail', null, '', '');
  clearNames();
}
function clearNames(): void {
  const c = names;
  if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
}

/** Draws the map's names upright over the globe (D445), where the places are: after each frame, and on pictures. */
function drawNamesOn(ctx: CanvasRenderingContext2D, at: Projector, W: number, keepOut: Array<[number, number, number, number]> = []): number {
  const s = drawn();
  const kind = mapPictureOf(s.mapLook);
  if (!s.names || !kind || state.map.problem || !mapOnWorld()) return 0;
  const b = flat.base, d = flat.detail;
  if (!b) return 0;
  const unit = W / 1920;
  const sources: Parameters<MapRenderer['drawTextsOnSphere']>[1] = [];
  if (d) sources.push({ from: d.renderer, toLonLat: (x, y) => flatToLonLat(d, x, y), k: unit / d.unit });
  sources.push({ from: b.renderer, toLonLat: (x, y) => flatToLonLat(b, x, y), k: unit / b.unit, keep: d ? (lon, lat) => !inBox(d, lon, lat) : undefined });
  return b.renderer.drawTextsOnSphere(ctx, sources, (lon, lat) => at(lon, lat), unit, { labels: true, cities: true, pale: paleNames(s.mapLook), on: at.on, keepOut });
}

/** Where the globe's buttons and notes lie over the names' canvas (its pixels), read again at most every 0.3 s. */
let hud: { at: number; boxes: Array<[number, number, number, number]> } = { at: -1e9, boxes: [] };
function hudBoxes(c: HTMLCanvasElement): Array<[number, number, number, number]> {
  const now = performance.now();
  if (now - hud.at < 300) return hud.boxes;
  const r = c.getBoundingClientRect(), panel = c.closest('.globe-panel');
  const k = c.width / Math.max(1, r.width), m = 4 * k;
  const boxes = panel && r.width ? [...panel.querySelectorAll('.globe-presets, .globe-hint, .globe-top-right, .globe-meter')].map((el): [number, number, number, number] => {
    const b = el.getBoundingClientRect();
    return [(b.left - r.left) * k - m, (b.top - r.top) * k - m, (b.right - r.left) * k + m, (b.bottom - r.top) * k + m];
  }) : [];
  hud = { at: now, boxes };
  return boxes;
}

let namesMs = 0;
/** (D448) The Space maps over the globe for the camera (nothing near the world: the layer hidden). */
function drawSpace(far: FarCamera, W: number, H: number): void {
  const c = space;
  if (!c) return;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const on = drawSpaceOn(ctx, far, W, H, () => view?.redraw());
  c.style.display = on ? '' : 'none';
  c.dataset.on = on ? '1' : '0';
}

/** (D448) Past the Moon the world is too small for its places' names: the Space maps name what is out there. */
const tooFar = (far: FarCamera) => Math.hypot(far.eye[0], far.eye[1], far.eye[2]) > FAR_KM;

function drawNames(at: Projector, W: number, H: number, far: FarCamera): void {
  const c = names;
  if (!c) return;
  // (No names wanted, as in the photograph's look: the layer hidden, nothing done a frame.)
  const s = drawn();
  if (!s.names || !mapPictureOf(s.mapLook) || state.map.problem || !flat.base || !mapOnWorld() || tooFar(far)) {
    if (c.style.display !== 'none') { c.style.display = 'none'; c.dataset.names = '0'; }
    return;
  }
  if (c.style.display === 'none') c.style.display = '';
  const t0 = performance.now();
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  c.dataset.names = String(drawNamesOn(ctx, at, far.own?.[0] ?? W, hudBoxes(c)));
  namesMs = 0.8 * namesMs + 0.2 * (performance.now() - t0);
  c.dataset.ms = namesMs.toFixed(1);
}

/** For the studio's tests: the map's pictures on the globe and how long they took. */
export const globeMapInfo = () => ({
  base: flat.base ? { kind: flat.base.kind, ms: Math.round(flat.base.ms), size: [flat.base.canvas.width, flat.base.canvas.height] } : null,
  detail: flat.detail ? { kind: flat.detail.kind, ms: Math.round(flat.detail.ms), size: [flat.detail.canvas.width, flat.detail.canvas.height], box: flat.detail.box } : null,
  shown: view ? { base: view.mapShown('base'), detail: view.mapShown('detail') } : null,
  namesMs,
});

/** The time shown: now, or a moment. */
export function setGlobeTime(time: number): void {
  setGlobe({ time });
}

export function goToPreset(p: Preset): void {
  view?.goToPreset(p);
}

// ---------------------------------------------------------------- eclipses (D446)
/**
 * Goes to the next eclipse of the Sun or of the Moon after the moment shown (the one before it, `dir` -1): the clock
 * stopped at its greatest moment, the camera gliding to see it from space.
 */
export async function goToEclipse(kind: EclipseKind, dir: 1 | -1): Promise<void> {
  if (!view) return;
  const A = await loadApi();
  const e = A.findEclipse(kind, state.settings.time, dir);
  if (!e) { set({ eclipseNone: kind === 'solar' ? 'No eclipse of the Sun found within five years.' : 'No eclipse of the Moon found within five years.' }); return; }
  setGlobe({ time: e.time, speed: 0 });
  view.goTo(A.eclipseView(e, 'space'));
  set({ eclipse: { ...e, from: 'space' }, eclipseNone: null });
}

/** The eclipse gone to, seen from space or from the ground where it is greatest. */
export async function seeEclipseFrom(from: 'space' | 'ground'): Promise<void> {
  const e = state.eclipse;
  if (!view || !e) return;
  const A = await loadApi();
  if (Math.abs(state.settings.time - e.time) > 60000) setGlobe({ time: e.time, speed: 0 });
  view.goTo(A.eclipseView(e, from));
  set({ eclipse: { ...e, from } });
}

export function forgetEclipse(): void {
  set({ eclipse: null, eclipseNone: null });
}

// ---------------------------------------------------------------- the worlds in the sky (D1137)
/** The names of the worlds in the sky, over the globe after each frame; not so far out that the Space maps name them. */
function skyNames(W: number, H: number, far: FarCamera): void {
  if (view) drawSkyNames(view, W, H, far, state.sky.any && state.settings.worldNames && !tooFar(far), hudBoxes);
}
/** ...and on pictures and films, as large as on a screen of 1,920. */
function skyNamesOn(ctx: CanvasRenderingContext2D, W: number, H: number, far: FarCamera): void {
  if (view && state.sky.any && state.settings.worldNames) writeNames(ctx, view.skyNow(far, W, H), W, H, W / 1920);
}
/** The worlds round the one shown, that one, and what the finder can be asked for (all empty: none that the user named, or a look under the lamp). */
export function skyChoices(): { list: ReturnType<GlobeView['skyList']>; home: ReturnType<GlobeView['skyHome']>; asked: Asked[] } {
  const list = state.sky.any && view ? view.skyList() : [], home = state.sky.any && view ? view.skyHome() : null;
  return { list, home, asked: askable(list, home) };
}
/** The view turned to a world in the sky, and its name said. */
export function turnToWorld(id: number): void {
  const { list, home } = skyChoices(), o = list.find((x) => x.id === id);
  if (view && o && view.turnTo(id)) forgetSky({ turned: { id, name: o.name, words: worldWords(o, list, home) } });
}
let seeking = 0;
/** What was turned to or found is let go, and a search under way with it. */
export function forgetSky(then: Partial<GlobeUi['sky']> = {}): void {
  ++seeking;
  set({ sky: { ...state.sky, turned: null, found: null, says: null, ...then } });
}
/**
 * Goes to the next eclipse or passage seen from the world shown, of any pair or of one asked for (`key`; the last one before
 * the moment shown: `dir` -1), as goToEclipse does for the Earth: the clock stopped at its greatest moment, the camera gliding to it.
 */
export async function goToMeeting(dir: 1 | -1, key: string = state.sky.asked): Promise<void> {
  const v = view, { list, home, asked } = skyChoices(), one = asked.find((a) => a.key === key);
  if (!v || !home) return;
  forgetSky({ asked: one ? key : 'any', found: state.sky.found });
  const mine = seeking, year = (t: number) => new Date(t).getUTCFullYear();
  const { m, until } = await findMeeting((p, from, d, years) => v.meetingOf(p, from, d, years), one ? one.pairs : asked.filter((a) => a.often).flatMap((a) => a.pairs), state.settings.time, dir, (t) => {
    if (mine !== seeking || view !== v) return false;
    set({ sky: { ...state.sky, says: `Looking… the year ${year(t)}` } });
    return true;
  });
  if (mine !== seeking || view !== v) return;
  if (!m) { set({ sky: { ...state.sky, found: null, says: `None found ${dir > 0 ? 'up to' : 'back to'} the year ${year(until)}.` } }); return; }
  setGlobe({ time: m.time, speed: 0 });
  const { lon, lat, from: ways } = v.meetingAt(m);
  v.seeMeeting(m, ways[0]);
  set({ sky: { ...state.sky, says: null, found: { m, what: meetingWords(m, list, home), lon, lat, ways, from: ways[0] } } });
}
/** The eclipse or passage gone to, seen from space or from the ground. */
export function seeMeetingFrom(from: 'space' | 'ground'): void {
  const f = state.sky.found;
  if (!view || !f) return;
  if (Math.abs(state.settings.time - f.m.time) > 60000) setGlobe({ time: f.m.time, speed: 0 });
  view.seeMeeting(f.m, from);
  set({ sky: { ...state.sky, found: { ...f, from } } });
}

export function setMeter(on: boolean): void {
  set({ meter: on });
  save();
}

/** The speed test (P12): each view at each size, quick and sharp; the rows arrive one by one. */
export async function runSpeedTest(): Promise<void> {
  if (!view || state.speed.running) return;
  set({ speed: { running: true, rows: [] } });
  // (The globe's own size first, then the others not the same.)
  const shown = view.shownSize();
  const sizes = [shown, ...SPEED_SIZES.filter(([w, h]) => w !== shown[0] || h !== shown[1])];
  try {
    await view.speedTest(sizes, 24, (row) => set({ speed: { running: true, rows: [...state.speed.rows, row] } }));
  } finally {
    set({ speed: { running: false, rows: state.speed.rows } });
  }
}

/** A file's name for the world shown and a moment: "globe 2026-12-10 18.00 UTC", "Mars …", or the planet's name. */
function fileStem(time: number): string {
  const d = new Date(time);
  const pad = (n: number) => String(n).padStart(2, '0');
  const who = state.settings.world === 'earth' ? 'globe' : state.settings.world === 'invented' ? (state.invented.name || 'planet').replace(/[\\/:*?"<>|]/g, '') : state.settings.world.replace(/^./, (c) => c.toUpperCase());
  return `${who} ${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}.${pad(d.getUTCMinutes())} UTC`;
}


/** A still at full quality, saved as a PNG. */
export async function saveGlobePicture(W: number, H: number): Promise<void> {
  if (!view || state.saving) return;
  set({ saving: true });
  try {
    await heatComing;
    await weatherComing;
    // (Out among the stars: the galaxy's picture in full detail, as for a film.)
    if (tooFar(view.farCamera())) await spaceReady();
    if (!view) return;
    const blob = await view.picture(W, H, (ctx, at, w, h, far) => { drawSpaceOn(ctx, far, w, h); if (!tooFar(far)) { drawNamesOn(ctx, at, w); skyNamesOn(ctx, w, h, far); } });
    // (D577, feedback-27) Into the project's exports: "Saved" once written, with Show in folder.
    await saveToExports('Globe', `${fileStem(state.settings.time)}.png`, blob);
  } finally {
    set({ saving: false });
  }
}

// ---------------------------------------------------------------- films (D448)
/** What a film is: its camera's path, length (seconds), frames a second, the clock's speed in it, size, file and quality. */
export interface FilmOptions { path: PathKind; seconds: number; fps: number; speed: number; size: [number, number]; format: VideoFormat; quality: VideoQuality }

let filmStop = false;
/** Stops the film being made (nothing is saved). */
export function stopFilm(): void { filmStop = true; }
const filmNote = (patch: Partial<GlobeUi['film']>) => set({ film: { ...state.film, ...patch } });
const megabytes = (n: number) => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;

/**
 * (D448) A film from the camera and the moment shown: each frame drawn at full quality along its path, the clock run
 * at its speed (over the Moon's shadow, the moment shown in the film's middle), the map's names on it as on the
 * globe, encoded by the computer's own video encoder (the shots' export's, D121) and saved as an MP4 or WebM file.
 * Where the format chosen cannot be made, the other is.
 */
export async function makeFilm(o: FilmOptions): Promise<void> {
  if (!view || state.film.running || state.saving) return;
  const [w, h] = videoSize(o.size[0], o.size[1]);
  let plan = await planVideo(o.format, w, h, o.fps, o.quality);
  let note: string | null = null;
  if ('error' in plan) {
    const other: VideoFormat = o.format === 'mp4' ? 'webm' : 'mp4', alt = await planVideo(other, w, h, o.fps, o.quality);
    if ('error' in alt) { filmNote({ note: plan.error }); return; }
    note = `${o.format === 'mp4' ? 'MP4' : 'WebM'} cannot be made on this computer: the film was made as ${other === 'mp4' ? 'MP4 (H.264)' : 'WebM (VP9)'}.`;
    plan = alt;
  }
  const total = Math.max(1, Math.round(o.seconds * o.fps));
  const time0 = o.path === 'shadow' ? state.settings.time - (o.seconds * o.speed * 1000) / 2 : state.settings.time;
  await heatComing;
  await weatherComing;
  if (!view) return;
  const v = view, start = v.beginFilm(o.path, time0);
  if (!start) return;
  const file = new MemoryFile();
  const encoder = new VideoFileEncoder(plan, file.write);
  const canvas = Object.assign(document.createElement('canvas'), { width: plan.width, height: plan.height });
  const ctx = canvas.getContext('2d')!;
  filmStop = false;
  set({ film: { running: true, done: 0, total, started: performance.now(), note: null } });
  try {
    // (Out to the galaxy: as far as it goes at 85 % of the film, and held there to its end.)
    const far0 = v.farCamera(), alt0 = Math.max(1, Math.hypot(far0.eye[0], far0.eye[1], far0.eye[2]) - far0.R);
    const decade = o.path === 'out' ? (0.85 * o.seconds) / Math.max(0.5, Math.log10((state.reach === 'moon' ? REACH_KM.galaxy : REACH_KM[state.reach]) / alt0)) : undefined;
    // (Going out among the stars: the stars and the galaxy's picture in full detail first, the galaxy painted once on
    // this computer.)
    // (D442: only what the camera may reach: no galaxy for a film that stops among the planets or the stars.)
    if ((o.path === 'out' || tooFar(far0)) && (state.reach === 'stars' || state.reach === 'galaxy')) {
      filmNote({ prep: state.reach === 'galaxy' ? 'Preparing the galaxy (first time only)…' : 'Reading the nearby stars first…' });
      await spaceReady(state.reach === 'galaxy');
      filmNote({ prep: null, started: performance.now() });
    }
    const f = { start, time0, speed: o.speed, fps: o.fps, W: plan.width, H: plan.height, decade };
    for (let i = 0; i < total; i++) {
      if (filmStop || view !== v) throw new Error('Stopped: no film was saved.');
      const { at, far } = v.filmFrame(f, i);
      // (Copied out at once, while the drawing is there to read; the names drawn over it as over the globe.)
      ctx.drawImage(v.canvas, 0, 0);
      drawSpaceOn(ctx, far, plan.width, plan.height);
      if (!tooFar(far)) { drawNamesOn(ctx, at, plan.width); skyNamesOn(ctx, plan.width, plan.height, far); }
      await encoder.add(canvas);
      filmNote({ done: i + 1 });
      // (The page answers between frames: the progress shown, Stop pressed.)
      await new Promise((r) => window.setTimeout(r, 0));
    }
    await encoder.finish();
    const blob = file.blob(plan.format === 'mp4' ? 'video/mp4' : 'video/webm');
    // (D577, feedback-27) "Saved" only once the file is written (in the project's exports, with Show in folder).
    const saved = await saveToExports('Globe film', `${fileStem(time0)} film.${plan.format}`, blob);
    filmNote({ running: false, note: !saved ? 'The film could not be saved.' : `${note ? `${note} ` : ''}${store.projectId ? 'Saved' : 'Handed to the browser to save'}: ${o.seconds} seconds, ${plan.width.toLocaleString('en-GB')} × ${plan.height.toLocaleString('en-GB')}, ${megabytes(blob.size)}.` });
  } catch (e) {
    encoder.close();
    filmNote({ running: false, prep: null, note: e instanceof Error ? e.message : String(e) });
  } finally {
    v.endFilm();
  }
}

/** For the studio's tests: the globe's frames drawn so far (a new one has been drawn when this has grown). */
export const globeFramesDrawn = (): number => view?.drawn ?? 0;
