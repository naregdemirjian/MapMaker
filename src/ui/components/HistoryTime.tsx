// History's timeline (D656, D677): under the map and as wide as it. Drawn as the Timeline page is (D692): from the top the
// user's periods, the years, the chapters, all the events in one row (their marks on a line, their names under it), then a row
// for each country on the map in view: a band as high as its land, with a sign at each change of it (▲ gained, ▽ lost). The
// white line through all of them is the date, said on its plate over the years. A sign or an event pointed at says what it
// changed, lit on the map; dragged, it goes to another date. How it is drawn: time/paint-history.ts; how its height is
// shared: time/shape.ts.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { compare, fromApproxYear, fromStore, instant, toApproxYear, type Instant } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterTree, homeChapter, UNSORTED } from '../../domain/chapters.ts';
import { drawnTest } from '../../domain/status.ts';
import { typeColor } from '../../domain/event-types.ts';
import type { LandChange } from '../../domain/land-ledger.ts';
import { landRows } from '../../domain/land-rows.ts';
import { period, rowName } from '../../domain/periods.ts';
import { pins, setPinned } from '../../domain/pins.ts';
import { sayWhen } from '../../domain/plan-time.ts';
import { branchStart } from '../../temporal-engine/branches.ts';
import { isBaseEvent, MAIN_BRANCH } from '../../world-model/schema.ts';
import { calendarNow, calendarSaid } from '../calendar-now.ts';
import { chapterMenu } from '../chapter-acts.ts';
import { chapterNow, enterChapter, eventFilterSet, filterKey, fitChapter, fitYears } from '../chapter.ts';
import { allHere, eventsHere } from '../events-here.ts';
import { spaceHeld, spaceUsed, touchpadOn, wheelOf, wheelPixels, zoomFactor } from '../gestures.ts';
import { showOnMap } from '../go-there.ts';
import { canBeInView, useInView } from '../in-view.ts';
import { eventWidths } from '../label-width.ts';
import { landUnit, useLand } from '../land.ts';
import { lightChange } from '../lit-change.ts';
import { carriedOver } from '../list-drag.ts';
import { landSpan } from '../panels/CastRows.tsx';
import { newPeriodHere, seePeriod } from '../period-acts.ts';
import { boxClosedBy, shownPeriods, useLanes } from '../period-draft.ts';
import { useGuiding } from '../plan/guide.ts';
import { asksMenu } from '../plan/map-hand.ts';
import { PlanOnTimeline, usePlanRows } from '../plan/PlanOnTimeline.tsx';
import { PAD as PLAN_PAD, timeDown, timeHover, timeLeaves, timelineThere, timeMenu, timeMove, timeStops, timeUp } from '../plan/time-hand.ts';
import { planning, useSides } from '../plan/turn.ts';
import { store, useLive, type MenuItem } from '../store.ts';
import { dateAt, RULER } from '../time/axis.ts';
import { bandOf, endOf, onGround, signsOf, type LandSign } from '../time/bands.ts';
import { ChangeCard, eventSays, mainOf, signSays, type CardSays } from '../time/ChangeCard.tsx';
import { chapterStrip, type ChapterBar } from '../time/chapter-bars.ts';
import { DateFlag, flagAt } from '../time/DateFlag.tsx';
import { datesOf, spans, type Span } from '../time/moves.ts';
import { paintLive, paintStill, type HistoryView, type Moving, type RowView } from '../time/paint-history.ts';
import { LOW_BAND } from '../time/period-bands.ts';
import { intoSight } from '../time/period-dates.ts';
import { bandDown, bandMenu, bandMove, bandOver, bandStops, bandTwice, bandUp } from '../time/period-hand.ts';
import { RowNames, RowsHead } from '../time/RowNames.tsx';
import { BAND, CHAPTER, LOW, ROW, shapeOf, THIN } from '../time/shape.ts';
import { SpanBox } from '../time/SpanBox.tsx';
import { LANE, snap } from '../timeline-layout.ts';
import { whatAt } from '../timeline/at.ts';
import { closerIn, countedSays, listCounted } from '../timeline/counted.ts';
import { EventBoxes, type Boxed } from '../timeline/EventBoxes.tsx';
import type { ItemLook, RowsView } from '../timeline/paint-rows.ts';
import { PeriodBand, PeriodsBehind, type BandHand } from '../timeline/PeriodBand.tsx';
import { layRows, tallOf, xOf, yearsToFit, type Kept, type Scale } from '../timeline/rows.ts';
import { ALL, allInOne, PLAIN, type Item } from '../timeline/story.ts';
import { eventMenu, openMenu } from './ContextMenu.tsx';
import { Icon } from './Icon.tsx';

/** What is at a place of it. */
type At = { on: 'years' | 'periods' | 'lanes' | 'empty' } | { on: 'chapter'; bar: ChapterBar } | { on: 'event'; id: string; part: 'whole' | 'start' | 'end' } | { on: 'block'; ids: string[] } | { on: 'sign'; id: string; sign: LandSign } | { on: 'row'; id: string };
/** What the hand holds. */
type Hold = { is: 'date' | 'plan' | 'period' } | { is: 'press'; x: number; y: number; at: At } | { is: 'slide'; x: number; y: number; start: number; end: number; scroll: number; menu: boolean; far: boolean }
  | { is: 'event'; id: string; part: 'whole' | 'start' | 'end'; x: number; y: number; all: Span[]; to: { ys: number; ye: number } | null }
  | { is: 'sign'; id: string; sign: LandSign; x: number; y: number; event: string | null; to: number | null };

const NONE: { rows: string[]; more: string[] } = { rows: [], more: [] }, NO_ROWS: [] = [];
/** (Pixels.) The hand has moved; how near a date is caught; the room at the right for the last names. */
const FAR = 4, CATCH = 7, EDGE = 12;

/** The years once they have been at rest a moment: what is chosen by them stays as it is under a hand that moves them. */
function useRest(start: number, end: number): [number, number] {
  const [rest, set] = useState<[number, number]>([start, end]);
  useEffect(() => { if (rest[0] === start && rest[1] === end) return; const t = setTimeout(() => set([start, end]), 160); return () => clearTimeout(t); }, [start, end, rest]);
  return rest;
}

export function HistoryTime() {
  const s = useLive(), world = s.world!, { on: plan } = useSides(), guided = useGuiding(), cal = calendarNow();
  const box = useRef<HTMLDivElement>(null), area = useRef<HTMLDivElement>(null), still = useRef<HTMLCanvasElement>(null), live = useRef<HTMLCanvasElement>(null), list = useRef<HTMLDivElement>(null);
  const [[W, h], setSize] = useState<[number, number]>([1240, 298]), [scroll, setScroll] = useState(0), [every, setEvery] = useState(false), [moving, setMoving] = useState<Moving | null>(null);
  const [card, setCard] = useState<{ x: number; y: number; says: CardSays } | null>(null), [boxes, setBoxes] = useState<{ of: Boxed; x: number; y: number } | null>(null), pressed = useRef(-1);
  const band = useRef<HTMLDivElement>(null), bandHand = useRef<BandHand | null>(null), periodLanes = useLanes(true);
  const hold = useRef<Hold | null>(null), pointer = useRef<{ x: number; y: number; at: At; alt: boolean } | null>(null);
  const names = W < 860 ? 160 : 200, w = Math.max(80, W - names), { start, end } = s.timeline, px = w / (end - start), x = (y: number) => (y - start) * px, rest = useRest(start, end);

  // ---- what there is
  const evKey = [world.serial, world.tableRevision('event'), world.tableRevision('event_group'), world.tableRevision('event_group_member'), world.tableRevision('branch'), s.branch, filterKey(), s.engine ? 1 : 0].join('|');
  const story = useMemo(() => allInOne(world, allHere(), { filter: eventFilterSet(), widths: eventWidths }, `${s.branch}|${s.spaceId}|${s.fontsLoaded}|${s.engine ? 1 : 0}`),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [evKey, s.fontsLoaded, ...(['effect', 'feature', 'relation', 'meta'] as const).map((t) => world.tableRevision(t))]);
  const byId = story.items, count = byId.size;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const low = h < LOW, strip = useMemo(() => chapterStrip(world, eventsHere(), chapterNow(), low ? 1 : 2), [evKey, low]);
  const land = useLand(true);

  // ---- how the height is shared; the lanes of the events
  const { least, some } = usePlanRows({ w, start, end, ruler: 0, room: h, tall: 0, scroll: 0 }), guide = guided && some ? Math.min(least, 3 * LANE + 2 * PLAN_PAD) : 0;
  const lines = strip.lines, bars = strip.lanes, geo = useMemo(() => shapeOf({ h, periods: periodLanes, bars, lines, events: count, land: !land?.lines.size ? 'none' : s.timeRows === 'none' ? 'head' : 'rows', guide }), [h, periodLanes, bars, lines, count, !land?.lines.size, s.timeRows, guide]);
  const { frame: planned } = usePlanRows({ w, start, end, ruler: geo.foot, room: (plan || !guide ? h - geo.foot : guide), tall: 0, scroll: 0 });
  // (Laid for the zoom over the whole story, so that moving along the years moves every name and changes none; what is chosen by the years in view waits until the hands rest.)
  const zoom = Number(px.toPrecision(9)), origin = story.span?.from ?? 0, fit = story.span && yearsToFit(story.span.from, story.span.to, story.span.hours), right = Math.round(fit ? (fit.end - origin) * zoom + Math.max(0, w - (fit.end - fit.start) * zoom) : w) - EDGE;
  const scale = useMemo((): Scale => ({ origin, k: zoom, right }), [origin, zoom, right]), stirred = useRef(false), was = useRef<Kept | null>(null);
  if (rest[0] === start && rest[1] === end) stirred.current = false;
  const busy = stirred.current, laid = useMemo(() => layRows([story.row], { scale, from: start, to: end, room: tallOf(geo.lanes), low: true, lanes: geo.lanes, was: busy ? was.current : null }), [story, scale, start, end, geo.lanes, busy]);
  if (!busy) was.current = laid.kept;
  const dpr = window.devicePixelRatio || 1, shift = Math.round(xOf(scale, start) * dpr) / dpr;

  // ---- the countries' rows
  const wantRows = geo.rows < h, byView = s.timeRows === 'view', inView = useInView(wantRows && byView), seen = useRef<{ space: string; parcel: (f: number) => boolean } | null>(null);
  if (inView) seen.current = { space: s.spaceId, parcel: inView.parcel };
  // (Not known for a moment, on arrival: nothing is shown that would go again.)
  const parcel = seen.current?.space === s.spaceId ? seen.current.parcel : null, wait = byView && !parcel && canBeInView(), span = landSpan(land);
  const pinned = pins(world).filter((p) => p.kind === 'entity').map((p) => p.id), chosen = s.chosen('entity');
  const listed = useMemo(() => {
    if (!land || !wantRows || wait) return NONE;
    return landRows(land, { of: s.timeRows, inView: byView ? parcel : null, from: fromApproxYear(rest[0]), to: fromApproxYear(rest[1]), since: instant(Math.floor(span?.from ?? 0)), until: instant(Math.ceil(span?.to ?? 0)), pinned, chosen,
      ...(s.timeRowsBy === 'name' ? { byName: (id: string) => world.get('entity', id)?.name ?? '' } : {}) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [land, wantRows, wait, s.timeRows, s.timeRowsBy, parcel, rest, span, pinned.join(), chosen.join(), s.timeRowsBy === 'name' ? world.tableRevision('entity') : 0]);
  const rowsH = h - geo.rows, spare = Math.max(0, Math.floor(rowsH / ROW) - listed.rows.length - 1), few = listed.more.length <= spare + 1;
  const shown = useMemo(() => (every || few ? [...listed.rows, ...listed.more] : [...listed.rows, ...listed.more.slice(0, spare)]), [listed, every, few, spare]), more = few ? 0 : listed.more.length - spare;
  const tall = shown.length * ROW + (more ? ROW : 0), most = Math.max(0, tall - rowsH), scrolled = Math.min(scroll, most), first = Math.floor(scrolled / ROW), last = Math.min(shown.length, Math.ceil((scrolled + rowsH) / ROW));
  const looks = world.tableRevision('entity');
  const inRows = useMemo((): Array<Omit<RowView, 'y'>> => (land && wantRows ? shown.slice(first, last) : []).map((id) => {
    const l = land!.lines.get(id)!, years = { start, end, w };
    return { id, colour: onGround(world.get('entity', id)?.color ?? '#8c8c8c'), chosen: chosen.includes(id), band: bandOf(l, years, BAND), signs: signsOf(l, years, BAND), end: endOf(l) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [land, wantRows, shown, first, last, start, end, w, looks, chosen.join()]);

  // ---- the picture
  const chosenEvents = s.chosen('event'), problems = [...s.problemEvents().keys()], drawn = drawnTest(world), byGroup = s.timelineBarsBy === 'group', hidden = s.eventFilter;
  const branch = s.branch === MAIN_BRANCH ? null : world.get('branch', s.branch), splits = branch ? branchStart(branch) : null;
  const colours = [world.tableRevision('event_type'), byGroup, world.tableRevision('event_group'), chosenEvents.join(), s.recordEventId, problems.join(), s.selection?.kind === 'chapter' ? s.selection.id : '', hidden?.join(), s.selection?.kind === 'change' ? s.selection.id : '', cal.name].join('|');
  const resting = useMemo((): HistoryView => {
    const on = new Set(chosenEvents), bad = new Set(problems), change = s.selection?.kind === 'change' ? s.selection.id : null, tints = new Map(chapterTree(world).map((n) => [n.id, n.row.color]));
    const events: RowsView = {
      w, h: geo.foot - geo.lane, start, end, scale, shift, scroll: 0, laid, chapters: new Map([[ALL, story.row]]), items: byId, chapter: null, splits: [],
      look: (e): ItemLook => ({ drawn: drawn(e.id), chosen: on.has(e.id), recorded: s.recordEventId === e.id, problem: bad.has(e.id) }),
      colour: (row, e) => (byGroup ? row.tints!.get(e.id)! : typeColor(world, e.e.type_id) ?? PLAIN),
      // (The other chapters it is in, small after its name.)
      also: (_, e) => { const own = e.of.length > 1 ? homeChapter(world, e.id) ?? e.of[0] : null; return own ? e.of.flatMap((id) => (id === own ? [] : tints.get(id) ?? [])) : []; },
      bands: chosenEvents.slice(0, 50).flatMap((id) => { const e = byId.get(id); return e && e.ye > e.ys ? [{ a: e.ys, b: e.ye }] : []; }),
    };
    return {
      w, h, start, end, geo, strip, events, moving: null,
      rows: inRows.map((r, i) => ({ ...r, y: geo.rows + (first + i) * ROW - scrolled })),
      ringed: (sg) => sg.marks.some((m) => on.has(m.change.eventId) || (!!change && m.change.effects.includes(change))),
      chapterLook: (id) => ({ chosen: s.selection?.kind === 'chapter' && s.selection.id === id, hidden: !!hidden && !hidden.includes(id) }),
      chapterSays: (id) => { const b = strip.bars.find((q) => q.id === id)!; return `${sayWhen(fromApproxYear(b.from), fromApproxYear(b.to), cal).replace(/\b\d{1,2} (?=\p{L})/gu, '')} · ${b.count} ${b.count === 1 ? 'event' : 'events'}`; },
      split: branch && splits ? { y: toApproxYear(splits), name: branch.name, colour: branch.color ?? '#9fd3ff' } : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h, start, end, geo, strip, story, laid, scale, shift, inRows, first, scrolled, colours, drawn, s.branch, world.tableRevision('branch')]);
  const view = useMemo((): HistoryView => (moving ? { ...resting, moving, events: { ...resting.events, look: (e) => ({ ...resting.events.look(e), held: moving.events.has(e.id) }) } } : resting), [resting, moving]), now = useRef(view);
  now.current = view;
  const ready = (c: HTMLCanvasElement | null) => {
    if (!c) return null;
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr), g = c.getContext('2d')!;
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return g;
  };
  // (Something dragged is drawn over it: this without it, once.)
  useLayoutEffect(() => {
    const g = ready(still.current);
    if (g) paintStill(g, view);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resting, !!moving]);
  // (The date viewed, on its plate over the years; out of view, the plate stands at that end.)
  const nowYear = toApproxYear(s.time), flag = flagAt(x(nowYear), w, calendarSaid(world.get('map_space', s.spaceId)).format(s.time, 'day'));
  const compared = s.compare.on && s.mode === 'world' && !s.compare.same ? Math.round(x(toApproxYear(s.compare.time))) : null;
  const paint = () => {
    const g = ready(live.current), p = pointer.current, v = now.current;
    if (!g) return;
    const free = p && !hold.current && (p.at.on === 'years' || p.at.on === 'lanes' || p.at.on === 'empty' || p.at.on === 'row' || plan);
    paintLive(g, v, {
      pointer: free && !(plan && p.y > geo.foot) ? { x: p.x, says: cal.format(timeUnder(p.x, p.alt), px < 12 ? 'year' : 'day') } : null,
      sign: p?.at.on === 'sign' && !plan ? { row: p.at.id, sign: p.at.sign } : null, event: p?.at.on === 'event' && !plan ? p.at.id : null,
      plate: flag,
    });
  };
  useLayoutEffect(paint);

  // ---- dates and places
  const snaps = useMemo(() => [...[...byId.values()].flatMap((e) => (e.ye > e.ys ? [e.ys, e.ye] : [e.ys])), ...s.changeTimes().map(toApproxYear)].sort((a, b) => a - b),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [story, s.changeTimes()]);
  const yearAt = (at: number) => start + at / px, timeAt = (y: number): Instant => dateAt(y, 1 / px), near = (y: number, alt: boolean) => (s.timelineSnap && !alt ? snap(y, snaps, CATCH / px) : y);
  const timeUnder = (at: number, alt: boolean) => timeAt(near(yearAt(Math.max(0, Math.min(w, at))), alt));
  const placeOf = (e: { clientX: number; clientY: number }): [number, number] => { const r = area.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const chosenSet = new Set(chosenEvents), at = (ax: number, y: number): At => {
    if (y < geo.periods) return { on: 'periods' };
    if (y < geo.under) return { on: 'years' };
    if (y < geo.lane) {
      let hit: ChapterBar | null = null;
      for (const b of strip.bars) { const top = b.thin ? geo.thin + b.lane * THIN : geo.chapters + b.lane * CHAPTER; if (y >= top && y < top + (b.thin ? THIN : CHAPTER) && ax >= x(b.from) - 2 && ax <= Math.max(x(b.to), x(b.from) + 4) + 2) hit = b; }
      return hit ? { on: 'chapter', bar: hit } : { on: 'empty' };
    }
    if (y < geo.foot) {
      const on = whatAt(now.current.events, ax, y - geo.lane, (id) => chosenSet.has(id));
      return on.on === 'event' ? { on: 'event', id: on.id, part: on.side === 'start' ? 'start' : on.side ? 'end' : 'whole' } : on.on === 'count' ? { on: 'block', ids: on.ids } : { on: 'lanes' };
    }
    const r = y >= geo.rows ? view.rows.find((q) => y >= q.y && y < q.y + ROW) : undefined;
    if (!r) return { on: geo.head < h ? 'empty' : 'lanes' };
    let sign: LandSign | null = null, d = 8;
    for (const g of r.signs) if (Math.abs(g.x - ax) < d) { d = Math.abs(g.x - ax); sign = g; }
    return sign ? { on: 'sign', id: r.id, sign } : { on: 'row', id: r.id };
  };
  const years = (a: number, b: number) => { stirred.current = true; if (b - a >= 1e-12 && b - a <= 5e13) store.setLive({ timeline: { start: a, end: b } }); };
  const zoomBy = (f: number, on = w / 2) => { const { start: a, end: b } = store.timeline, long = Math.max(1e-12, Math.min(5e13, (b - a) * f)), mid = a + (on / w) * (b - a), na = mid - (on / w) * long; years(na, na + long); };
  /** What a change of a sign belongs to that can be moved in time: itself, where it has a date of its own; else its event. */
  const eventOf = (sg: LandSign) => { const c = mainOf(sg).change; return cmd.datedApart(world, c.effects) || isBaseEvent(c.eventId) ? null : c.eventId; };

  // ---- the hand
  /** The date before a double-click's first click: what is kept, when it means the years. */
  const before = useRef<{ at: number; time: Instant } | null>(null);
  const goTo = (t: Instant, live_ = false) => { if (!live_ && (!before.current || performance.now() - before.current.at > 600)) before.current = { at: performance.now(), time: store.time }; store.setTime(t, live_); };
  const slideFrom = (px0: number, y: number, menu: boolean): Hold => ({ is: 'slide', x: px0, y, start, end, scroll: scrolled, menu, far: false });
  const drop = () => { if (hold.current?.is === 'period') bandStops(); hold.current = null; setMoving(null); };
  /** (D687) The periods as they lie, and where a pointer is on them. */
  const onBand = (e: { clientX: number; clientY: number }) => { const f = bandHand.current!.frame(); return [f, e.clientX - f.left, e.clientY - f.top] as const; };
  const quiet = () => { setCard(null); lightChange(null); };

  function down(e: React.PointerEvent) {
    const [px0, y] = placeOf(e), t = e.target as HTMLElement;
    // (The names are the page's own, and so is the bar the rows are scrolled by.)
    if (px0 < 0 || t.closest('input, button, .on-map') || (t === list.current && e.nativeEvent.offsetX >= t.clientWidth)) return;
    // (D686) A press that closed an event's boxes, or a period's, does nothing more on an empty place.
    const closed = e.timeStamp === pressed.current || boxClosedBy(e);
    pressed.current = -1;
    if (closed && !planning() && e.button === 0 && ['lanes', 'empty', 'row'].includes(at(px0, y).on)) return;
    box.current!.setPointerCapture(e.pointerId);
    quiet();
    if (planning()) return planDown(e, px0, y);
    const menu = asksMenu(e), hand = e.button === 0 && spaceHeld(), a = at(px0, y);
    if (hand) spaceUsed();
    if (e.button === 0 && a.on === 'event' && (e.ctrlKey || e.metaKey || e.shiftKey) && !menu) { store.pick('event', a.id, { ctrlKey: true }, []); return; }
    if (e.button !== 0 || menu || hand || e.shiftKey) { hold.current = slideFrom(px0, y, menu); return; }
    if (a.on === 'periods') { const [f, bx, by] = onBand(e); hold.current = { is: 'period' }; bandDown(f, bx, by, e); return; }
    if (a.on === 'event') {
      const ids = a.part === 'whole' && chosenEvents.length > 1 && chosenEvents.includes(a.id) ? chosenEvents : [a.id];
      hold.current = { is: 'event', id: a.id, part: a.part, x: px0, y, all: spans(ids), to: null };
    } else if (a.on === 'sign' && a.sign.marks.length === 1) hold.current = { is: 'sign', id: a.id, sign: a.sign, x: px0, y, event: eventOf(a.sign), to: null };
    else if (a.on === 'chapter' || a.on === 'block' || a.on === 'sign') hold.current = { is: 'press', x: px0, y, at: a };
    else { hold.current = { is: 'date' }; goTo(timeUnder(px0, e.altKey)); }
  }

  function move(e: React.PointerEvent) {
    const [px0, y] = placeOf(e), d = hold.current;
    if (d?.is === 'plan' || (!d && planning())) { if (d) timeMove(planned, px0, y); planOver(px0, y); return; }
    if (!d) { over(e, px0, y); return; }
    if (d.is === 'date') store.setTime(timeUnder(px0, e.altKey), true);
    else if (d.is === 'period') { if (bandHand.current) { const [f, bx, by] = onBand(e); cursor(bandMove(f, bx, by, e)); } }
    else if (d.is === 'slide') {
      if (!d.far && Math.hypot(px0 - d.x, y - d.y) < FAR) return;
      d.far = true; cursor('grabbing');
      const by = ((px0 - d.x) / w) * (d.end - d.start);
      if (most) setScroll(Math.max(0, Math.min(most, d.scroll - (y - d.y))));
      years(d.start - by, d.end - by);
    } else if (d.is === 'event') {
      if (!d.to && Math.abs(px0 - d.x) < FAR) return;
      const ev = byId.get(d.id)!, by = (px0 - d.x) / px;
      const to = d.part === 'end' ? { ys: ev.ys, ye: Math.max(ev.ys, near(ev.ye + by, e.altKey)) } : d.part === 'start' ? { ys: Math.min(ev.ye, near(ev.ys + by, e.altKey)), ye: ev.ye } : (() => { const ys = near(ev.ys + by, e.altKey); return { ys, ye: ev.ye + ys - ev.ys }; })();
      d.to = to;
      if (d.part === 'whole') cursor('grabbing');
      const dy = to.ys - ev.ys, all = d.part === 'whole' ? new Map(d.all.flatMap((q) => { const o = byId.get(q.id); return o ? [[q.id, { ys: o.ys + dy, ye: o.ye + dy }] as const] : []; })) : new Map([[d.id, to]]);
      const on = d.part === 'end' ? to.ye : to.ys;
      setMoving({ events: all, carries: d.part === 'whole' ? (c: LandChange) => all.has(c.eventId) : () => false, by: dy, at: on, says: cal.format(timeAt(on), 'day') });
    } else if (d.is === 'sign') {
      if (d.to === null && Math.abs(px0 - d.x) < FAR) return;
      const m = mainOf(d.sign), y0 = toApproxYear(m.t), to = near(y0 + (px0 - d.x) / px, e.altKey), ev = d.event ? byId.get(d.event) : null;
      d.to = to; cursor('grabbing');
      setMoving({ events: new Map(ev ? [[ev.id, { ys: ev.ys + to - y0, ye: ev.ye + to - y0 }]] : []), carries: (c) => (d.event ? c.eventId === d.event : c === m.change), by: to - y0, at: to, says: cal.format(timeAt(to), 'day') });
    }
  }

  function up(e: React.PointerEvent) {
    const [px0, y] = placeOf(e), d = hold.current;
    hold.current = null;
    if (planning()) {
      if (d?.is === 'plan') timeUp(planned, px0, y);
      planOver(px0, y);
      if (d?.is === 'slide' && d.menu && !d.far && y >= geo.foot) timeMenu(e, planned, px0, y);
      return;
    }
    if (!d) return;
    if (d.is === 'slide') { if (d.menu && !d.far) menuAt(e, px0, y); }
    else if (d.is === 'period') { if (bandHand.current) bandUp(onBand(e)[0]); else drop(); }
    else if (d.is === 'press') { if (Math.hypot(px0 - d.x, y - d.y) < FAR) press(e, d.at); }
    else if (d.is === 'event') released(d);
    else if (d.is === 'sign') letSignGo(d);
    if (moving) setMoving(null);
    over(e, px0, y);
  }
  /** A click on a chapter, on events with no room of their own, on signs too near to tell apart. */
  function press(e: React.PointerEvent, a: At) {
    if (a.on === 'chapter') { if (a.bar.id !== UNSORTED) store.set({ selection: { kind: 'chapter', id: a.bar.id }, multi: null, designAll: null }); }
    else if (a.on === 'block') listCounted(e, byId, a.ids, (id) => chosenSet.has(id));
    else if (a.on === 'sign') chooseSign(a.sign);
  }
  function chooseSign(sg: LandSign) {
    const m = mainOf(sg), ev = isBaseEvent(m.change.eventId) ? null : m.change.eventId, only = ev ? null : m.change.effects[0];
    store.set({ ...(ev ? { selection: { kind: 'event', id: ev }, multi: null } : only ? { selection: { kind: 'change', id: only }, multi: null } : {}), time: m.t });
  }
  function released(d: Extract<Hold, { is: 'event' }>) {
    const ev = store.world!.get('event', d.id), own_ = datesOf(d.id);
    if (!ev || !own_) return;
    if (!d.to) { store.set({ selection: { kind: 'event', id: d.id }, multi: null, time: own_.start }); return; }
    const to = d.to;
    if (d.part !== 'whole') {
      const t = timeAt(d.part === 'end' ? to.ye : to.ys);
      if (store.did((wd) => cmd.updateEvent(wd, d.id, d.part === 'end' ? { end: t } : { start: t }))) store.set({ selection: { kind: 'event', id: d.id }, multi: null, time: t });
      return;
    }
    moveEvents(d.all.map((q) => q.id), own_.start, timeAt(to.ys), d.all.length === 1 ? `Move "${ev.name}"` : `Move ${d.all.length} events`);
    if (d.all.length === 1) store.set({ selection: { kind: 'event', id: d.id }, multi: null });
  }
  /** Events moved by the time from one date to another, with what was drawn in them; the date viewed goes along. */
  function moveEvents(ids: string[], from: Instant, to: Instant, label: string) {
    if (compare(from, to) === 0) return;
    const by = cmd.shiftBy(from, to), rows = ids.flatMap((id): cmd.Retimed[] => { const r = datesOf(id); return r ? [{ id, start: by(r.start), end: r.end && by(r.end), carry: by }] : []; });
    if (store.did((wd) => cmd.retimeEvents(wd, rows, label))) store.setTime(to);
  }
  function letSignGo(d: Extract<Hold, { is: 'sign' }>) {
    const m = mainOf(d.sign), to = d.to === null ? null : timeAt(d.to);
    if (!to || compare(to, m.t) === 0) { chooseSign(d.sign); return; }
    const ev = d.event ? store.world!.get('event', d.event) : null;
    if (ev) { moveEvents([ev.id], m.t, to, `Move "${ev.name}"`); return; }
    const of = isBaseEvent(m.change.eventId) ? null : store.world!.get('event', m.change.eventId)?.name;
    if (store.did((wd) => cmd.redateChanges(wd, m.change.effects, cmd.shiftBy(m.t, to), of ? `Move a change of "${of}" in time` : 'Move a change in time'))) store.setTime(to);
  }

  // ---- pointed at
  const cursor = (c: string) => { if (box.current!.style.cursor !== c) box.current!.style.cursor = c; };
  const waiting = useRef(0), pointed = useRef('');
  function over(e: { clientX: number; clientY: number; altKey: boolean }, px0: number, y: number) {
    if (px0 < 0 || px0 > w) { leaves(); return; }
    if (y >= 0 && y < geo.periods && bandHand.current) {
      const [f, bx, by] = onBand(e), q = bandOver(f, bx, by);
      if (pointed.current || pointer.current) leaves();
      cursor(q.cursor); bandHand.current.point(q.id);
      if (band.current!.title !== q.says) band.current!.title = q.says;
      return;
    }
    bandHand.current?.point(null);
    const a = at(px0, y), key = a.on === 'event' ? a.id : a.on === 'sign' ? `${a.id}|${a.sign.marks[0].t.day}:${a.sign.marks[0].t.ms}|${a.sign.marks.length}` : a.on === 'chapter' ? `c:${a.bar.id}` : a.on === 'block' ? `b:${a.ids[0]}` : '';
    pointer.current = { x: px0, y, at: a, alt: e.altKey };
    cursor(a.on === 'event' ? (a.part === 'whole' ? 'grab' : 'ew-resize') : a.on === 'sign' ? (a.sign.marks.length === 1 ? 'grab' : 'pointer') : a.on === 'block' || a.on === 'chapter' ? 'pointer' : 'default');
    paint();
    if (key === pointed.current) return;
    pointed.current = key;
    window.clearTimeout(waiting.current);
    if (!key) { quiet(); return; }
    // (The next one at once, while a card is there.)
    waiting.current = window.setTimeout(() => {
      const says = a.on === 'sign' ? signSays(a.id, a.sign, parcel) : a.on === 'event' ? eventSays(a.id, land, parcel)
        : a.on === 'chapter' ? { title: a.bar.name, when: now.current.chapterSays(a.bar.id), lines: [], foot: a.bar.id === chapterNow() ? 'The chapter you are in' : 'Double-click: go into it', lit: null }
        : a.on === 'block' ? countedSays(byId, a.ids) : null;
      setCard(says && { x: e.clientX, y: e.clientY, says });
      lightChange(says?.lit ?? null);
    }, card ? 0 : a.on === 'sign' ? 80 : 140);
  }
  const leaves = () => { bandHand.current?.point(null); window.clearTimeout(waiting.current); pointed.current = ''; pointer.current = null; quiet(); paint(); };
  useEffect(() => () => { window.clearTimeout(waiting.current); lightChange(null); }, []);

  // ---- in Plan
  function planDown(e: React.PointerEvent, px0: number, y: number) {
    if (e.button === 0 && y < geo.under) { hold.current = { is: 'date' }; store.setTime(timeUnder(px0, e.altKey)); return; }
    const hand = e.button === 0 && spaceHeld(), menu = asksMenu(e);
    if (hand) spaceUsed();
    if (e.button !== 0 || menu || hand || e.shiftKey) { hold.current = slideFrom(px0, y, menu); return; }
    hold.current = { is: 'plan' };
    timeDown(planned, px0, y, underPlan(px0, y)?.click ?? null);
  }
  /** What of the project is at a place, in Plan: what it says, and what a click does (it only shows something). */
  function underPlan(px0: number, y: number): { says: string; click: () => void } | null {
    if (y >= geo.foot) return null;
    const a = at(px0, y), ev = a.on === 'event' ? store.world!.get('event', a.id) : undefined;
    if (ev) return { says: `${ev.name} · Click: to its date`, click: () => store.setTime(fromStore(ev.start_day, ev.start_ms)) };
    if (a.on === 'block') return { says: `${a.ids.length} events · Click: closer in`, click: () => closerIn(byId, a.ids) };
    return a.on === 'chapter' ? { says: `${a.bar.name} · Click: its years`, click: () => (a.bar.id === UNSORTED ? undefined : fitChapter(a.bar.id)) } : null;
  }
  function planOver(px0: number, y: number) {
    const on = y >= geo.under && px0 >= 0;
    pointer.current = { x: px0, y, at: { on: on ? 'empty' : 'years' }, alt: false };
    if (!on && !hold.current) timeLeaves();
    cursor(on || hold.current ? timeHover(planned, px0, y, underPlan(px0, y)?.says ?? null) : 'default');
    paint();
  }
  useEffect(() => timelineThere(), []);

  // ---- the wheel, the size, the keys
  useEffect(() => {
    const el = box.current!, ro = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => { const el = box.current!; setSize([el.clientWidth, el.clientHeight]); }, []);
  const scrollBy = (d: number) => { const to = Math.max(0, Math.min(most, scrolled + d)); if (to !== scrolled) flushSync(() => setScroll(to)); };
  useEffect(() => {
    const el = box.current!, wheel = (e: WheelEvent) => {
      e.preventDefault();
      const [px0] = placeOf(e), [dx, dy] = wheelPixels(e), way = wheelOf(e), { start: a, end: b } = store.timeline, along = (d: number) => years(a + (d / w) * (b - a), b + (d / w) * (b - a));
      if (way !== 'pinch') quiet();
      // (Over the periods, those that have no room: Ctrl or Alt and the wheel.)
      if ((way === 'ctrl' || way === 'alt') && band.current?.contains(e.target as Node)) band.current.firstElementChild!.scrollTop += dy;
      else if (px0 < 0 && way !== 'pinch') scrollBy(dy);
      else if (way === 'pinch') zoomBy(zoomFactor(dy, 100), px0);
      else if (way === 'ctrl' || way === 'alt') scrollBy(dy);
      else if (way === 'shift') along(dx || dy);
      else if (way === 'move') { if (dx) along(dx); if (dy && touchpadOn()) scrollBy(dy); }
      else zoomBy(Math.exp(dy / 300), px0);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });
  useLayoutEffect(() => { const el = list.current; if (el && Math.abs(el.scrollTop - scrolled) > 0.5) el.scrollTop = scrolled; });
  // (Escape while something is dragged: it stays where it was.)
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key !== 'Escape' || !hold.current || !['event', 'sign', 'period'].includes(hold.current.is)) return; e.preventDefault(); e.stopPropagation(); drop(); };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, []);

  // ---- what is looked at stays in view
  useEffect(() => {
    if (hold.current) return;
    const { start: a, end: b } = store.timeline, long = b - a;
    if (nowYear < a || nowYear > b) years(nowYear - long / 3, nowYear + (2 * long) / 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowYear]);
  // (D687) A period chosen: its name in sight, only as far as it needs.
  const periodSel = s.selection?.kind === 'period' ? s.selection.id : null;
  useEffect(() => {
    const p = periodSel ? period(world, periodSel) : null, to = p && !hold.current ? intoSight(p, store.timeline, w) : null;
    if (to === 'far') seePeriod(p!); else if (to) store.yearsStill(to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodSel]);
  // (Another chapter, or other rows asked for: from the top.)
  const chapter = chapterNow();
  useEffect(() => { setScroll(0); setEvery(false); }, [chapter, s.timeRows, s.timeRowsBy, s.spaceId]);
  const one = chosen.length === 1 ? shown.indexOf(chosen[0]) : -1;
  useEffect(() => {
    if (one < 0 || !wantRows) return;
    if (one * ROW < scrolled) setScroll(one * ROW); else if ((one + 1) * ROW > scrolled + rowsH) setScroll(Math.min(most, (one + 1) * ROW - rowsH));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen.join(), wantRows]);

  function menuAt(e: { clientX: number; clientY: number; preventDefault: () => void }, px0: number, y: number) {
    const a = at(px0, y), t = timeAt(yearAt(px0)), day = cal.format(t, 'day');
    const here: MenuItem[] = [
      { label: `Go to ${day}`, testId: 'strip-go-here', run: () => store.setTime(t) },
      { label: `New event on ${day}…`, testId: 'ht-new-event', run: () => { store.setTime(t); store.set({ dialog: 'new-event' }); } },
      ...(periodLanes ? [] : [{ label: 'New period from here on', note: 'a stretch of time with a name and a colour', testId: 'period-new', run: () => newPeriodHere('', t) }]),
      'divider',
      { label: 'Show the whole history', run: () => { store.fitTimeline(); store.notify(); } },
      ...(chapterNow() ? [{ label: 'Show the chapter’s years', run: () => fitChapter(chapterNow()!) }] : []),
    ];
    if (a.on === 'periods') { const [f, bx, by] = onBand(e); bandMenu(e, f, bx, by); }
    else if (a.on === 'chapter' && a.bar.id !== UNSORTED) openMenu(e, chapterMenu(a.bar.id), a.bar.name);
    else if (a.on === 'event') { const ids = chosenEvents.length > 1 && chosenEvents.includes(a.id) ? chosenEvents : [a.id]; openMenu(e, [...eventMenu(world, ids), 'divider', ...here.slice(0, 2)], ids.length > 1 ? `${ids.length} events` : world.get('event', a.id)?.name); }
    else if (a.on === 'sign') {
      const m = mainOf(a.sign), ev = isBaseEvent(m.change.eventId) ? null : world.get('event', m.change.eventId);
      openMenu(e, [{ label: `Go to ${cal.format(m.t, 'day')}`, testId: 'ht-sign-go', run: () => store.setTime(m.t) }, ...(ev ? [{ label: 'Show it on the map', testId: 'ht-sign-show', run: () => showOnMap('event', ev.id) }, 'divider' as const, ...eventMenu(world, [ev.id])] : [])], ev?.name ?? 'A change without an event');
    } else openMenu(e, here);
  }
  function twice(e: React.MouseEvent) {
    const [px0, y] = placeOf(e);
    if (px0 < 0 || planning() || (e.target as HTMLElement).closest('input, button, .on-map')) return;
    const a = at(px0, y), was = before.current;
    before.current = null;
    if (a.on === 'periods') { const [f, bx, by] = onBand(e); bandTwice(f, bx, by); return; }
    if (a.on === 'event') { showOnMap('event', a.id); return; }
    if (a.on === 'sign') { const id = mainOf(a.sign).change.eventId; if (!isBaseEvent(id)) showOnMap('event', id); return; }
    if (a.on === 'chapter') { enterChapter(a.bar.id); return; }
    if (a.on === 'block') return;
    if (a.on === 'lanes') { const t = timeAt(yearAt(px0)), id = chapterNow(); store.setTime(t); setBoxes({ of: { start: t, into: id && id !== UNSORTED ? { id } : undefined }, x: px0, y }); return; }
    if (was) store.setTime(was.time, true);
    fitYears();
  }

  // (D687) The rows of periods by name, beside those of their lines there is room for; how many are out of sight.
  const bandLanes = geo.periods ? shownPeriods(world, true).lanes : [], seenLanes = geo.periods / LOW_BAND.lane, moreLanes = bandLanes.length - seenLanes;
  const row = laid.rows[0], here = row.inView, unit = land ? landUnit(land).name : '';
  /** The years brought to an event, at the same zoom; and those to the date viewed. */
  const bring = (y: number, part: number) => store.set({ timeline: { start: y - (end - start) * part, end: y + (end - start) * (1 - part) } });
  // (None in the years shown: the next one, or the last.)
  const away = (row.look === 'away' ? row.next ?? row.last : null) as Item | null;
  return (
    <div className="ht" ref={box} data-testid="history-time" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drop(); timeStops(); }} onPointerLeave={() => { if (!hold.current) leaves(); if (planning()) timeLeaves(); }} onDoubleClick={twice}
      onContextMenu={(e) => { if (placeOf(e)[0] >= 0) e.preventDefault(); }}
      // (The cursor stays in the note, in Plan.)
      onMouseDown={(e) => { if (planning() && placeOf(e)[0] >= 0) e.preventDefault(); }}
      // (D676) A country dragged here from the Cast is pinned: its row stays on top.
      onDragOver={(e) => { if (land && !planning() && carriedOver(e).some((id) => land.lines.has(id))) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }}
      onDrop={(e) => { const ids = land ? carriedOver(e).filter((id) => land.lines.has(id)) : []; if (!ids.length || planning()) return; e.preventDefault(); store.execute((wd) => setPinned(wd, 'entity', ids, true)); if (s.timeRows === 'none') store.set({ timeRows: 'chosen' }); }}>
      <div className="ht-names" style={{ width: names }}>
        <div className="ht-span-room" style={{ top: geo.periods, height: RULER }}><SpanBox /></div>
        {bandLanes.slice(0, seenLanes).map((l, i) => { const last_ = i === seenLanes - 1 && moreLanes > 0; return (l.first || i === 0 || last_) && <div key={i} className="ht-name" style={{ top: i * LOW_BAND.lane, height: LOW_BAND.lane }}><span className="cut">{l.first || i === 0 ? rowName(l.row) : ''}</span>{last_ && <span title={`${moreLanes === 1 ? 'One more line' : `${moreLanes} more lines`} of periods: drag the upper edge of the timeline up, or scroll here with Ctrl and the wheel`} data-testid="ht-periods-more">+{moreLanes}</span>}</div>; })}
        {geo.lane > geo.under + 8 && <div className="ht-name" style={{ top: geo.chapters, height: CHAPTER - 2 }}>Chapters</div>}
        <div className="ht-name" style={{ top: geo.lane + (geo.lanes ? 5 : 3), height: LANE }} title={`${here} of the ${count} events ${chapterNow() ? 'of the chapter ' : ''}are in the years shown`}>Events<span className="muted" data-testid="ht-events">{here === count ? count : `${here} of ${count}`}</span></div>
      </div>
      <div className="ht-time tl-canvas" ref={area} style={{ left: names }}>
        <PeriodsBehind w={w} h={h} top={geo.under} start={start} end={end} rows={NO_ROWS} history sig={evKey} />
        {compared !== null && compared >= 0 && compared <= w && <div className="tl-compared" style={{ top: geo.under, transform: `translateX(${compared}px)` }} />}
        {!flag.out && <div className="tl-now" style={{ top: geo.under, transform: `translateX(${flag.x}px)` }} />}
        <canvas ref={still} style={{ width: w, height: h }} data-testid="ht-canvas" />
        <div className="ht-ground plan-only" style={{ top: geo.foot }} />
        {!flag.out && <div className="tl-now plan-only" style={{ top: geo.foot, transform: `translateX(${flag.x}px)` }} />}
        {(plan || guide > 0) && <PlanOnTimeline frame={planned} />}
        <canvas ref={live} style={{ width: w, height: h }} />
        <div className="ht-years" style={{ top: geo.periods, height: RULER }} data-testid="ht-ruler"><DateFlag flag={flag} bring={() => bring(nowYear, 1 / 3)} testId="ht-flag" /></div>
        {geo.periods > 0 && <div className="ht-periods" ref={band} style={{ height: geo.periods }} data-testid="ht-periods"><PeriodBand w={w} h={geo.periods} start={start} end={end} low history chosen={periodSel} hand={bandHand} sig={`${evKey}|${s.fontsLoaded}`} /></div>}
        {away && <button className={`link tl-next${row.next ? '' : ' last'}`} style={{ top: geo.lane, height: 30 }} onClick={() => bring(away.ys, 1 / 4)} title="Go to these years" data-testid="ht-next"><span>{!row.next && <Icon name="left" size={12} />}{`${row.next ? 'next' : 'last'}: ${away.name}, ${cal.format(fromStore(away.e.start_day, away.e.start_ms), 'year')}`}{row.next && <Icon name="right" size={12} />}</span></button>}
        {!count && !boxes && <div className="tl-empty plan-away" style={{ top: geo.lane + 4 }} data-testid="ht-empty">No events yet: double-click here to add one at that date</div>}
        {boxes && <div className="on-map plan-away"><EventBoxes of={boxes.of} x={boxes.x} y={boxes.y} w={w} h={h} onDone={(_, press) => { pressed.current = press ?? -1; setBoxes(null); }} /></div>}
      </div>
      {geo.head < h && <RowsHead top={geo.head} width={names - 1} unit={unit} />}
      {wantRows && <div className="ht-rows plan-away" ref={list} style={{ top: geo.rows }} onScroll={(e) => { const to = e.currentTarget.scrollTop; if (Math.abs(to - scrolled) > 0.5) flushSync(() => setScroll(to)); }} data-testid="ht-rows">
        <div style={{ height: Math.max(tall, 1) }}>
          {land && <RowNames ids={shown} first={first} last={last} width={names} land={land} t={s.time} chosen={chosen} pinned={pinned.length} looks={looks} />}
          {(more > 0 || (every && !few)) && <button className="ht-more" style={{ top: shown.length * ROW, width: names - 1 }} onClick={() => setEvery(!every)} data-testid="ht-more">{every ? 'fewer' : `and ${more} more${byView ? ' in view' : ''}`}</button>}
        </div>
      </div>}
      {card && !moving && <ChangeCard {...card} />}
    </div>
  );
}
