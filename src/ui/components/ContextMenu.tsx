// Right-click menus: quick actions on what was clicked, or on everything chosen (Ctrl/Shift + click).
// Countries and groups: hide or show labels, pictures off or on, move to a group, delete. Events:
// delete, add to a group, go to. Every action is one undo step, however many it changes.
import { thingMenuItems } from '../link-actions.ts';
import { isPinned, setPinned, type Pin } from '../../domain/pins.ts';
import { keyItem, statusItem } from '../status.tsx';
import { showOnMap } from '../go-there.ts';
import { useEffect } from 'react';
import { useEscapeCloses, keyWords } from '../keys.ts';
import { useStore, store, type MenuItem } from '../store.ts';
import { askDate, renameEvent, takeDates } from '../timeline/acts.ts';
import { periodFromEvents } from '../period-acts.ts';
import { lookMenuItems } from '../looks-stage.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterTitle, chapterTree, homeChapter } from '../../domain/chapters.ts';
import { chapterNow } from '../chapter.ts';
import { eventFacts } from '../../domain/event-table.ts';
import { fromStore } from '../../core-time/index.ts';
import { undated } from '../../world-model/schema.ts';
import type { World } from '../../world-model/world.ts';
import { Icon, signed } from './Icon.tsx';
import { askNewGroup, deleteGroupAll, groupingItems } from '../group-things.ts';
import { heldWithin } from '../../domain/groups.ts';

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
  const ticks = m.items.some((it) => it !== 'divider' && 'label' in it && it.checked !== undefined);
  // (A menu of the menu bar stays under its name, never over the bar: one too long for the window scrolls.)
  const bar = !!m.bar;
  // (scale-20) A long menu (one line per chapter) scrolls inside the window, so its last items (Delete) stay in reach.
  const x = Math.min(m.x, window.innerWidth - 260), top = Math.max(4, m.y);
  return (
    <div className="context-menu" ref={(el) => { if (el && !bar) { el.style.top = `${Math.max(4, Math.min(m.y, window.innerHeight - 8 - el.offsetHeight))}px`; /* (D9008) A wide menu at the right edge, whole. */ el.style.left = `${Math.max(4, Math.min(x, window.innerWidth - 8 - el.offsetWidth))}px`; } }} style={{ left: x, top, maxHeight: bar ? window.innerHeight - top - 8 : window.innerHeight - 12, overflowY: 'auto' }} role="menu" data-testid="context-menu" onContextMenu={(e) => e.preventDefault()}>
      {m.title && <div className="menu-title">{m.title}</div>}
      {m.items.map((it, i) => it === 'divider' ? <hr key={i} />
        : 'heading' in it ? <div key={i} className="menu-heading">{it.heading}</div>
        : 'colours' in it ? <div key={i} className="menu-colours" role="group" aria-label="Colour" data-testid={it.testId}>
            {it.colours.map((c) => <button key={c} role="menuitemradio" aria-checked={c === it.now} aria-label={`Colour ${c}`} style={{ background: c }} onClick={() => { store.set({ menu: null }); it.run(c); }} />)}</div>
        : <button key={i} role={it.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'} aria-checked={it.checked} className={`${it.danger ? 'danger' : ''}${it.indent ? ' indent' : ''}`} disabled={it.disabled} data-testid={it.testId} onClick={() => { store.set({ menu: null }); it.run(); }}>
            {(ticks || it.checked !== undefined) && <span className="menu-check">{it.checked && <Icon name="check" size={12} />}</span>}{signed(it.label)}{it.note && <span className="menu-key menu-note">{it.note}</span>}{it.shortcut && <span className={`menu-key${it.note ? ' after' : ''}`}>{keyWords(it.shortcut)}</span>}
            {/* (D551, views-76) A greyed item says why. */}
            {it.disabled && it.why && <small className="menu-why">{it.why}</small>}
          </button>)}
    </div>
  );
}

/** Open a menu at the pointer. */
export function openMenu(e: { clientX: number; clientY: number; preventDefault: () => void }, items: MenuItem[], title?: string): void {
  e.preventDefault();
  lastMenu = { x: e.clientX, y: e.clientY };
  store.set({ menu: { x: e.clientX, y: e.clientY, items, title } });
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);

/** (D675) To the top of the Cast, or from it. */
export const pinItem = (w: World, kind: Pin['kind'], ids: string[]): MenuItem => {
  const on = ids.every((id) => isPinned(w, kind, id));
  return { label: on ? 'Unpin from the top of the Cast' : 'Pin to the top of the Cast', testId: 'menu-pin', run: () => store.execute((wd) => setPinned(wd, kind, ids, !on)) };
};

/** Actions for countries, factions, cities or characters (one or many). */
export function entityMenu(w: World, ids: string[]): MenuItem[] {
  const ents = ids.map((id) => w.get('entity', id)).filter((e): e is NonNullable<typeof e> => !!e);
  if (!ents.length) return [];
  const political = ents.filter((e) => e.type_id === 'polity' || e.type_id === 'faction');
  const items: MenuItem[] = [];
  // (D537, history-49) The everyday ones first, for one: draw its land (or place it), rename, colour, show on the map.
  if (ents.length === 1) {
    const e = ents[0], country = political.length === 1, history = store.pageNow() === 'history';
    if (country) items.push({ label: history ? 'Draw its land' : 'Draw its land in History ↗', testId: 'menu-draw-land', run: () => {
      if (!history) store.jumpTo('history');
      store.set({ selection: { kind: 'entity', id: e.id }, multi: null, paintValue: e.id, tool: store.tool === 'polygon' || store.tool === 'pen' ? store.tool : 'lasso' });
    } });
    else if (e.type_id === 'settlement' || e.type_id === 'character') items.push({ label: history ? 'Place it on the map' : 'Place it on the map in History ↗', testId: 'menu-place', run: () => {
      if (!history) store.jumpTo('history');
      store.set({ selection: { kind: 'entity', id: e.id }, multi: null, placeValue: e.id, tool: 'place' });
    } });
    items.push({ label: 'Rename…', shortcut: 'F2', testId: 'menu-rename', run: async () => {
      const name = await store.askText('Rename', `New name of ${e.name} (for a name at a date only, use Names over time in Properties)`, e.name, 'Rename');
      if (name?.trim() && name.trim() !== e.name) store.execute((wd) => cmd.updateEntity(wd, e.id, { name: name.trim() }));
    } });
    if (country) items.push({ label: 'Colour…', testId: 'menu-colour', run: () => {
      store.set({ selection: { kind: 'entity', id: e.id }, multi: null });
      // (The colour well opened straight away, where the Looks panel shows it.)
      store.openPanel('looks');
      setTimeout(() => (document.querySelector('input[type=color][data-testid=entity-color]') as HTMLInputElement | null)?.click(), 80);
    } });
    items.push({ label: 'Show on the map', testId: 'menu-show-on-map', run: () => showOnMap('entity', e.id) });
  }
  items.push(pinItem(w, 'entity', ents.map((e) => e.id)), statusItem('entity', ents.map((e) => e.id)), 'divider');
  if (political.length) {
    const hidden = political.filter((e) => cmd.entityStyle(e).label?.hidden).length;
    const pids = political.map((e) => e.id);
    // (D533, looks-11) The look copied, and pasted onto every country chosen.
    items.push(...lookMenuItems(political[political.length - 1].id, political.map((e) => e.id)), 'divider');
    // (D538, history-106) One country: "its label".
    if (hidden < political.length) items.push({ label: political.length === 1 ? 'Hide its label' : 'Hide labels', run: () => store.execute((wd) => cmd.setLabelsHidden(wd, pids, true)), testId: 'menu-hide-labels' });
    if (hidden > 0) items.push({ label: political.length === 1 ? 'Show its label' : 'Show labels', run: () => store.execute((wd) => cmd.setLabelsHidden(wd, pids, false)), testId: 'menu-show-labels' });
    const pictured = political.filter((e) => cmd.entityStyle(e).fill?.asset);
    const off = pictured.filter((e) => cmd.entityStyle(e).fill?.off).length;
    if (pictured.length && off < pictured.length) items.push({ label: 'Use colours (pictures off)', run: () => store.execute((wd) => cmd.setFillsShown(wd, pids, false)), testId: 'menu-pictures-off' });
    if (off > 0) items.push({ label: 'Show their pictures again', run: () => store.execute((wd) => cmd.setFillsShown(wd, pids, true)), testId: 'menu-pictures-on' });
    // Locking (D87): their land and borders stay as they are until unlocked.
    const locked = political.filter((e) => cmd.isLocked(w, e.id)).length;
    if (locked < political.length) items.push({ label: 'Lock land and borders', run: () => store.execute((wd) => cmd.setLocked(wd, pids, true)), testId: 'menu-lock' });
    if (locked > 0) items.push({ label: 'Unlock', run: () => store.execute((wd) => cmd.setLocked(wd, pids, false)), testId: 'menu-unlock' });
    const others = w.all('entity').filter((e) => (e.type_id === 'polity' || e.type_id === 'faction') && !pids.includes(e.id) && !cmd.isLocked(w, e.id)).map((e) => e.id);
    if (others.length) items.push({ label: `Lock all the others (${others.length})`, run: () => store.execute((wd) => cmd.setLocked(wd, others, true)), testId: 'menu-lock-others' });
  }
  const countries = ents.filter((e) => e.type_id === 'polity' || e.type_id === 'faction');
  if (countries.length >= 2) items.push({ label: `Merge into one…`, testId: 'menu-merge', run: () => store.set({ dialog: 'merge', mergeIds: countries.map((e) => e.id) }) });
  items.push(...groupingItems(ents.map((e) => ({ on: 'entity', id: e.id }))));
  // (D441) One country or city: its own maps, a new map of it, a map linked to it.
  if (ents.length === 1) items.push(...thingMenuItems({ entity: ents[0].id }));
  items.push('divider');
  // (D499, scale-21) The title above already names it: the line says what it does, not the name again.
  items.push({ label: ents.length === 1 ? `Delete this ${ents[0].type_id === 'settlement' ? 'city' : ents[0].type_id === 'character' ? 'character' : ents[0].type_id === 'polity' || ents[0].type_id === 'faction' ? 'country' : 'one'}` : `Delete ${ents.length}`, danger: true, testId: 'menu-delete', run: () => deleteEntitiesAsked(ents.map((e) => e.id)) });
  return items;
}

/**
 * (D537, history-90) Deleting works one way everywhere: at once, as the Delete key does, with a short note
 * "Deleted … · Undo" (Undo brings everything back, land included). `_ask` is kept for its callers; nothing asks.
 */
export function deleteEntitiesAsked(ids: string[], _ask = true): void {
  const w = store.world!;
  const names = ids.map((id) => w.get('entity', id)?.name).filter(Boolean);
  if (!names.length) return;
  const what = names.length === 1 ? `“${names[0]}”` : `${names.length}`;
  if (!store.did((wd) => cmd.deleteEntities(wd, ids))) return;
  store.set({ selection: null, multi: null });
  deletedNote(what);
}

/** (D537) The note after a deletion: what went, and Undo. */
export function deletedNote(what: string): void {
  store.result(`Deleted ${what}`, { label: 'Undo', run: () => store.undo() });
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
      if (it !== 'divider' && 'label' in it && /^Delete|^New group|^Move to|^Another group|^Take out/.test(it.label)) continue;
      if (it === 'divider' || !('label' in it)) continue;
      items.push(it);
    }
  }
  items.push('divider');
  items.push({ label: 'Rename group…', testId: 'menu-rename-group', run: async () => {
    const name = await store.askText('Rename group', 'New name of the group', g.name, 'Rename');
    if (name && name !== g.name) store.execute((wd) => cmd.renameEntityGroup(wd, groupId, name));
  } });
  items.push(...groupingItems([{ on: 'group', id: groupId }]).filter((x) => x === 'divider' || !('label' in x) || x.testId !== 'menu-new-group').slice(1));
  items.push({ label: 'New group in it…', testId: 'menu-new-group-in', run: () => void askNewGroup([], groupId) });
  items.push({ label: 'Delete group only', testId: 'menu-delete-group', run: () => store.execute((wd) => cmd.deleteEntityGroup(wd, groupId)) });
  const h = heldWithin(w, groupId), n = h.entities.length + h.features.length + h.strikes.length;
  if (n) items.push({ label: `Delete the group and the ${n} in it`, danger: true, testId: 'menu-delete-group-all', run: () => deleteGroupAll(groupId) });
  return items;
}

/** Actions for events (one or many). */
/** (D521, timeline-69, -89) The chapters, ticked where the events are in them: a click adds them or takes them out. With
 *  many, only those they are in, and the one entered; the rest behind "Another chapter…" (`all`: every one of them). */
export function groupItems(w: World, ids: string[], all = false): MenuItem[] {
  const tree = chapterTree(w);
  if (!tree.length) return [];
  const items: MenuItem[] = all ? [] : [{ heading: 'Chapters' }], now = chapterNow(), few = !all && tree.length > 9;
  const shown = few ? tree.filter((n) => n.id === now || ids.some((id) => cmd.groupsOfEvent(w, id).includes(n.id))) : tree;
  for (const n of shown) {
    const g = n.row, every = ids.every((id) => cmd.groupsOfEvent(w, id).includes(g.id));
    items.push({ label: few && n.depth ? chapterTitle(w, g.id) : g.name, checked: every, indent: !few && n.depth > 0, note: n.theme ? 'theme' : undefined, testId: `menu-group-${g.name}`, run: () => {
      if (!every) { store.execute((wd) => cmd.addEventsToGroup(wd, ids, g.id)); return; }
      store.beginGesture();
      for (const id of ids) store.execute((wd) => cmd.setEventGroups(wd, id, cmd.groupsOfEvent(wd, id).filter((x) => x !== g.id)));
      store.endGesture(false, `Out of "${g.name}"`);
    } });
  }
  // (It opens where this one is.)
  if (few) items.push({ label: 'Another chapter…', testId: 'menu-other-chapter', run: () => openHere(() => groupItems(store.world!, ids, true), 'Chapters') });
  return items;
}
let lastMenu = { x: 0, y: 0 };
/** (D676) Another menu where the one just used stood (what one of its lines asks). */
export function openHere(items: () => MenuItem[], title: string): void { const at = lastMenu; setTimeout(() => store.set({ menu: { ...at, items: items(), title } }), 0); }

export function eventMenu(w: World, ids: string[]): MenuItem[] {
  const evs = ids.map((id) => w.get('event', id)).filter((e): e is NonNullable<typeof e> => !!e);
  if (!evs.length) return [];
  const items: MenuItem[] = [];
  // (D537, history-50) Recording into it first, in History (else only in its Properties).
  if (evs.length === 1 && !undated(evs[0]) && store.pageNow() === 'history') {
    const on = store.recordEventId === evs[0].id;
    items.push({ label: on ? 'Stop recording into it' : 'Record into this event', testId: 'menu-record-into', run: () => store.recordInto(on ? null : evs[0].id) });
  }
  // (D689) With no date yet: it stands nowhere in time, and nothing can be drawn in it.
  const dated = evs.filter((e) => !undated(e)), one = evs.length === 1 && dated.length === 1, bare = dated.filter((e) => !eventFacts(w).get(e.id)?.drawn);
  if (evs.length === 1 && !one) items.push({ label: 'Give it a date', ...(store.pageNow() === 'timeline' && store.timelineAs === 'list' ? { shortcut: 'Ctrl+Enter' } : {}), testId: 'menu-event-date', run: () => askDate(evs[0].id) });
  if (one) items.push({ label: 'Go to its start', // (D524, timeline-149) apart from 'Go to the date clicked'
     run: () => store.set({ time: fromStore(evs[0].start_day, evs[0].start_ms), selection: { kind: 'event', id: evs[0].id }, multi: null }) });
  // (D521, timeline-70) Rename and Draw in History from the menu.
  if (evs.length === 1) {
    items.push({ label: 'Rename', shortcut: 'F2', testId: 'menu-event-rename', run: () => renameEvent(evs[0].id) });
    if (one && store.pageNow() !== 'history') items.push({ label: 'Draw in History ↗', testId: 'menu-event-draw', run: () => store.drawInHistory(evs[0].id) });
  }
  if (one && store.pageNow() === 'history') items.push({ label: 'Show on the map', testId: 'menu-event-show', run: () => showOnMap('event', evs[0].id) });
  // (D521, timeline-54) The chosen brought into view on the timeline.
  if (dated.length) items.push({ label: evs.length === 1 ? 'Zoom to it' : 'Zoom to them', shortcut: 'F', testId: 'menu-zoom-chosen', run: () => store.zoomTimelineTo(evs.map((e) => e.id)) });
  // (D242, D688) So many days, months or years later or earlier, together. (The window moves what is chosen.)
  if (dated.length) items.push({ label: 'Move by…', note: 'days, months or years', testId: 'menu-move-events', run: () => store.set({ ...(evs.every((e) => store.chosen('event').includes(e.id)) ? {} : { selection: { kind: 'event', id: evs[0].id }, multi: evs.length > 1 ? { kind: 'event', ids: evs.map((e) => e.id) } : null }), dialog: 'move-events' }) });
  if (bare.length && bare.length === evs.length) items.push({ label: evs.length === 1 ? 'Take its date away' : 'Take their dates away', note: evs.length === 1 ? 'no date yet, in its place' : 'no date yet, in their places', testId: 'menu-event-undate', run: () => takeDates(bare.map((e) => e.id)) });
  items.push(keyItem(evs.map((e) => e.id)), statusItem('event', evs.map((e) => e.id)));
  // (D521, timeline-69) The chapters ticked where the events are in them: a click adds or takes out.
  items.push(...groupItems(w, evs.map((e) => e.id)));
  // (D521, timeline-68) A new chapter made straight from the events chosen; inside the one they are all in (D673: a
  // campaign out of a reign stays part of it).
  items.push({ label: evs.length === 1 ? 'New chapter from it…' : `New chapter from these ${evs.length}…`, testId: 'menu-new-group-from', run: async () => {
    const homes = new Set(evs.map((e) => homeChapter(w, e.id))), parent = homes.size === 1 ? [...homes][0] ?? '' : '';
    const name = await store.askText('New chapter', parent ? `Its name (it goes inside “${w.get('event_group', parent)?.name}”, where they are now)` : 'Its name (a war, a dynasty, a region)', '', 'Create chapter');
    if (!name?.trim()) return;
    store.beginGesture();
    const id = store.execute((wd) => cmd.createEventGroup(wd, name.trim(), undefined, { parent }));
    if (id) store.execute((wd) => cmd.moveToChapter(wd, evs.map((e) => e.id), id));
    store.endGesture(false, `New chapter "${name.trim()}"`);
    if (id && store.eventFilter) store.set({ eventFilter: [...store.eventFilter, id] });
  } });
  // (D658, D687) A period from the first of them to the last (or as long as one lasts), that stays where they are.
  if (dated.length > 1 || (dated.length && dated[0].end_day !== null)) items.push({ label: evs.length === 1 ? 'New period from it…' : `New period from these ${dated.length}…`, note: evs.length === 1 ? 'as long as it lasts' : 'from the first to the last', testId: 'menu-new-period-from', run: () => periodFromEvents(dated.map((e) => e.id)) });
  items.push('divider');
  // (A hand-over to Presentation, D245: "Make a shot of these events".)
  if (dated.length) items.push({ label: evs.length === 1 ? 'Make a shot of it ↗' : dated.length === 1 ? 'Make a shot of the one with a date ↗' : `Make a shot of these ${dated.length} events ↗`, testId: 'menu-shot-of-events', run: () => store.shotOfEvents(dated.map((e) => e.id)) });
  items.push({ label: evs.length === 1 ? 'Delete this event' : `Delete ${evs.length} events`, danger: true, testId: 'menu-delete-events', run: () => deleteEventsAsked(evs.map((e) => e.id), false) }); // (D520, timeline-53: as the Delete key, no question)
  return items;
}

/** (D537, history-90) At once, with "Deleted … · Undo", as the Delete key. */
export function deleteEventsAsked(ids: string[], _ask = true): void {
  const w = store.world!;
  const evs = ids.map((id) => w.get('event', id)).filter(Boolean);
  if (!evs.length) return;
  if (!store.did((wd) => cmd.deleteEvents(wd, ids))) return;
  store.set({ selection: null, multi: null, recordEventId: store.recordEventId && ids.includes(store.recordEventId) ? null : store.recordEventId });
  deletedNote(evs.length === 1 ? `the event “${evs[0]!.name}”` : `${evs.length} events`);
}

/** (D7005) Areas, lines and points taken out, one or many: one undo step, at once, as the rest. */
export function deleteFeaturesAsked(ids: string[]): void {
  const live = ids.filter((id) => store.world!.get('feature', id)), name = store.world!.get('feature', live[0] ?? '')?.name;
  if (!live.length || !store.did((wd) => cmd.deleteFeatures(wd, live))) return;
  store.set({ selection: null, multi: null });
  deletedNote(live.length === 1 ? `“${name}”` : `${live.length}`);
}

/** (D7009) Things of either table taken out together: one undo step, all or none of them. */
export function deleteThingsAsked(ids: string[]): void {
  const w = store.world!, ents = ids.filter((id) => w.get('entity', id)), shapes = ids.filter((id) => w.get('feature', id));
  if (!shapes.length) { deleteEntitiesAsked(ents); return; }
  if (!ents.length) { deleteFeaturesAsked(shapes); return; }
  if (!store.did((wd) => cmd.deleteThings(wd, ents, shapes))) return;
  store.set({ selection: null, multi: null });
  deletedNote(`${ents.length + shapes.length}`);
}

/** (D538, history-103) Actions for an area, line or point of the Areas list (and the map). */
export function featureMenu(w: World, ids: string[]): MenuItem[] {
  const id = ids[0], f = w.get('feature', id);
  if (!f) return [];
  if (ids.length > 1) return [statusItem('feature', ids), ...groupingItems(ids.map((x) => ({ on: 'feature', id: x }))), 'divider', { label: `Delete ${ids.length}`, danger: true, testId: 'menu-feature-delete', run: () => deleteFeaturesAsked(ids) }];
  const history = store.pageNow() === 'history';
  return [
    { label: 'Show on the map', testId: 'menu-feature-show', run: () => showOnMap('feature', id) },
    ...(history ? [{ label: 'Draw a new shape for it', testId: 'menu-feature-reshape', run: () => store.set({ selection: { kind: 'feature', id }, featureLayerId: f.layer_id, tool: 'feature', reshapeId: id }) } as MenuItem] : []),
    { label: 'Rename…', testId: 'menu-feature-rename', run: async () => {
      const name = await store.askText('Rename', `New name of ${f.name}`, f.name, 'Rename');
      if (name?.trim() && name.trim() !== f.name) store.execute((wd) => cmd.updateFeature(wd, id, { name: name.trim() }));
    } },
    pinItem(w, 'feature', [id]),
      statusItem('feature', [id]),
      ...groupingItems([{ on: 'feature', id }]),
    'divider',
    { label: 'Delete', danger: true, testId: 'menu-feature-delete', run: () => deleteFeaturesAsked([id]) },
  ];
}
