// The look of one star map: a theme, what the map changes on top of it, and what single kinds, groups
// and items change on top of that. The most specific value always wins:
//
//   theme  <  the map's own changes  <  a kind of star (major, capital)  <  a group of stars  <  one star
//   theme  <  the map's own changes  <  one power
//   theme  <  the map's own changes  <  a kind of route (trade, patrol…)  <  one route
//   theme  <  the map's own changes  <  one place;  and the same for one region
//
// It is stored whole in the map's settings (map_space.settings.look), so it travels with the project
// file, is saved with every other change and can be undone like one.
import type { MapSpaceRow } from '../world-model/schema.ts';
import { FIELD, THEME_FIELDS, STAR_FIELDS, POWER_FIELDS, ROUTE_FIELDS, PLACE_FIELDS, REGION_FIELDS, ITEM_DEFAULTS, DRAWINGS, cleanValues, cleanValue, type DrawingPart, type LookValue, type LookValues, type LookField } from './fields.ts';
import { THEMES, THEME_BY_ID, DEFAULT_THEME, NEW_MAP_THEME, STAR_KINDS, themeProblem, derivedValues, routeKindsFor, type Theme, type StarKind } from './themes.ts';
import { mix, isHex } from './colour.ts';
import { SPACE_ITEM_DEFAULTS } from './space-fields.ts';
import { isStarMap } from '../world-model/star-map.ts';

export interface MapLook {
  /** The id of the theme in use (a shipped theme, or one of the project's own). */
  theme: string;
  /** What this map changes on top of its theme. */
  set: LookValues;
  kinds: Record<StarKind, LookValues>;
  /** By star group id, star id and power (entity) id. */
  groups: Record<string, LookValues>;
  stars: Record<string, LookValues>;
  powers: Record<string, LookValues>;
  /** By route type id (a kind of route), route id, place id and region id. */
  routeKinds: Record<string, LookValues>;
  routes: Record<string, LookValues>;
  places: Record<string, LookValues>;
  regions: Record<string, LookValues>;
  /** Themes made in this project (kept with the map they were made on; every star map of the project can use them). */
  themes: Theme[];
}

export const EMPTY_LOOK: MapLook = { theme: DEFAULT_THEME, set: {}, kinds: { major: {}, capital: {} }, groups: {}, stars: {}, powers: {}, routeKinds: {}, routes: {}, places: {}, regions: {}, themes: [] };

const STAR_BY_KEY = new Map(STAR_FIELDS.map((f) => [f.key, f]));
const POWER_BY_KEY = new Map(POWER_FIELDS.map((f) => [f.key, f]));
const KIND_BY_KEY = new Map(STAR_FIELDS.filter((f) => !f.itemOnly).map((f) => [f.key, f]));
const THEME_BY_KEY = new Map(THEME_FIELDS.map((f) => [f.key, f]));
const ROUTE_BY_KEY = new Map(ROUTE_FIELDS.map((f) => [f.key, f]));
const ROUTE_KIND_BY_KEY = new Map(ROUTE_FIELDS.filter((f) => !f.itemOnly).map((f) => [f.key, f]));
const PLACE_BY_KEY = new Map(PLACE_FIELDS.map((f) => [f.key, f]));
const REGION_BY_KEY = new Map(REGION_FIELDS.map((f) => [f.key, f]));

function record(raw: unknown, allowed: Map<string, LookField>): Record<string, LookValues> {
  const out: Record<string, LookValues> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    const c = cleanValues(v, allowed);
    if (id && Object.keys(c).length) out[id] = c;
  }
  return out;
}

/** A theme read from stored or imported data: complete (anything missing or unusable is filled from the default theme), or null when it is not a theme at all. */
export function cleanTheme(raw: unknown): Theme | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.name !== 'string' || !r.name.trim() || !r.values || typeof r.values !== 'object') return null;
  const base = THEME_BY_ID.get(DEFAULT_THEME)!;
  const kinds = (r.kinds ?? {}) as Record<string, unknown>;
  const own = cleanValues(r.values, THEME_BY_KEY);
  // A theme made before some settings existed gets them worked out from its own colours, not the default theme's.
  const values = { ...base.values, ...derivedValues({ ...base.values, ...own }), ...own };
  const routeKinds = r.routeKinds && typeof r.routeKinds === 'object' ? record(r.routeKinds, ROUTE_KIND_BY_KEY) : routeKindsFor(values);
  return {
    id: typeof r.id === 'string' && r.id ? r.id : '',
    name: r.name.trim().slice(0, 60),
    note: typeof r.note === 'string' ? r.note.slice(0, 200) : '',
    values,
    kinds: { major: cleanValues(kinds.major, KIND_BY_KEY), capital: cleanValues(kinds.capital, KIND_BY_KEY) },
    routeKinds,
    palette: typeof r.palette === 'string' ? r.palette : undefined,
    builtin: false,
  };
}

/** A stored look made whole: unknown settings and unusable values are dropped, never passed on. */
export function parseLook(raw: unknown): MapLook {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...EMPTY_LOOK, kinds: { major: {}, capital: {} } };
  const r = raw as Record<string, unknown>;
  const kinds = (r.kinds ?? {}) as Record<string, unknown>;
  const themes: Theme[] = [];
  if (Array.isArray(r.themes)) for (const t of r.themes) {
    const c = cleanTheme(t);
    if (c && c.id && !THEME_BY_ID.has(c.id) && !themes.some((x) => x.id === c.id)) themes.push(c);
  }
  return {
    theme: typeof r.theme === 'string' && r.theme ? r.theme : DEFAULT_THEME,
    set: cleanValues(r.set, THEME_BY_KEY),
    kinds: { major: cleanValues(kinds.major, KIND_BY_KEY), capital: cleanValues(kinds.capital, KIND_BY_KEY) },
    groups: record(r.groups, KIND_BY_KEY),
    stars: record(r.stars, STAR_BY_KEY),
    powers: record(r.powers, POWER_BY_KEY),
    routeKinds: record(r.routeKinds, ROUTE_KIND_BY_KEY),
    routes: record(r.routes, ROUTE_BY_KEY),
    places: record(r.places, PLACE_BY_KEY),
    regions: record(r.regions, REGION_BY_KEY),
    themes,
  };
}

const lookCache = new Map<string, MapLook>();

/** The look stored with a star map (the default theme, unchanged, when it has none). */
export function mapLook(space: Pick<MapSpaceRow, 'settings'> | null | undefined): MapLook {
  if (!space) return EMPTY_LOOK;
  // Kept by the text of the settings, so a map that has not changed gives the very same look again (and the work kept with it).
  const hit = lookCache.get(space.settings);
  if (hit) return hit;
  let raw: unknown = null;
  try { raw = (JSON.parse(space.settings) as { look?: unknown } | null)?.look ?? null; } catch { raw = null; }
  const look = raw ? parseLook(raw) : EMPTY_LOOK;
  if (lookCache.size > 24) lookCache.delete(lookCache.keys().next().value!);
  lookCache.set(space.settings, look);
  return look;
}

const libraries = new WeakMap<object, { revision: number; themes: Theme[] }>();

/** The themes made in a project: those kept with any of its star maps. */
export function themeLibrary(world: { revision: number; all(table: 'map_space'): Array<Pick<MapSpaceRow, 'kind' | 'unit' | 'settings'>> }): Theme[] {
  const hit = libraries.get(world);
  if (hit && hit.revision === world.revision) return hit.themes;
  const themes: Theme[] = [];
  for (const space of world.all('map_space')) {
    if (!isStarMap(space)) continue;
    for (const t of mapLook(space).themes) if (!themes.some((x) => x.id === t.id)) themes.push(t);
  }
  libraries.set(world, { revision: world.revision, themes });
  return themes;
}

/** The themes a map can use: the shipped ones, then the project's own (`library`: those of every star map of the project). */
export function themeList(library: Theme[] = []): Theme[] {
  const out = [...THEMES];
  for (const t of library) if (t.id && !out.some((x) => x.id === t.id)) out.push(t);
  return out;
}

/**
 * (D6004) The themes as the gallery lists them: the templates first, then the ten under "Classic looks", then the
 * project's own. While no template is shipped it is one list without headings, as it always was.
 */
export function galleryGroups(themes: Theme[]): Array<{ id: 'all' | 'template' | 'classic' | 'own'; title: string; themes: Theme[] }> {
  const templates = themes.filter((t) => t.builtin && t.family === 'template');
  if (!templates.length) return [{ id: 'all', title: '', themes }];
  const own = themes.filter((t) => !t.builtin);
  return [
    { id: 'template' as const, title: 'Templates', themes: templates },
    { id: 'classic' as const, title: 'Classic looks', themes: themes.filter((t) => t.builtin && t.family !== 'template') },
    { id: 'own' as const, title: 'Your themes', themes: own },
  ].filter((g) => g.themes.length);
}

/** (D6004) The look written into a new star map: none while it starts in the theme that "no look" means, else that theme's name. */
export function newMapLook(theme: string = NEW_MAP_THEME): Record<string, unknown> | undefined {
  return storedLook(withTheme({ ...EMPTY_LOOK, kinds: { major: {}, capital: {} } }, theme));
}

export function findTheme(id: string, look: MapLook | null, library: Theme[] = []): Theme {
  return THEME_BY_ID.get(id) ?? look?.themes.find((t) => t.id === id) ?? library.find((t) => t.id === id) ?? THEME_BY_ID.get(DEFAULT_THEME)!;
}

/** Where a level of the look is: the whole map, a kind of star, a group, one star, one power, a kind of route, one route, one place or one region. */
export type LookScope =
  | { level: 'map' }
  | { level: 'kind'; kind: StarKind }
  | { level: 'group'; id: string }
  | { level: 'star'; id: string }
  | { level: 'power'; id: string }
  | { level: 'routeKind'; id: string }
  | { level: 'route'; id: string }
  | { level: 'place'; id: string }
  | { level: 'region'; id: string };

export function scopeKey(s: LookScope): string {
  return s.level === 'map' ? 'map' : s.level === 'kind' ? `kind:${s.kind}` : `${s.level}:${s.id}`;
}

/** The settings that can be changed at a level. */
export function scopeFields(s: LookScope): LookField[] {
  if (s.level === 'map') return THEME_FIELDS;
  if (s.level === 'kind' || s.level === 'group') return STAR_FIELDS.filter((f) => !f.itemOnly);
  if (s.level === 'routeKind') return ROUTE_FIELDS.filter((f) => !f.itemOnly);
  if (s.level === 'route') return ROUTE_FIELDS;
  if (s.level === 'place') return PLACE_FIELDS;
  if (s.level === 'region') return REGION_FIELDS;
  return s.level === 'star' ? STAR_FIELDS : POWER_FIELDS;
}

/** The part of a look that holds the single items (or kinds) of a level, by id. */
type ItemPart = 'groups' | 'stars' | 'powers' | 'routeKinds' | 'routes' | 'places' | 'regions';
const PART: Record<Exclude<LookScope['level'], 'map' | 'kind'>, ItemPart> = {
  group: 'groups', star: 'stars', power: 'powers', routeKind: 'routeKinds', route: 'routes', place: 'places', region: 'regions',
};
const ITEM_PARTS: ItemPart[] = ['groups', 'stars', 'powers', 'routeKinds', 'routes', 'places', 'regions'];

function bag(look: MapLook, s: LookScope): LookValues {
  if (s.level === 'map') return look.set;
  if (s.level === 'kind') return look.kinds[s.kind];
  return look[PART[s.level]][s.id] ?? {};
}

/** What a level itself sets (not what it inherits). */
export function ownValues(look: MapLook, s: LookScope): LookValues {
  return bag(look, s);
}

function withBag(look: MapLook, s: LookScope, values: LookValues): MapLook {
  const put = (rec: Record<string, LookValues>, id: string): Record<string, LookValues> => {
    const next = { ...rec };
    if (Object.keys(values).length) next[id] = values; else delete next[id];
    return next;
  };
  if (s.level === 'map') return { ...look, set: values };
  if (s.level === 'kind') return { ...look, kinds: { ...look.kinds, [s.kind]: values } };
  const part = PART[s.level];
  return { ...look, [part]: put(look[part], s.id) };
}

/**
 * The look with settings changed at one level. A value of undefined takes the level's own value away,
 * so that the level below shows through again. Throws when a setting cannot be changed at that level.
 */
export function withValues(look: MapLook, s: LookScope, patch: Record<string, LookValue | undefined>): MapLook {
  const allowed = new Map(scopeFields(s).map((f) => [f.key, f]));
  const next = { ...bag(look, s) };
  for (const [key, v] of Object.entries(patch)) {
    const f = allowed.get(key);
    if (!f) throw new Error(FIELD.has(key) ? `"${FIELD.get(key)!.label}" cannot be set here.` : `There is no setting called ${key}.`);
    if (v === undefined) { delete next[key]; continue; }
    const c = cleanValue(f, v);
    if (c === undefined) throw new Error(`"${f.label}" cannot be ${JSON.stringify(v)}.`);
    next[key] = c;
  }
  return withBag(look, s, next);
}

/** Everything a level sets itself, taken away. */
export function withoutScope(look: MapLook, s: LookScope): MapLook {
  return withBag(look, s, {});
}

/**
 * The look after choosing a theme: the map's own changes to the old theme go (they were changes to
 * that theme); what was set for kinds, groups and single items stays.
 */
export function withTheme(look: MapLook, themeId: string): MapLook {
  return { ...look, theme: themeId, set: {} };
}

/** The complete values of a look as it stands, as a theme of its own. */
export function asTheme(look: MapLook, library: Theme[], id: string, name: string, note = ''): Theme {
  const base = findTheme(look.theme, look, library);
  return {
    id, name: name.trim().slice(0, 60), note,
    values: { ...base.values, ...look.set },
    kinds: { major: { ...base.kinds.major, ...look.kinds.major }, capital: { ...base.kinds.capital, ...look.kinds.capital } },
    routeKinds: Object.fromEntries([...new Set([...Object.keys(base.routeKinds), ...Object.keys(look.routeKinds)])].map((k) => [k, { ...base.routeKinds[k], ...look.routeKinds[k] }])),
    palette: base.palette, builtin: false,
  };
}

/** What is written to the map's settings: nothing at all for an untouched look, and no empty parts. */
export function storedLook(look: MapLook): Record<string, unknown> | undefined {
  const out: Record<string, unknown> = {};
  if (look.theme !== DEFAULT_THEME) out.theme = look.theme;
  if (Object.keys(look.set).length) out.set = look.set;
  const kinds: Record<string, LookValues> = {};
  for (const k of STAR_KINDS) if (Object.keys(look.kinds[k]).length) kinds[k] = look.kinds[k];
  if (Object.keys(kinds).length) out.kinds = kinds;
  for (const part of ITEM_PARTS) if (Object.keys(look[part]).length) out[part] = look[part];
  if (look.themes.length) out.themes = look.themes.map((t) => ({ id: t.id, name: t.name, note: t.note, values: t.values, kinds: t.kinds, routeKinds: t.routeKinds, palette: t.palette }));
  return Object.keys(out).length ? out : undefined;
}

// ---- Theme files

export const THEME_FILE_KIND = 'star-map-theme';
export const THEME_FILE_EXTENSION = 'mapmaker-theme';

/** A theme as the text of a theme file, to hand to another project or another person. */
export function themeFileText(t: Theme): string {
  return JSON.stringify({ app: 'Map Maker', kind: THEME_FILE_KIND, version: 1, name: t.name, note: t.note, palette: t.palette, values: t.values, kinds: t.kinds, routeKinds: t.routeKinds }, null, 2);
}

/** A theme read from the text of a theme file (its id is left empty, to be given by whoever keeps it). Throws, in plain words, when the text is not a theme file. */
export function readThemeFile(text: string): Theme {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('That file is not a theme file: it could not be read.'); }
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || r.kind !== THEME_FILE_KIND) throw new Error('That file is not a star-map theme file.');
  if (typeof r.version === 'number' && r.version > 1) throw new Error('That theme file was made by a newer version of Map Maker. Update the software to use it.');
  const t = cleanTheme({ ...r, id: '' });
  if (!t) throw new Error('That theme file is damaged: it holds no settings.');
  const problem = themeProblem(t);
  if (problem) throw new Error(`That theme file is damaged (${problem}).`);
  return t;
}

// ---- The look as it is drawn

/** What is drawn for one star, with everything above it settled. */
export interface StarLook {
  symbol: string; scale: number; colour: string; symbolColour: string; glow: number; spikes: string;
  /** (D6012) How strongly it lights the dust of Deep space, against other stars as bright (1: as they do). */
  dustLight: number;
  nameShow: string; nameScale: number; nameColour: string; nameSide: string; dx: number; dy: number;
}

/** What is drawn for one power's territory. */
export interface PowerLook {
  fill: number; glow: number; glowWidth: number; pattern: string; patternStrength: number; patternSize: number;
  line: string; lineWidth: number; lineTone: number; outer: number; outerWidth: number; nameSize: number;
  colour: string; second: boolean; name: string;
  /** (D6009) Flat tints: the deeper band along the inside of the border. */
  band: number; bandWidth: number; bandSoft: number;
}

/** What is drawn for one route, with everything above it settled. */
export interface RouteLook {
  colour: string; width: number; dash: string; glow: number; opacity: number; arrows: string; stops: boolean; arcs: boolean;
  label: string; labelSize: number; traveller: string; travellerColour: string; travellerSize: number; trail: string; travellerName: boolean;
}

/** What is drawn for one place and one region. */
export interface PlaceLook { colour: string; scale: number; name: string }
export interface RegionLook { colour: string; fill: number; clouds: number; name: string }
/** (D6012) One region's own cloud in Deep space: how much of it there is, how ragged, how much it glows and hides, and which lot arranges it. */
export interface RegionCloud { strength: number; ragged: number; glow: number; hides: number; seed: number; /** (D6020) A dust cloud's: how softly it thins out towards its edge. */ soft: number }

export interface ResolveOptions {
  /** Draw with this theme instead of the map's (a shot with its own theme, a picture in the gallery): the map's own changes to its theme are then left out; kinds, groups and single items still apply. */
  theme?: Theme | null;
  /** Values that lie between the theme and the map's own changes (settings kept from before looks existed). */
  under?: LookValues | null;
  /** Values laid over everything the map itself sets (a shot's own settings). Kinds, groups and single items still apply over them. */
  over?: LookValues | null;
  library?: Theme[];
}

let serial = 0;

/** A look with every level combined, ready to draw with. Made once per look and reused (it keeps what it has worked out per star and per power). */
export class Look {
  readonly theme: Theme;
  readonly values: LookValues;
  /** Different for every look that could draw differently (the drawing code keeps its work by it). */
  readonly key: string;
  private readonly source: MapLook;
  private readonly kindValues: Record<StarKind, LookValues>;
  private readonly swapped: boolean;
  private starCache = new Map<string, StarLook>();
  private powerCache = new Map<string, PowerLook>();
  private routeCache = new Map<string, RouteLook>();
  private readonly plainStar: StarLook[];

  constructor(look: MapLook, opts: ResolveOptions = {}) {
    this.source = look;
    const swapped = !!opts.theme;
    this.swapped = swapped;
    this.theme = opts.theme ?? findTheme(look.theme, look, opts.library ?? []);
    this.values = swapped ? { ...this.theme.values, ...(opts.over ?? {}) } : { ...this.theme.values, ...(opts.under ?? {}), ...look.set, ...(opts.over ?? {}) };
    this.kindValues = {
      major: { ...this.theme.kinds.major, ...(swapped ? {} : look.kinds.major) },
      capital: { ...this.theme.kinds.capital, ...(swapped ? {} : look.kinds.capital) },
    };
    this.key = `look${++serial}`;
    this.plainStar = [0, 1, 2].map((rank) => this.starFrom(this.levels(rank, [], '')));
  }

  get(key: string): LookValue { return this.values[key] ?? ITEM_DEFAULTS[key] ?? ''; }
  num(key: string): number { const v = this.values[key]; return typeof v === 'number' ? v : 0; }
  str(key: string): string { const v = this.values[key]; return typeof v === 'string' ? v : ''; }
  on(key: string): boolean { return this.values[key] === true; }
  /**
   * (D6004) Which drawing this look has chosen for a part of the map. Asked where each part's drawing starts
   * (space: `StarMapRenderer.drawSpace`; stars: `drawStars`; territory: `StarBorderPainter`; routes: `drawRoutes`;
   * frame: `drawFrame`). A look that names none draws as the classic looks do.
   */
  kind(part: DrawingPart): string { const v = this.values[`${part}.kind`]; return typeof v === 'string' && v ? v : DRAWINGS[part]; }

  private levels(rank: number, groups: string[], starId: string): LookValues[] {
    const out: LookValues[] = [];
    const kind: StarKind | null = rank === 2 ? 'capital' : rank === 1 ? 'major' : null;
    if (kind && Object.keys(this.kindValues[kind]).length) out.push(this.kindValues[kind]);
    for (const g of groups) { const v = this.source.groups[g]; if (v) out.push(v); }
    const own = starId ? this.source.stars[starId] : undefined;
    if (own) out.push(own);
    return out;
  }

  private starFrom(levels: LookValues[]): StarLook {
    const get = (key: string): LookValue => {
      for (let i = levels.length - 1; i >= 0; i--) { const v = levels[i][key]; if (v !== undefined) return v; }
      return this.values[key] ?? ITEM_DEFAULTS[key] ?? '';
    };
    return {
      symbol: get('star.symbol') as string, scale: get('star.scale') as number, colour: get('star.colour') as string, symbolColour: get('star.symbolColour') as string,
      glow: get('star.glow') as number, spikes: get('star.spikes') as string, dustLight: typeof get('star.dustLight') === 'number' ? get('star.dustLight') as number : 1,
      nameShow: get('name.show') as string, nameScale: get('name.scale') as number, nameColour: get('name.colour') as string, nameSide: get('name.side') as string,
      dx: get('name.dx') as number, dy: get('name.dy') as number,
    };
  }

  /** How one star is drawn. `groups`: the ids of the groups it belongs to, in the order the groups are listed (a later group wins over an earlier one). */
  star(id: string, rank: number, groups: string[]): StarLook {
    const touched = this.source.stars[id] || groups.some((g) => this.source.groups[g]);
    if (!touched) return this.plainStar[rank === 2 ? 2 : rank === 1 ? 1 : 0];
    // Kept by the star, its rank and its groups: a star that changes rank or group is worked out afresh.
    const ck = `${id}|${rank}|${groups.join(',')}`;
    let hit = this.starCache.get(ck);
    if (!hit) { hit = this.starFrom(this.levels(rank, groups, id)); this.starCache.set(ck, hit); }
    return hit;
  }

  /** How one power's territory is drawn. `own` is the power's own colour. */
  power(id: string, own: string): PowerLook {
    const ck = `${id}|${own}`;
    let hit = this.powerCache.get(ck);
    if (hit) return hit;
    const mine = this.source.powers[id] ?? {};
    const get = (key: string): LookValue => mine[key] ?? this.values[key] ?? ITEM_DEFAULTS[key] ?? '';
    const second = get('power.second') === true;
    let colour = isHex(own) ? own : '#888888';
    const given = get('power.colour') as string;
    if (given) colour = given;
    else {
      if (this.str('territory.colours') === 'one') colour = this.str(second ? 'territory.colour2' : 'territory.colour');
      const amount = this.num('territory.tintAmount');
      if (amount > 0) colour = mix(colour, this.str('territory.tint'), amount);
    }
    hit = {
      fill: get('territory.fill') as number, glow: get('territory.glow') as number, glowWidth: get('territory.glowWidth') as number,
      pattern: get('territory.pattern') as string, patternStrength: get('territory.patternStrength') as number, patternSize: get('territory.patternSize') as number,
      line: get('territory.line') as string, lineWidth: get('territory.lineWidth') as number, lineTone: get('territory.lineTone') as number,
      outer: get('territory.outer') as number, outerWidth: get('territory.outerWidth') as number, nameSize: get('territory.nameSize') as number,
      colour, second, name: get('power.name') as string,
      band: get('territory.band') as number, bandWidth: get('territory.bandWidth') as number, bandSoft: get('territory.bandSoft') as number,
    };
    this.powerCache.set(ck, hit);
    return hit;
  }

  /** How one route is drawn: by its kind (its type), then by itself. */
  route(id: string, type: string): RouteLook {
    const ck = `${id}|${type}`;
    let hit = this.routeCache.get(ck);
    if (hit) return hit;
    const levels: LookValues[] = [];
    const themeKind = this.theme.routeKinds?.[type];
    if (themeKind) levels.push(themeKind);
    if (!this.swapped && this.source.routeKinds[type]) levels.push(this.source.routeKinds[type]);
    if (this.source.routes[id]) levels.push(this.source.routes[id]);
    const get = (key: string): LookValue => {
      for (let i = levels.length - 1; i >= 0; i--) { const v = levels[i][key]; if (v !== undefined) return v; }
      return this.values[key] ?? ITEM_DEFAULTS[key] ?? '';
    };
    const colour = get('lanes.colour') as string;
    hit = {
      colour, width: get('lanes.width') as number, dash: get('lanes.dash') as string, glow: get('lanes.glow') as number, opacity: get('lanes.opacity') as number,
      arrows: get('lanes.arrows') as string, stops: get('lanes.stops') === true, arcs: get('lanes.arcs') === true,
      label: get('lanes.label') as string, labelSize: get('lanes.labelSize') as number,
      traveller: get('lanes.traveller') as string, travellerColour: (get('lanes.travellerColour') as string) || colour, travellerSize: get('lanes.travellerSize') as number,
      trail: get('lanes.trail') as string, travellerName: get('lanes.travellerName') === true,
    };
    this.routeCache.set(ck, hit);
    return hit;
  }

  /** How one place is drawn. */
  place(id: string, kind: string): PlaceLook {
    const mine = this.source.places[id] ?? {};
    const colour = (mine['place.colour'] as string) || (kind === 'battle' ? this.str('places.battle') : kind === 'range' ? this.str('range.colour') : kind === 'text' ? this.str('text.colour') : this.str('places.colour'));
    return { colour, scale: typeof mine['place.scale'] === 'number' ? mine['place.scale'] : 1, name: (mine['place.name'] as string) ?? 'auto' };
  }

  /** How one region is drawn. */
  region(id: string, kind: string): RegionLook {
    const mine = this.source.regions[id] ?? {};
    const byKind = this.str(`regions.${kind}`) || this.str('regions.zone');
    return {
      colour: (mine['region.colour'] as string) || byKind,
      fill: typeof mine['region.fill'] === 'number' ? mine['region.fill'] : this.num('regions.fill'),
      clouds: typeof mine['region.clouds'] === 'number' ? mine['region.clouds'] : this.num('regions.clouds'),
      name: (mine['region.name'] as string) ?? 'auto',
    };
  }

  /** (D6012) One region's cloud in Deep space: its own values over the look's (its raggedness follows the map's until it sets one). */
  cloud(id: string): RegionCloud {
    const mine = this.source.regions[id] ?? {};
    const own = (key: string, or: number): number => (typeof mine[key] === 'number' ? mine[key] as number : or);
    return { strength: own('region.strength', 1), ragged: own('region.ragged', this.num('nebula.ragged')), glow: own('region.glow', 1), hides: own('region.hides', 1), seed: Math.round(own('region.seed', 0)), soft: own('region.soft', 1) };
  }

  /** (D6020) A region's own colour, where it was given one ('' where it goes by its kind's): a dust cloud is tinted only by this. */
  regionOwnColour(id: string): string { return (this.source.regions[id]?.['region.colour'] as string) || ''; }

  /** The colour of something that is not a power (a neutral zone, an alliance): its own, tinted like the rest. */
  tinted(own: string): string {
    const amount = this.num('territory.tintAmount');
    return amount > 0 && isHex(own) ? mix(own, this.str('territory.tint'), amount) : own;
  }
}

const resolved = new WeakMap<MapLook, Map<string, Look>>();

/** The drawing form of a look (kept and reused for as long as the look itself is). */
export function resolveLook(look: MapLook, opts: ResolveOptions = {}): Look {
  let m = resolved.get(look);
  if (!m) resolved.set(look, (m = new Map()));
  const key = `${opts.theme ? `t:${opts.theme.id}:${opts.theme.builtin ? '' : JSON.stringify(opts.theme.values).length}` : ''}|${opts.under ? JSON.stringify(opts.under) : ''}|${opts.over && Object.keys(opts.over).length ? JSON.stringify(opts.over) : ''}`;
  let hit = m.get(key);
  if (!hit || (opts.theme && hit.theme !== opts.theme)) { hit = new Look(look, opts); m.set(key, hit); }
  return hit;
}

// ---- For Style mode: what a control shows, and where its value comes from

export type ValueFrom = 'theme' | 'map' | 'kind' | 'group' | 'star' | 'power' | 'routeKind' | 'route' | 'place' | 'region' | 'rule';

export interface ShownValue {
  value: LookValue;
  /** Where the value comes from. */
  from: ValueFrom;
  /** Whether the level being edited sets it itself (and so can hand it back). */
  own: boolean;
}

/**
 * The value a control shows at a level, and where it comes from. `rank` and `groups` describe the
 * star when the level is one star (so that its kind and its groups are taken into account); `type`
 * the route when the level is one route.
 */
export function shownValue(look: MapLook, library: Theme[], s: LookScope, key: string, star?: { rank?: number; groups?: string[]; type?: string }): ShownValue {
  const theme = findTheme(look.theme, look, library);
  const field = FIELD.get(key);
  const mapValue = (k: string): ShownValue => (look.set[k] !== undefined ? { value: look.set[k], from: 'map', own: false } : { value: theme.values[k] ?? ITEM_DEFAULTS[k] ?? SPACE_ITEM_DEFAULTS[k] ?? '', from: theme.values[k] !== undefined ? 'theme' : 'rule', own: false });
  const base = (): ShownValue => (field?.inherit && s.level !== 'map' ? mapValue(field.inherit) : mapValue(key));
  const routeKindOf = (type: string | undefined): ShownValue | null => {
    if (!type) return null;
    if (look.routeKinds[type]?.[key] !== undefined) return { value: look.routeKinds[type][key], from: 'routeKind', own: false };
    if (theme.routeKinds?.[type]?.[key] !== undefined) return { value: theme.routeKinds[type][key], from: 'theme', own: false };
    return null;
  };
  const kindOf = (kind: StarKind | null): ShownValue | null => {
    if (!kind) return null;
    if (look.kinds[kind][key] !== undefined) return { value: look.kinds[kind][key], from: 'kind', own: false };
    if (theme.kinds[kind][key] !== undefined) return { value: theme.kinds[kind][key], from: 'theme', own: false };
    return null;
  };
  const mine = bag(look, s)[key];
  if (mine !== undefined) return { value: mine, from: s.level === 'map' ? 'map' : s.level, own: true };
  if (s.level === 'map') return base();
  if (s.level === 'kind') return kindOf(s.kind) ?? base();
  if (s.level === 'routeKind') return routeKindOf(s.id) ?? base();
  if (s.level === 'route') return routeKindOf(star?.type) ?? base();
  if (s.level === 'group' || s.level === 'power' || s.level === 'place' || s.level === 'region') return base();
  // One star: its groups (the last listed wins), then its kind, then the map.
  const groups = star?.groups ?? [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const v = look.groups[groups[i]]?.[key];
    if (v !== undefined) return { value: v, from: 'group', own: false };
  }
  return kindOf(star?.rank === 2 ? 'capital' : star?.rank === 1 ? 'major' : null) ?? base();
}

export const FROM_WORDS: Record<ValueFrom, string> = {
  theme: 'From the theme', map: 'Changed for this map', kind: 'Set for this kind of star', group: 'Set for a group it belongs to', star: 'Set for this star', power: 'Set for this power',
  routeKind: 'Set for this kind of route', route: 'Set for this route', place: 'Set for this place', region: 'Set for this region', rule: 'By the rule',
};

/** How many settings a level sets itself. */
export function countOwn(look: MapLook, s: LookScope): number {
  return Object.keys(bag(look, s)).length;
}

/** What names an item of a look, by the part of the look it is kept in. */
export type ItemTest = Partial<Record<ItemPart, (id: string) => boolean>>;

/** The look with everything that names an item no longer in the map taken out (after deletions). Parts without a test are kept whole. */
export function prunedLook(look: MapLook, has: ItemTest): MapLook {
  const out = { ...look };
  for (const part of ITEM_PARTS) {
    const ok = has[part];
    if (ok) out[part] = Object.fromEntries(Object.entries(look[part]).filter(([id]) => ok(id)));
  }
  return out;
}

/** How many single items (and kinds) a look sets anything for, part by part (to tell whether pruning changed it). */
export function itemCount(look: MapLook): number {
  return ITEM_PARTS.reduce((n, p) => n + Object.keys(look[p]).length, 0);
}

export { THEMES, DEFAULT_THEME, NEW_MAP_THEME, STAR_KINDS };
export type { Theme, StarKind };
