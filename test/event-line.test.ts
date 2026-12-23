// An event written in one line: its name, when it is, its chapter (D686).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMs, gregorian, type Calendar, type Instant } from '../src/core-time/index.ts';
import { calendarOf, CALENDAR_TEMPLATES } from '../src/core-time/custom-calendar.ts';
import { readEventLine, readWhen } from '../src/domain/event-line.ts';
import { whenSays } from '../src/domain/event-when.ts';

const near = gregorian.fromCivil({ year: 2029, month: 3, day: 14 }), chapters = [{ id: 'w', name: 'The war' }, { id: 'p', name: 'Politics' }, { id: 'g', name: 'Germany' }];
/** "name | when | chapter", the chapter with a + where it is to be made. */
const read = (line: string, monthFirst = false): string => {
  const r = readEventLine(line, { cal: gregorian, near, chapters, monthFirst });
  return [r.name, r.when ? `${whenSays(r.when.start, r.when.end, gregorian, r.when.precision)}${r.when.backwards ? ' (backwards)' : ''}` : '', r.chapter ? `${r.chapter.id ? '' : '+'}${r.chapter.name}` : ''].join(' | ').replace(/( \| )+$/, '');
};
const all = (list: Record<string, string>) => { for (const [line, says] of Object.entries(list)) assert.equal(read(line), says, line); };

test('a name and its date, as people write them', () => {
  for (const line of ['The war begins, 1 June 2030', 'The war begins 1 June 2030', 'The war begins on 1 June 2030', 'The war begins (1 June 2030)', 'The war begins, June 1, 2030', 'The war begins, June 1st 2030', 'The war begins, 1st of June 2030',
    'The war begins, 2030-06-01', 'The war begins, 1.6.2030', 'The war begins; 1 June 2030.'.replace('.', ''), '1 June 2030: The war begins', '1 June 2030 – The war begins', '1 June 2030 The war begins']) assert.equal(read(line), 'The war begins | 1 June 2030', line);
  all({
    'The great flood, 2033': 'The great flood | 2033',
    'The great flood 2033': 'The great flood | 2033',
    'The war begins, June 2030': 'The war begins | Jun 2030',
    'Caesar dies, 44 BCE': 'Caesar dies | 44 BCE',
    'Caesar dies 15 March 44 BCE': 'Caesar dies | 15 March 44 BCE',
    'The dinosaurs die, 66 million years ago': 'The dinosaurs die | 66 million years ago',
    'Founded around 1200': 'Founded | c. 1200',
    'The attack, 1 June 2030, 06:00': 'The attack | 1 June 2030, 06:00',
    'Peace talks, round two, 1 June 2039': 'Peace talks, round two | 1 June 2039',
    'Peace talks': 'Peace talks',
    '1 June 2030': ' | 1 June 2030',
  });
});

test('a day without its year is in the year viewed; 6/1 as the computer writes it', () => {
  all({ 'Riots, 12 June': 'Riots | 12 June 2029', 'Riots on June 12': 'Riots | 12 June 2029', 'Riots in May': 'Riots | May 2029', 'Riots, 1 June to 3 July': 'Riots | 1 Jun – 3 Jul 2029' });
  assert.equal(read('Riots, 6/1/2030'), 'Riots | 6 January 2030');
  assert.equal(read('Riots, 6/1/2030', true), 'Riots | 1 June 2030');
  assert.equal(read('Riots, 6/13/2030'), 'Riots | 13 June 2030');
});

test('an event that lasts', () => {
  for (const line of ['The siege, 10 Jan – 2 Sep 2031', 'The siege, 10 Jan - 2 Sep 2031', 'The siege, 10 Jan to 2 Sep 2031', 'The siege from 10 January until 2 September 2031', 'The siege (10 Jan – 2 Sep 2031)', 'The siege, Jan 10 – Sep 2, 2031', 'The siege, 2031-01-10 – 2031-09-02']) assert.equal(read(line), 'The siege | 10 Jan – 2 Sep 2031', line);
  all({
    'The war, 1 June 2030 – 1 June 2031': 'The war | 1 Jun 2030 – 1 Jun 2031',
    'World War 3, 2030–2040': 'World War 3 | 2030–2040',
    'World War 3 2030-2040': 'World War 3 | 2030–2040',
    'World War II, 1939-45': 'World War II | 1939–1945',
    'The Punic wars, 264–146 BCE': 'The Punic wars | 264–146 BCE',
    'The landing, 1–5 June 1944': 'The landing | 1 – 5 Jun 1944',
    'The landing, June 1 – 5, 1944': 'The landing | 1 – 5 Jun 1944',
    'Hunger, 10 Dec – 2 Feb 2031': 'Hunger | 10 Dec 2030 – 2 Feb 2031',
    'Hunger, 1 Dec 2030 – 3 Feb': 'Hunger | 1 Dec 2030 – 3 Feb 2031',
    'Hunger between 2030 and 2035': 'Hunger | 2030–2035',
    'Hunger from May to August 1241': 'Hunger | May – Aug 1241',
    'The siege, 1 June 2030 for 3 months': 'The siege | 1 Jun – 1 Sep 2030',
    'The truce, until 2 May 2030': 'The truce | 14 Mar 2029 – 2 May 2030',
    'The siege, 2040 – 2030': 'The siege | 2040 (backwards)',
  });
});

test('in a chapter: after the date one is made, before it only one there is', () => {
  all({
    'The siege, 1 June 2030 in The war': 'The siege | 1 June 2030 | The war',
    'The siege, 1 June 2030, in the war': 'The siege | 1 June 2030 | The war',
    'The siege, 1 June 2030 in War in the north': 'The siege | 1 June 2030 | +War in the north',
    'The siege in 2030 in "The north"': 'The siege | 2030 | +The north',
    'Revolt, in Germany': 'Revolt |  | Germany',
    // (It may as well be a part of the name: that stays whole.)
    'Revolt in Germany, 1848': 'Revolt in Germany | 1848 | Germany',
    'Battle in Kiev, 1240': 'Battle in Kiev | 1240',
    'The king dies, in exile': 'The king dies, in exile',
  });
});

test('numbers and words of a name stay names', () => {
  all({
    'World War 3': 'World War 3', 'Apollo 11': 'Apollo 11', 'Apollo 11, 16 July 1969': 'Apollo 11 | 16 July 1969', 'Flight 370': 'Flight 370', 'Flight 370, 2014': 'Flight 370 | 2014',
    '1000 ships leave': '1000 ships leave', 'Rain for 40 days': 'Rain for 40 days', 'June 2030 elections': 'June 2030 elections | Jun 2030',
    // (A march is not the month; after a comma it is.)
    'The long march, 1934': 'The long march | 1934', 'The long march 1934': 'The long march | 1934', 'The long march, 1934 – 1935': 'The long march | 1934–1935', 'Rome sacked March 2031': 'Rome sacked | Mar 2031', 'The great march, march 2031': 'The great march | Mar 2031', 'It may, 2031': 'It may | 2031',
    // (Its own date is in the name.)
    'The war of 1812': 'The war of 1812 | 1812', 'The retreat of 3 May 1244 from Kiev': 'The retreat of 3 May 1244 from Kiev | 3 May 1244',
    // (A calendar goes by a month's first letters.)
    'Peace of Augsburg 1555': 'Peace of Augsburg | 1555', 'Landing on Mars 2030': 'Landing on Mars | 2030', 'The fall of Marrakesh 1203': 'The fall of Marrakesh | 1203', 'Revolt, 3 Febuary 2031': 'Revolt | 3 February 2031',
  });
});

test('while it is being written nothing is lost', () => {
  const line = 'The siege of the capital, 10 January 2031 – 2 September 2031 in The north';
  for (let i = 1; i <= line.length; i++) assert.ok(readEventLine(line.slice(0, i), { cal: gregorian, near, chapters }).name.startsWith('The siege of the capital'.slice(0, Math.min(i, 24)).trim()), line.slice(0, i));
  all({ 'The siege, 1 June 2030 to': 'The siege | 1 June 2030', 'The siege, 1 June 2030 –': 'The siege | 1 June 2030', 'The siege, 1 June 2030 in': 'The siege | 1 June 2030' });
  assert.equal(read(''), '');
});

test('what the software writes in the box for when is read back as it was, in any calendar', () => {
  const calendars: Calendar[] = [gregorian, ...CALENDAR_TEMPLATES.map((t) => calendarOf(t.def))];
  for (const cal of calendars) {
    const at = (year: number, month: number, day: number, hour = 0) => addMs(cal.fromCivil({ year, month, day }), hour * 3_600_000);
    const pairs: Array<[Instant, Instant | null, string]> = [[at(1231, 1, 10), at(1231, 9, 2), 'day'], [at(1231, 1, 10), null, 'day'], [at(1240, 1, 5), at(1240, 1, 8), 'day'], [at(1230, 2, 28), at(1231, 1, 2), 'day'], [at(1206, 1, 1), at(1240, 1, 1), 'year'], [at(1206, 1, 1), null, 'year'], [at(1240, 2, 1), at(1240, 3, 1), 'month'], [at(1240, 2, 1), null, 'month'], [at(1240, 2, 7, 6), null, 'day'], [at(1240, 2, 7, 6), at(1240, 2, 7, 11), 'day'], [at(1200, 1, 1), at(1240, 1, 1), 'circa']];
    for (const [a, b, as] of pairs) {
      const said = whenSays(a, b, cal, as), r = readWhen(said, { cal, near });
      assert.ok(r, `${cal.name}: ${said}`);
      assert.deepEqual([r.start, r.end, r.precision], [a, b, as], `${cal.name}: ${said}`);
    }
  }
});

test('a long text is read at once', () => {
  const long = 'In the year of the great war in 1240 the men in the north, 1000 ships and 300 riders – 20 of them in Kiev – went on in 1241 to '.repeat(3), from = performance.now();
  for (let i = 0; i < 5; i++) readEventLine(`${long}${i}`, { cal: gregorian, near, chapters });
  assert.ok((performance.now() - from) / 5 < 60, `${((performance.now() - from) / 5).toFixed(0)} ms`);
});

test('one that says it has no date yet (D689)', () => {
  const none = (line: string) => { const r = readEventLine(line, { cal: gregorian, near, chapters }); return [r.name, r.none ? 'none' : '', r.chapter ? `${r.chapter.id ? '' : '+'}${r.chapter.name}` : ''].join('|'); };
  for (const line of ['The king dies, no date', 'The king dies, no date yet', 'The king dies; undated', 'The king dies (no date)', 'The king dies – no date yet', 'The king dies, date unknown', 'The king dies, date to set']) assert.equal(none(line), 'The king dies|none|', line);
  assert.equal(none('The king dies, no date, in The war'), 'The king dies|none|The war');
  assert.equal(none('The king dies, no date in Aldmark'), 'The king dies|none|+Aldmark');
  assert.equal(none('The undated letters'), 'The undated letters||'); assert.equal(none('There is no date yet'), 'There is no date yet||'); assert.equal(none('no date'), 'no date||');
});
