// (D6015) The template "Command table": it resolves to its own drawings, through the templates' table; the classic
// Command Display and Holo Table keep their ids and their values; every setting the template brought is whole and
// shown only with its drawing; the rings with bearings, the line of a star's data, the header's facts, the
// hatching, the blips and the boxed tag are plain arithmetic, proved here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, fieldInUse, fieldOffered, type LookValue } from '../src/star-look/fields.ts';
import { THEMES, THEME_BY_ID, themeProblem } from '../src/star-look/themes.ts';
import { resolveLook, withTheme, withValues, galleryGroups, themeList, EMPTY_LOOK } from '../src/star-look/look.ts';
import { frameRoomOf, hasFrame } from '../src/star-look/frame-room.ts';
import { bearingText, bearingOnMap, bearingOf, bearingTicks, ringPlan, ringText } from '../src/star-look/bearings.ts';
import { dataShown, classText, brightnessText, heightLine, starDataLine, holderTinted, legLengthText } from '../src/star-look/star-data.ts';
import { screenGlow, mapFacts, hatchAngles, hatchPeriod, blipRadius, bracketOf, tagBox, BLIP, hueTurn, displayInk } from '../src/star-look/display-marks.ts';
import { frameOf, frameRoom, framed, starsOf, starsKeyed, territoryOf, dateHand } from '../src/render-engine/star-templates.ts';
import { headerFacts, blipRows, blipReach, blipSize } from '../src/render-engine/star-command.ts';
import type { Furniture } from '../src/render-engine/star-routes.ts';

const NEW_KEYS = [
  'screen.colour', 'screen.lit', 'screen.lines', 'screen.lineGap', 'screen.glow', 'screen.hue',
  'bearings.strong', 'bearings.tick', 'bearings.long', 'bearings.figures', 'bearings.side', 'bearings.size', 'bearings.tickLength', 'bearings.upper',
  'blips.held', 'blips.free', 'blips.lift', 'blips.brackets',
  'names.holderTint', 'names.data', 'names.dataClass', 'names.dataMag', 'names.dataHeight', 'names.dataSize', 'names.dataOpacity',
  'hatch.angle', 'hatch.line', 'hatch.otherGap', 'territory.nameTag', 'territory.tagPanel',
  'lanes.upper', 'places.upper', 'regions.nameUpper',
  'display.corner', 'display.border', 'display.header', 'display.facts', 'display.date', 'display.scale', 'display.ticks',
];
const OWN = ['screen', 'blips', 'hatch', 'display'];
const lookOf = (theme: string, values: Record<string, LookValue> = {}) => resolveLook(withValues(withTheme(EMPTY_LOOK, theme), { level: 'map' }, values));
const kinds = (theme: string): string[] => ['space', 'stars', 'territory', 'frame'].map((p) => lookOf(theme).kind(p as 'space'));

test('the Command table chooses its own drawings; Command Display and Holo Table stay as they were', () => {
  const t = THEME_BY_ID.get('command-table')!;
  assert.ok(t && t.builtin);
  assert.equal(t.name, 'Command table');
  assert.equal(t.family, 'template');
  assert.equal(themeProblem(t), '');
  const look = lookOf('command-table');
  assert.deepEqual(kinds('command-table'), OWN);
  assert.equal(look.kind('routes'), 'display');
  assert.equal(look.str('grid.kind'), 'bearings');
  assert.equal(look.str('regions.style'), 'display');
  // In the gallery: among the templates, straight after the Antique chart (how many templates there are is not pinned).
  const ids = galleryGroups(themeList())[0].themes.map((x) => x.id);
  assert.equal(ids.indexOf('command-table'), ids.indexOf('antique-chart') + 1);
  for (const [id, name] of [['command', 'Command Display'], ['holo-table', 'Holo Table']]) {
    const old = THEME_BY_ID.get(id)!;
    assert.equal(old.name, name);
    assert.equal(old.family, 'classic');
    assert.deepEqual(kinds(id).filter((k) => OWN.includes(k)), [], id);
    assert.notEqual(lookOf(id).kind('routes'), 'display');
    assert.notEqual(lookOf(id).str('grid.kind'), 'bearings');
  }
  // A display: names in capitals of the plain fixed-width face, powers' names as tags, no glow of the classic kind.
  assert.equal(t.values['names.font'], 'mono');
  assert.equal(t.values['names.upper'], true);
  assert.equal(t.values['territory.nameTag'], true);
  assert.equal(t.values['territory.glow'], 0);
});

test('the templates\' table gives the Command table its drawings, and no other look any of them', () => {
  const table = lookOf('command-table');
  assert.ok(frameOf(table) && framed(table));
  assert.equal(frameOf(table)!.under, undefined, 'its rings are the grid\'s, not the frame\'s');
  assert.ok(frameOf(table)!.furniture?.title && frameOf(table)!.furniture?.box && frameOf(table)!.furniture?.scale);
  assert.ok(starsOf(table) && starsKeyed(table));
  const own = territoryOf(table)!;
  assert.ok(own && own.pattern && own.stripes && own.core && own.bloom);
  assert.equal(frameRoom(table), table.num('frame.margin'));
  assert.equal(frameRoomOf((k) => ({ 'frame.kind': 'display', 'frame.margin': 14 } as Record<string, unknown>)[k]), 14);
  assert.equal(hasFrame((k) => ({ 'frame.kind': 'display' } as Record<string, unknown>)[k]), true);
  for (const t of THEMES.filter((x) => x.id !== 'command-table')) {
    const l = lookOf(t.id);
    for (const drawing of [frameOf(l), starsOf(l), territoryOf(l)]) for (const mine of [frameOf(table), starsOf(table), territoryOf(table)]) assert.notEqual(drawing, mine, t.id);
    assert.equal(screenGlow((k) => l.get(k)), 0, `${t.id} has no screen's glow`);
    assert.equal(t.values['territory.nameTag'], false, t.id);
    // (D6019) The Survey chart writes a line of data too, in its own hand.
    if (t.values['stars.kind'] !== 'survey') assert.equal(t.values['names.data'], 'none', t.id);
    assert.equal(t.values['names.holderTint'], 0, t.id);
    assert.equal(t.values['screen.hue'], 0, t.id);
    assert.notEqual(t.values['regions.style'], 'display', t.id);
    for (const key of ['lanes.upper', 'places.upper', 'regions.nameUpper', 'bearings.upper']) assert.equal(t.values[key], false, `${t.id} ${key}`);
  }
  // Mixing: one drawing of the table on a classic look, a classic drawing on the table.
  assert.ok(territoryOf(lookOf('deep-field', { 'territory.kind': 'hatch' })));
  assert.ok(starsOf(lookOf('atlas', { 'stars.kind': 'blips' })));
  assert.equal(starsOf(lookOf('command-table', { 'stars.kind': 'dots' })), null);
  assert.equal(frameOf(lookOf('command-table', { 'frame.kind': 'none' })), null);
  // The screen's glow belongs to the screen: another ground, or strength 0, and every stroke is crisp.
  assert.ok(screenGlow((k) => table.get(k)) > 0);
  assert.equal(screenGlow((k) => lookOf('command-table', { 'screen.glow': 0 }).get(k)), 0);
  assert.equal(screenGlow((k) => lookOf('command-table', { 'space.kind': 'plain' }).get(k)), 0);
});

test('every setting the Command table brought is whole, and shown only with its drawing', () => {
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
  for (const key of ['screen.colour', 'screen.lit', 'screen.lines', 'screen.glow', 'bearings.strong', 'bearings.tick', 'bearings.figures', 'blips.held', 'blips.brackets', 'hatch.angle', 'hatch.line', 'hatch.otherGap', 'territory.tagPanel', 'display.corner', 'display.header', 'display.facts', 'display.scale', 'territory.band', 'signs.capitalSize', 'frame.margin']) {
    assert.equal(shown('command-table', key), true, `${key} shows in the Command table`);
    assert.equal(shown('command', key), false, `${key} does not show in Command Display`);
    assert.equal(shown('deep-space', key), false, `${key} does not show in Deep space`);
  }
  for (const key of ['territory.core', 'grid.spokes']) assert.equal(shown('command-table', key), true, `${key} shows in the Command table`);
  for (const key of ['screen.lit', 'bearings.tick', 'blips.held', 'hatch.angle', 'display.corner']) for (const other of ['atlas-plate', 'antique-chart']) assert.equal(shown(other, key), false, `${key} does not show in ${other}`);
  for (const [key, value] of [['space.kind', 'screen'], ['stars.kind', 'blips'], ['territory.kind', 'hatch'], ['routes.kind', 'display'], ['frame.kind', 'display'], ['regions.style', 'display'], ['grid.kind', 'bearings']]) assert.ok(FIELD.get(key)!.options!.some((o) => o[0] === value), `${key} offers ${value}`);
  // The two parts another template will use are not tied to this one: they are offered in any look.
  for (const key of ['names.data', 'names.dataClass', 'names.dataSize']) assert.equal(FIELD.get(key)!.when?.[0].startsWith('names.') ?? true, true, key);
  assert.equal(FIELD.get('bearings.tick')!.when![0], 'grid.kind');
  assert.ok(lookOf('atlas-plate', { 'grid.kind': 'bearings', 'names.data': 'all' }).str('names.data') === 'all');
});

test('bearings: three digits, clockwise from where the map\'s compass points', () => {
  assert.deepEqual([0, 5, 30, 359.6, 360, -90, 725].map(bearingText), ['000', '005', '030', '000', '000', '270', '005']);
  const near = (a: [number, number], b: [number, number]) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9, `${a} is ${b}`);
  near(bearingOnMap(0), [0, 1]);
  near(bearingOnMap(90), [1, 0]);
  near(bearingOnMap(180), [0, -1]);
  near(bearingOnMap(270), [-1, 0]);
  // With the compass pointing right on the map, 000 points right and 090 down.
  near(bearingOnMap(0, [1, 0]), [1, 0]);
  near(bearingOnMap(90, [1, 0]), [0, -1]);
  near(bearingOnMap(0, [3, 4]), [0.6, 0.8]);
  for (const zero of [[0, 1], [1, 0], [-2, 5]] as Array<[number, number]>) for (const d of [0, 30, 125, 270, 359]) {
    const [x, y] = bearingOnMap(d, zero);
    assert.ok(Math.abs(bearingOf(x * 7, y * 7, zero) - d) < 1e-6 || Math.abs(bearingOf(x * 7, y * 7, zero) - d - 360) < 1e-6 || Math.abs(bearingOf(x * 7, y * 7, zero) - d + 360) < 1e-6, `${d} from ${zero}`);
  }
});

test('the rim\'s ticks: every 5 degrees, longer every 10, a figure every 30', () => {
  const t = bearingTicks(5, 10, 30);
  assert.equal(t.length, 72);
  assert.equal(t.filter((x) => x.long).length, 36);
  assert.deepEqual(t.filter((x) => x.figure).map((x) => bearingText(x.deg)), ['000', '030', '060', '090', '120', '150', '180', '210', '240', '270', '300', '330']);
  assert.ok(t.filter((x) => x.figure).every((x) => x.long));
  // No figures; and a figure always has a tick, whatever the fine step.
  assert.equal(bearingTicks(5, 10, 0).filter((x) => x.figure).length, 0);
  const odd = bearingTicks(10, 0, 45);
  assert.deepEqual(odd.filter((x) => x.figure).map((x) => x.deg), [0, 45, 90, 135, 180, 225, 270, 315]);
  assert.equal(new Set(odd.map((x) => x.deg)).size, odd.length);
  // A step that does not divide the circle is brought to one that does.
  assert.ok(bearingTicks(7, 10, 30).length === 60 || bearingTicks(7, 10, 30).length === 72);
  assert.ok(bearingTicks(0, 0, 0).length === 360);
});

test('the rings: every tenth light-year stronger; thinned where they would crowd; the rim itself is not among them', () => {
  // 50 light-years at 8 design pixels a light-year: strong rings every 10, finer rings every 5 (40 px apart).
  const a = ringPlan(50, 8, 10);
  assert.equal(a.strong, 10);
  assert.equal(a.fine, 5);
  assert.deepEqual(a.rings.filter((r) => r.strong).map((r) => r.ly), [10, 20, 30, 40]);
  assert.deepEqual(a.rings.map((r) => r.ly), [5, 10, 15, 20, 25, 30, 35, 40, 45]);
  // Closer in, a ring every light-year; every tenth still the strong one.
  const b = ringPlan(50, 30, 10);
  assert.equal(b.fine, 1);
  assert.equal(b.rings.filter((r) => r.strong).length, 4);
  // Far out the strong rings thin to every 20th, 50th…, and no finer rings crowd in between.
  const c = ringPlan(2000, 0.5, 10);
  assert.ok(c.strong * 0.5 >= 64 && c.strong % 10 === 0);
  assert.ok(c.fine * 0.5 >= 26 || c.fine === c.strong);
  assert.ok(c.rings.every((r) => r.ly < 2000));
  // A step of the map's own (the grid's step), where it divides the strong one.
  assert.equal(ringPlan(50, 8, 10, 2).fine, 2);
  assert.equal(ringPlan(50, 8, 10, 3).fine, 10, 'a step that would leave strong rings out is not used');
  assert.deepEqual(ringPlan(0, 8, 10).rings, []);
  assert.deepEqual(ringPlan(50, 0, 10).rings.filter((r) => !r.strong), []);
  assert.deepEqual([ringText(20), ringText(2.5, true), ringText(10.04, true)], ['20 ly', '2.5 LY', '10 LY']);
});

test('the line of a star\'s data: its class, its brightness, its height; nothing the star does not have', () => {
  const sun = { cls: 'G', spectrum: 'G2V', absMag: 4.83, height: 0, rank: 2, numbered: false };
  assert.equal(starDataLine(sun, { cls: true, brightness: true, height: true }), 'G2V · MAG 4.8 · 0 LY');
  assert.equal(starDataLine({ ...sun, height: 12.34 }, { cls: true, brightness: false, height: true }), 'G2V · ↑12.3 LY');
  assert.equal(starDataLine({ ...sun, spectrum: '', height: -3.21 }, { cls: true, brightness: true, height: true }), 'G · MAG 4.8 · ↓3.2 LY');
  assert.equal(starDataLine({ cls: '?', spectrum: '', absMag: NaN, height: NaN }, { cls: true, brightness: true, height: true }), '');
  assert.equal(starDataLine(sun, { cls: false, brightness: false, height: false }), '');
  assert.equal(classText({ cls: 'M', spectrum: ' M4.5Ve+sdB-long ' }), 'M4.5Ve+sd');
  assert.deepEqual([brightnessText(-1.46), brightnessText(0.02), brightnessText(15)], ['MAG −1.5', 'MAG 0.0', 'MAG 15.0']);
  assert.deepEqual([heightLine(0.01), heightLine(-0.5)], ['0 LY', '↓0.5 LY']);
  // Which stars get it.
  const plain = { rank: 0, numbered: true }, named = { rank: 0, numbered: false }, major = { rank: 1, numbered: false }, capital = { rank: 2, numbered: false };
  assert.deepEqual(['none', 'capitals', 'ranked', 'named', 'all', 'nonsense'].map((w) => [plain, named, major, capital].map((s) => dataShown(w, s))), [
    [false, false, false, false], [false, false, false, true], [false, false, true, true], [false, true, true, true], [true, true, true, true], [false, false, false, false],
  ]);
});

test('the header writes the map\'s own facts and nothing else', () => {
  assert.deepEqual(mapFacts({ radiusLy: 50, powers: 3, stars: 120, date: '4 March 2310' }), ['RADIUS 50 LY', '3 POWERS', '120 STARS', '4 MARCH 2310']);
  assert.deepEqual(mapFacts({ radiusLy: 12.5, powers: 1, stars: 1 }), ['RADIUS 12.5 LY', '1 POWER', '1 STAR']);
  assert.deepEqual(mapFacts({ radiusLy: 50, powers: 0 }), ['RADIUS 50 LY'], 'no powers: not written, and no star count where it is not known');
  assert.deepEqual(mapFacts({}), []);
  const look = lookOf('command-table');
  const f = (more: Partial<Furniture>): Furniture => ({ title: 'T', subtitle: '', powers: [], routes: [], places: [], regions: [], types: [], t: { day: 0 } as Furniture['t'], look, ...more } as unknown as Furniture);
  assert.deepEqual(headerFacts(f({ radiusLy: 50 }), look), ['RADIUS 50 LY']);
  assert.deepEqual(headerFacts(f({ radiusLy: 50, powers: [{}, {}] as Furniture['powers'], starCount: 7 }), look), ['RADIUS 50 LY', '2 POWERS', '7 STARS']);
  // The date is written only where the map has dates, and not twice where the date stamp already shows it.
  assert.equal(headerFacts(f({ radiusLy: 50, dated: true }), look).length, 2);
  assert.equal(headerFacts(f({ radiusLy: 50, dated: true }), lookOf('command-table', { 'legend.date': true })).length, 1);
  assert.equal(headerFacts(f({ radiusLy: 50, dated: true }), lookOf('command-table', { 'display.date': false })).length, 1);
  assert.equal(headerFacts(f({ radiusLy: 50, dated: false }), look).length, 1);
  // A shot that writes its date large says so: the header leaves its date out, and nothing else.
  assert.deepEqual(headerFacts(f({ radiusLy: 50, dated: true, dateShown: true, starCount: 7 }), look), ['RADIUS 50 LY', '7 STARS']);
});

test('hatching, blips and tags are plain arithmetic', () => {
  assert.deepEqual([45, -45, 0, 90, 17].map((a) => hatchAngles(a)), [{ own: 45, other: -45 }, { own: -45, other: 45 }, { own: 0, other: 90 }, { own: 90, other: 0 }, { own: 45, other: -45 }]);
  assert.deepEqual([hatchPeriod(7, 1), hatchPeriod(7, 1.5), hatchPeriod(1, 1), hatchPeriod(6.4, 2)], [7, 11, 3, 13]);
  // A capital is larger than a major star, a major star larger than any ordinary one; contrast 0 makes ordinary stars one size.
  assert.ok(blipRadius(2, 0, 1, 1, 1) > blipRadius(1, 0, 1, 1, 1) && blipRadius(1, 0, 1, 1, 1) > blipRadius(0, 2, 1, 1, 1));
  assert.deepEqual([0, 1, 2].map((s) => blipRadius(0, s as 0, 1, 1, 1)), [BLIP.faint, BLIP.middle, BLIP.bright]);
  assert.deepEqual([0, 1, 2].map((s) => blipRadius(0, s as 0, 0, 1, 1)), [BLIP.middle, BLIP.middle, BLIP.middle]);
  assert.equal(blipRadius(2, 0, 1, 2, 1), BLIP.capital * 2);
  const b = bracketOf(4);
  assert.ok(b.reach > 4 * 1.22 && b.arm < b.reach);
  // A name stands clear of the brackets where a star has them, of the sign alone where it has none.
  const look = lookOf('command-table'), sl = look.star('none', 0, []);
  assert.ok(blipReach(look, sl, { absMag: 5, rank: 2 }, 0) > blipSize(look, sl, { absMag: 5, rank: 2 }, 0));
  assert.equal(blipReach(look, sl, { absMag: 5, rank: 0 }, 0), blipSize(look, sl, { absMag: 5, rank: 0 }, 0));
  assert.equal(blipReach(lookOf('command-table', { 'blips.brackets': 'none' }), sl, { absMag: 5, rank: 2 }, 0), blipSize(look, sl, { absMag: 5, rank: 2 }, 0));
  // The key lists held and unclaimed stars apart, and only the standings the map shows.
  assert.deepEqual(blipRows(look, { capital: true, major: true, other: true }, 1).map((r) => r.label), ['Capital', 'Major star', 'Held star', 'Unclaimed star']);
  assert.deepEqual(blipRows(look, { capital: false, major: false, other: true }, 1, false).map((r) => r.label), ['Unclaimed star']);
  const tag = tagBox([0.6, 0.6, 0.6], 10, 0.1);
  assert.equal(tag.text, 18 + 2);
  assert.equal(tag.w, tag.bar + 2 * tag.padX + tag.text);
  assert.ok(tag.h > 10 && tag.bar >= 2);
});

test('a shot\'s date is written in the display\'s own hand: its typeface, its ink, its panel', () => {
  const look = lookOf('command-table'), hand = dateHand(look)!;
  assert.ok(hand);
  assert.match(hand.font(40), /^700 40\.0px /);
  assert.match(hand.font(40), /mono/i);
  assert.equal(hand.colour, look.str('legend.titleColour'));
  // Its panel is the display's: the dark panel, a fine line, the lit corners; nothing of a classic rounded plate.
  const log: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : (...a: unknown[]) => { log.push(k); return a; }), set: (o, k: string, v) => { o[k] = v; return true; } }) as unknown as CanvasRenderingContext2D;
  hand.panel(ctx, 100, 100, 300, 60, 1);
  assert.ok(log.includes('fillRect') && log.includes('strokeRect') && log.includes('stroke'));
  assert.ok(!log.includes('roundRect'));
  assert.equal(dateHand(lookOf('command-table', { 'frame.kind': 'none' })), null);
  assert.equal(dateHand(lookOf('command')), null, 'Command Display keeps the shot\'s own plate');
});

test('one setting recolours the whole display, and a held star\'s name takes a share of its holder\'s colour', () => {
  // A hue turned right round, or not at all, is the colour itself; greys stay grey; lightness is kept.
  assert.equal(hueTurn('#3fe0c5', 0), '#3fe0c5');
  assert.equal(hueTurn('#3fe0c5', 360), '#3fe0c5');
  assert.equal(hueTurn('#808080', 120), '#808080');
  assert.equal(hueTurn('#ff0000', 120), '#00ff00');
  assert.equal(hueTurn('#ff0000', 240), '#0000ff');
  assert.equal(hueTurn('#ff0000', -120), '#0000ff');
  assert.equal(hueTurn('rgba(1,2,3,0.5)', 90), 'rgba(1,2,3,0.5)', 'what is not a plain colour is left alone');
  const light = (c: string) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) + Math.min(...v); };
  for (const d of [35, 90, 200, 310]) assert.ok(Math.abs(light(hueTurn('#3fe0c5', d)) - light('#3fe0c5')) <= 2, `as light at ${d}`);
  // Only a display turns, and only by its own setting.
  const table = lookOf('command-table'), amber = lookOf('command-table', { 'screen.hue': 230 });
  assert.equal(displayInk((k) => table.get(k), '#3fe0c5'), '#3fe0c5');
  assert.notEqual(displayInk((k) => amber.get(k), '#3fe0c5'), '#3fe0c5');
  assert.equal(displayInk((k) => lookOf('command', { 'screen.hue': 230 }).get(k), '#3fe0c5'), '#3fe0c5', 'a look without a screen never turns');
  assert.equal(FIELD.get('screen.hue')!.when![0], 'space.kind');
  // A leg's length: none where it rounds to 0.0 (two stars of one system), in every look.
  assert.equal(legLengthText(5.74), '5.7 ly');
  assert.equal(legLengthText(0.05), '0.1 ly');
  assert.equal(legLengthText(0.04), '');
  assert.equal(legLengthText(0), '');
  assert.equal(legLengthText(NaN), '');
  // The holder's tint: none at 0 or for a star nobody holds; the holder's colour itself at 1.
  assert.equal(holderTinted('#cdf6ef', '#d2603f', 0), '#cdf6ef');
  assert.equal(holderTinted('#cdf6ef', undefined, 0.55), '#cdf6ef');
  assert.equal(holderTinted('#cdf6ef', '#d2603f', 1), '#d2603f');
  const half = holderTinted('#000000', '#ffffff', 0.5);
  assert.ok(half === '#808080' || half === '#7f7f7f');
  assert.equal(FIELD.get('names.holderTint')!.when, undefined, 'any look may use it');
  assert.ok((THEME_BY_ID.get('command-table')!.values['names.holderTint'] as number) > 0);
});
