// The user's periods on the Timeline page (D658, D687): a band over the ruler with a line for each, its name over it; and,
// where the user wants it, their colours behind the events and the lines at their ends. Both on canvases of their own, so
// that one being dragged, or named in its box, draws nothing else anew. (The page's hand is their hand: `StoryTime`.)
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { whenSays } from '../../domain/event-when.ts';
import { periodChapters, periods, type Period } from '../../domain/periods.ts';
import { toApproxYear } from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { nameWidth } from '../label-width.ts';
import { bandThere, shownPeriods, useMaking } from '../period-draft.ts';
import { store } from '../store.ts';
import { BAND, layBand, LOW_BAND, onBand, paintBand, paintBehind, type BandSize } from '../time/period-bands.ts';
import { longSays } from '../time/period-dates.ts';
import { bandAt, type BandFrame } from '../time/period-hand.ts';

/** What the page's hand asks of the band: how it lies just now, and that the pointer is on one of them. */
export interface BandHand { frame: () => BandFrame; point: (id: string | null) => void }
const canvasReady = (c: HTMLCanvasElement | null, w: number, h: number): CanvasRenderingContext2D | null => {
  if (!c) return null;
  const dpr = window.devicePixelRatio || 1, cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr)), g = c.getContext('2d')!;
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  return g;
};
/** The colours of the chapters a period is on. */
const coloursOf = (p: Period): string[] => p.on.flatMap((id) => store.world!.get('event_group', id)?.color ?? []);

export const PeriodBand = memo(function PeriodBand({ w, h, start, end, low, history = false, chosen, begun = true, hand }: {
  w: number; h: number; start: number; end: number; low: boolean; /** On History's timeline: only those wanted there. */ history?: boolean; chosen: string | null;
  /** There are events: the invitation stands back. */ begun?: boolean; hand: RefObject<BandHand | null>;
  /** What else it looks like depends on. */ sig: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null), room = useRef<HTMLDivElement>(null), world = store.world!, making = useMaking(), cal = calendarNow(), shown = shownPeriods(world, history), size: BandSize = low ? LOW_BAND : BAND, [hover, setHover] = useState<string | null>(null);
  const band = layBand(shown.lanes, { w, start, end, cal, size, colours: coloursOf }), tall = Math.max(h, shown.lanes.length * size.lane), look = useMemo(() => ({ chosen: new Set(chosen ? [chosen] : making.box ? shown.held : []), hover }), [chosen, hover, making.box, shown]);
  const frame = (): BandFrame => { const r = room.current!.getBoundingClientRect(); return { band, w, start, end, left: r.left, top: r.top - room.current!.scrollTop }; };
  const latest = useRef(frame);
  latest.current = frame;
  useLayoutEffect(() => { hand.current = { frame: () => latest.current(), point: setHover }; return () => { hand.current = null; }; }, [hand]);
  useEffect(() => bandThere({
    at: (id) => bandAt(latest.current(), id),
    holds: (px, y) => { const f = latest.current(), r = room.current!.getBoundingClientRect(); if (px < r.left || px > r.right || y < r.top || y > r.bottom) return false; const on = onBand(f.band, px - f.left, y - f.top); return on.on === 'period' && shownPeriods(store.world!, history).held.has(on.of.p.id); },
  }), [history]);
  useLayoutEffect(() => { const g = canvasReady(canvas.current, w, tall); if (g) paintBand(g, band, w, look); });
  // (In the hand: from when to when it is, at the end that is held.)
  const p = making.hand ? making.held[0] : null, x = (t: Period['start']) => ((toApproxYear(t) - start) / (end - start)) * w;
  const says = p ? `${whenSays(p.start, p.end, cal, 'day')} · ${longSays(p.start, p.end, cal)}` : '', wide = says ? nameWidth(says, 12, 600) + 16 : 0, at = p ? (making.hand === 'whole' ? (Math.max(0, x(p.start)) + Math.min(w, x(p.end))) / 2 : x(p[making.hand!])) : 0;
  const none = !history && !periods(world).length && !making.held.length;
  return <>
    <div className="tl-periods-in" ref={room}><canvas ref={canvas} style={{ width: w, height: tall }} /></div>
    {none && <p className={`tl-periods-none plan-away${begun ? '' : ' first'}`} data-testid="periods-none"><span className="muted">Periods: drag along here to mark a stretch of time (an age, a war, a reign), with a name and a colour</span></p>}
    {p && <span className="tl-periods-says" style={{ left: Math.max(2, Math.min(w - wide - 2, at - wide / 2)), width: wide }} data-testid="period-says">{says}</span>}
  </>;
});

/** Behind the events: from the top of the rows to their foot, or only in those of the chapters a period is on. (History's timeline has no rows of chapters: there from `top` to the foot.) */
export const PeriodsBehind = memo(function PeriodsBehind({ w, h, start, end, rows, top = 0, history = false }: { w: number; h: number; start: number; end: number; rows: ReadonlyArray<{ id: string; y: number; h: number }>; top?: number; history?: boolean; sig: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), world = store.world!, making = useMaking(), shown = shownPeriods(world, history), any = making.held.length > 0 || shown.list.some((p) => p.behind !== 'none' || p.ends !== 'none');
  useLayoutEffect(() => { const g = canvasReady(canvas.current, w, h); if (g) paintBehind(g, shown.list, { w, h: h - top, top, start, end, rows, chapters: (p) => (history ? null : periodChapters(world, p)), held: shown.held }); });
  return any ? <canvas ref={canvas} style={{ width: w, height: h }} data-testid="periods-behind" /> : null;
});
