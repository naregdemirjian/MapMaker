// History's timeline (D677, D692): its chapters over the events, the years written and read, and how its height is shared.
import test from 'node:test';
import assert from 'node:assert/strict';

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

test('the height shared: periods, years, chapters, events, countries; nothing lost, nothing past the foot', async () => {
  const { shapeOf, ROW, HEAD } = await import('../src/ui/time/shape.ts'), { tallOf } = await import('../src/ui/timeline/rows.ts');
  for (const h of [60, 100, 114, 150, 200, 298, 400, 700]) for (const bars of [0, 1, 2]) for (const lines of [0, 2]) for (const events of [0, 7, 1000]) for (const land of ['rows', 'head', 'none'] as const) for (const guide of [0, 70]) for (const periods of [0, 1, 2, 5]) {
    const s = shapeOf({ h, periods, bars, lines, events, land, guide }), all = `${h} ${periods} ${bars} ${lines} ${events} ${land} ${guide}`;
    // The user's periods over the years: as many lines as asked for, where there is room.
    assert.equal(s.periods, Math.min(periods, h < 130 ? 0 : h < 280 ? 1 : h < 348 ? 2 : h === 400 ? 4 : 6) * 18, all);
    assert.ok(s.under === s.periods + 22 && s.chapters > s.under && s.thin >= s.chapters && (s.lane >= s.thin || !(bars || lines)), all);
    assert.ok(s.lanes >= 0 && s.lanes <= 12 && s.foot === s.lane + tallOf(s.lanes), all);
    // The countries' heading beside the foot of the events, their rows right under it; both or none.
    assert.ok(s.head === h || s.head === s.foot + guide - HEAD, all);
    assert.ok(s.rows === h || (land === 'rows' && s.rows === s.head + HEAD && h - s.rows >= ROW), all);
    if (h >= 200 && !guide) { assert.ok(s.lanes >= 2 || (h < 298 && s.lanes === 1), all); assert.equal(s.rows < h, land === 'rows', all); assert.ok(s.foot <= h, all); }
  }
  const usual = (more = {}) => shapeOf({ h: 298, periods: 2, bars: 2, lines: 2, events: 116, land: 'rows', guide: 0, ...more });
  assert.equal(usual().lanes, 5); assert.ok((298 - usual().rows) / ROW > 3, 'more than three countries');
  assert.equal(usual({ periods: 0, bars: 0, lines: 0, events: 3 }).lanes, 2, 'few events leave the room to the countries');
  assert.ok(usual({ land: 'head' }).lanes > 5, 'no countries: more names');
  assert.ok(usual({ h: 500 }).lanes > 5, 'a timeline made higher: more names, and more countries'); assert.ok(500 - usual({ h: 500 }).rows > 298 - usual().rows);
});
