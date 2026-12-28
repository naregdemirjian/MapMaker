// (flatcity-11, D573) Each maker is chosen inside the step it makes; every maker is still one click from its step,
// and Stamp, Repeat and Years stay tools of their own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP_MAKERS, homeStep } from '../src/ui/flat-tool-state.ts';
import { BUILD_STEPS, MAKE_STEPS } from '../src/domain/flat.ts';

test('the makers sit in their steps: roads, buildings, land; the rest stay tools of their own', () => {
  assert.deepEqual(STEP_MAKERS, { roads: ['layout', 'connect'], buildings: ['fill', 'divide', 'skyline'], land: ['strip', 'site'] });
  assert.equal(homeStep('layout'), 'roads');
  assert.equal(homeStep('skyline'), 'buildings');
  assert.equal(homeStep('site'), 'land');
  for (const own of ['stamp', 'repeat', 'years', 'guides', 'find', 'roads', 'ground'] as const) assert.equal(homeStep(own), own);
  // (No maker is lost: each is either in a step of drawing by hand or a tool of its own.)
  const steps = new Set(BUILD_STEPS.map((s) => s.id));
  for (const m of MAKE_STEPS) assert.ok(homeStep(m.id) === m.id || steps.has(homeStep(m.id)), m.id);
  assert.deepEqual(MAKE_STEPS.filter((m) => homeStep(m.id) === m.id).map((m) => m.id), ['town', 'stamp', 'repeat', 'years']);
});
