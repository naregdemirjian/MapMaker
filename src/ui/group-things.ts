// Groups as the user handles them (D7009): what is chosen put into one, taken out, a group made of it: the lines of the
// right-click menus everywhere, and what the lists do with what is dropped on a group. One undo step each.
import { store, type MenuItem } from './store.ts';
import type { World } from '../world-model/world.ts';
import * as cmd from '../domain/commands.ts';
import { groupOf, moveToGroup, newGroup, thingName, whyNotInto, type GroupThing } from '../domain/group-commands.ts';
import { groupNode, groupTitle, groupTree, groupWithin, heldWithin } from '../domain/groups.ts';
import { chosenThings } from './choose-things.ts';
import { strikesChosen } from './strike-stage.ts';
import { deletedNote, openHere } from './components/ContextMenu.tsx';
import { groupFold } from './library-rows.ts';

/** What is chosen on the map and in the lists, as what a group can hold; `with_`: this one, with the others only where it is one of them. */
export function groupThings(with_?: GroupThing): GroupThing[] {
  const sel = store.selection, all: GroupThing[] = sel?.kind === 'disaster' ? strikesChosen(sel.id).map((th) => ({ on: 'disaster', id: th.id }))
    : sel?.kind === 'group' ? [{ on: 'group', id: sel.id }] : chosenThings(store).map((t) => ({ on: t.on, id: t.id }));
  return !with_ || all.some((t) => t.on === with_.on && t.id === with_.id) ? all : [with_];
}
/** "Yuan"; "5 things". */
export function thingsWords(w: World, things: GroupThing[]): string {
  const [t] = things;
  if (things.length !== 1) return `${things.length} things`;
  return `“${thingName(w, t)}”`;
}

// (With many groups the menu shows those used last, then those made last; the rest are one press away.)
let used: string[] = [];
const FEW = 9, SOME = 5;
/** Puts things into a group ('' out of theirs); whether it did. */
export function putInGroup(things: GroupThing[], group: string, say = false): boolean {
  const now = things.filter((t) => groupOf(store.world!, t) !== group);
  if (!now.length) return false;
  if (!store.did((wd) => moveToGroup(wd, now, group))) return false;
  if (group) used = [group, ...used.filter((g) => g !== group)].slice(0, SOME);
  if (say) store.result(group ? `${thingsWords(store.world!, now)} in “${store.world!.get('entity_group', group)!.name}”` : `${thingsWords(store.world!, now)} in no group`, { label: 'Undo', run: () => store.undo() });
  return true;
}
/** A new group of things, its name asked for; its id. */
export async function askNewGroup(things: GroupThing[], parent = ''): Promise<string | null> {
  const name = await store.askText('New group', 'Name (e.g. Europe)', '', 'Create group');
  if (!name?.trim()) return null;
  const id = store.execute((wd) => newGroup(wd, name, things, parent)) ?? null;
  if (!id) return null;
  used = [id, ...used.filter((g) => g !== id)].slice(0, SOME);
  // (D7010) One just made stands open in the Library, and the one it is in.
  const open = [id, parent].filter(Boolean).map(groupFold);
  store.set({ collapsed: [...new Set([...store.collapsed, ...open])] });
  store.result(`Group “${name.trim()}” made${things.length ? ` of ${thingsWords(store.world!, things)}` : ''}`, { label: 'Show', run: () => { if (store.world?.get('entity_group', id)) store.set({ selection: { kind: 'group', id }, multi: null, designAll: null, ...(store.pageNow() === 'looks' ? { libraryBy: 'groups' as const } : {}) }); } });
  return id;
}

/** The lines of a menu that put things into a group, take them out, or make one of them. */
export function groupingItems(things: GroupThing[]): MenuItem[] {
  const w = store.world!;
  if (!things.length) return [];
  const can = groupTree(w).filter((n) => things.some((t) => groupOf(w, t) !== n.id) && !whyNotInto(w, things, n.id)), few = can.length > FEW;
  const line = (id: string, words: string): MenuItem => ({ label: `Move to “${words}”`, run: () => { putInGroup(things, id); }, testId: `menu-move-${w.get('entity_group', id)!.name}` });
  const items: MenuItem[] = [{ heading: 'Group' }, { label: `New group from ${things.length === 1 ? 'this' : `these ${things.length}`}…`, testId: 'menu-new-group', run: () => void askNewGroup(things) }];
  const some = few ? [...new Set([...used, ...[...can].sort((a, b) => b.row.created_seq - a.row.created_seq).map((n) => n.id)])].flatMap((id) => can.find((n) => n.id === id) ?? []).slice(0, SOME) : can;
  for (const n of some) items.push(line(n.id, groupTitle(w, n.id)));
  if (few) items.push({ label: 'Another group…', testId: 'menu-other-group', run: () => openHere(() => groupTree(store.world!).filter((n) => can.some((c) => c.id === n.id)).map((n) => ({ ...(line(n.id, n.row.name) as { label: string }), label: n.row.name, indent: n.depth > 0 } as MenuItem)), 'Move to') });
  if (things.some((t) => groupOf(w, t))) {
    const one = things.length === 1 ? groupNode(w, groupOf(w, things[0]))?.row.name : null;
    items.push({ label: one ? `Take out of “${one}”` : 'Take out of the group', run: () => { putInGroup(things, ''); }, testId: 'menu-ungroup' });
  }
  return items;
}

/** A group and the things in it deleted together, and the groups in it: one undo step. Looks in it stay: things elsewhere wear them. */
export function deleteGroupAll(id: string): void {
  const s = store, w = s.world!, g = w.get('entity_group', id);
  if (!g) return;
  const h = heldWithin(w, id), within = [...groupWithin(w, id)].reverse(), n = h.entities.length + h.features.length + h.strikes.length;
  s.beginGesture();
  const ok = (!(h.entities.length + h.features.length) || s.did((wd) => cmd.deleteThings(wd, h.entities, h.features))) && h.strikes.every((x) => s.did((wd) => cmd.removeDisaster(wd, x))) && within.every((x) => s.did((wd) => cmd.deleteEntityGroup(wd, x)));
  s.endGesture(false, `Delete “${g.name}” and what is in it`);
  if (!ok) return;
  s.set({ selection: null, multi: null });
  deletedNote(`“${g.name}”${n ? ` and the ${n} in it` : ''}`);
}
