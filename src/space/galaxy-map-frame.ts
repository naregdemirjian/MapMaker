// What the frame of a galaxy's 2D map can tell (D3063): where the lines of bearing round the galaxy's middle, and the rings of
// distance, cross the edge of the sheet, as the degrees stand round the edge of a polar chart; a circle of degrees round the
// galaxy itself; and small charts drawn beside it. Each design draws them with its own hand. Plain drawing on a canvas.
import { sight } from './galaxy-map-grid.ts';
import { type Ctx } from './galaxy-map-sheet.ts';
import type { Marked } from './galaxy-map-design.ts';

/** How a map lies: where the galaxy's middle is seen (pixels), how the map is turned (radians, clockwise). */
export interface Lies { middle: readonly [number, number]; turn: number }
/** A box (pixels: left, top, right, bottom). */
export type Edge = readonly [number, number, number, number];
/** A place on a box's edge: which side (0: top, then round to the right: right, foot, left), where, and what is told there (a bearing in degrees, from the right round to the left; or a distance). */
export interface Crossing { side: 0 | 1 | 2 | 3; x: number; y: number; at: number }

const RAD = Math.PI / 180;
/** Steps of a circle of degrees, the coarsest first. */
const STEPS = [90, 45, 30, 15, 10, 5, 2, 1, 0.5, 0.25, 0.1, 0.05, 0.02, 0.01] as const;
const sidesOf = ([l, t, r, b]: Edge): Array<readonly [number, number, number, number]> => [[l, t, r, t], [r, t, r, b], [r, b, l, b], [l, b, l, t]];
/** How many pixels a degree is along an edge where it is least. */
export function leastDegree(o: Lies, e: Edge): number {
  const [mx, my] = o.middle; let least = Infinity; for (const [ax, ay, bx, by] of sidesOf(e)) { const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); if (!l) continue; const t = Math.max(0, Math.min(1, ((mx - ax) * dx + (my - ay) * dy) / (l * l))), near = Math.hypot(ax + t * dx - mx, ay + t * dy - my), off = Math.abs((mx - ax) * dy - (my - ay) * dx) / l; least = Math.min(least, off < 1 ? Infinity : (RAD * near * near) / off); } return least;
}
/** The finest step of degrees whose marks stand no closer than so many pixels (`of`: only steps that this is a multiple of). */
export const degreeStep = (px: number, least: number, of = 360): number => { let best = 90; for (const s of STEPS) { const n = of / s; if (px * s >= least && Math.abs(n - Math.round(n)) < 1e-6) best = s; } return best; };
/** Where the lines of bearing cross a box's edge, every so many degrees. */
export function bearingsOn(o: Lies, e: Edge, each: number): Crossing[] {
  const [mx, my] = o.middle, out: Crossing[] = [];
  sidesOf(e).forEach(([ax, ay, bx, by], side) => {
    const a0 = Math.atan2(ay - my, ax - mx), a1 = Math.atan2(by - my, bx - mx), by_ = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)); if (Math.abs(by_) < 1e-9) return;
    // (a bearing runs the other way round than the canvas's angles)
    const d0 = (o.turn - a0) / RAD, d1 = d0 - by_ / RAD, from = Math.min(d0, d1), to = Math.max(d0, d1); if ((to - from) / each > 4000) return;
    for (let i = Math.ceil(from / each - 1e-9); i * each <= to + 1e-9; i++) { const a = o.turn - i * each * RAD, c = Math.cos(a), s = Math.sin(a), far = side % 2 ? (ax - mx) / c : (ay - my) / s; if (!(far > 0)) continue; out.push({ side: side as Crossing['side'], x: side % 2 ? ax : mx + far * c, y: side % 2 ? my + far * s : ay, at: (((i * each) % 360) + 360) % 360 }); }
  }); return out;
}
/** Where rings round the middle, every so many pixels, cross a box's edge (`at`: which ring), no more than `most` of them. */
export function ringsOn(o: Lies, e: Edge, each: number, most: number): Crossing[] {
  const [mx, my] = o.middle, out: Crossing[] = [];
  sidesOf(e).forEach(([ax, ay, bx, by], side) => {
    const flat = side % 2 === 0, off = flat ? ay - my : ax - mx, from = Math.min(flat ? ax - mx : ay - my, flat ? bx - mx : by - my), to = Math.max(flat ? ax - mx : ay - my, flat ? bx - mx : by - my), near = Math.hypot(off, Math.max(0, from, -to)), far = Math.hypot(off, Math.max(Math.abs(from), Math.abs(to)));
    for (let i = Math.max(1, Math.ceil(near / each)); i <= most && i * each <= far; i++) { const h = Math.sqrt(Math.max(0, (i * each) ** 2 - off * off)); for (const s of h > 0.5 ? [-h, h] : [h]) if (s >= from && s <= to) out.push({ side: side as Crossing['side'], x: flat ? mx + s : ax, y: flat ? ay : my + s, at: i }); }
  }); return out;
}
/** A degree as it is written: 45°, 7.5°. */
export const saysDegree = (d: number, each = 1): string => `${each < 1 ? d.toFixed(each < 0.1 ? 2 : 1) : Math.round(d)}°`;

/** Ticks along a circle round the middle: every so many degrees from so far outside it to so far (pixels), as wide and strong as told; only what is in sight. Where a coarser row has one, a finer has none. */
export function dial(o: Pick<Marked, 'ctx' | 'middle' | 'width' | 'height' | 'turn' | 'size'>, r: number, rows: ReadonlyArray<{ each: number; from: number; to: number; width: number }>): void {
  const { ctx, middle: [mx, my], turn, size: k } = o, { near, far, from, to } = sight(o); if (r + 40 * k < near || r - 40 * k > far) return;
  rows.forEach((q, n) => {
    if (RAD * r * q.each < 2.6 * k) return; ctx.lineWidth = q.width * k; ctx.beginPath(); const over = rows.slice(n + 1).map((p) => p.each).filter((e) => e > q.each);
    for (let i = Math.ceil(from / RAD / q.each - 1e-6); i * q.each * RAD <= to + 1e-9; i++) { const d = i * q.each; if (over.some((e) => Math.abs(d / e - Math.round(d / e)) < 1e-6)) continue; const a = turn - d * RAD, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(mx + (r + q.from * k) * c, my + (r + q.from * k) * s); ctx.lineTo(mx + (r + q.to * k) * c, my + (r + q.to * k) * s); } ctx.stroke();
  });
}
/** Words round a circle, upright to the reader, at a bearing: turned with the circle, so that they are never upside down. */
export function onDial(o: Pick<Marked, 'ctx' | 'middle' | 'turn'>, r: number, d: number, text: string): [number, number] {
  const { ctx, middle: [mx, my], turn } = o, a = turn - d * RAD, x = mx + r * Math.cos(a), y = my + r * Math.sin(a); ctx.save(); ctx.translate(x, y); ctx.rotate(a + (Math.sin(a) > 0.02 ? -Math.PI / 2 : Math.PI / 2)); ctx.fillText(text, 0, 0); ctx.restore(); return [x, y];
}

/** A small chart's frame: where a value lies in it. */
export interface Plot { l: number; t: number; w: number; h: number; x(v: number): number; y(v: number): number }
/** A plot in a box: across from `x0` to `x1`, up from `y0` to `y1` (`logs`: by powers of ten). */
export function plotIn(l: number, t: number, w: number, h: number, [x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], logs = false): Plot { const v = logs ? Math.log10 : (q: number) => q, a = v(y0), b = v(y1); return { l, t, w, h, x: (q) => l + ((q - x0) / (x1 - x0)) * w, y: (q) => t + h - ((v(logs ? Math.max(q, 1e-12) : q) - a) / (b - a)) * h }; }
/** A curve through values in a plot, cut off at its edges. */
export function curveIn(ctx: Ctx, p: Plot, values: ArrayLike<number>, at: (i: number) => number): void {
  let on = false; ctx.beginPath(); for (let i = 0; i < values.length; i++) { const x = p.x(at(i)); if (x < p.l - 0.5 || x > p.l + p.w + 0.5) { on = false; continue; } const y = Math.max(p.t, Math.min(p.t + p.h, p.y(values[i]))); if (on) ctx.lineTo(x, y); else ctx.moveTo(x, y); on = true; }
}
