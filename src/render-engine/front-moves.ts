// Where a border move starts (docs/research/borders/PLAN.md, section 5; D9003). For new work only (`inTurn` in
// domain/border-moves.ts): what was made before keeps front-source.ts, untouched.
//
// A move is what one change gives one owner, in one piece (pieces beyond a short gap are moves of their own, each
// with its own front; an island close by goes with the land it lies off). Touching moves of one day and one owner
// that take the same time make one front.
//
// A move's front is found from the map as it stands when the move sets off, read from the record and the clock of
// the picture (never from the frame that happens to be drawn first):
//  1. from the border with land its owner holds for certain then (no move under way there), and from land of its
//     own that its owner still stands on (an advance against it had not got there: a counter-attack sets off from
//     where the advance stands);
//  2. with no such border: from the border with land its owner is still taking, each place when the front there
//     arrives (the move waits at that border), if that leaves it time to go;
//     (D9010: before both, where a front still on its way comes at this border: one connected line from all of it, the
//     part behind that front held until it has arrived, the rest on its own date; `front-field.ts`, kind 'line');
//     (D9024: the border with land taken on the same day at once, which is held on the date, counts as held from when its
//     front has been there in a film or in Play, where it moves too; unless one of the day waits for this move);
//  3. with no border at all (overseas): from the stretch of its coast nearest to its owner's land;
//  4. a country that holds nothing: from the middle, of its largest piece if it is given several on one day (a country
//     set free, with its islands: D9023; they from their coast nearest to it); land given to nobody: from its outer
//     edges (as before).
// An expansion from a place and a dissolve are as before, one for each gainer.
import type { Arrangement } from '../geo-kernel/arrangement.ts';
import { type Engine, type Assignment, type CompiledTransition, orderCmp } from '../temporal-engine/engine.ts';
import { type Instant, compare, add, addMs } from '../core-time/index.ts';
import { E7, type Vec3 } from '../geo-kernel/vec.ts';
import { inTurn, easeSetOff, easeArrive, uneaseSetOff, uneaseArrive, type Seen } from '../domain/border-moves.ts';
import { betweenAt, levelAt, latestAt, comesAt, insideAt, stretchFor, LATEST_WAIT, type FrontField, type FrontSource, type Rings } from './front-field.ts';
import { bowed, between, dirOf, lonLatOf } from './front-source.ts';

/** The clock of a picture, as a move's start needs it: the working view's (history's own dates) or a film's. */
export interface MoveClock {
  /** Names the clock: two pictures with the same key show every change under way at the same moments. */
  key: string;
  /** How far a change had come when an instant shows (0 as it sets off, 1 and above: over, or it does not move in this picture; past its end it goes on counting, D9004). */
  progressAt(a: Assignment, t: Instant): number;
  /** How a change moves in this picture; null: at once. */
  specOf(a: Assignment): CompiledTransition | null;
  /** Two changes of one moment with the same key take the same time. */
  lengthKey(a: Assignment): string;
  /** (D9011) How long a change takes (in units of the clock's own, the same for all). */
  lengthOf(a: Assignment): number;
  /** The instant at which a change has come so far (0 to 1); absent: found by trying. */
  whenAt?(a: Assignment, raw: number): Instant | null;
  /** (D9006) Whether a change arrives just as another sets off (the next step of its advance): the run goes straight on. */
  flows?(p: Assignment, n: Assignment): boolean;
  /** (D9008) How far a change has come in the picture being drawn, where the clock runs on while the date stands (D9022: or ran on, Play having been stopped); absent: `progressAt` the picture's moment. */
  now?(a: Assignment): number;
  /** (D9008) Every change takes its full time, also past the setting off of what follows on from it (the switch "each arrives before the next sets off", off). */
  full?: FullClock;
  /** (D9026) Where a change sets off on the clock (seconds from a fixed point of it) and how long it takes by itself, in a film where a length told by hand is kept past the setting off of what follows on; null: it goes by history's own dates. */
  at?(a: Assignment): { from: number; len: number } | null;
  /** (D9028) The changes whose event takes a time of its own on the screen, kept as a length told by hand is (`nameOf` in front-flow.ts); (D9030) with those that wait for such a one. */
  own?: ReadonlyMap<string, Assignment>;
  /** (D9030) The date that is shown as a change really sets off that waits for an event's own time on the screen to be over; null: its own. */
  setsOff?(a: Assignment): Instant | null;
  /** (D9030) In a playing whose speed was changed, or that was stopped and went on: how far everything had come then (front-layers.ts `drawnAt`). */
  seen?: Seen;
  /** (D9030) For how many seconds more such a change waits in the picture being drawn, and for which other (`nameOf`); null: it does not. */
  waitLeft?(a: Assignment): { left: number; by: string } | null;
}
/** Whether a change's length is kept, whatever sets off meanwhile: told by hand in the record, or (D9028) as its event's time on the screen. */
export const lengthKept = (clock: MoveClock, a: Assignment): boolean => !!a.transition?.byHand || !!clock.own?.has(`${a.effectId}|${a.value ?? ''}`);
/** (D9008) A film, or History's Play, in which every change takes its full time. */
export interface FullClock {
  /** The changes that move in it, in time order, one record for each gainer. */
  changes: readonly Assignment[];
  /** Where a change sets off on the clock (seconds from a fixed point of it) and how long it takes by itself; null: it goes by history's own dates. */
  at(a: Assignment): { from: number; len: number } | null;
  /** The place on the clock of the picture being drawn. */
  now: number;
}

/** One move: the parcels one change gives one owner in one piece (`piece` −1: all of that owner's, pieces together). */
export interface Move { id: string; effectId: string; value: string | null; a: Assignment; faces: number[]; piece: number }

const valueKey = (v: string | null): string => v ?? '';

/** The parcels across a parcel's edges, with each edge's ends (longitude and latitude). */
function* edgesOf(arr: Arrangement, f: number): Generator<{ other: number; from: [number, number]; to: [number, number]; /** The parcel lies on the left of the edge. */ left: boolean }> {
  const topo = arr.topology();
  for (const c of topo.facesCycles.get(f) ?? []) for (const h of topo.cycles.get(c) ?? []) {
    const sg = arr.segments.get(h >> 1);
    if (!sg) continue;
    const a = arr.vertices.get(sg.a)!, b = arr.vertices.get(sg.b)!;
    yield { other: sg.left_face === f ? sg.right_face : sg.left_face, from: [a.lon / E7, a.lat / E7], to: [b.lon / E7, b.lat / E7], left: sg.left_face === f };
  }
}

/** The angle between two directions (radians). */
const angle = (a: Vec3, b: Vec3): number => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/** How near two pieces of one change must lie to go as one move: a gap under this share of the larger one's width. */
const SHORT_GAP = 0.1;

/**
 * The moves of a layer's changes, for one state of history and of the map's parcels. Worked out when first asked
 * for, from the record alone (no clock): the same whichever frame asks.
 */
export class Moves {
  private byEffect = new Map<string, { whole: Map<string, Move>; pieces: Map<string, Move[]>; of: Map<number, Move> }>();
  private byId = new Map<string, Move>();
  private held = new Map<string, { sure: number[]; taking: number[]; losing: number[] }>();
  readonly arr: Arrangement; readonly engine: Engine; readonly spaceId: string; readonly layerId: string;

  constructor(arr: Arrangement, engine: Engine, spaceId: string, layerId: string) { this.arr = arr; this.engine = engine; this.spaceId = spaceId; this.layerId = layerId; }

  private effect(effectId: string) {
    let e = this.byEffect.get(effectId);
    if (e) return e;
    e = { whole: new Map(), pieces: new Map(), of: new Map() };
    this.byEffect.set(effectId, e);
    const seen = new Set<string>();
    for (const a of this.engine.assignmentsOf(effectId)) {
      const vk = valueKey(a.value);
      if (seen.has(vk)) continue;
      seen.add(vk);
      const land = this.engine.landOf(this.spaceId, this.layerId, a);
      const whole: Move = { id: `${effectId}|${vk}|*`, effectId, value: a.value, a, faces: land, piece: -1 };
      e.whole.set(vk, whole);
      this.byId.set(whole.id, whole);
      const pieces = a.value === null ? [] : this.pieces(land).map((faces, k): Move => ({ id: `${effectId}|${vk}|${k}`, effectId, value: a.value, a, faces, piece: k }));
      e.pieces.set(vk, pieces);
      for (const m of pieces) { this.byId.set(m.id, m); for (const f of m.faces) e.of.set(f, m); }
    }
    return e;
  }

  /** (D9023) The largest piece of some land. */
  largest(land: number[]): number[] {
    let best: number[] = [], most = -1;
    for (const p of this.pieces([...land].sort((x, y) => x - y))) { let area = 0; for (const f of p) area += this.arr.faceArea(f); if (area > most) { most = area; best = p; } }
    return best;
  }

  /** Land in pieces: parcels that touch along an edge are one piece; pieces a short gap apart go together. Each in order, the pieces by their first parcel. */
  private pieces(land: number[]): number[][] {
    if (land.length < 2) return land.length ? [land] : [];
    const at = new Map<number, number>(land.map((f, i) => [f, i]));
    const parent = land.map((_, i) => i);
    const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const join = (i: number, j: number) => { const a = find(i), b = find(j); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b); };
    for (let i = 0; i < land.length; i++) for (const other of this.across(land[i])) { const j = at.get(other); if (j !== undefined) join(i, j); }
    const roots = [...new Set(land.map((_, i) => find(i)))];
    if (roots.length > 1) {
      // Each piece: points along its outline, the direction of its middle, and how far it reaches from there.
      const shape = roots.map((r) => {
        const pts: Vec3[] = [];
        for (let i = 0; i < land.length; i++) if (find(i) === r) for (const ring of this.arr.faceRingsLonLat(land[i])) for (const p of bowed(ring)) pts.push(dirOf(p));
        const step = Math.max(1, Math.floor(pts.length / 400)), some = pts.filter((_, i) => i % step === 0);
        let x = 0, y = 0, z = 0;
        for (const p of some) { x += p[0]; y += p[1]; z += p[2]; }
        const len = Math.hypot(x, y, z) || 1, mid: Vec3 = [x / len, y / len, z / len];
        let reach = 0;
        for (const p of some) reach = Math.max(reach, angle(mid, p));
        return { r, some, mid, reach };
      });
      for (let i = 0; i < shape.length; i++) for (let j = i + 1; j < shape.length; j++) {
        const A = shape[i], B = shape[j], short = SHORT_GAP * 2 * Math.max(A.reach, B.reach);
        if (find(A.r) === find(B.r) || angle(A.mid, B.mid) - A.reach - B.reach > short) continue;
        let best = -1;
        for (const p of A.some) for (const q of B.some) { const d = p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; if (d > best) best = d; }
        if (Math.acos(Math.max(-1, Math.min(1, best))) <= short) join(A.r, B.r);
      }
    }
    const out = new Map<number, number[]>();
    for (let i = 0; i < land.length; i++) { const r = find(i); let l = out.get(r); if (!l) out.set(r, (l = [])); l.push(land[i]); }
    return [...out.values()];
  }

  byMoveId(id: string): Move | undefined { return this.byId.get(id); }
  /** (D9010) The parcels across a parcel's edges, each once, in the order they are met. */
  across(f: number): readonly number[] {
    let l = this.sides.get(f);
    if (!l) { const s = new Set<number>(); for (const { other } of edgesOf(this.arr, f)) s.add(other); this.sides.set(f, (l = [...s])); }
    return l;
  }
  private sides = new Map<number, readonly number[]>();
  /** (D9010) The parcels round a move's land. */
  round(m: Move): readonly number[] {
    let r = this.rounds.get(m.id);
    if (!r) {
      const own = new Set(m.faces), out = new Set<number>();
      for (const f of m.faces) for (const other of this.across(f)) if (!own.has(other)) out.add(other);
      this.rounds.set(m.id, (r = [...out]));
    }
    return r;
  }
  private rounds = new Map<string, number[]>();
  /** Whether a move's land lies beside any of these parcels. */
  beside(m: Move, land: ReadonlySet<number>): boolean {
    for (const f of m.faces) for (const other of this.across(f)) if (land.has(other)) return true;
    return false;
  }
  /** Who held a parcel just before a moment (whatever was recorded for that moment left out). */
  private ownerBefore(f: number, t: Instant): string {
    let a = this.engine.latest(this.spaceId, this.layerId, f, t);
    for (let guard = 0; a && guard < 16 && compare(a.t, t) === 0; guard++) a = this.engine.latest(this.spaceId, this.layerId, f, t, a);
    return valueKey(a?.value ?? null);
  }
  /**
   * (D9015) Whether two moves of one moment, side by side, take one owner's land, or nobody's: somewhere along the border
   * between them both its sides were the same one's before. Else that was a border between two countries already, and
   * each of the two can fall by itself.
   */
  oneLand(m: Move, o: Move): boolean {
    const key = m.id < o.id ? `${m.id}+${o.id}` : `${o.id}+${m.id}`;
    let is = this.lands.get(key);
    if (is === undefined) {
      const theirs = new Set(o.faces);
      is = m.faces.some((f) => this.across(f).some((n) => theirs.has(n) && this.ownerBefore(f, m.a.t) === this.ownerBefore(n, o.a.t)));
      this.lands.set(key, is);
    }
    return is;
  }
  private lands = new Map<string, boolean>();
  /** All the moves of a change's land for one gainer, each piece its own (for an advancing front). */
  piecesOf(a: Assignment): readonly Move[] { return this.effect(a.effectId).pieces.get(valueKey(a.value)) ?? []; }

  /**
   * The move a parcel of a change under way belongs to. `split`: an advancing front (each piece its own move); else
   * all that the change gives the owner. A parcel the change does not take from another goes with the owner's first piece.
   */
  moveAt(a: Assignment, face: number, split: boolean): Move | undefined {
    const e = this.effect(a.effectId), vk = valueKey(a.value);
    if (!split || a.value === null) return e.whole.get(vk);
    const m = e.of.get(face);
    return m && valueKey(m.value) === vk ? m : e.pieces.get(vk)?.[0] ?? e.whole.get(vk);
  }

  /** The piece of a change's land a parcel lies in; none when the change does not take the parcel from another. */
  pieceAt(a: Assignment, face: number): Move | undefined {
    const m = this.effect(a.effectId).of.get(face);
    return m && valueKey(m.value) === valueKey(a.value) ? m : undefined;
  }

  /**
   * The parcels an owner holds by the record at a moment: those no move is taking (`under` says, by the clock named), and
   * those one is. And (D9004) those it held that a move under way is taking from it: land it still shows in part.
   */
  heldBy(owner: string, t: Instant, clock: string, under: (a: Assignment, face: number) => boolean): { sure: number[]; taking: number[]; losing: number[] } {
    const key = `${owner}|${t.day}|${t.ms}|${clock}`;
    let h = this.held.get(key);
    if (!h) {
      h = { sure: [], taking: [], losing: [] };
      for (const f of this.arr.leafFaces()) {
        const a = this.engine.latest(this.spaceId, this.layerId, f, t);
        if (a && a.value === owner) (under(a, f) ? h.taking : h.sure).push(f);
        else if (a && under(a, f) && this.engine.latest(this.spaceId, this.layerId, f, t, a)?.value === owner) h.losing.push(f);
      }
      if (this.held.size > 32) this.held.clear();
      this.held.set(key, h);
    }
    return h;
  }
}

// ---- easing, as the renderer eases a front (map-renderer.ts `ease`), and its way back

export function easeOf(kind: string | undefined, p: number): number {
  const x = Math.min(1, Math.max(0, p));
  if (kind === 'smooth') return x * x * (3 - 2 * x);
  if (kind === 'in') return x * x;
  if (kind === 'out') return 1 - (1 - x) * (1 - x);
  if (kind === 'setOff') return easeSetOff(x);
  if (kind === 'arrive') return easeArrive(x);
  return x;
}

function unease(kind: string | undefined, y: number): number {
  const v = Math.min(1, Math.max(0, y));
  if (kind === 'in') return Math.sqrt(v);
  if (kind === 'out') return 1 - Math.sqrt(1 - v);
  if (kind === 'setOff') return uneaseSetOff(v);
  if (kind === 'arrive') return uneaseArrive(v);
  if (kind !== 'smooth') return v;
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (mid * mid * (3 - 2 * mid) < v) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** The instant at which a change has come so far, by its clock's own answer or by trying (null: never in this picture). */
export function whenAt(clock: MoveClock, a: Assignment, raw: number): Instant | null {
  const own = clock.whenAt?.(a, raw);
  return own !== undefined ? own : whenFound(clock, a, raw);
}
/** The same, by trying. */
export function whenFound(clock: MoveClock, a: Assignment, raw: number): Instant | null {
  if (!(raw > 0)) return a.t;
  let span = 1;
  while (span < 4e6 && clock.progressAt(a, add(a.t, span)) < raw) span *= 2;
  if (clock.progressAt(a, add(a.t, span)) < raw) return null;
  let lo = 0, hi = span * 86_400_000;
  for (let i = 0; i < 40 && hi - lo > 1000; i++) { const mid = (lo + hi) / 2; if (clock.progressAt(a, addMs(a.t, mid)) < raw) lo = mid; else hi = mid; }
  return addMs(a.t, hi);
}

// ---- where a move starts

export interface MoveEnv {
  moves: Moves;
  clock: MoveClock;
  /** The field another move is drawn with; null: it has no front (a fade), or none can be made. `first` (D9024): as it goes without coming from land taken `sooner` on its own day. */
  fieldOf(m: Move, a: Assignment, spec: CompiledTransition, depth: number, first?: boolean): FrontField | null;
  /** (D9004) How many times its own time a move is known to take, waiting for another's front (front-layers.ts); absent: its own time. */
  heldOf?(moveId: string): number | undefined;
  /** (D9010) Whether a move may be found to take longer than its own time: the layers have asked. */
  asks?(moveId: string): boolean;
}

/**
 * What a way of starting says to the user (notes in place of glitches; shown from step 4 on): it waits at the border
 * for the front beside it; it could not wait (that front comes too late for its own time) and sets off by itself; it
 * starts from the coast, having no border with its owner's land. (D9010) It holds: a part of it waits behind another
 * front, the rest goes on its own date, as one line.
 */
export type MoveNote = 'waits' | 'held' | 'coast' | 'waits long' | 'last land' | 'holds';

export { stretchFor };

/** (D9010) A front comes at a border when its way there runs so far toward it (1: head-on; 0: it passes along it). */
const HEAD_ON = 0.45;

/** Another move under way when this one sets off, on a parcel beside it or of its own. */
interface Lean { a: Assignment; spec: CompiledTransition; move: Move; raw0: number; level0: number; /** Times its own time it takes (D9004). */ k: number; /** (D9024) Land taken `sooner` on the same day. */ sooner: boolean; field: () => FrontField | null; /** (D9024) As it goes before any of its day comes from land taken sooner. */ first: () => FrontField | null }

/**
 * (D9024) Whether one change of a day is held at once by the history while the other takes its time, and is over sooner
 * where the picture's clock lets it move too (a film, Play). On the date the longer one comes from its land as well.
 */
export const sooner = (clock: MoveClock, one: Assignment, longer: Assignment): boolean => !takesTime(one) && takesTime(longer) && clock.lengthOf(one) < clock.lengthOf(longer);
const takesTime = (a: Assignment): boolean => !!a.transition && compare(a.end, a.t) > 0;

/** Whether a change moves with a front that a field can tell the place of. */
const fronted = (s: CompiledTransition): boolean => s.style === 'border' || s.style === 'advance' || s.style === 'dissolve';

/**
 * The moves that go as one front with a move: touching moves of the same moment and owner, new work, advancing
 * fronts eased alike that take the same time and look alike (`alike` names a change's look). In the order of their names.
 */
export function partyOf(env: MoveEnv, move: Move, a: Assignment, spec: CompiledTransition, alike: (a: Assignment) => string): Move[] {
  const { moves, clock } = env;
  if (move.piece < 0 || move.value === null) return [move];
  const key = clock.lengthKey(a), look = alike(a), alone = moves.engine.goesAlone(a.effectId);
  const party = new Map<string, Move>([[move.id, move]]), queue = [move];
  for (let q = 0; q < queue.length && party.size < 64; q++) {
    const m = queue[q], own = new Set(m.faces);
    for (const f of m.faces) for (const other of moves.across(f)) {
      if (own.has(other)) continue;
      const an = moves.engine.latest(moves.spaceId, moves.layerId, other, a.t);
      if (!an || an.effectId === m.effectId || an.value !== move.value || compare(an.t, a.t) !== 0) continue;
      const mo = moves.pieceAt(an, other);
      if (!mo || party.has(mo.id)) continue;
      const sp = clock.specOf(an);
      if (!sp || sp.style !== 'border' || !inTurn(sp.inTurn) || sp.easing !== spec.easing || !!sp.shot !== !!spec.shot || clock.lengthKey(an) !== key || alike(an) !== look || moves.engine.goesAlone(an.effectId) !== alone) continue;
      party.set(mo.id, mo);
      queue.push(mo);
    }
  }
  const all = [...party.values()].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return env.heldOf && all.length > 1 && !alone ? byLands(env, all, move, a) : all;
}

/**
 * (D9015) Moves that touch and take the same time, on the lands of several countries: those on the land of one of them
 * go by themselves when a longer move of the same day takes the rest of that land (they may have to wait for it, the
 * others not). The ones that go with `move`.
 */
function byLands(env: MoveEnv, party: Move[], move: Move, a: Assignment): Move[] {
  const { moves, clock } = env, { engine, spaceId, layerId } = moves;
  /** The moves reached from one of them over those that `may` go together. */
  const from = (m: Move, may: (x: Move, y: Move) => boolean): Set<Move> => {
    const got = new Set([m]);
    for (const x of got) for (const y of party) if (!got.has(y) && moves.beside(x, new Set(y.faces)) && may(x, y)) got.add(y);
    return got;
  };
  const land = new Map<Move, Set<Move>>();
  for (const m of party) if (!land.has(m)) { const its = from(m, (x, y) => moves.oneLand(x, y)); for (const x of its) land.set(x, its); }
  const lands = new Set(land.values());
  if (lands.size < 2) return party;
  const inIt = new Set(party.flatMap((m) => m.faces)), own = clock.lengthOf(a);
  const tied = new Set([...lands].filter((its) => [...its].some((m) => moves.round(m).some((f) => {
    if (inIt.has(f)) return false;
    const an = engine.latest(spaceId, layerId, f, a.t);
    if (!an || an.value !== move.value || compare(an.t, a.t) !== 0) return false;
    const sp = clock.specOf(an), mo = moves.pieceAt(an, f);
    return !!mo && !!sp && (sp.style === 'border' || sp.style === 'advance') && inTurn(sp.inTurn) && clock.lengthOf(an) > own && moves.oneLand(m, mo);
  }))));
  if (!tied.size) return party;
  const mine = land.get(move)!;
  const goes = tied.has(mine) ? mine : from(move, (x, y) => !tied.has(land.get(x)!) && !tied.has(land.get(y)!));
  return party.filter((m) => goes.has(m));
}

/** (D9010) Whether a move whose front starts so may take longer than its own time: it waits somewhere past the share of it that leaves time to go. */
export const mayTakeLonger = (way: { source: FrontSource; stretch?: number }): boolean => (way.source.kind === 'line' ? Array.prototype.some.call(way.source.waits, (w: number) => w > LATEST_WAIT) : (way.stretch ?? 1) > 1);

/** (D9010) The moves a change is drawn as: a front from the border in each connected part, anything else (an expansion, a fade) as one whole. */
export function partsOf(env: MoveEnv, a: Assignment): readonly Move[] {
  const sp = env.clock.specOf(a), m = sp?.style === 'border' && inTurn(sp.inTurn) ? null : env.moves.moveAt(a, -1, false);
  return m ? [m] : env.moves.piecesOf(a);
}

/**
 * (D9010) Of the moves for one owner at one moment (that of `a`): how many of them lie between each and land the owner
 * holds for certain then (0: it has a border with such land). The nearer one goes first, whichever was recorded first.
 */
export function ranksOf(env: MoveEnv, a: Assignment): Map<string, number> {
  const { moves, clock } = env, { engine, spaceId, layerId } = moves, t = a.t, shown = clock.setsOff?.(a) ?? t;
  const own = new Map<number, Move>();
  /** (Whether a change is on its way on a parcel at that moment.) */
  const moving = (an: Assignment, f: number): boolean => {
    const sp = clock.specOf(an);
    if (!sp || valueKey(engine.latest(spaceId, layerId, f, t, an)?.value ?? null) === valueKey(an.value)) return false;
    const m = moves.moveAt(an, f, sp.style === 'border' && inTurn(sp.inTurn));
    return !!m && clock.progressAt(an, shown) / (env.heldOf?.(m.id) ?? 1) < 1;
  };
  const all = engine.recordedWith(layerId, a);
  for (const x of all.length ? all : [a]) if (clock.specOf(x)) for (const m of partsOf(env, x)) for (const f of m.faces) if (!own.has(f)) own.set(f, m);
  const next = new Map<Move, Set<Move>>(), out = new Map<string, number>();
  let edge: Move[] = [];
  for (const m of new Set(own.values())) {
    const by = new Set<Move>();
    let settled = false;
    for (const f of m.faces) for (const other of moves.across(f)) {
      const o = own.get(other);
      if (o) { if (o !== m) by.add(o); continue; }
      if (settled) continue;
      const an = engine.latest(spaceId, layerId, other, t);
      settled = !!an && an.value === a.value && !moving(an, other);
    }
    next.set(m, by);
    if (settled) { out.set(m.id, 0); edge.push(m); }
  }
  for (let r = 1; edge.length; r++) {
    const more: Move[] = [];
    for (const m of edge) for (const o of next.get(m)!) if (!out.has(o.id)) { out.set(o.id, r); more.push(o); }
    edge = more;
  }
  return out;
}

/**
 * The land of some moves that go as one front, and the ways its front can start, the first that gives a field
 * being the one (`front-field.ts` gives none when a way has no place to start from). `spec`: how they move as drawn.
 * (D9024) `waitsFor`: the moves whose fronts it waits for. `first`: without coming from land taken `sooner` on its own
 * day: all of a day's moves are asked so who waits for whom, always the farther for the nearer one, so that none is found
 * waiting for itself; then a longer one that none of them waits for comes from the sooner ones' land too.
 */
export function movesFront(env: MoveEnv, party: Move[], spec: CompiledTransition, depth: number, first = false): { rings: Rings; ways: () => Generator<{ source: FrontSource; note?: MoveNote; stretch?: number; waitsFor?: string[] }> } | null {
  const { moves, clock } = env, { arr, engine, spaceId, layerId } = moves;
  const faces = party.length === 1 ? party[0].faces : party.flatMap((m) => m.faces).sort((x, y) => x - y);
  if (!faces.length) return null;
  const rings: Rings = [];
  for (const f of faces) for (const r of arr.faceRingsLonLat(f)) if (r.length >= 3) rings.push(bowed(r));
  if (!rings.length) return null;
  // (The earliest of them in the record's order: the one whose word on what lies before it counts.)
  const a = party.map((m) => m.a).reduce((x, y) => (orderCmp(y, x) < 0 ? y : x));
  // (`shown`, D9030: the date shown as it sets off: a later one where it waited for an event's own time to be over. What has arrived by then is held.)
  const owner = a.value, t0 = a.t, shown = clock.setsOff?.(a) ?? t0;
  const kind = spec.style === 'advance' ? 'advance' : spec.style === 'dissolve' ? 'scatter' : 'border';
  if (kind === 'scatter') return { rings, ways: function* () { yield { source: { kind: 'scatter' } }; } };
  if (kind === 'advance') {
    const pts = (spec.origins && spec.origins.length > 1 ? spec.origins : spec.origin ? [spec.origin] : []).map(lonLatOf);
    return { rings, ways: function* () { yield { source: pts.length ? { kind: 'points', points: pts } : { kind: 'heart' } }; } };
  }
  const inMove = new Set(faces);
  const latest = (f: number, before?: Assignment) => engine.latest(spaceId, layerId, f, t0, before);
  /** A change under way on a parcel when the move sets off (it moves in this picture, is not over, and changes the parcel's owner). */
  const leans = new Map<string, Lean | null>();
  const leanOf = (an: Assignment, face: number): Lean | null => {
    const sp = clock.specOf(an);
    if (!sp) return null;
    const own = clock.progressAt(an, shown);
    // (A move that waits long for another's front is under way past its own time: D9004.)
    if (!(own < 1) && !env.heldOf) return null;
    const m = moves.moveAt(an, face, sp.style === 'border' && inTurn(sp.inTurn));
    if (!m) return null;
    const k = env.heldOf?.(m.id) ?? 1, p = k === 1 ? own : own / k;
    if (!(p < 1)) return null;
    if (valueKey(latest(face, an)?.value ?? null) === valueKey(an.value)) return null;
    let l = leans.get(m.id);
    if (l === undefined) {
      const raw0 = Math.max(0, p), today = !!env.heldOf && compare(an.t, t0) === 0;
      const its = !first && today && an.value === owner && sooner(clock, an, a);
      const ask = (alone: boolean): FrontField | null => (fronted(sp) && depth < 6 ? env.fieldOf(m, an, sp, depth + 1, alone) : null);
      let field: FrontField | null | undefined;
      l = { a: an, spec: sp, move: m, raw0, level0: easeOf(sp.easing, raw0), k, sooner: its, field: () => (field === undefined ? (field = ask(today && !its)) : field), first: () => ask(true) };
      leans.set(m.id, l);
    }
    return l;
  };
  /** Whether a move under way had reached a place when this one sets off. */
  const reached = (l: Lean, p: [number, number]): boolean => {
    if (!(l.raw0 > 0)) return false;
    const f = l.field();
    return !!f && levelAt(f, p[0], p[1]) <= l.level0;
  };
  /** An edge as short pieces (a long border bows, see front-source.ts `between`). */
  const piecesOf = (from: [number, number], to: [number, number]): Array<[[number, number], [number, number]]> => {
    const out: Array<[[number, number], [number, number]]> = [];
    let p = from;
    for (const q of between(from, to)) { out.push([p, q]); p = q; }
    out.push([p, to]);
    return out;
  };
  const midOf = (p: [number, number], q: [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

  if (owner === null) {
    // Given up to nobody: let go from the outer edges, toward the land its old owners keep (as before, read from the record).
    return {
      rings, ways: function* () {
        const old = new Set<string>();
        for (const f of faces) { const was = latest(f, latest(f) ?? undefined)?.value; if (was) old.add(was); }
        const outer: number[] = [];
        for (const f of faces) for (const e of edgesOf(arr, f)) {
          if (inMove.has(e.other)) continue;
          const an = latest(e.other);
          const v = an ? (leanOf(an, e.other) ? latest(e.other, an)?.value ?? null : an.value) : null;
          if (v && old.has(v)) continue;
          for (const [p, q] of piecesOf(e.from, e.to)) outer.push(p[0], p[1], q[0], q[1]);
        }
        if (outer.length) yield { source: { kind: 'lines', lonlat: outer } };
        yield { source: { kind: 'heart' } };
      },
    };
  }

  return {
    rings, ways: function* () {
      // What lies across each edge when the move sets off.
      // (D9012) One of the border shifts generated for a change (D195): all of the line goes from the border of one step to that of the next in the step's time.
      // (D9020) So it does in a step of a run drawn by hand, up to the land its loser keeps and the next step's, where that takes the land more evenly.
      const shifts = !!env.heldOf && engine.oneOfShifts(a.effectId), ahead = new Set<number>();
      let run = false;
      const fronted = (x: Assignment | null): Assignment | null => (x && clock.specOf(x)?.style === 'border' ? x : null); // (one that fades in has no line to go on from)
      if (env.heldOf && !shifts && clock.flows) for (const m of party) {
        const next = fronted(engine.stepAfter(spaceId, layerId, m.a)), prev = fronted(engine.stepBefore(spaceId, layerId, m.a));
        if (next && clock.flows(m.a, next)) { run = true; for (const f of engine.landOf(spaceId, layerId, next)) ahead.add(f); }
        else if (prev && clock.flows(prev, m.a)) run = true;
      }
      const until: number[] | null = shifts || run ? [] : null;
      const sure: number[] = [], leaning: Array<{ p: [number, number]; q: [number, number]; left: boolean; lean: Lean }> = [], coast: Array<[[number, number], [number, number]]> = [];
      const across = new Map<number, { kind: 'held' } | { kind: 'taking' | 'losing' | 'after'; lean: Lean } | null>();
      const opening: typeof leaning = [], after = new Set<Lean>(); // (D9024: the border with land taken sooner on the same day; the moves of the day that go after this one)
      // Two moves of one moment never lean on each other: the one nearer to land held for certain goes first (D9010), of
      // two alike the one that comes first in the record's order.
      let ranks: Map<string, number> | undefined;
      const goesFirst = (l: Lean): boolean => {
        if (compare(l.a.t, t0) !== 0 || !env.heldOf) return orderCmp(l.a, a) < 0;
        const first = clock.setsOff ? compare(clock.setsOff(l.a) ?? t0, shown) : 0;
        if (first) return first < 0;
        ranks ??= ranksOf(env, a);
        const there = ranks.get(l.move.id) ?? Infinity, here = Math.min(...party.map((m) => ranks!.get(m.id) ?? Infinity));
        return there === here ? orderCmp(l.a, a) < 0 : there < here;
      };
      const acrossOf = (other: number) => {
        let x = across.get(other);
        if (x !== undefined) return x;
        let an = latest(other);
        // (D9004) Land its owner is already taking is not taken again: a later record of it for the same owner counts
        // for nothing there, and the move under it is the one that is under way.
        for (let guard = 0; env.heldOf && an && guard < 8; guard++) {
          const prior = latest(other, an);
          if (!prior || valueKey(prior.value) !== valueKey(an.value) || !leanOf(prior, other)) break;
          an = prior;
        }
        x = null;
        if (an && an.value === owner) {
          const l = leanOf(an, other);
          x = !l ? { kind: 'held' } : goesFirst(l) ? { kind: 'taking', lean: l } : !first && env.heldOf && compare(l.a.t, t0) === 0 ? { kind: 'after', lean: l } : null;
        } else if (an) {
          const l = leanOf(an, other);
          // (D9004: a change of the same moment that `an` overrules there never held the land.)
          let was = l ? latest(other, an) : null;
          for (let guard = 0; env.heldOf && was && guard < 8 && compare(was.t, an.t) === 0 && valueKey(was.value) !== valueKey(an.value); guard++) was = latest(other, was);
          if (l && was?.value === owner) x = { kind: 'losing', lean: l };
        }
        across.set(other, x);
        return x;
      };
      for (const f of faces) for (const e of edgesOf(arr, f)) {
        if (inMove.has(e.other)) continue;
        const x = acrossOf(e.other), rests = until && (!x || x.kind === 'after') && (ahead.has(e.other) || latest(e.other)?.value === latest(f, latest(f) ?? undefined)?.value);
        for (const [p, q] of piecesOf(e.from, e.to)) {
          coast.push([p, q]);
          if (rests) until!.push(p[0], p[1], q[0], q[1]);
          if (!x) continue;
          if (x.kind !== 'held' && x.lean.sooner) opening.push({ p, q, left: e.left, lean: x.lean });
          if (x.kind === 'after') { after.add(x.lean); continue; }
          if (x.kind === 'held' || (x.kind === 'losing' && !reached(x.lean, midOf(p, q)))) sure.push(p[0], p[1], q[0], q[1]);
          else if (x.kind === 'taking') { if (reached(x.lean, midOf(p, q))) sure.push(p[0], p[1], q[0], q[1]); else leaning.push({ p, q, left: e.left, lean: x.lean }); }
        }
      }
      // Land of its own its owner still stands on: an advance against it, under way, had not got there.
      const stood: Lean[] = [];
      for (const f of faces) {
        const mine = latest(f), prior = mine ? latest(f, mine) : null;
        if (!prior || prior.value === owner || latest(f, prior)?.value !== owner) continue;
        const l = leanOf(prior, f);
        if (l && !stood.includes(l) && (!(l.raw0 > 0) || l.field())) stood.push(l);
      }
      // (By how much, told between that front's cells, so that this move sets off from its line: D9013.)
      const held = stood.length ? (lon: number, lat: number): boolean | number => {
        let best: boolean | number = false;
        for (const l of stood) {
          if (!(l.raw0 > 0)) { if (insideOf(l, lon, lat)) return true; continue; }
          const f = l.field()!;
          if (insideAt(f, lon, lat)) { const by = betweenAt(f, lon, lat) - l.level0; if (best === false || by > (best as number)) best = by; }
        }
        return best;
      } : undefined;
      /** (An advance that has not moved yet has reached nothing: all of its land that is this move's too.) */
      const insideOf = (l: Lean, lon: number, lat: number): boolean => { const f = l.field(); return f ? insideAt(f, lon, lat) : true; };
      // (D9010) One connected line behind fronts still on their way that come at this border: land falls there only
      // when the land before it has fallen. (Where another front passes along the border each keeps its own pace.)
      // (D9015) Behind another country's land that is taken on the same day only as long as that fits in its own time;
      // (D9017) so behind any, when the change is told to go on its own date.
      const own = env.heldOf ? leaning.filter(({ lean }) => !engine.goesAlone(a.effectId) && (compare(lean.a.t, t0) !== 0 || party.some((m) => moves.oneLand(m, lean.move)))) : leaning;
      // (D9024) Land taken sooner on the same day is held from when its front has been there, and this move comes from there
      // too, or, with no border of its own, from there: as on the date, where it is held at once. (Not when one of the day
      // waits for this one, which would then come from another side.)
      const opens = opening.length > 0 && !until && [...after].every((l) => !l.first()?.waitsFor?.some((id) => party.some((m) => m.id === id))), border = !!held || sure.length > 0;
      if (opens && !border) for (const x of opening) if (after.has(x.lean)) leaning.push(x);
      const behind = opens && border ? leaning.filter((x) => !x.lean.sooner) : leaning;
      const line = env.heldOf ? holding(behind, own.length < behind.length) : null;
      if (line) yield line;
      const rest = env.heldOf && own.length && own.length < behind.length ? holding(own, false) : null;
      if (rest) yield rest;
      if (opens && border) { const o = waitsAt(opening); yield { source: { kind: 'seeds', lonlat: [...sure, ...o.lonlat], times: [...new Array<number>(sure.length / 2).fill(0), ...o.waits.map((w) => easeOf(spec.easing, w))], held } }; }
      // 1. The border with land held for certain, and land still stood on.
      if (held || sure.length) yield { source: { kind: 'seeds', lonlat: sure, held, ...(until?.length ? { until, ...(run ? { ifEven: true } : {}) } : {}) } };
      // 2. The border with land the owner is still taking: each place when the front there arrives.
      if (leaning.length) {
        // The move's own time (0 to 1; past 1: after its own end) at which the other's front is at each of its levels, in twelfths.
        const rawsOf = (l: Lean): number[] => {
          const raws: number[] = [];
          for (let k = 0; k <= 12; k++) {
            const lv = k / 12;
            if (lv <= l.level0) { raws.push(0); continue; }
            const theirs = (clock.full ?? clock).at?.(l.a), mine = (clock.full ?? clock).at?.(a);
            if (theirs && mine) { raws.push(Math.max(0, (theirs.from + unease(l.spec.easing, lv) * l.k * theirs.len - mine.from) / mine.len)); continue; }
            const when = whenAt(clock, l.a, unease(l.spec.easing, lv) * l.k);
            raws.push(when ? Math.max(0, clock.progressAt(a, when)) : Infinity);
          }
          return raws;
        };
        const at = (table: number[], lv: number): number => { const x = Math.max(0, Math.min(1, lv)) * 12, i = Math.min(11, Math.floor(x)); return table[i] + (table[i + 1] - table[i]) * (x - i); };
        const raws = new Map<Lean, number[]>();
        for (const { lean } of leaning) if (!raws.has(lean)) raws.set(lean, rawsOf(lean));
        /** The seeds when the move takes `k` times its own time: each place of the border at the move's level when the front there arrives. */
        const seeds = (k: number, its = leaning) => {
          const tables = new Map<Lean, number[]>();
          for (const [l, rs] of raws) tables.set(l, rs.map((raw) => (raw / k >= 1 ? 2 : easeOf(spec.easing, raw / k))));
          const lonlat: number[] = [], times: number[] = [];
          let first = Infinity;
          for (const { p, q, lean } of its) {
            const table = tables.get(lean)!, f = lean.field();
            const tp = at(table, f ? Math.min(1, levelAt(f, p[0], p[1])) : 1), tq = at(table, f ? Math.min(1, levelAt(f, q[0], q[1])) : 1);
            lonlat.push(p[0], p[1], q[0], q[1]); times.push(tp, tq);
            first = Math.min(first, tp, tq);
          }
          return { lonlat, times, first };
        };
        const inTime = seeds(1);
        // In its own time, when the front it waits for leaves it a quarter of that to go.
        if (inTime.first <= LATEST_WAIT) yield { source: { kind: 'seeds', lonlat: inTime.lonlat, times: inTime.times }, note: 'waits', waitsFor: namesOf(leaning) };
        else if (env.heldOf && own.length && own.every(({ lean }) => lengthKept(clock, lean.a) || lean.k > 1 || (!!clock.full && compare(lean.a.t, t0) < 0))) {
          // (D9004) Else, behind a length that is kept (or a move that itself waits so), it waits all the same and takes
          // longer. (Behind a move of its own day it still sets off by itself, below: front-layers.ts finds the moves
          // that wait long from the kept lengths alone.)
          let first = Infinity;
          for (const { p, q, lean } of own) {
            const rs = raws.get(lean)!, f = lean.field();
            for (const e of [p, q]) { const v = at(rs, f ? Math.min(1, levelAt(f, e[0], e[1])) : 1); if (Number.isFinite(v) && v < first) first = v; }
          }
          if (Number.isFinite(first) && first < 1e4) {
            const k = Math.max(1, stretchFor(first)), long = seeds(k, own);
            if (long.first < 1) yield { source: { kind: 'seeds', lonlat: long.lonlat, times: long.times }, note: 'waits long', stretch: k, waitsFor: namesOf(own) };
          }
        }
      }
      // 3. No border with its owner's land: from the stretch of its coast nearest to that land.
      const land = moves.heldBy(owner, t0, shown === t0 ? clock.key : `${clock.key}|${shown.day}.${shown.ms}`, (an, f) => !!leanOf(an, f));
      const holds = land.sure.some((f) => !inMove.has(f));
      let theirs = (holds ? land.sure : land.taking).filter((f) => !inMove.has(f));
      // (D9023) What it is given at this very moment is no land to come from.
      const given = !!env.heldOf && !holds && theirs.every((f) => compare(latest(f)!.t, t0) === 0), others = theirs;
      if (given) theirs = [];
      // (D9004) A country that gains land while a move takes all it has: from the coast nearest to the land it still shows.
      const last = !theirs.length && !!env.heldOf && land.losing.some((f) => !inMove.has(f));
      if (last) theirs = land.losing.filter((f) => !inMove.has(f));
      // (D9023) A country that holds nothing, given several pieces at once: the largest from its middle, the others from their coast nearest to that one.
      else if (given && others.length) { const main = moves.largest([...faces, ...others]); if (leaning.length) theirs = others; else if (!main.some((f) => inMove.has(f))) theirs = main; }
      if (theirs.length && coast.length) {
        // (How far each piece of coast is: every piece of a short coast, every few of a long one and those beside them alike.)
        const cstep = Math.max(1, Math.floor(coast.length / 1500));
        let x = 0, y = 0, z = 0;
        for (let i = 0; i < coast.length; i += cstep) { const v = dirOf(midOf(coast[i][0], coast[i][1])); x += v[0]; y += v[1]; z += v[2]; }
        const len = Math.hypot(x, y, z) || 1, mid: Vec3 = [x / len, y / len, z / len];
        let reach = 0;
        for (let i = 0; i < coast.length; i += cstep) reach = Math.max(reach, (angle(mid, dirOf(coast[i][0])) * 180) / Math.PI);
        // (D9013) As the map shows it, in degrees at the coast's own latitude: on the sphere, of two places straight across
        // the sea the one nearer to the pole is the nearer, and the front would come ashore there first.
        const lon0 = (Math.atan2(mid[1], mid[0]) * 180) / Math.PI, k = Math.max(0.05, Math.hypot(mid[0], mid[1])), flat = (p: readonly [number, number]): [number, number] => [((((p[0] - lon0) % 360) + 540) % 360 - 180) * k, p[1]];
        const outline: number[] = [];
        let points = 0;
        const rings = theirs.flatMap((f) => arr.faceRingsLonLat(f).map((r) => bowed(r)));
        for (const r of rings) points += r.length;
        const step = Math.max(1, Math.floor(points / 3000));
        for (const r of rings) for (let i = 0; i < r.length; i += step) { const a = flat(r[i]), b = flat(r[(i + step) % r.length] ?? r[0]); if (Math.abs(b[0] - a[0]) < 180 * k) outline.push(a[0], a[1], b[0], b[1]); }
        const far = (p: readonly [number, number]): number => {
          const [px, py] = flat(p);
          let best = Infinity;
          for (let q = 0; q < outline.length; q += 4) {
            const ax = outline[q], ay = outline[q + 1], dx = outline[q + 2] - ax, dy = outline[q + 3] - ay, l2 = dx * dx + dy * dy, t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
            const u = px - ax - t * dx, w = py - ay - t * dy, d = u * u + w * w;
            if (d < best) best = d;
          }
          return Math.sqrt(best);
        };
        const dist = new Float64Array(coast.length);
        let nearest = Infinity;
        for (let i = 0; i < coast.length; i += cstep) { const d = far(midOf(coast[i][0], coast[i][1])); for (let j = i; j < Math.min(coast.length, i + cstep); j++) dist[j] = d; if (d < nearest) nearest = d; }
        const stretch = nearest + Math.max(0.08 * 2 * reach, 0.006), lines: number[] = [], late: number[] = [];
        // Each place as much later as the crossing to it is longer: one front with the sea's, not one that bulges round every corner.
        for (let i = 0; i < coast.length; i++) if (dist[i] <= stretch) {
          const [p, q] = coast[i];
          const n = cstep > 1 ? 1 : Math.max(1, Math.min(60, Math.ceil((40 * angle(dirOf(p), dirOf(q)) * 180) / Math.PI / Math.max(reach, 1e-6))));
          const more = (e: readonly [number, number]): number => Math.max(0, (cstep > 1 ? dist[i] : far(e)) - nearest);
          let x: [number, number] = p, w = more(p);
          for (let j = 1; j <= n; j++) {
            const y: [number, number] = j === n ? q : [p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n], v = more(y);
            lines.push(x[0], x[1], y[0], y[1]); late.push(w, v); x = y; w = v;
          }
        }
        if (lines.length) yield { source: { kind: 'seeds', lonlat: lines, late }, note: last ? 'last land' : leaning.length ? 'held' : 'coast' };
      }
      // 4. A country that holds no land: from the middle.
      yield { source: { kind: 'heart' } };

      function namesOf(its: typeof leaning): string[] { return [...new Set(its.map((x) => x.lean.move.id))]; }
      function frontOf(l: Lean): FrontField | null { return l.spec.style === 'dissolve' ? null : l.field(); }
      /** When the fronts these borders lean on have been at each place of them, in this move's own time (0: as it sets off; past 1: after its end). */
      function waitsAt(its: typeof leaning): { lonlat: number[]; waits: number[] } {
        // When another's front has come so far (its own time, in 24ths), in this move's own time.
        const tables = new Map<Lean, number[]>();
        const waitOf = (l: Lean, level: number): number => {
          let tb = tables.get(l);
          if (!tb) {
            tb = [];
            const theirs = (clock.full ?? clock).at?.(l.a), mine = (clock.full ?? clock).at?.(a);
            for (let i = 0; i <= 24; i++) {
              const raw = (i / 24) * l.k;
              if (theirs && mine) { tb.push(Math.max(0, (theirs.from + raw * theirs.len - mine.from) / mine.len)); continue; }
              const when = whenAt(clock, l.a, raw);
              tb.push(when ? Math.max(0, clock.progressAt(a, when)) : 1e4);
            }
            tables.set(l, tb);
          }
          const x = unease(l.spec.easing, level) * 24, i = Math.min(23, Math.floor(x));
          return tb[i] + (tb[i + 1] - tb[i]) * (x - i);
        };
        const lonlat: number[] = [], waits: number[] = [];
        for (const { p, q, lean } of its) {
          const f = frontOf(lean);
          // (As closely as that front is known: it may arrive late at one place of a straight border, early at another.)
          const n = f ? Math.max(1, Math.min(240, Math.ceil(Math.hypot((q[0] - p[0]) * Math.cos((p[1] * Math.PI) / 180), q[1] - p[1]) / (1.5 * f.dlat)))) : 1;
          const at = (i: number): [number, number] => [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n];
          // (When its line gets there, and a quarter of a cell further; by its cells alone it would be up to a cell and a half, a dark stroke along the old border: D9013.)
          const wait = (x: [number, number]) => waitOf(lean, f ? Math.min(latestAt(f, x[0], x[1]), betweenAt(f, x[0], x[1]) + (0.25 * f.dlat) / f.travel) : 1);
          for (let i = 0, x = p, w = wait(p); i < n; i++) { const y = i + 1 === n ? q : at(i + 1), wy = wait(y); lonlat.push(x[0], x[1], y[0], y[1]); waits.push(w, wy); x = y; w = wy; }
        }
        return { lonlat, waits };
      }
      /** (`inTime`: only when it need not take longer than its own time.) */
      function holding(leans: typeof leaning, inTime: boolean): { source: FrontSource; note: MoveNote; waitsFor: string[] } | null {
        const comes: typeof leaning = [];
        for (const l of new Set(leans.map((x) => x.lean))) {
          const f = frontOf(l), its = f ? leans.filter((x) => x.lean === l) : [];
          if (!f) continue;
          const way = comesAt(f, its.flatMap(({ p, q }) => [p[0], p[1], q[0], q[1]]), its.map((x) => (x.left ? 1 : -1)));
          its.forEach((x, i) => { if (way[i] >= HEAD_ON) comes.push(x); });
        }
        if (!comes.length) return null;
        // (With no border of its own to set off from, all of the border it leans on counts.)
        const before = held || sure.length ? comes : leans, o = waitsAt(before);
        const lonlat = [...sure, ...o.lonlat], waits = [...new Array<number>(sure.length / 2).fill(0), ...o.waits];
        // (Longer than its own time only when the layers ask, who then draw it at that pace: front-layers.ts.)
        const known = party.map((m) => env.heldOf!(m.id)).find((k) => k !== undefined), may = party.some((m) => env.asks?.(m.id));
        return {
          source: { kind: 'line', lonlat, waits, held, ease: (x) => easeOf(spec.easing, x), unease: (y) => unease(spec.easing, y), ...(inTime ? { longest: 1 } : known ? { stretch: known } : may ? {} : { longest: 1 }) },
          note: before.length === leaning.length && !sure.length && !held ? 'waits' : 'holds', waitsFor: namesOf(before),
        };
      }
    },
  };
}
