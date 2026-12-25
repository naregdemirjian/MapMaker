// Small pictures of the galaxies of look 6 (D3014): a map's card, the gallery, a poster's preview, a galaxy's face from
// above. Each is the map's own picture made small (galaxy6-final.ts), of a smaller galaxy of its own (a pixel holds
// hundreds of its cells either way), made beside the map's view in the slices it leaves, one after the other, and let go
// of when no more are asked for.
import type { Card6 } from './galaxy6-card.ts';
import { Final6, type FinalAsk6, type FinalHost6 } from './galaxy6-final.ts';
import type { Eye6, Look6 } from './galaxy6-photo.ts';
import type { Plan6 } from './galaxy6-plan.ts';
import type { Galaxy6 } from './galaxy6-ready.ts';

/** So long after the last picture its galaxy is let go of (ms). */
const KEPT_MS = 20e3;

export class Small6 {
  private card: Card6; private host: FinalHost6; private make: (key: string, plan: Plan6) => Galaxy6;
  private galaxy: Galaxy6 | null = null; private last: Promise<unknown> = Promise.resolve(); private waiting = 0; private away: ReturnType<typeof setTimeout> | undefined;
  constructor(card: Card6, host: FinalHost6, make: (key: string, plan: Plan6) => Galaxy6) { this.card = card; this.host = host; this.make = make; }
  /** A galaxy's picture from a camera: its pixels, the upper row first. */
  picture(key: string, plan: Plan6, eye: Eye6, look: Look6, ask: FinalAsk6): Promise<Uint8ClampedArray<ArrayBuffer>> {
    this.waiting++; clearTimeout(this.away);
    const next = this.last.then(async () => {
      this.host.check(); if (this.galaxy && (this.galaxy.key !== key || this.galaxy.error)) this.drop();
      const f = new Final6(this.card, this.host, (this.galaxy ??= this.make(key, plan)), false, look, ask);
      try { await f.begin(eye); return await f.tile(0, 0, f.width, f.height); }
      catch (e) { f.free(); this.drop(); throw e; } finally { f.free(); }
    }).finally(() => { if (!--this.waiting) this.away = setTimeout(() => this.drop(), KEPT_MS); });
    this.last = next.catch(() => undefined); return next;
  }
  /** How many are asked for and not made yet (tests). */
  get asked(): number { return this.waiting; }
  private drop(): void { clearTimeout(this.away); if (!this.card.gl.isContextLost()) this.galaxy?.free(); this.galaxy = null; }
}
