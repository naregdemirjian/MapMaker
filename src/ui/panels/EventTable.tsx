// The table of events (S6, D242): in the Timeline studio, a tab beside the timeline ("Tracks" and "Table"). The events
// of the timeline viewed, under their groups as chapters (in the groups' order; those in none last), sorted by date:
// drawn or not yet (planned), dates, name, type, groups, who they involve, their changes, the shots over them. A cell
// is changed in place (double-click a name or a date, choose a type); a row chosen is the event selected (Ctrl and
// Shift choose several); right-click as in the lists. Its tools: a new event; the dates of the chosen moved together;
// a list of events read from a CSV file (planned, nothing drawn yet) and the table written as one.
import { Fragment, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { chapterKey } from './EventOutline.tsx';
import * as cmd from '../../domain/commands.ts';
import { eventsHere } from '../events-here.ts';
import { eventVisible, sortedGroups } from '../components/EventGroups.tsx';
import { nameMatches } from '../name-match.ts';
import { calendarNow } from '../calendar-now.ts';
import { DateField } from '../inputs.tsx';
import { TypeSelect, TypeDot } from '../components/EventTypes.tsx';
import { openMenu, eventMenu, groupItems } from '../components/ContextMenu.tsx';
import { eventFacts, changesText, involvesText, shotsOver, eventsCsv, parseEventsCsv } from '../../domain/event-table.ts';
import { fromStore, type Instant } from '../../core-time/index.ts';
import type { EventRow } from '../../world-model/schema.ts';
import { Icon, Fold } from '../components/Icon.tsx';

type Cell = { id: string; col: 'name' | 'start' | 'end' | 'type' };

export function EventTablePanel() {
  const s = useStore();
  const w = s.world!;
  // (D576, timeline-103) One find text with the Timeline (which dims) and the Outline (which hides).
  const find = s.timelineFind, setFind = (v: string) => s.set({ timelineFind: v });
  // (D576, timeline-127) Sorted by a click on a column's heading (again: the other way); by date at first.
  const [sort, setSort] = useState<{ col: 'start' | 'end' | 'name' | 'type' | 'changes'; up: boolean }>({ col: 'start', up: true });
  const importBox = useRef<HTMLInputElement | null>(null);
  const [shotsCol, setShotsCol] = useState(() => { try { return !!localStorage.getItem('mapmaker.table.shots'); } catch { return false; } });
  const [editing, setEditing] = useState<Cell | null>(null);
  const [shift, setShift] = useState<{ n: string; unit: 'year' | 'month' | 'day'; later?: boolean } | null>(null);
  const cal = calendarNow();
  const facts = eventFacts(w);
  const groups = sortedGroups(w);
  // (D522, scale-13) The filter matches who takes part too: 'Kenya' lists every event Kenya is in.
  const involvedMatch = (e: EventRow) => { const f = facts.get(e.id); return !!f && nameMatches(involvesText(w, f.involves, 999, (id) => s.engine?.nameAt(id, fromStore(e.start_day, e.start_ms))), find); };
  const events = eventsHere().filter((e) => eventVisible(w, e.id) && (!find.trim() || nameMatches(e.name, find) || involvedMatch(e)));
  // (Each event's groups found once, in the groups' order: a table of thousands draws at once.)
  const order = new Map(groups.map((g, i) => [g.id, i]));
  const member = new Map<string, string[]>();
  for (const m of w.all('event_group_member')) { const l = member.get(m.event_id); if (l) l.push(m.group_id); else member.set(m.event_id, [m.group_id]); }
  for (const l of member.values()) l.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  const groupsOf = (id: string) => member.get(id) ?? [];
  // Chapters: each group's events (an event in several, under the first), then those in none.
  const chapterOf = (e: EventRow) => groupsOf(e.id)[0] ?? '';
  const nChanges = (e: EventRow) => (facts.get(e.id)?.changes ?? []).reduce((a, [, n]) => a + n, 0);
  const typeName = (e: EventRow) => w.get('event_type', e.type_id)?.name ?? 'Event';
  const sortKey = (a: EventRow, b: EventRow): number => {
    switch (sort.col) {
      case 'end': return (a.end_day ?? a.start_day) - (b.end_day ?? b.start_day) || (a.end_ms ?? a.start_ms) - (b.end_ms ?? b.start_ms);
      case 'name': return a.name.localeCompare(b.name);
      case 'type': return typeName(a).localeCompare(typeName(b));
      case 'changes': return nChanges(a) - nChanges(b);
      default: return a.start_day - b.start_day || a.start_ms - b.start_ms;
    }
  };
  const sorted = sort.col === 'start' && sort.up ? events : [...events].sort((a, b) => (sort.up ? 1 : -1) * sortKey(a, b) || a.start_day - b.start_day);
  const chapters = [...groups.map((g) => ({ id: g.id, name: g.name, color: g.color })), { id: '', name: 'Other events', color: '#4f7ca8' }]
    .map((c) => ({ ...c, rows: sorted.filter((e) => chapterOf(e) === c.id) }))
    .filter((c) => c.rows.length);
  // (D501, scale-24) A group's heading clicked folds its events (the same fold in the Outline); a filter shows all.
  const shut = (id: string) => !find.trim() && s.collapsed.includes(chapterKey(id));
  const ids = chapters.flatMap((c) => (shut(c.id) ? [] : c.rows.map((e) => e.id)));
  const chosen = new Set(s.chosen('event'));
  const atEvent = (e: EventRow) => (id: string) => s.engine?.nameAt(id, fromStore(e.start_day, e.start_ms));
  const date = (e: EventRow, end: boolean): Instant | null => (end ? (e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : null) : fromStore(e.start_day, e.start_ms));
  const show = (t: Instant | null, e: EventRow) => (t ? cal.format(t, e.precision === 'year' ? 'year' : 'day') : '');
  const span = (rows: EventRow[]) => {
    const a = rows.reduce((m, e) => (e.start_day < m.start_day ? e : m), rows[0]), z = rows.reduce((m, e) => { const t = date(e, true) ?? date(e, false)!; return !m || t.day > m.day ? t : m; }, null as Instant | null);
    return `${cal.format(date(a, false)!, 'year')}${z && z.day !== a.start_day ? ` to ${cal.format(z, 'year')}` : ''}`;
  };
  const head = (col: typeof sort.col, label: string) => (
    <th data-looks="" className={`et-sortable ${sort.col === col ? 'sorted' : ''}`} onClick={() => setSort(sort.col === col ? { col, up: !sort.up } : { col, up: true })} aria-sort={sort.col === col ? (sort.up ? 'ascending' : 'descending') : 'none'} title="Click to sort by this column (again: the other way)" data-testid={`et-sort-${col}`}>
      {label}{sort.col === col && <> <Icon name={sort.up ? 'up' : 'down'} size={12} /></>}
    </th>
  );
  const save = (id: string, patch: Parameters<typeof cmd.updateEvent>[2]) => { setEditing(null); s.execute((wd) => cmd.updateEvent(wd, id, patch)); };
  const exportList = () => {
    const blob = new Blob([eventsCsv(w, events, cal, (id) => groupsOf(id).map((g) => w.get('event_group', g)?.name ?? '').filter(Boolean))], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'events.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  };
  const importList = async (file: File | undefined) => {
    if (!file) return;
    const { events: list, errors } = parseEventsCsv(await file.text(), cal);
    if (list.length) {
      const made = s.execute((wd) => cmd.importEvents(wd, list));
      if (made) s.result(`${made.length === 1 ? 'One event' : `${made.length} events`} added from "${file.name}", nothing drawn into ${made.length === 1 ? 'it' : 'them'} yet.`);
    }
    if (errors.length) s.toast(`${errors.length === 1 ? 'A line' : `${errors.length} lines`} of "${file.name}" could not be read: ${errors.slice(0, 2).join(' ')}${errors.length > 2 ? ' …' : ''}`, 'error');
  };
  const doShift = () => {
    if (!shift) return;
    // (D523, timeline-145) Earlier or later chosen in words; a minus sign typed still counts.
    const n = Math.round(Number(shift.n)) * (shift.later === false ? -1 : 1);
    if (s.execute((wd) => cmd.shiftEvents(wd, [...chosen], shift.unit, n, cal)) !== undefined || n === 0) setShift(null);
  };
  return (
    <div className="event-table-panel" data-testid="event-table">
      <div className="et-tools">
        <button className="small plan-hide" onClick={() => s.set({ dialog: 'new-event' })} data-testid="et-new" title="A new event (its changes are drawn in History)">+ Event</button>
        <button className="small plan-hide" disabled={!chosen.size} onClick={() => setShift(shift ? null : { n: '1', unit: 'year', later: true })} data-testid="et-shift" title={chosen.size ? 'The events chosen moved together, each keeping its length' : 'Choose events first (tick them, or click and Shift+click rows): then they can be moved together'}>Shift dates…</button>
        {/* (D524, timeline-129, -125) Lists in and out, and the Shots column, behind the Table's ☰. */}
        <input ref={importBox} type="file" hidden accept=".csv,text/csv,text/plain" onChange={(ev) => { void importList(ev.target.files?.[0]); ev.target.value = ''; }} data-testid="et-import" />
        <button className="small icon-only plan-hide" title="More: import or export a list, columns" aria-label="More" data-testid="et-more" onClick={(e) => openMenu(e, [
          { label: 'Import a list (CSV)…', run: () => importBox.current?.click(), testId: 'et-import-menu' },
          { label: 'Export the list (CSV)', run: exportList, disabled: !events.length, testId: 'et-export' },
          'divider', { heading: 'Columns' },
          { label: 'Shots', checked: shotsCol, run: () => { const v = !shotsCol; setShotsCol(v); try { localStorage.setItem('mapmaker.table.shots', v ? '1' : ''); } catch { /* storage may be unavailable */ } }, testId: 'et-col-shots' },
        ])}><Icon name="menu" /></button>
        <input type="search" data-looks="" className="et-find" placeholder="Filter by name or who takes part" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setFind('')} data-testid="et-filter" aria-label="Filter the table by name or who takes part" />
      </div>
      {shift && (
        <div className="et-shift plan-away" data-testid="et-shift-form">
          Move the {chosen.size === 1 ? 'event chosen' : `${chosen.size} events chosen`} by
          <input type="number" step={1} min={0} value={shift.n} onChange={(e) => setShift({ ...shift, n: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && doShift()} data-testid="et-shift-n" />
          <select value={shift.unit} onChange={(e) => setShift({ ...shift, unit: e.target.value as 'year' | 'month' | 'day' })} data-testid="et-shift-unit">
            <option value="year">years</option><option value="month">months</option><option value="day">days</option>
          </select>
          <select value={shift.later === false ? 'earlier' : 'later'} onChange={(e) => setShift({ ...shift, later: e.target.value === 'later' })} data-testid="et-shift-way"><option value="later">later</option><option value="earlier">earlier</option></select>
          <button className="small primary" onClick={doShift} data-testid="et-shift-apply">Move</button>
          <button className="small" onClick={() => setShift(null)}>Cancel</button>
        </div>
      )}
      <div className="et-scroll">
        <table className="et">
          <thead>
            <tr><th title="✓: something is drawn into it. A dashed square: planned, nothing drawn into it yet (dashed bars and rings on the timeline, dashed squares in the Outline, “to draw” here)" className="et-drawn-head">Drawn</th>{head('start', 'Starts')}{head('end', 'Ends')}{head('name', 'Event')}{head('type', 'Type')}<th>Groups</th><th>Involves</th>{head('changes', 'Changes')}{shotsCol && <th title="Shots showing some of its time">Shots</th>}</tr>
          </thead>
          <tbody>
            {chapters.map((c) => (
              <Fragment key={c.id || 'none'}>
                <tr className="et-chapter" data-looks="" data-testid={`et-chapter-${c.name}`} onClick={() => store.toggleCollapsed(chapterKey(c.id))} title={shut(c.id) ? 'Open: show its events' : 'Fold: hide its events'} aria-expanded={!shut(c.id)}>
                  <td colSpan={shotsCol ? 9 : 8}><span className="twisty" aria-hidden="true"><Fold open={!shut(c.id)} /></span><span className="swatch" style={{ background: c.color }} /> <b>{c.name}</b> <span className="muted">· {span(c.rows)} · {c.rows.length} event{c.rows.length === 1 ? '' : 's'}</span></td>
                </tr>
                {!shut(c.id) && c.rows.map((e) => {
                  const f = facts.get(e.id);
                  const edit = (col: Cell['col']) => editing?.id === e.id && editing.col === col;
                  return (
                    <tr key={e.id} className={`${chosen.has(e.id) ? 'sel' : ''} ${e.variant_group && !e.variant_active ? 'dim' : ''}`} data-testid={`et-row-${e.name}`} data-looks="" data-drop={`event:${e.id}`}
                      onClick={(ev) => { if ((ev.target as HTMLElement).closest('input, select, button')) return; s.pick('event', e.id, ev, ids); if (!ev.ctrlKey && !ev.metaKey && !ev.shiftKey) s.setTime(fromStore(e.start_day, e.start_ms)); }}
                      onContextMenu={(ev) => { const cur = s.chosen('event'); const sel = cur.includes(e.id) ? cur : [e.id]; if (!cur.includes(e.id)) s.pick('event', e.id, {}, ids); openMenu(ev, eventMenu(store.world!, sel), sel.length === 1 ? e.name : `${sel.length} events`); }}>
                      <td className="et-drawn">{f ? <span className="et-yes" title={`${f.drawn} change${f.drawn === 1 ? '' : 's'} drawn`}><Icon name="check" size={12} /></span> : <span className="et-planned" title="Planned: nothing drawn into it yet" />}</td>
                      <td className="et-date" onDoubleClick={() => setEditing({ id: e.id, col: 'start' })}>
                        {edit('start') ? <DateField value={date(e, false)} onChange={(t) => t && save(e.id, { start: t })} testId="et-edit-start" /> : show(date(e, false), e)}
                      </td>
                      <td className="et-date" onDoubleClick={() => setEditing({ id: e.id, col: 'end' })}>
                        {edit('end') ? <DateField value={date(e, true)} allowEmpty onChange={(t) => save(e.id, { end: t })} testId="et-edit-end" /> : show(date(e, true), e)}
                      </td>
                      <td className="et-name" onDoubleClick={() => setEditing({ id: e.id, col: 'name' })} title="Double-click to rename">
                        {edit('name')
                          ? <input autoFocus defaultValue={e.name} onBlur={(ev) => { const v = ev.target.value.trim(); if (v && v !== e.name) save(e.id, { name: v }); else setEditing(null); }}
                              onKeyDown={(ev) => { if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur(); else if (ev.key === 'Escape') setEditing(null); }} data-testid="et-edit-name" />
                          : <>{e.name}{e.variant_group && !e.variant_active ? <span className="muted"> (inactive)</span> : null}</>}
                      </td>
                      {/* (D576, timeline-128) The type as a word with its colour; its list opens on a click. */}
                      <td className="et-type et-editable" data-looks="no" onClick={() => !edit('type') && setEditing({ id: e.id, col: 'type' })} onBlur={() => edit('type') && setEditing(null)} title="Click to change its type">
                        {edit('type') ? <TypeSelect value={e.type_id} onChange={(t) => { setEditing(null); s.execute((wd) => cmd.updateEvent(wd, e.id, { type_id: t })); }} testId={`et-type-${e.name}`} />
                          : <span className="et-type-word" data-testid={`et-type-word-${e.name}`}><TypeDot typeId={e.type_id} />{typeName(e)}</span>}
                      </td>
                      <td className="et-groups et-editable" data-looks="no" title="Click to put it in groups or take it out" onClick={(ev) => { ev.stopPropagation(); openMenu(ev, groupItems(w, [e.id]), e.name); }} data-testid={`et-groups-${e.name}`}>{/* (D523, timeline-146) Under a group's heading, only its other groups. */}{groupsOf(e.id).filter((g) => g !== c.id).map((g) => w.get('event_group', g)?.name).filter(Boolean).join(', ') || <span className="muted">{groupsOf(e.id).length ? '' : '—'}</span>}</td>
                      <td className="et-who" title={f ? involvesText(w, f.involves, 99, atEvent(e)) : ''}>{f ? involvesText(w, f.involves, 3, atEvent(e)) : ''}</td>
                      {/* (D576, timeline-126) How many, the kinds on hover. */}
                      <td className="et-changes" title={f ? changesText(f.changes) : 'Nothing drawn into it yet'}>{f ? nChanges(e) : <span className="et-todo">to draw</span>}</td>
                      {shotsCol && <td className="et-shots">{shotsOver(w, e) || ''}</td>}
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
        {!events.length && <p className="muted pad">{find ? 'No matching event.' : 'No events yet: “+ Event” or a double-click on the timeline makes one.'}</p>}
      </div>
    </div>
  );
}
