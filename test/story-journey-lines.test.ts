// (D649) Story line step 9, the drawing: a line for each character from where it is placed on the maps, the lines
// coming together while characters are at one place (a stop of its own that holds nothing, named after the place), the
// line going back to its own level for what is its own meanwhile and after the last meeting, a line met by nobody
// making way, the time off the map, and the setting and the Journeys chart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutStoryline, orderLines, type SLEvent, type SLOptions, type SLSpan } from '../src/ui/storyline-layout.ts';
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
