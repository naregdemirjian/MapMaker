// Where an event stands in its chapter's list (D689). An event with a date stands by its date, inside the shortest longer
// one that holds it. What the dates do not say is kept with the event itself (`presentation`, beside `apart`, D518): that it
// is part of another by choice; and, of one with no date yet, which of those beside it it comes after.
// Whatever else is done to events (deleted, given dates, put into another chapter) leaves those with no date where they
// stand: what followed one that is gone follows the one before it (`keepingPlaces`).
import { fromStore, isNoDate } from '../core-time/index.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { branchCuts, eventSeen } from '../temporal-engine/branches.ts';
import { isBaseEvent, undated, type EventRow } from '../world-model/schema.ts';
import type { Tx, World } from '../world-model/world.ts';
import { homeChapter } from './chapters.ts';
import { groupsApart, homeTo, run, type CommandResult } from './commands.ts';
import { holders, levels, placeOf, type OutlineEvent, type Place } from './event-outline.ts';

/** Said otherwise (undefined: no longer said). */
function say(tx: Tx, id: string, patch: { [K in keyof Place]: Place[K] | undefined }): void {
  const e = tx.world.get('event', id);
  if (!e) return;
  const was = placeOf(e.presentation), keys = Object.keys(patch) as Array<keyof Place>;
  if (keys.every((k) => was[k] === patch[k])) return;
  const p: Record<string, unknown> = { ...(parseJSON<Record<string, unknown>>(e.presentation, {}) ?? {}) };
  for (const k of keys) if (patch[k] === undefined) delete p[k]; else p[k] = patch[k];
  tx.patch('event', id, { presentation: JSON.stringify(p) });
}

const startOf = (e: EventRow): number => e.start_day + e.start_ms / 86_400_000;
/** An event as the outline sees it. */
export const outlineEvent = (e: EventRow, flat = false): OutlineEvent => {
  const p = placeOf(e.presentation), start = startOf(e), end = e.end_day === null ? null : e.end_day + (e.end_ms ?? 0) / 86_400_000;
  return { id: e.id, name: e.name, start, end: end !== null && end > start ? end : null, apart: flat || p.apart, partOf: p.partOf, ...(undated(e) ? { waits: true, after: p.after } : {}) };
};

/** A chapter's own events as its list has them. */
export interface Standing {
  /** The one each is in, for those that are in one; and each level's events in their order (null: on top). */
  inside: ReadonlyMap<string, string>; levels: ReadonlyMap<string | null, readonly string[]>;
  /** Those with no date yet. */
  waits: ReadonlySet<string>;
}
/** `chapter` null: those that are in none. */
export function standing(w: World, chapter: string | null): Standing {
  const cuts = branchCuts(w, w.branch), flat = !!chapter && groupsApart(w).has(chapter), mine = w.rows('event').filter((e) => !isBaseEvent(e.id) && homeChapter(w, e.id) === chapter && eventSeen(cuts, e));
  const list = [...mine.filter((e) => !undated(e)).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms || a.created_seq - b.created_seq), ...mine.filter(undated).sort((a, b) => a.created_seq - b.created_seq)].map((e) => outlineEvent(e, flat)), inside = holders(list);
  return { inside, levels: levels(list, inside), waits: new Set(mine.filter(undated).map((e) => e.id)) };
}

const insides = new WeakMap<World, { key: string; of: Map<string | null, ReadonlyMap<string, string>> }>();
/** The same, only what each event is inside; kept until something of them changes. */
export function insideOf(w: World, chapter: string | null): ReadonlyMap<string, string> {
  const key = [w.branch, ...(['event', 'event_group', 'event_group_member', 'meta', 'branch'] as const).map((t) => w.tableRevision(t))].join('|');
  let had = insides.get(w);
  if (had?.key !== key) insides.set(w, (had = { key, of: new Map() }));
  let inside = had.of.get(chapter);
  if (!inside) had.of.set(chapter, (inside = standing(w, chapter).inside));
  return inside;
}

/** A level is made to stand in this order: what those with no date in it follow is said anew, for as few as it takes. */
function inThisOrder(tx: Tx, wanted: readonly string[]): void {
  const w = tx.world, row = (id: string) => w.get('event', id)!, waits = new Set(wanted.filter((id) => undated(row(id)))), before = (id: string) => wanted[wanted.indexOf(id) - 1] ?? null;
  if (!waits.size) return;
  const given = [...wanted.filter((id) => !waits.has(id)), ...[...waits].sort((a, b) => row(a).created_seq - row(b).created_seq)], follows = (id: string) => placeOf(row(id).presentation).after;
  for (let n = 0; n <= waits.size; n++) {
    const now = levels(given.map((id) => ({ id, name: '', start: 0, end: null, ...(waits.has(id) ? { waits: true, after: follows(id) } : {}) })), new Map()).get(null)!, i = now.findIndex((id, k) => id !== wanted[k]);
    if (i < 0) return;
    const one = waits.has(wanted[i]) && follows(wanted[i]) !== before(wanted[i]) ? wanted[i] : now[i];
    say(tx, one, { after: before(one) });
  }
}
/** One with a date put into a level by it: after the last that is not later, and those said to follow that one. */
function byDate(w: World, list: string[], id: string): void {
  const row = (x: string) => w.get('event', x)!, t = startOf(row(id));
  let at = 0;
  list.forEach((x, i) => { if (!undated(row(x)) && startOf(row(x)) <= t) at = i + 1; });
  while (at < list.length && undated(row(list[at])) && placeOf(row(list[at]).presentation).after !== undefined) at++;
  list.splice(at, 0, id);
}

/** `act` done to some events, those with no date yet beside them left where they stand. */
export function keepingPlaces(tx: Tx, ids: Iterable<string>, act: () => void): void {
  const w = tx.world, these = new Set(ids);
  if (!w.rows('event').some(undated)) { act(); return; }
  const homes = new Set([...these].filter((id) => w.get('event', id)).map((id) => homeChapter(w, id))), before = [...homes].map((c) => ({ c, was: standing(w, c) })).filter((x) => x.was.waits.size);
  act();
  for (const { c, was } of before) {
    const now = standing(w, c), at = (id: string) => now.inside.get(id) ?? null, there = new Set([...now.levels.values()].flat()), start = (id: string) => startOf(w.get('event', id)!);
    for (const [up, list] of was.levels) {
      const here = now.levels.get(up);
      if (!here || !here.some((id) => now.waits.has(id))) continue;
      // (In place of one that is gone: what was inside it, where that has come up.)
      const moved = new Set(these), still = (of: readonly string[], came: boolean): string[] => of.flatMap((id) => { if (!there.has(id)) return still(was.levels.get(id) ?? [], true); if (came) moved.add(id); return at(id) === up ? [id] : []; });
      const kept = still(list, false), firm = kept.filter((id) => !now.waits.has(id) && !moved.has(id));
      // (One with a date that no longer stands between the same others: put where its date says.)
      const wanted = kept.filter((id) => { if (now.waits.has(id) || !moved.has(id)) return true; const i = kept.indexOf(id), t = start(id); return firm.every((x) => (kept.indexOf(x) < i ? start(x) <= t : start(x) >= t)); }), are = new Set(wanted);
      here.forEach((id, i) => { if (are.has(id)) return; if (now.waits.has(id)) wanted.splice(i ? wanted.indexOf(here[i - 1]) + 1 : 0, 0, id); else byDate(w, wanted, id); });
      inThisOrder(tx, wanted);
    }
  }
}

/** All that is part of some events by choice, at any depth, in the same chapter: what goes where they go. */
export function partsBy(w: World, ids: Iterable<string>): string[] {
  const all = new Set(ids), of = new Map<string, string[]>();
  for (const e of w.rows('event')) { const up = placeOf(e.presentation).partOf; if (up && homeChapter(w, e.id) === homeChapter(w, up)) { const l = of.get(up); if (l) l.push(e.id); else of.set(up, [e.id]); } }
  if (of.size) for (const id of all) for (const p of of.get(id) ?? []) all.add(p);
  return [...all];
}
/** `act` changes the chapters of one: where its home changes, what is part of it by choice goes along. */
export function withItsParts(tx: Tx, id: string, act: () => void): void {
  const w = tx.world, was = homeChapter(w, id), all = partsBy(w, [id]);
  keepingPlaces(tx, all, () => { act(); const now = homeChapter(w, id); if (now !== was && all.length > 1) homeTo(tx, all.filter((x) => x !== id), now); });
}
/** Before events are taken away: what is part of them by choice goes up into what they are in. */
export function partsLetGo(tx: Tx, gone: ReadonlySet<string>): void {
  const w = tx.world;
  for (const e of w.rows('event')) {
    let up = gone.has(e.id) ? undefined : placeOf(e.presentation).partOf;
    if (!up || !gone.has(up)) continue;
    const { inside } = standing(w, homeChapter(w, e.id));
    while (up && gone.has(up)) up = inside.get(up);
    say(tx, e.id, { partOf: up });
  }
}

/** Where events are put. */
export interface Put {
  /** The event they become part of (null: none). It is in a chapter: they go there. */
  under: string | null;
  /** With no date yet: right after this one of those there (null: before them all; not said: last). */
  after?: string | null;
  /** On top: of this chapter (null: in none). Not said: of the one each is in. */
  chapter?: string | null;
}
/** Those of some events that are in no other of them. */
const outermost = (w: World, ids: readonly string[]): string[] => { const set = new Set(ids), kept = new Map<string | null, Standing>(), st = (id: string) => { const c = homeChapter(w, id); let s = kept.get(c); if (!s) kept.set(c, (s = standing(w, c))); return s; }; return ids.filter((id) => { const { inside } = st(id); for (let up = inside.get(id); up; up = inside.get(up)) if (set.has(up)) return false; return true; }); };

/** The same, within a change being made. */
export function putIn(tx: Tx, ids: readonly string[], to: Put): void {
  const w = tx.world, h = to.under, into = h ? homeChapter(w, h) : to.chapter, all = partsBy(w, ids), homes = new Set(into !== undefined ? [into] : ids.map((id) => homeChapter(w, id)));
  keepingPlaces(tx, all, () => {
    const going = into === undefined ? [] : ids.filter((id) => homeChapter(w, id) !== into);
    if (going.length) homeTo(tx, partsBy(w, going), into!);
    for (const id of ids) say(tx, id, { partOf: h ?? undefined, apart: undefined });
    // (On top, and yet its dates alone would put it into another.)
    if (!h) for (const c of homes) { const { inside } = standing(w, c); for (const id of ids) if (inside.has(id)) say(tx, id, { apart: true }); }
  });
  const waits = ids.filter((id) => undated(w.get('event', id)!));
  if (!waits.length) return;
  for (const c of homes) {
    const now = standing(w, c).levels.get(h) ?? [], mine = waits.filter((id) => now.includes(id)), rest = now.filter((id) => !mine.includes(id)), at = to.after === undefined ? rest.length : to.after === null ? 0 : rest.indexOf(to.after) + 1 || rest.length;
    if (!mine.length) continue;
    // (Where the user says it, it is written down, though it would stand there anyway; not said: last, whatever comes.)
    mine.forEach((id, i) => say(tx, id, { after: to.after === undefined ? undefined : i ? mine[i - 1] : rest[at - 1] ?? null }));
    inThisOrder(tx, [...rest.slice(0, at), ...mine, ...rest.slice(at)]);
  }
}

/** Where a new event is to stand: an event there is by its id, one made with it by its number among them (see `Put`). `own`: on top, though its dates alone would put it into another. */
export interface PlaceOfNew { under?: string | number | null; after?: string | number | null; own?: boolean }
/** Those just made put where they are to stand (`ids`: all of them). */
export function putMade(tx: Tx, ids: readonly string[], places: ReadonlyArray<PlaceOfNew | undefined>): void {
  const w = tx.world, of = (x: string | number | null | undefined) => (typeof x === 'number' ? ids[x] ?? null : x), none = (id: string) => undated(w.get('event', id)!);
  const beside = new Map<string | null, number[]>();
  ids.forEach((id, i) => {
    const at = places[i];
    if (!at) return;
    // (Part of one made with them: no other has to give way.)
    if (typeof at.under === 'number' && ids[at.under] !== id) { say(tx, id, { partOf: of(at.under)!, after: none(id) ? of(at.after) : undefined }); return; }
    const under = of(at.under) ?? null;
    if (under && (under === id || !w.get('event', under))) return;
    if (!none(id)) {
      // (Its dates alone put it there, or deeper: nothing needs to be said.)
      if (!under) { if (at.own) putIn(tx, [id], { under: null }); return; }
      const { inside } = standing(w, homeChapter(w, id));
      for (let up = inside.get(id); up; up = inside.get(up)) if (up === under) return;
    }
    const l = beside.get(under);
    if (l) l.push(i); else beside.set(under, [i]);
  });
  for (const [under, mine] of beside) putIn(tx, mine.map((i) => ids[i]), { under, after: of(places[mine[0]]!.after) });
}

const named = (evs: readonly EventRow[]): string => (evs.length === 1 ? `"${evs[0].name}"` : `${evs.length} events`);
function chosen(w: World, ids: readonly string[]): EventRow[] {
  const evs = outermost(w, ids.filter((id) => !isBaseEvent(id) && w.get('event', id))).map((id) => w.get('event', id)!);
  if (!evs.length) throw new Error('Choose an event first.');
  return evs;
}

/** (D689) Events put into another as parts of it, whatever their dates; or on top of a chapter, on their own. */
export function putInList(world: World, ids: readonly string[], to: Put): CommandResult<void> {
  const h = to.under ? world.get('event', to.under) : null;
  if (to.under && (!h || isBaseEvent(to.under))) throw new Error('That event no longer exists.');
  const evs = chosen(world, ids);
  if (h) { const { inside } = standing(world, homeChapter(world, h.id)); for (const e of evs) for (let up: string | undefined = h.id; up; up = inside.get(up)) if (up === e.id) throw new Error(up === h.id ? 'An event cannot be part of itself.' : `"${h.name}" is part of "${e.name}" itself.`); }
  const into = to.chapter !== undefined && evs.some((e) => homeChapter(world, e.id) !== to.chapter), out = evs.some((e) => standing(world, homeChapter(world, e.id)).inside.has(e.id));
  return run(world, h ? `${named(evs)} part of "${h.name}"` : into ? `Move ${named(evs)} to ${to.chapter ? `"${world.get('event_group', to.chapter)?.name}"` : 'no chapter'}` : out ? `${named(evs)} on ${evs.length === 1 ? 'its' : 'their'} own` : `Move ${named(evs)}`, (tx) => putIn(tx, evs.map((e) => e.id), to));
}

/** (D689) Events taken one level out: into what holds the one that held them, or on top; those with no date yet right after it. */
export function takeOut(world: World, ids: readonly string[]): CommandResult<void> {
  const evs = chosen(world, ids), up = new Map(evs.map((e) => { const { inside } = standing(world, homeChapter(world, e.id)), h = inside.get(e.id); return [e.id, h ? { h, over: inside.get(h) ?? null } : null] as const; })), mine = evs.filter((e) => up.get(e.id));
  if (!mine.length) throw new Error(`${named(evs)} ${evs.length === 1 ? 'is' : 'are'} part of no other event.`);
  const last = new Map<string, string>(), from = mine.length === 1 ? world.get('event', up.get(mine[0].id)!.h)!.name : null;
  return run(world, from ? `${named(mine)} out of "${from}"` : `${named(mine)} one level out`, (tx) => {
    for (const e of mine) {
      const { h, over } = up.get(e.id)!, c = homeChapter(world, e.id);
      putIn(tx, [e.id], { under: over, after: last.get(h) ?? h });
      last.set(h, e.id);
      // (Where its dates alone put it there, nothing needs to be said.)
      if (over && !undated(world.get('event', e.id)!)) { say(tx, e.id, { partOf: undefined }); if (standing(world, c).inside.get(e.id) !== over) say(tx, e.id, { partOf: over }); }
    }
  });
}

/** (D689) Events with no date yet put one place up or down among those beside them; one with a date stands by it. */
export function moveInList(world: World, ids: readonly string[], by: -1 | 1): CommandResult<void> {
  const evs = chosen(world, ids), mine = evs.filter(undated);
  if (!mine.length) throw new Error(`${named(evs)} ${evs.length === 1 ? 'has a date, and stands by it' : 'have dates, and stand by them'}.`);
  return run(world, `Move ${named(mine)} ${by < 0 ? 'up' : 'down'}`, (tx) => {
    const set = new Set(mine.map((e) => e.id)), stuck = new Set<string>();
    for (const c of new Set(mine.map((e) => homeChapter(world, e.id)))) for (const [, now] of standing(world, c).levels) {
      const list = [...now], order = list.filter((id) => set.has(id)), these = [...order];
      if (!order.length) continue;
      for (const id of by < 0 ? order : order.reverse()) {
        const i = list.indexOf(id), next = list[i + by];
        if (next === undefined || stuck.has(next)) { stuck.add(id); continue; }
        list[i] = next; list[i + by] = id;
      }
      for (const id of these) say(tx, id, { after: list[list.indexOf(id) - 1] ?? null });
      inThisOrder(tx, list);
    }
  });
}

/** Where an event with no date yet must lie, as far as its place says (D689): not before the last date over it, nor after the first under it; within what it is in. Null: nothing says. */
export function mustLie(w: World, id: string): { from: EventRow | null; to: EventRow | null; within: EventRow | null } | null {
  const { inside, levels: at, waits } = standing(w, homeChapter(w, id));
  let from: EventRow | null = null, to: EventRow | null = null, within: EventRow | null = null;
  for (let up: string | undefined = inside.get(id); up && !within; up = inside.get(up)) if (!waits.has(up)) within = w.get('event', up)!;
  const list = at.get(inside.get(id) ?? null) ?? [], i = list.indexOf(id);
  for (let k = i - 1; k >= 0 && !from; k--) if (!waits.has(list[k])) from = w.get('event', list[k])!;
  for (let k = i + 1; k < list.length && !to; k++) if (!waits.has(list[k])) to = w.get('event', list[k])!;
  return from || to || within ? { from, to, within } : null;
}
/** A start for an event as it is written: `NO_DATE` means none yet. */
export const startSaid = (e: EventRow) => { const t = fromStore(e.start_day, e.start_ms); return isNoDate(t) ? null : t; };
