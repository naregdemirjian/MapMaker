// REFERENCE COPY, frozen on 17 November 2026 (see map-renderer.ts in this folder). Not part of the app.
//
// The Earth basemap: land, lakes, coastlines and present-day country borders from Natural Earth,
// drawn beneath the territories. It is reference geography only: it is not part of the parcel map
// and never changes history. Files are produced by scripts/fetch-natural-earth.mjs.
import { geoArea, geoPath, geoEquirectangular } from 'd3-geo';
import { screenToLonLat, lonLatToScreen, type View } from '../../src/render-engine/camera.ts';

export interface BasemapFile {
  format: string; dataset: string; version: string; scale: string; quantum: number;
  layers: Record<string, { kind: 'polygons' | 'lines'; items: number[][][] | number[][] }>;
}

export interface BasemapScale {
  scale: string;
  land: GeoJSON.MultiPolygon;
  lakes: GeoJSON.MultiPolygon;
  coastline: GeoJSON.MultiLineString;
  borders: GeoJSON.MultiLineString;
  /** The longitude/latitude box of every item of each layer, in the same order, for culling. */
  boxes: Record<'land' | 'lakes' | 'coastline' | 'borders', Box[]>;
}

/** [west, south, east, north] in degrees, west <= east (Natural Earth items never cross 180°). */
export type Box = [number, number, number, number];

function boxOf(points: Iterable<number[]>): Box {
  const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
  return b;
}

/** Every scale loaded so far, coarsest first (1:10m joins later, see loadBasemapDetail). */
export interface Basemap { version: string; scales: BasemapScale[] }

/** Above this many pixels per degree the finest scale (1:10m, about 200 m) is used. */
export const DETAIL_PIXELS_PER_DEGREE = 24;

export { basemapSourceOf, type BasemapSource } from '../../src/world-model/world-settings.ts';

function decodeLine(flat: number[], q: number): number[][] {
  const out: number[][] = [];
  let x = 0, y = 0;
  for (let i = 0; i + 1 < flat.length; i += 2) {
    x += flat[i]; y += flat[i + 1];
    // Round to the quantum's decimals so decoded values are exactly what was encoded.
    out.push([Math.round(x * q * 1e7) / 1e7, Math.round(y * q * 1e7) / 1e7]);
  }
  return out;
}

function closeRing(r: number[][]): number[][] {
  const a = r[0], b = r[r.length - 1];
  if (a[0] !== b[0] || a[1] !== b[1]) r.push([a[0], a[1]]);
  return r;
}

export function decodeBasemap(file: BasemapFile): BasemapScale {
  if (file.format !== 'mapmaker-basemap-1') throw new Error(`Unknown basemap format "${file.format}".`);
  const q = file.quantum;
  const polygons = (name: string): GeoJSON.MultiPolygon => {
    const items = (file.layers[name]?.items ?? []) as number[][][];
    const coordinates = items.map((rings) => {
      const poly = rings.map((r) => closeRing(decodeLine(r, q)));
      // d3-geo reads winding strictly (a ring the wrong way round encloses the rest of the planet):
      // any polygon that comes out larger than a hemisphere is turned round.
      if (geoArea({ type: 'Polygon', coordinates: poly }) > 2 * Math.PI) for (const r of poly) r.reverse();
      return poly;
    });
    return { type: 'MultiPolygon', coordinates };
  };
  const lines = (name: string): GeoJSON.MultiLineString => ({
    type: 'MultiLineString', coordinates: ((file.layers[name]?.items ?? []) as number[][]).map((l) => decodeLine(l, q)),
  });
  const land = polygons('land'), lakes = polygons('lakes'), borders = lines('borders');
  // (D2000: the file's coastline is the land's own edge: one line from every side that is not a cut between two tiles.)
  const cut = (file.layers.coastline as { cut?: number } | undefined)?.cut;
  const coastline: GeoJSON.MultiLineString = !cut ? lines('coastline') : { type: 'MultiLineString', coordinates: land.coordinates.flat().flatMap((ring) => {
    const out: GeoJSON.Position[][] = [];
    for (let i = 1, on = false; i < ring.length; i++) {
      const a = ring[i - 1], b = ring[i];
      if ((a[0] === b[0] && a[0] % cut === 0) || (a[1] === b[1] && a[1] % cut === 0)) { on = false; continue; }
      if (on && out[out.length - 1].length < 400) out[out.length - 1].push(b); else out.push([a, b]);
      on = true;
    }
    return out;
  }) };
  return {
    scale: file.scale, land, lakes, coastline, borders,
    boxes: {
      land: land.coordinates.map((p) => boxOf(p[0])), lakes: lakes.coordinates.map((p) => boxOf(p[0])),
      coastline: coastline.coordinates.map(boxOf), borders: borders.coordinates.map(boxOf),
    },
  };
}

/** A dataset's record as kept in data/datasets.json (source, version, licence and credit line). */
export interface DatasetRecord { id: string; name: string; version: string; source: string; licence: string; credit: string; usedFor: string; retrieved: string; converted?: string }

let records: Promise<DatasetRecord[]> | null = null;

/** The records of every dataset the app ships with. */
export function loadDatasetRecords(url = 'data/datasets.json'): Promise<DatasetRecord[]> {
  if (!records) {
    records = fetch(url).then((r) => { if (!r.ok) throw new Error('The dataset records could not be loaded.'); return r.json() as Promise<DatasetRecord[]>; });
    records.catch(() => { records = null; });
  }
  return records;
}

let loading: Promise<Basemap> | null = null;

/** Load the basemap once (both scales) from the interface's data folder. */
export function loadBasemap(baseUrl = 'data/natural-earth/'): Promise<Basemap> {
  if (!loading) {
    loading = Promise.all(['110m', '50m'].map(async (s) => {
      const res = await fetch(`${baseUrl}ne-${s}.json`);
      if (!res.ok) throw new Error(`The Earth basemap (${s}) could not be loaded.`);
      return decodeBasemap(await res.json() as BasemapFile);
    })).then((scales) => ({ version: 'natural-earth', scales }));
    loading.catch(() => { loading = null; });
  }
  return loading;
}

let loadingDetail: Promise<BasemapScale> | null = null;

/** Add the finest scale (1:10m, 9 MB) to a loaded basemap; downloaded once, when first needed. */
export function loadBasemapDetail(base: Basemap, baseUrl = 'data/natural-earth/'): Promise<Basemap> {
  if (base.scales.some((s) => s.scale === '10m')) return Promise.resolve(base);
  if (!loadingDetail) {
    loadingDetail = fetch(`${baseUrl}ne-10m.json`).then(async (res) => {
      if (!res.ok) throw new Error('The detailed coastlines could not be loaded.');
      return decodeBasemap(await res.json() as BasemapFile);
    });
    loadingDetail.catch(() => { loadingDetail = null; });
  }
  return loadingDetail.then((scale) => {
    if (!base.scales.some((s) => s.scale === '10m')) base.scales.push(scale);
    return base;
  });
}

/** Pixels per degree of longitude at the centre of the view. */
export function pixelsPerDegree(view: View): number {
  return (view.projection.scale() * Math.PI) / 180;
}

/**
 * The detail to draw: 1:110m for whole-world views, 1:50m once a degree is more than 6 pixels
 * wide, 1:10m (when loaded) above DETAIL_PIXELS_PER_DEGREE.
 */
export function chooseScale(basemap: Basemap, view: View): BasemapScale {
  const by = (name: string) => basemap.scales.find((s) => s.scale === name);
  const ppd = pixelsPerDegree(view);
  if (ppd > DETAIL_PIXELS_PER_DEGREE) { const d = by('10m'); if (d) return d; }
  if (ppd > 6) { const m = by('50m'); if (m) return m; }
  return by('110m') ?? basemap.scales[0];
}

/**
 * The part of the planet a view can show, as a longitude range (unwrapped around the camera, so it
 * may run past ±180°) and a latitude range, with a margin; null when the view shows (nearly) the
 * whole planet or its outline cannot be traced. Every projection used here keeps longitude and
 * latitude monotonic across the screen, so the screen's outline bounds what lies inside it.
 */
export function visibleBounds(view: View): { west: number; east: number; south: number; north: number } | null {
  const { width: w, height: h } = view;
  const ref = view.camera.lon;
  let dMin = Infinity, dMax = -Infinity, south = Infinity, north = -Infinity;
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    for (const [x, y] of [[f * w, 0], [f * w, h], [0, f * h], [w, f * h]]) {
      const ll = screenToLonLat(view, x, y);
      if (!ll) return null; // the edge of the map is on screen: the view is (nearly) global anyway
      const d = ((((ll[0] - ref) % 360) + 540) % 360) - 180;
      if (d < dMin) dMin = d; if (d > dMax) dMax = d;
      if (ll[1] < south) south = ll[1]; if (ll[1] > north) north = ll[1];
    }
  }
  const onScreen = (lat: number) => { const p = lonLatToScreen(view, ref, lat); return !!p && p[0] >= 0 && p[1] >= 0 && p[0] <= w && p[1] <= h; };
  if (onScreen(90)) { north = 90; dMin = -180; dMax = 180; }
  if (onScreen(-90)) { south = -90; dMin = -180; dMax = 180; }
  const mLon = 1 + 0.1 * (dMax - dMin), mLat = 1 + 0.1 * (north - south);
  if (dMax - dMin + 2 * mLon >= 340) return null;
  return { west: ref + dMin - mLon, east: ref + dMax + mLon, south: Math.max(-90, south - mLat), north: Math.min(90, north + mLat) };
}

export function boxIntersects(b: Box, v: { west: number; east: number; south: number; north: number }): boolean {
  if (b[3] < v.south || b[1] > v.north) return false;
  for (const k of [-360, 0, 360]) if (b[0] + k <= v.east && b[2] + k >= v.west) return true;
  return false;
}

export interface BasemapStyle { land: string; coast: string; lake: string; reference: string }

export const DEFAULT_BASEMAP_STYLE: BasemapStyle = {
  land: '#38443a', coast: 'rgba(176, 204, 214, 0.55)', lake: '#14324a', reference: 'rgba(235, 240, 245, 0.42)',
};

interface Paths { land: Path2D; lakes: Path2D; coastline: Path2D; borders: Path2D | null }

/** Draws the basemap; keeps the projected paths while the view is unchanged (scrubbing time reuses them). */
export class BasemapPainter {
  private key = '';
  private paths: Paths | null = null;
  private vis: ReturnType<typeof visibleBounds> = null;
  private scaleUsed: BasemapScale | null = null;

  /** The projected paths for this view (land, lakes, coastline; the reference borders on request). */
  pathsFor(view: View, basemap: Basemap, referenceBorders = false): Paths {
    const b = chooseScale(basemap, view);
    const key = `${view.key}|${b.scale}`;
    if (key !== this.key || !this.paths) {
      // Only the items that can be on screen are projected (a regional view touches a few percent
      // of the data); d3 writes straight into each Path2D.
      this.vis = visibleBounds(view);
      this.scaleUsed = b;
      this.paths = { land: this.project(view, b, 'land'), lakes: this.project(view, b, 'lakes'), coastline: this.project(view, b, 'coastline'), borders: null };
      this.key = key;
    }
    if (referenceBorders && !this.paths.borders) this.paths.borders = this.project(view, this.scaleUsed!, 'borders');
    return this.paths;
  }

  private project(view: View, b: BasemapScale, k: 'land' | 'lakes' | 'coastline' | 'borders'): Path2D {
    const vis = this.vis;
    const items = (b[k].coordinates as unknown[]).filter((_, i) => !vis || boxIntersects(b.boxes[k][i], vis));
    const geo = (k === 'land' || k === 'lakes'
      ? { type: 'MultiPolygon', coordinates: items }
      : { type: 'MultiLineString', coordinates: items }) as GeoJSON.GeometryObject;
    const p2 = new Path2D();
    geoPath(view.projection, p2 as unknown as CanvasRenderingContext2D)(geo);
    return p2;
  }

  draw(ctx: CanvasRenderingContext2D, view: View, basemap: Basemap, o: { referenceBorders: boolean; style?: BasemapStyle; oceanColor?: string }): void {
    const paths = this.pathsFor(view, basemap, o.referenceBorders);
    const st = o.style ?? DEFAULT_BASEMAP_STYLE;
    const u = view.unit;
    ctx.save();
    ctx.fillStyle = st.land;
    ctx.fill(paths.land, 'nonzero');
    // Lakes are cut out of the land, so they show whatever lies beneath (the ocean, or nothing).
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fill(paths.lakes);
    ctx.globalCompositeOperation = 'source-over';
    if (o.oceanColor) { ctx.fillStyle = o.oceanColor; ctx.fill(paths.lakes); }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = st.coast;
    ctx.lineWidth = 0.8 * u;
    ctx.stroke(paths.coastline);
    if (o.referenceBorders && paths.borders) {
      ctx.strokeStyle = st.reference;
      ctx.lineWidth = 0.9 * u;
      ctx.setLineDash([4 * u, 3 * u]);
      ctx.stroke(paths.borders);
    }
    ctx.restore();
  }

  /**
   * Keep only what lies on land in a buffer: everything over the sea or over lakes is erased.
   * Used to end territory at the coast (coastline clipping).
   */
  maskToLand(ctx: CanvasRenderingContext2D, view: View, basemap: Basemap): void {
    const paths = this.pathsFor(view, basemap);
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fill(paths.land, 'nonzero');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fill(paths.lakes);
    ctx.restore();
  }
}

/**
 * Land as a grid of cells (1/8 degree, about 14 km), for fast "is this on land?" questions such as
 * where to put a label once the coastline has clipped a territory. Lakes count as water.
 */
export class LandMask {
  readonly width: number;
  readonly height: number;
  private readonly bits: Uint8Array;

  constructor(width: number, height: number, bits: Uint8Array) {
    this.width = width; this.height = height; this.bits = bits;
  }

  /** Rasterised in the browser (needs OffscreenCanvas); null elsewhere. */
  static build(basemap: Basemap, width = 2880): LandMask | null {
    if (typeof OffscreenCanvas === 'undefined') return null;
    const height = width / 2;
    // Always 1:50m, so where labels go never depends on whether 1:10m has loaded yet.
    const b = basemap.scales.find((s) => s.scale === '50m') ?? basemap.scales[basemap.scales.length - 1];
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
    const projection = geoEquirectangular().scale(width / (2 * Math.PI)).translate([width / 2, height / 2]).precision(0);
    const path = geoPath(projection, ctx);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); path(b.land); ctx.fill('nonzero');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); path(b.lakes); ctx.fill();
    const data = ctx.getImageData(0, 0, width, height).data;
    const bits = new Uint8Array(width * height);
    for (let i = 0; i < bits.length; i++) bits[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
    return new LandMask(width, height, bits);
  }

  onLand(lon: number, lat: number): boolean {
    const x = Math.floor(((((lon + 180) % 360) + 360) % 360) / 360 * this.width);
    const y = Math.min(this.height - 1, Math.max(0, Math.floor(((90 - lat) / 180) * this.height)));
    return this.bits[y * this.width + Math.min(this.width - 1, x)] === 1;
  }
}

const masks = new WeakMap<Basemap, LandMask | null>();

/** The land mask of a basemap, built on first use. */
export function landMaskOf(basemap: Basemap): LandMask | null {
  if (!masks.has(basemap)) masks.set(basemap, LandMask.build(basemap));
  return masks.get(basemap) ?? null;
}
