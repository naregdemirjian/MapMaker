// The clock of an example played on the Looks page's stage (D7003), of any kind (a border change, a detonation): how
// far it has come, playing or held, again and again, faster or slower. The bar (LoopBar.tsx) holds it by hand, the
// stage (SampleStage.tsx) or the map runs it. Seconds are those of a film.

/** Held at the start before each round, and at the end after it (seconds, whatever the speed). */
export const REST_BEFORE = 0.45, REST_AFTER = 0.9;
/** At the end of the rest the first picture comes back over the last one, this long. */
export const FADE = 0.35;
export const SPEEDS = [0.25, 0.5, 1, 2] as const;

export class StageClock {
  /** Seconds since the change set off: below 0 while it rests before, above `length` while it rests after. */
  at = -REST_BEFORE;
  length = 1.5;
  playing = true;
  loop = true;
  speed = 1;
  /** Held by the hand on the slider. */
  held = false;
  /** How much of a slow example's loop is there to be played (1: all, or none needed). */
  ready = 1;
  /** What the bar says of the moment, instead of its seconds (D7007: the days after). */
  says: ((at: number) => string) | null = null;
  setReady(n: number): void { if (n !== this.ready) { this.ready = n; this.tell(); } }
  private listeners = new Set<() => void>();
  subscribe = (f: () => void): (() => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  private tell() { for (const f of this.listeners) f(); }

  /** How far the change itself has come (0 to its length). */
  get shown(): number { return Math.max(0, Math.min(this.length, this.at)); }
  /** While the first picture comes back over the last: how much of it is there (else 0). */
  get returning(): number { return this.loop && this.playing ? Math.max(0, Math.min(1, (this.at - this.length - REST_AFTER) / FADE)) : 0; }

  /** Time passes: `dt` seconds on the user's clock. */
  tick(dt: number): void {
    if (!this.playing || this.held) return;
    const before = this.at, moving = this.at >= 0 && this.at < this.length;
    this.at += moving ? dt * this.speed : dt;
    if (before < 0 && this.at > 0) this.at = 0;
    if (before < this.length && this.at > this.length) this.at = this.length;
    if (!this.loop && this.at >= this.length) { this.at = this.length; this.playing = false; }
    else if (this.at >= this.length + REST_AFTER + FADE) this.at = -REST_BEFORE + FADE;
    this.tell();
  }
  /** Another length: as far through as it was. */
  setLength(n: number): void {
    if (!(n > 0) || n === this.length) return;
    if (this.at > this.length) this.at += n - this.length; else if (this.at > 0) this.at = (this.at / this.length) * n;
    this.length = n;
    this.tell();
  }
  play(on: boolean): void { this.playing = on; if (on && this.at >= this.length) this.at = 0; this.tell(); }
  setLoop(on: boolean): void { this.loop = on; this.tell(); }
  setSpeed(n: number): void { this.speed = n; this.tell(); }
  /** The slider taken hold of, moved and let go. */
  hold(on: boolean): void { this.held = on; if (!on && this.playing && this.at >= this.length && !this.loop) this.playing = false; this.tell(); }
  to(at: number): void { this.at = Math.max(0, Math.min(this.length, at)); this.tell(); }
  /** From the start (another example, another look given). */
  restart(): void { this.at = -REST_BEFORE; this.tell(); }
}

/** The page's one clock. */
export const stageClock = new StageClock();
