// Look 6 while the camera moves (D3031; docs/research/galaxy-look/PLAN.md, step 9): a true picture of the galaxy in every
// frame, from where the camera is in it. Its rays stand some pixels apart, each frame's between those of the frames before;
// what these saw is taken over, each thing from where it lies in space, and set right by what the new rays see. The stars
// are drawn in their places, from lists laid once. Nothing is counted, measured or waited for: a frame's work is given to the
// card in one piece.
import type { Card6, Pic } from './galaxy6-card.ts';
import { aroundJobs, deepIn, type Eye6, type Held6, intoBoth, leftOf, type Left6, type Look6, middleOf, perPixel, type PhotoJob, type PhotoKind, raysJob, raysText, showsLifted, type V3 } from './galaxy6-photo.ts';
import { AROUND_FEW_FS, AROUND_PROGRAM } from './galaxy6-around.ts';
import { SKY_FEW_FS, SKY_VS } from './galaxy6-photo-sky.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { skyOf } from './galaxy6-photo-tone.ts';
import { CARRIED_FS, DEEP_FS, EVEN_FS, MORE_FS } from './galaxy6-live-glsl.ts';
import { type Goes6, type List6, NONE, starPrograms } from './galaxy6-live-stars.ts';
import type { Frame6, Ready6 } from './galaxy6-ready.ts';
import { exposureAt } from './galaxy6-view-eye.ts';

/** How a moving view's frame is made: how large (each way, of the picture at rest), how many of its pixels its rays stand apart (across, and up and down), how many single stars it has at the most. */
export type By6 = readonly [number, number];
export interface Pace6 { scale: number; by: By6; stars: number }
/** From the finest on. */
export const PACES: readonly Pace6[] = [
  { scale: 1, by: [2, 2], stars: 2e6 }, { scale: 1, by: [3, 3], stars: 2e6 }, { scale: 1, by: (globalThis as any).LIVE?.by ?? [4, 4], stars: (globalThis as any).LIVE?.most ?? 2e6 }, { scale: 1, by: [4, 4], stars: 1e6 },
  { scale: 0.8, by: [4, 4], stars: 1e6 }, { scale: 0.66, by: [4, 4], stars: 5e5 }, { scale: 0.5, by: [4, 4], stars: 2.5e5 }, { scale: 0.36, by: [4, 4], stars: 2.5e5 },
];
/** What a frame costs the smallest of Apple's cards (ms; counted, docs/research/galaxy-look/b9): a ray, a star, a pixel of all the rest. How fast another is, is seen as it goes. */
const RAY = 17e-6, STAR = 2.5e-6, PIXEL = 2.2e-6, ANYWAY = 0.6;
export const costOf = (e: Eye6, p: Pace6, stars: number): number => { const n = e.width * e.height * p.scale ** 2; return ANYWAY + (n / (p.by[0] * p.by[1])) * RAY + Math.min(stars, p.stars) * STAR + n * PIXEL; };

const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Which pixel of each block of so many by so many a frame's rays go through, one frame after another: always the one farthest from those before (the blocks lie side by side). */
const orders = new Map<string, By6[]>();
export function turnsOf([w, h]: By6): By6[] {
  const key = `${w},${h}`, had = orders.get(key); if (had) return had;
  const all = Array.from({ length: w * h }, (_, i): By6 => [i % w, Math.floor(i / w)]), out = [all.shift()!], apart = (a: By6, b: By6): number => { const x = Math.abs(a[0] - b[0]), y = Math.abs(a[1] - b[1]); return Math.min(x, w - x) ** 2 + Math.min(y, h - y) ** 2; };
  while (all.length) { let best = 0, most = -1; all.forEach((c, i) => { const m = Math.min(...out.map((o) => apart(o, c))) + 0.01 * apart(out.at(-1)!, c); if (m > most) { most = m; best = i; } }); out.push(...all.splice(best, 1)); }
  orders.set(key, out); return out;
}
/** The camera of a frame's few rays: each through the middle of one pixel of `bx` by `by`. (A step to the side is so many of the view's pixels: `right` and `up` are as much longer.) */
export function fewOf(e: Eye6, [bx, by]: By6, [x, y]: By6): Eye6 {
  const width = Math.ceil(e.width / bx), height = Math.ceil(e.height / by), [mx, my] = middleOf(e), at = (m: number, o: number, b: number): number => 2 * ((m - o - 0.5) / b + 0.5), by_ = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k];
  return { ...e, width, height, right: by_(e.right, bx), up: by_(e.up, by), part: { x: 0, y: 0, w: at(mx, x, bx), h: at(my, y, by) } };
}
/** From one camera to another, as the programs take it. */
export function backTo(now: Eye6, was: Eye6): Record<string, number | readonly number[]> {
  const a = [was.right, was.up, was.forward], off = now.target.map((v, i) => v - was.target[i]) as unknown as V3;
  return { u_middle: middleOf(now), u_focal: now.focal, u_distance: now.distance, u_wasMiddle: middleOf(was), u_wasSize: [was.width, was.height], u_wasFocal: was.focal, u_wasDistance: was.distance, u_turn: [now.right, now.up, now.forward].flatMap((v) => a.map((r) => dot(r, v))), u_moved: a.map((r) => dot(r, off)) };
}
/** How far (pixels of the frame before) what lies there may have moved apart until it is no longer taken over; how evenly the new rays' word is spread; between what shares of what the rays see it stays. */
const LOOSE = (globalThis as any).LIVE?.loose ?? 3, EVEN = (globalThis as any).LIVE?.even ?? 0.4, WITHIN = [(globalThis as any).LIVE?.low ?? 0.4, (globalThis as any).LIVE?.high ?? 2.5] as const;
/** How fast more or fewer stars are drawn (magnitudes a second), from the brightest on. */
const DEEPER = 3, FIRST = -7;

/** A frame's smooth light, and the camera it was seen by. */
export interface Lit6 { pic: Pic; eye: Eye6 }
/** What a frame is to show: the camera, the dials (its brightness, glow and sky apart: `dials`), how strong the far sky is. */
export interface Asked6 { eye: Eye6; look: Look6; dials: Look6; sky: number }

export class Live6 {
  /** What the last frame saw. */
  was: Lit6 | null = null;
  private card: Card6; private lit: [Pic, Pic] | null = null; private beside: Pic | null = null; private few: { light: Pic; through: Pic; met: Pic; deep: Pic; more: Pic; even: Pic; before: Pic | null; by: string } | null = null; private none: Pic | null = null;
  private n = 0; private goes: Goes6 = { old: NONE, young: NONE };
  constructor(card: Card6) { this.card = card; }
  /** How deep what one saw in the last frame lies, a cell for every ray. */
  get deep(): Pic | null { return this.few?.deep ?? null; }
  /** The smooth light of a frame, into `was` and besides into `also`. */
  private light(h: Held6, e: Eye6, look: Look6, left: Left6, by: By6, turn: By6, also: Pic, o: { lifted: 'moving' | null; soft: boolean }): PhotoJob[] {
    const { card } = this, { gl } = card, few = fewOf(e, by, turn), w = few.width, hi = few.height, was = this.was, as = `${by} ${o.lifted}`;
    if (this.few?.by !== as || this.few.light.w !== w || this.few.light.h !== hi) { this.freeFew(); this.few = { light: card.pic(w, hi, gl.RGBA16F, true), through: card.pic(w, hi, gl.RGBA8, true), met: card.pic(w, hi, gl.RGBA16F, true), deep: card.pic(w, hi, gl.RGBA16F, true), more: card.pic(w, hi, gl.RGBA16F, true), even: card.pic(w, hi, gl.RGBA16F, true), before: o.lifted ? card.pic(w, hi, gl.RGBA16F, true) : null, by: as }; }
    if (this.lit?.[0].w !== e.width || this.lit[0].h !== e.height) { for (const p of this.lit ?? []) if (p !== was?.pic) card.free(p); this.lit = [card.pic(e.width, e.height, gl.RGBA16F, true), card.pic(e.width, e.height, gl.RGBA16F, true)]; }
    // (the frame two pictures are drawn into at once is kept with the first of them)
    else if (this.beside !== also) for (const p of this.lit) if (p.both) { gl.deleteFramebuffer(p.both); p.both = undefined; }
    this.beside = also;
    const f = this.few, lit = this.lit, into = lit[lit[0] === was?.pic ? 1 : 0], gone = was && !lit.includes(was.pic) && this.mine === was.pic ? was.pic : null, back = { ...backTo(e, was?.eye ?? e), u_deep: f.deep, u_was: was?.pic ?? f.light, ...(was ? {} : { u_wasSize: [0, 0] }), u_off: [turn[0] + 0.5, turn[1] + 0.5], u_by: by, u_loose: LOOSE, u_within: WITHIN };
    this.was = { pic: into, eye: e }; this.mine = into;
    const last = card.pass<PhotoKind>('tone', into, WHOLE_VS, CARRIED_FS, () => ({ ...back, u_light: f.light, u_more: f.more, u_even: f.even }), 9);
    return [
      raysJob(card, h, few, look, left, { light: f.light, through: f.through, deep: f.met, ...(f.before ? { before: f.before } : {}) }, { shift: (0.618034 * this.n) % 1, lifted: o.lifted, soft: o.soft, wide: perPixel(e) }),
      card.pass<PhotoKind>('tone', f.deep, WHOLE_VS, DEEP_FS, () => ({ ...back, u_deep: f.met, u_right: e.right, u_up: e.up, u_forward: e.forward, u_target: e.target }), 25),
      card.pass<PhotoKind>('tone', f.more, WHOLE_VS, MORE_FS, () => ({ ...back, u_light: f.light }), 7), card.pass<PhotoKind>('tone', f.even, WHOLE_VS, EVEN_FS, () => ({ u_more: f.more, u_even: EVEN }), 25),
      { ...last, draw: () => {
        const p = card.program(WHOLE_VS, CARRIED_FS); intoBoth(card, into, also); card.use(p, { ...back, u_light: f.light, u_more: f.more, u_even: f.even }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); card.free(gone);
      } },
    ];
  }
  /** The last picture of its own it drew into (what it took over at first may be another's). */
  private mine: Pic | null = null;
  private hollow: WebGLVertexArrayObject | null = null;
  private get empty(): WebGLVertexArrayObject { return (this.hollow ??= this.card.gl.createVertexArray()!); }
  /** All the work of a frame, developed into `into`. `list`: the stars to draw it from; `dt`: how long after the last (ms). */
  frame(r: Ready6, f: Frame6, w: Asked6, p: Pace6, dt: number, into: Pic): PhotoJob[] {
    const { card } = this, { eye: e, look, dials } = w, h = r.heldFor(e, perPixel(e), r.h), lifted = showsLifted(e) && h.lifted ? 'moving' : null, lists = r.faint || !(look.stars > 0) ? null : r.lists, list: List6 | null = lists?.of(e) ?? null;
    const to = list?.within(p.stars) ?? { old: NONE, young: NONE }, by_ = (DEEPER * dt) / 1000, had = this.goes, near = (v: number, w: number): number => (w <= NONE ? NONE : v <= NONE ? Math.min(FIRST, w) : v + Math.min(Math.max(w - v, -by_), by_)), at = { old: Math.min(to.old, deepIn(h, e).old), young: to.young }, goes = (this.goes = this.first ? at : { old: near(had.old, at.old), young: near(had.young, at.young) }); this.first = false;
    const left = list ? list.left(goes, look.stars, h.faintest) : allHaze(h), { by } = p, turns = turnsOf(by), turn = turns[this.n++ % turns.length], few = [turn[0] + 0.5, turn[1] + 0.5, ...by] as const, m = exposureAt(r.meter, e), none = (this.none ??= card.pic(1, 1, card.gl.RGBA16F, false, new Float32Array(4)));
    const light = this.light(h, e, look, left, by, turn, f.points, { lifted, soft: r.faint }), through = this.few!.through, sky = w.sky * skyOf(dials, m.level, h.facts.unit); f.tone.level = m.level; f.tone.share = m.share;
    return [
      ...light, ...(list ? lists!.draw(list, { h, e, lifted }, look, goes, this.few!.before ? { before: this.few!.before, met: this.few!.met, few } : null, f.points) : []), ...aroundJobs(card, h, e, through, f.points, 1 / p.scale, few), ...(sky > 0 ? [r.sky.draw(e, through, sky, f.points, p.scale, few)] : []),
      ...f.tone.develop({ smooth: f.points, points: none, sky: none }, { ...dials, background: 0 }, h.facts, {}, into).filter((j) => j.units > 1),
    ];
  }
  /** The next frame takes this over in place of what the last one saw (null: nothing): a picture at rest, and so at once with all the stars there is time for. */
  from(lit: Lit6 | null): void { this.was = lit; this.first = !!lit; }
  private first = false;
  private freeFew(): void { const f = this.few; if (f) this.card.free(f.light, f.through, f.met, f.deep, f.more, f.even, f.before); this.few = null; }
  free(): void { this.card.free(...(this.lit ?? []), this.none); this.freeFew(); this.lit = this.was = this.none = this.mine = this.beside = null; if (this.hollow) this.card.gl.deleteVertexArray(this.hollow); this.hollow = null; }
}
/** No star is drawn: the haze has all their light. */
const allHaze = (h: Held6): Left6 => leftOf({ old: NONE, aged: NONE, young: h.faintest }, 0, h.facts.thrown);
/** The programs a moving view of a galaxy asks for, to be begun before they are: a card takes up to a second over one. */
export const livePrograms = (h: Held6, lifted: 'moving' | null, stars = true): Array<readonly [string, string]> => [
  ...[raysText(h, true, lifted), DEEP_FS, MORE_FS, EVEN_FS, CARRIED_FS].map((fs) => [WHOLE_VS, fs] as const), ...(stars ? starPrograms(h, lifted) : []), ...(h.facts.own?.around ? [[AROUND_PROGRAM[0], AROUND_FEW_FS] as const] : []), [SKY_VS, SKY_FEW_FS],
];
