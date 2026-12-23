// (D687) The user's periods: a stretch of time with a name and a colour, that changes nothing on the map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { find } from '../src/domain/find.ts';
import { mentionsOf, namedIn } from '../src/domain/mentions.ts';
import { touchedBy } from '../src/domain/diary.ts';
import { gregorian, compare } from '../src/core-time/index.ts';
import { invertDiffs, type RowDiff } from '../src/world-model/schema.ts';
import { changePeriodRow, changePeriods, eraPeriods, eventsInPeriod, hidePeriods, keepPeriod, newPeriodLook, newPeriodRow, period, PERIOD_COLORS, periodChapters, periodLanes, periodName, periodRows, periods, periodsAt, periodSeen, periodWhen, PLAIN_PERIOD, removePeriodRow, removePeriods, rowName, type Period } from '../src/domain/periods.ts';

const day = (year: number, month = 1, d = 1) => gregorian.fromCivil({ year, month, day: d });
function made() {
  const w = new World(), space = cmd.seedProject(w, 'A world war').result.spaceId;
  let n = 0;
  const some = (name: string, from: number, to: number, more: Partial<Period> = {}): Period => ({ ...PLAIN_PERIOD, id: `p${++n}`, name, color: '#e5484d', start: day(from), end: day(to), row: '', on: [], notes: '', made: n, ...more });
  const event = (name: string, from: ReturnType<typeof day>, to: ReturnType<typeof day> | null = null, groups: string[] = []) => { const id = cmd.createEvent(w, { name, start: from, end: to }).result; if (groups.length) cmd.setEventGroups(w, id, groups); return id; };
  return { w, space, some, event };
}
const names = (l: readonly Period[]) => l.map((p) => p.name);
const back = (w: World, r: { diffs: RowDiff[] }) => w.applyDiffs(invertDiffs(r.diffs));

test('A period is kept as it was made, renamed, changed and deleted; the map is none the wiser', () => {
  const { w, space, some } = made(), layer = w.rows('layer').find((l) => l.space_id === space && l.kind === 'partition')!.id, land = () => JSON.stringify([...new Engine(w).partitionState(space, layer, day(2035))]), before = land();
  assert.equal(periods(w).length, 0);
  const r = keepPeriod(w, some(' World War 3 ', 2030, 2040, { notes: ' The third. ' }));
  assert.equal(r.label, 'New period “World War 3”');
  const p = period(w, r.result)!;
  assert.deepEqual([p.name, p.notes, p.color, p.start, p.end, p.line, p.named, p.ends, p.behind, p.history, p.beside, p.on.length, p.row], ['World War 3', 'The third.', '#e5484d', day(2030), day(2040), 'thick', true, 'none', 'none', true, true, 0, '']);
  assert.equal(changePeriods(w, [p.id], { behind: 'light', ends: 'dashed' }).label, 'Change the period “World War 3”');
  assert.equal(changePeriods(w, [p.id], { name: 'The long war' }).label, 'Rename the period “World War 3” to “The long war”');
  assert.deepEqual([period(w, p.id)!.behind, period(w, p.id)!.ends, period(w, p.id)!.name], ['light', 'dashed', 'The long war']);
  assert.throws(() => changePeriods(w, [p.id], { end: day(2020) }), /end before it starts/);
  assert.throws(() => changePeriods(w, ['nobody'], { name: 'x' }), /no longer there/);
  assert.equal(land(), before);
  assert.equal(w.rows('effect').length, 0);
  const gone = removePeriods(w, [p.id]);
  assert.equal(gone.label, 'Delete the period “The long war”');
  assert.equal(period(w, p.id), null);
  back(w, gone);
  assert.equal(period(w, p.id)!.name, 'The long war');
  // A project of before has none, and one kept by a later version that this one cannot read is passed over.
  w.applyDiffs([{ table: 'meta', before: null, after: { key: 'period:odd', value: '{"start":"what"}' } }]);
  assert.deepEqual(names(periods(w)), ['The long war']);
});

test('The same list until something of it changes; in order of time', () => {
  const { w, some, event } = made();
  keepPeriod(w, some('Second', 2050, 2060)); keepPeriod(w, some('First', 2030, 2040)); keepPeriod(w, some('Inside', 2030, 2035));
  const was = periods(w);
  assert.deepEqual(names(was), ['First', 'Inside', 'Second']);
  event('A meeting', day(2031));
  assert.equal(periods(w), was);
  changePeriods(w, [was[0].id], { color: '#4fa36b' });
  assert.notEqual(periods(w), was);
});

test('One that follows two events is where they are, and stays where it was when they go', () => {
  const { w, some, event } = made(), a = event('The war begins', day(2030, 6)), b = event('The last battle', day(2039, 3), day(2039, 9));
  const id = keepPeriod(w, some('The war', 1, 2, { from: a, to: b })).result;
  assert.deepEqual([period(w, id)!.start, period(w, id)!.end], [day(2030, 6), day(2039, 9)]);
  cmd.updateEvent(w, a, { start: day(2029, 2) });
  assert.deepEqual(period(w, id)!.start, day(2029, 2));
  // (The other way round, the earlier is still its start.)
  cmd.updateEvent(w, a, { start: day(2041) });
  assert.ok(compare(period(w, id)!.start, period(w, id)!.end) <= 0);
  cmd.updateEvent(w, a, { start: day(2031) });
  const r = cmd.deleteEvent(w, a);
  assert.deepEqual([period(w, id)!.start, period(w, id)!.end, period(w, id)!.from, period(w, id)!.to], [day(2031), day(2039, 9), undefined, b]);
  back(w, r);
  assert.equal(period(w, id)!.from, a);
  // With one end only; and with the branch its event was in.
  const one = keepPeriod(w, some('After', 2020, 2050, { from: b })).result;
  assert.deepEqual([period(w, one)!.start, period(w, one)!.end], [day(2039, 3), day(2050)]);
  const br = cmd.createBranch(w, { name: 'What if', parent: 'main', from: day(2032) }).result;
  w.branch = br;
  const other = event('Elsewhere', day(2045)), there = keepPeriod(w, some('What if', 2040, 2060, { from: other })).result;
  w.branch = 'main';
  assert.deepEqual(period(w, there)!.start, day(2045));
  cmd.deleteBranch(w, br);
  assert.deepEqual([period(w, there)!.start, period(w, there)!.from], [day(2045), undefined]);
});

test('Rows hold them; those over one another stand under one another, those that touch beside', () => {
  const { w, some } = made();
  keepPeriod(w, some('A', 2000, 2010)); keepPeriod(w, some('B', 2010, 2020)); keepPeriod(w, some('C', 2005, 2015));
  assert.deepEqual(periodLanes(periodRows(w), periods(w)).map((l) => [rowName(l.row), l.first, names(l.list)]), [['Periods', true, ['A', 'B']], ['Periods', false, ['C']]]);
  const wars = newPeriodRow(w, ' Wars ');
  assert.equal(wars.label, 'New row of periods “Wars”');
  keepPeriod(w, some('D', 2002, 2004, { row: wars.result }));
  const reigns = newPeriodRow(w, 'Reigns').result;
  assert.deepEqual(periodLanes(periodRows(w), periods(w)).map((l) => [rowName(l.row), names(l.list)]), [['Periods', ['A', 'B']], ['Periods', ['C']], ['Wars', ['D']], ['Reigns', []]]);
  changePeriodRow(w, reigns, { before: wars.result }); changePeriodRow(w, '', { name: 'Ages' });
  assert.deepEqual(periodRows(w).map(rowName), ['Ages', 'Reigns', 'Wars']);
  changePeriodRow(w, wars.result, { hidden: true });
  assert.deepEqual(periodLanes(periodRows(w), periods(w)).map((l) => rowName(l.row)), ['Ages', 'Ages', 'Reigns']);
  hidePeriods(w, true); assert.equal(periodLanes(periodRows(w), periods(w)).length, 0);
  hidePeriods(w, false); assert.equal(periodLanes(periodRows(w), periods(w)).length, 4);
  assert.throws(() => newPeriodRow(w, ' '), /a name/);
  assert.throws(() => removePeriodRow(w, ''), /cannot be taken away/);
  const r = removePeriodRow(w, wars.result);
  assert.deepEqual([periodRows(w).map(rowName), period(w, 'p4')!.row], [['Ages', 'Reigns'], '']);
  back(w, r);
  assert.equal(period(w, 'p4')!.row, wars.result);
});

test('On some chapters only: shown there and in what is inside them; on none when they are gone', () => {
  const { w, some } = made(), east = cmd.createEventGroup(w, 'The east').result, west = cmd.createEventGroup(w, 'The west').result, inside = cmd.createEventGroup(w, 'Kiev', undefined, { parent: east }).result;
  const id = keepPeriod(w, some('The siege', 1200, 1250, { on: [east] })).result, all = keepPeriod(w, some('An age', 1100, 1300)).result, p = () => period(w, id)!;
  assert.deepEqual([...periodChapters(w, p())!].sort(), [east, inside].sort());
  assert.equal(periodChapters(w, period(w, all)!), null);
  assert.deepEqual([null, east, inside, west].map((c) => periodSeen(w, p(), c)), [true, true, true, false]);
  assert.equal(periodSeen(w, period(w, all)!, west), true);
  cmd.deleteEventGroup(w, east);
  assert.equal(periodSeen(w, p(), west), false);
  assert.deepEqual([...periodChapters(w, p())!].filter((c) => w.get('event_group', c)), []);
});

test('Its dates are said as shortly as they allow; without a name it is called by them', () => {
  const p = (start: ReturnType<typeof day>, end: ReturnType<typeof day>, name = '') => ({ name, start, end });
  assert.equal(periodWhen(p(day(2030), day(2040)), gregorian), '2030–2040');
  assert.match(periodWhen(p(day(2030, 6), day(2036, 11)), gregorian), /^Jun 2030 – Nov 2036$/);
  assert.match(periodWhen(p(day(2030, 6, 4), day(2036, 11)), gregorian), /^4 Jun 2030 – 1 Nov 2036$/);
  assert.equal(periodName(p(day(2030), day(2040)), gregorian), '2030–2040');
  assert.equal(periodName(p(day(2030), day(2040), 'World War 3'), gregorian), 'World War 3');
});

test('What is in it, and which one a date is in: the shortest first, its last day no longer', () => {
  const { w, some, event } = made(), ids = [event('Before', day(2029)), event('Into it', day(2028), day(2030, 5)), event('In it', day(2033)), event('The end', day(2040)), event('After', day(2040, 1, 2))];
  const id = keepPeriod(w, some('The war', 2030, 2040)).result, short = keepPeriod(w, some('The siege', 2032, 2034)).result, list = w.rows('event').filter((e) => ids.includes(e.id));
  assert.deepEqual(eventsInPeriod(period(w, id)!, list).map((e) => e.name).sort(), ['In it', 'Into it', 'The end']);
  assert.deepEqual(names(periodsAt(periods(w), day(2033))), ['The siege', 'The war']);
  assert.deepEqual([day(2030), day(2040), day(2039, 12, 31)].map((t) => periodsAt(periods(w), t).length), [1, 0, 1]);
  assert.ok(short);
});

test('A new one looks as the last made did, in a colour not used yet in its row', () => {
  const { w, some } = made();
  assert.deepEqual(newPeriodLook(w), { ...PLAIN_PERIOD, color: PERIOD_COLORS[0] });
  keepPeriod(w, some('A', 1, 2, { behind: 'light', ends: 'dashed', line: 'thin' }));
  assert.deepEqual(newPeriodLook(w), { ...PLAIN_PERIOD, behind: 'light', ends: 'dashed', line: 'thin', color: PERIOD_COLORS[1] });
  const wars = newPeriodRow(w, 'Wars').result;
  assert.deepEqual([newPeriodLook(w, wars).behind, newPeriodLook(w, wars).color], ['light', PERIOD_COLORS[0]]);
});

test('The eras of a calendar make a row of periods, one after another', () => {
  const { w } = made(), eras = [{ name: 'The first age', abbr: 'FA', start: 1 }, { name: '', abbr: 'SA', start: 1000 }, { name: 'The third age', abbr: 'TA', start: 2000 }];
  const list = eraPeriods({ eras } as never, gregorian, day(2500), PLAIN_PERIOD), row = newPeriodRow(w, 'Ages', list).result;
  assert.deepEqual(periods(w).map((p) => [p.name, gregorian.toCivil(p.start).year, gregorian.toCivil(p.end).year, p.row === row]), [['The first age', 1, 1000, true], ['SA', 1000, 2000, true], ['The third age', 2000, 2501, true]]);
  assert.equal(periodLanes(periodRows(w), periods(w)).filter((l) => l.row.id === row).length, 1);
});

test('It is found by its name and notes, and a list by the years it touches; its name links in texts', () => {
  const { w, some, event } = made(), engine = new Engine(w), id = keepPeriod(w, some('World War 3', 2030, 2040, { notes: 'Begun over Kiev.' })).result, e = event('A treaty', day(2041));
  cmd.updateEvent(w, e, { description: 'It ended World War 3 at last.' });
  const on = { world: w, engine, events: w.rows('event').filter((x) => x.id === e), land: null };
  assert.deepEqual(find(on as never, { words: 'world war' }).map((f) => [f.kind, f.id]).slice(0, 1), [['period', id]]);
  assert.deepEqual(find(on as never, { words: 'kiev' }).map((f) => [f.kind, f.by]), [['period', 'text']]);
  assert.equal(find({ ...on, when: { from: day(2050), to: day(2060) } } as never, { kind: 'period', when: '2050 to 2060' }).length, 0);
  assert.equal(find({ ...on, when: { from: day(2035), to: day(2036) } } as never, { kind: 'period', when: '2035' }).length, 1);
  assert.deepEqual(namedIn(w, 'It ended World War 3 at last.').map((n) => [n.kind, n.id]), [['period', id]]);
  assert.deepEqual(mentionsOf(w, id).map((m) => m.id), [e]);
  changePeriods(w, [id], { name: 'The long war' });
  assert.equal(namedIn(w, 'It ended World War 3 at last.').length, 0);
});

test('The diary tells of it', () => {
  const { w, some } = made(), get = (t: string, id: string) => w.get(t as 'event', id), r = keepPeriod(w, some('World War 3', 2030, 2040));
  assert.deepEqual([touchedBy(r.diffs, get).touches, touchedBy(r.diffs, get).works], [[{ kind: 'period', id: r.result, how: '+' }], 'e']);
  assert.equal(touchedBy(changePeriods(w, [r.result], { color: '#4fa36b' }).diffs, get).touches[0].how, '~');
  assert.equal(touchedBy(removePeriods(w, [r.result]).diffs, get).touches[0].how, '-');
  assert.deepEqual(touchedBy(newPeriodRow(w, 'Wars').diffs, get), { touches: [], works: 'e' });
});
