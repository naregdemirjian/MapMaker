// (D669) Planned events in time: what a place on the timeline means, how it is said, moved and pulled (src/domain/plan-time.ts);
// the rows they stand in (src/ui/timeline-layout.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CALENDAR_TEMPLATES, calendarOf, gregorian, instant, toApproxYear } from '../src/core-time/index.ts';
import { between, momentAt, movedBy, pulled, sayMoment, sayWhen, unitAt } from '../src/domain/plan-time.ts';
import { freeRow, layoutPlanned, plannedRows } from '../src/ui/timeline-layout.ts';

const at = (year: number, month = 1, day = 1, hour = 0) => gregorian.fromCivil({ year, month, day, hour });
const y = (year: number, month = 1, day = 1) => toApproxYear(at(year, month, day));
/** Pixels a year, as years a pixel. */
const px = (n: number) => 1 / n;

test('no finer than the zoom shows: years, their months once these are wide enough, then days and hours', () => {
  assert.deepEqual(unitAt(px(4.3)), { kind: 'year', step: 1 });
  assert.deepEqual(unitAt(px(0.3)), { kind: 'year', step: 5 });
  assert.deepEqual(unitAt(px(70)), { kind: 'month', step: 1 });
  assert.deepEqual(unitAt(px(3000)), { kind: 'day', step: 1 });
  assert.equal(sayMoment(momentAt(y(1253, 5, 20), px(4.3))), '1253');
  assert.equal(sayMoment(momentAt(y(1253, 8, 20), px(4.3))), '1254');
  assert.equal(sayMoment(momentAt(y(1253, 5, 20), px(80))), 'June 1253');
  assert.equal(sayMoment(momentAt(y(1253, 5, 20), px(3000))), '20 May 1253');
  assert.equal(sayMoment(momentAt(-250_123_456, px(0.000001))), '250 million years ago');
});

test('a rounder moment within a few pixels is what is meant: the year\'s beginning, the month\'s', () => {
  assert.equal(sayMoment(momentAt(y(1253, 1, 17), px(80))), '1253', '3.5 pixels after it');
  assert.equal(sayMoment(momentAt(y(1253, 2, 3), px(80))), 'February 1253');
  assert.equal(sayMoment(momentAt(y(1253, 4, 1) + 3 / 3000, px(3000))), 'April 1253');
  assert.equal(sayMoment(momentAt(y(1253) - 3 / 3000, px(3000))), '1253', 'the year\'s beginning is the roundest');
});

test('said in words: a year, a month, a day; a stretch, short for a narrow column', () => {
  assert.equal(sayWhen(at(1253), null), '1253');
  assert.equal(sayWhen(at(1261), at(1284)), '1261 to 1284');
  assert.equal(sayWhen(at(1261), at(1284), gregorian, true), '1261–1284');
  assert.equal(sayWhen(at(1253, 3, 14), at(1254, 5), gregorian, true), '14 March 1253 to May 1254');
  assert.equal(sayMoment(at(1253, 3, 14, 6)), '14 March 1253, 06:00');
  assert.equal(sayWhen(at(-43), at(14)), '44 BCE to 14');
});

test('moved in whole steps of what the zoom shows, both ends alike', () => {
  const w = { from: at(1261), to: at(1284) };
  assert.equal(sayWhen(...ends(movedBy(w, 9.6, px(4.3)))), '1271 to 1294');
  assert.equal(movedBy(w, 0.3, px(4.3)), w, 'less than half a step: as it was');
  assert.equal(sayWhen(...ends(movedBy({ from: at(1253, 3, 14), to: null }, -2.1, px(4.3)))), '14 March 1251');
  assert.equal(sayWhen(...ends(movedBy({ from: at(1253), to: null }, 15.2 / 12, px(80)))), 'April 1254');
  // (Far: still the nearest step, however long the months were on the way.)
  const far = movedBy({ from: at(1253), to: null }, 400.04, px(80)).from;
  assert.ok(Math.abs(toApproxYear(far) - (y(1253) + 400.04)) <= 0.5 / 12 + 1e-3);
});

test('one end pulled; past the other, a moment is left', () => {
  const w = { from: at(1261), to: at(1284) };
  assert.equal(sayWhen(...ends(pulled(w, 'to', at(1290)))), '1261 to 1290');
  assert.equal(sayWhen(...ends(pulled(w, 'from', at(1250)))), '1250 to 1284');
  assert.equal(sayWhen(...ends(pulled(w, 'to', at(1255)))), '1261');
  assert.equal(sayWhen(...ends(pulled(w, 'from', at(1284)))), '1284');
  assert.deepEqual(between(at(5), at(5)), { from: at(5), to: null });
  assert.equal(sayWhen(...ends(between(at(1284), at(1261)))), '1261 to 1284');
});

test('in a calendar of one\'s own too', () => {
  for (const c of CALENDAR_TEMPLATES) {
    const cal = calendarOf(c.def), from = cal.fromCivil({ year: 300 }), a = toApproxYear(from), one = toApproxYear(cal.fromCivil({ year: 301 })) - a;
    assert.equal(sayMoment(momentAt(a + 0.3 * one, px(4.3), cal), cal), cal.yearLabel(300), c.note);
    assert.equal(sayMoment(movedBy({ from, to: null }, 7.2 * one, px(4.3), cal).from, cal), cal.yearLabel(307), c.note);
    assert.match(sayMoment(momentAt(a + 0.5 * one, px(80), cal), cal), / /, 'a month and its year');
  }
});
const ends = (w: { from: ReturnType<typeof instant>; to: ReturnType<typeof instant> | null }): [ReturnType<typeof instant>, ReturnType<typeof instant> | null] => [w.from, w.to];

const ev = (id: string, x0: number, x1: number, labelW: number, row = 0) => ({ id, x0, x1, labelW, row });
const rows = (l: Array<{ ids: string[]; lane: number }>) => Object.fromEntries(l.map((b) => [b.ids.join('+'), b.lane]));

test('each planned event stands in the row it was put in; where another is there already, in the next one free', () => {
  assert.deepEqual(rows(layoutPlanned([ev('a', 100, 100, 60, 1), ev('b', 300, 380, 90, 3), ev('c', 120, 120, 60, 1), ev('d', 400, 400, 40, 3)], 6)), { a: 1, b: 3, c: 2, d: 4 });
  // (A name inside its box leaves the room beside it free.)
  assert.deepEqual(rows(layoutPlanned([ev('a', 100, 300, 60), ev('b', 310, 310, 60)], 4)), { a: 0, b: 0 });
  assert.deepEqual(rows(layoutPlanned([ev('a', 100, 140, 60), ev('b', 160, 160, 60)], 4)), { a: 0, b: 1 });
  // (No room below: above.)
  assert.deepEqual(rows(layoutPlanned([ev('a', 100, 100, 60, 2), ev('b', 100, 100, 60, 2), ev('c', 100, 100, 60, 7)], 3)), { a: 2, b: 1, c: 0 });
});

test('fewer rows than their names need: names cut short, then events joined; none is left out', () => {
  const three = layoutPlanned([ev('a', 100, 100, 200), ev('b', 150, 150, 100), ev('c', 190, 190, 60)], 2);
  assert.deepEqual(rows(three), { a: 0, b: 1, c: 0 });
  assert.deepEqual(three.map((b) => b.hit1), [186, 266, 266], 'the first name ends where the third event begins');
  const many = Array.from({ length: 40 }, (_, i) => ev(`e${i}`, 100 + 30 * i, 100 + 30 * i, 200)), l = layoutPlanned(many, 3);
  assert.ok(l.every((b) => b.lane < 3 && b.ids.length === 1));
  assert.equal(l.length, 40);
  assert.equal(plannedRows(many), 8, 'the rows they would take with their names');
  const crowd = layoutPlanned(Array.from({ length: 30 }, (_, i) => ev(`e${i}`, 100 + i, 100 + i, 50)), 2);
  assert.equal(new Set(crowd.flatMap((b) => b.ids)).size, 30);
  for (const b of crowd) for (const c of crowd) if (b !== c && b.lane === c.lane) assert.ok(b.x1 <= c.x0 || c.x1 <= b.x0, 'no two over each other');
});

test('a free row for a box about to be opened', () => {
  const bars = layoutPlanned([ev('a', 100, 100, 60, 0), ev('b', 100, 100, 60, 1)], 4);
  assert.equal(freeRow(bars, 110, 200, 0, 4), 2);
  assert.equal(freeRow(bars, 300, 400, 0, 4), 0);
  assert.equal(freeRow(bars, 110, 200, 0, 2), -1);
});
