// How long a graphics card takes over the ground of a galaxy's 2D map (D3062). By it a moved map is drawn anew in every frame,
// or its ground is moved as a picture (galaxy-map-view.ts). A card that has had nothing to do is asleep: its first drawings look
// four to thirty times as slow as they are, and the very first makes the program besides. So only what follows several others in
// a movement tells; and where a card was told slow, a movement now and then draws a frame as it is, to see whether it still is: ever more seldom, but without an end.

/** Fewer pixels than this tell nothing. */
const FEW = 2e5;
/** A longer pause between two drawings (ms), and the card may be asleep; the drawings after it that do not count; how many must have been timed before it is told, and of how many the best is told (each may have waited for something else the card was at). */
const PAUSE = 250, AWAKE = 3, SURE = 3, KEPT = 6;
/** A card told slow is tried again after so many frames of movement, then after so many times as many, two in a row each time. */
const AFTER = 30, SELDOMER = 3;

/** What is known of one paint. `soft`: there is no card, and every drawing takes what it takes. */
export class CardPace {
  private readonly soft: boolean; private n = 0; private run = 0; private last = -Infinity; private took: number[] = []; private frames = 0; private next = AFTER; private due = 0; private asked = false;
  constructor(soft: boolean) { this.soft = soft; }
  /** Whether a drawing of so many pixels, which begins now (ms), is to be timed (read back, or the card would only have been asked). */
  times(pixels: number, now: number): boolean {
    const { asked } = this; this.asked = false; this.run = now - this.last > PAUSE ? 1 : this.run + 1; this.last = now; if (pixels <= FEW) return false; if (this.soft) return this.n++ % 24 < 2;
    return asked || (this.run > AWAKE && (this.took.length < SURE || this.n++ % 24 < 2));
  }
  /** It took so long (ms). */
  tells(pixels: number, ms: number): void { this.took = [...this.took, (ms * 1e6) / pixels].slice(this.soft ? -3 : -KEPT); }
  /** How long a million pixels take (ms; null: not known yet). */
  get ms(): number | null { return this.took.length < (this.soft ? 1 : SURE) ? null : Math.min(...this.took); }
  /** A frame of a movement in which the ground goes as a picture: whether this one is to be drawn as it is, and timed. */
  again(): boolean {
    if (this.soft) return false; if (!this.due) { if (++this.frames < this.next) return false; this.next = this.frames * SELDOMER; this.due = 2; }
    this.due--; this.asked = true; return true;
  }
}
