// Look 6 in the app's maps (D3011; docs/research/galaxy-look/PLAN.md, section 4): a galaxy made while the map goes on, a
// draft first and the finished one in its place later, and its pictures: a quick one while the view moves, all of it at
// rest. All the card's work goes in the engine's short slices (galaxy-volume.ts, D900), which hands out the time and
// learns what each kind of work costs; the processor's part is the workers' (galaxy6-view-work.ts).
//
// What is on the canvas is always a picture that is finished: the last one, laid where the view of now has it
// (galaxy6-view-eye.ts, `follows`), passing softly into the next.
import { type Card6, doJobs, guessMakeCosts, type MakeJob, type MakeKind, type MakePart, type Pic } from './galaxy6-card.ts';
import { type Born6, type Fine6, hazeJobs, liftedMap, liftJobs, makePrograms } from './galaxy6-make.ts';
import { along, faintestYoung } from './galaxy6-light.ts';
import { Making6 } from './galaxy6-making.ts';
import { Near6, nearPrograms, pieceWork } from './galaxy6-near.ts';
import { deepIn, type Deep6, emptyJob, type Eye6, Glow6, guessPhotoCosts, type Held6, heldOf, leftOf, type Left6, longLens, type Look6, perPixel, type PhotoJob, type PhotoKind, photoPrograms, PLAIN_LOOK, raysJob, showsLifted, Stars6 } from './galaxy6-photo.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { Sky6 } from './galaxy6-photo-sky.ts';
import { FROM_AFAR, youngShare } from './galaxy6-photo-stars.ts';
import { curveOf, DEVELOP, Tone6, tonePrograms } from './galaxy6-photo-tone.ts';
import type { Plan6 } from './galaxy6-plan.ts';
import { RADIUS } from './galaxy6-settings.ts';
import { above, exposureAt, eyeAt, eyeKey, eyeMoved, eyeOf, follows, measured, METERED, type Meter6, shownIn } from './galaxy6-view-eye.ts';
import { COARSER_FS, GROWN_FS, SAME_FS, SHOW_FS } from './galaxy6-view-glsl.ts';
import type { On6 } from './galaxy6-view-on.ts';
import { askGround, birthsWork, type Kept6 } from './galaxy6-view-work.ts';
import type { SpaceView } from './space-view.ts';

/** The kinds of work here, each with its own cost. */
export type Kind6 = MakeKind | PhotoKind;
export const guessCosts6 = (soft: boolean): Record<Kind6, number> => ({ ...guessMakeCosts(soft), ...guessPhotoCosts(soft) });
type Parts6 = MakePart<Kind6>[];
type Jobs6 = MakeJob<Kind6>[];
/** What the engine gives and takes. */
export interface Host6 {
  /** The time (ms) that may be asked of the card now (0: not now); what was sent; work to go on with between two frames; what a unit of a kind costs. */
  allow(): number; sent(parts: Parts6): void; pump(f: () => void): void; unit(kind: Kind6): number;
}

/** The haze and the stars part the young light where a map 1,118 pixels high begins to show single stars: one galaxy, whatever the window. */
const FIRST_HIGH = 1118;
/** How long a view counts as moving after its last change; how long one picture takes to pass into the next: into and out of the quick picture, to the finished galaxy (ms). */
const MOVING_MS = 140, FADE_MS = 220, FINISH_MS = 500;
/** The most pixels of a picture at rest (as today's: a screen of more has its picture a little enlarged); the time the making may take of a frame while the view moves (ms). */
const MOST_PIXELS = 4.2e6, MAKE_MOVING = 8;
/**
 * The far sky slides past fast as the view turns (a degree is some 130 pixels, the lens being long): a camera would see it
 * blur away. It is dimmed so: to a half where it goes this far (pixels) in a 60th of a second.
 */
const BLURS = 8;
/** A view at rest whose galaxy or picture is being made is drawn again only so often (ms): the work goes on between the frames (the engine's pumps, which wait at most 300 ms for a frame). */
const LATER_MS = 120;
/** Not asked for a frame for so long (ms), it lets go of what is soon made again (half of what it holds on the card). */
const AWAY_MS = 60e3;
/** Where the samples of a picture at rest are taken: the first in the middle of a pixel, three round it. */
const SAMPLES = [[0, 0], [0.33, 0], [-0.165, 0.286], [-0.165, -0.286]] as const;

/** How a moving picture is made: its size, how many of its pixels share a ray (along one side), how many fewer stars (in steps of the zoom: 1 is a quarter of them). */
interface Quick6 { scale: number; by: number; fewer: number }
/** The finest that keeps up is taken as a movement begins. */
const QUICK: readonly Quick6[] = [{ scale: 1, by: 2, fewer: 0 }, { scale: 1, by: 3, fewer: 0.5 }, { scale: 0.75, by: 2, fewer: 1 }, { scale: 0.5, by: 2, fewer: 1.5 }];
/**
 * A moving picture is to take no longer than this on a card (ms), in slices so short that the page keeps its 60 frames a
 * second: the last picture follows the view meanwhile. (Without a card the page is slower than that anyway.) What the
 * developing costs a pixel (in the card's units of `tone`).
 */
const QUICK_MS = 28, MOVING_SLICE = 14, TONE_UNITS = 32;
/** About how many stars a moving picture draws on the first of these ways, by the zoom (counted on the Milky Way). */
const QUICK_STARS = [[0.5, 1.5, 2.5], [0.4e6, 1.1e6, 3e6]] as const;
/** The stars of a moving view are counted for one so many times as wide and high: they serve until it has moved beyond that. */
const ROOM = 1.25;

/**
 * Close in, the finer pieces of the gas (galaxy6-near.ts): those of a view are to be made in this time at most (ms: on a
 * slower card they are coarser), never fewer than so many. How many magnitudes fainter stars a step of the zoom shows; the
 * most steps the haze is made anew for.
 */
const PIECES_MS = 6000, PIECES_LEAST = 8, STEP_DEEPER = 5 * Math.log10(2), MOST_STEPS = 5;
/** All there is for a view close in (`Ready6.far`). */
const ALL = 3;

/** How much nearer than a first view one is (in steps of the zoom). */
const nearer = (e: Eye6): number => Math.log2(RADIUS / (0.46 * FIRST_HIGH) / perPixel(e));
const once = (draw: () => void): PhotoJob => ({ kind: 'count', units: 1, step: 1, weight: 1, draw });
/** Begins the programs these jobs ask for, all at once: a card makes several ready beside one another. */
const begun = <J extends Pick<MakeJob, 'ready'>>(jobs: J[]): J[] => { for (const j of jobs) j.ready?.(); return jobs; };

/** What the processor has made of a galaxy, kept for a card that is lost and comes back (and for its close pieces): the finished one's; the draft's until then. */
let saved: { key: string; ground?: Kept6; births?: Born6; draftBirths?: Born6; draftGround?: Kept6 } | null = null;

/** Stars and pink clouds counted for a view (`at`: a moving view's, and all that lie in it), so faint (`deep`). */
interface Sets6 { stars: Stars6; glow: Glow6; at: Eye6 | null; deep: string }

/** A galaxy on the card, got ready for its pictures. */
class Ready6 {
  readonly h: Held6; readonly fine: Fine6;
  /** Its gas in coarser cells, each a half of the one before along a side: for rays that stand further apart. */
  readonly coarse: Held6[] = [];
  meter: Meter6 = { level: METERED.map(() => 1), share: METERED.map(() => 1) };
  /** The stars of a moving view, and those of a view at rest. */
  private few: Sets6 | null = null; private all: Sets6 | null = null;
  readonly sky: Sky6;
  private card: Card6; private making: Making6; private s: Plan6['s'];
  /** Close in: the finer pieces of the gas; the haze without the fainter stars drawn there (for how many steps nearer), and the next one being made. */
  near: Near6 | null; private mist: { step: number; pic: Pic; faintest: number } | null = null; private misting: { list: Jobs6; at: { n: number }; pic: Pic } | null = null;
  /** The gas above the layer being made, and its picture (some 100 MB). */
  private lifting: { list: Jobs6; at: { n: number } } | null = null; private body: Pic | null = null;
  constructor(card: Card6, m: Making6, s: Plan6['s'], fine: Fine6, soft: boolean, ground: Kept6, unit: (k: Kind6) => number) {
    const gl = card.gl, h = heldOf(m.made!, s);
    this.card = card; this.making = m; this.h = h; this.fine = fine; this.s = s;
    for (let n = h.gas.w / 2; n >= 256 && this.coarse.length < 3; n /= 2) this.coarse.push({ ...h, gas: card.pic(n, n, gl.RGBA16F, true) });
    this.sky = new Sky6(card, h.facts.lot); this.near = m.made!.close && fine.pieces ? new Near6(card, s, m.made!, () => ground, fine.pieces) : null;
    if (this.near) { this.near.most = Math.min(Math.max(Math.floor(PIECES_MS / pieceWork(unit)), PIECES_LEAST), this.near.room); if (!soft) for (const [vs, fs] of [...nearPrograms(), ...photoPrograms(true)]) card.ahead(vs, fs); }
  }
  private set(h: Held6): Sets6 { return { stars: new Stars6(this.card, this.h), glow: new Glow6(this.card, h), at: null, deep: '' }; }
  /** (The pink clouds of a moving view from the coarser gas: a quarter as many points.) */
  get moving(): Sets6 { return (this.few ??= this.set(this.coarse[0] ?? this.h)); }
  get resting(): Sets6 { return (this.all ??= this.set(this.h)); }
  /** Lets go of what is soon made again: the card is wanted for something else. */
  rest(): void { for (const s of [this.few, this.all]) { s?.stars.free(); s?.glow.free(); } this.few = this.all = null; this.settle(); this.near?.free(); if (!this.misting) { this.card.free(this.mist?.pic); this.mist = null; } }
  /** What is to be done before its first picture: the coarser gas; the exposure from every height, each from a small picture with all the light smooth. */
  jobs(): PhotoJob[] {
    const { card, h } = this, gl = card.gl, w = 479, high = 280, light = card.pic(w, high, gl.RGBA16F, false), through = card.pic(w, high, gl.RGBA8, false), rays = this.coarse[1] ?? this.coarse[0] ?? h, glow = this.coarse[0] ?? h, few = this.moving.glow;
    const smooth = { ...leftOf({ old: 9, aged: 9, young: h.faintest }, 0, h.facts.thrown) };
    return begun([
      ...this.coarse.map((c, i) => card.pass<PhotoKind>('count', c.gas, WHOLE_VS, COARSER_FS, () => ({ u_from: i ? this.coarse[i - 1].gas : h.gas }), 5)),
      ...few.count(glow, above()),
      ...METERED.flatMap((lat, i) => {
        const e = longLens(lat, -60, 0, w, high);
        return [
          raysJob(card, rays, e, PLAIN_LOOK, smooth, { light, through }, { lifted: false }), ...few.draw(glow, e, PLAIN_LOOK, light, { lifted: false, shares: 16 }),
          ...card.back(light, (a) => { const m = measured(a, w, high); this.meter.level[i] = m.level; this.meter.share[i] = m.share; }).map((j): PhotoJob => ({ ...j, kind: 'count' })),
        ];
      }),
      once(() => card.free(light, through)),
    ]);
  }
  /** The gas lifted above the layer: made when the galaxy is first at rest seen from the side, where alone it shows; the work goes on where it was left. */
  lift(): { list: Jobs6; at: { n: number } } {
    if (this.lifting) return this.lifting;
    const { card, fine, s } = this, m = this.making.made!, body = this.body = card.pic(fine.lifted, fine.lifted, card.gl.R16F, true, null, fine.deep), on = this.lifting = { list: [] as Jobs6, at: { n: 0 } };
    on.list.push(...begun(liftJobs(card, s, m.more, liftedMap(s, m.dust, m.births.recent), body)), once(() => { for (const b of [this.h, ...this.coarse]) b.lifted = body; this.lifting = null; }));
    return on;
  }
  /** Lets go of it again. */
  settle(): void { if (this.lifting || !this.body) return; for (const b of [this.h, ...this.coarse]) b.lifted = null; this.card.free(this.body); this.body = null; }
  /** The gas whose cells are as coarse as rays this far apart (units) can still follow. */
  gasFor(apart: number): Held6 { let b = this.h; for (const c of this.coarse) if (40 / c.gas.w <= 0.95 * apart) b = c; return b; }
  /** How many steps nearer a view is than those the haze was made for. */
  private step(e: Eye6): number { return this.near ? Math.min(Math.max(Math.round((faintestYoung(1000 * this.h.facts.unit * perPixel(e)) - this.h.faintest) / STEP_DEEPER), 0), MOST_STEPS) : 0; }
  /** The galaxy as a view takes it: its gas as coarse as rays `apart` (units) can follow; close in the finer pieces there are, and the haze that fits best. (`gas`: other cells of the whole galaxy's.) */
  heldFor(e: Eye6, apart = perPixel(e), gas = this.gasFor(apart)): Held6 {
    const near = this.near?.close(e, apart) ?? null, n = this.step(e), m = this.mist, thin = m && Math.abs(m.step - n) < n ? m : null;
    return near || thin ? { ...gas, near, ...(thin ? { haze: thin.pic, faintest: thin.faintest } : {}) } : gas;
  }
  /** How much of what a view close in asks for is there, of ALL: the haze for its stars; pieces in every place, those of its own fineness. */
  far(e: Eye6): number { return this.near ? this.near.stage(e) + (this.step(e) && this.step(e) !== this.mist?.step ? 0 : 1) : ALL; }
  /** The work on what is not there yet, a part at a time; it goes on where it was left. */
  nearer(e: Eye6): { list: Jobs6; at: { n: number } } | null {
    const n = this.step(e); if (this.misting) return this.misting; if (!this.near) return null;
    if (!n || n === this.mist?.step) {
      // (a card without room for them: close in the whole galaxy's cells are shown larger)
      try { return this.near.next(e); } catch (error) { if (this.card.gl.isContextLost()) throw error; console.error('A galaxy of look 6 stays without finer pieces:', error); this.near.free(); this.near = null; return null; }
    }
    const { card, s } = this, m = this.making.made!, faintest = this.h.faintest + n * STEP_DEEPER, pic = card.pic(m.haze.w, m.haze.h, card.gl.RGBA16F, true), on = this.misting = { list: [] as Jobs6, at: { n: 0 }, pic };
    on.list.push(...hazeJobs(card, s, m.more, m.gas, m.list, m.births.born, faintest, pic, m.ly, () => {}), once(() => { card.free(this.mist?.pic); this.mist = { step: n, pic, faintest }; this.misting = null; }));
    return on;
  }
  free(): void { this.rest(); this.near?.free(); this.sky.free(); this.card.free(this.body, this.mist?.pic, this.misting?.pic, ...this.coarse.map((c) => c.gas)); this.making.dispose(); }
}

/** A galaxy on its way: the draft, then the finished one. */
class Galaxy6 {
  readonly key: string; readonly plan: Plan6;
  /** What its pictures are taken of; the finished one, ready to take its place. */
  now: Ready6 | null = null; next: Ready6 | null = null;
  /** The two done with (`whole`: the finished one is there), and how far the one in hand is. */
  whole = false; error: unknown = null;
  readonly times: Record<string, number> = {};
  private card: Card6; private soft: boolean; private stop = new AbortController(); private t0 = performance.now();
  private left: Array<{ fine: Fine6; name: 'draft' | 'whole'; ground: Promise<Kept6>; have: Kept6 | null; failed?: unknown; known?: Born6 }> = [];
  private making: Making6 | null = null; private ready: { r: Ready6; jobs: PhotoJob[]; at: { n: number } } | null = null;
  constructor(card: Card6, key: string, plan: Plan6, fine: { draft: Fine6; whole: Fine6 }, soft: boolean) {
    this.card = card; this.key = key; this.soft = soft;
    // (tests: only a share of the clusters)
    const { s } = plan, share = fine.whole.clusters ?? 1;
    this.plan = share < 1 ? { ...plan, s: { ...s, births: { ...s.births, clusters: s.births.clusters * share } } } : plan;
    if (saved?.key !== key) saved = { key };
    const kept = saved!, ask = (cells: number, had: Kept6 | undefined, keep: (g: Kept6) => void): Promise<Kept6> => (had ? Promise.resolve(had) : askGround(this.plan.s, plan.courses, cells, this.stop.signal).then((g) => { keep(g); return g; }));
    // (a galaxy whose finished one was made before starts its draft from the same foundation and the same clusters)
    const whole = ask(fine.whole.ground, kept.ground, (g) => { kept.ground = g; }), draft = kept.ground ? whole : fine.draft.ground === fine.whole.ground ? whole : ask(fine.draft.ground, kept.draftGround, (g) => { kept.draftGround = g; });
    for (const [name, f, ground, known] of [['draft', fine.draft, draft, kept.births ?? kept.draftBirths], ['whole', fine.whole, whole, kept.births]] as const) {
      const one: Galaxy6['left'][number] = { fine: f, name, ground, have: null, known }; this.left.push(one);
      ground.then((g) => { one.have = g; this.times[`${name}Ground`] ??= Math.round(performance.now() - this.t0); }, (e: unknown) => { one.failed = e; });
    }
  }
  /** Whether one is half made on the card. */
  get busy(): boolean { return !!this.making || !!this.ready; }
  /** How far it is: 0 to 1 the draft, to 2 the finished one. */
  get done(): number { const j = this.left[0]; return !j ? 2 : (j.name === 'draft' ? 0 : 1) + 0.97 * (this.ready ? 1 : this.making?.done ?? 0); }
  /** Goes on with the making for so long: what was sent to the card. */
  work(ms: number, unit: (k: Kind6) => number): Parts6 {
    try { return this.make(ms, unit); } catch (e) {
      // (the finished one cannot be made here: the draft stays)
      if (!this.now || this.card.gl.isContextLost()) throw e;
      console.error('A galaxy of look 6 stays a draft:', e); this.making?.dispose(); if (this.ready) this.ready.r.free(); this.making = null; this.ready = null; this.left = []; this.whole = true; return [];
    }
  }
  private make(ms: number, unit: (k: Kind6) => number): Parts6 {
    const j = this.left[0], parts: Parts6 = [];
    if (j?.failed && !this.next) throw j.failed;
    if (!j || this.next || this.error || !j.have) return parts;
    if (!this.making) {
      const { s, ly } = this.plan;
      this.making = new Making6(this.card, s, j.have, { ...birthsWork(s, j.ground, this.stop.signal), ...(j.known ? { known: j.known } : {}) }, { ly, pc: (1000 * s.unit * RADIUS) / (0.46 * FIRST_HIGH), lifted: false, fine: j.fine, close: !!j.fine.pieces });
      this.card.check();
    }
    if (!this.making.made) parts.push(...this.making.paint(ms, unit));
    if (!this.making.made) return parts;
    if (!this.ready) {
      const r = new Ready6(this.card, this.making, this.plan.s, j.fine, this.soft, j.have, unit); this.ready = { r, jobs: r.jobs(), at: { n: 0 } };
      this.times[`${j.name}Made`] = Math.round(performance.now() - this.t0); this.card.check();
      if (!this.card.gl.isContextLost() && saved?.key === this.key) { if (j.name === 'whole') { saved.births = this.making.made.births; saved.draftBirths = saved.draftGround = undefined; } else saved.draftBirths ??= this.making.made.births; }
    }
    const spent = parts.reduce((a, p) => a + p.est, 0), q = this.ready; if (spent < 0.8 * ms) parts.push(...doJobs(q.jobs, q.at, ms - spent, unit));
    if (!q.jobs.length) {
      this.left.shift(); this.making = null; this.ready = null; this.times[j.name] = Math.round(performance.now() - this.t0);
      if (this.now) this.next = q.r; else this.now = q.r;
      if (!this.left.length) this.whole = true;
    }
    return parts;
  }
  /** What is half made is let go of, to be begun again (its foundation and clusters are kept); and what is soon made again. */
  rest(): void { this.making?.dispose(); if (this.ready) this.ready.r.free(); this.making = null; this.ready = null; this.now?.rest(); }
  /** The finished galaxy in the draft's place. */
  finish(): void { if (this.next) { this.now?.free(); this.now = this.next; this.next = null; } }
  free(): void { this.stop.abort(); this.making?.dispose(); if (this.ready) this.ready.r.free(); this.now?.free(); this.next?.free(); this.now = this.next = null; this.making = null; this.ready = null; this.left = []; }
}

/** The pictures a photograph is made in, for one size: the smooth light, the points, the sky, what the dust leaves of that; one sample more; a moving view's few rays. */
class Frame6 {
  readonly w: number; readonly h: number; readonly smooth: Pic; readonly points: Pic; readonly heaven: Pic; readonly through: Pic; readonly tone: Tone6;
  /** Which view's light it holds, and how many samples of it. */
  holds = ''; private more: Pic | null = null; private little: { light: Pic; through: Pic; by: number } | null = null; private card: Card6;
  constructor(card: Card6, w: number, h: number) {
    const gl = card.gl;
    this.card = card; this.w = w; this.h = h; this.smooth = card.pic(w, h, gl.RGBA16F, true); this.points = card.pic(w, h, gl.RGBA16F, true); this.heaven = card.pic(w, h, gl.RGBA16F, true); this.through = card.pic(w, h, gl.RGBA8, false); this.tone = new Tone6(card, w, h);
  }
  get one(): Pic { return (this.more ??= this.card.pic(this.w, this.h, this.card.gl.RGBA16F, false)); }
  /** The smaller pictures of a view whose rays stand `by` pixels apart. */
  few(by: number): { light: Pic; through: Pic } {
    if (this.little?.by !== by) { const { card } = this, w = Math.ceil(this.w / by), h = Math.ceil(this.h / by); if (this.little) card.free(this.little.light, this.little.through); this.little = { light: card.pic(w, h, card.gl.RGBA16F, true), through: card.pic(w, h, card.gl.RGBA8, true), by }; }
    return this.little;
  }
  free(): void { this.tone.free(); this.card.free(this.smooth, this.points, this.heaven, this.through, this.more, this.little?.light, this.little?.through); }
}

/** A finished picture: of which view, seen how, how many samples it has (0: a moving view's), of which galaxy, developed how. */
interface Shown6 { pic: Pic; key: string; eye: Eye6; samples: number; of: Ready6; tone: string; /** How strong its far sky is; whether the gas above the layer was there; how much of what is drawn close in (`Ready6.far`). */ sky: number; lifted: boolean; far: number }
interface Job6 { what: 'quick' | 'rest' | 'finer' | 'tone' | 'lift' | 'near'; key: string; tone: string; list: Jobs6; at: { n: number }; begun: boolean }
/** What the map's frame asks for. */
interface Wish6 { key: string; tone: string; eye: Eye6; look: Look6; dials: Look6 }

export class View6 {
  readonly card: Card6;
  private host: Host6; private canvas: OffscreenCanvas; private soft: boolean;
  private galaxy: Galaxy6 | null = null; private frames: Frame6[] = [];
  /** The picture shown and the one before it, while that passes into it. */
  private is: Shown6 | null = null; private was: Shown6 | null = null; private spare: Pic | null = null; private since = 0; private lasts = 0;
  private job: Job6 | null = null; private wish: Wish6 | null = null; private changed = 0; private quick: Quick6 = QUICK[QUICK.length - 1];
  /** How far the far sky slides in a 60th of a second (pixels), lately; when it was last looked at. */
  private slides = 0; private looked = 0; private away: ReturnType<typeof setTimeout> | undefined;
  constructor(card: Card6, canvas: OffscreenCanvas, host: Host6, soft: boolean) {
    this.card = card; this.canvas = canvas; this.host = host; this.soft = soft;
    // (every program begun at once, while the processor lays the foundation)
    if (!soft) for (const [vs, fs] of [...makePrograms(), ...photoPrograms(), ...tonePrograms(), ...[COARSER_FS, GROWN_FS, SAME_FS, SHOW_FS].map((f) => [WHOLE_VS, f] as const)]) card.ahead(vs, fs);
  }

  /** How things stand, for the tests: how far the making is, its times (ms), what the pictures take on the card now and took at most (MB), how the last moving picture was made. */
  get state(): { done: number; times: Record<string, number>; held: number; most: number; quick: Quick6; job: string; error: string | null } | null {
    const g = this.galaxy; return g && { done: g.done, times: { ...g.times }, held: Math.round(this.card.held / 1e6), most: Math.round(this.card.most / 1e6), quick: this.quick, job: this.job ? `${this.job.what} ${this.job.list.length} ${this.job.list[0]?.kind} ${this.job.at.n}/${this.job.list[0]?.units}` : '', error: g.error ? String(g.error) : null };
  }
  /** After a frame: nothing new to show for so long (ms; 0: ask again at once). */
  get later(): number { return performance.now() - this.changed < MOVING_MS || this.was || this.job?.what === 'tone' ? 0 : LATER_MS; }
  /** Something went wrong with this galaxy: it is drawn as before look 6. */
  failed(key: string): boolean { return this.galaxy?.key === key && !!this.galaxy.error; }

  /**
   * The galaxy as the map shows it now, on the engine's canvas; null while there is nothing yet. `held`: another picture
   * has the card (D909): nothing is made, the last picture stays.
   */
  view(key: string, plan: () => Plan6, fine: On6, look: Look6, view: SpaceView, k: number, alpha: boolean, now: number, held = false): { canvas: OffscreenCanvas; samples: number; done: boolean } | null {
    clearTimeout(this.away); this.away = setTimeout(() => { if (!this.card.gl.isContextLost()) this.rest(); }, AWAY_MS);
    let g = this.galaxy;
    if (!g || g.key !== key) { if (held) return null; this.drop(); g = this.galaxy = new Galaxy6(this.card, key, plan(), fine, this.soft); }
    if (g.error) { if (this.is) this.dropPictures(); return null; }
    const full = eyeOf(view, k, g.plan.ly), cap = Math.min(1, Math.sqrt(MOST_PIXELS / (full.eye.width * full.eye.height))), eye = eyeAt(full.eye, cap), dials: Look6 = { ...look, background: alpha ? 0 : look.background };
    // (what its light depends on; and what the developing alone does)
    const lit = [look.dust, look.gas, look.young, look.core, look.stars].join(','), wish: Wish6 = { key: `${eyeKey(eye)}|${lit}`, tone: [dials.exposure, dials.background, dials.glow].join(','), eye, look: { ...look, exposure: 1, background: 1, glow: 1 }, dials };
    const was = this.wish?.eye, dt = Math.max(now - this.looked, 1); this.looked = now;
    if (was) { const by = Math.hypot(...eye.forward.map((v, i) => v - was.forward[i])) * eye.focal; this.slides += (Math.min((by * 1000) / 60 / dt, 1000) - this.slides) * (1 - Math.exp(-dt / 60)); }
    if (wish.key !== this.wish?.key) { if (now - this.changed > MOVING_MS) this.quick = fine.quick === undefined ? this.pace(eye) : QUICK[fine.quick]; this.changed = now; }
    this.wish = wish;
    try {
      if (!held) { this.work(now); if (now - this.changed >= MOVING_MS && !this.settled(performance.now())) this.host.pump(() => { if (this.wish === wish) this.work(performance.now()); }); }
      return this.show(performance.now(), eye, full.at.map((v) => v * cap) as [number, number], Math.max(1, Math.round(full.w * cap)), Math.max(1, Math.round(full.h * cap)), alpha);
    } catch (e) { g.error = e ?? new Error('look 6'); console.error('A galaxy of look 6 could not be drawn:', e); return null; }
    finally { this.leave(); }
  }

  /** The finest way of making the moving pictures that keeps up on this card, by what each kind of work has cost. */
  private pace(e: Eye6): Quick6 {
    const u = this.host.unit, n = e.width * e.height, stars = along(nearer(e), ...QUICK_STARS);
    return QUICK.find((q) => n * q.scale ** 2 * (u('rays') / q.by ** 2 + TONE_UNITS * u('tone')) + stars * 4 ** -q.fewer * u('stars') + u('sky') < QUICK_MS) ?? QUICK[QUICK.length - 1];
  }
  private settled(now: number): boolean { const g = this.galaxy, w = this.wish; return !!g && g.whole && !g.next && !!w && !this.job && this.is?.key === w.key && this.is.samples >= SAMPLES.length && this.is.far >= ALL && this.is.tone === w.tone && this.is.of === g.now && now - this.since >= this.lasts; }

  /** A slice of the work: the view's pictures first, the making with what time is left. */
  private work(now: number): void {
    const g = this.galaxy, unit = this.host.unit;
    if (!g || this.card.gl.isContextLost()) return;
    const has = this.host.allow(), moving = now - this.changed < MOVING_MS, ms = moving && !this.soft ? Math.min(has, MOVING_SLICE) : has;
    if (!(ms > 0)) return;
    const parts: Parts6 = []; let left = ms;
    for (let n = 0; n < 6 && left > 0.1 * ms; n++) {
      if (this.job && this.job.key !== this.wish!.key && (this.job.what !== 'quick' || !this.job.begun)) this.job = null;
      const j = (this.job ??= this.next(moving)); if (!j) break;
      const did = doJobs<Kind6>(j.list, j.at, left, unit); j.begun ||= did.some((p) => p.units > 1);
      for (const p of did) left -= p.est; parts.push(...did);
      if (j.list.length) break;
      this.job = null;
    }
    if (g.done < 2 && (left > 0.15 * ms || !parts.length)) parts.push(...g.work(moving ? Math.min(left, MAKE_MOVING) : left, unit));
    if (parts.length) this.host.sent(parts);
  }
  /** What the view wants next. */
  private next(moving: boolean): Job6 | null {
    const g = this.galaxy!, w = this.wish!, is = this.is;
    if (!g.now) return null;
    if (!is || is.key !== w.key) return this.quickJob(g.now, w);
    if (!moving && g.next) { g.finish(); return this.restJob(g.now, w, FINISH_MS); }
    if (is.tone !== w.tone) return this.toneJob(is, w);
    if (moving) return null;
    // (without a graphics card the picture at rest takes its time: the far sky is there again before it)
    if (!is.samples && is.sky < 0.7 && this.soft) return this.quickJob(g.now, w, 1);
    const r = g.now, side = showsLifted(w.eye);
    if (side && !r.h.lifted) { const l = r.lift(); return this.jobOf('lift', w, l.list, l.at); }
    if (!side && r.h.lifted && Math.abs(w.eye.forward[2]) > 0.6) r.settle();
    if (!is.samples || is.of !== r || (side && !is.lifted)) return this.restJob(r, w, FADE_MS);
    // close in: a picture as soon as coarser pieces cover it, then with all of them
    const far = r.far(w.eye); if (far > is.far && far >= 2) return this.restJob(r, w, FINISH_MS);
    if (far < ALL) { const n = r.nearer(w.eye); if (n) return this.jobOf('near', w, n.list, n.at); is.far = ALL; }
    return is.samples < SAMPLES.length && g.whole ? this.finerJob(g.now, w) : null;
  }

  private frame(w: number, h: number): Frame6 {
    let f = this.frames.find((x) => x.w === w && x.h === h);
    if (!f) { for (const old of this.frames.splice(1)) old.free(); f = new Frame6(this.card, w, h); this.card.check(); }
    this.frames = [f, ...this.frames.filter((x) => x !== f)];
    return f;
  }
  /** The camera set for this view and these dials, the light developed, the picture shown. */
  private developed(f: Frame6, r: Ready6, e: Eye6, dials: Look6, then: (pic: Pic) => void): PhotoJob[] {
    const x = { smooth: f.smooth, points: f.points, sky: f.heaven }, gl = this.card.gl;
    return [
      once(() => { const m = exposureAt(r.meter, e); f.tone.level = m.level; f.tone.share = m.share; }),
      // (the exposure is the galaxy's own: nothing is brought back to measure it by)
      ...f.tone.develop(x, dials, r.h.facts.lot).filter((j) => j.units > 1),
      once(() => {
        const p = this.spare && this.spare.w === f.w && this.spare.h === f.h ? this.spare : (this.card.free(this.spare), this.card.pic(f.w, f.h, gl.RGBA8, true)); this.spare = null;
        this.card.into(f.tone.picture); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, f.w, f.h); then(p);
      }),
    ];
  }
  /** A picture takes the shown one's place, at once or softly. */
  private put(next: Shown6, ms: number): void {
    const now = performance.now(), fading = !!this.was && now - this.since < this.lasts;
    if (!this.is) { this.is = next; this.since = now; this.lasts = 0; return; }
    // (a moving view's pictures come one after the other: the one at rest goes on passing into them)
    if (!next.samples && (!this.is.samples || !ms)) { this.letGo(this.is); this.is = next; if (!fading) { this.lasts = 0; this.letWas(); } return; }
    this.letWas(); this.was = this.is; this.is = next; this.since = now; this.lasts = ms;
  }
  /** A picture done with: kept for the next one to be laid in, if none is. */
  private letGo(p: Shown6): void { if (this.spare) this.card.free(p.pic); else this.spare = p.pic; }
  private letWas(): void { if (this.was) { this.letGo(this.was); this.was = null; } }

  /** What is left of the smooth lights in a moving view, whose young stars are fewer than the haze was made for. */
  private leftFew(h: Held6, d: Deep6, much: number): Left6 {
    const l = leftOf(d, much, h.facts.thrown), on = (m: number): number => (1 - h.facts.thrown) * youngShare(m);
    return { ...l, young: Math.max((1 - much * on(d.young)) / (1 - on(h.faintest)), 0) };
  }
  /** How faint a moving view's stars are drawn: some sixth of those at rest, always the brightest; more of them the nearer, in steps, as fewer lie in the picture. */
  private fewDeep(r: Ready6, e: Eye6): Deep6 {
    const z = Math.floor(2 * (nearer(e) + 1e-6)) / 2 - this.quick.fewer, d = deepIn(r.h, e);
    // (never fainter than from afar: at rest the bright places leave out no star above that)
    return { old: Math.min(d.old, FROM_AFAR, -3.75 + 0.7 * z), aged: Math.min(d.aged, FROM_AFAR, -3.75 + 0.7 * z), young: Math.min(d.young, -4 + 1.5 * z) };
  }
  /** A moving view's picture: fewer rays through coarser gas, the brightest stars, everything else in the haze. */
  private quickJob(r: Ready6, w: Wish6, full?: number): Job6 {
    const card = this.card, q = this.quick, sky = full ?? 1 / (1 + this.slides / BLURS), lifted = showsLifted(w.eye) && !!r.h.lifted, e = eyeAt(w.eye, q.scale), f = this.frame(e.width, e.height), few = f.few(q.by), small: Eye6 = { ...e, width: few.light.w, height: few.light.h, focal: e.focal / q.by }, d = this.fewDeep(r, w.eye), h = r.heldFor(w.eye, q.by * perPixel(e)), few0 = r.coarse[0] ?? r.h, glow: Held6 = h.near ? { ...few0, near: { ...h.near, fine: h.near.half, cell: 2 * h.near.cell } } : few0;
    const deep = [d.old, d.aged, d.young, h.near?.of].join(','), counts: PhotoJob[] = [], set = r.moving;
    if (set.deep !== deep || !set.at || !shownIn(e, set.at)) { const wide: Eye6 = { ...e, width: ROOM * e.width, height: ROOM * e.height }; counts.push(once(() => { set.deep = ''; }), ...set.stars.count(r.h, wide, d), ...set.glow.count(glow, wide), once(() => { set.at = wide; set.deep = deep; })); }
    const grown = (from: Pic, into: Pic): PhotoJob => card.pass<PhotoKind>('tone', into, WHOLE_VS, GROWN_FS, () => ({ u_from: from, u_size: [f.w, f.h], u_by: q.by }), 1.5);
    return this.jobOf('quick', w, [
      ...counts, once(() => { f.holds = ''; }), raysJob(card, h, small, w.look, this.leftFew(h, d, w.look.stars), few, { lifted }), grown(few.light, f.smooth), grown(few.through, f.through), emptyJob(card, f.points), emptyJob(card, f.heaven),
      ...set.glow.draw(glow, e, w.look, f.points, { lifted }), ...set.stars.draw(h, e, w.look, d, f.points, { lifted }), r.sky.draw(e, f.through, sky, f.heaven, q.scale), once(() => { f.holds = w.key; }),
      ...this.developed(f, r, e, w.dials, (pic) => this.put({ pic, key: w.key, eye: e, samples: 0, of: r, tone: w.tone, sky, lifted, far: 0 }, this.is?.samples || full ? FADE_MS : 0)),
    ]);
  }
  /** A view at rest: every pixel its ray, every star. */
  private restJob(r: Ready6, w: Wish6, fade: number): Job6 {
    const card = this.card, e = w.eye, f = this.frame(e.width, e.height), far = r.far(e), h = r.heldFor(e, perPixel(e), r.h), d = deepIn(h, e), set = r.resting, seen = [eyeKey(e), h.near?.of, d.young].join(), lifted = showsLifted(e) && !!h.lifted;
    return this.jobOf('rest', w, [
      ...(set.deep === seen ? [] : [once(() => { set.deep = ''; }), ...set.glow.count(h, e), ...set.stars.count(h, e, d), once(() => { set.deep = seen; })]), once(() => { f.holds = ''; }), raysJob(card, h, e, w.look, leftOf(d, w.look.stars, h.facts.thrown), { light: f.smooth, through: f.through }, { lifted }), emptyJob(card, f.points), emptyJob(card, f.heaven),
      ...set.glow.draw(h, e, w.look, f.points, { lifted }), ...set.stars.draw(h, e, w.look, d, f.points, { lifted }), r.sky.draw(e, f.through, 1, f.heaven), once(() => { f.holds = w.key; }),
      ...this.developed(f, r, e, w.dials, (pic) => this.put({ pic, key: w.key, eye: e, samples: 1, of: r, tone: w.tone, sky: 1, lifted, far }, fade)),
    ]);
  }
  /** The view at rest once more: more rays round each pixel's middle, for smooth edges. */
  private finerJob(r: Ready6, w: Wish6): Job6 {
    const card = this.card, gl = card.gl, e = w.eye, f = this.frame(e.width, e.height), h = r.heldFor(e, perPixel(e), r.h), left = leftOf(deepIn(h, e), w.look.stars, h.facts.thrown), lifted = showsLifted(e) && !!h.lifted;
    if (f.holds !== w.key) return this.restJob(r, w, FADE_MS);
    return this.jobOf('finer', w, [
      ...SAMPLES.slice(1).flatMap(([x, y], i) => [
        raysJob(card, h, eyeMoved(e, x, y), w.look, left, { light: f.one, through: f.through }, { shift: (i + 1) / SAMPLES.length, lifted }),
        this.added(f.one, f.smooth, 1 / (i + 2)),
      ]),
      once(() => gl.disable(gl.BLEND)), ...this.developed(f, r, e, w.dials, (pic) => this.put({ pic, key: w.key, eye: e, samples: SAMPLES.length, of: r, tone: w.tone, sky: 1, lifted, far: ALL }, FADE_MS)),
    ]);
  }
  /** One sample more in a picture's mean. */
  private added(from: Pic, into: Pic, share: number): PhotoJob {
    const card = this.card, gl = card.gl, j = card.pass<PhotoKind>('tone', into, WHOLE_VS, SAME_FS, () => ({ u_from: from }), 1);
    return { ...j, draw: (a, n) => { const p = card.program(WHOLE_VS, SAME_FS); card.into(into); card.use(p, { u_from: from }); gl.bindVertexArray(this.empty); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendColor(0, 0, 0, share); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, a / into.w, into.w, n / into.w); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); } };
  }
  /** Another brightness, glow or sky: the light in hand developed anew. */
  private toneJob(is: Shown6, w: Wish6): Job6 {
    const f = this.frames.find((x) => x.holds === w.key && x.w === is.eye.width && x.h === is.eye.height);
    return f ? this.jobOf('tone', w, this.developed(f, is.of, is.eye, w.dials, (pic) => { this.letWas(); this.lasts = 0; this.letGo(this.is!); this.is = { ...is, pic, tone: w.tone }; })) : this.quickJob(this.galaxy!.now!, w);
  }
  private jobOf(what: Job6['what'], w: Wish6, list: Jobs6, at = { n: 0 }): Job6 { return { what, key: w.key, tone: w.tone, list: begun(list), at, begun: false }; }

  /** An empty drawing's corners. */
  private none: WebGLVertexArrayObject | null = null;
  private get empty(): WebGLVertexArrayObject { return (this.none ??= this.card.gl.createVertexArray()!); }
  /** Lays the pictures in hand on the canvas as the view of now has them. */
  private show(now: number, e: Eye6, at: readonly [number, number], w: number, h: number, alpha: boolean): { canvas: OffscreenCanvas; samples: number; done: boolean } | null {
    const is = this.is, c = this.canvas, card = this.card, gl = card.gl;
    if (!is) return null;
    const t = this.was ? Math.min((now - this.since) / this.lasts, 1) : 1; if (t >= 1) { this.letWas(); this.lasts = 0; }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const whole = (p: Shown6): number[] => (p.key === this.wish!.key ? null : follows(e, p.eye)) ?? [1 / e.width, 0, 0, 0, 1 / e.height, 0, 0, 0, 1], was = this.was ?? is, s = t * t * (3 - 2 * t);
    const p = card.program(WHOLE_VS, SHOW_FS);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true);
    card.use(p, { u_was: was.pic, u_is: is.pic, u_wasAt: whole(was), u_isAt: whole(is), u_mix: this.was ? s : 1, u_clear: alpha, u_dark: SKY_SHOWN, u_at: at });
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    return { canvas: c, samples: is.key === this.wish!.key ? is.samples : 0, done: now - this.changed >= MOVING_MS && this.settled(now) };
  }
  /** Leaves the card as the engine's other work expects it. */
  private leave(): void {
    const gl = this.card.gl;
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }

  /** Lets go of the galaxy and its last pictures. */
  private drop(): void { this.dropPictures(); this.galaxy?.free(); this.galaxy = null; }
  private dropPictures(): void { this.job = null; this.card.free(this.is?.pic, this.was?.pic, this.spare); this.is = this.was = this.spare = null; this.lasts = 0; for (const f of this.frames) f.holds = ''; }
  /** Lets go of all but the made galaxy and the picture shown: the studio, or a final picture, wants the card, or the map is no longer looked at. */
  rest(): void {
    if (!this.frames.length && !this.galaxy?.busy) return;
    this.job = null; this.letWas(); this.lasts = 0; this.card.free(this.spare); this.spare = null; for (const f of this.frames.splice(0)) f.free();
    this.galaxy?.rest(); this.leave();
  }
  /** Lets go of all it holds on the card (another look's galaxy is drawn now). */
  clear(): void { clearTimeout(this.away); if (!this.galaxy && !this.frames.length) return; this.drop(); for (const f of this.frames.splice(0)) f.free(); }
}
/** The dark sky as the developing shows it (of 1). */
const SKY_SHOWN: readonly number[] = (() => { const c = curveOf(), m = DEVELOP.skyColour.reduce((a, v) => a + v, 0) / 3; return DEVELOP.skyColour.map((v) => Math.asinh((v * c.dark) / m / c.knee) / c.stretch); })();
