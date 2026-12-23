// The Story list's rows (D656, D674): the story as a table of contents, or every event by its date; the line of the date
// viewed among them; how many events a chapter holds and its years; the years said short.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newId, World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { chapterFacts, UNSORTED } from '../src/domain/chapters.ts';
import { sayYears } from '../src/domain/plan-time.ts';
import { changePeriodRow, keepPeriod, newPeriodRow, periodRows, periods, PLAIN_PERIOD, rowName } from '../src/domain/periods.ts';
import { gregorian, NO_DATE, type Instant } from '../src/core-time/index.ts';
import { lineIn, storyRows, type StoryAsk, type StoryRow } from '../src/ui/story-rows.ts';
import { isBaseEvent, type EventRow } from '../src/world-model/schema.ts';

const day = (year: number, month = 1, d = 1): Instant => gregorian.fromCivil({ year, month, day: d });

/** Two wars in a chapter (one of them a chapter inside it), a siege of a single year, a theme, and one event unsorted. */
function story() {
  const w = new World();
  cmd.seedProject(w, 'Story');
  const make = (name: string, t: Instant) => cmd.createEvent(w, { name, start: t }).result;
  const wars = cmd.createEventGroup(w, 'The wars').result, east = cmd.createEventGroup(w, 'The east', undefined, { parent: wars }).result, siege = cmd.createEventGroup(w, 'The siege').result, trade = cmd.createEventGroup(w, 'Trade', undefined, { theme: true }).result;
  const e = { west: make('War in the west', day(1201)), march: make('The march east', day(1210, 3)), fall: make('The fall of the east', day(1260, 5)), camp: make('Camp', day(1300, 2, 3)), breach: make('The breach', day(1300, 9, 20)), fair: make('The fair', day(1250)) };
  cmd.setEventGroups(w, e.west, [wars]); cmd.setEventGroups(w, e.march, [east]); cmd.setEventGroups(w, e.fall, [east, trade]); cmd.setEventGroups(w, e.camp, [siege]); cmd.setEventGroups(w, e.breach, [siege]);
  const events = w.all('event').filter((x) => !isBaseEvent(x.id)).sort((a, b) => a.start_day - b.start_day);
  const ask = (more: Partial<StoryAsk> = {}): StoryAsk => ({ events, by: 'chapter', open: () => true, finds: null, wants: null, shows: () => true, headOf: (x: EventRow) => gregorian.format({ day: x.start_day, ms: 0 } as Instant, 'year'), ...more });
  return { w, e, wars, east, siege, trade, events, ask };
}
const said = (rows: StoryRow[]) => rows.map((r) => `${'  '.repeat(r.depth)}${r.kind === 'chapter' ? `${r.open ? '-' : '+'} ${r.name} ${r.count}` : r.kind === 'event' ? `${r.ev.name}${r.away ? ' (also)' : ''}` : r.kind === 'periods' ? `[Periods${r.open ? '' : ` ${r.count}`}]` : r.kind === 'lane' ? `<${rowName(r.row)}>` : r.kind === 'period' ? `= ${r.p.name}${r.off ? ' (hidden)' : ''}` : `[${r.text}]`}`);

test('by chapter: those inside a chapter first, then its own events; what waits unsorted; the themes under a heading', () => {
  const { w, ask } = story();
  assert.deepEqual(said(storyRows(w, ask()).rows), ['- The wars 3', '  - The east 2', '    The march east', '    The fall of the east', '  War in the west', '- The siege 2', '  Camp', '  The breach', '- Unsorted 1', '  The fair', '[Themes]', '- Trade 1', '  The fall of the east']);
  // (An event at home in one chapter and under a theme is in the order once.)
  assert.equal(storyRows(w, ask()).order.length, 6);
});

test('folded chapters show nothing of what they hold; an empty one opened says so', () => {
  const { w, wars, ask } = story();
  assert.deepEqual(said(storyRows(w, ask({ open: () => false })).rows), ['+ The wars 3', '+ The siege 2', '+ Unsorted 1', '[Themes]', '+ Trade 1']);
  assert.deepEqual(said(storyRows(w, ask({ open: (id) => id === wars })).rows).slice(0, 3), ['- The wars 3', '  + The east 2', '  War in the west']);
  cmd.createEventGroup(w, 'The peace');
  assert.deepEqual(said(storyRows(w, ask()).rows).slice(8, 10), ['- The peace 0', '  [No events in it yet]']);
});

test('what is looked for: only the chapters that have it, opened; a chapter found by its own name too; only events with nothing drawn', () => {
  const { w, e, ask } = story(), finds = (t: string) => (n: string) => n.toLowerCase().includes(t);
  assert.deepEqual(said(storyRows(w, ask({ open: () => false, finds: finds('march') })).rows), ['- The wars 1', '  - The east 1', '    The march east']);
  assert.deepEqual(said(storyRows(w, ask({ open: () => false, finds: finds('siege') })).rows), ['+ The siege 0']);
  assert.deepEqual(said(storyRows(w, ask({ wants: (id) => id === e.fair })).rows), ['- Unsorted 1', '  The fair']);
});

test('an event in two chapters stands in both, marked where it is not at home; its date is said as exactly as the chapter asks', () => {
  const { w, e, siege, ask } = story();
  cmd.addEventsToGroup(w, [e.west], siege);
  const r = storyRows(w, ask()).rows;
  assert.ok(said(r).includes('  War in the west (also)') && said(r).includes('  War in the west'));
  const say = (name: string) => (r.find((x) => x.kind === 'event' && x.ev.name === name && !x.away) as Extract<StoryRow, { kind: 'event' }>).say;
  assert.equal(say('The march east'), 'year', 'fifty years: the year');
  const alone = story(), s = storyRows(alone.w, alone.ask()).rows;
  assert.equal((s.find((x) => x.kind === 'event' && x.ev.name === 'Camp') as Extract<StoryRow, { kind: 'event' }>).say, 'day', 'within one year: the day');
});

test('by date: a heading over each year, those hidden left out', () => {
  const { w, e, ask } = story();
  assert.deepEqual(said(storyRows(w, ask({ by: 'date', shows: (id) => id !== e.fair })).rows), ['[1201]', 'War in the west', '[1210]', 'The march east', '[1260]', 'The fall of the east', '[1300]', 'Camp', 'The breach']);
});

test('the line of the date viewed: among a chapter\'s events while it lies in its years; by date always, over a year\'s heading', () => {
  const { w, east, ask } = story(), r = storyRows(w, ask()), run = r.runs.find((x) => (r.rows[x.at[0]] as { chapter?: string }).chapter === east)!;
  const over = (t: Instant) => { const i = lineIn(run, r.rows, t); return i === null ? null : said(r.rows)[i].trim(); };
  assert.equal(over(day(1200)), null, 'before it');
  assert.equal(over(day(1240)), 'The fall of the east', 'between its two events');
  assert.equal(over(day(1290)), null, 'after it');
  const d = storyRows(w, ask({ by: 'date' }));
  assert.deepEqual([lineIn(d.runs[0], d.rows, day(1100)), said(d.rows)[lineIn(d.runs[0], d.rows, day(1255))!], lineIn(d.runs[0], d.rows, day(1900))], [0, '[1260]', d.rows.length]);
});

test('the user\'s periods under the rest, in their rows where there are several; found by name; not where only some events are asked for (D687)', () => {
  const { w, e, ask } = story(), make = (name: string, a: number, b: number, row = '') => keepPeriod(w, { id: newId('per'), name, start: day(a), end: day(b), color: '#e5484d', row, on: [], notes: '', made: a, ...PLAIN_PERIOD });
  const at = (more: Partial<StoryAsk> = {}, open = true) => said(storyRows(w, ask({ open: () => false, periods: { list: periods(w), rows: periodRows(w), open, says: (p) => p.name }, ...more })).rows).filter((r) => /^\s*[[<=]/.test(r) && !/Themes/.test(r));
  assert.deepEqual(at(), [], 'no heading without any');
  make('The long war', 1201, 1260); make('The siege years', 1290, 1310);
  assert.deepEqual(at(), ['[Periods]', '= The long war', '= The siege years']);
  assert.deepEqual(at({}, false), ['[Periods 2]'], 'folded');
  assert.deepEqual(at({ finds: (n) => /siege/i.test(n) }, false), ['[Periods]', '= The siege years'], 'what is looked for is seen though they are folded');
  assert.deepEqual(at({ wants: (id) => id === e.fair }), []);
  const row = newPeriodRow(w, 'Reigns').result;
  assert.deepEqual(at(), ['[Periods]', '= The long war', '= The siege years', '<Reigns>'], 'an empty row is there to be filled');
  make('The old queen', 1220, 1250, row); changePeriodRow(w, row, { hidden: true });
  assert.deepEqual(at().slice(-2), ['<Reigns>', '  = The old queen (hidden)']);
  assert.deepEqual(at({ by: 'date' }).filter((r) => !/\d/.test(r)).slice(0, 2), ['[Periods]', '= The long war'], 'by date too');
  changePeriodRow(w, '', { name: 'Ages' });
  assert.deepEqual(at().slice(0, 3), ['[Periods]', '<Ages>', '  = The long war'], 'the first row, given a name');
});

test('how many events a chapter holds and its years, those inside it counted; the unsorted ones', () => {
  const { w, wars, siege, events } = story(), f = chapterFacts(w, events), years = (id: string) => sayYears(f.get(id)!.from!, f.get(id)!.to!);
  assert.deepEqual([f.get(wars)!.count, years(wars), years(siege), f.get(UNSORTED)!.count], [3, '1201–1260', '1300', 1]);
});

test('the years said short: one era once; long ago in words', () => {
  assert.equal(sayYears(day(1206), day(1405)), '1206–1405');
  assert.equal(sayYears(day(-499), day(-199)), '500–200 BCE');
  assert.equal(sayYears(day(-49), day(14)), '50 BCE to 14');
  assert.match(sayYears(day(-65_999_999), day(1)), / to 1$/);
});

test('events with no date yet: after the others of their chapter, by date under a heading of their own at the end; the date line passes them by; counted (D689)', () => {
  const { w, east } = story();
  cmd.createEvent(w, { name: 'The bridge falls', start: NO_DATE, groups: [east] });
  const events = w.all('event').filter((x) => !isBaseEvent(x.id)).sort((a, b) => a.start_day - b.start_day), ask = (more: Partial<StoryAsk> = {}): StoryAsk => ({ events, by: 'chapter', open: () => true, finds: null, wants: null, shows: () => true, headOf: (x: EventRow) => gregorian.format({ day: x.start_day, ms: 0 } as Instant, 'year'), ...more });
  const r = storyRows(w, ask()), run = r.runs.find((x) => (r.rows[x.at[0]] as { chapter?: string }).chapter === east)!;
  assert.deepEqual(said(r.rows).slice(0, 5), ['- The wars 4', '  - The east 3', '    The march east', '    The fall of the east', '    The bridge falls']);
  assert.equal(lineIn(run, r.rows, day(1290)), null, 'after its last date, not before the one with none');
  assert.deepEqual(said(storyRows(w, ask({ by: 'date' })).rows).slice(-2), ['[no date yet]', 'The bridge falls']);
  const f = chapterFacts(w, events).get(east)!;
  assert.deepEqual([f.count, f.waits], [3, 1]);
});
