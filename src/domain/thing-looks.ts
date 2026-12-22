// Effects worn by what is not a country (D7002): a city, a person, an area, a line, a point, a layer of them, a name,
// all cities, all names. One way to read them and one to change them, wherever each keeps them: an entity in its
// `look` (as a country), a feature and a layer of features in their style, a name in its lettering. Pure.
import type { World } from '../world-model/world.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { cityStyle, entityStyle, generalLabelStyle, run, type CommandResult } from './commands.ts';
import { changeName, peopleLabel } from './name-looks.ts';
import { effectListOf, effectsFor, firstEffect, type Effect, type EffectKind, type EffectWearer } from '../render-engine/country-look.ts';
import { featureColor, isFeatureKind, type FeatureKind } from '../render-engine/feature-style.ts';

/** What wears effects: `where` they are kept, whose, and what kind of thing it is (which effects work on it). */
export type Bearer =
  | { where: 'entity'; wearer: 'city' | 'person'; ids: string[] }
  | { where: 'feature' | 'layer'; wearer: FeatureKind; ids: string[] }
  | { where: 'name'; wearer: 'name'; table: 'entity' | 'entity_group' | 'feature' | 'layer'; ids: string[] }
  /** (D7008) The names of all cities, of all people. */
  | { where: 'cityNames' | 'peopleNames'; wearer: 'name'; ids: [] }
  | { where: 'cities'; wearer: 'city'; ids: [] }
  | { where: 'names'; wearer: 'name'; ids: [] };

/** A city, a person, an area, a line, a point or a layer of them as what wears effects (null: a country, or nothing that does). */
export function bearerOf(w: World, sel: { kind: string; id?: unknown } | null | undefined): Bearer | null {
  const id = typeof sel?.id === 'string' ? sel.id : '';
  if (sel?.kind === 'entity') {
    const t = w.get('entity', id)?.type_id;
    return t === 'settlement' ? { where: 'entity', wearer: 'city', ids: [id] } : t === 'character' ? { where: 'entity', wearer: 'person', ids: [id] } : null;
  }
  const k = sel?.kind === 'layer' ? w.get('layer', id)?.kind : sel?.kind === 'feature' ? w.get('layer', w.get('feature', id)?.layer_id ?? '')?.kind : undefined;
  return k && isFeatureKind(k) ? { where: sel!.kind as 'layer' | 'feature', wearer: k, ids: [id] } : null;
}

const TABLE = { entity: 'entity', feature: 'feature', layer: 'layer' } as const;
const styleOf = (w: World, b: Bearer, id: string): Record<string, unknown> =>
  parseJSON<Record<string, unknown>>(w.get(b.where === 'name' ? b.table : TABLE[b.where as 'entity'], id)?.style ?? '{}', {}) ?? {};

/** The effects one wears of its own (null: none of its own; then its layer's or all cities' are drawn, if any). */
export function wornBy(w: World, b: Bearer, id: string = b.ids[0] ?? ''): Effect[] | null {
  if (b.where === 'cities') return cityStyle(w).effects ?? null;
  if (b.where === 'cityNames' || b.where === 'peopleNames') { const v = (b.where === 'cityNames' ? cityStyle(w).label : peopleLabel(w))?.effects; return Array.isArray(v) ? effectListOf(v) : null; }
  const st = b.where === 'names' ? generalLabelStyle(w) as Record<string, unknown> : styleOf(w, b, id);
  const v = b.where === 'entity' ? (st.look as { effects?: unknown } | undefined)?.effects : b.where === 'name' ? (st.label as { effects?: unknown } | undefined)?.effects : st.effects;
  return Array.isArray(v) ? effectListOf(v) : null;
}

/** The effects drawn on one that has none of its own: its layer's, or all cities' (empty: none). */
export function wornFrom(w: World, b: Bearer): Effect[] {
  if (b.where === 'feature') return effectListOf(parseJSON<{ effects?: unknown }>(w.get('layer', w.get('feature', b.ids[0])?.layer_id ?? '')?.style ?? '{}', {}).effects ?? []);
  if (b.where === 'entity' && b.wearer === 'city') return cityStyle(w).effects ?? [];
  if (b.where === 'name' && (b.table === 'entity' || b.table === 'entity_group')) { const k = b.table === 'entity' ? w.get('entity', b.ids[0])?.type_id : ''; return wornBy(w, { where: k === 'settlement' ? 'cityNames' : k === 'character' ? 'peopleNames' : 'names', wearer: 'name', ids: [] }) ?? []; }
  if (b.where === 'name' && b.table === 'feature') return wornBy(w, { where: 'name', wearer: 'name', table: 'layer', ids: [w.get('feature', b.ids[0])?.layer_id ?? ''] }) ?? [];
  return [];
}

/** The colour of the thing, for a glow or an outline first given in it (undefined: it has none of its own). */
export function colourOf(w: World, b: Bearer): string | undefined {
  const id = b.ids[0] ?? '';
  if (b.where === 'cities') return cityStyle(w).color;
  if (b.where === 'names' || b.where === 'cityNames' || b.where === 'peopleNames') return undefined;
  if (b.where === 'name') return b.table === 'entity' || b.table === 'entity_group' ? w.get(b.table, id)?.color : undefined;
  if (b.where === 'layer') return featureColor(b.wearer, w.get('layer', id)?.style, undefined, undefined);
  if (b.where === 'feature') { const f = w.get('feature', id); return f && featureColor(b.wearer, w.get('layer', f.layer_id)?.style, f.style, w.get('entity', f.entity_id)?.color); }
  const e = w.get('entity', id), st = entityStyle(e);
  return b.wearer === 'person' ? (st.side ? w.get('entity', st.side)?.color : undefined) ?? e?.color : st.cityLook?.colored ? e?.color : cityStyle(w).color;
}

/** The effects of everything given changed alike (`fn` from each one's own; null: none of its own again). One undo step. */
export function setWorn(w: World, b: Bearer, label: string, fn: (own: Effect[] | null) => Effect[] | null): CommandResult {
  const meta = (key: 'city_style' | 'label_style', now: object, own: Effect[] | null) => (tx: { update: (t: 'meta', r: { key: string; value: string }) => void; insert: (t: 'meta', r: { key: string; value: string }) => void }) => {
    const { effects: _e, ...rest } = now as { effects?: unknown }, next = fn(own), value = JSON.stringify(next?.length ? { ...rest, effects: next } : rest);
    if (w.get('meta', key)) tx.update('meta', { key, value }); else tx.insert('meta', { key, value });
  };
  if (b.where === 'cities') return run(w, `${label} of all cities`, meta('city_style', cityStyle(w), wornBy(w, b)));
  if (b.where === 'names') return run(w, `${label} of all names`, meta('label_style', generalLabelStyle(w), wornBy(w, b)));
  if (b.where === 'cityNames' || b.where === 'peopleNames') return changeName(w, { table: b.where === 'cityNames' ? 'cities' : 'people', ids: [] }, label, (l) => ({ ...l, effects: fn(wornBy(w, b))?.length ? fn(wornBy(w, b))! : undefined }));
  const table = b.where === 'name' ? b.table : TABLE[b.where];
  const whose = b.ids.length === 1 ? `"${(w.get(table, b.ids[0]) as { name?: string } | undefined)?.name ?? ''}"` : `${b.ids.length} things`;
  return run(w, `${label} of ${whose}`, (tx) => {
    for (const id of b.ids) {
      const row = w.get(table, id);
      if (!row) continue;
      const st = styleOf(w, b, id), next = fn(wornBy(w, b, id));
      if (b.where === 'entity') { if (next) st.look = { elevation: 0, opacity: 1, ...(st.look as object ?? {}), effects: next }; else delete st.look; }
      else if (b.where === 'name') { const { effects: _e, ...label0 } = (st.label ?? {}) as { effects?: unknown }, l = next ? { ...label0, effects: next } : label0; if (Object.keys(l).length) st.label = l; else delete st.label; }
      else if (next) st.effects = next; else delete st.effects;
      const style = JSON.stringify(st);
      if (style !== row.style) tx.patch(table, id, { style });
    }
  });
}

/** An effect given to it, as first given to its kind of thing. */
export const giveWorn = (w: World, b: Bearer, kind: EffectKind, label: string): CommandResult =>
  setWorn(w, b, label, (own) => [...(own ?? []), firstEffect(kind, b.wearer, colourOf(w, b))].slice(-16));

/** Whether an effect works on a kind of thing. */
export const worksOn = (kind: EffectKind, wearer: EffectWearer): boolean => effectsFor(wearer).some((f) => f.kinds.includes(kind));
/** Those of some effects that work on it. */
export const wornable = (effects: Effect[], wearer: EffectWearer): Effect[] => effects.filter((e) => worksOn(e.kind, wearer));
