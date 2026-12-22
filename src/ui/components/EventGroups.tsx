// Chapters (event groups until D673; DECISIONS D8) in the interface: which of them the timeline shows, and the ticks
// that put an event in them.
import { Help } from './Help.tsx';
import { useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { useOverPanels } from '../over-panels.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterTree, isTheme } from '../../domain/chapters.ts';
import { eventFilterSet, inChapterNow } from '../chapter.ts';
import type { World } from '../../world-model/world.ts';
import { Icon } from './Icon.tsx';

/** The chapters in their order, each followed by those inside it; then the themes. */
export const sortedGroups = (w: World) => chapterTree(w).map((n) => n.row);
export { eventFilterSet } from '../chapter.ts';

/** Events shown: in the chapter entered, and not hidden by hand. */
export function eventVisible(w: World, eventId: string): boolean {
  return cmd.eventShown(w, eventId, eventFilterSet());
}

/** Events of the chapter entered that are hidden by hand. */
export const hiddenByHand = (w: World, eventId: string): boolean => !!store.eventFilter && inChapterNow(eventId) && !eventVisible(w, eventId);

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
  // (D524, timeline-102) Chapters counted without what is unsorted; that is named when it is the one hidden.
  const real = all.filter((g) => g !== cmd.UNGROUPED), shownReal = (s.eventFilter ?? []).filter((g) => g !== cmd.UNGROUPED).length;
  const summary = !s.eventFilter ? 'all' : shownReal === real.length ? 'all but Unsorted' : `${shownReal} of ${real.length}${s.eventFilter.includes(cmd.UNGROUPED) ? ' and Unsorted' : ''}`;
  // (starmap-79) Until there are chapters, a small "Chapters ▾".
  const label = groups.length || s.eventFilter ? `Chapters: ${summary}` : 'Chapters';
  return (
    <div className={`group-filter ${open ? 'open' : ''}`} data-testid="group-filter">
      <button className={`small ${s.eventFilter ? 'on' : ''}`} onClick={() => setOpen(!open)} title="Choose which chapters the timeline shows" data-testid="group-filter-button">
        {label} <Icon name="down" size={12} />
      </button>
      {/* (D575, timeline-51) A short show-and-hide list, each colour once; renaming, colours and deleting are the Chapters
          tab's ("Edit chapters…"), not said a second time here in other words. */}
      {open && <GroupPopover>
          <div className="group-actions">
            <button className="small" onClick={() => s.set({ eventFilter: null })} disabled={!s.eventFilter} title="Every chapter shown" data-testid="group-all">All</button>
            <button className="small" onClick={() => s.set({ eventFilter: [] })} title="No chapter shown" data-testid="group-none">None</button>
            <button className="small close icon-only" onClick={() => setOpen(false)} aria-label="Close"><Icon name="close" size={12} /></button>
          </div>
          {chapterTree(w).map(({ row: g, depth }) => (
            <div key={g.id} className="group-row" style={depth ? { paddingLeft: depth * 16 } : undefined}>
              <label className="check">
                <input type="checkbox" checked={chosen.has(g.id)} onChange={(e) => toggle(g.id, e.target.checked)} data-testid={`group-show-${g.name}`} />
                <span className="swatch" style={{ background: g.color }} />{g.name}
              </label>
              <span className="muted">{w.all('event_group_member').filter((m) => m.group_id === g.id).length}</span>
            </div>
          ))}
          <div className="group-row">
            <label className="check">
              <input type="checkbox" checked={chosen.has(cmd.UNGROUPED)} onChange={(e) => toggle(cmd.UNGROUPED, e.target.checked)} data-testid="group-show-ungrouped" />
              <span className="swatch" style={{ background: '#4f7ca8' }} />Unsorted
            </label>
          </div>
          <div className="group-new">
            <input placeholder="New chapter name" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} data-testid="new-group-name" />
            <button className="small" onClick={create} disabled={!newName.trim()} data-testid="new-group-create">+ Chapter</button>
          </div>
          <button className="small link" onClick={() => { setOpen(false); if (s.pageNow() !== 'timeline') s.setPage('timeline'); s.set({ storyBy: 'chapter' }); s.openPanel('story'); }} title="Rename, recolour, reorder or delete chapters in the Chapters tab" data-testid="group-edit">Edit chapters…</button>
      </GroupPopover>}
    </div>
  );
}

/** The chapters' popover, over the panels (not cut off by the timeline's). */
function GroupPopover({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement | null>(null);
  useOverPanels(box);
  return <div className="group-popover" ref={box} onPointerDown={(e) => e.stopPropagation()}>{children}</div>;
}

/** The chapters and themes an event is in, ticked: for an existing event (saved at once) or a new one (value and onChange). */
export function GroupChecks({ eventId, value, onChange }: { eventId?: string; value?: string[]; onChange?: (ids: string[]) => void }) {
  const s = useStore();
  const w = s.world!;
  const groups = chapterTree(w);
  const current = eventId ? cmd.groupsOfEvent(w, eventId) : value ?? [];
  const set = (ids: string[]) => {
    if (eventId) s.execute((wd) => cmd.setEventGroups(wd, eventId, ids));
    else onChange?.(ids);
  };
  // (starmap-151) A chapter is made here too, beside the event, and the event put in it.
  const [newName, setNewName] = useState('');
  const make = () => {
    if (!newName.trim()) return;
    const id = s.execute((wd) => cmd.createEventGroup(wd, newName));
    if (id) { setNewName(''); set([...current, id]); }
  };
  const maker = (
    <div className="row-form group-new">
      <input value={newName} placeholder="New chapter…" onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') make(); }} data-testid="event-new-group" />
      <button className="small" disabled={!newName.trim()} onClick={make} title={newName.trim() ? 'Make the chapter and put this event in it' : 'Type a name for the chapter first'}>+ Chapter</button>
    </div>
  );
  if (!groups.length) return <div data-testid="event-groups">{maker}</div>;
  return (
    <div className="group-checks" data-testid="event-groups">
      {groups.map(({ row: g, depth }) => (
        <label key={g.id} className="check" style={depth ? { paddingLeft: depth * 16 } : undefined}>
          <input type="checkbox" checked={current.includes(g.id)} data-testid={`event-group-${g.name}`}
            onChange={(e) => set(e.target.checked ? [...current, g.id] : current.filter((x) => x !== g.id))} />
          <span className="swatch" style={{ background: g.color }} />{g.name}{isTheme(g) && <span className="muted"> · theme</span>}
        </label>
      ))}
      {maker}
    </div>
  );
}
