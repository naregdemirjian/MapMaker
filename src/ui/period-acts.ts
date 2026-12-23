// What is done to periods from more than one place (their box, page, menu, the lists; D658, D687): chosen, looked at closer,
// played, made a shot of, deleted; and their rows.
import { compare, fromApproxYear, toApproxYear, type Instant } from '../core-time/index.ts';
import { changePeriodRow, changePeriods, eraPeriods, eventsInPeriod, hidePeriods, newPeriodLook, newPeriodRow, period, periodDates, periodName, periodRows, periods, PERIOD_COLORS, PLAIN_PERIOD, removePeriodRow, removePeriods, rowName, type Period, type PeriodLook } from '../domain/periods.ts';
import { calendarDefOf } from '../world-model/world-settings.ts';
import { newId } from '../world-model/world.ts';
import { calendarNow } from './calendar-now.ts';
import { chapterNow } from './chapter.ts';
import { speedFor } from './components/Timeline.tsx';
import { eventsHere } from './events-here.ts';
import { boxPeriod, type BoxAt } from './period-draft.ts';
import { store, type MenuItem } from './store.ts';
import { dateUnder } from './time/period-dates.ts';

const called = (p: Pick<Period, 'name' | 'start' | 'end'>): string => `“${periodName(p, calendarNow())}”`;
/** Its page. */
export const choosePeriod = (id: string): void => store.set({ selection: { kind: 'period', id }, multi: null, designAll: null });

/** The timeline's years to it, with some room on both sides. */
export function zoomToPeriod(p: Pick<Period, 'start' | 'end'>): void {
  const a = toApproxYear(p.start), b = toApproxYear(p.end), pad = Math.max((b - a) * 0.2, 1e-4);
  store.set({ timeline: { start: a - pad, end: b + pad } });
}
/** Brought into sight where it is not, at the same zoom if it fits. */
export function seePeriod(p: Pick<Period, 'start' | 'end'>): void {
  const { start, end } = store.timeline, a = toApproxYear(p.start), b = toApproxYear(p.end), len = end - start, long = b - a, seen = Math.min(b, end) - Math.max(a, start);
  if (long >= len / 400 && (seen >= long * 0.6 || seen >= len / 10)) return;
  if (long > len || long < len / 400) zoomToPeriod(p); else store.set({ timeline: { start: a - (len - long) / 2, end: b + (len - long) / 2 } });
}
/** Its box opened: its name, dates, colour and looks. */
export function openPeriodBox(id: string, at: BoxAt | null = null): void {
  const p = store.world && period(store.world, id);
  if (!p) return;
  if (!at) seePeriod(p);
  boxPeriod(p, false, at);
}
/** A new one between two dates, its box open. */
export function newPeriodOver(start: Instant, end: Instant, row = ''): void {
  const w = store.world!, now = chapterNow();
  boxPeriod({ id: newId('per'), name: '', ...newPeriodLook(w, row), start, end, row, on: now && w.get('event_group', now) ? [now] : [], notes: '', made: Date.now() }, true, null);
}
/** A new one of a usual length, from a date on (the one viewed, unless said). */
export function newPeriodHere(row = '', from?: Instant): void {
  const { start, end } = store.timeline, len = end - start, y = toApproxYear(from ?? store.time), a = from ?? (y >= start && y < end - len / 20 ? store.time : fromApproxYear(start + len / 3)), b = dateUnder(toApproxYear(a) + len / 8, 1600 / len, store.timeline, calendarNow(), null);
  newPeriodOver(a, compare(a, b) < 0 ? b : fromApproxYear(toApproxYear(a) + len / 8), row);
}
/** One from the first of some events to the last, that stays where they are (of one that lasts: as long as it does). */
export function periodFromEvents(ids: readonly string[]): void {
  const w = store.world!, evs = ids.map((id) => w.get('event', id)).filter((e): e is NonNullable<typeof e> => !!e);
  if (!evs.length) return;
  const last = (e: (typeof evs)[number]) => e.end_day ?? e.start_day, first = evs.reduce((m, e) => (e.start_day < m.start_day || (e.start_day === m.start_day && e.start_ms < m.start_ms) ? e : m)), final = evs.reduce((m, e) => (last(e) > last(m) || (last(e) === last(m) && (e.end_ms ?? e.start_ms) > (m.end_ms ?? m.start_ms)) ? e : m)), now = chapterNow();
  const p: Period = { id: newId('per'), name: evs.length === 1 ? evs[0].name : '', ...newPeriodLook(w), start: store.time, end: store.time, from: first.id, to: final.id, row: '', on: now && w.get('event_group', now) ? [now] : [], notes: '', made: Date.now() };
  const dates = periodDates(w, p);
  seePeriod(dates);
  boxPeriod({ ...p, ...dates }, true, null);
}

/** History played from its start to its end. */
export function playPeriod(p: Pick<Period, 'start' | 'end'>): void {
  const over = { start: toApproxYear(p.start), end: toApproxYear(p.end) }, { start, end } = store.timeline;
  if (over.start < start || over.end > end) zoomToPeriod(p);
  store.set({ historyPlay: { ...store.historyPlay, on: false } });
  store.setTime(p.start);
  // (Turned off first, so that what is playing already begins anew.)
  setTimeout(() => store.set({ historyPlay: { ...store.historyPlay, on: true, over, ...(store.speedChosen ? {} : { yearsPerSecond: speedFor(over.end - over.start) }) } }), 0);
}
/** A shot of the map from its start to its end, on what changes in it. */
export const shotOfPeriod = (p: Period): void => store.shotOfEvents(eventsOf(p).map((e) => e.id), { name: periodName(p, calendarNow()), start: p.start, end: p.end });
export const eventsOf = (p: Pick<Period, 'start' | 'end'>) => eventsInPeriod(p, eventsHere());
export function deletePeriodsNow(ids: readonly string[]): void {
  const w = store.world!, list = ids.map((id) => period(w, id)).filter((p): p is Period => !!p);
  if (!list.length || !store.did((wd) => removePeriods(wd, ids))) return;
  store.result(`Deleted ${list.length === 1 ? `the period ${called(list[0])}` : `${list.length} periods`}`, { label: 'Undo', run: () => store.undo() });
}

const LOOKS = ['line', 'named', 'ends', 'behind', 'history', 'beside'] as const;
/** The looks of one for the others of its row. */
function looksToRow(p: Period): void {
  const others = periods(store.world!).filter((q) => q.row === p.row && q.id !== p.id), look = Object.fromEntries(LOOKS.map((k) => [k, p[k]])) as unknown as PeriodLook;
  store.execute((w) => changePeriods(w, others.map((q) => q.id), look, `The looks of ${called(p)} for its row`));
}
/** Another row, its name asked; `with_`: a period that goes into it. */
export async function newRowAsked(with_?: string): Promise<void> {
  const name = await store.askText('New row of periods', 'What stands in it (wars, reigns, ages)', '', 'Create row');
  if (!name?.trim()) return;
  store.beginGesture();
  const id = store.execute((w) => newPeriodRow(w, name));
  if (id && with_) store.execute((w) => changePeriods(w, [with_], { row: id }));
  store.endGesture(false, `New row of periods “${name.trim()}”`);
}
export async function renameRowAsked(id: string): Promise<void> {
  const r = periodRows(store.world!).find((q) => q.id === id), name = r && await store.askText('Rename the row', `New name of the row “${rowName(r)}”`, rowName(r), 'Rename');
  if (name?.trim() && r && name.trim() !== rowName(r)) store.execute((w) => changePeriodRow(w, id, { name }));
}
/** The eras of the map's own calendar as a row. */
function eraRow(): void {
  const w = store.world!, def = calendarDefOf(w.get('map_space', store.spaceId)), end = store.historyYears()?.end;
  if (def) store.execute((wd) => newPeriodRow(wd, 'Eras', eraPeriods(def, calendarNow(), end === undefined ? store.time : fromApproxYear(end), PLAIN_PERIOD)));
}
/** Which rows there are, ticked where they are shown. */
function rowItems(): MenuItem[] {
  const w = store.world!, rows = periodRows(w), all = periods(w);
  if (rows.length < 2) return [];
  return [{ heading: 'Rows' }, ...rows.map((r): MenuItem => ({ label: rowName(r), checked: !r.hidden, note: `${all.filter((p) => p.row === r.id).length || 'none'}`, testId: `period-row-${rowName(r)}`, run: () => store.execute((wd) => changePeriodRow(wd, r.id, { hidden: !r.hidden })) }))];
}
/** The menu of an empty place in a row, or of the rows themselves. `first`: what is made there. */
export function rowsMenu(row: string, first?: { label: string; run: () => void }): MenuItem[] {
  const w = store.world!, r = periodRows(w).find((q) => q.id === row), eras = calendarDefOf(w.get('map_space', store.spaceId))?.eras.length ?? 0, list = rowItems(), any = periods(w).length > 0;
  return [
    { label: first?.label ?? 'New period…', testId: 'period-new', run: first?.run ?? (() => newPeriodHere(row)) },
    ...(list.length ? ['divider' as const, ...list] : []), 'divider',
    { label: 'New row…', note: 'wars, reigns, ages', testId: 'period-row-new', run: () => void newRowAsked() },
    ...(eras ? [{ label: 'A row of the calendar’s eras', testId: 'period-row-eras', run: eraRow } satisfies MenuItem] : []),
    ...(r && (r.id || r.name) ? [{ label: `Rename the row “${rowName(r)}”…`, testId: 'period-row-rename', run: () => void renameRowAsked(r.id) } satisfies MenuItem] : []),
    ...(r?.id ? [{ label: `Take the row “${rowName(r)}” away`, note: 'its periods go into the first', testId: 'period-row-away', run: () => store.execute((wd) => removePeriodRow(wd, r.id)) } satisfies MenuItem] : []),
    ...(any ? ['divider' as const, { label: 'Hide the periods', testId: 'periods-hide', run: () => showPeriods(false) } satisfies MenuItem] : []),
  ];
}
export const showPeriods = (on: boolean): void => { store.execute((w) => hidePeriods(w, !on)); };
/** Whether any row of them is shown. */
export const periodsShown = (): boolean => periodRows(store.world!).some((r) => !r.hidden);

/** The menu of a period, wherever it is shown. `at`: where its box is to stand. */
export function periodMenu(id: string, at: BoxAt | null = null): MenuItem[] {
  const w = store.world!, p = period(w, id);
  if (!p) return [];
  const rows = periodRows(w), mates = periods(w).filter((q) => q.row === p.row).length, evs = eventsOf(p);
  return [
    { label: 'Its name, dates and looks…', shortcut: 'F2', testId: 'period-box-open', run: () => openPeriodBox(id, at) },
    { colours: PERIOD_COLORS, now: p.color, testId: 'period-colours', run: (color) => store.execute((wd) => changePeriods(wd, [id], { color })) },
    'divider',
    { label: 'Go to its start', testId: 'period-go', run: () => store.setTime(p.start) },
    { label: 'Zoom to it', shortcut: 'F', testId: 'period-zoom', run: () => { choosePeriod(id); zoomToPeriod(p); } },
    { label: 'Play it', testId: 'period-play', run: () => playPeriod(p) },
    ...(evs.length ? [{ label: evs.length === 1 ? 'Choose the event in it' : `Choose the ${evs.length} events in it`, testId: 'period-events', run: () => store.set({ multi: evs.length > 1 ? { kind: 'event', ids: evs.map((e) => e.id) } : null, selection: { kind: 'event', id: evs[evs.length - 1].id } }) } satisfies MenuItem] : []),
    'divider',
    ...(rows.length > 1 ? [{ heading: 'In the row' }, ...rows.map((r): MenuItem => ({ label: rowName(r), checked: r.id === p.row, testId: `period-in-${rowName(r)}`, run: () => { if (r.id !== p.row) store.execute((wd) => changePeriods(wd, [id], { row: r.id })); } }))] : []),
    { label: 'Into a new row…', testId: 'period-row-new', run: () => void newRowAsked(id) },
    ...(mates > 1 ? [{ label: 'Its looks for the whole row', testId: 'period-looks-row', run: () => looksToRow(p) } satisfies MenuItem] : []),
    'divider',
    { label: 'Make a shot of it ↗', testId: 'period-shot', run: () => shotOfPeriod(p) },
    { label: 'Delete this period', danger: true, shortcut: 'Del', testId: 'period-delete', run: () => deletePeriodsNow([id]) },
  ];
}
