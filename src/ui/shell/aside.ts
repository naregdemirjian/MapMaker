// The Timeline page's own arrangement (D659, D685): the small map stands in the timeline's corner, and the column beside
// it, the page of what is chosen, is there only while something is, so that the events have the width until then.
import { useSyncExternalStore } from 'react';
import { store } from '../store.ts';
import { holderOf, holds, visiblePanels, VIEWER, type DockNode, type DockStack, type PanelId } from './dock.ts';

const onPage = (): boolean => store.pageNow() === 'timeline' && !store.onStarMap;
/** The small map belongs in the timeline's corner: on the Timeline page, where it has no panel of its own. */
export const mapInCorner = (): boolean => onPage() && !holderOf(store.dockNow(), VIEWER);
/**
 * Whether a part of the layout holds the map: its panel, or the timeline it stands in the corner of. On Charts (D691) the
 * chart, what the others stand round there: a small map beside it is one of them.
 */
export const holdsMap = (n: DockNode): boolean => (store.pageNow() === 'charts' ? holds(n, 'story-line') : holds(n, VIEWER) || (holds(n, 'timeline') && mapInCorner()));

// ---- whether the timeline has room for that corner (it says so itself: arranged low, it has not)
let room = true;
const listeners = new Set<() => void>();
export function cornerHasRoom(has: boolean): void { if (has !== room) { room = has; for (const f of listeners) f(); } }
export const useCornerRoom = (): boolean => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => room);
/** Whether the small map is folded away (the Window menu's Small map). */
export const cornerShut = (): boolean => store.groupShut(VIEWER);
/** Whether the timeline shows it in its corner just now, if it has the room. */
export const cornerWanted = (): boolean => mapInCorner() && !cornerShut() && visiblePanels(store.dockNow()).includes('timeline');

// ---- the column of what is chosen
const isColumn = (n: DockNode): n is DockStack => n.kind === 'stack' && !n.folded && n.size > 0 && (n.active === 'properties' || n.active === 'looks');
const anyChosen = (): boolean => !!store.selection || !!store.multi || !!store.designAll;
/** (Beside the events alone, where nothing moves when it comes.) */
const comesAndGoes = (): boolean => onPage() && !store.asideAsked && holderOf(store.dockNow(), 'timeline')?.active === 'timeline';
/** Whether a part of a row is out of sight just now: that column, with nothing chosen. */
export const asideAway = (n: DockNode): boolean => isColumn(n) && comesAndGoes() && !anyChosen();
/** Whether it is there for what is chosen alone: its × lets go of that. */
export const asideHere = (n: DockNode): boolean => isColumn(n) && comesAndGoes() && anyChosen();
export const letAsideGo = (): void => store.set({ selection: null, multi: null, designAll: null, asideAsked: false });
/** Whether a panel is seen: its tab in front, and its group not out of sight. */
export function panelSeen(id: PanelId): boolean { const l = store.dockNow(), h = holderOf(l, id); return !!h && visiblePanels(l).includes(id) && !('kind' in h && asideAway(h)); }

/** (Pixels.) How much of the timeline's width stands under what comes and goes beside it: that column, and in Plan the notes. */
export function asideWidth(): number {
  if (!onPage()) return 0;
  let w = 0;
  for (const el of document.querySelectorAll<HTMLElement>('.dock-cell.aside, .notes-cell')) if (el.offsetWidth) w += el.offsetWidth + EDGE;
  return w;
}
/** The line between two columns. */
const EDGE = 4;
