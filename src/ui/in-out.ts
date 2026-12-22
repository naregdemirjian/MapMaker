// (D684) The ways out of the app, and into it (components/InOut.tsx shows them as tabs).
import { store, type AppStore } from './store.ts';
import { command } from './commands.ts';

export type WayKind = 'export' | 'import';
/** `page`: it is a page of its own, not a window. */
interface Way { command: string; dialog?: string; page?: boolean; name: string; about: string }
const WAYS: Record<WayKind, Way[]> = {
  export: [
    { command: 'export-poster', dialog: 'poster', name: 'Poster', about: 'The map as it is seen now, as a picture of any size' },
    { command: 'data-export', dialog: 'data-export', name: 'Data', about: 'The map and the history as files other programs read' },
    { command: 'flat-send', dialog: 'flat-send', name: 'Drawing programs', about: 'The map in layers, for Photoshop, Illustrator, Inkscape, After Effects or a game' },
    { command: 'page-export', page: true, name: 'Shots', about: 'Presentation › Export: pictures and films of your shots' },
  ],
  import: [
    { command: 'import-borders', dialog: 'import-borders', name: 'Borders', about: 'Maps of borders from files' },
    { command: 'flat-bring', dialog: 'flat-bring', name: 'Drawings and data', about: 'Files as things of this map: roads, land, buildings, names, pictures' },
  ],
};
/** Those that can be used on the map viewed. */
export const waysNow = (kind: WayKind, s: AppStore = store): Way[] => WAYS[kind].filter((w) => command(w.command).enabled?.(s) ?? true);
const key = (kind: WayKind) => `mapmaker.${kind}`;
/** The way used last, where it can be used on this map; else the first that can. */
export function wayToOpen(kind: WayKind, s: AppStore = store): Way | undefined {
  const ways = waysNow(kind, s).filter((w) => !w.page), last = localStorage.getItem(key(kind));
  return ways.find((w) => w.command === last) ?? ways[0];
}
/** Its window was opened: it is the one to open next time. */
export const wayUsed = (kind: WayKind, command: string): void => localStorage.setItem(key(kind), command);
/** The window's title: with its ways as tabs, the kind alone. */
export const wayTitle = (kind: WayKind, own: string): string => (waysNow(kind).length > 1 ? (kind === 'export' ? 'Export' : 'Import') : own);
