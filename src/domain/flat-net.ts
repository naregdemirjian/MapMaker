// The street net (D8030): read from lines as they are drawn, never kept. Lines are split where they cross or
// touch (an end within reach of another line is carried onto it); what comes out is junctions, the stretches
// between them and the blocks the stretches enclose. Pure: plain numbers in, plain numbers out.

/** A line given to the net: its points (x, y, …); the rest is the caller's and comes back by the line's number. */
export interface NetLine { geom: readonly number[] }
export interface NetJunction { x: number; y: number; /** The stretches that end here. */ stretches: number[] }
/** A stretch of a line between two junctions. `loose`: it ends in nothing, or leads only to such stretches. */
export interface NetStretch { line: number; from: number; to: number; geom: number[]; length: number; loose: boolean }
/** A block: the ground the stretches close in, anticlockwise; `lines[k]`: the line the side from point k to the next lies on. */
export interface NetBlock { ring: number[]; lines: number[]; area: number }
export interface Net { junctions: NetJunction[]; stretches: NetStretch[]; blocks: NetBlock[] }

const CELL = 40;
const key = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768);

/**
 * The net of some lines. `reach`: an end so near another line (metres) is joined to it. Lines that lie along each
 * other are not joined (they cross where they part). A line that crosses itself is split there too.
 */
export function netOf(lines: readonly NetLine[], o: { reach?: number; /** Dead ends stay in the blocks they stand in: a block's ring runs out along one and back. */ spikes?: boolean } = {}): Net {
  const reach = o.reach ?? 0.5;
  const L = lines.map((l) => Array.from(l.geom));
  // The sides of every line, by the squares they pass.
  interface Seg { l: number; k: number }
  const grid = new Map<number, Seg[]>();
  const each = (ax: number, ay: number, bx: number, by: number, pad: number, fn: (c: number) => void) => {
    for (let i = Math.floor((Math.min(ax, bx) - pad) / CELL); i <= Math.floor((Math.max(ax, bx) + pad) / CELL); i++) for (let j = Math.floor((Math.min(ay, by) - pad) / CELL); j <= Math.floor((Math.max(ay, by) + pad) / CELL); j++) fn(key(i, j));
  };
  const index = () => {
    grid.clear();
    L.forEach((g, l) => { for (let k = 0; k + 3 < g.length; k += 2) each(g[k], g[k + 1], g[k + 2], g[k + 3], 0, (c) => { const a = grid.get(c); if (a) a.push({ l, k }); else grid.set(c, [{ l, k }]); }); });
  };
  index();
  // Ends carried onto the line they stop short of (or run a little past: left as they are, they cross).
  if (reach > 0) {
    let moved = false;
    L.forEach((g, l) => {
      if (g.length < 4) return;
      const closed = Math.hypot(g[0] - g[g.length - 2], g[1] - g[g.length - 1]) < 1e-6;
      if (closed) return;
      for (const e of [0, g.length - 2]) {
        const x = g[e], y = g[e + 1];
        let best = reach, bx = x, by = y;
        const seen = new Set<Seg>();
        each(x, y, x, y, reach, (c) => {
          for (const s of grid.get(c) ?? []) {
            if (s.l === l || seen.has(s)) continue;
            seen.add(s);
            const q = L[s.l], ax = q[s.k], ay = q[s.k + 1], dx = q[s.k + 2] - ax, dy = q[s.k + 3] - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0, d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
            if (d < best) { best = d; bx = ax + dx * t; by = ay + dy * t; }
          }
        });
        if (best < reach && best > 1e-9) { g[e] = bx; g[e + 1] = by; moved = true; }
      }
    });
    if (moved) index();
  }
  // The places every line is split at: its ends, and where it meets another side.
  const cuts: Array<Array<{ at: number; x: number; y: number }>> = L.map((g) => (g.length >= 4 ? [{ at: 0, x: g[0], y: g[1] }, { at: g.length / 2 - 1, x: g[g.length - 2], y: g[g.length - 1] }] : []));
  const EPS = 0.02;
  for (const list of grid.values()) {
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const A = list[a], B = list[b];
      if (A.l === B.l && Math.abs(A.k - B.k) <= 2) continue;
      const p = L[A.l], q = L[B.l], ax = p[A.k], ay = p[A.k + 1], rx = p[A.k + 2] - ax, ry = p[A.k + 3] - ay, cx = q[B.k], cy = q[B.k + 1], sx = q[B.k + 2] - cx, sy = q[B.k + 3] - cy;
      const den = rx * sy - ry * sx, la = Math.hypot(rx, ry), lb = Math.hypot(sx, sy);
      if (la < 1e-9 || lb < 1e-9 || Math.abs(den) < 1e-9 * la * lb) continue;
      const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den, ta = EPS / la, tb = EPS / lb;
      if (t < -ta || t > 1 + ta || u < -tb || u > 1 + tb) continue;
      const tc = Math.max(0, Math.min(1, t)), uc = Math.max(0, Math.min(1, u));
      // (A touch at an end is that end itself, so that both lines get the very same place.)
      const x = uc === 0 || uc === 1 ? cx + sx * uc : tc === 0 || tc === 1 ? ax + rx * tc : ax + rx * tc, y = uc === 0 || uc === 1 ? cy + sy * uc : ay + ry * tc;
      // (Two sides that share several squares are found in each: the same place again is the same junction.)
      cuts[A.l].push({ at: A.k / 2 + tc, x, y });
      cuts[B.l].push({ at: B.k / 2 + uc, x, y });
    }
  }
  // Junctions: places within a few centimetres are one.
  const junctions: NetJunction[] = [], jgrid = new Map<number, number[]>(), JC = 0.25, JR = 0.06;
  const junction = (x: number, y: number): number => {
    const i = Math.floor(x / JC), j = Math.floor(y / JC);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const n of jgrid.get(key(i + di, j + dj)) ?? []) if (Math.hypot(junctions[n].x - x, junctions[n].y - y) < JR) return n;
    const n = junctions.push({ x, y, stretches: [] }) - 1, c = key(i, j), a = jgrid.get(c);
    if (a) a.push(n); else jgrid.set(c, [n]);
    return n;
  };
  const stretches: NetStretch[] = [];
  L.forEach((g, l) => {
    const cs = cuts[l].sort((a, b) => a.at - b.at);
    let prev = -1, prevAt = 0;
    for (const c of cs) {
      const n = junction(c.x, c.y);
      if (prev >= 0) {
        const geom = [junctions[prev].x, junctions[prev].y];
        for (let k = Math.floor(prevAt) + 1; k <= Math.ceil(c.at) - 1; k++) if (k > prevAt + 1e-9 && k < c.at - 1e-9) geom.push(g[k * 2], g[k * 2 + 1]);
        geom.push(junctions[n].x, junctions[n].y);
        let length = 0;
        for (let k = 0; k + 3 < geom.length; k += 2) length += Math.hypot(geom[k + 2] - geom[k], geom[k + 3] - geom[k + 1]);
        // (A line that comes back to where it began, a ring, is a stretch from a junction to itself.)
        if (n !== prev ? length > 1e-6 : length > 1) { const s = stretches.push({ line: l, from: prev, to: n, geom, length, loose: false }) - 1; junctions[prev].stretches.push(s); junctions[n].stretches.push(s); }
      }
      prev = n; prevAt = c.at;
    }
  });
  // Loose stretches: those that end in nothing, and those that lead only to such.
  const deg = junctions.map((j) => j.stretches.length), queue: number[] = [];
  junctions.forEach((_, n) => { if (deg[n] === 1) queue.push(n); });
  while (queue.length) {
    const n = queue.pop()!;
    if (deg[n] !== 1) continue;
    const s = junctions[n].stretches.find((k) => !stretches[k].loose);
    if (s === undefined) continue;
    const st = stretches[s];
    st.loose = true;
    const other = st.from === n ? st.to : st.from;
    deg[n]--; deg[other]--;
    if (deg[other] === 1) queue.push(other);
  }
  // Blocks: round each junction the stretches in the order of their bearings; from a stretch's end on by the
  // next one clockwise from the way back, which keeps the ground closed in on the left.
  const out: number[][] = junctions.map(() => []), ang: number[] = [];
  stretches.forEach((st, s) => {
    const g = st.geom, n = g.length;
    ang[2 * s] = Math.atan2(g[3] - g[1], g[2] - g[0]); ang[2 * s + 1] = Math.atan2(g[n - 3] - g[n - 1], g[n - 4] - g[n - 2]);
    if (st.loose && !o.spikes) return;
    out[st.from].push(2 * s); out[st.to].push(2 * s + 1);
  });
  const place = new Map<number, number>();
  // (D8048) Two stretches that lie on one another from junction to junction (an outline out along a street and back)
  // stand in one order at the one end and in the other at the other end: else the ground on their two sides is swapped.
  const far = (h: number) => (h & 1 ? stretches[h >> 1].from : stretches[h >> 1].to);
  out.forEach((list, n) => { list.sort((a, b) => ang[a] - ang[b] || (far(a) === far(b) && n < far(a) ? b - a : a - b)); list.forEach((h, i) => place.set(h, i)); });
  const done = new Uint8Array(stretches.length * 2), blocks: NetBlock[] = [];
  for (let h0 = 0; h0 < done.length; h0++) {
    if (done[h0] || (stretches[h0 >> 1].loose && !o.spikes)) continue;
    const ring: number[] = [], lns: number[] = [];
    let h = h0, guard = 0;
    do {
      done[h] = 1;
      const st = stretches[h >> 1], g = st.geom, fwd = !(h & 1);
      if (fwd) for (let k = 0; k + 3 < g.length; k += 2) { ring.push(g[k], g[k + 1]); lns.push(st.line); }
      else for (let k = g.length - 2; k >= 2; k -= 2) { ring.push(g[k], g[k + 1]); lns.push(st.line); }
      const at = fwd ? st.to : st.from, list = out[at], i = place.get(h ^ 1)!;
      h = list[(i - 1 + list.length) % list.length];
    } while (h !== h0 && ++guard < 100000);
    let area = 0;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) area += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
    area /= 2;
    if (area > 1) blocks.push({ ring, lines: lns, area });
  }
  return { junctions, stretches, blocks };
}
