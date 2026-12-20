// (D648) Story line step 8, the drawing: a line for each country from the map's history (its own dates, bending off the
// one it broke away from and into the one it joined, dashed where it held no land), their order, dropping a stop onto a
// country's line, and a moment in the Bars look sitting only on a bar of its own people.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutStoryline, type SLEvent, type SLOptions, type SLSpan } from '../src/ui/storyline-layout.ts';
import { countryOrder } from '../src/domain/story-countries.ts';
import { storySettings, saveStory } from '../src/domain/story.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, fromApproxYear } from '../src/core-time/index.ts';
import { suggestedTakesPart, suggestedTakesPartAll, takesPartOf, setTakesPart, partLine } from '../src/domain/takes-part.ts';
import { planStopDrop } from '../src/ui/story-move.ts';
import { RECIPES } from '../src/domain/story-recipes.ts';

const ev = (id: string, t0: number, lines: string[], t1: number | null = null, who?: string[]): SLEvent => ({ id, t0, t1, lines, box: { w: 60, h: 28 }, pillW: 60, barW: 60, ...(who ? { who } : {}) });
const opts = (o: Partial<SLOptions> = {}): SLOptions => ({ ruler: 'time', step: 150, pxPerYear: 10, lines: ['a'], folded: new Set(), m: { gather: 0 }, ...o });
const D = (y: number) => gregorian.fromCivil({ year: y, month: 1, day: 1 });

test('countries in order: breakaways below the one they left (the latest nearest), those that joined above it (the first to end nearest)', () => {
  const t = (y: number) => fromApproxYear(y);
  const c = (entity: string, parent: string | null, joined: string | null, end: number | null) => ({ entity, parent, joined, end: end === null ? null : t(end) });
  // Given in order of their first land.
  const order = countryOrder([c('empire', null, null, 1260), c('jin', null, 'empire', 1234), c('xia', null, 'empire', 1227), c('horde', 'empire', null, null), c('khanate', 'empire', null, null), c('ming', 'khanate', null, null), c('far', null, null, null)]);
  assert.deepEqual(order.map((x) => x.entity), ['jin', 'xia', 'empire', 'khanate', 'ming', 'horde', 'far']);
  // A ring of parents: each once all the same.
  assert.equal(countryOrder([c('a', 'b', null, null), c('b', 'a', null, null)]).length, 2);
});

test('a line with dates of its own: as long as they say within the story, also without events; left out outside it', () => {
  const spans = new Map<string, SLSpan>([['b', { t0: 1010, t1: 1030 }], ['c', { t0: null, t1: null }], ['far', { t0: 2000, t1: 2010 }]]);
  const l = layoutStoryline([ev('x', 1000, ['a']), ev('y', 1040, ['a']), ev('z', 1020, ['b'])], opts({ lines: ['a', 'b', 'c', 'far'], spans }));
  const line = (id: string) => l.lines.find((x) => x.id === id);
  assert.ok(line('c'), 'a country with no events is drawn');
  assert.equal(line('far'), undefined, 'one outside the story\'s time is left out');
  assert.ok(Math.abs(line('b')!.x0 - l.xOf(1010)) < 1 && Math.abs(line('b')!.x1 - l.xOf(1030)) < 1, 'from its first land to its last');
  assert.ok(line('c')!.x0 <= line('a')!.x0 + 1 && line('c')!.x1 >= line('a')!.x1 - 1, 'from the beginning to the end: the story\'s whole length');
  // Without dates of its own (no spans): only lines with events, as before.
  const plain = layoutStoryline([ev('x', 1000, ['a']), ev('y', 1040, ['a'])], opts({ lines: ['a', 'b'] }));
  assert.deepEqual(plain.lines.map((x) => x.id), ['a']);
});

test('a breakaway bends off the line it left at its start; a country joined bends into the other at its end; gaps dashed', () => {
  const spans = new Map<string, SLSpan>([
    ['empire', { t0: null, t1: 1060 }],
    ['horde', { t0: 1060, t1: null, from: 'empire' }],
    ['xia', { t0: null, t1: 1027, into: 'empire', gaps: [[1005, 1012]] }],
  ]);
  const events = [ev('e1', 1000, ['empire']), ev('e2', 1050, ['empire']), ev('h1', 1070, ['horde']), ev('x1', 1002, ['xia']), ev('x2', 1020, ['xia'])];
  const l = layoutStoryline(events, opts({ lines: ['xia', 'empire', 'horde'], spans }));
  const line = (id: string) => l.lines.find((x) => x.id === id)!, path = (id: string) => l.paths.find((p) => !p.strand && p.line === id)!.pts;
  const E = line('empire'), H = line('horde'), X = line('xia');
  assert.deepEqual(H.from, { line: 'empire', x: path('horde')[0][0], y: E.y });
  assert.equal(path('horde')[0][1], E.y, 'it starts on the empire\'s line');
  assert.ok(path('horde')[0][0] >= E.x0 && path('horde')[0][0] <= E.x1);
  assert.equal(path('xia').at(-1)![1], E.y, 'it ends on the empire\'s line');
  assert.equal(X.into?.line, 'empire');
  assert.equal(E.from, undefined, 'from the beginning: no bend');
  assert.equal(X.gaps?.length, 1);
  assert.ok(Math.abs(X.gaps![0][0] - l.xOf(1005)) < 1 && Math.abs(X.gaps![0][1] - l.xOf(1012)) < 1);
  // The other line not drawn then: no bend (the line starts on its own).
  const late = layoutStoryline(events, opts({ lines: ['xia', 'empire', 'horde'], spans: new Map([...spans, ['horde', { t0: 1060, t1: null, from: 'nobody' }]]) }));
  assert.equal(late.lines.find((x) => x.id === 'horde')!.from, undefined);
  // Meeting keeps the order given for countries (no reordering).
  const met = layoutStoryline([...events, ev('both', 1055, ['empire', 'xia'])], opts({ lines: ['xia', 'empire', 'horde'], spans, meet: true }));
  assert.deepEqual(met.lines.map((x) => x.id), ['xia', 'empire', 'horde']);
});

test('bars: a moment sits only on a bar of someone it shares (D642\'s fault mended); nobody\'s sits on any, as before', () => {
  const m = { form: 'bars' as const, bar: 22, gather: 0 };
  const events = [ev('aria', 1000, ['one'], 1058, ['p:aria']), ev('cato', 1031, ['one'], 1058, ['p:cato']), ev('pact', 1050, ['one'], null, ['p:cato', 'p:dara'])];
  const l = layoutStoryline(events, opts({ lines: ['one'], m }));
  const at = (id: string) => l.stops.find((s) => s.id === id)!;
  assert.equal(at('pact').y, at('cato').y, 'on Cato\'s bar');
  assert.notEqual(at('pact').y, at('aria').y);
  const anyone = layoutStoryline([ev('aria', 1000, ['one'], 1058, ['p:aria']), ev('cato', 1031, ['one'], 1058, ['p:cato']), ev('pact', 1050, ['one'])], opts({ lines: ['one'], m }));
  assert.equal(anyone.stops.find((s) => s.id === 'pact')!.y, anyone.stops.find((s) => s.id === 'aria')!.y, 'nobody\'s: the first bar over it');
});

test('the setting: missing in kept story lines (only countries with events); the chart for countries\' lifespans', () => {
  const world = new World();
  cmd.seedProject(world, 'Countries');
  const id = saveStory(world, null, (s) => ({ ...s, lines: 'countries' }), 'A line for each country').result;
  assert.equal(storySettings(world, id).lines, 'countries');
  assert.equal('allCountries' in storySettings(world, id), false);
  saveStory(world, id, (s) => ({ ...s, allCountries: true }), 'Every country');
  assert.equal(storySettings(world, id).allCountries, true);
  const chart = RECIPES.find((r) => r.id === 'countries')!.make!({ eras: [] });
  assert.deepEqual([chart.lines, chart.meet, chart.ruler, chart.style.layout], ['countries', false, 'time', { form: 'bars' }]);
});

test('what events\' changes name, all at once, as one by one; dropping onto a country\'s line', () => {
  const world = new World();
  cmd.seedProject(world, 'Countries');
  const aria = cmd.createEntity(world, { type_id: 'polity', name: 'Aria' }).result;
  const bel = cmd.createEntity(world, { type_id: 'polity', name: 'Belmark' }).result;
  const cor = cmd.createEntity(world, { type_id: 'polity', name: 'Corra' }).result;
  const war = cmd.createEvent(world, { name: 'The war', start: D(1900), end: D(1905) }).result;
  const feast = cmd.createEvent(world, { name: 'A feast', start: D(1910) }).result;
  cmd.relate(world, { kind: 'war', a: bel, b: aria, mode: { kind: 'new', eventId: war } });
  const all = suggestedTakesPartAll(world);
  assert.deepEqual(all.get(war), suggestedTakesPart(world, war));
  assert.equal(all.has(feast), false);
  const fmt = () => '';
  const named = (id: string) => all.get(id) ?? [];
  const drop = (id: string, from: string, line: string) => planStopDrop(world, { id, from, start: D(id === war ? 1900 : 1910), line, box: null, others: [], byGroups: false, byParts: true, named }, fmt);
  // Onto a country's line its changes name already: refused, saying why.
  assert.throws(() => drop(war, partLine({ entity: bel }), partLine({ entity: aria })), /its changes on the map name it/);
  // Off a line its changes name, onto Other events: refused.
  assert.throws(() => drop(war, partLine({ entity: bel }), cmd.UNGROUPED), /stays on Belmark's line/);
  // Onto another country's line from one its changes name: that country takes part; it stays on the other line too.
  const p = drop(war, partLine({ entity: bel }), partLine({ entity: cor }));
  assert.deepEqual(p.parts, [{ id: war, list: [{ entity: cor }] }]);
  // A country ticked: dropped onto another's line, the ticked one is taken out and the other put in.
  setTakesPart(world, feast, [{ entity: aria }]);
  const q = drop(feast, partLine({ entity: aria }), partLine({ entity: cor }));
  assert.deepEqual(q.parts, [{ id: feast, list: [{ entity: cor }] }]);
  assert.deepEqual(takesPartOf(world.get('event', feast)!.presentation), [{ entity: aria }], 'planned only, nothing changed yet');
});

test('(D650) branches as forks: a line for each branch, off its parent from its date, not rejoining; the chart is ready', () => {
  const w = new World();
  const id = saveStory(w, null, (x) => ({ ...x, lines: 'branches' }), 'branches').result;
  assert.equal(storySettings(w, id).lines, 'branches');
  const spans = new Map<string, SLSpan>([['b', { t0: 1020, t1: null, from: 'm' }]]);
  const l = layoutStoryline([ev('x', 1000, ['m']), ev('y', 1060, ['m']), ev('z', 1040, ['b'])], opts({ lines: ['m', 'b'], spans }));
  const b = l.lines.find((x) => x.id === 'b')!;
  assert.ok(b.from && b.from.line === 'm', 'forks off the main line');
  assert.equal(b.into, undefined, 'does not rejoin');
  const r = RECIPES.find((x) => x.id === 'branches')!;
  assert.ok(r.make && r.make({ eras: [] }).lines === 'branches');
});
