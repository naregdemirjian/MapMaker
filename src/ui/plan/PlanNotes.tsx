// What Plan shows beside the map (D666, D667): the switch Work | Plan, the line above the map, the bottom line, and the
// column of notes. A note is its words; nothing else is asked of it. The oldest is above, an empty line waits at the end.
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { compare, instant, type Calendar } from '../../core-time/index.ts';
import { sayWhen, whenOf } from '../../domain/plan-time.ts';
import { isBlank, mapTouched, noteAnswers, writtenAt, type PlanEvent, type PlanNote } from '../../domain/plan.ts';
import { calendarOfSpace } from '../../world-model/world-settings.ts';
import { calendarNow, calendarSaid } from '../calendar-now.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { Icon } from '../components/Icon.tsx';
import { keyWords } from '../keys.ts';
import { store, useStore, type MenuItem } from '../store.ts';
import { guide, guiding } from './guide.ts';
import { goesIn, mapIntoProject } from './into.ts';
import { useHand } from './map-hand.ts';
import { findInNotes, goesOn, nextFrom, nextNote, notesFull, openPlan, pickNote, planBack, planNow, takeNoteAway, usePlan, usePlanPart, writeNote } from './plan.ts';
import { noSmallMap, smallMap, smallSize } from './small.ts';
import { eventMenu, toEvent, useTimeHand } from './time-hand.ts';
import { planning, setPlanHand, turn, useSides } from './turn.ts';

/** Work | Plan, at the far right of the top bar in every room: the lit half says where one is, a click anywhere on it turns the window over. */
export function SideSwitch() {
  const { on } = useSides();
  // (The keyboard stays where it is: the turn itself gives it to the other side.)
  return (
    <button className="side-switch" role="switch" aria-checked={on} aria-label="Plan" title={keyWords('Work or Plan (\\). Hold the key to look at the other side')}
      onPointerDown={(e) => e.preventDefault()} onClick={() => turn()} data-testid="side-switch"><span>Work</span><span>Plan</span></button>
  );
}

/** In the place of the tool's bar above the map. */
export const PlanLine = () => <div className="options-bar plan-line plan-only" data-testid="plan-line"><b>Plan</b><span>Nothing here changes the project</span></div>;

/** What Plan's bottom line says: what the hand would do now, else what can be done. */
export function PlanHint() {
  const says = usePlanPart((p) => p.says), can = useHand((h) => h.can), moves = useHand((h) => h.moves), timeline = useTimeHand((h) => h.there > 0);
  const right = `${moves === 'still' ? '' : `Right-drag: ${moves ? 'turn the view' : 'move the map'} · `}Right click: more`;
  const all = can === 'countries' || can === 'powers' ? `Type: a note · Click the map: write there · Drag: a border or an arrow · Click a border: remove it · Drag a name onto a ${can === 'powers' ? 'power' : 'country'}: it takes it · ${right}`
    : can === 'words' ? `Type: a note · Click the ${moves === 'still' ? 'picture' : 'map'}: write there · Drag: an arrow · ${right}`
      : timeline ? 'Type: a note · Click the timeline: an event there · Drag: a stretch of time · Right click: more'
        : 'Type: a note · Ctrl+Enter: the next note · Right click a note: more';
  return <span className="status-hint plan-only" data-testid="plan-hint"><b>Plan (\)</b> · {keyWords(says ?? all)}</span>;
}

const areaOf = (id: string) => list?.querySelector<HTMLTextAreaElement>(`.plan-note[data-id="${id}"] textarea`) ?? null;
let list: HTMLElement | null = null;
setPlanHand(() => {
  const el = areaOf(planNow().at);
  // (Out of sight, as it does not hold what is looked for: every note is shown again.)
  if (el && !el.getClientRects().length && planNow().find) flushSync(() => findInNotes(''));
  return el;
});

/** The words marked in a note cut or copied, or what was copied put in: a right click on the words has these too. */
function wordsMenu(el: HTMLTextAreaElement): MenuItem[] {
  const some = el.selectionStart !== el.selectionEnd;
  const does = (f: () => void) => () => { el.focus(); f(); };
  return [
    { label: 'Cut', disabled: !some, run: does(() => document.execCommand('cut')) },
    { label: 'Copy', disabled: !some, run: does(() => document.execCommand('copy')) },
    { label: 'Paste', run: does(() => { void navigator.clipboard?.readText().then((t) => { el.focus(); document.execCommand('insertText', false, t); }, () => store.toast(keyWords('Paste with Ctrl+V: this window may not read what was copied.'))); }) },
  ];
}
function noteMenu(e: React.MouseEvent, n: PlanNote): void {
  const el = (e.target as HTMLElement).closest('textarea');
  pickNote(n.id);
  const own: MenuItem[] = isBlank(n) ? [] : [
    ...(goesOn(n.id) ? [{ label: 'New note from its map', shortcut: 'Ctrl+Shift+Enter', run: () => nextFrom(n.id), testId: 'note-from' }] : []),
    ...(goesIn(n.id) ? [{ label: 'Put its map into the project', run: () => mapIntoProject(n.id), testId: 'note-into' }] : []),
    { label: 'Remove this note', run: () => takeNoteAway(n.id), testId: 'note-remove' },
  ];
  const items = [...(el ? wordsMenu(el) : []), ...(el && own.length ? ['divider' as const] : []), ...own];
  if (items.length) openMenu(e, items); else e.preventDefault();
}

/** The note's own map, small: only where something is planned on it. A click on it is one on the note. */
function SmallMap({ n }: { n: PlanNote }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { smallMap(ref.current!, n); });
  useLayoutEffect(() => { const el = ref.current!; return () => noSmallMap(el); }, []);
  const [w, h] = smallSize(n.map!);
  return <canvas ref={ref} className="plan-small" style={{ maxWidth: w, aspectRatio: `${w} / ${h}` }} role="img" aria-label="Its map" data-testid="note-map" />;
}

/** What is planned in time, in its order: when, and what. A click leads to it on the timeline. */
function Dates({ n, cal }: { n: PlanNote; cal: Calendar }) {
  const list = n.events!.map((e): [PlanEvent, ReturnType<typeof whenOf>] => [e, whenOf(e)]).sort((a, b) => compare(a[1].from, b[1].from));
  return (
    <div className="plan-dates" data-testid="plan-dates">
      {list.map(([e, w]) => (
        <button key={e.id} className="plan-date" tabIndex={-1} data-testid="plan-date" onPointerDown={(p) => { p.stopPropagation(); }} onMouseDown={(p) => p.preventDefault()}
          onClick={() => toEvent(e.id)} onContextMenu={(m) => { m.stopPropagation(); eventMenu(m, { note: n.id, e }); }}><span>{sayWhen(w.from, w.to, cal, true)}</span><span>{e.text}</span></button>))}
    </div>
  );
}

/** `day`: today (a note says "Yesterday" from midnight on); `when`: the story's date, where it is another than the note's before; `cal`: its years. */
const Note = memo(function Note({ n, on, when, hidden, day, cal }: { n: PlanNote; on: boolean; when: string; hidden: boolean; day: string; cal: Calendar }) {
  const blank = isBlank(n);
  return (
    <div className={`plan-note${on ? ' on' : ''}`} data-id={n.id} data-day={day} hidden={hidden} data-testid="plan-note" onContextMenu={(e) => noteMenu(e, n)}
      onPointerDown={(e) => {
        // (Beside its words: the note in hand, the cursor at its end, its date and map with it, from another room too.)
        if (e.button || (e.target as HTMLElement).closest('textarea')) return;
        e.preventDefault();
        pickNote(n.id, { go: true, end: true, room: true });
      }}>
      <div className="plan-stamp"><span>{writtenAt(blank ? Date.now() : n.made, Date.now())}</span>{when && <span>{when}</span>}</div>
      {mapTouched(n.map) && <SmallMap n={n} />}
      <textarea rows={1} spellCheck={false} value={n.text} placeholder="Write here" aria-label="Note" data-testid="plan-words"
        onFocus={() => { if (planNow().at !== n.id) pickNote(n.id, { go: true }); }}
        onChange={(e) => writeNote(n.id, e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); document.execCommand('insertText', false, '\t'); } }} />
      {n.events && <Dates n={n} cal={cal} />}
    </div>
  );
});

/** The story's date (and its map, where the project has several, or its shot) each note belongs to, said only where it is another than before. */
function datesOf(notes: PlanNote[]): Map<string, string> {
  const w = store.world, out = new Map<string, string>(), many = (w?.all('map_space').length ?? 0) > 1;
  let was = '', map = '';
  if (w) for (const n of notes) {
    const sp = n.place && !isBlank(n) ? w.get('map_space', n.place.space) : undefined;
    if (!sp) continue;
    const shot = w.get('sequence', (n.map ? n.map.shot : n.place!.shot)?.id ?? ''), where = shot?.id ?? sp.id;
    const date = calendarSaid(sp).format(instant(n.place!.day, n.place!.ms), n.place!.ms ? 'minute' : 'day'), other = map !== where && (many || !!shot || (!!map && map !== sp.id));
    if (other || date !== was) out.set(n.id, other ? `${shot?.name ?? sp.name}, ${date}` : date);
    was = date; map = where;
  }
  return out;
}

/** The calendar a note's years are said in: its map's. */
function calendarOfNote(n: PlanNote): Calendar {
  const sp = n.events && n.place && store.world?.get('map_space', n.place.space);
  return sp ? calendarOfSpace(sp) : calendarNow();
}

/** Drawn again at each minute that passes while it is seen (the line that waits says the time now). */
function useMinute(on: boolean): void {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!on) return;
    let t = 0;
    const next = () => { t = window.setTimeout(() => { tick((n) => n + 1); next(); }, 60_050 - (Date.now() % 60_000)); };
    next();
    return () => window.clearTimeout(t);
  }, [on]);
}

export function PlanNotes() {
  const p = usePlan(), { on } = useSides(), box = useRef<HTMLDivElement>(null);
  useMinute(on);
  const day = new Date().toDateString(), dates = datesOf(p.book.notes);
  useLayoutEffect(() => {
    const el = list = box.current!;
    // (The browser's own steps back would act on this box from anywhere in the window, Work too: the plan has its own.)
    const undo = (e: InputEvent) => {
      if (e.inputType !== 'historyUndo' && e.inputType !== 'historyRedo') return;
      e.preventDefault();
      if (planning()) planBack(e.inputType === 'historyRedo');
    };
    el.addEventListener('beforeinput', undo);
    return () => { el.removeEventListener('beforeinput', undo); if (list === el) list = null; };
  }, []);
  // The cursor put into a note as asked.
  useLayoutEffect(() => {
    const h = p.hand, el = h && planning() ? areaOf(h.id) : null;
    if (!el) return;
    if (document.activeElement !== el) el.focus({ preventScroll: true });
    if (h!.end !== undefined) { const i = h!.end === true ? el.value.length : Number(h!.end); el.setSelectionRange(i, i); }
    el.closest('.plan-note')!.scrollIntoView({ block: 'nearest' });
  }, [p.hand]);
  // The note in hand in sight as Plan is turned to.
  useLayoutEffect(() => { if (on) areaOf(planNow().at)?.closest('.plan-note')?.scrollIntoView({ block: 'nearest' }); }, [on]);
  const looked = p.find.trim(), hits = looked ? new Set(p.book.notes.filter((n) => noteAnswers(n, looked)).map((n) => n.id)) : null;
  const more = (e: React.MouseEvent) => openMenu(e, [
    { label: 'New note', shortcut: 'Ctrl+Enter', run: nextNote, testId: 'notes-new' },
    { label: 'New note from its map', shortcut: 'Ctrl+Shift+Enter', disabled: !goesOn(), run: () => nextFrom(), testId: 'notes-from' },
    'divider',
    { label: 'Put its map into the project', disabled: !goesIn(), run: () => mapIntoProject(), testId: 'notes-into' },
    { label: 'Show the plan while working', checked: guiding(), run: () => guide(), testId: 'notes-guide' },
  ]);
  return (
    <div className="plan-notes" data-testid="plan-notes">
      <div className="dock-tabs">
        <div className="dock-tab-strip"><div className="dock-tab on" title={p.full ? 'Double-click: beside the map again' : 'Double-click: across the window'} onDoubleClick={() => notesFull()} data-testid="notes-tab">Notes</div></div>
        <button className="dock-menu-button more icon-only" aria-label="More of the notes" title="More of the notes" onClick={more} data-testid="notes-menu"><Icon name="menu" /></button>
      </div>
      <input className="plan-find" value={p.find} placeholder="Find in the notes" spellCheck={false} onChange={(e) => findInNotes(e.target.value)} data-testid="notes-find"
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'ArrowDown') { const first = p.book.notes.find((n) => hits?.has(n.id)); if (first) { e.preventDefault(); pickNote(first.id, { go: true, end: true, room: true }); } } }} />
      <div className="plan-list" ref={box} data-testid="notes-list"
        onPointerDown={(e) => { if (e.button || e.target !== e.currentTarget || e.clientX > e.currentTarget.getBoundingClientRect().left + e.currentTarget.clientWidth) return; e.preventDefault(); nextNote(); }}>
        {p.book.notes.map((n, i, all) => (
          // (One emptied is gone once another is in hand: only the line at the end waits empty.)
          <Note key={n.id} n={n} on={n.id === p.at} when={dates.get(n.id) ?? ''} hidden={hits ? !hits.has(n.id) : n.id !== p.at && i < all.length - 1 && isBlank(n)} day={day} cal={calendarOfNote(n)} />))}
        {hits && !hits.size && <p className="plan-none">Not in the notes</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// The column's place: one element, drawn once and moved to where a room has it (as every panel is).

let host: HTMLDivElement | null = null;
const hostOf = (): HTMLDivElement => { if (!host) { host = document.createElement('div'); host.className = 'plan-host'; } return host; };
/** The notes themselves, drawn once in the app; the plan follows the project open. */
export function PlanPortal() {
  const s = useStore(), key = s.world ? s.projectId : null;
  useLayoutEffect(() => { openPlan(key); }, [key]);
  return createPortal(<PlanNotes />, hostOf());
}
/** Where a room has the notes. (Moved from one room's to another's, the cursor and the scroll go with them.) */
export function NotesSlot() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!, h = hostOf(), kept = left;
    left = null;
    el.appendChild(h);
    if (list && kept) { list.scrollTop = kept.top; if (kept.at && planning()) { kept.at.focus({ preventScroll: true }); kept.at.setSelectionRange(kept.from, kept.to); } }
    return () => {
      const at = document.activeElement as HTMLTextAreaElement | null, mine = at && h.contains(at) && 'selectionStart' in at ? at : null;
      left = { top: list?.scrollTop ?? 0, at: mine, from: mine?.selectionStart ?? 0, to: mine?.selectionEnd ?? 0 };
      if (h.parentNode === el) el.removeChild(h);
    };
  }, []);
  return <div className="plan-slot" ref={ref} />;
}
let left: { top: number; at: HTMLTextAreaElement | null; from: number; to: number } | null = null;

const WIDTH_KEY = 'mapmaker.notesWidth', LEAST = 310;
let width: number | null = (() => { try { return Number(localStorage.getItem(WIDTH_KEY)) || null; } catch { return null; } })();
const widthListeners = new Set<() => void>();
function setWidth(w: number | null): void {
  width = w;
  try { if (w) localStorage.setItem(WIDTH_KEY, String(w)); else localStorage.removeItem(WIDTH_KEY); } catch { /* for this window only */ }
  for (const f of widthListeners) f();
}

/**
 * The notes' column in a row: as wide as the column of Work whose place it takes (`taken`), so that the map's right edge
 * stays where it is, or as wide as it was pulled. Its edge is pulled; a double click fills the window, and back.
 */
export function NotesCell({ taken = 0 }: { taken?: number }) {
  const own = useSyncExternalStore((f) => { widthListeners.add(f); return () => { widthListeners.delete(f); }; }, () => width);
  const full = usePlanPart((p) => p.full), cell = useRef<HTMLDivElement>(null);
  const w = Math.max(LEAST, own ?? taken);
  const press = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    e.preventDefault();
    // (Heard from the window: the edge itself is another one once the notes fill it.)
    const row = cell.current!.parentElement!.getBoundingClientRect(), from = full ? row.width : cell.current!.offsetWidth, x0 = e.clientX;
    let to = from, moved = false;
    const move = (m: PointerEvent) => {
      if (!moved && Math.abs(m.clientX - x0) < 3) return;
      moved = true;
      to = Math.round(Math.max(LEAST, from + x0 - m.clientX));
      // (Nearly all of it: all of it.)
      const all = to > row.width - 240;
      if (all !== planNow().full) notesFull(all);
      if (!all && cell.current) cell.current.style.flex = `0 0 ${to}px`;
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      document.documentElement.classList.remove('pulling');
      if (moved && !planNow().full) setWidth(to);
    };
    document.documentElement.classList.add('pulling');
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  const edge = <div className="dock-edge across notes-edge plan-only" onPointerDown={press} onDoubleClick={() => notesFull()} title={full ? 'Double-click: beside the map again' : 'Drag to make the notes wider; double-click: across the window'} data-testid="notes-edge" />;
  // (Across the window they lie over the map, which stays as it is below them.)
  return <>
    {!full && edge}
    <div className="notes-cell plan-only" ref={cell} style={{ flex: `0 0 ${w}px` }} data-testid="notes-cell">
      <div className={`notes-in${full ? ' full' : ''}`}>{full && edge}<NotesSlot /></div>
    </div>
  </>;
}
