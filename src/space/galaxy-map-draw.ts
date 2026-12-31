// What stands on a galaxy's 2D map over its ground (D3044): rings, lines of bearing, lanes, star systems, places, capitals and
// names, as its design says (galaxy-map-designs.ts); a printed one's sheet over it all (galaxy-map-sheet.ts). Plain drawing on
// a canvas, sharp at any size.
import type { SpaceView } from './space-view.ts';
import type { DrawnStar, Holding } from './space-renderer.ts';
import type { Star } from './catalogue.ts';
import { starOutline } from '../star-look/chart-marks.ts';
import type { MapGrounds } from './galaxy-map-borders.ts';
import { type FlatGalaxy, softPath } from './galaxy-map-flat.ts';
import { blend, type MapDesign, type Marked, type Rgb, WHITE, type Written } from './galaxy-map-design.ts';
import type { GalaxyFacts } from './galaxy-map-facts.ts';
import type { LayerName } from './galaxy-map-layers.ts';
import { gridCodes, gridLines } from './galaxy-map-grid.ts';
import type { Hand } from './galaxy-map-hand.ts';
import { barred, type Between, lainOn, placesOn, type Way, wayOf, wordsOn } from './galaxy-map-lines.ts';
import { grownAt, type Look, lookOf, shareShown } from './galaxy-map-look.ts';
import { type MapState, namesAt, type NamesSeen } from './galaxy-map-motion.ts';
import { fontOf, layNames, type Names, type Sign } from './galaxy-map-names.ts';
import { type Network, networkOf } from './galaxy-map-network.ts';
import { gridKey, type SectorGrid, sectorsOf, WEDGES } from './galaxy-map-sectors.ts';
import { type SheetBox, sheetOf, type SignKind, SIGNS } from './galaxy-map-sheet.ts';
import { placeMark } from './galaxy-marks.ts';
import { hexRgb } from './sky-look.ts';
import type { Held } from './system-standing.ts';

/** A lane on the map: the two systems it joins, whose it is (its colour; null: nobody's), and how far it has grown from the first (1: whole). */
export interface MapLane { a: number; b: number; colour: string | null; progress: number }
/** What a map shows: what is on it, whatever it is drawn like. */
export interface MapContent {
  radius: number; stars: readonly Star[]; arms: ReadonlyArray<{ name: string; path?: ReadonlyArray<readonly number[]> }>;
  /** Whose each system is (an occupied one its owner's: its ground is); what each is beside "held", and the powers named in that (system-standing.ts). */
  holdings: ReadonlyMap<number, Holding>; stands?: ReadonlyMap<number, Held>; named?: ReadonlyMap<string, { name: string; colour: string }>; lanes: readonly MapLane[]; grounds: MapGrounds | null;
  /** (D3058) What is drawn by hand: whoever has ground so is a power of the map, if they hold no system. */
  hand?: Hand;
  /** (D3059) The grid of sectors laid over the galaxy (none: the design's own rings). */
  sectors?: SectorGrid;
  /** (D3056) Of what `grounds` were made (none: of what is told above; other than that while the date's own are being made): the names and the capitals are theirs. And where the borders are on their way to them: as they are now, which they come from, and of what those were made. */
  of?: Pick<MapContent, 'holdings' | 'stands' | 'hand'>; way?: { state: MapState; from: MapGrounds | null; of?: Pick<MapContent, 'holdings' | 'stands' | 'hand'> };
  /** The map's name and the date it is seen at, for a sheet's title; what the galaxy has of its own, for its key. */
  title: string; date: string; has?: readonly LayerName[] | null;
  /** (D3063) What was measured of the galaxy, for a design that says it (null: not there yet, or not to be had). */
  facts?: GalaxyFacts | null;
  /** The galaxy's flat shapes, for a design that draws it by them (null: not there yet); lays the powers' grounds over them, as the card draws them (none: it cannot). */
  flat?: FlatGalaxy | null; lay?(): void;
}
/** `held`: how many systems it holds now, those it occupies too, and not those of its own that another does; `capital`: -1: it has ground by hand alone. */
export interface MapPower { id: string; name: string; colour: Rgb; held: number; capital: number }
/** What is chosen; how large all signs and letters are (1: as on a screen); `few`: a small map, with the powers' and the capitals' names alone, as far as they have room, and no sheet; `bare`: not even those; `free`: what a sheet keeps free at its foot; `swings`: it is being brought nearer or farther, or turned (D3062: its bent letters are laid as pictures). (D3063) `look`: how the design is set (none: as it is by itself); `all`: every system shows, however far off (a tool that gives them is in hand). */
export interface MapDrawn { look?: Look; all?: boolean; selected: number | null; size?: number; few?: boolean; bare?: boolean; free?: SheetBox['free']; swings?: boolean }

/** The powers that hold anything, the greatest first; the capital: the system each has held longest (of several from one date, the first it was given). After them those that have ground by hand alone (`named`: their names). */
export function powersOf(holdings: ReadonlyMap<number, Holding>, stands?: ReadonlyMap<number, Held>, hand?: Hand, known?: MapContent['named']): MapPower[] {
  const all = new Map<string, MapPower & { since: number }>();
  for (const [star, h] of holdings) {
    if (!h.owner) continue; const since = h.since ? h.since.day + h.since.ms / 864e5 : -Infinity, p = all.get(h.owner);
    if (!p) all.set(h.owner, { id: h.owner, name: h.name, colour: hexRgb(h.color), held: 1, capital: star, since }); else { p.held++; if (since < p.since) { p.since = since; p.capital = star; } }
  }
  const sorted = [...all.values()].sort((a, b) => b.held - a.held || (a.id < b.id ? -1 : 1)).map(({ since: _, ...p }) => p);
  if (hand) for (const id of [...new Set(hand.layers.map((l) => l.who))].sort()) { const n = all.has(id) ? undefined : known?.get(id); if (n) sorted.push({ id, name: n.name, colour: hexRgb(n.colour), held: 0, capital: -1 }); }
  for (const h of stands?.values() ?? []) if (h.standing?.kind === 'occupied') { const by = all.get(h.entity), of = all.get(h.standing.other); for (const p of sorted) { if (p.id === by?.id) p.held++; if (p.id === of?.id) p.held--; } } return sorted;
}
/** The powers that have no ground on a map, but occupy or claim some, or systems lean to them: with how many they hold now, the greatest first. */
export function othersOn(c: Pick<MapContent, 'stands' | 'named'>, powers: readonly MapPower[]): Array<Pick<MapPower, 'id' | 'name' | 'colour' | 'held'>> {
  const all = new Map<string, number>(); for (const h of c.stands?.values() ?? []) { if (!h.standing) continue; if (h.standing.kind === 'occupied') all.set(h.entity, (all.get(h.entity) ?? 0) + 1); else if (!all.has(h.standing.other)) all.set(h.standing.other, 0); }
  return [...all].flatMap(([id, held]) => { const n = powers.some((p) => p.id === id) ? undefined : c.named?.get(id); return n ? [{ id, name: n.name, colour: hexRgb(n.colour), held }] : []; }).sort((a, b) => b.held - a.held || (a.id < b.id ? -1 : 1));
}
/** What there is on a map beside grounds held, in the order of a key. */
export const signsOn = (g: MapGrounds | null): SignKind[] => { const there = new Set<string>([...(g?.parts ?? []), ...(g?.lines ?? [])].map((p) => p.kind)); return (Object.keys(SIGNS) as SignKind[]).filter((k) => there.has(k)); };

/** A lane as a curve (light-years: where it begins, two points it bends to, where it ends). */
export type LaneCurve = readonly [number, number, number, number, number, number, number, number];
/** Which lane goes on as which through a system (`system|lane`: the other lane), and the way both run there. */
function joined(lanes: readonly MapLane[], at: (id: number) => { x: number; y: number } | undefined): { on: Map<string, number>; tangent: Map<string, [number, number]> } {
  interface End { lane: number; from: number; to: number; dx: number; dy: number; d: number }
  const ends = new Map<number, End[]>(), tangent = new Map<string, [number, number]>(), on = new Map<string, number>();
  lanes.forEach((l, lane) => { const a = at(l.a), b = at(l.b); if (!a || !b) return; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (!d) return; for (const e of [{ lane, from: l.a, to: l.b, dx: dx / d, dy: dy / d, d }, { lane, from: l.b, to: l.a, dx: -dx / d, dy: -dy / d, d }]) { const q = ends.get(e.from); if (q) q.push(e); else ends.set(e.from, [e]); } });
  // At each system the lanes that go on most nearly straight are joined, two by two, those of one power first.
  for (const [star, all] of ends) {
    const pairs: Array<[number, End, End]> = []; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const p = all[i], q = all[j], straight = -(p.dx * q.dx + p.dy * q.dy); if (straight > -0.25) pairs.push([straight + (lanes[p.lane].colour === lanes[q.lane].colour ? 1 : 0), p, q]); }
    const used = new Set<number>(); for (const [, p, q] of pairs.sort((x, y) => y[0] - x[0])) {
      if (used.has(p.lane) || used.has(q.lane)) continue; used.add(p.lane); used.add(q.lane);
      let x = -p.dx * q.d + q.dx * p.d, y = -p.dy * q.d + q.dy * p.d; const n = Math.hypot(x, y) || 1; x /= n; y /= n; tangent.set(`${star}|${q.lane}`, [x, y]); tangent.set(`${star}|${p.lane}`, [-x, -y]); on.set(`${star}|${q.lane}`, p.lane); on.set(`${star}|${p.lane}`, q.lane);
    }
  }
  return { on, tangent };
}
/** The lanes as smooth lines: where one goes on through a system as another, the two are one curve; a lane alone bows a little, as the galaxy is round. */
export function laneCurves(lanes: readonly MapLane[], at: (id: number) => { x: number; y: number } | undefined): Array<LaneCurve | null> {
  const { tangent } = joined(lanes, at);
  const turned = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  return lanes.map((l, lane) => {
    const a = at(l.a), b = at(l.b); if (!a || !b) return null; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (!d) return null; const cx = dx / d, cy = dy / d;
    // (how far each end's way leaves the straight one, in radians; an end where nothing goes on bends back as an arc of a circle would)
    const off = (t: [number, number] | undefined, x: number, y: number): number | null => (t ? Math.max(-1, Math.min(1, Math.atan2(x * t[1] - y * t[0], x * t[0] + y * t[1]))) : null);
    let p = off(tangent.get(`${l.a}|${lane}`), cx, cy), q = off(tangent.get(`${l.b}|${lane}`), -cx, -cy);
    if (p === null && q === null) { const out = (a.x + b.x) * -cy + (a.y + b.y) * cx >= 0 ? 1 : -1; p = 0.17 * out; q = -0.17 * out; } else { p ??= -0.6 * q!; q ??= -0.6 * p; }
    const s = turned(cx, cy, p), e = turned(-cx, -cy, q), k = 0.36 * d; return [a.x, a.y, a.x + s[0] * k, a.y + s[1] * k, b.x + e[0] * k, b.y + e[1] * k, b.x, b.y];
  });
}
/** Lanes that go on end to end as one line: the systems along it in order, the lanes between them, which of its design's colours it has. */
export interface LaneLine { stops: number[]; lanes: number[]; tint: number }
/** The lines a map's lanes make (D3048): a lane goes on as the one that leads on most nearly straight; a line ends at a power's first system (`ends`) and where nothing goes on. Each has another colour than those it meets, of `tints`, and as few as may be have the same; they are told apart by the lanes' own order, so that a new lane leaves the others' colours alone. */
export function laneLines(lanes: readonly MapLane[], at: (id: number) => { x: number; y: number } | undefined, ends: ReadonlySet<number>, tints: number): LaneLine[] {
  const { on } = joined(lanes, at), used = new Set<number>(), out: LaneLine[] = [], through = new Map<number, number[]>(), count = new Array<number>(tints).fill(0);
  lanes.forEach((l, first) => {
    if (used.has(first) || l.a === l.b || !at(l.a) || !at(l.b)) return; used.add(first); const q: LaneLine = { stops: [l.a, l.b], lanes: [first], tint: 0 };
    for (const ahead of [true, false]) for (;;) {
      const star = ahead ? q.stops[q.stops.length - 1] : q.stops[0], lane = ahead ? q.lanes[q.lanes.length - 1] : q.lanes[0], next = ends.has(star) ? undefined : on.get(`${star}|${lane}`); if (next === undefined || used.has(next)) break;
      used.add(next); const to = lanes[next].a === star ? lanes[next].b : lanes[next].a; if (ahead) { q.stops.push(to); q.lanes.push(next); } else { q.stops.unshift(to); q.lanes.unshift(next); }
    }
    const met = new Set(q.stops.flatMap((s) => (through.get(s) ?? []).map((i) => out[i].tint))); let least = Infinity;
    count.forEach((n, i) => { const v = n + (met.has(i) ? 1e6 : 0); if (v < least) { least = v; q.tint = i; } }); count[q.tint]++; for (const s of new Set(q.stops)) { const had = through.get(s); if (had) had.push(out.length); else through.set(s, [out.length]); } out.push(q);
  });
  return out;
}
/** The part of a curve from its beginning to a share of it. */
export function upTo(c: LaneCurve, t: number): LaneCurve {
  const m = (a: number, b: number): number => a + (b - a) * t, [x0, y0, x1, y1, x2, y2, x3, y3] = c, ax = m(x0, x1), ay = m(y0, y1), bx = m(x1, x2), by = m(y1, y2), dx = m(ax, bx), dy = m(ay, by), ex = m(bx, m(x2, x3)), ey = m(by, m(y2, y3)); return [x0, y0, ax, ay, dx, dy, m(dx, ex), m(dy, ey)];
}
const sampled = (c: LaneCurve): number[] => Array.from({ length: 13 }, (_, i) => { const t = i / 12, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1].map((k) => w.reduce((s, v, j) => s + v * c[2 * j + k], 0)); }).flat();

/** A closed line with the small corners taken off that it has from the cells it was traced on. */
function eased(r: ArrayLike<number>): ArrayLike<number> {
  const n = r.length / 2; if (n < 10) return r; let a = Float64Array.from(r); for (let k = 0; k < 2; k++) { const b = new Float64Array(2 * n); for (let i = 0; i < n; i++) for (const o of [0, 1]) b[2 * i + o] = 0.5 * a[2 * i + o] + 0.25 * (a[2 * ((i + 1) % n) + o] + a[2 * ((i + n - 1) % n) + o]); a = b; } return a;
}
const borders = new WeakMap<object, Path2D>();
/** A power's border as a smooth line, in light-years: through the middles between its points (made once for each that is made). */
export function borderOf(g: MapGrounds | MapState, id: string): Path2D | null {
  const rings = g.grounds.find((q) => q.id === id)?.rings; if (!rings) return null; let p = borders.get(rings); if (!p) borders.set(rings, p = softPath(rings.map(eased), g.unit)); return p;
}
/** How far the nearest border is from a place (light-years; told near one only). */
function toBorder(g: MapGrounds | MapState | null, x: number, y: number): number {
  let d = Infinity; if (g) { const by = g.unit * g.h; for (const { win, field } of g.grounds) { const i = Math.round(x / by) - win.i0, j = Math.round(y / by) - win.j0; if (i >= 0 && j >= 0 && i < win.nx && j < win.ny) d = Math.min(d, Math.abs(field[j * win.nx + i]) * g.unit); } } return d;
}
/** (D3065) Whose ground a place is on (null: nobody's). */
function holderAt(g: MapGrounds | MapState | null, x: number, y: number): string | null {
  if (g) { const by = g.unit * g.h; for (const { id, win, field } of g.grounds) { const i = Math.round(x / by) - win.i0, j = Math.round(y / by) - win.j0; if (i >= 0 && j >= 0 && i < win.nx && j < win.ny && field[j * win.nx + i] > 0) return id; } } return null;
}
const NOBODY: ReadonlyMap<number, Holding> = new Map(), NOTHING = {}, colours = new Map<string, Rgb>();
const rgb = (hex: string): Rgb => { let c = colours.get(hex); if (!c) colours.set(hex, c = hexRgb(hex)); return c; };

/** The distance between rings, and between the thinner ones among them: round numbers, no closer on the screen than reads well. */
export const ringStep = (scale: number, size = 1): number => { for (let p = 1; ; p *= 10) for (const m of [1, 2, 5]) if (m * p * scale >= 100 * size) return m * p; };
/** The same for a design: some have a grid of their own. */
export const ringsOf = (d: MapDesign, scale: number, radius: number, size = 1): number => d.rings.step?.(scale, size, radius) ?? ringStep(scale, size);
const css = (c: Rgb, a = 1): string => `rgba(${c.map(Math.round).join(',')},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const of = (c: Rgb | ((own: Rgb) => Rgb), own: Rgb): Rgb => (typeof c === 'function' ? c(own) : c);
/** The nearness (pixels a light-year) names are laid out for: the nearest of six to a doubling. */
const laidAt = (S: number): number => 2 ** (Math.round(Math.log2(S) * 6) / 6);
/** (D3063) At which share of the single systems one comes in (0 to 1; below 0: it is always there), by its rank: capitals and a lane's stops always, then each by a lot of its own, those held sooner. So it hangs on nothing else what is there. */
const comesAt = (rank: number, s: Star): number => (rank === 0 || rank === 2 ? -1 : (rank === 3 ? 0.7 : 1) * ((Math.imul(s.id + 77, 2654435761) >>> 0) / 2 ** 32));
/** How much wider lanes are drawn the nearer they are seen. */
const wideOf = (grow: number): number => 0.9 + 0.1 * grow;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** How the name beside a sign is written. */
const writtenOf = (d: MapDesign, n: { kind: 'capital' | 'place' | 'system'; stop?: boolean; end?: boolean }): Written => (n.end && d.letters.end) || (n.stop && d.letters.stop) || d.letters[n.kind];

/** Borders on their way (`MapContent.way`), and those they go to. */
type ZoneWay = NonNullable<MapContent['way']> & { to: MapGrounds | null };
/** "Neutral zone" stands again along a zone after so many pixels, or up to twice that. */
const ZONES = 620;
/** A line between two powers so large, on a map turned so: from the galaxy's middle, y down. */
const turned = (w: ArrayLike<number>, u: number, turn: number): Way => { const cos = Math.cos(turn), sin = Math.sin(turn); return wayOf(w, (x, y) => [u * (x * cos + y * sin), u * (x * sin - y * cos)]); };

export class GalaxyMapPainter {
  /** What was drawn last: the systems and places (for the pointer), and the names written (for the tests). */
  lastStars: DrawnStar[] = []; lastNames: string[] = []; lastPowers: MapPower[] = [];
  private laid = new Map<string, Names>(); private latest = new WeakMap<object, { like: string; names: Names }>(); private widths = new Map<string, number>(); private letters = ''; private lanesKept: { key: string; of: readonly Star[]; curves: Array<LaneCurve | null>; points: number[][]; lane: number[]; lines: { ends: string; tints: number; of: LaneLine[]; net: Network } | null; places: Star[] } | null = null;
  private zonesKept = new WeakMap<object, { key: string; at: number[] }>(); private inked = new Map<string, { on: ImageBitmap; half: number }>(); private ids = new WeakMap<object, number>(); private count = 0;
  private id(o: object | null): number { if (!o) return 0; let n = this.ids.get(o); if (!n) this.ids.set(o, n = ++this.count); return n; }

  /** Draws all that stands on the map, over its ground. */
  draw(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, view: SpaceView, design: MapDesign, c: MapContent, o: MapDrawn): void {
    const k = o.size ?? 1, S = view.scale, turn = (view.camera.rotation * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn), W = view.width, H = view.height, [mx, my] = view.project([0, 0, 0])!;
    const px = (x: number, y: number): [number, number] => [mx + S * (x * cos + y * sin), my + S * (x * sin - y * cos)];
    // How much nearer than the whole galaxy it is seen (0: all of it): dots and signs grow a little with it.
    const nearer = Math.log2((S * c.radius) / (0.46 * 1118 * k)), grow = 1 + 0.2 * clamp(nearer, 0, 5);
    // (D3063: how many of the single systems there are, by how much nearer it is seen than the whole galaxy in this window)
    const look = o.look ?? lookOf(design, null), whole = (0.46 * Math.min(view.own?.w ?? W, view.own?.h ?? H)) / c.radius, share = (at: number): number => (o.all ? 1 : shareShown(look, Math.log2(at / whole))), there = share(S), laid = share(laidAt(S));
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    // (the borders seen, whatever date's they are, and whose the systems were that they were made for)
    const made = c.of ?? c, shown = c.way?.state ?? c.grounds, powers = this.lastPowers = powersOf(made.holdings, made.stands, made.hand, c.named), byId = new Map(powers.map((p) => [p.id, p])), capitals = new Set(powers.map((p) => p.capital)), colourOf = (id: string): Rgb => byId.get(id)?.colour ?? rgb(c.named?.get(id)?.colour ?? '#888888');

    const stars = new Map<number, Star>(); for (const s of c.stars) stars.set(s.id, s);
    const laneKey = c.lanes.map((l) => `${l.a}-${l.b}-${l.colour ?? ''}`).join(); if (this.lanesKept?.key !== laneKey || this.lanesKept.of !== c.stars) { const curves = laneCurves(c.lanes, (id) => stars.get(id)); this.lanesKept = { key: laneKey, of: c.stars, curves, points: curves.flatMap((q) => (q ? [sampled(q)] : [])), lane: curves.flatMap((q, i) => (q ? [i] : [])), lines: null, places: [] }; const ends = new Set(c.lanes.flatMap((l) => [l.a, l.b])), known = (s: Star): boolean => !s.minor && s.kind !== 'star system'; this.lanesKept.places = [...c.stars.filter(known), ...c.stars.filter((s) => !known(s) && ends.has(s.id))]; }
    const lanes = this.lanesKept, kind = design.lanes.lines; if (kind && (lanes.lines?.ends !== [...capitals].join() || lanes.lines.tints !== kind.tints.length)) { const of = laneLines(c.lanes, (id) => stars.get(id), capitals, kind.tints.length); lanes.lines = { ends: [...capitals].join(), tints: kind.tints.length, of, net: networkOf(of, c.lanes, lanes.curves, stars, [...capitals]) }; }

    const marked: Marked = { net: kind && c.lanes.length ? lanes.lines!.net : undefined, seats: powers.flatMap((p) => { const s = stars.get(p.capital); return s ? [{ id: p.id, name: s.name, x: s.x, y: s.y, colour: p.colour }] : []; }), look, facts: c.facts, ctx, scale: S, turn, middle: [mx, my], width: W, height: H, size: k, radius: c.radius, powers: c.way ? [...powers, ...c.way.state.grounds.flatMap(({ id }) => (byId.has(id) ? [] : [{ id, colour: colourOf(id) }]))] : powers, few: !!o.few, sectors: c.sectors, border: (id) => { const b = shown && borderOf(shown, id); if (!b) return null; const p = new Path2D(); p.addPath(b, new DOMMatrix([S * cos, S * sin, S * sin, -S * cos, mx, my])); return p; }, ground: (id) => shown && borderOf(shown, id), lay: c.lay };
    design.flat?.(marked, c.flat ?? null); if (c.sectors) gridLines(marked, c.sectors, design.grid); else this.rings(ctx, design, c.radius, S, turn, [mx, my], [W, H], k); design.marks?.(marked);
    const g = shown; if (g?.parts || g?.lines) this.between(marked, design, g, colourOf, (x, y) => px(x * g.unit, y * g.unit), c.way && { ...c.way, to: c.grounds }, o.swings);

    const stops = new Set(c.lanes.flatMap((l) => [l.a, l.b])), colours = new Map<string | null, LaneCurve[]>();
    c.lanes.forEach((l, i) => { let q = lanes.curves[i]; if (!q || l.progress <= 0) return; if (l.progress < 1) q = upTo(q, l.progress); const list = colours.get(l.colour); if (list) list.push(q); else colours.set(l.colour, [q]); });
    const lines = kind ? lanes.lines!.of : [], ends = new Set<number>(); if (kind) { const n = new Map<number, number>(); for (const l of lines) { ends.add(l.stops[0]); ends.add(l.stops[l.stops.length - 1]); for (const s of new Set(l.stops)) n.set(s, (n.get(s) ?? 0) + 1); } for (const [s, many] of n) if (many > 1) ends.add(s); }

    // ---- signs: what each is, and how large; the names' places for them
    const place = (s: Star): boolean => !s.minor && s.kind !== 'star system', ranks = (heads: ReadonlySet<number>, held: ReadonlyMap<number, Holding>) => (s: Star): number => (heads.has(s.id) ? 0 : place(s) && !(kind && stops.has(s.id)) ? 1 : stops.has(s.id) ? 2 : held.has(s.id) ? 3 : 4);
    // (where the lanes are the subject, their ends and stops are named before the famous places)
    const first = (r: number, s: Star): number => (kind && r === 2 ? (ends.has(s.id) ? 0.2 : 0.5) : r), ordered = (rank: (s: Star) => number) => c.stars.map((s, i) => [rank(s), rank(s) > 1 ? (Math.imul(s.id + 77, 2654435761) >>> 0) : i, s] as const).sort((a, b) => first(a[0], a[2]) - first(b[0], b[2]) || a[1] - b[1]), order = ordered(ranks(capitals, made.holdings));
    const dot = design.dots.r * k * grow, sized = Math.min(1.35, 0.85 + 0.15 * grow);
    const signsOf = (all: typeof order): Sign[] => all.filter(([r, , s]) => r === 1 || comesAt(r, s) < laid || s.kind === 'our star' || s.kind === 'home system').map(([r, , s]) => ({ id: s.id, name: s.name, kind: r === 0 ? 'capital' : r === 1 ? 'place' : 'system', x: s.x, y: s.y, r: r === 0 ? design.capital.r * sized : r === 1 ? design.places.r * sized : r === 2 && kind ? (ends.has(s.id) ? kind.end : kind.stop) * wideOf(grow) : (design.dots.r * grow * (r === 2 ? 1.5 : 1)), stop: r === 2, end: r === 2 && ends.has(s.id), first: s.kind === 'our star' || s.kind === 'home system' }));
    // (a very small map has neither the capitals' names nor the other systems: they would be dust on it)
    const tiny = !!o.few && Math.min(W, H) < 360, few = o.few ? (tiny ? 'tiny' : 'few') : '', named = (signs: Sign[]): Sign[] => (o.few ? signs.filter((s) => s.kind === 'capital').map((s) => (tiny ? { ...s, name: '' } : s)) : signs), lay = (grounds: MapGrounds | null, all: typeof order, who: readonly MapPower[], of: Pick<MapContent, 'holdings' | 'hand'>, late?: boolean): Names => this.names(ctx, design, { ...c, grounds, holdings: of.holdings, hand: of.hand }, () => named(signsOf(all)), who, S, turn, k, `${who.map((p) => p.capital).join()}|${laneKey}`, few, late, laid, o.few ? undefined : look.names);
    const now: Names = o.bare ? { scale: S, turn, bent: [], beside: [], rings: [], out: new Set() } : lay(c.grounds, order, powers, made), before = (from: NonNullable<MapContent['way']>): Names => { const was: Pick<MapContent, 'holdings' | 'stands' | 'hand'> = from.of ?? { holdings: NOBODY }, who = powersOf(was.holdings, was.stands, was.hand, c.named); return lay(from.from, ordered(ranks(new Set(who.map((p) => p.capital)), was.holdings)), who, was, true); };
    const names: NamesSeen = c.way && !o.bare ? namesAt(before(c.way), now, c.way.state.at) : now;
    const said = new Map(names.beside.map((n) => [n.id, n]));

    this.lastStars = []; this.lastNames = [];
    // (a great name's letters pale before a box or the frame of a sheet would cut them; other names it would cut are left out)
    const sheet = design.sheet && !o.few ? sheetOf(ctx, design, { look, facts: c.facts, net: marked.net, places: lanes.places.filter((s) => !capitals.has(s.id)), title: c.title, under: kind && lines.length ? `Lanes between the star systems, ${c.date}` : powers.length ? `Powers and their borders, ${c.date}` : '', lines: kind ? lines.map((l) => ({ colour: kind.tints[l.tint], from: stars.get(l.stops[0])!.name, to: stars.get(l.stops[l.stops.length - 1])!.name, stops: l.stops.length, round: l.stops[0] === l.stops[l.stops.length - 1] })) : undefined, powers: [...powers.map((p) => { const s = stars.get(p.capital), g = c.grounds?.grounds.find((q) => q.id === p.id); return { ...p, ...(s && { seat: s }), ...(g && { share: (g.area * c.grounds!.unit ** 2) / (Math.PI * c.radius ** 2) }) }; }), ...othersOn({ stands: made.stands, named: c.named }, powers)], own: (o.selected === null ? undefined : stars.get(o.selected)) ?? c.stars.find((s) => s.kind === 'our star' || s.kind === 'home system'), whose: (x, y) => { const id = holderAt(shown, x, y); return id === null ? null : colourOf(id); }, signs: signsOn(c.grounds), lanes: c.lanes.length > 0, has: c.has, turn, middle: [mx, my], date: c.date, counts: { systems: c.stars.reduce((n, s) => n + (place(s) && s.kind !== 'our star' && s.kind !== 'home system' ? 0 : 1), 0), lanes: c.lanes.length }, at: [((W / 2 - mx) * cos + (H / 2 - my) * sin) / S, ((W / 2 - mx) * sin - (H / 2 - my) * cos) / S], radius: c.radius, sectors: c.sectors }, { ...(view.own ?? { x: 0, y: 0, w: W, h: H }), scale: S, size: k, free: o.free }) : null;
    const grown = S / names.scale, bent = (all: ReadonlyArray<'arm' | 'power'>): void => { for (const kind of all) for (const b of names.bent) {
      if (b.of !== kind) continue; const l = kind === 'arm' ? design.letters.arm : design.letters.power, own = kind === 'power' ? colourOf(b.id) : WHITE, fade = b.fade ?? 1;
      const size = b.size * (kind === 'power' ? grown : 1), at = b.letters.map((q) => px(q.x, q.y)); if (at.every(([x, y]) => x < -size || y < -size || x > W + size || y > H + size)) continue;
      ctx.font = fontOf(l, size); ctx.textAlign = 'center'; if (kind === 'power') this.lastNames.push(b.text); const e = 0.42 * size, whole = at.map(([x, y]) => (sheet ? clamp(sheet.clear(x - e, y - e, x + e, y + e) / (9 * k), 0, 1) : 1));
      if (o.swings) { b.letters.forEach((q, i) => { if (whole[i]) this.lay(ctx, l, q.c, at[i][0], at[i][1], q.turn + turn - names.turn, size, whole[i] * fade, k, own); }); continue; }
      for (const stroke of [true, false]) { if (stroke && !l.halo.alpha) continue; ctx.fillStyle = css(of(l.colour, own), l.alpha); ctx.strokeStyle = css(of(l.halo.colour, own), l.halo.alpha); ctx.lineWidth = l.halo.width * k; b.letters.forEach((q, i) => { if (!whole[i]) return; ctx.save(); ctx.globalAlpha = whole[i] * fade; ctx.translate(at[i][0], at[i][1]); ctx.rotate(q.turn + turn - names.turn); if (stroke) ctx.strokeText(q.c, 0, 0.04 * size); else ctx.fillText(q.c, 0, 0.04 * size); ctx.restore(); }); }
    } ctx.textAlign = 'left'; };
    if (kind) bent(['arm', 'power']);

    // ---- lanes
    const wide = wideOf(grow), trace = (list: readonly LaneCurve[]): void => { ctx.beginPath(); for (const q of list) { const [ax, ay] = px(q[0], q[1]), [bx, by] = px(q[2], q[3]), [dx, dy] = px(q[4], q[5]), [ex, ey] = px(q[6], q[7]); if (Math.max(ax, bx, dx, ex) < -20 || Math.min(ax, bx, dx, ex) > W + 20 || Math.max(ay, by, dy, ey) < -20 || Math.min(ay, by, dy, ey) > H + 20) continue; ctx.moveTo(ax, ay); ctx.bezierCurveTo(bx, by, dx, dy, ex, ey); } ctx.stroke(); };
    ctx.lineCap = design.lanes.dash ? 'butt' : 'round';
    // (lines: each whole with its casing, one after the other, so that where two cross one runs over the other)
    if (kind) for (const l of lines) for (const s of design.lanes.strokes) { ctx.strokeStyle = css(s.colour ?? kind.tints[l.tint], s.alpha); ctx.lineWidth = s.width * k * wide; trace(l.lanes.flatMap((i) => { const q = lanes.curves[i], p = c.lanes[i].progress; return !q || p <= 0 ? [] : [p < 1 ? upTo(q, p) : q]; })); }
    else for (const s of design.lanes.strokes) for (const [colour, list] of colours) {
      // (a casing runs through under the dashes)
      ctx.setLineDash(design.lanes.dash && !s.colour ? design.lanes.dash.map((v) => v * k) : []);
      ctx.strokeStyle = css(s.colour ?? design.lanes.colour(colour ? hexRgb(colour) : null), s.alpha); ctx.lineWidth = s.width * k * wide; trace(list);
    }
    ctx.setLineDash([]); ctx.lineCap = 'round';

    // ---- systems, places, capitals
    const beneath = new Set<number>(), seen: Array<{ s: Star; x: number; y: number; own: Rgb | null; stop: boolean; in: number }> = [], special: Array<{ s: Star; x: number; y: number; capital: boolean }> = [];
    for (const [r, , s] of order) {
      const [x, y] = px(s.x, s.y); if (x < -30 || y < -30 || x > W + 30 || y > H + 30) continue; const h = c.holdings.get(s.id), by = c.stands?.get(s.id), own = by?.standing?.kind === 'occupied' ? rgb(c.named?.get(by.entity)?.colour ?? h?.color ?? '#888888') : h?.owner ? rgb(h.color) : null;
      // (a place whose name has no room yet is a dot like the others; and what has not come in yet is not drawn, nor found by the pointer)
      const sign = r === 0 || (r === 1 && (said.has(s.id) || o.selected === s.id)), is = sign || said.has(s.id) || o.selected === s.id ? 1 : Math.ceil(4 * grownAt(comesAt(r, s), there)) / 4;
      // (nor what lies under a box of the sheet, whose words may have no ground of their own)
      const large = r === 0 ? design.capital.r * k * sized : r === 1 ? design.places.r * k * sized : r === 2 && kind ? (ends.has(s.id) ? kind.end : kind.stop) * k * wideOf(grow) : dot, off = o.selected !== s.id && !!sheet?.hides(x, y, large);
      this.lastStars.push({ ...(is && !off ? {} : { hidden: true }), id: s.id, x, y, r: large }); if (off) { beneath.add(s.id); continue; }
      if (sign) special.push({ s, x, y, capital: r === 0 }); else if (is && !tiny && (!names.out.has(s.id) || o.selected === s.id)) seen.push({ s, x, y, own, stop: r === 2, in: is });
    }
    const groups = new Map<string, { own: Rgb | null; stop: boolean; in: number; at: number[] }>(); for (const q of seen) { if (kind && q.stop) continue; const key = `${q.own?.join() ?? ''}|${q.stop}|${q.in}`, g = groups.get(key); if (g) g.at.push(q.x, q.y); else groups.set(key, { own: q.own, stop: q.stop, in: q.in, at: [q.x, q.y] }); }
    const four = starOutline(4, 1, 0.3), dots = (at: number[], r: number): void => {
      ctx.beginPath(); for (let i = 0; i < at.length; i += 2) {
        const x = at[i], y = at[i + 1]; if (design.dots.form === 'square') ctx.rect(x - r, y - r, 2 * r, 2 * r); else if (design.dots.form === 'star') { four.forEach(([a, b], j) => (j ? ctx.lineTo(x + a * r, y + b * r) : ctx.moveTo(x + a * r, y + b * r))); ctx.closePath(); } else { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 2 * Math.PI); }
      } ctx.fill();
    };
    const d = design.dots; for (const g of groups.values()) {
      const r = dot * (g.stop ? 1.5 : 1) * (0.4 + 0.6 * g.in), colour = g.stop ? blend(d.colour(g.own), design.lanes.colour(null), design.paper ? 0 : 0.35) : d.colour(g.own);
      if (d.glow) { ctx.fillStyle = css(colour, d.glow * 0.4 * g.in); dots(g.at, r * 3.4); ctx.fillStyle = css(colour, d.glow * g.in); dots(g.at, r * 2); }
      if (d.edge) { ctx.fillStyle = css(d.edge.colour, d.edge.alpha * g.in); dots(g.at, r + 0.9 * k); } ctx.fillStyle = css(colour, d.alpha * g.in); dots(g.at, r);
    }
    // (a line's stops: white rings, larger where it ends or meets another)
    if (kind) for (const big of [false, true]) { const r = (big ? kind.end : kind.stop) * k * wide, line = (kind.line ?? [1.7, 2.3])[big ? 1 : 0] * k * wide; ctx.beginPath(); for (const s of c.stars) { if (!stops.has(s.id) || ends.has(s.id) !== big || capitals.has(s.id) || beneath.has(s.id)) continue; const [x, y] = px(s.x, s.y); if (x < -30 || y < -30 || x > W + 30 || y > H + 30) continue; ctx.moveTo(x + r - line / 2, y); ctx.arc(x, y, r - line / 2, 0, 2 * Math.PI); } ctx.fillStyle = css(WHITE); ctx.fill(); ctx.strokeStyle = css(kind.ink); ctx.lineWidth = line; ctx.stroke(); }
    for (const { s, x, y, capital } of special) if (!capital) this.place(ctx, design, s, x, y, k * sized);
    for (const { x, y, capital } of special) if (capital) this.capital(ctx, design, x, y, k * sized);

    // ---- names: the arms' under the powers', the systems' over both; on a sheet none that its frame or its boxes would cut
    const cut = (x: number, y: number, w: number, size: number): boolean => !!sheet?.cuts(x, y - 0.5 * size, x + w, y + 0.5 * size);
    if ((design.small || c.sectors) && !o.few) {
      // (what is there: names, signs, dots, lanes, the sheet's boxes)
      const full: Array<[number, number, number, number, number]> = [], put = (x: number, y: number, w: number, h: number, lane = -1): void => { full.push([x - w, y - h, x + w, y + h, lane]); }, at = new Map(this.lastStars.map((s) => [s.id, s]));
      for (const b of names.bent) { const size = 0.5 * b.size * (b.of === 'power' ? grown : 1); for (const q of b.letters) put(...px(q.x, q.y), size, size); } for (const n of names.beside) { const s = at.get(n.id); if (s) put(s.x + n.dx + n.w / 2, s.y + n.dy, n.w / 2 + 2 * k, 0.6 * writtenOf(design, n).size * k); }
      for (const q of names.rings) { const [x, y] = px(q.x, q.y); put(x + q.dx + q.w / 2, y + q.dy, q.w / 2 + 2 * k, 0.6 * design.letters.ring.size * k); }
      for (const s of this.lastStars) if (!s.hidden) put(s.x, s.y, s.r + 1.5 * k, s.r + 1.5 * k); for (const [which, l] of lanes.points.entries()) for (let i = 2; i + 1 < l.length; i += 2) { const [ax, ay] = px(l[i - 2], l[i - 1]), [bx, by] = px(l[i], l[i + 1]); if (Math.max(ax, bx) < 0 || Math.min(ax, bx) > W || Math.max(ay, by) < 0 || Math.min(ay, by) > H) continue; const n = Math.min(400, Math.ceil(Math.hypot(bx - ax, by - ay) / (6 * k))); for (let q = 0; q < n; q++) put(ax + ((bx - ax) * q) / n, ay + ((by - ay) * q) / n, 3 * k, 3 * k, lanes.lane[which]); } const seen = full.filter((b) => b[2] > 0 && b[3] > 0 && b[0] < W && b[1] < H);
      const free = (l: number, t: number, r: number, b: number, lane = -2): boolean => !seen.some((q) => q[0] < r && q[2] > l && q[1] < b && q[3] > t && q[4] !== lane) && !sheet?.cuts(l, t, r, b); if (c.sectors) gridCodes(marked, c.sectors, design.grid, free, (x, y) => toBorder(shown, x, y)); else design.small!(marked, free);
    }
    if (!kind) bent(['arm', 'power']);
    const { ring, far } = design.letters; ctx.textAlign = 'left'; for (const q of names.rings) { const [x, y] = px(q.x, q.y); ctx.globalAlpha = q.fade ?? 1; if (!cut(x + q.dx, y + q.dy, q.w, ring.size * k)) this.word(ctx, far && Math.hypot(q.x, q.y) >= far.from * c.radius ? far : ring, q.text, x + q.dx, y + q.dy, k, WHITE); } ctx.globalAlpha = 1;
    const starAt = new Map(this.lastStars.map((s) => [s.id, s])), chosen = o.selected === null ? undefined : starAt.get(o.selected);
    for (const n of names.beside) { const s = starAt.get(n.id); if (!s || beneath.has(n.id) || cut(s.x + n.dx, s.y + n.dy, n.w, writtenOf(design, n).size * k)) continue; this.lastNames.push(n.name); ctx.globalAlpha = n.fade ?? 1; this.word(ctx, writtenOf(design, n), n.name, s.x + n.dx, s.y + n.dy, k, WHITE); } ctx.globalAlpha = 1;
    if (chosen) {
      ctx.strokeStyle = css(design.paper ? [255, 255, 255] : [0, 0, 0], 0.6); ctx.lineWidth = 4 * k; ctx.beginPath(); ctx.arc(chosen.x, chosen.y, Math.max(chosen.r + 4 * k, 8 * k), 0, 2 * Math.PI); ctx.stroke(); ctx.strokeStyle = css(design.chosen); ctx.lineWidth = 1.8 * k; ctx.stroke();
      if (!said.has(chosen.id)) this.word(ctx, design.letters.system, stars.get(chosen.id)?.name ?? '', chosen.x + Math.max(chosen.r + 4 * k, 8 * k) + 5 * k, chosen.y, k, WHITE);
    }
    sheet?.draw();
    ctx.restore();
  }

  /** (D3055) What runs between two powers, and round a sphere of influence, over the ground; and "Neutral zone" written in one. */
  private between(o: Marked, design: MapDesign, g: MapGrounds | MapState, colour: (id: string) => Rgb, at: (x: number, y: number) => [number, number], way?: ZoneWay, swings = false): void {
    const { ctx, size: k, width, height, middle: [mx, my] } = o, d = design.between, as = (ways: Between['ways'], own: Rgb, other: Rgb): Between => ({ ctx, ways, k, width, height, own, other }), seen = (p: object): number => (p as { fade?: number }).fade ?? 1;
    for (const p of g.parts ?? []) {
      if (p.kind !== 'sphere' || !p.rings.length) continue; const ways = p.rings.map((r) => wayOf(r, at, true)), clip = p.within ? o.border(p.own) : null; if (p.within && !clip) continue;
      ctx.save(); ctx.globalAlpha = seen(p); if (clip) ctx.clip(clip, 'evenodd'); d.sphere(as(ways, colour(p.other), WHITE)); ctx.restore();
    }
    for (const kind of ['open', 'closed', 'war'] as const) for (const l of g.lines ?? []) if (l.kind === kind) { ctx.globalAlpha = seen(l); d[kind](as(l.ways.map((w) => wayOf(w, at)), colour(l.a), colour(l.b))); } ctx.globalAlpha = 1;
    if (!o.few) for (const z of this.zones(ctx, design, g, o.radius, o.scale, o.turn, k, way)) {
      ctx.font = fontOf(d.zone, z.size); ctx.textAlign = 'center'; const put = (f: (c: string) => void): void => { for (const q of z.letters) { ctx.save(); ctx.globalAlpha = z.fade; ctx.translate(mx + q.x, my + q.y); ctx.rotate(q.turn); f(q.c); ctx.restore(); } }, y = 0.04 * z.size;
      if (z.letters.every((q) => mx + q.x < -20 || my + q.y < -20 || mx + q.x > width + 20 || my + q.y > height + 20)) continue; if (swings) { for (const q of z.letters) this.lay(ctx, d.zone, q.c, mx + q.x, my + q.y, q.turn, z.size, z.fade, k, WHITE); ctx.textAlign = 'left'; continue; } ctx.strokeStyle = css(of(d.zone.halo.colour, WHITE), d.zone.halo.alpha); ctx.lineWidth = d.zone.halo.width * k; put((c) => ctx.strokeText(c, 0, y)); ctx.fillStyle = css(of(d.zone.colour, WHITE), d.zone.alpha); put((c) => ctx.fillText(c, 0, y)); ctx.textAlign = 'left';
    }
  }
  /** Where that is written, about the middle of each zone where it has room, and again along a long one: pixels from the galaxy's middle. While borders are on their way a name goes from where it stood to where it will. */
  private zones(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, design: MapDesign, g: MapGrounds | MapState, radius: number, S: number, turn: number, k: number, way?: ZoneWay): Array<{ size: number; fade: number; letters: Array<{ c: string; x: number; y: number; turn: number }> }> {
    const l = design.between.zone, u = S * g.unit, text = l.caps ? SIGNS.neutral.toUpperCase() : SIGNS.neutral, out: ReturnType<GalaxyMapPainter['zones']> = [], font = fontOf(l, 100), wide = (c: string): number => this.measured(ctx, c, font) / 100;
    for (const q of g.lines ?? []) {
      const size = Math.min(l.size * k, 0.7 * q.wide * u); if (q.kind !== 'neutral' || size < 8 * k) continue;
      q.ways.forEach((w, i) => {
        const on = turned(w, u, turn), many = placesOn(on, ZONES * k).length, rest = (w: Float64Array): number[] => this.placed(design, w, q.wide, g.unit, radius, S, turn, k, text, wide);
        const end = (from: MapGrounds | null | undefined): number[] | null => { const r = from?.lines?.find((m) => m.kind === 'neutral' && m.a === q.a && m.b === q.b)?.ways[i]; if (!r) return null; const far = (j: number): number => Math.hypot(r[0] - w[j], r[1] - w[j + 1]), at = rest(r); return at.length !== many ? null : far(w.length - 2) < far(0) ? at.map((v) => 1 - v).reverse() : at; };
        const a = way && end(way.from), b = way && end(way.to), at = !way ? rest(w) : a && b ? a.map((v, j) => v + (b[j] - v) * way.state.at) : a ?? b ?? placesOn(on, ZONES * k).map((f) => f / on.long);
        for (const far of at) { const letters = wordsOn(on, far * on.long, text, (c) => wide(c) * size, (l.track ?? 0) * size); if (letters) out.push({ size, fade: (q as { fade?: number }).fade ?? 1, letters }); }
      });
    } return out;
  }
  /** Where along a zone's way it is written (shares of its length): the straightest places, clear of lanes and systems where they can be. Each is chosen for the nearness at which it is first there, so that it stands still on the galaxy; for how the map is about turned. */
  private placed(design: MapDesign, w: Float64Array, across: number, unit: number, radius: number, S: number, turn: number, k: number, text: string, wide: (c: string) => number): number[] {
    const lean = (Math.round(turn / (Math.PI / 36)) * Math.PI) / 36, on = turned(w, unit, lean), key = [design.id, lean, k, this.lanesKept?.key, this.id(this.lanesKept?.of ?? null), Math.floor(Math.log2((on.long * S) / (ZONES * k)))].join('|'), kept = this.zonesKept.get(w); if (kept?.key === key) return kept.at;
    const l = design.between.zone, long = [...text].reduce((s, c) => s + wide(c), 0) + (l.track ?? 0) * (text.length - 1), least = Math.max((0.46 * 1118 * k) / radius, (8 * k) / (0.7 * across * unit), (1.6 * long * l.size * k) / on.long), cos = Math.cos(lean), sin = Math.sin(lean), at = (x: number, y: number): [number, number] => [x * cos + y * sin, x * sin - y * cos];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < on.p.length; i += 2) { x0 = Math.min(x0, on.p[i]); x1 = Math.max(x1, on.p[i]); y0 = Math.min(y0, on.p[i + 1]); y1 = Math.max(y1, on.p[i + 1]); } const m = across * unit, near = (a: number, b: number, c: number, d: number): boolean => c > x0 - m && a < x1 + m && d > y0 - m && b < y1 + m;
    const signs = (this.lanesKept?.of ?? []).flatMap((s) => { const [x, y] = at(s.x, s.y); return near(x, y, x, y) ? [[x, y, k * (s.minor || s.kind === 'star system' ? design.dots.r : design.places.r)] as const] : []; });
    const lanes = (this.lanesKept?.points ?? []).flatMap((q) => { const p = new Float64Array(q.length); let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < q.length; i += 2) { const [x, y] = at(q[i], q[i + 1]); p[i] = x; p[i + 1] = y; a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } return near(a, b, c, d) ? [p] : []; });
    const places = placesOn(on, (ZONES * k) / S, (far, first) => {
      const S0 = Math.max(least, first > 2 ? (first * ZONES * k) / on.long : 0), size = Math.min((l.size * k) / S0, 0.7 * across * unit), letters = wordsOn(on, far, text, (c) => wide(c) * size, (l.track ?? 0) * size); return letters ? lainOn(letters, size, lanes, ((design.lanes.room?.half ?? 2) * k) / S0, signs.map(([x, y, r]) => [x, y, r / S0] as const)) : 0;
    }).map((f) => f / on.long);
    this.zonesKept.set(w, { key, at: places }); return places;
  }

  /** The names' places at (about) this nearness: kept, so that nothing is laid out again while the map is moved. `late`: those of borders that are on their way to others: as they were last, whatever else came since; `share`: how many of the single systems are there; `much`: how many names (`NamesAsked.much`). */
  private names(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, design: MapDesign, c: MapContent, signs: () => Sign[], who: readonly MapPower[], S: number, turn: number, k: number, more: string, few: string, late = false, share = 1, much?: number): Names {
    const scale = laidAt(S), way = (Math.round(turn / (Math.PI / 36)) * Math.PI) / 36, own = ringsOf(design, scale, c.radius, k), step = c.sectors?.size ?? own, powers = who.map(({ id, name, capital }) => ({ id, name, capital }));
    // (the systems of those for whom ground is drawn by hand: what is held and drawn goes with the grounds, by which the names are kept)
    const home = (id: string): Array<readonly [number, number]> | undefined => { const all = c.hand?.layers.some((l) => l.who === id) ? c.stars.filter((s) => c.holdings.get(s.id)?.owner === id).map((s) => [s.x, s.y] as const) : []; return all.length ? all : undefined; };
    // (what was measured before all letters were there is measured again)
    const letters = typeof document !== 'undefined' && document.fonts ? `${document.fonts.size}${document.fonts.status}` : ''; if (letters !== this.letters) { this.letters = letters; this.widths.clear(); this.laid.clear(); this.zonesKept = new WeakMap(); }
    const like = [design.id, share.toFixed(4), much, scale, way, k, few, letters, this.id(c.stars), c.sectors ? gridKey(c.sectors) : ''].join('|'), last = late ? this.latest.get(c.grounds ?? NOTHING) : undefined; if (last?.like === like) return last.names;
    const key = [like, this.id(c.arms), this.id(c.grounds), more, powers.map((p) => `${p.id}:${p.name}`).join()].join('|'), kept = this.laid.get(key), as = (names: Names): Names => { this.latest.set(c.grounds ?? NOTHING, { like, names }); return names; };
    if (kept) { this.laid.delete(key); this.laid.set(key, kept); return as(kept); }
    const measure = (text: string, font: string): number => this.measured(ctx, text, font);
    const made = layNames({ scale, turn: way, radius: c.radius, size: k, signs: signs(), powers: powers.map((p) => ({ ...p, home: home(p.id) })), grounds: c.grounds, arms: few ? [] : c.arms.flatMap((a) => (a.path && a.path.length > 2 ? [{ name: a.name, path: a.path }] : [])), lanes: this.lanesKept?.points ?? [], fronts: barred(c.grounds?.lines ?? [], c.grounds?.unit ?? 1, (14 * k) / scale), ring: few || design.rings.bare || (c.sectors && c.sectors.kind !== 'rings') ? null : { step, count: c.sectors && !design.grid.within ? sectorsOf(c.sectors, c.radius).length / (c.sectors.wedges ?? WEDGES) : design.rings.to ? Math.ceil((design.rings.to * c.radius) / step - 1e-6) - 1 : Math.floor((1.2 * c.radius) / step + 1e-6) }, taken: few ? undefined : [...(design.taken?.({ scale, turn: way, size: k, radius: c.radius }) ?? []), ...(c.grounds ? this.zones(ctx, design, c.grounds, c.radius, scale, way, k).flatMap((z) => z.letters.map((q) => [q.x - 0.5 * z.size, q.y - 0.6 * z.size, q.x + 0.5 * z.size, q.y + 0.6 * z.size, 1e9] as const)) : [])], few: !!few, much, armsFirst: !!design.flat, letters: design.letters, lane: design.lanes.room, measure });
    this.laid.set(key, made); if (this.laid.size > 24) this.laid.delete(this.laid.keys().next().value!); return as(made);
  }

  /** How wide a text is in a font (pixels). */
  private measured(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, text: string, font: string): number { const q = `${font}|${text}`; let w = this.widths.get(q); if (w === undefined) { ctx.save(); ctx.font = font; w = ctx.measureText(text).width; ctx.restore(); if (this.widths.size > 2e4) this.widths.clear(); this.widths.set(q, w); } return w; }
  /**
   * (D3062) A letter with its halo, its middle at a place, from a picture of itself that is kept (a little larger than it is seen):
   * for a map that is brought nearer or turned. There every bent letter has another size or lean in every picture, and written it
   * would be shaped anew each time by the browser, its halo too, which took longer than all else. A map at rest has them written.
   */
  private lay(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, l: Written, c: string, x: number, y: number, lean: number, size: number, alpha: number, k: number, own: Rgb): void {
    const t = ctx.getTransform(), sharp = Math.hypot(t.a, t.b), em = 2 ** (Math.ceil(4 * Math.log2(size * sharp)) / 4), by = size / em, font = fontOf(l, em), ink = css(of(l.colour, own), l.alpha), halo = l.halo.alpha ? css(of(l.halo.colour, own), l.halo.alpha) : '', key = [font, c, ink, halo, l.halo.width * k].join('|');
    let p = this.inked.get(key); if (!p) {
      const line = (l.halo.width * k) / by, half = Math.ceil(0.8 * em + line), on = new OffscreenCanvas(2 * half, 2 * half), q = on.getContext('2d')!; q.translate(half, half + 0.04 * em); q.font = font; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.lineCap = 'round';
      if (halo) { q.strokeStyle = halo; q.lineWidth = line; q.strokeText(c, 0, 0); } q.fillStyle = ink; q.fillText(c, 0, 0); this.inked.set(key, p = { on: on.transferToImageBitmap(), half }); if (this.inked.size > 500) { const [first] = this.inked.keys(); this.inked.get(first)!.on.close(); this.inked.delete(first); }
    }
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(lean); ctx.scale(by, by); ctx.drawImage(p.on, -p.half, -p.half); ctx.restore();
  }
  private word(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, l: Written, text: string, x: number, y: number, k: number, own: Rgb): void {
    ctx.font = fontOf(l, l.size * k); ctx.strokeStyle = css(of(l.halo.colour, own), l.halo.alpha); ctx.lineWidth = l.halo.width * k; ctx.strokeText(text, x, y + 0.5 * k); ctx.fillStyle = css(of(l.colour, own), l.alpha); ctx.fillText(text, x, y + 0.5 * k);
  }

  private rings(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, design: MapDesign, radius: number, S: number, turn: number, [mx, my]: [number, number], [W, H]: [number, number], k: number): void {
    const l = design.rings; if (!l.strong) return; const step = ringsOf(design, S, radius, k), last = (l.to ?? 1.2) * radius, far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - mx, y - my))), near = Math.hypot(Math.max(0, mx - W, -mx), Math.max(0, my - H, -my));
    ctx.lineWidth = l.width * k; const coarse = ringStep(S / 2.4, k), fresh = clamp((step * S) / k / 100 - 1, 0, 0.6) / 0.6;
    for (let i = 1; i * step <= last * 1.0001; i++) {
      const r = i * step * S; if (r > far || r < near) continue; const main = Math.abs((i * step) / coarse - Math.round((i * step) / coarse)) < 1e-6;
      ctx.strokeStyle = css(l.colour, main ? l.strong : l.faint + (l.strong - l.faint) * 0.5 * fresh); ctx.beginPath(); ctx.arc(mx, my, r, 0, 2 * Math.PI); ctx.stroke();
    }
    if (!l.spokes) return; const outer = l.to ? last * S : Math.floor(last / step + 1e-6) * step * S, first = [30, 15, 10, 5, 2, 1].filter((d) => ((d * Math.PI) / 180) * 0.5 * radius * S >= 150 * k).pop() ?? 30;
    for (let d = 0; d < 360; d += first) {
      const main = d % 30 === 0, a = (d * Math.PI) / 180 - turn, from = Math.max(main ? step * S * 0.5 : 0, main ? 26 * k : (90 * k) / ((first * Math.PI) / 180)); if (from >= outer) continue;
      ctx.strokeStyle = css(l.colour, l.spokes * (main ? 1 : 0.6)); ctx.beginPath(); ctx.moveTo(mx + from * Math.cos(a), my - from * Math.sin(a)); ctx.lineTo(mx + outer * Math.cos(a), my - outer * Math.sin(a)); ctx.stroke();
    }
  }

  private capital(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, design: MapDesign, x: number, y: number, k: number): void {
    const q = design.capital, r = q.r * k;
    if (q.form === 'star') { const eight = (s: number): void => { ctx.beginPath(); starOutline(8, s, 0.44, 0.7).forEach(([a, b], i) => (i ? ctx.lineTo(x + a, y + b) : ctx.moveTo(x + a, y + b))); ctx.closePath(); }; eight(r); ctx.strokeStyle = css(q.fill ?? WHITE, 0.9); ctx.lineWidth = 3.4 * k; ctx.stroke(); ctx.fillStyle = css(q.colour); ctx.fill(); ctx.fillStyle = css(q.fill ?? WHITE); ctx.beginPath(); ctx.arc(x, y, q.dot * k, 0, 2 * Math.PI); ctx.fill(); return; }
    const shape = (s: number): void => { ctx.beginPath(); if (q.form === 'ring') ctx.arc(x, y, s, 0, 2 * Math.PI); else if (q.form === 'diamond') { ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); } else ctx.rect(x - s, y - s, 2 * s, 2 * s); };
    if (q.form === 'diamond') for (const [colour, width] of [[css(design.sky, 0.7), 3.4], [css(q.colour, 0.9), 1.1]] as const) { ctx.strokeStyle = colour; ctx.lineWidth = width * k; ctx.lineCap = 'butt'; ctx.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + a * r * 1.35, y + b * r * 1.35); ctx.lineTo(x + a * r * 2.15, y + b * r * 2.15); } ctx.stroke(); ctx.lineCap = 'round'; }
    if (q.glow) { ctx.fillStyle = css(q.colour, q.glow * 0.35); shape(r * 2); ctx.fill(); ctx.fillStyle = css(design.sky, 0.5); shape(r); ctx.fill(); } else { ctx.fillStyle = css(design.paper ? [255, 255, 255] : [0, 0, 0], 0.45); shape(r + 1.6 * k); ctx.fill(); }
    if (q.fill) { ctx.fillStyle = css(q.fill); shape(r); ctx.fill(); } ctx.strokeStyle = css(q.colour); ctx.lineWidth = q.line * k; ctx.lineJoin = 'miter'; shape(r); ctx.stroke(); ctx.lineJoin = 'round';
    ctx.fillStyle = css(q.colour); ctx.beginPath(); ctx.arc(x, y, q.dot * k, 0, 2 * Math.PI); ctx.fill();
  }
  private place(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, design: MapDesign, s: Star, x: number, y: number, k: number): void {
    const r = design.places.r * k; if (design.paper) { ctx.fillStyle = css([255, 255, 255], 0.75); ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, 2 * Math.PI); ctx.fill(); }
    placeMark(ctx as CanvasRenderingContext2D, s.kind ?? '', s.name, x, y, r, css(design.places.colour ?? [255, 255, 255], design.paper ? 1 : 0.9), 0.85 * k, 1, false, design.paper);
  }
}
