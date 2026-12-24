// (D6019) The template "Survey chart": it resolves to its own drawings, through the templates' table, in both its
// varieties; every other look keeps its id, name and values; every setting the template brought is whole and shown
// only with its drawing; the curve from brightness to size, the classes' colours, the height mark, the thinning by
// brightness and the map's facts are plain arithmetic, proved here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, fieldInUse, fieldOffered, type LookValue } from '../src/star-look/fields.ts';
import { THEMES, THEME_BY_ID, themeProblem } from '../src/star-look/themes.ts';
import { resolveLook, withTheme, withValues, galleryGroups, themeList, EMPTY_LOOK } from '../src/star-look/look.ts';
import { frameRoomOf, hasFrame } from '../src/star-look/frame-room.ts';
import { luminance, difference } from '../src/star-look/colour.ts';
import { dataShown, starDataLine } from '../src/star-look/star-data.ts';
import {
  sizeCurve, discRadius, sizedRadius, keyMagnitudes, classColour, classKey, rimColour, heightMark, thinningOf, signedHeight, magnitudeFigure, CLASS_INK, SURVEY_CLASSES,
} from '../src/star-look/survey-marks.ts';
import { frameOf, frameRoom, framed, starsOf, starsKeyed, territoryOf, dateHand } from '../src/render-engine/star-templates.ts';
import { surveyRadius, surveyColour, surveyFacts } from '../src/render-engine/star-survey.ts';
import { namesUnder } from '../src/render-engine/star-routes.ts';
import { STAR_COLOURS } from '../src/render-engine/stars.ts';

const BOTH = ['survey-chart', 'survey-chart-dark'];
const NEW_KEYS = [
  'survey.large', 'survey.small', 'survey.bend', 'survey.bright', 'survey.dim', 'survey.rim', 'survey.rimWidth', 'survey.ink', 'survey.ties',
  'survey.O', 'survey.B', 'survey.A', 'survey.F', 'survey.G', 'survey.K', 'survey.M', 'survey.L', 'survey.T', 'survey.W', 'survey.other',
  'survey.heights', 'survey.heightScale', 'survey.heightMost', 'survey.heightLeast', 'survey.foot', 'survey.marksFor', 'survey.stalksFor',
  'names.thin', 'names.thinMost', 'names.thinNear', 'names.offStars', 'names.brightBold', 'names.brightShare', 'names.dataForm', 'names.dataThin', 'names.dataFont',
  'territory.shown', 'places.clearNames', 'bearings.form',
  'survey.facts', 'survey.date', 'survey.scaleBar', 'survey.keyClass', 'survey.keyBright', 'survey.keyHeight',
];
const lookOf = (theme: string, values: Record<string, LookValue> = {}) => resolveLook(withValues(withTheme(EMPTY_LOOK, theme), { level: 'map' }, values));
const reader = (theme: string, values: Record<string, LookValue> = {}) => { const l = lookOf(theme, values); return (k: string): unknown => l.get(k); };

test('the Survey chart and its dark variety choose their own drawings; every other look stays as it was', () => {
  for (const id of BOTH) {
    const t = THEME_BY_ID.get(id)!;
    assert.ok(t && t.builtin, id);
    assert.equal(t.family, 'template');
    assert.equal(themeProblem(t), '');
    const look = lookOf(id);
    assert.equal(look.kind('stars'), 'survey');
    assert.equal(look.kind('frame'), 'survey');
    assert.equal(look.kind('space'), 'paper');
    assert.equal(look.str('grid.kind'), 'bearings');
    assert.equal(look.str('bearings.form'), 'degrees');
    assert.equal(look.str('names.font'), 'inter');
    assert.equal(look.on('names.italic'), false);
    assert.equal(look.on('territory.shown'), false, 'the powers are hidden until switched on');
    // A star's standing changes neither its sign nor its name's size: the chart measures.
    for (const kind of ['major', 'capital'] as const) { assert.equal(t.kinds[kind]['star.symbol'], 'dot'); assert.equal(t.kinds[kind]['name.scale'], 1); }
    // Routes and regions thin and grey: every kind in one colour.
    assert.equal(new Set(Object.values(t.routeKinds).map((r) => r['lanes.colour'])).size, 1);
    assert.equal(new Set(['regions.nebula', 'regions.hazard', 'regions.rift', 'regions.zone'].map((k) => t.values[k])).size, 1);
  }
  assert.equal(THEME_BY_ID.get('survey-chart')!.name, 'Survey chart');
  assert.equal(THEME_BY_ID.get('survey-chart-dark')!.name, 'Survey chart (dark)');
  assert.ok(luminance(String(THEME_BY_ID.get('survey-chart')!.values['background.colour'])) > 0.9, 'a white sheet');
  assert.ok(luminance(String(THEME_BY_ID.get('survey-chart-dark')!.values['background.colour'])) < 0.1, 'a dark sheet');
  // In the gallery: among the templates, after the Route diagram's two (how many templates there are is not pinned).
  const ids = galleryGroups(themeList())[0].themes.map((x) => x.id);
  assert.equal(ids.indexOf('survey-chart'), ids.indexOf('route-diagram-dark') + 1);
  assert.equal(ids.indexOf('survey-chart-dark'), ids.indexOf('survey-chart') + 1);
  // No other look draws its stars or its frame this way, hides its powers or thins its names.
  for (const t of THEMES.filter((x) => !BOTH.includes(x.id))) {
    assert.notEqual(t.values['stars.kind'], 'survey', t.id);
    assert.notEqual(t.values['frame.kind'], 'survey', t.id);
    assert.equal(t.values['territory.shown'], true, t.id);
    for (const key of ['names.thin', 'names.offStars', 'names.brightBold']) assert.equal(t.values[key], false, `${t.id} ${key}`);
    assert.equal(t.values['names.dataForm'], 'words', t.id);
    assert.equal(t.values['names.dataFont'], 'names', t.id);
    assert.equal(t.values['bearings.form'], 'three', t.id);
    if (t.id !== 'command-table') assert.equal(t.values['places.clearNames'], false, t.id);
  }
});

test('the templates\' table gives the Survey chart its drawings, and no other look any of them', () => {
  const chart = lookOf('survey-chart'), dark = lookOf('survey-chart-dark');
  for (const look of [chart, dark]) {
    assert.ok(frameOf(look) && framed(look));
    assert.equal(frameOf(look)!.under, undefined, 'its rings are the grid\'s, not the frame\'s');
    const f = frameOf(look)!.furniture!;
    assert.ok(f.title && f.box && f.scale && f.blocks);
    assert.ok(starsOf(look)?.radius && starsOf(look)?.solid);
    assert.equal(starsKeyed(look), false, 'its key is in blocks of its own, not in rows by standing');
    assert.equal(territoryOf(look)?.swatch !== undefined, true, 'flat tints, when the powers are switched on');
    assert.equal(frameRoom(look), 0);
    assert.ok(dateHand(look), 'a shot\'s date is written in its hand');
  }
  assert.equal(starsOf(chart), starsOf(dark));
  assert.equal(frameRoomOf((k) => ({ 'frame.kind': 'survey', 'frame.margin': 14 } as Record<string, unknown>)[k]), 0);
  assert.equal(hasFrame((k) => ({ 'frame.kind': 'survey' } as Record<string, unknown>)[k]), true);
  for (const t of THEMES.filter((x) => !BOTH.includes(x.id))) {
    const l = lookOf(t.id);
    assert.notEqual(frameOf(l), frameOf(chart), t.id);
    assert.notEqual(starsOf(l), starsOf(chart), t.id);
  }
  // Mixing: the discs on a classic look, a classic drawing on the chart.
  assert.equal(starsOf(lookOf('atlas', { 'stars.kind': 'survey' })), starsOf(chart));
  assert.equal(starsOf(lookOf('survey-chart', { 'stars.kind': 'dots' })), null);
  assert.equal(frameOf(lookOf('survey-chart', { 'frame.kind': 'none' })), null);
  assert.equal(frameOf(lookOf('deep-field', { 'frame.kind': 'survey' })), frameOf(chart));
});

test('every setting the Survey chart brought is whole, and shown only with its drawing', () => {
  for (const key of NEW_KEYS) {
    const f = FIELD.get(key);
    assert.ok(f, `${key} is a setting`);
    assert.ok(f.label.length > 2 && f.hint.length > 12, `${key} has a plain label and a hint`);
    assert.ok(fieldOffered(f), `${key} gives a choice`);
    if (f.when) assert.ok(FIELD.has(f.when[0]), `${key} is shown by a setting that exists`);
    for (const t of THEMES) assert.notEqual(t.values[key], undefined, `${t.id} holds ${key}`);
  }
  for (const t of THEMES) assert.equal(themeProblem(t), '', `${t.id} is whole`);
  const shown = (theme: string, key: string): boolean => { const v = THEME_BY_ID.get(theme)!.values; return fieldInUse(FIELD.get(key)!, (k) => v[k] as LookValue); };
  for (const key of ['survey.large', 'survey.small', 'survey.bend', 'survey.rim', 'survey.ink', 'survey.ties', 'survey.G', 'survey.heights', 'survey.heightScale', 'survey.heightMost', 'survey.marksFor', 'survey.stalksFor', 'survey.facts', 'survey.scaleBar', 'names.thinMost', 'names.dataThin', 'names.brightShare', 'bearings.form', 'signs.rings']) {
    for (const id of BOTH) assert.equal(shown(id, key), true, `${key} shows in ${id}`);
  }
  for (const key of ['survey.large', 'survey.rim', 'survey.heights', 'survey.heightScale', 'survey.facts', 'survey.scaleBar', 'names.thinMost', 'names.dataThin', 'names.brightShare']) {
    for (const other of ['deep-space', 'deep-field', 'atlas-plate', 'antique-chart', 'command-table', 'route-diagram', 'print']) assert.equal(shown(other, key), false, `${key} does not show in ${other}`);
  }
  // The classes' colours are settings of the look: one for each class a star's row can have.
  for (const cls of SURVEY_CLASSES) assert.ok(FIELD.has(classKey(cls)), cls);
  assert.equal(classKey('?'), 'survey.other');
  assert.equal(classKey('X'), 'survey.other');
});

test('a star\'s size is read off its true brightness: the two ends, the order, the bend', () => {
  const c = sizeCurve(reader('survey-chart'));
  assert.deepEqual(c, { large: 9.3, small: 1.7, bright: 0.5, dim: 15.5, bend: 1.25 });
  // The two ends, and beyond them nothing grows or shrinks further.
  assert.equal(discRadius(c, 0.5), 9.3);
  assert.equal(discRadius(c, -6), 9.3);
  assert.equal(discRadius(c, 15.5), 1.7);
  assert.equal(discRadius(c, 30), 1.7);
  assert.equal(discRadius(c, Number.NaN), 1.7, 'a star with no brightness is drawn as the faintest');
  // In order: a brighter star is never smaller.
  let last = Infinity;
  for (let m = -2; m <= 18; m += 0.25) { const r = discRadius(c, m); assert.ok(r <= last + 1e-12, `magnitude ${m}`); last = r; }
  // The Sun (4.8) stands clear of a red dwarf (12) and under Sirius (1.4): three sizes the eye tells apart.
  const sirius = discRadius(c, 1.4), sun = discRadius(c, 4.8), dwarf = discRadius(c, 12);
  assert.ok(sirius > sun * 1.3 && sun > dwarf * 1.8, `${sirius} ${sun} ${dwarf}`);
  // The bend: at 1 every magnitude is the same step; more, and the middle falls towards the faint end.
  const even = { ...c, bend: 1 }, mid = (c.bright + c.dim) / 2;
  assert.ok(Math.abs(discRadius(even, mid) - (c.large + c.small) / 2) < 1e-9);
  assert.ok(discRadius(c, mid) < discRadius(even, mid));
  assert.ok(discRadius({ ...c, bend: 2 }, mid) < discRadius(c, mid));
  // The look's settings are the curve: another end, another size.
  assert.equal(discRadius(sizeCurve(reader('survey-chart', { 'survey.large': 14, 'survey.small': 3 })), 0), 14);
  assert.equal(discRadius(sizeCurve(reader('survey-chart', { 'survey.large': 14, 'survey.small': 3 })), 16), 3);
  assert.equal(discRadius(sizeCurve(reader('survey-chart', { 'survey.bright': 4 })), 4), 9.3);
  // Nonsense is put right: the faint end never before the bright one, the large never under the small.
  const odd = sizeCurve((k) => ({ 'survey.large': 1, 'survey.small': 4, 'survey.bright': 9, 'survey.dim': 2, 'survey.bend': 99 } as Record<string, unknown>)[k]);
  assert.ok(odd.large >= odd.small && odd.dim > odd.bright && odd.bend <= 5);
  // The general sizes: all discs alike at no contrast, the whole scaled by the look's size and the star's own.
  assert.equal(sizedRadius(c, 2, 0, 1, 1), sizedRadius(c, 14, 0, 1, 1));
  assert.ok(Math.abs(sizedRadius(c, 2, 1, 2, 1.5) - discRadius(c, 2) * 3) < 1e-9);
  // As drawn: by the look, the star's own scale, a little larger zoomed in; a star's standing is not asked.
  const look = lookOf('survey-chart');
  assert.ok(Math.abs(surveyRadius(look, { scale: 1 }, { absMag: 4.8 }, 0) - sun) < 1e-9);
  assert.ok(Math.abs(surveyRadius(look, { scale: 2 }, { absMag: 4.8 }, 0) - sun * 2) < 1e-9);
  assert.ok(surveyRadius(look, { scale: 1 }, { absMag: 4.8 }, 3) > sun);
  assert.equal(starsOf(look)!.radius!(look, { scale: 1 } as never, { absMag: 4.8, rank: 2 }, 0), starsOf(look)!.radius!(look, { scale: 1 } as never, { absMag: 4.8, rank: 0 }, 0));
  // The key's row of sizes: whole magnitudes in even steps across the curve.
  assert.deepEqual(keyMagnitudes(c), [0, 4, 8, 12, 16]);
  assert.deepEqual(keyMagnitudes({ ...c, bright: 2, dim: 6 }), [2, 3, 4, 5, 6]);
});

test('a star\'s colour is its class\'s, strong enough for the sheet; its own colour comes first', () => {
  const light = reader('survey-chart'), dark = reader('survey-chart-dark');
  for (const cls of SURVEY_CLASSES) {
    assert.match(classColour(light, cls), /^#[0-9a-f]{6}$/);
    assert.equal(classColour(light, cls), CLASS_INK[cls]);
    // The same hue as the true colour of the class, deeper: it reads on white paper where the true colour would not.
    if ('OBAFGKM'.includes(cls)) assert.ok(luminance(classColour(light, cls)) < luminance(STAR_COLOURS[cls as 'G']), cls);
    assert.ok(difference(classColour(light, cls), '#fcfcfa') > 12, `${cls} reads on the white sheet`);
    assert.ok(difference(classColour(dark, cls), '#0f1b33') > 12, `${cls} reads on the dark sheet`);
  }
  // Hot to cool: blue, white, yellow, orange, red; no two neighbours alike.
  const main = [...'OBAFGKM'];
  for (let i = 1; i < main.length; i++) assert.ok(difference(classColour(light, main[i - 1]), classColour(light, main[i])) > 6, `${main[i - 1]} and ${main[i]}`);
  // A class the look does not know is drawn as an unknown one: never nothing.
  assert.equal(classColour(light, 'X'), classColour(light, '?'));
  assert.equal(classColour(() => undefined, 'G'), CLASS_INK.G);
  // Each class's colour is a setting.
  assert.equal(classColour(reader('survey-chart', { 'survey.G': '#00aa00' }), 'G'), '#00aa00');
  const look = lookOf('survey-chart');
  assert.equal(surveyColour(look, { colour: '' }, { cls: 'M' }), CLASS_INK.M);
  assert.equal(surveyColour(look, { colour: '#123456' }, { cls: 'M' }), '#123456', 'a star\'s own colour');
  assert.equal(surveyColour(lookOf('survey-chart', { 'stars.colours': 'one', 'stars.colour': '#445566' }), { colour: '' }, { cls: 'M' }), '#445566', 'one colour for all, where the look says so');
  // The rim: the disc's own colour, darker.
  assert.equal(rimColour('#f4c440', '#1c222e', 0), '#f4c440');
  assert.equal(rimColour('#f4c440', '#1c222e', 1), '#1c222e');
  assert.ok(luminance(rimColour('#f4c440', '#1c222e', 0.55)) < luminance('#f4c440'));
});

test('the height mark: up above the plane, down below, longer the farther off, none in the plane', () => {
  assert.deepEqual(heightMark(0, 1.6, 26, 0.5), { dir: 0, length: 0 });
  assert.deepEqual(heightMark(0.4, 1.6, 26, 0.5), { dir: 0, length: 0 });
  assert.deepEqual(heightMark(-0.4, 1.6, 26, 0.5), { dir: 0, length: 0 });
  assert.equal(heightMark(5, 1.6, 26, 0.5).dir, 1);
  assert.equal(heightMark(-5, 1.6, 26, 0.5).dir, -1);
  // The same length above and below; a short stub and so much to a light-year.
  assert.equal(heightMark(5, 1.6, 26, 0.5).length, 4 + 5 * 1.6);
  assert.equal(heightMark(-5, 1.6, 26, 0.5).length, heightMark(5, 1.6, 26, 0.5).length);
  // In order, and never longer than the longest.
  let last = 0;
  for (let h = 0.5; h <= 60; h += 0.5) { const l = heightMark(h, 1.6, 26, 0.5).length; assert.ok(l >= last && l <= 26, `${h}`); last = l; }
  assert.equal(heightMark(40, 1.6, 26, 0.5).length, 26);
  assert.equal(heightMark(-400, 1.6, 26, 0.5).length, 26);
  // The settings are the mark: its scale, its longest, where the plane ends.
  assert.equal(heightMark(5, 3, 26, 0.5).length, 19);
  assert.equal(heightMark(5, 3, 10, 0.5).length, 10);
  assert.equal(heightMark(5, 3, 10, 6).dir, 0);
  assert.equal(heightMark(Number.NaN, 1.6, 26, 0.5).dir, 0);
});

test('from afar the brightest and the nearest are singled out, more of them closer in, the same wherever the map is slid', () => {
  // A hundred stars on a ring of 50 light-years and inside it; the brightest far out, the faintest at the middle.
  const stars = Array.from({ length: 100 }, (_, i) => ({ absMag: i * 0.15, x: 50 * Math.cos(i) * (1 - i / 100), y: 50 * Math.sin(i) * (1 - i / 100), height: 0 }));
  // The whole map in view (its farthest star half a 1,080-high picture from the middle): 36 of them, a quarter by nearness.
  const whole = thinningOf(stars, 540 / 50, 36, 0.25);
  assert.equal(whole.brightest, 27);
  assert.equal(whole.nearest, 9);
  assert.equal(stars.filter((s) => s.absMag <= whole.magnitude()).length, 27);
  assert.equal(stars.filter((s) => Math.hypot(s.x, s.y) <= whole.reach).length, 9);
  assert.ok(whole.has(stars[0]) && whole.has(stars[99]) && !whole.has(stars[60]));
  // A share of the brightest: the line of data, the bold names.
  assert.equal(stars.filter((s) => s.absMag <= whole.magnitude(0.5)).length, 14);
  assert.equal(whole.magnitude(0), -Infinity);
  // Twice as large: four times as many. Far enough in: every star.
  const closer = thinningOf(stars, 2 * 540 / 50, 36, 0.25);
  assert.equal(closer.brightest, 100, 'never more than there are');
  assert.equal(closer.nearest, 36);
  assert.equal(closer.magnitude(), Infinity);
  assert.ok(stars.every((s) => closer.has(s)));
  // From further off: fewer, but never none.
  const far = thinningOf(stars, 0.25 * 540 / 50, 36, 0.25);
  assert.ok(far.brightest >= 1 && far.brightest < 5);
  // Brightness alone where the look says so.
  const bright = thinningOf(stars, 540 / 50, 36, 0);
  assert.equal(bright.nearest, 0);
  assert.equal(bright.reach, -1);
  assert.ok(!bright.has(stars[99]));
  // Nothing of it asks where the picture stands: the rule is the map's and the zoom's.
  assert.deepEqual(thinningOf([...stars].reverse(), 540 / 50, 36, 0.25).magnitude(), whole.magnitude());
  assert.equal(thinningOf([], 10, 36, 0.25).brightest, 0);
});

test('the line of data in plain figures, for the brightest; the map\'s own facts', () => {
  const sun = { cls: 'G', spectrum: 'G2V', absMag: 4.83, height: 0, rank: 0, numbered: false };
  assert.equal(starDataLine(sun, { cls: true, brightness: true, height: true, figures: true }), 'G2V · 4.8 · 0 ly');
  assert.equal(starDataLine({ ...sun, height: 12.34 }, { cls: true, brightness: true, height: true, figures: true }), 'G2V · 4.8 · +12.3 ly');
  assert.equal(starDataLine({ ...sun, height: -8.2, absMag: -1.42 }, { cls: false, brightness: true, height: true, figures: true }), '−1.4 · −8.2 ly');
  // As before where the look does not ask for figures.
  assert.equal(starDataLine({ ...sun, height: 12.34 }, { cls: true, brightness: true, height: true }), 'G2V · MAG 4.8 · ↑12.3 LY');
  assert.equal(signedHeight(0.01), '0 ly');
  assert.equal(signedHeight(Number.NaN), '');
  assert.equal(magnitudeFigure(Number.NaN), '');
  // Which stars carry it: the brightest (to a limit), and always a capital or a major star.
  assert.equal(dataShown('bright', sun, 5), true);
  assert.equal(dataShown('bright', sun, 4), false);
  assert.equal(dataShown('bright', { ...sun, rank: 1 }, 4), true);
  assert.equal(dataShown('bright', { rank: 0, numbered: false }, 20), false, 'a star with no brightness given is not among the brightest');
  assert.equal(dataShown('named', sun), true);
  // The facts: only what is known, and nothing else.
  assert.equal(surveyFacts({ starCount: 120, radiusLy: 50 }), '120 stars  ·  radius 50 light-years');
  assert.equal(surveyFacts({ starCount: 1, radiusLy: 12.5, date: '4 February 2001' }), '1 star  ·  radius 12.5 light-years  ·  4 February 2001');
  assert.equal(surveyFacts({}), '');
});

test('a region of a kind the chart does not know yet is given a colour all the same: never nothing', () => {
  for (const id of BOTH) {
    const look = lookOf(id), known = look.region('r1', 'zone'), other = look.region('r2', 'storm' as never);
    assert.match(other.colour, /^#[0-9a-f]{6}$/);
    assert.equal(other.colour, known.colour, 'the chart\'s one grey');
    assert.equal(other.fill, known.fill);
    // (D6020) A dust cloud is a kind the chart knows now: a grey of its own, paler than the others' and as plain.
    const dust = look.region('r3', 'dust');
    assert.match(dust.colour, /^#[0-9a-f]{6}$/);
    assert.notEqual(dust.colour, known.colour);
    assert.equal(dust.fill, known.fill);
  }
});

test('a label counts the names it would lie on: right of each named star, and a little under it', () => {
  const stars: Array<[number, number]> = [[100, 100]];
  assert.equal(namesUnder([110, 92, 160, 108], stars, 1), 1, 'on the name');
  assert.equal(namesUnder([110, 112, 160, 124], stars, 1), 1, 'on the line of data');
  assert.equal(namesUnder([110, 140, 160, 152], stars, 1), 0, 'well under it');
  assert.equal(namesUnder([300, 92, 360, 108], stars, 1), 0, 'far to the right');
  assert.equal(namesUnder([20, 92, 80, 108], stars, 1), 0.5, 'close on the left, where a name is written that finds no room on the right');
  assert.equal(namesUnder([-100, 92, -40, 108], stars, 1), 0, 'far to the left');
});
