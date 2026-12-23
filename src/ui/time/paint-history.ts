// History's timeline drawn (D656, D677), on two canvases: what stands still (the years, the chapters, the events, the countries'
// land), drawn again only when something of it changes, and over it what moves with the date and the pointer.
import type { LandChange } from '../../domain/land-ledger.ts';
import { inkOn } from '../ink.ts';
import { fitName, nameWidth } from '../label-width.ts';
import { BAR, LANE } from '../timeline-layout.ts';
import { uiFont } from '../ui-font.ts';
import { paintRuler, RULER, RULER_GROUND } from './axis.ts';
import { paintBand, paintSign, type LandSign } from './bands.ts';
import type { ChapterStrip } from './chapter-bars.ts';
import type { LaidMark } from './lanes.ts';
import { CHOSEN, MUTED, paintBlock, paintEvent, paintPlate, type EventLook } from './paint.ts';
import { CHAPTER, ROW, THIN, type Shape } from './shape.ts';

/** An event of it: from when to when (in years; `long`: it has an end of its own). */
export interface Ev { id: string; name: string; type: string; off: boolean; ys: number; ye: number; long: boolean }
/** A country's row in view: its top, its band, its signs, where it ends for good. */
export interface RowView { id: string; y: number; colour: string; chosen: boolean; band: Array<[number, number]>; signs: LandSign[]; end: number | null }
/** Events and changes on their way to another date: where each event would be, by how many years the changes move, and what that date is. */
export interface Moving { events: Map<string, { ys: number; ye: number }>; carries: (c: LandChange) => boolean; by: number; at: number; says: string }

export interface HistoryView {
  w: number; h: number; start: number; end: number; geo: Shape;
  strip: ChapterStrip; chapterLook: (id: string) => { chosen: boolean; hidden: boolean }; chapterSays: (id: string) => string;
  events: Map<string, Ev>; laid: LaidMark[];
  /** From where the lanes were laid out to where they are seen (pixels). */
  shift: number;
  look: (e: Ev) => EventLook;
  rows: RowView[];
  /** Whether a sign's event is chosen. */
  ringed: (s: LandSign) => boolean;
  /** Where the timeline viewed splits off from another. */
  split: { y: number; name: string; colour: string } | null;
  moving: Moving | null;
}
export const xOf = (v: Pick<HistoryView, 'w' | 'start' | 'end'>, y: number): number => ((y - v.start) / (v.end - v.start)) * v.w;
export const eventTop = (geo: Shape, lane: number): number => geo.lane + lane * LANE + (LANE - BAR) / 2;
export const signTop = (r: RowView, up: number): number => Math.max(r.y + 7, Math.min(r.y + ROW - 8, r.y + ROW - 3 - up));
/** The years an event takes on it, in pixels: a sign on its day, or a bar. */
export const sidesOf = (v: Pick<HistoryView, 'w' | 'start' | 'end'>, e: { ys: number; ye: number }, long: boolean): [number, number] => { const x = xOf(v, e.ys); return long ? [x, Math.max(x + 8, xOf(v, e.ye))] : [x - 6, x + 6]; };

export function paintStill(ctx: CanvasRenderingContext2D, v: HistoryView): void {
  const { w, h, geo } = v;
  // (The ground is the box's own colour: the periods' lie between.)
  ctx.clearRect(0, 0, w, h);
  paintRuler(ctx, w, h, v.start, v.end);
  // The dates of what is chosen: a faint stretch through all of it.
  ctx.fillStyle = 'rgba(255,209,102,0.09)';
  for (const e of v.events.values()) if (v.look(e).chosen) { const [a, b] = sidesOf(v, e, e.long); if (e.long && b > 0 && a < w) ctx.fillRect(a, RULER, Math.max(2, b - a), h - RULER); }
  chapters(ctx, v);
  for (const m of v.laid) {
    const x0 = m.x0 + v.shift, x1 = m.x1 + v.shift, y = eventTop(geo, m.lane);
    if (x0 > w + 20 || x1 < -2) continue;
    if (m.ids.length > 1) { paintBlock(ctx, x0, x1, y, m.ids.length, m.ids.some((id) => v.look(v.events.get(id)!).chosen)); continue; }
    const e = v.events.get(m.ids[0])!;
    if (!v.moving?.events.has(e.id)) paintEvent(ctx, m, x0, x1, y, !e.long, e.name, v.look(e), w);
  }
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
  }
  if (geo.head < h) { ctx.fillStyle = '#3a3a3a'; ctx.fillRect(0, geo.head, w, 1); }
  if (v.split) {
    const x = Math.round(xOf(v, v.split.y));
    if (x >= -1 && x <= w + 1) {
      ctx.save(); ctx.strokeStyle = v.split.colour; ctx.lineWidth = 2; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(x, RULER); ctx.lineTo(x, h); ctx.stroke(); ctx.restore();
      paintPlate(ctx, `from here: ${v.split.name}`, x + 4, geo.foot - BAR - 4, w);
    }
  }
}
const carried = (v: HistoryView, s: LandSign): boolean => !!v.moving && s.marks.some((m) => v.moving!.carries(m.change));

function chapters(ctx: CanvasRenderingContext2D, v: HistoryView): void {
  const { w, geo } = v;
  ctx.save();
  for (const b of v.strip.bars) {
    const x0 = Math.max(-20, xOf(v, b.from)), x1 = Math.min(w + 20, Math.max(xOf(v, b.to), xOf(v, b.from) + 4)), { chosen, hidden } = v.chapterLook(b.id);
    if (x1 <= 0 || x0 >= w) continue;
    ctx.globalAlpha = hidden ? 0.35 : 1;
    ctx.fillStyle = b.color;
    if (b.thin) { ctx.fillRect(x0, geo.thin + b.lane * THIN, x1 - x0, THIN - 1); if (chosen) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x0, geo.thin + b.lane * THIN + THIN - 1, x1 - x0, 1); } continue; }
    const y = geo.chapters + b.lane * CHAPTER + 1, from = Math.max(x0, 0) + 6, room = Math.min(x1, w) - from - 6;
    ctx.beginPath(); ctx.roundRect(x0, y, x1 - x0, BAR + 1, 3); ctx.fill();
    if (chosen) { ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffff'; ctx.stroke(); }
    ctx.font = uiFont(); ctx.textBaseline = 'middle'; ctx.fillStyle = inkOn(b.color);
    const name = fitName(b.name, room), all = `${b.name} · ${v.chapterSays(b.id)}`;
    if (name) ctx.fillText(nameWidth(all) <= room ? all : name, from, y + BAR / 2 + 1.5);
  }
  ctx.restore();
}

export interface LiveView {
  /** The date viewed, and the one compared with it (null: none), in years. */
  now: number; compared: number | null; says: string;
  /** Where the pointer is on the time (null: elsewhere) and what date that is; on something of its own there is no line. */
  pointer: { x: number; says: string } | null;
  /** What the pointer is on: a sign of a row, or an event. */
  sign: { row: string; sign: LandSign } | null; event: string | null;
}

/** Drawn over it. Gives where the plate of a date out of view is, to be clicked. */
export function paintLive(ctx: CanvasRenderingContext2D, v: HistoryView, l: LiveView): { x0: number; x1: number } | null {
  const { w, h, geo } = v;
  ctx.clearRect(0, 0, w, h);
  if (l.event && !v.moving) {
    const m = v.laid.find((x) => x.ids.length === 1 && x.ids[0] === l.event), e = v.events.get(l.event);
    if (m && e) { const y = eventTop(geo, m.lane), x0 = m.x0 + v.shift, x1 = m.x1 + v.shift; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); if (e.long) ctx.roundRect(Math.max(-9, x0 - 2), y - 2, Math.min(w + 9, x1 + 2) - Math.max(-9, x0 - 2), BAR + 4, 3); else ctx.arc((x0 + x1) / 2, y + BAR / 2, 10, 0, Math.PI * 2); ctx.stroke(); }
  }
  if (geo.rows < h) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, geo.rows, w, h - geo.rows); ctx.clip();
    for (const r of v.rows) {
      if (l.sign?.row === r.id && !v.moving) { const s = l.sign.sign, y = signTop(r, s.up); paintSign(ctx, s.x, y, s.net > 0, { lit: true }); ctx.strokeStyle = CHOSEN; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, y, 10, 0, Math.PI * 2); ctx.stroke(); }
      if (v.moving) for (const s of r.signs) if (carried(v, s)) paintSign(ctx, s.x + (v.moving.by / (v.end - v.start)) * w, signTop(r, s.up), s.net > 0, { ring: true });
    }
    ctx.restore();
  }
  if (l.compared !== null) line(ctx, xOf(v, l.compared), h, CHOSEN, [4, 3]);
  if (l.pointer) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(Math.round(l.pointer.x), RULER, 1, h - RULER); }
  // The date viewed: a line through all of it, with its handle on the years.
  const x = xOf(v, l.now);
  let out: { x0: number; x1: number } | null = null;
  if (x >= -1 && x <= w + 1) {
    line(ctx, x, h, '#ff5d6c');
    ctx.fillStyle = '#ff5d6c'; ctx.beginPath(); ctx.moveTo(x - 6, 0); ctx.lineTo(x + 6, 0); ctx.lineTo(x, 9); ctx.closePath(); ctx.fill();
  } else {
    // (Out of view: at that end, which way and when; a click brings it in.)
    const left = x < 0, tw = nameWidth(l.says) + 26, x0 = left ? 2 : w - tw - 2, y = 2, d = left ? 1 : -1, tip = left ? x0 + 5 : x0 + tw - 5;
    ctx.fillStyle = 'rgb(48,28,30)'; ctx.beginPath(); ctx.roundRect(x0, y, tw, 18, 3); ctx.fill();
    ctx.fillStyle = '#ff5d6c'; ctx.beginPath(); ctx.moveTo(tip, y + 9); ctx.lineTo(tip + d * 7, y + 4); ctx.lineTo(tip + d * 7, y + 14); ctx.closePath(); ctx.fill();
    ctx.font = uiFont(); ctx.textBaseline = 'middle'; ctx.fillText(l.says, left ? x0 + 18 : x0 + 8, y + 10);
    out = { x0, x1: x0 + tw };
  }
  if (v.moving) {
    for (const [id, at] of v.moving.events) {
      const e = v.events.get(id), m = v.laid.find((q) => q.ids.includes(id));
      if (!e || !m) continue;
      const [x0, x1] = sidesOf(v, at, e.long);
      const y = eventTop(geo, m.lane);
      paintEvent(ctx, { inside: false, room: 0 }, x0, x1, y, !e.long, e.name, { ...v.look(e), chosen: true }, w);
      if (v.moving.events.size < 6) paintPlate(ctx, e.name, x1 + 4, y - 1, w);
    }
    const at = xOf(v, v.moving.at);
    line(ctx, at, h, CHOSEN, [3, 3], 1);
    dateOnRuler(ctx, v.moving.says, at, w, CHOSEN);
  } else if (l.pointer) dateOnRuler(ctx, l.pointer.says, l.pointer.x, w);
  return out;
}
/** The date at a line, written on the years beside it: what it covers of a year's name fades out, so that no part of one is read with it. */
function dateOnRuler(ctx: CanvasRenderingContext2D, says: string, x: number, w: number, colour?: string): void {
  const tw = nameWidth(says) + 8, left = x + 6 + tw > w, at = left ? x - tw - 6 : x + 6, a = at - (left ? 40 : 2), b = at + tw + (left ? 2 : 40), g = ctx.createLinearGradient(a, 0, b, 0), clear = `${RULER_GROUND}00`;
  g.addColorStop(0, left ? clear : RULER_GROUND); g.addColorStop(left ? 0.3 : 0.7, RULER_GROUND); g.addColorStop(1, left ? RULER_GROUND : clear);
  ctx.fillStyle = g; ctx.fillRect(a, 1, b - a, RULER - 7);
  paintPlate(ctx, says, at, 3, w, colour);
}
function line(ctx: CanvasRenderingContext2D, x: number, h: number, colour: string, dash: number[] = [], wide = 2): void {
  if (x < -2) return;
  ctx.save(); ctx.strokeStyle = colour; ctx.lineWidth = wide; ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); ctx.restore();
}
