// (storyline-16) Several things placed on the story line chosen at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chosenOf } from '../src/ui/story-chosen.ts';

test('several things placed are chosen while the list holds the one chosen last; one chosen elsewhere ends it', () => {
  assert.deepEqual(chosenOf('b', ['a', 'b', 'c']), ['a', 'b', 'c']);
  // Another thing chosen alone (a click, a new note): only it.
  assert.deepEqual(chosenOf('d', ['a', 'b', 'c']), ['d']);
  assert.deepEqual(chosenOf('a', ['a']), ['a']);
  assert.deepEqual(chosenOf(null, ['a', 'b']), []);
  // A story line's own line chosen: no thing placed.
  assert.deepEqual(chosenOf('line:x', ['line:x', 'a']), []);
});
