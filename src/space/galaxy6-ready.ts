// Look 6 of the galaxies in the app (D3011, D3014): a galaxy on the card, got ready for its pictures, and the pictures one
// photograph is made in. The map's view takes them from here (galaxy6-view.ts), and every other picture
// (galaxy6-final.ts).
import { type Card6, doJobs, guessMakeCosts, type MakeJob, type MakeKind, type MakePart, type Pic } from './galaxy6-card.ts';
import { freeLifted, type Lifted6, liftedOf, liftedRoom, liftJobs, metJobs, veilOf } from './galaxy6-lifted.ts';
import { type Born6, type Fine6, hazeJobs, lightJob, makePrograms } from './galaxy6-make.ts';
import { faintestYoung, farther } from './galaxy6-light.ts';
import { type Made6, Making6, type Staged6 } from './galaxy6-making.ts';
import { Near6, nearPrograms } from './galaxy6-near.ts';
import { addedJob, aroundJobs, atUsual, deepIn, emptyJob, type Eye6, eyeValues, guessPhotoCosts, type Held6, heldOf, leftOf, longLens, type Look6, perPixel, type PhotoJob, type PhotoKind, photoPrograms, PLAIN_LOOK, raysJob, Stars6 } from './galaxy6-photo.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { Sky6 } from './galaxy6-photo-sky.ts';
import { Tone6 } from './galaxy6-photo-tone.ts';
import { Lists6 } from './galaxy6-live-stars.ts';
import { groundKey, landKey, type Plan6 } from './galaxy6-plan.ts';
import { RADIUS } from './galaxy6-settings.ts';
import { type Entry6, nameOnShelf, type Shelf6 } from './galaxy6-shelf.ts';
import { Shelved6, type Whole6 } from './galaxy6-shelved.ts';
import { type Fine6Soft, Soft6, type SoftMaps6 } from './galaxy6-soft.ts';
import { coveredIn } from './galaxy6-touches.ts';
import { olderJobs, tintMap } from './galaxy6-touches-make.ts';
import { burstIn, eyeKey, eyeMoved, heightsAbout, likeOf, measured, METERED, type Meter6 } from './galaxy6-view-eye.ts';
import { COARSER_FS } from './galaxy6-view-glsl.ts';
import { askBright, askGround, askSky, askSoft, askWisps, BESIDE, birthsWork, type Kept6 } from './galaxy6-view-work.ts';

/** The kinds of work here, each with its own cost. */
export type Kind6 = MakeKind | PhotoKind;
export const guessCosts6 = (soft: boolean): Record<Kind6, number> => ({ ...guessMakeCosts(soft), ...guessPhotoCosts(soft) });
export type Parts6 = MakePart<Kind6>[];
export type Jobs6 = MakeJob<Kind6>[];
/** The haze and the stars part the young light where a map 1,118 pixels high begins to show single stars: one galaxy, whatever the window. */
export const FIRST_HIGH = 1118;
/** The most pixels of a picture at rest (as today's: a screen of more has its picture a little enlarged). */
export const MOST_PIXELS = 4.2e6;
/** Where the samples of a picture at rest are taken: the first in the middle of a pixel, three round it; and of a picture with more of them. */
export const SAMPLES = [[0, 0], [0.33, 0], [-0.165, 0.286], [-0.165, -0.286]] as const;
const samplesOf = (n: number): ReadonlyArray<readonly [number, number]> => (n <= SAMPLES.length ? SAMPLES.slice(0, Math.max(n, 1)) : Array.from({ length: n }, (_, i) => { const r = 0.5 * Math.sqrt(i / (n - 1)), a = 2.39996 * i; return [r * Math.cos(a), r * Math.sin(a)] as const; }));

/**
 * Close in, the finer pieces of the gas (galaxy6-near.ts): without a graphics card a view has so many at most (each takes
 * seconds there). With one it has as many as there is room for, however long they take (D3034): their number hung on how
 * quick the card was held to be when the galaxy was got ready, and for a galaxy from this computer's store that was the
 * first guess: 8 of 32, so that every map opened again had its finished dust twice as coarse close in. How many magnitudes
 * fainter stars a step of the zoom shows; the most steps the haze is made anew for.
 */
const PIECES_SOFT = 8, STEP_DEEPER = 5 * Math.log10(2), MOST_STEPS = 5;
/** All there is for a view close in (`Ready6.far`). */
export const ALL = 3;

/** How much nearer than a first view one is (in steps of the zoom). */
export const nearer = (e: Eye6): number => Math.log2(RADIUS / (0.46 * FIRST_HIGH) / perPixel(e));
export const once = (draw: () => void): PhotoJob => ({ kind: 'count', units: 1, step: 1, weight: 1, draw });
/** Begins the programs these jobs ask for, all at once: a card makes several ready beside one another. */
export const begun = <J extends Pick<MakeJob, 'ready'>>(jobs: J[]): J[] => { for (const j of jobs) j.ready?.(); return jobs; };

/** What the processor has made of a galaxy, kept for a card that is lost and comes back (and for its close pieces): the finished one's; the draft's until then. */
let saved: { /** What its foundation and its own births hang on (landKey). */ key: string; ground?: Kept6; births?: Births6; draftBirths?: Births6; draftGround?: Kept6 } | null = null;
/** Births, and the galaxy they are of (groundKey): with other strokes painted its own are the same (D3023). */
interface Births6 { of: string; born: Born6 }

/** Stars counted for a view (`at`: a moving view's, and all that lie in it), so faint (`deep`). */
export interface Sets6 { stars: Stars6; at: Eye6 | null; deep: string }

/** The soft picture's even gas hides less than the finished one's threads, the more so from the side: its exposure is measured with so many times the dust (METERED's heights), and comes out as the finished one's (D3021: within some hundredths; edge on a tenth). */
const SOFT_DUST = [3.5, 2, 1.5, 1.4, 1.3, 1.2] as const;
/** A galaxy on the card, got ready for its pictures. */
export class Ready6 {
  readonly h: Held6; readonly fine: Fine6 | null = null;
  /** Its gas in coarser cells, each a half of the one before along a side: for rays that stand further apart. */
  readonly coarse: Held6[] = [];
  meter: Meter6 = { level: METERED.map(() => 1), share: METERED.map(() => 1) };
  /** The stars of a moving view, and those of a view at rest. */
  private few: Sets6 | null = null; private all: Sets6 | null = null;
  readonly sky: Sky6;
  /** (D3031) Its stars in lists, for a moving view on a graphics card. */
  private listed: Lists6 | null = null; private soft: boolean;
  /** (D3020) The soft picture's galaxy (galaxy6-soft.ts): all its light is smooth, no star of it is drawn; it is seen in quick pictures alone. */
  readonly faint: boolean;
  private card: Card6; private making: Staged6; private s: Plan6['s']; private ground: Kept6 | null;
  /** Close in: the finer pieces of the gas; the haze without the fainter stars drawn there (for how many steps nearer), and the next one being made. */
  near: Near6 | null; private mist: { step: number; pic: Pic; faintest: number } | null = null; private misting: { list: Jobs6; at: { n: number }; pic: Pic } | null = null;
  /** The gas above the layer being made, and its picture (some 100 MB). */
  private lifting: { list: Jobs6; at: { n: number } } | null = null; private body: Lifted6 | null = null; private veil: Lifted6 | null = null;
  constructor(card: Card6, m: Staged6, s: Plan6['s'], fine: Fine6 | null, soft: boolean, ground: Kept6 | null) {
    const gl = card.gl, h = heldOf(m.made!, s);
    this.card = card; this.soft = soft; this.making = m; this.h = h; this.faint = !fine; this.s = s; this.ground = ground; if (fine) this.fine = fine; else this.veil = h.lifted = veilOf(card, s, h.gas);
    for (let n = h.gas.w / 2; n >= 256 && this.coarse.length < 3; n /= 2) this.coarse.push({ ...h, gas: card.pic(n, n, gl.RGBA16F, true) });
    this.sky = new Sky6(card, h.facts); this.near = m.made!.close && ground && fine?.pieces ? new Near6(card, s, m.made!, () => ground, fine.pieces, !!fine.wides) : null;
    if (this.near) { this.near.most = Math.min(soft ? PIECES_SOFT : this.near.room, this.near.room); if (!soft) for (const [vs, fs] of [...nearPrograms(), ...photoPrograms(true, !!s.own, !!s.sheet.sway)]) card.ahead(vs, fs); }
  }
  /** (D3030) All it is, to be kept on this computer; null: it has not all its pieces (yet), or is but a soft picture's. */
  get all6(): Whole6 | null { const wide = this.near?.kept ?? null; return this.faint || !this.ground || (this.near && !wide) ? null : { made: this.making.made!, ground: this.ground, wide, meter: this.meter }; }
  /** (D3041) Its maps, for the layers of its 2D map (galaxy-map-pack.ts). */
  get made(): Made6 { return this.making.made!; }
  private set(): Sets6 { return { stars: new Stars6(this.card, this.h), at: null, deep: '' }; }
  get moving(): Sets6 { return (this.few ??= this.set()); }
  get resting(): Sets6 { return (this.all ??= this.set()); }
  get lists(): Lists6 { return (this.listed ??= new Lists6(this.card, this.soft)); }
  /** Lets go of what is soon made again: the card is wanted for something else. */
  rest(): void { for (const s of [this.few, this.all]) s?.stars.free(); this.listed?.free(); this.few = this.all = this.listed = null; this.settle(); this.near?.rest(); if (!this.misting) { this.card.free(this.mist?.pic); this.mist = null; } }
  /** What is to be done before its first picture: the coarser gas; the exposure from every height (the soft picture's: when a view asks for it, `metering`; `known`: it was measured before). */
  jobs(known?: Meter6): Jobs6 {
    const { card, h } = this; if (known) { this.meter = known; METERED.forEach((_, i) => this.met.add(i)); }
    return begun<Jobs6[number]>([
      ...this.coarse.map((c, i) => card.pass<PhotoKind>('count', c.gas, WHOLE_VS, COARSER_FS, () => ({ u_from: i ? this.coarse[i - 1].gas : h.gas }), 5)),
      ...this.tinted(), ...(this.faint || known ? [] : this.meterAt(METERED.map((_, i) => i))),
    ]);
  }
  /** (D3023) The colours laid over its light by hand: a map of their own, which only the light's rays read. */
  private tinted(): MakeJob[] {
    const was = this.h.tint, map = tintMap(this.card, this.s, this.faint ? 1024 : undefined); if (!map && !was) return [];
    return [...(map?.jobs ?? []), this.card.once(() => { for (const h of [this.h, ...this.coarse]) h.tint = map?.pic ?? null; this.card.free(was); })];
  }
  /** The heights at which the exposure is known or being measured. */
  private met = new Set<number>();
  /** The exposure from some of the heights, each from a small picture with all the light smooth. */
  private meterAt(which: readonly number[]): PhotoJob[] {
    if (!which.length) return [];
    const { card, h } = this, gl = card.gl, seen = this.coarse[1] ?? this.coarse[0] ?? h, rays = atUsual(seen), all = seen.bare ? atUsual({ ...seen, bare: undefined }) : null;
    const smooth = { ...leftOf({ old: 9, aged: 9, young: h.faintest }, 0, h.facts.thrown) }, plane = coveredIn(this.s), { level, share } = this.meter;
    // (D3030: worked out by the workers, all heights at once, the last one's answer waited for; the soft picture's are a sixteenth of it, and done here)
    const told: Promise<void>[] = [], bright = async (o: Parameters<typeof measured>, then: (m: { level: number; share: number }) => void): Promise<void> => { then(await askBright(...o)); };
    return [
      ...which.flatMap((i) => {
        this.met.add(i); let first: Promise<void> | null = null;
        // (the soft picture's from a smaller one; but not edge on: the disc would be a pixel thick there and taken for twice as bright, and the picture come out dark)
        const by = this.faint && METERED[i] ? 4 : 1, w = Math.round(479 / by), high = 280 / by, light = card.pic(w, high, gl.RGBA16F, false), through = card.pic(w, high, gl.RGBA8, false);
        const by_ = (a: Float32Array, set?: number): Parameters<typeof measured> => [a, w, high, h.facts.print, by, burstIn(h.facts.burst, METERED[i], high), plane && { plane, lat: METERED[i] }, set, likeOf(h.facts)];
        const taken = (of: Held6, then: (m: { level: number; share: number }) => void, set?: () => number): PhotoJob[] => [
          raysJob(card, of, longLens(METERED[i], -60, 0, w, high), this.faint ? { ...PLAIN_LOOK, dust: SOFT_DUST[i] } : PLAIN_LOOK, smooth, { light, through }, { soft: this.faint }),
          ...card.back(light, (a) => { if (this.faint) then(measured(...by_(a, set?.()))); else told.push((first = (first ?? Promise.resolve()).then(() => bright(by_(a, set?.()), then)))); }).map((j): PhotoJob => ({ ...j, kind: 'count' })),
        ];
        return [
          ...taken(rays, (m) => { level[i] = m.level; share[i] = m.share; }),
          // (but what is painted is held back like all that is bright, so that it does not burn out)
          ...(all ? taken(all, (m) => { share[i] = Math.min(share[i], m.share); }, () => level[i]) : []),
          once(() => card.free(light, through)),
        ];
      }),
      ...(this.faint ? [] : card.meanwhile(() => Promise.all(told), () => {})).map((j): PhotoJob => ({ ...j, kind: 'count' })),
    ];
  }
  /** The same gas and stars with other smooth lights (`s`; `lights`: its foundation's): a dial of the middle's light turned (D3020). */
  relit(s: Plan6['s'], lights: Kept6['lights']): Jobs6 {
    const { card } = this, gl = card.gl, m = this.making.made!, n = Math.round(Math.sqrt(lights.length / 4)), pic = card.pic(n, n, gl.RGBA16F, true, lights); this.s = s;
    // (its plain numbers are one list for all its coarser gas)
    Object.assign(this.h.facts, heldOf(m, s).facts); for (const q of [this.few, this.all]) if (q) q.deep = ''; this.met.clear(); this.listed?.free(); this.listed = null;
    return begun<Jobs6[number]>([lightJob(card, s, pic, m.light, m.ly), ...(m.bare?.light ? [lightJob(card, s, pic, m.bare.light, m.ly)] : []), ...olderJobs(card, s, m.light), once(() => card.free(pic)), ...this.tinted(), ...this.meterAt(METERED.map((_, i) => i))]);
  }
  /** What of the exposure a view needs and is not known yet: the two heights it lies between. */
  metering(e: Eye6): PhotoJob[] { return this.faint ? this.meterAt(heightsAbout(e).filter((i) => !this.met.has(i))) : []; }
  /** The gas lifted above the layer: made when the galaxy is first at rest seen from the side, where alone it shows; the work goes on where it was left. */
  lift(): { list: Jobs6; at: { n: number } } {
    if (this.lifting) return this.lifting;
    const { card, s } = this, m = this.making.made!, body = this.body = liftedRoom(card, s), on = this.lifting = { list: [] as Jobs6, at: { n: 0 } };
    on.list.push(...begun(liftJobs(card, s, m.more, liftedOf(s, m), body)), once(() => { for (const b of [this.h, ...this.coarse]) b.lifted = body; this.lifting = null; }));
    return on;
  }
  /** Lets go of it again. */
  settle(): void { if (this.lifting || !this.body) return; for (const b of [this.h, ...this.coarse]) b.lifted = null; freeLifted(this.card, this.body); this.body = null; }
  /** The gas whose cells are as coarse as rays this far apart (units) can still follow. */
  gasFor(apart: number): Held6 { let b = this.h; for (const c of this.coarse) if (40 / c.gas.w <= 0.95 * apart) b = c; return b; }
  /** The haze's step for every view (a film's frame between two of them); null: each has its own. */
  only: number | null = null;
  /** How many steps nearer a view is than those the haze was made for. */
  step(e: Eye6): number { return this.only !== null ? this.only : this.near ? Math.min(Math.max(Math.round((faintestYoung(1000 * this.h.facts.unit * farther(this.h.facts.unit) * perPixel(e), this.h.facts.unit, this.h.facts.blaze) - this.h.faintest) / STEP_DEEPER), 0), MOST_STEPS) : 0; }
  /** The galaxy as a view takes it: its gas as coarse as rays `apart` (units) can follow; close in the finer pieces there are, and the haze that fits best. (`gas`: other cells of the whole galaxy's.) */
  heldFor(e: Eye6, apart = perPixel(e), gas = this.gasFor(apart)): Held6 {
    const near = this.near?.close(e, apart) ?? null, n = this.step(e), m = this.mist, thin = m && Math.abs(m.step - n) < n ? m : null;
    return near || thin ? { ...gas, near, ...(thin ? { haze: thin.pic, faintest: thin.faintest } : {}) } : gas;
  }
  /** How much of what a view close in asks for is there, of ALL: the haze for its stars; pieces in every place, those of its own fineness. */
  far(e: Eye6): number { return this.near ? this.near.stage(e) + (this.step(e) && this.step(e) !== this.mist?.step ? 0 : 1) : ALL; }
  /** Whether it is a whole view: the galaxy's own cells are as fine as it asks for. */
  whole(e: Eye6): boolean { return !this.near?.wanted(e); }
  /** The work on what is not there yet, a part at a time; it goes on where it was left. */
  nearer(e: Eye6): { list: Jobs6; at: { n: number } } | null {
    const n = this.step(e); if (this.misting) return this.misting; if (!this.near) return null;
    if (!n || n === this.mist?.step) {
      // (a card without room for them: close in the whole galaxy's cells are shown larger)
      try { return this.near.next(e); } catch (error) { if (this.card.gl.isContextLost()) throw error; console.error('A galaxy of look 6 stays without finer pieces:', error); if (this.near.widely) this.near.rest(true); else { this.near.free(); this.near = null; } return null; }
    }
    this.near.pause();
    const { card, s } = this, m = this.making.made!, faintest = this.h.faintest + n * STEP_DEEPER, pic = card.pic(m.haze.w, m.haze.h, card.gl.RGBA16F, true), on = this.misting = { list: [] as Jobs6, at: { n: 0 }, pic };
    on.list.push(...hazeJobs(card, s, m.more, m.gas, m.list, m.births.born, faintest, pic, m.ly, () => {}, m.kept, m.lain && { laid: m.lain, own: m.bare!.gas! }, undefined, BESIDE), once(() => { card.free(this.mist?.pic); this.mist = { step: n, pic, faintest }; this.misting = null; }));
    return on;
  }
  /**
   * The work of a view's light at rest, or of a part of a larger picture's: its stars counted unless they are; every
   * pixel its rays (`from` to `to` of so many), every star, the sky (`big`: how large what counts in pixels is drawn there).
   */
  light(f: Light6, h: Held6, e: Eye6, look: Look6, o: { lifted: boolean; from?: number; to?: number; of?: number; big?: number }): PhotoJob[] {
    const { card } = this, d = deepIn(h, e), set = this.resting, key = eyeKey(e), seen = [key, d.young].join(), { from = 0, to = 1, of = SAMPLES.length } = o, lifted = o.lifted && h.lifted ? 'still' : null, met = lifted ? metJobs(card, h.lifted!, e, eyeValues(e), h.facts.warp, key, h.facts.own?.side) : [], left = leftOf(d, look.stars, h.facts.thrown);
    const first = from ? [] : [
      once(() => { f.under = ''; }),
      ...(set.deep === seen ? [] : [once(() => { set.deep = ''; }), ...set.stars.count(h, e, d), once(() => { set.deep = seen; })]),
      raysJob(card, h, e, look, left, { light: f.smooth, through: f.through }, { lifted }), emptyJob(card, f.points), emptyJob(card, f.heaven),
      ...set.stars.draw(h, e, look, d, f.points, { lifted }), ...aroundJobs(card, h, e, f.through, f.points), this.sky.draw(e, f.through, 1, f.heaven, o.big),
    ];
    return [...met, ...first, ...samplesOf(of).slice(Math.max(from, 1), to).flatMap(([x, y], i) => { const n = Math.max(from, 1) + i; return [raysJob(card, h, eyeMoved(e, x, y), look, left, { light: f.one, through: f.through }, { shift: n / of, lifted }), addedJob(card, f.one, f.smooth, 1 / (n + 1))]; })];
  }
  free(): void { this.rest(); this.near?.free(); this.sky.free(); freeLifted(this.card, this.body); this.card.free(this.veil?.body, this.h.tint, this.mist?.pic, this.misting?.pic, ...this.coarse.map((c) => c.gas)); this.making.dispose(); }
}

/** How far a galaxy is to be made: its soft picture (the studio's, D3020), the draft, the finished one. */
export type Goal6 = 'soft' | 'draft' | 'whole';
const GOALS: readonly Goal6[] = ['soft', 'draft', 'whole'];
/** How finely each is made (`soft` missing: the draft comes first). */
export interface Fines6 { soft?: Fine6Soft; draft: Fine6; whole: Fine6 }
/** One of the three on its way: what the processor makes for it, once asked. (`lies`: the finished one is kept on this computer, D3030.) */
interface Left6 { name: Goal6; fine: Fine6 | Fine6Soft; ground: Promise<Kept6> | null; have: Kept6 | null; soft: SoftMaps6 | null; failed?: unknown; known?: Births6; lies?: Entry6 }

/** A galaxy on its way: in the studio its soft picture first; the draft, then the finished one. */
export class Galaxy6 {
  key: string; plan: Plan6;
  /** What its gas and births hang on (groundKey); its foundation and its own births alone (landKey). */
  readonly ground: string; private land: string;
  /** What its pictures are taken of; the finished one, ready to take its place. */
  now: Ready6 | null = null; next: Ready6 | null = null;
  /** All done with (`whole`: the finished one is there), and how far the one in hand is. */
  whole = false; error: unknown = null;
  /** A picture other than the map's view is being made of it: it is not let go of meanwhile (`orphan`: but as soon as that is done). */
  lent = false; orphan = false;
  readonly times: Record<string, number> = {};
  private card: Card6; private soft: boolean; private keep: boolean; private parts: number; private stop = new AbortController(); private t0 = performance.now();
  private left: Left6[]; private counted: (p: Plan6) => Plan6; private relighting = false; private goal: Goal6 = 'soft'; private grounds = new Map<number, Promise<Kept6>>(); private kept: NonNullable<typeof saved> | null = null;
  private making: Staged6 | null = null; private ready: { r: Ready6; jobs: Jobs6; at: { n: number } } | null = null;
  /** (D3030) The name it is kept under on this computer (none: it is not to be), and whether it is, or need not be tried again; the ways it would be made, were it not; whether that is still being asked. */
  name = ''; kept6 = false; private begun = false; private ways: Left6[] | null = null; private shelf: Shelf6 | null = null; private asking = false; private finest: Fine6;
  /** (`draft` the same as `whole`: no draft. `keep`: what the processor makes of it is kept, for a card that comes back. `goal`: no further than that until `aim` says so. `shelf`: where it may lie finished.) */
  constructor(card: Card6, key: string, plan: Plan6, fine: Fines6, soft: boolean, keep = true, goal: Goal6 = 'whole', shelf: Shelf6 | null = null) {
    this.card = card; this.key = key; this.ground = groundKey(plan); this.land = landKey(plan); this.soft = soft; this.keep = keep;
    // (tests: only a share of the clusters)
    const share = fine.whole.clusters ?? 1, one = (name: Goal6, f: Fine6 | Fine6Soft): Left6 => ({ name, fine: f, ground: null, have: null, soft: null });
    this.counted = (p) => (share < 1 ? { ...p, s: { ...p.s, births: { ...p.s.births, clusters: p.s.births.clusters * share }, few: share } } : p); this.plan = this.counted(plan);
    this.left = [...(fine.soft ? [one('soft', fine.soft)] : []), ...(fine.draft === fine.whole ? [] : [one('draft', fine.draft)]), one('whole', fine.whole)];
    this.parts = this.left.filter((j) => j.name !== 'soft').length; this.finest = fine.whole;
    if (shelf) {
      this.shelf = shelf; this.name = nameOnShelf(key, fine.whole);
      if (shelf.told) this.fromShelf(); else { this.asking = true; void shelf.look().then(() => { this.asking = false; if (this.stop.signal.aborted) return; this.fromShelf(); this.aim(this.goal); }); }
    }
    this.aim(goal);
  }
  /** (D3030) If it lies finished on this computer it is fetched, in place of all its making. */
  private fromShelf(): void {
    const e = this.shelf!.at(this.name); if (!e) return;
    this.ways = this.left; this.left = [{ name: 'whole', fine: this.finest, ground: null, have: null, soft: null, lies: e }]; this.parts = 1; this.kept6 = true;
    if (!this.soft && this.finest.pieces) this.ahead(photoPrograms(true, !!this.plan.s.own, !!this.plan.s.sheet.sway));
  }
  /** What lay there is not to be had: it is made after all. */
  private notFromShelf(): void {
    this.making?.dispose(); this.making = null; this.left = this.ways!; this.ways = null; this.parts = this.left.filter((j) => j.name !== 'soft').length; this.kept6 = false;
    if (!this.card.gl.isContextLost()) void this.shelf!.drop(this.name).catch(() => {}); this.aim(this.goal);
  }
  /** It may be made as far as this now: the processor begins with what that asks for. */
  aim(goal: Goal6): void {
    if (this.goal !== goal && GOALS.indexOf(goal) > GOALS.indexOf(this.goal)) this.goal = goal;
    if (this.asking) return;
    for (const j of this.left) if (j.lies) this.making ??= new Shelved6(this.card, this.shelf!, this.name, j.lies); else if (GOALS.indexOf(j.name) <= GOALS.indexOf(this.goal) && !j.ground) this.begin(j);
  }
  /** Whether it can become this one by other smooth lights alone, and at once: it is finished, and what they are laid from is there. */
  becomes(ground: string): boolean { return this.whole && !this.next && !!this.now && !this.now.faint && !this.error && !this.lent && this.ground === ground && saved?.key === this.land && !!saved.ground; }
  /** The finished galaxy with other smooth lights: a second's work in place of a minute's. */
  relight(key: string, plan: Plan6): void {
    const r = this.now!; this.key = key; if (this.shelf) this.name = nameOnShelf(key, this.finest); this.kept6 = false; this.plan = this.counted(plan); this.t0 = performance.now(); this.relighting = true; this.now = null; this.whole = false;
    this.left = [{ name: 'whole', fine: r.fine!, ground: null, have: saved!.ground!, soft: null }]; this.ready = { r, jobs: r.relit(this.plan.s, saved!.ground!.lights), at: { n: 0 } };
  }
  private ahead(l: ReadonlyArray<readonly [string, string]>): void { for (const [vs, fs] of l) this.card.ahead(vs, fs); }
  private begin(j: Left6): void {
    if (!this.begun) { this.begun = true; void askSky(this.plan.s.lot, this.plan.s.print); if (!this.soft) this.ahead(makePrograms()); }
    const { s, courses } = this.plan, told = (): void => { this.times[`${j.name}Ground`] ??= Math.round(performance.now() - this.t0); }, bad = (e: unknown): void => { j.failed = e; };
    if (j.name === 'soft') { const maps = askSoft(this.land, s, courses, j.fine.ground); j.ground = maps as unknown as Promise<Kept6>; maps.then((m) => { j.soft = m; told(); }, bad); return; }
    if (this.keep && saved?.key !== this.land) saved = { key: this.land }; if (j.name === 'whole' && (j.fine as Fine6).pieces) askWisps().catch(() => {});
    const kept = (this.kept ??= saved?.key !== this.land ? { key: this.land } : this.keep ? saved : { ...saved }), last = this.left[this.left.length - 1], cells = kept.ground ? last.fine.ground : j.fine.ground, had = cells === last.fine.ground ? kept.ground : kept.draftGround;
    // (a galaxy whose finished one was made before starts its draft from the same foundation and the same clusters)
    if (!this.grounds.has(cells)) this.grounds.set(cells, had ? Promise.resolve(had) : askGround(s, courses, cells, this.stop.signal).then((g) => { if (cells === last.fine.ground) kept.ground = g; else kept.draftGround = g; return g; }));
    j.known = j.name === 'whole' ? kept.births : kept.births ?? kept.draftBirths; j.ground = this.grounds.get(cells)!; j.ground.then((g) => { j.have = g; told(); }, bad);
  }
  /** What it is at and what is there for it, for the tests: the goal; each one left (its processor's part asked, there, failed); the stage of the making. */
  get waits(): string { return `goal ${this.goal}${this.asking ? ' (asks what is kept)' : ''}; ${this.left.map((j) => `${j.name}${j.lies ? ' kept here' : ''}${j.ground ? ' asked' : ''}${j.have || j.soft ? ' there' : ''}${j.failed ? ' failed' : ''}`).join(', ')}; ${this.making ? `making ${this.making.at}; ` : ''}${this.ready ? `ready ${this.ready.jobs.length} ${this.ready.jobs[0]?.kind} ${this.ready.jobs[0]?.ready ? this.ready.jobs[0].ready() : 'free'}` : ''}`; }
  /** Whether one is half made on the card. */
  get busy(): boolean { return !!this.making || !!this.ready; }
  /** How far all of it is (of 1). */
  get share(): number { return this.whole ? 1 : (this.done - 2 + this.parts) / this.parts; }
  /** How far it is: 0 to 1 the draft, to 2 the finished one. */
  get done(): number { const j = this.left[0]; return !j ? 2 : j.name === 'soft' ? 0 : (j.name === 'draft' ? 0 : 1) + 0.97 * (this.ready ? 1 : this.making?.done ?? 0); }
  /** Goes on with the making for so long: what was sent to the card. */
  work(ms: number, unit: (k: Kind6) => number): Parts6 {
    try { return this.make(ms, unit); } catch (e) {
      // (the finished one cannot be made here: the draft stays)
      if (!this.now || this.now.faint || this.card.gl.isContextLost()) throw e;
      console.error('A galaxy of look 6 stays a draft:', e); this.making?.dispose(); if (this.ready) this.ready.r.free(); this.making = null; this.ready = null; this.left = []; this.whole = true; return [];
    }
  }
  private make(ms: number, unit: (k: Kind6) => number): Parts6 {
    const j = this.left[0], parts: Parts6 = [];
    if (j && !this.next) this.card.stop();
    if (j?.failed && !this.next) throw j.failed;
    // (D3023: a soft picture's maps are let go of once it is made: what was left to do on it then was never done, and the map waited for ever)
    if (!j || this.next || this.error || !(j.have || j.soft || j.lies || this.ready)) return parts;
    if (!this.making && !this.relighting) {
      const { s, ly } = this.plan, pc = (1000 * s.unit * RADIUS) / (0.46 * FIRST_HIGH), fine = j.fine as Fine6;
      this.making = j.lies ? new Shelved6(this.card, this.shelf!, this.name, j.lies) : j.soft ? new Soft6(this.card, s, j.soft, { ly, pc, fine: j.fine as Fine6Soft }) : new Making6(this.card, s, j.have!, { ...birthsWork(s, j.ground!, this.stop.signal, j.known?.of === this.ground ? undefined : j.known?.born), ...(j.known?.of === this.ground ? { known: j.known.born } : {}) }, { ly, pc, fine, close: !!fine.pieces });
    }
    if (this.making && !this.making.made) parts.push(...this.making.paint(ms, unit));
    const lay = this.making instanceof Shelved6 ? this.making : null; if (lay?.lost) { this.notFromShelf(); return parts; }
    if (this.making && !this.making.made) return parts;
    if (!this.ready) {
      if (lay) { j.have = lay.ground; if (this.keep) saved = { key: this.land, ground: lay.ground! }; }
      const making = this.making!, r = new Ready6(this.card, making, this.plan.s, j.soft ? null : j.fine as Fine6, this.soft, j.have); j.soft = null; this.ready = { r, jobs: [...r.jobs(lay?.meter ?? undefined), ...(lay?.wide && r.near ? r.near.take(lay.wide) : [])], at: { n: 0 } };
      this.times[`${j.name}Made`] = Math.round(performance.now() - this.t0);
      if (j.name !== 'soft' && this.keep && !this.card.gl.isContextLost() && saved?.key === this.land) { const births = { of: this.ground, born: making.made!.births }; if (j.name === 'whole') { saved.births = births; saved.draftBirths = saved.draftGround = undefined; } else saved.draftBirths = births; }
    }
    const spent = parts.reduce((a, p) => a + p.est, 0), q = this.ready; if (spent < 0.8 * ms) parts.push(...doJobs(q.jobs, q.at, ms - spent, unit));
    if (!q.jobs.length) {
      this.left.shift(); this.making = null; this.ready = null; this.relighting = false; this.times[j.name] = Math.round(performance.now() - this.t0);
      if (this.now) this.next = q.r; else this.now = q.r;
      if (!this.left.length) this.whole = true;
    }
    return parts;
  }
  /** What is half made is let go of, to be begun again (its foundation and clusters are kept); and what is soon made again. */
  rest(): void { if (this.lent) return; if (this.relighting) { this.ready?.r.rest(); return; } this.making?.dispose(); if (this.ready) this.ready.r.free(); this.making = null; this.ready = null; this.now?.rest(); }
  /** The finished galaxy in the draft's place. */
  finish(): void { if (this.next) { this.now?.free(); this.now = this.next; this.next = null; } }
  /** Done with: let go of, at once or once the picture is made that is taken of it. */
  release(): void { if (this.lent) this.orphan = true; else this.free(); }
  free(): void { this.stop.abort(); this.making?.dispose(); if (this.ready) this.ready.r.free(); this.now?.free(); this.next?.free(); this.now = this.next = null; this.making = null; this.ready = null; this.left = []; }
}

/** The pictures a photograph's light is taken in, for one size: the smooth light, the points, the sky, what the dust leaves of that; one sample more. */
export class Light6 {
  readonly w: number; readonly h: number; readonly smooth: Pic; readonly points: Pic; readonly heaven: Pic; readonly through: Pic; protected card: Card6; private more: Pic | null = null;
  /** Which sky the studio's soft picture has left in `heaven`, seen how ('': another's, or none). */
  under = '';
  constructor(card: Card6, w: number, h: number) {
    const gl = card.gl;
    this.card = card; this.w = w; this.h = h; this.smooth = card.pic(w, h, gl.RGBA16F, true); this.points = card.pic(w, h, gl.RGBA16F, true); this.heaven = card.pic(w, h, gl.RGBA16F, true); this.through = card.pic(w, h, gl.RGBA8, false);
  }
  get one(): Pic { return (this.more ??= this.card.pic(this.w, this.h, this.card.gl.RGBA16F, false)); }
  free(): void { this.card.free(this.smooth, this.points, this.heaven, this.through, this.more); }
}
/** Those, the developing, and a moving view's few rays. */
export class Frame6 extends Light6 {
  readonly tone: Tone6;
  /** Which view's light it holds. */
  holds = ''; private little: { light: Pic; through: Pic; by: number } | null = null;
  constructor(card: Card6, w: number, h: number) { super(card, w, h); this.tone = new Tone6(card, w, h); }
  /** The smaller pictures of a view whose rays stand `by` pixels apart. */
  few(by: number): { light: Pic; through: Pic } {
    if (this.little?.by !== by) { const { card } = this, w = Math.ceil(this.w / by), h = Math.ceil(this.h / by); if (this.little) card.free(this.little.light, this.little.through); this.little = { light: card.pic(w, h, card.gl.RGBA16F, true), through: card.pic(w, h, card.gl.RGBA8, true), by }; }
    return this.little;
  }
  override free(): void { super.free(); this.tone.free(); this.card.free(this.little?.light, this.little?.through); }
}

