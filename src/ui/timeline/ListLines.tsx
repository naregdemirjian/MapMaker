// The words of the List (D688): for each event a line with its name and the columns chosen, for each chapter (D690: or type,
// status, period) a heading with its total; and over them the columns' names. A click chooses (with Ctrl or Shift several), a double-click changes what a cell says, in
// its place; the arrow keys go from line to line and fold. (D689) It is written like an outline: Enter opens a line for a
// new event under the one chosen (`WriteLine`), Tab puts events into the one above, Shift+Tab takes them out, Alt with ↑ ↓
// moves those with no date yet; or they are dragged. Only the lines in sight are elements of the page. The bars beside them
// are drawn with the years (`listRows`).
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { compare, fromApproxYear, fromStore, NO_DATE, stepDate, type Instant } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { UNSORTED } from '../../domain/chapters.ts';
import { readWhen, type When } from '../../domain/event-line.ts';
import { changesText, eventFacts, shotsOver } from '../../domain/event-table.ts';
import { endAfter, eventTypes, typeColor } from '../../domain/event-types.ts';
import { lastsSays, readLasts, whenSays } from '../../domain/event-when.ts';
import { clock, sayAgo, sayDay } from '../../domain/diary.ts';
import { placeOf } from '../../domain/event-outline.ts';
import { period, periodName, periodWhen } from '../../domain/periods.ts';
import { sayYears } from '../../domain/plan-time.ts';
import { STATUS_NAMES, statusOf, type Status } from '../../domain/status.ts';
import type { EventRow } from '../../world-model/schema.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterNow, enterChapter } from '../chapter.ts';
import { chapterMenu } from '../chapter-acts.ts';
import { groupItems, openMenu } from '../components/ContextMenu.tsx';
import { Fold, Icon } from '../components/Icon.tsx';
import { timesOf } from '../diary.ts';
import type { Part } from '../find/Filters.tsx';
import { DateField } from '../inputs.tsx';
import { showAlone, showChapter } from '../panels/Story.tsx';
import { choosePeriod, periodMenu, zoomToPeriod } from '../period-acts.ts';
import { planning } from '../plan/turn.ts';
import { StatusMark, statusItems } from '../status.tsx';
import { store, type MenuItem } from '../store.ts';
import { chooseChapter, giveDate } from './acts.ts';
import { around, dayViewed } from './adding.ts';
import { BOXED, CellBox, type Boxed } from './CellBoxes.tsx';
import { columnItems, headingMenu, partOfOf, periodMarks, periodsOf, showColumn, sortBy, sortedSays, sortItems, whoIn, type Column, type ColumnId } from './columns.ts';
import { groupChoices, groupNow, groupSays } from './groups.ts';
import { foldOf, HEADING, lineAt, lineId, NEW_LINE, type List, type ListLine } from './list.ts';
import { AskBox, Asked, askItems } from './Narrow.tsx';
import { PART_OF } from './narrow.ts';
import { carriedSays, dropAt, dropped, putInside, putOutside, putPast, type Dropping, type WritingNow } from './outline-acts.ts';
import type { Chapter, Item } from './story.ts';
import { WriteLine, type WriteActs } from './WriteLine.tsx';

/** What is typed into a cell; and what is chosen on it, from a menu or a list under it. */
type Typed = 'name' | 'when' | 'start' | 'end' | 'lasts';
const TYPED: ReadonlySet<string> = new Set<Typed>(['name', 'when', 'start', 'end', 'lasts']), CHOSEN: ReadonlySet<string> = new Set<ColumnId>(['type', 'chapters', 'status', 'who', 'partof']);
/** What the page does for the lines, and the lines for the page. */
export interface ListActs extends WriteActs {
  /** A line's own menu. */
  menu: (e: MouseEvent, id: string) => void;
  /** An event chosen here, by hand: nothing goes up or down for it. */
  byHand: (id: string) => void;
  /** Brought into sight, only as far as it needs. */
  near: (id: string) => void;
  /** Under the hand (null: none). */
  point: (id: string | null) => void;
  scrollBy: (d: number) => void;
  /** A new event written right beneath a line. */
  writeUnder: (line: string) => void;
  /** An event's name ready for typing, or its date: for F2, Rename and a double-click on its bar; for "Give it a date". */
  edit?: (id: string, date?: boolean) => void;
}

const startOf = (e: EventRow): Instant => fromStore(e.start_day, e.start_ms), endOf = (e: EventRow): Instant | null => (e.end_day === null ? null : fromStore(e.end_day, e.end_ms ?? 0));
export const toggleFold = (l: ListLine): void => store.toggleCollapsed(l.event ? foldOf.event(l.event.id) : foldOf.chapter(l.chapter));
/** How many of those who take part are named. */
const WHO = 4;
const events = (n: number): string => `${n.toLocaleString('en')} ${n === 1 ? 'event' : 'events'}`;

// ---- what the cells say

function Said({ c, x, chapter, colour, one, date }: { c: ColumnId; x: Item; /** The chapter it stands under. */ chapter: string; colour: string; /** It is the one chosen. */ one: boolean; /** Its date is to be typed. */ date: (id: string) => void }) {
  const w = store.world!, e = x.e, cal = calendarNow(), f = eventFacts(w).get(e.id), said = statusOf(w, 'event', e.id);
  if (x.waits && (c === 'when' || c === 'start')) return <><i className="tl-dot dashed" />{one ? <button className="link plan-hide" onClick={() => date(e.id)} title="Type its date here (Ctrl+Enter); or double-click its place on the years" data-testid="list-give-date">Give it a date</button> : <span className="muted">no date yet</span>}</>;
  if (x.waits && (c === 'end' || c === 'lasts' || c === 'shots' || (c === 'drawn' && said !== 'none'))) return null;
  switch (c) {
    case 'when': return <span>{whenSays(startOf(e), endOf(e), cal, e.precision)}</span>;
    case 'start': return <span>{whenSays(startOf(e), null, cal, e.precision)}</span>;
    case 'end': { const t = endOf(e); return <span>{t && whenSays(t, null, cal, e.precision)}</span>; }
    case 'lasts': return <span className="muted">{lastsSays(startOf(e), endOf(e))}</span>;
    case 'drawn':
      if (f) return <><i className="tl-dot" style={{ background: colour }} /><span>{x.land ? regions(x.land) : `${f.drawn} ${f.drawn === 1 ? 'change' : 'changes'}`}</span></>;
      if (said === 'none') return <><Icon name="none" size={12} /><span className="muted">nothing to draw</span></>;
      return <><i className="tl-dot hollow" />{one ? <button className="link plan-hide" onClick={() => store.drawInHistory(e.id)} title="On to History, where what is drawn goes into it" data-testid="list-draw">Draw it</button> : <span className="muted">to draw</span>}</>;
    case 'changes': return <span>{f ? f.changes.reduce((n, [, m]) => n + m, 0) : ''}</span>;
    case 'type': { const own = typeColor(w, e.type_id); return <>{own && <span className="swatch round" style={{ background: own }} />}<span>{w.get('event_type', e.type_id)?.name ?? 'Event'}</span></>; }
    case 'chapters': return <>{x.of.filter((id) => id !== chapter).map((id) => w.get('event_group', id)).map((g, i) => g && <span key={g.id} className="tl-in"><span className="swatch round" style={{ background: g.color }} />{g.name}{i < x.of.length - 2 ? ',' : ''}</span>)}</>;
    case 'who': { const { said: list, drawn } = whoIn(e), all = [...list, ...drawn], more = all.length - WHO; return all.length ? <span>{list.slice(0, WHO).join(', ')}{drawn.length > 0 && list.length < WHO && <span className="muted">{list.length > 0 && ', '}{drawn.slice(0, WHO - list.length).join(', ')}</span>}{more > 0 && <span className="muted"> and {more} more</span>}</span> : null; }
    // (The shortest by its name, the longer ones around it by their colours.)
    case 'period': { const l = periodsOf(x), mark = (p: (typeof l)[number]) => <span key={p.id} className="swatch period-mark" style={{ background: p.color }} />; return l.length ? <>{mark(l[0])}<span>{periodName(l[0], cal)}</span>{l.slice(1, 5).map(mark)}</> : null; }
    case 'partof': { const o = partOfOf(e); return o ? <span>{o.name}</span> : null; }
    case 'text': return <span className="muted">{e.description.trim().split('\n', 1)[0].slice(0, 200)}</span>;
    case 'made': case 'changed': { const t = timesOf('event', e.id), s = c === 'made' ? t?.made : t?.changed; return s ? <span className="muted">{sayAgo(s.at, Date.now())}</span> : null; }
    case 'status': return said ? <><StatusMark at={said} />{said === 'none' && <Icon name="none" size={12} />}<span>{STATUS_NAMES[said]}</span></> : null;
    case 'shots': return <span>{shotsOver(w, e) || ''}</span>;
  }
}
/** What a cell says in full, or how it is changed. */
function hint(c: ColumnId, x: Item): string | undefined {
  const f = eventFacts(store.world!).get(x.id), how = x.waits && TYPED.has(c) && c !== 'end' && c !== 'lasts' ? 'It has no date yet. Double-click: type one' : TYPED.has(c) ? 'Double-click to change it' : CHOSEN.has(c) ? 'Double-click, or a click once it is chosen: change it' : undefined;
  if (c === 'drawn' || c === 'changes') return f ? changesText(f.changes) : statusOf(store.world!, 'event', x.id) === 'none' ? 'Nothing to draw' : 'Nothing is drawn in it yet';
  if (c === 'who') { const { said, drawn } = whoIn(x.e); return [said.join(', '), drawn.length ? `In what is drawn: ${drawn.join(', ')}` : '', how].filter(Boolean).join('\n'); }
  if (c === 'period') { const l = periodsOf(x); return l.length ? `${l.map((p) => `${periodName(p, calendarNow())} (${periodWhen(p, calendarNow())})`).join('\n')}\nIt goes by its date` : undefined; }
  if (c === 'partof') { const o = partOfOf(x.e); return o ? `Part of ${o.name}${placeOf(x.e.presentation).partOf === o.id ? '' : ', by its dates'}\n${how}` : how; }
  if (c === 'text') return `${x.e.description.trim().slice(0, 600)}${x.e.description.trim() ? '\n' : ''}Double-click to write it`;
  if (c === 'made' || c === 'changed') { const t = timesOf('event', x.id), s = c === 'made' ? t?.made : t?.changed; return s ? `${sayDay(s.at, Date.now())}, ${clock(s.at)}` : undefined; }
  return how;
}
/** What the menu on a cell offers. */
function choices(c: ColumnId, id: string): MenuItem[] {
  const w = store.world!, now = w.get('event', id)?.type_id;
  if (c === 'status') return statusItems('event', [id]);
  if (c === 'chapters') { const all = groupItems(w, [id]); return all.length ? all : [{ label: 'No chapters yet', disabled: true, run: () => {} }]; }
  return eventTypes(w).map((t) => ({ label: t.name, checked: t.id === now, testId: `list-type-${t.name}`, run: () => store.execute((wd) => cmd.updateEvent(wd, id, { type_id: t.id })) }));
}

// ---- a cell being typed into

const change = (e: EventRow, patch: Parameters<typeof cmd.updateEvent>[2]): void => { store.execute((w) => cmd.updateEvent(w, e.id, patch)); if (patch.start) store.set({ time: patch.start }); };
/** `done`: the box is put away (`kept`: what was typed is kept). `level`: Tab in a name, the event a level in, or out. */
function TypedCell({ c, x, done, level }: { c: Typed; x: Item; done: (kept: boolean) => void; level: (id: string, out: boolean) => void }) {
  const e = x.e, cal = calendarNow(), none = !!x.waits, start = startOf(e), end = endOf(e), was = c === 'name' ? e.name : none ? '' : c === 'when' ? whenSays(start, end, cal, e.precision) : lastsSays(start, end);
  const [text, setText] = useState(was), box = useRef<HTMLInputElement>(null), over = useRef(false);
  useLayoutEffect(() => { box.current?.focus({ preventScroll: true }); box.current?.select(); }, []);
  if (c === 'start' || c === 'end') {
    const put = (t: Instant | null) => { if (over.current) return; const own = c === 'start' ? (none ? null : start) : end; if (none && t) giveDate(e.id, t); else if (t ? !own || compare(t, own) !== 0 : c === 'end' && own) change(e, c === 'start' ? { start: t! } : { end: t }); over.current = true; done(true); };
    return <span className="tl-cell-date" onKeyDown={(q) => { if (q.key === 'Escape') { q.preventDefault(); q.stopPropagation(); over.current = true; done(false); } }}><DateField autoFocus value={c === 'end' ? end : none ? null : start} allowEmpty={c === 'end' || none} placeholder={none ? 'no date yet' : 'at once'} onChange={put} testId={`list-edit-${c}`} /></span>;
  }
  // (Of one with no date yet, from the date viewed on.)
  const at: When = none ? { start: dayViewed(), end: null, precision: 'day' } : { start, end, precision: e.precision as When['precision'] }, typed = c === 'when' && text.trim() && text !== was ? readWhen(text, around(none ? store.time : start)) : null;
  const long = c === 'lasts' && text.trim() && text !== was ? readLasts(text) : null, wrong = text !== was && !!text.trim() && (c === 'when' ? !typed || !!typed.backwards : c === 'lasts' && !long);
  /** `far`: gone elsewhere, where nothing holds it back. */
  const keep = (far: boolean) => {
    if (over.current) return;
    if (wrong) {
      store.toast(typed ? 'It would end before it starts.' : c === 'lasts' ? `“${text.trim()}” is not understood as a length: “35 days”, “3 months”, “2 years”.` : `“${text.trim()}” is not understood as a date.`, 'refusal');
      if (!far) { box.current?.select(); return; }
    }
    over.current = true;
    if (wrong || text === was) { done(!wrong); return; }
    if (c === 'name' && text.trim()) change(e, { name: text.trim() });
    else if (typed) { if (none) giveDate(e.id, typed.start, typed.end, typed.precision); else change(e, { start: typed.start, end: typed.end, precision: typed.precision }); }
    else if (c === 'lasts') change(e, { end: long ? endAfter(start, long) : null });
    // (Emptied, and Enter: it has no date any more.)
    else if (c === 'when' && !text.trim() && !far) change(e, { start: NO_DATE });
    done(true);
  };
  const key = (q: KeyboardEvent) => {
    if (q.nativeEvent.isComposing) return;
    if (q.key === 'Escape') { q.preventDefault(); q.stopPropagation(); over.current = true; done(false); }
    else if (q.key === 'Enter') { q.preventDefault(); q.stopPropagation(); keep(false); }
    else if (c === 'name' && q.key === 'Tab' && !q.ctrlKey && !q.altKey && !q.metaKey) { q.preventDefault(); q.stopPropagation(); if (text.trim() && text.trim() !== e.name) change(e, { name: text.trim() }); level(e.id, q.shiftKey); }
    // (Up and down in the dates: by a day, with Shift a month, with Alt a year; by what they are said in.)
    else if (c === 'when' && !wrong && (q.key === 'ArrowUp' || q.key === 'ArrowDown')) {
      q.preventDefault(); q.stopPropagation();
      if (none && !typed) { setText(whenSays(at.start, null, cal, 'day')); return; }
      const now = typed ?? at, unit = q.altKey || now.precision === 'year' || now.precision === 'circa' ? 'year' : q.shiftKey || now.precision === 'month' ? 'month' : 'day', n = q.key === 'ArrowUp' ? 1 : -1;
      setText(whenSays(stepDate(now.start, unit, n, cal), now.end && stepDate(now.end, unit, n, cal), cal, now.precision));
    }
  };
  return <input ref={box} className={wrong ? 'wrong' : ''} value={text} onChange={(q) => setText(q.target.value)} onKeyDown={key} onBlur={() => { if (document.activeElement !== box.current) keep(true); /* (else only the window lost the keyboard) */ }} placeholder={c === 'name' ? e.name : c === 'lasts' ? 'at once' : 'no date yet'}
    title={c === 'when' ? '“1 June 2030”, “1 Nov to 6 Dec 1240”, “1206”. ↑↓: a day (Shift: a month, Alt: a year). Empty: no date yet' : c === 'lasts' ? '“35 days”, “3 months”, “2 years”; empty: at once' : undefined} aria-label={c === 'name' ? 'Name' : c === 'when' ? 'When it is' : 'How long it lasts'} autoComplete="off" spellCheck={c === 'name'} data-testid={`list-edit-${c}`} />;
}

// ---- the lines

interface LineActs { done: (kept: boolean) => void; level: (id: string, out: boolean) => void; date: (id: string) => void }
const Line = memo(function Line({ l, names, columns, sel, one, typed, faded, held, into, colour, marked, acts }: { l: ListLine; names: number; columns: readonly Column[]; sel: boolean; /** The only one chosen. */ one: boolean; typed: Typed | Boxed | null; faded: boolean; /** In the hand; and what is in the hand would become part of it. */ held: boolean; into: boolean; colour: string; /** With the periods it begins in at its edge. */ marked: boolean; acts: LineActs; sig: string }) {
  const x = l.event!, e = x.e, said = statusOf(store.world!, 'event', e.id), marks = marked ? periodMarks(x) : [];
  return (
    <div className={`tl-line${sel ? ' sel' : ''}${one ? ' one' : ''}${faded || l.only ? ' faded' : ''}${x.off ? ' off' : ''}${held ? ' held' : ''}${into ? ' drop-on' : ''}`} style={{ top: l.y, height: l.h }} role="option" aria-selected={sel} data-line={l.id} data-depth={l.depth} data-drop={`event:${e.id}`} data-looks="" data-testid={`line-${e.name}`}>
      <div className="tl-line-name" style={{ width: names, paddingLeft: l.inset }} data-col="name">
        {marks.length > 0 && <span className="tl-line-periods" title={marks.flatMap((p) => (p ? [periodName(p, calendarNow())] : [])).join('\n')} data-testid={`list-periods-${e.name}`}>{marks.map((p, i) => <i key={i} style={p && { background: p.color }} />)}</span>}
        {l.held ? <span className="twisty" title={l.open ? 'Fold the events inside it' : `Open: ${events(l.held)} inside it`} data-testid={`list-fold-${e.name}`}><Fold open={l.open} /></span> : <span className={l.under ? 'tl-part' : 'tl-slot'} />}
        {typed === 'name' ? <TypedCell c="name" x={x} done={acts.done} level={acts.level} /> : <>
          {x.key && <span className="tl-key" title="A key event"><Icon name="star" size={12} /></span>}
          <span className={`tl-line-word${x.key ? ' key' : ''}`} title={e.name}>{e.name}</span>
          {x.off && <span className="muted">(inactive)</span>}
          <StatusMark at={said} />
          {!l.open && <span className="tl-line-held muted" data-testid={`list-held-${e.name}`}>{l.held} within</span>}
        </>}
      </div>
      {columns.map((c) => <div key={c.id} className={`tl-cell ${c.id}${TYPED.has(c.id) || CHOSEN.has(c.id) || BOXED.has(c.id) ? ' can' : ''}`} style={{ width: c.w }} data-col={c.id} title={typed === c.id ? undefined : hint(c.id, x)}>
        {typed === c.id && TYPED.has(c.id) ? <TypedCell c={c.id as Typed} x={x} done={acts.done} level={acts.level} /> : <Said c={c.id} x={x} chapter={l.chapter} colour={colour} one={one} date={acts.date} />}
        {typed === c.id && BOXED.has(c.id) && <CellBox c={c.id as Boxed} e={e} done={acts.done} />}
      </div>)}
    </div>
  );
});

/** (D690) What a heading is, and which one ('': of those that are in no chapter, have no status, begin in no period). */
function headOf(list: List, id: string): { is: 'chapter' | 'type' | 'status' | 'period'; key: string } {
  const is = list.by.split(':')[0] as 'chapter' | 'type' | 'status' | 'period';
  return { is, key: is === 'chapter' ? (id === UNSORTED ? '' : id) : id.slice(is.length + 1) };
}
const regions = (n: number): string => `${n.toLocaleString('en')} ${n === 1 ? 'region' : 'regions'}`;
/** A heading: its name with what it can do, and its total: the years, how much is drawn, the land that changes hands, those with no date yet. */
function Heading({ l, ch, y, names, sel, entered, list, into }: { l: ListLine; ch: Chapter; y: number; names: number; sel: boolean; entered: boolean; list: List; /** What is in the hand would go into it. */ into: boolean }) {
  const { is, key } = headOf(list, l.chapter), chapter = is === 'chapter', menu = (e: MouseEvent) => openMenu(e, headingItems(l, list), ch.name), none = ch.waits ?? 0, p = is === 'period' && key ? period(store.world!, key) : null, cal = calendarNow();
  return (
    <div className={`tl-line head${sel ? ' sel' : ''}${ch.theme ? ' theme' : ''}${into ? ' drop-on' : ''}`} style={{ top: y, height: HEADING }} role="option" aria-selected={sel} aria-expanded={l.open} data-line={l.id} data-chapter={ch.id} data-looks="" data-testid={`list-chapter-${ch.name}`}
      title={`${ch.name}: ${events(l.held)}. ${chapter && key ? 'A click: its page; a double-click goes into it' : p ? 'A click: its page; a double-click: its years' : `A click ${l.open ? 'folds it' : 'opens it'}`}`} onContextMenu={menu}>
      <div className="tl-line-name" style={{ width: names, paddingLeft: l.inset }}>
        {chapter || l.held ? <span className="twisty" title={l.open ? 'Fold it to one line' : 'Open it'} data-testid={`list-fold-${ch.name}`}><Fold open={l.open} /></span> : <span className="tl-slot" />}
        {is !== 'status' ? <span className={is === 'period' ? 'swatch period-mark' : 'swatch round'} style={{ background: ch.colour }} /> : <span className="tl-head-mark">{key === 'none' ? <Icon name="none" size={12} /> : <StatusMark at={(key || null) as Status | null} />}</span>}
        <span className="tl-line-word">{ch.name}</span>
        {chapter && key && <StatusMark at={statusOf(store.world!, 'chapter', key)} />}
        <span className="row-tools" onDoubleClick={(e) => e.stopPropagation()}>
          {chapter && <><button className="icon-only" onClick={(e) => { if (e.altKey) showAlone(ch.id); else showChapter(ch.id, false); }} title="Hide it on the timeline and in the lists (the map shows every chapter always). Alt+click: this one alone" aria-label={`Hide ${ch.name}`} data-testid={`list-hide-${ch.name}`}><Icon name="eye" size={14} /></button>
          <button className="icon-only" onClick={() => enterChapter(entered ? null : ch.id)} title={entered ? 'Back to the whole story' : 'Go into it: the timeline and the lists show only it'} aria-label={`Go into ${ch.name}`} data-testid={`list-enter-${ch.name}`}><Icon name={entered ? 'close' : 'arrow-right'} size={14} /></button></>}
          <button className="icon-only" onClick={menu} title="More" aria-label={`Menu of ${ch.name}`} data-testid={`list-more-${ch.name}`}><Icon name="more" size={14} /></button>
        </span>
      </div>
      <div className="tl-line-facts muted">
        {p ? !!p.name && <span>{periodWhen(p, cal)}</span> : !!ch.total && <span>{sayYears(fromApproxYear(ch.from + 1e-6), fromApproxYear(ch.to), cal)}</span>}
        {l.held ? <>
          <span>{list.narrowed ? `${ch.total + none} of ${events(l.held)}` : ch.undrawn ? `${l.held - ch.undrawn} of ${l.held} drawn` : `${events(l.held)}, all drawn`}</span>
          {!!ch.land && <span title="Places of land that change hands in them">{regions(ch.land)}</span>}
          {!!none && <span>{ch.total ? `${none} with no date yet` : none === 1 ? 'no date yet' : 'none with a date yet'}</span>}
          {ch.theme && <span>a theme</span>}
        </> : <span>no events yet</span>}
      </div>
    </div>
  );
}
function headingItems(l: ListLine, list: List): MenuItem[] {
  const { is, key } = headOf(list, l.chapter), id = l.chapter, mine = foldOf.chapter(id), others = list.folds.chapters.filter((k) => k !== mine), but = (keys: string[]) => store.collapsed.filter((k) => !keys.includes(k)), all = list.all(id);
  const folds: MenuItem[] = [
    { label: l.open ? 'Fold it to one line' : 'Open it', disabled: is === 'chapter' && chapterNow() === id, testId: 'list-heading-fold', run: () => toggleFold(l) },
    { label: is === 'chapter' ? 'Fold the other chapters' : 'Fold the others', disabled: !others.length, testId: 'list-fold-others', run: () => store.set({ collapsed: [...but([mine, ...others]), ...others] }) },
    // (D690) To change them all at once, on their page.
    { label: all.length === 1 ? 'Choose the event in it' : `Choose the ${all.length} events in it`, disabled: !all.length, testId: 'list-heading-choose', run: () => store.set({ multi: all.length > 1 ? { kind: 'event', ids: all } : null, selection: { kind: 'event', id: all[0] }, designAll: null }) },
  ];
  if (is === 'period') return key ? [...folds, 'divider', ...periodMenu(key).filter((m) => typeof m === 'string' || !('testId' in m) || m.testId !== 'period-events')] : folds;
  if (is !== 'chapter') return is === 'type' ? [...folds, 'divider', { label: 'Event types…', testId: 'list-heading-types', run: () => store.panelOrDialog('types', 'event-types') }] : folds;
  const own: MenuItem[] = ['divider', ...folds,
    { label: 'Show only this chapter', testId: 'track-alone', run: () => showAlone(id) },
    { label: 'Show every chapter', disabled: !store.eventFilter, testId: 'track-all', run: () => store.set({ eventFilter: null }) },
  ];
  if (id !== UNSORTED) return chapterMenu(id, own);
  return [store.chapter === id ? { label: 'Back to the whole story', testId: 'chapter-whole', run: () => enterChapter(null) } : { label: 'Go into it', testId: 'chapter-enter', run: () => enterChapter(id) }, ...own];
}

/** (Pixels.) How far a press goes before it is a drag; how near the edge the lines begin to pass by themselves. */
const FAR = 5, EDGE = 28;

export const ListLines = memo(function ListLines({ list, scroll, h, top, names, wide, columns, heads, chosen, head, entered, faded, colour, writing, acts, sig }: {
  list: List; /** How far down, and how high the lines' room is. */ scroll: number; h: number; /** The heading that stays at the top, and where. */ top: { line: ListLine; y: number } | null;
  names: number; /** All columns together. */ wide: number; columns: readonly Column[]; /** The columns' names, that go along when the columns are moved. */ heads: RefObject<HTMLDivElement | null>;
  chosen: ReadonlySet<string>; /** The heading whose chapter, or period, is chosen; and the chapter gone into. */ head: string | null; entered: string | null;
  faded: ((id: string) => boolean) | null; colour: (ch: Chapter, x: Item) => string;
  /** A new event being written, and where. */
  writing: WritingNow | null;
  acts: RefObject<ListActs>; /** Changes with what the cells say. */ sig: string;
}) {
  const room = useRef<HTMLDivElement>(null), [typed, setTyped] = useState<{ id: string; c: Typed | Boxed } | null>(null), line = (id: string) => list.lines[list.at.get(id) ?? -1] as ListLine | undefined;
  /** The box of an event's date, in the column that has it. */
  const date = (id: string) => { const c = columns.find((q) => q.id === 'when' || q.id === 'start')?.id; if (!c) showColumn('when', true); setTyped({ id, c: (c ?? 'when') as Typed }); };
  acts.current.edit = (id, when) => (when ? date(id) : setTyped({ id, c: 'name' }));
  const near = (id: string) => requestAnimationFrame(() => acts.current.near(id));
  const done = useRef<LineActs>({} as LineActs);
  done.current = {
    done: () => { const id = typed?.id; setTyped(null); room.current?.focus({ preventScroll: true }); if (id) near(id); },
    level: (id, out) => { if ((out ? putOutside : putInside)(list, [id])) near(id); }, date,
  };
  const own_ = useRef<LineActs>({ done: (kept) => done.current.done(kept), level: (id, out) => done.current.level(id, out), date: (id) => done.current.date(id) }).current, turned = useRef<string | null>(null);
  /** The event the keys go on from where none is chosen: the last one written. */
  const last = useRef<string | null>(null);
  const ended = (after: string | null) => {
    // (What it was written after may be gone since, by Undo: then the line above it.)
    const up = list.lines[(list.at.get(NEW_LINE) ?? 0) - 1], above = after && list.home(after) !== undefined ? after : up?.event?.id ?? null;
    last.current = above; acts.current.write(null); room.current?.focus({ preventScroll: true }); if (above && store.selection) { acts.current.byHand(above); store.pick('event', above, {}, ids()); near(above); }
  };
  const ids = () => list.lines.flatMap((l) => (l.event ? [l.event.id] : []));
  /** What a mouse is on: its line, and the column. */
  const at = (e: MouseEvent) => { const t = e.target as HTMLElement, el = t.closest<HTMLElement>('[data-line]'); return { t, l: el ? line(el.dataset.line!) : undefined, c: t.closest<HTMLElement>('[data-col]')?.dataset.col, busy: !!t.closest('input, select, button, .date-field, .tl-cell-box') }; };
  const click = (e: MouseEvent) => {
    const { t, l, c, busy } = at(e), add = e.ctrlKey || e.metaKey || e.shiftKey;
    if (carried.current) { carried.current = false; return; }
    if (!l || busy || l.extra === 'new') return;
    if (l.extra) { if (!planning()) acts.current.writeUnder(l.id); return; }
    room.current?.focus({ preventScroll: true });
    if (t.closest('.twisty')) { toggleFold(l); return; }
    if (planning()) { if (l.event) store.setTime(startOf(l.event.e)); return; }
    if (!l.event) {
      if (e.detail > 1) return;
      const { is, key } = headOf(list, l.chapter);
      // (Its page, where it has one; there already: it folds, or opens.)
      if (!key || head === l.chapter || (is !== 'chapter' && is !== 'period')) { toggleFold(l); turned.current = l.id; } else { turned.current = null; if (is === 'period') choosePeriod(key); else chooseChapter(key); }
      return;
    }
    const id = l.event.id;
    if (!add && c && CHOSEN.has(c) && chosen.size === 1 && chosen.has(id)) { if (BOXED.has(c)) setTyped({ id, c: c as Boxed }); else openMenu(e, choices(c as ColumnId, id), l.event.e.name); return; }
    acts.current.byHand(id);
    store.pick('event', id, e, ids());
    if (!add) store.setTime(startOf(l.event.e));
  };
  const twice = (e: MouseEvent) => {
    const { t, l, c, busy } = at(e);
    if (!l || l.extra || busy || planning() || t.closest('.twisty')) return;
    if (!l.event) {
      const { is, key } = headOf(list, l.chapter), p = is === 'period' && key ? period(store.world!, key) : null;
      if (is !== 'chapter' && !p) return;
      // (What the first of the two clicks folded is as it was.)
      if (turned.current === l.id) toggleFold(l);
      turned.current = null;
      if (p) zoomToPeriod(p); else enterChapter(entered === l.chapter ? null : l.chapter);
    }
    else if (l.event.waits && c && c !== 'name' && TYPED.has(c)) date(l.event.id);
    else if (c && (TYPED.has(c) || BOXED.has(c))) setTyped({ id: l.event.id, c: c as Typed | Boxed });
  };
  const menu = (e: MouseEvent) => {
    const { l, busy } = at(e);
    if (!l?.event || busy || planning()) return;
    e.preventDefault();
    const id = l.event.id;
    if (!chosen.has(id)) { acts.current.byHand(id); store.pick('event', id, {}, ids()); }
    acts.current.menu(e, id);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget || planning()) return;
    const all = ids(), sel = store.selection, evs = store.chosen('event'), own = sel?.kind === 'event' ? line(lineId(sel.id)) : sel?.kind === 'chapter' ? line(sel.id) : sel?.kind === 'period' ? line(`period:${sel.id}`) : last.current ? line(lineId(last.current)) : undefined, i = own ? list.lines.indexOf(own) : -1, taken = () => { e.preventDefault(); e.stopPropagation(); };
    const go = (l: ListLine | undefined, more = false) => { if (!l?.event) return; acts.current.byHand(l.event.id); acts.current.near(l.event.id); store.pick('event', l.event.id, { shiftKey: more }, all); if (!more) store.setTime(startOf(l.event.e)); };
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !e.altKey && !e.shiftKey) { taken(); if (all.length) store.set({ multi: { kind: 'event', ids: all }, selection: { kind: 'event', id: sel?.kind === 'event' && all.includes(sel.id) ? sel.id : all[0] } }); return; }
    // (Outline keys: into the one above, a level out; past the one beside it; its date.)
    if (e.key === 'Tab' && evs.length && !e.ctrlKey && !e.altKey && !e.metaKey) { taken(); if ((e.shiftKey ? putOutside : putInside)(list, evs)) near(evs[0]); return; }
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && evs.length) { taken(); if (putPast(list, evs, e.key === 'ArrowUp' ? -1 : 1)) near(evs[0]); return; }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && own?.event) { taken(); date(own.event.id); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowDown') { taken(); go(list.lines.slice(i + 1).find((l) => l.event), e.shiftKey); }
    else if (e.key === 'ArrowUp') { taken(); go(i < 0 ? list.lines.find((l) => l.event) : list.lines.slice(0, i).reverse().find((l) => l.event), e.shiftKey); }
    else if (e.key === 'PageDown' || e.key === 'PageUp') { taken(); acts.current.scrollBy((e.key === 'PageDown' ? 1 : -1) * Math.max(HEADING, h - 2 * HEADING)); }
    else if (e.shiftKey || !own) return;
    else if (e.key === 'ArrowRight') { taken(); if (own.held && !own.open) toggleFold(own); else if (own.held) go(list.lines.slice(i + 1).find((l) => l.event)); }
    else if (e.key === 'ArrowLeft') { taken(); if (own.held && own.open && (own.event || entered !== own.chapter)) toggleFold(own); else if (own.under) go(line(lineId(own.under))); }
    else if (e.key === 'Enter') { taken(); acts.current.writeUnder(own.id); }
  };

  // ---- the hand: events dragged by their names, onto a chapter, onto an event, or between two
  const carry = useRef<{ id: string; x: number; y: number; far: boolean; pointer: number } | null>(null), carried = useRef(false), [hand, setHand] = useState<{ ids: string[]; x: number; y: number; to: Dropping | null } | null>(null), passing = useRef(0);
  const put_ = () => { carry.current = null; cancelAnimationFrame(passing.current); setHand(null); };
  const over = (x: number, y: number, of: string[]) => { const r = room.current!.getBoundingClientRect(), at_ = y - r.top + scrollNow.current, l = y < r.top || y > r.bottom ? undefined : list.lines[lineAt(list, at_)]; setHand({ ids: of, x, y, to: l ? dropAt(list, of, l, (at_ - l.y) / l.h) : null }); };
  const scrollNow = useRef(scroll);
  scrollNow.current = scroll;
  const press = (e: PointerEvent) => {
    carried.current = false;
    const { t, l, c, busy } = at(e);
    if (e.button !== 0 || !l?.event || c !== 'name' || busy || typed || t.closest('.twisty') || e.ctrlKey || e.metaKey || e.shiftKey || planning()) return;
    carry.current = { id: l.event.id, x: e.clientX, y: e.clientY, far: false, pointer: e.pointerId };
  };
  const drag = (e: PointerEvent) => {
    const d = carry.current;
    if (!d || (!d.far && Math.hypot(e.clientX - d.x, e.clientY - d.y) < FAR)) return;
    if (!d.far) { d.far = true; room.current!.setPointerCapture(d.pointer); acts.current.point(null); }
    const of = chosen.has(d.id) ? ids().filter((id) => chosen.has(id)) : [d.id], { clientX: x, clientY: y } = e;
    over(x, y, of);
    // (Held at the edge, the lines pass by.)
    cancelAnimationFrame(passing.current);
    const pass = () => { const r = room.current?.getBoundingClientRect(), by = !r || !carry.current ? 0 : y < r.top + EDGE ? -6 : y > r.bottom - EDGE ? 6 : 0; if (!by) return; const was = scrollNow.current; acts.current.scrollBy(by); if (scrollNow.current !== was) { over(x, y, of); passing.current = requestAnimationFrame(pass); } };
    passing.current = requestAnimationFrame(pass);
  };
  const release = () => { const d = carry.current, to = hand?.to, of = hand?.ids; put_(); if (!d?.far) return; carried.current = true; setTimeout(() => { carried.current = false; }, 0); if (to && of) { dropped(list, of, to); near(of[0]); } };
  useEffect(() => { if (!hand) return; const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); put_(); } }; window.addEventListener('keydown', esc, true); return () => window.removeEventListener('keydown', esc, true); }, [!hand]);
  useEffect(() => () => cancelAnimationFrame(passing.current), []);

  // (A column's name brought into sight by the keyboard moves their row by itself: the columns go along.)
  useEffect(() => { const el = heads.current, along = () => { const r = room.current; if (r && el && r.scrollLeft !== el.scrollLeft) r.scrollLeft = el.scrollLeft; }; el?.addEventListener('scroll', along); return () => el?.removeEventListener('scroll', along); }, []);

  const from = lineAt(list, scroll), shown: ListLine[] = [];
  for (let i = from; i < list.lines.length && list.lines[i].y < scroll + h; i++) if (list.lines[i] !== top?.line && list.lines[i].extra !== 'new') shown.push(list.lines[i]);
  // (The one written in stays, however far it is scrolled away.)
  const held = typed ? line(lineId(typed.id)) : undefined;
  if (held && !shown.includes(held)) shown.push(held);
  const heading = (l: ListLine, y: number) => <Heading key={l.id} l={l} ch={list.rows.get(l.id)!} y={y} names={names} sel={head === l.chapter} entered={entered === l.chapter} list={list} into={hand?.to?.line === l.id} />;
  const offer = (l: ListLine) => { const name = list.rows.get(l.id)!.name; return (
    <div key={l.id} className="tl-line add" style={{ top: l.y, height: l.h }} data-line={l.id} data-looks="" data-testid={`list-add-${name}`} title={`A new event${list.by !== 'chapter' ? (headOf(list, l.chapter).key ? `: ${name}` : '') : l.chapter === UNSORTED ? ' in no chapter' : ` in “${name}”`} (Enter in a line opens one under it)`}>
      <div className="tl-line-name plan-hide" style={{ width: names, paddingLeft: l.inset }}><span className="tl-plus"><Icon name="plus" size={12} /></span><span className="tl-line-word">Add an event</span></div>
    </div>); };
  const fresh = writing ? line(NEW_LINE) : undefined, mark = hand?.to && hand.to.where !== 'on' ? line(hand.to.line) : undefined, dates = columns[0]?.id === 'when' || columns[0]?.id === 'start' ? columns[0].w : 178;
  return (
    <div className="tl-lines" ref={room} tabIndex={0} role="listbox" aria-label="Events" aria-multiselectable="true" data-testid="timeline-list" onClick={click} onDoubleClick={twice} onContextMenu={menu} onKeyDown={keys} onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={put_}
      onMouseOver={(e) => { if (!carry.current?.far) acts.current.point(at(e).l?.event?.id ?? null); }} onMouseLeave={() => acts.current.point(null)}
      onScroll={(e) => { const el = e.currentTarget; if (el.scrollTop) el.scrollTop = 0; if (heads.current) heads.current.scrollLeft = el.scrollLeft; }}>
      <div className="tl-lines-in" style={{ width: names + wide }}>
        <div className="tl-lines-at" style={{ top: -scroll }}>
          {shown.map((l) => (l.event ? <Line key={l.id} l={l} names={names} columns={columns} sel={chosen.has(l.event.id)} one={chosen.size === 1 && chosen.has(l.event.id)} typed={typed?.id === l.event.id ? typed.c : null} faded={!!faded?.(l.event.id)} held={!!hand?.ids.includes(l.event.id)} into={hand?.to?.where === 'on' && hand.to.line === l.id} colour={colour(list.rows.get(l.id)!, l.event)} marked={!list.by.startsWith('period:')} acts={own_} sig={sig} /> : l.extra ? offer(l) : heading(l, l.y)))}
          {writing && fresh && <WriteLine l={fresh} at={writing} list={list} names={names} when={dates} acts={acts} ended={ended} />}
          {mark && <i className="tl-drop" style={{ top: mark.y + (hand!.to!.where === 'below' ? mark.h : 0), left: hand!.to!.inset }} />}
        </div>
        {top && heading(top.line, top.y)}
      </div>
      {hand && <div className="tl-carried" style={{ left: hand.x + 12, top: hand.y + 12 }}><b>{carriedSays(hand.ids)}</b>{hand.to && <span className="muted">{hand.to.says}</span>}</div>}
    </div>
  );
});

/** How many the List is narrowed to. */
export interface AskedNow { shown: number; all: number; besides: number }
/** Over the columns: which there are, which events, what these stand under and are sorted by; and the columns' names. `tall`: how high what stands over the names is. */
export const ListHeads = memo(function ListHeads({ columns, wide, h, heads, asked, again, tall }: { columns: readonly Column[]; wide: number; h: number; heads: RefObject<HTMLDivElement | null>; asked: AskedNow | null; again: () => void; tall: (h: number) => void; sig: string }) {
  const sort = store.timelineSort, by = groupNow(), over = useRef<HTMLDivElement>(null), link = useRef<HTMLButtonElement>(null), [box, setBox] = useState<{ part: Part; from: HTMLElement } | null>(null), shut = useCallback(() => setBox(null), []);
  useLayoutEffect(() => { const el = over.current!, say = () => tall(el.offsetHeight), o = new ResizeObserver(say); say(); o.observe(el); return () => o.disconnect(); }, [tall]);
  const open = (part: Part, from: HTMLElement) => setBox((was) => (was?.part === part && was.from === from ? null : { part, from }));
  return (
    <div className="tl-heads" data-looks="">
      <div className="tl-heads-over" ref={over}>
        {asked && <Asked {...asked} again={again} open={open} />}
        <div className="tl-heads-links">
          <button className="link" onClick={(e) => openMenu(e, columnItems(), 'Columns')} aria-haspopup="menu" title="Which columns are shown" data-testid="list-columns"><Icon name="plus" size={12} />Columns</button>
          <button ref={link} className="link" onClick={(e) => openMenu(e, askItems((part) => setBox({ part, from: link.current! })), 'Only some of the events')} aria-haspopup="menu" title="Only some of the events: by type, by who takes part, and more" data-testid="list-filter">Filter<Icon name="down" size={12} /></button>
          <button className="link" onClick={(e) => openMenu(e, groupChoices(), 'Group by')} aria-haspopup="menu" title="What the events stand under" data-testid="list-grouped">{groupSays(by)}<Icon name="down" size={12} /></button>
          <button className="link" onClick={(e) => openMenu(e, sortItems(), 'Sort by')} aria-haspopup="menu" title="What the lines under a heading are in order of" data-testid="list-sorted">{sortedSays(sort)}<Icon name="down" size={12} /></button>
        </div>
      </div>
      <div className="tl-heads-row" ref={heads} style={{ height: h }}><div style={{ width: wide }}>
        {columns.map((c) => { const on = sort.by === c.sort && columns.find((q) => q.sort === c.sort) === c, part = PART_OF[c.id]; return <button key={c.id} className={`tl-heading ${c.id}${on ? ' on' : ''}`} style={{ width: c.w }} onClick={() => sortBy(c.sort)} onContextMenu={(e) => { const from = e.currentTarget; headingMenu(e, c, part ? () => setBox({ part, from }) : null); }} title={`${c.name}: ${c.says}. Click: sorted by it${on ? ', the other way round' : ''}. Right-click: ${part ? 'only some of them, ' : ''}move it, take it away`} data-testid={`list-sort-${c.id}`}>{c.name}{on && <Icon name={sort.down ? 'down' : 'up'} size={12} />}</button>; })}
      </div></div>
      {box && <AskBox key={box.part} {...box} done={shut} />}
    </div>
  );
});
