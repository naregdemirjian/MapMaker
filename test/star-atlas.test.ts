// (D6009) The template "Atlas": it resolves to its own drawings; the classic Atlas keeps its id and its values under
// a new name; every setting the template brought is whole, and the ones that change a classic drawing are off in
// every classic look; the index squares belong to the map (a place keeps its square, the marks slide with the map).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, FIELDS, fieldInUse, fieldOffered, type LookValue } from '../src/star-look/fields.ts';
import { THEMES, THEME_BY_ID, themeProblem, NEW_MAP_THEME } from '../src/star-look/themes.ts';
import { resolveLook, withTheme, withValues, galleryGroups, themeList, EMPTY_LOOK } from '../src/star-look/look.ts';
import { clearOf } from '../src/presentation/sequence.ts';
import { indexStep, indexHalf, indexSquare, indexMarks, indexLetters, frameInset, signStep, INDEX_STEPS } from '../src/star-look/atlas-index.ts';

const NEW_KEYS = [
  'paper.tooth', 'paper.toothSize',
  'signs.capital', 'signs.major', 'signs.capitalSize', 'signs.majorSize', 'signs.line', 'signs.rings',
  'names.capitalUpper', 'names.majorWeight',
  'territory.band', 'territory.bandWidth', 'territory.bandSoft', 'territory.nameUnder',
  'regions.ragged',
  'frame.colour', 'frame.margin', 'frame.band', 'frame.line', 'frame.index', 'frame.step', 'frame.grid', 'frame.indexSize', 'frame.font',
  'legend.signs', 'legend.panelLine',
];

test('the template Atlas chooses its own drawings; the classic Atlas keeps its id under a new name', () => {
  const t = THEME_BY_ID.get('atlas-plate')!;
  assert.ok(t && t.builtin);
  assert.equal(t.name, 'Atlas');
  assert.equal(t.family, 'template');
  assert.equal(themeProblem(t), '');
  const look = resolveLook(withTheme(EMPTY_LOOK, 'atlas-plate'));
  assert.deepEqual(['space', 'stars', 'territory', 'routes', 'frame'].map((p) => look.kind(p as 'space')), ['paper', 'signs', 'flat', 'lines', 'atlas']);
  // In the gallery: after Deep space, among the templates; the classic one under "Classic looks", renamed.
  const groups = galleryGroups(themeList());
  assert.deepEqual(groups[0].themes.map((x) => x.id).slice(0, 2), ['deep-space', 'atlas-plate']);
  const classic = THEME_BY_ID.get('atlas')!;
  assert.equal(classic.name, 'Atlas (classic)');
  assert.equal(classic.family, 'classic');
  assert.ok(groups[1].themes.includes(classic));
  assert.equal(new Set(THEMES.map((x) => x.name)).size, THEMES.length, 'no two shipped looks share a name');
  // (D6016) New maps start in Deep space; this look is one the user chooses.
  assert.equal(NEW_MAP_THEME, 'deep-space');
  // A light paper, dark ink: the look's own rules for light grounds apply to it.
  assert.equal(t.values['background.colour'], t.values['names.halo']);
  assert.equal(t.values['territory.glow'], 0);
  assert.deepEqual([t.kinds.capital['star.symbol'], t.kinds.major['star.symbol']], ['dot', 'dot'], 'capitals and major stars get the sign of their standing');
});

test('every setting the Atlas brought is whole: a label, a hint, a value in every shipped look, shown only with its drawing', () => {
  for (const key of NEW_KEYS) {
    const f = FIELD.get(key);
    assert.ok(f, `${key} is a setting`);
    assert.ok(f.label.length > 2 && f.hint.length > 12, `${key} has a plain label and a hint`);
    assert.ok(fieldOffered(f), `${key} gives a choice`);
    if (f.when) assert.ok(FIELD.has(f.when[0]), `${key} is shown by a setting that exists`);
    for (const t of THEMES) assert.notEqual(t.values[key], undefined, `${t.id} holds ${key}`);
  }
  for (const t of THEMES) assert.equal(themeProblem(t), '', `${t.id} is whole`);
  // Shown by `when`: a drawing's own settings only while that drawing is chosen.
  const shown = (theme: string, key: string): boolean => { const v = THEME_BY_ID.get(theme)!.values; return fieldInUse(FIELD.get(key)!, (k) => v[k] as LookValue); };
  for (const key of ['paper.tooth', 'signs.capital', 'signs.rings', 'territory.band', 'territory.bandSoft', 'frame.band', 'frame.index', 'frame.step']) {
    assert.equal(shown('atlas-plate', key), true, `${key} shows in the Atlas`);
    assert.equal(shown('deep-field', key), false, `${key} does not show in a classic look`);
    assert.equal(shown('atlas', key), false);
  }
  // The choosers offer the new drawings, the classic one first.
  for (const [key, value] of [['space.kind', 'paper'], ['stars.kind', 'signs'], ['territory.kind', 'flat'], ['frame.kind', 'atlas']]) assert.ok(FIELD.get(key)!.options!.some((o) => o[0] === value), `${key} offers ${value}`);
  // Mixing: a drawing of the Atlas on a classic look, and a classic drawing on the Atlas.
  assert.equal(resolveLook(withValues(withTheme(EMPTY_LOOK, 'deep-field'), { level: 'map' }, { 'stars.kind': 'signs' })).kind('stars'), 'signs');
  assert.equal(resolveLook(withValues(withTheme(EMPTY_LOOK, 'atlas-plate'), { level: 'map' }, { 'stars.kind': 'dots' })).kind('stars'), 'dots');
  // The band can be set for one power.
  for (const key of ['territory.band', 'territory.bandWidth', 'territory.bandSoft']) assert.equal(FIELD.get(key)!.per, 'power');
  const own = resolveLook(withValues(withTheme(EMPTY_LOOK, 'atlas-plate'), { level: 'power', id: 'p1' }, { 'territory.band': 0.8 }));
  assert.equal(own.power('p1', '#3f8fd2').band, 0.8);
  assert.equal(own.power('p2', '#3f8fd2').band, THEME_BY_ID.get('atlas-plate')!.values['territory.band']);
  assert.ok(FIELDS.length >= 200);
});

test('what the Atlas added to the classic drawings is off in every classic look and in Deep space', () => {
  // (The other templates may use these switches and drawings: only the classic looks and Deep space are bound.)
  for (const t of THEMES.filter((x) => x.family === 'classic' || x.id === 'deep-space')) {
    assert.equal(t.values['names.capitalUpper'], false, t.id);
    assert.equal(t.values['names.majorWeight'], false, t.id);
    assert.equal(t.values['territory.nameUnder'], false, t.id);
    assert.equal(t.values['regions.ragged'], true, t.id);
    assert.equal(t.values['legend.panelLine'], 0, t.id);
    for (const part of ['space', 'stars', 'territory', 'frame']) assert.ok(!['paper', 'signs', 'flat', 'atlas'].includes(String(t.values[`${part}.kind`])), `${t.id}: ${part}`);
  }
});

test('the index squares follow the size of the map, never the zoom', () => {
  assert.equal(indexStep(50), 10, 'a map of 50 light-years: squares of 10, ten across');
  assert.equal(indexHalf(50, 10), 5);
  assert.equal(indexStep(16), 5);
  assert.equal(indexStep(1000), 200);
  assert.equal(indexStep(50, 20), 20, 'a size set by hand is kept');
  for (const r of [3, 12, 50, 75, 120, 400, 2500]) {
    const s = indexStep(r), n = indexHalf(r, s);
    assert.ok(INDEX_STEPS.includes(s));
    assert.ok(n * s >= r, `radius ${r}: the index covers the map`);
    assert.ok(r > 2500 || (2 * n <= 13 && 2 * n >= 4), `radius ${r}: ${2 * n} squares across`);
  }
  assert.deepEqual([0, 1, 25, 26, 27, 701, 702].map(indexLetters), ['A', 'B', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);
});

test('a place keeps its square: columns lettered from the left, rows numbered from the top', () => {
  const sq = (x: number, y: number): string | null => indexSquare(x, y, 50, 10)?.name ?? null;
  assert.equal(sq(-49, 49), 'A1', 'the top left');
  assert.equal(sq(49, -49), 'J10', 'the bottom right');
  assert.equal(sq(1, 1), 'F5');
  assert.equal(sq(-1, -1), 'E6');
  assert.equal(sq(0, 0), 'F6', 'a place on a line belongs to the square to its right and below... by rule, always the same');
  assert.equal(sq(-24, 14), 'C4');
  assert.equal(sq(51, 0), null, 'beyond the index there is no square');
  assert.equal(sq(0, -50.5), null);
});

test('the marks along the frame slide with the map, and a square that shows in part keeps its mark', () => {
  // A frame side from 40 to 1240 points; the map's middle at 640; 12 points to a light-year: squares 120 points wide.
  const at = (origin: number, k = 12) => indexMarks(origin, k, 40, 1240, 50, 10, false, 20);
  const home = at(640);
  assert.deepEqual(home.marks.map((m) => m.text), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']);
  assert.deepEqual(home.marks.map((m) => m.at), [100, 220, 340, 460, 580, 700, 820, 940, 1060, 1180], 'each at the middle of its square');
  assert.deepEqual(home.ticks, [160, 280, 400, 520, 640, 760, 880, 1000, 1120]);
  // Slid 30 points to the right: every whole square's mark moves 30 points with it.
  const slid = at(670);
  for (const letter of ['C', 'D', 'E', 'F', 'G', 'H']) assert.equal(slid.marks.find((m) => m.text === letter)!.at - home.marks.find((m) => m.text === letter)!.at, 30, letter);
  assert.deepEqual(slid.ticks.slice(0, 2), [70, 190], 'the left edge of the index has come into the frame, with its tick');
  // The last square is cut by the frame's end: its mark stands at the middle of what shows.
  const j = slid.marks.find((m) => m.text === 'J')!;
  assert.deepEqual([j.from, j.to, j.at], [1150, 1240, 1195]);
  // Closer in (twice): the same letters stand over the same places of the map.
  const close = indexMarks(640, 24, 40, 1240, 50, 10, false, 20);
  assert.deepEqual(close.marks.map((m) => m.text), ['C', 'D', 'E', 'F', 'G', 'H'], 'C shows in part and keeps its letter');
  assert.equal(close.marks.find((m) => m.text === 'F')!.from, 640, 'F still begins at the map’s middle');
  // A sliver of a square has no mark; rows are numbered downwards.
  assert.equal(indexMarks(640 + 590, 12, 40, 1240, 50, 10, false, 20).marks.some((m) => m.text === 'F'), false);
  assert.deepEqual(indexMarks(500, 12, 40, 960, 50, 10, true, 20).marks.map((m) => m.text), ['2', '3', '4', '5', '6', '7', '8', '9']);
  assert.deepEqual(indexMarks(640, 0, 40, 1240, 50, 10, false).marks, [], 'no scale, no marks');
});

test('the room the frame takes, and the three sizes of an ordinary star’s sign', () => {
  assert.equal(frameInset('atlas', 12, 22), 34);
  assert.equal(frameInset('none', 12, 22), 0);
  assert.deepEqual([-1, 2.4, 2.5, 7.9, 8, 15].map(signStep), [2, 2, 1, 1, 0, 0]);
});

test('a shot’s date keeps clear of the frame and of the panels inside it', () => {
  // A picture 1920 × 1080, the frame 34 points, the scale panel bottom left, the key top right.
  const keep = { inset: 34, panels: [[46, 989, 180, 45], [1700, 46, 174, 300]] as Array<[number, number, number, number]> };
  const move = (box: [number, number, number, number]) => { const [dx, dy] = clearOf(box, 1920, 1080, keep, 6); return [box[0] + dx, box[1] + dy]; };
  assert.deepEqual(move([600, 500, 400, 66]), [600, 500], 'clear already: it stays');
  assert.deepEqual(move([80, 939, 400, 66]), [80, 989 - 6 - 66], 'on the scale: it moves up, clear of it by the gap');
  assert.deepEqual(move([1500, 40, 400, 66]), [1920 - 40 - 400, 46 + 300 + 6], 'on the key at the top: it comes inside the frame and moves down');
  assert.deepEqual(move([-50, 1060, 400, 66]), [40, 989 - 6 - 66], 'outside the picture’s frame: inside, then clear of the scale');
  assert.deepEqual(clearOf([600, 500, 400, 66], 1920, 1080, { inset: 0, panels: [] }, 6), [0, 0]);
});
