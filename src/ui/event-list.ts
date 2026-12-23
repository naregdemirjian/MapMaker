// Events read from a list in a file (D242, D686): a spreadsheet's names and dates, each line an event, from the Table and
// from the Timeline page of a story not begun.
import * as cmd from '../domain/commands.ts';
import { parseEventsCsv } from '../domain/event-table.ts';
import { calendarNow } from './calendar-now.ts';
import { store } from './store.ts';

/** The events of a file added in one step, and what of it could not be read said. */
export async function readEventList(file: File | undefined): Promise<void> {
  if (!file) return;
  const { events: list, errors } = parseEventsCsv(await file.text(), calendarNow());
  if (list.length) {
    const made = store.execute((wd) => cmd.importEvents(wd, list));
    if (made) store.result(`${made.length === 1 ? 'One event' : `${made.length} events`} added from "${file.name}", nothing drawn into ${made.length === 1 ? 'it' : 'them'} yet.`);
  }
  if (errors.length) store.toast(`${errors.length === 1 ? 'A line' : `${errors.length} lines`} of "${file.name}" could not be read: ${errors.slice(0, 2).join(' ')}${errors.length > 2 ? ' …' : ''}`, 'error');
}
