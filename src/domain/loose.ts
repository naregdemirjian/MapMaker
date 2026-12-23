// Loose ends (D656, D681): what looks left over in a project, found by the app and only ever shown where it is asked for:
// events with no date yet, events with nothing drawn (those that may want land apart from those that perhaps need none), events in no chapter, cities
// and people never put on a map, countries of one colour that cannot be told apart. Each can be left as it is, one by one or a
// whole kind of them, and is then not shown again. What is left so is kept with the project (the row `aside` of `meta`).
import { compare, type Instant } from '../core-time/index.ts';
import type { Arrangement } from '../geo-kernel/arrangement.ts';
import { isBaseEvent, undated, type EventRow } from '../world-model/schema.ts';
import { isStarMap } from '../world-model/star-map.ts';
import type { World } from '../world-model/world.ts';
import { chapterTree, homeChapter } from './chapters.ts';
import { run, type CommandResult } from './commands.ts';
import { placedFrom, type FoundKind, type LooseKind } from './find.ts';
import { lookedEntity } from './group-looks.ts';
import type { LandLedger } from './land-ledger.ts';
import { drawnTest, landLikely } from './status.ts';

/** One loose end: the thing it is about (of countries of one colour: one of them, and the others). */
export interface LooseEnd { kind: LooseKind; key: string; on: FoundKind; id: string; with?: string }
export const LOOSE_KINDS: readonly LooseKind[] = ['nodate', 'land', 'noland', 'nochapter', 'noplace', 'colour'];

/** All loose ends of a project, on the timeline and the map viewed; those left as they are among them (see `asideNow`). */
export function looseEnds(w: World, events: readonly EventRow[], land: LandLedger | null, arr: Arrangement | null): Record<LooseKind, LooseEnd[]> {
  const out: Record<LooseKind, LooseEnd[]> = { nodate: [], land: [], noland: [], nochapter: [], noplace: [], colour: [] };
  const drawn = drawnTest(w), likely = landLikely(w), chapters = chapterTree(w).some((n) => !n.theme);
  for (const e of events) {
    if (isBaseEvent(e.id)) continue;
    // (D689: one without a date can have nothing drawn into it before it has one.)
    if (undated(e)) out.nodate.push({ kind: 'nodate', key: `nodate:${e.id}`, on: 'event', id: e.id });
    else if (!drawn(e.id)) { const kind = likely(e) ? 'land' : 'noland'; out[kind].push({ kind, key: `${kind}:${e.id}`, on: 'event', id: e.id }); }
    if (chapters && !homeChapter(w, e.id)) out.nochapter.push({ kind: 'nochapter', key: `nochapter:${e.id}`, on: 'event', id: e.id });
  }
  // (On a map of stars nobody is placed; a project with no other map has no place to give.)
  if (w.rows('map_space').some((m) => m.kind !== 'space' && !isStarMap(m))) {
    const placed = placedFrom(w);
    for (const e of w.rows('entity')) if ((e.type_id === 'settlement' || e.type_id === 'character') && !placed.has(e.id)) out.noplace.push({ kind: 'noplace', key: `noplace:${e.id}`, on: 'entity', id: e.id });
  }
  if (land && arr) for (const [a, b] of oneColour(w, land, arr)) {
    const key = `colour:${[a, b].sort().join('+')}`;
    out.colour.push({ kind: 'colour', key, on: 'entity', id: a, with: b }, { kind: 'colour', key, on: 'entity', id: b, with: a });
  }
  return out;
}

/** The colours of the countries that hold land on this map at some time, as they are drawn. */
function colours(w: World, land: LandLedger): Array<{ id: string; rgb: [number, number, number] }> {
  const out: Array<{ id: string; rgb: [number, number, number] }> = [];
  for (const id of land.lines.keys()) {
    const e = w.get('entity', id), m = e && /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(lookedEntity(w, e).color);
    if (m) out.push({ id, rgb: [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] });
  }
  return out;
}
/** (Two colours no further apart than this in any of red, green and blue are one to the eye.) */
const ALIKE = 6;

/** Pairs of countries of one colour that border on each other at some time, or that land went between. */
export function oneColour(w: World, land: LandLedger, arr: Arrangement): Array<[string, string]> {
  const all = colours(w, land), like = new Map<string, Set<string>>();
  for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
    const a = all[i], b = all[k];
    if (a.rgb.some((v, c) => Math.abs(v - b.rgb[c]) > ALIKE)) continue;
    for (const [x, y] of [[a.id, b.id], [b.id, a.id]]) { const s = like.get(x); if (s) s.add(y); else like.set(x, new Set([y])); }
  }
  if (!like.size) return [];
  const pairs = new Map<string, [string, string]>(), pair = (a: string, b: string) => { const p: [string, string] = a < b ? [a, b] : [b, a]; pairs.set(p.join('+'), p); };
  /** Who of these held each parcel, from when to when. */
  const held = new Map<number, Array<{ id: string; from: Instant; to: Instant | null }>>();
  for (const c of land.changes) for (const m of c.moves) {
    if (m.from && m.to && like.get(m.from)?.has(m.to)) pair(m.from, m.to);
    const ends = !!m.from && like.has(m.from), begins = !!m.to && like.has(m.to);
    if (ends || begins) for (const f of m.faces) {
      let l = held.get(f);
      if (!l) held.set(f, (l = []));
      if (ends && l.length && l[l.length - 1].id === m.from) l[l.length - 1].to = c.t;
      if (begins) l.push({ id: m.to!, from: c.t, to: null });
    }
  }
  const before = (a: Instant, b: Instant | null) => !b || compare(a, b) < 0;
  for (const e of arr.segments.values()) {
    const one = held.get(e.left_face), two = held.get(e.right_face);
    if (!one || !two || e.left_face === e.right_face) continue;
    for (const a of one) for (const b of two) if (like.get(a.id)?.has(b.id) && before(a.from, b.to) && before(b.from, a.to)) pair(a.id, b.id);
  }
  return [...pairs.values()];
}

// ---- left as they are

const KEY = 'aside', kept = new WeakMap<World, { rev: number; all: ReadonlySet<string> }>();
/** What the user said to leave as it is: the keys of loose ends, and of whole kinds of them. */
export function asideNow(w: World): ReadonlySet<string> {
  const rev = w.tableRevision('meta'), had = kept.get(w);
  if (had?.rev === rev) return had.all;
  let all: string[] = [];
  try { const v: unknown = JSON.parse(w.get('meta', KEY)?.value ?? '[]'); if (Array.isArray(v)) all = v.filter((x): x is string => typeof x === 'string'); } catch { /* (damaged: none) */ }
  const set = new Set(all);
  kept.set(w, { rev, all: set });
  return set;
}
/** Those of a kind that are still open. */
export const openEnds = (w: World, list: readonly LooseEnd[]): LooseEnd[] => { const aside = asideNow(w); return list.filter((l) => !aside.has(l.key) && !aside.has(l.kind)); };

/** Loose ends (their keys, or a kind's name) left as they are, or brought back. */
export function leaveAsIs(world: World, keys: readonly string[], on: boolean, what: string): CommandResult<void> {
  return run(world, on ? `Leave ${what} as ${keys.length === 1 ? 'it is' : 'they are'}` : `Bring back ${what}`, (tx) => {
    const now = new Set(asideNow(world)), had = world.get('meta', KEY);
    for (const k of keys) if (on) now.add(k); else now.delete(k);
    const value = JSON.stringify([...now]);
    if (!now.size) { if (had) tx.remove('meta', KEY); } else if (!had) tx.insert('meta', { key: KEY, value }); else if (had.value !== value) tx.update('meta', { key: KEY, value });
  });
}
