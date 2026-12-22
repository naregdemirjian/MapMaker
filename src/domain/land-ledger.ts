// Every country's land over time, on one layer of a map (D656, D675): who gave land to whom at each event, and how much each
// country held after it. Read-only, and worked out from the engine: nothing is kept in the project.
//
// The history is followed moment by moment, and only the parcels a moment touches are looked at, so a long history is read in
// one pass. Areas are the parcels' own, in square metres on the map's body (steradians times its radius squared). A country
// holding land from the beginning has a first mark at the beginning of time. A change that spreads over a while counts from
// its start; asked for a date inside it, the land is taken to change hands evenly.
import type { World } from '../world-model/world.ts';
import { type Engine, leafDescendants, childrenMap, orderCmp } from '../temporal-engine/engine.ts';
import { type Instant, addMs, compare, diffMs, toApproxYear, NEG_INF } from '../core-time/index.ts';

/** Land that went from one holder to another (null: nobody), and the parcels it is made of. */
export interface LandMove { from: string | null; to: string | null; area: number; faces: number[] }

/** What one event changed of the land at one moment (an event without a name of its own too: the changes put in by hand, with a date). */
export interface LandChange { t: Instant; end: Instant; eventId: string; effects: string[]; moves: LandMove[] }

/** One of a country's gains or losses. `area`: what it holds once this is over; `parcels`: of how many pieces (0: none, exactly). */
export interface LandMark { t: Instant; end: Instant; change: LandChange; gained: number; lost: number; area: number; parcels: number }

export interface LandLine {
  id: string;
  marks: LandMark[];
  /** The most land it ever held. */
  most: number;
  /** Whether a change of its land takes a while (else what it holds is told by the last mark alone). */
  slow: boolean;
}

export interface LandLedger { changes: LandChange[]; lines: Map<string, LandLine> }

/**
 * The ledger read, a piece at a time: every `next()` does a few hundred parcels at most, so that a long history can be read
 * between two frames. (The engine's history must stay as it is meanwhile: see its revision.)
 */
export function* readLand(world: World, engine: Engine, spaceId: string, layerId: string): Generator<undefined, LandLedger> {
  const changes: LandChange[] = [], lines = new Map<string, LandLine>(), radius = world.get('map_space', spaceId)?.radius_m ?? 6371000, m2 = radius * radius;
  const arr = world.arrangements.get(spaceId);
  if (!arr) return { changes, lines };
  const kids = childrenMap(arr), moments = new Map<string, { t: Instant; roots: Set<number> }>();
  for (const f of world.all('effect')) {
    if ((f.kind !== 'assign' && f.kind !== 'annex') || f.layer_id !== layerId) continue;
    for (const a of engine.assignmentsOf(f.id)) {
      const k = `${a.t.day}:${a.t.ms}`, m = moments.get(k);
      if (m) m.roots.add(a.face); else moments.set(k, { t: a.t, roots: new Set([a.face]) });
    }
  }
  yield;
  const holder = new Map<number, string | null>(), held = new Map<string, { area: number; parcels: number }>();
  let done = 0;
  for (const { t, roots } of [...moments.values()].sort((a, b) => compare(a.t, b.t))) {
    /** This moment's changes, by the event that has the last word on each parcel. */
    const here = new Map<string, { order: Parameters<typeof orderCmp>[0]; end: Instant; effects: Set<string>; moves: Map<string, LandMove>; parcels: Map<string, number> }>();
    for (const f of leafDescendants(arr, roots, kids)) {
      if (++done % 400 === 0) yield;
      const a = engine.latest(spaceId, layerId, f, t), now = a?.value ?? null, was = holder.get(f) ?? null;
      if (!a || now === was) continue;
      holder.set(f, now);
      let c = here.get(a.eventId);
      if (!c) here.set(a.eventId, (c = { order: a, end: a.end, effects: new Set(), moves: new Map(), parcels: new Map() }));
      c.effects.add(a.effectId);
      if (compare(a.end, c.end) > 0) c.end = a.end;
      const k = `${was ?? ''}>${now ?? ''}`, m = c.moves.get(k), area = arr.faceArea(f) * m2;
      if (m) { m.area += area; m.faces.push(f); } else c.moves.set(k, { from: was, to: now, area, faces: [f] });
      if (was) c.parcels.set(was, (c.parcels.get(was) ?? 0) - 1);
      if (now) c.parcels.set(now, (c.parcels.get(now) ?? 0) + 1);
    }
    for (const [eventId, c] of [...here].sort((x, y) => orderCmp(x[1].order, y[1].order))) {
      const change: LandChange = { t, end: c.end, eventId, effects: [...c.effects], moves: [...c.moves.values()].sort((a, b) => b.area - a.area) };
      changes.push(change);
      for (const [id, n] of c.parcels) {
        let gained = 0, lost = 0;
        for (const m of change.moves) { if (m.to === id) gained += m.area; if (m.from === id) lost += m.area; }
        const h = held.get(id) ?? { area: 0, parcels: 0 };
        h.parcels += n; h.area = h.parcels > 0 ? Math.max(0, h.area + gained - lost) : 0;
        held.set(id, h);
        let l = lines.get(id);
        if (!l) lines.set(id, (l = { id, marks: [], most: 0, slow: false }));
        l.marks.push({ t, end: c.end, change, gained, lost, area: h.area, parcels: h.parcels });
        l.most = Math.max(l.most, h.area);
        if (compare(c.end, t) > 0) l.slow = true;
      }
    }
    yield;
  }
  return { changes, lines };
}

/** The ledger read in one go. */
export function landLedger(world: World, engine: Engine, spaceId: string, layerId: string): LandLedger {
  const r = readLand(world, engine, spaceId, layerId);
  for (;;) { const s = r.next(); if (s.done) return s.value; }
}

/** Which of its marks is the last at or before a date (−1: none yet). */
export function markAt(l: LandLine, t: Instant): number {
  let lo = 0, hi = l.marks.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (compare(l.marks[mid].t, t) <= 0) lo = mid + 1; else hi = mid; }
  return lo - 1;
}

/** How much land a country holds at a date, in square metres. */
export function landAt(l: LandLine | undefined, t: Instant): number {
  const k = l ? markAt(l, t) : -1;
  if (k < 0) return 0;
  let area = l!.marks[k].area;
  if (l!.slow) for (let i = k; i >= 0; i--) {
    const m = l!.marks[i];
    if (compare(m.end, t) > 0) area -= (m.gained - m.lost) * (1 - Math.min(1, diffMs(m.t, t) / Math.max(1, diffMs(m.t, m.end))));
  }
  return Math.max(0, area);
}

/** Whether a country holds any land at a date (while its last land is being lost, it does). */
export function hasLand(l: LandLine | undefined, t: Instant): boolean {
  const k = l ? markAt(l, t) : -1;
  if (k < 0) return false;
  if (l!.marks[k].parcels > 0) return true;
  return l!.slow && compare(l!.marks[k].end, t) > 0;
}

/** A stretch of time in which a country holds land. `from` null: from the beginning; `to` null: to the end. */
export interface LandSpell { from: Instant | null; to: Instant | null; began: LandChange; ended: LandChange | null }

const spells = new WeakMap<LandLine, LandSpell[]>();
/** The stretches of time a country holds land in, in order. */
export function spellsOf(l: LandLine): LandSpell[] {
  let out = spells.get(l);
  if (out) return out;
  out = [];
  for (const m of l.marks) {
    const open = out.length > 0 && !out[out.length - 1].ended;
    if (m.parcels > 0 && !open) out.push({ from: compare(m.t, NEG_INF) === 0 ? null : m.t, to: null, began: m.change, ended: null });
    else if (m.parcels === 0 && open) { const s = out[out.length - 1]; s.to = m.end; s.ended = m.change; }
  }
  spells.set(l, out);
  return out;
}

/** Where a country stands at a date: on the map; gone since (`t`: when its land ended); or yet to come (`t`: when it first has land). */
export type LandStand = { is: 'now' } | { is: 'gone' | 'later'; t: Instant } | { is: 'never' };
export function standAt(l: LandLine | undefined, t: Instant): LandStand {
  if (!l || !l.marks.length) return { is: 'never' };
  if (hasLand(l, t)) return { is: 'now' };
  const all = spellsOf(l);
  for (let i = all.length - 1; i >= 0; i--) if (all[i].to && compare(all[i].to!, t) <= 0) return { is: 'gone', t: all[i].to! };
  return all.length && all[0].from ? { is: 'later', t: all[0].from } : { is: 'never' };
}

const everyHolder = new WeakMap<LandLedger, Map<number, Array<{ t: Instant; id: string | null }>>>();
/** Who has held each parcel, in order: from when on, and who (null: nobody). Those nobody ever held are not in it. */
export function holdersOf(land: LandLedger): Map<number, Array<{ t: Instant; id: string | null }>> {
  let all = everyHolder.get(land);
  if (all) return all;
  everyHolder.set(land, (all = new Map()));
  for (const c of land.changes) for (const m of c.moves) for (const f of m.faces) {
    const l = all.get(f), one = { t: c.t, id: m.to };
    if (l) l.push(one); else all.set(f, [one]);
  }
  return all;
}

/** Where the line of a country's land turns: at `y` (in years, as a timeline counts them), from how much to how much. */
export interface LandTurn { y: number; was: number; now: number }
const everyTurn = new WeakMap<LandLine, LandTurn[]>();
/** Every turn of a country's land, in order: level between them, but for a change that takes a while (a slope from its start to its end). */
export function turnsOf(l: LandLine): LandTurn[] {
  let out = everyTurn.get(l);
  if (out) return out;
  const at = l.marks.flatMap((m) => (compare(m.end, m.t) > 0 ? [m.t, m.end] : [m.t])).filter((t) => compare(t, NEG_INF) > 0).sort(compare).filter((t, i, all) => !i || compare(t, all[i - 1]) !== 0);
  everyTurn.set(l, (out = at.map((t) => ({ y: toApproxYear(t), was: landAt(l, addMs(t, -1)), now: landAt(l, t) }))));
  return out;
}
/** What a country holds before its first turn. */
export const landAtFirst = (l: LandLine): number => turnsOf(l)[0]?.was ?? landAt(l, NEG_INF);
