// A flat map as a GeoPackage (D427): its layers by kind, and the file read back as the database it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, addLevel, type NewThing } from '../src/domain/flat.ts';
import { applyRecipe, sculptGround } from '../src/domain/flat-ground.ts';
import { flatLayers } from '../src/domain/flat-gpkg.ts';
import { addKind } from '../src/domain/flat-kinds.ts';
import { writeGeoPackage, gpkgBlob, GPKG_SRS } from '../src/server/gpkg.ts';

const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];
const THINGS: NewThing[] = [
  { kind: 'building', name: 'The hall', props: { cls: 'hall', height: 20 }, geom: rect(0, 0, 10, 10) },
  { kind: 'building', props: { cls: 'house' }, geom: [30, 0, 30, 10, 40, 10, 40, 5, 35, 5, 35, 0] }, // clockwise, an L
  { kind: 'building', props: { cls: 'house', floors: 3, built: 1900 }, geom: rect(60, 0, 70, 10) },
  { kind: 'road', name: 'High Street', props: { cls: 'street', straight: true }, geom: [-50, -20, 100, -20] },
  { kind: 'road', props: { cls: 'wall', height: 6 }, geom: [-50, 40, 0, 40, 0, 80] },
  { kind: 'area', props: { cover: 'park' }, geom: rect(-80, -80, -40, -40) },
  { kind: 'lake', name: 'The pond', props: {}, geom: rect(50, 50, 80, 80) },
  { kind: 'river', props: { source: 2, mouth: 9 }, geom: [-150, 150, -100, 100, -90, 20] },
  { kind: 'name', name: 'Old Town', props: { cls: 'district' }, geom: [5, 5] },
];
function town(ground: boolean) {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Town', width: 400, height: 400, ground }).result;
  if (ground) applyRecipe(w, sp, 'hills', 2, 30);
  addThings(w, sp, THINGS, 'A town');
  return { w, sp };
}
/** A shape's blob read back: the header's reference system and envelope, the WKB's kind and corners. */
function read(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), env = (v.getUint8(3) >> 1) & 7;
  assert.equal(String.fromCharCode(v.getUint8(0), v.getUint8(1)), 'GP');
  let o = 8 + (env ? 32 : 0);
  assert.equal(v.getUint8(o), 1, 'little-endian WKB');
  const kind = v.getUint32(o + 1, true); o += 5;
  if (kind === 3) { assert.equal(v.getUint32(o, true), 1, 'one ring'); o += 4; }
  const n = kind === 1 ? 1 : v.getUint32(o, true); if (kind !== 1) o += 4;
  const pts: number[] = [];
  for (let i = 0; i < n * 2; i++) pts.push(v.getFloat64(o + i * 8, true));
  assert.equal(o + n * 16, b.byteLength, 'nothing after the shape');
  return { srs: v.getInt32(4, true), box: env ? [v.getFloat64(8, true), v.getFloat64(16, true), v.getFloat64(24, true), v.getFloat64(32, true)] : null, kind, pts };
}

test('a flat map\'s layers for a GeoPackage: each kind under its name, its numbers as columns, by year', () => {
  const { w, sp } = town(false);
  const bridge = addLevel(w, sp, 'The bridge', 8).result;
  addThings(w, sp, [{ kind: 'road', props: { cls: 'street', lvl: bridge }, geom: [0, -100, 0, -60] }], 'A bridge');
  const g = flatLayers(w, sp, 1950);
  assert.deepEqual(g.layers.map((l) => `${l.name} ${l.shape} ${l.rows.length}`), ['Areas: Park POLYGON 1', 'Buildings: Hall POLYGON 1', 'Buildings: House POLYGON 2', 'Lines: Street LINESTRING 2', 'Lines: Wall LINESTRING 1', 'Names POINT 1', 'Water: Lakes POLYGON 1', 'Water: Rivers LINESTRING 1']);
  assert.deepEqual([g.things, g.buildings, g.lines, g.areas, g.waters, g.contours], [10, 3, 3, 1, 2, 0]);
  const col = (layer: string, name: string) => { const l = g.layers.find((x) => x.name === layer)!, i = l.columns.findIndex((c) => c.name === name); assert.ok(i >= 0, name); return l.rows.map((r) => r.values[i]); };
  assert.deepEqual(col('Buildings: Hall', 'name'), ['The hall']);
  assert.deepEqual(col('Buildings: Hall', 'height_m'), [20]);
  assert.deepEqual(col('Buildings: House', 'floors').filter((v) => v === 3).length, 1);
  assert.deepEqual(col('Buildings: House', 'built').sort(), [1900, null]);
  assert.deepEqual(col('Lines: Wall', 'height_m'), [6]);
  assert.deepEqual(col('Lines: Street', 'level').sort(), ['The bridge', null]);
  assert.deepEqual(col('Lines: Street', 'level_m').sort(), [0, 8]);
  assert.deepEqual(col('Water: Rivers', 'width_mouth_m'), [9]);
  // Kinds of the user's own: layers under their names.
  const yard = addKind(w, 'building', 'Shipyard shed', { settings: { height: 14 } }).result, quay = addKind(w, 'road', 'Quay').result;
  addThings(w, sp, [{ kind: 'building', props: { cls: yard }, geom: rect(100, 100, 140, 120) }, { kind: 'road', props: { cls: quay }, geom: [100, 90, 160, 90] }], 'A yard');
  const own = flatLayers(w, sp, 1950);
  assert.ok(own.layers.some((l) => l.name === 'Buildings: Shipyard shed' && l.rows.length === 1 && l.rows[0].values[2] === 14));
  assert.ok(own.layers.some((l) => l.name === 'Lines: Quay' && l.rows.length === 1));
  // In 1850 the house built in 1900 is not there.
  assert.equal(flatLayers(w, sp, 1850).layers.find((l) => l.name === 'Buildings: House')!.rows.length, 1);
  assert.equal(flatLayers(w, sp, null).things, 12);
});

test('the GeoPackage file: the standard\'s tables, a table a layer, shapes that read back, a spatial index', () => {
  const { w, sp } = town(true);
  sculptGround(w, sp, { brush: 'raise', points: [[0, 0]], radius: 120, strength: 40, from: 1900 });
  const g = flatLayers(w, sp, 1950), dir = mkdtempSync(join(tmpdir(), 'mm-gpkg-')), file = join(dir, 'town.gpkg');
  try {
    assert.ok(g.contours > 3 && g.layers.some((l) => l.name === 'Ground: Contours'));
    assert.ok(flatLayers(w, sp, 1850).contours !== g.contours || JSON.stringify(flatLayers(w, sp, 1850).layers.at(-1)) !== JSON.stringify(g.layers.at(-1)), 'the contours are of the year\'s ground');
    const wrote = writeGeoPackage(file, g.layers);
    assert.equal(wrote.index, true);
    assert.deepEqual(wrote.layers.map((l) => l.name), g.layers.map((l) => l.name));
    assert.ok(statSync(file).size > 10_000);
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      assert.equal((db.prepare('PRAGMA application_id').get() as { application_id: number }).application_id, 0x47504b47);
      assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 10300);
      const contents = db.prepare('SELECT table_name, data_type, srs_id, min_x, min_y, max_x, max_y FROM gpkg_contents ORDER BY table_name').all() as Array<Record<string, unknown>>;
      assert.deepEqual(contents.map((c) => c.table_name), g.layers.map((l) => l.name).sort());
      assert.ok(contents.every((c) => c.data_type === 'features' && c.srs_id === GPKG_SRS));
      const hall = contents.find((c) => c.table_name === 'Buildings: Hall')!;
      assert.deepEqual([hall.min_x, hall.min_y, hall.max_x, hall.max_y], [0, 0, 10, 10]);
      const cols = db.prepare('SELECT table_name, column_name, geometry_type_name, srs_id, z, m FROM gpkg_geometry_columns').all() as Array<Record<string, unknown>>;
      assert.equal(cols.length, g.layers.length);
      assert.equal(cols.find((c) => c.table_name === 'Lines: Street')!.geometry_type_name, 'LINESTRING');
      assert.ok((db.prepare('SELECT definition FROM gpkg_spatial_ref_sys WHERE srs_id = ?').get(GPKG_SRS) as { definition: string }).definition.includes('UNIT["metre",1]'));
      assert.equal((db.prepare('SELECT count(*) n FROM gpkg_spatial_ref_sys WHERE srs_id IN (-1, 0, 4326)').get() as { n: number }).n, 3);
      // A house (drawn clockwise): its ring closed and turned counter-clockwise, its envelope, its columns.
      const houses = db.prepare('SELECT fid, geom, kind, floors, built FROM "Buildings: House" ORDER BY fid').all() as Array<{ fid: number; geom: Uint8Array; kind: string; floors: number | null; built: number | null }>;
      assert.equal(houses.length, 2);
      const l = read(houses[0].geom);
      assert.deepEqual([l.srs, l.kind, l.pts.length], [GPKG_SRS, 3, 14]);
      assert.deepEqual(l.pts.slice(0, 2), l.pts.slice(-2), 'closed');
      let area = 0; for (let i = 0; i + 3 < l.pts.length; i += 2) area += l.pts[i] * l.pts[i + 3] - l.pts[i + 2] * l.pts[i + 1];
      assert.equal(area / 2, 75, 'counter-clockwise, 75 m²');
      assert.deepEqual(l.box, [30, 40, 0, 10]);
      assert.deepEqual([houses[1].kind, houses[1].floors, houses[1].built], ['House', 3, 1900]);
      const street = read((db.prepare('SELECT geom FROM "Lines: Street"').get() as { geom: Uint8Array }).geom);
      assert.deepEqual([street.kind, street.pts], [2, [-50, -20, 100, -20]]);
      const nm = db.prepare('SELECT geom, name FROM "Names"').get() as { geom: Uint8Array; name: string };
      assert.deepEqual([read(nm.geom).kind, read(nm.geom).pts, read(nm.geom).box, nm.name], [1, [5, 5], null, 'Old Town']);
      // The spatial index: a row a shape, found by a box; the standard's triggers and its entry.
      assert.equal((db.prepare('SELECT count(*) n FROM "rtree_Buildings: House_geom"').get() as { n: number }).n, 2);
      assert.deepEqual((db.prepare('SELECT id FROM "rtree_Buildings: House_geom" WHERE minx <= 65 AND maxx >= 65 AND miny <= 5 AND maxy >= 5').all() as Array<{ id: number }>).map((r) => r.id), [houses[1].fid]);
      assert.equal((db.prepare("SELECT count(*) n FROM gpkg_extensions WHERE extension_name = 'gpkg_rtree_index'").get() as { n: number }).n, g.layers.length);
      assert.equal((db.prepare("SELECT count(*) n FROM sqlite_master WHERE type = 'trigger'").get() as { n: number }).n, g.layers.length * 6);
      const contour = db.prepare('SELECT geom, height_m FROM "Ground: Contours" LIMIT 1').get() as { geom: Uint8Array; height_m: number };
      assert.ok(read(contour.geom).kind === 2 && Number.isFinite(contour.height_m));
    } finally { db.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('shapes that cannot be written are left out, names of layers made safe', () => {
  assert.equal(gpkgBlob('POLYGON', [0, 0, 1, 1]), null);
  assert.equal(gpkgBlob('LINESTRING', [0, 0]), null);
  assert.equal(gpkgBlob('POINT', [NaN, 0]), null);
  const dir = mkdtempSync(join(tmpdir(), 'mm-gpkg-')), file = join(dir, 'x.gpkg');
  try {
    const wrote = writeGeoPackage(file, [
      { name: 'gpkg_contents', shape: 'POINT', columns: [{ name: 'a b', type: 'TEXT' }, { name: 'fid', type: 'INTEGER' }], rows: [{ geom: [1, 2], values: ['x', 7.6] }, { geom: [], values: [] }] },
      { name: 'Lines: "Quay"', shape: 'LINESTRING', columns: [], rows: [{ geom: [0, 0, 5, 5], values: [] }] },
      { name: 'lines: quay', shape: 'LINESTRING', columns: [], rows: [] },
    ]);
    assert.deepEqual(wrote.layers, [{ name: 'layer gpkg_contents', things: 1 }, { name: 'Lines: Quay', things: 1 }, { name: 'lines: quay 2', things: 0 }]);
    const db = new DatabaseSync(file, { readOnly: true });
    try { assert.deepEqual({ ...(db.prepare('SELECT a_b, fid_ FROM "layer gpkg_contents"').get() as object) }, { a_b: 'x', fid_: 8 }); } finally { db.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
