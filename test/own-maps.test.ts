// (D618, views-39) The signs on places with a map of their own: one for each place, its maps together, at its spot as
// drawn; none for a place not drawn now.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';
import { linkMapToNew, linkMap } from '../src/domain/links.ts';
import { ownMapSigns, placesCanHaveMaps } from '../src/ui/own-map-signs.ts';

test('a sign for each place with maps, its maps together; none where the place is not drawn', () => {
  const w = new World();
  const earth = cmd.seedProject(w, 'Earth').result.spaceId;
  const town = createFlatPlan(w, { name: 'Paris 1900', width: 20000, height: 14000 }).result;
  const town2 = createFlatPlan(w, { name: 'Paris 1800', width: 20000, height: 14000 }).result;
  const realm = createFlatPlan(w, { name: 'France', width: 900000, height: 900000 }).result;
  const paris = linkMapToNew(w, { spaceId: town, on: earth, kind: 'city', name: 'Paris' }).result;
  linkMap(w, { spaceId: town2, on: earth, link: { kind: 'city', entity: paris } });
  const france = linkMapToNew(w, { spaceId: realm, on: earth, kind: 'country', name: 'France' }).result;
  const at = { city: (id: string) => (id === paris ? [100, 50] as [number, number] : null), country: () => null, area: () => null };
  const signs = ownMapSigns(w, earth, at);
  assert.equal(signs.length, 1, 'France is not drawn now: no sign');
  assert.deepEqual([signs[0].x, signs[0].y, signs[0].name], [100, 50, 'Paris']);
  assert.deepEqual(signs[0].maps.map((m) => m.name).sort(), ['Paris 1800', 'Paris 1900']);
  assert.deepEqual(signs[0].thing, { entity: paris });
  const both = ownMapSigns(w, earth, { ...at, country: (id: string) => (id === france ? [10, 10] as [number, number] : null) });
  assert.equal(both.length, 2);
  assert.equal(ownMapSigns(w, town, at).length, 0, 'nothing linked onto a city map');
  assert.ok(placesCanHaveMaps(w.get('map_space', earth)) && placesCanHaveMaps(w.get('map_space', town)));
});
