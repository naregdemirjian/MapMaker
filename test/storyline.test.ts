import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutStoryline, nestEvents, ruler, type SLEvent, type SLOptions } from '../src/ui/storyline-layout.ts';

const ev = (id: string, t0: number, t1: number | null = null, lines = ['a']): SLEvent => ({ id, t0, t1, lines, labelW: 80 });
const opts = (o: Partial<SLOptions> = {}): SLOptions => ({ ruler: 'even', step: 150, pxPerYear: 1, lines: ['a'], folded: new Set(), ...o });

test('story line: nothing overlaps, one line, stops in order a step apart, names above and below in turn', () => {
  const l = layoutStoryline([ev('c', 1050), ev('a', 812), ev('b', 840)], opts());
  assert.deepEqual(l.stops.map((s) => s.id), ['a', 'b', 'c']);
  assert.deepEqual(l.stops.map((s) => s.x0 - l.stops[0].x0), [0, 150, 300]);
  assert.ok(l.stops.every((s) => s.y === l.lines[0].y), 'all on the line');
  assert.deepEqual(l.stops.map((s) => s.side), [-1, 1, -1]);
  assert.equal(l.paths.filter((p) => p.strand).length, 0);
});

test('story line: two things at once split into strands and join again', () => {
  const l = layoutStoryline([ev('a', 1000), ev('n', 1010, 1020), ev('s', 1015, 1025), ev('z', 1030)], opts());
  const y = l.lines[0].y, at = (id: string) => l.stops.find((s) => s.id === id)!;
  assert.equal(at('a').y, y); assert.equal(at('z').y, y); assert.equal(at('n').y, y);
  assert.ok(at('s').y < y, 'the second on a strand above');
  assert.equal(l.paths.filter((p) => p.strand).length, 1);
  // Two at the very same moment split too.
  const m = layoutStoryline([ev('a', 1000), ev('b', 1000)], opts());
  assert.notEqual(m.stops[0].y, m.stops[1].y);
});

test('story line: what lies inside a longer event is laid on its ground; folded, it is one stop and takes no room', () => {
  const evs = [ev('before', 1000), ev('war', 1071, 1079), ev('north', 1072, 1076), ev('south', 1073, 1077), ev('battle', 1074), ev('after', 1100)];
  assert.deepEqual(nestEvents(evs).map((n) => `${n.e.id}:${n.kids.map((k) => k.e.id).join(',')}`), ['before:', 'war:north,south', 'after:']);
  const l = layoutStoryline(evs, opts());
  const g = l.grounds.find((x) => x.id === 'war')!;
  assert.ok(g && g.within === 3);
  assert.ok(l.grounds.some((x) => x.id === 'north'), 'a ground inside a ground');
  for (const id of ['south', 'battle']) { const s = l.stops.find((x) => x.id === id)!; assert.ok(s.x0 >= g.x0 && s.x1 <= g.x1 && s.y >= g.y0 && s.y <= g.y1, `${id} on the ground`); }
  assert.ok(!l.stops.some((s) => s.id === 'war'));
  const f = layoutStoryline(evs, opts({ folded: new Set(['war']) }));
  assert.equal(f.stops.find((s) => s.id === 'war')!.within, 3);
  assert.deepEqual(f.stops.map((s) => s.id), ['before', 'war', 'after']);
  assert.ok(f.width < l.width, 'no room for what is folded away');
});

test('story line: the even ruler marks long quiet gaps and gives every place a date; by time, true distances', () => {
  const r = ruler([812, 840, 1050, 1071, 1072, 1073], [], { ruler: 'even', step: 100, pxPerYear: 1 });
  assert.deepEqual(r.gaps.map((g) => Math.round(g.years)), [210]);
  for (const t of [812, 830, 1050, 1072.5]) assert.ok(Math.abs(r.tOf(r.xOf(t)) - t) < 1e-6);
  assert.ok(r.xOf(700) < r.xOf(812) && r.xOf(1200) > r.xOf(1073));
  const t = ruler([800, 900, 1000], [], { ruler: 'time', step: 100, pxPerYear: 2 });
  assert.equal(t.xOf(900) - t.xOf(800), 200);
});

test('story line: a line for each group; an event on two lines is on both, bridged; a line with no events is left out', () => {
  const l = layoutStoryline([ev('x', 1000, null, ['a']), ev('y', 1010, null, ['b']), ev('both', 1020, null, ['a', 'b'])], opts({ lines: ['a', 'empty', 'b'] }));
  assert.deepEqual(l.lines.map((x) => x.id), ['a', 'b']);
  assert.ok(l.lines[0].bottom < l.lines[1].top);
  assert.equal(l.stops.filter((s) => s.id === 'both').length, 2);
  assert.equal(l.bridges.length, 1);
  assert.equal(l.bridges[0].y0, l.lines[0].y); assert.equal(l.bridges[0].y1, l.lines[1].y);
});

test('story line: names that would run into each other go a level further out', () => {
  const l = layoutStoryline([ev('a', 1), ev('b', 2), ev('c', 3), ev('d', 4), ev('e', 5)].map((e) => ({ ...e, labelW: 200 })), opts({ step: 60 }));
  const up = l.stops.filter((s) => s.side < 0);
  assert.ok(new Set(up.map((s) => s.level)).size > 1);
});
