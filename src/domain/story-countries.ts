// (D625, story line step 8, the reading only) Each country's own line from the map's history: from its first land to
// its last, where that first land came from (what it broke away from) and where its last land went (what it joined).
// Read-only: nothing here changes the project and nothing is kept; worked out again only when the history changes.
//
// "A country" is whoever holds land on a parcel map (a layer of kind 'partition'), on any map. Its land is followed
// change by change: only the parcels a change touches are looked at again, so a long history reads in one pass.
// - A stretch of time holding land is a span; most countries have one, a country conquered and freed again has two.
// - A span's `from` is who held most of the land it began with (null: nobody, or it was there from the beginning);
//   its `into` is who took most of the land it held last (null: nobody, or it still holds land at the end).
// - The user's own word wins: "A is the successor of B" (a relationship) makes B A's parent, whatever the land says.
import type { World } from '../world-model/world.ts';
import { type Engine, leafDescendants, childrenMap } from '../temporal-engine/engine.ts';
import { type Instant, compare } from '../core-time/index.ts';
import type { Arrangement } from '../geo-kernel/arrangement.ts';

/** A stretch of time a country holds land. Null start: from the beginning; null end: to the end. */
export interface LandSpan {
  start: Instant | null;
  end: Instant | null;
  /** Who held most of the land it began with (null: nobody, or from the beginning). */
  from: string | null;
  /** Who took most of the land it held last (null: nobody, or it holds land to the end). */
  into: string | null;
  /**
   * How it ended: 'joined' when most of its land went to a country there before (`into`), 'split' when it went to
   * countries beginning at that moment (it broke up into its breakaways), 'gone' when to nobody; null: it lasts.
   */
  ends: 'joined' | 'split' | 'gone' | null;
}

/** Another country's line meeting this one: breaking away from it, or ending in it. */
export interface LineMeeting { t: Instant | null; entity: string }

export interface CountryLine {
  entity: string;
  /** From its first land (null: from the beginning) to its last (null: it holds land to the end). */
  start: Instant | null;
  end: Instant | null;
  /** What it broke away from: the user's "successor of" if given, else who held most of its first land. */
  parent: string | null;
  parentBy: 'successor' | 'land' | null;
  /** What it joined: who took most of the land it held last, when there before (null: it lasts, split up, or went). */
  joined: string | null;
  /** Its stretches of time holding land, in order (more than one when it lost all its land and got some back). */
  spans: LandSpan[];
  /** Countries that began on land of this one (each span's start counts), and those whose land ended in it. */
  breakaways: LineMeeting[];
  merges: LineMeeting[];
  /** Its changes of name, in time order (its own name holds before the first). */
  names: Array<{ t: Instant; name: string }>;
}

const finite = (t: Instant): Instant | null => (Number.isFinite(t.day) ? t : null);
const cmpOpen = (a: Instant | null, b: Instant | null, open: -1 | 1): number => {
  if (a === null && b === null) return 0;
  if (a === null) return open;
  if (b === null) return -open;
  return compare(a, b);
};

/** The share of land that moved at one moment: who gave and who got, and how much (steradians). */
type Moves = Map<string | null, Map<string | null, number>>;
const most = (m: Map<string | null, number> | undefined): string | null => {
  let best: string | null = null, bestArea = -1;
  for (const [who, a] of m ?? []) if (a > bestArea + 1e-15) { best = who; bestArea = a; }
  return best;
};

const memo = new WeakMap<Engine, { key: string; lines: CountryLine[] }>();

/**
 * Every country's line from the map's history (the engine's timeline: the main one or a branch), in order of their
 * first land, then of when they were made.
 */
export function countryLines(world: World, engine: Engine): CountryLine[] {
  const layers = world.all('layer').filter((l) => l.kind === 'partition' && world.get('map_space', l.space_id));
  const arrs = new Map<string, Arrangement>();
  for (const l of layers) if (!arrs.has(l.space_id)) arrs.set(l.space_id, world.arrangement(l.space_id));
  const key = `${engine.revision}|${world.tableRevision('relation')}|${world.tableRevision('entity')}|${[...arrs].map(([s, a]) => `${s}:${a.revision}`).join(',')}`;
  const hit = memo.get(engine);
  if (hit && hit.key === key) return hit.lines;

  // The moments land changes hands, and the parcels each touches (per layer).
  const layerOf = new Map(layers.map((l) => [l.id, l]));
  const kids = new Map<string, ReturnType<typeof childrenMap>>();
  const steps = new Map<string, { t: Instant; touched: Map<string, Set<number>> }>();
  for (const ef of world.all('effect')) {
    if ((ef.kind !== 'assign' && ef.kind !== 'annex') || !ef.layer_id) continue;
    const layer = layerOf.get(ef.layer_id);
    if (!layer) continue;
    const arr = arrs.get(layer.space_id)!;
    let k = kids.get(layer.space_id);
    if (!k) kids.set(layer.space_id, (k = childrenMap(arr)));
    for (const a of engine.assignmentsOf(ef.id)) {
      const sk = `${a.t.day}:${a.t.ms}`;
      let st = steps.get(sk);
      if (!st) steps.set(sk, (st = { t: a.t, touched: new Map() }));
      let set = st.touched.get(layer.id);
      if (!set) st.touched.set(layer.id, (set = new Set()));
      for (const f of leafDescendants(arr, [a.face], k)) set.add(f);
    }
  }

  // Followed in order: who holds each parcel, and how many parcels each country holds.
  const holds = new Map<string, Map<number, string | null>>();
  const count = new Map<string, number>();
  const spans = new Map<string, LandSpan[]>();
  const isCountry = (v: string | null): v is string => v !== null && !!world.get('entity', v);
  for (const st of [...steps.values()].sort((a, b) => compare(a.t, b.t))) {
    const moves: Moves = new Map();
    const before = new Map<string, number>();
    for (const [layerId, leaves] of st.touched) {
      const layer = layerOf.get(layerId)!;
      const arr = arrs.get(layer.space_id)!;
      let h = holds.get(layerId);
      if (!h) holds.set(layerId, (h = new Map()));
      for (const f of leaves) {
        const now = engine.faceState(layer.space_id, layerId, f, st.t).value;
        const was = h.get(f) ?? null;
        if (now === was) continue;
        h.set(f, now);
        const area = arr.faceArea(f);
        let row = moves.get(was);
        if (!row) moves.set(was, (row = new Map()));
        row.set(now, (row.get(now) ?? 0) + area);
        for (const [who, d] of [[was, -1], [now, 1]] as Array<[string | null, number]>) {
          if (!isCountry(who)) continue;
          if (!before.has(who)) before.set(who, count.get(who) ?? 0);
          count.set(who, (count.get(who) ?? 0) + d);
        }
      }
    }
    const born = new Set([...before].filter(([who, was]) => was === 0 && (count.get(who) ?? 0) > 0).map(([who]) => who));
    for (const [who, was] of before) {
      const now = count.get(who) ?? 0;
      if (born.has(who)) {
        // Its land begins: who held most of what it got.
        const got = new Map<string | null, number>();
        for (const [giver, row] of moves) { const a = row.get(who); if (a) got.set(giver, a); }
        const from = most(got);
        let l = spans.get(who);
        if (!l) spans.set(who, (l = []));
        l.push({ start: finite(st.t), end: null, from: isCountry(from) && from !== who ? from : null, into: null, ends: null });
      } else if (was > 0 && now === 0) {
        // Its land ends: who took most of what it held.
        const into = most(moves.get(who));
        const span = spans.get(who)?.at(-1);
        if (span) {
          span.end = finite(st.t);
          span.into = isCountry(into) && into !== who ? into : null;
          span.ends = !span.into ? 'gone' : born.has(span.into) ? 'split' : 'joined';
        }
      }
    }
  }

  // The user's own word on who succeeded whom.
  const successorOf = new Map<string, string>();
  for (const r of world.all('relation')) if (r.kind === 'successor' && r.a !== r.b && world.get('entity', r.b)) successorOf.set(r.a, r.b);
  const lines: CountryLine[] = [];
  for (const [entity, l] of spans) {
    const said = successorOf.get(entity) ?? null;
    lines.push({
      entity, start: l[0].start, end: l.at(-1)!.end,
      parent: said ?? l[0].from, parentBy: said ? 'successor' : l[0].from ? 'land' : null,
      joined: l.at(-1)!.ends === 'joined' ? l.at(-1)!.into : null, spans: l, breakaways: [], merges: [], names: engine.namesOf(entity),
    });
  }
  const byId = new Map(lines.map((x) => [x.entity, x]));
  for (const x of lines) {
    x.spans.forEach((s, i) => {
      const from = i === 0 ? x.parent : s.from;
      if (from) byId.get(from)?.breakaways.push({ t: s.start, entity: x.entity });
      if (s.into && s.ends === 'joined') byId.get(s.into)?.merges.push({ t: s.end, entity: x.entity });
    });
  }
  const seq = (id: string) => world.get('entity', id)?.created_seq ?? 0;
  for (const x of lines) {
    x.breakaways.sort((a, b) => cmpOpen(a.t, b.t, -1) || seq(a.entity) - seq(b.entity));
    x.merges.sort((a, b) => cmpOpen(a.t, b.t, 1) || seq(a.entity) - seq(b.entity));
  }
  lines.sort((a, b) => cmpOpen(a.start, b.start, -1) || seq(a.entity) - seq(b.entity));
  memo.set(engine, { key, lines });
  return lines;
}

/**
 * (D648) Countries' lines in order, so that their bends cross few lines: each country beside the one it broke away
 * from (below it, the latest nearest: an earlier one's bend then passes where a later one's line does not run yet),
 * and one that came from no one shown beside the one it joined (above it, the first to end nearest, for the same
 * reason); those beside no one by their first land. Given in order of their first land.
 */
export function countryOrder<T extends Pick<CountryLine, 'entity' | 'parent' | 'joined'> & { end: CountryLine['end'] }>(given: readonly T[]): T[] {
  const ids = new Set(given.map((x) => x.entity)), below = new Map<string, T[]>(), above = new Map<string, T[]>(), roots: T[] = [];
  const add = (m: Map<string, T[]>, k: string, x: T) => { const l = m.get(k) ?? []; l.push(x); m.set(k, l); };
  for (const x of given) {
    if (x.parent && x.parent !== x.entity && ids.has(x.parent)) add(below, x.parent, x);
    else if (x.joined && x.joined !== x.entity && ids.has(x.joined)) add(above, x.joined, x);
    else roots.push(x);
  }
  const t = (x: T) => (x.end ? x.end.day + x.end.ms / 864e5 : Infinity);
  const seen = new Set<string>();
  const block = (x: T): T[] => {
    if (seen.has(x.entity)) return [];
    seen.add(x.entity);
    const up = [...(above.get(x.entity) ?? [])].sort((a, b) => t(b) - t(a)).flatMap(block);
    const down = [...(below.get(x.entity) ?? [])].reverse().flatMap(block);
    return [...up, x, ...down];
  };
  const out = roots.flatMap(block);
  for (const x of given) out.push(...block(x)); // (a ring of parents: each once all the same)
  return out;
}
