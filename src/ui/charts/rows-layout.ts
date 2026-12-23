// (D691) The second kind of chart: a timeline to print. A row for each chapter (or country, person…), one under another,
// the years over them; what lasts a bar with its name in it, or after it where the bar is short; what happens on a day a
// mark with its name beside it (near the end of the years, before it). Every event is named: a row has as many lines as its
// names need. It gives the same parts
// as a story line's layout does (`storyline-layout.ts`), so choosing, dragging, notes and pictures, finding an event, zooming,
// saving and pages work alike on both. Pure.
import { METRICS, headingRows, ruler, sectionBands, sectionEdges, type SLEvent, type SLLaid, type SLLine, type SLMetrics, type SLOptions, type SLPath, type SLSection, type SLStop } from '../storyline-layout.ts';

/** How high the years over the rows are; the room from a mark or bar to its name; between two events on a line; before the first event. */
export const YEARS = 26, BESIDE = 6, APART = 10, BEFORE = 20;

export interface RowsOptions extends SLOptions {
  /** The least height of a row, for its name at the left (its name may run over several lines). */
  least?: ReadonlyMap<string, number>;
  /** Room at the top of a row, under its line, for the names it takes along it (a country renamed). */
  over?: ReadonlyMap<string, number>;
}

export function layoutRows(events: SLEvent[], o: RowsOptions): SLLaid {
  const m: SLMetrics = { ...METRICS, ...o.m }, pitch = Math.max(m.bar, m.stop * 1.2) + 4, pad = Math.max(3, m.lineGap * 0.2), known = new Set(o.lines);
  const shown = events.filter((e) => e.lines.some((l) => known.has(l))), room = new Map<number, number>();
  const { first, last, secs, edges } = sectionEdges(shown, o, room);
  const r = ruler(shown.map((e) => e.t0), shown.map((e) => e.t1 ?? e.t0), o, room, edges);
  // (The first event stands close to the rows' names.)
  const dx = BEFORE + m.stop / 2 - r.xOf(first), xOf = (t: number) => r.xOf(t) + dx, tOf = (x: number) => r.tOf(x - dx);
  // (Whole, past their bands' ends: over a printed timeline a short period has its name too.)
  const end = xOf(last), edge = end + BEFORE, heads = headingRows(secs, 0, xOf, 4, edge), headRows = heads.length ? Math.max(...heads.map((h) => h.row)) + 1 : 0, yearsY = headRows ? headRows * m.sectionHead + 4 : 0;
  const lines: SLLine[] = [], stops: SLStop[] = [], paths: SLPath[] = [];
  let y = yearsY + YEARS, width = edge;
  for (const line of o.lines) {
    const mine = shown.filter((e) => e.lines.includes(line)), span = o.spans?.get(line);
    let x0 = Math.min(...mine.map((e) => xOf(e.t0))), x1 = Math.max(...mine.map((e) => xOf(e.t1 ?? e.t0)));
    // (With dates of its own, a country's: from its first land to its last, within the story's years.)
    if (span) { const within = (x: number) => Math.max(0, Math.min(edge, x)); x0 = Math.min(x0, span.t0 === null ? 0 : within(xOf(span.t0))); x1 = Math.max(x1, span.t1 === null ? edge : within(xOf(span.t1))); }
    if (!mine.length && !(x1 - x0 >= 24)) continue;
    const top = y + m.line + pad + (o.over?.get(line) ?? 0), taken: number[] = [];
    const list = mine.map((e) => {
      const a = xOf(e.t0), lasts = e.t1 !== null, b = lasts ? Math.max(a + 3, xOf(e.t1!)) : a, w = e.box.w;
      // (A card, a picture with words: beside a mark from the line's top on, under a bar.)
      const card = e.box.h > pitch, under = card && lasts, inside = lasts && !card && (e.barW ?? w) + 16 <= b - a;
      const from = lasts ? a : a - m.stop / 2, till = lasts ? b : a + m.stop / 2;
      // (A name that would go past the end of the years stands before its mark, if there is room for it.)
      const before = !inside && !under && till + BESIDE + w > edge && from - BESIDE - w >= 0;
      const name = under ? Math.max(0, Math.min(a, edge - w)) : before ? from - BESIDE - w : till + BESIDE;
      return { e, a, b, lasts, inside, before, from: inside ? a : Math.min(from, name), name, to: inside ? b : Math.max(till, name + w), off: card ? (lasts ? m.bar / 2 + 4 : 2 - pitch / 2) : -e.box.h / 2, tall: card ? Math.ceil((e.box.h + 4) / pitch) + (lasts ? 1 : 0) : 1 };
    }).sort((p, q) => p.from - q.from || q.b - q.a - (p.b - p.a) || (p.e.id < q.e.id ? -1 : 1));
    for (const p of list) {
      // The first line of the row (or the first run of lines, for a card) with room for it.
      let k = 0;
      for (let i = 0; i < p.tall; i++) if ((taken[k + i] ?? -Infinity) > p.from - APART) { k += i + 1; i = -1; }
      for (let i = 0; i < p.tall; i++) taken[k + i] = p.to;
      for (let i = 0; i < k; i++) taken[i] ??= -Infinity;
      stops.push({
        id: p.e.id, line, kind: 'stop', x0: p.a, x1: p.b, y: top + (k + 0.5) * pitch, t0: p.e.t0, t1: p.e.t1 ?? p.e.t0, lasting: p.lasts, side: 1, within: 0,
        ...(p.inside ? { off: -m.bar / 2, labelX: (p.a + p.b) / 2, w: p.b - p.a, h: m.bar } : { off: p.off, labelX: p.name + p.e.box.w / 2, w: p.e.box.w, h: p.e.box.h }),
        ...(p.lasts ? { bar: p.inside ? 'in' as const : 'out' as const } : {}), ...(p.before ? { before: true } : {}),
      });
      if (p.to > edge) width = Math.max(width, p.to + BEFORE);
    }
    const bottom = Math.max(top + taken.length * pitch, y + (o.least?.get(line) ?? 0)) + pad, at = y + m.line / 2;
    lines.push({ id: line, y: top + pitch / 2, x0, x1, top: y, bottom, at, ...(span?.gaps?.length ? { gaps: span.gaps.map(([a, b]): [number, number] => [Math.max(x0, xOf(a)), Math.min(x1, xOf(b))]).filter(([a, b]) => b > a) } : {}) });
    paths.push({ line, strand: false, pts: [[x0, at], [x1, at]] });
    y = bottom;
  }
  const sections = lines.length ? sectionBands(heads, 0, width, xOf) : [];
  const headAt = (s: SLSection) => s.from ?? s.x0;
  for (const s of sections) s.room = Math.min(width, ...sections.filter((o) => o.row === s.row && headAt(o) > headAt(s)).map(headAt)) - headAt(s);
  return {
    stops, lines, paths, grounds: [], bridges: [], meets: [], gaps: r.gaps.map((g) => ({ ...g, x: g.x + dx })), sections,
    top: yearsY + YEARS, width, height: y + 1, xOf, tOf, moments: r.ms.length, years: { y: yearsY, h: YEARS, perYear: r.k, end: edge },
  };
}

/** A chart laid at a room between moments: how large it is, and where its years end. */
type Laid = { width: number; height: number; years?: { end: number } };
const FAR = 0.05, CLOSE = 420;
/** The largest room between moments (tried from far to close, each trial half as wide apart) at which it still holds. */
function largest(holds: (step: number) => boolean, tries = 12): number {
  if (holds(CLOSE)) return CLOSE;
  let a = Math.log(FAR), b = Math.log(CLOSE);
  for (let i = 0; i < tries; i++) { const m = (a + b) / 2; if (holds(Math.exp(m))) a = m; else b = m; }
  return Math.exp(a);
}
/** The room between moments at which it is as wide as so many pixels: its years as far as they go, its names within them. */
function asWide(lay: (step: number) => Laid, w: number): number {
  // (The years grow evenly with the room between moments. Names that fit on neither side of their marks want a little less.)
  const end = (s: number) => { const l = lay(s); return l.years?.end ?? l.width; }, e1 = end(10), k = (end(20) - e1) / 10;
  const top = k > 0 ? Math.max(FAR, Math.min(CLOSE, 10 + (w - e1) / k)) : CLOSE;
  for (let i = 0, s = top; i < 6 && s > FAR; i++, s *= 0.93) if (lay(s).width <= w + 0.5) return s;
  return largest((s) => lay(s).width <= w);
}
/**
 * The whole in view: as wide as the view (less the rows' names, `lead`, at the size it is seen), its rows as tall as their
 * names need; a little smaller where in full size its names would leave the years little of the view. `all`: smaller, as
 * little as it takes, so that every row is in view too.
 */
export function fitRows(lay: (step: number) => Laid, view: { w: number; h: number }, lead: (scale: number) => number, all: boolean): { step: number; scale: number } {
  const room = (z: number) => Math.max(40, view.w / z - lead(z) - 12), stepAt = (z: number) => asWide(lay, room(z));
  let scale = 1, step = stepAt(1), share = -1;
  for (const z of [1, 0.9, 0.8, 0.7]) {
    const s = z === 1 ? step : stepAt(z), l = lay(s), part = (l.years?.end ?? l.width) / room(z);
    if (part > share + 0.1) { share = part; scale = z; step = s; }
    if (share >= 0.6) break;
  }
  if (!all || lay(step).height <= view.h / scale) return { step, scale };
  let a = 0.05, b = scale;
  for (let i = 0; i < 7; i++) { const z = (a + b) / 2, s = stepAt(z); if (lay(s).height <= view.h / z) a = z; else b = z; }
  scale = a; step = stepAt(a);
  return { step, scale };
}
/**
 * The room between moments at which it fills a page of a shape (its width by its height): closer together, more lines in
 * each row. Never narrower than `least`, so that a few events are not blown up over a page.
 */
export function pageRows(lay: (step: number) => Laid, lead: number, aspect: number, least = 900): number {
  return largest((s) => { const l = lay(s), w = l.width + lead; return w <= least || w / Math.max(1, l.height) <= aspect; });
}

/** The words on the years over the rows, each where its line stands (`quiet`: how long nothing begins, between two lines). */
export interface RowYear { x: number; label: string; quiet?: boolean }
export interface RowYearsHow {
  /** Round years between two dates, those that suit so many pixels a year (a ruler's). */
  marks: (t0: number, t1: number, perYear: number) => Array<{ t: number; label: string }>;
  /** The year a date is in, in words, and the room words need. */
  yearOf: (t: number) => string; room: (label: string) => number;
  /** What is said of so many quiet years: the first that fits (null: nothing). */
  quiet: ((years: number) => string[]) | null;
}
/**
 * The years over the rows from x to x: round ones, as on a ruler, none where a quiet stretch is squeezed; and where it is
 * not true to time, the year of each moment something begins. None closer to the one before than its words need.
 */
export function rowYears(laid: Pick<SLLaid, 'xOf' | 'tOf' | 'gaps' | 'stops' | 'years'>, x0: number, x1: number, how: RowYearsHow): RowYear[] {
  const k = laid.years?.perYear ?? 0, t0 = laid.tOf(x0), t1 = laid.tOf(x1), out: RowYear[] = [];
  let free = -Infinity, said = '';
  const put = (t: number, label: string) => { const x = laid.xOf(t); if (x < free || x < x0 - 200 || x > x1) return; out.push({ x, label }); free = x + how.room(label); said = label; };
  const quiet = (g: SLLaid['gaps'][number]) => {
    if (!how.quiet || g.t1 === undefined || g.x < x0 - 200 || g.x > x1 + 200) return;
    const end = laid.xOf(g.t1);
    for (const label of how.quiet(Math.round(g.years))) { const w = how.room(label), x = Math.max(free, g.x - w / 2); if (x + w <= end) { out.push({ x, label, quiet: true }); free = x + w; return; } }
  };
  if (k > 0) {
    // (The stretches between those squeezed.)
    let from = t0;
    for (const g of laid.gaps) {
      if (g.t0 === undefined || g.t1 === undefined || g.t1 <= from) continue;
      if (g.t0 >= t1) break;
      if (g.t0 > from) for (const m of how.marks(from, g.t0, k)) put(m.t, m.label);
      quiet(g);
      from = g.t1;
    }
    if (from < t1) for (const m of how.marks(from, t1, k)) put(m.t, m.label);
    return out;
  }
  const after = new Map(laid.gaps.map((g) => [g.t0, g]));
  for (const t of [...new Set(laid.stops.map((s) => s.t0))].sort((a, b) => a - b)) { const label = how.yearOf(t), g = after.get(t); if (label !== said) put(t, label); if (g) quiet(g); }
  return out;
}
