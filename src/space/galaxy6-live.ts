// Look 6 while the camera moves (D3031, D3033; docs/research/galaxy-look/PLAN.md, step 9): in every frame a true picture of the
// galaxy from where the camera is in it, as the picture at rest has it: made from the galaxy alone, no frame before it asked,
// so that nothing smears or lags. How its light is found: galaxy6-live-light.ts. The stars are drawn in their places, from
// lists laid once. Nothing is counted, measured or waited for: a frame's work is given to the card in one piece.
import type { Card6, Pic, Value } from './galaxy6-card.ts';
import { aroundJobs, deepIn, emptyOf, type Eye6, type Held6, intoBoth, leftOf, type Left6, type Look6, middleOf, paled, perPixel, type PhotoJob, raysParts, rayValues, showsLifted, spaceValues, threaded, type V3, withParts } from './galaxy6-photo.ts';
import { AROUND_FEW_FS, AROUND_PROGRAM } from './galaxy6-around.ts';
import { liftKind, threadValues } from './galaxy6-lifted.ts';
import { EXT, type Make6 } from './galaxy6-settings.ts';
import { SKY_FEW_FS, SKY_FS, SKY_VS } from './galaxy6-photo-sky.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { skyOf } from './galaxy6-photo-tone.ts';
import { BETWEEN_FS, FACE_FS, FAINT_FS, FLAT_FS, LESS_FS, LOW_FS, MORE_FS, SMOOTH_FS } from './galaxy6-live-light.ts';
import type { By6, Pace6 } from './galaxy6-live-pace.ts';
import { type Dust6, type Faint6, type Goes6, type List6, NONE, starPrograms } from './galaxy6-live-stars.ts';
import { Swift6, swiftPrograms } from './galaxy6-live-tone.ts';
import type { Ready6 } from './galaxy6-ready.ts';
import { exposureAt, follows } from './galaxy6-view-eye.ts';

type Values = Record<string, Value>;
/** The camera of a frame's few rays: each through the middle of one pixel of `bx` by `by`. (A step to the side is so many of the view's pixels: `right` and `up` are as much longer.) */
export function fewOf(e: Eye6, [bx, by]: By6, [x, y]: By6): Eye6 {
  const width = Math.ceil(e.width / bx), height = Math.ceil(e.height / by), [mx, my] = middleOf(e), at = (m: number, o: number, b: number): number => 2 * ((m - o - 0.5) / b + 0.5), by_ = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k];
  return { ...e, width, height, right: by_(e.right, bx), up: by_(e.up, by), part: { x: 0, y: 0, w: at(mx, x, bx), h: at(my, y, by) } };
}
/** How fast more or fewer stars are drawn (magnitudes a second), while the camera moves and once it stands; from the brightest on. */
const DEEPER = 3, SETTLES = 40, FIRST = -7;
/** What a frame is to show: the camera, the dials (its brightness, glow and sky apart: `dials`), how strong the far sky is. */
export interface Asked6 { eye: Eye6; look: Look6; dials: Look6; sky: number }

/** The pictures of a moving view, for one size: all its light; from above, what the dust leaves of what lies behind; its developing. */
interface Own6 { w: number; h: number; points: Pic; through: Pic | null; tone: Swift6 }
/** What its few rays bring, a cell for each: the smooth light, that by its place in the dust's layer, that by its square; from the side besides: the light and all the dust, what is left of what lies behind, the dust before four places, the light less what the dust of each pixel is to tell. */
interface Few6 { w: number; h: number; pics: readonly Pic[] }
/** From the side: the finer pieces laid in one flat map; what of (and, being laid: how many of its rows are). */
interface Flat6 { cells: number; of: readonly unknown[]; pic: Pic; rows: number }
/** How many cells such a map has across: so many for a whole view, up to so many for a nearer one, whose rays lie closer (nearer still the pieces themselves are read); a cell for so much of the way from one ray to the next. So many of its rows' cells are laid in a frame while there is another to go on with. */
const FLAT = { least: 512, most: 2048, cell: 0.55, frame: 512 * 512 } as const;
const cellsFor = (e: Eye6, by: By6): number => { const n = FLAT.least * 2 ** Math.max(Math.round(Math.log2((2 * EXT) / (FLAT.cell * by[0] * perPixel(e) * FLAT.least))), 0); return n > FLAT.most ? 0 : n; };
const flatOf = (h: Held6): readonly unknown[] => [h.gas, h.near?.of, h.near?.fine, h.near?.under];
const alike = (a: readonly unknown[], b: readonly unknown[]): boolean => a.every((v, i) => v === b[i]);

/** From 0 at a to 1 at b, softly. */
const soft = (a: number, b: number, x: number): number => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
/** How much of the finest dust of a view from aslant is told by what each pixel's own ray meets of it at the layer: all of it as steep as this (how much a step along the view goes up or down), none as flat as that. */
const TOLD = [0.07, 0.2] as const, muchOf = (e: Eye6): number => { return soft(TOLD[0], TOLD[1], Math.abs(e.forward[2])); };
const SIDE = LOW_FS(true), SIDE_NEAR = LOW_FS(false);
/** The programs of a frame's light. */
const smoothText = (h: Held6): string => withParts(SMOOTH_FS, raysParts(h)), faceText = (h: Held6, fs = FACE_FS): string => withParts(fs, raysParts(h)), flatText = (h: Held6): string => withParts(FLAT_FS, raysParts(h));
const lowText = (h: Held6, lifted: 'moving' | null, flat: boolean): string => withParts(flat ? SIDE : SIDE_NEAR, raysParts(h, lifted, true));

/** The stars a frame draws one by one: from which list, how faint they go. */
export function starsOf(r: Ready6, h: Held6, e: Eye6, look: Look6, p: Pace6): { list: List6 | null; to: Goes6 } {
  const list = r.faint || !(look.stars > 0) ? null : r.lists.of(e), most = list?.within(p.stars) ?? { old: NONE, young: NONE }; return { list, to: { old: Math.min(most.old, deepIn(h, e).old), young: most.young } };
}
/** How much of the faint stars' picture another view has: magnified far they would be large and dull, made small there are more to a pixel than one sees; one from much flatter would show them drawn out into strokes. */
export const faintly = (e: Eye6, of: Eye6): number => { const by = perPixel(e) / perPixel(of), steep = Math.abs(e.forward[2] / of.forward[2]); return (by < 1 ? soft(0.16, 0.45, by) : (1 - soft(2, 4, by)) / by) * (steep > 1 ? 1 - soft(1.4, 2.4, steep) : Math.sqrt(steep)) * soft(0.08, 0.14, Math.abs(e.forward[2])); };

export class Live6 {
  private card: Card6; private own: Own6 | null = null; private few: { above: Few6 | null; side: Few6 | null } = { above: null, side: null }; private flat: Flat6 | null = null; private next: Flat6 | null = null;
  private goes: Goes6 = { old: NONE, young: NONE }; private first = true;
  constructor(card: Card6) { this.card = card; }
  /** A movement begins: at once with all the stars there is time for. */
  begins(): void { this.first = true; }
  private fewFor(way: 'above' | 'side', { width: w, height: h }: Eye6): readonly Pic[] {
    const { card } = this, had = this.few[way], pic = (): Pic => card.pic(w, h, card.gl.RGBA16F, true); if (had?.w === w && had.h === h) return had.pics;
    if (had) card.free(...had.pics); return (this.few[way] = { w, h, pics: Array.from({ length: way === 'side' ? 7 : 3 }, pic) }).pics;
  }
  private ownFor({ width: w, height: h }: Eye6): Own6 {
    const { card } = this, o = this.own; if (o?.w === w && o.h === h) return o; this.freeOwn();
    return (this.own = { w, h, points: card.pic(w, h, card.gl.RGBA16F, true), through: null, tone: new Swift6(card, w, h) });
  }
  private pass(fs: string, values: Values, weight: number, a: Pic, ...more: Pic[]): PhotoJob {
    const { card } = this, { gl } = card; return { kind: 'tone', units: a.w * a.h, step: a.w * a.h, weight, ready: () => card.ahead(WHOLE_VS, fs), draw: () => { const p = card.program(WHOLE_VS, fs); if (more.length) intoBoth(card, a, ...more); else { card.into(a); gl.disable(gl.BLEND); } card.use(p, values); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
  }
  /** Seen from above: the smooth light by few rays, the dust and what glows in it for every pixel. */
  private above(h: Held6, e: Eye6, look: Look6, left: Left6, p: Pace6): { light: PhotoJob[]; dust: Dust6; through: Pic; few: null } {
    const by = p.above, at: By6 = [by[0] >> 1, by[1] >> 1], few = fewOf(e, by, at), [m0, m1, m2] = this.fewFor('above', few), own = this.ownFor(e), through = (own.through ??= this.card.pic(e.width, e.height, this.card.gl.RGBA8, true));
    return { light: [
      this.pass(smoothText(h), { ...rayValues(this.card, h, few, look, left, { shift: 0.5 }), u_long: p.long[0] }, 60, m0, m1, m2),
      this.pass(faceText(h), { ...rayValues(this.card, h, e, look, left), u_m0: m0, u_m1: m1, u_m2: m2, u_few: [at[0] + 0.5, at[1] + 0.5, ...by] }, 30, own.points, through),
    ], dust: { through, below: e.forward[2] > 0 }, through, few: null };
  }
  /** Seen from the side: rays closer to one another, all the way through the dust. */
  private side(h: Held6, e: Eye6, look: Look6, left: Left6, p: Pace6, lifted: 'moving' | null): { light: PhotoJob[]; dust: Dust6; through: Pic; few: readonly [number, number, number, number] } {
    const { card } = this, by = p.side, at: By6 = [by[0] >> 1, by[1] >> 1], few = fewOf(e, by, at), [light, through, before, m0, m1, m2, less] = this.fewFor('side', few), much = muchOf(e), told = { u_light: light, u_m0: m0, u_m1: m1, u_m2: m2, u_much: much }, own = this.ownFor(e), u_few = [at[0] + 0.5, at[1] + 0.5, ...by] as const, wide = 2 * perPixel(e);
    let cells = cellsFor(e, by); if (!cells && !card.ahead(WHOLE_VS, lowText(h, lifted, false))) cells = FLAT.most; const map = cells ? this.flatFor(h, e, look, cells) : null;
    return { light: [
      ...(map?.jobs ?? []), this.pass(lowText(h, lifted, !!map), { ...rayValues(card, h, few, look, left, { shift: 0.5, lifted, wide }), ...(lifted && threaded(h) ? threadValues(h.lifted!, wide) : {}), ...(map ? { u_flat: map.pic } : {}), u_long: p.long[1] }, 200, light, through, before, m0, m1, m2),
      ...(much > 0 ? [this.pass(faceText(h, LESS_FS), { ...rayValues(card, h, few, look, left), ...told }, 30, less), this.pass(faceText(h, MORE_FS), { ...rayValues(card, h, e, look, left), ...told, u_less: less, u_few }, 36, own.points)] : [this.pass(BETWEEN_FS, { u_light: light, u_few }, 6, own.points)]),
    ], dust: { before, met: light, few: u_few }, through, few: u_few };
  }
  /** The flat map for a view, and what is to be laid of it in this frame (while there is another one, a part at a time: a large one takes as long as a frame may). */
  private flatFor(h: Held6, e: Eye6, look: Look6, cells: number): { pic: Pic; jobs: PhotoJob[] } {
    const { card } = this, { gl } = card, of = flatOf(h), now = this.flat; if (now?.cells === cells && alike(now.of, of)) { this.letNext(); return { pic: now.pic, jobs: [] }; }
    if (this.next && (this.next.cells !== cells || !alike(this.next.of, of))) this.letNext(); if (now && now.of[0] !== of[0]) { card.free(now.pic); this.flat = null; }
    const on = (this.next ??= { cells, of, pic: card.pic(cells, cells, gl.RGBA16F, true), rows: 0 }), from = on.rows, rows = this.flat ? Math.min(Math.ceil(FLAT.frame / cells), cells - from) : cells - from, whole = this.pass(flatText(h), { ...spaceValues(h, e, look), u_cells: cells }, 60, on.pic); on.rows += rows;
    const jobs: PhotoJob[] = [{ ...whole, units: cells * rows, step: cells * rows, draw: () => { card.into(on.pic); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, from, cells, rows); const p = card.program(WHOLE_VS, flatText(h)); gl.disable(gl.BLEND); card.use(p, { ...spaceValues(h, e, look), u_cells: cells }); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); } }];
    if (on.rows >= cells) { card.free(this.flat?.pic); this.flat = on; this.next = null; } return { pic: this.flat!.pic, jobs };
  }
  private letNext(): void { this.card.free(this.next?.pic); this.next = null; }
  /** The stars too faint for that, laid over it from the picture there is of them. */
  private faint(f: Faint6 | null, e: Eye6, through: Pic, few: readonly [number, number, number, number] | null, dust: Value, into: Pic): PhotoJob[] {
    const { card } = this, { gl } = card, much = f ? faintly(e, f.eye) : 0, u_to = much > 0 ? follows(e, f!.eye) : null; if (!f || !u_to) return []; const fs = FAINT_FS(!!few), values: Values = { u_faint: f.pic, u_mean: f.mean, u_to, u_much: much, u_below: e.forward[2] > 0, ...(few ? { u_light: through, u_few: few, u_dust: dust } : { u_through: through }) };
    return [{ ...this.pass(fs, values, 6, into), draw: () => { card.into(into); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); const p = card.program(WHOLE_VS, fs); card.use(p, values); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); } }];
  }
  /** All the work of a frame, developed into `into`. `dt`: how long after the last (ms); `trial`: nobody will see it; `stands`: the camera does. */
  frame(r: Ready6, w: Asked6, p: Pace6, dt: number, into: Pic, trial = false, stands = false): PhotoJob[] {
    const { card } = this, { eye: e, look, dials } = w, h = r.heldFor(e, perPixel(e), r.h), side = showsLifted(e), lifted = side && h.lifted ? 'moving' : null, { list, to: all } = starsOf(r, h, e, look, p), dim = list && r.lists.faint;
    // (more or fewer stars come in or go softly, the faintest first)
    const to: Goes6 = dim ? { old: Math.min(all.old, dim.from.old), young: Math.min(all.young, dim.from.young) } : all, step = ((stands ? SETTLES : DEEPER) * dt) / 1000, near = (v: number, m: number): number => (m <= NONE ? NONE : v <= NONE ? Math.min(FIRST, m) : v + Math.min(Math.max(m - v, -step), step)), goes = (this.goes = this.first || trial ? to : { old: near(this.goes.old, to.old), young: near(this.goes.young, to.young) }); this.first = false;
    const left = list ? list.left(goes, look.stars, h.faintest) : allHaze(h), set = exposureAt(r.meter, e), { light, dust, through, few } = side ? this.side(h, e, look, left, p, lifted) : this.above(h, e, look, left, p), { points, tone } = this.own!, sky = w.sky * skyOf(dials, set.level, h.facts.unit);
    return [
      ...light, ...this.faint(dim, e, 'met' in dust ? dust.met : through, few, spaceValues(h, e, look).u_dust, points), ...(list ? r.lists.draw(list, h, e, look, goes, dust, points) : []), ...aroundJobs(card, h, e, through, points, 1 / p.scale, few), ...(sky > 0 ? [r.sky.draw(e, through, sky, points, p.scale, few)] : []),
      ...tone.develop(points, dials, h.facts, set, p.scale, into),
    ];
  }
  private freeOwn(): void { const o = this.own; if (o) { this.card.free(o.points, o.through); o.tone.free(); } this.own = null; }
  free(): void { const { above, side } = this.few; this.freeOwn(); this.letNext(); this.card.free(...(above?.pics ?? []), ...(side?.pics ?? []), this.flat?.pic); this.few = { above: null, side: null }; this.flat = null; }
}
/** No star is drawn: the haze has all their light. */
const allHaze = (h: Held6): Left6 => leftOf({ old: NONE, aged: NONE, young: h.faintest }, 0, h.facts.thrown);
/** Of which kind a moving view is, by its programs. */
export const liveKind = (h: Held6, side: boolean, lifted: 'moving' | null): string => `${side ? 'side' : 'above'} ${raysParts(h, lifted, true)}${paled(h.facts.unit)}${h.facts.own?.around ? 'around' : ''}`;
/** The programs a moving view of a galaxy asks for, to be begun before they are: a card takes up to a second over one. */
export const livePrograms = (h: Held6, side: boolean, lifted: 'moving' | null, stars = true): Array<readonly [string, string]> => [
  ...(side ? [flatText(h), lowText(h, lifted, true), faceText(h, LESS_FS), faceText(h, MORE_FS), BETWEEN_FS] : [smoothText(h), faceText(h)]).map((fs) => [WHOLE_VS, fs] as const), ...(stars ? [...starPrograms(h, side), [WHOLE_VS, FAINT_FS(side)] as const] : []), ...(h.facts.own?.around ? [side ? [AROUND_PROGRAM[0], AROUND_FEW_FS] as const : AROUND_PROGRAM] : []), [SKY_VS, side ? SKY_FEW_FS : SKY_FS], ...swiftPrograms(),
];
/** Those of a galaxy of this plan, before it is made: from afar and with its finer pieces, from above and from the side. */
export const aheadOf = (s: Make6): Array<readonly [string, string]> => [null, {}].flatMap((near) => [true, false].flatMap((side) => livePrograms({ near, tint: s.tints?.list?.length ? {} : null, lifted: { high: 0, ...liftKind(s) }, facts: { unit: s.unit, own: s.own ?? null, sway: s.sheet.sway } } as unknown as Held6, side, side ? 'moving' : null)));
