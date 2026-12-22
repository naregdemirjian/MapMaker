// The groups in their order, each with those in it (D7009): a group can be in another. Worked out once for each state
// of the table. What they hold: groups.ts; the look laid over a group's countries: group-looks.ts.
import type { World } from '../world-model/world.ts';
import type { EntityGroupRow } from '../world-model/schema.ts';

export interface GroupNode { id: string; row: EntityGroupRow; depth: number; parent: string | null; /** Those just inside it, in order. */ inside: string[] }
interface Tree { key: string; list: GroupNode[]; byId: Map<string, GroupNode>; within: Map<string, ReadonlySet<string>> }
const trees = new WeakMap<World, Tree>();

function treeOf(world: World): Tree {
  const key = `${world.tableRevision('entity_group')}`, was = trees.get(world);
  if (was?.key === key) return was;
  const rows = [...world.rows('entity_group')].sort((a, b) => a.sort_order - b.sort_order || a.created_seq - b.created_seq), known = new Map(rows.map((r) => [r.id, r]));
  // (One whose group is gone, or that would be in itself, stands by itself.)
  const parentOf = (r: EntityGroupRow): string | null => {
    const p = r.parent_id ? known.get(r.parent_id) : undefined;
    for (let at = p, n = 0; at; at = at.parent_id ? known.get(at.parent_id) : undefined) if (at.id === r.id || ++n > 99) return null;
    return p?.id ?? null;
  };
  const inside = new Map<string | null, EntityGroupRow[]>();
  for (const r of rows) { const p = parentOf(r), l = inside.get(p); if (l) l.push(r); else inside.set(p, [r]); }
  const list: GroupNode[] = [], byId = new Map<string, GroupNode>(), within = new Map<string, ReadonlySet<string>>();
  const put = (r: EntityGroupRow, depth: number, parent: string | null): ReadonlySet<string> => {
    const kids = inside.get(r.id) ?? [], node: GroupNode = { id: r.id, row: r, depth, parent, inside: kids.map((k) => k.id) }, all = new Set([r.id]);
    list.push(node); byId.set(r.id, node);
    for (const k of kids) for (const x of put(k, depth + 1, r.id)) all.add(x);
    within.set(r.id, all);
    return all;
  };
  for (const r of inside.get(null) ?? []) put(r, 0, null);
  const made: Tree = { key, list, byId, within };
  trees.set(world, made);
  return made;
}
/** The groups in their order, each with those in it after it. */
export const groupTree = (world: World): GroupNode[] => treeOf(world).list;
export const groupNode = (world: World, id: string | null | undefined): GroupNode | undefined => (id ? treeOf(world).byId.get(id) : undefined);
const NONE: ReadonlySet<string> = new Set();
/** A group and every one in it, however deep. */
export const groupWithin = (world: World, id: string): ReadonlySet<string> => treeOf(world).within.get(id) ?? NONE;
/** The groups one is in, from itself outwards. */
export function groupsOver(world: World, id: string | null | undefined): EntityGroupRow[] {
  const out: EntityGroupRow[] = [];
  for (let n = groupNode(world, id); n; n = groupNode(world, n.parent)) out.push(n.row);
  return out;
}
/** A group's name with those it is in before it: "Khanates › War of 1219". */
export const groupTitle = (world: World, id: string): string => groupsOver(world, id).reverse().map((g) => g.name).join(' › ');
