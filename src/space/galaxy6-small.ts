// Small pictures of the galaxies of look 6 (D3014): a map's card, the gallery, a poster's preview, a galaxy's face from
// above. Each is the map's own picture made small (galaxy6-final.ts): of the map's own galaxy where that is finished
// (D3030), else of a smaller one made for it (a pixel holds hundreds of its cells either way); in the slices the map's
// view leaves, one after the other. The smaller one is let go of when no more are asked for.
import type { Card6 } from './galaxy6-card.ts';
import { Final6, type FinalAsk6, type FinalHost6 } from './galaxy6-final.ts';
import type { Eye6, Look6 } from './galaxy6-photo.ts';
import type { Plan6 } from './galaxy6-plan.ts';
import type { Galaxy6 } from './galaxy6-ready.ts';

/** So long after the last picture its galaxy is let go of (ms). */
const KEPT_MS = 20e3;
/** The galaxy the map has in hand, finished and at rest; 'soon': it is not yet, or no longer; 'held': a render has the card; null: the map has another. (`mine`: it is lent for a small picture already.) */
export type Own6 = (mine: boolean) => Galaxy6 | 'soon' | 'held' | null;
type Bytes = Uint8ClampedArray<ArrayBuffer>;
/** What a picture of the map's own galaxy ends with when the map, or a render, wants that back. */
const STOPPED = new Error('the galaxy is wanted elsewhere');

export class Small6 {
  private card: Card6; private host: FinalHost6; private make: (key: string, plan: Plan6) => Galaxy6;
  private galaxy: Galaxy6 | null = null; private last: Promise<unknown> = Promise.resolve(); private waiting = 0; private away: ReturnType<typeof setTimeout> | undefined;
  /** Whether it has the map's own galaxy just now. */
  borrows = false;
  constructor(card: Card6, host: FinalHost6, make: (key: string, plan: Plan6) => Galaxy6) { this.card = card; this.host = host; this.make = make; }
  /** A galaxy's picture from a camera: its pixels, the upper row first. */
  picture(key: string, plan: Plan6, eye: Eye6, look: Look6, ask: FinalAsk6, own: Own6 = () => null): Promise<Bytes> {
    this.waiting++; clearTimeout(this.away);
    const next = this.last.then(async () => {
      const px = await this.ofOwn(eye, look, ask, own); if (px) return px;
      this.host.check(); if (this.galaxy && (this.galaxy.key !== key || this.galaxy.error)) this.drop();
      const f = new Final6(this.card, this.host, (this.galaxy ??= this.make(key, plan)), false, look, ask);
      try { await f.begin(eye); return await f.tile(0, 0, f.width, f.height); }
      catch (e) { f.free(); this.drop(); throw e; } finally { f.free(); }
    }).finally(() => { if (!--this.waiting) this.away = setTimeout(() => this.drop(), KEPT_MS); });
    this.last = next.catch(() => undefined); return next;
  }
  /**
   * (D3030) Of the map's own galaxy, so that no second one is made. The map comes first: when it is moved, or a render
   * begins, the picture is let go of between two slices, and begun anew once the map is at rest. Null: it has none.
   */
  private async ofOwn(eye: Eye6, look: Look6, ask: FinalAsk6, own: Own6): Promise<Bytes | null> {
    for (let begun = false; ; begun = true) {
      let g = own(false); while (g === 'held' || (begun && g === 'soon')) { await new Promise((r) => setTimeout(r, 200)); this.host.check(); g = own(false); }
      if (!g || g === 'soon') return null;
      const of = g, f = new Final6(this.card, { ...this.host, turn: async () => { await this.host.turn(); if (own(true) !== of) throw STOPPED; } }, of, false, look, ask); this.borrows = true;
      try { await f.begin(eye); return await f.tile(0, 0, f.width, f.height); } catch (e) { if (e !== STOPPED) throw e; } finally { f.free(false); this.borrows = false; }
    }
  }
  /** How many are asked for and not made yet (tests). */
  get asked(): number { return this.waiting; }
  private drop(): void { clearTimeout(this.away); if (!this.card.gl.isContextLost()) this.galaxy?.free(); this.galaxy = null; }
}
