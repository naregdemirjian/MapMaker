// (words-11, words-12) Keys for Give to while drawing borders on a planet map, as star maps have for powers:
// 1 to 9 choose the owners used last (then the Countries list's order), 0 nobody; I takes the country under the
// pointer.
import { store } from './store.ts';
import { countryAtPage } from './components/MapView.tsx';
import { powerUnder } from './ground-hand.ts';
import { outlinerLists } from './panels/CastRows.tsx';

/** The tools that give land to the one chosen in Give to. */
const GIVING = new Set(['lasso', 'polygon', 'pen', 'erase', 'regions', 'split']);

/** The owners chosen in Give to, the latest first (this session only). */
const recent: string[] = [];
let pointer: [number, number] | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', (e) => { pointer = [e.clientX, e.clientY]; }, { passive: true, capture: true });
  queueMicrotask(() => store.subscribe(() => {
    const v = store.paintValue;
    if (v && recent[0] !== v) { const i = recent.indexOf(v); if (i >= 0) recent.splice(i, 1); recent.unshift(v); if (recent.length > 9) recent.length = 9; }
  }));
}

/** The owners the number keys choose, in order: the last used, then the rest of the Countries list. */
export function numberedOwners(): string[] {
  if (!store.world) return [];
  const live = recent.filter((id) => !!store.world!.get('entity', id));
  const list = (outlinerLists(store as never).political as Array<{ id: string }>).map((e) => e.id);
  return [...new Set([...live, ...list])].slice(0, 9);
}

function give(who: string | null) {
  store.set({ paintValue: who });
  if (store.tool === 'pen' && store.draft) store.setDraftOwner(store.draft.id, who);
  store.toast(`Give to: ${who ? store.world!.get('entity', who)?.name ?? '?' : 'nobody'}`);
}

/** A key for Give to, on the History page with a tool that gives land in hand: true when it was one. */
export function giveKey(e: KeyboardEvent, page: string): boolean {
  if (page !== 'history' || !store.world || store.mode !== 'world' || !GIVING.has(store.tool)) return false;
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  if (/^[0-9]$/.test(e.key)) {
    if (e.key === '0') { give(null); return true; }
    const id = numberedOwners()[Number(e.key) - 1];
    if (id) give(id);
    return !!id;
  }
  if ((e.key === 'i' || e.key === 'I') && pointer) {
    const who = store.galaxyMap() ? powerUnder(pointer[0], pointer[1]) : countryAtPage(pointer[0], pointer[1]);
    if (who) give(who); else store.toast('No country under the pointer');
    return true;
  }
  return false;
}
