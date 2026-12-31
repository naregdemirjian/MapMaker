// The ground of a galaxy's 2D map kept as a picture while the map is moved (D3051). Where drawing it takes longer than a frame
// has (no graphics card, or a weak one), a move only shifts that picture, and no more is drawn than the strips that come in
// sight; nearer, farther or turned it is stretched. Once the map rests its ground is drawn anew. How the map's view uses it:
// galaxy-map-view.ts.
import type { MapWindow } from './galaxy-map-ground.ts';

/** Where a picture that was drawn for one window lies in another: what a canvas is set to, for it to be laid there about its own middle. */
export function laidIn(p: MapWindow, w: MapWindow): [number, number, number, number, number, number] {
  const s = p.ly / w.ly, t = w.turn - p.turn, a = s * Math.cos(t), b = s * Math.sin(t), dx = (p.at[0] - w.at[0]) / w.ly, dy = (p.at[1] - w.at[1]) / w.ly, c = Math.cos(w.turn), n = Math.sin(w.turn);
  return [a, b, -b, a, w.width / 2 + dx * c + dy * n, w.height / 2 + dx * n - dy * c];
}
/** What comes in sight when a picture of `w` by `h` pixels is shifted by whole pixels (to the right, down): boxes that do not lie on one another (left, top, width, height). */
export function comesInSight(dx: number, dy: number, w: number, h: number): Array<[number, number, number, number]> {
  const x = Math.min(Math.abs(dx), w), y = Math.min(Math.abs(dy), h), out: Array<[number, number, number, number]> = []; if (x) out.push([dx > 0 ? 0 : w - x, 0, x, h]); if (y && x < w) out.push([dx > 0 ? x : 0, dy > 0 ? 0 : h - y, w - x, y]); return out;
}

/** Whether a picture drawn for one window covers all of another. */
export function covers(p: MapWindow, w: MapWindow): boolean {
  const [a, b, , , x, y] = laidIn(p, w), s = a * a + b * b; return [[0, 0], [w.width, 0], [0, w.height], [w.width, w.height]].every(([u, v]) => { const q = u - x, r = v - y; return Math.abs(q * a + r * b) / s < p.width / 2 + 0.1 && Math.abs(r * a - q * b) / s < p.height / 2 + 0.1; });
}

/** A ground kept: what it shows (`of`), the window it was drawn for, how sharp it is where it is least so (1: as sharp as it gets; a half: drawn half as large). */
export interface Plate { on: OffscreenCanvas; of: string; w: MapWindow; fine: number }
type Draws = OffscreenCanvasRenderingContext2D;

/** The window round another, square and a quarter as sharp, that covers it however it is turned, and moved by a sixth of its breadth or stepped back a little besides. */
export const roundOf = (w: MapWindow): MapWindow => { const side = Math.ceil((1.3 * Math.hypot(w.width, w.height)) / 4); return { ...w, width: side, height: side, ly: 4 * w.ly, size: w.size / 4 }; };
/** Whether a picture covers all that a window sees when it is turned where it is. */
export const goesRound = (p: MapWindow, w: MapWindow): boolean => { const d = Math.hypot(w.width, w.height) * w.ly, x = p.at[0] - w.at[0], y = p.at[1] - w.at[1]; return p.ly <= 4.01 * w.ly && Math.hypot(x, y) + d / 2 <= (Math.min(p.width, p.height) * p.ly) / 2; };

/** The pictures of one map's ground: the latest; for what that does not reach what lies round it, and the latest that shows the whole galaxy. */
export class MapPlates {
  now: Plate | null = null; whole: Plate | null = null; private round: Plate | null = null; private spare: OffscreenCanvas | null = null;
  private empty(w: number, h: number): Draws { const c = this.spare ?? new OffscreenCanvas(w, h), x = c.getContext('2d')!; this.spare = null; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); } return x; }
  private set(p: Plate): Plate { if (this.now && this.now !== this.whole) this.spare = this.now.on; return (this.now = p); }
  /** Keeps a ground: `draw` lays it on an empty canvas. `whole`: it shows the whole galaxy, and is kept for that too. */
  keep(of: string, w: MapWindow, fine: number, draw: (x: Draws) => void, whole = false): Plate {
    const x = this.empty(w.width, w.height); draw(x); const p = this.set({ on: x.canvas, of, w, fine }); if (whole) this.whole = p; return p;
  }
  /** Whether what lies round a window is kept; keeps it (`draw`: lays it on an empty canvas of `roundOf`'s measure). */
  hasRound(of: string, w: MapWindow): boolean { return this.round?.of === of && goesRound(this.round.w, w); }
  keepRound(of: string, w: MapWindow, draw: (x: Draws) => void): void { const on = this.round?.on.width === w.width ? this.round.on : new OffscreenCanvas(w.width, w.height), x = on.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w.width, w.height); draw(x); this.round = { on, of, w, fine: 1 }; }
  /** Shifts the latest by whole pixels; `draw` lays what comes in sight, a box of its window as it is now, and tells how sharp. */
  shift(dx: number, dy: number, draw: (x: Draws, w: MapWindow, box: readonly [number, number, number, number]) => number): Plate {
    const p = this.now!, { width: W, height: H, ly, turn } = p.w, x = this.empty(W, H), c = Math.cos(turn), n = Math.sin(turn), w: MapWindow = { ...p.w, at: [p.w.at[0] - (dx * c + dy * n) * ly, p.w.at[1] - (dx * n - dy * c) * ly] };
    x.globalCompositeOperation = 'copy'; x.drawImage(p.on, dx, dy); x.globalCompositeOperation = 'source-over'; return this.set({ ...p, on: x.canvas, w, fine: Math.min(p.fine, ...comesInSight(dx, dy, W, H).map((box) => draw(x, w, box))) });
  }
  /** Lays the latest on a canvas, stretched and turned to another window, and round it what is kept of that (the whole galaxy's, where the other does not reach). Not (false) where they do not cover it, or where one of them would be less sharp there than `least` (`round`: what lies round them, than that). `sky`: round the whole galaxy there is nothing but this colour ('': but what is there already). */
  lay(ctx: CanvasRenderingContext2D, of: string, w: MapWindow, least: number, sky?: string, round = least): boolean {
    const ends = sky !== undefined, good = (q: Plate | null, so = least): Plate | null => (q?.of === of && q.fine * w.ly >= so * q.w.ly ? q : null), whole = good(this.whole), p = good(this.now) ?? (ends ? whole : null), near = ends ? null : good(this.round, round), all = near && covers(near.w, w) ? near : whole, alone = !!p && covers(p.w, w); if (!p || !(alone || (all && (ends || covers(all.w, w))))) return false;
    const { width: W, height: H } = w, m = laidIn(p.w, w), [a, b] = m, u = p.w.width / 2, v = p.w.height / 2; if (a === 1 && !b) { m[4] = u + Math.round(m[4] - u); m[5] = v + Math.round(m[5] - v); } ctx.save(); ctx.imageSmoothingQuality = 'low';
    if (!alone && sky) { ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H); }
    if (!alone && all && all !== p) {
      // (only where the latest does not lie: it may let the sheet through)
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(0, 0, W, H); [[1 - u, 1 - v], [u - 1, 1 - v], [u - 1, v - 1], [1 - u, v - 1]].forEach(([q, r], i) => ctx[i ? 'lineTo' : 'moveTo'](a * q - b * r + m[4], b * q + a * r + m[5])); ctx.closePath(); ctx.clip('evenodd');
      ctx.setTransform(...laidIn(all.w, w)); ctx.drawImage(all.on, -all.w.width / 2, -all.w.height / 2); ctx.restore();
    }
    ctx.setTransform(...m); ctx.drawImage(p.on, -u, -v); ctx.restore(); return true;
  }
  /** (D3074) Where the whole galaxy was in sight there is nothing of it beyond that picture: moved, nearer or turned it is laid as it is, whatever comes in sight round it; there is what lay there already, or (`beyond`) what is kept of what a design draws there, as rough as that is. Not (false) where there is no such picture, or it is less sharp than `least`. */
  goes(ctx: CanvasRenderingContext2D, of: string, w: MapWindow, least: number, beyond: boolean): boolean { return beyond ? !!this.now && this.now === this.whole && this.lay(ctx, of, w, least, undefined, 0) : this.lay(ctx, of, w, least, ''); }
}
