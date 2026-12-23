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
import { type Engine, type Assignment, type CompiledTransition, type FaceState } from '../temporal-engine/engine.ts';
import { type Instant, compare } from '../core-time/index.ts';
import { inTurn } from '../domain/border-moves.ts';
import { type Moves, type Move, type MoveClock, whenAt } from './front-moves.ts';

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
 * moment (`by`) on some land, which never shows there.
 */
export type LayerNote = { effectId: string; note: 'over' | 'again' | 'waits long' | 'overrules'; by?: string };

/** (D9008) A move of a picture in which every change takes its full time: `k` times that when it waits for the front of `by`. */
interface FullMove { a: Assignment; move: Move; k: number; by: string; at: { from: number; len: number } | null }

export interface LayerEnv {
  moves: Moves;
  clock: MoveClock;
  /** How many times its own time a move takes, from where its front starts (1: its own time). Works its front out. */
  stretchOf(m: Move, a: Assignment, spec: CompiledTransition): number;
}

const same = (a: string | null, b: string | null): boolean => (a ?? '') === (b ?? '');

/**
 * What is kept of a layer's overlapping moves for one state of history, of the map's parcels and one clock: for each
 * kept length, the moves that wait on it and until when anything of it is under way.
 */
export class Layers {
  /** The moves known to take longer than their own time, by their names. */
  readonly held = new Map<string, Held>();
  private info = new Map<string, { until: Instant | null; held: Held[] }>();

  heldOf = (moveId: string): number | undefined => this.held.get(moveId)?.k;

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
      const p = clock.specOf(list[i]!) ? clock.progressAt(list[i]!, t) : 1;
      if (p < 1) { all = false; if (p >= 0) yield list[i]!; }
      else if (all) this.past = i + 1;
    }
  }

  // ---- (D9008) every change takes its full time
  private gone: FullMove[] = [];
  /** Those of them still on their way when the next one looked at sets off. */
  private live: FullMove[] = [];
  private next = 0;
  /** The moves under way at the picture's place on its clock (`t`: its date, for those that go by history's own dates). Gone through as far as is asked for, each once. */
  fullAt(env: LayerEnv, t: Instant): FullMove[] {
    const { moves, clock } = env, full = clock.full!, now = full.now;
    for (; this.next < full.changes.length; this.next++) {
      const a = full.changes[this.next]!, at = full.at(a);
      if (at ? at.from > now + 1e-6 : compare(a.t, t) > 0) break;
      const spec = clock.specOf(a);
      if (!spec || !inTurn(spec.inTurn)) continue;
      const border = spec.style === 'border' && a.value !== null;
      this.live = this.live.filter((g) => (g.at && at ? g.at.from + g.k * g.at.len > at.from : clock.progressAt(g.a, a.t) / g.k < 1));
      // (The same owner's fronts still on their way when it sets off: where one of them is beside it, it may have to wait for it.)
      const before = border ? this.live.filter((g) => same(g.a.value, a.value) && compare(g.a.t, a.t) < 0) : [];
      const land = new Set(before.flatMap((g) => g.move.faces));
      for (const move of border ? moves.piecesOf(a) : [moves.moveAt(a, -1, false)]) {
        if (!move || !move.faces.length) continue;
        const k = land.size && moves.beside(move, land) ? env.stretchOf(move, a, spec) : 1, by = k > 1 ? before[before.length - 1]!.a.effectId : '';
        if (k > 1) this.held.set(move.id, { a, move, k, by });
        const g: FullMove = { a, move, k, by, at };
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

  /** The moves that wait on a kept length (and on those in turn), and the last moment any of them is under way (null: no end known). */
  infoOf(env: LayerEnv, A: Assignment): { until: Instant | null; held: Held[] } {
    const key = `${A.effectId}|${A.value ?? ''}`;
    let got = this.info.get(key);
    if (got) return got;
    got = { until: A.t, held: [] };
    this.info.set(key, got);
    const { moves, clock } = env, { arr, engine, spaceId, layerId } = moves;
    const topo = arr.topology();
    const seen = new Set<string>();
    const later = (x: Instant | null) => { if (got!.until && (!x || compare(x, got!.until) > 0)) got!.until = x; };
    const visit = (a: Assignment, land: number[], k: number, depth: number): void => {
      const until = whenAt(clock, a, k);
      later(until);
      if (a.value === null || depth > 4) return;
      const own = new Set(land), looked = new Set<number>();
      for (const f of land) for (const c of topo.facesCycles.get(f) ?? []) for (const h of topo.cycles.get(c) ?? []) {
        const sg = arr.segments.get(h >> 1);
        if (!sg) continue;
        const n = sg.left_face === f ? sg.right_face : sg.left_face;
        if (own.has(n) || looked.has(n)) continue;
        looked.add(n);
        for (const c2 of engine.laterOn(spaceId, layerId, n, a.t)) {
          if (until && compare(c2.t, until) >= 0) break;
          if (!same(c2.value, a.value)) continue;
          const sp = clock.specOf(c2);
          if (!sp || sp.style !== 'border' || !inTurn(sp.inTurn)) continue;
          const m = moves.pieceAt(c2, n);
          if (!m || seen.has(m.id)) continue;
          seen.add(m.id);
          const k2 = env.stretchOf(m, c2, sp);
          if (!(k2 > 1)) continue;
          const h2: Held = { a: c2, move: m, k: k2, by: a.effectId };
          this.held.set(m.id, h2);
          got!.held.push(h2);
          visit(c2, m.faces, k2, depth + 1);
        }
      }
    };
    visit(A, moves.moveAt(A, -1, false)?.faces ?? [], 1, 0);
    return got;
  }
}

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
  const hands = engine.handMoves(layerId);
  if (!hands.length && !changing.length && !clock.full && !engine.recordedOver(layerId).length) return plain;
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
    const p = raw / k;
    if (!(p < 1)) return null;
    return { spec, p: Math.max(0, p), move: m?.id ?? a.effectId, k };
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
    if (list.length === 1 && !again && !overruled && top.k === 1 && st.transition) return;
    const fromOf = (i: number): string | null => (i + 1 < list.length ? list[i + 1].a.value : base);
    const now: FaceState = { value: top.a.value, assignment: top.a, transition: { from: fromOf(0), progress: top.p, spec: top.spec, prior: top.lower } };
    if (list.length > 1) {
      unders.set(now, list.slice(1).map((e, i) => ({ a: e.a, move: e.move, spec: e.spec, progress: e.p, from: fromOf(i + 1) })));
      for (let i = 1; i < list.length; i++) note(list[i - 1].a.effectId, 'over', list[i].a.effectId);
    }
    (out ??= new Map(states)).set(f, now);
    if (!st.transition) (added ??= []).push(f);
    hash(h, `${f}:${list.map((e) => e.move).join('>')};`);
    n++;
  };
  if (clock.full) {
    // (D9008) Every change takes its full time: all the land of every move under way.
    for (const g of L.fullAt(env, t)) { if (g.k > 1) note(g.a.effectId, 'waits long', g.by); for (const f of g.move.faces) cover(f); }
    if (!out) return notes.length ? { ...plain, notes } : plain;
    return { states: out, changing: added ? [...changing, ...(added as number[])] : changing, sig: `${sig}|L:${n}.${h[0]}.${h[1]}`, notes };
  }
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
  for (const A of hands) {
    if (compare(A.t, t) > 0) break;
    const sp = clock.specOf(A);
    if (!sp || !inTurn(sp.inTurn)) continue;
    const info = L.infoOf(env, A);
    if (info.until && compare(t, info.until) >= 0) continue;
    if (clock.progressAt(A, t) < 1) for (const f of moves.moveAt(A, -1, false)?.faces ?? []) cover(f);
    for (const hd of info.held) {
      if (compare(hd.a.t, t) > 0 || !(clock.progressAt(hd.a, t) / hd.k < 1)) continue;
      note(hd.a.effectId, 'waits long', hd.by);
      for (const f of hd.move.faces) cover(f);
    }
  }
  if (!out) return notes.length ? { ...plain, notes } : plain;
  return { states: out, changing: added ? [...changing, ...(added as number[])] : changing, sig: `${sig}|L:${n}.${h[0]}.${h[1]}`, notes };
}
