// A condition placed by itself (D13010): it lives its first days on the screen when it is placed, as a slow disaster
// does, then the date holds again; a film and an export follow the date alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as draw from '../src/render-engine/disaster-draw.ts';
import { World } from '../src/world-model/world.ts';
import { DEFAULT_SOURCES, type FieldType } from '../src/domain/fields.ts';
import { LIFE_SECONDS } from '../src/domain/disaster-real.ts';
import { instant } from '../src/core-time/index.ts';

const t0 = instant(11000), world = new World();
const shown = (type: FieldType, at: number, film = false) => draw.asWorkingMap(at, () => draw.conditionsShown(world, 's', 'layer', type, t0, Infinity, film, []));

for (const type of ['radiation', 'fire', 'smoke', 'flood'] as FieldType[]) test(`a ${type} condition just placed lives its first days in ten seconds, then the date holds`, () => {
  const now = 1e7 + Math.random() * 1e3, id = `c-${type}`;
  // At its very moment the date has nothing of it yet.
  assert.deepEqual(shown(type, now), []);
  draw.playCondition({ id, layerId: 'layer', name: 'Placed', type, source: DEFAULT_SOURCES[type] }, 12, 48, t0, now);
  assert.equal(draw.looksPlaying(now + 1000), true);
  const early = shown(type, now + 2000), mid = shown(type, now + LIFE_SECONDS * 0.8 * 1000);
  assert.ok(mid.length >= 1, 'it is seen at its full extent');
  assert.ok(mid.every((a) => (a.id === id || a.id.startsWith(`${id}#`)) && a.lon === 12 && a.lat === 48 && a.strength > 0 && a.age > 0));
  // It grows: older at its full extent than two seconds in.
  assert.ok(!early.length || early[0].age < mid[0].age);
  // Another layer, another kind of condition: nothing of it.
  assert.deepEqual(draw.asWorkingMap(now + 5000, () => draw.conditionsShown(world, 's', 'other', type, t0, Infinity, false, [])), []);
  // A film and an export follow the date alone.
  assert.deepEqual(draw.conditionsShown(world, 's', 'layer', type, t0, Infinity, true, []), []);
  // When its ten seconds are over the date holds again, and nothing is left running.
  assert.deepEqual(shown(type, now + (LIFE_SECONDS + 1) * 1000), []);
  assert.equal(draw.looksPlaying(now + (LIFE_SECONDS + 1) * 1000), false);
});

test('what the date already shows of a placed condition gives way to its life on the screen, once', () => {
  const now = 2e7, id = 'c-two', src = DEFAULT_SOURCES.flood;
  draw.playCondition({ id, layerId: 'layer', name: 'Placed', type: 'flood', source: src }, 0, 0, t0, now);
  const other = { id: 'else', name: 'Other', lon: 5, lat: 5, source: src, age: 3, strength: 1 }, same = { ...other, id };
  const got = draw.asWorkingMap(now + 6000, () => draw.conditionsShown(world, 's', 'layer', 'flood', t0, Infinity, false, [other, same]));
  assert.equal(got.filter((a) => a.id === 'else').length, 1);
  assert.equal(got.filter((a) => a.id === id).length, 1);
  assert.notEqual(got.find((a) => a.id === id)!.age, 3);
  draw.asWorkingMap(now + 1e6, () => draw.conditionsShown(world, 's', 'layer', 'flood', t0, Infinity, false, []));
});

test('the date moved while a placed condition plays: the date holds at once', () => {
  const now = 3e7, id = 'c-moved', later = instant(11004);
  draw.playCondition({ id, layerId: 'layer', name: 'Placed', type: 'radiation', source: DEFAULT_SOURCES.radiation }, 0, 0, t0, now);
  assert.equal(shown('radiation', now + 3000).length, 1);
  const given = [{ id, name: 'Placed', lon: 0, lat: 0, source: DEFAULT_SOURCES.radiation, age: 4, strength: 0.5 }];
  assert.deepEqual(draw.asWorkingMap(now + 3500, () => draw.conditionsShown(world, 's', 'layer', 'radiation', later, Infinity, false, given)), given);
  assert.equal(draw.looksPlaying(now + 3600), false);
  assert.deepEqual(shown('radiation', now + 4000), []);
});
