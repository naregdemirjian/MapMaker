// Borders of a country's or a group's own (D7001): which look each stretch of border is drawn in. The strongest first:
// the special border of the two countries, one of the two's own (the one set last), their groups' own, the layer's.
import { bordersMove, ownBorderOf, pairKey, plainBorder, type BorderStyle, type LayerBorders, type OwnBorder } from './border-look.ts';

interface Row { id: string; style?: string; group_id?: string | null }
const cache = new WeakMap<object, { border: OwnBorder | null; coast: OwnBorder | null } | null>();
function ownOf(row: { style?: string } | undefined): { border: OwnBorder | null; coast: OwnBorder | null } | null {
  // (Most have none: told by the words alone, without reading the whole style.)
  if (!row?.style || !(row.style.includes('"border"') || row.style.includes('"coast"'))) return null;
  const kept = cache.get(row);
  if (kept !== undefined) return kept;
  let out: { border: OwnBorder | null; coast: OwnBorder | null } | null = null;
  try { const s = JSON.parse(row.style) as Record<string, unknown>, border = ownBorderOf(s.border), coast = ownBorderOf(s.coast); if (border || coast) out = { border, coast }; } catch { out = null; }
  cache.set(row, out);
  return out;
}

export interface OwnBorders {
  /** The look of the border between two countries (null: a plain line of the layer). */
  between(a: string, b: string): BorderStyle | null;
  /** The look of a country's edge against nobody. */
  open(owner: string): BorderStyle | null;
  /** The countries with a coast of their own (or their group's), by its look. */
  coasts: Array<{ style: BorderStyle; owners: Set<string> }>;
  /** Tells one set of looks from another. */
  key: string;
}

/** The own borders of a layer's countries; null where there are none, and the layer is drawn as it always was. */
export function ownBordersOf(owners: Iterable<string>, entity: (id: string) => Row | undefined, group: (id: string) => { style?: string } | undefined, layer: LayerBorders | null): OwnBorders | null {
  const own = new Map<string, OwnBorder>(), grp = new Map<string, OwnBorder>(), coast = new Map<string, OwnBorder>();
  for (const id of owners) {
    const e = entity(id), mine = ownOf(e), theirs = e?.group_id ? ownOf(group(e.group_id)) : null;
    if (mine?.border) own.set(id, mine.border);
    if (theirs?.border) grp.set(id, theirs.border);
    const c = mine?.coast ?? theirs?.coast;
    if (c) coast.set(id, c);
  }
  const pairs = new Map((layer?.pairs ?? []).filter((p) => p.own).map((p) => [pairKey(p.a, p.b), p.style]));
  if (!own.size && !grp.size && !coast.size && !pairs.size) return null;
  const last = (m: Map<string, OwnBorder>, a: string, b: string) => { const x = m.get(a), y = m.get(b); return x && y ? (y.set > x.set ? y : x) : x ?? y; };
  const groups = new Map<string, { style: BorderStyle; owners: Set<string> }>();
  for (const [id, c] of coast) { const { set: _set, ...style } = c, k = JSON.stringify(style), g = groups.get(k); if (g) g.owners.add(id); else groups.set(k, { style, owners: new Set([id]) }); }
  return {
    between: (a, b) => pairs.get(pairKey(a, b)) ?? last(own, a, b) ?? last(grp, a, b) ?? layer?.between ?? null,
    open: (o) => coast.get(o) ?? layer?.coast ?? null,
    coasts: [...groups.values()],
    key: JSON.stringify([layer, [...pairs], [...own], [...grp], [...coast]]),
  };
}

/** Whether any of a layer's countries has a border that moves on its own. */
export function ownBordersMove(owners: Iterable<string>, entity: (id: string) => Row | undefined, group: (id: string) => { style?: string } | undefined): boolean {
  for (const id of owners) {
    const e = entity(id);
    for (const x of [ownOf(e), e?.group_id ? ownOf(group(e.group_id)) : null]) if (x && bordersMove({ between: x.border, coast: x.coast, pairs: [] })) return true;
  }
  return false;
}

/** A look as drawn: null where it is the layer's plain line. */
export const drawnBorder = (s: BorderStyle | null): BorderStyle | null => (plainBorder(s) ? null : s);
