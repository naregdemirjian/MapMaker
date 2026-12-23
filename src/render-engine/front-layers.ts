// Border moves that overlap (docs/research/borders/PLAN.md, section 4 points 4 and 5, section 12 "The picture";
// D9004). For new work only (`inTurn` in domain/border-moves.ts).
//
// The engine's state of a parcel knows its latest change alone: a later change on land an earlier move had not
// reached made that land jump, and the earlier move was drawn again over what was left. Here a parcel can show
// several moves at once, as layers:
//  - Another owner's later change on some of a move's land is drawn over it as its own front passes; the earlier
//    move goes on beneath it, in the shape it had (`Under`: the moves under the top one of a parcel).
//  - Land an owner is already taking is not taken again: a later record of it for the same owner starts nothing.
//  - The next step of an advance that can only go on from the slow move's land waits there, however late the slow
//    front comes; it then takes longer than its own time (`Held`), and is under way after its own end.
// Only a move whose length is part of the history and kept (set by hand, the switch on) can be found under way by a
// later change: every other move has arrived when its follower sets off (D9002). So the work here starts from the
// engine's short list of those (`handMoves`), and a picture without one is not touched at all.
// (D9008) With "each arrives before the next sets off" switched off, any change can be: the clock says which changes
// move (`MoveClock.full`), and they are gone through in time order, so that every move is known before the next leans on it.
import { type Engine, type Assignment, type CompiledTransition, type FaceState, orderCmp } from '../temporal-engine/engine.ts';
import { type Instant, compare } from '../core-time/index.ts';
import { inTurn, type Seen } from '../domain/border-moves.ts';
import { type Moves, type Move, type MoveClock, type MoveEnv, lengthKept, partsOf, ranksOf, whenAt } from './front-moves.ts';

/** A move under the top one of a parcel, still under way there. */
export interface Under { a: Assignment; /** The group it is drawn in (its move's name). */ move: string; spec: CompiledTransition; progress: number; /** Who shows where it has not come. */ from: string | null }

const unders = new WeakMap<FaceState, Under[]>();
/** The moves under way beneath a parcel's top one, the upper first; undefined: none (almost always). */
export const underOf = (st: FaceState | undefined): Under[] | undefined => (st ? unders.get(st) : undefined);

/** A move that waits for another's front longer than its own time allows: it takes `k` times its own time. */
export interface Held { a: Assignment; move: Move; k: number; /** The change whose front it waits for. */ by: string }

/**
 * What the layers say to the user (shown from step 4 on): drawn over another change still under way (`by`); land its
 * owner was already taking, not taken again; it waits long for the front of `by`; it overrules a change of the same
 * moment (`by`) on some land, which never shows there; (D9030) it has not set off yet, waiting until `by` has arrived.
 */
export type LayerNote = { effectId: string; note: 'over' | 'again' | 'waits long' | 'overrules' | 'until over'; by?: string; /** (D9016) The parcels it speaks of: of a change in several parts, those of the part that waits. */ faces?: readonly number[] };

/** (D9008) A move of a picture in which every change takes its full time: `k` times that when it waits for the front of `by`. */
interface FullMove { a: Assignment; move: Move; k: number; by: string; at: { from: number; len: number } | null }

/**
 * How far a move is drawn that is at `count` of its own time and takes `k` times that; `left`: how much of its own time it
 * has still to go. (D9030) After a change of Play's speed, or a pause, it goes on from where it was last seen, whatever it
 * waits for takes from then on, and is there when that lets it: nothing jumps, nothing turns back.
 */
export function drawnAt(seen: Seen | undefined, a: Assignment, move: string, count: number, k: number): { p: number; left: number } {
  if (!seen || compare(a.t, seen.at) > 0) return { p: count / k, left: k - count };
  const was = seen.moves.get(move);
  if (!was) return { p: 1, left: 0 };
  const goes = Math.max(1e-6, k - was.count, (1 - was.p) * k), gone = Math.min(1, Math.max(0, count - was.count) / goes);
  return { p: was.p + (1 - was.p) * gone, left: goes * (1 - gone) };
}
/** How far the moves of a picture have come, by their names (`drawnAt`). */
export function seenIn(moves: Moves, clock: MoveClock, t: Instant, states: ReadonlyMap<number, FaceState>, changing: readonly number[]): Seen {
  const out = new Map<string, { p: number; count: number; faces: number[] }>();
  for (const f of changing) {
    const st = states.get(f), tr = st?.transition;
    if (!tr || !st!.assignment) continue;
    const top = { a: st!.assignment, move: (inTurn(tr.spec.inTurn) && moves.moveAt(st!.assignment, f, tr.spec.style === 'border')?.id) || st!.assignment.effectId, progress: tr.progress };
    for (const u of [top, ...(underOf(st) ?? [])]) {
      const its = out.get(u.move);
      if (its) its.faces.push(f); else out.set(u.move, { p: Math.max(0, u.progress), count: clock.now ? clock.now(u.a) : clock.progressAt(u.a, t), faces: [f] });
    }
  }
  return { at: t, moves: out };
}

export interface LayerEnv extends MoveEnv {
  /** How many times its own time a move takes, from where its front starts (1: its own time). Works its front out. */
  stretchOf(m: Move, a: Assignment, spec: CompiledTransition): number;
  /** (D9010) The moves that go as one front with a move, itself among them: they take as long as it does. */
  partyOf(m: Move, a: Assignment, spec: CompiledTransition): readonly Move[];
}

const same = (a: string | null, b: string | null): boolean => (a ?? '') === (b ?? '');
/** The changes whose length is kept (`lengthKept`): the engine's list, and those of the picture's clock (D9028). */
const handsOf = (moves: Moves, clock: MoveClock): readonly Assignment[] => { const its = moves.engine.handMoves(moves.layerId); return clock.own?.size ? [...its, ...[...clock.own.values()].filter((a) => !a.transition?.byHand)] : its; };

/**
 * What is kept of a layer's overlapping moves for one state of history, of the map's parcels and one clock: for each
 * kept length, the moves that wait on it and until when anything of it is under way.
 */
export class Layers {
  /** The moves known to take longer than their own time, by their names. */
  readonly held = new Map<string, Held>();

  heldOf = (moveId: string): number | undefined => this.held.get(moveId)?.k;
  /** (D9010) The moves asked whether they take longer than their own time. A front is made for longer only for these: so its pace and its picture always agree. */
  private open = new Set<string>();
  asks = (moveId: string): boolean => this.open.has(moveId);
  /** (D9010) How many times its own time a move takes that lies beside an earlier one still on its way, and the moves that go as one front with it, which take as long. */
  private takes(env: LayerEnv, move: Move, a: Assignment, spec: CompiledTransition, by: () => string): { k: number; party: readonly Move[] } {
    const party = env.partyOf(move, a, spec), known = this.held.get(move.id);
    if (known) return { k: known.k, party };
    for (const m of party) this.open.add(m.id);
    const k = env.stretchOf(move, a, spec);
    if (!(k > 1)) return { k: 1, party };
    const whose = by();
    for (const m of party) if (!this.held.has(m.id)) this.held.set(m.id, { a: m.a, move: m, k, by: whose });
    return { k, party };
  }
  /** (D9015) Whether a move may have to wait, longer than its own time, for one still on its way when it sets off: one of its own day only on the land of the same country; (D9017) none when it is told to go on its own date. */
  private mayWait(moves: Moves, move: Move, g: { a: Assignment; move: Move }): boolean { return !moves.engine.goesAlone(move.effectId) && (compare(g.a.t, move.a.t) !== 0 || moves.oneLand(move, g.move)); }

  // ---- (D9008) land recorded again for its owner at the same moment
  private past = 0;
  private pastAt: Instant | null = null;
  /** Of the changes another was recorded over at the same moment, those that may be under way at an instant (the ones over by an earlier picture are not asked again). */
  *recordedOver(moves: Moves, clock: MoveClock, t: Instant): Generator<Assignment> {
    const list = moves.engine.recordedOver(moves.layerId);
    if (!list.length) return;
    if (this.pastAt && compare(t, this.pastAt) < 0) this.past = 0;
    this.pastAt = t;
    let all = true;
    for (let i = this.past; i < list.length && compare(list[i]!.t, t) <= 0; i++) {
      const p = clock.specOf(list[i]!) ? Math.min(clock.progressAt(list[i]!, t), clock.now?.(list[i]!) ?? Infinity) : 1;
      if (p < 1) { all = false; if (p >= 0) yield list[i]!; }
      else if (all) this.past = i + 1;
    }
  }

  // ---- (D9008) every change takes its full time
  private gone: FullMove[] = [];
  /** Those of them still on their way when the next one looked at sets off. */
  private live: FullMove[] = [];
  private next = 0;
  /** The clock's changes, those of one moment outward from their owner's land (as far as `sorted`). */
  private inOrder: Assignment[] | null = null;
  private sorted = 0;
  /** The moves under way at the picture's place on its clock (`t`: its date, for those that go by history's own dates). Gone through as far as is asked for, each once. */
  fullAt(env: LayerEnv, t: Instant): FullMove[] {
    const { moves, clock } = env, full = clock.full!, now = full.now;
    const changes = (this.inOrder ??= [...full.changes]);
    for (; this.next < changes.length; this.next++) {
      if (this.next >= this.sorted) {
        let j = this.next + 1;
        while (j < changes.length && compare(changes[this.next]!.t, changes[j]!.t) === 0 && full.at(changes[this.next]!)?.from === full.at(changes[j]!)?.from) j++;
        if (j > this.next + 1) this.outward(env, changes.slice(this.next, j)).forEach((x, i) => { changes[this.next + i] = x; });
        this.sorted = j;
      }
      const a = changes[this.next]!, at = full.at(a);
      if (at ? at.from > now + 1e-6 : compare(a.t, t) > 0) break;
      const spec = clock.specOf(a);
      if (!spec || !inTurn(spec.inTurn)) continue;
      const border = spec.style === 'border' && a.value !== null;
      this.live = this.live.filter((g) => (g.at && at ? g.at.from + g.k * g.at.len > at.from : clock.progressAt(g.a, a.t) / g.k < 1));
      // (The same owner's fronts still on their way when it sets off: where one of them is beside it, it may have to wait for it.)
      const before = border ? this.live.filter((g) => same(g.a.value, a.value) && (compare(g.a.t, a.t) < 0 || clock.lengthKey(g.a) !== clock.lengthKey(a))) : [];
      const land = new Set(before.flatMap((g) => g.move.faces));
      for (const move of border ? moves.piecesOf(a) : [moves.moveAt(a, -1, false)]) {
        if (!move || !move.faces.length) continue;
        const its = land.size > 0 && moves.beside(move, land) ? before.filter((g) => this.mayWait(moves, move, g)) : [];
        if (its.length) {
          // (Of several, the one beside it that arrives last is the one it waits for.)
          const endOf = (g: FullMove): number => (g.at ? g.at.from + g.k * g.at.len : Infinity);
          const got = this.takes(env, move, a, spec, () => { const beside = its.filter((g) => moves.beside(move, new Set(g.move.faces))); return (beside.length ? beside : its).reduce((x, y) => (endOf(y) >= endOf(x) ? y : x)).a.effectId; });
          // (Those of its front looked at before it take as long.)
          if (got.k > 1) for (const g of this.live) if (g.k === 1 && got.party.some((m) => m.id === g.move.id)) { g.k = got.k; g.by = this.held.get(g.move.id)!.by; }
        }
        const held = this.held.get(move.id), g: FullMove = { a, move, k: held?.k ?? 1, by: held?.by ?? '', at };
        this.gone.push(g); this.live.push(g);
      }
    }
    return this.gone.filter((g) => (g.at ? g.at.from <= now + 1e-6 && now < g.at.from + g.k * g.at.len : compare(g.a.t, t) <= 0 && clock.progressAt(g.a, t) / g.k < 1));
  }

  private covered = new Map<string, number[]>();
  /** The parcels of a change's land for one gainer whose latest change, in a stretch of time, is another one. Mostly none. */
  coveredOf(moves: Moves, stretch: number, a: Assignment, states: Map<number, FaceState>): number[] {
    const key = `${stretch}|${a.effectId}|${a.value ?? ''}`;
    let list = this.covered.get(key);
    if (!list) {
      list = [];
      const { engine, spaceId, layerId } = moves;
      for (const f of moves.moveAt(a, -1, false)?.faces ?? []) {
        const top = states.get(f)?.assignment;
        if (!top) continue;
        if (top.effectId !== a.effectId) { list.push(f); continue; }
        // (Or it is the latest, over a change of the same moment that it overrules there: that one never shows.)
        const lower = engine.latest(spaceId, layerId, f, top.t, top);
        if (lower && compare(lower.t, top.t) === 0 && !same(lower.value, top.value)) list.push(f);
      }
      if (this.covered.size > 2000) this.covered.clear();
      this.covered.set(key, list);
    }
    return list;
  }

  // ---- (D9010) the moves of a kept length, and those that wait behind one
  /** The changes still to be looked at, in the record's order: the kept lengths, the longer ones of a day, and the later ones beside what is still on its way. */
  private todo: Assignment[] | null = null;
  /** Until when a change is under way by itself (days, or the clock's seconds). */
  private endOf(clock: MoveClock, a: Assignment): number { const at = clock.full?.at(a); if (at) return at.from + at.len; const e = whenAt(clock, a, 1); return e ? e.day + e.ms / 86_400_000 : Infinity; }
  /**
   * The changes of one moment in the order they lean on each other: outward from land held for certain, whichever was
   * recorded first (front-moves.ts `ranksOf`). Only where those of one owner take unlike times; else as they come.
   */
  private outward(env: LayerEnv, its: Assignment[]): Assignment[] {
    const { moves, clock } = env, { engine, layerId } = moves;
    if (its.length < 2) return its;
    const near = new Map<Assignment, number>(), done = new Map<string, Map<string, number>>();
    for (const a of its) {
      const key = clock.lengthKey(a);
      if (a.value === null || !engine.recordedWith(layerId, a).some((b) => clock.lengthKey(b) !== key)) continue;
      let ranks = done.get(a.value);
      if (!ranks) done.set(a.value, (ranks = ranksOf(env, a)));
      near.set(a, Math.min(...partsOf(env, a).map((m) => ranks!.get(m.id) ?? Infinity)));
    }
    return near.size ? its.sort((x, y) => { const p = near.get(x) ?? 0, q = near.get(y) ?? 0; return p === q ? orderCmp(x, y) : p - q; }) : its;
  }
  /** Of the changes of one moment for one owner: those that by themselves take longer than others of them that go from a border, with these. */
  private longer = new Map<Assignment, Assignment[]>();
  private longerOnes(moves: Moves, clock: MoveClock): Assignment[] {
    const { engine, layerId } = moves, out: Assignment[] = [], done = new Set<readonly Assignment[]>();
    /** How a change's front goes: from a border, or as an expansion (which waits for no one, but can be waited for). */
    const goes = (a: Assignment): string | null => { const sp = clock.specOf(a); return sp && (sp.style === 'border' || sp.style === 'advance') && a.value !== null && inTurn(sp.inTurn) ? sp.style : null; };
    for (const one of engine.recordedOver(layerId)) {
      const all = engine.recordedWith(layerId, one);
      if (done.has(all)) continue;
      done.add(all);
      const key = clock.lengthKey(one);
      if (!all.some((b) => clock.lengthKey(b) !== key)) continue;
      const its = all.filter(goes).map((a) => ({ a, end: this.endOf(clock, a) }));
      for (const x of its) {
        const shorter = its.filter((y) => y.end < x.end && goes(y.a) === 'border').map((y) => y.a);
        if (shorter.length) { this.longer.set(x.a, shorter); if (!lengthKept(clock, x.a)) out.push(x.a); }
      }
    }
    return out;
  }
  private asked = new Set<string>();
  private kept: KeptMove[] = [];
  /**
   * The moves of a kept length and those that wait behind one (behind several, or in a chain), as far as an instant:
   * gone through in the record's order, each once, so that how long a move takes is known before the next leans on it.
   */
  keptTo(env: LayerEnv, t: Instant): readonly KeptMove[] {
    const { moves, clock } = env, { engine, spaceId, layerId } = moves;
    const todo = (this.todo ??= [...handsOf(moves, clock), ...this.longerOnes(moves, clock)].sort(orderCmp));
    let unsorted = true;
    const add = (c: Assignment): void => {
      if (this.asked.has(`${c.effectId}|${c.value ?? ''}`) || todo.some((x) => x.effectId === c.effectId && same(x.value, c.value))) return;
      let at = todo.length;
      while (at > 0 && orderCmp(todo[at - 1]!, c) > 0) at--;
      todo.splice(at, 0, moves.moveAt(c, -1, false)?.a ?? c);
      unsorted = true;
    };
    let last: Instant | null = null;
    while (todo.length && compare(todo[0]!.t, t) <= 0) {
      // (Those of one moment outward from their owner's land: the nearer one's time is known before the next leans on it.)
      if (this.longer.size && (unsorted || !last || compare(last, todo[0]!.t) !== 0)) {
        let j = 1;
        while (j < todo.length && compare(todo[0]!.t, todo[j]!.t) === 0) j++;
        if (j > 1) todo.splice(0, j, ...this.outward(env, todo.slice(0, j)));
        unsorted = false; last = todo[0]!.t;
      }
      const a = todo.shift()!, name = `${a.effectId}|${a.value ?? ''}`;
      if (this.asked.has(name)) continue;
      this.asked.add(name);
      const spec = clock.specOf(a);
      if (!spec || !inTurn(spec.inTurn)) continue;
      const hand = lengthKept(clock, a), border = spec.style === 'border' && a.value !== null, twins = this.longer.get(a) ?? [];
      if (!hand && !border && !twins.length) continue;
      // (One longer by itself is found on its way by those of its own moment alone: a later day's finds it arrived, D9002.)
      const before = border ? this.kept.filter((g) => same(g.a.value, a.value) && (!g.until || compare(a.t, g.until) < 0) && (g.k > 1 || (compare(g.a.t, a.t) === 0 ? !!this.longer.get(g.a)?.includes(a) : lengthKept(clock, g.a)))) : [];
      /** A move on its way past its own time, or for a length that is kept: with it those that may find it so. */
      const keep = (m: Move, k: number): void => {
        const known = this.kept.findIndex((g) => g.move.id === m.id);
        if (known >= 0 && this.kept[known]!.k >= k) return;
        const until = whenAt(clock, m.a, k), g: KeptMove = { a: m.a, move: m, k, by: this.held.get(m.id)?.by ?? '', until, land: new Set(m.faces) };
        // (Looked at before the rest of its front was found to wait: it takes as long.)
        if (known >= 0) this.kept[known] = g; else this.kept.push(g);
        if (m.value === null) return;
        for (const c of k > 1 ? engine.recordedWith(layerId, m.a) : this.longer.get(m.a) ?? []) add(c);
        if (k > 1 || lengthKept(clock, m.a)) for (const n of moves.round(m)) for (const c of engine.laterOn(spaceId, layerId, n, m.a.t)) {
          if (until && compare(c.t, until) >= 0) break;
          if (same(c.value, m.value)) add(c);
        }
      };
      for (const move of border ? moves.piecesOf(a) : [moves.moveAt(a, -1, false)]) {
        if (!move || !move.faces.length) continue;
        // (Of several beside it, the one that arrives last is the one it waits for.)
        const beside = before.filter((g) => moves.beside(move, g.land) && this.mayWait(moves, move, g)).sort((x, y) => (!x.until ? 1 : !y.until ? -1 : compare(x.until, y.until)));
        const got = beside.length ? this.takes(env, move, a, spec, () => beside[beside.length - 1]!.a.effectId) : null;
        const k = this.held.get(move.id)?.k ?? 1;
        if (hand || k > 1 || twins.length) keep(move, k);
        if (got && got.k > 1) for (const m of got.party) keep(m, got.k);
      }
    }
    return this.kept;
  }
}

/** (D9010) A move of a kept length, or one that waits behind such a one (`k` times its own time, for the front of `by`), and until when it is under way (null: no end known). */
interface KeptMove { a: Assignment; move: Move; k: number; by: string; until: Instant | null; land: ReadonlySet<number> }

function hash(h: [number, number], s: string): void {
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h[0] = Math.imul(h[0] ^ c, 16777619) >>> 0; h[1] = (Math.imul(h[1] + c, 2246822519) ^ (h[1] >>> 13)) >>> 0; }
}

/**
 * The states of a picture with its overlapping moves as layers: the parcels on which more than the latest change
 * counts get states of their own (the moves beneath in `underOf`), those of a move that waits long its slower
 * progress. Everything else is handed back as it came (the same objects: nothing to do is the usual case).
 */
export function layered(env: LayerEnv, L: Layers, t: Instant, states: Map<number, FaceState>, changing: number[], sig: string): { states: Map<number, FaceState>; changing: number[]; sig: string; notes: LayerNote[] } {
  const { moves, clock } = env, { engine, spaceId, layerId } = moves;
  const plain = { states, changing, sig, notes: [] as LayerNote[] };
  const hands = handsOf(moves, clock);
  if (!hands.length && !changing.length && !clock.full && !engine.recordedOver(layerId).length && !clock.seen?.moves.size) return plain;
  let out: Map<number, FaceState> | null = null, added: number[] | null = null;
  const done = new Set<number>(), notes: LayerNote[] = [], noted = new Set<string>();
  const h: [number, number] = [0x811c9dc5, 0x9e3779b9];
  let n = 0;
  const note = (effectId: string, what: LayerNote['note'], by?: string) => { const k = `${effectId}|${what}`; if (!noted.has(k)) { noted.add(k); notes.push({ effectId, note: what, ...(by ? { by } : {}) }); } };
  /** A change as it is under way on a parcel at this moment; null: it does not move in this picture, or is over. */
  const underWay = (a: Assignment, f: number): { spec: CompiledTransition; p: number; move: string; k: number } | null => {
    const spec = clock.specOf(a);
    if (!spec) return null;
    const raw = clock.now ? clock.now(a) : clock.progressAt(a, t);
    const fresh = inTurn(spec.inTurn);
    const m = fresh ? moves.moveAt(a, f, spec.style === 'border') : undefined;
    const k = (m && L.held.get(m.id)?.k) || 1;
    const move = m?.id ?? a.effectId, { p } = drawnAt(clock.seen, a, move, raw, k);
    if (!(p < 1)) return null;
    return { spec, p: Math.max(0, p), move, k };
  };
  const cover = (f: number): void => {
    if (done.has(f)) return;
    done.add(f);
    const st = states.get(f);
    if (!st || !st.assignment) return;
    const list: Array<{ a: Assignment; spec: CompiledTransition; p: number; move: string; k: number; lower: Assignment | null }> = [];
    let cur: Assignment | null = st.assignment, again = false, overruled = false;
    for (let guard = 0; cur && guard < 12; guard++) {
      let lower: Assignment | null = engine.latest(spaceId, layerId, f, t, cur);
      // A change of the same moment that this one overrules here never shows: what was before both is under it.
      for (let g2 = 0; lower && g2 < 8 && compare(lower.t, cur.t) === 0 && !same(lower.value, cur.value); g2++) { note(cur.effectId, 'overrules', lower.effectId); lower = engine.latest(spaceId, layerId, f, t, lower); overruled = true; }
      const lw = lower ? underWay(lower, f) : null;
      // Land its owner is already taking is not taken again: the later record of it starts nothing here.
      if (lower && lw && same(lower.value, cur.value) && inTurn(lw.spec.inTurn)) { again = true; note(cur.effectId, 'again', lower.effectId); cur = lower; continue; }
      const uw = underWay(cur, f);
      if (!uw) break;
      list.push({ a: cur, ...uw, lower });
      cur = lower;
    }
    if (!list.length) return;
    const base = cur ? cur.value : null;
    const top = list[0];
    // (As it came: the latest change alone, under way in its own time.)
    if (list.length === 1 && !again && !overruled && top.k === 1 && st.transition && Math.abs(st.transition.progress - top.p) < 1e-9) return;
    const fromOf = (i: number): string | null => (i + 1 < list.length ? list[i + 1].a.value : base);
    const now: FaceState = { value: top.a.value, assignment: top.a, transition: { from: fromOf(0), progress: top.p, spec: top.spec, prior: top.lower } };
    if (list.length > 1) {
      unders.set(now, list.slice(1).map((e, i) => ({ a: e.a, move: e.move, spec: e.spec, progress: e.p, from: fromOf(i + 1) })));
      for (let i = 1; i < list.length; i++) if (!((clock.waitLeft?.(list[i - 1].a)?.left ?? 0) > 0)) note(list[i - 1].a.effectId, 'over', list[i].a.effectId);
    }
    (out ??= new Map(states)).set(f, now);
    if (!st.transition) (added ??= []).push(f);
    hash(h, `${f}:${list.map((e) => e.move).join('>')};`);
    n++;
  };
  /** The land of a move under way; of one that takes longer than its own time also what its change records again for its owner (drawn with it, at its pace). */
  const slow = new Set<string>();
  const land = (g: { a: Assignment; move: Move; k: number; by: string }): void => {
    if (g.k > 1) {
      note(g.a.effectId, 'waits long', g.by);
      const said = notes.find((n) => n.note === 'waits long' && n.effectId === g.a.effectId)!;
      said.faces = said.faces ? [...said.faces, ...g.move.faces] : g.move.faces;
      slow.add(`${g.a.effectId}|${g.a.value ?? ''}`);
    }
    for (const f of g.move.faces) cover(f);
  };
  const again = (): void => { if (slow.size) for (const f of changing) { const a = states.get(f)?.assignment; if (a && slow.has(`${a.effectId}|${a.value ?? ''}`)) cover(f); } };
  if (clock.full) {
    // (D9008) Every change takes its full time: all the land of every move under way.
    for (const g of L.fullAt(env, t)) land(g);
    again();
    if (!out) return notes.length ? { ...plain, notes } : plain;
    return { states: out, changing: added ? [...changing, ...(added as number[])] : changing, sig: `${sig}|L:${n}.${h[0]}.${h[1]}`, notes };
  }
  // (D9010) The kept lengths and what waits behind a longer one: known before anything is drawn at their pace.
  const kept = L.keptTo(env, t);
  // Land of a move under way that a later record covers (recorded again for its owner, or taken by another).
  const stretch = engine.stretchOf(t);
  let last: Assignment | null = null;
  for (const f of changing) {
    const st = states.get(f), a = st?.assignment;
    if (!a || !st!.transition || (last && a.effectId === last.effectId && same(a.value, last.value))) continue;
    last = a;
    if (!inTurn(st!.transition.spec.inTurn)) continue;
    for (const f2 of L.coveredOf(moves, stretch, a, states)) cover(f2);
  }
  // (D9008) Land recorded again for its owner at the same moment: the first record's move shows there.
  for (const A of L.recordedOver(moves, clock, t)) {
    if (inTurn(clock.specOf(A)!.inTurn)) for (const f of moves.moveAt(A, -1, false)?.faces ?? []) if (states.get(f)?.assignment?.effectId !== A.effectId) cover(f);
  }
  for (const g of kept) {
    // (D9026: by the picture's own clock where it has one: after a pause the dates, planned as if Play had never been stopped, are ahead of it.)
    const raw = clock.now ? clock.now(g.a) : g.until && compare(t, g.until) >= 0 ? Infinity : clock.progressAt(g.a, t);
    if (compare(g.a.t, t) > 0 || !(drawnAt(clock.seen, g.a, g.move.id, raw, g.k).p < 1)) continue;
    land(g);
  }
  // (D9030) What was drawn elsewhere than its count has it, when the speed was changed.
  if (clock.seen) for (const [id, was] of clock.seen.moves) if (Math.abs(was.p * (L.heldOf(id) ?? 1) - was.count) > 1e-6) for (const f of was.faces) cover(f);
  again();
  if (!out) return notes.length ? { ...plain, notes } : plain;
  return { states: out, changing: added ? [...changing, ...(added as number[])] : changing, sig: `${sig}|L:${n}.${h[0]}.${h[1]}`, notes };
}
