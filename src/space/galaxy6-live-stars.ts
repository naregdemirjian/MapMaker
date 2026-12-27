// Look 6 while the camera moves (D3031): the galaxy's stars laid in lists on the card, once: where each stands, its light and
// colour. A picture at rest finds every star anew by the laws, and the dust before it by a way of its own through the gas: too
// dear sixty times a second. From a list a star costs little more than the sixteen pixels it falls on; the dust is looked up
// again for some of them in every frame, in turns. They are the same stars, each with the same light in the same place.
import type { Card6, Pic, Value } from './galaxy6-card.ts';
import { LIST_FIELD_VS, LIST_FS, LIST_YOUNG_VS, LISTED_FIELD_FS, LISTED_YOUNG_FS, STARS_FS, STARS_VS, VEIL_FS } from './galaxy6-live-glsl.ts';
import { cellsJob, type Deep6, deepIn, emptyOf, type Eye6, eyeValues, type Held6, intoBoth, type Left6, longLens, type Look6, once, paled, parts, perPixel, type PhotoJob, PLAIN_LOOK, spaceValues, type Sums6, Stars6, type V3, withParts } from './galaxy6-photo.ts';
import { SHARES, WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { AGED_STARS, BIN, drawnShare, FROM_AFAR, OLD_STARS, strayedShare, youngShare } from './galaxy6-photo-stars.ts';
import type { Veil6 } from './galaxy6-lifted.ts';
import { RADIUS } from './galaxy6-settings.ts';

type Values = Record<string, Value>;
/** So many stars to a row of a list's pictures; the most of one list, with a graphics card and without one. */
const WIDE = 2048;
export const MOST_LISTED = { card: 2e6, soft: 3e5 } as const;
/** What laying a star costs, and looking up the dust before one, for one of a picture at rest, which does both and lays it over its pixels; what drawing one from a list does. */
const LAID = 0.5, VEILED = 0.6, DRAWN = 0.15;
/** The dust before a star is looked up by steps as for pixels so many times as wide. */
const COARSE = 2;

/** How a view has the galaxy: what the dust before the stars is looked up by. */
export interface Sees6 { h: Held6; e: Eye6; lifted: Veil6 | null }

/** Stars of one brightness: how many, down to what magnitude (the old and the middle-aged; none: the young); their places, their light, the dust before them; the row whose dust is looked up next. */
interface Class6 { n: number; upTo: number | null; star: Pic; shine: Pic; veil: Pic; turn: number }

/** How faint the classes of a list go: from the brightest sixteenth of a whole view's stars on, each with as many as all before it; on beyond those down to `deep`. */
export function classesTo(deep: number): number[] {
  const at = (n: number): number => { let a = OLD_STARS.from, b = 4; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (OLD_STARS.count(m) < n) a = m; else b = m; } return (a + b) / 2; };
  const all = OLD_STARS.count(FROM_AFAR), out: number[] = []; for (let k = -4; ; k++) { const m = k ? at(all * 2 ** k) : FROM_AFAR; if (m > deep - 0.15) { out.push(deep); return out; } out.push(m); }
}

/** A list of stars: all that stand over a round part of the plane, down to some faintness, class by class. */
export class List6 {
  /** The part's middle and how far it reaches (units); how faint its stars go. */
  readonly over: V3; deep: Deep6; readonly classes: Class6[] = []; ready = false; /** There was no room for all of them. */ cut = false;
  private card: Card6; private shares: { old: V3[][]; aged: V3[][]; young: number } | null = null; private thrown: number; private next = 0;
  constructor(card: Card6, over: V3, deep: Deep6, thrown: number) { this.card = card; this.over = over; this.deep = deep; this.thrown = thrown; }
  get many(): number { return this.classes.reduce((a, c) => a + c.n, 0); }
  /** Room for a class. */
  room(n: number, upTo: number | null): Class6 {
    const { card } = this, { gl } = card, h = Math.max(Math.ceil(n / WIDE), 1), c: Class6 = { n, upTo, star: card.pic(WIDE, h, gl.RGBA32F, false), shine: card.pic(WIDE, h, gl.RGBA16F, false), veil: card.pic(WIDE, h, gl.R16F, false), turn: 0 }; this.classes.push(c); return c;
  }
  /** What share of the smooth lights each class has, where a place is dark and up to where it is brightest (Left6, `sooner`). */
  weigh(): void {
    const d = this.deep, sooner = d.before ? Math.max(d.old - FROM_AFAR, 0) / BIN : 0, rows = sooner > 0 ? SHARES : 1, limits = this.classes.flatMap((c) => (c.upTo === null ? [] : [c.upTo])), none: V3 = [0, 0, 0];
    const by = (l: typeof OLD_STARS): V3[][] => Array.from({ length: rows }, (_, i) => {
      const least = d.old - (rows > 1 ? (BIN * sooner * i) / (rows - 1) : 0), to = (m: number): V3 => { const v = drawnShare(l, Math.min(m, least)), w = l === AGED_STARS && d.strays ? strayedShare(Math.min(m, least)) : none; return v.map((x, q) => x + (d.strays ?? 0) * w[q]) as unknown as V3; };
      let was = none; return limits.map((m) => { const v = to(m), o = v.map((x, q) => x - was[q]) as unknown as V3; was = v; return o; });
    });
    this.shares = { old: by(OLD_STARS), aged: by(AGED_STARS), young: (1 - this.thrown) * youngShare(d.young) };
  }
  /** What is left of the smooth lights when so much of each class is drawn (0 to 1; the young first), `stars` times as bright as they are. */
  left(much: readonly number[], stars: number): Left6 {
    const s = this.shares!, rest = (rows: V3[][]): V3[] => rows.map((c) => [0, 1, 2].map((q) => Math.max(1 - stars * c.reduce((a, v, k) => a + (much[k + 1] ?? 0) * v[q], 0), 0)) as unknown as V3), old = rest(s.old), aged = rest(s.aged), d = this.deep;
    return { old: old[0], aged: aged[0], young: Math.max((1 - stars * (much[0] ?? 0) * s.young) / (1 - s.young), 0), ...(old.length > 1 ? { sooner: { law: [(2.5 * Math.log10(2)) / BIN, 1 / d.before!, Math.max(d.old - FROM_AFAR, 0) / BIN], old, aged } } : {}) };
  }
  /** The dust looked up before some rows of a class: as the view has it by then. */
  private veils(c: Class6, by: Listing6, now: () => Sees6, from: number, rows: number): PhotoJob {
    const { card } = this, { gl } = card, fs = (v: Sees6): string => VEIL_FS(parts(v.h, v.lifted));
    return { kind: 'stars', units: rows * WIDE, step: WIDE, weight: VEILED, ready: () => card.ahead(WHOLE_VS, fs(now())), draw: (a, n) => { const v = now(), p = card.program(WHOLE_VS, fs(v)); card.into(c.veil); card.use(p, { ...by.veil(v), u_stars: c.star }); gl.bindVertexArray(emptyOf(card)); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, from + a / WIDE, WIDE, n / WIDE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); } };
  }
  /** The same before every star of a class. */
  veiled(c: Class6, by: Listing6, now: () => Sees6): PhotoJob { return this.veils(c, by, now, 0, c.star.h); }
  /** The same before some of those drawn (`stars`), going on where the last frame ended. */
  turned(by: Listing6, now: Sees6, much: readonly number[], stars: number): PhotoJob[] {
    const out: PhotoJob[] = [], on = this.classes.filter((_, k) => (much[k] ?? 0) > 0); let left = Math.max(Math.round(stars / WIDE), 1);
    for (let n = 0; n < on.length && left > 0; n++) {
      const c = on[(this.next %= on.length)], rows = Math.min(left, c.star.h - c.turn); out.push(this.veils(c, by, () => now, c.turn, rows)); c.turn += rows; left -= rows; if (c.turn >= c.star.h) { c.turn = 0; this.next++; }
    }
    return out;
  }
  /** Its stars laid over a picture, so much of each class. */
  draw(values: Values, look: Look6, much: readonly number[], into: Pic): PhotoJob[] {
    const { card } = this, { gl } = card;
    return this.classes.flatMap((c, k): PhotoJob[] => { const m = much[k] ?? 0; return m > 0 ? [{ kind: 'stars', units: c.n, step: 1, weight: DRAWN, ready: () => card.ahead(STARS_VS, STARS_FS), draw: (from, n) => {
      const p = card.program(STARS_VS, STARS_FS); card.into(into); card.use(p, { ...values, u_by: [m, m * look.core, m * look.young], u_stars: c.star, u_shine: c.shine, u_veils: c.veil }); gl.bindVertexArray(emptyOf(card));
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, from, n); gl.disable(gl.BLEND);
    } }] : []; });
  }
  free(): void { for (const c of this.classes.splice(0)) this.card.free(c.star, c.shine, c.veil); this.ready = false; }
}

/** What finds the stars of a list by the laws, as a view's are found, and lays them there. */
class Listing6 extends Stars6 {
  /** What the dust before a list's stars is looked up by. */
  veil({ h, e, lifted }: Sees6): Values { return { ...this.starValues(h, e, PLAIN_LOOK, deepIn(h, e), ONES, lifted), u_dust: [1, 1, 1], u_least: COARSE * perPixel(e) }; }
  /** What a list's stars are drawn by. */
  drawn(h: Held6, e: Eye6, look: Look6): Values { const v = this.starValues(h, e, look, deepIn(h, e), ONES, null); return { ...eyeValues(e), u_dust: spaceValues(h, e, look).u_dust, u_round: v.u_round, u_sun: v.u_sun }; }
  /** The work of a list: the young, then class by class, as long as there is room for `most` in all. */
  lay(h: Held6, on: List6, now: () => Sees6, most: number): PhotoJob[] {
    const { card } = this, { gl } = card, { deep, over } = on, own = h.facts.own ? '#define OWN\n' : '', kind = own + paled(h.facts.unit), v = this.starValues({ ...h, near: null, lifted: null }, now().e, PLAIN_LOOK, deep, ONES, null), limits = classesTo(deep.old), list: PhotoJob[] = [];
    const found = { ...this.laws6(h, deep, ONES), u_unit: 1 / h.facts.ly, u_region: over }, bins = (m: number): number[] => [OLD_STARS, OLD_STARS, OLD_STARS, AGED_STARS].map((l) => (m - l.from) / BIN), upTo = (k: number): Values => ({ u_above: k ? bins(limits[k - 1]) : [0, 0, 0, 0], u_below: bins(limits[k]) });
    const laid = (vs: string, sums: Sums6, more: Values, limit: number | null): PhotoJob[] => {
      let c: Class6 | null = null; const last = (): Class6 | null => c;
      return [
        once(() => { c = on.room(sums.total, limit); }),
        { kind: 'stars', get units() { return last()?.n ?? 0; }, step: 1, weight: LAID, ready: () => card.ahead(vs, LIST_FS), draw: (from, n) => {
          const to = last()!; if (n <= 0) return; const p = card.program(vs, LIST_FS); intoBoth(card, to.star, to.shine); card.use(p, { ...v, ...more, ...sums.values(), u_wide: [WIDE, to.star.h] }); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.POINTS, from, n);
        } },
        once(() => { list.splice(1, 0, on.veiled(last()!, this, now)); }),
      ];
    };
    // (a class is counted when the one before it is laid: they share the pictures they are counted in)
    const classJobs = (k: number): PhotoJob[] => [
      cellsJob(card, this.cells, this.cells.w, this.cells.h, withParts(LISTED_FIELD_FS, own), () => ({ ...found, ...upTo(k) }), 8), ...this.field.jobs({ from: this.cells }),
      once(() => {
        const full = on.many + this.field.total > most && k > 0, end = (): void => { on.weigh(); on.ready = true; };
        if (full) { on.deep = { ...deep, old: limits[k - 1], aged: limits[k - 1] }; on.cut = true; end(); return; }
        list.splice(1, 0, ...laid(LIST_FIELD_VS(kind), this.field, upTo(k), limits[k]), once(() => { if (k < limits.length - 1) list.splice(1, 0, ...classJobs(k + 1)); else end(); }));
      }),
    ];
    list.push(this.tables(h, deep), ...this.young.jobs({ fs: withParts(LISTED_YOUNG_FS, own), values: () => found, weight: 60 }), ...laid(LIST_YOUNG_VS(kind), this.young, {}, null), ...classJobs(0));
    return list;
  }
}
const ONES = [1, 1, 1, 1, 1] as const;

/** How far what a view shows of the plane reaches from what it looks at (units). */
const reachOf = (e: Eye6): number => Math.min((0.5 * Math.hypot(e.width, e.height) * perPixel(e)) / Math.max(Math.abs(e.forward[2]), 0.3), 2 * RADIUS);
/** How much farther a list for a view close in reaches than that; how many magnitudes a view's stars may go beyond a list's before another is laid. */
const MARGIN = 1.1, SHORT = 0.3, ALL = 4 * RADIUS;

/** A list on its way. */
interface Laying6 { made: List6; list: PhotoJob[]; at: { n: number } }
/** A made galaxy's lists: one of all of it, for whole views; one of what lies about a view close in, where fainter ones show. */
export class Lists6 {
  private card: Card6; private most: number; private stars: Listing6 | null = null; private whole: List6 | null = null; private about: List6 | null = null; private on: Laying6 | null = null; private now: Sees6 | null = null;
  constructor(card: Card6, soft: boolean) { this.card = card; this.most = MOST_LISTED[soft ? 'soft' : 'card']; }
  private covers(l: List6, e: Eye6): boolean { return l.over[2] >= ALL || Math.hypot(e.target[0] - l.over[0], e.target[1] - l.over[1]) + reachOf(e) <= l.over[2]; }
  /** The list a view's stars are drawn from (null: none is laid yet). */
  of(e: Eye6): List6 | null { const { about, whole } = this; return about?.ready && this.covers(about, e) ? about : whole?.ready ? whole : null; }
  /** The work on a list this view wants (`all`: the galaxy as a whole view has it), a part at a time: it goes on where it was left. Null: it has all it wants. */
  next(all: Held6, now: Sees6): Laying6 | null {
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
  private begin(h: Held6, over: V3, deep: Deep6): Laying6 {
    const made = new List6(this.card, over, deep, h.facts.thrown); return (this.on = { made, list: (this.stars ??= new Listing6(this.card, h)).lay(h, made, () => this.now!, this.most), at: { n: 0 } });
  }
  /** A view's stars from this list laid over a picture, so much of each class; first the dust looked up again before some of them (`turn`: how many). */
  draw(l: List6, now: Sees6, look: Look6, much: readonly number[], turn: number, into: Pic): PhotoJob[] {
    this.now = now; const s = this.stars!, v = s.drawn(now.h, now.e, look); return [...(turn > 0 ? l.turned(s, now, much, turn) : []), ...l.draw(v, look, much, into)];
  }
  /** How many stars there are to draw, class by class. */
  static of(l: List6): number[] { return l.classes.map((c) => c.n); }
  free(): void { for (const l of [this.whole, this.about, this.on?.made]) l?.free(); this.whole = this.about = this.on = null; this.stars?.free(); this.stars = null; }
}
