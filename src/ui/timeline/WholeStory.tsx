// The whole story in one line over the Timeline page's rows (D659, D685): every event a small mark, how much land changed
// hands as bars, and a frame round the years in view. The frame is dragged along, or by its ends; a click elsewhere
// brings the view there; with all of the story in view, a stretch drawn over the line is what is looked at.
import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { fromApproxYear, toApproxYear } from '../../core-time/index.ts';
import type { PeriodLane } from '../../domain/periods.ts';
import { calendarNow } from '../calendar-now.ts';
import { fitYears } from '../chapter.ts';
import { shownPeriods, useMaking } from '../period-draft.ts';
import { store } from '../store.ts';
import { ENDS, paintWhole } from './paint-rows.ts';
import type { Chapter, Item } from './story.ts';

/** The most lines of periods at its top. */
const LINES = 3;
interface Hold { is: 'move' | 'start' | 'end' | 'draw'; x: number; start: number; end: number; far: boolean }

export const WholeStory = memo(function WholeStory({ w, h, chapters, periods: lanes, span, start, end, colour, years, still }: {
  w: number; h: number; chapters: readonly Chapter[]; /** The user's periods, in their lines. */ periods: readonly PeriodLane[]; span: { from: number; to: number }; start: number; end: number; colour: (ch: Chapter, x: Item) => string;
  /** Other years in view, while they are moved; and once they lie still. */
  years: (a: number, b: number) => void; still: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), hold = useRef<Hold | null>(null), room = Math.max(1, w - 2 * ENDS), long = span.to - span.from || 1;
  const x = (y: number) => ENDS + ((y - span.from) / long) * room, yearAt = (px: number) => span.from + ((px - ENDS) / room) * long, cal = calendarNow();
  const { marks, land } = useMemo(() => {
    const seen = new Set<string>(), marks: Array<{ y: number; colour: string }> = [], bins = new Map<number, number>();
    for (const ch of chapters) for (const e of ch.events) if (!seen.has(e.id)) {
      seen.add(e.id); marks.push({ y: e.ys, colour: colour(ch, e) });
      // (Three pixels a bar.)
      if (e.land) { const b = Math.round(((e.ys - span.from) / long) * (room / 3)); bins.set(b, (bins.get(b) ?? 0) + e.land); }
    }
    const most = Math.max(1, ...bins.values());
    return { marks, land: [...bins].map(([b, n]) => ({ y: span.from + (b / (room / 3)) * long, share: n / most })) };
  }, [chapters, span.from, long, room, colour]);
  // (One being drawn or named: as it is in the hand.)
  const held = useMaking().held.length > 0, now = held ? shownPeriods(store.world!).lanes : lanes;
  const lines = useMemo(() => now.slice(0, LINES).flatMap((l, line) => l.list.map((p) => ({ from: toApproxYear(p.start), to: toApproxYear(p.end), colour: p.color, line }))), [now]);
  useLayoutEffect(() => {
    const c = canvas.current!, dpr = window.devicePixelRatio || 1, cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr)), g = c.getContext('2d')!;
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintWhole(g, { w, h, from: span.from, to: span.to, marks, land, periods: lines });
  }, [w, h, marks, land, lines, span.from, span.to]);

  const all = start <= span.from + long * 1e-6 && end >= span.to - long * 1e-6, a = Math.max(ENDS - 8, Math.min(w - ENDS + 2, x(start))), b = Math.max(a + 6, Math.min(w - ENDS + 8, x(end)));
  const at = (e: { clientX: number }) => e.clientX - box.current!.getBoundingClientRect().left;
  const what = (px: number): Hold['is'] => (all ? 'draw' : Math.abs(px - a) <= 5 && x(start) >= ENDS - 8 ? 'start' : Math.abs(px - b) <= 5 && x(end) <= w - ENDS + 8 ? 'end' : 'move');
  const move = (e: React.PointerEvent) => {
    const px = at(e), d = hold.current, el = box.current!;
    if (!d) { const on = what(px); el.style.cursor = on === 'start' || on === 'end' ? 'ew-resize' : on === 'move' && px > a && px < b ? 'grab' : 'default'; const t = `${cal.format(fromApproxYear(Math.max(span.from, Math.min(span.to, yearAt(px)))), long / room > 0.2 ? 'year' : 'month')}`; if (el.title !== t) el.title = t; return; }
    if (!d.far && Math.abs(px - d.x) < 3) return;
    d.far = true;
    const by = ((px - d.x) / room) * long, least = (3 / room) * long;
    if (d.is === 'move') years(d.start + by, d.end + by);
    else if (d.is === 'start') years(Math.min(d.end - least, d.start + by), d.end);
    else if (d.is === 'end') years(d.start, Math.max(d.start + least, d.end + by));
    else { const p = yearAt(Math.max(ENDS, Math.min(w - ENDS, d.x))), q = yearAt(Math.max(ENDS, Math.min(w - ENDS, px))); if (Math.abs(p - q) > least) years(Math.min(p, q), Math.max(p, q)); }
  };
  return (
    <div className="tl-whole" ref={box} data-testid="timeline-whole" data-looks=""
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const px = at(e), is = what(px), mid = yearAt(px), half = (end - start) / 2;
        // (Beside the frame: it comes there, and goes on with the hand.)
        if (is === 'move' && (px < a || px > b)) { years(mid - half, mid + half); hold.current = { is, x: px, start: mid - half, end: mid + half, far: false }; return; }
        hold.current = { is, x: px, start, end, far: false };
      }}
      onPointerMove={move} onPointerUp={() => { const d = hold.current; hold.current = null; if (d) still(); }} onPointerCancel={() => { hold.current = null; still(); }} onDoubleClick={() => fitYears()}>
      <canvas ref={canvas} style={{ width: w, height: h }} />
      <span className="tl-whole-end">{cal.format(fromApproxYear(span.from + 1e-6), 'year')}</span><span className="tl-whole-end last">{cal.format(fromApproxYear(span.to), 'year')}</span>
      {!all && <i className="tl-whole-frame" style={{ left: a, width: b - a }} data-testid="timeline-whole-frame" />}
    </div>
  );
});
