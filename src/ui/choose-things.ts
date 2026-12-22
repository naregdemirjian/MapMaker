// Anything chosen with anything (D7009): countries, cities and people kept in `multi` with areas, lines and points beside
// them in `also`, on the Looks page alone. Everything else goes on reading `multi`, which holds one kind of row. Pure.
import type { World } from '../world-model/world.ts';
import type { Many, ManyTable } from './look-carry.ts';

export interface Thing { on: ManyTable; id: string }
type Sel = { kind: string; id?: unknown } | null;
export interface Chosen { selection: Sel; multi: { kind: string; ids: string[] } | null; also: { kind: ManyTable; ids: string[] } | null }
const isTable = (k: string | undefined): k is ManyTable => k === 'entity' || k === 'feature';

/** The things chosen, those of the table of the one shown first. */
export function chosenThings(s: Chosen): Thing[] {
  const sel = s.selection;
  if (!sel || !isTable(sel.kind)) return [];
  const on = sel.kind, ids = s.multi?.kind === on && s.multi.ids.length ? s.multi.ids : [sel.id as string];
  return [...ids.map((id) => ({ on, id })), ...(s.also ? s.also.ids.map((id) => ({ on: s.also!.kind, id })) : [])];
}

/** What makes a list of things the ones chosen (`shown`: the one whose settings the panel shows; else the last). */
export function choiceOf(list: Thing[], shown?: string): { selection: { kind: ManyTable; id: string } | null; multi: { kind: ManyTable; ids: string[] } | null; also: Chosen['also']; designAll: null; drawingId: null } {
  const last = list.find((t) => t.id === shown) ?? list[list.length - 1], rest = { designAll: null, drawingId: null } as const;
  if (!last) return { selection: null, multi: null, also: null, ...rest };
  const of = (on: ManyTable) => list.filter((t) => t.on === on).map((t) => t.id), mine = of(last.on), other: ManyTable = last.on === 'entity' ? 'feature' : 'entity', others = of(other);
  return { selection: { kind: last.on, id: last.id }, multi: mine.length > 1 ? { kind: last.on, ids: mine } : null, also: others.length ? { kind: other, ids: others } : null, ...rest };
}

/** One thing added to those chosen, or taken out of them. */
export function toggled(s: Chosen, t: Thing): ReturnType<typeof choiceOf> {
  const now = chosenThings(s), without = now.filter((x) => x.id !== t.id);
  return without.length < now.length ? choiceOf(without, (s.selection as { id?: string } | null)?.id) : choiceOf([...now, t]);
}

/** Those chosen together, the one shown first (null: one alone, or things without looks). */
export function manyOf(s: Chosen & { layerId: string }, w: World): Many | null {
  const sel = s.selection;
  if (!sel || !isTable(sel.kind)) return null;
  const all = chosenThings(s);
  if (all.length < 2) return null;
  const ids = [sel.id as string, ...all.filter((t) => t.id !== sel.id && w.get(t.on, t.id)).map((t) => t.id)];
  return ids.length > 1 && w.get(sel.kind, ids[0]) ? { table: sel.kind, ids, layerId: s.layerId } : null;
}
