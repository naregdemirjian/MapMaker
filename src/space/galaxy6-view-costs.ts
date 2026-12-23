// What look 6's kinds of work cost on this card (D3011), learned as their slices land (D900). Two things differ from the
// book of today's looks (galaxy-slices.ts): what a slice takes whatever is in it (it waits behind the page's own drawing)
// is not counted as its work's cost, or small slices would seem dear and stay small; and it forgets sooner, as there are
// many kinds, each soon over (measured in the test browser: a galaxy's stars in some 200 slices instead of thousands).
import { SLICE_AIM } from './galaxy-slices.ts';

/** The most of a slice's time held to be the page's (ms); how much cheaper a kind may seem after one slice. */
const PAGE_MOST = 20, CHEAPER = 3;
/** The costliest of so many slices counts: more of them for the rays, whose first slices are empty sky. */
const KEPT = 4, KEPT_RAYS = 24;

export class Costs6<K extends string> {
  private seed: Record<K, number>; private last = new Map<K, number[]>(); private slices: number[] = [];
  constructor(seed: Record<K, number>) { this.seed = seed; }
  /** ms a unit of this kind (the first guess until something was seen). */
  unit(kind: K): number { const l = this.last.get(kind); return l ? Math.max(...l) : this.seed[kind]; }
  /** A slice with these parts took `ms`. A part of one unit is a thing done once (a picture brought back): it says nothing of its kind, but for the far sky, which is drawn as one. */
  learn(parts: ReadonlyArray<{ kind: K; est: number; units: number }>, ms: number): void {
    this.slices.push(ms); if (this.slices.length > 40) this.slices.shift();
    const all = parts.reduce((a, p) => a + p.est, 0), own = Math.max(ms - Math.min(PAGE_MOST, ...this.slices), ms / CHEAPER);
    // (a slice small both ways: its time is mostly not its work's)
    if (!(all > 0) || Math.max(all, ms) < SLICE_AIM / 4) return;
    for (const p of parts) {
      const share = p.est / all;
      if ((p.units <= 1 && p.kind !== 'sky') || share < 0.15) continue;
      const l = this.last.get(p.kind) ?? []; l.push((own * share) / p.units); if (l.length > (p.kind === 'rays' ? KEPT_RAYS : KEPT)) l.shift();
      this.last.set(p.kind, l);
    }
  }
}
