// Names in letters of their own (D7008): cities, people, areas, lines, points.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boxesAlong, cityName, FEATURE_NAME, labelOf, lettersIn, ownName, personName, saidBy } from '../src/render-engine/own-name.ts';
import { DEFAULT_CITY_STYLE, labelFont } from '../src/render-engine/label-style.ts';
import { featureStyle } from '../src/render-engine/feature-style.ts';
import { withGroupLooks } from '../src/domain/group-looks.ts';

test('a name nothing is set for is written as ever; text and hiding are not letters', () => {
  assert.equal(ownName(FEATURE_NAME), null);
  assert.equal(ownName(FEATURE_NAME, null, {}), null);
  assert.equal(ownName(personName(), { hidden: true, text: 'The Khan' }), null);
  assert.equal(saidBy('Temujin', { text: ' The Khan ' }), 'The Khan');
  assert.equal(saidBy('Temujin', { text: '  ' }), 'Temujin');
});

test('what is not set comes from the letters of its kind, its outline as wide as today until set', () => {
  const area = ownName(FEATURE_NAME, { color: '#2a6fb0' })!;
  assert.equal(area.style.italic, true);
  assert.equal(area.edge, 3.5);
  assert.match(labelFont(area.style, 15), /^italic 600 15\.0px "Georgia", "Times New Roman", serif/);
  assert.equal(ownName(FEATURE_NAME, { haloWidth: 0 })!.edge, null);
  const city = ownName(cityName(DEFAULT_CITY_STYLE, 700, '#ff0000'), { sizeScale: 2 })!;
  assert.deepEqual([city.style.color, city.style.weight, city.style.sizeScale, city.edge], ['#ff0000', 700, 2, 3]);
  assert.equal(ownName(personName(0.5), { italic: true })!.edge, 2);
});

test('its own settings win over all of its kind, one by one; no effects of its own takes theirs away', () => {
  const all = { color: '#111111', sizeScale: 2, effects: [{ id: 'g' }] as never };
  const m = lettersIn(all, { color: '#222222', effects: [] })!;
  assert.deepEqual([m.color, m.sizeScale, m.effects], ['#222222', 2, []]);
  assert.equal(ownName(personName(), all, { effects: [] })!.style.effects, undefined);
});

test('a feature reads its layer\'s letters under its own, but never what the layer\'s would say', () => {
  const st = featureStyle('area', JSON.stringify({ label: { color: '#0000ff', letterSpacing: 0.2, text: 'No' } }), JSON.stringify({ label: { color: '#00ff00', text: 'Yes' } }));
  assert.deepEqual(st.label, { color: '#00ff00', letterSpacing: 0.2, text: 'Yes' });
  assert.equal(featureStyle('area', '{"width":3}', '{}').label, undefined);
  assert.equal(labelOf('{"label":[1]}'), null);
  assert.equal(labelOf('broken "label"'), null);
});

test('a group\'s lettering is its countries\', not its cities\' and people\'s', () => {
  const g = { id: 'g', name: 'G', color: '#000000', style: JSON.stringify({ label: { color: '#ff0000' } }) } as never;
  const row = (type_id: string) => ({ color: '#fff', style: '{}', group_id: 'g', type_id });
  assert.equal(labelOf(withGroupLooks(row('polity'), g).style)?.color, '#ff0000');
  for (const t of ['settlement', 'character']) assert.equal(labelOf(withGroupLooks(row(t), g).style), null);
});

test('a slanting name takes only its own room', () => {
  assert.deepEqual(boxesAlong(0, 0, 100, 10, 0), [[-50, -5, 50, 5]]);
  const b = boxesAlong(0, 0, 100, 10, 45);
  assert.ok(b.length >= 10);
  // (The corner of the box round the whole is free.)
  assert.ok(!b.some((q) => q[0] < 30 && q[2] > 25 && q[1] < -25 && q[3] > -30));
});
