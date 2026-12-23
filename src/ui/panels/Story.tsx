// The Story list (D656, D674), the first of the five that stand at the left of every room: the story as a table of
// contents (each chapter with the events in it and the chapters inside it; the themes; what waits unsorted), or every
// event by its date. It holds what the Events list and the Chapters panel held: found by name, chosen, shown or not, put
// in order, moved from one to another. A project of thousands draws only the rows in sight.
import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type MouseEvent, type MutableRefObject } from 'react';
import { useStore, store, type MenuItem } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { undated, type EventRow } from '../../world-model/schema.ts';
import { chapterNode, chapterPath, chapterTree, chaptersOfEvent, homeChapter, isTheme, UNSORTED } from '../../domain/chapters.ts';
import { chapterProgress, drawnTest, progressSays, statusOf, statusStamp } from '../../domain/status.ts';
import { StatusMark } from '../status.tsx';
import { typeColor } from '../../domain/event-types.ts';
import { changePeriodRow, periodName, periodRows, periods, periodsAt, periodWhen, rowName, type PeriodRow } from '../../domain/periods.ts';
import { sayWhen, sayYears } from '../../domain/plan-time.ts';
import { compare, fromStore, type Instant } from '../../core-time/index.ts';
import { chapterName, chapterNow, enterChapter, filterKey } from '../chapter.ts';
import { chapterMenu, newChapterAsked, placeByChapter, putByChapter } from '../chapter-acts.ts';
import { calendarNow } from '../calendar-now.ts';
import { eventVisible, hiddenByHand } from '../components/EventGroups.tsx';
import { eventMenu, openMenu } from '../components/ContextMenu.tsx';
import { allHere, eventsHere } from '../events-here.ts';
import { showOnMap } from '../go-there.ts';
import { dateInView, showInShot } from '../shot-actions.ts';
import { canBeInView, useInView } from '../in-view.ts';
import { inViewItem, OnlyInView } from './Lists.tsx';
import { planning } from '../plan/turn.ts';
import { fmt } from '../inputs.tsx';
import { Fold, Icon } from '../components/Icon.tsx';
import { keyWords } from '../keys.ts';
import { nameMatches } from '../name-match.ts';
import { asRow } from '../rows.ts';
import { useKeptScroll } from '../kept-scroll.ts';
import { choosePeriod, newPeriodHere, periodMenu, rowsMenu, zoomToPeriod } from '../period-acts.ts';
import { longSays } from '../time/period-dates.ts';
import { lineIn, storyRows, type StoryRow, type StoryRows } from '../story-rows.ts';

/** Heights as the style sheet has them (.story-rows): with them the rows out of sight need not be drawn. */
const ROW = 24, HEAD = 36, ALL = 200;
const heightOf = (r: StoryRow) => (r.kind === 'head' || r.kind === 'periods' ? HEAD : ROW);
const inset = (depth: number): CSSProperties => ({ paddingLeft: 8 + 16 * depth });

/** What is carried over the list: events, or a chapter (what is dragged is read by the browser only as it is let go). */
let carried: { events: string[] } | { chapter: string } | null = null;
interface Over { key: string; where: 'on' | 'above' | 'below' }

interface Acts {
  order: string[];
  /** The moment in view (in Presentation, the shot's own). */
  at: Instant;
  fold: (id: string, open: boolean) => void;
  /** A press in the list: what opened by itself stays open, and nothing moves under the mouse. */
  settle: (id: string) => void;
  over: Over | null;
  setOver: (o: Over | null) => void;
  drop: (o: Over, copy: boolean) => void;
}

/** Shown or not on the timeline and in the lists, as the choice of chapters has it. */
const isShown = (id: string): boolean => !store.eventFilter || store.eventFilter.includes(id);
export function showChapter(id: string, on: boolean): void {
  const all = [...chapterTree(store.world!).map((n) => n.id), UNSORTED], next = all.filter((g) => (g === id ? on : isShown(g)));
  store.set({ eventFilter: next.length === all.length ? null : next });
}
/** This one alone (and those inside it); alone already: all the others back. */
export function showAlone(id: string): void {
  const own = [id, ...(chapterNode(store.world!, id) ? chapterTree(store.world!).filter((n) => chapterPath(store.world!, n.id).some((g) => g.id === id)).map((n) => n.id) : [])];
  const set = new Set(own), alone = !!store.eventFilter && store.eventFilter.length === set.size && store.eventFilter.every((g) => set.has(g));
  store.set({ eventFilter: alone ? null : [...set] });
}

/** A chapter's menu in this list (and Unsorted's short one). */
function menuOf(id: string): MenuItem[] {
  const more: MenuItem[] = [
    { label: 'Shown on the timeline', checked: isShown(id), testId: 'chapter-shown', run: () => showChapter(id, !isShown(id)) },
    { label: 'Only this one shown', testId: 'chapter-alone', run: () => showAlone(id) },
  ];
  if (id !== UNSORTED) return chapterMenu(id, more);
  return [store.chapter === id ? { label: 'Back to the whole story', testId: 'chapter-whole', run: () => enterChapter(null) } : { label: 'Go into it', testId: 'chapter-enter', run: () => enterChapter(id) }, ...more];
}

/** An event's date where it stands: the year in a long chapter, the month in one of some years, the day in one. */
function dateIn(e: EventRow, say: 'year' | 'month' | 'day'): string {
  const t = fromStore(e.start_day, e.start_ms);
  if (undated(e)) return fmt(t);
  if (say === 'year' || e.precision === 'year') return fmt(t, 'year');
  const cal = calendarNow(), year = cal.format(t, 'year');
  // (Deep time has no months.)
  if (cal.format(t, 'day') === year) return year;
  const c = cal.toCivil(t), month = cal.monthName(c.year, c.month, true);
  return say === 'month' || e.precision === 'month' ? `${month} ${year}` : `${c.day} ${month}`;
}

function ChapterRow({ r, acts }: { r: Extract<StoryRow, { kind: 'chapter' }>; acts: MutableRefObject<Acts> }) {
  const s = store, unsorted = r.id === UNSORTED, shown = isShown(r.id), inIt = chapterNow() === r.id, chosen = s.selection?.kind === 'chapter' && s.selection.id === r.id;
  const f = r.facts, years = f?.from && f.to ? sayYears(f.from, f.to, calendarNow()) : '', now = !!f?.from && !!f.to && compare(acts.current.at, f.from) >= 0 && compare(acts.current.at, f.to) <= 0;
  const what = r.theme ? 'theme' : 'chapter', far = progressSays(chapterProgress(s.world!, allHere(), s.branch).get(r.id)), over = acts.current.over?.key === r.key ? ` drop-${acts.current.over.where}` : '';
  // (Chosen with a click, and opened; the open one clicked again folds. Unsorted has no page of its own: it only folds.)
  const press = (ev: MouseEvent) => {
    if (ev.detail > 1) return;
    acts.current.settle(r.id);
    if (unsorted) { if (ev.detail) acts.current.fold(r.id, !r.open); return; }
    if (ev.detail) { if (!r.open) acts.current.fold(r.id, true); else if (chosen) acts.current.fold(r.id, false); }
    if (!chosen) s.set({ selection: { kind: 'chapter', id: r.id }, multi: null, designAll: null });
  };
  const key = (ev: KeyboardEvent<HTMLElement>) => {
    if (ev.target !== ev.currentTarget || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
    const open = ev.key === 'Enter' ? !r.open : ev.key === 'ArrowRight' ? true : ev.key === 'ArrowLeft' ? false : null;
    if (open === null) return;
    ev.preventDefault(); ev.stopPropagation();
    if (ev.key === 'Enter' && !unsorted && !chosen) s.set({ selection: { kind: 'chapter', id: r.id }, multi: null, designAll: null });
    if (open !== r.open) acts.current.fold(r.id, open);
  };
  return (
    <div {...asRow} onKeyDown={key} className={`row one-line story-row chapter-row${chosen ? ' sel' : ''}${inIt ? ' drawing' : ''}${shown ? '' : ' off'}${over}`} style={inset(r.depth)} data-testid={unsorted ? 'gp-row-ungrouped' : `gp-row-${r.name}`} data-chapter={r.id} aria-expanded={r.open}
      title={`${r.name}: ${r.count} ${r.count === 1 ? 'event' : 'events'}${years ? `, ${sayWhen(f!.from!, f!.to!, calendarNow())}` : ''}${f?.waits ? `; ${f.waits} with no date yet` : ''}${far.length ? `; ${far.join(', ')}` : ''}${shown ? '' : '. Hidden on the timeline'}. ${inIt ? `You are in this ${unsorted ? 'list' : what}` : `A double-click goes into it`}`}
      onClick={press} onDoubleClick={() => { acts.current.fold(r.id, true); enterChapter(r.id); }}
      onContextMenu={(ev) => openMenu(ev, menuOf(r.id), r.name)}
      draggable={!unsorted} onDragStart={(ev) => { if (unsorted) return; carried = { chapter: r.id }; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', r.name); }}>
      <span className="twisty" onClick={(ev) => { ev.stopPropagation(); acts.current.fold(r.id, !r.open); }} title={r.open ? 'Fold it' : 'Open it'} data-testid={`story-fold-${r.name}`}>{r.holds || r.open ? <Fold open={r.open} /> : null}</span>
      {!unsorted && <span className="swatch round" style={{ background: r.color }} />}
      <span className="row-name">{r.name}</span>
      {!unsorted && <StatusMark at={statusOf(s.world!, 'chapter', r.id)} />}
      {!shown && <Icon name="eye-off" size={14} className="story-hidden" />}
      <span className={`row-count muted${now ? ' at-now' : ''}`}>{unsorted ? r.count : years}</span>
      <span className="row-tools" data-looks="" onDoubleClick={(ev) => ev.stopPropagation()}>
        <button className="icon-only" onClick={(ev) => { ev.stopPropagation(); if (ev.altKey) showAlone(r.id); else showChapter(r.id, !shown); }} aria-pressed={shown} title={`${shown ? 'Hide it on the timeline and in the lists' : 'Show it again'} (the map shows every chapter always). Alt+click: this one alone`} data-testid={unsorted ? 'gp-show-ungrouped' : `gp-show-${r.name}`}><Icon name={shown ? 'eye' : 'eye-off'} size={14} /></button>
        <button className="icon-only" onClick={(ev) => { ev.stopPropagation(); enterChapter(inIt ? null : r.id); }} title={inIt ? 'Back to the whole story' : 'Go into it: the timeline and the lists show only it'} data-testid={`story-enter-${r.name}`}><Icon name={inIt ? 'close' : 'arrow-right'} size={14} /></button>
        <button className="icon-only" onClick={(ev) => { ev.stopPropagation(); openMenu(ev, menuOf(r.id), r.name); }} title="More" aria-label={`Menu of ${r.name}`} data-looks="no" data-testid={`story-more-${r.name}`}><Icon name="more" size={14} /></button>
      </span>
    </div>
  );
}

function EventLine({ r, year, date, acts, chosen, drawn, problems }: { r: Extract<StoryRow, { kind: 'event' }>; year: string | null; date: string; acts: MutableRefObject<Acts>; chosen: boolean; drawn: boolean; problems: string[] | undefined }) {
  const s = store, w = s.world!, e = r.ev, c = typeColor(w, e.type_id), off = !!e.variant_group && !e.variant_active, type = w.get('event_type', e.type_id)?.name ?? e.type_id, said = statusOf(w, 'event', e.id), waits = undated(e);
  const pick = (ev: MouseEvent) => { acts.current.settle(e.id); s.pick('event', e.id, ev, acts.current.order); if (!waits && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey) { const t = fromStore(e.start_day, e.start_ms); if (s.mode === 'present') showInShot(t, e.name); else s.setTime(t); } };
  const elsewhere = r.away ? w.get('event_group', homeChapter(w, e.id) ?? '')?.name : null;
  return (
    <div {...asRow} className={`row one-line story-row event-row${chosen ? ' sel' : ''}${off ? ' dim' : ''}${hiddenByHand(w, e.id) ? ' off' : ''}`} style={inset(r.depth)} data-testid={`event-row-${e.name}`} data-drop={`event:${e.id}`}
      onClick={pick} onDoubleClick={() => showOnMap('event', e.id)}
      onContextMenu={(ev) => {
        const cur = s.chosen('event'), ids = cur.includes(e.id) ? cur : [e.id];
        if (!cur.includes(e.id)) { acts.current.settle(e.id); s.pick('event', e.id, {}, acts.current.order); }
        openMenu(ev, eventMenu(s.world!, ids), ids.length === 1 ? e.name : `${ids.length} events`);
      }}
      draggable={r.chapter !== null} onDragStart={(ev) => { const cur = s.chosen('event'); carried = { events: cur.includes(e.id) ? cur : [e.id] }; ev.dataTransfer.effectAllowed = 'copyMove'; ev.dataTransfer.setData('text/plain', e.name); }}>
      {year !== null && <span className="date" title={fmt(fromStore(e.start_day, e.start_ms), e.precision === 'year' ? 'year' : 'day')}>{date}</span>}
      {/* (Its type's colour: filled where something is drawn in it, else only its outline.) */}
      <span className={`swatch event-mark${waits ? ' waits' : drawn ? '' : ' undrawn'}`} style={c ? { color: c } : undefined} title={`${type}${waits ? ': no date yet' : said === 'none' ? ': nothing to draw' : drawn ? '' : ': nothing drawn yet'}`} data-testid={`event-type-swatch-${e.name}`} />
      <span className="row-name" title={e.name}>{e.name}{off ? <span className="muted"> (inactive)</span> : null}</span>
      {elsewhere && <span className="story-also" title={`From “${elsewhere}”, shown here too`}><Icon name="link" size={12} /></span>}
      {/* (D580, feedback-21) A History Health problem marked on its row. */}
      {problems && <span className="problem-mark" title={`A problem in History Health${problems.length ? `: clashes with ${problems.map((n) => `“${n}”`).join(', ')}` : ''}`} data-testid={`event-problem-${e.name}`}>!</span>}
      <StatusMark at={said} />
      {year === null && <span className="row-count muted" title={fmt(fromStore(e.start_day, e.start_ms), e.precision === 'year' ? 'year' : 'day')}>{date}</span>}
    </div>
  );
}

/** (D687) One of the user's periods: a click its page, a double-click the timeline closer to it. */
function PeriodLine({ r, acts, chosen }: { r: Extract<StoryRow, { kind: 'period' }>; acts: MutableRefObject<Acts>; chosen: boolean }) {
  const { p } = r, cal = calendarNow(), name = periodName(p, cal);
  return (
    <div {...asRow} className={`row one-line story-row${chosen ? ' sel' : ''}${r.off ? ' off' : ''}`} style={{ paddingLeft: 12 + 16 * r.depth }} data-testid={`story-period-${name}`} title={`${name}: ${longSays(p.start, p.end, cal)}${r.off ? '. Its row is hidden on the timelines' : ''}. Double-click: the timeline closer to it`}
      onClick={() => { acts.current.settle(p.id); choosePeriod(p.id); }} onDoubleClick={() => zoomToPeriod(p)} onContextMenu={(ev) => openMenu(ev, periodMenu(p.id), name)}>
      <span className="swatch period-mark" style={{ background: p.color }} /><span className="row-name">{name}</span>
      {p.name && <span className={`row-count muted${periodsAt([p], acts.current.at).length ? ' at-now' : ''}`}>{periodWhen(p, cal)}</span>}
    </div>
  );
}
/** The row periods stand in, where there are several. */
function LaneLine({ row }: { row: PeriodRow }) {
  const name = rowName(row), menu = (ev: MouseEvent) => openMenu(ev, rowsMenu(row.id, { label: 'New period in it…', run: () => newPeriodHere(row.id) }), name);
  return (
    <div className={`row one-line story-row${row.hidden ? ' off' : ''}`} style={{ paddingLeft: 12 }} onContextMenu={menu} data-testid={`story-lane-${name}`}>
      <span className="row-name muted">{name}</span>
      {row.hidden && <Icon name="eye-off" size={14} className="story-hidden" />}
      <span className="row-tools" data-looks="no">
        <button className="icon-only" onClick={() => store.execute((w) => changePeriodRow(w, row.id, { hidden: !row.hidden }))} aria-pressed={!row.hidden} title={row.hidden ? 'Show this row on the timelines' : 'Hide this row on the timelines'} data-testid={`story-lane-eye-${name}`}><Icon name={row.hidden ? 'eye-off' : 'eye'} size={14} /></button>
        <button className="icon-only" onClick={menu} title="More" aria-label={`Menu of the row ${name}`} data-testid={`story-lane-more-${name}`}><Icon name="more" size={14} /></button>
      </span>
    </div>
  );
}

/** The rows from one to another. Drawn again only when `sig` changes: never for a step of the date alone. */
const Drawn = memo(function Drawn({ r, from, to, acts, dateOf }: { sig: string; r: StoryRows; from: number; to: number; acts: MutableRefObject<Acts>; dateOf: (e: EventRow) => string }) {
  const s = store, w = s.world!, chosen = new Set(s.chosen('event')), drawn = drawnTest(w), problems = s.problemEvents();
  return <>{r.rows.slice(from, to).map((x) => {
    if (x.kind === 'chapter') return <ChapterRow key={x.key} r={x} acts={acts} />;
    if (x.kind === 'event') return <EventLine key={x.key} r={x} year={x.chapter === null ? '' : null} date={x.chapter === null ? dateOf(x.ev) : dateIn(x.ev, x.say)} acts={acts} chosen={chosen.has(x.ev.id)} drawn={drawn(x.ev.id)} problems={problems.get(x.ev.id)} />;
    if (x.kind === 'year') return <div key={x.key} className="events-year" data-testid="events-year">{x.text}</div>;
    if (x.kind === 'head') return <div key={x.key} className="section-head story-themes" data-testid="story-themes"><span className="list-title">{x.text}</span><button className="small icon-only plan-hide" onClick={() => void newChapterAsked('', true)} title="New theme: events of any chapter can be under it" aria-label="New theme" data-testid="story-new-theme"><Icon name="plus" size={12} /></button></div>;
 if (x.kind === 'periods') return <div key={x.key} className="section-head story-themes list-head" onContextMenu={(e) => openMenu(e, rowsMenu(''), 'Periods')} data-testid="story-periods">
      <button className="list-title" onClick={() => s.toggleCollapsed('story-periods')} aria-expanded={x.open} title={x.open ? 'Fold them' : 'Open them'} data-testid="story-periods-fold"><Fold open={x.open} /><span>Periods</span>{!x.open && <span className="muted">{x.count}</span>}</button>
      <button className="small icon-only plan-hide" onClick={() => newPeriodHere()} title="New period: a stretch of time with a name and a colour" aria-label="New period" data-testid="story-new-period"><Icon name="plus" size={12} /></button></div>;
    if (x.kind === 'lane') return <LaneLine key={x.key} row={x.row} />;
    if (x.kind === 'period') return <PeriodLine key={x.key} r={x} acts={acts} chosen={s.selection?.kind === 'period' && s.selection.id === x.p.id} />;
    return <div key={x.key} className="story-row story-none muted" style={{ paddingLeft: 24 + 16 * x.depth }}>{x.text}</div>;
  })}</>;
}, (a, b) => a.sig === b.sig);

/** Where something carried would go, over a row: a chapter's own row, or into the chapter an event is listed under. */
function placeOver(row: StoryRow, share: number): Over | null {
  const w = store.world!;
  if (!carried) return null;
  const into = row.kind === 'chapter' ? row.id : row.kind === 'event' || row.kind === 'empty' ? row.chapter ?? null : null;
  if (!into) return null;
  if ('events' in carried) return { key: into, where: 'on' };
  const where = row.kind === 'chapter' ? placeByChapter(carried.chapter, into, share) : null;
  return where && { key: into, where };
}

/** What was carried put where it was let go. */
function letGo(o: Over, copy: boolean, open: boolean): void {
  const s = store, w = s.world!, c = carried;
  if (!c) return;
  if ('chapter' in c) {
    putByChapter(c.chapter, o.key, o.where, open);
    return;
  }
  const to = o.key === UNSORTED ? null : o.key, name = chapterName(o.key), also = to !== null && (copy || isTheme(w.get('event_group', to)));
  const ids = c.events.filter((id) => (also ? !chaptersOfEvent(w, id).includes(to!) : (homeChapter(w, id) ?? null) !== to));
  if (!ids.length) return;
  s.execute((wd) => (also ? cmd.addEventsToGroup(wd, ids, to!) : cmd.moveToChapter(wd, ids, to)));
  if (!open) s.result(`${ids.length === 1 ? `“${w.get('event', ids[0])?.name}”` : `${ids.length} events`} ${also ? 'also' : 'now'} in “${name}”.`, { label: 'Undo', run: () => s.undo() });
}

export function StoryPanel() {
  const s = useStore(), w = s.world!, page = s.pageNow();
  // (On the Looks page things are designed, in Presentation shown: neither makes events.)
  const make = s.mode === 'world' && page !== 'looks', timeBar = page === 'history' && s.panelOpen('timebar');
  const tree = chapterTree(w), events = allHere(), dated = eventsHere(), by = tree.length ? s.storyBy : 'date', filter = s.listFilters.events ?? '', find = filter.trim();
  const now = chapterNow(), at = dateInView(), chosen = s.selection?.kind === 'event' || s.selection?.kind === 'chapter' || s.selection?.kind === 'period' ? s.selection : null, chosenKey = chosen ? `${chosen.kind}:${chosen.id}` : '';

  // Which chapters are open: those opened by hand (kept with the project), and by itself the way to what is chosen
  // elsewhere and to the chapter gone into, until another is chosen.
  const picked = useRef<string | null>(null);
  const self = new Set<string>();
  const way = (id: string | null | undefined, itself = true) => { if (!id || id === UNSORTED) { self.add(UNSORTED); return; } for (const g of chapterPath(w, id)) if (itself || g.id !== id) self.add(g.id); };
  if (by === 'chapter') {
    if (now) way(now);
    if (chosen && chosen.id !== picked.current) { if (chosen.kind === 'event') way(homeChapter(w, chosen.id)); else if (chapterNode(w, chosen.id)?.parent) way(chosen.id, false); }
  }
  const why = `${now ?? ''}|${chosenKey}`, [shut, setShut] = useState<{ why: string; ids: string[] }>({ why: '', ids: [] });
  const isOpen = (id: string) => s.collapsed.includes(`open:ch:${id}`) || (self.has(id) && !(shut.why === why && shut.ids.includes(id)));
  const keepOpen = (ids: string[]) => { const more = ids.filter((id) => !store.collapsed.includes(`open:ch:${id}`)); if (more.length) store.set({ collapsed: [...store.collapsed, ...more.map((id) => `open:ch:${id}`)] }); };
  const fold = (id: string, open: boolean) => {
    const was = shut.why === why ? shut.ids.filter((x) => x !== id) : [];
    if (open) { setShut({ why, ids: was }); keepOpen([id]); return; }
    setShut({ why, ids: [...was, id] });
    if (store.collapsed.includes(`open:ch:${id}`)) store.set({ collapsed: store.collapsed.filter((k) => k !== `open:ch:${id}`) });
  };
  const everyOne = () => { const ids = [...tree.map((n) => n.id), UNSORTED]; keepOpen(ids); setShut({ why: '', ids: [] }); };
  // (D693) The first chapter made: the events that were listed stay in sight, under Unsorted, to be put into it.
  const had = useRef({ project: s.projectId, chapters: tree.length });
  useLayoutEffect(() => {
    const was = had.current;
    had.current = { project: s.projectId, chapters: tree.length };
    if (was.project === s.projectId && !was.chapters && tree.length) keepOpen([UNSORTED]);
  }, [s.projectId, tree.length]);
  const none = () => { setShut({ why, ids: [...self] }); s.set({ collapsed: s.collapsed.filter((k) => !k.startsWith('open:ch:')) }); };

  // (D676) Only the events that change something on the map in view.
  const near = s.listInView && canBeInView(), around = useInView(near);
  // The rows: worked out again only when the story, or what is asked of it, changes.
  const drawnKey = `${w.tableRevision('effect')}|${w.tableRevision('feature')}|${w.tableRevision('relation')}|${statusStamp(w)}`;
  const key = [w.serial, w.tableRevision('event'), w.tableRevision('event_group'), w.tableRevision('event_group_member'), w.tableRevision('branch'), s.branch, by, find, s.storyUndrawn ? drawnKey : '', around?.key ?? '', by === 'date' ? filterKey() : [...tree.map((n) => n.id), UNSORTED].filter(isOpen).join(','), s.collapsed.includes('story-periods'), calendarNow().name].join('|');
  const spans = periods(w), lanes = periodRows(w);
  const kept = useRef<{ key: string; spans: typeof spans; lanes: typeof lanes; n: number; r: StoryRows; tops: number[]; dateOf: (e: EventRow) => string }>(null as never);
  if (kept.current?.key !== key || kept.current.spans !== spans || kept.current.lanes !== lanes) {
    const drawn = s.storyUndrawn ? drawnTest(w) : null, year = (e: EventRow) => fmt(fromStore(e.start_day, e.start_ms), 'year');
    // (scale-25, D587) A small heading over each year's events (each decade's in a story of more than 300 years); the
    // rows under a year's heading give only the day and the month.
    const first = dated.length ? year(dated[0]) : '', last = dated.length ? year(dated[dated.length - 1]) : '', decades = /^\d+$/.test(first) && /^\d+$/.test(last) && Number(last) - Number(first) > 300;
    const headOf = (e: EventRow) => (undated(e) ? 'No date yet' : decades ? `${Math.floor(Number(year(e)) / 10) * 10}s` : year(e));
    const dateOf = (e: EventRow) => {
      if (undated(e)) return '';
      const t = fromStore(e.start_day, e.start_ms), y = year(e);
      if (decades) return fmt(t, e.precision === 'year' ? 'year' : 'day');
      if (e.precision === 'year') return '';
      const full = fmt(t, 'day');
      return full.endsWith(y) ? full.slice(0, -y.length).replace(/[\s,]+$/, '') : full;
    };
    const r = storyRows(w, { events, by, open: isOpen, finds: find ? (name) => nameMatches(name, find) : null, wants: drawn || around ? (id) => (!drawn || !drawn(id)) && (!around || around.event(id)) : null, shows: (id) => eventVisible(w, id), headOf,
      periods: { list: spans, rows: lanes, open: !s.collapsed.includes('story-periods'), says: (p) => periodName(p, calendarNow()) } });
    const tops = [0];
    for (const x of r.rows) tops.push(tops[tops.length - 1] + heightOf(x));
    kept.current = { key, spans, lanes, n: (kept.current?.n ?? 0) + 1, r, tops, dateOf };
  }
  const { r, tops, dateOf } = kept.current, count = r.rows.length;
  const lines = r.runs.flatMap((run) => { const i = lineIn(run, r.rows, at); return i === null ? [] : [{ y: tops[i], left: by === 'date' ? 8 : 8 + 16 * (r.rows[run.at[0]] as { depth: number }).depth }]; });

  // Only the rows in sight, and some above and below them, are drawn.
  const box = useRef<HTMLDivElement>(null), seen = useRef(false), [win, setWin] = useState<[number, number]>([0, 60]);
  const rowAt = (y: number) => { let lo = 0, hi = count; while (lo < hi) { const m = (lo + hi) >> 1; if (tops[m + 1] <= y) lo = m + 1; else hi = m; } return lo; };
  const measure = () => {
    const el = box.current;
    if (!el) return;
    const a = count <= ALL ? 0 : Math.max(0, (rowAt(el.scrollTop) & ~7) - 16), b = count <= ALL ? count : Math.min(count, ((rowAt(el.scrollTop + el.clientHeight) + 8) & ~7) + 16);
    if (a !== win[0] || b !== win[1]) setWin([a, b]);
    seen.current = lines.some((l) => l.y >= el.scrollTop && l.y <= el.scrollTop + el.clientHeight);
  };
  const again = useRef(measure);
  again.current = measure;
  useLayoutEffect(() => { again.current(); }, [kept.current.n, chosenKey]);
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(() => again.current()); ro.observe(el); return () => ro.disconnect(); }, []);
  useKeptScroll(`story:${s.projectId}:${page}:${by}`, box);
  const into = (y: number, h: number) => {
    const el = box.current;
    if (el && (y < el.scrollTop || y + h > el.scrollTop + el.clientHeight)) el.scrollTop = Math.max(0, y - (el.clientHeight - h) / 2);
  };
  // What is chosen elsewhere is brought into view here, in its own chapter first.
  useLayoutEffect(() => {
    if (chosen?.id !== picked.current) picked.current = null;
    if (!chosen) return;
    const home = chosen.kind === 'event' ? homeChapter(w, chosen.id) ?? UNSORTED : null, places = r.rows.flatMap((x, i) => ((chosen.kind === 'event' ? x.kind === 'event' && x.ev.id === chosen.id : chosen.kind === 'period' ? x.kind === 'period' && x.p.id === chosen.id : x.kind === 'chapter' && x.id === chosen.id) ? [i] : []));
    const el = box.current, inView = (i: number) => !!el && tops[i] >= el.scrollTop && tops[i + 1] <= el.scrollTop + el.clientHeight;
    const i = places.find(inView) ?? places.find((k) => (r.rows[k] as { chapter?: string }).chapter === home) ?? places[0];
    if (i !== undefined) into(tops[i], tops[i + 1] - tops[i]);
  }, [chosenKey, by]);
  // The date's line is followed: by date always while no event is chosen (history-46), by chapter while it is in sight.
  const dateKey = `${at.day}:${at.ms}`, before = useRef('');
  useLayoutEffect(() => {
    const first = !before.current.endsWith(`:${by}`);
    before.current = `${dateKey}:${by}`;
    if (!lines.length || (by === 'date' ? chosen?.kind === 'event' : first || !seen.current)) return;
    const el = box.current!, mid = el.scrollTop + el.clientHeight / 2, l = lines.reduce((a, x) => (Math.abs(x.y - mid) < Math.abs(a.y - mid) ? x : a));
    if (l.y < el.scrollTop + 8 || l.y > el.scrollTop + el.clientHeight - 8) into(l.y - ROW, 2 * ROW);
    again.current();
  }, [dateKey, by]);

  const [over, setOver] = useState<Over | null>(null);
  const settle = (id: string) => { picked.current = id; if (by === 'chapter') keepOpen([...self].filter(isOpen)); };
  const acts = useRef<Acts>(null as never);
  const drop = (o: Over, copy: boolean) => { const to = r.rows.find((x) => x.kind === 'chapter' && x.id === o.key) as Extract<StoryRow, { kind: 'chapter' }> | undefined; letGo(o, copy, !!to?.open); };
  acts.current = { order: r.order, at, fold, settle, over, setOver, drop };
  const overAt = (ev: DragEvent): Over | null => {
    const el = box.current!, y = ev.clientY - el.getBoundingClientRect().top + el.scrollTop, i = rowAt(y), row = r.rows[i];
    return row ? placeOver(row, (y - tops[i]) / (tops[i + 1] - tops[i])) : null;
  };

  const [from, to] = [Math.min(win[0], count), Math.min(win[1], count)];
  const within = by === 'chapter' || spans.length ? r.rows.slice(from, to).map((x) => (x.kind === 'chapter' ? x.facts?.from && x.facts.to && compare(at, x.facts.from) >= 0 && compare(at, x.facts.to) <= 0 : x.kind === 'period' && periodsAt([x.p], at).length) ? 1 : 0).join('') : '';
  const sig = [kept.current.n, from, to, chosenKey, s.chosen('event').join(','), now ?? '', s.eventFilter?.join(',') ?? '*', drawnKey, [...s.problemEvents().keys()].join(','), over ? `${over.key}/${over.where}` : '', w.tableRevision('event_type'), within].join('|');

  // (D7005) Ctrl+A in the list, or in its filter with something typed: all it shows, the one chosen staying first.
  const chooseAll = () => {
    if (!r.order.length) return;
    const first = chosen?.kind === 'event' && r.order.includes(chosen.id) ? chosen.id : r.order[0];
    s.set({ selection: { kind: 'event', id: first }, multi: r.order.length > 1 ? { kind: 'event', ids: r.order } : null, designAll: null });
  };
  const setFilter = (v: string) => s.set({ listFilters: { ...s.listFilters, events: v } });
  const hidden = s.eventFilter ? events.reduce((n, e) => n + (hiddenByHand(w, e.id) ? 1 : 0), 0) : 0;
  // How many, from when to when: of the whole story, or by date of the chapter gone into.
  const mine = by === 'date' && now ? events.filter((e) => eventVisible(w, e.id)) : events, timed = mine === events ? dated : mine.filter((e) => !undated(e)), waiting = mine.length - timed.length, ends = timed.length ? [fromStore(timed[0].start_day, timed[0].start_ms), fromStore(timed[timed.length - 1].start_day, timed[timed.length - 1].start_ms)] as const : null;
  const many = `${find || s.storyUndrawn || around ? `${r.found.toLocaleString()} of ` : ''}${mine.length.toLocaleString()} ${mine.length === 1 ? 'event' : 'events'}`, years = ends ? sayYears(ends[0], ends[1], calendarNow()) : '';
  const newEvent = () => s.set({ dialog: 'new-event' });
  const menu = (): MenuItem[] => [
    ...(tree.length ? [{ label: 'By chapter', checked: by === 'chapter', testId: 'story-by-chapter', run: () => s.set({ storyBy: 'chapter' }) }, { label: 'By date', checked: by === 'date', testId: 'story-by-date', run: () => s.set({ storyBy: 'date' }) }, 'divider'] satisfies MenuItem[] : []),
    { label: 'Only events still to draw', checked: s.storyUndrawn, testId: 'story-undrawn', run: () => s.set({ storyUndrawn: !s.storyUndrawn }) },
    ...(canBeInView() ? [inViewItem()] : []),
    ...(tree.length ? ['divider',
      ...(by === 'chapter' ? [{ label: 'Open every chapter', testId: 'story-open-all', run: everyOne }, { label: 'Fold every chapter', testId: 'story-fold-all', run: none }] : []),
      { label: 'Show every chapter', disabled: !s.eventFilter, why: 'None is hidden', testId: 'events-groups-all', run: () => s.set({ eventFilter: null }) },
      { label: 'Hide every chapter', testId: 'events-groups-none', run: () => s.set({ eventFilter: [] }) }] satisfies MenuItem[] : []),
    ...(make && !planning() ? ['divider',
      { label: 'New event…', shortcut: 'Ctrl+E', testId: 'events-new', run: newEvent },
      { label: 'New chapter…', testId: 'story-new-chapter', run: () => void newChapterAsked() },
      { label: 'New theme…', testId: 'story-new-theme-menu', run: () => void newChapterAsked('', true) },
      { label: 'New period…', note: 'a stretch of time with a name and a colour', testId: 'story-new-period-menu', run: () => newPeriodHere() },
      { label: 'Event types…', testId: 'open-event-types', run: () => s.panelOrDialog('types', 'event-types') }] satisfies MenuItem[] : []),
  ];
  return (
    <div className="list-panel story-panel" data-list="story" data-testid="story-panel" onKeyDown={(e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'a' || (e.target instanceof HTMLInputElement && !(find && e.target.type === 'search'))) return;
      e.preventDefault(); e.stopPropagation(); chooseAll();
    }}>
      <div className="list-filter" data-looks="">
        <input type="search" placeholder="Filter the story" value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setFilter(''); }} data-testid="list-filter-events" aria-label="Filter the story by name" />
        {find && r.order.length > 1 && <button className="small" onClick={chooseAll} title={keyWords('All the filter shows (Ctrl+A)')} data-testid="choose-listed-events">Choose all {r.order.length}</button>}
        <button className="small icon-only" onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); openMenu({ clientX: b.left, clientY: b.bottom + 2, preventDefault: () => {} }, menu(), 'The story'); }} aria-haspopup="menu" title="How the story is listed, and more" aria-label="How the story is listed, and more" data-testid="events-more"><Icon name="down" size={12} /></button>
      </div>
      <div className="story-head">
        <span className="muted cut story-count" title={ends || waiting ? [`${many}${ends ? `, ${sayWhen(ends[0], ends[1], calendarNow())}` : ''}`, waiting > 0 && `${waiting} with no date yet`].filter(Boolean).join('; ') : undefined} data-testid="story-count">{mine.length > 0 && <><span>{many}</span>{!find && !s.storyUndrawn && !around && years && <span>{` · ${years}`}</span>}</>}</span>
        {make && <button className="small plan-hide" onClick={() => void newChapterAsked()} title={now && now !== UNSORTED ? `A new chapter inside “${chapterName(now)}”` : 'A new chapter: a war, a reign, a century'} data-testid="gp-new-create">+ Chapter</button>}
        {/* (D538, history-123) In History the Time bar has "+ Event". */}
        {make && !timeBar && <button className="small plan-hide" onClick={newEvent} title={keyWords('A new event at the date being viewed (Ctrl+E)')} data-testid="add-events">+ Event</button>}
      </div>
      {/* What narrows the list, each said once with its way back. */}
      {by === 'date' && now && <div className="story-only" data-testid="story-in-chapter"><span className="muted cut">Only “{chapterName(now)}”</span><button className="small" onClick={() => enterChapter(null)} data-looks="">whole story</button></div>}
      {hidden > 0 && <div className="story-only" data-testid="events-hidden"><span className="muted cut">{hidden} hidden by the choice of chapters</span><button className="small" onClick={() => s.set({ eventFilter: null })} data-looks="">show all</button></div>}
      {near && <OnlyInView />}
      {s.storyUndrawn && <div className="story-only" data-testid="story-only-undrawn"><span className="muted cut">Only events still to draw</span><button className="small" onClick={() => s.set({ storyUndrawn: false })} data-looks="">show all</button></div>}
      <div className="lists story-rows" ref={box} data-looks="" onScroll={() => measure()}
        onDragOver={(e) => { if (!carried) return; const o = overAt(e); if (o) { e.preventDefault(); e.dataTransfer.dropEffect = 'events' in carried && (e.ctrlKey || e.metaKey) ? 'copy' : 'move'; } if (o?.key !== over?.key || o?.where !== over?.where) setOver(o); }}
        onDragLeave={(e) => { if (over && !e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null); }}
        onDrop={(e) => { const o = carried ? overAt(e) : null; if (o) { e.preventDefault(); drop(o, e.ctrlKey || e.metaKey); } carried = null; setOver(null); }}
        onDragEnd={() => { carried = null; setOver(null); }}>
        <div className="story-all" style={{ paddingTop: tops[from], paddingBottom: tops[count] - tops[to] }}>
          <Drawn sig={sig} r={r} from={from} to={to} acts={acts} dateOf={dateOf} />
          {lines.map((l, i) => <div key={i} className="events-now-line" style={{ top: l.y, left: l.left }} data-testid="events-now-line" title={`The date viewed: ${fmt(at)}`} />)}
        </div>
        {!events.length && <div className="muted pad list-empty" data-testid="events-empty">{make ? <>No events yet: <button className="small primary plan-hide" onClick={newEvent} data-testid="add-events-first">+ Event</button> makes one.</> : 'No events yet: they are made in History and on the Timeline.'}</div>}
        {!!events.length && !count && <div className="muted pad" data-testid="story-nothing">{find ? `Nothing here has “${find}” in its name.` : s.storyUndrawn ? 'No event is still to draw.' : 'Every event is hidden.'}</div>}
      </div>
    </div>
  );
}
