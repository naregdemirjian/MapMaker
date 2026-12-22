// Rows of the Library carried onto a group (D7009), or anywhere in the list of one that is open (D7010): one, or all that
// are chosen and marked; a group into another; onto "In no group" out of theirs. The list moves on where they are held at
// its edge, and a folded group they are held on opens. Escape lets them go where they were.
import type { PointerEvent as ReactPointerEvent } from 'react';
import { store } from './store.ts';
import { groupOf, whyNotInto, type GroupThing } from '../domain/group-commands.ts';
import { putInGroup, thingsWords } from './group-things.ts';

/** The group at a point of the page: its own row, or the row of what stands in its list ('': none); `el`: what is marked for it. */
export function groupAt(x: number, y: number): { el: Element; id: string } | null {
  const el = document.elementFromPoint(x, y)?.closest('[data-drop^="group:"], [data-into]');
  if (!el) return null;
  const drop = el.getAttribute('data-drop'), id = drop?.startsWith('group:') ? drop.slice(6) : el.getAttribute('data-into')!;
  return { el: el.closest('.library-rows')?.querySelector(`[data-drop="group:${CSS.escape(id)}"]`) ?? el, id };
}

export function startThingsDrag(things: GroupThing[], ev: ReactPointerEvent<HTMLElement>): void {
  if (ev.button !== 0 || !things.length) return;
  const src = ev.currentTarget, pid = ev.pointerId, x0 = ev.clientX, y0 = ev.clientY, box = src.closest<HTMLElement>('.library-rows');
  let ghost: HTMLDivElement | null = null, marked: Element | null = null, at: { x: number; y: number } = { x: x0, y: y0 }, turn = 0, held: string | null = null, opens = 0;
  const mark = (el: Element | null) => { if (marked === el) return; marked?.classList.remove('effect-here'); marked = el; el?.classList.add('effect-here'); };
  const target = () => {
    const w = store.world!, t = groupAt(at.x, at.y);
    return !t || whyNotInto(w, things, t.id) || things.every((x) => groupOf(w, x) === t.id) ? null : t;
  };
  /** Held on a folded group: it opens. */
  const hold = () => {
    const el = document.elementFromPoint(at.x, at.y)?.closest('[data-opens]'), fold = el && el !== src ? el.getAttribute('data-opens') : null;
    if (fold === held) return;
    held = fold; window.clearTimeout(opens);
    if (fold) opens = window.setTimeout(() => { if (ghost && held === fold) { held = null; store.toggleCollapsed(fold); requestAnimationFrame(show); } }, 700);
  };
  const show = () => {
    if (!ghost) return;
    const t = target(), w = store.world!;
    mark(t?.el ?? null);
    hold();
    ghost.textContent = `${thingsWords(w, things)}${t ? ` → ${w.get('entity_group', t.id)?.name ?? 'no group'}` : ''}`;
    ghost.classList.toggle('none', !t);
  };
  const scroll = () => {
    const r = box?.getBoundingClientRect();
    if (box && r && at.x >= r.left && at.x <= r.right) { const by = at.y < r.top + 28 ? -8 : at.y > r.bottom - 28 ? 8 : 0; if (by) { box.scrollTop += by; show(); } }
    turn = requestAnimationFrame(scroll);
  };
  const move = (e: PointerEvent) => {
    at = { x: e.clientX, y: e.clientY };
    if (!ghost) {
      if (Math.hypot(at.x - x0, at.y - y0) < 5) return;
      ghost = document.createElement('div');
      ghost.className = 'effect-ghost';
      ghost.setAttribute('data-testid', 'things-ghost');
      document.body.appendChild(ghost);
      document.body.classList.add('effect-dragging');
      window.getSelection()?.removeAllRanges();
      turn = requestAnimationFrame(scroll);
    }
    ghost.style.left = `${at.x + 14}px`; ghost.style.top = `${at.y + 12}px`;
    show();
  };
  const finish = (drop: boolean) => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); window.removeEventListener('keydown', key, true);
    cancelAnimationFrame(turn); window.clearTimeout(opens);
    try { src.releasePointerCapture(pid); } catch { /* already released */ }
    if (!ghost) return;
    const t = drop ? target() : null;
    ghost.remove(); document.body.classList.remove('effect-dragging'); mark(null);
    // (Let go: no press of the row it was dragged from.)
    const stop = (c: Event) => c.stopImmediatePropagation();
    window.addEventListener('click', stop, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
    if (t) putInGroup(things, t.id, true);
  };
  const up = (e: PointerEvent) => { at = { x: e.clientX, y: e.clientY }; finish(true); };
  const cancel = () => finish(false);
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); } };
  src.setPointerCapture(pid);
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel); window.addEventListener('keydown', key, true);
}
