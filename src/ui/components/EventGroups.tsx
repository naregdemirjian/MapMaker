// Event groups in the interface (DECISIONS D8): the timeline's group filter (where groups are also
// created, renamed, recoloured and deleted) and the group checkboxes of an event.
import { useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { useOverPanels } from '../over-panels.ts';
import * as cmd from '../../domain/commands.ts';
import type { World } from '../../world-model/world.ts';

export const sortedGroups = (w: World) => w.all('event_group').sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));

/** The groups the filter shows, as a set (null: every event). */
export function eventFilterSet(): Set<string> | null {
  return store.eventFilter ? new Set(store.eventFilter) : null;
}

/** Events shown under the current group filter. */
export function eventVisible(w: World, eventId: string): boolean {
  return cmd.eventShown(w, eventId, eventFilterSet());
}

export function GroupFilter() {
  const s = useStore();
  const w = s.world!;
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const groups = sortedGroups(w);
  const all = [...groups.map((g) => g.id), cmd.UNGROUPED];
  const chosen = new Set(s.eventFilter ?? all);
  const toggle = (id: string, on: boolean) => {
    const next = all.filter((g) => (g === id ? on : chosen.has(g)));
    s.set({ eventFilter: next.length === all.length ? null : next });
  };
  const create = () => {
    if (!newName.trim()) return;
    const id = s.execute((wd) => cmd.createEventGroup(wd, newName));
    if (id) { setNewName(''); if (s.eventFilter) s.set({ eventFilter: [...s.eventFilter, id] }); }
  };
  // (D524, timeline-102) Groups counted without "Other events" (not a group); it is named when it is the one hidden.
  const real = all.filter((g) => g !== cmd.UNGROUPED), shownReal = (s.eventFilter ?? []).filter((g) => g !== cmd.UNGROUPED).length;
  const summary = !s.eventFilter ? 'All events' : shownReal === real.length ? 'all groups, not Other events' : `${shownReal} of ${real.length} groups${s.eventFilter.includes(cmd.UNGROUPED) ? ' and Other events' : ''}`;
  // (starmap-79) Until there are groups, a small "Groups ▾".
  const label = groups.length || s.eventFilter ? `Groups: ${summary} ▾` : 'Groups ▾';
  return (
    <div className={`group-filter ${open ? 'open' : ''}`} data-testid="group-filter">
      <button className={`small ${s.eventFilter ? 'on' : ''}`} onClick={() => setOpen(!open)} title="Choose which groups of events the timeline shows" data-testid="group-filter-button">
        {label}
      </button>
      {open && <GroupPopover>
          <div className="group-actions">
            <button className="small" onClick={() => s.set({ eventFilter: null })}>Show all</button>
            <button className="small" onClick={() => s.set({ eventFilter: [] })}>Show none</button>
            <button className="small close" onClick={() => setOpen(false)} aria-label="Close">×</button>
          </div>
          {groups.map((g) => (
            <div key={g.id} className="group-row">
              <label className="check">
                <input type="checkbox" checked={chosen.has(g.id)} onChange={(e) => toggle(g.id, e.target.checked)} data-testid={`group-show-${g.name}`} />
                <span className="swatch" style={{ background: g.color }} />{g.name}
              </label>
              <span className="muted">{w.all('event_group_member').filter((m) => m.group_id === g.id).length}</span>
              <input type="color" value={g.color} title="Colour" onChange={(e) => s.execute((wd) => cmd.updateEventGroup(wd, g.id, { color: e.target.value }))} />
              <button className="small" title="Rename" onClick={async () => { const n = await s.askText('Rename group', 'New name of the group', g.name, 'Rename'); if (n && n !== g.name) s.execute((wd) => cmd.updateEventGroup(wd, g.id, { name: n })); }}>Rename</button>
              <button className="small danger" title="Delete the group (its events stay)" onClick={() => {
                // (D520, timeline-53) As the Groups tab's ✕: at once, with a note that Undo brings it back.
                s.execute((wd) => cmd.deleteEventGroup(wd, g.id));
                if (s.eventFilter) s.set({ eventFilter: s.eventFilter.filter((x) => x !== g.id) });
                s.result(`The group "${g.name}" deleted: its events stay (Undo brings it back).`);
              }}>Delete</button>
            </div>
          ))}
          <div className="group-row">
            <label className="check">
              <input type="checkbox" checked={chosen.has(cmd.UNGROUPED)} onChange={(e) => toggle(cmd.UNGROUPED, e.target.checked)} data-testid="group-show-ungrouped" />
              <span className="swatch" style={{ background: '#4f7ca8' }} />Other events (in no group)
            </label>
          </div>
          <div className="group-new">
            <input placeholder="New group, e.g. a country, a war or a region" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} data-testid="new-group-name" />
            <button className="small" onClick={create} data-testid="new-group-create">Add</button>
          </div>
          <p className="muted">The filter only changes which events are listed; the map always shows the full history.</p>
      </GroupPopover>}
    </div>
  );
}

/** The groups' popover, over the panels (not cut off by the timeline's). */
function GroupPopover({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement | null>(null);
  useOverPanels(box);
  return <div className="group-popover" ref={box} onPointerDown={(e) => e.stopPropagation()}>{children}</div>;
}

/** Group checkboxes: for an existing event (saved at once) or a new one (value and onChange). */
export function GroupChecks({ eventId, value, onChange }: { eventId?: string; value?: string[]; onChange?: (ids: string[]) => void }) {
  const s = useStore();
  const w = s.world!;
  const groups = sortedGroups(w);
  const current = eventId ? cmd.groupsOfEvent(w, eventId) : value ?? [];
  const set = (ids: string[]) => {
    if (eventId) s.execute((wd) => cmd.setEventGroups(wd, eventId, ids));
    else onChange?.(ids);
  };
  // (starmap-151) A group is made here too, beside the event, and the event put in it.
  const [newName, setNewName] = useState('');
  const make = () => {
    if (!newName.trim()) return;
    const id = s.execute((wd) => cmd.createEventGroup(wd, newName));
    if (id) { setNewName(''); set([...current, id]); }
  };
  const maker = (
    <div className="row-form group-new">
      <input value={newName} placeholder="New group…" onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') make(); }} data-testid="event-new-group" />
      <button className="small" disabled={!newName.trim()} onClick={make} title={newName.trim() ? 'Make the group and put this event in it' : 'Type a name for the group first'}>+ Group</button>
    </div>
  );
  if (!groups.length) return <div data-testid="event-groups">{maker}</div>;
  return (
    <div className="group-checks" data-testid="event-groups">
      {groups.map((g) => (
        <label key={g.id} className="check">
          <input type="checkbox" checked={current.includes(g.id)} data-testid={`event-group-${g.name}`}
            onChange={(e) => set(e.target.checked ? [...current, g.id] : current.filter((x) => x !== g.id))} />
          <span className="swatch" style={{ background: g.color }} />{g.name}
        </label>
      ))}
      {maker}
    </div>
  );
}
