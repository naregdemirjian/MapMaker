// When an event is, said briefly, and how long it lasts (D685).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gregorian, addMs, type Instant } from '../src/core-time/index.ts';
import { lastsSays, whenSays } from '../src/domain/event-when.ts';

const d = (year: number, month = 1, day = 1) => gregorian.fromCivil({ year, month, day });
const says = (from: Instant, to: Instant | null, as?: string, short?: boolean) => whenSays(from, to, gregorian, as, short);

test('from when to when: what both ends share is said once', () => {
  assert.equal(says(d(2029, 3, 14), null), '14 March 2029');
  assert.equal(says(d(2031, 1, 10), d(2031, 9, 2)), '10 Jan – 2 Sep 2031');
  assert.equal(says(d(2031, 1, 10), d(2031, 1, 20)), '10 – 20 Jan 2031');
  assert.equal(says(d(1236, 9, 1), d(1238, 12, 3)), '1 Sep 1236 – 3 Dec 1238');
  assert.equal(says(d(1240, 11, 1), d(1240, 12, 6), 'day', true), 'Nov – Dec 1240');
  assert.equal(says(d(1231, 8, 1), d(1259, 6, 1), 'day', true), 'Aug 1231 – Jun 1259');
  // (D693: one form on one chart. The first of a month is a day like any other; only what is meant by the month says no day.)
  assert.equal(says(d(2034, 6, 1), null, 'day', true), '1 June 2034');
  assert.equal(says(d(2032, 2, 26), null, 'day', true), '26 February 2032');
  assert.equal(says(d(2034, 6, 1), null, 'month', true), 'Jun 2034');
  assert.equal(says(d(1206), d(1240), 'year'), '1206–1240');
  assert.equal(says(d(1206), null, 'year'), '1206');
  assert.equal(says(d(-263), d(-145), 'year'), '264–146 BCE');
  assert.equal(says(d(-43), d(14), 'year'), '44 BCE–14');
  assert.equal(says(d(1200), d(1240), 'circa'), 'c. 1200–1240');
  assert.equal(says(gregorian.parse('66 Ma')!.instant, gregorian.parse('60 Ma')!.instant), '66–60 million years ago');
  assert.equal(says(addMs(d(1945, 8, 6), 8 * 3_600_000), addMs(d(1945, 8, 6), 9.5 * 3_600_000)), '6 August 1945, 08:00 – 09:30');
});

test('how long it lasts', () => {
  assert.equal(lastsSays(d(2031, 1, 10), d(2031, 9, 2)), '8 months');
  assert.equal(lastsSays(d(1240, 11, 1), d(1240, 12, 6)), '5 weeks');
  assert.equal(lastsSays(d(1206), d(1227)), '21 years');
  assert.equal(lastsSays(d(1206), null), '');
  assert.equal(lastsSays(d(1206), d(1206, 1, 2)), '1 day');
  assert.equal(lastsSays(d(1206), addMs(d(1206), 5_400_000)), '2 hours');
});
