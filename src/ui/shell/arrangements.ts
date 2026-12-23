// (shell-63) A page's named arrangements of panels ('Drawing', 'Checking'): kept on this computer beside the page's own
// saved layout, and switched to with one click in the Window menu. Nothing else of the page changes.
import { store } from '../store.ts';
import { cleanLayout, VIEWER, type DockLayout } from './dock.ts';
import { panelOn, defaultDock, type Page } from './studios.ts';

const KEY = 'mapmaker.arrangements';
type Kept = Partial<Record<Page, Array<{ name: string; layout: DockLayout }>>>;

function read(): Kept {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Kept; } catch { return {}; }
}

/** The arrangements kept for a page, in the order they were made. */
export function arrangementsOf(page: Page): Array<{ name: string; layout: DockLayout }> {
  const list = read()[page];
  return Array.isArray(list) ? list.filter((a) => a && typeof a.name === 'string') : [];
}

/** The page's arrangement as it is now kept under a name (one of the same name is replaced). */
export function keepArrangement(page: Page, name: string, layout: DockLayout): void {
  const all = read();
  all[page] = [...arrangementsOf(page).filter((a) => a.name !== name), { name, layout }];
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage may be unavailable */ }
}

/** The page worked in arranged as the one of that name (panels the page no longer has left out). */
export function applyArrangement(name: string): void {
  const page = store.pageNow(), a = arrangementsOf(page).find((x) => x.name === name);
  if (!a) return;
  store.setDock(cleanLayout(a.layout, (p) => p === VIEWER || panelOn(p, page), defaultDock(page), [page === 'timeline' ? 'timeline' : VIEWER]));
}

/** Asks a name, then keeps the page's arrangement under it. */
export async function keepArrangementAsked(): Promise<void> {
  const page = store.pageNow();
  const name = (await store.askText('Keep this arrangement', 'A name for this arrangement of panels (for example "Drawing" or "Checking"); the Window menu switches to it with one click', '', 'Keep'))?.trim();
  if (!name) return;
  keepArrangement(page, name, store.dockNow());
  store.result(`Kept “${name}”: Window › ${name} puts the panels back so.`);
}
