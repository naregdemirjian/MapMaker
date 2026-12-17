// A wall round a fill, its gates, a square inside (D410). The user draws where the wall stands; the fill is made a
// little inside it, a line of the wall's kind is laid along the outline, open at the gates, and a short street runs
// through each gate to the streets inside. Gates stand where the user clicked the wall, or else as many as the
// recipe says, at the ends of streets, spread round the wall. A square: the block nearest the middle left open.
// Pure: `fill` is the Fill tool's own routine, given in (so the two files do not need each other).
import type { NewThing } from './flat.ts';
import type { Recipe, FillMade } from './flat-fill.ts';
import { densify, pointInRing, ringArea, segDist } from './flat-things.ts';
import { simplify } from './flat-ground.ts';

type FillOf = (outline: readonly number[], r: Recipe, seed: number, o: Record<string, unknown>) => FillMade;
const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** A ring moved inwards by `d` metres (where it would fold in a corner, those points are left out); null: no room. */
export function insetRing(ring: readonly number[], d: number): number[] | null {
  if (ring.length < 6) return null;
  if (d <= 0) return ring.slice();
  let per = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) per += Math.hypot(ring[i] - ring[j], ring[i + 1] - ring[j + 1]);
  const p = densify([...ring, ring[0], ring[1]], Math.max(1.5, per / 900));
  p.length -= 2;
  const n = p.length / 2, sign = Math.sign(signed(p)) || 1, out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + n - 1) % n) * 2, b = ((i + 1) % n) * 2, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], l = Math.hypot(dx, dy) || 1;
    const x = p[2 * i] - (sign * dy / l) * d, y = p[2 * i + 1] + (sign * dx / l) * d;
    let near = Infinity;
    for (let k = 0; k < n && near >= d - 0.3; k++) { const e = ((k + 1) % n) * 2; near = Math.min(near, segDist(x, y, p[2 * k], p[2 * k + 1], p[e], p[e + 1])); }
    if (near >= d - 0.3) out.push(x, y);
  }
  if (out.length < 6) return null;
  const g = simplify(out, 0.15);
  return g.length >= 6 && Math.abs(signed(g)) > 4 ? g.map(r2) : null;
}
function signed(g: readonly number[]): number { let s = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) s += g[j] * g[i + 1] - g[i] * g[j + 1]; return s / 2; }

/** A ring as a way round: its length, the place so far along it, the place on it nearest a point. */
function wayRound(ring: readonly number[]) {
  const n = ring.length / 2, at: number[] = [0];
  for (let i = 0; i < n; i++) { const j = ((i + 1) % n) * 2; at.push(at[i] + Math.hypot(ring[j] - ring[2 * i], ring[j + 1] - ring[2 * i + 1])); }
  const P = at[n], sign = Math.sign(signed(ring)) || 1;
  const wrap = (s: number) => ((s % P) + P) % P;
  /** The point at `s`, and the way out of the ring there. */
  const point = (s: number): [number, number, number, number] => {
    s = wrap(s);
    let i = 0;
    while (i < n - 1 && at[i + 1] < s) i++;
    const j = ((i + 1) % n) * 2, l = at[i + 1] - at[i] || 1, f = (s - at[i]) / l, dx = (ring[j] - ring[2 * i]) / l, dy = (ring[j + 1] - ring[2 * i + 1]) / l;
    return [ring[2 * i] + (ring[j] - ring[2 * i]) * f, ring[2 * i + 1] + (ring[j + 1] - ring[2 * i + 1]) * f, sign * dy, -sign * dx];
  };
  const nearest = (x: number, y: number): { s: number; d: number } => {
    let best = { s: 0, d: Infinity };
    for (let i = 0; i < n; i++) {
      const j = ((i + 1) % n) * 2, ax = ring[2 * i], ay = ring[2 * i + 1], dx = ring[j] - ax, dy = ring[j + 1] - ay, l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0, d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
      if (d < best.d) best = { s: at[i] + t * Math.sqrt(l2), d };
    }
    return best;
  };
  /** The ring from `s0` on to `s1` (forwards, round the end if need be), its corners on the way included. */
  const piece = (s0: number, s1: number): number[] => {
    s0 = wrap(s0); s1 = wrap(s1);
    const a = point(s0), g = [a[0], a[1]], len = s1 > s0 ? s1 - s0 : P - s0 + s1, cs: Array<[number, number]> = [];
    for (let c = 0; c < n; c++) { const d = wrap(at[c] - s0); if (d > 1e-6 && d < len - 1e-6) cs.push([d, c]); }
    cs.sort((p, q) => p[0] - q[0]);
    for (const [, c] of cs) g.push(ring[2 * c], ring[2 * c + 1]);
    const b = point(s1);
    g.push(b[0], b[1]);
    return g;
  };
  const apart = (s0: number, s1: number) => { const d = Math.abs(wrap(s0) - wrap(s1)); return Math.min(d, P - d); };
  return { P, wrap, point, nearest, piece, apart };
}

/** How wide a gate stands open, metres: a little more than the lane through it. */
export const gateWidth = (r: Recipe) => Math.max(4, Math.min(12, r.fronts * 0.6));
/** How far inside the wall the fill begins: half a street and the wall's own foot. */
export const wallRoom = (r: Recipe) => Math.max(2, r.fronts / 2 + 1.5);

/**
 * A click on the wall (D410): a gate there, or the gate there closed. `shown`: where the gates stand now (x, y, …).
 * Gives the recipe's new gates: each so far round the outline; none left: no gates at all.
 */
export function toggleGate(outline: readonly number[], r: Recipe, shown: readonly number[], x: number, y: number): { gateAt?: number[]; gates?: number } {
  const w = wayRound(outline), here = w.nearest(x, y).s, at: number[] = [];
  for (let i = 0; i < shown.length; i += 2) at.push(w.nearest(shown[i], shown[i + 1]).s);
  const hit = at.findIndex((s) => w.apart(s, here) <= gateWidth(r) + 4);
  if (hit >= 0) at.splice(hit, 1); else at.push(here);
  return at.length ? { gateAt: at.map((s) => Math.round((s / w.P) * 1e5) / 1e5) } : { gateAt: undefined, gates: 0 };
}
/** How far a point lies from an outline, metres. */
export function ringDistance(outline: readonly number[], x: number, y: number): number { return wayRound(outline).nearest(x, y).d; }

/** A fill with a wall round it or a square in it (or both). */
export function walledFill(fill: FillOf, outline: readonly number[], r: Recipe, seed: number, o: Record<string, unknown>): FillMade {
  const none: FillMade = { streets: [], buildings: [], blocks: [], area: Math.abs(signed(outline)), covered: 0, usual: 0, cut: false, walls: [], areas: [], gates: [] };
  const inner = r.wall ? insetRing(outline, wallRoom(r)) : outline.slice();
  const made = inner ? fill(inner, r, seed, { ...o, plain: true }) : none;
  made.walls = []; made.areas = []; made.gates = [];
  made.area = none.area;
  const half = Math.max(0, r.fronts) / 2;
  const mid = (g: number[]) => { let x = 0, y = 0; for (let i = 0; i < g.length; i += 2) { x += g[i]; y += g[i + 1]; } return [x / (g.length / 2), y / (g.length / 2)]; };

  // The square: the block nearest the middle of the place (not a sliver at its edge), left open.
  if (r.square && inner && made.blocks.length) {
    const c = mid(inner), big = Math.max(...made.blocks.map(ringArea));
    let best: number[] | null = null, bd = Infinity;
    for (const b of made.blocks) { if (ringArea(b) < big * 0.5) continue; const m = mid(b), d = Math.hypot(m[0] - c[0], m[1] - c[1]); if (d < bd) { bd = d; best = b; } }
    if (best) {
      const sq = best;
      made.buildings = made.buildings.filter((b) => { const m = mid(b.geom); return !pointInRing(sq, m[0], m[1]); });
      made.areas.push({ kind: 'area', props: { cover: 'yard' }, geom: sq.map(r2) });
    }
  }

  // The wall and its gates.
  if (r.wall) {
    const w = wayRound(outline), gw = gateWidth(r), room = wallRoom(r);
    // (Where streets end at the fill's edge: there a gate leads straight into town.)
    const ends: number[] = [];
    if (inner) for (const s of made.streets) {
      const g = s.geom, closed = g.length >= 8 && g[0] === g[g.length - 2] && g[1] === g[g.length - 1];
      if (closed) continue;
      for (const k of [0, g.length - 2]) { let d = Infinity; for (let i = 0, j = inner.length - 2; i < inner.length; j = i, i += 2) d = Math.min(d, segDist(g[k], g[k + 1], inner[j], inner[j + 1], inner[i], inner[i + 1])); if (d < 1.5) ends.push(w.nearest(g[k], g[k + 1]).s); }
    }
    const snap = (s: number, reach: number) => { let best = s, bd = reach; for (const e of ends) { const d = w.apart(e, s); if (d < bd) { bd = d; best = e; } } return best; };
    const at: number[] = [];
    const add = (s: number) => { if (at.every((q) => w.apart(q, s) > gw + 3)) at.push(w.wrap(s)); };
    if (r.gateAt?.length) for (const f of r.gateAt) add(snap(f * w.P, 25));
    else { const n = Math.max(0, Math.min(200, Math.round(r.gates ?? 0))), start = mulberry(seed * 48611 + 5)() * w.P; for (let k = 0; k < n; k++) add(snap(start + (k * w.P) / n, w.P / (2 * n))); }
    at.sort((a, b) => a - b);
    const line = (g: number[]) => { if (g.length >= 4) made.walls!.push({ kind: 'road', props: { cls: r.wall!, straight: true }, geom: g.map(r2) }); };
    if (!at.length) line([...outline, outline[0], outline[1]]);
    else at.forEach((s, k) => { const from = s + gw / 2, to = at[(k + 1) % at.length] - gw / 2; if (w.wrap(to - from) > 2) line(w.piece(from, to)); });
    // Through each gate, a street: from a little outside to the nearest street inside.
    for (const s of at) {
      const [x, y, ox, oy] = w.point(s);
      made.gates.push(r2(x), r2(y));
      let qx = x - ox * room, qy = y - oy * room, qd = Infinity;
      for (const st of made.streets) for (let i = 0; i + 3 < st.geom.length; i += 2) {
        const ax = st.geom[i], ay = st.geom[i + 1], dx = st.geom[i + 2] - ax, dy = st.geom[i + 3] - ay, l2 = dx * dx + dy * dy;
        const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0, px = ax + dx * t, py = ay + dy * t, d = Math.hypot(px - x, py - y);
        if (d < qd) { qd = d; qx = px; qy = py; }
      }
      if (qd > 90) { qx = x - ox * room; qy = y - oy * room; }
      const stub = [x + ox * 12, y + oy * 12, x, y, qx, qy].map(r2);
      if (r.streets) made.streets.push({ kind: 'road', props: { cls: r.street, straight: true }, geom: stub });
      // (No house stands in the way from the gate in.)
      if (Math.hypot(qx - x, qy - y) > room + 1) made.buildings = made.buildings.filter((b) => { const m = mid(b.geom); if (segDist(m[0], m[1], x, y, qx, qy) < half) return false; for (let i = 0; i < b.geom.length; i += 2) if (segDist(b.geom[i], b.geom[i + 1], x, y, qx, qy) < half * 0.7) return false; return true; });
    }
  }
  const sizes = made.buildings.map((b) => ringArea(b.geom));
  made.covered = sizes.reduce((x, y) => x + y, 0);
  sizes.sort((x, y) => x - y);
  made.usual = sizes.length ? sizes[sizes.length >> 1] : 0;
  return made;
}
