// Lines between two powers on a galaxy's 2D map (D3055), and the broken outline of a sphere of influence: what every design draws
// its own with (galaxy-map-design.ts `between`): a way across the map, its marks at equal steps, a line beside it, a zigzag along
// it, words on it. Plain drawing on a canvas, over the ground and under all signs.
import type { Rgb } from './galaxy-map-design.ts';
import type { Ctx, SignKind } from './galaxy-map-sheet.ts';

/** A way as it is seen (pixels): its points, how far along it each lies, how long it is; `round`: it ends where it begins. */
export interface Way { p: Float64Array; s: Float64Array; long: number; round: boolean }
/** What there is to draw: the ways, one of the design's pixels, how large the picture is; whose sphere it is, or the two powers (`own` on the ways' left). */
export interface Between { ctx: Ctx; ways: readonly Way[]; k: number; width: number; height: number; own: Rgb; other: Rgb }

/** A way from its points (x, y, x, y …), each put where it is seen. */
export function wayOf(points: ArrayLike<number>, at: (x: number, y: number) => readonly [number, number], round = false): Way {
  const n = points.length / 2, m = round ? n + 1 : n, p = new Float64Array(2 * m), s = new Float64Array(m);
  for (let i = 0; i < m; i++) { const j = 2 * (i % n), [x, y] = at(points[j], points[j + 1]); p[2 * i] = x; p[2 * i + 1] = y; if (i) s[i] = s[i - 1] + Math.hypot(x - p[2 * i - 2], y - p[2 * i - 1]); }
  return { p, s, long: m ? s[m - 1] : 0, round: round || (n > 2 && points[0] === points[2 * n - 2] && points[1] === points[2 * n - 1]) };
}
/** Where a way is so far along it, and which way it runs there (a unit long). */
export function onWay(w: Way, far: number): [number, number, number, number] {
  let lo = 0, hi = w.s.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (w.s[m] <= far) lo = m; else hi = m; }
  const { p, s } = w, d = s[hi] - s[lo] || 1, t = (far - s[lo]) / d, x = (p[2 * hi] - p[2 * lo]) / d, y = (p[2 * hi + 1] - p[2 * lo + 1]) / d; return [p[2 * lo] + x * d * t, p[2 * lo + 1] + y * d * t, x, y];
}
/** Which way it runs so far along it, taken over a stretch of it, so that no mark leans with a small bend. */
export function runs(w: Way, far: number, over: number): [number, number] {
  const a = onWay(w, Math.max(0, far - over)), b = onWay(w, Math.min(w.long, far + over)), x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y); return d ? [x / d, y / d] : [a[2], a[3]];
}
/** Something at equal steps along the ways, from `every` pixels to twice that apart. It stands still on the galaxy: brought nearer, more of them grow in between. At least one stands in the middle of each. `draw`: where, which way the line runs, how large (0 to 1). */
export function along(o: Pick<Between, 'ways' | 'width' | 'height'>, every: number, draw: (x: number, y: number, tx: number, ty: number, grown: number, far: number, w: Way) => void): void {
  for (const w of o.ways) {
    if (w.long < 1) continue; const n = 2 ** Math.max(1, Math.floor(Math.log2(w.long / every))), step = w.long / n, t = Math.min(1, Math.max(0, (step / every - 1.3) / 0.7)), grown = t * t * (3 - 2 * t), halves = grown > 0.02 ? 2 : 1;
    for (let i = w.round ? 0 : 1; i < n * halves; i++) { const far = (i * step) / halves, [x, y] = onWay(w, far); if (x < -every || y < -every || x > o.width + every || y > o.height + every) continue; const [tx, ty] = runs(w, far, 0.2 * every); draw(x, y, tx, ty, halves === 2 && i % 2 ? grown : 1, far, w); }
  }
}
/** The ways as lines to be stroked, so many pixels to their left, their corners rounded. */
export function lay(o: Pick<Between, 'ctx' | 'ways'>, off = 0): void {
  const { ctx } = o; ctx.beginPath();
  for (const { p, round } of o.ways) {
    const n = p.length / 2; if (n < 2) continue; const x = new Float64Array(n), y = new Float64Array(n);
    for (let i = 0; i < n; i++) { const a = i ? i - 1 : round ? n - 2 : 0, b = i < n - 1 ? i + 1 : round ? 1 : n - 1, dx = p[2 * b] - p[2 * a], dy = p[2 * b + 1] - p[2 * a + 1], d = Math.hypot(dx, dy) || 1; x[i] = p[2 * i] + (off * dy) / d; y[i] = p[2 * i + 1] - (off * dx) / d; }
    ctx.moveTo(x[0], y[0]); for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(x[i], y[i], (x[i] + x[i + 1]) / 2, (y[i] + y[i + 1]) / 2); ctx.lineTo(x[n - 1], y[n - 1]);
  }
}
/** The ways stroked: a colour, how strong, how wide (pixels of the design's), broken as told, so many to their left. */
export function stroke(o: Between, colour: Rgb, alpha: number, width: number, dash: readonly number[] = [], off = 0): void {
  const { ctx, k } = o; ctx.setLineDash(dash.map((v) => v * k)); ctx.lineCap = dash.length ? 'butt' : 'round'; ctx.strokeStyle = `rgba(${colour.map(Math.round).join(',')},${alpha})`; ctx.lineWidth = width * k; lay(o, off * k); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'round';
}
/** A zigzag along the ways: `every` pixels from tooth to tooth, `high` to each side. */
export function zigzag(o: Between, every: number, high: number): void {
  const { ctx } = o; ctx.beginPath(); for (const w of o.ways) {
    const n = 2 * Math.max(1, Math.round(w.long / every)), step = w.long / n; let on = false;
    for (let i = 0; i <= n; i++) { const far = i * step, [x, y] = onWay(w, far); if (x < -40 || y < -40 || x > o.width + 40 || y > o.height + 40) { on = false; continue; } const [tx, ty] = runs(w, far, every), h = i === 0 || i === n ? 0 : i % 2 ? high : -high; if (on) ctx.lineTo(x + h * ty, y - h * tx); else ctx.moveTo(x + h * ty, y - h * tx); on = true; }
  }
}
/** A shape filled at every step of the ways, given by points in a frame of its own: along the way, to its left (pixels of the design's). */
export function marks(o: Between, every: number, shapes: ReadonlyArray<ReadonlyArray<readonly [number, number]>>, colour: Rgb, alpha = 1): void {
  const { ctx, k } = o; ctx.fillStyle = `rgba(${colour.map(Math.round).join(',')},${alpha})`; ctx.beginPath();
  along(o, every * k, (x, y, tx, ty, grown) => { for (const q of shapes) { q.forEach(([a, b], i) => { const u = a * k * grown, v = b * k * grown, px = x + u * tx + v * ty, py = y + u * ty - v * tx; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.closePath(); } }); ctx.fill();
}
/** Strokes at every step, the same way (each from a point to a point). */
export function ticks(o: Between, every: number, lines: ReadonlyArray<readonly [number, number, number, number]>, colour: Rgb, alpha: number, width: number): void {
  const { ctx, k } = o; ctx.strokeStyle = `rgba(${colour.map(Math.round).join(',')},${alpha})`; ctx.lineWidth = width * k; ctx.lineCap = 'butt'; ctx.beginPath();
  along(o, every * k, (x, y, tx, ty, grown) => { const at = (a: number, b: number): [number, number] => [x + (a * tx + b * ty) * k * grown, y + (a * ty - b * tx) * k * grown]; for (const [a, b, c, d] of lines) { ctx.moveTo(...at(a, b)); ctx.lineTo(...at(c, d)); } }); ctx.stroke(); ctx.lineCap = 'round';
}
/** Where on a way words are to stand, `every` pixels to twice that apart, one of them near its middle at the least: each at the straightest and most level place about there. (By the way's own length alone, so that a place stays where it is however near the map is.) `more`: what else one costs (0.2: a sign on a letter), so far along it; `first`: it is there from when the way is so many times `every` long. */
export function placesOn(w: Way, every: number, more?: (far: number, first: number) => number): number[] {
  const n = 2 ** Math.max(1, Math.floor(Math.log2(w.long / every))), out: number[] = []; for (let i = 1; i < n; i++) {
    let level = n, at = i; while (at % 2 === 0) { at /= 2; level /= 2; } let best = Infinity, far = 0;
    for (let q = -6; q <= 6; q++) { const f = (at / level + (q / 6) * (0.4 / level)) * w.long, a = runs(w, f - 0.06 * w.long, 0.05 * w.long), b = runs(w, f + 0.06 * w.long, 0.05 * w.long), cost = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])) + 0.25 * Math.abs(a[1] + b[1]) + 0.03 * Math.abs(q), all = cost < best && more ? cost + more(f, level) : cost; if (all < best) { best = all; far = f; } } out.push(far);
  } return out;
}
/** Words along a way, their middle so far along it (or as near to that as they have room): each letter's place, and how it leans; never upside down. `wide`: how wide each letter is. None where the way is too short for them. */
export function wordsOn(w: Way, far: number, text: string, wide: (c: string) => number, track: number): Array<{ c: string; x: number; y: number; turn: number }> | null {
  const each = [...text].map(wide), long = each.reduce((a, b) => a + b, 0) + track * (each.length - 1); if (long > w.long) return null;
  far = Math.min(w.long - long / 2, Math.max(long / 2, far)); const [mx] = runs(w, far, long / 2), back = mx < 0 ? -1 : 1, out: Array<{ c: string; x: number; y: number; turn: number }> = [], soft = 0.16 * long; let at = -long / 2;
  // (a small bend of the way does not throw the letters about: each stands where the way is about it on the average)
  each.forEach((v, i) => { const f = far + back * (at + v / 2); let x = 0, y = 0; for (let q = -2; q <= 2; q++) { const p = onWay(w, Math.min(w.long, Math.max(0, f + (q * soft) / 2))); x += p[0] / 5; y += p[1] / 5; } const [tx, ty] = runs(w, f, soft); out.push({ c: text[i], x, y, turn: Math.atan2(ty * back, tx * back) }); at += v + track; }); return out;
}
/** What letters of such a word would be hard to read for (`size`: how high they are): lanes (points: x, y, x, y …; `half` as wide as they are) that run through one, signs (x, y, how far each reaches) that stand on one. */
export function lainOn(letters: ReadonlyArray<{ c: string; x: number; y: number }>, size: number, lanes: ReadonlyArray<ArrayLike<number>>, half: number, signs: ReadonlyArray<readonly [number, number, number]>): number {
  const r = 0.42 * size; let cost = 0; for (const { c, x, y } of letters) {
    if (c === ' ') continue; for (const [a, b, far] of signs) if (Math.hypot(a - x, b - y) < r + far) cost += 0.2;
    if (lanes.some((l) => { for (let i = 2; i + 1 < l.length; i += 2) { const dx = l[i] - l[i - 2], dy = l[i + 1] - l[i - 1], t = Math.max(0, Math.min(1, ((x - l[i - 2]) * dx + (y - l[i - 1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(l[i - 2] + t * dx - x, l[i - 1] + t * dy - y) < r + half) return true; } return false; })) cost += 0.5;
  } return cost;
}

/** A map's fronts and closed borders as names keep off them, like lanes: points about `step` apart (light-years: x, y, x, y …). */
export const barred = (lines: ReadonlyArray<{ kind: string; ways: ReadonlyArray<ArrayLike<number>> }>, unit: number, step: number): number[][] => lines.filter((l) => l.kind === 'war' || l.kind === 'closed').flatMap((l) => l.ways.map((w) => {
  const way = wayOf(w, (x, y) => [x * unit, y * unit]), n = Math.max(1, Math.round(way.long / step)); return Array.from({ length: n + 1 }, (_, i) => onWay(way, (i / n) * way.long).slice(0, 2)).flat();
}));

/** What a design's key shows for what is on its map beside grounds held (galaxy-map-sheet.ts `SIGNS`): two powers' tints, how strong a ground is and its line; how lines, stripes and dots stand in it (from one to the next, how wide, how strong); what a neutral zone is filled with and what stands in it; the line round allies (`twice`: two of them); what lies under a line between two powers, where a key's own ground would hide it; which of the two kinds of stripes lies level on the map, not on the slant; (D3064) `crossed`: ground in dispute has fine lines of both across each other in place of stripes. */
export interface SignLook { own: Rgb; other: Rgb; ground: number; rim: { colour: Rgb; width: number }; lines: readonly [number, number, number]; stripes: readonly [number, number]; dots: readonly [number, number, number]; sphere: number; zone: { colour: Rgb; alpha: number; mark: Rgb; as?: 'level' | 'slant' | 'flat' }; allied: { colour: Rgb; width: number; twice?: boolean }; land?: Rgb; level?: 'occupied' | 'disputed'; crossed?: boolean }
export type LineSigns = { war(o: Between): void; closed(o: Between): void; open(o: Between): void; sphere(o: Between): void };
/** A sign for a key, drawn into a box whose left upper corner is the canvas's: a small ground as the map draws it, or a short piece of the line. */
export function signIn(ctx: Ctx, l: SignLook, d: LineSigns, kind: SignKind, w: number, h: number, k: number): void {
  const css = (c: Rgb, a = 1): string => `rgba(${c.map(Math.round).join(',')},${a})`, o: Between = { ctx, k: 0.74 * k, width: w, height: h, own: l.own, other: l.other, ways: [wayOf([0, h / 2, w / 2, h / 2, w, h / 2], (x, y) => [x, y])] };
  ctx.save(); ctx.lineJoin = 'round'; if (kind === 'war' || kind === 'closed' || kind === 'open') { ctx.beginPath(); ctx.rect(-1 * k, -2.5 * k, w + 2 * k, h + 5 * k); ctx.clip(); if (l.land) { ctx.fillStyle = css(l.land); ctx.fillRect(0, -1.5 * k, w, h + 3 * k); } d[kind](o); ctx.restore(); return; }
  const box = (): void => { ctx.beginPath(); ctx.rect(0, 0, w, h); }, fill = (c: Rgb, a: number): void => { ctx.fillStyle = css(c, a); box(); ctx.fill(); }, rim = (c: Rgb, width: number, dash: readonly number[] = []): void => { ctx.setLineDash(dash.map((v) => v * k)); ctx.strokeStyle = css(c); ctx.lineWidth = width * k; box(); ctx.stroke(); ctx.setLineDash([]); };
  const slant = (c: Rgb, every: number, width: number, a: number, way: 1 | -1 | 0): void => { ctx.save(); box(); ctx.clip(); ctx.strokeStyle = css(c, a); ctx.lineWidth = width * k; ctx.lineCap = 'butt'; ctx.beginPath(); if (way) for (let x = -h; x < w + h; x += every * k * Math.SQRT2) { ctx.moveTo(x, way > 0 ? h : 0); ctx.lineTo(x + h, way > 0 ? 0 : h); } else for (let y = 0.5 * every * k; y < h + every * k; y += every * k) { ctx.moveTo(0, y); ctx.lineTo(w, y); } ctx.stroke(); ctx.restore(); };
  const points = (c: Rgb, every: number, r: number, a: number): void => { ctx.save(); box(); ctx.clip(); ctx.fillStyle = css(c, a); ctx.beginPath(); for (let j = 0; j * every * k * 0.5 <= h; j++) for (let i = 0; i * every * k <= w + every * k; i++) { const x = (i + (j % 2 ? 0.5 : 0)) * every * k, y = (j + 0.5) * every * k * 0.5; ctx.moveTo(x + r * k, y); ctx.arc(x, y, r * k, 0, 2 * Math.PI); } ctx.fill(); ctx.restore(); };
  if (kind === 'occupied') { fill(l.own, l.ground); slant(l.other, ...l.lines, l.level === kind ? 0 : 1); rim(l.rim.colour, l.rim.width); }
  else if (kind === 'disputed' && l.crossed) { fill(l.own, 0.5 * l.ground); slant(l.own, ...l.lines, -1); slant(l.other, ...l.lines, 1); rim(l.rim.colour, l.rim.width); }
  else if (kind === 'disputed') { fill(l.own, l.ground); slant(l.other, l.stripes[0], l.stripes[0] / 2, l.stripes[1], l.level === kind ? 0 : -1); rim(l.rim.colour, l.rim.width); }
  else if (kind === 'sphere') { fill(l.own, l.sphere); points(l.own, ...l.dots); rim(l.rim.colour, l.rim.width, [3, 2.4]); }
  else if (kind === 'neutral') { const z = l.zone; fill(z.colour, z.alpha); if (!z.as) points(z.mark, 5, 0.75, 0.9); else if (z.as === 'slant') slant(z.mark, 4, 0.8, 0.7, -1); else if (z.as === 'level') for (let y = 2.6 * k; y < h; y += 2.6 * k) { ctx.fillStyle = css(z.mark, 0.6); ctx.fillRect(0, y, w, 0.9 * k); } ctx.strokeStyle = css(l.zone.mark); ctx.lineWidth = 0.8 * k; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.moveTo(0, h); ctx.lineTo(w, h); ctx.stroke(); }
  else { fill(l.own, l.ground); ctx.fillStyle = css(l.other, l.ground); ctx.fillRect(w / 2, 0, w / 2, h); ctx.strokeStyle = css(l.rim.colour, 0.45); ctx.lineWidth = 0.8 * k; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke(); rim(l.allied.colour, l.allied.width); if (l.allied.twice) { const i = (l.allied.width + 1.4) * k; ctx.lineWidth = l.allied.width * 0.8 * k; ctx.strokeRect(i, i, w - 2 * i, h - 2 * i); } }
  ctx.restore();
}
