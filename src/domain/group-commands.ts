// Changes of groups (D7009): anything put into one, taken out, a group made of what is chosen, notes. One undo step each.
// (Renamed, coloured, given a look and deleted by commands.ts, as before.)
import type { Tx, World } from '../world-model/world.ts';
import { newId } from '../world-model/world.ts';
import { GROUP_COLORS, run, type CommandResult } from './commands.ts';
import { groupNode, groupWithin } from './groups.ts';
import { disasterThings } from './disaster-things.ts';
import { keepLookIn, lookNamed } from './looks-store.ts';

/** Something a group can hold. `disaster`: a nuclear strike or another disaster, one thing. */
export interface GroupThing { on: 'entity' | 'feature' | 'disaster' | 'look' | 'group'; id: string }

const there = (w: World, t: GroupThing): boolean => (t.on === 'look' ? !!lookNamed(w, t.id) : t.on === 'disaster' ? disasterThings(w).has(t.id) : !!w.get(t.on === 'group' ? 'entity_group' : t.on, t.id));
/** What a thing is called. */
export const thingName = (w: World, t: GroupThing): string => (t.on === 'look' ? lookNamed(w, t.id)?.name : t.on === 'disaster' ? disasterThings(w).get(t.id)?.name : w.get(t.on === 'group' ? 'entity_group' : t.on, t.id)?.name) ?? '';
/** The group a thing is in ('' none). */
export function groupOf(w: World, t: GroupThing): string {
  if (t.on === 'look') return lookNamed(w, t.id)?.group ?? '';
  if (t.on === 'group') return groupNode(w, t.id)?.parent ?? '';
  const id = t.on === 'disaster' ? disasterThings(w).get(t.id)?.parts[0]?.featureId ?? '' : t.id;
  return (t.on === 'entity' ? w.get('entity', id)?.group_id : w.get('feature', id)?.group_id) || '';
}
function put(tx: Tx, world: World, things: GroupThing[], group: string): void {
  const strikes = things.some((t) => t.on === 'disaster') ? disasterThings(world) : null;
  const rows = strikes ? new Map(things.flatMap((t) => (t.on === 'disaster' ? strikes.get(t.id)?.parts.map((p) => [p.featureId, true] as const) ?? [] : []))) : null;
  for (const t of things) {
    if (t.on === 'entity') { const e = world.get('entity', t.id); if (e && e.group_id !== group) tx.patch('entity', t.id, { group_id: group }); }
    else if (t.on === 'feature') { const f = world.get('feature', t.id); if (f && f.group_id !== group) tx.patch('feature', t.id, { group_id: group }); }
    else if (t.on === 'group') { const g = world.get('entity_group', t.id); if (g && g.parent_id !== group) tx.patch('entity_group', t.id, { parent_id: group }); }
    else if (t.on === 'look') keepLookIn(tx, t.id, { group });
  }
  if (rows) for (const id of rows.keys()) if (world.get('feature', id)?.group_id !== group) tx.patch('feature', id, { group_id: group });
}
/** Why those cannot go into a group (null: they can). */
export function whyNotInto(w: World, things: GroupThing[], group: string): string | null {
  if (!group) return null;
  const g = w.get('entity_group', group);
  if (!g) return 'That group no longer exists.';
  for (const t of things) if (t.on === 'group' && groupWithin(w, t.id).has(group)) return t.id === group ? 'A group cannot be in itself.' : `"${g.name}" is in "${w.get('entity_group', t.id)!.name}": take it out first.`;
  return null;
}

/** Things put into a group, or ('') taken out of theirs. */
export function moveToGroup(world: World, things: GroupThing[], group: string): CommandResult {
  const all = things.filter((t) => there(world, t)), why = whyNotInto(world, all, group);
  if (why) throw new Error(why);
  if (!all.length) throw new Error('Those no longer exist.');
  return run(world, group ? `Move to "${world.get('entity_group', group)!.name}"` : 'Take out of the group', (tx) => put(tx, world, all, group));
}

/** A new group, of what is given it, in another where `parent` is said. Its id. */
export function newGroup(world: World, name: string, things: GroupThing[] = [], parent = ''): CommandResult<string> {
  const n = name.replace(/\s+/g, ' ').trim(), all = things.filter((t) => there(world, t));
  if (!n) throw new Error('Give the group a name.');
  const why = whyNotInto(world, all, parent);
  if (why) throw new Error(why);
  return run(world, `Create group "${n}"`, (tx) => {
    const id = newId('egrp'), at = world.all('entity_group').length;
    tx.insert('entity_group', { id, name: n, color: GROUP_COLORS[at % GROUP_COLORS.length], sort_order: at, created_seq: world.nextSeq('entity_group'), style: '{}', parent_id: parent, notes: '' });
    put(tx, world, all, id);
    return id;
  });
}

/** The user's words on a group. */
export function setGroupNote(world: World, id: string, notes: string): CommandResult {
  const g = world.get('entity_group', id);
  if (!g) throw new Error('That group no longer exists.');
  return run(world, `Note on "${g.name}"`, (tx) => { if (g.notes !== notes) tx.patch('entity_group', id, { notes }); });
}
