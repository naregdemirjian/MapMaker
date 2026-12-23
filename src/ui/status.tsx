// How far a thing is, as the user says it (D656, D679): a small mark on its row, a button in the head of its page, a line in
// its right-click menu. Unsaid it shows nowhere but as an empty ring in the page's head; "nothing to draw" shows no mark on
// rows either (the event only stops counting as unfinished).
import { store, type MenuItem } from './store.ts';
import { STATUS_NAMES, setStatus, statusOf, statusesOf, type Status, type StatusKind } from '../domain/status.ts';
import { keyEvents, setKeyEvents } from '../domain/key-events.ts';
import { openHere, openMenu } from './components/ContextMenu.tsx';
import { Icon, type IconName } from './components/Icon.tsx';

const ICONS: Record<Status, IconName> = { draft: 'draft', check: 'half', done: 'done', none: 'none' };

export const sayStatus = (kind: StatusKind, ids: readonly string[], status: Status | null): void => { store.execute((w) => setStatus(w, kind, ids, status)); };

/** The mark on a row (nothing where nothing is said, or there is nothing to draw). */
export function StatusMark({ at }: { at: Status | null }) {
  return at && at !== 'none' ? <span className={`status-mark ${at}`} title={STATUS_NAMES[at]} data-testid={`status-${at}`}><Icon name={ICONS[at]} size={12} /></span> : null;
}

/** What can be said, ticked where it is; the one ticked taken back by a click on it. */
export function statusItems(kind: StatusKind, ids: readonly string[]): MenuItem[] {
  const w = store.world!, now = new Set(ids.map((id) => statusOf(w, kind, id)));
  return statusesOf(kind).map((x) => { const on = now.size === 1 && now.has(x); return { label: STATUS_NAMES[x], checked: on, testId: `status-say-${x}`, run: () => sayStatus(kind, ids, on ? null : x) }; });
}
/** The line in a thing's menu: a menu of its own opens where this one stood. */
export function statusItem(kind: StatusKind, ids: readonly string[]): MenuItem {
  const w = store.world!, all = new Set(ids.map((id) => statusOf(w, kind, id))), one = all.size === 1 ? [...all][0] : null;
  return { label: one ? `Status: ${STATUS_NAMES[one].toLowerCase()}…` : 'Status…', testId: 'menu-status', run: () => openHere(() => statusItems(kind, ids), 'Status') };
}

/** In the head of a page. */
export function StatusButton({ kind, id }: { kind: StatusKind; id: string }) {
  const at = statusOf(store.world!, kind, id), says = at ? STATUS_NAMES[at] : 'Not said';
  return <button className={`icon-only status-button${at ? ` ${at}` : ''}`} aria-haspopup="menu" aria-label={`Status: ${says}`} title={`Its status: ${says.toLowerCase()}. Click to say how far it is.`} onClick={(e) => openMenu(e, statusItems(kind, [id]), 'Status')} data-testid="status-button"><Icon name={at ? ICONS[at] : 'ring'} size={14} /></button>;
}

/** (D659, D685) A key event of the story: marked with a star, and named longest on the timeline. */
export function KeyEventButton({ id }: { id: string }) {
  const on = keyEvents(store.world!).has(id);
  return <button className={`icon-only status-button key-button${on ? ' key' : ''}`} aria-pressed={on} title={on ? 'A key event: the timeline names it longest. Click: no longer' : 'Mark it as a key event: the timeline names it longest'} aria-label="Key event" onClick={() => store.execute((w) => setKeyEvents(w, [id], !on))} data-testid="key-event"><Icon name="star" /></button>;
}
/** The line in the menu of events. */
export function keyItem(ids: readonly string[]): MenuItem {
  const keys = keyEvents(store.world!), on = ids.every((id) => keys.has(id));
  return { label: ids.length === 1 ? 'Key event' : 'Key events', checked: on, note: 'named longest on the timeline', testId: 'menu-key-event', run: () => store.execute((w) => setKeyEvents(w, ids, !on)) };
}
