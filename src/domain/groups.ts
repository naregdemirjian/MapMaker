// Groups of anything (D7009): the folders of the Cast, which hold countries, cities, people, areas, lines, points,
// strikes, looks with names and other groups. Here only what is read of them, worked out once for each state of the
// tables; group-commands.ts makes, moves and takes them away.
import type { World } from '../world-model/world.ts';
import { disasterThings } from './disaster-things.ts';
import { looksInGroups } from './looks-store.ts';
import { groupNode, groupWithin } from './group-tree.ts';
export { groupNode, groupTitle, groupTree, groupWithin, groupsOver, type GroupNode } from './group-tree.ts';

/** What is just in a group: by the table each is kept in; `strikes`: nuclear strikes and other disasters, each one thing. */
export interface Held { entities: string[]; features: string[]; strikes: string[]; looks: string[] }
const helds = new WeakMap<World, { key: string; by: Map<string, Held> }>();
const EMPTY: Held = { entities: [], features: [], strikes: [], looks: [] };
function held(world: World): Map<string, Held> {
  const key = ['entity', 'feature', 'layer', 'entity_group', 'meta'].map((t) => world.tableRevision(t as 'entity')).join('|'), was = helds.get(world);
  if (was?.key === key) return was.by;
  const by = new Map<string, Held>(), tree = { has: (id: string) => !!groupNode(world, id) };
  const of = (g: string) => by.get(g) ?? by.set(g, { entities: [], features: [], strikes: [], looks: [] }).get(g)!;
  for (const e of world.rows('entity')) if (e.group_id && tree.has(e.group_id)) of(e.group_id).entities.push(e.id);
  const fields = new Set(world.rows('layer').filter((l) => l.kind === 'field').map((l) => l.id));
  let parts = false;
  for (const f of world.rows('feature')) if (f.group_id && tree.has(f.group_id)) { if (fields.has(f.layer_id)) parts = true; else of(f.group_id).features.push(f.id); }
  // (A strike is several rows, its conditions: it is where its first is.)
  if (parts) for (const th of disasterThings(world).values()) { const g = strikeGroup(world, th); if (g && tree.has(g)) of(g).strikes.push(th.id); }
  for (const [look, g] of looksInGroups(world)) if (tree.has(g)) of(g).looks.push(look);
  helds.set(world, { key, by });
  return by;
}
/** The group a strike is in ('' none). */
export const strikeGroup = (world: World, th: { parts: Array<{ featureId: string }> } | undefined): string => (th && world.get('feature', th.parts[0]?.featureId ?? '')?.group_id) || '';
/** What is just in a group. */
export const heldBy = (world: World, id: string): Held => held(world).get(id) ?? EMPTY;
/** What is in a group and in every group in it. */
export function heldWithin(world: World, id: string): Held {
  const within = groupWithin(world, id);
  if (within.size < 2) return heldBy(world, id);
  const all = [...within].map((g) => heldBy(world, g));
  return { entities: all.flatMap((h) => h.entities), features: all.flatMap((h) => h.features), strikes: all.flatMap((h) => h.strikes), looks: all.flatMap((h) => h.looks) };
}
/** Whether a group holds nothing at all, nor any group in it. */
export function isEmptyGroup(world: World, id: string): boolean { const h = heldWithin(world, id); return !(h.entities.length + h.features.length + h.strikes.length + h.looks.length); }
