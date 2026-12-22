// Shadows, glows and outlines round things (D7002). Two ways to the same picture. `Casts`: on canvases the size of the
// frame, for countries, areas and lines: their shape painted once, grown, coloured, blurred, moved, and cut out where
// they themselves lie. `ThingPictures`: for what is small and there by the hundred (cities, people, points, names): what
// surrounds one drawn into a small picture, kept, and laid under every one alike.
import { castOf, shadowOffset, type Effect } from './country-look.ts';

type Ctx = CanvasRenderingContext2D;
type Box = readonly [number, number, number, number];

/** How far an effect reaches from its thing, in pixels of a 1920-wide frame. */
export function reachOf(e: Effect): number {
  const sh = castOf(e);
  return sh ? sh.distance + sh.spread + 1.5 * sh.blur + 2 : e.kind === 'stroke' ? e.width + 2 : 0;
}

/** Where copies of a shape go to grow it by `r` pixels: rings close enough together that thin shapes leave no holes. */
export function growSteps(r: number, thin: boolean): Array<[number, number]> {
  const out: Array<[number, number]> = [[0, 0]];
  if (r <= 0) return out;
  const rings = thin ? Math.min(6, Math.ceil(r / 1.5)) : 1;
  for (let i = 1; i <= rings; i++) {
    const q = (r * i) / rings, n = Math.max(8, Math.min(24, Math.ceil((2 * Math.PI * q) / 2)));
    for (let k = 0; k < n; k++) out.push([q * Math.cos((2 * Math.PI * k) / n), q * Math.sin((2 * Math.PI * k) / n)]);
  }
  return out;
}

/** The shape on `sil` (within `box`) laid on `target` in one colour: grown by `grow`, softened by `blur`, moved by `dx, dy`. `tmp` is used up. */
function layGrown(target: Ctx, sil: CanvasImageSource, tmp: Ctx, box: Box, o: { color: string; opacity: number; grow: number; blur: number; dx: number; dy: number; thin: boolean }): void {
  const [x, y, w, h] = box;
  if (w <= 0 || h <= 0) return;
  for (const [sx, sy] of growSteps(o.grow, o.thin)) tmp.drawImage(sil, x, y, w, h, x + sx, y + sy, w, h);
  tmp.globalCompositeOperation = 'source-in';
  tmp.fillStyle = o.color;
  tmp.fillRect(x, y, w, h);
  tmp.globalCompositeOperation = 'source-over';
  target.save();
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.globalAlpha *= o.opacity;
  if (o.blur > 0) target.filter = `blur(${(o.blur / 2).toFixed(2)}px)`;
  target.drawImage(tmp.canvas, x, y, w, h, x + o.dx, y + o.dy, w, h);
  target.restore();
}

/** Canvases the size of the frame for what things cast; only the part in use is cleared and painted. */
export class Casts {
  private bufs: OffscreenCanvas[] = [];

  /** The `i`-th canvas, the size of `c`, cleared within `box` and drawn on only there; in `c`'s place on the map when `placed`. */
  canvas(i: number, c: Ctx, box: Box, placed = false): Ctx {
    const W = c.canvas.width, H = c.canvas.height;
    let b = this.bufs[i];
    if (!b || b.width !== W || b.height !== H) b = this.bufs[i] = new OffscreenCanvas(W, H);
    const g = b.getContext('2d') as unknown as Ctx;
    g.reset();
    g.beginPath();
    g.rect(box[0], box[1], box[2], box[3]);
    g.clip();
    if (placed) g.setTransform(c.getTransform());
    return g;
  }

  /** What a shadow or a glow of the shape on `sil` looks like, laid on `target`. `u`: pixels to a pixel of a 1920-wide frame. */
  cast(target: Ctx, sil: Ctx, e: Effect, u: number, box: Box, thin = false): void {
    const sh = castOf(e);
    if (!sh) return;
    const [dx, dy] = shadowOffset(sh, u);
    layGrown(target, sil.canvas, this.canvas(2, sil, box), box, { color: sh.color, opacity: sh.opacity, grow: sh.spread * u, blur: sh.blur * u, dx, dy, thin });
  }

  /** A line `width` pixels wide round the shape on `sil`, laid on `target`. */
  line(target: Ctx, sil: Ctx, color: string, opacity: number, width: number, box: Box, thin = false): void {
    layGrown(target, sil.canvas, this.canvas(2, sil, box), box, { color, opacity, grow: width, blur: 0, dx: 0, dy: 0, thin });
  }

  /** Takes the shape on `by` out of `g`. */
  cut(g: Ctx, by: Ctx, box: Box): void {
    const [x, y, w, h] = box;
    if (w <= 0 || h <= 0) return;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(by.canvas, x, y, w, h, x, y, w, h);
    g.restore();
  }

  /** Lays one canvas on another, pixel for pixel. */
  lay(target: Ctx, from: Ctx, box: Box, opacity = 1): void {
    const [x, y, w, h] = box;
    if (w <= 0 || h <= 0) return;
    target.save();
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.globalAlpha = opacity;
    target.drawImage(from.canvas, x, y, w, h, x, y, w, h);
    target.restore();
  }
}

/** The pictures kept hold this many pixels at most (some 60 MB); the longest unused go first. */
const MOST_PIXELS = 15_000_000;

export class ThingPictures {
  private kept = new Map<string, OffscreenCanvas>();
  private pixels = 0;
  /** For tests: pictures made. */
  made = 0;

  /**
   * What `effects` draw round a thing, laid on `ctx` under it at x, y. `paint` draws the thing about 0, 0 as `ctx` would;
   * `half`: how far it reaches from there each way; `key`: tells two things that look different apart.
   */
  under(ctx: Ctx, key: string, effects: Effect[], x: number, y: number, half: readonly [number, number], u: number, paint: (c: Ctx) => void): void {
    if (!effects.length) return;
    const m = ctx.getTransform(), k = Math.hypot(m.a, m.b) || 1, U = u * k;
    const id = `${key}|${m.a.toFixed(3)},${m.b.toFixed(3)},${m.c.toFixed(3)},${m.d.toFixed(3)}|${U.toFixed(3)}|${half[0].toFixed(1)},${half[1].toFixed(1)}|${JSON.stringify(effects)}`;
    let pic = this.kept.get(id);
    if (pic) { this.kept.delete(id); this.kept.set(id, pic); }
    else {
      const pad = Math.max(...effects.map(reachOf)) * U + 3;
      const w = Math.min(4096, 2 * Math.ceil((half[0] * Math.abs(m.a) + half[1] * Math.abs(m.c)) + pad)), h = Math.min(4096, 2 * Math.ceil((half[0] * Math.abs(m.b) + half[1] * Math.abs(m.d)) + pad));
      const make = () => new OffscreenCanvas(w, h).getContext('2d') as unknown as Ctx;
      const sil = make(), out = make();
      sil.setTransform(m.a, m.b, m.c, m.d, w / 2, h / 2);
      paint(sil);
      const box: Box = [0, 0, w, h];
      for (const e of effects) {
        const sh = castOf(e);
        if (sh) { const [dx, dy] = shadowOffset(sh, U); layGrown(out, sil.canvas, make(), box, { color: sh.color, opacity: sh.opacity, grow: sh.spread * U, blur: sh.blur * U, dx, dy, thin: true }); }
      }
      // (Outlines over shadows and glows, the wider ones first, so that each is seen.)
      for (const e of effects.flatMap((q) => (q.kind === 'stroke' && q.on && q.width > 0 && q.opacity > 0 ? [q] : [])).sort((a, b) => b.width - a.width)) layGrown(out, sil.canvas, make(), box, { color: e.color, opacity: e.opacity, grow: e.width * U, blur: 0, dx: 0, dy: 0, thin: true });
      pic = out.canvas as unknown as OffscreenCanvas;
      this.made++;
      this.kept.set(id, pic);
      this.pixels += w * h;
      for (const [old, p] of this.kept) { if (this.pixels <= MOST_PIXELS || old === id) break; this.kept.delete(old); this.pixels -= p.width * p.height; }
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.shadowBlur = 0;
    ctx.drawImage(pic, m.a * x + m.c * y + m.e - pic.width / 2, m.b * x + m.d * y + m.f - pic.height / 2);
    ctx.restore();
  }
}
