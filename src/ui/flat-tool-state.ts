// What the Build tool of a flat map (D381) holds between uses: the step worked on and each step's options.
import { STRIP_TEMPLATES, type Band } from '../domain/flat-strip.ts';
import { siteTemplate, type SiteRecipe } from '../domain/flat-site.ts';
import type { Question } from '../domain/flat-find.ts';
import type { LotsAsk } from '../domain/flat-divide.ts';
import type { BuildStep } from '../domain/flat.ts';
import type { GroundBrush, GroundRecipe } from '../domain/flat-ground.ts';
import { FIT_BRUSHES, FIT_ONLY } from '../domain/flat-fit.ts';
import { brushFor, niceStep } from '../domain/flat.ts';
import { LAYOUTS, layoutDefaults, type LayoutId, type LayoutNumbers } from '../domain/flat-layout.ts';
import { REPEAT_DEFAULTS, type RepeatAsk } from '../domain/flat-repeat.ts';
import { FILL_TEMPLATES, type Recipe } from '../domain/flat-fill.ts';
import { townDefaults, type TownNumbers } from '../domain/flat-town.ts';

export interface FlatToolState {
  step: BuildStep;
  ground: { mode: 'brush' | 'make'; brush: GroundBrush; radius: number; strength: number; /** (D8005) The map size the brush's size was set on by the user ('': never; it then fits what is seen of the map). */ sizedFor?: string; /** (D8063) The metres a pixel showed then. */ sizedAt?: number; /** (D8063) The same for its strength, and the brush's size it was set with. */ strengthFor?: string; strengthAt?: number; /** (D8072) And the brush it was set for, where that has a height of its own (`OWN_HEIGHT`; '': any other). */ strengthOf?: string; /** (D8007, D8008) 0 to 1. */ rough?: number; detail?: number; /** (D8058, D8072) The brushes of `FIT_BRUSHES` fitted to the land around (absent: yes). */ fit?: boolean; recipe: GroundRecipe; seed: number; relief: number; /** (flatcity-79) Typed by the user: else it follows the map's size. */ reliefSet?: boolean };
  water: { mode: 'river' | 'stream' | 'lake' | 'draw-lake'; follow: 'downhill' | 'line'; source: number; mouth: number; carve: number; rise: number; /** (D8006) A clicked lake's sides curved (absent: yes). */ curved?: boolean };
  land: { cover: string; /** (D8006) A clicked area's sides curved. */ curved?: boolean };
  roads: { mode: 'road' | 'grid'; cls: string; width: number; straight: boolean; join: boolean; bridges: boolean; spacing: number; angle: number; /** (D635) The road pen's tick "Find the way round hills": the points clicked go through Connect. */ findWay?: boolean; /** (citybuild-26) The street grid's own kind (Street at first). */ gridCls?: string };
  buildings: { mode: 'draw' | 'block' | 'along'; cls: string; frontage: number; depth: number; gap: number; /** (citybuild-6) Fill a block: a block clicked, or drawn round by hand. */ pick?: boolean };
  symbols: { sym: string; size: number };
  /** Names: the kind and text of a name placed by a click; and naming from a list (D412): the list, and how. */
  names: { nk: string; text: string; list: string; lot: boolean; again: boolean; more: boolean; show: boolean; seed: number };
  pictures: { mode: 'ground' | 'screen' | 'pin' | 'trace'; file: string; opacity: number; blend: string };
  /** The Layout maker (D394): the layout chosen, each layout's numbers, the kinds it lays, and what the numbers were last fitted to. */
  layout: { id: LayoutId; numbers: Record<LayoutId, LayoutNumbers>; main: string; wide: string; cover: string; steep: number; seed: number; replace: boolean; fitted: number };
  /** The Stamp tool (D396): the stamp held, turned (degrees clockwise), its size (per cent), whether its lines join. */
  stamp: { id: string; turn: number; scale: number; join: boolean };
  /** Repeat (D397): its numbers; the stamps drawn from (`what`), whether the things chosen are one of them (`own`); whether the line or area is one clicked on the map (`pick`). */
  repeat: RepeatAsk & { what: string[]; own: boolean; pick: boolean };
  /** Connect (D398): the kind of line and its width, the steepest slope it likes (per cent; 0: any), whether it keeps off buildings, which way (0: the cheapest). */
  connect: { cls: string; width: number; steep: number; offBuilt: boolean; alt: number };
  /** Fill (D400): the template last taken, the recipe as it stands now, which try, and whether the area is clicked on the map (a block, an area) or drawn. */
  fill: { template: string; recipe: Recipe; seed: number; pick: boolean; /** The brush of "how dense" (D405): on or off, its per cent, its radius in metres. */ paint: boolean; dense: number; brush: number; /** "Like there" (D408): the next place given is measured, not filled. */ like: boolean; /** (D8031) Built on the land by the town builder, with these numbers of its own. */ land: boolean; town: TownNumbers };
  /** Divide (D404): into lots (a block or an area clicked) or along a line drawn; the lots' numbers; what is made (areas of a cover, lines of a kind); which try. */
  /** Find (D411): the question being asked. */
  find: { q: Question };
  /** Strip (D409): the template begun from, the bands (the user's to change), the side they lie on (0: the drier), which try. */
  strip: { template: string; bands: Band[]; /** 0: the drier side; 1, -1: left, right of the line as drawn; 2: both sides, the first band on the line. */ side: 0 | 1 | -1 | 2; seed: number; /** The line is moved onto the water's edge where it runs near it. */ shore: boolean };
  /** Site (D414): the template begun from, the recipe as it is now, the lot, and whether a click takes an area or a block of the map (else the outline is drawn). */
  site: { template: string; r: SiteRecipe; seed: number; pick: boolean };
  /** Skyline (D419): a new peak's height and reach (m), how many buildings stay as they are and how much the larger rise above the smaller (per cent), whether heights set by hand are kept, the lot. */
  skyline: { height: number; reach: number; low: number; rise: number; keepHand: boolean; seed: number };
  /** Years (D423): the next outline's date (null: the timeline's year), which things get years, whether years set by hand are kept. */
  years: { year: number | null; buildings: boolean; lines: boolean; areas: boolean; keepHand: boolean };
  divide: LotsAsk & { way: 'lots' | 'cut'; areas: boolean; cover: string; lines: boolean; line: string; seed: number };
  /**
   * Town (D8037): what the hand gives (where the city is, a part of it, its centre, a place kept clear), with the
   * brush or the pen, the brush's radius on the screen for each, whether ground is taken away; the city and the part
   * in hand ('rest': the city itself); how much of the panel is open.
   */
  town: { hand: 'city' | 'part' | 'quarter' | 'centre' | 'clear'; pen: boolean; size: { city: number; part: number; clear: number }; away: boolean; id: string; part: string; /** (D8039) The quarter in hand, of a city built in quarters. */ quarter: string; page: '' | 'more' | 'all'; /** (D8087) The template the next city is put on the map by ('': by the brush or the pen), and how wide (m; 0: as such cities are). */ from: string; across: number };
  /** Guides (D399): which one is drawn next, and how many ways a new centre gets. */
  guides: { draw: 'line' | 'circle' | 'grid' | 'ways'; n: number };
}
export const layoutNumbersFor = (long: number) => Object.fromEntries(LAYOUTS.map((l) => [l.id, layoutDefaults(l.id, long)])) as Record<LayoutId, LayoutNumbers>;

export const DEFAULT_FLAT_TOOL: FlatToolState = {
  step: 'ground',
  ground: { mode: 'make', brush: 'raise', radius: 150, strength: 10, recipe: 'hills', seed: 1, relief: 60 },
  water: { mode: 'river', follow: 'downhill', source: 2, mouth: 24, carve: 0, rise: 3 },
  land: { cover: 'wood' },
  roads: { mode: 'road', cls: 'road', width: 8, straight: false, join: true, bridges: true, spacing: 70, angle: 0 },
  buildings: { mode: 'along', cls: 'house', frontage: 9, depth: 11, gap: 3 },
  symbols: { sym: 'marker', size: 0 },
  names: { nk: 'town', text: '', list: '', lot: false, again: false, more: false, show: false, seed: 1 },
  pictures: { mode: 'ground', file: '', opacity: 1, blend: 'source-over' },
  stamp: { id: '', turn: 0, scale: 100, join: true },
  repeat: { ...REPEAT_DEFAULTS, what: [], own: false, pick: false },
  connect: { cls: 'road', width: 8, steep: 6, offBuilt: true, alt: 0 },
  fill: { template: FILL_TEMPLATES[0].id, recipe: { ...FILL_TEMPLATES[0].recipe }, seed: 1, pick: true, paint: false, dense: 40, brush: 150, like: false, land: false, town: townDefaults(FILL_TEMPLATES[0].id) },
  find: { q: { what: 'any' } },
  strip: { template: 'beach-walk', bands: STRIP_TEMPLATES.find((t) => t.id === 'beach-walk')!.bands.map((b) => ({ ...b })), side: 0, seed: 1, shore: true },
  site: { template: 'park', r: { ...siteTemplate('park').recipe }, seed: 1, pick: false },
  skyline: { height: 150, reach: 1500, low: 50, rise: 60, keepHand: true, seed: 1 },
  years: { year: null, buildings: true, lines: true, areas: true, keepHand: true },
  divide: { way: 'lots', wide: 12, deep: 30, back: false, unequal: 1.5, ends: true, turn: null, areas: true, cover: 'yard', lines: false, line: 'hedge', seed: 1 },
  guides: { draw: 'ways', n: 8 },
  town: { hand: 'city', pen: false, size: { city: 70, part: 40, clear: 24 }, away: false, id: '', part: 'rest', quarter: '', page: '', from: '', across: 0 },
  layout: { id: 'grid', numbers: layoutNumbersFor(16000), main: 'road', wide: 'main', cover: 'park', steep: 12, seed: 1, replace: false, fitted: 0 },
};

/** (flatcity-26) The tool last taken on each flat map, kept on this computer: a map reopens on it. */
const STEP_KEY = (spaceId: string) => `mapmaker.flatStep.${spaceId}`;
export function rememberStep(spaceId: string, step: BuildStep): void { try { localStorage.setItem(STEP_KEY(spaceId), step); } catch { /* (no storage: not kept) */ } }
export function rememberedStep(spaceId: string): BuildStep | null { try { return (localStorage.getItem(STEP_KEY(spaceId)) as BuildStep | null) || null; } catch { return null; } }

/** (flatcity-13) Each building tool's own one-line how-to, for the status line. */
export const STEP_HOW: Record<BuildStep, string> = {
  ground: 'Choose a kind of land and make it, or switch to Brushes and drag over the map',
  water: 'Click where a river rises: it runs downhill. Or drag its line free hand, or click its points; double-click to finish',
  land: 'Drag round the area free hand, or click round it; double-click to finish',
  roads: 'Click its points; double-click to finish. hold Alt to draw free of all help; I picks up the kind under the pointer',
  buildings: 'Click a road, click inside a block, or drag out a building',
  symbols: 'Click to place the symbol',
  names: 'Click to place the name; a road or river with a name carries it along it',
  pictures: 'Choose a picture, then click to place it',
  sheet: 'Tick "Show the sheet", then give it a title and what it shows',
  layout: 'Click round the part of the map to lay out; double-click the last point',
  fill: 'Click inside a block, or click round an area; then Keep',
  strip: 'Click along the line the strip follows; double-click the last point',
  site: 'Click a place, or click round its outline; then Keep',
  skyline: 'Click where the city peaks and drag outwards as far as the heights fall away',
  years: 'Click round where the town\'s edge lay at a date; Enter closes it',
  connect: 'Click two places or more; double-click the last: the line finds its way',
  stamp: 'Click to place the stamp held; R turns it',
  repeat: 'Choose what to repeat, then click along a line or round an area',
  divide: 'Click a block or an area to cut into lots',
  guides: 'Drag on the map to draw a guide',
  town: 'Paint where the city is, then paint its parts and name them; Enter builds it',
  find: 'Choose what to find; what answers is counted, then chosen',
};

/**
 * (flatcity-11, D573) The makers that belong to a step of drawing by hand: they are chosen at the top of that step
 * (Roads: Draw, Street grid, Layout, Connect; Buildings: Draw one, Along a road, Fill, Divide, Skyline; Land: Draw,
 * Strip, Site), not from a list of their own. Stamp, Repeat, Years and the aids stay tools of their own.
 */
export const STEP_MAKERS: Partial<Record<BuildStep, BuildStep[]>> = { roads: ['layout', 'connect'], buildings: ['fill', 'divide', 'skyline'], land: ['strip', 'site'] };
/** The step a maker is chosen in, or the step itself (a step of its own). */
export function homeStep(step: BuildStep): BuildStep {
  for (const [home, makers] of Object.entries(STEP_MAKERS) as Array<[BuildStep, BuildStep[]]>) if (makers.includes(step)) return home;
  return step;
}

/** (D8072) How high the fitted brushes open, beside what a stroke of Raise adds on a map of the size; those not named here open as Land and Sea do. */
const OWN_HEIGHT: Partial<Record<GroundBrush, number>> = { ridge: 4, hills: 1.6, valley: 1.5, plain: 0.2, lake: 0.5 };
/** Whether the ground's brush fits what it makes to the land around. */
export const groundFits = (g: Pick<FlatToolState['ground'], 'brush' | 'fit'>): boolean => FIT_BRUSHES.includes(g.brush) && (g.fit !== false || FIT_ONLY.includes(g.brush));
/** Whose own height a number typed now is (`strengthOf`). */
export const heightOf = (g: Pick<FlatToolState['ground'], 'brush' | 'fit'>): string => (groundFits(g) && OWN_HEIGHT[g.brush] ? g.brush : '');
/** (D8063) What a view shows: its width and height in metres, the metres of a pixel, and the box of the plan it lies on (west, south, east, north). */
export interface Seen { w: number; h: number; mpp: number; box?: [number, number, number, number] }
/**
 * (D8005, D8063) The ground brush's size and strength now. The size: the user's own, while set on a map of this size and
 * of use in the view (its ring from 3 pixels to half the view; near the zoom it was set at, always); else one that fits
 * what is seen of the map. The strength: the user's own with the size it was set with (`own`); else one that fits the
 * size, on the whole map as before and with a smaller brush as much lower as small hills are; Land's and Sea's that fit
 * the land around open at the nearest round number, not the next one up: steeper hills stand out from the land.
 */
export function groundBrushNow(g: Pick<FlatToolState['ground'], 'brush' | 'fit' | 'radius' | 'strength' | 'sizedFor' | 'sizedAt' | 'strengthFor' | 'strengthAt' | 'strengthOf'>, f: { width: number; height: number; ground?: { cell: number } | null }, seen?: Seen | null): { radius: number; strength: number; key: string; own: boolean } {
  const key = `${Math.round(f.width)}x${Math.round(f.height)}`, whole = brushFor(f.width, f.height);
  const ring = seen ? g.radius / seen.mpp : 0, there = !seen || (!!g.sizedAt && seen.mpp < 1.5 * g.sizedAt && seen.mpp > g.sizedAt / 1.5);
  const inView = brushFor(Math.min(f.width, seen?.w ?? Infinity), Math.min(f.height, seen?.h ?? Infinity)).radius;
  const radius = g.sizedFor === key && (there || (ring >= 3 && ring <= 0.5 * Math.min(seen.w, seen.h) / seen.mpp)) ? g.radius
    // (Not smaller than the finer heights can hold, D8017.)
    : Math.min(whole.radius, Math.max(inView, niceStep(0.3 * (f.ground?.cell ?? 0) || 1)));
  const own = g.strengthFor === key && g.strengthAt === radius && (g.strengthOf ?? '') === heightOf(g), fits = groundFits(g);
  const fitted = niceStep((fits ? OWN_HEIGHT[g.brush] ?? 0.7 : 0.7) * (fits ? whole.exact : whole.strength) * Math.pow(Math.min(1, radius / whole.radius), 0.75));
  return { radius, strength: own ? g.strength : !fits && radius >= whole.radius ? whole.strength : fitted, key, own };
}
