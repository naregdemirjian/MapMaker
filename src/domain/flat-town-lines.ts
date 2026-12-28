// Small tools for the lines of a town (D8036, D8045): how long one is, the nearest of many to a place, an end put on
// another line, a line in runs by what is said of each place along it, what of it runs beside another. Pure.

export const lineLen = (g: readonly number[]) => { let L = 0; for (let i = 2; i < g.length; i += 2) L += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]); return L; };
/** The nearest place on some lines: its distance, which line, the place, the way the line runs there. */
export interface Near { d: number; line: number; x: number; y: number; ux: number; uy: number }
export class Lines {
  private readonly cells = new Map<number, number[]>();
  private readonly segs: number[] = [];
  private static readonly C = 60;
  private key(i: number, j: number) { return (i + 32768) * 65536 + (j + 32768); }
  constructor(lines: ReadonlyArray<{ geom: readonly number[] }> = []) { lines.forEach((l, i) => this.add(l.geom, i)); }
  add(g: readonly number[], line: number): void {
    const C = Lines.C;
    for (let k = 0; k + 3 < g.length; k += 2) {
      const at = this.segs.push(g[k], g[k + 1], g[k + 2], g[k + 3], line) - 5;
      // (Long sides by the squares they pass, step by step.)
      const L = Math.hypot(g[k + 2] - g[k], g[k + 3] - g[k + 1]), n = Math.max(1, Math.ceil(L / C)), seen = new Set<number>();
      for (let s = 0; s <= n; s++) { const c = this.key(Math.floor((g[k] + ((g[k + 2] - g[k]) * s) / n) / C), Math.floor((g[k + 1] + ((g[k + 3] - g[k + 1]) * s) / n) / C)); if (seen.has(c)) continue; seen.add(c); const l = this.cells.get(c); if (l) l.push(at); else this.cells.set(c, [at]); }
    }
  }
  /** `ux, uy`: only sides that run about that way (within some 15 degrees). */
  near(x: number, y: number, reach: number, ok: (line: number) => boolean = () => true, ux = 0, uy = 0): Near | null {
    const C = Lines.C, R = Math.ceil((reach + C) / C), ci = Math.floor(x / C), cj = Math.floor(y / C), s = this.segs;
    let best: Near | null = null, bd = reach;
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) for (const at of this.cells.get(this.key(i, j)) ?? []) {
      if (!ok(s[at + 4])) continue;
      const dx = s[at + 2] - s[at], dy = s[at + 3] - s[at + 1], l2 = dx * dx + dy * dy;
      if ((ux || uy) && Math.abs(dx * ux + dy * uy) < 0.966 * Math.sqrt(l2)) continue;
      const t = l2 ? Math.max(0, Math.min(1, ((x - s[at]) * dx + (y - s[at + 1]) * dy) / l2)) : 0, px = s[at] + dx * t, py = s[at + 1] + dy * t, d = Math.hypot(x - px, y - py);
      if (d <= bd) { bd = d; const l = Math.sqrt(l2) || 1; best = { d, line: s[at + 4], x: px, y: py, ux: dx / l, uy: dy / l }; }
    }
    return best;
  }
}
/** A line's end put on another line: cut back to where it has crossed it already, else carried on to it if that is no farther than `reach`. */
export function endOn(at: Lines, g: number[], end: boolean, reach: number, ok: (line: number) => boolean): void {
  if (!end) { const b = flipped(g); endOn(at, b, true, reach, ok); g.splice(0, g.length, ...flipped(b)); return; }
  let left = Math.min(40, 0.4 * lineLen(g));
  for (let i = g.length - 4; i >= 0 && left > 0; i -= 2) {
    const dx = g[i] - g[i + 2], dy = g[i + 1] - g[i + 3], L = Math.hypot(dx, dy);
    for (let s = 0; s < Math.min(L, left); s += 0.5) { const n = at.near(g[i + 2] + (dx * s) / L, g[i + 3] + (dy * s) / L, 0.5, ok); if (n) { g.splice(i + 2, g.length, n.x, n.y); return; } }
    left -= L;
  }
  const x = g[g.length - 2], y = g[g.length - 1], n = at.near(x, y, reach, ok);
  if (!n) return;
  // (On in its own direction where that meets the line soon: a street does not turn in its last metres.)
  let i = g.length - 4, back = 0;
  for (; i > 0 && (back += Math.hypot(g[i + 2] - g[i], g[i + 3] - g[i + 1])) < 25; i -= 2);
  const L = Math.hypot(x - g[i], y - g[i + 1]) || 1, ux = (x - g[i]) / L, uy = (y - g[i + 1]) / L;
  for (let s = 0; s <= Math.min(reach, 1.6 * n.d + 8); s += 0.5) { const m = at.near(x + ux * s, y + uy * s, 0.5, ok); if (m) { g.push(m.x, m.y); return; } }
  g.push(n.x, n.y);
}
/** A way that ends on the town's edge goes out straight: where its last metres run along the edge, they are cut and it goes on as it came. */
export function outStraight(edge: Lines, g: readonly number[]): number[] {
  const b = flipped(g), pts: number[] = [];
  if (!edge.near(b[0], b[1], 2)) return g.slice();
  for (let i = 0, far = 0; i + 3 < b.length && far < 220; i += 2) { const L = Math.hypot(b[i + 2] - b[i], b[i + 3] - b[i + 1]), n = Math.max(1, Math.ceil(L / 2)); for (let k = 0; k < n; k++) pts.push(b[i] + ((b[i + 2] - b[i]) * k) / n, b[i + 1] + ((b[i + 3] - b[i + 1]) * k) / n, far + (L * k) / n, i + 2); far += L; }
  let k = 0;
  while (k < pts.length && edge.near(pts[k], pts[k + 1], 25)) k += 4;
  if (k >= pts.length || pts[k + 2] < 36) return g.slice();
  let j = k;
  while (j + 4 < pts.length && pts[j + 2] < pts[k + 2] + 25) j += 4;
  const x = pts[k], y = pts[k + 1], L = Math.hypot(x - pts[j], y - pts[j + 1]), rest = flipped(b.slice(pts[k + 3]));
  if (L > 5) for (let s = 0; s <= 70; s += 0.5) { const m = edge.near(x + ((x - pts[j]) / L) * s, y + ((y - pts[j + 1]) / L) * s, 0.5); if (m) return [...rest, x, y, m.x, m.y]; }
  const m = edge.near(x, y, 40);
  return m ? [...rest, x, y, m.x, m.y] : g.slice();
}
export const flipped = (g: readonly number[]) => { const o: number[] = []; for (let i = g.length - 2; i >= 0; i -= 2) o.push(g[i], g[i + 1]); return o; };
/** A line in runs by what is said of each place along it (looked at every `step` metres; a run shorter than `least` goes with the one before). */
export function runsOf(g: readonly number[], step: number, least: number, say: (x: number, y: number, ux: number, uy: number) => number): Array<{ said: number; geom: number[] }> {
  const pts: Array<{ x: number; y: number; said: number; own: boolean }> = [];
  for (let i = 0; i + 3 < g.length; i += 2) {
    const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], L = Math.hypot(dx, dy);
    if (L < 1e-6) continue;
    const n = Math.max(1, Math.ceil(L / step));
    for (let k = 0; k < n; k++) pts.push({ x: g[i] + (dx * k) / n, y: g[i + 1] + (dy * k) / n, said: say(g[i] + (dx * (k + 0.5)) / n, g[i + 1] + (dy * (k + 0.5)) / n, dx / L, dy / L), own: k === 0 });
  }
  if (!pts.length) return [];
  pts.push({ x: g[g.length - 2], y: g[g.length - 1], said: pts[pts.length - 1].said, own: true });
  const runs: Array<{ said: number; from: number; to: number; len: number }> = [];
  for (let k = 0; k + 1 < pts.length; k++) { const d = Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].y - pts[k].y), last = runs[runs.length - 1]; if (last && last.said === pts[k].said) { last.to = k + 1; last.len += d; } else runs.push({ said: pts[k].said, from: k, to: k + 1, len: d }); }
  for (let again = true; again && runs.length > 1; ) {
    again = false;
    const k = runs.reduce((m, r, i) => (r.len < runs[m].len ? i : m), 0);
    if (runs[k].len >= least) break;
    const into = k === 0 ? 1 : k === runs.length - 1 || runs[k - 1].len >= runs[k + 1].len ? k - 1 : k + 1, a = runs[Math.min(k, into)], b = runs[Math.max(k, into)];
    a.said = runs[into].said; a.to = b.to; a.len += b.len;
    runs.splice(Math.max(k, into), 1);
    for (let i = runs.length - 1; i > 0; i--) if (runs[i].said === runs[i - 1].said) { runs[i - 1].to = runs[i].to; runs[i - 1].len += runs[i].len; runs.splice(i, 1); }
    again = true;
  }
  return runs.map((r) => { const geom: number[] = []; for (let k = r.from; k <= r.to; k++) if (k === r.from || k === r.to || pts[k].own) geom.push(pts[k].x, pts[k].y); return { said: r.said, geom }; });
}

/**
 * What is left of a line where it does not run along one of some lines (within `reach` of it and about parallel, its
 * bearing within some 15 degrees): the runs of `least` metres or more. The line itself where nothing of it does.
 * (Past the other line's end it runs on from it, and not beside it.)
 */
export function clearOf(g: readonly number[], lines: Lines, reach: (line: number) => number, most: number, least = 8, ok: (line: number) => boolean = () => true): number[][] {
  const runs = runsOf(g, 3, 0, (x, y, ux, uy) => { const n = lines.near(x, y, most, (k) => ok(k) && reach(k) > 0, ux, uy); return n && n.d <= reach(n.line) && Math.abs((x - n.x) * n.ux + (y - n.y) * n.uy) <= 0.7 * n.d + 0.3 ? 1 : 0; });
  return runs.some((r) => r.said) ? runs.filter((r) => !r.said && lineLen(r.geom) >= least).map((r) => r.geom) : [g as number[]];
}
/** A line without corners closer together than `least` metres (which way it leaves a crossing would be read from them); its ends stay where they are. */
export function spaced(g: readonly number[], least = 0.5): number[] {
  const out = [g[0], g[1]], ex = g[g.length - 2], ey = g[g.length - 1];
  for (let i = 2; i + 3 < g.length; i += 2) if (Math.hypot(g[i] - out[out.length - 2], g[i + 1] - out[out.length - 1]) >= least) out.push(g[i], g[i + 1]);
  while (out.length > 2 && Math.hypot(ex - out[out.length - 2], ey - out[out.length - 1]) < least) out.length -= 2;
  out.push(ex, ey);
  return out;
}
/** (D8048) What of a new line does not run on one that is there (within some metres of it, the same way): its pieces, each ended on that one. */
export function offLines(g: number[], at: Lines): number[][] {
  const runs = runsOf(g, 2, 0, (x, y, ux, uy) => (at.near(x, y, 3, undefined, ux, uy) ? 1 : 0));
  if (!runs.some((r) => r.said)) return [g];
  return runs.flatMap((r, k) => {
    if (r.said || lineLen(r.geom) < 20) return [];
    const h = r.geom.slice();
    for (const end of [false, true]) { if (!runs[k + (end ? 1 : -1)]) continue; const i = end ? h.length - 2 : 0, n = at.near(h[i], h[i + 1], 5); if (n) { if (end) h.push(n.x, n.y); else h.unshift(n.x, n.y); } }
    return [spaced(h)];
  });
}
