// A GeoPackage written from layers of plain shapes (D427): the file QGIS and other GIS tools open as a database
// of layers. The standard's three tables (the reference systems, the contents, the geometry columns), a table a
// layer with its shapes as the standard's blobs (a short header, then well-known binary), and a spatial index a
// layer (the R-tree extension, with the standard's triggers so that the file stays right when edited elsewhere).
//
// The coordinates are plan metres: the reference system written is a metric one of the file's own (a transverse
// Mercator about latitude 0, longitude 0 with no scaling), so that a GIS tool measures in metres and can lay the
// map beside other data; an invented place lies nowhere on the Earth.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, rmSync } from 'node:fs';

export type GpkgShape = 'POLYGON' | 'LINESTRING' | 'POINT';
export interface GpkgLayerIn {
  name: string; shape: GpkgShape;
  columns: Array<{ name: string; type: 'TEXT' | 'REAL' | 'INTEGER' }>;
  rows: Array<{ geom: number[]; values: Array<string | number | null> }>;
}
export interface GpkgWritten { layers: Array<{ name: string; things: number }>; index: boolean }

export const GPKG_SRS = 100000;
const WKT = 'PROJCS["Map Maker flat map (metres)",GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],'
  + 'PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",0],PARAMETER["central_meridian",0],PARAMETER["scale_factor",1],PARAMETER["false_easting",0],PARAMETER["false_northing",0],'
  + 'UNIT["metre",1],AXIS["Easting",EAST],AXIS["Northing",NORTH]]';
const WGS84 = 'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563,AUTHORITY["EPSG","7030"]],AUTHORITY["EPSG","6326"]],PRIMEM["Greenwich",0,AUTHORITY["EPSG","8901"]],UNIT["degree",0.0174532925199433,AUTHORITY["EPSG","9122"]],AUTHORITY["EPSG","4326"]]';

const q = (name: string) => `"${name.replace(/"/g, '""')}"`;
/** A name a table can bear: no control characters, not one of the standard's own, not twice. */
function tableName(asked: string, taken: Set<string>): string {
  let base = String(asked).replace(/[\u0000-\u001f"'`\\]/g, '').trim().slice(0, 80) || 'layer';
  if (/^(gpkg_|rtree_|sqlite_)/i.test(base)) base = `layer ${base}`;
  let name = base;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`;
  taken.add(name.toLowerCase());
  return name;
}

/** A shape as the standard's blob: "GP", the header (little-endian, with the envelope for lines and areas), then WKB. */
export function gpkgBlob(shape: GpkgShape, geom: number[], srs = GPKG_SRS): { blob: Uint8Array; box: [number, number, number, number] } | null {
  let pts = geom.length >> 1;
  if (shape === 'POINT' ? pts < 1 : shape === 'LINESTRING' ? pts < 2 : pts < 3) return null;
  for (let i = 0; i < pts * 2; i++) if (!Number.isFinite(geom[i])) return null;
  let g = geom;
  if (shape === 'POINT') { g = geom.slice(0, 2); pts = 1; }
  if (shape === 'POLYGON') {
    // (A ring closed, its outside counter-clockwise: as the simple-features standard has it.)
    if (g[0] === g[pts * 2 - 2] && g[1] === g[pts * 2 - 1]) { pts--; if (pts < 3) return null; }
    let area = 0;
    for (let i = 0; i < pts; i++) { const j = (i + 1) % pts; area += g[i * 2] * g[j * 2 + 1] - g[j * 2] * g[i * 2 + 1]; }
    const ring: number[] = [];
    if (area < 0) for (let i = pts - 1; i >= 0; i--) ring.push(g[i * 2], g[i * 2 + 1]); else for (let i = 0; i < pts * 2; i++) ring.push(g[i]);
    ring.push(ring[0], ring[1]);
    g = ring; pts++;
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < pts; i++) { const x = g[i * 2], y = g[i * 2 + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const env = shape !== 'POINT', head = 8 + (env ? 32 : 0);
  const body = 5 + (shape === 'POINT' ? 16 : shape === 'LINESTRING' ? 4 + pts * 16 : 8 + pts * 16);
  const buf = new ArrayBuffer(head + body), v = new DataView(buf);
  v.setUint8(0, 0x47); v.setUint8(1, 0x50); v.setUint8(2, 0); v.setUint8(3, env ? 0x03 : 0x01); v.setInt32(4, srs, true);
  if (env) { v.setFloat64(8, x0, true); v.setFloat64(16, x1, true); v.setFloat64(24, y0, true); v.setFloat64(32, y1, true); }
  let o = head;
  v.setUint8(o, 1); v.setUint32(o + 1, shape === 'POINT' ? 1 : shape === 'LINESTRING' ? 2 : 3, true); o += 5;
  if (shape === 'POLYGON') { v.setUint32(o, 1, true); o += 4; }
  if (shape !== 'POINT') { v.setUint32(o, pts, true); o += 4; }
  for (let i = 0; i < pts * 2; i++) { v.setFloat64(o, g[i], true); o += 8; }
  return { blob: new Uint8Array(buf), box: [x0, y0, x1, y1] };
}

/** Write the layers as a GeoPackage at `file` (a file there before is replaced). */
/** (D643) `srs` 4326: the shapes are longitudes and latitudes (a flat map placed on a planet map); else plan metres. */
export function writeGeoPackage(file: string, layers: GpkgLayerIn[], srs: number = GPKG_SRS): GpkgWritten {
  const srsId = srs === 4326 ? 4326 : GPKG_SRS;
  if (existsSync(file)) rmSync(file);
  const db = new DatabaseSync(file);
  const out: GpkgWritten = { layers: [], index: true };
  try {
    db.exec('PRAGMA application_id = 1196444487; PRAGMA user_version = 10300; PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF;');
    db.exec(`CREATE TABLE gpkg_spatial_ref_sys (srs_name TEXT NOT NULL, srs_id INTEGER NOT NULL PRIMARY KEY, organization TEXT NOT NULL, organization_coordsys_id INTEGER NOT NULL, definition TEXT NOT NULL, description TEXT);
      CREATE TABLE gpkg_contents (table_name TEXT NOT NULL PRIMARY KEY, data_type TEXT NOT NULL, identifier TEXT UNIQUE, description TEXT DEFAULT '', last_change DATETIME NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), min_x DOUBLE, min_y DOUBLE, max_x DOUBLE, max_y DOUBLE, srs_id INTEGER, CONSTRAINT fk_gc_r_srs_id FOREIGN KEY (srs_id) REFERENCES gpkg_spatial_ref_sys(srs_id));
      CREATE TABLE gpkg_geometry_columns (table_name TEXT NOT NULL, column_name TEXT NOT NULL, geometry_type_name TEXT NOT NULL, srs_id INTEGER NOT NULL, z TINYINT NOT NULL, m TINYINT NOT NULL, CONSTRAINT pk_geom_cols PRIMARY KEY (table_name, column_name), CONSTRAINT uk_gc_table_name UNIQUE (table_name), CONSTRAINT fk_gc_tn FOREIGN KEY (table_name) REFERENCES gpkg_contents(table_name), CONSTRAINT fk_gc_srs FOREIGN KEY (srs_id) REFERENCES gpkg_spatial_ref_sys (srs_id));
      CREATE TABLE gpkg_extensions (table_name TEXT, column_name TEXT, extension_name TEXT NOT NULL, definition TEXT NOT NULL, scope TEXT NOT NULL, CONSTRAINT ge_tce UNIQUE (table_name, column_name, extension_name));`);
    const srs = db.prepare('INSERT INTO gpkg_spatial_ref_sys (srs_name, srs_id, organization, organization_coordsys_id, definition, description) VALUES (?, ?, ?, ?, ?, ?)');
    srs.run('Undefined Cartesian SRS', -1, 'NONE', -1, 'undefined', 'undefined Cartesian coordinate reference system');
    srs.run('Undefined geographic SRS', 0, 'NONE', 0, 'undefined', 'undefined geographic coordinate reference system');
    srs.run('WGS 84 geodetic', 4326, 'EPSG', 4326, WGS84, 'longitude/latitude coordinates in decimal degrees on the WGS 84 spheroid');
    srs.run('Map Maker flat map (metres)', GPKG_SRS, 'NONE', GPKG_SRS, WKT, 'plan metres, x east and y north of the map\'s middle; an invented place, laid at latitude 0, longitude 0');
    const taken = new Set<string>();
    for (const l of layers) {
      if (l.shape !== 'POLYGON' && l.shape !== 'LINESTRING' && l.shape !== 'POINT') throw new Error(`Not a shape a layer can have: ${String(l.shape)}`);
      const t = tableName(l.name, taken), seen = new Set(['fid', 'geom']);
      const cols = l.columns.map((c) => {
        let n = String(c.name).replace(/[^\w]/g, '_').slice(0, 60) || 'value';
        while (seen.has(n.toLowerCase())) n += '_';
        seen.add(n.toLowerCase());
        return { name: n, type: c.type === 'REAL' || c.type === 'INTEGER' ? c.type : 'TEXT' };
      });
      db.exec(`CREATE TABLE ${q(t)} (fid INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, geom ${l.shape}${cols.map((c) => `, ${q(c.name)} ${c.type}`).join('')})`);
      let rt = out.index;
      if (rt) try { db.exec(`CREATE VIRTUAL TABLE ${q(`rtree_${t}_geom`)} USING rtree(id, minx, maxx, miny, maxy)`); } catch { rt = out.index = false; }
      const ins = db.prepare(`INSERT INTO ${q(t)} (geom${cols.map((c) => `, ${q(c.name)}`).join('')}) VALUES (?${cols.map(() => ', ?').join('')})`);
      const idx = rt ? db.prepare(`INSERT INTO ${q(`rtree_${t}_geom`)} VALUES (?, ?, ?, ?, ?)`) : null;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, n = 0;
      db.exec('BEGIN');
      for (const r of l.rows) {
        const b = gpkgBlob(l.shape, r.geom, srsId);
        if (!b) continue;
        const values = cols.map((c, i) => { const v = r.values?.[i]; return v === null || v === undefined ? null : c.type === 'TEXT' ? String(v) : typeof v === 'number' && Number.isFinite(v) ? (c.type === 'INTEGER' ? Math.round(v) : v) : null; });
        const id = Number(ins.run(b.blob, ...values).lastInsertRowid);
        idx?.run(id, b.box[0], b.box[2], b.box[1], b.box[3]);
        if (b.box[0] < x0) x0 = b.box[0]; if (b.box[1] < y0) y0 = b.box[1]; if (b.box[2] > x1) x1 = b.box[2]; if (b.box[3] > y1) y1 = b.box[3];
        n++;
      }
      db.exec('COMMIT');
      const box = n ? [x0, y0, x1, y1] : [null, null, null, null];
      db.prepare('INSERT INTO gpkg_contents (table_name, data_type, identifier, description, min_x, min_y, max_x, max_y, srs_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(t, 'features', t, 'written by Map Maker', box[0], box[1], box[2], box[3], srsId);
      db.prepare('INSERT INTO gpkg_geometry_columns (table_name, column_name, geometry_type_name, srs_id, z, m) VALUES (?, ?, ?, ?, 0, 0)').run(t, 'geom', l.shape, srsId);
      if (rt) {
        // (The standard's triggers, made after the rows are in: they call functions that only a GIS tool has.)
        db.prepare('INSERT INTO gpkg_extensions (table_name, column_name, extension_name, definition, scope) VALUES (?, ?, ?, ?, ?)').run(t, 'geom', 'gpkg_rtree_index', 'http://www.geopackage.org/spec120/#extension_rtree', 'write-only');
        const T = q(t), RT = q(`rtree_${t}_geom`), tr = (s: string) => q(`rtree_${t}_geom_${s}`), put = `INSERT OR REPLACE INTO ${RT} VALUES (NEW.fid, ST_MinX(NEW.geom), ST_MaxX(NEW.geom), ST_MinY(NEW.geom), ST_MaxY(NEW.geom))`;
        const full = '(NEW.geom NOTNULL AND NOT ST_IsEmpty(NEW.geom))', empty = '(NEW.geom ISNULL OR ST_IsEmpty(NEW.geom))';
        db.exec(`CREATE TRIGGER ${tr('insert')} AFTER INSERT ON ${T} WHEN ${full} BEGIN ${put}; END;
          CREATE TRIGGER ${tr('update1')} AFTER UPDATE OF geom ON ${T} WHEN OLD.fid = NEW.fid AND ${full} BEGIN ${put}; END;
          CREATE TRIGGER ${tr('update2')} AFTER UPDATE OF geom ON ${T} WHEN OLD.fid = NEW.fid AND ${empty} BEGIN DELETE FROM ${RT} WHERE id = OLD.fid; END;
          CREATE TRIGGER ${tr('update3')} AFTER UPDATE ON ${T} WHEN OLD.fid != NEW.fid AND ${full} BEGIN DELETE FROM ${RT} WHERE id = OLD.fid; ${put}; END;
          CREATE TRIGGER ${tr('update4')} AFTER UPDATE ON ${T} WHEN OLD.fid != NEW.fid AND ${empty} BEGIN DELETE FROM ${RT} WHERE id IN (OLD.fid, NEW.fid); END;
          CREATE TRIGGER ${tr('delete')} AFTER DELETE ON ${T} WHEN old.geom NOT NULL BEGIN DELETE FROM ${RT} WHERE id = OLD.fid; END;`);
      }
      out.layers.push({ name: t, things: n });
    }
  } finally { db.close(); }
  return out;
}
