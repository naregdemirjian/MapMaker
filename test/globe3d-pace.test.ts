// (P6, D1191) How fine the globe is drawn while it moves: on a card as it always was; by a processor down at once by as much as
// it is too slow, also where one picture takes a third of a second (before, such gaps were taken for pauses, and it stayed as fine as at rest).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counts, fineness } from '../src/globe3d/pace.ts';

const six = (ms: number) => Array.from({ length: 6 }, () => ms);

test('on a card: an eighth coarser when its pictures take too long, a little finer when there is room, never under a half, as it always was', () => {
  assert.equal(fineness(1, six(25), null, false), 0.88); assert.equal(fineness(1, six(16.7), 14, false), 0.88);
  assert.equal(fineness(1, six(16.7), 10, false), 1); assert.equal(fineness(0.7, six(16.7), 10, false), 0.7);
  assert.equal(fineness(0.7, six(16.7), 5, false), 0.7 * 1.06); assert.equal(fineness(0.98, six(14), null, false), 1);
  assert.equal(fineness(0.55, six(40), null, false), 0.5); assert.equal(fineness(0.5, six(40), null, false), 0.5);
  assert.equal(fineness(1, six(40).slice(1), null, false), 1, 'five pictures say nothing yet');
  assert.ok(counts(249, false)); assert.ok(!counts(250, false));
});

test('by a processor: from as fine as at rest to what it can do in a dozen pictures, and no further than a third of the dots along each side', () => {
  // (A picture as it takes here: some time whatever its size, the rest by its dots.)
  const takes = (s: number) => 60 + 350 * s * s;
  let now = 1, ms = 0, gaps: number[] = [], pictures = 0;
  while (now > 0.35 && ms < 20000) { const t = takes(now); ms += t; pictures++; if (counts(t, true)) gaps.push(t); const to = fineness(now, gaps, null, true); assert.ok(to <= now); if (to !== now) { now = to; gaps = []; } }
  assert.equal(now, 0.35); assert.ok(ms < 3500 && pictures <= 12, `${pictures} pictures, ${ms.toFixed(0)} ms`);
  // (On its way it was at a picture in a fifth of a second after the first four.)
  assert.ok(takes(fineness(1, [410, 410, 410, 410], null, true)) < 200);
  assert.equal(fineness(0.35, six(120), null, true), 0.35);
});

test('by a processor: one long gap among the others, or a pause, changes nothing', () => {
  assert.ok(!counts(2500, true)); assert.equal(fineness(1, [16, 16, 1500, 16, 16], null, true), 1);
  assert.equal(fineness(1, [30, 30, 30, 30], null, true), 0.88);
});
