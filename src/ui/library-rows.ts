// The Library's rows (D7004), worked out apart from their drawing: headings, the parts of the whole map's look, and the
// looks with names of each kind there is. Another kind of look is another `LibraryKind`; nothing else changes.
import type { NamedLook } from '../domain/looks-store.ts';

export type LibraryRow =
  | { row: 'head'; id: string; name: string }
  | { row: 'whole'; id: string; name: string; note: string }
  | { row: 'look'; id: string; name: string; note: string; full: string; kind: string; look: NamedLook }
  | { row: 'words'; id: string; name: string };
/** A kind of look as the Library lists it: its heading, its looks, how many wear each in words, and what to say while there is none. */
export interface LibraryKind { id: string; name: string; looks: NamedLook[]; worn: (id: string, short: boolean) => string; none: string }

export const ROW = 32;
/** Who wears a look, in words: "7 changes", "1 shot", "whole map". `short`: the first of them alone, for a narrow list. */
export function wornBy(at: Array<{ on: string }>, one: string, many: string, short = false): string {
  const n = (on: string, a: string, b: string) => { const k = at.filter((x) => x.on === on).length; return k ? [`${k} ${k === 1 ? a : b}`] : []; };
  const all = [...n('event', one, many), ...n('shot', 'shot', 'shots'), ...(at.some((x) => x.on === 'project') ? ['the whole map'] : [])];
  return (short ? all[0]?.replace('the ', '') : all.join(', ')) || 'not used';
}

/** The rows that answer a search (every word of it somewhere in the name), each under its heading. */
export function libraryRows(whole: Array<{ id: string; name: string; note: string }>, kinds: LibraryKind[], search: string): LibraryRow[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean), found = (name: string) => words.every((x) => name.toLowerCase().includes(x)), out: LibraryRow[] = [];
  const parts = whole.filter((x) => found(x.name));
  if (parts.length) out.push({ row: 'head', id: 'whole', name: 'The whole map' }, ...parts.map((x): LibraryRow => ({ row: 'whole', ...x })));
  for (const k of kinds) {
    const looks = k.looks.filter((l) => found(l.name));
    if (looks.length) out.push({ row: 'head', id: k.id, name: k.name }, ...looks.map((l): LibraryRow => ({ row: 'look', id: l.id, name: l.name, note: k.worn(l.id, true), full: k.worn(l.id, false), kind: k.id, look: l })));
    else if (!words.length) out.push({ row: 'head', id: k.id, name: k.name }, { row: 'words', id: `${k.id}-none`, name: k.none });
  }
  if (!out.length) out.push({ row: 'words', id: 'nothing', name: 'Nothing is called that.' });
  return out;
}
/** Which rows are in view, a few more on either side. */
export const seen = (count: number, top: number, height: number): [number, number] => [Math.max(0, Math.floor(top / ROW) - 4), Math.min(count, Math.ceil((top + height) / ROW) + 4)];
