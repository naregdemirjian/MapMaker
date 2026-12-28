// The story line seen fixed, as a sheet of paper (D10001).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHEET_LEAST, SHEET_MOST, sheetIn, sheetRowsStep, sheetRowWidth, sheetScale } from '../src/ui/story-sheet.ts';

test('a sheet can be seen whole however long it is, and never smaller than its words are drawn at the least', () => {
  const short = sheetIn(800, 300, 1600, 900), long = sheetIn(150_000, 300, 1500, 900);
  assert.ok(short.whole > 1 && short.least === SHEET_LEAST);
  assert.equal(long.whole, 0.01);
  assert.equal(long.least, 0.01, 'the whole of a long one can be reached');
  assert.equal(sheetScale(0.0001, long.least), 0.01);
  assert.equal(sheetScale(50, long.least), SHEET_MOST);
});
test('rows are laid by what is on them alone, and an event more does not lay all of it anew', () => {
  const lay = (n: number) => (step: number) => ({ width: n * step, height: 40 + 24 * Math.ceil((n * 160) / Math.max(1, n * step)) * 10 });
  assert.equal(sheetRowsStep(lay(200), 120), sheetRowsStep(lay(201), 120));
});
test('a wrapped line has rows of whole hundreds, as a wide sheet; down the page a tall one', () => {
  const w = sheetRowWidth(60_000, 220, 180, false);
  assert.equal(w % 200, 0);
  assert.ok(w > sheetRowWidth(60_000, 220, 0, true));
  assert.equal(sheetRowWidth(500, 220, 0, false), 900);
});
