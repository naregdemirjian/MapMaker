// Looks of your own (D413): made from one of the app's, colours changed, kept in the library, drawn by the painter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, flatOf, setFlat } from '../src/domain/flat.ts';
import { packOf, packFrom, importPack } from '../src/domain/flat-kinds.ts';
import { myLooks, myLook, addLook, changeLook, deleteLook, makeLookFor, coloursFrom } from '../src/domain/flat-looks.ts';
import { PALETTES, paletteOf, lookKey } from '../src/render-engine/flat-draw.ts';

function map() {
  const w = new World(); cmd.seedProject(w, 'Looks');
  const id = createFlatPlan(w, { name: 'Town', width: 4000, height: 3000 }).result;
  return { w, id, f: () => flatOf(w.get('map_space', id))! };
}

test('a look of your own: made from one of the app\'s for a map in one step; the map is drawn in it', () => {
  const { w, id, f } = map();
  assert.equal(f().own, '');
  assert.equal(paletteOf(w, f()), PALETTES.topographic, 'a kept map is drawn as before');
  const r = makeLookFor(w, id, '  Night   city ', 'topographic');
  assert.equal(r.result, 'night-city');
  assert.deepEqual([f().look, f().own], ['topographic', 'night-city']);
  assert.deepEqual(myLooks(w).map((l) => [l.name, l.base, Object.keys(l.colours).length]), [['Night city', 'topographic', 0]]);
  // Nothing changed yet: the same colours, as a look of its own.
  const p0 = paletteOf(w, f());
  assert.equal(p0.paper, PALETTES.topographic.paper);
  assert.equal(p0.base, 'topographic');
  // One undo takes both the look and the map's use of it.
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(myLooks(w).length, 0);
  assert.equal(f().own, '');
  assert.throws(() => makeLookFor(w, id, '', 'topographic'), /needs a name/);
  assert.equal(myLooks(w).length, 0);
});

test('colours changed show at once; a part goes back; the app\'s looks stay; the kept pictures know', () => {
  const { w, id, f } = map();
  const look = makeLookFor(w, id, 'Night', 'film').result;
  const k0 = lookKey(w, f());
  changeLook(w, look, { colours: { paper: '#101820', building: '#ffcc66', land: ['#111111', '#222222', '#333333'], sea: ['#001122', '#000811'], shade: 0.4, contour: 'rgba(255,255,255,0.2)' } });
  const p = paletteOf(w, f());
  assert.deepEqual([p.paper, p.building, p.land.length, p.sea[1], p.shade, p.contour], ['#101820', '#ffcc66', 3, '#000811', 0.4, 'rgba(255,255,255,0.2)']);
  assert.equal(p.ink, PALETTES.film.ink, 'what was not changed is the look it was made from');
  assert.equal(PALETTES.film.paper, '#121417', 'the app\'s look is as it was');
  assert.notEqual(lookKey(w, f()), k0);
  // What is no colour, and parts a look does not have, are left out.
  changeLook(w, look, { colours: { paper: 'url(x)', nothing: '#ffffff', ink: '#abcdef' } as never });
  assert.equal(myLook(w, look)!.colours.paper, undefined);
  assert.equal(myLook(w, look)!.colours.nothing, undefined);
  assert.equal(paletteOf(w, f()).ink, '#abcdef');
  assert.deepEqual(coloursFrom({ land: ['#111111'], sea: ['#000000', 'red'], shade: 9, desk: '#ABCDEF' }), { shade: 2, desk: '#ABCDEF' });
  // Back to the look it was made from, part by part.
  changeLook(w, look, { colours: { building: null } });
  assert.equal(paletteOf(w, f()).building, PALETTES.film.building);
  // Its name; no two alike.
  changeLook(w, look, { name: 'Night over the port' });
  assert.equal(myLook(w, look)!.name, 'Night over the port');
  addLook(w, 'Day', 'topographic');
  assert.throws(() => changeLook(w, look, { name: 'day' }), /already/);
  assert.throws(() => addLook(w, 'Day', 'old'), /already/);
});

test('one of the app\'s looks chosen again, a look deleted, a look in a pack', () => {
  const { w, id, f } = map();
  const look = makeLookFor(w, id, 'Mine', 'old', { paper: '#fff8e0' }).result;
  assert.equal(paletteOf(w, f()).paper, '#fff8e0');
  // Another map of the project can use it too.
  const id2 = createFlatPlan(w, { name: 'Other', width: 2000, height: 2000 }).result;
  setFlat(w, id2, { look: 'old', own: look });
  assert.equal(paletteOf(w, flatOf(w.get('map_space', id2))!).paper, '#fff8e0');
  // One of the app's chosen again.
  setFlat(w, id, { look: 'blueprint', own: '' });
  assert.equal(paletteOf(w, f()), PALETTES.blueprint);
  // Out as a pack and into another project.
  const pack = packFrom(JSON.parse(JSON.stringify(packOf(w, 'Mine'))))!;
  const w2 = new World(); cmd.seedProject(w2, 'Second');
  importPack(w2, pack);
  assert.deepEqual(myLooks(w2).map((l) => [l.id, l.name, l.base, l.colours.paper]), [[look, 'Mine', 'old', '#fff8e0']]);
  // Deleted: the map that used it shows the look it was made from.
  deleteLook(w, look);
  const f2 = flatOf(w.get('map_space', id2))!;
  assert.equal(paletteOf(w, f2), PALETTES.old);
  assert.equal(lookKey(w, f2), 'old');
});

test('flat roads (D605, flatcity-89): a main road seen whole keeps its edges, bolder than a plain road', async () => {
  const { roadWidthPx, MAIN_MIN_PX } = await import('../src/render-engine/flat-draw.ts');
  const { roadClass } = await import('../src/domain/flat-things.ts');
  const main = roadClass('main'), road = roadClass('road');
  // A 20 km city seen whole on a screen 1,916 pixels wide: some 0.1 px a metre.
  const a = 0.1;
  assert.ok(roadWidthPx(main, main.width, a) >= 2.2, 'wide enough for its edges (drawn from 2.2 px)');
  assert.ok(roadWidthPx(main, main.width, a) > roadWidthPx(road, road.width, a), 'wider than a plain road');
  assert.equal(roadWidthPx(main, main.width, 2), main.width * 2, 'close in, its true width');
  assert.equal(roadWidthPx(road, road.width, a), road.minPx, 'a plain road as before');
  assert.equal(MAIN_MIN_PX, 2.6);
});
