// The Timeline page's rows drawn (D659, D685). Three layers, so that each is drawn only when it changes: the ground
// (the lines of the years, the rows, what a stretch of time is washed with), over it the line of the date, which is no
// picture but an element of the page; then every chapter's line with its events' marks, their names and counts. The cards are
// elements of the page too, over this. What is under the hand is drawn over all of it (`paintHeld`).
import { calendarNow } from '../calendar-now.ts';
import { nameWidth } from '../label-width.ts';
import { chooseUnit, RULER_GROUND, ticks } from '../time/axis.ts';
import { GROUND, MUTED, paintPlate, RECORDED, WORDS } from '../time/paint.ts';
import { uiFont } from '../ui-font.ts';
import { TO_NAME } from './list.ts';
import { beginsAt, CARDS, cardY, countSays, fits, laneY, xOf, type CardSize, type Row, type Rows, type Scale } from './rows.ts';
import { ALSO, ALSO_MOST, STAR, type Chapter, type Item } from './story.ts';

/** How one event is to look. */
export interface ItemLook {
  /** Something is drawn in it, or nothing is to be: its mark is filled. */
  drawn: boolean;
  chosen?: boolean; recorded?: boolean; problem?: boolean;
  /** Others are looked for. */
  faded?: boolean;
  /** It is in the hand: drawn there, not here. */
  held?: boolean;
}
export interface RowsView {
  /** The size of the rows' room, and the years in it. */
  w: number; h: number; start: number; end: number;
  /** Where things are laid, and from there to the view: `x − shift`, `y − scroll`. */
  scale: Scale; shift: number; scroll: number;
  laid: Rows; chapters: ReadonlyMap<string, Chapter>; items: ReadonlyMap<string, Item>;
  look: (x: Item) => ItemLook;
  /** The colour of an event in a chapter's row. */
  colour: (ch: Chapter, x: Item) => string;
  /** The colours of the other chapters an event is in. */
  also: (ch: Chapter, x: Item) => string[];
  /** The chapter chosen. */
  chapter: string | null;
  /** (D688) The List: a row for each event, whose words stand beside; and the heading that stays at the top, and how high there. */
  list?: boolean; top?: { row: Row; y: number } | null;
  /** (D689) Lines lit as those of events chosen are: of those with no date yet. */
  lit?: ReadonlySet<string>;
  /** Where other timelines split off. */
  splits: ReadonlyArray<{ y: number; name: string; colour: string }>;
  /** The dates of the events chosen (D503): a faint band down every row. */
  bands: ReadonlyArray<{ a: number; b: number }>;
}

const STAR_COLOUR = '#ffd166', PILL = '#303030', PILL_WORDS = '#bdbdbd', LINES = 'rgba(255,255,255,0.07)', STEM = 'rgba(255,255,255,0.16)', STRONG = '#f4f4f4';
/** (Pixels.) A mark; how thick the line of an event that lasts is, and of a long one; how far out of the view things are still drawn. */
export const MARK = 4, MARK_KEY = 5;
const LASTS = 5, LONG = 3, OUT = 20;
/** (D692) A line most of whose events stand nearer to the next than this has small marks: they would run together into a chain. (One size for a whole line: marks of two sizes on it were restless.) */
const CROWD = 3, MARK_SMALL = 2.5;
const apart = new WeakMap<readonly Item[], number>();
/** The time between two events of a line that follow each other: the middle one of all (years; few events: never crowded). */
function between(events: readonly Item[]): number {
  let m = apart.get(events);
  if (m === undefined) apart.set(events, (m = events.length < 12 ? Infinity : events.slice(1).map((e, i) => e.ys - events[i].ys).sort((p, q) => p - q)[(events.length - 1) >> 1]));
  return m;
}

/** The rows in sight. */
export const inSight = (v: Pick<RowsView, 'laid' | 'scroll' | 'h'>): Row[] => v.laid.rows.filter((r) => r.y + r.h > v.scroll && r.y < v.scroll + v.h);

/** A star of five points, as wide as a letter. */
function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r = 5.5): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r; ctx.lineTo(cx + Math.cos(a) * q, cy + 0.5 + Math.sin(a) * q); }
  ctx.closePath(); ctx.fillStyle = STAR_COLOUR; ctx.fill();
}

/** The ground: the lines of the years, the rows, the chapter chosen, where other timelines split off. */
export function paintGround(ctx: CanvasRenderingContext2D, v: RowsView, /** As high as the room, which the rows may not fill. */ h = v.h): void {
  const { w, start, end } = v, k = w / (end - start), x = (y: number) => (y - start) * k;
  ctx.fillStyle = GROUND; ctx.fillRect(0, 0, w, h);
  const rows = inSight(v), top = v.top ? v.top.y + v.top.row.h : 0;
  /** (The List's lines go under the heading that stays.) */
  const below = (draw: () => void) => { if (!top) { draw(); return; } ctx.save(); ctx.beginPath(); ctx.rect(0, top, w, h); ctx.clip(); draw(); ctx.restore(); };
  const tint = (r: Row, y: number) => {
    const x = v.list && r.look === 'one' ? v.chapters.get(r.id)?.events[0] : undefined;
    if (r.id === v.chapter || v.lit?.has(r.id) || (x && v.look(x).chosen)) { ctx.fillStyle = v.list ? 'rgba(76,138,220,0.24)' : 'rgba(76,138,220,0.10)'; ctx.fillRect(0, y, w, r.h); } else if (v.list && r.look === 'shut') { ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(0, y, w, r.h); }
  };
  below(() => { for (const r of rows) tint(r, r.y - v.scroll); });
  if (v.top) tint(v.top.row, v.top.y);
  yearLines(ctx, w, 0, h, start, end);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (const b of v.bands) { const a = Math.max(-2, x(b.a)), z = Math.min(w + 2, x(b.b)); if (z > -2 && a < w + 2) ctx.fillRect(Math.round(a), 0, Math.max(1, Math.round(z - a)), h); }
  below(() => { ctx.fillStyle = LINES; for (const r of rows) ctx.fillRect(0, Math.round(r.y + r.h - v.scroll) - 1, w, 1); });
  if (v.top) { ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(0, Math.round(top) - 1, w, 1); }
  for (const s of v.splits) {
    const sx = x(s.y);
    if (sx < -OUT || sx > w) continue;
    ctx.save(); ctx.strokeStyle = s.colour; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(sx + 0.5, 0); ctx.lineTo(sx + 0.5, h); ctx.stroke(); ctx.restore();
  }
}
/** The lines of the years, from `top` down to `foot`: the round ones brighter. */
export function yearLines(ctx: CanvasRenderingContext2D, w: number, top: number, foot: number, start: number, end: number): void {
  const k = w / (end - start), u = chooseUnit(1 / k);
  for (const t of ticks(start, end, u, calendarNow())) { ctx.fillStyle = `rgba(255,255,255,${major(u, t) ? 0.07 : 0.035})`; ctx.fillRect(Math.round((t.t - start) * k), top, 1, foot - top); }
}
/** Whether a tick is one of the round ones: every fifth year mark, the first of a year, the first of a month. */
const major = (u: ReturnType<typeof chooseUnit>, t: { t: number; label: string }): boolean => (u.kind === 'year' ? Math.round(t.t / u.step) % 5 === 0 : u.kind === 'month' ? /^\W*\d/.test(t.label) : u.kind === 'day' ? /^1 /.test(t.label) : /^0?0:00/.test(t.label));

/** The ruler of the page: the years' names beside their marks, the round ones brighter, and small marks between them. (`plates`: from where to where a date stands on it: a name it would cut is left out whole, D692.) */
export function paintYears(ctx: CanvasRenderingContext2D, w: number, h: number, start: number, end: number, plates: ReadonlyArray<{ a: number; b: number }> = []): void {
  const k = w / (end - start), x = (y: number) => (y - start) * k, u = chooseUnit(1 / k), list = ticks(start - (end - start) * 0.1, end, u, calendarNow());
  ctx.fillStyle = RULER_GROUND; ctx.fillRect(0, 0, w, h);
  ctx.font = uiFont(); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const widest = list.reduce((m, t) => Math.max(m, nameWidth(t.label)), 0), step = list.length > 1 ? (list[list.length - 1].t - list[0].t) / (list.length - 1) || 1 : 1, gap = step * k;
  // (Long names, of deep time or of a calendar's own eras: every second, fourth… mark keeps its name, counted from the year 0, D505.)
  let every = 1;
  while (every < 64 && gap * every < widest + 14) every *= 2;
  const lead = Number(String(u.step)[0]), parts = (u.kind === 'year' ? (u.step === 1 ? [12, 4, 2] : lead === 2 ? [4, 2] : lead === 5 ? [5] : [10, 5, 2]) : u.kind === 'month' ? (u.step > 1 ? [u.step] : [4, 2]) : u.kind === 'day' ? (u.step > 1 ? [u.step] : [4, 2]) : u.kind === 'hour' ? [6, 4, 2] : [10, 5, 2]).find((n) => gap / n >= 6) ?? 1;
  list.forEach((t, i) => {
    const tx = Math.round(x(t.t)), named = every === 1 || Math.round(t.t / step) % every === 0, big = major(u, t);
    ctx.fillStyle = named ? '#6a6a6a' : '#4c4c4c'; ctx.fillRect(tx, h - (named ? 8 : 5), 1, named ? 8 : 5);
    if (named && !plates.some((p) => tx < p.b && tx + 8 + nameWidth(t.label) > p.a)) { ctx.fillStyle = big ? '#d2d2d2' : '#969696'; ctx.fillText(t.label, tx + 4, h / 2 - 2); }
    const next = list[i + 1]?.t ?? t.t + step;
    ctx.fillStyle = '#424242';
    for (let n = 1; n < parts; n++) ctx.fillRect(Math.round(x(t.t + ((next - t.t) * n) / parts)), h - 4, 1, 4);
  });
}

/** One event's mark on a chapter's line. */
function mark(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, colour: string, look: ItemLook, key: boolean, w: number, crowded = false): void {
  const lasts = x1 > x0, long = x1 - x0 > w / 4;
  if (lasts) {
    ctx.strokeStyle = colour; ctx.lineCap = 'round'; ctx.lineWidth = long ? LONG : LASTS;
    const was = ctx.globalAlpha; if (long) ctx.globalAlpha = was * 0.6;
    ctx.beginPath(); ctx.moveTo(Math.max(x0, -OUT), y); ctx.lineTo(Math.min(Math.max(x1, x0 + 2), w + OUT), y); ctx.stroke();
    ctx.globalAlpha = was;
  }
  if (x0 < -OUT || x0 > w + OUT) return;
  const little = crowded && !key && !look.chosen && !look.recorded, r = key ? MARK_KEY : little ? MARK_SMALL : MARK;
  ctx.beginPath(); ctx.arc(x0, y, look.drawn ? r : r - 0.5, 0, Math.PI * 2);
  if (look.drawn) { ctx.fillStyle = colour; ctx.fill(); ctx.strokeStyle = GROUND; ctx.lineWidth = little ? 0.75 : 1.5; ctx.stroke(); } else { ctx.fillStyle = GROUND; ctx.fill(); ctx.strokeStyle = colour; ctx.lineWidth = little ? 1.2 : 1.6; ctx.stroke(); }
  if (look.recorded || look.chosen) { ctx.beginPath(); ctx.arc(x0, y, r + 4, 0, Math.PI * 2); ctx.strokeStyle = look.recorded ? RECORDED : '#ffffff'; ctx.lineWidth = look.recorded ? 2 : 1.6; ctx.stroke(); }
  if (look.problem) problem(ctx, x0, y);
}
function problem(ctx: CanvasRenderingContext2D, x0: number, y: number): void { ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(x0 + 5, y - 5, 4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = GROUND; ctx.fillRect(x0 + 4.25, y - 8, 1.5, 3.5); ctx.fillRect(x0 + 4.25, y - 3.5, 1.5, 1.5); }

/** An event on its own line of the List: its bar, filled once something is drawn in it. At once, or too short to be seen as a bar: its mark. */
const BAR_FROM = 8, barBox = (ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, r: number, w: number): void => { const a = Math.max(x0, -OUT), b = Math.min(x1, w + OUT); ctx.beginPath(); ctx.roundRect(a, y - r, Math.max(0, b - a), 2 * r, r); };
function bar(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, colour: string, look: ItemLook, key: boolean, w: number): void {
  if (x1 - x0 < BAR_FROM) { mark(ctx, x0, x0, y, colour, look, key, w); return; }
  if (x1 < -OUT || x0 > w + OUT) return;
  const r = key ? 5 : 4;
  if (look.drawn) { barBox(ctx, x0, x1, y, r, w); ctx.fillStyle = colour; ctx.fill(); } else { barBox(ctx, x0 + 0.8, x1 - 0.8, y, r - 0.8, w); ctx.fillStyle = GROUND; ctx.fill(); ctx.strokeStyle = colour; ctx.lineWidth = 1.6; ctx.stroke(); }
  if (look.recorded || look.chosen) { barBox(ctx, x0 - 3, x1 + 3, y, r + 3, w); ctx.strokeStyle = look.recorded ? RECORDED : '#ffffff'; ctx.lineWidth = look.recorded ? 2 : 1.6; ctx.stroke(); }
  if (look.problem) problem(ctx, Math.max(x0, 0), y);
}

/** A name in a lane: its small mark at `x`, and its words after it, or before it. */
function name(ctx: CanvasRenderingContext2D, x: Item, at: number, y: number, left: boolean, small: boolean, colour: string, look: ItemLook, also: string[], from: 'mark' | 'line' | 'edge'): void {
  const key = !!x.key, width = small ? x.small : x.w, size = small ? 12 : 13, text = x.name, begin = Math.round(left ? at - 7 - width : at + 7);
  if (look.chosen) { ctx.fillStyle = '#2f4a68'; ctx.beginPath(); ctx.roundRect(begin - 4, y - 9, width + 8, 18, 3); ctx.fill(); }
  if (from === 'mark') {
    ctx.beginPath(); ctx.arc(at, y, look.drawn ? 3 : 2.6, 0, Math.PI * 2);
    if (look.recorded) { ctx.fillStyle = RECORDED; ctx.fill(); } else if (look.drawn) { ctx.fillStyle = colour; ctx.fill(); } else { ctx.fillStyle = GROUND; ctx.fill(); ctx.strokeStyle = colour; ctx.lineWidth = 1.3; ctx.stroke(); }
  } else if (from === 'edge') { ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(at - 3, y); ctx.lineTo(at + 3, y - 4); ctx.lineTo(at + 3, y + 4); ctx.closePath(); ctx.fill(); }
  let tx = begin;
  if (key) { star(ctx, tx + 6, y); tx += STAR; }
  ctx.font = uiFont(size, key ? 600 : 400);
  if (!look.chosen) { ctx.strokeStyle = GROUND; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeText(text, tx, y + 0.5); }
  ctx.fillStyle = x.off ? MUTED : key || look.chosen ? STRONG : '#d0d0d0';
  ctx.fillText(text, tx, y + 0.5);
  if (also.length) {
    let dx = tx + nameWidth(text, size, key ? 600 : 400) + 4 + ALSO / 2;
    for (const c of also.slice(0, ALSO_MOST)) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(dx, y, 2, 0, Math.PI * 2); ctx.fill(); dx += ALSO; }
  }
}

/** The name beside an event's bar in the List, where its line has it already: small and quiet. */
function besideBar(ctx: CanvasRenderingContext2D, x: Item, at: number, y: number, chosen: boolean): void {
  ctx.font = uiFont(12, 400);
  ctx.fillStyle = chosen ? WORDS : MUTED;
  ctx.fillText(x.name, Math.round(at), y + 0.5);
}

/** Every chapter's line, its events' marks, names and counts. (`over`: over what is drawn there already.) */
export function paintRows(ctx: CanvasRenderingContext2D, v: RowsView, over = false): void {
  if (!over) ctx.clearRect(0, 0, v.w, v.h);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  if (v.top) { ctx.save(); ctx.beginPath(); ctx.rect(0, v.top.y + v.top.row.h, v.w, v.h); ctx.clip(); }
  paintEach(ctx, v, inSight(v), v.scroll);
  if (v.top) { ctx.restore(); paintEach(ctx, v, [v.top.row], v.top.row.y - v.top.y); }
}
function paintEach(ctx: CanvasRenderingContext2D, v: RowsView, rows: readonly Row[], scroll: number): void {
  const { w, scale, shift } = v, at = (y: number) => xOf(scale, y) - shift;
  for (const r of rows) {
    const ch = v.chapters.get(r.id), y0 = r.y - scroll, y = y0 + r.line;
    if (!ch || !ch.total) continue;
    // ---- its life, from its first event to its last
    const a = Math.max(at(ch.from), -OUT), b = Math.min(at(ch.to), w + OUT);
    if (b > -OUT && a < w + OUT && r.look !== 'empty' && !(v.list && r.look === 'one')) { ctx.globalAlpha = 0.4; ctx.strokeStyle = ch.colour; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(Math.max(b, a), y); ctx.stroke(); ctx.globalAlpha = 1; }
    if (r.look === 'away' || r.look === 'empty') continue;
    const looks = new Map<string, ItemLook>(), look = (x: Item) => { let l = looks.get(x.id); if (!l) looks.set(x.id, (l = v.look(x))); return l; };
    const small = r.look === 'tight' || r.look === 'one', top = (lane: number) => y0 + laneY(r, lane), draw = (id: string, sx: number, sy: number, left: boolean, from: 'mark' | 'line' | 'edge') => {
      const x = v.items.get(id);
      if (!x) return;
      const l = look(x);
      if (l.held) return;
      ctx.globalAlpha = l.faded ? 0.25 : 1;
      name(ctx, x, sx, sy, left, small, v.colour(ch, x), l, v.also(ch, x), from);
      ctx.globalAlpha = 1;
    };
    // ---- from the line down to the cards, and to the names under them
    if (r.cards) {
      ctx.fillStyle = STEM;
      const stem = (x: number, to: number) => { if (x > -OUT && x < w + OUT) ctx.fillRect(Math.round(x), y + 5, 1, to - y - 5); };
      const { h: tall } = CARDS[r.look as CardSize];
      for (const c of r.cards.cards) if (!r.gone?.has(c.id) && fits(r, cardY(r, c.row), tall) && !look(v.items.get(c.id)!).held) stem(c.x - shift, y0 + cardY(r, c.row));
      for (const n of r.names?.names ?? []) if (fits(r, laneY(r, n.lane), 8) && !look(v.items.get(n.id)!).held) stem(n.x - shift, y0 + laneY(r, n.lane) - 6);
    }
    // ---- the marks, those of the events that last under the others
    const seen = ch.events.filter((x) => !(x.ye < v.start - 1e-9 && at(x.ye) < -OUT) && at(x.ys) < w + OUT), lasting = seen.filter((x) => x.ye > x.ys), moments = seen.filter((x) => x.ye <= x.ys);
    const crowded = !v.list && between(ch.events) * scale.k < CROWD;
    for (const x of [...lasting, ...moments]) { const l = look(x); if (l.held) continue; ctx.globalAlpha = l.faded ? 0.25 : 1; (v.list && r.look === 'one' ? bar : mark)(ctx, at(x.ys), at(x.ye), y, v.colour(ch, x), l, !!x.key, w, crowded); }
    ctx.globalAlpha = 1;
    // ---- the names, and how many have none
    if (v.list) {
      for (const n of r.names?.names ?? []) { const x = v.items.get(n.id), l = x && look(x); if (!x || l!.held || n.b - shift <= 0 || n.a - shift >= w) continue; ctx.globalAlpha = l!.faded ? 0.25 : 1; besideBar(ctx, x, (n.left ? n.a : n.x + TO_NAME) - shift, y, !!l!.chosen); }
      ctx.globalAlpha = 1;
      continue;
    }
    if (r.look === 'one') { for (const n of r.names?.names ?? []) if (n.b - shift > 0 && n.a - shift < w) draw(n.id, n.x - shift, y, false, 'line'); continue; }
    const there = (id: string, lane: number) => !r.gone?.has(id) && fits(r, laneY(r, lane), 8);
    for (const n of r.names?.names ?? []) { const by = beginsAt(r, n) - n.a; if (n.b + by - shift > 0 && n.a - shift < w && there(n.id, n.lane)) draw(n.id, n.x + by - shift, top(n.lane), n.left, by > 3 ? 'edge' : 'mark'); }
    for (const p of r.pins) if (!p.card && there(p.id, p.lane)) draw(p.id, 8, top(p.lane), false, 'edge');
    ctx.font = uiFont(11, 600);
    for (const c of r.names?.counts ?? []) {
      if (c.b - shift < 0 || c.a - shift > w || !there(c.ids[0], c.lane)) continue;
      const cx = Math.round(c.a - shift), cy = Math.round(top(c.lane)), says = countSays(c.ids.length, c.plus), all = c.ids.every((id) => { const x = v.items.get(id); return !x || look(x).faded; }), on = c.ids.some((id) => { const x = v.items.get(id); return !!x && look(x).chosen; });
      ctx.globalAlpha = all ? 0.25 : 1;
      ctx.fillStyle = on ? '#2f4a68' : PILL; ctx.beginPath(); ctx.roundRect(cx, cy - 9, c.b - c.a, 18, 9); ctx.fill();
      ctx.fillStyle = PILL_WORDS; ctx.fillText(says, cx + (c.b - c.a - nameWidth(says, 11, 600)) / 2, cy + 0.5);
    }
    ctx.globalAlpha = 1;
  }
}

/** What is in the hand: events on their way to other dates or another chapter, and the box others are chosen with. */
export interface Held {
  /** The events moved, where they would be (years). */
  events?: ReadonlyMap<string, { ys: number; ye: number }>;
  /** Where (years), and the date said there (none: it is said by the hand). */
  at?: number; says?: string;
  /** The chapter they would come into. */
  into?: string | null;
  box?: { x0: number; y0: number; x1: number; y1: number };
}
export function paintHeld(ctx: CanvasRenderingContext2D, v: RowsView, held: Held | null, hover: { id: string; ch: string } | null, over = false): void {
  const { w, h, scale, shift } = v, at = (y: number) => xOf(scale, y) - shift;
  if (!over) ctx.clearRect(0, 0, w, h);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const rows = inSight(v);
  if (hover && !held) {
    const x = v.items.get(hover.id), r = rows.find((q) => q.id === hover.ch);
    // (In the List: its line lit as its words are, and its bar.)
    const under = v.top ? v.top.y + v.top.row.h : 0;
    if (r && v.list) { const y = Math.max(under, r.y - v.scroll); ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, y, w, Math.max(0, r.y - v.scroll + r.h - y)); }
    if (x && r && v.list && r.look === 'one' && at(x.ye) - at(x.ys) >= BAR_FROM) { const y = r.y - v.scroll + r.line; if (y - 8 > under && at(x.ye) > -OUT && at(x.ys) < w + OUT) { barBox(ctx, at(x.ys) - 3, at(x.ye) + 3, y, 7, w); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ctx.stroke(); } }
    else if (x && r && r.look !== 'away') { const hx = at(x.ys), y = r.y - v.scroll + r.line; if (hx > -OUT && hx < w + OUT && y - 8 > under) { ctx.beginPath(); ctx.arc(hx, y, (x.key ? MARK_KEY : MARK) + 4, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ctx.stroke(); } }
  }
  if (!held) return;
  // (In the List: the chapter's heading and every line of it.)
  if (held.into) { ctx.fillStyle = 'rgba(76,138,220,0.18)'; for (const r of rows) if (v.chapters.get(r.id)?.id === held.into) ctx.fillRect(0, r.y - v.scroll, w, r.h); }
  if (held.events) for (const r of rows) {
    const ch = v.chapters.get(r.id)!, y = r.y - v.scroll + r.line, y0 = r.y - v.scroll;
    if (!ch) continue;
    for (const x of ch.events) {
      const to = held.events.get(x.id);
      if (!to || r.look === 'away') continue;
      const l = { ...v.look(x), held: false }, x0 = at(to.ys), small = r.look === 'tight' || r.look === 'one', put = r.names?.names.find((n) => n.id === x.id);
      (v.list && r.look === 'one' ? bar : mark)(ctx, x0, at(to.ye), y, v.colour(ch, x), l, !!x.key, w);
      if (v.list) { if (put) besideBar(ctx, x, put.left ? x0 - (put.x - put.a) : at(to.ye) + TO_NAME, y, true); continue; }
      // (Its card is moved by the page.)
      if (put || !r.cards?.cards.some((c) => c.id === x.id)) name(ctx, x, put && r.look === 'one' ? Math.max(x0, at(to.ye)) : x0, put ? y0 + laneY(r, put.lane) : r.look === 'one' || r.look === 'shut' ? y : y0 + laneY(r, 0), !!put?.left, small, v.colour(ch, x), l, [], put && r.look === 'one' ? 'line' : 'mark');
      else { ctx.fillStyle = STEM; const c = r.cards!.cards.find((q) => q.id === x.id)!; ctx.fillRect(Math.round(x0), y + 5, 1, y0 + cardY(r, c.row) - y - 5); }
    }
  }
  if (held.at !== undefined) {
    const x = at(held.at);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(Math.round(x), 0, 1, h);
    if (held.says) paintPlate(ctx, held.says, x + 4, 2, w, WORDS);
  }
  if (held.box) {
    const { x0, y0, x1, y1 } = held.box, a = Math.min(x0, x1), b = Math.min(y0, y1), bw = Math.abs(x1 - x0), bh = Math.abs(y1 - y0);
    ctx.fillStyle = 'rgba(76,138,220,0.15)'; ctx.fillRect(a, b, bw, bh); ctx.strokeStyle = '#5ea3f0'; ctx.lineWidth = 1; ctx.strokeRect(a + 0.5, b + 0.5, bw, bh);
  }
}

/** The whole story in one line: every event a small mark in its chapter's colour, over them how much land changed hands. */
export interface WholeView {
  w: number; h: number; from: number; to: number;
  marks: ReadonlyArray<{ y: number; colour: string }>;
  /** Land changed (years, how much of the most). */
  land: ReadonlyArray<{ y: number; share: number }>;
  /** The user's periods, each a thin line at the top: from when to when, in which line (0 to 2). */
  periods: ReadonlyArray<{ from: number; to: number; colour: string; line: number }>;
}
/** (Pixels.) The room at both ends, for the first and the last year. */
export const ENDS = 52;
export function paintWhole(ctx: CanvasRenderingContext2D, v: WholeView): void {
  const { w, h } = v, x = (y: number) => ENDS + ((y - v.from) / (v.to - v.from || 1)) * (w - 2 * ENDS), lines = v.periods.reduce((n, p) => Math.max(n, p.line + 1), 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#6b6b6b';
  for (const l of v.land) { const t = 2 + (h - 11 - lines * 3) * l.share ** 0.6; ctx.fillRect(x(l.y) - 1, h - 5 - t, 2, t); }
  ctx.globalAlpha = 0.9;
  for (const m of v.marks) { ctx.fillStyle = m.colour; ctx.fillRect(Math.round(x(m.y)), h - 5, 1, 4); }
  ctx.globalAlpha = 1;
  for (const p of v.periods) { const a = Math.max(0, x(p.from)), b = Math.min(w, x(p.to)); if (b > a - 1) { ctx.fillStyle = p.colour; ctx.fillRect(Math.round(a), 5 + p.line * 3, Math.max(2, Math.round(b - a)), 2); } }
}
