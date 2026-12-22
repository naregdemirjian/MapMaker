// (D6011) The template "Antique chart": it resolves to its own drawings, through the templates' table; Old Chart
// keeps its id and its values; every setting the template brought is whole and shown only with its drawing; the
// chart's ruler, its star signs and its folds are plain arithmetic, proved here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, fieldInUse, fieldOffered, type LookValue } from '../src/star-look/fields.ts';
import { THEMES, THEME_BY_ID, themeProblem } from '../src/star-look/themes.ts';
import { resolveLook, withTheme, withValues, galleryGroups, themeList, EMPTY_LOOK } from '../src/star-look/look.ts';
import { frameRoomOf, hasFrame, FRAME_ROOMS } from '../src/star-look/frame-room.ts';
import { lot, lumps, billows, rulerStep, chartTicks, rulerNumber, starOutline, pointsOf, foldsOf } from '../src/star-look/chart-marks.ts';
import { frameOf, frameRoom, framed, starsOf, starsKeyed, territoryOf, dateHand } from '../src/render-engine/star-templates.ts';
import { drawOverlays, type OverlayDraw, type DateHand } from '../src/presentation/sequence.ts';

const NEW_KEYS = [
  'parchment.shade', 'parchment.mottle', 'parchment.mottleSize', 'parchment.edge', 'parchment.edgeWidth', 'parchment.stains', 'parchment.folds', 'parchment.foldsIn', 'parchment.seed',
  'engraved.sharp', 'engraved.ring', 'engraved.eye', 'engraved.dots',
  'wash.uneven', 'wash.pool', 'wash.inkLine', 'wash.ink', 'wash.second', 'wash.secondGap',
  'names.capitalUpright', 'regions.style', 'regions.stipple',
  'chart.ticks', 'chart.numbers', 'chart.zebra', 'chart.title', 'chart.scale', 'chart.double', 'chart.rose', 'chart.rosePos', 'chart.roseSize', 'chart.rhumbs', 'chart.rhumbCount',
];
const lookOf = (theme: string, values: Record<string, LookValue> = {}) => resolveLook(withValues(withTheme(EMPTY_LOOK, theme), { level: 'map' }, values));

test('the Antique chart chooses its own drawings; Old Chart stays as it was', () => {
  const t = THEME_BY_ID.get('antique-chart')!;
  assert.ok(t && t.builtin);
  assert.equal(t.name, 'Antique chart');
  assert.equal(t.family, 'template');
  assert.equal(themeProblem(t), '');
  const look = lookOf('antique-chart');
  assert.deepEqual(['space', 'stars', 'territory', 'frame'].map((p) => look.kind(p as 'space')), ['parchment', 'engraved', 'wash', 'chart']);
  assert.equal(look.str('regions.style'), 'engraved');
  // In the gallery: among the templates, straight after the Atlas (how many templates there are is not pinned).
  const ids = galleryGroups(themeList())[0].themes.map((x) => x.id);
  assert.equal(ids.indexOf('antique-chart'), ids.indexOf('atlas-plate') + 1);
  const old = THEME_BY_ID.get('old-chart')!;
  assert.equal(old.name, 'Old Chart');
  assert.equal(old.family, 'classic');
  assert.deepEqual(['space', 'stars', 'territory', 'frame'].map((p) => lookOf('old-chart').kind(p as 'space')).filter((k) => ['parchment', 'engraved', 'wash', 'chart'].includes(k)), []);
  // One ink on a light sheet; no glow; names under the stars' names.
  assert.equal(t.values['territory.glow'], 0);
  assert.equal(t.values['territory.nameUnder'], true);
  assert.equal(t.values['background.colour'], t.values['names.halo']);
});

test('the templates\' table gives each look its drawings, and a classic look none', () => {
  const chart = lookOf('antique-chart'), atlas = lookOf('atlas-plate');
  assert.ok(frameOf(chart) && frameOf(atlas) && frameOf(chart) !== frameOf(atlas));
  assert.ok(framed(chart) && framed(atlas));
  assert.ok(frameOf(chart)!.under, 'the chart draws its long lines under the map');
  assert.ok(starsOf(chart) && starsOf(atlas) && starsOf(chart) !== starsOf(atlas));
  assert.ok(starsKeyed(chart));
  assert.ok(territoryOf(chart) && territoryOf(atlas) && territoryOf(chart) !== territoryOf(atlas));
  assert.equal(frameRoom(chart), Number(chart.num('frame.margin')) + Number(chart.num('frame.band')));
  for (const t of THEMES.filter((x) => x.family === 'classic' || x.id === 'deep-space')) {
    const l = lookOf(t.id);
    assert.equal(frameOf(l), null, t.id);
    assert.equal(framed(l), false, t.id);
    assert.equal(frameRoom(l), 0, t.id);
    assert.equal(starsOf(l), null, t.id);
    assert.equal(territoryOf(l), null, t.id);
    assert.equal(t.values['names.capitalUpright'], false, t.id);
    assert.notEqual(t.values['regions.style'], 'engraved', t.id);
  }
  // Mixing: one drawing of the chart on a classic look, a classic drawing on the chart.
  assert.ok(territoryOf(lookOf('deep-field', { 'territory.kind': 'wash' })));
  assert.equal(starsOf(lookOf('antique-chart', { 'stars.kind': 'dots' })), null);
  assert.equal(frameOf(lookOf('antique-chart', { 'frame.kind': 'none' })), null);
});

test('a frame\'s room is asked one way everywhere', () => {
  const v: Record<string, unknown> = { 'frame.kind': 'chart', 'frame.margin': 13, 'frame.band': 19 };
  assert.equal(frameRoomOf((k) => v[k]), 32);
  assert.equal(hasFrame((k) => v[k]), true);
  assert.equal(frameRoomOf((k) => ({ ...v, 'frame.kind': 'none' } as Record<string, unknown>)[k]), 0);
  assert.equal(hasFrame(() => 'toString'), false, 'only a frame of the table');
  assert.equal(frameRoomOf(() => undefined), 0);
  for (const kind of Object.keys(FRAME_ROOMS)) assert.ok(FIELD.get('frame.kind')!.options!.some((o) => o[0] === kind), `${kind} can be chosen`);
});

test('every setting the Antique chart brought is whole, and shown only with its drawing', () => {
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
  for (const key of ['parchment.mottle', 'parchment.folds', 'engraved.sharp', 'wash.uneven', 'wash.ink', 'chart.ticks', 'chart.rose', 'frame.band', 'paper.tooth', 'territory.band', 'signs.capitalSize']) {
    assert.equal(shown('antique-chart', key), true, `${key} shows in the Antique chart`);
    assert.equal(shown('old-chart', key), false, `${key} does not show in Old Chart`);
    assert.equal(shown('deep-space', key), false, `${key} does not show in Deep space`);
  }
  for (const key of ['parchment.mottle', 'engraved.sharp', 'wash.uneven', 'chart.ticks']) assert.equal(shown('atlas-plate', key), false, `${key} does not show in the Atlas`);
  for (const [key, value] of [['space.kind', 'parchment'], ['stars.kind', 'engraved'], ['territory.kind', 'wash'], ['frame.kind', 'chart'], ['regions.style', 'engraved']]) assert.ok(FIELD.get(key)!.options!.some((o) => o[0] === value), `${key} offers ${value}`);
});

test('the chart\'s ruler counts light-years from the map\'s middle, both ways, and stops at the map\'s rim', () => {
  assert.deepEqual(rulerStep(8, 60), { major: 10, minor: 2 });
  assert.deepEqual(rulerStep(40, 60), { major: 2, minor: 0.5 });
  assert.deepEqual(rulerStep(1e-9, 60), { major: 5000, minor: 1000 });
  const r = chartTicks(500, 8, 0, 1000, 60);
  assert.equal(r.ticks.find((t) => t.n === 0)!.at, 500);
  assert.deepEqual(r.ticks.filter((t) => t.major).map((t) => t.ly), [60, 50, 40, 30, 20, 10, 0, 10, 20, 30, 40, 50, 60]);
  assert.ok(r.ticks.every((t) => t.at >= 0 && t.at <= 1000 && t.ly >= 0));
  // Slid by 16 pixels: every tick moves with the map.
  const moved = chartTicks(516, 8, 0, 1000, 60).ticks;
  assert.equal(moved.find((t) => t.n === 0)!.at, 516);
  // The ruler ends where the map does.
  const rim = chartTicks(500, 8, 0, 1000, 60, 50).ticks;
  assert.equal(Math.max(...rim.map((t) => t.ly)), 50);
  assert.deepEqual(chartTicks(0, 0, 0, 100, 60).ticks, []);
  assert.deepEqual([10, 0.5, 2.50001].map(rulerNumber), ['10', '0.5', '2.5']);
});

test('the engraved signs: four, six and eight points by standing; the sheet\'s folds; noise without chance', () => {
  assert.deepEqual([0, 1, 2].map(pointsOf), [4, 6, 8]);
  const o = starOutline(8, 10, 0.4, 0.6);
  assert.equal(o.length, 16);
  assert.ok(Math.abs(o[0][0]) < 1e-9 && Math.abs(o[0][1] + 10) < 1e-9, 'the first point stands up');
  assert.ok(Math.abs(Math.hypot(...o[1]) - 4) < 1e-9 && Math.abs(Math.hypot(...o[2]) - 6) < 1e-9, 'every second point is the shorter one');
  assert.deepEqual(foldsOf('4x2'), { across: [0.25, 0.5, 0.75], down: [0.5] });
  assert.deepEqual(foldsOf('nonsense'), { across: [0.5], down: [] });
  for (const [x, y] of [[0, 0], [3.7, -12.2], [1e4, 77.5]]) {
    for (const v of [lot(Math.floor(x), Math.floor(y), 7), lumps(x, y, 7), billows(x, y, 7)]) assert.ok(v >= 0 && v <= 1);
    assert.equal(lumps(x, y, 7), lumps(x, y, 7));
    assert.equal(billows(x, y, 7), billows(x, y, 7));
  }
  assert.notEqual(billows(3.7, -12.2, 7), billows(3.7, -12.2, 8), 'another seed, another sheet');
});

test('a shot\'s date is written in the look\'s own hand where its frame is a template\'s, and on the shot\'s plate everywhere else', () => {
  // Every frame of the table gives a hand; a look without one gives none.
  for (const id of ['antique-chart', 'atlas-plate']) {
    const hand = dateHand(lookOf(id))!;
    assert.ok(hand, id);
    assert.match(hand.font(40), /^700 40\.0px /);
    assert.equal(hand.colour, lookOf(id).str('legend.titleColour'));
  }
  for (const t of THEMES.filter((x) => x.family === 'classic' || x.id === 'deep-space')) assert.equal(dateHand(lookOf(t.id)), null, t.id);
  assert.equal(dateHand(lookOf('antique-chart', { 'frame.kind': 'none' })), null);
  // The drawing: with a hand, the hand's panel and ink and no plate; without, the plate as it was.
  const drawn = (keep: { inset: number; panels: Array<[number, number, number, number]>; hand?: DateHand | null } | null, style?: string) => {
    const log: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (o, k: string) => (k in o ? o[k] : k === 'measureText' ? (t: string) => ({ width: t.length * 10 }) : (...a: unknown[]) => { log.push(k === 'fillText' ? `fillText:${String(o.fillStyle)}:${String(o.font)}` : k); return a; }),
      set: (o, k: string, v) => { o[k] = v; return true; },
    }) as unknown as CanvasRenderingContext2D;
    const overlay = { id: 'date', kind: 'date', text: '{date}', x: 0.05, y: 0.9, size: 44, color: '#f4efe6', background: 'rgba(8,14,22,0.55)', align: 'left', ...(style ? { style } : {}) } as unknown as OverlayDraw['overlay'];
    const rects = drawOverlays(ctx, 1920, 1080, [{ overlay, text: '1 January 2400', alpha: 1 }], 1, 'sans', undefined, keep);
    return { log, rects };
  };
  let panels = 0;
  const hand: DateHand = { font: (size) => `700 ${size}px serif`, colour: '#2b1d12', panel: () => { panels++; } };
  const own = drawn({ inset: 30, panels: [], hand });
  assert.equal(panels, 1, 'the look\'s panel is drawn');
  assert.ok(!own.log.includes('roundRect'), 'the shot\'s plate is not');
  assert.ok(own.log.some((l) => l.startsWith('fillText:#2b1d12:700 44px serif')), 'in the look\'s ink and typeface');
  assert.equal(own.rects.length, 1);
  const plain = drawn(null), framedOnly = drawn({ inset: 30, panels: [] });
  for (const d of [plain, framedOnly]) {
    assert.ok(d.log.includes('roundRect'), 'the plate as before');
    assert.ok(d.log.some((l) => l.startsWith('fillText:#f4efe6:600 44px sans')));
  }
  assert.equal(panels, 1);
  assert.deepEqual([own.rects[0].w, own.rects[0].h], [plain.rects[0].w, plain.rects[0].h], 'the same room either way');
});
