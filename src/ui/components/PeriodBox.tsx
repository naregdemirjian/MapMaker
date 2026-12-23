// The box a period is made in, and changed in where it stands (D658, D687): under the timeline's top, at the period. What is
// said here shows there at once; Enter or a press elsewhere keeps it, as one step, and Escape leaves it as it was. Its ends
// can be pulled meanwhile. A name with dates in it ("World War 3, 2030–2040") sets the dates of a new one.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { compare, diffMs, addMs, type Instant } from '../../core-time/index.ts';
import { readEventLine } from '../../domain/event-line.ts';
import { changePeriods, keepPeriod, period, periodName, periodThere, periodWhen } from '../../domain/periods.ts';
import { calendarNow } from '../calendar-now.ts';
import { holderOf, useWindowKeys } from '../keys.ts';
import { choosePeriod, seePeriod } from '../period-acts.ts';
import { boxClosedBy, changeBoxed, forgetHeld, heldUnder, makingNow, standsAt, useMaking, type BoxAt } from '../period-draft.ts';
import { onTurn } from '../plan/turn.ts';
import { store, useStore } from '../store.ts';
import { around } from '../timeline/adding.ts';
import { PeriodFields } from './PeriodFields.tsx';

/** (Pixels.) How wide; from what it stands beside; from the window's edges. */
const WIDE = 448, OFF = 8, EDGE = 8;

export function PeriodBox() {
  const m = useMaking(), s = useStore(), p = m.held[0], open = !!m.box && !!p, gone = open && (m.box!.project !== (s.projectId ?? '') || !s.world || (!m.box!.fresh && !periodThere(s.world, p.id)));
  // (Taken away meanwhile, by Undo or elsewhere; another project opened.)
  useEffect(() => { if (gone) forgetHeld(); }, [gone]);
  return open && !gone ? <Box key={`${p.id}:${m.box!.project}`} /> : null;
}

/** Kept as it is now, in one step, and out of the way. */
export function keepBoxed(): string | null {
  const { held, box } = makingNow(), [p, ...rest] = held, w = store.world;
  if (!box || !p || !w) return null;
  // (A new one of which nothing was said is none.)
  if (box.fresh && !box.touched) { forgetHeld(); return null; }
  const had = period(w, p.id), same = had && !rest.length && JSON.stringify({ ...had, name: had.name.trim() }) === JSON.stringify({ ...p, name: p.name.trim() });
  if (!same) {
    store.beginGesture();
    const id = store.execute((wd) => keepPeriod(wd, p));
    if (id && rest.length) store.execute((wd) => changePeriods(wd, rest.map((q) => q.id), (q) => rest.find((r) => r.id === q.id)!));
    store.endGesture(false, `${box.fresh ? 'New period' : 'Change the period'} “${periodName({ ...p, name: p.name.trim() }, calendarNow())}”`);
    // (Refused, with a word why: it stays open.)
    if (!id) return null;
  }
  forgetHeld();
  seePeriod(p);
  return p.id;
}

function Box() {
  const m = useMaking(), p = m.held[0], { fresh, at } = m.box!, cal = calendarNow(), card = useRef<HTMLDivElement>(null), first = useRef<HTMLInputElement>(null), beside = useRef<BoxAt | null>(at), [place, setPlace] = useState<{ left: number; top: number; max: number } | null>(null), [name, setName] = useState(p.name);
  /** The dates it had before some were written into its name. */
  const own = useRef<{ start: Instant; end: Instant } | null>(null);

  useLayoutEffect(() => { beside.current ??= standsAt(p.id); }, []);
  // (Once it stands: what is not seen yet takes no letters.)
  useLayoutEffect(() => { if (place) { first.current?.focus(); first.current?.select(); } }, [!place]);
  // (Under what it stands at; over it where there is more room; in the window's middle where nothing in sight shows it.)
  useLayoutEffect(() => {
    const r = card.current!, h = r.scrollHeight + 2, W = window.innerWidth, H = window.innerHeight, b = beside.current, wide = Math.min(WIDE, W - 2 * EDGE);
    const under = b ? H - b.y1 - OFF - EDGE : 0, over = b ? b.y0 - OFF - EDGE : 0, below = !b || h <= under || under >= over, max = b ? Math.max(200, below ? under : over) : H - 2 * EDGE, tall = Math.min(h, max);
    const next = { left: Math.round(Math.max(EDGE, Math.min(W - wide - EDGE, b ? b.x - 12 : (W - wide) / 2))), top: Math.round(b ? (below ? b.y1 + OFF : b.y0 - OFF - tall) : Math.max(EDGE, (H - tall) / 2)), max };
    if (!place || place.left !== next.left || place.top !== next.top || place.max !== next.max) setPlace(next);
  });
  // (Enter also where nothing of it has the keyboard: after a button of it was clicked.)
  useWindowKeys((e) => {
    if (e.key !== 'Escape' && (e.key !== 'Enter' || e.repeat || holderOf(e.target) !== 'none')) return false;
    e.preventDefault();
    if (e.key === 'Escape') forgetHeld(); else keepBoxed();
    return true;
  });
  /** What is still being written in a box of it (a date) is taken first. */
  const settle = () => { const el = document.activeElement; if (el instanceof HTMLElement && card.current?.contains(el)) el.blur(); };
  useEffect(() => {
    const press = (e: globalThis.PointerEvent) => {
      const t = e.target;
      if (!(t instanceof Element) || card.current?.contains(t) || t.closest('.context-menu, .modal-back, .toasts, .date-popover') || heldUnder(e)) return;
      settle(); keepBoxed(); boxClosedBy(e, true);
    };
    document.addEventListener('pointerdown', press, true);
    const turned = onTurn((on) => { if (on) { settle(); keepBoxed(); } });
    return () => { document.removeEventListener('pointerdown', press, true); turned(); };
  }, []);

  const write = (text: string) => {
    setName(text);
    // (A date written into a new one's name goes into its own boxes.)
    const line = fresh ? readEventLine(text, around(p.start)) : null, when = line?.when;
    if (!when || when.backwards || compare(when.start, when.end ?? when.start) > 0) { changeBoxed({ name: text, ...(own.current ?? {}) }); own.current = null; return; }
    own.current ??= { start: p.start, end: p.end };
    const long = diffMs(own.current.start, own.current.end), end = when.end && compare(when.start, when.end) < 0 ? when.end : addMs(when.start, long);
    changeBoxed({ name: line.name, start: when.start, end, from: undefined, to: undefined });
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.defaultPrevented) return;
    const t = e.target as HTMLElement;
    if (!(t instanceof HTMLInputElement || t instanceof HTMLSelectElement || e.ctrlKey || e.metaKey) || t.closest('.date-popover')) return;
    e.preventDefault(); e.stopPropagation();
    // (A date not understood: it stays in its box, marked.)
    if (t instanceof HTMLInputElement && t.classList.contains('date-input') && !cal.parse(t.value)) return;
    settle(); keepBoxed();
  };
  return (
    <div className="period-box" role="dialog" aria-label={fresh ? 'A new period' : 'A period'} ref={card} style={place ? { left: place.left, top: place.top, maxHeight: place.max } : { visibility: 'hidden' }} onKeyDown={key} data-testid="period-box">
      <div className="period-box-head"><span className="swatch big" style={{ background: p.color }} />
        <input ref={first} value={name} placeholder={fresh ? 'Its name: World War 3, 2030–2040' : periodWhen(p, cal)} onChange={(e) => write(e.target.value)} onBlur={() => setName(p.name)} aria-label="The period’s name" autoComplete="off" data-testid="period-name" /></div>
      <p className="muted period-box-says">A period: it marks time and changes nothing on the map.</p>
      <PeriodFields p={p} change={(how) => { own.current = null; changeBoxed(how); }} box />
      <div className="period-box-foot"><span className="muted">{fresh ? 'Enter makes it · Esc leaves it' : 'Enter keeps it · Esc leaves it as it was'}</span>
        {!fresh && <button type="button" className="link" onClick={() => { settle(); const id = keepBoxed(); if (id) choosePeriod(id); }} title="What is in it, its notes, deleting" data-testid="period-its-page">Its page</button>}
        <button type="button" className="primary" onClick={() => { settle(); if (fresh) changeBoxed({}); keepBoxed(); }} data-testid="period-done">{fresh ? 'Create period' : 'Done'}</button></div>
    </div>
  );
}
