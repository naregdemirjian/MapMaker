// The furniture of an old chart (D3068), drawn with a pen and a little watercolour: a title's frame of scrolled leather with a
// ribbon under it, a rose of thirty-two winds with a lily, dividers standing over a scale, a painted shield, a sun with straight
// and waving rays, the net of wind lines that a chart was ruled with, and the old sheet itself. Plain drawing on a canvas, all of it
// from curves and lots.
import { billows, lot, lumps } from '../star-look/chart-marks.ts';
import type { Rgb } from './galaxy-map-design.ts';
import { css, type Ctx } from './galaxy-map-sheet.ts';

/** What it is drawn with: a pixel of the design's; the ink; the ground it is drawn on; its washes, the first the most used. */
export interface Pen { ctx: Ctx; k: number; ink: Rgb; paper: Rgb; washes: readonly Rgb[] }
type Point = readonly [number, number];
const TAU = 2 * Math.PI;

const inked = (p: Pen, width: number, alpha = 1): void => { p.ctx.strokeStyle = css(p.ink, alpha); p.ctx.lineWidth = width * p.k; };
const line = (ctx: Ctx, pts: readonly Point[], closed = false): void => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (closed) ctx.closePath(); };

/** A scroll: a band that rolls itself up, from so far round (radians) inwards, so many times round; its far end wide, its eye a small ball. Shaded on the inner side of each turn. */
export function scroll(p: Pen, x: number, y: number, r: number, from: number, way: 1 | -1, turns: number, wash: Rgb): void {
  const { ctx, k } = p, n = 56, out: Point[] = [], inn: Point[] = [], at = (t: number, ρ: number): Point => { const a = from + way * turns * TAU * t; return [x + ρ * Math.cos(a), y + ρ * Math.sin(a)]; }, far = (t: number): number => r * (1 - 0.8 * t ** 0.8), band = (t: number): number => 0.36 * r * (1 - 0.72 * t);
  for (let i = 0; i <= n; i++) { const t = i / n; out.push(at(t, far(t))); inn.push(at(t, Math.max(0.06 * r, far(t) - band(t)))); }
  ctx.fillStyle = css(p.paper); line(ctx, [...out, ...inn.slice().reverse()], true); ctx.fill(); ctx.fillStyle = css(wash, 0.5); ctx.fill();
  inked(p, 0.55, 0.8); ctx.beginPath(); for (let i = 1; i < n; i++) { const t = i / n, a = at(t, Math.max(0.06 * r, far(t) - band(t))), b = at(t, far(t) - band(t) * 0.55); ctx.moveTo(...a); ctx.lineTo(...b); } ctx.stroke();
  inked(p, 1.15); line(ctx, out); ctx.stroke(); inked(p, 0.8); line(ctx, inn); ctx.stroke(); const [ex, ey] = at(1, 0.1 * r); ctx.fillStyle = css(p.ink); ctx.beginPath(); ctx.arc(ex, ey, Math.max(0.9 * k, 0.11 * r), 0, TAU); ctx.fill();
}

/** A sun: so many rays, one straight, one waving, round a disc. `turn`: how it stands. */
export function sun(p: Pen, x: number, y: number, r: number, rays: number, turn: number, wash: Rgb, disc = 0.42): void {
  const { ctx, k } = p, d = disc * r, step = TAU / rays; ctx.lineJoin = 'round';
  for (const waves of [true, false]) for (let i = 0; i < rays; i++) {
    if ((i % 2 === 1) !== waves) continue; const a = turn + i * step, c = Math.cos(a), s = Math.sin(a), half = 0.5 * step * d * 0.96, long = waves ? 0.94 * r : r, on = (u: number, v: number): Point => [x + u * c - v * s, y + u * s + v * c], left: Point[] = [], right: Point[] = [];
    for (let q = 0; q <= 14; q++) { const t = q / 14, u = d * 0.96 + (long - d * 0.96) * t, w = half * (1 - t) ** 0.9, bend = waves ? 0.085 * r * Math.sin(t * TAU * 1.15) * (0.35 + 0.65 * t) : 0; left.push(on(u, bend + w)); right.push(on(u, bend - w)); }
    ctx.fillStyle = css(p.paper); line(ctx, [...left, ...right.slice().reverse()], true); ctx.fill(); ctx.fillStyle = css(wash, waves ? 0.36 : 0.62); ctx.fill(); if (!waves) { ctx.fillStyle = css(p.ink, 0.3); line(ctx, [on(d * 0.96, 0), ...left], true); ctx.fill(); } inked(p, 0.75); line(ctx, [...left, ...right.slice().reverse()]); ctx.stroke();
  }
  ctx.fillStyle = css(p.paper); ctx.beginPath(); ctx.arc(x, y, d, 0, TAU); ctx.fill(); ctx.fillStyle = css(wash, 0.55); ctx.fill(); inked(p, 1); ctx.stroke(); inked(p, 0.6, 0.85); ctx.beginPath(); ctx.arc(x, y, d - 2.2 * k, 0, TAU); ctx.stroke();
}

/** A frame for a title: a plate with hollowed corners before straps of leather that roll up at its corners and sides, a rising sun on top, a ribbon below for a line of its own. The plate is `w` by `h`; how far all of it reaches beyond that: `REACH`. */
export const REACH = { side: 25, top: 41, foot: 30 } as const;
export function cartouche(p: Pen, l: number, t: number, w: number, h: number, ribbon: number): void {
  const { ctx, k } = p, cx = l + w / 2, r = l + w, b = t + h, [ochre, rose, green] = p.washes, e = 9 * k; ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // the straps behind the plate: a wider shape with a waist on every side
  const strap = (): void => { ctx.beginPath(); ctx.moveTo(l - e, t + 6 * k); ctx.quadraticCurveTo(l - e, t - e, l + 10 * k, t - e); ctx.quadraticCurveTo(cx - 0.28 * w, t - e, cx - 26 * k, t - 13 * k); ctx.quadraticCurveTo(cx, t - 22 * k, cx + 26 * k, t - 13 * k); ctx.quadraticCurveTo(cx + 0.28 * w, t - e, r - 10 * k, t - e); ctx.quadraticCurveTo(r + e, t - e, r + e, t + 6 * k); ctx.quadraticCurveTo(r + 4 * k, t + 0.5 * h, r + e, b - 6 * k); ctx.quadraticCurveTo(r + e, b + e, r - 10 * k, b + e); ctx.lineTo(l + 10 * k, b + e); ctx.quadraticCurveTo(l - e, b + e, l - e, b - 6 * k); ctx.quadraticCurveTo(l - 4 * k, t + 0.5 * h, l - e, t + 6 * k); ctx.closePath(); };
  ctx.save(); ctx.translate(3 * k, 4 * k); strap(); ctx.fillStyle = css(p.ink, 0.22); ctx.fill(); ctx.restore();
  // the rising sun
  sun(p, cx, t - 14 * k, 26 * k, 20, -Math.PI / 2, ochre, 0.46);
  for (const s of [-1, 1] as const) { const x = s < 0 ? l : r; scroll(p, x + s * 6 * k, t - 8 * k, 14 * k, s < 0 ? 0.1 * Math.PI : 0.9 * Math.PI, s < 0 ? -1 : 1, 1.35, ochre); scroll(p, x + s * 6 * k, b + 6 * k, 14 * k, s < 0 ? -0.1 * Math.PI : -0.9 * Math.PI, s < 0 ? 1 : -1, 1.35, ochre); }
  strap(); ctx.fillStyle = css(p.paper); ctx.fill(); ctx.fillStyle = css(ochre, 0.5); ctx.fill(); inked(p, 1.2); ctx.stroke();
  // (hatched where they lie in shadow: along the foot and the right side)
  ctx.save(); strap(); ctx.clip(); inked(p, 0.55, 0.75); ctx.beginPath(); for (let x = l - e; x < r + e; x += 2.6 * k) { ctx.moveTo(x, b + e); ctx.lineTo(x + 4 * k, b); } for (let y = t; y < b + e; y += 2.6 * k) { ctx.moveTo(r, y + 3 * k); ctx.lineTo(r + e, y); } ctx.stroke(); ctx.restore();
  // small scrolls at the middle of its sides, rolling towards each other
  for (const s of [-1, 1] as const) { const x = s < 0 ? l : r, m = t + 0.5 * h; for (const q of [-1, 1] as const) scroll(p, x + s * 9 * k, m + q * 8.5 * k, 8.5 * k, q * 0.5 * Math.PI, (s * q) as 1 | -1, 1.1, green); }
  // the plate
  const c = 9 * k, plate = (i: number): void => { ctx.beginPath(); ctx.moveTo(l + i + c, t + i); ctx.lineTo(r - i - c, t + i); ctx.arc(r - i, t + i, c, Math.PI, Math.PI / 2, true); ctx.lineTo(r - i, b - i - c); ctx.arc(r - i, b - i, c, -Math.PI / 2, Math.PI, true); ctx.lineTo(l + i + c, b - i); ctx.arc(l + i, b - i, c, 0, -Math.PI / 2, true); ctx.lineTo(l + i, t + i + c); ctx.arc(l + i, t + i, c, Math.PI / 2, 0, true); ctx.closePath(); };
  plate(0); ctx.fillStyle = css(p.paper); ctx.fill(); inked(p, 1.5); ctx.stroke(); plate(3.6 * k); inked(p, 0.7); ctx.stroke();
  // the ribbon, its ends folded back and cut in swallow's tails
  if (ribbon) {
    const y = b + 5 * k, high = 19 * k, half = ribbon / 2, tail = 24 * k, dip = 5 * k; for (const s of [-1, 1]) {
      const x = cx + s * half; ctx.beginPath(); ctx.moveTo(x - s * 9 * k, y + dip); ctx.lineTo(x + s * tail, y + dip); ctx.lineTo(x + s * (tail - 7 * k), y + dip + high / 2); ctx.lineTo(x + s * tail, y + dip + high); ctx.lineTo(x - s * 9 * k, y + dip + high); ctx.closePath(); ctx.fillStyle = css(p.paper); ctx.fill(); ctx.fillStyle = css(rose, 0.62); ctx.fill(); inked(p, 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - s * 9 * k, y + high); ctx.lineTo(x, y + high); ctx.lineTo(x - s * 9 * k, y + high + dip); ctx.closePath(); ctx.fillStyle = css(p.ink, 0.72); ctx.fill();
    }
    ctx.beginPath(); ctx.rect(cx - half, y, ribbon, high); ctx.fillStyle = css(p.paper); ctx.fill(); ctx.fillStyle = css(rose, 0.34); ctx.fill(); inked(p, 1.15); ctx.stroke(); inked(p, 0.5, 0.7); ctx.beginPath(); for (const s of [-1, 1]) for (let i = 1; i < 5; i++) { const x = cx + s * (half - i * 2.4 * k); ctx.moveTo(x, y + 2.5 * k); ctx.lineTo(x, y + high - (2.5 + 1.6 * i) * k); } ctx.stroke();
  }
  ctx.restore();
}

/** A lily, its foot at a place, so high, upright. */
function lily(p: Pen, x: number, y: number, h: number, wash: Rgb): void {
  const { ctx } = p, u = h / 20; ctx.save(); ctx.translate(x, y); ctx.scale(u, u); ctx.lineJoin = 'round'; const side = (s: 1 | -1): void => { ctx.beginPath(); ctx.moveTo(s * 0.6, -5.4); ctx.bezierCurveTo(s * 1.6, -11, s * 8.6, -13.4, s * 8, -7.6); ctx.bezierCurveTo(s * 7.7, -4.9, s * 4.7, -4.7, s * 4.9, -7); ctx.bezierCurveTo(s * 5.1, -9, s * 2.4, -7.6, s * 1.9, -4.6); ctx.closePath(); };
  ctx.strokeStyle = css(p.ink); ctx.lineWidth = (0.95 * p.k) / u; const paint = (): void => { ctx.fillStyle = css(p.paper); ctx.fill(); ctx.fillStyle = css(wash, 0.85); ctx.fill(); ctx.stroke(); };
  side(1); paint(); side(-1); paint(); ctx.beginPath(); ctx.moveTo(0, -20); ctx.bezierCurveTo(3.7, -14.4, 2.7, -9, 1.2, -4.4); ctx.lineTo(-1.2, -4.4); ctx.bezierCurveTo(-2.7, -9, -3.7, -14.4, 0, -20); ctx.closePath(); paint(); ctx.beginPath(); ctx.rect(-3.6, -4.8, 7.2, 1.9); paint(); ctx.beginPath(); ctx.moveTo(-1, -2.9); ctx.lineTo(-2.4, 0); ctx.lineTo(2.4, 0); ctx.lineTo(1, -2.9); ctx.closePath(); paint(); ctx.restore();
}

/** A rose of thirty-two winds, a ring of degrees round it: its quarters lie as the map's do, a lily where it is up. */
export function winds(p: Pen, x: number, y: number, r: number, turn: number): void {
  const { ctx, k } = p, [gold, red, , blue] = p.washes, up = turn - Math.PI / 2; ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
  const ring = (at: number, width: number): void => { inked(p, width); ctx.beginPath(); ctx.arc(x, y, at * r, 0, TAU); ctx.stroke(); };
  ctx.fillStyle = css(p.paper, 0.94); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.arc(x, y, 0.88 * r, 0, TAU, true); ctx.fillStyle = css(gold, 0.42); ctx.fill();
  ring(1, 1.4); ring(0.965, 0.6); ring(0.88, 0.9); ring(0.6, 0.6); ring(0.57, 0.6);
  ctx.fillStyle = css(p.ink); for (let i = 0; i < 36; i++) { const a = turn + (i * TAU) / 36; if (i % 2) continue; ctx.beginPath(); ctx.arc(x, y, 0.965 * r, a, a + TAU / 36); ctx.arc(x, y, 0.925 * r, a + TAU / 36, a, true); ctx.closePath(); ctx.fill(); } inked(p, 0.55); ctx.beginPath(); for (let i = 0; i < 180; i++) { const a = turn + (i * TAU) / 180, from = (i % 5 ? 0.9 : 0.88) * r; ctx.moveTo(x + from * Math.cos(a), y + from * Math.sin(a)); ctx.lineTo(x + 0.925 * r * Math.cos(a), y + 0.925 * r * Math.sin(a)); } ctx.stroke();
  // a point: one half in colour, one in ink or left as paper
  const point = (a: number, long: number, waist: number, spread: number, lit: Rgb | null, dark: Rgb | null): void => { const tip: Point = [x + long * r * Math.cos(a), y + long * r * Math.sin(a)]; for (const s of [-1, 1]) { line(ctx, [[x, y], [x + waist * r * Math.cos(a + s * spread), y + waist * r * Math.sin(a + s * spread)], tip], true); const c = s < 0 ? lit : dark; ctx.fillStyle = css(p.paper); ctx.fill(); if (c) { ctx.fillStyle = css(c, 0.9); ctx.fill(); } inked(p, 0.75); ctx.stroke(); } };
  for (let i = 0; i < 16; i++) point(up + (TAU * (i + 0.5)) / 16, 0.6, 0.17, TAU / 32, null, p.ink); for (let i = 0; i < 8; i++) point(up + (TAU * (i + 0.5)) / 8, 0.7, 0.2, TAU / 16, null, gold); for (let i = 0; i < 4; i++) point(up + (TAU * (i + 0.5)) / 4, 0.8, 0.22, TAU / 8, null, red); for (let i = 0; i < 4; i++) point(up + (TAU * i) / 4, 0.95, 0.24, TAU / 8, null, blue ?? p.ink);
  ctx.fillStyle = css(p.paper); ctx.beginPath(); ctx.arc(x, y, 0.085 * r, 0, TAU); ctx.fill(); inked(p, 0.9); ctx.stroke(); ctx.fillStyle = css(red); ctx.beginPath(); ctx.arc(x, y, 0.04 * r, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.translate(-x, -y); lily(p, x, y - 0.97 * r, 0.34 * r, red); ctx.restore(); ctx.restore();
}

/** Dividers that stand with their points at two places, their hinge so high over them. */
export function dividers(p: Pen, x0: number, x1: number, y: number, h: number): void {
  const { ctx, k } = p, cx = (x0 + x1) / 2, top = y - h, [brass] = p.washes; ctx.save(); ctx.lineJoin = 'round';
  // (an arc between the legs, on which they are set)
  const bow = 0.46 * h, half = ((x1 - x0) / 2) * (bow / h); inked(p, 2.6); ctx.beginPath(); ctx.moveTo(cx - half, top + bow); ctx.quadraticCurveTo(cx, top + bow + 0.2 * h, cx + half, top + bow); ctx.stroke(); ctx.strokeStyle = css(p.paper); ctx.lineWidth = 1 * k; ctx.stroke();
  for (const s of [-1, 1]) {
    const tx = s < 0 ? x0 : x1, dx = tx - cx, dy = h, d = Math.hypot(dx, dy), nx = -dy / d, ny = dx / d, on = (t: number, w: number): Point => [cx + t * dx + w * nx * k, top + t * dy + w * ny * k];
    line(ctx, [on(0.02, 2.6), on(0.45, 2.7), on(0.56, 1.4), on(0.6, 2.2), on(1, 0), on(0.6, -2.2), on(0.56, -1.4), on(0.45, -2.7), on(0.02, -2.6)], true); ctx.fillStyle = css(p.paper); ctx.fill(); ctx.fillStyle = css(brass, 0.8); ctx.fill(); line(ctx, [on(0.02, 0), on(0.45, 0), on(0.56, 0), on(0.6, 0), on(1, 0), on(0.6, -2.2 * s), on(0.56, -1.4 * s), on(0.45, -2.7 * s), on(0.02, -2.6 * s)], true); ctx.fillStyle = css(p.ink, 0.34); ctx.fill(); line(ctx, [on(0.02, 2.6), on(0.45, 2.7), on(0.56, 1.4), on(0.6, 2.2), on(1, 0), on(0.6, -2.2), on(0.56, -1.4), on(0.45, -2.7), on(0.02, -2.6)], true); inked(p, 0.95); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(cx, top, 5.4 * k, 0, TAU); ctx.fillStyle = css(p.paper); ctx.fill(); ctx.fillStyle = css(brass, 0.85); ctx.fill(); inked(p, 1.1); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, top, 1.7 * k, 0, TAU); ctx.fillStyle = css(p.ink); ctx.fill(); ctx.beginPath(); ctx.arc(cx, top - 8 * k, 3 * k, 0, TAU); inked(p, 1.3); ctx.stroke(); ctx.restore();
}

/** A painted shield, its left upper corner at a place, so wide: the power's colour, a band across it lighter, darker on its right. */
export function shield(p: Pen, l: number, t: number, w: number, own: Rgb): void {
  const { ctx } = p, h = 1.16 * w, m = l + w / 2, shape = (): void => { ctx.beginPath(); ctx.moveTo(l, t); ctx.lineTo(l + w, t); ctx.lineTo(l + w, t + 0.5 * h); ctx.bezierCurveTo(l + w, t + 0.78 * h, m + 0.18 * w, t + 0.92 * h, m, t + h); ctx.bezierCurveTo(m - 0.18 * w, t + 0.92 * h, l, t + 0.78 * h, l, t + 0.5 * h); ctx.closePath(); };
  ctx.save(); ctx.lineJoin = 'round'; shape(); ctx.fillStyle = css(p.paper); ctx.fill(); ctx.fillStyle = css(own, 0.82); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = css(p.paper, 0.8); ctx.beginPath(); ctx.moveTo(l, t + 0.62 * h); ctx.lineTo(l + w, t + 0.12 * h); ctx.lineTo(l + w, t + 0.36 * h); ctx.lineTo(l, t + 0.86 * h); ctx.closePath(); ctx.fill(); ctx.fillStyle = css(p.ink, 0.2); ctx.fillRect(m, t, w / 2, h); ctx.restore(); shape(); inked(p, 1.15); ctx.stroke(); ctx.restore();
}

/** The net of wind lines a chart was ruled with: sixteen places at even steps on a circle round the galaxy's middle, and lines from each to those across from it, on to the edge of the sheet; the whole winds in the first colour, half ones in the second, quarter ones in the third; `alpha` strong outside that circle, `within` inside `inner` of its middle (0: not there). (D3074: where a line is cut is worked out; cut by a clip the net took half of a picture's time where there is no graphics card.) */
export function windNet(ctx: Ctx, middle: Point, r: number, inner: number, turn: number, size: readonly [number, number], k: number, colours: readonly [Rgb, Rgb, Rgb], alpha: number, within: number): void {
  const [mx, my] = middle, [W, H] = size, far = Math.hypot(W, H) + Math.hypot(mx - W / 2, my - H / 2) + r, at = (i: number): Point => [mx + r * Math.cos(turn + (i * TAU) / 16), my + r * Math.sin(turn + (i * TAU) / 16)]; ctx.save(); ctx.lineWidth = 0.7 * k; ctx.lineCap = 'butt';
  // (a line from place i to place j bears the mean of the two, a quarter turn on: a thirty-second for each step)
  for (const [strong, inside] of [[alpha, false], [within, true]] as const) if (strong > 0) for (const kind of [0, 1, 2] as const) {
    ctx.strokeStyle = css(colours[kind], strong * [1, 0.85, 0.7][kind]); ctx.beginPath(); for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) {
      const step = Math.min(j - i, 16 - j + i), wind = (i + j) % 4 === 0 ? 0 : (i + j) % 2 === 0 ? 1 : 2; if (wind !== kind || step < 5) continue; const [ax, ay] = at(i), [bx, by] = at(j), d = Math.hypot(bx - ax, by - ay), cx = (ax + bx) / 2, cy = (ay + by) / 2, ux = (bx - ax) / d, uy = (by - ay) / d, h = Math.sqrt(Math.max(0, inner * inner - r * r + (d * d) / 4));
      for (const [p, q] of inside ? [[-h, h]] : [[-far, -d / 2], [d / 2, far]]) { ctx.moveTo(cx + p * ux, cy + p * uy); ctx.lineTo(cx + q * ux, cy + q * uy); }
    } ctx.stroke();
  } ctx.restore();
}

/** An old sheet: patches, the tooth of its skin or fibres; as old as `age` says (1: as it was thought): darker towards its edges, a few stains and spots, and the folds it was kept in (shares of its width; one across). */
export interface Aged { paper: Rgb; dark: Rgb; pale: Rgb; age: number; stains: number; spots: number; folds: readonly number[] }
export function aged(ctx: Ctx, w: number, h: number, k: number, s: Aged): void {
  const { age, dark, pale } = s;
  const cols = 480, rows = Math.max(8, Math.round((cols * h) / w)), small = new OffscreenCanvas(cols, rows), g = small.getContext('2d')!, img = g.createImageData(cols, rows), W = w / k, H = h / k, by = Math.min(1.4, Math.max(0.5, Math.min(W, H) / 1000));
  const stains = Array.from({ length: s.stains }, (_, i) => ({ x: lot(i, 1, 77) * W, y: lot(i, 2, 77) * H, r: (60 + 170 * lot(i, 3, 77) ** 1.5) * by, s: 0.4 + 0.6 * lot(i, 4, 77) })), spots = Array.from({ length: s.spots }, (_, i) => ({ x: lot(i, 5, 78) * W, y: lot(i, 6, 78) * H, r: (2 + 7 * lot(i, 7, 78) ** 3) * by, s: lot(i, 8, 78) }));
  for (let j = 0, o = 0; j < rows; j++) for (let i = 0; i < cols; i++, o += 4) {
    const x = ((i + 0.5) / cols) * W, y = ((j + 0.5) / rows) * H, soft = (billows(x / (330 * by) + 11, y / (330 * by) + 5, 5, 4) - 0.5) * 2, fine = billows(x / (60 * by), y / (60 * by), 405, 3) - 0.5, d = Math.min(x, y, W - x, H - y) + (billows(x / (240 * by) + 3, y / (240 * by) + 9, 905, 4) - 0.5) * 190 * by, corner = Math.hypot((2 * x) / W - 1, (2 * y) / H - 1);
    let v = 0.06 * soft + 0.03 * fine + age * (0.07 * soft + 0.05 * fine + 0.27 * Math.max(0, 1 - Math.max(0, d) / (230 * by)) ** 1.8 + 0.16 * Math.max(0, corner - 0.7) ** 1.4);
    if (age > 0) { for (const b of stains) { const r = Math.hypot(x - b.x, y - b.y) / b.r + (lumps(x / (46 * by) + b.x, y / (46 * by) + b.y, 1305) - 0.5) * 0.34; if (r < 1) v += 0.02 * b.s * age; v += 0.035 * b.s * age * Math.exp(-(((r - 1) / 0.03) ** 2)); } for (const b of spots) { const r = Math.hypot(x - b.x, y - b.y) / b.r; if (r < 3) v += 0.12 * b.s * age * Math.exp(-r * r); } }
    const c = v > 0 ? dark : pale; img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = Math.round(255 * Math.min(1, Math.abs(v)));
  }
  g.putImageData(img, 0, 0); ctx.fillStyle = css(s.paper); ctx.fillRect(0, 0, w, h); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(small, 0, 0, w, h);
  // the folds: three down, one across, each a little darker on one side and worn pale on its ridge
  if (age > 0 && s.folds.length) { const fold = (x0: number, y0: number, x1: number, y1: number): void => { const across = x0 === x1, long = across ? h : w; for (const [off, wide, c, a] of [[0, 26, dark, 0.055], [-13, 13, dark, 0.05], [0.6, 1.5, pale, 0.42], [-0.7, 1, dark, 0.2]] as const) { const o = off * k, b = wide * k, grad = across ? ctx.createLinearGradient(x0 + o, 0, x0 + o + b, 0) : ctx.createLinearGradient(0, y0 + o, 0, y0 + o + b); const full = css(c, a * age), none = css(c, 0); if (wide > 5) { grad.addColorStop(off < 0 ? 1 : 0, full); grad.addColorStop(off < 0 ? 0 : 1, none); ctx.fillStyle = grad; } else ctx.fillStyle = full; if (across) ctx.fillRect(x0 + o, y0, b, long); else ctx.fillRect(x0, y0 + o, long, b); } void x1; void y1; }; for (const q of s.folds) fold(Math.round(w * q), 0, Math.round(w * q), h); fold(0, Math.round(h / 2), w, Math.round(h / 2)); }
  const n = 160, tooth = new OffscreenCanvas(n, n), q = tooth.getContext('2d')!, grain = q.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = lot(i % n, Math.floor(i / n), 31) + lot(Math.floor((i % n) / 2), Math.floor(i / n / 2), 32) - 1, a = Math.abs(v); grain.data.set(v > 0 ? [96, 60, 26, 24 * a] : [255, 246, 222, 32 * a], 4 * i); }
  q.putImageData(grain, 0, 0); const p = ctx.createPattern(tooth, 'repeat'); if (p) { ctx.fillStyle = p; ctx.fillRect(0, 0, w, h); }
}

/** Pictures of the furniture, each drawn once for a size and kept: the last few. (Where there is no canvas for that: drawn each time.) */
const kept = new Map<string, OffscreenCanvas>();
export function once(ctx: Ctx, key: string, l: number, t: number, w: number, h: number, draw: (ctx: Ctx, l: number, t: number) => void): void {
  if (typeof OffscreenCanvas === 'undefined' || !(w > 0 && h > 0) || w * h > 4e7) { draw(ctx, l, t); return; }
  let c = kept.get(key); if (!c) { c = new OffscreenCanvas(Math.ceil(w), Math.ceil(h)); const g = c.getContext('2d'); if (!g) { draw(ctx, l, t); return; } draw(g, 0, 0); }
  kept.delete(key); kept.set(key, c); if (kept.size > 12) kept.delete(kept.keys().next().value!); ctx.drawImage(c, Math.round(l), Math.round(t));
}
