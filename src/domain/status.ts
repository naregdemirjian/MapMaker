// What the user says of how far a thing is (D656, D679): a draft, to be checked, done; of an event also that there is
// nothing to draw in it (a death, a journey), so that it no longer counts as unfinished. Nothing is said until the user
// says it. Kept with the project, one row of the `meta` table for each thing ("status:event:<id>"). What still wants
// drawing is worked out here too, and what a chapter has of each.
import type { World } from '../world-model/world.ts';
import { isBaseEvent, type EventRow } from '../world-model/schema.ts';
import { run, type CommandResult } from './commands.ts';
import { chapterNode, chaptersOfEvent, homeChapter, UNSORTED } from './chapters.ts';
import { eventFacts } from './event-table.ts';

export type Status = 'draft' | 'check' | 'done' | 'none';
export type StatusKind = 'event' | 'entity' | 'feature' | 'chapter' | 'shot' | 'map';
export const STATUS_NAMES: Record<Status, string> = { draft: 'Draft', check: 'To check', done: 'Done', none: 'Nothing to draw' };
/** What can be said of a thing of a kind, in the order shown. */
export const statusesOf = (kind: StatusKind): Status[] => (kind === 'event' ? ['draft', 'check', 'done', 'none'] : ['draft', 'check', 'done']);

const TABLE = { event: 'event', entity: 'entity', feature: 'feature', chapter: 'event_group', shot: 'sequence', map: 'map_space' } as const;
const keyOf = (kind: StatusKind, id: string): string => `status:${kind}:${id}`;

const kept = new WeakMap<World, { rev: number; n: number; all: Map<string, Status> }>();
/** All that is said, by `kind:id`. */
export function statuses(w: World): ReadonlyMap<string, Status> {
  const rev = w.tableRevision('meta'), was = kept.get(w);
  if (was?.rev === rev) return was.all;
  const all = new Map<string, Status>();
  for (const m of w.rows('meta')) if (m.key.startsWith('status:') && m.value in STATUS_NAMES) all.set(m.key.slice(7), m.value as Status);
  // (The same as before: the same map, so what hangs on it is not worked out again for a pin or a setting.)
  const same = was && was.all.size === all.size && [...all].every(([k, v]) => was.all.get(k) === v);
  kept.set(w, { rev, n: (was?.n ?? 0) + (same ? 0 : 1), all: same ? was.all : all });
  return same ? was.all : all;
}
/** A number that changes whenever any of it does. */
export const statusStamp = (w: World): number => { statuses(w); return kept.get(w)!.n; };
export const statusOf = (w: World, kind: StatusKind, id: string): Status | null => statuses(w).get(`${kind}:${id}`) ?? null;

/** Said of these things (null: nothing any more). */
export function setStatus(world: World, kind: StatusKind, ids: readonly string[], status: Status | null): CommandResult<void> {
  const rows = ids.map((id) => world.get(TABLE[kind], id) as { id: string; name: string } | undefined).filter((r): r is { id: string; name: string } => !!r);
  if (!rows.length) throw new Error('That is no longer there.');
  if (status && !statusesOf(kind).includes(status)) throw new Error('Only an event can have nothing to draw.');
  const what = rows.length === 1 ? `“${rows[0].name}”` : `${rows.length} ${kind === 'event' ? 'events' : 'things'}`;
  return run(world, status ? `${what}: ${STATUS_NAMES[status].toLowerCase()}` : `${what}: no status`, (tx) => {
    for (const r of rows) {
      const key = keyOf(kind, r.id), had = world.get('meta', key);
      if (!status) { if (had) tx.remove('meta', key); } else if (!had) tx.insert('meta', { key, value: status }); else if (had.value !== status) tx.update('meta', { key, value: status });
    }
  });
}

const tests = new WeakMap<object, { said: ReadonlyMap<string, Status>; test: (id: string) => boolean }>();
/** Whether an event wants no more drawing: something is drawn in it, or the user said there is nothing to draw. (The same function until something of it changes.) */
export function drawnTest(w: World): (id: string) => boolean {
  const facts = eventFacts(w), said = statuses(w), was = tests.get(facts);
  if (was?.said === said) return was.test;
  const test = (id: string) => facts.has(id) || said.get(`event:${id}`) === 'none';
  tests.set(facts, { said, test });
  return test;
}

/** What happens to one person, or on the way somewhere: seldom a change of land. */
const PERSONAL = /\b(dies|died|death|killed|murdered|assassinated|executed|born|birth|marr(y|ies|ied|iage)|wedding|crowned|coronation|enthroned|elected|chosen|appointed|made (great )?(king|queen|khan|khagan|emperor|empress|sultan|shah|pope|president|chancellor|tsar)|becomes|became|converts?|converted|returns?|returned|reaches|reached|arrives?|arrived|sets out|sails|travels?|travelled|journeys?|visits?|visited|meets?|meeting|embassy|envoys?|letters?|writes|written|history|book|speech|founds? the order|discovers?|discovered|invents?|invented)\b/i;
const LAND_TYPES = new Set(['founding', 'conquest', 'war', 'treaty', 'revolution', 'collapse']);

/**
 * Whether an event with nothing drawn in it is likely to want land. A guess, and only ever shown as one: by its name (a
 * death, a journey), by what most events of its type have in this project, else by what the type is.
 */
export function landLikely(w: World): (e: Pick<EventRow, 'id' | 'name' | 'type_id'>) => boolean {
  const facts = eventFacts(w), of = new Map<string, { all: number; land: number }>();
  for (const e of w.rows('event')) {
    if (isBaseEvent(e.id)) continue;
    const t = of.get(e.type_id) ?? { all: 0, land: 0 };
    of.set(e.type_id, t);
    t.all++;
    if (facts.get(e.id)?.changes.some(([k]) => k === 'assign' || k === 'annex' || k === 'system')) t.land++;
  }
  return (e) => {
    if (PERSONAL.test(e.name)) return false;
    const t = of.get(e.type_id), share = t && t.all > 4 ? t.land / t.all : null;
    if (share !== null && share >= 0.5) return true;
    return LAND_TYPES.has(e.type_id) || (share !== null && share >= 0.25);
  };
}

/** How far the events of a chapter are, those of the chapters inside it with them. */
export interface Progress { events: number; toDraw: number; draft: number; check: number; done: number }
const told = new WeakMap<World, { key: string; of: Map<string, Progress> }>();
/** Of every chapter that has any of these events (each event once in every chapter it is in, and in those they are inside). */
export function chapterProgress(w: World, events: readonly { id: string }[], sig: string): Map<string, Progress> {
  const key = `${sig}|${w.tableRevision('event')}|${w.tableRevision('effect')}|${w.tableRevision('feature')}|${w.tableRevision('relation')}|${statusStamp(w)}|${w.tableRevision('event_group')}|${w.tableRevision('event_group_member')}`;
  const was = told.get(w);
  if (was?.key === key) return was.of;
  const said = statuses(w), drawn = drawnTest(w), of = new Map<string, Progress>();
  for (const e of events) {
    if (isBaseEvent(e.id)) continue;
    const st = said.get(`event:${e.id}`), undrawn = !drawn(e.id), into = new Set<string>();
    for (const g of chaptersOfEvent(w, e.id)) for (let n = chapterNode(w, g); n && !into.has(n.id); n = n.parent ? chapterNode(w, n.parent) : undefined) into.add(n.id);
    if (homeChapter(w, e.id) === null) into.add(UNSORTED);
    for (const g of into) {
      let p = of.get(g);
      if (!p) of.set(g, (p = { events: 0, toDraw: 0, draft: 0, check: 0, done: 0 }));
      p.events++;
      if (undrawn) p.toDraw++;
      if (st && st !== 'none') p[st]++;
    }
  }
  told.set(w, { key, of });
  return of;
}
/** In words: "6 still to draw, 2 to check" (nothing, where there is nothing to say). */
export const progressParts = (p: Progress | undefined): Array<{ says: string; status: 'undrawn' | Status }> => (!p ? [] : [
  { says: `${p.toDraw} still to draw`, status: 'undrawn' as const, n: p.toDraw }, { says: `${p.check} to check`, status: 'check' as const, n: p.check },
  { says: `${p.draft} ${p.draft === 1 ? 'draft' : 'drafts'}`, status: 'draft' as const, n: p.draft }, { says: `${p.done} done`, status: 'done' as const, n: p.done },
].filter((x) => x.n > 0).map(({ says, status }) => ({ says, status })));
export const progressSays = (p: Progress | undefined): string[] => progressParts(p).map((x) => x.says);
