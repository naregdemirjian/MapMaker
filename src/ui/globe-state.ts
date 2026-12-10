// The Globe studio's state (D401): its settings and camera, kept on this computer apart from any project; what the
// loading, the frame meter and the speed test show. Kept apart from the app's store, so that the meter's readings,
// four a second, redraw the globe's own panels only. The globe itself (src/globe3d/, its own bundle) is loaded the
// first time the studio opens (P11) and stays loaded, out of the page, while another studio is open.
import { useSyncExternalStore } from 'react';
import { cleanSettings, cleanLooks, planetLookOf, mapPictureOf, paleNames, SPEED_SIZES, type GlobeSettings, type KeptLook, type Stats, type SpeedRow, type Preset } from '../globe3d/settings.ts';
import type { GlobeView } from '../globe3d/view.ts';
import type { View, Projector } from '../globe3d/camera.ts';
import type { Eclipse, EclipseKind } from '../globe3d/eclipses.ts';
import { MapRenderer } from '../render-engine/map-renderer.ts';
import { drawFlatMap, globeMapProblem, mapContentKey, type FlatMap } from './globe-map.ts';
import { flatToLonLat, pictureSize, holds, inBox } from './globe-boxes.ts';
import { calendarNow } from './calendar-now.ts';
import { store } from './store.ts';
import { inventedNow } from './globe-planet.ts';

type GlobeApi = typeof import('../globe3d/entry.ts');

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
  /** (D402) The project's map on the globe: why it cannot go there (null: it can), whether it is being drawn, its date. */
  map: { problem: string | null; drawing: boolean; date: string };
  /** (D403) The eclipse last gone to, and from where it is seen; null when none was found (said in `eclipseNone`). */
  eclipse: (Eclipse & { from: 'space' | 'ground' }) | null;
  eclipseNone: string | null;
  /** (D404) The project's invented planet: its name, whether it has air, why it cannot be shown, or what it waits for. */
  invented: { name: string; air: boolean; problem: string | null; waiting: string | null };
  /** (D404) Looks of the invented planet kept by name (on this computer, for any planet). */
  looks: KeptLook[];
}

const KEY = 'mapmaker.globe';

function kept(): { settings: unknown; view: unknown; meter: unknown; looks: unknown } {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}; } catch { return { settings: null, view: null, meter: null, looks: null }; }
}

const first = kept();
let state: GlobeUi = {
  settings: cleanSettings(first.settings, Date.now()),
  stats: null, progress: null, error: null, ready: false,
  meter: first.meter !== false,
  speed: { running: false, rows: [] },
  saving: false,
  map: { problem: null, drawing: false, date: '' },
  eclipse: null, eclipseNone: null,
  invented: { name: '', air: true, problem: null, waiting: null },
  looks: cleanLooks(first.looks),
};
let keptView: unknown = first.view;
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

let saveTimer = 0;
function save(): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    // (The time is not kept: each visit starts at the moment it is opened.)
    const { time: _t, speed: _s, ...settings } = state.settings;
    try { localStorage.setItem(KEY, JSON.stringify({ settings, view: keptView, meter: state.meter, looks: state.looks })); } catch { /* storage may be unavailable */ }
  }, 300);
}

// ---------------------------------------------------------------- the globe itself
let api: Promise<GlobeApi> | null = null;
let view: GlobeView | null = null;
let host: HTMLElement | null = null;
let starting = false;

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
  if (view) {
    view.attach(box);
    if (names) box.appendChild(names);
    // (The map may have changed meanwhile, in another studio; and with it the invented planet shown.)
    void refreshInvented().then(() => refreshMap());
    return;
  }
  void start();
}

/** The panel has gone (another studio opened): the globe stops drawing and waits out of the page. */
export function hideGlobe(box: HTMLElement): void {
  if (host !== box) return;
  host = null;
  view?.detach();
  names?.remove();
}

async function start(): Promise<void> {
  if (starting) return;
  starting = true;
  set({ error: null, ready: false, progress: { done: 0, total: 9, what: 'Loading the globe' } });
  try {
    const A = await loadApi();
    if (!host) return;
    view = new A.GlobeView(host, {
      settings: { ...state.settings, time: Date.now() },
      view: A.soundView(keptView) ? keptView : null,
      onStats: (s) => set({ stats: s }),
      onProgress: (p) => set({ progress: p }),
      onViewChange: (v: View) => { keptView = v; save(); void refreshDetail(mapJob); },
      onFrame: (at, W, H) => drawNames(at, W, H),
      onTimeChange: (t) => set({ settings: { ...state.settings, time: t } }),
      onSpeedChange: (speed) => setGlobe({ speed }),
      onLost: () => {
        // (The graphics card let go of the drawing, as after a driver reset: the globe is made again.)
        const v = view;
        view = null;
        v?.dispose();
        set({ ready: false, stats: null });
        if (host) void start();
      },
    });
    // (For the app's tests, as window.__mapmaker is: the globe itself, to read.)
    (window as unknown as { __globe?: GlobeView }).__globe = view;
    (window as unknown as { __globeMap?: typeof globeMapInfo }).__globeMap = globeMapInfo;
    set({ settings: { ...state.settings, time: view.settings.time } });
    // (The map's names are drawn over the globe, on a canvas of their own that lets the pointer through.)
    names ??= Object.assign(document.createElement('canvas'), { className: 'globe-names' });
    names.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    names.dataset.testid = 'globe-names';
    host.appendChild(names);
    await view.load();
    set({ ready: true, progress: null });
    void refreshInvented().then(() => refreshMap());
    // (D404) The invented planet's pictures follow the project: its relief and ground arrive while the studio is open.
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

/** Tries again after a failure. */
export function retryGlobe(): void {
  if (host && !view) void start();
}

// ---------------------------------------------------------------- what the studio does
/** Settings changed (kept on this computer, except the time). */
export function setGlobe(patch: Partial<GlobeSettings>): void {
  const look = state.settings.mapLook, speed = Math.abs(state.settings.speed), world = state.settings.world;
  set({ settings: { ...state.settings, ...patch } });
  view?.set(patch);
  save();
  if (patch.world !== undefined && patch.world !== world) {
    // (D404) Another world: seen whole, at once; the eclipse noted was the Earth's.
    view?.goToPreset('photo', true);
    set({ eclipse: null, eclipseNone: null });
    void refreshInvented().then(() => refreshMap());
  } else if (patch.mapLook !== undefined && patch.mapLook !== look) void refreshMap();
  // (The clock slowed: the sharper picture it waited for.)
  else if (patch.speed !== undefined && speed > CLOCK_SEEN && Math.abs(patch.speed) <= CLOCK_SEEN) void refreshDetail(mapJob);
}

/** (D404) The invented planet's look now, kept by a name (one of the same name is replaced). */
export function keepLook(name: string): void {
  const n = name.trim().slice(0, 40);
  if (!n) return;
  const looks = cleanLooks([{ name: n, look: planetLookOf(state.settings) }, ...state.looks.filter((l) => l.name !== n)]);
  set({ looks });
  save();
}
/** (D404) A kept look shown again. */
export function showLook(name: string): void {
  const l = state.looks.find((x) => x.name === name);
  if (l) setGlobe({ ...l.look });
}
/** (D404) A kept look let go. */
export function forgetLook(name: string): void {
  set({ looks: state.looks.filter((l) => l.name !== name) });
  save();
}

// ---------------------------------------------------------------- the project's map on the globe (D402)
/** The map's flat pictures on the globe: the whole world's, and the sharper one of what was in view when it rested. */
const flat: { base: FlatMap | null; detail: FlatMap | null } = { base: null, detail: null };
/** The canvas the names are drawn on, over the globe. */
let names: HTMLCanvasElement | null = null;
/** The newest drawing of the map asked for: an older one still under way gives way to it. */
let mapJob = 0;
/** The whole world's picture: 4,096 by 2,048. */
const BASE_PER_RAD = 4096 / (2 * Math.PI);

function setMap(patch: Partial<GlobeUi['map']>): void { set({ map: { ...state.map, ...patch } }); }

/** (D404) Whether the world shown carries the project's map: the Earth, or the invented planet (the other planets have none). */
const mapOnWorld = (): boolean => state.settings.world === 'earth' || state.settings.world === 'invented';

// ---------------------------------------------------------------- the project's invented planet (D404)
let storeWatch: (() => void) | null = null;
let storeTimer = 0;
let inventedJob = 0;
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
  if (!now.ready) {
    setInvented({ problem: now.problem, waiting: now.waiting, ...(now.problem ? { name: '' } : {}) });
    if (now.problem) v.setInvented(null);
    return false;
  }
  if (v.inventedShown() === now.key) { setInvented({ name: now.name, problem: null, waiting: null }); return false; }
  const job = ++inventedJob, first = !v.inventedShown();
  setInvented({ name: now.name, problem: null, waiting: 'Laying its pictures on the globe…' });
  await new Promise((r) => setTimeout(r, 30));
  if (job !== inventedJob) return false;
  const p = await now.make();
  if (job !== inventedJob || view !== v || state.settings.world !== 'invented') return false;
  v.setInvented(p);
  setInvented({ name: now.name, air: p.spec.pressureBar > 0.0005, problem: null, waiting: null });
  // (The first time, the whole planet seen as its own Sun lights it: the view was placed by the Earth's meanwhile.)
  if (first) v.goToPreset('photo', true);
  return true;
}

/** The date the map is shown at: History's, in the map's own calendar. */
function mapDate(): string {
  try { return calendarNow().format(store.time, 'day'); } catch { return ''; }
}

/**
 * The map's pictures for the look shown, drawn again where the map or the look has changed: the whole world's, then
 * the sharper one of what is in view. In the photo's look none is needed: the pictures are let go.
 */
async function refreshMap(): Promise<void> {
  const v = view;
  if (!v || !state.ready) return;
  // (Another planet: the map's pictures wait on the card for the Earth's return.)
  if (!mapOnWorld()) { ++mapJob; clearNames(); setMap({ drawing: false }); return; }
  const kind = mapPictureOf(state.settings.mapLook);
  const job = ++mapJob;
  if (!kind) {
    flat.base = flat.detail = null;
    void v.setMapPicture('base', null, '', '');
    void v.setMapPicture('detail', null, '', '');
    clearNames();
    setMap({ drawing: false });
    return;
  }
  const problem = globeMapProblem(state.settings.world === 'invented' ? 'invented' : 'earth');
  setMap({ problem, date: problem ? '' : mapDate() });
  if (problem) {
    flat.base = flat.detail = null;
    void v.setMapPicture('base', null, '', '');
    void v.setMapPicture('detail', null, '', '');
    clearNames();
    return;
  }
  const key = `${mapContentKey()}|${kind}`;
  if (flat.base?.key !== key) {
    setMap({ drawing: true });
    // (A moment for the panel to say so before the drawing holds the page.)
    await new Promise((r) => setTimeout(r, 30));
    if (job !== mapJob) return;
    const [W] = v.shownSize();
    const m = await drawFlatMap(kind, [-180, -90, 180, 90], true, BASE_PER_RAD, W / 1920, 9e6, new MapRenderer());
    if (job !== mapJob || view !== v) return;
    if (!m) { setMap({ drawing: false }); return; }
    flat.base = { ...m, key };
    if (flat.detail && flat.detail.key !== key) flat.detail = null;
    const bmp = await createImageBitmap(m.canvas);
    await v.setMapPicture('base', bmp, key, kind);
    if (job !== mapJob) return;
  }
  await refreshDetail(job);
  if (job === mapJob) setMap({ drawing: false });
  v.invalidate();
}

/**
 * The sharper picture of what the globe shows, drawn when it rests (as D127's globe): where the whole world's picture
 * is not sharp enough there, and the last one drawn does not hold all in view about as sharply.
 */
async function refreshDetail(job: number): Promise<void> {
  const v = view;
  const kind = mapPictureOf(state.settings.mapLook);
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
  const dj = ++detailJob;
  const cur = flat.detail;
  if (cur && cur.key === base.key && holds(cur, fp) && cur.perRad <= need * 2.5 && (cur.perRad >= need * 0.75 || cur.perRad >= pictureSize(cur.box, cur.round, need, DETAIL_PIXELS).perRad * 0.95)) return;
  // Drawing it holds the page for a moment (0.3 to 1 s in software): never while the camera moves, nor while the clock
  // runs fast enough for the Sun to be seen moving (then when the clock slows); given up if the camera moves first.
  const moves = v.moves;
  const free = () => job === mapJob && dj === detailJob && view === v && v.moves === moves && v.resting && Math.abs(state.settings.speed) <= CLOCK_SEEN;
  if (!free()) return;
  const [W] = v.shownSize();
  const size = pictureSize([west, south, east, north], round, need, DETAIL_PIXELS);
  // (Lines and names as wide and as large where the ground is nearest as on a flat map of the globe's size, D127.)
  const unit = (W / 1920) * (size.perRad / need);
  setMap({ drawing: true });
  await new Promise((r) => setTimeout(r, 30));
  if (!free()) { if (job === mapJob && dj === detailJob) setMap({ drawing: false }); return; }
  const m = await drawFlatMap(kind, [west, south, east, north], round, need, unit, DETAIL_PIXELS, new MapRenderer());
  if (job !== mapJob || dj !== detailJob || view !== v || !m || flat.base !== base) { if (job === mapJob && dj === detailJob) setMap({ drawing: false }); return; }
  flat.detail = { ...m, key: base.key };
  const dkey = `${base.key}|${m.box.join(',')}|${m.perRad.toFixed(2)}`;
  await v.setMapPicture('detail', await createImageBitmap(m.canvas), dkey, kind, m.box);
  if (job === mapJob) setMap({ drawing: false });
}
/** The sharper picture's pixels at most. */
const DETAIL_PIXELS = 12e6;
/** The clock's speed (times) from which the Sun is seen to move: the sharper picture waits for it to slow. */
const CLOCK_SEEN = 60;
/** The newest sharper picture asked for. */
let detailJob = 0;

function clearNames(): void {
  const c = names;
  if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
}

/** Draws the map's names upright over the globe (D402), where the places are: after each frame, and on pictures. */
function drawNamesOn(ctx: CanvasRenderingContext2D, at: Projector, W: number, keepOut: Array<[number, number, number, number]> = []): number {
  const s = state.settings;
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
function drawNames(at: Projector, W: number, H: number): void {
  const c = names;
  if (!c) return;
  // (No names wanted, as in the photograph's look: the layer hidden, nothing done a frame.)
  const s = state.settings;
  if (!s.names || !mapPictureOf(s.mapLook) || state.map.problem || !flat.base || !mapOnWorld()) {
    if (c.style.display !== 'none') { c.style.display = 'none'; c.dataset.names = '0'; }
    return;
  }
  if (c.style.display === 'none') c.style.display = '';
  const t0 = performance.now();
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  c.dataset.names = String(drawNamesOn(ctx, at, W, hudBoxes(c)));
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

// ---------------------------------------------------------------- eclipses (D403)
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

/** A still at full quality, saved as a PNG. */
export async function saveGlobePicture(W: number, H: number): Promise<void> {
  if (!view || state.saving) return;
  set({ saving: true });
  try {
    const blob = await view.picture(W, H, (ctx, at, w) => { drawNamesOn(ctx, at, w); });
    const d = new Date(state.settings.time);
    const pad = (n: number) => String(n).padStart(2, '0');
    const who = state.settings.world === 'earth' ? 'globe' : state.settings.world === 'invented' ? (state.invented.name || 'planet').replace(/[\\/:*?"<>|]/g, '') : state.settings.world.replace(/^./, (c) => c.toUpperCase());
    const name = `${who} ${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}.${pad(d.getUTCMinutes())} UTC.png`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } finally {
    set({ saving: false });
  }
}

/** For the studio's tests: the globe's frames drawn so far (a new one has been drawn when this has grown). */
export const globeFramesDrawn = (): number => view?.drawn ?? 0;
