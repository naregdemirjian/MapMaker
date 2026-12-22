// The pictures of a slow example kept (D7003): a change of hundreds of lands takes longer to draw than a moment of its
// loop lasts. Each moment is drawn once, every eighth first, then those between, and played from what is there: soon
// smooth, whatever it costs to draw.
export const SLOW_MS = 24;
/** At most so many bytes of pictures; larger ones are kept a little smaller. */
const ROOM = 240e6;

/** The moments of a loop kept: 30 a second, fewer when it is long. */
export const momentsOf = (length: number): number => Math.max(2, Math.ceil(length * Math.max(10, Math.min(30, 90 / length))));
/** The order they are drawn in: the ends, every eighth, then between. */
export function orderOf(n: number): number[] {
  const out = [0, n], had = new Set(out);
  for (const step of [8, 4, 2, 1]) for (let i = 0; i <= n; i += step) if (!had.has(i)) { had.add(i); out.push(i); }
  return out;
}

export class KeptFrames {
  private sig = '';
  private n = 0;
  private scale = 1;
  private frames = new Map<number, HTMLCanvasElement>();
  private order: number[] = [];
  private free = 0;

  /** For this example, look and size; whatever was kept for another is let go. */
  use(sig: string, length: number, w: number, h: number): void {
    if (sig === this.sig) return;
    this.clear();
    this.sig = sig; this.n = momentsOf(length); this.order = orderOf(this.n);
    this.scale = Math.min(1, Math.sqrt(ROOM / ((this.n + 1) * w * h * 4)));
  }
  clear(): void { for (const c of this.frames.values()) c.width = c.height = 0; this.frames.clear(); this.sig = ''; }
  get share(): number { return this.sig ? this.frames.size / (this.n + 1) : 0; }

  /** The picture of the moment nearest (0 to 1 of the loop), of those there are; its number, to tell whether it is another. */
  at(share: number): { i: number; pic: HTMLCanvasElement } | null {
    const want = Math.round(share * this.n);
    for (let d = 0; d <= this.n; d++) for (const i of [want - d, want + d]) { const pic = this.frames.get(i); if (pic) return { i, pic }; }
    return null;
  }
  /** Draws one more (the one wanted when there is none at all), leaving the page time between two; how long it took (0: none drawn). `soft` (D7007): drawn at once as small as it is kept, at most so much of its size (the third thing `draw` is told). */
  more(share: number, w: number, h: number, draw: (c: HTMLCanvasElement, share: number, size: number) => void, soft = 1): number {
    if (this.frames.size > this.n || performance.now() < this.free) return 0;
    let i = this.frames.size ? -1 : Math.round(share * this.n);
    while (i < 0 || this.frames.has(i)) { const next = this.order.shift(); if (next === undefined) return 0; i = next; }
    const t0 = performance.now(), full = document.createElement('canvas'), size = soft < 1 ? Math.min(soft, this.scale) : 1;
    full.width = Math.round(w * size); full.height = Math.round(h * size);
    draw(full, i / this.n, size);
    let pic = full;
    if (size === 1 && this.scale < 1) {
      pic = document.createElement('canvas'); pic.width = Math.round(w * this.scale); pic.height = Math.round(h * this.scale);
      pic.getContext('2d')!.drawImage(full, 0, 0, pic.width, pic.height); full.width = full.height = 0;
    }
    this.frames.set(i, pic);
    const now = performance.now();
    this.free = now + Math.min(120, (now - t0) / 2);
    return now - t0;
  }
}
