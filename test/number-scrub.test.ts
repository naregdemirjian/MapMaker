import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scrubValue, pressBecomes } from '../src/ui/number-scrub.ts';

test('a drag moves the number a step at a time, within its limits (D228)', () => {
  assert.equal(scrubValue(2, 3, { step: 0.25 }), 2.75);
  assert.equal(scrubValue(2, -3, { step: 0.25 }), 1.25);
  assert.equal(scrubValue(5, 100, { step: 1, max: 40 }), 40);
  assert.equal(scrubValue(5, -100, { step: 1, min: 0 }), 0);
  // No step given: ones, as the box's own arrows.
  assert.equal(scrubValue(10, 4, {}), 14);
});

test('Shift moves ten times as far, Alt a tenth; no float dust', () => {
  assert.equal(scrubValue(1, 2, { step: 1, fast: true }), 21);
  assert.equal(scrubValue(1, 3, { step: 1, fine: true }), 1.3);
  assert.equal(scrubValue(0.1, 7, { step: 0.1 }), 0.8);
  assert.equal(scrubValue(1.5, 1, { step: 1, min: 0.5 }), 2.5);
});

test('a number between two steps goes first to the next step, as the box\'s own arrows do', () => {
  assert.equal(scrubValue(1.4, 1, { step: 0.25, min: 0 }), 1.5);
  assert.equal(scrubValue(1.4, 5, { step: 0.25, min: 0 }), 2.5);
  assert.equal(scrubValue(1.4, -2, { step: 0.25, min: 0 }), 1);
  assert.equal(scrubValue(1.5, 1, { step: 1 }), 2);
});

test('a press in a number box becomes a drag once it moves up or down past a few pixels; sideways in a box being typed in, a choice of text (D483)', () => {
  // Within the dead zone: nothing yet, typed in or not.
  assert.equal(pressBecomes(0, 2, false), 'wait');
  assert.equal(pressBecomes(2, -2, true), 'wait');
  // Up or down past it: a drag, also in the box being typed in.
  assert.equal(pressBecomes(0, 3, false), 'drag');
  assert.equal(pressBecomes(1, -6, true), 'drag');
  // Sideways in the box being typed in: the browser chooses text.
  assert.equal(pressBecomes(4, 0, true), 'text');
  assert.equal(pressBecomes(-9, 5, true), 'text');
  // Sideways in a box not being typed in: it waits for up or down (no text to choose).
  assert.equal(pressBecomes(9, 0, false), 'wait');
  assert.equal(pressBecomes(9, 4, false), 'drag');
});
