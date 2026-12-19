// (D568, storyline-20) A note, picture or words pinned to an event on the story line: it keeps its place beside the
// event's stop wherever the layout puts it (lines for groups, spacing, folding, zoom), and goes back to its own date
// and height where the event is not drawn (hidden, inside a folded event, or deleted). Pure: given the layout.
import type { StoryItem } from '../domain/story.ts';
import type { SLStop, SLGround } from './storyline-layout.ts';

type Placed = Exclude<StoryItem, { kind: 'link' }>;
export interface Anchor { x: number; y: number }

/** Where an event is on the laid line: its stop (or the gathered stop it is in), else its open ground's start. */
export function pinAnchor(stops: readonly SLStop[], grounds: readonly SLGround[], event: string): Anchor | null {
  const own = stops.find((s) => s.id === event && s.kind !== 'gathered') ?? stops.find((s) => s.gathered?.includes(event));
  if (own) return { x: own.x0, y: own.y };
  const g = grounds.find((x) => x.id === event);
  return g ? { x: g.x0, y: g.y } : null;
}

/** Where a thing placed is drawn: pinned, by its event's stop (its distance from it shrunk as the thing is, `k`). */
export function pinnedPlace(i: Placed, anchorOf: (event: string) => Anchor | null, k: number, tOf: (x: number) => number): Placed {
  if (!i.pin) return i;
  const a = anchorOf(i.pin.event);
  return a ? { ...i, t: tOf(a.x + i.pin.dx * k), y: a.y + i.pin.dy * k } : i;
}

/** Pinned to an event where it lies now (at `x`, `y`): its distance from the stop kept, as at full size. */
export function pinAt(event: string, a: Anchor, x: number, y: number, k: number): NonNullable<Placed['pin']> {
  const kk = Math.max(0.05, k);
  return { event, dx: Math.round((x - a.x) / kk), dy: Math.round((y - a.y) / kk) };
}

/** A thing placed moved to `x`, `y`: its date and height, and, pinned, its distance from the stop. */
export function moveTo(i: Placed, x: number, y: number, anchorOf: (event: string) => Anchor | null, k: number, tOf: (x: number) => number): Partial<Placed> {
  const a = i.pin ? anchorOf(i.pin.event) : null;
  return { t: tOf(x), y: Math.round(y), ...(i.pin && a ? { pin: pinAt(i.pin.event, a, x, y, k) } : {}) };
}

/** The event whose stop is nearest a box (its middle), among those named on the line. */
export function nearestEvent(stops: readonly SLStop[], box: { x0: number; y0: number; x1: number; y1: number }): string | null {
  const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
  let best: string | null = null, d = Infinity;
  for (const s of stops) {
    // (To the edge of a lasting stop, not its start.)
    const x = Math.max(s.x0, Math.min(s.x1, cx)), dd = Math.hypot(x - cx, s.y - cy);
    const id = s.kind === 'gathered' ? s.gathered?.[0] : s.id;
    if (id && dd < d) { d = dd; best = id; }
  }
  return best;
}
