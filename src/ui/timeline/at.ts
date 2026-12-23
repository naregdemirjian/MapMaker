// What is at a place of the Timeline page's rows (D685): worked out from where everything was laid, so that one hand holds
// marks, names, cards and counts alike, whatever they are drawn with.
import { inSight, MARK, MARK_KEY, type RowsView } from './paint-rows.ts';
import { beginsAt, CARDS, cardY, laneY, xOf, type CardSize, type Row } from './rows.ts';

/** An event: its mark, its name or its card; `side`: an end of it that can be pulled, or where a moment gets a length. */
export interface OnEvent { on: 'event'; id: string; row: Row; part: 'mark' | 'name' | 'card'; side: 'start' | 'end' | 'length' | null }
export interface OnCount { on: 'count'; ids: string[]; row: Row }
/** An empty place of a chapter's row, or under the last. */
export interface OnNothing { on: 'nothing'; row: Row | null }
export type On = OnEvent | OnCount | OnNothing;

/** (Pixels.) How near an end is taken; how long an event must be drawn for its ends to be told from it; the handle after a moment. */
const END = 5, LONG = 18, HANDLE = 9;

export function whatAt(v: RowsView, x: number, y: number, chosen: (id: string) => boolean): On {
  // (The heading that stays over the List's lines.)
  if (v.top && y < v.top.y + v.top.row.h) return { on: 'nothing', row: v.top.row };
  const row = inSight(v).find((r) => y >= r.y - v.scroll && y < r.y - v.scroll + r.h) ?? null;
  if (!row || row.look === 'away' || row.look === 'empty') return { on: 'nothing', row };
  const ch = v.chapters.get(row.id), top = row.y - v.scroll, at = (year: number) => xOf(v.scale, year) - v.shift;
  if (!ch) return { on: 'nothing', row };
  const event = (id: string, part: OnEvent['part'], side: OnEvent['side'] = null): OnEvent => ({ on: 'event', id, row, part, side });
  // ---- a card, those begun before the years in view with them
  if (row.cards) {
    const size = CARDS[row.look as CardSize], over = (a: number, r: number) => x >= a && x < a + size.w && y >= top + cardY(row, r) && y < top + cardY(row, r) + size.h;
    for (const p of row.pins) if (p.card && over(12, p.lane)) return event(p.id, 'card');
    for (const c of row.cards.cards) if (!row.gone?.has(c.id) && over(beginsAt(row, c) - v.shift, c.row)) return event(c.id, 'card');
  }
  // ---- a mark on the line: the ends of an event that lasts, the nearest moment, else the shortest event over the place
  if (Math.abs(y - top - row.line) <= 8) {
    let best: { id: string; d: number } | null = null, end: { id: string; d: number } | null = null, over: { id: string; long: number } | null = null;
    for (const e of ch.events) {
      const x0 = at(e.ys);
      if (x0 > x + 12) break;
      const x1 = at(e.ye), d = Math.abs(x0 - x), lasts = x1 - x0 >= LONG;
      if (lasts && Math.abs(x1 - x) <= END && x <= x1 + 3) { if (chosen(e.id)) return event(e.id, 'mark', 'end'); if (!end || Math.abs(x1 - x) < end.d) end = { id: e.id, d: Math.abs(x1 - x) }; }
      if (chosen(e.id) && e.ye === e.ys && x > x0 + MARK && x <= x0 + MARK + HANDLE) return event(e.id, 'mark', 'length');
      if (d <= (e.key ? MARK_KEY : MARK) + 4 && (!best || d <= best.d)) best = { id: e.id, d };
      if (x1 > x0 && x >= x0 && x <= x1 && (!over || x1 - x0 < over.long)) over = { id: e.id, long: x1 - x0 };
    }
    // (Of an end and a mark side by side, the nearer.)
    if (end && (!best || end.d < best.d)) return event(end.id, 'mark', 'end');
    if (best) { const e = v.items.get(best.id)!; return event(best.id, 'mark', chosen(best.id) && at(e.ye) - at(e.ys) >= LONG && best.d <= END ? 'start' : null); }
    if (over && (v.list || row.look !== 'one')) return event(over.id, 'mark');
  }
  // ---- a name, or a count
  const half = row.look === 'one' ? row.h / 2 : row.step / 2, lane = (n: number) => Math.abs(y - top - laneY(row, n)) <= half;
  for (const n of row.names?.names ?? []) { const a = beginsAt(row, n) - v.shift; if (!row.gone?.has(n.id) && x >= a - 2 && x <= a + n.b - n.a + 3 && lane(n.lane)) return event(n.id, 'name'); }
  for (const p of row.pins) if (!p.card && x >= 0 && x <= p.w + 12 && lane(p.lane)) return event(p.id, 'name');
  for (const c of row.names?.counts ?? []) if (!row.gone?.has(c.ids[0]) && x >= c.a - v.shift - 1 && x <= c.b - v.shift + 1 && lane(c.lane)) return { on: 'count', ids: c.ids, row };
  return { on: 'nothing', row };
}

/** The events that a box over the rows touches, by their marks, names and cards. */
export function eventsIn(v: RowsView, x0: number, y0: number, x1: number, y1: number): string[] {
  const xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Math.min(y0, y1), yb = Math.max(y0, y1), found = new Set<string>(), meets = (a: number, b: number, c: number, d: number) => a <= xb && b >= xa && c <= yb && d >= ya;
  for (const r of inSight(v)) {
    const ch = v.chapters.get(r.id), top = r.y - v.scroll, at = (year: number) => xOf(v.scale, year) - v.shift;
    if (!ch || r.look === 'away' || r.look === 'empty' || top > yb || top + r.h < ya) continue;
    for (const e of ch.events) if (meets(at(e.ys) - MARK, at(e.ye) + MARK, top + r.line - MARK, top + r.line + MARK)) found.add(e.id);
    if (r.cards) { const size = CARDS[r.look as CardSize]; for (const c of r.cards.cards) { const a = beginsAt(r, c) - v.shift; if (!r.gone?.has(c.id) && meets(a, a + size.w, top + cardY(r, c.row), top + cardY(r, c.row) + size.h)) found.add(c.id); } }
    for (const n of r.names?.names ?? []) { const a = beginsAt(r, n) - v.shift; if (!r.gone?.has(n.id) && meets(a, a + n.b - n.a, top + laneY(r, n.lane) - 7, top + laneY(r, n.lane) + 7)) found.add(n.id); }
    for (const c of r.names?.counts ?? []) if (!r.gone?.has(c.ids[0]) && meets(c.a - v.shift, c.b - v.shift, top + laneY(r, c.lane) - 7, top + laneY(r, c.lane) + 7)) for (const id of c.ids) found.add(id);
  }
  return [...found];
}

/** Where an event is shown first, top down (its card, its name or its mark): from the rows' own top; null: in no row. */
export function placeOf(v: RowsView, id: string): { row: Row; x: number; a: number; b: number; y0: number; y1: number } | null {
  const e = v.items.get(id);
  if (!e) return null;
  const x = xOf(v.scale, e.ys) - v.shift;
  let first: ReturnType<typeof placeOf> = null;
  for (const r of v.laid.rows) {
    const ch = v.chapters.get(r.id);
    if (!ch?.events.some((q) => q.id === id)) continue;
    const c = r.cards?.cards.find((q) => q.id === id || q.parts.includes(id));
    if (c && !r.gone?.has(c.id)) { const size = CARDS[r.look as CardSize], y = r.y + cardY(r, c.row), a = beginsAt(r, c) - v.shift; return { row: r, x, a, b: a + size.w, y0: y, y1: y + size.h }; }
    const n = r.names?.names.find((q) => q.id === id);
    if (n && !r.gone?.has(n.id)) { const y = r.y + laneY(r, n.lane), a = beginsAt(r, n) - v.shift; return { row: r, x, a, b: a + n.b - n.a, y0: y - 9, y1: y + 9 }; }
    first ??= { row: r, x, a: x - MARK, b: x + MARK, y0: r.y + r.line - MARK, y1: r.y + r.line + MARK };
  }
  return first;
}
