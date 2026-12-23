// Adding is typing (D659, D686): a line that waits under the chapters, "The war begins, 1 June 2030" and Enter; what it
// was taken to mean stands beside it as it is typed, with the chapter it goes into, to be changed there. An empty project
// opens with the same line as its one box, the other ways to begin under it. Several lines pasted are several events.
import { memo, useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent, type RefObject } from 'react';
import { isNoDate, stepDate } from '../../core-time/index.ts';
import { readEventLine } from '../../domain/event-line.ts';
import { whenSays } from '../../domain/event-when.ts';
import { calendarNow } from '../calendar-now.ts';
import { homeChapter } from '../../domain/chapters.ts';
import { chapterNow } from '../chapter.ts';
import { Icon } from '../components/Icon.tsx';
import { readEventList } from '../event-list.ts';
import { holderOf } from '../keys.ts';
import { useSides } from '../plan/turn.ts';
import { store, useStore } from '../store.ts';
import { addEvent, addLines, around, dayViewed, intoItems, intoNow, intoOf, intoSays, noneItems, noneMeant, saidIfHidden, whenOf, type Into } from './adding.ts';
import { madeAsked } from './narrow.ts';

/** What stands in the line, and the chapter chosen for it: kept while another page is looked at. `ready`: the cursor goes into the next line drawn (the first event made, its box gives way to the line under the rows). */
const kept: { project: string; text: string; into: Into | undefined; ready: boolean } = { project: '', text: '', into: undefined, ready: false };

/** The chapter an event goes into; a click: the others. */
export function IntoChip({ into, take, back }: { into: Into; take: (to: Into) => void; back?: RefObject<HTMLInputElement | null> }) {
  const { name, colour } = intoSays(into), made = !!into && 'make' in into;
  return (
    <button className="small tl-into" aria-haspopup="menu" title={made ? `Goes into “${name}”, a new chapter made with it. Click: another` : `Goes into ${into ? `“${name}”` : 'no chapter'}. Click: another`} data-testid="add-into"
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); store.set({ menu: { x: r.left, y: r.bottom + 2, title: undefined, items: intoItems(into, (to) => { take(to); setTimeout(() => back?.current?.focus(), 0); }) } }); }}>
      {colour ? <span className="swatch round" style={{ background: colour }} /> : <Icon name="plus" size={12} />}<span className="tl-into-word">{name}</span>{made && <span className="muted">new</span>}<Icon name="down" size={12} />
    </button>
  );
}

/** (D689) The date of a line that says none: the date viewed, or none yet. A click: which of the two it means. */
function WhenChip({ says, back }: { says: string; back: RefObject<HTMLInputElement | null> }) {
  return (
    <button className="small tl-into" aria-haspopup="menu" title="No date is written. Click: whether it is on the date viewed, or has none yet" data-testid="add-when"
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); store.set({ menu: { x: r.left, y: r.bottom + 2, title: undefined, items: noneItems(() => { setTimeout(() => back.current?.focus(), 0); }) } }); }}>
      <span className="tl-into-word">{says}</span><Icon name="down" size={12} />
    </button>
  );
}

function useLine() {
  const s = useStore();
  if (kept.project !== (s.projectId ?? '')) Object.assign(kept, { project: s.projectId ?? '', text: '', into: undefined });
  const [text, setTextNow] = useState(kept.text), [held, setHeldNow] = useState(kept.into), chapter = chapterNow(), was = useRef(chapter);
  const setText = (t: string) => { kept.text = t; setTextNow(t); }, setHeld = (to: Into | undefined) => { kept.into = to; setHeldNow(to); };
  // (Another chapter gone into: what was chosen for the line no longer holds.)
  useEffect(() => { if (was.current !== chapter) { was.current = chapter; setHeld(undefined); } }, [chapter]);
  const w = s.world!, cal = calendarNow(), line = useMemo(() => (text.trim() ? readEventLine(text, around()) : null), [text, cal, s.time.day, w, w.tableRevision('event_group')]);
  const there = held && 'id' in held && !w.get('event_group', held.id) ? undefined : held;
  return { text, setText, line, into: line?.chapter ? intoOf(line.chapter) : there === undefined ? intoNow() : there, setInto: setHeld, cal };
}

/** The line itself. `big`: the box of a story not begun; `added`: the events made, to show them where they are. */
function Line({ big, added, placeholder }: { big?: boolean; added: (ids: string[]) => void; placeholder: string }) {
  const { text, setText, line, into, setInto, cal } = useLine(), box = useRef<HTMLInputElement>(null), [on, setOn] = useState(false);
  const away = useSides().on || !!store.home;
  // (The box of a story not begun has the keyboard as soon as the page is seen: taken from the tab just pressed, not from a box being written in.)
  useEffect(() => {
    const a = document.activeElement as HTMLElement | null, h = holderOf(a), writing = (h === 'text' || h === 'list') && a!.checkVisibility({ visibilityProperty: true });
    if (kept.ready || (big && !away && !store.dialog && !store.ask && !writing)) box.current?.focus();
    kept.ready = false;
  }, [away]);
  const as = madeAsked(), { start, end, precision } = whenOf(line, noneMeant(), as.type), waits = isNoDate(start);
  const add = () => {
    if (!line) return;
    if (!line.name) { store.toast('Write its name too, as in “The war begins, 1 June 2030”.', 'refusal'); return; }
    if (line.when?.backwards) { store.toast('It would end before it starts.', 'refusal'); return; }
    kept.ready = !!big;
    const id = addEvent({ name: line.name, start, end, precision, into, ...as });
    if (!id) { kept.ready = false; return; }
    setText('');
    // (Written "in The war", the next ones go there too, until another is said: the chip shows it.)
    if (line.chapter) { const g = homeChapter(store.world!, id); setInto(g ? { id: g } : null); }
    // (The date goes to it, as to an event chosen: the next one is written from there on.)
    if (line.when) store.setTime(start);
    if (!saidIfHidden(id)) added([id]);
  };
  const key = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); add(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (text) setText(''); else box.current?.blur(); }
    // (Nothing written: Undo is the app's own, of the event just made.)
    else if (mod && !text && !e.altKey && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) { e.preventDefault(); e.stopPropagation(); if (e.key.toLowerCase() === 'y' || e.shiftKey) store.redo(); else store.undo(); }
  };
  const paste = (e: ClipboardEvent) => {
    const t = e.clipboardData.getData('text/plain');
    if (t.trim().split(/\r?\n/).filter((l) => l.trim()).length < 2 && !t.includes('\t')) return;
    e.preventDefault();
    kept.ready = !!big;
    const ids = addLines(t, into, undefined, as);
    if (ids) added(ids); else kept.ready = false;
  };
  const says = <span className="tl-said" data-testid="add-said">
    {line && <>{line.name ? <b>{line.name}</b> : <span className="muted">its name?</span>}{line.when || line.none ? <span className={waits ? 'muted' : ''}>{waits ? 'no date yet' : whenSays(start, end, cal, precision)}</span> : <WhenChip says={waits ? 'no date yet' : whenSays(start, end, cal, precision)} back={box} />}</>}
    {(line || on || big) && <IntoChip into={into} take={setInto} back={box} />}
    {line && <span className="muted tl-said-key">Enter adds it</span>}
  </span>;
  const input = <span className="tl-add-box"><Icon name="plus" size={big ? 16 : 12} />
    <input ref={box} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={key} onPaste={paste} onFocus={() => setOn(true)} onBlur={() => setOn(false)} placeholder={placeholder} aria-label="Add an event: its name and its date" spellCheck={false} autoComplete="off" data-testid={big ? 'start-line' : 'add-line'} />
  </span>;
  if (!big) return <>{input}{says}</>;
  const t = dayViewed(), b = (x: string) => <b>{x}</b>;
  return <>{input}
    <div className="tl-start-said">{line ? says : <span className="muted">Also understood: {b(whenSays(t, stepDate(t, 'year', 1, cal), cal))} for an event that lasts · {b('in The war')} to put it in a chapter (made if new) · {b(cal.format(t, 'year'))} alone for a year</span>}</div>
  </>;
}

/** The line under the chapters. */
export const AddLine = memo(function AddLine({ added }: { added: (ids: string[]) => void }) {
  useStore();
  return <Line added={added} placeholder={`Add an event: write its name and date, for example Peace talks, ${calendarNow().format(dayViewed(), 'day')}`} />;
});

/** A story not begun: one box, and the other ways to begin. `place`: an event's boxes at the date viewed. */
export const StartBox = memo(function StartBox({ added, place, low }: { added: (ids: string[]) => void; place: () => void; low: boolean }) {
  useStore();
  const file = useRef<HTMLInputElement>(null), way = (icon: 'clock' | 'map' | 'list', name: string, says: string, run: () => void, testId: string) => <button key={testId} onClick={run} data-testid={testId}><Icon name={icon} size={16} /><b>{name}</b><span className="muted">{says}</span></button>;
  return (
    <div className={`tl-start${low ? ' low' : ''}`} data-testid="timeline-start">
      <h3>Start the story</h3>
      <p className="muted">Write an event’s name and its date, and press Enter. It appears here, on its date; the next one goes beside it.</p>
      <Line big added={added} placeholder={`The war begins, ${calendarNow().format(dayViewed(), 'day')}`} />
      <div className="tl-start-ways">
        {way('clock', 'Or double-click a date', 'An event on that day, its name ready to write.', place, 'start-place')}
        {way('map', 'Or start on the map', 'Draw a change in History (a border, a city): it becomes an event here.', () => store.setPage('history'), 'start-map')}
        {way('list', 'Or read a list', 'A spreadsheet of names and dates (CSV), each line an event.', () => file.current?.click(), 'start-list')}
      </div>
      <input ref={file} type="file" hidden accept=".csv,text/csv,text/plain" onChange={(e) => { void readEventList(e.target.files?.[0]); e.target.value = ''; }} data-testid="start-list-file" />
    </div>
  );
});
