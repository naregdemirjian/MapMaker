// (D649) Story line step 9, the drawing: a line for each character from where it is placed on the maps, the lines
// coming together while characters are at one place (a stop of its own that holds nothing, named after the place), the
// line going back to its own level for what is its own meanwhile and after the last meeting, a line met by nobody
// making way, the time off the map, and the setting and the Journeys chart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutStoryline, orderLines, storyCrossings, labelRect, type SLEvent, type SLOptions, type SLSpan } from '../src/ui/storyline-layout.ts';
import { storySettings, saveStory } from '../src/domain/story.ts';
import { RECIPES } from '../src/domain/story-recipes.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, type Instant } from '../src/core-time/index.ts';
import { characterJourneys } from '../src/domain/story-journeys.ts';

const ev = (id: string, t0: number, lines: string[], t1: number | null = null, more: Partial<SLEvent> = {}): SLEvent => ({ id, t0, t1, lines, box: { w: 60, h: 28 }, pillW: 60, barW: 60, ...more });
const opts = (o: Partial<SLOptions> = {}): SLOptions => ({ ruler: 'time', step: 150, pxPerYear: 10, lines: ['a', 'b'], folded: new Set(), m: { gather: 0 }, meet: true, ...o });
const meeting = (id: string, t0: number, t1: number | null, lines: string[]) => ev(id, t0, lines, t1, { hollow: true, apart: true, who: lines });
const Y = (y: number) => gregorian.fromCivil({ year: y, month: 1 });

test('characters at one place for a while: their lines run together under one stop that holds nothing, named once', () => {
  const spans = new Map<string, SLSpan>([['a', { t0: 1000, t1: 1100 }], ['b', { t0: 1000, t1: 1100 }]]);
  const events = [ev('a1', 1005, ['a']), ev('b1', 1010, ['b']), meeting('place:0', 1020, 1060, ['a', 'b']), ev('a-in', 1040, ['a'], 1045), ev('b-in', 1030, ['b']), ev('b2', 1090, ['b'])];
  const laid = layoutStoryline(events, opts({ spans }));
  const a = laid.lines.find((l) => l.id === 'a')!, b = laid.lines.find((l) => l.id === 'b')!;
  for (const s of laid.stops) assert.ok(Number.isFinite(s.y) && Number.isFinite(s.x0), `${s.id} placed`);
  // One meeting, on the higher line; the place stop named only there (the other's is a mark of no height).
  assert.equal(laid.meets.length, 1);
  assert.deepEqual(laid.meets[0].lines, ['a', 'b']);
  const host = laid.stops.find((s) => s.id === 'place:0' && s.line === 'a')!;
  assert.ok(host.lasting && host.x1 - host.x0 >= 390, 'as long as they are there');
  // It holds nothing: what happens meanwhile is on the line itself, not in a box nor on a side line.
  assert.equal(laid.grounds.length, 0);
  assert.equal(laid.paths.filter((p) => p.strand).length, 0);
  const aIn = laid.stops.find((s) => s.id === 'a-in')!;
  assert.equal(aIn.y, a.y);
  // b comes over under a for the meeting, goes back to its own level for its own stop meanwhile, comes back, and
  // after the meeting goes on at its own level to its own stop and its end.
  const pb = laid.paths.find((p) => !p.strand && p.line === 'b')!.pts;
  const under = pb.filter(([, y]) => Math.abs(y - b.y) > 1);
  assert.ok(under.length >= 4 && under.every(([, y]) => y < b.y && y > a.y), 'under a');
  const bIn = laid.stops.find((s) => s.id === 'b-in')!;
  assert.equal(bIn.y, b.y);
  const atOwn = (x: number) => { for (let i = 1; i < pb.length; i++) { const [x0, y0] = pb[i - 1], [x1, y1] = pb[i]; if (x >= x0 && x <= x1) return Math.abs(y0 - b.y) < 1 && Math.abs(y1 - b.y) < 1; } return false; };
  assert.ok(atOwn(bIn.x0), 'b is on its own level at its own stop during the meeting');
  assert.ok(Math.abs(pb[pb.length - 1][1] - b.y) < 1 && pb[pb.length - 1][0] >= laid.stops.find((s) => s.id === 'b2')!.x0, 'and after it, to its end');
  // A meeting of moments only, crowded and zoomed out: never gathered; in the Bars look never a bar.
  const crowd = [...Array.from({ length: 6 }, (_, i) => ev(`x${i}`, 1001 + i * 0.1, ['a'])), meeting('place:1', 1001.25, null, ['a', 'b'])];
  const z = layoutStoryline(crowd, opts({ ruler: 'even', step: 4, m: { gather: 120 }, spans }));
  assert.ok(z.stops.some((s) => s.kind === 'gathered') && z.stops.some((s) => s.id === 'place:1' && s.kind === 'stop'));
  const bars = layoutStoryline(events, opts({ spans, m: { gather: 0, form: 'bars' } }));
  assert.ok(!bars.stops.find((s) => s.id === 'place:0')!.bar && bars.stops.find((s) => s.id === 'a-in')!.bar);
  // Bridged: each line has the stop, joined.
  const apart = layoutStoryline(events, opts({ spans, meet: false }));
  assert.equal(apart.meets.length, 0);
  assert.equal(apart.stops.filter((s) => s.id === 'place:0').length, 2);
});

test('characters\' lines are ordered by their meetings, a line met by nobody making way; other lines keep their places', () => {
  // a meets c; b meets nobody; Other events last.
  const events = [meeting('p', 10, null, ['a', 'c']), ev('o', 5, ['other'])];
  assert.deepEqual(orderLines(events, ['a', 'b', 'c', 'other']), ['a', 'b', 'c', 'other'], 'as before: b keeps its place');
  const o = orderLines(events, ['a', 'b', 'c', 'other'], new Set(['a', 'b', 'c']));
  assert.equal(Math.abs(o.indexOf('a') - o.indexOf('c')), 1);
  assert.equal(o[3], 'other');
  // In the layout (lines with their own dates, reordered when asked).
  const spans = new Map<string, SLSpan>([['a', { t0: 0, t1: 20 }], ['b', { t0: 0, t1: 20 }], ['c', { t0: 0, t1: 20 }]]);
  const laid = layoutStoryline(events, opts({ lines: ['a', 'b', 'c', 'other'], spans, reorder: true }));
  const ids = laid.lines.map((l) => l.id);
  assert.equal(Math.abs(ids.indexOf('a') - ids.indexOf('c')), 1);
  // Countries' lines (spans, no reorder) keep the order given, as in D648.
  assert.deepEqual(layoutStoryline(events, opts({ lines: ['a', 'b', 'c', 'other'], spans })).lines.map((l) => l.id), ['a', 'b', 'c', 'other']);
});

test('a journey\'s time off the map (it left and came back), read for the dashed stretch of its line', () => {
  const w = new World();
  const space = cmd.seedProject(w, 'Away').result.spaceId;
  const engine = new Engine(w);
  const ada = cmd.createEntity(w, { type_id: 'character', name: 'Ada' }).result;
  const place = (lon: number, t: Instant) => cmd.placeCharacter(w, { spaceId: space, entity: ada, lon, lat: 0, mode: { kind: 'change', t }, arrive: 'jump' });
  place(10, Y(1900));
  cmd.characterLeaves(w, { spaceId: space, entity: ada, mode: { kind: 'change', t: Y(1910) } });
  place(20, Y(1920));
  cmd.characterLeaves(w, { spaceId: space, entity: ada, mode: { kind: 'change', t: Y(1930) } });
  const [j] = characterJourneys(w, engine);
  assert.deepEqual(j.away, [{ from: Y(1910), to: Y(1920) }], 'away between, not after it left for good');
  assert.deepEqual(j.stays.map((s) => [s.from, s.to]), [[Y(1900), Y(1910)], [Y(1920), Y(1930)]]);
});

test('the setting: a line for each character kept and read back; missing: as before; the Journeys chart uses the real journeys where there are any', () => {
  const w = new World();
  cmd.seedProject(w, 'Setting');
  assert.equal(storySettings(w, null).lines, 'one');
  const id = saveStory(w, null, (s) => ({ ...s, lines: 'characters', meet: true }), 'A line for each character').result;
  assert.equal(storySettings(w, id).lines, 'characters');
  const r = RECIPES.find((x) => x.id === 'journeys')!;
  assert.equal(r.make!({ eras: [], travellers: true }).lines, 'characters');
  assert.equal(r.make!({ eras: [] }).lines, 'takesPart', 'without characters placed: who takes part, as before');
  assert.match(r.after!({ eras: [], travellers: true }) ?? '', /meet where they are at one place/);
});

test('(D651) meetings close together: their names stagger above and below the bundle, no stem through a name, none overlapping', () => {
  const spans = new Map<string, SLSpan>([['a', { t0: 1000, t1: 1100 }], ['b', { t0: 1000, t1: 1100 }], ['c', { t0: 1000, t1: 1100 }]]);
  const events = [ev('a1', 1001, ['a']), ev('b1', 1002, ['b']), ev('c1', 1003, ['c']),
    meeting('place:0', 1010, null, ['a', 'b']), meeting('place:1', 1011, null, ['a', 'b', 'c']), meeting('place:2', 1012, null, ['a', 'b']), meeting('place:3', 1013, null, ['a', 'b']), ev('b2', 1090, ['b'])];
  const laid = layoutStoryline(events, opts({ lines: ['a', 'b', 'c'], spans, pxPerYear: 30, m: { gather: 0, stop: 13 } }));
  const named = laid.stops.filter((s) => s.id.startsWith('place:') && s.line === 'a');
  assert.equal(named.length, 4);
  assert.ok(named.some((s) => s.side < 0) && named.some((s) => s.side > 0), 'on both sides');
  assert.equal(storyCrossings(laid, 13).stems, 0, 'no stem through a name');
  const rs = named.map(labelRect);
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const p = rs[i], q = rs[j];
    assert.ok(p.x1 <= q.x0 || q.x1 <= p.x0 || p.y1 <= q.y0 || q.y1 <= p.y0, `names ${i} and ${j} apart`);
  }
  // Below: past the lines that come in under it (the band), and the next line kept clear of it.
  for (const s of named.filter((x) => x.side > 0)) {
    const mt = laid.meets.find((x) => x.id === s.id)!;
    assert.ok(labelRect(s).y0 > mt.y1 + 6, `${s.id} below its band`);
    const next = laid.lines.find((l) => l.y > s.y + 1 && !mt.lines.includes(l.id));
    if (next) assert.ok(labelRect(s).y1 < next.y, 'clear of the next line');
  }
  // No line's bend runs through a meeting's name (the lines run on under the band past a name below, then bend).
  for (const p of laid.paths) for (let i = 1; i < p.pts.length; i++) {
    const [ax, ay] = p.pts[i - 1], [bx, by] = p.pts[i];
    if (Math.abs(ay - by) < 0.5) continue;
    for (const r of rs) for (let k = 0; k <= 20; k++) {
      const x = ax + ((bx - ax) * k) / 20, y = ay + ((by - ay) * k) / 20;
      assert.ok(!(x > r.x0 + 1 && x < r.x1 - 1 && y > r.y0 + 1 && y < r.y1 - 1), `the bend of ${p.line} clear of a name`);
    }
  }
  // Names above only (the look says so): as before, all above.
  const above = layoutStoryline(events, opts({ lines: ['a', 'b', 'c'], spans, pxPerYear: 30, m: { gather: 0, place: 'above' } }));
  assert.ok(above.stops.filter((s) => s.id.startsWith('place:') && s.line === 'a').every((s) => s.side < 0));
});

test('(D652) four meetings within a name\'s width: the names nearer the line slide off the stems of those further out', () => {
  const spans = new Map<string, SLSpan>([['a', { t0: 1000, t1: 1100 }], ['b', { t0: 1000, t1: 1100 }], ['c', { t0: 1000, t1: 1100 }]]);
  for (const gaps of [[0, 0.8, 1.6, 1.9], [0, 0.7, 1.5, 1.8, 2.3]]) {
    const events = [ev('a1', 1001, ['a']), ev('b1', 1002, ['b']), ev('c1', 1003, ['c']),
      ...gaps.map((g, i) => meeting(`place:${i}`, 1010 + g, null, ['a', 'b'])), ev('b2', 1090, ['b'])];
    const laid = layoutStoryline(events, opts({ lines: ['a', 'b', 'c'], spans, pxPerYear: 30, m: { gather: 0, stop: 13 } }));
    const named = laid.stops.filter((s) => s.id.startsWith('place:') && s.line === 'a');
    assert.equal(named.length, gaps.length);
    assert.deepEqual(storyCrossings(laid, 13).which, [], 'no stem through a name');
    const rs = named.map(labelRect);
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const p = rs[i], q = rs[j];
      assert.ok(p.x1 <= q.x0 || q.x1 <= p.x0 || p.y1 <= q.y0 || q.y1 <= p.y0, `names ${i} and ${j} apart`);
    }
    // Each stem still under its own name.
    for (const s of named) { const r = labelRect(s), x = s.at ?? s.labelX; assert.ok(x > r.x0 + 3 && x < r.x1 - 3, `${s.id}'s stem under its name`); }
  }
});
