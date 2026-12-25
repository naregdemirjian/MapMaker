// (Map Studio, D4029) While a quick planet is made its map is plain sea; the store says how far along it is, for the map's line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { planetParamsOf } from '../src/terrain/planet.ts';
import { store } from '../src/ui/store.ts';

test('a quick planet being made: how far along, only for its own map, and nothing once it is there', async () => {
  const w = new World(), of = (seed: number) => planetParamsOf({ preset: 'earthlike', seed })!;
  store.world = w;
  const here = w.get('map_space', cmd.createPlanet(w, 'Here', 6371, of(31)).result)!, other = w.get('map_space', cmd.createPlanet(w, 'Other', 6371, of(32)).result)!;
  const blank = w.get('map_space', cmd.createWorld(w, 'Blank', 6371, 'none').result)!;
  assert.deepEqual([here, other, blank, null].map((s) => store.planetMaking(s)), [null, null, null, null], 'nothing asked for yet');
  assert.equal(store.terrainOf(here), null);
  assert.deepEqual([here, other, blank].map((s) => store.planetMaking(s)), [0, null, null], 'begun, for the map that asked alone');
  const seen: number[] = [], stop = store.subscribe(() => { const v = store.planetMaking(here); if (v !== null && v !== seen.at(-1)) seen.push(v); });
  while (!store.terrainOf(here)) await new Promise((r) => setTimeout(r, 20));
  stop();
  assert.ok(seen.length > 5 && seen.every((v, i) => v > 0 && v <= 1 && (!i || v > seen[i - 1])), `told as it goes on (${seen.length} times)`);
  assert.equal(store.planetMaking(here), null, 'made');
  assert.equal(store.planetMaking(other), null);
});
