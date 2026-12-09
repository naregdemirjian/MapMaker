// The story line (D365, D366): the timeline as lines that events are stops on. One line splits by itself where
// things happen at once and joins again after; what lies inside a longer event is laid inside it, on a ground of
// its own, which can be folded to one stop. Pure: given the events, where everything is drawn. Four blocks: lines,
// stops, sections (later), the ruler (even: in order, each start with room; or by time).

/** An event as the story line takes it: its dates in years, the lines it is on, how wide its name is written. */
export interface SLEvent {
  id: string; t0: number; t1: number | null; lines: string[]; labelW: number;
  /** What it belongs to (its groups): it lies inside a longer event only if they share one, or either has none. */
  kin?: string[];
}

export interface SLOptions {
  /** Even: every moment something starts gets the same room. Time: true distances. */
  ruler: 'even' | 'time';
  /** The room between two moments (even), in pixels. */
  step: number;
  /** Pixels a year (by time). */
  pxPerYear: number;
  /** The lines, top to bottom (one: a single line holding everything). */
  lines: string[];
  /** Longer events folded to one stop. */
  folded: ReadonlySet<string>;
}

/** A stop: an event on a line. A lasting one runs from x0 to x1. Folded: a longer event with `within` events in it. */
export interface SLStop { id: string; line: string; x0: number; x1: number; y: number; lasting: boolean; side: -1 | 1; level: number; within: number; labelX: number }
/** The ground of a longer event, open: what is inside it is laid on it. */
export interface SLGround { id: string; line: string; x0: number; x1: number; y0: number; y1: number; y: number; within: number }
/** A piece of a line: the line itself, or a strand split off it. */
export interface SLPath { line: string; d: string; strand: boolean }
/** One event on several lines: its stops joined. */
export interface SLBridge { id: string; x: number; y0: number; y1: number }
/** A long quiet gap squeezed (even ruler). */
export interface SLGap { x: number; years: number }
export interface SLLine { id: string; y: number; x0: number; x1: number; top: number; bottom: number }
export interface SLLaid {
  stops: SLStop[]; grounds: SLGround[]; paths: SLPath[]; bridges: SLBridge[]; gaps: SLGap[]; lines: SLLine[];
  width: number; height: number;
  /** Where a date lies along the ruler, and the date at a place along it. */
  xOf: (t: number) => number; tOf: (x: number) => number;
}

export const SL = { pad: 70, label: 32, stem: 14, bare: 13, laneGap: 14, lineGap: 34, head: 24, padV: 10, groundPad: 16, pill: 26, levels: 3 };

interface Node { e: SLEvent; kids: Node[]; end: number }
const endOf = (e: SLEvent) => e.t1 ?? e.t0;

/** The events of one line as a tree: each inside the shortest longer event that holds it (D211's rule). */
export function nestEvents(events: SLEvent[]): Node[] {
  const nodes = events.map((e) => ({ e, kids: [] as Node[], end: endOf(e) }));
  const byLength = [...nodes].sort((a, b) => (a.end - a.e.t0) - (b.end - b.e.t0));
  const top: Node[] = [];
  for (const n of nodes) {
    const len = n.end - n.e.t0;
    const holder = byLength.find((c) => c !== n && c.end - c.e.t0 > len && c.e.t0 <= n.e.t0 && n.end <= c.end && together(c.e, n.e));
    if (holder) holder.kids.push(n); else top.push(n);
  }
  const order = (l: Node[]) => { l.sort((a, b) => a.e.t0 - b.e.t0 || (b.end - b.e.t0) - (a.end - a.e.t0) || (a.e.id < b.e.id ? -1 : 1)); l.forEach((n) => order(n.kids)); };
  order(top);
  return top;
}
/** Whether two events belong together: one of them in no group, or both in one. */
function together(a: SLEvent, b: SLEvent): boolean {
  return !a.kin?.length || !b.kin?.length || a.kin.some((k) => b.kin!.includes(k));
}
const countIn = (n: Node): number => n.kids.reduce((s, k) => s + 1 + countIn(k), 0);

/** The ruler: where each date lies. Even: the moments things start, in order, a step apart; between them, in proportion. */
export function ruler(starts: number[], ends: number[], o: Pick<SLOptions, 'ruler' | 'step' | 'pxPerYear'>, room: ReadonlyMap<number, number> = new Map()): { xOf: (t: number) => number; tOf: (x: number) => number; gaps: SLGap[]; width: number } {
  const ms = [...new Set(starts)].sort((a, b) => a - b);
  if (!ms.length) return { xOf: () => SL.pad, tOf: () => 0, gaps: [], width: SL.pad * 2 };
  const last = Math.max(ms[ms.length - 1], ...ends);
  if (o.ruler === 'time') {
    const t0 = ms[0], k = o.pxPerYear;
    return { xOf: (t) => SL.pad + (t - t0) * k, tOf: (x) => t0 + (x - SL.pad) / k, gaps: [], width: SL.pad * 2 + (last - t0) * k };
  }
  const n = ms.length, tail = last > ms[n - 1] ? 0.6 : 0;
  // (The room after a moment: a step, unless told otherwise.)
  const at: number[] = [SL.pad];
  for (let i = 1; i < n; i++) at.push(at[i - 1] + (room.get(ms[i - 1]) ?? o.step));
  const xi = (i: number) => at[i];
  // (Before the first and after the last moment: at the pace of the nearest step, so every place has a date.)
  const pace = n > 1 ? (ms[n - 1] - ms[0]) / (n - 1) || 1 : 1;
  const xOf = (t: number): number => {
    if (t <= ms[0]) return xi(0) - Math.min(0.6, (ms[0] - t) / pace) * o.step;
    if (t >= ms[n - 1]) return xi(n - 1) + (last > ms[n - 1] ? Math.min(1, (t - ms[n - 1]) / (last - ms[n - 1])) * tail : Math.min(0.6, (t - ms[n - 1]) / pace)) * o.step;
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (ms[m] <= t) a = m; else b = m; }
    return xi(a) + ((t - ms[a]) / (ms[b] - ms[a])) * (xi(b) - xi(a));
  };
  const tOf = (x: number): number => {
    if (x <= at[0]) return ms[0] + ((x - at[0]) / o.step) * pace;
    if (x >= at[n - 1]) { const f = (x - at[n - 1]) / o.step; return last > ms[n - 1] && tail ? ms[n - 1] + Math.min(1, f / tail) * (last - ms[n - 1]) : ms[n - 1] + f * pace; }
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (at[m] <= x) a = m; else b = m; }
    return ms[a] + ((x - at[a]) / (at[b] - at[a])) * (ms[b] - ms[a]);
  };
  // Long quiet gaps: many times the usual distance between two moments.
  const gaps: SLGap[] = [];
  if (n >= 4) {
    const ds = ms.slice(1).map((m, i) => m - ms[i]).sort((a, b) => a - b), med = ds[ds.length >> 1];
    for (let i = 0; i < n - 1; i++) { const d = ms[i + 1] - ms[i]; if (med > 0 && d >= med * 8) gaps.push({ x: (xi(i) + xi(i + 1)) / 2, years: d }); }
  }
  return { xOf, tOf, gaps, width: at[n - 1] + tail * o.step + SL.pad };
}

interface Block { stops: SLStop[]; grounds: SLGround[]; paths: SLPath[]; up: number; down: number; x0: number; x1: number }
const S = (x0: number, y0: number, x1: number, y1: number) => `C${(x0 + x1) / 2},${y0} ${(x0 + x1) / 2},${y1} ${x1},${y1}`;

/**
 * Some events of a line (all of it, or what lies inside a longer one) laid about y = 0: those overlapping in time on
 * strands of their own, the first on the line itself, the others above and below in turn.
 */
function sequence(nodes: Node[], line: string, xOf: (t: number) => number, o: SLOptions, turn: { n: number }, bend: number, shared?: Map<string, number[]>): Block {
  const out: Block = { stops: [], grounds: [], paths: [], up: SL.bare, down: SL.bare, x0: Infinity, x1: -Infinity };
  /** The right edge of the last name written at each level, by lane and side. */
  const written = shared ?? new Map<string, number[]>();
  let i = 0;
  while (i < nodes.length) {
    // A cluster: events that overlap one after another.
    let j = i + 1, reach = nodes[i].end;
    while (j < nodes.length && (nodes[j].e.t0 < reach || nodes[j].e.t0 === nodes[j - 1].e.t0)) { reach = Math.max(reach, nodes[j].end); j++; }
    const cluster = nodes.slice(i, j);
    i = j;
    // Lanes: each event on the first where nothing runs any more.
    const laneEnd: number[] = [], laneStart: number[] = [], laneOf: number[] = [];
    for (const n of cluster) {
      let l = laneEnd.findIndex((end, k) => end <= n.e.t0 && laneStart[k] !== n.e.t0);
      if (l < 0) l = laneEnd.length;
      laneEnd[l] = n.end; laneStart[l] = n.e.t0; laneOf.push(l);
    }
    const lanes = laneEnd.length;
    // Each event's own block: a longer one, open, holds a sequence; the others are stops with their names.
    interface Item { n: Node; lane: number; x0: number; x1: number; up: number; down: number; inner: Block | null; stop: SLStop | null }
    const items: Item[] = cluster.map((n, k) => {
      const lane = laneOf[k], x0 = xOf(n.e.t0), within = n.kids.length ? countIn(n) : 0;
      if (n.kids.length && !o.folded.has(n.e.id)) {
        // (On the line itself, what is inside goes on writing names where the line left off.)
        const inner = lane === 0 ? sequence(n.kids, line, xOf, o, turn, bend, written) : sequence(n.kids, line, xOf, o, { n: 0 }, bend);
        const x1 = Math.max(xOf(n.end), inner.x1, x0 + Math.min(n.e.labelW + 60, 260));
        return { n, lane, x0: x0 - SL.groundPad, x1: x1 + SL.groundPad, up: inner.up + SL.head + SL.padV, down: inner.down + SL.padV, inner, stop: null };
      }
      const folded = within > 0;
      const lasting = n.e.t1 !== null && n.e.t1 > n.e.t0;
      const x1 = folded ? Math.max(xOf(n.end), x0 + n.e.labelW + 34) : lasting ? Math.max(xOf(n.end), x0 + 16) : x0;
      const side: -1 | 1 = lanes === 1 ? (turn.n++ % 2 ? 1 : -1) : lane === 0 ? -1 : lane % 2 ? -1 : 1;
      // Its name: over the stop (the middle of a lasting one), on the first level with room.
      const cx = folded ? (x0 + x1) / 2 : lasting ? (x0 + Math.min(x1, x0 + 120)) / 2 : x0;
      let level = 0;
      if (!folded) {
        const key = `${lane}|${side}`, edges = written.get(key) ?? [];
        written.set(key, edges);
        const left = cx - n.e.labelW / 2 - 6;
        level = edges.findIndex((r) => r <= left);
        if (level < 0) level = edges.length < SL.levels ? edges.length : edges.indexOf(Math.min(...edges));
        edges[level] = cx + n.e.labelW / 2 + 6;
      }
      const room = folded ? SL.pill / 2 + 4 : SL.stem + (level + 1) * SL.label;
      const stop: SLStop = { id: n.e.id, line, x0, x1, y: 0, lasting: lasting || folded, side, level, within, labelX: cx };
      return { n, lane, x0, x1, up: folded ? room + 14 : side < 0 ? room : SL.bare, down: folded ? room : side > 0 ? room : SL.bare, inner: null, stop };
    });
    // The lanes' heights: 0 on the line, odd ones above it, even ones below.
    const up = Array(lanes).fill(SL.bare), down = Array(lanes).fill(SL.bare), y = Array(lanes).fill(0);
    for (const it of items) { up[it.lane] = Math.max(up[it.lane], it.up); down[it.lane] = Math.max(down[it.lane], it.down); }
    let above = 0, below = 0;
    for (let l = 1; l < lanes; l++) {
      if (l % 2) { y[l] = y[above] - up[above] - SL.laneGap - down[l]; above = l; } else { y[l] = y[below] + down[below] + SL.laneGap + up[l]; below = l; }
    }
    out.up = Math.max(out.up, up[above] - y[above]);
    out.down = Math.max(out.down, y[below] + down[below]);
    for (const it of items) {
      const dy = y[it.lane];
      if (it.stop) out.stops.push({ ...it.stop, y: dy });
      if (it.inner) {
        out.grounds.push({ id: it.n.e.id, line, x0: it.x0, x1: it.x1, y0: dy - it.up, y1: dy + it.down, y: dy, within: countIn(it.n) });
        for (const s of it.inner.stops) out.stops.push({ ...s, y: s.y + dy });
        for (const g of it.inner.grounds) out.grounds.push({ ...g, y0: g.y0 + dy, y1: g.y1 + dy, y: g.y + dy });
        for (const p of it.inner.paths) out.paths.push({ ...p, d: shiftPath(p.d, dy) });
      }
      out.x0 = Math.min(out.x0, it.x0); out.x1 = Math.max(out.x1, it.x1);
    }
    // The strands: off the line before their first event, back onto it after their last.
    for (let l = 1; l < lanes; l++) {
      const mine = items.filter((it) => it.lane === l);
      const a = Math.min(...mine.map((it) => it.x0)), b = Math.max(...mine.map((it) => it.x1));
      // (A strand far from the line leaves it more gently.)
      const bl = Math.max(bend, Math.min(90, Math.abs(y[l]) * 0.5));
      out.paths.push({ line, strand: true, d: `M${a - bl},0 ${S(a - bl, 0, a, y[l])} L${b},${y[l]} ${S(b, y[l], b + bl, 0)}` });
      out.x0 = Math.min(out.x0, a - bl); out.x1 = Math.max(out.x1, b + bl);
    }
  }
  if (!nodes.length) { out.x0 = 0; out.x1 = 0; }
  return out;
}
/** A path moved down by dy (its numbers are pairs x,y). */
const shiftPath = (d: string, dy: number) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_m, x: string, y: string) => `${x},${Number(y) + dy}`);

/** The story line laid out: each line with its events, one under another; an event on several lines bridged. */
export function layoutStoryline(events: SLEvent[], o: SLOptions): SLLaid {
  // What is seen: not what lies inside a folded event (so the ruler gives it no room).
  const trees = new Map<string, Node[]>(), seen = new Set<string>();
  for (const line of o.lines) {
    const tree = nestEvents(events.filter((e) => e.lines.includes(line)));
    trees.set(line, tree);
    const walk = (l: Node[]) => { for (const n of l) { seen.add(n.e.id); if (!o.folded.has(n.e.id)) walk(n.kids); } };
    walk(tree);
  }
  const shown = events.filter((e) => seen.has(e.id));
  // (Moments at which only open longer events begin.)
  const open = new Set<string>();
  for (const tree of trees.values()) { const walk = (l: Node[]) => { for (const n of l) if (n.kids.length && !o.folded.has(n.e.id)) { open.add(n.e.id); walk(n.kids); } }; walk(tree); }
  const named = new Set(shown.filter((e) => !open.has(e.id)).map((e) => e.t0));
  // The room after each moment: less where only longer events open (nothing to name there), more after a folded one's name.
  const room = new Map<number, number>();
  for (const e of shown) if (open.has(e.id) && !named.has(e.t0)) room.set(e.t0, o.step * 0.4);
  const holds = new Set<string>();
  for (const tree of trees.values()) { const walk = (l: Node[]) => { for (const n of l) { if (n.kids.length) holds.add(n.e.id); walk(n.kids); } }; walk(tree); }
  for (const e of shown) if (holds.has(e.id) && !open.has(e.id)) room.set(e.t0, Math.max(room.get(e.t0) ?? o.step, e.labelW + 62));
  const r = ruler(shown.map((e) => e.t0), shown.map(endOf), o, room);
  const bend = Math.max(18, Math.min(40, o.ruler === 'even' ? o.step * 0.28 : 30));
  const laid: SLLaid = { stops: [], grounds: [], paths: [], bridges: [], gaps: r.gaps, lines: [], width: r.width, height: 0, xOf: r.xOf, tOf: r.tOf };
  let y = 12;
  for (const line of o.lines) {
    const tree = trees.get(line)!;
    if (!tree.length) continue;
    const b = sequence(tree, line, r.xOf, o, { n: 0 }, bend);
    const at = y + b.up, x0 = b.x0 - 34, x1 = b.x1 + 34;
    laid.lines.push({ id: line, y: at, x0, x1, top: y, bottom: at + b.down });
    laid.paths.push({ line, strand: false, d: `M${x0},${at} L${x1},${at}` });
    for (const p of b.paths) laid.paths.push({ ...p, d: shiftPath(p.d, at) });
    for (const s of b.stops) laid.stops.push({ ...s, y: s.y + at });
    for (const g of b.grounds) laid.grounds.push({ ...g, y0: g.y0 + at, y1: g.y1 + at, y: g.y + at });
    laid.width = Math.max(laid.width, x1 + SL.pad);
    y = at + b.down + SL.lineGap;
  }
  laid.height = y - SL.lineGap + 12;
  // One event on several lines: its stops joined.
  const places = new Map<string, Array<{ x: number; y: number }>>();
  for (const s of laid.stops) { const l = places.get(s.id) ?? []; l.push({ x: s.x0, y: s.y }); places.set(s.id, l); }
  for (const g of laid.grounds) { const l = places.get(g.id) ?? []; l.push({ x: g.x0 + SL.groundPad, y: g.y }); places.set(g.id, l); }
  for (const [id, l] of places) if (l.length > 1) laid.bridges.push({ id, x: l[0].x, y0: Math.min(...l.map((p) => p.y)), y1: Math.max(...l.map((p) => p.y)) });
  return laid;
}
