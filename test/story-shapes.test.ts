// (D642) Story line step 7: the Columns and Bars shapes of the look, the Columns and Lifespans charts, and wrapped rows
// as tall as what is in them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutStoryline, labelRect, type SLEvent, type SLOptions } from '../src/ui/storyline-layout.ts';
import { mergeStyle, DEFAULT_STYLE, THEMES, withForm } from '../src/ui/story-style.ts';
import { RECIPES } from '../src/domain/story-recipes.ts';
import { DEFAULT_STORY } from '../src/domain/story.ts';
import { makeTurn, rowBands } from '../src/ui/story-turn.ts';

const ev = (id: string, t0: number, t1: number | null = null, lines = ['a']): SLEvent => ({ id, t0, t1, lines, box: { w: 80, h: 30 }, pillW: 70, barW: 70 });
const opts = (o: Partial<SLOptions> = {}): SLOptions => ({ ruler: 'time', step: 150, pxPerYear: 10, lines: ['a'], folded: new Set(), ...o });

test('the shape of the look: missing in kept story lines is lines; set and taken back leaves nothing behind', () => {
  assert.equal(mergeStyle(THEMES[0].style, {}).layout.form, 'lines');
  assert.equal(mergeStyle(THEMES[0].style, { layout: { form: 'bars' } }).layout.form, 'bars');
  const s = withForm({ ...DEFAULT_STORY, style: { layout: { lineGap: 50 } } }, 'columns');
  assert.deepEqual(s.style.layout, { lineGap: 50, form: 'columns' });
  assert.deepEqual(withForm(s, 'lines').style.layout, { lineGap: 50 });
  assert.equal(DEFAULT_STYLE.layout.form, 'lines');
});

test('bars: a long lasting event is a bar with its name inside; a short one is named beside it; a moment meanwhile sits on it', () => {
  const m = { form: 'bars' as const, bar: 22, gather: 0 };
  const l = layoutStoryline([ev('life', 1000, 1060), ev('raid', 1070, 1071), ev('battle', 1040)], opts({ m }));
  const at = (id: string) => l.stops.find((s) => s.id === id)!;
  const life = at('life'), y = l.lines[0].y;
  assert.equal(life.bar, 'in');
  assert.equal(life.y, y);
  const r = labelRect(life);
  assert.deepEqual([r.x0, r.x1, r.y0, r.y1].map(Math.round), [life.x0, life.x1, y - 11, y + 11].map(Math.round), 'its name box is the bar');
  // The moment while it runs: on the bar (the same line, not a side line), named off the bar; the bar's name stops before it.
  assert.equal(at('battle').y, y);
  assert.equal(l.paths.filter((p) => p.strand).length, 0);
  assert.ok(Math.abs(at('battle').off) >= 11, 'named clear of the bar');
  assert.ok(life.room !== undefined && life.room < at('battle').x0 - life.x0);
  // Too short for its name: named above or below, from the bar's edge.
  const raid = at('raid');
  assert.equal(raid.bar, 'out');
  assert.ok(raid.off >= 11 + 14 - 0.5);
  // A moment where its name would be written: the bar is named beside it instead.
  const early = layoutStoryline([ev('life', 1000, 1060), ev('born', 1001)], opts({ m }));
  assert.equal(early.stops.find((s) => s.id === 'life')!.bar, 'out');
});

test('bars: nothing is laid inside another; lives at once lie side by side as bars (the lines look keeps its boxes)', () => {
  const evs = [ev('father', 1000, 1070), ev('son', 1030, 1060), ev('deed', 1040)];
  const lines = layoutStoryline(evs, opts());
  assert.equal(lines.grounds.length, 2, 'the lines look: the deed inside the son\'s box, inside the father\'s');
  const bars = layoutStoryline(evs, opts({ m: { form: 'bars', bar: 22, gather: 0 } }));
  assert.equal(bars.grounds.length, 0);
  assert.deepEqual(bars.stops.filter((s) => s.bar).map((s) => s.id).sort(), ['father', 'son']);
  const f = bars.stops.find((s) => s.id === 'father')!, s = bars.stops.find((x) => x.id === 'son')!;
  assert.notEqual(f.y, s.y, 'side by side');
  assert.ok(Math.abs(f.y - s.y) >= 22, 'bars do not overlap');
});

test('columns: every name on one side of its line; across, it starts at its stop', () => {
  const evs = [ev('a', 1000), ev('b', 1020), ev('c', 1040), ev('d', 1060)];
  const plain = layoutStoryline(evs, opts());
  assert.deepEqual([...new Set(plain.stops.map((s) => s.side))].sort(), [-1, 1]);
  const cols = layoutStoryline(evs, opts({ m: { form: 'columns', place: 'below', align: 'start' } }));
  assert.ok(cols.stops.every((s) => s.side === 1));
  for (const s of cols.stops) { const r = labelRect(s); assert.ok(r.x0 < s.x0 && s.x0 - r.x0 < 12, `${s.id} starts at its stop`); assert.equal(s.at, s.x0); }
  // Crowded: a name slides along beside its line rather than standing out in the next column's way.
  const crowd = [ev('a', 1000), ev('b', 1001), ev('c', 1002), ev('d', 1030)];
  const least = 13 / 2 + 14;
  const below = layoutStoryline(crowd, opts({ pxPerYear: 20, m: { place: 'below', gather: 0 } }));
  assert.ok(below.stops.some((s) => s.off > least + 10), 'the lines look stands crowded names further out');
  const near = layoutStoryline(crowd, opts({ pxPerYear: 20, m: { form: 'columns', place: 'below', gather: 0 } }));
  assert.ok(near.stops.every((s) => s.off <= least + 0.5), 'all stay beside the line');
  assert.ok(near.stops.some((s) => s.labelX > s.x0 + 40), 'slid along');
});

test('the Columns and Lifespans charts are ready: columns down by time; bars by time across, lines of who takes part', () => {
  const ctx = { eras: [] };
  const c = RECIPES.find((r) => r.id === 'columns')!, l = RECIPES.find((r) => r.id === 'lifespans')!;
  assert.ok(c.make && l.make && !c.waits && !l.waits);
  const cs = c.make(ctx), ls = l.make(ctx);
  assert.equal(cs.direction, 'down'); assert.equal(cs.lines, 'groups'); assert.equal(cs.ruler, 'time'); assert.equal(cs.meet, false);
  assert.equal(mergeStyle(DEFAULT_STYLE, cs.style).layout.form, 'columns');
  assert.equal(ls.lines, 'takesPart'); assert.equal(ls.meet, false); assert.equal(ls.ruler, 'time'); assert.equal(ls.direction, undefined);
  assert.equal(mergeStyle(DEFAULT_STYLE, ls.style).layout.form, 'bars');
  assert.ok(c.after?.(ctx) && l.after?.(ctx));
});

test('wrapped rows as tall as what is in them: heights, the way there and back, things placed counted in their row', () => {
  const breaks = [0, 100, 200, 300];
  const bands = rowBands(breaks, [
    { x0: 10, x1: 290, y0: 50, y1: 60 }, // a line through every row
    { x0: 120, x1: 130, y0: 0, y1: 400, at: 120 }, // a stop with a tall name, drawn whole in row 2
    { x0: 95, x1: 400, y0: 500, y1: 600, at: 95 }, // a note placed in row 1, reaching past its end
  ], null, { y0: 0, y1: 1000 });
  assert.deepEqual(bands, [{ y0: 50, y1: 600 }, { y0: 0, y1: 400 }, { y0: 50, y1: 60 }]);
  const t = makeTurn(false, breaks, 1036, bands, 36);
  assert.deepEqual(t.top, [50, 50 + 550 + 36, 50 + 550 + 36 + 400 + 36]);
  assert.equal(t.end, t.top[2] + 10);
  for (const [x, y] of [[20, 55], [150, 10], [150, 390], [250, 55]]) {
    const [u, v] = t.toFlat(x, y), [x2, y2] = t.toScene(u, v);
    assert.deepEqual([x2, y2], [x, y]);
  }
  // A row with nothing in it: as tall as the fallback; the section headings' strip reached by every row.
  assert.deepEqual(rowBands([0, 100, 200], [{ x0: 0, x1: 50, y0: 40, y1: 60 }], 0, { y0: 0, y1: 99 }), [{ y0: 0, y1: 60 }, { y0: 0, y1: 99 }]);
  // Without heights, rows as before: as tall as the whole, a pitch apart.
  const old = makeTurn(false, breaks, 500, null, 36);
  assert.deepEqual(old.top, [0, 500, 1000]); assert.equal(old.end, 1464);
});
