// Look 6 while the camera moves (D3031; docs/research/galaxy-look/PLAN.md, step 9): a true picture of the galaxy in every
// frame, from where the camera is in it. Its rays stand some pixels apart, each frame's between those of the frames before;
// what these saw is taken over, each thing from where it lies in space, and set right by what the new rays see. The stars
// are drawn in their places. Nothing is counted, measured or waited for.
import type { Card6, Pic } from './galaxy6-card.ts';
import { type Eye6, type Held6, type Left6, type Look6, middleOf, perPixel, type PhotoJob, type PhotoKind, raysJob, type V3 } from './galaxy6-photo.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { CARRIED_FS, DEEP_FS, EVEN_FS, MORE_FS } from './galaxy6-live-glsl.ts';

const K = (): Record<string, number> => (globalThis as unknown as { LIVE?: Record<string, number> }).LIVE ?? {};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Which pixel of each square a frame's rays go through, one frame after another: always far from those before. */
const TURNS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[0, 0]], 2: [[0, 0], [1, 1], [1, 0], [0, 1]], 3: [[1, 1], [0, 0], [2, 2], [2, 0], [0, 2], [1, 0], [1, 2], [0, 1], [2, 1]],
  4: [[0, 0], [2, 2], [2, 0], [0, 2], [1, 1], [3, 3], [3, 1], [1, 3], [1, 0], [3, 2], [3, 0], [1, 2], [0, 1], [2, 3], [2, 1], [0, 3]],
};
/** The camera of a frame's few rays: each through the middle of one pixel of `by` by `by`. */
export function fewOf(e: Eye6, by: number, [x, y]: readonly [number, number], w = Math.ceil(e.width / by), h = Math.ceil(e.height / by)): Eye6 {
  const [mx, my] = middleOf(e), a = (mx - x - 0.5) / by + 0.5, b = (my - y - 0.5) / by + 0.5; return { ...e, width: w, height: h, focal: e.focal / by, part: { x: 0, y: 0, w: 2 * a, h: 2 * b } };
}
/** From one camera to another, as the programs take it. */
export function backTo(now: Eye6, was: Eye6): Record<string, number | readonly number[]> {
  const a = [was.right, was.up, was.forward], off = now.target.map((v, i) => v - was.target[i]) as unknown as V3;
  return { u_middle: middleOf(now), u_focal: now.focal, u_distance: now.distance, u_wasMiddle: middleOf(was), u_wasSize: [was.width, was.height], u_wasFocal: was.focal, u_wasDistance: was.distance, u_turn: [now.right, now.up, now.forward].flatMap((v) => a.map((r) => dot(r, v))), u_moved: a.map((r) => dot(r, off)) };
}
/** A frame's smooth light, and the camera it was seen by. */
export interface Lit6 { pic: Pic; eye: Eye6 }

export class Live6 {
  private card: Card6; private lit: [Pic, Pic] | null = null; private few: { light: Pic; through: Pic; met: Pic; deep: Pic; more: Pic; even: Pic; by: number } | null = null; private n = 0;
  /** What the last frame saw. */
  was: Lit6 | null = null;
  constructor(card: Card6) { this.card = card; }
  /** What of the sky the dust lets through, a cell for every ray. */
  get through(): Pic { return this.few!.through; }
  /** The smooth light of a frame: into `was`. `from`: what there is to begin with (the picture at rest). */
  light(h: Held6, e: Eye6, look: Look6, left: Left6, by: number, o: { lifted?: 'moving' | null; soft?: boolean; from?: Lit6 | null }): PhotoJob[] {
    const { card } = this, { gl } = card, w = Math.ceil(e.width / by), hi = Math.ceil(e.height / by);
    if (this.few?.by !== by || this.few.light.w !== w || this.few.light.h !== hi) { this.freeFew(); this.few = { light: card.pic(w, hi, gl.RGBA16F, true), through: card.pic(w, hi, gl.RGBA8, true), met: card.pic(w, hi, gl.RGBA16F, false), deep: card.pic(w, hi, gl.RGBA16F, true), more: card.pic(w, hi, gl.RGBA16F, true), even: card.pic(w, hi, gl.RGBA16F, true), by }; }
    if (this.lit?.[0].w !== e.width || this.lit[0].h !== e.height) { const old = this.was?.pic; for (const p of this.lit ?? []) if (p !== old) card.free(p); this.lit = [card.pic(e.width, e.height, gl.RGBA16F, true), card.pic(e.width, e.height, gl.RGBA16F, true)]; }
    const f = this.few, turn = TURNS[by][this.n % (by * by)], was = this.was ?? o.from ?? null, into = this.lit![this.lit![0] === was?.pic ? 1 : 0], back = { ...backTo(e, was?.eye ?? e), u_deep: f.deep, u_was: was?.pic ?? f.light, ...(was ? {} : { u_wasSize: [0, 0] }), u_off: [turn[0] + 0.5, turn[1] + 0.5], u_by: by, u_loose: K().loose ?? 3, u_within: [K().low ?? 0.4, K().high ?? 2.5] };
    this.n++; this.was = { pic: into, eye: e };
    return [
      raysJob(card, h, fewOf(e, by, turn, w, hi), look, left, { light: f.light, through: f.through, deep: f.met }, { shift: (0.618034 * this.n) % 1, lifted: o.lifted, soft: o.soft, wide: perPixel(e) }),
      card.pass<PhotoKind>('tone', f.deep, WHOLE_VS, DEEP_FS, () => ({ ...back, u_deep: f.met, u_right: e.right, u_up: e.up, u_forward: e.forward, u_target: e.target }), 25),
      card.pass<PhotoKind>('tone', f.more, WHOLE_VS, MORE_FS, () => ({ ...back, u_light: f.light }), 7), card.pass<PhotoKind>('tone', f.even, WHOLE_VS, EVEN_FS, () => ({ u_more: f.more, u_even: K().even ?? 0.4 }), 25), card.pass<PhotoKind>('tone', into, WHOLE_VS, CARRIED_FS, () => ({ ...back, u_light: f.light, u_more: f.more, u_even: f.even }), 8),
    ];
  }
  /** Nothing is taken over from what it saw. */
  forget(): void { this.was = null; }
  private freeFew(): void { const f = this.few; if (f) this.card.free(f.light, f.through, f.met, f.deep, f.more, f.even); this.few = null; }
  free(): void { this.card.free(...(this.lit ?? [])); this.freeFew(); this.lit = this.was = null; }
}
