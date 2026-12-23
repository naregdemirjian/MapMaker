// What the events of the List stand under (D690): their chapters, or their types, their statuses, or the periods of one row.
// Which of these is chosen and how it is said; and what it is to be written, or put, under such a heading. (Which headings
// there are and what stands under each: `list.ts`.)
import * as cmd from '../../domain/commands.ts';
import { periodRows, periods } from '../../domain/periods.ts';
import { setStatus, type Status } from '../../domain/status.ts';
import { store, type MenuItem } from '../store.ts';
import type { Typed } from './adding.ts';
import { madeAsked } from './narrow.ts';

/** The rows of periods that have any. */
const rows = () => { const w = store.world!, some = new Set(periods(w).map((p) => p.row)); return periodRows(w).filter((r) => some.has(r.id)); };
/** What they stand under now ('chapter' where the row of periods chosen is gone). */
export const groupNow = (): string => { const by = store.timelineGroup; return by === 'type' || by === 'status' || (by.startsWith('period:') && rows().some((r) => `period:${r.id}` === by)) ? by : 'chapter'; };
export function groupSays(by: string): string {
  if (!by.startsWith('period:')) return `by ${by}`;
  const name = rows().find((r) => `period:${r.id}` === by)?.name;
  return name ? `by period: ${name}` : 'by period';
}
/** What they can stand under, to choose from. */
export function groupChoices(): MenuItem[] {
  const now = groupNow(), all = rows(), one = (by: string, label: string, name = by): MenuItem => ({ label, checked: now === by, testId: `list-group-${name}`, run: () => store.set({ timelineGroup: by }) });
  return [one('chapter', 'Chapter'), one('type', 'Type'), one('status', 'Status'), ...all.map((r) => one(`period:${r.id}`, r.name ? `Period: ${r.name}` : 'Period', r.name ? `period-${r.name}` : 'period'))];
}

/** What a new event is by the heading it is written under, and by what the List is narrowed to. */
export const madeUnder = (group: string): Pick<Typed, 'type' | 'status'> => ({ ...madeAsked(), ...(group.startsWith('type:') && group.length > 5 ? { type: group.slice(5) } : group.startsWith('status:') && group.length > 7 ? { status: group.slice(7) as Status } : {}) });
/** Whether events can be put under a heading by hand: which period one stands in, its date says. */
export const takesEvents = (group: string): boolean => (group.startsWith('type:') && group.length > 5) || group.startsWith('status:');
export function putUnder(ids: readonly string[], group: string): boolean {
  if (!takesEvents(group)) return false;
  if (group.startsWith('type:')) return store.did((w) => cmd.setEventTypes(w, ids, group.slice(5)));
  return store.did((w) => setStatus(w, 'event', ids, (group.slice(7) || null) as Status | null));
}
