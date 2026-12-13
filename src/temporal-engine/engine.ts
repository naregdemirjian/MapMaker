// The temporal engine: compiles events and their effects into per-property timelines and answers
// "what is the world like at time t". Events are the authoritative record; everything here is a
// disposable cache rebuilt from them whenever the world's revision changes.
import { type Instant, compare, NEG_INF, fromStore, lerp, diffMs } from '../core-time/index.ts';
import type { World } from '../world-model/world.ts';
import { BASE_EVENT_ID, type EffectRow, type EventRow } from '../world-model/schema.ts';
import { type Vec3, angle, e7ToVec, lonLatToVec } from '../geo-kernel/vec.ts';
import type { Arrangement } from '../geo-kernel/arrangement.ts';

export type TransitionStyle = 'instant' | 'advance' | 'fade';
export interface TransitionSpec { style: TransitionStyle; origin?: [number, number]; easing?: 'linear' | 'smooth' }
export interface Resolution { set: Array<[number[], string | null]> }
export interface AnnexIntent { op: 'annex'; from: string; to: string }

export interface CompiledTransition { style: TransitionStyle; origin: Vec3 | null; maxDist: number; easing: 'linear' | 'smooth' }

/** One assignment of a value to a parcel (or an ancestor parcel) of a partition layer. */
export interface Assignment {
  t: Instant;
  end: Instant;
  value: string | null;
  effectId: string;
  eventId: string;
  precedence: number;
  eventSeq: number;
  ordinal: number;
  entry: number;
  face: number;
  transition: CompiledTransition | null;
}

export interface FaceState {
  value: string | null;
  assignment: Assignment | null;
  /** Present while the face is changing hands: the previous value and the progress of the change. */
  transition?: { from: string | null; progress: number; spec: CompiledTransition; prior: Assignment | null };
}

/**
 * How a star can be held on a star map. Every star has at most one of each at any moment:
 * its owner; a power occupying it (the owner stays the owner); a rival that disputes it;
 * and a power in whose sphere of influence it lies (which needs no owner).
 */
export type ClaimSlot = 'owner' | 'occupier' | 'rival' | 'sphere';
export const CLAIM_SLOTS: ClaimSlot[] = ['owner', 'occupier', 'rival', 'sphere'];
/** What a claim effect stores: lists of stars, the slot they change and the power put there (null clears it). */
export interface ClaimResolution {
  stars: Array<[string[], ClaimSlot, string | null]>;
  /** Changes of reach on this date: a power and its new reach in light-years (null: back to what its settings say). */
  reach?: Array<[string, number | null]>;
}

/** One dated claim on one star. Ordered among claims exactly as assignments are among parcels. */
export interface Claim {
  t: Instant;
  value: string | null;
  effectId: string;
  eventId: string;
  precedence: number;
  eventSeq: number;
  ordinal: number;
  entry: number;
  star: string;
  slot: ClaimSlot;
}

/** Who holds a star at one moment (see ClaimSlot). An occupier or rival only counts while the star has an owner. */
export interface StarClaim { owner: string | null; occupier: string | null; rival: string | null; sphere: string | null }
export const NO_CLAIM: StarClaim = Object.freeze({ owner: null, occupier: null, rival: null, sphere: null });

export type ConflictKind = 'simultaneous' | 'overlap' | 'stale' | 'broken';
export interface Conflict { kind: ConflictKind; effectId: string; eventId: string; otherEventId?: string; message: string }

type Ordered = Pick<Assignment, 't' | 'precedence' | 'eventSeq' | 'ordinal' | 'entry'>;

/** Order of assignments: time, then precedence, then event creation order, effect order, entry order. Later wins. */
export function orderCmp(a: Ordered, b: Ordered): number {
  return compare(a.t, b.t) || a.precedence - b.precedence || a.eventSeq - b.eventSeq || a.ordinal - b.ordinal || a.entry - b.entry;
}

export function eventStart(e: EventRow): Instant {
  return e.id === BASE_EVENT_ID ? NEG_INF : fromStore(e.start_day, e.start_ms);
}
export function eventEnd(e: EventRow): Instant | null {
  return e.end_day === null || e.end_ms === null ? null : fromStore(e.end_day, e.end_ms);
}
export function effectTime(ef: EffectRow, ev: EventRow): Instant {
  if (ev.id === BASE_EVENT_ID) return NEG_INF;
  return ef.at_day !== null && ef.at_ms !== null ? fromStore(ef.at_day, ef.at_ms) : eventStart(ev);
}

export function parseJSON<T>(text: string, fallback: T): T {
  if (!text) return fallback;
  try { return JSON.parse(text) as T; } catch { return fallback; }
}

const kidsCache = new WeakMap<Arrangement, { revision: number; map: Map<number, number[]> }>();

/** Children of every face (lineage tree). Cached per map revision; callers must not modify it. */
export function childrenMap(arr: Arrangement): Map<number, number[]> {
  const cached = kidsCache.get(arr);
  if (cached && cached.revision === arr.revision) return cached.map;
  const m = new Map<number, number[]>();
  for (const f of arr.faces.values()) {
    if (f.parent_id === null) continue;
    let l = m.get(f.parent_id);
    if (!l) m.set(f.parent_id, (l = []));
    l.push(f.id);
  }
  kidsCache.set(arr, { revision: arr.revision, map: m });
  return m;
}

export function leafDescendants(arr: Arrangement, faces: Iterable<number>, kids = childrenMap(arr)): Set<number> {
  const out = new Set<number>();
  const stack = [...faces];
  while (stack.length) {
    const f = stack.pop()!;
    const c = kids.get(f);
    if (c && c.length) stack.push(...c);
    else if (arr.faces.get(f)?.is_leaf) out.add(f);
  }
  return out;
}

/** Smallest set of faces (using ancestors where all children are included) covering exactly these leaves. */
export function canonicalFaces(arr: Arrangement, leaves: Iterable<number>, kids = childrenMap(arr)): number[] {
  const set = new Set(leaves);
  let changed = true;
  while (changed) {
    changed = false;
    const parents = new Set<number>();
    for (const f of set) { const p = arr.faces.get(f)?.parent_id; if (p !== null && p !== undefined) parents.add(p); }
    for (const p of parents) {
      const c = kids.get(p) ?? [];
      if (c.length && c.every((x) => set.has(x))) { for (const x of c) set.delete(x); set.add(p); changed = true; }
    }
  }
  return [...set].sort((a, b) => a - b);
}

export function hashFaces(faces: number[]): string {
  let h = 0x811c9dc5;
  const s = faces.join(',');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0') + ':' + faces.length;
}

export class Engine {
  private compiledRevision = -1;
  private timelines = new Map<string, Map<number, Assignment[]>>();
  private effectAssignments = new Map<string, Assignment[]>();
  /** Claims on stars: per layer, per star and slot (`${starId}|${slot}`), in order. */
  private claimLines = new Map<string, Map<string, Claim[]>>();
  /** Dated changes of reach: per layer, per power, in order. */
  private reachLines = new Map<string, Map<string, ReachClaim[]>>();
  /** The dated moments at which who holds what (or a reach) changes: per layer, in order, one entry a moment. */
  private claimTimes = new Map<string, ClaimChange[]>();
  private changeTimes: Instant[] = [];
  private conflictList: Conflict[] = [];
  /** Problems found in the history, always current with the tables. */
  get conflicts(): Conflict[] { this.ensure(); return this.conflictList; }

  private readonly world: World;

  constructor(world: World) {
    this.world = world;
  }

  get revision(): number { this.ensure(); return this.compiledRevision; }

  ensure(): void {
    if (this.compiledRevision !== this.world.revision) this.compile();
  }

  isActiveEvent(ev: EventRow): boolean {
    return !ev.variant_group || ev.variant_active === 1;
  }

  compile(): void {
    const w = this.world;
    this.timelines.clear();
    this.effectAssignments.clear();
    this.claimLines.clear();
    this.reachLines.clear();
    this.claimTimes.clear();
    this.claimCache.clear();
    this.conflictList = [];
    const events = new Map(w.all('event').map((e) => [e.id, e]));
    const times = new Map<string, Instant>();
    const effects = w.all('effect').sort((a, b) => a.ordinal - b.ordinal || (a.id < b.id ? -1 : 1));
    for (const ef of effects) {
      const ev = events.get(ef.event_id);
      if (!ev) { this.conflictList.push({ kind: 'broken', effectId: ef.id, eventId: ef.event_id, message: 'This change belongs to an event that no longer exists.' }); continue; }
      if (!this.isActiveEvent(ev)) continue;
      if (ef.kind !== 'assign' && ef.kind !== 'annex' && ef.kind !== 'claim') continue;
      const layer = ef.layer_id ? w.get('layer', ef.layer_id) : undefined;
      const arr = ef.space_id ? w.arrangements.get(ef.space_id) : undefined;
      if (!layer || !arr) { this.conflictList.push({ kind: 'broken', effectId: ef.id, eventId: ev.id, message: 'This change refers to a layer or map that no longer exists.' }); continue; }
      const t = effectTime(ef, ev);
      if (ef.kind === 'claim') {
        const any = this.compileClaims(ef, ev, layer.id, t);
        if (t.day !== -Infinity) {
          times.set(`${t.day}:${t.ms}`, t);
          if (any) {
            const l = this.claimTimes.get(layer.id);
            const c: ClaimChange = { t, eventId: ev.id };
            if (l) l.push(c); else this.claimTimes.set(layer.id, [c]);
          }
        }
        continue;
      }
      const spec = parseJSON<TransitionSpec | null>(ef.transition, null);
      const end = eventEnd(ev);
      const hasTransition = spec && spec.style !== 'instant' && end && compare(end, t) > 0;
      const compiled: CompiledTransition | null = hasTransition
        ? { style: spec.style, origin: spec.origin ? lonLatToVec(spec.origin[0], spec.origin[1]) : null, maxDist: 0, easing: spec.easing ?? 'smooth' }
        : null;
      const res = parseJSON<Resolution>(ef.resolution, { set: [] });
      const list: Assignment[] = [];
      res.set.forEach(([faces, value], entry) => {
        if (value && !w.get('entity', value)) this.conflictList.push({ kind: 'broken', effectId: ef.id, eventId: ev.id, message: 'This change gives territory to someone who no longer exists.' });
        for (const face of faces) {
          if (!arr.faces.has(face)) { this.conflictList.push({ kind: 'broken', effectId: ef.id, eventId: ev.id, message: `Parcel ${face} no longer exists.` }); continue; }
          const a: Assignment = {
            t, end: compiled ? end! : t, value, effectId: ef.id, eventId: ev.id, precedence: ev.precedence,
            eventSeq: ev.created_seq, ordinal: ef.ordinal, entry, face, transition: compiled,
          };
          let lm = this.timelines.get(layer.id);
          if (!lm) this.timelines.set(layer.id, (lm = new Map()));
          let tl = lm.get(face);
          if (!tl) lm.set(face, (tl = []));
          tl.push(a);
          list.push(a);
        }
      });
      this.effectAssignments.set(ef.id, list);
      if (compiled && compiled.origin) compiled.maxDist = this.regionMaxDistance(arr, list.map((a) => a.face), compiled.origin);
      if (t.day !== -Infinity) {
        times.set(`${t.day}:${t.ms}`, t);
        // An area drawn by hand on a star map moves the generated borders too, so it is a moment they change.
        if (list.length) {
          const l = this.claimTimes.get(layer.id);
          const c: ClaimChange = { t, eventId: ev.id };
          if (l) l.push(c); else this.claimTimes.set(layer.id, [c]);
        }
      }
      if (compiled && end) times.set(`${end.day}:${end.ms}`, end);
    }
    for (const lm of this.timelines.values()) for (const tl of lm.values()) tl.sort(orderCmp);
    for (const lm of this.claimLines.values()) for (const tl of lm.values()) tl.sort(orderCmp);
    for (const lm of this.reachLines.values()) for (const tl of lm.values()) tl.sort(orderCmp);
    for (const [layerId, l] of this.claimTimes) {
      l.sort((a, b) => compare(a.t, b.t));
      // One entry a moment: the last event recorded there speaks for it.
      this.claimTimes.set(layerId, l.filter((c, i) => i === l.length - 1 || compare(c.t, l[i + 1].t) !== 0));
    }
    this.changeTimes = [...times.values()].sort(compare);
    this.compiledRevision = w.revision;
    this.detectConflicts(effects, events);
  }

  /** Add one claim effect's entries to the claim timelines. Stars that no longer exist are passed over. */
  private compileClaims(ef: EffectRow, ev: EventRow, layerId: string, t: Instant): boolean {
    const w = this.world;
    const res = parseJSON<Partial<ClaimResolution>>(ef.resolution, {});
    let lm = this.claimLines.get(layerId);
    if (!lm) this.claimLines.set(layerId, (lm = new Map()));
    let broken = false, any = false;
    (Array.isArray(res.reach) ? res.reach : []).forEach((item, entry) => {
      if (!Array.isArray(item) || typeof item[0] !== 'string' || !(item[1] === null || (typeof item[1] === 'number' && Number.isFinite(item[1]) && item[1] > 0))) return;
      if (!w.get('entity', item[0])) { broken = true; return; }
      let rm = this.reachLines.get(layerId);
      if (!rm) this.reachLines.set(layerId, (rm = new Map()));
      const c: ReachClaim = { t, value: item[1], effectId: ef.id, eventId: ev.id, precedence: ev.precedence, eventSeq: ev.created_seq, ordinal: ef.ordinal, entry, power: item[0] };
      const tl = rm.get(item[0]);
      if (tl) tl.push(c); else rm.set(item[0], [c]);
      any = true;
    });
    (Array.isArray(res.stars) ? res.stars : []).forEach((item, entry) => {
      if (!Array.isArray(item) || !Array.isArray(item[0]) || !CLAIM_SLOTS.includes(item[1])) return;
      const [stars, slot, value] = item;
      if (value && !w.get('entity', value)) broken = true;
      for (const star of stars) {
        if (w.get('star', star)?.space_id !== ef.space_id) continue;
        const c: Claim = { t, value: value ?? null, effectId: ef.id, eventId: ev.id, precedence: ev.precedence, eventSeq: ev.created_seq, ordinal: ef.ordinal, entry, star, slot };
        const key = `${star}|${slot}`;
        const tl = lm!.get(key);
        if (tl) tl.push(c); else lm!.set(key, [c]);
        any = true;
      }
    });
    if (broken) this.conflictList.push({ kind: 'broken', effectId: ef.id, eventId: ev.id, message: 'This change gives stars to someone who no longer exists.' });
    return any;
  }

  /** The latest claim on one slot of a star at or before t (null: never set). */
  claimLatest(layerId: string, starId: string, slot: ClaimSlot, t: Instant): Claim | null {
    this.ensure();
    const tl = this.claimLines.get(layerId)?.get(`${starId}|${slot}`);
    if (!tl) return null;
    let lo = 0, hi = tl.length - 1, idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (compare(tl[mid].t, t) <= 0) { idx = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return idx >= 0 ? tl[idx] : null;
  }

  private claimCache = new Map<string, ClaimState>();

  /**
   * Who holds every star of a layer at time t. Only stars with something to say are listed. Powers
   * that no longer exist count as nobody; an occupier or rival counts only while the star has an
   * owner other than itself. Recent answers are reused; callers must not modify the result.
   */
  claimState(layerId: string, t: Instant, without?: string): ClaimState {
    this.ensure();
    const key = `${layerId}|${t.day}|${t.ms}`;
    const hit = without ? undefined : this.claimCache.get(key);
    if (hit) return hit;
    /** The latest entry of a line at or before t, passing over the event left out. */
    const latest = <T extends { t: Instant; eventId: string }>(tl: T[]): T | null => {
      let lo = 0, hi = tl.length - 1, idx = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (compare(tl[mid].t, t) <= 0) { idx = mid; lo = mid + 1; } else hi = mid - 1;
      }
      if (without) while (idx >= 0 && tl[idx].eventId === without) idx--;
      return idx >= 0 ? tl[idx] : null;
    };
    const w = this.world;
    const stars = new Map<string, StarClaim>();
    const raw = new Map<string, StarClaim>();
    for (const [k, tl] of this.claimLines.get(layerId) ?? []) {
      const v = latest(tl)?.value ?? null;
      if (!v || !w.get('entity', v)) continue;
      const cut = k.lastIndexOf('|');
      const star = k.slice(0, cut), slot = k.slice(cut + 1) as ClaimSlot;
      let c = raw.get(star);
      if (!c) raw.set(star, (c = { owner: null, occupier: null, rival: null, sphere: null }));
      c[slot] = v;
    }
    const parts: string[] = [];
    for (const id of [...raw.keys()].sort()) {
      const c = raw.get(id)!;
      if (!c.owner) { c.occupier = null; c.rival = null; }
      if (c.occupier === c.owner) c.occupier = null;
      if (c.rival === c.owner) c.rival = null;
      if (c.sphere === c.owner) c.sphere = null;
      if (!c.owner && !c.sphere) continue;
      stars.set(id, c);
      parts.push(`${id}:${c.owner ?? ''}:${c.occupier ?? ''}:${c.rival ?? ''}:${c.sphere ?? ''}`);
    }
    const reach = new Map<string, number>();
    for (const [power, tl] of this.reachLines.get(layerId) ?? []) {
      const v = latest(tl)?.value ?? null;
      if (v !== null && w.get('entity', power)) reach.set(power, v);
    }
    for (const id of [...reach.keys()].sort()) parts.push(`~${id}:${reach.get(id)}`);
    const state: ClaimState = { stars, reach, key: hashText(parts.join(';')) };
    if (without) return state;
    if (this.claimCache.size >= 16) this.claimCache.delete(this.claimCache.keys().next().value!);
    this.claimCache.set(key, state);
    return state;
  }

  /** The dated moments at which who holds what changes on a layer, in order (each with the event that speaks for it). */
  claimChanges(layerId: string): ClaimChange[] {
    this.ensure();
    return this.claimTimes.get(layerId) ?? [];
  }

  /** The first change on a layer after t, and the last at or before it. */
  claimChangeAfter(layerId: string, t: Instant): ClaimChange | null {
    const l = this.claimChanges(layerId);
    let lo = 0, hi = l.length - 1, idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (compare(l[mid].t, t) > 0) { idx = mid; hi = mid - 1; } else lo = mid + 1;
    }
    return idx >= 0 ? l[idx] : null;
  }
  claimChangeAtOrBefore(layerId: string, t: Instant): ClaimChange | null {
    const l = this.claimChanges(layerId);
    let lo = 0, hi = l.length - 1, idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (compare(l[mid].t, t) <= 0) { idx = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return idx >= 0 ? l[idx] : null;
  }

  /**
   * How many stars each power holds through time: the count as things are set up, then after every
   * dated change of owner (for the star-count graph).
   */
  ownerCounts(layerId: string): Array<{ t: Instant; counts: Map<string, number> }> {
    this.ensure();
    const w = this.world;
    const all: Claim[] = [];
    for (const [k, tl] of this.claimLines.get(layerId) ?? []) if (k.endsWith('|owner')) all.push(...tl);
    all.sort(orderCmp);
    const holder = new Map<string, string | null>(), counts = new Map<string, number>();
    const out: Array<{ t: Instant; counts: Map<string, number> }> = [];
    let i = 0;
    while (i < all.length) {
      const t = all[i].t;
      for (; i < all.length && compare(all[i].t, t) === 0; i++) {
        const c = all[i], was = holder.get(c.star) ?? null, now = c.value && w.get('entity', c.value) ? c.value : null;
        if (was === now) continue;
        if (was) counts.set(was, (counts.get(was) ?? 1) - 1);
        if (now) counts.set(now, (counts.get(now) ?? 0) + 1);
        holder.set(c.star, now);
      }
      out.push({ t, counts: new Map([...counts].filter(([, n]) => n > 0)) });
    }
    return out;
  }

  /** The claim on one star at time t (nobody's if nothing is recorded). */
  claimOf(layerId: string, starId: string, t: Instant): StarClaim {
    return this.claimState(layerId, t).stars.get(starId) ?? NO_CLAIM;
  }

  /** The next instant after t at which any claim on this star changes (null: none recorded). */
  claimNextChange(layerId: string, starId: string, t: Instant): Instant | null {
    this.ensure();
    const lm = this.claimLines.get(layerId);
    let best: Instant | null = null;
    for (const slot of CLAIM_SLOTS) for (const c of lm?.get(`${starId}|${slot}`) ?? []) {
      if (compare(c.t, t) > 0 && (!best || compare(c.t, best) < 0)) best = c.t;
    }
    return best;
  }

  /** Every claim recorded on a star's slot, in order (for showing its history). */
  claimHistory(layerId: string, starId: string, slot: ClaimSlot = 'owner'): Claim[] {
    this.ensure();
    return this.claimLines.get(layerId)?.get(`${starId}|${slot}`) ?? [];
  }

  private regionMaxDistance(arr: Arrangement, faces: number[], origin: Vec3): number {
    let m = 0;
    for (const leaf of leafDescendants(arr, faces)) {
      for (const cyc of arr.faceCycles(leaf)) for (const vid of cyc) {
        const r = arr.vertices.get(vid)!;
        m = Math.max(m, angle(origin, e7ToVec(r.lon, r.lat)));
      }
    }
    return m || 1e-9;
  }

  /** Latest assignment affecting a leaf face at or before t (optionally strictly earlier in order than `before`). */
  latest(spaceId: string, layerId: string, face: number, t: Instant, before?: Assignment): Assignment | null {
    this.ensure();
    const lm = this.timelines.get(layerId);
    if (!lm) return null;
    const arr = this.world.arrangements.get(spaceId);
    let best: Assignment | null = null;
    let f: number | null | undefined = face;
    while (f !== null && f !== undefined) {
      const tl = lm.get(f);
      if (tl && tl.length) {
        let lo = 0, hi = tl.length - 1, idx = -1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const ok = compare(tl[mid].t, t) <= 0 && (!before || orderCmp(tl[mid], before) < 0);
          if (ok) { idx = mid; lo = mid + 1; } else hi = mid - 1;
        }
        if (idx >= 0 && (!best || orderCmp(tl[idx], best) > 0)) best = tl[idx];
      }
      f = arr?.faces.get(f)?.parent_id;
    }
    return best;
  }

  faceState(spaceId: string, layerId: string, face: number, t: Instant): FaceState {
    const a = this.latest(spaceId, layerId, face, t);
    if (!a) return { value: null, assignment: null };
    if (a.transition && compare(t, a.end) < 0) {
      const prior = this.latest(spaceId, layerId, face, t, a);
      const progress = Math.max(0, Math.min(1, diffMs(a.t, t) / Math.max(1, diffMs(a.t, a.end))));
      return { value: a.value, assignment: a, transition: { from: prior ? prior.value : null, progress, spec: a.transition, prior } };
    }
    return { value: a.value, assignment: a };
  }

  /** Distance (radians from the origin) the front of an advancing transition has reached at time t. */
  frontRadius(a: Assignment, t: Instant): number {
    if (!a.transition) return Infinity;
    const tau = Math.max(0, Math.min(1, diffMs(a.t, t) / Math.max(1, diffMs(a.t, a.end))));
    const d = a.transition.easing === 'smooth' ? tau * tau * (3 - 2 * tau) : tau;
    return d * a.transition.maxDist;
  }

  /** State of every leaf parcel of a partition layer at time t. */
  private stateCache = new Map<string, Map<number, FaceState>>();

  /** The state of every parcel of a layer at time t. Recent answers are reused; callers must not modify the result. */
  partitionState(spaceId: string, layerId: string, t: Instant): Map<number, FaceState> {
    this.ensure();
    const arr = this.world.arrangement(spaceId);
    const key = `${this.compiledRevision}|${arr.revision}|${spaceId}|${layerId}|${t.day}|${t.ms}`;
    const hit = this.stateCache.get(key);
    if (hit) return hit;
    const out = new Map<number, FaceState>();
    for (const f of arr.leafFaces()) out.set(f, this.faceState(spaceId, layerId, f, t));
    if (this.stateCache.size >= 16) this.stateCache.delete(this.stateCache.keys().next().value!);
    this.stateCache.set(key, out);
    return out;
  }

  /** Fraction (0..1) of a transition's duration after which point p changes hands. */
  arrivalFraction(spec: CompiledTransition, p: Vec3): number {
    if (spec.style === 'fade' || !spec.origin) return 0.5;
    return Math.max(0, Math.min(1, angle(spec.origin, p) / spec.maxDist));
  }

  /** The instant point p changes hands under assignment a. */
  arrivalTime(a: Assignment, p: Vec3): Instant {
    if (!a.transition) return a.t;
    let f = this.arrivalFraction(a.transition, p);
    if (a.transition.easing === 'smooth') f = invSmooth(f);
    return lerp(a.t, a.end, f);
  }

  /** Exact value at a point: accounts for in-progress transitions (later-starting changes take over). */
  valueAtPoint(spaceId: string, layerId: string, p: Vec3, t: Instant): string | null {
    const arr = this.world.arrangement(spaceId);
    const face = arr.locate(p);
    let a = this.latest(spaceId, layerId, face, t);
    let guard = 0;
    while (a && a.transition && compare(t, a.end) < 0 && compare(this.arrivalTime(a, p), t) > 0 && guard++ < 1000) {
      a = this.latest(spaceId, layerId, face, t, a);
    }
    return a ? a.value : null;
  }

  /** Earliest change after t affecting any of these leaf faces (own or ancestors). */
  nextChange(spaceId: string, layerId: string, faces: Iterable<number>, t: Instant): Instant | null {
    this.ensure();
    const lm = this.timelines.get(layerId);
    const arr = this.world.arrangements.get(spaceId);
    if (!lm || !arr) return null;
    let best: Instant | null = null;
    const seen = new Set<number>();
    for (const leaf of faces) {
      let f: number | null | undefined = leaf;
      while (f !== null && f !== undefined && !seen.has(f)) {
        seen.add(f);
        for (const a of lm.get(f) ?? []) if (compare(a.t, t) > 0 && (!best || compare(a.t, best) < 0)) best = a.t;
        f = arr.faces.get(f)?.parent_id;
      }
    }
    return best;
  }

  /** All instants at which something changes (for timeline markers and stepping). */
  changeInstants(): Instant[] {
    this.ensure();
    return this.changeTimes;
  }

  assignmentsOf(effectId: string): Assignment[] {
    this.ensure();
    return this.effectAssignments.get(effectId) ?? [];
  }

  /** Leaf faces holding `value` just before the given effect takes place (basis for intent-bearing effects). */
  basisFor(ef: EffectRow, value: string): number[] {
    const w = this.world;
    const ev = w.get('event', ef.event_id);
    if (!ev || !ef.space_id || !ef.layer_id) return [];
    const arr = w.arrangement(ef.space_id);
    const probe: Assignment = {
      t: effectTime(ef, ev), end: effectTime(ef, ev), value: null, effectId: ef.id, eventId: ev.id, precedence: ev.precedence,
      eventSeq: ev.created_seq, ordinal: ef.ordinal, entry: -1, face: 0, transition: null,
    };
    const out: number[] = [];
    for (const f of arr.leafFaces()) {
      const a = this.latest(ef.space_id, ef.layer_id, f, probe.t, probe);
      if (a && a.value === value) out.push(f);
    }
    return canonicalFaces(arr, out);
  }

  private detectConflicts(effects: EffectRow[], events: Map<string, EventRow>): void {
    const w = this.world;
    // Two events that set the same star at the same moment with the same precedence.
    const seenClaims = new Set<string>();
    for (const lm of this.claimLines.values()) for (const tl of lm.values()) {
      for (let i = 1; i < tl.length; i++) {
        const a = tl[i - 1], b = tl[i];
        if (a.eventId === b.eventId || a.eventId === BASE_EVENT_ID || compare(a.t, b.t) !== 0 || a.precedence !== b.precedence) continue;
        const key = `${a.effectId}:${b.effectId}`;
        if (seenClaims.has(key)) continue;
        seenClaims.add(key);
        const nb = events.get(b.eventId)?.name ?? 'another event';
        this.conflictList.push({ kind: 'simultaneous', effectId: a.effectId, eventId: a.eventId, otherEventId: b.eventId, message: `Changes who holds the same star at the same moment as "${nb}". The one later in the precedence order wins.` });
      }
    }
    // Simultaneous and overlapping changes on overlapping parcels.
    const groups = new Map<string, Assignment[]>();
    for (const list of this.effectAssignments.values()) for (const a of list) {
      if (a.eventId === BASE_EVENT_ID) continue;
      const k = `${a.t.day}:${a.t.ms}:${a.precedence}`;
      let g = groups.get(k);
      if (!g) groups.set(k, (g = []));
      g.push(a);
    }
    const layerOfEffect = new Map(effects.map((e) => [e.id, e]));
    const reported = new Set<string>();
    const leafCache = new Map<string, Set<number>>();
    const leavesOfEffect = (effectId: string): Set<number> => {
      let s = leafCache.get(effectId);
      if (!s) {
        const ef = layerOfEffect.get(effectId)!;
        const arr = w.arrangements.get(ef.space_id!)!;
        s = leafDescendants(arr, (this.effectAssignments.get(effectId) ?? []).map((a) => a.face));
        leafCache.set(effectId, s);
      }
      return s;
    };
    const overlapping = (e1: string, e2: string) => {
      const a = layerOfEffect.get(e1)!, b = layerOfEffect.get(e2)!;
      if (a.layer_id !== b.layer_id) return false;
      const s1 = leavesOfEffect(e1), s2 = leavesOfEffect(e2);
      for (const x of s1) if (s2.has(x)) return true;
      return false;
    };
    for (const g of groups.values()) {
      const byEffect = [...new Set(g.map((a) => a.effectId))];
      for (let i = 0; i < byEffect.length; i++) for (let j = i + 1; j < byEffect.length; j++) {
        const A = layerOfEffect.get(byEffect[i])!, B = layerOfEffect.get(byEffect[j])!;
        if (A.event_id === B.event_id) continue;
        const key = `sim:${A.id}:${B.id}`;
        if (reported.has(key) || !overlapping(A.id, B.id)) continue;
        reported.add(key);
        const nb = events.get(B.event_id)?.name ?? 'another event';
        this.conflictList.push({ kind: 'simultaneous', effectId: A.id, eventId: A.event_id, otherEventId: B.event_id, message: `Changes the same area at the same moment as "${nb}". The one later in the precedence order wins.` });
      }
    }
    // Overlapping transitions: only pairs that share land are compared (found through a land index).
    const trans = [...this.effectAssignments.entries()].filter(([, l]) => l.length && l[0].transition).map(([id, l]) => ({ id, a: l[0] }));
    const transOnLeaf = new Map<string, number[]>();
    trans.forEach((x, i) => {
      const ef = layerOfEffect.get(x.id)!;
      for (const leaf of leavesOfEffect(x.id)) {
        const k = `${ef.layer_id}:${leaf}`;
        const l = transOnLeaf.get(k);
        if (l) l.push(i); else transOnLeaf.set(k, [i]);
      }
    });
    const pairs = new Set<number>();
    for (const l of transOnLeaf.values()) for (let p = 0; p < l.length; p++) for (let q = p + 1; q < l.length; q++) pairs.add(l[p] * trans.length + l[q]);
    for (const key of [...pairs].sort((a, b) => a - b)) {
      const i = Math.floor(key / trans.length), j = key % trans.length;
      const x = trans[i], y = trans[j];
      if (x.a.eventId === y.a.eventId) continue;
      if (compare(x.a.t, y.a.end) >= 0 || compare(y.a.t, x.a.end) >= 0) continue;
      if (!overlapping(x.id, y.id)) continue;
      const [first, second] = orderCmp(x.a, y.a) <= 0 ? [x, y] : [y, x];
      const n1 = events.get(first.a.eventId)?.name ?? 'an earlier event';
      this.conflictList.push({ kind: 'overlap', effectId: second.id, eventId: second.a.eventId, otherEventId: first.a.eventId, message: `Overlaps "${n1}" in the same area. From its start, this later change takes over the shared area.` });
    }
    // Intentions worked out from an older version of history.
    for (const ef of effects) {
      if (ef.kind !== 'annex') continue;
      const ev = events.get(ef.event_id);
      if (!ev || !this.isActiveEvent(ev)) continue;
      const intent = parseJSON<AnnexIntent | null>(ef.intent, null);
      if (!intent) continue;
      const basis = this.basisFor(ef, intent.from);
      if (hashFaces(basis) !== ef.basis_hash) {
        const who = w.get('entity', intent.from)?.name ?? 'the original owner';
        this.conflictList.push({ kind: 'stale', effectId: ef.id, eventId: ev.id, message: `This was worked out when ${who} held different territory. Keep it as stored, or re-apply the intention.` });
      }
    }
  }
}

/** Who holds the stars of a layer at one moment, with a short key that changes whenever the answer does. */
export interface ClaimState {
  stars: Map<string, StarClaim>;
  /** Powers whose reach was changed on a date, and what it is now (light-years). */
  reach: Map<string, number>;
  key: string;
}
/** One dated moment at which claims change, and the event that says how the change looks. */
export interface ClaimChange { t: Instant; eventId: string }
interface ReachClaim { t: Instant; value: number | null; effectId: string; eventId: string; precedence: number; eventSeq: number; ordinal: number; entry: number; power: string }

export function hashText(s: string): string {
  let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 0x01000193); h2 = Math.imul(h2 + c, 0x85ebca6b) ^ (h2 >>> 13); }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}.${s.length}`;
}

/** Inverse of smoothstep, so arrival times follow an eased front. */
function invSmooth(y: number): number {
  return 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3);
}

