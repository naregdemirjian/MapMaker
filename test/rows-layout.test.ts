// (D691) The second kind of chart, a timeline: a row for each line, every event named, nothing on top of anything.
import test from 'node:test';
import assert from 'node:assert/strict';
import { storySettings, withKind, DEFAULT_STORY, createStoryWith } from '../src/domain/story.ts';
import { fitRows, layoutRows, pageRows, rowYears, type RowsOptions } from '../src/ui/charts/rows-layout.ts';
import { labelRect, type SLEvent, type SLLaid } from '../src/ui/storyline-layout.ts';
import { fieldCounts, DEFAULT_STYLE } from '../src/ui/story-style.ts';
import { World } from '../src/world-model/world.ts';

const ev = (id: string, t0: number, t1: number | null = null, lines = ['a'], more: Partial<SLEvent> = {}): SLEvent => ({ id, t0, t1, lines, kin: [], box: { w: 80, h: 16 }, titleW: 80, barW: 60, ...more }) as SLEvent;
const opts = (step = 40, more: Partial<RowsOptions> = {}): RowsOptions => ({ ruler: 'time', step, pxPerYear: step / 10, lines: ['a', 'b'], folded: new Set(), m: { bar: 24, stop: 12, line: 4, lineGap: 34 }, ...more });
/** What is drawn of a stop: its mark or bar, and its name. */
const boxes = (l: SLLaid) => l.stops.map((s) => { const r = labelRect(s); return { s, x0: Math.min(s.x0 - (s.lasting ? 0 : 6), r.x0), x1: Math.max(s.x1, r.x1), y0: Math.min(s.y - 12, r.y0), y1: Math.max(s.y + 12, r.y1) }; });
const apart = (l: SLLaid) => { const b = boxes(l); for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) assert.ok(b[i].x1 <= b[j].x0 || b[j].x1 <= b[i].x0 || b[i].y1 <= b[j].y0 || b[j].y1 <= b[i].y0, `${b[i].s.id} over ${b[j].s.id}`); };

test('a row for each line, its events in lines of their own, none over another', () => {
  const evs = Array.from({ length: 60 }, (_, i) => ev(`e${i}`, 1000 + ((i * 37) % 100), i % 3 ? null : 1000 + ((i * 37) % 100) + (i % 7) * 4 + 1, [i % 4 ? 'a' : 'b'], { box: { w: 60 + ((i * 13) % 90), h: 16 }, barW: 50 }));
  const l = layoutRows(evs, opts());
  assert.equal(l.stops.length, 60);
  assert.deepEqual(l.lines.map((x) => x.id), ['a', 'b']);
  assert.ok(l.lines[0].bottom <= l.lines[1].top);
  apart(l);
  for (const { s, y0, y1 } of boxes(l)) { const row = l.lines.find((x) => x.id === s.line)!; assert.ok(y0 >= row.top && y1 <= row.bottom, `${s.id} within its row`); }
});

test('a name in its bar where it fits, after its end where not; a mark has it at its right, near the end of the years at its left', () => {
  const l = layoutRows([ev('long', 1000, 1050), ev('short', 1000, 1002), ev('day', 1060), ev('late', 1098), ev('last', 1099, 1100)], opts());
  const by = (id: string) => l.stops.find((s) => s.id === id)!;
  assert.equal(by('long').bar, 'in');
  assert.equal(by('short').bar, 'out');
  assert.ok(labelRect(by('short')).x0 > by('short').x1);
  assert.equal(by('day').bar, undefined);
  assert.ok(labelRect(by('day')).x0 > by('day').x0);
  assert.ok(by('late').before && labelRect(by('late')).x1 < by('late').x0 - 6);
  assert.ok(by('last').before && labelRect(by('last')).x1 < by('last').x0);
  assert.equal(l.width, l.xOf(1100) + 20, 'no wider than its years');
  apart(l);
  // (With no room for it on either side, at its right: the chart is wider.)
  const few = layoutRows([ev('one', 1000), ev('two', 1001)], opts());
  assert.ok(few.stops.every((s) => !s.before) && few.width > 80);
});

test('a card takes the lines it needs: beside a mark, under a bar', () => {
  const card = { box: { w: 150, h: 90 } };
  const l = layoutRows([ev('m', 1000, null, ['a'], card), ev('b', 1030, 1080, ['a'], card), ev('x', 1002), ev('y', 1040)], opts());
  apart(l);
  const m = l.stops.find((s) => s.id === 'm')!, b = l.stops.find((s) => s.id === 'b')!;
  assert.ok(labelRect(m).x0 > m.x0 && labelRect(m).y0 <= m.y);
  assert.ok(labelRect(b).y0 >= b.y + 12);
});

test('a row for a line with dates of its own and no event; one outside the story left out; the least height kept', () => {
  const spans = new Map([['b', { t0: 1010, t1: 1040, from: null, into: null }], ['c', { t0: 1500, t1: 1600, from: null, into: null }]]);
  const l = layoutRows([ev('e', 1000), ev('f', 1100)], opts(40, { lines: ['a', 'b', 'c'], spans, least: new Map([['b', 70]]) }));
  assert.deepEqual(l.lines.map((x) => x.id), ['a', 'b']);
  assert.ok(l.lines[1].bottom - l.lines[1].top >= 70);
  assert.ok(Math.abs(l.lines[1].x0 - l.xOf(1010)) < 1e-6 && Math.abs(l.lines[1].x1 - l.xOf(1040)) < 1e-6);
});

test('sections stand over the years, the years over the rows', () => {
  const l = layoutRows([ev('e', 1000), ev('f', 1100)], opts(40, { sections: [{ id: 's', t0: 1000, t1: 1050, w: 60 }, { id: 't', t0: 1010, t1: 1100, w: 60 }] }));
  assert.equal(l.sections.length, 2);
  assert.notEqual(l.sections[0].row, l.sections[1].row);
  assert.ok(l.years!.y > 0 && l.lines[0].top >= l.years!.y + l.years!.h);
  // (One within another has a row of its own, though the first one's name ends before it begins.)
  const n = layoutRows([ev('e', 1000), ev('f', 1100)], opts(80, { sections: [{ id: 's', t0: 1000, t1: 1100, w: 60 }, { id: 't', t0: 1050, t1: 1060, w: 60 }] }));
  assert.notEqual(n.sections[0].row, n.sections[1].row);
  // (The last one's heading, longer than its band, ends with the years.)
  const m = layoutRows([ev('e', 1000), ev('f', 1100)], opts(40, { sections: [{ id: 's', t0: 1000, t1: 1090, w: 60 }, { id: 't', t0: 1090, t1: 1100, w: 90 }] }));
  const t = m.sections.find((x) => x.id === 't')!;
  assert.ok(t.from! < t.x0 && t.from! + 90 + 20 <= m.width + 0.5 && t.room! >= 90 + 20 - 0.5, JSON.stringify(t));
});

test('the whole fitted: as wide as the view; all: every row in view too; a page filled', () => {
  const evs = Array.from({ length: 200 }, (_, i) => ev(`e${i}`, 1000 + ((i * 37) % 300), null, [i % 2 ? 'a' : 'b']));
  const lay = (step: number) => layoutRows(evs, opts(step));
  const one = fitRows(lay, { w: 1300, h: 500 }, () => 200, false), all = fitRows(lay, { w: 1300, h: 500 }, () => 200, true);
  assert.equal(one.scale, 1);
  const w = lay(one.step).width + 212;
  assert.ok(w <= 1300 && w > 1250, `${w}`);
  assert.ok(all.scale < 1);
  const l = lay(all.step);
  assert.ok(l.height <= 500 / all.scale && l.width + 212 <= 1300 / all.scale + 1);
  // (A narrow view, names wider than half of it: a little smaller, so that the years have most of it.)
  const wide = evs.map((e) => ({ ...e, box: { w: 240, h: 16 } })), slim = (step: number) => layoutRows(wide, opts(step)), n = fitRows(slim, { w: 640, h: 500 }, () => 150, false);
  assert.ok(n.scale < 1 && n.scale >= 0.7 && slim(n.step).width <= 640 / n.scale - 162 + 1 && slim(n.step).years!.end > 0.6 * (640 / n.scale - 162), JSON.stringify([n, slim(n.step).width, slim(n.step).years]));
  const page = lay(pageRows(lay, 150, 1.41));
  assert.ok(Math.abs((page.width + 150) / page.height - 1.41) < 0.15, `${(page.width + 150) / page.height}`);
});

test('the years: round ones, none crowded, none in a squeezed stretch; else those something begins in', () => {
  const marks = (a: number, b: number, k: number) => { const u = [1, 10, 100].find((n) => n * k >= 60) ?? 1000, out = []; for (let y = Math.ceil(a / u) * u; y <= b; y += u) out.push({ t: y, label: `${y}` }); return out; };
  const years = (l: SLLaid, quiet = false) => rowYears(l, 0, l.width, { marks, yearOf: (t) => `${Math.floor(t)}`, room: (w) => (w.length > 4 ? 80 : 50), quiet: quiet ? (n) => [`${n} quiet years`, '…'] : null });
  const evs = [ev('a', 1000), ev('b', 1005), ev('c', 1010), ev('d', 1015), ev('e', 3000), ev('f', 3010)];
  const even = years(layoutRows(evs, opts(80, { ruler: 'even' })));
  assert.deepEqual(even.map((y) => y.label), ['1000', '1005', '1010', '1015', '3000', '3010']);
  const sq = layoutRows(evs, opts(80, { ruler: 'squeezed', pxPerYear: 1 }));
  assert.equal(sq.gaps.length, 1);
  assert.ok(years(sq).every((y) => Number(y.label) <= 1015 || Number(y.label) >= 3000));
  // (Said between them, where there is room.)
  assert.deepEqual(years(layoutRows(evs, opts(80, { ruler: 'even' })), true).filter((y) => y.quiet), []);
  assert.deepEqual(years(layoutRows(evs, opts(200, { ruler: 'even' })), true).filter((y) => y.quiet).map((y) => y.label), ['1985 quiet years']);
  const time = years(layoutRows(evs, opts(80, { pxPerYear: 1 })));
  assert.ok(time.length > 10 && time.every((y, i) => i === 0 || y.x - time[i - 1].x >= 50));
});

test('the kind is kept with the chart, and each kind keeps its lines and spacing', () => {
  const t = withKind({ ...DEFAULT_STORY, theme: 'paper' }, true);
  assert.equal(t.kind, 'timeline'); assert.equal(t.lines, 'groups'); assert.equal(t.ruler, 'time');
  const back = withKind({ ...t, ruler: 'squeezed' }, false);
  assert.equal(back.kind, undefined); assert.equal(back.lines, 'one'); assert.equal(back.ruler, 'even'); assert.equal(back.theme, 'paper');
  const again = withKind(back, true);
  assert.equal(again.ruler, 'squeezed'); assert.equal(again.lines, 'groups');
  const w = new World(), made = createStoryWith(w, 'For the wall', again).result!;
  assert.deepEqual(storySettings(w, made), again);
  // (A story line kept before has no word of it.)
  assert.equal('kind' in storySettings(w, null), false);
});

test('what means nothing on a timeline is not among its settings', () => {
  const rows = { ...DEFAULT_STYLE, layout: { ...DEFAULT_STYLE.layout, form: 'rows' as const } };
  assert.equal(fieldCounts('lines', 'bend', rows), false);
  assert.equal(fieldCounts('grounds', 'show', rows), false);
  assert.equal(fieldCounts('lines', 'width', rows), true);
  assert.equal(fieldCounts('lines', 'bend', DEFAULT_STYLE), true);
});
