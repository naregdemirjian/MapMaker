// (flatcity-42, D574) The small bar beside what is chosen on a flat map: what kind of thing it is, and where the bar
// stands (pure: the bar itself is ui/components/FlatChosenBar.tsx).
import type { Thing } from '../domain/flat.ts';
import { roadClass, coverOf, buildingClass, nameKind } from '../domain/flat-things.ts';

/** How far one press of a turn button turns (the Properties' Turn by starts at the same). */
export const BAR_TURN = 15;
/** The bar's height and the gap to what it stands under (pixels). */
const BAR_H = 30, GAP = 18;

/** How far a press on the bar may wander and still be a click on it, px. */
const CLICK_PX = 5;
/**
 * (D8057) The bar stands where the next building is often begun: with a pen in hand, a drag begun on the bar goes on to
 * the map from where it began (the bar's buttons take clicks only); the middle button's drag always does.
 */
export function dragToMap(from: PointerEvent, map: HTMLElement | null, pen: boolean): void {
  if (!map || !(from.button === 1 || (from.button === 0 && pen))) return;
  const move = (e: PointerEvent) => {
    if (e.pointerId !== from.pointerId || Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) < CLICK_PX) return;
    stop();
    map.dispatchEvent(new PointerEvent('pointerdown', from));
  };
  const stop = () => { removeEventListener('pointermove', move, true); removeEventListener('pointerup', stop, true); removeEventListener('pointercancel', stop, true); };
  addEventListener('pointermove', move, true); addEventListener('pointerup', stop, true); addEventListener('pointercancel', stop, true);
}

/** The kind a thing has, as its kind chooser in the settings sets it (null: a thing whose kind is not chosen so). */
export function kindOf(t: Thing): { block: 'road' | 'area' | 'building' | 'name'; prop: 'cls' | 'cover' | 'nk'; value: string; label: string } | null {
  if (t.kind === 'road') return { block: 'road', prop: 'cls', value: roadClass(t.props.cls).id, label: 'Change the road' };
  if (t.kind === 'area') return { block: 'area', prop: 'cover', value: coverOf(t.props.cover).id, label: 'Change the land' };
  if (t.kind === 'building') return { block: 'building', prop: 'cls', value: buildingClass(t.props.cls).id, label: 'Change the building' };
  if (t.kind === 'name') return { block: 'name', prop: 'nk', value: nameKind(t.props.nk).id, label: 'Change the name' };
  return null;
}

/**
 * Where the bar stands: its middle under the middle of what is chosen (clear of the size handle at its lower right);
 * over it, above its turn handle, when there is no room below; never off the map (`barW`: about how wide the bar is).
 */
export function barPlace(box: readonly [number, number, number, number], w: number, h: number, barW: number): { middle: number; top: number } {
  const below = box[3] + GAP, above = box[1] - GAP - BAR_H - 30;
  const top = below + BAR_H <= h - 4 ? below : above >= 4 ? above : Math.max(4, Math.min(h - BAR_H - 4, below));
  const middle = Math.max(4 + barW / 2, Math.min(w - barW / 2 - 4, (box[0] + box[2]) / 2));
  return { middle, top };
}

