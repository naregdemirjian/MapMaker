// The toolbar over a timeline of events (D575, D659, D685): playing and the date, where one is in the story, then finding
// an event, a new one, and the rarer choices. Low, under a map: as one short row.
import { useMemo, useRef, useState } from 'react';
import * as cmd from '../../domain/commands.ts';
import { GroupFilter } from '../components/EventGroups.tsx';
import { openMenu } from '../components/ContextMenu.tsx';
import { Icon } from '../components/Icon.tsx';
import { HistoryPlayControls } from '../components/Timeline.tsx';
import { playWayItems } from '../components/BorderMovesGroup.tsx';
import { eventFilterSet, filterKey, fitWords, fitYears } from '../chapter.ts';
import { allHere } from '../events-here.ts';
import { nameMatches } from '../name-match.ts';
import { fitPlans } from '../plan/time-hand.ts';
import { periodsShown, showPeriods } from '../period-acts.ts';
import { planning } from '../plan/turn.ts';
import { store, useLive, type MenuItem } from '../store.ts';
import { holderOf } from '../shell/dock.ts';
import { useRoom } from '../shell/room.ts';
import { chooseEvent } from './acts.ts';
import { whoOf } from './columns.ts';
import { Path } from './Path.tsx';

/** The Story list in front beside the timeline, by chapter: which are shown is chosen there (D575). */
export const chaptersBeside = (): boolean => { const g = holderOf(store.dockNow(), 'story'); return store.storyBy === 'chapter' && !!g && g.active === 'story' && !(('folded' in g) && g.folded); };

/** Which chapters are shown, where the Story list beside does not say it. */
export const FilterThere = () => (chaptersBeside() ? null : <GroupFilter />);

const NONE: string[] = [];
/** The events found by their names (`who`: and by who takes part in them), in order of time, those with no date yet last (none while nothing is looked for). */
export function useFound(who = false): readonly string[] {
  const s = useLive(), w = s.world!, find = s.timelineFind.trim(), key = [w.serial, w.tableRevision('event'), w.tableRevision('event_group_member'), who ? w.tableRevision('effect') : '', s.branch, filterKey()].join('|');
  return useMemo(() => { if (!find) return NONE; const f = eventFilterSet(); return allHere().filter((e) => cmd.eventShown(w, e.id, f) && (nameMatches(e.name, find) || (who && nameMatches(whoOf(e), find)))).map((e) => e.id); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [find, key, who]);
}

/** The box that finds events by their names; `only`: the switch that shows those alone. */
export function FindEvent({ found, only, list }: { found: readonly string[]; only?: { on: boolean; set: (on: boolean) => void }; /** (D688) The List: only those found have lines. */ list?: boolean }) {
  const s = useLive(), find = s.timelineFind.trim(), [at, setAt] = useState(-1);
  const go = (by: number) => { const i = at < 0 ? (by > 0 ? 0 : found.length - 1) : (at + by + found.length) % found.length; setAt(i); chooseEvent(found[i]); };
  return <>
    <input type="search" className="tl-find" placeholder="Find an event" value={s.timelineFind} onChange={(e) => { store.set({ timelineFind: e.target.value }); setAt(-1); }}
      onKeyDown={(e) => { if (e.key === 'Escape' && s.timelineFind) { e.stopPropagation(); store.set({ timelineFind: '' }); } else if (e.key === 'Enter' && found.length) { e.preventDefault(); go(e.shiftKey ? -1 : 1); } }}
      title={list ? 'Only the events found have lines, by name or by who takes part, with what holds them. Enter: the next one (Shift+Enter: the one before)' : 'Matching events stand out; the rest are dimmed. Enter: the next one (Shift+Enter: the one before)'} aria-label="Find an event on the timeline" data-testid="timeline-find" />
    {find && <span className="muted tl-found" data-testid="timeline-found">{found.length ? `${at >= 0 ? `${at + 1} of ` : ''}${found.length}` : 'none'}</span>}
    {find && only && !list && <button className={`small tl-only ${only.on ? 'on' : ''}`} onClick={() => only.set(!only.on)} aria-pressed={only.on} title="Show only the events found, so they get the room and their names" data-testid="timeline-find-only">Only these</button>}
  </>;
}

/** What holds just now, each with its end: a country whose events are lit, an event recorded into. */
export function Chips() {
  const s = useLive(), w = s.world!, rec = s.recordEventId ? w.get('event', s.recordEventId) : null, lit = s.timelineLit ? w.get('entity', s.timelineLit) : null;
  return <>
    {lit && <span className="tl-lit" data-testid="timeline-lit"><span title={`Events of ${lit.name}`}>Events of {lit.name}</span> <button className="small icon-only" onClick={() => store.set({ timelineLit: null })} title="Light up no country's events" aria-label="Light up none"><Icon name="close" size={12} /></button></span>}
    {rec && <span className="tl-recording plan-hide" title={`Everything drawn in History is added to “${rec.name}”`} data-testid="timeline-recording"><Icon name="record" size={12} /><span className="tl-recording-name">Recording into “{rec.name}”</span><button className="small" onClick={() => store.set({ recordEventId: null })} data-testid="timeline-record-stop">Stop</button></span>}
  </>;
}

export interface HeadStrip { open: boolean; short: boolean; toggle: () => void }
/** The ☰: the rare choices. */
function more(strip: HeadStrip, zoom: (f: number) => void, full: boolean, add: () => void, only: { on: boolean; set: (on: boolean) => void }, as: HeadAs | undefined): MenuItem[] {
  // (What the bar has no room for just now is here.)
  const branches = store.world!.rows('branch').length > 0, bar = document.querySelector('.tl-head.full'), gone = (what: string) => !!bar && ((bar.querySelector(what) as HTMLElement | null)?.offsetWidth ?? 0) < 24;
  const folded: MenuItem[] = [
    ...(as && gone('.tl-as') ? [{ label: 'As a timeline', checked: !as.list, testId: 'timeline-as-story-menu', run: () => as.set(false) }, { label: 'As a list', checked: as.list, testId: 'timeline-as-list-menu', run: () => as.set(true) }] : []),
    ...(gone('.tl-new') ? [{ label: 'New event', testId: 'timeline-new-menu', run: add }] : []),
    ...(gone('.tl-find') ? [{ label: 'Find an event…', shortcut: 'Ctrl+F', testId: 'timeline-find-menu', run: () => (bar!.querySelector('.tl-find') as HTMLInputElement).focus() }] : []),
    ...(gone('[data-testid="timeline-zoom-in"]') ? [{ label: 'Closer in', note: 'or the wheel', testId: 'timeline-zoom-in-menu', run: () => zoom(1 / 1.6) }, { label: 'Further out', testId: 'timeline-zoom-out-menu', run: () => zoom(1.6) }] : []),
    ...(gone('[data-testid="timeline-zoom-chosen"]') && store.chosen('event').length ? [{ label: 'The events chosen in view', shortcut: 'F', testId: 'timeline-zoom-chosen-menu', run: () => store.zoomTimelineTo(store.chosen('event')) }] : []),
    ...(!as?.list && gone('[data-testid="timeline-find-only"]') && store.timelineFind.trim() ? [{ label: 'Show only the events found', checked: only.on, testId: 'timeline-find-only-menu', run: () => only.set(!only.on) }] : []),
  ];
  return [
    ...folded, ...(folded.length ? ['divider' as const] : []),
    ...(as?.items() ?? []),
    { label: 'Snap', checked: store.timelineSnap, testId: 'timeline-snap-menu', note: 'to nearby event ends and changes (hold Alt to skip)', run: () => store.set({ timelineSnap: !store.timelineSnap }) },
    { label: 'Move later events too', checked: store.timelineRipple, testId: 'timeline-ripple-menu', note: 'moving an event moves those after it by as much', run: () => store.set({ timelineRipple: !store.timelineRipple }) },
    { heading: 'Colour the events by' },
    { label: 'Their chapter', checked: store.timelineBarsBy === 'group', testId: 'timeline-bars-group', run: () => store.setTimelineDisplay({ barsBy: 'group' }) },
    { label: 'Their type', checked: store.timelineBarsBy === 'type', testId: 'timeline-bars-type', run: () => store.setTimelineDisplay({ barsBy: 'type' }) },
    'divider',
    { label: 'Show the periods', checked: periodsShown(), testId: 'timeline-periods-shown', run: () => showPeriods(!periodsShown()) },
    { label: 'Show the strip of changes', checked: strip.open, disabled: strip.short && !strip.open, why: 'Drag the timeline taller first', testId: 'timeline-strip', run: strip.toggle },
    { label: 'Name the other timelines under it', checked: store.timelineBranchRow, disabled: !branches, why: 'There is only one timeline', testId: 'timeline-branch-row', run: () => store.setTimelineDisplay({ branchRow: !store.timelineBranchRow }) },
    'divider',
    { label: 'As the story line', testId: 'timeline-as-chart', run: () => store.setPage('charts') },
    ...(full ? [] : playWayItems()), // (D9008, border moves: where Play has no ▾ of its own)
  ];
}

/** (D688, D10000) How the Timeline page has the events: the same switch in the bar over each. `set`: over the timeline itself, its own change between the first two. */
export function Ways({ now, set }: { now: 'story' | 'list' | 'line'; set?: (list: boolean) => void }) {
  const go = set ?? ((list: boolean) => { store.set({ timelineAs: list ? 'list' : 'story' }); store.setPage('timeline'); });
  const way = (id: typeof now, name: string, title: string, run: () => void) => <button className={`small${now === id ? ' on' : ''}`} aria-pressed={now === id} onClick={() => { if (now !== id) run(); }} title={title} data-testid={`timeline-as-${id}`}>{name}</button>;
  return <span className="tl-as"><span className="seg">
    {way('story', 'Timeline', 'A row for each chapter: cards where there is room for them, then names, then marks', () => go(false))}
    {way('list', 'List', 'A line for each event: its dates and the columns you choose, sorted as you like, changed in place', () => go(true))}
    {way('line', 'Story line', 'The events as stops on a line, which parts where things happen at once and meets again', () => store.setPage('charts'))}
  </span></span>;
}

/** (D688) The page's two arrangements, the story or a list; and what the ☰ has for them. */
export interface HeadAs { list: boolean; set: (list: boolean) => void; items: () => MenuItem[] }

export function Head({ full, w, head, events, span, found, only, setOnly, add, zoom, strip, as }: {
  full: boolean; /** Its width. */ w: number; head?: React.ReactNode; events: number; span: { from: number; to: number } | null;
  /** The events found by their names, in order of time. */
  found: readonly string[]; only: boolean; setOnly: (on: boolean) => void; /** A new event, written at the date viewed. */ add: () => void; zoom: (f: number) => void; strip: HeadStrip; as?: HeadAs;
}) {
  const s = useLive(), chosen = s.chosen('event'), bar = useRef<HTMLDivElement>(null);
  useRoom(bar, w, full ? 11 : 0);
  const adding = s.pageNow() !== 'history' && <button className="small tl-new plan-hide" onClick={add} title="A new event at the date viewed, written in its place (Ctrl+E: in a window, with all its boxes); or double-click an empty place" data-testid="timeline-new">+ Event</button>;
  const finding = <FindEvent found={found} only={{ on: only, set: setOnly }} list={as?.list} />;
  const ways = as && <Ways now={as.list ? 'list' : 'story'} set={as.set} />;
  const zooming = <span className="seg">
    <button className="small icon-only" onClick={() => zoom(1.6)} title="Further out" aria-label="Zoom the timeline out" data-testid="timeline-zoom-out"><Icon name="minus" /></button>
    <button className="small icon-only" onClick={() => zoom(1 / 1.6)} title="Closer in" aria-label="Zoom the timeline in" data-testid="timeline-zoom-in"><Icon name="plus" /></button>
  </span>;
  const toChosen = chosen.length > 0 && <button className="small tl-to-chosen" onClick={() => store.zoomTimelineTo(chosen)} title="The events chosen in view (F)" data-testid="timeline-zoom-chosen">To chosen</button>;
  const rarer = <button className={`icon-only small plan-hide tl-more ${s.timelineRipple || !s.timelineSnap ? 'lit' : ''}`} onClick={(e) => openMenu(e, more(strip, zoom, full, add, { on: only, set: setOnly }, as), 'The timeline')} aria-haspopup="menu" title="Rarer choices: snapping, moving later events, the events' colours, the strip of changes" data-testid="timeline-more"><Icon name="menu" /></button>;
  if (full) return (
    <div className="tl-head full" ref={bar} data-testid="timeline-head" data-looks="">
      <HistoryPlayControls folded />
      {head}
      <Path events={events} span={span} />
      {toChosen}
      <Chips />
      {s.timelineRipple && <button className="small on plan-hide" onClick={() => store.set({ timelineRipple: false })} aria-pressed title="Moving an event moves every event after it by as much. Click: no longer" data-testid="timeline-ripple">Moving later events too <Icon name="close" size={12} /></button>}
      <div className="spacer" />
      {ways}
      {finding}
      {zooming}
      {adding}
      {rarer}
    </div>
  );
  return (
    <div className="tl-head" ref={bar} data-testid="timeline-head" data-looks="">
      <HistoryPlayControls />
      {head}
      {adding}
      {finding}
      {zooming}
      <button className="small" onClick={() => { (planning() ? fitPlans : fitYears)(); store.notify(); }} title={`${fitWords()} (double-click the ruler, or Home)`} data-testid="timeline-fit">Fit</button>
      {toChosen}
      <span className="tl-wide-only plan-hide">
        <button className={`small ${s.timelineSnap ? 'on' : ''}`} onClick={() => store.set({ timelineSnap: !s.timelineSnap })} aria-pressed={s.timelineSnap} title="Snap to nearby event ends and changes (hold Alt to skip)" data-testid="timeline-snap">Snap</button>
        <button className={`small ${s.timelineRipple ? 'on' : ''}`} onClick={() => store.set({ timelineRipple: !s.timelineRipple })} aria-pressed={s.timelineRipple} data-testid="timeline-ripple"
          title="Moving an event (or those chosen), or its end, moves every event after it by as much; stretching those chosen moves those after them along (lit when on)">Move later events too</button>
      </span>
      <FilterThere />
      <Chips />
      <div className="spacer" />
      {rarer}
    </div>
  );
}
