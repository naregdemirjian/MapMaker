// Small pictures of the galaxies of look 6 (D3014): a map's card, the gallery, a poster's preview, a galaxy's face from
// above. Each is the map's own picture made small: drawn as large as a map shows it, so that everything that has a size
// in pixels there goes with it, then every pixel of the small one the mean of those it covers. They are of a smaller
// galaxy of their own (a pixel holds hundreds of its cells either way), made beside the map's view in the slices it
// leaves, one after the other, and let go of when no more are asked for.
import type { Card6 } from './galaxy6-card.ts';
import { Final6, type FinalAsk6, type FinalHost6 } from './galaxy6-final.ts';
import type { Eye6, Look6 } from './galaxy6-photo.ts';
import type { Plan6 } from './galaxy6-plan.ts';
import { FIRST_HIGH, type Galaxy6, MOST_PIXELS } from './galaxy6-ready.ts';

/** So long after the last picture its galaxy is let go of (ms). */
const KEPT_MS = 20e3;

/** How many times as large a small picture is drawn: as a map would show it, in whole numbers. */
export const drawnLarger = (w: number, h: number): number => Math.max(1, Math.min(Math.ceil(FIRST_HIGH / Math.min(w, h)), Math.floor(Math.sqrt(MOST_PIXELS / (w * h)))));
/** A picture `by` times smaller: each pixel the mean of those it covers (their colour by how much of it there is, where some are see-through). */
export function shrunk(px: Uint8ClampedArray, w: number, h: number, by: number): Uint8ClampedArray<ArrayBuffer> {
  const W = Math.floor(w / by), H = Math.floor(h / by), out = new Uint8ClampedArray(4 * W * H), n = by * by;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < by; j++) for (let i = 0, k = 4 * ((y * by + j) * w + x * by); i < by; i++, k += 4) { const o = px[k + 3]; r += o * px[k]; g += o * px[k + 1]; b += o * px[k + 2]; a += o; }
    const k = 4 * (y * W + x); if (a) { out[k] = r / a; out[k + 1] = g / a; out[k + 2] = b / a; out[k + 3] = a / n; }
  }
  return out;
}

export class Small6 {
  private card: Card6; private host: FinalHost6; private make: (key: string, plan: Plan6) => Galaxy6;
  private galaxy: Galaxy6 | null = null; private last: Promise<unknown> = Promise.resolve(); private waiting = 0; private away: ReturnType<typeof setTimeout> | undefined;
  constructor(card: Card6, host: FinalHost6, make: (key: string, plan: Plan6) => Galaxy6) { this.card = card; this.host = host; this.make = make; }
  /** A galaxy's picture from a camera (its size as drawn: `by` times the small one's), made small. */
  picture(key: string, plan: Plan6, eye: Eye6, look: Look6, ask: FinalAsk6, by: number): Promise<{ w: number; h: number; px: Uint8ClampedArray<ArrayBuffer> }> {
    this.waiting++; clearTimeout(this.away);
    const next = this.last.then(async () => {
      this.host.check(); if (this.galaxy && (this.galaxy.key !== key || this.galaxy.error)) this.drop();
      const f = new Final6(this.card, this.host, (this.galaxy ??= this.make(key, plan)), false, look, ask);
      try { await f.begin(eye); return { w: Math.floor(f.width / by), h: Math.floor(f.height / by), px: shrunk(await f.tile(0, 0, f.width, f.height), f.width, f.height, by) }; }
      catch (e) { f.free(); this.drop(); throw e; } finally { f.free(); }
    }).finally(() => { if (!--this.waiting) this.away = setTimeout(() => this.drop(), KEPT_MS); });
    this.last = next.catch(() => undefined); return next;
  }
  private drop(): void { clearTimeout(this.away); if (!this.card.gl.isContextLost()) this.galaxy?.free(); this.galaxy = null; }
}
