// Lines pasted where one is typed (D689): what each says, and what it stands inside.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPasted } from '../src/domain/pasted-lines.ts';

const says = (text: string): string[] => readPasted(text).map((l) => `${'>'.repeat(l.depth)}${l.text}`);

test('by how far each stands in: tabs, spaces, dashes, numbers', () => {
  assert.deepEqual(says('The war\n\tThe landing\n\t\tFirst night\n\tThe siege\nPeace'), ['The war', '>The landing', '>>First night', '>The siege', 'Peace']);
  assert.deepEqual(says('The war\n  The landing\n    First night\n  The siege\n\nPeace\n'), ['The war', '>The landing', '>>First night', '>The siege', 'Peace']);
  assert.deepEqual(says('- The war\n  - The landing\n  - The siege\n- Peace'), ['The war', '>The landing', '>The siege', 'Peace']);
  assert.deepEqual(says('• The war\n\t◦ The landing\n• Peace'), ['The war', '>The landing', 'Peace']);
  assert.deepEqual(says('1. The war\n   a) The landing\n2. Peace'), ['The war', '>The landing', 'Peace']);
});
test('what is no outline stays as it is', () => {
  assert.deepEqual(says('The war\t1 June 2030\t5 June 2030\nPeace\t1 July 2030'), ['The war\t1 June 2030\t5 June 2030', 'Peace\t1 July 2030'], 'the columns of a spreadsheet');
  assert.deepEqual(says('12. May 1240: the fall of the city\nThe retreat'), ['12. May 1240: the fall of the city', 'The retreat'], 'a date that begins with a number');
  assert.deepEqual(says('    all\n    stand\n    in'), ['all', 'stand', 'in']);
  assert.deepEqual(says('    first in\nthen out\n  then in'), ['first in', 'then out', '>then in']);
  assert.deepEqual(says('-5 degrees\nA – B'), ['-5 degrees', 'A – B']);
  assert.deepEqual(says(''), []);
});
