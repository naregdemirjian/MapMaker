// Marks in lanes (D677): none covers another, names give way before marks do, and what finds no lane is counted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAP, NAME_GAP, LEAST_NAME, layLanes, markOn, type LaidMark, type Mark } from '../src/ui/time/lanes.ts';

const sign = (id: string, x: number, name: number, weight = 0): Mark => ({ id, x0: x - 6, x1: x + 6, name, sign: true, weight });
const bar = (id: string, x0: number, x1: number, name: number): Mark => ({ id, x0, x1, name });
const end = (m: LaidMark) => (m.inside || !m.room ? m.x1 : m.x1 + NAME_GAP + m.room);
/** Nothing in a lane reaches into the next thing in it. */
function apart(laid: LaidMark[]): void {
  const by = new Map<number, LaidMark[]>();
  for (const m of laid) (by.get(m.lane) ?? by.set(m.lane, []).get(m.lane)!).push(m);
  for (const l of by.values()) l.sort((a, b) => a.x0 - b.x0).forEach((m, i) => { if (i) assert.ok(end(l[i - 1]) <= m.x0, `${l[i - 1].ids} (to ${end(l[i - 1])}) reaches ${m.ids} (${m.x0})`); });
}

test('With room for all, each has its whole name, in the first lane where it fits', () => {
  const laid = layLanes([sign('a', 10, 50), sign('b', 30, 50), sign('c', 200, 50)], 4);
  assert.deepEqual(laid.map((m) => [m.ids[0], m.lane, m.room]), [['a', 0, 50], ['b', 1, 50], ['c', 0, 50]]);
  apart(laid);
});

test('A name is cut, then left out, before a mark is; the one that loses least gives way', () => {
  const laid = layLanes([sign('a', 10, 200), sign('b', 60, 200), sign('c', 110, 200)], 2), room = new Map(laid.map((m) => [m.ids[0], m.room]));
  assert.equal(laid.length, 3);
  assert.equal(room.get('a'), 104 - GAP - 16 - NAME_GAP, 'cut where the third begins');
  assert.equal(room.get('b'), 200);
  assert.equal(room.get('c'), 200);
  assert.equal(layLanes([sign('a', 10, 200), sign('b', 40, 200)], 1).find((m) => m.ids[0] === 'a')!.room, 0, `less than ${LEAST_NAME} is none`);
  apart(laid);
});

test('What weighs more keeps its name', () => {
  const laid = layLanes([sign('a', 10, 200, 1), sign('b', 60, 200), sign('c', 110, 200)], 2), room = new Map(laid.map((m) => [m.ids[0], m.room]));
  assert.equal(room.get('a'), 200);
  assert.ok(room.get('b')! < 200);
  apart(laid);
});

test('A long bar holds its name; a short one has it beside it', () => {
  const [a, b, c] = layLanes([bar('a', 0, 80, 60), bar('b', 200, 220, 60), bar('c', 400, 520, 300)], 1);
  assert.deepEqual([a.inside, b.inside, c.inside], [true, false, true]);
  assert.equal(c.room, 112, 'cut to the bar');
});

test('Too many at one place are gathered in the last lane, and none is lost', () => {
  const many = Array.from({ length: 40 }, (_, i) => sign(`e${i}`, 100 + i * 2, 80)), laid = layLanes(many, 4), blocks = laid.filter((m) => m.ids.length > 1);
  assert.equal(laid.flatMap((m) => m.ids).length, 40);
  assert.equal(new Set(laid.flatMap((m) => m.ids)).size, 40);
  assert.ok(blocks.length >= 1 && blocks.every((m) => m.lane === 3) && laid.every((m) => m.lane < 4));
  apart(laid);
  const one = layLanes(many, 1);
  assert.equal(one.flatMap((m) => m.ids).length, 40, 'in a single lane too');
  apart(one);
});

test('A long crowd is cut in blocks that say how many there are at their place', () => {
  const laid = layLanes(Array.from({ length: 500 }, (_, i) => sign(`e${i}`, 100 + i * 2, 80)), 4), blocks = laid.filter((m) => m.ids.length > 1);
  assert.equal(new Set(laid.flatMap((m) => m.ids)).size, 500);
  assert.ok(blocks.length >= 7 && blocks.length <= 9 && blocks.every((m) => m.x1 - m.x0 > 90 && m.x1 - m.x0 < 150 && m.ids.length > 30), blocks.map((m) => `${m.ids.length} in ${m.x1 - m.x0}`).join());
  apart(laid);
});

test('Any lot of marks stays apart, and moving them all along changes nothing', () => {
  let seed = 7;
  const lot = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 60; n++) {
    const marks = Array.from({ length: 5 + Math.floor(lot() * 120) }, (_, i) => { const x = lot() * 1200, long = lot() < 0.3; return long ? bar(`m${i}`, x, x + 8 + lot() * 300, 30 + lot() * 160) : sign(`m${i}`, x, 30 + lot() * 160, lot() < 0.1 ? 1 : 0); });
    const lanes = 1 + Math.floor(lot() * 6), laid = layLanes(marks, lanes);
    apart(laid);
    assert.equal(new Set(laid.flatMap((m) => m.ids)).size, marks.length);
    for (const m of laid) if (m.ids.length === 1) { const own = marks.find((q) => q.id === m.ids[0])!; assert.ok(m.x0 === own.x0 && m.x1 === own.x1, 'one alone is as long as it is'); }
    const moved = layLanes(marks.map((m) => ({ ...m, x0: m.x0 + 5000, x1: m.x1 + 5000 })), lanes);
    assert.deepEqual(moved.map((m) => [m.ids, m.lane, Math.round(m.room)]), laid.map((m) => [m.ids, m.lane, Math.round(m.room)]));
  }
});

test('The mark under the pointer: itself before the name of the one beside it', () => {
  const laid = layLanes([sign('a', 10, 50), sign('b', 100, 50)], 1);
  assert.equal(markOn(laid, 0, 12)?.ids[0], 'a');
  assert.equal(markOn(laid, 0, 40)?.ids[0], 'a');
  assert.equal(markOn(laid, 0, 80), null);
  assert.equal(markOn(laid, 0, 95)?.ids[0], 'b');
  assert.equal(markOn(laid, 1, 12), null);
});

test('the chapters over the timeline: the top ones in two rows, the rest thin; in one, those inside it', async () => {
  const { World } = await import('../src/world-model/world.ts'), cmd = await import('../src/domain/commands.ts'), { gregorian } = await import('../src/core-time/index.ts'), { chapterStrip } = await import('../src/ui/time/chapter-bars.ts');
  const world = new World(), Y = (year: number) => gregorian.fromCivil({ year });
  cmd.seedProject(world, 'Chapters');
  const chapter = (name: string, from: number, to: number, parent?: string) => {
    const id = cmd.createEventGroup(world, name, undefined, { parent }).result;
    for (const y of [from, to]) cmd.setEventGroups(world, cmd.createEvent(world, { name: `${name} ${y}`, start: Y(y) }).result, [id]);
    return id;
  };
  const war = chapter('War', 1900, 1940);
  chapter('Peace', 1940, 1980); chapter('Trade', 1920, 1960); chapter('Art', 1925, 1930);
  const east = chapter('East', 1905, 1910, war); chapter('West', 1910, 1920, war); chapter('Both', 1906, 1919, war); chapter('Nothing', 1, 2);
  const say = (s: ReturnType<typeof chapterStrip>) => ({ lanes: s.lanes, lines: s.lines, whole: s.bars.filter((b) => !b.thin).map((b) => `${b.name} ${b.lane}`).sort(), thin: s.bars.filter((b) => b.thin).map((b) => `${b.name} ${b.lane}`).sort() });
  const all = world.all('event').filter((e) => !e.name.startsWith('Nothing'));
  assert.deepEqual(say(chapterStrip(world, all, null)), { lanes: 2, lines: 1, whole: ['Peace 0', 'Trade 1', 'War 0'], thin: ['Art 0'] }, 'no bar for one without events');
  assert.deepEqual(say(chapterStrip(world, all, war)), { lanes: 2, lines: 2, whole: ['East 1', 'War 0', 'West 1'], thin: ['Art 1', 'Both 0', 'Peace 1', 'Trade 0'] });
  assert.deepEqual(say(chapterStrip(world, all, east)).whole, ['East 0']);
  assert.equal(chapterStrip(world, all, null).bars.find((b) => b.id === war)!.count, 8, 'with those of the chapters in it');
});

test('the stretch of time shown, said and read', async () => {
  const { gregorian, toApproxYear } = await import('../src/core-time/index.ts'), { spanRead, spanSays, spansFor } = await import('../src/ui/time/span.ts');
  const Y = (year: number, month = 1, day = 1) => toApproxYear(gregorian.fromCivil({ year, month, day })), read = (t: string) => spanRead(t, gregorian);
  const is = (t: string, a: number, b: number) => { const r = read(t); assert.ok(r, `${t}: read`); assert.ok(Math.abs(r.start - a) < 1e-6 && Math.abs(r.end - b) < 1e-6, `${t}: ${r.start} to ${r.end}, not ${a} to ${b}`); };
  is('1236 – 1244', Y(1236), Y(1245)); is('1236-1244', Y(1236), Y(1245)); is('1236 to 1244', Y(1236), Y(1245)); is('1244 – 1236', Y(1236), Y(1245));
  is('1240', Y(1240), Y(1241)); is('300 – 200 BCE', Y(-299), Y(-198)); is('50 BCE – 20', Y(-49), Y(21));
  is('June 1241', Y(1241, 6), Y(1241, 7)); is('June 1240 – 5 July 1241', Y(1240, 6), Y(1241, 7, 6)); is('May – August 1241', Y(1241, 5), Y(1241, 9)); is('1 – 5 June 1241', Y(1241, 6, 1), Y(1241, 6, 6));
  for (const bad of ['', '–', 'soon', '1236 –', '1 – 2 – 3']) assert.equal(read(bad), null, bad);
  for (const [a, b] of [[1236.2, 1244.9], [1240.1, 1240.9], [1241.41, 1241.43], [-300.5, -200.2]]) { const t = spanSays(a, b, gregorian), r = read(t); assert.ok(r && r.start <= a + 1e-9 && r.end >= b - 1e-9, `${t} holds what it was said of`); }
  assert.deepEqual(spansFor(88).map((x) => x.label), ['50 years', '10 years', '1 year', '1 month']);
  assert.equal(spansFor(2e8)[0].label, '100 million years'); assert.equal(spansFor(0).length, 2);
});

test('the height shared: rows for the countries where there is room, lanes by the number of events, never past the foot', async () => {
  const { shapeOf, ROW, HEAD } = await import('../src/ui/time/shape.ts'), { LANE } = await import('../src/ui/timeline-layout.ts');
  for (const h of [100, 114, 150, 200, 298, 400, 700]) for (const bars of [0, 1, 2]) for (const lines of [0, 2]) for (const events of [0, 7, 1000]) for (const land of ['rows', 'head', 'none'] as const) for (const guide of [0, 70]) for (const periods of [0, 1, 5]) {
    const s = shapeOf({ h, periods, bars, lines, events, land, guide }), all = `${h} ${periods} ${bars} ${lines} ${events} ${land} ${guide}`;
    // (D687) The user's periods between the years and the chapters: as many lines as asked for, where there is room.
    assert.ok(s.periods <= periods * 18 && (h < 280 || s.periods === Math.min(periods, h > 350 ? 4 : 2) * 18 || h > 350), all);
    assert.equal(s.chapters, 22 + s.periods + 2, all);
    assert.ok(s.lanes >= 1 && s.lanes <= 12 && s.foot - s.lane >= s.lanes * LANE, all);
    assert.ok(s.head === h || (s.head >= s.foot && s.head + HEAD <= h), all);
    assert.ok(s.rows === h || (land === 'rows' && s.rows === s.head + HEAD && h - s.rows >= ROW), all);
    if (h >= 200 && !guide && s.periods <= 18) assert.equal(s.rows < h, land === 'rows', all);
  }
  const usual = shapeOf({ h: 298, periods: 0, bars: 1, lines: 2, events: 20, land: 'rows', guide: 0 });
  assert.equal(usual.lanes, 4); assert.ok((298 - usual.rows) / ROW > 5, 'more than five countries');
  assert.equal(shapeOf({ h: 298, periods: 0, bars: 0, lines: 0, events: 3, land: 'rows', guide: 0 }).lanes, 2);
});
