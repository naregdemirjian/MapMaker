// The timeline's tracks (D201). Events come first: each group of events has a track of its own, its events
// packed in lanes; a track can be folded to a thin line showing only where its events lie. Where a track's
// events would not fit a few lanes (zoomed far out over hundreds of them) they are first drawn without their
// names, and then run together into blocks that say how many they hold. An event lying inside a longer one of
// its track (a battle in its war) is drawn within the longer one's bar instead of on a lane of its own (D211). All
// measures are pixels.

export interface TLEvent {
  id: string; x0: number; x1: number; labelW: number; track: string;
  /** Where it really starts and ends (x1 is widened for bars too short to see); a point event: both the same. */
  span?: [number, number];
  /** (D518, scale-2) Never drawn inside a longer event that only holds it by its dates. */
  apart?: boolean;
}
export interface TLBar {
  /** The event, or the events run together (a block). */
  ids: string[];
  x0: number; x1: number; lane: number;
  /** Whether its name is drawn beside it (there is room). */
  label: boolean;
  /** How far a click counts as on it (the bar and its name). */
  hit1: number;
  /** The events lying inside it, drawn within its bar (D211). */
  kids?: TLBar[];
}
export interface TLTrack { id: string; y: number; height: number; folded: boolean; bars: TLBar[]; marks: number[]; count: number }

export const LANE = 20, BAR = 14, FOLDED = 12, TRACK_PAD = 5, MAX_LANES = 6, MIN_BAR = 8;
/** A bar narrower than this holds no events inside it; an event inside is drawn at least this wide. */
export const NEST_MIN = 30, KID_MIN = 4;

const spanOf = (e: TLEvent): [number, number] => e.span ?? [e.x0, e.x1];

/**
 * The events lying inside a longer one of the same track (D211): each goes inside the longest that holds it; the
 * rest stand on their own. Events of the same length never hold each other.
 */
export function nest(events: TLEvent[]): { top: TLEvent[]; kids: Map<string, TLEvent[]> } {
  const len = (e: TLEvent) => { const [a, b] = spanOf(e); return b - a; };
  const longest = [...events].sort((a, b) => len(b) - len(a) || a.x0 - b.x0);
  const top: TLEvent[] = [], kids = new Map<string, TLEvent[]>();
  for (const e of longest) {
    const [a0, a1] = spanOf(e);
    const holder = e.apart ? undefined : top.find((c) => { const [c0, c1] = spanOf(c); return c1 - c0 >= NEST_MIN && c1 - c0 > a1 - a0 && c0 <= a0 && a1 <= c1; });
    if (holder) { const l = kids.get(holder.id); if (l) l.push(e); else kids.set(holder.id, [e]); } else top.push(e);
  }
  for (const l of kids.values()) l.sort((a, b) => a.x0 - b.x0);
  return { top, kids };
}

function pack(items: Array<{ ids: string[]; x0: number; x1: number; extent: number; label: boolean }>): { bars: TLBar[]; lanes: number } {
  const ends: number[] = [], bars: TLBar[] = [];
  for (const it of items) {
    let lane = ends.findIndex((e) => e < it.x0 - 4);
    if (lane === -1) { lane = ends.length; ends.push(0); }
    ends[lane] = it.extent;
    bars.push({ ids: it.ids, x0: it.x0, x1: it.x1, lane, label: it.label, hit1: it.extent });
  }
  return { bars, lanes: ends.length };
}

/** One track's events in lanes: with their names, else without, else run together; those inside longer ones within them. */
export function layoutTrack(events: TLEvent[], maxLanes = MAX_LANES): { bars: TLBar[]; lanes: number } {
  const { top, kids } = nest(events);
  const laid = layoutTop(top, kids, maxLanes);
  for (const b of laid.bars) {
    if (b.ids.length > 1) { for (const id of [...b.ids]) for (const k of kids.get(id) ?? []) b.ids.push(k.id); continue; }
    const inside = kids.get(b.ids[0]);
    if (!inside) continue;
    b.kids = inside.map((k) => {
      const x0 = Math.max(b.x0, Math.min(k.x0, b.x1 - KID_MIN)), x1 = Math.min(b.x1, Math.max(spanOf(k)[1], x0 + KID_MIN));
      return { ids: [k.id], x0, x1, lane: b.lane, label: x1 - x0 >= k.labelW + 6, hit1: x1 };
    });
  }
  return laid;
}

function layoutTop(events: TLEvent[], kids: Map<string, TLEvent[]>, maxLanes: number): { bars: TLBar[]; lanes: number } {
  const evs = [...events].sort((a, b) => a.x0 - b.x0 || a.x1 - b.x1).map((e) => ({ ...e, x1: Math.max(e.x1, e.x0 + MIN_BAR) }));
  // (A bar holding others has its name at its start if there is room before the first of them, else after it.)
  const extent = (e: TLEvent) => {
    const first = kids.get(e.id)?.[0];
    return first && first.x0 - e.x0 < e.labelW + 8 ? e.x1 + e.labelW + 12 : Math.max(e.x1, e.x0 + e.labelW + 12);
  };
  const named = pack(evs.map((e) => ({ ids: [e.id], x0: e.x0, x1: e.x1, extent: extent(e), label: true })));
  if (named.lanes <= maxLanes) return named;
  const bare = pack(evs.map((e) => ({ ids: [e.id], x0: e.x0, x1: e.x1, extent: e.x1, label: false })));
  if (bare.lanes <= maxLanes) {
    // A name is drawn where the next bar of its lane leaves it room.
    const byLane = new Map<number, TLBar[]>();
    for (const b of bare.bars) { const l = byLane.get(b.lane); if (l) l.push(b); else byLane.set(b.lane, [b]); }
    const width = new Map(evs.map((e) => [e.id, e.labelW]));
    for (const lane of byLane.values()) lane.forEach((b, i) => {
      const room = (lane[i + 1]?.x0 ?? Infinity) - 4, want = b.x1 + (width.get(b.ids[0]) ?? 0) + 8;
      if (want <= room) { b.label = true; b.hit1 = want; }
    });
    return bare;
  }
  // (D518, scale-5) Its lanes kept: only an event that finds no lane free joins the bar ending first, which becomes a
  // block saying how many it holds (before, the whole track ran together on one low lane).
  const lanes: Array<Array<{ ids: string[]; x0: number; x1: number }>> = [];
  for (const e of evs) {
    let lane = lanes.findIndex((l) => l[l.length - 1].x1 < e.x0 - 4);
    if (lane === -1 && lanes.length < maxLanes) { lanes.push([]); lane = lanes.length - 1; }
    if (lane >= 0) { lanes[lane].push({ ids: [e.id], x0: e.x0, x1: e.x1 }); continue; }
    let best = 0;
    for (let i = 1; i < lanes.length; i++) if (lanes[i][lanes[i].length - 1].x1 < lanes[best][lanes[best].length - 1].x1) best = i;
    const last = lanes[best][lanes[best].length - 1];
    last.ids.push(e.id); last.x1 = Math.max(last.x1, e.x1);
  }
  const bars: TLBar[] = [];
  lanes.forEach((l, lane) => { for (const b of l) bars.push({ ids: b.ids, x0: b.x0, x1: b.x1, lane, label: false, hit1: b.x1 }); });
  // (A bar alone where the next of its lane leaves room is named.)
  const width = new Map(evs.map((e) => [e.id, e.labelW]));
  lanes.forEach((l, lane) => l.forEach((b, i) => {
    if (b.ids.length > 1) return;
    const bar = bars.find((x) => x.lane === lane && x.ids[0] === b.ids[0])!;
    const room = (l[i + 1]?.x0 ?? Infinity) - 4, want = b.x1 + (width.get(b.ids[0]) ?? 0) + 8;
    if (want <= room) { bar.label = true; bar.hit1 = want; }
  }));
  return { bars, lanes: lanes.length };
}

/** Whether a track's events had to be run together into blocks somewhere. */
const crowded = (bars: TLBar[]) => bars.some((b) => b.ids.length > 1);

/** The tracks one under another from `top`: where each lies and what it holds. Returns them and the height of them all. */
export function layoutTracks(events: TLEvent[], tracks: Array<{ id: string; folded: boolean }>, top = 0, room = 0): { tracks: TLTrack[]; height: number } {
  const by = new Map<string, TLEvent[]>();
  for (const e of events) { const l = by.get(e.track); if (l) l.push(e); else by.set(e.track, [e]); }
  const laid = tracks.map((t) => (t.folded ? null : layoutTrack(by.get(t.id) ?? [])));
  // (D518, scale-5) The room left under the tracks goes, lane by lane, to the crowded ones, so fewer events run together.
  let spare = Math.floor((room - laid.reduce((h, l, i) => h + (l ? Math.max(1, l.lanes) * LANE + TRACK_PAD : tracks[i] ? FOLDED : 0), 0)) / LANE);
  const busy = laid.map((l, i) => (l && crowded(l.bars) ? i : -1)).filter((i) => i >= 0);
  if (spare > 0 && busy.length) {
    const each = Math.floor(spare / busy.length);
    for (const i of busy) {
      if (each < 1) break;
      const more = layoutTrack(by.get(tracks[i].id) ?? [], MAX_LANES + each);
      spare -= more.lanes - laid[i]!.lanes;
      laid[i] = more;
    }
  }
  const out: TLTrack[] = [];
  let y = top;
  tracks.forEach((t, i) => {
    const evs = by.get(t.id) ?? [];
    const l = laid[i];
    if (!l) {
      out.push({ id: t.id, y, height: FOLDED, folded: true, bars: [], marks: evs.map((e) => e.x0).sort((a, b) => a - b), count: evs.length });
      y += FOLDED;
      return;
    }
    const height = Math.max(1, l.lanes) * LANE + TRACK_PAD;
    out.push({ id: t.id, y, height, folded: false, bars: l.bars, marks: [], count: evs.length });
    y += height;
  });
  return { tracks: out, height: y - top };
}

/** (D669) A planned event: the row it was put in, and how much of its name there is room for. */
export interface PlannedEvent { id: string; x0: number; x1: number; labelW: number; row: number }
export interface PlannedBar { ids: string[]; x0: number; x1: number; lane: number; /** Where its name ends: within it, or after it. */ hit1: number }
/** An event with its name: where it ends, the name inside it where it fits, else after it. */
const namedEnd = (e: { x0: number; x1: number; labelW: number }): number => (e.x1 - e.x0 > e.labelW + 8 ? e.x1 : e.x1 + e.labelW + 8);
const wide = <T extends { x0: number; x1: number }>(e: T): T => ({ ...e, x1: Math.max(e.x1, e.x0 + MIN_BAR) });
/** The row nearest to the one asked for (that one, those below it, those above it) with room from x0 to x1; none has: -1. */
export function freeRow(bars: Array<{ lane: number; x0: number; hit1: number }>, x0: number, x1: number, want: number, rows: number): number {
  const free = (r: number) => !bars.some((b) => b.lane === r && b.x0 < x1 + 4 && b.hit1 > x0 - 4), from = Math.max(0, Math.min(want, rows - 1));
  for (let r = from; r < rows; r++) if (free(r)) return r;
  for (let r = from - 1; r >= 0; r--) if (free(r)) return r;
  return -1;
}
/** How many rows planned events take, packed with their names. */
export function plannedRows(events: PlannedEvent[]): number {
  const ends: number[] = [];
  for (const e of events.map(wide).sort((a, b) => a.x0 - b.x0)) { const r = ends.findIndex((x) => x < e.x0 - 4); ends[r < 0 ? ends.length : r] = namedEnd(e); }
  return ends.length;
}
/**
 * Planned events in rows of their own under the tracks: each in the row it was put in, or in the next one with room for it
 * and its name (those given first stay). No row has: in one with room for itself, the name before it cut short. Not even
 * that: joined with what is there.
 */
export function layoutPlanned(events: PlannedEvent[], rows: number): PlannedBar[] {
  const bars: PlannedBar[] = [], alone = () => bars.map((b) => ({ ...b, hit1: b.x1 }));
  for (const e of events.map(wide)) {
    const end = namedEnd(e), named = freeRow(bars, e.x0, end, e.row, rows), lane = named >= 0 ? named : freeRow(alone(), e.x0, e.x1, e.row, rows);
    bars.push({ ids: [e.id], x0: e.x0, x1: e.x1, lane: lane >= 0 ? lane : Math.max(0, Math.min(e.row, rows - 1)), hit1: end });
  }
  const out: PlannedBar[] = [];
  for (const b of bars.sort((p, q) => p.lane - q.lane || p.x0 - q.x0)) {
    const last = out[out.length - 1];
    if (last?.lane !== b.lane) { out.push(b); continue; }
    if (b.x0 < last.x1) { last.ids.push(...b.ids); last.x1 = last.hit1 = Math.max(last.x1, b.x1); continue; }
    last.hit1 = Math.max(last.x1, Math.min(last.hit1, b.x0 - 4));
    out.push(b);
  }
  return out;
}

/** The bar at a place, if any. */
export function barAt(tracks: TLTrack[], x: number, y: number): { track: TLTrack; bar: TLBar; holder?: TLBar } | null {
  for (const t of tracks) {
    if (t.folded || y < t.y || y >= t.y + t.height) continue;
    for (const b of t.bars) {
      const by = t.y + 3 + b.lane * LANE;
      if (!(y >= by && y <= by + BAR && x >= b.x0 && x <= b.hit1)) continue;
      // (One inside it first: the last drawn, on top.)
      const kid = b.kids && [...b.kids].reverse().find((k) => x >= k.x0 - 1 && x <= k.x1 + 1);
      return kid ? { track: t, bar: kid, holder: b } : { track: t, bar: b };
    }
  }
  return null;
}

/** A value drawn to the nearest of some values (in order) when within `tolerance` of it; else as it is. */
export function snap(value: number, sorted: number[], tolerance: number): number {
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] < value) lo = mid + 1; else hi = mid; }
  let best = value, d = tolerance;
  for (const c of [sorted[lo - 1], sorted[lo]]) if (c !== undefined && Math.abs(c - value) <= d) { best = c; d = Math.abs(c - value); }
  return best;
}
