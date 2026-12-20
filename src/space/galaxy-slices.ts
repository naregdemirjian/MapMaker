// Drawing a galaxy in short slices (D900; the Galaxy Studio's plan, step 2b). Windows resets a graphics card that is
// busy for about two seconds at a stretch, and a card busy with one long draw keeps everything else waiting: the
// studio's answer to a dial, the map's next picture. So every long piece of the galaxy's work (a sample of its 3D, its
// stars, its face-on maps, the quick picture at rest) is cut into slices of about SLICE_AIM ms, and the next slice is
// sent only once the card has finished the last (a sync object says so, without waiting for it). Each slice's size
// comes from what that work cost on this card lately: measured as the slices land, and at first from the computer
// test (or a cautious guess).

/** A slice's time on the card: aimed at, and the most allowed (ms; the plan: each draw ≤ 100 ms). */
export const SLICE_AIM = 40, SLICE_MOST = 100;

/** The kinds of work, each with its own cost: a pixel of the 3D at working or render detail, a texel of the face-on
 * maps, a single star, a pixel of the quick picture, a texel of look 2's clouds laid on the maps (D904). */
export type SliceKind = 'work' | 'render' | 'map' | 'stars' | 'quick' | 'clouds';
export const SLICE_KINDS: readonly SliceKind[] = ['work', 'render', 'map', 'stars', 'quick', 'clouds'];
/** A texel of look 2's clouds against one of the maps (a guess, D904; measured as they are laid). */
const CLOUDS_PER_MAP = 0.15;

/**
 * A cautious first guess of each kind's cost (ms a unit) before anything is measured here: without a graphics card,
 * the test browser's (D900, measured: the costliest rows of a sample 6.2e-3 ms a pixel, at render detail 1.6e-2, a
 * map's costliest strip 4.1e-4 ms a texel, the stars 1.6e-3 ms each, the quick picture 6.2e-4 ms a pixel), raised by
 * half; on a card a tenth of that (its slices are then measured and grow).
 */
export function guessCosts(soft: boolean): Record<SliceKind, number> {
  const f = soft ? 1.5 : 0.15;
  return { work: 6.2e-3 * f, render: 1.6e-2 * f, map: 4.1e-4 * f, stars: 1.6e-3 * f, quick: 6.2e-4 * f, clouds: 4.1e-4 * CLOUDS_PER_MAP * f };
}

/**
 * What each kind of work costs on this card, learned as its slices land: ms a unit, the costliest lately, as the 90th
 * percentile of the last 64 measures. Not their peak: one slice that waited behind other drawing then made every
 * later slice tiny (measured: the middle slice 4 ms, the studio sharp 40 % later). Slices are sized by cost, so most
 * measures are of the costly parts (a picture's middle takes many slices, its empty sky few). Until a slice nearly as
 * costly as the first guess is seen (or 64 slices), no less than the guess: a picture's first slices are its empty
 * sky, cheap, and the next would run into its middle too large (measured: 98 to 150 ms). And never less than half the
 * costliest level seen here: a render's tiles of empty sky would otherwise leave the next tile's middle cut far too
 * coarsely (measured: 0.4 to 0.6 s).
 *
 * (D912) That floor comes back down slowly while the slices stay under their time: by FLOOR_EASE each slice that lands
 * within SLICE_AIM, never below the costliest level lately. Before, it never came down: after one slow spell (the
 * studio's face-on picture, a dial dragged during other work) the 3D stayed slow for the rest of the session (D911:
 * the map's 3D sharpened about eight times slower after the studio). Whatever it eases to, no slice is cut so that the
 * costliest level ever seen here would make it last more than GUARD_MS (well inside Windows' two seconds), and a
 * render's floor never comes down (D900's case: its tiles of empty sky).
 */
/** How much the floor comes down for each slice that lands within its time (D912: halved in about 35 slices). */
export const FLOOR_EASE = 0.98;
/** The longest a slice could last if its every unit cost the costliest level ever seen here (D912). */
export const GUARD_MS = 1000;
export class SliceCosts {
  private last = new Map<SliceKind, number[]>();
  private seen = new Map<SliceKind, { n: number; costly: boolean; best: number; ever: number }>();
  private seed: Record<SliceKind, number>;
  constructor(seed: Record<SliceKind, number>) { this.seed = seed; }
  /** ms a unit of this kind. */
  unit(kind: SliceKind): number {
    const l = this.last.get(kind), seed = this.seed[kind], s = this.seen.get(kind);
    if (!l || !l.length || !s) return seed;
    const sorted = [...l].sort((a, b) => a - b);
    const top = l.length < 8 ? sorted[sorted.length - 1] : sorted[Math.floor(sorted.length * 0.9)];
    if (l.length >= 8) { s.best = Math.max(s.best, top); s.ever = Math.max(s.ever, top); }
    return Math.max(!s.costly && s.n < 64 ? Math.max(top, seed) : top, s.best * 0.5, (s.ever * SLICE_AIM) / GUARD_MS);
  }
  /** A slice of `units` of this kind took `ms`. */
  learn(kind: SliceKind, ms: number, units: number): void {
    if (!(units > 0) || !(ms >= 0)) return;
    const v = ms / units, l = this.last.get(kind) ?? [], s = this.seen.get(kind) ?? { n: 0, costly: false, best: 0, ever: 0 };
    l.push(v);
    if (l.length > 64) l.shift();
    s.n++;
    if (v >= this.seed[kind] * 0.5) s.costly = true;
    // (D912) A slice within its time eases the floor down, never below the costliest level lately (a render's kept whole).
    if (ms <= SLICE_AIM && kind !== 'render' && s.best > 0 && l.length >= 8) {
      const sorted = [...l].sort((a, b) => a - b);
      s.best = Math.max(sorted[Math.floor(sorted.length * 0.9)], s.best * FLOOR_EASE);
    }
    this.last.set(kind, l);
    this.seen.set(kind, s);
  }
  /** Starts again from these (the computer test's measures). */
  reseed(seed: Record<SliceKind, number>): void { this.seed = seed; this.last.clear(); this.seen.clear(); }
}

/**
 * The rows from `row` (of `h`, `w` px each) that make one slice of about `aim` ms: by the rows' own measured costs
 * where this view's are known (`rowMs`, ms a row, 0 unknown), else at `perPx` a pixel. At least one row.
 */
export function sliceRows(row: number, h: number, w: number, aim: number, perPx: number, rowMs: Float32Array | null): number {
  let n = 0, spent = 0;
  while (row + n < h) {
    const known = rowMs ? rowMs[row + n] : 0;
    const c = known > 0 ? known : perPx * w;
    if (n > 0 && spent + c > aim) break;
    spent += c;
    n++;
  }
  return Math.max(1, n);
}

/** How many of `left` units of a kind fit `aim` ms at `perUnit` ms each (at least one). */
export const sliceUnits = (left: number, aim: number, perUnit: number): number => Math.max(1, Math.min(left, Math.floor(aim / Math.max(perUnit, 1e-9))));

/**
 * A slice's measured time split among the parts it held, by what each was expected to cost (a slice can hold the end
 * of a sample's rows and some of its stars, or two samples' rows on a fast card).
 */
export function splitTime(ms: number, parts: ReadonlyArray<{ est: number }>): number[] {
  const total = parts.reduce((s, p) => s + p.est, 0);
  return parts.map((p) => (total > 0 ? (ms * p.est) / total : ms / parts.length));
}

/** Where the computer test keeps each kind's cost on this computer's card (D900). */
const KEPT = 'mapmaker.galaxyCardCosts';
/** Keeps the costs the computer test measured on a card (ms a unit), for the drawing's first slices on it. */
export function keepCosts(renderer: string, units: Record<SliceKind, number>, store: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try { store?.setItem(KEPT, JSON.stringify({ renderer, units })); } catch { /* (not kept: the guess serves) */ }
}
/**
 * The costs the computer test measured on this card (null: not tested here, or on another card). Kept before look 2's
 * clouds (D904), without their cost: taken from the maps'.
 */
export function seedCosts(renderer: string, store: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Record<SliceKind, number> | null {
  try {
    const t = store?.getItem(KEPT);
    if (!t) return null;
    const k = JSON.parse(t) as { renderer?: string; units?: Partial<Record<SliceKind, number>> };
    if (k.renderer !== renderer || !k.units) return null;
    const out = {} as Record<SliceKind, number>;
    for (const kind of SLICE_KINDS) {
      const v = kind === 'clouds' && k.units.clouds === undefined && typeof k.units.map === 'number' ? k.units.map * CLOUDS_PER_MAP : k.units[kind];
      if (!(typeof v === 'number' && v > 0 && Number.isFinite(v))) return null;
      out[kind] = v;
    }
    return out;
  } catch { return null; }
}
