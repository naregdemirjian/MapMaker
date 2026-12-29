// (D624, story line step 2) Who takes part in an event: countries, characters, cities chosen by the user, or names
// typed in for anyone not on the map. Kept in the event's presentation settings as `takesPart` (as `apart` is);
// missing in old events (nobody chosen). Its changes on the map are only suggestions: nothing is filled in unasked.
import { run, type CommandResult } from './commands.ts';
import type { World } from '../world-model/world.ts';
import type { EffectRow } from '../world-model/schema.ts';
import { parseJSON } from '../temporal-engine/engine.ts';

/** One who takes part: a thing of the map (by its id), or a name typed in. */
export type TakesPart = { entity: string } | { name: string };

/** The kinds of things of the map that can take part (not planets or stars). */
export const canTakePart = (typeId: string) => typeId !== 'body';

const clean = (x: unknown): TakesPart | null => {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (typeof o.entity === 'string' && o.entity) return { entity: o.entity };
  if (typeof o.name === 'string' && o.name.trim()) return { name: o.name.trim() };
  return null;
};

/** The same one (a thing by its id, a name whatever its letters' case). */
export const sameOne = (a: TakesPart, b: TakesPart) =>
  'entity' in a ? 'entity' in b && a.entity === b.entity : 'name' in b && a.name.toLowerCase() === b.name.toLowerCase();

/** Who takes part, as kept (bad or repeated entries left out; things since deleted left out when a world is given). */
export function takesPartOf(presentation: string | null | undefined, world?: World): TakesPart[] {
  const got = parseJSON<Record<string, unknown>>(presentation ?? '', {})?.takesPart;
  const out: TakesPart[] = [];
  for (const x of Array.isArray(got) ? got : []) {
    const c = clean(x);
    if (!c || out.some((o) => sameOne(o, c))) continue;
    if (world && 'entity' in c && !world.get('entity', c.entity)) continue;
    out.push(c);
  }
  return out;
}

/** Who takes part in an event, set (one undo step); an empty list removes the setting. */
export function setTakesPart(world: World, eventId: string, list: TakesPart[], label?: string): CommandResult {
  const e = world.get('event', eventId);
  if (!e) throw new Error('That event no longer exists.');
  const kept: TakesPart[] = [];
  for (const x of list) {
    const c = clean(x);
    if (!c || kept.some((o) => sameOne(o, c))) continue;
    if ('entity' in c && !world.get('entity', c.entity)) throw new Error('That one is no longer on the map.');
    kept.push(c);
  }
  const p = parseJSON<Record<string, unknown>>(e.presentation, {}) ?? {};
  if (kept.length) p.takesPart = kept; else delete p.takesPart;
  return run(world, label ?? `Who takes part in "${e.name}"`, (tx) => tx.patch('event', eventId, { presentation: JSON.stringify(p) }));
}

/**
 * What a typed name stands for: a thing of the map of that name (its letters' case aside; also a name it has had,
 * if `alsoCalled` gives them); (D629) else the one thing whose name begins with it as whole words ("Kublai": the map's
 * "Kublai Khan"; never a guess between several); else the name itself.
 */
export function fromTyped(world: World, typed: string, alsoCalled?: (entityId: string) => string[]): TakesPart | null {
  const n = typed.trim();
  if (!n) return null;
  const low = n.toLowerCase();
  const things = world.all('entity').filter((x) => canTakePart(x.type_id));
  const hit = things.find((x) => x.name.toLowerCase() === low) ?? (alsoCalled && things.find((x) => alsoCalled(x.id).some((a) => a.toLowerCase() === low)));
  if (hit) return { entity: hit.id };
  const starts = (name: string) => { const l = name.toLowerCase(); return l.startsWith(low) && !/[\p{L}\p{N}]/u.test(l.charAt(low.length)); };
  const some = things.filter((x) => starts(x.name) || (alsoCalled?.(x.id).some(starts) ?? false));
  return some.length === 1 ? { entity: some[0].id } : { name: n };
}

/** One added (at the end), or taken out if already there; the new list. */
export function toggled(list: TakesPart[], one: TakesPart): TakesPart[] {
  return list.some((o) => sameOne(o, one)) ? list.filter((o) => !sameOne(o, one)) : [...list, one];
}

/**
 * The things of the map an event's changes name, in the order of its changes (each once): who gains land, who
 * annexes and is annexed, who is renamed or placed, both sides of a relationship, what a drawn shape stands for,
 * who holds stars and lanes. Only suggestions, shown beside the list.
 */
export function suggestedTakesPart(world: World, eventId: string): string[] {
  return namedBy(world, world.all('effect').filter((f) => f.event_id === eventId));
}

/** (D648) What each event's changes name (as `suggestedTakesPart`), for all events at once: events naming none left out. */
export function suggestedTakesPartAll(world: World): Map<string, string[]> {
  const by = new Map<string, EffectRow[]>();
  for (const f of world.all('effect')) { if (!f.event_id) continue; const l = by.get(f.event_id) ?? []; l.push(f); by.set(f.event_id, l); }
  const out = new Map<string, string[]>();
  for (const [id, fs] of by) { const l = namedBy(world, fs); if (l.length) out.set(id, l); }
  return out;
}

function namedBy(world: World, given: readonly EffectRow[]): string[] {
  const out: string[] = [], seen = new Set<string>();
  const add = (id: unknown) => {
    if (typeof id !== 'string' || !id || seen.has(id)) return;
    const e = world.get('entity', id);
    if (!e || !canTakePart(e.type_id)) return;
    seen.add(id); out.push(id);
  };
  const effects = [...given].sort((a, b) => a.ordinal - b.ordinal);
  for (const f of effects) {
    const i = parseJSON<Record<string, unknown>>(f.intent, {}) ?? {};
    if (i.op === 'shift') continue;
    add(i.to); add(i.from); add(i.entity); add(i.owner); add(i.rival); add(i.sphere);
    if (f.kind === 'relate' && typeof i.relation === 'string') { const r = world.get('relation', i.relation); if (r) { add(r.a); add(r.b); } }
    if (f.kind === 'shape' && typeof i.feature === 'string') add(world.get('feature', i.feature)?.entity_id);
    const res = parseJSON<{ set?: unknown }>(f.resolution, {})?.set;
    if (Array.isArray(res)) for (const pair of res) if (Array.isArray(pair)) add(pair[1]);
  }
  return out;
}

// (D628, story line step 2, second half) A line for each who takes part: each one's line is named by a key, the
// same for a thing of the map at every event (by its id) and for a typed name whatever its letters' case.
const PART = 'part:';

/** The story line's line of one who takes part. */
export const partLine = (one: TakesPart) => ('entity' in one ? `${PART}e:${one.entity}` : `${PART}n:${one.name.toLowerCase()}`);
/** Whether a line is one who takes part's. */
export const isPartLine = (line: string | null | undefined): line is string => !!line && line.startsWith(PART);
/** Who a line is for (a typed name in small letters: `sameOne` takes it as the same name); null: not such a line. */
export function partOfLine(line: string | null | undefined): TakesPart | null {
  if (!isPartLine(line)) return null;
  const rest = line.slice(PART.length);
  if (rest.startsWith('e:') && rest.length > 2) return { entity: rest.slice(2) };
  if (rest.startsWith('n:') && rest.length > 2) return { name: rest.slice(2) };
  return null;
}

/** One who takes part as a line: who, its key, and the date (in years) of the first event it is on. */
export interface PartLine { line: string; one: TakesPart; first: number }

/**
 * The lines of those who take part in the events given (each event: its start in years, who takes part), in the order
 * they first take part (at one date: by name); a typed name as first written.
 */
export function partLines(events: Iterable<{ t0: number; parts: readonly TakesPart[] }>, nameOf: (one: TakesPart) => string): PartLine[] {
  const by = new Map<string, PartLine>();
  for (const e of events) for (const one of e.parts) {
    const line = partLine(one), had = by.get(line);
    if (!had) by.set(line, { line, one, first: e.t0 });
    else if (e.t0 < had.first) had.first = e.t0;
  }
  return [...by.values()].sort((a, b) => a.first - b.first || nameOf(a.one).localeCompare(nameOf(b.one)) || (a.line < b.line ? -1 : 1));
}

/** The name of one who takes part's line: a thing of the map's own name, or the name as typed at the first event it is on. */
export function partLineName(world: World, line: string): string | null {
  const one = partOfLine(line);
  if (!one) return null;
  if ('entity' in one) return world.get('entity', one.entity)?.name ?? null;
  for (const e of world.all('event').sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms)) {
    const hit = takesPartOf(e.presentation).find((o) => sameOne(o, one));
    if (hit && 'name' in hit) return hit.name;
  }
  return one.name;
}
