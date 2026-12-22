import { countryChangeTimes, chosenCountry } from '../country-changes.ts';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore, useLive, store } from '../store.ts';
import {
  type Instant, type Calendar, toApproxYear, fromApproxYear, gregorian, formatYear, floorTo, instant, add, compare, fromStore, MS_PER_DAY, DEEP_BEFORE_YEAR, PRESENT_YEAR, formatYearsAgo,
} from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { listedHere } from '../events-here.ts';
import { branchLine, branchStart } from '../../temporal-engine/branches.ts';
import * as cmd from '../../domain/commands.ts';
import { GroupFilter, eventFilterSet, sortedGroups } from './EventGroups.tsx';
import { layoutTracks, barAt, snap, LANE, BAR, type TLEvent, type TLTrack, type TLBar } from '../timeline-layout.ts';
import { inkOn, mixWhite } from '../ink.ts';
import { planning, useSides } from '../plan/turn.ts';
import { PlanOnTimeline, usePlanRows } from '../plan/PlanOnTimeline.tsx';
import { fitPlans, timeDown, timeHover, timeLeaves, timelineThere, timeMenu, timeMove, timeStops, timeUp } from '../plan/time-hand.ts';
import { wheelOf, wheelPixels, zoomFactor, touchpadOn, spaceHeld, spaceUsed } from '../gestures.ts';
import { openMenu, eventMenu } from './ContextMenu.tsx';
import type { MenuItem } from '../store.ts';
import { nameMatches } from '../name-match.ts';
import { changesAt, changeTime, changeShown, describeEffect } from './ChangePanel.tsx';
import { isBaseEvent, baseEventOf, MAIN_BRANCH } from '../../world-model/schema.ts';
import { isGeologicalMap } from '../../world-model/world-settings.ts';
import { typeColor } from '../../domain/event-types.ts';
import { StoryLine, storyZoom, storyFoldAll, storyFit } from './StoryLine.tsx';
import { storyNow, storyIdOf, changeStory, styleOf, withForm } from '../story-state.ts';
import { holderOf } from '../shell/dock.ts';
import { storiesOf, withDirection, withWrap } from '../../domain/story.ts';
import { eventFacts } from '../../domain/event-table.ts';
import { defaultEnd } from '../../domain/event-types.ts';
import { uiFont } from '../ui-font.ts';
import { fitName, nameWidth } from '../label-width.ts';
import { Icon, Fold } from './Icon.tsx';

const RULER = 22;

type Unit = { years: number; kind: 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second' | 'ms'; step: number };

function chooseUnit(yearsPerPx: number): Unit {
  const minYears = yearsPerPx * 80;
  const yearSteps: number[] = [];
  for (let e = 12; e >= 0; e--) for (const m of [5, 2, 1]) yearSteps.push(m * 10 ** e);
  const fine: Unit[] = [
    { years: 1 / 12 * 6, kind: 'month', step: 6 }, { years: 1 / 12 * 3, kind: 'month', step: 3 }, { years: 1 / 12, kind: 'month', step: 1 },
    { years: 7 / 365.2425, kind: 'day', step: 7 }, { years: 1 / 365.2425, kind: 'day', step: 1 },
    { years: 6 / 8765.82, kind: 'hour', step: 6 }, { years: 1 / 8765.82, kind: 'hour', step: 1 },
    { years: 10 / 525949, kind: 'minute', step: 10 }, { years: 1 / 525949, kind: 'minute', step: 1 },
    { years: 10 / 31556952, kind: 'second', step: 10 }, { years: 1 / 31556952, kind: 'second', step: 1 },
    { years: 0.1 / 31556952, kind: 'ms', step: 100 }, { years: 0.01 / 31556952, kind: 'ms', step: 10 }, { years: 0.001 / 31556952, kind: 'ms', step: 1 },
  ];
  let best: Unit = { years: yearSteps[0], kind: 'year', step: yearSteps[0] };
  for (const y of yearSteps) if (y >= minYears) best = { years: y, kind: 'year', step: y };
  if (best.step === 1 && minYears < 1) for (const f of fine) if (f.years >= minYears) best = f;
  return best;
}

/** A calendar's average year, in Gregorian years (its ticks are spaced by its own years). */
const yearShare = new WeakMap<Calendar, number>();
function yearsPerYear(cal: Calendar): number {
  let v = yearShare.get(cal);
  if (v === undefined) {
    let days = 0;
    for (let y = 1; y <= 400; y++) for (let m = 1; m <= cal.monthsIn(y); m++) days += cal.daysIn(y, m);
    v = (days / 400 / 365.2425) * (cal.hoursPerDay / 24);
    yearShare.set(cal, v);
  }
  return v;
}

/** Ticks along the timeline in a calendar of one's own (D149): its years, its months, its days. */
function ownTicks(start: number, end: number, u: Unit, cal: Calendar): Array<{ t: number; label: string }> {
  const out: Array<{ t: number; label: string }> = [];
  const s0 = fromApproxYear(start);
  if (u.kind === 'year') {
    const step = Math.max(1, Math.round(u.step / yearsPerYear(cal)));
    const y0 = cal.toCivil(s0).year;
    for (let y = Math.ceil(y0 / step) * step; out.length < 400; y += step) {
      const ty = toApproxYear(cal.fromCivil({ year: y }));
      if (ty > end) break;
      if (ty >= start) out.push({ t: ty, label: cal.yearLabel(y) });
    }
    return out;
  }
  if (u.kind === 'month') {
    // (Counted from each year's first month, which always has a tick, with the year.)
    const c = cal.toCivil(s0);
    let y = c.year, m = 1, n = 0;
    for (let i = 0; i < 800 && out.length < 400; i++) {
      if (cal.daysIn(y, m) > 0) {
        const t = cal.fromCivil({ year: y, month: m });
        const ty = toApproxYear(t);
        if (ty > end) break;
        const firstMonth = m === 1 || (m === 2 && cal.daysIn(y, 1) === 0);
        if (ty >= start && n % u.step === 0) out.push({ t: ty, label: firstMonth ? cal.yearLabel(y) : cal.monthName(y, m, true) });
        n++;
      }
      m++;
      if (m > cal.monthsIn(y)) { m = 1; y++; n = 0; }
    }
    return out;
  }
  const base = floorTo(s0, u.kind === 'ms' ? 'second' : u.kind, 1, cal);
  for (let i = 0; i < 2000 && out.length <= 300; i++) {
    const t = u.kind === 'day' ? cal.addDays(base, i * u.step) : add(base, 0, i * u.step * (u.kind === 'hour' ? 3_600_000 : u.kind === 'minute' ? 60_000 : u.kind === 'second' ? 1000 : 1));
    const ty = toApproxYear(t);
    if (ty > end) break;
    if (ty < start) continue;
    const c = cal.toCivil(t);
    const label = u.kind === 'day' ? `${c.day} ${cal.monthName(c.year, c.month, true)}${c.day === 1 && c.month === 1 ? ' ' + cal.yearLabel(c.year) : ''}`
      : u.kind === 'ms' ? `${String(c.second).padStart(2, '0')}.${String(c.millisecond).padStart(3, '0')}`
      : `${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}${u.kind === 'second' ? ':' + String(c.second).padStart(2, '0') : ''}`;
    out.push({ t: ty, label });
  }
  return out;
}

function ticks(start: number, end: number, u: Unit, cal: Calendar = gregorian): Array<{ t: number; label: string }> {
  if (cal !== gregorian) return ownTicks(start, end, u, cal);
  const out: Array<{ t: number; label: string }> = [];
  if (u.kind === 'year') {
    for (let y = Math.ceil(start / u.step) * u.step; y <= end && out.length < 400; y += u.step) {
      let yr = Math.round(y);
      // (Deep time, D134: ticks at round numbers of years ago, as they are written.)
      if (yr < DEEP_BEFORE_YEAR && u.step >= 1000) yr = PRESENT_YEAR - Math.round((PRESENT_YEAR - yr) / u.step) * u.step;
      // (D524, timeline-112) Far-future years named as years: '1,000,000' alone reads as a count.
      out.push({ t: toApproxYear(gregorian.fromCivil({ year: yr })), label: yr >= 100_000 ? `year ${formatYear(yr)}` : formatYear(yr), yr } as { t: number; label: string });
    }
    // (words-63) A ruler reaching into deep time writes every past year as how long ago, not '1 BCE' beside
    // '1 million years ago'; later years as years ('year 1,000,000').
    const yrs = out as Array<{ t: number; label: string; yr?: number }>;
    if (yrs.some((x) => (x.yr ?? 0) < DEEP_BEFORE_YEAR)) {
      for (const x of yrs) {
        if (x.yr === undefined) continue;
        if (x.yr <= PRESENT_YEAR) x.label = x.yr === PRESENT_YEAR ? 'today' : formatYearsAgo(PRESENT_YEAR - x.yr);
        else if (!x.label.startsWith('year')) x.label = `year ${x.label}`;
      }
    }
    return out;
  }
  let t: Instant;
  const s0 = fromApproxYear(start);
  if (u.kind === 'month') {
    const c = gregorian.toCivil(s0);
    let y = c.year, m = Math.floor((c.month - 1) / u.step) * u.step + 1;
    for (let i = 0; i < 400; i++) {
      t = gregorian.fromCivil({ year: y, month: m });
      const ty = toApproxYear(t);
      if (ty > end) break;
      if (ty >= start) out.push({ t: ty, label: m === 1 ? formatYear(y) : gregorian.format(t, 'month') });
      m += u.step;
      while (m > 12) { m -= 12; y++; }
    }
    return out;
  }
  const unitMs = u.kind === 'day' ? MS_PER_DAY : u.kind === 'hour' ? 3_600_000 : u.kind === 'minute' ? 60_000 : u.kind === 'second' ? 1000 : 1;
  const stepMs = unitMs * u.step;
  const base = floorTo(s0, u.kind === 'ms' ? 'second' : u.kind);
  for (let i = 0; i < 2000; i++) {
    t = add(base, 0, i * stepMs);
    const ty = toApproxYear(t);
    if (ty > end) break;
    if (ty < start) continue;
    const c = gregorian.toCivil(t);
    const label = u.kind === 'day' ? `${c.day} ${gregorian.format(t, 'month').split(' ')[0].slice(0, 3)}${c.day === 1 && c.month === 1 ? ' ' + formatYear(c.year) : ''}`
      : u.kind === 'ms' ? `${String(c.second).padStart(2, '0')}.${String(c.millisecond).padStart(3, '0')}`
      : `${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}${u.kind === 'second' ? ':' + String(c.second).padStart(2, '0') : ''}`;
    out.push({ t: ty, label });
    if (out.length > 300) break;
  }
  return out;
}

/** (D518) Where the tracks were scrolled, by page. */
const tracksScrolled = new Map<string, number>();
const HEADS = 150, OTHER_FOLDED = 24;
/** The strip of every change (D376): its lanes of labelled marks, and a row for where branches split off. */
const CH_LANE = 16, CH_LANES = 3, CH_TOP = 3, BRANCH_ROW = 18, OTHER_OPEN = CH_TOP + CH_LANES * CH_LANE + BRANCH_ROW;

/** A change on the strip of changes (D376): where it lies, its lane (-1: no room, a tick only) and its label. */
export interface ChangeMark { id: string; x: number; x1: number; lane: number; label: string }

/** What a change is, shortly, for its mark (D376): its event's name (or "Without an event"), then what it does. */
function changeLabel(world: NonNullable<typeof store.world>, f: { id: string; event_id: string; kind: string }): string {
  const ev = world.get('event', f.event_id), row = world.get('effect', f.id)!;
  const owner = !ev ? 'Without an event' : isBaseEvent(f.event_id) ? (row.at_day === null ? 'The starting map' : 'Without an event') : ev.name;
  let what = '';
  try { what = describeEffect(store, row); } catch { what = f.kind; }
  what = what.replace(/ \(at [^)]*\)$/, '').replace(/^: /, '');
  // (A shape: the name of what takes it, without its event's name again, D376.)
  if (f.kind === 'shape') {
    const i = (() => { try { return JSON.parse(row.intent) as { feature?: string; off?: boolean }; } catch { return {}; } })();
    const ft = i.feature ? world.get('feature', i.feature) : undefined;
    if (ft) {
      const stem = owner.replace(/ \(.*\)$/, '');
      what = `${ft.name.startsWith(`${stem}: `) ? ft.name.slice(stem.length + 2) : ft.name}${i.off ? ' ends' : ''}`;
    }
  }
  // (D524, timeline-107) A change of no event named by itself; places not as coordinates ("is at 45.44°N, 12.32°E": "moves").
  what = what.replace(/ is at -?[\d.]+°[NS],? -?[\d.]+°[EW]$/, ' moves').replace(/ at -?[\d.]+°[NS],? -?[\d.]+°[EW]/, '');
  const label = owner === 'Without an event' ? (what || f.kind) : `${owner} · ${what || f.kind}`;
  return label.length > 70 ? `${label.slice(0, 68)}…` : label;
}
// (D503, comfort-3) 12 pixels, as the track names beside them.
/** (D503, comfort-14) Diagonal stripes of a colour, for an inactive alternative's bar (clipped by the caller). */
function stripes(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string): void {
  ctx.strokeStyle = colour; ctx.globalAlpha *= 0.55; ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let sx = x - h; sx < x + w; sx += 7) { ctx.moveTo(sx, y + h); ctx.lineTo(sx + h, y); }
  ctx.stroke();
}
const FONT = uiFont();

/** An event's dates in years, as dragged (D245). */
interface Span { id: string; ys: number; ye: number | null }
/** From the first start to the last end (or start) of some events, in years. */
function spanOf(list: Array<{ ys: number; ye: number | null }>): { a: number; b: number } | null {
  if (!list.length) return null;
  return { a: Math.min(...list.map((x) => x.ys)), b: Math.max(...list.map((x) => x.ye ?? x.ys)) };
}
/** An event's dates in years, as stored (null: no such event). */
function yearsOf(id: string): { ys: number; ye: number | null } | null {
  const e = store.world?.get('event', id);
  if (!e) return null;
  return { ys: toApproxYear(fromStore(e.start_day, e.start_ms)), ye: e.end_day !== null ? toApproxYear(fromStore(e.end_day, e.end_ms ?? 0)) : null };
}
/** An event's dates as stored. */
function datesOf(id: string): { start: Instant; end: Instant | null } | null {
  const e = store.world?.get('event', id);
  return e ? { start: fromStore(e.start_day, e.start_ms), end: e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : null } : null;
}
const spans = (ids: string[]): Span[] => ids.map((id) => { const y = yearsOf(id); return y ? { id, ...y } : null; }).filter((x): x is Span => !!x);

/** What the timeline shows, worked out once for each state of it. */
interface Laid {
  tracks: TLTrack[];
  height: number;
  /** A track's name, colour and how many events it has in all. */
  info: Map<string, { name: string; color: string; total: number }>;
  /** Where things snap to, in years, in order. */
  snaps: number[];
}

/**
 * The timeline (D201). Events come first: every group of events has a track of its own, with a head at the
 * left that folds it to a thin line; the tracks scroll when they are taller than their room. Under them, a
 * strip for everything else (the dates of changes, where branches split off), folded to a line until wanted.
 * Above, play, the date viewed, a find box, snapping and zoom.
 */
/**
 * (D607, timeline-136) The tracks or the story line made the one in use (its tab brought forward): on the Timeline page
 * the design panel beside follows, as the switch inside the Timeline tab did (D519).
 */
function chooseView(v: 'tracks' | 'story'): void {
  store.set({ timelineView: v });
  if (store.pageNow() !== 'timeline') return;
  if (v === 'story') store.openPanel('story-design');
  else { const g = holderOf(store.dockNow(), 'story-design'); if (g && g.active === 'story-design') store.openPanel('properties'); }
}

/**
 * `view`: (D607, timeline-136) the Timeline tab's tracks, or the Story line tab's line; unset (the star map's bar): as
 * the store says.
 */
export function Timeline({ head, view }: { head?: React.ReactNode; view?: 'tracks' | 'story' }) {
  const s = useLive();
  const ref = useRef<HTMLCanvasElement | null>(null);
  const wrap = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(800);
  const [h, setH] = useState(150);
  // (D518, journeys-15) The tracks come back where they were scrolled after a visit to another page.
  const scrollKey = `tl:${store.pageNow()}`;
  const [scroll, setScrollNow] = useState(() => tracksScrolled.get(scrollKey) ?? 0);
  const setScroll: typeof setScrollNow = (v) => setScrollNow((old) => { const n = typeof v === 'function' ? v(old) : v; tracksScrolled.set(scrollKey, n); return n; });
  /** Events being dragged (one, those chosen with it, those after them, D245): where they would be, in years. */
  const [preview, setPreview] = useState<null | { key: string; at: Map<string, { ys: number; ye: number | null }> }>(null);
  /** A box being drawn over empty time to choose the events (or changes) it touches (D245, D376), in pixels. */
  const [box, setBox] = useState<null | { x0: number; y0: number; x1: number; y1: number }>(null);
  /** The track an event is dragged onto (another group's), and a track's head being dragged to another place. */
  const [dropTrack, setDropTrack] = useState<string | null>(null);
  const [headDrag, setHeadDrag] = useState<null | { id: string; y0: number; dy: number; moved: boolean }>(null);
  const justDragged = useRef(false);
  type Drag = { kind: 'scrub' } | { kind: 'plan' } | { kind: 'pan'; x: number; y: number; start: number; end: number; scroll: number; menu?: boolean }
    | { kind: 'bar'; id: string; mode: 'move' | 'start' | 'end'; x: number; y: number; ys: number; ye: number | null; moved: boolean; track: string; across: boolean; group: Span[]; after: Span[] }
    | { kind: 'box'; x0: number; y0: number; base: string[]; of: 'event' | 'change' }
    | { kind: 'stretch'; side: 'start' | 'end'; x: number; a: number; b: number; to: number; items: Span[]; after: Span[]; moved: boolean };
  const drag = useRef<Drag | null>(null);
  /** (D521) Where the arrow of a playhead out of view is drawn on the ruler. */
  const playheadOut = useRef<{ x0: number; x1: number } | null>(null);
  /** When a click on a block of events last zoomed in (the second click of a double-click then does nothing more). */
  const blockZoomed = useRef(0);

  useEffect(() => {
    const el = wrap.current!;
    // (Hidden behind the story line, D378: its size as it was.)
    const ro = new ResizeObserver(() => { if (el.clientWidth) { setW(el.clientWidth); setH(el.clientHeight); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { start, end } = s.timeline;
  const xOf = (y: number) => ((y - start) / (end - start)) * w;
  const yearAt = (x: number) => start + (x / w) * (end - start);
  const world = s.world!;
  const story = (view ?? s.timelineView) === 'story';
  // ((D607) Two tabs now: the one shown last, or clicked in, is the one the keys and the hints follow.)
  useEffect(() => { if (view && store.timelineView !== view) chooseView(view); }, []);
  const page = s.pageNow(), studio = page === 'timeline';
  // (The strip of changes is open unless folded, D376; D518, timeline-23: in the Timeline studio folded until opened.)
  // (Where the timeline is short, as under the map, folded to a line of ticks: the events keep their room.)
  // (D524, timeline-108) The strip's Branches row only once an alternative timeline exists.
  // (D575, timeline-48) Or hidden from the bar's ☰.
  const hasBranches = world.all('branch').length > 0 && s.timelineBranchRow, stripOpen = OTHER_OPEN - (hasBranches ? 0 : BRANCH_ROW);
  const roomy = h >= RULER + stripOpen + 60;
  const otherOpen = roomy && (studio ? s.collapsed.includes('tl:changes-open') : !s.collapsed.includes('tl:changes-shut'));
  const toggleOther = () => store.toggleCollapsed(studio ? 'tl:changes-open' : 'tl:changes-shut');
  /** (D575, timeline-51) The Groups tab in front beside the timeline (its show-and-hide list is there). */
  const groupsInFront = (() => { const g = holderOf(s.dockNow(), 'groups'); return !!g && g.active === 'groups' && !(('folded' in g) && g.folded); })();
  /** (D518, timeline-19) A new event being named where empty time was double-clicked. */
  const [naming, setNaming] = useState<null | { x: number; y: number; t: Instant; end?: Instant; group: string | null }>(null);
  /** (D518, shell-3, timeline-83) The country whose events light up: clicked on the small map, or chosen. */
  const litWho = s.timelineLit ?? (s.selection?.kind === 'entity' ? s.selection.id : null);
  const lit = useMemo(() => {
    if (!litWho) return null;
    const out = new Set<string>();
    for (const [id, f] of eventFacts(world)) if (f.involves.includes(litWho)) out.add(id);
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [litWho, world.serial, world.tableRevision('effect')]);
  const otherH = otherOpen ? stripOpen : OTHER_FOLDED;
  const tracksH = Math.max(0, h - RULER - otherH);
  const find = s.timelineFind.trim();
  // (D522, scale-12) Found events alone: the others leave the tracks, so the matches get the rows and show their names.
  const [findOnly, setFindOnly] = useState(false);
  /** (D524) Whether the press on a track's name began on its arrow (the click's target is the name once captured). */
  const onTwisty = useRef(false);
  const onlyFound = findOnly && !!find;
  const [headsW, setHeadsW] = useState(() => { try { const n = Number(localStorage.getItem('mapmaker.timeline.heads')); return n >= 90 && n <= 420 ? n : HEADS; } catch { return HEADS; } });
  const headsNow = useRef(headsW);
  headsNow.current = headsW;
  // (D520, timeline-55) The events found, in order of time: Enter goes to the next, and how many is said.
  const [foundAt, setFoundAt] = useState(-1);
  const found = useMemo(() => (find ? world.all('event').filter((e) => listedHere(e) && cmd.eventShown(world, e.id, eventFilterSet()) && nameMatches(e.name, find)).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms).map((e) => e.id) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [find, world.serial, world.tableRevision('event'), s.eventFilter]);

  const layKey = [world.serial, world.tableRevision('event'), world.tableRevision('event_group'), world.tableRevision('meta'), world.tableRevision('event_group_member'), world.tableRevision('branch'), s.branch, s.spaceId,
    (s.eventFilter ?? ['*']).join(','), s.collapsed.filter((k) => k.startsWith('tl:')).join(','), start, end, w, h, preview?.key ?? '', s.engine?.revision ?? 0, onlyFound ? find : ''].join('|');
  const lay = useMemo((): Laid => {
    const filter = eventFilterSet();
    const groups = sortedGroups(world), order = new Map(groups.map((g, i) => [g.id, i]));
    const info: Laid['info'] = new Map();
    const evs: TLEvent[] = [], snaps: number[] = [];
    const flat = cmd.groupsApart(world);
    for (const e of world.all('event')) {
      if (!listedHere(e) || !cmd.eventShown(world, e.id, filter)) continue;
      if (onlyFound && !nameMatches(e.name, find)) continue;
      // (D521, timeline-60, -61) An event lies on the track of each of its groups shown (before, the first alone,
      // also when hidden), so a track and the Groups tab count alike.
      const gs = cmd.groupsOfEvent(world, e.id).filter((g) => order.has(g) && (!filter || filter.has(g))).sort((x, y) => order.get(x)! - order.get(y)!);
      const tracks = gs.length ? gs : [cmd.UNGROUPED];
      for (const track of tracks) { const t = info.get(track); if (t) t.total++; else { const g = groups.find((x) => x.id === track); info.set(track, { name: g?.name ?? 'Events', color: g?.color ?? '#4f7ca8', total: 1 }); } }
      const moved = preview?.at.get(e.id) ?? null;
      const ys = moved ? moved.ys : toApproxYear(fromStore(e.start_day, e.start_ms));
      const ye = moved ? moved.ye ?? ys : e.end_day !== null ? toApproxYear(fromStore(e.end_day, e.end_ms ?? 0)) : ys;
      if (!moved) { snaps.push(ys); if (ye !== ys) snaps.push(ye); }
      const x0 = xOf(ys), x1 = Math.max(xOf(ye), x0 + 8);
      if (x1 < -300 || x0 > w + 300) continue;
      for (const track of tracks) evs.push({ id: e.id, x0, x1, labelW: nameWidth(e.variant_group && !e.variant_active ? `${e.name} (inactive variant)` : e.name), track, span: [x0, xOf(ye)], apart: flat.has(track) || cmd.eventApart(e.presentation) });
    }
    // (D521, timeline-59) A group shown has its track from the start, empty, to drag events into or double-click in.
    for (const g of groups) if (!info.has(g.id) && (!filter || filter.has(g.id))) info.set(g.id, { name: g.name, color: g.color, total: 0 });
    for (const t of s.changeTimes()) snaps.push(toApproxYear(t));
    snaps.sort((x, y) => x - y);
    // The groups in their order, then the events in no group ("Other events" beside groups, "Events" alone).
    const ids = [...groups.map((g) => g.id).filter((id) => info.has(id)), ...(info.has(cmd.UNGROUPED) ? [cmd.UNGROUPED] : [])];
    if (info.has(cmd.UNGROUPED) && ids.length > 1) info.get(cmd.UNGROUPED)!.name = 'Other events';
    // (D518, scale-5) The room under the tracks, for crowded ones to take more lanes.
    const laid = layoutTracks(evs, ids.map((id) => ({ id, folded: s.collapsed.includes(`tl:${id}`) })), 0, Math.max(0, h - RULER - (roomy && (studio ? s.collapsed.includes('tl:changes-open') : !s.collapsed.includes('tl:changes-shut')) ? stripOpen : OTHER_FOLDED)));
    return { ...laid, info, snaps };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layKey]);
  /**
   * Every change of the timeline viewed (D376): those of its events, those made without one (at a date of their own)
   * and the starting map's; a border shift's steps stand for their change. Laid in lanes where their
   * labels do not overlap; where there is no room, a tick.
   */
  const marksKey = [world.serial, world.tableRevision('effect'), world.tableRevision('event'), world.tableRevision('entity'), s.branch, start, end, w, s.engine?.revision ?? 0].join('|');
  const marks = useMemo((): Array<ChangeMark & { count: number }> => {
    const bases = new Set([MAIN_BRANCH, ...branchLine(world, s.branch)].map(baseEventOf));
    const seen = new Set<string>(), all: Array<{ id: string; x: number }> = [];
    for (const f0 of world.all('effect')) {
      const f = changeShown(world, f0);
      if (seen.has(f.id)) continue;
      seen.add(f.id);
      if (isBaseEvent(f.event_id)) { if (!bases.has(f.event_id)) continue; }
      else { const ev = world.get('event', f.event_id); if (!ev || !listedHere(ev)) continue; }
      const t = changeTime(world, f);
      if (t) all.push({ id: f.id, x: xOf(toApproxYear(t)) });
    }
    all.sort((a, b) => a.x - b.x);
    const ends: number[] = Array(CH_LANES).fill(-Infinity), out: Array<ChangeMark & { count: number }> = [];
    for (const m of all) {
      if (m.x < -400 || m.x > w + 4) { out.push({ ...m, x1: m.x, lane: -1, label: '', count: all.length }); continue; }
      const f = world.get('effect', m.id)!;
      const label = changeLabel(world, f), x1 = m.x + Math.min(nameWidth(label), 240) + 12;
      const lane = ends.findIndex((e) => e <= m.x - 2);
      if (lane >= 0) ends[lane] = x1;
      out.push({ ...m, x1: lane >= 0 ? x1 : m.x, lane, label, count: all.length });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marksKey]);
  const chosenChanges = s.chosen('change'), chosenChangeSet = new Set(chosenChanges);
  if (!story) store.timelineChanges = marks;
  // (D669) In Plan the planned events have the room under the tracks, and rows at its foot where the tracks fill it.
  const { on: plan } = useSides();
  const { frame: planned, least } = usePlanRows({ w, start, end, ruler: RULER, room: tracksH, tall: lay.height, scroll });
  const maxScroll = Math.max(0, lay.height - tracksH + (plan ? least : 0));
  const scrolled = Math.min(scroll, maxScroll);
  /** The tracks' own room, and whether they are cut off at its foot. */
  const shownH = plan ? planned.top - RULER : tracksH, cut = plan && lay.height - scrolled > shownH + 0.5;
  useEffect(() => (story ? undefined : timelineThere()), [story]);

  // (Where the bars lie, for whoever asks from outside: the tests, and lists that scroll the timeline to an event.)
  const chosenIds = s.chosen('event'), chosenSet = new Set(chosenIds);
  const problemEvs = s.problemEvents();
  const span = chosenIds.length > 1 ? spanOf(chosenIds.map((id) => preview?.at.get(id) ?? yearsOf(id)).filter((x): x is { ys: number; ye: number | null } => !!x)) : null;
  if (!story) store.timelineLaid = { tracks: lay.tracks, top: RULER - scrolled, span: span ? [xOf(span.a), xOf(span.b)] : null };

  // (D518, journeys-13) The timeline follows what is in hand: on arrival, or when the date jumps from elsewhere (Search,
  // 'Go to start', a list), its years slide to bring the red line into view; a newly chosen event is brought into view
  // too, years and tracks. (Only when out of view: a timeline the user has set where they like is left alone.)
  const nowYear = toApproxYear(s.time), oneChosen = chosenIds.length === 1 ? chosenIds[0] : null;
  useEffect(() => {
    if (drag.current || story) return;
    const { start: a, end: b } = store.timeline, len = b - a;
    if (nowYear < a || nowYear > b) store.set({ timeline: { start: nowYear - len / 3, end: nowYear + (2 * len) / 3 } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowYear]);
  useEffect(() => {
    if (!oneChosen || drag.current || story) return;
    const ys = yearsOf(oneChosen);
    if (ys) {
      const { start: a, end: b } = store.timeline, len = b - a, ye = ys.ye ?? ys.ys;
      if (ye < a || ys.ys > b) store.set({ timeline: { start: ys.ys - len / 4, end: ys.ys + (3 * len) / 4 } });
    }
    const holds = (bs: TLBar[] | undefined): boolean => !!bs?.some((x) => x.ids.includes(oneChosen) || holds(x.kids));
    for (const t of lay.tracks) {
      const bar = t.bars.find((x) => x.ids.includes(oneChosen) || holds(x.kids));
      if (!bar) continue;
      const y = t.y + bar.lane * LANE;
      if (y < scrolled || y + LANE > scrolled + tracksH) setScroll(Math.max(0, Math.min(maxScroll, y - tracksH / 3)));
      break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oneChosen]);

  /** Everything but the playhead, kept as a picture until something it shows changes (dragging through time redraws the playhead only). */
  const still = useRef<{ key: string; canvas: OffscreenCanvas } | null>(null);

  useLayoutEffect(() => {
    const c = ref.current;
    if (!c || !s.world) return;
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const key = [layKey, world.tableRevision('event_type'), world.tableRevision('map_space'), h, scrolled, cut ? shownH : '', otherOpen, find, s.selection?.kind === 'event' || s.selection?.kind === 'change' ? s.selection.id : '', chosenIds.join(','), chosenChanges.join(','), marksKey, world.tableRevision('effect'), s.recordEventId ?? '', litWho ?? '', s.timelineBarsBy, hasBranches].join('|');
    if (!still.current || still.current.key !== key) {
      const canvas = still.current && still.current.canvas.width === W && still.current.canvas.height === H ? still.current.canvas : new OffscreenCanvas(W, H);
      const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#191919';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#252525';
      ctx.fillRect(0, 0, w, RULER);
      const u = chooseUnit((end - start) / w);
      ctx.font = FONT;
      ctx.textBaseline = 'middle';
      // (D505, mapstudio-91) Long labels (deep time, a calendar's own eras) are written only where they do not run
      // into the one before: every second, fourth… tick keeps its name, the others only their mark.
      const tks = ticks(start, end, u, calendarNow());
      const widest = tks.reduce((m, tk) => Math.max(m, ctx.measureText(tk.label).width), 0);
      const gap = tks.length > 1 ? Math.abs(xOf(tks[1].t) - xOf(tks[0].t)) : Infinity;
      const tStep = tks.length > 1 ? (tks[tks.length - 1].t - tks[0].t) / (tks.length - 1) || 1 : 1;
      let every = 1;
      while (every < 64 && gap * every < widest + 14) every *= 2;
      tks.forEach((tk) => {
        const x = xOf(tk.t);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.beginPath(); ctx.moveTo(x + 0.5, RULER); ctx.lineTo(x + 0.5, h); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        // (Counted from the year 0, not from the screen's edge, so the names do not hop as the years move by.)
        const named = every === 1 || Math.round(tk.t / tStep) % every === 0;
        ctx.beginPath(); ctx.moveTo(x + 0.5, RULER - (named ? 7 : 4)); ctx.lineTo(x + 0.5, RULER); ctx.stroke();
        ctx.fillStyle = '#b0b0b0';
        if (named) ctx.fillText(tk.label, x + 4, 10);
      });
      // (D503, timeline-24) The chosen events' dates: a faint band down the ruler and every track.
      ctx.fillStyle = 'rgba(255,209,102,0.09)';
      for (const id of chosenIds.slice(0, 50)) {
        const yy = preview?.at.get(id) ?? yearsOf(id);
        if (!yy) continue;
        const x0 = xOf(yy.ys), x1 = yy.ye !== null ? xOf(yy.ye) : x0;
        if (x1 < -2 || x0 > w + 2) continue;
        ctx.fillRect(Math.min(x0, x1 - 1), 0, Math.max(3, x1 - x0), h - otherH);
      }
      // The events, track by track, in the room between the ruler and the strip below.
      ctx.save();
      ctx.beginPath(); ctx.rect(0, RULER, w, cut ? shownH : tracksH); ctx.clip();
      ctx.translate(0, RULER - scrolled);
      const groupColor = new Map(world.all('event_group').map((g) => [g.id, g.color]));
      const byGroup = s.timelineBarsBy === 'group';
      // (Planned events, D243: nothing drawn into them yet, drawn as a dashed outline.)
      const drawn = eventFacts(world);
      lay.tracks.forEach((t, i) => {
        if (t.y + t.height < scrolled || t.y > scrolled + tracksH) return;
        const color = lay.info.get(t.id)?.color ?? '#4f7ca8';
        if (i % 2) { ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fillRect(0, t.y, w, t.height); }
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(0, t.y + t.height - 1, w, 1);
        if (t.folded) {
          // Folded: only where its events lie.
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.85;
          for (const x of t.marks) if (x > -4 && x < w + 4) ctx.fillRect(x, t.y + 3, 3, t.height - 6);
          ctx.globalAlpha = 1;
          return;
        }
        for (const b of t.bars) {
          if (b.hit1 < -4 || b.x0 > w + 4) continue;
          const y = t.y + 3 + b.lane * LANE;
          if (b.ids.length > 1) {
            // Events run together: a block that says how many.
            const hits = find ? b.ids.filter((id) => nameMatches(world.get('event', id)?.name ?? '', find)).length : b.ids.length;
            ctx.globalAlpha = find && !hits ? 0.25 : 1;
            ctx.fillStyle = '#404040';
            ctx.beginPath(); ctx.roundRect(b.x0, y, b.x1 - b.x0, BAR, 3); ctx.fill();
            ctx.fillStyle = color;
            ctx.fillRect(b.x0, y, b.x1 - b.x0, 3);
            const label = find && hits ? `${hits} of ${b.ids.length} events` : `${b.ids.length} events`;
            ctx.fillStyle = '#e6e6e6';
            if (b.x1 - b.x0 > nameWidth(label) + 8) ctx.fillText(label, Math.max(b.x0, 0) + 4, y + BAR / 2 + 1);
            else if (b.x1 - b.x0 > nameWidth(String(b.ids.length)) + 6) ctx.fillText(String(b.ids.length), b.x0 + 3, y + BAR / 2 + 1);
            ctx.globalAlpha = 1;
            continue;
          }
          const e = world.get('event', b.ids[0]);
          if (!e) continue;
          const inactive = !!e.variant_group && !e.variant_active;
          const selected = chosenSet.has(e.id);
          ctx.globalAlpha = (find && !nameMatches(e.name, find)) || (lit && !lit.has(e.id)) ? 0.25 : 1;
          // (D499, journeys-9) The event recorded into has a red edge, not a red fill: chosen, it still turns yellow.
          // (D575, timeline-110) Or in the colour of its group's track, chosen in the bar's ☰.
          const colour = selected ? '#ffd166' : byGroup && t.id !== cmd.UNGROUPED ? color : typeColor(world, e.type_id) ?? '#4f7ca8';
          const planned = !drawn.has(e.id);
          if (inactive) {
            // (D503, comfort-14) An inactive alternative: a striped bar, its name at full strength.
            ctx.fillStyle = '#242424';
            ctx.beginPath(); ctx.roundRect(b.x0, y, b.x1 - b.x0, BAR, 3); ctx.fill();
            ctx.save(); ctx.clip(); stripes(ctx, b.x0, y, b.x1 - b.x0, BAR, colour); ctx.restore();
          } else if (planned) {
            ctx.fillStyle = 'rgba(14,14,14,0.7)';
            ctx.beginPath(); ctx.roundRect(b.x0, y, b.x1 - b.x0, BAR, 3); ctx.fill();
            ctx.save(); ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5; ctx.strokeStyle = colour;
            ctx.beginPath(); ctx.roundRect(b.x0 + 0.75, y + 0.75, Math.max(1, b.x1 - b.x0 - 1.5), BAR - 1.5, 3); ctx.stroke(); ctx.restore();
          } else {
            ctx.fillStyle = colour;
            ctx.beginPath(); ctx.roundRect(b.x0, y, b.x1 - b.x0, BAR, 3); ctx.fill();
          }
          if (s.recordEventId === e.id) {
            ctx.save(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff5a6e';
            ctx.beginPath(); ctx.roundRect(b.x0 - 1, y - 1, b.x1 - b.x0 + 2, BAR + 2, 4); ctx.stroke(); ctx.restore();
          } else if (selected) {
            // (D503, timeline-24) Chosen: a bright outline, as strong on a one-day or planned event as on a long one.
            ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff';
            ctx.beginPath(); ctx.roundRect(b.x0 - 1.5, y - 1.5, Math.max(3, b.x1 - b.x0 + 3), BAR + 3, 4); ctx.stroke(); ctx.restore();
            // (D576, timeline-66) A chosen one-day event: a small handle at its right, to drag out a length.
            if (e.end_day === null) { ctx.save(); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(b.x1 + 2, y + 2); ctx.lineTo(b.x1 + 8, y + BAR / 2); ctx.lineTo(b.x1 + 2, y + BAR - 2); ctx.fill(); ctx.restore(); }
          } else if (lit?.has(e.id)) {
            // (D518) An event of the country lit: a blue outline.
            ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = '#5fd3ff';
            ctx.beginPath(); ctx.roundRect(b.x0 - 1.5, y - 1.5, Math.max(3, b.x1 - b.x0 + 3), BAR + 3, 4); ctx.stroke(); ctx.restore();
          }
          // (D580, feedback-21) A History Health problem: a small round mark at the bar's start.
          if (problemEvs.has(e.id)) { ctx.save(); ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(b.x0, y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1a1a1a'; ctx.fillRect(b.x0 - 0.75, y - 3, 1.5, 3.6); ctx.fillRect(b.x0 - 0.75, y + 1.4, 1.5, 1.4); ctx.restore(); }
          // The colours of its other groups, as stripes along the bar's top edge.
          const gs = cmd.groupsOfEvent(world, e.id).filter((g) => g !== t.id);
          gs.forEach((g, k) => { ctx.fillStyle = groupColor.get(g) ?? '#888'; const gw = (b.x1 - b.x0) / gs.length; ctx.fillRect(b.x0 + k * gw, y, gw, 3); });
          if (b.label) {
            // (Inside at its start where there is room before the first event within it; else after it.)
            // (D503, comfort-11) The event recorded into: a ● before its name, not its red edge alone.
            const label = `${s.recordEventId === e.id ? '● ' : ''}${inactive ? `${e.name} (inactive variant)` : e.name}`, tw = nameWidth(label);
            const inside = (b.kids?.[0]?.x0 ?? b.x1) - b.x0 > tw + 8;
            // (D503, comfort-4) Inside a bar: dark or light letters by how bright the bar is.
            ctx.fillStyle = planned || inactive ? (selected ? '#ffd166' : '#f0f0f0') : inside ? inkOn(colour) : '#e6e6e6';
            // (D576, timeline-63) Never cut mid-letter at the right edge: shortened with "…" to the room left.
            const lx = inside ? Math.max(b.x0, 0) + 4 : b.x1 + (selected && e.end_day === null ? 11 : 4);
            ctx.fillText(fitName(label, w - lx - 3), lx, y + BAR / 2 + 1);
          }
          // The events inside it (D211): narrower bars within it, in their own colours, named where they fit.
          for (const k of b.kids ?? []) {
            const ke = world.get('event', k.ids[0]);
            if (!ke || k.x1 < -2 || k.x0 > w + 2) continue;
            const kSel = chosenSet.has(ke.id);
            const kOff = !!ke.variant_group && !ke.variant_active;
            ctx.globalAlpha = (find && !nameMatches(ke.name, find)) || (lit && !lit.has(ke.id)) ? 0.25 : 1;
            ctx.fillStyle = 'rgba(14,14,14,0.55)';
            ctx.fillRect(k.x0, y + 3, k.x1 - k.x0, BAR - 5);
            const kColour = kSel ? '#ffd166' : byGroup && t.id !== cmd.UNGROUPED ? color : typeColor(world, ke.type_id) ?? '#7aa0c8';
            const kPlanned = !drawn.has(ke.id);
            if (kOff) {
              ctx.fillStyle = '#242424'; ctx.fillRect(k.x0 + 1, y + 4, Math.max(1, k.x1 - k.x0 - 2), BAR - 7);
              ctx.save(); ctx.beginPath(); ctx.rect(k.x0 + 1, y + 4, Math.max(1, k.x1 - k.x0 - 2), BAR - 7); ctx.clip(); stripes(ctx, k.x0, y + 4, k.x1 - k.x0, BAR - 7, kColour); ctx.restore();
            } else if (kPlanned) {
              ctx.save(); ctx.setLineDash([3, 2]); ctx.lineWidth = 1; ctx.strokeStyle = kColour;
              ctx.strokeRect(k.x0 + 1.5, y + 4.5, Math.max(1, k.x1 - k.x0 - 3), BAR - 8); ctx.restore();
            } else {
              ctx.fillStyle = kColour;
              ctx.fillRect(k.x0 + 1, y + 4, Math.max(1, k.x1 - k.x0 - 2), BAR - 7);
              if (!kSel) { ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(k.x0 + 1, y + 4, Math.max(1, k.x1 - k.x0 - 2), BAR - 7); }
            }
            if (s.recordEventId === ke.id) { ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = '#ff5a6e'; ctx.strokeRect(k.x0, y + 3, Math.max(2, k.x1 - k.x0), BAR - 5); ctx.restore(); }
            else if (kSel) { ctx.save(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffff'; ctx.strokeRect(k.x0 - 0.5, y + 2.5, Math.max(2, k.x1 - k.x0 + 1), BAR - 4); ctx.restore(); }
            // (D576, timeline-63) A name inside stops before the next event within (and the right edge), with "…".
            if (k.label) {
              const ki = b.kids!.indexOf(k), next = b.kids!.slice(ki + 1).find((o) => o.x0 > k.x0 + 1);
              const room = Math.min(k.x1, next ? next.x0 : k.x1, w) - k.x0 - 5;
              const kName = fitName(`${s.recordEventId === ke.id ? '● ' : ''}${ke.name}`, room);
              if (kName) { ctx.fillStyle = kPlanned || kOff ? '#ffffff' : inkOn(kSel ? kColour : mixWhite(kColour, 0.22)); ctx.fillText(kName, k.x0 + 3, y + BAR / 2 + 1); }
            }
          }
          ctx.globalAlpha = 1;
        }
      });
      ctx.restore();
      // Under the events: the dates of changes and where branches split off (a line of ticks while folded).
      const oy = h - otherH;
      ctx.fillStyle = '#252525';
      ctx.fillRect(0, oy, w, otherH);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(0, oy, w, 1);
      if (!otherOpen) {
        ctx.fillStyle = 'rgba(255,209,102,0.8)';
        for (const m of marks) if (m.x >= 0 && m.x <= w) ctx.fillRect(m.x - 0.5, oy + 6, 1.5, otherH - 12);
        for (const m of marks) if (chosenChangeSet.has(m.id) && m.x >= -2 && m.x <= w + 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(m.x - 1.5, oy + 4, 3, otherH - 8); }
      } else {
        // Every change, labelled with its event (D376): a mark at its date, its label after it, in lanes.
        ctx.save();
        ctx.beginPath(); ctx.rect(0, oy, w, otherH); ctx.clip();
        for (const m of marks) {
          if (m.x1 < -2 || m.x > w + 2) continue;
          const sel = chosenChangeSet.has(m.id);
          const f = world.get('effect', m.id);
          const untracked = !!f && isBaseEvent(f.event_id);
          const colour = sel ? '#ffd166' : untracked ? '#c7a0e8' : '#8fb8de';
          // (D520, timeline-62) Ticks only: names ran over each other and were crossed by other marks. The change
          // under the pointer is named in its tip (and a click chooses it).
          ctx.fillStyle = colour; ctx.globalAlpha = sel ? 1 : 0.7; ctx.fillRect(m.x - (sel ? 1 : 0.5), oy + CH_TOP, sel ? 2.5 : 1.5, CH_LANES * CH_LANE - 2); ctx.globalAlpha = 1;
        }
        ctx.restore();
      }
      // Where the branch viewed (and the branches it comes from) split off (D150): a line in its colour, its name below (on the ruler while the strip is folded).
      for (const id of branchLine(world, s.branch)) {
        const b = world.get('branch', id);
        if (!b) continue;
        const x = xOf(toApproxYear(branchStart(b)));
        if (x < -2 || x > w + 2) continue;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
        const label = `⑂ ${b.name}`, lw = nameWidth(label), ly = otherOpen && hasBranches ? oy + CH_TOP + CH_LANES * CH_LANE + 1 : 2;
        ctx.fillStyle = '#252525';
        ctx.fillRect(x + 2, ly, lw + 6, 16);
        ctx.fillStyle = b.color;
        ctx.fillText(label, x + 5, ly + 8);
      }
      still.current = { key, canvas };
    }
    const ctx = c.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(still.current.canvas, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // A track an event is dragged onto: lit.
    const drop = dropTrack ? lay.tracks.find((t) => t.id === dropTrack) : null;
    if (drop) {
      const top = RULER - scrolled + drop.y;
      ctx.fillStyle = 'rgba(64,140,232,0.18)';
      ctx.fillRect(0, Math.max(RULER, top), w, Math.min(drop.height, h - otherH - top));
      ctx.strokeStyle = 'rgba(64,140,232,0.8)';
      ctx.strokeRect(0.5, Math.max(RULER, top) + 0.5, w - 1, Math.min(drop.height, h - otherH - top) - 1);
    }
    // Several events chosen (D245): their span on the ruler, its ends held to stretch them.
    if (span) {
      const xa = xOf(span.a), xb = xOf(span.b);
      ctx.fillStyle = 'rgba(255,209,102,0.22)';
      ctx.fillRect(xa, RULER - 9, Math.max(1, xb - xa), 9);
      ctx.fillStyle = '#ffd166';
      // (D576, timeline-111) Handles big enough to take (a flag 12 pixels wide on a post the ruler's height), named under the pointer.
      for (const [xx, dir] of [[xa, 1], [xb, -1]] as const) {
        ctx.fillRect(xx - 1.5, 0, 3, RULER);
        ctx.beginPath(); ctx.moveTo(xx, 1); ctx.lineTo(xx + 12 * dir, 1); ctx.lineTo(xx + 12 * dir, 11); ctx.lineTo(xx, 15); ctx.fill();
      }
    }
    if (box) {
      const bx = Math.min(box.x0, box.x1), by = Math.min(box.y0, box.y1), bw = Math.abs(box.x1 - box.x0), bh = Math.abs(box.y1 - box.y0);
      ctx.fillStyle = 'rgba(64,140,232,0.15)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = 'rgba(64,140,232,0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw, bh);
    }
    // The other date being compared (Stage 3): a dashed yellow line.
    if (s.compare.on && s.mode === 'world' && !s.compare.same) {
      const cx = xOf(toApproxYear(s.compare.time));
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
      ctx.setLineDash([]);
    }
    // playhead
    const px = xOf(toApproxYear(s.time));
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath(); ctx.moveTo(px - 6, 0); ctx.lineTo(px + 6, 0); ctx.lineTo(px, 8); ctx.fill();
    // (D521, timeline-43) The playhead out of view: an arrow with its date at the ruler's edge (a click brings it in).
    if (px < 0 || px > w) {
      const left = px < 0, label = calendarNow().format(s.time, 'day');
      ctx.save();
      ctx.font = uiFont(11);
      const tw = ctx.measureText(label).width, bx = left ? 2 : w - tw - 22;
      const by = RULER + 2;
      ctx.fillStyle = 'rgba(40,20,20,0.85)'; ctx.fillRect(bx, by, tw + 20, 16);
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath();
      if (left) { ctx.moveTo(bx + 3, by + 8); ctx.lineTo(bx + 10, by + 3); ctx.lineTo(bx + 10, by + 13); } else { ctx.moveTo(bx + tw + 17, by + 8); ctx.lineTo(bx + tw + 10, by + 3); ctx.lineTo(bx + tw + 10, by + 13); }
      ctx.fill();
      ctx.textBaseline = 'middle'; ctx.fillText(label, left ? bx + 13 : bx + 4, by + 8.5);
      ctx.restore();
      playheadOut.current = { x0: bx, x1: bx + tw + 20 };
    } else playheadOut.current = null;
  });

  /** A date for a place along the timeline, as fine as the zoom shows. */
  function timeAtYear(y: number): Instant {
    const t = fromApproxYear(y);
    const msPerPx = ((end - start) / w) * 365.2425 * MS_PER_DAY;
    if (msPerPx > MS_PER_DAY) return instant(Math.round(t.day + t.ms / MS_PER_DAY));
    if (msPerPx > 60_000) return instant(t.day, Math.round(t.ms / 60_000) * 60_000);
    if (msPerPx > 1000) return instant(t.day, Math.round(t.ms / 1000) * 1000);
    return t;
  }
  /** A year drawn to the nearest event's start or end or date of a change within a few pixels (Alt: as it is). */
  const snapped = (y: number, e: { altKey: boolean }) => (store.timelineSnap && !e.altKey ? snap(y, lay.snaps, (7 / w) * (end - start)) : y);
  const timeAtX = (x: number, e: { altKey: boolean }) => timeAtYear(snapped(yearAt(Math.max(0, Math.min(w, x))), e));

  const localX = (e: { clientX: number }) => e.clientX - ref.current!.getBoundingClientRect().left;
  const localY = (e: { clientY: number }) => e.clientY - ref.current!.getBoundingClientRect().top;

  /** The events shown on the timeline that start at or after a date (in years), but those given (D245). */
  function eventsAfter(pivot: number, but: string[]): Span[] {
    const skip = new Set(but), filter = eventFilterSet(), out: Span[] = [];
    for (const e of world.all('event')) {
      if (skip.has(e.id) || !listedHere(e) || !cmd.eventShown(world, e.id, filter)) continue;
      const ys = toApproxYear(fromStore(e.start_day, e.start_ms));
      if (ys >= pivot - 1e-9) out.push({ id: e.id, ys, ye: e.end_day !== null ? toApproxYear(fromStore(e.end_day, e.end_ms ?? 0)) : null });
    }
    return out;
  }

  /** (D666, D669) In Plan the project's events stay where they are: the ruler is the date, and the left button plans on the tracks and under them (time-hand.ts); the others move the years. */
  function planDown(e: React.PointerEvent<HTMLCanvasElement>, x: number, y: number) {
    if (e.button === 0 && y < RULER) { drag.current = { kind: 'scrub' }; store.setTime(timeAtX(x, e)); return; }
    const hand = e.button === 0 && spaceHeld();
    if (hand) spaceUsed();
    // (The right button asks for the menu as it is let go, if it did not move: some systems ask as it is pressed.)
    const other = e.button === 2 || (e.button === 0 && e.ctrlKey && /mac/i.test(navigator.platform)), on = y >= RULER && y < h - otherH;
    if (e.button !== 0 || other || hand || e.shiftKey || !on) { drag.current = { kind: 'pan', x, y, start, end, scroll: scrolled, menu: other && on }; return; }
    drag.current = { kind: 'plan' };
    timeDown(planned, x, y, underPlan(x, y)?.click ?? null);
  }
  /** What of the project is at a place in Plan: what it says, and what a click does (an event: its date; a block: closer in). */
  function underPlan(x: number, y: number): { id: string | null; says: string; click: () => void } | null {
    const bar = y >= RULER && y < planned.top ? barAt(lay.tracks, x, y - RULER + scrolled)?.bar : null;
    if (!bar) return null;
    const ev = bar.ids.length === 1 ? store.world!.get('event', bar.ids[0]) : undefined;
    if (ev) return { id: ev.id, says: `${ev.name} · Click: to its date`, click: () => store.setTime(fromStore(ev.start_day, ev.start_ms)) };
    const a = yearAt(bar.x0), b = yearAt(bar.x1), pad = Math.max((b - a) * 0.15, (end - start) * 0.01);
    return { id: null, says: `${bar.ids.length} events · Click: closer in`, click: () => store.set({ timeline: { start: a - pad, end: b + pad } }) };
  }
  function planOver(el: HTMLCanvasElement, x: number, y: number) {
    const on = y >= RULER && y < h - otherH, of = on ? underPlan(x, y) : null;
    if (!on && !drag.current) timeLeaves();
    el.style.cursor = on || drag.current ? timeHover(planned, x, y, of?.says ?? null) : 'default';
    if (el.title) el.title = '';
    if (studio && store.timelineHover !== (of?.id ?? null)) store.set({ timelineHover: of?.id ?? null });
  }
  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const x = localX(e), y = localY(e);
    if (planning()) { planDown(e, x, y); return; }
    // Middle (or right) button, or Shift, anywhere: the timeline dragged along. (The left button on the ruler moves the playhead, D376.)
    // (D504, input-4) Space held: the hand.
    if (e.button === 0 && spaceHeld()) { spaceUsed(); drag.current = { kind: 'pan', x, y, start, end, scroll: scrolled }; return; }
    // (D524, timeline-113) Shift on an event adds it to those chosen, as Ctrl does; Shift elsewhere drags the view.
    if (e.button === 0 && e.shiftKey && y >= RULER && y < h - otherH) { const sh = barAt(lay.tracks, x, y - RULER + scrolled); if (sh && sh.bar.ids.length === 1) { store.pick('event', sh.bar.ids[0], { ctrlKey: true }, []); return; } }
    if (e.button === 1 || e.button === 2 || e.shiftKey) { drag.current = { kind: 'pan', x, y, start, end, scroll: scrolled }; return; }
    if (e.button !== 0) return;
    // The ends of the span of several events chosen, on the ruler (D245): held to stretch them.
    if (span && y < RULER && span.b - span.a > 1e-6) {
      const side = stretchSide(x);
      if (side) {
        drag.current = { kind: 'stretch', side, x, a: span.a, b: span.b, to: side === 'end' ? span.b : span.a, items: spans(chosenIds), after: side === 'end' && store.timelineRipple ? eventsAfter(span.b, chosenIds) : [], moved: false };
        return;
      }
    }
    const hit = y >= RULER && y < h - otherH ? barAt(lay.tracks, x, y - RULER + scrolled) : null;
    // (input-13, D497) The second click of a double-click on a block does no more than the first: before, it chose
    // the event then under the pointer, moved the date to it and threw the view back out to the whole history.
    if (performance.now() - blockZoomed.current < 500) return;
    if (hit && hit.bar.ids.length > 1) {
      // A block of events run together: closer in, to see them apart.
      const a = yearAt(hit.bar.x0), b = yearAt(hit.bar.x1), pad = Math.max((b - a) * 0.15, (end - start) * 0.01);
      store.set({ timeline: { start: a - pad, end: b + pad } });
      blockZoomed.current = performance.now();
      return;
    }
    if (hit) {
      const ev = store.world!.get('event', hit.bar.ids[0])!;
      // Ctrl: added to the events chosen, or taken out of them (D245).
      if (e.ctrlKey || e.metaKey) { store.pick('event', ev.id, { ctrlKey: true }, []); return; }
      const ys = toApproxYear(fromStore(ev.start_day, ev.start_ms));
      // (D576, timeline-66) A one-day event's small handle at its right drags out a length.
      const oneDay = oneDayHandle(ev, hit.bar, x);
      const ye = ev.end_day !== null ? toApproxYear(fromStore(ev.end_day, ev.end_ms ?? 0)) : oneDay ? ys : null;
      // (Its ends are dragged to make it longer or shorter; the rest of it, to move it.)
      // (A bar too narrow to hold by its middle is only ever moved.)
      const ends = ye !== null && hit.bar.x1 - hit.bar.x0 >= 18;
      const mode = oneDay ? 'end' : ends && Math.abs(x - hit.bar.x1) <= 5 && x <= hit.bar.x1 + 1 ? 'end' : ends && Math.abs(x - hit.bar.x0) <= 5 ? 'start' : 'move';
      // Moved, it takes the others chosen with it; with Move everything after, those after it too (D245).
      const group = spans(mode === 'move' && chosenIds.length > 1 && chosenSet.has(ev.id) ? chosenIds : [ev.id]);
      const after = store.timelineRipple && mode !== 'start' ? eventsAfter(mode === 'end' ? ye! : Math.min(...group.map((g) => g.ys)), group.map((g) => g.id)) : [];
      drag.current = { kind: 'bar', id: ev.id, mode, x, y, ys, ye, moved: false, track: hit.track.id, across: false, group, after };
      return;
    }
    const add = e.ctrlKey || e.metaKey;
    // The strip of changes (D376): a change clicked is chosen (Ctrl: added to those chosen, or taken out).
    if (y >= h - otherH) {
      const m = otherOpen ? changeAt(x, y) : null;
      if (m) { pickMark(m, add); return; }
      if (!otherOpen) { if (pickChange(x)) return; drag.current = { kind: 'scrub' }; store.setTime(timeAtX(x, e)); return; }
    }
    // (D521, timeline-43) The arrow of a playhead out of view: the years slide to bring it in.
    const out = playheadOut.current;
    if (y >= RULER && y < RULER + 20 && out && x >= out.x0 && x <= out.x1) { const ny = toApproxYear(store.time), len = store.timeline.end - store.timeline.start; store.set({ timeline: { start: ny - len / 3, end: ny + (2 * len) / 3 } }); return; }
    // The ruler: the playhead dragged (D376).
    if (y < RULER) { drag.current = { kind: 'scrub' }; store.setTime(timeAtX(x, e)); return; }
    // Empty time, dragged: a box choosing what it touches, events or changes (D376: no key needed; Ctrl adds to those chosen). A click: the playhead there.
    const of = y >= h - otherH ? 'change' : 'event';
    drag.current = { kind: 'box', x0: x, y0: y, base: add ? (of === 'event' ? chosenIds : chosenChanges) : [], of };
    setBox({ x0: x, y0: y, x1: x, y1: y });
  }

  /** The labelled change at a place on the open strip of changes (D376). */
  function changeAt(x: number, y: number): ChangeMark | null {
    const lane = Math.floor((y - (h - otherH) - CH_TOP) / CH_LANE);
    if (lane < 0 || lane >= CH_LANES) return null;
    let best: ChangeMark | null = null;
    for (const m of marks) if (m.lane === lane && x >= m.x - 3 && x <= m.x1) best = m;
    if (best) return best;
    // (A tick without room for its label: the nearest within a few pixels.)
    let bd = 5;
    for (const m of marks) if (m.lane < 0 && Math.abs(m.x - x) < bd) { bd = Math.abs(m.x - x); best = m; }
    return best;
  }
  /** A change on the strip chosen (D376): it alone, at its date; with Ctrl, added to those chosen or taken out. */
  function pickMark(m: ChangeMark, add: boolean) {
    if (add) { store.pick('change', m.id, { ctrlKey: true }, []); return; }
    const f = store.world!.get('effect', m.id), t = f ? changeTime(store.world!, f) : null;
    store.set({ selection: { kind: 'change', id: m.id }, multi: null });
    if (t) store.setTime(t);
  }

  /** A change's tick in the strip under the events, clicked (D210): to its date, and the change chosen, in Properties. */
  function pickChange(x: number): boolean {
    let best: Instant | null = null, bd = 6;
    for (const t of store.changeTimes()) { const d = Math.abs(xOf(toApproxYear(t)) - x); if (d < bd) { bd = d; best = t; } }
    if (!best) return false;
    const sel = store.selection, world = store.world!;
    const prefer = sel?.kind === 'event' ? sel.id : sel?.kind === 'change' ? world.get('effect', sel.id)?.event_id ?? null : null;
    const here = changesAt(world, best, prefer);
    store.setTime(best);
    if (here.length) store.set({ selection: { kind: 'change', id: here[0].id } });
    return true;
  }

  /** What a press here would hold (input-17, D497): a bar (a hand), one of its ends or of the chosen span's (the resize arrow), or empty time (the plain arrow). */
  /** (D576, timeline-66) On a one-day event, the few pixels just after it: its handle to drag out a length. */
  function oneDayHandle(ev: { id: string; end_day: number | null }, bar: TLBar, x: number): boolean {
    return ev.end_day === null && chosenSet.has(ev.id) && x >= bar.x1 - 1 && x <= bar.x1 + 8;
  }
  /** (D576, timeline-111) Which end of the chosen events' span a point on the ruler takes: its flag or post. */
  function stretchSide(x: number): 'start' | 'end' | null {
    if (!span) return null;
    const xa = xOf(span.a), xb = xOf(span.b);
    return x >= xb - 14 && x <= xb + 4 ? 'end' : x >= xa - 4 && x <= xa + 14 ? 'start' : null;
  }
  function pointerOver(x: number, y: number): string {
    if (span && y < RULER && span.b - span.a > 1e-6 && stretchSide(x)) return 'ew-resize';
    const hit = y >= RULER && y < h - otherH ? barAt(lay.tracks, x, y - RULER + scrolled) : null;
    if (!hit) return 'default';
    if (hit.bar.ids.length > 1) return 'zoom-in';
    const ev = store.world!.get('event', hit.bar.ids[0]);
    if (ev && oneDayHandle(ev, hit.bar, x)) return 'ew-resize';
    const ends = !!ev && ev.end_day !== null && hit.bar.x1 - hit.bar.x0 >= 18;
    return ends && ((Math.abs(x - hit.bar.x1) <= 5 && x <= hit.bar.x1 + 1) || Math.abs(x - hit.bar.x0) <= 5) ? 'ew-resize' : 'grab';
  }

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (d?.kind === 'plan' || (!d && planning())) { if (d) timeMove(planned, localX(e), localY(e)); planOver(e.currentTarget, localX(e), localY(e)); return; }
    if (!d) {
      const x = localX(e), y = localY(e), c = pointerOver(x, y);
      if (e.currentTarget.style.cursor !== c) e.currentTarget.style.cursor = c;
      // (D520, timeline-62) The change under the pointer in the open strip, named.
      const near = otherOpen && y >= h - otherH ? marks.reduce<{ m: (typeof marks)[number]; d: number } | null>((b, m) => { const dd = Math.abs(m.x - x); return dd <= 4 && (!b || dd < b.d) ? { m, d: dd } : b; }, null) : null;
      const hit = y >= RULER && y < h - otherH ? barAt(lay.tracks, x, y - RULER + scrolled) : null;
      const id = hit && hit.bar.ids.length === 1 ? hit.bar.ids[0] : null;
      // (D576, timeline-109) A dashed bar or ring explained under the pointer: nothing drawn into it yet.
      const planned = id && !eventFacts(world).has(id) ? `${world.get('event', id)?.name ?? 'This event'}: planned, nothing drawn into it yet (a dashed bar or ring; dashed in the Outline, "to draw" in the Table)` : '';
      const side = span && y < RULER ? stretchSide(x) : null;
      const sideTip = side ? `Drag to stretch the ${chosenIds.length} events chosen from their ${side === 'start' ? 'first start (the last end stays)' : 'last end (the first start stays)'}` : '';
      const tip = near ? `${near.m.label}${near.m.count > 1 ? ` (and ${near.m.count - 1} more at this date)` : ''}` : sideTip || planned;
      if (e.currentTarget.title !== tip) e.currentTarget.title = tip;
      // (D575, timeline-34) The event under the pointer: its places lit on the small map.
      if (studio && store.timelineHover !== id) store.set({ timelineHover: id });
      return;
    }
    if ((d.kind === 'bar' || d.kind === 'pan') && e.currentTarget.style.cursor !== 'grabbing' && !(d.kind === 'bar' && d.mode !== 'move')) e.currentTarget.style.cursor = 'grabbing';
    const x = localX(e);
    if (d.kind === 'scrub') store.setTime(timeAtX(x, e), true);
    else if (d.kind === 'pan') {
      const dy = ((x - d.x) / w) * (d.end - d.start);
      setScroll(Math.max(0, Math.min(maxScroll, d.scroll - (localY(e) - d.y))));
      store.set({ timeline: { start: d.start - dy, end: d.end - dy } });
    } else if (d.kind === 'box') setBox({ x0: d.x0, y0: d.y0, x1: x, y1: localY(e) });
    else if (d.kind === 'stretch') {
      if (!d.moved && Math.abs(x - d.x) < 3) return;
      d.moved = true;
      // The end held goes where dragged (not past the other end); the events chosen in proportion, those after along.
      const anchor = d.side === 'end' ? d.a : d.b, from = d.side === 'end' ? d.b : d.a, day = 1 / 365.2425;
      const to = d.side === 'end' ? Math.max(anchor + day, snapped(yearAt(x), e)) : Math.min(anchor - day, snapped(yearAt(x), e));
      d.to = to;
      const k = (to - anchor) / (from - anchor), at = new Map<string, { ys: number; ye: number | null }>();
      for (const i of d.items) at.set(i.id, { ys: anchor + (i.ys - anchor) * k, ye: i.ye === null ? null : anchor + (i.ye - anchor) * k });
      for (const i of d.after) at.set(i.id, { ys: i.ys + (to - from), ye: i.ye === null ? null : i.ye + (to - from) });
      setPreview({ key: `stretch:${d.side}:${to}`, at });
    } else {
      const yy = localY(e);
      // (Dragged up or down onto another group's track, D209: it goes to that group; D576, timeline-65: with the
      // others chosen, all of them.)
      const over = d.mode === 'move' && yy >= RULER && yy < h - otherH ? lay.tracks.find((t) => yy - RULER + scrolled >= t.y && yy - RULER + scrolled < t.y + t.height) : undefined;
      const target = over && over.id !== d.track ? over.id : null;
      if (target !== dropTrack) setDropTrack(target);
      if (!d.moved && Math.abs(x - d.x) < 4 && Math.abs(yy - d.y) < 6) return;
      d.across = Math.abs(x - d.x) >= 4;
      d.moved = true;
      const by = ((x - d.x) / w) * (end - start);
      let ys = d.ys, ye = d.ye;
      if (d.mode === 'end') ye = Math.max(d.ys, snapped(d.ye! + by, e));
      else if (d.mode === 'start') ys = Math.min(d.ye!, snapped(d.ys + by, e));
      else { ys = snapped(d.ys + by, e); if (ye !== null) ye += ys - d.ys; }
      // Those moved with it, and those after it (D245), by as much.
      const at = new Map<string, { ys: number; ye: number | null }>([[d.id, { ys, ye }]]);
      const dy = d.mode === 'end' ? ye! - d.ye! : ys - d.ys;
      const along = (g: Span) => at.set(g.id, { ys: g.ys + dy, ye: g.ye === null ? null : g.ye + dy });
      if (d.mode === 'move') d.group.filter((g) => g.id !== d.id).forEach(along);
      if (d.mode !== 'start') d.after.forEach(along);
      setPreview({ key: `${d.id}:${d.mode}:${ys}:${ye}`, at });
    }
  }

  function onUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    drag.current = null;
    if (planning()) {
      const x = localX(e), y = localY(e);
      if (d?.kind === 'plan') timeUp(planned, x, y);
      planOver(e.currentTarget, x, y);
      if (d?.kind === 'pan' && d.menu && Math.hypot(x - d.x, y - d.y) < 4) timeMenu(e, planned, x, y);
      return;
    }
    e.currentTarget.style.cursor = pointerOver(localX(e), localY(e));
    if (d?.kind === 'box') {
      setBox(null);
      const x1 = localX(e), y1 = localY(e);
      // (Not dragged: a click on empty time, the playhead there, as before.)
      if (Math.abs(x1 - d.x0) < 3 && Math.abs(y1 - d.y0) < 3) {
        // (On the strip of changes, a change's date within a few pixels: that change, D210.)
        if (d.of === 'change' && pickChange(d.x0)) return;
        store.setTime(timeAtX(d.x0, e));
        return;
      }
      const caught = d.of === 'change' ? (chooseChangesInBox(d.base, d.x0, d.y0, x1, y1), -1) : chooseInBox(d.base, d.x0, d.y0, x1, y1);
      // (D520, timeline-38) A drag over empty time that caught no event: a new event over the span dragged, offered.
      if (d.of === 'event' && !d.base.length && caught === 0 && Math.abs(x1 - d.x0) >= 6) {
        const xa = Math.min(d.x0, x1), xb = Math.max(d.x0, x1), a = timeAtYear(yearAt(xa)), b = timeAtYear(yearAt(xb));
        const yy = d.y0 - RULER + scrolled, tr = lay.tracks.find((t) => yy >= t.y && yy < t.y + t.height);
        const group = tr && tr.id !== cmd.UNGROUPED ? tr.id : null, fmt = (t: Instant) => calendarNow().format(t, 'day');
        openMenu(e, [{ label: `New event from ${fmt(a)} to ${fmt(b)}`, testId: 'timeline-new-span', run: () => { store.setTime(a); setNaming({ x: xa, y: d.y0, t: a, end: b, group }); } }]);
      }
      return;
    }
    if (d?.kind === 'stretch') { if (d.moved) stretch(d); setPreview(null); return; }
    if (d?.kind !== 'bar') return;
    const ev = store.world!.get('event', d.id);
    if (!ev) { setPreview(null); return; }
    const to = dropTrack;
    setDropTrack(null);
    if (to && d.moved) {
      // Onto another group's track: into that group (and out of the one it was in), and to where it was dragged if it went sideways too.
      const from = d.track === cmd.UNGROUPED ? null : d.track, into = to === cmd.UNGROUPED ? null : to;
      if (d.group.length > 1) {
        // (D576, timeline-65) Several chosen: each out of the dragged one's group (if in it) and into the other, one step.
        store.beginGesture();
        for (const g of d.group) store.execute((wd) => cmd.moveEventToGroup(wd, g.id, from && cmd.groupsOfEvent(wd, g.id).includes(from) ? from : null, into));
        const gname = into ? store.world!.get('event_group', into)?.name ?? 'the group' : 'no group';
        store.endGesture(false, `${d.group.length} events to ${into ? `"${gname}"` : gname}`);
        if (!d.across || !preview) { setPreview(null); return; }
      } else {
        store.execute((wd) => cmd.moveEventToGroup(wd, d.id, from, into));
        if (!d.across || !preview) { setPreview(null); store.set({ selection: { kind: 'event', id: d.id } }); return; }
      }
    }
    if (!d.moved || !preview || !d.across) {
      // A click: the event chosen (it alone), at its start.
      setPreview(null);
      store.set({ selection: { kind: 'event', id: d.id }, multi: null, time: fromStore(ev.start_day, ev.start_ms) });
      return;
    }
    const p = preview.at.get(d.id)!;
    if (d.mode === 'start' || (d.mode === 'end' && !d.after.length)) {
      store.execute((wd) => cmd.updateEvent(wd, d.id, d.mode === 'end' ? { end: timeAtYear(p.ye!) } : { start: timeAtYear(p.ys) }));
    } else {
      // Moved (with the others chosen), or made longer or shorter, and those after by as much: exactly, one undo step.
      const own = datesOf(d.id)!;
      const by = d.mode === 'move' ? cmd.shiftBy(own.start, timeAtYear(p.ys)) : cmd.shiftBy(own.end!, timeAtYear(p.ye!));
      const shifted = (id: string): cmd.Retimed[] => { const r = datesOf(id); return r ? [{ id, start: by(r.start), end: r.end && by(r.end), carry: by }] : []; };
      const list = d.mode === 'move' ? d.group.flatMap((g) => shifted(g.id)) : [{ id: d.id, start: own.start, end: by(own.end!) }];
      list.push(...d.after.flatMap((a) => shifted(a.id)));
      const what = d.mode === 'move' ? `Move ${d.group.length === 1 ? `"${ev.name}"` : `${d.group.length} events`}` : `Make "${ev.name}" ${compare(by(own.end!), own.end!) > 0 ? 'longer' : 'shorter'}`;
      const n = d.after.length, them = d.group.length > 1 ? 'them' : 'it';
      store.execute((wd) => cmd.retimeEvents(wd, list, n ? `${what}, and the ${n === 1 ? 'event' : `${n} events`} after ${them}` : what));
    }
    if (d.group.length === 1) store.set({ selection: { kind: 'event', id: d.id }, multi: null });
    setPreview(null);
  }

  /** The events a box touches (D245): its event for each bar (and the events within one, or run together in a block), with those chosen before. */
  function chooseInBox(base: string[], x0: number, y0: number, x1: number, y1: number): number {
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Math.min(y0, y1), yb = Math.max(y0, y1);
    if (xb - xa < 3 && yb - ya < 3) return -1;
    const ids = new Set(base);
    for (const tr of lay.tracks) {
      if (tr.folded) continue;
      for (const b of tr.bars) {
        const top = RULER - scrolled + tr.y + 3 + b.lane * LANE;
        if (b.hit1 < xa || b.x0 > xb || top + BAR < ya || top > yb) continue;
        for (const id of b.ids) ids.add(id);
        for (const k of b.kids ?? []) if (k.x1 >= xa && k.x0 <= xb) for (const id of k.ids) ids.add(id);
      }
    }
    const list = [...ids];
    if (list.length) store.set({ multi: { kind: 'event', ids: list }, selection: { kind: 'event', id: list[list.length - 1] } });
    return list.length;
  }

  /** The changes a box drawn on their strip touches (D376), with those chosen before (Ctrl). */
  function chooseChangesInBox(base: string[], x0: number, y0: number, x1: number, y1: number) {
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Math.min(y0, y1), yb = Math.max(y0, y1), oy = h - otherH + CH_TOP;
    const ids = new Set(base);
    for (const m of marks) {
      const top = m.lane < 0 ? oy : oy + m.lane * CH_LANE, bottom = m.lane < 0 ? oy + CH_LANES * CH_LANE : top + CH_LANE - 2;
      if (m.x1 < xa || m.x > xb || bottom < ya || top > yb) continue;
      ids.add(m.id);
    }
    const list = [...ids];
    if (list.length) store.set({ multi: { kind: 'change', ids: list }, selection: { kind: 'change', id: list[list.length - 1] } });
  }

  /** The events chosen stretched about one end of their span (D245), exactly; those after them along. One undo step. */
  function stretch(d: Extract<Drag, { kind: 'stretch' }>) {
    const rows = d.items.map((i) => ({ id: i.id, ...datesOf(i.id)! })).filter((r) => r.start);
    if (rows.length < 2) return;
    const first = rows.reduce((m, r) => (compare(r.start, m) < 0 ? r.start : m), rows[0].start);
    const last = rows.reduce((m, r) => { const t = r.end ?? r.start; return compare(t, m) > 0 ? t : m; }, rows[0].end ?? rows[0].start);
    const anchor = d.side === 'end' ? first : last, from = d.side === 'end' ? last : first, to = timeAtYear(d.to);
    if (compare(to, from) === 0) return;
    const map = cmd.stretchAbout(anchor, from, to);
    const list: cmd.Retimed[] = rows.map((r) => ({ id: r.id, start: map(r.start), end: r.end && map(r.end), carry: map }));
    const by = cmd.shiftBy(from, to);
    for (const a of d.after) { const r = datesOf(a.id); if (r) list.push({ id: a.id, start: by(r.start), end: r.end && by(r.end), carry: by }); }
    const longer = (compare(to, from) > 0) === (d.side === 'end');
    store.execute((wd) => cmd.retimeEvents(wd, list, `${longer ? 'Stretch' : 'Shrink'} ${rows.length} events${d.after.length ? `, and move the ${d.after.length === 1 ? 'event' : `${d.after.length} events`} after them` : ''}`));
  }

  // (D521, timeline-54, -67) Keys on the Timeline page: F the chosen in view, Home the whole history, F2 the chosen
  // event's name ready for typing.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || store.pageNow() !== 'timeline' || store.timelineView !== 'tracks' || (view && view !== 'tracks') || t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const evs = store.chosen('event');
      if (e.key.toLowerCase() === 'f' && !e.shiftKey && evs.length) { e.preventDefault(); store.zoomTimelineTo(evs); }
      else if (e.key === 'Home') { e.preventDefault(); store.fitTimeline(); store.notify(); }
      else if (e.key === 'F2' && evs.length === 1) { e.preventDefault(); store.openPanel('properties'); store.set({ focusName: store.focusName + 1 }); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  // (input-21, D497) Escape while a bar or one of its ends is being dragged puts it back where it was: nothing is
  // changed until it is let go, so the drag is simply dropped. (Before, the only way back was to let go and undo.)
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      const d = drag.current;
      if (e.key !== 'Escape' || !d || (d.kind !== 'bar' && d.kind !== 'stretch')) return;
      e.preventDefault();
      drag.current = null;
      setPreview(null);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  useEffect(() => {
    const el = ref.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const x = localX(e);
      const { start: a, end: b } = store.timeline;
      const [dx, dy] = wheelPixels(e), way = wheelOf(e);
      // (D504, input-1) A pinch zooms the years, by how far the fingers move.
      if (way === 'pinch') { zoomBy(zoomFactor(dy, 100), x); return; }
      // Ctrl or Alt: up and down through the tracks.
      if (way === 'ctrl' || way === 'alt') { setScroll((v) => Math.max(0, Math.min(maxScroll, v + dy))); return; }
      if (way === 'shift') { const d = ((dx || dy) / w) * (b - a); store.set({ timeline: { start: a + d, end: b + d } }); return; }
      // (D504, input-7) A swipe (with a touchpad, or sideways): along the years and up and down the tracks.
      if (way === 'move') {
        if (dx) store.set({ timeline: { start: a + (dx / w) * (b - a), end: b + (dx / w) * (b - a) } });
        if (dy && touchpadOn()) setScroll((v) => Math.max(0, Math.min(maxScroll, v + dy)));
        return;
      }
      zoomBy(Math.exp(dy / 300), x);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });
  /** A group's track dropped at a height among the tracks (D209): its group goes there in the order. */
  function moveTrack(id: string, at: number) {
    const groups = lay.tracks.filter((t) => t.id !== cmd.UNGROUPED).map((t) => t.id);
    const others = groups.filter((g) => g !== id);
    const tracks = lay.tracks.filter((t) => t.id !== id && t.id !== cmd.UNGROUPED);
    let i = tracks.findIndex((t) => at < t.y + t.height / 2);
    if (i < 0) i = tracks.length;
    others.splice(i, 0, id);
    if (others.join() !== groups.join()) store.execute((wd) => cmd.orderEventGroups(wd, others));
  }
  /** What a track's head offers on a right-click. */
  function trackMenu(id: string): MenuItem[] {
    const groups = lay.tracks.filter((t) => t.id !== cmd.UNGROUPED).map((t) => t.id), i = groups.indexOf(id);
    const move = (to: number) => { const g = groups.filter((x) => x !== id); g.splice(to, 0, id); store.execute((wd) => cmd.orderEventGroups(wd, g)); };
    const items: MenuItem[] = [{ label: store.collapsed.includes(`tl:${id}`) ? 'Open the track' : 'Fold the track', run: () => store.toggleCollapsed(`tl:${id}`) }];
    if (id !== cmd.UNGROUPED) {
      items.push({ label: 'Move up', disabled: i <= 0, testId: 'track-move-up', run: () => move(i - 1) }, { label: 'Move down', disabled: i >= groups.length - 1, testId: 'track-move-down', run: () => move(i + 1) });
      // (D521, timeline-71) The group's own acts from its track.
      const g = store.world!.get('event_group', id);
      if (g) items.push('divider',
        { label: 'New event in this group…', testId: 'track-new-event', run: () => { store.newEventGroup = id; store.set({ dialog: 'new-event' }); } },
        { label: 'Rename…', testId: 'track-rename', run: async () => { const n = await store.askText('Rename group', 'New name of the group', g.name, 'Rename'); if (n?.trim() && n.trim() !== g.name) store.execute((wd) => cmd.updateEventGroup(wd, id, { name: n.trim() })); } },
        { label: 'Colour…', testId: 'track-colour', run: () => { const el = document.createElement('input'); el.type = 'color'; el.value = g.color; el.style.position = 'fixed'; el.style.opacity = '0'; document.body.appendChild(el); el.addEventListener('change', () => { store.execute((wd) => cmd.updateEventGroup(wd, id, { color: el.value })); el.remove(); }); el.addEventListener('blur', () => setTimeout(() => el.remove(), 500)); el.click(); } },
        // (D604, scale-2) A group whose events only overlap by their dates (a year's independences in a long war).
        { label: 'Events inside longer ones', checked: !cmd.groupsApart(store.world!).has(id), testId: 'track-nesting', run: () => store.execute((wd) => cmd.setGroupApart(wd, id, !cmd.groupsApart(wd).has(id))) },
        { label: 'Delete the group (its events stay)', danger: true, testId: 'track-delete', run: () => { store.execute((wd) => cmd.deleteEventGroup(wd, id)); if (store.eventFilter) store.set({ eventFilter: store.eventFilter.filter((x) => x !== id) }); store.result(`The group "${g.name}" deleted: its events stay (Undo brings it back).`); } });
    }
    items.push('divider',
      { label: 'Show only this group', run: () => store.set({ eventFilter: [id] }) },
      { label: 'Show every group', disabled: !store.eventFilter, run: () => store.set({ eventFilter: null }) },
      { label: 'Fold the other tracks', run: () => store.set({ collapsed: [...store.collapsed.filter((k) => !k.startsWith('tl:') || k === 'tl:changes-shut'), ...lay.tracks.filter((t) => t.id !== id).map((t) => `tl:${t.id}`)] }) });
    return items;
  }
  /** (D575, timeline-48) The bar's ☰: the rare display choices, and on a narrow bar the two drag modes too. */
  function barMenu(): MenuItem[] {
    if (story) {
      const st = storyNow(store.world!);
      return [
        { heading: 'A line for' },
        { label: 'The whole story', checked: st.lines === 'one', testId: 'story-lines-one', run: () => changeStory((x) => ({ ...x, lines: 'one' }), 'A line per group') },
        { label: 'Each group', checked: st.lines === 'groups', testId: 'story-lines-groups', run: () => changeStory((x) => ({ ...x, lines: 'groups' }), 'A line per group') },
        // (D628) A line for each country, character or name ticked as taking part in events (their Properties).
        { label: 'Each who takes part', checked: st.lines === 'takesPart', testId: 'story-lines-parts', note: 'as ticked in each event\'s Properties', run: () => changeStory((x) => ({ ...x, lines: 'takesPart', meet: x.meet ?? true }), 'A line for each who takes part') },
        // (D648) A line for each country from the map's history: from its first land to its last, off the one it broke away from.
        { label: 'Each country', checked: st.lines === 'countries', testId: 'story-lines-countries', note: 'from the map: its first land to its last', run: () => changeStory((x) => ({ ...x, lines: 'countries', meet: false }), 'A line for each country') },
        // (D649) A line for each character, from where it is placed on the maps: lines meet where they are at one place.
        { label: 'Each character', checked: st.lines === 'characters', testId: 'story-lines-characters', note: 'from the map: meeting where they are at one place', run: () => changeStory((x) => ({ ...x, lines: 'characters', meet: x.meet ?? true }), 'A line for each character') },
        // (D650) The main timeline and each branch (what-if), a branch forking off dashed at its date.
        { label: 'Each branch (what-ifs)', checked: st.lines === 'branches', testId: 'story-lines-branches', note: 'forks off dashed at its date', run: () => changeStory((x) => ({ ...x, lines: 'branches', meet: false }), 'A line for each branch') },
        ...(st.lines === 'countries' ? [{ label: 'Also countries without events', checked: st.allCountries === true, testId: 'story-countries-all', note: 'every country of the time shown', run: () => changeStory((x) => { const { allCountries: _a, ...rest } = x; return x.allCountries ? rest : { ...rest, allCountries: true }; }, st.allCountries ? 'Only countries with events' : 'Every country on the story line') }] : []),
        // (D629) Where lines share a stop: they meet in one stop, or stay apart, bridged.
        { heading: 'Where lines share a stop' },
        { label: 'They meet', checked: st.meet === true, disabled: st.lines === 'one', testId: 'story-meet', run: () => changeStory((x) => ({ ...x, meet: true }), 'Story line: lines meet') },
        { label: 'They stay apart, bridged', checked: st.meet !== true, disabled: st.lines === 'one', testId: 'story-bridged', run: () => changeStory((x) => ({ ...x, meet: false }), 'Story line: lines bridged') },
        { heading: 'Spacing' },
        { label: 'Even, in order', checked: st.ruler === 'even', testId: 'story-ruler-even', run: () => changeStory((x) => ({ ...x, ruler: 'even' }), 'Spacing by time') },
        { label: 'True to time', checked: st.ruler === 'time', testId: 'story-ruler-time', run: () => changeStory((x) => ({ ...x, ruler: 'time' }), 'Spacing by time') },
        // (D623) The third spacing: true distances, long quiet gaps given little room (the "Ages" chart).
        { label: 'True to time, long gaps squeezed', checked: st.ruler === 'squeezed', testId: 'story-ruler-squeezed', run: () => changeStory((x) => ({ ...x, ruler: 'squeezed' }), 'Spacing by time, gaps squeezed') },
        // (D636) Time across or down the page; a long line wrapped onto rows (down: columns), like text.
        { heading: 'Time runs' },
        { label: 'Across', checked: st.direction !== 'down', testId: 'story-across', run: () => changeStory((x) => withDirection(x, false), 'Story line across') },
        { label: 'Downwards', checked: st.direction === 'down', testId: 'story-down', note: 'names left and right', run: () => changeStory((x) => withDirection(x, true), 'Story line downwards') },
        { label: st.direction === 'down' ? 'Wrapped onto columns' : 'Wrapped onto rows', checked: st.wrap === true, testId: 'story-wrap', note: 'a long line goes on in the next, like text', run: () => changeStory((x) => withWrap(x, x.wrap !== true), st.wrap ? 'Story line in one long line' : 'Story line wrapped') },
        // (D642) The shape of the look: names above and below; text beside each line; lasting events as bars.
        { heading: 'Shape' },
        ...([['lines', 'Lines', 'names above and below'], ['columns', 'Columns', 'text beside each line'], ['bars', 'Bars', 'lasting events as bars, names inside']] as const).map(([form, label, note]) => (
          { label, note, checked: styleOf(st).layout.form === form, testId: `story-form-${form}`, run: () => changeStory((x) => withForm(x, form), `Story line shape: ${label.toLowerCase()}`) })),
        'divider',
        // (D649) Fit fits the lines too only while names stay readable; this, however small: every line in view.
        { label: 'Fit all, smaller', testId: 'story-fit-all', note: 'every line in view; zoom in to read', run: () => storyFit(true) },
        { label: 'Fold long events', testId: 'story-fold', run: () => storyFoldAll(true) },
        { label: 'Open all', disabled: !st.folded.length, testId: 'story-open', run: () => storyFoldAll(false) },
      ];
    }
    return [
      { label: 'Snap', checked: store.timelineSnap, testId: 'timeline-snap-menu', note: 'to nearby event ends and changes (hold Alt to skip)', run: () => store.set({ timelineSnap: !store.timelineSnap }) },
      { label: 'Move later events too', checked: store.timelineRipple, testId: 'timeline-ripple-menu', note: 'moving an event moves those after it by as much', run: () => store.set({ timelineRipple: !store.timelineRipple }) },
      { heading: 'Colour the bars by' },
      { label: 'Their type', checked: store.timelineBarsBy === 'type', testId: 'timeline-bars-type', run: () => store.setTimelineDisplay({ barsBy: 'type' }) },
      { label: 'Their group', checked: store.timelineBarsBy === 'group', testId: 'timeline-bars-group', run: () => store.setTimelineDisplay({ barsBy: 'group' }) },
      'divider',
      { label: 'Show the strip of changes', checked: otherOpen, disabled: !roomy, why: 'Drag the timeline taller first', testId: 'timeline-strip', run: toggleOther },
      { label: 'Show the Branches row', checked: store.timelineBranchRow, disabled: !world.all('branch').length, why: 'No branch yet', testId: 'timeline-branch-row', run: () => store.setTimelineDisplay({ branchRow: !store.timelineBranchRow }) },
    ];
  }
  /** Closer in or further out about a place along the timeline (its middle, from the buttons). */
  function zoomBy(f: number, x = w / 2) {
    const { start: a, end: b } = store.timeline;
    const pivot = a + (x / w) * (b - a);
    const span = Math.max(1e-12, Math.min(5e13, (b - a) * f));
    const na = pivot - ((pivot - a) / (b - a)) * span;
    store.set({ timeline: { start: na, end: na + span } });
  }

  return (
    <div className="timeline" onPointerDownCapture={() => { if (view && store.timelineView !== view) store.set({ timelineView: view }); }}>
      <div className="tl-head" data-testid="timeline-head" data-looks="">
        {/* (D575, timeline-49, -50) Ordered by use, on one row at a laptop's width: Play and the date; + Event and Find;
            zoom and Fit; (D607: Tracks or Story line are tabs now); the ☰ of rare choices last. On the Timeline page Play's speed and loop
            wait behind its ▾, as in History's Time bar. */}
        <HistoryPlayControls folded={studio} />
        {head}
        {/* (D499, journeys-9) Recording said here too, with Stop: the red edge on the timeline is explained. */}
        {/* (D518, timeline-16) A new event at the date viewed. (History's time bar has its own.) */}
        {page !== 'history' && <button className="small plan-hide" onClick={() => store.set({ dialog: 'new-event' })} title="A new event at the date viewed (Ctrl+E); or double-click empty time" data-testid="timeline-new">+ Event</button>}
        {/* (D575, timeline-132) Find stands before anything that comes and goes, so it no longer jumps aside. */}
        <input type="search" className="tl-find" placeholder="Find an event" value={s.timelineFind} onChange={(e) => { store.set({ timelineFind: e.target.value }); setFoundAt(-1); }}
          onKeyDown={(e) => { if (e.key === 'Escape') store.set({ timelineFind: '' }); else if (e.key === 'Enter' && found.length) { e.preventDefault(); const i = (foundAt + (e.shiftKey ? found.length - 1 : 1)) % found.length; setFoundAt(i); store.set({ selection: { kind: 'event', id: found[i] }, multi: null }); } }}
          title="Matching events stand out; the rest are dimmed. Enter: the next one (Shift+Enter: the one before)" aria-label="Find an event on the timeline" data-testid="timeline-find" />
        {find && <span className="muted tl-found" data-testid="timeline-found">{found.length ? `${foundAt >= 0 ? `${foundAt + 1} of ` : ''}${found.length}` : 'none'}</span>}
        {find && !story && <button className={`small ${findOnly ? 'on' : ''}`} onClick={() => setFindOnly((v) => !v)} aria-pressed={findOnly} title="Show only the events found, so they get the rows and their names" data-testid="timeline-find-only">Only these</button>}
        <button className="small icon-only" onClick={() => (story ? storyZoom(1 / 1.3) : zoomBy(1.6))} title="Further out" aria-label="Zoom the timeline out" data-testid="timeline-zoom-out"><Icon name="minus" /></button>
        <button className="small icon-only" onClick={() => (story ? storyZoom(1.3) : zoomBy(1 / 1.6))} title="Closer in" aria-label="Zoom the timeline in" data-testid="timeline-zoom-in"><Icon name="plus" /></button>
        <button className="small" onClick={() => { if (story) storyFit(); else { (planning() ? fitPlans : () => store.fitTimeline())(); store.notify(); } }} title={story ? 'All of the story line in view (crowded events gathered)' : 'The whole history (double-click the ruler, or Home)'} data-testid="timeline-fit">Fit</button>
        {!story && s.chosen('event').length > 0 && <button className="small" onClick={() => store.zoomTimelineTo(s.chosen('event'))} title="The events chosen in view (F)" data-testid="timeline-zoom-chosen">To chosen</button>}
        {!story && <span className="tl-wide-only plan-hide"><button className={`small ${s.timelineSnap ? 'on' : ''}`} onClick={() => store.set({ timelineSnap: !s.timelineSnap })} aria-pressed={s.timelineSnap} data-testid="timeline-snap"
          title="Snap to nearby event ends and changes (hold Alt to skip)">Snap</button>
        <button className={`small ${s.timelineRipple ? 'on' : ''}`} onClick={() => store.set({ timelineRipple: !s.timelineRipple })} aria-pressed={s.timelineRipple} data-testid="timeline-ripple"
          title="Move later events too: moving an event (or those chosen), or its end, moves every event shown after it by as much; stretching those chosen moves those after them along (lit when on)">Move later events too</button></span>}
        {/* (D575, timeline-51) Hidden while the Groups tab beside it is in front: it shows the same. */}
        {!groupsInFront && <GroupFilter />}
        {s.timelineLit && s.world!.get('entity', s.timelineLit) && <span className="tl-lit" data-testid="timeline-lit">Events of {s.world!.get('entity', s.timelineLit)!.name} <button className="small icon-only" onClick={() => store.set({ timelineLit: null })} title="Light up no country's events" aria-label="Light up none"><Icon name="close" size={12} /></button></span>}
        {(() => { const rec = s.recordEventId ? s.world!.get('event', s.recordEventId) : null; return rec ? <span className="tl-recording plan-hide" title={`Everything drawn in History is added to “${rec.name}”`} data-testid="timeline-recording"><Icon name="record" size={12} /> Recording into “{rec.name}” <button className="small" onClick={() => store.set({ recordEventId: null })} data-testid="timeline-record-stop">Stop</button></span> : null; })()}
        <div className="spacer" />
        {!view && <span className="tl-views" role="group" aria-label="How the timeline is shown">
          <button className={`small ${story ? '' : 'on'}`} onClick={() => { store.set({ timelineView: 'tracks' }); if (studio && store.panelOpen('story-design')) store.openPanel('properties'); }} aria-pressed={!story} title="Events as bars on tracks, true to time" data-testid="timeline-view-tracks">Tracks</button>
          <button className={`small ${story ? 'on' : ''}`} onClick={() => { store.set({ timelineView: 'story' }); if (studio) store.openPanel('story-design'); }} aria-pressed={story} title="Events as stops on a line that splits where things happen at once" data-testid="timeline-view-story">Story line</button>
        </span>}
        {story && (() => {
          const all = storiesOf(s.world!), id = storyIdOf(s.world!);
          return <>
            {all.length > 1 && <select value={id ?? ''} onChange={(e) => store.set({ storyId: e.target.value, storyDraft: null, storyItem: null })} title="Which story line to show" aria-label="Story line" data-testid="story-which">
              {all.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>}
            {/* (D577) Not while the design panel is already in front beside it (the bar stays on one row). */}
            {!(studio && (() => { const g = holderOf(s.dockNow(), 'story-design'); return !!g && g.active === 'story-design'; })()) && <button className="small plan-hide" onClick={() => store.openPanel('story-design')} title="Design the story line" data-testid="story-design-open">Story design…</button>}
          </>;
        })()}
        <button className={`icon-only small plan-hide tl-more ${!story && (s.timelineRipple || !s.timelineSnap) ? 'lit' : ''}`} onClick={(e) => openMenu(e, barMenu(), story ? 'The story line' : 'The timeline')} aria-haspopup="menu" title="Rarer choices: snapping, moving later events, the bars' colours, the strip of changes" data-testid="timeline-more"><Icon name="menu" /></button>
      </div>
      {story && <StoryLine />}
      <div className="tl-body" style={story ? { display: 'none' } : undefined}>
        <div className="tl-heads" style={{ width: headsW }} onWheel={(e) => setScroll((v) => Math.max(0, Math.min(maxScroll, v + e.deltaY)))} data-testid="timeline-tracks">
          {/* (D520, timeline-57) The names' column widened or narrowed by dragging its edge (kept on this computer). */}
          <div className="tl-heads-edge" title="Drag to widen the track names" data-testid="timeline-heads-edge" data-looks=""
            onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); const x0 = e.clientX, w0 = headsW; const el = e.currentTarget;
              const move = (ev: PointerEvent) => setHeadsW(Math.max(90, Math.min(420, w0 + ev.clientX - x0)));
              const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); try { localStorage.setItem('mapmaker.timeline.heads', String(headsNow.current)); } catch { /* not kept */ } };
              el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); }} />
          {/* (D524, timeline-106) No count above the names: the tracks show it. */}
          <div className="tl-heads-ruler" style={{ height: RULER }} />
          <div className="tl-heads-tracks" style={{ height: shownH }}>
            {lay.tracks.map((t) => {
              const info = lay.info.get(t.id)!;
              return (
                <button key={t.id} className={`tl-track-head ${t.folded ? 'folded' : ''} ${headDrag?.id === t.id && headDrag.moved ? 'dragging' : ''}`} style={{ top: t.y - scrolled + (headDrag?.id === t.id ? headDrag.dy : 0), height: t.height }} aria-expanded={!t.folded}
                  onPointerDown={(e) => { onTwisty.current = !!(e.target as HTMLElement).closest('.twisty'); if (planning() || e.button !== 0 || t.id === cmd.UNGROUPED) return; e.currentTarget.setPointerCapture(e.pointerId); setHeadDrag({ id: t.id, y0: e.clientY, dy: 0, moved: false }); }}
                  onPointerMove={(e) => { if (headDrag?.id === t.id) { const dy = e.clientY - headDrag.y0; setHeadDrag({ ...headDrag, dy, moved: headDrag.moved || Math.abs(dy) > 4 }); } }}
                  onPointerUp={() => { const hd = headDrag; setHeadDrag(null); if (hd?.id === t.id && hd.moved) { justDragged.current = true; moveTrack(t.id, t.y + t.height / 2 + hd.dy); } }}
                  // (D524, timeline-105) The arrow folds the track; a double-click on the name renames its group.
                  onClick={(e) => { if (justDragged.current) { justDragged.current = false; return; } if (onTwisty.current || (e.target as HTMLElement).closest('.twisty') || t.folded) store.toggleCollapsed(`tl:${t.id}`); }}
                  onDoubleClick={(e) => { if ((e.target as HTMLElement).closest('.twisty') || t.id === cmd.UNGROUPED) return; const g = world.get('event_group', t.id); if (!g) return; void store.askText('Rename group', 'New name of the group', g.name, 'Rename').then((n) => { if (n?.trim() && n.trim() !== g.name) store.execute((wd) => cmd.updateEventGroup(wd, t.id, { name: n.trim() })); }); }}
                  onContextMenu={(e) => openMenu(e, trackMenu(t.id), lay.info.get(t.id)?.name)}
                  title={`${info.name}: ${info.total} ${info.total === 1 ? 'event' : 'events'}. The arrow ${t.folded ? 'opens' : 'folds'} the track${t.id === cmd.UNGROUPED ? '' : '; double-click to rename the group'}.`} data-testid={`track-${info.name}`} data-looks="">
                  <span className="twisty" aria-hidden="true" data-testid={`track-fold-${info.name}`}><Fold open={!t.folded} /></span><span className="swatch" style={{ background: info.color }} /><span className="tl-track-name">{info.name}</span><span className="muted">{info.total}</span>
                </button>
              );
            })}
          </div>
          {plan && <div className={cut ? 'tl-heads-cut' : ''} style={{ flex: 1 }} />}
          <button className="tl-other-head" style={{ height: otherH }} aria-expanded={otherOpen} onClick={() => { if (roomy) toggleOther(); else store.toast('Drag the timeline taller, or open the Timeline studio.'); }} title="Every change and where branches split; click to choose, Delete removes it" data-testid="track-other" data-looks="">
            <span className="twisty" aria-hidden="true"><Fold open={otherOpen} /></span>{otherOpen ? <span className="tl-other-names"><span>All changes{marks.length ? ` (${marks.length})` : ''}</span>{hasBranches && <span>Branches</span>}</span> : <span>{hasBranches ? 'All changes, branches' : 'All changes'}</span>}
          </button>
        </div>
        <div className="tl-canvas" ref={wrap}>
          <canvas
            ref={ref}
            style={{ width: w, height: h }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onMouseDown={(e) => { if (planning()) e.preventDefault(); /* (The cursor stays in the note.) */ }}
            onPointerCancel={() => { drag.current = null; setPreview(null); timeStops(); }}
            onPointerLeave={() => { if (store.timelineHover) store.set({ timelineHover: null }); if (planning()) timeLeaves(); }}
            onDoubleClick={(e) => {
              if (planning()) return;
              // Empty time on the tracks: a new event there (D243); the ruler, a bar or the strip below: the whole history.
              if (performance.now() - blockZoomed.current < 800) return;
              const x = localX(e), y = localY(e);
              const onTracks = y >= RULER && y < h - otherH;
              if (onTracks && !barAt(lay.tracks, x, y - RULER + scrolled)) {
                // (D505) In a group's track: that group is ticked in New event.
                const yy = y - RULER + scrolled, tr = lay.tracks.find((t) => yy >= t.y && yy < t.y + t.height);
                const group = tr && tr.id !== cmd.UNGROUPED ? tr.id : null;
                // (D518, timeline-19) Here, the event is made right where the double-click was: a bar with its name
                // box open on it; Enter keeps it. (The full form stays for the right-click and Ctrl+E.)
                const t = timeAtYear(yearAt(x));
                store.setTime(t);
                setNaming({ x, y, t, group });
                return;
              }
              // (D520, timeline-56) A bar: its name ready for typing in Properties (the ruler and the strip still fit).
              const bar = onTracks ? barAt(lay.tracks, x, y - RULER + scrolled) : null;
              if (bar && bar.bar.ids.length === 1) {
                const id = bar.bar.ids[0];
                store.set({ selection: { kind: 'event', id }, multi: null });
                store.openPanel('properties');
                store.set({ focusName: store.focusName + 1 });
                return;
              }
              store.fitTimeline(); store.notify();
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              if (planning()) return;
              const x = localX(e), y = localY(e);
              const hit = y >= RULER && y < h - otherH ? barAt(lay.tracks, x, y - RULER + scrolled) : null;
              const t = timeAtYear(yearAt(x));
              const here: MenuItem[] = [
                { label: `New event on ${calendarNow().format(t, 'day')}…`, testId: 'timeline-new-event', run: () => { store.setTime(t); store.set({ dialog: 'new-event' }); } },
                { label: 'Go to the date clicked', run: () => store.setTime(t) },
              ];
              // (On one of several chosen: the menu for all of them, D245.)
              const sel = hit && hit.bar.ids.length === 1 && chosenIds.length > 1 && chosenSet.has(hit.bar.ids[0]) ? chosenIds : null;
              if (sel) openMenu(e, [...eventMenu(store.world!, sel), 'divider', ...here], `${sel.length} events`);
              else if (hit && hit.bar.ids.length === 1) {
                // (D518, scale-2) Inside a longer one only by its dates: taken out of it.
                const holder = hit.holder ? store.world!.get('event', hit.holder.ids[0]) : null, id = hit.bar.ids[0];
                const apart: MenuItem[] = holder ? [{ label: `Not inside “${holder.name}”`, testId: 'event-apart', run: () => store.execute((wd) => cmd.setEventApart(wd, id, true)) }]
                  : cmd.eventApart(store.world!.get('event', id)?.presentation) ? [{ label: 'Inside longer events again', testId: 'event-inside', run: () => store.execute((wd) => cmd.setEventApart(wd, id, false)) }] : [];
                openMenu(e, [...eventMenu(store.world!, hit.bar.ids), ...(apart.length ? ['divider' as const, ...apart] : []), 'divider', ...here], store.world!.get('event', id)?.name);
              }
              else if (hit) openMenu(e, [{ label: `Closer in on these ${hit.bar.ids.length} events`, run: () => { const a = yearAt(hit.bar.x0), b = yearAt(hit.bar.x1), pad = Math.max((b - a) * 0.15, (end - start) * 0.01); store.set({ timeline: { start: a - pad, end: b + pad } }); } }, 'divider', ...here]);
              else openMenu(e, here);
            }}
            data-testid="timeline" data-looks="all"
          />
          {/* (D518, timeline-17) An empty timeline says how to begin. */}
          {!lay.tracks.length && !naming && <div className="tl-empty plan-away" data-testid="timeline-empty">No events yet: double-click a date to add one, or <button className="small" onClick={() => store.set({ dialog: 'new-event' })} data-testid="timeline-empty-new">+ Event</button></div>}
          {naming && <div className="on-map plan-away"><NewEventHere at={naming} onDone={() => setNaming(null)} /></div>}
          {!story && <PlanOnTimeline frame={planned} />}
        </div>
      </div>
    </div>
  );
}

/** Speeds history can be played at, in years a second, with how they are written. */
export const HISTORY_SPEEDS: Array<{ yps: number; label: string }> = [
  // (Down to real time: a second of history a second.)
  { yps: 1 / 31556952, label: 'Real time' }, { yps: 60 / 31556952, label: '1 minute a second' }, { yps: 3600 / 31556952, label: '1 hour a second' },
  { yps: 6 * 3600 / 31556952, label: '6 hours a second' }, { yps: 1 / 365.2425, label: '1 day a second' }, { yps: 7 / 365.2425, label: '1 week a second' },
  { yps: 1 / 12, label: '1 month a second' }, { yps: 0.25, label: '3 months a second' }, { yps: 1, label: '1 year a second' },
  { yps: 2, label: '2 years a second' }, { yps: 5, label: '5 years a second' }, { yps: 10, label: '10 years a second' },
  { yps: 25, label: '25 years a second' }, { yps: 50, label: '50 years a second' }, { yps: 100, label: '100 years a second' },
  { yps: 250, label: '250 years a second' }, { yps: 1000, label: '1,000 years a second' },
  // (Deep time, D134.)
  { yps: 10_000, label: '10,000 years a second' }, { yps: 100_000, label: '100,000 years a second' }, { yps: 1e6, label: '1 million years a second' }, { yps: 5e6, label: '5 million years a second' }, { yps: 2e7, label: '20 million years a second' },
];

/**
 * Plays history in the world-building view while it is on (improvement A, D119): the date viewed moves on at the speed
 * chosen, frame by frame, as fast as the map draws; dragging the playhead meanwhile carries on from there. At the end
 * of the timeline it stops (or, going round, starts again from its beginning). Whole days only, unless played
 * slower than a month a second.
 */
export function useHistoryPlayer(): void {
  const s = useLive();
  useEffect(() => {
    if (!s.historyPlay.on) return;
    // (Leaving world-building stops it: the Presentation button turns it off; this is for any other way.)
    if (s.mode !== 'world') { store.set({ historyPlay: { ...store.historyPlay, on: false } }); return; }
    let y = toApproxYear(store.time), prev = performance.now(), mine: Instant | null = null, raf = 0;
    // (D521, timeline-46) Played to the end of the history (its last event or change), not to the edge of the view;
    // the years slide along to keep the playhead in sight.
    const hist = store.historyYears() ?? { start: store.timeline.start, end: store.timeline.end };
    const last = Math.max(hist.end, store.timeline.start);
    // (From the beginning when playing at the end.)
    if (y >= last - 1e-9) y = Math.min(hist.start, store.timeline.start);
    const tick = () => {
      const p = store.historyPlay;
      if (!p.on || store.mode !== 'world') return;
      const now = performance.now(), dt = Math.min(0.25, (now - prev) / 1000);
      prev = now;
      // The playhead moved by hand: carried on from there.
      if (mine && compare(store.time, mine) !== 0) y = toApproxYear(store.time);
      y += dt * p.yearsPerSecond;
      const { start, end } = store.timeline;
      if (y >= last) {
        if (!p.loop) { store.set({ historyPlay: { ...p, on: false } }); store.setTime(dayOf(fromApproxYear(last))); return; }
        y = Math.min(hist.start, start);
      }
      if (y > end || y < start) { const len = end - start; store.set({ timeline: { start: y - len * 0.1, end: y + len * 0.9 } }); }
      const t = fromApproxYear(y);
      mine = p.yearsPerSecond >= 1 / 12 ? dayOf(t) : t;
      store.setTime(mine, true);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); };
  }, [s.historyPlay.on, s.mode]);
}

/** Plays history wherever it is played from (D244: the timeline, History's time bar or Space), mounted once by the app. */
export function HistoryPlayer(): null {
  useHistoryPlayer();
  return null;
}

/** An instant at the nearest midnight. */
const dayOf = (t: Instant): Instant => instant(Math.round(t.day + t.ms / MS_PER_DAY));

/** Playing history: on and off (Space), and how fast. */
/**
 * (D518, timeline-21) The speed that plays the whole story in about half a minute: its events' span (a map through
 * deep time: a million years a second), as the nearest speed of the list.
 */
export function storySpeed(): number | null {
  const w = store.world;
  if (!w) return null;
  const here = w.get('map_space', store.spaceId);
  if (here && isGeologicalMap(here)) return 1e6;
  let lo = Infinity, hi = -Infinity;
  for (const e of w.all('event')) {
    if (isBaseEvent(e.id) || !listedHere(e)) continue;
    const a = toApproxYear(fromStore(e.start_day, e.start_ms)), b = e.end_day !== null ? toApproxYear(fromStore(e.end_day, e.end_ms ?? 0)) : a;
    lo = Math.min(lo, a); hi = Math.max(hi, b);
  }
  if (!(hi > lo)) return null;
  const want = (hi - lo) / 30;
  let best = HISTORY_SPEEDS[0].yps;
  for (const x of HISTORY_SPEEDS) if (Math.abs(Math.log(x.yps / want)) < Math.abs(Math.log(best / want))) best = x.yps;
  return best;
}

export function HistoryPlayControls({ folded }: { folded?: boolean } = {}) {
  const s = useStore();
  const p = s.historyPlay;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fitSpeed = useMemo(() => storySpeed(), [s.world?.serial, s.world?.tableRevision('event'), s.spaceId]);
  const toggle = () => {
    // (Not chosen by hand in this project: the speed that fits the story.)
    const fit = !p.on && !s.speedChosen ? storySpeed() : null;
    s.set({ historyPlay: { ...p, on: !p.on, ...(fit ? { yearsPerSecond: fit } : {}) } });
    if (p.on) s.setTime(s.time);
  };
  const play = <button className={p.on ? 'on small' : 'small'} onClick={toggle} title={p.on ? 'Pause (Space)' : 'Play history from the date viewed (Space)'} data-testid="history-play">{/* (D551, views-30) Under the globe's own clock, said apart. */}<Icon name={p.on ? 'pause' : 'play'} size={12} /> {p.on ? 'Pause' : s.globeShown() ? 'Play history' : 'Play'}</button>;
  // (D537, history-27) In History's Time bar the speed and the loop wait in a small ▾ beside Play.
  if (folded) {
    const fit = fitSpeed, i = fit ? HISTORY_SPEEDS.findIndex((x) => x.yps === fit) : -1;
    const near = i < 0 ? HISTORY_SPEEDS : HISTORY_SPEEDS.slice(Math.max(0, i - 3), i + 4);
    const speed = HISTORY_SPEEDS.find((x) => x.yps === p.yearsPerSecond);
    const open = (e: React.MouseEvent) => openMenu(e, [
      { heading: i < 0 ? 'Speed' : 'Speed (for this story)' },
      ...near.map((x) => ({ label: x.label, checked: x.yps === p.yearsPerSecond, testId: `history-speed-${x.yps}`, run: () => s.set({ historyPlay: { ...store.historyPlay, yearsPerSecond: x.yps }, speedChosen: true }) })),
      ...(i < 0 ? [] : [{ label: 'Other speeds…', testId: 'history-speed-more', run: () => { const r = (ev: MouseEvent) => openMenu(ev, HISTORY_SPEEDS.map((x) => ({ label: x.label, checked: x.yps === store.historyPlay.yearsPerSecond, testId: `history-speed-${x.yps}`, run: () => store.set({ historyPlay: { ...store.historyPlay, yearsPerSecond: x.yps }, speedChosen: true }) })), 'Speed'); r(e.nativeEvent); } }]),
      'divider',
      { label: 'Play in a loop', checked: p.loop, testId: 'history-loop', run: () => s.set({ historyPlay: { ...store.historyPlay, loop: !store.historyPlay.loop } }) },
    ]);
    return <>{play}<button className="small tb-play-more" onClick={open} aria-haspopup="menu" title={`Speed: ${speed?.label ?? `${p.yearsPerSecond} years a second`}${p.loop ? ' · in a loop' : ''}`} data-testid="history-play-more">{p.loop && <Icon name="again" size={12} />}<Icon name="down" size={12} /></button></>;
  }
  return (
    <>
      {play}
      <select value={p.yearsPerSecond} onChange={(e) => s.set({ historyPlay: { ...p, yearsPerSecond: Number(e.target.value) }, speedChosen: true })} title="How fast history plays" data-testid="history-speed">
        {(() => {
          // (D524, history-65) The speeds that suit this story first (three either side of the fitting one); the rest below.
          const fit = fitSpeed, i = fit ? HISTORY_SPEEDS.findIndex((x) => x.yps === fit) : -1;
          const opt = (x: (typeof HISTORY_SPEEDS)[number]) => <option key={x.yps} value={x.yps}>{x.label}</option>;
          if (i < 0) return HISTORY_SPEEDS.map(opt);
          const near = HISTORY_SPEEDS.slice(Math.max(0, i - 3), i + 4), rest = HISTORY_SPEEDS.filter((x) => !near.includes(x));
          return <><optgroup label="For this story">{near.map(opt)}</optgroup><optgroup label="Others">{rest.map(opt)}</optgroup></>;
        })()}
      </select>
      {/* (D539, history-118) Its word on it: a bare ⟳ read as 'reload'. */}
      <button className={p.loop ? 'on small' : 'small'} onClick={() => s.set({ historyPlay: { ...p, loop: !p.loop } })} title="Play in a loop: at the end of the timeline, start again from its beginning" aria-pressed={p.loop} data-testid="history-loop"><Icon name="again" size={12} /> Loop</button>
    </>
  );
}

export function stepChange(dir: 1 | -1) {
  const e = store.engine, w = store.world;
  if (!e || !w) return;
  // (D521, timeline-44) On the Timeline page: from event to event (their starts), not through every change.
  const times = store.pageNow() === 'timeline'
    ? [...new Set(w.all('event').filter((x) => !isBaseEvent(x.id) && listedHere(x) && cmd.eventShown(w, x.id, eventFilterSet())).map((x) => `${x.start_day}:${x.start_ms}`))].map((k) => { const [d, m] = k.split(':').map(Number); return fromStore(d, m); }).sort(compare)
    // (D539, history-92) With one country chosen in History: its own changes.
    : (() => { const c = store.pageNow() === 'history' ? chosenCountry() : null, own = c ? countryChangeTimes(w, c) : []; return own.length ? own : store.changeTimes(); })();
  const t = store.time;
  const next = dir > 0 ? times.find((x) => compare(x, t) > 0) : [...times].reverse().find((x) => compare(x, t) < 0);
  if (next) store.setTime(next);
}

/**
 * (D518, timeline-19) A new event named where empty time was double-clicked: a bar with its name box open, Enter (or
 * a click away with a name typed) makes it there, in the track's group, of the type used last; Escape drops it.
 */
function NewEventHere({ at, onDone }: { at: { x: number; y: number; t: Instant; end?: Instant; group: string | null }; onDone: () => void }) {
  const [name, setName] = useState('');
  const done = useRef(false);
  const make = () => {
    if (done.current) return;
    done.current = true;
    const w = store.world, n = name.trim();
    if (w && n) {
      const type = w.get('event_type', store.lastEventType) ? store.lastEventType : 'general';
      const groups = at.group ? [at.group] : (store.eventFilter ?? []).filter((g) => g !== cmd.UNGROUPED && !!w.get('event_group', g));
      const id = store.execute((wd) => cmd.createEvent(wd, { name: n, type_id: type, start: at.t, end: at.end ?? defaultEnd(w, type, at.t), description: '', groups }));
      if (id) store.set({ selection: { kind: 'event', id }, multi: null });
    }
    onDone();
  };
  return (
    <div className="tl-new-here" style={{ left: Math.max(0, at.x - 4), top: Math.max(RULER, at.y - 10) }}>
      <input autoFocus value={name} placeholder="Name of the new event" onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') make(); else if (e.key === 'Escape') { done.current = true; onDone(); } }}
        onBlur={make} aria-label="Name of the new event" data-testid="timeline-new-name" />
    </div>
  );
}
