// Look 6 while the camera moves (D3031, D3033): how finely each frame is made. The look comes first: as the picture at rest is,
// as long as the card makes some thirty-five of them a second; coarser only below that. What a frame costs is counted beforehand
// (its rays, its stars, its pixels), and set right by how long the card took over the last ones. Too dear it is at once; dearer
// only after a while without a late frame, for a card that has little to do runs slowly, and seems slower than it is.
import { lost6, mark6, told6 } from './galaxy6-marks.ts';
import type { Eye6 } from './galaxy6-photo.ts';

/** How many pixels lie from one ray to the next: across, and up and down. */
export type By6 = readonly [number, number];
/**
 * How a moving view's frame is made: how large (each way, of the picture at rest); how far apart the rays stand that go through the dust, from above (`through`; from near, where each pixel tells the finer dust itself: `near`)
 * and from the side (`side`; seen nearly along the disc: `flat`, and with them the rays of the smooth light); null: no such ones, each pixel's dust is told by a formula, and rays so far apart gather the smooth light (`above`). How far apart the rays of the smooth light stand before those through the dust,
 * from above and from the side (`lit`), and those of the raised gas (`raised`, which step so far at the least: `look`); how many times as long as at rest the first of them step from the side, and the rays through the dust
 * (`long`); how many single stars there are at the most.
 */
export interface Pace6 { scale: number; through: By6 | null; near: By6 | null; side: By6; flat: readonly [By6, By6]; above: By6; lit: readonly [By6, By6]; raised: By6; look: number; long: readonly [number, number]; stars: number }
/** A pixel that shows no more of a galaxy than this (the Milky Way is 37 wide) sees it from near: finer than its dust is. */
const NEAR = 0.0251, nearer = (e: Eye6): number => (NEAR * e.focal) / e.distance;
export const isNear = (e: Eye6): boolean => nearer(e) > 1;
/** (D3033) Seen as flat as this (by how much a step along the view goes up or down; some nine degrees) a galaxy lies pressed together up and down, and drawn out across: its rays stand closer up and down there, and wider across. */
const LEVEL = 0.155, level = (e: Eye6): boolean => Math.abs(e.forward[2]) < LEVEL;
/** How far apart the rays through the dust stand for a camera at a pace (null: none go through it). From the side no closer than the dust is fine, which there lies drawn out along the picture (the nearer, the farther apart: no less alike). */
export const raysOf = (e: Eye6, p: Pace6, side: boolean): By6 | null => {
  if (!side) return isNear(e) ? p.near : p.through; const flat = level(e), [x, y] = flat ? p.flat[0] : p.side, q = Math.min(nearer(e), 4) * (1 + 0.18 * Math.log2(Math.max(x * y, 1))), w = flat ? 2 : 1;
  return [Math.max(x, Math.round(w * q)), Math.max(y, Math.round((0.55 / w) * q))];
};
/** Those of the smooth light, gathered before. */
export const lightOf = (e: Eye6, p: Pace6, side: boolean): By6 => (!side ? p.lit[0] : level(e) ? [p.flat[1][0], Math.max(p.flat[1][1], Math.round(nearer(e) / 1.6))] : p.lit[1]);
/** Its threads are no finer than for this (units). */
const CLOSEST = 0.04;
/** The rays through the raised gas, and how far apart each looks at the least: from near its threads are met more closely (once in a sixth of a unit each stood as a round dot, not drawn out along the view), by rays farther apart. */
export const raisedOf = (e: Eye6, p: Pace6): { by: By6; look: number } => { const q = Math.min(nearer(e), 4); return { by: [Math.max(p.raised[0], Math.round(1.9 * q)), Math.max(p.raised[1], Math.round(1.25 * q))], look: Math.max(p.look / Math.min(Math.max(1.25 * q, 1), 4), CLOSEST) }; };
/**
 * From the finest on: at the first a frame is made as the picture at rest is, ray by ray (D3033; how alike they are: docs/research/galaxy-look/b9). The size is saved on last: it is what the eye misses; and the rays that make the dust sharp after all else.
 */
export const PACES: readonly Pace6[] = [
  { scale: 1, through: [1, 1], near: [2, 2], side: [1, 1], flat: [[2, 0.5], [16, 1]], above: [4, 4], lit: [[16, 16], [8, 2]], raised: [3, 3], look: 0.08, long: [2, 1], stars: 2e6 },
  { scale: 1, through: [2, 1], near: [3, 3], side: [2, 1], flat: [[2, 1], [16, 1]], above: [4, 4], lit: [[16, 16], [8, 4]], raised: [3, 3], look: 0.08, long: [2, 1], stars: 2e6 },
  { scale: 1, through: null, near: null, side: [2, 2], flat: [[4, 1], [16, 1]], above: [4, 4], lit: [[16, 16], [8, 4]], raised: [4, 4], look: 0.08, long: [2, 1], stars: 2e6 },
  { scale: 1, through: null, near: null, side: [3, 2], flat: [[6, 1], [16, 2]], above: [6, 6], lit: [[16, 16], [8, 4]], raised: [4, 4], look: 0.12, long: [2, 1], stars: 2e6 },
  { scale: 1, through: null, near: null, side: [3, 2], flat: [[6, 1], [16, 4]], above: [8, 8], lit: [[16, 16], [8, 8]], raised: [6, 6], look: 0.25, long: [2, 1.5], stars: 9e5 },
  { scale: 1, through: null, near: null, side: [6, 3], flat: [[9, 2], [16, 4]], above: [8, 8], lit: [[16, 16], [8, 8]], raised: [8, 8], look: 0.25, long: [3, 1.5], stars: 5e5 },
  { scale: 0.8, through: null, near: null, side: [8, 4], flat: [[10, 3], [16, 4]], above: [8, 8], lit: [[16, 16], [8, 8]], raised: [8, 8], look: 0.25, long: [3, 1.5], stars: 2e5 },
  { scale: 0.62, through: null, near: null, side: [8, 3], flat: [[8, 3], [16, 4]], above: [8, 8], lit: [[16, 16], [8, 8]], raised: [8, 8], look: 0.25, long: [3, 1.5], stars: 2e5 },
  { scale: 0.45, through: null, near: null, side: [6, 2], flat: [[6, 2], [16, 2]], above: [6, 6], lit: [[16, 16], [8, 4]], raised: [6, 6], look: 0.25, long: [3, 1.5], stars: 2e5 },
];
/**
 * What a frame costs GitHub's Mac, a share of a small card of Apple's (ms; from what whole frames take there, docs/research/galaxy-look/b9), seen from above and from the side: what every frame costs; a star; a pixel of all
 * the rest; a ray through the dust, of a whole galaxy (from near it meets more of it: up to so many times as much); a pixel's dust told beside those, or instead of them; a ray of the smooth light; one of the raised gas.
 */
const ANYWAY = 4.4, STAR = 1.2e-6, PIXEL = 2.4e-6, RAY = [3.9e-6, 6.9e-6] as const, MORE = [3.9, 6.4] as const, TOLD = 2e-6, FORMULA = 0.2e-6, LIGHT = [1.3e-5, 2e-5] as const, RAISED = 2e-6;
export const costOf = (e: Eye6, p: Pace6, stars: number, side: boolean): number => {
  const n = e.width * e.height * p.scale ** 2, at = { ...e, focal: e.focal * p.scale }, k = side ? 1 : 0, by = raysOf(at, p, side), few = (b: By6): number => n / (b[0] * b[1]), more = MORE[k] ** (Math.log(Math.min(Math.max(nearer(at), 1), 3.2)) / Math.log(3.2));
  return ANYWAY + n * PIXEL + Math.min(stars, p.stars) * STAR + (by ? few(by) * RAY[k] * more + few(lightOf(at, p, side)) * LIGHT[k] + (side ? few(raisedOf(at, p).by) * RAISED * more : 0) + (!side && isNear(at) ? n * TOLD : 0) : few(p.above) * LIGHT[0] + n * FORMULA);
};

/** (D3033) How long the card may take over a frame (ms), the page's own drawing with it: the finest pace that takes no longer is the one, though a coarser one would come more often. */
export const MOST_MS = 29;
/** A frame that takes so many times as long is too dear (thirty a second are the least). After so many frames without one the finest pace that should fit is taken; after a few more a finer one is tried, if it should take no more than so many times that. */
const DEAR = 1.14, SOON = 12, CALM = 45, REACH = 1.1;
/** The frames of a camera that stands still again are each to be as large as the picture at rest: the finest that takes no longer than this (ms; no hand waits for them). */
const STILL_MS = 50;
/** It did not hold: the next one waits so many times as long, up to so many. */
const AGAIN = 2, MOST = 16;
/** Of the last so many frames that one counts than which four of ten are quicker, once there are so many: a slow moment, half a second long, leaves the pace as it is; of the first after a change of pace so many do not, and of a movement's first ones (the card has yet to wake, and had something else to do: on GitHub's Mac those took two to four times as long). */
const LAST = 40, ENOUGH = 16, WAKES = 4, BEGINS = 8;
/** (D3033) Where frames take long all that goes by time, not by their number: no more of them than took so long together; fewer are enough, once those took so long; and one that took so long is as two of the first (ms). (GitHub's Mac at two pixels to a point, thought too quick: at ten a second forty frames were the whole movement.) */
const SPAN_MS = 2000, FEW = 6, FEW_MS = 700, TWO_MS = 100;
/** No page has more of a frame than this (ms; GitHub's Mac 10 to 20): what is over it is the galaxy's, and the card was thought too quick. */
const PAGE_MOST = 45;
/** What was found of another pace is worth less with each frame: by so much. */
const FADES = 0.06;
/** A movement begins as if the page had no more of each frame than this (ms): a bad moment of the last one is over. */
const FRESH = 16;
/** (D3033) How fast the card is was measured at rest, with nothing beside it; what frames of different paces take while something moves may put that right, from so much of it to so much: a pace is left when frames take long, and that they take less after it is more often chance than the pace. */
const RIGHT = [0.7, 1.15] as const;
/**
 * (D3033) What a frame takes is two things: the galaxy's part, which goes by what is counted, and what the page has of every frame, however coarse that is (its own drawing, the time till it is told): so long (ms) before any
 * was timed. On GitHub's Mac that was 15 to 20 ms; taken for the galaxy's, it brought every view there down to less than half its size, and not one picture a second was won by it.
 */
const PAGE_MS = 4;
/** How far the times of two frames alike go apart (ms): the less two paces differ in what they count, the less is told by them of how fast the card is. */
const ROUGH = 8;
/** A coarser pace must be worth it: where even the coarsest is not quick enough, none is taken that does not save this much of the time; and one of less than full size only for more. Not so on a machine as good as without a card, till it is found too slow for whole frames (some seconds): there every bit counts. */
const WORTH = 1.1, SMALLER = 1.25;
/** The coarsest pace of full size: a smaller one only if this one is too dear. */
const FULL = PACES.reduce((a, p, k) => (p.scale === 1 ? k : a), 0);
/**
 * A card that takes longer than this even over the coarsest (ms; as many frames a second as the last picture laid as a sheet makes without a card) is too slow for whole frames. It is judged at rest, by two frames
 * nobody sees: a stop of half a second while something moves is the computer's, not the card's (GitHub's Mac, which makes sixty a second, had one in every other run, and was held too slow from then on). Once seen to be
 * quick enough it is never held too slow again, but by a finished galaxy, by which it is judged once more: one still in the making has few stars or none, and a Windows computer without a card drew that eighteen times
 * a second, the finished one five times. Of one not judged yet a movement's own frames tell, if so many one after the other, over so long (ms) in all, take too long; and it is held to be so many times as
 * slow as counted: it begins with small ones. One found too slow is judged again after so long (ms), and each time after so many times as long.
 */
const SLOWEST_MS = 45, STAYS = 4, STAYS_MS = 900, UNKNOWN = 4, ANEW_MS = 2e3, ANEW_BY = 5;
/** Known to be quick enough it is judged at rest once more, by the finest frames that should take no longer than this (ms): how long the coarsest take tells little of those. */
const FINELY_MS = 80;
/** At rest so many looks must say so, one after the other, and the least counts: whatever else the computer has in hand makes a card seem slower, nothing makes it seem quicker (GitHub's Mac, in the studio at two pixels to a point, beside the making of the galaxy). */
const LOOKS = 4;

export class Pacer6 {
  /** The pace in use (PACES). */
  at = PACES.length - 1;
  /** How many times as long as counted the galaxy's part of a frame takes on this card; whether that was ever measured. */
  ratio: number; sure = false;
  /** What a frame at every pace there were frames at takes beside that (ms), as that of the one in use goes up and down. Not measured yet at the one in use since it was taken up; and what the last ones told, at which pace. */
  private by: number[] = []; private anew = true; private from: { at: number; counted: number; own: number } | null = null;
  private seen: Array<{ ms: number; counted: number }> = []; private calm = 0; private patience = 1; private deaf = WAKES; private tried = false; private asked = false;
  /** (Told to the tests) how long the last frames it was judged by at rest took (ms, two at a time). */
  readonly judged: number[] = [];
  /** Whether it was ever seen to be quick enough for whole frames; else for how long it is held to be too slow (ms; 0: not judged yet), and since when. Whether it was judged by a finished galaxy. */
  private quick = false; /** How many times as long as counted it took at rest, as long as nothing told otherwise (0). */ private rested = 0; /** Frames of full size were tried in a movement, and were too slow: only then are there smaller ones. */ private small = false; private finely = false; private slow = 0; private since = 0; private whole = false;
  /** Whether the frames given to the card now show a finished galaxy: one found quick with less is judged by those of a movement too, before it was judged by one at rest. */
  finished = false; private get open(): boolean { return !this.quick || (this.finished && !this.whole); }
  /** How many times as long as counted the last frames took; the same of those drawn at rest, until it is judged by them. What the coarsest counts; how many frames one after the other were too slow even for that, and for how long (ms). */
  private last: number[] = []; private said: number[] = []; private saidWhole = false; private atRest = 0; private least = 0; private slows = 0; private slowly = 0; private heavy = 0;
  constructor(ratio = UNKNOWN) { this.ratio = ratio; }
  /** What the page has of a frame at a pace (ms): by those there were at it, else by those at the nearest one. */
  private own(k: number): number { const { by } = this; let o = by[k]; for (let d = 1; o === undefined && d < PACES.length; d++) o = by[k - d] ?? by[k + d]; return o ?? (this.sure ? PAGE_MS : 0); }
  /** How long a frame at a pace should take (ms). */
  private takes(cost: (k: number) => number, k: number): number { const galaxy = this.ratio * cost(k); return Math.max(galaxy + this.own(k), 0.4 * galaxy); }
  /** (Told to the tests and to what is done beside a frame) the same of the pace in use, and the page's part of it. */
  long(cost: (k: number) => number): number { return this.takes(cost, this.at); }
  get page(): number { return this.own(this.at); }
  /** There are enough of the last frames to tell by. */
  private get enough(): boolean { const { seen } = this; return seen.length >= ENOUGH || (seen.length >= FEW && seen.reduce((a, f) => a + f.ms, 0) >= FEW_MS); }
  /** The pace for the next frame, which counts `cost` at each of them; `first`: a movement begins. */
  next(cost: (k: number) => number, first: boolean): number {
    const last = PACES.length - 1, takes = (k: number): number => this.takes(cost, k), least = takes(last), weak = !this.sure || this.ratio * cost(last) > MOST_MS, most = Math.max(MOST_MS, (weak ? 1 : WORTH) * least), full = weak ? most : DEAR * Math.max(MOST_MS, SMALLER * least), fits = (from: number): number => { let k = from; while (k < last && takes(k) > (k === FULL ? full : most) && !(k === FULL && !weak && !this.small)) k++; return k; };
    if (first) { this.by = this.by.map((x) => Math.min(x, FRESH)); const k = fits(0); this.from = null; if (k !== this.at) this.anew = true; this.at = k; this.seen = []; this.calm = 0; this.deaf = BEGINS; this.tried = false; return this.at; }
    if (this.deaf > 0) { this.deaf--; return this.at; }
    if (takes(this.at) > (this.at === FULL ? full : DEAR * most) && this.at < last) { if (this.at === FULL && !weak && !this.small) { if (this.seen.length < ENOUGH) return this.at; this.small = true; } this.to(fits(this.at + 1), true); return this.at; }
    // (too slow, and no pace should help, as if all of it were the page's: once a coarser one is tried, of full size, to see whether that is so)
    if (takes(this.at) <= MOST_MS) this.asked = false; else if (most > MOST_MS && !this.asked && !this.atRest && this.at < FULL && takes(this.at) > DEAR * MOST_MS) { this.asked = true; this.to(FULL); return this.at; }
    const fine = fits(0); this.calm++; if (this.tried && this.calm > 2 * CALM) { this.tried = false; this.patience = 1; }
    if (fine < this.at && this.calm >= SOON * this.patience) this.to(fine); else if (this.at > 0 && this.calm >= CALM * this.patience && takes(this.at - 1) <= (most > MOST_MS ? 1 : REACH) * most) this.to(this.at - 1);
    return this.at;
  }
  /** The pace for a frame as the camera has come to a stand. */
  still(cost: (k: number) => number): number { const k = PACES.findIndex((_, i) => this.takes(cost, i) <= STILL_MS); return k < 0 ? this.at : Math.min(k, this.at); }
  /** The card took so long over a frame that counted so much. */
  took(ms: number, counted: number): void {
    if (!(counted > 0)) return;
    if (this.open) {
      const by = ms / counted, slow = by * this.least > SLOWEST_MS; this.last.push(by); if (this.last.length > STAYS) this.last.shift(); this.slows = slow ? this.slows + 1 : 0; this.slowly = slow ? this.slowly + ms : 0;
      // (so slow that to wait for more frames would be a slide show)
      this.heavy = ms > 2 * SLOWEST_MS ? this.heavy + 1 : 0; if (this.heavy > 1) { this.sure = false; this.is(ms, counted); this.deaf = 0; }
    }
    if (this.deaf > 0) { this.deaf = Math.max(0, this.deaf - Math.floor(ms / TWO_MS)); return; }
    const { seen, ratio: r } = this; seen.push({ ms, counted }); let all = seen.reduce((a, f) => a + f.ms, 0); while (seen.length > LAST || (seen.length > FEW && all - seen[0].ms > SPAN_MS)) all -= seen.shift()!.ms;
    if (this.enough) { const mid = [...this.seen].sort((a, b) => a.ms - r * a.counted - b.ms + r * b.counted)[Math.floor(0.4 * this.seen.length)]; this.is(mid.ms, mid.counted); }
  }
  /** Frames that count so much take so long. The first ever tell how fast the card is; those at another pace than the ones before, how much of it is the galaxy's; all others, what the page has of them now. */
  private is(ms: number, counted: number): void {
    const { at, from } = this; let own = ms - this.ratio * counted;
    if (!this.sure) { this.ratio = ms / counted; this.by = []; own = 0; }
    else if (this.anew && from) {
      const { rested } = this, d = counted - from.counted, was = this.ratio, is = Math.min(Math.max(was + ((own - from.own) * d) / (d * d + ROUGH * ROUGH), rested ? RIGHT[0] * rested : was / 2), rested ? RIGHT[1] * rested : 2 * was);
      this.ratio = is; this.by = []; this.by[from.at] = from.own + (was - is) * from.counted; own = ms - is * counted;
    } else if (!this.anew && this.by[at] !== undefined) { const f = own - this.by[at]; this.by = this.by.map((x) => x + f); }
    // (the galaxy's part takes no longer than all of the frame: a card judged at rest as it woke, four to thirty times too slow on GitHub's Mac, is seen by that to be quicker)
    // (nor has the page more of it than any page has: a card seen too quick at rest)
    if (own < 0 || own > PAGE_MOST) { const quick = own > 0; own = quick ? FRESH : 0; this.ratio = (ms - own) / counted; this.by = []; if (quick && this.rested) this.rested = this.ratio; }
    // (a pace left in a bad moment is not held to be bad for long)
    this.by = this.by.map((x) => x + FADES * (own - x)); this.by[at] = own; this.from = { at, counted, own }; this.anew = false; this.sure = true;
  }
  /** The same of frames drawn at rest to find that out, by a card that had nothing else to do (`whole`: of a finished galaxy): so long at the most. */
  learn(ms: number, counted: number, whole = false): void {
    if (!(counted > 0) || (this.quick && !whole)) return; const fine = this.quick; if (this.saidWhole !== whole) { this.saidWhole = whole; this.said = []; }
    this.judged.push(Math.round(ms)); if (this.judged.length > 12) this.judged.shift(); this.said.push(ms / counted); const best = Math.min(...this.said); if (best * this.least > SLOWEST_MS && this.said.length < LOOKS) return;
    // (a quick one is looked at some times more, as finely as it should manage: the quickest look counts)
    if (!fine || this.said.length >= LOOKS) { this.finely = fine; this.said = []; } this.whole ||= whole; this.quick = this.small = false; this.atRest = this.rested = best; this.ratio = best; this.by = []; this.from = null; this.anew = this.sure = true;
  }
  /** It is known to be quick enough for whole frames. */
  get known(): boolean { return this.quick; }
  /** It was found too slow for whole frames. */
  get barred(): boolean { return !this.quick && this.slow > 0; }
  /** It is to be judged at rest: never was, or was found too slow a good while ago, or was quick with less than a finished galaxy, which is there now (`whole`). Once it was judged by one nothing less counts. */
  asks(whole = false): boolean { return this.quick ? whole && !(this.whole && this.finely) : (whole || !this.whole) && !this.atRest && this.asksIn <= 0; }
  /** At which pace (nothing known yet: a small one). */
  trial(cost: (k: number) => number, whole: boolean): number { const { atRest, ratio } = this, k = this.quick && whole && this.sure ? PACES.findIndex((_, i) => (atRest || ratio) * cost(i) <= FINELY_MS) : -1; return k < 0 ? PACES.length - 2 : k; }
  /** How long till one found too slow is to be judged again (ms). */
  get asksIn(): number { return this.quick || !this.slow ? 0 : this.slow - (performance.now() - this.since); }
  /** Whether this card is too slow for whole frames (`least`: what the coarsest counts). */
  hopeless(least: number, now = performance.now()): boolean {
    this.least = least; const { atRest, last } = this, slows = this.slows >= STAYS && this.slowly >= STAYS_MS; if (this.quick && !(this.open && slows)) return false; this.quick = false;
    // (a mean, not the middle one: of two frames done while the page was busy the second seems to have cost nothing)
    const by = atRest || (last.length < STAYS ? 0 : last.reduce((a, x) => a + x, 0) / last.length); if (by && by * least <= SLOWEST_MS) { this.quick = true; return false; }
    if (atRest || (!this.slow && slows)) { this.slow = this.slow ? ANEW_BY * this.slow : ANEW_MS; this.since = now; this.last = []; this.atRest = this.slows = this.slowly = 0; }
    return this.barred;
  }
  private to(k: number, back = false): void { if (back && this.tried) this.patience = Math.min(AGAIN * this.patience, MOST); this.tried = !back; if (k !== this.at) this.anew = true; this.at = k; this.calm = 0; this.deaf = WAKES; this.seen = []; }
}

/** Frames given to the card and not done yet: how many there are, and how long each took. */
export class Way6 {
  private gl: WebGL2RenderingContext; private pacer: Pacer6; private on: Array<{ f: WebGLSync; at: number; counted: number; whole: boolean; pace: number }> = []; private frames = 0; private done = 0; private looks: ReturnType<typeof setTimeout> | undefined;
  /** (Told in Help and to the tests) of the last frames: when each was given to the card, when it had it done, how long it took over it (ms), at which pace. */
  readonly times: Array<readonly [number, number, number, number]> = [];
  constructor(gl: WebGL2RenderingContext, pacer: Pacer6) { this.gl = gl; this.pacer = pacer; }
  /**
   * A frame was given to the card (below 0: frames to learn from, `whole` of a finished galaxy; `now`: since when it has them). A card is learned from only when it is known to have done all it had: a browser may tell so late when
   * the work before the frames was done that they seem to have taken no time (a Windows computer without a card, once taken for a quick one so).
   */
  sent(counted: number, now = performance.now(), whole = false): void { const { gl } = this; this.on.push({ f: mark6(gl), at: now, counted, whole, pace: this.pacer.at }); if (counted) this.frames++; gl.flush(); this.look(); }
  /** Something else was given to it after a frame: the next one is not to be taken for the slower by that. */
  beside(): void { this.sent(0); }
  /** (Asked every other ms: a browser tells of what the card has done only between two of the page's tasks.) */
  private look(): void { if (this.looks === undefined) this.looks = setTimeout(() => { this.looks = undefined; this.many(); if (this.on.length) this.look(); }, 2); }
  /** How many are on their way. */
  many(now = performance.now()): number {
    const { gl, on } = this; if (gl.isContextLost()) { on.length = this.frames = 0; return 0; }
    // (those found done at one look share the time since the last: nobody saw when each was)
    // (one the card will never tell of, galaxy6-marks.ts, teaches nothing: or no frame would be drawn ever after)
    const did: Array<{ at: number; counted: number; whole: boolean; pace: number }> = []; while (on.length && (told6(gl, on[0].f) || lost6(on[0].f))) { const { f, ...one } = on.shift()!; if (one.counted) this.frames--; did.push(one.counted > 0 && !told6(gl, f) ? { ...one, counted: 0 } : one); gl.deleteSync(f); }
    const from = did.length ? Math.max(did[0].at, this.done) : 0, all = did.reduce((a, d) => a + Math.abs(d.counted), 0); if (did.length) this.done = now;
    for (const { at, counted, whole, pace } of did) {
      if (!counted) continue;
      const ms = ((now - from) * Math.abs(counted)) / all; if (counted < 0) { this.pacer.learn(ms, -counted, whole); continue; } this.pacer.took(ms, counted); this.times.push([at, now, ms, pace]); if (this.times.length > 600) this.times.shift();
    }
    return this.frames;
  }
  free(): void { clearTimeout(this.looks); this.looks = undefined; for (const { f } of this.on.splice(0)) this.gl.deleteSync(f); this.frames = 0; }
}
