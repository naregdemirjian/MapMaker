// The line of the List a new event is written in (D689), in the place it will have: its name, with its date if it has one
// ("The siege of Baghdad, 29 January 1258"). Enter makes it and opens the next one under it; Tab makes it part of the one
// above, Shift+Tab takes it a level out; an empty one goes a level out by Enter, and on top it ends, as Esc ends it.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent, type RefObject } from 'react';
import { readEventLine } from '../../domain/event-line.ts';
import { whenSays } from '../../domain/event-when.ts';
import { chapterTree } from '../../domain/chapters.ts';
import { calendarNow } from '../calendar-now.ts';
import { planning } from '../plan/turn.ts';
import { store } from '../store.ts';
import { around, intoOf, intoSays, whenOf } from './adding.ts';
import { madeUnder } from './groups.ts';
import { inward, outward, type List, type ListLine } from './list.ts';
import { addAt, addLinesAt, intoHere, type WritingNow } from './outline-acts.ts';

export interface WriteActs {
  /** The line elsewhere (null: away). */
  write: (at: WritingNow | null) => void;
  /** Made: shown where they are; `next`: where the next one is written (null: enough). */
  written: (ids: string[], next: WritingNow | null) => void;
  /** What stands in the line made where it is, before something else is written; false: it cannot be, and why was said. */
  flush?: () => boolean;
}

/** `ended`: put away by a key; the event above it. */
export function WriteLine({ l, at, list, names, when, acts, ended }: { l: ListLine; at: WritingNow; list: List; names: number; /** How wide the dates' column is. */ when: number; acts: RefObject<WriteActs>; ended: (above: string | null) => void }) {
  const [text, setText] = useState(''), box = useRef<HTMLInputElement>(null), pressed = useRef(false), w = store.world!, cal = calendarNow();
  const line = useMemo(() => (text.trim() ? readEventLine(text, around()) : null), [text, cal, store.time.day, w, w.tableRevision('event_group')]);
  useLayoutEffect(() => { box.current?.focus({ preventScroll: true }); }, [at.chapter, at.under, at.below]);
  useEffect(() => {
    const down = () => { pressed.current = true; }, up = () => { pressed.current = false; };
    window.addEventListener('pointerdown', down, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
    return () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); };
  }, []);

  const as = madeUnder(at.chapter), said = whenOf(line, true, as.type);
  /** What is written, made. */
  const add = (more: boolean): boolean => {
    if (!line) return true;
    if (!line.name) { store.toast('Write its name too, as in “The war begins, 1 June 2030”.', 'refusal'); return false; }
    if (line.when?.backwards) { store.toast('It would end before it starts.', 'refusal'); return false; }
    const made = addAt(list, at, { name: line.name, ...said, ...as, into: line.chapter ? intoOf(line.chapter) : intoHere(list, at) });
    if (!made) return false;
    now.current.text = '';
    setText('');
    // (The date goes to it, as to an event chosen: the next one is written from there on.)
    if (line.when) store.setTime(line.when.start);
    acts.current.written([made.id], more ? made.next : null);
    return true;
  };
  const now = useRef({ add, text }), enough = useRef(false);
  now.current = { add, text };
  // (Another page, another arrangement: what is written is made all the same. Not by Esc.)
  useEffect(() => () => { const { add: make, text: t } = now.current; if (t.trim() && !enough.current) setTimeout(() => { if (store.world === w) make(false); }, 0); }, []);
  useEffect(() => { const a = acts.current; a.flush = () => now.current.add(false); return () => { a.flush = undefined; }; }, [acts]);
  const left = () => {
    // (Only the window lost the keyboard, or it was turned to Plan: the line waits.)
    if (document.activeElement === box.current || planning()) return;
    const go = () => { if (!box.current || document.activeElement === box.current) return; if (!now.current.text.trim()) acts.current.write(null); else now.current.add(false); };
    // (Pressed elsewhere: once that press has done what it does, so that nothing moves under the hand.)
    if (pressed.current) window.addEventListener('pointerup', () => setTimeout(go, 0), { once: true, capture: true }); else go();
  };
  const key = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const mod = e.ctrlKey || e.metaKey, take = () => { e.preventDefault(); e.stopPropagation(); }, end = () => { enough.current = true; ended(at.below ?? at.under); }, to = (n: ReturnType<typeof inward>) => { if (n) acts.current.write({ ...n, said: true, earlier: at }); return !!n; };
    if (e.key === 'Escape') { take(); end(); }
    else if (e.key === 'Enter' && !e.altKey) { take(); if (text.trim()) add(true); else if (!to(outward(list, at))) end(); }
    else if (e.key === 'Tab' && !mod && !e.altKey) { take(); to(e.shiftKey ? outward(list, at) : inward(list, at)); }
    else if (e.key === 'Backspace' && !text) { take(); end(); }
    // (Nothing written: Undo is the app's own, of the event just made.)
    else if (mod && !text && !e.altKey && /^[zy]$/i.test(e.key)) { take(); if (e.key.toLowerCase() === 'y' || e.shiftKey) store.redo(); else store.undo(); }
  };
  const paste = (e: ClipboardEvent) => {
    const t = e.clipboardData.getData('text/plain');
    if (t.trim().split(/\r?\n/).filter((q) => q.trim()).length < 2 && !t.includes('\t')) return;
    e.preventDefault();
    const made = addLinesAt(list, at, t);
    if (made) acts.current.written(made.ids, made.next);
  };
  const part = at.under && (at.said || !line?.when) ? w.get('event', at.under)?.name : undefined;
  // (D690) (Where they stand under something else than their chapters, its chapter is always said.)
  const elsewhere = line?.chapter ? intoSays(intoOf(line.chapter)).name : list.by !== 'chapter' && !part && chapterTree(w).length ? intoSays(intoHere(list, at)).name : null;
  return (
    <div className="tl-line new plan-hide" style={{ top: l.y, height: l.h }} data-line={l.id} data-depth={l.depth} data-looks="" data-testid="list-new">
      <div className="tl-line-name" style={{ width: names, paddingLeft: l.inset }}>
        <span className={l.under ? 'tl-part' : 'tl-slot'} />
        <input ref={box} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={key} onPaste={paste} onBlur={left} placeholder="Its name, and its date if it has one" aria-label="A new event: its name and its date" autoComplete="off" spellCheck={false} data-testid="list-write" />
      </div>
      <div className="tl-line-facts" data-testid="list-write-said">
        {line ? <>
          <span className={line.when ? '' : 'muted'} style={{ minWidth: when - 16 }}>{whenSays(said.start, said.end, cal, said.precision)}</span>
          {elsewhere !== null ? <span className="muted">in {elsewhere}</span> : part && <span className="muted">part of “{part}”</span>}
        </> : <span className="muted">{list.flat ? 'Esc: enough' : at.under ? 'Tab: further in · Shift+Tab: out · Esc: enough' : 'Tab: part of the one above · Esc: enough'}</span>}
      </div>
    </div>
  );
}
