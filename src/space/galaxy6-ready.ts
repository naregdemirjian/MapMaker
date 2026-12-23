// Look 6 of the galaxies in the app (D3011, D3014): a galaxy on the card, got ready for its pictures, and the pictures one
// photograph is made in. The map's view takes them from here (galaxy6-view.ts), and every other picture
// (galaxy6-final.ts).
import { type Card6, doJobs, guessMakeCosts, type MakeJob, type MakeKind, type MakePart, type Pic } from './galaxy6-card.ts';
import { type Born6, type Fine6, hazeJobs, liftedMap, liftJobs } from './galaxy6-make.ts';
import { faintestYoung } from './galaxy6-light.ts';
import { Making6 } from './galaxy6-making.ts';
import { Near6, nearPrograms, pieceWork } from './galaxy6-near.ts';
import { addedJob, deepIn, emptyJob, type Eye6, Glow6, guessPhotoCosts, type Held6, heldOf, leftOf, longLens, type Look6, perPixel, type PhotoJob, type PhotoKind, photoPrograms, PLAIN_LOOK, raysJob, Stars6 } from './galaxy6-photo.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { Sky6 } from './galaxy6-photo-sky.ts';
import { Tone6 } from './galaxy6-photo-tone.ts';
import type { Plan6 } from './galaxy6-plan.ts';
import { RADIUS } from './galaxy6-settings.ts';
import { above, eyeKey, eyeMoved, measured, METERED, type Meter6 } from './galaxy6-view-eye.ts';
import { COARSER_FS } from './galaxy6-view-glsl.ts';
import { askGround, birthsWork, type Kept6 } from './galaxy6-view-work.ts';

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
 * Close in, the finer pieces of the gas (galaxy6-near.ts): those of a view are to be made in this time at most (ms: on a
 * slower card they are coarser), never fewer than so many. How many magnitudes fainter stars a step of the zoom shows; the
 * most steps the haze is made anew for.
 */
const PIECES_MS = 6000, PIECES_LEAST = 8, STEP_DEEPER = 5 * Math.log10(2), MOST_STEPS = 5;
/** All there is for a view close in (`Ready6.far`). */
export const ALL = 3;

/** How much nearer than a first view one is (in steps of the zoom). */
export const nearer = (e: Eye6): number => Math.log2(RADIUS / (0.46 * FIRST_HIGH) / perPixel(e));
export const once = (draw: () => void): PhotoJob => ({ kind: 'count', units: 1, step: 1, weight: 1, draw });
/** Begins the programs these jobs ask for, all at once: a card makes several ready beside one another. */
export const begun = <J extends Pick<MakeJob, 'ready'>>(jobs: J[]): J[] => { for (const j of jobs) j.ready?.(); return jobs; };

/** What the processor has made of a galaxy, kept for a card that is lost and comes back (and for its close pieces): the finished one's; the draft's until then. */
let saved: { key: string; ground?: Kept6; births?: Born6; draftBirths?: Born6; draftGround?: Kept6 } | null = null;

/** Stars and pink clouds counted for a view (`at`: a moving view's, and all that lie in it), so faint (`deep`). */
export interface Sets6 { stars: Stars6; glow: Glow6; at: Eye6 | null; deep: string }

/** A galaxy on the card, got ready for its pictures. */
export class Ready6 {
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
    this.sky = new Sky6(card, h.facts.lot); this.near = m.made!.close && fine.pieces ? new Near6(card, s, m.made!, () => ground, fine.pieces, !!fine.wides) : null;
    if (this.near) { this.near.most = Math.min(Math.max(Math.floor(PIECES_MS / pieceWork(unit)), PIECES_LEAST), this.near.room); if (!soft) for (const [vs, fs] of [...nearPrograms(), ...photoPrograms(true)]) card.ahead(vs, fs); }
  }
  private set(h: Held6): Sets6 { return { stars: new Stars6(this.card, this.h), glow: new Glow6(this.card, h), at: null, deep: '' }; }
  /** (The pink clouds of a moving view from the coarser gas: a quarter as many points.) */
  get moving(): Sets6 { return (this.few ??= this.set(this.coarse[0] ?? this.h)); }
  get resting(): Sets6 { return (this.all ??= this.set(this.h)); }
  /** Lets go of what is soon made again: the card is wanted for something else. */
  rest(): void { for (const s of [this.few, this.all]) { s?.stars.free(); s?.glow.free(); } this.few = this.all = null; this.settle(); this.near?.rest(); if (!this.misting) { this.card.free(this.mist?.pic); this.mist = null; } }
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
  /** The haze's step for every view (a film's frame between two of them); null: each has its own. */
  only: number | null = null;
  /** How many steps nearer a view is than those the haze was made for. */
  step(e: Eye6): number { return this.only !== null ? this.only : this.near ? Math.min(Math.max(Math.round((faintestYoung(1000 * this.h.facts.unit * perPixel(e)) - this.h.faintest) / STEP_DEEPER), 0), MOST_STEPS) : 0; }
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
    on.list.push(...hazeJobs(card, s, m.more, m.gas, m.list, m.births.born, faintest, pic, m.ly, () => {}), once(() => { card.free(this.mist?.pic); this.mist = { step: n, pic, faintest }; this.misting = null; }));
    return on;
  }
  /**
   * The work of a view's light at rest, or of a part of a larger picture's: its stars and pink clouds counted unless they
   * are; every pixel its rays (`from` to `to` of so many), every star, the sky (`big`: how large what counts in pixels
   * is drawn there).
   */
  light(f: Light6, h: Held6, e: Eye6, look: Look6, o: { lifted: boolean; from?: number; to?: number; of?: number; big?: number }): PhotoJob[] {
    const { card } = this, d = deepIn(h, e), set = this.resting, seen = [eyeKey(e), h.near?.of, d.young].join(), { lifted, from = 0, to = 1, of = SAMPLES.length } = o, left = leftOf(d, look.stars, h.facts.thrown);
    const first = from ? [] : [
      ...(set.deep === seen ? [] : [once(() => { set.deep = ''; }), ...set.glow.count(h, e), ...set.stars.count(h, e, d), once(() => { set.deep = seen; })]),
      raysJob(card, h, e, look, left, { light: f.smooth, through: f.through }, { lifted }), emptyJob(card, f.points), emptyJob(card, f.heaven),
      ...set.glow.draw(h, e, look, f.points, { lifted }), ...set.stars.draw(h, e, look, d, f.points, { lifted }), this.sky.draw(e, f.through, 1, f.heaven, o.big),
    ];
    return [...first, ...samplesOf(of).slice(Math.max(from, 1), to).flatMap(([x, y], i) => { const n = Math.max(from, 1) + i; return [raysJob(card, h, eyeMoved(e, x, y), look, left, { light: f.one, through: f.through }, { shift: n / of, lifted }), addedJob(card, f.one, f.smooth, 1 / (n + 1))]; })];
  }
  free(): void { this.rest(); this.near?.free(); this.sky.free(); this.card.free(this.body, this.mist?.pic, this.misting?.pic, ...this.coarse.map((c) => c.gas)); this.making.dispose(); }
}

/** A galaxy on its way: the draft, then the finished one. */
export class Galaxy6 {
  readonly key: string; readonly plan: Plan6;
  /** What its pictures are taken of; the finished one, ready to take its place. */
  now: Ready6 | null = null; next: Ready6 | null = null;
  /** The two done with (`whole`: the finished one is there), and how far the one in hand is. */
  whole = false; error: unknown = null;
  /** A picture other than the map's view is being made of it: it is not let go of meanwhile. */
  lent = false;
  readonly times: Record<string, number> = {};
  private card: Card6; private soft: boolean; private keep: boolean; private parts: number; private stop = new AbortController(); private t0 = performance.now();
  private left: Array<{ fine: Fine6; name: 'draft' | 'whole'; ground: Promise<Kept6>; have: Kept6 | null; failed?: unknown; known?: Born6 }> = [];
  private making: Making6 | null = null; private ready: { r: Ready6; jobs: PhotoJob[]; at: { n: number } } | null = null;
  /** (`draft` the same as `whole`: no draft. `keep`: what the processor makes of it is kept, for a card that comes back.) */
  constructor(card: Card6, key: string, plan: Plan6, fine: { draft: Fine6; whole: Fine6 }, soft: boolean, keep = true) {
    this.card = card; this.key = key; this.soft = soft;
    // (tests: only a share of the clusters)
    const { s } = plan, share = fine.whole.clusters ?? 1;
    this.plan = share < 1 ? { ...plan, s: { ...s, births: { ...s.births, clusters: s.births.clusters * share } } } : plan;
    if (keep && saved?.key !== key) saved = { key };
    this.keep = keep; const kept: NonNullable<typeof saved> = saved?.key !== key ? { key } : keep ? saved : { ...saved }, ask = (cells: number, had: Kept6 | undefined, keep: (g: Kept6) => void): Promise<Kept6> => (had ? Promise.resolve(had) : askGround(this.plan.s, plan.courses, cells, this.stop.signal).then((g) => { keep(g); return g; }));
    // (a galaxy whose finished one was made before starts its draft from the same foundation and the same clusters)
    const whole = ask(fine.whole.ground, kept.ground, (g) => { kept.ground = g; }), draft = kept.ground ? whole : fine.draft.ground === fine.whole.ground ? whole : ask(fine.draft.ground, kept.draftGround, (g) => { kept.draftGround = g; });
    for (const [name, f, ground, known] of [['draft', fine.draft, draft, kept.births ?? kept.draftBirths], ['whole', fine.whole, whole, kept.births]].slice(fine.draft === fine.whole ? 1 : 0) as Array<['draft' | 'whole', Fine6, Promise<Kept6>, Born6 | undefined]>) {
      const one: Galaxy6['left'][number] = { fine: f, name, ground, have: null, known }; this.left.push(one);
      ground.then((g) => { one.have = g; this.times[`${name}Ground`] ??= Math.round(performance.now() - this.t0); }, (e: unknown) => { one.failed = e; });
    }
    this.parts = this.left.length;
  }
  /** Whether one is half made on the card. */
  get busy(): boolean { return !!this.making || !!this.ready; }
  /** How far all of it is (of 1). */
  get share(): number { return this.whole ? 1 : (this.done - 2 + this.parts) / this.parts; }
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
      if (this.keep && !this.card.gl.isContextLost() && saved?.key === this.key) { if (j.name === 'whole') { saved.births = this.making.made.births; saved.draftBirths = saved.draftGround = undefined; } else saved.draftBirths ??= this.making.made.births; }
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
  rest(): void { if (this.lent) return; this.making?.dispose(); if (this.ready) this.ready.r.free(); this.making = null; this.ready = null; this.now?.rest(); }
  /** The finished galaxy in the draft's place. */
  finish(): void { if (this.next) { this.now?.free(); this.now = this.next; this.next = null; } }
  free(): void { this.stop.abort(); this.making?.dispose(); if (this.ready) this.ready.r.free(); this.now?.free(); this.next?.free(); this.now = this.next = null; this.making = null; this.ready = null; this.left = []; }
}

/** The pictures a photograph's light is taken in, for one size: the smooth light, the points, the sky, what the dust leaves of that; one sample more. */
export class Light6 {
  readonly w: number; readonly h: number; readonly smooth: Pic; readonly points: Pic; readonly heaven: Pic; readonly through: Pic; protected card: Card6; private more: Pic | null = null;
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

