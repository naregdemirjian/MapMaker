// (Map Studio, D4030) Near the poles a planet's coast is shaded by a rule of its own (D621: else a row of black dots). The
// map on screen marked its heights for it; an export, a small picture or a poster drew them unmarked until the map had been
// shown, and a simulated planet's always. Now a frame marks them itself: the same picture, whichever came first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import type { MapSpaceRow } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian } from '../src/core-time/index.ts';
import { defaultShot } from '../src/presentation/sequence.ts';
import { PASS_DEFS, frameSetup, type Ground } from '../src/presentation/export-driver.ts';
import { definitionFromPreset, newDefinition } from '../src/planet/model/definition.ts';
import { planetParamsOf } from '../src/terrain/planet.ts';
import type { ElevationGrid } from '../src/terrain/grid.ts';

const today = gregorian.fromCivil({ year: 2000, month: 1, day: 1 }), all = PASS_DEFS.find((d) => d.name === 'all')!;
const grid = (h: number): ElevationGrid => ({ width: 16, height: 8, step: 1, data: new Int16Array(128).fill(h) });
/** The heights a frame of a map is drawn with. */
function drawn(w: World, id: string, ground: Ground, t = today): ElevationGrid {
  cmd.setWorldTerrain(w, id, { palette: 'natural' });
  const shot = { ...defaultShot(id, { lon: 0, lat: -84, zoom: 4, rotation: 0, projection: 'equirectangular' }, t, t, 24, 0), labels: false, cities: false };
  return frameSetup(w, shot, 0, all, 160, 90, null, ground).options.terrain!.grid;
}

test('a quick planet\'s heights are marked by the frame that draws them, before its map was ever shown', () => {
  const w = new World(), id = cmd.createPlanet(w, 'Quick', 6371, planetParamsOf({ preset: 'earthlike', seed: 7 })!).result, g = grid(200);
  assert.equal(g.evenCells, undefined);
  assert.equal(drawn(w, id, { grid: g, key: 'quick' }), g, 'its own heights');
  assert.equal(g.evenCells, true);
});

test('a simulated planet\'s too, of either calculation: today, between two pictures of its past, and with its land in detail', () => {
  for (const def of [definitionFromPreset('earthlike', 4), newDefinition('earthlike', 5)]) {
    const w = new World(), id = cmd.createSimPlanet(w, 'Sim', def).result, set = { ages: [0, 25], labels: ['Today', '25 million years ago'], grids: [grid(200), grid(400)] };
    const ground: Ground = { grid: set.grids[0], key: 'sim', paleo: set, sim: 'k' }, past = { day: -Math.round(12.5e6 * 365.2425), ms: 0 };
    assert.equal(drawn(w, id, ground).evenCells, true, 'today');
    const between = drawn(w, id, ground, past);
    assert.equal(between.evenCells, true, 'between two pictures');
    assert.ok(between.data[0] > 200 && between.data[0] < 400);
    const base = grid(300), relief = { radiusKm: 6371, N: 4, data: new Int16Array(0), base } as unknown as NonNullable<Ground['relief']>;
    assert.equal(drawn(w, id, { ...ground, relief, reliefKey: 'r' }), base, 'its land in detail');
    assert.equal(base.evenCells, true);
  }
});

test('the Earth\'s heights, now or long ago, are left as they were', () => {
  const w = new World(), earth = cmd.createWorld(w, 'Earth', 6371.0088, 'natural-earth').result, past = cmd.createPaleoEarth(w, 'Long ago').result, g = grid(200), set = { ages: [0, 5], labels: ['', ''], grids: [grid(100), grid(200)] };
  assert.equal((w.get('map_space', past) as MapSpaceRow).name, 'Long ago');
  assert.equal(drawn(w, earth, { grid: g, key: 'earth' }).evenCells, undefined);
  assert.equal(drawn(w, past, { grid: set.grids[0], key: 'past', paleo: set }).evenCells, undefined);
});
