import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutStoryline, nestEvents, ruler, labelRect, type SLEvent, type SLOptions, type SLLaid } from '../src/ui/storyline-layout.ts';
import { mergeStyle, DEFAULT_STYLE, THEMES, STYLE_SECTIONS, linePath, linkPath } from '../src/ui/story-style.ts';

const ev = (id: string, t0: number, t1: number | null = null, lines = ['a']): SLEvent => ({ id, t0, t1, lines, box: { w: 80, h: 30 } });
const opts = (o: Partial<SLOptions> = {}): SLOptions => ({ ruler: 'even', step: 150, pxPerYear: 1, lines: ['a'], folded: new Set(), ...o });

/** No two name boxes meet, and no name lies on a ground it is not inside. */
function assertNoOverlap(l: SLLaid) {
  const named = l.stops.filter((s) => s.kind !== 'folded');
  const rects = named.map((s) => ({ s, r: labelRect(s) }));
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i].r, b = rects[j].r;
      const meet = a.x0 < b.x1 - 0.5 && b.x0 < a.x1 - 0.5 && a.y0 < b.y1 - 0.5 && b.y0 < a.y1 - 0.5;
      assert.ok(!meet, `the names of ${rects[i].s.id} and ${rects[j].s.id} meet`);
    }
  }
}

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
  assertNoOverlap(l);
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
  for (const id of ['south', 'battle']) {
    const s = l.stops.find((x) => x.id === id)!, r = labelRect(s);
    assert.ok(s.x0 >= g.x0 && s.x1 <= g.x1 && s.y >= g.y0 && s.y <= g.y1, `${id} on the ground`);
    assert.ok(r.y0 >= g.y0 && r.y1 <= g.y1, `${id}'s name on the ground`);
  }
  assert.ok(!l.stops.some((s) => s.id === 'war'));
  // (The names outside it keep off it.)
  for (const id of ['before', 'after']) { const r = labelRect(l.stops.find((x) => x.id === id)!); assert.ok(r.x1 <= g.x0 || r.x0 >= g.x1 || r.y1 <= g.y0 || r.y0 >= g.y1, `${id}'s name off the ground`); }
  assertNoOverlap(l);
  const f = layoutStoryline(evs, opts({ folded: new Set(['war']) }));
  const war = f.stops.find((s) => s.id === 'war')!;
  assert.equal(war.within, 3); assert.equal(war.kind, 'folded'); assert.ok(!war.auto);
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

test('story line: names of any size never meet: wide ones go further out, tall cards too', () => {
  const wide = [1, 2, 3, 4, 5, 6].map((t) => ({ ...ev(`e${t}`, t), box: { w: 200, h: t % 2 ? 30 : 150 } }));
  const l = layoutStoryline(wide, opts({ step: 60, m: { gather: 0 } }));
  assertNoOverlap(l);
  assert.ok(new Set(l.stops.map((s) => s.off)).size > 1, 'some further out');
  // Many events by chance, strands and grounds among them: still nothing meets.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let run = 0; run < 20; run++) {
    const evs: SLEvent[] = [];
    for (let k = 0; k < 40; k++) {
      const t0 = Math.round(rnd() * 400), long = rnd() < 0.3;
      evs.push({ id: `r${k}`, t0, t1: long ? t0 + Math.round(rnd() * 60) + 1 : null, lines: ['a'], box: { w: 40 + rnd() * 160, h: 20 + rnd() * 80 }, side: rnd() < 0.1 ? 1 : undefined });
    }
    assertNoOverlap(layoutStoryline(evs, opts({ step: 40 + rnd() * 120, m: { gather: 0 } })));
    assertNoOverlap(layoutStoryline(evs, opts({ step: 5 + rnd() * 40 })));
  }
});

test('story line: zoomed out, crowded events are gathered into one stop; zooming in splits them; nothing meets', () => {
  const evs = Array.from({ length: 300 }, (_, k) => ev(`e${k}`, 1000 + k));
  const near = layoutStoryline(evs, opts({ step: 150 }));
  assert.equal(near.stops.length, 300, 'all apart when there is room');
  const far = layoutStoryline(evs, opts({ step: 4 }));
  const g = far.stops.filter((s) => s.kind === 'gathered');
  assert.ok(g.length > 3 && g.length < 30, `gathered into a few stops (${g.length})`);
  assert.equal(far.stops.reduce((n, s) => n + (s.kind === 'gathered' ? s.within : 1), 0), 300, 'every event in one of them');
  assertNoOverlap(far);
  assert.ok(far.width < 1600, 'the whole of it in view');
  const nearer = layoutStoryline(evs, opts({ step: 8 }));
  assert.ok(nearer.stops.length > far.stops.length, 'zooming in splits them');
  assert.ok(far.height < 200, 'no tall piles of names');
  // Off: each on its own.
  assert.equal(layoutStoryline(evs, opts({ step: 4, m: { gather: 0 } })).stops.length, 300);
  // A few at one moment split; many at one moment are gathered.
  assert.equal(layoutStoryline([ev('a', 1), ev('b', 1), ev('c', 1)], opts()).stops.filter((s) => s.kind === 'gathered').length, 0);
  assert.equal(layoutStoryline(Array.from({ length: 8 }, (_, k) => ev(`s${k}`, 1)), opts()).stops.filter((s) => s.kind === 'gathered').length, 1);
});

test('story line (D569): zoomed out, names stack in the room above and below before events are gathered', () => {
  const evs = Array.from({ length: 300 }, (_, k) => ev(`e${k}`, 1000 + k));
  for (const ruler of ['even', 'time'] as const) {
    const o = (reach: number) => opts({ step: 4, ruler, pxPerYear: 4, m: { reach } });
    const one = layoutStoryline(evs, o(0));
    let last = one.stops.length;
    for (const reach of [100, 300]) {
      const l = layoutStoryline(evs, o(reach));
      assertNoOverlap(l);
      assert.ok(l.stops.length >= last, `${ruler}, room ${reach}: no fewer named (${l.stops.length})`);
      assert.equal(l.stops.reduce((n, s) => n + (s.kind === 'gathered' ? s.within : 1), 0), 300, 'every event in one of them');
      const line = l.lines[0];
      assert.ok(line.y - line.top <= reach && line.bottom - line.y <= reach, `${ruler}, room ${reach}: within the room`);
      last = l.stops.length;
    }
    assert.ok(last >= one.stops.length * 3, `${ruler}: with room, several times as many named (${one.stops.length} to ${last})`);
  }
});

test('story line: zoomed out, a longer event too short to open folds by itself, and opens again zoomed in', () => {
  const inside = Array.from({ length: 6 }, (_, k) => ev(`b${k}`, 1001 + k));
  const alone = layoutStoryline([ev('war', 1000, 1010), ...inside], opts({ step: 10 }));
  const war = alone.stops.find((s) => s.id === 'war');
  assert.ok(war && war.kind === 'folded' && war.auto && war.within === 6 && war.lasting);
  assert.equal(alone.stops.length, 1);
  // Further out, among others, it is gathered with them, what is inside it too.
  const evs = [ev('war', 1000, 1010), ...inside, ev('after', 1050)];
  const far = layoutStoryline(evs, opts({ step: 10 }));
  assert.deepEqual(far.stops.map((s) => s.kind), ['gathered']);
  assert.equal(far.stops[0].within, 8);
  assert.ok(far.stops[0].gathered!.includes('b3'));
  const near = layoutStoryline(evs, opts({ step: 150 }));
  assert.ok(near.grounds.some((g) => g.id === 'war'));
});

test('story look: changes laid over a theme keep only known fields of the right kind; every field has a section', () => {
  const s = mergeStyle(DEFAULT_STYLE, { lines: { curve: 0.9, width: 'thick', nonsense: 1 }, nothing: { a: 1 } });
  assert.equal(s.lines.curve, 0.9);
  assert.equal(s.lines.width, DEFAULT_STYLE.lines.width);
  assert.ok(!('nonsense' in s.lines));
  for (const t of THEMES) for (const sec of STYLE_SECTIONS) for (const f of sec.fields) assert.ok(f.key in (t.style[sec.id] as object), `${t.name}: ${sec.id}.${f.key}`);
  // Every part of the look is in the panel.
  for (const sec of Object.keys(DEFAULT_STYLE) as Array<keyof typeof DEFAULT_STYLE>) {
    const listed = STYLE_SECTIONS.find((x) => x.id === sec)!.fields.map((f) => f.key);
    for (const k of Object.keys(DEFAULT_STYLE[sec])) assert.ok(listed.includes(k), `${sec}.${k} in the panel`);
  }
});

test('story look: bends drawn smooth (as round as asked), metro, step, straight', () => {
  const pts: Array<[number, number]> = [[0, 0], [40, -40], [140, -40], [180, 0]];
  const smooth = linePath(pts, { ...DEFAULT_STYLE.lines, bend: 'smooth', curve: 0.5 });
  assert.match(smooth, /^M0,0 C20,0 20,-40 40,-40 L140,-40 C160,-40 160,0 180,0$/);
  const flat = linePath(pts, { ...DEFAULT_STYLE.lines, bend: 'smooth', curve: 0 });
  assert.match(flat, /C0,0 40,-40 40,-40/);
  assert.equal(linePath(pts, { ...DEFAULT_STYLE.lines, bend: 'straight' }), 'M0,0 L40,-40 L140,-40 L180,0');
  const metro = linePath([[0, 0], [100, -40]], { ...DEFAULT_STYLE.lines, bend: 'metro', corner: 0 });
  assert.equal(metro, 'M0,0 L30,0 L70,-40 L100,-40');
  const step = linePath([[0, 0], [100, -40]], { ...DEFAULT_STYLE.lines, bend: 'step', corner: 10 });
  assert.match(step, /Q50,0/);
  assert.match(linkPath([0, 0], [100, 0], 0), /^M0,0 Q50,0 100,0$/);
});

test('story line (D568): a note pinned to an event moves with its stop; unpinned, it stays; the event gone, its own place', async () => {
  const { pinAnchor, pinnedPlace, pinAt, moveTo, nearestEvent } = await import('../src/ui/story-pin.ts');
  const { newItem } = await import('../src/domain/story.ts');
  const evs = [ev('a', 1000, null, ['g1']), ev('b', 1010, null, ['g2']), ev('c', 1020, null, ['g2'])];
  const one = layoutStoryline(evs.map((e) => ({ ...e, lines: ['one'] })), opts({ lines: ['one'] }));
  const groups = layoutStoryline(evs, opts({ lines: ['g1', 'g2'] }));
  const at = (l: SLLaid) => (id: string) => pinAnchor(l.stops, l.grounds, id);
  const b1 = at(one)('b')!, b2 = at(groups)('b')!;
  assert.ok(b2.y !== b1.y, 'the event is on another line with a line for each group');
  // A note placed 30 points right of and 80 above the stop of b, then pinned to it.
  const note = newItem('note', { t: one.tOf(b1.x + 30), y: b1.y - 80 }) as Exclude<ReturnType<typeof newItem>, { kind: 'link' }>;
  assert.equal(nearestEvent(one.stops, { x0: b1.x + 30, y0: b1.y - 80, x1: b1.x + 70, y1: b1.y - 40 }), 'b');
  const pinned = { ...note, pin: pinAt('b', b1, one.xOf(note.t), note.y, 1) };
  for (const l of [one, groups]) {
    const p = pinnedPlace(pinned, at(l), 1, l.tOf), a = at(l)('b')!;
    assert.ok(Math.abs(l.xOf(p.t) - (a.x + 30)) < 0.01 && Math.abs(p.y - (a.y - 80)) < 0.01, 'beside its stop on either layout');
  }
  // Zoomed further out than placed (k = 0.5): it keeps half its distance, as it is drawn half as large.
  const half = pinnedPlace(pinned, at(groups), 0.5, groups.tOf);
  assert.ok(Math.abs(half.y - (b2.y - 40)) < 0.01);
  // Unpinned: as placed; the event gone (or hidden): its own date and height.
  assert.equal(pinnedPlace(note, at(groups), 1, groups.tOf), note);
  const gone = pinnedPlace(pinned, () => null, 1, groups.tOf);
  assert.equal(gone.t, note.t); assert.equal(gone.y, note.y);
  // Dragged 10 points down on the groups' layout: its distance from the stop follows.
  const moved = moveTo(pinned, groups.xOf(pinnedPlace(pinned, at(groups), 1, groups.tOf).t), b2.y - 70, at(groups), 1, groups.tOf);
  assert.deepEqual(moved.pin, { event: 'b', dx: 30, dy: -70 });
  // Inside a gathered stop: by the gathered stop.
  const many = Array.from({ length: 40 }, (_, k) => ev(`e${k}`, 1000 + k));
  const far = layoutStoryline(many, opts({ step: 3 }));
  const g = far.stops.find((s) => s.kind === 'gathered' && s.gathered!.includes('e5'))!;
  assert.deepEqual(at(far)('e5'), { x: g.x0, y: g.y });
});

test('story line (D623): true to time with long gaps squeezed: true distances within, a long quiet gap as long as eight usual distances, marked', () => {
  const o = { ruler: 'squeezed' as const, step: 100, pxPerYear: 1 };
  const r = ruler([1000, 1010, 1020, 1030, 2000, 2010], [], o);
  assert.deepEqual(r.gaps.map((g) => Math.round(g.years)), [970]);
  const d1 = r.xOf(1010) - r.xOf(1000), d2 = r.xOf(2010) - r.xOf(2000), d3 = r.xOf(1030) - r.xOf(1010);
  assert.ok(Math.abs(r.xOf(2000) - r.xOf(1030) - 8 * d1) < 1e-6, 'the gap: as long as eight usual distances');
  assert.ok(Math.abs(d1 - d2) < 1e-6 && Math.abs(d3 - 2 * d1) < 1e-6, 'true distances on either side');
  assert.ok(d1 > 10, 'what is not squeezed gets the room given up');
  assert.ok(Math.abs(r.width - (1010 + 2 * 70)) < 1e-6, 'as long as true time would be');
  for (const t of [990, 1005, 1500, 2005, 2100]) assert.ok(Math.abs(r.tOf(r.xOf(t)) - t) < 1e-6, `${t}: its place has its date`);
  assert.equal(r.segOf(1020), 0); assert.equal(r.segOf(2005), 1);
  // Nothing long: as true to time.
  const even = ruler([1000, 1010, 1020, 1030, 1040], [], o), time = ruler([1000, 1010, 1020, 1030, 1040], [], { ...o, ruler: 'time' });
  assert.equal(even.gaps.length, 0);
  for (const t of [1000, 1015, 1040]) assert.ok(Math.abs(even.xOf(t) - time.xOf(t)) < 1e-6);
  // Laid out: the stops on either side of the gap eight usual distances apart.
  const l = layoutStoryline([1000, 1010, 1020, 1030, 2000, 2010].map((t) => ev(`e${t}`, t)), opts({ ruler: 'squeezed', step: 100 }));
  const at = (id: string) => l.stops.find((s) => s.id === id)!.x0;
  assert.ok(Math.abs(at('e2000') - at('e1030') - 8 * (at('e1010') - at('e1000'))) < 1e-6);
  assert.equal(l.gaps.length, 1);
});

test('story line (D623): sections: a band across the lines, its edge between stops on the even ruler, headings over the lines', () => {
  const evs = [1000, 1010, 1020, 1030, 1040].map((t) => ev(`e${t}`, t));
  const plain = layoutStoryline(evs, opts());
  const l = layoutStoryline(evs, opts({ sections: [{ id: 'early', t0: 1000, t1: 1020, w: 120 }, { id: 'late', t0: 1020, t1: null, w: 120 }, { id: 'before', t0: 500, t1: 900, w: 80 }] }));
  const at = (id: string) => l.stops.find((s) => s.id === id)!.x0;
  assert.deepEqual(l.sections.map((s) => s.id), ['early', 'late'], 'one wholly before the story is left out');
  const [early, late] = l.sections;
  assert.ok(early.x0 < at('e1000') && early.x1 > at('e1010') && early.x1 < at('e1020'), 'what starts with a section lies inside it');
  assert.equal(early.x1, late.x0);
  assert.ok(Math.abs((at('e1020') - late.x0) - (late.x0 - at('e1010'))) < 1e-6, 'the edge half way between two stops');
  assert.ok(late.cut1 && !late.cut0, 'the last runs to the end of the line');
  assert.ok(Math.abs(l.width - plain.width) <= plain.width * 0.12, `the line grows hardly longer (${plain.width} to ${l.width})`);
  assert.ok(l.top > 0 && l.lines[0].top >= l.top, 'the headings have room over the lines');
  assert.equal(new Set(l.sections.map((s) => s.row)).size, 1, 'side by side, one row of headings');
  // Two sections over the same years: two rows.
  const two = layoutStoryline(evs, opts({ sections: [{ id: 'a', t0: 1000, t1: null, w: 300 }, { id: 'b', t0: 1000, t1: 1030, w: 300 }] }));
  assert.deepEqual(two.sections.map((s) => s.row).sort(), [0, 1]);
  assert.ok(two.top > l.top);
  // By time: a section's edges at their dates.
  const t = layoutStoryline(evs, opts({ ruler: 'time', pxPerYear: 10, sections: [{ id: 'x', t0: 1015, t1: 1035, w: 50 }] }));
  assert.ok(Math.abs(t.sections[0].x0 - t.xOf(1015)) < 1e-3 && Math.abs(t.sections[0].x1 - t.xOf(1035)) < 1e-3);
  // No sections: as before.
  assert.equal(plain.top, 0); assert.equal(plain.sections.length, 0);
});

test('story line (D623): crowded events zoomed out are never gathered across a section edge', () => {
  const many = Array.from({ length: 40 }, (_, k) => ev(`e${k}`, 1000 + k));
  const l = layoutStoryline(many, opts({ step: 3, sections: [{ id: 's', t0: 1020, t1: null, w: 60 }] }));
  const g = l.stops.filter((s) => s.kind === 'gathered');
  assert.ok(g.length >= 2, 'gathered');
  for (const s of g) {
    const ts = s.gathered!.map((id) => Number(id.slice(1)) + 1000);
    assert.ok(ts.every((t) => t < 1020) || ts.every((t) => t >= 1020), `${s.id} holds both sides`);
  }
});
