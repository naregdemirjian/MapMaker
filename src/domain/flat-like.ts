// "Like there" (D408): a place the user made is measured, and the measure is a recipe. So Fill follows the user's
// invention and not the app's. Facts only, each shown as a number of the recipe and the user's to change: how far
// apart the streets and how straight, how many end; the buildings' sizes and how unequal, how far from the street
// and from each other, how they stand, how far off square, how many lots are open; which kinds. What a place does
// not show (no streets, one street only) stays as it was in the recipe given.
import type { World } from '../world-model/world.ts';
import { thingsIn, type Thing } from './flat.ts';
import { pointInRing, ringArea, smoothRoad } from './flat-things.ts';
import { roadClass } from './flat-kinds.ts';
import type { Recipe, Stand } from './flat-fill.ts';

export interface LikeLine { geom: number[]; cls: string }
export interface Like {
  recipe: Recipe;
  /** What was measured: streets (lines of the kinds that are ways) and buildings. */
  streets: number; buildings: number;
  /** What the place did not show, in plain words: those numbers are as they were. */
  missing: string[];
}

const DEG = 180 / Math.PI;
const median = (v: number[]) => { if (!v.length) return 0; const s = v.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const quantile = (v: number[], q: number) => { if (!v.length) return 0; const s = v.slice().sort((a, b) => a - b), at = (s.length - 1) * q, i = Math.floor(at); return s[i] + (s[Math.min(s.length - 1, i + 1)] - s[i]) * (at - i); };
const segDist = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
function ringDist(g: number[], x: number, y: number): number {
  let d = Infinity;
  for (let i = 0; i < g.length; i += 2) { const j = (i + 2) % g.length; d = Math.min(d, segDist(x, y, g[i], g[i + 1], g[j], g[j + 1])); }
  return d;
}
/** The smallest rectangle round a ring, laid along one of its sides: its two sides and the bearing of the first (radians, 0 to π). */
function boxOf(g: number[]): { a: number; b: number; th: number } {
  let best = { a: 0, b: 0, th: 0 }, area = Infinity;
  for (let i = 0; i < g.length; i += 2) {
    const j = (i + 2) % g.length, ex = g[j] - g[i], ey = g[j + 1] - g[i + 1], L = Math.hypot(ex, ey);
    if (L < 0.05) continue;
    const ux = ex / L, uy = ey / L;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let k = 0; k < g.length; k += 2) { const u = g[k] * ux + g[k + 1] * uy, v = -g[k] * uy + g[k + 1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0);
    if (A < area) { area = A; best = { a: u1 - u0, b: v1 - v0, th: ((Math.atan2(uy, ux) % Math.PI) + Math.PI) % Math.PI }; }
  }
  return best;
}

interface Seg { ax: number; ay: number; bx: number; by: number; len: number; th: number; road: number; fam: number; line: number }

/**
 * The recipe of a place: its lines and buildings measured inside an outline. `base`: the recipe whose numbers stay
 * where the place shows nothing. Pure: the same place gives the same recipe.
 */
export function likePlace(lines: readonly LikeLine[], buildings: ReadonlyArray<{ geom: number[]; cls: string }>, outline: number[], base: Recipe): Like {
  const r: Recipe = { ...base }, missing: string[] = [];
  const area = Math.max(1, ringArea(outline));
  // ---- The streets: their parts inside the outline or close by it (the roads round a block belong to it).
  const segs: Seg[] = [];
  lines.forEach((l, road) => {
    for (let i = 0; i + 3 < l.geom.length; i += 2) {
      // (A long part in pieces of 25 m at most: each is in the place or not by its own middle.)
      const x0 = l.geom[i], y0 = l.geom[i + 1], x1 = l.geom[i + 2], y1 = l.geom[i + 3], whole = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(whole / 25));
      if (whole < 0.5) continue;
      const th = ((Math.atan2(y1 - y0, x1 - x0) % Math.PI) + Math.PI) % Math.PI;
      for (let k = 0; k < n; k++) {
        const ax = x0 + ((x1 - x0) * k) / n, ay = y0 + ((y1 - y0) * k) / n, bx = x0 + ((x1 - x0) * (k + 1)) / n, by = y0 + ((y1 - y0) * (k + 1)) / n, mx = (ax + bx) / 2, my = (ay + by) / 2;
        if (pointInRing(outline, mx, my) || ringDist(outline, mx, my) < 20) segs.push({ ax, ay, bx, by, len: whole / n, th, road, fam: 0, line: -1 });
      }
    }
  });
  const total = segs.reduce((s, x) => s + x.len, 0);
  // (The two ways the streets run: the bearing that most of their length follows, and square to it.)
  let c4 = 0, s4 = 0;
  for (const s of segs) { c4 += s.len * Math.cos(4 * s.th); s4 += s.len * Math.sin(4 * s.th); }
  const phi = Math.atan2(s4, c4) / 4, axes = [phi, phi + Math.PI / 2];
  const off = (th: number, axis: number) => { let d = Math.abs(th - axis) % Math.PI; if (d > Math.PI / 2) d = Math.PI - d; return d; };
  for (const s of segs) s.fam = off(s.th, axes[0]) <= Math.PI / 4 ? 0 : 1;
  const lengths = [0, 1].map((f) => segs.filter((s) => s.fam === f).reduce((a, s) => a + s.len, 0));
  const normal = (f: number) => [-Math.sin(axes[f]), Math.cos(axes[f])], along = (f: number) => [Math.cos(axes[f]), Math.sin(axes[f])];
  // (The lines of each way: the parts gathered by how far across they lie; the usual step between them is a block's side.)
  const centres: number[][] = [[], []], spacing: Array<number | null> = [null, null];
  for (const f of [0, 1]) {
    const n = normal(f), list = segs.filter((s) => s.fam === f).map((s) => ({ s, o: ((s.ax + s.bx) / 2) * n[0] + ((s.ay + s.by) / 2) * n[1] })).sort((a, b) => a.o - b.o);
    if (!list.length) continue;
    const tol = Math.max(6, Math.min(40, 0.35 * (area / Math.max(1, lengths[f]))));
    const groups: Array<{ sum: number; w: number; segs: Seg[] }> = [];
    for (const x of list) {
      const g = groups[groups.length - 1];
      if (g && x.o - g.sum / g.w <= tol) { g.sum += x.o * x.s.len; g.w += x.s.len; g.segs.push(x.s); } else groups.push({ sum: x.o * x.s.len, w: x.s.len, segs: [x.s] });
    }
    const usual = median(groups.map((g) => g.w)), real = groups.filter((g) => g.w >= usual * 0.25);
    real.forEach((g, k) => { centres[f].push(g.sum / g.w); for (const s of g.segs) s.line = k; });
    if (real.length >= 2) spacing[f] = median(centres[f].slice(1).map((v, k) => v - centres[f][k]));
  }
  const ways = segs.length > 0;
  if (!ways) { missing.push('streets (none here)'); r.streets = false; } else {
    r.streets = true;
    // (Where one way has a single line, or none, a block is as long that way as the place itself.)
    const extent = (f: number) => { const n = normal(f); let lo = Infinity, hi = -Infinity; for (let i = 0; i < outline.length; i += 2) { const v = outline[i] * n[0] + outline[i + 1] * n[1]; lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo; };
    const side = [0, 1].map((f) => spacing[f] ?? extent(f));
    if (spacing[0] === null && spacing[1] === null) missing.push('how far apart the streets are (one street only: a block is as big as the place)');
    r.short = Math.max(10, Math.min(2000, Math.round(Math.min(side[0], side[1]))));
    r.long = Math.max(r.short, Math.min(4000, Math.round(Math.max(side[0], side[1]))));
    // Their kind: the one most of their length has.
    const by = new Map<string, number>();
    for (const s of segs) by.set(lines[s.road].cls, (by.get(lines[s.road].cls) ?? 0) + s.len);
    r.street = [...by].sort((a, b) => b[1] - a[1])[0][0];
    // How bent: how far their parts turn off their way, against how far a crossing moved by lot would turn them.
    // (Of the two ways the straighter one counts: Fill bends both alike, and streets across that zigzag where the
    // place's run straight are seen sooner than long streets that wander less than the place's.)
    let bent = Infinity;
    for (const f of [0, 1]) {
      if (!lengths[f]) continue;
      const dev = segs.filter((s) => s.fam === f).reduce((a, s) => a + s.len * off(s.th, axes[f]), 0) / lengths[f];
      bent = Math.min(bent, (dev * side[1 - f]) / (0.22 * side[f]));
    }
    bent = Number.isFinite(bent) ? Math.round(Math.min(100, bent * 100) / 5) * 5 : 0;
    if (bent >= 5) r.bent = bent; else delete r.bent;
    // How many end: ends of lines well inside the place that meet no other line, against the stretches of the long streets.
    const longFam = side[0] <= side[1] ? 0 : 1, deep = Math.max(15, r.short * 0.4);
    let ends = 0;
    lines.forEach((l, road) => {
      if (l.geom.length < 4 || !segs.some((s) => s.road === road)) return;
      for (const at of [0, l.geom.length - 2]) {
        const x = l.geom[at], y = l.geom[at + 1];
        if (!pointInRing(outline, x, y) || ringDist(outline, x, y) < deep) continue;
        const reach = 4 + Number(roadClass(l.cls).width) / 2;
        if (!segs.some((s) => s.road !== road && segDist(x, y, s.ax, s.ay, s.bx, s.by) < reach + Number(roadClass(lines[s.road].cls).width) / 2)) ends++;
      }
    });
    const stretches = Math.max(1, lengths[longFam] / Math.max(1, r.long));
    const closes = Math.round(Math.min(100, (ends / stretches) * 100) / 5) * 5;
    if (closes >= 5) r.closes = closes; else delete r.closes;
  }
  // ---- The buildings whose middle lies inside.
  interface B { g: number[]; cx: number; cy: number; area: number; w: number; d: number; turn: number; front: number; seg: Seg | null; cls: string; joined: boolean; box: number[] }
  const bs: B[] = [];
  for (const b of buildings) {
    const g = b.geom;
    if (g.length < 6) continue;
    let cx = 0, cy = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < g.length; i += 2) { cx += g[i]; cy += g[i + 1]; x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); y0 = Math.min(y0, g[i + 1]); y1 = Math.max(y1, g[i + 1]); }
    cx /= g.length / 2; cy /= g.length / 2;
    if (!pointInRing(outline, cx, cy)) continue;
    bs.push({ g, cx, cy, area: ringArea(g), w: 0, d: 0, turn: 0, front: Infinity, seg: null, cls: b.cls, joined: false, box: [x0, y0, x1, y1] });
    if (bs.length >= 6000) break;
  }
  if (!bs.length) { missing.push('buildings (none here)'); r.buildings = false; return { recipe: r, streets: new Set(segs.map((s) => s.road)).size, buildings: 0, missing }; }
  r.buildings = true;
  const kinds = new Map<string, number>();
  for (const b of bs) kinds.set(b.cls, (kinds.get(b.cls) ?? 0) + 1);
  r.kind = [...kinds].sort((a, b) => b[1] - a[1])[0][0];
  // (Each against its street: of the nearest line of each way, the one its front is nearer to; a corner house
  // belongs to the street along the blocks' long sides. Its side along the street is its width, the other its depth.)
  const longWay = (spacing[0] ?? Infinity) <= (spacing[1] ?? Infinity) ? 0 : 1;
  for (const b of bs) {
    const box = boxOf(b.g), near: Array<{ s: Seg; front: number } | null> = [null, null];
    for (const f of [0, 1]) {
      let best: Seg | null = null, dc = Infinity;
      for (const s of segs) { if (s.fam !== f) continue; const d = segDist(b.cx, b.cy, s.ax, s.ay, s.bx, s.by); if (d < dc) { dc = d; best = s; } }
      if (!best) continue;
      let front = Infinity;
      for (let i = 0; i < b.g.length; i += 2) { const j = (i + 2) % b.g.length; front = Math.min(front, segDist(b.g[i], b.g[i + 1], best.ax, best.ay, best.bx, best.by), segDist((b.g[i] + b.g[j]) / 2, (b.g[i + 1] + b.g[j + 1]) / 2, best.ax, best.ay, best.bx, best.by)); }
      near[f] = { s: best, front };
    }
    const lw = near[longWay], cw = near[1 - longWay], pick = lw && cw ? (cw.front + 2 < lw.front ? cw : lw) : lw ?? cw;
    if (pick) {
      b.seg = pick.s; b.front = pick.front;
      const d = off(box.th, pick.s.th);
      if (d <= Math.PI / 4) { b.w = box.a; b.d = box.b; b.turn = d; } else { b.w = box.b; b.d = box.a; b.turn = Math.PI / 2 - d; }
    } else { b.w = Math.max(box.a, box.b); b.d = Math.min(box.a, box.b); }
  }
  // (Walls shared: another building within a hand's breadth.)
  const CELL = 40, grid = new Map<string, number[]>();
  bs.forEach((b, k) => { for (let i = Math.floor(b.box[0] / CELL); i <= Math.floor(b.box[2] / CELL); i++) for (let j = Math.floor(b.box[1] / CELL); j <= Math.floor(b.box[3] / CELL); j++) { const key = `${i}:${j}`, l = grid.get(key); if (l) l.push(k); else grid.set(key, [k]); } });
  const touch = (a: B, b: B) => {
    if (a.box[0] > b.box[2] + 0.5 || b.box[0] > a.box[2] + 0.5 || a.box[1] > b.box[3] + 0.5 || b.box[1] > a.box[3] + 0.5) return false;
    for (const [p, q] of [[a, b], [b, a]]) for (let i = 0; i < p.g.length; i += 2) for (let k = 0; k < q.g.length; k += 2) { const m = (k + 2) % q.g.length; if (segDist(p.g[i], p.g[i + 1], q.g[k], q.g[k + 1], q.g[m], q.g[m + 1]) < 0.5) return true; }
    return false;
  };
  bs.forEach((b, k) => {
    if (b.joined) return;
    const seen = new Set<number>();
    for (let i = Math.floor(b.box[0] / CELL); i <= Math.floor(b.box[2] / CELL) && !b.joined; i++) for (let j = Math.floor(b.box[1] / CELL); j <= Math.floor(b.box[3] / CELL) && !b.joined; j++) for (const o of grid.get(`${i}:${j}`) ?? []) {
      if (o === k || seen.has(o)) continue;
      seen.add(o);
      if (touch(b, bs[o])) { b.joined = true; bs[o].joined = true; break; }
    }
  });
  const share = bs.filter((b) => b.joined).length / bs.length;
  const fronts = bs.filter((b) => b.seg).map((b) => b.front), f50 = median(fronts), spread = fronts.length ? (quantile(fronts, 0.75) - quantile(fronts, 0.25)) / (f50 + 1) : 0;
  const areas = bs.map((b) => b.area);
  r.width = Math.max(2, Math.min(400, Math.round(median(bs.map((b) => b.w)) * 10) / 10));
  r.depth = Math.max(2, Math.min(400, Math.round(median(bs.map((b) => b.d)) * 10) / 10));
  r.unequal = Math.max(1, Math.min(30, Math.round((quantile(areas, 0.9) / Math.max(0.1, quantile(areas, 0.1))) * 10) / 10));
  // (Off square: turned by lot up to so far, the usual turn is half of it.)
  const askew = Math.round(Math.min(45, 2 * (bs.filter((b) => b.seg).reduce((a, b) => a + b.turn, 0) / Math.max(1, fronts.length)) * DEG));
  if (askew >= 3) r.askew = askew; else delete r.askew;
  // How they stand.
  const across = ways ? bs.filter((b) => b.seg && b.seg.fam !== longWay).length / bs.length : 0, sides = r.short / (r.short + r.long);
  let stand: Stand;
  if (!ways) stand = 'free';
  else if (share >= 0.5) stand = across >= 0.6 * sides ? 'court' : 'row';
  else {
    // (Free in open ground: their fronts lie at no one distance from the street, or long buildings lie both along it and across it.)
    const long = bs.filter((b) => Math.max(b.w, b.d) >= 1.8 * Math.min(b.w, b.d)), alongIt = long.filter((b) => b.w >= b.d).length;
    const bothWays = long.length >= bs.length * 0.5 && Math.min(alongIt, long.length - alongIt) >= long.length * 0.25;
    stand = spread > 0.8 || bothWays ? 'free' : 'lot';
  }
  r.stand = stand;
  if (ways) r.fronts = Math.max(0, Math.min(400, Math.round((stand === 'free' ? quantile(fronts, 0.1) : f50) * 2 * 2) / 2));
  r.ends = ways ? across >= 0.12 * sides : r.ends;
  // (Wall to wall a side is divided by the width: the mean, not the middle one.)
  if (stand === 'row' || stand === 'court') r.width = Math.max(2, Math.min(400, Math.round((bs.reduce((x, b) => x + b.w, 0) / bs.length) * 10) / 10));
  // (Wall to wall, Fill makes no house smaller than half the usual: a place more unequal than 4 asks for the square of half of it.)
  if ((stand === 'row' || stand === 'court') && r.unequal > 4) r.unequal = Math.min(30, Math.round((r.unequal / 2) ** 2 * 10) / 10);
  delete r.cover; delete r.joined; delete r.onFront;
  r.gap = 0; r.row = 0; r.open = 0;
  if (stand === 'free') {
    r.cover = Math.max(1, Math.min(90, Math.round((areas.reduce((a, b) => a + b, 0) / area) * 100)));
    const j = Math.round(share * 100); if (j) r.joined = j;
    if (ways) { const near = quantile(fronts, 0.1), on = Math.round((bs.filter((b) => b.seg && b.front <= near + 2).length / bs.length) * 100); if (on) r.onFront = on; }
    // (Their sizes as they are, the longer side first: free buildings follow no street. The mean, not the middle
    // one: Fill places the biggest first and finds no room for some, so what stands is smaller than what was asked.)
    r.width = Math.max(2, Math.min(400, Math.round((bs.reduce((x, b) => x + Math.max(b.w, b.d), 0) / bs.length) * 10) / 10));
    r.depth = Math.max(2, Math.min(400, Math.round((bs.reduce((x, b) => x + Math.min(b.w, b.d), 0) / bs.length) * 10) / 10));
  } else {
    // Along each side of each street, between the streets across: the gaps from one building to the next.
    const rows = new Map<string, Array<{ t0: number; t1: number; x: number; y: number; fam: number }>>();
    for (const b of bs) {
      const s = b.seg!; if (!s || s.line < 0) continue;
      const u = along(s.fam), n = normal(s.fam), t = b.cx * u[0] + b.cy * u[1], o = b.cx * n[0] + b.cy * n[1];
      let cell = 0; for (const c of centres[1 - s.fam]) if (t > c) cell++;
      const key = `${s.fam}:${s.line}:${o > centres[s.fam][s.line] ? 1 : 0}:${cell}`, l = rows.get(key);
      const span = { t0: t - b.w / 2, t1: t + b.w / 2, x: b.cx, y: b.cy, fam: s.fam };
      if (l) l.push(span); else rows.set(key, [span]);
    }
    const gaps: number[] = [];
    let count = 0, runs = 0;
    for (const l of rows.values()) {
      l.sort((a, b) => a.t0 - b.t0); count += l.length; runs++;
      for (let k = 1; k < l.length; k++) {
        const g = l[k].t0 - l[k - 1].t1, mx = (l[k].x + l[k - 1].x) / 2, my = (l[k].y + l[k - 1].y) / 2;
        // (A gap a street passes through is no open lot.)
        if (g > 1 && segs.some((s) => s.fam !== l[k].fam && segDist(mx, my, s.ax, s.ay, s.bx, s.by) < g / 2 + 2)) continue;
        gaps.push(g);
      }
    }
    // (The usual gap: that of the gaps narrower than a house, where most are; else of all of them: houses far apart
    // stand on wide lots, they are not a row with most lots open.)
    const real = gaps.filter((g) => g > -r.width * 0.5), narrow = real.filter((g) => g < r.width * 0.8), small = narrow.length >= real.length * 0.5 ? narrow : real;
    let gap = stand === 'lot' ? Math.max(0, Math.round(median(small) * 10) / 10) : 0;
    // (Turned off the street, Fill makes a house narrower to keep its gap: the lot is as wide as measured, the gap
    // that of the houses that stand square, the width what is left.)
    if (stand === 'lot' && r.askew && small.length) { const lot = r.width + gap; gap = Math.max(0, Math.round(quantile(small, 0.1) * 10) / 10); r.width = Math.max(2, Math.round((lot - gap) * 10) / 10); }
    if (stand === 'lot') r.gap = Math.min(200, gap);
    // (Rows with ways through: gaps of some 3 m, and few gaps of other small sizes.)
    const way = (g: number) => g >= 2.4 && g <= 3.6, through = stand === 'row' ? gaps.filter(way).length : 0, odd = gaps.filter((g) => g >= 1 && g <= 6 && !way(g)).length;
    const hasWays = through >= 2 * odd && through >= runs * 0.3;
    let open = 0;
    for (const g of gaps) {
      if (hasWays && way(g)) continue;
      if (g >= r.width * 0.8 + gap) open += Math.max(1, Math.min(6, Math.round((g - gap) / (r.width + gap))));
    }
    r.open = Math.max(0, Math.min(95, Math.round((open / Math.max(1, count + open)) * 100)));
    if (hasWays) r.row = Math.max(2, Math.min(200, Math.round(count / (through + runs))));
  }
  if (!ways) missing.push('how far the buildings stand from a street');
  return { recipe: r, streets: new Set(segs.map((s) => s.road)).size, buildings: bs.length, missing };
}

/** The recipe of a place on the map: what lies inside an outline (lines that are ways: no railway, wall or hedge). */
export function likeThere(world: World, spaceId: string, outline: number[], base: Recipe, ok: (t: Thing) => boolean = () => true): Like {
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < outline.length; i += 2) { box[0] = Math.min(box[0], outline[i] - 25); box[1] = Math.min(box[1], outline[i + 1] - 25); box[2] = Math.max(box[2], outline[i] + 25); box[3] = Math.max(box[3], outline[i + 1] + 25); }
  const lines: LikeLine[] = [], buildings: Array<{ geom: number[]; cls: string }> = [];
  for (const t of thingsIn(world, spaceId, box)) {
    if (!ok(t)) continue;
    if (t.kind === 'building') buildings.push({ geom: t.geom, cls: String(t.props.cls ?? 'house') });
    else if (t.kind === 'road' && !['rail', 'wall', 'hedge'].includes(roadClass(t.props.cls).style)) lines.push({ geom: smoothRoad(t), cls: String(t.props.cls ?? 'street') });
  }
  return likePlace(lines, buildings, outline, base);
}
