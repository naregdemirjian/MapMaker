// Periods (the user's own, D658, D687): a stretch of time with a name and a colour ("World War 3", 2030 to 2040, red). A
// period only marks time: it changes nothing on the map and holds nothing. It has dates of its own, or follows two events and
// is always where they are. Periods stand in rows the user names ("Wars", "Reigns"); in every timeline of the project
// alike. Kept with the project, one row of the `meta` table for each ("period:<id>"), and one for the rows ("period-rows").
import { compare, fromJSONValue, fromStore, isFiniteInstant, toJSONValue, type Calendar, type CalendarDef, type Instant } from '../core-time/index.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import type { EventRow } from '../world-model/schema.ts';
import { newId, type Tx, type World } from '../world-model/world.ts';
import { chapterNode, chapterWithin } from './chapters.ts';
import { run, type CommandResult } from './commands.ts';
import { whenSays } from './event-when.ts';

/** How a period is drawn. */
export interface PeriodLook {
  /** Its line at the top of the timeline, and whether its name stands over it. */
  line: 'thin' | 'thick'; named: boolean;
  /** Lines down the timeline where it begins and ends. */
  ends: 'none' | 'solid' | 'dashed';
  /** Its colour behind the events. */
  behind: 'none' | 'light' | 'strong';
  /** Also on History's timeline; its name beside the date while the date is in it. */
  history: boolean; beside: boolean;
}
export interface Period extends PeriodLook {
  id: string;
  /** ('': it is called by its dates.) */
  name: string;
  color: string;
  /** From when to when, as it is now: where an end follows an event, that event's date. */
  start: Instant; end: Instant;
  /** The events it begins and ends with, where it follows them (each end by itself). */
  from?: string; to?: string;
  /** The row it stands in ('': the first). */
  row: string;
  /** The chapters and themes it is shown on; none: on every one. */
  on: readonly string[];
  notes: string;
  /** When it was made (milliseconds since 1970). */
  made: number;
}
/** A row of periods: '' is the one there always is. */
export interface PeriodRow { id: string; name: string; hidden: boolean }

/** Red, orange, yellow, green, teal, blue, violet, pink, grey. */
export const PERIOD_COLORS = ['#e5484d', '#e2873b', '#e0b43a', '#4fa36b', '#3e9b9b', '#4f8fd9', '#7d6bd0', '#b45fb0', '#8b929c'];
/** What the very first one looks like: a name over a line, no more. */
export const PLAIN_PERIOD: PeriodLook = { line: 'thick', named: true, ends: 'none', behind: 'none', history: true, beside: true };
export const FIRST_ROW = 'Periods';

const KEY = 'period:', ROWS = 'period-rows';
const one = <T extends string>(x: unknown, of: readonly T[], else_: T): T => (of.includes(x as T) ? x as T : else_);

type Kept = Omit<Period, 'id'>;
function read(text: string): Kept | null {
  const x = parseJSON<Record<string, unknown> | null>(text, null);
  if (!x || typeof x !== 'object') return null;
  try {
    const start = fromJSONValue(x.start), end = fromJSONValue(x.end), said = (k: string) => (typeof x[k] === 'string' && x[k] ? x[k] as string : undefined);
    if (!isFiniteInstant(start) || !isFiniteInstant(end)) return null;
    return {
      name: said('name') ?? '', color: /^#[0-9a-f]{6}$/i.test(String(x.color)) ? x.color as string : PERIOD_COLORS[0], start, end, ...(said('from') ? { from: said('from') } : {}), ...(said('to') ? { to: said('to') } : {}),
      row: said('row') ?? '', on: Array.isArray(x.on) ? x.on.filter((i): i is string => typeof i === 'string') : [],
      line: one(x.line, ['thin', 'thick'], 'thick'), named: x.named !== false, ends: one(x.ends, ['none', 'solid', 'dashed'], 'none'), behind: one(x.behind, ['none', 'light', 'strong'], 'none'), history: x.history !== false, beside: x.beside !== false,
      notes: said('notes') ?? '', made: typeof x.made === 'number' ? x.made : 0,
    };
  } catch { return null; }
}
const text = ({ id: _, start, end, on, notes, ...p }: Period): string => JSON.stringify({ ...p, start: toJSONValue(start), end: toJSONValue(end), ...(on.length ? { on } : {}), ...(notes ? { notes } : {}) });

const dated = (w: World, id: string | undefined): EventRow | undefined => { const e = id ? w.get('event', id) : undefined; return e && Number.isFinite(e.start_day) && Math.abs(e.start_day) < 1e12 ? e : undefined; };
/** From when to when a period is that begins and ends with these events, or at these dates. */
export function periodDates(w: World, p: Pick<Period, 'from' | 'to' | 'start' | 'end'>): { start: Instant; end: Instant } {
  const a = dated(w, p.from), b = dated(w, p.to), start = a ? fromStore(a.start_day, a.start_ms) : p.start, end = b ? (b.end_day !== null && Math.abs(b.end_day) < 1e12 ? fromStore(b.end_day, b.end_ms ?? 0) : fromStore(b.start_day, b.start_ms)) : p.end;
  return compare(start, end) <= 0 ? { start, end } : { start: end, end: start };
}
const inOrder = (a: Period, b: Period): number => compare(a.start, b.start) || compare(b.end, a.end) || a.made - b.made || a.id.localeCompare(b.id);

const kept = new WeakMap<World, { rev: string; sig: string; all: readonly Period[]; rows: readonly PeriodRow[] }>(), reads = new Map<string, Kept | null>();
function look(w: World) {
  const rev = `${w.tableRevision('meta')}|${w.tableRevision('event')}|${w.tableRevision('event_group')}`, had = kept.get(w);
  if (had?.rev === rev) return had;
  const all: Period[] = [], named: PeriodRow[] = [], sigs: string[] = [];
  for (const r of w.rows('meta')) {
    if (r.key === ROWS) {
      const list = parseJSON<unknown>(r.value, null);
      sigs.push(r.value);
      for (const x of Array.isArray(list) ? list as Array<Partial<PeriodRow> | null> : []) if (x && typeof x.id === 'string' && !named.some((q) => q.id === x.id)) named.push({ id: x.id, name: typeof x.name === 'string' ? x.name : '', hidden: !!x.hidden });
      continue;
    }
    if (!r.key.startsWith(KEY)) continue;
    let p = reads.get(r.value);
    if (p === undefined) { if (reads.size > 2000) reads.clear(); reads.set(r.value, (p = read(r.value))); }
    if (!p) continue;
    // (An event that is gone is followed no more; a chapter that is gone leaves it on the others it was on.)
    const { from, to, ...rest } = p, on = p.on.filter((id) => chapterNode(w, id)), now = periodDates(w, p);
    all.push({ id: r.key.slice(KEY.length), ...rest, ...now, on: p.on.length && !on.length ? GONE : on, ...(dated(w, from) ? { from } : {}), ...(dated(w, to) ? { to } : {}) });
    sigs.push(r.key, r.value, now.start.day + ':' + now.start.ms, now.end.day + ':' + now.end.ms, on.join());
  }
  // (The same as before, whatever else was kept meanwhile: the same list, so what is drawn of it need not be drawn anew.)
  const sig = sigs.join('\n');
  if (had?.sig === sig) { had.rev = rev; return had; }
  all.sort(inOrder);
  if (!named.some((r) => !r.id)) named.unshift({ id: '', name: '', hidden: false });
  for (const p of all) if (!named.some((r) => r.id === p.row)) p.row = '';
  const made = { rev, sig, all, rows: named };
  kept.set(w, made);
  return made;
}
/** (Every chapter it was on is gone: it is on none of those there are.) */
const GONE: readonly string[] = [''];

/** The project's periods in order of time, as they are now. The same list until something of it changes. */
export const periods = (w: World): readonly Period[] => look(w).all;
export const period = (w: World, id: string): Period | null => periods(w).find((p) => p.id === id) ?? null;
/** Whether one is still kept. */
export const periodThere = (w: Pick<World, 'get'>, id: string): boolean => !!w.get('meta', KEY + id);
/** The rows they stand in, in order. */
export const periodRows = (w: World): readonly PeriodRow[] => look(w).rows;
export const rowName = (r: Pick<PeriodRow, 'id' | 'name'> | undefined): string => r?.name || FIRST_ROW;

/** Whether it is shown where a chapter is gone into (null: the whole story): on every chapter, on that one, on one in it or over it. */
export function periodSeen(w: World, p: Pick<Period, 'on'>, chapter: string | null): boolean {
  if (!chapter || !p.on.length) return true;
  const inside = chapterWithin(w, chapter);
  return p.on.some((id) => inside.has(id) || chapterWithin(w, id).has(chapter));
}
/** The chapters whose rows it is on (with those inside them); null: every one. */
export function periodChapters(w: World, p: Pick<Period, 'on'>): ReadonlySet<string> | null {
  return p.on.length ? new Set(p.on.flatMap((id) => [...chapterWithin(w, id)])) : null;
}

/** One line of periods, none over another. `row`: whose it is, `first`: the first of that row. */
export interface PeriodLane { row: PeriodRow; first: boolean; list: Period[] }
/** The rows as lines: a row whose periods overlap has as many as it needs. By their dates alone, so nothing jumps when the years in view change. `stays`: rows that keep a line while they are empty (those the user made do anyway). */
export function periodLanes(rows: readonly PeriodRow[], list: readonly Period[], stays?: ReadonlySet<string>): PeriodLane[] {
  const out: PeriodLane[] = [];
  for (const row of rows) {
    if (row.hidden) continue;
    const lanes: Period[][] = [], mine = list.filter((p) => p.row === row.id).sort(inOrder);
    for (const p of mine) { const l = lanes.find((q) => compare(q[q.length - 1].end, p.start) <= 0); if (l) l.push(p); else lanes.push([p]); }
    // (A row the user made stands empty too, to be filled.)
    if (!lanes.length && (row.id || stays?.has(row.id))) lanes.push([]);
    lanes.forEach((l, i) => out.push({ row, first: !i, list: l }));
  }
  return out;
}

/** When it is, as briefly as its dates allow: "2030–2040", "Jun 2030 – Nov 2036", "1 Jun 2030 – 11 Nov 2036". */
export function periodWhen(p: Pick<Period, 'start' | 'end'>, cal: Calendar): string {
  const round = (t: Instant): 0 | 1 | 2 => { const c = cal.toCivil(t); return t.ms || c.day !== 1 ? 0 : c.month === 1 ? 2 : 1; }, least = Math.min(round(p.start), round(p.end));
  return whenSays(p.start, p.end, cal, least === 2 ? 'year' : least === 1 ? 'month' : 'day');
}
export const periodName = (p: Pick<Period, 'name' | 'start' | 'end'>, cal: Calendar): string => p.name || periodWhen(p, cal);

/** The periods a date is in, the shortest first. */
export const periodsAt = (list: readonly Period[], t: Instant): Period[] => list.filter((p) => compare(p.start, t) <= 0 && compare(t, p.end) <= 0 && (compare(t, p.end) < 0 || compare(p.start, p.end) === 0))
  .sort((a, b) => (a.end.day - a.start.day) - (b.end.day - b.start.day) || inOrder(a, b));
/** The events that begin while it lasts (the one it ends with is one of them), or last into it. */
export const eventsInPeriod = <E extends Pick<EventRow, 'start_day' | 'start_ms' | 'end_day' | 'end_ms'>>(p: Pick<Period, 'start' | 'end'>, events: readonly E[]): E[] => events.filter((e) => {
  const a = fromStore(e.start_day, e.start_ms);
  return compare(a, p.end) <= 0 && (compare(a, p.start) >= 0 || (e.end_day !== null && compare(fromStore(e.end_day, e.end_ms ?? 0), p.start) > 0));
});

/** What a new one is like: as the last made in its row (or anywhere), in the first colour not used there yet. */
export function newPeriodLook(w: World, row = ''): PeriodLook & { color: string } {
  const all = periods(w), mine = all.filter((p) => p.row === row), last = (l: readonly Period[]) => l.reduce<Period | null>((m, p) => (!m || p.made >= m.made ? p : m), null), as = last(mine) ?? last(all) ?? PLAIN_PERIOD;
  const count = (c: string) => mine.filter((p) => p.color.toLowerCase() === c).length, least = Math.min(...PERIOD_COLORS.map(count));
  return { line: as.line, named: as.named, ends: as.ends, behind: as.behind, history: as.history, beside: as.beside, color: PERIOD_COLORS.find((c) => count(c) === least)! };
}

// ---- made and changed

const put = (tx: Tx, p: Period): void => { const row = { key: KEY + p.id, value: text(p) }; if (tx.world.get('meta', row.key)) tx.update('meta', row); else tx.insert('meta', row); };
/** What is to be kept, checked: with the dates its events give it now, so that it stays there should they go. */
function checked(w: World, p: Period): Period {
  if (!p.from && !p.to && compare(p.start, p.end) > 0) throw new Error('It would end before it starts.');
  if (!isFiniteInstant(p.start) || !isFiniteInstant(p.end)) throw new Error('A period needs a date it begins with and one it ends with.');
  return { ...p, name: p.name.trim(), notes: p.notes.trim(), ...periodDates(w, p) };
}
const called = (p: Period): string => (p.name ? `“${p.name}”` : 'a period');

/** A period made, or one there is kept as it is now. */
export function keepPeriod(world: World, p: Period, label?: string): CommandResult<string> {
  const now = checked(world, p), had = period(world, p.id);
  return run(world, label ?? (had ? (had.name !== now.name && text({ ...had, name: '' }) === text({ ...now, name: '' }) ? `Rename the period ${called(had)} to ${called(now)}` : `Change the period ${called(now)}`) : `New period ${called(now)}`), (tx) => { put(tx, now); return now.id; });
}
/** Several changed alike, or each in its own way, as one step. */
export function changePeriods(world: World, ids: readonly string[], how: Partial<Period> | ((p: Period) => Partial<Period>), label?: string): CommandResult<void> {
  const list = ids.map((id) => period(world, id)).filter((p): p is Period => !!p);
  if (!list.length) throw new Error('That period is no longer there.');
  const next = list.map((p) => checked(world, { ...p, ...(typeof how === 'function' ? how(p) : how) }));
  return run(world, label ?? (next.length === 1 ? (next[0].name !== list[0].name ? `Rename the period ${called(list[0])} to ${called(next[0])}` : `Change the period ${called(next[0])}`) : `Change ${next.length} periods`), (tx) => { for (const p of next) put(tx, p); });
}
export function removePeriods(world: World, ids: readonly string[]): CommandResult<void> {
  const list = ids.map((id) => period(world, id)).filter((p): p is Period => !!p);
  if (!list.length) throw new Error('That period is no longer there.');
  return run(world, list.length === 1 ? `Delete the period ${called(list[0])}` : `Delete ${list.length} periods`, (tx) => { for (const p of list) tx.remove('meta', KEY + p.id); });
}

const putRows = (tx: Tx, rows: readonly PeriodRow[]): void => {
  const plain = rows.length === 1 && !rows[0].id && !rows[0].name && !rows[0].hidden, had = tx.world.get('meta', ROWS), row = { key: ROWS, value: JSON.stringify(rows.map((r) => ({ id: r.id, ...(r.name ? { name: r.name } : {}), ...(r.hidden ? { hidden: true } : {}) }))) };
  if (plain) { if (had) tx.remove('meta', ROWS); } else if (had) tx.update('meta', row); else tx.insert('meta', row);
};
/** A row more, under the others; with periods in it, if any are given. */
export function newPeriodRow(world: World, name: string, list: ReadonlyArray<Omit<Period, 'id' | 'row'>> = []): CommandResult<string> {
  if (!name.trim()) throw new Error('Give the row a name.');
  return run(world, `New row of periods “${name.trim()}”`, (tx) => {
    const id = newId('prow');
    putRows(tx, [...periodRows(world), { id, name: name.trim(), hidden: false }]);
    for (const p of list) put(tx, checked(world, { ...p, id: newId('per'), row: id }));
    return id;
  });
}
/** A row renamed, hidden or shown again, or put elsewhere among the others (`before`: another row's id; null: the last). */
export function changePeriodRow(world: World, id: string, how: { name?: string; hidden?: boolean; before?: string | null }): CommandResult<void> {
  const rows = periodRows(world), was = rows.find((r) => r.id === id);
  if (!was) throw new Error('That row is no longer there.');
  const now = { ...was, ...(how.name !== undefined ? { name: how.name.trim() } : {}), ...(how.hidden !== undefined ? { hidden: how.hidden } : {}) };
  let next = rows.map((r) => (r === was ? now : r));
  if (how.before !== undefined) { next = next.filter((r) => r !== now); const i = how.before === null ? -1 : next.findIndex((r) => r.id === how.before); next.splice(i < 0 ? next.length : i, 0, now); }
  return run(world, how.hidden !== undefined ? `${how.hidden ? 'Hide' : 'Show'} the row “${rowName(was)}”` : how.name !== undefined ? `Rename the row “${rowName(was)}” to “${rowName(now)}”` : `Move the row “${rowName(was)}”`, (tx) => putRows(tx, next));
}
/** A row taken away; its periods go into the first. */
export function removePeriodRow(world: World, id: string): CommandResult<void> {
  const rows = periodRows(world), was = rows.find((r) => r.id === id);
  if (!was || !id) throw new Error('That row cannot be taken away.');
  return run(world, `Take the row “${rowName(was)}” away`, (tx) => {
    for (const p of periods(world)) if (p.row === id) put(tx, { ...p, row: '' });
    putRows(tx, rows.filter((r) => r !== was));
  });
}
/** Every row hidden, or all shown. */
export function hidePeriods(world: World, hidden: boolean): CommandResult<void> {
  return run(world, hidden ? 'Hide the periods' : 'Show the periods', (tx) => putRows(tx, periodRows(world).map((r) => ({ ...r, hidden }))));
}

/** Events about to go: the periods that follow them keep the dates they have now (told within the step that takes them away). */
export function periodsLetGo(tx: Tx, gone: ReadonlySet<string>): void {
  for (const p of periods(tx.world)) if ((p.from && gone.has(p.from)) || (p.to && gone.has(p.to))) { const { from, to, ...rest } = p; put(tx, { ...rest, ...(from && !gone.has(from) ? { from } : {}), ...(to && !gone.has(to) ? { to } : {}) }); }
}

/** The eras of a calendar as periods, one after another; the last lasts to `until`, or as long as the one before. */
export function eraPeriods(def: Pick<CalendarDef, 'eras'>, cal: Calendar, until: Instant, look_: PeriodLook): Array<Omit<Period, 'id' | 'row'>> {
  const eras = def.eras.filter((e) => Number.isFinite(e.start));
  return eras.map((e, i) => {
    const start = cal.fromCivil({ year: e.start }), next = eras[i + 1], far = cal.toCivil(until).year, end = cal.fromCivil({ year: next ? next.start : far > e.start ? far + 1 : e.start + 100 });
    return { ...look_, name: e.name || e.abbr, color: PERIOD_COLORS[i % PERIOD_COLORS.length], start, end, on: [], notes: '', made: Date.now() + i };
  });
}
