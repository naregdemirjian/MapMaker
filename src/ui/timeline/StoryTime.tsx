// The timeline of the story's events (D659, D685): a row for each chapter, in which every event shows as much as its room
// allows: a card with the map at its date, then its name, then its mark; whatever has no name is counted. On the
// Timeline page with the small map in its corner, the way back, and the whole story over it in one line; under another
// map as one low strip of the same. One hand holds it all (`whatAt` says what is under it): a click chooses, a drag moves an
// event in time or into another chapter, pulls its ends, or draws a box; the ruler is the date. (D688) As a list the same
// page has a line for each event instead, its words and columns beside it (`list.ts`, ListLines): one ruler, one hand.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { fromStore, toApproxYear, type Instant } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterTree, homeChapter, UNSORTED } from '../../domain/chapters.ts';
import { eventFacts } from '../../domain/event-table.ts';
import { period, periods } from '../../domain/periods.ts';
import { typeColor } from '../../domain/event-types.ts';
import { whenSays } from '../../domain/event-when.ts';
import { chapterProgress, drawnTest } from '../../domain/status.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterNow, eventFilterSet, filterKey, fitYears } from '../chapter.ts';
import { newChapterAsked } from '../chapter-acts.ts';
import { eventMenu, openHere, openMenu } from '../components/ContextMenu.tsx';
import { Icon } from '../components/Icon.tsx';
import { readEventList, saveEventList } from '../event-list.ts';
import { allHere, undatedHere } from '../events-here.ts';
import { spaceHeld, spaceUsed, touchpadOn, wheelOf, wheelPixels, zoomFactor } from '../gestures.ts';
import { nameWidth } from '../label-width.ts';
import { useLand } from '../land.ts';
import { lightChange } from '../lit-change.ts';
import { eventsFrame } from '../page-facts.ts';
import { newPeriodHere, newPeriodOver, periodsShown, seePeriod, showPeriods, zoomToPeriod } from '../period-acts.ts';
import { boxClosedBy, shownPeriods, useLanes } from '../period-draft.ts';
import { useGuiding } from '../plan/guide.ts';
import { asksMenu } from '../plan/map-hand.ts';
import { PlanOnTimeline, usePlanRows } from '../plan/PlanOnTimeline.tsx';
import { timeDown, timeHover, timeLeaves, timelineThere, timeMenu, timeMove, timeStops, timeUp } from '../plan/time-hand.ts';
import { planning, useSides } from '../plan/turn.ts';
import { asideWidth, cornerHasRoom, cornerShut, mapInCorner } from '../shell/aside.ts';
import { PanelSlot } from '../shell/Dock.tsx';
import { VIEWER } from '../shell/dock.ts';
import { workLog } from '../diary.ts';
import { store, useLive, type MenuItem } from '../store.ts';
import { dateAt } from '../time/axis.ts';
import { ChangeCard, eventSays, type CardSays } from '../time/ChangeCard.tsx';
import { BAND, LOW_BAND } from '../time/period-bands.ts';
import { intoSight } from '../time/period-dates.ts';
import { bandDown, bandMenu, bandMove, bandOver, bandStops, bandTwice, bandUp } from '../time/period-hand.ts';
import { spanOf, spans, yearsOf, type Span } from '../time/moves.ts';
import { snap } from '../timeline-layout.ts';
import { chooseEvent, eventsAfter, giveDate, intoChapter, moveEvents, opensBoxes, pullEvent, renameEvent, stretchEvents } from './acts.ts';
import { dayViewed, saidIfHidden } from './adding.ts';
import { AddLine, StartBox } from './AddLine.tsx';
import { eventsIn, placeOf, whatAt, type On } from './at.ts';
import { Cards, type CardFlags } from './Cards.tsx';
import { ChangesStrip } from './ChangesStrip.tsx';
import { splitsNow, STRIP } from './changes.ts';
import { ChapterNames } from './ChapterNames.tsx';
import { columnItems, columnsNow, fromDiary, valueOf } from './columns.ts';
import { EventBoxes, type Boxed } from './EventBoxes.tsx';
import { FilterThere, Head, useFound } from './Head.tsx';
import { groupNow, groupSays, madeUnder, putUnder, takesEvents } from './groups.ts';
import { chaptersFor, groupsFor, headingOver, HEADING, lineAt, lineId, listOf as linesOf, listRows, NEW_LINE, type List } from './list.ts';
import { ListHeads, ListLines, type ListActs } from './ListLines.tsx';
import { useNarrowed } from './narrow.ts';
import { openTo, placeItems, stillThere, writingAt, type WritingNow } from './outline-acts.ts';
import { PeriodBand, PeriodsBehind, type BandHand } from './PeriodBand.tsx';
import { inSight, paintGround, paintHeld, paintRows, paintYears, type Held, type ItemLook, type RowsView } from './paint-rows.ts';
import { layRows, seen, xOf, yearsToFit, type Kept, type Scale } from './rows.ts';
import { LOOSE, PLAIN, storyOf, type Chapter, type Item } from './story.ts';
import { Tray, TRAY, type Landing, type TrayActs } from './Tray.tsx';
import { WholeStory } from './WholeStory.tsx';

type Years = { ys: number; ye: number };
/** What the hand holds. */
type Hold = { is: 'date' } | { is: 'plan' } | { is: 'period' }
  | { is: 'slide'; x: number; y: number; start: number; end: number; scroll: number; menu: boolean; far: boolean; on: On | null; /** Over which of its parts it began. */ over: Over }
  | { is: 'count'; x: number; y: number; ids: string[] }
  | { is: 'event'; id: string; mode: 'move' | 'start' | 'end'; x: number; y: number; row: string; from: Years; group: Span[]; after: Span[]; to: Map<string, Years> | null; at: number; across: boolean; into: string | null }
  | { is: 'box'; x0: number; y0: number; base: string[]; far: boolean }
  | { is: 'stretch'; side: 'start' | 'end'; x: number; a: number; b: number; items: Span[]; after: Span[]; to: number | null };

type Over = 'periods' | 'years' | 'rows';

/** (Pixels.) The toolbar, the whole story, the ruler; the small map's height at least; the line under the last row; the room kept free at the right. */
const TOOLS = 44, WHOLE = 34, YEARS = 26, YEARS_LOW = 22, CORNER = 156, FOOT = 40, EDGE = 12, NONE_H = 44;
/** The lines of periods seen at once (more are scrolled to). */
const LANES = 6;
/** How far a press goes before it is a drag; how near a date is caught; how long the hands rest before the rows settle (ms). */
const FAR = 4, CATCH = 7, REST = 160;
const NONE: string[] = [];
/** (D518) Where the rows were scrolled, by page. */
const scrolls = new Map<string, number>();
const kept = (key: string, a: number, b: number): number | null => { try { const n = Number(localStorage.getItem(key)); return n >= a && n <= b ? n : null; } catch { return null; } };

/** The timeline in the room it is given. `head`: the date's box; `views`: the switch to the story line, where there are no tabs. */
export function StoryTime({ head, views }: { head?: ReactNode; views?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState<{ w: number; h: number; aside: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    // (No picture is drawn at the size before; and the column beside belongs to the width it leaves.)
    const look = () => { if (el.clientWidth) setSize({ w: el.clientWidth, h: el.clientHeight, aside: asideWidth() }); }, ro = new ResizeObserver(() => flushSync(look));
    look(); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div className="tl-room" ref={box}>{size && <Page {...size} head={head} views={views} />}</div>;
}

function Page({ w: W, h: H, aside, head, views }: { w: number; h: number; aside: number; head?: ReactNode; views?: ReactNode }) {
  const s = useLive(), world = s.world!, { on: plan } = useSides(), guided = useGuiding(), cal = calendarNow(), page = s.pageNow(), studio = page === 'timeline' && !s.onStarMap;
  const root = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), area = useRef<HTMLDivElement>(null), years = useRef<HTMLDivElement>(null), slider = useRef<HTMLDivElement>(null), band = useRef<HTMLDivElement>(null), bandHand = useRef<BandHand | null>(null);
  const ground = useRef<HTMLCanvasElement>(null), still = useRef<HTMLCanvasElement>(null), live = useRef<HTMLCanvasElement>(null), ruler = useRef<HTMLCanvasElement>(null);
  const full = studio && H >= 420 && W >= 700, corner = full && mapInCorner() && !cornerShut(), hold = useRef<Hold | null>(null);
  const [barH, setBarH] = useState(31), [moving, setMoving] = useState<Held | null>(null), [card, setCard] = useState<{ x: number; y: number; says: CardSays } | null>(null), [boxes, setBoxes] = useState<null | { of: Boxed; /** Where in the rows. */ y: number }>(null), [only, setOnly] = useState(false);
  // (Those just added by typing, lit for a moment.)
  const [fresh, setFresh] = useState<readonly string[]>(NONE), freshKey = fresh.join();
  useEffect(() => { if (!fresh.length) return; const t = window.setTimeout(() => setFresh(NONE), 1800); return () => window.clearTimeout(t); }, [fresh]);

  // ---- the widths and heights
  const nameKey = full ? 'mapmaker.timeline.names' : 'mapmaker.timeline.heads', [ownNames, setOwnNames] = useState<Record<string, number>>({});
  const names = Math.min(W * 0.5, ownNames[nameKey] ?? kept(nameKey, 90, 480) ?? (full ? (W + aside < 1250 ? 220 : 300) : 190));
  // (D688) As a list: the columns between the names and the years, as many of them as leave the years their room; the rest are moved to.
  const asList = full && s.timelineAs === 'list', columns = columnsNow(), wideCols = columns.reduce((n, c) => n + c.w, 0), colsKey = 'mapmaker.list.room', cols = asList ? Math.round(Math.max(Math.min(wideCols, 60), Math.min(wideCols, ownNames[colsKey] ?? kept(colsKey, 60, 2000) ?? wideCols, W - names - 240))) : 0, left = names + cols, w = Math.max(80, W - left);
  // (D687) The periods: as many lines as they need; none yet: one to draw the first on, where the small map leaves the room.
  const size = full ? BAND : LOW_BAND, lanes = Math.min(useLanes() || (corner && periodsShown() ? 1 : 0), full ? LANES : H >= 300 ? 2 : H >= 200 ? 1 : 0), bandH = lanes * size.lane;
  const branches = world.rows('branch').length > 0 && s.timelineBranchRow, stripOpen = STRIP.ticks + (branches ? STRIP.names : 0), top = bandH + (full ? TOOLS + WHOLE : barH), yearsH = full ? YEARS : YEARS_LOW;
  const short = H - top - yearsH - stripOpen < 60, open = !short && (studio ? s.collapsed.includes('tl:changes-open') : !s.collapsed.includes('tl:changes-shut')), stripH = open ? stripOpen : STRIP.shut;
  const toggle = () => store.toggleCollapsed(studio ? 'tl:changes-open' : 'tl:changes-shut');
  const [overH, setOverH] = useState(0), headH = full ? Math.max(corner ? CORNER : 0, TOOLS + WHOLE + bandH + YEARS, asList ? TOOLS + overH + YEARS : 0) : barH + bandH + yearsH, wholeH = headH - TOOLS - bandH - YEARS;
  // (D689) The strip of those with no date yet, under the rows of the story, while there are any.
  const evKey = [world.serial, ...(['event', 'event_group', 'event_group_member', 'event_type', 'meta', 'branch', 'effect', 'feature', 'relation', 'entity'] as const).map((t) => world.tableRevision(t)), s.branch, s.spaceId, s.engine ? s.engine.revision : -1, cal.name].join('|'), shownKey = filterKey();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const wait = useMemo(() => undatedHere().some((e) => cmd.eventShown(world, e.id, eventFilterSet())), [evKey, shownKey]), trayH = full && !asList && wait ? TRAY : 0;
  const rowsH = Math.max(0, H - headH - trayH - stripH), low = !full && rowsH < 320, foot = full ? FOOT : 0;

  // ---- what there is
  const find = s.timelineFind.trim();
  // (D690) As a list: only those that answer what it is narrowed to; and of these, those found by name.
  const { of: narrowed, again, wrote } = useNarrowed(asList), byName = useFound(asList), found = useMemo(() => (narrowed ? byName.filter((id) => narrowed.ids.has(id)) : byName), [byName, narrowed]), light = useCallback((ids: readonly string[]) => { wrote(ids); setFresh(ids); }, [wrote]);
  const foundSet = useMemo(() => (find ? new Set(found) : narrowed?.ids ?? null), [find, found, narrowed]), folds = s.collapsed.filter((k) => k.startsWith('tl:')).join('|'), listFolds = asList ? s.collapsed.filter((k) => k.startsWith('chap:') || k.startsWith('ol:')).join('|') : '', room = Math.round((rowsH - foot) / 10) * 10;
  // (`whole`: every event of it, for the years there are; `story`: what the rows show, which is only those found when that is asked.)
  const alone = only && !!foundSet && !asList, tell = (these: boolean) => storyOf(world, allHere(), { filter: eventFilterSet(), chapter: chapterNow(), folded: new Set(store.collapsed), room, found: foundSet, only: these, widths }, `${s.branch}|${s.spaceId}|${s.fontsLoaded}|${s.engine ? 1 : 0}`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const whole = useMemo(() => tell(false), [evKey, shownKey, folds, room, foundSet, s.fontsLoaded]), story = useMemo(() => (alone ? tell(true) : whole), [whole, alone]);
  const byChapter = useMemo(() => new Map(story.chapters.map((c) => [c.id, c])), [story]), sort = s.timelineSort;
  const asked = useMemo(() => { if (!narrowed) return null; const all = [...story.items.values(), ...story.waits], shown = all.filter((q) => foundSet!.has(q.id)); return { shown: shown.length, all: all.length, besides: shown.filter((q) => !narrowed.now.has(q.id)).length }; }, [narrowed, story, foundSet]);
  // (D689) Written like an outline: where a new event is being written.
  const [writes, setWriting] = useState<WritingNow | null>(null), writing = useMemo(() => writes && stillThere(writes), [writes, evKey]);
  // (When things were made and changed is read in the background after a project is opened.)
  const diary = asList && fromDiary() ? workLog().version : 0;
  // (D690) Under their chapters, or under their types, their statuses, the periods they begin in.
  const grouped = asList ? groupNow() : 'chapter', listed = useMemo(() => {
    if (!asList) return null;
    const items = [...story.items.values(), ...story.waits], own = grouped === 'chapter';
    return linesOf({ ...(own ? chaptersFor(world, eventFilterSet()) : groupsFor(world, grouped, items, cal)), items, write: writing, adds: !grouped.startsWith('period:'), folded: new Set(store.collapsed), entered: own ? chapterNow() : null, keep: foundSet && ((x) => foundSet.has(x.id)), sort, value: valueOf(sort.by), drawn: drawnTest(world) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asList, grouped, story, evKey, shownKey, listFolds, foundSet, sort, writing, diary]), listNow = useRef<List | null>(null);
  listNow.current = listed;
  const rowsOf: ReadonlyMap<string, Chapter> = listed?.rows ?? byChapter, short_ = useMemo(() => (listed ? new Map([...story.items.values()].map((x) => [x.id, nameWidth(x.name, 12, 400)])) : null), [listed, story, s.fontsLoaded]);
  /** The chapter a row belongs to (as a list: the heading it stands under). */
  const chapterOf = (row: string): string => listed?.lines[listed.at.get(row) ?? -1]?.chapter ?? row;

  // ---- where everything lies: laid for the zoom, over the whole story; what is chosen by the years in view waits until the hands rest
  const { start, end } = s.timeline, px = w / (end - start), k = Number(px.toPrecision(9)), origin = whole.span?.from ?? 0, x = (y: number) => (y - start) * px;
  const fit = whole.span ? yearsToFit(whole.span.from, whole.span.to, whole.span.hours) : null, long = fit ? (fit.end - fit.start) * k : 0, wide = long <= w + 1 ? w : w + aside, right = Math.round(fit ? (fit.end - origin) * k + Math.max(0, wide - long) : wide) - EDGE;
  const scale = useMemo((): Scale => ({ origin, k, right }), [origin, k, right]);
  const busy = useRef(false), rested = useRef(0), was = useRef<Kept | null>(null), anchor = useRef<{ id: string; off: number } | null>(null), [rest, setRest] = useState(0);
  const laid = useMemo(() => listed ? listRows(listed, scale, start, start + w / px, (x) => short_!.get(x.id) ?? 0) : layRows(story.chapters, { scale, from: start, to: start + wide / px, room: Math.max(60, rowsH - foot), low, was: busy.current ? was.current : null }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [story, listed, scale, start, end, rowsH, foot, low, rest]);
  if (!busy.current && !listed) was.current = laid.kept;
  const settle = () => { if (hold.current) { rested.current = window.setTimeout(settle, REST); return; } busy.current = false; setRest((n) => n + 1); };
  const stir = (y = rowsH / 2) => {
    window.clearTimeout(rested.current);
    if (!busy.current) { busy.current = true; const r = now.current.laid.rows.find((q) => y + now.current.scroll < q.y + q.h); anchor.current = r ? { id: r.id, off: r.y - now.current.scroll } : null; }
    rested.current = window.setTimeout(settle, REST);
  };
  useEffect(() => () => window.clearTimeout(rested.current), []);

  // ---- the rows' own place: scrolled, and with the planned events under them (in Plan; and in Work while the plan guides)
  const scrollKey = asList ? 'tl:list' : `tl:${page}`, [, scrolledTo] = useState(0), scroll = scrolls.get(scrollKey) ?? 0, setScroll = (n: number) => { if (scrolls.get(scrollKey) === n) return; scrolls.set(scrollKey, n); scrolledTo((k) => k + 1); }, under = plan ? 0 : foot;
  const { frame: planned, least, some } = usePlanRows({ w, start, end, ruler: 0, room: rowsH, tall: laid.height + under, scroll }), withPlan = plan || (guided && some);
  const most = Math.max(0, laid.height + under - rowsH + (withPlan ? least : 0)), scrolled = Math.min(scroll, most), shownH = withPlan ? Math.max(0, planned.top) : rowsH, cut = withPlan && laid.height + under - scrolled > shownH + 0.5;
  // (The row that was under the hand stays there when the rows settle.)
  useLayoutEffect(() => {
    const a = anchor.current, r = a && laid.rows.find((q) => q.id === a.id);
    anchor.current = null;
    if (r && most > 0) { const to = Math.max(0, Math.min(most, r.y - a.off)); if (Math.abs(to - scrolled) > 0.5) setScroll(to); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rest]);
  // (As a list: the heading of the lines at the top stays there.)
  const stays = useMemo(() => listed && headingOver(listed, scrolled), [listed, scrolled]);
  useEffect(() => timelineThere(), []);
  // (Arranged too low for its corner, the small map is not drawn at all.)
  useLayoutEffect(() => { cornerHasRoom(!studio || full); return () => cornerHasRoom(true); }, [studio, full]);

  // ---- how it looks
  const chosen = s.chosen('event'), chosenKey = chosen.join(), chosenSet = useMemo(() => new Set(chosenKey ? chosenKey.split(',') : NONE), [chosenKey]), problems = s.problemEvents(), problemKey = [...problems.keys()].join();
  const litWho = s.timelineLit ?? (s.selection?.kind === 'entity' ? s.selection.id : null), byType = s.timelineBarsBy === 'type';
  const lit = useMemo(() => { if (!litWho) return null; const out = new Set<string>(); for (const [id, f] of eventFacts(world)) if (f.involves.includes(litWho)) out.add(id); return out; },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [litWho, evKey]);
  const heldKey = moving?.events ? [...moving.events.keys()].join() : '';
  const look = useMemo(() => {
    const drawn = drawnTest(world), held = new Set(heldKey ? heldKey.split(',') : NONE), bad = new Set(problemKey ? problemKey.split(',') : NONE), made = new Set(fresh);
    return (e: Item): ItemLook => ({ drawn: drawn(e.id), chosen: chosenSet.has(e.id) || made.has(e.id), recorded: s.recordEventId === e.id, problem: bad.has(e.id), faded: foundSet ? !foundSet.has(e.id) : !!lit && !lit.has(e.id), held: held.has(e.id) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evKey, chosenSet, s.recordEventId, problemKey, foundSet, lit, heldKey, freshKey]);
  const dimmed = useMemo(() => (!foundSet && lit ? (id: string) => !lit.has(id) : null), [foundSet, lit]);
  const [colour, also] = useMemo(() => {
    const up = new Map(chapterTree(world).map((n) => [n.id, n.parent])), within = (id: string, of: string) => { for (let p: string | null = id; p; p = up.get(p) ?? null) if (p === of) return true; return false; };
    return [(ch: Chapter, e: Item) => (byType ? typeColor(world, e.e.type_id) ?? PLAIN : ch.tints?.get(e.id) ?? ch.colour), (ch: Chapter, e: Item) => (e.of.length < 2 && ch.id === e.of[0] ? NONE : e.of.filter((id) => id !== ch.id && !(ch.open === false && within(id, ch.id))).map((id) => world.get('event_group', id)?.color ?? '#8b929c'))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evKey, byType]);
  const flags = useMemo(() => {
    const facts = eventFacts(world);
    // (Something of it can be seen on a map: land that changes hands, or a place it happens at.)
    return (e: Item): CardFlags => { const l = look(e); return { drawn: l.drawn, pictured: e.land > 0 || ((facts.get(e.id)?.drawn ?? 0) > 0 && !!eventsFrame(`event:${e.id}`, [e.id]).box), chosen: !!l.chosen, faded: !!l.faded, recorded: !!l.recorded, problem: !!l.problem }; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const splits = useMemo(splitsNow, [evKey]), chapterSel = s.selection?.kind === 'chapter' ? s.selection.id : null, periodSel = s.selection?.kind === 'period' ? s.selection.id : null;
  /** The row of what is chosen: a chapter's, or in a list by periods that one's. */
  const headSel = grouped === 'chapter' ? chapterSel : grouped.startsWith('period:') && periodSel ? `period:${periodSel}` : null;
  const bands = useMemo(() => [...chosenSet].slice(0, 50).flatMap((id) => { const e = story.items.get(id); return e ? [{ a: e.ys, b: e.ye }] : []; }), [chosenSet, story]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const waitColour = useMemo(() => (e: Item): string => (byType ? typeColor(world, e.e.type_id) ?? PLAIN : world.get('event_group', homeChapter(world, e.id) ?? '')?.color ?? (chapterTree(world).length ? LOOSE : PLAIN)), [evKey, byType]);
  // (The lines of those chosen that have no date yet: nothing but their line says it on the years.)
  const litLines = useMemo(() => new Set(story.waits.filter((q) => chosenSet.has(q.id)).map((q) => lineId(q.id))), [story, chosenSet]);
  const dpr = window.devicePixelRatio || 1, shift = Math.round(xOf(scale, start) * dpr) / dpr;
  const v = useMemo((): RowsView => ({ w, h: shownH, start, end, scale, shift, scroll: scrolled, laid, chapters: rowsOf, items: story.items, look, colour, also, chapter: headSel, splits, bands, ...(listed ? { list: true, lit: litLines, top: stays && { row: laid.rows[listed.at.get(stays.line.id)!], y: stays.y } } : {}) }), [w, shownH, start, end, scale, shift, scrolled, laid, rowsOf, listed, litLines, stays, story, look, colour, also, headSel, splits, bands]);
  const now = useRef(v);
  now.current = v;
  const ready = (c: HTMLCanvasElement | null, h: number) => {
    if (!c) return null;
    const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr)), g = c.getContext('2d')!;
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return g;
  };
  useLayoutEffect(() => {
    const g = ready(ground.current, rowsH), t = ready(still.current, rowsH);
    if (g) paintGround(g, v, rowsH);
    if (t) paintRows(t, v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, rowsH, dpr, s.fontsLoaded]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { const g = ready(ruler.current, yearsH); if (g) paintYears(g, w, yearsH, start, end); }, [w, yearsH, start, end, dpr, evKey, s.fontsLoaded]);
  const pointed = useRef<{ id: string; ch: string } | null>(null), paint = () => { const g = ready(live.current, rowsH); if (g) paintHeld(g, now.current, moving, plan ? null : pointed.current); };
  useLayoutEffect(paint);

  // ---- dates and places
  const changed = s.changeTimes(), snaps = useMemo(() => [...[...story.items.values()].flatMap((e) => (e.ye > e.ys ? [e.ys, e.ye] : [e.ys])), ...changed.map(toApproxYear)].sort((a, b) => a - b), [story, changed]);
  const yearAt = (at: number) => start + at / px, timeAt = (y: number): Instant => dateAt(y, 1 / px), near = (y: number, e: { altKey: boolean }) => (s.timelineSnap && !e.altKey ? snap(y, snaps, CATCH / px) : y);
  const dateUnder = (at: number, e: { altKey: boolean }) => timeAt(near(yearAt(Math.max(0, Math.min(w, at))), e));
  const place = (e: { clientX: number; clientY: number }): [number, number] => { const r = area.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  /** Which part of it something is on; and the place on the band of periods. */
  const partOf = (t: EventTarget | null): Over => (band.current?.contains(t as Node) ? 'periods' : years.current!.contains(t as Node) ? 'years' : 'rows');
  const onBand = (e: { clientX: number; clientY: number }) => { const f = bandHand.current!.frame(); return [f, e.clientX - f.left, e.clientY - f.top] as const; };
  const isChosen = (id: string) => chosenSet.has(id), at = (px0: number, y: number): On => (y >= 0 && y < shownH ? whatAt(now.current, px0, y, isChosen) : { on: 'nothing', row: null });
  const show = (a: number, b: number) => { if (b - a >= 1e-12 && b - a <= 5e13) store.setLive({ timeline: { start: a, end: b } }); };
  const zoomBy = (f: number, on = w / 2) => { const { start: a, end: b } = store.timeline, len = Math.max(1e-12, Math.min(5e13, (b - a) * f)), mid = a + (on / w) * (b - a), na = mid - (on / w) * len; stir(); show(na, na + len); };
  const scrollBy = (d: number) => { const to = Math.max(0, Math.min(most, scrolled + d)); if (to !== scrolled) flushSync(() => setScroll(to)); };
  /** The years brought to an event at the same zoom. */
  const goTo = (id: string) => { const e = story.items.get(id), len = end - start; if (e) store.set({ timeline: { start: e.ys - len / 4, end: e.ys + (3 * len) / 4 } }); };
  const span = chosen.length > 1 ? spanOf(chosen.map((id) => moving?.events?.get(id) ?? yearsOf(id)).filter((q): q is Years => !!q)) : null;
  const stretchSide = (at_: number): 'start' | 'end' | null => { if (!span || span.b - span.a < 1e-6) return null; const a = x(span.a), b = x(span.b); return at_ >= b - 14 && at_ <= b + 4 ? 'end' : at_ >= a - 4 && at_ <= a + 14 ? 'start' : null; };

  const begun = allHere().length > 0;

  // ---- the hand (`byHand`: the event it chose here, which is in sight already)
  const byHand = useRef<string | null>(null), cursor = (c: string) => { for (const el of [area.current, years.current, band.current]) if (el && el.style.cursor !== c) el.style.cursor = c; };
  const quiet = () => { window.clearTimeout(waiting.current); setCard(null); lightChange(null); };
  const drop = () => { if (hold.current?.is === 'period') bandStops(); hold.current = null; setMoving(null); };
  /** (Over the rows, but no part of them.) */
  const OVER = '.on-map, .tl-add, .tl-start, .tl-names-foot';
  // (D686) An event's boxes, open where it stands; a press beside them closes them, and does nothing more on an empty place.
  const pressed = useRef(-1), closeBoxes = (_: string | null, press = -1) => { pressed.current = press; setBoxes(null); };
  const write = (of: Boxed, y: number) => { quiet(); setBoxes({ of, y: y + scrolled }); };
  /** Where a new one at a height goes: into the chapter of that row; (D690) in a list by something else: beside the event on that line, and under its heading. */
  const newAt = (y: number): Pick<Extract<Boxed, { start: Instant }>, 'into' | 'as'> => {
    if (grouped === 'chapter' || !listed) { const id = chapterAt(y); return id ? { into: { id } } : {}; }
    const l = listed.lines[lineAt(listed, y + scrolled)], id = l?.event ? homeChapter(world, l.event.id) : null;
    return { ...(id ? { into: { id } } : {}), ...(l ? { as: madeUnder(l.chapter) } : {}) };
  };
  function down(e: PointerEvent) {
    const t = e.target as HTMLElement, part = partOf(t), onYears = part === 'years', [px0, y] = place(e), closed = e.timeStamp === pressed.current || boxClosedBy(e);
    pressed.current = -1;
    if (t.closest(`button, input, .tl-scroll, ${OVER}`)) return;
    if (closed && !planning() && part === 'rows' && e.button === 0 && at(px0, y).on === 'nothing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    quiet();
    if (planning()) { planDown(e, px0, y, part); return; }
    const asks = asksMenu(e), hand = e.button === 0 && spaceHeld(), on = part === 'rows' ? at(px0, y) : null, add = e.ctrlKey || e.metaKey;
    if (hand) spaceUsed();
    // (D524, timeline-113) Shift on an event adds it to those chosen, as Ctrl does; Shift elsewhere drags the view.
    if (e.button === 0 && !asks && !hand && on?.on === 'event' && (add || e.shiftKey)) { store.pick('event', on.id, { ctrlKey: true }, []); return; }
    if (e.button !== 0 || asks || hand || e.shiftKey) { hold.current = { is: 'slide', x: px0, y, start, end, scroll: scrolled, menu: asks, far: false, on, over: part }; return; }
    if (part === 'periods') { const [f, bx, by] = onBand(e); hold.current = { is: 'period' }; bandDown(f, bx, by, e); return; }
    if (onYears) {
      const side = stretchSide(px0);
      if (side && span) { hold.current = { is: 'stretch', side, x: px0, a: span.a, b: span.b, items: spans(chosen), after: side === 'end' && s.timelineRipple ? eventsAfter(span.b, chosen) : [], to: null }; return; }
      hold.current = { is: 'date' }; store.setTime(dateUnder(px0, e)); return;
    }
    if (on?.on === 'event') {
      const own = yearsOf(on.id)!, mode = on.side === 'start' ? 'start' : on.side ? 'end' : 'move';
      // Moved, it takes the others chosen with it; with "Move later events too", those after it too (D245).
      const group = spans(mode === 'move' && chosen.length > 1 && isChosen(on.id) ? chosen : [on.id]), after = s.timelineRipple && mode !== 'start' ? eventsAfter(mode === 'end' ? own.ye ?? own.ys : Math.min(...group.map((g) => g.ys)), group.map((g) => g.id)) : [];
      hold.current = { is: 'event', id: on.id, mode, x: px0, y, row: on.row.id, from: { ys: own.ys, ye: own.ye ?? own.ys }, group, after, to: null, at: own.ys, across: false, into: null };
    } else if (on?.on === 'count') hold.current = { is: 'count', x: px0, y, ids: on.ids };
    else hold.current = { is: 'box', x0: px0, y0: y, base: add ? chosen : [], far: false };
  }
  function move(e: PointerEvent) {
    const [px0, y] = place(e), d = hold.current;
    if (d?.is === 'plan' || (!d && planning())) { if (d) timeMove(planned, px0, y); planOver(px0, y); return; }
    if (!d) { if ((e.target as HTMLElement).closest(OVER)) leaves(); else over(e, px0, y); return; }
    if (d.is === 'date') store.setTime(dateUnder(px0, e), true);
    else if (d.is === 'period') { if (bandHand.current) { const [f, bx, by] = onBand(e); cursor(bandMove(f, bx, by, e)); } }
    else if (d.is === 'slide') {
      if (!d.far && Math.hypot(px0 - d.x, y - d.y) < FAR) return;
      d.far = true; cursor('grabbing');
      const by = ((px0 - d.x) / w) * (d.end - d.start);
      stir(d.y);
      if (most) setScroll(Math.max(0, Math.min(most, d.scroll - (y - d.y))));
      show(d.start - by, d.end - by);
    } else if (d.is === 'box') {
      if (!d.far && Math.abs(px0 - d.x0) < 3 && Math.abs(y - d.y0) < 3) return;
      d.far = true;
      setMoving({ box: { x0: d.x0, y0: d.y0, x1: px0, y1: y } });
    } else if (d.is === 'event') {
      // (Up or down onto another chapter's row, D209: it goes into that chapter, with the others chosen.)
      const row = d.mode === 'move' && y >= 0 && y < shownH ? now.current.laid.rows.find((r) => y + scrolled >= r.y && y + scrolled < r.y + r.h) : undefined, own_ = chapterOf(d.row), into = row && chapterOf(row.id) !== own_ && (!listed || Math.abs(y - d.y) > 20) && (grouped === 'chapter' || takesEvents(chapterOf(row.id))) ? chapterOf(row.id) : null;
      if (!d.to && Math.abs(px0 - d.x) < FAR && Math.abs(y - d.y) < 6) return;
      d.across ||= Math.abs(px0 - d.x) >= FAR; d.into = into;
      const by = d.across ? (px0 - d.x) / px : 0, { ys, ye } = d.from;
      const own = d.mode === 'end' ? { ys, ye: Math.max(ys, near(ye + by, e)) } : d.mode === 'start' ? { ys: Math.min(ye, near(ys + by, e)), ye } : (() => { const to = d.across ? near(ys + by, e) : ys; return { ys: to, ye: ye + to - ys }; })();
      const dy = d.mode === 'end' ? own.ye - ye : own.ys - ys, to = new Map<string, Years>([[d.id, own]]), along = (g: Span) => to.set(g.id, { ys: g.ys + dy, ye: (g.ye ?? g.ys) + dy });
      if (d.mode === 'move') d.group.filter((g) => g.id !== d.id).forEach(along);
      if (d.mode !== 'start') d.after.forEach(along);
      d.to = to; d.at = d.mode === 'end' ? own.ye : own.ys;
      cursor(d.mode === 'move' ? 'grabbing' : 'ew-resize');
      setMoving({ events: to, at: d.at, says: cal.format(timeAt(d.at), 'day'), into });
    } else if (d.is === 'stretch') {
      if (d.to === null && Math.abs(px0 - d.x) < 3) return;
      // The end held goes where it is dragged (not past the other); the events chosen in proportion, those after along.
      const anchorY = d.side === 'end' ? d.a : d.b, from = d.side === 'end' ? d.b : d.a, day = 1 / 365.2425, to = d.side === 'end' ? Math.max(anchorY + day, near(yearAt(px0), e)) : Math.min(anchorY - day, near(yearAt(px0), e)), f = (to - anchorY) / (from - anchorY), all = new Map<string, Years>();
      d.to = to;
      for (const i of d.items) { const a = anchorY + (i.ys - anchorY) * f; all.set(i.id, { ys: a, ye: i.ye === null ? a : anchorY + (i.ye - anchorY) * f }); }
      for (const i of d.after) all.set(i.id, { ys: i.ys + to - from, ye: (i.ye ?? i.ys) + to - from });
      setMoving({ events: all, at: to, says: cal.format(timeAt(to), 'day') });
    }
  }
  function up(e: PointerEvent) {
    const [px0, y] = place(e), d = hold.current;
    hold.current = null;
    if (planning()) {
      if (d?.is === 'plan') timeUp(planned, px0, y);
      planOver(px0, y);
      if (d?.is === 'slide' && d.menu && !d.far) timeMenu(e, planned, px0, y);
      return;
    }
    if (!d) return;
    setMoving(null);
    if (d.is === 'slide') { if (d.menu && !d.far) { if (d.over === 'periods' && bandHand.current) { const [f, bx, by] = onBand(e); bandMenu(e, f, bx, by); } else menuAt(e, px0, d.on, d.over); } }
    else if (d.is === 'period') { if (bandHand.current) bandUp(onBand(e)[0]); else drop(); }
    else if (d.is === 'count') { if (Math.hypot(px0 - d.x, y - d.y) < FAR) listOf(e, d.ids); }
    else if (d.is === 'box') boxed(e, d, px0, y);
    else if (d.is === 'stretch') { if (d.to !== null) stretchEvents(d.items.map((i) => i.id), d.side, timeAt(d.to), d.after); }
    else if (d.is === 'event') {
      if (!d.to) { byHand.current = d.id; chooseEvent(d.id); }
      else {
        const own = d.to.get(d.id)!, ids = d.group.map((g) => g.id);
        if (d.into) { if (grouped === 'chapter') intoChapter(ids, chapterOf(d.row), d.into); else putUnder(ids, d.into); }
        if (d.across) { if (d.mode === 'move') moveEvents(d.id, ids, timeAt(own.ys), d.after); else pullEvent(d.id, d.mode, timeAt(d.at), d.after); }
        if (ids.length === 1) store.set({ selection: { kind: 'event', id: d.id }, multi: null });
      }
    }
    over(e, px0, y);
  }
  function boxed(e: PointerEvent, d: Extract<Hold, { is: 'box' }>, px0: number, y: number) {
    // A click on an empty place: the date there, and what was chosen let go.
    if (!d.far) { if (!d.base.length) store.set({ selection: null, multi: null, designAll: null }); store.setTime(dateUnder(d.x0, e)); return; }
    const ids = [...new Set([...d.base, ...eventsIn(now.current, d.x0, d.y0, px0, y)])];
    if (ids.length) { store.set({ multi: { kind: 'event', ids }, selection: { kind: 'event', id: ids[ids.length - 1] } }); return; }
    // (D520, timeline-38) A drag over empty time that caught no event: a new event over the span dragged, offered.
    if (Math.abs(px0 - d.x0) < 6) return;
    const xa = Math.min(d.x0, px0), a = timeAt(yearAt(xa)), b = timeAt(yearAt(Math.max(d.x0, px0)));
    openMenu(e, [{ label: `New event from ${cal.format(a, 'day')} to ${cal.format(b, 'day')}`, testId: 'timeline-new-span', run: () => { store.setTime(a); write({ start: a, end: b, ...newAt(d.y0) }, d.y0); } },
      { label: 'New period over it', testId: 'period-new-span', run: () => newPeriodOver(a, b) }]);
  }
  /** The chapter whose row is at a height (null: none, or the unsorted). */
  const chapterAt = (y: number): string | null => { const r = now.current.laid.rows.find((q) => y + scrolled >= q.y && y + scrolled < q.y + q.h), id = r && chapterOf(r.id); return id && id !== UNSORTED ? id : null; };
  /** Events with no room for their names, as a list: each with its date, and closer in to all of them. */
  function listOf(e: { clientX: number; clientY: number; preventDefault: () => void }, ids: readonly string[]) {
    const all = ids.map((id) => story.items.get(id)).filter((q): q is Item => !!q).sort((a, b) => a.ys - b.ys), a = Math.min(...all.map((q) => q.ys)), b = Math.max(...all.map((q) => q.ys));
    const closer = () => { const f = yearsToFit(a, b, all.some((q) => q.e.start_ms !== 0)), pad = (f.end - f.start) * 0.12; store.set({ timeline: { start: f.start - pad, end: f.end + pad } }); };
    openMenu(e, [{ label: 'Zoom to them', testId: 'tl-count-zoom', run: closer }, 'divider',
      ...all.map((q): MenuItem => ({ label: q.name, note: whenSays(fromStore(q.e.start_day, q.e.start_ms), q.e.end_day === null ? null : fromStore(q.e.end_day, q.e.end_ms ?? 0), cal, q.e.precision, true), checked: isChosen(q.id) || undefined, testId: `tl-count-${q.name}`, run: () => chooseEvent(q.id) }))], `${all.length} events`);
  }
  function menuAt(e: PointerEvent | MouseEvent, px0: number, on: On | null, over: Over = 'rows') {
    const t = timeAt(yearAt(px0)), y = Math.min(shownH, place(e)[1]), here: MenuItem[] = [
      { label: `New event on ${cal.format(t, 'day')}`, testId: 'timeline-new-event', run: () => { store.setTime(t); write({ start: t, ...newAt(y) }, y); } },
      { label: 'Go to the date clicked', run: () => store.setTime(t) },
      // (D687) By the ruler, for a timeline with no line of periods to draw on.
      ...(over === 'years' ? ['divider' as const, { label: 'New period from here on', testId: 'period-new', run: () => newPeriodHere('', t) }, ...(periods(world).length && !periodsShown() ? [{ label: 'Show the periods', testId: 'periods-show', run: () => showPeriods(true) }] : [])] : []),
    ];
    if (on?.on === 'count') { listOf(e, on.ids); return; }
    if (on?.on !== 'event') { openMenu(e, here); return; }
    const id = on.id;
    // (On one of several chosen: the menu for all of them, D245.)
    if (chosen.length > 1 && isChosen(id)) { openMenu(e, [...eventMenu(world, chosen), 'divider', ...here], `${chosen.length} events`); return; }
    openMenu(e, [...eventMenu(world, [id]), ...within(id, on.row.id), 'divider', ...here], world.get('event', id)?.name);
  }
  /** (D518, scale-2) Inside a longer one only by its dates: taken out of it. `row`: the row it is in. */
  function within(id: string, row: string): MenuItem[] {
    if (grouped !== 'chapter') return [];
    const holder = rowsOf.get(row)?.inside?.get(id), longer = holder ? world.get('event', holder) : null;
    if (longer) return ['divider', { label: `Not inside “${longer.name}”`, testId: 'event-apart', run: () => store.execute((wd) => cmd.setEventApart(wd, id, true)) }];
    return cmd.eventApart(world.get('event', id)?.presentation) ? ['divider', { label: 'Inside longer events again', testId: 'event-inside', run: () => store.execute((wd) => cmd.setEventApart(wd, id, false)) }] : [];
  }
  function twice(e: MouseEvent) {
    const t = e.target as HTMLElement, [px0, y] = place(e);
    if (planning() || t.closest(`button, input, .tl-scroll, ${OVER}`)) return;
    const part = partOf(t);
    if (part === 'periods') { const [f, bx, by] = onBand(e); bandTwice(f, bx, by); return; }
    if (part === 'years') { fitYears(); return; }
    const on = at(px0, y);
    if (on.on === 'count') return;
    // (D520, timeline-56, D686) An event: its name, its dates and its chapter ready for typing over its card.
    if (on.on === 'event') { renameEvent(on.id); return; }
    // (D518, timeline-19) An empty place: an event made right there, in the chapter of that row. (D689) Beside one with no date yet: that is its date.
    const d = timeAt(yearAt(px0)), waits = on.row && listed?.lines[listed.at.get(on.row.id) ?? -1]?.event;
    if (waits?.waits) { if (giveDate(waits.id, dateUnder(px0, e))) store.set({ selection: { kind: 'event', id: waits.id }, multi: null }); return; }
    store.setTime(d);
    write({ start: d, ...newAt(y) }, y);
  }
  // An event there is, changed in place.
  const over_ = useRef<(id: string, date?: boolean) => boolean>(() => false);
  over_.current = (id, date) => {
    if (!listed) { const p = placeOf(now.current, id); if (p) write({ id }, p.y0 - scrolled); return !!p; }
    // (As a list: its name, on its line, opened to and brought into sight.)
    if (listed.home(id) === undefined) return false;
    const shut = listed.way(id).filter((q) => store.collapsed.includes(q));
    if (shut.length) flushSync(() => store.set({ collapsed: store.collapsed.filter((q) => !shut.includes(q)) }));
    acts.current.near(id); acts.current.edit?.(id, date);
    return true;
  };
  useEffect(() => { opensBoxes((id, date) => over_.current(id, date)); return () => opensBoxes(null); }, []);
  /** As a list: under the line chosen; else after the last of the chapter gone into, or of the one looked at. */
  const writeInList = () => {
    const sel = store.selection, own = sel?.kind === 'event' ? listed!.at.get(lineId(sel.id)) : sel?.kind === 'chapter' ? listed!.at.get(sel.id) : sel?.kind === 'period' ? listed!.at.get(`period:${sel.id}`) : undefined;
    const looked = (grouped === 'chapter' ? chapterNow() : null) ?? listed!.lines[Math.min(listed!.lines.length - 1, lineAt(listed!, scrolled + (shownH - under) / 2))]?.chapter ?? (grouped === 'chapter' ? UNSORTED : `${grouped.split(':')[0]}:`);
    if (own !== undefined) { acts.current.writeUnder(listed!.lines[own].id); return; }
    acts.current.write({ chapter: looked, under: null, below: listed!.level(looked, null).at(-1) ?? null, said: false });
  };
  /** A new one at the date viewed, in the row of the chapter chosen or gone into. */
  const writeHere = () => {
    if (listed && begun) { writeInList(); return; }
    const r = laid.rows.find((q) => q.id === (chapterSel ?? chapterNow())), off = nowYear < start || nowYear > end, y = r ? r.y + r.line - scrolled : 60;
    if (off) bring();
    if (y < 0 || y > shownH - 60) setScroll(Math.max(0, Math.min(most, scrolled + y - 60)));
    setBoxes({ of: { start: dayViewed(), into: r && r.id !== UNSORTED ? { id: r.id } : undefined }, y: scrolled + y });
  };

  // ---- pointed at: the event's places on the small map, and what it changed on a card
  const waiting = useRef(0), pointedKey = useRef(''), [wanted, setWanted] = useState(false), land = useLand(wanted), landNow = useRef(land);
  landNow.current = land;
  function over(e: { clientX: number; clientY: number; target?: EventTarget | null }, px0: number, y: number) {
    const r = bandH ? band.current?.getBoundingClientRect() : undefined, onPeriods = !!r && !!bandHand.current && e.clientY >= r.top && e.clientY < r.bottom && px0 >= 0;
    if (onPeriods) {
      const [f, bx, by] = onBand(e), q = bandOver(f, bx, by);
      if (pointedKey.current || pointed.current) leaves();
      cursor(q.cursor); bandHand.current!.point(q.id);
      if (band.current!.title !== q.says) band.current!.title = q.says;
      return;
    }
    bandHand.current?.point(null);
    const onYears = y < 0, on = onYears ? null : at(px0, y), event = on?.on === 'event' ? on : null, side = onYears ? stretchSide(px0) : null;
    cursor(side || event?.side ? 'ew-resize' : event ? 'grab' : on?.on === 'count' ? 'pointer' : 'default');
    pointed.current = event ? { id: event.id, ch: event.row.id } : null;
    paint();
    if (studio && store.timelineHover !== (event?.id ?? null)) store.set({ timelineHover: event?.id ?? null });
    const key = event && event.part !== 'card' ? event.id : on?.on === 'count' ? `n:${on.ids[0]}` : '';
    if (key === pointedKey.current) return;
    pointedKey.current = key;
    window.clearTimeout(waiting.current);
    if (!key) { if (card) quiet(); return; }
    if (event) setWanted(true);
    waiting.current = window.setTimeout(() => {
      const says: CardSays | null = event ? eventSays(event.id, landNow.current, null) : on?.on === 'count' ? { title: `${on.ids.length} ${on.ids.length === 1 ? 'event' : 'events'}`, when: '', lines: [...on.ids.slice(0, 6).map((id) => story.items.get(id)?.name ?? ''), ...(on.ids.length > 6 ? [`and ${on.ids.length - 6} more`] : [])], foot: 'Click: the list; or closer in to all of them', lit: null } : null;
      setCard(says && { x: e.clientX, y: e.clientY, says });
      lightChange(says?.lit ?? null);
    }, card ? 0 : 350);
  }
  // (D688) What the List's lines ask of the page. Its places on the small map come once the hand rests on one.
  const acts = useRef<ListActs>({} as ListActs), resting = useRef(0);
  Object.assign(acts.current, {
    byHand: (id) => { byHand.current = id; },
    menu: (e, id) => {
      const many = chosen.length > 1 && isChosen(id), ids = many ? chosen : [id], places = placeItems(listed!, ids);
      openMenu(e, [...eventMenu(world, ids), 'divider', ...(many ? [] : [{ label: 'New event under it', shortcut: 'Enter', testId: 'list-write-under', run: () => acts.current.writeUnder(lineId(id)) } satisfies MenuItem]), ...places], many ? `${chosen.length} events` : world.get('event', id)?.name);
    },
    near: (id) => nearLine(lineId(id)),
    // (While something is looked for, only what answers has a line: a new one would not.)
    write: (at) => { if (at) { if (store.timelineFind) store.set({ timelineFind: '' }); if (listNow.current) openTo(listNow.current, at); } setWriting(at); },
    writeUnder: (id) => {
      if (acts.current.flush?.() === false) return;
      if (store.timelineFind) store.set({ timelineFind: '' });
      // (What was being written is made first, and has its line.)
      flushSync(() => {});
      const list = listNow.current, l = list?.lines[list.at.get(id) ?? -1];
      if (list && l) acts.current.write(writingAt(list, l));
    },
    written: (ids, next) => { if (ids.length > 1 || !saidIfHidden(ids[0])) light(ids); acts.current.write(next); },
    point: (id) => {
      if ((pointed.current?.id ?? null) === id) return;
      pointed.current = id ? { id, ch: lineId(id) } : null;
      paint();
      window.clearTimeout(resting.current);
      resting.current = window.setTimeout(() => { if (store.timelineHover !== id) store.set({ timelineHover: id }); }, id ? 150 : 50);
    },
    scrollBy,
  } satisfies ListActs);
  useEffect(() => () => window.clearTimeout(resting.current), []);
  function nearLine(id: string) { const l = listed?.lines[listed.at.get(id) ?? -1], room_ = shownH - under; if (l) setScroll(Math.max(0, Math.min(most, l.y - HEADING < scrolled ? l.y - HEADING : l.y + l.h > scrolled + room_ ? l.y + l.h - room_ : scrolled))); }
  // (D689) One dragged off the strip of those with no date yet: over the years it lands on a date, in its own chapter's row; one in no chapter goes into that of the row it is let go on.
  const trayActs = useRef<TrayActs>({} as TrayActs), rowFor = (chapter: string | null): string => { const up = new Map(chapterTree(world).map((n) => [n.id, n.parent])); for (let q = chapter; q; q = up.get(q) ?? null) if (byChapter.has(q)) return q; return UNSORTED; };
  Object.assign(trayActs.current, {
    at: (e, id) => {
      const [px0, y] = place(e), top_ = years.current!.getBoundingClientRect().top, own = homeChapter(world, id), into = own || y < 0 ? null : chapterAt(y);
      if (px0 < 0 || px0 > w || e.clientY < top_ || y >= shownH) return null;
      const start = dateUnder(px0, e);
      return { start, into, row: rowFor(into ?? own), says: `${cal.format(start, 'day')}${into ? `, into “${world.get('event_group', into)!.name}”` : ''}` };
    },
    hold: (to) => setMoving(to && { at: toApproxYear(to.start), into: to.row }),
    give: (id, to: Landing) => {
      if (to.into) store.beginGesture();
      if (to.into) store.execute((wd) => cmd.moveToChapter(wd, [id], to.into));
      const given = giveDate(id, to.start);
      if (to.into) store.endGesture(false, `Give "${world.get('event', id)?.name}" its date`);
      if (given) setFresh([id]);
    },
  } satisfies TrayActs);
  const leaves = () => { bandHand.current?.point(null); pointedKey.current = ''; pointed.current = null; quiet(); paint(); if (store.timelineHover) store.set({ timelineHover: null }); };
  useEffect(() => () => { window.clearTimeout(waiting.current); lightChange(null); if (store.timelineHover) store.set({ timelineHover: null }); }, []);

  // ---- in Plan (D666, D669): the events rest; the left button plans, the ruler is the date
  function planDown(e: PointerEvent, px0: number, y: number, part: Over) {
    if (e.button === 0 && part !== 'rows') { hold.current = { is: 'date' }; store.setTime(dateUnder(px0, e)); return; }
    const hand = e.button === 0 && spaceHeld(), asks = asksMenu(e);
    if (hand) spaceUsed();
    if (e.button !== 0 || asks || hand || e.shiftKey) { hold.current = { is: 'slide', x: px0, y, start, end, scroll: scrolled, menu: asks && part === 'rows', far: false, on: null, over: part }; return; }
    hold.current = { is: 'plan' };
    timeDown(planned, px0, y, underPlan(px0, y)?.click ?? null);
  }
  /** What of the project is at a place in Plan: what it says, and what a click does (it only shows something). */
  function underPlan(px0: number, y: number): { id: string | null; says: string; click: () => void } | null {
    const on = at(px0, y), e = on.on === 'event' ? world.get('event', on.id) : undefined;
    if (e) return { id: e.id, says: `${e.name} · Click: to its date`, click: () => store.setTime(fromStore(e.start_day, e.start_ms)) };
    if (on.on !== 'count') return null;
    const ys = on.ids.map((id) => story.items.get(id)!.ys), f = yearsToFit(Math.min(...ys), Math.max(...ys));
    return { id: null, says: `${on.ids.length} events · Click: closer in`, click: () => store.set({ timeline: f }) };
  }
  function planOver(px0: number, y: number) {
    const on = y >= 0 && y < rowsH, of = on ? underPlan(px0, y) : null;
    if (!on && !hold.current) timeLeaves();
    cursor(on || hold.current ? timeHover(planned, px0, y, of?.says ?? null) : 'default');
    if (studio && store.timelineHover !== (of?.id ?? null)) store.set({ timelineHover: of?.id ?? null });
  }

  // ---- the wheel, the toolbar's height, the keys
  useEffect(() => {
    const el = root.current!, wheel = (e: WheelEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('.tl-head, .tl-corner, .on-map, .group-popover')) return;
      e.preventDefault();
      const [px0, y] = place(e), [dx, dy] = wheelPixels(e), way = wheelOf(e), { start: a, end: b } = store.timeline, along = (d: number) => { stir(y); show(a + (d / w) * (b - a), b + (d / w) * (b - a)); };
      if (way !== 'pinch') quiet();
      // (Over the List's words: along its columns where they are wider than their room.)
      const lines = px0 < 0 && way !== 'pinch' ? el.querySelector('.tl-lines') : null, across = dx || (way === 'shift' ? dy : 0);
      if (lines && across && t.closest('.tl-lines-room, .tl-heads')) { lines.scrollLeft += across; if (dx && dy && way !== 'shift') scrollBy(dy); }
      else if (px0 < 0 && way !== 'pinch') scrollBy(dy);
      else if (way === 'pinch') zoomBy(zoomFactor(dy, 100), px0);
      else if (way === 'ctrl' || way === 'alt') { const bands_ = t.closest('.tl-periods-in'); if (bands_) bands_.scrollTop += dy; else scrollBy(dy); }
      else if (way === 'shift') along(dx || dy);
      else if (way === 'move') { if (dx) along(dx); if (dy && touchpadOn()) scrollBy(dy); }
      else zoomBy(Math.exp(dy / 300), t.closest('.tl-whole') ? w / 2 : px0);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });
  useLayoutEffect(() => {
    const el = bar.current!, look_ = () => setBarH(el.offsetHeight), ro = new ResizeObserver(() => flushSync(look_));
    look_(); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => { const el = slider.current; if (el && Math.abs(el.scrollTop - scrolled) > 0.5) el.scrollTop = scrolled; });
  useEffect(() => {
    // (Escape while something is dragged: it stays where it was; nothing is changed until it is let go.)
    const esc = (e: KeyboardEvent) => { const d = hold.current; if (e.key !== 'Escape' || !d || d.is === 'date' || d.is === 'plan' || d.is === 'slide') return; e.preventDefault(); e.stopPropagation(); drop(); };
    // (D521, timeline-54, -67) On the Timeline page: F the chosen in view, Home all of it. (F2: `App.tsx`.)
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null, evs = store.chosen('event'), sel = store.selection, p = sel?.kind === 'period' ? period(store.world!, sel.id) : null;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || store.pageNow() !== 'timeline' || store.timelineView !== 'tracks' || t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key.toLowerCase() === 'f' && !e.shiftKey && evs.length) { e.preventDefault(); store.zoomTimelineTo(evs); }
      else if (e.key.toLowerCase() === 'f' && !e.shiftKey && p) { e.preventDefault(); zoomToPeriod(p); }
      else if (e.key === 'Home') { e.preventDefault(); fitYears(); }
    };
    window.addEventListener('keydown', esc, true); window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', esc, true); window.removeEventListener('keydown', key); };
  }, []);

  // ---- the column beside, that comes with a choice and goes with it: the years to where it begins, nothing moved, and back again
  // (Nothing moved on the screen, that is: where other columns gave way too, the years begin that much earlier.)
  const sized = useRef<{ w: number; aside: number; left: number } | null>(null), covered = useRef<{ full: { start: number; end: number }; now: { start: number; end: number } } | null>(null);
  const same = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start === b.start && a.end === b.end;
  const stay = (from: number, to: number, by: number) => { const t = store.timeline, per = (t.end - t.start) / from, a = t.start + by * per; return { start: a, end: a + to * per }; };
  const uncover = (from: number, to: number, by: number) => { const t = store.timeline, c = covered.current, all = store.fittedYears(); covered.current = null; store.yearsStill(store.isFitted() && all ? all : c && same(c.now, t) ? c.full : stay(from, to, by)); };
  useLayoutEffect(() => {
    const left = area.current!.getBoundingClientRect().left, b = sized.current ?? { w: w + aside, aside: 0, left };
    sized.current = { w, aside, left };
    if (b.aside === aside) return;
    if (aside > b.aside) { const full_ = store.timeline, to = stay(b.w, w, left - b.left); covered.current = { full: full_, now: to }; store.yearsStill(to); } else uncover(b.w, w, left - b.left);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, aside]);
  useEffect(() => () => { const z = sized.current; if (z?.aside) uncover(z.w, z.w + z.aside, 0); }, []);

  // ---- what is looked at stays in view: the date when it changes, an event when it is chosen; only as far as it needs
  const nowYear = toApproxYear(s.time), arrived = useRef(false), one = chosen.length === 1 ? chosen[0] : null;
  // (All of it was in view, and nobody has moved the years since: what lies under that column comes into view with all the rest, in the room there is.)
  const allAgain = (year: number): boolean => { const all = store.fittedYears(), is = !!all && store.isFitted() && year >= all.start && year <= all.end; if (is) { covered.current = null; stir(); store.showFitted(all); } return is; };
  useEffect(() => {
    if (!arrived.current) { arrived.current = true; return; }
    if (hold.current) return;
    const { start: a, end: b } = store.timeline, len = b - a;
    if ((nowYear < a || nowYear > b) && !allAgain(nowYear)) store.set({ timeline: { start: nowYear - len / 3, end: nowYear + (2 * len) / 3 } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowYear]);
  const wanting = useRef<string | null>(null);
  const seeIt = (id: string | null, here: boolean) => {
    // (As a list: folded away, it is opened to. One with no date yet is nowhere on the years.)
    if (listed && id && listed.at.has(lineId(id)) && !story.items.has(id)) { if (!here) nearLine(lineId(id)); return; }
    if (listed && id && listed.home(id) !== undefined && !listed.at.has(lineId(id))) {
      const shut = listed.way(id).filter((q) => store.collapsed.includes(q));
      if (shut.length) { wanting.current = id; store.set({ collapsed: store.collapsed.filter((q) => !shut.includes(q)) }); return; }
    }
    const e = id ? story.items.get(id) : null, p = e && placeOf(now.current, e.id);
    if (!e || !p || hold.current) return;
    // (The years as they are now: a column that came with the choice has just cut them, and nothing is drawn by them yet.)
    const t = store.timeline, len = t.end - t.start, per = w / len, x0 = (e.ys - t.start) * per, a = x0 + p.a - p.x, b = x0 + p.b - p.x;
    // (Far away: there. Near, or under that column: only as far as it needs, and back when it is let go.)
    if (x0 > 1.5 * w || (e.ye - t.start) * per < -0.5 * w) { if (!allAgain(e.ys)) store.set({ timeline: { start: e.ys - len / 4, end: e.ys + (3 * len) / 4 } }); }
    else if (e.ys >= t.start || e.ye < t.start) {
      const by = a < 8 ? a - EDGE : b > w - EDGE ? Math.min(b + EDGE - w, a - EDGE) : 0;
      if (by) { const to = { start: t.start + by / per, end: t.end + by / per }; if (covered.current && same(covered.current.now, t)) covered.current.now = to; stir(); store.yearsStill(to); }
    }
    // (Clicked on right here, nothing goes up or down under the hand.)
    if (!here && (p.y0 < scrolled + (listed ? HEADING : 0) || p.y1 > scrolled + shownH - under)) setScroll(Math.max(0, Math.min(most, p.y0 - shownH / 3)));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { const here = byHand.current === one; byHand.current = null; seeIt(one, here); }, [one, aside, asList]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { const id = wanting.current; if (id && listed?.at.has(lineId(id))) { wanting.current = null; seeIt(id, false); } }, [listed]);
  // (D687) A period chosen: its name in sight, and out from under that column; only as far as it needs.
  useEffect(() => {
    const p = periodSel ? period(world, periodSel) : null;
    if (!p || hold.current) return;
    const t = store.timeline, to = intoSight(p, t, w, EDGE);
    if (to === 'far') seePeriod(p);
    else if (to) { if (covered.current && same(covered.current.now, t)) covered.current.now = to; stir(); store.yearsStill(to); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodSel, aside]);
  // (Added by typing: one is brought into sight, several with their years.)
  useEffect(() => {
    if (fresh.length < 2) { seeIt(fresh[0] ?? null, false); return; }
    const all = fresh.map((id) => story.items.get(id)).filter((q): q is Item => !!q), { start: a, end: b } = store.timeline;
    if (all.some((q) => q.ys < a || q.ys > b)) store.zoomTimelineTo(fresh.slice());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);
  // (The line being written stays in sight, and waits while one plans; another arrangement: nothing is being written.)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (writing) nearLine(NEW_LINE); }, [writing, listed]);
  useEffect(() => setWriting(null), [asList, grouped]);
  // (Another chapter: from the top.)
  const chapter = chapterNow(), entered = useRef(chapter);
  useEffect(() => { if (entered.current !== chapter) { entered.current = chapter; setScroll(0); } }, [chapter]);

  // (Where everything lies, for whoever asks from outside: the tests.)
  store.timelineLaid = {
    top: -scrolled, span: span ? [x(span.a), x(span.b)] : null,
    get periods() { const f = bandHand.current?.frame(); return f ? f.band.list.map((q) => ({ id: q.p.id, says: q.says, x0: f.left + q.a, x1: f.left + q.b, y: f.top + q.lane * f.band.size.lane, h: f.band.size.lane })) : []; },
    get tracks() { return v.laid.rows.map((r) => ({ id: r.id, y: r.y, height: r.h, folded: r.look === 'shut', line: r.line, look: r.look, bars: r.look === 'away' ? [] : (rowsOf.get(r.id)?.events ?? []).map((e) => ({ ids: [e.id], x0: xOf(scale, e.ys) - shift, x1: xOf(scale, e.ye) - shift })) })); },
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const far = useMemo(() => chapterProgress(world, allHere(), evKey), [evKey]), carried = useMemo(() => (moving?.events ? new Map([...moving.events].map(([id, to]) => [id, (to.ys - (story.items.get(id)?.ys ?? to.ys)) * k] as const)) : null), [moving, story, k]);
  // (D689) As a list: where the one chosen has its line, if it has no date yet: what to do beside it is said there.
  const waitsAt = (() => { const id = listed && chosen.length === 1 ? lineId(chosen[0]) : '', l = litLines.has(id) ? listed!.lines[listed!.at.get(id) ?? -1] : undefined; return l && l.y >= scrolled + (stays ? HEADING : 0) && l.y + l.h <= scrolled + shownH - under ? l.y - scrolled : null; })();
  // (D686) The line under the rows, where one is added by typing: at the foot of the room when they are taller than it.
  const chapters = chapterTree(world).length > 0, none = begun && !!foundSet && !!listed && !listed.lines.length, tall = none ? NONE_H : laid.height - scrolled, footY = Math.min(tall, shownH - foot), pinned = full && tall > shownH - foot;
  const boxed_ = !boxes ? { x: 0, y: 0 } : (() => { const id = boxes.of.id, p = id ? placeOf(v, id) : null; return p ? { x: p.a, y: p.y0 - scrolled + 20 } : { x: boxes.of.id === undefined ? x(toApproxYear(boxes.of.start)) : w / 2, y: boxes.y - scrolled }; })();
  const says = cal.format(s.time, 'day'), nx = Math.round(x(nowYear)), inside = nx >= -1 && nx <= w + 1, cmp = s.compare.on && s.mode === 'world' && !s.compare.same ? Math.round(x(toApproxYear(s.compare.time))) : null, plate = nameWidth(says, 12, 600) + 16;
  const bring = () => { const len = end - start; store.set({ timeline: { start: nowYear - len / 3, end: nowYear + (2 * len) / 3 } }); };
  const areas = listed ? (corner ? '"corner bar bar" "corner heads whole" "corner heads periods" "corner heads years" "lines lines rows" "strip strip strip"' : '"bar bar bar" "blank heads whole" "blank heads periods" "blank heads years" "lines lines rows" "strip strip strip"') : full ? (corner ? '"corner bar" "corner whole" "corner periods" "corner years" "names rows" "strip strip"' : '"bar bar" "blank whole" "blank periods" "blank years" "names rows" "strip strip"') : '"bar bar" "blank periods" "blank years" "names rows" "strip strip"';
  // (As a list: a place for each chapter's lines together, wherever they stand.)
  const blocks = useMemo(() => {
    const out: Array<{ id: string; y: number; h: number }> = [];
    for (const l of listed?.lines ?? []) { const id = grouped === 'chapter' ? l.chapter : l.event ? homeChapter(world, l.event.id) ?? UNSORTED : '', p = out[out.length - 1]; if (p?.id === id) p.h += l.h; else out.push({ id, y: l.y, h: l.h }); }
    return out;
  }, [listed]);
  const sig = [evKey, shownKey, chapterSel, chapter].join('|'), places = useMemo(() => (listed ? blocks.filter((b) => b.y + b.h > scrolled && b.y < scrolled + rowsH).map((b) => ({ ...b, y: b.y - scrolled })) : laid.rows.map((r) => ({ id: r.id, y: r.y - scrolled, h: r.h }))), [laid, listed, blocks, scrolled, rowsH]);
  // (D688) The other arrangement; what is chosen there is brought into sight here.
  const as = studio ? { list: s.timelineAs === 'list', set: (list: boolean) => { if (list !== asList) { setBoxes(null); store.set({ timelineAs: list ? 'list' : 'story' }); } }, items: listItems } : undefined, file = useRef<HTMLInputElement>(null), heads = useRef<HTMLDivElement>(null);
  function listItems(): MenuItem[] {
    const keys = [...(listed?.folds.chapters ?? []), ...(listed?.folds.events ?? [])], without = (of: readonly string[]) => store.collapsed.filter((q) => !of.includes(q)), foldAll = (of: readonly string[]) => () => store.set({ collapsed: [...without(of), ...of] });
    return [
      ...(listed ? [
        { label: grouped === 'chapter' ? 'Open every chapter and event' : 'Open every heading and event', disabled: !store.collapsed.some((q) => keys.includes(q)), testId: 'list-open-all', run: () => store.set({ collapsed: without(keys) }) },
        { label: grouped === 'chapter' ? 'Fold every chapter' : 'Fold every heading', disabled: !listed.folds.chapters.length, testId: 'list-fold-chapters', run: foldAll(listed.folds.chapters) },
        { label: 'Fold what is inside events', disabled: !listed.folds.events.length, testId: 'list-fold-events', run: foldAll(listed.folds.events) },
        { label: 'Columns…', testId: 'list-columns-menu', run: () => openHere(columnItems, 'Columns') },
        { label: 'Move the events chosen by…', disabled: !chosen.length, testId: 'list-move', run: () => store.set({ dialog: 'move-events' }) },
        'divider' as const,
      ] : []),
      ...(full ? [
        { label: 'Bring in events from a list (CSV)…', testId: 'timeline-import', run: () => file.current?.click() },
        { label: 'Save the events as a list (CSV)', disabled: !story.items.size && !story.waits.length, testId: 'timeline-export', run: () => saveEventList([...story.items.values(), ...story.waits].filter((q) => !foundSet || foundSet.has(q.id)).map((q) => q.e)) },
        'divider' as const,
      ] : []),
    ];
  }
  const hands = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: () => { drop(); timeStops(); }, onPointerLeave: () => { if (!hold.current) leaves(); if (planning()) timeLeaves(); }, onDoubleClick: twice, onContextMenu: (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('input')) e.preventDefault(); }, onMouseDown: (e: MouseEvent) => { if (planning()) e.preventDefault(); /* (The cursor stays in the note.) */ } };
  // (Under the rows: a new chapter, and which are shown. Between the names and what is beside them: an edge to drag.)
  const feet = <div className={`tl-names-foot plan-away${pinned ? ' pinned' : ''}`} style={{ top: begun || chapters ? footY : 92 }}><button className="link" onClick={() => void newChapterAsked()} title="A chapter is a strand of the story: a war, a reign, a family. It gets a row of its own" data-testid="tl-new-chapter"><Icon name="plus" size={12} /> Chapter</button><FilterThere /></div>;
  const widen = (key: string, from: number, least: number, most: number) => (e: PointerEvent<HTMLElement>) => {
    e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId);
    const x0 = e.clientX, el = e.currentTarget, to = (q: { clientX: number }) => Math.round(Math.max(least, Math.min(most, from + q.clientX - x0)));
    const drag = (q: globalThis.PointerEvent) => setOwnNames((o) => ({ ...o, [key]: to(q) })), done = (q: globalThis.PointerEvent) => { el.removeEventListener('pointermove', drag); el.removeEventListener('pointerup', done); try { localStorage.setItem(key, String(to(q))); } catch { /* not kept */ } };
    el.addEventListener('pointermove', drag); el.addEventListener('pointerup', done);
  };
  const edge = <div className="tl-heads-edge" style={listed ? { left: names - 4, right: 'auto' } : undefined} title="Drag to give the names more room" data-testid="timeline-heads-edge" data-looks="" onPointerDown={widen(nameKey, names, full ? 180 : 90, 480)} />;
  return (
    <div className={`tl-page${full ? ' full' : ''}${low ? ' low' : ''}`} ref={root} style={{ gridTemplateAreas: trayH ? areas.replace('"strip strip"', '"tray tray" "strip strip"') : areas, gridTemplateColumns: listed ? `${names}px ${cols}px minmax(0, 1fr)` : `${names}px minmax(0, 1fr)`, gridTemplateRows: full ? `${TOOLS}px ${wholeH}px ${bandH}px ${yearsH}px minmax(0, 1fr) ${trayH ? `${trayH}px ` : ''}${stripH}px` : `auto ${bandH}px ${yearsH}px minmax(0, 1fr) ${stripH}px` }}>
      <div className="tl-bar" ref={bar}><Head full={full} w={w + cols} head={head} views={views} events={whole.items.size + whole.waits.length} span={whole.span} found={found} only={only} setOnly={setOnly} add={writeHere} zoom={(f) => zoomBy(f)} strip={{ open, short, toggle }} as={full ? as : undefined} /></div>
      {full && <input ref={file} type="file" hidden accept=".csv,text/csv,text/plain" onChange={(e) => { void readEventList(e.target.files?.[0]); e.target.value = ''; }} data-testid="timeline-import-file" />}
      {corner ? <div className="tl-corner"><PanelSlot id={VIEWER} rests="" /><button className="icon-only small tl-corner-fold plan-away" onClick={() => store.shutGroup(VIEWER, true)} title="Put the small map away (the Window menu brings it back too)" aria-label="Put the small map away" data-testid="corner-fold"><Icon name="close" size={12} /></button></div>
        : <div className="tl-blank" data-looks="">{full && mapInCorner() && <button className="link" onClick={() => store.shutGroup(VIEWER, false)} data-testid="corner-open">Show the small map</button>}</div>}
      {full && <div className="tl-whole-room">{whole.span && whole.span.to > whole.span.from && <WholeStory w={w} h={wholeH} chapters={whole.chapters} periods={shownPeriods(world).lanes} span={whole.span} start={start} end={end} colour={colour} years={(a, b) => { stir(); show(a, b); }} still={() => stir()} />}</div>}
 {bandH > 0 && <div className="tl-periods" ref={band} data-testid="timeline-periods" data-looks="all" {...hands}>
        <PeriodBand w={w} h={bandH} start={start} end={end} low={!full} chosen={periodSel} begun={begun} hand={bandHand} sig={`${evKey}|${chapter}|${s.fontsLoaded}|${dpr}`} />
      </div>}
      <div className="tl-years" ref={years} data-testid="timeline-ruler" data-looks="all" {...hands} title={full ? undefined : 'Drag: the date. Double-click: all of it'}>
        <canvas ref={ruler} style={{ width: w, height: yearsH }} />
        {span && <i className="tl-span" style={{ left: x(span.a), width: Math.max(2, x(span.b) - x(span.a)) }} title={`Drag an end to stretch the ${chosen.length} events chosen`} />}
        {inside && <i className="tl-point" style={{ left: nx }} />}
        {inside ? <span className="tl-flag" style={{ left: Math.max(2, Math.min(w - plate - 2, nx - plate / 2)), width: plate }} data-testid="timeline-flag">{says}</span>
          : <button className={`tl-flag out${nx < 0 ? '' : ' later'}`} onClick={bring} title="The date viewed lies outside these years. Click: bring it into view" data-testid="timeline-flag"><Icon name={nx < 0 ? 'left' : 'right'} size={12} />{says}</button>}
      </div>
      {listed ? <>
        <ListHeads columns={columns} wide={wideCols} h={yearsH} heads={heads} asked={asked} again={again} tall={setOverH} sig={`${sort.by}|${sort.down}|${groupSays(grouped)}|${asked ? evKey : ''}`} />
        <div className="tl-lines-room" onPointerDown={(e) => { if (e.button === 1) e.preventDefault(); }}>
          <div className={`tl-lines-shown${cut ? ' cut' : ''}`} style={{ height: Math.max(0, shownH - (begun ? under : 0)) }}>
            <ListLines list={listed} scroll={scrolled} h={shownH} top={stays} names={names} wide={wideCols} columns={columns} heads={heads} chosen={chosenSet} head={headSel} entered={grouped === 'chapter' ? chapter : null} faded={dimmed} colour={colour} writing={writing} acts={acts} sig={`${evKey}|${byType}|${s.fontsLoaded}|${diary}`} />
            {begun ? none && <p className="tl-names-none muted" data-testid="list-none">{!find ? 'No event answers that.' : `${narrowed ? 'None of these' : 'No event'} has “${find}” in its name, or anyone of that name taking part.`}</p> : !chapters && <p className="tl-names-none plan-away muted">No events yet.</p>}
          </div>
          {begun && <div className={`tl-add plan-away${pinned ? ' pinned' : ''}`} style={{ top: footY }}><AddLine added={light} /></div>}
          {edge}
          {!!columns.length && <div className="tl-heads-edge" title="Drag to give the columns more room, or the years" data-testid="list-edge" data-looks="" onPointerDown={widen(colsKey, cols, 60, wideCols)} />}
        </div>
      </> : <div className="tl-names-room" onPointerDown={(e) => { if (e.button === 1) e.preventDefault(); }}>
        <div className={`tl-names-shown${cut ? ' cut' : ''}`} style={{ height: shownH }}><ChapterNames laid={laid} chapters={story.chapters} scroll={scrolled} h={shownH} low={low} far={far} sig={sig} />
          {begun ? null : !chapters && <p className="tl-names-none plan-away muted">No chapters yet.{full && ' A chapter is a strand of the story (a war, a reign, a family), one row here. An event can be in several.'}</p>}
          {full && feet}
        </div>
        {edge}
      </div>}
      <div className="tl-rows tl-canvas" ref={area} data-testid="timeline" data-looks="all" {...hands}>
        <canvas ref={ground} style={{ width: w, height: rowsH }} />
        <PeriodsBehind w={w} h={rowsH} start={start} end={end} rows={places} sig={`${evKey}|${chapter}|${dpr}`} />
        {cmp !== null && cmp >= 0 && cmp <= w && <div className="tl-compared" style={{ transform: `translateX(${cmp}px)` }} />}
        {inside && <div className="tl-now" style={{ transform: `translateX(${nx}px)` }} />}
        <div className={`tl-shown${cut ? ' cut' : ''}`} style={{ height: shownH }}>
          <canvas ref={still} style={{ width: w, height: rowsH }} />
          {waitsAt !== null && !plan && <span className="tl-waits-here muted" style={{ top: waitsAt }} data-testid="list-waits-here">No date yet: double-click here, at its date</span>}
          {!listed && <Cards v={v} held={carried} flags={flags} sig={`${cal.name}|${s.fontsLoaded}`} />}
          {!listed && inSight(v).map((r) => {
            // (A row whose events all lie under the column beside keeps its height, and says so on its line.)
            const ch = byChapter.get(r.id), away = r.look === 'away', hid = !away && aside > 0 && r.look !== 'shut' && ch?.events.length && !ch.events.some((q) => seen(q, start, end)) ? ch.events.find((q) => q.ys > end) : undefined, next = away ? r.next : hid, e = next ?? (away ? r.last : null);
            return e && ch && <button key={r.id} className={`link tl-next${next ? '' : ' last'}`} style={{ top: r.y - scrolled + (away ? 0 : r.line - 12), height: away ? r.h : 24 }} onClick={() => goTo(e.id)} title="Go to these years" data-testid={`tl-next-${ch.name}`}><span>{!next && <Icon name="left" size={12} />}{`${next ? 'next' : 'last'}: ${(e as Item).name}, ${yearSays(e.ys)}`}{next && <Icon name="right" size={12} />}</span></button>;
          })}
        </div>
        <canvas ref={live} className="tl-live" style={{ width: w, height: rowsH }} />
        {!whole.items.size && !boxes && !(listed && whole.waits.length) && (begun || !full ? <div className="tl-empty plan-away" data-testid="timeline-empty">{trayH > 0 ? 'None of the events has a date yet. Drag one from the strip below onto its date.' : <>{begun ? (chapterNow() ? 'No events in this chapter yet' : 'No events in the chapters shown') : 'No events yet'}: double-click a date to add one, or <button className="small" onClick={writeHere} data-testid="timeline-empty-new">+ Event</button></>}</div>
          : <div className="tl-start-room plan-away" style={{ height: shownH }}><StartBox added={setFresh} place={writeHere} low={shownH < 360} /></div>)}
        {listed ? (begun || chapters) && feet : full && begun && <div className={`tl-add plan-away${pinned ? ' pinned' : ''}`} style={{ top: footY }}><AddLine added={setFresh} /></div>}
        <PlanOnTimeline frame={planned} />
        {boxes && <div className="on-map plan-away"><EventBoxes key={boxes.of.id ?? 'new'} of={boxes.of} x={boxed_.x} y={boxed_.y} w={w} h={shownH} onDone={closeBoxes} /></div>}
        {most > 0 && <div className="tl-scroll" ref={slider} onScroll={(e) => { const to = e.currentTarget.scrollTop; if (Math.abs(to - scrolled) > 0.5) flushSync(() => setScroll(to)); }}><div style={{ height: rowsH + most }} /></div>}
      </div>
      {trayH > 0 && <Tray waits={story.waits} w={w} names={left} colour={waitColour} chosen={chosenSet} lit={freshKey} found={foundSet} acts={trayActs.current} sig={`${evKey}|${byType}|${s.fontsLoaded}`} />}
      <div className="tl-strip"><ChangesStrip w={w} h={stripH} names={left} start={start} end={end} open={open} short={short} toggle={toggle} years={(a, b) => { stir(); show(a, b); }} still={() => stir()} menu={(e, year) => menuAt(e, x(year), null)} sig={`${evKey}|${s.chosen('change').join()}|${s.timelineBranchRow}`} /></div>
      {card && !moving && <ChangeCard {...card} />}
    </div>
  );
}

/** How wide a name is: at full size, and small. */
const widths = (name: string, key: boolean): readonly [number, number] => [nameWidth(name, 13, key ? 600 : 400), nameWidth(name, 12, key ? 600 : 400)];
const yearSays = (y: number): string => calendarNow().format(dateAt(y, 1 / 400), 'year');
