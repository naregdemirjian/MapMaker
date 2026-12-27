// Look 6 while the camera moves (D3031; docs/research/galaxy-look/PLAN.md, step 9): a true picture of the galaxy in every
// frame, from where the camera is in it. Its rays stand some pixels apart, each frame's between those of the frames before;
// what these saw is taken over, each thing from where it lies in space, and set right by what the new rays see. The stars
// are drawn in their places, from lists laid once. Nothing is counted, measured or waited for: a frame's work is given to the
// card in one piece.
import type { Card6, Pic, Value } from './galaxy6-card.ts';
import { aroundJobs, deepIn, emptyOf, type Eye6, type Held6, intoBoth, leftOf, type Left6, type Look6, middleOf, paled, perPixel, type PhotoJob, raysJob, raysParts, raysText, showsLifted, type V3 } from './galaxy6-photo.ts';
import { AROUND_FEW_FS, AROUND_PROGRAM } from './galaxy6-around.ts';
import { liftKind } from './galaxy6-lifted.ts';
import type { Make6 } from './galaxy6-settings.ts';
import { SKY_FEW_FS, SKY_VS } from './galaxy6-photo-sky.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { skyOf } from './galaxy6-photo-tone.ts';
import { CARRIED_FS, EVEN_FS, MORE_FS } from './galaxy6-live-glsl.ts';
import type { By6, Pace6 } from './galaxy6-live-pace.ts';
import { type Goes6, type List6, NONE, starPrograms } from './galaxy6-live-stars.ts';
import { Swift6, swiftPrograms } from './galaxy6-live-tone.ts';
import type { Ready6 } from './galaxy6-ready.ts';
import { exposureAt } from './galaxy6-view-eye.ts';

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
/**
 * How far (pixels of the frame before) what lies there may have moved apart until it is no longer taken over; how evenly the new rays' word is spread; between what shares of what the rays see it stays; how
 * much of what a ray alone sees more its own pixel takes on: from above, and from the side, where a ray meets a thread of dust that the next one misses (all of it: dark dots in rows, others in each frame).
 */
export const CARRY = { loose: 3, even: 0.4, within: [0.4, 2.5], own: [0.8, 0.3] };
/** How fast more or fewer stars are drawn (magnitudes a second), while the camera moves and once it stands; from the brightest on. */
const DEEPER = 3, SETTLES = 12, FIRST = -7;

/** A frame's smooth light, and the camera it was seen by. */
export interface Lit6 { pic: Pic; eye: Eye6 }
/** What a frame is to show: the camera, the dials (its brightness, glow and sky apart: `dials`), how strong the far sky is. */
export interface Asked6 { eye: Eye6; look: Look6; dials: Look6; sky: number }

/** The pictures of a moving view, for one size: the smooth light of two frames, one after the other; all the light of one; its developing. */
interface Own6 { w: number; h: number; lit: readonly [Pic, Pic]; points: Pic; tone: Swift6 }
/** What its few rays bring, and what is made of that: a cell for every ray. */
interface Few6 { as: string; light: Pic; through: Pic; met: Pic; deep: Pic; more: Pic; even: Pic; /** From the side: how much dust is before some places of a ray's way (galaxy6-live-stars.ts, Told6). */ before: Pic | null }

export class Live6 {
  /** What the last frame saw. */
  was: Lit6 | null = null;
  private card: Card6; private own: Own6 | null = null; private few: Few6 | null = null; private n = 0; private goes: Goes6 = { old: NONE, young: NONE };
  /** (Taken over from a picture at rest: at once with all the stars there is time for.) */
  private first = false;
  constructor(card: Card6) { this.card = card; }
  /** The next frame takes this over in place of what the last one saw (null: nothing). */
  from(lit: Lit6 | null): void { this.letGo(); this.was = lit; this.first = !!lit; }
  /** A picture of an earlier size is let go of as soon as it was taken over. */
  private old: Pic | null = null;
  private letGo(): void { this.card.free(this.old); this.old = null; }
  private fewFor(few: Eye6, by: By6, lifted: boolean): Few6 {
    const { card } = this, { gl } = card, { width: w, height: h } = few, as = `${by} ${lifted}`, pic = (): Pic => card.pic(w, h, gl.RGBA16F, true); if (this.few?.as === as && this.few.light.w === w && this.few.light.h === h) return this.few;
    this.freeFew(); return (this.few = { as, light: pic(), through: card.pic(w, h, gl.RGBA8, true), met: pic(), deep: pic(), more: pic(), even: pic(), before: lifted ? pic() : null });
  }
  private ownFor({ width: w, height: h }: Eye6): Own6 {
    const { card } = this, { gl } = card, o = this.own; if (o?.w === w && o.h === h) return o;
    if (o) { this.letGo(); for (const p of o.lit) if (p === this.was?.pic) this.old = p; else card.free(p); card.free(o.points); o.tone.free(); }
    const pic = (): Pic => card.pic(w, h, gl.RGBA16F, true); return (this.own = { w, h, lit: [pic(), pic()], points: pic(), tone: new Swift6(card, w, h) });
  }
  /** The smooth light of a frame, into its own picture and besides into the one the stars are laid over. */
  private light(h: Held6, e: Eye6, look: Look6, left: Left6, by: By6, turn: By6, o: { lifted: 'moving' | null; soft: boolean }): PhotoJob[] {
    const { card, was } = this, { gl } = card, few = fewOf(e, by, turn), f = this.fewFor(few, by, !!o.lifted), { lit, points } = this.ownFor(e), into = lit[lit[0] === was?.pic ? 1 : 0];
    const back = { ...backTo(e, was?.eye ?? e), u_was: was?.pic ?? f.light, ...(was ? {} : { u_wasSize: [0, 0] }), u_off: [turn[0] + 0.5, turn[1] + 0.5], u_by: by, u_loose: CARRY.loose, u_within: CARRY.within, u_own: CARRY.own[showsLifted(e) ? 1 : 0] };
    const pass = (fs: string, values: Record<string, Value>, weight: number, a: Pic, b?: Pic): PhotoJob => ({ kind: 'tone', units: a.w * a.h, step: a.w * a.h, weight, ready: () => card.ahead(WHOLE_VS, fs), draw: () => { const p = card.program(WHOLE_VS, fs); intoBoth(card, a, ...(b ? [b] : [])); card.use(p, values); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.TRIANGLES, 0, 3); } });
    this.was = { pic: into, eye: e }; const last = pass(CARRIED_FS, { ...back, u_deep: f.deep, u_light: f.light, u_more: f.more, u_even: f.even }, 9, into, points);
    return [
      raysJob(card, h, few, look, left, { light: f.light, through: f.through, deep: f.met, ...(f.before ? { before: f.before } : {}) }, { shift: (0.618034 * this.n) % 1, lifted: o.lifted, soft: o.soft, wide: perPixel(e) }),
      pass(MORE_FS, { ...back, u_deep: f.met, u_light: f.light, u_right: e.right, u_up: e.up, u_forward: e.forward, u_target: e.target }, 17, f.deep, f.more), pass(EVEN_FS, { u_more: f.more, u_even: CARRY.even }, 10, f.even),
      { ...last, draw: (a, n) => { last.draw(a, n); this.letGo(); } },
    ];
  }
  /** All the work of a frame, developed into `into`. `dt`: how long after the last (ms); `trial`: nobody will see it, and the lists stay as they are; `stands`: the camera does. */
  frame(r: Ready6, w: Asked6, p: Pace6, dt: number, into: Pic, trial = false, stands = false): PhotoJob[] {
    const { card } = this, { eye: e, look, dials } = w, h = r.heldFor(e, perPixel(e), r.h), side = showsLifted(e), lifted = side && h.lifted ? 'moving' : null, lists = r.faint || !(look.stars > 0) ? null : r.lists, list: List6 | null = lists?.of(e) ?? null;
    // (more or fewer stars come in or go softly, the faintest first)
    const most = list?.within(p.stars) ?? { old: NONE, young: NONE }, to: Goes6 = { old: Math.min(most.old, deepIn(h, e).old), young: most.young }, step = ((stands ? SETTLES : DEEPER) * dt) / 1000, near = (v: number, m: number): number => (m <= NONE ? NONE : v <= NONE ? Math.min(FIRST, m) : v + Math.min(Math.max(m - v, -step), step)), goes = (this.goes = this.first || trial ? to : { old: near(this.goes.old, to.old), young: near(this.goes.young, to.young) }); this.first = false;
    const left = list ? list.left(goes, look.stars, h.faintest) : allHaze(h), by = side ? p.side : p.above, turns = turnsOf(by), turn = turns[this.n++ % turns.length], few = [turn[0] + 0.5, turn[1] + 0.5, ...by] as const, set = exposureAt(r.meter, e);
    const light = this.light(h, e, look, left, by, turn, { lifted, soft: r.faint }), { points, tone } = this.own!, { through, before, met } = this.few!, sky = w.sky * skyOf(dials, set.level, h.facts.unit), on = list && lists!.draw(list, { h, e, lifted }, look, goes, before ? { before, met, few } : null, points, trial);
    return [
      ...light, ...(on?.stars ?? []), ...aroundJobs(card, h, e, through, points, 1 / p.scale, few), ...(sky > 0 ? [r.sky.draw(e, through, sky, points, p.scale, few)] : []),
      ...tone.develop(points, dials, h.facts, set, p.scale, into), ...(on?.after ?? []),
    ];
  }
  private freeFew(): void { const f = this.few; if (f) this.card.free(f.light, f.through, f.met, f.deep, f.more, f.even, f.before); this.few = null; }
  free(): void { const o = this.own; this.letGo(); this.freeFew(); if (o) { this.card.free(...o.lit, o.points); o.tone.free(); } this.own = this.was = null; }
}
/** No star is drawn: the haze has all their light. */
const allHaze = (h: Held6): Left6 => leftOf({ old: NONE, aged: NONE, young: h.faintest }, 0, h.facts.thrown);
/** Of which kind a moving view is, by its programs. */
export const liveKind = (h: Held6, lifted: 'moving' | null): string => `${raysParts(h, true, lifted)}${paled(h.facts.unit)}${h.facts.own?.around ? 'around' : ''}`;
/** The programs a moving view of a galaxy asks for, to be begun before they are: a card takes up to a second over one. */
export const livePrograms = (h: Held6, lifted: 'moving' | null, stars = true): Array<readonly [string, string]> => [
  ...[raysText(h, true, lifted), MORE_FS, EVEN_FS, CARRIED_FS].map((fs) => [WHOLE_VS, fs] as const), ...(stars ? starPrograms(h, lifted) : []), ...(h.facts.own?.around ? [[AROUND_PROGRAM[0], AROUND_FEW_FS] as const] : []), [SKY_VS, SKY_FEW_FS], ...swiftPrograms(),
];
/** Those of a galaxy of this plan, before it is made: from afar and with its finer pieces, from above and from the side. */
export const aheadOf = (s: Make6): Array<readonly [string, string]> => [null, {}].flatMap((near) => (['moving', null] as const).flatMap((lifted) => livePrograms({ near, tint: s.tints?.list?.length ? {} : null, lifted: { high: 0, ...liftKind(s) }, facts: { unit: s.unit, own: s.own ?? null, sway: s.sheet.sway } } as unknown as Held6, lifted)));
