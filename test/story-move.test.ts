// (D626, story line step 4) Changing things on the story line: a stop dropped at another date, on another group's line
// or in a longer event's box; chosen events pulled out as a side story. Each through the existing commands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs, type RowDiff } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, toApproxYear, fromStore } from '../src/core-time/index.ts';
import { snapNear, dateAt, dropAt, planStopDrop, applyDrop, pullOut } from '../src/ui/story-move.ts';

const Y = (y: number, m = 1, d = 1) => gregorian.fromCivil({ year: y, month: m, day: d });
const fmt = (t: ReturnType<typeof Y>) => gregorian.format(t, 'day');
function project() {
  const world = new World();
  cmd.seedProject(world, 'Moves');
  return world;
}
/** Every command run, its changes kept so they can be undone together (as the view's one gesture). */
function runner(world: World) {
  const diffs: RowDiff[] = [];
  const run = <T>(fn: (w: World) => cmd.CommandResult<T>): T | undefined => { const r = fn(world); diffs.push(...r.diffs); return r.result; };
  return { run, undo: () => world.applyDiffs(invertDiffs(diffs)) };
}
const startOf = (w: World, id: string) => gregorian.toCivil(fromStore(w.get('event', id)!.start_day, w.get('event', id)!.start_ms));

test('story line moves: a date from a place, rounded as the event was entered; drawn to dates near', () => {
  const y = toApproxYear(Y(1215, 6, 15));
  assert.deepEqual(gregorian.toCivil(dateAt(y, 'year', false, gregorian)), { ...gregorian.toCivil(Y(1215)) });
  assert.deepEqual(gregorian.toCivil(dateAt(toApproxYear(Y(1215, 9, 1)), 'year', false, gregorian)), gregorian.toCivil(Y(1216)));
  assert.equal(gregorian.toCivil(dateAt(y, 'month', false, gregorian)).month, 6);
  assert.equal(gregorian.toCivil(dateAt(y, 'day', false, gregorian)).day, 15);
  const snaps = [{ y: 1200, t: Y(1200) }, { y: 1210, t: Y(1210) }];
  assert.equal(snapNear(1209.5, snaps, 1)?.y, 1210);
  assert.equal(snapNear(1205, snaps, 1), null);
});

test('story line moves: the innermost box under the point, else the line under it or the nearest', () => {
  const grounds = [{ id: 'big', line: 'a', x0: 0, x1: 500, y0: 0, y1: 200 }, { id: 'small', line: 'a', x0: 100, x1: 200, y0: 50, y1: 120 }];
  const lines = [{ id: 'a', y: 100, top: 0, bottom: 210 }, { id: 'b', y: 300, top: 260, bottom: 340 }];
  assert.equal(dropAt(grounds, lines, 150, 80, ['x']).box?.id, 'small');
  assert.equal(dropAt(grounds, lines, 150, 80, ['small']).box?.id, 'big', 'never into itself');
  assert.equal(dropAt(grounds, lines, 600, 300, ['x']).line, 'b');
  assert.equal(dropAt(grounds, lines, 600, 245, ['x']).line, 'b', 'between: the nearer');
});

test('story line moves: dropped at another date, moved with those chosen beside it, map changes carried; one undo', () => {
  const world = project();
  const a = cmd.createEvent(world, { name: 'Siege', start: Y(1220), end: Y(1221), precision: 'year' }).result;
  const b = cmd.createEvent(world, { name: 'Raid', start: Y(1225) }).result;
  const plan = planStopDrop(world, { id: a, from: '__story', start: Y(1230), line: null, box: null, others: [b], byGroups: false }, fmt);
  assert.equal(plan.retime.length, 2);
  assert.ok(plan.retime.every((r) => r.carry), 'map changes at their own dates go along');
  assert.equal(plan.groups.length, 0);
  const r = runner(world);
  applyDrop(plan, r.run);
  assert.equal(startOf(world, a).year, 1230);
  assert.equal(startOf(world, b).year, 1235);
  assert.equal(gregorian.toCivil(fromStore(world.get('event', a)!.end_day!, 0)).year, 1231, 'its length kept');
  r.undo();
  assert.equal(startOf(world, a).year, 1220);
  assert.equal(startOf(world, b).year, 1225);
});

test('story line moves: onto another group\'s line, out of the one it left and into that one', () => {
  const world = project();
  const war = cmd.createEventGroup(world, 'War').result, court = cmd.createEventGroup(world, 'Court').result;
  const a = cmd.createEvent(world, { name: 'Battle', start: Y(1220), groups: [war, court] }).result;
  const b = cmd.createEvent(world, { name: 'Edict', start: Y(1221), groups: [court] }).result;
  const plan = planStopDrop(world, { id: a, from: war, start: Y(1220), line: cmd.UNGROUPED, box: null, others: [], byGroups: true }, fmt);
  assert.equal(plan.retime.length, 0, 'not moved along: the date stays');
  assert.match(plan.label, /to no chapter/);
  const r = runner(world);
  applyDrop(plan, r.run);
  assert.deepEqual(cmd.groupsOfEvent(world, a), [court], 'out of War only');
  r.undo();
  const plan2 = planStopDrop(world, { id: b, from: court, start: Y(1221), line: war, box: null, others: [], byGroups: true }, fmt);
  applyDrop(plan2, runner(world).run);
  assert.deepEqual(cmd.groupsOfEvent(world, b), [war]);
  // (One story: a line moved onto changes no group.)
  assert.equal(planStopDrop(world, { id: b, from: '__story', start: Y(1221), line: 'x', box: null, others: [], byGroups: false }, fmt).groups.length, 0);
});

test('story line moves: into a longer event\'s box, its dates put inside (length kept), a group shared; why not, where not', () => {
  const world = project();
  const war = cmd.createEventGroup(world, 'War').result, court = cmd.createEventGroup(world, 'Court').result;
  const reign = cmd.createEvent(world, { name: 'Reign', start: Y(1200), end: Y(1240), groups: [court] }).result;
  const siege = cmd.createEvent(world, { name: 'Siege', start: Y(1250), end: Y(1253), groups: [war] }).result;
  cmd.setEventApart(world, siege, true);
  const plan = planStopDrop(world, { id: siege, from: '__story', start: Y(1239), line: '__story', box: reign, others: [], byGroups: false }, fmt);
  assert.deepEqual(plan.retime[0].end, Y(1240), 'moved back so it ends where the longer one does');
  assert.deepEqual(plan.groups, [{ id: siege, from: null, to: court }], 'given a group of the longer one');
  assert.ok(plan.unApart);
  const r = runner(world);
  applyDrop(plan, r.run);
  assert.deepEqual(cmd.groupsOfEvent(world, siege).sort(), [court, war].sort());
  assert.equal(cmd.eventApart(world.get('event', siege)!.presentation), false);
  r.undo();
  assert.equal(cmd.eventApart(world.get('event', siege)!.presentation), true);
  assert.equal(startOf(world, siege).year, 1250);
  // Too long to go inside; a group whose events never go inside.
  const age = cmd.createEvent(world, { name: 'Age', start: Y(1100), end: Y(1300) }).result;
  assert.throws(() => planStopDrop(world, { id: age, from: '__story', start: Y(1210), line: null, box: reign, others: [], byGroups: false }, fmt), /cannot go inside/);
  cmd.setGroupApart(world, court, true);
  assert.throws(() => planStopDrop(world, { id: siege, from: '__story', start: Y(1210), line: null, box: reign, others: [], byGroups: false }, fmt), /never go inside/);
});

test('story line moves: chosen events pulled out as a side story, a group of their own; one undo', () => {
  const world = project();
  const war = cmd.createEventGroup(world, 'War').result;
  const a = cmd.createEvent(world, { name: 'Flight', start: Y(1220), groups: [war] }).result;
  const b = cmd.createEvent(world, { name: 'Exile', start: Y(1222) }).result;
  const r = runner(world);
  const g = pullOut([a, b], 'The prince abroad', r.run)!;
  assert.equal(world.get('event_group', g)!.name, 'The prince abroad');
  assert.deepEqual(cmd.groupsOfEvent(world, a), [g]);
  assert.deepEqual(cmd.groupsOfEvent(world, b), [g]);
  r.undo();
  assert.equal(world.get('event_group', g), undefined);
  assert.deepEqual(cmd.groupsOfEvent(world, a), [war]);
});
