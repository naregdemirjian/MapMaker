// The Looks page's own commands (D7001): a style changed on one thing or on many at once in one undo step, and a
// border of a country's or a group's own, all round it or along its coasts.
import { run, entityStyle, setLayerBorders, type CommandResult, type EntityStyle } from './commands.ts';
import type { GroupStyle } from './group-looks.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { DEFAULT_BORDER, borderStyleOf, layerBordersOf, pairKey, type BorderStyle, type LayerBorders } from '../render-engine/border-look.ts';
import type { World } from '../world-model/world.ts';

/** Whose looks are changed: one or several countries (cities, characters), or a group. */
export interface Wearers { table: 'entity' | 'entity_group'; ids: string[] }

const nameOf = (world: World, t: Wearers) => (t.ids.length === 1 ? `"${world.get(t.table, t.ids[0])?.name ?? ''}"` : `${t.ids.length} things`);

/** Part of the style of everything given changed alike: `fn` makes the new style from each one's own. One undo step. */
export function changeStyles(world: World, t: Wearers, label: string, fn: (style: EntityStyle & GroupStyle) => EntityStyle & GroupStyle): CommandResult {
  return run(world, `${label} of ${nameOf(world, t)}`, (tx) => {
    for (const id of t.ids) {
      const row = world.get(t.table, id);
      if (!row) continue;
      const next = JSON.stringify(fn({ ...(entityStyle(row) as EntityStyle & GroupStyle) }));
      if (next !== row.style) tx.patch(t.table, id, { style: next });
    }
  });
}

/** Settings of a style without the empty ones; undefined where nothing is left. */
export function kept<T extends object>(o: T): T | undefined {
  const out = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')) as T;
  return Object.keys(out).length ? out : undefined;
}

const bordersOf = (world: World, layerId: string): LayerBorders => layerBordersOf(parseJSON<{ borders?: unknown }>(world.get('layer', layerId)?.style ?? '{}', {}).borders) ?? { between: null, coast: null, pairs: [] };

/** The special border of two countries on a layer (null: none, as their other borders). */
export function pairBorder(world: World, layerId: string, a: string, b: string): BorderStyle | null {
  return bordersOf(world, layerId).pairs.find((p) => pairKey(p.a, p.b) === pairKey(a, b))?.style ?? null;
}

/** Sets the special border of two countries (null takes it away). */
export function setPairBorder(world: World, layerId: string, a: string, b: string, style: BorderStyle | null): CommandResult {
  const all = bordersOf(world, layerId), key = pairKey(a, b), at = all.pairs.findIndex((p) => pairKey(p.a, p.b) === key);
  const clean = style ? borderStyleOf(style) ?? DEFAULT_BORDER : null;
  const pairs = clean ? (at < 0 ? [...all.pairs, { a, b, style: clean }] : all.pairs.map((p, i) => (i === at ? { ...p, style: clean } : p))) : all.pairs.filter((_, i) => i !== at);
  return setLayerBorders(world, layerId, { ...all, pairs });
}

/** Sets the borders between countries of a layer, or its edges along the coasts (null: a plain line again). */
export function setLayerBorder(world: World, layerId: string, which: 'between' | 'coast', style: BorderStyle | null): CommandResult {
  return setLayerBorders(world, layerId, { ...bordersOf(world, layerId), [which]: style });
}

/** A border of a thing's own, with when it was set: of two neighbours with one each, the one set last is drawn. */
export type OwnBorder = BorderStyle & { set: number };
export function ownBorderOf(o: unknown): OwnBorder | null {
  const style = borderStyleOf(o);
  if (!style) return null;
  const set = (o as { set?: unknown }).set;
  return { ...style, set: typeof set === 'number' && Number.isFinite(set) ? set : 0 };
}
/** A country's or a group's own border (`border`: between it and others; `coast`: where it meets nobody). */
export const ownBorder = (row: { style?: string } | null | undefined, which: 'border' | 'coast'): OwnBorder | null => ownBorderOf(parseJSON<Record<string, unknown>>(row?.style || '{}', {})?.[which]);

/** The next number for a border set now: over every one set so far. */
function nextSet(world: World): number {
  let top = 0;
  for (const table of ['entity', 'entity_group'] as const) for (const row of world.all(table)) if (row.style?.includes('"set"')) for (const k of ['border', 'coast'] as const) top = Math.max(top, ownBorder(row, k)?.set ?? 0);
  return top + 1;
}

/** Sets the own border, or the own coast, of everything given (null takes it away). One undo step. */
export function setOwnBorder(world: World, t: Wearers, which: 'border' | 'coast', style: BorderStyle | null): CommandResult {
  const clean = style ? borderStyleOf(style) : null, set = clean ? nextSet(world) : 0;
  return changeStyles(world, t, which === 'coast' ? 'Coasts' : 'Border', (st) => {
    const { [which]: _was, ...rest } = st as unknown as Record<string, unknown>;
    return (clean ? { ...rest, [which]: { ...clean, set } } : rest) as EntityStyle & GroupStyle;
  });
}
