// (D613, continuity-27) Which windows have a project open: a second one is told, those only looking do not count.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Presence, PRESENCE_MS } from '../src/server/presence.ts';

test('other windows working on a project are counted; looking ones, gone ones and silent ones are not', () => {
  const p = new Presence();
  assert.equal(p.others('Atlas', 'a', 0), 0);
  p.here('Atlas', 'a', false, 0);
  assert.equal(p.others('Atlas', 'a', 1), 0, 'itself is not another');
  assert.equal(p.others('Atlas', 'b', 1), 1);
  assert.equal(p.others('Bravo', 'b', 1), 0, 'another project');
  p.here('Atlas', 'b', true, 2);
  assert.equal(p.others('Atlas', 'a', 3), 0, 'only looking changes nothing');
  assert.equal(p.others('Atlas', 'b', 3), 1);
  p.gone('Atlas', 'a');
  assert.equal(p.others('Atlas', 'b', 4), 0);
  p.here('Atlas', 'c', false, 10);
  assert.equal(p.others('Atlas', 'b', 10 + PRESENCE_MS + 1), 0, 'a window not heard from is gone');
});
