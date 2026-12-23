// Look 6 in the app's maps (D3011; docs/research/galaxy-look/PLAN.md, section 4): a galaxy made while the map goes on, a
// draft first and the finished one in its place later, and its pictures: a quick one while the view moves, all of it at
// rest. All the card's work goes in the engine's short slices (galaxy-volume.ts, D900), which hands out the time and
// learns what each kind of work costs; the processor's part is the workers' (galaxy6-view-work.ts).
//
// What is on the canvas is always a picture that is finished: the last one, laid where the view of now has it
// (galaxy6-view-eye.ts, `follows`), passing softly into the next.
import { type Card6, doJobs, guessMakeCosts, type MakeKind, type MakePart, type Pic } from './galaxy6-card.ts';
import type { Born6, Fine6 } from './galaxy6-make.ts';
import { Making6 } from './galaxy6-making.ts';
import { deepIn, type Deep6, emptyJob, type Eye6, Glow6, guessPhotoCosts, type Held6, heldOf, leftOf, type Left6, longLens, type Look6, perPixel, type PhotoJob, type PhotoKind, PLAIN_LOOK, raysJob, Stars6 } from './galaxy6-photo.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { Sky6 } from './galaxy6-photo-sky.ts';
import { youngShare } from './galaxy6-photo-stars.ts';
import { curveOf, DEVELOP, Tone6 } from './galaxy6-photo-tone.ts';
import type { Plan6 } from './galaxy6-plan.ts';
import { RADIUS } from './galaxy6-settings.ts';
import { above, exposureAt, eyeAt, eyeKey, eyeMoved, eyeOf, follows, measured, METERED, type Meter6, spreadOf, within } from './galaxy6-view-eye.ts';
import { COARSER_FS, GROWN_FS, SAME_FS, SHOW_FS } from './galaxy6-view-glsl.ts';
import type { On6 } from './galaxy6-view-on.ts';
import { askGround, birthsWork, type Kept6 } from './galaxy6-view-work.ts';
import type { SpaceView } from './space-view.ts';

/** The kinds of work here, each with its own cost. */
export type Kind6 = MakeKind | PhotoKind;
export const guessCosts6 = (soft: boolean): Record<Kind6, number> => ({ ...guessMakeCosts(soft), ...guessPhotoCosts(soft) });
type Parts6 = MakePart<Kind6>[];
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
/** Where the samples of a picture at rest are taken: the first in the middle of a pixel, three round it. */
const SAMPLES = [[0, 0], [0.33, 0], [-0.165, 0.286], [-0.165, -0.286]] as const;

/** How a moving picture is made: its size, how many of its pixels share a ray (along one side), how many fewer stars (in steps of the zoom: 1 is a quarter of them). */
interface Quick6 { scale: number; by: number; fewer: number }
/** The finest that keeps up is taken as a movement begins. */
const QUICK: readonly Quick6[] = [{ scale: 1, by: 2, fewer: 0 }, { scale: 1, by: 3, fewer: 0.5 }, { scale: 0.75, by: 2, fewer: 1 }, { scale: 0.5, by: 2, fewer: 1.5 }];
/** A moving picture is to take no longer than this (ms); its stars on the first of these, and what the developing costs a pixel (in the card's units of `tone`). */
const QUICK_MS = 45, QUICK_STARS = 1.2e6, TONE_UNITS = 32;

const once = (draw: () => void): PhotoJob => ({ kind: 'count', units: 1, step: 1, weight: 1, draw });

/** What the processor has made of a galaxy, kept for a card that is lost and comes back (and for its close pieces): the finished one's; the draft's until then. */
let saved: { key: string; ground?: Kept6; births?: Born6; draftBirths?: Born6; draftGround?: Kept6 } | null = null;

/** A galaxy on the card, got ready for its pictures. */
class Ready6 {
  readonly h: Held6; readonly fine: Fine6;
  /** Its gas in coarser cells, each a half of the one before along a side: for rays that stand further apart. */
  readonly coarse: Held6[] = [];
  meter: Meter6 = { level: METERED.map(() => 1), share: METERED.map(() => 1) };
  /** The stars and the pink clouds of a moving view: which part of the galaxy they were counted in (null: all of it), how faint. */
  readonly few: Stars6; readonly fewGlow: Glow6; counted: { at: readonly [number, number, number] | null; deep: string } | null = null;
  /** Those of a view at rest. */
  all: Stars6 | null = null; allGlow: Glow6 | null = null; countedAll = '';
  readonly sky: Sky6;
  private card: Card6; private making: Making6;
  constructor(card: Card6, m: Making6, s: Plan6['s'], fine: Fine6, soft: boolean) {
    const gl = card.gl, h = heldOf(m.made!, s);
    this.card = card; this.making = m; this.h = h; this.fine = fine;
    for (let n = h.gas.w / 2; n >= 256 && this.coarse.length < 3; n /= 2) this.coarse.push({ ...h, gas: card.pic(n, n, gl.RGBA16F, true) });
    this.few = new Stars6(card, h); this.fewGlow = new Glow6(card, this.coarse[Math.min(soft ? 1 : 0, this.coarse.length - 1)] ?? h); this.sky = new Sky6(card, h.facts.lot);
  }
  /** What is to be done before its first picture: the coarser gas; the exposure from every height, each from a small picture with all the light smooth. */
  jobs(): PhotoJob[] {
    const { card, h } = this, gl = card.gl, w = 479, high = 280, light = card.pic(w, high, gl.RGBA16F, false), through = card.pic(w, high, gl.RGBA8, false), rays = this.coarse[1] ?? this.coarse[0] ?? h, glow = this.coarse[0] ?? h;
    const smooth = { ...leftOf({ old: 9, aged: 9, young: h.faintest }, 0, h.facts.thrown) };
    return [
      ...this.coarse.map((c, i) => card.pass<PhotoKind>('count', c.gas, WHOLE_VS, COARSER_FS, () => ({ u_from: i ? this.coarse[i - 1].gas : h.gas }), 5)),
      ...this.fewGlow.count(glow, above(null)),
      ...METERED.flatMap((lat, i) => {
        const e = longLens(lat, -60, 0, w, high);
        return [
          raysJob(card, rays, e, PLAIN_LOOK, smooth, { light, through }, { lifted: false }), ...this.fewGlow.draw(glow, e, PLAIN_LOOK, light, { lifted: false, shares: 16 }),
          ...card.back(light, (a) => { const m = measured(a, w, high); this.meter.level[i] = m.level; this.meter.share[i] = m.share; }).map((j): PhotoJob => ({ ...j, kind: 'count' })),
        ];
      }),
      once(() => card.free(light, through)),
    ];
  }
  /** The gas whose cells are as coarse as rays this far apart (units) can still follow. */
  gasFor(apart: number): Held6 { let b = this.h; for (const c of this.coarse) if (40 / c.gas.w <= 0.95 * apart) b = c; return b; }
  free(): void { this.few.free(); this.fewGlow.free(); this.all?.free(); this.allGlow?.free(); this.sky.free(); this.card.free(...this.coarse.map((c) => c.gas)); this.making.dispose(); }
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
  private left: Array<{ fine: Fine6; name: 'draft' | 'whole'; ground: Promise<Kept6>; have: Kept6 | null; known?: Born6 }> = [];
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
      const one = { fine: f, name, ground, have: null as Kept6 | null, known }; this.left.push(one);
      ground.then((g) => { one.have = g; this.times[`${name}Ground`] ??= Math.round(performance.now() - this.t0); }, (e: unknown) => { if (!this.stop.signal.aborted) this.error = e; });
    }
  }
  /** How far it is: 0 to 1 the draft, to 2 the finished one. */
  get done(): number { const j = this.left[0]; return !j ? 2 : (j.name === 'draft' ? 0 : 1) + 0.97 * (this.ready ? 1 : this.making?.done ?? 0); }
  /** Goes on with the making for so long: what was sent to the card. */
  work(ms: number, unit: (k: Kind6) => number): Parts6 {
    const j = this.left[0], parts: Parts6 = [];
    if (!j || this.next || this.error || !j.have) return parts;
    if (!this.making) {
      const { s, ly } = this.plan;
      this.making = new Making6(this.card, s, j.have, { ...birthsWork(s, j.ground, this.stop.signal), ...(j.known ? { known: j.known } : {}) }, { ly, pc: (1000 * s.unit * RADIUS) / (0.46 * FIRST_HIGH), lifted: false, fine: j.fine });
    }
    if (!this.making.made) parts.push(...this.making.paint(ms, unit));
    if (!this.making.made) return parts;
    if (!this.ready) {
      const r = new Ready6(this.card, this.making, this.plan.s, j.fine, this.soft); this.ready = { r, jobs: r.jobs(), at: { n: 0 } };
      this.times[`${j.name}Made`] = Math.round(performance.now() - this.t0);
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
interface Shown6 { pic: Pic; key: string; eye: Eye6; samples: number; of: Ready6; tone: string }
interface Job6 { what: 'quick' | 'rest' | 'finer' | 'tone'; key: string; tone: string; list: PhotoJob[]; at: { n: number }; begun: boolean; then: () => void }
/** What the map's frame asks for. */
interface Wish6 { key: string; tone: string; eye: Eye6; look: Look6; dials: Look6 }

export class View6 {
  readonly card: Card6;
  private host: Host6; private canvas: OffscreenCanvas; private soft: boolean;
  private galaxy: Galaxy6 | null = null; private frames: Frame6[] = [];
  /** The picture shown and the one before it, while that passes into it. */
  private is: Shown6 | null = null; private was: Shown6 | null = null; private spare: Pic | null = null; private since = 0; private lasts = 0;
  private job: Job6 | null = null; private wish: Wish6 | null = null; private changed = 0; private quick: Quick6 = QUICK[QUICK.length - 1];
  constructor(card: Card6, canvas: OffscreenCanvas, host: Host6, soft: boolean) { this.card = card; this.canvas = canvas; this.host = host; this.soft = soft; }

  /** How things stand, for the tests: how far the making is, its times (ms), what the pictures take on the card now and took at most (MB), how the last moving picture was made. */
  get state(): { done: number; times: Record<string, number>; held: number; most: number; quick: Quick6; job: string; error: string | null } | null {
    const g = this.galaxy; return g && { done: g.done, times: { ...g.times }, held: Math.round(this.card.held / 1e6), most: Math.round(this.card.most / 1e6), quick: this.quick, job: this.job ? `${this.job.what} ${this.job.list.length} ${this.job.list[0]?.kind} ${this.job.at.n}/${this.job.list[0]?.units}` : '', error: g.error ? String(g.error) : null };
  }
  /** Something went wrong with this galaxy: it is drawn as before look 6. */
  failed(key: string): boolean { return this.galaxy?.key === key && !!this.galaxy.error; }

  /**
   * The galaxy as the map shows it now, on the engine's canvas; null while there is nothing yet. `held`: another picture
   * has the card (D909): nothing is made, the last picture stays.
   */
  view(key: string, plan: () => Plan6, fine: On6, look: Look6, view: SpaceView, k: number, alpha: boolean, now: number, held = false): { canvas: OffscreenCanvas; samples: number; done: boolean } | null {
    let g = this.galaxy;
    if (!g || g.key !== key) { if (held) return null; this.drop(); g = this.galaxy = new Galaxy6(this.card, key, plan(), fine, this.soft); }
    if (g.error) { if (this.is) this.dropPictures(); return null; }
    const full = eyeOf(view, k, g.plan.ly), cap = Math.min(1, Math.sqrt(MOST_PIXELS / (full.eye.width * full.eye.height))), eye = eyeAt(full.eye, cap), dials: Look6 = { ...look, background: alpha ? 0 : look.background };
    // (what its light depends on; and what the developing alone does)
    const lit = [look.dust, look.gas, look.young, look.core, look.stars].join(','), wish: Wish6 = { key: `${eyeKey(eye)}|${lit}`, tone: [dials.exposure, dials.background, dials.glow].join(','), eye, look: { ...look, exposure: 1, background: 1, glow: 1 }, dials };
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
    const u = this.host.unit, n = e.width * e.height;
    return QUICK.find((q) => n * q.scale ** 2 * (u('rays') / q.by ** 2 + TONE_UNITS * u('tone')) + QUICK_STARS * 4 ** -q.fewer * u('stars') + u('sky') < QUICK_MS) ?? QUICK[QUICK.length - 1];
  }
  private settled(now: number): boolean { const g = this.galaxy, w = this.wish; return !!g && g.whole && !g.next && !!w && !this.job && this.is?.key === w.key && this.is.samples >= SAMPLES.length && this.is.tone === w.tone && this.is.of === g.now && now - this.since >= this.lasts; }

  /** A slice of the work: the view's pictures first, the making with what time is left. */
  private work(now: number): void {
    const g = this.galaxy, unit = this.host.unit;
    if (!g || this.card.gl.isContextLost()) return;
    const ms = this.host.allow(), moving = now - this.changed < MOVING_MS;
    if (!(ms > 0)) return;
    const parts: Parts6 = []; let left = ms;
    for (let n = 0; n < 6 && left > 0.1 * ms; n++) {
      if (this.job && this.job.key !== this.wish!.key && (this.job.what !== 'quick' || !this.job.begun)) this.job = null;
      const j = (this.job ??= this.next(moving)); if (!j) break;
      const did = doJobs<PhotoKind>(j.list, j.at, left, unit); j.begun ||= did.some((p) => p.units > 1);
      for (const p of did) left -= p.est; parts.push(...did);
      if (j.list.length) break;
      this.job = null; j.then();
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
    if (!is.samples || is.of !== g.now) return this.restJob(g.now, w, FADE_MS);
    return is.samples < SAMPLES.length && g.whole ? this.finerJob(g.now, w) : null;
  }

  private frame(w: number, h: number): Frame6 {
    let f = this.frames.find((x) => x.w === w && x.h === h);
    if (!f) { for (const old of this.frames.splice(1)) old.free(); f = new Frame6(this.card, w, h); }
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
    const pc = 1000 * r.h.facts.unit * perPixel(e), z = Math.floor(2 * (Math.log2((1000 * r.h.facts.unit * RADIUS) / (0.46 * FIRST_HIGH) / pc) + 1e-6)) / 2 - this.quick.fewer, d = deepIn(r.h, e);
    return { old: Math.min(d.old, -3.75 + 0.7 * z), aged: Math.min(d.aged, -3.75 + 0.7 * z), young: Math.min(d.young, -4 + 1.5 * z) };
  }
  /** A moving view's picture: fewer rays through coarser gas, the brightest stars, everything else in the haze. */
  private quickJob(r: Ready6, w: Wish6): Job6 {
    const card = this.card, q = this.quick, e = eyeAt(w.eye, q.scale), f = this.frame(e.width, e.height), few = f.few(q.by), small: Eye6 = { ...e, width: few.light.w, height: few.light.h, focal: e.focal / q.by }, d = this.fewDeep(r, w.eye), h = r.gasFor(q.by * perPixel(e)), glow = r.coarse[0] ?? r.h;
    const at = spreadOf(e), deep = [d.old, d.aged, d.young].join(','), counts: PhotoJob[] = [];
    if (!r.counted || r.counted.deep !== deep || !within(at, r.counted.at)) { const wide = spreadOf(e, 1.8), eye = above(wide); counts.push(once(() => { r.counted = null; }), ...r.few.count(r.h, eye, d), ...r.fewGlow.count(glow, eye), once(() => { r.counted = { at: wide, deep }; })); }
    const grown = (from: Pic, into: Pic): PhotoJob => card.pass<PhotoKind>('tone', into, WHOLE_VS, GROWN_FS, () => ({ u_from: from, u_size: [f.w, f.h], u_by: q.by }), 1.5);
    return this.jobOf('quick', w, [
      ...counts, once(() => { f.holds = ''; }), raysJob(card, h, small, w.look, this.leftFew(r.h, d, w.look.stars), few, { lifted: false }), grown(few.light, f.smooth), grown(few.through, f.through), emptyJob(card, f.points), emptyJob(card, f.heaven),
      ...r.fewGlow.draw(h, e, w.look, f.points, { lifted: false }), ...r.few.draw(h, e, w.look, d, f.points, { lifted: false }), r.sky.draw(e, f.through, 1, f.heaven), once(() => { f.holds = w.key; }),
      ...this.developed(f, r, e, w.dials, (pic) => this.put({ pic, key: w.key, eye: e, samples: 0, of: r, tone: w.tone }, this.is?.samples ? FADE_MS : 0)),
    ]);
  }
  /** A view at rest: every pixel its ray, every star. */
  private restJob(r: Ready6, w: Wish6, fade: number): Job6 {
    const card = this.card, e = w.eye, f = this.frame(e.width, e.height), h = r.h, d = deepIn(h, e), all = (r.all ??= new Stars6(card, h)), glow = (r.allGlow ??= new Glow6(card, h)), seen = eyeKey(e);
    return this.jobOf('rest', w, [
      ...(r.countedAll === seen ? [] : [once(() => { r.countedAll = ''; }), ...glow.count(h, e), ...all.count(h, e, d), once(() => { r.countedAll = seen; })]), once(() => { f.holds = ''; }), raysJob(card, h, e, w.look, leftOf(d, w.look.stars, h.facts.thrown), { light: f.smooth, through: f.through }, { lifted: false }), emptyJob(card, f.points), emptyJob(card, f.heaven),
      ...glow.draw(h, e, w.look, f.points, { lifted: false }), ...all.draw(h, e, w.look, d, f.points, { lifted: false }), r.sky.draw(e, f.through, 1, f.heaven), once(() => { f.holds = w.key; }),
      ...this.developed(f, r, e, w.dials, (pic) => this.put({ pic, key: w.key, eye: e, samples: 1, of: r, tone: w.tone }, fade)),
    ]);
  }
  /** The view at rest once more: more rays round each pixel's middle, for smooth edges. */
  private finerJob(r: Ready6, w: Wish6): Job6 {
    const card = this.card, gl = card.gl, e = w.eye, f = this.frame(e.width, e.height), h = r.h, left = leftOf(deepIn(h, e), w.look.stars, h.facts.thrown);
    if (f.holds !== w.key) return this.restJob(r, w, FADE_MS);
    return this.jobOf('finer', w, [
      ...SAMPLES.slice(1).flatMap(([x, y], i) => [
        raysJob(card, h, eyeMoved(e, x, y), w.look, left, { light: f.one, through: f.through }, { shift: (i + 1) / SAMPLES.length, lifted: false }),
        this.added(f.one, f.smooth, 1 / (i + 2)),
      ]),
      once(() => gl.disable(gl.BLEND)), ...this.developed(f, r, e, w.dials, (pic) => this.put({ pic, key: w.key, eye: e, samples: SAMPLES.length, of: r, tone: w.tone }, FADE_MS)),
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
  private jobOf(what: Job6['what'], w: Wish6, list: PhotoJob[]): Job6 { return { what, key: w.key, tone: w.tone, list, at: { n: 0 }, begun: false, then: () => {} }; }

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
  /** Lets go of all it holds on the card (another look's galaxy is drawn now). */
  clear(): void { if (!this.galaxy && !this.frames.length) return; this.drop(); for (const f of this.frames.splice(0)) f.free(); }
}
/** The dark sky as the developing shows it (of 1). */
const SKY_SHOWN: readonly number[] = (() => { const c = curveOf(), m = DEVELOP.skyColour.reduce((a, v) => a + v, 0) / 3; return DEVELOP.skyColour.map((v) => Math.asinh((v * c.dark) / m / c.knee) / c.stretch); })();
