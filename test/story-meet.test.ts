// (D629, story line step 3) Lines meeting at the stops they share: the order of the lines, one stop for the lines
// that meet, the lines coming over to it and back, how tangled they are, gathered stops joined, the setting kept, and
// the small mends (a typed name matched to the one thing it begins; who takes part given to a new event).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian } from '../src/core-time/index.ts';
import { fromTyped, takesPartOf } from '../src/domain/takes-part.ts';
import { storySettings, saveStory, createStoryWith, DEFAULT_STORY } from '../src/domain/story.ts';
import { RECIPES } from '../src/domain/story-recipes.ts';
import { layoutStoryline, orderLines, lineCrossings, type SLEvent, type SLOptions } from '../src/ui/storyline-layout.ts';

const ev = (id: string, t0: number, lines: string[]): SLEvent => ({ id, t0, t1: null, lines, box: { w: 80, h: 30 } });
const opts = (o: Partial<SLOptions> = {}): SLOptions => ({ ruler: 'even', step: 150, pxPerYear: 1, lines: ['a', 'b', 'c', 'd'], folded: new Set(), ...o });

// Four lines, each busy; a and d meet often, b and c each keep to themselves.
const story = (): SLEvent[] => {
  const out: SLEvent[] = [];
  for (let i = 0; i < 8; i++) for (const l of ['a', 'b', 'c', 'd']) out.push(ev(`${l}${i}`, 1000 + i * 10 + 'abcd'.indexOf(l), [l]));
  out.push(ev('ad1', 1015, ['a', 'd']), ev('ad2', 1045, ['a', 'd']), ev('bc', 1065, ['b', 'c']));
  return out;
};

test('meeting: the lines ordered so that those meeting often lie side by side; steady; lines sharing nothing keep their place', () => {
  assert.deepEqual(orderLines(story(), ['a', 'b', 'c', 'd']).indexOf('d') - orderLines(story(), ['a', 'b', 'c', 'd']).indexOf('a'), 1);
  // Nothing shared: as given.
  assert.deepEqual(orderLines([ev('x', 1, ['a']), ev('y', 2, ['b'])], ['a', 'b', 'c']), ['a', 'b', 'c']);
  // Equal choices keep the order given (no move without a gain).
  assert.deepEqual(orderLines([ev('x', 1, ['a', 'b']), ev('y', 2, ['c', 'd'])], ['a', 'b', 'c', 'd']), ['a', 'b', 'c', 'd']);
  // A line that shares nothing (Other events) stays last.
  const o = orderLines([...story(), ev('o', 1003, ['other'])], ['a', 'b', 'c', 'd', 'other']);
  assert.equal(o[o.length - 1], 'other');
  // Steady: one event more, of one line alone, moves nothing; one more meeting of a and d, nothing either.
  const before = orderLines(story(), ['a', 'b', 'c', 'd']);
  assert.deepEqual(orderLines([...story(), ev('b9', 1100, ['b'])], ['a', 'b', 'c', 'd']), before);
  assert.deepEqual(orderLines([...story(), ev('ad3', 1077, ['a', 'd'])], ['a', 'b', 'c', 'd']), before);
});

test('meeting: one stop on the highest line, the others come over to it and back; bridged as before when not asked', () => {
  const evs = story();
  const apart = layoutStoryline(evs, opts());
  assert.equal(apart.meets.length, 0);
  assert.equal(apart.stops.filter((s) => s.id === 'ad1').length, 2, 'bridged: a stop on each line');
  assert.ok(apart.bridges.some((b) => b.id === 'ad1'));
  assert.deepEqual(apart.lines.map((l) => l.id), ['a', 'b', 'c', 'd'], 'bridged: the order given');

  const met = layoutStoryline(evs, opts({ meet: true }));
  const order = met.lines.map((l) => l.id);
  assert.equal(Math.abs(order.indexOf('a') - order.indexOf('d')), 1);
  const one = met.stops.filter((s) => s.id === 'ad1');
  assert.equal(one.length, 1, 'met: one stop');
  const host = met.lines.find((l) => l.id === one[0].line)!;
  assert.equal(host.id, order.indexOf('a') < order.indexOf('d') ? 'a' : 'd', 'on the higher of the two');
  assert.equal(one[0].side, -1, 'named above (the others come in under it)');
  const mt = met.meets.find((x) => x.id === 'ad1')!;
  assert.deepEqual(mt.lines.length, 2);
  assert.ok(mt.y1 > mt.y0);
  assert.ok(!met.bridges.some((b) => b.id === 'ad1' || b.id === 'ad2' || b.id === 'bc'), 'no bridges where lines meet');
  // The other line comes to the stop: its path passes under the stop there, and is on its own level elsewhere.
  const other = mt.lines[1], path = met.paths.find((p) => !p.strand && p.line === other)!, oy = met.lines.find((l) => l.id === other)!.y;
  assert.ok(path.pts.some(([x, y]) => Math.abs(y - mt.y1) < 0.01 && x <= mt.x0), 'runs beside the stop');
  assert.ok(path.pts.some(([, y]) => y === oy), 'and on its own level');
  // Tangles: bridged across a line in between, met side by side, crossing nothing.
  const t0 = lineCrossings(apart), t1 = lineCrossings(met);
  assert.ok(t0.crossings >= 2, `bridged crossings ${t0.crossings}`);
  assert.equal(t1.crossings, 0, 'met: no line crossed');
  assert.equal(t0.bends, 0);
  assert.ok(t1.bends >= 2 && t1.bends <= 6, `bends ${t1.bends}`);
});

test('meeting: met twice with nothing between, a line stays with the other; it starts on its own level, by its name', () => {
  const evs = [ev('a0', 1000, ['a']), ev('m1', 1001, ['a', 'b']), ev('m2', 1002, ['a', 'b']), ev('a3', 1003, ['a']), ev('b4', 1004, ['b'])];
  const l = layoutStoryline(evs, opts({ lines: ['a', 'b'], meet: true }));
  assert.equal(l.meets.length, 2);
  const pb = l.paths.find((p) => !p.strand && p.line === 'b')!, lb = l.lines.find((x) => x.id === 'b')!;
  assert.ok(pb.pts[0][1] === lb.y && pb.pts[0][0] <= lb.x0, 'starts on its own level, at its start');
  // Up once, through both meetings, down once.
  assert.equal(pb.pts.filter(([, y], i) => i > 0 && y === lb.y && pb.pts[i - 1][1] !== lb.y).length, 1);
  assert.equal(lineCrossings(l).bends, 2);
});

test('meeting: a stop in a box stays bridged; gathered stops holding the same events are joined (both ways)', () => {
  // On b the shared event lies inside a longer one (in its box): it stays bridged to a.
  const evs = [ev('a0', 1000, ['a']), { ...ev('long', 1004, ['b']), t1: 1012 }, ev('s', 1005, ['a', 'b']), ev('a9', 1020, ['a'])];
  const l = layoutStoryline(evs, opts({ lines: ['a', 'b'], meet: true }));
  assert.equal(l.meets.length, 0);
  assert.ok(l.bridges.some((b) => b.id === 's'));
  // Zoomed out: many events at once on two lines gathered on each, joined.
  const many: SLEvent[] = [];
  for (let i = 0; i < 12; i++) many.push(ev(`e${i}`, 1000 + i * 0.1, i % 3 ? ['a', 'b'] : ['a']));
  for (const meet of [false, true]) {
    const g = layoutStoryline(many, opts({ lines: ['a', 'b'], step: 4, meet, m: { gather: 120 } }));
    const gs = g.stops.filter((x) => x.kind === 'gathered');
    assert.ok(new Set(gs.map((x) => x.line)).size === 2, 'gathered on both lines');
    assert.ok(g.bridges.length >= 1, `joined (${meet ? 'meet' : 'bridged'})`);
  }
});

test('meeting: an event gathered on the highest line keeps its name and room on the line below', () => {
  const evs: SLEvent[] = [];
  for (let i = 0; i < 6; i++) evs.push(ev(`a${i}`, 1000 + i * 0.1, ['a']));
  evs.push(ev('s', 1000.25, ['a', 'b']), ev('b9', 1200, ['b']));
  const l = layoutStoryline(evs, opts({ lines: ['a', 'b'], ruler: 'time', pxPerYear: 1, meet: true, m: { gather: 120 } }));
  assert.ok(l.stops.some((x) => x.kind === 'gathered' && x.line === 'a' && x.gathered!.includes('s')), 'gathered on a');
  const onB = l.stops.find((x) => x.id === 's' && x.line === 'b')!;
  assert.equal(onB.w, 80, 'its name has its room on b');
});

test('meeting: fast enough to lay out on every change (1,500 events, 24 lines)', () => {
  const evs: SLEvent[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lines = Array.from({ length: 24 }, (_, i) => `l${i}`);
  for (let i = 0; i < 1500; i++) {
    const k = rnd() < 0.3 ? 2 + Math.floor(rnd() * 3) : 1, ls = new Set<string>();
    while (ls.size < k) ls.add(lines[Math.floor(rnd() * 24)]);
    evs.push(ev(`e${i}`, 1000 + i * 0.7 + rnd() * 3, [...ls]));
  }
  layoutStoryline(evs, opts({ lines, meet: true, m: { gather: 120 } }));
  const t = performance.now();
  const l = layoutStoryline(evs, opts({ lines, meet: true, m: { gather: 120 } }));
  const ms = performance.now() - t;
  assert.ok(l.meets.length > 0);
  assert.ok(ms < 1500, `took ${ms.toFixed(0)} ms`);
});

test('meeting: the setting kept (missing: bridged as before); the metro chart meets', () => {
  const world = new World();
  cmd.seedProject(world, 'Meet');
  const id = createStoryWith(world, 'Story line', { ...DEFAULT_STORY }).result;
  assert.equal(storySettings(world, id).meet, undefined);
  saveStory(world, id, (x) => ({ ...x, lines: 'takesPart', meet: true }), 'Meet');
  assert.equal(storySettings(world, id).meet, true);
  saveStory(world, id, (x) => ({ ...x, meet: false }), 'Apart');
  assert.equal(storySettings(world, id).meet, false);
  assert.equal(RECIPES.find((r) => r.id === 'metro')!.make!({ eras: [] }).meet, true);
});

test('mends: a typed name matched to the one thing whose name begins with it as whole words; a new event given who takes part', () => {
  const world = new World();
  cmd.seedProject(world, 'Names');
  const kublai = cmd.createEntity(world, { type_id: 'character', name: 'Kublai Khan' }).result;
  cmd.createEntity(world, { type_id: 'character', name: 'Ögedei Khan' });
  cmd.createEntity(world, { type_id: 'character', name: 'Möngke Khan' });
  cmd.createEntity(world, { type_id: 'character', name: 'Möngke Temür' });
  assert.deepEqual(fromTyped(world, 'Kublai'), { entity: kublai });
  assert.deepEqual(fromTyped(world, 'kublai khan'), { entity: kublai });
  assert.deepEqual(fromTyped(world, 'Kub'), { name: 'Kub' }, 'not part of a word');
  assert.deepEqual(fromTyped(world, 'Möngke'), { name: 'Möngke' }, 'never a guess between several');
  assert.deepEqual(fromTyped(world, 'Batu'), { name: 'Batu' });
  const e = cmd.createEvent(world, { name: 'Kurultai', start: gregorian.fromCivil({ year: 1260, month: 5, day: 5 }), presentation: JSON.stringify({ takesPart: [{ entity: kublai }] }) }).result;
  assert.deepEqual(takesPartOf(world.get('event', e)!.presentation, world), [{ entity: kublai }]);
});
