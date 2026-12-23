// Look 6 of the galaxies, close in (D3014; docs/research/galaxy-look/PLAN.md, section 2, "close in"): where the whole
// galaxy's cells would only be shown larger, its gas is laid anew in finer ones, piece by piece, by the same laws and the
// same lots. The pieces lie on a grid fixed to the galaxy, each level's cells half as wide as the one's before: so one made
// for one view serves the next, two side by side are one, and a large picture can be drawn part by part. The gas is in two
// sheets there: the cold threads (the pieces' own), and the diffuse gas, which the flows leave smooth: one picture of the
// whole galaxy serves every nearness. A fixed number of pieces is kept on the card; the longest unused gives way.
import type { Card6, MakeJob, Pic } from './galaxy6-card.ts';
import { flowsOf, type Flows } from './galaxy6-flow.ts';
import { BLOCK, FULL_VS, PARCEL_FS, PIECE_VS, PROBE_FS, SPOT_FS, SPOT_VS } from './galaxy6-glsl.ts';
import { blurJobs, carryValues, laidValues, spotValues, SUB, tablePic, toldValues, type Ground6 } from './galaxy6-make.ts';
import type { Made6, Maps6 } from './galaxy6-making.ts';
import { HALF_FS, NEAR_FS, STANDS_FS } from './galaxy6-near-glsl.ts';
import type { Eye6, V3 } from './galaxy6-photo.ts';
import { EXT, type Make6 } from './galaxy6-settings.ts';

/** Cells a side of a piece; the cells beyond its edge it holds as well, for reading between cells; how far beyond those its gas is worked out, for the blurs. */
export const PIECE = 1024, EDGE = 2;
const MARGIN = 64, SIDE = PIECE + 2 * EDGE, WORK = SIDE + 2 * MARGIN;
/** The finest cells: the whole galaxy's (13 parsecs) halved so often: 0.41 parsec. */
export const MOST_LEVEL = 5;
/** Units a cell of a level's, and a side of its pieces. */
export const cellAt = (level: number): number => (2 * EXT) / 3072 / 2 ** level;
export const sideAt = (level: number): number => PIECE * cellAt(level);
/** Pages to a side of the table that tells which piece is where. */
export const PAGES = 32;
/**
 * The clouds of the pieces (the study's F9): a cloud is `deep` units deep for a Sun a square parsec about it (within
 * `about`), between `least` (and 1.3 cells) and `most`. The whole galaxy's cells hold several clouds at unequal heights and
 * are twice as deep; from cells of `tall`'s first width (units) down nothing is added.
 */
const CLOUDS = { deep: 0.00012, about: 0.006, least: 0.0015, most: 0.012, tall: [0.004, 0.012] as const };
/**
 * How calm the sheet of threads lies close in: its height is the whole galaxy's, blurred by so much (units), without the small
 * waves. A sheet a few parsecs deep that heaves within a few hundred folds over itself where it is seen aslant: thin dark
 * strokes that lie level and repeat one small arch, and from above there is nothing. In the whole galaxy's cells, twice as
 * deep, the folds are lost.
 */
const CALM = 0.35;
/** How much finer cells sharpen the gas, level by level, against the whole galaxy's: the mean of its contrast raised to the power it is evened by; its density where it glows (measured on the Milky Way and four other galaxies: docs/research/galaxy-look/b3/README.md). */
export const TIGHTER = [1, 0.975, 0.94, 0.915, 0.92, 0.93], DENSER = [1, 3, 5.7, 7, 7, 7];
/** Lights of young clusters wider than this (units) are laid in the coarser of two pictures: no spot of light is larger than a card can draw. How far a light is looked up beside its place. */
const WIDE_LIGHT = 0.03, LEAK = 0.12;

/** A piece in the store: its level, its place in that level's rows, which of the pictures holds it, when it was last asked for. */
export interface Piece6 { level: number; x: number; y: number; layer: number; used: number }
/** The pieces as a photograph takes them (galaxy6-photo.ts). `fine`: the cold sheet's dust and the glow, a picture for each; `stands`: how high it stands and how deep it is; `wide`: the diffuse gas; `pages`: which piece is in charge where, from `corner` on, a page `side` units; the pieces in charge; the finest cells; another number for another set. */
export interface Close6 { fine: Pic; stands: Pic; wide: Pic; pages: Pic; corner: readonly [number, number]; side: number; pieces: readonly Piece6[]; cell: number; of: string }


const nameOf = (level: number, x: number, y: number): string => `${level}/${x}/${y}`;
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A cell of the pieces is this part of a pixel at most, if there is room for all of them. */
const FINE_ENOUGH = 0.7;

/** The pieces of a level that a view shows, the nearest to its middle first; no further than `most` (then one too many tells that there are more). */
export function shownPieces(e: Eye6, level: number, warp: readonly [number, number, number, number], most: number): Array<[number, number]> {
  const side = sideAt(level), rows = Math.round((2 * EXT) / side), high = 0.5, at = (p: V3): [number, number] => { const q = p.map((v, i) => v - e.target[i]) as unknown as V3, s = e.focal / (e.distance + dot(q, e.forward)); return [s * dot(q, e.right), s * dot(q, e.up)]; };
  // (where the picture's corners meet the galaxy's plane, and how far that goes with the height)
  const f = e.forward, flat = Math.abs(f[2]) < 1e-3, corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
    const d = f.map((v, i) => v * e.focal + 0.5 * (a * e.width * e.right[i] + b * e.height * e.up[i])), o = e.target.map((v, i) => v - f[i] * e.distance); return [-1, 1].map((z) => { const t = (z * high - o[2]) / d[2]; return [o[0] + t * d[0], o[1] + t * d[1]]; });
  }).flat(), range = (i: 0 | 1): [number, number] => (flat ? [0, rows - 1] : [Math.max(Math.floor((Math.min(...corners.map((c) => c[i])) + EXT) / side), 0), Math.min(Math.floor((Math.max(...corners.map((c) => c[i])) + EXT) / side), rows - 1)]);
  const [x0, x1] = range(0), [y0, y1] = range(1), found: Array<[number, number, number]> = []; if ((x1 - x0 + 1) * (y1 - y0 + 1) > 40 * most + 400) return new Array(most + 1).fill([0, 0]);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const X = -EXT + x * side, Y = -EXT + y * side, near = Math.hypot(Math.max(X, -X - side, 0), Math.max(Y, -Y - side, 0)); if (near > 19.4) continue;          // (no gas out there)
    const mx = X + side / 2, my = Y + side / 2, r = Math.hypot(mx, my), k = Math.min(Math.max((r - warp[1]) / warp[2], 0), 1) ** 2 * (3 - 2 * Math.min(Math.max((r - warp[1]) / warp[2], 0), 1)), up = warp[0] * k * k * Math.sin(Math.atan2(my, mx) - warp[3]), h = 0.09 + 0.07 * Math.min(Math.max((r - 8) / 8, 0), 1);
    const box = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => at([X + (n & 1) * side, Y + ((n >> 1) & 1) * side, up + (n & 4 ? h : -h)])), across = [box[1], box[2], box[4]].map((p) => [box[0][1] - p[1], p[0] - box[0][0]]);
    if ([[1, 0], [0, 1], ...across].some(([a, b]) => { const v = box.map((p) => p[0] * a + p[1] * b), w = 0.5 * (Math.abs(a) * e.width + Math.abs(b) * e.height) + 2 * Math.hypot(a, b); return Math.min(...v) > w || Math.max(...v) < -w; })) continue;
    const m = at([mx, my, up]); found.push([x, y, Math.hypot(m[0], m[1])]);
  }
  return found.sort((a, b) => a[2] - b[2]).map(([x, y]) => [x, y]);
}

export class Near6 {
  /** How many pieces are kept. */
  readonly room: number;
  private card: Card6; private s: Make6; private m: Made6; private maps: () => Pick<Maps6, 'plan' | 'sheet' | 'bends'>;
  private store: { fine: Pic; half: Pic; quarter: Pic; stands: Pic; pages: Pic } | null = null;
  /** What pieces are made of, while there are some to be made: the foundation, one level's flows, the pictures worked in. */
  private ground: (Ground6 & { calm: Pic; calmed: boolean }) | null = null; private flows: { level: number; f: Flows; table: Pic } | null = null; private shop: { cold: Pic; one: Pic; two: Pic } | null = null;
  private pieces = new Map<string, Piece6>(); private spare: number[]; private now = 0; private young: Map<number, number[]> | null = null;
  /** The piece being made, and what is still to do. */
  private making: { piece: Piece6; list: MakeJob[]; at: { n: number }; pics: Set<Pic> } | null = null;
  private laid: { key: string; close: Close6 | null } = { key: '', close: null }; private sets = 0;
  constructor(card: Card6, s: Make6, m: Made6, maps: () => Pick<Maps6, 'plan' | 'sheet' | 'bends'>, room: number) { this.card = card; this.s = s; this.m = m; this.maps = maps; this.room = room; this.spare = Array.from({ length: room }, (_, i) => i); }

  /** The pieces a view asks for: so fine that a cell is no larger than FINE_ENOUGH of a pixel, if there is room for all of them; else as fine as there is room. Null: the whole galaxy's cells do. */
  wanted(e: Eye6): { level: number; list: Array<[number, number]> } | null {
    if (e.chart) return null;
    for (let level = Math.min(Math.ceil(Math.log2(cellAt(0) / (FINE_ENOUGH * (e.distance / e.focal)))), MOST_LEVEL); level > 0; level--) { const list = shownPieces(e, level, this.m.warp, this.room); if (list.length <= this.room) return list.length ? { level, list } : null; }
    return null;
  }
  /** Whether every piece a view asks for is there. */
  has(e: Eye6): boolean { const w = this.wanted(e); return !w || w.list.every(([x, y]) => this.pieces.has(nameOf(w.level, x, y))); }

  /** The work on the next piece a view asks for (it goes on where it was left); null: all of them are there. */
  next(e: Eye6): { list: MakeJob[]; at: { n: number } } | null {
    const w = this.wanted(e), names = new Set(w?.list.map(([x, y]) => nameOf(w.level, x, y))); this.now++;
    for (const n of names) { const p = this.pieces.get(n); if (p) p.used = this.now; }
    const m = this.making; if (m && names.has(nameOf(m.piece.level, m.piece.x, m.piece.y))) return m;
    this.drop(); const next = w?.list.find(([x, y]) => !this.pieces.has(nameOf(w.level, x, y))); if (!next) { this.shut(); return null; }
    if (!this.spare.length) { const old = [...this.pieces].filter(([n]) => !names.has(n)).sort((a, b) => a[1].used - b[1].used)[0]; if (!old) return null; this.pieces.delete(old[0]); this.spare.push(old[1].layer); }
    const piece: Piece6 = { level: w!.level, x: next[0], y: next[1], layer: this.spare.pop()!, used: this.now }, pics = new Set<Pic>();
    const making = { piece, pics, list: this.jobs(piece, pics), at: { n: 0 } }; this.making = making; return making;
  }
  /** Lets go of a piece half made. */
  private drop(): void { const m = this.making; if (!m) return; this.spare.push(m.piece.layer); this.card.free(...m.pics); this.making = null; }
  /** Lets go of what pieces are made with. */
  private shut(): void { const g = this.ground, w = this.shop; this.card.free(g?.plan, g?.sheet, g?.bends, g?.calm, this.flows?.table, w?.cold, w?.one, w?.two); this.ground = this.flows = this.shop = null; }
  /** Lets go of all of it. */
  free(): void { this.drop(); this.shut(); const s = this.store; this.card.free(s?.fine, s?.half, s?.quarter, s?.stands, s?.pages); this.store = null; this.pieces.clear(); this.spare = Array.from({ length: this.room }, (_, i) => i); this.laid = { key: '', close: null }; }

  /**
   * The pieces there are for a view, each place in the charge of the finest one: those the view asks for, or coarser ones
   * from before; null where there is none. `apart`: how far its rays stand from one another (units): the cells are taken
   * so wide that they can follow.
   */
  close(e: Eye6, apart: number): Close6 | null {
    const w = this.pieces.size ? this.wanted(e) : null; if (!w) return null;
    const { level, list } = w, side = sideAt(level), first = [0, 1].map((i) => Math.round(list.reduce((a, p) => a + p[i], 0) / list.length) - PAGES / 2), data = new Uint32Array(2 * PAGES * PAGES), on = new Set<Piece6>(), seen = new Set(list.map(([x, y]) => (y - first[1]) * PAGES + x - first[0]));
    for (let j = 0; j < PAGES; j++) for (let i = 0; i < PAGES; i++) for (let up = 0; up < level; up++) {
      const x = first[0] + i, y = first[1] + j, p = this.pieces.get(nameOf(level - up, x >> up, y >> up)); if (!p) continue;
      const c = 2 * (j * PAGES + i), m = (1 << up) - 1; data[c] = p.layer + 1; data[c + 1] = up | ((x & m) << 4) | ((y & m) << 10); if (seen.has(c / 2)) on.add(p); break;
    }
    if (!on.size) return null;
    const s = this.store!, key = `${level}:${first}:${data.join()}:${[...on].map((p) => p.layer)}`;
    if (key !== this.laid.key || !this.laid.close) { this.card.fill(s.pages, data); this.laid = { key, close: { fine: s.fine, stands: s.stands, wide: this.m.close!.wide, pages: s.pages, corner: [-EXT + first[0] * side, -EXT + first[1] * side], side, pieces: [...on], cell: cellAt(level), of: String(++this.sets) } }; }
    const d = cellAt(level); return { ...this.laid.close!, fine: 4 * d <= 0.95 * apart ? s.quarter : 2 * d <= 0.95 * apart ? s.half : s.fine };
  }

  /** The young clusters whose light or holes may reach a square (units), as the card takes them. */
  private about(x0: number, y0: number, side: number): { list: Pic; keys: Pic; wide: number; n: number } {
    const b = this.m.births, far = 0.7, row = 64, k = row / (2 * EXT), at = (v: number): number => Math.min(Math.max(Math.floor((v + EXT) * k), 0), row - 1), take: number[] = [];
    if (!this.young) { this.young = new Map(); for (let i = 0; i < b.young; i++) { const c = at(b.list[4 * i + 1]) * row + at(b.list[4 * i]); const l = this.young.get(c); if (l) l.push(i); else this.young.set(c, [i]); } }
    for (let j = at(y0 - far); j <= at(y0 + side + far); j++) for (let i = at(x0 - far); i <= at(x0 + side + far); i++) for (const n of this.young.get(j * row + i) ?? []) { const x = b.list[4 * n], y = b.list[4 * n + 1]; if (x > x0 - far && y > y0 - far && x < x0 + side + far && y < y0 + side + far) take.push(n); }
    const wide = 256, high = Math.max(Math.ceil(take.length / wide), 1), list = new Float32Array(4 * wide * high), keys = new Uint32Array(2 * wide * high); take.forEach((n, i) => { list.set(b.list.subarray(4 * n, 4 * n + 4), 4 * i); keys.set(b.keys.subarray(2 * n, 2 * n + 2), 2 * i); });
    return { list: this.card.pic(wide, high, this.card.gl.RGBA32F, false, list), keys: this.card.pic(wide, high, this.card.gl.RG32UI, false, keys), wide, n: take.length };
  }

  /** All the work of one piece. */
  private jobs(p: Piece6, pics: Set<Pic>): MakeJob[] {
    const { card, s, m } = this, gl = card.gl, keep = (q: Pic): Pic => { pics.add(q); return q; }, d = cellAt(p.level), side = sideAt(p.level), x0 = -EXT + p.x * side, y0 = -EXT + p.y * side, corner = [x0 - EDGE * d, y0 - EDGE * d], work = corner.map((v) => v - MARGIN * d);
    const four = (a: Float32Array | Uint16Array): Pic => { const n = Math.round(Math.sqrt(a.length / 4)); return card.pic(n, n, gl.RGBA16F, true, a); };
    if (!this.store) {
      const many = (n: number, f: number, smooth = true): Pic => card.pic(n, n, f, smooth, null, this.room, true);
      this.store = { fine: many(SIDE, gl.RG16F), half: many(SIDE / 2, gl.RG16F), quarter: many(SIDE / 4, gl.RG16F), stands: many(SIDE / 4, gl.RG16F), pages: card.pic(PAGES, PAGES, gl.RG32UI, false) }; card.check();
    }
    if (!this.ground) { const f = this.maps(), b = Math.round(Math.sqrt(f.bends.length / 2)); const sheet = four(f.sheet); this.ground = { plan: four(f.plan), sheet, more: m.more, bends: card.pic(b, b, gl.RG16F, true, f.bends), calm: card.pic(sheet.w, sheet.h, gl.R16F, true), calmed: false }; }
    if (this.flows?.level !== p.level) { card.free(this.flows?.table); const f = flowsOf(s.flow, d, s.lot); this.flows = { level: p.level, f, table: tablePic(card, f) }; }
    this.shop ??= { cold: card.pic(WORK, WORK, gl.R16F, false), one: card.pic(WORK, WORK, gl.RGBA16F, false), two: card.pic(WORK, WORK, gl.RGBA16F, true) };
    const store = this.store, ground = this.ground, { f, table } = this.flows, shop = this.shop, carry = carryValues(s.flow, f, s.lot, { ...ground, table }, d);
    // the blocks of parcels that can come to lie in it: the flows carry some of them far
    const block = (BLOCK * d) / SUB, far = 0.7, many = Math.ceil((WORK * d + 2 * far) / block) + 1, first = work.map((v) => Math.floor((v - far + EXT) / block)), probe = keep(card.pic(many, many, gl.RGBA32F, false)), row = 128, slack = 10 * d, end = WORK * d;
    let blocks: Pic | null = null, n = 0;
    const parcels = card.points('parcels', shop.cold, PIECE_VS, PARCEL_FS, 1, () => ({ ...carry, u_blocks: blocks!, u_row: row, u_N: WORK, u_land: work, u_mask: [1, 0, 0, 0] }), { weight: f.L.length + 1.5 });
    // the clouds' widths; the pictures of the young clusters' holes and light
    const c = CLOUDS, low = Math.max(c.least, s.sheet.cloud * d), most = Math.max(c.most, low), soft = s.sheet.soft, widths = [0, 1, 2, 3].map((k) => (k < 2 || 0.5 * low * 2 ** k < 1.5 * soft * most ? (0.5 * low * 2 ** k) / d : 0)), tall = 1 + (s.sheet.tall - 1) * Math.min(Math.max((d - c.tall[0]) / (c.tall[1] - c.tall[0]), 0), 1);
    const about = this.about(x0, y0, side); keep(about.list); keep(about.keys);
    const wideCell = cellAt(1), wideOut = 0.6, wn = Math.ceil((side + 2 * wideOut) / wideCell), wideAt = [x0 - wideOut, y0 - wideOut], lightCell = Math.max(d, cellAt(3)), lightOut = LEAK + 3 * WIDE_LIGHT, ln = Math.ceil((side + 2 * lightOut) / lightCell), lightAt = [x0 - lightOut, y0 - lightOut], spots = keep(card.pic(wn, wn, gl.RG16F, true)), lights = keep(card.pic(ln, ln, gl.R16F, true)), norm = m.births.norm;
    const at1 = { u_corner: wideAt, u_px: 1 / wideCell, u_N: wn }, near = m.close!, cloud = { u_blurs: shop.two, u_in: [MARGIN, MARGIN], u_corner: corner, u_d: d, u_first: 0.5 * low, u_many: Math.max(widths.filter((v) => v > 0).length, 2), u_low: low, u_most: c.most, u_deepBy: c.deep, u_about: c.about, u_tall: tall };
    const laid = { ...laidValues(s, { sheet: ground.calm, more: ground.more }), ...toldValues(s, m.ly), ...cloud };          // (only the height is in it: no waves)
    const smaller = (from: Pic, to: Pic): MakeJob => card.pass('cells', to, FULL_VS, HALF_FS, () => ({ u_from: from, u_layer: p.layer }), 2, p.layer);
    const calm = (): MakeJob[] => { const tmp = keep(card.pic(ground.sheet.w, ground.sheet.h, gl.R16F, false)); return [...blurJobs(card, ground.sheet, tmp, ground.calm, [(CALM * ground.sheet.w) / (2 * EXT), 0, 0, 0], [0, 0, 0, 0]), card.once(() => { ground.calmed = true; })]; };
    return [
      ...(ground.calmed ? [] : calm()),
      card.pass('parcels', probe, FULL_VS, PROBE_FS, () => ({ ...carry, u_first: first }), 9 * (f.L.length + 1.5)),
      ...card.back(probe, (a) => {
        const list: number[] = []; for (let i = 0; i < many * many; i++) { const o = 4 * i; if (a[o] <= a[o + 2] && a[o + 2] > work[0] - slack && a[o + 3] > work[1] - slack && a[o] < work[0] + end + slack && a[o + 1] < work[1] + end + slack) list.push(first[0] + (i % many), first[1] + Math.floor(i / many)); }
        n = list.length / 2; const high = Math.max(Math.ceil(n / row), 1), data = new Uint32Array(2 * row * high); data.set(list); blocks = keep(card.pic(row, high, gl.RG32UI, false, data));
      }),
      { ...parcels, get units() { return n * BLOCK * BLOCK; } },
      ...blurJobs(card, shop.cold, shop.one, shop.two, widths, [0, 0, 0, 0]),
      card.points('spots', spots, SPOT_VS, SPOT_FS, about.n, () => ({ ...spotValues(s, about, 'holes', norm), ...at1, u_mask: [1, 0, 0, 0] }), { weight: 1.5 }),
      card.points('spots', spots, SPOT_VS, SPOT_FS, about.n, () => ({ ...spotValues(s, about, 'light', norm), ...at1, u_between: [WIDE_LIGHT, 1e9], u_mask: [0, 1, 0, 0] }), { on: true }),
      card.points('spots', lights, SPOT_VS, SPOT_FS, about.n, () => ({ ...spotValues(s, about, 'light', norm), u_corner: lightAt, u_px: 1 / lightCell, u_N: ln, u_between: [0, WIDE_LIGHT], u_mask: [1, 0, 0, 1] })),
      card.pass('gas', store.fine, FULL_VS, NEAR_FS, () => ({
        ...laid, u_wings: near.wings, u_mean: near.mean, u_pmean: near.power, u_wide: near.wide, u_broad: near.broad, u_spots: spots, u_lights: lights, u_spotsAt: [...wideAt, 1 / (wn * wideCell)], u_lightsAt: [...lightAt, 1 / (ln * lightCell)],
        u_wing: s.sheet.wing[0], u_softly: soft, u_meanBy: near.meanBy, u_pow: s.sheet.power, u_tighter: TIGHTER[p.level], u_denser: DENSER[p.level],
      }), 1, p.layer),
      card.pass('gas', store.stands, FULL_VS, STANDS_FS, () => laid, 1, p.layer), smaller(store.fine, store.half), smaller(store.half, store.quarter),
      card.once(() => { card.free(...pics); this.pieces.set(nameOf(p.level, p.x, p.y), p); this.making = null; }),
    ];
  }
}
