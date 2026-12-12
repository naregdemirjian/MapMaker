// Site (D414): one bounded place made inside an outline, from numbers measured on real sites.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, thingCount } from '../src/domain/flat.ts';
import { coverOf, kindsOf } from '../src/domain/flat-kinds.ts';
import { pointInRing, ringsOverlap } from '../src/domain/flat-things.ts';
import { SITE_TEMPLATES, siteTemplate, siteIn, siteFrom, siteOnMap } from '../src/domain/flat-site.ts';

const rect = (w: number, d: number, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].flatMap(([x, y]) => [x * c - y * s, x * s + y * c]); };
const ell = (w: number, d: number) => [-w / 2, -d / 2, w / 2, -d / 2, w / 2, 0, 0, 0, 0, d / 2, -w / 2, d / 2];
/** Inside a ring, or on its edge (within a little). */
const inOrOn = (ring: number[], x: number, y: number) => {
  if (pointInRing(ring, x, y)) return true;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const ax = ring[j], ay = ring[j + 1], dx = ring[i] - ax, dy = ring[i + 1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < 0.05) return true;
  }
  return false;
};
const sizes: Record<string, [number, number]> = { park: [170, 100], square: [110, 50], sports: [260, 180], school: [97, 61], cemetery: [220, 160], carpark: [80, 43], market: [130, 33] };

test('every template, in a turned rectangle and in a place with a corner cut out: all of it inside the outline', () => {
  for (const t of SITE_TEMPLATES) {
    const [w, d] = sizes[t.id];
    for (const ring of [rect(w, d, 0.3), ell(w * 1.3, d * 1.6)]) {
      const m = siteIn(ring, t.recipe, 1);
      assert.ok(m.areas.length + m.lines.length + m.buildings.length > 0, t.id);
      for (const th of [...m.areas, ...m.lines, ...m.buildings]) for (let i = 0; i < th.geom.length; i += 2) assert.ok(inOrOn(ring, th.geom[i], th.geom[i + 1]), `${t.id}: a ${th.kind} leaves the place at ${th.geom[i]}, ${th.geom[i + 1]}`);
      // Buildings and pitches keep apart.
      const solid = [...m.buildings, ...m.areas.filter((a) => a.props?.cover === t.recipe.pitchCover)];
      for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) assert.ok(!ringsOverlap(solid[i].geom, solid[j].geom), `${t.id}: two of its buildings or pitches overlap`);
    }
  }
});

test('the numbers are met: paths a hectare, the share built on, pitches, aisles, stalls', () => {
  const park = siteIn(rect(170, 100, 0.3), siteTemplate('park').recipe, 1);
  assert.ok(Math.abs(park.pathM / park.ha - 450) < 140, `a park's paths: ${Math.round(park.pathM / park.ha)} m a hectare`);
  assert.equal(park.areas[0].props?.cover, 'park');
  const under = park.areas.slice(1).reduce((s, a) => { let q = 0; for (let i = 0, j = a.geom.length - 2; i < a.geom.length; j = i, i += 2) q += a.geom[j] * a.geom[i + 1] - a.geom[i] * a.geom[j + 1]; return s + Math.abs(q) / 2; }, 0) / (park.ha * 1e4);
  assert.ok(under > 0.1 && under < 0.2, `under trees: ${(under * 100).toFixed(1)} %`);
  // More paths asked, more made; none asked and none round, none made.
  const more = siteIn(rect(170, 100, 0.3), { ...siteTemplate('park').recipe, paths: 900 }, 1);
  assert.ok(more.pathM > park.pathM * 1.4);
  assert.equal(siteIn(rect(170, 100), { ...siteTemplate('park').recipe, paths: 0, ring: false }, 1).lines.length, 0);
  // Try another: other paths and trees.
  assert.notDeepEqual(siteIn(rect(170, 100, 0.3), siteTemplate('park').recipe, 2).lines, park.lines);
  const cemetery = siteIn(rect(220, 160), siteTemplate('cemetery').recipe, 1);
  assert.ok(Math.abs(cemetery.pathM / cemetery.ha - 440) < 130, `a cemetery's paths: ${Math.round(cemetery.pathM / cemetery.ha)}`);
  assert.equal(cemetery.lines[0].props?.cls, 'wall');
  assert.equal(cemetery.buildings.length, 1);
  const school = siteIn(rect(97, 61), siteTemplate('school').recipe, 1);
  assert.ok(school.built > 30 && school.built <= 34.5, `a school is built on ${school.built.toFixed(1)} %`);
  assert.deepEqual([school.buildings.length, school.pitches], [2, 1]);
  const sports = siteIn(rect(260, 180), siteTemplate('sports').recipe, 1);
  assert.equal(sports.pitches, 4);
  assert.equal(siteIn(rect(120, 90), siteTemplate('sports').recipe, 1).pitches, 0, 'a full pitch does not fit in a small place');
  const carpark = siteIn(rect(80, 43), siteTemplate('carpark').recipe, 1);
  // Two aisles along the long side, some 21 m apart, one across and a way out.
  const long = carpark.lines.filter((l) => Math.abs(l.geom[l.geom.length - 2] - l.geom[0]) > 50);
  assert.equal(long.length, 2);
  assert.ok(Math.abs(Math.abs(long[0].geom[1] - long[1].geom[1]) - 21.5) < 0.5);
  assert.equal(carpark.lines.length, 4);
  const market = siteIn(rect(130, 33), siteTemplate('market').recipe, 1);
  assert.ok(market.stalls > 80 && market.stalls === market.buildings.length, `${market.stalls} stalls`);
});

test('a recipe is cleaned; too small a place makes nothing; kept in one step; the kinds the sites need are there', () => {
  const r = siteFrom({ ground: 'a b', paths: -5, trees: 500, pitches: 2.6, built: 'x' as never, aisles: 1e9 });
  assert.deepEqual([r.ground, r.paths, r.trees, r.pitches, r.built, r.aisles, r.path], ['', 0, 90, 3, 0, 200, 'path']);
  assert.equal(siteIn([0, 0, 3, 0, 3, 3], siteTemplate('park').recipe).areas.length, 0);
  const w = new World(); cmd.seedProject(w, 'Sites');
  const id = createFlatPlan(w, { name: 'Town', width: 4000, height: 3000 }).result;
  for (const k of ['pitch', 'parking', 'cemetery']) assert.equal(kindsOf(w).get('area', k).id, k);
  assert.equal(coverOf('pitch').name, 'Sports pitch');
  const made = siteIn(rect(97, 61), siteTemplate('school').recipe, 1);
  const put = siteOnMap(w, id, made, 'school');
  assert.equal(put.label, 'Site: school');
  assert.equal(thingCount(w, id), made.areas.length + made.lines.length + made.buildings.length);
  w.applyDiffs(invertDiffs(put.diffs));
  assert.equal(thingCount(w, id), 0);
  assert.throws(() => siteOnMap(w, id, siteIn(rect(50, 50), siteFrom({})), 'nothing'), /Nothing would be made/);
});
