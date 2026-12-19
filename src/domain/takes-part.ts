// (D624, story line step 2) Who takes part in an event: countries, characters, cities chosen by the user, or names
// typed in for anyone not on the map. Kept in the event's presentation settings as `takesPart` (as `apart` is);
// missing in old events (nobody chosen). Its changes on the map are only suggestions: nothing is filled in unasked.
import { run, type CommandResult } from './commands.ts';
import type { World } from '../world-model/world.ts';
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
 * if `alsoCalled` gives them), else the name itself.
 */
export function fromTyped(world: World, typed: string, alsoCalled?: (entityId: string) => string[]): TakesPart | null {
  const n = typed.trim();
  if (!n) return null;
  const low = n.toLowerCase();
  const things = world.all('entity').filter((x) => canTakePart(x.type_id));
  const hit = things.find((x) => x.name.toLowerCase() === low) ?? (alsoCalled && things.find((x) => alsoCalled(x.id).some((a) => a.toLowerCase() === low)));
  return hit ? { entity: hit.id } : { name: n };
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
  const out: string[] = [], seen = new Set<string>();
  const add = (id: unknown) => {
    if (typeof id !== 'string' || !id || seen.has(id)) return;
    const e = world.get('entity', id);
    if (!e || !canTakePart(e.type_id)) return;
    seen.add(id); out.push(id);
  };
  const effects = world.all('effect').filter((f) => f.event_id === eventId).sort((a, b) => a.ordinal - b.ordinal);
  for (const f of effects) {
    const i = parseJSON<Record<string, unknown>>(f.intent, {}) ?? {};
    if (i.op === 'shift') continue;
    add(i.to); add(i.from); add(i.entity);
    if (f.kind === 'relate' && typeof i.relation === 'string') { const r = world.get('relation', i.relation); if (r) { add(r.a); add(r.b); } }
    if (f.kind === 'shape' && typeof i.feature === 'string') add(world.get('feature', i.feature)?.entity_id);
    const res = parseJSON<{ set?: unknown }>(f.resolution, {})?.set;
    if (Array.isArray(res)) for (const pair of res) if (Array.isArray(pair)) add(pair[1]);
  }
  return out;
}
