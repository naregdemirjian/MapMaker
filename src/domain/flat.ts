// Flat maps as maps of their own (D381, the plan D380): any rectangle in plan metres, the user's units, layers grouped
// by kind, and things with a kind, a size in metres and a name (roads, buildings, land, water, symbols, names,
// pictures), on ground of their own. A flat map is still a patch of a hidden sphere seen in the gnomonic projection
// (D44): the borders of its districts and its history work as before. Its plan metres are that projection times the
// sphere's radius, exactly, and everything new is kept and measured in them.
import { World, Tx, newId } from '../world-model/world.ts';
import type { FlatThingRow, MapSpaceRow } from '../world-model/schema.ts';
import { worldSettings, type MapLink } from '../world-model/world-settings.ts';
import { linkProblem } from './links.ts';
import { flatRadiusKm } from '../render-engine/camera.ts';
import { TOWN_VERSION, type TownLook } from './flat-town-look.ts';
import { cleanMaker, type LandMaker } from './flat-more-land.ts';
import { cleanGuide, symmetryOf, expandSymmetry, siblingsOf, followed, type Sibling } from './flat-guides.ts';
import { addPacked, changePacked, removePackedWhere, packedById, isPackedId, chunksOf, chunksIn, chunkThings, headOf, chunkYears } from './flat-chunks.ts';
import { markHand, noteGone, putInCity } from './flat-town-hand.ts';

export interface CommandResult<T = unknown> { label: string; diffs: import('../world-model/schema.ts').RowDiff[]; result: T }
function run<T>(world: World, label: string, fn: (tx: Tx) => T): CommandResult<T> {
  const tx = new Tx(world);
  try { const result = fn(tx); return { label, diffs: tx.finish(), result }; } catch (e) { tx.rollback(); throw e; }
}

const RAD = Math.PI / 180;

// ------------------------------------------------------------------------------------------------ plan metres

/** A place on the hidden sphere (degrees) in plan metres (x east, y north of the map's middle). */
export function planOf(lon: number, lat: number, radiusM: number): [number, number] {
  const l = lon * RAD, p = lat * RAD, cp = Math.cos(p), k = cp * Math.cos(l);
  return [(radiusM * cp * Math.sin(l)) / k, (radiusM * Math.sin(p)) / k];
}
/** A place of a flat map in words, in the map's own lengths: "1.2 km east, 400 m north of the middle". */
export function whereOnFlat(space: MapSpaceRow, lon: number, lat: number): string {
  const f = flatOf(space), [px, py] = planOf(lon, lat, radiusOf(space)), [mx, my] = f ? middleOf(f) : [0, 0], x = px - mx, y = py - my, u = unitOf(f?.unit);
  return `${formatLength(Math.abs(x), u)} ${x >= 0 ? 'east' : 'west'}, ${formatLength(Math.abs(y), u)} ${y >= 0 ? 'north' : 'south'} of the middle`;
}
/** Plan metres back to the hidden sphere (degrees). */
export function lonLatOfPlan(x: number, y: number, radiusM: number): [number, number] {
  const X = x / radiusM, Y = y / radiusM, l = Math.atan(X);
  return [l / RAD, Math.atan(Y * Math.cos(l)) / RAD];
}

// ------------------------------------------------------------------------------------------------ units

/** A unit of length a flat map is measured in: metres, kilometres, miles, feet, or one of the user's own. */
export interface FlatUnit { id: string; name: string; /** Its short form on the scale bar. */ short: string; metres: number }
export const UNITS: FlatUnit[] = [
  { id: 'm', name: 'Metres and kilometres', short: 'm', metres: 1 },
  { id: 'mi', name: 'Miles', short: 'mi', metres: 1609.344 },
  { id: 'ft', name: 'Feet and miles', short: 'ft', metres: 0.3048 },
  { id: 'yd', name: 'Yards', short: 'yd', metres: 0.9144 },
];
export function unitOf(u: unknown): FlatUnit {
  const r = (u ?? {}) as Partial<FlatUnit>;
  const known = UNITS.find((x) => x.id === r.id);
  if (known) return known;
  if (r.id === 'own' && typeof r.name === 'string' && r.name.trim() && Number(r.metres) > 0) return { id: 'own', name: r.name.trim().slice(0, 40), short: (typeof r.short === 'string' && r.short.trim() ? r.short.trim() : r.name.trim()).slice(0, 20), metres: Number(r.metres) };
  return UNITS[0];
}
const nice = (x: number) => { const m = Math.pow(10, Math.floor(Math.log10(x))); return [1, 2, 5, 10].map((k) => k * m).find((k) => k >= x * 0.999) ?? 10 * m; };
/** A round length near `metres` (rounded down to 1, 2 or 5 of a power of ten) in the unit, as metres, with its words. */
export function roundLength(metres: number, unit: FlatUnit): { metres: number; text: string } {
  // Metres turn into kilometres from 1,000 m; feet into miles from a mile.
  if (unit.id === 'm' && metres >= 1000) { const km = niceDown(metres / 1000); return { metres: km * 1000, text: `${fmtNum(km)} km` }; }
  if (unit.id === 'ft' && metres >= 1609.344) { const mi = niceDown(metres / 1609.344); return { metres: mi * 1609.344, text: `${fmtNum(mi)} mi` }; }
  const n = niceDown(metres / unit.metres);
  return { metres: n * unit.metres, text: `${fmtNum(n)} ${unit.id === 'own' ? (n === 1 ? unit.short : plural(unit.short)) : unit.short}` };
}
const niceDown = (x: number) => { const m = Math.pow(10, Math.floor(Math.log10(x))); return [5, 2, 1].map((k) => k * m).find((k) => k <= x * 1.001) ?? m; };
const fmtNum = (n: number) => (n >= 1 ? n.toLocaleString('en') : String(Number(n.toPrecision(3))));
const plural = (w: string) => (/s$/.test(w) || w.length <= 3 ? w : `${w}s`);
/** A length in the map's unit, for people: "2.4 km", "350 m", "3.2 leagues". */
export function formatLength(metres: number, unit: FlatUnit): string {
  if (unit.id === 'm') return metres >= 1000 ? `${trim(metres / 1000)} km` : `${trim(metres)} m`;
  if (unit.id === 'ft' && metres >= 1609.344) return `${trim(metres / 1609.344)} mi`;
  const n = metres / unit.metres;
  return `${trim(n)} ${unit.id === 'own' && Math.abs(n - 1) > 1e-9 ? plural(unit.short) : unit.short}`;
}
const trim = (n: number) => (Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en') : Math.abs(n) >= 10 ? n.toFixed(1).replace(/\.0$/, '') : n.toPrecision(2).replace(/\.?0+$/, ''));
export { nice as niceStep };
/**
 * (D619, flatcity-92) The unit the tools' boxes take lengths and heights in, on a map measured in it: metres on a map in
 * metres, feet on one in feet or miles (a road's width in miles would be no help), yards, or the user's own unit.
 * What is kept is metres, always: only the boxes change.
 */
export interface FieldUnit { short: string; metres: number }
export function fieldUnit(unit: FlatUnit | null | undefined): FieldUnit {
  const u = unit ?? UNITS[0];
  if (u.id === 'mi' || u.id === 'ft') return { short: 'ft', metres: 0.3048 };
  return { short: u.short, metres: u.metres };
}
/** Metres as a number in the box's unit (metres untouched; other units to two decimals). */
export function toField(metres: number, fu: FieldUnit): number {
  return fu.metres === 1 ? metres : Math.round((metres / fu.metres) * 100) / 100;
}
/** A number typed in the box's unit, as metres. */
export function fromField(n: number, fu: FieldUnit): number {
  return fu.metres === 1 ? n : n * fu.metres;
}

// ------------------------------------------------------------------------------------------------ layers by kind

/** The groups of a flat map's layers, top to bottom as the Layers panel lists them; every export uses these names. */
export type FlatGroup = 'names' | 'symbols' | 'buildings' | 'roads' | 'pictures' | 'land' | 'water' | 'ground' | 'sheet';
export const GROUPS: Array<{ id: FlatGroup; name: string }> = [
  { id: 'names', name: 'Names' }, { id: 'symbols', name: 'Symbols' }, { id: 'buildings', name: 'Buildings' }, { id: 'roads', name: 'Roads' },
  { id: 'pictures', name: 'Your pictures' }, { id: 'land', name: 'Land' }, { id: 'water', name: 'Water' }, { id: 'ground', name: 'Ground' }, { id: 'sheet', name: 'Sheet' },
];
/** Drawing order, bottom first (the groups' order is fixed, so a map always reads right: names on top). */
export const DRAW_ORDER: FlatGroup[] = ['ground', 'water', 'land', 'pictures', 'roads', 'buildings', 'symbols', 'names', 'sheet'];
export const groupName = (g: FlatGroup) => GROUPS.find((x) => x.id === g)!.name;

/** The build bar's steps, in making order. */
export type BuildStep = 'ground' | 'water' | 'land' | 'roads' | 'buildings' | 'symbols' | 'names' | 'pictures' | 'sheet' | 'layout' | 'fill' | 'strip' | 'site' | 'skyline' | 'years' | 'connect' | 'stamp' | 'repeat' | 'divide' | 'guides' | 'find' | 'town';
export const BUILD_STEPS: Array<{ id: BuildStep; name: string; hint: string }> = [
  { id: 'ground', name: 'Ground', hint: 'Heights: hills, valleys, the coast; contours, colours by height and hill shading are drawn for you' },
  { id: 'water', name: 'Water', hint: 'Rivers that run downhill and widen to their mouth, lakes, the sea' },
  { id: 'land', name: 'Land', hint: 'Woods, fields, meadows, marsh, parks: areas filled with their pattern and trees' },
  { id: 'roads', name: 'Roads', hint: 'Roads, streets, lanes, paths, rail, walls: widths in metres, bridges over water, names along them' },
  { id: 'buildings', name: 'Buildings', hint: 'Draw a building, fill a block with houses, landmarks' },
  { id: 'symbols', name: 'Symbols', hint: 'Churches, castles, mills, harbours, viewpoints…: by meaning, drawn by the look' },
  { id: 'names', name: 'Names', hint: 'Place names, districts, water, heights: they keep out of each other\'s way' },
  { id: 'pictures', name: 'Pictures', hint: 'Your own photos, pictures and animations, on the ground or on the screen; photo pins; a scan to trace' },
  { id: 'sheet', name: 'Sheet', hint: 'Frame, title, legend, scale bar and north arrow' },
];

/** The makers (D394 on): tools that lay many things at once from a few choices; what they make is ordinary things. */
/** (flatcity-55) Years last: it gives things years rather than making them. */
export const MAKE_STEPS: Array<{ id: BuildStep; name: string; hint: string }> = [
  // (D8037) A whole town, painted: the first of them, as the largest.
  { id: 'town', name: 'Town', hint: 'Paint where a city is, paint parts of it and name them (downtown, row houses, gardens): each part is built its own way, on the real ground. The streets show first; nothing is made before Build. Any part can be built again alone' },
  { id: 'layout', name: 'Layout', hint: 'The main roads of a whole city, or of a part of one, in one of six ways real cities are laid out; then yours to change' },
  { id: 'fill', name: 'Fill', hint: 'An area, or a block between streets, filled with streets and buildings from a recipe: a template measured in real cities to start from, every number yours to change' },
  { id: 'strip', name: 'Strip', hint: 'Bands side by side along a line you draw, a shore, a bank, a road: sand, a walk, a road, a row of buildings; templates measured on real seafronts to start from, every band yours to change' },
  { id: 'site', name: 'Site', hint: 'One bounded place inside an outline you give: a park, a square, a sports ground, a school, a cemetery, a car park, a market; templates measured on real cities to start from, every number yours to change' },
  { id: 'skyline', name: 'Skyline', hint: 'Heights for the buildings you have: click where the city peaks, say how high it stands there and how far the heights fall away; each building inside gets its height from the peaks, its footprint and a draw by lot' },
  { id: 'connect', name: 'Connect', hint: 'Click two places or more: a line of the kind you choose finds its way between them, round hills, over water as its kind says, off buildings' },
  // (D619, flatcity-21) Stamp and Repeat are one tool, Copies: placed once with each click (a stamp), or again and again.
  { id: 'stamp', name: 'Copies', hint: 'The things you chose, or a stamp you saved, placed again: once with each click (turned, at any size, their lines joined to what they meet), or again and again along a line, in an area, round a ring' },
  { id: 'repeat', name: 'Copies', hint: 'A stamp, or the things you chose, placed again and again: along a line, in an area, round a ring, on the things chosen; as often and as varied as you say' },
  { id: 'divide', name: 'Divide', hint: 'A block or an area cut into lots along its streets, as areas, as lines between them, or both; or any area cut in two along a line you draw' },
  { id: 'years', name: 'Years', hint: 'Years for what stands on the map: draw where the town\'s edge lay at dates of your own; everything inside gets the year it was built, spread between the outlines. Then the timeline shows the town grow; nothing is made or moved' },
];

/** The helpers below the makers (D399): they put nothing on the map themselves. */
export const HELP_STEPS: Array<{ id: BuildStep; name: string; hint: string }> = [
  { id: 'guides', name: 'Guides', hint: 'Lines, circles, grids and ways round a centre that your pens land on; symmetry: what you draw in one part appears in the others, until you make them separate' },
  { id: 'find', name: 'Choose by rule', hint: 'Ask by rule and see how many answer: of a kind, bigger than, taller than, built before, on steep ground, inside an area, near a kind, made by a fill or by hand. Choose what is found and change it together; keep a question as a counter of your own' },
];

/**
 * A guide (D399): drawn over the map, never part of it. A line runs on through its two points; a grid's lines lie
 * `step` apart, turned by `angle`; the ways go out from a centre, the first at `angle` (degrees clockwise from north).
 */
export type Guide =
  | { id: string; kind: 'line'; a: [number, number]; b: [number, number] }
  | { id: string; kind: 'circle'; c: [number, number]; r: number }
  | { id: string; kind: 'grid'; c: [number, number]; step: number; angle: number }
  | { id: string; kind: 'ways'; c: [number, number]; n: number; angle: number; mirror?: boolean };

/** A layer of a flat map: in a group, with a name of the user's; shown or hidden, locked or not. */
export interface FlatLayer { id: string; group: FlatGroup; name: string; hidden?: boolean; locked?: boolean }

/** What kind of thing a row is, and the group it belongs in. */
export type FlatKind = 'river' | 'lake' | 'area' | 'road' | 'building' | 'symbol' | 'name' | 'picture';
export const KIND_GROUP: Record<FlatKind, FlatGroup> = { river: 'water', lake: 'water', area: 'land', road: 'roads', building: 'buildings', symbol: 'symbols', name: 'names', picture: 'pictures' };
const DEFAULT_LAYERS: Array<[FlatGroup, string]> = [
  ['names', 'Place names'], ['symbols', 'Symbols'], ['buildings', 'Buildings'], ['roads', 'Roads and streets'], ['pictures', 'Your pictures'],
  ['land', 'Land cover'], ['water', 'Rivers and lakes'],
];

// ------------------------------------------------------------------------------------------------ the ground

/** The ground's tiles: FLAT_TILE × FLAT_TILE cells each. */
export const FLAT_TILE = 64;
/** A flat map's ground: heights on a grid of its own, the sea level, and what is drawn from them. */
export interface FlatGround {
  /** The size of a cell, metres. */
  cell: number;
  /** The even height the ground starts at, metres. */
  base: number;
  /** The sea level, metres: ground below it is sea. */
  sea: number;
  /** Contours every so many metres (0: chosen for the map's heights). */
  interval: number;
  colours: boolean; shading: boolean; contours: boolean; spots: boolean;
  /** Where the light comes from for hill shading, degrees clockwise from north. */
  light: number;
  /** The sea by year (D424): from each year on the sea stands at its level; before the first of them, at `sea`. Sorted by year; left out when there is none. */
  seas?: Array<{ year: number; sea: number }>;
  /** (D8064) The north-west corner of the lattice the cells are counted from, plan metres: written when the map's size is first changed (absent: the frame's own corner). */
  origin?: [number, number];
  /** (D8064) The parts of the lattice whose ground has been made, as cells [c0, r0, c1, r1] inclusive (absent: the frame's own): what lies outside a smaller frame is known by them. */
  known?: CellRect[];
  /** (D8066) How many times finer than the map's the cells are that its ground had before the cells became larger with the map, coarser first (absent: none). */
  finer?: number[];
  /** (D8064) The size of the map its land was made at, metres [width, height] (absent: the map's own): the heights its colours run to and the size of its hills go by it, so a change of size recolours nothing. */
  made?: [number, number];
  /** (D8068) How its land was made, so that new ground goes on with it when the map grows (absent: a map made before, or its heights came from elsewhere). */
  maker?: LandMaker;
}
/** Cells of the ground's lattice, [c0, r0, c1, r1], inclusive. */
export type CellRect = [number, number, number, number];
export const DEFAULT_GROUND: FlatGround = { cell: 5, base: 20, sea: 0, interval: 0, colours: true, shading: true, contours: true, spots: true, light: 315 };
/** The cell size for a map of this size: about a million cells (2 to 5 m for a town, coarser for a region). */
export function groundCellFor(widthM: number, heightM: number): number {
  const raw = Math.sqrt((widthM * heightM) / 1_000_000);
  return Math.max(1, nice(raw));
}

/** (D8005) A ground brush that fits a map of this size: about a twenty-fifth of it wide; as strong as a fifteenth of the heights its colours run to (`exact`: not rounded up). */
export function brushFor(widthM: number, heightM: number): { radius: number; strength: number; exact: number } {
  const size = Math.sqrt(widthM * heightM), exact = Math.max(100, Math.min(3000, 147 * Math.sqrt(size / 1000))) / 15;
  return { radius: nice(size / 25), strength: nice(exact), exact };
}

// ------------------------------------------------------------------------------------------------ a flat map's settings

export type FlatLookId = 'plain' | 'topographic' | 'old' | 'blueprint' | 'film';
/** The close-up routine's version (D416): a map keeps the one it shows, so it looks the same after an update; 0: none. */
export const CLOSE_VERSION = 2;
/** The settings that make a flat map a map of its own (map_space.settings.flat). */
export interface FlatSettings {
  /** Width and height, metres. */
  width: number; height: number;
  /** (D8064) The grid of the painted density (D405) where the map's size was changed since: its corner, cell (metres), columns and rows (absent: by the map's size). */
  dense?: [number, number, number, number, number];
  /** (D8064) The middle of the map's frame, plan metres (absent: 0, 0, where every map begins): a size change moves the frame, never what lies on the map. Read it through `frameOf` and `middleOf`. */
  at?: [number, number];
  unit: FlatUnit;
  layers: FlatLayer[];
  /** Whole groups hidden. */
  hidden: FlatGroup[];
  /** Its ground; absent: none yet (the map as flat maps were before, D44). */
  ground: FlatGround | null;
  /** How it is drawn ('plain': as flat maps were before, the dark plan). */
  look: FlatLookId;
  /** A look of the user's own (D413) drawn in place of it: its id in the library ('' or gone: none). `look` is then the look it was made from. */
  own: string;
  /** The close-up (D416): the version of its routine this map shows near in (0: none; kept maps had none). */
  close: number;
  /** (D8050) The version of the town drawing this map shows (flat-town-look.ts; 0: as before it, which is what kept maps have), and its look. */
  town: number; townLook: TownLook;
  /** Heights seen (D419): buildings coloured by how high they stand, with their shadows at an hour of the day (5 to 19). */
  heights: boolean; hour: number;
  /** (D8003) The view: Flat (no heights), Light terrain (pale, gentle relief) or Terrain (heights in colour and light). */
  view: FlatViewId;
  /** The map tilted (D421): buildings of a known height stand up from the plan (the plan itself stays true). */
  tilt: boolean;
  /** The drawn parts of the look (D631): water lining, compass rose, grid, measured lines, a glow on bright roads; hachures (D639). Missing: all off (maps made before). */
  marks: FlatMarks;
  /** The step of the build bar last worked on. */
  step: BuildStep;
  /** The sheet (D381 step 5): frame, title, legend, scale bar, north arrow. */
  sheet: FlatSheet;
  /** Levels of the user's own (D393), beside the ground: a thing lies on one (`props.lvl`; absent: the ground). */
  levels: FlatLevel[];
  /** The level in front ('ground' or a level's id), and how the others show. */
  front: string; others: 'full' | 'faint' | 'hidden';
  /** Guides (D399), whether they show, and whether the pens land on them. */
  guides: Guide[]; guidesShown: boolean; snap: boolean;
  /** The symmetry that is on: round which guide, and the beginning of the mark its parts carry. */
  symmetry: { guide: string; run: string } | null;
}
export type FlatViewId = 'flat' | 'light' | 'terrain';
/** A level the user named: where it lies against the ground in metres (below: negative), for 3D later. */
export interface FlatLevel { id: string; name: string; z: number }
export const GROUND_LEVEL = 'ground';
/** The drawn parts a look can carry (D631): ticks in the look's window; each look turns on its own for a map newly set to it. */
export interface FlatMarks { lining: boolean; rose: boolean; grid: boolean; measures: boolean; glow: boolean; hachures: boolean; /** (D8010) A mild paper grain over the ground: on unless turned off. */ grain: boolean }
/** (The grain is no drawn part of a look: it stays on through a change of look.) */
export const NO_MARKS: FlatMarks = { lining: false, rose: false, grid: false, measures: false, glow: false, hachures: false, grain: true };
export const MARK_NAMES: Array<{ id: keyof FlatMarks; name: string; hint: string }> = [
  { id: 'lining', name: 'Lines along the shore', hint: 'Fine lines in the sea, following the coast, as on old charts' },
  { id: 'hachures', name: 'Hachures', hint: 'Hills drawn as short strokes down the slope, heavier where steeper, as on old engraved maps' },
  { id: 'rose', name: 'Compass rose', hint: 'A compass rose in the corner of the map' },
  { id: 'grid', name: 'Drawing grid', hint: 'A grid in round lengths over the map' },
  { id: 'measures', name: 'Measured lines', hint: 'The map\'s width and height as measuring lines with ticks' },
  { id: 'glow', name: 'Glow on bright roads', hint: 'A soft light round roads that are light in colour' },
  { id: 'grain', name: 'Paper grain', hint: 'A mild grain over the ground, a few parts in a hundred lighter and darker' },
];
/** The ticks a look turns on for a map newly set to it (a map already in it keeps what it had). */
export interface FlatSheet { on: boolean; title: string; subtitle: string; frame: boolean; legend: boolean; scale: boolean; north: boolean; grid: boolean; /** (D637) A street and place index in a column at the right of the sheet (the grid is drawn with it). */ index: boolean; /** (D643) A small map of the wider map with this one's place on it (a linked map only). */ locator: boolean }
export const DEFAULT_SHEET: FlatSheet = { on: false, title: '', subtitle: '', frame: true, legend: true, scale: true, north: true, grid: false, index: false, locator: false };
export const LOOK_MARKS: Partial<Record<FlatLookId, Partial<FlatMarks>>> = { old: { lining: true, rose: true, hachures: true }, blueprint: { grid: true, measures: true }, film: { glow: true } };
export const marksOf = (v: unknown): FlatMarks => { const m = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>; return { lining: m.lining === true, rose: m.rose === true, grid: m.grid === true, measures: m.measures === true, glow: m.glow === true, hachures: m.hachures === true, grain: m.grain !== false }; };

const isGroup = (g: unknown): g is FlatGroup => GROUPS.some((x) => x.id === g);
const isStep = (g: unknown): g is BuildStep => BUILD_STEPS.some((x) => x.id === g);
const num = (v: unknown, d: number, lo = -Infinity, hi = Infinity) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

const isPlace = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number' && Number.isFinite(x));
const isRect = (v: unknown): v is CellRect => Array.isArray(v) && v.length === 4 && v.every(Number.isInteger) && v[2] >= v[0] && v[3] >= v[1];

/**
 * (D8064) The map's frame, plan metres [west, south, east, north]. The one place that says where the frame lies: since a
 * map can grow or shrink at any side, its middle is no longer the plan's 0, 0. (Exactly half the size either side for
 * a map whose size was never changed.)
 */
export function frameOf(f: Pick<FlatSettings, 'width' | 'height' | 'at'>): [number, number, number, number] {
  const x = f.at?.[0] ?? 0, y = f.at?.[1] ?? 0;
  return [x - f.width / 2, y - f.height / 2, x + f.width / 2, y + f.height / 2];
}
/** (D8064) The cells of the ground under the frame: how many, where the first lies on the lattice (`c0`, `r0`), and its north-west corner in plan metres. */
export interface GroundGrid { cols: number; rows: number; c0: number; r0: number; x0: number; y0: number }
export function groundGrid(f: Pick<FlatSettings, 'width' | 'height' | 'at'>, g: Pick<FlatGround, 'cell' | 'origin' | 'known'>): GroundGrid {
  const cell = g.cell;
  if (!g.origin) { const [w, , , n] = frameOf(f); return { cols: Math.max(2, Math.ceil(f.width / cell)), rows: Math.max(2, Math.ceil(f.height / cell)), c0: 0, r0: 0, x0: w, y0: n }; }
  const [c0, r0, c1, r1] = groundCells(f, { cell, origin: g.origin, known: g.known });
  return { cols: c1 - c0 + 1, rows: r1 - r0 + 1, c0, r0, x0: g.origin[0] + c0 * cell, y0: g.origin[1] - r0 * cell };
}
/** The cells of the lattice under a frame, and two more each way where there is ground: so the ground inside a smaller frame is joined at its edge as it was before, to the ground now outside. */
export function groundCells(f: Pick<FlatSettings, 'width' | 'height' | 'at'>, g: { cell: number; origin: [number, number]; known?: CellRect[] }): CellRect {
  const [w, s, e, n] = frameOf(f), { cell, origin: [ox, oy] } = g, k = g.known ?? [], PAD = 6;
  // (A millionth of a cell of play: sums of round lengths are not quite round.)
  const c0 = Math.floor((w - ox) / cell + 1e-6), r0 = Math.floor((oy - n) / cell + 1e-6), c1 = Math.max(c0 + 1, Math.ceil((e - ox) / cell - 1e-6) - 1), r1 = Math.max(r0 + 1, Math.ceil((oy - s) / cell - 1e-6) - 1);
  return [Math.max(c0 - PAD, Math.min(c0, ...k.map((q) => q[0]))), Math.max(r0 - PAD, Math.min(r0, ...k.map((q) => q[1]))), Math.min(c1 + PAD, Math.max(c1, ...k.map((q) => q[2]))), Math.min(r1 + PAD, Math.max(r1, ...k.map((q) => q[3])))];
}
/** The middle of the map's frame, plan metres. */
export const middleOf = (f: Pick<FlatSettings, 'at'>): [number, number] => [f.at?.[0] ?? 0, f.at?.[1] ?? 0];

const makerOf = (m: unknown): { maker?: LandMaker } => { const maker = m ? cleanMaker(m) : null; return maker ? { maker } : {}; };
/** A flat map's settings, cleaned (a flat map made before D381: its width, square, the plain look, no ground). */
export function flatOf(space: Pick<MapSpaceRow, 'settings' | 'kind' | 'name'> | null | undefined): FlatSettings | null {
  // (A star map with borders is flat too, in light-years, but none of this is its: D482.)
  if (!space || space.kind !== 'plane' || (space as { unit?: string | null }).unit === 'ly') return null;
  const st = worldSettings(space as MapSpaceRow) as { widthKm?: number; flat?: Partial<FlatSettings> };
  const f = (st.flat ?? {}) as Partial<FlatSettings> & { ground?: Partial<FlatGround> | null; sheet?: Partial<FlatSheet> };
  const widthOld = num(st.widthKm, 20, 0.001, 5000) * 1000;
  const width = num(f.width, widthOld, 1, 5e6), height = num(f.height, width, 1, 5e6);
  const layers: FlatLayer[] = Array.isArray(f.layers) ? f.layers.filter((l) => l && typeof l.id === 'string' && isGroup(l.group)).map((l) => ({ id: l.id, group: l.group, name: String(l.name ?? '').slice(0, 80) || groupName(l.group), ...(l.hidden ? { hidden: true } : {}), ...(l.locked ? { locked: true } : {}) })) : [];
  // Every group has a layer of its own at least.
  for (const [g, n] of DEFAULT_LAYERS) if (!layers.some((l) => l.group === g)) layers.push({ id: `fl_${g}`, group: g, name: n });
  const gr = f.ground;
  const ground: FlatGround | null = gr ? {
    cell: num(gr.cell, groundCellFor(width, height), 0.5, 100000), base: num(gr.base, DEFAULT_GROUND.base, -11000, 9000), sea: num(gr.sea, 0, -11000, 9000),
    interval: num(gr.interval, 0, 0, 5000), colours: gr.colours !== false, shading: gr.shading !== false, contours: gr.contours !== false, spots: gr.spots !== false,
    light: num(gr.light, 315, 0, 360),
    ...(Array.isArray(gr.seas) && gr.seas.length ? { seas: cleanSeas(gr.seas) } : {}),
    ...(isPlace(gr.origin) ? { origin: [gr.origin[0], gr.origin[1]] as [number, number] } : {}),
    ...(Array.isArray(gr.known) && gr.known.some(isRect) ? { known: gr.known.filter(isRect).map((r) => [...r] as CellRect) } : {}),
    ...(Array.isArray(gr.finer) && gr.finer.length && gr.finer.every((q) => Number.isInteger(q) && q > 1) ? { finer: [...gr.finer].sort((a, b) => a - b) } : {}),
    ...(isPlace(gr.made) && gr.made[0] > 0 && gr.made[1] > 0 ? { made: [gr.made[0], gr.made[1]] as [number, number] } : {}),
    ...makerOf(gr.maker),
  } : null;
  const looks: FlatLookId[] = ['plain', 'topographic', 'old', 'blueprint', 'film'];
  const sh: Partial<FlatSheet> = f.sheet ?? {};
  const guides: Guide[] = Array.isArray(f.guides) ? f.guides.map(cleanGuide).filter((g): g is Guide => !!g).slice(0, 200) : [];
  const sy = f.symmetry, symGuide = sy && typeof sy.guide === 'string' && typeof sy.run === 'string' ? guides.find((g) => g.id === sy.guide) : null;
  const levels: FlatLevel[] = Array.isArray(f.levels) ? f.levels.filter((l) => l && typeof l.id === 'string' && l.id !== GROUND_LEVEL).map((l) => ({ id: l.id, name: String(l.name ?? '').slice(0, 80) || 'Level', z: num(l.z, 0, -1e6, 1e6) })) : [];
  return {
    width, height, ...(isPlace(f.at) && (f.at[0] || f.at[1]) ? { at: [f.at[0], f.at[1]] as [number, number] } : {}), ...(Array.isArray(f.dense) && f.dense.length === 5 && f.dense.every((v) => Number.isFinite(v)) && f.dense[2] > 0 ? { dense: [...f.dense] as [number, number, number, number, number] } : {}), unit: unitOf(f.unit), layers, hidden: Array.isArray(f.hidden) ? f.hidden.filter(isGroup) : [], ground,
    look: looks.includes(f.look as FlatLookId) ? f.look as FlatLookId : 'plain', own: typeof f.own === 'string' && /^[\w-]{1,40}$/.test(f.own) ? f.own : '', close: Number.isInteger(f.close) && (f.close as number) > 0 ? Math.min(99, f.close as number) : 0, marks: marksOf(f.marks), view: f.view === 'flat' || f.view === 'light' ? f.view : 'terrain', heights: f.heights === true, hour: num(f.hour, 13, 5, 19), tilt: f.tilt === true, town: Number.isInteger(f.town) && (f.town as number) > 0 ? Math.min(99, f.town as number) : 0, townLook: f.townLook === 'plan' ? 'plan' : 'roofs', step: isStep(f.step) ? f.step : 'ground',
    levels, front: levels.some((l) => l.id === f.front) ? String(f.front) : GROUND_LEVEL, others: f.others === 'full' || f.others === 'hidden' ? f.others : 'faint',
    guides, guidesShown: f.guidesShown !== false, snap: f.snap !== false, symmetry: symGuide && (symGuide.kind === 'line' || symGuide.kind === 'ways') ? { guide: sy!.guide, run: sy!.run } : null,
    sheet: { on: !!sh.on, title: typeof sh.title === 'string' ? sh.title.slice(0, 200) : '', subtitle: typeof sh.subtitle === 'string' ? sh.subtitle.slice(0, 300) : '', frame: sh.frame !== false, legend: sh.legend !== false, scale: sh.scale !== false, north: sh.north !== false, grid: !!sh.grid, index: !!sh.index, locator: !!sh.locator },
  };
}

/** A flat map's size for people: "6 × 3 km" (an old flat map: "20 km wide"). */
export function flatSizeText(space: Pick<MapSpaceRow, 'settings' | 'kind' | 'name'> | null | undefined): string {
  const f = flatOf(space);
  if (!f) return '';
  const st = worldSettings(space as MapSpaceRow) as { flat?: unknown };
  if (!st.flat) return `${formatLength(f.width, f.unit)} wide`;
  return sizeWords(f.width, f.height, f.unit);
}
/** A width and a height in words, one unit said once: "6 × 3 km". */
export function sizeWords(width: number, height: number, unit: FlatUnit): string {
  const a = formatLength(width, unit), b = formatLength(height, unit);
  const ua = a.replace(/^[\d.,]+ /, ''), ub = b.replace(/^[\d.,]+ /, '');
  return ua === ub ? `${a.split(' ')[0]} × ${b}` : `${a} × ${b}`;
}

/**
 * The zoom that shows the whole rectangle in a view of `w` × `h` pixels (D381; zoom 0 shows the longer side across
 * 96% of the view's width, D44). With a box (plan metres), the zoom that shows that box (the sheet, D386). (D8064)
 * `radiusM`: the hidden sphere's radius, which says what zoom 0 shows where the map's size was changed since.
 */
export function flatFitZoom(f: Pick<FlatSettings, 'width' | 'height'>, w: number, h: number, box?: readonly [number, number, number, number], radiusM?: number): number {
  const long = acrossAtZero(f, radiusM), across = 0.96 * w;
  const bw = box ? box[2] - box[0] : f.width, bh = box ? box[3] - box[1] : f.height;
  // (flatcity-81) Clear of the zoom buttons at the map's lower left: at least some 46 px at either side.
  const k = Math.min(box || long !== Math.max(f.width, f.height) ? Infinity : 1, Math.min(0.94 * w, w - 92) / (across * (bw / long)), (0.9 * h) / (across * (bh / long)));
  return Math.log2(k);
}
/** The metres zoom 0 shows across 96% of a view's width: the map's longer side, for the sphere it was made with. */
function acrossAtZero(f: Pick<FlatSettings, 'width' | 'height'>, radiusM?: number): number {
  const long = Math.max(f.width, f.height), made = radiusM ? 2 * radiusM * 5 * RAD : long;
  return Math.abs(made - long) < 1e-6 * long ? long : made;
}

/** The sheet's margins, as shares of the map's longer side: at the sides; above (the title) and below (scale, legend). */
export const SHEET_MARGIN = 0.07, SHEET_TOP = 1.6, SHEET_BOTTOM = 1.3;
/** (D637) The width of the index's column at the sheet's right, as a share of the map's longer side (0 with no index). */
export const SHEET_INDEX = 0.42;
export const indexWidth = (f: Pick<FlatSettings, 'width' | 'height' | 'sheet'>) => (f.sheet?.on && f.sheet.index ? SHEET_INDEX * Math.max(f.width, f.height) : 0);
/**
 * What the whole of a flat map shows, plan metres [west, south, east, north]: its rectangle, and with the sheet on,
 * the paper round it with the title, the scale bar and the legend (D386).
 */
export function sheetBox(f: Pick<FlatSettings, 'width' | 'height' | 'look' | 'sheet' | 'at'>): [number, number, number, number] {
  const [w, s, e, n] = frameOf(f);
  if (!f.sheet?.on) return [w, s, e, n];
  const m = SHEET_MARGIN * Math.max(f.width, f.height);
  return [w - m, s - SHEET_BOTTOM * m, e + m + indexWidth(f), n + SHEET_TOP * m];
}
/** The camera's middle and zoom that show the whole map (and its sheet) in a view of `w` × `h` pixels. */
export function flatFit(f: FlatSettings, radiusM: number, w: number, h: number): { lon: number; lat: number; zoom: number } {
  // (A square map without its sheet keeps the view it always had.)
  if (!f.sheet.on && f.width === f.height && !f.at && acrossAtZero(f, radiusM) === f.width) return { lon: 0, lat: 0, zoom: 0 };
  const box = sheetBox(f), [lon, lat] = lonLatOfPlan((box[0] + box[2]) / 2, (box[1] + box[3]) / 2, radiusM);
  return { lon, lat, zoom: flatFitZoom(f, w, h, f.sheet.on ? box : undefined, radiusM) };
}

/** The radius of the hidden sphere of a flat map, metres. */
export const radiusOf = (space: Pick<MapSpaceRow, 'radius_m'> | null | undefined) => space?.radius_m ?? flatRadiusKm(20) * 1000;

// ------------------------------------------------------------------------------------------------ commands

/** A new flat map of any rectangle (metres), in a unit, with the new look and its ground (D381). */
export function createFlatPlan(world: World, o: { name: string; width: number; height: number; unit?: FlatUnit; ground?: boolean; link?: { on: string; link: MapLink } }): CommandResult<string> {
  if (!(o.width > 0) || !(o.height > 0)) throw new Error('A flat map needs a width and a height.');
  // (D441) Made for a thing of another map (a city's own map): linked to it in the same step.
  const problem = o.link ? linkProblem(world, null, o.link.on, o.link.link) : null;
  if (problem) throw new Error(problem);
  if (Math.max(o.width, o.height) > 5_000_000) throw new Error('A flat map is at most 5,000 km across.');
  // The hidden sphere is chosen for the longer side, so the whole rectangle lies within D44's square.
  const longer = Math.max(o.width, o.height) / 1000;
  const radiusKm = flatRadiusKm(longer);
  return run(world, `Create flat map "${o.name}"`, (tx) => {
    const id = makeSpace(tx, o.name, radiusKm, longer);
    const sp = tx.world.get('map_space', id)!;
    const flat: Partial<FlatSettings> = { width: o.width, height: o.height, unit: o.unit ?? UNITS[0], look: 'topographic', close: CLOSE_VERSION, town: TOWN_VERSION, step: 'ground', ground: o.ground === false ? null : { ...DEFAULT_GROUND, cell: groundCellFor(o.width, o.height), maker: { v: 1, recipe: 'even' } } };
    tx.update('map_space', { ...sp, ...(o.link ? { parent_space_id: o.link.on } : {}), settings: JSON.stringify({ ...worldSettings(sp), flat, ...(o.link ? { link: o.link.link } : {}) }) });
    return id;
  });
}

function makeSpace(tx: Tx, name: string, radiusKm: number, widthKm: number): string {
  const w = tx.world;
  const spaceId = newId('space'), bodyId = newId('ent');
  tx.insert('entity', { id: bodyId, type_id: 'body', branch_id: 'main', name, color: '#7a8b99', notes: '', created_seq: w.nextSeq('entity'), style: '{}', group_id: '' });
  const root = w.ids.next('face');
  tx.insert('map_space', { id: spaceId, name, kind: 'plane', body_id: bodyId, radius_m: radiusKm * 1000, unit: null, parent_space_id: null, root_face: root, sort_order: w.all('map_space').length, settings: JSON.stringify({ projection: 'flat', basemap: 'none', widthKm, /* (D9008) History's Play moves its border changes, as on a globe made from now on. */ borderMoves: { play: true } }) });
  tx.insert('face', { id: root, space_id: spaceId, parent_id: null, is_leaf: 1 });
  tx.insert('layer', { id: newId('layer'), space_id: spaceId, kind: 'partition', name: 'Districts', sort_order: 0, visible: 1, style: JSON.stringify({ fillOpacity: 0.45, borderWidth: 1.4 }), export_pass: 'political' });
  return spaceId;
}

function cleanSeas(list: unknown[]): Array<{ year: number; sea: number }> {
  const by = new Map<number, number>();
  for (const e of list as Array<{ year?: unknown; sea?: unknown }>) if (e && Number.isFinite(Number(e.year)) && Number.isFinite(Number(e.sea))) by.set(Math.round(Number(e.year)), Math.max(-11000, Math.min(9000, Number(e.sea))));
  return [...by].map(([year, sea]) => ({ year, sea })).sort((a, b) => a.year - b.year);
}
/** The sea's level in a year (D424): the latest level given from a year on; before them all, or with no year, the map's own. */
export function seaIn(g: FlatGround, year: number | null): number {
  let sea = g.sea;
  if (year !== null && g.seas) for (const e of g.seas) { if (e.year > year) break; sea = e.sea; }
  return sea;
}
/** A map's settings as they stand in a year: the sea at that year's level (the same settings when it is the map's own). */
export function flatIn<T extends FlatSettings | null>(f: T, year: number | null): T {
  if (!f || !f.ground) return f;
  const sea = seaIn(f.ground, year);
  return sea === f.ground.sea ? f : ({ ...f, ground: { ...f.ground, sea } } as T);
}
// The year the map is shown in: set by the drawing each frame, so that what works on the map (water for the makers,
// the side view) takes the sea as it is seen. No year (tests, Node): the map's own sea.
let yearNow: number | null = null;
export function useYear(year: number | null): void { yearNow = year; }
export function seaNow(g: FlatGround): number { return seaIn(g, yearNow); }
/** The year the map is shown in (null: no year). */
export function yearShown(): number | null { return yearNow; }
/** The sea's level from a year on set to a number of the user's, or (null) that year's level taken away. */
export function seaFrom(world: World, spaceId: string, year: number, sea: number | null, label?: string): CommandResult<void> {
  const now = flatOf(world.get('map_space', spaceId));
  if (!now?.ground) throw new Error('This map has no ground of its own: the sea has no level here.');
  const y = Math.round(year), rest = (now.ground.seas ?? []).filter((e) => e.year !== y);
  const seas = cleanSeas(sea === null ? rest : [...rest, { year: y, sea }]);
  return setFlat(world, spaceId, { ground: { seas: seas.length ? seas : undefined } }, label ?? (sea === null ? `The sea's level from ${y} taken away` : `The sea from ${y}: ${sea} m`));
}
/** (D619, mapstudio-115) A year of the sea's levels moved to another year (its level with it), in one step. */
export function seaYearMoved(world: World, spaceId: string, from: number, to: number): CommandResult<void> {
  const now = flatOf(world.get('map_space', spaceId));
  if (!now?.ground) throw new Error('This map has no ground of its own: the sea has no level here.');
  const y = Math.round(to), had = (now.ground.seas ?? []).find((e) => e.year === from);
  if (!had || y === from) throw new Error('Nothing to move.');
  const seas = cleanSeas([...(now.ground.seas ?? []).filter((e) => e.year !== from && e.year !== y), { year: y, sea: had.sea }]);
  return setFlat(world, spaceId, { ground: { seas } }, `The sea's level of ${from} moved to ${y}`);
}
/** Change a flat map's settings (unit, look, layers, ground, sheet): one undo step. Its size: `resizeFlat` (flat-size.ts). */
export function setFlat(world: World, spaceId: string, patch: Partial<Omit<FlatSettings, 'ground' | 'sheet' | 'marks' | 'width' | 'height' | 'at' | 'dense'>> & { marks?: Partial<FlatMarks>; ground?: Partial<FlatGround> | null; sheet?: Partial<FlatSheet> }, label = 'Change the flat map'): CommandResult<void> {
  const sp = world.get('map_space', spaceId);
  const now = flatOf(sp);
  if (!sp || !now) throw new Error('That is not a flat map.');
  // A map newly set to a look takes the drawn parts that look carries (D631); one already in it keeps its own.
  const marks = patch.marks ? { ...now.marks, ...patch.marks } : patch.look && patch.look !== now.look ? { ...NO_MARKS, ...(LOOK_MARKS[patch.look] ?? {}), grain: now.marks.grain } : now.marks;
  const ground = patch.ground === null ? null : patch.ground ? { ...(now.ground ?? { ...DEFAULT_GROUND, cell: groundCellFor(now.width, now.height) }), ...patch.ground } : now.ground;
  const next: FlatSettings = { ...now, ...patch, marks, ground, sheet: { ...now.sheet, ...(patch.sheet ?? {}) } } as FlatSettings;
  return run(world, label, (tx) => { tx.update('map_space', { ...sp, settings: JSON.stringify({ ...worldSettings(sp), flat: next }) }); });
}

/**
 * How a flat map is seen (D498): its close-up, heights (and their hour), tilt or the look of its towns set, and nothing else of its settings
 * touched or tidied, so that the change is of the view alone: kept with the map, no step of Undo (view-fields.ts).
 */
export function setFlatView(world: World, spaceId: string, patch: Partial<Pick<FlatSettings, 'close' | 'heights' | 'hour' | 'tilt' | 'view' | 'town' | 'townLook'>>, label = 'Change how the map is seen'): CommandResult<void> {
  const sp = world.get('map_space', spaceId);
  if (!sp || !flatOf(sp)) throw new Error('That is not a flat map.');
  const st = worldSettings(sp) as { flat?: object };
  return run(world, label, (tx) => { tx.update('map_space', { ...sp, settings: JSON.stringify({ ...st, flat: { ...(st.flat ?? {}), ...patch } }) }); });
}

/** A new thing to put on a flat map. */
export interface NewThing { kind: FlatKind; layer?: string; name?: string; props?: Record<string, unknown>; geom: number[] }
const round2 = (v: number) => Math.round(v * 100) / 100;

/** The layer a new thing of a kind goes on: the one asked for (if it is of the kind's group), else the group's first. */
export function layerFor(f: FlatSettings, kind: FlatKind, asked?: string): string {
  const g = KIND_GROUP[kind];
  const l = asked ? f.layers.find((x) => x.id === asked && x.group === g) : undefined;
  return (l ?? f.layers.find((x) => x.group === g))!.id;
}

/** The kinds of thing that can be kept by the square kilometre (D391): what a city has in great numbers. */
export const PACKED_KINDS: FlatKind[] = ['building', 'road', 'area'];

/**
 * Put things on a flat map (one undo step, however many). Returns their ids. `packed`: kept by the square
 * kilometre and not a row each (D391), for what is made in great numbers; the things are the same either way.
 */
export function addThings(world: World, spaceId: string, things: NewThing[], label?: string, o: { packed?: boolean; symmetry?: boolean } = {}): CommandResult<string[]> {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) throw new Error('That is not a flat map.');
  for (const t of things) if (!t.geom.length || t.geom.length % 2 || t.geom.some((v) => !Number.isFinite(v))) throw new Error('A thing needs its points.');
  // With symmetry on (D399) each thing is put in every part; the ids returned are those of the things given.
  const asked = things.length;
  if (o.symmetry !== false && f.symmetry) things = expandSymmetry(symmetryOf(f), things);
  return run(world, label ?? (things.length === 1 ? `Add ${things[0].name || `a ${things[0].kind}`}` : `Add ${things.length.toLocaleString('en')} things`), (tx) => {
    if (o.packed) {
      if (things.some((t) => !PACKED_KINDS.includes(t.kind))) throw new Error('Only buildings, lines and areas are kept by the square kilometre.');
      // (The layer of each kind is looked up once, not two million times.)
      const layers = new Map<string, string>();
      const layerOf = (t: NewThing) => { const k = `${t.kind}|${t.layer ?? ''}`; let l = layers.get(k); if (!l) layers.set(k, (l = layerFor(f, t.kind, t.layer))); return l; };
      return addPacked(tx, spaceId, things.map((t) => ({ kind: t.kind, layer: layerOf(t), name: (t.name ?? '').slice(0, 200), props: t.props ?? {}, geom: t.geom }))).slice(0, asked);
    }
    let seq = tx.world.nextSeq('flat_thing');
    // (D8046) In a built city what is put there by hand is marked: the blocks beside it are fitted to it when asked for.
    things = things.map((t) => putInCity(world, spaceId, t));
    markHand(tx, spaceId, [], things);
    return things.map((t) => {
      const id = newId('ft');
      tx.insert('flat_thing', { id, space_id: spaceId, layer: layerFor(f, t.kind, t.layer), kind: t.kind, name: (t.name ?? '').slice(0, 200), props: JSON.stringify(t.props ?? {}), geom: JSON.stringify(t.geom.map(round2)), created_seq: seq++ });
      return id;
    }).slice(0, asked);
  });
}

/** The map a thing is on. */
const spaceOfThing = (world: World, id: string): string => (isPackedId(id) ? world.get('flat_chunk', id.slice(0, id.indexOf('#')))?.space_id : world.get('flat_thing', id)?.space_id) ?? '';
/** The other parts of things, where symmetry is on (D399); none otherwise. */
export function partsOfThings(world: World, spaceId: string, things: readonly Thing[]): Sibling[] {
  const f = flatOf(world.get('map_space', spaceId)), s = f?.symmetry ? symmetryOf(f) : null;
  if (!s || !things.some((t) => typeof t.props.twin === 'string')) return [];
  return siblingsOf(s, things, (box) => thingsIn(world, spaceId, box));
}
/** The other parts of a thing follow a change to it (those not locked). */
function partsFollow(tx: Tx, world: World, spaceId: string, before: Thing, after: { name: string; layer: string; props: Record<string, unknown>; geom: number[] }, packed: Map<string, Partial<Pick<Thing, 'name' | 'layer' | 'props' | 'geom'>> | null>): void {
  const f = flatOf(world.get('map_space', spaceId)), s = f?.symmetry ? symmetryOf(f) : null;
  if (!s) return;
  for (const sib of partsOfThings(world, spaceId, [before])) {
    if (sib.thing.props.locked === true) continue;
    const n = followed(s, sib, after);
    if (isPackedId(sib.thing.id)) { packed.set(sib.thing.id, n); continue; }
    const row = world.get('flat_thing', sib.thing.id);
    if (row) tx.update('flat_thing', { ...row, name: n.name, layer: n.layer, props: JSON.stringify(n.props), geom: JSON.stringify(n.geom.map(round2)) });
  }
}

const LOCKED_MOVE = 'It is locked: unlock it in its settings to move or reshape it.';
/** A thing's settings without the mark of the fill that made it (D407): a thing changed by hand is the user's own, and stays when its fill is changed. */
export const ownProps = (props: Record<string, unknown>): Record<string, unknown> => { if (!('fill' in props)) return props; const { fill: _f, ...rest } = props; void _f; return rest; };
/** Whether a change is one made to the thing itself (locking and unlocking are not). */
const byHand = (patch: { name?: string; layer?: string; props?: Record<string, unknown>; geom?: number[] }) => patch.geom !== undefined || patch.name !== undefined || patch.layer !== undefined || (!!patch.props && Object.keys(patch.props).some((k) => k !== 'locked'));
/** Change a thing: its name, layer, what it is, its points. A locked thing (D395) keeps its points. */
export function updateThing(world: World, id: string, patch: { name?: string; layer?: string; props?: Record<string, unknown>; geom?: number[] }, label?: string): CommandResult<void> {
  if (isPackedId(id)) {
    const th = packedById(world, id);
    if (!th) throw new Error('That thing is no longer there.');
    if (patch.geom && th.props.locked === true && patch.props?.locked !== false) throw new Error(LOCKED_MOVE);
    const c: Partial<Pick<Thing, 'name' | 'layer' | 'props' | 'geom'>> = {};
    if (patch.name !== undefined) c.name = patch.name.slice(0, 200);
    if (patch.layer !== undefined) c.layer = patch.layer;
    if (patch.props) c.props = { ...th.props, ...patch.props };
    if ('fill' in th.props && byHand(patch) && patch.props?.fill === undefined) c.props = ownProps(c.props ?? th.props);
    if (patch.geom) c.geom = patch.geom.map(round2);
    return run(world, label ?? `Change ${th.name || `the ${th.kind}`}`, (tx) => {
      const all = new Map<string, Partial<Pick<Thing, 'name' | 'layer' | 'props' | 'geom'>> | null>([[id, c]]);
      if (typeof th.props.twin === 'string') partsFollow(tx, world, spaceOfThing(world, id), th, { name: c.name ?? th.name, layer: c.layer ?? th.layer, props: c.props ?? th.props, geom: c.geom ?? th.geom }, all);
      const space = spaceOfThing(world, id);
      if (c.geom) noteGone(tx, space, [th], true);
      if (c.geom || (th.kind === 'road' && patch.props && ('cls' in patch.props || 'width' in patch.props))) markHand(tx, space, c.geom ? [th] : [], [{ ...th, props: c.props ?? th.props, geom: c.geom ?? th.geom }]);
      changePacked(tx, all);
    });
  }
  const row = world.get('flat_thing', id);
  if (!row) throw new Error('That thing is no longer there.');
  if (patch.geom && propsOf(row).locked === true && patch.props?.locked !== false) throw new Error(LOCKED_MOVE);
  const next: FlatThingRow = { ...row };
  if (patch.name !== undefined) next.name = patch.name.slice(0, 200);
  if (patch.layer !== undefined) next.layer = patch.layer;
  if (patch.props) next.props = JSON.stringify({ ...propsOf(row), ...patch.props });
  if (byHand(patch) && patch.props?.fill === undefined && 'fill' in propsOf(row)) next.props = JSON.stringify(ownProps(propsOf(next)));
  if (patch.geom) next.geom = JSON.stringify(patch.geom.map(round2));
  // (As it was, to find its other parts where they lie.)
  const th = thingById(world, id);
  return run(world, label ?? `Change ${row.name || `the ${row.kind}`}`, (tx) => {
    if (th && patch.geom) noteGone(tx, row.space_id, [th], true);
    if (th && (patch.geom || (th.kind === 'road' && patch.props && ('cls' in patch.props || 'width' in patch.props)))) markHand(tx, row.space_id, patch.geom ? [th] : [], [{ kind: th.kind, props: propsOf(next), geom: geomOf(next) }]);
    tx.update('flat_thing', next);
    if (!th || typeof th.props.twin !== 'string') return;
    const packed = new Map<string, Partial<Pick<Thing, 'name' | 'layer' | 'props' | 'geom'>> | null>();
    partsFollow(tx, world, row.space_id, th, { name: next.name, layer: next.layer, props: propsOf(next), geom: geomOf(next) }, packed);
    if (packed.size) changePacked(tx, packed);
  });
}

/** Take things off a flat map (one undo step). */
export function removeThings(world: World, ids: string[], label?: string): CommandResult<void> {
  // What is locked (D395) stays: by hand and for every maker.
  const all = ids.length, found = new Map(ids.map((id) => [id, thingById(world, id)]));
  ids = ids.filter((id) => found.get(id)?.props.locked !== true);
  // (With symmetry on, D399, a thing's other parts go with it.)
  const marked = ids.map((id) => found.get(id)).filter((t): t is Thing => !!t && typeof t.props.twin === 'string');
  if (marked.length) { const gone = new Set(ids); for (const sib of partsOfThings(world, spaceOfThing(world, marked[0].id), marked)) if (sib.thing.props.locked !== true && !gone.has(sib.thing.id)) { gone.add(sib.thing.id); ids.push(sib.thing.id); } }
  if (all && !ids.length) throw new Error(all === 1 ? 'It is locked: unlock it in its settings to delete it.' : 'They are locked: unlock them to delete them.');
  return run(world, label ?? (ids.length === 1 ? `Delete ${thingById(world, ids[0])?.name || 'a thing'}` : `Delete ${ids.length.toLocaleString('en')} things`), (tx) => {
    const packed = new Map<string, null>();
    // (D8045) What a city made and the user takes away stays away when its part is built again.
    if (ids.length) { const space = spaceOfThing(world, ids[0]), goes = ids.map((id) => found.get(id) ?? thingById(world, id)).filter((t): t is Thing => !!t); noteGone(tx, space, goes); markHand(tx, space, goes, []); }
    for (const id of ids) if (isPackedId(id)) packed.set(id, null); else tx.remove('flat_thing', id);
    if (packed.size) changePacked(tx, packed);
  });
}

/** A new layer in a group. */
export function addLayer(world: World, spaceId: string, group: FlatGroup, name: string): CommandResult<string> {
  const f = flatOf(world.get('map_space', spaceId))!;
  const id = newId('fl');
  const r = setFlat(world, spaceId, { layers: [...f.layers, { id, group, name: name.trim() || groupName(group) }] }, `New layer "${name}"`);
  return { ...r, result: id };
}

/** Change a layer (name, shown, locked) or move it within its group (by -1 or +1). */
export function changeLayer(world: World, spaceId: string, id: string, patch: Partial<Pick<FlatLayer, 'name' | 'hidden' | 'locked'>> & { move?: -1 | 1 }): CommandResult<void> {
  const f = flatOf(world.get('map_space', spaceId))!;
  let layers = f.layers.map((l) => (l.id === id ? { ...l, ...(patch.name !== undefined ? { name: patch.name.slice(0, 80) } : {}), ...(patch.hidden !== undefined ? { hidden: patch.hidden } : {}), ...(patch.locked !== undefined ? { locked: patch.locked } : {}) } : l));
  if (patch.move) {
    const i = layers.findIndex((l) => l.id === id), g = layers[i].group;
    let j = i + patch.move;
    while (j >= 0 && j < layers.length && layers[j].group !== g) j += patch.move;
    if (j >= 0 && j < layers.length) { layers = [...layers]; [layers[i], layers[j]] = [layers[j], layers[i]]; }
  }
  const l = f.layers.find((x) => x.id === id);
  return setFlat(world, spaceId, { layers }, patch.move ? `Move layer "${l?.name}"` : patch.hidden !== undefined ? `${patch.hidden ? 'Hide' : 'Show'} layer "${l?.name}"` : patch.locked !== undefined ? `${patch.locked ? 'Lock' : 'Unlock'} layer "${l?.name}"` : `Rename layer "${l?.name}"`);
}

/** Delete a layer and everything on it (a group keeps its last layer). */
export function deleteLayer(world: World, spaceId: string, id: string): CommandResult<void> {
  const sp = world.get('map_space', spaceId)!, f = flatOf(sp)!;
  const l = f.layers.find((x) => x.id === id);
  if (!l) throw new Error('That layer is no longer there.');
  if (f.layers.filter((x) => x.group === l.group).length < 2) throw new Error(`${groupName(l.group)} keeps one layer at least.`);
  return run(world, `Delete layer "${l.name}"`, (tx) => {
    for (const t of tx.world.all('flat_thing')) if (t.space_id === spaceId && t.layer === id) tx.remove('flat_thing', t.id);
    removePackedWhere(tx, spaceId, (t) => t.layer === id, (h) => !!h.layers[id]);
    tx.update('map_space', { ...sp, settings: JSON.stringify({ ...worldSettings(sp), flat: { ...f, layers: f.layers.filter((x) => x.id !== id) } }) });
  });
}

// ------------------------------------------------------------------------------------------------ reading things

/** A thing as drawn: its row read once. */
export interface Thing { id: string; layer: string; kind: FlatKind; name: string; props: Record<string, unknown>; geom: number[]; seq: number }
export const propsOf = (row: Pick<FlatThingRow, 'props'>): Record<string, unknown> => { try { const v = JSON.parse(row.props); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const geomOf = (row: Pick<FlatThingRow, 'geom'>): number[] => { try { const v = JSON.parse(row.geom); return Array.isArray(v) ? v.map(Number) : []; } catch { return []; } };

const thingCache = new WeakMap<World, { rev: number; by: Map<string, Thing[]>; rows: Map<string, Thing> }>();
/** The things of every flat map, read once per change (rows are parsed again only when the table changes). */
function thingIndex(world: World) {
  const rev = world.tableRevision('flat_thing');
  let c = thingCache.get(world);
  if (c && c.rev === rev) return c;
  const old = c?.rows;
  const by = new Map<string, Thing[]>(), rows = new Map<string, Thing>();
  for (const r of world.rows('flat_thing')) {
    // (A row unchanged keeps its parsed thing: a stroke changing one road does not parse 30,000 houses again.)
    const prev = old?.get(r.id);
    const t = prev && (prev as Thing & { _src?: FlatThingRow })._src === r ? prev : Object.assign({ id: r.id, layer: r.layer, kind: r.kind as FlatKind, name: r.name, props: propsOf(r), geom: geomOf(r), seq: r.created_seq }, { _src: r });
    rows.set(r.id, t);
    let list = by.get(r.space_id);
    if (!list) by.set(r.space_id, (list = []));
    list.push(t);
  }
  for (const list of by.values()) list.sort((a, b) => a.seq - b.seq);
  c = { rev, by, rows };
  thingCache.set(world, c);
  return c;
}
/**
 * The things on a flat map that are kept singly, in the order made: what is drawn by hand, and everything of a map
 * that is not a city. What is kept by the square kilometre (D391) is not among them: see `thingsIn` and `eachThing`.
 */
export const thingsOf = (world: World, spaceId: string): readonly Thing[] => thingIndex(world).by.get(spaceId) ?? [];
export const thingById = (world: World, id: string): Thing | undefined => (isPackedId(id) ? packedById(world, id) : thingIndex(world).rows.get(id));

/**
 * The things that may show in a box of the plan (metres): those of the squares with something in it, then the
 * things kept singly (all of them, on top). Not cut to the box thing by thing: what draws them does that.
 */
export function thingsIn(world: World, spaceId: string, box: readonly [number, number, number, number]): Thing[] {
  const out: Thing[] = [];
  for (const r of chunksIn(world, spaceId, box)) for (const t of chunkThings(r)) out.push(t);
  for (const t of thingsOf(world, spaceId)) out.push(t);
  return out;
}
/** How many things the squares with something in a box hold (without reading them). */
export function packedNear(world: World, spaceId: string, box: readonly [number, number, number, number]): number {
  let n = 0;
  for (const r of chunksIn(world, spaceId, box)) n += headOf(r).n;
  return n;
}
/** Every thing of a flat map, one after another (a city's two million are not all held at once). */
export function eachThing(world: World, spaceId: string, fn: (t: Thing) => void): void {
  for (const r of chunksOf(world, spaceId)) for (const t of chunkThings(r)) fn(t);
  for (const t of thingsOf(world, spaceId)) fn(t);
}
/**
 * Go through the things of a part of a flat map (D430): those whose own box meets `box` (plan metres); without a box,
 * all of them.
 */
export function eachThingIn(world: World, spaceId: string, box: readonly [number, number, number, number] | null, fn: (t: Thing) => void): void {
  if (!box) { eachThing(world, spaceId, fn); return; }
  const meets = (t: Thing) => {
    const g = t.geom;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i + 1 < g.length; i += 2) { if (g[i] < x0) x0 = g[i]; if (g[i] > x1) x1 = g[i]; if (g[i + 1] < y0) y0 = g[i + 1]; if (g[i + 1] > y1) y1 = g[i + 1]; }
    return x0 <= box[2] && x1 >= box[0] && y0 <= box[3] && y1 >= box[1];
  };
  for (const r of chunksIn(world, spaceId, box)) for (const t of chunkThings(r)) if (meets(t)) fn(t);
  for (const t of thingsOf(world, spaceId)) if (meets(t)) fn(t);
}
/** How many things a flat map has in all. */
export function thingCount(world: World, spaceId: string): number {
  let n = thingsOf(world, spaceId).length;
  for (const r of chunksOf(world, spaceId)) n += headOf(r).n;
  return n;
}

/** Whether a thing is shown: its layer and its group shown. */
export function shownThing(f: FlatSettings, t: Thing): boolean {
  const l = f.layers.find((x) => x.id === t.layer);
  return !!l && !l.hidden && !f.hidden.includes(l.group);
}

// ------------------------------------------------------------------------------------------------ levels and years (D393)

/** A new level of the user's own; it comes to the front. */
export function addLevel(world: World, spaceId: string, name: string, z = 0): CommandResult<string> {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) throw new Error('That is not a flat map.');
  const n = name.trim().slice(0, 80);
  if (!n) throw new Error('A level needs a name.');
  const id = newId('lv');
  const r = setFlat(world, spaceId, { levels: [...f.levels, { id, name: n, z: Number.isFinite(z) ? z : 0 }], front: id }, `New level: ${n}`);
  return { ...r, result: id };
}
/** Rename a level, or say where it lies. */
export function changeLevel(world: World, spaceId: string, id: string, patch: { name?: string; z?: number }): CommandResult<void> {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f?.levels.some((l) => l.id === id)) throw new Error('That level is not there.');
  if (patch.name !== undefined && !patch.name.trim()) throw new Error('A level needs a name.');
  return setFlat(world, spaceId, { levels: f.levels.map((l) => (l.id === id ? { ...l, ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 80) } : {}), ...(patch.z !== undefined && Number.isFinite(patch.z) ? { z: patch.z } : {}) } : l)) }, 'Change the level');
}
/** Take a level away: what lay on it lies on the ground from then on (nothing is deleted; undo brings the level back). */
export function deleteLevel(world: World, spaceId: string, id: string): CommandResult<void> {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f?.levels.some((l) => l.id === id)) throw new Error('That level is not there.');
  return setFlat(world, spaceId, { levels: f.levels.filter((l) => l.id !== id), front: f.front === id ? GROUND_LEVEL : f.front }, 'Delete the level');
}
/** Whether a thing stands in a year: built by then, and not yet gone (no year given: always). */
export function standsIn(t: { props: Record<string, unknown> }, year: number | null): boolean {
  if (year === null) return true;
  const b = t.props.built, g = t.props.gone;
  return !(typeof b === 'number' && year < b) && !(typeof g === 'number' && year >= g);
}
const mapYearsCache = new WeakMap<World, { key: string; by: Map<string, readonly number[]> }>();
/**
 * The years in which something on a flat map is built or gone, each once, rising (D429): between two of them the
 * map's things look the same, so its pictures are kept while the timeline moves there.
 */
export function mapYears(world: World, spaceId: string): readonly number[] {
  const key = `${world.tableRevision('flat_thing')}|${world.tableRevision('flat_chunk')}`;
  let c = mapYearsCache.get(world);
  if (!c || c.key !== key) mapYearsCache.set(world, (c = { key, by: new Map() }));
  let v = c.by.get(spaceId);
  if (!v) {
    const set = new Set<number>();
    for (const t of thingsOf(world, spaceId)) { if (typeof t.props.built === 'number') set.add(t.props.built); if (typeof t.props.gone === 'number') set.add(t.props.gone); }
    for (const r of chunksOf(world, spaceId)) for (const y of chunkYears(r)) set.add(y);
    c.by.set(spaceId, (v = [...set].sort((p, q) => p - q)));
  }
  return v;
}
const yearsCache = new WeakMap<World, { key: string; by: Map<string, boolean> }>();
/** Whether anything on a flat map has a year built or gone (then the map changes with the timeline). */
export function hasYears(world: World, spaceId: string): boolean {
  const key = `${world.tableRevision('flat_thing')}|${world.tableRevision('flat_chunk')}`;
  let c = yearsCache.get(world);
  if (!c || c.key !== key) yearsCache.set(world, (c = { key, by: new Map() }));
  let v = c.by.get(spaceId);
  if (v === undefined) {
    v = thingsOf(world, spaceId).some((t) => typeof t.props.built === 'number' || typeof t.props.gone === 'number') || chunksOf(world, spaceId).some((r) => !!headOf(r).years);
    c.by.set(spaceId, v);
  }
  return v;
}
