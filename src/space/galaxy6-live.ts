// Look 6 while the camera moves (D3031, D3033; docs/research/galaxy-look/PLAN.md, step 9): in every frame a true picture of the
// galaxy from where the camera is in it, as the picture at rest has it: made from the galaxy alone, no frame before it asked,
// so that nothing smears or lags. How its light is found: galaxy6-live-light.ts. The stars are drawn in their places, from
// lists laid once. Nothing is counted, measured or waited for: a frame's work is given to the card in one piece.
import type { Card6, Pic, Value } from './galaxy6-card.ts';
import { aroundJobs, deepIn, emptyOf, type Eye6, eyeValues, type Held6, intoBoth, leftOf, type Left6, type Look6, middleOf, paled, perPixel, type PhotoJob, raysParts, rayValues, risenBy, showsLifted, spaceValues, threaded, type V3, withParts } from './galaxy6-photo.ts';
import { AROUND_FEW_FS, AROUND_PROGRAM } from './galaxy6-around.ts';
import { liftKind, threadParts, threadValues } from './galaxy6-lifted.ts';
import { EXT, type Make6 } from './galaxy6-settings.ts';
import { SKY_FEW_FS, SKY_SWIFT_FS, SKY_VS } from './galaxy6-photo-sky.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { skyOf } from './galaxy6-photo-tone.ts';
import { BETWEEN_FS, FACE_FS, FAINT_FS, FLAT_FS, LESS_FS, LIT_FS, MORE_FS, RAISED_FS, SMOOTH_FS, THREE_FS, VEIL_FS } from './galaxy6-live-light.ts';
import { type By6, isNear, type Pace6, raysOf } from './galaxy6-live-pace.ts';
import { type Dust6, type Faint6, faintly, type Goes6, type List6, NONE, soft, starPrograms } from './galaxy6-live-stars.ts';
import { Swift6, swiftPrograms } from './galaxy6-live-tone.ts';
import type { Ready6 } from './galaxy6-ready.ts';
import { exposureAt } from './galaxy6-view-eye.ts';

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
/** What its rays bring, a cell for each: from above the smooth light, that by its place in the dust's layer, that by its square (`above`); before rays through the dust: that light by seven places on the way, and the same three (`lit`); what these rays bring: the light, what is left of what lies behind and all the dust, the dust before four places (`dust`); the light less what the dust of each pixel is to tell, and the dust over the layer (`told`). */
interface Few6 { w: number; h: number; pics: readonly Pic[] }
/** From the side: the finer pieces laid in one flat map; what of (and, being laid: how many of its rows are). */
interface Flat6 { cells: number; of: readonly unknown[]; pic: Pic; rows: number }
/** How many cells such a map has across: so many for a whole view, up to so many for a nearer one, whose rays lie closer (nearer still the pieces themselves are read); a cell for so much of the way from one ray to the next. So many of its rows' cells are laid in a frame while there is another to go on with. */
const FLAT = { least: 512, most: 2048, cell: 0.55, frame: 512 * 512 } as const;
export const cellsFor = (e: Eye6, by: By6): number => { const n = FLAT.least * 2 ** Math.max(Math.round(Math.log2((2 * EXT) / (FLAT.cell * by[0] * perPixel(e) * FLAT.least))), 0); return n > FLAT.most ? 0 : n; };
const flatOf = (h: Held6): readonly unknown[] => [h.gas, h.near?.of, h.near?.fine, h.near?.under];
const alike = (a: readonly unknown[], b: readonly unknown[]): boolean => a.every((v, i) => v === b[i]);

/** How much of the finest dust that rays through it are too far apart to show is told by what each pixel's own ray meets of it at the layer: all of it as steep as this (how much a step along the view goes up or down), none as flat as that. */
const TOLD = [0.25, 0.42] as const, muchOf = (e: Eye6): number => soft(TOLD[0], TOLD[1], Math.abs(e.forward[2]));
const VEIL = [VEIL_FS(true, false), VEIL_FS(true)], VEIL_NEAR = [VEIL_FS(false, false), VEIL_FS(false)], TOLD_FS = [THREE_FS, LESS_FS, MORE_FS];
/** The programs of a frame's light. */
const flatText = (h: Held6): string => withParts(FLAT_FS, raysParts(h)), smoothText = (h: Held6): string => withParts(SMOOTH_FS, raysParts(h)), faceText = (h: Held6, fs = FACE_FS): string => withParts(fs, raysParts(h));
const litText = (h: Held6, lifted: 'moving' | null): string => withParts(LIT_FS, raysParts(h, lifted)), veilTexts = (h: Held6, lifted: 'moving' | null, flat: boolean): string[] => (flat ? VEIL : VEIL_NEAR).map((fs) => withParts(fs, raysParts(h, lifted, true)));

const raisedText = (h: Held6): string => withParts(RAISED_FS, `${h.facts.own ? '#define OWN\n' : ''}#define LIFTED\n${threadParts(h.lifted!)}`);
/** Where among few rays (`few`: so far apart, the first at the pixel `from`) the pixel k + 1/2 of others lies (shares of those pictures' sides: k by the first two numbers, and the last two). */
const among = (few: Eye6, by: By6, from: By6, of: By6, at: By6): number[] => [of[0] / (by[0] * few.width), of[1] / (by[1] * few.height), ((at[0] - from[0] - 0.5 * of[0]) / by[0] + 0.5) / few.width, ((at[1] - from[1] - 0.5 * of[1]) / by[1] + 0.5) / few.height];
/** A box of a picture's pixels: from where, how wide and high. */
type Box = readonly [number, number, number, number];
/** Where the rays of a camera (fewOf) pass so near the heart that they meet its light (four times as far as it is wide, VEIL_FS): null if none does. */
export function heartIn(e: Eye6, wide: number): Box | null {
  const { target: t, right: r, up: u, forward: f, width: w, height: h } = e, dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], far = e.distance - dot(t, f), out = 1.25 * 4 * wide; if (!(far > 2 * out)) return [0, 0, w, h];
  const [mx, my] = middleOf(e), s = e.focal / far, bx = Math.hypot(...r), by = Math.hypot(...u), x = mx - (s * dot(t, r)) / bx ** 2, y = my - (s * dot(t, u)) / by ** 2, rx = (s * out) / bx + 2, ry = (s * out) / by + 2;
  const a = Math.max(Math.floor(x - rx), 0), b = Math.max(Math.floor(y - ry), 0), c = Math.min(Math.ceil(x + rx), w), d = Math.min(Math.ceil(y + ry), h); return c > a && d > b ? [a, b, c - a, d - b] : null;
}
/** The stars a frame draws one by one: from which list, how faint they go. */
export function starsOf(r: Ready6, h: Held6, e: Eye6, look: Look6, p: Pace6): { list: List6 | null; to: Goes6 } {
  const list = r.faint || !(look.stars > 0) ? null : r.lists.of(e), most = list?.within(p.stars) ?? { old: NONE, young: NONE }; return { list, to: { old: Math.min(most.old, deepIn(h, e).old), young: most.young } };
}
/** Several pictures drawn into at once, or all of some one on another: the frame for it is made anew when others stand beside the first than did last time. */
const BY_IT = new WeakMap<Pic, readonly Pic[]>();
function intoThese(card: Card6, a: Pic, others: readonly Pic[]): void {
  const { gl } = card, had = BY_IT.get(a); if (a.both && had && (had.length !== others.length || had.some((p, i) => p !== others[i]))) { gl.deleteFramebuffer(a.both); delete a.both; } BY_IT.set(a, others);
  if (a.apart && !a.both) { const f = (a.both = gl.createFramebuffer()!), all = Array.from({ length: a.deep }, (_, i) => gl.COLOR_ATTACHMENT0 + i); gl.bindFramebuffer(gl.FRAMEBUFFER, f); all.forEach((k, i) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, k, a.tex, 0, i)); gl.drawBuffers(all); }
  intoBoth(card, a, ...others);
}
export class Live6 {
  private card: Card6; private own: Own6 | null = null; private few: Partial<Record<'above' | 'lit' | 'raised' | 'dust' | 'told', Few6>> = {}; private flat: Flat6 | null = null; private next: Flat6 | null = null;
  private goes: Goes6 = { old: NONE, young: NONE }; private first = true;
  constructor(card: Card6) { this.card = card; }
  /** A movement begins: at once with all the stars there is time for. */
  begins(): void { this.first = true; }
  /** So many pictures of a kind for so many rays; `deep`: the first is that many one on another. */
  private fewFor(way: 'above' | 'lit' | 'raised' | 'dust' | 'told', { width: w, height: h }: Eye6, many: number, deep = 0): readonly Pic[] {
    const { card, few } = this, had = few[way], f = card.gl.RGBA16F; if (had?.w === w && had.h === h && had.pics.length === many) return had.pics;
    if (had) card.free(...had.pics); return (few[way] = { w, h, pics: Array.from({ length: many }, (_, i) => (deep && !i ? card.pic(w, h, f, true, null, deep, true) : card.pic(w, h, f, true))) }).pics;
  }
  private ownFor({ width: w, height: h }: Eye6): Own6 {
    const { card } = this, o = this.own; if (o?.w === w && o.h === h) return o; this.freeOwn();
    return (this.own = { w, h, points: card.pic(w, h, card.gl.RGBA16F, true), through: null, tone: new Swift6(card, w, h) });
  }
  private pass(fs: string, values: Values, weight: number, a: Pic, ...more: Pic[]): PhotoJob {
    const { card } = this, { gl } = card; return { kind: 'tone', units: a.w * a.h, step: a.w * a.h, weight, ready: () => card.ahead(WHOLE_VS, fs), draw: () => { const p = card.program(WHOLE_VS, fs); if (a.apart || more.length) intoThese(card, a, more); else { card.into(a); gl.disable(gl.BLEND); } card.use(p, values); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
  }
  /** From above: the smooth light by few rays, the dust and what glows in it for every pixel. */
  private above(h: Held6, e: Eye6, look: Look6, left: Left6, p: Pace6): { light: PhotoJob[]; dust: Dust6; through: Pic; few: null } {
    const by = p.above, at: By6 = [by[0] >> 1, by[1] >> 1], few = fewOf(e, by, at), [m0, m1, m2] = this.fewFor('above', few, 3), own = this.ownFor(e), through = (own.through ??= this.card.pic(e.width, e.height, this.card.gl.RGBA8, true));
    return { light: [
      this.pass(smoothText(h), { ...rayValues(this.card, h, few, look, left, { shift: 0.5 }), u_long: 1 }, 60, m0, m1, m2),
      this.pass(faceText(h), { ...rayValues(this.card, h, e, look, left), u_m0: m0, u_m1: m1, u_m2: m2, u_few: [at[0] + 0.5, at[1] + 0.5, ...by] }, 30, own.points, through),
    ], dust: { through, below: e.forward[2] > 0 }, through, few: null };
  }
  /**
   * From the side, and from above where there is the time: the smooth light by few rays, seven places along each; then rays close to one another (`by`), all the way through the dust. From near, where the dust is finer than
   * these lie apart, each pixel tells the rest (LESS_FS, MORE_FS), unless the view is a low one.
   */
  private dusty(h: Held6, e: Eye6, look: Look6, left: Left6, p: Pace6, by: By6, lifted: 'moving' | null): { light: PhotoJob[]; dust: Dust6; through: Pic; few: readonly [number, number, number, number] } {
    const { card } = this, own = this.ownFor(e), all = by[0] * by[1] === 1, at: By6 = [by[0] >> 1, by[1] >> 1], rays = fewOf(e, by, at), u_few = [at[0] + 0.5, at[1] + 0.5, ...by] as const, low = showsLifted(e), wide = Math.sqrt(by[0] * by[1]) * perPixel(e), there = (all: ReadonlyArray<string>): boolean => all.map((fs) => card.ahead(WHOLE_VS, fs)).every((ok) => ok);
    let cells = cellsFor(e, by); if (!cells && !there(veilTexts(h, lifted, false))) cells = FLAT.most; const map = cells ? this.flatFor(h, e, look, cells) : null, much = all || !isNear(e) ? 0 : muchOf(e), tells = much > 0 && there(TOLD_FS.map((fs) => faceText(h, fs)));
    const lb = p.lit[low ? 1 : 0], la: By6 = [lb[0] >> 1, lb[1] >> 1], smooth = fewOf(e, lb, la), [lit, m0, m1, m2] = this.fewFor('lit', smooth, 4, 8), u_lay = among(smooth, lb, la, by, at), [through, before, light = own.points] = this.fewFor('dust', rays, all ? 2 : 3);
    const raised = lifted && threaded(h) ? this.raised(h, e, look, left, p, by, at) : { jobs: [], values: {} }, values: Values = { ...rayValues(card, h, rays, look, left, { shift: 0.5, lifted, wide }), ...raised.values, ...(map ? { u_flat: map.pic } : {}), u_long: p.long[1], u_pixel: perPixel(e), u_lit: lit, u_lay };
    // (the heart's light lies within the dust as well: the rays that come near it have a program of their own, in a box round it)
    const [without, with_] = veilTexts(h, lifted, !!map), box = heartIn(rays, h.facts.heart[1]), most = box && box[2] * box[3] > 0.5 * rays.width * rays.height, light_: PhotoJob[] = [this.pass(litText(h, lifted), { ...rayValues(card, h, smooth, look, left, { shift: 0.5, lifted }), u_long: low ? p.long[0] : 1 }, 60, lit), ...raised.jobs, ...(most ? [] : [this.pass(without, values, 200, light, through, before)]), ...(box ? [this.within(most ? null : box, this.pass(with_, values, 200, light, through, before))] : [])];
    if (tells) {
      const [less, high] = this.fewFor('told', rays, 2), told = { u_rays: light, u_through: through, u_m0: m0, u_m1: m1, u_m2: m2, u_lay, u_few, u_much: much };
      light_.push(this.pass(faceText(h, THREE_FS), { ...rayValues(card, h, smooth, look, left), u_lit: lit }, 20, m0, m1, m2), this.pass(faceText(h, LESS_FS), { ...rayValues(card, h, rays, look, left), ...told }, 30, less, high), this.pass(faceText(h, MORE_FS), { ...rayValues(card, h, e, look, left), ...told, u_told: less, u_high: high }, 36, own.points));
    } else if (!all) light_.push(this.pass(BETWEEN_FS, { u_light: light, u_few }, 6, own.points));
    return { light: [...(map?.jobs ?? []), ...light_], dust: { before, met: through, few: u_few }, through, few: u_few };
  }
  /** A piece of work in a box of its picture alone (x, y, wide, high; null: all of it). */
  private within(box: Box | null, job: PhotoJob): PhotoJob { const { gl } = this.card; return box ? { ...job, draw: (a, n) => { gl.enable(gl.SCISSOR_TEST); gl.scissor(...box); try { job.draw(a, n); } finally { gl.disable(gl.SCISSOR_TEST); } } } : job; }
  /** The raised gas (RAISED_FS) by rays of its own, and how those through the dust (`of`, the first at the pixel `at`) read it. */
  private raised(h: Held6, e: Eye6, look: Look6, left: Left6, p: Pace6, of: By6, at: By6): { jobs: PhotoJob[]; values: Values } {
    const by = p.raised, from: By6 = [by[0] >> 1, by[1] >> 1], few = fewOf(e, by, from), wide = Math.sqrt(by[0] * by[1]) * perPixel(e), [a, b, c, d] = this.fewFor('raised', few, 4);
    return { jobs: [this.pass(raisedText(h), { ...rayValues(this.card, h, few, look, left, { lifted: 'moving', wide }), ...threadValues(h.lifted!, wide), u_look: p.look }, 60, a, b, c, d)], values: { u_raisedA: a, u_raisedB: b, u_raisedC: c, u_raisedD: d, u_raisedAt: among(few, by, from, of, at) } };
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
  /** The stars too faint for that, laid over it from a picture there is of them (so much of it). */
  private faint(h: Held6, f: Faint6, share: number, e: Eye6, look: Look6, through: Pic, few: readonly [number, number, number, number] | null, into: Pic): PhotoJob[] {
    const { card } = this, { gl } = card, much = share * faintly(e, f.eye), fs = faintText(h, !!few); if (!(much > 0)) return []; const values: Values = { ...spaceValues(h, e, look), ...eyeValues(e), ...laidFor(f.eye), u_rise: risenBy(h, e), u_faint: f.pic, u_mean: f.mean, u_much: much, u_below: e.forward[2] > 0, ...(few ? { u_light: through, u_few: few } : { u_through: through }) };
    return [{ ...this.pass(fs, values, 6, into), draw: () => { card.into(into); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); const p = card.program(WHOLE_VS, fs); card.use(p, values); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); } }];
  }
  /** All the work of a frame, developed into `into`. `dt`: how long after the last (ms); `trial`: nobody will see it; `stands`: the camera does. */
  frame(r: Ready6, w: Asked6, p: Pace6, dt: number, into: Pic, trial = false, stands = false): PhotoJob[] {
    const { card } = this, { eye: e, look, dials } = w, h = r.heldFor(e, perPixel(e), r.h), side = showsLifted(e), lifted = side && h.lifted ? 'moving' : null, by = raysOf(e, p, side), rays = side || (by && this.may(h)) ? by : null, { list, to: all } = starsOf(r, h, e, look, p), dim = list && r.lists.faint;
    // (more or fewer stars come in or go softly, the faintest first)
    const to: Goes6 = dim ? { old: Math.min(all.old, dim.from.old), young: Math.min(all.young, dim.from.young) } : all, step = ((stands ? SETTLES : DEEPER) * dt) / 1000, near = (v: number, m: number): number => (m <= NONE ? NONE : v <= NONE ? Math.min(FIRST, m) : v + Math.min(Math.max(m - v, -step), step)), goes = (this.goes = this.first || trial ? to : { old: near(this.goes.old, to.old), young: near(this.goes.young, to.young) }); this.first = false;
    const left = list ? list.left(goes, look.stars, h.faintest) : allHaze(h), set = exposureAt(r.meter, e), { light, dust, through, few } = rays ? this.dusty(h, e, look, left, p, rays, lifted) : this.above(h, e, look, left, p), { points, tone } = this.own!, sky = w.sky * skyOf(dials, set.level, h.facts.unit);
    return [
      ...light, ...(dim ? r.lists.faints(trial ? 0 : dt) : []).flatMap(([f, share]) => this.faint(h, f, share, e, look, 'met' in dust ? dust.met : through, few, points)), ...(list ? r.lists.draw(list, h, e, look, goes, dust, points) : []), ...aroundJobs(card, h, e, through, points, 1 / p.scale, few), ...(sky > 0 ? [r.sky.draw(e, through, sky, points, p.scale, few, true)] : []),
      ...tone.develop(points, dials, h.facts, set, p.scale, into),
    ];
  }
  private freeOwn(): void { const o = this.own; if (o) { this.card.free(o.points, o.through); o.tone.free(); } this.own = null; }
  /** Whether the programs for rays through the dust from above are there; else they are begun (a card has seldom the time for such rays: no view waits for them). */
  private may(h: Held6): boolean { return [...dustyPrograms(h, null), ...starPrograms(h, true), [WHOLE_VS, faintText(h, true)] as const, [SKY_VS, SKY_FEW_FS] as const, ...(h.facts.own?.around ? [[AROUND_PROGRAM[0], AROUND_FEW_FS] as const] : [])].map(([vs, fs]) => this.card.ahead(vs, fs)).every((ok) => ok); }
  free(): void { this.freeOwn(); this.letNext(); this.card.free(...Object.values(this.few).flatMap((f) => f.pics), this.flat?.pic); this.few = {}; this.flat = null; }
}
/** No star is drawn: the haze has all their light. */
const allHaze = (h: Held6): Left6 => leftOf({ old: NONE, aged: NONE, young: h.faintest }, 0, h.facts.thrown);
/** Of which kind a moving view is, by its programs. */
export const liveKind = (h: Held6, side: boolean, lifted: 'moving' | null): string => `${side ? 'side' : 'above'} ${raysParts(h, lifted, true)}${paled(h.facts.unit)}${h.facts.own?.around ? 'around' : ''}`;
/** The faint stars' program: from the side the disc rises and sinks. */
const faintText = (h: Held6, side: boolean): string => withParts(FAINT_FS(side), `${h.facts.own ? '#define OWN\n' : ''}${side ? '#define LIFTED\n' : ''}`);
/** Where in the picture laid for a camera a place of space lies (FAINT_FS: u_of p + u_from; shares of its sides, times how far away it is). */
const laidFor = (e: Eye6): Values => {
  const [x, y] = middleOf(e), { right: r, up: u, forward: f, target: t, focal: s } = e, dot = (a: V3): number => a[0] * t[0] + a[1] * t[1] + a[2] * t[2], far = e.distance - dot(f);
  return { u_of: [0, 1, 2].flatMap((i) => [(x * f[i] + s * r[i]) / e.width, (y * f[i] + s * u[i]) / e.height, f[i]]), u_from: [(x * far - s * dot(r)) / e.width, (y * far - s * dot(u)) / e.height, far] };
};
/** The programs of rays through the dust. */
const dustyPrograms = (h: Held6, lifted: 'moving' | null): Array<readonly [string, string]> => [flatText(h), litText(h, lifted), ...(lifted && threaded(h) ? [raisedText(h)] : []), ...veilTexts(h, lifted, true), BETWEEN_FS].map((fs) => [WHOLE_VS, fs] as const);
/** The programs a moving view of a galaxy asks for, to be begun before they are: a card takes up to a second over one. */
export const livePrograms = (h: Held6, side: boolean, lifted: 'moving' | null, stars = true): Array<readonly [string, string]> => [
  ...(side ? dustyPrograms(h, lifted) : [smoothText(h), faceText(h)].map((fs) => [WHOLE_VS, fs] as const)), ...(stars ? [...starPrograms(h, side), [WHOLE_VS, faintText(h, side)] as const] : []), ...(h.facts.own?.around ? [side ? [AROUND_PROGRAM[0], AROUND_FEW_FS] as const : AROUND_PROGRAM] : []), [SKY_VS, side ? SKY_FEW_FS : SKY_SWIFT_FS], ...swiftPrograms(),
];
/** Those of a galaxy of this plan, before it is made: from afar and with its finer pieces, from above and from the side. */
export const aheadOf = (s: Make6): Array<readonly [string, string]> => [null, {}].flatMap((near) => [true, false].flatMap((side) => livePrograms({ near, tint: s.tints?.list?.length ? {} : null, lifted: { high: 0, ...liftKind(s) }, facts: { unit: s.unit, own: s.own ?? null, sway: s.sheet.sway } } as unknown as Held6, side, side ? 'moving' : null)));
