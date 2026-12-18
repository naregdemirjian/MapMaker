// The mouse's and the touchpad's ways (D504): a pinch told from Ctrl+wheel, a swipe that moves, zoom and turn by how
// far the fingers moved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wheelWay, wheelPixels, zoomFactor, turnBy } from '../src/ui/gestures.ts';

const w = (o: Partial<{ ctrlKey: boolean; altKey: boolean; shiftKey: boolean; deltaX: number; deltaY: number }>) => ({ ctrlKey: false, altKey: false, shiftKey: false, deltaX: 0, deltaY: 0, ...o });

test('a pinch is the wheel with Ctrl but no Ctrl key down; a real Ctrl+wheel keeps its own use', () => {
  assert.equal(wheelWay(w({ ctrlKey: true, deltaY: -3 }), false, false), 'pinch');
  assert.equal(wheelWay(w({ ctrlKey: true, deltaY: 100 }), false, true), 'ctrl');
  assert.equal(wheelWay(w({ altKey: true, deltaY: 100 }), false, false), 'alt');
  assert.equal(wheelWay(w({ shiftKey: true, deltaY: 100 }), false, false), 'shift');
});

test('with a mouse the wheel zooms; with "I use a touchpad" a swipe moves', () => {
  assert.equal(wheelWay(w({ deltaY: 100 }), false, false), 'zoom');
  assert.equal(wheelWay(w({ deltaX: 30, deltaY: 2 }), false, false), 'move');
  assert.equal(wheelWay(w({ deltaY: 4 }), true, false), 'move');
  assert.equal(wheelWay(w({ ctrlKey: true, deltaY: 4 }), true, false), 'pinch');
});

test('zoom and turn by how far the wheel moved (input-5, input-8)', () => {
  // A mouse's notch: about a quarter; a gentle two-finger nudge (4 pixels): about one per cent.
  assert.ok(Math.abs(zoomFactor(100) - 1.249) < 0.01);
  assert.ok(Math.abs(zoomFactor(4) - 1) < 0.01);
  // Thirty small events of a swipe: well under the 22,426 / 258 that one quarter each gave.
  assert.ok(zoomFactor(4) ** 30 < 1.4);
  assert.equal(turnBy(100), 3);
  assert.ok(Math.abs(turnBy(5)) < 0.2);
  assert.equal(turnBy(10000), 15);
  assert.deepEqual(wheelPixels({ deltaX: 0, deltaY: 3, deltaMode: 1 }), [0, 48]);
});
