// (D7002) Effects on everything: seen as first given, worn by cities, people, areas, lines, points and names, copied
// and kept; those of projects kept before drawn as they were.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { bearerOf, colourOf, giveWorn, setWorn, wornBy, wornFrom, wornable, worksOn, type Bearer } from '../src/domain/thing-looks.ts';
import { castsStrong, countryLookOf, effectsAt, effectsFor, EFFECT_KINDS, firstEffect, linesStrong, strongColour } from '../src/render-engine/country-look.ts';
import { featureStyle } from '../src/render-engine/feature-style.ts';
import { resolveCityStyle, resolveLabelStyle } from '../src/render-engine/label-style.ts';
import { growSteps, reachOf } from '../src/render-engine/thing-effects.ts';

test('an effect first given is strong; one kept before is drawn as it was', () => {
  for (const k of EFFECT_KINDS) for (const wearer of ['country', 'city', 'line', 'name'] as const) {
    const e = firstEffect(k, wearer, '#8a6f3c');
    assert.deepEqual(countryLookOf({ effects: [e] })!.effects[0], e, `${k}: kept as given`);
  }
  assert.equal(castsStrong(firstEffect('shadow')) && castsStrong(firstEffect('outer-glow')) && linesStrong(firstEffect('stroke')), true);
  const old = countryLookOf({ effects: [{ kind: 'shadow' }, { kind: 'stroke' }] })!.effects;
  assert.equal(old.some((e) => 'strong' in e || castsStrong(e) || linesStrong(e)), false);
});

test('a glow and an outline in the colour of the thing, strong; a grey thing\'s yellow', () => {
  for (const c of ['#8a6f3c', '#31506e', '#c0564a', '#dfe8d0', '#1c2a18']) {
    const s = strongColour(c), [r, g, b] = [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    assert.match(s, /^#[0-9a-f]{6}$/);
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) > 150, `${c} gives ${s}`);
  }
  assert.equal(strongColour('#808080'), strongColour());
});

test('which effects work on what', () => {
  assert.deepEqual(effectsFor('area').flatMap((f) => f.kinds).sort(), [...EFFECT_KINDS].sort(), 'an area takes all a country has');
  for (const w of ['city', 'person', 'point', 'line', 'name'] as const) assert.deepEqual(effectsFor(w).flatMap((f) => f.kinds), ['shadow', 'outer-glow', 'stroke'], w);
  assert.equal(worksOn('bevel', 'city'), false);
  assert.deepEqual(wornable([firstEffect('bevel'), firstEffect('shadow')], 'line').map((e) => e.kind), ['shadow']);
});

test('a shape grown leaves no holes: rings from its middle outward', () => {
  assert.deepEqual(growSteps(0, true), [[0, 0]]);
  const thin = growSteps(9, true), far = Math.max(...thin.map(([x, y]) => Math.hypot(x, y)));
  assert.ok(Math.abs(far - 9) < 1e-9 && thin.length > growSteps(9, false).length);
  assert.ok(reachOf(firstEffect('shadow')) > 10 && reachOf(firstEffect('gradient')) === 0);
});

test('given, read, laid over the layer\'s, and taken away: a city, a person, a line, a name, all cities', () => {
  const world = new World();
  const row = (table: 'entity' | 'layer' | 'feature', after: Record<string, unknown>) => world.applyDiffs([{ table, before: null, after: after as never }]);
  row('entity', { id: 'c', type_id: 'settlement', name: 'Town', color: '#c0564a', group_id: null, sort_order: 0, style: '{"cityLook":{"colored":true}}', notes: '' });
  row('entity', { id: 'p', type_id: 'character', name: 'Khan', color: '#31506e', group_id: null, sort_order: 1, style: '{"route":"trail"}', notes: '' });
  row('entity', { id: 'k', type_id: 'polity', name: 'Realm', color: '#31506e', group_id: null, sort_order: 2, style: '{"label":{"text":"R"}}', notes: '' });
  row('layer', { id: 'l', space_id: 's', kind: 'line', name: 'Roads', sort_order: 0, visible: 1, style: '{"color":"#c0564a"}', export_pass: 'x' });
  row('feature', { id: 'f', layer_id: 'l', entity_id: '', name: 'Road', style: '{"width":4}', notes: '' });
  const at = (kind: string, id: string) => bearerOf(world, { kind, id })!;
  assert.equal(bearerOf(world, { kind: 'entity', id: 'k' }), null, 'a country has its own part');
  assert.deepEqual([at('entity', 'c').wearer, at('entity', 'p').wearer, at('feature', 'f').wearer, at('layer', 'l').wearer], ['city', 'person', 'line', 'line']);
  // Given.
  giveWorn(world, at('entity', 'c'), 'outer-glow', 'Outer glow');
  assert.equal((wornBy(world, at('entity', 'c'))![0] as { color: string }).color, strongColour('#c0564a'), 'in its own colour');
  giveWorn(world, at('entity', 'p'), 'shadow', 'Drop shadow');
  assert.equal(cmd.entityStyle(world.get('entity', 'p')).route, 'trail', 'the rest of its look kept');
  // A layer's go to all its lines; one's own are drawn instead of them, also when it has none.
  giveWorn(world, at('layer', 'l'), 'stroke', 'Outline');
  const drawn = () => featureStyle('line', world.get('layer', 'l')!.style, world.get('feature', 'f')!.style).effects?.map((e) => e.kind);
  assert.equal(wornBy(world, at('feature', 'f')), null);
  assert.deepEqual(wornFrom(world, at('feature', 'f')).map((e) => e.kind), ['stroke']);
  assert.deepEqual(drawn(), ['stroke']);
  giveWorn(world, at('feature', 'f'), 'shadow', 'Drop shadow');
  assert.deepEqual(drawn(), ['shadow']);
  setWorn(world, at('feature', 'f'), 'Effects', () => []);
  assert.deepEqual(drawn(), []);
  setWorn(world, at('feature', 'f'), 'Effects', () => null);
  assert.deepEqual(world.get('feature', 'f')!.style, '{"width":4}', 'as it was');
  // A name, in its letters; its text kept.
  const name: Bearer = { where: 'name', wearer: 'name', table: 'entity', ids: ['k'] };
  giveWorn(world, name, 'outer-glow', 'Outer glow');
  const label = cmd.entityStyle(world.get('entity', 'k')).label!;
  assert.equal(label.text, 'R');
  assert.deepEqual(resolveLabelStyle(label).effects!.map((e) => e.kind), ['outer-glow']);
  assert.equal('effects' in resolveLabelStyle({ text: 'R' } as never), false, 'a name without: as ever');
  setWorn(world, name, 'Effects', () => null);
  assert.equal(world.get('entity', 'k')!.style, '{"label":{"text":"R"}}');
  // All cities.
  assert.equal('effects' in resolveCityStyle(undefined), false);
  giveWorn(world, { where: 'cities', wearer: 'city', ids: [] }, 'outer-glow', 'Outer glow');
  assert.deepEqual(cmd.cityStyle(world).effects!.map((e) => e.kind), ['outer-glow']);
  cmd.setCityStyle(world, { dotSize: 2 });
  assert.equal(cmd.cityStyle(world).effects!.length, 1, 'kept through another change');
  assert.equal(colourOf(world, at('entity', 'p')), '#31506e');
});

test('effects at a moment: those switched off left out, a change through history worked out', () => {
  const glow = { ...firstEffect('outer-glow'), motions: [{ field: 'blur', from: 0, to: 20, start: [0, 0], end: [10, 0], ease: 'linear' }] } as never;
  const at = effectsAt([glow, { ...firstEffect('shadow'), on: false }], 5, 0, 120);
  assert.equal(at.length, 1);
  assert.equal((at[0] as { blur: number }).blur, 10);
});
