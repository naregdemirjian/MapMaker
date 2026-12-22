// The Library's rows (D7004, D7009), worked out apart from their drawing: the parts of the whole map's look, then
// everything of the project in one of three orders: by the user's own groups, by kind, or by the looks it wears. A
// search gives one list, the same in every order. Only names are read here: what a row shows is read when it is drawn.
export type LibraryOrder = 'groups' | 'kinds' | 'looks';
/** Something of the project: a country, a city, an area …; `strike`: a disaster. */
export interface LibraryThing { on: 'entity' | 'feature' | 'disaster'; id: string; name: string; kind: string; /** The user's words on it, and names it had: found too. */ note?: string; also?: string[] }
export interface LibraryLook { id: string; name: string; kind: string; note?: string; group?: string }
export interface LibraryKind { id: string; name: string; /** "1 country", "41 countries". */ words: (n: number) => string; looks: LibraryLook[]; things: LibraryThing[] }
/** A group in its place: groups in it follow it, further in. */
export interface LibraryGroup { id: string; name: string; note: string; depth: number; things: LibraryThing[]; looks: LibraryLook[] }
/** All there is, whatever the order. `worn`: the looks a thing wears, and whether something is set on it by hand (asked only for the order by looks). */
export interface LibrarySource { whole: Array<{ id: string; name: string; note: string }>; kinds: LibraryKind[]; groups: LibraryGroup[]; grouped: ReadonlySet<string>; worn: (t: LibraryThing) => { looks: string[]; byHand: boolean } }

/** (`into`: the group whose list a row stands in, '' that of none: what is let go on it goes there. `all`: the things under a heading; `away`: those a folded group hides.) */
export type LibraryRow =
  | { row: 'head'; id: string; name: string; depth: number; /** The key it folds by (none: it does not). */ fold?: string; open: boolean; count?: number; drop?: string; into?: string; all?: LibraryThing[] }
  | { row: 'whole'; id: string; name: string; note: string }
  | { row: 'group'; id: string; name: string; depth: number; fold?: string; open: boolean; count: number; note: string; away?: LibraryThing[] }
  | { row: 'look'; id: string; name: string; depth: number; look: LibraryLook; fold?: string; open: boolean; into?: string }
  | { row: 'thing'; id: string; name: string; depth: number; thing: LibraryThing; /** The look it stands under. */ under?: string; into?: string }
  | { row: 'words'; id: string; name: string };

export const ROW = 32;
/** A group with more than this in it shows it under the headings of its kinds. */
export const MANY = 30;
/** Who wears a look, in words: "7 changes", "1 shot", "whole map". `short`: the first of them alone, for a narrow list. */
export function wornBy(at: Array<{ on: string }>, one: string, many: string, short = false): string {
  const n = (on: string, a: string, b: string) => { const k = at.filter((x) => x.on === on).length; return k ? [`${k} ${k === 1 ? a : b}`] : []; };
  const all = [...n('event', one, many), ...n('shot', 'shot', 'shots'), ...(at.some((x) => x.on === 'project') ? ['the whole map'] : [])];
  return (short ? all[0]?.replace('the ', '') : all.join(', ')) || 'not used';
}
/** (D7010) The key a group folds by in the Library: folded until it is opened, or was just made there. */
export const groupFold = (id: string): string => `lib:grp:${id}`;
const wordsOf = (search: string) => search.toLowerCase().split(/\s+/).filter(Boolean);
/** Whether every word of a search is somewhere in one of these. */
export function answers(search: string, ...texts: Array<string | undefined>): boolean {
  const all = texts.map((t) => t?.toLowerCase() ?? '');
  return wordsOf(search).every((x) => all.some((t) => t.includes(x)));
}

/** The rows of the Library. `shut`: whether something that folds is folded, by its key and how it is at first. */
export function libraryRows(src: LibrarySource, by: LibraryOrder, search: string, shut: (key: string, first: boolean) => boolean): { rows: LibraryRow[]; found: LibraryThing[] } {
  const out: LibraryRow[] = [];
  let into: string | undefined;
  const at = () => (into === undefined ? {} : { into });
  const thing = (t: LibraryThing, depth: number) => out.push({ row: 'thing', id: t.id, name: t.name, depth, thing: t, ...at() });
  const look = (l: LibraryLook, depth: number) => out.push({ row: 'look', id: l.id, name: l.name, depth, look: l, open: false, ...at() });
  const head = (id: string, name: string, depth: number, count: number | undefined, fold: string | undefined, first = false, things?: LibraryThing[], drop?: string): boolean => {
    const open = !fold || !shut(fold, first);
    out.push({ row: 'head', id, name, depth, open, ...(fold ? { fold } : {}), ...(count === undefined ? {} : { count }), ...(drop === undefined ? {} : { drop }), ...at(), ...(things ? { all: things } : {}) });
    return open;
  };

  if (wordsOf(search).length) {
    const whole = src.whole.filter((x) => answers(search, x.name)), groups = src.groups.filter((g) => answers(search, g.name, g.note));
    if (whole.length) { head('whole', 'The whole map', 0, undefined, undefined); for (const x of whole) out.push({ row: 'whole', ...x }); }
    if (groups.length) { head('groups', 'Groups', 0, groups.length, undefined); for (const g of groups) out.push({ row: 'group', id: g.id, name: g.name, depth: 0, open: false, count: sizeOf(src, g), note: g.note }); }
    const looks = src.kinds.flatMap((k) => k.looks).filter((l) => answers(search, l.name, l.note)), found: LibraryThing[] = [];
    if (looks.length) { head('looks', 'Looks', 0, looks.length, undefined); for (const l of looks) look(l, 0); }
    for (const k of src.kinds) {
      const list = k.things.filter((t) => answers(search, t.name, t.note, ...(t.also ?? [])));
      if (!list.length) continue;
      head(k.id, k.name, 0, list.length, undefined, false, list);
      for (const t of list) { thing(t, 0); found.push(t); }
    }
    if (!out.length) out.push({ row: 'words', id: 'nothing', name: 'Nothing is called that.' });
    return { rows: out, found };
  }

  if (src.whole.length && head('whole', 'The whole map', 0, undefined, 'lib:whole')) for (const x of src.whole) out.push({ row: 'whole', ...x });
  if (by === 'groups') {
    let folded = Infinity;
    const place = new Map(src.kinds.map((k, i) => [k.id, i]));
    /** What is in a group: under its kinds' headings, folded, where there is much of it. */
    const inside = (key: string, things: LibraryThing[], looks: LibraryLook[], depth: number) => {
      const deeper = looks.length > MANY ? 1 : 0;
      if (!deeper || head(`${key}:looks`, 'Looks', depth, looks.length, `lib:${key}:looks`, true)) for (const l of looks) look(l, depth + deeper);
      if (things.length <= MANY) { for (const t of things) thing(t, depth); return; }
      const kinds = [...new Set(things.map((t) => t.kind))].sort((a, b) => (place.get(a) ?? 99) - (place.get(b) ?? 99));
      for (const k of kinds) { const list = things.filter((t) => t.kind === k); if (head(`${key}:${k}`, src.kinds.find((x) => x.id === k)?.name ?? k, depth, list.length, `lib:${key}:${k}`, true, list)) for (const t of list) thing(t, depth + 1); }
    };
    src.groups.forEach((g, i) => {
      if (g.depth > folded) return;
      folded = Infinity;
      const within = under(src, i), holds = g.things.length + g.looks.length > 0 || within.length > 1, fold = groupFold(g.id), open = holds && !shut(fold, true);
      out.push({ row: 'group', id: g.id, name: g.name, depth: g.depth, open, count: sizeOf(src, g), note: g.note, ...(holds ? { fold } : {}), ...(holds && !open ? { away: within.flatMap((x) => x.things) } : {}) });
      if (!open) { folded = g.depth; return; }
      into = g.id;
      inside(g.id, g.things, g.looks, g.depth + 1);
    });
    into = '';
    const things = src.kinds.flatMap((k) => k.things).filter((t) => !src.grouped.has(t.id)), looks = src.kinds.flatMap((k) => k.looks).filter((l) => !l.group);
    if (things.length + looks.length && head('loose', src.groups.length ? 'In no group' : 'Everything', 0, things.length + looks.length, 'lib:loose', false, things, 'group:')) inside('loose', things, looks, 1);
    return { rows: out, found: [] };
  }
  for (const k of src.kinds) {
    if (!k.looks.length && !k.things.length) continue;
    if (by === 'kinds') {
      // (With looks of one's own they stand open under it, its things folded; without, the heading itself folds the things.)
      if (!k.looks.length) { if (head(k.id, k.name, 0, k.things.length, `lib:${k.id}`, true, k.things)) for (const t of k.things) thing(t, 1); continue; }
      if (!head(k.id, k.name, 0, k.things.length || undefined, `lib:open:${k.id}`, false, k.things)) continue;
      for (const l of k.looks) look(l, 0);
      if (k.things.length && head(`${k.id}-things`, k.words(k.things.length), 1, undefined, `lib:${k.id}`, true, k.things)) for (const t of k.things) thing(t, 2);
      continue;
    }
    if (!head(`by-${k.id}`, k.name, 0, k.things.length || undefined, `lib:open:${k.id}`, false, k.things)) continue;
    const wear = new Map<string, LibraryThing[]>(), hand: LibraryThing[] = [], plain: LibraryThing[] = [];
    for (const t of k.things) {
      const { looks, byHand } = src.worn(t);
      for (const l of looks) { const of = wear.get(l); if (of) of.push(t); else wear.set(l, [t]); }
      if (!looks.length) (byHand ? hand : plain).push(t);
    }
    for (const l of k.looks) {
      const of = wear.get(l.id) ?? [], fold = `lib:worn:${l.id}`, open = of.length > 0 && !shut(fold, true);
      out.push({ row: 'look', id: l.id, name: l.name, depth: 0, look: l, open, ...(of.length ? { fold } : {}) });
      if (open) for (const t of of) out.push({ row: 'thing', id: t.id, name: t.name, depth: 2, thing: t, under: l.id });
    }
    if (hand.length && head(`hand-${k.id}`, 'Set by hand', 1, hand.length, `lib:hand:${k.id}`, true, hand)) for (const t of hand) thing(t, 2);
    if (plain.length && head(`plain-${k.id}`, 'As the whole map', 1, plain.length, `lib:plain:${k.id}`, true, plain)) for (const t of plain) thing(t, 2);
  }
  return { rows: out, found: [] };
}
/** A group (by its place) and the groups in it. */
function under(src: LibrarySource, i: number): LibraryGroup[] {
  let end = i + 1;
  while (end < src.groups.length && src.groups[end].depth > src.groups[i].depth) end++;
  return src.groups.slice(i, end);
}
/** How many things and looks are in a group and in the groups in it. */
const sizeOf = (src: LibrarySource, g: LibraryGroup): number => under(src, src.groups.indexOf(g)).reduce((n, x) => n + x.things.length + x.looks.length, 0);
/** Which rows are in view, a few more on either side. */
export const seen = (count: number, top: number, height: number): [number, number] => [Math.max(0, Math.floor(top / ROW) - 4), Math.min(count, Math.ceil((top + height) / ROW) + 4)];
