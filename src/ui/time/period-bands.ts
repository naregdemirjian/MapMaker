// The user's periods drawn (D658, D687): at the top of a timeline a line in the period's colour with its name over it, in as
// many lanes as its rows need; and, where the user wants it, its colour behind the events and lines at its ends. What lies
// where is worked out first (`layBand`), so that the hand finds it (`onBand`); for the Timeline page and for History's.
import { toApproxYear, type Calendar } from '../../core-time/index.ts';
import { periodName, rowName, type Period, type PeriodLane, type PeriodRow } from '../../domain/periods.ts';
import { mixWhite } from '../ink.ts';
import { fitName, nameWidth } from '../label-width.ts';
import { uiFont } from '../ui-font.ts';

/** (Pixels.) How high a lane is; how far down in it the line lies; how far up its ends reach. */
export interface BandSize { lane: number; line: number; tick: number; font: 11 | 12 }
export const BAND: BandSize = { lane: 24, line: 16, tick: 5, font: 12 };
/** In a low timeline. */
export const LOW_BAND: BandSize = { lane: 18, line: 14, tick: 3, font: 11 };
const EDGE = 5, GAP = 8, THICK = 3, THIN = 1;

export interface OnBand {
  p: Period; lane: number;
  /** From where to where it lies, also out of sight. */
  a: number; b: number;
  /** Its name as it is written, where, and how wide ('': no room for it, or it is not wanted there). */
  says: string; at: number; w: number;
  /** The colours of the chapters it is on, where it is only on some. */
  dots: readonly string[];
}
export interface Band { lanes: readonly PeriodLane[]; list: readonly OnBand[]; /** The rows' own names, where there is room. */ names: ReadonlyArray<{ row: PeriodRow; lane: number; says: string; w: number }>; size: BandSize }

const DOT = 9;
/** What lies where along the top, for the years in view. `colours`: of the chapters a period is on. */
export function layBand(lanes: readonly PeriodLane[], v: { w: number; start: number; end: number; cal: Calendar; size?: BandSize; colours: (p: Period) => readonly string[] }): Band {
  const { w, start, end, cal, size = BAND } = v, k = w / (end - start), x = (t: Period['start']) => (toApproxYear(t) - start) * k, list: OnBand[] = [], names: Array<Band['names'][number]> = [], several = lanes.some((l) => l.row.id || l.row.name);
  lanes.forEach((l, lane) => {
    let free = Infinity;
    l.list.forEach((p, i) => {
      const a = x(p.start), b = x(p.end), next = l.list[i + 1], until = Math.min(next ? x(next.start) : Infinity, w);
      if (b < -GAP || a > w + GAP) return;
      // (Its name begins where it does, or at the edge of the view while that is further on; it may run past the end into empty time.)
      const dots = v.colours(p).slice(0, 3), at = Math.max(a, 0) + EDGE + dots.length * DOT, name = periodName(p, cal), says = p.named ? fitName(name, until - at - GAP / 2, size.font, 600) : '';
      list.push({ p, lane, a, b, says, at, w: says ? nameWidth(says, size.font, 600) : 0, dots: says ? dots : [] });
      free = Math.min(free, Math.max(0, a));
    });
    const says = rowName(l.row), wide = nameWidth(says, 11);
    if (several && l.first && free > wide + 2 * EDGE + GAP) names.push({ row: l.row, lane, says, w: wide });
  });
  return { lanes, list, names, size };
}

export type Under = { on: 'period'; of: OnBand; side: 'start' | 'end' | null } | { on: 'nothing'; lane: number };
/** What is under a place of the band: a period (and which end of it), or an empty place in a lane. */
export function onBand(band: Band, px: number, y: number): Under {
  const lane = Math.max(0, Math.floor(y / band.size.lane)), mine = band.list.filter((q) => q.lane === lane);
  // (Where two meet, the end on the hand's own side of the border.)
  for (const q of mine) {
    const grip = Math.min(7, (q.b - q.a) / 3);
    if (px >= q.a && px <= q.b) return { on: 'period', of: q, side: px < q.a + grip ? 'start' : px > q.b - grip ? 'end' : null };
  }
  for (const q of mine) { if (px < q.a && px >= q.a - 4) return { on: 'period', of: q, side: 'start' }; if (px > q.b && px <= q.b + 4) return { on: 'period', of: q, side: 'end' }; }
  for (const q of mine) if (q.says && px > q.b && px <= q.at + q.w + 2) return { on: 'period', of: q, side: null };
  return { on: 'nothing', lane };
}

/** How each is to look beside its own looks. */
export interface BandLook { chosen?: ReadonlySet<string>; hover?: string | null; faded?: ReadonlySet<string> | null }
export function paintBand(ctx: CanvasRenderingContext2D, band: Band, w: number, look: BandLook = {}, top = 0): void {
  const { size } = band;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  for (const n of band.names) { ctx.font = uiFont(11); ctx.fillStyle = '#7c7c7c'; ctx.fillText(n.says, EDGE, top + n.lane * size.lane + size.lane / 2); }
  for (const q of band.list) {
    const y0 = top + q.lane * size.lane, y = y0 + size.line, a = Math.round(Math.max(q.a, -4)), b = Math.max(a + 2, Math.round(Math.min(q.b, w + 4))), thick = q.p.line === 'thick' ? THICK : THIN, on = !!look.chosen?.has(q.p.id);
    ctx.globalAlpha = look.faded?.has(q.p.id) ? 0.3 : 1;
    if (on || look.hover === q.p.id) { ctx.fillStyle = on ? 'rgba(76,138,220,0.28)' : 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.roundRect(a, y0, Math.max(b, q.at + q.w + 4) - a, y - y0, 3); ctx.fill(); }
    ctx.fillStyle = q.p.color;
    ctx.fillRect(a, y, b - a, thick);
    if (q.a >= -1) ctx.fillRect(a, y - size.tick, 1.5, size.tick);
    if (q.b <= w + 1) ctx.fillRect(b - 1.5, y - size.tick, 1.5, size.tick);
    if (q.says) {
      q.dots.forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(q.at - (q.dots.length - i) * DOT + 3, y0 + size.line / 2, 3, 0, Math.PI * 2); ctx.fill(); });
      ctx.font = uiFont(size.font, 600); ctx.fillStyle = on ? '#ffffff' : mixWhite(q.p.color, 0.35); ctx.fillText(q.says, q.at, y0 + size.line / 2 + 0.5);
    }
  }
  ctx.globalAlpha = 1;
}

/** Behind the events: the colour of those that are to be coloured, and the lines at the ends of those that have them. `rows`: the chapters' rows in sight; `chapters`: which of them a period is on (null: all of it). */
export function paintBehind(ctx: CanvasRenderingContext2D, list: readonly Period[], v: { w: number; h: number; start: number; end: number; top?: number; rows: ReadonlyArray<{ id: string; y: number; h: number }>; chapters: (p: Period) => ReadonlySet<string> | null; /** In the hand: its ends shown whatever its looks. */ held?: ReadonlySet<string> | null }): void {
  const { w, h, start, end, top = 0 } = v, k = w / (end - start), x = (t: Period['start']) => (toApproxYear(t) - start) * k;
  // (The longest first, so that one inside another lies over it.)
  const seen = list.map((p) => ({ p, a: x(p.start), b: x(p.end) })).filter((q) => q.b >= 0 && q.a <= w).sort((q, r) => (r.b - r.a) - (q.b - q.a));
  const parts = (p: Period): Array<[number, number]> => { const on = v.chapters(p); return on ? v.rows.filter((r) => on.has(r.id)).map((r) => [Math.max(top, r.y), Math.min(top + h, r.y + r.h)] as [number, number]).filter(([p0, p1]) => p1 > p0) : [[top, top + h]]; };
  for (const { p, a, b } of seen) {
    if (p.behind === 'none') continue;
    ctx.globalAlpha = p.behind === 'strong' ? 0.18 : 0.08; ctx.fillStyle = p.color;
    const xa = Math.round(Math.max(a, 0)), xb = Math.round(Math.min(b, w));
    for (const [y0, y1] of parts(p)) ctx.fillRect(xa, y0, Math.max(1, xb - xa), y1 - y0);
  }
  for (const { p, a, b } of seen) {
    const held = !!v.held?.has(p.id);
    if (p.ends === 'none' && !held) continue;
    ctx.globalAlpha = p.ends === 'none' ? 0.45 : 0.75; ctx.strokeStyle = p.color; ctx.lineWidth = 1; ctx.setLineDash(p.ends === 'solid' ? [] : [5, 4]);
    for (const [y0, y1] of p.ends === 'none' ? [[top, top + h]] : parts(p)) for (const e of [a, b]) if (e >= -1 && e <= w + 1) { const at = Math.round(e) + 0.5; ctx.beginPath(); ctx.moveTo(at, y0); ctx.lineTo(at, y1); ctx.stroke(); }
  }
  ctx.setLineDash([]); ctx.globalAlpha = 1;
}
