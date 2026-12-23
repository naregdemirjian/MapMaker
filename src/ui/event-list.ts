// Events read from a list in a file, and written as one (D242, D686, D688): a spreadsheet's names and dates, each line an
// event, from the Timeline page.
import { isNoDate } from '../core-time/index.ts';
import * as cmd from '../domain/commands.ts';
import { eventsCsv, parseEventsCsv } from '../domain/event-table.ts';
import type { EventRow } from '../world-model/schema.ts';
import { calendarNow } from './calendar-now.ts';
import { store } from './store.ts';

/** The events written as a list a spreadsheet opens: names, dates, types, chapters (D242). */
export function saveEventList(events: EventRow[]): void {
  const w = store.world!, named = (id: string) => cmd.groupsOfEvent(w, id).map((g) => w.get('event_group', g)?.name ?? '').filter(Boolean);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([eventsCsv(w, events, calendarNow(), named)], { type: 'text/csv' }));
  a.download = 'events.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** The events of a file added in one step, and what of it could not be read said. */
export async function readEventList(file: File | undefined): Promise<void> {
  if (!file) return;
  const { events: list, errors } = parseEventsCsv(await file.text(), calendarNow());
  if (list.length) {
    const made = store.execute((wd) => cmd.importEvents(wd, list));
    const none = list.filter((e) => isNoDate(e.start)).length;
    if (made) store.result(`${made.length === 1 ? 'One event' : `${made.length} events`} added from "${file.name}", nothing drawn into ${made.length === 1 ? 'it' : 'them'} yet${none ? `; ${none === made.length ? '' : `${none} `}with no date yet` : ''}.`);
  }
  if (errors.length) store.toast(`${errors.length === 1 ? 'A line' : `${errors.length} lines`} of "${file.name}" could not be read: ${errors.slice(0, 2).join(' ')}${errors.length > 2 ? ' …' : ''}`, 'error');
}
