// Right-click menus: quick actions on what was clicked, or on everything chosen (Ctrl/Shift + click).
// Countries and groups: hide or show labels, pictures off or on, move to a group, delete. Events:
// delete, add to a group, go to. Every action is one undo step, however many it changes.
import { thingMenuItems } from '../link-actions.ts';
import { useEffect } from 'react';
import { useEscapeCloses, keyWords } from '../keys.ts';
import { useStore, store, type MenuItem } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { fromStore } from '../../core-time/index.ts';
import type { World } from '../../world-model/world.ts';

export function ContextMenu() {
  const s = useStore();
  const m = s.menu;
  useEffect(() => {
    if (!m) return;
    const close = (e: Event) => {
      if (e.type === 'pointerdown' && (e.target as HTMLElement)?.closest?.('.context-menu, .menubar-menus')) return;
      store.set({ menu: null });
    };
    window.addEventListener('pointerdown', close, true);
    window.addEventListener('blur', close);
    return () => { window.removeEventListener('pointerdown', close, true); window.removeEventListener('blur', close); };
  }, [m]);
  // (While a menu is open the keys are its own, D497: Escape closes it, and none reaches the map or the window under it.)
  useEscapeCloses(() => store.set({ menu: null }), !!m);
  if (!m) return null;
  // Kept inside the window.
  // (flatcity-100) Where some items have a tick, all keep its room, so their words line up.
  const ticks = m.items.some((it) => it !== 'divider' && !('heading' in it) && it.checked !== undefined);
  const x = Math.min(m.x, window.innerWidth - 260), y = Math.min(m.y, window.innerHeight - 30 - m.items.length * 28);
  return (
    <div className="context-menu" style={{ left: x, top: Math.max(4, y) }} role="menu" data-testid="context-menu" onContextMenu={(e) => e.preventDefault()}>
      {m.title && <div className="menu-title">{m.title}</div>}
      {m.items.map((it, i) => it === 'divider' ? <hr key={i} />
        : 'heading' in it ? <div key={i} className="menu-heading">{it.heading}</div>
        : <button key={i} role="menuitem" className={it.danger ? 'danger' : ''} disabled={it.disabled} data-testid={it.testId} title={it.disabled && it.why ? it.why : undefined} onClick={() => { store.set({ menu: null }); it.run(); }}>
            {(ticks || it.checked !== undefined) && <span className="menu-check">{it.checked ? '✓' : ''}</span>}{it.label}{it.shortcut && <span className="menu-key">{keyWords(it.shortcut)}</span>}
            {it.disabled && it.why && <span className="menu-why">{it.why}</span>}
          </button>)}
    </div>
  );
}

/** Open a menu at the pointer. */
export function openMenu(e: { clientX: number; clientY: number; preventDefault: () => void }, items: MenuItem[], title?: string): void {
  e.preventDefault();
  store.set({ menu: { x: e.clientX, y: e.clientY, items, title } });
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);

/** Actions for countries, factions, cities or characters (one or many). */
export function entityMenu(w: World, ids: string[]): MenuItem[] {
  const ents = ids.map((id) => w.get('entity', id)).filter((e): e is NonNullable<typeof e> => !!e);
  if (!ents.length) return [];
  const political = ents.filter((e) => e.type_id === 'polity' || e.type_id === 'faction');
  const items: MenuItem[] = [];
  if (political.length) {
    const hidden = political.filter((e) => cmd.entityStyle(e).label?.hidden).length;
    const pids = political.map((e) => e.id);
    if (hidden < political.length) items.push({ label: 'Hide labels', run: () => store.execute((wd) => cmd.setLabelsHidden(wd, pids, true)), testId: 'menu-hide-labels' });
    if (hidden > 0) items.push({ label: 'Show labels', run: () => store.execute((wd) => cmd.setLabelsHidden(wd, pids, false)), testId: 'menu-show-labels' });
    const pictured = political.filter((e) => cmd.entityStyle(e).fill?.asset);
    const off = pictured.filter((e) => cmd.entityStyle(e).fill?.off).length;
    if (pictured.length && off < pictured.length) items.push({ label: 'Use colours (pictures off)', run: () => store.execute((wd) => cmd.setFillsShown(wd, pids, false)), testId: 'menu-pictures-off' });
    if (off > 0) items.push({ label: 'Show their pictures again', run: () => store.execute((wd) => cmd.setFillsShown(wd, pids, true)), testId: 'menu-pictures-on' });
    // Locking (D87): their land and borders stay as they are until unlocked.
    const locked = political.filter((e) => cmd.isLocked(w, e.id)).length;
    if (locked < political.length) items.push({ label: 'Lock (land and borders stay as they are)', run: () => store.execute((wd) => cmd.setLocked(wd, pids, true)), testId: 'menu-lock' });
    if (locked > 0) items.push({ label: 'Unlock', run: () => store.execute((wd) => cmd.setLocked(wd, pids, false)), testId: 'menu-unlock' });
    const others = w.all('entity').filter((e) => (e.type_id === 'polity' || e.type_id === 'faction') && !pids.includes(e.id) && !cmd.isLocked(w, e.id)).map((e) => e.id);
    if (others.length) items.push({ label: `Lock all the others (${others.length})`, run: () => store.execute((wd) => cmd.setLocked(wd, others, true)), testId: 'menu-lock-others' });
  }
  const countries = ents.filter((e) => e.type_id === 'polity' || e.type_id === 'faction');
  if (countries.length >= 2) items.push({ label: `Merge into one…`, testId: 'menu-merge', run: () => store.set({ dialog: 'merge', mergeIds: countries.map((e) => e.id) }) });
  const groups = w.all('entity_group').sort((a, b) => a.sort_order - b.sort_order);
  items.push({ heading: 'Group' });
  items.push({ label: `New group from ${ents.length === 1 ? 'this' : `these ${ents.length}`}…`, testId: 'menu-new-group', run: async () => {
    const name = await store.askText('New group', 'Name of the group (for example "My nations" or "Europe")', '', 'Create group');
    if (name) store.execute((wd) => cmd.createEntityGroup(wd, name, ents.map((e) => e.id)));
  } });
  for (const g of groups) if (ents.some((e) => e.group_id !== g.id)) items.push({ label: `Move to “${g.name}”`, run: () => store.execute((wd) => cmd.setEntitiesGroup(wd, ents.map((e) => e.id), g.id)), testId: `menu-move-${g.name}` });
  if (ents.some((e) => e.group_id)) items.push({ label: 'Take out of the group', run: () => store.execute((wd) => cmd.setEntitiesGroup(wd, ents.map((e) => e.id), '')), testId: 'menu-ungroup' });
  // (D441) One country or city: its own maps, a new map of it, a map linked to it.
  if (ents.length === 1) items.push(...thingMenuItems({ entity: ents[0].id }));
  items.push('divider');
  // (D499, scale-21) The title above already names it: the line says what it does, not the name again.
  items.push({ label: ents.length === 1 ? `Delete this ${ents[0].type_id === 'settlement' ? 'city' : ents[0].type_id === 'character' ? 'character' : ents[0].type_id === 'polity' || ents[0].type_id === 'faction' ? 'country' : 'one'}` : `Delete ${ents.length}`, danger: true, testId: 'menu-delete', run: () => deleteEntitiesAsked(ents.map((e) => e.id)) });
  return items;
}

export function deleteEntitiesAsked(ids: string[], ask = true): void {
  const w = store.world!;
  const names = ids.map((id) => w.get('entity', id)?.name).filter(Boolean);
  if (!names.length) return;
  const what = names.length === 1 ? `“${names[0]}”` : `these ${names.length}`;
  // (dialogs-47, D553) Done at once, said in a note with Undo (not the browser's grey question).
  if (store.execute((wd) => cmd.deleteEntities(wd, ids)) === undefined) return;
  store.set({ selection: null, multi: null });
  if (ask) store.result(`Deleted ${what}, and taken out of history: land they held is back with its previous holders.`, { label: 'Undo', run: () => store.undo() });
}

/** The changes chosen (on the timeline's strip of changes, D376) taken out: one undo step, no question asked. */
export function deleteChanges(ids: string[]): void {
  const w = store.world!;
  const live = ids.filter((id) => w.get('effect', id));
  if (!live.length) return;
  store.execute((wd) => cmd.deleteEffects(wd, live));
  store.set({ selection: null, multi: null });
}

/** Actions for a group (folder) of the list. */
export function groupMenu(w: World, groupId: string, memberIds: string[]): MenuItem[] {
  const g = w.get('entity_group', groupId);
  if (!g) return [];
  const items: MenuItem[] = [];
  if (memberIds.length) {
    items.push({ label: `Select all ${memberIds.length}`, run: () => store.set({ multi: { kind: 'entity', ids: memberIds }, selection: { kind: 'entity', id: memberIds[0] } }), testId: 'menu-select-all' });
    // Everything the country menu offers, for the whole group.
    for (const it of entityMenu(w, memberIds)) {
      if (it !== 'divider' && 'label' in it && /^Delete|^New group|^Move to|^Take out/.test(it.label)) continue;
      if (it !== 'divider' && 'heading' in it) continue;
      if (it === 'divider') continue;
      items.push(it);
    }
  }
  items.push('divider');
  items.push({ label: 'Rename group…', testId: 'menu-rename-group', run: async () => {
    const name = await store.askText('Rename group', 'New name of the group', g.name, 'Rename');
    if (name && name !== g.name) store.execute((wd) => cmd.renameEntityGroup(wd, groupId, name));
  } });
  items.push({ label: 'Delete the group (keep what is in it)', testId: 'menu-delete-group', run: () => store.execute((wd) => cmd.deleteEntityGroup(wd, groupId)) });
  if (memberIds.length) items.push({ label: `Delete the group and the ${memberIds.length} in it`, danger: true, testId: 'menu-delete-group-all', run: () => {
    deleteEntitiesAsked(memberIds);
    if (!w.all('entity').some((e) => e.group_id === groupId)) store.execute((wd) => cmd.deleteEntityGroup(wd, groupId));
  } });
  return items;
}

/** Actions for events (one or many). */
/** (D521, timeline-69, -89) The event groups, ticked where the events are in them: a click adds them or takes them out. */
export function groupItems(w: World, ids: string[]): MenuItem[] {
  const groups = w.all('event_group').sort((a, b) => a.sort_order - b.sort_order);
  if (!groups.length) return [];
  const items: MenuItem[] = [{ heading: 'Event groups' }];
  for (const g of groups) {
    const all = ids.every((id) => cmd.groupsOfEvent(w, id).includes(g.id));
    items.push({ label: g.name, checked: all, testId: `menu-group-${g.name}`, run: () => {
      if (!all) { store.execute((wd) => cmd.addEventsToGroup(wd, ids, g.id)); return; }
      for (const id of ids) store.execute((wd) => cmd.setEventGroups(wd, id, cmd.groupsOfEvent(wd, id).filter((x) => x !== g.id)));
    } });
  }
  return items;
}

export function eventMenu(w: World, ids: string[]): MenuItem[] {
  const evs = ids.map((id) => w.get('event', id)).filter((e): e is NonNullable<typeof e> => !!e);
  if (!evs.length) return [];
  const items: MenuItem[] = [];
  if (evs.length === 1) items.push({ label: 'Go to its start', // (D524, timeline-149) apart from 'Go to the date clicked'
     run: () => store.set({ time: fromStore(evs[0].start_day, evs[0].start_ms), selection: { kind: 'event', id: evs[0].id }, multi: null }) });
  // (D521, timeline-70) Rename and Draw in History from the menu.
  if (evs.length === 1) {
    items.push({ label: 'Rename', shortcut: 'F2', testId: 'menu-event-rename', run: () => { store.set({ selection: { kind: 'event', id: evs[0].id }, multi: null }); store.openPanel('properties'); store.set({ focusName: store.focusName + 1 }); } });
    if (store.pageNow() !== 'history') items.push({ label: 'Draw in History ↗', testId: 'menu-event-draw', run: () => store.drawInHistory(evs[0].id) });
  }
  // (D521, timeline-54) The chosen brought into view on the timeline.
  items.push({ label: evs.length === 1 ? 'Zoom to it' : 'Zoom to them', shortcut: 'F', testId: 'menu-zoom-chosen', run: () => store.zoomTimelineTo(evs.map((e) => e.id)) });
  // (D521, timeline-69) The groups ticked where the events are in them: a click adds or takes out.
  items.push(...groupItems(w, evs.map((e) => e.id)));
  // (D521, timeline-68) A new group made straight from the events chosen.
  items.push({ label: evs.length === 1 ? 'New group from it…' : `New group from these ${evs.length}…`, testId: 'menu-new-group-from', run: async () => {
    const name = await store.askText('New group', 'Name of the group (a war, a dynasty, a region)', '', 'Create group');
    if (!name?.trim()) return;
    const id = store.execute((wd) => cmd.createEventGroup(wd, name.trim()));
    if (id) store.execute((wd) => cmd.addEventsToGroup(wd, evs.map((e) => e.id), id));
  } });
  items.push('divider');
  // (A hand-over to Presentation, D245: "Make a shot of these events".)
  items.push({ label: evs.length === 1 ? 'Make a shot of it ↗' : `Make a shot of these ${evs.length} events ↗`, testId: 'menu-shot-of-events', run: () => store.shotOfEvents(evs.map((e) => e.id)) });
  items.push({ label: evs.length === 1 ? 'Delete this event' : `Delete ${evs.length} events`, danger: true, testId: 'menu-delete-events', run: () => { deleteEventsAsked(evs.map((e) => e.id), false); store.result(evs.length === 1 ? `“${evs[0].name}” deleted (Undo brings it back).` : `${evs.length} events deleted (Undo brings them back).`); } }); // (D520, timeline-53: as the Delete key, no question)
  return items;
}

export function deleteEventsAsked(ids: string[], ask = true): void {
  const w = store.world!;
  const evs = ids.map((id) => w.get('event', id)).filter(Boolean);
  if (!evs.length) return;
  if (store.execute((wd) => cmd.deleteEvents(wd, ids)) === undefined) return;
  store.set({ selection: null, multi: null });
  if (ask) store.result(evs.length === 1 ? `“${evs[0]!.name}” deleted, with its changes.` : `${evs.length} events deleted, with their changes.`, { label: 'Undo', run: () => store.undo() });
}
