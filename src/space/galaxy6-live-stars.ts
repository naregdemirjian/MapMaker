// Look 6 while the camera moves (D3031): the galaxy's stars laid in lists on the card, once: where each stands, its light and
// colour. A picture at rest finds every star anew by the laws, and the dust before it by a way of its own through the gas: too
// dear sixty times a second. From a list a star costs little more than the sixteen pixels it falls on; the dust is looked up
// again for some of them in every frame, in turns. They are the same stars, each with the same light in the same place.
import type { Card6, Pic, Value } from './galaxy6-card.ts';
import { BRIGHTEST, LIST_FIELD_VS, LIST_FS, LIST_YOUNG_VS, LISTED_FIELD_FS, LISTED_YOUNG_FS, SIFT_FS, SIFTED_FS, STARS_FS, STARS_VS, TOLD_FS, VEIL_FS, YOUNG } from './galaxy6-live-glsl.ts';
import { cellsJob, type Deep6, deepIn, emptyOf, type Eye6, eyeValues, type Held6, intoBoth, type Left6, longLens, type Look6, once, paled, parts, perPixel, type PhotoJob, PLAIN_LOOK, spaceValues, Sums6, Stars6, THREADED, threaded, type V3, withParts } from './galaxy6-photo.ts';
import { SHARES, WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { AGED_STARS, BIN, drawnShare, FROM_AFAR, OLD_STARS, strayedShare, youngShare } from './galaxy6-photo-stars.ts';
import { threadValues, type Veil6 } from './galaxy6-lifted.ts';
import { RADIUS } from './galaxy6-settings.ts';

type Values = Record<string, Value>;
/** So many stars to a row of a list's pictures; the most of one list, with a graphics card and without one. */
const WIDE = 2048;
export const MOST_LISTED = { card: 2e6, soft: 3e5 } as const;
/** What laying a star costs, and looking up the dust before one (`READ`: as the rays tell it), for one of a picture at rest, which does both and lays it over its pixels; what drawing one from a list does. */
const LAID = 0.5, VEILED = 0.6, READ = 0.05, DRAWN = 0.15;
/**
 * The dust before a star is looked up by steps as for pixels so many times as wide (`COARSE`), in a moving view for such a share of them in every frame (`TURN`). From the side a star's own way through the
 * dust is a long one: it is told by the few rays of the frame (`Told6`), for more of them (`TOLD`); and as those rays fall elsewhere in every frame, what they tell counts by so much against what was there (`NEW`).
 */
const COARSE = 2, TURN = 1 / 16, TOLD = 1 / 4, NEW = 0.5;
/** How much dust a frame's rays have met by four places of their way, and (its last number) on all of it; the place of the first of them and how far apart they are (pixels). */
export interface Told6 { before: Pic; met: Pic; few: readonly number[] }
/** No star at all (as a limit of the faintest drawn). */
export const NONE = -20;

/** How a view has the galaxy: what the dust before the stars is looked up by. */
export interface Sees6 { h: Held6; e: Eye6; lifted: Veil6 | null }

/** How faint a view's stars are drawn: the old and the middle-aged (I magnitude), the young (V). */
export interface Goes6 { old: number; young: number }
/** The young are drawn as much fainter by their number: a blue star of V shows as an orange one of as much brighter an I. */
const BLUER = 1.5;
/** The classes of the young: how many magnitudes each, the brightest one's end. */
const SIEVE = 0.5, BRIGHT_YOUNG = -4.5;

/** Stars of one brightness, the young apart: how many, from what magnitude down to what; their places, their light, the dust before them; the row whose dust is looked up next; whether they are laid. */
interface Class6 { young: boolean; n: number; from: number; upTo: number; star: Pic; shine: Pic; veil: Pic; turn: number; laid: boolean }

/** How faint the classes of a list go: from the brightest sixteenth of a whole view's stars on, each with as many as all before it; on beyond those down to `deep`. */
export function classesTo(deep: number): number[] {
  const at = (n: number): number => { let a = OLD_STARS.from, b = 4; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (OLD_STARS.count(m) < n) a = m; else b = m; } return (a + b) / 2; };
  const all = OLD_STARS.count(FROM_AFAR), out: number[] = []; for (let k = -4; ; k++) { const m = k ? at(all * 2 ** k) : FROM_AFAR; if (m > deep - 0.15) { out.push(deep); return out; } out.push(m); }
}

/** What share of the old stars' light, of the middle-aged ones', the strayed ones' and the young ones' the stars down to there bring (in steps of 0.02 magnitudes, each worked out once). */
const known = [new Map<number, V3>(), new Map<number, V3>(), new Map<number, V3>(), new Map<number, V3>()], step = (m: number): number => Math.round(50 * m);
const shareOf = (kind: 0 | 1 | 2 | 3, m: number): V3 => { const k = step(m); let v = known[kind].get(k); if (!v) { if (known[kind].size > 2000) known[kind].clear(); v = m <= NONE ? [0, 0, 0] : kind === 3 ? [youngShare(k / 50), 0, 0] : kind === 2 ? strayedShare(k / 50) : drawnShare(kind ? AGED_STARS : OLD_STARS, k / 50); known[kind].set(k, v); } return v; };

/** A list of stars: all that stand over a part of the plane, down to some faintness, class by class. */
export class List6 {
  /** What was made besides while it is being laid. */
  besides: (() => void) | null = null;
  /** The part's middle and half its side (units); how faint its stars were to go. */
  readonly over: V3; readonly deep: Deep6; readonly classes: Class6[] = []; /** All of it is laid; there was no room for all that was asked for. */ ready = false; cut = false;
  private card: Card6; private thrown: number; private next = 0; private was: { key: string; left: Left6 } | null = null;
  constructor(card: Card6, over: V3, deep: Deep6, thrown: number) { this.card = card; this.over = over; this.deep = deep; this.thrown = thrown; }
  get many(): number { return this.classes.reduce((a, c) => a + c.n, 0); }
  /** How faint its stars go by now. */
  get goes(): Goes6 { const at = (young: boolean): number => this.classes.reduce((a, c) => (c.laid && c.young === young ? c.upTo : a), NONE); return { old: at(false), young: at(true) }; }
  /** How faint to draw them for no more than so many in all (always the brightest class of each kind). */
  within(most: number): Goes6 {
    const goes = this.goes, as = (c: Class6): number => c.upTo - (c.young ? BLUER : 0); let n = 0, m = NONE;
    for (const c of this.classes.filter((x) => x.laid).sort((a, b) => as(a) - as(b))) { n += c.n; if (n > most && m > NONE) break; m = as(c); }
    const first = (young: boolean): number => this.classes.find((c) => c.laid && c.young === young)?.upTo ?? NONE; return { old: Math.max(Math.min(m, goes.old), first(false)), young: Math.max(Math.min(m + BLUER, goes.young), first(true)) };
  }
  /** Those of its classes that has some of them. */
  shown(deep: Goes6): Class6[] { return this.classes.filter((c) => c.laid && c.n > 0 && c.from < (c.young ? deep.young : deep.old)); }
  /** Room for a class. */
  room(young: boolean, n: number, from: number, upTo: number): Class6 {
    const { card } = this, { gl } = card, h = Math.max(Math.ceil(n / WIDE), 1), c: Class6 = { young, n, from, upTo, star: card.pic(WIDE, h, gl.RGBA32F, false), shine: card.pic(WIDE, h, gl.RGBA16F, false), veil: card.pic(WIDE, h, gl.R16F, false), turn: 0, laid: false }; this.classes.push(c); return c;
  }
  /** What is left of the smooth lights when its stars down to there are drawn, `stars` times as bright as they are; `faintest`: the young stars the haze was made without (Held6). */
  left(deep: Goes6, stars: number, faintest: number): Left6 {
    const { deep: d, thrown } = this, key = [step(deep.old), step(deep.young), stars, faintest].join(); if (this.was?.key === key) return this.was.left;
    const sooner = d.before ? Math.max(d.old - FROM_AFAR, 0) / BIN : 0, rows = sooner > 0 ? SHARES : 1, on = (m: number): number => (1 - thrown) * shareOf(3, m)[0];
    const by = (kind: 0 | 1): V3[] => Array.from({ length: rows }, (_, i) => { const m = Math.min(deep.old, d.old - (rows > 1 ? (BIN * sooner * i) / (rows - 1) : 0)), v = shareOf(kind, m), w = kind && d.strays ? shareOf(2, m) : null; return v.map((x, q) => Math.max(1 - stars * (x + (w ? d.strays! * w[q] : 0)), 0)) as unknown as V3; });
    const old = by(0), aged = by(1), left: Left6 = { old: old[0], aged: aged[0], young: Math.max((1 - stars * on(Math.min(deep.young, d.young))) / (1 - on(faintest)), 0), ...(rows > 1 ? { sooner: { law: [(2.5 * Math.log10(2)) / BIN, 1 / d.before!, sooner], old, aged } } : {}) };
    this.was = { key, left }; return left;
  }
  /** The dust looked up before some rows of a class: as the view has it by then. */
  private veils(c: Class6, by: Listing6, now: () => Sees6, from: number, rows: number, told: Told6 | null = null, into = c.veil): PhotoJob {
    const { card } = this, { gl } = card, fs = (v: Sees6): string => (told ? TOLD_FS : veilText(v.h, v.lifted));
    return { kind: 'stars', units: rows * WIDE, step: WIDE, weight: told ? READ : VEILED, ready: () => card.ahead(WHOLE_VS, fs(now())), draw: (a, n) => { const v = now(), p = card.program(WHOLE_VS, fs(v)); card.into(into); card.use(p, { ...(told ? { ...eyeValues(v.e), u_before: told.before, u_met: told.met, u_few: told.few } : by.veil(v)), u_stars: c.star }); gl.bindVertexArray(emptyOf(card)); if (told) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendColor(0, 0, 0, NEW); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } else gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, from + a / WIDE, WIDE, n / WIDE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); } };
  }
  /** The same before every star of a class. */
  veiled(c: Class6, by: Listing6, now: () => Sees6): PhotoJob { return this.veils(c, by, now, 0, c.star.h); }
  /** The same before such a share of those drawn, going on where the last frame ended (`aside`: before some of them, laid there and not here). */
  turned(by: Listing6, now: Sees6, deep: Goes6, told: Told6 | null, aside: Pic | null = null): PhotoJob[] {
    const out: PhotoJob[] = [], on = this.shown(deep); if (aside) return on.length ? [this.veils(on[0], by, () => now, 0, 1, told, aside)] : []; let left = Math.max(Math.round((told ? TOLD : TURN) * on.reduce((a, c) => a + c.star.h, 0)), 1);
    for (let n = 0; n < on.length && left > 0; n++) {
      const c = on[(this.next %= on.length)], rows = Math.min(left, c.star.h - c.turn); out.push(this.veils(c, by, () => now, c.turn, rows, told)); c.turn += rows; left -= rows; if (c.turn >= c.star.h) { c.turn = 0; this.next++; }
    }
    return out;
  }
  /** Its stars down to there laid over a picture. */
  draw(values: Values, look: Look6, deep: Goes6, into: Pic): PhotoJob[] {
    const { card } = this, { gl } = card;
    return this.shown(deep).map((c): PhotoJob => ({ kind: 'stars', units: c.n, step: 1, weight: DRAWN, ready: () => card.ahead(STARS_VS, STARS_FS), draw: (from, n) => {
      const p = card.program(STARS_VS, STARS_FS); card.into(into); card.use(p, { ...values, u_by: [1, look.core, look.young], u_until: [deep.old, deep.young], u_stars: c.star, u_shine: c.shine, u_veils: c.veil }); gl.bindVertexArray(emptyOf(card));
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, from, n); gl.disable(gl.BLEND);
    } }));
  }
  free(): void { for (const c of this.classes.splice(0)) this.card.free(c.star, c.shine, c.veil); this.besides?.(); this.besides = null; this.ready = false; this.was = null; }
}

const ONES = [1, 1, 1, 1, 1] as const;
/** What finds the stars of a list by the laws, as a view's are found, and lays them there. */
class Listing6 extends Stars6 {
  /** What the dust before a list's stars is looked up by. */
  veil({ h, e, lifted }: Sees6): Values { const wide = COARSE * perPixel(e); return { ...this.starValues(h, e, PLAIN_LOOK, deepIn(h, e), ONES, lifted), ...(lifted && threaded(h) ? threadValues(h.lifted!, wide) : {}), u_dust: [1, 1, 1], u_least: wide, u_long: lifted ? 2 : 1, u_lot: (this.lots = (this.lots + 0.618034) % 1) }; }
  private lots = 0;
  /** What a list's stars are drawn by. */
  drawn(h: Held6, e: Eye6, look: Look6): Values { const v = this.starValues(h, e, look, deepIn(h, e), ONES, null); return { ...eyeValues(e), u_dust: spaceValues(h, e, look).u_dust, u_round: v.u_round, u_sun: v.u_sun }; }
  /** The work of a list: the young, then class by class, as long as there is room for `most` in all. */
  lay(h: Held6, on: List6, now: () => Sees6, most: number): PhotoJob[] {
    const { card } = this, { gl } = card, { deep, over } = on, own = h.facts.own ? '#define OWN\n' : '', kind = own + paled(h.facts.unit), v = this.starValues({ ...h, near: null, lifted: null }, now().e, PLAIN_LOOK, deep, ONES, null), limits = classesTo(deep.old), list: PhotoJob[] = [];
    const found = { ...this.laws6(h, deep, ONES), u_unit: 1 / h.facts.ly, u_region: over }, bins = (m: number): number[] => [OLD_STARS, OLD_STARS, OLD_STARS, AGED_STARS].map((l) => (m - l.from) / BIN), upTo = (k: number): Values => ({ u_above: k ? bins(limits[k - 1]) : [0, 0, 0, 0], u_below: bins(limits[k]) });
    const points = (vs: string, to: () => Pick<Class6, 'n' | 'star' | 'shine'> | null, more: Values, sums: Sums6): PhotoJob => ({ kind: 'stars', get units() { return to()?.n ?? 0; }, step: 1, weight: LAID, ready: () => card.ahead(vs, LIST_FS), draw: (from, n) => {
      const c = to()!; if (n <= 0) return; const p = card.program(vs, LIST_FS); intoBoth(card, c.star, c.shine); card.use(p, { ...v, ...more, ...sums.values(), u_wide: [WIDE, c.star.h] }); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.POINTS, from, n);
    } });
    // (work found on the way comes before what is still to do)
    const next = (...jobs: PhotoJob[]): void => { list.splice(1, 0, ...jobs); }, seen = (c: Class6): PhotoJob[] => [on.veiled(c, this, now), once(() => { c.laid = true; })];
    // (a class is counted when the one before it is laid: they share the pictures they are counted in)
    const old = (k: number): PhotoJob[] => {
      let c: Class6 | null = null;
      return [
        cellsJob(card, this.cells, this.cells.w, this.cells.h, withParts(LISTED_FIELD_FS, own), () => ({ ...found, ...upTo(k) }), 8), ...this.field.jobs({ from: this.cells }),
        once(() => { if (on.many + this.field.total > most && k > 0) { on.cut = on.ready = true; return; } c = on.room(false, this.field.total, k ? limits[k - 1] : NONE, limits[k]); next(points(LIST_FIELD_VS(kind), () => c, upTo(k), this.field), ...seen(c), once(() => { if (k < limits.length - 1) next(...old(k + 1)); else on.ready = true; })); }),
      ];
    };
    // the young are found cluster by cluster, all of them; then sifted by their brightness
    const ends: number[] = [deep.young]; while (ends[0] - SIEVE > BRIGHT_YOUNG) ends.unshift(ends[0] - SIEVE);
    const all: Pick<Class6, 'n' | 'star' | 'shine'> & { sieve: Sums6 | null } = { n: 0, star: null!, shine: null!, sieve: null }, lose = (): void => { card.free(all.star, all.shine); all.sieve?.free(); all.star = all.shine = null!; all.sieve = null; }; on.besides = lose;
    const young = (k: number): PhotoJob[] => {
      const from = k ? ends[k - 1] : BRIGHTEST - 1, range = [YOUNG + from, YOUNG + ends[k]], sieve = all.sieve!;
      return [...sieve.jobs({ fs: SIFT_FS, values: () => ({ u_stars: all.star, u_range: range }), weight: 1 }), once(() => {
        const c = on.room(true, sieve.total, from, ends[k]);
        next({ kind: 'count', units: c.star.h * WIDE, step: WIDE, weight: 8, ready: () => card.ahead(WHOLE_VS, SIFTED_FS), draw: (a, n) => {
          const p = card.program(WHOLE_VS, SIFTED_FS); intoBoth(card, c.star, c.shine); card.use(p, { ...sieve.values(), u_stars: all.star, u_shine: all.shine, u_many: c.n }); gl.bindVertexArray(emptyOf(card)); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, a / WIDE, WIDE, n / WIDE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
        } }, ...seen(c), once(() => { if (k < ends.length - 1) next(...young(k + 1)); else { lose(); next(...old(0)); } }));
      })];
    };
    list.push(this.tables(h, deep), ...this.young.jobs({ fs: withParts(LISTED_YOUNG_FS, own), values: () => found, weight: 60 }), once(() => { const high = Math.max(Math.ceil(this.young.total / WIDE), 1); all.n = this.young.total; all.star = card.pic(WIDE, high, gl.RGBA32F, false); all.shine = card.pic(WIDE, high, gl.RGBA16F, false); all.sieve = new Sums6(card, WIDE, high); }),
      points(LIST_YOUNG_VS(kind), () => all, {}, this.young), once(() => next(...young(0))));
    return list;
  }
}

/** The program that looks the dust before a list's stars up; those that lay a list, and that draw it. */
const veilText = (h: Held6, lifted: Veil6 | null): string => VEIL_FS(parts(h, lifted) + (lifted && threaded(h) ? THREADED(h.lifted!) : ''));
export const starPrograms = (h: Held6, lifted: Veil6 | null): Array<readonly [string, string]> => { const own = h.facts.own ? '#define OWN\n' : '', kind = own + paled(h.facts.unit); return [[WHOLE_VS, veilText(h, lifted)], ...(lifted ? [[WHOLE_VS, TOLD_FS] as const] : []), [STARS_VS, STARS_FS], [LIST_FIELD_VS(kind), LIST_FS], [LIST_YOUNG_VS(kind), LIST_FS], ...[withParts(LISTED_FIELD_FS, own), withParts(LISTED_YOUNG_FS, own), SIFT_FS, SIFTED_FS].map((fs) => [WHOLE_VS, fs] as const)]; };

/** How far what a view shows of the plane reaches from what it looks at (units). */
const reachOf = (e: Eye6): number => Math.min((0.5 * Math.hypot(e.width, e.height) * perPixel(e)) / Math.max(Math.abs(e.forward[2]), 0.3), 2 * RADIUS);
/** How much farther a list for a view close in reaches than that; how many magnitudes a view's stars may go beyond a list's before another is laid. */
const MARGIN = 1.1, SHORT = 0.3, ALL = 4 * RADIUS;

/** Work on its way, a part at a time: it goes on where it was left. */
export interface Going6 { list: PhotoJob[]; at: { n: number } }
/** A made galaxy's lists: one of all of it, for whole views; one of what lies about a view close in, where fainter ones show. */
export class Lists6 {
  private card: Card6; private most: number; private stars: Listing6 | null = null; private whole: List6 | null = null; private about: List6 | null = null; private on: (Going6 & { made: List6 }) | null = null; private now: Sees6 | null = null;
  /** The view the dust before all their stars was last looked up for, and that work on its way. */
  private seenBy = ''; private seeing: (Going6 & { by: string }) | null = null;
  constructor(card: Card6, soft: boolean) { this.card = card; this.most = MOST_LISTED[soft ? 'soft' : 'card']; }
  private covers(l: List6, e: Eye6): boolean { return l.over[2] >= ALL || Math.hypot(e.target[0] - l.over[0], e.target[1] - l.over[1]) + reachOf(e) <= l.over[2]; }
  /** The list a view's stars are drawn from: also one still being laid, as far as it is (null: none). */
  of(e: Eye6): List6 | null { const { about, whole, on } = this; return about && this.covers(about, e) ? about : whole ?? (on && on.made.goes.young > NONE ? on.made : null); }
  /** The work on a list this view wants (`all`: the galaxy as a whole view has it); null: it has all it wants. */
  next(all: Held6, now: Sees6): Going6 | null {
    this.now = now; const { e, h } = now, o = this.on;
    if (o && !o.list.length) { this.on = null; if (o.made.over[2] >= ALL) { this.whole?.free(); this.whole = o.made; } else { this.about?.free(); this.about = o.made; } }
    else if (o && !this.covers(o.made, e)) { o.made.free(); this.on = null; }
    if (this.on) return this.on;
    if (!this.whole) return this.begin(all, [0, 0, ALL], deepIn(all, longLens(50, 0, 0, 1916, 1118)));
    const d = deepIn(h, e), l = this.of(e)!, far = MARGIN * reachOf(e); if (d.old <= l.deep.old + SHORT && d.young <= l.deep.young + 0.1) return null;
    // (where there was no room for them one of a much smaller part has more of them)
    if (l.cut && far > 0.6 * Math.min(l.over[2], RADIUS)) return null;
    return this.begin(h, [e.target[0], e.target[1], far], d);
  }
  private begin(h: Held6, over: V3, deep: Deep6): Going6 {
    const made = new List6(this.card, over, deep, h.facts.thrown), on = this.on = { made, list: (this.stars ??= new Listing6(this.card, h)).lay(h, made, () => this.now!, this.most), at: { n: 0 } }; return on;
  }
  /** The dust before all stars of a view's list as this view at rest has it (null: it is): so that a movement begins with it. */
  fresh(now: Sees6, key: string): Going6 | null {
    const l = this.of(now.e), by = `${key} ${l?.classes.length}`; if (!l || this.seenBy === by) return null; this.now = now;
    if (this.seeing?.by === by) { if (this.seeing.list.length) return this.seeing; this.seenBy = by; this.seeing = null; return null; }
    const on = this.seeing = { by, list: l.classes.filter((c) => c.laid && c.n).map((c) => l.veiled(c, this.stars!, () => this.now!)), at: { n: 0 } }; return on;
  }
  /**
   * A view's stars from this list, down to there, laid over a picture; and the dust looked up again before some of them, for the next frame (`told`: by this one's rays). In this order: the stars' places are asked for before
   * anything is drawn, and what they are asked from must be done by then; looked up in the same frame the card would have to wait for it, and could not do the stars' places beside the rays (docs/research/galaxy-look/b9).
   * `trial`: for a picture nobody sees, and the lists stay as they are.
   */
  draw(l: List6, now: Sees6, look: Look6, deep: Goes6, told: Told6 | null, into: Pic, trial = false): { stars: PhotoJob[]; after: PhotoJob[] } {
    const s = this.stars!, { card } = this, stars = l.draw(s.drawn(now.h, now.e, look), look, deep, into); if (trial) { const aside = card.pic(WIDE, 1, card.gl.R16F, false); return { stars, after: [...l.turned(s, now, deep, told, aside), once(() => { card.free(aside); })] }; }
    this.now = now; this.seenBy = ''; this.seeing = null; return { stars, after: l.turned(s, now, deep, told) };
  }
  free(): void { for (const l of [this.whole, this.about, this.on?.made]) l?.free(); this.whole = this.about = this.on = this.seeing = null; this.seenBy = ''; this.stars?.free(); this.stars = null; }
}
