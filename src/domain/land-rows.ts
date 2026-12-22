// Which countries a timeline shows a row for, and in what order (D656, D677): the pinned first, then those of the map in view
// whose land changes in the years shown; the others in view wait behind "and N more". Which come first stays the same as the
// years move: those whose land changes the most in all the chapter (or the whole story).
import { compare, type Instant, NEG_INF } from '../core-time/index.ts';
import { holdersOf, type LandLedger } from './land-ledger.ts';

/** `view`: that hold land in view at any time of the years shown; `chosen`: the chosen and the pinned; `changing`: whose land changes; `all`; `none`. */
export const ROWS_OF = ['view', 'chosen', 'changing', 'all', 'none'] as const;
export type RowsOf = (typeof ROWS_OF)[number];

export interface RowsWanted {
  of: RowsOf;
  /** The parcels in view (null: not known yet; then every one counts). */
  inView: ((face: number) => boolean) | null;
  /** The years shown. */
  from: Instant; to: Instant;
  /** The years whose changes give the order: the chapter's, or the whole story's. */
  since: Instant; until: Instant;
  pinned: readonly string[]; chosen: readonly string[];
  /** By name, else by how much of their land changes. */
  byName?: (id: string) => string;
}

const inViewMemo = new WeakMap<LandLedger, { of: unknown; from: number; to: number; out: Set<string> }>();
/** Who holds land on some parcels at any time from one date to another. */
export function holdersIn(land: LandLedger, parcel: (face: number) => boolean, from: Instant, to: Instant): Set<string> {
  const had = inViewMemo.get(land);
  if (had && had.of === parcel && had.from === from.day && had.to === to.day) return had.out;
  const out = new Set<string>();
  for (const [face, held] of holdersOf(land)) {
    // (Its last holder begun by then, back to the one that held it as the years begin.)
    let any = false;
    for (let i = held.length - 1; i >= 0; i--) {
      if (compare(held[i].t, to) > 0) continue;
      const id = held[i].id;
      if (id && !out.has(id)) { if (!any && !parcel(face)) break; any = true; out.add(id); }
      if (compare(held[i].t, from) <= 0) break;
    }
  }
  inViewMemo.set(land, { of: parcel, from: from.day, to: to.day, out });
  return out;
}

const changedMemo = new WeakMap<LandLedger, Map<string, Map<string, number>>>();
/** How much land each country gained and lost in some years (none of what the starting map gave). */
export function changedIn(land: LandLedger, since: Instant, until: Instant): Map<string, number> {
  const key = `${since.day}:${since.ms}|${until.day}:${until.ms}`;
  let all = changedMemo.get(land);
  if (!all) changedMemo.set(land, (all = new Map()));
  let out = all.get(key);
  if (out) return out;
  if (all.size > 12) all.clear();
  all.set(key, (out = new Map()));
  for (const l of land.lines.values()) {
    let sum = 0;
    for (const m of l.marks) if (compare(m.t, NEG_INF) > 0 && compare(m.end, since) >= 0 && compare(m.t, until) <= 0) sum += m.gained + m.lost;
    if (sum > 0) out.set(l.id, sum);
  }
  return out;
}

/** The rows, and those that wait behind "and N more": in view, but their land stays as it is in the years shown. */
export function landRows(land: LandLedger, w: RowsWanted): { rows: string[]; more: string[] } {
  if (w.of === 'none') return { rows: [], more: [] };
  const known = (id: string) => land.lines.has(id), pinned = w.pinned.filter(known), chosen = w.chosen.filter(known), changed = changedIn(land, w.since, w.until);
  const all = w.of === 'chosen' ? [] : w.of === 'view' && w.inView ? [...holdersIn(land, w.inView, w.from, w.to)] : w.of === 'changing' ? [...changed.keys()] : [...land.lines.keys()];
  const first = new Set(pinned), rest = [...new Set([...all, ...chosen])].filter((id) => !first.has(id));
  const name = new Map(w.byName ? rest.map((id) => [id, w.byName!(id)]) : []);
  rest.sort((a, b) => (w.byName ? 0 : (changed.get(b) ?? 0) - (changed.get(a) ?? 0)) || (land.lines.get(b)!.most - land.lines.get(a)!.most) * (w.byName ? 0 : 1) || (name.get(a) ?? a).localeCompare(name.get(b) ?? b));
  const asked = new Set(chosen), now = w.of === 'view' ? changedIn(land, w.from, w.to) : changed, open = (id: string) => w.of !== 'view' || now.has(id) || asked.has(id);
  return { rows: [...pinned, ...rest.filter(open)], more: rest.filter((id) => !open(id)) };
}
