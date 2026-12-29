// Drawing towns (D8050 to D8053): the buildings of a flat map by their size on screen. Close: roofs in the map's one
// light, each a little different by lot, shadows as long as the buildings are high, on the ground and on lower roofs.
// Between: footprints. From far: how built the town is, without its buildings being read. The painter
// (flat-draw.ts) calls it for maps that keep a version of this drawing; the others are drawn as before.
import type { Thing } from '../domain/flat.ts';
import type { FlatPalette, PlanXform } from './flat-draw.ts';
import { bboxOf, type BBox } from '../domain/flat-things.ts';
import { buildingClass, heightOf, type BuildingClass } from '../domain/flat-kinds.ts';
import { BUILT_CELL, BUILT_N } from '../domain/flat-built.ts';
import type { TonedPart } from '../domain/flat-town-tone.ts';
import type { ChunkFar } from '../domain/flat-chunks.ts';
import { footOf, guessHeight, insetBy, insideOf, lotOf, roofFormOf, sweepOf, townRoof, type Foot, type RoofForm, type TownLook, type TownRoof } from '../domain/flat-town-look.ts';
import type { Roof } from '../domain/flat-close.ts';

/** Metres a pixel from which a town is drawn as how built it is, and not as its buildings (a great city: from 5). */
export const TOWN_FAR = 6, TOWN_FAR_GREAT = 5;

// ---------------------------------------------------------------------------------------------- colours

const rgbs = new Map<string, readonly [number, number, number]>();
/** A colour as its three parts (`#rgb`, `#rrggbb`, `rgb(…)`, `rgba(…)`; anything else: a grey). */
export function rgbOf(c: string): readonly [number, number, number] {
  let v = rgbs.get(c);
  if (v) return v;
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c), f = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i.exec(c);
  if (h) { const s = h[1].length === 3 ? h[1].replace(/./g, '$&$&') : h[1], n = parseInt(s, 16); v = [n >> 16, (n >> 8) & 255, n & 255]; }
  else v = f ? [Number(f[1]), Number(f[2]), Number(f[3])] : [150, 145, 138];
  if (rgbs.size > 4000) rgbs.clear();
  rgbs.set(c, v);
  return v;
}
const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number): string => { const p = rgbOf(a), q = rgbOf(b); return hex(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t); };
const lightness = (c: string) => { const [r, g, b] = rgbOf(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

/** A look's colours for towns. */
export interface TownStyle {
  key: string; plan: boolean; dark: boolean;
  /** Families of roofs: ridged, flat, sheds; a landmark's. A part of a town keeps to one family, each building a tone of it. */
  ridge: string[]; flat: string[]; shed: string[]; mark: string;
  edge: string; shade: string; shadeAlpha: number;
  /** From far: hardly built, built, closely and high built. */
  built: [string, string, string];
  /** (D8089) Whether a city's parts have their tones from far: in the town's own colours; a look of one colour stays of one colour. */
  tones: boolean;
}
const styles = new Map<string, TownStyle>();
/** The town's colours in a look: its own where the look has the app's building colour, else made from the colours the user set. */
export function townStyle(pal: FlatPalette, look: TownLook): TownStyle {
  const key = `${look}|${pal.building}|${pal.paper}|${pal.buildingEdge}|${pal.landmark}|${pal.ink}`;
  let s = styles.get(key);
  if (s) return s;
  const B = pal.building, P = pal.paper, dark = lightness(P) < 0.5, land = pal.land[1] ?? pal.land[0] ?? P;
  if (look === 'plan') {
    const house = dark ? mix(B, P, 0.25) : mix(B, '#ffffff', 0.5);
    s = { key, plan: true, dark, ridge: [house], flat: [mix(house, pal.ink, 0.07)], shed: [mix(house, dark ? '#8a94a0' : '#b9bfc6', 0.45)], mark: mix(pal.landmark, P, dark ? 0.1 : 0.35), edge: mix(pal.buildingEdge, P, 0.1), shade: '#000000', shadeAlpha: 0,
      built: [mix(house, land, 0.45), house, mix(house, pal.buildingEdge, 0.45)], tones: false };
  } else if (B === '#8f7b69' && !dark) {
    s = { key, plan: false, dark, ridge: ['#ad7d66', '#a08573', '#94897f', '#a5745f'], flat: ['#c6bba9', '#b7b5b0', '#ccb698', '#a7b2b6', '#c1a48f', '#adaba6'], shed: ['#b7babb', '#a9b0b3', '#c0bbb2'], mark: '#7d7f86', edge: 'rgba(52,38,30,0.72)', shade: '#272634', shadeAlpha: 0.32,
      built: ['#d3c7b3', '#ae9a85', '#857d76'], tones: true };
  } else {
    // (A look with a building colour of its own: every family is that colour, warmer, plainer, paler.)
    const pale = dark ? mix(B, '#ffffff', 0.12) : mix(B, P, 0.42);
    s = { key, plan: false, dark, ridge: [B, mix(B, '#a8552f', 0.16), mix(B, '#77736f', 0.22), mix(B, pal.ink, 0.08)], flat: [pale, mix(pale, '#8a8884', 0.18), mix(pale, B, 0.22), mix(pale, pal.ink, 0.06)], shed: [mix(pale, '#8d9599', 0.35), mix(pale, '#8d9599', 0.2)], mark: pal.landmark, edge: mix(pal.buildingEdge, dark ? P : '#000000', dark ? 0.35 : 0.15), shade: dark ? '#000000' : '#272634', shadeAlpha: dark ? 0.45 : 0.3,
      built: [mix(B, land, 0.5), mix(B, land, 0.12), mix(B, dark ? '#ffffff' : '#000000', dark ? 0.28 : 0.3)], tones: false };
  }
  if (styles.size > 200) styles.clear();
  styles.set(key, s);
  return s;
}
const TONES = 8;
const toned = new Map<string, string>();
/** One of the tones of a family: a little lighter or darker, a little warmer or cooler. */
function toneOf(base: string, k: number): string {
  const key = `${base}|${k}`;
  let c = toned.get(key);
  if (!c) {
    const t = (k + 0.5) / TONES * 2 - 1, warm = ((k * 5) % TONES + 0.5) / TONES * 2 - 1;
    c = mix(mix(base, t > 0 ? '#ffffff' : '#3a2418', Math.abs(t) * 0.13), warm > 0 ? '#c98d5a' : '#8b95a3', Math.abs(warm) * 0.09);
    if (toned.size > 4000) toned.clear();
    toned.set(key, c);
  }
  return c;
}
const shaded = new Map<string, string>();
/** A slope's colour: how far it faces the light, in quarters (−4: away, 4: straight to it). */
function slopeOf(base: string, q: number): string {
  if (!q) return base;
  const key = `${base}|${q}`;
  let c = shaded.get(key);
  if (!c) { c = q > 0 ? mix(base, '#fff6e6', (q / 4) * 0.24) : mix(base, '#241a2c', (-q / 4) * 0.3); if (shaded.size > 8000) shaded.clear(); shaded.set(key, c); }
  return c;
}

/**
 * A building's tone: by its kind, its roof and its height, inside a family of colours. `part`, `one` and `two` are lots:
 * a part of a town, what was made in one go, keeps to a family; a few of its buildings take the next one.
 */
function baseOf(st: TownStyle, k: BuildingClass, form: RoofForm, h: number, part: number, one: number, two: number): string {
  const pick = (list: string[]) => list[(Math.floor(part * list.length) + (one < 0.2 ? 1 : 0)) % list.length];
  const from = k.colour ?? (k.landmark ? st.mark : k.id === 'warehouse' || k.id === 'barn' ? pick(st.shed) : form !== 'flat' ? pick(st.ridge) : h > 24 ? st.flat[Math.floor(one * st.flat.length)] : pick(st.flat));
  if (st.plan) return from;
  const base = toneOf(from, Math.floor(two * TONES));
  // (The higher a flat roof, the paler: it stands in the light, clear of the haze and the shade of the streets.)
  return form === 'flat' && h > 24 ? mix(base, st.dark ? '#d8dade' : '#f4f1ea', Math.round(Math.min(1, (h - 24) / 120) * 6) / 6 * 0.5) : base;
}
const partLot = (props: Record<string, unknown>) => lotOf(String(props.part ?? props.fill ?? 'one'), 2);

// ---------------------------------------------------------------------------------------------- a building as drawn

interface Rec { /** Its height, m (guessed where nobody has said it: `known` false). */ h: number; known: boolean; mark: boolean; foot: Foot; form: RoofForm; way: Roof; base: string; roof?: TownRoof | null }

export interface TownDraw {
  c: CanvasRenderingContext2D; x: PlanXform; vb: BBox; pal: FlatPalette; look: TownLook;
  /** The box out of which a shadow may still fall into `vb` (`vb` itself or more). */
  from: BBox;
  /** Where the light comes from (east, north; a length of 1), and how a shadow falls for a height of 1 (0, 0: none). */
  light: readonly [number, number]; cast: readonly [number, number];
  /** Colours by height (the Heights view), in place of the building's own: '' for none. */
  tint?: (h: number) => string;
}

export class TownPainter {
  private recs = new WeakMap<Thing, Rec>();
  private recsFor = '';
  private sheet: OffscreenCanvas | null = null;

  /** Forget what was worked out from the kinds and the look, when either is another. */
  begin(kindsRev: number, style: TownStyle): void {
    const key = `${kindsRev}|${style.key}`;
    if (key !== this.recsFor) { this.recsFor = key; this.recs = new WeakMap(); }
  }
  private rec(t: Thing, st: TownStyle): Rec {
    let r = this.recs.get(t);
    if (r) return r;
    const k = buildingClass(t.props.cls), foot = footOf(t.geom), lot = lotOf(t.id), said = heightOf(t), h = said ?? guessHeight(k, foot, lot), { form, way } = roofFormOf(k, foot, h, lotOf(t.id, 1));
    const base = typeof t.props.colour === 'string' && t.props.colour ? t.props.colour : baseOf(st, k, form, h, partLot(t.props), lotOf(t.id, 3), lotOf(t.id, 4));
    this.recs.set(t, (r = { h, known: said !== null && said > 0, mark: !!k.landmark, foot, form, way, base }));
    return r;
  }
  /** A building's own colour in this drawing (for the tilted map's walls). */
  colourOf(t: Thing, pal: FlatPalette, look: TownLook): string { return this.rec(t, townStyle(pal, look)).base; }

  /** The buildings of a view, nearer than `TOWN_FAR`. */
  draw(o: TownDraw, things: readonly Thing[]): void {
    const { c, x, vb, pal } = o, a = x.a, st = townStyle(pal, o.look), [sx, sy] = st.plan && !o.tint ? [0, 0] : o.cast;
    const list: Thing[] = [], recs: Rec[] = [], casters: number[] = [], roofs: number[] = [];
    // A shadow is drawn from a length of some pixels on: a small one on every house costs more than it shows.
    const least = (a >= 0.5 ? 1.2 : 2.2) / a, sl = Math.hypot(sx, sy), near = sl ? o.from : vb;
    for (const t of things) {
      if (t.kind !== 'building' || t.geom.length < 6) continue;
      const b = bboxOf(t);
      if (b[0] > near[2] || b[2] < near[0] || b[1] > near[3] || b[3] < near[1]) continue;
      const inside = b[0] <= vb[2] && b[2] >= vb[0] && b[1] <= vb[3] && b[3] >= vb[1];
      const r = this.rec(t, st), dx = sx * r.h, dy = sy * r.h, casts = sl * r.h >= least && Math.min(b[0], b[0] + dx) <= vb[2] && Math.max(b[2], b[2] + dx) >= vb[0] && Math.min(b[1], b[1] + dy) <= vb[3] && Math.max(b[3], b[3] + dy) >= vb[1];
      if (!inside && !casts) continue;
      const i = list.push(t) - 1; recs.push(r);
      if (casts) casters.push(i);
      if (inside) roofs.push(i);
    }
    if (casters.length) this.shadows(o, st, list, recs, casters);
    if (!roofs.length) return;
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round';
    if (a < 0.5 || st.plan) this.footprints(o, st, list, recs, roofs);
    else this.roofs(o, st, list, recs, roofs);
    if (casters.length) this.shadeRoofs(o, st, list, recs, roofs, casters);
    if (a >= 0.5 && !st.plan) this.lines(o, st, list, recs, roofs);
    c.restore();
  }

  /** The shadows on the ground: filled one by one on a sheet of their own, laid on once, so none is darker where two cross. */
  private shadows(o: TownDraw, st: TownStyle, list: readonly Thing[], recs: readonly Rec[], casters: readonly number[]): void {
    const { c, x } = o, [sx, sy] = o.cast, cv = c.canvas as { width?: number; height?: number } | undefined;
    const sheet = typeof OffscreenCanvas !== 'undefined' && !!cv && cv.width! > 0 && cv.height! > 0 && typeof c.getTransform === 'function';
    let g = c;
    // (Only as much of the sheet as is being drawn: a strip, while the map is dragged.)
    const dev = sheet ? devBox(c, x, o.vb, cv!.width!, cv!.height!) : [0, 0, 0, 0];
    if (sheet && !(dev[2] > 0 && dev[3] > 0)) return;
    c.save();
    if (sheet) {
      // (No larger than what is drawn: the browser copies the whole of a sheet each time it was laid on and is drawn on again.)
      const old = this.sheet;
      if (!old || old.width < dev[2] || old.height < dev[3] || old.width * old.height > 2 * dev[2] * dev[3]) this.sheet = new OffscreenCanvas(dev[2], dev[3]);
      const m = c.getTransform();
      g = this.sheet!.getContext('2d') as unknown as CanvasRenderingContext2D;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, dev[2], dev[3]);
      g.setTransform(m.a, m.b, m.c, m.d, m.e - dev[0], m.f - dev[1]);
    } else c.globalAlpha *= st.shadeAlpha;
    g.fillStyle = st.shade;
    let n = 0;
    g.beginPath();
    for (const i of casters) {
      ringTo(g, x, sweepOf(list[i].geom, sx * recs[i].h, sy * recs[i].h, recs[i].foot.turn));
      // (A few to a path: one path of thousands of crossing shapes takes many times longer.)
      if (++n >= 24) { g.fill(); g.beginPath(); n = 0; }
    }
    if (n) g.fill();
    if (sheet) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha *= st.shadeAlpha; c.drawImage(this.sheet!, 0, 0, dev[2], dev[3], dev[0], dev[1], dev[2], dev[3]); }
    c.restore();
  }

  /** Between far and near: each building its outline in its tone, the smallest drawn larger so that rows stay rows. */
  private footprints(o: TownDraw, st: TownStyle, list: readonly Thing[], recs: readonly Rec[], roofs: readonly number[]): void {
    const { c, x } = o, a = x.a, least = 1.7 / a, fills = new Fills(c), edge = st.plan && a >= 0.8 ? new Path2D() : null;
    for (const i of roofs) {
      const r = recs[i], g = list[i].geom, p = fills.at((o.tint && r.known && o.tint(r.h)) || r.base);
      if (r.foot.short >= least) ringTo(p, x, g);
      else {
        // (Drawn out across to a pixel or two, about its middle.)
        const f = r.foot, u = Math.max(f.long, least) / 2, v = least / 2;
        ringTo(p, x, [f.cx - f.ux * u + f.uy * v, f.cy - f.uy * u - f.ux * v, f.cx + f.ux * u + f.uy * v, f.cy + f.uy * u - f.ux * v, f.cx + f.ux * u - f.uy * v, f.cy + f.uy * u + f.ux * v, f.cx - f.ux * u - f.uy * v, f.cy - f.uy * u + f.ux * v]);
      }
      if (edge) ringTo(edge, x, g, true);
    }
    fills.done();
    if (edge) { c.strokeStyle = st.edge; c.lineWidth = 0.8; c.stroke(edge); }
  }

  /** Close: the slopes of each roof in the light, the flat ones in one tone. */
  private roofs(o: TownDraw, st: TownStyle, list: readonly Thing[], recs: readonly Rec[], roofs: readonly number[]): void {
    const { x } = o, [lx, ly] = o.light, fills = new Fills(o.c);
    void st;
    for (const i of roofs) {
      const r = recs[i], g = list[i].geom, base = (o.tint && r.known && o.tint(r.h)) || r.base;
      if (r.roof === undefined) r.roof = townRoof(g, r.form, r.way, r.foot);
      const f = r.roof;
      if (!f || r.form === 'rim') ringTo(fills.at(base), x, g);
      if (f) for (let k = 0; k < f.faces.length; k++) ringTo(fills.at(slopeOf(base, Math.round((f.way[2 * k] * lx + f.way[2 * k + 1] * ly) * 4))), x, f.faces[k]);
    }
    fills.done();
  }

  /** Shadows of the higher buildings on the roofs of the lower: each as long as the one stands above the other. */
  private shadeRoofs(o: TownDraw, st: TownStyle, list: readonly Thing[], recs: readonly Rec[], roofs: readonly number[], casters: readonly number[]): void {
    const { c, x } = o, a = x.a, [sx, sy] = o.cast, sl = Math.hypot(sx, sy), least = (a >= 0.5 ? 1.4 : 2.5) / a / sl;
    // The roofs by cells of the ground, so that each shadow meets only those near it.
    const cell = 60, by = new Map<number, number[]>(), key = (i: number, j: number) => i * 1048576 + j, at = (v: number) => Math.floor(v / cell) + 524288;
    for (const i of roofs) { const b = bboxOf(list[i]); for (let p = at(b[0]); p <= at(b[2]); p++) for (let q = at(b[1]); q <= at(b[3]); q++) { const k = key(p, q); let l = by.get(k); if (!l) by.set(k, (l = [])); l.push(i); } }
    const met = new Int32Array(list.length).fill(-1), path = new Path2D();
    let any = false;
    for (const j of casters) {
      const h = recs[j].h, g = list[j].geom, b = bboxOf(list[j]), dx = sx * h, dy = sy * h;
      const x0 = Math.min(b[0], b[0] + dx), x1 = Math.max(b[2], b[2] + dx), y0 = Math.min(b[1], b[1] + dy), y1 = Math.max(b[3], b[3] + dy);
      for (let p = at(x0); p <= at(x1); p++) for (let q = at(y0); q <= at(y1); q++) for (const i of by.get(key(p, q)) ?? []) {
        if (met[i] === j || i === j) continue;
        met[i] = j;
        const d = h - recs[i].h;
        if (d < least) continue;
        const bi = bboxOf(list[i]);
        if (Math.min(b[0], b[0] + sx * d) >= bi[2] || Math.max(b[2], b[2] + sx * d) <= bi[0] || Math.min(b[1], b[1] + sy * d) >= bi[3] || Math.max(b[3], b[3] + sy * d) <= bi[1]) continue;
        const part = insideOf(recs[i].foot.turn > 0 ? list[i].geom : turned(list[i].geom), sweepOf(g, sx * d, sy * d, recs[j].foot.turn));
        if (part.length) { ringTo(path, x, part); any = true; }
      }
    }
    if (!any) return;
    c.save(); c.globalAlpha *= st.shadeAlpha * 0.85; c.fillStyle = st.shade; c.fill(path); c.restore();
  }

  /** The lines of the roofs: outlines, ridges, parapets, and on the great flat ones what stands on them. */
  private lines(o: TownDraw, st: TownStyle, list: readonly Thing[], recs: readonly Rec[], roofs: readonly number[]): void {
    const { c, x } = o, a = x.a, edges = new Path2D(), ridges = new Path2D(), hips = new Path2D(), light = new Path2D(), dim = new Path2D(), box = new Path2D(), boxShade = new Path2D(), boxEdge = new Path2D(), [lx, ly] = o.light;
    const seg = (p: Path2D, l: readonly number[]) => { for (let k = 0; k + 3 < l.length; k += 4) { p.moveTo(x.e + l[k] * a, x.f - l[k + 1] * a); p.lineTo(x.e + l[k + 2] * a, x.f - l[k + 3] * a); } };
    const near = a >= 1.5;
    for (const i of roofs) {
      const r = recs[i], g = list[i].geom, f = r.foot;
      if (a >= 0.75) ringTo(edges, x, g, true);
      if (r.roof) { if (a >= 0.8) seg(ridges, r.roof.ridge); if (near && r.roof.hips.length) seg(hips, r.roof.hips); continue; }
      if (!near && !(a >= 0.8 && f.area > 300)) continue;
      // A flat roof: its parapet, lit on the sides turned to the light; on a great one a plant room, placed by lot.
      const d = Math.min(1.1, f.short / 8), inner = insetBy(g, d, f.turn);
      if (inner) for (let k = 0, n = g.length; k < n; k += 2) {
        const j = (k + 2) % n, ex = g[j] - g[k], ey = g[j + 1] - g[k + 1], q = (ey * lx - ex * ly) * f.turn / (Math.hypot(ex, ey) || 1);
        if (Math.abs(q) < 0.15) continue;
        ringTo(q > 0 ? light : dim, x, [g[k], g[k + 1], g[j], g[j + 1], inner[j], inner[j + 1], inner[k], inner[k + 1]]);
      }
      if (f.area < 220 || r.h < 9 || !f.four || r.mark) continue;
      const id = list[i].id, whole = f.turn > 0 ? g : turned(g);
      // What stands on the roof: lighter than it, its shadow beside it on the roof (what lies under it left out).
      const stand = (r2: number[], high: number, turn: 1 | -1) => {
        ringTo(boxShade, x, insideOf(whole, sweepOf(r2, o.cast[0] * high, o.cast[1] * high, turn)));
        ringTo(boxShade, x, turn > 0 ? turned(r2) : r2);
        ringTo(box, x, turn > 0 ? r2 : turned(r2)); ringTo(boxEdge, x, r2, true);
      };
      // (A tower, by lot, steps in towards its top: some storeys set back.)
      let long = f.long, short = f.short;
      if (r.h > 45 && f.short > 13 && lotOf(id, 9) < 0.7) {
        const d2 = f.short * (0.13 + 0.1 * lotOf(id, 10)), step = insetBy(g, d2, f.turn);
        if (step) { stand(step, Math.min(16, r.h * 0.12), f.turn); long -= 2 * d2; short -= 2 * d2; }
      }
      const bw = long * (0.12 + 0.2 * lotOf(id, 5)), bd = short * (0.24 + 0.22 * lotOf(id, 6)), u = (lotOf(id, 7) - 0.5) * (long - bw) * 0.7, v = (lotOf(id, 8) - 0.5) * (short - bd) * 0.5;
      const mx = f.cx + f.ux * u - f.uy * v, my = f.cy + f.uy * u + f.ux * v, R = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([p, q]) => [mx + (f.ux * bw * p - f.uy * bd * q) / 2, my + (f.uy * bw * p + f.ux * bd * q) / 2]);
      stand(R, 3.5, 1);
    }
    const alpha = c.globalAlpha, warm = st.dark ? 'rgba(255,255,255,0.20)' : 'rgba(255,250,238,0.42)';
    c.fillStyle = warm; c.fill(light); c.fillStyle = 'rgba(36,26,44,0.20)'; c.fill(dim);
    c.globalAlpha = alpha * st.shadeAlpha; c.fillStyle = st.shade; c.fill(boxShade); c.globalAlpha = alpha;
    c.fillStyle = st.dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.34)'; c.fill(box);
    c.strokeStyle = st.edge; c.lineWidth = 0.5; c.globalAlpha = alpha * 0.6; c.stroke(boxEdge); c.globalAlpha = alpha;
    if (a >= 0.75) { c.strokeStyle = st.edge; c.lineWidth = Math.min(1, 0.45 + 0.2 * a); c.globalAlpha = alpha * Math.min(1, (a - 0.4) / 0.8); c.stroke(edges); c.globalAlpha = alpha; }
    c.strokeStyle = 'rgba(255,244,224,0.30)'; c.lineWidth = 0.8; c.stroke(hips);
    if (a >= 0.8) { c.strokeStyle = st.dark ? 'rgba(255,255,255,0.35)' : 'rgba(255,244,224,0.62)'; c.lineWidth = Math.min(1.5, 0.5 + 0.35 * a); c.stroke(ridges); }
  }
}

/** Where a box of the plan lies on a canvas, whole pixels: left, top, width, height, cut at the canvas. */
function devBox(c: CanvasRenderingContext2D, x: PlanXform, vb: BBox, w: number, h: number): [number, number, number, number] {
  const m = c.getTransform();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [E, N] of [[vb[0], vb[1]], [vb[2], vb[1]], [vb[2], vb[3]], [vb[0], vb[3]]]) {
    const u = x.e + E * x.a, v = x.f - N * x.a, px = m.a * u + m.c * v + m.e, py = m.b * u + m.d * v + m.f;
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(w, Math.ceil(x1)); y1 = Math.min(h, Math.ceil(y1));
  return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)];
}
/** Shapes gathered by colour and filled some hundreds at a time. */
class Fills {
  private by = new Map<string, { p: Path2D; n: number }>();
  private c: CanvasRenderingContext2D;
  constructor(c: CanvasRenderingContext2D) { this.c = c; }
  at(colour: string): Path2D {
    let e = this.by.get(colour);
    if (e && e.n >= 300) { this.c.fillStyle = colour; this.c.fill(e.p); e = undefined; }
    if (!e) this.by.set(colour, (e = { p: new Path2D(), n: 0 }));
    e.n++;
    return e.p;
  }
  done(): void { for (const [colour, e] of this.by) { this.c.fillStyle = colour; this.c.fill(e.p); } this.by.clear(); }
}
/** A ring's points the other way round. */
const turned = (g: readonly number[]): number[] => { const out: number[] = []; for (let i = g.length - 2; i >= 0; i -= 2) out.push(g[i], g[i + 1]); return out; };
/**
 * A ring put on a path to be filled; `lineTo` its start again when it is to be stroked. Never `closePath`: the browser
 * goes through every point the path has at each call of it (over half the time of a drawing of a city, measured).
 */
function ringTo(p: Path2D | CanvasRenderingContext2D, x: PlanXform, g: readonly number[], stroked = false): void {
  if (g.length < 6) return;
  const X = x.e + g[0] * x.a, Y = x.f - g[1] * x.a;
  p.moveTo(X, Y);
  for (let i = 2; i < g.length; i += 2) p.lineTo(x.e + g[i] * x.a, x.f - g[i + 1] * x.a);
  if (stroked) p.lineTo(X, Y);
}

// ---------------------------------------------------------------------------------------------- from far

/**
 * (D8053) The buildings of a far picture from 5 to 8 m a pixel: each still drawn, a box of its true size in its tone (its
 * lots by where it stands: its id and outline are not read), the shadows of the high ones on the ground beside them.
 */
export function drawSpecks(c: CanvasRenderingContext2D, lists: ChunkFar['specks'], st: TownStyle, x: PlanXform, vb: BBox, cast: readonly [number, number]): void {
  const a = x.a, sl = st.plan ? 0 : Math.hypot(cast[0], cast[1]), least = 2.2 / a, small = 1.3 / a, high: number[] = [], fills = new Map<string, number[]>();
  for (const s of lists) {
    const k = buildingClass(s.props.cls), said = heightOf({ kind: 'building', props: s.props }), own = typeof s.props.colour === 'string' ? s.props.colour : '', part = partLot(s.props);
    for (let i = 0, at = s.at; i < at.length; i += 4) {
      const E = at[i], N = at[i + 1], w = at[i + 2], d = at[i + 3], long = Math.max(w, d), short = Math.min(w, d), area = w * d;
      let q = Math.imul(Math.round(E * 4) | 0, 73856093) ^ Math.imul(Math.round(N * 4) | 0, 19349663);
      q = Math.imul(q ^ (q >>> 15), 2246822519); q ^= q >>> 13;
      const one = (q & 1023) / 1024, two = ((q >>> 10) & 1023) / 1024, lot = ((q >>> 20) & 1023) / 1024;
      const foot = { area, long, short }, h = said ?? guessHeight(k, foot, lot);
      if (sl * h >= least) high.push(E, N, w, d, h);
      if (E + w / 2 < vb[0] || E - w / 2 > vb[2] || N + d / 2 < vb[1] || N - d / 2 > vb[3]) continue;
      const tone = own || baseOf(st, k, roofFormOf(k, { ...foot, deep: short, ux: 1, uy: 0, cx: E, cy: N, turn: 1, four: true }, h, 0.5).form, h, part, one, two);
      let l = fills.get(tone);
      if (!l) fills.set(tone, (l = []));
      const W = Math.max(w, small) * a, D = Math.max(d, small) * a;
      l.push(x.e + E * a - W / 2, x.f - N * a - D / 2, W, D);
    }
  }
  if (high.length && typeof OffscreenCanvas !== 'undefined') {
    // (On a sheet of their own, laid on once: none is darker where two cross.)
    const cv = new OffscreenCanvas(c.canvas.width, c.canvas.height), g = cv.getContext('2d') as unknown as CanvasRenderingContext2D;
    g.fillStyle = st.shade; g.beginPath();
    for (let i = 0; i < high.length; i += 5) {
      const [E, N, w, d, h] = [high[i], high[i + 1], high[i + 2] / 2, high[i + 3] / 2, high[i + 4]];
      ringTo(g, x, sweepOf([E - w, N - d, E + w, N - d, E + w, N + d, E - w, N + d], cast[0] * h, cast[1] * h, 1));
      if (i % 120 === 115) { g.fill(); g.beginPath(); }
    }
    g.fill();
    c.save(); c.globalAlpha *= st.shadeAlpha; c.drawImage(cv, 0, 0); c.restore();
  }
  for (const [tone, l] of fills) { c.fillStyle = tone; for (let i = 0; i < l.length; i += 4) c.fillRect(l[i], l[i + 1], l[i + 2], l[i + 3]); }
}

/** How built a box of so many square kilometres is, cell by cell with a margin round it, to be laid on a far picture. */
export interface BuiltField { n: number; margin: number; v: Float32Array }
/** An empty field: `km` squares a side, at most `most` cells a side (more: each the mean of some). */
export function builtField(km: number, most: number): BuiltField & { pool: number } {
  const all = km * BUILT_N, pool = Math.max(1, Math.ceil(all / most)), n = Math.round(all / pool), margin = 3;
  return { n, margin, pool, v: new Float32Array((n + 2 * margin) ** 2) };
}
/** (D8089) The tones of a city's parts over a field, a cell a pixel (128: none), north up; null where no part lies. */
export function toneField(f: BuiltField & { pool: number }, box: readonly number[], parts: readonly TonedPart[]): Uint8ClampedArray | null {
  const w = f.n + 2 * f.margin, m = f.pool * BUILT_CELL, x0 = box[0] - f.margin * m, y1 = box[3] + f.margin * m, x1 = x0 + w * m, y0 = y1 - w * m;
  const here = parts.filter((p) => p.box[0] < x1 && p.box[2] > x0 && p.box[1] < y1 && p.box[3] > y0);
  if (!here.length) return null;
  const g = new OffscreenCanvas(w, w).getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D | null;
  if (!g) return null;
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, w, w);
  for (const { tone, rings } of here) {
    g.beginPath();
    for (const r of rings) { for (let i = 0; i < r.length; i += 2) { const px = (r[i] - x0) / m, py = (y1 - r[i + 1]) / m; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath(); }
    g.fillStyle = `rgb(${tone.map((v) => 128 + v).join()})`; g.fill('evenodd');
  }
  return g.getImageData(0, 0, w, w).data;
}
/** A square's picture put in its place in the field: `i`, `j` squares east and north of the box's south-west corner. */
export function layField(f: BuiltField & { pool: number }, cells: Uint8Array, i: number, j: number, weight = 1): void {
  const w = f.n + 2 * f.margin, k = weight / (15 * f.pool * f.pool), x0 = i * BUILT_N, y0 = j * BUILT_N;
  for (let r = 0; r < BUILT_N; r++) {
    const R = Math.floor((y0 + r) / f.pool) + f.margin;
    if (R < 0 || R >= w) continue;
    for (let q = 0; q < BUILT_N; q++) {
      const s = cells[r * BUILT_N + q];
      if (!s) continue;
      const C = Math.floor((x0 + q) / f.pool) + f.margin;
      if (C >= 0 && C < w) f.v[R * w + C] += s * k;
    }
  }
}
/** Each cell the mean of itself and those round it, `times` over. */
function softened(v: Float32Array, w: number, times: number): Float32Array {
  let from = v;
  for (let t = 0; t < times; t++) {
    const mid = new Float32Array(v.length), to = new Float32Array(v.length);
    for (let r = 0; r < w; r++) for (let q = 0; q < w; q++) { const o = r * w + q; mid[o] = (2 * from[o] + (q ? from[o - 1] : from[o]) + (q + 1 < w ? from[o + 1] : from[o])) / 4; }
    for (let r = 0; r < w; r++) for (let q = 0; q < w; q++) { const o = r * w + q; to[o] = (2 * mid[o] + (r ? mid[o - w] : mid[o]) + (r + 1 < w ? mid[o + w] : mid[o])) / 4; }
    from = to;
  }
  return from;
}
/**
 * The town's tint on a picture of `px` pixels a side: `area` 0 for blocks (each cell by itself, streets left as gaps),
 * 1 for the built-up area (gaps closed). Nearer in it is the blocks, further out the area.
 */
export function drawBuilt(c: CanvasRenderingContext2D, f: BuiltField, st: TownStyle, px: number, area: number, o: { /** From version 2 of the drawing: as thick between blocks and area as at either (before, half see-through there). */ whole?: boolean; tones?: Uint8ClampedArray | null } = {}): void {
  const w = f.n + 2 * f.margin, soft = area > 0 ? softened(f.v, w, 2) : f.v;
  const cv = new OffscreenCanvas(w, w), g = cv.getContext('2d') as unknown as CanvasRenderingContext2D | null;
  if (!g) return;
  const img = g.createImageData(w, w), d = img.data, [A, B, C] = st.built.map(rgbOf), tones = o.tones;
  const ease = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
  for (let r = 0; r < w; r++) for (let q = 0; q < w; q++) {
    const v0 = f.v[r * w + q], vs = soft[r * w + q], v = v0 + (vs - v0) * area;
    const b0 = ease(v / 0.26) * (1 - area), b1 = ease((vs - 0.012) / 0.06) * area, alpha = (o.whole ? b0 + b1 : Math.max(b0, b1)) * 0.94;
    if (alpha <= 0.004) continue;
    const t = Math.min(1, v / (0.62 - 0.2 * area)), [p, s, u] = t < 0.45 ? [A, B, t / 0.45] : [B, C, (t - 0.45) / 0.55], to = ((w - 1 - r) * w + q) * 4;
    d[to] = p[0] + (s[0] - p[0]) * u; d[to + 1] = p[1] + (s[1] - p[1]) * u; d[to + 2] = p[2] + (s[2] - p[2]) * u; d[to + 3] = alpha * 255;
    if (tones) for (let k = 0; k < 3; k++) d[to + k] += tones[to + k] - 128;
  }
  g.putImageData(img, 0, 0);
  const k = px / f.n;
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(cv, -f.margin * k, -f.margin * k, w * k, w * k);
  c.restore();
}
