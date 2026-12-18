// The interface size (D503): the sizes offered by the screen's room, the three keys, and letters on coloured bars.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIZES, cleanSize, sizesWithRoom, stepSize, sizeKeyOf } from '../src/ui/ui-size.ts';
import { inkOn, mixWhite, rgbOf, luminance, contrast, DARK_INK, LIGHT_INK } from '../src/ui/ink.ts';

test('a kept size is made one of those offered', () => {
  assert.equal(cleanSize(1.25), 1.2);
  assert.equal(cleanSize('x'), 1);
  assert.equal(cleanSize(9), 1.5);
  assert.equal(cleanSize(0.5), 0.9);
});

test('only the sizes the screen has room for (comfort-9)', () => {
  // The user's own screen: every size.
  assert.deepEqual(sizesWithRoom(1920, 1160), [...SIZES]);
  // A 1,440 × 900 laptop (860 high without the task bar): up to 130 %.
  assert.deepEqual(sizesWithRoom(1440, 860), [0.9, 1, 1.1, 1.2, 1.3]);
  // A screen smaller than the least layout still has 90 % and 100 %.
  assert.deepEqual(sizesWithRoom(900, 600), [0.9, 1]);
});

test('Ctrl+Plus and Ctrl+Minus step among the sizes offered, and stop at the ends', () => {
  const room = [0.9, 1, 1.1, 1.2, 1.3];
  assert.equal(stepSize(1, 1, room), 1.1);
  assert.equal(stepSize(1.3, 1, room), 1.3);
  assert.equal(stepSize(0.9, -1, room), 0.9);
  assert.equal(stepSize(1.5, -1, room), 0.9 /* not offered: the smallest */);
});

test('the three keys, on either keyboard, with Ctrl or Command', () => {
  const k = (key: string, more: Partial<{ code: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => sizeKeyOf({ key, ctrlKey: true, metaKey: false, altKey: false, ...more });
  assert.equal(k('='), 'larger');
  assert.equal(k('+'), 'larger');
  assert.equal(k('-'), 'smaller');
  assert.equal(k('0'), 'normal');
  assert.equal(k('Add', { code: 'NumpadAdd' }), 'larger');
  assert.equal(k('0', { ctrlKey: false, metaKey: true }), 'normal');
  assert.equal(k('0', { ctrlKey: false }), null);
  assert.equal(k('0', { altKey: true }), null);
  assert.equal(k('z'), null);
});

test('letters on a bar: dark on a bright one, light on a dark one (comfort-4)', () => {
  assert.equal(inkOn('#ffd166'), DARK_INK); // mustard, chosen
  assert.equal(inkOn('#1473e6'), LIGHT_INK);
  assert.equal(inkOn('#d1495b'), LIGHT_INK);
  assert.equal(inkOn('rgb(1,2,3)'), LIGHT_INK);
  // Whichever is chosen reads about 4.5 to 1 or better on the usual bars (a middle blue allows no more than 4.4 either way).
  for (const c of ['#ffd166', '#4f7ca8', '#8fb8de', '#7aa0c8', '#c7a0e8']) {
    const l = luminance(rgbOf(c)!), ink = luminance(rgbOf(inkOn(c))!);
    assert.ok(contrast(l, ink) > 4.3, `${c}: ${contrast(l, ink).toFixed(2)}`);
  }
  assert.equal(mixWhite('#000000', 0.5), '#808080');
});
