// Look 6 of the galaxies (D3023): the brushes' strokes laid on the graphics card (galaxy6-touches.ts: what they are;
// galaxy6-touches-glsl.ts: the programs). Dust and star birth's gas are laid in the cold gas itself, in the whole galaxy's
// cells and in the finer pieces' alike, so that all that follows (the threads' soft edges, the holes, the glow, the light
// the dust lets through) is as for the galaxy's own. Clear dust takes away what lay there before it was painted. Old light
// is so many times the old disc's own.
import type { Card6, MakeJob, Pic, Value } from './galaxy6-card.ts';
import type { Flows } from './galaxy6-flow.ts';
import { BLOCK, FULL_VS, PARCEL_FS } from './galaxy6-glsl.ts';
import { blurJobs, carryValues, type Gas6, type Ground6, laidValues, meanBy, SUB, threads, toldValues } from './galaxy6-make.ts';
import { EXT, HIDES, type Make6 } from './galaxy6-settings.ts';
import { type Laid6, LEVEL6, type Stroke6, type Tiles6, TILES_ROW, PIECES_ROW, tilesOf } from './galaxy6-touches.ts';
import { COARSER_FS } from './galaxy6-view-glsl.ts';
import { BEFORE_FS, EVENED_FS, FADED_OLDER_FS, HELD_FS, KEPT_AT_FS, KEPT_FS, LEFT_FS, OLDER_FS, PAINTED_VS, REACHED_FS, TILE_VS, TINT_FS, WANTED_FS } from './galaxy6-touches-glsl.ts';

/** What the strokes do to the gas, in the order they were painted: some lay gas, Clear takes away what is there. */
export interface Paint6 { clear: boolean; list: Laid6[] }
export function paintsOf(s: Make6): Paint6[] {
  // (dust is nearly as dark in a galaxy with few metals, whose own hides little)
  const out: Paint6[] = [], dark = (HIDES / s.dust.kappa) ** 0.7;
  for (const stroke of s.strokes?.list ?? []) {
    if (stroke.what === 'stars' || stroke.what === 'old') continue;
    const clear = stroke.what === 'clear', v = stroke.strong, last = out[out.length - 1], one: Laid6 = { stroke, much: clear ? [LEVEL6.clear(v), 0] : stroke.what === 'dust' ? [LEVEL6.dust * v * dark, 0] : [0, LEVEL6.gas * v] };
    if (last?.clear === clear) last.list.push(one); else out.push({ clear, list: [one] });
  }
  return out;
}
/** How few metals a galaxy's gas has (0: as many as the Milky Way's; to 1). */
const poor = (s: Make6): number => { const v = 1 - s.dust.kappa / HIDES; return v > 1e-6 ? v : 0; };
/** The same strokes, so many times as much of them. */
const times = (list: readonly Laid6[], f: number): Laid6[] => list.map((l) => ({ stroke: l.stroke, much: [l.much[0] * f, l.much[1] * f] }));

/** Tiles on the card. */
interface TilePics { n: number; tiles: Pic; pieces: Pic }
function tilePics(card: Card6, t: Tiles6): TilePics { const gl = card.gl; return { n: t.n, tiles: card.pic(3 * TILES_ROW, t.tiles.length / (12 * TILES_ROW), gl.RGBA32F, false, t.tiles), pieces: card.pic(2 * PIECES_ROW, t.pieces.length / (8 * PIECES_ROW), gl.RGBA32F, false, t.pieces) }; }

/** Strokes laid square by square over a map of the whole galaxy: `side` units a square. */
export function squaresJob(card: Card6, target: Pic, fs: string, list: readonly Laid6[], how: Parameters<Card6['squares']>[6], values: () => Record<string, Value> = () => ({}), layer = 0): MakeJob[] {
  const d = (2 * EXT) / target.w, side = 16 * d, t = tilesOf(list, side, d); if (!t.n) return [];
  const p = tilePics(card, t);
  return [card.squares('cells', target, TILE_VS, fs, t.n, () => ({ ...values(), u_tiles: p.tiles, u_pieces: p.pieces, u_side: side, u_d: d, u_N: target.w, u_land: [-EXT, -EXT] }), how, 700, layer), card.once(() => card.free(p.tiles, p.pieces))];
}
/** What the programs ask that tell how much gas a stroke is there. `whole`: of all the gas's bells (their shares), where it is one picture. */
export const wantedValues = (s: Make6, g: Pick<Ground6, 'sheet' | 'more'>, ly: number, whole: readonly number[] = [0, 0, 0]): Record<string, Value> => { const { u_share, u_seed, ...laid } = laidValues(s, g); return { ...laid, ...toldValues(s, ly), u_torn: poor(s), u_warmShare: u_share, u_sheetSeed: u_seed, u_whole: whole }; };

/** The cold gas of a map the strokes are laid in: its corner, its cells and how wide they are; the flows that carry its gas; what its contrast is evened out against. `part`: a piece of the galaxy, where only what can come to lie in it is laid. */
export interface Canvas6 { cold: Pic; land: readonly [number, number]; d: number; flows: Flows; table: Pic; ground: Pick<Ground6, 'bends' | 'sheet' | 'more'>; even: { mean: Pic; power: Pic }; meanBy: number; tighter: number; ly: number; part: boolean; /** Pictures are kept here until they are let go of. */ pics?: Set<Pic> }
/** How far a stroke's gas is carried at most (units). */
const farOf = (k: Stroke6): number => Math.min(0.6 * k.wide, 0.7);
/** The strokes laid in it, one after another as they were painted. */
export function paintedJobs(card: Card6, s: Make6, paints: readonly Paint6[], c: Canvas6): MakeJob[] {
  const N = c.cold.w, side = (BLOCK * c.d) / SUB, box = c.part ? ([c.land[0], c.land[1], c.land[0] + N * c.d, c.land[1] + N * c.d] as const) : undefined, pow = s.sheet.power, gl = card.gl;
  const values = (): Record<string, Value> => ({ ...wantedValues(s, c.ground, c.ly), ...carryValues(s.flow, c.flows, s.lot, { plan: c.ground.sheet, bends: c.ground.bends, table: c.table }, c.d), u_mean: c.even.mean, u_pmean: c.even.power, u_meanBy: c.meanBy, u_tighter: c.tighter, u_pow: pow, u_d: c.d, u_N: N, u_land: c.land, u_mask: [1, 0, 0, 0] });
  const keep = (p: Pic): Pic => { c.pics?.add(p); return p; }, let_ = (...p: Array<Pic | null>): void => { for (const q of p) if (q) { c.pics?.delete(q); card.free(q); } };
  return paints.flatMap(({ clear, list }): MakeJob[] => {
    if (clear) {
      const t = tilesOf(times(list, 1 / pow), side, c.d, box); if (!t.n) return []; const p = tilePics(card, t); keep(p.tiles); keep(p.pieces);
      return [card.squares('cells', c.cold, TILE_VS, LEFT_FS, t.n, () => ({ u_tiles: p.tiles, u_pieces: p.pieces, u_side: side, u_d: c.d, u_N: N, u_land: c.land }), 'times', 4000), card.once(() => let_(p.tiles, p.pieces))];
    }
    const t = tilesOf(list, side, c.d, box, farOf); if (!t.n) return [];
    const p = tilePics(card, t); keep(p.tiles); keep(p.pieces); let n = t.n;
    const lay = card.points('parcels', c.cold, PAINTED_VS, PARCEL_FS, 1, () => ({ ...values(), u_tiles: p.tiles, u_pieces: p.pieces }), { on: true, weight: c.flows.L.length + 3 }), all: MakeJob = { ...lay, get units() { return n * BLOCK * BLOCK; } };
    const done = card.once(() => let_(p.tiles, p.pieces)), held = card.pass('cells', c.cold, FULL_VS, HELD_FS, () => ({}), 0.5, 0, 'least'); if (!c.part) return [all, held, done];
    // (of a piece's tiles those alone whose gas can come to lie in it)
    const high = Math.ceil(t.n / TILES_ROW), probe = keep(card.pic(TILES_ROW, high, gl.RGBA32F, false)), slack = 10 * c.d, [x0, y0, x1, y1] = box!;
    return [
      card.pass('parcels', probe, FULL_VS, REACHED_FS, () => ({ ...values(), u_tiles: p.tiles, u_pieces: p.pieces, u_many: t.n }), 9 * (c.flows.L.length + 3)),
      ...card.back(probe, (a) => {
        const some: number[] = []; for (let i = 0; i < t.n; i++) { const o = 4 * i; if (a[o] <= a[o + 2] && a[o + 2] > x0 - slack && a[o + 3] > y0 - slack && a[o] < x1 + slack && a[o + 1] < y1 + slack) some.push(i); }
        n = some.length; const few = new Float32Array(12 * TILES_ROW * Math.max(Math.ceil(n / TILES_ROW), 1)); some.forEach((i, q) => few.set(t.tiles.subarray(12 * i, 12 * i + 12), 12 * q));
        let_(probe, p.tiles); p.tiles = keep(card.pic(3 * TILES_ROW, few.length / (12 * TILES_ROW), gl.RGBA32F, false, few));
      }),
      all, held, done,
    ];
  });
}

/**
 * The whole galaxy's gas with what is painted in it, once its births have been told from its own alone: `cold` as the flows
 * have left it (and `warm`, the diffuse gas, from which Clear takes too); `gas` its threads, whose smooth pictures are made
 * anew where strokes lie (the ones before are let go of). `kept`: is given the map of KEPT_FS, where there is one.
 */
export function wholeJobs(card: Card6, s: Make6, paints: readonly Paint6[], o: { cold: Pic; gas: Gas6; ground: Pick<Ground6, 'bends' | 'sheet' | 'more'>; flows: Flows; table: Pic; tmp: Pic; ly: number; swap: (was: Pic, is: Pic) => Pic; kept: (p: Pic) => void }): MakeJob[] {
  const { cold, gas } = o, gl = card.gl, d = (2 * EXT) / cold.w, laid = paints.filter((p) => !p.clear).flatMap((p) => p.list), m = gas.mean.w, evens: MakeJob[] = [];
  if (laid.length) {
    // (so much of what is painted counts there that no number grows large: where the galaxy has more gas of its own nothing changes)
    const want = card.pic(m, m, gl.R16F, false), mean = card.pic(m, m, gl.R16F, true), power = card.pic(m, m, gl.R16F, true), by = 10 ** -s.sheet.power;
    evens.push(
      card.once(() => { card.into(want); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }), ...squaresJob(card, want, WANTED_FS, laid, 'add', () => ({ ...wantedValues(s, o.ground, o.ly), u_much: by })),
      ...[mean, power].map((p, i) => card.pass('cells', p, FULL_VS, EVENED_FS, () => ({ u_mean: gas.mean, u_pmean: gas.power, u_want: want, u_second: i > 0 }))),
      card.once(() => { card.free(want); gas.mean = o.swap(gas.mean, mean); gas.power = o.swap(gas.power, power); }),
    );
  }
  const kept = keptMap(card, s, paints, m, () => gas.mean, () => wantedValues(s, o.ground, o.ly)); if (kept) { o.kept(kept.pic); evens.unshift(...kept.jobs); }
  const cleared = paints.filter((p) => p.clear).flatMap((p) => p.list), t = threads(s, d);
  return [
    ...evens, ...(cleared.length ? squaresJob(card, gas.warm, LEFT_FS, cleared, 'times') : []),
    ...paintedJobs(card, s, paints, { cold, land: [-EXT, -EXT], d, flows: o.flows, table: o.table, ground: o.ground, even: gas, meanBy: meanBy(s, cold.w), tighter: 1, ly: o.ly, part: false }),
    ...blurJobs(card, cold, o.tmp, gas.gas, t.widths, [0, 0, 0, 0], t.shares),
  ];
}
/** How softly that map ends (units): as sharp as the stroke itself, the gas about it was a white sliver, and a pale ribbon where its dust was blown away. */
const KEPT_SOFT = 0.12;
/** The map of KEPT_FS, n cells a side (`own`: the galaxy's gas as it is before anything is painted); null: no dust is painted, or the galaxy has metals enough. */
export function keptMap(card: Card6, s: Make6, paints: readonly Paint6[], n: number, own: () => Pic, wanted: () => Record<string, Value>): { pic: Pic; jobs: MakeJob[] } | null {
  const gl = card.gl, lost = poor(s), dust = lost > 0 ? paints.flatMap((p) => p.list).filter((l) => l.stroke.what === 'dust') : []; if (!dust.length) return null;
  const want = card.pic(n, n, gl.R16F, false), tmp = card.pic(n, n, gl.RGBA16F, false), pic = card.pic(n, n, gl.R16F, true), wide = (KEPT_SOFT * n) / (2 * EXT);
  return { pic, jobs: [
    card.once(() => { card.into(want); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }), ...squaresJob(card, want, WANTED_FS, dust, 'add', () => ({ ...wanted(), u_much: 1 })),
    card.pass('cells', pic, FULL_VS, KEPT_FS, () => ({ u_mean: own(), u_want: want, u_lost: lost })), ...blurJobs(card, pic, tmp, pic, [wide, 0, 0, 0], [0, 0, 0, 0], [1, 0, 0, 0]), card.once(() => card.free(want, tmp)),
  ] };
}
/** How softly the next map ends (units): the flows carry the painted gas a little way. */
const LAIN_SOFT = 0.2;
/** How much gas Star birth's strokes have laid at each place (Suns a square parsec), n cells a side: what the veil of light is measured against there (galaxy6-glsl.ts, LAIN); null: there are none. */
export function lainMap(card: Card6, paints: readonly Paint6[], n: number, wanted: () => Record<string, Value>): { pic: Pic; jobs: MakeJob[] } | null {
  const gl = card.gl, births = paints.flatMap((p) => p.list).filter((l) => l.stroke.what === 'birth'); if (!births.length) return null;
  const raw = card.pic(n, n, gl.R16F, false), tmp = card.pic(n, n, gl.RGBA16F, false), pic = card.pic(n, n, gl.R16F, true), wide = (LAIN_SOFT * n) / (2 * EXT);
  return { pic, jobs: [
    card.once(() => { card.into(raw); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }), ...squaresJob(card, raw, WANTED_FS, births, 'add', () => ({ ...wanted(), u_much: 1 })),
    ...blurJobs(card, raw, tmp, pic, [wide, 0, 0, 0], [0, 0, 0, 0], [1, 0, 0, 0]), card.once(() => card.free(raw, tmp)),
  ] };
}
/** A picture of the young stars' holes, or of their light on the gas (less of that: `by`), as it is with that map (its corner and its cells in units of the plan). */
export const keptIn = (card: Card6, kept: Pic, pic: Pic, by: 1.5 | 3, x: number, y: number, cell: number): MakeJob => card.pass('cells', pic, FULL_VS, KEPT_AT_FS, () => ({ u_kept: kept, u_by: by, u_part: [(x + EXT) / (2 * EXT), (y + EXT) / (2 * EXT), cell / (2 * EXT)] }), 1, 0, 'times');
/** The gas of a galaxy N cells a side as the camera sets itself by it: in cells up to four times as wide. */
export function smallerGas(card: Card6, gas: () => Pic, N: number): { pic: Pic; jobs: MakeJob[] } {
  const gl = card.gl, steps: Pic[] = []; for (let n = N / 2; steps.length < 2 && (n >= 256 || !steps.length); n /= 2) steps.push(card.pic(n, n, gl.RGBA16F, true));
  return { pic: steps[steps.length - 1], jobs: [...steps.map((p, i) => card.pass('cells', p, FULL_VS, COARSER_FS, () => ({ u_from: i ? steps[i - 1] : gas() }), 5)), card.once(() => card.free(...steps.slice(0, -1)))] };
}
/** Cells a side of the map of a galaxy's tints. */
const TINTED = 2048;
/** The map of a galaxy's tints (each colour by how much of it lies there, and how much), a later one over those before it; null: none is painted. */
export function tintMap(card: Card6, s: Make6, n = TINTED): { pic: Pic; jobs: MakeJob[] } | null {
  const list = (s.tints?.list ?? []).map((stroke): Laid6 => ({ stroke, much: [stroke.strong, 0] })); if (!list.length) return null;
  const gl = card.gl, pic = card.pic(n, n, gl.RGBA8, true); return { pic, jobs: [card.once(() => { card.into(pic); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }), ...squaresJob(card, pic, TINT_FS, list, 'over')] };
}
/** So many times the old disc's light where Old light is painted (on a smooth galaxy: a whole disc's). */
export function olderJobs(card: Card6, s: Make6, light: Pic): MakeJob[] {
  const less = s.older?.faded ?? 1, list = (s.older?.list ?? []).map((stroke): Laid6 => ({ stroke, much: [(LEVEL6.old * stroke.strong) / less, 0] })); if (!list.length) return [];
  if (less === 1) return squaresJob(card, light, OLDER_FS, list, 'times');
  const was = card.pic(light.w, light.h, card.gl.R16F, false); return [card.pass('cells', was, FULL_VS, BEFORE_FS, () => ({ u_src: light })), ...squaresJob(card, light, FADED_OLDER_FS, list, 'add', () => ({ u_before: was })), card.once(() => card.free(was))];
}
