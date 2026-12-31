// How a design of a galaxy's 2D map draws the grid of sectors that is set for the map (D3059), in place of its own rings and
// lines of bearing: the lines, what stands where they meet, and each sector's code where there is room for it. What the grid is:
// galaxy-map-sectors.ts; each design's hand for it: `MapDesign.grid`.
import type { Marked, Rgb, Written } from './galaxy-map-design.ts';
import { fontOf } from './galaxy-map-names.ts';
import { codeOf, gridKey, type GridLines, linesOf, middleOf, outlineOf, type Sector, type SectorGrid, sectorsOf, WEDGES } from './galaxy-map-sectors.ts';
import { css } from './galaxy-map-sheet.ts';

export interface GridHand {
  /** Its lines, laid over one another: how wide (pixels), how strong, in what colour; in dashes; moved so far down and to the right. */
  strokes: ReadonlyArray<{ width: number; alpha: number; colour: Rgb; dash?: readonly [number, number]; by?: number }>;
  /** What stands where they meet, and how large (pixels). */
  joint?: { form: 'dot' | 'cross' | 'ring'; r: number; colour: Rgb; alpha: number; fill?: Rgb };
  /** How a sector's code is written. */
  code: Written;
  /** The design draws a ring round the galaxy: the grid ends there. */
  within?: true;
}

/** What is made of a grid once: its lines, where they meet (x, y, and which way one of them goes from there), its sectors with their codes. */
interface Made { lines: GridLines; joints: Float64Array; sectors: Array<{ of: Sector; code: string }> }
const kept = new Map<string, Made>();
function madeOf(g: SectorGrid, radius: number): Made {
  const key = `${gridKey(g)}|${radius}`; let m = kept.get(key); if (m) return m; const lines = linesOf(g, radius), all = sectorsOf(g, radius), joints: number[] = [];
  if (g.kind === 'rings') for (const r of lines.circles) for (const [, , x, y] of lines.spokes) { const d = Math.hypot(x, y); joints.push((x / d) * r, (y / d) * r, Math.atan2(y, x)); }
  else { const seen = new Set<string>(); for (const c of all) { const p = outlineOf(g, c), [mx, my] = middleOf(g, c); for (let i = 0; i < p.length; i += 2) { const k = `${p[i]},${p[i + 1]}`; if (!seen.has(k)) { seen.add(k); joints.push(p[i], p[i + 1], g.kind === 'squares' ? 0 : Math.atan2(p[i + 1] - my, p[i] - mx)); } } } }
  if (kept.size > 12) kept.clear(); kept.set(key, m = { lines, joints: Float64Array.from(joints), sectors: all.map((of) => ({ of, code: codeOf(g, of, radius) })) }); return m;
}

/** What of rings round the middle is in sight: from how far out to how far (pixels), and which bearings (all of them where the middle is in sight). */
export function sight(o: Pick<Marked, 'middle' | 'width' | 'height' | 'turn'>): { near: number; far: number; from: number; to: number } {
  const { middle: [mx, my], width: W, height: H, turn } = o, corners = [[0, 0], [W, 0], [0, H], [W, H]], near = Math.hypot(Math.max(0, mx - W, -mx), Math.max(0, my - H, -my)), far = Math.max(...corners.map(([x, y]) => Math.hypot(x - mx, y - my)));
  if (!near) return { near, far, from: 0, to: 2 * Math.PI }; const mid = Math.atan2(my - H / 2, W / 2 - mx) + turn, off = corners.map(([x, y]) => { const a = Math.atan2(my - y, x - mx) + turn - mid; return Math.atan2(Math.sin(a), Math.cos(a)); });
  return { near, far, from: mid + Math.min(...off), to: mid + Math.max(...off) };
}
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Its lines: only what is in sight of them, their dashes as they lie on the galaxy, wherever a line comes into sight. */
export function gridLines(o: Marked, g: SectorGrid, hand: GridHand): void {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], width: W, height: H, radius } = o, { lines, joints } = madeOf(g, radius), cos = Math.cos(turn), sin = Math.sin(turn), across = (g.size * S) / k, M = 8 * k, edge = hand.within ? radius : Infinity, { near, far, from, to } = sight(o);
  const X = (x: number, y: number): number => mx + S * (x * cos + y * sin), Y = (x: number, y: number): number => my + S * (x * sin - y * cos);
  /** A straight piece as far as it is in sight (pixels; `each`: how long its dashes are, a dash and a gap). */
  const piece = (ax: number, ay: number, bx: number, by: number, each: number): void => {
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); if (!l) return; let a = 0, b = 1;
    for (const [p, q] of [[-dx, ax + M], [dx, W + M - ax], [-dy, ay + M], [dy, H + M - ay]]) { if (!p) { if (q < 0) return; continue; } const r = q / p; if (p < 0) { if (r > a) a = r; } else if (r < b) b = r; if (a >= b) return; }
    if (each) a = (Math.floor((a * l) / each) * each) / l; ctx.moveTo(ax + dx * a, ay + dy * a); ctx.lineTo(ax + dx * b, ay + dy * b);
  };
  // (lines of bearing begin where they are not too close to one another; what is so fine that it would be a net is pale)
  const n = g.wedges ?? WEDGES, first = (11 * k * n) / (2 * Math.PI), pale = clamp((across - 5) / 26, 0.12, 1), trace = (each: number): void => {
    ctx.beginPath();
    for (const r of lines.circles) { const q = r * S; if (r > edge || q < near || q > far) continue; const end = each && near ? (Math.ceil((to * q) / each) * each) / q : to; ctx.moveTo(mx + q * Math.cos(turn - end), my + q * Math.sin(turn - end)); ctx.arc(mx, my, q, turn - end, turn - from); if (!near) ctx.closePath(); }
    for (const [, , x, y] of lines.spokes) { const l = Math.hypot(x, y), a = (first / (l * S)), b = Math.min(1, edge / l); if (a < b) piece(X(x * a, y * a), Y(x * a, y * a), X(x * b, y * b), Y(x * b, y * b), each); }
    for (const w of lines.ways) for (let i = 0; i + 3 < w.length; i += 2) piece(X(w[i], w[i + 1]), Y(w[i], w[i + 1]), X(w[i + 2], w[i + 3]), Y(w[i + 2], w[i + 3]), each);
  };
  ctx.save(); if (hand.within && g.kind !== 'rings') { ctx.beginPath(); ctx.arc(mx, my, radius * S, 0, 2 * Math.PI); ctx.clip(); }
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; let traced = -1; for (const s of hand.strokes) {
    const dash = s.dash?.map((v) => v * k) ?? [], each = dash.reduce((a, b) => a + b, 0); if (s.by) { ctx.save(); ctx.translate(s.by * k, s.by * k); trace(each); ctx.restore(); traced = -1; } else if (each !== traced) { trace(each); traced = each; }
    ctx.setLineDash(dash); ctx.lineCap = s.dash && s.dash[0] <= s.width * 0.2 ? 'round' : 'butt'; ctx.strokeStyle = css(s.colour, s.alpha * pale); ctx.lineWidth = s.width * k; ctx.stroke();
  }
  ctx.setLineDash([]); const j = hand.joint; if (j && !o.few && across >= 34) {
    const r = j.r * k, arms = g.kind === 'hexes' ? 3 : 4; ctx.beginPath(); for (let i = 0; i < joints.length; i += 3) {
      const x = X(joints[i], joints[i + 1]), y = Y(joints[i], joints[i + 1]), d = Math.hypot(x - mx, y - my); if (x < -r || y < -r || x > W + r || y > H + r || d > edge * S * 1.001 || (g.kind === 'rings' && d < first)) continue;
      // (a cross goes along the lines themselves: three of them where hexagons meet)
      if (j.form === 'cross') for (let n = 0; n < arms; n++) { const q = turn - joints[i + 2] - (2 * Math.PI * n) / arms; ctx.moveTo(x, y); ctx.lineTo(x + r * Math.cos(q), y + r * Math.sin(q)); } else { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 2 * Math.PI); }
    }
    if (j.form === 'dot') { ctx.fillStyle = css(j.colour, j.alpha); ctx.fill(); } else { if (j.fill) { ctx.fillStyle = css(j.fill); ctx.fill(); } ctx.strokeStyle = css(j.colour, j.alpha); ctx.lineWidth = (j.form === 'cross' ? 1.4 : 1) * k; ctx.stroke(); }
  } ctx.restore();
}

/** A sector so large on the screen (pixels) has its code more than once, for one of them to be in sight. */
const AGAIN = 560;
/** The sectors' codes: each where nothing else stands, or not at all. `free`: whether nothing does in a box (left, top, right, bottom); `off`: how far the nearest border is from a place on the galaxy (light-years): a code stands on one only where no other place is free. */
export function gridCodes(o: Marked, g: SectorGrid, hand: GridHand, free: (l: number, t: number, r: number, b: number) => boolean, off: (x: number, y: number) => number): void {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], width: W, height: H, radius } = o, across = g.size * S; if (across < 38 * k) return;
  const { sectors } = madeOf(g, radius), l = hand.code, size = l.size * k * clamp(0.95 + 0.13 * Math.log2(across / (100 * k)), 0.85, 1.55), cos = Math.cos(turn), sin = Math.sin(turn), half = 0.5 * size + 1.5 * k, parts = 2 ** Math.max(0, Math.floor(Math.log2(across / (AGAIN * k)))), n = g.wedges ?? WEDGES, by = (2 * Math.PI) / n, turned = ((g.turn ?? 0) * Math.PI) / 180, reach = ((g.kind === 'rings' ? 2.2 : 1.2) * across);
  ctx.font = fontOf(l, size); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; const wide = new Map<number, number>(), colour = typeof l.colour === 'function' ? l.colour([255, 255, 255]) : l.colour, shade = typeof l.halo.colour === 'function' ? l.halo.colour([255, 255, 255]) : l.halo.colour;
  ctx.fillStyle = css(colour, l.alpha); ctx.strokeStyle = css(shade, l.halo.alpha); ctx.lineWidth = l.halo.width * k;
  /** Written at one of some places on the galaxy, the first that is free. */
  const write = (code: string, w: number, places: Iterable<readonly [number, number]>): void => {
    let at: [number, number] | null = null; for (const [x, y] of places) {
      const px = mx + S * (x * cos + y * sin), py = my + S * (x * sin - y * cos); if (px - w < 0 || py - half < 0 || px + w > W || py + half > H || (hand.within && Math.hypot(px - mx, py - my) + w > radius * S) || !free(px - w, py - half, px + w, py + half)) continue;
      if (off(x, y) * S > w + 1.5 * k) { at = [px, py]; break; } at ??= [px, py];
    } if (!at) return; if (l.halo.alpha) ctx.strokeText(code, at[0], at[1] + 0.04 * size); ctx.fillText(code, at[0], at[1] + 0.04 * size);
  };
  for (const { of, code } of sectors) {
    if (!code) continue; const [x, y] = middleOf(g, of), cx = mx + S * (x * cos + y * sin), cy = my + S * (x * sin - y * cos), out = g.kind === 'rings' ? Math.max(reach, 0.5 * by * (of[0] + 1) * across + across) : reach; if (cx < -out || cy < -out || cx > W + out || cy > H + out) continue;
    let w = wide.get(code.length); if (w === undefined) wide.set(code.length, w = ctx.measureText(code.replace(/\d/g, '0')).width / 2 + 2 * k);
    if (g.kind === 'rings') {
      const at = (u: number, v: number): [number, number] => { const r = (of[0] + u) * g.size, a = turned + (of[1] + v) * by; return [r * Math.cos(a), r * Math.sin(a)]; }, cuts = Math.max(1, Math.min(parts, Math.floor(((of[0] + 0.5) * across * by) / (AGAIN * k)) || 1));
      for (let p = 0; p < parts; p++) for (let q = 0; q < cuts; q++) { const u0 = p / parts, v0 = q / cuts; if ((of[0] + u0 + 0.5 / parts) * across * (by / cuts) < 2 * w + 7 * k) continue; write(code, w, [[0.5, 0.5], [0.76, 0.3], [0.76, 0.7], [0.3, 0.5], [0.8, 0.5]].map(([u, v]) => at(u0 + (of[0] || p ? u : 0.3 + 0.7 * u) / parts, v0 + v / cuts))); }
      continue;
    }
    // (in a corner, or under the upper edge: so far from the lines, however the map is turned)
    const c = Math.abs(cos), s = Math.abs(sin), dx = (c * w + s * half + 3.5 * k) / S, dy = (s * w + c * half + 3 * k) / S, e = g.size / 2;
    if (g.kind === 'squares') for (let p = 0; p < parts; p++) for (let q = 0; q < parts; q++) { const l0 = x - e + (p * g.size) / parts, t0 = y + e - (q * g.size) / parts, m = g.size / parts; write(code, w, [[l0 + dx, t0 - dy], [l0 + m - dx, t0 - dy], [l0 + dx, t0 - m + dy], [l0 + m - dx, t0 - m + dy], [l0 + m / 2, t0 - m / 2]]); }
    else { write(code, w, [[x, y + e - dy], [x, y - e + dy], [x, y], [x + 0.32 * g.size, y], [x - 0.32 * g.size, y]]); if (parts > 1) for (let q = 0; q < 6; q++) { const a = (q * Math.PI) / 3; write(code, w, [[x + 0.3 * g.size * Math.cos(a), y + 0.3 * g.size * Math.sin(a)]]); } }
  }
}
