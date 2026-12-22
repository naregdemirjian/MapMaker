// (D7001) The Looks page one part at a time: which part opens, a country's and a group's own border, the effects offered.
import test from 'node:test';
import assert from 'node:assert/strict';
import { partOpen, partTabs, whichBorder } from '../src/ui/looks-parts.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { ownBorder, pairBorder, setOwnBorder, setPairBorder } from '../src/domain/look-commands.ts';
import { groupLooksPlain, groupStyle } from '../src/domain/group-looks.ts';
import { DEFAULT_BORDER, layerBordersOf } from '../src/render-engine/border-look.ts';
import { ownBordersOf } from '../src/render-engine/own-borders.ts';
import { EFFECT_FAMILIES, EFFECT_KINDS, effectsFor } from '../src/render-engine/country-look.ts';
import { givenEffect } from '../src/render-engine/effects-catalogue.ts';

test('the part open is kept from one thing to the next, or the one alike opens, or the first', () => {
  assert.equal(partOpen('country', 'border'), 'border');
  assert.equal(partOpen('line', 'border'), 'line');
  assert.equal(partOpen('city', 'name'), 'name');
  assert.equal(partOpen('city', 'drawings'), 'dot');
  assert.equal(partOpen('event', 'behind'), 'behind');
  assert.equal(partOpen('changes', 'border'), 'move');
  for (const k of ['country', 'several', 'group', 'layer', 'city', 'character', 'area', 'line', 'point', 'event', 'changes', 'map'] as const) assert.equal(new Set(partTabs(k).map((t) => t.testId)).size, partTabs(k).length, k);
  assert.equal(whichBorder('pair:b', 'a', () => true), 'pair:b');
  assert.equal(whichBorder('pair:a', 'a', () => true), 'all', 'no border with itself');
  assert.equal(whichBorder('pair:c', 'a', () => false), 'all');
  assert.equal(whichBorder('coast', 'a', () => false), 'coast');
});

test('every effect is offered once, in three families; nothing where nothing works', () => {
  assert.deepEqual(EFFECT_FAMILIES.flatMap((f) => f.kinds).sort(), [...EFFECT_KINDS].sort());
  assert.deepEqual(effectsFor('other'), []);
  assert.equal(givenEffect(null, 'shadow').elevation, 1, 'over its neighbours, so that it is seen');
  assert.equal(givenEffect(null, 'pattern').elevation, 0);
  assert.equal(givenEffect({ elevation: -3, opacity: 1, effects: [] }, 'shadow').elevation, -3, 'a height chosen stays');
});

test('own borders: the strongest first, the one set last of two neighbours, one undo step', () => {
  const world = new World();
  const earth = cmd.seedProject(world, 'Borders').result.spaceId;
  const layer = world.all('layer').find((l) => l.space_id === earth && l.kind === 'partition')!.id;
  const [a, b, c] = ['A', 'B', 'C'].map((name) => cmd.createEntity(world, { name, type_id: 'polity' }).result);
  const g = cmd.createEntityGroup(world, 'G', [b]).result;
  const look = () => ownBordersOf([a, b, c], (i) => world.get('entity', i), (i) => world.get('entity_group', i), layerBordersOf(JSON.parse(world.get('layer', layer)!.style).borders));
  const red = { ...DEFAULT_BORDER, color: '#ff0000' }, blue = { ...DEFAULT_BORDER, color: '#0000ff' }, green = { ...DEFAULT_BORDER, color: '#00ff00' }, dashed = { ...DEFAULT_BORDER, dash: 'dashed' as const };
  assert.equal(look(), null, 'nothing own: the layer drawn as ever');
  setOwnBorder(world, { table: 'entity_group', ids: [g] }, 'border', green);
  assert.equal(groupStyle(world.get('entity_group', g)).border?.color, '#00ff00');
  assert.equal(groupLooksPlain(groupStyle(world.get('entity_group', g))), false);
  assert.equal(look()!.between(a, b)?.color, '#00ff00');
  assert.equal(look()!.between(a, c), null);
  setOwnBorder(world, { table: 'entity', ids: [a] }, 'border', red);
  assert.equal(look()!.between(b, a)?.color, '#ff0000', 'a country\'s own over a group\'s');
  setOwnBorder(world, { table: 'entity', ids: [c] }, 'border', blue);
  assert.equal(look()!.between(a, c)?.color, '#0000ff', 'set last');
  setPairBorder(world, layer, c, a, dashed);
  assert.equal(pairBorder(world, layer, a, c)?.dash, 'dashed');
  assert.equal(look()!.between(a, c)?.dash, 'dashed', 'the special border over all');
  const done = setOwnBorder(world, { table: 'entity', ids: [a, b] }, 'coast', blue);
  assert.equal(done.diffs.length, 2);
  assert.deepEqual(look()!.coasts.map((x) => [...x.owners].sort()), [[a, b].sort()], 'coasts alike drawn together');
  assert.equal(look()!.open(c), null);
  setOwnBorder(world, { table: 'entity', ids: [a] }, 'border', null);
  assert.equal(ownBorder(world.get('entity', a), 'border'), null);
  // A special border kept from before is not marked: drawn over the others, as it was.
  assert.equal(ownBordersOf([c], () => undefined, () => undefined, { between: null, coast: null, pairs: [{ a, b, style: dashed }] }), null);
});
