// What stays in sight in Plan is looked at, never changed (D666): the Timeline, its groups, the table and the outline show
// the project, and only what is marked as looking works there: finding, folding, sorting, the zoom, what is shown, the date.
// The mark is `data-looks` on a control, or on what holds it ("no": not this one in it; "all": it knows Plan itself).
import { planning } from './turn.ts';

/** Is what the mouse is on at rest in Plan, for this kind of press? */
export function atRest(t: Element | null, kind: string): boolean {
  if (!t?.closest?.('.at-rest')) return false;
  const looks = t.closest('[data-looks]')?.getAttribute('data-looks');
  if (looks === 'all') return false;
  return looks == null || looks === 'no' || !/^(pointerdown|mousedown|click)$/.test(kind);
}

if (typeof window !== 'undefined') {
  const hold = (e: Event) => {
    if (!planning() || !atRest(e.target as Element | null, e.type)) return;
    e.stopImmediatePropagation();
    // (The mouse's own menu, and a thing dragged off, are Work's too.)
    if (e.type === 'contextmenu' || e.type === 'dragstart' || e.type === 'drop') e.preventDefault();
  };
  for (const k of ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu', 'dragstart', 'drop']) window.addEventListener(k, hold, true);
}
