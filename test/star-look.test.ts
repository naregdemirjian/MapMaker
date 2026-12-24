// The look of a star map: the list of settings, the shipped themes, the levels (theme, map, kind of
// star, group, one star; theme, map, one power) and which of them wins, theme files, the commands
// that change a look (each one step to undo), colours that look alike, and the line a territory's
// name is written along.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIELDS, FIELD, THEME_FIELDS, STAR_FIELDS, POWER_FIELDS, CATEGORIES, FONTS, cleanValue, fieldInUse, showValue } from '../src/star-look/fields.ts';
import { THEMES, THEME_BY_ID, DEFAULT_THEME, themeProblem } from '../src/star-look/themes.ts';
import {
  parseLook, mapLook, storedLook, resolveLook, withValues, withoutScope, withTheme, asTheme, shownValue, scopeFields, countOwn, prunedLook, themeLibrary, themeList, findTheme,
  themeFileText, readThemeFile, EMPTY_LOOK, type MapLook,
} from '../src/star-look/look.ts';
import { PALETTES, paletteColours, alikePairs, difference, mix, toned, isHex, luminance, hexOf, rgbOf, ALIKE } from '../src/star-look/colour.ts';
import { nameLine, nameSpan, pointAlong, depthAt, type NameShape } from '../src/star-look/name-path.ts';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { starMapSettings } from '../src/world-model/star-map.ts';
import { defaultShot } from '../src/presentation/sequence.ts';
import { shotTheme } from '../src/presentation/export-driver.ts';
import { defaultStarCamera } from '../src/render-engine/camera.ts';
import { gregorian } from '../src/core-time/index.ts';
import * as cmd from '../src/domain/commands.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function setup() {
  const world = new World();
  cmd.seedProject(world, 'Looks');
  // (D6016: new maps start in Deep space; these tests are about a map in the classic look, which stores nothing.)
  const spaceId = cmd.createStarMap(world, 'Local space', { theme: DEFAULT_THEME, stars: [
    { name: 'Sun', x: 0, y: 0, z: 0, rank: 2 }, { name: 'Vega', x: 10, y: 5, z: 1, rank: 1 }, { name: 'Ross', x: -6, y: 3, z: 0 }, { name: 'Tau', x: 4, y: -8, z: 0 },
  ] }).result;
  const star = (name: string) => world.all('star').find((s) => s.name === name)!.id;
  const A = cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union', color: '#ff0000' }).result;
  const B = cmd.createEntity(world, { type_id: 'polity', name: 'Vegan League', color: '#00aa00' }).result;
  const look = () => mapLook(world.get('map_space', spaceId));
  const text = () => world.get('map_space', spaceId)!.settings;
  return { world, spaceId, star, A, B, look, text };
}

test('the list of settings is sound: one of each, every one in a category, every condition names a real setting', () => {
  assert.equal(new Set(FIELDS.map((f) => f.key)).size, FIELDS.length, 'no setting is declared twice');
  const cats = new Set(CATEGORIES.map((c) => c.id));
  for (const f of FIELDS) {
    assert.ok(cats.has(f.cat), `${f.key} is in a category`);
    assert.ok(f.label && f.hint && f.group, `${f.key} has a label, a hint and a heading`);
    if (f.when) assert.ok(FIELD.has(f.when[0]), `${f.key} depends on a real setting`);
    if (f.type === 'num') assert.ok(f.min !== undefined && f.max !== undefined && f.step !== undefined && f.min < f.max, `${f.key} has a range`);
    // (D6004) A part's chooser may hold the classic drawing alone until another is built (it is not shown then).
    if (f.type === 'pick') assert.ok((f.options?.length ?? 0) >= (/^(space|stars|territory|routes|frame)\.kind$/.test(f.key) ? 1 : 2), `${f.key} has choices`);
    if (f.itemOnly) assert.ok(f.per, `${f.key} belongs to single items, so it says of which sort`);
  }
  for (const c of CATEGORIES) assert.ok(FIELDS.some((f) => f.cat === c.id), `${c.name} has settings`);
  assert.equal(CATEGORIES.length, 13);   // (D6005) three of them are Deep space's own, shown only for it
  assert.ok(STAR_FIELDS.length >= 10 && POWER_FIELDS.length >= 12 && THEME_FIELDS.length >= 90, 'the levels have their settings');
  // Values are made fit or refused, never passed on as they came.
  const fill = FIELD.get('territory.fill')!, line = FIELD.get('territory.line')!, colour = FIELD.get('names.colour')!, own = FIELD.get('star.colour')!, font = FIELD.get('names.font')!;
  assert.equal(cleanValue(fill, 7), 1);
  assert.equal(cleanValue(fill, -1), 0);
  assert.equal(cleanValue(fill, '0.5'), undefined);
  assert.equal(cleanValue(fill, NaN), undefined);
  assert.equal(cleanValue(line, 'ink'), 'ink');
  assert.equal(cleanValue(line, 'wobbly'), undefined);
  assert.equal(cleanValue(colour, '#AABBCC'), '#aabbcc');
  assert.equal(cleanValue(colour, 'red'), undefined);
  assert.equal(cleanValue(colour, ''), undefined, 'a colour the theme must hold cannot be empty');
  assert.equal(cleanValue(own, ''), '', 'an optional colour can be left to the rule');
  assert.equal(cleanValue(font, 'cinzel'), 'cinzel');
  assert.equal(cleanValue(font, 'comic'), undefined);
  // A setting that does nothing at present is not shown.
  const nebulaColour = FIELD.get('background.nebulaColour')!;
  assert.equal(fieldInUse(nebulaColour, () => 0), false);
  assert.equal(fieldInUse(nebulaColour, () => 0.4), true);
  assert.equal(fieldInUse(FIELD.get('stars.colour')!, () => 'type'), false);
  assert.equal(fieldInUse(FIELD.get('stars.colour')!, () => 'one'), true);
  assert.equal(showValue(fill, 0.15), '15%');
  assert.equal(showValue(line, 'ink'), 'Ink');
  assert.equal(showValue(own, ''), 'By the rule');
});

test('every shipped theme is complete, and they differ from one another', () => {
  // (D6005, D6009) The ten classic looks, and the templates before them: Deep space, the Atlas. (A new template adds one: the count of the classic looks is the one that must hold.)
  assert.equal(THEMES.filter((t) => t.family === 'classic').length, 10);
  assert.equal(THEMES.filter((t) => t.family === 'template').length, THEMES.length - 10);
  assert.ok(THEMES.length >= 12);
  assert.equal(new Set(THEMES.map((t) => t.id)).size, THEMES.length);
  assert.equal(new Set(THEMES.map((t) => t.name)).size, THEMES.length);
  assert.ok(THEME_BY_ID.has(DEFAULT_THEME));
  for (const t of THEMES) {
    assert.equal(themeProblem(t), '', `${t.name} holds a usable value for every setting`);
    assert.equal(Object.keys(t.values).length, THEME_FIELDS.length, `${t.name} holds nothing else`);
    assert.ok(t.builtin && t.note.length > 10);
    if (t.palette) assert.ok(PALETTES.some((p) => p.id === t.palette), `${t.name} names a palette that exists`);
    // Names can be read: they stand out from the background they are written on.
    assert.ok(difference(String(t.values['names.colour']), String(t.values['background.colour'])) > 40, `${t.name}: star names stand out from the background`);
  }
  for (let i = 0; i < THEMES.length; i++) for (let j = i + 1; j < THEMES.length; j++) {
    const a = THEMES[i], b = THEMES[j];
    const differing = THEME_FIELDS.filter((f) => a.values[f.key] !== b.values[f.key]).length;
    assert.ok(differing >= 8, `${a.name} and ${b.name} are different looks (${differing} settings apart)`);
  }
  // The pale themes are pale and the dark ones dark.
  for (const id of ['atlas', 'old-chart', 'print']) assert.ok(luminance(String(THEME_BY_ID.get(id)!.values['background.colour'])) > 0.6, `${id} is pale`);
  for (const id of ['deep-space', 'deep-field', 'holo-table', 'command', 'night-sky', 'ember', 'flat']) assert.ok(luminance(String(THEME_BY_ID.get(id)!.values['background.colour'])) < 0.05, `${id} is dark`);
  // Every typeface a theme names is shipped, with its licence.
  const manifest = JSON.parse(readFileSync(join(root, 'data', 'fonts', 'fonts.json'), 'utf8')) as Array<{ family: string; file: string }>;
  for (const f of FONTS) {
    const family = /^"([^"]+)"/.exec(f.css)![1];
    const files = manifest.filter((m) => m.family === family);
    assert.ok(files.length > 0, `${family} is shipped`);
    for (const m of files) assert.ok(readFileSync(join(root, 'data', 'fonts', m.file)).length > 1000, `${m.file} is there`);
  }
});

test('a stored look is made whole: junk is dropped, and an untouched look stores nothing', () => {
  assert.equal(storedLook(EMPTY_LOOK), undefined);
  assert.deepEqual(parseLook(null), EMPTY_LOOK);
  assert.deepEqual(parseLook('nonsense'), EMPTY_LOOK);
  const look = parseLook({
    theme: 'atlas', set: { 'territory.fill': 3, 'territory.line': 'wobbly', 'no.such': 1, 'names.colour': '#ABCDEF', 'name.dx': 12 },
    kinds: { major: { 'star.symbol': 'diamond', 'stars.size': 2 }, capital: 'x' },
    groups: { g1: { 'star.scale': 2, 'name.dx': 5 }, g2: {} }, stars: { s1: { 'name.dx': 5, 'star.symbol': 'nope' } }, powers: { p1: { 'territory.fill': 0.5, 'power.second': true, 'stars.size': 2 } },
    themes: [{ id: 'mine', name: ' Mine ', values: { 'territory.fill': 0.9 } }, { id: 'deep-field', name: 'Impostor', values: {} }, { name: 'No id', values: {} }, 'junk'],
  });
  assert.equal(look.theme, 'atlas');
  assert.deepEqual(look.set, { 'territory.fill': 1, 'names.colour': '#abcdef' }, 'out of range is brought in; unknown, unusable and item-only settings are dropped');
  assert.deepEqual(look.kinds, { major: { 'star.symbol': 'diamond' }, capital: {} }, 'a kind holds only what stars can change');
  assert.deepEqual(look.groups, { g1: { 'star.scale': 2 } }, 'a group cannot move a name by hand; an empty entry is dropped');
  assert.deepEqual(look.stars, { s1: { 'name.dx': 5 } });
  assert.deepEqual(look.powers, { p1: { 'territory.fill': 0.5, 'power.second': true } });
  assert.equal(look.themes.length, 1, 'a theme needs an id of its own that no shipped theme has');
  assert.equal(look.themes[0].name, 'Mine');
  assert.equal(themeProblem(look.themes[0]), '', 'a stored theme with gaps is filled from the default theme');
  assert.equal(look.themes[0].values['territory.fill'], 0.9);
  // What is stored reads back as the same look.
  assert.deepEqual(parseLook(JSON.parse(JSON.stringify(storedLook(look)))), look);
});

test('the most specific level wins: theme, map, kind of star, group, one star; and theme, map, one power', () => {
  let look: MapLook = EMPTY_LOOK;
  const base = THEME_BY_ID.get(DEFAULT_THEME)!;
  let r = resolveLook(look);
  assert.equal(r.num('territory.fill'), base.values['territory.fill']);
  assert.equal(r.star('s', 0, []).symbol, 'dot');
  assert.equal(r.star('s', 1, []).symbol, base.kinds.major['star.symbol'], 'the theme says how major stars differ');
  assert.equal(r.star('s', 2, []).symbol, base.kinds.capital['star.symbol']);
  look = withValues(look, { level: 'map' }, { 'star.symbol': 'cross', 'territory.fill': 0.4 });
  r = resolveLook(look);
  assert.equal(r.star('s', 0, []).symbol, 'cross', 'the map changes ordinary stars');
  assert.equal(r.star('s', 1, []).symbol, base.kinds.major['star.symbol'], 'a kind still wins over the map');
  look = withValues(look, { level: 'kind', kind: 'major' }, { 'star.symbol': 'square' });
  look = withValues(look, { level: 'group', id: 'g1' }, { 'star.symbol': 'diamond', 'star.scale': 2 });
  look = withValues(look, { level: 'group', id: 'g2' }, { 'star.symbol': 'star' });
  look = withValues(look, { level: 'star', id: 'vega' }, { 'star.scale': 3, 'name.dx': 14 });
  r = resolveLook(look);
  assert.equal(r.star('x', 1, []).symbol, 'square', 'the map changes a kind');
  assert.equal(r.star('x', 1, ['g1']).symbol, 'diamond', 'a group wins over a kind');
  assert.equal(r.star('x', 1, ['g1', 'g2']).symbol, 'star', 'of two groups, the later listed wins');
  assert.equal(r.star('y', 1, ['g2', 'g1']).symbol, 'diamond');
  assert.equal(r.star('x', 1, ['g1', 'g2']).scale, 2, 'what the later group leaves alone comes from the earlier');
  const vega = r.star('vega', 1, ['g1']);
  assert.deepEqual([vega.symbol, vega.scale, vega.dx], ['diamond', 3, 14], 'one star wins over its groups, setting by setting');
  assert.equal(r.star('vega', 1, ['g1']), vega, 'worked out once and kept');
  // Powers: their own colour, the fill of the map, and what one power changes.
  assert.equal(r.power('a', '#ff0000').colour, '#ff0000');
  assert.equal(r.power('a', '#ff0000').fill, 0.4);
  look = withValues(look, { level: 'power', id: 'a' }, { 'territory.fill': 0.9, 'territory.line': 'dashed' });
  r = resolveLook(look);
  assert.deepEqual([r.power('a', '#ff0000').fill, r.power('a', '#ff0000').line], [0.9, 'dashed']);
  assert.deepEqual([r.power('b', '#00ff00').fill, r.power('b', '#00ff00').line], [0.4, 'solid']);
  // One colour for all, a second colour for the powers marked, a colour of its own in this look, and a tint.
  look = withValues(look, { level: 'map' }, { 'territory.colours': 'one', 'territory.colour': '#112233', 'territory.colour2': '#445566' });
  look = withValues(look, { level: 'power', id: 'b' }, { 'power.second': true });
  r = resolveLook(look);
  assert.equal(r.power('a', '#ff0000').colour, '#112233');
  assert.equal(r.power('b', '#00ff00').colour, '#445566');
  look = withValues(look, { level: 'power', id: 'a' }, { 'power.colour': '#abcdef' });
  assert.equal(resolveLook(look).power('a', '#ff0000').colour, '#abcdef');
  look = withValues(look, { level: 'map' }, { 'territory.colours': 'own', 'territory.tintAmount': 0.5, 'territory.tint': '#000000' });
  r = resolveLook(look);
  assert.equal(r.power('c', '#804020').colour, mix('#804020', '#000000', 0.5), 'every power is tinted alike');
  assert.equal(r.power('a', '#ff0000').colour, '#abcdef', 'a colour given for this look is used as given');
  assert.equal(r.tinted('#804020'), mix('#804020', '#000000', 0.5));
  // Drawn with another theme (a shot of its own, a picture in the gallery): the map's changes to its theme are left out; single things keep theirs.
  const chart = THEME_BY_ID.get('old-chart')!;
  const swapped = resolveLook(look, { theme: chart });
  assert.equal(swapped.theme, chart);
  assert.equal(swapped.num('territory.fill'), chart.values['territory.fill']);
  assert.equal(swapped.star('x', 1, []).symbol, chart.kinds.major['star.symbol']);
  assert.equal(swapped.star('vega', 1, ['g1']).scale, 3);
  assert.equal(swapped.power('a', '#ff0000').line, 'dashed');
  assert.equal(resolveLook(look), r, 'the same look is worked out once');
  assert.notEqual(swapped.key, r.key);
});

test('a control knows its value and where the value comes from; a level can hand a setting back', () => {
  let look: MapLook = EMPTY_LOOK;
  const map = { level: 'map' } as const;
  assert.deepEqual(shownValue(look, [], map, 'territory.fill'), { value: 0.15, from: 'theme', own: false });
  look = withValues(look, map, { 'territory.fill': 0.6 });
  assert.deepEqual(shownValue(look, [], map, 'territory.fill'), { value: 0.6, from: 'map', own: true });
  assert.deepEqual(shownValue(look, [], { level: 'power', id: 'a' }, 'territory.fill'), { value: 0.6, from: 'map', own: false });
  look = withValues(look, { level: 'power', id: 'a' }, { 'territory.fill': 0.2 });
  assert.deepEqual(shownValue(look, [], { level: 'power', id: 'a' }, 'territory.fill'), { value: 0.2, from: 'power', own: true });
  assert.deepEqual(shownValue(look, [], { level: 'kind', kind: 'capital' }, 'star.symbol'), { value: 'ticks', from: 'theme', own: false });
  look = withValues(look, { level: 'group', id: 'g' }, { 'star.symbol': 'cross' });
  const one = { level: 'star', id: 's' } as const;
  assert.deepEqual(shownValue(look, [], one, 'star.symbol', { rank: 2, groups: ['g'] }), { value: 'cross', from: 'group', own: false });
  assert.deepEqual(shownValue(look, [], one, 'star.symbol', { rank: 2, groups: [] }), { value: 'ticks', from: 'theme', own: false });
  assert.deepEqual(shownValue(look, [], one, 'name.dx', { rank: 0, groups: [] }), { value: 0, from: 'rule', own: false });
  // Handing back.
  look = withValues(look, map, { 'territory.fill': undefined });
  assert.deepEqual(look.set, {});
  assert.equal(countOwn(look, { level: 'power', id: 'a' }), 1);
  look = withoutScope(look, { level: 'power', id: 'a' });
  assert.deepEqual(look.powers, {});
  // A setting can only be changed where it belongs, to a value it can take.
  assert.throws(() => withValues(look, { level: 'group', id: 'g' }, { 'name.dx': 4 }), /cannot be set here/);
  assert.throws(() => withValues(look, { level: 'power', id: 'a' }, { 'stars.size': 2 }), /cannot be set here/);
  assert.throws(() => withValues(look, map, { 'power.colour': '#ffffff' }), /cannot be set here/);
  assert.throws(() => withValues(look, map, { 'nothing.here': 1 }), /no setting called/);
  assert.throws(() => withValues(look, map, { 'territory.line': 'wobbly' }), /cannot be "wobbly"/);
  assert.ok(scopeFields(one).some((f) => f.key === 'name.dx') && !scopeFields({ level: 'group', id: 'g' }).some((f) => f.key === 'name.dx'));
  // A new theme takes the map's own changes away and leaves single things theirs.
  look = withValues(withValues(look, map, { 'names.size': 2 }), one, { 'star.scale': 2 });
  const next = withTheme(look, 'atlas');
  assert.deepEqual([next.theme, next.set, next.stars, next.groups], ['atlas', {}, { s: { 'star.scale': 2 } }, { g: { 'star.symbol': 'cross' } }]);
  const pruned = prunedLook(next, { stars: () => false, groups: () => true, powers: () => true });
  assert.deepEqual([pruned.stars, pruned.groups], [{}, { g: { 'star.symbol': 'cross' } }]);
});

test('a theme file carries a whole theme to another project, and anything else is refused in plain words', () => {
  let look = withValues(EMPTY_LOOK, { level: 'map' }, { 'territory.fill': 0.33, 'names.font': 'cinzel' });
  look = withValues(look, { level: 'kind', kind: 'capital' }, { 'star.symbol': 'diamond' });
  const mine = asTheme(look, [], 'theme_1', '  Court maps ', 'For the palace');
  assert.equal(themeProblem(mine), '');
  assert.deepEqual([mine.name, mine.builtin, mine.values['territory.fill'], mine.kinds.capital['star.symbol'], mine.kinds.major['star.symbol']], ['Court maps', false, 0.33, 'diamond', 'ring']);
  const text = themeFileText(mine);
  const back = readThemeFile(text);
  assert.deepEqual({ ...back, id: 'theme_1' }, mine, 'it reads back exactly (its id is given by the project that takes it in)');
  assert.equal(back.id, '');
  for (const t of THEMES) assert.deepEqual(readThemeFile(themeFileText(t)).values, t.values, `${t.name} goes through a file unchanged`);
  assert.throws(() => readThemeFile('not json'), /could not be read/);
  assert.throws(() => readThemeFile('{"kind":"something-else"}'), /not a star-map theme file/);
  assert.throws(() => readThemeFile(JSON.stringify({ ...JSON.parse(text), version: 2 })), /newer version/);
  assert.throws(() => readThemeFile(JSON.stringify({ kind: 'star-map-theme', name: 'x' })), /damaged/);
  // A file with gaps or junk still gives a complete theme.
  const patchy = readThemeFile(JSON.stringify({ kind: 'star-map-theme', version: 1, name: 'Patchy', values: { 'territory.fill': 99, 'bogus': 1 } }));
  assert.equal(themeProblem(patchy), '');
  assert.equal(patchy.values['territory.fill'], 1);
});

test('changing a look is one step to undo each time, and leaves the rest of the map alone', () => {
  const s = setup();
  const before = s.text();
  assert.equal(JSON.parse(before).look, undefined, 'a new star map stores no look: it is drawn with the default theme');
  assert.equal(s.world.all('layer').find((l) => l.space_id === s.spaceId)!.style, '{}');
  const lanes = cmd.toggleStarLane(s.world, s.spaceId, s.star('Sun'), s.star('Vega'));
  const one = cmd.setLook(s.world, s.spaceId, { level: 'map' }, { 'territory.fill': 0.5 });
  assert.equal(one.label, 'Change "Colour inside" in the look of the map');
  assert.deepEqual(JSON.parse(s.text()).look, { set: { 'territory.fill': 0.5 } });
  assert.equal(s.world.all('star_route').length, 1, 'the map\'s routes are untouched');
  assert.equal(cmd.setLook(s.world, s.spaceId, { level: 'star', id: s.star('Vega') }, { 'star.symbol': 'diamond', 'name.dx': 12 }).label, 'Change the look of Vega');
  assert.equal(cmd.setLook(s.world, s.spaceId, { level: 'kind', kind: 'capital' }, { 'star.symbol': 'star' }).label, 'Change "Symbol" in the look of capitals');
  assert.equal(cmd.setLook(s.world, s.spaceId, { level: 'power', id: s.A }, { 'territory.line': 'ink' }).label, 'Change "Line" in the look of "Sol Union"');
  assert.deepEqual(s.look().powers, { [s.A]: { 'territory.line': 'ink' } });
  // Handing the only change back leaves nothing stored for it.
  const undoOne = cmd.setLook(s.world, s.spaceId, { level: 'map' }, { 'territory.fill': undefined });
  assert.equal(JSON.parse(s.text()).look.set, undefined);
  s.world.applyDiffs(invertDiffs(undoOne.diffs));
  assert.equal(s.look().set['territory.fill'], 0.5);
  // Refused, in plain words, with nothing changed.
  const held = s.text();
  assert.throws(() => cmd.setLook(s.world, s.spaceId, { level: 'star', id: 'nope' }, { 'star.symbol': 'ring' }), /star no longer exists/);
  assert.throws(() => cmd.setLook(s.world, s.spaceId, { level: 'group', id: 'nope' }, { 'star.symbol': 'ring' }), /group no longer exists/);
  assert.throws(() => cmd.setLook(s.world, s.spaceId, { level: 'power', id: 'nope' }, { 'territory.fill': 1 }), /power no longer exists/);
  assert.throws(() => cmd.setLook(s.world, s.spaceId, { level: 'map' }, { 'territory.line': 'wobbly' }), /cannot be/);
  assert.throws(() => cmd.setLook(s.world, 'nope', { level: 'map' }, { 'territory.fill': 1 }), /star map no longer exists/);
  assert.equal(s.text(), held);
  // Several stars at once; copy and paste; reset.
  const both = cmd.setStarsLook(s.world, s.spaceId, [s.star('Ross'), s.star('Tau')], { 'star.colour': '#ff8800' });
  assert.match(both.label, /Change the look of /);
  assert.deepEqual([s.look().stars[s.star('Ross')], s.look().stars[s.star('Tau')]], [{ 'star.colour': '#ff8800' }, { 'star.colour': '#ff8800' }]);
  const g = cmd.createStarGroup(s.world, s.spaceId, 'Core', { starIds: [s.star('Sun')] }).result;
  cmd.pasteLook(s.world, s.spaceId, s.look().stars[s.star('Vega')], [{ level: 'star', id: s.star('Sun') }, { level: 'group', id: g }]);
  assert.deepEqual(s.look().stars[s.star('Sun')], { 'star.symbol': 'diamond' }, 'a pasted look does not carry a name\'s hand-set place');
  assert.deepEqual(s.look().groups[g], { 'star.symbol': 'diamond' });
  const cleared = cmd.clearLook(s.world, s.spaceId, [{ level: 'star', id: s.star('Ross') }, { level: 'star', id: s.star('Tau') }]);
  assert.equal(s.look().stars[s.star('Ross')], undefined);
  s.world.applyDiffs(invertDiffs(cleared.diffs));
  assert.deepEqual(s.look().stars[s.star('Tau')], { 'star.colour': '#ff8800' }, 'one undo brings both back');
  // Deleting a star, a group or a power takes its own look with it; undo brings both back.
  const gone = cmd.deleteStars(s.world, [s.star('Tau')]);
  assert.equal(Object.keys(s.look().stars).length, 3);
  s.world.applyDiffs(invertDiffs(gone.diffs));
  assert.equal(Object.keys(s.look().stars).length, 4);
  cmd.deleteStarGroup(s.world, g);
  assert.deepEqual(s.look().groups, {});
  cmd.deleteEntity(s.world, s.A);
  assert.deepEqual(s.look().powers, {});
  void lanes;
});

test('themes: choosing one, keeping a look as a theme of the project, files, renaming and deleting', () => {
  const s = setup();
  const vega = s.star('Vega');
  cmd.setLook(s.world, s.spaceId, { level: 'map' }, { 'territory.fill': 0.5, 'names.font': 'cinzel' });
  cmd.setLook(s.world, s.spaceId, { level: 'star', id: vega }, { 'star.symbol': 'cross' });
  const chosen = cmd.applyTheme(s.world, s.spaceId, 'old-chart');
  assert.equal(chosen.label, 'Use the theme "Old Chart" on "Local space"');
  assert.deepEqual([s.look().theme, s.look().set, s.look().stars[vega]], ['old-chart', {}, { 'star.symbol': 'cross' }]);
  s.world.applyDiffs(invertDiffs(chosen.diffs));
  assert.deepEqual([s.look().theme, s.look().set['territory.fill']], [DEFAULT_THEME, 0.5], 'one undo brings the old theme and its changes back');
  assert.throws(() => cmd.applyTheme(s.world, s.spaceId, 'no-such-theme'), /no longer exists/);
  // Keeping the look as a theme: the map moves onto it and looks exactly as before.
  cmd.setLook(s.world, s.spaceId, { level: 'kind', kind: 'major' }, { 'star.symbol': 'square' });
  const was = resolveLook(s.look());
  const id = cmd.saveTheme(s.world, s.spaceId, 'Court maps').result;
  const now = resolveLook(s.look(), { library: themeLibrary(s.world) });
  assert.deepEqual([s.look().theme, s.look().set, s.look().kinds.major], [id, {}, {}]);
  assert.deepEqual(now.values, was.values);
  assert.equal(now.star('x', 1, []).symbol, 'square');
  assert.equal(now.theme.name, 'Court maps');
  assert.throws(() => cmd.saveTheme(s.world, s.spaceId, '  '), /Give the theme a name/);
  assert.equal(findTheme(cmd.saveTheme(s.world, s.spaceId, 'Court maps').result, s.look(), []).name, 'Court maps 2', 'two themes never share a name');
  assert.equal(findTheme(cmd.saveTheme(s.world, s.spaceId, 'Old Chart').result, s.look(), []).name, 'Old Chart 2');
  // Every star map of the project can use a theme made on one of them.
  const other = cmd.createStarMap(s.world, 'Far space', {}).result;
  assert.ok(themeList(themeLibrary(s.world)).some((t) => t.id === id));
  cmd.applyTheme(s.world, other, id);
  assert.equal(resolveLook(mapLook(s.world.get('map_space', other)), { library: themeLibrary(s.world) }).theme.name, 'Court maps');
  // A shot can have a theme of its own.
  const cam = defaultStarCamera(50);
  const shot = { ...defaultShot(s.spaceId, cam, gregorian.fromCivil({ year: 2300 }), gregorian.fromCivil({ year: 2400 })), theme: 'holo-table' };
  assert.equal(shotTheme(s.world, shot)?.name, 'Holo Table');
  assert.equal(shotTheme(s.world, { ...shot, theme: undefined }), null);
  assert.equal(shotTheme(s.world, { ...shot, theme: 'gone' }), null, 'a theme that no longer exists falls back to the map\'s own look');
  const seq = cmd.createSequence(s.world, 'Briefing', { ...shot, theme: id }).result;
  // Renaming and deleting: only the project's own, and never one in use.
  assert.throws(() => cmd.renameTheme(s.world, 'atlas', 'Mine'), /Only themes made in this project/);
  assert.throws(() => cmd.deleteTheme(s.world, 'atlas'), /Only themes made in this project/);
  cmd.renameTheme(s.world, id, 'Palace maps');
  assert.equal(findTheme(id, null, themeLibrary(s.world)).name, 'Palace maps');
  assert.throws(() => cmd.deleteTheme(s.world, id), /in use by the map "Far space", the shot "Briefing"/);
  cmd.applyTheme(s.world, other, 'atlas');
  cmd.deleteSequence(s.world, seq);
  const text = themeFileText(findTheme(id, null, themeLibrary(s.world)));
  const del = cmd.deleteTheme(s.world, id);
  assert.ok(!themeLibrary(s.world).some((t) => t.id === id));
  s.world.applyDiffs(invertDiffs(del.diffs));
  assert.ok(themeLibrary(s.world).some((t) => t.id === id), 'undo brings the theme back');
  // From a file into another map of the project.
  const added = cmd.importTheme(s.world, other, readThemeFile(text));
  const fromFile = findTheme(added.result, null, themeLibrary(s.world));
  assert.equal(fromFile.name, 'Palace maps 2');
  assert.deepEqual(fromFile.values, findTheme(id, null, themeLibrary(s.world)).values);
  assert.equal(mapLook(s.world.get('map_space', other)).theme, 'atlas', 'adding a theme does not change the map');
  assert.throws(() => cmd.importTheme(s.world, other, { nonsense: true }), /not a theme/);
});

test('palettes and colours that look alike', () => {
  for (const p of PALETTES) {
    assert.ok(p.colours.length >= 7 && p.colours.every(isHex), `${p.name} holds colours`);
    assert.equal(new Set(p.colours).size, p.colours.length);
    const many = paletteColours(p, 24);
    assert.equal(many.length, 24);
    assert.ok(many.every(isHex));
    assert.equal(new Set(many).size, 24, `${p.name} gives 24 different colours for 24 powers`);
    assert.deepEqual(paletteColours(p, 3), p.colours.slice(0, 3));
  }
  // The colour-blind-safe palettes keep every pair of their own colours apart, for every kind of sight.
  for (const id of ['clear', 'bright']) {
    const p = PALETTES.find((x) => x.id === id)!;
    assert.deepEqual(alikePairs(p.colours.map((c, i) => ({ id: String(i), color: c }))), [], `${p.name} is safe`);
  }
  // Red against green: plain to most, alike to some.
  const pairs = alikePairs([{ id: 'a', color: '#d03030' }, { id: 'b', color: '#6a8a20' }, { id: 'c', color: '#2040d0' }]);
  assert.equal(pairs.length, 1);
  assert.deepEqual([pairs[0].a, pairs[0].b], ['a', 'b']);
  assert.notEqual(pairs[0].sight, 'full');
  assert.ok(difference('#d03030', '#6a8a20') > ALIKE);
  const same = alikePairs([{ id: 'a', color: '#3366cc' }, { id: 'b', color: '#3a6ad0' }]);
  assert.equal(same[0].sight, 'full', 'two near-identical colours are alike to everyone');
  assert.deepEqual(alikePairs([{ id: 'a', color: '#3366cc' }, { id: 'b', color: '#3a6ad0' }, { id: 'c', color: '#ffcc00' }], [['a', 'c']]), [], 'only the pairs asked about are checked');
  // Handing a palette to the powers is one step.
  const s = setup();
  const done = cmd.applyPalette(s.world, 'clear', [s.A, s.B]);
  assert.deepEqual([s.world.get('entity', s.A)!.color, s.world.get('entity', s.B)!.color], PALETTES[0].colours.slice(0, 2));
  s.world.applyDiffs(invertDiffs(done.diffs));
  assert.deepEqual([s.world.get('entity', s.A)!.color, s.world.get('entity', s.B)!.color], ['#ff0000', '#00aa00']);
  assert.throws(() => cmd.applyPalette(s.world, 'nope', [s.A]), /palette no longer exists/);
  assert.throws(() => cmd.applyPalette(s.world, 'clear', []), /no powers to colour/);
  // Colour arithmetic.
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(toned('#808080', 0), '#808080');
  assert.ok(luminance(toned('#808080', 0.5)) > luminance('#808080') && luminance(toned('#808080', -0.5)) < luminance('#808080'));
  assert.equal(hexOf(rgbOf('#1a2b3c')), '#1a2b3c');
});

/** A territory's depth field on a grid: positive inside the shape, by how far. */
function shape(h: number, half: number, inside: (x: number, y: number) => number): NameShape {
  const n = Math.round((2 * half) / h) + 1, field = new Float32Array(n * n);
  let depth = 0, anchor: [number, number] | null = null;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const x = -half + i * h, y = -half + j * h, d = inside(x, y);
    field[k] = d;
    if (d > depth) { depth = d; anchor = [x, y]; }
  }
  return { win: { i0: Math.round(-half / h), j0: Math.round(-half / h), nx: n, ny: n }, field, depth, anchor };
}

test('a territory\'s name runs along the territory: level when it is round, turned and bent when it is drawn out', () => {
  const h = 0.5;
  // A long ellipse lying at 30 degrees.
  const a = Math.PI / 6, long = 14, short = 4;
  const slanted = shape(h, 20, (x, y) => { const u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a); return short * (1 - Math.hypot(u / long, v / short)); });
  assert.ok(Math.abs(depthAt(slanted, h, 0, 0) - short) < 0.05);
  assert.equal(depthAt(slanted, h, 500, 0), -1e6, 'well outside the territory\'s own window');
  const line = nameLine(slanted, h, true)!;
  assert.ok(line.elongation > 2.5, `the territory is seen to be long (${line.elongation.toFixed(2)})`);
  const whole = nameSpan(line, 0.3);
  const start = pointAlong(line, line.at[whole.from]), end = pointAlong(line, line.at[whole.to]);
  const run = Math.atan2(end.y - start.y, end.x - start.x);
  assert.ok(Math.abs(run - a) < 0.08, `the line runs along the ellipse (${(run * 180 / Math.PI).toFixed(1)}° against 30°)`);
  assert.ok(end.x > start.x, 'it reads from left to right');
  assert.ok(whole.length > long, `it is long enough to spread a name along (${whole.length.toFixed(1)} light-years)`);
  for (let k = whole.from; k <= whole.to; k++) assert.ok(line.room[k] >= whole.room - 1e-6, 'every point of the stretch keeps its room');
  assert.ok(nameSpan(line, 0.8).length < whole.length, 'asking for more room gives a shorter stretch');
  const mid = pointAlong(line, (line.at[whole.from] + line.at[whole.to]) / 2);
  assert.ok(Math.hypot(mid.x, mid.y) < 1.5, 'the middle of the name is the middle of the territory');
  assert.ok(Math.abs(mid.angle - a) < 0.1);
  // With "follow the shape" off, the same territory gets a level line.
  const level = nameLine(slanted, h, false)!;
  const ls = nameSpan(level, 0.3);
  assert.ok(Math.abs(level.pts[2 * ls.to + 1] - level.pts[2 * ls.from + 1]) < 1e-9, 'level');
  assert.ok(ls.length < whole.length, 'and a shorter one');
  // A round territory: level, whatever the setting.
  const round = shape(h, 12, (x, y) => 8 - Math.hypot(x, y));
  const rl = nameLine(round, h, true)!;
  assert.ok(rl.elongation < 1.1);
  const rs = nameSpan(rl, 0.3);
  assert.ok(Math.abs(rl.pts[2 * rs.to + 1] - rl.pts[2 * rs.from + 1]) < 0.05 && rs.length > 9);
  // A territory standing on end is read upwards, not upside down.
  const upright = shape(h, 20, (x, y) => short * (1 - Math.hypot(x / short, y / long)));
  const ul = nameLine(upright, h, true)!, us = nameSpan(ul, 0.3);
  assert.ok(ul.pts[2 * us.to + 1] - ul.pts[2 * us.from + 1] > long, 'it runs up the map');
  // A banana: the line bends with it and stays inside.
  const bent = shape(h, 22, (x, y) => 3.5 - Math.abs(y - 0.02 * x * x + 4) - Math.max(0, Math.abs(x) - 15) * 2);
  const bl = nameLine(bent, h, true)!, bs = nameSpan(bl, 0.35);
  const y0 = bl.pts[2 * bs.from + 1], y1 = bl.pts[2 * bs.to + 1], ym = pointAlong(bl, (bl.at[bs.from] + bl.at[bs.to]) / 2).y;
  assert.ok(ym < Math.min(y0, y1) - 0.8, `the middle of the line dips with the territory (${ym.toFixed(1)} against ${y0.toFixed(1)} and ${y1.toFixed(1)})`);
  assert.ok(bs.length > 16);
  // Nothing to write on: no line.
  assert.equal(nameLine({ win: { i0: 0, j0: 0, nx: 2, ny: 2 }, field: new Float32Array(4), depth: 0, anchor: null }, h, true), null);
  // The same territory always gets the same line.
  assert.deepEqual(Array.from(nameLine(slanted, h, true)!.pts), Array.from(line.pts));
});
