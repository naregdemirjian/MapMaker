// The story line (D377 to D379): the timeline as lines that events are stops on. One line splits by itself where
// things happen at once and joins again after; what lies inside a longer event is laid inside it, on a ground of
// its own, which can be folded to one stop. Pure: given the events and the room each name takes, where everything is
// drawn. Nothing overlaps: a name goes on the side and at the distance where it meets no other (its box may be any
// size: a name over several lines, a card with a picture); zoomed out, crowded events are gathered into one stop and
// longer events too short to open are folded (D379).

/** An event as the story line takes it: its dates in years, the lines it is on, the box its name takes. */
export interface SLEvent {
  id: string; t0: number; t1: number | null; lines: string[];
  /** The box of its name and date (or its card), set beside its stop. */
  box: { w: number; h: number };
  /** The width of its title (name and date on one line), as a longer event laid open; the box's width if not given. */
  titleW?: number;
  /** Its name on one line, as written in a folded stop (the box's width if not given). */
  pillW?: number;
  /** Where its name must go (else where the look puts names). */
  side?: -1 | 1;
  /** What it belongs to (its groups): it lies inside a longer event only if they share one, or either has none. */
  kin?: string[];
  /** (D519, storyline-41) Never drawn inside a longer event that holds it by its dates alone. */
  apart?: boolean;
  /** (D642) The width its name (with its date, if shown) takes written inside a bar, along it. */
  barW?: number;
  /**
   * (D648) Whose it is (groups, who takes part, countries): in the Bars look a moment sits only on a bar it shares one
   * with (or on any, where either has none).
   */
  who?: string[];
  /**
   * (D649) Holds nothing and takes no lane of its own: characters at one place for a while (their lines run together
   * under it), so what happens meanwhile stays on the line itself. Never gathered, never a bar.
   */
  hollow?: boolean;
  /**
   * (D651) A meeting of characters named on the highest of its lines: its name may also go on the other side, this far
   * out at least (past the lines that come in under it), where meetings close together would stack their names.
   */
  under?: number;
}

/** The sizes the look gives (D379): every distance the layout keeps. */
export interface SLMetrics {
  /** From a stop's edge to its name. */
  stem: number;
  /** A stop's size, and the line's thickness. */
  stop: number; line: number;
  laneGap: number; lineGap: number;
  /** The length of a strand's bend. */
  bend: number;
  /** Room inside a longer event's ground, and its title's height. */
  groundPad: number; head: number;
  /** A folded event's height, and the line of words under it. */
  pill: number; pillText: number;
  place: 'alternate' | 'above' | 'below';
  /** The room each name needs: closer, crowded events are gathered into one stop (0: never). */
  gather: number;
  /** The box of a gathered stop's words. */
  gatherBox: { w: number; h: number };
  /**
   * (D569, storyline-35) How far names may stand from a line, on each side, before crowded events are gathered: the
   * room the view has above and below it, where names are stacked one over another first (0: one row each side).
   */
  reach: number;
  /** (D623) The height of a row of section headings, over the lines. */
  sectionHead: number;
  /**
   * (D642) The shape of the look: lines (names above and below), columns (names on one side, `place` below) or bars
   * (a lasting event as a bar `bar` thick with its name inside, or after its end where it is too short). (D691) Rows:
   * the other kind of chart, a timeline (`charts/rows-layout.ts` lays it).
   */
  form: 'lines' | 'columns' | 'bars' | 'rows';
  bar: number;
  /** (D642) A name's box centred over its stop, or starting at it (columns across: text that reads from the line on). */
  align: 'middle' | 'start';
}
export const METRICS: SLMetrics = { stem: 14, stop: 13, line: 4.5, laneGap: 14, lineGap: 34, bend: 40, groundPad: 16, head: 24, pill: 26, pillText: 15, place: 'alternate', gather: 120, gatherBox: { w: 100, h: 30 }, reach: 0, sectionHead: 26, form: 'lines', bar: 22, align: 'middle' };

/**
 * (D623) A section as the layout takes it: a named stretch across all the lines (an age, a book), from t0 to t1 (null:
 * to the end of the story), and the width its heading takes.
 */
export interface SLSectionIn { id: string; t0: number; t1: number | null; /** How wide its heading is; (D691) its name alone. */ w: number; name?: number }
/** (D623) A section laid out: its band from x0 to x1 (within the lines' length), its heading in row `row` over the lines. */
export interface SLSection { id: string; x0: number; x1: number; row: number; t0: number; t1: number | null; /** Cut short at the lines' start or end (the story goes on past it there). */ cut0: boolean; cut1: boolean; /** (D691) How long its heading may be, past its band too: as far as the next one beside it. */ room?: number; /** (D691) Where its heading stands, if before its band: at the chart's end there is no more room after it. */ from?: number }

export interface SLOptions {
  /**
   * Even: every moment something starts gets the same room. Time: true distances. (D623) Squeezed: true distances,
   * but long quiet gaps (many times the usual distance between two moments) given only a step of room, and marked.
   */
  ruler: 'even' | 'time' | 'squeezed';
  /** The room between two moments (even), in pixels. */
  step: number;
  /** Pixels a year (by time). */
  pxPerYear: number;
  /** The lines, top to bottom (one: a single line holding everything). */
  lines: string[];
  /** Longer events folded to one stop by hand. */
  folded: ReadonlySet<string>;
  m?: Partial<SLMetrics>;
  /** (D623) Sections: bands behind all the lines, their headings over them. */
  sections?: SLSectionIn[];
  /**
   * (D629) Where lines share a stop: they meet (the lines ordered so that those meeting often lie side by side, and
   * each comes over to the highest of them, runs beside it through one stop and goes back after). Else (missing:
   * as before) each line has the stop and they are bridged.
   */
  meet?: boolean;
  /**
   * (D648) Lines with dates of their own (a country's: from its first land to its last), drawn that long even where
   * they have no events (within the story's length), each perhaps starting from another line and ending in one.
   */
  spans?: ReadonlyMap<string, SLSpan>;
  /** (D649) Lines with dates of their own put in the order where those meeting lie close all the same (characters'). */
  reorder?: boolean;
}

/**
 * (D648) A line's own dates (years): from t0 to t1 (null: from the story's start, to its end); `from`, the line it
 * starts from (a bend off it at its start); `into`, the line it ends in; `gaps`, stretches it is not there (dashed).
 */
export interface SLSpan { t0: number | null; t1: number | null; from?: string | null; into?: string | null; gaps?: Array<[number, number]> }

/**
 * A stop: an event on a line (a dot, or a bar from x0 to x1 if it lasts), a longer event folded to one stop, or
 * crowded events gathered. Its name's box: on `side`, `off` from the line to its near edge, centred on `labelX`.
 */
export interface SLStop {
  id: string; line: string; kind: 'stop' | 'folded' | 'gathered';
  x0: number; x1: number; y: number; t0: number; t1: number; lasting: boolean;
  side: -1 | 1; off: number; labelX: number; w: number; h: number;
  /** Where its stem stands, if not under the middle of its name (a name slid along to keep clear). */
  at?: number;
  /** Events inside it (folded), or gathered in it. */
  within: number;
  /** Folded because it was too short to open at this zoom (not by hand). */
  auto?: boolean;
  /** The events gathered (and all inside them). */
  gathered?: string[];
  /** (D642) Drawn as a bar (the Bars look): its name inside it, or (too short, or a moment on it there) above or below. */
  bar?: 'in' | 'out';
  /** (D642) A bar's length free for its name and dates: up to the first moment on it. */
  room?: number;
  /** (D691) On a timeline: its name stands before it, near the end of the years. */
  before?: boolean;
}
/** The ground of a longer event, open: what is inside it is laid on it. */
export interface SLGround { id: string; line: string; x0: number; x1: number; y0: number; y1: number; y: number; within: number }
/** A piece of a line through its corners: the line itself, or a strand split off it (drawn with the look's bends). */
export interface SLPath { line: string; pts: Array<[number, number]>; strand: boolean }
/** One event on several lines: its stops joined. */
export interface SLBridge { id: string; x: number; y0: number; y1: number }
/**
 * (D629) Lines meeting at one stop: the event's stop on `host` (the highest of them), the others come over to it and
 * run beside it, one under another, from x0 to x1; drawn as one stop from y0 (the host's) to y1.
 */
export interface SLMeet { id: string; host: string; lines: string[]; x0: number; x1: number; y0: number; y1: number }
/** A long quiet gap squeezed (even ruler, or squeezed true time). */
export interface SLGap { x: number; years: number; /** (D691) The dates it lies between. */ t0?: number; t1?: number }
export interface SLLine {
  id: string; y: number; x0: number; x1: number; top: number; bottom: number;
  /** (D648) Where it bends off the line it starts from, and into the line it ends in (at that line's height). */
  from?: { line: string; x: number; y: number }; into?: { line: string; x: number; y: number };
  /** (D648) Stretches along it where it is not there (a country without land for a while), from x to x. */
  gaps?: Array<[number, number]>;
  /** (D691) Where its line is drawn, if not at `y` (a timeline's row: along its top). */
  at?: number;
}
export interface SLLaid {
  stops: SLStop[]; grounds: SLGround[]; paths: SLPath[]; bridges: SLBridge[]; gaps: SLGap[]; lines: SLLine[];
  /** (D629) Where lines meet (none unless asked). */
  meets: SLMeet[];
  /** (D623) The sections, and the room over the lines their headings take (0: none). */
  sections: SLSection[]; top: number;
  width: number; height: number;
  /** Where a date lies along the ruler, and the date at a place along it. */
  xOf: (t: number) => number; tOf: (x: number) => number;
  /** How many moments the ruler has (even), for fitting it all in view. */
  moments: number;
  /** (D691) A timeline: where its years stand over the rows, and how many pixels a year has (0: not true to time). */
  years?: { y: number; h: number; perYear: number; /** Where they end. */ end: number };
}

export const SL = { pad: 70, padV: 10 };

/** Where a stop's name box lies. */
export function labelRect(s: SLStop): { x0: number; y0: number; x1: number; y1: number } {
  const y0 = s.side < 0 ? s.y - s.off - s.h : s.y + s.off;
  return { x0: s.labelX - s.w / 2, x1: s.labelX + s.w / 2, y0, y1: y0 + s.h };
}

interface Node { e: SLEvent; kids: Node[]; end: number; gathered?: string[] }
const endOf = (e: SLEvent) => e.t1 ?? e.t0;

/**
 * The events of one line as a tree: each inside the shortest longer event that holds it (D211's rule). (D642) `flat`
 * (the Bars look): none inside another; an event that lasts is a bar, and what happens meanwhile sits on it.
 */
export function nestEvents(events: SLEvent[], flat = false): Node[] {
  const nodes = events.map((e) => ({ e, kids: [] as Node[], end: endOf(e) }));
  const byLength = [...nodes].sort((a, b) => (a.end - a.e.t0) - (b.end - b.e.t0));
  const top: Node[] = [];
  for (const n of nodes) {
    const len = n.end - n.e.t0;
    const holder = n.e.apart || flat ? undefined : byLength.find((c) => c !== n && !c.e.hollow && c.end - c.e.t0 > len && c.e.t0 <= n.e.t0 && n.end <= c.end && together(c.e, n.e));
    if (holder) holder.kids.push(n); else top.push(n);
  }
  const order = (l: Node[]) => { l.sort((a, b) => a.e.t0 - b.e.t0 || (b.end - b.e.t0) - (a.end - a.e.t0) || (a.e.id < b.e.id ? -1 : 1)); l.forEach((n) => order(n.kids)); };
  order(top);
  return top;
}
/** (D648) Whether a moment may sit on a bar: either is nobody's, or they share someone. */
const sameWho = (a: SLEvent, b: SLEvent) => !a.who?.length || !b.who?.length || a.who.some((k) => b.who!.includes(k));
/** Whether two events belong together: one of them in no group, or both in one. */
function together(a: SLEvent, b: SLEvent): boolean {
  return !a.kin?.length || !b.kin?.length || a.kin.some((k) => b.kin!.includes(k));
}
const countIn = (n: Node): number => n.kids.reduce((s, k) => s + 1 + countIn(k), 0);
const idsIn = (n: Node, out: string[] = []): string[] => { for (const k of n.kids) { out.push(k.e.id); idsIn(k, out); } return out; };

/** (D623) A section's edge: just before what starts there, so that what starts with a section lies inside it. */
const edgeOf = (t: number) => t - Math.max(1e-7, Math.abs(t) * 1e-12);
/**
 * (D623) The sections within the story, and their edges as moments of their own; on the even ruler half a step from the
 * moment before each and from the one after (`room`), so an edge falls between stops and the line grows no longer.
 */
export function sectionEdges(shown: readonly SLEvent[], o: SLOptions, room: Map<number, number>): { first: number; last: number; secs: SLSectionIn[]; edges: number[] } {
  const first = shown.length ? Math.min(...shown.map((e) => e.t0)) : 0, last = shown.length ? Math.max(...shown.map(endOf)) : 0;
  const secs = shown.length ? (o.sections ?? []).filter((s) => s.t0 <= last && (s.t1 === null || s.t1 > first)) : [];
  const edges = [...new Set(secs.flatMap((s) => [s.t0, s.t1]).filter((t): t is number => t !== null && t >= first && t <= last).map(edgeOf))].sort((a, b) => a - b);
  if (o.ruler === 'even' && edges.length) {
    const es = new Set(edges), all = [...new Set([...shown.map((e) => e.t0), ...edges])].sort((a, b) => a - b);
    all.forEach((t, i) => { if (!es.has(t)) return; if (i > 0 && !room.has(all[i - 1])) room.set(all[i - 1], o.step / 2); room.set(t, o.step / 2); });
  }
  return { first, last, secs, edges };
}
/**
 * (D623) The sections' headings in rows, each in the first row where it meets none before it; none left of `lo`. (`most`,
 * D691: whole, past their bands' ends too, as long as that takes no more rows than so many, else their names alone; none
 * past `hi`.)
 */
export function headingRows(secs: readonly SLSectionIn[], lo: number, xOf: (t: number) => number, most = 0, hi = Infinity): Array<{ s: SLSectionIn; row: number; x: number }> {
  const place = (whole: ((s: SLSectionIn) => number) | null) => {
    const out: Array<{ s: SLSectionIn; row: number; x: number }> = [], rowEnd: number[] = [];
    for (const s of [...secs].sort((a, b) => a.t0 - b.t0)) {
      // (A heading wider than its band is cut short to it when drawn: it reaches no further than the band.)
      const w = whole ? whole(s) : s.w, at = xOf(edgeOf(s.t0)), x = Math.max(lo, whole ? Math.min(at, hi - w - 20) : at), band = s.t1 === null ? Infinity : xOf(edgeOf(s.t1));
      let row = rowEnd.findIndex((end) => end <= x + 0.5);
      if (row < 0) row = rowEnd.length;
      // (Whole: its row is its own as long as its band runs, too. There its name goes with the view.)
      rowEnd[row] = whole ? Math.max(x + w + 24, band) : Math.min(x + w + 24, band);
      out.push({ s, row, x });
    }
    return { out, rows: rowEnd.length };
  };
  if (most) for (const wide of [(s: SLSectionIn) => s.w, (s: SLSectionIn) => s.name ?? s.w]) { const p = place(wide); if (p.rows <= most) return p.out; }
  return place(null).out;
}
/** (D623) Each section's band within a stretch along the chart (cut short where the story goes on past it). */
export function sectionBands(placed: ReadonlyArray<{ s: SLSectionIn; row: number; x: number }>, lx0: number, lx1: number, xOf: (t: number) => number): SLSection[] {
  const out: SLSection[] = [];
  for (const { s, row, x } of placed) {
    const a = xOf(edgeOf(s.t0)), b = s.t1 === null ? Infinity : xOf(edgeOf(s.t1)), x0 = Math.max(lx0, a), x1 = Math.min(lx1, b);
    if (x1 - x0 >= 1) out.push({ id: s.id, x0, x1, row, t0: s.t0, t1: s.t1, cut0: a < lx0, cut1: b > lx1, ...(x < x0 - 0.5 ? { from: x } : {}) });
  }
  return out;
}

/** What a ruler gives: where a date lies and the date at a place; (D623) its pixels a year (by time), and which squeezed gap a date is after. */
export interface SLRuler { xOf: (t: number) => number; tOf: (x: number) => number; gaps: SLGap[]; width: number; ms: number[]; k: number; segOf: (t: number) => number }

/**
 * The ruler: where each date lies. Even: the moments things start, in order, a step apart; between them, in proportion.
 * (D623) `edges`: section edges, moments of their own (on the even ruler, given the room asked for), never counted as
 * events when long quiet gaps are looked for.
 */
export function ruler(starts: number[], ends: number[], o: Pick<SLOptions, 'ruler' | 'step' | 'pxPerYear'>, room: ReadonlyMap<number, number> = new Map(), edges: number[] = []): SLRuler {
  const ms = [...new Set([...starts, ...edges])].sort((a, b) => a - b);
  if (!ms.length) return { xOf: () => SL.pad, tOf: () => 0, gaps: [], width: SL.pad * 2, ms, k: o.pxPerYear, segOf: () => 0 };
  const last = Math.max(ms[ms.length - 1], ...ends);
  if (o.ruler === 'time') {
    const t0 = ms[0], k = o.pxPerYear;
    return { xOf: (t) => SL.pad + (t - t0) * k, tOf: (x) => t0 + (x - SL.pad) / k, gaps: [], width: SL.pad * 2 + (last - t0) * k, ms, k, segOf: () => 0 };
  }
  const edgeSet = new Set(edges);
  if (o.ruler === 'squeezed') return squeezed([...new Set(starts)], ends, edges, o, ms);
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
  // Long quiet gaps: many times the usual distance between two moments (moments something starts; not section edges).
  const gaps: SLGap[] = [];
  const evIdx = ms.map((_, i) => i).filter((i) => !edgeSet.has(ms[i]));
  if (evIdx.length >= 4) {
    const ds = evIdx.slice(1).map((m, i) => ms[m] - ms[evIdx[i]]).sort((a, b) => a - b), med = ds[ds.length >> 1];
    for (let j = 0; j < evIdx.length - 1; j++) { const a = evIdx[j], b = evIdx[j + 1], d = ms[b] - ms[a]; if (med > 0 && d >= med * 8) gaps.push({ x: (xi(a) + xi(b)) / 2, years: d, t0: ms[a], t1: ms[b] }); }
  }
  return { xOf, tOf, gaps, width: at[n - 1] + tail * o.step + SL.pad, ms, k: 0, segOf: () => 0 };
}

/**
 * (D623) True to time, long gaps squeezed: the times things start and end, at true distances, but a quiet stretch
 * between two of them many times longer than the usual (eight times the middle distance, as the even ruler judges)
 * drawn only as long as that (eight usual distances), and marked. The pixels a year are then as many as make the whole
 * as long as true time would at this zoom: what is not squeezed gets the room the gaps gave up.
 */
function squeezed(starts: number[], ends: number[], edges: number[], o: Pick<SLOptions, 'step' | 'pxPerYear'>, ms: number[]): SLRuler {
  const ev = [...new Set([...starts, ...ends])].sort((a, b) => a - b);
  const pts = [...new Set([...ev, ...edges])].sort((a, b) => a - b);
  const total = pts[pts.length - 1] - pts[0];
  // The long quiet stretches between two moments of events (a section's edge inside one is squeezed with it).
  const long: Array<[number, number]> = [];
  let cap = 0;
  if (ev.length >= 4 && total > 0) {
    const ds = ev.slice(1).map((t, i) => t - ev[i]).filter((d) => d > total * 1e-9).sort((a, b) => a - b), med = ds[ds.length >> 1];
    cap = med * 8;
    for (let i = 0; i < ev.length - 1; i++) if (med > 0 && ev[i + 1] - ev[i] > cap) long.push([ev[i], ev[i + 1]]);
  }
  const squeezedYears = long.reduce((n, [a, b]) => n + b - a, 0);
  let k = o.pxPerYear;
  if (long.length) k = (o.pxPerYear * total) / (total - squeezedYears + long.length * cap);
  const S = cap * k;
  const within = (a: number, b: number) => long.find(([x, y]) => a >= x && b <= y);
  const xs: number[] = [SL.pad];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = within(a, b);
    xs.push(xs[i - 1] + (l ? (S * (b - a)) / (l[1] - l[0]) : (b - a) * k));
  }
  const n = pts.length;
  const xOf = (t: number): number => {
    if (t <= pts[0]) return xs[0] + (t - pts[0]) * k;
    if (t >= pts[n - 1]) return xs[n - 1] + (t - pts[n - 1]) * k;
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (pts[m] <= t) a = m; else b = m; }
    return xs[a] + ((t - pts[a]) / (pts[b] - pts[a])) * (xs[b] - xs[a]);
  };
  const tOf = (x: number): number => {
    if (x <= xs[0]) return pts[0] + (x - xs[0]) / k;
    if (x >= xs[n - 1]) return pts[n - 1] + (x - xs[n - 1]) / k;
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (xs[m] <= x) a = m; else b = m; }
    return xs[b] === xs[a] ? pts[a] : pts[a] + ((x - xs[a]) / (xs[b] - xs[a])) * (pts[b] - pts[a]);
  };
  const gaps = long.map(([a, b]) => ({ x: (xOf(a) + xOf(b)) / 2, years: b - a, t0: a, t1: b }));
  // (Which squeezed gap a date is after: crowded events are never gathered across one.)
  const segOf = (t: number) => long.filter(([, b]) => b <= t).length;
  return { xOf, tOf, gaps, width: xs[n - 1] + SL.pad, ms, k, segOf };
}

/** The index of the last moment at or before t. */
function momentIndex(ms: number[], t: number): number {
  let a = 0, b = ms.length - 1;
  if (t < ms[0]) return 0;
  while (a < b) { const m = (a + b + 1) >> 1; if (ms[m] <= t) a = m; else b = m - 1; }
  return a;
}

type CellOf = (t: number) => number | string;
interface Ctx { even: boolean; line: string; xOf: (t: number) => number; m: SLMetrics; folded: ReadonlySet<string>; auto: ReadonlySet<string>; cellOf: CellOf | null }
interface Block { stops: SLStop[]; grounds: SLGround[]; paths: SLPath[]; up: number; down: number; x0: number; x1: number }
/** A box already placed beside a lane (by its distance from the lane's line), that a name must not meet. */
interface Placed { x0: number; x1: number; d0: number; d1: number }
/** A box by its height about the line. */
interface Box { x0: number; x1: number; y0: number; y1: number }

/**
 * Zoomed out: events too close to name, in one cell of the ruler (cells a power of two of moments, or of years, so
 * that zooming in splits each in two), gathered into one stop. Longer events open with events in them, and lasting
 * ones long enough to name, stay.
 */
function gather(nodes: Node[], c: Ctx): Node[] {
  const { cellOf, xOf, m } = c;
  if (!cellOf || nodes.length < 2) return nodes;
  const cells = new Map<number | string, Node[]>(), out: Node[] = [];
  for (const n of nodes) {
    const open = n.kids.length && !c.folded.has(n.e.id) && !c.auto.has(n.e.id);
    // (Those folded by hand have room of their own on the even ruler.)
    if (open || n.e.hollow || (c.even && n.kids.length && c.folded.has(n.e.id)) || xOf(n.end) - xOf(n.e.t0) >= m.gather) { out.push(n); continue; }
    const k = cellOf(n.e.t0), l = cells.get(k) ?? [];
    l.push(n); cells.set(k, l);
  }
  for (const l of cells.values()) {
    const moments = new Set(l.map((n) => n.e.t0)).size;
    if (l.length < 2 || (moments < 2 && l.length <= 4)) { out.push(...l); continue; }
    const t0 = Math.min(...l.map((n) => n.e.t0)), end = Math.max(...l.map((n) => n.end));
    const ids = l.flatMap((n) => [n.e.id, ...idsIn(n)]);
    out.push({ e: { id: `gathered:${l[0].e.id}`, t0, t1: end > t0 ? end : null, lines: [c.line], box: m.gatherBox }, kids: [], end, gathered: ids });
  }
  return out.sort((a, b) => a.e.t0 - b.e.t0 || (b.end - b.e.t0) - (a.end - a.e.t0) || (a.e.id < b.e.id ? -1 : 1));
}

/**
 * Some events of a line (all of it, or what lies inside a longer one) laid about y = 0: those that would overlap on
 * strands of their own, the first on the line itself, the others above and below in turn; every name where it meets
 * nothing.
 */
function sequence(given: Node[], c: Ctx, turn: { n: number }): Block {
  const { xOf, m, line } = c;
  const out: Block = { stops: [], grounds: [], paths: [], up: m.stop / 2 + 6, down: m.stop / 2 + 6, x0: Infinity, x1: -Infinity };
  const nodes = gather(given, c);
  // Each event's item: its extent along the ruler (bx0 to bx1), what it holds.
  interface Item { n: Node; kind: 'stop' | 'folded' | 'gathered' | 'ground'; x0: number; x1: number; bx0: number; bx1: number; point: boolean; inner: Block | null; lane: number; up: number; down: number; stop: SLStop | null; bar?: 'in' | 'out'; room?: number }
  const items: Item[] = nodes.map((n) => {
    const x0 = xOf(n.e.t0);
    const folded = n.kids.length > 0 && c.folded.has(n.e.id), auto = n.kids.length > 0 && c.auto.has(n.e.id);
    if (n.kids.length && !folded && !auto) {
      const inner = sequence(n.kids, c, turn);
      const title = n.e.titleW ?? n.e.box.w;
      const gx0 = Math.min(x0, inner.x0) - m.groundPad, gx1 = Math.max(xOf(n.end), inner.x1, x0 + Math.min(title + 40, 300)) + m.groundPad;
      return { n, kind: 'ground', x0: gx0, x1: gx1, bx0: gx0, bx1: gx1, point: false, inner, lane: 0, up: inner.up + m.head + SL.padV, down: inner.down + SL.padV, stop: null };
    }
    if (n.gathered) {
      const x1 = Math.max(xOf(n.end), x0 + m.stop * 1.6);
      return { n, kind: 'gathered', x0, x1, bx0: x0, bx1: x1, point: false, inner: null, lane: 0, up: 0, down: 0, stop: null };
    }
    if (folded) {
      const x1 = Math.max(xOf(n.end), x0 + (n.e.pillW ?? n.e.box.w) + 40);
      return { n, kind: 'folded', x0, x1, bx0: x0, bx1: x1, point: false, inner: null, lane: 0, up: 0, down: 0, stop: null };
    }
    // (Folded by itself, zoomed out: a lasting stop with its name, that may be gathered with others.)
    const lasting = n.end > n.e.t0, x1 = lasting ? Math.max(xOf(n.end), x0 + 16) : x0;
    // (D642) Bars: a lasting event (holding nothing) a bar, its name inside where it fits, else after its end.
    if (m.form === 'bars' && lasting && !n.kids.length && !n.e.hollow) {
      const inside = x1 - x0 >= Math.min(n.e.barW ?? Infinity, n.e.pillW ?? n.e.box.w) + 16;
      return { n, kind: 'stop', x0, x1, bx0: x0, bx1: x1, point: false, inner: null, lane: 0, up: 0, down: 0, stop: null, bar: inside ? 'in' : 'out' };
    }
    return { n, kind: 'stop', x0, x1, bx0: x0, bx1: x1, point: !lasting, inner: null, lane: 0, up: 0, down: 0, stop: null };
  });
  items.sort((a, b) => a.bx0 - b.bx0 || a.n.e.t0 - b.n.e.t0);
  const sameMoment = (a: Item, b: Item) => a.point && b.point && a.n.e.t0 === b.n.e.t0;
  // The clusters: items that overlap one after another.
  const clusters: Item[][] = [];
  for (let i = 0; i < items.length;) {
    let j = i + 1, reach = items[i].bx1;
    while (j < items.length && (items[j].bx0 < reach || sameMoment(items[j], items[j - 1]))) { reach = Math.max(reach, items[j].bx1); j++; }
    clusters.push(items.slice(i, j));
    i = j;
  }
  // What a name must not meet: what is placed already (names, stops, grounds, strands, by height about the line),
  // and the grounds and folded stops still to come (on the line itself, as the first of a cluster is).
  const placed: Box[] = [], ahead: Array<Box & { c: number }> = [], bends: Box[] = [];
  // (storyline-39) The names placed (their boxes with name and date), which a stem must not run through.
  const namesPlaced: Box[] = [];
  // (D652) Each name placed before, by its box there: its stop as laid out, its box among what is placed, its stem.
  const earlier = new Map<Box, { s: SLStop; pb: Box; stem: number }>();
  clusters.forEach((cl, c) => {
    for (const it of cl) {
      if (it.kind === 'ground') ahead.push({ x0: it.x0, x1: it.x1, y0: -it.up, y1: it.down, c });
      if (it.kind === 'folded') ahead.push({ x0: it.x0 - 6, x1: it.x1 + 6, y0: -m.pill / 2, y1: m.pill / 2 + m.pillText + 6, c });
    }
  });
  /** A box by its distance from the line on one side (none if it is wholly on the other). */
  const across = (b: Box, side: -1 | 1): Placed | null => (side < 0 ? (b.y0 >= 0 ? null : { x0: b.x0, x1: b.x1, d0: Math.max(0, -b.y1), d1: -b.y0 }) : (b.y1 <= 0 ? null : { x0: b.x0, x1: b.x1, d0: Math.max(0, b.y0), d1: b.y1 }));
  clusters.forEach((cluster, ci) => {
    const before = placed.length;
    // Lanes: each item on the first where nothing runs any more.
    const laneEnd: number[] = [], laneLast: Item[] = [];
    // (D642) Bars: a moment while a bar runs sits on the bar (the first lane whose bar covers it, one a moment).
    const laneBar: Array<Item | undefined> = [], onBar = new Map<number, Set<number>>();
    for (const it of cluster) {
      // (D649) A meeting of characters on the line itself, taking no lane: what happens meanwhile is on the line too.
      if (it.n.e.hollow) { it.lane = 0; continue; }
      if (it.point && laneBar.length) {
        // (D648) Only on a bar of its own people (one they share), not on another's that happens to run then.
        const k = laneBar.findIndex((b, i) => !!b && b.x0 + 4 < it.x0 && b.x1 - 4 > it.x0 && !onBar.get(i)?.has(it.n.e.t0) && sameWho(b.n.e, it.n.e));
        if (k >= 0) { it.lane = k; const set = onBar.get(k) ?? new Set<number>(); set.add(it.n.e.t0); onBar.set(k, set); continue; }
      }
      let l = laneEnd.findIndex((end, k) => end <= it.bx0 && !sameMoment(laneLast[k], it));
      if (l < 0) l = laneEnd.length;
      laneEnd[l] = it.bx1; laneLast[l] = it; it.lane = l; laneBar[l] = it.bar ? it : undefined;
      onBar.delete(l);
    }
    // (A bar with a moment on it where its name would be written is named above or below instead.)
    for (const it of cluster) {
      if (it.bar !== 'in') continue;
      const textEnd = it.x0 + 16 + Math.min(it.n.e.barW ?? Infinity, it.n.e.pillW ?? it.n.e.box.w);
      const on = cluster.filter((o) => o.point && o.lane === it.lane && o.x0 >= it.x0 && o.x0 <= it.x1).map((o) => o.x0);
      if (on.some((x) => x <= textEnd)) it.bar = 'out';
      else if (on.length) it.room = Math.min(...on) - it.x0 - 8;
    }
    // (D649) The line itself, even where it holds only meetings of characters (which take no lane).
    const lanes = Math.max(1, laneEnd.length);
    // Beside each lane, by distance from it: this cluster's grounds and folded stops, then its names as placed.
    const sky = new Map<string, Placed[]>(), skyNames = new Map<string, Placed[]>();
    const put = (key: string, p: Placed) => { const l = sky.get(key) ?? []; l.push(p); sky.set(key, l); };
    const putName = (key: string, p: Placed) => { put(key, p); const l = skyNames.get(key) ?? []; l.push(p); skyNames.set(key, l); };
    // (D652) Whose name each placed box is (this cluster's), and where its stem stands.
    const owner = new Map<Placed, { it: Item; stem: number }>();
    /** (D652) A name placed, slid along by dx: its boxes, its stop's words (the stem stays where it stands). */
    const slideStop = (s: SLStop | null, stem: number, dx: number) => {
      if (!s) return;
      s.labelX += dx;
      s.at = Math.abs(s.labelX - stem) > 0.5 ? stem : undefined;
    };
    /**
     * (D652) Names on one side that a stem at x would run through, slid off it where they can go (just past x, their own
     * stem still under their words, meeting nothing and covering no other stem); how to put them back.
     */
    const nudge = (lane: number, side: -1 | 1, x: number): Array<() => void> => {
      const undo: Array<() => void> = [];
      const key = `${lane}|${side}`, names = skyNames.get(key) ?? [];
      const crossed = (b: { x0: number; x1: number }) => b.x0 + 1 < x && b.x1 - 1 > x;
      const shiftOf = (b: { x0: number; x1: number }, stem: number): number | null => {
        const dx = stem < x ? x + 1 - b.x1 : x - 1 - b.x0;
        return stem < b.x0 + dx + 10 || stem > b.x1 + dx - 10 ? null : dx;
      };
      // Stems farther out than d, on this side (this cluster's and those placed before).
      const stemsBeyond = (d: number): number[] => [
        ...names.filter((q) => q.d0 > d && owner.has(q)).map((q) => owner.get(q)!.stem),
        ...(lane === 0 ? [...earlier.values()].filter((e) => e.s.side === side && e.s.off > d).map((e) => e.stem) : []),
      ];
      const free = (x0: number, x1: number, d0: number, d1: number, not: unknown[]): boolean => {
        if ((sky.get(key) ?? []).some((q) => !not.includes(q) && q.x1 > x0 && q.x0 < x1 && q.d0 < d1 && q.d1 > d0)) return false;
        if (lane === 0) for (const q of placed) { if (not.includes(q)) continue; const p = across(q, side); if (p && p.x1 > x0 && p.x0 < x1 && p.d0 < d1 && p.d1 > d0) return false; }
        return !stemsBeyond(d0).some((st) => st > x0 + 1 && st < x1 - 1);
      };
      for (const p of names) {
        const who = owner.get(p);
        if (!who || !crossed(p)) continue;
        const dx = shiftOf(p, who.stem);
        if (dx === null || !free(p.x0 + dx, p.x1 + dx, p.d0, p.d1, [p])) continue;
        const go = (k: number) => { p.x0 += k; p.x1 += k; slideStop(who.it.stop, who.stem, k); };
        go(dx); undo.push(() => go(-dx));
      }
      if (lane === 0) for (const [nb, e] of earlier) {
        const p = across(nb, side);
        if (!p || e.s.side !== side || !crossed(p)) continue;
        const dx = shiftOf(p, e.stem);
        if (dx === null || !free(p.x0 + dx, p.x1 + dx, p.d0, p.d1, [nb, e.pb])) continue;
        const go = (k: number) => { nb.x0 += k; nb.x1 += k; e.pb.x0 += k; e.pb.x1 += k; slideStop(e.s, e.stem, k); };
        go(dx); undo.push(() => go(-dx));
      }
      return undo;
    };
    /** (storyline-39) Whether a stem at x, from its stop out to distance d, runs through no name. */
    const stemClear = (lane: number, side: -1 | 1, x: number, d: number): boolean => {
      const names = [...(skyNames.get(`${lane}|${side}`) ?? [])];
      if (lane === 0) for (const b of namesPlaced) { const p = across(b, side); if (p) names.push(p); }
      return !names.some((b) => b.x0 + 1 < x && b.x1 - 1 > x && b.d1 > m.stop / 2 + 3 && b.d0 < d);
    };
    for (const it of cluster) {
      if (it.kind === 'ground') { put(`${it.lane}|-1`, { x0: it.x0, x1: it.x1, d0: 0, d1: it.up }); put(`${it.lane}|1`, { x0: it.x0, x1: it.x1, d0: 0, d1: it.down }); }
      if (it.kind === 'folded') { put(`${it.lane}|-1`, { x0: it.x0, x1: it.x1, d0: 0, d1: m.pill / 2 }); put(`${it.lane}|1`, { x0: it.x0 - 6, x1: it.x1 + 6, d0: 0, d1: m.pill / 2 + m.pillText + 6 }); }
    }
    /** (D652) Whether a name from x0 to x1 at distance d would lie over the stem of a name placed farther out. */
    const coversStem = (lane: number, side: -1 | 1, x0: number, x1: number, d: number): boolean => {
      const stems = (skyNames.get(`${lane}|${side}`) ?? []).filter((q) => q.d0 > d && owner.has(q)).map((q) => owner.get(q)!.stem);
      if (lane === 0) for (const e of earlier.values()) if (e.s.side === side && e.s.off > d) stems.push(e.stem);
      return stems.some((st) => st > x0 + 1 && st < x1 - 1);
    };
    /**
     * The nearest distance from the lane's line at which a box of height h, from x0 to x1, meets nothing; (storyline-39)
     * with a stem at `stem`, the nearest where the stem runs through no name too, if there is one (`clear`).
     */
    const fitClear = (lane: number, side: -1 | 1, x0: number, x1: number, h: number, least: number, stem: number): { d: number; clear: boolean; covers: boolean } => {
      // (D652) Best where the name also lies over no stem of a name farther out; else as before.
      const both = fit(lane, side, x0, x1, h, least, (dd) => stemClear(lane, side, stem, dd) && !coversStem(lane, side, x0, x1, dd));
      if (both !== null) return { d: both, clear: true, covers: false };
      const d = fit(lane, side, x0, x1, h, least, (dd) => stemClear(lane, side, stem, dd));
      return d !== null ? { d, clear: true, covers: true } : { d: fit(lane, side, x0, x1, h, least)!, clear: false, covers: true };
    };
    function fit(lane: number, side: -1 | 1, x0: number, x1: number, h: number, least: number, also?: (d: number) => boolean): number | null {
      const near = (sky.get(`${lane}|${side}`) ?? []).filter((b) => b.x1 > x0 && b.x0 < x1);
      if (lane === 0) {
        for (const b of placed) if (b.x1 > x0 && b.x0 < x1) { const p = across(b, side); if (p) near.push(p); }
        for (const b of ahead) if (b.c > ci && b.x1 > x0 && b.x0 < x1) { const p = across(b, side); if (p) near.push(p); }
        for (const b of bends) if (b.x1 > x0 && b.x0 < x1) { const p = across(b, side); if (p) near.push(p); }
      }
      const tries = [least, ...near.map((b) => b.d1 + 4)].filter((d) => d >= least).sort((a, b) => a - b);
      for (const d of tries) if (!near.some((b) => b.d0 < d + h && b.d1 > d) && (!also || also(d))) return d;
      return also ? null : least;
    }
    for (const it of cluster) {
      if (it.kind === 'ground') continue;
      const n = it.n;
      if (it.kind === 'folded') {
        it.stop = { id: n.e.id, line, kind: 'folded', x0: it.x0, x1: it.x1, y: 0, t0: n.e.t0, t1: n.end, lasting: true, side: 1, off: m.pill / 2 + 2, labelX: (it.x0 + it.x1) / 2, w: it.x1 - it.x0, h: m.pillText, within: countIn(n) };
        it.up = m.pill / 2 + 4; it.down = m.pill / 2 + m.pillText + 6;
        continue;
      }
      // (D642) A bar with its name in it: its box is the bar; nothing else may come into its height. (One too short for
      // its name is named above or below as any stop, from the bar's edge.)
      if (it.bar === 'in') {
        it.stop = { id: n.e.id, line, kind: 'stop', x0: it.x0, x1: it.x1, y: 0, t0: n.e.t0, t1: n.end, lasting: true, side: 1, off: -m.bar / 2, labelX: (it.x0 + it.x1) / 2, w: it.x1 - it.x0, h: m.bar, within: 0, bar: 'in', ...(it.room !== undefined ? { room: it.room } : {}) };
        const half = m.bar / 2 + 3;
        it.up = half; it.down = half;
        putName(`${it.lane}|1`, { x0: it.x0, x1: it.x1, d0: 0, d1: half }); put(`${it.lane}|-1`, { x0: it.x0, x1: it.x1, d0: 0, d1: half });
        continue;
      }
      // Its name: over the stop (the middle of a lasting one: the first part of a long one), on the side and at the
      // distance where it meets nothing; above and below in turn where either will do.
      const gathered = it.kind === 'gathered', box = gathered ? m.gatherBox : n.e.box;
      const cx = it.point ? it.x0 : (it.x0 + Math.min(it.x1, it.x0 + 120)) / 2;
      // (D642) Columns across: the name's box starts at its stop (the text reads on from the line), its stem at its left.
      const lc = m.align === 'start' && !gathered ? cx + box.w / 2 - 8 : cx;
      const lx0 = lc - box.w / 2 - 6, lx1 = lc + box.w / 2 + 6;
      const th = it.bar ? m.bar : m.stop, least = (gathered ? m.stop / 2 + 3 : th / 2) + m.stem;
      const strand = lanes > 1 && it.lane > 0;
      // (D642) Columns: a side line's names on its far side (not between it and the line, where other bends pass).
      const wanted: -1 | 1 = n.e.side ?? (m.form === 'columns' && strand ? (it.lane % 2 ? -1 : 1) : m.place === 'above' ? -1 : m.place === 'below' ? 1 : strand ? (it.lane % 2 ? -1 : 1) : (turn.n++ % 2 ? 1 : -1));
      const sides: Array<-1 | 1> = n.e.under !== undefined && !strand ? [-1, 1] : !n.e.side && m.place === 'alternate' && !strand ? [wanted, -wanted as -1 | 1] : [wanted];
      const leastOn = (sd: -1 | 1) => (sd > 0 && n.e.under !== undefined ? Math.max(least, n.e.under) : least);
      // (storyline-39) A place where the stem runs through no name comes first; then one whose name lies over fewer
      // stems of what follows in the cluster (they would run through it); then the nearest.
      const after = cluster.slice(cluster.indexOf(it) + 1).filter((o) => o.kind !== 'ground' && o.lane === it.lane).map((o) => (o.point ? o.x0 : (o.x0 + Math.min(o.x1, o.x0 + 120)) / 2));
      const over = (dx: number) => after.filter((x) => x > lx0 + dx + 8 && x < lx1 + dx - 8).length;
      type Spot = { d: number; clear: boolean; covers: boolean; over: number };
      const better = (a: Spot, b: Spot) => (a.clear !== b.clear ? a.clear : a.covers !== b.covers ? !a.covers : a.over !== b.over ? a.over < b.over : a.d < b.d - 0.5);
      const at = (sd: -1 | 1, dx: number): Spot => ({ ...fitClear(it.lane, sd, lx0 + dx, lx1 + dx, box.h, leastOn(sd), cx), over: over(dx) });
      let best = at(wanted, 0), side = wanted, shift = 0;
      for (const sd of sides.slice(1)) { const o = at(sd, 0); if (better(o, best)) { side = sd; best = o; } }
      // (Where both sides are crowded, or its name would lie over the stems of what follows, the name may slide along,
      // its stem still under it, rather than stand far off.)
      if ((best.d > leastOn(side) || !best.clear || best.covers || best.over > 0) && !gathered) {
        const most = Math.max(0, box.w / 2 - 14);
        for (const sd of sides) for (const dx of [-most / 2, most / 2, -most, most]) {
          const o = at(sd, dx);
          if (better(o, best)) { side = sd; best = o; shift = dx; }
        }
      }
      // (D642) Columns: a name stays beside its line, slid along to the nearest free place (a leader to it), rather
      // than standing far out in the next column's way.
      if (m.form === 'columns' && best.d > least + 0.5) {
        for (const k of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 8, -8]) {
          const o = at(wanted, k * (box.w / 2 + 3));
          if (o.d <= least + 0.5) { best = o; side = wanted; shift = k * (box.w / 2 + 3); break; }
        }
      }
      // (D652) Three or more stops within a name's width: where no place leaves this stem clear, a name nearer the line
      // that it would run through slides along off it (its own stem still under it, near its edge), if it meets
      // nothing there and covers no other stem.
      if ((!best.clear || best.covers) && !gathered && m.form !== 'columns') {
        for (const sd of sides) {
          const undo = nudge(it.lane, sd, cx);
          if (!undo.length) continue;
          const o = at(sd, 0);
          if (o.clear && (!o.covers || !best.clear)) { side = sd; best = o; shift = 0; break; }
          for (const u of undo.reverse()) u();
        }
      }
      const off = best.d;
      const mine: Placed = { x0: lx0 + shift, x1: lx1 + shift, d0: off, d1: off + box.h };
      putName(`${it.lane}|${side}`, mine);
      owner.set(mine, { it, stem: cx });

      const auto = c.auto.has(n.e.id) && n.kids.length > 0;
      it.stop = { id: n.e.id, line, kind: gathered ? 'gathered' : auto ? 'folded' : 'stop', x0: it.x0, x1: it.x1, y: 0, t0: n.e.t0, t1: n.end, lasting: !it.point, side, off, labelX: lc + shift, at: shift || lc !== cx ? cx : undefined, w: box.w, h: box.h, within: gathered ? n.gathered!.length : auto ? countIn(n) : 0, gathered: n.gathered, auto: auto || undefined, ...(it.bar ? { bar: it.bar } : {}) };
      const bare = (gathered ? m.stop + 4 : th) / 2 + 6;
      it.up = side < 0 ? off + box.h + 2 : bare; it.down = side > 0 ? off + box.h + 2 : bare;
    }
    // The lanes' heights: 0 on the line, odd ones above it, even ones below; a strand moved further out where it
    // would meet what is placed already.
    const base = m.stop / 2 + 6;
    const up = Array(lanes).fill(base), down = Array(lanes).fill(base), y = Array(lanes).fill(0);
    for (const it of cluster) { up[it.lane] = Math.max(up[it.lane], it.up); down[it.lane] = Math.max(down[it.lane], it.down); }
    let above = 0, below = 0;
    for (let l = 1; l < lanes; l++) {
      const odd = l % 2 === 1;
      y[l] = odd ? y[above] - up[above] - m.laneGap - down[l] : y[below] + down[below] + m.laneGap + up[l];
      const mine = cluster.filter((it) => it.lane === l);
      const bx0 = Math.min(...mine.map((it) => Math.min(it.bx0, it.stop ? it.stop.labelX - it.stop.w / 2 - 6 : Infinity)));
      const bx1 = Math.max(...mine.map((it) => Math.max(it.bx1, it.stop ? it.stop.labelX + it.stop.w / 2 + 6 : -Infinity)));
      for (let k = 0; k < 50; k++) {
        const hit = placed.filter((b) => b.x1 > bx0 && b.x0 < bx1 && b.y0 < y[l] + down[l] && b.y1 > y[l] - up[l]);
        if (!hit.length) break;
        y[l] = odd ? Math.min(...hit.map((b) => b.y0)) - 4 - down[l] : Math.max(...hit.map((b) => b.y1)) + 4 + up[l];
      }
      if (odd) above = l; else below = l;
    }
    for (let l = 0; l < lanes; l++) { out.up = Math.max(out.up, up[l] - y[l]); out.down = Math.max(out.down, y[l] + down[l]); }
    for (const it of cluster) {
      const dy = y[it.lane];
      if (it.stop) {
        const s = { ...it.stop, y: dy }, r = labelRect(s);
        out.stops.push(s);
        if (s.kind === 'folded' && !s.auto) placed.push({ x0: s.x0 - 6, x1: s.x1 + 6, y0: dy - m.pill / 2, y1: dy + m.pill / 2 + m.pillText + 6 });
        else {
          const th = s.bar ? m.bar : m.stop;
          const pb = { x0: r.x0 - 6, x1: r.x1 + 6, y0: r.y0, y1: r.y1 }, nb = { ...pb };
          placed.push(pb, { x0: s.x0 - th / 2, x1: s.x1 + th / 2, y0: dy - th / 2 - 2, y1: dy + th / 2 + 2 });
          namesPlaced.push(nb);
          if (it.lane === 0 && dy === 0) earlier.set(nb, { s, pb, stem: s.at ?? s.labelX });

          // (A ground holds the names of what is inside it.)
          out.x0 = Math.min(out.x0, r.x0 - 6); out.x1 = Math.max(out.x1, r.x1 + 6);
        }
      }
      if (it.inner) {
        out.grounds.push({ id: it.n.e.id, line, x0: it.x0, x1: it.x1, y0: dy - it.up, y1: dy + it.down, y: dy, within: countIn(it.n) });
        placed.push({ x0: it.x0, x1: it.x1, y0: dy - it.up, y1: dy + it.down });
        for (const s of it.inner.stops) out.stops.push({ ...s, y: s.y + dy });
        for (const g of it.inner.grounds) out.grounds.push({ ...g, y0: g.y0 + dy, y1: g.y1 + dy, y: g.y + dy });
        for (const p of it.inner.paths) out.paths.push({ ...p, pts: p.pts.map(([x, py]) => [x, py + dy]) });
      }
      out.x0 = Math.min(out.x0, it.bx0); out.x1 = Math.max(out.x1, it.bx1);
    }
    // The strands: off the line before their first item, back onto it after their last (a strand far from the line
    // leaves it more gently).
    for (let l = 1; l < lanes; l++) {
      const mine = cluster.filter((it) => it.lane === l);
      let a = Math.min(...mine.map((it) => it.bx0)), b = Math.max(...mine.map((it) => it.bx1));
      const bl = Math.max(m.bend, Math.min(m.bend * 2.25, Math.abs(y[l]) * 0.5));
      // (Its bends kept off what lies between it and the line: a ground, a folded stop, a name on its side. It leaves
      // the line before them, or comes back after them.)
      const side = Math.sign(y[l]);
      const between = cluster.filter((it) => it.lane !== l && Math.sign(y[it.lane]) !== -side && Math.abs(y[it.lane]) < Math.abs(y[l]));
      const spans = between.flatMap((it): Array<[number, number]> => {
        if (it.kind === 'ground' || (it.kind === 'folded' && !it.stop?.auto)) return [[it.x0, it.x1]];
        return it.stop && (it.stop.side === side || it.lane !== 0) ? [[it.stop.labelX - it.stop.w / 2 - 4, it.stop.labelX + it.stop.w / 2 + 4]] : [];
      });
      const lo = Math.min(...cluster.map((it) => it.bx0)), hi = Math.max(...cluster.map((it) => it.bx1));
      for (let k = 0; k < 30; k++) { const hit = spans.filter(([x0, x1]) => x1 > a - bl && x0 < a); if (!hit.length) break; const na = Math.max(lo, Math.min(...hit.map(([x0]) => x0)) - 2); if (na >= a) break; a = na; }
      for (let k = 0; k < 30; k++) { const hit = spans.filter(([x0, x1]) => x0 < b + bl && x1 > b); if (!hit.length) break; const nb = Math.min(hi, Math.max(...hit.map(([, x1]) => x1)) + 2); if (nb <= b) break; b = nb; }
      // (Nor does it leave the line through a name placed before it, on its side: its bend made steeper, to a third.)
      const lo2 = side < 0 ? y[l] + m.line : m.stop / 2 + 3, hi2 = side < 0 ? -(m.stop / 2 + 3) : y[l] - m.line;
      let from = a - bl;
      for (const bx of placed.slice(0, before)) if (bx.x1 > from && bx.x0 < a && bx.y0 < hi2 && bx.y1 > lo2) from = Math.max(from, bx.x1 + 2);
      from = Math.min(from, a - bl / 3);
      out.paths.push({ line, strand: true, pts: [[from, 0], [a, y[l]], [b, y[l]], [b + bl, 0]] });
      placed.push({ x0: a, x1: b, y0: y[l] - m.line / 2 - 2, y1: y[l] + m.line / 2 + 2 });
      // (Where it comes back, a name of what follows keeps clear of its bend.)
      bends.push({ x0: b, x1: b + bl, y0: Math.min(y[l], 0) + (side > 0 ? m.stop / 2 + 3 : 0), y1: Math.max(y[l], 0) - (side < 0 ? m.stop / 2 + 3 : 0) });
      out.x0 = Math.min(out.x0, from); out.x1 = Math.max(out.x1, b + bl);
    }
  });
  if (!nodes.length) { out.x0 = 0; out.x1 = 0; }
  return out;
}

/** The story line laid out: each line with its events, one under another; an event on several lines bridged. */
export function layoutStoryline(events: SLEvent[], o: SLOptions, namedBelow: ReadonlySet<string> = new Set()): SLLaid {
  const m: SLMetrics = { ...METRICS, ...o.m };
  const trees = new Map<string, Node[]>();
  // (D629) Lines that meet: in the order where those meeting often lie close; an event shared named on the highest of
  // its lines only (above it: the others come in under it), so the others keep no room for its name.
  // (D648) Lines with dates of their own (countries) keep the order given: each beside the one it came from or joined.
  const order = o.meet && (!o.spans || o.reorder) ? orderLines(events, o.lines, o.reorder ? new Set(o.spans?.keys()) : undefined) : o.lines;
  const rank = new Map(order.map((l, i) => [l, i]));
  const onLine = (e: SLEvent, line: string): SLEvent => {
    if (!o.meet || e.lines.length < 2) return e;
    const host = e.lines.reduce((a, b) => ((rank.get(b) ?? Infinity) < (rank.get(a) ?? Infinity) ? b : a));
    // (D651) A meeting of characters: named above, or below past the lines that come in under it, where meetings close
    // together would stack their names (and run stems through each other).
    if (host === line && e.hollow && !e.side && m.place === 'alternate' && m.form !== 'columns') return { ...e, side: -1, under: (e.lines.length - 1) * Math.max(m.line + 4, 8) + m.stop / 2 + 3 + m.stem };
    return host === line ? (e.side ? e : { ...e, side: -1 }) : namedBelow.has(e.id) ? e : { ...e, box: { w: m.stop, h: 1 }, side: undefined };
  };
  for (const line of order) trees.set(line, nestEvents(events.filter((e) => e.lines.includes(line)).map((e) => onLine(e, line)), m.form === 'bars'));
  // Zoomed out: longer events too short to show what is in them (or their title) folded by themselves. (Judged on
  // the room the ruler would give them with every event shown.)
  const auto = new Set<string>();
  if (m.gather > 0) {
    const all = [...new Set(events.map((e) => e.t0))].sort((a, b) => a - b);
    // (D623, squeezed: judged on the ruler every event would give.)
    const pre = o.ruler === 'squeezed' ? ruler(events.map((e) => e.t0), events.map(endOf), o) : null;
    const span = (a: number, b: number) => (pre ? pre.xOf(b) - pre.xOf(a) : o.ruler === 'time' ? (b - a) * o.pxPerYear : (momentIndex(all, b) - momentIndex(all, a)) * o.step);
    const walk = (l: Node[]) => {
      for (const n of l) {
        if (!n.kids.length || o.folded.has(n.e.id)) continue;
        if (span(n.e.t0, n.end) < Math.max(m.gather, (n.e.titleW ?? n.e.box.w) + 40)) auto.add(n.e.id); else walk(n.kids);
      }
    };
    for (const tree of trees.values()) walk(tree);
  }
  const shut = (id: string) => o.folded.has(id) || auto.has(id);
  // What is seen: not what lies inside a folded event (so the ruler gives it no room).
  const seen = new Set<string>(), open = new Set<string>(), holds = new Set<string>();
  for (const tree of trees.values()) {
    const walk = (l: Node[], shown: boolean) => {
      for (const n of l) {
        if (shown) seen.add(n.e.id);
        if (n.kids.length) holds.add(n.e.id);
        if (shown && n.kids.length && !shut(n.e.id)) open.add(n.e.id);
        walk(n.kids, shown && !shut(n.e.id));
      }
    };
    walk(tree, true);
  }
  const shown = events.filter((e) => seen.has(e.id));
  const named = new Set(shown.filter((e) => !open.has(e.id)).map((e) => e.t0));
  // The room after each moment: less where only longer events open (nothing to name there), more after a folded one's name.
  const room = new Map<number, number>();
  for (const e of shown) if (open.has(e.id) && !named.has(e.t0)) room.set(e.t0, o.step * 0.4);
  for (const e of shown) if (holds.has(e.id) && o.folded.has(e.id)) room.set(e.t0, Math.max(room.get(e.t0) ?? o.step, (e.pillW ?? e.box.w) + 62));
  // (D623) Sections: each edge within the story a moment of its own, just before what starts there (so that what starts
  // with a section lies inside it); on the even ruler half a step from the moment before it and from the one after,
  // so an edge falls between stops and the line grows no longer.
  const { first, secs, edges } = sectionEdges(shown, o, room);
  const r = ruler(shown.map((e) => e.t0), shown.map(endOf), o, room, edges);
  // The cells crowded events are gathered in: a power of two of moments (even) or of years (time) at least the room
  // a name needs, on either side of the line (names go above and below in turn). (D623) Never across a section's edge,
  // nor across a squeezed gap.
  const secOf = (t: number) => { let a = 0, b = edges.length; while (a < b) { const mid = (a + b) >> 1; if (edges[mid] <= t) a = mid + 1; else b = mid; } return a; };
  const keyed = (t: number, c: number): number | string => { const s = edges.length ? secOf(t) : 0, g = r.segOf(t); return s || g ? `${s}|${g}|${c}` : c; };
  const ppy = o.ruler === 'even' ? o.pxPerYear : r.k;
  const cells = (g: number): CellOf => (o.ruler === 'even' ? (t) => keyed(t, Math.floor(momentIndex(r.ms, t) / g)) : (t) => keyed(t, Math.floor(t / g)));
  let level = 0, cellOf: CellOf | null = null;
  if (m.gather > 0 && r.ms.length) {
    level = o.ruler === 'even' ? 2 ** Math.max(0, Math.ceil(Math.log2(m.gather / Math.max(1e-6, 2 * o.step)))) : 2 ** Math.ceil(Math.log2(m.gather / Math.max(1e-12, 2 * ppy)));
    cellOf = cells(level);
  }
  const ctx = (line: string, c: CellOf | null): Ctx => ({ even: o.ruler === 'even', line, xOf: r.xOf, m, folded: o.folded, auto, cellOf: c });
  const layLines = (c: CellOf | null) => order.filter((line) => trees.get(line)!.length || o.spans?.has(line)).map((line) => ({ line, b: sequence(trees.get(line)!, ctx(line, c), { n: 0 }) }));
  let blocks = layLines(cellOf);
  // (D569, storyline-35) Where the view has room above and below the line: smaller cells, each half the last, as long
  // as the names, stacked one over another, stay within that room (or within what the first cells took already).
  if (cellOf && m.reach > 0) {
    const most = (bs: typeof blocks) => Math.max(0, ...bs.map(({ b }) => Math.max(b.up, b.down)));
    const limit = Math.max(m.reach, most(blocks));
    for (let g = level / 2; o.ruler !== 'even' ? g * ppy * 2 >= 1 : g >= 1; g /= 2) {
      const finer = layLines(cells(g));
      if (most(finer) > limit) break;
      blocks = finer;
      if (o.ruler === 'even' && g === 1) break;
    }
  }
  // (D623) The sections' headings in rows over the lines: each in the first row where it meets none before it.
  const placedSecs = headingRows(secs, r.xOf(first) - 40, r.xOf);
  const rows = placedSecs.length ? Math.max(...placedSecs.map((p) => p.row)) + 1 : 0;
  const top = rows ? rows * m.sectionHead + 4 : 0;
  const laid: SLLaid = { stops: [], grounds: [], paths: [], bridges: [], gaps: r.gaps, lines: [], meets: [], sections: [], top, width: r.width, height: 0, xOf: r.xOf, tOf: r.tOf, moments: r.ms.length };
  let y = 12 + top;
  // (D648) The story's length (its events'), within which lines with dates of their own are drawn.
  const full = blocks.filter(({ line }) => trees.get(line)!.length);
  const sx0 = Math.min(...full.map(({ b }) => b.x0)) - 34, sx1 = Math.max(...full.map(({ b }) => b.x1)) + 34;
  for (const { line, b } of blocks) {
    const has = trees.get(line)!.length > 0, sp = o.spans?.get(line);
    let x0 = has ? b.x0 - 34 : Infinity, x1 = has ? b.x1 + 34 : -Infinity;
    if (sp && full.length) {
      // (Its ends at its own dates, or at its first and last stop where it has events beyond them; not at their names.)
      if (has) {
        const xs = [...b.stops.flatMap((q) => [q.x0, q.x1]), ...b.grounds.flatMap((g) => [g.x0, g.x1]), ...b.paths.flatMap((q) => q.pts.map((pt) => pt[0]))];
        if (xs.length) { x0 = Math.min(...xs) - 34; x1 = Math.max(...xs) + 34; }
      }
      const clamp = (x: number) => Math.max(sx0, Math.min(sx1, x));
      x0 = Math.min(x0, sp.t0 === null ? sx0 : clamp(r.xOf(sp.t0)));
      x1 = Math.max(x1, sp.t1 === null ? sx1 : clamp(r.xOf(sp.t1)));
    }
    // (One with no events outside the story's time is left out.)
    if (!has && !(x1 - x0 >= 24)) continue;
    const at = y + b.up;
    laid.lines.push({ id: line, y: at, x0, x1, top: y, bottom: at + b.down });
    laid.paths.push({ line, strand: false, pts: [[x0, at], [x1, at]] });
    for (const p of b.paths) laid.paths.push({ ...p, pts: p.pts.map(([x, py]) => [x, py + at]) });
    for (const s of b.stops) laid.stops.push({ ...s, y: s.y + at });
    for (const g of b.grounds) laid.grounds.push({ ...g, y0: g.y0 + at, y1: g.y1 + at, y: g.y + at });
    laid.width = Math.max(laid.width, x1 + SL.pad);
    y = at + b.down + m.lineGap;
  }
  laid.height = y - m.lineGap + 12;
  // Nothing left of the start: names and cards of the first events wholly in view.
  const left = Math.min(...laid.lines.map((l) => l.x0), ...laid.stops.map((s) => labelRect(s).x0), ...laid.grounds.map((g) => g.x0));
  if (Number.isFinite(left) && left < 16) {
    const dx = 16 - left, xOf = laid.xOf, tOf = laid.tOf;
    laid.xOf = (t) => xOf(t) + dx; laid.tOf = (x) => tOf(x - dx);
    laid.stops = laid.stops.map((s) => ({ ...s, x0: s.x0 + dx, x1: s.x1 + dx, labelX: s.labelX + dx, at: s.at === undefined ? undefined : s.at + dx }));
    laid.grounds = laid.grounds.map((g) => ({ ...g, x0: g.x0 + dx, x1: g.x1 + dx }));
    laid.paths = laid.paths.map((p) => ({ ...p, pts: p.pts.map(([x, py]): [number, number] => [x + dx, py]) }));
    laid.lines = laid.lines.map((l) => ({ ...l, x0: l.x0 + dx, x1: l.x1 + dx }));
    laid.gaps = laid.gaps.map((g) => ({ ...g, x: g.x + dx }));
    laid.width += dx;
  }
  // (D623) Each section's band, within the lines' length (cut short where the story goes on past it).
  if (laid.lines.length) {
    laid.sections = sectionBands(placedSecs, Math.min(...laid.lines.map((l) => l.x0)), Math.max(...laid.lines.map((l) => l.x1)), laid.xOf);
  }
  // (D629) Lines meeting at the stops they share.
  if (o.meet) {
    meetAt(laid, m, new Set(events.filter((e) => e.hollow).map((e) => e.id)), o.spans);
    // (Where the highest line has no stop of its own for an event, gathered or folded away there, it is named on a
    // lower line after all: laid again once, with room for its name there.)
    if (!namedBelow.size) {
      const has = new Set(laid.stops.map((s) => `${s.id}|${s.line}`)), need = new Set<string>(), byId = new Map(events.map((e) => [e.id, e]));
      for (const s of laid.stops) {
        if (s.kind === 'gathered') continue;
        const e = byId.get(s.id);
        if (!e || e.lines.length < 2) continue;
        const host = e.lines.reduce((a, b) => ((rank.get(b) ?? Infinity) < (rank.get(a) ?? Infinity) ? b : a));
        if (host !== s.line && !has.has(`${s.id}|${host}`)) need.add(s.id);
      }
      if (need.size) return layoutStoryline(events, o, need);
    }
  }
  // (D648) Lines with dates of their own: where they are not there, and their bends off the line they start from and
  // into the one they end in (only where that line is drawn then, and the line starts or ends on its own level).
  if (o.spans) {
    const byId = new Map(laid.lines.map((l) => [l.id, l]));
    for (const l of laid.lines) {
      const sp = o.spans.get(l.id), path = laid.paths.find((p) => !p.strand && p.line === l.id);
      if (!sp || !path) continue;
      const gaps = (sp.gaps ?? []).map(([a, b]): [number, number] => [Math.max(l.x0, laid.xOf(a)), Math.min(l.x1, laid.xOf(b))]).filter(([a, b]) => b - a > 4);
      if (gaps.length) l.gaps = gaps;
      // (Where the other line ends or starts too near for a whole bend, a steeper one; the line's own end moved toward
      // it when still clear of its own stops.)
      const mine = laid.stops.filter((x) => x.line === l.id), lo = Math.min(Infinity, ...mine.map((x) => x.x0 - m.stop)), hi = Math.max(-Infinity, ...mine.map((x) => x.x1 + m.stop));
      const P = sp.from ? byId.get(sp.from) : undefined, first = path.pts[0];
      if (P && P !== l && sp.t0 !== null && Math.abs(first[1] - l.y) < 0.5) {
        const dep = Math.max(P.x0, first[0] - m.bend);
        const arr = Math.max(first[0], Math.min(dep + 12, lo, path.pts[1]?.[0] ?? Infinity));
        if (dep <= P.x1 && arr - dep >= 8) { first[0] = arr; path.pts.unshift([dep, P.y]); l.from = { line: P.id, x: dep, y: P.y }; }
      }
      const Q = sp.into ? byId.get(sp.into) : undefined, last = path.pts[path.pts.length - 1];
      if (Q && Q !== l && sp.t1 !== null && Math.abs(last[1] - l.y) < 0.5) {
        const arr = Math.min(Q.x1, last[0] + m.bend);
        const dep = Math.min(last[0], Math.max(arr - 12, hi, path.pts[path.pts.length - 2]?.[0] ?? -Infinity));
        if (arr >= Q.x0 && arr - dep >= 8) { last[0] = dep; path.pts.push([arr, Q.y]); l.into = { line: Q.id, x: arr, y: Q.y }; }
      }
    }
  }
  // One event on several lines: its stops joined.
  const places = new Map<string, Array<{ x: number; y: number }>>();
  for (const s of laid.stops) if (s.kind !== 'gathered') { const l = places.get(s.id) ?? []; l.push({ x: s.x0, y: s.y }); places.set(s.id, l); }
  for (const g of laid.grounds) { const l = places.get(g.id) ?? []; l.push({ x: g.x0 + m.groundPad, y: g.y }); places.set(g.id, l); }
  for (const [id, l] of places) if (l.length > 1) laid.bridges.push({ id, x: l[0].x, y0: Math.min(...l.map((p) => p.y)), y1: Math.max(...l.map((p) => p.y)) });
  // (D629) Zoomed out: stops gathered on several lines that hold the same events joined too (each set of them once).
  const gathered = laid.stops.filter((s) => s.kind === 'gathered');
  if (gathered.length > 1) {
    const by = new Map<string, number[]>();
    gathered.forEach((g, i) => { for (const id of g.gathered ?? []) { const l = by.get(id) ?? []; if (!l.includes(i)) l.push(i); by.set(id, l); } });
    const done = new Set<string>();
    for (const l of by.values()) {
      if (l.length < 2 || new Set(l.map((i) => gathered[i].line)).size < 2) continue;
      const key = [...l].sort((a, b) => a - b).join(',');
      if (done.has(key)) continue;
      done.add(key);
      const gs = l.map((i) => gathered[i]), top = gs.reduce((a, b) => (b.y < a.y ? b : a));
      const a = Math.max(...gs.map((g) => g.x0)), b = Math.min(...gs.map((g) => g.x1));
      laid.bridges.push({ id: `${top.id}|${key}`, x: a <= b ? (a + b) / 2 : top.x0, y0: Math.min(...gs.map((g) => g.y)), y1: Math.max(...gs.map((g) => g.y)) });
    }
  }
  return laid;
}

/**
 * (D629) The order of the lines where they meet: each line slid up or down to where the lines it shares stops with lie
 * closest (the sum, over each two lines, of the stops they share times how many lines lie between them, the least):
 * fewer lines crossed on the way to a meeting, shorter bends. From the order given (the order they first appear),
 * moving a line only for a real gain, so equal choices keep it and an event added moves little. Lines sharing nothing
 * keep their places (Other events stays last).
 */
export function orderLines(events: readonly SLEvent[], lines: readonly string[], free?: ReadonlySet<string>): string[] {
  const n = lines.length, idx = new Map(lines.map((l, i) => [l, i]));
  const W = Array.from({ length: n }, () => new Float64Array(n));
  for (const e of events) {
    const ls = [...new Set(e.lines.map((l) => idx.get(l)).filter((i): i is number => i !== undefined))];
    if (ls.length < 2) continue;
    const w = 1 / (ls.length - 1);
    for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { W[ls[i]][ls[j]] += w; W[ls[j]][ls[i]] += w; }
  }
  // (D649) `free`: these move too though they share nothing (characters' lines: one met by nobody makes way).
  const moving = lines.map((_, i) => i).filter((i) => W[i].some((v) => v > 0) || !!free?.has(lines[i]));
  if (moving.length < 3) return lines.slice();
  // The places the lines that move may take (theirs to begin with), and the lines in them.
  const slots = moving.slice(), at = moving.slice();
  const k = at.length;
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (const li of moving) {
      const p = at.indexOf(li);
      let best = -1e-9, bestAt: number[] | null = null;
      for (const dir of [1, -1]) {
        const arr = at.slice();
        let acc = 0;
        for (let q = p; dir > 0 ? q < k - 1 : q > 0; q += dir) {
          // Swapped with its neighbour: the two keep their distance; each other line comes a step closer to one and
          // goes a step further from the other (a step as long as the slots lie apart).
          const nb = q + dir, j = arr[nb], g = Math.abs(slots[nb] - slots[q]);
          let d = 0;
          for (let r = 0; r < k; r++) {
            if (r === q || r === nb) continue;
            const o = arr[r], behind = dir > 0 ? r < q : r > q;
            d += (behind ? 1 : -1) * g * (W[li][o] - W[j][o]);
          }
          acc += d; arr[q] = j; arr[nb] = li;
          if (acc < best) { best = acc; bestAt = arr.slice(); }
        }
      }
      if (bestAt) { for (let i = 0; i < k; i++) at[i] = bestAt[i]; moved = true; }
    }
    if (!moved) break;
  }
  const out = lines.slice();
  slots.forEach((slot, i) => { out[slot] = lines[at[i]]; });
  return out;
}

/**
 * (D629) Lines meeting: each event on several lines as one stop, on the highest of them (where it is named); every
 * other line that has it on its own line comes over in a bend, runs under it (one under another, in their order, so
 * they cross none of each other) through the stop, and goes back after. Meetings of the same two lines with nothing of
 * either's between are run together (the line stays with the other, however far). A stop on a strand or in a box
 * (not on its line itself) stays bridged.
 */
function meetAt(laid: SLLaid, m: SLMetrics, hollow: ReadonlySet<string> = new Set(), spans?: ReadonlyMap<string, SLSpan>): void {
  const axis = new Map(laid.lines.map((l) => [l.id, l]));
  const by = new Map<string, SLStop[]>();
  for (const s of laid.stops) if (s.kind !== 'gathered') { const l = by.get(s.id) ?? []; l.push(s); by.set(s.id, l); }
  const gap = Math.max(m.line + 4, 8), lead = m.stop / 2 + 3;
  interface Visit { x0: number; x1: number; y: number; host: string }
  const visits = new Map<string, Visit[]>(), gone = new Set<SLStop>(), long: Array<{ line: string; v: Visit }> = [];
  for (const [id, l] of by) {
    if (l.length < 2) continue;
    const sorted = [...l].sort((a, b) => a.y - b.y), host = sorted[0];
    const come = sorted.slice(1).filter((s) => { const a = axis.get(s.line); return a && Math.abs(s.y - a.y) < 0.5 && s.line !== host.line && !laid.grounds.some((g) => g.line === s.line && s.x0 >= g.x0 && s.x0 <= g.x1); });
    if (!come.length) continue;
    come.forEach((s, i) => {
      gone.add(s);
      const v = visits.get(s.line) ?? [];
      const visit = { x0: Math.min(host.x0, s.x0) - lead, x1: Math.max(host.x1, s.x1) + lead, y: host.y + (i + 1) * gap, host: host.line };
      v.push(visit);
      visits.set(s.line, v);
      if (hollow.has(id)) long.push({ line: s.line, v: visit });
    });
    laid.meets.push({ id, host: host.line, lines: [host.line, ...come.map((s) => s.line)], x0: host.x0, x1: host.x1, y0: host.y, y1: host.y + come.length * gap });
  }
  if (!gone.size) return;
  laid.stops = laid.stops.filter((s) => !gone.has(s));
  // (D651) The names of meetings of characters put below their band, by the line they are on.
  const below = new Map<string, Array<{ x0: number; x1: number }>>();
  const named = new Map<string, Array<{ x0: number; x1: number }>>();
  for (const s of laid.stops) {
    if (s.h <= 2 || s.kind === 'folded') continue;
    const r = labelRect(s), l = named.get(s.line) ?? [];
    l.push({ x0: r.x0, x1: r.x1 }); named.set(s.line, l);
    if (hollow.has(s.id) && s.side > 0) { const bl = below.get(s.line) ?? []; bl.push({ x0: r.x0, x1: r.x1 }); below.set(s.line, bl); }
  }
  // What each line has of its own along it (stops, boxes, strands): a bend keeps off them.
  const own = new Map<string, Array<[number, number]>>();
  const add = (line: string, a: number, b: number) => { const l = own.get(line) ?? []; l.push([a, b]); own.set(line, l); };
  for (const s of laid.stops) add(s.line, s.x0 - m.stop / 2, s.x1 + m.stop / 2);
  for (const g of laid.grounds) add(g.line, g.x0, g.x1);
  for (const p of laid.paths) if (p.strand) add(p.line, Math.min(...p.pts.map((q) => q[0])), Math.max(...p.pts.map((q) => q[0])));
  const between = (line: string, a: number, b: number) => (own.get(line) ?? []).some(([x0, x1]) => x1 > a && x0 < b);
  // (D649) A character's line with the others at one place for a while goes back to its own level for each thing of its
  // own meanwhile (its own event's stop, box or side line), and comes back after: the long visit cut around them.
  for (const { line, v } of long) {
    const inside = (own.get(line) ?? []).filter(([a, b]) => b > v.x0 && a < v.x1).sort((p, q) => p[0] - q[0]);
    if (!inside.length) continue;
    const vs = visits.get(line)!, pieces: Visit[] = [];
    let from = v.x0;
    for (const [a, b] of inside) { if (a - 8 - from >= 12) pieces.push({ ...v, x0: from, x1: a - 8 }); from = Math.max(from, b + 8); }
    if (v.x1 - from >= 12) pieces.push({ ...v, x0: from });
    vs.splice(vs.indexOf(v), 1, ...pieces);
  }
  for (const [line, vs] of visits) {
    if (!vs.length) continue;
    const ln = axis.get(line)!, y = ln.y;
    vs.sort((a, b) => a.x0 - b.x0);
    // Visits run together where they are to the same line, near, with nothing of either line's between.
    const runs: Visit[][] = [];
    for (const v of vs) {
      const last = runs[runs.length - 1], p = last?.[last.length - 1];
      if (p && p.host === v.host && !between(line, p.x1, v.x0) && !between(v.host, p.x1 + lead, v.x0 - lead)) last.push(v);
      else runs.push([v]);
    }
    const mine = own.get(line) ?? [];
    const pts: Array<[number, number]> = [];
    let prev = -Infinity;
    runs.forEach((run, ri) => {
      let a = run[0].x0, b = run[run.length - 1].x1;
      const before = Math.max(-Infinity, ...mine.filter(([, x1]) => x1 <= a).map(([, x1]) => x1));
      const after = Math.min(Infinity, ...mine.filter(([x0]) => x0 >= b).map(([x0]) => x0));
      // (D651) A meeting's name below the band where its lines come in or leave: they run on under the band past it,
      // then bend (not through the name).
      // (Not so far that the bend would run through a name of the line's own, on its way back to its level.)
      const names = (named.get(line) ?? []);
      const nameAfter = Math.min(Infinity, ...names.filter((r) => r.x1 > b).map((r) => r.x0)), nameBefore = Math.max(-Infinity, ...names.filter((r) => r.x0 < a).map((r) => r.x1));
      for (const r of below.get(run[0].host) ?? []) {
        if (r.x0 < b + m.bend && r.x1 > b - 4) b = Math.max(b, Math.min(r.x1 + 6, after - 12, nameAfter - 20, b + 200, (axis.get(run[0].host)?.x1 ?? Infinity) - 2));
        if (r.x1 > a - m.bend && r.x0 < a + 4) a = Math.min(a, Math.max(r.x0 - 6, before + 12, nameBefore + 20, a - 200, (axis.get(run[0].host)?.x0 ?? -Infinity) + 2));
      }
      // (Where a name of its own is near, the bend is steeper, back on its level before it.)
      const land0 = a < run[0].x0 ? nameBefore + 2 : -Infinity, land1 = b > run[run.length - 1].x1 ? nameAfter - 2 : Infinity;
      if (a < run[0].x0) run[0] = { ...run[0], x0: a };
      if (b > run[run.length - 1].x1) run[run.length - 1] = { ...run[run.length - 1], x1: b };
      const xs = Math.min(a, Math.max(prev, Math.min(a - 8, Math.max(a - m.bend, before + 2, land0)))), xe = Math.max(b + 8, Math.min(b + m.bend, after - 2, land1));
      // (A line starts on its own level, where its name is, even when its first stop is a meeting; one with nothing of
      // its own after its last meeting ends in it.)
      // (D649) A line with dates of its own that go on after its last meeting goes back to its level, on to its end; one
      // whose first stop is a meeting starts a little before its bend, clear of its name.
      const endsIn = ri === runs.length - 1 && after === Infinity && !(spans?.has(line) && ln.x1 > b + m.bend);
      if (ri === 0) pts.push([Math.min(ln.x0, spans?.has(line) ? xs - 16 : xs), y]);
      pts.push([xs, y]);
      for (const v of run) pts.push([v.x0, v.y], [v.x1, v.y]);
      if (!endsIn) pts.push([xe, y]);
      if (ri === runs.length - 1 && !endsIn) pts.push([Math.max(ln.x1, xe), y]);
      prev = xe;
    });
    const i = laid.paths.findIndex((p) => !p.strand && p.line === line);
    if (i >= 0) laid.paths[i] = { line, strand: false, pts };
  }
}

/**
 * (D629) How tangled the lines are: each crossing of one line by another (or by a bridge between stops of other lines)
 * and each bend of a line off its level and back. The lines' own strands are left out (the same either way).
 */
export function lineCrossings(laid: Pick<SLLaid, 'paths' | 'bridges' | 'stops' | 'meets'>): { crossings: number; bends: number } {
  type Seg = [number, number, number, number];
  const segsOf = new Map<string, Seg[]>();
  let bends = 0;
  for (const p of laid.paths) {
    if (p.strand) continue;
    const l = segsOf.get(p.line) ?? [];
    for (let i = 1; i < p.pts.length; i++) l.push([p.pts[i - 1][0], p.pts[i - 1][1], p.pts[i][0], p.pts[i][1]]);
    segsOf.set(p.line, l);
    for (let i = 1; i < p.pts.length - 1; i++) {
      const [ax, ay] = p.pts[i - 1], [bx, by] = p.pts[i], [cx, cy] = p.pts[i + 1];
      if (Math.abs((bx - ax) * (cy - by) - (by - ay) * (cx - bx)) > 1e-6) bends++;
    }
  }
  // (Counted as two bends: the corners at the start and end of a slope, as the eye sees one bend.)
  bends = Math.round(bends / 2);
  const cross = (s: Seg, t: Seg): boolean => {
    const d = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const d1 = d(t[0], t[1], t[2], t[3], s[0], s[1]), d2 = d(t[0], t[1], t[2], t[3], s[2], s[3]);
    const d3 = d(s[0], s[1], s[2], s[3], t[0], t[1]), d4 = d(s[0], s[1], s[2], s[3], t[2], t[3]);
    return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
  };
  const lines = [...segsOf.keys()];
  let crossings = 0;
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const A = segsOf.get(lines[i])!, B = segsOf.get(lines[j])!;
    for (const s of A) for (const t of B) {
      if (Math.max(s[0], s[2]) < Math.min(t[0], t[2]) || Math.max(t[0], t[2]) < Math.min(s[0], s[2])) continue;
      if (cross(s, t)) crossings++;
    }
  }
  // A bridge crosses every line it passes that is not one of its own.
  const linesOf = new Map<string, Set<string>>();
  for (const s of laid.stops) { const k = s.kind === 'gathered' ? null : s.id; if (k) { const l = linesOf.get(k) ?? new Set(); l.add(s.line); linesOf.set(k, l); } }
  for (const b of laid.bridges) {
    const mine = linesOf.get(b.id) ?? new Set<string>();
    const seg: Seg = [b.x, b.y0 + 0.5, b.x, b.y1 - 0.5];
    for (const [line, segs] of segsOf) if (!mine.has(line) && segs.some((t) => cross(seg, t) || (t[1] === t[3] && t[1] > seg[1] && t[1] < seg[3] && Math.min(t[0], t[2]) < b.x && Math.max(t[0], t[2]) > b.x))) crossings++;
  }
  return { crossings, bends };
}

/**
 * (storyline-39) What runs through a name: each stem (from a stop to its name) through another name, and each bend of
 * a strand (where it leaves the line, and comes back) through a name. Names whose boxes overlap a bend only at their
 * very edge (a pixel) do not count. `stop`: the stops' size (a stem starts at a stop's edge).
 */
export function storyCrossings(laid: Pick<SLLaid, 'stops' | 'paths'>, stop: number): { stems: number; bends: number; which: string[] } {
  // (An event on several lines is named once, on the highest, as drawn.)
  const top = new Map<string, number>();
  for (const s of laid.stops) if (!top.has(s.id) || s.y < top.get(s.id)!) top.set(s.id, s.y);
  const named = laid.stops.filter((s) => (s.kind !== 'folded' || s.auto) && (s.kind === 'gathered' || top.get(s.id) === s.y));
  const rects = named.map((s) => ({ id: s.id, r: labelRect(s) }));
  const inside = (r: { x0: number; y0: number; x1: number; y1: number }, pad = 1) => ({ x0: r.x0 + pad, y0: r.y0 + pad, x1: r.x1 - pad, y1: r.y1 - pad });
  let stems = 0, bends = 0;
  const which: string[] = [];
  for (const s of named) {
    const x = s.at ?? s.labelX, own = labelRect(s);
    const ya = s.y + s.side * (stop / 2), yb = s.side < 0 ? own.y1 : own.y0;
    const lo = Math.min(ya, yb), hi = Math.max(ya, yb);
    for (const o of rects) {
      if (o.id === s.id) continue;
      const r = inside(o.r);
      if (x > r.x0 && x < r.x1 && r.y0 < hi && r.y1 > lo) { stems++; which.push(`stem ${s.id} through ${o.id}`); }
    }
  }
  const segHits = (ax: number, ay: number, bx: number, by: number, r: { x0: number; y0: number; x1: number; y1: number }): boolean => {
    // (Sampled along the segment: enough for boxes the size of a name.)
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
    for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n; if (x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) return true; }
    return false;
  };
  for (const p of laid.paths) {
    if (!p.strand || p.pts.length < 4) continue;
    const segs = [[p.pts[0], p.pts[1]], [p.pts[p.pts.length - 2], p.pts[p.pts.length - 1]]];
    for (const [a, b] of segs) for (const o of rects) if (segHits(a[0], a[1], b[0], b[1], inside(o.r, 2))) { bends++; which.push(`bend of ${p.line} through ${o.id}`); }
  }
  return { stems, bends, which };
}
