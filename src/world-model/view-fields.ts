// How a map is seen is no step of Undo (D498).
//
// A flat or city map keeps three ticks with itself that only say how it is seen: the close-up, the heights (with their
// hour) and the tilt. They are kept in the map's settings, so that its pictures and exports show the same; but they are
// no part of its history. Before, each tick was a step: the first Ctrl+Z after one flipped the view instead of taking
// back the last change, though the tick itself says "Nothing on the map is changed".
//
// A project's steps are whole rows, before and after, and a step is only taken back onto the row it left. So the
// service treats these parts of a map's row as apart from the steps: a step neither sets them nor minds them
// (`carryView`), and a change of them alone is written without being a step. (The views kept on this computer, a
// planet map's Map or Terrain and a map of space's Orbits or Chart, need none of this: ui/map-views.ts.)

/**
 * The parts of a map's settings that say only how it is seen: [group, name]. (D3020) A galaxy's view from above too, made
 * once the map is open: a picture of what the map has, told to be of its shape or not used, and no change of the map.
 */
export const VIEW_FIELDS: ReadonlyArray<readonly [string, string]> = [['flat', 'close'], ['flat', 'heights'], ['flat', 'hour'], ['flat', 'tilt'], ['flat', 'view'], ['flat', 'town'], ['flat', 'townLook'], ['space', 'face']];

type Obj = Record<string, unknown>;
const parse = (settings: string): Obj | null => {
  try { const o: unknown = JSON.parse(settings); return o && typeof o === 'object' && !Array.isArray(o) ? o as Obj : null; } catch { return null; }
};
const group = (o: Obj, g: string): Obj | null => { const v = o[g]; return v && typeof v === 'object' && !Array.isArray(v) ? v as Obj : null; };

/** Deep, with the names in order: two settings written in another order are the same. */
function ordered(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(ordered);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v as Obj).sort().map((k) => [k, ordered((v as Obj)[k])]));
  return v;
}

/** How the map is seen, as its settings have it (a text to compare). */
export function viewOf(settings: string): string {
  const o = parse(settings);
  if (!o) return '';
  return JSON.stringify(VIEW_FIELDS.map(([g, k]) => { const v = group(o, g)?.[k]; return v === undefined ? null : v; }));
}

/** The settings `into` with how the map is seen taken from `current` (unchanged, the same text, when they agree). */
export function carryView(current: string, into: string): string {
  if (viewOf(current) === viewOf(into)) return into;
  const from = parse(current), to = parse(into);
  if (!from || !to) return into;
  for (const [g, k] of VIEW_FIELDS) {
    const v = group(from, g)?.[k], dst = group(to, g);
    if (v === undefined) { if (dst) delete dst[k]; }
    else if (dst) dst[k] = v;
    // (A map just made, its settings still to come in the same command: the view is set ahead of them.)
    else if (to[g] === undefined) to[g] = { [k]: v };
  }
  return JSON.stringify(to);
}

/** The same settings but for how the map is seen (and for the order they are written in). */
export function sameButView(a: string, b: string): boolean {
  if (a === b) return true;
  const x = parse(a), y = parse(b);
  if (!x || !y) return false;
  for (const o of [x, y]) for (const [g, k] of VIEW_FIELDS) { const grp = group(o, g); if (grp) delete grp[k]; }
  return JSON.stringify(ordered(x)) === JSON.stringify(ordered(y));
}

/** Does a change of a map's row change only how it is seen? */
export function onlyView(before: string, after: string): boolean {
  return before !== after && viewOf(before) !== viewOf(after) && sameButView(before, after);
}

interface Diff { table: string; before: unknown; after: unknown }
const settingsOf = (row: unknown): string | null => { const st = (row as { settings?: unknown } | null)?.settings; return typeof st === 'string' ? st : null; };
const idOf = (row: unknown): string => String((row as { id?: unknown } | null)?.id ?? '');
const butSettings = (row: unknown): string => JSON.stringify({ ...(row as object), settings: '' });

/**
 * A command's changes told apart, in their order: what only changes how a map is seen (`view`: written, no step of
 * Undo) and the rest (the step, which then leaves every view as it is). Most commands change no view: they come back
 * as they are. Where a row is changed more than once, its view is set once, at its first change, to what it is at
 * the end.
 */
export function splitView<D extends Diff>(diffs: D[]): Array<{ diff: D; view: boolean }> {
  // The maps whose view changes: as each was before its first change, and how it is seen after its last.
  const first = new Map<string, D>(), last = new Map<string, D>();
  for (const d of diffs) {
    if (d.table !== 'map_space' || settingsOf(d.before) === null || settingsOf(d.after) === null) continue;
    const id = idOf(d.after);
    if (!first.has(id)) first.set(id, d);
    last.set(id, d);
  }
  const to = new Map<string, string>();
  for (const [id, a] of first) {
    const now = settingsOf(last.get(id)!.after)!;
    if (viewOf(settingsOf(a.before)!) !== viewOf(now)) to.set(id, now);
  }
  const out: Array<{ diff: D; view: boolean }> = [];
  for (const d of diffs) {
    const id = d.table === 'map_space' && settingsOf(d.before) !== null && settingsOf(d.after) !== null ? idOf(d.after) : '', now = to.get(id);
    if (now === undefined) { out.push({ diff: d, view: false }); continue; }
    if (first.get(id) === d) {
      // (The only change of the row, and of its view alone: it goes as it is, written letter for letter as the app has it.)
      if (last.get(id) === d && butSettings(d.before) === butSettings(d.after) && sameButView(settingsOf(d.before)!, now)) { out.push({ diff: d, view: true }); continue; }
      out.push({ diff: { ...d, after: { ...(d.before as object), settings: carryView(now, settingsOf(d.before)!) } }, view: true });
    }
    const before = { ...(d.before as object), settings: carryView(now, settingsOf(d.before)!) }, after = { ...(d.after as object), settings: carryView(now, settingsOf(d.after)!) };
    if (JSON.stringify(before) !== JSON.stringify(after)) out.push({ diff: { ...d, before, after }, view: false });
  }
  return out;
}
