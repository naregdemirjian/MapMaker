// (Map Studio, D4067) A planet's rivers drawn by the water they carry, as the Earth map draws its own: from afar only
// the truly great, more as the view closes; each stretch as thick as its water asks (thin at the source, thicker
// after each great tributary), in the Earth map's own range of line widths, and as wide as the water truly is once
// the view is close enough to show that.
//
// Why. Before, every river line of a planet was drawn in one of three widths by a rank against the planet's own
// greatest river, whole from its source to its end, and all of them at every zoom: some 2,800 km of river to a
// million km² of land from the farthest view on, two thirds of it in the two thicker widths (the Earth map there:
// 1,900 km; closer in 4,500, but two thirds of it hair thin), so that the rivers crowded the map. The Earth map's lines
// are Natural Earth's, chosen by hand for each scale; a planet has no such list, but it knows the water every stretch
// carries (rivers.ts: m³/s), which says the same.
//
// The rule, in three parts.
// Which show: a stretch whose water is at least `SEEN` of a pixel wide in truth (of a 1920-wide frame). On a map of
// the whole planet that is a river of some 10,000 m³/s (the Mississippi's, the Mekong's, the Amazon's kind; a planet
// without one shows none); every doubling of the zoom lets in rivers of a quarter of the flow, until all a planet has
// are there (`RIVER_MIN_FLOW`, from a zoom of about 3).
// How thick: as the water's true width (rivers.ts riverWidth: by the square root of the flow), made as much wider for
// all as it takes to see them: `MOST_PX` for a river of `FULL_FLOW` and more, a hair line (`LEAST_PX`) for the least: the
// Earth map's thickest and thinnest line, and about its shares of each (a tenth thick, two thirds hair thin). A river
// keeps its width from zoom to zoom, as the Earth map's do, until its true width is more: then that is drawn.
// No stubs: a line of which less than `STUB_PX` pixels would show (a short side stream, or a tributary that has only
// just grown great enough) is left out, unless a river that shows runs into it; it comes in as the view closes.
//
// Drawing only: nothing kept is changed, and a planet's rivers whose water is not known (a quick planet, the first
// calculation) are drawn as before (basemap.ts drawRiverLines), as the Earth's own are.
import type { View } from './camera.ts';
import { makeRing, rankRing, type Ring, type Sheet } from './plane.ts';
import type { BlockPath } from './blocks.ts';
import { riverWidth, RIVER_MIN_FLOW } from '../terrain/rivers.ts';

/** Rivers as lines with the water each carries at each of its points (m³/s): basemap.ts RiverSet, where the rain is known. */
export interface FlowRivers { lines: GeoJSON.MultiLineString; flows?: number[][] }

/** A stretch of river shows when its water is in truth at least this share of a pixel wide (of a 1920-wide frame). */
export const SEEN = 1 / 30;
/** The width (pixels of a 1920-wide frame) of the least river and of the greatest: the Earth map's thinnest and thickest river lines (basemap.ts drawRiverLines); and the flow (m³/s) from which a river is drawn the thickest. */
export const LEAST_PX = 0.65, MOST_PX = 1.6, FULL_FLOW = 5000;
/** A line of which less than this would show (pixels of a 1920-wide frame) is left out, unless a river that shows runs into it. */
export const STUB_PX = 16;

/** The least flow (m³/s) drawn on a map of `mpp` metres to a pixel (of a 1920-wide frame): `SEEN`, and never less than a planet's least river. */
export function leastFlowDrawn(mpp: number): number {
  const w = SEEN * mpp;
  return Math.max(RIVER_MIN_FLOW, Number.isFinite(w) ? (w / riverWidth(1)) ** 2 : Infinity);
}

/** How wide (pixels of a 1920-wide frame) a stretch carrying `flow` is drawn on a map of `mpp` metres to a pixel; 0: not drawn. */
export function flowWidthPx(flow: number, mpp: number): number {
  if (!(flow >= leastFlowDrawn(mpp))) return 0;
  return Math.max(riverWidth(flow) / Math.max(mpp, 1e-9), Math.min(MOST_PX, Math.max(LEAST_PX, MOST_PX * Math.sqrt(flow / FULL_FLOW))));
}

/** The flows' classes: each `CLASS_STEP` times the flow of the one before, from a planet's least river; a stretch is drawn by its class's middle flow. */
export const CLASS_STEP = 1.4, CLASSES = 24;
export const classOfFlow = (flow: number): number => Math.max(0, Math.min(CLASSES - 1, Math.floor(Math.log(Math.max(flow, 1e-9) / RIVER_MIN_FLOW) / Math.log(CLASS_STEP))));
export const classFlow = (c: number): number => RIVER_MIN_FLOW * CLASS_STEP ** (c + 0.5);
/** The least class that shows on a map of `mpp` metres to a pixel (a class comes in as its middle flow does). */
export const leastClassShown = (mpp: number): number => { const least = leastFlowDrawn(mpp); let c = 0; while (c < CLASSES && classFlow(c) < least) c++; return c; };
/** The width a class is drawn in (pixels of a 1920-wide frame). */
export const classWidthPx = (c: number, mpp: number): number => flowWidthPx(Math.max(classFlow(c), leastFlowDrawn(mpp)), mpp);

/** A river set made ready: its lines cut where the flow's class changes (each stretch by the water at its upper end); of each line how much (km on an Earth-sized ball: degrees × 111.2) carries each class or more; and the line each runs into (−1: the sea, a lake). */
interface Ready { key: string; rings: Array<{ ring: Ring; cls: number; line: number }>; above: Float32Array[]; into: Int32Array }
const ready = new WeakMap<FlowRivers, Ready>();
let sets = 0;
const DEG = 111.195;

function readyOf(rivers: FlowRivers): Ready {
  let w = ready.get(rivers);
  if (w) return w;
  const flows = rivers.flows!, lines = rivers.lines.coordinates, rings: Ready['rings'] = [], above: Float32Array[] = [], into = new Int32Array(lines.length).fill(-1);
  // (Where a line ends on a point of another, it runs into that one: the points of all lines but their ends, by place.)
  const at = new Map<string, number>(), place = (q: number[]) => `${q[0]},${q[1]}`;
  lines.forEach((line, n) => { for (let k = 0; k < line.length; k++) { const key = place(line[k]); if (k === line.length - 1 && at.has(key)) continue; at.set(key, n); } });
  lines.forEach((line, n) => {
    const f = flows[n], up = new Float32Array(CLASSES);
    above.push(up);
    if (!f || line.length < 2) return;
    const m = at.get(place(line[line.length - 1]));
    if (m !== undefined && m !== n) into[n] = m;
    let from = 0, cls = classOfFlow(f[0]);
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1], b = line[k];
      up[cls] += Math.hypot((b[0] - a[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180), b[1] - a[1]) * DEG;
      const c = k + 1 < line.length ? classOfFlow(f[k]) : -1;
      if (c === cls) continue;
      // (Each piece shares its last point with the next.)
      rings.push({ ring: makeRing(Float64Array.from(line.slice(from, k + 1), (q) => q[0]), Float64Array.from(line.slice(from, k + 1), (q) => q[1]), false, false), cls, line: n });
      from = k; cls = c;
    }
    for (let c = CLASSES - 2; c >= 0; c--) up[c] += up[c + 1];
  });
  w = { key: `river-flows:${++sets}`, rings, above, into };
  ready.set(rivers, w);
  return w;
}

/** Which lines show with `least` the least class shown and `stubKm` the least length of a line's part that shows (km on an Earth-sized ball): 1 for each that does. */
export function linesShown(rivers: FlowRivers, least: number, stubKm: number): Uint8Array {
  const w = readyOf(rivers), n = w.above.length, keep = new Uint8Array(n);
  if (least >= CLASSES) return keep;
  for (let i = 0; i < n; i++) if (w.above[i][least] > 0 && w.above[i][least] >= stubKm) keep[i] = 1;
  // (A river that shows runs on in the line it joins, however little of that one shows by itself.)
  for (let i = 0; i < n; i++) if (keep[i] === 1) for (let m = w.into[i], guard = 0; m >= 0 && !keep[m] && guard < n; m = w.into[m], guard++) keep[m] = 2;
  return keep;
}

/**
 * Strokes a planet's rivers by the water they carry (above), on a map of `mpp` metres to a pixel of a 1920-wide frame
 * of a planet of `radiusM`. Their paths are kept with the sheet, a path a class, until the view asks for others.
 * Returns how many classes were drawn (0: no river great enough).
 */
export function drawRiverFlows(ctx: CanvasRenderingContext2D, view: View, sheet: Sheet, rivers: FlowRivers, color: string, mpp: number, radiusM = 6371008.8): number {
  if (!rivers.flows) return 0;
  const w = readyOf(rivers), least = leastClassShown(mpp);
  if (least >= CLASSES) return 0;
  // (The stub's length in steps of a fifth, so that the paths hold while the view moves a little.)
  const stubKm = ((STUB_PX * mpp) / 1000) * (6371008.8 / radiusM), step = Math.round(Math.log(Math.max(stubKm, 1e-6)) / Math.log(1.2)), sub = `${least}|${step}`;
  let made = sheet.cache.get(w.key) as { sub: string; paths: Array<BlockPath | null> } | undefined;
  if (!made || made.sub !== sub) {
    const keep = linesShown(rivers, least, 1.2 ** step), paths: Array<BlockPath | null> = Array.from({ length: CLASSES }, () => null);
    for (const { ring, cls, line } of w.rings) {
      if (cls < least || !keep[line] || !sheet.copies(ring.box).length) continue;
      rankRing(ring);
      const p = (paths[cls] ??= sheet.blocks());
      for (const l of sheet.lines(ring)) p.addLine(l);
    }
    made = { sub, paths };
    sheet.cache.set(w.key, made);
  }
  const [k, e, f] = sheet.placement(view);
  const px = view.unit / k;
  let drawn = 0;
  ctx.save();
  ctx.transform(k, 0, 0, k, e, f);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  // (The narrowest first, so a river lies over its tributaries where they join.)
  for (let c = least; c < CLASSES; c++) {
    const p = made.paths[c];
    if (!p) continue;
    const lw = classWidthPx(c, mpp) * px;
    ctx.lineWidth = lw;
    p.paint(ctx, lw / 2 + 1, (q) => ctx.stroke(q));
    drawn++;
  }
  ctx.restore();
  return drawn;
}
