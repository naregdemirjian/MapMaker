// (D628, story line step 2, second half) A line for each who takes part: the lines, their order and names, an event on
// several lines bridged, the setting kept, and a stop dropped onto another one's line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs, type RowDiff } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian } from '../src/core-time/index.ts';
import { takesPartOf, setTakesPart, partLine, partOfLine, partLines, partLineName, isPartLine, type TakesPart } from '../src/domain/takes-part.ts';
import { storySettings, saveStory, createStoryWith, type StorySettings } from '../src/domain/story.ts';
import { layoutStoryline, type SLEvent } from '../src/ui/storyline-layout.ts';
import { planStopDrop, applyDrop } from '../src/ui/story-move.ts';

const D = (y: number) => gregorian.fromCivil({ year: y, month: 1, day: 1 });
const fmt = (t: ReturnType<typeof D>) => gregorian.format(t, 'day');
function project() {
  const world = new World();
  cmd.seedProject(world, 'Parts');
  const aria = cmd.createEntity(world, { type_id: 'character', name: 'Aria' }).result;
  const bren = cmd.createEntity(world, { type_id: 'character', name: 'Bren' }).result;
  const ev = (name: string, y: number, who: TakesPart[]) => { const id = cmd.createEvent(world, { name, start: D(y) }).result; if (who.length) setTakesPart(world, id, who); return id; };
  const leaves = ev('Aria leaves', 1000, [{ entity: aria }]);
  const meet = ev('Aria meets Bren', 1003, [{ entity: aria }, { entity: bren }]);
  const league = ev('The League', 1004, [{ name: 'the League' }]);
  const war = ev('War', 1008, [{ entity: bren }, { name: 'THE LEAGUE' }]);
  const comet = ev('A comet', 1009, []);
  return { world, aria, bren, leaves, meet, league, war, comet };
}
function runner(world: World) {
  const diffs: RowDiff[] = [];
  const run = <T>(fn: (w: World) => cmd.CommandResult<T>): T | undefined => { const r = fn(world); diffs.push(...r.diffs); return r.result; };
  return { run, undo: () => world.applyDiffs(invertDiffs(diffs)) };
}

test('who takes part: a line each, keyed alike at every event, in the order they first take part', () => {
  const { world, aria, bren } = project();
  assert.equal(partLine({ entity: aria }), `part:e:${aria}`);
  assert.equal(partLine({ name: 'The League' }), partLine({ name: 'the league' }), 'a typed name whatever its case');
  assert.deepEqual(partOfLine(partLine({ entity: bren })), { entity: bren });
  assert.deepEqual(partOfLine('part:n:the league'), { name: 'the league' });
  assert.equal(partOfLine('grp_1'), null);
  assert.equal(isPartLine('__ungrouped'), false);
  const events = world.all('event').map((e) => ({ t0: e.start_day, parts: takesPartOf(e.presentation, world) }));
  const name = (o: TakesPart) => ('entity' in o ? world.get('entity', o.entity)!.name : o.name);
  const lines = partLines(events, name);
  assert.deepEqual(lines.map((l) => name(l.one)), ['Aria', 'Bren', 'the League'], 'first taking part first; a name as first written');
  assert.equal(partLineName(world, partLine({ name: 'THE LEAGUE' })), 'the League');
  assert.equal(partLineName(world, partLine({ entity: aria })), 'Aria');
  // At one date: by name.
  assert.deepEqual(partLines([{ t0: 5, parts: [{ name: 'Zed' }, { name: 'Abe' }] }], name).map((l) => name(l.one)), ['Abe', 'Zed']);
});

test('who takes part: the setting kept; old story lines read as before', () => {
  const { world } = project();
  const id = saveStory(world, null, (s) => ({ ...s, lines: 'takesPart' }), 'A line for each who takes part').result;
  assert.equal(storySettings(world, id).lines, 'takesPart');
  const g = createStoryWith(world, 'Groups', { lines: 'groups' } as unknown as StorySettings).result;
  assert.equal(storySettings(world, g).lines, 'groups');
  const old = createStoryWith(world, 'Old', {} as unknown as StorySettings).result;
  assert.equal(storySettings(world, old).lines, 'one', 'kept before: one story, as before');
});

test('who takes part: an event with several is on each of their lines, its stops bridged; nobody: Other events', () => {
  const { world, meet, comet } = project();
  const evs: SLEvent[] = world.all('event').map((e) => {
    const parts = takesPartOf(e.presentation, world);
    return { id: e.id, t0: e.start_day / 365, t1: null, lines: parts.length ? parts.map(partLine) : [cmd.UNGROUPED], box: { w: 60, h: 20 } };
  });
  const lines = [...partLines(world.all('event').map((e) => ({ t0: e.start_day, parts: takesPartOf(e.presentation, world) })), (o) => ('entity' in o ? o.entity : o.name)).map((l) => l.line), cmd.UNGROUPED];
  const laid = layoutStoryline(evs, { ruler: 'even', step: 120, pxPerYear: 1, lines, folded: new Set() });
  assert.equal(laid.lines.length, 4, 'Aria, Bren, the League, Other events');
  assert.equal(laid.stops.filter((s) => s.id === meet).length, 2, 'on both lines');
  assert.deepEqual(laid.bridges.map((b) => b.id).sort(), [meet, world.all('event').find((e) => e.name === 'War')!.id].sort(), 'each event with two joined');
  assert.equal(laid.stops.find((s) => s.id === comet)!.line, cmd.UNGROUPED);
});

test('who takes part: a stop dropped onto another one\'s line changes who takes part, one undo; refused where already; onto Other events', () => {
  const { world, aria, bren, leaves, meet, league, comet } = project();
  const A = partLine({ entity: aria }), B = partLine({ entity: bren }), L = partLine({ name: 'the League' });
  // From Aria's line onto Bren's: Aria out, Bren in.
  const plan = planStopDrop(world, { id: leaves, from: A, start: D(1000), line: B, box: null, others: [], byGroups: false, byParts: true }, fmt);
  assert.deepEqual(plan.groups, []);
  assert.equal(plan.label, '"Aria leaves" to Bren');
  const r = runner(world);
  applyDrop(plan, r.run);
  assert.deepEqual(takesPartOf(world.get('event', leaves)!.presentation), [{ entity: bren }]);
  r.undo();
  assert.deepEqual(takesPartOf(world.get('event', leaves)!.presentation), [{ entity: aria }], 'one undo');
  // Bren already takes part in the meeting: refused, saying why.
  assert.throws(() => planStopDrop(world, { id: meet, from: A, start: D(1003), line: B, box: null, others: [], byGroups: false, byParts: true }, fmt), /Bren already takes part in "Aria meets Bren"/);
  // Onto Other events: only the one left goes.
  const out = planStopDrop(world, { id: meet, from: A, start: D(1003), line: cmd.UNGROUPED, box: null, others: [], byGroups: false, byParts: true }, fmt);
  assert.equal(out.label, 'Aria out of "Aria meets Bren"');
  applyDrop(out, runner(world).run);
  assert.deepEqual(takesPartOf(world.get('event', meet)!.presentation), [{ entity: bren }]);
  // From Other events onto a typed name's line: that name added as first written (the view tells who a line is for).
  const named = new Map([[L, { name: 'the League' } as TakesPart]]);
  applyDrop(planStopDrop(world, { id: comet, from: cmd.UNGROUPED, start: D(1009), line: L, box: null, others: [league], byGroups: false, byParts: true, partOf: (l) => named.get(l) ?? null }, fmt), runner(world).run);
  assert.deepEqual(takesPartOf(world.get('event', comet)!.presentation), [{ name: 'the League' }]);
  assert.deepEqual(takesPartOf(world.get('event', league)!.presentation), [{ name: 'the League' }], 'one chosen with it, already there: left as it was');
});
