// What lies inside what among a chapter's events (S6, D247, D689), and the order each level stands in: a battle in a
// campaign in a war. As the user says, where they say it (part of another by choice, whatever the dates); else by the dates:
// in the shortest longer event that holds it. An event with no date yet is only where it was put. Pure.

import { parseJSON } from '../temporal-engine/engine.ts';
import type { EventRow } from '../world-model/schema.ts';

/** An event as this sees it: when it starts and ends, as numbers that compare (days, years; null: a moment). */
export interface OutlineEvent {
  id: string; name: string; start: number; end: number | null;
  /** (D518, scale-2) Never in a longer event that only holds it by its dates. */
  apart?: boolean;
  /** (D689) Part of this one by choice. */
  partOf?: string;
  /** (D689) It has no date yet, and `start` says nothing; it stands right after this one of those beside it (null: before them all; not said: last). */
  waits?: boolean; after?: string | null;
}

/**
 * The one each event is in, for those that are in one. What is said by choice comes first (a chain that would close into a
 * ring is left open); then the dates, worked out going along the time, so that a thousand events take no longer than they
 * must: events of the same length never hold each other.
 */
export function holders(events: readonly OutlineEvent[]): Map<string, string> {
  const hi = (e: OutlineEvent) => e.end ?? e.start, len = (e: OutlineEvent) => hi(e) - e.start, out = new Map<string, string>();
  /** Whether one is, at any depth, in another. */
  const within = (id: string, other: string): boolean => { for (let up: string | undefined = id; up; up = out.get(up)) if (up === other) return true; return false; };
  if (events.some((e) => e.partOf)) { const here = new Set(events.map((e) => e.id)); for (const e of events) if (e.partOf && here.has(e.partOf) && !within(e.partOf, e.id)) out.set(e.id, e.partOf); }
  const said = out.size > 0;
  let open: OutlineEvent[] = [];
  for (const e of events.filter((x) => !x.waits).sort((a, b) => a.start - b.start || len(b) - len(a) || a.name.localeCompare(b.name))) {
    open = open.filter((o) => hi(o) >= e.start);
    let holder: OutlineEvent | null = null;
    if (!e.apart && !out.has(e.id)) for (const o of open) if (hi(o) >= hi(e) && len(o) > len(e) && (!holder || len(o) < len(holder) || (len(o) === len(holder) && (o.start - holder.start || o.name.localeCompare(holder.name)) < 0)) && !(said && within(o.id, e.id))) holder = o;
    if (holder) out.set(e.id, holder.id);
    if (len(e) > 0) open.push(e);
  }
  return out;
}

/**
 * Each level's events in their order (by what they are in; null: on top): those with a date as they are given, by their
 * start; those with none right after the one they follow. `events`: those with none in the order they were made.
 */
export function levels(events: readonly OutlineEvent[], inside: ReadonlyMap<string, string>): Map<string | null, string[]> {
  const out = new Map<string | null, string[]>(), waiting = new Map<string | null, OutlineEvent[]>(), push = <K, T>(m: Map<K, T[]>, k: K, x: T) => { const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); };
  for (const e of events) { const at = inside.get(e.id) ?? null; if (e.waits) push(waiting, at, e); else push(out, at, e.id); }
  for (const [at, mine] of waiting) {
    const dated = out.get(at) ?? [], here = new Set([...dated, ...mine.map((e) => e.id)]), behind = new Map<string | null, string[]>(), last: string[] = [], seen = new Set<string>(), list: string[] = [];
    for (const e of mine) if (e.after === null || (e.after !== undefined && e.after !== e.id && here.has(e.after))) push(behind, e.after, e.id); else last.push(e.id);
    const put = (ids: readonly string[]) => { const next = [...ids].reverse(); while (next.length) { const id = next.pop()!; if (seen.has(id)) continue; seen.add(id); list.push(id); next.push(...[...(behind.get(id) ?? [])].reverse()); } };
    put(behind.get(null) ?? []); put(dated); put(last);
    // (Any that follow one another in a ring.)
    put(mine.map((e) => e.id));
    out.set(at, list);
  }
  return out;
}

// ---------------------------------------------------------------- what is kept of it, with the event itself

export interface Place { /** Part of this event by choice. */ partOf?: string; /** No date yet: right after this one (null: first). */ after?: string | null; /** In none by its dates alone. */ apart?: boolean }
const PLAIN: Place = Object.freeze({});
/** What is said of an event's place. */
export function placeOf(presentation: string | null | undefined): Place {
  if (!presentation || !/"(?:partOf|after|apart)"/.test(presentation)) return PLAIN;
  const p = parseJSON<Record<string, unknown>>(presentation, {}) ?? {};
  return { ...(typeof p.partOf === 'string' && p.partOf ? { partOf: p.partOf } : {}), ...(p.after === null || typeof p.after === 'string' ? { after: p.after } : {}), ...(p.apart === true ? { apart: true } : {}) };
}
/** Whether a change of an event is no more than which one it comes after. */
export function onlyFollows(was: EventRow, now: EventRow): boolean {
  if (was.presentation === now.presentation || (Object.keys(now) as Array<keyof EventRow>).some((k) => k !== 'presentation' && was[k] !== now[k])) return false;
  const bare = (p: string) => { const { after: _, ...rest } = parseJSON<Record<string, unknown>>(p, {}) ?? {}; return JSON.stringify(rest); };
  return bare(was.presentation) === bare(now.presentation);
}
