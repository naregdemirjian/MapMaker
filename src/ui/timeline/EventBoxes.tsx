// An event written where it stands (D518, D659, D686): a card at its date with its boxes open, the name, when it is, its
// chapter. A new one where empty time was double-clicked or a stretch of it dragged; one there is with F2 or a
// double-click, over its own card. Enter keeps it, and so does going elsewhere; Escape leaves it as it was.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { compare, fromStore, stepDate, toJSONValue, type Instant } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { homeChapter } from '../../domain/chapters.ts';
import { readEventLine, readWhen, type When } from '../../domain/event-line.ts';
import { whenSays } from '../../domain/event-when.ts';
import { calendarNow } from '../calendar-now.ts';
import { Icon } from '../components/Icon.tsx';
import { readDraft, writeDraft, type Draft, type FormWork } from '../drafts.ts';
import { store, useStore } from '../store.ts';
import { intoChapter } from './acts.ts';
import { addEvent, around, intoNow, intoOf, intoSays, usualEnd, type Into, type Typed } from './adding.ts';
import { IntoChip } from './AddLine.tsx';

/** Where the card stands and what it begins with: a new event at a date (`end`: over a stretch), or (`id`) one there is. */
export type Boxed = { id: string } | { id?: undefined; start: Instant; end?: Instant; /** (Not said: where new ones go.) */ into?: Into; /** (D690) Made under a type, or a status. */ as?: Pick<Typed, 'type' | 'status'> };
/** (Pixels.) Its size: whole, and in a low room as one row. */
const WIDE = 292, HIGH = 124, LOW = { w: 560, h: 34 }, OFF = 4;

export function EventBoxes({ of, x, y, w, h, onDone }: { of: Boxed; /** Its left end, and the middle of its first line. */ x: number; y: number; /** The room there is. */ w: number; h: number; /** `press`: by a press elsewhere, at that moment. */ onDone: (made: string | null, press?: number) => void }) {
  const s = useStore(), world = s.world!, cal = calendarNow(), fresh = of.id === undefined ? of : null, e = of.id ? world.get('event', of.id) : undefined, low = h < 190;
  const own = useMemo((): When | null => (e ? { start: fromStore(e.start_day, e.start_ms), end: e.end_day === null ? null : fromStore(e.end_day, e.end_ms ?? 0), precision: e.precision as When['precision'] } : null), [e]);
  const [name, setName] = useState(e?.name ?? ''), [text, setText] = useState<string | null>(null), [chosen, setChosen] = useState<Into | undefined>(undefined);
  const card = useRef<HTMLDivElement>(null), first = useRef<HTMLInputElement>(null), when_ = useRef<HTMLInputElement>(null), done = useRef(false);
  const start = fresh?.start ?? own?.start ?? s.time, near = around(start);
  // (A date or a chapter written into a new one's name goes into its own box.)
  const line = useMemo(() => (fresh ? readEventLine(name, near) : null), [name, !fresh, cal, start]), typed = text?.trim() ? readWhen(text, near) : null;
  const at: When = typed ?? (fresh ? line?.when : own) ?? { start, end: fresh?.end ?? usualEnd(start, fresh?.as?.type), precision: 'day' };
  const wrong = !!text?.trim() && (!typed || !!typed.backwards), home = e ? homeChapter(world, e.id) : null;
  const into = chosen !== undefined ? chosen : e ? (home ? { id: home } : null) : line?.chapter ? intoOf(line.chapter) : fresh?.into !== undefined ? fresh.into : intoNow();
  const called = (line ? line.name : name).trim();

  useLayoutEffect(() => { first.current?.focus(); if (of.id) first.current?.select(); }, []);
  // (Taken away meanwhile, by Undo or elsewhere.)
  useEffect(() => { if (of.id && !e && !done.current) { done.current = true; onDone(null); } }, [e]);

  /** Kept: made, or what was changed of it, as one step. `far`: gone elsewhere, where nothing holds it back. */
  const keep = (far: boolean, press?: number) => {
    if (done.current) return;
    if (wrong && !far) { store.toast(typed ? 'It would end before it starts.' : `“${text!.trim()}” is not understood as a date.`, 'refusal'); when_.current?.select(); return; }
    if (wrong) store.toast(`${typed ? 'It would end before it starts' : `“${text!.trim()}” is not understood as a date`}: ${called ? `“${called}” stands on ${whenSays(at.start, at.end, cal, at.precision)}` : 'nothing changed'}.`, 'refusal');
    done.current = true;
    const when = wrong ? (own ?? { start, end: usualEnd(start), precision: 'day' as const }) : at;
    if (!e) {
      const id = called ? addEvent({ name: called, start: when.start, end: when.end ?? usualEnd(when.start, fresh?.as?.type), precision: when.precision, into, ...fresh?.as }) : null;
      if (id) store.set({ selection: { kind: 'event', id }, multi: null, time: when.start });
      onDone(id, press);
      return;
    }
    const patch: Parameters<typeof cmd.updateEvent>[2] = {}, moved = chosen !== undefined && (chosen && 'make' in chosen || (chosen ? chosen.id : null) !== home);
    if (called && called !== e.name) patch.name = called;
    if (typed && !wrong && own && (compare(typed.start, own.start) !== 0 || compare(typed.end ?? typed.start, own.end ?? own.start) !== 0 || typed.precision !== own.precision)) Object.assign(patch, { start: typed.start, end: typed.end, precision: typed.precision });
    const parts = Object.keys(patch).length;
    if (parts || moved) {
      store.beginGesture();
      if (parts) store.execute((wd) => cmd.updateEvent(wd, e.id, patch));
      if (moved) {
        const to = chosen && 'make' in chosen ? store.execute((wd) => cmd.createEventGroup(wd, chosen.make)) : chosen ? chosen.id : cmd.UNGROUPED;
        if (to) intoChapter([e.id], home ?? cmd.UNGROUPED, to);
      }
      store.endGesture(false, `Change the event "${patch.name ?? e.name}"`);
      if (patch.start) store.set({ time: patch.start });
    }
    onDone(e.id, press);
  };
  const leave = () => { if (done.current) return; done.current = true; onDone(null); };
  const latest = useRef(keep);
  latest.current = keep;
  // (A press elsewhere keeps it; the menu of its chapter, a question or a message over it are not elsewhere.)
  const ours = (t: EventTarget | null): boolean => t instanceof Element && (!!card.current?.contains(t) || !!t.closest('.context-menu, .modal-back, [role="dialog"], .toasts'));
  useEffect(() => {
    const press = (q: globalThis.PointerEvent) => { if (!ours(q.target)) latest.current(true, q.timeStamp); };
    document.addEventListener('pointerdown', press, true);
    return () => document.removeEventListener('pointerdown', press, true);
  }, []);
  const out = (q: FocusEvent) => { if (q.relatedTarget && !ours(q.relatedTarget)) keep(true); };

  const key = (q: KeyboardEvent) => {
    if (q.nativeEvent.isComposing) return;
    const box = q.target instanceof HTMLInputElement;
    if (q.key === 'Escape') { q.preventDefault(); q.stopPropagation(); leave(); }
    else if (q.key === 'Enter' && (box || q.ctrlKey || q.metaKey)) { q.preventDefault(); q.stopPropagation(); keep(false); }
    // (Up and down in the dates: by a day, with Shift a month, with Alt a year; by what they are said in.)
    else if ((q.key === 'ArrowUp' || q.key === 'ArrowDown') && q.target === when_.current && !wrong) {
      q.preventDefault(); q.stopPropagation();
      const unit = q.altKey || at.precision === 'year' || at.precision === 'circa' ? 'year' : q.shiftKey || at.precision === 'month' ? 'month' : 'day', n = q.key === 'ArrowUp' ? 1 : -1;
      setText(whenSays(stepDate(at.start, unit, n, cal), at.end && stepDate(at.end, unit, n, cal), cal, at.precision));
    }
  };
  /** All its boxes: a new one's in the window of new events, with what is written here; those of one there is on its page. */
  const more = () => {
    if (e) { keep(true); store.set({ selection: { kind: 'event', id: e.id }, multi: null }); store.openPanel('properties'); return; }
    done.current = true;
    // (One begun in the window before and not made yet stands back for this one, and can be had again.)
    const space = s.spaceId, before = readDraft<Draft<FormWork>>('new-event', space);
    const open = (d: Draft<FormWork>) => { writeDraft('new-event', space, d); store.set({ dialog: null }); setTimeout(() => store.set({ dialog: 'new-event' }), 0); };
    if (before && (before.work.name || before.work.desc)) store.toast(`The new event begun before${before.work.name ? ` (“${before.work.name}”)` : ''} made way for this one.`, 'info', { label: 'Back to it', run: () => open(before) });
    onDone(null);
    open({ v: 1, handed: true, savedAt: Date.now(), work: { ...(called ? { name: called } : {}), start: toJSONValue(at.start), end: at.end ? toJSONValue(at.end) : null, endTyped: !!at.end, ...(into && 'make' in into ? { newChapter: into.make, groups: [] } : into ? { groups: [into.id] } : {}) } });
  };

  const size = low ? { w: Math.min(LOW.w, w - 2 * OFF), h: LOW.h } : { w: Math.min(WIDE, w - 2 * OFF), h: HIGH }, colour = intoSays(into).colour ?? undefined;
  const left = Math.max(OFF, Math.min(w - size.w - OFF, x)), top = Math.max(OFF, Math.min(h - size.h - OFF, y - 20));
  return (
    <div className={`tl-boxes${low ? ' low' : ''}`} ref={card} style={{ left, top, width: size.w, height: size.h }} onKeyDown={key} onBlur={out} data-testid="event-boxes">
      <i style={{ background: colour }} />
      <input ref={first} className="tl-boxes-name" value={name} placeholder={of.id ? e?.name : 'Name of the new event'} onChange={(q) => setName(q.target.value)} aria-label={of.id ? 'Name' : 'Name of the new event'} autoComplete="off" data-testid="timeline-new-name" />
      <span className={`tl-boxes-when${wrong ? ' wrong' : ''}`}><Icon name="clock" size={14} />
        <input ref={when_} value={text ?? whenSays(at.start, at.end, cal, at.precision)} onChange={(q) => setText(q.target.value)} onFocus={(q) => q.target.select()} title="When: a date, or from one to another (1 June 2030 – 1 June 2031). ↑ ↓: a day, with Shift a month, with Alt a year" aria-label="When" autoComplete="off" spellCheck={false} data-testid="boxes-when" /></span>
      <span className="tl-boxes-last"><IntoChip into={into} take={setChosen} back={first} />{!low && <span className="spacer" />}
        <button className="link small" onClick={more} title={of.id ? 'Its page, with all there is of it' : 'All its boxes, in a window: its kind, its notes, more chapters'} data-testid="boxes-more">{of.id ? 'Its page' : 'More…'}</button></span>
      {!low && <span className="tl-boxes-keys muted">Enter {of.id ? 'keeps it' : 'adds it'} · Tab: the next box · Esc: leave it</span>}
    </div>
  );
}
