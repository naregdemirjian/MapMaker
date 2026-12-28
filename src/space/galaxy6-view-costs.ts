// What look 6's kinds of work cost on this card (D3011), learned as their slices land (D900). Two things differ from the
// book of today's looks (galaxy-slices.ts): the page's own drawing is not counted as the work's cost, or small slices
// would seem dear, the next be smaller still, and so on without end (measured in the test browser, whose page takes 75 ms
// a frame while the map turns: a pixel's cost rose a thousandfold in ten slices); and it forgets sooner, as there are many
// kinds, each soon over (a galaxy's stars in some 200 slices instead of thousands).
import { SLICE_AIM, SLICE_MOST } from './galaxy-slices.ts';

/** The most of a slice's time held to be waiting whatever was in it, where no frame of the page fell into it (ms); how much cheaper a kind may seem after one slice. */
const PAGE_MOST = 20, CHEAPER = 3;
/** The costliest of so many slices counts: more of them for the rays, whose first slices are empty sky (a graphics card has done all of them in fewer). */
const KEPT = 4, KEPT_RAYS = 24, KEPT_CARD = 5;
/** On a graphics card no less than such a share of the costliest whose work was seen (it took so much longer than one with next to nothing in it, ms), of so many slices: as many as a picture has. The rays begin with the sky, and the next slice lies in the galaxy. */
const DEAREST = 0.5, SEEN = 8, KEPT_SEEN = 16;
/**
 * (D3036) A unit is held to cost no more than so many times its first, cautious guess, on a card and without one; and a ray, until the galaxy's own were seen on this card, no less than such a share of it (the sky costs
 * next to nothing, and the slice after it lies in the galaxy).
 */
const MOST_CARD = 20, MOST_SOFT = 200, LEAST_RAY = 0.25;
/** (D3036) A card's slice with less than this in it by the first guesses (ms) holds next to nothing: it tells how long a slice waits. So many are kept, and what most of them stay under is held to be waiting, up to so much (ms). */
const EMPTY = 3, KEPT_EMPTY = 8, MOST_OF = 0.7, WAITS_MOST = 80;

export class Costs6<K extends string> {
  private seed: Record<K, number>; private last = new Map<K, number[]>(); private slices: number[] = []; private empty: number[] = [];
  /** How many times too long the last slice was into which a frame of the page fell. */
  private over = 1;
  /** (Tests, D3031) The last slices: when each was learned from, what it held, what that was held to cost, how long it took, what of that the page may have had, how long it was seen under way (ms). */
  readonly lately: Array<{ t: number; what: string; units: number; est: number; ms: number; page: number; seen: number }> = [];
  /** (D3031) Of a graphics card. */
  private card: boolean; private dear = new Map<K, number[]>();
  constructor(seed: Record<K, number>, card = false) { this.seed = seed; this.card = card; }
  /** ms a unit of this kind (the first guess until something was seen). */
  unit(kind: K): number {
    const l = this.last.get(kind), d = this.dear.get(kind) ?? [], guess = this.seed[kind]; if (!l) return guess;
    const least = this.card && (kind === 'rays' || kind === 'soft') && !d.some((v) => v > 0) ? LEAST_RAY * guess : 0;
    return Math.max(least, Math.min((this.card ? MOST_CARD : MOST_SOFT) * guess, Math.max(...l, ...d.map((v) => DEAREST * v))));
  }
  /** (Tests) What was learned so far: a thousand units of each kind (ms). */
  get book(): Record<string, number> { return Object.fromEntries([...this.last.keys()].map((k) => [k, +(1000 * this.unit(k)).toPrecision(3)])); }
  /**
   * A slice with these parts took `ms`; `page`: a frame of the page fell into it, which may have taken so much of that
   * (0: none did). Such a slice teaches only what is certain: its work cost no more than all its time, and no less than
   * what the page cannot have taken, where two in a row say so (one late frame proves nothing) or it was far too long.
   * A part of one unit is a thing done once (a picture brought back): it says nothing of its kind, but for the far sky,
   * which is drawn as one. `seen`: how long its work was seen under way (D3030). Dearer than thought is only what was seen
   * so long, or took far too long: on a busy computer a slice waits, for the card or for the page's next look at it,
   * however little is in it; held to be its work's, that made the next smaller, and so on without end.
   * A graphics card's slices (D3031) take some 10 to 20 ms whatever is in them (measured on a Mac: as long as the screen's
   * beat), and the shortest of forty tells little of that: what a quarter of them stay under is held to be waiting. So
   * they grow till their work is seen; before, each held a tenth to a thirtieth of what it could, and a picture at rest whose
   * work is 0.3 s took one to three.
   * (D3036) But one slice of two stars that took a tenth of a second (a card busy elsewhere, a program's first use) made a star cost 50 ms: from then on each slice held a single one, a single one teaches nothing, and a
   * picture of four million stars never came to its end (3 of 27 on GitHub's Mac). And on a card every slice of which waits 30 ms and more, all of it held to be work, they shrank without end again. So on a card a slice
   * with next to nothing in it by the first guesses says how long a slice waits, and may show a kind cheaper than thought, never dearer.
   */
  learn(parts: ReadonlyArray<{ kind: K; est: number; units: number }>, ms: number, page = 0, seen = Infinity): void {
    const all = parts.reduce((a, p) => a + p.est, 0);
    this.lately.push({ t: performance.now(), what: [...new Set(parts.map((p) => p.kind))].join('+'), units: parts.reduce((a, p) => a + p.units, 0), est: all, ms, page, seen }); if (this.lately.length > 200) this.lately.shift();
    if (!page) { this.slices.push(ms); if (this.slices.length > 40) this.slices.shift(); }
    const empty = this.card && parts.reduce((a, p) => a + p.units * this.seed[p.kind], 0) < EMPTY; if (empty && !page) { this.empty.push(ms); if (this.empty.length > KEPT_EMPTY) this.empty.shift(); }
    const under = (a: number[], share: number): number => [...a].sort((x, y) => x - y)[Math.floor(share * a.length)];
    const waits = Math.max(this.card && this.slices.length > 3 ? Math.min(PAGE_MOST, under(this.slices, 0.25)) : Math.min(PAGE_MOST, ...this.slices), this.empty.length > 3 ? Math.min(WAITS_MOST, under(this.empty, MOST_OF)) : 0);
    let own = ms - waits;
    // (D3031: the page itself may have stood still meanwhile, at a program's first use: for that a slice seemed ten times as dear, and a moving picture took twenty of them)
    if (page && ms > 3 * SLICE_MOST) own = Math.min(ms - page, Math.max(seen, 2 * all));
    else if (page && ms >= all) { const r = all < SLICE_AIM / 4 ? 1 : Math.min(Math.max((ms - page) / all, 1), 2), both = Math.min(r, this.over); this.over = r; if (both <= 1) return; own = all * both; }
    else if (page) { if (!this.card) own = ms; this.over = 1; }
    else if (own > all) own = Math.max(all, Math.min(own, own > 3 * SLICE_MOST ? Math.max(seen, 2 * all) : seen));
    own = Math.max(empty ? Math.min(own, all) : own, all / CHEAPER);
    // (a slice small both ways: its time is mostly not its work's)
    if (!(all > 0) || Math.max(all, ms) < SLICE_AIM / 4) return;
    for (const p of parts) {
      const share = p.est / all;
      if ((p.units <= 1 && p.kind !== 'sky') || share < 0.15) continue;
      if (this.card) { const d = this.dear.get(p.kind) ?? []; d.push(!page && !empty && ms - waits > SEEN && share > 0.8 ? (ms - waits) / p.units : 0); if (d.length > KEPT_SEEN) d.shift(); this.dear.set(p.kind, d); }
      const l = this.last.get(p.kind) ?? []; l.push((own * share) / p.units); if (l.length > (p.kind !== 'rays' && p.kind !== 'soft' ? KEPT : this.card ? KEPT_CARD : KEPT_RAYS)) l.shift();
      this.last.set(p.kind, l);
    }
  }
}
