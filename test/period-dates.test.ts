// (D687) The dates a period gets from the hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gregorian, toApproxYear, instant } from '../src/core-time/index.ts';
import { after, before, dateUnder, grainOf, longSays, movedBy, movedTo, rounded } from '../src/ui/time/period-dates.ts';

const day = (year: number, month = 1, d = 1) => gregorian.fromCivil({ year, month, day: d }), y = toApproxYear, says = (t: ReturnType<typeof day>) => gregorian.format(t, t.ms ? 'minute' : 'day');

test('Dates are rounded to what the zoom can show', () => {
  assert.deepEqual([200000, 2000, 115, 20, 3, 1.5, 0.3, 0.03, 0.000001].map(grainOf), [{ unit: 'hour' }, { unit: 'day' }, { unit: 'month' }, { unit: 'year', step: 1 }, { unit: 'year', step: 1 }, { unit: 'year', step: 5 }, { unit: 'year', step: 10 }, { unit: 'year', step: 100 }, { unit: 'year', step: 5000000 }]);
  assert.equal(says(rounded(day(2030, 6, 12), { unit: 'month' }, gregorian)), '1 June 2030');
  assert.equal(says(rounded(day(2030, 6, 20), { unit: 'month' }, gregorian)), '1 July 2030');
  assert.equal(says(rounded(day(2030, 12, 25), { unit: 'month' }, gregorian)), '1 January 2031');
  assert.equal(says(rounded(day(1238, 6), { unit: 'year', step: 10 }, gregorian)), '1 January 1240');
  assert.equal(says(rounded(instant(day(2030).day, 0.6 * 864e5), { unit: 'day' }, gregorian)), '2 January 2030');
  assert.equal(says(after(day(2030), 115, gregorian)), '1 February 2030');
  assert.equal(says(before(day(2030), 115, gregorian)), '1 December 2029');
  assert.equal(says(before(day(2030, 5, 7), 115, gregorian)), '1 May 2030');
});

test('They are caught by the ends of other periods and by the marks the ruler names', () => {
  const view = { start: 2028, end: 2042 }, px = 1600 / 14, at = (t: ReturnType<typeof day>, off: number) => y(t) + off / px;
  assert.equal(says(dateUnder(at(day(2030), 3), px, view, gregorian, [])), '1 January 2030');
  assert.equal(says(dateUnder(at(day(2036, 11, 11), 5), px, view, gregorian, [day(2036, 11, 11)])), '11 November 2036');
  assert.equal(says(dateUnder(at(day(2036, 11, 11), 9), px, view, gregorian, [day(2036, 11, 11)])), '1 December 2036');
  // (A year named on the ruler draws further than the months beside it: 2030 is meant more often than its February.)
  assert.equal(says(dateUnder(at(day(2030), 5), px, view, gregorian, [])), '1 January 2030');
  assert.equal(says(dateUnder(at(day(2030), 8), px, view, gregorian, [])), '1 February 2030');
  // (With Alt: only rounded.)
  assert.equal(says(dateUnder(at(day(2036, 11, 11), 1), px, view, gregorian, null)), '1 November 2036');
  // Over many centuries.
  assert.equal(says(dateUnder(1237, 1600 / 3000, { start: 0, end: 3000 }, gregorian, [])), '1 January 1235');
});

test('Moved, a period of whole years stays one; any other keeps its days', () => {
  assert.deepEqual(movedTo({ start: day(2030), end: day(2040) }, 'start', day(2031), gregorian), { start: day(2031), end: day(2041) });
  assert.deepEqual(movedTo({ start: day(2030), end: day(2040) }, 'end', day(2039), gregorian), { start: day(2029), end: day(2039) });
  assert.deepEqual(movedTo({ start: day(2030, 11), end: day(2031, 2) }, 'start', day(2030, 12), gregorian), { start: day(2030, 12), end: day(2031, 3) });
  assert.deepEqual(movedTo({ start: day(2030, 3), end: day(2031, 2) }, 'start', day(2029, 2), gregorian), { start: day(2029, 2), end: day(2030, 1) });
  assert.deepEqual(movedTo({ start: day(2030, 1, 5), end: day(2030, 1, 15) }, 'start', day(2030, 2, 1), gregorian), { start: day(2030, 2, 1), end: day(2030, 2, 11) });
});

test('Moved by the hand: to round dates, against what is near, or keeping its day', () => {
  const px = 1600 / 14, ten = { start: day(2030), end: day(2040) }, odd = { start: day(1206, 3, 25), end: day(1227, 8, 18) };
  assert.deepEqual(movedBy(ten, 1.04, px, gregorian, []), { start: day(2031), end: day(2041) });
  // (By as many days: 2040 has one more than 2030.)
  assert.deepEqual(movedBy(ten, 1.04, px, gregorian, [day(2041, 1, 20)]), { start: day(2031, 1, 21), end: day(2041, 1, 20) });
  assert.deepEqual(movedBy(ten, 3, 1600 / 3000, gregorian, null), { start: day(2035), end: day(2045) });
  assert.deepEqual(movedBy(odd, 3.2, 5, gregorian, []).start, day(1209, 3, 25));
  assert.deepEqual(movedBy(odd, 0.17, 200, gregorian, []).start, day(1206, 5, 25));
});

test('How long it lasts, in words', () => {
  const of = (a: ReturnType<typeof day>, b: ReturnType<typeof day>) => longSays(a, b, gregorian);
  assert.deepEqual([of(day(2030), day(2040)), of(day(2030), day(2031)), of(day(2030), day(2031, 7)), of(day(1200, 3), day(1450)), of(day(2030), day(2030, 9)), of(day(2030, 1, 3), day(2030, 9)), of(day(2030, 1, 3), day(2030, 1, 4)), of(day(2030), day(2030, 2)), of(day(1000), day(2500)), of(instant(1), instant(1, 7.2e6))],
    ['10 years', '1 year', '1 year 6 months', 'about 250 years', '8 months', 'about 8 months', '1 day', '31 days', '1,500 years', '2 hours']);
});
