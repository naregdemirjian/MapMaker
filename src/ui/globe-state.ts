// The Globe view's state (D444; a view of the map open since D439): its settings and camera, kept on this computer apart from any project; what the
// loading, the frame meter and the speed test show. Kept apart from the app's store, so that the meter's readings,
// four a second, redraw the globe's own panels only. The globe itself (src/globe3d/, its own bundle) is loaded the
// first time the studio opens (P11) and stays loaded, out of the page, while another studio is open.
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { SHOWN_KEYS, cleanSettings, cleanLooks, cleanChosen, openingLook, mapPictureOf, paleNames, lampLit, worldLookOf, PLAIN_LOOK, SPEED_SIZES, GLOBE_WORLDS, WORLD_LOOK_KEYS, type GlobeSettings, type KeptLook, type Stats, type SpeedRow, type Preset, type WorldLook } from '../globe3d/settings.ts';
import { dressOf, dressOfRow, keepTried, lookBefore, sameLook, asTried, tryLook, wornBefore, type Dress } from './globe-looks.ts';
import { globeScope, type GlobeScope } from './map-views.ts';
import { earthMap, eachRow, faceMade, giveFaces, makeAFace, onStarsRead, opensAt, OUTSIDE, cleanPlaces, outwardMaps, rowOf, systemNow, wornMap, type OutRow, type SystemNow } from './globe-system-state.ts';
import type { Row } from '../globe3d/system-view.ts';
import { simOf } from '../world-model/world-settings.ts';
import type { GlobeGround, GlobeHand, GlobePoints, GlobeView } from '../globe3d/view.ts';
import type { View, Projector } from '../globe3d/camera.ts';
import type { Eclipse, EclipseKind } from '../globe3d/eclipses.ts';
import type { PathKind } from '../globe3d/paths.ts';
import type { FilmAt, ReadyFilm, Shot } from '../globe3d/system-films.ts';
import { MapRenderer } from '../render-engine/map-renderer.ts';
import { leaveOff, drawFlatMap, globeMapProblem, mapContentKey, newDrawer, ofMapOpen, playMoment, setMapPlanned, unplanned, type Drawer, type FlatMap, type MapPlanned } from './globe-map.ts';
import { flatToLonLat, pictureSize, holds, inBox, mapNext } from './globe-boxes.ts';
import { calendarNow } from './calendar-now.ts';
import { store } from './store.ts';
import { saveToExports } from './save-export.ts';
import { inventedNow, isInventedMap, openMayGlow, openSpec, openSystem, type InventedPictures } from './globe-planet.ts';
import { lightsBy, lightsSeenBy, litPlaces, refreshLights } from './globe-lights.ts';
import { lightsOf, PLAIN_LIGHTS } from '../domain/city-lights.ts';
import { hasGround } from './globe-paint.ts';
import type { TownLights } from '../globe3d/towns.ts';
import { realMoons } from './globe-bodies.ts';
import { askable, drawSkyNames, drawSystemOver, findMeeting, meetingWords, namesFace, skyHand, skyLayer, worldWords, writeNames, type Asked } from './globe-sky.ts';
import type { Meeting } from '../globe3d/bodies.ts';
import type { PlanetId } from '../globe3d/worlds.ts';
import { cloudHeight, cloudWidthAsked, ownClouds } from './globe-weather.ts';
import { bareMap, isEarthMap } from './globe-paint.ts';
import { systemHere } from './globe-system.ts';
import { ownSystemOn } from '../domain/own-system.ts';
import { periodDays } from '../space/own-system.ts';
import { spaceScene } from '../space/scene.ts';
import { placeOf } from '../space/space-view.ts';
import { photoFirst } from './globe-heat.ts';
import { borderPlayRuns } from './border-play.ts';
import { looksUnderWay } from './disaster-globe.ts';
import { planNow } from './plan/plan.ts';
import { planVideo, VideoFileEncoder } from '../presentation/video-encoder.ts';
import { videoSize, type VideoFormat, type VideoQuality } from '../export/video-codecs.ts';
import { MemoryFile } from '../export/memory-file.ts';
import { drawOutwardOn, drawSpaceOn, outwardReady, spaceReady, tryOutward } from './globe-space.ts';
import { skyHere, skyInQuiet, skyReady, skyUnder, skyWaits } from './globe-place-sky.ts';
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
  map: { problem: string | null; drawing: boolean; date: string; /** (D1212) It is drawn for the first time, and nothing of it lies on the globe yet. */ coming: boolean };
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
  scope: GlobeScope | null;
  far: boolean;
  reach: Reach;
  /**
   * (D1170) The solar system of the user's own that the globe shows its world in (null: a world alone): the system's map, its
   * worlds, the one the camera is at or flies to (OUTSIDE: the whole of it) and whether it is on its way, the one whose map is
   * open, and whether it has no star (its worlds are lit by one lent to them). (D1185) The maps further out that it is linked
   * to (`out`), the nearest first; the one the links lead on to that the globe cannot show (`then`); and which is before
   * the camera (`level`: OUTSIDE - 1 the first, and so on; null: the system itself).
   */
  system: { id: string; name: string; rows: Row[]; at: number; flying: boolean; home: number | null; lent: boolean; out: OutRow[]; then: { id: string; from: string; name: string } | null; level: number | null } | null;
  /**
   * (D1200) The world whose own look `settings` holds now (its rings, ground, clouds, air: WORLD_LOOK_KEYS), kept in the project with
   * its map: its name; whether it still wears the one look all worlds had on this computer; whether it has a map (else only rings
   * show on it). Null: the globe is at no world (a star, the whole system).
   */
  wears: { name: string; shared: boolean; bare: boolean } | null;
  /** (D1202) The look panel asked for from elsewhere (Find, the system's panel): the globe's page opens it, once. */
  lookAsked: boolean;
  /** (Map Studio, D4034) The city lights of the user's own planets: asked for from elsewhere (Find), as the look; being set now; its towns still being worked out. */
  lights: { asked: boolean; open: boolean; waits: boolean };
  /** (D1204) The ground: whether the next click chooses the place to stand at; the place last clicked, and where it is over the globe, until the camera moves (`moves`: GlobeView's count then). */
  ground: { asked: boolean; spot: { lon: number; lat: number; x: number; y: number; moves: number } | null };
}

const KEY = 'mapmaker.globe';

function kept(): { settings: unknown; view: unknown; meter: unknown; frameMeter?: unknown; looks: unknown; chosen?: unknown; places?: unknown } {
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
  map: { problem: null, drawing: false, date: '', coming: false },
  eclipse: null, eclipseNone: null,
  sky: { any: false, turned: null, asked: 'any', found: null, says: null },
  invented: { name: '', air: true, problem: null, waiting: null },
  looks: cleanLooks(first.looks),
  path: 'still',
  film: { running: false, done: 0, total: 0, started: 0, note: null },
  scope: null, far: false, reach: 'moon', system: null, wears: null, lookAsked: false, lights: { asked: false, open: false, waits: false },
  ground: { asked: false, spot: null },
};
wornBefore(worldLookOf(state.settings));
let keptView: unknown = first.view;
/** (D1013) How the globe is shown ("Shown as"), as chosen by map, on this computer; and as last chosen on any (openingLook). */
let chosen = cleanChosen(first.chosen), lastLook = state.settings.mapLook;
/** (D1170) The world last looked at in each solar system's own globe, on this computer. */
let places = cleanPlaces(first.places);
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

/** The settings the globe is drawn with: a solar system's worlds carry no map of the project over them (the photograph). */
const inSpace = (): boolean => state.scope === 'solar' || state.scope === 'system';
const drawn = (): GlobeSettings => (inSpace() && state.settings.mapLook !== 'photo' ? { ...state.settings, mapLook: 'photo' } : state.settings);

let saveTimer = 0;
function save(): void { window.clearTimeout(saveTimer); saveTimer = window.setTimeout(saveNow, 300); }
function saveNow(): void {
  window.clearTimeout(saveTimer);
  // (The time is not kept: each visit starts at the moment it is opened.)
  // (D1200: nor the look of the world shown, which is kept with its map; the one all worlds had before stays as it was.)
  // (D1204: nor that the camera stands on the ground: the globe opens again as it was before.)
  const { time: _t, speed: _s, ...settings } = { ...state.settings, ...lookBefore(), ...(held?.was.sizes && { sizes: held.was.sizes }) };
  try { localStorage.setItem(KEY, JSON.stringify({ settings: { ...settings, mapLook: lastLook }, view: view?.cameFrom ?? keptView, frameMeter: state.meter, looks: state.looks, chosen, places })); } catch { /* storage may be unavailable */ }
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
    // (D1244: at the world chosen in Orbits meanwhile.)
    const sys = systemNow(state.settings.sizes), id = sys ? chosenIn(sys) : undefined;
    if (id !== undefined && view.at !== null && view.at !== id) view.flyTo(id, true);
    // (D1256: what is selected on the globe, Properties shows.)
    else if (sys && id === undefined && sys.on.id === store.spaceId && typeof view.selected === 'number') choose(view.selected);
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
  keepTried(wearLooks);
  const sp = store.world?.get('map_space', store.spaceId);
  const scope = globeScope(sp);
  // (D438, D442: nothing beyond the planet unless the map is linked on, and then as far as its links lead; a solar
  // system's planet is in its system.)
  const reach: Reach = store.world ? globeReach(store.world, sp) : 'moon', far = reach !== 'moon';
  const changed = scope !== state.scope;
  if (changed || reach !== state.reach) set({ scope, far, reach });
  view?.setReach(reach);
  if (sp && scope !== 'solar') { if (scope !== 'system') lookAsOpened(); if (view) letOthersGo(view, scope === 'invented'); }
  // (D1254) The real planets are no map of the user's: the one the globe had before opens anew after them. (An own system seen from outside had its camera set as for a planet alone then, close before its star.)
  else if (view) { alone(view); openedFor = ''; }
  wearLooks();
  const world = scope === 'earth' ? 'earth' : scope === 'invented' || scope === 'system' ? 'invented' : state.settings.world === 'invented' ? 'earth' : state.settings.world;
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
  const here = `${store.projectId}|${store.spaceId}|`, sys = systemNow(state.settings.sizes);
  if (!sys) alone(v);
  if (openedFor !== here) {
    openedFor = here;
    forgetSpot(); forgetSky();
    ++mapJob;
    if (flat.base && !ofMapOpen(flat.base.key)) noMapOn(v);
    if (sys) goInto(v, sys);
    else if (own && !v.inventedShown().startsWith(here)) {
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
/**
 * (D1170) The globe goes to where a map of a solar system opens: to the planet whose map it is, else where that system's globe was
 * left. The worlds of the same system that are on the globe stay on it; one that is not yet is a plain ball, as above.
 */
function goInto(v: GlobeView, sys: SystemNow): void {
  if (state.settings.world !== 'invented') { set({ settings: { ...state.settings, world: 'invented' }, eclipse: null, eclipseNone: null }); v.set({ world: 'invented' }); }
  const same = v.at !== null && state.system?.id === sys.on.id, at = sys.home ?? chosenIn(sys) ?? (same ? v.at! : opensAt(sys, places[sys.on.id])), moved = v.at !== at;
  tellSystem(v, at, !same);
  const map = wornMap(sys, at), spec = map && !v.has(at) ? openSpec(map) : null;
  if (moved || spec) { ++inventedJob; broughtTo = null; }
  if (spec) {
    setInvented({ name: '', hot: false, clouds: false });
    v.of(at, () => v.awaits(spec));
    v.flyTo(at, true);
  }
  // (D1256: opened at a world, that one is selected, and Properties shows it.)
  if (!same && sys.home === null && at > OUTSIDE) choose(at);
}
/** (D1170) The globe shows a world alone again, in no system of the user's own. */
function alone(v: GlobeView): void {
  if (v.at === null && !state.system) return;
  if (v.at !== null) v.setOwnSystem(null);
  if (state.system) set({ system: null });
  wearLooks(v);
}

// ---------------------------------------------------------------- each world's own look (D1200)
/** The world whose look the panel shows and changes: the one the globe shows; in a system the one the camera is at (null: a star, or the whole system). */
function dressHere(): Dress | null {
  const sp = store.world?.get('map_space', store.spaceId), sys = state.system;
  if (sys) { const r = rowOf(sys.rows, sys.at); return r && dressOfRow(sys.id, r); }
  if (!sp || !state.scope || state.scope === 'system') return null;
  const real = state.scope === 'solar' ? state.settings.world : null;
  return dressOf(real ? { map: null, system: sp.id, body: real, name: GLOBE_WORLDS.find((w) => w.id === real)?.name ?? real, real: true } : { map: sp.id, name: sp.name });
}
/** What each world of a system wears now, by its body. */
const looksOf = (s: SystemNow): Map<number, WorldLook> => new Map(eachRow(s.rows).flatMap((r) => { const d = dressOfRow(s.on.id, r); return d ? [[r.id, asTried(d) as WorldLook] as const] : []; }));
/** Every world in its own look, as the project has it now and as it is being changed: on the globe, and in the panel that of the world the camera is at. */
function wearLooks(v = view): void {
  const d = dressHere(), look = d ? asTried(d) : PLAIN_LOOK, was = state.wears, sys = v && v.at !== null ? systemNow(state.settings.sizes) : null;
  const wears = d && { name: d.at.name, shared: d.shared, bare: d.at.body !== undefined && state.scope !== 'solar' };
  if (!sameLook(state.settings, look) || JSON.stringify(wears) !== JSON.stringify(was)) set({ settings: { ...state.settings, ...worldLookOf(look) }, wears });
  if (sys) v!.setLooks(looksOf(sys));
  else if (v && v.at === null && !sameLook(v.settings, look)) v.set(worldLookOf(look));
}
/** The world shown given its plain look back, one step of Undo. */
export function plainWorld(): void { setGlobe({ ...PLAIN_LOOK }); keepTried(wearLooks); }
/** (D1120, D1135) What stands round the world shown: (D1170) the solar system of the user's own it is in, whole, with the camera (`at`) at one of its worlds; the planet's own star system; or a real planet's own moons. */
function tellSystem(v: GlobeView, at?: number, anew = false): void {
  const sys = systemNow(state.settings.sizes);
  if (sys) {
    v.ringsFor = ringsFor;
    v.setOwnSystem(sys.told, { home: sys.home, other: anew, looks: looksOf(sys), at: at ?? (v.at === null ? sys.home ?? chosenIn(sys) ?? opensAt(sys, places[sys.on.id]) : undefined) });
    giveFaces(v, sys);
    skyHere(v, sys.outward);
    travelled(v, sys);
    return;
  }
  alone(v);
  skyHere(v, null);
  const world = state.settings.world, invented = world === 'invented' || state.scope === 'invented', now = invented ? openSystem() : world === 'earth' ? null : realMoons(world as PlanetId);
  // (What was found or turned to in another world's sky, or before its system was changed, goes with it.)
  const other = invented ? v.setSystem(now, openMayGlow()) : v.setSystem(now, false, world), any = !!now && !now.unnamed;
  if (other || any !== state.sky.any) forgetSky({ any, asked: 'any' });
}
/** (D1170) Where the camera is in the system, as the panel shows it; the world last looked at in it is kept. */
function travelled(v: GlobeView, sys: SystemNow): void {
  const at = v.at!, flying = v.flying, was = state.system, any = !!v.skyHome(), as = <T,>(a: T | undefined, b: T): T => (was?.id === sys.on.id && JSON.stringify(a) === JSON.stringify(b) ? a! : b);
  const next = { id: sys.on.id, name: sys.on.name, rows: as(was?.rows, sys.rows), at, flying, home: sys.home, lent: sys.lent, out: as(was?.out, sys.out), then: as(was?.then, sys.then), level: levelNow(v) };
  if (!was || (Object.keys(next) as Array<keyof typeof next>).some((k) => next[k] !== was[k])) set({ system: next });
  // (What was found or turned to in the sky of another world goes with that.)
  if (was?.id !== sys.on.id || was.at !== at || any !== state.sky.any) forgetSky({ any, asked: 'any' });
  if (!flying && at !== ringsFor && v.ringsFor !== null) v.ringsFor = ringsFor = null;
  if (places[sys.on.id] !== at) { const { [sys.on.id]: _before, ...others } = places; places = { ...others, [sys.on.id]: at }; save(); }
  if (was?.id !== sys.on.id || was.at !== at || !state.wears) wearLooks(v);
}
/** (D1185) Which map further out than the system is before the camera (null: none, the system itself). */
const levelNow = (v: GlobeView): number | null => { const i = v.levelAt() ?? -1; return i < 0 ? null : OUTSIDE - 1 - i; };
/** (D1170) The camera set out, came, or was stopped on its way: the pictures of the world it is at now are looked after, and at home the map's. */
function onTravel(): void {
  const v = view, sys = systemNow(state.settings.sizes);
  if (!v || !sys || v.at === null) return;
  const home = state.system?.home ?? null, away = state.system?.at !== v.at;
  travelled(v, sys);
  if (away) broughtTo = null;
  if (home !== null && !atHome()) { ++mapJob; ++detailJob; clearNames(); }
  void refreshInvented().then(() => { if (atHome()) void refreshMap(); });
}
/** (D1170) Whether the globe shows the planet of the map open: always, but where the camera is at another world of its system, or on its way. */
const atHome = (): boolean => !state.system || (!!view && state.system.home !== null && view.at === state.system.home && !view.flying && state.system.level === null);
/** (D1170) Whether what the globe shows is a place on the map open (not so the globe of a solar system's map). */
export const globeOnMap = (): boolean => !inSpace() && atHome();
/** (D1170) To a world of the system (or OUTSIDE: to see the whole of it): the camera flies there. (D1244) On the system's own map it is chosen in Properties too, as by a click in Orbits. */
export function flyToWorld(id: number): void { view?.flyTo(id); choose(id); }

// (D1244) The world the globe is at and the one Properties shows are one. Before, each went its own way: at Tirra Properties
// still told of the star chosen last; nothing on the globe let go of that (and only then can a star or a planet be added);
// and "Turn the view around it" did nothing there.
/** The world chosen in Properties, of the system whose own map is open. */
const chosenIn = (sys: SystemNow): number | undefined => (sys.on.id === store.spaceId && store.selection?.kind === 'star' ? rowOf(sys.rows, store.selection.id)?.id : undefined);
/** A world chosen there, or (OUTSIDE) let go; anything else that is chosen stays. */
function choose(id: number): void {
  const was = store.selection;
  if (state.system?.id !== store.spaceId || (was && was.kind !== 'star')) return;
  if (id > OUTSIDE ? was?.id !== id : was) store.set({ selection: id > OUTSIDE ? { kind: 'star', id } : null });
}
/**
 * (D1256) What Properties shows is what is selected on the globe, whoever chose it: another world chosen there, in a list or by Find is
 * flown to; let go there (Esc), it is let go here, and the camera is free where it is.
 */
let chosenLast: { map: string; id: number | null } | null = null;
function followChoice(): void {
  const sys = view && view.at !== null && state.system?.id === store.spaceId ? systemNow(state.settings.sizes) : null;
  if (!sys) { chosenLast = null; return; }
  const was = chosenLast, id = chosenIn(sys) ?? null;
  // (An event or a country chosen is no world let go.)
  if (id === null && store.selection) return;
  chosenLast = { map: store.spaceId, id };
  if (!was || was.map !== store.spaceId || was.id === id) return;
  if (id === null) { if (typeof view!.selected === 'number' && view!.selected > OUTSIDE) view!.select(null); }
  else if (view!.selected !== id) view!.flyTo(id);
}
/** What brings the system's own map to the world chosen ("Turn the view around it", Find) brings its globe there. */
let aimed: { map: string; target: unknown } | null = null;
function followAim(): void {
  const was = aimed, target = store.camera.target;
  aimed = { map: store.spaceId, target };
  if (!host || !view || !target || !was || was.target === target || was.map !== store.spaceId || state.system?.id !== store.spaceId) return;
  const sys = systemNow(state.settings.sizes), id = sys ? chosenIn(sys) : undefined, st = id === undefined ? undefined : spaceScene(store.seenSpace(sys!.on), store.time).cat?.byId.get(id);
  if (st && placeOf(st).every((x, i) => Math.abs(x - target[i]) < 1e-6) && !(view.selected === id && view.flying)) flyToWorld(id!);
}
/** (D1170) The map of a world of the system opened, as any map is. */
export function openItsMap(id: number): void { const map = rowOf(state.system?.rows ?? [], id)?.map; if (map && store.world?.get('map_space', map)) store.openMap(map); }

/** (D1187) The solar system of the user's own that a map of the real Earth is a planet of (null: none). The Earth's own globe keeps the real sky and the real way out; that system's shows the Earth among its worlds. */
export function earthsSystem(): { id: string; name: string; home: number } | null {
  const w = store.world, space = w?.get('map_space', store.spaceId), here = w && isEarthMap(space) ? systemHere(w, space) : null;
  return here && here.home !== null ? { id: here.on.id, name: here.on.name, home: here.home } : null;
}
/** (D1187) ...opened on the globe, at the Earth. */
export function goToEarthsSystem(): void {
  const to = earthsSystem();
  if (!to) return;
  places = { ...places, [to.id]: to.home };
  store.openMap(to.id);
  store.chooseView('globe');
}

/** (D1202) The globe opened with its look beside it, of the map open; or of a world (`body`) of a solar system of the user's own (`system`, its map): the camera goes there; (D1208) for `rings`, all it can wear, to where they will be seen whole. */
export function openGlobeLook(system?: string, body?: number, rings = false): void {
  set({ lookAsked: true });
  ringsFor = rings && body !== undefined ? body : null;
  if (view) view.ringsFor = ringsFor;
  const there = !!host && !!view && state.system?.id === system;
  if (system !== undefined && body !== undefined) {
    if (there) flyToWorld(body); else places = { ...places, [system]: body };
    if (store.spaceId !== system && !there) store.openMap(system);
  }
  if (store.viewNow() !== 'globe') store.chooseView('globe');
}
export const lookOpened = (): void => set({ lookAsked: false });
/** (Map Studio, D4034) The globe opened with the city lights of its planet beside it. */
export function openCityLights(): void {
  set({ lights: { ...state.lights, asked: true } });
  if (store.viewNow() !== 'globe') store.chooseView('globe');
}
export const cityLightsOpened = (): void => set({ lights: { ...state.lights, asked: false } });
let ringsFor: number | null = null;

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
export const globeViewNow = (): unknown => {
  if (!host || !view) return keptView;
  // (D1170) In a solar system, which of its worlds it is a view of (D1191: told from; on a way out that is not where it goes), and whether that is the map open's.
  const world = view.toldFrom, moment = ofMoment(state.sky.found?.m.time ?? state.eclipse?.time);
  return state.system && world !== null ? { ...view.view, ...moment, of: { system: state.system.id, world, home: world === state.system.home } } : { ...view.view, ...moment };
};
/** (D1253) The view of an eclipse or passage gone to is one of that moment, and is kept with it: at another the camera would look where nothing stands any more. */
const ofMoment = (time: number | undefined): { time?: number } => (time !== undefined && Math.abs(state.settings.time - time) < DAY_MS / 2 ? { time: state.settings.time } : {});
/** (D1170) What the globe looks at in a solar system, by name: another world than the map open's own, or the whole system (null: the map's own world, or no system); (D1185) or the map further out that is seen. */
export const globeLooksAt = (): string | null => (!host || !view || !state.system || atHome() ? null : (state.system.out.find((o) => o.id === state.system!.level) ?? rowOf(state.system.rows, state.system.at))?.name ?? state.system.name);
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
    if (view === v && A.soundView(at)) {
      const { of, time, ...cam } = at as View & { of?: { system?: unknown; world?: unknown }; time?: unknown }, sys = state.system, to = of ? of.world : sys?.home ?? null;
      // (D1170) At the world of the system it was made at; not where that is no longer there.
      if (sys && to !== v.at) { if (typeof to !== 'number' || (of && of.system !== sys.id) || !v.flyTo(to, true)) return; }
      else if (!sys && of && !(of as { home?: unknown }).home) return;
      if (typeof time === 'number' && Number.isFinite(time)) { clockSet = true; setGlobe({ time, speed: 0 }); }
      broughtTo = 'saved'; v.goTo(cam as View, true);
      return;
    }
  }
  // (planets-12) Over the place the flat map showed in every look, the Sun's too (before, a look the Sun lights opened
  // where it was left, which was often wherever the Sun stood, over open sea).
  if (!o || !v || !state.ready || inSpace()) return;
  const A = await loadApi();
  if (view !== v) return;
  if (state.system && state.system.home !== null && !atHome()) v.flyTo(state.system.home, true);
  const alt = Math.max(600, Math.min(16500, 16500 / Math.pow(2, Math.max(0, o.zoom - 0.5))));
  broughtTo = alt < 16500 ? 'map' : null;
  v.goTo(A.overPlace(o.lon, o.lat, alt, 0, -90), true);
  hourOfLook();
  // (D447, D1011) An own planet opened the first time, or in a look its star lights: whole and by day, where it does not stay.
  if (state.settings.world === 'invented' && !(v.inventedShown() && lampLit(state.settings.mapLook)) && !staysThere(v)) v.goToPreset('photo', true);
}

// (D671) Where places are on the globe as it stands, for what the page lays over it (the plan's words and arrows): only
// worked out while somebody asks, and said only as it changes. Null: no globe yet, or so far out that no place is seen.
export interface GlobeSeen { at: Projector; W: number; H: number; /** Its pixels to one of the page's. */ k: number }
let seenNow: GlobeSeen | null = null;
/** (Map Studio, D4034) ...and of the planet whose city lights are being set: in a system of the user's own it need not be the one whose map is open. */
let seenLit: GlobeSeen | null = null;
const seeing = new Set<() => void>();
function see(at: Projector, W: number, H: number, far: FarCamera): void {
  const k = Math.min(window.devicePixelRatio || 1, 2), here = tooFar(far) ? null : { at, W, H, k }, next = here && atHome() ? here : null, lit = day ? here : null;
  const same = (a: GlobeSeen | null, b: GlobeSeen | null) => a?.at.key === b?.at.key && a?.k === b?.k;
  if (same(next, seenNow) && same(lit, seenLit)) return;
  seenNow = next; seenLit = lit;
  for (const f of seeing) f();
}
const hearSeen = (f: () => void) => { seeing.add(f); return () => { seeing.delete(f); }; }, deaf = () => () => undefined;
const seenHere = () => seenNow, unseen = () => null, litHere = () => seenLit;
/** (D676) The same without drawing anything again for it: how it is seen now, and a word whenever that changes. */
export const globeSeenNow = (): GlobeSeen | null => { if (view && state.ready) see(...view.projectorNow(), view.farCamera()); return seenNow; };
export const hearGlobe = hearSeen;
export const lightsSeenNow = (): GlobeSeen | null => { globeSeenNow(); return seenLit; };
export const useLightsSeen = (): GlobeSeen | null => useSyncExternalStore(hearSeen, litHere);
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
  keepTried(wearLooks);
  forgetSpot();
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
      onStats: (s) => { set({ stats: s }); offGround(s); },
      onProgress: (p) => set({ progress: p }),
      onViewChange: (v: View) => { keptView = v; save(); void refreshDetail(mapJob); if (day && !state.settings.speed) nightHere(); },
      onFrame: (at, W, H, far) => { if (state.ground.spot && view && view.moves !== state.ground.spot.moves) forgetSpot(); if (view && state.system && levelNow(view) !== state.system.level) set({ system: { ...state.system, level: levelNow(view) } }); drawSpace(far, W, H); drawNames(at, W, H, far); skyNames(W, H, far); if (seeing.size) see(at, W, H, far); },
      onTimeChange: (t) => set({ settings: { ...state.settings, time: t } }),
      onSpeedChange: (speed) => setGlobe({ speed }),
      onPathChange: (path) => set({ path }),
      onTravel,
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
        letDrawersGo(); tried.clear();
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
    view.grounds = grounds;
    openedFor = '';
    letOthersGo(view, state.scope === 'invented');
    // (For the app's tests, as window.__mapmaker is: the globe itself, to read.)
    (window as unknown as { __globe?: GlobeView }).__globe = view;
    (window as unknown as { __globeMap?: typeof globeMapInfo }).__globeMap = globeMapInfo;
    (window as unknown as { __globeFilm?: typeof makeFilm }).__globeFilm = makeFilm;
    (window as unknown as { __globeSky?: typeof skyUnder }).__globeSky = skyUnder;
    (window as unknown as { __globeQuiet?: () => string }).__globeQuiet = () => quiet;
    set({ settings: { ...state.settings, time: view.settings.time } });
    // (D448) Far out, the Space maps are drawn over the globe, on a canvas of their own that lets the pointer through.
    space ??= Object.assign(document.createElement('canvas'), { className: 'globe-space' });
    space.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';
    space.dataset.testid = 'globe-space';
    // (D1254: only where the maps of what is far out lie over the globe. While a galaxy's picture is painted, in quiet moments, it tells some fifty times how far it
    // has come: near a world the picture at rest went soft and sharp again at each, with nothing of the galaxy in it.)
    galaxyWatch ??= onGalaxyPictures(() => { if (space?.dataset.on === '1') view?.redraw(); });
    // (D1185: the nearby stars read, the system stands among them.)
    onStarsRead(() => { if (view && host) tellSystem(view); });
    // (The map's names are drawn over the globe, on a canvas of their own that lets the pointer through.)
    names ??= Object.assign(document.createElement('canvas'), { className: 'globe-names' });
    names.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    names.dataset.testid = 'globe-names';
    layOver(host);
    // (D1256: the names of the worlds and the empty sky are the globe's own, whatever stands round it.)
    view.worlds = skyHand(() => view, (id) => { if (state.system) flyToWorld(id); else { forgetSky(); view?.selectInSky(id); } },
      () => { if (!view || view.selected === (state.system ? view.at : 'own')) return; if (state.system) { view.select(view.at); choose(view.at!); } else view.select('own'); },
      () => { view?.select(null); choose(OUTSIDE); });
    await view.load();
    set({ ready: true, progress: null });
    void goOver();
    void refreshInvented().then(() => refreshMap());
    // (D447) The invented planet's pictures follow the project: its relief and ground arrive while the studio is open.
    dateWatch ??= store.subscribeLive(() => { followAim(); followMap(); lightsFollow(); });
    storeWatch ??= store.subscribe(() => {
      if (host) { wearLooks(); followChoice(); }
      window.clearTimeout(storeTimer);
      // (D1170: sooner where a flight comes to a planet whose land is being made.)
      storeTimer = window.setTimeout(() => { if (host && state.settings.world === 'invented') void refreshInvented().then((changed) => { if (changed) void refreshMap(); }); }, state.system && state.invented.waiting ? 60 : 400);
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
  // (D1204: up from the ground first.)
  if (kind !== 'still' && view.stands) view.leaveGround(true);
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
export function setGlobe(change: Partial<GlobeSettings>): void {
  // (D1200) What of it is the look of the world shown is that world's own, kept in the project with its map.
  const own = Object.fromEntries(Object.entries(change).filter(([k]) => (WORLD_LOOK_KEYS as readonly string[]).includes(k))) as Partial<WorldLook>, patch = Object.fromEntries(Object.entries(change).filter(([k]) => !(k in own))) as Partial<GlobeSettings>;
  if (Object.keys(own).length) { const d = dressHere(); if (d) { tryLook(d, own, wearLooks); wearLooks(); } }
  if (!Object.keys(patch).length) return;
  const look = state.settings.mapLook, speed = Math.abs(state.settings.speed), world = state.settings.world;
  if (patch.speed) clockSet = true;
  set({ settings: { ...state.settings, ...patch } });
  if (patch.world !== undefined && patch.world !== world) { keepTried(wearLooks); wearLooks(); }
  // (D1013) A way to be shown chosen on this map is kept for it, the newest last; and is where the other maps start.
  if (patch.mapLook !== undefined && !inSpace()) {
    const { [store.spaceId]: _before, ...others } = chosen;
    chosen = cleanChosen({ ...others, [store.spaceId]: patch.mapLook });
    lastLook = patch.mapLook;
    saveNow();
  }
  // (A solar system's planet is shown as photographed whatever look the planet maps have.)
  const { mapLook: _look, ...rest } = patch;
  view?.set(inSpace() ? rest : patch);
  if (patch.sizes !== undefined && view && state.system) tellSystem(view);
  if (patch.world !== undefined && patch.world !== world && view) tellSystem(view);
  save();
  if (patch.world !== undefined && patch.world !== world) {
    // (D447) Another world: seen whole, at once; the eclipse noted was the Earth's.
    broughtTo = null;
    view?.goToPreset('photo', true);
    set({ eclipse: null, eclipseNone: null });
    forgetSky();
    void refreshInvented().then(() => refreshMap());
  } else if (patch.mapLook !== undefined && patch.mapLook !== look) { hourOfLook(); void refreshMap(); }
  // (D1257: something of the map left off, or shown again.)
  else if (SHOWN_KEYS.some((k) => patch[k] !== undefined)) void refreshMap();
  // (The clock slowed: the sharper picture it waited for.)
  else if (patch.speed !== undefined && speed > CLOCK_SEEN && Math.abs(patch.speed) <= CLOCK_SEEN) void refreshDetail(mapJob);
}

/** (D447) The invented planet's look now, kept by a name (one of the same name is replaced). */
export function keepLook(name: string): void {
  const n = name.trim().slice(0, 40);
  if (!n) return;
  const looks = cleanLooks([{ name: n, look: worldLookOf(state.settings) }, ...state.looks.filter((l) => l.name !== n)]);
  set({ looks });
  save();
}
/** (D447) A kept look shown again: worn by the world shown. (One kept before D1207 sets the light and the camera too, as it did.) */
export function showLook(name: string): void {
  const l = state.looks.find((x) => x.name === name);
  if (l) { setGlobe({ ...l.look }); keepTried(wearLooks); }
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
/** (D1205) How much larger the disasters' signs and words are on it, so that they are as large as on the flat map with the whole globe in view (they are part of the picture: at the size of its lines they were specks there). */
const SIGNS_FROM_FAR = 2;

function setMap(patch: Partial<GlobeUi['map']>): void { set({ map: { ...state.map, ...(patch.drawing === false ? { coming: false } : {}), ...patch } }); }

/** (D447) Whether the world shown carries the project's map: the Earth, or the invented planet (the other planets have none). */
const mapOnWorld = (): boolean => (state.settings.world === 'earth' || state.settings.world === 'invented') && atHome();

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
  if (systemNow(state.settings.sizes)) return refreshWorld(v);
  const now = inventedNow();
  tellSystem(v);
  if (!now.ready) {
    setInvented({ problem: now.problem, waiting: now.waiting, ...(now.problem ? { name: '' } : {}) });
    if (now.problem) v.setInvented(null);
    return false;
  }
  if (v.inventedShown() === now.key) { setInvented({ name: now.name, ...v.inventedHas(), problem: null, waiting: null }); lightTowns(); return false; }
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
  heatComing = soon !== 'late' ? null : heat.then((h) => { if (job === inventedJob && view === v && v.inventedShown() === now.key) { v.setHeat(h); setInvented(v.inventedHas()); } });
  // (D1060) Its weather for its clouds, when it comes (its model's results are there already, as a rule).
  v.expectWeather();
  weatherComing = now.weather().then((w) => { if (job === inventedJob && view === v && v.inventedShown() === now.key) { v.setWeather(w?.spec ?? null, w?.key); setInvented({ clouds: !!w }); } }).catch((e) => { console.error(e); if (view === v) v.setWeather(null); });
  setInvented({ name: now.name, air: p.spec.pressureBar > 0.0005, hot: soon !== 'late' && !!soon, problem: null, waiting: null });
  lightTowns(p);
  return true;
}

/**
 * (D1170) The same in a solar system: the pictures of the world the camera is at, or flies to, from its own map, whichever map is
 * open. A world seen for the first time is the ball it is from afar until all of it has come: its ground, its heat, its
 * weather's first clouds; it comes over the ball then (the view: `came`). The worlds left keep theirs, as many as the globe keeps.
 */
async function refreshWorld(v: GlobeView): Promise<boolean> {
  tellSystem(v);
  const sys = systemNow(state.settings.sizes)!, id = v.at!, map = wornMap(sys, id);
  if (map === null) {
    ++inventedJob;
    setInvented({ name: rowOf(sys.rows, id)?.name ?? sys.on.name, air: false, hot: false, clouds: false, problem: null, waiting: null });
    awaitFaces();
    return false;
  }
  // (D1187) A map of the real Earth: the globe's own pictures of it (brought when first wanted, D1222).
  if (earthMap(map)) {
    ++inventedJob;
    v.layEarth(id);
    setInvented({ name: rowOf(sys.rows, id)!.name, air: true, hot: false, clouds: true, problem: null, waiting: null });
    awaitFaces();
    return false;
  }
  const name = rowOf(sys.rows, id)!.name, now = inventedNow(map), say = (waiting: string) => `${name}: ${waiting[0].toLowerCase()}${waiting.slice(1)}`;
  if (!now.ready) { setInvented({ name: now.problem ? '' : name, problem: now.problem, waiting: now.waiting && say(now.waiting) }); return false; }
  const shown = v.has(id) ? v.of(id, () => v.inventedShown()) : '', key = now.key, still = () => job === inventedJob && view === v && v.at === id && systemNow(state.settings.sizes)?.on.id === sys.on.id;
  // (A quick planet's colours by its climate come a moment after the first ones: a world not seen yet waits for them; one that is seen keeps its own where they were thrown out meanwhile, other worlds' having taken their place.)
  // (D1241: what of its look a world has is said again where it is come back to: a star or a moon had been said to have none of it, and "Globe look" was without clouds and air.)
  const own = now.last, has = () => v.of(id, () => v.inventedHas());
  if (!own) {
    if (shown && sameGround(shown, key)) { setInvented({ name: now.name, ...has(), problem: null, waiting: null }); return false; }
    if (!shown && !v.of(id, () => v.isSeen())) { const t = performance.now(); if (firstColours?.key !== key) firstColours = { key, at: t }; if (t - firstColours.at < COLOURS_WAIT) { setInvented({ name, problem: null, waiting: say('Its colours are being made…') }); window.clearTimeout(colourTimer); colourTimer = window.setTimeout(() => void refreshInvented(), 250); return false; } }
  }
  if (shown === key) { setInvented({ name: now.name, ...has(), problem: null, waiting: null }); lightTowns(); awaitFaces(); return false; }
  const job = ++inventedJob;
  setInvented({ name: now.name, problem: null, waiting: say('Laying its pictures on the globe…') });
  await new Promise((r) => setTimeout(r, 16));
  if (!still()) return false;
  const heat = now.heat().catch((e) => { console.error(e); return null; }), weather = now.weather().catch((e) => { console.error(e); return null; });
  if (openMayGlow(map)) v.expectHeat();
  const p = await now.make();
  if (!still()) return false;
  v.of(id, () => { if (!shown && openMayGlow(map)) v.setHeat('waiting'); v.expectWeather(); });
  if (!(await v.layInvented(id, p)) || !still()) return false;
  const later = <T,>(f: () => T): T | null => (view === v && v.has(id) && v.of(id, () => v.inventedShown()) === key ? v.of(id, f) : null);
  const told = () => { if (view === v && v.at === id && v.has(id)) setInvented(has()); };
  heatComing = heat.then((h) => { later(() => { v.setHeat(h); }); told(); });
  weatherComing = weather.then((w) => v.layWeather(id, key, w?.spec ?? null, w?.key).then(told));
  setInvented({ name: now.name, air: p.spec.pressureBar > 0.0005, hot: false, problem: null, waiting: null });
  lightTowns(p);
  await Promise.all([heatComing, weatherComing]);
  await faceMade(v, map, p);
  awaitFaces();
  return true;
}
/** (Map Studio, D4033) The planet of the user's own that the camera is at, whose cities shine by night: its map, its radius (km), its body in its system; null: there is none, or none that has ground. */
function lightsPlanet(): { map: string; km: number; body: number | null } | null {
  const v = view, sys = systemNow(state.settings.sizes), body = sys && v ? v.at : null, map = sys ? (body === null ? null : wornMap(sys, body)) : store.spaceId;
  const space = map ? store.world?.get('map_space', map) : null;
  return !v || !state.ready || state.settings.world !== 'invented' || !space || !isInventedMap(space) || !hasGround(space) ? null : { map: space.id, km: (space.radius_m ?? 6371008.8) / 1000, body };
}
/** ...its lights brought up to date with the project: its cities at the date shown, the people painted on it (`made`: its pictures, where just made). */
function lightTowns(made: InventedPictures | null = null): void {
  const v = view, p = lightsPlanet(), now = p && inventedNow(p.map);
  if (v && !p && state.ready && state.settings.world === 'invented') v.noTowns();
  if (!v || !p || !now?.ready) return;
  const { map, body } = p, shows = () => view === v && (body === null ? v.inventedShown() : v.has(body) ? v.of(body, () => v.inventedShown()) : '') === now.key;
  if (shows()) void refreshLights({ map, now, made, has: shows, tell: lightsBy(v, body), open: state.lights.open, waits: (on) => { if (on !== state.lights.waits) set({ lights: { ...state.lights, waits: on } }); } }).catch((e) => console.error(e));
}
/** ...a moment after the date shown has moved. */
let lightsTimer = 0;
function lightsFollow(): void { window.clearTimeout(lightsTimer); if (host && state.settings.world === 'invented') lightsTimer = window.setTimeout(() => lightTowns(), 200); }

// (Map Studio, D4034) The city lights being set: while their sheet is open, the globe shows the planet's night, in a look its star
// lights, its land faintly seen; the night goes with the camera. Closed again, the hour and the look are as they were before,
// where nothing of the lights was changed; else the night stays in view, to see them.
/** The planet whose lights can be set here, and the way to them on the card (null: none is before the camera). */
export function lightsHere(): { map: string; km: number; tell: (f: (t: TownLights) => void) => void } | null {
  const v = view, p = lightsPlanet();
  return v && p && { map: p.map, km: p.km, tell: lightsBy(v, p.body) };
}
const EARTH_KM = 6371;
let lightsFrame = 0;
lightsSeenBy(() => { window.cancelAnimationFrame(lightsFrame); lightsFrame = window.requestAnimationFrame(() => lightTowns()); });
let day: { map: string; time: number; speed: number; mapLook: GlobeSettings['mapLook'] | null; set: number; lights: string } | null = null;
const lightsKept = (map: string): string => JSON.stringify(lightsOf(store.world?.get('map_space', map)));
/** The clock set to an hour when it is night under the camera, where it is not. */
function nightHere(): void {
  if (!view || !day) return;
  const at = view.hourFor(Math.floor(state.settings.time / DAY_MS) * DAY_MS, true);
  if (at !== null) { setGlobe({ time: at }); day.set = at; }
}
/** Seen from far out, with none of its lights before the camera (one at the very rim is none): the planet is turned to the greatest of them, at its night. Close in, where the user is at work on a place, the camera stays. */
function towardsLights(map: string): boolean {
  const v = view!, space = store.world?.get('map_space', map), up = Math.hypot(...v.view.pos) - EARTH_KM;
  if (!space || up < 0.7 * EARTH_KM) return false;
  const places = litPlaces(space), [at, W, H] = v.projectorNow();
  if (places.some((p) => { const q = at(p.lon, p.lat); return !!q && q[2] > 0.35 && q[0] > 0.05 * W && q[0] < 0.95 * W && q[1] > 0.05 * H && q[1] < 0.95 * H; })) return false;
  const to = v.nightOver(places);
  if (!to) return false;
  if (to.time !== null) { setGlobe({ time: to.time }); day!.set = to.time; }
  void loadApi().then((A) => { if (view === v) v.goTo(A.overPlace(to.lon, to.lat, up, 0, -90)); });
  return true;
}
export function setLighting(on: boolean): void {
  const p = on ? lightsPlanet() : null;
  if (on && p && view && !day) {
    const { time, speed, mapLook } = state.settings, lamp = !inSpace() && lampLit(mapLook);
    if (view.stands) view.leaveGround(true);
    day = { map: p.map, time, speed, mapLook: lamp ? mapLook : null, set: time, lights: lightsKept(p.map) };
    if (speed) setGlobe({ speed: 0 });
    if (lamp) forNow({ mapLook: 'photo' });
    // (Where it never is night, a world that always turns the same side to its star: round to its night side.)
    if (!towardsLights(p.map)) { nightHere(); if (view.sunHigh() > -8) view.goToPreset('night'); }
    set({ lights: { ...state.lights, open: true } });
    lightTowns();
  } else if (!on && day) {
    const was = day, same = was.map === store.spaceId || !!state.system;
    day = null;
    view?.seeNightLand(0);
    set({ lights: { ...state.lights, open: false, waits: false } });
    if (!same || lightsKept(was.map) !== was.lights) return;
    if (was.mapLook && was.map === store.spaceId && state.settings.mapLook === 'photo') forNow({ mapLook: was.mapLook });
    if (state.settings.time === was.set && !state.settings.speed) setGlobe({ time: was.time, speed: was.speed });
  }
}
/** (While something is painted, and before anything shines, the land is seen by night whatever is kept of it: else one paints in the dark.) */
export function seeLandByNight(on: boolean): void { view?.seeNightLand(on ? PLAIN_LIGHTS.land : 0); }
/** The night side with its lights: over the greatest of them that has its night now, else over the greatest, at its night. */
export function goToLights(): void {
  const p = lightsPlanet(), space = p && store.world?.get('map_space', p.map);
  if (!view || !space) return;
  const v = view, to = v.nightOver(litPlaces(space));
  if (!inSpace() && lampLit(state.settings.mapLook)) setGlobe({ mapLook: 'photo' });
  if (!to) { v.goToPreset('night'); return; }
  if (to.time !== null) setGlobeTime(to.time);
  void loadApi().then((A) => { if (view === v) v.goTo(A.overPlace(to.lon, to.lat, 5200, 0, -90)); });
}

/** A quick planet's first colours, and since when they are there (its climate's are on their way, for so long at most, ms). */
let firstColours: { key: string; at: number } | null = null, colourTimer = 0;
const COLOURS_WAIT = 6000;
/** Whether two states of a planet's pictures differ in their colours' maker alone. */
const sameGround = (a: string, b: string): boolean => { const parts = (k: string) => k.split('|').filter((_, i) => i !== 3).join('|'); return a.includes('|quick-cover:') && parts(a) === parts(b); };

/** (D1170) The faces of the system's worlds that no one knows yet are made one after the other, while the globe stands still and nothing else is in the making. */
let faceTimer = 0;
function awaitFaces(after = 1500): void {
  window.clearTimeout(faceTimer);
  if (!state.system) return;
  quiet = 'to do';
  const free = () => !!view && !!host && !!state.system && view.resting && !view.flying && !state.invented.waiting && !state.film.running && !state.saving && !document.hidden;
  faceTimer = window.setTimeout(() => {
    const v = view, sys = systemNow(state.settings.sizes);
    if (!v || !sys || !host) return;
    if (!free() || performance.now() - (v.movedAt ?? 0) < 2000) { awaitFaces(); return; }
    // (D1191: first the maps further out are drawn once unseen, one at a time.)
    if (tryNext(v)) { awaitFaces(400); return; }
    // (D1186: then the sky of the system's own place, by workers beside the page.)
    if (skyInQuiet()) { awaitFaces(); return; }
    // (D1185: when all are made, the galaxy the system is in is painted and kept, before anyone flies out to it.)
    void makeAFace(v, sys, free).then((more) => { if (more) awaitFaces(); else if (free()) void outwardReady(outwardMaps(state.settings.sizes)).then(() => { if (view === v && free()) while (tryNext(v)); quiet = 'done'; }); });
  }, after);
}
/** Whether what is made in quiet moments round a system is all there (for the tests: `__globeQuiet`). */
let quiet: 'to do' | 'done' = 'to do';
/** (D1191) The maps further out that have been drawn once (globe-space.ts `tryOutward`). True when one was drawn now. */
const tried = new Set<string>();
function tryNext(v: GlobeView): boolean {
  const out = state.system?.out ?? [];
  if (out.every((m) => tried.has(m.map))) return false;
  const maps = outwardMaps(state.settings.sizes), i = out.findIndex((m, k) => !tried.has(m.map) && !!maps[k] && tryOutward(v.farCamera(), v.canvas.width, v.canvas.height, maps[k], k));
  if (i >= 0) tried.add(out[i].map);
  return i >= 0;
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
  leaveOff(state.settings);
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
  setMap({ problem, date: problem ? '' : mapDate(), ...(problem ? { drawing: false } : {}) });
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
        setMap({ drawing: true, coming: !was || !ofMapOpen(was.key) });
        // (A moment for the panel to say so before the drawing holds the page.)
        await new Promise((r) => setTimeout(r, 30));
        if (job !== mapJob) return;
      }
      const [W] = v.shownSize();
      // (D1012: by the drawer of a picture that is let go; the other side's keeps its names in its own.)
      const by = [was?.by, flat.turned?.by].find((d) => d && d !== other?.by) ?? newDrawer();
      // (D1212: one that could not be drawn is not said to be on its way for ever.)
      try { m = await drawFlatMap(kind, [-180, -90, 180, 90], true, BASE_PER_RAD, W / 1920, 9e6, by, () => job === mapJob, SIGNS_FROM_FAR); } finally { if (!m && job === mapJob) setMap({ drawing: false }); }
      if (job !== mapJob || view !== v || !m) return;
    }
    flat.turned = other;
    flat.base = { ...m, key };
    const bmp = await createImageBitmap(m.picture);
    await v.setMapPicture('base', bmp, key, kind);
    if (job !== mapJob) return;
    if (state.map.coming) setMap({ coming: false });
  }
  await refreshDetail(job);
  if (job === mapJob) setMap({ drawing: false });
  v.invalidate();
}

/** Whether the whole world's picture is not sharp enough for what is in view (the sharper one is wanted). */
const closeIn = (v: GlobeView): boolean => { const fp = v.footprintNow(); return !!fp && fp.perRad > sharpEnough(flat.base); };
/** Up to how sharp a view the whole world's picture serves (pixels a radian). (D1205: with disasters' signs on it not so close, or they would stand there twice their size.) */
const sharpEnough = (base: FlatMap | null): number => BASE_PER_RAD * (base?.signs ? 0.75 : 1.3);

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
  if (need <= sharpEnough(base)) {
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
  const sharp = Math.max(need, base.perRad), size = pictureSize([west, south, east, north], round, sharp, most);
  // (Lines and names as wide and as large where the ground is nearest as on a flat map of the globe's size, D127.)
  const unit = (W / 1920) * (size.perRad / need);
  if (!quick) {
    setMap({ drawing: true });
    await new Promise((r) => setTimeout(r, 30));
    if (!free()) { if (job === mapJob && dj === detailJob) setMap({ drawing: false }); return; }
  }
  const m = await drawFlatMap(kind, [west, south, east, north], round, sharp, unit, most, viewDrawer ??= newDrawer());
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
  if (!(s.names || s.cities) || !kind || state.map.problem || !mapOnWorld()) return 0;
  const b = flat.base, d = flat.detail;
  if (!b) return 0;
  const unit = W / 1920;
  const sources: Parameters<MapRenderer['drawTextsOnSphere']>[1] = [];
  if (d) sources.push({ from: d.renderer, toLonLat: (x, y) => flatToLonLat(d, x, y), k: unit / d.unit });
  sources.push({ from: b.renderer, toLonLat: (x, y) => flatToLonLat(b, x, y), k: unit / b.unit, keep: d ? (lon, lat) => !inBox(d, lon, lat) : undefined });
  return b.renderer.drawTextsOnSphere(ctx, sources, (lon, lat) => at(lon, lat), unit, { labels: s.names, cities: s.cities, pale: paleNames(s.mapLook), on: at.on, keepOut });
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
  // (D1170: not round a solar system of the user's own: that is what is out there, (D1185) and the maps the user linked it to.)
  if (state.system && !far.shares?.some((x) => x >= 0.004)) { if (c.style.display !== 'none') { c.style.display = 'none'; c.dataset.on = '0'; } return; }
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const on = farOutOn(ctx, far, W, H, () => view?.redraw());
  c.style.display = on ? '' : 'none';
  c.dataset.on = on ? '1' : '0';
}

/** What is far out over a picture of the globe: the real sky's maps, or (D1185) in a solar system of the user's own those it is linked to. */
const farOutOn = (ctx: CanvasRenderingContext2D, far: FarCamera, W: number, H: number, onLoad?: () => void): boolean =>
  (state.system ? !!far.shares && drawOutwardOn(ctx, far, W, H, outwardMaps(state.settings.sizes), onLoad) : drawSpaceOn(ctx, far, W, H, onLoad));

/** (D448) Past the Moon the world is too small for its places' names: the Space maps name what is out there. */
const tooFar = (far: FarCamera) => !state.system && Math.hypot(far.eye[0], far.eye[1], far.eye[2]) > FAR_KM;

function drawNames(at: Projector, W: number, H: number, far: FarCamera): void {
  const c = names;
  if (!c) return;
  // (No names wanted, as in the photograph's look: the layer hidden, nothing done a frame.)
  const s = drawn();
  if (!(s.names || s.cities) || !mapPictureOf(s.mapLook) || state.map.problem || !flat.base || !mapOnWorld() || tooFar(far)) {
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
  clockSet = true;
  setGlobe({ time });
}
/** (D1250) Whether the user has set the clock, let it run or gone to a moment: then its hour is the user's. Until then it is nobody's. */
let clockSet = false;
/**
 * (D1250) A look the star lights, over a place that has its night, was a black ball, and "Night lines" by day showed no lines.
 * While nobody has set the clock, its hour goes to that place's morning ("Night lines": its evening), on the map's own day.
 */
function hourOfLook(): void {
  const look = state.settings.mapLook;
  if (!view || clockSet || state.settings.speed || lampLit(look) || inSpace() || (state.system && !atHome()) || view.stands) return;
  const { time } = state.settings, at = view.hourFor(Math.floor(time / DAY_MS) * DAY_MS, look === 'night');
  if (at !== null) setGlobe({ time: at });
}

export function goToPreset(p: Preset): void {
  view?.goToPreset(p);
}
/** (D1209) Rings were just ticked: they come into view, if they are not. */
export function showRings(): void { view?.showRings(); }

// ---------------------------------------------------------------- standing on the ground (D1204)
/** What was shown otherwise before the camera came down to the ground (on which map), there set to how things are, for as long as it stands: the sizes; the light of the world's own star. `down`: it has come there. */
let held: { was: Partial<Pick<GlobeSettings, 'sizes' | 'mapLook'>>; map: string; down: boolean } | null = null;
/** Shown so for now: nothing the user has set. */
function forNow(patch: Partial<Pick<GlobeSettings, 'sizes' | 'mapLook'>>): void {
  set({ settings: { ...state.settings, ...patch } });
  view?.set(patch);
  if (patch.sizes && view && state.system) tellSystem(view);
  if (patch.mapLook) void refreshMap();
  save();
}
let spotTimer = 0;
/** A press on the ground: the place asked for; else the place is offered to stand at, once it is sure not to be a double click (which flies closer). */
const grounds: GlobeGround = {
  pressed: (lon, lat, x, y) => {
    window.clearTimeout(spotTimer);
    if (state.ground.asked) { standAt(lon, lat); return; }
    spotTimer = window.setTimeout(() => { if (view?.resting) set({ ground: { asked: false, spot: { lon, lat, x, y, moves: view.moves } } }); }, 260);
  },
  get cursor() { return state.ground.asked ? 'crosshair' : undefined; },
};
export function forgetSpot(): void { window.clearTimeout(spotTimer); if (state.ground.spot || state.ground.asked) set({ ground: { asked: false, spot: null } }); }
/** The next click chooses the place to stand at (from where the ground is seen: up from it first). */
export function askGround(): void {
  if (view?.stands) view.leaveGround();
  set({ ground: { asked: true, spot: null } });
}
/** The camera comes down to a place of the ground: the sky there as it is, in true sizes and under the world's own light. */
export function standAt(lon: number, lat: number): void {
  if (!view?.hasGround()) return;
  if (!view.stands) {
    const { sizes, mapLook } = state.settings, giant = !!state.system && sizes !== 'true', lamp = !inSpace() && lampLit(mapLook);
    held = { was: { ...held?.was, ...(giant && { sizes }), ...(lamp && { mapLook }) }, map: store.spaceId, down: false };
    if (giant) forNow({ sizes: 'true' });
    if (lamp) forNow({ mapLook: 'photo' });
  }
  forgetSky(); forgetEclipse();
  set({ ground: { asked: false, spot: null } });
  view.standAt(lon, lat);
}
export function leaveGround(): void { view?.leaveGround(); }
/** Off the ground again (or stopped on the way there): what was shown otherwise is again, unless it was changed meanwhile. */
function offGround(s: Stats): void {
  if (!held || !view) return;
  if (s.stands) { held.down = true; return; }
  if (!held.down && !view.resting) return;
  const { was, map } = held;
  // (D1209: the sizes once it has come to rest up there; other sizes would end the way up where it is.)
  const goesUp = !!was.sizes && !view.resting && !view.flying;
  held = goesUp ? { was: { sizes: was.sizes }, map, down: true } : null;
  if (was.mapLook && map === store.spaceId && state.settings.mapLook === 'photo') forNow({ mapLook: was.mapLook });
  if (was.sizes && !goesUp && state.settings.sizes === 'true') forNow({ sizes: was.sizes });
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
  clockSet = true;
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
  // (D1170) In a solar system of the user's own: its worlds' names, and the lines of its orbits.
  if (view && state.system) drawSystemOver(view, W, H, { names: state.settings.worldNames, lines: state.settings.orbitLines && !view.stands }, hudBoxes);
  else if (view) drawSkyNames(view, W, H, far, state.sky.any && state.settings.worldNames && !tooFar(far), hudBoxes);
}
/** ...and on pictures and films, as large as on a screen of 1,920. */
function skyNamesOn(ctx: CanvasRenderingContext2D, W: number, H: number, far: FarCamera, seen?: { view: View; time: number }): void {
  if (view && state.system) view.over(ctx, W, H, { names: state.settings.worldNames, lines: state.settings.orbitLines && !view.stands, u: W / 1920, font: namesFace() }, seen?.view ?? view.view, seen?.time);
  else if (view && state.sky.any && state.settings.worldNames) writeNames(ctx, view.skyNow(far, W, H), W, H, W / 1920);
}
/** The worlds round the one shown, that one, and what the finder can be asked for (all empty: none that the user named, or a look under the lamp). */
export function skyChoices(): { list: ReturnType<GlobeView['skyList']>; home: ReturnType<GlobeView['skyHome']>; asked: Asked[] } {
  const list = state.sky.any && view ? view.skyList() : [], home = state.sky.any && view ? view.skyHome() : null;
  return { list, home, asked: askable(list, home) };
}
/** The view turned to a world in the sky, and its name said. */
export function turnToWorld(id: number): void {
  const { list, home } = skyChoices(), o = list.find((x) => x.id === id);
  // (D1204: from a body of a system without a map, which has no such list.)
  if (view && !o) { view.turnTo(id); return; }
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
  clockSet = true;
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
function fileStem(time: number, system = false): string {
  const d = new Date(time);
  const pad = (n: number) => String(n).padStart(2, '0');
  const who = state.system ? ((!system && rowOf(state.system.rows, state.system.at)?.name) || state.system.name).replace(/[\\/:*?"<>|]/g, '') || 'planet' : state.settings.world === 'earth' ? 'globe' : state.settings.world === 'invented' ? (state.invented.name || 'planet').replace(/[\\/:*?"<>|]/g, '') : state.settings.world.replace(/^./, (c) => c.toUpperCase());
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
    if (view.farCamera().shares?.some((x) => x > 0)) await outwardReady(outwardMaps(state.settings.sizes));
    if (!view) return;
    const blob = await view.picture(W, H, (ctx, at, w, h, far) => { farOutOn(ctx, far, w, h); if (!tooFar(far)) { drawNamesOn(ctx, at, w); skyNamesOn(ctx, w, h, far); } });
    // (D577, feedback-27) Into the project's exports: "Saved" once written, with Show in folder.
    await saveToExports('Globe', `${fileStem(state.settings.time)}.png`, blob);
  } finally {
    set({ saving: false });
  }
}

// ---------------------------------------------------------------- films (D448)
/** What a film is: its camera's path, length (seconds), frames a second, the clock's speed in it, size, file and quality. */
/** (D1253: or one of the ready films of a solar system of the user's own; `past`: the worlds one of them goes past.) */
export interface FilmOptions { path: PathKind | ReadyFilm; past?: readonly number[]; seconds: number; fps: number; speed: number; size: [number, number]; format: VideoFormat; quality: VideoQuality }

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
  await view?.earthHere();
  if (!view) return;
  const ready = o.path === 'past' || o.path === 'year' || o.path === 'eclipse' ? o.path : null, whose = fileStem(time0, ready === 'past' || ready === 'year');
  const v = view, start = v.beginFilm(ready ? 'still' : o.path as PathKind, time0, plan.width / plan.height);
  if (!start) return;
  v.canvas.classList.add('filming');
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
    // (D1185: out from a solar system of the user's own: its own maps ready, and all of the last of them held as long.)
    if (state.system) { filmNote({ prep: state.system.out.length ? 'Preparing the maps further out…' : null }); await outwardReady(outwardMaps(state.settings.sizes)); filmNote({ prep: null, started: performance.now() }); }
    // (D1186: the sky of the system's own place, where it is still being made; from the first frame on the same one.)
    if (skyWaits()) { filmNote({ prep: 'Making the sky of this place (first time only)…' }); await skyReady(); filmNote({ prep: null, started: performance.now() }); }
    v.skyTurns(0, true);
    let f: Parameters<GlobeView['filmFrame']>[0] = { start, time0, speed: o.speed, fps: o.fps, W: plan.width, H: plan.height, decade, way: 0.85 * o.seconds };
    const reels = ready ? await readyReels(v, ready, o, time0, plan.width / plan.height) : [];
    let was: FilmAt = { at: OUTSIDE, left: OUTSIDE, view: v.view }, here = OUTSIDE;
    for (let i = 0; i < total; i++) {
      if (filmStop || view !== v) throw new Error(STOPPED);
      if (reels.length && i / o.fps >= reels[0].from - 1e-6) {
        const reel = reels.shift()!;
        await filmSees(v, reel);
        f = { ...f, shot: reel.shot(was), from: reel.from };
        here = reel.at;
        filmNote({ prep: null, ...(i ? {} : { started: performance.now() }) });
      }
      const { at, far, view: seen, time } = v.filmFrame(f, i);
      if (ready) was = { at: here, left: here, view: seen };
      // (Copied out at once, while the drawing is there to read; the names drawn over it as over the globe.)
      ctx.drawImage(v.canvas, 0, 0);
      farOutOn(ctx, far, plan.width, plan.height);
      if (!tooFar(far)) { drawNamesOn(ctx, at, plan.width); skyNamesOn(ctx, plan.width, plan.height, far, { view: seen, time }); }
      await encoder.add(canvas);
      filmNote({ done: i + 1 });
      // (The page answers between frames: the progress shown, Stop pressed.)
      await new Promise((r) => window.setTimeout(r, 0));
    }
    await encoder.finish();
    const blob = file.blob(plan.format === 'mp4' ? 'video/mp4' : 'video/webm');
    // (D577, feedback-27) "Saved" only once the file is written (in the project's exports, with Show in folder).
    const saved = await saveToExports('Globe film', `${whose} film.${plan.format}`, blob);
    filmNote({ running: false, note: !saved ? 'The film could not be saved.' : `${note ? `${note} ` : ''}${store.projectId ? 'Saved' : 'Handed to the browser to save'}: ${o.seconds} seconds, ${plan.width.toLocaleString('en-GB')} × ${plan.height.toLocaleString('en-GB')}, ${megabytes(blob.size)}.` });
  } catch (e) {
    encoder.close();
    filmNote({ running: false, prep: null, note: e instanceof Error ? e.message : String(e) });
  } finally {
    v.canvas.classList.remove('filming');
    v.endFilm();
  }
}

// ---------------------------------------------------------------- the ready films of an own system (D1253)
const STOPPED = 'Stopped: no film was saved.';
/** A part of a ready film: the film's second at which it begins, where the globe itself goes for it first (and what is said meanwhile), and what it shows. */
interface Reel { from: number; say: string; go: () => void; at: number; shot: (was: FilmAt) => Shot }

/** The planet whose year a film of the system seen from outside shows, from where the camera is, and how long that is (days). Null: nothing goes round a star. */
export function filmYear(): { id: number; name: string; days: number } | null {
  const sys = state.system, own = sys && ownSystemOn(store.world?.get('map_space', sys.id)), id = sys && view ? view.yearOf(sys.at) : null, body = own?.bodies.find((b) => b.id === id);
  return own && body ? { id: body.id, name: body.name, days: periodDays(own, body) } : null;
}
/** Whether a star can be hidden from the ground of the world the camera is at by a moon or a planet near it. */
export function filmEclipse(): boolean { return !!state.system && !!view?.hasGround() && skyChoices().asked.some(eclipseOfAStar); }
const eclipseOfAStar = (a: Asked): boolean => a.group === 'Eclipses' && a.pairs.some((p) => 'front' in p);

/** (D1253) The parts of a ready film. The camera's own place, and the clock's, are there again when it ends. */
async function readyReels(v: GlobeView, ready: ReadyFilm, o: FilmOptions, time0: number, aspect: number): Promise<Reel[]> {
  const A = await loadApi(), sys = state.system, from = v.filmFrom(), clock = (s: number) => time0 + s * o.speed * 1000;
  if (!sys || !from) throw new Error('No solar system is shown.');
  if (ready === 'year') {
    const y = filmYear();
    if (!y) throw new Error('No planet goes round a star yet.');
    return [{ from: 0, say: 'Going out…', at: OUTSIDE, go: () => { v.flyTo(OUTSIDE, true); }, shot: () => v.yearShot(y.id, o.seconds, time0, y.days, aspect) }];
  }
  if (ready === 'eclipse') {
    // (The one the finder has found, or the next: one that hides the star whole or leaves a ring, if there is any in thirty years.)
    const { asked } = skyChoices(), pairs = asked.filter(eclipseOfAStar).flatMap((a) => a.pairs), have = state.sky.found?.m, go = () => !filmStop && view === v;
    const next = (types: readonly string[], years: number) => findMeeting((p, t0, d, n) => {
      let m = v.meetingOf(p, t0, d, n);
      for (let k = 0; m && k < 400; k++) {
        const film = types.includes(m.type) ? v.filmable(m) : null, left = n - Math.abs(m.time - t0) / 31_557_600_000;
        if (film) return film;
        m = left > 0 && m.type !== 'transit' ? v.meetingOf(p, m.time + 3_600_000, d, left) : null;
      }
      return null;
    }, pairs, time0, 1, go, { years, ms: 5000 });
    filmNote({ prep: 'Looking for an eclipse…' });
    const m = (have && v.filmable(have)) ?? (await next(['total', 'annular'], 30)).m ?? (await next(['total', 'annular', 'partial'], 1000)).m;
    if (!go()) throw new Error(STOPPED);
    if (!m) throw new Error('No eclipse of a star is seen from here.');
    return [{ from: 0, say: 'Going to the eclipse…', at: from.at, go: () => { v.set({ time: m.time }); v.seeMeeting(m, 'ground', true); }, shot: () => v.eclipseShot(m, o.seconds)! }];
  }
  const ids = A.filmOrder((o.past ?? []).filter((id) => rowOf(sys.rows, id)), from.at);
  if (!ids.length) throw new Error('No world is ticked.');
  return A.filmLegs(ids, o.seconds, from.at).map((leg, i) => ({
    from: leg.from, say: `Going to ${rowOf(sys.rows, leg.id)!.name}…`, at: leg.id, go: () => { if (v.at !== leg.id) v.flyTo(leg.id, true); },
    // (From where the camera is, then from where each part ended.)
    shot: (was) => v.legShot(leg, i ? was : from, clock, aspect),
  }));
}
/** The globe goes where a part of a ready film begins, and is drawn there until all that is seen of it has come: its ground, its air and clouds, the sky. */
async function filmSees(v: GlobeView, reel: Reel): Promise<void> {
  filmNote({ prep: reel.say });
  v.filmRests(reel.go);
  const t0 = performance.now(), drawn = v.drawn;
  let calm = t0;
  for (;;) {
    await new Promise((r) => window.setTimeout(r, 80));
    if (filmStop || view !== v) throw new Error(STOPPED);
    // (A hand on the globe meanwhile, or another world chosen: back to the film's.)
    if (v.at !== reel.at) reel.go();
    const waits = state.invented.waiting ?? finerSoon(v), now = performance.now();
    if (waits && state.film.prep !== waits) filmNote({ prep: waits });
    // (Quiet for so long that a ground just made, which is asked for up to 0.4 s later, would be on its way.)
    if (waits || !v.resting || !v.settled() || v.drawn <= drawn) calm = now;
    if (now - t0 > 600_000 || now - calm > 700) break;
  }
  await heatComing;
  await weatherComing;
  v.filmGoesOn();
}

/** What the world the camera is at still waits for though it is shown already: its land in detail being read, or the colours of that (the coarse ones of its history meanwhile). Null: nothing. */
function finerSoon(v: GlobeView): string | null {
  const sys = systemNow(state.settings.sizes), map = sys && v.at !== null ? wornMap(sys, v.at) : null, space = map ? store.world?.get('map_space', map) : null, def = space ? simOf(space) : null;
  return space && def && (store.reliefState(def) === 'loading' || store.groundMaking(def)) ? `${space.name}: its colours are being made…` : null;
}

/** For the studio's tests: the globe's frames drawn so far (a new one has been drawn when this has grown). */
export const globeFramesDrawn = (): number => view?.drawn ?? 0;
