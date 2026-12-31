// Interface state and the bridge between the interface, the in-memory world and the data service.
// Commands run locally first (so the map updates immediately), then are saved in order; if saving
// fails, the local change is reversed and the project reloaded from disk.
import { useKinds } from '../domain/flat-kinds.ts';
import { DEFAULT_FLAT_TOOL, rememberedStep, type FlatToolState } from './flat-tool-state.ts';
import { flatOf, flatFit, setFlatView as setFlatSeen, radiusOf, mapYears } from '../domain/flat.ts';
import { carriedCamera } from '../domain/flat-size.ts';
import { loadSmart, saveSmart, type SmartSettings } from './smart-settings.ts';
import { useSyncExternalStore } from 'react';
import { WAIT_MOST, addMessage, keepInLog, openWindow, plainFailure, readingMs, groupText, quotedOnce, type Message, type MessageKind, type MessageAction, type MessageOptions } from './messages.ts';
import { Api, ApiError, type JournalState, type ProjectInfo, type BorderDraft } from './api.ts';
import { flatten, anchorIndices, type Anchor } from './bezier-path.ts';
import { ROWS_OF, type RowsOf } from '../domain/land-rows.ts';
import { World } from '../world-model/world.ts';
import { keptAcrossMaps, opened } from './kept-choice.ts';
import { Trail, type Home, type Step } from './trail.ts';
import type { Ask } from '../domain/find.ts';
import type { LeftOff } from './home/left.ts';
import { appendAll } from './append-all.ts';
import { Engine, parseJSON, type ClaimSlot } from '../temporal-engine/engine.ts';
import { defaultShot, shotTransitions, type ShotSettings, type Ease } from '../presentation/sequence.ts';
import { bordersOver, movingFilm, broughtUpToDate, secondsFor, eventsOver, filmNow } from '../presentation/film-moves.ts';
import { takeLockedSkipped, lockedSkippedIds, setLocked, updateSequence, createSequence, addDrawingShape, drawingsOfOwner, removeDrawing, type CommandResult, type GrowingStep } from '../domain/commands.ts';
import { NEW_DRAWING, NEW_TEXT, type DrawShape, type DrawStroke, type ShapeKind, type LL as DrawLL } from '../domain/drawings.ts';
import { shotLooksAt, restyleOf, restyleDiffs, looksAfter, tracksOf, type Restyle, type LookTrack } from '../presentation/shot-looks.ts';
import { type Instant, gregorian, toJSONValue, fromJSONValue, fromStore, add, compare, isNoDate, PRESENT_YEAR, addMs, diffMs, MS_PER_DAY } from '../core-time/index.ts';
import { landBox } from './event-places.ts';
import { type Camera, defaultCamera, flatCamera, defaultStarCamera, fitStarCamera, fillingCamera, keptOnMap, in3D, eyeFor, PROJECTIONS } from '../render-engine/camera.ts';
import { MapRenderer, VIEW_QUALITY } from '../render-engine/map-renderer.ts';
import { loadViewSettings, saveViewSettings, DETAIL_TOLERANCE, type ViewSettings } from './view-settings.ts';
import { loadRecordLength, type RecordLength } from './record-length.ts';
import { loadBasemap, loadBasemapDetail, type Basemap } from '../render-engine/basemap.ts';
import { loadEarthTerrain, EARTH_TERRAIN_KEY, type ElevationGrid } from '../terrain/grid.ts';
import { loadPaleo, paleoGridAt, ageOf, planetAgeOf, type PaleoSet } from '../terrain/paleo.ts';
import { planetKey, type PlanetParams } from '../terrain/planet.ts';
import { planetTerrain } from '../terrain/planet-cache.ts';
import { simMapCover, simWholeCover } from './mapcolour-sim.ts';
import { ownRock } from './mapcolour-source.ts';
import { ReliefColouring } from './relief-colouring.ts';
import { loadEarthCover, loadEarthMapColour, loadEarthIce, coverSoon, coverAt, coverMade, type CoverSet, type TerrainCover } from '../terrain/cover.ts';
import { landClimateOf } from '../terrain/biomes.ts';
import type { FieldSource } from '../domain/fields.ts';
import type { EffectItem } from '../render-engine/effects-catalogue.ts';
/** (D533, looks-86) A setting of the drawing tools kept on this computer from one session to the next (the first if none, or unreadable). */
function keptSetting<T extends object>(key: string, first: T): T {
  try { const v = JSON.parse(localStorage.getItem(key) ?? 'null'); return v && typeof v === 'object' ? { ...first, ...v } : first; } catch { return first; }
}
import { defaultLook, type DisasterId, type DisasterWind, type DisasterGround } from '../domain/disasters.ts';
import type { SculptTool, BrushTip } from '../terrain/sculpt.ts';
import { ROUND_TIP } from '../terrain/sculpt.ts';
import { BUILT, sculpted } from '../terrain/sculpt-cache.ts';
import { DEFAULT_RIVER, type RiverSpec } from '../terrain/river-course.ts';
import type { Biome } from '../terrain/biomes.ts';
import { terrainSourceOf, planetOf, isGeologicalMap, simOf, terrainLook, spaceSettingsOf, isSpaceMap, calendarOfSpace, type SpaceSettings } from '../world-model/world-settings.ts';
import type { LinkAsk } from '../domain/links.ts';
import type { OwnBodyAsk } from '../domain/own-system.ts';
import { currentRender, type GalaxyRender } from '../space/galaxy-look.ts';
import { viewsOf, flatViewOf, viewLook, globeScope, storedTerrain, exportTerrain, loadKeptViews, saveKeptViews, storedLayout, storedChart, storedScale, keptSpaceView, spaceSettingsSeen, loadKeptSpaceViews, saveKeptSpaceViews, type ViewChoice, type ViewId, type FlatView, type KeptView, type SpaceLayout, type KeptSpaceView, type SolarScale } from './map-views.ts';
import { setExportTerrain, setRealLand, setSolarLayout, setSkyLook, setSolarScale } from '../domain/commands.ts';
import { DEFAULT_SKY } from '../space/sky-look.ts';
import type { TerrainLook } from '../terrain/look.ts';
import { pictureCamera } from '../space/galaxy-picture-view.ts';
import { spaceCamera } from '../space/space-view.ts';
import { draws6, galaxyOpens } from '../space/galaxy6-view-on.ts';
import { simTerrain, simParams, simCover, simCoverFrame, simRunoff, quickPlanetCover, setFoundationProject, defaultWorkers } from './planet-engine.ts';
import { reliefFor, reliefKey, reliefLoaded, loadRelief, makeRelief, makeGround, makeLakes, bestLoaded, QUALITIES, GROUND_VERSION, reliefParts, reliefSeconds, finerFromKept, type ReliefQuality } from './planet-relief.ts';
import { REAL_LAND_SECONDS } from './real-land.ts';
import { HAND_OUTLINE, handLandOf, heightsMadeFrom, standIn } from '../world-model/hand-land.ts';
import type { PlanetLakes } from '../planet/detail/lakes.ts';
import type { ReliefMap } from '../planet/detail/relief-map.ts';
import type { RiverRain } from '../terrain/rivers.ts';
import { keyOf as contentKey } from '../planet/state/hash.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import { MAIN_BRANCH, hasDate, isBaseEvent, undated, invertDiffs, composeDiffs, type MapSpaceRow, type EventRow, type RowDiff } from '../world-model/schema.ts';
import { DEFAULT_PERIOD, type PeriodSpec } from '../domain/history-view.ts';
import { periods, periodThere } from '../domain/periods.ts';
import { setAssetBase } from '../render-engine/assets.ts';
import { lonLatToVec, type Vec3 } from '../geo-kernel/vec.ts';
import { applyPlan, type ClaimMode } from '../domain/commands.ts';
import { borderSettings, lookWith, type BorderSettings } from '../star-borders/settings.ts';
import { buildPlan, parseRecipe, DAYS_PER_YEAR, type Recipe, type PlanView } from '../star-borders/plan.ts';
import { borderScene, type BorderScene } from '../star-borders/scene.ts';
import { isStarMap, starMapSettings } from '../world-model/star-map.ts';
import { starScene, EMPTY_SCENE, type Star, type StarClass, type StarScene } from '../world-model/stars.ts';
import { ensureFonts } from '../render-engine/fonts.ts';
import { mapLook, findTheme, themeLibrary, type MapLook } from '../star-look/look.ts';
import { DEPTH_ANGLE, to3D, toFlat, opensIn3D, keepSeen, glide } from './star/depth-view.ts';
import type { CategoryId, LookValues } from '../star-look/fields.ts';
import type { RouteStop, RoutePath, PlaceKind, RegionKind } from '../world-model/routes.ts';
import type { StrokeSettings } from '../render-engine/stroke.ts';

import { type Page, type Studio, type Docks, type DockKey, PAGES, ofEvents, presents, studioOf, defaultDock, homeDock, listHome, panelOn, panelFits, panelInfo, closableOn, loadDocks, saveDocks, loadPage, savePage, TIME_STRIP, TIME_TALL, timeHeight } from './shell/studios.ts';
import { toggled } from './choose-things.ts';
import { openPanel, removePanel, holderOf, foldNode, unfoldFor, activate, heightOf, withHeight, holderById, VIEWER, type DockLayout, type PanelId } from './shell/dock.ts';
import { toolOnPage, SPACE_TOOLS, HAND_TOOLS, drawnOn } from './tools.ts';
import { forgetWidths } from './label-width.ts';
import { yearsToFit } from './timeline/rows.ts';
import type { StorySettings } from '../domain/story.ts';
import { draftsUse, writeDraft, dropDraft, keptKind, carryKept } from './drafts.ts';
import { startJob, jobFor, jobsOf, secondsLeft, sayJobsThrough, leaveProjectOk, dropNotesOf, type JobHandle } from './jobs.ts';
import type { UndoScope, UndoNow } from './undo.ts';
import { calendarNow } from './calendar-now.ts';
import { eventsBox, cameraOn, boxInView } from './event-places.ts';
import { uiFontReady } from './ui-font.ts';
import type { WhichBorder } from './looks-parts.ts';
import { forgetDiary, noteStep, noteUndone, readDiary } from './diary.ts';
import type { Thing } from '../domain/diary.ts';
/** How freehand outlines are cleaned up, at first and when put back (D207). */
export const DEFAULT_STROKE: StrokeSettings = { smoothness: 1, irregularity: 0, precision: 1.2, seed: 1 };
/** A gesture with nothing changed for this long has what it changed saved (D483: see AppStore.beginGesture). */
const GESTURE_IDLE_MS = 4000;
export type Mode = 'world' | 'present';
/** The windows that open over everything (tidy stage, D213): one name each, so a misspelt one is caught when built. */
export type DialogName =
  | 'add-cities'
  | 'add-countries'
  | 'branches'
  | 'calendar'
  | 'data-export'
  | 'data-sources'
  | 'detail-test'
  | 'prepare-heights'
  | 'poster'
  | 'event-types'
  | 'galaxy-studio'
  | 'flat-send'
  | 'flat-bring'
  | 'flat-linked'
  | 'flat-edit-in'
  | 'flat-library'
  | 'flat-look'
  | 'getting-started'
  | 'give-regions'
  | 'zones'
  | 'health'
  | 'import-borders'
  | 'label-style'
  | 'link-map'
  | 'merge'
  | 'move-events'
  | 'new-event'
  | 'new-layer'
  | 'own-body'
  | 'planet-studio'
  | 'projects'
  | 'sea-level'
  | 'settings'
  | 'shortcuts'
  | 'show'
  | 'sky-look'
  | 'solar-row'
  | 'statistics'
  | 'versions'
  | 'diary'
  // Star maps (the star-maps overhaul): adding many stars, a star list read in, a network of routes, re-centring, themes.
  | 'add-stars'
  | 'import-stars'
  | 'network'
  | 'reframe'
  | 'themes'
  | 'new-world';
/** One line of a right-click menu: an action, a heading, or a divider. */
// (shell-70, shell-116) `indent`: a line under the one before it; `note`: a few quiet words at its right (what a click does).
export type MenuItem = { label: string; run: () => void; danger?: boolean; testId?: string; shortcut?: string; disabled?: boolean; checked?: boolean; why?: string; indent?: boolean; note?: string } | { heading: string } | { colours: readonly string[]; now?: string; run: (colour: string) => void; testId?: string } | 'divider';

export type Tool = 'build' | 'select' | 'lasso' | 'polygon' | 'pen' | 'vertex' | 'place' | 'erase' | 'feature' | 'split' | 'regions' | 'reach' | 'sculpt' | 'field' | 'disaster' | 'systems' | 'lanes' | 'shape' | 'draw-pen' | 'draw-text' | 'draw-brush'
  // A star map's Territory mode (D452 on): who holds stars, border handles, treaty lines, waves, fronts, measuring.
  | 'claim' | 'handle' | 'treaty' | 'wave' | 'front' | 'measure';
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
  | { kind: 'feature'; id: string }
  /** A disaster as one thing (D363), by its id. */
  | { kind: 'disaster'; id: string }
  | { kind: 'layer'; id: string }
  /** A thing on a flat map (D381): a road, a building, an area, water, a symbol, a name, a picture. */
  | { kind: 'flat'; id: string }
  // One change of an event (D210): its animation, length, starting points and border shifts in Properties.
  | { kind: 'change'; id: string }
  /** A star on a space map (D110), by its catalogue id. */
  | { kind: 'star'; id: number }
  /** (D3060) Something drawn by hand on a galaxy's 2D map: ground, a place kept clear, a treaty line. */
  | { kind: 'ground'; id: string; spaceId: string }
  /** A river drawn on a map (D220): its points shown to be moved, its settings in Properties. */
  | { kind: 'river'; id: string; spaceId: string }
  /** (D565) Another stroke of the sculpting brush (a mountain range, an island): moved, resized or taken away. */
  | { kind: 'stroke'; id: string; spaceId: string }
  /** A group of countries (D237): what it holds in Properties, its looks (over its members') in the Looks panel. */
  | { kind: 'group'; id: string }
  /** A chapter or a theme (D674): its page in Properties. */
  | { kind: 'chapter'; id: string }
  /** A period of the timeline (D687): its page in Properties. */
  | { kind: 'period'; id: string }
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
  | { kind: 'paint'; spaceId: string; layerId: string; rings: Vec3[][]; value: string | null; sample: [number, number] | null; origin: [number, number]; snap: number; draftId?: string; give?: ReachGive; smart?: boolean }
  /** A border point dragged: moved for all time (refused with `blocked` when that would cross a border), or from the date viewed (D77). */
  | { kind: 'vertex'; spaceId: string; vertexId: number; to: Vec3; layerId?: string | null; blocked?: string | null }
  /** An area, line or point drawn with the features tool: a new feature, or a new shape for one (`reshape`). Parts in longitude, latitude. */
  | { kind: 'feature'; layerId: string; parts: Array<Array<[number, number]>>; reshape: string | null }
  /** A line drawn across a country with the Split tool and the part clicked (longitude, latitude; D76). */
  | { kind: 'split'; spaceId: string; layerId: string; line: Array<[number, number]>; pick: [number, number]; snap: number };

/**
 * Land worked out by the Advance and buffer zone tool (D222), offered like a drawing: outlined in longitude and latitude,
 * given only from the owners listed (commands.ts, giveLand), with what it is in words and the land it lies in (for the
 * picture of it on the map while it is offered).
 */
export interface ReachGive {
  polygons: Array<Array<Array<[number, number]>>>;
  onlyFrom: string[];
  /** Its step in the history of edits, and what the prompt says it is. */
  label: string;
  what: string;
  /** A new event's name to start with. */
  eventName: string;
  /** The land the outlines are cut to on the map (the owners' parcels' rings, read by the even-odd rule). */
  clip: Array<Array<[number, number]>>;
}

/**
 * A country's land to be divided among its cities (D223): the cities found on it at the date viewed (most important
 * first), those chosen, the one whose zone stays with the country, the zones worked out for the chosen (in their
 * order), and the land they are cut to on the map.
 */
export interface ZonesDraft {
  country: string;
  cities: Array<{ id: string; name: string; at: [number, number] }>;
  chosen: string[];
  keep: string | null;
  zones: Array<Array<Array<Array<[number, number]>>>> | null;
  clip: Array<Array<[number, number]>>;
}

/** Where a step was made: the map in view and the date then (D498). */
export interface StepPlace { spaceId: string; time: Instant }

/** A message (D499, messages.ts): `action` is its one thing to do about it (D498: "Show" after an Undo elsewhere). */
export type Toast = Message;

/** A line just drawn, shown adjusted by the smart brush before it is used (D148). */
export interface AdjustState {
  /** What it was drawn with. */
  tool: 'lasso' | 'pen' | 'split' | 'feature';
  /** The lines as drawn (an outline closed; the brush may give several), in longitude and latitude. */
  lines: Array<{ stroke: Array<[number, number]>; closed: boolean }>;
  /** Points the adjusted line must pass through (clicked, or drawn with Alt held). */
  pins: Array<[number, number]>;
  /** The strategic brush: your side, left (1) or right (-1) of a line as drawn; an outline's inside is always yours. */
  side: 1 | -1;
  /** The adjusted lines, in longitude and latitude (null while being worked out). */
  result: Array<Array<[number, number]>> | null;
  /** How many stretches of line the adjusted lines follow, and what could not be had yet. */
  followed: number;
  missing: string[];
}

/** (D496) The notice's words when the service was found stopped before any change was lost. */
export const SERVICE_STOPPED = 'Map Maker\'s background service has stopped answering.';

/** A page with what was chosen on it (journeys-25): where a jump came from. */
export interface Stay { page: Page; selection: Selection | null; multi: AppStore['multi'] }

export class AppStore {
  version = 0;
  private listeners = new Set<() => void>();
  appVersion = '';
  /** (D499) The installed app, not the browser version. */
  appDesktop = false;
  /** (D499, feedback-10) The projects could not be read at the start: why (the start says so, with Try again). */
  appUnreachable: string | null = null;
  projectsDir = '';
  projects: ProjectInfo[] = [];
  projectId: string | null = null;
  projectDir = '';
  world: World | null = null;
  /** History as the timeline being viewed has it (see branch). */
  engine: Engine | null = null;
  /** The timeline being viewed and edited (D150): the main timeline ('main') or a branch's id. Remembered per project. */
  branch: string = MAIN_BRANCH;
  /** An engine for each timeline looked at (the one viewed, a shot's, the other side of a comparison), kept while the project is open. */
  private engines = new Map<string, Engine>();
  /** (D9018) Whose land is seen at a place of the map open (null: nobody's): while borders are on their way there, as the last picture has it; else as the record says. */
  ownerSeen(lon: number, lat: number, layerId: string = this.layerId): string | null {
    if (!this.engine || !layerId) return null;
    const seen = this.renderer.ownerShown(this.engine, this.spaceId, layerId, lon, lat, this.historyPlay.on ? undefined : this.time);
    return seen !== undefined ? seen : this.engine.valueAtPoint(this.spaceId, layerId, lonLatToVec(lon, lat), this.time);
  }
  /** History as a timeline has it (a branch that no longer exists: the main timeline). */
  engineFor(branch: string | undefined | null): Engine {
    const w = this.world;
    if (!w) throw new Error('No project is open.');
    const id = branch && (branch === MAIN_BRANCH || w.get('branch', branch)) ? branch : MAIN_BRANCH;
    let e = this.engines.get(id);
    if (!e) this.engines.set(id, (e = new Engine(w, id)));
    return e;
  }
  /** View and edit another timeline (D150). */
  setBranch(branch: string) {
    if (!this.world) return;
    this.useBranch(branch);
    this.notify();
  }
  private useBranch(branch: string) {
    const w = this.world!;
    const id = branch === MAIN_BRANCH || w.get('branch', branch) ? branch : MAIN_BRANCH;
    this.branch = id;
    w.branch = id;
    this.engine = this.engineFor(id);
  }
  journal: JournalState = { head: 0, canUndo: false, canRedo: false, undoLabel: null, redoLabel: null };
  mode: Mode = 'world';
  /**
   * The page worked in (S1, D234): Map Studio, History, Timeline, Looks, or Presentation's Shots or Export. Read it
   * with `pageNow`: the mode can be changed from elsewhere (a search result opens the world).
   */
  page: Page = loadPage();
  /** The page Presentation opens on: the one last used of its two; (D10000) and the Timeline: its events, or the story line. */
  presentPage: Page = 'shots';
  timelinePage: Page = 'timeline';
  /** Each page's arrangement of panels, and the one saved for it (kept on this computer). */
  docks: Docks = loadDocks();
  /** The page being worked in: the one chosen, or the nearest that fits the mode. */
  pageNow(): Page {
    const p = this.page;
    if (this.mode === 'present') return presents(p) ? p : presents(this.presentPage) ? this.presentPage : 'shots';
    return presents(p) ? 'history' : p;
  }
  /** (D691) At the story's events, with a map only as a small one beside them: the Timeline page, the story line too. */
  atEvents(): boolean { return this.mode !== 'present' && ofEvents(this.pageNow()); }
  studioNow(): Studio { return studioOf(this.pageNow()); }
  /** The tool last in hand in each page with tools (Map Studio's are the ground's, History's the history's, D235). */
  private toolOf: Record<'map' | 'history' | 'looks', Tool> = { map: 'select', history: 'select', looks: 'select' };
  setPage(p: Page) {
    const from = this.pageNow();
    // (A session opens on the page last worked in on the world: never in Presentation.)
    const present = studioOf(p) === 'present';
    if (!present) savePage(p);
    // (In pages that do not draw on the map, the map only chooses and inspects: Select. Each page that draws takes
    // up again the tool last in hand there.)
    // (D519, session-9) Not the Characters & cities tool: back from another page a click meant to choose would place.
    if (from === 'map' || from === 'history' || from === 'looks') this.toolOf[from] = this.tool === 'place' && from !== p ? 'select' : this.tool;
    const tool: Tool = (p === 'map' || p === 'history' || p === 'looks') && toolOnPage(this.toolOf[p], p) ? this.toolOf[p] : 'select';
    // (A page chosen by hand: no way back is offered from it.)
    const back = { cameFrom: null, ...(present ? { presentPage: p } : studioOf(p) === 'timeline' ? { timelinePage: p } : {}) };
    if (presents(p)) this.set({ page: p, tool, ...back, ...(this.mode === 'present' ? {} : { mode: 'present' as const, historyPlay: { ...this.historyPlay, on: false } }) });
    else this.set({ page: p, tool, ...back, ...(this.mode === 'world' ? {} : { mode: 'world' as const, presentCamera: null, playing: false }) });
    // (D518, journeys-22) Back on the world after a shot of another map was chosen: said once, with the way back.
    const was = this.shotMapFrom;
    if (!present && was) {
      this.shotMapFrom = null;
      const here = this.world?.get('map_space', this.spaceId), back = this.world?.get('map_space', was);
      if (here && back && was !== this.spaceId) this.toast(`Now on ${here.name}, from the shot`, 'info', { label: `Back to ${back.name}`, run: () => this.switchSpace(was) });
    }
  }
  /** (D518, journeys-22) The map worked on before a shot of another map was chosen (said on coming back). */
  private shotMapFrom: string | null = null;
  /**
   * (D518, journeys-2) A shot chosen: a shot of another map makes that map the one worked on fully, its layer with it,
   * as the map chooser does (before, only half: History's brush was refused and clicks found no country).
   */
  chooseShot(id: string, spaceId: string | undefined, patch: Partial<AppStore> = {}) {
    const to = spaceId && this.world?.get('map_space', spaceId) ? spaceId : this.spaceId;
    if (to !== this.spaceId) { const from = this.spaceId; this.switchSpace(to); this.shotMapFrom ??= from; }
    this.set({ shotId: id, shotFrame: 0, presentCamera: null, ...patch });
  }
  /**
   * (journeys-25, D497) Where a jump to another page came from (the buttons marked ↗, Design…, Set up this map…), with
   * what was chosen there: the button before the map's name returns to it at once. A page chosen by hand forgets it.
   */
  cameFrom: Stay | null = null;
  /**
   * (D678) The way back through everything opened, a step at a time (Alt+←, Alt+→, the mouse's Back and Forward buttons, the
   * link at the top of a page opened from another): the room, the map, what was chosen, the date and the view as they were left.
   */
  readonly trail = new Trail();
  private walking = false;
  private stepNow(): Step {
    const present = this.mode === 'present';
    return { ...(this.home ? { home: this.home, reading: this.reading } : {}), page: this.pageNow(), space: this.spaceId, branch: this.branch, shot: present ? this.shotId : null, selection: this.world ? opened(this.world, this.selection) : null, multi: this.multi, time: this.time, camera: present ? null : this.cameras.get(this.cameraKey()) ?? null };
  }
  private stands = (to: Step): boolean => {
    const w = this.world;
    return !!w && (!to.space || !!w.get('map_space', to.space)) && (to.branch === MAIN_BRANCH || !!w.get('branch', to.branch)) && (!to.shot || !!w.get('sequence', to.shot)) && (!to.selection || !!opened(w, to.selection));
  };
  /** (In Plan nothing is opened: its notes keep their own places.) */
  private get atPlan(): boolean { return typeof document !== 'undefined' && document.documentElement.classList.contains('planning'); }
  private seeStep(): void { if (this.world && !this.walking && !this.atPlan) this.trail.see(this.stepNow(), performance.now()); }
  private goTo(to: Step, anew = false, there?: () => void): void {
    const { page, space, branch, shot, selection, multi, time, camera } = to;
    this.walking = true;
    try {
      if (page !== this.pageNow()) this.setPage(page);
      if (space && space !== this.spaceId) this.openMap(space);
      if (branch !== this.branch) this.setBranch(branch);
      there?.();
      this.set({ selection, multi, time, home: to.home ?? null, reading: to.reading ?? '', ...(shot && shot !== this.shotId ? { shotId: shot, shotFrame: 0, presentCamera: null } : {}) });
      if (camera) this.setCamera(camera);
    } finally { this.walking = false; }
    if (anew) this.seeStep(); else this.trail.stand(this.stepNow());
  }
  /** One step back (-1) or forward (1); false: there is none. */
  walk(by: -1 | 1): boolean {
    const to = this.world && !this.atPlan ? this.trail.go(by, this.stepNow(), this.stands) : null;
    if (to) this.goTo(to);
    return !!to;
  }
  /** (D681) One of the things opened before, opened again as it was left. */
  canRevisit(to: Step): boolean { return this.stands(to); }
  revisit(to: Step): void { if (this.world && !this.atPlan && this.stands(to)) this.goTo(to, true); }
  /** (D682) To a place kept (a saved view), as something opened; `there`: what else is put as it was, once its map is open. */
  visit(to: Step, there?: () => void): void { if (this.world && !this.atPlan && this.stands(to)) this.goTo(to, true, there); }
  canWalk(by: -1 | 1): boolean { return !!this.world && !this.atPlan && this.trail.can(by, this.stepNow(), this.stands); }
  /** The page whose link opened the one shown now. */
  linkedFrom(): Step | null { const from = this.world ? this.trail.from(this.stepNow()) : null; return from && this.stands(from) ? from : null; }
  /** Another thing's page opened by a link (and the date brought to it, where one is given): the page left is offered at its top. */
  follow(selection: Selection, time?: Instant | null): void {
    this.trail.linking = true;
    this.set({ selection, multi: null, ...(time ? { time } : {}) });
  }
  private stay(): Stay { return { page: this.pageNow(), selection: this.selection, multi: this.multi }; }
  private stayAt(to: Stay): void {
    const w = this.world, sel = to.selection;
    const there = !sel || !w || !(sel.kind === 'entity' || sel.kind === 'event') || !!w.get(sel.kind, sel.id);
    this.setPage(to.page);
    this.set({ selection: there ? sel : null, multi: there ? to.multi : null });
  }
  /**
   * (D683) The project's home (ui/home/), laid over the room worked in, which waits under it as it is: its front page, or
   * the story to read (`reading`: a chapter of it, '' the whole). Whatever is opened from it takes its place (`set`).
   */
  home: Home | null = null;
  reading = '';
  openHome(reading?: string): void {
    if (!this.world?.rows('map_space').length) return;
    const p = this.historyPlay;
    if (this.timePlaying) this.stopPlay();
    this.set({ home: reading === undefined ? 'project' : 'read', reading: reading ?? '', bare: false, playing: false, contextMenu: null, ...(p.on ? { historyPlay: { ...p, on: false } } : {}) });
  }
  /** Where the project was last left (home/left.ts), until a room of it is gone into; and what is kept of it with the view. */
  leftOff: LeftOff | null = null;
  whereLeft: (() => LeftOff | null) | null = null;
  /** The project opened from the projects window: in the room it was left in, or on its home (home/left.ts). */
  opensOn: (() => void) | null = null;
  /** The story put away: back to where it was opened from. */
  leaveReading(): void {
    const step = this.trail.goTo((x) => x.home !== 'read' && this.stands(x));
    if (step) this.goTo(step); else this.openHome();
  }
  /** To another page by a jump: the way back is kept. */
  jumpTo(p: Page): void {
    const here = this.stay();
    this.setPage(p);
    if (here.page !== this.pageNow()) this.set({ cameFrom: here });
  }
  /**
   * (D508, properties-10) A tool asked for from a panel ("Draw territory for…", "Place on the map…"): in hand here where
   * the page has it; elsewhere (the Timeline, Map Studio) History opens with it in hand.
   */
  takeTool(patch: Partial<AppStore> & { tool: Tool }): void {
    const page = this.pageNow();
    if (page !== 'history' && !(page === 'map' || page === 'looks' ? toolOnPage(patch.tool, page) : false)) this.jumpTo('history');
    this.set(patch);
  }
  /** Back to the page a jump came from, whatever was opened since (Alt+→ then goes through that again). */
  goBack(): boolean {
    const to = this.cameFrom;
    if (!to || !this.world) return false;
    const step = this.trail.goTo((s) => s.page === to.page && JSON.stringify(s.selection) === JSON.stringify(opened(this.world!, to.selection)) && this.stands(s));
    if (step) this.goTo(step); else this.stayAt(to);
    return true;
  }
  /** A studio opened: its page (Presentation: the one of its two last used). */
  setStudio(st: Studio) { this.setPage(st === 'present' ? this.presentPage : st === 'timeline' ? this.timelinePage : st); }
  /** The arrangement of panels of the page worked in. */
  dockNow(): DockLayout { return this.docks[this.dockKey()].live; }
  /** (D530, mapstudio-88) Which arrangement is in use: the page's, or Map Studio's on a flat or city map. */
  dockKey(page: Page = this.pageNow()): DockKey { return page === 'map' && this.world?.get('map_space', this.spaceId)?.kind === 'plane' ? 'map-flat' : page; }
  /** Changes the arrangement of the page worked in (kept on this computer). */
  setDock(layout: DockLayout, page: Page = this.pageNow()) {
    const k = this.dockKey(page);
    this.docks = { ...this.docks, [k]: { ...this.docks[k], live: layout } };
    saveDocks(this.docks);
    this.set({});
  }
  /** Save workspace: the page's arrangement now becomes the one Reset returns to. */
  saveWorkspace() {
    const p = this.pageNow(), k = this.dockKey();
    this.docks = { ...this.docks, [k]: { ...this.docks[k], saved: this.docks[k].live } };
    saveDocks(this.docks);
    this.toast(`The layout of ${PAGES.find((x) => x.id === p)!.name} is kept: Reset workspace returns to it.`);
    this.set({});
  }
  /** Reset workspace: back to the arrangement saved (or, with `original` or none saved, to the page's first). */
  resetWorkspace(original = false) {
    const k = this.dockKey(), d = this.docks[k];
    this.docks = { ...this.docks, [k]: { live: !original && d.saved ? d.saved : defaultDock(k), saved: original ? null : d.saved } };
    saveDocks(this.docks);
    this.set({});
    // (shell-17, D553) Said, with Undo: the panels as they were (and the kept layout, which the first layout forgets).
    this.toast(original ? (d.saved ? 'The first layout, and the kept one forgotten.' : 'The first layout.') : d.saved ? 'Back to your kept layout.' : 'The first layout.', 'info', { label: 'Undo', run: () => {
      this.docks = { ...this.docks, [k]: d };
      saveDocks(this.docks);
      this.set({});
    } });
  }
  /** A panel opened (or brought to the front) in the page worked in. */
  openPanel(id: PanelId) {
    const page = this.pageNow();
    if (!panelOn(id, page) || !panelFits(id, page, this.world?.get('map_space', this.spaceId))) return;
    // (Where it lies at first, or where it goes in the page though not there at first: History's timeline, D244.)
    const k = this.dockKey(page), first = this.docks[k].saved ?? defaultDock(k);
    // (A panel asked for is never left in a folded column, D501; (D677) nor the full Timeline in a strip.)
    const l = unfoldFor(openPanel(this.dockNow(), id, holderOf(first, id) ? first : homeDock(k)), id), low = id === 'timeline' && holderOf(l, id)?.panels.includes('timebar') && heightOf(l, id) < TIME_TALL;
    this.setDock(low ? withHeight(l, id, this.timeWas()) : l);
    // (shell-20, D553) Nor in a group folded down to its tabs.
    const h = holderOf(this.dockNow(), id);
    if (h && 'size' in h && this.groupShut(h.panels[0])) this.shutGroup(h.panels[0], false);
    this.asideFor([id]);
  }
  /** (D677) History's timeline folded to a line of time, or opened again as high as it was. */
  foldTime(folded: boolean) {
    const l = this.dockNow(), h = heightOf(l, 'timebar');
    if (folded && h >= TIME_TALL) try { localStorage.setItem('mapmaker.timeHeight', String(h)); } catch { /* as high as at first, then */ }
    this.setDock(withHeight(l, 'timebar', folded ? TIME_STRIP : this.timeWas()));
  }
  private timeWas(): number { try { return Math.max(TIME_TALL, Number(localStorage.getItem('mapmaker.timeHeight')) || timeHeight()); } catch { return timeHeight(); } }
  /** (D674) A list opened: its own panel where that is open, else the one of the five lists that holds it. */
  openList(id: PanelId) { this.openPanel(listHome(id, (p) => this.panelOpen(p))); }
  /** (D501) A side column of the page worked in folded to a thin strip, or opened again (kept with the layout). */
  foldColumn(nodeId: string, folded: boolean) { this.setDock(foldNode(this.dockNow(), nodeId, folded)); if (!folded) this.asideFor(holderById(this.dockNow(), nodeId)?.panels ?? []); }
  /** (D685) The page of what is chosen, asked for on the Timeline page with nothing chosen: there until closed. */
  private asideFor(panels: PanelId[]) { if (this.pageNow() === 'timeline' && !this.asideAsked && !this.selection && !this.multi && panels.some((p) => p === 'properties' || p === 'looks')) this.set({ asideAsked: true }); }
  /**
   * (D501) The map alone: every panel and bar but the map (or the shot's preview, or a star map) out of sight, until the
   * same key (\) or "Show the panels" brings them back. Only how the screen is shown: nothing of the layout changes.
   */
  bare = false;
  /** (D530, mapstudio-58) Map Studio's "Ground only": the history on the map out of sight while working there. */
  groundOnly = false;
  /** (mapstudio-119) Add today's cities opened from What is shown: its rules to start from. */
  citiesStart: import('../domain/places.ts').CityFilter | null = null;
  toggleBare() { this.set({ bare: !this.bare }); }
  /** (D450) The map in front, where the gallery of new maps stood before it. */
  showMap() { if (this.panelOpen('gallery')) this.openPanel('viewer'); }
  /** A panel closed (the viewer stays: it can be moved, not closed). */
  closePanel(id: PanelId) { if (closableOn(id, this.pageNow())) { this.asideAsked = false; this.setDock(removePanel(this.dockNow(), id)); } }
  /**
   * (shell-21, D553) One panel filling the panels' area (a double-click on its tab), until a double-click again; only how
   * the screen is shown, as `bare`: nothing of the layout changes.
   */
  bigPanel: PanelId | null = null;
  toggleBigPanel(id: PanelId) { this.set({ bigPanel: this.bigPanel === id ? null : id }); }
  /** (shell-22, D553) A floating panel put back in its place in the page's arrangement. */
  putBack(id: PanelId) { this.setDock(removePanel(this.dockNow(), id)); this.openPanel(id); }
  /**
   * (shell-20, shell-26, D553) Groups folded down to their row of tabs, by page and the group's first panel (kept on this
   * computer). History's Looks is folded while nothing is chosen, unless opened or folded by hand.
   */
  shutGroups: Record<string, boolean> = (() => { try { return JSON.parse(localStorage.getItem('mapmaker.shutGroups') ?? '{}') ?? {}; } catch { return {}; } })();
  groupShut(first: PanelId): boolean {
    const k = `${this.pageNow()}|${first}`;
    return this.shutGroups[k] ?? (k === 'history|looks' && !this.selection);
  }
  shutGroup(first: PanelId, shut: boolean) {
    this.shutGroups = { ...this.shutGroups, [`${this.pageNow()}|${first}`]: shut };
    try { localStorage.setItem('mapmaker.shutGroups', JSON.stringify(this.shutGroups)); } catch { /* kept for this visit only */ }
    this.set({});
  }
  /** Whether a panel is open in the page worked in. */
  panelOpen(id: PanelId): boolean { return !!holderOf(this.dockNow(), id); }
  /** What is typed in each list's filter (by panel). */
  listFilters: Record<string, string> = {};
  /** (D674) The Story list: by chapter or by date (kept with the project on this computer), and only the events with nothing drawn. */
  storyBy: 'chapter' | 'date' = 'chapter';
  /** (D675) How the Cast lists the countries: by the date viewed, or all by name in the user's groups (null: as suits the project); and those on the map the largest first. */
  castBy: 'date' | 'name' | null = null;
  /** (D7009) The order of the Library; null: by groups once there is one, else by kind. */
  libraryBy: 'groups' | 'kinds' | 'looks' | null = null;
  castLargest = false;
  /** (D677) History's timeline: which countries have a row on it, and in what order (kept with the project on this computer). */
  timeRows: RowsOf = 'view';
  timeRowsBy: 'change' | 'name' = 'change';
  /** (D676) The lists narrowed to what is on the map in view, for this visit. */
  listInView = false;
  storyUndrawn = false;
  /** The timeline (D201): whether dragging snaps, and what is looked for among its events. */
  timelineSnap = true;
  /** (D688) How the Timeline page has the events: as rows of the story, or a line for each; kept with the project. */
  timelineAs: 'story' | 'list' = 'story';
  /** What the lines of its list are in order of: 'date', 'name', or a column (`timeline/columns.ts`). */
  timelineSort: { by: string; down: boolean } = { by: 'date', down: false };
  /** (D690) What they stand under: 'chapter', 'type', 'status', or 'period:' and the row of periods. */
  timelineGroup = 'chapter';
  /** (D690) What the List shows only the events of (null: all of them); while the project is open. */
  timelineAsk: Ask | null = null;
  /** (D519, storyline-19) Each story line's zoom (its room between moments), kept with the project's view. */
  storySteps: Record<string, number> = {};
  /** (D519, session-10) Cities placed with the Characters & cities tool stand from the beginning. */
  placeFromStart = false;
  /** (D10001) How every story line is seen: fixed, as a sheet of paper nearer or farther, or laid anew as one zooms; and how large each was seen when fixed. Kept with the project's view. */
  storyFixed = false;
  storyScales: Record<string, number> = {};
  /** (D649) `scale`: the story line seen smaller than drawn (below 1), to have it all in view; missing: as drawn. (Fixed: nearer or farther, D10001.) */
  story: { step: number; scale?: number } = { step: 150 };
  /**
   * The story line viewed (D379; null: the project's first, or a new one at the first change), its settings while a
   * slider is dragged (not yet saved), the tool in hand on it, the thing placed on it that is chosen (or `line:<id>`),
   * the design panel's page, and whether reference pictures are shown.
   */
  storyId: string | null = null;
  storyDraft: StorySettings | null = null;
  storyTool: 'select' | 'note' | 'text' | 'link' = 'select';
  storyItem: string | null = null;
  /** (storyline-16) Several things placed chosen at once (Ctrl+click, a box): counts only while it holds `storyItem`. */
  storyMany: string[] = [];
  storyTab: 'look' | 'chosen' | 'added' = 'look';
  storyRefs = true;
  /** The story line as laid out (for the tests, to fit it in view and to bring an event into view). */
  storyLaid: { /** (D10001) Fixed: how large it is seen whole, and at the least. */ sheet?: { whole: number; least: number }; stops: Array<{ id: string; line: string; kind: string; x0: number; x1: number; y: number; within: number; gathered?: string[] }>; grounds: Array<{ id: string; x0: number; x1: number; y0: number; y1: number }>; lines: Array<{ id: string; y: number }>; /** (D623) */ sections?: Array<{ id: string; x0: number; x1: number; row: number }>; top?: number; paths: number; strands: number; gaps: number; bridges: number; /** (D629) Where lines meet, the lines' order, how tangled they are. */ meets?: number; order?: string[]; tangles?: () => { crossings: number; bends: number }; ox: number; oy: number; width: number; height: number; moments: number; view: { w: number; h: number }; /** (D649) Seen smaller than drawn (below 1). */ scale?: number; /** (D691) A timeline: how the whole of it is fitted in view (`all`: every row too). */ whole?: (all: boolean) => { step: number; scale: number }; crossings?: () => { stems: number; bends: number; which: string[] }; xOf?: (t: number) => number; /** (D627) The date at a place along the story line. */ tOf?: (x: number) => number; /** (D636) Fitted, the length shown; the drawing's size as saved; its rows; turned down; a point of the view on the story line, and back. */ fit?: number; drawn?: { w: number; h: number }; rows?: number; /** (D642) Where each row's top is drawn, and where the last ends. */ rowTops?: number[]; rowEnd?: number; down?: boolean; place?: (sx: number, sy: number) => { t: number; y: number }; screenOf?: (x: number, y: number) => { x: number; y: number } } | null = null;
  /** Move everything after (D245): moving an event, or its end, moves the events after it by as much. */
  timelineRipple = false;
  /**
   * (D575, timeline-48, -110) The timeline's rare display choices, from the ☰ at its bar's end (kept on this computer):
   * bars in their type's colour or their group's, and the strip of changes' Branches row shown or not.
   */
  /** (D575, timeline-34) The event under the pointer on the Timeline's tracks (its places lit on the small map). */
  timelineHover: string | null = null;
  /**
   * (D580, feedback-19, -22) Land outlined on the map for a while: the land a stroke left because it is locked, the land
   * of a History Health problem while its row is pointed at. `until`: when it goes (ms, performance.now), or kept.
   */
  mapOutline: { spaceId: string; faces: number[]; colour: string; until: number | null } | null = null;
  /** Land outlined for `ms` (D580, feedback-19): then it goes by itself. */
  flashOutline(spaceId: string, faces: number[], colour = '#ff5a5a', ms = 2500) {
    if (!faces.length) return;
    const mo = { spaceId, faces, colour, until: performance.now() + ms };
    this.set({ mapOutline: mo });
    setTimeout(() => { if (this.mapOutline === mo) this.set({ mapOutline: null }); }, ms + 50);
  }
  /**
   * (D580, feedback-24) History Health problems marked "This is meant": out of the count, shown again on asking. Kept
   * on this computer for each project (the project itself does not change).
   */
  meantProblems: string[] = [];
  static problemKey(c: { kind: string; effectId: string; otherEventId?: string }) { return `${c.kind}|${c.effectId}|${c.otherEventId ?? ''}`; }
  private meantLoadedFor: string | null = null;
  meant(): Set<string> {
    const id = this.projectId ?? '';
    if (this.meantLoadedFor !== id) { this.meantLoadedFor = id; try { this.meantProblems = JSON.parse(localStorage.getItem(`mapmaker.meant.${id}`) ?? '[]') ?? []; } catch { this.meantProblems = []; } }
    return new Set(this.meantProblems);
  }
  setMeant(key: string, on: boolean) {
    const now = this.meant();
    if (on) now.add(key); else now.delete(key);
    this.meantProblems = [...now];
    try { localStorage.setItem(`mapmaker.meant.${this.projectId ?? ''}`, JSON.stringify(this.meantProblems)); } catch { /* kept for this session */ }
    this.problems.revision = -1;
    this.notify();
  }
  /** The problems not marked "This is meant". */
  liveConflicts() { const m = this.meant(); return this.engine ? this.engine.conflicts.filter((c) => !m.has(AppStore.problemKey(c))) : []; }
  /** (D685) In the colour of their chapter, unless their type's was chosen. */
  timelineBarsBy: 'type' | 'group' = (() => { try { return localStorage.getItem('mapmaker.timeline.barsBy') === 'type' ? 'type' : 'group'; } catch { return 'group'; } })();
  /** (D685) On the Timeline page, the column of what is chosen asked for by hand: it stays with nothing chosen. */
  asideAsked = false;
  timelineBranchRow = (() => { try { return localStorage.getItem('mapmaker.timeline.branchRow') !== 'off'; } catch { return true; } })();
  setTimelineDisplay(v: { barsBy?: 'type' | 'group'; branchRow?: boolean }) {
    try {
      if (v.barsBy) localStorage.setItem('mapmaker.timeline.barsBy', v.barsBy);
      if (v.branchRow !== undefined) localStorage.setItem('mapmaker.timeline.branchRow', v.branchRow ? 'on' : 'off');
    } catch { /* kept for this visit only */ }
    this.set({ ...(v.barsBy ? { timelineBarsBy: v.barsBy } : {}), ...(v.branchRow !== undefined ? { timelineBranchRow: v.branchRow } : {}) });
  }
  /** The Looks studio's stage (D249): the thing designed drawn alone, the other countries muted. */
  stageAlone = false;
  /** (D7010) Of several things chosen on the Looks page, those whose marks on the map are away: the pointer is in the Looks panel (look-marks.ts). */
  marksOff: string | null = null;
  /** (D533, looks-13) An effect shown on countries before it is given: while the pointer rests on its row, or it is dragged over one. */
  fxPreview: { item?: EffectItem; ids: string[]; over?: Restyle } | null = null;
  /** (D533, looks-9, -60) On the Looks page, a look of the whole map designed instead of a thing: all labels, all cities, the map itself. */
  designAll: 'labels' | 'cities' | 'people' | 'map' | 'borders' | 'terrain' | 'changes' | 'strikes' | `look:${string}` | null = null; // (D7004: a look with a name, by its id)
  /** (D7003) Border changes designed on the map itself; else alone, on the stage (change-stage.ts). */
  changeOnMap = false;
  /** (D7001) The part of the thing designed that is open in the Looks panel, kept from one thing to the next; and which of its borders. */
  lookPart = 'fill';
  lookBorder: WhichBorder = 'all';
  /** (D533, looks-91) The part of the thing designed lit on the map while the pointer rests on it in Parts. */
  partLit: string | null = null;
  /** (D533, looks-81) The design tool used last (a new drawing begins with it). */
  lastDesignTool: 'shape' | 'draw-pen' | 'draw-brush' | 'draw-text' | null = null;
  /** The drawing designed (S8, D251): of the country chosen, the one chosen among its parts (null: the country itself). */
  drawingId: string | null = null;
  /** What the Shapes tool draws. */
  shapeKind: ShapeKind = 'rectangle';
  /** The line and fill a new drawing is made with (until one is chosen, whose own the tools then use). */
  drawNew: { stroke: DrawStroke | null; fill: string | null } = keptSetting('mapmaker.drawNew', { stroke: { color: '#f4efe2', width: 3 }, fill: NEW_DRAWING.fill }); // (D534, looks-87: a first line that shows on the map)
  /** How the Text tool writes (D253): the size, font, weight and slant of the next text. */
  textStyle: { size: number; font: string; weight: number; italic: boolean } = keptSetting('mapmaker.textStyle', { size: NEW_TEXT.size, font: NEW_TEXT.font, weight: NEW_TEXT.weight, italic: NEW_TEXT.italic });
  timelineFind = '';
  /** The timeline's tracks as last laid out (pixels from the left edge of its picture; `top`: where the first begins). Not watched. */
  timelineLaid: { readonly tracks: Array<{ id: string; y: number; height: number; folded: boolean; line: number; look: string; bars: Array<{ ids: string[]; x0: number; x1: number }> }>; top: number; span?: [number, number] | null; /** (D687) The periods over them, in the window. */ readonly periods?: Array<{ id: string; says: string; x0: number; x1: number; y: number; h: number }> } | null = null;
  /** The marks of the timeline's strip of every change (D376), for the tests. */
  spaceId = '';
  layerId = '';
  time: Instant = gregorian.fromCivil({ year: 2000 });
  tool: Tool = 'select';
  selection: Selection = null;
  paintValue: string | null = null;
  /** (D3060) On a galaxy's 2D map: the brush and the shape take away what was drawn by hand, until somebody is chosen in Give to. */
  groundTakes = false;
  /** (D578, history-96) The countries last given land to (newest first), shown first in Give to (kept on this computer, by project). */
  recentOwners: string[] = [];
  private loadRecentOwners(): string[] { try { return JSON.parse(localStorage.getItem(`mapmaker.recentOwners.${this.projectId ?? ''}`) ?? '[]') ?? []; } catch { return []; } }
  /**
   * Several things chosen at once in the lists (Ctrl or Shift + click): countries, cities and
   * characters, or events (D7005: areas, lines and points too). Right-click and the Delete key act on all of them.
   */
  multi: { kind: 'entity' | 'event' | 'change' | 'feature'; ids: string[] } | null = null;
  /** (D7009) On the Looks page: those of the other table chosen with them (choose-things.ts). Gone with any other choice, and off the page. */
  also: { kind: 'entity' | 'feature'; ids: string[] } | null = null;
  /** The right-click menu that is open. */
  /** A menu open at a place: a right-click menu, or one of the menu bar (`bar`: which). */
  menu: { x: number; y: number; title?: string; items: MenuItem[]; bar?: string } | null = null;
  /** Folded groups and countries in the lists (remembered per project). */
  collapsed: string[] = [];
  /** An effect being dragged from the Effects panel (D238): the country under it on the map, outlined there. */
  effectHover: string | null = null;
  /** (D7006) A look in hand (look-hand.ts): what is pressed in a list is given it, not chosen. Whether it took the press. */
  inHand: ((on: 'entity' | 'feature' | 'group' | 'layer', id: string) => boolean) | null = null;
  /**
   * In Presentation, where a change in the Looks panel goes (D239): everywhere (the project, every shot and the working
   * map) or to the shot open only (kept in its settings, ShotSettings.restyle).
   */
  looksScope: 'everywhere' | 'shot' = 'everywhere';

  /** The shot the Looks panel changes for itself alone (D239): in Presentation, with a shot open and This shot only chosen. */
  looksShot(): { id: string; settings: ShotSettings } | null {
    if (this.mode !== 'present' || this.looksScope !== 'shot' || !this.shotId || !this.world) return null;
    const row = this.world.get('sequence', this.shotId);
    const settings = row ? parseJSON<ShotSettings | null>(row.settings, null) : null;
    return row && settings ? { id: row.id, settings } : null;
  }

  /**
   * The world as the Looks panel reads it (D239): with the shot's own looks when it changes those (and its keyed settings
   * at the frame shown, D240), else the world.
   */
  get lookWorld(): World | null {
    const sh = this.looksShot();
    return sh && this.world ? shotLooksAt(this.world, sh.settings, this.shotFrame) : this.world;
  }

  /** The keyed setting whose field is being edited in the Looks panel (D240): a change made there puts a key at the frame. */
  keyEditing: string | null = null;

  /** The shot open (in Presentation): its row and settings. */
  openShot(): { id: string; name: string; settings: ShotSettings } | null {
    if (this.mode !== 'present' || !this.shotId || !this.world) return null;
    const row = this.world.get('sequence', this.shotId);
    const kept = row ? parseJSON<ShotSettings | null>(row.settings, null) : null, settings = kept && filmNow(this.world, this.engineFor(kept.branch), kept);
    return row && settings ? { id: row.id, name: row.name, settings } : null;
  }

  /** The shot open with its keyed settings changed (D240): one undo step. */
  setShotKeys(next: LookTrack[], label: string): void {
    const sh = this.openShot();
    if (!sh) return;
    this.execute((wd) => ({ ...updateSequence(wd, sh.id, { settings: { ...sh.settings, keys: next.length ? next : undefined } }), label }));
  }

  /**
   * A change of looks (D239): as execute, everywhere; for the shot alone, made on the world with the shot's own looks
   * laid on it for a moment, then taken away again, what it changed kept in the shot's settings (one undo step).
   */
  executeLooks<T>(fn: (w: World, e: Engine) => CommandResult<T>): T | undefined {
    const sh = this.looksShot();
    if (!sh) return this.execute(fn);
    const w = this.world, e = this.engine;
    if (!w || !e) return undefined;
    const before = restyleOf(sh.settings.restyle), tracks = tracksOf(sh.settings.keys), frame = this.shotFrame;
    // (Laid as the shot shows them at the frame: a keyed setting changed gets a key there, D240.)
    const lay = restyleDiffs(w, before, tracks, frame);
    let r: CommandResult<T>;
    w.applyDiffs(lay.apply);
    try {
      r = fn(w, e);
    } catch (err) {
      w.applyDiffs(lay.undo);
      this.toast((err as Error).message, 'refusal');
      this.notify();
      return undefined;
    }
    w.applyDiffs(invertDiffs(r.diffs));
    w.applyDiffs(lay.undo);
    let next: { restyle: Restyle; tracks: LookTrack[] };
    try { next = looksAfter(before, tracks, r.diffs, frame, this.keyEditing); } catch (err) { this.toast((err as Error).message, 'refusal'); this.notify(); return undefined; }
    const keyed = JSON.stringify(next.tracks) !== JSON.stringify(tracks);
    this.execute((wd) => ({ ...updateSequence(wd, sh.id, { settings: { ...sh.settings, restyle: next.restyle, keys: next.tracks.length ? next.tracks : undefined } }), label: `${r.label} (${keyed ? `a key at frame ${frame + 1}` : 'this shot only'})` }));
    return r.result;
  }
  /** The ids chosen now: the several chosen, else the one selected (of that kind). */
  chosen(kind: 'entity' | 'event' | 'change' | 'feature'): string[] {
    if (this.also?.kind === kind) return this.also.ids;
    if (this.multi?.kind === kind && this.multi.ids.length) return this.multi.ids;
    return this.selection?.kind === kind ? [this.selection.id] : [];
  }
  /** A click on a row of a list: plain (select it), Ctrl (add or remove it), Shift (a run from the last one). */
  pick(kind: 'entity' | 'event' | 'change' | 'feature', id: string, e: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean }, order: string[]): void {
    if ((kind === 'entity' || kind === 'feature') && this.inHand?.(kind, id)) return;
    if (e.shiftKey && this.pickAnchor && order.includes(this.pickAnchor)) {
      const a = order.indexOf(this.pickAnchor), b = order.indexOf(id);
      const run = order.slice(Math.min(a, b), Math.max(a, b) + 1);
      this.set({ multi: { kind, ids: run }, selection: { kind, id } as Selection });
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      // (D7009) On the Looks page anything with anything: a sea beside two cities.
      if ((kind === 'entity' || kind === 'feature') && this.pageNow() === 'looks' && (this.also || (this.selection?.kind !== kind && (this.selection?.kind === 'entity' || this.selection?.kind === 'feature')))) { this.pickAnchor = id; this.set(toggled(this, { on: kind, id })); return; }
      const cur = this.chosen(kind);
      const ids = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      this.pickAnchor = id;
      this.set({ multi: { kind, ids }, selection: ids.length ? ({ kind, id: ids[ids.length - 1] } as Selection) : null });
      return;
    }
    this.pickAnchor = id;
    this.set({ multi: null, selection: { kind, id } as Selection });
  }
  private pickAnchor: string | null = null;
  toggleCollapsed(key: string) { this.set({ collapsed: this.collapsed.includes(key) ? this.collapsed.filter((k) => k !== key) : [...this.collapsed, key] }); }
  /** A question for a line of text, shown in the app's own dialog (the desktop app has no prompt()). */
  ask: { title: string; label: string; value: string; ok: string; resolve: (v: string | null) => void } | null = null;
  /** Ask for a line of text; resolves to null when cancelled. */
  askText(title: string, label: string, value = '', ok = 'OK'): Promise<string | null> {
    return new Promise((resolve) => this.set({ ask: { title, label, value, ok, resolve } }));
  }
  /** The character the Characters tool places. */
  placeValue: string | null = null;
  /** The layer of areas, lines or points the features tool draws on; how areas and lines are drawn; the feature being given a new shape (null: a new one). */
  featureLayerId = '';
  /** The Conditions tool (D102): the field layer it places sources on, and the settings of the next source (the layer's usual ones, changed). */
  fieldLayerId = '';
  fieldSource: Partial<FieldSource> = {};
  /** The Disasters tool (D104): which template, its size, and where the wind carries its plumes (degrees from north). */
  /**
   * The Disasters tool: what and how large; one at a click, or many with a brush (D233): how many, how far from the
   * stroke, their sizes from the least to the most, and the time they happen over.
   */
  /** Its look (D362): the wind (none, steady, changing) and where it lies (over land and sea, land only, sea only). */
  disaster: { id: DisasterId; size: number; windDeg: number; many: boolean; count: number; brushKm: number; least: number; most: number; over: number; overUnit: 'hours' | 'days' | 'months' | 'years'; wind: DisasterWind; ground: DisasterGround; burst?: 'air' | 'ground'; rings?: boolean; zones?: boolean; air?: boolean; tsunami?: boolean; preset?: string; /** (D647) The size on flat maps (metres; a flood's height): its own, apart from round maps'. */ flatSize?: number } = { id: 'nuclear', size: 1000, windDeg: 90, many: false, count: 1000, brushKm: 300, least: 100, most: 1000, over: 6, overUnit: 'hours', ...defaultLook('nuclear') };
  /** The conditions of the disaster last placed with the Disasters tool (D362: for "Another shape"); null: none. */
  lastDisaster: string[] | null = null;
  /** The kind the New layer dialog starts with (null: territory). */
  newLayerKind: 'partition' | 'area' | 'line' | 'point' | 'field' | null = null;
  featureDraw: 'freehand' | 'clicks' = 'freehand';
  /** The border pen draws curves as Photoshop's pen does (D232), or freehand as before. */
  penCurves = true;
  reshapeId: string | null = null;
  /**
   * "Changes over time": the selected country is shown lightly, and the land it gained and lost in
   * the period around the date being viewed strongly. See domain/history-view.ts.
   */
  historyView: { on: boolean; period: PeriodSpec } = { on: false, period: DEFAULT_PERIOD };
  recordEventId: string | null = null;
  /** A change whose expansion is given another starting point by the next click on the map (D91). */
  pickOrigin: string | null = null;
  /** (D9005, border moves) The border under the pointer in History (its change), and the box open at a border clicked. See border-move-ui.ts. */
  borderMove: { hover: string | null; box: { ids: string[]; x: number; y: number; at?: [number, number]; face?: number } | null } = { hover: null, box: null };
  /** A callout (D107) whose place is chosen by the next click on the shot's preview: its overlay id. */
  pickCallout: string | null = null;
  /** What each change recorded into an event does: at once, or spreading for how long, and how (D86; kept on this computer). */
  recordLength: RecordLength = loadRecordLength();
  // ---------------------------------------------------------------- the views of a map (D438, D439)
  /** The flat view chosen for each map on this computer (Map or Terrain): never in the project, never in undo. */
  keptViews: Record<string, KeptView> = loadKeptViews();
  /** The maps seen as a globe (this visit only: a session opens on the flat view, the globe's pictures load when asked). */
  globeFor = new Set<string>();
  /** (D7007) Whether the Looks page plays border changes or strikes now: set by change-stage.ts. */
  onStage: () => boolean = () => false;
  /** The Globe view has just been chosen (it opens over the place the flat map was looking at). */
  globeFresh = false;
  /**
   * (D575, timeline-32) The Timeline's small map keeps a view of its own (chosen in its ☰), apart from History's and
   * Map Studio's: the Map view at first, the plainest and quickest.
   */
  private previewing(): boolean { return this.atEvents(); }
  private viewKey(spaceId: string, preview = this.previewing()): string { return `${this.projectId ?? ''}|${spaceId}${preview ? '|preview' : ''}`; }
  /** A planet map's flat view while working (`preview`: the Timeline's small map, which has its own; false: where the map is worked on). */
  flatView(spaceId = this.spaceId, preview = this.previewing()): FlatView {
    const space = this.world?.get('map_space', spaceId), key = this.viewKey(spaceId, preview), kept = this.keptViews[key];
    // (The map's own setting has changed since, through "What is shown" or undo: it is followed from now on.)
    if (kept && space && kept.was !== storedTerrain(space)) {
      const { [key]: _gone, ...rest } = this.keptViews;
      this.keptViews = rest;
      saveKeptViews(rest);
      return flatViewOf(space, undefined);
    }
    // (D575, timeline-32) The small map at first in the Map view.
    if (!kept && preview && space) return flatViewOf(space, { view: 'map', was: storedTerrain(space) });
    return flatViewOf(space, kept);
  }
  /** A planet map's flat view chosen (kept on this computer). */
  setFlatView(spaceId: string, view: FlatView): void {
    const space = this.world?.get('map_space', spaceId);
    if (!space) return;
    const key = this.viewKey(spaceId), { [key]: _old, ...rest } = this.keptViews;
    this.keptViews = { ...rest, [key]: { view, was: storedTerrain(space) } };
    saveKeptViews(this.keptViews);
    this.set({});
  }
  /**
   * (D498) A map of space's views chosen on this computer (Orbits or Side by side; seen as a flat chart or not): never
   * in the project, never in undo. What the map itself keeps is what its shots show.
   */
  keptSpaceViews: Record<string, KeptSpaceView> = loadKeptSpaceViews();
  private keepSpaceView(spaceId: string, patch: KeptSpaceView): void {
    const st = spaceSettingsOf(this.world?.get('map_space', spaceId));
    if (!st) return;
    const key = this.viewKey(spaceId), { [key]: old, ...rest } = this.keptSpaceViews;
    // (What still holds of what was chosen before, and the new choice; a choice of the map's own view is none.)
    const next = keptSpaceView(st, { ...keptSpaceView(st, old), ...patch });
    this.keptSpaceViews = next.layout || next.chart || next.scale ? { ...rest, [key]: next } : rest;
    saveKeptSpaceViews(this.keptSpaceViews);
    this.set({});
  }
  /** A solar system seen as Orbits or Side by side (kept on this computer). */
  setSpaceLayout(spaceId: string, view: SpaceLayout): void {
    const was = storedLayout(spaceSettingsOf(this.world?.get('map_space', spaceId)));
    if (was) this.keepSpaceView(spaceId, { layout: { view, was } });
  }
  /** A map of space seen as a flat chart or in three dimensions (kept on this computer). */
  setSpaceChart(spaceId: string, view: boolean): void {
    this.keepSpaceView(spaceId, { chart: { view, was: storedChart(spaceSettingsOf(this.world?.get('map_space', spaceId))) } });
  }
  /**
   * (mapstudio-131) A solar system's distances, true or compressed: while working kept on this computer, no step of
   * Undo; in Presentation the map's own (what its shots show), a step there.
   */
  chooseSolarScale(spaceId: string, view: SolarScale): void {
    const st = spaceSettingsOf(this.world?.get('map_space', spaceId)), was = storedScale(st);
    if (!was) return;
    if (this.mode === 'present') { if (was !== view) this.execute((w) => setSolarScale(w, spaceId, view)); return; }
    this.keepSpaceView(spaceId, { scale: { view, was } });
  }
  /** The chart or 3D chosen here is let go: the map's own is seen (Look… sets the map's own, for its shots too). */
  forgetSpaceChart(spaceId: string): void {
    const key = this.viewKey(spaceId), old = this.keptSpaceViews[key];
    if (!old?.chart) return;
    const { [key]: _gone, ...rest } = this.keptSpaceViews;
    this.keptSpaceViews = old.layout ? { ...rest, [key]: { layout: old.layout } } : rest;
    saveKeptSpaceViews(this.keptSpaceViews);
  }
  /**
   * A map of space's settings as it is seen now: while working, with the views chosen on this computer; in
   * Presentation, the map's own (what the shots show).
   */
  seenSpace(space: MapSpaceRow | null | undefined): SpaceSettings | null {
    const st = spaceSettingsOf(space);
    return st && space && this.mode !== 'present' ? spaceSettingsSeen(st, this.keptSpaceViews[this.viewKey(space.id)]) : st;
  }
  /** How a map's terrain is drawn while working (null: the Map view, or a map without heights). */
  workingLook(space: MapSpaceRow | null | undefined): TerrainLook | null { return space && this.flatView(space.id) === 'terrain' ? viewLook(space) : null; }
  /** Whether the globe stands in the map's place (in the studios, never in Presentation). */
  // (shell-9, D553) Never on the Timeline page: its small map is a flat reference (Map or Terrain), not a globe with a clock.
  // (D7007) Nor while border changes or strikes are designed on the Looks page: they play alone or flat; the globe is back after.
  globeShown(spaceId = this.spaceId): boolean { return this.mode === 'world' && this.globeFor.has(spaceId) && !this.atEvents() && !this.onStage() && !!globeScope(this.world?.get('map_space', spaceId)); }
  /** The view of the map open now. */
  viewNow(): ViewId {
    const space = this.world?.get('map_space', this.spaceId);
    if (!space) return 'map';
    const presenting = this.mode === 'present';
    if (!presenting && this.globeShown()) return 'globe';
    if (space.kind === 'space') {
      const st = spaceSettingsOf(space);
      if (st?.catalogue === 'galaxy') return this.galaxyMap() ? 'map' : this.galaxyPicture() ? 'picture' : '3d';
      // (D498) While working, the view chosen on this computer; in Presentation, the map's own.
      const seen = this.seenSpace(space);
      if (seen?.catalogue === 'solar') return seen.layout === 'side-by-side' ? 'row' : seen.look?.chart ? 'chart' : 'orbits';
      return seen?.look?.chart ? 'chart' : '3d';
    }
    if (space.kind !== 'sphere') return flatOf(space)?.view ?? 'map';
    return presenting ? (exportTerrain(space) ? 'terrain' : 'map') : this.flatView();
  }
  /** The views the map open offers (the View button's choices), and which is on. */
  viewsNow(): Array<ViewChoice & { on: boolean }> {
    const now = this.viewNow();
    // (views-11) The Timeline's small map has no globe (shell-9): choosing it there turned History's map into one.
    return viewsOf(this.world?.get('map_space', this.spaceId), this.mode === 'present', !!this.galaxyRenderOf(this.spaceId)).filter((v) => !(v.id === 'globe' && this.previewing())).map((v) => ({ ...v, on: v.id === now }));
  }
  /** A view chosen for the map open. */
  chooseView(id: ViewId): void {
    const space = this.world?.get('map_space', this.spaceId);
    if (!space) return;
    const presenting = this.mode === 'present';
    if (id === 'globe') {
      if (presenting || !globeScope(space) || this.previewing()) return;
      // (Chosen while border changes or strikes play: they are left for it.)
      if (this.onStage()) this.set({ designAll: null, selection: null, multi: null, changeOnMap: false });
      this.globeFor.add(space.id);
      this.globeFresh = true;
      // (History stops playing: each of its dates would draw the map for the globe again. D551, views-72: said.)
      const was = this.historyPlay.on;
      this.set(was ? { historyPlay: { ...this.historyPlay, on: false } } : {});
      if (was) this.toast('History stopped playing: the globe runs a clock of its own (Space on the globe).');
      return;
    }
    if (id === 'flat' || id === 'light' || (id === 'terrain' && space.kind === 'plane')) {
      // (D8003) A flat map's view: kept with the map, no step of Undo.
      const f = flatOf(space);
      if (f && f.view !== id) this.execute((w) => setFlatSeen(w, space.id, { view: id }, 'Change how the map is seen'));
      return;
    }
    const hadGlobe = this.globeFor.delete(space.id);
    if (space.kind === 'space') {
      const st = spaceSettingsOf(space);
      // (D498) A view of a map of space is kept on this computer and is no step of Undo; only in Presentation, where
      // it is what the shots show, is it the map's own (a step there, as a planet map's Map or Terrain is).
      // (D551, views-49) A galaxy without a picture: Picture opens the Render… choices.
      if (st?.catalogue === 'galaxy' && id === 'picture' && !this.galaxyRenderOf(space.id)) { if (this.galaxyMap()) this.setGalaxyMode(space.id, '3d'); /* (D3041: it is taken of the 3D) */ this.set({ galaxyRenderAsk: this.galaxyRenderAsk + 1 }); return; }
      if (st?.catalogue === 'galaxy' && (id === 'picture' || id === '3d' || id === 'map')) this.setGalaxyMode(space.id, id);
      else if (st?.catalogue === 'solar' && (id === 'orbits' || id === 'chart')) {
        // (D548, space-20) Orbits and Chart: the orbits, in three dimensions or as a flat chart.
        if (!presenting) { this.setSpaceLayout(space.id, 'orbits'); this.setSpaceChart(space.id, id === 'chart'); }
        else {
          if (st.layout === 'side-by-side') this.execute((w) => setSolarLayout(w, space.id, 'orbits'));
          if (!!st.look?.chart !== (id === 'chart')) this.execute((w) => setSkyLook(w, space.id, { ...(st.look ?? DEFAULT_SKY), chart: id === 'chart' }, id === 'chart' ? 'The orbits as a flat chart' : 'The orbits in three dimensions'));
        }
      } else if (id === 'orbits' || id === 'row') {
        if (!presenting) this.setSpaceLayout(space.id, id);
        else if ((st?.layout === 'side-by-side') !== (id === 'row')) this.execute((w) => setSolarLayout(w, space.id, id === 'row' ? 'side-by-side' : 'orbits'));
      } else if (id === 'chart' || id === '3d') {
        if (!presenting) this.setSpaceChart(space.id, id === 'chart');
        else if (!!st?.look?.chart !== (id === 'chart')) this.execute((w) => setSkyLook(w, space.id, { ...(st?.look ?? DEFAULT_SKY), chart: id === 'chart' }, id === 'chart' ? 'Stars as a flat chart' : 'Stars in three dimensions'));
      }
      if (hadGlobe) this.set({});
      return;
    }
    if (id !== 'map' && id !== 'terrain') { if (hadGlobe) this.set({}); return; }
    if (presenting) {
      if (exportTerrain(space) !== (id === 'terrain')) this.execute((w) => setExportTerrain(w, space.id, id === 'terrain'));
      return;
    }
    this.setFlatView(space.id, id);
  }
  /** The flat view comes back (a drawing tool was taken in hand: drawing is for the flat views). */
  leaveGlobe(): void { if (this.globeFor.delete(this.spaceId)) this.set({}); }

  cameras = new Map<string, Camera>();
  /**
   * A galaxy map with a render (D434) shows it flat, as a map, or the galaxy in three dimensions to work in: per map,
   * kept on this computer with the view. Its flat picture has a camera of its own (`<map>#picture`), so that each
   * keeps where it was.
   */
  galaxyModes = new Map<string, 'picture' | '3d' | 'map'>();
  private renderSeen: { settings: string; render: GalaxyRender | null } = { settings: '', render: null };
  private mapSeen = { settings: '', can: false };
  /** (D3041) Whether a galaxy map is seen as its 2D map: a view of this computer, as the others; while working alone. */
  galaxyMap(spaceId = this.spaceId): boolean {
    if (this.mode === 'present' || this.galaxyModes.get(spaceId) !== 'map') return false;
    const space = this.world?.get('map_space', spaceId); if (!space || space.kind !== 'space') return false;
    if (this.mapSeen.settings !== space.settings) this.mapSeen = { settings: space.settings, can: draws6(spaceSettingsOf(space)?.galaxy) };
    return this.mapSeen.can;
  }
  /** A galaxy map's render, if it has one that shows the galaxy as it is (whichever way the map is seen). */
  galaxyRenderOf(spaceId = this.spaceId): GalaxyRender | null {
    const space = this.world?.get('map_space', spaceId);
    if (!space || space.kind !== 'space') return null;
    if (this.renderSeen.settings !== space.settings) this.renderSeen = { settings: space.settings, render: currentRender(spaceSettingsOf(space)?.galaxy) };
    return this.renderSeen.render;
  }
  /** The render a galaxy map shows flat now (null: it is seen in three dimensions). */
  galaxyPicture(spaceId = this.spaceId): GalaxyRender | null {
    const r = this.galaxyRenderOf(spaceId), mode = this.galaxyModes.get(spaceId);
    // (D3041: in Presentation, which has no 2D map, one seen so is as one nothing was chosen for.)
    return r && ((mode ?? 'picture') === 'picture' || (mode === 'map' && this.mode === 'present')) ? r : null;
  }
  /** A galaxy map seen as its render, in three dimensions (D434) or as its 2D map (D3041). */
  setGalaxyMode(spaceId: string, mode: 'picture' | '3d' | 'map', fresh = false): void {
    this.galaxyModes.set(spaceId, mode); if (mode !== 'map' && HAND_TOOLS.includes(this.tool) && spaceId === this.spaceId) this.tool = 'select';
    if (fresh) this.cameras.set(`${spaceId}#picture`, pictureCamera());
    this.notifyLive();
    this.saveViewSoon();
  }
  /** Where the camera of the map shown is kept: its own, or its render's flat picture's. */
  /** (D518, timeline-13) The Timeline's small map has a place and zoom of its own: moving it leaves History's map alone. */
  cameraKey(): string {
    if (this.galaxyPicture()) return `${this.spaceId}#picture`;
    if (this.galaxyMap()) return `${this.spaceId}#${this.atEvents() ? 'mappreview' : 'map'}`;
    // (D5000) The solar system side by side is another picture than its orbits: a place and zoom of its own.
    const row = this.seesRow() ? 'row' : '';
    return this.atEvents() ? `${this.spaceId}#${row}preview` : row ? `${this.spaceId}#${row}` : this.spaceId;
  }
  private rowSeen: { settings: string; kept: KeptSpaceView | undefined; present: boolean; row: boolean } = { settings: '', kept: undefined, present: false, row: false };
  /** Whether the map open is seen as the solar system side by side (asked many times a frame: worked out once). */
  private seesRow(): boolean {
    const space = this.world?.get('map_space', this.spaceId);
    if (space?.kind !== 'space') return false;
    const kept = this.keptSpaceViews[this.viewKey(space.id)], present = this.mode === 'present', was = this.rowSeen;
    if (was.settings !== space.settings || was.kept !== kept || was.present !== present) this.rowSeen = { settings: space.settings, kept, present, row: this.seenSpace(space)?.layout === 'side-by-side' };
    return this.rowSeen.row;
  }
  /** Whether the map viewed has a place and zoom yet on this page (the Timeline's small map frames its story first, D518). */
  hasCamera(): boolean { return this.cameras.has(this.cameraKey()); }
  stroke: StrokeSettings = { ...DEFAULT_STROKE };
  /** The smart brushes (D148): whether lines drawn are adjusted, how, and how strongly each feature draws them (kept on this computer). */
  smart: SmartSettings = loadSmart();
  setSmart(v: SmartSettings) { this.smart = v; saveSmart(v); this.notify(); }
  /** A line just drawn, shown adjusted by the smart brush before it is used (D148). */
  adjust: AdjustState | null = null;
  /** The adjusted line used, the line kept as drawn, or the drawing dropped (set by the map view). */
  adjustFinish: (choice: 'adjusted' | 'drawn' | 'cancel') => void = () => { this.set({ adjust: null }); };
  /** The sculpting brush (D98): which, how large (km), how strong (m), and whether a stroke changes the base world or holds from the date viewed. */
  sculpt: { tool: SculptTool; radiusKm: number; strength: number; dated: boolean; biome: Biome; tip: BrushTip; river: RiverSpec } = { tool: 'raise', radiusKm: 300, strength: 500, dated: false, biome: 'forest', tip: ROUND_TIP, river: DEFAULT_RIVER };
  /** A river being drawn with the pen (D220): its points so far, from its source. */
  riverDraft: Array<[number, number]> = [];
  /** The Build tool of a flat map (D381): its step and each step's options; the points of what is being drawn (plan metres). */
  flatTool: FlatToolState = DEFAULT_FLAT_TOOL;
  flatDraft: number[] = [];
  /** Many things of a flat map chosen at once (D396): Shift and a box, or Shift and a click, with Select. */
  flatMany: string[] = [];
  /** Connect (D398) on a flat map: the places the line is to pass, while its way is tried. */
  flatConnect: { space: string; points: number[]; /** (D635) Handed over from the road pen's tick: back to the road pen when kept or given up. */ from?: 'roads' } | null = null;
  /** Fill (D400) on a flat map: the area being filled while it is tried; `inset`: its outline lies so far inside the middles of the streets round it (a block clicked). */
  flatFill: { space: string; outline: number[]; inset: number; /** The remembered fill being changed (D407): its things count as not there. */ again?: string } | null = null;
  /** Strip (D409): the line the bands are tried along. */
  flatStrip: { space: string; line: number[] } | null = null;
  /** The place a site is tried in (D414): its outline; `on`: an area of the map that was clicked (it stays as it is). */
  flatSite: { space: string; outline: number[]; on?: string } | null = null;
  /** The side view (D420): the line it looks along (x0, y0, x1, y1), how far either side counts (m), heights drawn so many times taller; `drawing`: the line is being dragged. */
  flatSide: { space: string; line: number[]; band: number; tall: number; drawing?: boolean } | null = null;
  /** Working in a year (D422): what is drawn on a flat map is built in the year the timeline shows; what is deleted is gone from it. */
  flatFromYear = false;
  /** The next drag on the map draws the side view's line. */
  flatSideDraw = false;
  /** (D8064) The flat map whose frame has handles on the map, to change its size (flat-size-tool.ts). */
  flatSizing: string | null = null;
  /** Skyline (D419): the peaks being tried: where, how high, how far the heights fall away. */
  flatSkyline: { space: string; peaks: Array<{ x: number; y: number; height: number; reach: number }> } | null = null;
  /** Years (D423): the outlines being tried, each the town's edge at a date. */
  flatYears: { space: string; outlines: Array<{ year: number; ring: number[] }> } | null = null;
  /** Divide (D404): the block or area being cut into lots (`of`: the area of the map it is, if it is one). */
  flatDivide: { space: string; outline: number[]; of: string | null } | null = null;
  /** Fill: a remembered fill clicked on (D407), offered to be changed or taken out; `block`: the block or area the click would fill else. */
  flatFillOld: { space: string; id: string; block: { outline: number[]; inset: number } | null } | null = null;
  /** Fill: the template pointed at in the list, shown on the map in the area chosen (D403). */
  flatFillPeek: string | null = null;
  /** Repeat (D397) on a flat map: the things chosen when the tool was taken (as a stamp, and their places), and where it is being tried. */
  flatRepeat: { space: string; own: import('../domain/flat-stamps.ts').Stamp | null; at: number[]; place: import('../domain/flat-repeat.ts').RepeatPlace | null } | null = null;
  /** The Layout maker's place while a layout is tried (D394): the map it is on, the outline drawn and the centre. Null: none yet. */
  flatLayout: { space: string; outline: number[]; centre: [number, number] } | null = null;
  /** A picture on a flat map being lined up (D386): the points clicked so far, a point on the picture and where it belongs, twice. */
  flatLineup: { id: string; pts: number[] } | null = null;
  /** Makes the river being drawn with the pen through its points (set by the map view). */
  finishRiver: () => void = () => {};
  /** Worlds whose view is still "the whole map": they are re-fitted when the map's panel changes size. */
  private atHome = new Set<string>();
  pending: PendingEdit | null = null;
  /** (D680) The diary's window: of this thing only (null: of the whole project). */
  diaryOf: Thing | null = null;
  /** The Split tool's line, drawn and waiting for the part that changes hands to be clicked (D76). */
  splitLine: Array<[number, number]> | null = null;
  /** The countries chosen for "Merge into one" (D76). */
  mergeIds: string[] = [];
  /** (D441) What the link window was opened for. */
  linkFor: LinkAsk | null = null;
  askLink(ask: LinkAsk) { this.set({ linkFor: ask, dialog: 'link-map' }); }
  /** (D451) A star, planet or moon being added to a solar system of the user's own, or changed. */
  ownBodyFor: OwnBodyAsk | null = null;
  askBody(ask: OwnBodyAsk) { this.set({ ownBodyFor: ask, dialog: 'own-body' }); }
  /** View another map of the project (as the map chooser does: a tool of the other kind of map gives way to Select). */
  openMap(id: string) {
    const w = this.world;
    if (!w || !w.get('map_space', id) || id === this.spaceId) return;
    const layer = w.all('layer').find((l) => l.space_id === id && l.kind === 'partition');
    const space = isSpaceMap(w.get('map_space', id));
    const before = this.spaceId;
    // (D506, present-1) A shot of another map is not left open over this one: this map's first shot opens, or none.
    const shotOf = (r: { settings: string }) => parseJSON<{ spaceId?: string } | null>(r.settings, null)?.spaceId;
    const shotRow = this.shotId ? w.get('sequence', this.shotId) : null;
    const shot = shotRow && shotOf(shotRow) !== id ? { shotId: w.all('sequence').filter((r) => shotOf(r) === id).sort((a, b) => a.created_seq - b.created_seq)[0]?.id ?? null, pickCallout: null } : {};
    this.set({ spaceId: id, layerId: layer?.id ?? '', selection: this.choiceKept(id), presentCamera: null, ...shot, ...(space !== SPACE_TOOLS.includes(this.tool) || this.tool === 'select' || this.tool === 'treaty' ? { tool: 'select' as const } : {}) });
    this.mapChanged(before);
  }
  /** The Advance and buffer zone tool (D222): what it makes, how far (km), and how much the land slows it (0 to 1). */
  reach: { mode: 'advance' | 'buffer' | 'zones'; km: number; mind: number } = { mode: 'advance', km: 50, mind: 0.6 };
  /** A country's land being divided among its cities (D223), while the dialog for it is open. */
  zonesDraft: ZonesDraft | null = null;
  /** (properties-44) The land of the change a pointer rests on in Properties, outlined on the map (rings as lon, lat). */
  hoverLand: Array<Array<[number, number]>> | null = null;
  /** The region picker (D78): which regions are offered, and those chosen (indices into them). */
  regionLevel: 'regions' | 'countries' = 'regions';
  regionPicks: number[] = [];
  /** The messages shown (D499, messages.ts), oldest first. */
  toasts: Toast[] = [];
  /** The last twenty said, the newest first (the list opened from the bottom line). */
  messageLog: Toast[] = [];
  /** That list is open. */
  messagesOpen = false;
  /** The newest message the list was open for: a failure after it is marked on the bottom line's button. */
  messagesSeen = 0;
  busy: string | null = null;
  timeline = { start: 900, end: 2100 };
  shotId: string | null = null;
  shotFrame = 0;
  /** Unsaved camera adjustment in presentation mode (cleared when the frame changes). */
  presentCamera: Camera | null = null;
  /** A text or the current-events box being dragged on the shot preview (fractions of the frame). */
  presentOverlay: { id: string; dx: number; dy: number; from?: { x: number; y: number } } | null = null;
  /** What a click on the shot preview does: frame the view (camera), light a star or power (focus), or point a callout at something. */
  shotTool: 'camera' | 'focus' | 'callout' = 'camera';
  /** The shot's cue being edited. */
  cueId: string | null = null;
  playing = false;
  /** (present-33, D527) Play all: the shots one after another, as the film will play. */
  playAll = false;
  /** (present-72, D528) The shot played over and over while its look is tuned. */
  playLoop = false;
  /** (present-36, D527) A text, the date or the events box clicked on the preview: its settings brought forward in the Shot panel (n: each ask anew). */
  shotFocus: { id: string; n: number } | null = null;
  /** (present-77, D529) Guides drawn on the shot's preview: thirds, and the safe margin for titles. */
  shotGuides: { thirds: boolean; safe: boolean } = { thirds: false, safe: false };
  /** (present-37, D527) A text on the preview being typed in there: its overlay and where it is drawn (pixels of the preview). */
  shotTyping: { id: string; x: number; y: number; w: number; h: number } | null = null;
  /**
   * Playing history in the world-building view: on or off, how fast (years of history a second) and whether it
   * goes round again from the start of the timeline at its end.
   */
  historyPlay: { on: boolean; yearsPerSecond: number; loop: boolean; /** (D687) Only these years of it: a period. */ over?: { start: number; end: number } } = { on: false, yearsPerSecond: 1 / 365.2425, loop: false };
  /** (D518, timeline-21) Whether the play speed was chosen by hand in this project (else Play fits it to the story). */
  speedChosen = false;
  /** (D518, timeline-39) The type of the event made last: a new one starts with it. */
  lastEventType = 'general';
  /** (D518, timeline-15) The Timeline's small map frames the chosen event (its ☰'s "Follow the chosen event"). */
  previewFollow = true;
  /** (D518, shell-3) The country clicked on the Timeline's small map: its events light up on the timeline. */
  timelineLit: string | null = null;
  dialog: DialogName | null = null;
  /** (dialogs-134) The window a link in another opened this one from: closing this one goes back to it. */
  dialogBack: DialogName | null = null;
  /** (dialogs-61) The rules "What is shown" passes to Add today's cities, filled in there when it opens. */
  citiesRules: import('../domain/places.ts').CityFilter | null = null;
  /** (D505) The group whose track was double-clicked: ticked in New event, so the event lands in that track. */
  newEventGroup: string | null = null;
  /** (D629) Who takes part, already ticked in New event (opened beside their line on the story line). */
  newEventTakesPart: import('../domain/takes-part.ts').TakesPart | null = null;
  /** The Planet Studio (D156): the simulated planet's map it edits (null: a new planet), and a name to start with. */
  studioSpaceId: string | null = null;
  studioName = '';
  /**
   * The note after a window is closed with work not used (D496, from the studios' D490): which kind of draft (drafts.ts),
   * and for which thing (a map's id; 'new': a map not made yet). A studio's shows also on a map whose draft is kept,
   * unless put away this visit (`keptNoteHidden`).
   */
  keptNote: { kind: string; target: string } | null = null;
  keptNoteHidden: string[] = [];
  /** A window closed with work not used: the note that says it is kept (none when nothing was changed). */
  closeKept(kind: string, target: string, kept: boolean, patch: Partial<AppStore> = {}): void {
    this.set({ dialog: null, ...patch, keptNote: kept ? { kind, target } : this.keptNote?.kind === kind && this.keptNote.target === target ? null : this.keptNote, keptNoteHidden: this.keptNoteHidden.filter((x) => x !== `${kind}:${target}`) });
  }
  /** The event the last drawing went into, offered first for the next one (several border changes, one event). */
  lastPaintEvent: string | null = null;
  /** The date viewed when a drawing was last applied (session-7, D497): moved on since, the next drawing is taken for a new change. Not kept. */
  lastPaintTime: Instant | null = null;
  /** Chapters the timeline shows, hidden and shown by hand (null: every event). Remembered per project. */
  eventFilter: string[] | null = null;
  /** (D673) The chapter entered, or the theme, or '__ungrouped' for what is unsorted (null: the whole story): every room narrows to it (`chapter.ts`). Remembered per project. */
  chapter: string | null = null;
  /** (D673) Where the user last was in each chapter ('' the whole story). */
  chapterPlaces: Record<string, import('./chapter.ts').ChapterPlace> = {};
  /** Set when a change could not be saved; editing stops until the project is reloaded from disk. */
  offline: string | null = null;
  /**
   * (D499, continuity-4) The changes not saved since saving stopped, oldest first: the one that failed and those made
   * just before editing paused. Try again sends them once more; Reload the project drops them (and says which).
   */
  unsaved: Array<{ label: string; diffs: RowDiff[] }> = [];
  /** When saving was last tried again and still failed (ms), for "Still cannot save · tried at 12:44". */
  offlineTried: number | null = null;
  /** The notice was put aside to look first (feedback-35): a line at the top says saving is paused. */
  offlineLooking = false;
  readonly renderer = new MapRenderer();
  /**
   * Comparing two dates: the map at the date viewed on the left of a line across the map, at
   * `time` on the right; `split` is where the line is (a fraction of the map's width). Drawn by a
   * renderer of its own, so neither side's kept pictures are thrown away by the other.
   */
  compare: { on: boolean; time: Instant; split: number; branch?: string; same?: boolean; side?: boolean } = { on: false, time: gregorian.fromCivil({ year: 1900 }), split: 0.5 };
  /**
   * The other side of a comparison (D150): which timeline (unless another branch is chosen, the one viewed) and
   * which date (with `same`, the date viewed, as it moves). `side`: the two side by side instead of across a line.
   */
  compareEngine(): Engine | null { return this.world ? (this.compare.branch ? this.engineFor(this.compare.branch) : this.engine) : null; }
  compareTime(): Instant { return this.compare.same ? this.time : this.compare.time; }
  readonly compareRenderer = new MapRenderer();
  /** How the working view is drawn on this computer (never part of a project or an export). */
  viewSettings: ViewSettings = loadViewSettings();
  setViewSettings(v: ViewSettings) {
    this.viewSettings = v;
    saveViewSettings(v);
    this.applyViewSettings();
    this.notify();
  }
  private applyViewSettings() {
    for (const r of [this.renderer, this.compareRenderer]) {
      r.carry = this.viewSettings.whileMoving === 'carry';
      r.quality = { ...VIEW_QUALITY, tolerance: DETAIL_TOLERANCE[this.viewSettings.detail] };
    }
    return true;
  }
  private readonly viewSettingsApplied = this.applyViewSettings();
  /** Earth's geography (Natural Earth), loaded once in the background. */
  basemap: Basemap | null = null;
  /** Earth's elevation (D94), loaded the first time a map shows terrain. */
  earthTerrain: ElevationGrid | null = null;
  private terrainLoading = false;
  /** Earth's land cover (D100), loaded the first time a map shows the satellite look. */
  earthCover: TerrainCover | null = null;
  /** (Map Studio, D4003) The Earth's land in the software's own colours, once loaded. */
  earthMapColour: TerrainCover | null = null;
  private mapColourLoading = false;
  /** (D2001) The Earth's mapped ice, for the looks that colour the land by its height, once loaded. */
  earthIce: TerrainCover | null = null;
  private iceLoading = false;
  private coverLoading = false;
  // ---- star maps: the workspace's own state (never saved in the project)
  starMode: StarMode = 'stars';
  /** (D501, starmap-1) A star map's side panels folded to thin strips, on this computer, for every star map. */
  starFold: { left: boolean; right: boolean } = (() => { try { const v = JSON.parse(localStorage.getItem('mapmaker.starFold') ?? '{}'); return { left: v.left === true, right: v.right === true }; } catch { return { left: false, right: false }; } })();
  setStarFold(side: 'left' | 'right', folded: boolean) {
    const v = { ...this.starFold, [side]: folded };
    try { localStorage.setItem('mapmaker.starFold', JSON.stringify(v)); } catch { /* storage may be unavailable */ }
    this.set({ starFold: v });
  }
  /** (starmap-1, starmap-16) The widths of a star map's side panels and the height of its timeline, dragged by their edges, on this computer. */
  starSizes: { lw?: number; slw?: number; plw?: number; rw?: number; bh?: number } = (() => { try { const v = JSON.parse(localStorage.getItem('mapmaker.starSizes') ?? '{}'); return typeof v === 'object' && v ? v : {}; } catch { return {}; } })();
  setStarSize(key: 'lw' | 'slw' | 'plw' | 'rw' | 'bh', px: number | undefined) {
    const v = { ...this.starSizes, [key]: px === undefined ? undefined : Math.round(px) };
    try { localStorage.setItem('mapmaker.starSizes', JSON.stringify(v)); } catch { /* storage may be unavailable */ }
    this.set({ starSizes: v });
  }
  /** (starmap-32) The pairs of stars the Join stars window would join, drawn faintly on the map while it is open. */
  networkPreview: Array<[string, string]> | null = null;
  /** (starmap-31) Where and when the star map was last pressed (not drawn from: no notify), and a short refusal said there. */
  mapPointer: { x: number; y: number; at: number } | null = null;
  pointerNote: { id: number; text: string; x: number; y: number } | null = null;
  /** (starmap-15) The timeline unfolded by hand in Stars or Style (else a slim strip there). */
  starTimelineOpen = false;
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
  /** (D507, starmap-9) A wrapped region taking stars: a click on a star adds it to the region, or takes it out. */
  regionAdding: string | null = null;
  /** A selected star shows arcs to the stars really within this many light-years (0: none). Never exported. */
  starNeighbourRange = 8;
  palette = false;
  contextMenu: ContextMenu | null = null;
  /** Counts up to ask the inspector to put the cursor in the name box (after a star or group is made). */
  focusName = 0;
  /** (D689) The same, for the box of an event's date. */
  focusDate = 0;
  /** (D551, views-102) After going up a link to the wider map: the way back to the closer one (Alt+←). */
  linkBack: { to: string; from: string; name: string } | null = null;
  /** (D551, views-49) Counts up to ask a galaxy map to open its Render… choices. */
  galaxyRenderAsk = 0;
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
  starCompare: { at: Instant | null; ghost: boolean; gains: boolean } = { at: null, ghost: false, gains: false };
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
  /** Today's states and provinces drawn over the working map as guides (D206). */
  guideStates = false;
  private queue: Promise<unknown> = Promise.resolve();
  private halted = false;
  /** Whether saving has stopped (a failure said in its own notice). */
  get savingStopped(): boolean { return this.halted; }
  private toastSeq = 0;
  private viewTimer: ReturnType<typeof setTimeout> | undefined;

  subscribe = (cb: () => void) => { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; };
  /** Everything follows a change: the map at once and every panel. */
  notify() {
    useKinds(this.world);
    // (A branch viewed that is no longer there, deleted or undone: the main timeline is shown instead.)
    if (this.world && this.branch !== MAIN_BRANCH && !this.world.get('branch', this.branch)) this.useBranch(MAIN_BRANCH);
    clearTimeout(this.catchUp);
    this.catchUp = undefined;
    this.version++;
    this.liveVersion++;
    this.seeStep();
    for (const l of this.listeners) l();
    for (const l of this.liveListeners) l();
    this.saveViewSoon();
  }

  /**
   * Goes up with every change at once; `version` (which the panels follow) goes up with it, except
   * when only the view moved (see notifyLive): then it follows when the movement pauses.
   */
  liveVersion = 0;
  private liveListeners = new Set<() => void>();
  private catchUp: ReturnType<typeof setTimeout> | undefined;
  subscribeLive = (cb: () => void) => { this.liveListeners.add(cb); return () => { this.liveListeners.delete(cb); }; };

  /**
   * The view moved (the map dragged or zoomed, the date scrubbed along the timeline, a shot playing):
   * the map and the few readouts that follow the view are redrawn at once; the panels (lists of
   * hundreds of countries and events, the inspector) catch up when the movement pauses, instead of
   * being worked out again for every step of it.
   */
  notifyLive(years = false) {
    this.liveVersion++;
    if (years) this.yearsMoved++; else this.onlyYears = false;
    for (const l of this.liveListeners) l();
    clearTimeout(this.catchUp);
    this.catchUp = setTimeout(() => { this.catchUp = undefined; if (this.onlyYears) this.yearsMoved++; this.onlyYears = true; this.notify(); }, 140);
  }
  /** (D685) How many of those notices were only of the timeline's years: the map shows a date, not the years round it, and is not drawn again for them (useLiveMap). */
  yearsMoved = 0;
  private onlyYears = true;

  /** Change view state (camera in a shot, shot frame, an overlay being dragged) as the view moves: see notifyLive. */
  setLive(patch: Partial<AppStore>) {
    // (A shot's frame moving on, as playing or dragging along its frames does: like the date dragged, D58.)
    if (patch.shotFrame !== undefined && patch.shotFrame !== this.shotFrame) this.timeDraggedAt = performance.now();
    Object.assign(this, patch);
    this.notifyLive('timeline' in patch && Object.keys(patch).length === 1);
  }

  /**
   * Remember where the user was looking (per project, in this browser), so reopening returns there. (D620) Half a second
   * after the first change not yet kept, not after the last: the window's steady small changes (a toast, the saving
   * note) no longer put it off again and again; and at once as the window goes (`saveViewNow`, main.tsx).
   */
  private saveViewSoon() {
    const id = this.projectId;
    if (!id || this.viewTimer !== undefined) return;
    this.viewTimer = setTimeout(() => {
      this.viewTimer = undefined;
      if (this.projectId !== id) return;
      this.saveViewNow();
    }, 500);
  }
  /** (D620) The view kept now (as the window closes or reloads). */
  saveViewNow() {
    const id = this.projectId;
    if (!id) return;
    {
      try {
        localStorage.setItem(`mapmaker.view.${id}`, JSON.stringify({ spaceId: this.spaceId, time: toJSONValue(this.time), cameras: [...this.cameras.entries()], galaxyModes: [...this.galaxyModes.entries()], eventFilter: this.eventFilter, storyBy: this.storyBy, castBy: this.castBy, libraryBy: this.libraryBy, castLargest: this.castLargest, timeRows: this.timeRows, timeRowsBy: this.timeRowsBy, chapter: this.chapter, chapterPlaces: this.chapterPlaces, collapsed: this.collapsed, branch: this.branch, chosen: this.selection?.kind === 'entity' || this.selection?.kind === 'event' ? this.selection : null, timelineAs: this.timelineAs, timelineGroup: this.timelineGroup, steps: this.storySteps, storyFixed: this.storyFixed, scales: this.storyScales, speed: this.speedChosen ? this.historyPlay.yearsPerSecond : null, follow: this.previewFollow, zoom: this.isFitted() ? null : { space: this.spaceId, ...this.timeline }, trail: this.trail.keep(), left: (this.home && this.leftOff) || this.whereLeft?.() }));
      } catch { /* storage may be unavailable */ }
    }
  }

  /** (D496) What was chosen when the project was last left: chosen again as it opens. */
  private chosenBefore: Selection | null = null;
  private restoreView(id: string) {
    const w = this.world!;
    this.cameras = new Map();
    this.globeOf = new Map();
    this.galaxyModes = new Map();
    this.atHome = new Set();
    this.chosenBefore = null;
    this.leftOff = null;
    this.timelineAs = 'story'; this.timelineSort = { by: 'date', down: false }; this.timelineGroup = 'chapter'; this.timelineAsk = null;
    this.storySteps = {}; this.storyFixed = false; this.storyScales = {};
    this.speedChosen = false;
    this.previewFollow = true;
    this.timelineLit = null;
    this.time = gregorian.fromCivil({ year: 2000 });
    this.eventFilter = null;
    this.storyBy = 'chapter'; this.castBy = null; this.libraryBy = null; this.castLargest = false; this.listInView = false; this.timeRows = 'view'; this.timeRowsBy = 'change';
    this.storyUndrawn = false;
    this.chapter = null;
    this.chapterPlaces = {};
    this.collapsed = [];
    this.multi = null; this.also = null;
    try {
      const v = JSON.parse(localStorage.getItem(`mapmaker.view.${id}`) ?? 'null') as { storyFixed?: unknown; scales?: unknown; timelineAs?: unknown; timelineGroup?: unknown; trail?: unknown; left?: unknown; spaceId?: string; time?: unknown; cameras?: [string, Camera][]; galaxyModes?: unknown; eventFilter?: unknown; storyBy?: unknown; castBy?: unknown; libraryBy?: unknown; timeRows?: unknown; timeRowsBy?: unknown; castLargest?: unknown; chapter?: unknown; chapterPlaces?: unknown; collapsed?: unknown; branch?: unknown; chosen?: { kind?: unknown; id?: unknown } | null; timelineView?: unknown; steps?: unknown; speed?: unknown; follow?: unknown; zoom?: { space?: unknown; start?: unknown; end?: unknown } | null } | null;
      // (D683: a project never worked in on this computer.)
      if (!v) { this.leftOff = { at: 0 }; return; }
      if (typeof v.branch === 'string') this.useBranch(v.branch);
      if (v.spaceId && w.get('map_space', v.spaceId)) this.spaceId = v.spaceId;
      for (const [k, c] of v.cameras ?? []) {
        const space = typeof k === 'string' ? w.get('map_space', k.replace(/#(picture|preview|row|rowpreview|map|mappreview)$/, '')) : undefined;
        // (A star map's camera looks down at its plane, D452 on; a flat map's is in plan; a round map's has a projection.)
        const ok = c && [c.lon, c.lat, c.zoom, c.rotation].every((n) => typeof n === 'number' && Number.isFinite(n))
          && (isStarMap(space) ? c.projection === 'starPlane' : c.projection === 'flat' || PROJECTIONS.some((p) => p.id === c.projection));
        // (A galaxy's render has a camera of its own, D434: `<map>#picture`.)
        if (ok && space) this.cameras.set(k, c);
      }
      if (Array.isArray(v.galaxyModes)) for (const e of v.galaxyModes) if (Array.isArray(e) && typeof e[0] === 'string' && (e[1] === 'picture' || e[1] === '3d' || e[1] === 'map') && w.get('map_space', e[0])) this.galaxyModes.set(e[0], e[1]);
      if (Array.isArray(v.eventFilter)) this.eventFilter = v.eventFilter.filter((g): g is string => typeof g === 'string' && (g === '__ungrouped' || !!w.get('event_group', g)));
      if (v.storyBy === 'date') this.storyBy = 'date';
      if (v.castBy === 'date' || v.castBy === 'name') this.castBy = v.castBy;
      if (v.libraryBy === 'groups' || v.libraryBy === 'kinds' || v.libraryBy === 'looks') this.libraryBy = v.libraryBy;
      if (ROWS_OF.includes(v.timeRows as RowsOf)) this.timeRows = v.timeRows as RowsOf;
      if (v.timeRowsBy === 'name') this.timeRowsBy = 'name';
      this.castLargest = v.castLargest === true;
      if (typeof v.chapter === 'string' && (v.chapter === '__ungrouped' || w.get('event_group', v.chapter))) this.chapter = v.chapter;
      if (v.chapterPlaces && typeof v.chapterPlaces === 'object') for (const [k, p] of Object.entries(v.chapterPlaces as Record<string, Partial<import('./chapter.ts').ChapterPlace>>))
        if (p && (k === '' || k === '__ungrouped' || w.get('event_group', k)) && typeof p.space === 'string' && w.get('map_space', p.space) && p.time && p.camera && (p.years === null || Number.isFinite(p.years?.start) && Number.isFinite(p.years?.end))) this.chapterPlaces[k] = p as import('./chapter.ts').ChapterPlace;
      if (v.time) this.time = fromJSONValue(v.time as Parameters<typeof fromJSONValue>[0]);
      if (Array.isArray(v.collapsed)) this.collapsed = v.collapsed.filter((k): k is string => typeof k === 'string');
      // (D496) The country or event that was chosen, and how the Timeline has its events, come back too.
      if (v.timelineAs === 'list') this.timelineAs = 'list';
      if (typeof v.timelineGroup === 'string') this.timelineGroup = v.timelineGroup;
      if (v.steps && typeof v.steps === 'object') for (const [k, x] of Object.entries(v.steps)) if (typeof x === 'number' && x > 0 && Number.isFinite(x)) this.storySteps[k] = x;
      if (v.storyFixed === true) this.storyFixed = true;
      if (v.scales && typeof v.scales === 'object') for (const [k, x] of Object.entries(v.scales)) if (typeof x === 'number' && x > 0 && Number.isFinite(x)) this.storyScales[k] = x;
      // (D518, timeline-21) A play speed chosen by hand is kept with the project; else Play fits it to the story.
      if (typeof v.speed === 'number' && v.speed > 0 && Number.isFinite(v.speed)) { this.speedChosen = true; this.historyPlay = { ...this.historyPlay, yearsPerSecond: v.speed }; }
      if (v.follow === false) this.previewFollow = false;
      const z = v.zoom;
      this.keptZoom = z && typeof z.space === 'string' && typeof z.start === 'number' && typeof z.end === 'number' && Number.isFinite(z.start) && Number.isFinite(z.end) && z.end > z.start ? { space: z.space, start: z.start, end: z.end } : null;
      this.trail.load(v.trail);
      // (D691: left at the story line, when that was a tab of the Timeline page.)
      if (v.left && typeof v.left === 'object') { const l = v.left as LeftOff; this.leftOff = v.timelineView === 'story' && l.page === 'timeline' ? { ...l, page: 'charts' } : l; }
      const c = v.chosen;
      if (c && typeof c.id === 'string' && (c.kind === 'entity' || c.kind === 'event') && w.get(c.kind, c.id)) this.chosenBefore = { kind: c.kind, id: c.id };
    } catch { /* a damaged view record is ignored */ } finally { this.timeInStory(); }
  }
  /** (D505) A project opens inside its story: at the date last viewed when it lies within the events, else at the
   *  first event (never at 1 January 2000, six centuries after the Mongols). A project with no events keeps it. */
  private timeInStory() {
    const evs = this.world?.all('event').filter((e) => !isBaseEvent(e.id) && hasDate(e)) ?? [];
    if (evs.length === 0) return;
    let lo = evs[0], hi = fromStore(evs[0].start_day, evs[0].start_ms);
    for (const e of evs) {
      if (compare(fromStore(e.start_day, e.start_ms), fromStore(lo.start_day, lo.start_ms)) < 0) lo = e;
      const end = e.end_day !== null && hasDate({ start_day: e.end_day }) ? fromStore(e.end_day, e.end_ms ?? 0) : fromStore(e.start_day, e.start_ms);
      if (compare(end, hi) > 0) hi = end;
    }
    const first = fromStore(lo.start_day, lo.start_ms);
    if (compare(this.time, first) < 0 || compare(this.time, hi) > 0) this.time = first;
  }
  /** (dialogs-9, D552) The part of What is shown to open at (its terrain), read once as it opens. */
  showPart: 'terrain' | null = null;
  /** (dialogs-7, D552) How the last border point dragged was moved; asked again once another tool is taken. */
  vertexAnswer: 'all' | 'dated' | null = null;
  /** (D683) What a room does by itself as it is entered (Presentation opens a shot) does not put the home over it away. */
  underHome(f: () => void): void { const was = this.homeStays; this.homeStays = true; try { f(); } finally { this.homeStays = was; } }
  private homeStays = false;
  set(patch: Partial<AppStore>) {
    // (D689) An event with no date yet, gone to: the date viewed stays.
    if (patch.time && isNoDate(patch.time)) { patch = { ...patch }; delete patch.time; }
    // (D683) Whatever is opened is seen: the project's home makes way for it.
    if (this.home && !this.homeStays && !('home' in patch) && (patch.selection || patch.page || patch.mode || patch.spaceId || patch.shotId || patch.starMode || patch.chapter)) patch = { ...patch, home: null };
    if (this.home && patch.home === null) this.leftOff = null;
    if (patch.tool !== undefined && patch.tool !== this.tool && this.vertexAnswer && !('vertexAnswer' in patch)) patch = { ...patch, vertexAnswer: null };
    // (D507) Another thing chosen: the region stops taking stars.
    if (this.regionAdding && 'selection' in patch && !(patch.selection?.kind === 'region' && patch.selection.id === this.regionAdding) && !('regionAdding' in patch)) patch = { ...patch, regionAdding: null };
    // (D506, present-3) A callout's place is chosen by the next click on its own shot only, not later elsewhere.
    if (this.pickCallout && ('shotId' in patch || 'page' in patch || 'mode' in patch) && !('pickCallout' in patch)) patch = { ...patch, pickCallout: null };
    // (D496) A new drawing asked about: the note of one put aside before goes.
    if (patch.pending && this.keptNote?.kind === 'drawing' && !('keptNote' in patch)) patch = { ...patch, keptNote: null };
    // (dialogs-134) A window opened by a link in another goes back to that one when it closes.
    if ('dialog' in patch && !('dialogBack' in patch) && this.dialogBack) {
      if (patch.dialog === null && this.dialog !== this.dialogBack) patch = { ...patch, dialog: this.dialogBack, dialogBack: null };
      else if (patch.dialog !== this.dialog) patch = { ...patch, dialogBack: null };
    }
    // (D7001) A drawing chosen opens the Looks panel's Drawings; another part chosen lets the drawing go.
    if (patch.drawingId && !('lookPart' in patch)) patch = { ...patch, lookPart: 'drawings' };
    else if (patch.lookPart && patch.lookPart !== 'drawings' && this.drawingId && !('drawingId' in patch)) patch = { ...patch, drawingId: null };
    // Selecting one thing (on the map, from a panel) ends a choice of several, unless it is part of it.
    if ('selection' in patch && !('multi' in patch)) patch = { ...patch, multi: null };
    if (this.also && !('also' in patch) && ('selection' in patch || 'multi' in patch || 'page' in patch || 'mode' in patch || 'spaceId' in patch)) patch = { ...patch, also: null };
    // (Something else chosen: a drawing of the country chosen before is no longer what is designed, D251.)
    if ('selection' in patch && !('drawingId' in patch)) patch = { ...patch, drawingId: null };
    // The territory brush gives land to the country selected: a country or faction chosen in a list or
    // a panel, or the one holding the place clicked on the map (never "nobody" from a click on the sea).
    if (patch.selection && !('paintValue' in patch)) {
      const sel = patch.selection;
      let owner: string | null = null;
      if (sel.kind === 'entity') { const e = this.world?.get('entity', sel.id); if (e && (e.type_id === 'polity' || e.type_id === 'faction')) owner = e.id; }
      else if (sel.kind === 'point') owner = this.ownerSeen(sel.lon, sel.lat);
      if (owner) patch = { ...patch, paintValue: owner };
    }
    // (D578, history-33) A territory tool picked up with nobody in Give to: the country last given land to.
    if (patch.tool && (patch.tool === 'lasso' || patch.tool === 'polygon' || patch.tool === 'pen') && !['lasso', 'polygon', 'pen'].includes(this.tool) && !this.paintValue && !('paintValue' in patch) && this.world) {
      const recent = (this.recentOwners.length ? this.recentOwners : this.loadRecentOwners()).find((v) => !!this.world!.get('entity', v));
      if (recent) patch = { ...patch, paintValue: recent };
    }
    if (this.groundTakes && 'paintValue' in patch && !('groundTakes' in patch)) patch = { ...patch, groundTakes: false };
    // (D578, history-96) A country given land to goes to the top of Give to's recent ones.
    if (patch.paintValue && patch.paintValue !== this.recentOwners[0]) {
      if (!this.recentOwners.length) this.recentOwners = this.loadRecentOwners();
      const next = [patch.paintValue, ...this.recentOwners.filter((x) => x !== patch.paintValue)].slice(0, 5);
      patch = { ...patch, recentOwners: next };
      try { localStorage.setItem(`mapmaker.recentOwners.${this.projectId ?? ''}`, JSON.stringify(next)); } catch { /* this visit only */ }
    }
    Object.assign(this, patch);
    this.notify();
  }

  /**
   * Say something (D499): `info` a hint or a step to take (grey), `refusal` what cannot be done as asked (grey),
   * `done` a result (blue), `error` a real failure (red: said in plain words with the computer's own as details, and
   * kept until closed). At most one button (`action`). The same said again at once is one message with a count.
   */
  toast(text: string, kind: MessageKind = 'info', action?: MessageAction, o: MessageOptions = {}) {
    let details = o.details;
    if (kind === 'error' && !details) { const p = plainFailure(text); text = p.text; details = p.details; }
    const id = ++this.toastSeq;
    // (feedback-15) A window's complaint ("The event cannot end before it starts") is said inside that window.
    const win = kind === 'refusal' ? openWindow() : null;
    // (starmap-31) A short refusal of a click on the star map is said beside the pointer for a moment, not in the corner.
    const p = this.mapPointer;
    const typing = typeof document !== 'undefined' && !!(document.activeElement as HTMLElement | null)?.closest?.('input, textarea, select');
    if (kind === 'refusal' && !win && !action && !typing && this.onStarMap && p && Date.now() - p.at < 1500 && text.length < 160) {
      this.logMessage(text, kind);
      const note = { id, text, x: p.x, y: p.y };
      this.pointerNote = note;
      setTimeout(() => { if (this.pointerNote === note) { this.pointerNote = null; this.notify(); } }, Math.min(5000, readingMs(text)));
      this.notify();
      return;
    }
    const m: Message = {
      id, text, kind, count: 1, at: Date.now(), stay: o.stay ?? (kind === 'error' || !!win), ms: o.while && !o.brief ? WAIT_MOST : readingMs(text, !!action), ...(win ? { win } : {}), ...(o.while ? { holds: o.while } : {}),
      ...(action ? { action } : {}), ...(details ? { details } : {}), ...(o.group ? { group: o.group, parts: [o.part ?? text] } : {}),
    };
    const lead = o.group === 'undo' ? (parts: string[]) => groupText('Undid', parts) : o.group === 'redo' ? (parts: string[]) => groupText('Redid', parts) : undefined;
    const r = addMessage(this.toasts, m, lead);
    this.toasts = r.shown;
    this.messageLog = keepInLog(this.messageLog, r.now);
    if (this.messagesOpen) this.messagesSeen = r.now.id;
    this.sweepToasts();
    this.notify();
  }
  /** Kept in the list of the last messages without being shown (said already in its own way: the kept-work note). */
  logMessage(text: string, kind: MessageKind = 'info') {
    const m: Message = { id: ++this.toastSeq, text, kind, count: 1, at: Date.now(), stay: false, ms: 0 };
    this.messageLog = keepInLog(this.messageLog, m);
    this.notify();
  }
  /** A result (blue): "Version saved.", "Added 3 cities." */
  result(text: string, action?: MessageAction, o?: MessageOptions) { this.toast(text, 'done', action, o); }
  /** A message put away (its × or its own button was used). */
  dropToast(id: number) { this.toasts = this.toasts.filter((t) => t.id !== id); this.sweepToasts(); this.notify(); }
  /** The pointer rests on the messages: none leaves meanwhile, and each has a moment more after (feedback-28). */
  holdToasts(on: boolean) {
    if (this.toastsHeld === on) return;
    this.toastsHeld = on;
    if (!on) { const now = Date.now(); this.toasts = this.toasts.map((t) => (t.stay || t.at + t.ms - now > 1500 ? t : { ...t, at: now, ms: 1500 })); }
    this.sweepToasts();
  }
  /** The list of the last messages, opened from the bottom line. */
  showMessages(open = !this.messagesOpen) { this.set({ messagesOpen: open, messagesSeen: open ? (this.messageLog[0]?.id ?? 0) : this.messagesSeen }); }
  private toastsHeld = false;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  /** Takes away the messages whose time is up, and waits for the next. */
  private sweepToasts() {
    clearTimeout(this.toastTimer);
    if (this.toastsHeld) return;
    const now = Date.now();
    // (A waiting step's message goes once the app no longer waits for it.)
    const left = this.toasts.filter((t) => t.stay || (t.at + t.ms > now && (!t.holds || t.holds())));
    if (left.length !== this.toasts.length) { this.toasts = left; this.notify(); }
    const next = Math.min(...left.filter((t) => !t.stay).map((t) => (t.holds ? Math.min(now + 400, t.at + t.ms) : t.at + t.ms)));
    if (Number.isFinite(next)) this.toastTimer = setTimeout(() => this.sweepToasts(), Math.max(50, next - now));
  }

  /** Generated planets' heights by their settings (D97), made on first use. */
  private planets = new Map<string, ElevationGrid | 'making'>();
  /** The planets being made, by key: how far along each is (0 to 1). */
  private planetShares = new Map<string, number>();
  /** (D4029) How far along the making of a map's quick planet is (0 to 1), said on the map meanwhile; null once it is made, and for every other map. */
  planetMaking(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): number | null {
    const params = terrainSourceOf(space) === 'planet' ? planetOf(space) : null;
    return params ? this.planetShares.get(planetKey(params)) ?? null : null;
  }

  /**
   * The terrain a map has, if it is ready: Earth's (D94) or a generated planet's (D97). What is not
   * ready yet is loaded or made, and everything is drawn again when it is.
   */
  terrainOf(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined, t: Instant = this.time): { grid: ElevationGrid; key: string } | null {
    const source = terrainSourceOf(space);
    // The Earth through geological time (D134): the heights of the moment shown.
    if (source === 'paleo') {
      if (!this.paleo) { this.needPaleo(); return null; }
      const at = paleoGridAt(this.paleo, ageOf(t));
      return { grid: at.grid, key: at.key };
    }
    // A simulated planet (D156): the heights of the moment shown, from its history.
    if (source === 'sim') {
      // (D1167: a map that is not the open one, too: the globe of another world of its solar system.)
      const def = simOf(space), sim = def ? this.simFor(def, (space as Partial<MapSpaceRow>).id) : null;
      if (!sim) return null;
      // (Today, D277: the planet's relief at about 5 km, where it has been made.)
      const relief = def && ageOf(t) < 0.5 ? this.reliefOf(def) : null;
      if (relief?.base) relief.base.evenCells = true; // (D621)
      if (relief?.base) return { grid: relief.base, key: `sim:${sim.key}:paleo:0.0000:relief:${this.reliefKeyOf(def!)}${relief.lakes ? ':lakes' : ''}` };
      const at = paleoGridAt(sim.set, planetAgeOf(t));
      at.grid.evenCells = true; // (D621)
      return { grid: at.grid, key: `sim:${sim.key}:${at.key}` };
    }
    if (source === 'earth') {
      if (!this.earthTerrain) this.needEarthTerrain();
      return this.earthTerrain ? { grid: this.earthTerrain, key: EARTH_TERRAIN_KEY } : null;
    }
    const params = source === 'planet' ? planetOf(space) : null;
    if (!params) return null;
    // (Map Studio, D4040) A map made by hand whose land is built from the real Earth: that land, once it is here (its own meanwhile).
    const hand = handLandOf(space, t), built = hand ? this.reliefOf(hand)?.base : null;
    if (built) { built.evenCells = true; return { grid: built, key: `${BUILT}${this.reliefKeyOf(hand!)}` }; }
    const key = planetKey(params), have = this.planets.get(key);
    if (have && have !== 'making') { have.evenCells = true; return { grid: have, key }; }
    if (!have) this.makePlanet(params, key);
    return null;
  }

  private makePlanet(params: PlanetParams, key: string): void {
    this.planets.set(key, 'making');
    this.planetShares.set(key, 0);
    planetTerrain(params, (done) => { this.planetShares.set(key, done); this.notify(); }).then(
      (g) => { this.planets.set(key, g); this.planetShares.delete(key); this.notify(); },
      (e: Error) => { this.planets.delete(key); this.planetShares.delete(key); this.toast(e.message, 'error'); },
    );
  }

  /**
   * The land cover of a map with the satellite look (D100), if it is ready: Earth's (loaded on first
   * use), or a planet's worked out from its heights `ground` (sculpted or not), a moment after them.
   */
  coverOf(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined, ground: { grid: ElevationGrid; key: string }, fine = true, own = false): TerrainCover | null {
    const source = terrainSourceOf(space);
    // (Map Studio, D4003) The satellite colours: the software's own picture of the Earth's land, never the photographs.
    if (source === 'earth' && own) {
      if (!this.earthMapColour && !this.mapColourLoading) {
        this.mapColourLoading = true;
        loadEarthMapColour().then((c) => { this.mapColourLoading = false; this.set({ earthMapColour: c }); }, (e: Error) => { this.mapColourLoading = false; this.toast(e.message, 'error'); });
      }
      return this.earthMapColour;
    }
    if (source === 'earth') {
      if (!this.earthCover && !this.coverLoading) {
        this.coverLoading = true;
        loadEarthCover().then((c) => { this.coverLoading = false; this.set({ earthCover: c }); }, (e: Error) => { this.coverLoading = false; this.toast(e.message, 'error'); });
      }
      return this.earthCover;
    }
    // A simulated planet's land seen from space (D160): its biomes today, and at each earlier picture of its history
    // its moment's own, blended between pictures (D167).
    if (source === 'sim') {
      const def = simOf(space), age = /:paleo:(\d+(?:\.\d+)?)/.exec(ground.key);
      if (def && ownRock(def)) own = false; // (Map Studio, D4015: an airless or molten world keeps its own rock's colours)
      // (Map Studio, D4005) The satellite colours: from the planet's own climate, today and at every earlier moment.
      // (D4009: today's land in detail by the close-in rule from its own heights, once made; the climate's picture meanwhile.)
      if (own && def && ground.key.includes(':relief:')) { const whole = simWholeCover(def, ground.grid, ground.key, () => this.notify()); if (whole) return whole; }
      if (own) return def ? this.simCoverAt(def, age ? Number(age[1]) : 0, true) : null;
      // (Today's land in detail, D279: its ground's colours at 5 km once made, the foundation's meanwhile.)
      if (def && ground.key.includes(':relief:')) {
        const r = this.groundOf(def);
        // (D352: with the land's fine pattern where the map shows it.)
        if (r?.groundBase) return fine && r.groundBaseFine ? { ...r.groundBaseFine, key: `ground:${this.reliefKeyOf(def)}:${GROUND_VERSION}:grain`, ice: true, trueLight: true }
          : { ...r.groundBase, key: `ground:${this.reliefKeyOf(def)}:${GROUND_VERSION}`, ice: true, trueLight: true };
      }
      return def && age ? this.simCoverAt(def, Number(age[1])) : null;
    }
    const params = source === 'planet' ? planetOf(space) : null;
    if (!params) return null;
    const radiusKm = (space?.radius_m ?? 6371008.8) / 1000;
    const simple = coverSoon(ground.grid, ground.key, radiusKm, landClimateOf(params), () => this.notify(), own);
    if (own) return simple;
    // Coloured by the climate models (D169), once worked out (the simple colours meanwhile).
    if (terrainLook(space)?.climate) return this.quickCoverFor(params, radiusKm, ground) ?? simple;
    return simple;
  }

  /** (D2001) The Earth's mapped ice, laid over its land in the looks that colour it by its height, if ready (loaded on first use); null for any other world. */
  earthIceOf(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): TerrainCover | null {
    if (terrainSourceOf(space) !== 'earth') return null;
    if (!this.earthIce && !this.iceLoading) {
      this.iceLoading = true;
      loadEarthIce().then((c) => { this.iceLoading = false; this.set({ earthIce: c }); }, (e: Error) => { this.iceLoading = false; this.toast(e.message, 'error'); });
    }
    return this.earthIce;
  }

  /**
   * (Map Studio, D4018) What the flat map shows while the look just chosen is on its way: the other of the two looks
   * from space (the app's own, the satellite colours), where that is made already, so that the map does not fall back
   * to its heights' tints for a second or two. Nothing is started; null where there is none.
   */
  coverMeanwhile(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined, ground: { grid: ElevationGrid; key: string }, fine: boolean, own: boolean): TerrainCover | null {
    const source = terrainSourceOf(space);
    if (source === 'earth') return own ? this.earthCover : this.earthMapColour;
    if (source === 'sim') {
      const def = simOf(space), age = /:paleo:(\d+(?:\.\d+)?)/.exec(ground.key);
      if (!def) return null;
      if (own && ground.key.includes(':relief:') && this.groundOf(def)?.groundBase) return this.coverOf(space, ground, fine);
      const set = this.simCoverSets.get(`${own ? 'sim-cover' : 'sim-mapcolour'}:${contentKey({ def, params: simParams(def) })}`);
      return set ? coverAt(set, age ? Number(age[1]) : 0) : null;
    }
    const params = source === 'planet' ? planetOf(space) : null;
    return params ? coverMade(ground.key, (space?.radius_m ?? 6371008.8) / 1000, landClimateOf(params), !own) : null;
  }

  private quickCovers = new Map<string, TerrainCover | 'making' | 'none'>();
  /** A generated planet's land coloured by the climate models (D169), if worked out (otherwise it is started). */
  private quickCoverFor(params: PlanetParams, radiusKm: number, ground: { grid: ElevationGrid; key: string }): TerrainCover | null {
    const k = `quick-cover:${ground.key}:${radiusKm}`;
    const have = this.quickCovers.get(k);
    if (have === 'none' || have === 'making') return null;
    if (have) return have;
    this.quickCovers.set(k, 'making');
    while (this.quickCovers.size > 3) this.quickCovers.delete(this.quickCovers.keys().next().value!);
    quickPlanetCover(params, radiusKm, ground.grid).then(
      (c) => { this.quickCovers.set(k, c ? { ...c, key: k } : 'none'); this.notify(); },
      (e: Error) => { this.quickCovers.delete(k); this.toast(e.message, 'error'); },
    );
    return null;
  }

  /** Simulated planets' land seen from space through their histories (D167), the last two planets'. */
  private simCoverSets = new Map<string, CoverSet & { asked: boolean[] }>();
  /**
   * A simulated planet's land cover at an age (million years ago), as far as it is ready: today's is made first, and
   * the earlier pictures' all at once when an earlier moment is first shown (everything drawn again as each arrives).
   */
  simCoverAt(def: PlanetDefinition, age: number, own = false): TerrainCover | null {
    const sim = this.simFor(def);
    if (!sim) return null;
    const key = `${own ? 'sim-mapcolour' : 'sim-cover'}:${contentKey({ def, params: simParams(def) })}`;
    let set = this.simCoverSets.get(key);
    if (!set) {
      set = { ages: sim.set.ages, covers: sim.set.ages.map(() => null), key, asked: sim.set.ages.map(() => false) };
      this.simCoverSets.set(key, set);
      while (this.simCoverSets.size > 2) this.simCoverSets.delete(this.simCoverSets.keys().next().value!);
    }
    const s = set, ask = (i: number) => {
      if (s.asked[i]) return;
      s.asked[i] = true;
      (own ? simMapCover : simCover)(def, { frame: simCoverFrame(i, s.ages.length) }).then(
        (c) => { s.covers[i] = { ...c, key: `${key}:${i}` }; this.notify(); },
        // (Today's is asked for again next time; an earlier picture's is left to the pictures beside it.)
        (e: Error) => { if (i === 0) { s.asked[i] = false; this.toast(e.message, 'error'); } },
      );
    };
    ask(0);
    if (age > 0) for (let i = 1; i < s.ages.length; i++) ask(i);
    return coverAt(s, age);
  }

  /** The water running off simulated planets' land at each picture of their histories (D271), the last two planets'. */
  private simRunoffs = new Map<string, Array<RiverRain | 'asked' | null>>();
  /**
   * The water that runs off a simulated planet's land at an age (million years ago), for its map's rivers: that of
   * the history's picture nearest the moment, once worked out (asked for meanwhile; everything drawn again as it
   * arrives). Null for a planet of the first calculation, whose rivers follow its heights alone.
   */
  simRunoffAt(def: PlanetDefinition, age: number): RiverRain | null {
    if (def.engine !== 2) return null;
    const sim = this.simFor(def);
    if (!sim) return null;
    const key = `sim-runoff:${contentKey({ def, params: simParams(def) })}`, ages = sim.set.ages;
    let set = this.simRunoffs.get(key);
    if (!set) {
      set = ages.map(() => null);
      this.simRunoffs.set(key, set);
      while (this.simRunoffs.size > 2) this.simRunoffs.delete(this.simRunoffs.keys().next().value!);
    }
    let i = 0;
    for (let k = 1; k < ages.length; k++) if (Math.abs(ages[k] - age) < Math.abs(ages[i] - age)) i = k;
    const have = set[i], s = set;
    if (have && have !== 'asked') return have;
    if (!have) {
      s[i] = 'asked';
      simRunoff(def, { frame: simCoverFrame(i, ages.length) }).then((r) => { s[i] = r; this.notify(); }, () => { s[i] = null; });
    }
    return null;
  }

  /** Loads Earth's terrain unless it is there or on its way (everything is drawn again when it arrives). */
  /** Simulated planets' land and sea through their histories (D156), by their definitions, made on first use. */
  private sims = new Map<string, { set: PaleoSet; key: string } | 'making'>();
  /** A simulated history being made: how far along (0 to 1), for the interface. */
  simProgress: number | null = null;

  /**
   * (D277) Simulated planets' reliefs, by key (each quality its own, D285): being looked for in the project, being made,
   * or none kept.
   */
  private reliefStates = new Map<string, 'loading' | 'making' | 'none'>();
  /** A relief being made: how far along (0 to 1), of which quality, since when (for the time left), for the interface. */
  reliefProgress: number | null = null;
  reliefMaking: ReliefQuality | null = null;
  private reliefSince = 0;
  private reliefStop: AbortController | null = null;
  /**
   * A simulated planet's relief if it is made: its finest (D285: High's looked for in the project first, then
   * Standard's; while a finer one is made, the coarser one meanwhile).
   */
  reliefOf(def: PlanetDefinition): ReliefMap | null {
    if (!reliefFor(def)) return null;
    for (const quality of QUALITIES) {
      const have = reliefLoaded(def, quality);
      if (have) return have;
      const k = reliefKey(def, quality), state = this.reliefStates.get(k);
      if (state === 'none' || state === 'making') continue;
      if (!state) {
        this.reliefStates.set(k, 'loading');
        loadRelief(def, quality).then((m) => { if (this.reliefStates.get(k) === 'loading') this.reliefStates.set(k, 'none'); if (m) this.reliefStates.delete(k); this.notify(); }, () => { this.reliefStates.set(k, 'none'); this.notify(); });
      }
      return null;
    }
    return null;
  }
  /** The quality of the relief a planet's map uses (null: none yet). */
  reliefQualityOf(def: PlanetDefinition | null): ReliefQuality | null {
    if (!def || !this.reliefOf(def)) return null;
    return bestLoaded(def)?.quality ?? null;
  }
  /** The key of the relief a planet's map uses (its quality's). */
  reliefKeyOf(def: PlanetDefinition): string { return reliefKey(def, this.reliefQualityOf(def) ?? 'standard'); }
  /** What there is of a planet's relief: made (or read), being made, being looked for, none, or none possible. */
  reliefState(def: PlanetDefinition | null): 'ready' | 'making' | 'loading' | 'none' | 'unavailable' {
    if (!def || !reliefFor(def)) return 'unavailable';
    if (this.reliefOf(def)) return 'ready';
    if (QUALITIES.some((q) => this.reliefStates.get(reliefKey(def, q)) === 'making')) return 'making';
    return QUALITIES.every((q) => this.reliefStates.get(reliefKey(def, q)) === 'none') ? 'none' : 'loading';
  }
  /** The quality of a planet's relief being made, if one is. */
  reliefMakingOf(def: PlanetDefinition | null): ReliefQuality | null {
    if (!def) return null;
    return QUALITIES.find((q) => this.reliefStates.get(reliefKey(def, q)) === 'making') ?? null;
  }
  /** About how long is left of a relief being made (s), once enough of it is done to tell. */
  reliefSecondsLeft(): number | null {
    const j = this.reliefJob ? jobFor('relief') : null;
    return j ? secondsLeft(j, performance.now()) : null;
  }
  /** (D502) The planet whose land in detail is being made now: its name and its map, for the other maps' words. */
  reliefWho: { name: string; key: string; spaceId: string } | null = null;
  /** (D502, longwork-24) The land in detail asked for on another planet while one is made: made next. */
  reliefNext: { def: PlanetDefinition; quality: ReliefQuality; spaceId: string; made?: () => void; own?: ElevationGrid } | null = null;
  private reliefJob: JobHandle | null = null;
  /**
   * Makes a planet's relief of a quality (minutes), and keeps it with the project; the map uses it once made. (D502)
   * It is a long job: in the status bar, one count for the land and its colours (longwork-26), a Stop that asks past a
   * minute. Asked for while another planet's is made, it waits for that one and is made next (longwork-24).
   */
  makeReliefFor(def: PlanetDefinition, quality: ReliefQuality = 'standard', spaceId = this.spaceId, made?: () => void, own?: ElevationGrid): void {
    if (!reliefFor(def) || reliefLoaded(def, quality)) return;
    const k = reliefKey(def, quality);
    if (this.reliefStop) {
      if (this.reliefWho?.key === k) return;
      this.reliefNext = { def, quality, spaceId, made, own };
      this.toast(`The land in detail of ${def.name} waits for that of ${this.reliefWho?.name ?? 'another planet'}, then is made.`, 'info');
      this.notify();
      return;
    }
    if (this.reliefNext && reliefKey(this.reliefNext.def, this.reliefNext.quality) === k) this.reliefNext = null;
    this.reliefStates.set(k, 'making');
    this.reliefProgress = 0; this.reliefMaking = quality; this.reliefSince = performance.now();
    const stop = new AbortController();
    this.reliefStop = stop;
    this.reliefWho = { name: def.name, key: k, spaceId };
    // (longwork-26) One count for the land and its colours, shared as the time each takes here.
    const fromKept = quality === 'high' && finerFromKept(def), parts = reliefParts(quality, defaultWorkers(), fromKept);
    // (Map Studio, D4040: land built from the real Earth is another work, some four minutes; its colours follow alike.)
    // (Of a map made by hand, `own` its heights: it has no history, and no colours of its own to follow.)
    const real = def.land ? REAL_LAND_SECONDS : 0, ground = own ? 0 : parts.ground, all = (real || parts.top + parts.tiles + parts.joins + parts.finer + parts.picture) + ground, landShare = all > 0 ? 1 - ground / all : 1;
    const projectId = this.projectId, name = `Land of ${def.name}${quality === 'high' ? ' (High)' : ''}`;
    const here = () => this.projectId === projectId && this.spaceId === spaceId && this.mode === 'world';
    const job = startJob({
      kind: 'relief', key: k, name, share: 0, step: real ? 'Building the land from the real Earth' : 'Making the land in detail',
      // (longwork-25) The starting estimate stands until the real time left is known.
      guess: real ? all : reliefSeconds(quality, defaultWorkers(), fromKept),
      stop: () => this.stopRelief(), losesWork: true,
      open: () => { if (this.projectId === projectId) this.openMap(spaceId); },
      here,
      projectId,
    });
    this.reliefJob = job;
    this.notify();
    const done = () => { this.reliefProgress = null; this.reliefMaking = null; this.reliefStop = null; this.reliefWho = null; this.reliefJob = null; };
    const next = () => {
      const n = this.reliefNext;
      this.reliefNext = null;
      if (n && this.projectId === projectId) this.makeReliefFor(n.def, n.quality, n.spaceId, n.made, n.own);
    };
    makeRelief(def, { quality, signal: stop.signal, ...(own ? { own } : {}), onProgress: (f) => { this.reliefProgress = f; job.update({ share: f * landShare }); this.notifyLive(); } }).then(
      () => {
        this.reliefStates.delete(k); done();
        if (this.projectId !== projectId) { job.stopped(); return; }
        made?.();
        const ready = () => job.done(`Land of ${def.name} ready.`, here() ? undefined : { label: 'Go to it', run: () => { if (this.projectId === projectId && this.world?.get('map_space', spaceId)) this.openMap(spaceId); } });
        if (own) { ready(); this.notify(); next(); return; }
        // (longwork-26) Its colours follow in the same count, with no Stop of their own (they cannot be stopped).
        job.update({ share: landShare, step: 'Colouring the land', stop: undefined });
        this.colouring.wait(k, {
          job, from: landShare,
          ready,
          failed: () => job.failed(`The colours of the land of ${def.name} could not be made.`),
        });
        this.groundOf(def);
        if (!this.groundMaking(def)) this.colouring.end(k, true);
        this.notify();
        next();
      },
      (e: Error) => {
        this.reliefStates.set(k, 'none'); done();
        if (e.name === 'AbortError') job.stopped(`Stopped making the land in detail of ${def.name}: nothing was kept.`);
        else job.failed(`The land in detail of ${def.name} could not be made: ${e.message}`, { label: 'Try again', run: () => { if (this.projectId === projectId) { this.openMap(spaceId); this.makeReliefFor(def, quality, spaceId, made, own); } } });
        this.notify();
        next();
      },
    );
  }
  /**
   * (Map Studio, D4040) A planet's land today built from pieces of the real Earth: shown at once where it is kept with the
   * project, else built first (some minutes, in the background; its own land stays shown meanwhile, and stays kept).
   */
  buildRealLand(def: PlanetDefinition, spaceId = this.spaceId): void {
    const projectId = this.projectId, land = def.land ?? { from: 'earth' as const }, real = { ...def, land };
    const show = () => { const space = this.world?.get('map_space', spaceId); if (this.projectId === projectId && space && !simOf(space)?.land) this.execute((w) => setRealLand(w, spaceId, land)); };
    loadRelief(real).catch(() => null).then((m) => { if (this.projectId !== projectId) return; if (m) { show(); this.notify(); } else this.makeReliefFor(real, 'standard', spaceId, show); });
  }
  /** (Map Studio, D4040) The same for a map made by hand: from its heights at the moment shown, the outline drawn followed closely. */
  buildHandLand(spaceId = this.spaceId): void {
    const projectId = this.projectId, space = this.world?.get('map_space', spaceId), from = heightsMadeFrom(space, this.time);
    if (!space || !from) return;
    const land = { from: 'earth' as const, outline: HAND_OUTLINE, of: from.of }, def = standIn(space, from.params, land), plain = this.planets.get(planetKey(from.params));
    const show = () => { if (this.projectId === projectId && this.world?.get('map_space', spaceId)) this.execute((w) => setRealLand(w, spaceId, land)); };
    loadRelief(def).catch(() => null).then((m) => {
      if (this.projectId !== projectId) return;
      if (m) { show(); this.notify(); return; }
      if (!plain || plain === 'making') { this.toast('This planet\'s own land is still being made: ask again in a moment.', 'info'); return; }
      this.makeReliefFor(def, 'standard', spaceId, show, sculpted(plain, planetKey(from.params), from.strokes, (space.radius_m ?? 6371008.8) / 1000).grid);
    });
  }
  /** (Map Studio, D4040) A planet's own land shown again (what was built stays kept). */
  showOwnLand(spaceId = this.spaceId): void { this.execute((w) => setRealLand(w, spaceId, null)); }
  /** (D502) The jobs of reliefs just made whose colours are being made: one job counts them both. (Map Studio, D4020: by the relief's key.) */
  private colouring = new ReliefColouring();
  /** Stops a relief being made. */
  stopRelief(): void { this.reliefStop?.abort(); }
  /** (longwork-24) The land waiting for another planet's is not made after all. */
  dropReliefNext(): void { this.reliefNext = null; this.notify(); }
  /** (D279) Simulated planets' ground on their reliefs: being made, or failed (not tried again this session), by the relief's key. */
  private groundStates = new Map<string, 'making' | 'failed'>();
  /** A planet's ground being made: how far along (0 to 1), for the interface. */
  groundProgress: number | null = null;
  /**
   * A simulated planet's relief with its ground made (its land's colours at the relief's own level), if it is;
   * otherwise, once its relief is there, the ground is started (in the background workers) and everything drawn again
   * when it is.
   */
  groundOf(def: PlanetDefinition): ReliefMap | null {
    const relief = this.reliefOf(def);
    if (!relief) return null;
    if (relief.groundBase || def.land?.of) return relief; // (Map Studio, D4040: a map made by hand has no colours of its own to make)
    const k = this.reliefKeyOf(def);
    if (!this.groundStates.has(k)) {
      this.groundStates.set(k, 'making');
      this.groundProgress = 0;
      makeGround(def, relief, { onProgress: (f) => { this.groundProgress = f; this.colouring.at(k, f); this.notifyLive(); } }).then(
        () => { this.groundStates.delete(k); this.groundProgress = null; this.colouring.end(k, true); this.notify(); },
        (e: Error) => { this.groundStates.set(k, 'failed'); this.groundProgress = null; if (e.name !== 'AbortError') this.toast(e.message, 'error'); this.colouring.end(k, e.name === 'AbortError'); this.notify(); },
      );
    }
    return null;
  }
  /** (D338) Simulated planets' lakes' shapes: being worked out, or failed (not tried again this session), by the relief's key. */
  private lakeStates = new Map<string, 'making' | 'failed'>();
  /**
   * (D338) A simulated planet's lakes as shapes for its map (today's land in detail), if worked out; otherwise, once
   * its relief is there, they are started (in a background worker: some seconds) and everything drawn again when
   * they are.
   */
  lakesOf(def: PlanetDefinition): PlanetLakes | null {
    const relief = this.reliefOf(def);
    if (!relief) return null;
    if (relief.lakeShapes) return relief.lakeShapes;
    const k = this.reliefKeyOf(def);
    if (!this.lakeStates.has(k)) {
      this.lakeStates.set(k, 'making');
      makeLakes(def, relief).then(
        () => { this.lakeStates.delete(k); this.notify(); },
        (e: Error) => { this.lakeStates.set(k, 'failed'); if (e.name !== 'AbortError') this.toast(e.message, 'error'); this.notify(); },
      );
    }
    return null;
  }
  /** Whether a planet's ground is being made. */
  groundMaking(def: PlanetDefinition | null): boolean { return !!def && this.groundStates.get(this.reliefKeyOf(def)) === 'making'; }
  /** A simulated planet's history, if it is ready (otherwise it is started, and everything drawn again when it is). */
  simFor(def: PlanetDefinition, spaceId = this.spaceId): { set: PaleoSet; key: string } | null {
    const k = contentKey({ def, params: simParams(def) });
    const have = this.sims.get(k);
    if (have && have !== 'making') return have;
    if (!have) {
      this.sims.set(k, 'making');
      this.simProgress = 0;
      // (D502) A long job: its history is worked out for a minute or more (it cannot be stopped part way).
      const projectId = this.projectId;
      const job = startJob({
        kind: 'history', key: k, name: `History of ${def.name}`, share: 0, step: `Simulating ${def.name}'s history`, projectId, quietFor: 3000,
        open: () => { if (this.projectId === projectId && this.world?.get('map_space', spaceId)) this.openMap(spaceId); },
        here: () => this.projectId === projectId && this.spaceId === spaceId,
      });
      simTerrain(def, { onProgress: (f) => { this.simProgress = f; job.update({ share: f }); this.notifyLive(); } }).then(
        (r) => { this.sims.set(k, r); this.simProgress = null; job.done(`The history of ${def.name} is simulated.`, { label: 'Go to it', run: () => { if (this.projectId === projectId && this.world?.get('map_space', spaceId)) this.openMap(spaceId); } }); this.notify(); },
        (e: Error) => { this.sims.delete(k); this.simProgress = null; job.failed(`The history of ${def.name} could not be simulated: ${e.message}`); this.toast(e.message, 'error'); },
      );
    }
    return null;
  }

  /** The maps of the Earth through geological time (D134), once loaded. */
  paleo: PaleoSet | null = null;
  private paleoLoading = false;
  needPaleo(): void {
    if (this.paleo || this.paleoLoading) return;
    this.paleoLoading = true;
    loadPaleo().then((p) => { this.paleoLoading = false; this.set({ paleo: p }); }, (e: Error) => { this.paleoLoading = false; this.toast(e.message, 'error'); });
  }

  needEarthTerrain(): void {
    if (this.earthTerrain || this.terrainLoading) return;
    this.terrainLoading = true;
    loadEarthTerrain().then((g) => { this.terrainLoading = false; this.set({ earthTerrain: g }); }, (e: Error) => { this.terrainLoading = false; this.toast(e.message, 'error'); });
  }

  /** (D8065) A flat map grown past its first size lies on a larger hidden globe: its view stays on the same place, as near as before (after Undo and Redo too). */
  private globeOf = new Map<string, number>();
  private onItsGlobe(id: string, sp: { kind: string; radius_m: number | null } | undefined): void {
    const R = sp?.kind === 'plane' ? sp.radius_m : null, was = this.globeOf.get(id), c = this.cameras.get(id);
    if (!R || was === R) return;
    if (was && c?.projection === 'flat') this.cameras.set(id, carriedCamera(c, was, R));
    this.globeOf.set(id, R);
  }
  get camera(): Camera {
    const key = this.cameraKey(), picture = key.endsWith('#picture');
    const here = this.world?.get('map_space', this.spaceId);
    this.onItsGlobe(key, here);
    let c = this.cameras.get(key);
    if (!picture && isStarMap(here)) {
      // A star map (D452 on) looks down at its plane, perhaps tilted; at first, all of it in view.
      if (c && c.projection !== 'starPlane') c = undefined;
      if (!c) { c = this.homeCamera(); this.cameras.set(key, c); this.atHome.add(this.spaceId); }
    } else {
      // A flat map is always seen in plan; a round map never is (nor a galaxy in three dimensions; its render always is).
      const flat = picture || this.world?.get('map_space', this.spaceId)?.kind === 'plane';
      if (c && (c.projection === 'flat') !== flat) c = undefined;
      if (!c) {
        // (D381) A flat map of its own rectangle opens with the whole of it in view; (D434) a galaxy's render, as its picture.
        const sp = flat && !picture ? this.world?.get('map_space', this.spaceId) : null, f = flatOf(sp);
        // (D537, history-22) A round map with no view kept opens on the land its countries hold at the date viewed (the
        // Mongols fill the view, not a corner of it); the whole world when none is held. Kept once the history is read.
        const land = !picture && !flat ? this.landCamera() : null;
        c = picture ? pictureCamera() : flat ? { ...flatCamera(), ...(f ? flatFit(f, radiusOf(sp), this.mapSize[0], this.mapSize[1]) : {}) } : isSpaceMap(here) ? this.spaceHome() /* (D622) a space map seen from above at an angle, on the Timeline's small map too */ : land ?? defaultCamera();
        if (land !== undefined) this.cameras.set(key, c);
        if (land) this.opening.set(key, { c, w: this.mapSize[0], h: this.mapSize[1] });
      }
      const first = this.opening.get(key), [w, h] = this.mapSize;
      if (first?.c === c && (first.w !== w || first.h !== h)) { c = keptOnMap(c, w, h); this.cameras.set(key, c); this.opening.set(key, { c, w, h }); }
      // (timeline-94) The Timeline's small map of a round map filled from top to bottom: no dark bands over the Earth.
      if (this.previewing() && !flat && here?.kind === 'sphere' && !isSpaceMap(here)) c = fillingCamera(c, this.mapSize[0], this.mapSize[1]);
    }
    return c;
  }
  /** (D665) A round map's first view while nobody has moved it, and the size of the map it was made for: kept off the poles as that size changes. */
  private opening = new Map<string, { c: Camera; w: number; h: number }>();
  /** (D537) A camera framing the land held at the date viewed; null for none held; undefined while the history is not read yet. */
  landCamera(): Camera | null | undefined {
    const w = this.world, e = this.engine, sp = w?.get('map_space', this.spaceId);
    if (!w || !sp || sp.kind !== 'sphere' || isSpaceMap(sp)) return null;
    if (!e || !this.layerId) return this.layerId ? undefined : null;
    try {
      const box = landBox(w, e, this.spaceId, this.layerId, this.time);
      if (!box) return null;
      // (Land round all the world: the whole world, as before.)
      if (box.east - box.west > 300) return null;
      return cameraOn(defaultCamera(), box, this.mapSize[0], this.mapSize[1], 0.85);
    } catch { return null; }
  }
  /** (D676) A map as it was last seen here; the whole of it where it was never open. */
  seenCamera(id: string): Camera {
    const sp = this.world?.get('map_space', id), picture = !!this.galaxyPicture(id), star = starMapSettings(sp), flat = picture || sp?.kind === 'plane', [w, h] = this.mapSize;
    this.onItsGlobe(id, sp);
    const kept = this.cameras.get(picture ? `${id}#picture` : id), shape = star ? 'starPlane' : flat ? 'flat' : null;
    if (kept && (shape ? kept.projection === shape : kept.projection !== 'flat' && kept.projection !== 'starPlane')) return kept;
    if (picture) return pictureCamera();
    if (star) return fitStarCamera(star.radiusLy, w, h);
    const f = flat ? flatOf(sp) : null;
    return flat ? { ...flatCamera(), ...(f ? flatFit(f, radiusOf(sp), w, h) : {}) } : isSpaceMap(sp) ? this.spaceHome(id) : defaultCamera();
  }
  /** The view a map of space opens with, all of it in sight; (D3015) a galaxy of the new look a little nearer, as the map's panel (or a shot's frame) allows. */
  spaceHome(id = this.spaceId, [w, h] = this.mapSize): Camera {
    const st = this.seenSpace(this.world?.get('map_space', id));
    return spaceCamera(st?.look?.chart || this.galaxyMap(id) ? 0 : galaxyOpens(st?.galaxy, w, h));
  }
  setCamera(c: Camera) { this.cameras.set(this.cameraKey(), c); this.atHome.delete(this.spaceId); this.notifyLive(); }
  /** (D7010) The view put on something elsewhere, at once: where nothing of the picture before can be carried there, it is drawn finely straight away (MapView). */
  viewJumped = false;
  jumpCamera(c: Camera) { this.viewJumped = Math.abs(c.zoom - this.camera.zoom) > 0.7; this.setCamera(c); }
  /** The working view's size in pixels when last drawn (a flat map's first view fits its rectangle to it). */
  mapSize: [number, number] = [1260, 810];
  /** The view that shows the whole of the current world. */
  homeCamera(): Camera {
    const cfg = starMapSettings(this.world?.get('map_space', this.spaceId));
    if (cfg) {
      const flat = this.mapSize ? fitStarCamera(cfg.radiusLy, this.mapSize[0], this.mapSize[1]) : defaultStarCamera(cfg.radiusLy);
      // (D6000) Seen in 3D, the whole of it in 3D.
      const now = this.cameras.get(this.cameraKey());
      return (now?.projection === 'starPlane' ? in3D(now) : opensIn3D(this.spaceId)) ? to3D(flat, cfg.radiusLy, this.starAngle()) : flat;
    }
    return { ...defaultCamera(), projection: this.cameras.get(this.spaceId)?.projection ?? 'equirectangular' };
  }
  /** Show the whole of the current world, and keep showing all of it if the map's panel changes size. */
  /** (D533) Whether the map viewed is still as it was first shown (no move or zoom since). */
  cameraAtHome(): boolean { return this.atHome.has(this.spaceId); }
  goHome() { this.cameras.set(this.cameraKey(), this.homeCamera()); this.atHome.add(this.spaceId); this.notify(); }
  /** The map's panel reports its size, so that "the whole map" can mean the whole of this panel. */
  setMapSize(w: number, h: number) {
    if (this.mapSize[0] === w && this.mapSize[1] === h) return;
    this.mapSize = [w, h];
    if (this.onStarMap && this.atHome.has(this.spaceId)) { this.cameras.set(this.cameraKey(), this.homeCamera()); this.notify(); }
  }

  /** (D6000) The angle at which a star map is first seen in 3D (its look's). */
  private starAngle(): number {
    const lk = this.world ? this.lookPreview ?? mapLook(this.world.get('map_space', this.spaceId)) : null;
    const v = lk ? Number(lk.set['depth.tiltAngle'] ?? findTheme(lk.theme, lk, themeLibrary(this.world!)).values['depth.tiltAngle']) : NaN;
    return Math.max(15, Math.min(75, v || DEPTH_ANGLE));
  }
  /** (D6000) The star map open seen in 3D, or as the flat map; kept on this computer, map by map. No step of Undo. */
  seeStars(deep: boolean) {
    const cfg = starMapSettings(this.world?.get('map_space', this.spaceId)), from = this.camera, id = this.spaceId;
    if (!cfg || in3D(from) === deep) return;
    const home = this.atHome.has(id);
    if (deep) this.starTurn.set(id, from.rotation);
    glide(from, deep ? to3D(from, cfg.radiusLy, this.starAngle()) : toFlat(from, this.starTurn.get(id) ?? 0), (c) => { this.cameras.set(id, c); this.atHome.delete(id); this.notifyLive(); }, () => { if (home) this.atHome.add(id); this.notify(); });
    keepSeen(id, deep);
  }
  /** (D6000) The star map open was leant back, or stood up flat, by hand. */
  leantStars() {
    const cfg = starMapSettings(this.world?.get('map_space', this.spaceId)), c = this.camera, id = this.spaceId;
    if (!cfg) return;
    keepSeen(id, in3D(c));
    const full = in3D(c) && c.eye! > eyeFor(cfg.radiusLy) * 1.001 ? { ...c, eye: eyeFor(cfg.radiusLy) } : null;
    if (full) glide(c, full, (x) => { this.cameras.set(id, x); this.notifyLive(); }, () => this.notify());
  }
  /** How the flat map was turned before it was seen in 3D (the way back). */
  private starTurn = new Map<string, number>();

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
    if (pv.plan.problem) { this.toast(pv.plan.problem, 'refusal'); return undefined; }
    this.stopPlay();
    const r = this.execute((w) => applyPlan(w, this.spaceId, pv.plan, pv.replaces));
    if (!r) return undefined;
    const n = pv.plan.order.length;
    this.set({ gen: null, selection: { kind: 'event', id: r.eventId }, ...(r.powerId ? { paintValue: r.powerId } : {}) });
    this.fitTimelineTo(pv.plan.start, pv.plan.end);
    this.result(pv.replaces ? 'The event was written again.' : n ? `Written as one event: ${n} star${n === 1 ? '' : 's'}.` : 'Written as one event.');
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

  /** (journeys-17) The choice kept on going to map `id`: a country, person, event or group, but not onto or off a star map (whose working state starts afresh, D482). */
  private choiceKept(id: string): Selection | null {
    const w = this.world;
    if (!w || isStarMap(w.get('map_space', id)) || isStarMap(w.get('map_space', this.spaceId))) return null;
    return keptAcrossMaps(w, this.selection);
  }

  /** Look at another world of the project. */
  switchSpace(id: string) {
    if (!this.world?.get('map_space', id)) return;
    const before = this.spaceId;
    const layer = this.world.all('layer').find((l) => l.space_id === id && l.kind === 'partition');
    this.set({ spaceId: id, layerId: layer?.id ?? '', selection: this.choiceKept(id), presentCamera: null, pending: null, measure: [], routeDraft: [], regionDraft: [], regionStars: [], contextMenu: null, brushGroupId: null, starFilter: NO_STAR_FILTER, starList: 'stars', styleRouteKind: 'all', tool: 'select', treatyDraft: [], borderPreview: null, gen: null, timePlaying: false, starCompare: { at: null, ghost: false, gains: false } });
    this.mapChanged(before);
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
  centreOn(star: Pick<Star, 'lon' | 'lat'> & Partial<Pick<Star, 'height'>>, minZoom?: number) {
    const c = this.camera;
    // (D6000: in 3D the view then circles the star itself, at its height.)
    this.setCamera({ ...c, ...(in3D(c) ? { height: star.height ?? 0 } : {}), lon: star.lon, lat: star.lat, zoom: minZoom === undefined ? c.zoom : Math.max(c.zoom, minZoom) });
  }

  async loadApp() {
    loadBasemap().then((b) => {
      this.set({ basemap: b });
      // The detailed coastlines follow in the background (unless the working view does without them),
      // so that the first close look at a coast does not have to wait for them.
      if (this.viewSettings.coast === 'full') setTimeout(() => { loadBasemapDetail(b).then(() => this.notify(), () => undefined); }, 1500);
    }, (e: Error) => this.toast(e.message, 'error'));
    // The shipped typefaces arrive a moment after the first picture; the map is then drawn again with them.
    Promise.all([ensureFonts(), uiFontReady()]).then(() => { this.fontsLoaded++; forgetWidths(); this.notify(); });
    try {
      const info = await Api.app();
      this.appVersion = info.version;
      this.appDesktop = !!info.desktop;
      this.projectsDir = info.projectsDir;
      this.projects = await Api.projects();
      this.appUnreachable = null;
    } catch (e) {
      this.appUnreachable = (e as Error).message;
      throw e;
    } finally { this.notify(); }
  }

  /**
   * (start-12, D552) The project made by New project without a name: it takes its first map's name (the gallery's
   * optional "Project name" box, else the map's), once that map is made.
   */
  autoNamed: string | null = null;
  /** A new project (D235): with no map yet, opened in Map Studio with the gallery of maps in front. */
  async createProject(name: string) {
    // (D502) Long jobs of the open project under way: asked first.
    if (!(await leaveProjectOk(this.projectId, 'Making a new project'))) return;
    const info = await Api.createProject(name.trim() || 'New project', null);
    this.autoNamed = name.trim() ? null : info.id;
    // (Made from the projects popup over an open project, D440: that one is closed first, as by Close project.)
    if (this.projectId) this.closeProject();
    await this.openProject(info.id);
    this.openGallery();
  }
  /**
   * (start-12, start-27, D552) The open project renamed: what waits to be written is written, the project is closed,
   * its folder renamed, and it is opened again under its new name (its kept drafts go with it).
   */
  async renameOpenProject(name: string): Promise<boolean> {
    const from = this.projectId, to = name.trim();
    if (!from || !to || to === from) return false;
    if (!(await leaveProjectOk(from, 'Renaming the project'))) return false;
    const page = this.pageNow(), home = this.home;
    this.closeProject();
    try { await this.queue; } catch { /* a failed save has said so itself */ }
    let id = from;
    try { const r = await Api.renameProject(from, to); carryKept(from, r.id, 'moved'); id = r.id; } catch (e) { this.toast((e as Error).message, 'error'); }
    await this.openOrRecover(id);
    if (this.pageNow() !== page) this.setPage(page);
    if (home) this.openHome();
    this.set({ projects: await Api.projects().catch(() => this.projects) });
    return id !== from;
  }
  /** Design (D236): the Looks panel in front, in the page worked in if it holds one, else in the Looks studio. */
  design() {
    // (D691) On a chart: how the event or thing chosen looks on it.
    if (this.pageNow() === 'charts') { this.set({ storyTab: 'chosen' }); this.openPanel('story-design'); return; }
    if (!panelOn('looks', this.pageNow())) this.jumpTo('looks');
    this.openPanel('looks');
    // (D538, history-82) A short flash of the Looks panel, so a press with it already in view is seen to do something.
    if (typeof document !== 'undefined') setTimeout(() => {
      const h = document.querySelector<HTMLElement>('.dock-panel-host[data-panel=looks]');
      if (!h) return;
      h.classList.remove('flash'); void h.offsetWidth; h.classList.add('flash');
      setTimeout(() => h.classList.remove('flash'), 900);
    }, 30);
  }
  /**
   * A shape drawn with the Looks studio's tools (S8, D251): into the drawing chosen of the country designed, or into a
   * new one over its others (then chosen), made with the line and fill set for a new drawing. One undo step.
   */
  drawShape(shape: DrawShape) {
    // (D567, looks-93) A country's design, or a layer's drawings over the whole map.
    const e = this.drawOwner();
    if (!e) { this.toast(`Choose a ${this.world?.get('map_space', this.spaceId)?.kind === 'plane' ? 'district' : 'country'} first: click it with Select.`); return; }
    const w = (this.lookWorld ?? this.world)!;
    const chosen = this.drawingId ? drawingsOfOwner(w, e.id).find((d) => d.id === this.drawingId) ?? null : null;
    // (A pattern, D254, holds a tile, not the land: laid on the land again to be drawn into.)
    if (chosen?.mode === 'pattern') { this.toast(`"${chosen.name}" is a pattern that follows ${e.name}: lay it on the land (in its Looks) to draw into it.`); return; }
    const into = chosen ? chosen.id : null;
    const id = this.executeLooks((wd) => addDrawingShape(wd, e.id, into, shape, { stroke: this.drawNew.stroke, fill: this.drawNew.fill }));
    if (id !== undefined && id !== this.drawingId) this.set({ drawingId: id });
  }
  /** (D533) Whether the Text tool can write on a design now (a country chosen), else why not, said. */
  writeTextCheck(): boolean {
    if (!this.drawOwner()) { this.toast(`Choose a ${this.world?.get('map_space', this.spaceId)?.kind === 'plane' ? 'district' : 'country'} first: click it with Select.`); return false; }
    return true;
  }
  /** (D567) What the design tools draw on: the country chosen, or the layer chosen (over the whole map); its name. */
  drawOwner(): { id: string; name: string } | null {
    const sel = this.selection, w = this.lookWorld ?? this.world;
    if (!w) return null;
    if (sel?.kind === 'layer') { const l = w.get('layer', sel.id); return l ? { id: l.id, name: `the layer "${l.name}" (over the whole map)` } : null; }
    const e = sel?.kind === 'entity' ? w.get('entity', sel.id) : null;
    return e && (e.type_id === 'polity' || e.type_id === 'faction') ? { id: e.id, name: e.name } : null;
  }
  /** Words written at a place with the Text tool (D253), asked for, then drawn as a shape is. */
  async writeText(at: DrawLL) {
    const e = this.drawOwner();
    if (!e) { this.toast(`Choose a ${this.world?.get('map_space', this.spaceId)?.kind === 'plane' ? 'district' : 'country'} first: click it with Select.`); return; }
    const words = await this.askText('Text', `The words, written on the design of ${e.name}`, '', 'Write');
    if (words) this.drawShape({ kind: 'text', at, text: words, ...this.textStyle, angle: 0 });
  }
  /** A drawing taken away from a country's design (D251); the country designed again. */
  removeDrawing(owner: string, id: string) {
    if (this.executeLooks((wd) => removeDrawing(wd, owner, id)) !== undefined) this.set({ drawingId: null });
  }
  /**
   * An event drawn into (D243): History in front, recording into it (from its start unless the date viewed is within
   * it), a drawing tool in hand.
   */
  drawInHistory(id: string) {
    if (!this.world?.get('event', id) || this.saidUndated(id)) return;
    this.jumpTo('history');
    // (D578, history-33) Give to starts on the one the event already gives land to (the Mongol Empire for Mohi),
    // else on the last country given land to; never on "Nobody".
    const gives = this.world.all('effect').filter((f) => f.event_id === id && (f.kind === 'assign' || f.kind === 'annex'))
      .map((f) => { const it = parseJSON<Record<string, unknown> | null>(f.intent, null); return typeof it?.value === 'string' ? it.value : typeof it?.to === 'string' ? it.to : null; })
      .find((v): v is string => !!v && !!this.world!.get('entity', v));
    const recent = (this.recentOwners.length ? this.recentOwners : this.loadRecentOwners()).find((v) => !!this.world!.get('entity', v));
    const start = gives ?? this.paintValue ?? recent ?? null;
    this.set({ selection: { kind: 'event', id }, multi: null, ...(start ? { paintValue: start } : {}) });
    this.recordInto(id);
    // (D518, journeys-5) The map framed on what the event already changes, when that is out of view.
    this.frameEvents([id], true);
  }

  /**
   * (D518) The map viewed on this page framed on the land and places some events change (`onlyIfOut`: only when they
   * are not all in view already). Whether anything was framed.
   */
  frameEvents(ids: string[], onlyIfOut = false): boolean {
    if (!this.world || !this.engine) return false;
    const box = eventsBox(this.world, this.engine, ids, this.spaceId);
    if (!box) return false;
    const [w, h] = this.mapSize, cam = this.camera;
    if (onlyIfOut && boxInView(cam, box, w, h)) return false;
    const next = cameraOn(cam, box, w, h);
    if (!next) return false;
    this.setCamera(next);
    return true;
  }

  /** (D518, planets-2, timeline-35) History opened at the date and the place the Timeline's small map shows. */
  openInHistory() {
    const cam = this.camera;
    this.jumpTo('history');
    this.setCamera({ ...this.camera, lon: cam.lon, lat: cam.lat, zoom: cam.zoom });
  }

  /** (D689) An event with no date yet: said to need one before anything is drawn in it. */
  private saidUndated(id: string): boolean {
    const e = this.world?.get('event', id);
    if (!e || !undated(e)) return false;
    this.toast(`“${e.name}” has no date yet: the map is drawn at a date. Give it one first.`, 'refusal');
    return true;
  }
  /**
   * What is drawn goes into an event without asking (D243, D244): from its start unless the date viewed is within it,
   * a drawing tool in hand; or (null) into none, the drawing asking again.
   */
  recordInto(id: string | null) {
    const e = id ? this.world?.get('event', id) : null;
    if (!e) { this.set({ recordEventId: null }); return; }
    if (this.saidUndated(e.id)) return;
    const start = fromStore(e.start_day, e.start_ms), end = e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : start;
    const inside = compare(this.time, start) >= 0 && compare(this.time, end) <= 0;
    this.set({ recordEventId: e.id, time: inside ? this.time : start, tool: this.tool === 'select' ? 'lasso' : this.tool });
  }

  /** A shot of an event (D243): its time (a month after a moment), the map as viewed, named for it; Presentation in front. */
  shotOfEvent(id: string) { this.shotOfEvents([id]); }

  /**
   * A shot of events (D243, D245: "Make a shot of these events"): from the first's start to the last's end (a month
   * after a moment), the map as viewed, named for them; Presentation in front with it chosen. One undo step.
   */
  /**
   * A timelapse of the whole history (improvement pass): from the first change to the last, at an even pace (a second
   * for every eight years, 10 s to 2 min), the date shown to the year, every change animated. (D522, session-17) Made
   * again, the shot of that name follows the history's dates now instead of a second one beside it; (session-16) it
   * opens on its last frame, where the countries stand; (session-26) the History menu makes it too.
   */
  /**
   * (session-5) Every moment the map viewed changes: the history's changes, and on a flat or city map the years in which
   * its things are built or gone (in the map's calendar), each once, in order.
   */
  changeTimes(): Instant[] {
    const base = this.engine?.changeInstants() ?? [];
    const sp = this.world?.get('map_space', this.spaceId);
    if (!this.world || sp?.kind !== 'plane') return base;
    const years = mapYears(this.world, this.spaceId);
    if (!years.length) return base;
    const cal = calendarOfSpace(sp), seen = new Set(base.map((t) => `${t.day}:${t.ms}`));
    const more = years.map((y) => cal.fromCivil({ year: y })).filter((t) => !seen.has(`${t.day}:${t.ms}`));
    return [...base, ...more].sort(compare);
  }

  /** (`chapter`, D676: from its first event to its last, framed on what its events change.) */
  shotOfWholeHistory(openIt = false, format?: ShotSettings['format'], chapter?: { id: string; from: Instant; to: Instant; events: string[] }): string | null {
    const w = this.world, name = (chapter && w?.get('event_group', chapter.id)?.name) || 'Whole history';
    const times = this.changeTimes().filter((t) => Number.isFinite(t.day));
    if (!w || (!times.length && !chapter)) { this.toast('No history yet: draw or import some.', 'refusal'); return null; }
    const first = chapter?.from ?? times[0], last = chapter?.to ?? times[times.length - 1];
    const span = Math.max(1, last.day - first.day), pad = Math.max(30, Math.round(span * 0.02));
    const start = add(first, -pad), end = add(last, pad);
    const years = (end.day - start.day) / 365.2425;
    const seconds = secondsFor(years);
    // (D519, session-12) Framed on all the land that changes when it is not all in view; else as viewed.
    let cam = this.camera;
    const box = this.engine ? eventsBox(w, this.engine, chapter?.events ?? [...new Set(w.all('effect').map((f) => f.event_id))], this.spaceId) : null;
    if (box && !boxInView(cam, box, this.mapSize[0], this.mapSize[1])) cam = cameraOn(cam, box, this.mapSize[0], this.mapSize[1]) ?? cam;
    const settings = defaultShot(this.spaceId, cam, start, end, 24, seconds);
    if (chapter) settings.chapter = chapter.id;
    if (this.branch !== MAIN_BRANCH) settings.branch = this.branch;
    settings.time = settings.time.map((k) => ({ ...k, ease: 'linear' as Ease }));
    const precision = years > 30 ? 'year' : years > 2 ? 'month' : 'day';
    settings.overlays = settings.overlays.map((o) => (o.kind === 'date' ? { ...o, datePrecision: precision } : o));
    settings.transitions = { ...shotTransitions(settings), mode: 'all' };
    if (format) settings.format = format;
    // (D9008, border moves) A film made now moves by default, stands before its first change and rests after its last.
    const engine = this.engine!, film = movingFilm(w, engine, settings);
    const oldRow = w.all('sequence').find((q) => { const st = q.name === name ? parseJSON<ShotSettings | null>(q.settings, null) : null; return !!st && st.spaceId === this.spaceId && st.chapter === chapter?.id; });
    const old = oldRow ? { id: oldRow.id, settings: parseJSON<ShotSettings>(oldRow.settings, settings) } : null;
    const next = old ? broughtUpToDate(w, engine, old.settings, settings) : { ...film, madeSeconds: film.frames / film.fps };
    const id = old
      ? (this.execute((wd) => ({ ...updateSequence(wd, old.id, { settings: next }), label: `${name}: brought up to date` })), old.id)
      : this.execute((wd) => createSequence(wd, name, next));
    if (!id) return null;
    if (openIt) this.jumpTo('shots');
    this.set({ shotId: id, shotFrame: Math.max(0, next.frames - 1), presentCamera: null, playing: false });
    if (old) this.result(`The “${name}” shot now runs from the first ${chapter ? 'event' : 'change'} to the last`);
    return id;
  }

  /** `of` (D687): a period with these events in it, by its own name and dates. */
  shotOfEvents(ids: string[], of?: { name: string; start: Instant; end: Instant }) {
    const w = this.world;
    const evs = (w ? ids.map((id) => w.get('event', id)).filter((e): e is EventRow => !!e && !undated(e)) : []).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms);
    if (!w || (!evs.length && !of)) return;
    const start = of?.start ?? fromStore(evs[0].start_day, evs[0].start_ms);
    const last = of?.end ?? evs.reduce((m, e) => { const t = e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : fromStore(e.start_day, e.start_ms); return compare(t, m) > 0 ? t : m; }, start);
    const end = last.day > start.day ? last : add(start, 30);
    const name = of?.name ?? (evs.length === 1 ? evs[0].name : `${evs[0].name} to ${evs[evs.length - 1].name}`);
    // (D518, journeys-18) Framed on the land and places the events change when they are out of view; else as viewed.
    let cam = this.camera;
    const box = this.engine ? eventsBox(w, this.engine, evs.map((e) => e.id), this.spaceId) : null;
    if (box && !boxInView(cam, box, this.mapSize[0], this.mapSize[1])) cam = cameraOn(cam, box, this.mapSize[0], this.mapSize[1]) ?? cam;
    const plain = defaultShot(this.spaceId, cam, start, this.engine && !of ? eventsOver(w, this.engine, this.spaceId, evs.map((e) => e.id), end) : end);
    if (this.branch !== MAIN_BRANCH) plain.branch = this.branch;
    // (D9008, border moves) It stands a moment before the first change, and gives the last its whole time.
    const settings = this.engine ? movingFilm(w, this.engine, plain) : plain;
    const sid = this.execute((wd) => ({ ...createSequence(wd, name, settings), label: of || evs.length === 1 ? `A shot of "${name}"` : `A shot of ${evs.length} events` }));
    if (!sid) return;
    this.jumpTo('shots');
    this.set({ shotId: sid, shotFrame: 0, presentCamera: null, playing: false });
  }


  /**
   * The Timeline studio's own panels (D241): Groups, Types, Branches and Statistics brought to the front where the
   * page has them; elsewhere, what they hold in a dialog.
   */
  panelOrDialog(id: PanelId, dialog: DialogName) {
    if (panelOn(id, this.pageNow()) && !this.home) this.openPanel(id);
    else this.set({ dialog });
  }
  /** Map Studio's gallery of maps in front (New map). */
  openGallery() {
    // (dialogs-139) From another page the gallery opens as a window over the work, as on the star map's screen; in Map
    // Studio, and while a project has no map yet, it is Map Studio's panel.
    if (this.world?.all('map_space').length && (this.home || (this.pageNow() !== 'map' && this.mode === 'world'))) { this.set({ dialog: 'new-world' }); return; }
    this.setPage('map');
    // (D530, flatcity-85) A large window over the map, as on the star screen, closed after Create map; the old tab
    // beside the map is still opened by Window › New map (and comes to the front where a layout keeps it).
    // (dialogs-139) While the project has no map yet, the gallery is Map Studio's panel (there is no map to cover).
    if (this.panelOpen('gallery') || !this.world?.all('map_space').length) this.openPanel('gallery');
    else this.set({ dialog: 'new-world' });
  }

  /**
   * (D440) A project chosen in the projects popup. Over an open project: the same one, and the popup only closes;
   * another, and the open one is closed first (its picture taken), exactly as by Close project and opening from the
   * start.
   */
  async switchProject(id: string) {
    if (this.projectId === id) { this.set({ dialog: null }); return; }
    // (D502, continuity-6, longwork-30) Long jobs of the open project under way: asked first.
    if (!(await leaveProjectOk(this.projectId, 'Opening another project'))) return;
    if (this.projectId) this.closeProject();
    // (D11002) A newer online save of it comes first (and may bring a new name).
    if (this.beforeOpen) id = await this.beforeOpen(id).catch(() => id);
    await this.openOrRecover(id);
    if (this.projectId === id) this.opensOn?.();
  }
  /** (D11002) A project about to be opened from the Projects window (online-now.ts): the name it opens under. */
  beforeOpen: ((id: string) => Promise<string>) | null = null;
  /** (dialogs-76) A version kept at once (Ctrl+S), named after the last change, as Versions and backups names one left unnamed. */
  async keepVersionNow(): Promise<void> {
    const id = this.projectId;
    if (!id) return;
    try {
      await this.flush();
      const label = this.journal.undoLabel ? `After “${this.journal.undoLabel}”` : 'Version';
      await this.pictureNow();
      await Api.createVersion(id, label);
      this.result(`Version kept: ${label}. File › Versions and backups… returns to it.`);
    } catch (e) { this.toast(`The version could not be saved: ${(e as Error).message}`, 'error'); }
  }
  /** (D440) The projects popup over the open project (File › Open or start a project…): its picture is taken afresh for its tile. */
  showProjects(asNew = false) {
    try { this.beforeClose?.(); } catch { /* the picture is not worth a fault */ }
    Api.projects().then((projects) => this.set({ projects }), () => undefined);
    this.projectsAsNew = asNew;
    this.set({ dialog: 'projects' });
  }
  /** (start-42) The Projects window opened by File › New project…: its New project window open at once. */
  projectsAsNew = false;

  /**
   * (D613, continuity-27) The project is open in another window (another tab, or the browser version beside the desktop
   * app): only looking at it here changes nothing; working in both makes each change in one throw away the next made
   * in the other. `elsewhere` is the question asked before it opens; `lookingOnly` that it was opened only to look;
   * `alsoOpen` how many other windows work on the open project now (said in a line at the top).
   */
  elsewhere: { id: string; resolve: (how: 'look' | 'work' | null) => void } | null = null;
  lookingOnly = false;
  alsoOpen = 0;
  private refuseLooking(): void {
    this.toast('You are only looking at this project here (it is open in another window): nothing is changed. “Work on it here” at the top lets you change it.', 'refusal');
    this.notify();
  }
  /** Working on the project in this window after all (asked again if another window still works on it). */
  async workHere(): Promise<void> {
    const id = this.projectId;
    if (!id || !this.lookingOnly) return;
    const others = await Api.presence(id).then((r) => r.others, () => 0);
    if (others && !confirm('This project is still open in another window. Changes made in both windows throw each other away: close it there first.\n\nWork on it here anyway?')) return;
    // (Read again first: the other window may have changed it since it was opened here.)
    await this.openProject(id, 'Reading the project again…');
    this.set({ lookingOnly: false });
    this.sayPresence();
  }
  /** Says this window has the open project (every 15 seconds, main.tsx), and hears how many others work on it. */
  sayPresence(): void {
    const id = this.projectId;
    if (!id) return;
    Api.presence(id, { looking: this.lookingOnly }).then((r) => { if (this.projectId === id && r.others !== this.alsoOpen) this.set({ alsoOpen: r.others }); }, () => undefined);
  }

  /** Open a project; if its file is damaged, offer to recover it from its newest healthy backup. */
  async openOrRecover(id: string) {
    // (D496) What a project just closed still has to write is written first: it may be this one, opened again.
    try { await this.queue; } catch { /* a failed save has said so itself */ }
    // (D613) Open in another window: asked first whether only to look.
    let looking = false;
    if (id !== this.projectId) {
      const others = await Api.presence(id).then((r) => r.others, () => 0);
      if (others) {
        const how = await new Promise<'look' | 'work' | null>((resolve) => this.set({ elsewhere: { id, resolve } }));
        this.set({ elsewhere: null });
        if (!how) return;
        looking = how === 'look';
      }
    }
    try {
      await this.openProject(id);
      if (looking) this.set({ lookingOnly: true });
      this.sayPresence();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'damaged') {
        // (D581, continuity-9) Which backup, its date and what it holds, said before; no programmer's cause.
        const pre = await Api.recoverPreview(id).then((x) => x.backup).catch(() => null);
        const n = (k: number, one: string, many: string) => `${k.toLocaleString()} ${k === 1 ? one : many}`;
        const holds = pre ? ` (${n(pre.maps, 'map', 'maps')}, ${n(pre.countries, 'country', 'countries')}, ${n(pre.events, 'event', 'events')})` : '';
        const ok = confirm(`This project's file is damaged and cannot be opened safely.\n\n${pre ? `Restore it from the automatic backup of ${new Date(pre.createdAt).toLocaleString()}${holds}?` : 'Restore it from its newest healthy automatic backup?'} Changes made after that backup will be lost. The damaged file is kept in the project's "damaged" folder.`);
        if (!ok) return;
        try {
          const r = await Api.recover(id);
          await this.openProject(id);
          // (A message that stays: what came back, what is lost, where the damaged copy is.)
          this.result(`Recovered from the backup of ${new Date(r.restoredFrom).toLocaleString()}${holds}. Changes made after it are lost. The damaged file is kept in: ${r.damagedFolder}`, { label: 'Show in folder', run: () => void Api.showFolder(id, 'project').catch(() => undefined) }, { stay: true });
        } catch (e2) {
          this.toast(`Could not recover the project: ${(e2 as Error).message}`, 'error');
        }
      } else this.toast(`Could not open the project: ${(e as Error).message}`, 'error');
    }
  }

  async openProject(id: string, cover = 'Opening project…') {
    const before = this.projectId;
    this.busy = cover;
    this.notify();
    try {
      const data = await Api.open(id);
      // (The rows just read are the world's to keep: nothing else holds them.)
      this.world = World.fromSnapshot(data.snapshot, true);
      this.engines = new Map();
      this.useBranch(MAIN_BRANCH);
      this.projectId = id;
      setFoundationProject(id);
      // (A planet's relief is looked for in this project afresh, D277; its ground made afresh, D279.)
      this.reliefStates.clear();
      this.groundStates.clear();
      setAssetBase(`/api/projects/${encodeURIComponent(id)}/assets/`, () => this.notify());
      // (D391) A city's pictures from far are made a few at a time: the map is drawn again as they come.
      this.renderer.flatPainter.onTiles = () => this.notify();
      this.projectDir = data.dir;
      this.journal = data.journal;
      readDiary(id);
      const spaces = this.world.all('map_space').sort((a, b) => a.sort_order - b.sort_order);
      this.spaceId = spaces[0]?.id ?? '';
      // (D530, mapstudio-10) Map Studio opens on its map, whatever tab was left in front in the last project.
      for (const k of ['map', 'map-flat'] as const) { const live = this.docks[k].live, h = holderOf(live, VIEWER); if (h) this.docks = { ...this.docks, [k]: { ...this.docks[k], live: activate(live, h.id, VIEWER) } }; }
      this.restoreView(id);
      this.drafts = [];
      this.draftId = null;
      Api.drafts(id).then((d) => { if (this.projectId === id) this.set({ drafts: d, draftId: d.find((x) => x.spaceId === this.spaceId)?.id ?? null }); }, () => undefined);
      this.layerId = this.world.all('layer').find((l) => l.space_id === this.spaceId && l.kind === 'partition')?.id ?? '';
      this.selection = this.chosenBefore;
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
      this.starCompare = { at: null, ghost: false, gains: false };
      this.halted = false;
      this.offline = null;
      // (D613) Opened to work unless openOrRecover says otherwise; the window that had a project before says it has gone.
      if (before !== id) { this.lookingOnly = false; if (before) Api.presenceGone(before).catch(() => undefined); }
      this.alsoOpen = 0;
      this.fitTimeline();
      { const own = this.chapterYears(); if (own) this.fitTo(own); }
      // (D524, timeline-114) The timeline's zoom kept with the project's view comes back (on the same map).
      // (D685: not where it was all of the story, as it was fitted until then, with a wide margin.)
      { const z = this.keptZoom, h = this.historyYears(), pad = h ? Math.max(5, (h.end - h.start) * 0.15) : 0, was = h ? { start: h.start - pad, end: h.end + pad } : { start: 900, end: 2100 }; this.keptZoom = null; if (z && z.space === this.spaceId && !(Math.abs(z.start - was.start) < 0.01 && Math.abs(z.end - was.end) < 0.01)) this.timeline = { start: z.start, end: z.end }; }
      try { localStorage.setItem('mapmaker.lastProject', id); } catch { /* storage may be unavailable */ }
      // (D496) The window and the tab carry the open project's name.
      Api.projects().then((list) => { const n = list.find((x) => x.id === id)?.name; if (n && this.projectId === id && typeof document !== 'undefined') document.title = `${n} · Map Maker`; }, () => undefined);
      // (D440) The desktop app's window, small while it showed the projects alone, is made full.
      Api.windowFull().catch(() => undefined);
    } finally {
      this.busy = null;
      this.notify();
    }
  }

  // ---------------------------------------------------------------- border pen drafts

  /** Unfinished border-pen lines of the open project (kept in its folder, outside the history). */
  drafts: BorderDraft[] = [];
  draftId: string | null = null;
  private draftTimer: ReturnType<typeof setTimeout> | undefined;

  get draft(): BorderDraft | null { return this.drafts.find((d) => d.id === this.draftId) ?? null; }
  /** Finish the current draft (set by the map view, which knows the zoom for snapping). */
  finishDraft: () => void = () => {};

  private saveDraftsSoon() {
    const id = this.projectId;
    if (!id) return;
    clearTimeout(this.draftTimer);
    const drafts = this.drafts;
    this.draftTimer = setTimeout(() => { Api.saveDrafts(id, drafts).catch((e: Error) => this.toast(`The border draft could not be saved: ${e.message}`, 'error')); }, 300);
  }

  private changeDraft(id: string, change: (d: BorderDraft) => BorderDraft | null) {
    this.drafts = this.drafts.flatMap((d) => { if (d.id !== id) return [d]; const n = change(d); return n ? [{ ...n, updated: new Date().toISOString() }] : []; });
    if (this.draftId && !this.drafts.some((d) => d.id === this.draftId)) this.draftId = null;
    this.saveDraftsSoon();
    this.notify();
  }

  /** Start a new draft on the map being viewed (it becomes the current one). */
  newDraft(): string {
    const n = this.drafts.filter((d) => d.spaceId === this.spaceId).length + 1;
    const d: BorderDraft = { id: `draft_${Date.now().toString(36)}_${Math.round(Math.random() * 1e6).toString(36)}`, name: `Border draft ${n}`, spaceId: this.spaceId, owner: this.paintValue, points: [], pieces: [], updated: new Date().toISOString() };
    this.drafts = [...this.drafts, d];
    this.draftId = d.id;
    this.saveDraftsSoon();
    this.notify();
    return d.id;
  }

  /** Add a point to the current draft; `newPiece` starts a new piece (pressing again after letting go). */
  penAdd(ll: [number, number], newPiece: boolean) {
    const id = this.draft && this.draft.spaceId === this.spaceId ? this.draftId! : this.newDraft();
    if (newPiece) this.penRedo = []; // a new piece ends what can be put back
    // (Drawn freehand after curves, D232: the curves are kept as the points they make.)
    this.changeDraft(id, (d) => ({ ...withoutCurve(d), points: [...d.points, ll], pieces: newPiece ? [...d.pieces, d.points.length] : d.pieces }));
  }

  /**
   * The current draft's curves set (D232; a new draft if none): the path after the points drawn freehand before them,
   * laid out as points. `edit`: a change to anchors already there (nothing to put back is lost); otherwise an anchor added.
   */
  penCurve(anchors: Anchor[], edit = false) {
    const id = this.draft && this.draft.spaceId === this.spaceId ? this.draftId! : this.newDraft();
    if (!edit) this.penRedo = [];
    this.changeDraft(id, (d) => curveDraft(d, anchors));
  }

  /** The points of the last piece drawn, replaced (by the piece made to follow the land, D148). */
  penReplaceLastPiece(points: Array<[number, number]>) {
    const d = this.draft;
    if (!d || !d.pieces.length || points.length < 1) return;
    const from = d.pieces[d.pieces.length - 1];
    this.changeDraft(d.id, (x) => ({ ...x, points: [...x.points.slice(0, from), ...points] }));
  }

  /** Take back the last piece drawn (it can be put back with penRedoPiece until a new piece is drawn). */
  penUndoPiece() {
    const d = this.draft;
    if (!d || !d.pieces.length) return;
    // (In curves, D232: the last anchor.)
    if (d.curve?.length) {
      const last = d.curve[d.curve.length - 1];
      this.penRedoCurve = [...(this.penRedoCurve.length && this.penRedoDraft === d.id ? this.penRedoCurve : []), last];
      this.penRedo = [];
      this.penRedoDraft = d.id;
      this.changeDraft(d.id, (x) => (x.curve!.length > 1 ? curveDraft(x, x.curve!.slice(0, -1)) : { ...withoutCurve(x), points: x.points.slice(0, x.curveStart ?? 0), pieces: x.pieces.filter((k) => k < (x.curveStart ?? 0)) }));
      return;
    }
    const from = d.pieces[d.pieces.length - 1];
    this.penRedo = [...(this.penRedo.length && this.penRedoDraft === d.id ? this.penRedo : []), d.points.slice(from)];
    this.penRedoDraft = d.id;
    this.changeDraft(d.id, (x) => ({ ...x, points: x.points.slice(0, from), pieces: x.pieces.slice(0, -1) }));
  }

  /** Put back the piece last taken back. */
  penRedoPiece() {
    const d = this.draft;
    if (d && this.penRedoDraft === d.id && this.penRedoCurve.length) {
      const a = this.penRedoCurve[this.penRedoCurve.length - 1];
      this.penRedoCurve = this.penRedoCurve.slice(0, -1);
      this.changeDraft(d.id, (x) => curveDraft(x, [...(x.curve ?? []), a]));
      return;
    }
    if (!d || this.penRedoDraft !== d.id || !this.penRedo.length) return;
    const piece = this.penRedo[this.penRedo.length - 1];
    this.penRedo = this.penRedo.slice(0, -1);
    this.changeDraft(d.id, (x) => ({ ...x, points: [...x.points, ...piece], pieces: [...x.pieces, x.points.length] }));
  }

  /** Pieces taken back from the current draft, to put back (last first). */
  private penRedo: Array<Array<[number, number]>> = [];
  /** Anchors taken back from the current draft's curves (D232), to put back (last first). */
  private penRedoCurve: Anchor[] = [];
  private penRedoDraft: string | null = null;

  discardDraft(id: string) { this.changeDraft(id, () => null); }
  /** (D537) A draft deleted brought back (the note's Undo). */
  restoreDraft(d: BorderDraft) { if (this.drafts.some((x) => x.id === d.id)) return; this.drafts = [...this.drafts, d]; this.draftId = d.id; this.saveDraftsSoon(); this.notify(); }
  renameDraft(id: string, name: string) { this.changeDraft(id, (d) => ({ ...d, name })); }
  setDraftOwner(id: string, owner: string | null) { this.changeDraft(id, (d) => ({ ...d, owner })); }

  /** Make another draft the current one (and show its map and owner). */
  resumeDraft(id: string) {
    const d = this.drafts.find((x) => x.id === id);
    if (!d) return;
    const layerId = d.spaceId === this.spaceId ? this.layerId : this.world?.all('layer').find((l) => l.space_id === d.spaceId && l.kind === 'partition')?.id ?? '';
    this.set({ draftId: id, spaceId: d.spaceId, layerId, paintValue: d.owner, tool: 'pen' });
  }

  /** Called as a project is closed, while it is still there (its small picture is taken, D372). */
  beforeClose: (() => void) | null = null;
  /** (D615) The project's picture taken now (before a version is kept, so that the version keeps it), set by thumbnail.ts. */
  freshPicture: (() => Promise<void>) | null = null;
  /** (D615) A picture taken now, waited for at most a few seconds (a version is never held up long for it). */
  async pictureNow(): Promise<void> {
    const take = this.freshPicture;
    if (!take) return;
    await Promise.race([take().catch(() => undefined), new Promise((r) => setTimeout(r, 4000))]);
  }
  /** When a project's small picture was last kept (the projects page fetches them anew). */
  thumbsAt = 0;

  /** Projects closed with changes still waiting to be written (D496): the journal each had, for those writes. */
  private leftOpen = new WeakMap<World, { journal: JournalState; failed: boolean }>();

  /** (D502, continuity-6) File › Close project: with long jobs of it under way, asked first. */
  async closeProjectAsked(): Promise<void> {
    if (!(await leaveProjectOk(this.projectId))) return;
    if (this.projectId) this.closeProject();
  }

  closeProject() {
    this.endGesture(true);
    // (D683) Where it was left, for the next time: what changed in the last half second too.
    this.saveViewNow();
    // (D502) Its long jobs end with it (asked before, where a person closed it); its notes go too.
    // (Map Studio, D4020: a land whose colours are on their way has no Stop, so it would stay in the next project's bar.)
    if (this.projectId) { for (const j of jobsOf(this.projectId)) j.stop?.(); this.colouring.leave(); dropNotesOf(this.projectId); }
    this.reliefNext = null;
    try { this.beforeClose?.(); } catch { /* the picture is not worth a fault */ }
    // (What still waits to be written is written after the close, D496; not after a failed save, which nothing follows.)
    if (this.world && !this.halted) this.leftOpen.set(this.world, { journal: this.journal, failed: false });
    if (typeof document !== 'undefined') document.title = 'Map Maker';
    // (D499) The changes a failed save left are this project's: the next starts with none.
    this.unsaved = [];
    this.offlineTried = null;
    this.offlineLooking = false;
    // (D613) This window no longer has it open.
    if (this.projectId) Api.presenceGone(this.projectId).catch(() => undefined);
    this.lookingOnly = false;
    this.alsoOpen = 0;
    this.projectId = null;
    forgetDiary();
    setFoundationProject(null);
    this.reliefStates.clear();
    this.groundStates.clear();
    this.world = null;
    this.engine = null;
    this.engines = new Map();
    this.branch = MAIN_BRANCH;
    this.selection = null;
    this.lastPaintTime = null;
    this.cameFrom = null;
    this.home = null; this.leftOff = null;
    this.trail.clear();
    this.mode = 'world';
    // (A draft stays kept with the project it was made in, D490, D496; its note and the dialogs go.)
    this.keptNote = null;
    this.dialog = null;
    void this.loadApp();
    this.notify();
  }

  async reload() {
    if (this.projectId) {
      const keepSpace = this.spaceId, keepLayer = this.layerId;
      // (D499, feedback-34) Said as what it is: the same project read again from the disk.
      await this.openProject(this.projectId, 'Reloading the project…');
      if (this.world?.get('map_space', keepSpace)) { this.spaceId = keepSpace; this.layerId = keepLayer; }
      this.notify();
    }
  }

  /** As execute, for a command that gives nothing back: true when the project took the change, false when it was refused. */
  did(fn: (w: World, e: Engine) => CommandResult<unknown>): boolean {
    let ok = false;
    this.execute((w, e) => { const r = fn(w, e); ok = true; return r; });
    return ok;
  }

  /**
   * A drawing's question closed by × or Escape (D496): the drawing is put aside, not thrown away, and a note offers to
   * bring it back (until the next drawing; for this visit). Only the question's Cancel drops it.
   */
  putAside(): void {
    const p = this.pending;
    if (!p) return;
    const target = this.spaceId;
    writeDraft('drawing', target, { v: 1, work: p, savedAt: Date.now() }, { memory: true });
    this.set({ pending: null, keptNote: { kind: 'drawing', target } });
  }

  /** Run a command locally, then save it. Returns the command's result, or undefined if it failed. */
  execute<T>(fn: (w: World, e: Engine) => CommandResult<T>): T | undefined {
    if (!this.world || !this.engine || !this.projectId) return undefined;
    if (this.halted) { this.toast('Changes cannot be saved right now, so editing is paused.', 'refusal'); return undefined; }
    // (D613, continuity-27) Opened only to look (it is open in another window): nothing is changed here.
    if (this.lookingOnly) { this.refuseLooking(); return undefined; }
    // An undo or redo on its way changes the map when it arrives: a change made meanwhile would be built on what is about to go.
    // (D580, feedback-44) So a change made meanwhile waits and is made right after it, on the map as it then is.
    if (this.stepping) { this.queue = this.queue.then(() => { this.execute(fn); }); return undefined; }
    let r: CommandResult<T>;
    takeLockedSkipped();
    try {
      // (D673) An event made on the way (a drawing's, cities', a plan's) goes where the user is working.
      this.world.newEventsIn = this.newEventsIn();
      r = fn(this.world, this.engine);
    } catch (e) {
      takeLockedSkipped();
      // (D499) A command that refuses (a locked country, a date out of range) is a refusal, not a failure.
      this.toast((e as Error).message, 'refusal');
      this.notify();
      return undefined;
    }
    // Land of locked countries that the edit left as it was (D87).
    // (D499, feedback-32) Each by the name the map shows at the date, with its own name beside it when that differs.
    const keptIds = lockedSkippedIds();
    const kept = takeLockedSkipped().map((name, i) => { const at = keptIds[i] ? this.engine?.nameAt(keptIds[i], this.time) : null; return at && at !== name ? `${at} (${name})` : name; });
    if (kept.length) {
      const who = kept.length > 4 ? `${kept.slice(0, 4).join(', ')} and ${kept.length - 4} more` : kept.length === 1 ? kept[0] : `${kept.slice(0, -1).join(', ')} and ${kept[kept.length - 1]}`;
      // (D580, feedback-19) The land left out outlined for a moment; "Unlock and apply" takes the edit back, unlocks
      // them and makes it again (not offered within a stroke of many steps, whose undo takes back more).
      const ids = keptIds.filter(Boolean);
      try {
        const st = this.engine.partitionState(this.spaceId, this.layerId, this.time), lockedSet = new Set(ids), faces: number[] = [];
        for (const [f, v] of st) if (v.value && lockedSet.has(v.value)) faces.push(f);
        this.flashOutline(this.spaceId, faces, '#ff5a5a', 3000);
      } catch { /* no land to outline here */ }
      const again = !this.gesture && r.diffs.length ? () => {
        this.undo();
        // (D670) What unlocking gives back is nothing, as a refusal does: said here, or the change was never made again.
        this.queue = this.queue.then(() => { if (this.execute((w) => ({ ...setLocked(w, ids, false), result: true }))) this.execute(fn); });
      } : null;
      this.toast(`The land of ${who} was left as it was: ${kept.length === 1 ? 'it is' : 'they are'} locked.`, 'info', again ? { label: 'Unlock and apply', run: again } : undefined);
    }
    this.validateSelection();
    // (D519, session-13) The years shown widen to take in what was drawn (never narrower: only further out).
    if (r.diffs.length) this.widenTimeline();
    this.notify();
    if (r.diffs.length) {
      this.editedAt = Date.now();
      const g = this.gesture;
      if (g && g.world !== this.world) { clearTimeout(g.timer); this.gesture = null; }
      // (D8041) A piece of a step that grows is no part of a gesture: what that has changed so far is saved before it.
      if (r.grows) { this.saveGesture(); this.save(r.label, r.diffs, r.grows); } else if (this.gesture) {
        // (Within a gesture, D483: shown now, saved with the rest of it when it ends.)
        const held = this.gesture;
        // (D606) One by one: spread, the hundred thousand changes of adding every country overflowed the stack.
        appendAll(held.diffs, r.diffs);
        held.label = r.label;
        clearTimeout(held.timer);
        held.timer = setTimeout(() => this.saveGesture(), GESTURE_IDLE_MS);
      } else this.save(r.label, r.diffs);
    }
    return r.result;
  }

  /**
   * Save one step of changes made locally (see execute). (D498) How a map is seen is no step of Undo: what a command
   * changes of a flat map's Close-up, Heights or Tilted is kept with the map by the service, apart from the step it
   * makes of the rest (world-model/view-fields.ts); a change of that alone is no step at all.
   */
  private save(label: string, diffs: RowDiff[], grows?: GrowingStep): void {
    if (!this.projectId) return;
    const projectId = this.projectId;
    const world = this.world;
    // (D498, journeys-4) Where the step was made: the map in view and the date, said by Undo when it is elsewhere.
    const place: StepPlace = { spaceId: this.spaceId, time: this.time };
    this.queue = this.queue.then(async () => {
      // Once a save has failed, later changes were built on top of it: none of them are sent, and
      // the project is reloaded from disk (the only trustworthy copy) as soon as that is possible.
      // (D496) A project closed while changes were still waiting: they are written all the same, in their order, against
      // the journal it had (before, closing dropped them without a word).
      const left = world && this.world !== world ? this.leftOpen.get(world) : undefined;
      if (left) {
        if (left.failed) return;
        try { left.journal = (await Api.commit(projectId, label, diffs, left.journal.head, grows ? grows.seq : undefined)).journal; if (grows && left.journal.wrote) grows.seq = left.journal.wrote; } catch (e) {
          left.failed = true;
          this.toast(`${quotedOnce(label)} could not be saved as the project was closed: ${(e as Error).message}`, 'error');
        }
        return;
      }
      if (this.world !== world) return;
      // (D499) Made before editing paused: kept with the one that failed, to be sent again by Try again.
      if (this.halted) { if (this.offline && this.offline !== SERVICE_STOPPED) this.unsaved.push({ label, diffs }); return; }
      try {
        const was = this.journal.undoSeq;
        const res = await Api.commit(projectId, label, diffs, this.journal.head, grows ? grows.seq : undefined);
        this.journal = res.journal;
        if (grows && res.journal.wrote) grows.seq = res.journal.wrote;
        // (A change of view alone made no step: the step before keeps its place.)
        if (res.journal.undoSeq && res.journal.undoSeq !== was) { this.notePlace(projectId, res.journal.undoSeq, place); noteStep(projectId, res.journal.undoSeq, label, diffs); }
      } catch (e) {
        this.halted = true;
        if (e instanceof ApiError && e.status === 409) {
          // (D499, feedback-8) A change lost: said in a message that stays until closed (a failure), naming it.
          this.toast(`${quotedOnce(label)} was not saved because the project changed on disk: the project has been reloaded, and that change is lost.`, 'error');
          await this.reloadFromDisk();
        } else {
          this.unsaved.push({ label, diffs });
          this.offline = `Your last change (${quotedOnce(label)}) could not be saved: ${(e as Error).message}`;
        }
      }
      this.notify();
    });
  }

  /**
   * A gesture (D483): a number box or a slider dragged, a box's arrows or an arrow key held on it. What it changes is
   * shown at once as ever, and saved as one step when it ends: one undo, one write to the disk. `depth` counts the
   * presses still held (number-scrub.ts begins and ends them); a gesture left with nothing changed for a few seconds
   * has what it changed so far saved, so that nothing waits long unsaved.
   */
  private gesture: { depth: number; diffs: RowDiff[]; label: string; world: World; timer: ReturnType<typeof setTimeout> | undefined } | null = null;

  beginGesture(): void {
    if (this.gesture) { this.gesture.depth++; return; }
    if (this.world) this.gesture = { depth: 1, diffs: [], label: '', world: this.world, timer: undefined };
  }

  /** The end of a press begun with beginGesture (`all`: of every press still held). */
  endGesture(all = false, label?: string): void {
    const g = this.gesture;
    if (!g) return;
    if (!all && --g.depth > 0) return;
    // (D498: several commands made one step can be named for the whole, as an import of several files is.)
    if (label && g.diffs.length) g.label = label;
    this.saveGesture();
    this.gesture = null;
  }

  /** Save what the gesture under way has changed so far, as one step. */
  private saveGesture(): void {
    const g = this.gesture;
    if (!g) return;
    clearTimeout(g.timer);
    g.timer = undefined;
    const diffs = g.diffs.length && g.world === this.world ? composeDiffs(g.diffs) : [];
    g.diffs = [];
    if (diffs.length) this.save(g.label, diffs);
  }

  /** (D8041) No gesture, Undo or Redo is under way and changes can be made: work in the background may put its next piece on the map. */
  get betweenSteps(): boolean { return !this.stepping && !this.gesture && !this.halted && !this.lookingOnly; }

  /** Wait until every pending save has reached the disk (what a gesture under way has changed so far among them, D483). */
  flush(): Promise<unknown> { this.saveGesture(); return this.queue; }

  private checking = false;
  /**
   * (D496) Looked for now and then while a project is open (main.tsx), so the service's stopping is said soon, before
   * the next change is made and lost. Only no answer at all counts, twice in a row; a busy service answers late.
   */
  async checkService(): Promise<void> {
    if (!this.projectId || this.offline || this.halted || this.checking) return;
    const id = this.projectId;
    this.checking = true;
    try {
      for (let i = 0; i < 2; i++) {
        try { await Api.app(); return; } catch (e) {
          if (e instanceof ApiError) return;
          if (i === 0) await new Promise((r) => setTimeout(r, 3000));
        }
      }
      if (this.projectId !== id || this.offline || this.halted) return;
      this.offline = SERVICE_STOPPED;
      this.notify();
    } finally { this.checking = false; }
  }

  /** Replace the in-memory project with what is on disk, discarding anything that was not saved. */
  async reloadFromDisk(): Promise<boolean> {
    try {
      await Api.app();
      await this.reload();
      this.halted = false;
      this.offline = null;
      this.offlineTried = null;
      this.offlineLooking = false;
      // (D499, continuity-4) What was dropped is named, in a message that stays.
      const lost = this.unsaved.map((u) => quotedOnce(u.label));
      this.unsaved = [];
      if (lost.length) this.toast(`The project was reloaded from the disk. Not saved, and gone: ${lost.length > 6 ? `${lost.slice(0, 6).join(', ')} and ${lost.length - 6} more` : lost.join(', ')}.`, 'error');
      return true;
    } catch (e) {
      // (feedback-7) The changes not saved stay listed; the notice says the try failed, and when.
      this.offlineTried = Date.now();
      this.offlineLooking = false;
      if (!this.unsaved.length) this.offline = `Map Maker's background service cannot be reached: ${(e as Error).message}`;
      return false;
    } finally {
      this.notify();
    }
  }

  /**
   * (D499, continuity-4) Try again: the changes not saved are sent once more, in their order; if they all go through,
   * nothing is lost and editing goes on. With none waiting (the service was found stopped, an undo failed), the service
   * is asked whether it answers again, and the project read again only after a failed undo.
   */
  async retrySaving(): Promise<boolean> {
    const id = this.projectId;
    if (!id) return false;
    try {
      await Api.app();
      while (this.unsaved.length) {
        const u = this.unsaved[0];
        this.journal = (await Api.commit(id, u.label, u.diffs, this.journal.head)).journal;
        if (this.journal.undoSeq) noteStep(id, this.journal.undoSeq, u.label, u.diffs);
        this.unsaved.shift();
      }
      if (this.offline && this.offline !== SERVICE_STOPPED && /^(Undo|Redo) failed/.test(this.offline)) return await this.reloadFromDisk();
      this.halted = false;
      this.offline = null;
      this.offlineTried = null;
      this.offlineLooking = false;
      return true;
    } catch (e) {
      this.offlineTried = Date.now();
      this.offlineLooking = false;
      // (A commit refused for a project changed on disk cannot be sent again: only reloading mends it.)
      if (e instanceof ApiError && e.status === 409) this.offline = `${this.offline ?? ''} The project changed on disk meanwhile, so only reloading it can mend this.`.trim();
      return false;
    } finally {
      this.notify();
    }
  }

  // ---------------------------------------------------------------- the app's one Undo (D498; undo.ts)
  /**
   * The map's own drawing in hand (a shape's points, MapView): takes its last point back and says true, or false with
   * none (`doIt` false: only says). Undo asks it before taking back a kept change (commands.ts).
   */
  drawingBack: ((doIt: boolean) => boolean) | null = null;
  /** What is open over the map with steps of its own (a studio), the innermost last: Undo and Redo are its own meanwhile. */
  private undoScopes: UndoScope[] = [];
  /** Whether a studio's own steps are the Undo now. */
  get inUndoScope(): boolean { return this.undoScopes.length > 0; }
  /** A studio opens (its steps become the app's Undo) until what is given back is called. */
  openUndoScope(scope: UndoScope): () => void {
    this.undoScopes.push(scope);
    this.notify();
    return () => { const i = this.undoScopes.indexOf(scope); if (i >= 0) this.undoScopes.splice(i, 1); this.notify(); };
  }
  /** What Undo and Redo would do now: the top buttons, the Edit menu and the keys all ask here. */
  undoNow(): UndoNow {
    const sc = this.undoScopes[this.undoScopes.length - 1];
    if (sc) return { canUndo: !!sc.undoLabel, canRedo: !!sc.redoLabel, undoLabel: sc.undoLabel, redoLabel: sc.redoLabel, undoWhere: '', redoWhere: '', place: sc.place };
    const j = this.journal;
    return { canUndo: j.canUndo, canRedo: j.canRedo, undoLabel: j.undoLabel, redoLabel: j.redoLabel, undoWhere: this.whereWords(this.placeOf(j.undoSeq)), redoWhere: this.whereWords(this.placeOf(j.redoSeq)), place: null };
  }
  /**
   * The app's Undo: in a studio, the last step of its design; else the project's last step. (A gesture under way is
   * saved first: the step undone is the one it makes, D483.)
   */
  undo() {
    const sc = this.undoScopes[this.undoScopes.length - 1];
    if (sc) { sc.undo(); return; }
    this.endGesture(true);
    this.historyStep('undo');
  }
  redo() {
    const sc = this.undoScopes[this.undoScopes.length - 1];
    if (sc) { sc.redo(); return; }
    this.endGesture(true);
    this.historyStep('redo');
  }

  /**
   * Where each step of this visit was made (journeys-4): the map in view and the date then, by the step's number. Kept
   * for the visit (and a reload of the window); of an older step only its name is known.
   */
  private places = new Map<number, StepPlace>();
  private placesOf = '';
  private notePlace(projectId: string, seq: number, place: StepPlace): void {
    if (this.placesOf !== projectId) this.loadPlaces(projectId);
    this.places.set(seq, place);
    if (this.places.size > 400) for (const k of [...this.places.keys()].slice(0, this.places.size - 300)) this.places.delete(k);
    try { sessionStorage.setItem(`mapmaker.steps.${projectId}`, JSON.stringify([...this.places].map(([n, p]) => [n, p.spaceId, toJSONValue(p.time)]))); } catch { /* storage may be unavailable */ }
  }
  private loadPlaces(projectId: string): void {
    this.places = new Map();
    this.placesOf = projectId;
    try {
      const raw = JSON.parse(sessionStorage.getItem(`mapmaker.steps.${projectId}`) ?? '[]') as Array<[number, string, unknown]>;
      for (const [n, spaceId, t] of raw) this.places.set(n, { spaceId, time: fromJSONValue(t as Parameters<typeof fromJSONValue>[0]) });
    } catch { /* none kept */ }
  }
  private placeOf(seq: number | null | undefined): StepPlace | null {
    if (!seq || !this.projectId) return null;
    if (this.placesOf !== this.projectId) this.loadPlaces(this.projectId);
    return this.places.get(seq) ?? null;
  }
  /** Where a step is, in words, when that is not what is in view now: "on Earth copy", "at 12 March 1241", both, or ''. */
  private whereWords(p: StepPlace | null): string {
    if (!p || !this.world) return '';
    const sp = this.world.get('map_space', p.spaceId), parts: string[] = [];
    if (sp && p.spaceId !== this.spaceId) parts.push(`on ${sp.name}`);
    if (p.time.day !== this.time.day) { try { parts.push(`at ${calendarNow().format(p.time, 'day')}`); } catch { /* a date the calendar cannot write */ } }
    return parts.join(', ');
  }
  /** The map and the date a step was made at come into view. */
  private showPlace(p: StepPlace): void {
    if (!this.world) return;
    if (this.world.get('map_space', p.spaceId) && p.spaceId !== this.spaceId) this.switchSpace(p.spaceId);
    if (p.time.day !== this.time.day) this.setTime(p.time);
  }

  /**
   * How many problems History Health has found, as last counted. Counting compares every change
   * with every other, which takes a while on a long history: so the count follows edits a moment
   * later instead of holding each one up (the dialog itself always shows the current list).
   */
  private problems: { engine: Engine | null; revision: number; count: number; timer: ReturnType<typeof setTimeout> | undefined; seen?: Set<string>; events?: Map<string, string[]> } = { engine: null, revision: -1, count: 0, timer: undefined };
  /** When the user's own edit last changed the project (ms): a problem it makes is said at once (feedback-5). */
  private editedAt = 0;
  /** (D580, feedback-21) Each event with a problem, and the events it clashes with (names), from the live problems. */
  private problemEventMap(): Map<string, string[]> {
    const m = new Map<string, string[]>();
    const name = (id?: string) => (id ? this.world?.get('event', id)?.name ?? '' : '');
    for (const c of this.liveConflicts()) {
      const add = (a: string, b?: string) => { const l = m.get(a) ?? []; const n = b ? name(b) : ''; if (n && !l.includes(n)) l.push(n); m.set(a, l); };
      add(c.eventId, c.otherEventId);
      if (c.otherEventId) add(c.otherEventId, c.eventId);
    }
    return m;
  }
  /** The events with a History Health problem (worked out a moment after an edit, as the count is). */
  problemEvents(): Map<string, string[]> { this.problemCount(); return this.problems.events ?? new Map(); }
  problemCount(): number {
    const engine = this.engine, p = this.problems;
    if (!engine) return 0;
    const revision = engine.revision;
    if (p.engine !== engine) { clearTimeout(p.timer); this.problems = { engine, revision, count: this.liveConflicts().length, events: this.problemEventMap(), timer: undefined, seen: new Set(engine.conflicts.map((c) => `${c.kind}|${c.effectId}|${c.otherEventId ?? ''}`)) }; return this.problems.count; }
    if (p.revision !== revision) {
      clearTimeout(p.timer);
      p.timer = setTimeout(() => {
        if (this.engine !== engine) return;
        const count = this.liveConflicts().length, changed = count !== p.count;
        // (D499, feedback-5) A problem an edit just made is said at once, by the map, with the way to it.
        const key = (c: { kind: string; effectId: string; otherEventId?: string }) => `${c.kind}|${c.effectId}|${c.otherEventId ?? ''}`;
        const before = p.seen ?? new Set(engine.conflicts.map(key));
        const fresh = Date.now() - this.editedAt < 3000 ? engine.conflicts.filter((c) => !before.has(key(c))) : [];
        p.seen = new Set(engine.conflicts.map(key));
        if (fresh.length) {
          const c = fresh[0], other = c.otherEventId ? this.world?.get('event', c.otherEventId) : undefined;
          this.toast(other ? `This change clashes with ${quotedOnce(other.name)}: see History Health.` : `This change made a problem in History Health: ${c.message}`, 'info', { label: 'Show', run: () => this.set({ dialog: 'health' }) },
            // (D693) Undone or mended meanwhile: nothing left to say.
            { brief: true, while: () => this.engine === engine && engine.conflicts.some((x) => key(x) === key(c)) });
        }
        const evs = this.problemEventMap(), evChanged = [...evs.keys()].join() !== [...(p.events?.keys() ?? [])].join();
        p.revision = engine.revision; p.count = count; p.events = evs;
        if (evChanged && !changed) this.notify();
        if (changed) this.notify();
      }, 300);
    }
    return p.count;
  }

  /** Undo and redo steps asked for and not yet applied. */
  private stepping = 0;

  private historyStep(which: 'undo' | 'redo') {
    if (!this.projectId || this.halted) return;
    if (this.lookingOnly) { this.refuseLooking(); return; }
    const id = this.projectId, world = this.world;
    this.stepping++;
    this.queue = this.queue.then(async () => {
      if (this.halted) { this.stepping--; return; }
      // (D498) The project was closed, or another opened, before this step's turn came: it is not taken (before, it
      // was taken in the closed project unseen, and what it gave back was laid over the project open now).
      if (this.world !== world || this.projectId !== id) { this.stepping--; return; }
      // Where the step was made, read before it goes: said after, with a way there, when it is not in view.
      const seq = which === 'undo' ? this.journal.undoSeq : this.journal.redoSeq, place = this.placeOf(seq);
      try {
        const res = which === 'undo' ? await Api.undo(id) : await Api.redo(id);
        if (this.world !== world || this.projectId !== id) {
          // (Closed while the answer was on its way: the step is taken in its file; what is open now is left alone.)
          const left = world ? this.leftOpen.get(world) : undefined;
          if (left) left.journal = res.journal;
          this.stepping--;
          return;
        }
        if (res.diffs.length && this.world) this.world.applyDiffs(res.diffs);
        this.journal = res.journal;
        noteUndone(id, seq, which === 'undo');
        if (res.label) {
          const where = this.whereWords(place);
          // (D499, feedback-14) Quick undos one after the other are one note that names them: "Undid 4 steps: …".
          const part = `${res.label}${where ? ` (${where})` : ''}`;
          this.toast(`${which === 'undo' ? 'Undid' : 'Redid'}: ${part}`, 'info', where && place ? { label: 'Show', run: () => this.showPlace(place) } : undefined, { group: which, part });
        }
      } catch (e) {
        this.halted = true;
        this.offline = `${which === 'undo' ? 'Undo' : 'Redo'} failed: ${(e as Error).message}`;
        if (e instanceof ApiError) await this.reloadFromDisk();
      }
      this.stepping--;
      this.validateSelection();
      this.notify();
    });
  }

  validateSelection() {
    // The map viewed may have gone (its creation undone): the first map left is shown instead.
    // (D450) Or none was shown (the last map deleted) and one is back.
    if (this.world && !this.world.get('map_space', this.spaceId) && (this.spaceId || this.world.all('map_space').length)) {
      const first = this.world.all('map_space').sort((a, b) => a.sort_order - b.sort_order)[0];
      this.spaceId = first?.id ?? '';
      this.layerId = first ? this.world.all('layer').find((l) => l.space_id === first.id && l.kind === 'partition')?.id ?? '' : '';
      this.selection = null;
    }
    if (this.world && this.layerId && !this.world.get('layer', this.layerId)) {
      this.layerId = this.world.all('layer').find((l) => l.space_id === this.spaceId && l.kind === 'partition')?.id ?? '';
    }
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
    if (s.kind === 'ground' && !this.world.all('effect').some((f) => f.kind === 'ground' && f.space_id === s.spaceId && f.intent.includes(s.id))) this.selection = null;
    if (s.kind === 'event' && !this.world.get('event', s.id)) this.selection = null;
    if (s.kind === 'chapter' && !this.world.get('event_group', s.id)) this.selection = null;
    if (s.kind === 'period' && !periodThere(this.world, s.id)) this.selection = null;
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

  /** Go to a date; `live`: while scrubbing (the panels catch up when the scrubbing pauses). */
  /** When the moment shown was last changed by dragging (performance.now()): while that goes on, the map places names less finely (see MapView). */
  timeDraggedAt = -Infinity;
  setTime(t: Instant, live = false) { if (isNoDate(t)) return; this.time = t; if (live) { this.timeDraggedAt = performance.now(); this.notifyLive(); } else this.notify(); }

  /** After the map shown changed: the timeline fitted again when geological time (D134, D156) comes or goes. */
  /** (flatcity-26) Each flat map's tool and its settings, as left on it this visit. */
  private flatTools = new Map<string, FlatToolState>();
  /** (shell-99) The map viewed before this one: Ctrl+M goes back to it. */
  lastSpaceId = '';
  mapChanged(before: string): void {
    if (before && before !== this.spaceId) this.lastSpaceId = before;
    // (flatcity-26) A flat map opens on the tool last used on it, with its settings (this visit), or its tool (kept).
    if (before !== this.spaceId) {
      if (flatOf(this.world?.get('map_space', before))) this.flatTools.set(before, this.flatTool);
      if (flatOf(this.world?.get('map_space', this.spaceId))) {
        const kept = this.flatTools.get(this.spaceId), step = kept?.step ?? rememberedStep(this.spaceId);
        if (kept || step) this.set({ flatTool: kept ?? { ...this.flatTool, step: step! }, flatDraft: [] });
      }
    }
    // (D482) On or off a star map, its working state starts afresh (whichever way the map was changed).
    if (before !== this.spaceId && (this.onStarMap || isStarMap(this.world?.get('map_space', before)))) {
      // (starmap-3) A star map opened: its timeline fits its story (or its date, with no changes yet).
      if (this.onStarMap) this.fitTimeline();
      this.set({ measure: [], routeDraft: [], regionDraft: [], regionStars: [], contextMenu: null, brushGroupId: null, starFilter: NO_STAR_FILTER, starList: 'stars', styleRouteKind: 'all', treatyDraft: [], borderPreview: null, lookPreview: null, gen: null, timePlaying: false, starCompare: { at: null, ghost: false, gains: false } });
    }
    const was = isGeologicalMap(this.world?.get('map_space', before)), now = isGeologicalMap(this.world?.get('map_space', this.spaceId));
    if (was !== now || (now && before !== this.spaceId)) { this.fitTimeline(); this.notify(); }
  }

  /** (D519, session-13) The timeline's years fitted again to every event and change after an edit, while they are
   *  the untouched 900 to 2100 or were last fitted so: years the user chose are left alone. */
  widenTimeline() {
    if (!this.world || isGeologicalMap(this.world.get('map_space', this.spaceId))) return;
    if (!(this.timeline.start === 900 && this.timeline.end === 2100) && !this.isFitted()) return;
    // (D685) Those of the chapter entered, where they were its own; only where they are others now.
    const to = this.chapterYears() ?? this.fitYearsNow(), was = this.fittedTo;
    if (!to || (was && was.start === to.start && was.end === to.end)) return;
    // (Partly under a column: as much of them as before.)
    const part = was && this.autoTimeline ? (this.autoTimeline.end - this.autoTimeline.start) / (was.end - was.start) : 1;
    this.fitTo(to);
    if (part < 0.999) this.timeline = this.autoTimeline = { start: to.start, end: to.start + (to.end - to.start) * part };
  }
  /** The years as they were last fitted, and what they were fitted to: another end only where a column stands over the rest (D685). */
  private autoTimeline: { start: number; end: number } | null = null;
  private fittedTo: { start: number; end: number } | null = null;
  /** (D685) The years of the chapter entered, with their margin (chapter.ts says them). */
  chapterYears: () => { start: number; end: number } | null = () => null;
  /** Whether the years in view are those last fitted: nobody has moved them since. */
  isFitted(): boolean { const a = this.autoTimeline, b = this.timeline; return !!a && a.start === b.start && a.end === b.end; }
  private fitTo(years: { start: number; end: number }) { this.timeline = years; this.autoTimeline = years; this.fittedTo = years; }
  showFitted(years: { start: number; end: number }) { this.fitTo(years); this.notify(); }
  fittedYears(): { start: number; end: number } | null { return this.fittedTo; }
  /** (D685) Other years in view that are still the fitted ones, if they were: a column that comes over them, or goes, moves nothing. */
  yearsStill(years: { start: number; end: number }) { const was = this.isFitted(); this.timeline = years; if (was) this.autoTimeline = years; this.notifyLive(true); }
  /** (D673) The chapters a new event goes into (chapter.ts says them). */
  newEventsIn: () => string[] = () => [];
  private keptZoom: { space: string; start: number; end: number } | null = null;
  fitTimeline() { const to = this.fitYearsNow(); if (to) this.fitTo(to); }
  /** (D521, timeline-46) The years the history spans: its events' and dated changes' first and last (null: none). */
  historyYears(): { start: number; end: number; /** One of them has an hour of its own. */ hours: boolean } | null {
    const w = this.world;
    if (!w) return null;
    let lo = Infinity, hi = -Infinity, hours = false;
    for (const e of w.rows('event')) { if (isBaseEvent(e.id) || undated(e)) continue; hours ||= e.start_ms !== 0 || !!e.end_ms; const a = e.start_day / 365.2425 + 1970, b = e.end_day !== null ? e.end_day / 365.2425 + 1970 : a; lo = Math.min(lo, a); hi = Math.max(hi, b); }
    for (const f of w.rows('effect')) if (f.at_day !== null) { const a = f.at_day / 365.2425 + 1970; lo = Math.min(lo, a); hi = Math.max(hi, a); }
    // (D9014) Until the last border has arrived: a move longer than its event is not over on that event's date.
    if (Number.isFinite(lo)) { const over = bordersOver(w, this.engine, this.spaceId); if (over) hi = Math.max(hi, (over.day + (over.ms > 0 ? 1 : 0)) / 365.2425 + 1970); }
    // (D687) No events yet: the periods that are marked already.
    if (!Number.isFinite(lo)) for (const p of periods(w)) { const a = p.start.day / 365.2425 + 1970, b = p.end.day / 365.2425 + 1970; hours ||= p.start.ms !== 0 || p.end.ms !== 0; lo = Math.min(lo, a); hi = Math.max(hi, b); }
    return Number.isFinite(lo) ? { start: lo, end: hi, hours } : null;
  }
  /** (D521, timeline-54) The timeline's years narrowed to some events (the chosen ones: the F key, the button, the menu). */
  zoomTimelineTo(ids: string[]) {
    const w = this.world;
    if (!w) return;
    let lo = Infinity, hi = -Infinity;
    for (const id of ids) { const e = w.get('event', id); if (!e || undated(e)) continue; const a = e.start_day / 365.2425 + 1970, b = e.end_day !== null ? e.end_day / 365.2425 + 1970 : a; lo = Math.min(lo, a); hi = Math.max(hi, b); }
    if (!Number.isFinite(lo)) return;
    const pad = Math.max(0.5, (hi - lo) * 0.2);
    this.set({ timeline: { start: lo - pad, end: hi + pad } });
  }
  private fitYearsNow(): { start: number; end: number } | null {
    if (!this.world) return null;
    // The Earth through geological time (D134), or a simulated planet's history (D156): all of its span, with the events in it.
    const here = this.world.get('map_space', this.spaceId);
    if (isGeologicalMap(here)) {
      const sim = simOf(here), span = sim ? (simParams(sim).durationMyr ?? 500) * 1e6 : 540e6;
      const years = this.world.all('event').filter((e) => !isBaseEvent(e.id) && !undated(e)).map((e) => e.start_day / 365.2425 + 1970);
      return { start: Math.min(PRESENT_YEAR - span * 1.01 - 5e6, ...years), end: Math.max(PRESENT_YEAR + 50, ...years) };
    }
    // (D519, session-3) Changes made at a date without an event (a correction, people and cities placed) count too.
    const all = this.historyYears(), y = this.time.day / 365.2425 + 1970;
    // (starmap-3) With no changes yet, years round the date viewed (D685: a few, for a story that is about to be written).
    if (!all) { const half = this.onStarMap ? 50 : 6; return Number.isFinite(y) ? { start: y - half, end: y + half } : { start: 900, end: 2100 }; }
    return yearsToFit(all.start, all.end, all.hours);
  }
}

export const store = new AppStore();
drawnOn.galaxy = (spaceId) => store.galaxyMap(spaceId);
// (D496) A drawing put aside: its note brings its question back.
keptKind('drawing', {
  text: (_t, d) => ((d.work as PendingEdit).kind === 'vertex' ? 'The moved border point was put aside' : (d.work as PendingEdit).kind === 'split' ? 'The split was put aside' : 'The drawing was put aside'),
  back: { label: 'Bring it back', run: (target, d) => { const p = d.work as PendingEdit; dropDraft('drawing', target); store.set({ pending: p, keptNote: null }); } },
  brief: true,
});
// (D496) Work kept on closing is the open project's own; a draft that goes takes its note with it.
// (D502) The long jobs say their ends in the app's messages.
sayJobsThrough({
  result: (text, action) => store.result(text, action),
  failure: (text, action) => store.toast(text, 'error', action),
  note: (text) => store.toast(text, 'info'),
  log: (text, kind) => store.logMessage(text, kind),
});
draftsUse({ project: () => store.projectId, dropped: (kind, target) => { if (store.keptNote?.kind === kind && store.keptNote.target === target) store.set({ keptNote: null }); } });
export type Store = AppStore;

export function useStore(): AppStore {
  useSyncExternalStore(store.subscribe, () => store.version);
  return store;
}

/** As useStore, for the few components that follow the view as it moves (the map, the timeline's cursor, the date and frame readouts). */
export function useLive(): AppStore {
  useSyncExternalStore(store.subscribeLive, () => store.liveVersion);
  return store;
}

/** As useLive, for a map: not for the timeline's years moving (D685). */
export function useLiveMap(): AppStore {
  useSyncExternalStore(store.subscribeLive, () => store.liveVersion - store.yearsMoved);
  return store;
}

/** A draft without its curves (D232): the points they made kept as drawn freehand. */
function withoutCurve(d: BorderDraft): BorderDraft {
  if (!d.curve) return d;
  const { curve: _c, curveStart: _s, ...rest } = d;
  return rest;
}

/** A draft with its curves set (D232): the points before them as they were, then the curves laid out as points. */
function curveDraft(d: BorderDraft, anchors: Anchor[]): BorderDraft {
  const start = d.curve ? d.curveStart ?? 0 : d.points.length;
  const head = d.points.slice(0, start), pieces = d.pieces.filter((k) => k < start);
  return { ...d, curve: anchors, curveStart: start, points: [...head, ...flatten(anchors, false)], pieces: [...pieces, ...anchorIndices(anchors).map((k) => start + k)] };
}
