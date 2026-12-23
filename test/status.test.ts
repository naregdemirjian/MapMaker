// How far a thing is, as the user says it (D679): said, changed and taken back, each one step to undo; what still wants
// drawing; what a chapter has of each; and the guess which events are likely to want land.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { gregorian } from '../src/core-time/index.ts';
import * as cmd from '../src/domain/commands.ts';
import { eventFacts } from '../src/domain/event-table.ts';
import { UNSORTED } from '../src/domain/chapters.ts';
import { chapterProgress, drawnTest, landLikely, progressSays, setStatus, statuses, statusOf, statusStamp, statusesOf } from '../src/domain/status.ts';

const year = (y: number) => gregorian.fromCivil({ year: y });
function project() {
  const world = new World();
  cmd.seedProject(world, 'Status');
  const engine = new Engine(world), ev = (name: string, y: number, type_id = 'general') => cmd.createEvent(world, { name, type_id, start: year(y) }).result;
  return { world, engine, ev };
}

test('nothing is said until the user says it; said, changed and taken back, each undone', () => {
  const { world, ev } = project(), a = ev('The siege', 1240), b = ev('The retreat', 1242);
  assert.equal(statuses(world).size, 0);
  assert.equal(statusOf(world, 'event', a), null);
  const said = setStatus(world, 'event', [a, b], 'check');
  assert.equal(said.label, '2 events: to check');
  assert.deepEqual([statusOf(world, 'event', a), statusOf(world, 'event', b)], ['check', 'check']);
  const done = setStatus(world, 'event', [a], 'done');
  assert.equal(done.label, '“The siege”: done');
  assert.equal(statusOf(world, 'event', a), 'done');
  world.applyDiffs(invertDiffs(done.diffs));
  assert.equal(statusOf(world, 'event', a), 'check');
  setStatus(world, 'event', [a, b], null);
  assert.equal(statuses(world).size, 0);
  assert.equal(world.all('meta').filter((m) => m.key.startsWith('status:')).length, 0);
});

test('every kind of thing has one; only an event can have nothing to draw', () => {
  const { world, ev } = project();
  ev('War', 1200);
  const who = cmd.createEntity(world, { type_id: 'polity', name: 'Rus' }).result, chapter = cmd.createEventGroup(world, 'West').result, map = world.all('map_space')[0].id;
  setStatus(world, 'entity', [who], 'draft'); setStatus(world, 'chapter', [chapter], 'done'); setStatus(world, 'map', [map], 'check');
  assert.deepEqual([statusOf(world, 'entity', who), statusOf(world, 'chapter', chapter), statusOf(world, 'map', map), statusOf(world, 'event', who)], ['draft', 'done', 'check', null]);
  assert.ok(!statusesOf('entity').includes('none') && statusesOf('event').includes('none'));
  assert.throws(() => setStatus(world, 'entity', [who], 'none'));
  assert.throws(() => setStatus(world, 'event', ['gone'], 'done'));
});

test('another setting of the project does not count as a change of them', () => {
  const { world, ev } = project(), a = ev('The siege', 1240);
  setStatus(world, 'event', [a], 'draft');
  const at = statusStamp(world), all = statuses(world), drawn = drawnTest(world);
  setStatus(world, 'event', [a], 'draft');
  cmd.setGroupApart(world, cmd.createEventGroup(world, 'West').result, true);
  assert.equal(statusStamp(world), at);
  assert.equal(statuses(world), all);
  assert.equal(drawnTest(world), drawn);
  setStatus(world, 'event', [a], 'check');
  assert.notEqual(statusStamp(world), at);
});

test('an event with nothing to draw no longer counts as unfinished; a chapter adds up its own and those inside it', () => {
  const { world, ev } = project();
  const west = cmd.createEventGroup(world, 'West').result, kiev = cmd.createEventGroup(world, 'Kiev', undefined, { parent: west }).result;
  const siege = ev('The siege', 1240, 'war'), dies = ev('Ögedei dies', 1241, 'collapse'), other = ev('Elsewhere', 1250);
  cmd.setEventGroups(world, siege, [kiev]); cmd.setEventGroups(world, dies, [west]);
  const events = world.all('event').filter((e) => [siege, dies, other].includes(e.id));
  assert.deepEqual([siege, dies].map((id) => drawnTest(world)(id)), [false, false]);
  assert.deepEqual(progressSays(chapterProgress(world, events, 'main').get(west)), ['2 still to draw']);
  setStatus(world, 'event', [dies], 'none'); setStatus(world, 'event', [siege], 'check');
  assert.deepEqual([siege, dies].map((id) => drawnTest(world)(id)), [false, true]);
  const p = chapterProgress(world, events, 'main');
  assert.deepEqual(p.get(west), { events: 2, toDraw: 1, draft: 0, check: 1, done: 0 });
  assert.deepEqual(p.get(kiev), { events: 1, toDraw: 1, draft: 0, check: 1, done: 0 });
  assert.deepEqual(progressSays(p.get(west)), ['1 still to draw', '1 to check']);
  // (D688) Those in no chapter have a count of their own.
  assert.deepEqual(p.get(UNSORTED), { events: 1, toDraw: 1, draft: 0, check: 0, done: 0 });
  assert.deepEqual(progressSays(undefined), []);
});

test('which events with nothing drawn may want land: by the name, by what the type has here, else by the type', () => {
  const { world, engine, ev } = project();
  const get = (id: string) => world.get('event', id)!, likely = (id: string) => landLikely(world)(get(id));
  const war = ev('Berke and Hulagu at war', 1262, 'war'), death = ev('Hulagu dies', 1265, 'collapse'), made = ev('Güyük made Great Khan', 1246, 'founding'), walls = ev('Karakorum walled', 1235, 'founding'), trip = ev('Marco Polo sets out', 1271);
  assert.deepEqual([war, death, made, walls, trip].map(likely), [true, false, false, true, false]);
  // (A project that puts its land into plain events: one more of them may well want land.)
  const plain = Array.from({ length: 5 }, (_, i) => ev(`Step ${i}`, 1300 + i)), who = cmd.createEntity(world, { type_id: 'polity', name: 'Rus' }).result, two = cmd.createEntity(world, { type_id: 'polity', name: 'Cumans' }).result;
  const space = world.all('map_space')[0].id, layer = world.all('layer').find((l) => l.space_id === space && l.kind === 'partition')!.id;
  assert.equal(likely(plain[0]), false);
  for (const id of plain.slice(0, 4)) cmd.annex(world, engine, { spaceId: space, layerId: layer, eventId: id, from: who, to: two });
  assert.equal(eventFacts(world).get(plain[0])?.changes[0][0], 'annex');
  assert.equal(likely(plain[4]), true);
  assert.equal(likely(death), false);
});
