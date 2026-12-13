// How a star map's borders are shaped. These settings belong to one territory layer of a star map and
// are stored with it (layer.style, under "borders"). Who holds which star is not here: that is history
// (claim effects, see temporal-engine/engine.ts). Everything here is a rule for turning held stars
// into shapes, and applies on every date unless it carries dates of its own.
import type { LayerRow, EntityRow, EventRow } from '../world-model/schema.ts';
import { type Instant, compare, fromStore } from '../core-time/index.ts';

/** The five numbers that shape a power's border. */
export interface PowerShape {
  /** How far control extends round a held star, in light-years. */
  reach: number;
  /** 0: the border hugs each star; 1: one calm outline with every hollow filled. */
  roundness: number;
  /** 0: stars join only where their reaches touch; 1: nearby clusters join readily. */
  bridging: number;
  /** Which side wins where two powers' reaches overlap (1 is even). */
  strength: number;
  /** Detached scraps and enclosed pockets smaller than this many square light-years are tidied away (0 keeps all). */
  tidy: number;
}

/** What one power sets for itself; anything left out follows the map's values. */
export interface PowerBorder extends Partial<PowerShape> {
  /** Sphere of influence: how far beyond its border its soft control is drawn, in light-years (0: none). */
  sphere?: number;
  /** Known space: how far beyond its stars it has charted, in light-years (0: not set). */
  known?: number;
  /** Its territory is not drawn (its stars stay held). */
  hidden?: boolean;
  /** What it holds cannot be changed until it is unlocked. */
  locked?: boolean;
}

/** One star's own values, where they differ from its holder's. */
export interface StarBorder { reach?: number; strength?: number }

/** What two neighbouring powers have agreed: an empty strip between them, shown as a neutral zone or not. */
export interface PairBorder { gap?: number; neutral?: boolean; name?: string }

/** A stored date (day, millisecond of the day) or null for "no limit". */
export type StoredInstant = [number, number] | null;
export interface Dated { from?: StoredInstant; until?: StoredInstant }

/** An invisible point in empty space that pulls a border out towards it, or pushes it away. */
export interface Handle extends Dated {
  id: string; x: number; y: number;
  /** The power it acts on. A push handle with no power pushes every border away. */
  power: string | null;
  kind: 'pull' | 'push';
  /** How far its effect extends, in light-years. */
  radius: number;
}

/** A line drawn on the map that powers may not cross. */
export interface TreatyLine extends Dated {
  id: string; name: string;
  /** The line's points in light-years on the map. */
  points: Array<[number, number]>;
  /** The powers it binds: every power, or only those listed. */
  powers: 'all' | string[];
}

/** Several powers shown as one bloc, with one outline round all of them. */
export interface Alliance extends Dated { id: string; name: string; color: string; members: string[] }

/**
 * How a change of border looks while it happens. Flow: the border slides from its old shape to the new.
 * Bloom: the new territory swells outward from the stars that changed hands. Front: a bright line
 * sweeps across, with hatching behind it. Fade: the old picture dissolves into the new. Cut: at once.
 */
export type ChangeStyle = 'flow' | 'bloom' | 'front' | 'fade' | 'cut';
export const CHANGE_STYLES: ChangeStyle[] = ['flow', 'bloom', 'front', 'fade', 'cut'];
export type ChangeEase = 'smooth' | 'linear' | 'in' | 'out';
export const CHANGE_EASES: ChangeEase[] = ['smooth', 'linear', 'in', 'out'];
export interface ChangeLook {
  style: ChangeStyle;
  /** How long the change takes to show, in days of the story, ending on the date of the change itself. */
  days: number;
  ease: ChangeEase;
}
/** What one event sets for its own changes; anything left out follows the map. `heading` is the way a front sweeps (radians, 0 = towards +x). */
export interface EventChangeLook extends Partial<ChangeLook> { heading?: number }
export const DEFAULT_CHANGE: ChangeLook = { style: 'flow', days: 365, ease: 'smooth' };
export const MAX_CHANGE_DAYS = 365250;

export interface BorderSettings {
  /** Borders are worked out from held stars. Off: only areas drawn by hand show. */
  on: boolean;
  /** How a change of border looks unless its event says otherwise. */
  change: ChangeLook;
  /** The values every power starts from. */
  defaults: PowerShape;
  /** How much further ordinary, major and capital stars reach (multipliers of the power's reach). */
  rankReach: [number, number, number];
  /** The empty strip left between any two neighbours, in light-years, unless the pair sets its own. */
  gap: number;
  /** A ring in the holder's colour round every held star. */
  rings: boolean;
  /** Names written on territories. */
  names: boolean;
  powers: Record<string, PowerBorder>;
  stars: Record<string, StarBorder>;
  /** Keyed by pairKey(a, b). */
  pairs: Record<string, PairBorder>;
  handles: Handle[];
  lines: TreatyLine[];
  alliances: Alliance[];
  /** Whose known space dims the stars beyond it: nobody (null), every power ('all'), or one power's id. */
  known: string | null;
}

export const DEFAULT_SHAPE: PowerShape = { reach: 4, roundness: 0.4, bridging: 0.5, strength: 1, tidy: 3 };

export const LIMITS = {
  reach: [0.2, 60], roundness: [0, 1], bridging: [0, 1], strength: [0.2, 5], tidy: [0, 200],
  sphere: [0, 60], known: [0, 200], gap: [0, 30], radius: [0.3, 60], rankReach: [0.2, 5],
} as const;

export function clampTo(key: keyof typeof LIMITS, v: number): number {
  const [lo, hi] = LIMITS[key];
  return Math.max(lo, Math.min(hi, v));
}

export const DEFAULT_BORDERS: BorderSettings = {
  on: true, change: DEFAULT_CHANGE, defaults: DEFAULT_SHAPE, rankReach: [1, 1.2, 1.5], gap: 0, rings: true, names: true,
  powers: {}, stars: {}, pairs: {}, handles: [], lines: [], alliances: [], known: null,
};

/** The key two powers' agreement is stored under (the same whichever way round they are given). */
export function pairKey(a: string, b: string): string {
  return a <= b ? `${a}|${b}` : `${b}|${a}`;
}

const num = (v: unknown, key: keyof typeof LIMITS, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? clampTo(key, v) : fallback);
const optNum = (v: unknown, key: keyof typeof LIMITS): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? clampTo(key, v) : undefined);
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const stored = (v: unknown): StoredInstant => (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number' ? [v[0], v[1]] : null);
const record = (v: unknown): Record<string, Record<string, unknown>> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, Record<string, unknown>> : {});

function shape(v: Record<string, unknown>): Partial<PowerShape> {
  const out: Partial<PowerShape> = {};
  for (const k of ['reach', 'roundness', 'bridging', 'strength', 'tidy'] as const) { const n = optNum(v[k], k); if (n !== undefined) out[k] = n; }
  return out;
}

/** Read a stored change look: only what is there and makes sense. */
export function parseChangeLook(raw: unknown): EventChangeLook {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: EventChangeLook = {};
  if (CHANGE_STYLES.includes(v.style as ChangeStyle)) out.style = v.style as ChangeStyle;
  if (typeof v.days === 'number' && Number.isFinite(v.days) && v.days >= 0) out.days = Math.min(MAX_CHANGE_DAYS, v.days);
  if (CHANGE_EASES.includes(v.ease as ChangeEase)) out.ease = v.ease as ChangeEase;
  if (typeof v.heading === 'number' && Number.isFinite(v.heading)) out.heading = v.heading;
  return out;
}

/** What an event sets for how its own border changes look (kept with the event, under "change"). */
export function eventChangeLook(ev: Pick<EventRow, 'presentation'> | null | undefined): EventChangeLook {
  if (!ev || !ev.presentation || ev.presentation === '{}') return {};
  try { return parseChangeLook((JSON.parse(ev.presentation) as Record<string, unknown> | null)?.change); } catch { return {}; }
}

/** A complete look: what `own` sets, and `base` for the rest. */
export function lookWith(base: ChangeLook, own: EventChangeLook): ChangeLook {
  return { style: own.style ?? base.style, days: own.days ?? base.days, ease: own.ease ?? base.ease };
}

/** How far along a change is shown at a raw fraction of its time (0 to 1). */
export function easeChange(ease: ChangeEase, f: number): number {
  const x = f <= 0 ? 0 : f >= 1 ? 1 : f;
  if (ease === 'linear') return x;
  if (ease === 'in') return x * x;
  if (ease === 'out') return 1 - (1 - x) * (1 - x);
  return x * x * (3 - 2 * x);
}

/** Read stored border settings: defaults filled in, anything damaged or out of range put right. */
export function parseBorders(raw: unknown): BorderSettings {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = record(b.defaults) as Record<string, unknown>;
  const rr = Array.isArray(b.rankReach) ? b.rankReach : [];
  const out: BorderSettings = {
    on: b.on !== false,
    change: lookWith(DEFAULT_CHANGE, parseChangeLook(b.change)),
    defaults: { ...DEFAULT_SHAPE, ...shape(d) },
    rankReach: [0, 1, 2].map((i) => num(rr[i], 'rankReach', DEFAULT_BORDERS.rankReach[i])) as [number, number, number],
    gap: num(b.gap, 'gap', 0), rings: b.rings !== false, names: b.names !== false,
    powers: {}, stars: {}, pairs: {}, handles: [], lines: [], alliances: [],
    known: text(b.known) ? b.known : null,
  };
  for (const [id, v] of Object.entries(record(b.powers))) {
    if (!v || typeof v !== 'object') continue;
    const p: PowerBorder = shape(v);
    const sphere = optNum(v.sphere, 'sphere'), known = optNum(v.known, 'known');
    if (sphere) p.sphere = sphere;
    if (known) p.known = known;
    if (v.hidden === true) p.hidden = true;
    if (v.locked === true) p.locked = true;
    if (Object.keys(p).length) out.powers[id] = p;
  }
  for (const [id, v] of Object.entries(record(b.stars))) {
    if (!v || typeof v !== 'object') continue;
    const s: StarBorder = {};
    const reach = optNum(v.reach, 'reach'), strength = optNum(v.strength, 'strength');
    if (reach !== undefined) s.reach = reach;
    if (strength !== undefined) s.strength = strength;
    if (Object.keys(s).length) out.stars[id] = s;
  }
  for (const [id, v] of Object.entries(record(b.pairs))) {
    if (!v || typeof v !== 'object' || !id.includes('|')) continue;
    const p: PairBorder = {};
    const gap = optNum(v.gap, 'gap');
    if (gap !== undefined) p.gap = gap;
    if (v.neutral === true) p.neutral = true;
    if (text(v.name)) p.name = v.name;
    if (Object.keys(p).length) out.pairs[id] = p;
  }
  for (const h of Array.isArray(b.handles) ? b.handles as Array<Record<string, unknown>> : []) {
    if (!h || !text(h.id) || typeof h.x !== 'number' || typeof h.y !== 'number' || !Number.isFinite(h.x) || !Number.isFinite(h.y)) continue;
    out.handles.push({ id: h.id, x: h.x, y: h.y, power: text(h.power) ? h.power : null, kind: h.kind === 'push' ? 'push' : 'pull', radius: num(h.radius, 'radius', 3), from: stored(h.from), until: stored(h.until) });
  }
  for (const l of Array.isArray(b.lines) ? b.lines as Array<Record<string, unknown>> : []) {
    if (!l || !text(l.id) || !Array.isArray(l.points)) continue;
    const points = (l.points as unknown[]).filter((p): p is [number, number] => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [p[0], p[1]] as [number, number]);
    if (points.length < 2) continue;
    out.lines.push({ id: l.id, name: text(l.name) ? l.name : 'Treaty line', points, powers: Array.isArray(l.powers) ? (l.powers as unknown[]).filter(text) : 'all', from: stored(l.from), until: stored(l.until) });
  }
  for (const a of Array.isArray(b.alliances) ? b.alliances as Array<Record<string, unknown>> : []) {
    if (!a || !text(a.id)) continue;
    out.alliances.push({ id: a.id, name: text(a.name) ? a.name : 'Alliance', color: text(a.color) ? a.color : '#e8e2d0', members: Array.isArray(a.members) ? [...new Set((a.members as unknown[]).filter(text))] : [], from: stored(a.from), until: stored(a.until) });
  }
  return out;
}

/** The border settings of a layer (the defaults when it has none stored). */
export function borderSettings(layer: Pick<LayerRow, 'style'> | null | undefined): BorderSettings {
  if (!layer) return parseBorders(null);
  let style: Record<string, unknown> = {};
  try { style = (JSON.parse(layer.style) as Record<string, unknown> | null) ?? {}; } catch { /* damaged: defaults */ }
  return parseBorders(style.borders);
}

/** A layer's style text with these border settings stored in it (everything else in the style is kept). */
export function styleWithBorders(layer: Pick<LayerRow, 'style'>, borders: BorderSettings): string {
  let style: Record<string, unknown> = {};
  try { style = (JSON.parse(layer.style) as Record<string, unknown> | null) ?? {}; } catch { /* damaged: start again */ }
  return JSON.stringify({ ...style, borders });
}

/** A power's shape values with the map's values filled in for anything it does not set itself. */
export function shapeOf(b: BorderSettings, powerId: string): PowerShape {
  const p = b.powers[powerId];
  return {
    reach: p?.reach ?? b.defaults.reach, roundness: p?.roundness ?? b.defaults.roundness, bridging: p?.bridging ?? b.defaults.bridging,
    strength: p?.strength ?? b.defaults.strength, tidy: p?.tidy ?? b.defaults.tidy,
  };
}

/** The empty strip two powers keep between them, in light-years. */
export function gapBetween(b: BorderSettings, a: string, c: string): number {
  return b.pairs[pairKey(a, c)]?.gap ?? b.gap;
}

/** Whether something with optional dates is in force at an instant. */
export function inForce(d: Dated, t: Instant): boolean {
  if (d.from && compare(t, fromStore(d.from[0], d.from[1])) < 0) return false;
  if (d.until && compare(t, fromStore(d.until[0], d.until[1])) >= 0) return false;
  return true;
}

/** Entities that can hold stars and territory: countries and factions. */
export function isPower(e: Pick<EntityRow, 'type_id'> | null | undefined): boolean {
  return !!e && (e.type_id === 'polity' || e.type_id === 'faction');
}

/** The type of an area nobody may hold: a neutral zone or keep-clear area drawn by hand. */
export const ZONE_TYPE = 'zone';
export function isZone(e: Pick<EntityRow, 'type_id'> | null | undefined): boolean {
  return !!e && e.type_id === ZONE_TYPE;
}
