// Look 6 while the camera moves (D3031, D3033): the galaxy's stars laid in lists on the card, once: where each stands, its light
// and colour. A picture at rest finds every star anew by the laws, and the dust before it by a way of its own through the gas:
// too dear sixty times a second. From a list a star costs little more than the sixteen pixels it falls on, and what the dust
// leaves of it is told by the light of the same frame. They are the same stars, each with the same light in the same place.
import type { Card6, Pic, Value } from './galaxy6-card.ts';
import { BRIGHTEST, FAINT_COUNT_FS, FAINT_FIELD_VS, FAINT_YOUNG_VS, LIST_FIELD_VS, LIST_FS, LIST_YOUNG_VS, LISTED_FIELD_FS, LISTED_YOUNG_FS, MEAN_FS, OVER_FS, SIFT_FS, SIFTED_FS, STARS_FS, STARS_VS, YOUNG } from './galaxy6-live-glsl.ts';
import { cellsJob, type Deep6, deepIn, emptyJob, emptyOf, type Eye6, eyeValues, type Held6, intoBoth, type Left6, longLens, type Look6, once, paled, parts, perPixel, type PhotoJob, PLAIN_LOOK, pointsJob, risenBy, spaceValues, Sums6, Stars6, type V3, withParts } from './galaxy6-photo.ts';
import { COUNT_YOUNG_FS, LAY_FS, SHARES, WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { AGED_STARS, BIN, drawnShare, FROM_AFAR, OLD_STARS, strayedShare, youngShare } from './galaxy6-photo-stars.ts';
import { RADIUS } from './galaxy6-settings.ts';
import { follows } from './galaxy6-view-eye.ts';

type Values = Record<string, Value>;
/** So many stars to a row of a list's pictures; the most of one list, with a graphics card and without one. */
const WIDE = 2048;
export const MOST_LISTED = { card: 2e6, soft: 3e5 } as const;
/** What laying a star costs, and what drawing one from a list does, for one of a picture at rest, which does both and looks up the dust before it. */
const LAID = 0.5, DRAWN = 0.15;
/** What tells of the dust before a frame's stars. From above: what is left of what lies behind all of it, for every pixel; whether the eye is below. From the side: how much dust its rays have met by four places of their way, and (`met`, its last number) on all of it; the place of the first ray and how far apart they are (pixels). */
export type Dust6 = { through: Pic; below: boolean } | { before: Pic; between: Pic; met: Pic; few: readonly number[] };
/** No star at all (as a limit of the faintest drawn). */
export const NONE = -20;

/** How faint a view's stars are drawn: the old and the middle-aged (I magnitude), the young (V). */
export interface Goes6 { old: number; young: number }
/** The young are drawn as much fainter by their number: a blue star of V shows as an orange one of as much brighter an I. */
const BLUER = 1.5;
/** The classes of the young: how many magnitudes each, the brightest one's end. */
const SIEVE = 0.5, BRIGHT_YOUNG = -4.5;

/** Stars of one brightness, the young apart: how many, from what magnitude down to what; their places, their light, how much of the dust's layer lies over each; whether they are laid. */
interface Class6 { young: boolean; n: number; from: number; upTo: number; star: Pic; shine: Pic; over: Pic; laid: boolean }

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
  private card: Card6; private thrown: number; private was: { key: string; left: Left6 } | null = null;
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
    const { card } = this, { gl } = card, h = Math.max(Math.ceil(n / WIDE), 1), c: Class6 = { young, n, from, upTo, star: card.pic(WIDE, h, gl.RGBA32F, false), shine: card.pic(WIDE, h, gl.RGBA16F, false), over: card.pic(WIDE, h, gl.R16F, false), laid: false }; this.classes.push(c); return c;
  }
  /** What is left of the smooth lights when its stars down to there are drawn, `stars` times as bright as they are; `faintest`: the young stars the haze was made without (Held6). */
  left(deep: Goes6, stars: number, faintest: number): Left6 {
    const { deep: d, thrown } = this, key = [step(deep.old), step(deep.young), stars, faintest].join(); if (this.was?.key === key) return this.was.left;
    const sooner = d.before ? Math.max(d.old - FROM_AFAR, 0) / BIN : 0, rows = sooner > 0 ? SHARES : 1, on = (m: number): number => (1 - thrown) * shareOf(3, m)[0];
    const by = (kind: 0 | 1): V3[] => Array.from({ length: rows }, (_, i) => { const m = Math.min(deep.old, d.old - (rows > 1 ? (BIN * sooner * i) / (rows - 1) : 0)), v = shareOf(kind, m), w = kind && d.strays ? shareOf(2, m) : null; return v.map((x, q) => Math.max(1 - stars * (x + (w ? d.strays! * w[q] : 0)), 0)) as unknown as V3; });
    const old = by(0), aged = by(1), left: Left6 = { old: old[0], aged: aged[0], young: Math.max((1 - stars * on(Math.min(deep.young, d.young))) / (1 - on(faintest)), 0), ...(rows > 1 ? { sooner: { law: [(2.5 * Math.log10(2)) / BIN, 1 / d.before!, sooner], old, aged } } : {}) };
    this.was = { key, left }; return left;
  }
  /** How much of the dust's layer lies over each star of a class. */
  overs(c: Class6, now: () => Held6): PhotoJob {
    const { card } = this, { gl } = card, fs = (): string => OVER_FS(parts(now()));
    return { kind: 'count', units: c.star.h * WIDE, step: WIDE, weight: 20, ready: () => card.ahead(WHOLE_VS, fs()), draw: (a, n) => { const p = card.program(WHOLE_VS, fs()); card.into(c.over); card.use(p, { ...spaceValues(now(), longLens(50, 0, 0, 1916, 1118), PLAIN_LOOK), u_stars: c.star }); gl.bindVertexArray(emptyOf(card)); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, a / WIDE, WIDE, n / WIDE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); } };
  }
  /** Its stars down to there laid over a picture. */
  draw(values: Values, look: Look6, deep: Goes6, dust: Dust6, into: Pic): PhotoJob[] {
    const { card } = this, { gl } = card, side = 'before' in dust, vs = STARS_VS(side), by: Values = side ? { u_before: dust.before, u_between: dust.between, u_met: dust.met, u_few: dust.few } : { u_through: dust.through, u_below: dust.below };
    return this.shown(deep).map((c): PhotoJob => ({ kind: 'stars', units: c.n, step: 1, weight: DRAWN, ready: () => card.ahead(vs, STARS_FS), draw: (from, n) => {
      const p = card.program(vs, STARS_FS); card.into(into); card.use(p, { ...values, ...by, u_by: [1, look.core, look.young], u_until: [deep.old, deep.young], u_stars: c.star, u_shine: c.shine, ...(side ? {} : { u_over: c.over }) }); gl.bindVertexArray(emptyOf(card));
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, from, n); gl.disable(gl.BLEND);
    } }));
  }
  free(): void { for (const c of this.classes.splice(0)) this.card.free(c.star, c.shine, c.over); this.besides?.(); this.besides = null; this.ready = false; this.was = null; }
}

/**
 * (D3033) The light of the stars too faint for a frame to draw one by one, as the picture at rest of one camera has it: the same stars in the same places, but without the dust, in two parts, before the dust's layer and
 * behind it (galaxy6-live-glsl.ts, FAINT_FIELD_VS). A moving view reads it where the disc lies under each of its pixels: moved or nearer the galaxy has every star as at rest, and as it turns the faintest go with the disc
 * under them. `from`: they begin where those drawn one by one end; `lit`: by which dials; `mean`: what the haze has of them.
 */
export interface Faint6 { eye: Eye6; key: string; lit: string; from: Goes6; pic: Pic; mean: Pic }
/**
 * How flat a view may be for it (how much a step along the view goes down); how far a star's height may set it off (units); how much wider and higher than the view it is, and its most pixels. While a view moves they are
 * laid anew, a part in each frame, as soon as another's would show: how high most of them stand (units), and by how many pixels that may set them off; how many times as large or as small (powers of two); how near its
 * edge the view may come (shares of it). So long a new picture of them takes to pass into the last (ms).
 */
const FAINT = { least: 0.14, drift: 1.2, wider: 1.2, most: 6.5e6, stand: 0.15, off: 1, grown: 0.12, edge: 0.03, passes: 160 } as const;
/** From 0 at a to 1 at b, softly. */
export const soft = (a: number, b: number, x: number): number => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
/** How much of the faint stars' picture another view has: magnified far they would be large and dull, made small there are more to a pixel than one sees; one from much flatter would show them drawn out into strokes. */
export const faintly = (e: Eye6, of: Eye6): number => { const by = perPixel(e) / perPixel(of), steep = Math.abs(e.forward[2] / of.forward[2]); return (by < 1 ? soft(0.16, 0.45, by) : (1 - soft(2, 4, by)) / by) * (steep > 1 ? 1 - soft(1.4, 2.4, steep) : Math.sqrt(steep)) * soft(0.12, 0.17, Math.abs(e.forward[2])); };
/** Whether the faint stars laid for another view are a view's as well as its own would be. */
export function asWell(e: Eye6, of: Eye6): boolean {
  const lean = (v: Eye6, i: 0 | 1): number => v.forward[i] / v.forward[2], m = follows(e, of); if (!m || Math.abs(Math.log2(perPixel(e) / perPixel(of))) > FAINT.grown || FAINT.stand * Math.hypot(lean(e, 0) - lean(of, 0), lean(e, 1) - lean(of, 1)) > FAINT.off * perPixel(e)) return false;
  // (nine by nine places of the view, those on the disc)
  for (let k = 0; k < 81; k++) {
    const x = ((k % 9) / 8) * e.width, y = (Math.floor(k / 9) / 8) * e.height, d = [0, 1, 2].map((i) => e.focal * e.forward[i] + (x - e.width / 2) * e.right[i] + (y - e.height / 2) * e.up[i]), o = [0, 1, 2].map((i) => e.target[i] - e.distance * e.forward[i]), t = -o[2] / d[2];
    if (Math.hypot(o[0] + t * d[0], o[1] + t * d[1]) > RADIUS) continue; const n = m[2] * x + m[5] * y + m[8]; if ([0, 1].some((i) => Math.abs((m[i] * x + m[3 + i] * y + m[6 + i]) / n - 0.5) > 0.5 - FAINT.edge)) return false;
  }
  return true;
}
/** The camera it is laid for: a view's, a little wider, so that it is as wide as long on the disc, but no more than all of the galaxy. */
export function widerEye(e: Eye6): Eye6 {
  const down = Math.abs(e.forward[2]), all = (2.16 * (RADIUS + Math.hypot(e.target[0], e.target[1]))) / perPixel(e), up = (v: number): number => 8 * Math.ceil(v / 8), width = up(Math.min(FAINT.wider * e.width, all)), height = up(Math.min(Math.max(FAINT.wider * e.height, width * down), all * down + 3 / perPixel(e), FAINT.most / width));
  return { ...e, width, height };
}
const eyeAs = (e: Eye6): string => [e.width, e.height, e.focal, e.distance, ...e.right, ...e.up, ...e.target].join();

const ONES = [1, 1, 1, 1, 1] as const;
/** What finds the stars of a list by the laws, as a view's are found, and lays them there. */
class Listing6 extends Stars6 {
  /** What a list's stars are drawn by. */
  drawn(h: Held6, e: Eye6, look: Look6): Values { const v = this.starValues(h, e, look, deepIn(h, e), ONES, null); return { ...eyeValues(e), u_dust: spaceValues(h, e, look).u_dust, u_round: v.u_round, u_sun: v.u_sun, u_rise: risenBy(h, e) }; }
  /** The work of a list: the young, then class by class, as long as there is room for `most` in all. */
  lay(h: Held6, on: List6, now: () => { h: Held6; e: Eye6 }, most: number): PhotoJob[] {
    const { card } = this, { gl } = card, { deep, over } = on, own = h.facts.own ? '#define OWN\n' : '', kind = own + paled(h.facts.unit), v = this.starValues({ ...h, near: null, lifted: null }, now().e, PLAIN_LOOK, deep, ONES, null), limits = classesTo(deep.old), list: PhotoJob[] = [];
    const found = { ...this.laws6(h, deep, ONES), u_unit: 1 / h.facts.ly, u_region: over }, bins = (m: number): number[] => [OLD_STARS, OLD_STARS, OLD_STARS, AGED_STARS].map((l) => (m - l.from) / BIN), upTo = (k: number): Values => ({ u_above: k ? bins(limits[k - 1]) : [0, 0, 0, 0], u_below: bins(limits[k]) });
    const points = (vs: string, to: () => Pick<Class6, 'n' | 'star' | 'shine'> | null, more: Values, sums: Sums6): PhotoJob => ({ kind: 'stars', get units() { return to()?.n ?? 0; }, step: 1, weight: LAID, ready: () => card.ahead(vs, LIST_FS), draw: (from, n) => {
      const c = to()!; if (n <= 0) return; const p = card.program(vs, LIST_FS); intoBoth(card, c.star, c.shine); card.use(p, { ...v, ...more, ...sums.values(), u_wide: [WIDE, c.star.h] }); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.POINTS, from, n);
    } });
    // (work found on the way comes before what is still to do)
    const next = (...jobs: PhotoJob[]): void => { list.splice(1, 0, ...jobs); }, seen = (c: Class6): PhotoJob[] => [on.overs(c, () => now().h), once(() => { c.laid = true; })];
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
  /** The work of laying a view's faint stars. */
  faint(h: Held6, on: Faint6, look: Look6, d: Deep6): PhotoJob[] {
    const { card } = this, { eye, from } = on, own = h.facts.own ? '#define OWN\n' : '', kind = own + paled(h.facts.unit), bins = (m: number): number[] => [OLD_STARS, OLD_STARS, OLD_STARS, AGED_STARS].map((l) => Math.max((m - l.from) / BIN, 0)), range = { u_above: bins(from.old), u_below: bins(d.old), u_brighter: from.young };
    const v = this.starValues({ ...h, near: null, lifted: null }, eye, look, d, ONES, null), found = { ...eyeValues(eye), ...this.laws6(h, d, ONES), u_unit: 1 / h.facts.ly, ...range }, laid = { ...v, ...range, u_lean: Math.sqrt(1 - eye.forward[2] ** 2) / Math.abs(eye.forward[2]) / FAINT.drift };
    const points = (vs: string, sums: Sums6): PhotoJob => pointsJob(card, on.pic, vs, LAY_FS, () => sums.total, () => ({ ...laid, ...sums.values() }), 0.6);
    return [
      this.tables(h, d), cellsJob(card, this.cells, this.cells.w, this.cells.h, withParts(FAINT_COUNT_FS, own), () => found, 8), ...this.field.jobs({ from: this.cells }), ...this.young.jobs({ fs: withParts(COUNT_YOUNG_FS, own), values: () => found, weight: 60 }), emptyJob(card, on.pic),
      points(FAINT_FIELD_VS(kind), this.field), points(FAINT_YOUNG_VS(kind), this.young), cellsJob(card, on.mean, on.mean.w, on.mean.h, MEAN_FS, () => ({ u_from: on.pic }), 1),
    ];
  }
}

/** The programs that lay a list and the faint stars, and those that draw it for a view (`side`: from the side). */
export const starPrograms = (h: Held6, side: boolean): Array<readonly [string, string]> => { const own = h.facts.own ? '#define OWN\n' : '', kind = own + paled(h.facts.unit); return [[STARS_VS(side), STARS_FS], [WHOLE_VS, OVER_FS(parts(h))], [LIST_FIELD_VS(kind), LIST_FS], [LIST_YOUNG_VS(kind), LIST_FS], [FAINT_FIELD_VS(kind), LAY_FS], [FAINT_YOUNG_VS(kind), LAY_FS], ...[withParts(FAINT_COUNT_FS, own), withParts(COUNT_YOUNG_FS, own), MEAN_FS, withParts(LISTED_FIELD_FS, own), withParts(LISTED_YOUNG_FS, own), SIFT_FS, SIFTED_FS].map((fs) => [WHOLE_VS, fs] as const)]; };

/** How far what a view shows of the plane reaches from what it looks at (units). */
const reachOf = (e: Eye6): number => Math.min((0.5 * Math.hypot(e.width, e.height) * perPixel(e)) / Math.max(Math.abs(e.forward[2]), 0.3), 2 * RADIUS);
/** How much farther a list for a view close in reaches than that; how many magnitudes a view's stars may go beyond a list's before another is laid. */
const MARGIN = 1.1, SHORT = 0.3, ALL = 4 * RADIUS;

/** Work on its way, a part at a time: it goes on where it was left. */
export interface Going6 { list: PhotoJob[]; at: { n: number } }
/** A made galaxy's lists: one of all of it, for whole views; one of what lies about a view close in, where fainter ones show. */
export class Lists6 {
  private card: Card6; private most: number; private stars: Listing6 | null = null; private whole: List6 | null = null; private about: List6 | null = null; private on: (Going6 & { made: List6 }) | null = null; private now: { h: Held6; e: Eye6 } | null = null;
  constructor(card: Card6, soft: boolean) { this.card = card; this.most = MOST_LISTED[soft ? 'soft' : 'card']; }
  private covers(l: List6, e: Eye6): boolean { return l.over[2] >= ALL || Math.hypot(e.target[0] - l.over[0], e.target[1] - l.over[1]) + reachOf(e) <= l.over[2]; }
  /** The list a view's stars are drawn from: also one still being laid, as far as it is (null: none). */
  of(e: Eye6): List6 | null { const { about, whole, on } = this; return about && this.covers(about, e) ? about : whole ?? (on && on.made.goes.young > NONE ? on.made : null); }
  /** The work on a list this view wants (`all`: the galaxy as a whole view has it); null: it has all it wants. */
  next(all: Held6, h: Held6, e: Eye6): Going6 | null {
    this.now = { h, e }; const o = this.on;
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
    this.letDims(); const made = new List6(this.card, over, deep, h.facts.thrown), on = this.on = { made, list: (this.stars ??= new Listing6(this.card, h)).lay(h, made, () => this.now!, this.most), at: { n: 0 } }; return on;
  }
  /** The faint stars laid last, those before them (while the one picture passes into the other: how far it has), those being laid. */
  private dim: Faint6 | null = null; private past: Faint6 | null = null; private passed = 1; private dims: (Going6 & { made: Faint6 }) | null = null;
  /** The faint stars a moving view reads. */
  get faint(): Faint6 | null { return this.dim; }
  /** ... and how much of each picture of them (`dt`: how long after the last frame, ms). */
  faints(dt: number): ReadonlyArray<readonly [Faint6, number]> {
    const { dim, past } = this; if (!dim) return []; this.passed = Math.min(this.passed + dt / FAINT.passes, 1); if (past && this.passed >= 1) this.letPast(); return this.past ? [[this.past, 1 - this.passed], [dim, this.passed]] : [[dim, 1]];
  }
  /** The work on the faint stars of a view at rest, whose frames draw the brighter ones down to there; null: they are laid (or it lies too flat for them). `runs`: of one that moves: those of a moment ago do while they are as good. */
  nextFaint(h: Held6, e: Eye6, look: Look6, goes: Goes6, runs = false): Going6 | null {
    const { card } = this, lit = [look.stars, look.core, look.young].join(), key = [eyeAs(e), lit, goes.old.toFixed(2), goes.young.toFixed(2)].join(), o = this.dims, on = this.dim;
    if (o && !o.list.length) { this.letPast(); this.past = on; this.dim = o.made; this.passed = 0; this.dims = null; } else if (o && (runs ? o.made.lit !== lit || faintly(e, o.made.eye) < 0.5 : o.made.key !== key)) this.letDims(); if (this.dims) return this.dims;
    const d = deepIn(h, e), { dim } = this; if (dim && (runs ? dim.lit === lit && goes.old > dim.from.old - 0.1 && asWell(e, dim.eye) : dim.key === key)) return null; if (!this.stars || e.chart || Math.abs(e.forward[2]) < FAINT.least || (goes.old >= d.old && goes.young >= d.young)) return null;
    const eye = widerEye(e), pic = (w: number, q: number): Pic => card.pic(w, q, card.gl.RGBA16F, true), made: Faint6 = { eye, key, lit, from: goes, pic: pic(eye.width, eye.height), mean: pic(eye.width / 8, eye.height / 8) }; this.dims = { made, list: this.stars.faint(h, made, look, d), at: { n: 0 } }; return this.dims;
  }
  private letPast(): void { if (this.past) this.card.free(this.past.pic, this.past.mean); this.past = null; }
  private letDim(): void { this.letPast(); if (this.dim) this.card.free(this.dim.pic, this.dim.mean); this.dim = null; }
  private letDims(): void { const o = this.dims; if (o) this.card.free(o.made.pic, o.made.mean); this.dims = null; }
  /** A view's stars from this list, down to there, laid over a picture. */
  draw(l: List6, h: Held6, e: Eye6, look: Look6, deep: Goes6, dust: Dust6, into: Pic): PhotoJob[] { return l.draw(this.stars!.drawn(h, e, look), look, deep, dust, into); }
  free(): void { this.letDim(); this.letDims(); for (const l of [this.whole, this.about, this.on?.made]) l?.free(); this.whole = this.about = this.on = null; this.stars?.free(); this.stars = null; }
}
