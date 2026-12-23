// History's timeline drawn (D656, D677; as the Timeline page is, D692), on two canvases: what stands still (the years, the
// chapters, the events, the countries' land), drawn again only when something of it changes, and over it what moves with the
// hand. The date viewed and the one compared with it are no picture but elements of the page, under the names.
import type { LandChange } from '../../domain/land-ledger.ts';
import { fitName, nameWidth } from '../label-width.ts';
import { paintHeld, paintRows, paintYears, yearLines, type RowsView } from '../timeline/paint-rows.ts';
import { uiFont } from '../ui-font.ts';
import { RULER } from './axis.ts';
import { paintBand, paintSign, type LandSign } from './bands.ts';
import type { ChapterStrip } from './chapter-bars.ts';
import { MUTED, paintPlate, WORDS } from './paint.ts';
import { CHAPTER, ROW, THIN, type Shape } from './shape.ts';

/** A country's row in view: its top, its band, its signs, where it ends for good. */
export interface RowView { id: string; y: number; colour: string; chosen: boolean; band: Array<[number, number]>; signs: LandSign[]; end: number | null }
/** Events and changes on their way to another date: where each event would be, by how many years the changes move, and what that date is. */
export interface Moving { events: Map<string, { ys: number; ye: number }>; carries: (c: LandChange) => boolean; by: number; at: number; says: string }

export interface HistoryView {
  w: number; h: number; start: number; end: number; geo: Shape;
  strip: ChapterStrip; chapterLook: (id: string) => { chosen: boolean; hidden: boolean }; chapterSays: (id: string) => string;
  /** The events: one row, as on the Timeline page, from `geo.lane` down. */
  events: RowsView;
  rows: RowView[];
  /** Whether a sign's event is chosen. */
  ringed: (s: LandSign) => boolean;
  /** Where the timeline viewed splits off from another. */
  split: { y: number; name: string; colour: string } | null;
  moving: Moving | null;
}
export const xOf = (v: Pick<HistoryView, 'w' | 'start' | 'end'>, y: number): number => ((y - v.start) / (v.end - v.start)) * v.w;
export const signTop = (r: RowView, up: number): number => Math.max(r.y + 7, Math.min(r.y + ROW - 8, r.y + ROW - 3 - up));
const RING = 'rgba(255,255,255,0.7)';

/** Drawn from a height down, as if from its top. */
const from = (ctx: CanvasRenderingContext2D, top: number, draw: () => void): void => { ctx.save(); ctx.translate(0, top); draw(); ctx.restore(); };

export function paintStill(ctx: CanvasRenderingContext2D, v: HistoryView): void {
  const { w, h, geo } = v;
  // (The ground is the box's own colour: the periods' lie between, and the line of the date.)
  ctx.clearRect(0, 0, w, h);
  yearLines(ctx, w, geo.under, h, v.start, v.end);
  // The dates of what is chosen: a faint stretch through all of it.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (const b of v.events.bands) { const a = Math.max(-2, xOf(v, b.a)), z = Math.min(w + 2, xOf(v, b.b)); if (z > -2 && a < w + 2) ctx.fillRect(Math.round(a), geo.under, Math.max(1, Math.round(z - a)), h - geo.under); }
  chapters(ctx, v);
  from(ctx, geo.lane, () => paintRows(ctx, v.events, true));
  if (geo.rows < h) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, geo.rows, w, h - geo.rows); ctx.clip();
    ctx.font = uiFont(11); ctx.textBaseline = 'middle';
    for (const r of v.rows) {
      if (r.chosen) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(0, r.y, w, ROW); }
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, r.y + ROW - 1, w, 1);
      paintBand(ctx, r.band, r.y + ROW - 3, r.colour);
      if (r.end !== null) { const x = xOf(v, r.end); if (x > -60 && x < w) { ctx.fillStyle = MUTED; ctx.fillText('ended', x + 9, r.y + ROW / 2 + 1); } }
      for (const s of r.signs) if (!carried(v, s)) paintSign(ctx, s.x, signTop(r, s.up), s.net > 0, { ring: v.ringed(s) });
    }
    ctx.restore();
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(0, geo.rows - 1, w, 1);
  }
  if (v.split) {
    const x = Math.round(xOf(v, v.split.y));
    if (x >= -1 && x <= w + 1) {
      ctx.save(); ctx.strokeStyle = v.split.colour; ctx.lineWidth = 2; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(x, geo.under); ctx.lineTo(x, h); ctx.stroke(); ctx.restore();
      paintPlate(ctx, `from here: ${v.split.name}`, x + 4, h - 20, w);
    }
  }
}
const carried = (v: HistoryView, s: LandSign): boolean => !!v.moving && s.marks.some((m) => v.moving!.carries(m.change));

/** The chapters: each a soft stretch of its colour with its name on it, as quiet as the countries' land; the others thin lines. */
function chapters(ctx: CanvasRenderingContext2D, v: HistoryView): void {
  const { w, geo } = v;
  ctx.save();
  ctx.textBaseline = 'middle';
  for (const b of v.strip.bars) {
    const x0 = Math.max(-20, xOf(v, b.from)), x1 = Math.min(w + 20, Math.max(xOf(v, b.to), xOf(v, b.from) + 4)), { chosen, hidden } = v.chapterLook(b.id), dim = hidden ? 0.35 : 1;
    if (x1 <= 0 || x0 >= w) continue;
    ctx.globalAlpha = dim;
    ctx.fillStyle = b.color;
    if (b.thin) { const y = geo.thin + b.lane * THIN; ctx.fillRect(x0, y, x1 - x0, THIN - 1); if (chosen) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x0, y + THIN - 1, x1 - x0, 1); } continue; }
    const y = geo.chapters + b.lane * CHAPTER, tall = CHAPTER - 2, mid = y + tall / 2, at = Math.max(x0, 0) + 6, room = Math.min(x1, w) - at - 6;
    if (chosen) ctx.fillStyle = '#2f4a68'; else ctx.globalAlpha = dim * (x1 - x0 < 24 ? 0.8 : 0.26);
    ctx.beginPath(); ctx.roundRect(x0, y, x1 - x0, tall, 3); ctx.fill();
    ctx.globalAlpha = dim;
    const name = fitName(b.name, room - 13, 12, 600);
    if (!name) continue;
    ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(at + 4, mid, 4, 0, Math.PI * 2); ctx.fill();
    ctx.font = uiFont(12, 600); ctx.fillStyle = '#e4e4e4'; ctx.fillText(name, at + 13, mid + 0.5);
    const says = v.chapterSays(b.id), on = at + 21 + nameWidth(b.name, 12, 600);
    if (on + nameWidth(says, 11) <= Math.min(x1, w) - 6) { ctx.font = uiFont(11); ctx.fillStyle = '#b4b4b4'; ctx.fillText(says, on, mid + 0.5); }
  }
  ctx.restore();
}

export interface LiveView {
  /** Where the pointer is on the time (null: elsewhere) and what date that is; on something of its own there is no line. */
  pointer: { x: number; says: string } | null;
  /** What the pointer is on: a sign of a row, or an event. */
  sign: { row: string; sign: LandSign } | null; event: string | null;
  /** From where to where the plate of the date viewed is on the years. */
  plate: { a: number; b: number };
}

/** Drawn over it: the years (what stands on them moves with the hand), what the pointer is on, and what is in the hand. */
export function paintLive(ctx: CanvasRenderingContext2D, v: HistoryView, l: LiveView): void {
  const { w, h, geo } = v, row = v.events.laid.rows[0];
  ctx.clearRect(0, 0, w, h);
  // (The date under the pointer, or of what is being moved, is said beside its line.)
  const says = v.moving ?? l.pointer, spot = says && beside(says.says, v.moving ? xOf(v, v.moving.at) : l.pointer!.x, w, l.plate);
  from(ctx, geo.periods, () => {
    paintYears(ctx, w, RULER, v.start, v.end, spot ? [l.plate, spot] : [l.plate]);
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(0, RULER - 1, w, 1);
    if (spot) paintPlate(ctx, says!.says, spot.a, 2, w, WORDS);
  });
  if (l.pointer) { ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(Math.round(l.pointer.x), geo.under, 1, h - geo.under); }
  if (v.moving) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(Math.round(xOf(v, v.moving.at)), geo.under, 1, h - geo.under); }
  from(ctx, geo.lane, () => paintHeld(ctx, v.events, v.moving && { events: v.moving.events }, l.event && row ? { id: l.event, ch: row.id } : null, true));
  if (geo.rows < h) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, geo.rows, w, h - geo.rows); ctx.clip();
    for (const r of v.rows) {
      if (l.sign?.row === r.id && !v.moving) { const s = l.sign.sign, y = signTop(r, s.up); paintSign(ctx, s.x, y, s.net > 0, { lit: true }); ctx.strokeStyle = RING; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(s.x, y, 10, 0, Math.PI * 2); ctx.stroke(); }
      if (v.moving) for (const s of r.signs) if (carried(v, s)) paintSign(ctx, s.x + (v.moving.by / (v.end - v.start)) * w, signTop(r, s.up), s.net > 0, { ring: true });
    }
    ctx.restore();
  }
}
/** Where a date is said on the years: beside its line, and beside the plate of the date viewed. */
function beside(says: string, x: number, w: number, plate: LiveView['plate']): { a: number; b: number } {
  const tw = nameWidth(says) + 8, clear = (a: number) => a >= 0 && a + tw <= w && !(a < plate.b + 4 && a + tw > plate.a - 4), near = [plate.a - tw - 4, plate.b + 4];
  const a = [x + 6, x - tw - 6, ...(x < (plate.a + plate.b) / 2 ? near : near.reverse())].find(clear) ?? (x + 6 + tw > w ? x - tw - 6 : x + 6);
  return { a, b: a + tw };
}
