// Maps inside maps (D643): a linked flat map's place and turn on the wider map. At its city until placed, following
// it; placed and turned with one undo step; the flat map's metres to the wider map and back (a planet: degrees by the
// gnomonic projection; a flat map: its plan metres); real coordinates through a flat map on a flat map on the Earth;
// old links (no place) unchanged; relinking forgets the place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings } from '../src/domain/flat.ts';
import { mapGeoJSON } from '../src/domain/data-export.ts';
import { flatOsm } from '../src/domain/flat-osm.ts';
import { flatLayers } from '../src/domain/flat-gpkg.ts';
import { writeGeoPackage } from '../src/server/gpkg.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { linkMap, linkMapToNew, linkOf } from '../src/domain/links.ts';
import { placeOf, placeMap, toWider, fromWider, frameRing, realPlace, canPlace, atFor, bearing, gnomonic, gnomonicInverse, placedOn, EARTH_RADIUS_M } from '../src/domain/map-place.ts';
import { gregorian } from '../src/core-time/index.ts';
import { invertDiffs } from '../src/world-model/schema.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y, month: 1, day: 1 });
const near = (a: number, b: number, eps: number, what: string) => assert.ok(Math.abs(a - b) <= eps, `${what}: ${a} against ${b}`);
const RAD = Math.PI / 180;
/** Metres between two points of the Earth (great circle). */
const metres = (a: [number, number], b: [number, number]) => {
  const p1 = a[1] * RAD, p2 = b[1] * RAD, dl = (b[0] - a[0]) * RAD;
  return EARTH_RADIUS_M * Math.acos(Math.min(1, Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl)));
};

function project() {
  const w = new World();
  const earth = cmd.seedProject(w, 'Earth').result.spaceId;
  const engine = new Engine(w);
  const town = createFlatPlan(w, { name: 'Paris', width: 6000, height: 4000 }).result;
  const city = linkMapToNew(w, { spaceId: town, on: earth, kind: 'city', name: 'Paris' }).result;
  cmd.placeCharacter(w, { spaceId: earth, entity: city, lon: 2.3522, lat: 48.8566, mode: { kind: 'change', t: Y(1000) } });
  return { w, earth, engine, town, city };
}

test('a city map stands at its city, unturned, and follows it; a country or a place of its own has no spot until placed', () => {
  const { w, earth, engine, town, city } = project();
  const sp = w.get('map_space', town)!;
  assert.ok(canPlace(w, sp));
  assert.equal(placeOf(w, sp, engine, Y(900)), null, 'the city is not there yet');
  const p = placeOf(w, sp, engine, Y(1500))!;
  assert.deepEqual([p.c.map((v) => Math.round(v * 1e6) / 1e6), p.turn, p.kept, p.flatOn, p.w, p.h], [[2.3522, 48.8566], 0, false, false, 6000, 4000]);
  cmd.placeCharacter(w, { spaceId: earth, entity: city, lon: 2.5, lat: 48.9, mode: { kind: 'change', t: Y(1600) } });
  assert.deepEqual(placeOf(w, sp, engine, Y(1700))!.c.map((v) => Math.round(v * 1e6) / 1e6), [2.5, 48.9], 'it follows its city');
  // (A place of its own: none until the user places it.)
  const other = createFlatPlan(w, { name: 'Somewhere', width: 1000, height: 1000 }).result;
  linkMap(w, { spaceId: other, on: earth, link: { kind: 'part', name: 'Camp' } });
  assert.equal(placeOf(w, w.get('map_space', other), engine, Y(1500)), null);
  assert.deepEqual(placedOn(w, earth, engine, Y(1500)).map((x) => x.space.name), ['Paris']);
  // (A planet map linked on another is no flat map: it cannot be placed.)
  assert.equal(canPlace(w, w.get('map_space', earth)), false);
});

test('placed and turned in one undo step; the link itself stays; relinking forgets the place', () => {
  const { w, earth, engine, town, city } = project();
  const before = JSON.stringify(linkOf(w, w.get('map_space', town))!.link);
  const done = placeMap(w, town, { lon: 2.34, lat: 48.86, turn: 30 });
  const p = placeOf(w, w.get('map_space', town), engine, Y(1500))!;
  assert.deepEqual([p.c, p.turn, p.kept], [[2.34, 48.86], 30, true]);
  assert.deepEqual(linkOf(w, w.get('map_space', town))!.link, { kind: 'city', entity: city, at: { lon: 2.34, lat: 48.86, turn: 30 } });
  w.applyDiffs(invertDiffs(done.diffs));
  assert.equal(JSON.stringify(linkOf(w, w.get('map_space', town))!.link), before, 'undo: as it was, at its city again');
  placeMap(w, town, { lon: 2.34, lat: 48.86, turn: 390 });
  assert.equal(placeOf(w, w.get('map_space', town), engine, Y(1500))!.turn, 30, 'turns kept between -180 and 180');
  placeMap(w, town, null);
  assert.equal(placeOf(w, w.get('map_space', town), engine, Y(1500))!.kept, false, 'put back at its city');
  placeMap(w, town, { lon: 2.34, lat: 48.86, turn: 0 });
  linkMap(w, { spaceId: town, on: earth, link: { kind: 'city', entity: city } });
  assert.equal(placeOf(w, w.get('map_space', town), engine, Y(1500))!.kept, false, 'linked anew: at the city');
  assert.throws(() => placeMap(w, town, { x: 1, y: 2, turn: 0 }), /not a place/);
});

test('the flat map\'s metres onto the Earth and back: true distances, the turn clockwise, north up when unturned', () => {
  const { w, engine, town } = project();
  placeMap(w, town, { lon: 2.3522, lat: 48.8566, turn: 0 });
  let p = placeOf(w, w.get('map_space', town), engine, Y(1500))!;
  const mid = toWider(p, 0, 0), north = toWider(p, 0, 2000), east = toWider(p, 3000, 0);
  near(mid[0], 2.3522, 1e-9, 'middle lon'); near(mid[1], 48.8566, 1e-9, 'middle lat');
  near(metres(mid, north), 2000, 0.5, '2 km north'); near(north[0], 2.3522, 1e-9, 'north is north');
  near(metres(mid, east), 3000, 0.5, '3 km east'); near(bearing(mid, east), 90, 0.05, 'east is east');
  // Turned 30° clockwise: the map's north points 30° east of north.
  placeMap(w, town, { lon: 2.3522, lat: 48.8566, turn: 30 });
  p = placeOf(w, w.get('map_space', town), engine, Y(1500))!;
  near(bearing(mid, toWider(p, 0, 2000)), 30, 0.05, 'turned north');
  near(bearing(mid, toWider(p, 3000, 0)), 120, 0.05, 'turned east');
  // Back again, at every corner of the frame.
  for (const [x, y] of [[-3000, 2000], [3000, 2000], [3000, -2000], [-3000, -2000], [1234.5, -987.6]]) {
    const ll = toWider(p, x, y), back = fromWider(p, ll[0], ll[1])!;
    near(back[0], x, 1e-4, 'x back'); near(back[1], y, 1e-4, 'y back');
  }
  const ring = frameRing(p, 4);
  assert.equal(ring.length, 16);
  near(metres(ring[0], ring[4]), 6000, 1, 'the top side is the map\'s width');
  // (The projection itself, both ways, far from the middle too.)
  const g = gnomonic(10, 60, 2, 48, 6.4e6)!, b = gnomonicInverse(g[0], g[1], 2, 48, 6.4e6);
  near(b[0], 10, 1e-9, 'lon'); near(b[1], 60, 1e-9, 'lat');
  assert.equal(gnomonic(-178, -48, 2, 48, 6.4e6), null, 'the far side has no place on the plan');
});

test('a quarter on a town on a region on the Earth: real coordinates through every step; on a flat map in its metres', () => {
  const { w, earth, engine, town } = project();
  const region = createFlatPlan(w, { name: 'Île-de-France', width: 120_000, height: 90_000 }).result;
  linkMap(w, { spaceId: region, on: earth, link: { kind: 'part', name: 'The region' } });
  assert.equal(realPlace(w, w.get('map_space', region), engine, Y(1500)), null, 'not placed yet: no real coordinates');
  placeMap(w, region, { lon: 2.5, lat: 48.7, turn: 0 });
  // The town on the region: 10 km east and 15 km north of the region's middle, turned 90°.
  linkMap(w, { spaceId: town, on: region, link: { kind: 'part' } });
  placeMap(w, town, { x: 10_000, y: 15_000, turn: 90 });
  const p = placeOf(w, w.get('map_space', town), engine, Y(1500))!;
  assert.equal(p.flatOn, true);
  assert.deepEqual(toWider(p, 0, 1000).map((v) => Math.round(v)), [11_000, 15_000], 'its north points east on the region');
  assert.deepEqual(fromWider(p, 11_000, 15_000)!.map((v) => Math.round(v)), [0, 1000]);
  assert.deepEqual(atFor(p), { x: 10_000, y: 15_000, turn: 90 });
  const real = realPlace(w, w.get('map_space', town), engine, Y(1500))!;
  assert.equal(real.planet.id, earth);
  assert.equal(real.turn, 90);
  const regionMid: [number, number] = [2.5, 48.7];
  near(metres(regionMid, real.centre), Math.hypot(10_000, 15_000), 2, 'the town\'s middle from the region\'s');
  near(metres(real.toLonLat(0, 0), real.toLonLat(0, 1000)), 1000, 0.5, 'a kilometre is a kilometre');
  near(bearing(real.toLonLat(0, 0), real.toLonLat(0, 1000)), 90, 0.25, 'the town\'s north points east (meridians converge 0.1° over 10 km)');
});

test('GIS exports at the real place: GeoJSON, OpenStreetMap and GeoPackage in degrees where the map sits on the Earth', () => {
  const { w, engine, town } = project();
  placeMap(w, town, { lon: 2.3522, lat: 48.8566, turn: 30 });
  addThings(w, town, [{ kind: 'building', geom: [-10, -10, 10, -10, 10, 10, -10, 10] }, { kind: 'road', props: { cls: 'street' }, geom: [0, 0, 0, 1000] }], 'A town');
  const real = realPlace(w, w.get('map_space', town), engine, Y(1500))!;
  const rc = { planet: real.planet.name, toLonLat: real.toLonLat, centre: real.centre, turn: real.turn };
  // GeoJSON: degrees; the size apart, so the file is not taken back as plan metres.
  const gj = mapGeoJSON(w, engine, town, Y(1500), rc);
  assert.equal(gj.properties.placed_on, 'Earth');
  assert.equal(gj.properties.width_m, undefined);
  assert.deepEqual(gj.properties.size_m, [6000, 4000]);
  const road = gj.features.find((f) => f.properties.kind === 'road')!.geometry!.coordinates as number[][];
  near(metres(road[0] as [number, number], road[1] as [number, number]), 1000, 0.5, 'the street is a kilometre long');
  near(bearing(road[0] as [number, number], road[1] as [number, number]), 30, 0.05, 'and runs as the map is turned');
  // Without: plan metres as before.
  assert.equal(mapGeoJSON(w, engine, town, Y(1500)).properties.width_m, 6000);
  // OpenStreetMap: the nodes at Paris, not at 0, 0.
  const osm = flatOsm(w, town, null, null, rc.toLonLat).text;
  const lat = Number(/<node [^>]*lat="([-\d.]+)"/.exec(osm)![1]);
  near(lat, 48.8566, 0.001, 'an OSM node at Paris');
  assert.match(osm, /<bounds minlat="48\.8/);
  // GeoPackage: written in EPSG:4326.
  const g = flatLayers(w, town, null), dir = mkdtempSync(join(tmpdir(), 'mm-place-')), file = join(dir, 'paris.gpkg');
  try {
    writeGeoPackage(file, g.layers.map((l) => ({ ...l, rows: l.rows.map((r) => { const out: number[] = []; for (let i = 0; i + 1 < r.geom.length; i += 2) out.push(...rc.toLonLat(r.geom[i], r.geom[i + 1])); return { ...r, geom: out }; }) })), 4326);
    const db = new DatabaseSync(file, { readOnly: true });
    const cols = db.prepare('SELECT DISTINCT srs_id FROM gpkg_geometry_columns').all() as Array<{ srs_id: number }>;
    assert.deepEqual(cols.map((c) => c.srs_id), [4326]);
    const box = db.prepare('SELECT min_x, min_y FROM gpkg_contents LIMIT 1').get() as { min_x: number; min_y: number };
    near(box.min_x, 2.35, 0.05, 'the layer\'s box at Paris'); near(box.min_y, 48.85, 0.05, 'the layer\'s box at Paris');
    db.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
