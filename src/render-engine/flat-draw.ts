// Drawing a flat map's own things (D381): the paper and its frame, the ground (colours by height, hill shading,
// contours, spot heights, the sea), water, land, your pictures, roads, buildings, symbols, names and the sheet, each
// in the order of its group, each group a pass of its own (so exports give the same layers by the same names).
// Everything is kept in plan metres and laid on the view by one straight transform (the plan is the gnomonic
// projection times the hidden sphere's radius, D44).
import { locatorNow, type Locator } from './locator-cache.ts';
import { linkOf } from '../domain/links.ts';
import type { World } from '../world-model/world.ts';
import { cornerReach, type View } from './camera.ts';
import { paintRegionNow } from './blocks.ts';
import { FLAT_TILE, flatOf, flatIn, seaIn, thingsOf, shownThing, standsIn, hasYears, mapYears, radiusOf, roundLength, fieldUnit, formatLength, SHEET_MARGIN, SHEET_TOP, SHEET_BOTTOM, indexWidth, frameOf, type FlatSettings, type Thing, type FlatLookId } from '../domain/flat.ts';
import { CHUNK_M, chunksIn, chunksOf, chunkThings, chunkFar, chunkYears, yearBand, headOf, packedCounts, isPackedId, builtOf, builtFrom, mainsOf, mainsFrom, wholeIn, type ChunkFar } from '../domain/flat-chunks.ts';
import { BUILT_CELL } from '../domain/flat-built.ts';
import type { TownLook } from '../domain/flat-town-look.ts';
import { unbuiltOf } from '../domain/flat-town-far.ts';
import { TONES_FROM, toneOf, tonedParts, tonesKey } from '../domain/flat-town-tone.ts';
import { TownPainter, townStyle, builtField, layField, toneField, rgbOf, drawBuilt, drawSpecks, mix as mixTown, TOWN_FAR, TOWN_FAR_GREAT } from './flat-town-draw.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import { heightsOf, groundIn, contourLines, seaDistance, contourIntervalOf, spotHeights, heightAt, heightScale, strokeEpoch, strokeKept, type Heights, type FineLayer } from '../domain/flat-ground.ts';
import { roadClass, coverOf, buildingClass, nameKind, smoothRoad, riverOutline, isWaterAt, waterIndex, scatterInArea, fieldRows, ringArea, pointInRing, bboxOf, type BBox } from '../domain/flat-things.ts';
import { myLook } from '../domain/flat-looks.ts';
import { surfaceField, surfaceAt, gridLines, type SurfaceField } from '../domain/flat-surface.ts';
import { gridStep } from '../domain/flat-marks.ts';
import { indexOf, colLetter, type IndexEntry } from '../domain/flat-index.ts';
import { slopeField, hachuresIn, hachureSpacing, hachureBlur, type SlopeField } from '../domain/flat-hachures.ts';
import { heightStep, shadowOf, lightOf as lightFrom, HEIGHT_STEPS, TILT } from '../domain/flat-skyline.ts';
import { closeUpOf, laneLines, closePlaces, closeSpots, roofOf, roofOfKind, edgeSpots, insetRing, type CloseUp } from '../domain/flat-close.ts';
import { symbolPaths } from './flat-symbols.ts';
import { imageNow, videoNow, animationNow, isAnimation, mayAnimate, type MediaChannel } from './assets.ts';

/** The passes of a flat map, bottom first (export passes and layers use these). */
export type FlatPass = 'flat-ground' | 'flat-water' | 'flat-land' | 'flat-pictures' | 'flat-roads' | 'flat-buildings' | 'flat-symbols' | 'flat-names' | 'flat-sheet';
export const FLAT_PASSES: FlatPass[] = ['flat-ground', 'flat-water', 'flat-land', 'flat-pictures', 'flat-roads', 'flat-buildings', 'flat-symbols', 'flat-names', 'flat-sheet'];
export const FLAT_UNDER: FlatPass[] = ['flat-ground', 'flat-water', 'flat-land', 'flat-pictures'];
/** (D605) The least width of a main road, px: enough for its edges to be drawn (they are from 2.2 px). */
export const MAIN_MIN_PX = 2.6;
/** How wide a road is drawn, px: its width at this scale, but never under its kind's least (a main road's, D605). */
export function roadWidthPx(k: { minPx: number; main?: boolean }, metres: number, pxPerMetre: number): number {
  return Math.max(k.main ? Math.max(k.minPx, MAIN_MIN_PX) : k.minPx, metres * pxPerMetre);
}
export const FLAT_OVER: FlatPass[] = ['flat-roads', 'flat-buildings', 'flat-symbols', 'flat-names', 'flat-sheet'];

/** A square is drawn from far pictures when it is under this many pixels a side and the view holds more things than this. */
const FAR_PX = 200, FAR_COUNT = 20_000;
/** (D8051) How long a building's shadow is drawn for each metre of its height, by the map's light. */
const TOWN_SHADOW = 0.62;
/** The margin round a view, pixels, within which roads, buildings and symbols are looked for (wide lines, large symbols). */
const SHAPES_PAD = 60;
/** (D8053) How far outside a far picture buildings are looked for whose shadows may fall into it, m. */
const TOWN_REACH = 120;
/** A kept picture of a city from far (D391): of `rows`, right while they and `sig` (the look, what is shown) are the same. */
interface FarTile { /** (D8053) The buildings kept singly that are in it, as a number: another, and it is made again. */ ones?: number; sig: string; rev: number; rows: FlatChunkRow[]; years: number[]; band: number; canvas: HTMLCanvasElement | OffscreenCanvas | null; used: number }
/** One thing of each sort the squares hold, for the legend (which lists what the map shows). */
function sortsAsThings(world: World, spaceId: string, f: FlatSettings): Thing[] {
  const out: Thing[] = [];
  const counts = packedCounts(world, spaceId);
  const hidden = (layer: string) => { const l = f.layers.find((q) => q.id === layer); return !l || !!l.hidden || f.hidden.includes(l.group); };
  if (Object.keys(counts.layers).every(hidden)) return out;
  for (const s of Object.keys(counts.sorts)) {
    const [kind, sort] = s.split('/');
    out.push({ id: '', layer: '', kind: kind as Thing['kind'], name: '', props: kind === 'area' ? { cover: sort } : { cls: sort }, geom: [], seq: 0 });
  }
  return out;
}

/** The colours of a look. */
export interface FlatPalette {
  desk: string; paper: string; frame: string; ink: string; halo: string;
  /** Land from low to high (relative to the map's own heights). */
  land: string[]; sea: [string, string]; contour: string; depth: string; coast: string;
  water: string; bank: string; building: string; buildingEdge: string; landmark: string;
  roadCasing: string; tree: string; treeEdge: string; shade: number;
  /** Looks that recolour what is drawn on the map (unset: each kind's own colours). */
  mainRoad?: string; roadFill?: string; track?: string; rail?: string;
  coverFill?: string; coverInk?: string; treeFill?: string; treeLine?: string;
  /** Set on a look of the user's own (D413): the app's look it was made from. */
  base?: FlatLookId;
}
export const PALETTES: Record<FlatLookId, FlatPalette> = {
  plain: { desk: '#1b2430', paper: '#1f3b57', frame: '#7d8b99', ink: '#f2f4f6', halo: 'rgba(15,25,38,0.85)', land: ['#5a7a5a', '#6f8a5c', '#8a8f62', '#9a8a6c', '#a89a88'], sea: ['#2f5f86', '#1c4466'], contour: 'rgba(230,220,190,0.45)', depth: 'rgba(170,210,240,0.4)', coast: '#9cc8e6', water: '#3f7fb5', bank: '#8fc0e6', building: '#c9b8a6', buildingEdge: '#8a7a6a', landmark: '#e6d2b8', roadCasing: '#3a3a3a', tree: '#4f7f4a', treeEdge: '#2f5a2f', shade: 0.75 },
  topographic: { desk: '#2b2e33', paper: '#f4f0e4', frame: '#3a342c', ink: '#2b2620', halo: 'rgba(244,240,228,0.92)', land: ['#c9dcb0', '#dde5b8', '#ece3b6', '#e3cfa6', '#d2b994', '#e6dfd6'], sea: ['#c4e1f2', '#8fc1e3'], contour: 'rgba(150,105,60,0.75)', depth: 'rgba(60,120,180,0.45)', coast: '#4a86bd', water: '#a6d0ec', bank: '#4a86bd', building: '#8f7b69', buildingEdge: '#5f4f41', landmark: '#4b3b30', roadCasing: '#6d5c4b', tree: '#a6c98c', treeEdge: '#6f9a5a', shade: 0.55 },
  old: { desk: '#2b2620', paper: '#efe2c4', frame: '#5a4128', ink: '#3b2a1a', halo: 'rgba(239,226,196,0.9)', land: ['#e8dcb8', '#e4d4ac', '#dccaa0', '#d3be94', '#cbb489', '#e8dcb8'], sea: ['#d7e2d2', '#bcd0c6'], contour: 'rgba(120,80,40,0.55)', depth: 'rgba(70,100,110,0.45)', coast: '#5d6f6a', water: '#c9d9cf', bank: '#5d6f6a', building: '#9c7d5c', buildingEdge: '#5a4128', landmark: '#7a2e1e', roadCasing: '#5a4128', tree: '#b9c79a', treeEdge: '#7d8c5a', shade: 0.6,
    mainRoad: '#c8553d', roadFill: '#f8efd8', track: '#7a4f2a', rail: '#3b2a1a', coverFill: 'rgba(150,155,90,0.16)', coverInk: 'rgba(95,90,45,0.7)', treeFill: 'rgba(160,165,100,0.45)', treeLine: '#6a6436' },
  blueprint: { desk: '#0b1a2e', paper: '#12345e', frame: '#d6e6ff', ink: '#e8f1ff', halo: 'rgba(18,52,94,0.9)', land: ['#16406f', '#1a4777', '#1e4e80', '#225588', '#265c90'], sea: ['#0f2c52', '#0b2242'], contour: 'rgba(200,225,255,0.35)', depth: 'rgba(200,225,255,0.25)', coast: '#d6e6ff', water: '#0f2c52', bank: '#d6e6ff', building: '#2e6aa8', buildingEdge: '#d6e6ff', landmark: '#d6e6ff', roadCasing: '#d6e6ff', tree: '#1f5a7a', treeEdge: '#9cc2e8', shade: 0.4,
    mainRoad: '#2a5e96', roadFill: '#12345e', track: '#d6e6ff', rail: '#d6e6ff', coverFill: 'rgba(120,170,230,0.12)', coverInk: 'rgba(200,225,255,0.55)', treeFill: 'rgba(120,170,230,0.10)', treeLine: 'rgba(200,225,255,0.7)' },
  film: { desk: '#060708', paper: '#121417', frame: '#55595e', ink: '#f5f1e8', halo: 'rgba(10,11,13,0.9)', land: ['#1d2420', '#222a24', '#2a2f27', '#30302a', '#373531'], sea: ['#0e1a24', '#0a131b'], contour: 'rgba(200,180,140,0.22)', depth: 'rgba(80,140,200,0.25)', coast: '#4d7ea6', water: '#13283a', bank: '#4d7ea6', building: '#3b3a38', buildingEdge: '#5a5853', landmark: '#d9a441', roadCasing: '#000000', tree: '#23402a', treeEdge: '#2f5a37', shade: 0.6,
    mainRoad: '#d9a441', roadFill: '#77736b', track: '#8a8478', rail: '#c9c4b8', coverInk: 'rgba(200,200,170,0.28)', treeFill: '#2c4a33', treeLine: '#1a2e20' },
};

const ownPalettes = new WeakMap<World, { rev: number; by: Map<string, FlatPalette> }>();
/** The colours a flat map is drawn in: its look's, or those of a look of the user's own (D413: the look it was made from, with the colours changed). */
export function paletteOf(world: World | null | undefined, f: Pick<FlatSettings, 'look' | 'own'>): FlatPalette {
  const mine = world && f.own ? myLook(world, f.own) : undefined;
  if (!world || !mine) return PALETTES[f.look] ?? PALETTES.topographic;
  const rev = world.tableRevision('flat_kind');
  let c = ownPalettes.get(world);
  if (!c || c.rev !== rev) ownPalettes.set(world, (c = { rev, by: new Map() }));
  let p = c.by.get(mine.id);
  if (!p) c.by.set(mine.id, (p = { ...PALETTES[mine.base], ...(mine.colours as Partial<FlatPalette>), base: mine.base }));
  return p;
}
/** A map's look as a word, for the pictures kept between frames: another word, and they are drawn again. */
export function lookKey(world: World | null | undefined, f: Pick<FlatSettings, 'look' | 'own'> & { marks?: Pick<FlatSettings['marks'], 'glow'> }): string {
  const mine = world && f.own ? myLook(world, f.own) : undefined;
  // (The glow on roads is in the pictures kept of them, D631: another word when it is on.)
  return (mine ? `${mine.base}/${mine.id}/${hashText(JSON.stringify(mine.colours))}` : f.look) + (f.marks?.glow ? '|glow' : '');
}

/** Plan metres → view pixels: x' = e + a·x, y' = f − a·y. */
export interface PlanXform { a: number; e: number; f: number; R: number }
export function planXform(view: View, radiusM: number): PlanXform {
  const s = view.projection.scale(), t = view.projection.translate();
  return { a: s / radiusM, e: t[0], f: t[1], R: radiusM };
}
/** The plan box in view (plan metres), with a margin of `pad` pixels. */
export function viewBox(x: PlanXform, view: View, pad = 0): BBox {
  const r = view.rotation ? cornerReach(view) : 0;
  const cx = r ? view.cx : view.width / 2, cy = r ? view.cy : view.height / 2, hw = (r || view.width / 2) + pad, hh = (r || view.height / 2) + pad;
  return [(cx - hw - x.e) / x.a, (x.f - (cy + hh)) / x.a, (cx + hw - x.e) / x.a, (x.f - (cy - hh)) / x.a];
}
const grownBy = (b: BBox, m: number): BBox => (m ? [b[0] - m, b[1] - m, b[2] + m, b[3] + m] : b);
const meets = (a: BBox, b: BBox) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];

/**
 * What of the plan is being drawn: the view (one box, no corners), or, while only strips of a kept picture are drawn
 * (the map dragged: the strips the view now lacks, with room ahead), each strip: its box in plan metres with `pad`
 * pixels around, and its corners in view pixels to cut the drawing at (D428). Before, a strip was drawn from the
 * things of the view: the things of the room ahead were missing, and every thing in view was gone through for it.
 */
function drawnBoxes(c: CanvasRenderingContext2D, x: PlanXform, view: View, pad: number): Array<{ vb: BBox; cut: number[] | null }> {
  const region = paintRegionNow();
  if (!region || !region.length || typeof c.getTransform !== 'function') return [{ vb: viewBox(x, view, pad), cut: null }];
  const m = c.getTransform();
  const det = m.a * m.d - m.b * m.c;
  if (!det) return [{ vb: viewBox(x, view, pad), cut: null }];
  return region.map(([rx, ry, rw, rh]) => {
    const cut: number[] = [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [X, Y] of [[rx, ry], [rx + rw, ry], [rx + rw, ry + rh], [rx, ry + rh]]) {
      const px = (m.d * (X - m.e) - m.c * (Y - m.f)) / det, py = (m.a * (Y - m.f) - m.b * (X - m.e)) / det;
      cut.push(px, py);
      x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
    }
    return { vb: [(x0 - pad - x.e) / x.a, (x.f - (y1 + pad)) / x.a, (x1 + pad - x.e) / x.a, (x.f - (y0 - pad)) / x.a] as BBox, cut };
  });
}
/** Draw each of the boxes of `drawnBoxes`, a strip cut at its own edges (so nothing is drawn twice where their margins cross). */
function eachBox(c: CanvasRenderingContext2D, boxes: Array<{ vb: BBox; cut: number[] | null }>, fn: (vb: BBox) => void): void {
  for (const { vb, cut } of boxes) {
    if (!cut || boxes.length === 1) { fn(vb); continue; }
    c.save();
    c.beginPath(); c.moveTo(cut[0], cut[1]); for (let i = 2; i < cut.length; i += 2) c.lineTo(cut[i], cut[i + 1]); c.closePath(); c.clip();
    fn(vb);
    c.restore();
  }
}

let grainCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
/**
 * (D8010, D8014) The paper grain: 256 pixels square, each pixel white or black at up to 3.5 in 100 (1.5 on average),
 * a pixel or two fine; the same every time. (At first it had soft blots of 8 pixels under the specks, at up to 5.5
 * in 100: they showed at a glance as mottling on plain land.)
 */
function grainTile(): HTMLCanvasElement | OffscreenCanvas {
  if (grainCanvas) return grainCanvas;
  const N = 256, cv: HTMLCanvasElement | OffscreenCanvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(N, N) : Object.assign(document.createElement('canvas'), { width: N, height: N });
  const cc = cv.getContext('2d') as CanvasRenderingContext2D, img = cc.createImageData(N, N), d = img.data;
  let a = 12345;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const w = new Float32Array(N * N).map(() => rnd() * 2 - 1);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // A speck, with a little of its right and lower neighbours (the fibre of paper: a pixel or two, never a blot).
    const g = 0.7 * w[y * N + x] + 0.15 * w[y * N + ((x + 1) & 255)] + 0.15 * w[((y + 1) & 255) * N + x], o = (y * N + x) * 4, k = g > 0 ? 255 : 0;
    d[o] = k; d[o + 1] = k; d[o + 2] = k; d[o + 3] = Math.abs(g) * 255 * 0.035;
  }
  cc.putImageData(img, 0, 0);
  return (grainCanvas = cv);
}

const shoreCache = new WeakMap<Thing, { key: string; geom: number[] }>();
/** (D8004) A river's line to the shore: cut where it first runs into the sea after having been on land. */
function riverToShore(t: Thing, hs: Heights, sea: number): number[] {
  const key = `${hs.key}|${sea}`, was = shoreCache.get(t);
  if (was && was.key === key) return was.geom;
  const g = t.geom, out: number[] = [];
  let land = false;
  for (let i = 0; i < g.length; i += 2) {
    if (i) {
      // Along the piece in steps of a cell.
      const ax = g[i - 2], ay = g[i - 1], bx = g[i], by = g[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / hs.cell));
      let cut = -1;
      for (let k = 1; k <= n; k++) { const wet = heightAt(hs, ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n) < sea; if (!wet) land = true; else if (land) { cut = k; break; } }
      if (cut >= 0) { out.push(ax + ((bx - ax) * cut) / n, ay + ((by - ay) * cut) / n); break; }
    } else land = heightAt(hs, g[0], g[1]) >= sea;
    out.push(g[i], g[i + 1]);
  }
  shoreCache.set(t, { key, geom: out });
  return out;
}

let fineField: SurfaceField | null = null;
/** (D8015) The side of a near picture, pixels; and how far apart its height lines are worked out, pixels. */
const FINE = 256, FINE_STEP = 2;
type CellBox = [number, number, number, number];
interface FineLine { level: number; path: Path2D; index: boolean }
/** A part of the ground for the screen's pixels: `L` its fineness (2^(L/2) pixels a cell), `I`, `J` its place from the map's north-west corner. */
interface FineTile { L: number; I: number; J: number; canvas: HTMLCanvasElement | OffscreenCanvas | null; made: boolean; /** Pixels of it to draw again. */ dirty: CellBox | null; nodes: Float32Array | null; nodesOld: boolean; lines: Map<number, FineLine[]>; used: number }
/** The near pictures of one map's ground in one look, kept while the look stays: where the heights change they are drawn again in part. */
interface FineSet { rest: string; gp: GroundPicture; h: Float32Array; /** (D8017, D8066) The finer heights it was drawn from. */ finer: readonly FineLayer[]; liveN: number; wasLive: boolean; interval: number; sea: number; tiles: Map<string, FineTile>; wanted: Set<string>; /** Those just outside the view: made when the view rests. */ ring: Set<string>; drawn: number; timer: ReturnType<typeof setTimeout> | null; L: number; before: number; clock: number; work: ((t: FineTile) => void) | null; told: number }
/** (D8064) The map's frame on the screen: its left, top, right and bottom edges, pixels. */
const frameEdges = (f: FlatSettings, x: PlanXform): [number, number, number, number] => { const [w, s, e, n] = frameOf(f); return [x.e + w * x.a, x.f - n * x.a, x.e + e * x.a, x.f - s * x.a]; };
/** (D8064) The same as a rectangle: left, top, width, height. */
const frameRect = (f: FlatSettings, x: PlanXform): [number, number, number, number] => { const [w, s, e, n] = frameOf(f); return [x.e + w * x.a, x.f - n * x.a, (e - w) * x.a, (n - s) * x.a]; };
/** The finer heights of a ground, coarser first (D8017, D8066). */
const finerOf = (hs: Heights): FineLayer[] => [...(hs.kept ?? []), ...(hs.fine ? [hs.fine] : [])];
const boxJoin = (a: CellBox | null, b: CellBox | null): CellBox | null => (!a || a[0] > a[2] || a[1] > a[3] ? b : !b || b[0] > b[2] || b[1] > b[3] ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
/** The cells in which two grounds of the same size differ (null: none). */
function differing(a: Float32Array, b: Float32Array, cols: number): CellBox | null {
  if (a === b || a.length !== b.length) return null;
  let c0 = Infinity, c1 = -1, r0 = -1, r1 = -1;
  const rows = a.length / cols;
  for (let r = 0; r < rows; r++) {
    const o = r * cols;
    let lo = -1, hi = -1;
    for (let c = 0; c < cols; c++) if (a[o + c] !== b[o + c]) { lo = c; break; }
    if (lo < 0) continue;
    for (let c = cols - 1; c >= lo; c--) if (a[o + c] !== b[o + c]) { hi = c; break; }
    if (r0 < 0) r0 = r;
    r1 = r; if (lo < c0) c0 = lo; if (hi > c1) c1 = hi;
  }
  return r0 < 0 ? null : [c0, r0, c1, r1];
}

/** What the painter keeps between frames, per map. */
interface GroundPicture { /** (D8013) A part of it drawn again (a stroke under way). */ repaint?: (box: [number, number, number, number]) => void; liveN?: number; /** (D8015) A part of it for the screen's pixels, seen from near. */ fine?: (dd: Uint8ClampedArray, n: number, X0: number, Y0: number, res: number, sub?: [number, number, number, number] | null, /** (D8066) Metres to a pixel of the view it is for: what a grown map's shading goes by. */ seen?: number) => void; /** The key without the heights': the same look on other heights. */ rest: string; /** How far a changed height changes the picture round it, cells. */ reach: number; /** What it was painted from, kept to hand it on to the next heights in the same look. */ h?: Float32Array; live?: boolean; img?: ImageData; sky?: Float32Array | null; off?: Float32Array | null; key: string; canvas: HTMLCanvasElement | OffscreenCanvas | null; contours: Map<string, Array<{ level: number; path: Path2D; index: boolean; lines: number[][] }>>; spots: Array<{ x: number; y: number; h: number }> | null }

/** The content of a flat map that its pictures depend on (kept pictures are drawn again when it changes). */
export function flatContentKey(world: World, spaceId: string): string {
  const sp = world.get('map_space', spaceId);
  return `${world.tableRevision('flat_thing')}|${world.tableRevision('flat_chunk')}|${world.tableRevision('flat_kind')}|${world.tableRevision('flat_tile')}|${sp?.settings.length ?? 0}|${hashText(sp?.settings ?? '')}|${strokeEpoch()}`;
}
/** Whether a flat map has a video or an animation on the ground (its kept picture changes with the moment, D386). */
export function flatMoves(world: World, spaceId: string): boolean {
  for (const t of thingsOf(world, spaceId)) {
    if (t.kind !== 'picture' || t.props.on === 'screen' || t.props.pin) continue;
    const file = String(t.props.file ?? '');
    if (/\.(mp4|webm|mov)$/i.test(file) || (mayAnimate(file) && isAnimation(file))) return true;
  }
  return false;
}
function hashText(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

/** A part of a flat map drawn alone, for sending to other software (D384): one layer, or a part of the ground or the sheet. */
export type FlatPart = 'paper' | 'colours' | 'shading' | 'contours' | 'heights' | 'along' | 'districts' | 'sheet';
export interface FlatOnly { layer?: string; part?: FlatPart }

/**
 * A context that measures as `c` does and draws nothing: for working out where names go (they keep apart from
 * names of other layers) when only some of them are drawn.
 */
function ghostOf(c: CanvasRenderingContext2D): CanvasRenderingContext2D {
  const quiet = new Set(['fill', 'stroke', 'fillText', 'strokeText', 'fillRect', 'strokeRect', 'drawImage', 'putImageData', 'clearRect']);
  return new Proxy(c, {
    get(t, k) { if (typeof k === 'string' && quiet.has(k)) return () => undefined; const v = Reflect.get(t, k, t); return typeof v === 'function' ? v.bind(t) : v; },
    set(t, k, v) { return Reflect.set(t, k, v, t); },
  });
}

export class FlatPainter {
  private ground = new Map<string, GroundPicture>();
  private fineSets = new Map<string, FineSet>();
  private fineScratch: ImageData | null = null;
  /** (D8015) The near pictures of the last drawing: how many it showed, how many were still to be made, how many it made and in what time. */
  lastFine = { shown: 0, pending: 0, made: 0, ms: 0, level: 0 };
  private groundKept = new Map<string, GroundPicture>();
  /** (D639) The hachures of the ground drawn: its steep slope, and its strokes by tile (a Path2D of wedges), made as seen. */
  private hach: { key: string; fields: Map<number, SlopeField>; tiles: Map<string, { path: Path2D; used: number }>; stale: Map<string, { path: Path2D; used: number }>; wanted: Map<string, () => void>; timer: ReturnType<typeof setTimeout> | null; clock: number } | null = null;
  /** Set while sending to other software (D384): only this layer or part is drawn (hidden layers too). */
  only: FlatOnly | null = null;
  /** (D634) Photo pins left undrawn: a web page draws them itself, at one size whatever the zoom. */
  skipPins = false;
  /** Whose videos are drawn: the working view's or an export's (each seeks its own, D386). */
  mediaChannel: MediaChannel = 'live';
  /**
   * Set for a small picture of the working view (D429): though drawn as an export is, a great city's squares come from
   * far pictures made a few at a time (`lastCity.pending` says how many are still to come), so the app is not held up.
   */
  sketch = false;
  /** Whether a thing is drawn now. */
  private draws(t: Thing): boolean { return !this.only || (!!this.only.layer && t.layer === this.only.layer); }
  /** Whether a part of the map (not a layer's things) is drawn now. */
  private drawsPart(p: FlatPart): boolean { return !this.only || this.only.part === p; }
  /** The things kept singly that are shown (and the layer drawn alone, though hidden). */
  private shownOf(world: World, spaceId: string, f: FlatSettings): Thing[] { return thingsOf(world, spaceId).filter((t) => (shownThing(f, t) || (!!this.only?.layer && t.layer === this.only.layer)) && this.seen(f, t)); }

  // ---------------------------------------------------------------------------------------------- levels and years (D393)

  /** The year the map is seen in (the timeline's; null: no year, everything stands). */
  year: number | null = null;
  /** How strongly things are drawn just now (those not on the level in front: faintly). */
  private fade = 1;
  /** The close-up's version the map being drawn shows (D416; 0: none). */
  private close = 0;
  /** Heights seen on the map being drawn (D419): buildings coloured by their height; how a shadow falls for a height of 1 (0, 0: none). */
  private heights = false;
  /** The glow on bright roads is on (D631). */
  private glow = false;
  private sun: [number, number] = [0, 0];
  /** The map tilted (D421), and where the light comes from for the walls. */
  private tilt = false;
  private light: [number, number] = [-0.6, -0.8];
  /** (D8050) The version of the town drawing the map being drawn keeps (0: as before) and its look; where its light is and how its shadows fall; whether this drawing shows towns from far. */
  private town = 0;
  private townLook: TownLook = 'roofs';
  private townLight: [number, number] = [-Math.SQRT1_2, Math.SQRT1_2];
  private townCast: [number, number] = [Math.SQRT1_2, -Math.SQRT1_2];
  private townFar = false;
  private towns = new TownPainter();
  private highs = new WeakMap<Thing, number>();
  private highsRev = -1;
  private shadowLayer: OffscreenCanvas | null = null;
  /** How high a thing stands, m (0: not known), kept while the kinds are the same. */
  private highOf(t: Thing): number {
    let h = this.highs.get(t);
    if (h === undefined) this.highs.set(t, (h = heightOf(t) ?? 0));
    return h;
  }
  /** A building's colour: its own, its kind's or the look's; with heights seen, the colour of its height's step (the lowest as ever). */
  private buildingFill(props: Record<string, unknown>, k: { colour?: string; landmark: boolean }, pal: FlatPalette, high: number): string {
    const step = this.heights ? heightStep(high) : 0;
    return step ? heightColour(pal, step) : String(props.colour ?? k.colour ?? (k.landmark ? pal.landmark : pal.building));
  }
  /**
   * The shadows of the buildings (D419), under them: each footprint drawn out the way the sun throws it, all in one
   * even shade (drawn apart and laid on once, so shadows that cross are no darker).
   */
  private drawShadows(c: CanvasRenderingContext2D, things: readonly Thing[], pal: FlatPalette, x: PlanXform, vb: BBox): void {
    const [sx, sy] = this.sun;
    if (!sx && !sy) return;
    const shade = lightOf(pal.paper) ? 0.24 : 0.42, cv = c.canvas as { width?: number; height?: number } | undefined;
    // (Each shadow is filled by itself on a sheet of its own, and the sheet laid on once: one path of them all took
    // ten times as long, and laid on one by one they would darken each other.)
    const sheet = typeof OffscreenCanvas !== 'undefined' && !!cv && cv.width! > 0 && cv.height! > 0 && typeof c.getTransform === 'function';
    let g = c, any = false;
    const begin = () => {
      any = true;
      if (!sheet) { c.save(); c.globalAlpha *= shade; c.fillStyle = '#000'; return; }
      if (!this.shadowLayer || this.shadowLayer.width !== cv!.width || this.shadowLayer.height !== cv!.height) this.shadowLayer = new OffscreenCanvas(cv!.width!, cv!.height!);
      g = this.shadowLayer.getContext('2d') as unknown as CanvasRenderingContext2D;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv!.width!, cv!.height!);
      g.setTransform(c.getTransform()); g.fillStyle = '#000';
    };
    const X = (v: number) => x.e + v * x.a, Y = (v: number) => x.f - v * x.a;
    for (const t of things) {
      if (t.kind !== 'building') continue;
      const h = this.highOf(t);
      if (!(h > 0)) continue;
      const dx = sx * h, dy = sy * h;
      if (Math.hypot(dx, dy) * x.a < 1.5) continue;
      const b = bboxOf(t);
      if (!meets([Math.min(b[0], b[0] + dx), Math.min(b[1], b[1] + dy), Math.max(b[2], b[2] + dx), Math.max(b[3], b[3] + dy)], vb)) continue;
      if (!any) begin();
      const q = t.geom, m = q.length;
      let area = 0;
      for (let i = 0; i < m; i += 2) { const j = (i + 2) % m; area += q[i] * q[j + 1] - q[j] * q[i + 1]; }
      // (Every piece turns the same way, so together they fill as one shape: the footprint where the roof's
      // shadow falls, and each wall's between it and the wall.)
      g.beginPath();
      if (area >= 0) { g.moveTo(X(q[0] + dx), Y(q[1] + dy)); for (let i = 2; i < m; i += 2) g.lineTo(X(q[i] + dx), Y(q[i + 1] + dy)); }
      else { g.moveTo(X(q[m - 2] + dx), Y(q[m - 1] + dy)); for (let i = m - 4; i >= 0; i -= 2) g.lineTo(X(q[i] + dx), Y(q[i + 1] + dy)); }
      g.closePath();
      for (let i = 0; i < m; i += 2) {
        const j = (i + 2) % m, ax = q[i], ay = q[i + 1], bx = q[j], by = q[j + 1], turn = (bx - ax) * dy - (by - ay) * dx;
        if (Math.abs(turn) < 1e-6) continue;
        g.moveTo(X(ax), Y(ay));
        if (turn > 0) { g.lineTo(X(bx), Y(by)); g.lineTo(X(bx + dx), Y(by + dy)); g.lineTo(X(ax + dx), Y(ay + dy)); }
        else { g.lineTo(X(ax + dx), Y(ay + dy)); g.lineTo(X(bx + dx), Y(by + dy)); g.lineTo(X(bx), Y(by)); }
        g.closePath();
      }
      g.fill();
    }
    if (!any) return;
    if (!sheet) { c.restore(); return; }
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha *= shade; c.drawImage(this.shadowLayer!, 0, 0);
    c.restore();
  }
  /** Whether a thing is on the map now: standing in the year seen, and not on a level that is hidden. */
  seen(f: FlatSettings, t: { kind: string; props: Record<string, unknown> }): boolean {
    return standsIn(t, this.year) && !(f.levels.length > 0 && f.others === 'hidden' && levelOf(f, t) !== f.front);
  }
  /** Whether a thing lies on the level in front (on a map without levels of its own: always). */
  inFront(f: FlatSettings, t: { kind: string; props: Record<string, unknown> }): boolean { return !f.levels.length || f.others === 'full' || levelOf(f, t) === f.front; }
  /**
   * What of the timeline's date changes a map's picture: how many of the years in which something on it is built or
   * gone have come (D429: between two such years nothing changes, and the pictures are kept), and its sea and ground.
   */
  viewKey(world: World, spaceId: string): string {
    return `${hasYears(world, spaceId) ? yearBand(mapYears(world, spaceId), this.year) : ''}${this.stillKey(world, spaceId)}`;
  }
  /** The sea's level and the ground's changes in force in the year shown (D424, D426): a map with none says the same in every year. */
  private stillKey(world: World, spaceId: string): string {
    const g = flatOf(world.get('map_space', spaceId))?.ground;
    return g ? `|${seaIn(g, this.year)}|${groundIn(world, spaceId, this.year)}` : '';
  }
  /** Draw lists of things level by level: the levels behind faintly first, the level in front over them. */
  private eachLevel(c: CanvasRenderingContext2D, f: FlatSettings, lists: () => Iterable<readonly Thing[]>, fn: (things: readonly Thing[]) => void): void {
    if (!f.levels.length || f.others !== 'faint') { for (const things of lists()) fn(things); return; }
    for (const front of [false, true]) {
      c.save();
      this.fade = front ? 1 : 0.28; c.globalAlpha *= this.fade;
      for (const things of lists()) { const part = things.filter((t) => (levelOf(f, t) === f.front) === front); if (part.length) fn(part); }
      c.restore(); this.fade = 1;
    }
  }

  // ---------------------------------------------------------------------------------------------- a city's numbers
  //
  // What is kept by the square kilometre (D391) is drawn in one of three ways. Near in (few squares in view): its
  // things are drawn with the things kept singly, by the same routines, so they look the same. Far out: from kept
  // pictures of 256 pixels, each of one square or of 2, 4, 8… squares a side, made once by those same routines and
  // laid on the view (two million buildings are then some sixty pictures). For a picture made of the map (an export,
  // a poster, a layer sent to other software): always the things themselves, a few squares at a time.

  /** Called when far pictures have been made after a drawing that lacked them (the view is then drawn again). */
  onTiles: (() => void) | null = null;
  /** Changes whenever a far picture is made: kept pictures of the map drawn before are no longer right. */
  tilesEpoch = 0;
  /** How the last drawing took the squares' things: 'near', 'far', 'exact' ('' with none); how many far pictures it made. */
  lastCity = { mode: '' as '' | 'near' | 'far' | 'exact', made: 0, pending: 0, makeMs: 0 };
  private tiles = new Map<string, FarTile>();
  private wanted = new Map<string, () => void>();
  private tilesTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * What to draw of a map in a view: whether its squares are drawn from far pictures, and its things in lists to
   * draw one after another (one list, but for a picture of a great part of a city: then some squares at a time, the
   * things kept singly last).
   */
  private scene(world: World, spaceId: string, f: FlatSettings, x: PlanXform, vb: BBox, whole: BBox = vb, town = false): { far: boolean; lists: () => Iterable<Thing[]>; one: boolean } {
    const rows = this.shownOf(world, spaceId, f).filter((t) => this.draws(t));
    // (Far or near is said by the whole view, so a strip of it is drawn as the rest was.)
    const inView = chunksIn(world, spaceId, whole), squares = whole === vb && !town ? inView : chunksIn(world, spaceId, town ? this.lightward(world, spaceId, vb) : vb);
    // (D8053) A town drawn by its size on screen: from far how built it is, whatever number of buildings it has. (With the
    // heights seen: its buildings in the heights' colours from any distance, as before.)
    if (town && !this.heights && this.farOff(inView, x)) { this.lastCity.mode = !inView.length ? '' : this.mediaChannel === 'export' && !this.sketch ? 'exact' : 'far'; return { far: true, one: true, lists: () => [rows] }; }
    if (!inView.length && !squares.length) { this.lastCity.mode = ''; return { far: false, one: true, lists: () => [rows] }; }
    const exact = !!this.only || (this.mediaChannel === 'export' && !this.sketch);
    let n = 0;
    for (const r of inView) n += headOf(r).n;
    const far = (!town || this.heights) && !exact && CHUNK_M * x.a < FAR_PX && n > FAR_COUNT;
    // (Near in, the far pictures asked for and not yet made are no longer wanted.)
    if (!far && !exact && !paintRegionNow() && this.wanted.size && !(f.town && !f.heights && this.farOff(inView, x))) { this.wanted.clear(); this.lastCity.pending = 0; }
    this.lastCity.mode = far ? 'far' : exact ? 'exact' : 'near';
    if (far) return { far, one: true, lists: () => [rows] };
    const shown = (t: Thing) => (shownThing(f, t) || (!!this.only?.layer && t.layer === this.only.layer)) && this.draws(t) && this.seen(f, t);
    if (squares.length <= 150) {
      const all: Thing[] = [];
      for (const r of squares) for (const t of chunkThings(r)) if (shown(t)) all.push(t);
      for (const t of rows) all.push(t);
      return { far, one: true, lists: () => [all] };
    }
    return { far, one: false, lists: function* () {
      for (let k = 0; k < squares.length; k += 40) { const part: Thing[] = []; for (const r of squares.slice(k, k + 40)) for (const t of chunkThings(r)) if (shown(t)) part.push(t); yield part; }
      yield rows;
    } };
  }

  /** (D8053) Whether towns are so small on the screen that they are drawn as how built they are: from 6 m a pixel, a great city from 5. */
  private farOff(inView: readonly FlatChunkRow[], x: PlanXform): boolean {
    if (x.a < 1 / TOWN_FAR) return true;
    if (x.a >= 1 / TOWN_FAR_GREAT) return false;
    let n = 0;
    for (const r of inView) n += headOf(r).n;
    return n > FAR_COUNT;
  }
  private tallest = new WeakMap<readonly Thing[], number>();
  private litFrom: { vb: BBox; rev: number; sx: number; sy: number; box: BBox } | null = null;
  /** (D8051) A box grown towards the light by the longest shadow that may fall into it from there. */
  private lightward(world: World, spaceId: string, vb: BBox): BBox {
    const [sx, sy] = this.townLook === 'plan' && !this.heights ? [0, 0] : this.townCast;
    if (!sx && !sy) return vb;
    const was = this.litFrom;
    if (was && was.vb === vb && was.rev === world.revision && was.sx === sx && was.sy === sy) return was.box;
    const grown = (m: number): BBox => [Math.min(vb[0], vb[0] - sx * m), Math.min(vb[1], vb[1] - sy * m), Math.max(vb[2], vb[2] - sx * m), Math.max(vb[3], vb[3] - sy * m)];
    // (The tallest of the buildings kept singly, wherever they stand, and of the squares near.)
    const ones = thingsOf(world, spaceId);
    let tall = this.tallest.get(ones);
    if (tall === undefined) { tall = 30; for (const t of ones) if (t.kind === 'building') tall = Math.max(tall, heightOf(t) ?? 0); this.tallest.set(ones, tall = Math.min(1000, tall)); }
    for (const r of chunksIn(world, spaceId, grown(600))) { const h = headOf(r); tall = Math.max(tall, Math.min(600, h.b === undefined ? 250 : h.h ?? 0)); }
    const box = grown(tall);
    this.litFrom = { vb, rev: world.revision, sx, sy, box };
    return box;
  }
  /** (D8053) The buildings kept singly, by the square kilometre, with a number that is another when any of them is. */
  private ones: { of: readonly Thing[]; by: Map<string, { i: number; j: number; sig: number; years: number[]; things: Thing[] }> } | null = null;
  private onesOf(world: World, spaceId: string) {
    const all = thingsOf(world, spaceId);
    if (this.ones?.of === all) return this.ones.by;
    const by = new Map<string, { i: number; j: number; sig: number; years: number[]; things: Thing[] }>();
    for (const t of all) {
      if (t.kind !== 'building' || t.geom.length < 6) continue;
      const b = bboxOf(t), i = Math.floor((b[0] + b[2]) / 2 / CHUNK_M), j = Math.floor((b[1] + b[3]) / 2 / CHUNK_M), key = `${i}:${j}`;
      let e = by.get(key);
      if (!e) by.set(key, (e = { i, j, sig: 17, years: [], things: [] }));
      let n = this.serials.get(t);
      if (n === undefined) this.serials.set(t, (n = ++this.serial));
      e.sig = (Math.imul(e.sig, 31) + n) | 0;
      for (const y of [t.props.built, t.props.gone]) if (typeof y === 'number' && !e.years.includes(y)) e.years.push(y);
      e.things.push(t);
    }
    this.ones = { of: all, by };
    return by;
  }
  private serials = new WeakMap<Thing, number>();
  private serial = 0;

  /**
   * (D8053) A far picture of a town: how built each part of it is, as a tint, from the small pictures its squares keep
   * (its buildings are not read), and its main lines over it. Only where something of a square is hidden, of another
   * level or not there in the year shown are its things read.
   */
  private farTown(world: World, spaceId: string, f: FlatSettings, pal: FlatPalette, R: number, box: BBox, rows: readonly FlatChunkRow[], level: number, passes: Set<string>, cast: readonly [number, number]): HTMLCanvasElement | OffscreenCanvas | null {
    const N = 256, side = box[2] - box[0], a = N / side;
    if (typeof OffscreenCanvas === 'undefined') return null;
    const cv = new OffscreenCanvas(N, N), cc = cv.getContext('2d') as unknown as CanvasRenderingContext2D | null;
    if (!cc) return null;
    const i0 = Math.round(box[0] / CHUNK_M), j0 = Math.round(box[1] / CHUNK_M), st = townStyle(pal, f.townLook);
    const hidden = new Map<string, boolean>();
    const shows = (layer: string) => { let h = hidden.get(layer); if (h === undefined) { const l = f.layers.find((q) => q.id === layer); hidden.set(layer, (h = !l || !!l.hidden || f.hidden.includes(l.group))); } return !h; };
    const faint = f.levels.length > 0 && f.others === 'faint', front = (t: { kind: string; props: Record<string, unknown> }) => levelOf(f, t) === f.front;
    const whole = (r: FlatChunkRow) => !f.levels.length && wholeIn(r, this.year) && Object.keys(headOf(r).layers).every(shows);
    // (The buildings kept singly in one square, as specks.)
    const single = (things: readonly Thing[]): ChunkFar['specks'] => things.map((t) => { const b = bboxOf(t), w = b[2] - b[0], h = b[3] - b[1], k = w > 0 && h > 0 ? Math.sqrt(Math.min(1, Math.abs(ringArea(t.geom)) / (w * h))) : 1; return { layer: t.layer, props: t.props, at: Float32Array.of((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, w * k, h * k) }; });
    let any = false;
    if (!level) {
      // From 5 to 8 m a pixel every building is still drawn, and the streets as from near: how built a part is would be a blur.
      const x: PlanXform = { a, e: -box[0] * a, f: box[3] * a, R }, wide = grownBy(box, TOWN_REACH);
      for (const near of faint ? [false, true] : [true]) {
        cc.globalAlpha = near ? 1 : 0.28;
        const mine = (t: { layer: string; props: Record<string, unknown> }, kind: string) => shows(t.layer) && this.seen(f, { kind, props: t.props }) && (!faint || front({ kind, props: t.props }) === near);
        if (passes.has('flat-roads')) for (const r of rows) { const lines = chunkFar(r).rest.filter((t) => mine(t, t.kind)); if (lines.length) { any = true; this.drawRoads(cc, world, spaceId, lines, pal, x, grownBy(box, 4 / a)); } }
        if (!passes.has('flat-buildings')) continue;
        const specks: ChunkFar['specks'] = [];
        for (const r of chunksIn(world, spaceId, wide)) for (const s of chunkFar(r).specks) if (mine(s, 'building')) specks.push(s);
        for (const o of this.onesOf(world, spaceId).values()) if (meets([o.i * CHUNK_M, o.j * CHUNK_M, (o.i + 1) * CHUNK_M, (o.j + 1) * CHUNK_M], wide)) for (const s of single(o.things)) if (mine(s, 'building')) specks.push(s);
        if (specks.length) { any = true; drawSpecks(cc, specks, st, x, box, cast); }
      }
      return any ? cv : null;
    }
    if (passes.has('flat-buildings')) {
      const field = builtField(side / CHUNK_M, N), edge = field.margin * field.pool * BUILT_CELL, wide: BBox = [box[0] - edge, box[1] - edge, box[2] + edge, box[3] + edge];
      const lay = (specks: ChunkFar['specks'], i: number, j: number) => {
        const seen = specks.filter((s) => shows(s.layer) && this.seen(f, { kind: 'building', props: s.props }));
        for (const near of faint ? [true, false] : [true]) { const part = faint ? seen.filter((s) => front({ kind: 'building', props: s.props }) === near) : seen; if (part.length) { layField(field, builtFrom(part, i, j), i - i0, j - j0, near ? 1 : 0.28); any = true; } }
      };
      for (const r of chunksIn(world, spaceId, wide)) {
        const h = headOf(r);
        if (!Object.keys(h.sorts).some((s) => s.startsWith('building'))) continue;
        if (whole(r)) { layField(field, builtOf(r), r.i - i0, r.j - j0); any = true; } else lay(chunkFar(r).specks, r.i, r.j);
      }
      for (const o of this.onesOf(world, spaceId).values()) {
        if (!meets([o.i * CHUNK_M, o.j * CHUNK_M, (o.i + 1) * CHUNK_M, (o.j + 1) * CHUNK_M], wide)) continue;
        lay(single(o.things), o.i, o.j);
      }
      if (any) drawBuilt(cc, field, st, N, level <= 1 ? 0 : level === 2 ? 0.5 : 1, { whole: f.town >= TONES_FROM, tones: this.toned(f, st) ? toneField(field, box, tonedParts(world, spaceId)) : null });
    }
    if (passes.has('flat-roads')) {
      const by = new Map<string, Path2D>();
      for (const r of rows) {
        const mains = whole(r) ? mainsOf(r) : mainsFrom(chunkFar(r).rest.filter((t) => shows(t.layer) && this.seen(f, t) && (!faint || front(t))), r.i, r.j);
        for (const cls of Object.keys(mains)) {
          let p = by.get(cls);
          if (!p) by.set(cls, (p = new Path2D()));
          for (const g of mains[cls]) for (let k = 0; k < g.length; k += 2) { const px = (r.i * CHUNK_M + g[k] - box[0]) * a, py = (box[3] - r.j * CHUNK_M - g[k + 1]) * a; if (k) p.lineTo(px, py); else p.moveTo(px, py); }
        }
      }
      // (A picture is shown at half to the whole of its size, so its lines are drawn somewhat wider.)
      const lines = [...by].map(([cls, p]) => ({ k: roadClass(cls), p })).filter((l) => l.k.main || l.k.style === 'rail' || (l.k.style === 'road' && level <= (l.k.width >= 10 ? 2 : 1))).sort((p, q) => p.k.rank - q.k.rank);
      if (lines.length) any = true;
      cc.lineJoin = 'round'; cc.lineCap = 'round';
      const thin = level >= 3 ? 0.75 : 1, tone = this.roadTones(pal);
      for (const { k, p } of lines) if (k.main) { cc.strokeStyle = tone.casing(k); cc.lineWidth = 4 * thin; cc.stroke(p); }
      for (const { k, p } of lines) { cc.strokeStyle = tone.fill(k); cc.lineWidth = (k.main ? 2.4 : k.style === 'rail' ? 1.5 : 1.3) * thin; cc.stroke(p); }
    }
    return any ? cv : null;
  }
  /** (D8089) Whether a map's cities have the tones of their parts from afar. */
  private toned(f: FlatSettings, st: { tones: boolean }): boolean { return f.town >= TONES_FROM && st.tones; }
  /** (D8042) From afar the quarters of a great city that are not built yet, as a tint by how built up they will be. */
  private drawUnbuilt(c: CanvasRenderingContext2D, world: World, spaceId: string, f: FlatSettings, pal: FlatPalette, x: PlanXform): void {
    const seen = Math.min(1, (0.4 - x.a) / 0.2);
    if (seen <= 0 || this.only || f.layers.some((l) => l.id === 'buildings' && l.hidden) || f.hidden.includes('buildings')) return;
    const list = unbuiltOf(world, spaceId);
    if (!list.length) return;
    const st = townStyle(pal, f.townLook);
    c.save();
    for (const u of list) {
      const t = Math.min(1, u.cover / 0.5), col = t < 0.45 ? mixTown(st.built[0], st.built[1], t / 0.45) : mixTown(st.built[1], st.built[2], (t - 0.45) / 0.55);
      c.beginPath();
      for (const g of u.rings) { for (let i = 0; i < g.length; i += 2) { const px = x.e + g[i] * x.a, py = x.f - g[i + 1] * x.a; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); }
      const tone = this.toned(f, st) ? toneOf(u.way) : null, q = tone ? rgbOf(col).map((v, k) => Math.max(0, Math.min(255, Math.round(v + tone[k])))) : null;
      c.globalAlpha = 0.5 * seen; c.fillStyle = q ? `rgb(${q.join()})` : col; c.fill();
    }
    c.restore();
  }
  /** (D8050) The colours of lines in the town drawing: the look's, their edges softer, so that the buildings carry the picture. */
  private roadTones(pal: FlatPalette) {
    type K = ReturnType<typeof roadClass>;
    const fill = (k: K) => (k.own ? undefined : k.main ? pal.mainRoad : k.style === 'road' ? pal.roadFill : k.style === 'dash' ? pal.track : k.style === 'rail' ? pal.rail : undefined) ?? k.fill;
    return { fill, casing: (k: K) => mixTown(pal.mainRoad && !k.own ? pal.roadCasing : k.casing ?? pal.roadCasing, sheetPaper(pal), 0.35) };
  }

  /**
   * Lay the far pictures of a view: `group` 'under' (water and land) or 'over' (roads and buildings). A picture not
   * made yet is made now if there is time left in this drawing (8 ms), else soon after: `onTiles` then says so.
   */
  private drawFar(c: CanvasRenderingContext2D, world: World, spaceId: string, f: FlatSettings, pal: FlatPalette, x: PlanXform, vb: BBox, group: 'under' | 'over', passes: Set<string>): void {
    // (A small picture takes smaller pictures than its size asks for, a dozen across at most: each is soon made.)
    const fine = this.sketch ? Math.max(0, Math.ceil(Math.log2(Math.max(vb[2] - vb[0], vb[3] - vb[1]) / 12 / CHUNK_M))) : 8;
    const level = Math.max(0, Math.min(8, fine, Math.ceil(Math.log2(128 / (CHUNK_M * x.a))))), S = CHUNK_M * 2 ** level;
    const sorts = group === 'under' ? ['area', 'river', 'lake'] : ['road', 'building'];
    const town = group === 'over' && this.townFar, exact = town && this.mediaChannel === 'export' && !this.sketch, ones = town ? this.onesOf(world, spaceId) : null, cast = this.townCast, reach = town && !level ? TOWN_REACH : 0;
    // (The year is not in it: each picture says for itself whether the year shown changes it, by its own squares' years.)
    const sig = `${world.tableRevision('flat_kind')}|${this.stillKey(world, spaceId)}|${f.levels.length ? `${f.front}|${f.others}|${f.levels.map((l) => l.id).join(',')}` : ''}|${lookKey(world, f)}|${f.heights ? 'h' : ''}|${f.hidden.join(',')}|${f.layers.filter((l) => l.hidden).map((l) => l.id).join(',')}|${(group === 'under' ? ['flat-water', 'flat-land'] : ['flat-roads', 'flat-buildings']).filter((p) => passes.has(p)).join(',')}${town ? `|town${this.town}${this.townLook}${reach ? cast.map((v) => v.toFixed(2)).join() : ''}` : ''}` + (town && this.toned(f, townStyle(pal, f.townLook)) ? `|${tonesKey(world, spaceId)}` : '');
    const rev = world.tableRevision('flat_chunk');
    // The pictures that hold something of this group in the view.
    const need = new Map<string, [number, number]>();
    for (const r of chunksIn(world, spaceId, vb)) {
      const h = headOf(r);
      if (!Object.keys(h.sorts).some((s) => sorts.includes(s.split('/')[0]))) continue;
      for (let I = Math.floor(Math.max(h.box[0], vb[0]) / S); I <= Math.floor(Math.min(h.box[2], vb[2]) / S); I++) for (let J = Math.floor(Math.max(h.box[1], vb[1]) / S); J <= Math.floor(Math.min(h.box[3], vb[3]) / S); J++) need.set(`${I}:${J}`, [I, J]);
    }
    if (ones && passes.has('flat-buildings')) for (const o of ones.values()) {
      const q: BBox = [o.i * CHUNK_M, o.j * CHUNK_M, (o.i + 1) * CHUNK_M, (o.j + 1) * CHUNK_M];
      if (meets(q, vb)) { const I = Math.floor(o.i * CHUNK_M / S), J = Math.floor(o.j * CHUNK_M / S); need.set(`${I}:${J}`, [I, J]); }
    }
    // (The buildings kept singly in a picture, as a number.)
    const onesIn = (b: BBox) => { let s = 0; if (ones) for (const o of ones.values()) if (o.i * CHUNK_M >= b[0] - CHUNK_M && o.i * CHUNK_M < b[2] + CHUNK_M && o.j * CHUNK_M >= b[1] - CHUNK_M && o.j * CHUNK_M < b[3] + CHUNK_M) s = (Math.imul(s, 31) + o.sig + o.i * 7 + o.j) | 0; return s; };
    const t0 = performance.now();
    const stamp = ++this.tileClock;
    // (Pictures asked for before and not made yet are let go when the whole view is drawn anew, not for a strip of it.)
    if (group === 'under' && !paintRegionNow()) { this.wanted.clear(); this.lastCity.made = 0; }
    if (town && !paintRegionNow()) for (const id of [...this.wanted.keys()]) if (id.includes('|over|')) this.wanted.delete(id);
    c.save();
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    for (const [key, [I, J]] of need) {
      const id = `${spaceId}|${group}|${level}|${key}`, box: BBox = [I * S, J * S, (I + 1) * S, (J + 1) * S];
      let tile = this.tiles.get(id);
      const make = () => {
        const m0 = performance.now();
        const rows = chunksIn(world, spaceId, box), round = reach ? chunksIn(world, spaceId, grownBy(box, reach)) : rows;
        const years = [...new Set([...round.flatMap((r) => chunkYears(r) as number[]), ...(ones ? [...ones.values()].filter((o) => o.years.length && meets([o.i * CHUNK_M, o.j * CHUNK_M, (o.i + 1) * CHUNK_M, (o.j + 1) * CHUNK_M], box)).flatMap((o) => o.years) : [])])].sort((p, q) => p - q);
        const made: FarTile = { sig, rev, rows: round, years, band: yearBand(years, this.year), canvas: town ? this.farTown(world, spaceId, f, pal, x.R, box, rows, level, passes, cast) : this.farPicture(world, spaceId, f, pal, x.R, box, rows, group, passes), used: stamp, ones: onesIn(box) };
        // (For a picture made of the map, a poster say, each is made, laid and let go.)
        if (!exact) this.tiles.set(id, made);
        this.lastCity.made++;
        this.lastCity.makeMs += performance.now() - m0;
        return made;
      };
      // (A picture is right while its squares are the same rows and the look and what is shown are the same.)
      let fresh = !!tile && !exact && tile.sig === sig && tile.band === yearBand(tile.years, this.year) && (!town || tile.ones === onesIn(box));
      if (fresh && tile!.rev !== rev) { const rows = chunksIn(world, spaceId, grownBy(box, reach)); fresh = rows.length === tile!.rows.length && rows.every((r, k) => r === tile!.rows[k]); if (fresh) tile!.rev = rev; }
      if (!fresh) { if (exact || performance.now() - t0 < 8) { tile = make(); this.wanted.delete(id); } else this.wanted.set(id, make); }
      if (!tile) continue;
      tile.used = stamp;
      if (!tile.canvas) continue;
      const px0 = Math.round(x.e + box[0] * x.a), px1 = Math.round(x.e + box[2] * x.a), py0 = Math.round(x.f - box[3] * x.a), py1 = Math.round(x.f - box[1] * x.a);
      c.drawImage(tile.canvas as CanvasImageSource, px0, py0, px1 - px0, py1 - py0);
    }
    c.restore();
    this.lastCity.pending = this.wanted.size;
    // Pictures not made in time: made a few at a time between drawings, the view drawn again as they come.
    if (this.wanted.size && !this.tilesTimer && typeof setTimeout === 'function') {
      // (Some 25 ms of making at a time, so the pointer stays alive; the view is drawn again, which costs as much as
      // a picture or two, four times a second and when all are made.)
      let told = performance.now();
      const step = () => {
        this.tilesTimer = null;
        const s0 = performance.now();
        let any = false;
        while (this.wanted.size && performance.now() - s0 < 25) { const [id, make] = this.wanted.entries().next().value!; this.wanted.delete(id); make(); any = true; }
        if (any) this.tilesEpoch++;
        this.lastCity.pending = this.wanted.size;
        if (!this.wanted.size || performance.now() - told > 250) { told = performance.now(); this.onTiles?.(); }
        if (this.wanted.size && !this.tilesTimer) this.tilesTimer = setTimeout(step, 0);
      };
      this.tilesTimer = setTimeout(step, 0);
    }
    // (The pictures longest unused go when there are many: 420 of 256 × 256 are 110 MB.)
    if (this.tiles.size > 420) {
      const old = [...this.tiles].sort((a, b) => a[1].used - b[1].used);
      for (const [k] of old.slice(0, this.tiles.size - 360)) this.tiles.delete(k);
    }
  }
  private tileClock = 0;

  /** A far picture: the squares' things of a box of the plan, drawn by the map's own routines at 256 pixels. */
  private farPicture(world: World, spaceId: string, f: FlatSettings, pal: FlatPalette, R: number, box: BBox, rows: FlatChunkRow[], group: 'under' | 'over', passes: Set<string>): HTMLCanvasElement | OffscreenCanvas | null {
    if (!rows.length) return null;
    const N = 256, a = N / (box[2] - box[0]);
    const cv: HTMLCanvasElement | OffscreenCanvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(N, N) : Object.assign(document.createElement('canvas'), { width: N, height: N });
    const cc = cv.getContext('2d') as CanvasRenderingContext2D | null;
    if (!cc) return null;
    const x: PlanXform = { a, e: -box[0] * a, f: box[3] * a, R };
    const pad = 4 / a, vb: BBox = [box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad];
    let any = false;
    const mpp = 1 / a, grow = mpp <= 6 ? Math.min(1.1, 1.6 / mpp + 0.35) : 0;
    const hidden = new Map<string, boolean>();
    const shows = (layer: string) => { let h = hidden.get(layer); if (h === undefined) { const l = f.layers.find((q) => q.id === layer); hidden.set(layer, (h = !l || !!l.hidden || f.hidden.includes(l.group))); } return !h; };
    // (Each square from its far summary: the lines and areas as they are, the buildings as specks.)
    // (The levels behind faintly first, the level in front over them: as near in, D393.)
    const faint = f.levels.length > 0 && f.others === 'faint';
    for (const front of faint ? [false, true] : [true]) {
    cc.globalAlpha = faint && !front ? 0.28 : 1;
    const mine = (t: { kind: string; props: Record<string, unknown> }) => this.seen(f, t) && (!faint || (levelOf(f, t) === f.front) === front);
    for (const r of rows) {
      const far = chunkFar(r), rest = far.rest.filter((t) => shows(t.layer) && mine(t));
      if (rest.length) {
        any = true;
        if (group === 'under') { if (passes.has('flat-water')) this.drawWater(cc, rest, pal, x, vb, world, spaceId); if (passes.has('flat-land')) this.drawLand(cc, world, spaceId, rest, pal, x, vb); }
        else if (passes.has('flat-roads')) this.drawRoads(cc, world, spaceId, rest, pal, x, vb);
      }
    }
    if (group === 'over' && passes.has('flat-buildings')) for (const r of rows) {
      for (const s of chunkFar(r).specks) {
        if (!shows(s.layer) || !mine({ kind: 'building', props: s.props })) continue;
        any = true;
        { const k = buildingClass(s.props.cls), step = f.heights && !this.only ? heightStep(heightOf({ kind: 'building', props: s.props })) : 0; cc.fillStyle = step ? heightColour(pal, step) : String(s.props.colour ?? k.colour ?? (k.landmark ? pal.landmark : pal.building)); }
        const at = s.at;
        for (let k = 0; k < at.length; k += 4) { const w = at[k + 2] * a + 2 * grow, h = at[k + 3] * a + 2 * grow; cc.fillRect(x.e + at[k] * a - w / 2, x.f - at[k + 1] * a - h / 2, w, h); }
      }
    }
    }
    return any ? cv : null;
  }
  /** The last names placed (for choosing them with the pointer). */
  lastNames: Array<{ id: string; box: [number, number, number, number] }> = [];
  /** How long the last drawings took, ms (for the speed check): under the districts, the shapes over them, the names. */
  lastMs = 0;
  shapesMs = 0;
  topMs = 0;

  look(world: World, f: FlatSettings): FlatPalette { return paletteOf(world, f); }

  // ---------------------------------------------------------------------------------------------- under the districts

  /** The paper, the ground, water, land and pictures on the ground: under the districts' fills. */
  under(c: CanvasRenderingContext2D, view: View, world: World, spaceId: string, passes: Set<string>, background: boolean, seconds = 0): void {
    useKinds(world);
    const sp = world.get('map_space', spaceId), f = flatIn(flatOf(sp), this.year);
    if (!sp || !f) return;
    const t0 = performance.now();
    const pal = this.look(world, f), x = planXform(view, radiusOf(sp)), whole = viewBox(x, view, 40), boxes = drawnBoxes(c, x, view, 40);
    // (The ground is one picture and its lines: drawn for all that is being drawn, at once.)
    const vb: BBox = boxes.reduce<BBox>((u, b) => [Math.min(u[0], b.vb[0]), Math.min(u[1], b.vb[1]), Math.max(u[2], b.vb[2]), Math.max(u[3], b.vb[3])], boxes[0].cut ? boxes[0].vb : whole);
    const paper = frameRect(f, x);
    c.save();
    if (passes.has('flat-ground')) {
      if (background && f.look !== 'plain' && !this.only) {
        // The desk round the map, and the paper of the map itself. (In a picture made of the map, D386: the sheet's
        // paper, so that a poster or a film has no dark desk at its edges.)
        c.fillStyle = this.mediaChannel === 'export' ? (f.sheet.on ? sheetPaper(pal) : pal.paper) : pal.desk;
        c.fillRect(-view.width, -view.height, view.width * 3, view.height * 3);
        c.fillStyle = pal.paper;
        c.fillRect(...paper);
      }
      if (this.only?.part === 'paper') { c.fillStyle = pal.paper; c.fillRect(...paper); }
      if (!this.only || (this.only.part && ['colours', 'shading', 'contours', 'heights'].includes(this.only.part))) this.drawGround(c, view, world, spaceId, f, pal, x, vb);
      if (f.marks.grid && !this.only) this.drawGrid(c, f, pal, x, view);
    }
    // (Everything on the map is cut at its edge.)
    c.beginPath(); c.rect(...paper); c.clip();
    eachBox(c, boxes, (vb) => {
      const scene = this.scene(world, spaceId, f, x, vb, boxes[0].cut ? whole : vb);
      if (scene.far && (passes.has('flat-water') || passes.has('flat-land'))) this.drawFar(c, world, spaceId, f, pal, x, vb, 'under', passes);
      if (passes.has('flat-water')) this.eachLevel(c, f, scene.lists, (things) => this.drawWater(c, things, pal, x, vb, world, spaceId));
      if (passes.has('flat-land')) this.eachLevel(c, f, scene.lists, (things) => this.drawLand(c, world, spaceId, things, pal, x, vb));
      if (passes.has('flat-pictures')) this.drawPictures(c, this.shownOf(world, spaceId, f).filter((t) => this.draws(t)), x, vb, 'ground', view, seconds);
    });
    c.restore();
    this.lastMs = performance.now() - t0;
  }

  /**
   * The ground's picture, a pixel a cell: colours by height times the hill shading; or, sent to other software (D384),
   * the colours lit where the light falls (`colours`) and the shade alone, white where none (`shading`, to multiply
   * over them): the two multiplied are the picture.
   */
  private groundPicture(world: World, spaceId: string, f: FlatSettings, pal: FlatPalette, hs: Heights, part: 'both' | 'colours' | 'shading' = 'both'): GroundPicture {
    const g = f.ground!;
    const rest = `${lookKey(world, f)}|${g.colours}|${g.shading}|${g.sea}|${g.light}|${part}|${f.view}|${heightScale(f)}`, key = `${hs.key}|${rest}`;
    const slot = part === 'both' ? spaceId : `${spaceId}|${part}`;
    let gp = this.ground.get(slot);
    if (gp && gp.key === key) {
      // (D8013) A stroke under way: only the cells it changed are drawn again.
      if (hs.live && gp.repaint && gp.liveN !== hs.live.n) { gp.repaint(gp.liveN === hs.live.n - 1 ? hs.live.box : hs.live.all); gp.liveN = hs.live.n; }
      return gp;
    }
    // (The pictures before are kept, three of them: going back and forth between years of another ground, D426,
    // or another sea, D424, shows each at once after its first time. Not for the largest grounds: their memory.)
    const back = this.groundKept.get(key);
    const prev = gp;
    if (gp && !gp.live && hs.cols * hs.rows <= 3e6) { this.groundKept.set(gp.key, gp); while (this.groundKept.size > 3) this.groundKept.delete(this.groundKept.keys().next().value!); }
    if (back) { this.groundKept.delete(key); this.ground.set(slot, back); return back; }
    // (Contours and tops depend on the heights alone: kept when only the colours change.)
    const same = gp && (gp.key.startsWith(`${hs.key}|`) || (!!hs.live && gp.key.startsWith(`${hs.key.replace(/\|live$/, '')}|`)));
    gp = { key, rest: `${rest}|${hs.cols}x${hs.rows}|${hs.cell}|${hs.x0},${hs.y0}`, reach: 2, h: hs.h, live: !!hs.live, canvas: null, contours: same ? gp!.contours : new Map(), spots: same ? gp!.spots : null };
    this.ground.set(slot, gp);
    if (!g.colours && (!g.shading || f.view === 'flat') && hs.min >= g.sea && part === 'both') return gp;
    const { cols, rows } = hs;
    // (D8015) Other heights in the same look (a stroke begun, kept or undone): the picture before is handed on and
    // only the cells that differ are painted again, with those round them (before, the whole picture: 0.1 s on a
    // region at each end of every stroke). A stroke's own picture is taken as it is; another's is copied.
    let again: CellBox | null = null, handed = false;
    if (prev && prev.img && prev.canvas && prev.h && prev.rest === gp.rest) {
      const kept = strokeKept();
      again = boxJoin(differing(prev.h, hs.h, cols), prev.live && !hs.live && kept && kept.h === prev.h ? kept.box : null);
      handed = !again || (again[2] - again[0] + 1) * (again[3] - again[1] + 1) < 0.3 * cols * rows;
    }
    const taken = handed && !!prev!.live;
    const cv: HTMLCanvasElement | OffscreenCanvas = taken ? prev!.canvas! : typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(cols, rows) : Object.assign(document.createElement('canvas'), { width: cols, height: rows });
    const cc = cv.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!cc) return gp;
    const img = taken ? prev!.img! : handed ? new ImageData(new Uint8ClampedArray(prev!.img!.data), cols, rows) : cc.createImageData(cols, rows), d = img.data;
    if (taken) { prev!.canvas = null; prev!.img = undefined; }
    gp.img = img;
    const rgb = (h: string) => { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    const ramp = pal.land.map(rgb), paper = rgb(pal.paper.startsWith('#') ? pal.paper : '#f4f0e4'), shallow = rgb(pal.sea[0]), deep = rgb(pal.sea[1]);
    // (D8001) Colours by real heights above the sea, on a scale that the map's size alone sets (a region to 3,000 m, a
    // town to some 150 m; even steps of colour for each doubling of height): a change in one place recolours nothing
    // elsewhere. Before, the colours ran from the map's lowest to its highest point.
    const view = part === 'both' ? f.view : 'terrain';
    // (D8014) Less bent than at first (a ninth of the scale's top counts as one, not a thirtieth): a small map's land, 20 m
    // and more above the sea from its start, is not a third up the colours before it has risen at all.
    const top = heightScale(f), k0 = top / 8, lg = 1 / Math.log(9), nR = ramp.length - 1;
    const tint = view === 'terrain' ? 1 : view === 'light' ? 0.3 : 0;
    const calm = [0, 1, 2].map((j) => (ramp[0][j] + ramp[Math.min(1, nR)][j]) / 2);
    const coloured = g.colours;
    // (D8002) Relief that reads: slopes steepened for the cell (a region's are gentle on the map: before, none of it
    // showed), the steepest held back so that mountains keep their forms; lit sides a little warm, shaded sides
    // darker and cool; hollows a touch darker and tops lighter. The Light terrain view has it at under half.
    const az = (g.light * Math.PI) / 180, lz = Math.SQRT1_2, lx = Math.sin(az) * lz * 0.88, ly = Math.cos(az) * lz * 0.88;
    // (D8014) No less than 1.5 times (it was 4: on cells of 5 m, where slopes are steep as they are, a start of 60 m of
    // relief was crumpled badlands with near-black shade).
    // (D8066) On a map grown past its cells, seen from near: as for cells no wider than what is seen, down to the finest
    // kept. So the ground round a town looks as it did before its map became a region, and the region's own as a region's.
    const steep = (cell: number) => Math.max(1.5, Math.min(16, 0.6 * Math.sqrt(cell))), exFar = steep(hs.cell), finest = hs.kept?.length ? hs.cell / hs.kept[hs.kept.length - 1].f : hs.cell;
    let ex = exFar;
    const shadeOn = (g.shading || part === 'shading') && (view !== 'flat');
    const strength = Math.min(1.4, pal.shade / 0.55) * (view === 'light' ? 0.45 : 1);
    const H = hs.h, n = cols * rows;
    // (While a stroke is under way the hollows' shade and the sea's glow stay those of its start, D8013.)
    const frozen = handed && !!hs.live;
    let sky: Float32Array | null = frozen ? prev!.sky ?? null : null;
    if (!frozen && shadeOn && n <= 6e6) {
      // The mean height around each cell (a box of 15 cells, by running sums).
      const R = 7, tmp = new Float32Array(n); sky = new Float32Array(n);
      for (let r = 0; r < rows; r++) { let sum = 0; const o = r * cols; for (let q = -R; q <= R; q++) sum += H[o + Math.max(0, Math.min(cols - 1, q))]; for (let q = 0; q < cols; q++) { tmp[o + q] = sum; sum += H[o + Math.min(cols - 1, q + R + 1)] - H[o + Math.max(0, q - R)]; } }
      for (let q = 0; q < cols; q++) { let sum = 0; for (let r = -R; r <= R; r++) sum += tmp[Math.max(0, Math.min(rows - 1, r)) * cols + q]; for (let r = 0; r < rows; r++) { sky[r * cols + q] = sum / ((2 * R + 1) * (2 * R + 1)); sum += tmp[Math.min(rows - 1, r + R + 1) * cols + q] - tmp[Math.max(0, r - R) * cols + q]; } }
    }
    const skyScale = (7 * hs.cell * 0.6) / exFar + 1;
    if (sky) gp.reach = 9;
    const seaDeep = top / 4;
    // (D8004) The sea lighter at the shore, fading out over some six cells.
    const off = frozen ? prev!.off ?? null : hs.min < g.sea && hs.max >= g.sea && n <= 6e6 && part === 'both' ? seaDistance(hs, g.sea).h : null;
    gp.sky = sky; gp.off = off;
    const lightSea = shallow[0] + shallow[1] + shallow[2] > 380;
    if (off) gp.reach = 40;
    // (D8015) The land's colour by its height above the sea, worked out once for 2,048 heights up to the scale's top.
    const NT = 2048, lut = new Float32Array((NT + 1) * 3);
    for (let i = 0; i <= NT; i++) {
      const t = Math.min(0.9999, Math.log(1 + ((i / NT) * top) / k0) * lg) * nR, k = Math.floor(t), u = t - k, A = ramp[k], B = ramp[k + 1];
      for (let j = 0; j < 3; j++) lut[i * 3 + j] = calm[j] + (A[j] + (B[j] - A[j]) * u - calm[j]) * tint;
    }
    // One place of the picture: its colour by height, lit by its slope (`sx`, `sy`: the rise per metre east and north).
    const pix = (d: Uint8ClampedArray, o: number, v: number, sx: number, sy: number, skyV: number, offV: number) => {
      let c0: number, c1: number, c2: number;
      if (v < g.sea) {
        const t = view === 'flat' ? 0.2 : Math.sqrt(Math.min(1, (g.sea - v) / seaDeep));
        c0 = shallow[0] + (deep[0] - shallow[0]) * t; c1 = shallow[1] + (deep[1] - shallow[1]) * t; c2 = shallow[2] + (deep[2] - shallow[2]) * t;
        if (off) { const gl = Math.exp(-offV / (6 * hs.cell)) * (view === 'flat' ? 0.3 : 0.45); if (lightSea) { c0 += (255 - c0) * gl; c1 += (255 - c1) * gl; c2 += (255 - c2) * gl; } else { c0 *= 1 + 0.4 * gl; c1 *= 1 + 0.4 * gl; c2 *= 1 + 0.4 * gl; } }
      } else if (coloured) {
        const q = (v - g.sea >= top ? NT : (((v - g.sea) / top) * NT + 0.5) | 0) * 3;
        c0 = lut[q]; c1 = lut[q + 1]; c2 = lut[q + 2];
      } else { c0 = paper[0]; c1 = paper[1]; c2 = paper[2]; }
      let s = 0;
      if (shadeOn && v >= g.sea) {
        let gx = sx * ex, gy = sy * ex;
        const m = Math.sqrt(gx * gx + gy * gy), sq = 1 / (1 + m / 3); gx *= sq; gy *= sq;
        const lam = (-gx * lx - gy * ly + lz) / Math.sqrt(gx * gx + gy * gy + 1);
        s = ((lam - lz) / lz) * 1.25;
        if (sky) s += Math.max(-1, Math.min(1, (v - skyV) / skyScale)) * 0.12;
        s = Math.max(-1, Math.min(1, s)) * strength;
      }
      // (Lit: up to a fifth lighter, less in blue; shaded: to 0.4 of the colour, blue kept most.)
      const lit = s > 0 ? s : 0, dk = s < 0 ? -s : 0;
      const m0 = (1 + 0.40 * lit) * (1 - 0.60 * dk), m1 = (1 + 0.36 * lit) * (1 - 0.56 * dk), m2 = (1 + 0.22 * lit) * (1 - 0.46 * dk);
      if (part === 'shading') { const k = Math.min(1, (m0 + m1 + m2) / 3) * 255; d[o] = k; d[o + 1] = k; d[o + 2] = k; d[o + 3] = 255; return; }
      if (part === 'colours') { d[o] = c0 * Math.max(1, m0); d[o + 1] = c1 * Math.max(1, m1); d[o + 2] = c2 * Math.max(1, m2); d[o + 3] = 255; return; }
      d[o] = c0 * m0; d[o + 1] = c1 * m1; d[o + 2] = c2 * m2; d[o + 3] = 255;
    };
    const paint = (ra: number, rb: number, ca: number, cb: number) => { for (let r = ra; r <= rb; r++) for (let cI = ca; cI <= cb; cI++) {
      const i = r * cols + cI, v = H[i];
      let sx = 0, sy = 0;
      if (shadeOn && v >= g.sea) {
        const l = H[r * cols + Math.max(0, cI - 1)], rr = H[r * cols + Math.min(cols - 1, cI + 1)], up = H[Math.max(0, r - 1) * cols + cI], dn = H[Math.min(rows - 1, r + 1) * cols + cI];
        sx = (rr - l) / (2 * hs.cell); sy = (up - dn) / (2 * hs.cell);
      }
      pix(d, i * 4, v, sx, sy, sky ? sky[i] : 0, off ? off[i] : 0);
    } };
    // (D8015) Seen from near: a part of the picture for the screen's pixels, from the smooth surface through the heights
    // (`flat-surface.ts`): `n` pixels a side into `dd`, the first's corner at plan (`X0`, `Y0`), each `res` metres; `sub`: only
    // these pixels of it. Outside the map nothing.
    const xE = hs.x0 + cols * hs.cell, yS = hs.y0 - rows * hs.cell;
    gp.fine = (dd, n, X0, Y0, res, sub, seen = hs.cell) => {
      const pa = sub ? sub[0] : 0, qa = sub ? sub[1] : 0, w = (sub ? sub[2] : n - 1) - pa + 1, h = (sub ? sub[3] : n - 1) - qa + 1;
      if (w <= 0 || h <= 0) return;
      if (!fineField || fineField.v.length < w * h) fineField = { v: new Float32Array(w * h), sx: new Float32Array(w * h), sy: new Float32Array(w * h) };
      const fx0 = X0 + (pa + 0.5) * res, fy0 = Y0 - (qa + 0.5) * res;
      surfaceField(hs, fx0, fy0, res, w, h, fineField);
      const V = fineField.v, SX = fineField.sx!, SY = fineField.sy!, lastC = cols - 1, lastR = rows - 1;
      // (The pixels whose middles lie on the map.)
      const ia = Math.max(0, Math.ceil((hs.x0 - fx0) / res)), ib = Math.min(w - 1, Math.floor((xE - fx0) / res)), ja = Math.max(0, Math.ceil((fy0 - hs.y0) / res)), jb = Math.min(h - 1, Math.floor((fy0 - yS) / res));
      const wantSky = !!sky && shadeOn, cellPx = res / hs.cell, cx0 = (fx0 - hs.x0) / hs.cell - 0.5;
      ex = steep(Math.max(finest, Math.min(hs.cell, seen)));
      for (let j = 0; j < h; j++) {
        const o0 = ((qa + j) * n + pa) * 4;
        if (j < ja || j > jb) { for (let i = 0; i < w; i++) dd[o0 + i * 4 + 3] = 0; continue; }
        for (let i = 0; i < ia; i++) dd[o0 + i * 4 + 3] = 0;
        for (let i = ib + 1; i < w; i++) dd[o0 + i * 4 + 3] = 0;
        const fy = Math.max(0, Math.min(lastR, (hs.y0 - (fy0 - j * res)) / hs.cell - 0.5)), r = Math.floor(fy), t = fy - r, ro = r * cols, rs = r < lastR ? cols : 0;
        for (let i = ia, k = j * w + ia; i <= ib; i++, k++) {
          const v = V[k];
          let skyV = 0, offV = 0;
          if (v < g.sea ? !!off : wantSky) {
            const fx = Math.max(0, Math.min(lastC, cx0 + i * cellPx)), c = Math.floor(fx), u = fx - c, a = v < g.sea ? off! : sky!, q = ro + c, e = c < lastC ? 1 : 0;
            const b = (a[q] * (1 - u) + a[q + e] * u) * (1 - t) + (a[q + rs] * (1 - u) + a[q + rs + e] * u) * t;
            if (v < g.sea) offV = b; else skyV = b;
          }
          pix(dd, o0 + i * 4, v, SX[k], SY[k], skyV, offV);
        }
      }
      ex = exFar;
    };
    if (handed) {
      if (again) {
        const m = hs.live ? 1 : gp.reach, ca = Math.max(0, again[0] - m), ra = Math.max(0, again[1] - m), cb = Math.min(cols - 1, again[2] + m), rb = Math.min(rows - 1, again[3] + m);
        paint(ra, rb, ca, cb);
        if (taken) cc.putImageData(img, 0, 0, ca, ra, cb - ca + 1, rb - ra + 1);
      }
      if (!taken) cc.putImageData(img, 0, 0);
    } else {
      paint(0, rows - 1, 0, cols - 1);
      cc.putImageData(img, 0, 0);
    }
    if (hs.live) {
      gp.liveN = hs.live.n;
      gp.repaint = (b) => { const ca = Math.max(0, b[0] - 1), ra = Math.max(0, b[1] - 1), cb = Math.min(cols - 1, b[2] + 1), rb = Math.min(rows - 1, b[3] + 1); if (ca > cb || ra > rb) return; paint(ra, rb, ca, cb); cc.putImageData(img, 0, 0, ca, ra, cb - ca + 1, rb - ra + 1); };
    }
    gp.canvas = cv;
    return gp;
  }

  /**
   * (D639) Hachures: wedges down the slope, drawn in the plan's transform. Made by tiles of 128 strokes' spacing, at a
   * spacing of a cell times a power of two (some 4 to 5 pixels), kept while the heights stay; on the screen some 10 ms
   * of making a drawing and the rest between drawings (the tiles of the next spacing up or down, or of the heights
   * before, stand in meanwhile); for a picture made of the map, all at once.
   */
  private drawHachures(c: CanvasRenderingContext2D, hs: Heights, sea: number, pal: FlatPalette, x: PlanXform, vb: BBox): void {
    const key = `${hs.key}|${sea}`;
    let H = this.hach;
    if (!H || H.key !== key) {
      // (Another ground: what was made stands in until the new is made, so sculpting does not blink.)
      const stale = H ? new Map([...H.stale, ...H.tiles]) : new Map();
      if (H?.timer) clearTimeout(H.timer);
      H = this.hach = { key, fields: new Map(), tiles: new Map(), stale, wanted: new Map(), timer: null, clock: H?.clock ?? 0 };
    }
    const hh = H, stamp = ++hh.clock, exact = this.mediaChannel === 'export' && !this.sketch, t0 = performance.now();
    const W0 = hs.x0, N0 = hs.y0 - hs.rows * hs.cell, E0 = hs.x0 + hs.cols * hs.cell, S0 = hs.y0;
    // (A very large picture of a large map: strokes farther apart rather than thousands of tiles.)
    let s = Math.max(hs.cell / 4, hachureSpacing(hs.cell, 1 / x.a));
    while (((Math.min(vb[2], E0) - Math.max(vb[0], W0)) / (s * 128) + 2) * ((Math.min(vb[3], S0) - Math.max(vb[1], N0)) / (s * 128) + 2) > 400) s *= 2;
    const T = s * 128, pad = s * 4;
    let field = hh.fields.get(s);
    if (!field) hh.fields.set(s, (field = slopeField(hs, sea, hachureBlur(s, hs.cell))));
    const fieldS = field;
    const i0 = Math.floor((Math.max(vb[0], W0) - pad - W0) / T), i1 = Math.floor((Math.min(vb[2], E0) + pad - W0) / T);
    const j0 = Math.floor((Math.max(vb[1], N0) - pad - N0) / T), j1 = Math.floor((Math.min(vb[3], S0) + pad - N0) / T);
    if (i1 < i0 || j1 < j0) return;
    const idOf = (sp: number, i: number, j: number) => `${sp}|${i}|${j}`;
    c.save();
    c.fillStyle = pal.ink; c.globalAlpha *= 0.82;
    for (let j = Math.max(0, j0); j <= j1; j++) for (let i = Math.max(0, i0); i <= i1; i++) {
      const id = idOf(s, i, j);
      let tile = hh.tiles.get(id);
      const make = () => {
        if (this.hach !== hh) return;
        const box: [number, number, number, number] = [W0 + i * T, N0 + j * T, W0 + (i + 1) * T, N0 + (j + 1) * T];
        const st = hachuresIn(hs, fieldS, sea, s, box), p = new Path2D(), a = st.strokes;
        for (let k = 0; k < st.count * 5; k += 5) {
          const dx = a[k + 2] - a[k], dy = a[k + 3] - a[k + 1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * a[k + 4] * 0.5, ny = (dx / l) * a[k + 4] * 0.5;
          p.moveTo(a[k] + nx, a[k + 1] + ny); p.lineTo(a[k + 2] + nx * 0.55, a[k + 3] + ny * 0.55); p.lineTo(a[k + 2] - nx * 0.55, a[k + 3] - ny * 0.55); p.lineTo(a[k] - nx, a[k + 1] - ny); p.closePath();
        }
        const made = { path: p, used: hh.clock };
        hh.tiles.set(id, made); hh.stale.delete(id);
        return made;
      };
      if (!tile) { if (exact || performance.now() - t0 < 10) tile = make(); else hh.wanted.set(id, make); }
      if (tile) { tile.used = stamp; c.fill(tile.path); continue; }
      // Meanwhile: the same tile of the heights before, or the tile of twice the spacing that holds it, or the four of half.
      const old = hh.stale.get(id) ?? hh.tiles.get(idOf(s * 2, i >> 1, j >> 1)) ?? hh.stale.get(idOf(s * 2, i >> 1, j >> 1));
      if (old) { c.fill(old.path); continue; }
      for (let q = 0; q < 4; q++) { const k = hh.tiles.get(idOf(s / 2, 2 * i + (q & 1), 2 * j + (q >> 1))); if (k) c.fill(k.path); }
    }
    c.restore();
    if (hh.wanted.size && !hh.timer && typeof setTimeout === 'function') {
      const step = () => {
        hh.timer = null;
        if (this.hach !== hh) return;
        const s0 = performance.now();
        while (hh.wanted.size && performance.now() - s0 < 20) { const [id, mk] = hh.wanted.entries().next().value!; hh.wanted.delete(id); mk(); }
        if (hh.wanted.size) hh.timer = setTimeout(step, 0);
        else { this.tilesEpoch++; this.onTiles?.(); }
      };
      hh.timer = setTimeout(step, 0);
    }
    // (The tiles longest unused go when there are many; those of the heights before as soon as nothing needs them.)
    if (hh.tiles.size > 300) { const old = [...hh.tiles].sort((a, b) => a[1].used - b[1].used); for (const [k] of old.slice(0, hh.tiles.size - 240)) hh.tiles.delete(k); }
    if (!hh.wanted.size) hh.stale.clear();
  }

  /** (D631) The drawing grid: fine lines at round lengths, every fifth stronger, over the map's rectangle. */
  private drawGrid(c: CanvasRenderingContext2D, f: FlatSettings, pal: FlatPalette, x: PlanXform, view: View): void {
    const [gw, gs, ge, gn] = frameOf(f), [L, T, Rr, B] = frameEdges(f, x), step = gridStep(1 / x.a, 56, f.unit);
    c.save();
    c.beginPath(); c.rect(...frameRect(f, x)); c.clip();
    c.strokeStyle = pal.frame; c.lineCap = 'butt';
    const r = view.rotation ? cornerReach(view) : 0, cx = r ? view.cx : view.width / 2, cy = r ? view.cy : view.height / 2, hw = r || cx, hh = r || cy;
    const x0 = (cx - hw - x.e) / x.a, x1 = (cx + hw - x.e) / x.a, y0 = (x.f - (cy + hh)) / x.a, y1 = (x.f - (cy - hh)) / x.a;
    const lines = (lo: number, hi: number, from: number, to: number, vertical: boolean) => {
      const a = Math.max(lo, from), b = Math.min(hi, to), n0 = Math.ceil(a / step - 1e-9), n1 = Math.floor(b / step + 1e-9);
      if (n1 - n0 > 600) return;
      for (const major of [false, true]) {
        const p = new Path2D();
        for (let n = n0; n <= n1; n++) {
          if ((n % 5 === 0) !== major) continue;
          if (vertical) { const px = x.e + n * step * x.a; p.moveTo(px, T); p.lineTo(px, B); } else { const py = x.f - n * step * x.a; p.moveTo(L, py); p.lineTo(Rr, py); }
        }
        c.globalAlpha = major ? 0.34 : 0.16; c.lineWidth = major ? 1 : 0.6; c.stroke(p);
      }
    };
    lines(x0, x1, gw, ge, true); lines(y0, y1, gs, gn, false);
    c.restore();
  }

  /** (D8015) A near picture's height lines at an interval: from its own heights, kept with it. */
  private fineLines(t: FineTile, hs: Heights, interval: number, sea: number): FineLine[] {
    let ls = t.lines.get(interval);
    if (!ls) {
      const res = hs.cell / 2 ** (t.L / 2);
      ls = [...gridLines(t.nodes!, FINE / FINE_STEP, hs.x0 + t.I * FINE * res, hs.y0 - t.J * FINE * res, FINE_STEP * res, interval, sea)].map(([level, sg]) => {
        const p = new Path2D();
        for (let i = 0; i < sg.length; i += 4) { p.moveTo(sg[i], sg[i + 1]); p.lineTo(sg[i + 2], sg[i + 3]); }
        return { level, path: p, index: Math.abs(level / (interval * 5) - Math.round(level / (interval * 5))) < 1e-6 };
      });
      t.lines.set(interval, ls);
    }
    return ls;
  }

  /** (D8015) Near pictures that hold cells of `box` (grown by `reach` cells) are to be drawn again there. */
  private fineDirty(fs: FineSet, hs: Heights, box: CellBox | null, reach: number): void {
    if (!box || box[0] > box[2] || box[1] > box[3]) return;
    // (Plan metres from the map's north-west corner, east and south.)
    const xa = (box[0] - reach) * hs.cell, xb = (box[2] + 1 + reach) * hs.cell, ya = (box[1] - reach) * hs.cell, yb = (box[3] + 1 + reach) * hs.cell;
    for (const t of fs.tiles.values()) {
      const res = hs.cell / 2 ** (t.L / 2), X = t.I * FINE * res, Y = t.J * FINE * res;
      const pa = Math.max(0, Math.floor((xa - X) / res)), pb = Math.min(FINE - 1, Math.ceil((xb - X) / res)), qa = Math.max(0, Math.floor((ya - Y) / res)), qb = Math.min(FINE - 1, Math.ceil((yb - Y) / res));
      if (pa > pb || qa > qb) continue;
      t.dirty = boxJoin(t.dirty, [pa, qa, pb, qb]); t.nodesOld = true;
    }
  }

  /**
   * (D8015) The ground seen from near. Where a cell is wider than some two and a half of the screen's pixels, the
   * picture of a pixel a cell, enlarged, is a blur: here the view is laid with pictures made for the screen's pixels
   * from the smooth surface through the heights (256 pixels a side, at 2^(L/2) pixels a cell). They are kept between drawings; one not made yet is made now if there is time left in
   * this drawing (6 ms), else soon after (`onTiles` then says so), the picture under them and the near pictures of
   * other finenesses standing in meanwhile. Where the heights change, only the pixels round the change are made again.
   * For a picture made of the map: all at once. Gives the pictures in view (null: the map is not seen from near).
   */
  private drawFine(c: CanvasRenderingContext2D, x: PlanXform, vb: BBox, hs: Heights, gp: GroundPicture, slot: string, pixels: boolean, under?: (fine: boolean) => void): { L: number; list: FineTile[]; fs: FineSet } | null {
    const m = typeof c.getTransform === 'function' ? c.getTransform() : null, dev = m ? Math.hypot(m.a, m.b) || 1 : 1;
    const ppc = hs.cell * x.a * dev;
    let fs = this.fineSets.get(slot);
    if (!(ppc > 2.5)) { if (fs) { fs.wanted.clear(); this.lastFine.pending = 0; } return null; }
    // (Up to four pixels a cell at the screen's fineness; nearer than that at half of it, enlarged smoothly: the surface
    // bends so slowly over a cell of eight pixels and more that nothing is lost, and a view is made four times sooner.)
    const Ls = Math.max(3, Math.ceil(2 * Math.log2(ppc) - 1e-6)), L = Ls <= 4 ? Ls : Math.max(4, Ls - 2);
    if (!fs || fs.rest !== gp.rest) {
      if (fs?.timer) clearTimeout(fs.timer);
      fs = { rest: gp.rest, gp, h: hs.h, finer: finerOf(hs), liveN: -1, wasLive: !!hs.live, interval: 0, sea: 0, tiles: new Map(), wanted: new Set(), ring: new Set(), drawn: 0, timer: null, L, before: L, clock: 0, work: null, told: 0 };
      this.fineSets.set(slot, fs);
    } else if (fs.gp !== gp) {
      // Other heights in the same look (a stroke begun or kept, Undo, another year): only where they differ, and where
      // the stroke kept went (its hollows' shade and the sea's glow are worked out anew when it is kept).
      const d = differing(fs.h, hs.h, hs.cols);
      if (d && (d[2] - d[0] + 1) * (d[3] - d[1] + 1) > 0.6 * hs.cols * hs.rows) fs.tiles.clear();
      else { const kept = strokeKept(); this.fineDirty(fs, hs, d, hs.live ? 2 : gp.reach); if (fs.wasLive && !hs.live && kept && kept.h === fs.h) this.fineDirty(fs, hs, kept.box, gp.reach); }
      // (D8017) And where the finer heights differ: within each of their tiles, the part that changed.
      const la = fs.finer, lb = finerOf(hs);
      if (fs.tiles.size) for (const F of new Set([...la, ...lb].map((l) => l.f))) {
        const fa = la.find((l) => l.f === F)?.tiles, fb = lb.find((l) => l.f === F)?.tiles;
        if (fa === fb) continue;
        // (Their tiles are counted from the lattice's corner, the cells here from the frame's.)
        const T = FLAT_TILE, none = new Float32Array(T * T), oc = hs.c0 ?? 0, or = hs.r0 ?? 0;
        for (const k of new Set([...(fa?.keys() ?? []), ...(fb?.keys() ?? [])])) {
          const a = fa?.get(k) ?? none, b = fb?.get(k) ?? none, df = differing(a, b, T);
          if (!df) continue;
          const [i, j] = k.split(':').map(Number);
          this.fineDirty(fs, hs, [(i * T + df[0]) / F - oc, (j * T + df[1]) / F - or, (i * T + df[2] + 1) / F - 1 - oc, (j * T + df[3] + 1) / F - 1 - or], 0.5);
        }
      }
      fs.gp = gp; fs.h = hs.h; fs.finer = lb; fs.wasLive = !!hs.live; fs.liveN = -1;
    }
    if (hs.live && fs.liveN !== hs.live.n) {
      this.fineDirty(fs, hs, fs.liveN === hs.live.n - 1 ? hs.live.box : hs.live.all, 2);
      fs.liveN = hs.live.n;
    }
    const set = fs, cell = hs.cell, nodesN = FINE / FINE_STEP;
    const work = (t: FineTile) => {
      const res = cell / 2 ** (t.L / 2), X0 = hs.x0 + t.I * FINE * res, Y0 = hs.y0 - t.J * FINE * res;
      if (gp.fine) {
        if (!t.canvas) t.canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(FINE, FINE) : Object.assign(document.createElement('canvas'), { width: FINE, height: FINE });
        const cc = t.canvas.getContext('2d') as CanvasRenderingContext2D | null;
        if (cc) {
          const im = (this.fineScratch ??= cc.createImageData(FINE, FINE)), sub = t.made ? t.dirty : null;
          // (Metres to a pixel of the view this fineness is for; a picture made of the map is shaded as its view is.)
          gp.fine(im.data, FINE, X0, Y0, res, sub, cell / 2 ** (Math.max(0, t.L - Math.round(2 * Math.log2(dev))) / 2));
          if (sub) cc.putImageData(im, 0, 0, sub[0], sub[1], sub[2] - sub[0] + 1, sub[3] - sub[1] + 1); else cc.putImageData(im, 0, 0);
        }
      }
      t.made = true; t.dirty = null;
      // (D8013) While a stroke is under way the height lines stay as they were.
      if (!hs.live || !t.nodes) {
        t.nodes ??= new Float32Array((nodesN + 1) * (nodesN + 1));
        surfaceField(hs, X0, Y0, FINE_STEP * res, nodesN + 1, nodesN + 1, { v: t.nodes, sx: null, sy: null });
        t.lines.clear(); t.nodesOld = false;
        if (set.interval > 0) this.fineLines(t, hs, set.interval, set.sea);
      }
      this.lastFine.made++;
    };
    fs.work = work;
    const res = cell / 2 ** (L / 2), T = FINE * res, x0 = hs.x0, y0 = hs.y0;
    const i0 = Math.max(0, Math.floor((vb[0] - x0) / T)), i1 = Math.min(Math.ceil((hs.cols * cell) / T) - 1, Math.floor((vb[2] - x0) / T));
    const j0 = Math.max(0, Math.floor((y0 - vb[3]) / T)), j1 = Math.min(Math.ceil((hs.rows * cell) / T) - 1, Math.floor((y0 - vb[1]) / T));
    const exact = this.mediaChannel === 'export' && !this.sketch, stamp = ++fs.clock, t0 = performance.now();
    // (While the view is being zoomed nothing is made within a drawing: zooming stays as quick as it was, and the view
    // turns sharp a moment after the wheel rests.)
    const zooming = fs.L !== L;
    if (zooming) { fs.before = fs.L; fs.L = L; }
    this.lastFine.level = L;
    const list: FineTile[] = [];
    if (i1 < i0 || j1 < j0 || (i1 - i0 + 1) * (j1 - j0 + 1) > 20000) { under?.(true); return { L, list, fs }; }
    // (The middle of the view first.)
    const mi = (i0 + i1) / 2, mj = (j0 + j1) / 2, order: Array<[number, number]> = [];
    for (let J = j0; J <= j1; J++) for (let I = i0; I <= i1; I++) order.push([I, J]);
    order.sort((p, q) => Math.hypot(p[0] - mi, p[1] - mj) - Math.hypot(q[0] - mi, q[1] - mj));
    let missing = false;
    for (const [I, J] of order) {
      const id = `${L}|${I}|${J}`;
      let t = set.tiles.get(id);
      if (!t) set.tiles.set(id, (t = { L, I, J, canvas: null, made: false, dirty: null, nodes: null, nodesOld: false, lines: new Map(), used: stamp }));
      if (!t.made || t.dirty) { if (exact || (!zooming && performance.now() - t0 < 6)) work(t); else set.wanted.add(id); }
      if (!t.made) missing = true;
      t.used = stamp; list.push(t);
    }
    // (Those just outside the view are made after them, between drawings: moving the map then finds them made.)
    set.ring.clear();
    if (!exact && !zooming) {
      const iN = Math.ceil((hs.cols * cell) / T) - 1, jN = Math.ceil((hs.rows * cell) / T) - 1;
      for (let J = Math.max(0, j0 - 1); J <= Math.min(jN, j1 + 1); J++) for (let I = Math.max(0, i0 - 1); I <= Math.min(iN, i1 + 1); I++) {
        if (I >= i0 && I <= i1 && J >= j0 && J <= j1) continue;
        const id = `${L}|${I}|${J}`;
        let t = set.tiles.get(id);
        if (!t) set.tiles.set(id, (t = { L, I, J, canvas: null, made: false, dirty: null, nodes: null, nodesOld: false, lines: new Map(), used: stamp }));
        t.used = stamp;
        if (!t.made || t.dirty) set.ring.add(id);
      }
    }
    set.drawn = performance.now();
    this.lastFine.ms += performance.now() - t0; this.lastFine.pending = set.wanted.size; this.lastFine.shown = list.length;
    // (The picture of a pixel a cell lies under them only while some are not made: enlarging it is the dearest part of
    // a drawing from near, and under pictures all made it is not seen.)
    if (!(pixels && gp.fine)) under?.(false);
    if (pixels && gp.fine) {
      const turned = !!m && Math.abs(m.b) > 1e-6, edge = (v: number) => (turned ? v : Math.round(v * dev) / dev), grow = turned ? 0.5 / dev : 0;
      const lay = (t: FineTile) => {
        if (!t.canvas || !t.made) return;
        const r = cell / 2 ** (t.L / 2), X0 = x0 + t.I * FINE * r, Y0 = y0 - t.J * FINE * r;
        const pa = edge(x.e + X0 * x.a) - grow, pb = edge(x.e + (X0 + FINE * r) * x.a) + grow, qa = edge(x.f - Y0 * x.a) - grow, qb = edge(x.f - (Y0 - FINE * r) * x.a) + grow;
        c.drawImage(t.canvas as CanvasImageSource, pa, qa, pb - pa, qb - qa);
      };
      c.save();
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low';
      // Until all are made: the near pictures of other finenesses that lie in the view, the coarser under the finer.
      if (missing) {
        const others: FineTile[] = [];
        for (const t of set.tiles.values()) {
          if (t.L === L || !t.made || !t.canvas) continue;
          const r = cell / 2 ** (t.L / 2), X0 = x0 + t.I * FINE * r, Y0 = y0 - t.J * FINE * r;
          if (X0 <= vb[2] && X0 + FINE * r >= vb[0] && Y0 >= vb[1] && Y0 - FINE * r <= vb[3]) others.push(t);
        }
        // (Of one other fineness only, the nearest to this one: every layer more is the whole view drawn once more.)
        let best = -1;
        for (const t of others) if (best < 0 || Math.abs(t.L - L) < Math.abs(best - L) || (Math.abs(t.L - L) === Math.abs(best - L) && t.L < best)) best = t.L;
        let k = 0;
        for (const t of others) if (t.L === best) k++;
        // (Do they cover the view, as the pictures of a view just zoomed into do? Then nothing need lie under them.)
        let covered = best >= 0 && k <= 600;
        if (covered) {
          const Tb = FINE * (cell / 2 ** (best / 2));
          const a0 = Math.max(0, Math.floor((vb[0] - x0) / Tb)), a1 = Math.min(Math.ceil((hs.cols * cell) / Tb) - 1, Math.floor((vb[2] - x0) / Tb)), b0 = Math.max(0, Math.floor((y0 - vb[3]) / Tb)), b1 = Math.min(Math.ceil((hs.rows * cell) / Tb) - 1, Math.floor((y0 - vb[1]) / Tb));
          if ((a1 - a0 + 1) * (b1 - b0 + 1) > k) covered = false;
          else for (let J = b0; J <= b1 && covered; J++) for (let I = a0; I <= a1; I++) if (!set.tiles.get(`${best}|${I}|${J}`)?.made) { covered = false; break; }
        }
        c.restore();
        if (!covered) under?.(false);
        c.save();
        c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low';
        if (k <= 600) for (const t of others) if (t.L === best) lay(t);
      }
      for (const t of list) lay(t);
      c.restore();
    }
    // Those not made in time: some 12 ms of making at a time between drawings, the view drawn again as they come.
    if (zooming && set.timer) { clearTimeout(set.timer); set.timer = null; }
    if ((set.wanted.size || set.ring.size) && !set.timer && typeof setTimeout === 'function') {
      const step = () => {
        set.timer = null;
        if (this.fineSets.get(slot) !== set || !set.work) return;
        const s0 = performance.now();
        let any = false;
        // (Those in view first; those round it only once the view has rested a moment, so moving the map is not held up.)
        const rested = s0 - set.drawn > 70, from = set.wanted.size ? set.wanted : rested ? set.ring : null;
        while (from && from.size && performance.now() - s0 < 12) { const id = from.values().next().value!; from.delete(id); const t = set.tiles.get(id); if (t && t.used >= set.clock - 3 && (!t.made || t.dirty)) { set.work(t); any = true; } }
        this.lastFine.pending = set.wanted.size;
        if (any && from === set.wanted) {
          this.tilesEpoch++;
          if (!set.wanted.size || performance.now() - set.told > 240) { set.told = performance.now(); this.onTiles?.(); }
        }
        if ((set.wanted.size || set.ring.size) && !set.timer) set.timer = setTimeout(step, set.wanted.size ? 0 : rested ? 4 : 40);
      };
      set.told = performance.now();
      set.timer = setTimeout(step, zooming ? 170 : 0);
    }
    // (The pictures longest unused go when there are many: each is a quarter of a megabyte.)
    const most = Math.max(260, list.length * 4);
    if (set.tiles.size > most) { const old = [...set.tiles].filter((e) => e[1].used !== stamp).sort((p, q) => p[1].used - q[1].used); for (const [k] of old.slice(0, set.tiles.size - Math.floor(most * 0.8))) set.tiles.delete(k); }
    return { L, list, fs };
  }

  private drawGround(c: CanvasRenderingContext2D, view: View, world: World, spaceId: string, f: FlatSettings, pal: FlatPalette, x: PlanXform, vb: BBox): void {
    const g = f.ground;
    if (!g) return;
    const hs = heightsOf(world, spaceId);
    if (!hs) return;
    // (D8064) Where the size was changed the frame need not end where a cell does: cut there.
    if (g.origin) { c.save(); c.beginPath(); c.rect(...frameRect(f, x)); c.clip(); try { this.drawGroundIn(c, view, world, spaceId, f, pal, x, vb, hs); } finally { c.restore(); } } else this.drawGroundIn(c, view, world, spaceId, f, pal, x, vb, hs);
  }
  private drawGroundIn(c: CanvasRenderingContext2D, view: View, world: World, spaceId: string, f: FlatSettings, pal: FlatPalette, x: PlanXform, vb: BBox, hs: Heights): void {
    const g = f.ground!, part = this.only?.part;
    const gp = this.groundPicture(world, spaceId, f, pal, hs, part === 'colours' || part === 'shading' ? part : 'both');
    // (D8015) Seen from near: pictures for the screen's pixels over it, and the height lines from the same surface.
    const slot = part === 'colours' || part === 'shading' ? `${spaceId}|${part}` : spaceId;
    let near: { L: number; list: FineTile[]; fs: FineSet } | null = null;
    if (gp.canvas && (!part || part === 'colours' || part === 'shading')) {
      c.save();
      const base = (fine: boolean) => {
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = fine ? 'high' : 'low';
        c.drawImage(gp!.canvas as CanvasImageSource, x.e + hs.x0 * x.a, x.f - hs.y0 * x.a, hs.cols * hs.cell * x.a, hs.rows * hs.cell * x.a);
      };
      near = this.drawFine(c, x, vb, hs, gp, slot, true, base);
      if (!near) base(true);
      // (D8010) A mild paper grain, in the screen's pixels (it holds to the map as it is moved).
      if (f.marks.grain && !part) { const pt = c.createPattern(grainTile() as CanvasImageSource, 'repeat'); if (pt) { pt.setTransform(new DOMMatrix([1, 0, 0, 1, x.e, x.f])); c.fillStyle = pt; c.fillRect(x.e + hs.x0 * x.a, x.f - hs.y0 * x.a, hs.cols * hs.cell * x.a, hs.rows * hs.cell * x.a); } }
      c.restore();
    }
    if (part === 'colours' || part === 'shading') return;
    if (!near) near = this.drawFine(c, x, vb, hs, gp, slot, false);
    // Contours: at the interval set (or one for the map's relief), fewer lines when they would crowd.
    const relief = hs.max - hs.min;
    if (!(relief > 0.01)) return;
    // (D620) In the map's unit: on a map in feet the lines at round feet, and labelled in feet.
    const fu = fieldUnit(f.unit), interval = contourIntervalOf(g, hs, fu.metres);
    const mpp = 1 / x.a;
    // (A contour every `interval` metres on ground rising one in four is `4·interval` m apart: keep that 3 px or more.)
    let every = 1;
    while (((interval * every * 4) / mpp) < 3 && every < 50) every *= every === 1 ? 5 : 2;
    const stride = Math.max(1, Math.floor((mpp * 1.5) / hs.cell));
    const ck = `${interval}|${stride}`;
    let lines = gp.contours.get(ck);
    // (D8013) While a stroke is under way the lines and tops stay as they were (they are worked out again when it is kept).
    if (!lines && hs.live) lines = [];
    // (D8015) From near the lines drawn are the near pictures' own: of the cells' lines only every fifth is worked out,
    // for the numbers' places (a fifth of the work after every stroke), unless all of them are there already.
    let whole = true;
    if (!lines && near) {
      whole = false;
      const ik = `${ck}|numbers`;
      lines = gp.contours.get(ik);
      if (!lines) gp.contours.set(ik, (lines = contourLines(hs, interval * 5, stride).map((l) => ({ level: l.level, path: new Path2D(), index: true, lines: l.lines }))));
    }
    if (!lines) {
      lines = contourLines(hs, interval, stride).map((l) => {
        const p = new Path2D();
        for (const ln of l.lines) { p.moveTo(ln[0], ln[1]); for (let i = 2; i < ln.length; i += 2) p.lineTo(ln[i], ln[i + 1]); }
        return { level: l.level, path: p, index: Math.abs(l.level / (interval * 5) - Math.round(l.level / (interval * 5))) < 1e-6, lines: l.lines };
      });
      gp.contours.set(ck, lines);
    }
    c.save();
    c.transform(x.a, 0, 0, -x.a, x.e, x.f);
    c.lineJoin = 'round';
    if (f.marks.hachures && !part) this.drawHachures(c, hs, g.sea, pal, x, vb);
    // (Sent apart, D384: the contours whether shown or not, so that the other software can show them.)
    // (D8003) The Flat view has no heights; the Light terrain view has its lines faint and without numbers.
    const seen = part ? 'terrain' : f.view;
    const contoursOn = (g.contours && seen !== 'flat') || part === 'contours';
    const line = (l: { level: number; path: Path2D; index: boolean }) => {
      const k = Math.round(l.level / interval);
      if (every > 1 && k % every) return;
      const sea = l.level <= g.sea;
      if (Math.abs(l.level - g.sea) < 1e-6) return; // the coast is drawn as a coast
      if (!contoursOn && !sea) return;
      if (sea && seen === 'flat') return;
      c.strokeStyle = sea ? pal.depth : pal.contour;
      c.globalAlpha = seen === 'light' ? 0.45 : 1;
      c.lineWidth = (l.index || every > 1 ? 1.1 : 0.55) / x.a;
      c.stroke(l.path);
    };
    // (D8015) From near: each near picture's own lines, from the surface it is shaded by (worked out every few pixels,
    // so they are smooth and sit where the shading bends); where a near picture is not made yet, the cells' lines.
    const nearLines = (t: FineTile): FineLine[] => this.fineLines(t, hs, interval, g.sea);
    if (near) { near.fs.interval = interval; near.fs.sea = g.sea; }
    let cellsToo = !near, cellsIn: Path2D | null = null;
    if (near) {
      for (const t of near.list) {
        if (t.nodes) continue;
        const res = hs.cell / 2 ** (t.L / 2);
        cellsIn ??= new Path2D(); cellsIn.rect(hs.x0 + t.I * FINE * res, hs.y0 - (t.J + 1) * FINE * res, FINE * res, FINE * res); cellsToo = whole;
      }
      c.save();
      c.beginPath(); c.rect(hs.x0, hs.y0 - hs.rows * hs.cell, hs.cols * hs.cell, hs.rows * hs.cell); c.clip();
      if (part !== 'heights') {
        for (const t of near.list) if (t.nodes) for (const l of nearLines(t)) line(l);
        c.globalAlpha = 1;
        if (hs.min < g.sea && hs.max > g.sea) {
          c.strokeStyle = pal.coast; c.lineWidth = 1.3 / x.a;
          for (const t of near.list) if (t.nodes) for (const l of nearLines(t)) if (Math.abs(l.level - g.sea) < 1e-6) c.stroke(l.path);
        }
      }
      c.restore();
    }
    if (cellsIn) { c.save(); c.clip(cellsIn); }
    if (part !== 'heights' && cellsToo) for (const l of lines) line(l);
    c.globalAlpha = 1;
    // The coast.
    if (hs.min < g.sea && hs.max > g.sea && part !== 'heights' && !hs.live && cellsToo) {
      const ck2 = `coast|${g.sea}|${stride}`;
      let cl = gp.contours.get(ck2);
      if (!cl) {
        const lvls = contourLinesAt(hs, g.sea, stride);
        const p = new Path2D();
        for (const ln of lvls) { p.moveTo(ln[0], ln[1]); for (let i = 2; i < ln.length; i += 2) p.lineTo(ln[i], ln[i + 1]); }
        cl = [{ level: g.sea, path: p, index: true, lines: lvls }];
        gp.contours.set(ck2, cl);
      }
      c.strokeStyle = pal.coast;
      c.lineWidth = 1.3 / x.a;
      c.stroke(cl[0].path);
    }
    if (cellsIn) c.restore();
    if (hs.min < g.sea && hs.max > g.sea && part !== 'heights' && !hs.live) {
      // (D631) Lines along the shore in the sea, each a step farther out and fainter, as on old charts.
      if (f.marks.lining && !part) {
        const cell = hs.cell, d = cell * 2 ** Math.max(1, Math.ceil(Math.log2((7 * mpp) / cell))), lk = `lining|${g.sea}|${d}|${stride}`;
        let ll = gp.contours.get(lk);
        if (!ll) {
          const f0 = seaDistance(hs, g.sea), lv = contourLines({ ...hs, h: f0.h, min: -1, max: Math.min(f0.max, 3.5 * d), key: `${hs.key}|lining` } as Heights, d, stride).filter((l) => l.level > 0 && l.level < 3.5 * d);
          ll = lv.map((l) => { const p = new Path2D(); for (const ln of l.lines) { p.moveTo(ln[0], ln[1]); for (let i = 2; i < ln.length; i += 2) p.lineTo(ln[i], ln[i + 1]); } return { level: l.level, path: p, index: false, lines: l.lines }; });
          gp.contours.set(lk, ll);
        }
        c.strokeStyle = pal.coast;
        ll.forEach((l, i) => { c.globalAlpha = [0.6, 0.4, 0.25][i] ?? 0.2; c.lineWidth = 0.9 / x.a; c.stroke(l.path); });
        c.globalAlpha = 1;
      }
    }
    c.restore();
    if (part === 'contours') return;
    // Height labels on index contours (reading uphill) and spot heights on the tops.
    if ((g.contours && seen === 'terrain') || part === 'heights') {
      c.save();
      c.font = `italic 10px "Inter", system-ui, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = pal.contour.replace(/[\d.]+\)$/, '1)');
      const spacing = 420; // px between labels along a line
      for (const l of lines) {
        if (!l.index || l.level <= g.sea) continue;
        if (every > 1 && Math.round(l.level / interval) % every) continue;
        for (const ln of l.lines) {
          let run = spacing * 0.5;
          for (let i = 2; i < ln.length; i += 2) {
            const ax = x.e + ln[i - 2] * x.a, ay = x.f - ln[i - 1] * x.a, bx = x.e + ln[i] * x.a, by = x.f - ln[i + 1] * x.a;
            const seg = Math.hypot(bx - ax, by - ay);
            run += seg;
            if (run < spacing || seg < 0.5) continue;
            let mx = (ax + bx) / 2, my = (ay + by) / 2;
            if (mx < 0 || my < 0 || mx > view.width || my > view.height) continue;
            run = 0;
            let ang = Math.atan2(by - ay, bx - ax);
            // Uphill is where the text's top points: turn it half round when the ground rises the other way.
            let px = (ln[i - 2] + ln[i]) / 2, py = (ln[i - 1] + ln[i + 1]) / 2;
            const nx = -Math.sin(ang), ny = Math.cos(ang);
            const up = heightAt(hs, px - (nx * 4) / x.a, py + (ny * 4) / x.a) > heightAt(hs, px + (nx * 4) / x.a, py - (ny * 4) / x.a);
            if (!up) ang += Math.PI;
            if (near && !hs.live) {
              // (D8015) From near the line drawn is the smooth surface's: the number is moved onto it (the cells' line
              // lies up to a part of a cell beside it) and set along it there.
              let qx = px, qy = py, ok = false, sx = 0, sy = 0;
              for (let k = 0; k < 3; k++) { const [v, ex, ey] = surfaceAt(hs, qx, qy), m2 = ex * ex + ey * ey; if (!(m2 > 1e-12)) break; sx = ex; sy = ey; ok = true; qx += ((l.level - v) * ex) / m2; qy += ((l.level - v) * ey) / m2; }
              if (ok && Math.hypot(qx - px, qy - py) < 1.5 * hs.cell) { px = qx; py = qy; mx = x.e + px * x.a; my = x.f - py * x.a; ang = Math.atan2(sx, sy); }
            }
            const txt = `${Math.round(l.level / fu.metres)}`;
            c.save(); c.translate(mx, my); c.rotate(ang);
            c.fillStyle = pal.paper; const w = c.measureText(txt).width + 4; c.fillRect(-w / 2, -5.5, w, 11);
            c.fillStyle = pal.contour.replace(/[\d.]+\)$/, '1)'); c.fillText(txt, 0, 0);
            c.restore();
          }
        }
      }
      c.restore();
    }
    if ((g.spots && seen !== 'flat') || part === 'heights') {
      if (!gp.spots && hs.live) gp.spots = [];
      if (!gp.spots) gp.spots = spotHeights(hs, Math.max(4, Math.min(hs.cols, hs.rows) / 12), 120);
      c.save();
      c.font = '10px "Inter", system-ui, sans-serif';
      c.fillStyle = pal.ink; c.textBaseline = 'middle';
      for (const s of gp.spots) {
        if (s.h <= g.sea || s.x < vb[0] || s.x > vb[2] || s.y < vb[1] || s.y > vb[3]) continue;
        const px = x.e + s.x * x.a, py = x.f - s.y * x.a;
        c.beginPath(); c.arc(px, py, 1.6, 0, Math.PI * 2); c.fill();
        c.fillText(`${Math.round(s.h / fu.metres)}`, px + 4, py);
      }
      c.restore();
    }
  }

  // ---------------------------------------------------------------------------------------------- water and land

  private drawWater(c: CanvasRenderingContext2D, things: readonly Thing[], pal: FlatPalette, x: PlanXform, vb: BBox, world?: World, spaceId?: string): void {
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round';
    const f = world && spaceId ? flatOf(world.get('map_space', spaceId)) : null, hs = f?.ground && world && spaceId ? heightsOf(world, spaceId) : null, sea = f?.ground?.sea ?? 0;
    for (const t of things) {
      if (t.kind !== 'lake' && t.kind !== 'river') continue;
      if (!meets(bboxOf(t), vb)) continue;
      if (t.kind === 'lake') {
        const p = ringPath(t.geom, x);
        c.fillStyle = pal.water; c.fill(p);
        c.strokeStyle = pal.bank; c.lineWidth = 1.1; c.stroke(p);
        continue;
      }
      // (D8004) A river ends at the shore: drawn to where it first comes to the sea after land (the river itself is
      // kept whole). And far out, where its true width is under a pixel, it is a line that widens from its source
      // (0.7 px) to its mouth (2.4 px), not a hair of one width.
      const geom = hs && hs.min < sea ? riverToShore(t, hs, sea) : t.geom;
      if (geom.length < 4) continue;
      const w1 = Number(t.props.mouth ?? 12), px1 = w1 * x.a;
      const ring = px1 < 2.4 ? riverOutline(t, geom, [0.7 / x.a, 2.4 / x.a]) : riverOutline(t, geom);
      const p = ringPath(ring, x);
      c.fillStyle = px1 < 2.4 ? pal.bank : pal.water; c.fill(p);
      if (px1 >= 2.4) { c.strokeStyle = pal.bank; c.lineWidth = 1; c.stroke(p); }
    }
    c.restore();
  }

  private drawLand(c: CanvasRenderingContext2D, world: World, spaceId: string, things: readonly Thing[], pal: FlatPalette, x: PlanXform, vb: BBox): void {
    const areas = things.filter((t) => t.kind === 'area' && meets(bboxOf(t), vb));
    if (!areas.length) return;
    const water = waterIndex(world, spaceId), near = this.nearOf(x, 2);
    c.save();
    for (const t of areas) {
      const cov = coverOf(t.props.cover);
      const p = ringPath(t.geom, x);
      c.fillStyle = (cov.own ? null : pal.coverFill ?? (f2(pal) ? cov.film : null)) ?? cov.fill;
      c.fill(p);
      const ink = (cov.own ? null : pal.coverInk) ?? cov.mark;
      c.save();
      c.clip(p);
      const spacing = Number(t.props.spacing ?? cov.spacing);
      // Patterns and scattered symbols, where they would show (a tree of 1.2 px or more).
      if (cov.pattern === 'picture') {
        // (D646) A picture of the user's own, repeated every `spacing` metres, fixed to the ground (it does not swim as
        // the map moves); too small to see (under 2 px a repeat): the colour alone.
        const img = cov.tile ? imageNow(cov.tile) : null, wide = (img as HTMLImageElement | null)?.naturalWidth || 0, tall = (img as HTMLImageElement | null)?.naturalHeight || 0;
        if (img && wide > 0 && tall > 0 && spacing * x.a >= 2) {
          const pat = c.createPattern(img as CanvasImageSource, 'repeat');
          if (pat) { const k = (spacing * x.a) / wide; pat.setTransform(new DOMMatrix([k, 0, 0, k, x.e, x.f])); c.fillStyle = pat; c.fill(p); }
        }
      } else if (cov.pattern === 'rows') {
        const rows = fieldRows(t, spacing);
        if (spacing * x.a >= 2.5) {
          c.strokeStyle = ink; c.lineWidth = 0.7;
          c.beginPath();
          for (let i = 0; i < rows.length; i += 4) { c.moveTo(x.e + rows[i] * x.a, x.f - rows[i + 1] * x.a); c.lineTo(x.e + rows[i + 2] * x.a, x.f - rows[i + 3] * x.a); }
          c.stroke();
        }
      } else if (cov.pattern !== 'none') {
        const r = spacing * 0.42 * x.a;
        // (D8004) Far out, where no tree would show, a wood is a quiet tint of its trees' colour (before: a pale fill, lost on coloured land).
        if (r < 0.6 && cov.pattern === 'trees') { c.globalAlpha = 0.7; c.fillStyle = (cov.own ? null : pal.treeFill) ?? cov.tree ?? pal.tree; c.fill(p); c.globalAlpha = 1; }
        if (r >= 0.6) {
          const pts = scatterInArea(world, spaceId, t, spacing, water);
          c.beginPath();
          const sizes = r;
          for (let i = 0; i < pts.length; i += 3) {
            const px = x.e + pts[i] * x.a, py = x.f - pts[i + 1] * x.a;
            if (px < -10 || py < -10 || px > c.canvas.width + 10 || py > c.canvas.height + 10) continue;
            const k = 0.7 + 0.6 * pts[i + 2];
            if (cov.pattern === 'trees') { c.moveTo(px + sizes * k, py); c.arc(px, py, sizes * k, 0, Math.PI * 2); }
            else if (cov.pattern === 'dots') { c.moveTo(px + 0.9, py); c.arc(px, py, Math.max(0.6, sizes * 0.25), 0, Math.PI * 2); }
            else if (cov.pattern === 'tufts') { const s = Math.max(1.5, sizes * 0.6); c.moveTo(px - s, py - s); c.lineTo(px, py); c.lineTo(px + s, py - s); c.moveTo(px, py - s * 1.2); c.lineTo(px, py); }
            else if (cov.pattern === 'marsh') { const s = Math.max(2, sizes); c.moveTo(px - s, py); c.lineTo(px + s, py); c.moveTo(px - s * 0.5, py - s * 0.5); c.lineTo(px + s * 0.5, py - s * 0.5); }
            else if (cov.pattern === 'rocks') { const s = Math.max(1.5, sizes * 0.6); c.moveTo(px - s, py + s * 0.6); c.lineTo(px, py - s * 0.6); c.lineTo(px + s, py + s * 0.6); }
          }
          if (cov.pattern === 'trees') { c.fillStyle = (cov.own ? null : pal.treeFill) ?? cov.tree ?? pal.tree; c.fill(); c.strokeStyle = (cov.own ? null : pal.treeLine) ?? cov.treeEdge ?? pal.treeEdge; c.lineWidth = r > 2 ? 0.8 : 0.5; c.stroke(); }
          else if (cov.pattern === 'dots') { c.fillStyle = ink; c.fill(); }
          else { c.strokeStyle = ink; c.lineWidth = 0.8; c.stroke(); }
        }
      }
      // The close-up (D417): a hedge round its edge and trees along it, inside the area.
      const shows = near > 0 && t.props.close !== false && t.props.real !== true, hedge = shows ? Math.min(50, Number(cov.hedge) || 0) : 0, every = shows ? Math.min(1000, Number(cov.edgeTrees) || 0) : 0;
      if (hedge > 0 || every > 0) {
        c.globalAlpha *= near;
        const green = (cov.own ? null : pal.treeLine) ?? pal.treeEdge;
        // (Drawn as a line of the kind Hedge is, half its width inside the edge: made real, D418, it looks the same.)
        if (hedge > 0) {
          const key = `h${hedge}`;
          let e = this.hedges.get(t);
          if (!e || e.key !== key) this.hedges.set(t, (e = { key, ring: insetRing(t.geom, hedge / 2) }));
          const w = hedge * x.a, hp = new Path2D();
          for (let i = 0; i < e.ring.length; i += 2) { const px = x.e + e.ring[i] * x.a, py = x.f - e.ring[i + 1] * x.a; if (i) hp.lineTo(px, py); else hp.moveTo(px, py); }
          c.strokeStyle = roadClass('hedge').fill; c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([0.1, Math.max(2, w * 1.6)]); c.lineWidth = Math.max(1.6, w * 1.2); c.stroke(hp); c.setLineDash([]);
        }
        if (every > 0) {
          const inset = hedge + 2.2, key = `${every}|${inset}`;
          let e = this.edgeTrees.get(t);
          if (!e || e.key !== key) this.edgeTrees.set(t, (e = { key, spots: edgeSpots(t.geom, every, inset) }));
          const r = 2 * x.a;
          c.beginPath();
          for (let i = 0; i < e.spots.length; i += 2) {
            const px = x.e + e.spots[i] * x.a, py = x.f - e.spots[i + 1] * x.a;
            if (px < -r || py < -r || px > c.canvas.width + r || py > c.canvas.height + r) continue;
            c.moveTo(px + r, py); c.arc(px, py, r, 0, Math.PI * 2);
          }
          c.fillStyle = (cov.own ? null : pal.treeFill) ?? pal.tree; c.fill(); c.strokeStyle = green; c.lineWidth = 0.8; c.stroke();
        }
      }
      c.restore();
      if (cov.edge) { c.strokeStyle = (cov.own ? null : pal.coverInk) ?? cov.edge; c.lineWidth = cov.edgeWidth ?? 0.8; if (cov.dash) c.setLineDash(cov.dash); c.stroke(p); c.setLineDash([]); }
    }
    c.restore();
  }

  private drawPictures(c: CanvasRenderingContext2D, things: readonly Thing[], x: PlanXform, vb: BBox, on: 'ground' | 'screen', view: View, seconds: number): void {
    for (const t of things) {
      if (t.kind !== 'picture' || (t.props.on === 'screen') !== (on === 'screen')) continue;
      const file = String(t.props.file ?? '');
      const video = /\.(mp4|webm|mov)$/i.test(file);
      const img = video ? videoNow(file, seconds, { play: 'loop' }, this.mediaChannel) : animationNow(file, seconds) ?? imageNow(file);
      c.save();
      c.globalAlpha = Math.max(0, Math.min(1, Number(t.props.opacity ?? 1)));
      const blend = String(t.props.blend ?? 'source-over');
      c.globalCompositeOperation = (['source-over', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'soft-light', 'hard-light', 'color-burn', 'color-dodge'].includes(blend) ? blend : 'source-over') as GlobalCompositeOperation;
      if (on === 'ground') {
        if (!meets(bboxOf(t), vb) && !t.props.pin) { c.restore(); continue; }
        if (t.props.pin) {
          // A photo pin: a marker on the place; the photo opens from it.
          if (this.skipPins) { c.restore(); continue; }
          const px = x.e + t.geom[0] * x.a, py = x.f - t.geom[1] * x.a;
          c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
          c.fillStyle = '#d9472b'; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(px, py); c.bezierCurveTo(px - 7, py - 9, px - 7, py - 18, px, py - 18); c.bezierCurveTo(px + 7, py - 18, px + 7, py - 9, px, py); c.fill(); c.stroke();
          c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py - 12, 2.6, 0, Math.PI * 2); c.fill();
          c.restore();
          continue;
        }
        // geom: the picture's middle; w, h metres; turned `rot` degrees.
        const w = Number(t.props.w ?? 100) * x.a, h = Number(t.props.h ?? 100) * x.a;
        const px = x.e + t.geom[0] * x.a, py = x.f - t.geom[1] * x.a;
        c.translate(px, py); c.rotate((Number(t.props.rot ?? 0) * Math.PI) / 180);
        if (img) c.drawImage(img as CanvasImageSource, -w / 2, -h / 2, w, h);
        else { c.strokeStyle = 'rgba(120,120,120,0.8)'; c.setLineDash([4, 3]); c.strokeRect(-w / 2, -h / 2, w, h); }
      } else {
        // On the screen: geom is where its middle sits as fractions of the frame; w as a fraction of its width.
        const fw = Number(t.props.w ?? 0.25) * view.width;
        const ratio = img ? ((img as HTMLImageElement).naturalHeight || (img as HTMLVideoElement).videoHeight || (img as ImageBitmap).height || 1) / ((img as HTMLImageElement).naturalWidth || (img as HTMLVideoElement).videoWidth || (img as ImageBitmap).width || 1) : Number(t.props.ratio ?? 0.66);
        const fh = fw * ratio, px = t.geom[0] * view.width, py = t.geom[1] * view.height;
        if (img) c.drawImage(img as CanvasImageSource, px - fw / 2, py - fh / 2, fw, fh);
      }
      c.restore();
    }
  }

  // ---------------------------------------------------------------------------------------------- over the districts

  /** Roads, buildings, symbols, names, pictures on the screen and the sheet: over the districts. */
  over(c: CanvasRenderingContext2D, view: View, world: World, spaceId: string, passes: Set<string>, seconds = 0): void {
    this.overShapes(c, view, world, spaceId, passes);
    this.overTop(c, view, world, spaceId, passes, seconds);
  }

  /**
   * Roads, buildings and symbols: what does not move apart from other things, so that the working view keeps it as a
   * picture that slides while the map is dragged (D381: 30,000 buildings).
   */
  overShapes(c: CanvasRenderingContext2D, view: View, world: World, spaceId: string, passes: Set<string>): void {
    useKinds(world);
    const sp = world.get('map_space', spaceId), f = flatIn(flatOf(sp), this.year);
    if (!sp || !f) return;
    const t0 = performance.now();
    const pal = this.look(world, f), x = planXform(view, radiusOf(sp)), whole = viewBox(x, view, SHAPES_PAD), boxes = drawnBoxes(c, x, view, SHAPES_PAD);
    this.close = this.only ? 0 : f.close;
    this.heights = !this.only && f.heights;
    this.glow = !this.only && f.marks.glow;
    this.sun = this.heights ? shadowOf(f.hour) : [0, 0];
    this.tilt = !this.only && f.tilt;
    this.light = lightFrom(this.heights ? f.hour : null);
    { const rev = world.tableRevision('flat_kind'); if (rev !== this.highsRev) { this.highs = new WeakMap(); this.highsRev = rev; } }
    this.town = this.only ? 0 : f.town; this.townLook = f.townLook; this.townFar = false;
    if (this.town) {
      // (The map's one light: its hill shading's; with the heights seen, the sun at their hour.)
      const up = Math.hypot(this.sun[0], this.sun[1]), ang = ((f.ground?.light ?? 315) * Math.PI) / 180, lx = Math.sin(ang), ly = Math.cos(ang);
      this.townLight = up ? [-this.sun[0] / up, -this.sun[1] / up] : [lx, ly];
      this.townCast = this.heights ? this.sun : [-lx * TOWN_SHADOW, -ly * TOWN_SHADOW];
      this.townFar = !this.heights && this.farOff(chunksIn(world, spaceId, whole), x);
      this.towns.begin(this.highsRev, townStyle(pal, f.townLook));
    }
    c.save();
    c.beginPath(); c.rect(...frameRect(f, x)); c.clip();
    eachBox(c, boxes, (vb) => {
      const scene = this.scene(world, spaceId, f, x, vb, boxes[0].cut ? whole : vb, this.town > 0);
      if (passes.has('flat-buildings')) this.drawUnbuilt(c, world, spaceId, f, pal, x);
      if (scene.far && (passes.has('flat-roads') || passes.has('flat-buildings'))) this.drawFar(c, world, spaceId, f, pal, x, vb, 'over', passes);
      if (passes.has('flat-roads')) this.eachLevel(c, f, scene.lists, (things) => this.drawRoads(c, world, spaceId, things, pal, x, vb));
      // (D8053) A town from far has its buildings in the pictures laid under its roads.
      if (passes.has('flat-buildings') && !this.townFar) { const from = this.town ? this.lightward(world, spaceId, vb) : vb; this.eachLevel(c, f, scene.lists, (things) => this.drawBuildings(c, things, pal, x, vb, from)); }
      if (passes.has('flat-symbols')) { const syms = this.shownOf(world, spaceId, f).filter((t) => this.draws(t)); this.eachLevel(c, f, () => [syms], (things) => this.drawSymbols(c, things, pal, x, vb)); }
    });
    c.restore();
    this.shapesMs = performance.now() - t0;
  }

  /** Names (placed apart from each other and the symbols), pictures on the screen, and the sheet or the map's edge. */
  overTop(c: CanvasRenderingContext2D, view: View, world: World, spaceId: string, passes: Set<string>, seconds = 0): void {
    useKinds(world);
    const sp = world.get('map_space', spaceId), f = flatIn(flatOf(sp), this.year);
    if (!sp || !f) return;
    const t0 = performance.now();
    const pal = this.look(world, f), x = planXform(view, radiusOf(sp)), vb = viewBox(x, view, 60);
    // (All the things shown: names keep apart from symbols and names of other layers, and the legend lists them.
    // Near in, the squares' things with them: a street of a city carries its name as any road does.)
    let things: readonly Thing[] = this.shownOf(world, spaceId, f);
    const squares = chunksIn(world, spaceId, vb);
    if (squares.length && squares.length <= 150 && (this.only || (this.mediaChannel === 'export' && !this.sketch) || CHUNK_M * x.a >= FAR_PX || squares.reduce((n, r) => n + headOf(r).n, 0) <= FAR_COUNT)) {
      const all: Thing[] = [];
      for (const r of squares) for (const t of chunkThings(r)) if (t.name && (shownThing(f, t) || (!!this.only?.layer && t.layer === this.only.layer)) && this.seen(f, t)) all.push(t);
      things = [...all, ...things];
    }
    const edge = frameRect(f, x);
    c.save();
    c.beginPath(); c.rect(...edge); c.clip();
    // (Names of the level in front only, where the others are faint: a faint name is only in the way.)
    if (passes.has('flat-names') && (!this.only || this.only.layer || this.only.part === 'along')) this.drawNames(c, view, world, spaceId, f.levels.length ? things.filter((t) => this.inFront(f, t)) : things, pal, x, vb);
    c.restore();
    if (passes.has('flat-sheet') && f.sheet.on) { if (this.drawsPart('sheet')) this.drawSheet(c, view, world, spaceId, f, chunksOf(world, spaceId).length ? [...things, ...sortsAsThings(world, spaceId, f)] : things, pal, x); }
    else if (passes.has('flat-ground') && f.look !== 'plain' && this.drawsPart('sheet')) {
      // The map's edge.
      c.save(); c.strokeStyle = pal.frame; c.lineWidth = 1.2; c.strokeRect(...edge); c.restore();
    }
    if (!this.only && passes.has('flat-ground') && this.drawsPart('sheet')) { if (f.marks.measures) this.drawMeasures(c, view, f, pal, x); if (f.marks.rose) this.drawRose(c, view, f, pal, x); }
    // Pictures on the screen: over everything, the sheet too, and not cut at the map's edge (D386).
    if (passes.has('flat-pictures')) this.drawPictures(c, things.filter((t) => this.draws(t)), x, vb, 'screen', view, seconds);
    this.topMs = performance.now() - t0;
  }

  /** (D631) The map's width and height as measuring lines just inside its edges, with ticks at the grid's lengths and the length said. */
  private drawMeasures(c: CanvasRenderingContext2D, view: View, f: FlatSettings, pal: FlatPalette, x: PlanXform): void {
    const [L, T, Rr, B] = frameEdges(f, x), off = 14;
    if (Rr - L < 60 || B - T < 60 || Rr < 0 || L > view.width || B < 0 || T > view.height) return;
    c.save();
    c.beginPath(); c.rect(L, T, Rr - L, B - T); c.clip();
    c.strokeStyle = pal.frame; c.fillStyle = pal.frame; c.lineWidth = 1; c.font = '11px "Inter", system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center';
    const step = gridStep(1 / x.a, 56, f.unit), label = (m: number) => formatLength(m, f.unit);
    const line = (ax: number, ay: number, bx: number, by: number, metres: number, ticksAlong: boolean) => {
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
      c.globalAlpha = 0.85; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by);
      for (const [px, py, s] of [[ax, ay, 1], [bx, by, -1]] as const) { c.moveTo(px + nx * 6, py + ny * 6); c.lineTo(px - nx * 6, py - ny * 6); c.moveTo(px, py); c.lineTo(px + s * ux * 9 + nx * 3.5, py + s * uy * 9 + ny * 3.5); c.moveTo(px, py); c.lineTo(px + s * ux * 9 - nx * 3.5, py + s * uy * 9 - ny * 3.5); }
      if (ticksAlong && step * x.a >= 8) for (let n = 1; n * step < metres - 1e-6 && n < 400; n++) { const t = (n * step * x.a) / len, px = ax + dx * t, py = ay + dy * t, h = n % 5 === 0 ? 5 : 2.5; c.moveTo(px + nx * h, py + ny * h); c.lineTo(px - nx * h, py - ny * h); }
      c.stroke();
      // The length, said in the middle of the line, on the paper.
      c.globalAlpha = 1; c.save(); c.translate((ax + bx) / 2, (ay + by) / 2); c.rotate(Math.abs(uy) > 0.5 ? -Math.PI / 2 : 0);
      const tw = c.measureText(label(metres)).width + 10; c.fillStyle = pal.paper; c.fillRect(-tw / 2, -8, tw, 16); c.fillStyle = pal.frame; c.fillText(label(metres), 0, 0.5); c.restore();
    };
    line(L + off, T + off, Rr - off, T + off, f.width, true);
    line(L + off, T + off, L + off, B - off, f.height, true);
    c.restore();
  }

  /** (D631) A compass rose in the map's upper left (kept in view when the map is zoomed in), north up: eight points, a ring, an N. */
  private drawRose(c: CanvasRenderingContext2D, view: View, f: FlatSettings, pal: FlatPalette, x: PlanXform): void {
    const [L, T, Rr, B] = frameEdges(f, x);
    if (Rr < 0 || L > view.width || B < 0 || T > view.height) return;
    const size = Math.max(26, Math.min(64, Math.min(Rr - L, B - T) * 0.09)), pad = size * 0.5 + 22;
    const cx = Math.min(Math.max(L, 0) + pad + size * 0.3, Rr - pad), cy = Math.min(Math.max(T, 0) + size * 1.5 + 14, B - pad);
    c.save(); c.translate(cx, cy); if (view.rotation) c.rotate(view.rotation);
    c.lineJoin = 'miter'; c.strokeStyle = pal.frame; c.fillStyle = pal.paper; c.globalAlpha = 0.92;
    c.beginPath(); c.arc(0, 0, size * 0.92, 0, Math.PI * 2); c.fill(); c.lineWidth = 1; c.stroke();
    c.beginPath(); c.arc(0, 0, size * 0.74, 0, Math.PI * 2); c.lineWidth = 0.6; c.stroke();
    const point = (ang: number, len: number, wid: number, dark: boolean) => {
      const a = ang - Math.PI / 2, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      c.beginPath(); c.moveTo(ux * len * size, uy * len * size); c.lineTo(nx * wid * size, ny * wid * size); c.lineTo(0, 0); c.closePath(); c.fillStyle = dark ? pal.ink : pal.paper; c.fill(); c.lineWidth = 0.8; c.stroke();
      c.beginPath(); c.moveTo(ux * len * size, uy * len * size); c.lineTo(-nx * wid * size, -ny * wid * size); c.lineTo(0, 0); c.closePath(); c.fillStyle = dark ? pal.paper : pal.ink; c.fill(); c.stroke();
    };
    for (let i = 0; i < 4; i++) point(Math.PI / 4 + (i * Math.PI) / 2, 0.52, 0.1, false);
    for (let i = 0; i < 4; i++) point((i * Math.PI) / 2, i === 0 ? 0.98 : 0.86, 0.15, i === 0);
    c.fillStyle = pal.ink; c.font = `600 ${Math.max(9, size * 0.3)}px "Georgia", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = 1;
    c.fillText('N', 0, -size * 1.22);
    c.restore();
  }

  /** A line's trees and lamps, kept while the line and its kind's numbers stay as they are. */
  private spots = new WeakMap<Thing, { key: string; spots: { trees: number[]; lamps: number[] } }>();
  private spotsOf(t: Thing, width: number, cu: CloseUp): { trees: number[]; lamps: number[] } {
    const key = `${width}|${cu.pave}|${cu.trees}|${cu.lamps}`;
    let e = this.spots.get(t);
    if (!e || e.key !== key) this.spots.set(t, (e = { key, spots: closeSpots(smoothRoad(t), width, cu) }));
    return e.spots;
  }
  /** How much of the close-up shows (0 to 1): none on a map without it, or with a version before the part asked for
   *  (1: streets, D416; 2: roofs and land's edges, D417); coming in from 1.2 to 2.4 pixels a metre. */
  private nearOf(x: PlanXform, version: number): number {
    return this.close >= version ? Math.max(0, Math.min(1, (x.a - 1.2) / 1.2)) : 0;
  }
  private edgeTrees = new WeakMap<Thing, { key: string; spots: number[] }>();
  private hedges = new WeakMap<Thing, { key: string; ring: number[] }>();
  private drawRoads(c: CanvasRenderingContext2D, world: World, spaceId: string, things: readonly Thing[], pal: FlatPalette, x: PlanXform, vb: BBox): void {
    const roads = things.filter((t) => t.kind === 'road' && meets(bboxOf(t), vb));
    if (!roads.length) return;
    const water = waterIndex(world, spaceId);
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round';
    // Lower classes first, then casings of all, then fills, so junctions of a class merge.
    const ranked = [...roads].sort((a, b) => roadClass(a.props.cls).rank - roadClass(b.props.cls).rank);
    const paths = new Map<Thing, Path2D>();
    // ((D605, flatcity-89) A main road seen whole keeps its edges: never thinner than a plain road's dark hairline, as
    // the layout's try showed it, bold; before, a pale yellow hairline fainter than the plain roads.)
    const widthPx = (t: Thing) => { const k = roadClass(t.props.cls); return roadWidthPx(k, Number(t.props.width ?? k.width), x.a); };
    // (A look of its own recolours the roads: their fills, casings, tracks and railways.)
    const fillOf = (k: ReturnType<typeof roadClass>) => (k.own ? undefined : k.main ? pal.mainRoad : k.style === 'road' ? pal.roadFill : k.style === 'dash' ? pal.track : k.style === 'rail' ? pal.rail : undefined) ?? k.fill;
    const soft = this.town ? this.roadTones(pal).casing : null;
    const casingOf = (k: ReturnType<typeof roadClass>) => soft?.(k) ?? (pal.mainRoad && !k.own ? pal.roadCasing : k.casing ?? pal.roadCasing);
    // (A kind that tunnels under water, D395: its line is drawn on dry ground only, the tunnel as dashes.)
    const tunnels = (t: Thing, k: ReturnType<typeof roadClass>) => t.props.bridges !== false && overWater(k) === 'tunnel';
    const runsPath = (runs: number[][]) => { const p = new Path2D(); for (const r of runs) { p.moveTo(x.e + r[0] * x.a, x.f - r[1] * x.a); for (let i = 2; i < r.length; i += 2) p.lineTo(x.e + r[i] * x.a, x.f - r[i + 1] * x.a); } return p; };
    for (const t of ranked) { const k = roadClass(t.props.cls); paths.set(t, tunnels(t, k) && bridgeSpans(t, water).length ? runsPath(dryRuns(t, water)) : linePath(smoothRoad(t), x)); }
    // Kinds that pass under the lines they meet are drawn first, those that pass over last (D395): each group
    // with its own edges, so that a line passing over cuts across the ones below as a flyover does.
    const groups = ranked.some((t) => meetsOf(roadClass(t.props.cls)) !== 'join') ? (['under', 'join', 'over'] as const).map((m) => ranked.filter((t) => meetsOf(roadClass(t.props.cls)) === m)) : [ranked];
    // The close-up (D416): what each kind says lies beside and on its lines, coming in as one comes near.
    const near = this.nearOf(x, 1);
    const closeOf = (t: Thing): CloseUp | null => (near > 0 && t.props.close !== false ? closeUpOf(roadClass(t.props.cls)) : null);
    const metres = (t: Thing) => Number(t.props.width ?? roadClass(t.props.cls).width);
    const paving = pavingOf(pal);
    for (const group of groups) {
    if (near > 0) {
      // (A street made real, D418, has its pavement, trees and lamps as things of the map: only its lane lines are drawn.)
      const ups = group.map((t) => [t, t.props.real === true ? null : closeOf(t)] as const).filter((e): e is readonly [Thing, CloseUp] => !!e[1]);
      c.save(); c.globalAlpha *= near;
      // Pavements: an edge, then the paving, under every carriageway of the group, so they join at corners.
      for (const pass of [0, 1]) for (const [t, cu] of ups) {
        if (!cu.pave) continue;
        c.strokeStyle = pass ? paving.pave : paving.kerb; c.lineWidth = (metres(t) + 2 * cu.pave) * x.a + (pass ? 0 : 1.6);
        c.stroke(paths.get(t)!);
      }
      // Trees and lamps: under the carriageways too, so a road that crosses covers those in its way.
      const crowns = new Map<number, Path2D>(), posts = new Path2D();
      let anyPost = false;
      for (const [t, cu] of ups) {
        if (!cu.trees && !cu.lamps) continue;
        const sp = this.spotsOf(t, metres(t), cu), r = closePlaces(metres(t), cu).treeR * x.a;
        let p = crowns.get(r);
        for (let i = 0; i < sp.trees.length; i += 2) {
          const px = sp.trees[i], py = sp.trees[i + 1];
          if (px < vb[0] || px > vb[2] || py < vb[1] || py > vb[3]) continue;
          if (!p) crowns.set(r, (p = new Path2D()));
          const sx = x.e + px * x.a, sy = x.f - py * x.a;
          p.moveTo(sx + r, sy); p.arc(sx, sy, r, 0, Math.PI * 2);
        }
        const lr = Math.max(1.3, 0.35 * x.a);
        for (let i = 0; i < sp.lamps.length; i += 2) {
          const px = sp.lamps[i], py = sp.lamps[i + 1];
          if (px < vb[0] || px > vb[2] || py < vb[1] || py > vb[3]) continue;
          const sx = x.e + px * x.a, sy = x.f - py * x.a;
          posts.moveTo(sx + lr, sy); posts.arc(sx, sy, lr, 0, Math.PI * 2); anyPost = true;
        }
      }
      for (const p of crowns.values()) { c.fillStyle = pal.treeFill ?? pal.tree; c.fill(p); c.strokeStyle = pal.treeLine ?? pal.treeEdge; c.lineWidth = 0.8; c.stroke(p); }
      if (anyPost) { c.fillStyle = pal.ink; c.fill(posts); }
      c.restore();
    }
    // (D631) A soft light round roads that are light in colour: two wide strokes over the dark, faint, then the road on top.
    if (this.glow) {
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      for (const t of group) {
        const k = roadClass(t.props.cls), w = widthPx(t), fill = fillOf(k);
        if (k.style !== 'road' || Number(t.props.width ?? k.width) * x.a < k.hideBelow || w < 1.5 || !fill || !lightOf(fill) && !k.main) continue;
        c.strokeStyle = fill;
        for (const [add, a] of k.main ? [[18, 0.09], [9, 0.17]] as const : [[10, 0.06], [5, 0.11]] as const) { c.globalAlpha = a; c.lineWidth = w + add; c.stroke(paths.get(t)!); }
      }
      c.restore();
    }
    for (const t of group) {
      const k = roadClass(t.props.cls), w = widthPx(t);
      if (Number(t.props.width ?? k.width) * x.a < k.hideBelow) continue;
      if (k.style === 'road' && w >= 2.2) { c.strokeStyle = casingOf(k); c.lineWidth = w + Math.max(1, Math.min(3, w * 0.22)) * 2; c.stroke(paths.get(t)!); }
    }
    for (const t of group) {
      const k = roadClass(t.props.cls), w = widthPx(t), p = paths.get(t)!;
      if (Number(t.props.width ?? k.width) * x.a < k.hideBelow) continue;
      if (k.style === 'road') { c.strokeStyle = w < 2.2 ? (k.main || k.own ? fillOf(k) : casingOf(k)) : fillOf(k); c.lineWidth = w; c.stroke(p); }
      // Lane lines (the close-up): from the outermost pair inwards, each pair a wide stroke with the road's own
      // colour over its middle; a road drawn later covers them where it crosses.
      const cu = k.style === 'road' && w >= 6 ? closeOf(t) : null;
      if (cu && cu.lanes >= 2) {
        const fill = fillOf(k), mark = Math.max(0.8, 0.15 * x.a), dash = [3 * x.a, 6 * x.a];
        c.save(); c.globalAlpha *= near; c.lineCap = 'butt';
        for (const l of laneLines(metres(t), cu.lanes).filter((e) => e.off >= -1e-9).sort((a, b) => b.off - a.off)) {
          c.strokeStyle = lightOf(fill) ? CLOSE.markDark : CLOSE.markLight; c.setLineDash(l.dashed ? dash : []);
          c.lineWidth = 2 * l.off * x.a + mark; c.stroke(p);
          if (l.off > 1e-9) { c.setLineDash([]); c.strokeStyle = fill; c.lineWidth = 2 * l.off * x.a - mark; c.stroke(p); }
        }
        c.restore();
      }
      else if (k.style === 'dash') { c.strokeStyle = fillOf(k); c.lineWidth = Math.max(0.8, w * 0.5); c.setLineDash([Math.max(3, w * 2), Math.max(2, w * 1.4)]); c.stroke(p); c.setLineDash([]); }
      else if (k.style === 'rail') { c.strokeStyle = fillOf(k); c.lineWidth = Math.max(1.5, w); c.stroke(p); if (w >= 2.5) { c.strokeStyle = '#fff'; c.lineWidth = Math.max(0.8, w * 0.5); c.lineCap = 'butt'; c.setLineDash([w * 3, w * 3]); c.stroke(p); c.setLineDash([]); c.lineCap = 'round'; } }
      else if (k.style === 'wall') { c.strokeStyle = k.fill; c.lineWidth = Math.max(1.2, w); c.stroke(p); }
      else if (k.style === 'hedge') { c.strokeStyle = k.fill; c.lineWidth = Math.max(1, w); c.setLineDash([0.1, Math.max(2, w * 1.6)]); c.lineWidth = Math.max(1.6, w * 1.2); c.stroke(p); c.setLineDash([]); }
      // Bridges where the road crosses water: the deck over the water, its parapets, the ends turned out.
      if (tunnels(t, k)) {
        const sp = runsPath(bridgeSpans(t, water));
        c.save(); c.lineCap = 'butt'; c.globalAlpha = 0.75; c.strokeStyle = k.style === 'road' ? casingOf(k) : fillOf(k); c.lineWidth = Math.max(1, Math.min(w * 0.4, 4)); c.setLineDash([5, 4]); c.stroke(sp); c.restore();
      } else if (t.props.bridges !== false && overWater(k) === 'bridge') {
        for (const span of bridgeSpans(t, water)) {
          const sp = new Path2D();
          sp.moveTo(x.e + span[0] * x.a, x.f - span[1] * x.a);
          for (let i = 2; i < span.length; i += 2) sp.lineTo(x.e + span[i] * x.a, x.f - span[i + 1] * x.a);
          c.save();
          c.lineCap = 'butt';
          c.strokeStyle = '#1e1e1e'; c.lineWidth = w + Math.max(3, w * 0.5); c.stroke(sp);
          c.strokeStyle = k.style === 'road' && w >= 2.2 ? fillOf(k) : '#f4f0e4'; c.lineWidth = w + Math.max(1, w * 0.2); c.stroke(sp);
          if (k.style === 'rail') { c.strokeStyle = '#222'; c.lineWidth = Math.max(1.5, w); c.stroke(sp); }
          c.restore();
        }
      }
    }
    }
    c.restore();
  }

  /**
   * The map tilted (D421): each building of a known height drawn standing, over the plan: its walls that face
   * the viewer from the ground up, then its roof, as far up the picture (and a little to the right) as `TILT`
   * says for its height; the far ones first, so the near stand before them. The plan under it stays true to scale.
   */
  private drawRaised(c: CanvasRenderingContext2D, things: readonly Thing[], pal: FlatPalette, x: PlanXform, vb: BBox): void {
    const [tx, ty] = TILT, tl = Math.hypot(tx, ty);
    const list: Array<{ t: Thing; h: number; near: number }> = [];
    for (const t of things) {
      if (t.kind !== 'building') continue;
      const h = this.highOf(t);
      if (!(h > 0) || h * tl * x.a < 1.5) continue;
      const b = bboxOf(t);
      if (!meets([b[0], b[1], b[2] + h * tx, b[3] + h * ty], vb)) continue;
      list.push({ t, h, near: b[0] * tx + b[1] * ty });
    }
    if (!list.length) return;
    list.sort((p, q) => q.near - p.near);
    const [lx, ly] = this.light, edge = x.a > 0.8;
    c.save();
    c.lineJoin = 'round'; c.lineWidth = 0.6; c.strokeStyle = pal.buildingEdge;
    for (const { t, h } of list) {
      const k = buildingClass(t.props.cls), fill = this.town && !this.heights ? this.towns.colourOf(t, pal, this.townLook) : this.buildingFill(t.props, k, pal, h), g = t.geom, m = g.length, ux = h * tx * x.a, uy = h * ty * x.a;
      let area = 0;
      for (let i = 0; i < m; i += 2) { const j = (i + 2) % m; area += g[i] * g[j + 1] - g[j] * g[i + 1]; }
      const turn = area >= 0 ? 1 : -1;
      for (let i = 0; i < m; i += 2) {
        const j = (i + 2) % m, ex = g[j] - g[i], ey = g[j + 1] - g[i + 1];
        // (A wall is seen if its outward side faces the viewer: away from where the heights are drawn to.)
        const nx = ey * turn, ny = -ex * turn;
        if (!(nx * tx + ny * ty < 0)) continue;
        const len = Math.hypot(nx, ny) || 1, lit = Math.max(0, (nx * lx + ny * ly) / len);
        const x1 = x.e + g[i] * x.a, y1 = x.f - g[i + 1] * x.a, x2 = x.e + g[j] * x.a, y2 = x.f - g[j + 1] * x.a;
        c.fillStyle = wallColour(fill, lit);
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x2 + ux, y2 - uy); c.lineTo(x1 + ux, y1 - uy); c.closePath(); c.fill();
        if (edge) c.stroke();
      }
      // (Without the heights' colours a roof is a little lighter than its building, to tell it from the walls.)
      c.fillStyle = this.heights ? fill : roofColour(fill);
      c.beginPath(); c.moveTo(x.e + g[0] * x.a + ux, x.f - g[1] * x.a - uy);
      for (let i = 2; i < m; i += 2) c.lineTo(x.e + g[i] * x.a + ux, x.f - g[i + 1] * x.a - uy);
      c.closePath(); c.fill();
      if (edge) c.stroke();
    }
    c.restore();
  }
  private drawBuildings(c: CanvasRenderingContext2D, things: readonly Thing[], pal: FlatPalette, x: PlanXform, vb: BBox, from: BBox = vb): void {
    const mpp = 1 / x.a;
    if (this.town) {
      const tint = this.heights ? (h: number) => { const step = heightStep(h); return step ? heightColour(pal, step) : ''; } : undefined;
      // (Shapes drawn as they are need no margin round a view or a strip of it, but for the breadth of a line.)
      const spare = -(SHAPES_PAD - 4) / x.a;
      this.towns.draw({ c, x, vb: grownBy(vb, spare), from: grownBy(from, spare), pal, look: this.townLook, light: this.townLight, cast: this.townCast, tint }, things);
      if (this.tilt) this.drawRaised(c, things, pal, x, vb);
      return;
    }
    if (this.heights) this.drawShadows(c, things, pal, x, vb);
    // Zoomed out (a house a few pixels across), houses merge into blocks as printed maps draw them: each one a
    // block a little larger than itself, drawn straight (one path of 30,000 overlapping shapes, stroked, took
    // seconds; D381).
    // (Sent to other software, D384: each house its own shape, to edit.)
    // Far out (from 6 m a pixel), a house made in great numbers (kept by the square kilometre) is a speck of its
    // true area, so a city reads as a grain, denser where it is built closer, and not as one flat patch (D391).
    // Houses kept singly stay blocks at every distance, as kept maps drew them.
    if (mpp > 1.5 && !this.only) {
      const grow = Math.min(1.1, 1.6 / mpp + 0.35), far = mpp > 6;
      const byColour = new Map<string, number[]>();
      for (const t of things) {
        if (t.kind !== 'building') continue;
        const b = bboxOf(t);
        if (!meets(b, vb)) continue;
        const k = buildingClass(t.props.cls), fill = this.buildingFill(t.props, k, pal, this.heights ? this.highOf(t) : 0);
        let a = byColour.get(fill);
        if (!a) byColour.set(fill, (a = []));
        if (!far || !isPackedId(t.id)) { a.push(x.e + b[0] * x.a - grow, x.f - b[3] * x.a - grow, (b[2] - b[0]) * x.a + 2 * grow, (b[3] - b[1]) * x.a + 2 * grow); continue; }
        const bw = b[2] - b[0], bh = b[3] - b[1], g = t.geom;
        // (A house turned to its street fills less than its box: the speck is shrunk to its true area.)
        let area = 0;
        for (let i = 0, n = g.length; i < n; i += 2) { const j = (i + 2) % n; area += g[i] * g[j + 1] - g[j] * g[i + 1]; }
        const s = bw > 0 && bh > 0 ? Math.sqrt(Math.min(1, Math.abs(area) / 2 / (bw * bh))) : 1;
        const w = bw * s * x.a, h = bh * s * x.a;
        a.push(x.e + ((b[0] + b[2]) / 2) * x.a - w / 2, x.f - ((b[1] + b[3]) / 2) * x.a - h / 2, w, h);
      }
      c.save();
      for (const [fill, a] of byColour) { c.fillStyle = fill; for (let i = 0; i < a.length; i += 4) c.fillRect(a[i], a[i + 1], a[i + 2], a[i + 3]); }
      c.restore();
      if (this.tilt) this.drawRaised(c, things, pal, x, vb);
      return;
    }
    if (this.only) {
      // (Sent to other software: one shape for each house, its edge with it when drawn.)
      c.save();
      c.lineJoin = 'miter';
      for (const t of things) {
        if (t.kind !== 'building' || !meets(bboxOf(t), vb)) continue;
        const k = buildingClass(t.props.cls), g = t.geom, p = new Path2D();
        p.moveTo(x.e + g[0] * x.a, x.f - g[1] * x.a);
        for (let i = 2; i < g.length; i += 2) p.lineTo(x.e + g[i] * x.a, x.f - g[i + 1] * x.a);
        p.closePath();
        c.fillStyle = String(t.props.colour ?? k.colour ?? (k.landmark ? pal.landmark : pal.building));
        c.fill(p);
        if (mpp < 1.2) { c.strokeStyle = pal.buildingEdge; c.lineWidth = 0.7; c.stroke(p); }
      }
      c.restore();
      return;
    }
    // (Some hundreds of houses to a path: one path of thousands of shapes takes many times longer to fill.)
    const byColour = new Map<string, { p: Path2D; n: number }>();
    c.save();
    c.lineJoin = 'miter';
    const edge = mpp < 1.2;
    const flush = (fill: string, e: { p: Path2D; n: number }) => { c.fillStyle = fill; c.fill(e.p); if (edge) { c.strokeStyle = pal.buildingEdge; c.lineWidth = 0.7; c.stroke(e.p); } };
    // The close-up (D417): each kind's roof, its slopes lit from the north-west, over the buildings' own colours.
    const near = this.nearOf(x, 2), light = new Path2D(), dark = new Path2D(), lines = new Path2D();
    let roofs = 0;
    const poly = (p: Path2D, q: number[]) => { p.moveTo(x.e + q[0] * x.a, x.f - q[1] * x.a); for (let i = 2; i < q.length; i += 2) p.lineTo(x.e + q[i] * x.a, x.f - q[i + 1] * x.a); p.closePath(); };
    for (const t of things) {
      if (t.kind !== 'building') continue;
      const b = bboxOf(t);
      if (!meets(b, vb)) continue;
      const k = buildingClass(t.props.cls);
      if (near > 0 && k.roof && t.props.close !== false) {
        const kind = roofOfKind(k.roof), r = kind ? roofOf(t.geom, kind) : null;
        if (r) {
          roofs++;
          for (const q of r.light) poly(light, q);
          for (const q of r.dark) poly(dark, q);
          for (let i = 0; i < r.lines.length; i += 4) { lines.moveTo(x.e + r.lines[i] * x.a, x.f - r.lines[i + 1] * x.a); lines.lineTo(x.e + r.lines[i + 2] * x.a, x.f - r.lines[i + 3] * x.a); }
        }
      }
      const fill = this.buildingFill(t.props, k, pal, this.heights ? this.highOf(t) : 0);
      let e = byColour.get(fill);
      if (!e) byColour.set(fill, (e = { p: new Path2D(), n: 0 }));
      const g = t.geom, p = e.p;
      p.moveTo(x.e + g[0] * x.a, x.f - g[1] * x.a);
      for (let i = 2; i < g.length; i += 2) p.lineTo(x.e + g[i] * x.a, x.f - g[i + 1] * x.a);
      p.closePath();
      if (++e.n >= 400) { flush(fill, e); byColour.set(fill, { p: new Path2D(), n: 0 }); }
    }
    for (const [fill, e] of byColour) if (e.n) flush(fill, e);
    if (roofs) {
      c.globalAlpha *= near;
      c.fillStyle = 'rgba(255,255,255,0.16)'; c.fill(light);
      c.fillStyle = 'rgba(0,0,0,0.13)'; c.fill(dark);
      c.strokeStyle = pal.buildingEdge; c.lineWidth = 0.7; c.lineCap = 'round'; c.stroke(lines);
    }
    c.restore();
    if (this.tilt) this.drawRaised(c, things, pal, x, vb);
  }

  private drawSymbols(c: CanvasRenderingContext2D, things: readonly Thing[], pal: FlatPalette, x: PlanXform, vb: BBox): void {
    const crowns = new Path2D();
    let anyCrown = false;
    c.save();
    for (const t of things) {
      if (t.kind !== 'symbol') continue;
      const [sx, sy] = t.geom;
      if (sx < vb[0] || sx > vb[2] || sy < vb[1] || sy > vb[3]) continue;
      const size = symbolPx(t, x);
      // Drawn in plan (D418): a tree's crown or a post, true to size on the ground, gone when too small to see.
      if (t.props.plan === 'crown' || t.props.plan === 'post') {
        if (size < 1.6) continue;
        const px = x.e + sx * x.a, py = x.f - sy * x.a, r = size / 2;
        if (t.props.plan === 'post' || t.props.colour) { c.beginPath(); c.arc(px, py, t.props.plan === 'post' ? Math.max(1.3, r) : r, 0, Math.PI * 2); c.fillStyle = String(t.props.colour ?? pal.ink); c.fill(); }
        else { crowns.moveTo(px + r, py); crowns.arc(px, py, r, 0, Math.PI * 2); anyCrown = true; }
        continue;
      }
      if (size < 5) continue;
      drawSymbol(c, String(t.props.sym ?? 'marker'), x.e + sx * x.a, x.f - sy * x.a, size, String(t.props.colour ?? pal.ink), pal.halo, Number(t.props.rot ?? 0), t.props.file ? String(t.props.file) : null);
    }
    if (anyCrown) { c.fillStyle = pal.treeFill ?? pal.tree; c.fill(crowns); c.strokeStyle = pal.treeLine ?? pal.treeEdge; c.lineWidth = 0.8; c.stroke(crowns); }
    c.restore();
  }

  private drawNames(c0: CanvasRenderingContext2D, view: View, world: World, spaceId: string, things: readonly Thing[], pal: FlatPalette, x: PlanXform, vb: BBox): void {
    this.lastNames = [];
    // (Drawing some of the names alone: the others are placed all the same, unseen, so that each name is where the
    // whole map has it.)
    const ghost = this.only ? ghostOf(c0) : c0;
    const onFor = (t: Thing) => (this.draws(t) ? c0 : ghost), along = this.drawsPart('along') ? c0 : ghost;
    let c = c0;
    const placed: Array<[number, number, number, number]> = [];
    const free = (b: [number, number, number, number]) => !placed.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
    // Symbols keep their room.
    for (const t of things) if (t.kind === 'symbol' && !t.props.plan) { const s = symbolPx(t, x); if (s >= 5) { const px = x.e + t.geom[0] * x.a, py = x.f - t.geom[1] * x.a; placed.push([px - s / 2, py - s / 2, px + s / 2, py + s / 2]); } }
    c.save();
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    // Names placed on the map: the largest first; moved by hand: kept where put.
    // (Readable at every zoom: a name grows and shrinks with the map between its kind's least and greatest size on the screen.)
    const names = things.filter((t) => t.kind === 'name' && t.geom.length >= 2 && t.geom[0] > vb[0] - 2000 / x.a && t.geom[0] < vb[2] + 2000 / x.a && t.geom[1] > vb[1] - 2000 / x.a && t.geom[1] < vb[3] + 2000 / x.a)
      .map((t) => { const k = nameKind(t.props.nk); return { t, px: Math.max(k.px[0], Math.min(k.px[1], Number(t.props.size ?? k.size) * x.a)) }; })
      .sort((a, b) => Number(!!b.t.props.fixed) - Number(!!a.t.props.fixed) || b.px - a.px);
    for (const { t, px } of names) {
      c = onFor(t);
      const k = nameKind(t.props.nk), size = px;
      const text = k.caps ? t.name.toUpperCase() : t.name;
      if (!text) continue;
      c.font = `${k.italic ? 'italic ' : ''}${k.weight} ${size}px ${k.font}`;
      const spacing = k.caps ? size * Number(t.props.spacing ?? k.spacing) : 0;
      const w = c.measureText(text).width + spacing * Math.max(0, text.length - 1);
      const ax = x.e + t.geom[0] * x.a, ay = x.f - t.geom[1] * x.a;
      if (t.geom.length >= 4) {
        // Along a line (a river, a range, a road drawn as a name): letters follow it.
        if (alongLine(c, text, t.geom, x, size, String(t.props.colour ?? nameColour(k, pal, true)), pal.halo, spacing, placed)) this.lastNames.push({ id: t.id, box: placed[placed.length - 1] });
        continue;
      }
      // A point's name: where it was put, or beside it (right, left, above, below) where that is free.
      // (A name centred on its place moves only up or down; one put by hand stays; D385.)
      const up = size * 1.2, side = w / 2 + size * 0.6;
      const tries: Array<[number, number]> = t.props.fixed ? [[0, 0]] : k.centred ? [[0, 0], [0, -up], [0, up], [0, -2 * up], [0, 2 * up]] : [[0, 0], [side, 0], [-side, 0], [0, -up], [0, up], [side, -up], [-side, -up], [side, up], [-side, up]];
      for (const [dx, dy] of tries) {
        const b: [number, number, number, number] = [ax + dx - w / 2 - 2, ay + dy - size * 0.6, ax + dx + w / 2 + 2, ay + dy + size * 0.6];
        if (!free(b)) continue;
        placed.push(b);
        this.lastNames.push({ id: t.id, box: b });
        drawText(c, text, ax + dx, ay + dy, String(t.props.colour ?? nameColour(k, pal)), pal.halo, spacing, size, Number(t.props.rot ?? 0));
        break;
      }
    }
    // Names along roads and rivers that have a name: inside the road, repeated along it.
    c = along;
    for (const t of things) {
      if ((t.kind !== 'road' && t.kind !== 'river') || !t.name || t.props.label === false || !meets(bboxOf(t), vb)) continue;
      if (t.kind === 'road') {
        const k = roadClass(t.props.cls), wpx = Number(t.props.width ?? k.width) * x.a;
        const size = Math.min(15, Math.max(8, wpx * 0.78));
        if (wpx < 6 && k.style === 'road') continue;
        c.font = `${k.rank >= 4 ? '600 ' : ''}${size}px "Inter", system-ui, sans-serif`;
        repeatAlong(c, t.name, smoothRoad(t), x, size, pal.ink, k.style === 'road' && wpx >= 6 ? null : pal.halo, placed, 600);
      } else {
        const wpx = Number(t.props.mouth ?? 12) * x.a, size = Math.min(16, Math.max(9, wpx * 0.5 + 8));
        c.font = `italic ${size}px "Georgia", serif`;
        repeatAlong(c, t.name, t.geom, x, size, pal.bank, pal.halo, placed, 900, wpx / 2 + size * 0.8);
      }
    }
    c.restore();
    void view; void world; void spaceId; void vb;
  }

  // ---------------------------------------------------------------------------------------------- the sheet

  /**
   * (D637) The index in the box (x0, y0)–(x1, y1): "Streets" then "Places", each name with its squares at the right,
   * in one column, or two when it is long (the letters smaller down to 60 %); what does not fit is said as a count
   * ("and 12 more: in the index file").
   */
  private indexCache: { key: string; entries: IndexEntry[] } | null = null;
  /** The index of the things shown, kept while nothing it reads changes (the sheet is drawn at every frame). */
  private indexFor(world: World, spaceId: string, f: FlatSettings, things: readonly Thing[]): IndexEntry[] {
    const key = `${spaceId}|${things.length}|${world.tableRevision('flat_thing')}|${world.tableRevision('flat_chunk')}|${world.tableRevision('map_space')}`;
    if (this.indexCache?.key !== key) this.indexCache = { key, entries: indexOf(things, f) };
    return this.indexCache.entries;
  }

  private drawIndex(c: CanvasRenderingContext2D, entries: readonly IndexEntry[], x0: number, y0: number, x1: number, y1: number, m: number, ink: string): void {
    const base = Math.max(8, m * 0.2), head = base * 1.6;
    c.save();
    c.fillStyle = ink; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = `600 ${base * 1.25}px "Georgia", serif`;
    c.fillText('Index', x0, y0 + base * 0.8);
    const top = y0 + base * 2;
    if (!entries.length) { c.font = `italic ${base}px "Georgia", serif`; c.fillText('(nothing has a name yet)', x0, top + base); c.restore(); return; }
    // The rows: a heading before each section.
    type Row = { head?: string; e?: IndexEntry };
    const rows: Row[] = [];
    let last = '';
    for (const e of entries) { if (e.section !== last) { rows.push({ head: e.section }); last = e.section; } rows.push({ e }); }
    let scale = 1, cols = 1, fit = rows.length;
    for (const s of [1, 0.9, 0.8, 0.7, 0.6]) {
      scale = s;
      const per = Math.max(1, Math.floor((y1 - top) / (base * s * 1.45)));
      if (rows.length <= per) { cols = 1; fit = rows.length; break; }
      if (rows.length <= 2 * per) { cols = 2; fit = rows.length; break; }
      cols = 2; fit = 2 * per - 1;
    }
    const fs = base * scale, rh = fs * 1.45, per = Math.max(1, Math.floor((y1 - top) / rh)), gap = fs * 1.2, colW = (x1 - x0 - (cols - 1) * gap) / cols;
    const shown = fit < rows.length ? rows.slice(0, fit) : rows;
    const more = fit < rows.length ? rows.slice(fit).filter((r) => r.e).length : 0;
    const fitText = (text: string, w: number) => { if (c.measureText(text).width <= w) return text; let t = text; while (t.length > 1 && c.measureText(`${t}…`).width > w) t = t.slice(0, -1); return `${t}…`; };
    shown.forEach((r, i) => {
      const col = Math.floor(i / per), x = x0 + col * (colW + gap), y = top + (i % per) * rh + rh / 2;
      if (r.head) { c.font = `600 ${fs}px "Inter", system-ui, sans-serif`; c.textAlign = 'left'; c.fillStyle = ink; c.fillText(r.head.toUpperCase(), x, y); return; }
      c.font = `${fs}px "Inter", system-ui, sans-serif`;
      c.textAlign = 'right'; const refW = c.measureText(r.e!.ref).width; c.fillText(r.e!.ref, x + colW, y);
      c.textAlign = 'left'; c.fillText(fitText(r.e!.name, colW - refW - fs * 0.6), x, y);
    });
    if (more) { c.font = `italic ${fs}px "Inter", system-ui, sans-serif`; c.textAlign = 'left'; const i = shown.length; c.fillText(`and ${more.toLocaleString('en')} more: in the index file`, x0 + Math.floor(i / per) * (colW + gap), top + (i % per) * rh + rh / 2); }
    c.restore();
  }

  /** (D643) A sheet's locator in the map's top left corner: the wider map's picture, framed, this map's outline in red. */
  private drawLocator(c: CanvasRenderingContext2D, loc: Locator, L: number, T: number, Rr: number, B: number, m: number, ink: string, name: string): void {
    const pw = loc.picture.width, ph = loc.picture.height;
    if (!pw || !ph) return;
    const lw = Math.max(40, Math.min((Rr - L) * 0.26, ((B - T) * 0.34 * pw) / ph)), lh = (lw * ph) / pw, k = lw / pw;
    const x0 = L + m * 0.22, y0 = T + m * 0.22;
    c.save();
    c.fillStyle = '#ffffff'; c.fillRect(x0 - 2, y0 - 2, lw + 4, lh + 4);
    c.drawImage(loc.picture, x0, y0, lw, lh);
    c.beginPath(); c.rect(x0, y0, lw, lh); c.clip();
    let a = Infinity, b = Infinity, cx = -Infinity, cy = -Infinity;
    for (let i = 0; i + 1 < loc.ring.length; i += 2) { a = Math.min(a, loc.ring[i]); cx = Math.max(cx, loc.ring[i]); b = Math.min(b, loc.ring[i + 1]); cy = Math.max(cy, loc.ring[i + 1]); }
    c.strokeStyle = '#d7261e'; c.fillStyle = 'rgba(215,38,30,0.18)'; c.lineJoin = 'round';
    if (loc.ring.length >= 6 && Math.max(cx - a, cy - b) * k >= 7) {
      c.lineWidth = Math.max(1.5, lw * 0.008);
      c.beginPath();
      for (let i = 0; i + 1 < loc.ring.length; i += 2) { const px = x0 + loc.ring[i] * k, py = y0 + loc.ring[i + 1] * k; if (i) c.lineTo(px, py); else c.moveTo(px, py); }
      c.closePath(); c.fill(); c.stroke();
    } else if (loc.ring.length >= 2) {
      // (Too small to show as a frame: a dot in a ring.)
      const px = x0 + ((a + cx) / 2) * k, py = y0 + ((b + cy) / 2) * k, r = Math.max(4, lw * 0.03);
      c.lineWidth = Math.max(1.5, lw * 0.01);
      c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#d7261e'; c.beginPath(); c.arc(px, py, r * 0.35, 0, Math.PI * 2); c.fill();
    }
    if (name) {
      const fs = Math.max(8, Math.min(m * 0.17, lw * 0.07));
      c.font = `600 ${fs}px "Inter", system-ui, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'bottom';
      c.lineWidth = fs * 0.28; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.strokeText(name, x0 + fs * 0.4, y0 + lh - fs * 0.3);
      c.fillStyle = '#1d1d1d'; c.fillText(name, x0 + fs * 0.4, y0 + lh - fs * 0.3);
    }
    c.restore();
    c.strokeStyle = ink; c.lineWidth = Math.max(1, m * 0.02); c.strokeRect(x0 - 2, y0 - 2, lw + 4, lh + 4);
  }

  private drawSheet(c: CanvasRenderingContext2D, view: View, world: World, spaceId: string, f: FlatSettings, things: readonly Thing[], pal: FlatPalette, x: PlanXform): void {
    const sh = f.sheet, [gw, gs, ge, gn] = frameOf(f), long = Math.max(f.width, f.height);
    const m = long * SHEET_MARGIN * x.a; // the margin, px
    const [L, T, Rr, B] = frameEdges(f, x);
    c.save();
    // The margin of paper round the map (sheetBox), the neat line and the outer frame; the title above the map, the
    // scale bar and the legend below it, inside the frame (D386).
    c.fillStyle = sheetPaper(pal);
    // (D637) With the index on, the paper reaches further to the right, for its column.
    const E = indexWidth(f) * x.a;
    c.beginPath(); c.rect(L - m, T - m * SHEET_TOP, Rr - L + 2 * m + E, B - T + m * (SHEET_TOP + SHEET_BOTTOM)); c.rect(L, T, Rr - L, B - T); c.fill('evenodd');
    if (sh.frame) {
      c.strokeStyle = pal.frame; c.lineWidth = Math.max(1, m * 0.02); c.strokeRect(L, T, Rr - L, B - T);
      c.lineWidth = Math.max(1.5, m * 0.05); c.strokeRect(L - m * 0.5, T - m * 1.1, Rr - L + m + E, B - T + m * 2.1);
    }
    const ink = pal.paper === '#1f3b57' ? '#2b2620' : pal.ink;
    // A grid of letters and numbers along the edges.
    if (sh.grid || sh.index) {
      const step = roundLength(long / 8, f.unit).metres;
      c.strokeStyle = 'rgba(60,60,60,0.35)'; c.lineWidth = 0.8; c.fillStyle = ink;
      c.font = `${Math.max(8, m * 0.16)}px "Inter", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      let k = 0;
      for (let gx = gw; gx < ge - 1e-6; gx += step, k++) { const px = x.e + gx * x.a; if (k) { c.beginPath(); c.moveTo(px, T); c.lineTo(px, B); c.stroke(); } c.fillText(colLetter(k), px + (step * x.a) / 2, T - m * 0.25); }
      k = 0;
      for (let gy = gn; gy > gs + 1e-6; gy -= step, k++) { const py = x.f - gy * x.a; if (k) { c.beginPath(); c.moveTo(L, py); c.lineTo(Rr, py); c.stroke(); } c.fillText(String(k + 1), L - m * 0.25, py + (step * x.a) / 2); }
    }
    // The title above the map, and the line under it.
    const title = sh.title || (world.get('map_space', spaceId)?.name ?? '');
    if (title) {
      c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.font = `600 ${Math.max(10, m * 0.62)}px "Georgia", serif`;
      c.fillText(title, (L + Rr) / 2, T - m * 0.42);
      if (sh.subtitle) { c.font = `italic ${Math.max(8, m * 0.26)}px "Georgia", serif`; c.fillText(sh.subtitle, (L + Rr) / 2, T - m * 0.14); }
    }
    // The scale bar under the map, in the map's unit.
    if (sh.scale) {
      const len = roundLength(long / 5, f.unit), bw = len.metres * x.a, bx = L + m * 0.1, by = B + m * 0.35, bh = Math.max(3, m * 0.1);
      c.fillStyle = ink; c.strokeStyle = ink; c.lineWidth = 1;
      for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#fff' : ink; c.fillRect(bx + (bw * i) / 4, by, bw / 4, bh); }
      c.strokeRect(bx, by, bw, bh);
      c.fillStyle = ink; c.font = `${Math.max(8, m * 0.2)}px "Inter", system-ui, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText('0', bx - 2, by + bh + 2); c.textAlign = 'right'; c.fillText(len.text, bx + bw + 2, by + bh + 2);
    }
    // The north arrow, at the top right of the map.
    if (sh.north) {
      const s = Math.max(14, m * 0.7), nx = Rr - s * 0.8, ny = T + s * 1.1;
      c.save(); c.translate(nx, ny);
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(0, 0, s * 0.62, 0, Math.PI * 2); c.fill();
      c.fillStyle = ink; c.beginPath(); c.moveTo(0, -s * 0.5); c.lineTo(s * 0.22, s * 0.32); c.lineTo(0, s * 0.16); c.closePath(); c.fill();
      c.strokeStyle = ink; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -s * 0.5); c.lineTo(-s * 0.22, s * 0.32); c.lineTo(0, s * 0.16); c.closePath(); c.stroke();
      c.font = `600 ${Math.max(8, s * 0.32)}px "Inter", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText('N', 0, -s * 0.52);
      c.restore();
    }
    // (D643) The locator: the wider map small, at the top left of the map, with this map's outline on it.
    if (sh.locator) {
      const loc = locatorNow(world, spaceId);
      if (loc) this.drawLocator(c, loc, L, T, Rr, B, m, ink, linkOf(world, world.get('map_space', spaceId))?.on.name ?? '');
    }
    // (D637) The index: the streets and places with their squares, in a column at the right of the map.
    if (sh.index && E > 0) this.drawIndex(c, this.indexFor(world, spaceId, f, things), Rr + m * 0.8, T, Rr + m * 0.5 + E - m * 0.3, B, m, ink);
    // The legend, made from what the map shows, at the bottom right under the map.
    if (sh.legend) {
      const items = legendItems(things, f);
      const fs = Math.max(8, m * 0.2), row = fs * 1.5, colW = fs * 11;
      const perCol = Math.max(1, Math.floor((m * 0.8) / row)), cols = Math.ceil(items.length / perCol);
      let lx = Rr - cols * colW, ly = B + m * 0.12;
      c.font = `${fs}px "Inter", system-ui, sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'left';
      items.forEach((it, i) => {
        if (i && i % perCol === 0) { lx += colW; ly = B + m * 0.12; }
        const sy = ly + row / 2, sw = fs * 1.8;
        it.draw(c, lx, sy - fs * 0.45, sw, fs * 0.9, pal);
        c.fillStyle = ink; c.fillText(it.name, lx + sw + fs * 0.5, sy);
        ly += row;
      });
    }
    c.restore();
    void view;
  }
}

// ------------------------------------------------------------------------------------------------ helpers

const f2 = (pal: FlatPalette) => pal === PALETTES.film || pal.base === 'film';
/** The sheet's paper: the look's, but light on the plain look (whose map paper is the sea's blue). */
const sheetPaper = (pal: FlatPalette) => (pal.paper === '#1f3b57' ? '#f4f0e4' : pal.paper);

/** The close-up's own colours (D416): lane lines on a light and on a dark road. */
const CLOSE = { markDark: '#b3aea3', markLight: '#ffffff' };
/** Paving and its kerb in a look's colours: its paper, a little and somewhat more towards its ink (pale grey on a light
 *  map, dark grey on a dark one). */
const pavings = new Map<string, { pave: string; kerb: string }>();
function pavingOf(pal: FlatPalette): { pave: string; kerb: string } {
  const paper = sheetPaper(pal), key = paper + pal.ink;
  let p = pavings.get(key);
  if (!p) { p = { pave: mixHex(paper, pal.ink, 0.11), kerb: mixHex(paper, pal.ink, 0.38) }; pavings.set(key, p); }
  return p;
}
/** A wall's colour on the tilted map (D421): the building's, darker the less it faces the light. */
const wallColours = new Map<string, string>();
function wallColour(fill: string, lit: number): string {
  const q = Math.round(lit * 6), key = `${fill}|${q}`;
  let c = wallColours.get(key);
  if (!c) { c = mixHex(fill, '#000000', 0.5 - 0.27 * (q / 6)); if (wallColours.size > 4000) wallColours.clear(); wallColours.set(key, c); }
  return c;
}
const roofColours = new Map<string, string>();
function roofColour(fill: string): string {
  let c = roofColours.get(fill);
  if (!c) { c = mixHex(fill, '#ffffff', 0.22); if (roofColours.size > 2000) roofColours.clear(); roofColours.set(fill, c); }
  return c;
}
/** The colour of a step of height (D419): from the look's building colour through orange, to dark on light paper and to pale on dark. */
const highColours = new Map<string, string>();
export function heightColour(pal: FlatPalette, step: number): string {
  const key = `${pal.building}|${pal.paper}|${step}`;
  let c = highColours.get(key);
  if (!c) {
    const t = Math.min(1, step / HEIGHT_STEPS.length), [mid, end] = lightOf(pal.paper) ? ['#d9541e', '#3a1038'] : ['#e8843a', '#fff1b8'];
    c = t <= 0.5 ? mixHex(pal.building, mid, Math.min(1, 0.25 + 1.5 * t)) : mixHex(mid, end, (t - 0.5) * 2);
    highColours.set(key, c);
  }
  return c;
}
function mixHex(a: string, b: string, t: number): string {
  const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return a;
  const p = rgb(a), q = rgb(b);
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
/** Whether a colour is light (a lane line on it is then drawn darker). Colours that are not #rgb or #rrggbb count as light. */
function lightOf(colour: string): boolean {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(colour);
  if (!m) return true;
  const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1], n = parseInt(h, 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.8;
}
function ringPath(g: number[], x: PlanXform): Path2D {
  const p = new Path2D();
  if (g.length < 6) return p;
  p.moveTo(x.e + g[0] * x.a, x.f - g[1] * x.a);
  for (let i = 2; i < g.length; i += 2) p.lineTo(x.e + g[i] * x.a, x.f - g[i + 1] * x.a);
  p.closePath();
  return p;
}
function linePath(g: number[], x: PlanXform): Path2D {
  const p = new Path2D();
  if (g.length < 4) return p;
  p.moveTo(x.e + g[0] * x.a, x.f - g[1] * x.a);
  for (let i = 2; i < g.length; i += 2) p.lineTo(x.e + g[i] * x.a, x.f - g[i + 1] * x.a);
  return p;
}

/** The level-`level` contour (the coast), as polylines. */
function contourLinesAt(hs: Heights, level: number, stride: number): number[][] {
  const shifted = { ...hs, h: hs.h, min: Math.min(hs.min, level - 1), max: Math.max(hs.max, level + 1) } as Heights;
  // (contourLines starts at the first multiple of the interval above the lowest ground: an interval reaching from
  // below the lowest ground to the level gives that level alone.)
  const span = level - (Math.floor(shifted.min) - 1);
  return contourLines({ ...shifted, min: level - span, max: level } as Heights, span, stride).find((l) => Math.abs(l.level - level) < 1e-6)?.lines ?? [];
}

/** A symbol's size on screen, px: its size on the ground (metres), within limits that keep it readable. */
export function symbolPx(t: Thing, x: PlanXform): number {
  // (Readable at every zoom: at least 13 px, at most 44, whatever its size on the ground.)
  const m = Number(t.props.size ?? 30) * x.a;
  // (One drawn in plan, D418, a crown or a post, is as large as it is on the ground.)
  if (t.props.plan === 'crown' || t.props.plan === 'post') return m;
  return Math.max(13, Math.min(44, m));
}

// (Kept for each kind of path: a drawing written as SVG has paths of its own, D384.)
const symbolCache = new Map<unknown, Map<string, Path2D[]>>();
/** Draw a symbol: its shape (or the user's own picture) on a halo. */
export function drawSymbol(c: CanvasRenderingContext2D, id: string, px: number, py: number, size: number, colour: string, halo: string, rot = 0, file: string | null = null): void {
  c.save();
  c.translate(px, py);
  if (rot) c.rotate((rot * Math.PI) / 180);
  const own = file ? imageNow(file) : null;
  if (own) { c.drawImage(own, -size / 2, -size / 2, size, size); c.restore(); return; }
  let kept = symbolCache.get(Path2D);
  if (!kept) symbolCache.set(Path2D, (kept = new Map()));
  let paths = kept.get(id);
  if (!paths) kept.set(id, (paths = symbolPaths(id).map((d) => new Path2D(d))));
  const k = size / 15;
  c.scale(k, k);
  c.translate(-7.5, -7.5);
  c.lineJoin = 'round';
  c.strokeStyle = halo; c.lineWidth = 2.4;
  for (const p of paths) c.stroke(p);
  c.fillStyle = colour;
  for (const p of paths) c.fill(p);
  c.restore();
}

function drawText(c: CanvasRenderingContext2D, text: string, x: number, y: number, colour: string, halo: string, spacing: number, size: number, rot: number): void {
  c.save();
  c.translate(x, y);
  if (rot) c.rotate((rot * Math.PI) / 180);
  c.textAlign = spacing ? 'left' : 'center';
  c.strokeStyle = halo; c.lineWidth = Math.max(2, size * 0.18); c.fillStyle = colour;
  if (!spacing) { c.strokeText(text, 0, 0); c.fillText(text, 0, 0); c.restore(); return; }
  const w = c.measureText(text).width + spacing * (text.length - 1);
  let cx = -w / 2;
  for (const ch of text) { c.strokeText(ch, cx, 0); c.fillText(ch, cx, 0); cx += c.measureText(ch).width + spacing; }
  c.restore();
}

/** Points along a polyline in view pixels, with their running length. */
function screenLine(g: number[], x: PlanXform): { pts: number[]; len: number[] } {
  const pts: number[] = [], len: number[] = [0];
  for (let i = 0; i < g.length; i += 2) {
    const px = x.e + g[i] * x.a, py = x.f - g[i + 1] * x.a;
    if (pts.length) len.push(len[len.length - 1] + Math.hypot(px - pts[pts.length - 2], py - pts[pts.length - 1]));
    pts.push(px, py);
  }
  return { pts, len };
}
function pointAt(sl: { pts: number[]; len: number[] }, d: number): [number, number, number] {
  const { pts, len } = sl;
  let i = 1;
  while (i < len.length - 1 && len[i] < d) i++;
  const a = len[i - 1], b = len[i], t = b > a ? (d - a) / (b - a) : 0;
  const x0 = pts[(i - 1) * 2], y0 = pts[(i - 1) * 2 + 1], x1 = pts[i * 2], y1 = pts[i * 2 + 1];
  return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, Math.atan2(y1 - y0, x1 - x0)];
}
/** Letters set along a line, starting `from` px along it (turned so they read left to right). False when it does not fit. */
function setAlong(c: CanvasRenderingContext2D, text: string, sl: { pts: number[]; len: number[] }, from: number, colour: string, halo: string | null, size: number, spacing: number, offset: number, placed: Array<[number, number, number, number]>, dry = false): boolean {
  const widths = [...text].map((ch) => c.measureText(ch).width + spacing), total = widths.reduce((a, b) => a + b, 0);
  const L = sl.len[sl.len.length - 1];
  if (from + total > L) return false;
  // Reading left to right: if the line runs right to left there, set the letters from its far end.
  const [ax] = pointAt(sl, from), [bx] = pointAt(sl, from + total), flip = bx < ax;
  const boxes: Array<[number, number, number, number]> = [];
  const glyphs: Array<[string, number, number, number]> = [];
  let d = flip ? from + total : from;
  for (const [i, ch] of [...text].entries()) {
    const w = widths[i];
    const mid = flip ? d - w / 2 : d + w / 2;
    let [px, py, ang] = pointAt(sl, mid);
    if (flip) ang += Math.PI;
    // (Bends too sharp for letters: not set here.)
    if (i > 0 && Math.abs(Math.atan2(Math.sin(ang - glyphs[i - 1][3]), Math.cos(ang - glyphs[i - 1][3]))) > 0.6) return false;
    if (offset) { px += -Math.sin(ang) * offset; py += Math.cos(ang) * offset; }
    glyphs.push([ch, px, py, ang]);
    boxes.push([px - size * 0.6, py - size * 0.6, px + size * 0.6, py + size * 0.6]);
    d += flip ? -w : w;
  }
  if (boxes.some((b) => placed.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]))) return false;
  if (dry) return true;
  for (const [ch, px, py, ang] of glyphs) {
    c.save(); c.translate(px, py); c.rotate(ang); c.textAlign = 'center';
    if (halo) { c.strokeStyle = halo; c.lineWidth = Math.max(2, size * 0.2); c.strokeText(ch, 0, 0); }
    c.fillStyle = colour; c.fillText(ch, 0, 0);
    c.restore();
  }
  const all = boxes.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] as [number, number, number, number]);
  placed.push(all);
  return true;
}
function alongLine(c: CanvasRenderingContext2D, text: string, g: number[], x: PlanXform, size: number, colour: string, halo: string, spacing: number, placed: Array<[number, number, number, number]>): boolean {
  const sl = screenLine(g, x), L = sl.len[sl.len.length - 1];
  const total = [...text].reduce((a, ch) => a + c.measureText(ch).width + spacing, 0);
  for (const start of [(L - total) / 2, (L - total) * 0.25, (L - total) * 0.75]) if (start >= 0 && setAlong(c, text, sl, start, colour, halo, size, spacing, 0, placed)) return true;
  return false;
}
function repeatAlong(c: CanvasRenderingContext2D, text: string, g: number[], x: PlanXform, size: number, colour: string, halo: string | null, placed: Array<[number, number, number, number]>, every: number, offset = 0): void {
  const sl = screenLine(g, x), L = sl.len[sl.len.length - 1];
  const total = [...text].reduce((a, ch) => a + c.measureText(ch).width, 0);
  if (total > L) return;
  const gap = Math.max(every, total * 3);
  for (let d = Math.max(0, ((L - total) % gap) / 2); d + total <= L; d += gap) {
    const [px, py] = pointAt(sl, d);
    if (px < -200 || py < -200 || px > c.canvas.width + 200 || py > c.canvas.height + 200) continue;
    setAlong(c, text, sl, d, colour, halo, size, 0, offset, placed);
  }
}

/** Where a road crosses water: its points over the water, in runs (plan metres), each run a bridge. */
const bridgeCache = new WeakMap<Thing, { key: string; spans: number[][] }>();
export function bridgeSpans(t: Thing, water: ReturnType<typeof waterIndex>): number[][] {
  const kept = bridgeCache.get(t);
  if (kept && kept.key === water.key) return kept.spans;
  const g = smoothRoad(t), spans: number[][] = [];
  const step = Math.max(1, water.step);
  let cur: number[] | null = null, last: [number, number] | null = null;
  for (let i = 0; i + 2 < g.length; i += 2) {
    const ax = g[i], ay = g[i + 1], bx = g[i + 2], by = g[i + 3], d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d / step));
    for (let k = 0; k <= n; k++) {
      if (k === 0 && i > 0) continue;
      const px = ax + ((bx - ax) * k) / n, py = ay + ((by - ay) * k) / n;
      const wet = isWaterAt(water, px, py);
      if (wet) { if (!cur) { cur = last ? [last[0], last[1]] : []; spans.push(cur); } cur.push(px, py); }
      else if (cur) { cur.push(px, py); cur = null; }
      last = [px, py];
    }
  }
  const out = spans.filter((s) => s.length >= 4);
  bridgeCache.set(t, { key: water.key, spans: out });
  return out;
}
/** The parts of a road on dry ground, between its crossings of water (for a kind that tunnels under water, D395). */
const dryCache = new WeakMap<Thing, { key: string; runs: number[][] }>();
export function dryRuns(t: Thing, water: ReturnType<typeof waterIndex>): number[][] {
  const kept = dryCache.get(t);
  if (kept && kept.key === water.key) return kept.runs;
  const g = smoothRoad(t), runs: number[][] = [], step = Math.max(1, water.step);
  let cur: number[] | null = null, last: [number, number] | null = null;
  for (let i = 0; i + 2 < g.length; i += 2) {
    const ax = g[i], ay = g[i + 1], bx = g[i + 2], by = g[i + 3], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k <= n; k++) {
      if (k === 0 && i > 0) continue;
      const px = ax + ((bx - ax) * k) / n, py = ay + ((by - ay) * k) / n;
      // (Only the ends of a dry stretch and the road's own corners are kept: the line stays as it was drawn.)
      if (isWaterAt(water, px, py)) { if (cur && last) cur.push(last[0], last[1]); cur = null; last = null; }
      else if (!cur) { cur = [px, py]; runs.push(cur); last = null; }
      else if (k === n) { cur.push(px, py); last = null; }
      else last = [px, py];
    }
  }
  if (cur && last) cur.push(last[0], last[1]);
  const out = runs.filter((r) => r.length >= 4);
  dryCache.set(t, { key: water.key, runs: out });
  return out;
}

/** The legend's rows: one for each kind of thing the map shows. */
function legendItems(things: readonly Thing[], f: FlatSettings): Array<{ name: string; draw: (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pal: FlatPalette) => void }> {
  const out: Array<{ name: string; draw: (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pal: FlatPalette) => void }> = [];
  const roads = new Set<string>(), covers = new Set<string>(), syms = new Set<string>();
  let rivers = false, lakes = false, buildings = false, landmarks = false;
  for (const t of things) {
    if (t.kind === 'road') roads.add(roadClass(t.props.cls).id);
    else if (t.kind === 'area') covers.add(coverOf(t.props.cover).id);
    else if (t.kind === 'symbol') syms.add(String(t.props.sym ?? 'marker'));
    else if (t.kind === 'river') rivers = true;
    else if (t.kind === 'lake') lakes = true;
    else if (t.kind === 'building') { if (buildingClass(t.props.cls).landmark) landmarks = true; else buildings = true; }
  }
  // (The app's kinds in their old order, then the user's own.)
  const lines = [...kindsInUse().by.road.values()].filter((e) => !e.into);
  for (const k of [...lines.filter((e) => e.starter).reverse(), ...lines.filter((e) => !e.starter)].map((e) => e.kind)) if (roads.has(k.id)) out.push({ name: k.name, draw: (c, x, y, w, h, pal) => { c.save(); c.lineCap = 'butt'; c.strokeStyle = k.casing ?? pal.roadCasing; c.lineWidth = h * 0.8; c.beginPath(); c.moveTo(x, y + h / 2); c.lineTo(x + w, y + h / 2); c.stroke(); if (k.style === 'road') { c.strokeStyle = k.fill; c.lineWidth = h * 0.5; c.stroke(); } if (k.style === 'dash') { c.strokeStyle = pal.paper; c.lineWidth = h * 0.85; c.setLineDash([2, 3]); c.stroke(); } c.restore(); } });
  if (buildings) out.push({ name: 'Buildings', draw: (c, x, y, w, h, pal) => { c.fillStyle = pal.building; c.fillRect(x + w * 0.2, y, w * 0.6, h); } });
  if (landmarks) out.push({ name: 'Landmarks', draw: (c, x, y, w, h, pal) => { c.fillStyle = pal.landmark; c.fillRect(x + w * 0.2, y, w * 0.6, h); } });
  for (const k of kindsInUse().all('area')) if (covers.has(k.id)) out.push({ name: k.name, draw: (c, x, y, w, h) => { c.fillStyle = k.fill; c.fillRect(x, y, w, h); c.strokeStyle = k.mark; c.lineWidth = 0.6; c.strokeRect(x, y, w, h); if (k.pattern === 'trees') { c.fillStyle = k.tree ?? '#a6c98c'; for (const dx of [0.25, 0.6]) { c.beginPath(); c.arc(x + w * dx, y + h / 2, h * 0.28, 0, Math.PI * 2); c.fill(); } } const img = k.pattern === 'picture' && k.tile ? imageNow(k.tile) : null; if (img) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const s = Math.max(w, h); c.drawImage(img, x, y, s, s * (img.naturalHeight / Math.max(1, img.naturalWidth))); c.restore(); c.strokeRect(x, y, w, h); } } });
  if (rivers) out.push({ name: 'River', draw: (c, x, y, w, h, pal) => { c.strokeStyle = pal.bank; c.lineWidth = h * 0.35; c.beginPath(); c.moveTo(x, y + h * 0.7); c.quadraticCurveTo(x + w / 2, y, x + w, y + h * 0.5); c.stroke(); } });
  if (lakes) out.push({ name: 'Lake', draw: (c, x, y, w, h, pal) => { c.fillStyle = pal.water; c.strokeStyle = pal.bank; c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); c.fill(); c.stroke(); } });
  if (f.ground?.contours) out.push({ name: `Contours${f.ground.interval ? ` every ${Math.round(f.ground.interval / fieldUnit(f.unit).metres * 100) / 100} ${fieldUnit(f.unit).short}` : ''}`, draw: (c, x, y, w, h, pal) => { c.strokeStyle = pal.contour; c.lineWidth = 0.8; for (const k of [0.25, 0.6, 0.95]) { c.beginPath(); c.moveTo(x, y + h * k); c.quadraticCurveTo(x + w / 2, y + h * (k - 0.3), x + w, y + h * k); c.stroke(); } } });
  for (const s of syms) out.push({ name: symbolName(s), draw: (c, x, y, w, h, pal) => drawSymbol(c, s, x + w / 2, y + h / 2, h * 1.2, pal.ink, pal.halo) });
  return out.slice(0, 24);
}
import { symbolName } from './flat-symbols.ts';
import { kindsInUse, useKinds, levelOf, heightOf, overWater, meetsOf, type NameKind } from '../domain/flat-kinds.ts';
void ringArea; void pointInRing;
/** The colour of a name of a kind: the look's ink, water or land colour, or the kind's own. */
const nameColour = (k: NameKind, pal: FlatPalette, along = false): string => (k.colour === 'water' ? pal.bank : k.colour === 'land' ? (along ? pal.ink : '#4d6b3a') : k.colour.startsWith('#') ? k.colour : pal.ink);
