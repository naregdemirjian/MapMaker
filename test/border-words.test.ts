// The line of words of a border pointed at (D9013, src/ui/border-words.ts): above its land as ever, and beside a
// country's name rather than over it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxOfName, wordsPlace, type Box } from '../src/ui/border-words.ts';

const land: Box = { x: 400, y: 300, w: 200, h: 150 };
const clear = (at: [number, number], w: number, h: number, n: Box): boolean => at[0] >= n.x + n.w || at[0] + w <= n.x || at[1] >= n.y + n.h || at[1] + h <= n.y;

test('with no name near: above the land, in its middle', () => {
  assert.deepEqual(wordsPlace(land, 260, 22, 1000, 800, []), [370, 272]);
});

test('a name just above the land is not covered, wherever it stands and however it is turned', () => {
  for (const [x, y, w, h, turn] of [[500, 280, 180, 40, 0], [430, 270, 90, 26, 20], [500, 285, 420, 60, 0], [560, 268, 120, 30, -35]]) {
    const n = boxOfName(x, y, w, h, turn), at = wordsPlace(land, 260, 22, 1000, 800, [n]);
    assert.ok(clear(at, 260, 22, n), `clear of the name at ${x}, ${y} (${at})`);
    assert.ok(at[1] + 22 <= land.y || at[1] >= land.y + land.h, 'and off the land itself');
  }
});

test('it stays within the picture, and with names everywhere it covers as little as it can', () => {
  const at = wordsPlace({ x: -200, y: -50, w: 300, h: 200 }, 260, 22, 1000, 800, []);
  assert.ok(at[0] >= 4 && at[1] >= 4);
  const all: Box[] = [{ x: 0, y: 0, w: 1000, h: 290 }, { x: 0, y: 460, w: 1000, h: 340 }];
  const least = wordsPlace(land, 260, 22, 1000, 800, all);
  assert.ok(least[1] >= 260 && least[1] <= 470, `at the names' edge (${least})`);
});
