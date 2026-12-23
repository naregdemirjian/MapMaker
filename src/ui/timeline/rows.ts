// The Timeline page's rows (D659, D685): one for each chapter, as tall as it needs. Each event shows as much as its room
// allows, as places on a map do: a card, then its name, then its mark on the chapter's line; every event left without a
// name is counted ("+8"), so that nothing is out of sight unsaid. Pure: worked out in pixels at a zoom over the whole
// story, so that moving along the years moves everything and changes nothing; only how high a row is follows the years in view.

/** An event as the rows see it: its years, how wide its name is (full size, and small), and how much it matters. */
export interface RowEvent {
  id: string; ys: number; ye: number;
  w: number; small: number;
  /** A key event (★). */
  key?: boolean;
  /** Asked for just now (found by its name): named before all others. */
  asked?: boolean;
  /** How much of the map it changes. */
  weight: number;
}
/** A chapter's row to be laid: its events in order of their start, and which of them lie inside a longer one. */
export interface RowChapter { id: string; events: RowEvent[]; /** Folded by hand to a line. */ shut?: boolean; /** An event inside another, to the one it is in. */ inside?: ReadonlyMap<string, string> }

/** Where the pixels are counted from, how many a year has, and how far right a name may reach. */
export interface Scale { origin: number; k: number; right: number }
export const xOf = (s: Scale, y: number): number => (y - s.origin) * s.k;

/** A name: its lane, its own mark at `x`, and from where to where it reaches (`left`: it stands left of its mark). */
export interface Placed { id: string; lane: number; x: number; a: number; b: number; left: boolean; /** Where the next in its lane begins. */ next: number }
/** Events counted: after a neighbour's name ("+8"), or alone ("8 more"). */
export interface Count { ids: string[]; lane: number; a: number; b: number; plus: boolean }
export interface Named { used: number; names: Placed[]; counts: Count[] }
/** A card: its row, its event's mark at `x`, and its left edge. */
export interface Card { id: string; row: number; x: number; a: number; /** The events inside it, which have no card of their own at this zoom. */ parts: string[]; /** Where the next in its row begins. */ next: number }
export interface Carded { used: number; cards: Card[]; rest: RowEvent[] }

/** What a count says. */
export const countSays = (n: number, plus: boolean): string => (plus ? `+${n}` : `${n} more`);
/** How wide it is: eleven pixels high, half bold, six of room at its ends. */
export const countWidth = (n: number, plus: boolean): number => 12 + String(n).length * 7.2 + (plus ? 7 : 32);

/** The first of two is named first: asked for, then key, then the one changing the most, the longest, the earliest. */
const before = (p: RowEvent, q: RowEvent): number => Number(!!q.asked) - Number(!!p.asked) || Number(!!q.key) - Number(!!p.key) || q.weight - p.weight || (q.ye - q.ys) - (p.ye - p.ys) || p.ys - q.ys || (p.id < q.id ? -1 : 1);

/** What stands in a lane, in order; nothing in it overlaps. */
class Lane {
  private at: Array<[number, number]> = [];
  private from(a: number): number { let lo = 0, hi = this.at.length; while (lo < hi) { const m = (lo + hi) >> 1; if (this.at[m][0] < a) lo = m + 1; else hi = m; } return lo; }
  free(a: number, b: number, gap: number): boolean { const i = this.from(a), next = this.at[i], last = this.at[i - 1]; return (!next || b + gap <= next[0]) && (!last || a >= last[1] + gap); }
  add(a: number, b: number): void { this.at.splice(this.from(a), 0, [a, b]); }
  drop(a: number): void { const i = this.from(a - 0.001); if (this.at[i] && Math.abs(this.at[i][0] - a) < 0.01) this.at.splice(i, 1); }
}
const lanesOf = (n: number): Lane[] => Array.from({ length: n }, () => new Lane());

/** (Pixels.) Between two names; from a mark to its name; events nearer than this are counted together, though not over a longer stretch than that (D692: one count for a whole crowded line said neither where they are nor was its list of any use). */
const GAP = 12, TO_NAME = 7, NEAR = 30, STRETCH = 240;

/** The place of a name at a mark: right of it, or left of it where it would run out of the room. */
const nameAt = (x: number, w: number, right: number): [a: number, b: number, left: boolean] => (x + TO_NAME + w <= right + 6 ? [x - 4, x + TO_NAME + w, false] : [x - TO_NAME - w, x + 4, true]);

/**
 * Names in lanes under the chapter's line, those that matter most first, each at the date of its event. Those left
 * over are counted: after the name of a neighbour, or in a place of their own; where there is none, with the nearest.
 */
export function layNames(events: readonly RowEvent[], s: Scale, lanes: number, small = false): Named {
  const rows = lanesOf(lanes), names: Placed[] = [], counts: Count[] = [], left: Array<{ e: RowEvent; x: number }> = [], width = (e: RowEvent) => (small ? e.small : e.w);
  for (const e of [...events].sort(before)) {
    const x = xOf(s, e.ys), [a, b, back] = nameAt(x, width(e), s.right), lane = rows.findIndex((r) => r.free(a, b, GAP));
    if (lane < 0) { left.push({ e, x }); continue; }
    rows[lane].add(a, b);
    names.push({ id: e.id, lane, x, a, b, left: back, next: Infinity });
  }
  left.sort((p, q) => p.x - q.x);
  const near_: Array<typeof left> = [];
  for (const l of left) { const g = near_[near_.length - 1]; if (g && l.x - g[g.length - 1].x <= NEAR) g.push(l); else near_.push([l]); }
  const groups = near_.flatMap((g) => {
    const from = g[0].x, long = g[g.length - 1].x - from, n = Math.ceil(long / STRETCH);
    return n < 2 ? [g] : Array.from({ length: n }, (_, i) => g.filter((l) => Math.min(n - 1, Math.floor(((l.x - from) / long) * n)) === i)).filter((q) => q.length);
  });
  const count = (ids: string[], lane: number, a: number, plus: boolean) => { const b = a + countWidth(ids.length, plus); rows[lane].add(a, b); counts.push({ ids, lane, a, b, plus }); };
  const byX = [...names].sort((p, q) => p.x - q.x), lost: Array<typeof left> = [];
  for (const g of groups) {
    const ga = g[0].x, gb = g[g.length - 1].x, ids = g.map((l) => l.e.id), w = countWidth(g.length, true);
    // After the nearest name that has room behind it.
    const near = byX.filter((n) => !n.left && n.x >= ga - 90 && n.x <= gb + 20).sort((p, q) => Math.abs(p.x - ga) - Math.abs(q.x - ga) || p.lane - q.lane).find((n) => n.b + 6 + w <= s.right + 8 && rows[n.lane].free(n.b + 6, n.b + 6 + w, 2));
    if (near) { count(ids, near.lane, near.b + 6, true); continue; }
    if (g.length > 1) {
      const own = countWidth(g.length, false), a = Math.min(ga - 4, s.right + 8 - own), lane = rows.findIndex((r) => r.free(a, a + own, GAP));
      if (lane >= 0) { count(ids, lane, a, false); continue; }
    }
    lost.push(g);
  }
  // No room for a count of its own: with a count near by that can grow; else, of the names near by, the one that matters least
  // makes room (D692; before, with a count anywhere along the line, which said they were there).
  const grown = (c: Count, by: number): boolean => { const b = c.a + countWidth(c.ids.length + by, c.plus); rows[c.lane].drop(c.a); const ok = b <= s.right + 8 && rows[c.lane].free(c.a, b, 3); rows[c.lane].add(c.a, ok ? b : c.b); if (ok) c.b = b; return ok; };
  const instead = (n: Placed, ids: string[]): boolean => {
    const own = countWidth(ids.length + 1, false), a = n.left ? n.b - own : Math.min(n.a, s.right + 8 - own);
    rows[n.lane].drop(n.a);
    if (!rows[n.lane].free(a, a + own, 3)) { rows[n.lane].add(n.a, n.b); return false; }
    names.splice(names.indexOf(n), 1); count([n.id, ...ids], n.lane, a, false);
    return true;
  };
  const of = lost.length ? new Map(events.map((e) => [e.id, xOf(s, e.ys)])) : new Map<string, number>();
  for (const g of lost) {
    const mid = (g[0].x + g[g.length - 1].x) / 2, ids = g.map((l) => l.e.id), far = (x: number) => Math.abs(x - mid), counted = [...counts].sort((p, q) => far(p.a) - far(q.a));
    const together = (c: Count) => { const at = [...c.ids, ...ids].map((id) => of.get(id)!); return Math.max(...at) - Math.min(...at); };
    const to = counted.find((c) => far(c.a) <= STRETCH && together(c) <= STRETCH + NEAR && grown(c, g.length));
    if (to) { to.ids.push(...ids); continue; }
    // (`names` are in the order of what they matter.)
    if (names.filter((n) => far(n.x) <= STRETCH / 2).reverse().some((n) => instead(n, ids))) continue;
    const any = counted.find((c) => grown(c, g.length));
    if (any) { any.ids.push(...ids); continue; }
    if (![...names].sort((p, q) => far(p.x) - far(q.x)).some((n) => instead(n, ids))) count(ids, lanes - 1, g[0].x - 4, false);
  }
  for (const n of names) for (const o of [...names, ...counts]) if (o.lane === n.lane && o.a > n.a && o.a < n.next) n.next = o.a;
  return { used: Math.max(0, ...names.map((n) => n.lane + 1), ...counts.map((c) => c.lane + 1)), names, counts };
}

/** How big cards are (pixels), and how many rows of them a chapter has at most. */
export const CARDS = { big: { w: 292, h: 96, rows: 3 }, small: { w: 216, h: 66, rows: 5 } } as const;
const BETWEEN = 10;
export type CardSize = keyof typeof CARDS;

/** Cards in rows under the chapter's line, each at its event's date; an event shorter on the screen than a card holds those inside it. */
export function layCards(ch: RowChapter, s: Scale, size: CardSize): Carded {
  const { w, rows: most } = CARDS[size], rows = lanesOf(most), cards: Card[] = [], rest: RowEvent[] = [], by = new Map(ch.events.map((e) => [e.id, e])), parts = new Map<string, string[]>();
  // (The outermost one that is too short to show what is inside it.)
  const holder = (id: string): string | null => { let found: string | null = null; for (let up = ch.inside?.get(id); up; up = ch.inside?.get(up)) { const e = by.get(up); if (e && (e.ye - e.ys) * s.k < w + 40) found = up; } return found; };
  const own = ch.inside?.size ? ch.events.filter((e) => { const h = holder(e.id); if (h) { const l = parts.get(h); if (l) l.push(e.id); else parts.set(h, [e.id]); } return !h; }) : ch.events;
  for (const e of own) {
    const x = xOf(s, e.ys), a = Math.min(x - 1, s.right - w), row = rows.findIndex((r) => r.free(a, a + w, BETWEEN));
    if (row < 0) { rest.push(e); continue; }
    rows[row].add(a, a + w);
    cards.push({ id: e.id, row, x, a, parts: parts.get(e.id) ?? [], next: Infinity });
  }
  const next = rows.map(() => Infinity);
  for (let i = cards.length - 1; i >= 0; i--) { const c = cards[i]; c.next = next[c.row]; next[c.row] = c.a; }
  for (const e of rest) for (const id of parts.get(e.id) ?? []) rest.push(by.get(id)!);
  return { used: Math.max(0, ...cards.map((c) => c.row + 1)), cards, rest };
}

/** How a row shows its events: big or small cards; names, or smaller ones; names on its line itself; its line alone; nothing, as none is in the years in view, or it has none. */
export type Look = 'big' | 'small' | 'names' | 'tight' | 'one' | 'shut' | 'away' | 'empty';
/** An event that began before the years in view and still goes on, its own name or card out of sight: once more at their left edge. */
export interface Pin { id: string; lane: number; w: number; card: boolean }
export interface Row {
  id: string; look: Look; y: number; h: number;
  /** The height of the chapter's line in the row, and of the middle of its first lane of names. */
  line: number; first: number; step: number;
  names: Named | null; cards: Carded | null; pins: Pin[];
  /** Names and cards of events that go on, kept in sight at the left edge until they end or the next one comes: where they begin instead. */
  slid: ReadonlyMap<string, number> | null;
  /** At rest: names, cards and counts (by the first in them) near by whose events are not in the years in view, left out. */
  gone: ReadonlySet<string> | null;
  /** Which of its lanes (or rows of cards) are in use, each moved up to the one before it: at rest none stands empty. */
  ranks: readonly number[] | null;
  /** Rows of cards in sight. */
  deep: number;
  /** How many of its events are in the years in view; the first after them, the last before them. */
  inView: number; next: RowEvent | null; last: RowEvent | null;
}
/** How the rows were when the years last lay still: kept while they are being moved or drawn closer. */
export type Kept = ReadonlyMap<string, { look: Look; lanes: number; h: number; deep: number; ranks: readonly number[] | null; k: number; pins: readonly Pin[] }>;
export interface Rows { rows: Row[]; height: number; kept: Kept; /** Events in view with no name or card of their own. */ counted: number }
export interface Frame {
  scale: Scale;
  /** The years in view. */
  from: number; to: number;
  /** The height there is. */
  room: number;
  /** A low timeline (under a star map): heads of one line, no cards. */
  low?: boolean;
  /** (D692) A low one whose height is given (History's): just so many lanes of names; none: the names on the line itself. */
  lanes?: number;
  was?: Kept | null;
}

/** (Pixels.) A row's line, its first lane's middle under that, between lanes, and under the last. */
const LANES = { names: { line: 20, first: 18, step: 19, foot: 18 }, tight: { line: 15, first: 15, step: 16, foot: 13 } } as const;
const HEAD = 44, SHUT = 30, AWAY = 38, ONE = 26, LOW = 26;
/** How high a low row with so many lanes of names is. */
export const tallOf = (lanes: number): number => (lanes ? LANES.tight.line + LANES.tight.first + (lanes - 1) * LANES.tight.step + LANES.tight.foot : ONE);
/** Lanes of names a row starts with, and has at most; how many names stand under cards at most. */
const FEW = 5, LEAST = 3, MOST = 14, UNDER = 2;

/** What was laid of a chapter's events, kept for the zooms last seen: moving along the years lays nothing anew. */
const laid = new WeakMap<readonly RowEvent[], Map<string, Named | Carded>>();
function once<T extends Named | Carded>(events: readonly RowEvent[], s: Scale, how: string, lay: () => T): T {
  let of = laid.get(events);
  if (!of) laid.set(events, (of = new Map()));
  const key = `${how}|${s.k}|${s.origin}|${s.right}`, had = of.get(key) as T | undefined;
  if (had) return had;
  if (of.size > 60) of.clear();
  const now = lay();
  of.set(key, now);
  return now;
}

/** Whether an event is in the years in view. */
export const seen = (e: { ys: number; ye: number }, from: number, to: number): boolean => e.ye >= from && e.ys <= to;

/**
 * The rows, one under another, and what each event in them shows: as much as the height there is allows. Every event a
 * card, where they fit; else names in as many lanes as there is height for, and cards again for the chapters that still
 * have room for them. A chapter with nothing in the years in view is a line that says what comes next.
 */
export function layRows(chapters: readonly RowChapter[], f: Frame): Rows {
  const { scale: s, from, to, low } = f, va = xOf(s, from), vb = xOf(s, to), kept = new Map<string, { look: Look; lanes: number; h: number; deep: number; ranks: readonly number[] | null; k: number; pins: readonly Pin[] }>();
  const inView = new Map(chapters.map((c) => [c.id, c.events.filter((e) => seen(e, from, to))]));
  const visible = (a: number, b: number) => b >= va && a <= vb;
  const still = (c: RowChapter): Look | null => { const w = f.was?.get(c.id)?.look; return !c.events.length ? 'empty' : c.shut ? 'shut' : f.was ? (w === 'away' ? 'away' : null) : inView.get(c.id)!.length ? null : 'away'; };
  const flat = (l: Look) => (low ? LOW : l === 'shut' ? SHUT : l === 'away' || l === 'empty' ? AWAY : HEAD), live = chapters.filter((c) => !still(c));
  const left = f.room - chapters.reduce((n, c) => { const l = still(c); return n + (l ? flat(l) : 0); }, 0);

  // ---- each way of showing a chapter, worked out once
  interface Way { look: Look; lanes: number; h: number; names: Named | null; cards: Carded | null; pins: Pin[]; slid: Map<string, number> | null; gone: Set<string> | null; ranks: number[] | null; deep: number; counted: number }
  const made = new Map<string, Way>();
  const way = (key: string, make: () => Way): Way => { let w = made.get(key); if (!w) made.set(key, (w = make())); return w; };
  /** Those that go on from before the years in view, with nothing of their own in sight. */
  const pinned = (c: RowChapter, shows: (id: string) => boolean) => inView.get(c.id)!.filter((e) => e.ys < from && (e.ye - from) * s.k > 24 && !shows(e.id)).sort(before);
  /** Those that go on past the left edge slid along it: as far as `in_` from it, not past their end nor onto the next in their row. */
  const ends = new Map<string, number>(chapters.flatMap((c) => c.events.flatMap((e) => (e.ys < from && e.ye > from ? [[e.id, xOf(s, e.ye)] as const] : []))));
  /** The lanes in use, each to its own height, with none empty between them; while the years are moved those keep theirs, and others wait. */
  const ranked = (c: RowChapter, inUse: Iterable<number>): number[] => {
    const was = f.was?.get(c.id), out: number[] = was && was.k === s.k && was.ranks ? [...was.ranks] : [];
    let n = out.reduce((m, r) => Math.max(m, r + 1), 0);
    for (const l of [...new Set(inUse)].sort((p, q) => p - q)) if (out[l] === undefined) out[l] = n++;
    return out;
  };
  /** At rest only what is in the years in view is shown. */
  const mineOf = new Map<string, Set<string>>(), here = (c: RowChapter, id: string): boolean => { if (f.was) return true; let m = mineOf.get(c.id); if (!m) mineOf.set(c.id, (m = new Set(inView.get(c.id)!.map((e) => e.id)))); return m.has(id); };
  const slide = (n: { id: string; a: number; next: number }, w: number, in_: number, gap: number, into: Map<string, number>): number => {
    const end = n.a < va + in_ ? ends.get(n.id) : undefined;
    if (end === undefined) return n.a;
    const a = Math.max(n.a, Math.min(va + in_, end - 24, n.next - gap - w));
    if (a > n.a) into.set(n.id, a);
    return a;
  };
  const named = (c: RowChapter, look: 'names' | 'tight', lanes: number): Way => way(`${c.id}|${look}|${lanes}`, () => {
    const small = look === 'tight', names = once(c.events, s, `${look}${lanes}`, () => layNames(c.events, s, lanes, small)), g = LANES[look], slid = new Map<string, number>(), gone = new Set<string>(), left_ = (id: string, on: boolean) => { if (!on) gone.add(id); return on; };
    const near = names.names.flatMap((n) => { const a = n.left ? n.a : slide(n, n.b - n.a, 4, GAP, slid), b = a + n.b - n.a; return visible(a, b) && left_(n.id, here(c, n.id)) ? [{ id: n.id, lane: n.lane, a, b }] : []; }), counts = names.counts.filter((n) => visible(n.a, n.b) && left_(n.ids[0], n.ids.some((id) => here(c, id))));
    const rows = lanesOf(MOST), own = new Set(near.filter((n) => n.b > va + 40).map((n) => n.id));
    for (const n of [...near, ...counts]) rows[n.lane].add(n.a, n.b);
    let used = Math.max(0, ...near.map((n) => n.lane + 1), ...counts.map((n) => n.lane + 1));
    const pins: Pin[] = [];
    for (const e of pinned(c, (id) => own.has(id))) {
      const w = TO_NAME + 4 + (small ? e.small : e.w), lane = rows.findIndex((r, i) => i < Math.max(lanes, used + 1) && r.free(va + 4, va + 12 + w, GAP));
      if (lane < 0) continue;
      rows[lane].add(va + 4, va + 12 + w); used = Math.max(used, lane + 1); pins.push({ id: e.id, lane, w, card: false });
    }
    const ranks = ranked(c, [...near, ...counts, ...pins].map((n) => n.lane)), deep = ranks.reduce((m, r) => Math.max(m, r + 1), 0);
    const h = used ? g.line + g.first + (deep - 1) * g.step + g.foot : HEAD, said = new Set(counts.flatMap((n) => n.ids));
    return { look, lanes, h: Math.max(low ? 0 : HEAD, h), names, cards: null, pins, slid, gone, ranks, deep: 0, counted: inView.get(c.id)!.reduce((n, e) => n + (said.has(e.id) && !pins.some((p) => p.id === e.id) ? 1 : 0), 0) };
  });
  const carded = (c: RowChapter, look: CardSize): Way => way(`${c.id}|${look}`, () => {
    const size = CARDS[look], cards = once(c.events, s, look, () => layCards(c, s, look)), slid = new Map<string, number>(), rows = lanesOf(size.rows), gone = new Set<string>(), ended = rows.map(() => -Infinity), before_ = f.was?.get(c.id), had = new Map(before_?.k === s.k ? before_.pins.map((p) => [p.id, p.lane] as const) : []);
    const near = cards.cards.flatMap((x) => {
      let a = slide(x, size.w, 12, BETWEEN, slid);
      if (!visible(a, a + size.w)) return [];
      // (One that goes on, whole at the left edge: in the first row that is free there; it keeps that while the years are moved.)
      if (slid.has(x.id) && (f.was ? had.has(x.id) : a === va + 12)) { slid.delete(x.id); gone.add(x.id); return []; }
      if (!here(c, x.id) && !x.parts.some((id) => here(c, id))) { gone.add(x.id); return []; }
      // (At the right edge it stands back as far as the one before it allows, over its own mark still.)
      if (x.a >= va && a + size.w > vb - 12) { const back = Math.max(ended[x.row] + BETWEEN, vb - 12 - size.w, va + 12); if (back < a) { a = back; slid.set(x.id, a); } }
      ended[x.row] = a + size.w;
      return [{ id: x.id, row: x.row, a, parts: x.parts }];
    }), own = new Set(near.filter((x) => x.a + size.w > va + size.w / 3).flatMap((x) => [x.id, ...x.parts]));
    for (const x of near) rows[x.row].add(x.a, x.a + size.w);
    let used = Math.max(0, ...near.map((x) => x.row + 1));
    const pins: Pin[] = [], rest = [...cards.rest];
    for (const e of pinned(c, (id) => own.has(id))) {
      const kept_ = had.get(e.id), row = kept_ !== undefined && rows[kept_].free(va + 12, va + 12 + size.w, BETWEEN) ? kept_ : rows.findIndex((r) => r.free(va + 12, va + 12 + size.w, BETWEEN));
      if (row < 0) { if (!rest.includes(e)) rest.push(e); continue; }
      rows[row].add(va + 12, va + 12 + size.w); used = Math.max(used, row + 1); pins.push({ id: e.id, lane: row, w: size.w, card: true });
    }
    const ranks = ranked(c, [...near.map((x) => x.row), ...pins.map((p) => p.lane)]);
    used = ranks.reduce((m, r) => Math.max(m, r + 1), 0);
    const names = rest.length ? layNames(rest, s, UNDER) : null, sees = (n: { a: number; b: number }, ids: readonly string[]) => { if (!visible(n.a, n.b)) return false; const on = ids.some((id) => here(c, id)); if (!on) gone.add(ids[0]); return on; };
    const nameds = names?.names.filter((n) => sees(n, [n.id])) ?? [], numbers = names?.counts.filter((n) => sees(n, n.ids)) ?? [], under = Math.max(0, ...nameds.map((n) => n.lane + 1), ...numbers.map((n) => n.lane + 1));
    return { look, lanes: size.rows, h: LANES.names.line + 16 + used * (size.h + BETWEEN) + 8 + (under ? 8 + under * LANES.names.step : 0), names, cards, pins, slid, gone, ranks, deep: used, counted: numbers.reduce((n, x) => n + x.ids.length, 0) };
  });
  /** How many events in view a way of cards leaves without one. */
  const without = (c: RowChapter, w: Way) => { const cards = new Set([...w.cards!.cards.flatMap((x) => [x.id, ...x.parts]), ...w.pins.map((p) => p.id)]); return inView.get(c.id)!.filter((e) => !cards.has(e.id)).length; };
  const one = (c: RowChapter): Way => way(`${c.id}|one`, () => ({ look: 'one', lanes: 0, h: ONE, names: once(c.events, s, 'one', () => nameOnLine(c.events, s)), cards: null, pins: [], slid: null, gone: new Set(c.events.filter((e) => !here(c, e.id)).map((e) => e.id)), ranks: null, deep: 0, counted: 0 }));
  const sum = (ways: Way[]) => ways.reduce((n, w) => n + w.h, 0);

  // ---- which of them
  const choose = (): Way[] => {
    if (!live.length) return [];
    if (!low) { const big = live.map((c) => carded(c, 'big')); if (sum(big) <= left && big.every((w, i) => !without(live[i], w))) return big; }
    const all = (look: 'names' | 'tight', lanes: number) => live.map((c) => named(c, look, lanes));
    /** The most lanes there is height for, from `a` to `b`; 0: not even the fewest. */
    const most = (look: 'names' | 'tight', a: number, b: number): number => { let best = 0; for (let n = a; n <= b; n++) { const ways = all(look, n); if (sum(ways) > left) break; best = n; if (!ways.some((w) => w.counted)) break; } return best; };
    if (low) { const n = f.lanes ?? most('tight', 1, FEW); return n ? all('tight', n) : live.map(one); }
    const n = most('names', LEAST, MOST);
    let ways = n ? all('names', n) : (() => { const t = most('tight', LEAST, FEW) || most('tight', LEAST - 1, LEAST - 1) || LEAST; return all('tight', t); })();
    // (Cards where the height left allows, the chapter that takes the least first.)
    if (n) for (const { i, w } of live.map((c, i) => ({ i, w: carded(c, 'small'), c })).filter(({ c, w }) => without(c, w) <= inView.get(c.id)!.length / 6 && !w.counted).sort((p, q) => (p.w.h - ways[p.i].h) - (q.w.h - ways[q.i].h))) if (sum(ways) - ways[i].h + w.h <= left) ways = ways.map((x, j) => (j === i ? w : x));
    return ways;
  };
  const same = (c: RowChapter): Way => { const k = f.was!.get(c.id); return !k ? (low ? one(c) : named(c, 'tight', LEAST)) : k.look === 'big' || k.look === 'small' ? carded(c, k.look) : k.look === 'names' || k.look === 'tight' ? named(c, k.look, k.lanes) : k.look === 'one' ? one(c) : named(c, 'tight', LEAST); };
  const ways = f.was ? live.map(same) : choose(), of = new Map(live.map((c, i) => [c.id, ways[i]]));

  // ---- one under another
  let y = 0, counted = 0;
  const rows = chapters.map((c): Row => {
    const w = of.get(c.id), look = w?.look ?? still(c)!, g = look === 'tight' ? LANES.tight : LANES.names, mine = inView.get(c.id)!;
    const was = f.was?.get(c.id), h = was?.h ?? w?.h ?? flat(look), deep = was?.deep ?? w?.deep ?? 0;
    kept.set(c.id, { look, lanes: w?.lanes ?? 0, h, deep, ranks: w?.ranks ?? null, k: s.k, pins: w?.pins ?? [] }); counted += w?.counted ?? 0;
    const row: Row = {
      id: c.id, look, y, h, line: f.lanes && look === 'away' ? LANES.tight.line : look === 'one' || !w || low && look !== 'tight' ? h / 2 : g.line, first: g.first, step: g.step, names: w?.names ?? null, cards: w?.cards ?? null, pins: w?.pins ?? [], slid: w?.slid?.size ? w.slid : null, gone: w?.gone?.size ? w.gone : null, ranks: w?.ranks ?? null, deep, inView: mine.length,
      next: c.events.find((e) => e.ys > to) ?? null, last: c.events.reduce<RowEvent | null>((l, e) => (e.ye < from && (!l || e.ye > l.ye) ? e : l), null),
    };
    y += h;
    return row;
  });
  return { rows, height: y, kept, counted };
}

/** The names that have room on the line itself, up to the next mark. */
function nameOnLine(events: readonly RowEvent[], s: Scale): Named {
  const names: Placed[] = [];
  let reach = -Infinity;
  events.forEach((e, i) => {
    const x = xOf(s, e.ys), from = Math.max(x, xOf(s, e.ye)), b = from + TO_NAME + e.small, next = events[i + 1];
    if (from >= reach && b <= s.right + 6 && (!next || xOf(s, next.ys) >= b + 6)) names.push({ id: e.id, lane: 0, x: from, a: from - 4, b, left: false, next: Infinity });
    reach = Math.max(reach, from);
  });
  return { used: 1, names, counts: [] };
}

/** Where a name or a card begins just now. */
export const beginsAt = (r: Row, n: { id: string; a: number }): number => r.slid?.get(n.id) ?? n.a;
/** Where the middle of a lane of names is in a row, and the top of a card. */
export const laneY = (r: Row, lane: number): number => (r.look === 'one' ? r.line : r.cards ? cardTop(r, r.deep) + 8 + lane * LANES.names.step : r.line + r.first + ranked(r, lane) * r.step);
export const cardY = (r: Row, row: number): number => cardTop(r, ranked(r, row));
const cardTop = (r: Row, n: number): number => r.line + 14 + n * (CARDS[r.look as CardSize].h + BETWEEN);
const ranked = (r: Row, lane: number): number => (r.ranks ? r.ranks[lane] ?? 99 : lane);
/** Whether something `h` high from `y` on lies in its row (while the years are moved a row keeps its height, and what is under it waits). */
export const fits = (r: Row, y: number, h: number): boolean => y + h <= r.h + 1;

/** The years that show a whole story, first to last, with a small margin (one moment alone: a year on either side). */
export function yearsToFit(from: number, to: number, /** One of them has an hour of its own. */ hours = false): { start: number; end: number } {
  const long = to - from, least = hours ? 1 / 365.2425 : long > 0 ? 1 / 6 : 2, pad = Math.max(long * MARGIN, (least - long) / 2);
  return { start: from - pad, end: to + pad };
}
/** The margin at both ends of a story that fits, as a part of it: some fifty pixels at the size of a screen. */
const MARGIN = 0.035;
