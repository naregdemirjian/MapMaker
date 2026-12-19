// Who takes part in an event (D624): kept on the event, one undo step, old events unchanged; its changes only suggest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian } from '../src/core-time/index.ts';
import { takesPartOf, setTakesPart, suggestedTakesPart, fromTyped, toggled } from '../src/domain/takes-part.ts';

const D = (y: number) => gregorian.fromCivil({ year: y, month: 1, day: 1 });
const undo = (world: World, r: cmd.CommandResult) => world.applyDiffs(invertDiffs(r.diffs));

function project() {
  const world = new World();
  cmd.seedProject(world, 'Parts');
  const aria = cmd.createEntity(world, { type_id: 'polity', name: 'Aria' }).result;
  const bel = cmd.createEntity(world, { type_id: 'polity', name: 'Belmark' }).result;
  const hero = cmd.createEntity(world, { type_id: 'character', name: 'Ilse' }).result;
  const ev = cmd.createEvent(world, { name: 'The war', start: D(1900), end: D(1905) }).result;
  return { world, aria, bel, hero, ev };
}

test('takes part: none in an old event; set, kept beside its other settings, undone in one step', () => {
  const { world, aria, hero, ev } = project();
  assert.deepEqual(takesPartOf(world.get('event', ev)!.presentation), []);
  cmd.setEventApart(world, ev, true);
  const r = setTakesPart(world, ev, [{ entity: aria }, { name: 'The Pope' }, { entity: hero }, { name: 'the pope' }, { name: '  ' }]);
  const p = world.get('event', ev)!.presentation;
  assert.deepEqual(takesPartOf(p), [{ entity: aria }, { name: 'The Pope' }, { entity: hero }]);
  assert.equal(cmd.eventApart(p), true, 'its other settings are kept');
  undo(world, r);
  assert.deepEqual(takesPartOf(world.get('event', ev)!.presentation), []);
  assert.equal(cmd.eventApart(world.get('event', ev)!.presentation), true);
  // Emptied: the setting goes, as in an old event.
  setTakesPart(world, ev, [{ entity: aria }]);
  setTakesPart(world, ev, []);
  assert.equal('takesPart' in JSON.parse(world.get('event', ev)!.presentation), false);
});

test('takes part: a deleted thing is left out when read; bad entries ignored; a missing one refused', () => {
  const { world, aria, bel, ev } = project();
  setTakesPart(world, ev, [{ entity: aria }, { entity: bel }]);
  cmd.deleteEntities(world, [bel]);
  assert.deepEqual(takesPartOf(world.get('event', ev)!.presentation, world), [{ entity: aria }]);
  assert.deepEqual(takesPartOf('{"takesPart":[1,null,{"x":2},{"entity":""},{"name":"Rome"}]}'), [{ name: 'Rome' }]);
  assert.deepEqual(takesPartOf('not json'), []);
  assert.throws(() => setTakesPart(world, ev, [{ entity: 'nobody' }]));
});

test('takes part: a typed name finds a thing of the map by name or a former name; else kept as typed', () => {
  const { world, aria, hero } = project();
  assert.deepEqual(fromTyped(world, ' aria '), { entity: aria });
  assert.deepEqual(fromTyped(world, 'Ilsabeth', (id) => (id === hero ? ['Ilsabeth'] : [])), { entity: hero });
  assert.deepEqual(fromTyped(world, 'The Pope'), { name: 'The Pope' });
  assert.equal(fromTyped(world, '   '), null);
  assert.deepEqual(toggled([{ name: 'A' }], { name: 'a' }), []);
  assert.deepEqual(toggled([{ name: 'A' }], { entity: aria }), [{ name: 'A' }, { entity: aria }]);
});

test('takes part: its changes suggest who (renamed, both sides of a relationship), and fill nothing in', () => {
  const { world, aria, bel, hero, ev } = project();
  assert.deepEqual(suggestedTakesPart(world, ev), []);
  cmd.renameFrom(world, { entity: hero, name: 'Ilse the Elder', mode: { kind: 'new', eventId: ev } });
  cmd.relate(world, { kind: 'war', a: bel, b: aria, mode: { kind: 'new', eventId: ev } });
  assert.deepEqual(suggestedTakesPart(world, ev), [hero, bel, aria]);
  assert.deepEqual(takesPartOf(world.get('event', ev)!.presentation), [], 'nothing filled in unasked');
});
