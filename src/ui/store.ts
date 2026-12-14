// Interface state and the bridge between the interface, the in-memory world and the data service.
// Commands run locally first (so the map updates immediately), then are saved in order; if saving
// fails, the local change is reversed and the project reloaded from disk.
import { useSyncExternalStore } from 'react';
import { Api, ApiError, type JournalState, type ProjectInfo } from './api.ts';
import { World } from '../world-model/world.ts';
import { Engine, type ClaimSlot } from '../temporal-engine/engine.ts';
import type { CommandResult, ClaimMode } from '../domain/commands.ts';
import { type Instant, gregorian, toJSONValue, fromJSONValue, fromStore, compare, addMs, diffMs, MS_PER_DAY } from '../core-time/index.ts';
import { borderSettings, lookWith, type BorderSettings } from '../star-borders/settings.ts';
import { buildPlan, parseRecipe, DAYS_PER_YEAR, type Recipe, type PlanView } from '../star-borders/plan.ts';
import { applyPlan } from '../domain/commands.ts';
import { borderScene, type BorderScene } from '../star-borders/scene.ts';
import { type Camera, defaultCamera, defaultStarCamera, fitStarCamera, PROJECTIONS } from '../render-engine/camera.ts';
import { isStarMap, starMapSettings } from '../world-model/star-map.ts';
import { starScene, EMPTY_SCENE, type Star, type StarClass, type StarScene } from '../world-model/stars.ts';
import { MapRenderer } from '../render-engine/map-renderer.ts';
import { loadBasemap, type Basemap } from '../render-engine/basemap.ts';
import { ensureFonts } from '../render-engine/fonts.ts';
import type { MapLook } from '../star-look/look.ts';
import type { CategoryId, LookValues } from '../star-look/fields.ts';
import type { Vec3 } from '../geo-kernel/vec.ts';
import type { RouteStop, RoutePath, PlaceKind, RegionKind } from '../world-model/routes.ts';
import type { StrokeSettings } from '../render-engine/stroke.ts';

export type Mode = 'world' | 'present';
/** The territory tools. A planet has the first four; a star map's Territory mode has them all. */
export type Tool = 'select' | 'lasso' | 'polygon' | 'vertex' | 'claim' | 'handle' | 'treaty' | 'wave' | 'front' | 'measure';
/** A history-writing tool being filled in: its recipe, and the event it stands in for when a tool is run again. */
export interface GenDraft { recipe: Recipe; replaces: string | null }
/** The working modes of a star map (its fourth mode, Shots, is the presentation mode every world has). */
export type StarMode = 'stars' | 'territory' | 'style';
/** The tools of a star map's Stars mode. */
export type StarTool = 'select' | 'add' | 'move' | 'group' | 'route' | 'place' | 'text' | 'region' | 'measure';
export type Selection =
  | { kind: 'entity'; id: string }
  | { kind: 'event'; id: string }
  | { kind: 'point'; lon: number; lat: number }
  | { kind: 'shot'; id: string }
  | { kind: 'stars'; ids: string[] }
  | { kind: 'starGroup'; id: string }
  /** Star maps: a route, a place (free text and range rings included) or a region. */
  | { kind: 'route'; id: string }
  | { kind: 'place'; id: string }
  | { kind: 'region'; id: string }
  /** Star maps, Territory mode: a border handle, a treaty line or an alliance of the layer being worked on. */
  | { kind: 'handle'; id: string }
  | { kind: 'treaty'; id: string }
  | { kind: 'alliance'; id: string }
  | null;

/** What the star list is narrowed to ('any' leaves that question open). */
export interface StarFilter { text: string; rank: 'any' | 0 | 1 | 2; visibility: 'any' | 0 | 1 | 2; cls: 'any' | StarClass; group: 'any' | 'none' | string; source: 'any' | 'real' | 'gen' | 'own' }
export const NO_STAR_FILTER: StarFilter = { text: '', rank: 'any', visibility: 'any', cls: 'any', group: 'any', source: 'any' };
/** One end of a measurement on a star map: a star, or a bare place on the map (light-years). */
export type MeasureEnd = { starId: string } | { x: number; y: number };
export interface ContextMenu { x: number; y: number; starId: string | null; at: [number, number] | null }

export type PendingEdit =
  | { kind: 'paint'; spaceId: string; layerId: string; rings: Vec3[][]; value: string | null; sample: [number, number] | null; origin: [number, number]; snap: number }
  | { kind: 'vertex'; spaceId: string; vertexId: number; to: Vec3 };

export interface Toast { id: number; text: string; kind: 'info' | 'error' }

class AppStore {
  version = 0;
  private listeners = new Set<() => void>();
  appVersion = '';
  projectsDir = '';
  projects: ProjectInfo[] = [];
  projectId: string | null = null;
  projectDir = '';
  world: World | null = null;
  engine: Engine | null = null;
  journal: JournalState = { head: 0, canUndo: false, canRedo: false, undoLabel: null, redoLabel: null };
  mode: Mode = 'world';
  spaceId = '';
  layerId = '';
  time: Instant = gregorian.fromCivil({ year: 2000 });
  tool: Tool = 'select';
  selection: Selection = null;
  paintValue: string | null = null;
  recordEventId: string | null = null;
  cameras = new Map<string, Camera>();
  /** Worlds whose view is still "the whole map": they are re-fitted when the map's panel changes size. */
  private atHome = new Set<string>();
  private mapSize: { w: number; h: number } | null = null;
  stroke: StrokeSettings = { smoothness: 1, irregularity: 0, precision: 1.2, seed: 1 };
  pending: PendingEdit | null = null;
  toasts: Toast[] = [];
  busy: string | null = null;
  timeline = { start: 900, end: 2100 };
  shotId: string | null = null;
  shotFrame = 0;
  /** Unsaved camera adjustment in presentation mode (cleared when the frame changes). */
  presentCamera: Camera | null = null;
  /** What a click on the shot preview does: frame the view (camera), light a star or power (focus), or point a callout at something. */
  shotTool: 'camera' | 'focus' | 'callout' = 'camera';
  /** The shot's cue being edited. */
  cueId: string | null = null;
  playing = false;
  dialog: string | null = null;
  /** Event groups the timeline shows (null: every event). Remembered per project. */
  eventFilter: string[] | null = null;
  /** Set when a change could not be saved; editing stops until the project is reloaded from disk. */
  offline: string | null = null;
  readonly renderer = new MapRenderer();
  /** Earth's geography (Natural Earth), loaded once in the background. */
  basemap: Basemap | null = null;
  // ---- star maps: the workspace's own state (never saved in the project)
  starMode: StarMode = 'stars';
  starTool: StarTool = 'select';
  starList: 'stars' | 'groups' | 'routes' | 'places' = 'stars';
  starFilter: StarFilter = NO_STAR_FILTER;
  /** Shift+drag with the Select tool selects with a box or a freehand loop. */
  selectShape: 'box' | 'lasso' = 'box';
  /** In Stars mode hidden stars are drawn as ghosts, so they can be found and brought back. */
  showHiddenStars = true;
  /** Star maps: the narrow side-on view under the map, showing each star's height (screen only). */
  sideStrip = false;
  /** The group the Group brush paints stars into. */
  brushGroupId: string | null = null;
  /** What the Add star tool makes. */
  newStar: { cls: StarClass; height: number; naming: 'invented' | 'plain' } = { cls: 'G', height: 0, naming: 'invented' };
  measure: MeasureEnd[] = [];
  /** Route tool: the stops clicked so far (stars, or bare places in light-years). */
  routeDraft: RouteStop[] = [];
  /** What the Route tool lays: its type, and how it travels ('auto': as its type does). */
  newRoute: { type: string; path: RoutePath | 'auto' } = { type: 'lane', path: 'auto' };
  /** What the Place tool puts down. */
  newPlace: { kind: Exclude<PlaceKind, 'text'>; symbol: string; radius: number } = { kind: 'station', symbol: 'diamond', radius: 5 };
  /** What the Region tool makes, how (drawn by hand or wrapped round stars), and its points or stars so far. */
  newRegion: { kind: RegionKind; how: 'draw' | 'wrap'; margin: number } = { kind: 'nebula', how: 'draw', margin: 2.5 };
  regionDraft: Array<[number, number]> = [];
  regionStars: string[] = [];
  /** A selected star shows arcs to the stars really within this many light-years (0: none). Never exported. */
  starNeighbourRange = 8;
  palette = false;
  contextMenu: ContextMenu | null = null;
  /** Counts up to ask the inspector to put the cursor in the name box (after a star or group is made). */
  focusName = 0;
  // ---- star maps, Territory mode
  /** What the Claim tool sets (who owns, occupies or disputes a star, or whose sphere it is in), whether it skips stars already held, and how wide it sweeps (pixels; 0: one star at a time). */
  claim: { slot: ClaimSlot; onlyFree: boolean; brush: number } = { slot: 'owner', onlyFree: false, brush: 0 };
  /** Whether giving stars sets up (or corrects) how things stand, or records a change on the map's date. */
  claimWhen: 'setup' | 'change' = 'setup';
  /** What the Border handle tool places. */
  newHandle: { kind: 'pull' | 'push'; radius: number } = { kind: 'pull', radius: 3 };
  /** A treaty line being drawn: its points so far (light-years on the map). */
  treatyDraft: Array<[number, number]> = [];
  /** Border settings being tried while a slider or a handle is dragged (not yet saved). */
  borderPreview: { layerId: string; settings: BorderSettings } | null = null;
  // ---- star maps, Style mode
  /** A look being tried while a slider is dragged (not yet saved). */
  lookPreview: MapLook | null = null;
  /** The category of settings open in Style mode, and whether it shows the settings of all stars or of one rank. */
  styleCat: CategoryId = 'background';
  styleKind: 'all' | 'major' | 'capital' = 'all';
  /** In the Routes category: the settings of every route ('all') or of one kind of route (its id). */
  styleRouteKind = 'all';
  /** Whether the seldom-used settings are shown too. */
  styleMore = false;
  /** A look copied from a star (or group) or from a power, to paste onto another. */
  lookClip: { sort: 'star' | 'power' | 'route' | 'place' | 'region'; values: LookValues } | null = null;
  /** Counts up when the shipped typefaces have loaded (pictures drawn before then are drawn again). */
  fontsLoaded = 0;
  // ---- star maps, Territory mode: changing borders
  /** The tool that writes history being filled in (a wave, a front, a split…): shown on the map before it is accepted. */
  gen: GenDraft | null = null;
  /** Another date to compare today with: its borders as a ghost outline, and space won and lost since then. */
  compare: { at: Instant | null; ghost: boolean; gains: boolean } = { at: null, ghost: false, gains: false };
  /** The timeline shows a graph of how many stars each power holds. */
  starCount = false;
  /** The map's date is running forward, at this many years of the story a second. */
  timePlaying = false;
  playRate = 5;
  private playFrame = 0;
  private playEnd: { until: Instant; back: Instant | null; rate: number } | null = null;
  private planMemo: { key: string; view: PlanView } | null = null;
  /** Show present-day country borders over the land while drawing (never exported). */
  referenceBorders = false;
  private queue: Promise<unknown> = Promise.resolve();
  private halted = false;
  private toastSeq = 0;
  private viewTimer: ReturnType<typeof setTimeout> | undefined;

  subscribe = (cb: () => void) => { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; };
  notify() { this.version++; for (const l of this.listeners) l(); this.saveViewSoon(); }

  /** Remember where the user was looking (per project, in this browser), so reopening returns there. */
  private saveViewSoon() {
    const id = this.projectId;
    if (!id) return;
    clearTimeout(this.viewTimer);
    this.viewTimer = setTimeout(() => {
      if (this.projectId !== id) return;
      try {
        localStorage.setItem(`mapmaker.view.${id}`, JSON.stringify({ spaceId: this.spaceId, time: toJSONValue(this.time), cameras: [...this.cameras.entries()], eventFilter: this.eventFilter }));
      } catch { /* storage may be unavailable */ }
    }, 500);
  }

  private restoreView(id: string) {
    const w = this.world!;
    this.cameras = new Map();
    this.atHome = new Set();
    this.time = gregorian.fromCivil({ year: 2000 });
    this.eventFilter = null;
    try {
      const v = JSON.parse(localStorage.getItem(`mapmaker.view.${id}`) ?? 'null') as { spaceId?: string; time?: unknown; cameras?: [string, Camera][]; eventFilter?: unknown } | null;
      if (!v) return;
      if (v.spaceId && w.get('map_space', v.spaceId)) this.spaceId = v.spaceId;
      for (const [k, c] of v.cameras ?? []) {
        const space = w.get('map_space', k);
        const ok = c && [c.lon, c.lat, c.zoom, c.rotation].every((n) => typeof n === 'number' && Number.isFinite(n))
          && (isStarMap(space) ? c.projection === 'starPlane' : PROJECTIONS.some((p) => p.id === c.projection));
        if (ok && space) this.cameras.set(k, c);
      }
      if (Array.isArray(v.eventFilter)) this.eventFilter = v.eventFilter.filter((g): g is string => typeof g === 'string' && (g === '__ungrouped' || !!w.get('event_group', g)));
      if (v.time) this.time = fromJSONValue(v.time as Parameters<typeof fromJSONValue>[0]);
    } catch { /* a damaged view record is ignored */ }
  }
  set(patch: Partial<AppStore>) { Object.assign(this, patch); this.notify(); }

  toast(text: string, kind: Toast['kind'] = 'info') {
    const id = ++this.toastSeq;
    this.toasts = [...this.toasts, { id, text, kind }];
    this.notify();
    setTimeout(() => { this.toasts = this.toasts.filter((t) => t.id !== id); this.notify(); }, kind === 'error' ? 7000 : 3500);
  }

  get camera(): Camera {
    let c = this.cameras.get(this.spaceId);
    if (!c) { c = this.homeCamera(); this.cameras.set(this.spaceId, c); this.atHome.add(this.spaceId); }
    return c;
  }
  setCamera(c: Camera) { this.cameras.set(this.spaceId, c); this.atHome.delete(this.spaceId); this.notify(); }
  /** The view that shows the whole of the current world. */
  homeCamera(): Camera {
    const cfg = starMapSettings(this.world?.get('map_space', this.spaceId));
    if (cfg) return this.mapSize ? fitStarCamera(cfg.radiusLy, this.mapSize.w, this.mapSize.h) : defaultStarCamera(cfg.radiusLy);
    return { ...defaultCamera(), projection: this.cameras.get(this.spaceId)?.projection ?? 'equirectangular' };
  }
  /** Show the whole of the current world, and keep showing all of it if the map's panel changes size. */
  goHome() { this.cameras.set(this.spaceId, this.homeCamera()); this.atHome.add(this.spaceId); this.notify(); }
  /** The map's panel reports its size, so that "the whole map" can mean the whole of this panel. */
  setMapSize(w: number, h: number) {
    if (this.mapSize && this.mapSize.w === w && this.mapSize.h === h) return;
    this.mapSize = { w, h };
    if (this.onStarMap && this.atHome.has(this.spaceId)) { this.cameras.set(this.spaceId, this.homeCamera()); this.notify(); }
  }

  /** Whether the current world is a star map (which has its own workspace). */
  get onStarMap(): boolean { return isStarMap(this.world?.get('map_space', this.spaceId)); }
  /** The stars and groups of the current star map (empty on a planet). */
  get scene(): StarScene { return this.world && this.onStarMap ? starScene(this.world, this.spaceId) : EMPTY_SCENE; }
  /** The borders worked out for the layer being drawn on, at the map's date (null on a planet, or when they are switched off). */
  get borders(): BorderScene | null {
    return this.world && this.engine && this.layerId && this.onStarMap ? borderScene(this.world, this.engine, this.spaceId, this.layerId, this.time) : null;
  }
  /** The border settings of the layer being drawn on (as last saved). */
  get borderSettings(): BorderSettings { return borderSettings(this.world?.get('layer', this.layerId)); }
  /**
   * How a change to who holds stars is recorded just now: into the event being recorded, as a change
   * on the map's date (in an event made for that date), or as the way things stand (a set-up or correction).
   */
  claimMode(): ClaimMode {
    const ev = this.recordEventId ? this.world?.get('event', this.recordEventId) : null;
    if (ev) return { kind: 'new', eventId: ev.id, at: compare(this.time, fromStore(ev.start_day, ev.start_ms)) > 0 ? this.time : null };
    return this.claimWhen === 'change' ? { kind: 'auto', t: this.time } : { kind: 'correct', t: this.time };
  }
  /** The plan of the tool being filled in, worked out on the map as it stands (null: no tool is open). */
  get planView(): PlanView | null {
    if (!this.gen || !this.world || !this.engine || !this.onStarMap) return null;
    const key = `${this.world.revision}|${this.spaceId}|${JSON.stringify(this.gen)}`;
    if (this.planMemo?.key !== key) this.planMemo = { key, view: { plan: buildPlan(this.world, this.engine, this.spaceId, this.gen.recipe, this.gen.replaces), replaces: this.gen.replaces } };
    return this.planMemo.view;
  }
  /** Open a history-writing tool with a recipe (the map shows what it would do until it is accepted or cancelled). */
  startGen(recipe: Recipe, replaces: string | null = null) { this.stopPlay(); this.set({ gen: { recipe, replaces } }); }
  /** Change part of the open tool's recipe. */
  patchGen(patch: Partial<Recipe>) { if (this.gen) this.set({ gen: { ...this.gen, recipe: { ...this.gen.recipe, ...patch } as Recipe } }); }
  cancelGen() { this.stopPlay(); if (this.gen) this.set({ gen: null }); }
  /** Accept the open tool's plan: it becomes one event, which is then selected. */
  acceptGen(): string | undefined {
    const pv = this.planView;
    if (!pv) return undefined;
    if (pv.plan.problem) { this.toast(pv.plan.problem, 'error'); return undefined; }
    this.stopPlay();
    const r = this.execute((w) => applyPlan(w, this.spaceId, pv.plan, pv.replaces));
    if (!r) return undefined;
    const n = pv.plan.order.length;
    this.set({ gen: null, selection: { kind: 'event', id: r.eventId }, ...(r.powerId ? { paintValue: r.powerId } : {}) });
    this.fitTimelineTo(pv.plan.start, pv.plan.end);
    this.toast(pv.replaces ? 'The event was written again.' : n ? `Written as one event: ${n} star${n === 1 ? '' : 's'}.` : 'Written as one event.');
    return r.eventId;
  }
  /** Open the tool that wrote an event again, with the recipe it was made from. */
  rerun(eventId: string): boolean {
    const ev = this.world?.get('event', eventId);
    const recipe = ev ? parseRecipe(ev.fields) : null;
    const layer = recipe ? this.world!.get('layer', recipe.layerId) : null;
    if (!ev || !recipe || !layer) return false;
    if (layer.space_id !== this.spaceId) this.switchSpace(layer.space_id);
    this.setStarMode('territory');
    this.set({ layerId: layer.id, time: fromStore(recipe.start[0], recipe.start[1]), tool: recipe.kind === 'wave' || recipe.kind === 'retreat' ? 'wave' : recipe.kind === 'front' ? 'front' : 'select', gen: { recipe, replaces: eventId }, recordEventId: null });
    return true;
  }
  /** Play the open tool's plan on the map: the date runs through it and then comes back. */
  playPreview() {
    const pv = this.planView;
    if (!pv || pv.plan.problem) return;
    const plan = pv.plan, back = this.time;
    const lead = plan.end ? 0 : Math.min(lookWith(this.borderSettings.change, plan.look).days, 20 * DAYS_PER_YEAR);
    const from = addMs(plan.start, -lead * MS_PER_DAY), until = plan.end ?? plan.start;
    const years = diffMs(from, until) / MS_PER_DAY / DAYS_PER_YEAR;
    if (!(years > 0)) return;
    this.time = from;
    this.startPlay({ until, back, rate: years / (plan.end ? 5 : 2.5) });
  }
  /** Start or stop the map's date running forward. */
  togglePlay(on = !this.timePlaying) { if (on) this.startPlay(null); else this.stopPlay(); }
  private startPlay(end: { until: Instant; back: Instant | null; rate: number } | null) {
    this.stopPlay();
    this.playEnd = end ?? { until: gregorian.fromCivil({ year: Math.floor(this.timeline.end) }), back: null, rate: 0 };
    if (compare(this.time, this.playEnd.until) >= 0) { this.playEnd = null; return; }
    this.timePlaying = true;
    let last = performance.now();
    const step = (now: number): void => {
      const end = this.playEnd;
      if (!this.timePlaying || !end) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      let t = addMs(this.time, (end.rate || this.playRate) * dt * DAYS_PER_YEAR * MS_PER_DAY);
      if (compare(t, end.until) >= 0) {
        t = end.until;
        this.time = t;
        this.timePlaying = false;
        this.playEnd = null;
        this.notify();
        // A preview rests on its last picture for a moment, then the date goes back to where it was.
        if (end.back) setTimeout(() => { if (!this.timePlaying && compare(this.time, end.until) === 0) this.setTime(end.back!); }, 900);
        return;
      }
      this.time = t;
      this.notify();
      this.playFrame = requestAnimationFrame(step);
    };
    this.notify();
    this.playFrame = requestAnimationFrame(step);
  }
  stopPlay() {
    if (!this.timePlaying) return;
    cancelAnimationFrame(this.playFrame);
    const back = this.playEnd?.back ?? null;
    this.timePlaying = false;
    this.playEnd = null;
    if (back) this.time = back;
    this.notify();
  }
  /** Widen the timeline, if need be, to show a span of time. */
  fitTimelineTo(a: Instant, b: Instant | null) {
    const year = (t: Instant): number => t.day / 365.2425 + 1970;
    const lo = year(a), hi = year(b ?? a), pad = Math.max(2, (hi - lo) * 0.1);
    const { start, end } = this.timeline;
    // Out of sight, at the very edge, or too small to see: show the span with room on both sides.
    if (lo - pad < start || hi + pad > end || (hi - lo) < (end - start) * 0.04) {
      const room = Math.max(10, (hi - lo) * 0.75);
      this.set({ timeline: { start: lo - room, end: hi + room } });
    }
  }
  /** The selected stars' ids (none unless stars are what is selected). */
  get starIds(): string[] { return this.selection?.kind === 'stars' ? this.selection.ids : []; }

  /** Look at another world of the project. */
  switchSpace(id: string) {
    if (!this.world?.get('map_space', id)) return;
    const layer = this.world.all('layer').find((l) => l.space_id === id && l.kind === 'partition');
    this.set({ spaceId: id, layerId: layer?.id ?? '', selection: null, presentCamera: null, pending: null, measure: [], routeDraft: [], regionDraft: [], regionStars: [], contextMenu: null, brushGroupId: null, starFilter: NO_STAR_FILTER, starList: 'stars', styleRouteKind: 'all', tool: 'select', treatyDraft: [], borderPreview: null, gen: null, timePlaying: false, compare: { at: null, ghost: false, gains: false } });
  }

  /** Select stars: replacing the selection, adding to it, or flipping each one in or out of it. */
  selectStars(ids: string[], how: 'replace' | 'add' | 'toggle' = 'replace') {
    const now = this.starIds;
    let next: string[];
    if (how === 'replace') next = [...new Set(ids)];
    else if (how === 'add') next = [...new Set([...now, ...ids])];
    else { const flip = new Set(ids); next = [...now.filter((id) => !flip.has(id)), ...ids.filter((id) => !now.includes(id))]; }
    this.set({ selection: next.length ? { kind: 'stars', ids: next } : null });
  }

  /** Change mode on a star map, dropping whatever the new mode has no use for. */
  setStarMode(mode: StarMode) {
    const k = this.selection?.kind;
    const things = k === 'route' || k === 'place' || k === 'region';
    const keep = this.selection && (mode === 'stars' ? k === 'stars' || k === 'starGroup' || things : mode === 'territory' ? k !== 'stars' && k !== 'starGroup' && !things : k === 'stars' || k === 'starGroup' || k === 'entity' || things);
    this.set({ mode: 'world', starMode: mode, presentCamera: null, playing: false, selection: keep ? this.selection : null, contextMenu: null, treatyDraft: [], measure: [], borderPreview: null, lookPreview: null, gen: mode === 'territory' ? this.gen : null, timePlaying: false });
  }

  /** Bring a star to the middle of the view (zooming in if the view is far out). */
  centreOn(star: Pick<Star, 'lon' | 'lat'>, minZoom?: number) {
    const c = this.camera;
    this.setCamera({ ...c, lon: star.lon, lat: star.lat, zoom: minZoom === undefined ? c.zoom : Math.max(c.zoom, minZoom) });
  }

  async loadApp() {
    loadBasemap().then((b) => this.set({ basemap: b }), (e: Error) => this.toast(e.message, 'error'));
    // The shipped typefaces arrive a moment after the first picture; the map is then drawn again with them.
    ensureFonts().then(() => { this.fontsLoaded++; this.notify(); });
    const info = await Api.app();
    this.appVersion = info.version;
    this.projectsDir = info.projectsDir;
    this.projects = await Api.projects();
    this.notify();
  }

  async createProject(name: string, worldName: string, radiusKm: number) {
    const info = await Api.createProject(name, { name: worldName, radiusKm });
    await this.openProject(info.id);
  }

  /** Open a project; if its file is damaged, offer to recover it from its newest healthy backup. */
  async openOrRecover(id: string) {
    try {
      await this.openProject(id);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'damaged') {
        const ok = confirm(`${e.message}\n\nRestore it from its most recent healthy automatic backup? Changes made after that backup will be lost. The damaged file is kept in the project's "damaged" folder.`);
        if (!ok) return;
        try {
          const r = await Api.recover(id);
          await this.openProject(id);
          this.toast(`Recovered from the backup of ${new Date(r.restoredFrom).toLocaleString()}.`);
        } catch (e2) {
          this.toast(`Could not recover the project: ${(e2 as Error).message}`, 'error');
        }
      } else this.toast(`Could not open the project: ${(e as Error).message}`, 'error');
    }
  }

  async openProject(id: string) {
    this.busy = 'Opening project…';
    this.notify();
    try {
      const data = await Api.open(id);
      this.world = World.fromSnapshot(data.snapshot);
      this.engine = new Engine(this.world);
      this.projectId = id;
      this.projectDir = data.dir;
      this.journal = data.journal;
      const spaces = this.world.all('map_space').sort((a, b) => a.sort_order - b.sort_order);
      this.spaceId = spaces[0]?.id ?? '';
      this.restoreView(id);
      this.layerId = this.world.all('layer').find((l) => l.space_id === this.spaceId && l.kind === 'partition')?.id ?? '';
      this.selection = null;
      this.recordEventId = null;
      this.pending = null;
      this.shotId = null;
      this.measure = [];
      this.routeDraft = [];
      this.regionDraft = [];
      this.regionStars = [];
      this.contextMenu = null;
      this.palette = false;
      this.brushGroupId = null;
      this.starFilter = NO_STAR_FILTER;
      this.tool = 'select';
      this.paintValue = null;
      this.treatyDraft = [];
      this.borderPreview = null;
      this.gen = null;
      this.timePlaying = false;
      this.compare = { at: null, ghost: false, gains: false };
      this.halted = false;
      this.offline = null;
      this.fitTimeline();
      try { localStorage.setItem('mapmaker.lastProject', id); } catch { /* storage may be unavailable */ }
    } finally {
      this.busy = null;
      this.notify();
    }
  }

  closeProject() {
    this.projectId = null;
    this.world = null;
    this.engine = null;
    this.selection = null;
    this.mode = 'world';
    void this.loadApp();
    this.notify();
  }

  async reload() {
    if (this.projectId) {
      const keepSpace = this.spaceId, keepLayer = this.layerId;
      await this.openProject(this.projectId);
      if (this.world?.get('map_space', keepSpace)) { this.spaceId = keepSpace; this.layerId = keepLayer; }
      this.notify();
    }
  }

  /** Run a command locally, then save it. Returns the command's result, or undefined if it failed. */
  execute<T>(fn: (w: World, e: Engine) => CommandResult<T>): T | undefined {
    if (!this.world || !this.engine || !this.projectId) return undefined;
    if (this.halted) { this.toast('Changes cannot be saved right now, so editing is paused.', 'error'); return undefined; }
    let r: CommandResult<T>;
    try {
      r = fn(this.world, this.engine);
    } catch (e) {
      this.toast((e as Error).message, 'error');
      this.notify();
      return undefined;
    }
    this.validateSelection();
    this.notify();
    if (r.diffs.length) {
      const projectId = this.projectId;
      const world = this.world;
      this.queue = this.queue.then(async () => {
        // Once a save has failed, later changes were built on top of it: none of them are sent, and
        // the project is reloaded from disk (the only trustworthy copy) as soon as that is possible.
        if (this.halted || this.world !== world) return;
        try {
          const res = await Api.commit(projectId, r.label, r.diffs, this.journal.head);
          this.journal = res.journal;
        } catch (e) {
          this.halted = true;
          if (e instanceof ApiError && e.status === 409) {
            this.toast(`"${r.label}" was not saved because the project changed on disk. The project has been reloaded.`, 'error');
            await this.reloadFromDisk();
          } else {
            this.offline = `Your last change ("${r.label}") could not be saved: ${(e as Error).message}`;
          }
        }
        this.notify();
      });
    }
    return r.result;
  }

  /** Wait until every pending save has reached the disk. */
  flush(): Promise<unknown> { return this.queue; }

  /** Replace the in-memory project with what is on disk, discarding anything that was not saved. */
  async reloadFromDisk(): Promise<boolean> {
    try {
      await Api.app();
      await this.reload();
      this.halted = false;
      this.offline = null;
      return true;
    } catch (e) {
      this.offline = `Map Maker's background service cannot be reached: ${(e as Error).message}`;
      return false;
    } finally {
      this.notify();
    }
  }

  undo() { this.historyStep('undo'); }
  redo() { this.historyStep('redo'); }

  private historyStep(which: 'undo' | 'redo') {
    if (!this.projectId || this.halted) return;
    const id = this.projectId;
    this.queue = this.queue.then(async () => {
      if (this.halted) return;
      try {
        const res = which === 'undo' ? await Api.undo(id) : await Api.redo(id);
        if (res.diffs.length && this.world) this.world.applyDiffs(res.diffs);
        this.journal = res.journal;
        if (res.label) this.toast(`${which === 'undo' ? 'Undid' : 'Redid'}: ${res.label}`);
      } catch (e) {
        this.halted = true;
        this.offline = `${which === 'undo' ? 'Undo' : 'Redo'} failed: ${(e as Error).message}`;
        if (e instanceof ApiError) await this.reloadFromDisk();
      }
      this.validateSelection();
      this.notify();
    });
  }

  validateSelection() {
    const s = this.selection;
    if (!this.world) return;
    if (this.brushGroupId && !this.world.get('star_group', this.brushGroupId)) this.brushGroupId = null;
    this.measure = this.measure.filter((m) => !('starId' in m) || !!this.world!.get('star', m.starId));
    if (this.routeDraft.some((st) => 'star' in st && !this.world!.get('star', st.star))) this.routeDraft = this.routeDraft.filter((st) => !('star' in st) || !!this.world!.get('star', st.star));
    if (this.regionStars.some((id) => !this.world!.get('star', id))) this.regionStars = this.regionStars.filter((id) => !!this.world!.get('star', id));
    if (this.paintValue && !this.world.get('entity', this.paintValue)) this.paintValue = null;
    if (this.borderPreview && !this.world.get('layer', this.borderPreview.layerId)) this.borderPreview = null;
    if (this.gen && (!this.world.get('layer', this.gen.recipe.layerId) || (this.gen.replaces && !this.world.get('event', this.gen.replaces)))) this.gen = null;
    if (!s) return;
    if (s.kind === 'handle' || s.kind === 'treaty' || s.kind === 'alliance') {
      const b = this.borderSettings;
      const list: Array<{ id: string }> = s.kind === 'handle' ? b.handles : s.kind === 'treaty' ? b.lines : b.alliances;
      if (!list.some((x) => x.id === s.id)) this.selection = null;
    }
    if (s.kind === 'entity' && !this.world.get('entity', s.id)) this.selection = null;
    if (s.kind === 'event' && !this.world.get('event', s.id)) this.selection = null;
    if (s.kind === 'shot' && !this.world.get('sequence', s.id)) this.selection = null;
    if (s.kind === 'starGroup' && !this.world.get('star_group', s.id)) this.selection = null;
    if (s.kind === 'route' && this.world.get('star_route', s.id)?.space_id !== this.spaceId) this.selection = null;
    if (s.kind === 'place' && this.world.get('star_place', s.id)?.space_id !== this.spaceId) this.selection = null;
    if (s.kind === 'region' && this.world.get('star_region', s.id)?.space_id !== this.spaceId) this.selection = null;
    if (s.kind === 'stars') {
      const ids = s.ids.filter((id) => this.world!.get('star', id)?.space_id === this.spaceId);
      if (ids.length !== s.ids.length) this.selection = ids.length ? { kind: 'stars', ids } : null;
    }
    if (this.recordEventId && !this.world.get('event', this.recordEventId)) this.recordEventId = null;
    if (this.shotId && !this.world.get('sequence', this.shotId)) this.shotId = null;
  }

  setTime(t: Instant) { this.time = t; this.notify(); }

  fitTimeline() {
    if (!this.world) return;
    const ys = this.world.all('event').filter((e) => e.id !== 'evt_base').flatMap((e) => {
      const a = (e.start_day / 365.2425) + 1970;
      const b = e.end_day !== null ? (e.end_day / 365.2425) + 1970 : a;
      return [a, b];
    });
    if (ys.length === 0) { this.timeline = { start: 900, end: 2100 }; return; }
    const lo = Math.min(...ys), hi = Math.max(...ys);
    const pad = Math.max(5, (hi - lo) * 0.15);
    this.timeline = { start: lo - pad, end: hi + pad };
  }
}

export const store = new AppStore();
export type Store = AppStore;

export function useStore(): AppStore {
  useSyncExternalStore(store.subscribe, () => store.version);
  return store;
}
