// Planned events on the timeline (D662, D669): in rows of their own under the tracks, dashed, with nothing but their words;
// those of the other notes greyer. The timeline is not drawn again for any of it, and the mouse stays the timeline's:
// every hand over these is time-hand.ts's.
import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { toApproxYear } from '../../core-time/index.ts';
import { whenOf, type When } from '../../domain/plan-time.ts';
import { nameWidth } from '../label-width.ts';
import { LANE, layoutPlanned, plannedRows, type PlannedEvent } from '../timeline-layout.ts';
import { useGuiding } from './guide.ts';
import { usePlanPart } from './plan.ts';
import { PAD, plannedNow, shutTime, timeWritten, useTimeHand, xOn, type TimeFrame } from './time-hand.ts';
import { writeOn } from './turn.ts';

/** (Pixels.) A moment's box is as wide as an event of the project without a length; words are cut from here on. */
const BOX = 9, WORDS = 360;

/**
 * The rows of the planned events: under the last track, in all the room there is; where the tracks fill theirs, at its
 * foot, one more than are taken, up to half of it and two at least. `least`: what the tracks leave them. (The same whichever side is seen, so that the turn
 * lays nothing out anew.)
 */
export function usePlanRows({ w, start, end, ruler, room, tall, scroll }: { w: number; start: number; end: number; ruler: number; room: number; tall: number; scroll: number }): { frame: TimeFrame; least: number; /** Is anything planned in time? */ some: boolean } {
  const list = usePlanPart(plannedNow);
  const events = useMemo(() => {
    const px = w / (end - start), out: PlannedEvent[] = [];
    for (const { e } of list) {
      const { from, to } = whenOf(e), x0 = (toApproxYear(from) - start) * px, x1 = to ? (toApproxYear(to) - start) * px : x0, labelW = Math.min(WORDS, nameWidth(e.text));
      if (x1 + labelW > -300 && x0 < w + 300) out.push({ id: e.id, x0, x1, labelW, row: e.row ?? 0 });
    }
    return out;
  }, [list, start, end, w]);
  const two = 2 * LANE + PAD, least = Math.min(Math.max(two, (plannedRows(events) + 1) * LANE + 2 * PAD), Math.max(room > 1.6 * two ? two : LANE + PAD, room / 2));
  const top = ruler + Math.min(tall - Math.min(scroll, Math.max(0, tall - room + least)), room - least), foot = ruler + room;
  const frame = useMemo((): TimeFrame => {
    const rows = Math.max(1, Math.floor((foot - top - PAD) / LANE));
    return { w, start, end, top, foot, rows, bars: layoutPlanned(events, rows) };
  }, [events, w, start, end, top, foot]);
  return { frame, least, some: list.length > 0 };
}

export const PlanOnTimeline = memo(function PlanOnTimeline({ frame: f }: { frame: TimeFrame }) {
  const list = usePlanPart(plannedNow), at = usePlanPart((p) => p.at), guides = useGuiding(), lit = useTimeHand((h) => h.lit), held = useTimeHand((h) => h.held), box = useTimeHand((h) => h.box);
  const known = new Map(list.map((x) => [x.e.id, x])), y = (row: number) => f.top + PAD + Math.min(row, f.rows - 1) * LANE;
  return (
    <div className={`plan-times${guides && list.length ? '' : ' plan-only'}`} data-looks="all" data-testid="plan-times">
      <div className="plan-times-top" style={{ top: f.top - 1 }} />
      <Line f={f} />
      {f.bars.map((b) => {
        const x = known.get(b.ids[0]);
        if (!x || b.ids[0] === held?.id || b.ids[0] === box?.id || b.hit1 < 0 || b.x0 > f.w) return null;
        const many = b.ids.length > 1, cls = `${b.ids.every((id) => known.get(id)?.note !== at) ? ' other' : ''}${lit === b.ids[0] ? ' lit' : ''}`;
        return <Bar key={b.ids[0]} id={many ? undefined : x.e.id} cls={cls} x0={b.x0} x1={x.e.to || many ? b.x1 : null} y={y(b.lane)} words={many ? `${b.ids.length}` : x.e.text} room={b.hit1 - b.x1} f={f} />;
      })}
      {held && <Bar cls=" lit" {...ends(f, held)} y={y(held.row)} words={held.id ? known.get(held.id)?.e.text ?? '' : ''} f={f} />}
      {box && <WriteBox key={box.key} f={f} y={y(box.row)} />}
    </div>
  );
});
const ends = (f: TimeFrame, w: When): { x0: number; x1: number | null } => ({ x0: xOn(f, w.from), x1: w.to && xOn(f, w.to) });

/** One event: a dashed box, as long as its time, and its words: inside it where they fit, else after it, in the room there is. */
function Bar({ id, cls, x0, x1, y, words, room = Infinity, f }: { id?: string; cls: string; x0: number; x1: number | null; y: number; words: string; room?: number; f: TimeFrame }) {
  // (Drawn no further than the view: a stretch of centuries looked at by the day.)
  const a = Math.max(x0, -20), b = x1 === null ? a + BOX : Math.max(a + BOX, Math.min(x1, f.w + 20)), inside = x1 !== null && x1 - x0 > Math.min(WORDS, nameWidth(words)) + 8, from = Math.max(a, 0);
  return (
    <div className={`plan-event${cls}${inside ? ' in' : ''}`} style={{ transform: `translate(${Math.round(a)}px, ${y}px)` }} data-event={id} data-testid={id && 'plan-event'}>
      <i style={{ width: Math.round(b - a) }} />
      {words && (inside || room > 24) && <span style={inside ? { left: from - a + 4, maxWidth: b - from - 8 } : { maxWidth: Math.min(WORDS, room + 2) }}>{words}</span>}
    </div>
  );
}

/** The moment under the pointer, through every track. */
function Line({ f }: { f: TimeFrame }) {
  const t = useTimeHand((h) => h.line);
  return t && <div className="plan-when plan-only" style={{ transform: `translateX(${Math.round(xOn(f, t))}px)`, height: f.foot }} data-testid="plan-when" />;
}

/** An event's words being written, where they will stand: in Plan alone, also where the plan guides (D692). Enter, or going elsewhere: done. Escape: as it was. */
function WriteBox({ f, y }: { f: TimeFrame; y: number }) {
  const b = useTimeHand((h) => h.box)!, input = useRef<HTMLInputElement>(null), { x0, x1 } = ends(f, b);
  useLayoutEffect(() => { const el = input.current!; el.focus({ preventScroll: true }); el.select(); }, []);
  // (After its box; within a long stretch; before it where there is no room at the right.)
  const seen = Math.min(x1 ?? x0, f.w) - Math.max(x0, 0), left = x1 !== null && seen > 160 ? Math.max(x0, 0) + 4 : x1 === null ? x0 + BOX : Math.max(x1, x0 + BOX), room = f.w - left - 8;
  return <>
    <Bar cls=" lit plan-only" x0={x0} x1={x1} y={y} words="" f={f} />
    <input ref={input} type="text" className="plan-write plan-only" spellCheck={false} defaultValue={b.text} aria-label="Words of the event" data-testid="plan-dating"
      style={{ top: y, visibility: (x1 ?? x0) < -BOX || x0 > f.w ? 'hidden' : undefined, ...(room >= 160 ? { left, maxWidth: Math.min(WORDS, room) } : { left: 'auto', right: Math.max(8, f.w - x0 + 4) }) }}
      onChange={(e) => timeWritten(e.target.value)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); shutTime(); writeOn(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shutTime(false); writeOn(); }
      }}
      onBlur={(e) => { if (document.activeElement !== e.target) shutTime(); }}
      onWheel={(e) => e.currentTarget.closest('.tl-canvas')?.querySelector('canvas')?.dispatchEvent(new WheelEvent('wheel', e.nativeEvent))} />
  </>;
}
