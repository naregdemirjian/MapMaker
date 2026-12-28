// Look 6 of the galaxies, close in (D3014; docs/research/galaxy-look/PLAN.md, section 2, "close in"): where the whole
// galaxy's cells would only be shown larger, its gas is laid anew in finer ones, piece by piece, by the same laws and the
// same lots. The pieces lie on a grid fixed to the galaxy, each level's cells half as wide as the one's before: so one made
// for one view serves the next, two side by side are one, and a large picture can be drawn part by part. The gas is in two
// sheets there: the cold threads (the pieces' own), and the diffuse gas, which the flows leave smooth: one picture of the
// whole galaxy serves every nearness. A fixed number of pieces is kept on the card; the longest unused gives way.
// Whole views are drawn from pieces too: those of the first level, all over the galaxy, in cells twice as wide (as wide as
// the whole galaxy's own, but the gas in them is dust, not dabs). They stay, and lie under the finer ones close in.
import type { Card6, MakeJob, Pic } from './galaxy6-card.ts';
import { flowsOf, type Flows } from './galaxy6-flow.ts';
import { BLOCK, FULL_VS, PARCEL_FS, PIECE_VS, PROBE_FS, SPOT_FS, SPOT_VS } from './galaxy6-glsl.ts';
import { blurJobs, CALM, carryValues, laidValues, spotValues, SUB, tablePic, toldValues, type Ground6 } from './galaxy6-make.ts';
import type { Made6, Maps6 } from './galaxy6-making.ts';
import { small6 } from './galaxy6-light.ts';
import { CUT_FS, HALF_FS, NEAR_FS, STANDS_FS } from './galaxy6-near-glsl.ts';
import { middleOf, type Eye6, type V3 } from './galaxy6-photo.ts';
import { EXT, type Make6 } from './galaxy6-settings.ts';
import { keptIn, paintedJobs, paintsOf } from './galaxy6-touches-make.ts';
import { askWisps } from './galaxy6-view-work.ts';
import { wispJobs, wispAt } from './galaxy6-wisps.ts';

/** Cells a side of a piece; the cells beyond its edge it holds as well, for reading between cells; how far beyond those its gas is worked out, for the blurs. */
export const PIECE = 1024, EDGE = 2;
const MARGIN = 64, SIDE = PIECE + 2 * EDGE, WORK = SIDE + 2 * MARGIN;
/** (D3030) Cells a side of the picture in which the gas of all the whole view's pieces is laid at once; no longer worth it for fewer pieces than so many. */
const ALL_CELLS = 6 * PIECE + 2 * (EDGE + MARGIN), ALL_LEAST = 24;
/** The most finer pieces a view is taken with. */
const MOST_PIECES = 32;
/** The finest cells: the whole galaxy's (13 parsecs) halved so often: 0.41 parsec. */
export const MOST_LEVEL = 5;
/** The finest level for a galaxy of this size (`unit`: thousands of parsecs a unit): its cells are no finer in space than those (D3022). The smallest have none: the whole galaxy's own cells are as fine already, and finer ones only wrinkle its smooth gas. */
export const levelsOf = (unit: number): number => Math.min(Math.max(Math.round(Math.log2((1000 * unit * cellAt(0)) / 0.41)), 0), MOST_LEVEL);
/** Units a cell of a level's, and a side of its pieces. */
export const cellAt = (level: number): number => (2 * EXT) / 3072 / 2 ** level;
export const sideAt = (level: number): number => PIECE * cellAt(level);
/** The pieces that whole views are drawn from, the first level's: six rows of six but for the corners, where no gas is; the middle first. Which picture holds each. */
const ROWS = 6; export const layerOf = (x: number, y: number): number => ROWS * y + x - (y > 0 ? 2 : 1) - (y > 4 && x > 0 ? 1 : 0);
export const WIDE_PIECES: ReadonlyArray<readonly [number, number]> = Array.from({ length: ROWS * ROWS }, (_, i) => [i % ROWS, Math.floor(i / ROWS)] as const).filter(([x, y]) => (x % 5) || (y % 5)).sort((a, b) => Math.hypot(a[0] - 2.5, a[1] - 2.5) - Math.hypot(b[0] - 2.5, b[1] - 2.5));
/** Pages to a side of the table that tells which piece is where; how many such tables are kept, for the sets of pieces views were given last (more than are asked about while one picture is made). */
export const PAGES = 32, SETS = 12;
/**
 * The clouds of the pieces (the study's F9): a cloud is `deep` units deep for a Sun a square parsec about it (within
 * `about`), between `least` (and 1.3 cells) and `most`. The whole galaxy's cells hold several clouds at unequal heights and
 * are twice as deep; from cells of `tall`'s first width (units) down nothing is added.
 */
const CLOUDS = { deep: 0.00012, about: 0.006, least: 0.0015, most: 0.012, tall: [0.004, 0.012] as const };
/** How much of that is added for cells so wide (units): all of it, some, nothing. */
export const roughly = (cell: number): number => Math.min(Math.max((cell - CLOUDS.tall[0]) / (CLOUDS.tall[1] - CLOUDS.tall[0]), 0), 1);
/** How much finer cells sharpen the gas, level by level, against the whole galaxy's: the mean of its contrast raised to the power it is evened by; its density where it glows (measured on the Milky Way, where dust and glow come out as the whole galaxy's within a fiftieth and a tenth; on two others the dust within a twelfth, once a sixth: docs/research/galaxy-look/b3/README.md). */
export const TIGHTER = [1, 0.975, 0.94, 0.915, 0.92, 0.93], DENSER = [1, 3.2, 6, 8, 8, 8];
/**
 * How the clusters' light makes the gas glow close in (galaxy6-near-glsl.ts, D3017): how fast it is used up by gas as dense
 * as the median newborn cluster's (a unit of way), looked for so far (units; and no farther than the gas beyond a piece's
 * edge is worked out); how much of the glow sinks in dense gas; how much of the gas swept out of a hole stands about it;
 * what part of the gas glows as an even veil, how deep that lies (units). `shown`: how much of it all is as much as the
 * whole galaxy's own cells glow (measured on the Milky Way, level by level: within a fiftieth).
 */
const LIT = { used: 4, far: 0.16, sinks: 0.7, swept: 1.2, veil: 0.4, deep: 0.0144, shown: 0.86 };
/** Lights of young clusters wider than this (units) are laid in the coarser of two pictures: no spot of light is larger than a card can draw. How far a light is looked up beside its place. */
const WIDE_LIGHT = 0.03, LEAK = 0.12;

/** A piece in the store: its level, its place in that level's rows, which of the pictures holds it, when it was last asked for. */
export interface Piece6 { level: number; x: number; y: number; layer: number; used: number }
/** The pieces as a photograph takes them (galaxy6-photo.ts). `fine`: how much more (or less) dust and glow there is than the broad part, a picture for each; `stands`: how high it stands and how deep it is; `wide`: that broad part, which lies deeper (Made6's `close.deep`); `wisps`: how it is shared out over the heights, laid how (galaxy6-wisps.ts); `pages`: which piece is in charge where, from `corner` on, a page `side` units; the pieces in charge; the finest cells of them; another name for another set. `under`: the whole view's pieces, where none of these is in charge. */
export interface Close6 { fine: Pic; /** The same in cells twice as wide. */ half: Pic; stands: Pic; wide: Pic; wisps: Pic; wispsAt: readonly [number, number, number, number]; pages: Pic; under: { half: Pic; stands: Pic } | null; corner: readonly [number, number]; side: number; pieces: readonly Piece6[]; cell: number; of: string }

/** (D3030) The pieces of whole views as they are kept: their pictures, and which piece is which. */
export interface Wide6 { half: Pic; quarter: Pic; stands: Pic; pieces: Piece6[] }

/** The programs of the pieces, to be begun before they are asked for. */
export const nearPrograms = (): Array<readonly [string, string]> => [[PIECE_VS, PARCEL_FS], ...[PROBE_FS, CUT_FS, NEAR_FS, STANDS_FS, HALF_FS].map((fs) => [FULL_VS, fs] as const)];

const nameOf = (level: number, x: number, y: number): string => `${level}/${x}/${y}`;
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** What a view asks for: pieces of one level, the nearest to its middle first. */
export interface Wanted6 { level: number; list: Array<[number, number]> }
/** A cell of the pieces is this part of a pixel at most, if there is room for all of them; the pieces that come first are so many levels coarser. */
const FINE_ENOUGH = 0.7, STEP = 2;

/** The pieces of a level that a view shows, the nearest to its middle first; no further than `most` (then one too many tells that there are more). */
export function shownPieces(e: Eye6, level: number, warp: readonly [number, number, number, number], most: number): Array<[number, number]> {
  // (places in the picture are told from where its lens points: a part of a larger one lies beside that)
  const side = sideAt(level), rows = Math.round((2 * EXT) / side), high = 0.5, [mx0, my0] = middleOf(e), cx = e.width / 2 - mx0, cy = e.height / 2 - my0, deep = (p: V3): number => e.distance + dot(p.map((v, i) => v - e.target[i]) as unknown as V3, e.forward), at = (p: V3): [number, number] => { const q = p.map((v, i) => v - e.target[i]) as unknown as V3, s = e.focal / deep(p); return [s * dot(q, e.right), s * dot(q, e.up)]; };
  // (where the picture's corners meet the galaxy's plane, and how far that goes with the height)
  let flat = Math.abs(e.forward[2]) < 1e-3; const f = e.forward, corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
    const d = f.map((v, i) => v * e.focal + (cx + 0.5 * a * e.width) * e.right[i] + (cy + 0.5 * b * e.height) * e.up[i]), o = e.target.map((v, i) => v - f[i] * e.distance); return [-1, 1].map((z) => { const t = (z * high - o[2]) / d[2]; flat ||= !(t > 0); return [o[0] + t * d[0], o[1] + t * d[1]]; });
  }).flat(), range = (i: 0 | 1): [number, number] => (flat ? [0, rows - 1] : [Math.max(Math.floor((Math.min(...corners.map((c) => c[i])) + EXT) / side), 0), Math.min(Math.floor((Math.max(...corners.map((c) => c[i])) + EXT) / side), rows - 1)]);
  const [x0, x1] = range(0), [y0, y1] = range(1), found: Array<[number, number, number]> = []; if ((x1 - x0 + 1) * (y1 - y0 + 1) > 40 * most + 400) return new Array(most + 1).fill([0, 0]);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const X = -EXT + x * side, Y = -EXT + y * side, near = Math.hypot(Math.max(X, -X - side, 0), Math.max(Y, -Y - side, 0)); if (near > 18.8) continue;          // (no gas out there but a breath: the four corners of the coarsest level)
    const mx = X + side / 2, my = Y + side / 2, r = Math.hypot(mx, my), k = Math.min(Math.max((r - warp[1]) / warp[2], 0), 1) ** 2 * (3 - 2 * Math.min(Math.max((r - warp[1]) / warp[2], 0), 1)), up = warp[0] * k * k * Math.sin(Math.atan2(my, mx) - warp[3]), h = 0.09 + 0.07 * Math.min(Math.max((r - 8) / 8, 0), 1);
    const ends = [0, 1, 2, 3, 4, 5, 6, 7].map((n): V3 => [X + (n & 1) * side, Y + ((n >> 1) & 1) * side, up + (n & 4 ? h : -h)]), before = ends.filter((p) => deep(p) > 0.02 * e.distance).length;
    // (beside or behind an eye close over the galaxy)
    if (!before) continue; if (before < 8) { found.push([x, y, 1e6]); continue; }
    const box = ends.map(at), across = [box[1], box[2], box[4]].map((p) => [box[0][1] - p[1], p[0] - box[0][0]]);
    if ([[1, 0], [0, 1], ...across].some(([a, b]) => { const v = box.map((p) => (p[0] - cx) * a + (p[1] - cy) * b), w = 0.5 * (Math.abs(a) * e.width + Math.abs(b) * e.height) + 2 * Math.hypot(a, b); return Math.min(...v) > w || Math.max(...v) < -w; })) continue;
    const m = at([mx, my, up]); found.push([x, y, Math.hypot(m[0] - cx, m[1] - cy)]);
  }
  return found.sort((a, b) => a[2] - b[2]).map(([x, y]) => [x, y]);
}

export class Near6 {
  /** How many pieces are kept. */
  readonly room: number;
  private card: Card6; private s: Make6; private m: Made6; private maps: () => Pick<Maps6, 'plan' | 'sheet' | 'bends'>;
  private store: { fine: Pic; half: Pic; quarter: Pic; stands: Pic } | null = null;
  /** The pieces of whole views (WIDE_PIECES), and those there are; null: none yet. Whether whole views have them at all. */
  private wide: (Wide6 & { pages: Pic }) | null = null; private wides: boolean; private finest: number;
  /** What pieces are made of, while there are some to be made: the foundation, one level's flows, the pictures worked in. */
  private ground: (Ground6 & { calm: Pic; calmed: boolean }) | null = null; private flows: { level: number; f: Flows; table: Pic } | null = null; private shop: { cold: Pic; one: Pic; two: Pic; fine: Pic | null; /** (D3030) The gas of all the whole view's pieces, once it is laid. */ all: Pic | null } | null = null;
  /** (D3030) The card has no room for that: each piece lays its own. */
  private apiece = false;
  /** The wisps the broad part of the dust is made of; made before the first piece. */
  private wisps: Pic | null = null; private wispsAt: readonly [number, number, number, number]; private paints: ReturnType<typeof paintsOf>;
  private pieces = new Map<string, Piece6>(); private spare: number[]; private now = 0; private young: Map<number, number[]> | null = null;
  /** The piece being made, and what is still to do. */
  private making: { piece: Piece6; wide: boolean; list: MakeJob[]; at: { n: number }; pics: Set<Pic> } | null = null;
  /**
   * The sets of finer pieces that views were given last, the longest unused first, each with a table for itself that tells which piece is in charge where (D3034): a picture in the making reads its own until its last
   * part, whatever other view is asked about meanwhile. There was one table for all of them: on a graphics card another view was asked about between the parts of a finished picture, and its later parts had the threads of other places.
   */
  private sets = new Map<string, Close6>(); private named = 0; private asked: { key: string; is: Wanted6 | null } = { key: '', is: null };
  /** (D3030) What is kept on this computer of the whole view's pieces: all of them, once they are there; null: not yet. */
  get kept(): Wide6 | null { const w = this.widely ? this.wide! : null; return w && { half: w.half, quarter: w.quarter, stands: w.stands, pieces: w.pieces }; }
  /** Such pieces laid in, in place of their making. */
  take(w: Wide6): MakeJob[] { return [...this.wispy(), this.card.once(() => { this.wide = { ...w, pages: this.widePages() }; })]; }
  private wispy(): MakeJob[] { return this.wisps ? [] : wispJobs(this.card, askWisps, (p) => { this.card.free(this.wisps); this.wisps = p; }); }
  /** Which of the whole view's pieces is in charge where. */
  private widePages(): Pic { const data = new Uint32Array(2 * PAGES * PAGES); for (const [x, y] of WIDE_PIECES) data[2 * (y * PAGES + x)] = layerOf(x, y) + 1; return this.card.pic(PAGES, PAGES, this.card.gl.RG32UI, false, data); }
  /** The most pieces a view may ask for (as many as are kept, or as soon as they are to be there); how wide a cell may be (pixels), if there is room. */
  most: number; enough = FINE_ENOUGH;
  /**
   * A large picture is drawn in parts: all of them have pieces of this one level (0: none) and no others, whatever else
   * there is, so that it comes out the same each time and its parts meet. Null: each view has what it asks for itself.
   */
  only: number | null = null;
  /** The card has no room for the finer ones: the whole view's are all there are. */
  private refused = false;
  constructor(card: Card6, s: Make6, m: Made6, maps: () => Pick<Maps6, 'plan' | 'sheet' | 'bends'>, room: number, wides: boolean) { this.card = card; this.s = s; this.m = m; this.maps = maps; this.finest = levelsOf(s.unit); this.wides = wides && this.finest > 0; this.wispsAt = wispAt(s.lot); this.paints = paintsOf(s); this.room = this.most = Math.min(room, MOST_PIECES); this.spare = Array.from({ length: this.room }, (_, i) => i); }

  /** The pieces a view asks for: so fine that a cell is no larger than `enough` of a pixel, if there are no more of them than `most`; else as fine as that allows. Null: those of whole views do (or the whole galaxy's cells). */
  wanted(e: Eye6): Wanted6 | null {
    if (this.refused) return null;
    const key = [e.width, e.height, ...middleOf(e), e.focal, e.distance, ...e.target, ...e.forward, this.only, this.most].join(); if (this.asked.key === key) return this.asked.is;
    let is: Wanted6 | null = null;
    if (this.only !== null) { const list = this.only ? shownPieces(e, this.only, this.m.warp, this.room) : []; if (list.length && list.length <= this.room) is = { level: this.only, list }; }
    else if (!e.chart) for (let level = this.levelOf(e); level > 0 && !is; level--) { const list = shownPieces(e, level, this.m.warp, this.most); if (list.length && list.length <= this.most) is = { level, list }; else if (!list.length) break; }
    this.asked = { key, is }; return is;
  }
  /** The level whose cells are fine enough for a view (0: the whole galaxy's own). */
  private levelOf(e: Eye6): number { return e.chart ? 0 : Math.max(Math.min(Math.ceil(Math.log2(cellAt(0) / (this.enough * (e.distance / e.focal)))), this.finest), 0); }
  /** Which of these ways to cut a large picture into parts serves it best (`ways`: the parts of each, the best way first), and the level of the pieces for all of them: as fine as its pixels ask for (or no finer than `most`), if those of every part find room together. */
  cut(e: Eye6, ways: ReadonlyArray<readonly Eye6[]>, most = MOST_LEVEL): { at: number; level: number } {
    for (let level = Math.min(this.levelOf(e), most); level > 0; level--) for (let at = 0; at < ways.length; at++) if (ways[at].every((p) => shownPieces(p, level, this.m.warp, this.room).length <= this.room)) return { at, level };
    return { at: 0, level: 0 };
  }
  /** How far the pieces for a view are: 2 all it asks for are there, 1 coarser ones stand in for some, 0 there are places without any. */
  stage(e: Eye6): 0 | 1 | 2 {
    const w = this.wanted(e); if (!w) return this.wides && !this.widely ? 0 : 2; if (w.list.every(([x, y]) => this.pieces.has(nameOf(w.level, x, y)))) return 2;
    return w.list.every(([x, y]) => this.standIn(w.level, x, y)) ? 1 : 0;
  }
  /** Whether all the pieces of whole views are there. */
  get widely(): boolean { return this.wide?.pieces.length === WIDE_PIECES.length; }
  /** How many pieces are still to be made for a view. */
  lacks(e: Eye6): number { const w = this.wanted(e); return w ? w.list.filter(([x, y]) => !this.pieces.has(nameOf(w.level, x, y))).length : this.wides ? WIDE_PIECES.length - (this.wide?.pieces.length ?? 0) : 0; }
  /** The piece in charge of a place until its own is there: up to STEP levels coarser. */
  private standIn(level: number, x: number, y: number): Piece6 | undefined { for (let up = 0; up <= STEP && up < level; up++) { const p = this.pieces.get(nameOf(level - up, x >> up, y >> up)); if (p) return p; } return undefined; }

  /** The work on the next piece a view asks for (it goes on where it was left); null: all of them are there. First come a few coarser ones that cover the view, then its own. */
  next(e: Eye6): { list: MakeJob[]; at: { n: number } } | null {
    if (this.none) { this.none = false; throw new Error('The graphics card has no room for them'); }
    const w = this.wanted(e); this.now++; if (!w) return this.nextWide();
    const own = w.list.map(([x, y]) => nameOf(w.level, x, y)), names = new Set(own), lack = w.list.filter(([x, y]) => !this.pieces.has(nameOf(w.level, x, y)));
    for (const [x, y] of w.list) { const p = this.standIn(w.level, x, y); if (p) p.used = this.now; }
    let level = w.level, next: [number, number] | undefined = lack[0];
    if (this.only === null && w.level > STEP) { const bare = lack.find(([x, y]) => !this.standIn(w.level, x, y)); if (bare) { level -= STEP; next = [bare[0] >> STEP, bare[1] >> STEP]; names.add(nameOf(level, ...next)); } }
    const m = this.making; if (m && !m.wide && names.has(nameOf(m.piece.level, m.piece.x, m.piece.y)) && m.piece.level === level) return m;
    this.drop(); if (!next) { if (this.only === null) this.shut(); return null; }
    if (!this.spare.length) { const old = [...this.pieces].filter(([n]) => !names.has(n)).sort((a, b) => a[1].used - b[1].used)[0]; if (!old) return null; this.pieces.delete(old[0]); this.spare.push(old[1].layer); }
    const piece: Piece6 = { level, x: next[0], y: next[1], layer: this.spare.pop()!, used: this.now }, pics = new Set<Pic>();
    const making = { piece, pics, wide: false, list: this.jobs(piece, pics, this.only === null && lack.length === 1 && level === w.level), at: { n: 0 } }; this.making = making; return making;
  }
  /** The work on the next of the whole view's. */
  private nextWide(): { list: MakeJob[]; at: { n: number } } | null {
    if (this.making?.wide) return this.making; this.drop();
    const had = this.wide?.pieces ?? [], next = this.wides ? WIDE_PIECES[had.length] : undefined; if (!next) { if (this.only === null) this.shut(); return null; }
    const piece: Piece6 = { level: 1, x: next[0], y: next[1], layer: layerOf(...next), used: 0 }, pics = new Set<Pic>(), { gl } = this.card, once = !this.apiece && !this.shop?.all && WIDE_PIECES.length - had.length >= ALL_LEAST && (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) >= ALL_CELLS;
    const making = { piece, pics, wide: true, list: once ? this.allJobs(pics) : this.jobs(piece, pics, had.length === WIDE_PIECES.length - 1, true), at: { n: 0 } }; this.making = making; return making;
  }
  /**
   * (D3030) The gas of all the whole view's pieces laid at once, each piece cut out of it then. Each for itself laid what
   * lies about it too, and what is carried in from afar: half as much again. (The parcels are added up in the same order.)
   */
  private allJobs(pics: Set<Pic>): MakeJob[] {
    const { card } = this, d = cellAt(1), corner = -EXT - (EDGE + MARGIN) * d; this.readied(1); const shop = this.shop!; let list: MakeJob[] = [], all: Pic | null = null;
    return (list = [
      ...card.room(() => { all = card.pic(ALL_CELLS, ALL_CELLS, card.gl.R16F, false); pics.add(all); }, (room) => { if (!room) { this.apiece = true; this.drop(); list.length = 0; } }),
      ...this.gasJobs([corner, corner], ALL_CELLS, d, () => all!, pics),
      card.once(() => { pics.delete(all!); shop.all = all; card.free(...pics); this.making = null; }),
    ]);
  }
  /** Lets go of a piece half made. */
  private drop(): void { const m = this.making; if (!m) return; if (!m.wide) this.spare.push(m.piece.layer); this.card.free(...m.pics); this.making = null; }
  /** Lets go of a piece half made and of what they are made with: something else is made first, and needs the room. */
  pause(): void { this.drop(); this.shut(); }
  /** Lets go of what pieces are made with. */
  private shut(): void { const g = this.ground, w = this.shop; this.card.free(g?.plan, g?.sheet, g?.bends, g?.calm, this.flows?.table, w?.cold, w?.one, w?.two, w?.fine, w?.all); this.ground = this.flows = this.shop = null; }
  /** Lets go of all of it. */
  free(): void { this.rest(); const w = this.wide; this.card.free(w?.half, w?.quarter, w?.stands, w?.pages, this.wisps); this.wide = this.wisps = null; }
  /** Lets go of the finer ones (the card has no room for them, `refused`: for good): the whole view's stay. */
  rest(refused = false): void { if (refused) this.refused = true; this.drop(); this.shut(); const s = this.store; this.card.free(s?.fine, s?.half, s?.quarter, s?.stands, ...[...this.sets.values()].map((c) => c.pages)); this.store = null; this.sets.clear(); this.pieces.clear(); this.spare = Array.from({ length: this.room }, (_, i) => i); }

  /**
   * The pieces there are for a view, each place in the charge of the finest one: those the view asks for, until they are
   * there finer ones from a nearer view and coarser ones; else those of whole views; null where there are none. `apart`:
   * how far its rays stand from one another (units): the cells are taken so wide that they can follow.
   */
  close(e: Eye6, apart: number): Close6 | null {
    const all = this.widely ? this.wide : null, w = this.pieces.size ? this.wanted(e) : null, d1 = cellAt(1);
    const whole: Close6 | null = all && { fine: 4 * d1 <= 0.95 * apart ? all.quarter : all.half, half: all.quarter, stands: all.stands, wide: this.m.close!.deep, wisps: this.wisps!, wispsAt: this.wispsAt, pages: all.pages, under: null, corner: [-EXT, -EXT], side: sideAt(1), pieces: all.pieces, cell: d1, of: 'wide' };
    if (!w) return whole;
    // (the table's pages are as fine as the finest piece it tells of)
    const reach = (i: 0 | 1): number => Math.max(...w.list.map((p) => p[i])) - Math.min(...w.list.map((p) => p[i])) + 1, wide = Math.max(reach(0), reach(1)); let finer = 0;
    if (this.stage(e) < 2) for (const p of this.pieces.values()) { const up = p.level - w.level; if (up > finer && wide << up <= PAGES && w.list.some(([x, y]) => p.x >> up === x && p.y >> up === y)) finer = up; }
    const level = w.level + finer, side = sideAt(level), first = [0, 1].map((i) => Math.floor(((Math.min(...w.list.map((p) => p[i])) + Math.max(...w.list.map((p) => p[i])) + 1) / 2) * 2 ** finer) - PAGES / 2), data = new Uint32Array(2 * PAGES * PAGES), on = new Set<Piece6>(), seen = new Set(w.list.map(([x, y]) => nameOf(0, x, y)));
    for (let j = 0; j < PAGES; j++) for (let i = 0; i < PAGES; i++) for (let up = 0; up < level; up++) {
      const x = first[0] + i, y = first[1] + j, p = this.pieces.get(nameOf(level - up, x >> up, y >> up)); if (!p) continue;
      const c = 2 * (j * PAGES + i), m = (1 << up) - 1, told = seen.has(nameOf(0, x >> finer, y >> finer)); if (this.only !== null && !told) break; data[c] = p.layer + 1; data[c + 1] = up | ((x & m) << 4) | ((y & m) << 10); if (told) on.add(p); break;
    }
    if (!on.size) return whole;
    const s = this.store!, key = `${level}:${first}:${data.join()}:${[...on].map((p) => p.layer)}`;
    let set = this.sets.get(key); if (set) this.sets.delete(key);
    else {
      const [old] = this.sets.size < SETS ? [] : this.sets.entries().next().value!, pages = old === undefined ? this.card.pic(PAGES, PAGES, this.card.gl.RG32UI, false) : this.sets.get(old)!.pages; if (old !== undefined) this.sets.delete(old); this.card.fill(pages, data);
      set = { fine: s.fine, half: s.half, stands: s.stands, wide: this.m.close!.deep, wisps: this.wisps!, wispsAt: this.wispsAt, pages, under: null, corner: [-EXT + first[0] * side, -EXT + first[1] * side], side, pieces: [...on], cell: cellAt(Math.max(...[...on].map((p) => p.level))), of: String(++this.named) };
    }
    this.sets.set(key, set);
    // (the parts of a large picture have the pieces of their own level and no others)
    const d = set.cell; return { ...set, under: this.only === null ? all : null, fine: 4 * d <= 0.95 * apart ? s.quarter : 2 * d <= 0.95 * apart ? s.half : s.fine };
  }

  /** The young clusters whose light or holes may reach a square (units), as the card takes them. */
  private about(x0: number, y0: number, side: number): { list: Pic; keys: Pic; wide: number; n: number } {
    const b = this.m.births, far = 0.7, row = 64, k = row / (2 * EXT), at = (v: number): number => Math.min(Math.max(Math.floor((v + EXT) * k), 0), row - 1), take: number[] = [];
    if (!this.young) { this.young = new Map(); for (let i = 0; i < b.young; i++) { const c = at(b.list[4 * i + 1]) * row + at(b.list[4 * i]); const l = this.young.get(c); if (l) l.push(i); else this.young.set(c, [i]); } }
    for (let j = at(y0 - far); j <= at(y0 + side + far); j++) for (let i = at(x0 - far); i <= at(x0 + side + far); i++) for (const n of this.young.get(j * row + i) ?? []) { const x = b.list[4 * n], y = b.list[4 * n + 1]; if (x > x0 - far && y > y0 - far && x < x0 + side + far && y < y0 + side + far) take.push(n); }
    const wide = 256, high = Math.max(Math.ceil(take.length / wide), 1), list = new Float32Array(4 * wide * high), keys = new Uint32Array(2 * wide * high); take.forEach((n, i) => { list.set(b.list.subarray(4 * n, 4 * n + 4), 4 * i); keys.set(b.keys.subarray(2 * n, 2 * n + 2), 2 * i); });
    return { list: this.card.pic(wide, high, this.card.gl.RGBA32F, false, list), keys: this.card.pic(wide, high, this.card.gl.RG32UI, false, keys), wide, n: take.length };
  }

  /** What the pieces of a level are made with: the foundation, the flows, the pictures worked in. */
  private readied(level: number): void {
    const { card, s, m } = this, gl = card.gl, four = (a: Float32Array | Uint16Array): Pic => { const n = Math.round(Math.sqrt(a.length / 4)); return card.pic(n, n, gl.RGBA16F, true, a); };
    if (!this.ground) { const f = this.maps(), b = Math.round(Math.sqrt(f.bends.length / 2)); const sheet = four(f.sheet); this.ground = { plan: four(f.plan), sheet, more: m.more, bends: card.pic(b, b, gl.RG16F, true, f.bends), calm: card.pic(sheet.w, sheet.h, gl.R16F, true), calmed: false }; }
    if (this.flows?.level !== level) { card.free(this.flows?.table); const f = flowsOf(s.flow, cellAt(level), s.lot); this.flows = { level, f, table: tablePic(card, f) }; }
    this.shop ??= { cold: card.pic(WORK, WORK, gl.R16F, false), one: card.pic(WORK, WORK, gl.RGBA16F, false), two: card.pic(WORK, WORK, gl.RGBA16F, true), fine: null, all: null };
  }
  /** The gas of a square of `wide` cells of `d` from this corner on, laid in `into`: the blocks of parcels that can come to lie in it (the flows carry some of them far) are looked for first. */
  private gasJobs(corner: readonly number[], wide: number, d: number, into: () => Pic, pics: Set<Pic>): MakeJob[] {
    const { card, s } = this, gl = card.gl, keep = (q: Pic): Pic => { pics.add(q); return q; }, ground = this.ground!, { f, table } = this.flows!, carry = carryValues(s.flow, f, s.lot, { ...ground, table }, d);
    const block = (BLOCK * d) / SUB, far = 0.7, many = Math.ceil((wide * d + 2 * far) / block) + 1, first = corner.map((v) => Math.floor((v - far + EXT) / block)), probe = keep(card.pic(many, many, gl.RGBA32F, false)), row = 128, slack = 10 * d, end = wide * d;
    let blocks: Pic | null = null, n = 0, job: MakeJob | null = null; const parcels = (): MakeJob => (job ??= card.points('parcels', into(), PIECE_VS, PARCEL_FS, 1, () => ({ ...carry, u_blocks: blocks!, u_row: row, u_N: wide, u_land: corner, u_mask: [1, 0, 0, 0] })));
    return [
      card.pass('parcels', probe, FULL_VS, PROBE_FS, () => ({ ...carry, u_first: first }), 9 * (f.L.length + 1.5)),
      ...card.back(probe, (a) => {
        const list: number[] = []; for (let i = 0; i < many * many; i++) { const o = 4 * i; if (a[o] <= a[o + 2] && a[o + 2] > corner[0] - slack && a[o + 3] > corner[1] - slack && a[o] < corner[0] + end + slack && a[o + 1] < corner[1] + end + slack) list.push(first[0] + (i % many), first[1] + Math.floor(i / many)); }
        n = list.length / 2; const high = Math.max(Math.ceil(n / row), 1), data = new Uint32Array(2 * row * high); data.set(list); blocks = keep(card.pic(row, high, gl.RG32UI, false, data));
      }),
      { kind: 'parcels', get units() { return n * BLOCK * BLOCK; }, step: 1, weight: f.L.length + 1.5, ready: () => card.ahead(PIECE_VS, PARCEL_FS), draw: (from, k) => parcels().draw(from, k) },
    ];
  }

  /** All the work of one piece (`last`: a view has all of its own then, and what they are made with goes; `wide`: one of whole views', of which only the wider cells are kept). */
  private jobs(p: Piece6, pics: Set<Pic>, last: boolean, wide = false): MakeJob[] {
    const { card, s, m } = this, gl = card.gl, keep = (q: Pic): Pic => { pics.add(q); return q; }, d = cellAt(p.level), side = sideAt(p.level), x0 = -EXT + p.x * side, y0 = -EXT + p.y * side, corner = [x0 - EDGE * d, y0 - EDGE * d], work = corner.map((v) => v - MARGIN * d);
    const rooms = (n: number, deep: number): Pic => card.pic(n, n, gl.RG16F, true, null, deep, true);
    const first = wide ? !this.wide : !this.store;
    if (wide && !this.wide) { const n = WIDE_PIECES.length; this.wide = { half: rooms(SIDE / 2, n), quarter: rooms(SIDE / 4, n), stands: rooms(SIDE / 4, n), pages: this.widePages(), pieces: [] }; }
    if (!wide && !this.store) { const n = this.room; this.store = { fine: rooms(SIDE, n), half: rooms(SIDE / 2, n), quarter: rooms(SIDE / 4, n), stands: rooms(SIDE / 4, n) }; }
    this.readied(p.level); const shop = this.shop!, ground = this.ground!, { f, table } = this.flows!; if (wide) shop.fine ??= rooms(SIDE, 1);
    const store = wide ? { ...this.wide!, fine: shop.fine! } : this.store!, all = wide ? shop.all : null;
    // the clouds' widths; the pictures of the young clusters' holes and light
    const c = CLOUDS, low = Math.max(c.least, s.sheet.cloud * d), most = Math.max(c.most, low), soft = s.sheet.soft, widths = [0, 1, 2, 3].map((k) => (k < 2 || 0.5 * low * 2 ** k < 1.5 * soft * most ? (0.5 * low * 2 ** k) / d : 0)), tall = 1 + (s.sheet.tall - 1) * roughly(d);
    const about = this.about(x0, y0, side); keep(about.list); keep(about.keys);
    const wideCell = cellAt(1), wideOut = 0.6, wn = Math.ceil((side + 2 * wideOut) / wideCell), wideAt = [x0 - wideOut, y0 - wideOut], lightCell = Math.max(d, cellAt(3)), lightOut = LEAK + 3 * WIDE_LIGHT, ln = Math.ceil((side + 2 * lightOut) / lightCell), lightAt = [x0 - lightOut, y0 - lightOut], spots = keep(card.pic(wn, wn, gl.R16F, true)), aims = keep(card.pic(wn, wn, gl.RGBA16F, true)), lights = keep(card.pic(ln, ln, gl.RGBA16F, true)), norm = m.births.norm;
    const at1 = { u_corner: wideAt, u_px: 1 / wideCell, u_N: wn }, near = m.close!, cloud = { u_blurs: shop.two, u_in: [MARGIN, MARGIN], u_corner: corner, u_d: d, u_first: 0.5 * low, u_many: Math.max(widths.filter((v) => v > 0).length, 2), u_low: low, u_most: c.most, u_deepBy: c.deep, u_about: c.about, u_tall: tall };
    const laid = { ...laidValues(s, { sheet: ground.calm, more: ground.more }), ...toldValues(s, m.ly), ...cloud };          // (only the height is in it: no waves)
    const smaller = (from: Pic, to: Pic, at = p.layer): MakeJob => card.pass('cells', to, FULL_VS, HALF_FS, () => ({ u_from: from, u_layer: at }), 2, p.layer);
    const calm = (): MakeJob[] => { const { w, h } = ground.sheet, tmp = keep(card.pic(w, h, gl.R16F, false)); return [...blurJobs(card, ground.sheet, tmp, ground.calm, [(CALM * w) / (2 * EXT), 0, 0, 0], [0, 0, 0, 0]), card.once(() => { ground.calmed = true; })]; };
    const list: MakeJob[] = []; list.push(
      // (the room they are kept in is taken: if the card has none, they are done without, D3030)
      ...(first ? card.room(() => {}, (had) => { if (!had) { this.none = true; this.drop(); list.length = 0; } }) : []),
      ...(ground.calmed ? [] : calm()), ...this.wispy(),
      ...(all ? [card.pass('cells', shop.cold, FULL_VS, CUT_FS, () => ({ u_from: all, u_at: [p.x * PIECE, p.y * PIECE] }), 0.5)] : this.gasJobs(work, WORK, d, () => shop.cold, pics)),
      // (D3023: what is painted by hand)
      ...paintedJobs(card, s, this.paints, { cold: shop.cold, land: [work[0], work[1]], d, flows: f, table, ground, even: near, meanBy: near.meanBy, tighter: TIGHTER[p.level], ly: m.ly, part: true, pics }),
      ...blurJobs(card, shop.cold, shop.one, shop.two, widths, [0, 0, 0, 0]),
      card.points('spots', spots, SPOT_VS, SPOT_FS, about.n, () => ({ ...spotValues(s, about, 'holes', norm), ...at1, u_mask: [1, 0, 0, 0] }), { weight: 1.5 }),
      card.points('spots', aims, SPOT_VS, SPOT_FS, about.n, () => ({ ...spotValues(s, about, 'light', norm), u_what: 2, ...at1, u_between: [WIDE_LIGHT, 1e9] })),
      card.points('spots', lights, SPOT_VS, SPOT_FS, about.n, () => ({ ...spotValues(s, about, 'light', norm), u_what: 2, u_corner: lightAt, u_px: 1 / lightCell, u_N: ln, u_between: [0, WIDE_LIGHT] })),
      ...(m.kept ? [keptIn(card, m.kept, spots, 1.5, wideAt[0], wideAt[1], wideCell), keptIn(card, m.kept, aims, 3, wideAt[0], wideAt[1], wideCell), keptIn(card, m.kept, lights, 3, lightAt[0], lightAt[1], lightCell)] : []),
      card.pass('gas', store.fine, FULL_VS, NEAR_FS, () => ({
        ...laid, u_wings: near.wings, u_mean: near.mean, u_pmean: near.power, u_wide: near.wide, u_deep: near.deep, u_broad: near.broad, u_spots: spots, u_aims: aims, u_lights: lights, u_spotsAt: [...wideAt, 1 / (wn * wideCell)], u_lightsAt: [...lightAt, 1 / (ln * lightCell)],
        u_wing: s.sheet.wing[0], u_softly: soft, u_meanBy: near.meanBy, u_pow: s.sheet.power, u_tighter: TIGHTER[p.level], u_denser: DENSER[p.level],
        u_calm: Math.max(2 * small6(s.unit) - 1, 0), u_lit: [LIT.used, Math.min(LIT.far, (MARGIN - 8) * d), LIT.sinks, LIT.swept], u_veil: [LIT.veil, LIT.deep, LIT.shown],
      }), 1, wide ? 0 : p.layer),
      card.pass('gas', store.stands, FULL_VS, STANDS_FS, () => laid, 1, p.layer), smaller(store.fine, store.half, wide ? 0 : p.layer), smaller(store.half, store.quarter),
      card.once(() => { card.free(...pics); if (wide) this.wide!.pieces.push(p); else this.pieces.set(nameOf(p.level, p.x, p.y), p); this.making = null; if (last) this.shut(); }),
    ); return list;
  }
  /** The card had no room for them. */
  private none = false;
}
