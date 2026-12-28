// Finding anything in a project (D656, D681): by its name, a name it went by, the words of its texts, or who is in it;
// narrowed by when, what kind, which chapter, who, where, how far it is said to be, when it was last changed, or what is
// loose about it. What is asked for is a small plain thing (`Ask`), so that it can be kept as a list of the user's own,
// which is then worked out anew whenever it is looked at.
import { compare, fromStore, NEG_INF, type Instant } from '../core-time/index.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { dateAt, type ShotSettings } from '../presentation/sequence.ts';
import { isBaseEvent, type EntityRow, type EventRow, type FeatureRow } from '../world-model/schema.ts';
import type { World } from '../world-model/world.ts';
import { chapterFacts, chapterSettings, chapterTree, chapterWithin, homeChapter, inChapter, UNSORTED } from './chapters.ts';
import { describeRelation, run, type CommandResult } from './commands.ts';
import { fold } from './fold.ts';
import type { LandLedger, LandLine } from './land-ledger.ts';
import { drawnTest, statusOf, type Status, type StatusKind } from './status.ts';
import { takesPartOf } from './takes-part.ts';
import { eventDates, everyoneIn } from './thing-history.ts';
import { period, periods, periodSeen } from './periods.ts';
import { savedView, savedViews } from './views.ts';

/** What a thing found is, in the project's own tables. */
export type FoundKind = 'event' | 'entity' | 'chapter' | 'period' | 'feature' | 'shot' | 'chart' | 'view' | 'map' | 'relation' | 'layer';
/** And what it is listed as, in the order of the lists. */
export const FIND_KINDS = ['event', 'country', 'city', 'person', 'other', 'area', 'chapter', 'period', 'shot', 'chart', 'view', 'map', 'relation', 'layer'] as const;
export type FindKind = (typeof FIND_KINDS)[number];
export const KIND_WORDS: Record<FindKind, { one: string; many: string }> = {
  event: { one: 'Event', many: 'Events' }, country: { one: 'Country', many: 'Countries' }, city: { one: 'City', many: 'Cities' }, person: { one: 'Person', many: 'People' }, other: { one: 'Other', many: 'Others' },
  area: { one: 'Area, line or point', many: 'Areas, lines and points' }, chapter: { one: 'Chapter', many: 'Chapters' }, period: { one: 'Period', many: 'Periods' }, shot: { one: 'Shot', many: 'Shots' }, chart: { one: 'Story line', many: 'Story lines' }, view: { one: 'Saved view', many: 'Saved views' }, map: { one: 'Map', many: 'Maps' },
  relation: { one: 'Relationship', many: 'Relationships' }, layer: { one: 'Layer', many: 'Layers' },
};

/** What the app finds loose (see loose.ts). */
export type LooseKind = 'nodate' | 'land' | 'noland' | 'nochapter' | 'noplace' | 'colour';
/** How far a thing is said to be; `undrawn`: an event still to draw; `unsaid`: nothing is said of it. */
export type AskedStatus = Status | 'undrawn' | 'unsaid';
/** Last changed: today, in the last 7 or 30 days, or longer ago than that. */
export type AskedChange = 'day' | 'week' | 'month' | 'longer';
export type Sort = 'date' | 'name' | 'changed';

/** What is asked for: only what is said counts. */
export interface Ask {
  words?: string;
  kind?: FindKind;
  /** (Of events: of this type; D690: or of one of these.) */
  type?: string | readonly string[];
  /** The stretch of time, as it was typed ("1235 – 1245"). */
  when?: string;
  chapter?: string;
  /** Everyone who has to be in it. */
  who?: string[];
  /** In view on the map, or near a city or a person of it. */
  where?: 'view' | { near: string };
  status?: AskedStatus;
  changed?: AskedChange;
  loose?: LooseKind;
  sort?: Sort;
}
/** The types asked for (none: whichever). */
export const typesAsked = (a: Ask): readonly string[] => (!a.type ? [] : typeof a.type === 'string' ? [a.type] : a.type);
/** Some types, as they are asked for (one alone as it always was, so that a list kept is read by an earlier version too). */
export const askTypes = (ids: readonly string[]): Ask['type'] => (ids.length > 1 ? [...ids].sort() : ids[0]);
/** Whether anything at all is asked (an order alone finds nothing). */
export const asks = (a: Ask): boolean => !!a.words?.trim() || narrows(a);
/** Whether more is asked than words. */
export const narrows = (a: Ask): boolean => !!(a.kind || typesAsked(a).length || a.when?.trim() || a.chapter || a.who?.length || a.where || a.status || a.changed || a.loose);
/** Only what is said, for keeping. */
export function plainAsk(a: Ask): Ask {
  const out: Ask = {};
  for (const [k, v] of Object.entries(a)) if (typeof v === 'string' ? v.trim() : Array.isArray(v) ? v.length : v) (out as Record<string, unknown>)[k] = typeof v === 'string' ? v.trim() : v;
  return out;
}

export interface Found {
  kind: FoundKind;
  id: string;
  as: FindKind;
  name: string;
  score: number;
  /** When it is, where it has a time (a chapter's and a shot's: from its first moment to its last). */
  start?: Instant;
  end?: Instant | null;
  /** How it was found, when not by its name: by a name it went by, in its text, by one who is in it. */
  by?: 'former' | 'text' | 'who';
  /** That name. */
  also?: string;
}

/** What is looked through, and what is known beside the project's own rows. */
export interface FindOn {
  world: World;
  engine: Engine | null;
  /** The events of the timeline viewed, in order of time. */
  events: readonly EventRow[];
  land: LandLedger | null;
  /** `Ask.when`, read. */
  when?: { from: Instant; to: Instant } | null;
  /** Whether something is where it is asked for. */
  where?: (kind: FoundKind, id: string) => boolean;
  /** When something was last changed (milliseconds; null: not known). */
  changed?: (kind: FoundKind, id: string) => number | null;
  now?: number;
  /** Whether something is loose as asked. */
  loose?: (kind: FoundKind, id: string) => boolean;
}

// ---- the words

/** A row's name and words, ready to be looked through: read once for each state of the row. */
interface Read { name: string; /** (With every sign between its words a space.) */ apart: string; text: string }
const read = new WeakMap<object, Read>();
const apart = (folded: string): string => ` ${folded.replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
function readOf(row: object, name: string, text: () => string): Read {
  let r = read.get(row);
  if (!r) { const n = fold(name); read.set(row, (r = { name: n, apart: apart(n), text: fold(text()) })); }
  return r;
}
/** The words of an event: its text, and what its own fields say. */
export function eventText(e: Pick<EventRow, 'description' | 'fields'>): string {
  const more = e.fields.length > 2 ? Object.values(parseJSON<Record<string, unknown>>(e.fields, {}) ?? {}).filter((x): x is string => typeof x === 'string') : [];
  return more.length ? [e.description, ...more].join('\n') : e.description;
}
/** The words written in a shot. */
function shotText(settings: string): string { return (parseJSON<ShotSettings | null>(settings, null)?.overlays ?? []).filter((o) => o.kind === 'text').map((o) => o.text).join('\n'); }

interface Words { all: string; each: string[] }
const wordsOf = (typed: string): Words | null => { const all = fold(typed.trim()).replace(/\s+/g, ' '); return all ? { all, each: apart(all).trim().split(' ').filter(Boolean) } : null; };
/** How well a name answers: it is the words (40), begins with them (30), a word of it does (20), all of them begin words of it (15), it has them inside (10); or not (0). Whole words a little better than begun ones. */
function named(r: Pick<Read, 'name' | 'apart'>, q: Words): number {
  if (r.name === q.all) return 40;
  const whole = r.apart.includes(` ${q.all} `) ? 2 : 0;
  if (r.name.startsWith(q.all)) return 30 + whole;
  const i = r.name.indexOf(q.all);
  if (i > 0 && (/[\s\-(“"'’]/.test(r.name[i - 1]) || r.apart.includes(` ${q.all}`))) return 20 + whole;
  if (q.each.length > 1 && q.each.every((x) => r.apart.includes(` ${x}`))) return 15;
  return i >= 0 ? 10 : 0;
}
/** Where in a text the words stand (as they are written there): together, else the first of them alone; null: not there. */
export function wordsIn(text: string, typed: string): { at: number; length: number } | null {
  const q = wordsOf(typed);
  if (!q) return null;
  let folded = '';
  /** Where each letter of the folded text comes from. */
  const from: number[] = [];
  for (let i = 0; i < text.length;) {
    const step = text.codePointAt(i)! > 0xffff ? 2 : 1, f = fold(text.slice(i, i + step));
    for (let k = 0; k < f.length; k++) from.push(i);
    folded += f; i += step;
  }
  from.push(text.length);
  for (const x of [q.all, ...[...q.each].sort((a, b) => b.length - a.length)]) { const at = folded.indexOf(x); if (at >= 0) return { at: from[at], length: from[at + x.length] - from[at] }; }
  return null;
}

// ---- when, and in which chapter

const meets = (a: Instant, b: Instant | null | undefined, w: { from: Instant; to: Instant }): boolean => compare(a, w.to) < 0 && compare(b ?? a, w.from) >= 0;
/** Whether a country holds land at some moment of a stretch of time. */
function heldIn(l: LandLine | undefined, w: { from: Instant; to: Instant }): boolean {
  for (let i = 0; l && i < l.marks.length; i++) {
    const m = l.marks[i], next = l.marks[i + 1];
    if (m.parcels > 0 && compare(m.t, w.to) < 0 && (!next || compare(next.end, w.from) > 0)) return true;
  }
  return false;
}
const firstPlaces = new WeakMap<World, { rev: number; of: Map<string, Instant> }>();
/** When each city and person is first placed on a map. */
export function placedFrom(w: World): ReadonlyMap<string, Instant> {
  const rev = w.tableRevision('effect'), had = firstPlaces.get(w);
  if (had?.rev === rev) return had.of;
  const of = new Map<string, Instant>();
  for (const f of w.rows('effect')) {
    if (f.kind !== 'place') continue;
    const id = parseJSON<{ entity?: string }>(f.intent, {})?.entity;
    if (!id) continue;
    const t = f.at_day === null ? NEG_INF : fromStore(f.at_day, f.at_ms ?? 0), was = of.get(id);
    if (!was || compare(t, was) < 0) of.set(id, t);
  }
  firstPlaces.set(w, { rev, of });
  return of;
}
/** The areas, lines and points some events draw or change. */
function shapedBy(w: World, events: ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  for (const f of w.rows('effect')) if (f.kind === 'shape' && events.has(f.event_id)) { const id = parseJSON<{ feature?: string }>(f.intent, {})?.feature; if (id) out.add(id); }
  return out;
}

const AS: Record<string, FindKind> = { polity: 'country', faction: 'country', settlement: 'city', character: 'person' };
export const listedAs = (e: Pick<EntityRow, 'type_id'>): FindKind => AS[e.type_id] ?? 'other';

/** All that answers what is asked, the best first (or in the order asked for). */
export function find(on: FindOn, ask: Ask): Found[] {
  const { world: w, engine, events, land } = on, q = wordsOf(ask.words ?? '');
  if (!q && !narrows(ask)) return [];
  const out: Found[] = [];
  const types = new Set(typesAsked(ask)), everyone = everyoneIn(w, land), when = ask.when?.trim() ? on.when : null, who = (ask.who ?? []).filter((id) => w.get('entity', id));
  if (ask.when?.trim() && !when) return [];

  // The chapter asked for: its events, who is in them, and what they draw.
  const inIt = ask.chapter ? events.filter((e) => inChapter(w, e.id, ask.chapter!)) : null, itsEvents = inIt && new Set(inIt.map((e) => e.id)), within = ask.chapter && ask.chapter !== UNSORTED ? chapterWithin(w, ask.chapter) : null;
  const itsCast = inIt && new Set(inIt.flatMap((e) => [...(everyone.get(e.id) ?? [])])), itsShapes = itsEvents && shapedBy(w, itsEvents);
  // The events of the stretch asked for, and who is in them.
  const then = when ? events.filter((e) => { const d = eventDates(e); return meets(d.start, d.end, when); }) : null, thenEvents = then && new Set(then.map((e) => e.id)), thenCast = then && new Set(then.flatMap((e) => [...(everyone.get(e.id) ?? [])]));
  const placed = when ? placedFrom(w) : null;
  // The events they are in, all of them together.
  const theirs = who.length ? new Set(events.filter((e) => { const cast = everyone.get(e.id); return !!cast && who.every((id) => cast.has(id)); }).map((e) => e.id)) : null, theirShapes = theirs && shapedBy(w, theirs);
  const drawn = ask.status === 'undrawn' ? drawnTest(w) : null;
  const DAY = 864e5, now = on.now ?? Date.now(), midnight = new Date(now).setHours(0, 0, 0, 0), since = ask.changed === 'day' ? midnight : ask.changed === 'week' ? now - 7 * DAY : now - 30 * DAY;

  /** What every kind of thing is asked alike. */
  const wanted = (kind: FoundKind, id: string, as: FindKind): boolean => {
    if (ask.kind ? as !== ask.kind : types.size && as !== 'event') return false;
    if (ask.status) {
      if (drawn) { if (kind !== 'event' || drawn(id)) return false; }
      else {
        if (kind === 'relation' || kind === 'layer' || kind === 'view' || kind === 'period') return false;
        const said = statusOf(w, kind as StatusKind, id);
        if (ask.status === 'unsaid' ? said !== null : said !== ask.status) return false;
      }
    }
    if (ask.loose && !on.loose?.(kind, id)) return false;
    if (ask.where && !on.where?.(kind, id)) return false;
    if (ask.changed) { const t = on.changed?.(kind, id) ?? null; if (t === null || (ask.changed === 'longer' ? t >= since : t < since)) return false; }
    return true;
  };
  const add = (f: Omit<Found, 'score'>, score: number) => { out.push({ ...f, score }); };
  /** By its name, a name before, or its words. */
  const answers = (r: Read, former?: () => readonly string[]): { score: number; by?: Found['by']; also?: string } => {
    if (!q) return { score: 1 };
    const n = named(r, q);
    if (n) return { score: n };
    for (const x of former?.() ?? []) { const f = fold(x); if (named({ name: f, apart: apart(f) }, q)) return { score: 5, by: 'former', also: x }; }
    if (r.text.includes(q.all)) return { score: 2, by: 'text' };
    if (q.each.length > 1 && q.each.every((x) => r.text.includes(x) || r.apart.includes(` ${x}`))) return { score: 1.5, by: 'text' };
    return { score: 0 };
  };

  // Countries, cities, people.
  const formerly = (id: string) => () => (engine ? engine.namesOf(id).map((n) => n.name) : []), meant = new Map<string, string>();
  for (const e of w.rows('entity')) {
    if (e.type_id === 'body') continue;
    const as = listedAs(e), a = answers(readOf(e, e.name, () => e.notes), formerly(e.id));
    // (Whoever's name begins with the words, or a word of it: the events they are in are found by it too.)
    if (q && q.all.length > 2 && (a.score >= 15 || a.by === 'former')) meant.set(e.id, a.also ?? e.name);
    if (!a.score || !wanted('entity', e.id, as)) continue;
    if (who.length && !who.includes(e.id)) continue;
    if (itsCast && !itsCast.has(e.id)) continue;
    if (when) { const from = placed!.get(e.id); if (!thenCast!.has(e.id) && !heldIn(land?.lines.get(e.id), when) && !(from && compare(from, when.to) < 0)) continue; }
    add({ kind: 'entity', id: e.id, as, name: e.name, ...a }, a.score);
  }
  // Events: by their own names and texts, else by who is in them.
  for (const e of events) {
    if (types.size && !types.has(e.type_id)) continue;
    let a = answers(readOf(e, e.name, () => eventText(e)));
    if (!a.score) {
      const cast = everyone.get(e.id);
      for (const [id, name] of meant) if (cast?.has(id)) { a = { score: 1, by: 'who', also: name }; break; }
      if (!a.score && q && e.presentation.includes('takesPart')) for (const o of takesPartOf(e.presentation)) if ('name' in o) { const f = fold(o.name); if (named({ name: f, apart: apart(f) }, q)) { a = { score: 1, by: 'who', also: o.name }; break; } }
    }
    if (!a.score || (itsEvents && !itsEvents.has(e.id)) || (thenEvents && !thenEvents.has(e.id)) || (theirs && !theirs.has(e.id)) || !wanted('event', e.id, 'event')) continue;
    add({ kind: 'event', id: e.id, as: 'event', name: e.name, ...eventDates(e), ...a }, a.score);
  }
  // Areas, lines and points.
  for (const f of w.rows('feature')) {
    const a = answers(readOf(f, f.name, () => f.notes));
    if (!a.score || !wanted('feature', f.id, 'area')) continue;
    if (itsShapes && !itsShapes.has(f.id)) continue;
    if (theirShapes && !(f.entity_id && who.length === 1 && who[0] === f.entity_id) && !theirShapes.has(f.id)) continue;
    if (when && !shownIn(engine, f, when)) continue;
    add({ kind: 'feature', id: f.id, as: 'area', name: f.name, ...a }, a.score);
  }
  // Chapters.
  const facts = chapterFacts(w, events);
  for (const n of chapterTree(w)) {
    const a = answers(readOf(n.row, n.row.name, () => chapterSettings(n.row).summary ?? '')), x = facts.get(n.id);
    if (!a.score || !wanted('chapter', n.id, 'chapter') || (ask.chapter && !within?.has(n.id))) continue;
    if (when && !(x?.from && meets(x.from, x.to, when))) continue;
    if (theirs && ![...theirs].some((id) => inChapter(w, id, n.id))) continue;
    add({ kind: 'chapter', id: n.id, as: 'chapter', name: n.row.name, ...(x?.from ? { start: x.from, end: x.to } : {}), ...a }, a.score);
  }
  // (D687) Periods, by their names and notes: those shown on the chapter asked for, and those the stretch of time touches.
  if (!who.length) for (const p of periods(w)) {
    const a = answers(readOf(p, p.name, () => p.notes));
    if (!a.score || !wanted('period', p.id, 'period') || (ask.chapter && !(p.on.length && periodSeen(w, p, ask.chapter))) || (when && !meets(p.start, p.end, when))) continue;
    add({ kind: 'period', id: p.id, as: 'period', name: p.name, start: p.start, end: p.end, ...a }, a.score);
  }
  // Shots, by their names and the words written in them.
  if (!ask.chapter && !who.length) for (const s of w.rows('sequence')) {
    const a = answers(readOf(s, s.name, () => shotText(s.settings)));
    if (!a.score || !wanted('shot', s.id, 'shot')) continue;
    const st = parseJSON<ShotSettings | null>(s.settings, null), one = st && st.frames > 0 ? dateAt(st, 0) : null, two = one && dateAt(st!, st!.frames - 1), [start, end] = one && two && compare(two, one) < 0 ? [two, one] : [one, two];
    if (when && !(start && meets(start, end, when))) continue;
    add({ kind: 'shot', id: s.id, as: 'shot', name: s.name, ...(start ? { start, end } : {}), ...a }, a.score * 0.9);
  }
  // (D682) Saved views, by their names.
  if (!who.length) for (const v of savedViews(w)) {
    const a = answers(readOf(v, v.name, () => ''));
    if (!a.score || !wanted('view', v.id, 'view') || (ask.chapter && !(v.chapter && within?.has(v.chapter))) || (when && !meets(v.t, v.t, when))) continue;
    add({ kind: 'view', id: v.id, as: 'view', name: v.name, start: v.t, ...a }, a.score * 0.9);
  }
  // Maps (by the name of the world on them too), charts (D691), relationships, layers: these have no time or chapter of their own.
  if (!when && !ask.chapter) {
    if (!who.length) for (const c of w.rows('story')) {
      const a = answers(readOf(c, c.name, () => ''));
      if (a.score && wanted('chart', c.id, 'chart')) add({ kind: 'chart', id: c.id, as: 'chart', name: c.name, ...a }, a.score * 0.9);
    }
    if (!who.length) for (const m of w.rows('map_space')) {
      const body = m.body_id ? w.get('entity', m.body_id)?.name ?? '' : '', a = answers(readOf(m, m.name, () => ''), () => (body && body !== m.name ? [body] : []));
      if (a.score && wanted('map', m.id, 'map')) add({ kind: 'map', id: m.id, as: 'map', name: m.name, ...a }, a.score * 0.4);
    }
    for (const r of w.rows('relation')) {
      if (who.length && !who.every((id) => r.a === id || r.b === id)) continue;
      const name = describeRelation(w, r), n = fold(name), a = answers({ name: n, apart: apart(n), text: fold(r.notes) });
      if (a.score && wanted('relation', r.id, 'relation')) add({ kind: 'relation', id: r.id, as: 'relation', name, ...a }, a.score * 0.4);
    }
    if (!who.length && (q || ask.kind === 'layer')) for (const l of w.rows('layer')) {
      const a = answers(readOf(l, l.name, () => ''));
      if (a.score && wanted('layer', l.id, 'layer')) add({ kind: 'layer', id: l.id, as: 'layer', name: l.name, ...a }, a.score * 0.3);
    }
  }
  return sorted(out, ask.sort, on, !!q);
}
/** Whether an area, a line or a point is on its map at some moment of a stretch of time. */
function shownIn(engine: Engine | null, f: FeatureRow, w: { from: Instant; to: Instant }): boolean {
  const steps = engine?.featureHistory(f.id) ?? [];
  return steps.some((s, i) => !!s.parts?.length && compare(s.t, w.to) < 0 && (!steps[i + 1] || compare(steps[i + 1].t, w.from) > 0));
}

/** One thing as it is listed when nothing was asked. */
export function foundOf(w: World, events: readonly EventRow[], kind: FoundKind, id: string): Found | null {
  const got = (as: FindKind, name: string, more: Partial<Found> = {}): Found => ({ kind, id, as, name, score: 1, ...more });
  switch (kind) {
    case 'event': { const e = w.get('event', id); return e && !isBaseEvent(id) ? got('event', e.name, eventDates(e)) : null; }
    case 'entity': { const e = w.get('entity', id); return e && e.type_id !== 'body' ? got(listedAs(e), e.name) : null; }
    case 'chapter': { const g = w.get('event_group', id), x = g && chapterFacts(w, events).get(id); return g ? got('chapter', g.name, x?.from ? { start: x.from, end: x.to } : {}) : null; }
    case 'period': { const p = period(w, id); return p ? got('period', p.name, { start: p.start, end: p.end }) : null; }
    case 'feature': { const f = w.get('feature', id); return f ? got('area', f.name) : null; }
    case 'shot': { const s = w.get('sequence', id); return s ? got('shot', s.name) : null; }
    case 'chart': { const c = w.get('story', id); return c ? got('chart', c.name) : null; }
    case 'view': { const v = savedView(w, id); return v ? got('view', v.name, { start: v.t }) : null; }
    case 'map': { const m = w.get('map_space', id); return m ? got('map', m.name) : null; }
    default: return null;
  }
}

/** Of things that answer the words alike, which kind is the likelier meant. */
const MEANT: readonly FindKind[] = ['country', 'city', 'person', 'other', 'chapter', 'period', 'event', 'area', 'shot', 'chart', 'view', 'map', 'relation', 'layer'];

function sorted(list: Found[], by: Sort | undefined, on: FindOn, words: boolean): Found[] {
  const rank = new Map(FIND_KINDS.map((k, i) => [k, i])), name = (a: Found, b: Found) => a.name.localeCompare(b.name), kind = (a: Found, b: Found) => rank.get(a.as)! - rank.get(b.as)!;
  const date = (a: Found, b: Found) => (a.start && b.start ? compare(a.start, b.start) : a.start ? -1 : b.start ? 1 : 0);
  if (by === 'changed') { const t = new Map(list.map((f) => [f, on.changed?.(f.kind, f.id) ?? 0])); return list.sort((a, b) => t.get(b)! - t.get(a)! || name(a, b)); }
  if (by === 'name') return list.sort(name);
  if (by === 'date' || !words) return list.sort((a, b) => date(a, b) || kind(a, b) || name(a, b));
  // The best first; among equals who and where before what happened, shorter names (closer to what was typed) before longer ones, and what was found in texts by its date.
  const meant = new Map(MEANT.map((k, i) => [k, i]));
  return list.sort((a, b) => b.score - a.score || meant.get(a.as)! - meant.get(b.as)! || (a.score < 10 ? date(a, b) : 0) || a.name.length - b.name.length || name(a, b));
}

/** What a list is called before the user calls it something else: what it asks for, in words. */
export function askSays(ask: Ask, w: World, typeName: (id: string) => string): string {
  const name = (id: string) => w.get('entity', id)?.name ?? 'one deleted since', out: string[] = [], types = typesAsked(ask);
  if (ask.words?.trim()) out.push(`“${ask.words.trim()}”`);
  if (ask.loose) out.push(LOOSE_WORDS[ask.loose].name);
  if (ask.status) out.push(STATUS_ASKED[ask.status]);
  if (types.length) out.push(types.map(typeName).join(', ')); else if (ask.kind) out.push(KIND_WORDS[ask.kind].many);
  if (ask.chapter) out.push(ask.chapter === UNSORTED ? 'In no chapter' : w.get('event_group', ask.chapter)?.name ?? 'A chapter deleted since');
  if (ask.who?.length) out.push(`With ${ask.who.map(name).join(' and ')}`);
  if (ask.where) out.push(ask.where === 'view' ? 'In view on the map' : `Near ${name(ask.where.near)}`);
  if (ask.when?.trim()) out.push(ask.when.trim());
  if (ask.changed) out.push(CHANGE_ASKED[ask.changed]);
  return out.join(' · ');
}
export const STATUS_ASKED: Record<AskedStatus, string> = { undrawn: 'Still to draw', check: 'To check', draft: 'Drafts', done: 'Done', none: 'Nothing to draw', unsaid: 'Nothing said' };
export const CHANGE_ASKED: Record<AskedChange, string> = { day: 'Changed today', week: 'Changed this week', month: 'Changed this month', longer: 'Not changed for a month' };
export const LOOSE_WORDS: Record<LooseKind, { name: string; says: string }> = {
  nodate: { name: 'No date yet', says: 'Events written down that have no date yet' },
  land: { name: 'May still need land', says: 'Events with nothing drawn yet that, by their names and types, look as if they change the map' },
  noland: { name: 'Perhaps nothing to draw', says: 'Events with nothing drawn that look as if there is nothing to draw: deaths, journeys, meetings' },
  nochapter: { name: 'In no chapter', says: 'Events that are in none of the chapters' },
  noplace: { name: 'Not on any map', says: 'Cities and people that were never placed on a map' },
  colour: { name: 'Colour used twice', says: 'Countries of one colour that border on each other, or that land went between: on the map they cannot be told apart' },
};

/** The chapter an event is listed under. */
export const chapterOf = (w: World, id: string): string | null => { const h = homeChapter(w, id); return (h && w.get('event_group', h)?.name) || null; };

// ---- lists of the user's own

/** A search kept by a name: what it finds is worked out anew each time. */
export interface SavedList { id: string; name: string; ask: Ask }
const KEY = 'lists', kept = new WeakMap<World, { rev: number; all: SavedList[] }>();
/** The project's own lists, in the order they were made. */
export function savedLists(w: World): readonly SavedList[] {
  const rev = w.tableRevision('meta'), had = kept.get(w);
  if (had?.rev === rev) return had.all;
  const v = parseJSON<unknown>(w.get('meta', KEY)?.value ?? '[]', []), all: SavedList[] = [];
  for (const x of Array.isArray(v) ? v : []) if (x && typeof x.id === 'string' && typeof x.name === 'string' && x.ask && typeof x.ask === 'object') all.push({ id: x.id, name: x.name, ask: readAsk(x.ask as Record<string, unknown>) });
  kept.set(w, { rev, all });
  return all;
}
/** What is asked for as it was kept, without what this version does not know. */
export function readAsk(x: Record<string, unknown>): Ask {
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v : undefined), one = <T extends string>(v: unknown, of: readonly T[]) => (of.includes(v as T) ? (v as T) : undefined);
  const near = (x.where as { near?: unknown } | undefined)?.near;
  return plainAsk({
    words: text(x.words), kind: one(x.kind, FIND_KINDS), type: Array.isArray(x.type) ? askTypes(x.type.filter((i): i is string => typeof i === 'string' && !!i)) : text(x.type), when: text(x.when), chapter: text(x.chapter), who: Array.isArray(x.who) ? x.who.filter((i): i is string => typeof i === 'string') : undefined,
    where: x.where === 'view' ? 'view' : typeof near === 'string' ? { near } : undefined, status: one(x.status, Object.keys(STATUS_ASKED) as AskedStatus[]), changed: one(x.changed, Object.keys(CHANGE_ASKED) as AskedChange[]),
    loose: one(x.loose, Object.keys(LOOSE_WORDS) as LooseKind[]), sort: one(x.sort, ['date', 'name', 'changed'] as const),
  });
}
function keep(world: World, label: string, lists: readonly SavedList[]): CommandResult<void> {
  return run(world, label, (tx) => {
    const had = world.get('meta', KEY), value = JSON.stringify(lists);
    if (!lists.length) { if (had) tx.remove('meta', KEY); } else if (!had) tx.insert('meta', { key: KEY, value }); else if (had.value !== value) tx.update('meta', { key: KEY, value });
  });
}
/** A list kept (one of this id: what it asks for, or its name, changed). */
export function saveList(world: World, list: SavedList): CommandResult<void> {
  const name = list.name.trim(), all = savedLists(world), had = all.find((l) => l.id === list.id);
  if (!name) throw new Error('A list needs a name.');
  const next = { id: list.id, name, ask: plainAsk(list.ask) };
  return keep(world, had ? (had.name !== name ? `Rename the list “${had.name}” to “${name}”` : `Change the list “${name}”`) : `Keep the list “${name}”`, had ? all.map((l) => (l === had ? next : l)) : [...all, next]);
}
export function removeList(world: World, id: string): CommandResult<void> {
  const had = savedLists(world).find((l) => l.id === id);
  if (!had) throw new Error('That list is no longer there.');
  return keep(world, `Delete the list “${had.name}”`, savedLists(world).filter((l) => l !== had));
}
