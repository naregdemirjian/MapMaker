// The words of the List (D688): for each event a line with its name and the columns chosen, for each chapter a heading; and
// over them the columns' names. A click chooses (with Ctrl or Shift several), a double-click changes what a cell says, in
// its place; the arrow keys go from line to line and fold. Only the lines in sight are elements of the page. The bars
// beside them are drawn with the years (`listRows`).
import { memo, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject } from 'react';
import { compare, fromApproxYear, fromStore, stepDate, type Instant } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { UNSORTED } from '../../domain/chapters.ts';
import { readWhen, type When } from '../../domain/event-line.ts';
import { changesText, eventFacts, shotsOver } from '../../domain/event-table.ts';
import { endAfter, eventTypes, typeColor } from '../../domain/event-types.ts';
import { lastsSays, readLasts, whenSays } from '../../domain/event-when.ts';
import { sayYears } from '../../domain/plan-time.ts';
import { STATUS_NAMES, statusOf, type Progress } from '../../domain/status.ts';
import type { EventRow } from '../../world-model/schema.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterNow, enterChapter } from '../chapter.ts';
import { chapterMenu } from '../chapter-acts.ts';
import { groupItems, openMenu } from '../components/ContextMenu.tsx';
import { Fold, Icon } from '../components/Icon.tsx';
import { DateField } from '../inputs.tsx';
import { showAlone, showChapter } from '../panels/Story.tsx';
import { planning } from '../plan/turn.ts';
import { StatusMark, statusItems } from '../status.tsx';
import { store, type MenuItem } from '../store.ts';
import { chooseChapter } from './acts.ts';
import { around } from './adding.ts';
import { columnItems, headingMenu, sortBy, sortedSays, sortItems, whoOf, type Column, type ColumnId } from './columns.ts';
import { foldOf, HEADING, lineAt, lineId, type List, type ListLine } from './list.ts';
import type { Chapter, Item } from './story.ts';

/** What is typed into a cell; and what is chosen from a menu on it. */
type Typed = 'name' | 'when' | 'start' | 'end' | 'lasts';
const TYPED: ReadonlySet<string> = new Set<Typed>(['name', 'when', 'start', 'end', 'lasts']), CHOSEN: ReadonlySet<string> = new Set<ColumnId>(['type', 'chapters', 'status']);
/** What the page does for the lines, and the lines for the page. */
export interface ListActs {
  /** A line's own menu. */
  menu: (e: MouseEvent, id: string) => void;
  /** An event chosen here, by hand: nothing goes up or down for it. */
  byHand: (id: string) => void;
  /** Brought into sight, only as far as it needs. */
  near: (id: string) => void;
  /** Under the hand (null: none). */
  point: (id: string | null) => void;
  scrollBy: (d: number) => void;
  /** An event's name ready for typing: for F2, Rename and a double-click on its bar. */
  edit?: (id: string) => void;
}

const startOf = (e: EventRow): Instant => fromStore(e.start_day, e.start_ms), endOf = (e: EventRow): Instant | null => (e.end_day === null ? null : fromStore(e.end_day, e.end_ms ?? 0));
export const toggleFold = (l: ListLine): void => store.toggleCollapsed(l.event ? foldOf.event(l.event.id) : foldOf.chapter(l.chapter));
const events = (n: number): string => `${n.toLocaleString('en')} ${n === 1 ? 'event' : 'events'}`;

// ---- what the cells say

function Said({ c, x, chapter, colour, one }: { c: ColumnId; x: Item; /** The chapter it stands under. */ chapter: string; colour: string; /** It is the one chosen. */ one: boolean }) {
  const w = store.world!, e = x.e, cal = calendarNow(), f = eventFacts(w).get(e.id), said = statusOf(w, 'event', e.id);
  switch (c) {
    case 'when': return <span>{whenSays(startOf(e), endOf(e), cal, e.precision)}</span>;
    case 'start': return <span>{whenSays(startOf(e), null, cal, e.precision)}</span>;
    case 'end': { const t = endOf(e); return <span>{t && whenSays(t, null, cal, e.precision)}</span>; }
    case 'lasts': return <span className="muted">{lastsSays(startOf(e), endOf(e))}</span>;
    case 'drawn':
      if (f) return <><i className="tl-dot" style={{ background: colour }} /><span>{x.land ? `${x.land.toLocaleString('en')} ${x.land === 1 ? 'region' : 'regions'}` : `${f.drawn} ${f.drawn === 1 ? 'change' : 'changes'}`}</span></>;
      if (said === 'none') return <><Icon name="none" size={12} /><span className="muted">nothing to draw</span></>;
      return <><i className="tl-dot hollow" />{one ? <button className="link plan-hide" onClick={() => store.drawInHistory(e.id)} title="On to History, where what is drawn goes into it" data-testid="list-draw">Draw it</button> : <span className="muted">to draw</span>}</>;
    case 'changes': return <span>{f ? f.changes.reduce((n, [, m]) => n + m, 0) : ''}</span>;
    case 'type': { const own = typeColor(w, e.type_id); return <>{own && <span className="swatch round" style={{ background: own }} />}<span>{w.get('event_type', e.type_id)?.name ?? 'Event'}</span></>; }
    case 'chapters': return <>{x.of.filter((id) => id !== chapter).map((id) => w.get('event_group', id)).map((g, i) => g && <span key={g.id} className="tl-in"><span className="swatch round" style={{ background: g.color }} />{g.name}{i < x.of.length - 2 ? ',' : ''}</span>)}</>;
    case 'who': return <span>{whoOf(e, 3)}</span>;
    case 'status': return said ? <><StatusMark at={said} />{said === 'none' && <Icon name="none" size={12} />}<span>{STATUS_NAMES[said]}</span></> : null;
    case 'shots': return <span>{shotsOver(w, e) || ''}</span>;
  }
}
/** What a cell says in full, or how it is changed. */
function hint(c: ColumnId, x: Item): string | undefined {
  const f = eventFacts(store.world!).get(x.id), how = TYPED.has(c) ? 'Double-click to change it' : CHOSEN.has(c) ? 'Double-click, or a click once it is chosen: change it' : undefined;
  if (c === 'drawn' || c === 'changes') return f ? changesText(f.changes) : statusOf(store.world!, 'event', x.id) === 'none' ? 'Nothing to draw' : 'Nothing is drawn in it yet';
  if (c === 'who') return whoOf(x.e, 99) || undefined;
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
/** `done`: the box is put away (`kept`: what was typed is kept). */
function TypedCell({ c, x, done }: { c: Typed; x: Item; done: (kept: boolean) => void }) {
  const e = x.e, cal = calendarNow(), start = startOf(e), end = endOf(e), was = c === 'name' ? e.name : c === 'when' ? whenSays(start, end, cal, e.precision) : lastsSays(start, end);
  const [text, setText] = useState(was), box = useRef<HTMLInputElement>(null), over = useRef(false);
  useLayoutEffect(() => { box.current?.focus({ preventScroll: true }); box.current?.select(); }, []);
  if (c === 'start' || c === 'end') {
    const put = (t: Instant | null) => { if (over.current) return; const own = c === 'start' ? start : end; if (t ? !own || compare(t, own) !== 0 : c === 'end' && own) change(e, c === 'start' ? { start: t! } : { end: t }); over.current = true; done(true); };
    return <span className="tl-cell-date" onKeyDown={(q) => { if (q.key === 'Escape') { q.preventDefault(); q.stopPropagation(); over.current = true; done(false); } }}><DateField autoFocus value={c === 'start' ? start : end} allowEmpty={c === 'end'} placeholder="at once" onChange={put} testId={`list-edit-${c}`} /></span>;
  }
  const at: When = { start, end, precision: e.precision as When['precision'] }, typed = c === 'when' && text.trim() && text !== was ? readWhen(text, around(start)) : null;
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
    else if (typed) change(e, { start: typed.start, end: typed.end, precision: typed.precision });
    else if (c === 'lasts') change(e, { end: long ? endAfter(start, long) : null });
    done(true);
  };
  const key = (q: KeyboardEvent) => {
    if (q.nativeEvent.isComposing) return;
    if (q.key === 'Escape') { q.preventDefault(); q.stopPropagation(); over.current = true; done(false); }
    else if (q.key === 'Enter') { q.preventDefault(); q.stopPropagation(); keep(false); }
    // (Up and down in the dates: by a day, with Shift a month, with Alt a year; by what they are said in.)
    else if (c === 'when' && !wrong && (q.key === 'ArrowUp' || q.key === 'ArrowDown')) {
      q.preventDefault(); q.stopPropagation();
      const now = typed ?? at, unit = q.altKey || now.precision === 'year' || now.precision === 'circa' ? 'year' : q.shiftKey || now.precision === 'month' ? 'month' : 'day', n = q.key === 'ArrowUp' ? 1 : -1;
      setText(whenSays(stepDate(now.start, unit, n, cal), now.end && stepDate(now.end, unit, n, cal), cal, now.precision));
    }
  };
  return <input ref={box} className={wrong ? 'wrong' : ''} value={text} onChange={(q) => setText(q.target.value)} onKeyDown={key} onBlur={() => keep(true)} placeholder={c === 'name' ? e.name : c === 'lasts' ? 'at once' : undefined}
    title={c === 'when' ? '“1 June 2030”, “1 Nov to 6 Dec 1240”, “1206”. ↑↓: a day (Shift: a month, Alt: a year)' : c === 'lasts' ? '“35 days”, “3 months”, “2 years”; empty: at once' : undefined} aria-label={c === 'name' ? 'Name' : c === 'when' ? 'When it is' : 'How long it lasts'} autoComplete="off" spellCheck={c === 'name'} data-testid={`list-edit-${c}`} />;
}

// ---- the lines

const Line = memo(function Line({ l, names, columns, sel, one, typed, faded, colour, done }: { l: ListLine; names: number; columns: readonly Column[]; sel: boolean; /** The only one chosen. */ one: boolean; typed: Typed | null; faded: boolean; colour: string; done: (kept: boolean) => void; sig: string }) {
  const x = l.event!, e = x.e, said = statusOf(store.world!, 'event', e.id);
  return (
    <div className={`tl-line${sel ? ' sel' : ''}${one ? ' one' : ''}${faded || l.only ? ' faded' : ''}${x.off ? ' off' : ''}`} style={{ top: l.y, height: l.h }} role="option" aria-selected={sel} data-line={l.id} data-depth={l.depth} data-drop={`event:${e.id}`} data-looks="" data-testid={`line-${e.name}`}>
      <div className="tl-line-name" style={{ width: names, paddingLeft: l.inset }} data-col="name">
        {l.held ? <span className="twisty" title={l.open ? 'Fold the events inside it' : `Open: ${events(l.held)} inside it`} data-testid={`list-fold-${e.name}`}><Fold open={l.open} /></span> : <span className={l.under ? 'tl-part' : 'tl-slot'} />}
        {typed === 'name' ? <TypedCell c="name" x={x} done={done} /> : <>
          {x.key && <span className="tl-key" title="A key event"><Icon name="star" size={12} /></span>}
          <span className={`tl-line-word${x.key ? ' key' : ''}`} title={e.name}>{e.name}</span>
          {x.off && <span className="muted">(inactive)</span>}
          <StatusMark at={said} />
          {!l.open && <span className="tl-line-held muted" data-testid={`list-held-${e.name}`}>{l.held} within</span>}
        </>}
      </div>
      {columns.map((c) => <div key={c.id} className={`tl-cell ${c.id}${TYPED.has(c.id) || CHOSEN.has(c.id) ? ' can' : ''}`} style={{ width: c.w }} data-col={c.id} title={typed === c.id ? undefined : hint(c.id, x)}>
        {typed === c.id ? <TypedCell c={c.id as Typed} x={x} done={done} /> : <Said c={c.id} x={x} chapter={l.chapter} colour={colour} one={one} />}
      </div>)}
    </div>
  );
});

/** A chapter's heading: its name with what it can do, its years, how much of it is drawn. */
function Heading({ l, ch, y, names, sel, entered, far, list }: { l: ListLine; ch: Chapter; y: number; names: number; sel: boolean; entered: boolean; far: Progress | undefined; list: List }) {
  const own = ch.id !== UNSORTED, menu = (e: MouseEvent) => openMenu(e, headingItems(l, list), ch.name);
  return (
    <div className={`tl-line head${sel ? ' sel' : ''}${ch.theme ? ' theme' : ''}`} style={{ top: y, height: HEADING }} role="option" aria-selected={sel} aria-expanded={l.open} data-line={l.id} data-chapter={ch.id} data-looks="" data-testid={`list-chapter-${ch.name}`}
      title={`${ch.name}: ${events(l.held)}. A click: its page; a double-click goes into it`} onContextMenu={menu}>
      <div className="tl-line-name" style={{ width: names, paddingLeft: l.inset }}>
        <span className="twisty" title={l.open ? 'Fold it to one line' : 'Open it'} data-testid={`list-fold-${ch.name}`}><Fold open={l.open} /></span>
        <span className="swatch round" style={{ background: ch.colour }} />
        <span className="tl-line-word">{ch.name}</span>
        {own && <StatusMark at={statusOf(store.world!, 'chapter', ch.id)} />}
        <span className="row-tools" onDoubleClick={(e) => e.stopPropagation()}>
          <button className="icon-only" onClick={(e) => { if (e.altKey) showAlone(ch.id); else showChapter(ch.id, false); }} title="Hide it on the timeline and in the lists (the map shows every chapter always). Alt+click: this one alone" aria-label={`Hide ${ch.name}`} data-testid={`list-hide-${ch.name}`}><Icon name="eye" size={14} /></button>
          <button className="icon-only" onClick={() => enterChapter(entered ? null : ch.id)} title={entered ? 'Back to the whole story' : 'Go into it: the timeline and the lists show only it'} aria-label={`Go into ${ch.name}`} data-testid={`list-enter-${ch.name}`}><Icon name={entered ? 'close' : 'arrow-right'} size={14} /></button>
          <button className="icon-only" onClick={menu} title="More" aria-label={`Menu of ${ch.name}`} data-testid={`list-more-${ch.name}`}><Icon name="more" size={14} /></button>
        </span>
      </div>
      <div className="tl-line-facts muted">{ch.total ? <><span>{sayYears(fromApproxYear(ch.from + 1e-6), fromApproxYear(ch.to), calendarNow())}</span><span>{far?.toDraw ? `${far.events - far.toDraw} of ${far.events} drawn` : `${events(ch.total)}, all drawn`}</span>{ch.theme && <span>a theme</span>}</> : <span>no events yet</span>}</div>
    </div>
  );
}
function headingItems(l: ListLine, list: List): MenuItem[] {
  const id = l.chapter, mine = foldOf.chapter(id), others = list.folds.chapters.filter((k) => k !== mine), but = (keys: string[]) => store.collapsed.filter((k) => !keys.includes(k));
  const own: MenuItem[] = ['divider',
    { label: l.open ? 'Fold it to one line' : 'Open it', disabled: chapterNow() === id, testId: 'list-heading-fold', run: () => toggleFold(l) },
    { label: 'Fold the other chapters', disabled: !others.length, testId: 'list-fold-others', run: () => store.set({ collapsed: [...but([mine, ...others]), ...others] }) },
    { label: 'Show only this chapter', testId: 'track-alone', run: () => showAlone(id) },
    { label: 'Show every chapter', disabled: !store.eventFilter, testId: 'track-all', run: () => store.set({ eventFilter: null }) },
  ];
  if (id !== UNSORTED) return chapterMenu(id, own);
  return [store.chapter === id ? { label: 'Back to the whole story', testId: 'chapter-whole', run: () => enterChapter(null) } : { label: 'Go into it', testId: 'chapter-enter', run: () => enterChapter(id) }, ...own];
}

export const ListLines = memo(function ListLines({ list, scroll, h, top, names, wide, columns, heads, chosen, chapter, entered, faded, colour, far, acts, sig }: {
  list: List; /** How far down, and how high the lines' room is. */ scroll: number; h: number; /** The heading that stays at the top, and where. */ top: { line: ListLine; y: number } | null;
  names: number; /** All columns together. */ wide: number; columns: readonly Column[]; /** The columns' names, that go along when the columns are moved. */ heads: RefObject<HTMLDivElement | null>;
  chosen: ReadonlySet<string>; /** The chapter chosen, and the one gone into. */ chapter: string | null; entered: string | null;
  faded: ((id: string) => boolean) | null; colour: (ch: Chapter, x: Item) => string; far: ReadonlyMap<string, Progress>;
  acts: RefObject<ListActs>; /** Changes with what the cells say. */ sig: string;
}) {
  const room = useRef<HTMLDivElement>(null), [typed, setTyped] = useState<{ id: string; c: Typed } | null>(null), line = (id: string) => list.lines[list.at.get(id) ?? -1] as ListLine | undefined;
  acts.current.edit = (id) => setTyped({ id, c: 'name' });
  const done = useRef((kept: boolean) => { void kept; });
  done.current = () => { const id = typed?.id; setTyped(null); room.current?.focus({ preventScroll: true }); if (id) requestAnimationFrame(() => acts.current.near(id)); };
  const over = useRef((kept: boolean) => done.current(kept)).current, turned = useRef<string | null>(null);
  const ids = () => list.lines.flatMap((l) => (l.event ? [l.event.id] : []));
  /** What a mouse is on: its line, and the column. */
  const at = (e: MouseEvent) => { const t = e.target as HTMLElement, el = t.closest<HTMLElement>('[data-line]'); return { t, l: el ? line(el.dataset.line!) : undefined, c: t.closest<HTMLElement>('[data-col]')?.dataset.col, busy: !!t.closest('input, select, button, .date-field') }; };
  const click = (e: MouseEvent) => {
    const { t, l, c, busy } = at(e), add = e.ctrlKey || e.metaKey || e.shiftKey;
    if (!l || busy) return;
    room.current?.focus({ preventScroll: true });
    if (t.closest('.twisty')) { toggleFold(l); return; }
    if (planning()) { if (l.event) store.setTime(startOf(l.event.e)); return; }
    if (!l.event) { if (e.detail > 1) return; if (l.chapter === UNSORTED || chapter === l.chapter) { toggleFold(l); turned.current = l.id; } else { turned.current = null; chooseChapter(l.chapter); } return; }
    const id = l.event.id;
    if (!add && c && CHOSEN.has(c) && chosen.size === 1 && chosen.has(id)) { openMenu(e, choices(c as ColumnId, id), l.event.e.name); return; }
    acts.current.byHand(id);
    store.pick('event', id, e, ids());
    if (!add) store.setTime(startOf(l.event.e));
  };
  const twice = (e: MouseEvent) => {
    const { t, l, c, busy } = at(e);
    if (!l || busy || planning() || t.closest('.twisty')) return;
    // (What the first of the two clicks folded is as it was.)
    if (!l.event) { if (turned.current === l.id) toggleFold(l); turned.current = null; enterChapter(entered === l.chapter ? null : l.chapter); }
    else if (c && TYPED.has(c)) setTyped({ id: l.event.id, c: c as Typed });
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
    const all = ids(), sel = store.selection, own = sel?.kind === 'event' ? line(lineId(sel.id)) : sel?.kind === 'chapter' ? line(sel.id) : undefined, i = own ? list.lines.indexOf(own) : -1, taken = () => { e.preventDefault(); e.stopPropagation(); };
    const go = (l: ListLine | undefined, more = false) => { if (!l?.event) return; acts.current.byHand(l.event.id); acts.current.near(l.event.id); store.pick('event', l.event.id, { shiftKey: more }, all); if (!more) store.setTime(startOf(l.event.e)); };
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !e.altKey && !e.shiftKey) { taken(); if (all.length) store.set({ multi: { kind: 'event', ids: all }, selection: { kind: 'event', id: sel?.kind === 'event' && all.includes(sel.id) ? sel.id : all[0] } }); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowDown') { taken(); go(list.lines.slice(i + 1).find((l) => l.event), e.shiftKey); }
    else if (e.key === 'ArrowUp') { taken(); go(i < 0 ? list.lines.find((l) => l.event) : list.lines.slice(0, i).reverse().find((l) => l.event), e.shiftKey); }
    else if (e.key === 'PageDown' || e.key === 'PageUp') { taken(); acts.current.scrollBy((e.key === 'PageDown' ? 1 : -1) * Math.max(HEADING, h - 2 * HEADING)); }
    else if (e.shiftKey || !own) return;
    else if (e.key === 'ArrowRight') { taken(); if (own.held && !own.open) toggleFold(own); else if (own.held) go(list.lines.slice(i + 1).find((l) => l.event)); }
    else if (e.key === 'ArrowLeft') { taken(); if (own.held && own.open && (own.event || entered !== own.chapter)) toggleFold(own); else if (own.under) go(line(lineId(own.under))); }
    else if (e.key === 'Enter' && own.event) { taken(); setTyped({ id: own.event.id, c: 'name' }); }
  };
  const from = lineAt(list, scroll), shown: ListLine[] = [];
  for (let i = from; i < list.lines.length && list.lines[i].y < scroll + h; i++) if (list.lines[i] !== top?.line) shown.push(list.lines[i]);
  // (The one written in stays, however far it is scrolled away.)
  const held = typed ? line(lineId(typed.id)) : undefined;
  if (held && !shown.includes(held)) shown.push(held);
  const heading = (l: ListLine, y: number) => <Heading key={l.id} l={l} ch={list.rows.get(l.id)!} y={y} names={names} sel={chapter === l.chapter} entered={entered === l.chapter} far={far.get(l.chapter)} list={list} />;
  return (
    <div className="tl-lines" ref={room} tabIndex={0} role="listbox" aria-label="Events" aria-multiselectable="true" data-testid="timeline-list" onClick={click} onDoubleClick={twice} onContextMenu={menu} onKeyDown={keys}
      onMouseOver={(e) => acts.current.point(at(e).l?.event?.id ?? null)} onMouseLeave={() => acts.current.point(null)}
      onScroll={(e) => { const el = e.currentTarget; if (el.scrollTop) el.scrollTop = 0; if (heads.current) heads.current.scrollLeft = el.scrollLeft; }}>
      <div className="tl-lines-in" style={{ width: names + wide }}>
        <div className="tl-lines-at" style={{ top: -scroll }}>
          {shown.map((l) => (l.event ? <Line key={l.id} l={l} names={names} columns={columns} sel={chosen.has(l.event.id)} one={chosen.size === 1 && chosen.has(l.event.id)} typed={typed?.id === l.event.id ? typed.c : null} faded={!!faded?.(l.event.id)} colour={colour(list.rows.get(l.id)!, l.event)} done={over} sig={sig} /> : heading(l, l.y)))}
        </div>
        {top && heading(top.line, top.y)}
      </div>
    </div>
  );
});

/** Over the columns: which there are and what the lines are sorted by, and their names. */
export const ListHeads = memo(function ListHeads({ columns, wide, h, heads }: { columns: readonly Column[]; wide: number; h: number; heads: RefObject<HTMLDivElement | null>; sig: string }) {
  const sort = store.timelineSort;
  return (
    <div className="tl-heads" data-looks="">
      <div className="tl-heads-links">
        <button className="link" onClick={(e) => openMenu(e, columnItems(), 'Columns')} aria-haspopup="menu" title="Which columns are shown" data-testid="list-columns"><Icon name="plus" size={12} />Columns</button>
        <button className="link" onClick={(e) => openMenu(e, sortItems(), 'Sort by')} aria-haspopup="menu" title="What the lines of a chapter are in order of" data-testid="list-sorted">{sortedSays(sort)}<Icon name="down" size={12} /></button>
      </div>
      <div className="tl-heads-row" ref={heads} style={{ height: h }}><div style={{ width: wide }}>
        {columns.map((c) => { const on = sort.by === c.sort && columns.find((q) => q.sort === c.sort) === c; return <button key={c.id} className={`tl-heading ${c.id}${on ? ' on' : ''}`} style={{ width: c.w }} onClick={() => sortBy(c.sort)} onContextMenu={(e) => headingMenu(e, c)} title={`${c.name}: ${c.says}. Click: sorted by it${on ? ', the other way round' : ''}. Right-click: move it, take it away`} data-testid={`list-sort-${c.id}`}>{c.name}{on && <Icon name={sort.down ? 'down' : 'up'} size={12} />}</button>; })}
      </div></div>
    </div>
  );
});
