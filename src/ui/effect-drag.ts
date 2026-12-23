// Dragging an effect out of the Effects panel (D238): a label follows the pointer naming what it would be given to; a
// country under it on the map is lit, a row of the lists or the Looks panel under it marked; let go there, the effect
// is given to it (one undo step). Escape, or letting go over nothing that takes it, gives it to nothing.
import type { PointerEvent as ReactPointerEvent } from 'react';
import { store } from './store.ts';
import { countryAtPage, shownMapView } from './components/MapView.tsx';
import { give, chosenTargets, targetsText, takesEffect, type Target } from './effects.ts';
import { strikeUnder, thingsUnder } from './look-press.ts';
import { changeSubject, stageShown } from './change-stage.ts';
import { strikeSubject, strikesChosen } from './strike-stage.ts';
import { putInGroup } from './group-things.ts';
import { groupAt } from './library-drag.ts';
import { heldWithin } from '../domain/groups.ts';
import { lookNamed } from '../domain/looks-store.ts';
import { kindWords } from '../domain/part-looks.ts';
import { openMenu } from './components/ContextMenu.tsx';
import type { EffectItem } from '../render-engine/effects-catalogue.ts';

function smallThingAt(x: number, y: number, item: EffectItem): Target | null {
  const shown = shownMapView(), r = document.querySelector('[data-testid=map-canvas]')?.getBoundingClientRect();
  if (!shown || shown.preview || !r || store.mode === 'present' || store.compare.on) return null;
  for (const u of thingsUnder(shown.view, [x - r.left, y - r.top])) {
    const o = u.opens.selection;
    if ((o?.kind === 'entity' || o?.kind === 'feature') && takesEffect(item, { kind: o.kind, id: o.id })) return { kind: o.kind, id: o.id };
  }
  return null;
}

/** (D7007) The nuclear strike at a place of the page, on the map. */
function strikeAt(x: number, y: number): string | null {
  const shown = shownMapView(), r = document.querySelector('[data-testid=map-canvas]')?.getBoundingClientRect();
  return shown && r && !shown.preview ? strikeUnder(shown.view, [x - r.left, y - r.top])?.id ?? null : null;
}

/** (D7006) A look let go on one of several chosen goes to all of them. */
function withChosen(to: Target[], item?: EffectItem): Target[] {
  const [t] = to;
  if (item?.folder !== 'named' || (t?.kind !== 'entity' && t?.kind !== 'feature')) return to;
  const ids = store.chosen(t.kind);
  return ids.length > 1 && ids.includes(t.id) ? ids.map((id) => ({ kind: t.kind, id })) : to;
}
/** A look with a name dragged from its picture. */
export const startLookDrag = (l: { id: string; name: string; kind: string }, ev: ReactPointerEvent<HTMLElement>): void => startEffectDrag({ id: `named:${l.id}`, folder: 'named', name: l.name, note: `Your look "${l.name}"`, named: l }, ev);

/** (D7009) A look with a name let go on a group: put in it, or given to those in it that can wear it: two words at the pointer. Only one of the two can be: at once. */
const lookOf = (item: EffectItem): string | null => (item.folder === 'named' ? item.named.id : item.folder === 'strikes' || item.folder === 'transitions' ? (typeof item.own === 'string' ? item.own : item.own?.id) ?? null : null);
/** (D7010: a thing's row in an open group's list is the thing: the look is given to it. A look's row or a heading there: the group.) */
const groupOn = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest('[data-drop]')?.getAttribute('data-drop')?.match(/^(entity|feature|event):/) ? null : groupAt(x, y));
function lookOnGroup(item: EffectItem, look: string, group: string, e: PointerEvent): void {
  const w = store.world!, name = w.get('entity_group', group)?.name, put = () => putInGroup([{ on: 'look', id: look }], group, true), here = lookNamed(w, look)?.group === group;
  const h = name ? heldWithin(w, group) : null, to: Target[] = !h ? [] : item.folder === 'strikes' ? h.strikes.map((id) => ({ kind: 'disaster', id })) : item.folder === 'named' ? [...h.entities.map((id): Target => ({ kind: 'entity', id })), ...h.features.map((id): Target => ({ kind: 'feature', id }))].filter((t) => takesEffect(item, t)) : [];
  if (!to.length) { if (!put() && name) store.result(`“${item.name}” is in “${name}” already.`); return; }
  const words = item.folder === 'strikes' ? (to.length === 1 ? 'strike' : 'strikes') : item.folder === 'named' ? kindWords(item.named.kind, to.length) : '';
  openMenu(e, [
    ...(here ? [] : [{ label: 'Put it in here', testId: 'look-into-group', run: put }]),
    { label: `Give it to the ${to.length === 1 ? words : `${to.length} ${words}`} in it`, testId: 'look-to-group', run: () => { const r = give(item, to); store.toast(r.message, r.ok ? 'done' : 'refusal'); } },
  ], `${item.name} on ${name}`);
}

/** What a point of the page offers an effect let go there: the things it would go to, and the element marked. */
export function dropTargetAt(x: number, y: number, item?: EffectItem): { targets: Target[]; el: Element; onMap: boolean } | null {
  const el = document.elementFromPoint(x, y)?.closest('[data-drop]');
  if (!el) return null;
  const d = el.getAttribute('data-drop') ?? '';
  if (d === 'map') {
    // (In Presentation, a shot's graphics and changes go to the shot open, D239; anything else to the country under the
    // point, on the working map or the shot's preview.)
    if (store.mode === 'present' && (item?.folder === 'graphics' || item?.folder === 'transitions')) return { targets: store.shotId ? [{ kind: 'shot', id: store.shotId }] : [], el, onMap: true };
    // (D7007) A look of nuclear strikes: the one that plays there, else the one under the pointer.
    if (item?.folder === 'strikes') {
      const one = stageShown(store) ? strikeSubject(store)?.strike : strikeAt(x, y), many = one ? strikesChosen(one) : [];
      return { targets: many.map((th) => ({ kind: 'disaster', id: th.id })), el, onMap: true };
    }
    // (D7004) A look of changes, onto the stage or the map playing an event's: that event.
    const played = item?.folder === 'transitions' ? changeSubject(store)?.event : null;
    if (played) return { targets: [{ kind: 'event', id: played }], el, onMap: true };
    // (D7002) A city, a person, an area, a line or a point under it that takes the effect, before the country it lies on.
    const named = item?.folder === 'named' ? item.named.kind : null, small = item && named !== 'country' && smallThingAt(x, y, item), id = small || (named && named !== 'country') ? null : countryAtPage(x, y);
    return { targets: withChosen(small ? [small] : id ? [{ kind: 'entity', id }] : [], item), el, onMap: true };
  }
  if (d === 'looks') return { targets: chosenTargets(), el, onMap: false };
  const i = d.indexOf(':'), kind = d.slice(0, i), id = d.slice(i + 1);
  if (kind === 'entity' || kind === 'group' || kind === 'layer' || kind === 'event' || kind === 'feature') return { targets: withChosen([{ kind, id }], item), el, onMap: false };
  return null;
}

/** Starts dragging an effect from its row (a press: moved a few pixels, it is being dragged). */
export function startEffectDrag(item: EffectItem, ev: ReactPointerEvent<HTMLElement>): void {
  if (ev.button !== 0) return;
  const src = ev.currentTarget, pid = ev.pointerId, x0 = ev.clientX, y0 = ev.clientY;
  let ghost: HTMLDivElement | null = null;
  let marked: Element | null = null, over: string | null = null, opens = 0;
  const mark = (el: Element | null) => { if (marked === el) return; marked?.classList.remove('effect-here'); marked = el; el?.classList.add('effect-here'); };
  const move = (e: PointerEvent) => {
    if (!ghost) {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
      ghost = document.createElement('div');
      ghost.className = 'effect-ghost';
      ghost.setAttribute('data-testid', 'effect-ghost');
      document.body.appendChild(ghost);
      document.body.classList.add('effect-dragging');
      window.getSelection()?.removeAllRanges();
    }
    ghost.style.left = `${e.clientX + 14}px`;
    ghost.style.top = `${e.clientY + 12}px`;
    // (D7004) Held over a tab, that list comes forward: a look from the Library onto an event's row.
    // (Its tab out of sight in a narrow group: held over the group's », for a look of changes the events.)
    const under = document.elementFromPoint(e.clientX, e.clientY), tab = under?.closest('.dock-tab:not(.on)')?.getAttribute('data-testid')?.slice('dock-tab-'.length) ?? (item.folder === 'transitions' && under?.closest('.dock-menu-button.more') ? 'events' : null);
    if (tab !== over) { over = tab; window.clearTimeout(opens); if (tab) opens = window.setTimeout(() => { if (ghost && over === tab) store.openPanel(tab); }, 450); }
    const into = lookOf(item) ? groupOn(e.clientX, e.clientY) : null;
    if (into) {
      mark(into.el); ghost.textContent = `${item.name} → ${store.world?.get('entity_group', into.id)?.name ?? 'no group'}`; ghost.classList.remove('none');
      if (store.effectHover) store.set({ effectHover: null });
      return;
    }
    const t = dropTargetAt(e.clientX, e.clientY, item);
    const hover = t?.onMap && t.targets[0]?.kind === 'entity' ? t.targets[0].id : null;
    if (store.effectHover !== hover) store.set({ effectHover: hover });
    mark(t && !t.onMap ? t.el : null);
    ghost.textContent = t?.targets.length ? `${item.name} → ${targetsText(t.targets)}` : item.name;
    ghost.classList.toggle('none', !t?.targets.length);
  };
  const finish = (e: PointerEvent | null) => {
    window.clearTimeout(opens);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', key, true);
    try { src.releasePointerCapture(pid); } catch { /* already released */ }
    const dragged = !!ghost;
    ghost?.remove();
    document.body.classList.remove('effect-dragging');
    mark(null);
    if (store.effectHover) store.set({ effectHover: null });
    if (!dragged) return;
    // (Let go: no press of the card it was dragged from.)
    const stop = (c: Event) => c.stopImmediatePropagation();
    src.addEventListener('click', stop, { capture: true, once: true });
    window.setTimeout(() => src.removeEventListener('click', stop, { capture: true }), 0);
    if (!e) return;
    const look = lookOf(item), into = look ? groupOn(e.clientX, e.clientY) : null;
    if (into) { lookOnGroup(item, look!, into.id, e); return; }
    const t = dropTargetAt(e.clientX, e.clientY, item);
    if (!t) return;
    if (!t.targets.length) { store.toast(item.folder === 'strikes' ? `Let “${item.name}” go over a nuclear strike.` : t.onMap ? `Let “${item.name}” go over a country, or a thing on the map that takes it.` : `Choose something first: “${item.name}” goes to what is chosen.`, 'refusal'); return; }
    const r = give(item, t.targets);
    store.toast(r.message, r.ok ? 'done' : 'refusal');
  };
  const up = (e: PointerEvent) => finish(e);
  const cancel = () => finish(null);
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); finish(null); } };
  // (D7004: heard on the window: a list that comes forward under the pointer may take the row it was dragged from away.)
  src.setPointerCapture(pid);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('keydown', key, true);
}
