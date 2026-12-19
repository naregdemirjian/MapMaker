// A flat map as the layers of a GeoPackage (D427), for QGIS and other GIS tools: each kind a layer under its own
// name ("Buildings: Hall", "Lines: Street", "Areas: Park"), with its things' own numbers as columns (height,
// floors, width, level, the years built and gone); lakes, rivers, names, symbols, and the ground's contours of the
// year. Plan metres, x east and y north of the map's middle. Only what stands in the year asked and is shown.
// The file itself is written by the server (`src/server/gpkg.ts`): a GeoPackage is a database.
import type { World } from '../world-model/world.ts';
import { flatOf, flatIn, eachThingIn, shownThing, standsIn, fieldUnit, type Thing } from './flat.ts';
import { useKinds, roadClass, coverOf, buildingClass, heightOf, levelOf } from './flat-kinds.ts';
import { heightsOf, contourLines, contourIntervalOf } from './flat-ground.ts';

export type GpkgShape = 'POLYGON' | 'LINESTRING' | 'POINT';
export type GpkgValue = string | number | null;
export interface GpkgLayer {
  name: string; shape: GpkgShape;
  columns: Array<{ name: string; type: 'TEXT' | 'REAL' | 'INTEGER' }>;
  /** Each thing: its corners (x, y, x, y…; a polygon's ring not closed, a point's one pair), then a value a column. */
  rows: Array<{ geom: number[]; values: GpkgValue[] }>;
}
export interface FlatGpkg { layers: GpkgLayer[]; things: number; buildings: number; lines: number; areas: number; waters: number; contours: number }
/** The most things written into one file (the whole is sent to the server in one piece). */
export const GPKG_MOST = 600_000;

const T = (name: string) => ({ name, type: 'TEXT' as const }), R = (name: string) => ({ name, type: 'REAL' as const }), I = (name: string) => ({ name, type: 'INTEGER' as const });
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const cm = (v: number) => Math.round(v * 100) / 100;

/**
 * The flat map as it stands in a year (null: every year's things), as a GeoPackage's layers; with `box` (plan metres)
 * only the things and the contours that meet it.
 */
export function flatLayers(world: World, spaceId: string, year: number | null, box: readonly [number, number, number, number] | null = null): FlatGpkg {
  useKinds(world);
  const sp = world.get('map_space', spaceId), f = flatIn(flatOf(sp), year);
  if (!sp || !f) throw new Error('That is not a flat map.');
  const level = new Map(f.levels.map((l) => [l.id, l])), layerName = new Map(f.layers.map((l) => [l.id, l.name]));
  const by = new Map<string, GpkgLayer>();
  const layer = (name: string, shape: GpkgShape, columns: GpkgLayer['columns']) => { let l = by.get(name); if (!l) by.set(name, (l = { name, shape, columns, rows: [] })); return l; };
  const out: FlatGpkg = { layers: [], things: 0, buildings: 0, lines: 0, areas: 0, waters: 0, contours: 0 };
  const built = (t: Thing) => num(t.props.built), gone = (t: Thing) => num(t.props.gone), name = (t: Thing) => t.name || null;
  const add = (l: GpkgLayer, t: Thing, values: GpkgValue[]) => {
    if (++out.things > GPKG_MOST) throw new Error(`This map has more than ${GPKG_MOST.toLocaleString('en')} things to write: too many for one GeoPackage from here. Tick “Only the part of the map in view” (zoom in to the part first), or hide layers you do not need, and export again.`);
    l.rows.push({ geom: t.geom.map(cm), values });
  };
  eachThingIn(world, spaceId, box, (t: Thing) => {
    if (!shownThing(f, t) || !standsIn(t, year)) return;
    const lv = level.get(levelOf(f, t)), g = t.geom, on = layerName.get(t.layer) ?? null;
    if (t.kind === 'building' && g.length >= 6) {
      const k = buildingClass(t.props.cls), floors = num(t.props.floors) ?? num((k as { floors?: number }).floors);
      out.buildings++;
      add(layer(`Buildings: ${k.name}`, 'POLYGON', [T('name'), T('kind'), R('height_m'), I('floors'), T('level'), R('level_m'), I('built'), I('gone'), T('layer')]), t,
        [name(t), k.name, heightOf(t), floors, lv?.name ?? null, lv?.z ?? 0, built(t), gone(t), on]);
    } else if (t.kind === 'road' && g.length >= 4) {
      const k = roadClass(t.props.cls);
      out.lines++;
      add(layer(`Lines: ${k.name}`, 'LINESTRING', [T('name'), T('kind'), R('width_m'), R('height_m'), T('level'), R('level_m'), I('built'), I('gone'), T('layer')]), t,
        [name(t), k.name, num(t.props.width) ?? k.width, heightOf(t), lv?.name ?? null, lv?.z ?? 0, built(t), gone(t), on]);
    } else if (t.kind === 'area' && g.length >= 6) {
      const k = coverOf(t.props.cover);
      out.areas++;
      add(layer(`Areas: ${k.name}`, 'POLYGON', [T('name'), T('kind'), I('built'), I('gone'), T('layer')]), t, [name(t), k.name, built(t), gone(t), on]);
    } else if (t.kind === 'lake' && g.length >= 6) {
      out.waters++;
      add(layer('Water: Lakes', 'POLYGON', [T('name'), I('built'), I('gone'), T('layer')]), t, [name(t), built(t), gone(t), on]);
    } else if (t.kind === 'river' && g.length >= 4) {
      out.waters++;
      add(layer('Water: Rivers', 'LINESTRING', [T('name'), R('width_source_m'), R('width_mouth_m'), I('built'), I('gone'), T('layer')]), t, [name(t), num(t.props.source), num(t.props.mouth), built(t), gone(t), on]);
    } else if (t.kind === 'name' && g.length >= 2 && t.name) {
      add(layer('Names', 'POINT', [T('name'), T('kind'), T('layer')]), t, [t.name, typeof t.props.cls === 'string' ? t.props.cls : null, on]);
    } else if (t.kind === 'symbol' && g.length >= 2) {
      add(layer('Symbols', 'POINT', [T('name'), T('symbol'), I('built'), I('gone'), T('layer')]), t, [name(t), typeof t.props.sym === 'string' ? t.props.sym : null, built(t), gone(t), on]);
    }
  });
  // The ground of the year: its contours, each with its height, and the shore as the contour at the sea's level.
  const hs = f.ground ? heightsOf(world, spaceId, year) : null;
  if (hs && f.ground && hs.max - hs.min > 0.01) {
    const g = f.ground, interval = contourIntervalOf(g, hs, fieldUnit(f.unit).metres); // (D620: the map's lines; heights kept in metres)
    const l = layer('Ground: Contours', 'LINESTRING', [R('height_m'), I('below_sea')]);
    for (const c of contourLines(hs, interval, Math.max(1, Math.ceil(Math.max(hs.cols, hs.rows) / 2000)))) for (const line of c.lines) {
      if (line.length < 4) continue;
      if (box) { let any = false; for (let i = 0; i + 1 < line.length && !any; i += 2) any = line[i] >= box[0] && line[i] <= box[2] && line[i + 1] >= box[1] && line[i + 1] <= box[3]; if (!any) continue; }
      out.contours++;
      l.rows.push({ geom: line.map(cm), values: [c.level, c.level < g.sea ? 1 : 0] });
    }
    if (!l.rows.length) by.delete(l.name);
  }
  if (!out.things && !out.contours) throw new Error('Nothing on this map to write: no building, line, area, water, name or ground that is shown.');
  out.layers = [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
