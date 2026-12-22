// The views of a map (D438, D439): what each kind of map offers the View button, and how a planet map's flat view
// (Map or Terrain) is kept on this computer without touching the map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewsOf, flatViewOf, viewLook, globeScope, globeProblem, storedTerrain, exportTerrain, cleanKeptViews, storedLayout, storedChart, keptSpaceView, spaceSettingsSeen, cleanKeptSpaceViews } from '../src/ui/map-views.ts';
import type { SpaceSettings } from '../src/world-model/world-settings.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';
import type { MapSpaceRow } from '../src/world-model/schema.ts';

// (A command changes the world as it is made: only its result is taken.)
function apply<T>(_w: World, r: cmd.CommandResult<T>): T { return r.result as T; }
const space = (w: World, id: string): MapSpaceRow => w.get('map_space', id)!;
const ids = (sp: MapSpaceRow, presenting = false, rendered = false) => viewsOf(sp, presenting, rendered).map((v) => (v.disabled ? `${v.id}!` : v.id));

test('each kind of map offers the ways it can be seen, and no more', () => {
  const w = new World();
  const earth = apply(w, cmd.createWorld(w, 'Earth', 6371.0088, 'natural-earth'));
  const flat = apply(w, createFlatPlan(w, { name: 'Town', width: 2000, height: 1500 }));
  const solar = apply(w, cmd.createSpaceMap(w, 'Sol', 'solar'));
  const stars = apply(w, cmd.createSpaceMap(w, 'Stars', 'nearby'));
  assert.deepEqual(ids(space(w, earth)), ['map', 'terrain', 'globe'], 'a planet map: Map, Terrain, Globe');
  assert.deepEqual(ids(space(w, earth), true), ['map', 'terrain'], 'in Presentation: what the shots can show');
  assert.deepEqual(ids(space(w, flat)), ['flat', 'light', 'terrain'], 'a flat map: Flat, Light terrain, Terrain (D8003)');
  // (D548, space-20) The orbits' flat chart is a view of its own.
  assert.deepEqual(ids(space(w, solar)), ['orbits', 'chart', 'row', 'globe']);
  assert.deepEqual(ids(space(w, solar), true), ['orbits', 'chart', 'row']);
  assert.deepEqual(ids(space(w, stars)), ['3d', 'chart']);
  assert.equal(globeScope(space(w, earth)), 'earth');
  assert.equal(globeScope(space(w, solar)), 'solar');
  assert.equal(globeScope(space(w, flat)), null);
  assert.equal(globeScope(space(w, stars)), null);
  // A round map with nothing of its own: no heights to show, and no world for the globe (said, not hidden).
  const bare = apply(w, cmd.createWorld(w, 'Bare', 3000));
  // (D548, planets-51) Terrain greyed too, with its reason.
  assert.deepEqual(ids(space(w, bare)), ['map', 'terrain!', 'globe!']);
  assert.match(globeProblem(space(w, bare))!, /Earth and planets/);
  assert.equal(globeProblem(space(w, earth)), null);
});

test('a planet map\'s flat view: the map\'s own setting first, then what was chosen here, until the map\'s own changes', () => {
  const w = new World();
  const id = apply(w, cmd.createWorld(w, 'Earth', 6371.0088, 'natural-earth'));
  // A new Earth map keeps no terrain: the Map view; the Terrain view draws it with the first look (the Earth's richer).
  assert.equal(storedTerrain(space(w, id)), false);
  assert.equal(flatViewOf(space(w, id), undefined), 'map');
  assert.equal(viewLook(space(w, id))?.rich, true);
  assert.equal(viewLook(space(w, id))?.palette, 'natural');
  // Chosen here: Terrain, with nothing of the map changed.
  const before = space(w, id).settings;
  assert.equal(flatViewOf(space(w, id), { view: 'terrain', was: false }), 'terrain');
  assert.equal(space(w, id).settings, before);
  // The map's own setting changes ("What is shown", or undo): it is followed, whatever was chosen before.
  apply(w, cmd.setWorldTerrain(w, id, {}));
  assert.equal(storedTerrain(space(w, id)), true);
  assert.equal(flatViewOf(space(w, id), { view: 'map', was: false }), 'terrain');
  assert.equal(flatViewOf(space(w, id), { view: 'map', was: true }), 'map');
  // A flat map has no heights: always the Map view.
  const flat = apply(w, createFlatPlan(w, { name: 'Town', width: 2000, height: 1500 }));
  assert.equal(flatViewOf(space(w, flat), { view: 'terrain', was: false }), 'map');
  assert.equal(viewLook(space(w, flat)), null);
});

test('in Presentation the choice is kept with the map: its exports\' terrain, the working view left as it was', () => {
  const w = new World();
  const id = apply(w, cmd.createWorld(w, 'Earth', 6371.0088, 'natural-earth'));
  assert.equal(exportTerrain(space(w, id)), false);
  apply(w, cmd.setExportTerrain(w, id, true));
  assert.equal(exportTerrain(space(w, id)), true, 'the shots show the terrain');
  assert.equal(storedTerrain(space(w, id)), false, 'the working view is the View button\'s own: not turned on by this');
  apply(w, cmd.setExportTerrain(w, id, false));
  assert.equal(exportTerrain(space(w, id)), false);
  // A map whose terrain was already kept: only its exports change.
  const id2 = apply(w, cmd.createWorld(w, 'Earth 2', 6371.0088, 'natural-earth'));
  apply(w, cmd.setWorldTerrain(w, id2, { palette: 'atlas' }));
  apply(w, cmd.setExportTerrain(w, id2, false));
  assert.equal(storedTerrain(space(w, id2)), true);
  assert.equal(exportTerrain(space(w, id2)), false);
  apply(w, cmd.setExportTerrain(w, id2, true));
  assert.equal(viewLook(space(w, id2))?.palette, 'atlas', 'its own look kept');
});

test('choices kept on this computer are read back checked', () => {
  assert.deepEqual(cleanKeptViews({ a: { view: 'terrain', was: false }, b: { view: 'globe', was: true }, c: 3, d: { view: 'map', was: 'x' } }), { a: { view: 'terrain', was: false } });
  assert.deepEqual(cleanKeptViews(null), {});
});

test('a map of space seen another way here: kept beside the map, dropped when the map\'s own changes (D498, space-22)', () => {
  const solar = { catalogue: 'solar', layout: 'orbits' } as unknown as SpaceSettings;
  assert.equal(storedLayout(solar), 'orbits');
  assert.equal(storedLayout({ ...solar, layout: 'side-by-side' } as SpaceSettings), 'row');
  assert.equal(storedLayout({ catalogue: 'galaxy' } as unknown as SpaceSettings), null);
  assert.equal(storedChart(solar), false);
  // Side by side chosen here: seen so, and the map itself is not touched.
  const kept = { layout: { view: 'row' as const, was: 'orbits' as const }, chart: { view: true, was: false } };
  const seen = spaceSettingsSeen(solar, kept);
  assert.equal(seen.layout, 'side-by-side');
  assert.equal(seen.look?.chart, true);
  assert.equal(solar.layout, 'orbits');
  assert.equal(spaceSettingsSeen(solar, undefined), solar);
  // The map's own changed since (by Presentation, or an Undo): what was chosen here no longer holds.
  const moved = { ...solar, layout: 'side-by-side' } as SpaceSettings;
  assert.deepEqual(keptSpaceView(moved, kept), { chart: kept.chart });
  // The same as the map's own is nothing kept.
  assert.deepEqual(keptSpaceView(solar, { layout: { view: 'orbits', was: 'orbits' } }), {});
  // What this computer kept is read with care.
  assert.deepEqual(cleanKeptSpaceViews({ a: kept, b: { layout: { view: 'up', was: 'orbits' } }, c: 5, d: { chart: { view: 'yes', was: false } } }), { a: kept });
  assert.deepEqual(cleanKeptSpaceViews('x'), {});
});
