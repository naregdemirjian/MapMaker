// The page of several events chosen at once (D659, D690): what they are together, what can be said of all of them, each in
// one step to undo, what they change on the map, and which they are. The rarer things are in its ☰, the menu of a right-click.
import { useEffect, useMemo, useRef } from 'react';
import { compare, type Instant } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterTree, homeChapter } from '../../domain/chapters.ts';
import { eventFacts } from '../../domain/event-table.ts';
import { eventTypes } from '../../domain/event-types.ts';
import { keyEvents, setKeyEvents } from '../../domain/key-events.ts';
import { sayWhen } from '../../domain/plan-time.ts';
import { STATUS_NAMES, statusesOf, statusOf } from '../../domain/status.ts';
import { eventDates, landChangedIn } from '../../domain/thing-history.ts';
import { hasDate, type EventRow } from '../../world-model/schema.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterFromEvents, themeFromEvents } from '../chapter-acts.ts';
import { eventMenu, openMenu } from '../components/ContextMenu.tsx';
import { Icon } from '../components/Icon.tsx';
import { useLand } from '../land.ts';
import { periodFromEvents } from '../period-acts.ts';
import { PropGroup } from '../shell/Group.tsx';
import { sayStatus } from '../status.tsx';
import { store, useStore, type MenuItem } from '../store.ts';
import { takeDates } from '../timeline/acts.ts';
import { EventLine, LandChanged, Some } from './PageParts.tsx';
import { PartOf } from './PartOf.tsx';

/** What all of a list are (undefined: not all the same). */
const same = <T,>(list: readonly T[]): T | undefined => (list.every((x) => x === list[0]) ? list[0] : undefined);
const inTime = (a: EventRow, b: EventRow): number => a.start_day - b.start_day || a.start_ms - b.start_ms || a.created_seq - b.created_seq;

/** The chapters and themes some events are in besides their own, and what else they could be in; the ones all are in ticked. */
function alsoItems(ids: readonly string[]): MenuItem[] {
  const w = store.world!, tree = chapterTree(w), of = ids.map((id) => new Set(cmd.groupsOfEvent(w, id))), item = (n: (typeof tree)[number]): MenuItem => {
    const every = of.every((l) => l.has(n.id));
    return { label: n.row.name, indent: n.depth > 0, checked: every, testId: `many-in-${n.row.name}`, run: () => store.execute((wd) => (every ? cmd.takeFromGroup(wd, ids, n.id) : cmd.addEventsToGroup(wd, [...ids], n.id))) };
  };
  // (The one that is home to all of them is chosen in the box above.)
  const home = same(ids.map((id) => homeChapter(w, id))), themes = tree.filter((n) => n.theme), chapters = tree.filter((n) => !n.theme && n.id !== home);
  return [...(themes.length ? [{ heading: 'Themes' }, ...themes.map(item)] : []), { label: 'New theme…', testId: 'many-new-theme', run: () => void themeFromEvents(ids) }, ...(chapters.length ? [{ heading: 'Shown in other chapters too' }, ...chapters.map(item)] : [])];
}

/** `ids`: two or more. */
export function ManyEvents({ ids }: { ids: readonly string[] }) {
  const s = useStore(), w = s.world!, cal = calendarNow(), land = useLand(), n = ids.length, many = n.toLocaleString('en');
  // (Worked out once for as long as they and the project stay: a thousand may be chosen.)
  const of = useMemo(() => {
    const events = ids.map((id) => w.get('event', id)).filter((e): e is EventRow => !!e).sort(inTime), dated = events.filter(hasDate), homes = ids.map((id) => homeChapter(w, id)), keys = keyEvents(w), facts = eventFacts(w), counts = new Map<string, number>();
    ids.forEach((id, i) => { for (const g of cmd.groupsOfEvent(w, id)) if (g !== homes[i]) counts.set(g, (counts.get(g) ?? 0) + 1); });
    const to = dated.reduce<Instant | null>((m, e) => { const d = eventDates(e), t = d.end ?? d.start; return m && compare(t, m) <= 0 ? m : t; }, null);
    return {
      events: [...dated, ...events.filter((e) => !hasDate(e))], dated, from: dated.length ? eventDates(dated[0]).start : null, to, homes: new Set(homes).size, home: same(homes), type: same(events.map((e) => e.type_id)), status: same(ids.map((id) => statusOf(w, 'event', id))), key: ids.filter((id) => keys.has(id)).length,
      also: chapterTree(w).flatMap((c) => (counts.has(c.id) ? [{ row: c.row, theme: c.theme, n: counts.get(c.id)! }] : [])), regions: ids.reduce((sum, id) => sum + (facts.get(id)?.land ?? 0), 0), bare: dated.filter((e) => !facts.get(e.id)?.drawn),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join(), w, ...(['event', 'event_group', 'event_group_member', 'event_type', 'meta', 'effect', 'feature', 'relation'] as const).map((t) => w.tableRevision(t))]);
  const changed = useMemo(() => (land ? landChangedIn(land, of.events) : []), [land, of]), key = useRef<HTMLInputElement>(null);
  useEffect(() => { if (key.current) key.current.indeterminate = of.key > 0 && of.key < n; }, [of, n]);
  const chapters = chapterTree(w).filter((c) => !c.theme), when = of.from && of.to ? sayWhen(of.from, of.to, cal, true) : null, waits = n - of.dated.length, all = n === 2 ? 'both' : `all ${many}`;
  const toChapter = (id: string) => { if (id === 'new') void chapterFromEvents(ids); else store.execute((wd) => cmd.moveToChapter(wd, [...ids], id || null)); };
  return (
    <div className="panel" data-testid="many-chosen">
      <h3 className="name-top"><span>{many} events chosen</span><span className="spacer" /><button className="small more-button icon-only" aria-haspopup="menu" onClick={(e) => openMenu(e, eventMenu(w, [...ids]), `${many} events`)} title="All that can be done with them (as a right-click on one)" aria-label="More" data-testid="many-more"><Icon name="menu" /></button></h3>
      <div className="page-kind"><span className="muted" data-testid="many-line">{[of.homes === 1 ? (of.home ? w.get('event_group', of.home)?.name : chapters.length ? 'Unsorted' : null) : `In ${of.homes} chapters`, when, waits ? (waits === n ? 'no dates yet' : `${waits} with no date yet`) : null].filter(Boolean).join(' · ')}</span></div>
      {of.dated.length > 0 && <div className="chapter-go">
        <button className="small" onClick={() => s.zoomTimelineTo([...ids])} title="The timeline shows their years (F)" data-testid="many-zoom">Zoom to them</button>
        {of.dated.length > 1 && <button className="small" onClick={() => periodFromEvents(of.dated.map((e) => e.id))} title="A period of time from the first of them to the last, that stays where they are" data-testid="many-period">Make a period</button>}
        <button className="small" onClick={() => s.shotOfEvents(of.dated.map((e) => e.id))} title="A shot of their time, on what changes in them, in Presentation" data-testid="many-shot">Make a shot <Icon name="open" size={12} /></button>
      </div>}
      <PropGroup id="many:change" title={`Change ${all}`}>
        <label>Chapter<select value={of.homes === 1 ? of.home ?? '' : '?'} onChange={(e) => toChapter(e.target.value)} data-testid="many-chapter">
          {of.homes > 1 && <option value="?" disabled>Different ones</option>}
          <option value="">Unsorted: in none</option>
          {chapters.map((c) => <option key={c.id} value={c.id}>{`${'\u00a0\u00a0'.repeat(c.depth)}${c.row.name}`}</option>)}
          <option value="new">New chapter…</option>
        </select></label>
        <label>Type<select value={of.type ?? '?'} onChange={(e) => store.execute((wd) => cmd.setEventTypes(wd, ids, e.target.value))} data-testid="many-type">
          {of.type === undefined && <option value="?" disabled>Different ones</option>}
          {eventTypes(w).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select></label>
        <div className="event-groups-here"><span className="field-label">Status{of.status === undefined ? ': different ones' : ''}</span>
          <span className="seg" data-testid="many-status">{statusesOf('event').map((x) => <button key={x} className={`small${of.status === x ? ' on' : ''}`} aria-pressed={of.status === x} onClick={() => sayStatus('event', ids, of.status === x ? null : x)} title={of.status === x ? 'Click: nothing said any more' : x === 'none' ? STATUS_NAMES[x] : undefined} aria-label={STATUS_NAMES[x]} data-testid={`many-status-${x}`}>{x === 'none' ? <Icon name="none" /> : STATUS_NAMES[x]}</button>)}</span>
        </div>
        <div className="event-groups-here" data-testid="many-also"><span className="field-label">Also in</span>
          <span className="group-tags">
            {of.also.map(({ row, theme, n: k }) => <span key={row.id} className="group-tag" title={theme ? 'A theme' : 'A chapter they are shown in too'}><span className="swatch" style={{ background: row.color }} />{row.name}{k < n && <span className="muted">{k} of {many}</span>}
              <button className="remove-x icon-only" title={`Take them out of ${row.name}`} aria-label={`Take them out of ${row.name}`} onClick={() => store.execute((wd) => cmd.takeFromGroup(wd, ids, row.id))}><Icon name="close" size={12} /></button></span>)}
            <button className="small" aria-haspopup="menu" onClick={(e) => openMenu(e, alsoItems(ids), 'Also in')} title="A theme, or another chapter they are shown in too" data-testid="many-also-add">+ Theme</button>
          </span>
        </div>
        <PartOf ids={ids} />
        <label className="check" title="Marked with a star, and named longest on the timeline"><input ref={key} type="checkbox" checked={of.key === n} onChange={() => store.execute((wd) => setKeyEvents(wd, ids, of.key < n))} data-testid="many-key" /> Key events{of.key > 0 && of.key < n && <span className="muted">{of.key} of {many}</span>}</label>
        {of.dated.length > 0 && <div className="event-groups-here"><span className="field-label">Dates</span>
          <span className="group-tags">
            <button className="small" onClick={() => s.set({ dialog: 'move-events' })} title="By so many days, months or years; each stays as long as it is" data-testid="many-move">Move them by…</button>
            {of.bare.length === of.dated.length && <button className="small" onClick={() => takeDates(of.bare.map((e) => e.id))} title="No dates yet: they keep their places in the list" data-testid="many-undate">Take them away</button>}
          </span>
        </div>}
      </PropGroup>
      {(changed.length > 0 || of.regions > 0) && <PropGroup id="many:land" title="What they change" action={of.regions > 0 ? <span className="muted prop-said">{of.regions.toLocaleString('en')} {of.regions === 1 ? 'region' : 'regions'}</span> : undefined}>{land && <LandChanged land={land} events={of.events} />}</PropGroup>}
      <PropGroup id="many:these" title="They are"><div className="page-list" data-testid="many-these"><Some list={of.events} most={12} line={(e) => <EventLine key={e.id} e={e} />} /></div></PropGroup>
    </div>
  );
}
