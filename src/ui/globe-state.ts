// The Globe studio's state (D401): its settings and camera, kept on this computer apart from any project; what the
// loading, the frame meter and the speed test show. Kept apart from the app's store, so that the meter's readings,
// four a second, redraw the globe's own panels only. The globe itself (src/globe3d/, its own bundle) is loaded the
// first time the studio opens (P11) and stays loaded, out of the page, while another studio is open.
import { useSyncExternalStore } from 'react';
import { cleanSettings, SPEED_SIZES, type GlobeSettings, type Stats, type SpeedRow, type Preset } from '../globe3d/settings.ts';
import type { GlobeView } from '../globe3d/view.ts';
import type { View } from '../globe3d/camera.ts';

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
}

const KEY = 'mapmaker.globe';

function kept(): { settings: unknown; view: unknown; meter: unknown } {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}; } catch { return { settings: null, view: null, meter: null }; }
}

const first = kept();
let state: GlobeUi = {
  settings: cleanSettings(first.settings, Date.now()),
  stats: null, progress: null, error: null, ready: false,
  meter: first.meter !== false,
  speed: { running: false, rows: [] },
  saving: false,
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
    try { localStorage.setItem(KEY, JSON.stringify({ settings, view: keptView, meter: state.meter })); } catch { /* storage may be unavailable */ }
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
  if (view) { view.attach(box); return; }
  void start();
}

/** The panel has gone (another studio opened): the globe stops drawing and waits out of the page. */
export function hideGlobe(box: HTMLElement): void {
  if (host !== box) return;
  host = null;
  view?.detach();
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
      onViewChange: (v: View) => { keptView = v; save(); },
      onTimeChange: (t) => set({ settings: { ...state.settings, time: t } }),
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
    set({ settings: { ...state.settings, time: view.settings.time } });
    await view.load();
    set({ ready: true, progress: null });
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
  set({ settings: { ...state.settings, ...patch } });
  view?.set(patch);
  save();
}

/** The time shown: now, or a moment. */
export function setGlobeTime(time: number): void {
  setGlobe({ time });
}

export function goToPreset(p: Preset): void {
  view?.goToPreset(p);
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
    const blob = await view.picture(W, H);
    const d = new Date(state.settings.time);
    const pad = (n: number) => String(n).padStart(2, '0');
    const name = `globe ${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}.${pad(d.getUTCMinutes())} UTC.png`;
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
