// Help that steps aside (D500): a long explanation is in full the first few times, then one line with its ?; a fold by
// hand is kept; the switch folds them all, and on again brings every one back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanHelp, freshHelp, shownInFull, withVisit, withFold, withHelpTexts, TIMES } from '../src/ui/help.ts';

test('a note is shown in full for its first sessions, then folds itself', () => {
  let st = freshHelp();
  for (let i = 1; i <= TIMES; i++) { st = withVisit(st, 'show'); assert.equal(shownInFull(st, 'show'), true, `session ${i}`); }
  st = withVisit(st, 'show');
  assert.equal(shownInFull(st, 'show'), false, 'after the first few');
  // First-day help: the first session only.
  let day = withVisit(freshHelp(), 'start');
  assert.equal(shownInFull(day, 'start', 1), true);
  day = withVisit(day, 'start');
  assert.equal(shownInFull(day, 'start', 1), false);
  assert.equal(shownInFull(day, 'other', 1), true, 'another note keeps its own count');
});

test('a fold by hand, or an opening, is kept; the switch folds all and brings every one back', () => {
  let st = withVisit(freshHelp(), 'a');
  st = withFold(st, 'a', true);
  assert.equal(shownInFull(st, 'a'), false, 'folded by hand');
  st = withFold(st, 'a', false);
  for (let i = 0; i < 10; i++) st = withVisit(st, 'a');
  assert.equal(shownInFull(st, 'a'), true, 'opened by hand stays open');
  st = withHelpTexts(st, false);
  assert.equal(shownInFull(st, 'a'), false, 'switched off: folded');
  assert.equal(shownInFull(st, 'b'), false, 'a note never seen: folded too');
  st = withFold(st, 'b', false);
  assert.equal(shownInFull(st, 'b'), true, 'opened by hand while off: that one alone');
  st = withHelpTexts(st, true);
  assert.deepEqual(st, { on: true, notes: {} }, 'on again: every note in full again');
});

test('whatever was kept is made valid', () => {
  assert.deepEqual(cleanHelp(null), freshHelp());
  assert.deepEqual(cleanHelp({ on: false, notes: { a: { seen: 2.4, folded: true }, b: 'x', c: { seen: -3 } } }), { on: false, notes: { a: { seen: 2, folded: true }, c: { seen: 0 } } });
});
