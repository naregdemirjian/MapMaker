// Bringing in (the flat maps' later list, step 2): GeoJSON, DXF, SVG and PSD files as things of a flat map. A file is
// read into layers of shapes (lines, areas, points, text, pictures) in its own units; a window shows what each layer
// becomes, by its name ("Roads" → roads, the user's kinds by name, the rest → a new layer), all of it the user's to
// change; then everything comes in as one undo step. The app's own files come back in place: its GeoJSON by its plan
// metres, its SVG and PSD by the where-file sent beside them. Other files are fitted to the view, their size editable.
// What came from the map itself (a sent layer, a thing already on it) is left out at first.
import { Tx, newId, type World } from '../world-model/world.ts';
import { flatOf, groupName, KIND_GROUP, PACKED_KINDS, type FlatGroup, type FlatKind, type FlatLayer, type FlatSettings, type NewThing } from './flat.ts';
import { addPacked } from './flat-chunks.ts';
import { sizeForMap, type Kinds } from './flat-kinds.ts';
import { worldSettings } from '../world-model/world-settings.ts';
import type { RowDiff } from '../world-model/schema.ts';
import { readSvg } from './bring-svg.ts';
import { readDxf, isBinaryDxf, BINARY_REFUSED } from './bring-dxf.ts';
import { fromWider, EARTH_RADIUS_M } from './map-place.ts';

// ------------------------------------------------------------------------------------------------ what a file holds

export type ShapeType = 'line' | 'area' | 'point' | 'text' | 'picture';
export interface BroughtPicture {
  /** Its size in the file's units, and how far it is turned (degrees clockwise). */
  w: number; h: number; rot?: number;
  /** Where its pixels are: a data address (SVG), or pixels (PSD, straight RGBA, pw × ph). */
  href?: string; data?: Uint8ClampedArray; pw?: number; ph?: number;
  opacity?: number; blend?: string;
  /** The project's file once it is added (set by the page before bringing in). */
  file?: string;
}
export interface BroughtShape {
  type: ShapeType;
  /** x, y pairs in the file's units, y pointing up (north). A picture's: its middle. */
  pts: number[];
  /** A name (a feature's), or the words of a text. */
  name?: string;
  /** A line's drawn width, or a text's height, in the file's units. */
  width?: number; size?: number;
  pic?: BroughtPicture;
  /** The app's own GeoJSON: what the thing was, its settings, its layer's name and its id. */
  kind?: FlatKind; props?: Record<string, unknown>; layer?: string; id?: string;
}
export interface BroughtLayer { name: string; shapes: BroughtShape[]; hidden?: boolean }
export interface Where { tl: [number, number]; mpp: number; map: string; layers: string[]; pixels?: [number, number] }
export interface Brought {
  format: 'geojson' | 'dxf' | 'svg' | 'psd';
  file: string;
  /**
   * How its coordinates are known. 'plan': plan metres of a map made with Map Maker (it comes back in place).
   * 'metres': true metres (a GeoJSON in degrees, turned into metres round its middle, or one in metres already).
   * 'units': a drawing's own units (`unitMetres` metres each, when the file says).
   */
  frame: 'plan' | 'metres' | 'units';
  layers: BroughtLayer[];
  /** What was left out while reading, for people ("3 hatches with curved outlines left out"). */
  notes: string[];
  /** Made with Map Maker: the map's name. */
  ownMap?: string;
  /** A where-file beside it (SVG, PSD): which plan metres its pixels show. */
  where?: Where;
  unitMetres?: number; unitName?: string;
  /** A picture's or drawing's size in pixels (its own width and height). */
  pixels?: [number, number];
}

/** Reads a file by its name and bytes. A binary DXF and anything not understood are refused in plain words. */
export function readBrought(name: string, bytes: Uint8Array, radiusOf?: (planet: string) => number | null): Brought {
  const ext = (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toLowerCase();
  const text = () => decode(bytes);
  if (ext === 'dxf') { if (isBinaryDxf(bytes)) throw new Error(BINARY_REFUSED); return readDxf(text(), name); }
  if (ext === 'svg') return readSvg(text(), name);
  if (ext === 'geojson' || ext === 'json') return readGeoJSON(text(), name, radiusOf);
  throw new Error(`Map Maker brings in GeoJSON, DXF, SVG and PSD files; "${name}" is none of these.`);
}
/** UTF-8, or Windows' Latin letters for an older file that is not UTF-8. */
function decode(bytes: Uint8Array): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, ''); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

// ------------------------------------------------------------------------------------------------ GeoJSON

const FLAT_KINDS = Object.keys(KIND_GROUP) as FlatKind[];
const OSM_KEYS = ['building', 'highway', 'railway', 'waterway', 'natural', 'landuse', 'leisure', 'amenity', 'place', 'barrier', 'water', 'aeroway'];
const OSM_LAYER = new RegExp(`^(${OSM_KEYS.join('|')})(: .*)?$`);
/** A layer's name for a feature that names none, by the tags OpenStreetMap's files carry ("highway: residential"). */
function osmLayer(p: Record<string, unknown>): string {
  for (const k of OSM_KEYS) { const v = p[k]; if (typeof v === 'string' && v) return k === 'building' && v === 'yes' ? 'building' : `${k}: ${v}`; }
  return '';
}

/** A GeoJSON file's features as shapes, layer by layer (its `layer` property, else its tags, else the file's name). */
export function readGeoJSON(text: string, name: string, radiusOf?: (planet: string) => number | null): Brought {
  let doc: unknown;
  try { doc = JSON.parse(text); } catch { throw new Error(`"${name}" is not a GeoJSON file (it cannot be read as JSON).`); }
  const d = doc as { type?: string; features?: unknown[]; properties?: Record<string, unknown> };
  const feats: Array<{ geometry: unknown; properties: Record<string, unknown> }> = [];
  const take = (x: unknown) => {
    const o = x as { type?: string; geometry?: unknown; properties?: unknown; features?: unknown[] };
    if (!o || typeof o !== 'object') return;
    if (o.type === 'FeatureCollection' && Array.isArray(o.features)) o.features.forEach(take);
    else if (o.type === 'Feature') feats.push({ geometry: o.geometry, properties: (o.properties && typeof o.properties === 'object' ? o.properties : {}) as Record<string, unknown> });
    else if (typeof o.type === 'string') feats.push({ geometry: o, properties: {} });
  };
  take(doc);
  if (!feats.length && d?.type !== 'FeatureCollection') throw new Error(`"${name}" is not a GeoJSON file (no features in it).`);
  // (D647) Ours written at its real place (D643): degrees on its planet round its middle, turned as placed; back to its
  // plan metres exactly (the planet's radius by its name, `radiusOf`; else the Earth's).
  const pr = d?.properties, mid = pr?.middle;
  const real = pr?.made_by === 'Map Maker' && typeof pr.placed_on === 'string' && Array.isArray(mid) && Number.isFinite(mid[0]) && Number.isFinite(mid[1]) && Array.isArray(pr.size_m)
    ? { flatOn: false, c: [Number(mid[0]), Number(mid[1])] as [number, number], turn: Number(pr.turn_degrees) || 0, R: radiusOf?.(pr.placed_on as string) ?? EARTH_RADIUS_M } : null;
  const own = d?.properties?.made_by === 'Map Maker' && (typeof d.properties.width_m === 'number' || !!real);
  const layers = new Map<string, BroughtLayer>();
  let holes = 0, odd = 0;
  const base = name.replace(/\.[^.]+$/, '');
  for (const f of feats) {
    const p = f.properties;
    const lname = (typeof p.layer === 'string' && p.layer) || (own && typeof p.group === 'string' ? groupName(p.group as FlatGroup) : '') || osmLayer(p) || base;
    let l = layers.get(lname);
    if (!l) layers.set(lname, (l = { name: lname, shapes: [] }));
    const nm = [p.name, p.NAME, p.Name].find((v) => typeof v === 'string' && v.trim()) as string | undefined;
    const extra: Partial<BroughtShape> = {};
    if (nm) extra.name = nm.trim().slice(0, 200);
    if (own && FLAT_KINDS.includes(p.kind as FlatKind)) {
      const { layer: _l, group: _g, kind: _k, id: _i, name: _n, symbol, ...rest } = p;
      void _l; void _g; void _k; void _i; void _n;
      Object.assign(extra, { kind: p.kind as FlatKind, props: { ...rest, ...(symbol ? { sym: symbol } : {}) }, layer: lname, ...(typeof p.id === 'string' ? { id: p.id } : {}) });
    } else if (own && typeof p.id === 'string') extra.id = p.id;
    const geom = (g: unknown) => {
      const o = g as { type?: string; coordinates?: unknown; geometries?: unknown[] };
      if (!o || typeof o !== 'object') return;
      const pt = (c: unknown): number[] | null => (Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]) ? [Number(c[0]), Number(c[1])] : null);
      const line = (c: unknown): number[] => (Array.isArray(c) ? c.map(pt).filter((x): x is number[] => !!x).flat() : []);
      const ring = (c: unknown): number[] => { const g2 = line(c); if (g2.length >= 8 && g2[0] === g2[g2.length - 2] && g2[1] === g2[g2.length - 1]) g2.length -= 2; return g2; };
      const poly = (c: unknown) => { if (!Array.isArray(c) || !c.length) return; const r = ring(c[0]); holes += c.length - 1; if (r.length >= 6) l!.shapes.push({ type: 'area', pts: r, ...extra }); };
      switch (o.type) {
        case 'Point': { const q = pt(o.coordinates); if (q) l!.shapes.push({ type: 'point', pts: q, ...extra }); break; }
        case 'MultiPoint': for (const c of (o.coordinates as unknown[]) ?? []) { const q = pt(c); if (q) l!.shapes.push({ type: 'point', pts: q, ...extra }); } break;
        case 'LineString': { const g2 = line(o.coordinates); if (g2.length >= 4) l!.shapes.push({ type: 'line', pts: g2, ...extra }); break; }
        case 'MultiLineString': for (const c of (o.coordinates as unknown[]) ?? []) { const g2 = line(c); if (g2.length >= 4) l!.shapes.push({ type: 'line', pts: g2, ...extra }); } break;
        case 'Polygon': poly(o.coordinates); break;
        case 'MultiPolygon': for (const c of (o.coordinates as unknown[]) ?? []) poly(c); break;
        case 'GeometryCollection': for (const x of o.geometries ?? []) geom(x); break;
        default: odd++;
      }
    };
    geom(f.geometry);
  }
  const out: Brought = { format: 'geojson', file: name, frame: own ? 'plan' : 'units', layers: [...layers.values()].filter((l) => l.shapes.length), notes: [] };
  if (real) for (const l of out.layers) for (const sh of l.shapes) for (let i = 0; i + 1 < sh.pts.length; i += 2) {
    const q = fromWider(real, sh.pts[i], sh.pts[i + 1]) ?? [0, 0];
    sh.pts[i] = Math.round(q[0] * 1000) / 1000; sh.pts[i + 1] = Math.round(q[1] * 1000) / 1000;
  }
  if (holes) out.notes.push(`${holes.toLocaleString('en')} holes in areas left out (a map's areas have none)`);
  if (odd) out.notes.push(`${odd.toLocaleString('en')} features without a shape left out`);
  if (own) { out.ownMap = String(d.properties!.map ?? ''); return out; }
  // Degrees (longitude, latitude, as GeoJSON should be): turned into metres east and north of the middle, true to size.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const l of out.layers) for (const s of l.shapes) for (let i = 0; i + 1 < s.pts.length; i += 2) { x0 = Math.min(x0, s.pts[i]); x1 = Math.max(x1, s.pts[i]); y0 = Math.min(y0, s.pts[i + 1]); y1 = Math.max(y1, s.pts[i + 1]); }
  if (x0 >= -180 && x1 <= 180 && y0 >= -90 && y1 <= 90) {
    const R = 6371008.8, lon0 = (x0 + x1) / 2, lat0 = (y0 + y1) / 2, kx = R * Math.cos((lat0 * Math.PI) / 180) * (Math.PI / 180), ky = R * (Math.PI / 180);
    for (const l of out.layers) for (const s of l.shapes) for (let i = 0; i + 1 < s.pts.length; i += 2) { s.pts[i] = (s.pts[i] - lon0) * kx; s.pts[i + 1] = (s.pts[i + 1] - lat0) * ky; }
    out.frame = 'metres';
  } else { out.frame = 'metres'; }
  out.unitMetres = 1;
  return out;
}

// ------------------------------------------------------------------------------------------------ the where-file, PSD

/** A where-file sent beside a picture or drawing (D384), read; null when it is not one. */
export function readWhere(text: string): Where | null {
  try {
    const w = JSON.parse(text) as { made_with?: string; top_left_corner_m?: number[]; metres_per_pixel?: number; map?: string; layers?: Array<{ group?: string; name?: string }>; pixels?: number[] };
    if (w.made_with !== 'Map Maker' || !Array.isArray(w.top_left_corner_m) || !(Number(w.metres_per_pixel) > 0)) return null;
    return {
      tl: [Number(w.top_left_corner_m[0]), Number(w.top_left_corner_m[1])], mpp: Number(w.metres_per_pixel), map: String(w.map ?? ''),
      layers: (w.layers ?? []).map((l) => `${l.group ?? ''} › ${l.name ?? ''}`),
      ...(Array.isArray(w.pixels) ? { pixels: [Number(w.pixels[0]), Number(w.pixels[1])] as [number, number] } : {}),
    };
  } catch { return null; }
}

/** A PSD layer as ag-psd reads it (only what is used here). */
export interface PsdNode { name?: string; hidden?: boolean; opacity?: number; blendMode?: string; left?: number; top?: number; right?: number; bottom?: number; imageData?: { width: number; height: number; data: Uint8ClampedArray }; children?: PsdNode[] }
const BLENDS: Record<string, string> = { multiply: 'multiply', screen: 'screen', overlay: 'overlay', darken: 'darken', lighten: 'lighten', 'soft light': 'soft-light', 'hard light': 'hard-light', 'color burn': 'color-burn', 'color dodge': 'color-dodge' };
/**
 * A PSD (as ag-psd reads it, with its pixels) as pictures: each layer with pixels a picture at its place, in a layer
 * named by its folders and its own name ("Roads › Roads and streets", as Send to… writes them).
 */
export function psdBrought(psd: { width: number; height: number; children?: PsdNode[] }, name: string): Brought {
  const layers: BroughtLayer[] = [];
  let empty = 0;
  const visit = (n: PsdNode, path: string[], hidden: boolean) => {
    const label = (n.name ?? '').trim() || `Layer ${layers.length + 1}`;
    if (n.children) { for (const k of n.children) visit(k, [...path, label], hidden || !!n.hidden); return; }
    const id = n.imageData, l = n.left ?? 0, t = n.top ?? 0;
    if (!id || !id.width || !id.height || !hasPixels(id.data)) { empty++; return; }
    const w = id.width, h = id.height;
    layers.push({
      name: [...path, label].join(' › '), hidden: hidden || !!n.hidden,
      // (y turned up: the picture's top is north.)
      shapes: [{ type: 'picture', pts: [l + w / 2, -(t + h / 2)], pic: { w, h, rot: 0, data: id.data, pw: w, ph: h, opacity: n.opacity ?? 1, blend: BLENDS[n.blendMode ?? ''] ?? 'source-over' } }],
    });
  };
  for (const k of psd.children ?? []) visit(k, [], false);
  return { format: 'psd', file: name, frame: 'units', layers, notes: empty ? [`${empty} layers without pixels left out`] : [], pixels: [psd.width, psd.height] };
}
const hasPixels = (d: Uint8ClampedArray) => { for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; };

/** A where-file joined to the picture or drawing it was sent with: it then comes back in place. */
export function withWhere(b: Brought, w: Where): Brought { return { ...b, where: w, ownMap: b.ownMap ?? w.map }; }

// ------------------------------------------------------------------------------------------------ where it lands

/** Where a file's shapes land: plan x = ox + k * x, y = oy + k * y. */
export interface Placement { k: number; ox: number; oy: number }
export type Box = [number, number, number, number];

/** The box round everything in a file (its own units). */
export function broughtBox(b: Brought): Box | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of b.layers) for (const s of l.shapes) {
    const pw = s.pic ? s.pic.w / 2 : 0, ph = s.pic ? s.pic.h / 2 : 0;
    for (let i = 0; i + 1 < s.pts.length; i += 2) { x0 = Math.min(x0, s.pts[i] - pw); x1 = Math.max(x1, s.pts[i] + pw); y0 = Math.min(y0, s.pts[i + 1] - ph); y1 = Math.max(y1, s.pts[i + 1] + ph); }
  }
  return x0 <= x1 ? [x0, y0, x1, y1] : null;
}
/** In place, when the file says where (the app's own GeoJSON, a picture or drawing with its where-file); else null. */
export function exactPlace(b: Brought): Placement | null {
  if (b.frame === 'plan') return { k: 1, ox: 0, oy: 0 };
  // (Pixels from the top left, turned up on reading: y = -row.)
  if (b.where) return { k: b.where.mpp, ox: b.where.tl[0], oy: b.where.tl[1] };
  return null;
}
/** Fitted into a box of the plan (the view): four fifths of it, in its middle. */
export function fitPlace(b: Brought, view: Box): Placement {
  const bb = broughtBox(b) ?? [0, 0, 0, 0];
  const bw = bb[2] - bb[0], bh = bb[3] - bb[1], vw = view[2] - view[0], vh = view[3] - view[1];
  const k = bw > 0 || bh > 0 ? 0.8 * Math.min(bw > 0 ? vw / bw : Infinity, bh > 0 ? vh / bh : Infinity) : 1;
  return centred(bb, k, [(view[0] + view[2]) / 2, (view[1] + view[3]) / 2]);
}
/** So many metres across (its longer side), its middle where it was. */
export function sizedPlace(b: Brought, p: Placement, across: number): Placement {
  const bb = broughtBox(b) ?? [0, 0, 0, 0], long = Math.max(bb[2] - bb[0], bb[3] - bb[1]);
  if (!(long > 0) || !(across > 0)) return p;
  return centred(bb, across / long, [p.ox + p.k * (bb[0] + bb[2]) / 2, p.oy + p.k * (bb[1] + bb[3]) / 2]);
}
/** Its true size, when the file's units are known (metres, or a DXF's unit), its middle where it was. */
export function trueSizePlace(b: Brought, p: Placement): Placement | null {
  if (b.frame === 'plan' || b.where || !(Number(b.unitMetres) > 0)) return null;
  const bb = broughtBox(b) ?? [0, 0, 0, 0];
  return centred(bb, b.unitMetres!, [p.ox + p.k * (bb[0] + bb[2]) / 2, p.oy + p.k * (bb[1] + bb[3]) / 2]);
}
const centred = (bb: Box, k: number, c: [number, number]): Placement => ({ k, ox: c[0] - k * (bb[0] + bb[2]) / 2, oy: c[1] - k * (bb[1] + bb[3]) / 2 });
/** How many metres across (the longer side) it lands. */
export function acrossOf(b: Brought, p: Placement): number { const bb = broughtBox(b); return bb ? Math.max(bb[2] - bb[0], bb[3] - bb[1]) * p.k : 0; }

// ------------------------------------------------------------------------------------------------ what each layer becomes

/** A row of the window: one layer's shapes of one type (and the app's own things already on the map apart). */
export interface BringRow { key: string; layer: number; type: ShapeType; source: string; count: number; named: number; /** It came from the map itself: a layer sent, or things already on it. */ fromMap: boolean; hidden: boolean; /** Its shapes: their places in the layer's list. */ shapes: number[] }
/** What a row becomes, and the layer it goes on (a layer's id, or 'new': a new layer of that name; 'auto': each thing's own). */
export interface BringChoice { as: string; layer: string; name: string }
export const TYPE_WORDS: Record<ShapeType, [string, string]> = { line: ['line', 'lines'], area: ['area', 'areas'], point: ['point', 'points'], text: ['text', 'texts'], picture: ['picture', 'pictures'] };

/** The window's rows: each layer's shapes by type; `onMap` tells which of the app's own things are already on the map. */
export function bringRows(b: Brought, onMap: (id: string) => boolean = () => false): BringRow[] {
  const rows = new Map<string, BringRow>();
  const sent = new Set(b.where?.layers ?? []);
  b.layers.forEach((l, li) => {
    l.shapes.forEach((s, si) => {
      // (From the map: a layer the where-file lists, or our own drawing's layers when it came without one; a thing still on it.)
      const fromMap = b.frame === 'plan' ? (s.id ? onMap(s.id) : !s.kind) : b.where ? sent.has(l.name) : !!b.ownMap && b.format !== 'geojson';
      const key = `${li}|${s.type}|${fromMap ? 1 : 0}`;
      let r = rows.get(key);
      if (!r) rows.set(key, (r = { key, layer: li, type: s.type, source: l.name, count: 0, named: 0, fromMap, hidden: !!l.hidden, shapes: [] }));
      r.count++;
      r.shapes.push(si);
      if (s.name) r.named++;
    });
  });
  return [...rows.values()];
}
/** The shapes of a row. */
export const rowShapes = (b: Brought, r: BringRow): BroughtShape[] => r.shapes.map((i) => b.layers[r.layer]?.shapes[i]).filter((s): s is BroughtShape => !!s);

/** A target a row can become: its id, its words, and the group of layers it goes in. */
export interface BringTarget { id: string; name: string; group: FlatGroup | null; part: string }
/** What a row of a type can become. */
export function targetsFor(type: ShapeType, kinds: Kinds, own: boolean): BringTarget[] {
  const out: BringTarget[] = [];
  if (own && type !== 'picture') out.push({ id: 'same', name: 'As they were on the map', group: null, part: '' });
  const lines = kinds.listed('road').map((k) => ({ id: `road:${k.id}`, name: k.name, group: 'roads' as FlatGroup, part: 'Lines' }));
  if (type === 'line') { out.push(...lines, { id: 'river', name: 'River', group: 'water', part: 'Water' }); }
  if (type === 'area') {
    out.push(...kinds.listed('area').map((k) => ({ id: `area:${k.id}`, name: k.name, group: 'land' as FlatGroup, part: 'Land' })));
    out.push({ id: 'lake', name: 'Lake', group: 'water', part: 'Water' });
    out.push(...kinds.listed('building').map((k) => ({ id: `building:${k.id}`, name: k.name, group: 'buildings' as FlatGroup, part: 'Buildings' })));
    out.push(...lines.map((l) => ({ ...l, part: 'Outlines as lines' })));
  }
  if (type === 'point') out.push({ id: 'symbol:marker', name: 'Symbol (a pin; change it after)', group: 'symbols', part: 'Symbols' });
  if (type === 'point' || type === 'text') out.push(...kinds.listed('name').map((k) => ({ id: `name:${k.id}`, name: k.name, group: 'names' as FlatGroup, part: 'Names' })));
  if (type === 'picture') out.push({ id: 'picture', name: 'Picture', group: 'pictures', part: 'Your pictures' });
  out.push({ id: 'leave', name: 'Leave out', group: null, part: '' });
  return out;
}
export const groupOfTarget = (as: string): FlatGroup | null => {
  const k = as.split(':')[0];
  return k === 'road' ? 'roads' : k === 'river' || k === 'lake' ? 'water' : k === 'area' ? 'land' : k === 'building' ? 'buildings' : k === 'symbol' ? 'symbols' : k === 'name' ? 'names' : k === 'picture' ? 'pictures' : null;
};

// (By name: OpenStreetMap's tags, then everyday words; the user's own kinds by their names first of all.)
const HIGHWAY: Record<string, string> = { motorway: 'main', trunk: 'main', primary: 'main', secondary: 'road', tertiary: 'road', residential: 'street', unclassified: 'street', living_street: 'street', service: 'street', pedestrian: 'street', track: 'track', footway: 'path', path: 'path', cycleway: 'path', bridleway: 'path', steps: 'path' };
const TAGS: Array<[RegExp, Partial<Record<ShapeType, string>>]> = [
  [/^railway: /, { line: 'road:rail' }],
  [/^waterway: /, { line: 'river', area: 'lake' }],
  [/^(natural: water|water: |landuse: (reservoir|basin))/, { area: 'lake', line: 'river' }],
  [/^(natural: wood|landuse: forest)/, { area: 'area:wood' }],
  [/^landuse: orchard/, { area: 'area:orchard' }],
  [/^landuse: (farmland|farmyard|vineyard|allotments)/, { area: 'area:field' }],
  [/^(landuse: (meadow|grass|village_green)|natural: grassland)/, { area: 'area:meadow' }],
  [/^natural: (scrub|heath)/, { area: 'area:scrub' }],
  [/^natural: wetland/, { area: 'area:marsh' }],
  [/^natural: (sand|beach)/, { area: 'area:sand' }],
  [/^natural: (bare_rock|scree|rock)/, { area: 'area:rock' }],
  [/^leisure: park/, { area: 'area:park' }],
  [/^leisure: garden/, { area: 'area:garden' }],
  [/^leisure: pitch/, { area: 'area:pitch' }],
  [/^amenity: parking/, { area: 'area:parking' }],
  [/^(landuse: cemetery|amenity: grave_yard)/, { area: 'area:cemetery' }],
  [/^landuse: (residential|commercial|retail|industrial)/, { area: 'area:built' }],
  [/^barrier: (wall|city_wall|retaining_wall)/, { line: 'road:wall', area: 'road:wall' }],
  [/^barrier: (hedge|fence)/, { line: 'road:hedge', area: 'road:hedge' }],
  [/^place: (city|town)/, { point: 'name:town', text: 'name:town' }],
  [/^place: village/, { point: 'name:village', text: 'name:village' }],
  [/^place: (suburb|neighbourhood|quarter|borough)/, { point: 'name:district', text: 'name:district' }],
  [/^place: /, { point: 'name:place', text: 'name:place' }],
  [/^building: (church|cathedral|chapel)/, { area: 'building:church' }],
  [/^building: (barn|shed|farm_auxiliary|garage|garages)/, { area: 'building:barn' }],
  [/^building: (warehouse|industrial)/, { area: 'building:warehouse' }],
  [/^building/, { area: 'building:house' }],
];
const WORDS: Array<[RegExp, Partial<Record<ShapeType, string>>]> = [
  [/\b(main roads?|motorways?|highways?|trunk|primary)\b/, { line: 'road:main', area: 'road:main' }],
  [/\b(rail|railways?|railroads?|tram)\b/, { line: 'road:rail', area: 'road:rail' }],
  [/\b(rivers?|streams?|canals?|waterways?|creeks?|brooks?|ditch|ditches)\b/, { line: 'river', area: 'lake' }],
  [/\b(lakes?|ponds?|reservoirs?|pools?|seas?|water|waters)\b/, { area: 'lake', line: 'river' }],
  [/\b(buildings?|houses?|bldgs?|structures?|footprints?)\b/, { area: 'building:house' }],
  [/\b(woods?|woodland|forests?|trees)\b/, { area: 'area:wood' }],
  [/\b(fields?|farms?|farmland)\b/, { area: 'area:field' }],
  [/\b(parks?)\b/, { area: 'area:park' }],
  [/\b(gardens?)\b/, { area: 'area:garden' }],
  [/\b(grass|meadows?|lawns?)\b/, { area: 'area:meadow' }],
  [/\b(sand|beach|beaches)\b/, { area: 'area:sand' }],
  [/\b(walls?)\b/, { line: 'road:wall', area: 'road:wall' }],
  [/\b(fences?|hedges?)\b/, { line: 'road:hedge', area: 'road:hedge' }],
  [/\b(paths?|footpaths?|trails?)\b/, { line: 'road:path' }],
  [/\b(tracks?)\b/, { line: 'road:track' }],
  [/\b(streets?|lanes?)\b/, { line: 'road:street' }],
  [/\b(roads?|roads and streets)\b/, { line: 'road:road' }],
  [/\b(names?|labels?|texts?|annotations?|anno)\b/, { text: 'name:label', point: 'name:label' }],
];
const DEFAULT_AS: Record<ShapeType, string> = { line: 'road:road', area: 'area:built', point: 'symbol:marker', text: 'name:label', picture: 'picture' };
/** The last part of a layer's name ("Roads › Main roads" is "Main roads"). */
export const lastPart = (s: string) => s.split(' › ').pop()!.trim();

/** What a row becomes at first: by its name, else by what it is; what came from the map, or was hidden, left out. */
export function guessRow(b: Brought, r: BringRow, f: FlatSettings, kinds: Kinds): BringChoice {
  const allowed = new Set(targetsFor(r.type, kinds, b.frame === 'plan').map((t) => t.id));
  const pick = (as: string): BringChoice => ({ as, ...layerChoice(f, as, r.source) });
  if (r.fromMap || r.hidden || /^defpoints$/i.test(r.source)) return pick('leave');
  if (b.frame === 'plan') return { as: 'same', layer: 'auto', name: lastPart(r.source) };
  // Only names can come from points with no other meaning, if most of them have one.
  const src = lastPart(r.source), low = src.toLowerCase();
  // (1) The user's kinds, and the starter kinds, by their names.
  const blocks: Array<['road' | 'area' | 'building' | 'name', string]> = r.type === 'line' ? [['road', 'road']] : r.type === 'area' ? [['building', 'building'], ['area', 'area'], ['road', 'road']] : r.type === 'text' || r.type === 'point' ? [['name', 'name']] : [];
  for (const [block, prefix] of blocks) {
    const k = kinds.listed(block).find((x) => x.name.toLowerCase() === low || `${x.name.toLowerCase()}s` === low);
    if (k && allowed.has(`${prefix}:${k.id}`)) return pick(`${prefix}:${k.id}`);
  }
  // (2) OpenStreetMap's tags; (3) everyday words.
  const hw = /^highway: (\w+)/.exec(low);
  if (hw && (r.type === 'line' || r.type === 'area')) { const c = `road:${HIGHWAY[hw[1].replace(/_link$/, '')] ?? 'road'}`; if (allowed.has(c)) return pick(c); }
  for (const [re, by] of [...TAGS, ...WORDS]) if (re.test(low)) { const c = by[r.type]; if (c && allowed.has(c)) return pick(c); }
  // (4) What it is.
  if (r.type === 'point' && r.named > r.count / 2) return pick('name:place');
  return pick(allowed.has(DEFAULT_AS[r.type]) ? DEFAULT_AS[r.type] : 'leave');
}
/** The layer a row goes on: one of that name in the target's group, the group's first if it is named for the group, else a new one. */
export function layerChoice(f: FlatSettings, as: string, source: string): { layer: string; name: string } {
  const g = groupOfTarget(as), name = lastPart(source).slice(0, 80) || 'Brought in';
  if (!g) return { layer: '', name };
  const inGroup = f.layers.filter((l) => l.group === g), low = name.toLowerCase();
  const same = inGroup.find((l) => l.name.toLowerCase() === low);
  if (same) return { layer: same.id, name };
  // (The group's own layer for a layer named for the group, a drawing's plain layer, and OpenStreetMap's tags: the kind says what they are.)
  if (low === groupName(g).toLowerCase() || /^(0|layer ?\d*|drawing|default)$/i.test(name) || OSM_LAYER.test(name)) return { layer: inGroup[0]?.id ?? 'new', name };
  return { layer: 'new', name };
}

// ------------------------------------------------------------------------------------------------ the things made

export interface BringPlan { things: NewThing[]; layers: FlatLayer[]; /** How many shapes went into nothing (too few points, no name for a name). */ skipped: number }
const r2 = (v: number) => Math.round(v * 100) / 100;
/** The things a file makes, as the rows' choices say, placed; and the new layers they go on. */
export function bringPlan(b: Brought, rows: readonly BringRow[], choices: ReadonlyMap<string, BringChoice>, p: Placement, f: FlatSettings, kinds: Kinds): BringPlan {
  const things: NewThing[] = [], layers: FlatLayer[] = [];
  let skipped = 0;
  const long = Math.max(f.width, f.height);
  const newLayer = (group: FlatGroup, name: string) => {
    const nm = name.trim().slice(0, 80) || groupName(group);
    let l = layers.find((x) => x.group === group && x.name === nm);
    if (!l) layers.push((l = { id: newId('fl'), group, name: nm }));
    return l.id;
  };
  const place = (g: number[]) => {
    const out: number[] = [];
    for (let i = 0; i + 1 < g.length; i += 2) {
      const x = r2(p.ox + p.k * g[i]), y = r2(p.oy + p.k * g[i + 1]);
      if (out.length && out[out.length - 2] === x && out[out.length - 1] === y) continue;
      out.push(x, y);
    }
    return out;
  };
  for (const r of rows) {
    const c = choices.get(r.key);
    if (!c || c.as === 'leave') continue;
    const [what, id] = c.as.split(':');
    const group = groupOfTarget(c.as);
    const layerId = c.as === 'same' ? '' : c.layer === 'new' || !f.layers.some((l) => l.id === c.layer && l.group === group) ? newLayer(group!, c.name) : c.layer;
    // (A shape drawn twice alike, as a drawing's road is, its edge under its fill: one thing.)
    const seen = new Set<string>();
    for (const s of rowShapes(b, r)) {
      let g = place(s.pts);
      const key = `${s.name ?? ''}|${g.join(',')}`;
      if (s.type !== 'picture' && seen.has(key)) { skipped++; continue; }
      seen.add(key);
      const nm = s.name ? { name: s.name } : {};
      if (c.as === 'same' && s.kind) {
        const grp = KIND_GROUP[s.kind];
        const lid = f.layers.find((l) => l.group === grp && l.name === (s.layer ?? ''))?.id ?? newLayer(grp, s.layer ?? groupName(grp));
        if (s.type === 'area' && (s.kind === 'road' || s.kind === 'river')) g = [...g, g[0], g[1]];
        if (!enough(s.kind, g)) { skipped++; continue; }
        things.push({ kind: s.kind, layer: lid, ...nm, props: { ...(s.props ?? {}) }, geom: g });
        continue;
      }
      if (c.as === 'same') { skipped++; continue; }
      let t: NewThing | null = null;
      if (what === 'road' || what === 'river') {
        if (s.type === 'area') g = [...g, g[0], g[1]];
        t = what === 'road' ? { kind: 'road', ...nm, props: { cls: id, straight: true }, geom: g } : { kind: 'river', ...nm, props: {}, geom: g };
      } else if (what === 'lake') t = { kind: 'lake', ...nm, props: {}, geom: g };
      else if (what === 'area') t = { kind: 'area', ...nm, props: { cover: id }, geom: g };
      else if (what === 'building') t = { kind: 'building', ...nm, props: { cls: id }, geom: g };
      else if (what === 'symbol') t = { kind: 'symbol', ...nm, props: { sym: id || 'marker', size: sizeForMap(30, long) }, geom: g.slice(0, 2) };
      else if (what === 'name') {
        if (!s.name) { skipped++; continue; }
        const size = s.size ? Math.max(0.5, Math.min(long / 4, s.size * p.k)) : sizeForMap(kinds.get('name', id).size, long);
        t = { kind: 'name', name: s.name, props: { nk: id, size: r2(size) }, geom: g.slice(0, 2) };
      } else if (what === 'picture') {
        if (!s.pic?.file) { skipped++; continue; }
        t = { kind: 'picture', props: { file: s.pic.file, on: 'ground', w: r2(s.pic.w * p.k), h: r2(s.pic.h * p.k), rot: s.pic.rot ?? 0, opacity: s.pic.opacity ?? 1, blend: s.pic.blend ?? 'source-over' }, geom: g.slice(0, 2) };
      }
      if (!t || !enough(t.kind, t.geom)) { skipped++; continue; }
      things.push({ ...t, layer: layerId });
    }
  }
  return { things, layers, skipped };
}
const enough = (kind: FlatKind, g: number[]) => g.length >= (kind === 'road' || kind === 'river' ? 4 : kind === 'area' || kind === 'lake' || kind === 'building' ? 6 : 2);

/** More than this many buildings, lines and areas are kept by the square kilometre (D391). */
export const PACK_FROM = 2000;
/** Puts what a file makes on the map, the new layers with it: one undo step. `onto` adds what the page asks (the year worked in, the level in front). */
export function bringIn(world: World, spaceId: string, plan: BringPlan, label: string, onto: (t: NewThing[]) => NewThing[] = (t) => t): { label: string; diffs: RowDiff[]; result: string[] } {
  const sp = world.get('map_space', spaceId), f = flatOf(sp);
  if (!sp || !f) throw new Error('That is not a flat map.');
  if (!plan.things.length) throw new Error('Nothing to bring in: every layer is left out.');
  const tx = new Tx(world);
  try {
    // (Only the new layers that something goes on.)
    const used = new Set(plan.things.map((t) => t.layer));
    const added = plan.layers.filter((l) => used.has(l.id));
    if (added.length) tx.update('map_space', { ...sp, settings: JSON.stringify({ ...worldSettings(sp), flat: { ...(worldSettings(sp) as { flat?: object }).flat, layers: [...f.layers, ...added] } }) });
    const things = onto(plan.things);
    const packable = things.filter((t) => PACKED_KINDS.includes(t.kind));
    const pack = packable.length > PACK_FROM;
    const ids: string[] = [];
    if (pack) ids.push(...addPacked(tx, spaceId, packable.map((t) => ({ kind: t.kind, layer: t.layer!, name: (t.name ?? '').slice(0, 200), props: t.props ?? {}, geom: t.geom }))));
    let seq = tx.world.nextSeq('flat_thing');
    for (const t of things) {
      if (pack && PACKED_KINDS.includes(t.kind)) continue;
      const id = newId('ft');
      tx.insert('flat_thing', { id, space_id: spaceId, layer: t.layer!, kind: t.kind, name: (t.name ?? '').slice(0, 200), props: JSON.stringify(t.props ?? {}), geom: JSON.stringify(t.geom.map(r2)), created_seq: seq++ });
      ids.push(id);
    }
    return { label, diffs: tx.finish(), result: ids };
  } catch (e) { tx.rollback(); throw e; }
}
