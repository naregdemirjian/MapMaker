// Look 6 while the camera moves (D3031): how finely each frame is made, so that the card has done it before the next one is
// due, sixty times a second. What a frame costs is counted beforehand (its rays, its stars, its pixels), and set right by how
// long the card took over the last ones. Too dear it is at once; dearer only after a while without a late frame, for a card
// that has little to do runs slowly, and seems slower than it is.
import type { Eye6 } from './galaxy6-photo.ts';

/** How many pixels lie from one ray to the next: across, and up and down. */
export type By6 = readonly [number, number];
/** How a moving view's frame is made: how large (each way, of the picture at rest); how far its rays stand apart, seen from above and from the side (where all lies close over one another); how many single stars it has at the most. */
export interface Pace6 { scale: number; above: By6; side: By6; stars: number }
/**
 * From the finest on. The size is saved on last: it is what the eye misses (measured, docs/research/galaxy-look/b9: turned for a quarter of a second, a frame is 0.91 like the finished picture of its camera; with a
 * quarter of the rays and a third of the stars 0.88; four fifths as large 0.75, half as large 0.52). From the side what stands side by side lies over one another anyway: the rays may stand wide apart across, not up and down.
 */
export const PACES: readonly Pace6[] = [
  { scale: 1, above: [2, 2], side: [4, 2], stars: 2e6 }, { scale: 1, above: [3, 3], side: [4, 2], stars: 1.4e6 }, { scale: 1, above: [4, 4], side: [8, 2], stars: 9e5 }, { scale: 1, above: [6, 4], side: [8, 2], stars: 6e5 },
  { scale: 1, above: [6, 6], side: [8, 3], stars: 3.5e5 }, { scale: 1, above: [8, 8], side: [8, 4], stars: 2e5 }, { scale: 0.8, above: [6, 6], side: [8, 3], stars: 2e5 }, { scale: 0.62, above: [6, 6], side: [8, 2], stars: 2e5 }, { scale: 0.45, above: [4, 4], side: [6, 2], stars: 2e5 },
];
/** What a frame costs GitHub's Mac, a share of a small card of Apple's (ms; fitted to 72 measurements, docs/research/galaxy-look/b9): a ray; a star; a pixel of all the rest; what every frame costs. Seen from above, and from the side. */
const RAY = [3e-5, 8e-5] as const, STAR = 4.5e-6, PIXEL = [2.7e-6, 2.5e-6] as const, ANYWAY = [4.5, 7.5] as const;
export const costOf = (e: Eye6, p: Pace6, stars: number, side: boolean): number => { const n = e.width * e.height * p.scale ** 2, by = side ? p.side : p.above, k = side ? 1 : 0; return ANYWAY[k] + (n / (by[0] * by[1])) * RAY[k] + Math.min(stars, p.stars) * STAR + n * PIXEL[k]; };

/** How long the card may take over a frame (ms), of the 16.7 there are: the page's own drawing wants the rest. */
export const AIM_MS = 10.5;
/** A frame that takes so many times as long is too dear. After so many frames without one the finest pace that should fit is taken; after a few more a finer one is tried, if it should take no more than so many times that. */
const DEAR = 1.25, SOON = 12, CALM = 45, REACH = 1.3;
/** The frames of a camera that stands still again are each to be as large as the picture at rest: the finest that takes no longer than this (ms; no hand waits for them). */
const STILL_MS = 36;
/** It did not hold: the next one waits so many times as long, up to so many. */
const AGAIN = 2, MOST = 16;
/** The last so many frames count; of a movement's first ones, and the first after a change, none (the card has yet to wake, and had something else to do). */
const LAST = 5, WAKES = 4;
/**
 * A card that takes longer than this even over the coarsest (ms; as many frames a second as the last picture laid as a sheet makes without a card) is too slow for whole frames: if it stays so for a while of one
 * movement (ms; the card may have had something else to do for a moment), or takes three times as long; it is given another chance after so long (ms), and after twice as long the next time.
 */
const SLOWEST_MS = 45, STAYS_MS = 900, CHANCE_MS = 20e3;

export class Pacer6 {
  /** The pace in use (PACES). */
  at = PACES.length - 1;
  /** How many times as long as counted frames take on this card; whether that was ever measured. */
  ratio: number; sure = false;
  private seen: number[] = []; private calm = 0; private patience = 1; private deaf = WAKES; private tried = false; private slow = 0; private since = 0; /** Since when it is so slow, and when that was last asked. */ private slowly = 0; private asked = -1e9; /** So many frames one after the other took so long that nothing else can be meant than a card far too slow. */ private heavy = 0;
  constructor(ratio = 1) { this.ratio = ratio; }
  /** The pace for the next frame, which counts `cost` at each of them; `first`: a movement begins. */
  next(cost: (k: number) => number, first: boolean, aim = AIM_MS): number {
    const last = PACES.length - 1, takes = (k: number): number => this.ratio * cost(k), fits = (from: number): number => { let k = from; while (k < last && takes(k) > aim) k++; return k; };
    if (first) { this.at = fits(0); this.calm = 0; this.deaf = WAKES; this.tried = false; return this.at; }
    if (this.deaf > 0) { this.deaf--; return this.at; }
    if (takes(this.at) > DEAR * aim && this.at < last) { this.to(fits(this.at + 1), true); return this.at; }
    const fine = fits(0); this.calm++; if (this.tried && this.calm > 2 * CALM) { this.tried = false; this.patience = 1; }
    if (fine < this.at && this.calm >= SOON * this.patience) this.to(fine); else if (this.at > 0 && this.calm >= CALM * this.patience && takes(this.at - 1) <= REACH * aim) this.to(this.at - 1);
    return this.at;
  }
  /** The pace for a frame as the camera has come to a stand. */
  still(cost: (k: number) => number): number { const k = PACES.findIndex((_, i) => this.ratio * cost(i) <= STILL_MS); return k < 0 ? this.at : Math.min(k, this.at); }
  /** The card took so long over a frame that counted so much. */
  took(ms: number, counted: number): void {
    if (!(counted > 0)) return; this.heavy = ms > 3 * SLOWEST_MS ? this.heavy + 1 : 0; if (this.heavy > 1) { this.ratio = ms / counted; this.sure = true; } if (this.deaf > 0) return;
    this.seen.push(ms / counted); if (this.seen.length > LAST) this.seen.shift();
    if (this.seen.length >= 3) { this.ratio = [...this.seen].sort((a, b) => a - b)[this.seen.length >> 1]; this.sure = true; }
  }
  /** The same of a frame drawn to find that out, before anything moved. */
  learn(ms: number, counted: number): void { if (!this.sure && counted > 0) { this.ratio = ms / counted; this.sure = true; } }
  /** Two frames are still on their way as the next one is due (once more only after two at the new pace: those on their way were made at the one before). */
  late(): void { if (this.at < PACES.length - 1 && this.deaf < WAKES - 1) this.to(this.at + 1, true); }
  /** It was found too slow, and its next chance has not come yet. */
  get barred(): boolean { return this.slow > 0 && performance.now() - this.since < this.slow; }
  /** Whether this card is too slow for whole frames (`least`: what the coarsest counts). */
  hopeless(least: number, now = performance.now()): boolean {
    const anew = now - this.asked > 300; this.asked = now; if (!this.sure || this.ratio * least <= SLOWEST_MS) { this.slowly = 0; return false; }
    if (!this.slow) { if (this.heavy < 2) { if (anew || !this.slowly) this.slowly = now; if (now - this.slowly < STAYS_MS) return false; } this.slow = CHANCE_MS; this.since = now; } if (now - this.since < this.slow) return true;
    this.slow = Math.min(2 * this.slow, 16 * CHANCE_MS); this.since = now; this.ratio = SLOWEST_MS / least; this.seen = []; this.sure = false; return false;
  }
  private to(k: number, back = false): void { if (back && this.tried) this.patience = Math.min(AGAIN * this.patience, MOST); this.tried = !back; this.at = k; this.calm = 0; this.deaf = WAKES; this.seen = []; }
}

/** Frames given to the card and not done yet: how many there are, and how long each took. */
export class Way6 {
  private gl: WebGL2RenderingContext; private pacer: Pacer6; private on: Array<{ f: WebGLSync; at: number; counted: number }> = []; private done = 0; private looks: ReturnType<typeof setTimeout> | undefined;
  /** (Told in Help and to the tests) of the last frames: when each was given to the card, when it had it done, how long it took over it (ms). */
  readonly times: Array<readonly [number, number, number]> = [];
  constructor(gl: WebGL2RenderingContext, pacer: Pacer6) { this.gl = gl; this.pacer = pacer; }
  /** A frame was given to the card (below 0: frames to learn from, begun at `now`, with nothing before them). */
  sent(counted: number, now = performance.now()): void { const { gl } = this; this.on.push({ f: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!, at: now, counted }); gl.flush(); this.look(); }
  /** (Asked every other ms: a browser tells of what the card has done only between two of the page's tasks.) */
  private look(): void { if (this.looks === undefined) this.looks = setTimeout(() => { this.looks = undefined; if (this.many()) this.look(); }, 2); }
  /** How many are on their way. */
  many(now = performance.now()): number {
    const { gl, on } = this; if (gl.isContextLost()) { on.length = 0; return 0; }
    // (those found done at one look share the time since the last: nobody saw when each was)
    const did: Array<{ at: number; counted: number }> = []; while (on.length && gl.getSyncParameter(on[0].f, gl.SYNC_STATUS) === gl.SIGNALED) { const { f, at, counted } = on.shift()!; gl.deleteSync(f); did.push({ at, counted }); }
    const from = did.length ? Math.max(did[0].at, this.done) : 0, all = did.reduce((a, d) => a + Math.abs(d.counted), 0); if (did.length) this.done = now;
    for (const { at, counted } of did) {
      const ms = ((now - from) * Math.abs(counted)) / all; if (counted < 0) { this.pacer.learn(ms, -counted); continue; } this.pacer.took(ms, counted); this.times.push([at, now, ms]); if (this.times.length > 600) this.times.shift();
    }
    return on.length;
  }
  free(): void { clearTimeout(this.looks); this.looks = undefined; for (const { f } of this.on.splice(0)) this.gl.deleteSync(f); }
}
