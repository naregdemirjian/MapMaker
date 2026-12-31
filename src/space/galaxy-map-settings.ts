// How the borders of a galaxy's 2D map are shaped (D3053): for the whole map, for one power alone, between two neighbours. Kept
// with the map's look (sky-look.ts), and only what was set: a map with nothing set has the borders it always had. Lengths are in
// reaches (how far one held system reaches in this galaxy, scene.ts), so that they fit a galaxy of any size; the controls show
// them in light-years (ui/components/GalaxyMapBorders.tsx).
import { pairKey } from '../star-borders/settings.ts';

/** What shapes a power's border. */
export interface MapShape {
  /** How far each system reaches (1: as a system of this galaxy does). */
  reach: number;
  /** 0: the border hugs each system; 1: one smooth outline, hollows filled. */
  roundness: number;
  /** 0: systems join only where their reaches touch; 1: clusters near each other join. */
  bridging: number;
  /** Which side takes more where two powers reach the same place (1: even). */
  strength: number;
  /** Ground apart from the rest, or a hole in it with a system nobody holds, goes when it is no wider than this (0: all are kept). */
  island: number; hole: number;
}
/** Between two neighbours: how wide the empty strip is; how wide a neutral zone, where they have one. */
export interface MapPair { gap: number; neutral: number }
/** What was set: for all, for a power alone, between two (`pairKey`). */
export interface MapBorders { all?: Partial<MapShape & MapPair>; powers?: Record<string, Partial<MapShape>>; pairs?: Record<string, Partial<MapPair>> }

/** What is so where nothing is set. */
export const SHAPE: Readonly<MapShape> = { reach: 1, roundness: 0.6, bridging: 0.8, strength: 1, island: 0, hole: 0 }, PAIR: Readonly<MapPair> = { gap: 0.15, neutral: 1 };
export type ShapeKey = keyof MapShape; export type PairKey = keyof MapPair;
/** From where to where each goes. */
export const BORDER_LIMITS: Readonly<Record<ShapeKey | PairKey, readonly [number, number]>> = { reach: [0.25, 6], roundness: [0, 1], bridging: [0, 1], strength: [0.2, 5], island: [0, 12], hole: [0, 12], gap: [0, 2], neutral: [0.3, 4] };
const SHAPES = Object.keys(SHAPE) as ShapeKey[], PAIRS = Object.keys(PAIR) as PairKey[];

/** A power's shape as it is: its own value, the map's, or what is so where nothing is set. */
export function shapeOf(b: MapBorders | null | undefined, power?: string): MapShape {
  const own = power === undefined ? undefined : b?.powers?.[power], out = { ...SHAPE }; for (const k of SHAPES) out[k] = own?.[k] ?? b?.all?.[k] ?? SHAPE[k]; return out;
}
/** What is between two neighbours, the same. */
export function pairOf(b: MapBorders | null | undefined, one?: string, other?: string): MapPair {
  const own = one === undefined || other === undefined ? undefined : b?.pairs?.[pairKey(one, other)], out = { ...PAIR }; for (const k of PAIRS) out[k] = own?.[k] ?? b?.all?.[k] ?? PAIR[k]; return out;
}

/** The settings with one thing set (undefined: as the map, or as at first), and nothing kept that is not set. `of`: a power, or two as `pairKey` has them; none: the whole map. */
export function withBorder(b: MapBorders | null | undefined, key: ShapeKey | PairKey, value: number | undefined, of?: string): MapBorders {
  const put = <T extends object>(o: T | undefined): T => ({ ...o, [key]: value }) as T, pair = (PAIRS as string[]).includes(key);
  return mapBordersOf(of === undefined ? { ...b, all: put(b?.all) } : pair ? { ...b, pairs: { ...b?.pairs, [of]: put(b?.pairs?.[of]) } } : { ...b, powers: { ...b?.powers, [of]: put(b?.powers?.[of]) } }) ?? {};
}
/** Whether nothing is set. */
export const unset = (b: MapBorders | null | undefined): boolean => !b || !(b.all || b.powers || b.pairs);

/** The settings as kept, made whole: what is not a number goes, what is out of bounds is brought in; nothing set: undefined. */
export function mapBordersOf(o: unknown): MapBorders | undefined {
  const table = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {}), x = table(o);
  const read = (v: unknown, keys: readonly string[]): Record<string, number> | undefined => {
    const from = table(v), out: Record<string, number> = {}; for (const k of keys) { const n = from[k], [lo, hi] = BORDER_LIMITS[k as ShapeKey]; if (typeof n === 'number' && Number.isFinite(n)) out[k] = Math.min(hi, Math.max(lo, n)); } return Object.keys(out).length ? out : undefined;
  };
  const each = (v: unknown, keys: readonly string[]): Record<string, Record<string, number>> | undefined => { const out: Record<string, Record<string, number>> = {}; for (const [id, q] of Object.entries(table(v))) { const r = read(q, keys); if (r) out[id] = r; } return Object.keys(out).length ? out : undefined; };
  const all = read(x.all, [...SHAPES, ...PAIRS]), powers = each(x.powers, SHAPES), pairs = each(x.pairs, PAIRS);
  return all || powers || pairs ? { ...(all ? { all } : {}), ...(powers ? { powers } : {}), ...(pairs ? { pairs } : {}) } : undefined;
}
/** The settings without the powers that are no more (null: they had none of them). */
export function withoutPowers(b: MapBorders | null | undefined, gone: ReadonlySet<string>): MapBorders | null {
  const powers = Object.entries(b?.powers ?? {}).filter(([id]) => !gone.has(id)), pairs = Object.entries(b?.pairs ?? {}).filter(([k]) => !k.split('|').some((id) => gone.has(id)));
  if (powers.length === Object.keys(b?.powers ?? {}).length && pairs.length === Object.keys(b?.pairs ?? {}).length) return null;
  return mapBordersOf({ all: b?.all, powers: Object.fromEntries(powers), pairs: Object.fromEntries(pairs) }) ?? {};
}
