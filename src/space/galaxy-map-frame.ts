// What a design of a galaxy's 2D map can tell round it and over it (D3063): where the lines of bearing round the galaxy's middle,
// the rings of distance, and steps of distance across and up the sheet meet its edge; which way a place out of sight lies; a
// circle of degrees round the galaxy itself; the lines of what was measured of it, with their values; and small charts drawn
// beside it. Each design draws them with its own hand. Plain drawing on a canvas.
import type { Marked } from './galaxy-map-design.ts';
import type { GalaxyFacts } from './galaxy-map-facts.ts';
import { softPath } from './galaxy-map-flat.ts';
import { sight } from './galaxy-map-grid.ts';
import { type Ctx } from './galaxy-map-sheet.ts';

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
/** Where whole steps of distance from the galaxy's middle, measured across the sheet and up it, meet a box's edges (`at`: how many steps, to the right and upwards more than 0). */
export function stepsOn(o: Lies, [l, t, r, b]: Edge, each: number): Crossing[] {
  const [mx, my] = o.middle, out: Crossing[] = [];
  for (let i = Math.ceil((l - mx) / each); i * each <= r - mx; i++) out.push({ side: 0, x: mx + i * each, y: t, at: i }, { side: 2, x: mx + i * each, y: b, at: i });
  for (let i = Math.ceil((my - b) / each); i * each <= my - t; i++) out.push({ side: 3, x: l, y: my - i * each, at: i }, { side: 1, x: r, y: my - i * each, at: i }); return out;
}
/** Where the lines of a square grid that is turned with the galaxy, every so many pixels from its middle, meet a box's edges (`at`: which line; `up`: it tells how far up a place is, else how far across). On each side those that leave it the more nearly straight. */
export function squaresOn(o: Lies, e: Edge, each: number): Array<Crossing & { up: boolean }> {
  const [mx, my] = o.middle, c = Math.cos(o.turn), s = Math.sin(o.turn), out: Array<Crossing & { up: boolean }> = [];
  sidesOf(e).forEach(([ax, ay, bx, by], side) => {
    const up = (side % 2 === 1) === Math.abs(c) >= Math.abs(s), at = (x: number, y: number): number => (up ? (x - mx) * s - (y - my) * c : (x - mx) * c + (y - my) * s), a = at(ax, ay), b = at(bx, by), from = Math.min(a, b), to = Math.max(a, b); if (to - from < 1e-6 || (to - from) / each > 4000) return;
    for (let i = Math.ceil(from / each - 1e-9); i * each <= to + 1e-9; i++) { const t = (i * each - a) / (b - a); out.push({ side: side as Crossing['side'], x: ax + t * (bx - ax), y: ay + t * (by - ay), at: i, up }); }
  }); return out;
}
/** Where on a box's edge the straight way from its middle to a place beyond it leaves it (null: the place is in the box). */
export function wayOut([l, t, r, b]: Edge, x: number, y: number): { x: number; y: number; side: Crossing['side']; dx: number; dy: number } | null {
  if (x >= l && x <= r && y >= t && y <= b) return null; const cx = (l + r) / 2, cy = (t + b) / 2, dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), u = Math.abs(dx) / (r - l), v = Math.abs(dy) / (b - t), far = 0.5 / Math.max(u, v);
  return { x: cx + dx * far, y: cy + dy * far, side: u > v ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0, dx: dx / d, dy: dy / d };
}
/** Which way a place lies from another, as the degrees round a galaxy count: from the right round to the left. */
export const bearingOf = (dx: number, dy: number): number => ((Math.atan2(dy, dx) / RAD) % 360 + 360) % 360;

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

/** Boxes along a ring round the galaxy's middle (its radius and half its width, pixels), for no name to lie on it (`MapDesign.taken`). */
export function ringBoxes(r: number, half: number, k: number): Array<readonly [number, number, number, number, number]> {
  const n = r < 12000 * k ? Math.ceil((2 * Math.PI * r) / (18 * k)) : 0; return Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n, x = r * Math.cos(a), y = r * Math.sin(a); return [x - half, y - half, x + half, y + half, 1e9] as const; });
}

/** A small chart's frame: where a value lies in it. */
export interface Plot { l: number; t: number; w: number; h: number; x(v: number): number; y(v: number): number }
/** A plot in a box: across from `x0` to `x1`, up from `y0` to `y1` (`logs`: by powers of ten). */
export function plotIn(l: number, t: number, w: number, h: number, [x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], logs = false): Plot { const v = logs ? Math.log10 : (q: number) => q, a = v(y0), b = v(y1); return { l, t, w, h, x: (q) => l + ((q - x0) / (x1 - x0)) * w, y: (q) => t + h - ((v(logs ? Math.max(q, 1e-12) : q) - a) / (b - a)) * h }; }
/** A curve through values in a plot, cut off at its edges. */
export function curveIn(ctx: Ctx, p: Plot, values: ArrayLike<number>, at: (i: number) => number): void {
  let on = false; ctx.beginPath(); for (let i = 0; i < values.length; i++) { const x = p.x(at(i)); if (x < p.l - 0.5 || x > p.l + p.w + 0.5) { on = false; continue; } const y = Math.max(p.t, Math.min(p.t + p.h, p.y(values[i]))); if (on) ctx.lineTo(x, y); else ctx.moveTo(x, y); on = true; }
}

/** What was measured, as lines: those of equal light and the arms' crests (light-years; made once). */
export interface MeasuredLines { levels: Array<{ value: number; path: Path2D }>; arms: Path2D[] }
const made = new WeakMap<GalaxyFacts, MeasuredLines>();
export function linesOf(f: GalaxyFacts): MeasuredLines {
  let q = made.get(f); if (q) return q; const open = (l: ArrayLike<number>): Path2D => { const p = new Path2D(), n = l.length / 2; p.moveTo(l[0], l[1]); for (let i = 1; i < n - 1; i++) p.quadraticCurveTo(l[2 * i], l[2 * i + 1], (l[2 * i] + l[2 * i + 2]) / 2, (l[2 * i + 1] + l[2 * i + 3]) / 2); p.lineTo(l[2 * n - 2], l[2 * n - 1]); return p; };
  made.set(f, q = { levels: f.levels.map((l) => ({ value: l.value, path: softPath(l.rings, 1) })), arms: f.arms.map((a) => open(a.line)) }); return q;
}
/** (D3067) The whole galaxy in small, turned as the map is, its middle at a place and so large (pixels): its edge, its lines of equal light and its arms; and which part of it is in sight in a window so wide and high, at so many pixels a light-year. */
export function inSmall(ctx: Ctx, said: { facts?: GalaxyFacts | null; radius?: number; at?: readonly [number, number]; turn?: number }, [cx, cy, r]: readonly [number, number, number], w: { width: number; height: number; scale: number }, k: number, hand: { edge: string; level(i: number): string; arm: string; sight: string; shade?: string }): void {
  const { facts: f, radius, at, turn = 0 } = said; if (!radius || !at) return; const S = r / radius, c = Math.cos(turn), s = Math.sin(turn); ctx.save(); ctx.lineJoin = 'round';
  if (f) { const lines = linesOf(f), px = k / S; ctx.save(); ctx.transform(S * c, S * s, S * s, -S * c, cx, cy); lines.levels.forEach(({ path }, i) => { if (i % 2) return; ctx.strokeStyle = hand.level(i); ctx.lineWidth = 0.7 * px; ctx.stroke(path); }); ctx.strokeStyle = hand.arm; f.arms.forEach((a, i) => { ctx.lineWidth = (a.great ? 1.3 : 0.8) * px; ctx.stroke(lines.arms[i]); }); ctx.restore(); }
  ctx.strokeStyle = hand.edge; ctx.lineWidth = 0.9 * k; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.stroke();
  // (what is in sight, no smaller than can be seen; cut off at the edge)
  const x = cx + S * (at[0] * c + at[1] * s), y = cy + S * (at[0] * s - at[1] * c), bw = Math.max(5 * k, (w.width / w.scale) * S), bh = Math.max(4 * k, (w.height / w.scale) * S); ctx.beginPath(); ctx.rect(cx - 1.16 * r, cy - 1.16 * r, 2.32 * r, 2.32 * r); ctx.clip(); if (hand.shade) { ctx.fillStyle = hand.shade; ctx.fillRect(x - bw / 2, y - bh / 2, bw, bh); } ctx.strokeStyle = hand.sight; ctx.lineWidth = 1.3 * k; ctx.strokeRect(x - bw / 2, y - bh / 2, bw, bh); ctx.restore();
}
/** Lines of the galaxy's own drawn as wide as told on the screen. */
export function onGalaxy(o: Marked, draw: (px: number) => void): void { const { ctx, scale: S, middle: [mx, my] } = o, c = Math.cos(o.turn), s = Math.sin(o.turn); ctx.save(); ctx.transform(S * c, S * s, S * s, -S * c, mx, my); ctx.lineJoin = 'round'; draw(o.size / S); ctx.restore(); }
/** (D3075) Every third point of a ring round the galaxy's middle, by its bearing (radians; made once). */
const ways = new WeakMap<object, { at: Float64Array; of: Int32Array }>();
function waysOf(ring: ArrayLike<number>): { at: Float64Array; of: Int32Array } {
  let q = ways.get(ring); if (q) return q; const l = Array.from({ length: Math.ceil(ring.length / 6) }, (_, i) => [Math.atan2(ring[6 * i + 1], ring[6 * i]), 3 * i] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  ways.set(ring, q = { at: Float64Array.from(l, (v) => v[0]), of: Int32Array.from(l, (v) => v[1]) }); return q;
}
/** Which of these points lies nearest to a bearing, no farther from it than so much, and is good (null: none). */
export function nearestWay(ring: ArrayLike<number>, bearing: number, most: number, good: (i: number) => boolean): number | null {
  const { at, of } = waysOf(ring), n = at.length; if (!n) return null; const want = Math.atan2(Math.sin(bearing), Math.cos(bearing)), off = (i: number): number => { const d = Math.abs(at[((i % n) + n) % n] - want); return Math.min(d, 2 * Math.PI - d); };
  let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (at[m] < want) lo = m + 1; else hi = m; }
  for (let a = lo - 1, b = lo; b - a <= n; ) { const u = off(a), v = off(b), i = u < v ? a-- : b++; if (Math.min(u, v) > most) return null; const p = of[((i % n) + n) % n]; if (good(p)) return p; } return null;
}
/** The values of the lines of equal light, on them, where nothing else stands: one or two on each, about the same bearing from line to line, so that they read as a row. */
export function levelWords(o: Marked, free: (l: number, t: number, r: number, b: number) => boolean, hand: { font: string; ink: string; halo: string; wide: number }): void {
  const { ctx, scale: S, size: k, middle: [mx, my], facts: f, width: W, height: H } = o; if (!f) return; const c = Math.cos(o.turn), s = Math.sin(o.turn), px = (x: number, y: number): [number, number] => [mx + S * (x * c + y * s), my + S * (x * s - y * c)];
  ctx.save(); ctx.font = hand.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const [n, { value, rings }] of f.levels.entries()) {
    const text = saysLevel(value), wide = ctx.measureText(text).width / 2 + 2 * k, half = 6 * k, ring = rings.reduce((a, b) => (b.length > a.length ? b : a)), m = ring.length / 2; let at: [number, number] | null = null;
    for (let q = 0, had = 0; q < 24 && had < 2; q++) {
      // (told round the galaxy, so that a turn changes nothing: a bearing runs the other way round than the canvas's angles)
      const best = nearestWay(ring, -(0.9 + n * 0.13 + (q * Math.PI) / 12), 0.2, (i) => { const [x, y] = px(ring[2 * i], ring[2 * i + 1]); return x >= 0 && y >= 0 && x <= W && y <= H; });
      if (best === null) continue; const [x, y] = px(ring[2 * best], ring[2 * best + 1]); if ((at && Math.hypot(at[0] - x, at[1] - y) < 260 * k) || !free(x - wide, y - half, x + wide, y + half)) continue;
      const [ax, ay] = px(ring[2 * ((best + m - 3) % m)], ring[2 * ((best + m - 3) % m) + 1]), [bx, by] = px(ring[2 * ((best + 3) % m)], ring[2 * ((best + 3) % m) + 1]); let lean = Math.atan2(by - ay, bx - ax); if (Math.cos(lean) < 0) lean += Math.PI; if (Math.abs(Math.sin(lean)) > 0.96) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(lean); ctx.strokeStyle = hand.halo; ctx.lineWidth = hand.wide * k; ctx.strokeText(text, 0, 0); ctx.fillStyle = hand.ink; ctx.fillText(text, 0, 0); ctx.restore(); at = [x, y]; had++;
    }
  } ctx.restore();
}
/** How much light a line of equal light stands for, as it is written on it: 2.5, 16, 630. */
export const saysLevel = (value: number): string => (value < 9 ? value.toFixed(1).replace('.0', '') : String(Number(value.toPrecision(2))));
