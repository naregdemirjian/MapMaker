// When a change's border move arrives, as the user says it (docs/research/borders/PLAN.md, section 6; D9005): the
// choices of the box at the border, of the change's panel and of the recording bar, and what each writes into the
// change's record. Pure: no screen.
//
//   Automatic          nothing of its own: a stage arrives when the change that follows on from it sets off, at the
//                      latest when its event ends; a plain change on its date (in a film it moves by itself).
//   Later by 2 months  so much later than Automatic (`later`): kept as said, so it stays right when dates are moved.
//   After 3 months     so long after it sets off (`for`).
//   On a date          (`until`).
//   At once            it never moves, also in a film that animates every change (`never`).
import type { TransitionSpec } from '../temporal-engine/engine.ts';
import { recordedNow } from './border-moves.ts';

export type ArrivalUnit = 'day' | 'month' | 'year';
export type Arrival =
  | { kind: 'auto' }
  | { kind: 'later'; n: number; unit: ArrivalUnit }
  | { kind: 'for'; n: number; unit: ArrivalUnit }
  | { kind: 'until'; until: [number, number] }
  | { kind: 'never' };

/** Whether a change is recorded as moving (it has a way of moving). */
export function movesSpec(spec: TransitionSpec | null | undefined): spec is TransitionSpec {
  return !!spec && spec.style !== 'instant';
}

/** What a change's record says of its arrival. */
export function arrivalIn(spec: TransitionSpec | null | undefined): Arrival {
  if (!spec) return { kind: 'auto' };
  if (spec.style === 'instant') return spec.never ? { kind: 'never' } : { kind: 'auto' };
  if (spec.until && Number.isFinite(spec.until[0])) return { kind: 'until', until: [spec.until[0], spec.until[1] ?? 0] };
  if (spec.for && spec.for.n > 0) return { kind: 'for', n: spec.for.n, unit: spec.for.unit };
  if (spec.later && spec.later.n > 0) return { kind: 'later', n: spec.later.n, unit: spec.later.unit };
  return { kind: 'auto' };
}

/** Whether an arrival is a length set by hand (the keeping, "a later change may not cut it short", is about these). */
export function byHand(a: Arrival): boolean {
  return a.kind === 'later' || a.kind === 'for' || a.kind === 'until';
}

const whole = (n: number): number => Math.max(1, Math.round(Number.isFinite(n) ? n : 1));

/**
 * A change's record with this arrival. How it moves, where it starts and which routine draws it (old work stays old
 * work) are kept; a change that did not move starts to, as an advancing front from the border, as new work.
 */
export function withArrival(spec: TransitionSpec | null | undefined, a: Arrival): TransitionSpec | null {
  if (a.kind === 'never') return { style: 'instant', never: true };
  const alone = !!spec?.alone, moving = movesSpec(spec);
  if (a.kind === 'auto') {
    if (!moving) return alone ? { style: 'instant', alone } : null;
    const { until: _u, for: _f, later: _l, next: _n, never: _v, ...rest } = spec;
    return rest;
  }
  const base: TransitionSpec = moving ? spec : recordedNow<TransitionSpec>({ style: 'border', easing: 'smooth', ...(alone ? { alone } : {}) });
  const { until: _u, for: _f, later: _l, next: _n, never: _v, ...rest } = base;
  if (a.kind === 'later') return { ...rest, later: { n: whole(a.n), unit: a.unit } };
  if (a.kind === 'for') return { ...rest, for: { n: whole(a.n), unit: a.unit } };
  return { ...rest, until: [a.until[0], a.until[1] ?? 0] };
}

/**
 * A change's record with another way of moving ('instant': none, a plain change). What was said of its arrival stays as
 * said: its length, "later by", Automatic, the keeping, its own date (D9017; before, only `until` and `for` did).
 * `origin`: where an expansion starts; `endless`: its event has no end (a change that starts to move there takes a year
 * until chosen otherwise).
 */
export function withStyle(old: TransitionSpec | null, style: string, o: { origin(): [number, number]; endless: boolean }): TransitionSpec | null {
  let spec: TransitionSpec | null = null;
  if (style === 'advance') spec = { style: 'advance', origin: old?.origin ?? o.origin(), easing: 'smooth' };
  else if (style === 'border') spec = { style: 'border', easing: 'smooth' };
  else if (style === 'dissolve') spec = { style: 'dissolve', easing: 'smooth' };
  else if (style === 'fade') spec = { style: 'fade' };
  if (!spec) return old?.alone ? { style: 'instant', alone: true } : null;
  if (old?.until) spec.until = old.until;
  else if (old?.for) spec.for = old.for;
  else if (old?.later) spec.later = old.later;
  else if (o.endless && !(movesSpec(old) && old.inTurn)) spec.for = { n: 1, unit: 'year' };
  if (old?.next) spec.next = true;
  if (old?.keep !== undefined) spec.keep = old.keep;
  if (old?.alone) spec.alone = true;
  if (spec.style === 'advance' && old?.origins) spec.origins = old.origins;
  // (D9002) A change that starts to move now is timed in turn where it has no length of its own; one that moved
  // already keeps its timing.
  if (!old || old.style === 'instant') spec = recordedNow(spec);
  else if (old.inTurn !== undefined) spec.inTurn = old.inTurn;
  return spec;
}

/** A change's record with the tick "a later change may not cut it short" set or cleared (the change's own word). */
export function withKeep(spec: TransitionSpec, keep: boolean): TransitionSpec {
  return { ...spec, keep };
}

/** (D9017) A change's record with the tick "on its own date": it does not wait behind a longer move still on its way. A plain change stays one. */
export function withAlone(spec: TransitionSpec | null | undefined, alone: boolean): TransitionSpec | null {
  if (alone) return { ...(spec ?? { style: 'instant' as const }), alone: true };
  if (!spec) return null;
  const { alone: _a, ...rest } = spec;
  return rest.style === 'instant' && !rest.never ? null : rest;
}

/**
 * A change recorded as moving, switched over to the routines of the overhaul by hand (arrives before the next sets
 * off, starts from the border), or back to how it was drawn before: the marker alone, nothing else.
 */
export function withRoutine(spec: TransitionSpec, turn: boolean): TransitionSpec {
  const { inTurn: _t, ...rest } = spec;
  return turn ? { ...rest, inTurn: true } : rest;
}

const UNIT_WORDS: Record<ArrivalUnit, [string, string]> = { day: ['day', 'days'], month: ['month', 'months'], year: ['year', 'years'] };
/** "2 months", "1 year". */
export function spanWords(n: number, unit: ArrivalUnit): string {
  return `${n} ${UNIT_WORDS[unit][n === 1 ? 0 : 1]}`;
}
