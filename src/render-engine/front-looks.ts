// What land on its way wears (D9027): the land a front has reached takes its new owner's whole look at once (its flag or
// picture, stripes, gradient, texture, glow along its edge, how far it is seen through), and nothing of it jumps when a move
// begins or ends. Plain colours need none of this and never come here.
//   Where a picture lies (`placesOf`, `placeNow`): at rest by the land its owner holds (fill-clusters.ts). On the way it
// glides between those places, by how far each move is, however many are under way and in whatever order they come and go:
// the middle of the places of every "these are done, those are not", each weighed by how far it is true.
//   Where the land ends (`LandNow`): what follows a country's edge (a shadow, a glow, a line, a raised edge) goes by the
// land as it stands in this picture: the land held, with what the fronts have reached and without what they have taken.
import { joinBoxes, type FillRule, type GeoBox } from './fill-clusters.ts';
import type { FaceState } from '../temporal-engine/engine.ts';
import type { Effect, ExtrudeEffect, StrokeEffect } from './country-look.ts';
import { underOf } from './front-layers.ts';
import { growSteps, reachOf } from './thing-effects.ts';

// ---------------------------------------------------------------- where pictures lie

/** Parcels of one fate: who holds them before any move under way, and who from each move on, the lowest first. */
export interface Fate { faces: number[]; before: string | null; then: ReadonlyArray<{ move: string; to: string | null }> }
/** Land that shares a picture: its parcels, the box around them, and the box the picture is placed by. */
export interface Cluster { faces: number[]; box: GeoBox; core: GeoBox }
/**
 * One picture of an owner whose land is on the move: the parcels that wear it, and where it lies when some of the moves are
 * done: `at` and `cover` by those done (a bit for each of `moves`; a place in `moves` holds those that count as one). Null:
 * then the owner has no such land. `land`: the box around all of its parcels.
 */
export interface Place { faces: number[]; moves: Array<Array<{ move: string; weight: number }>>; at: Array<GeoBox | null>; cover: Array<GeoBox | null>; land: GeoBox }

/** The fates of parcels. `moveAt`: the top move under way on a parcel; `counts`: whether a move is one whose land glides. */
export function fatesOf(faces: Iterable<number>, states: ReadonlyMap<number, FaceState>, moveAt: (face: number) => string | undefined, counts: (move: string) => boolean): Fate[] {
  const out = new Map<string, Fate>();
  for (const face of faces) {
    const st = states.get(face), top = moveAt(face);
    if (!st) continue;
    let before = st.value, then: Array<{ move: string; to: string | null }> = [];
    if (top !== undefined && st.transition) {
      const under = underOf(st) ?? [];
      before = under.length ? under[under.length - 1].from : st.transition.from;
      then = [...under].reverse().map((u) => ({ move: u.move, to: u.a.value })).concat({ move: top, to: st.value }).filter((x) => counts(x.move));
      if (then.every((x) => x.to === before)) then = [];
    }
    const key = `${before ?? ''}${then.map((x) => `|${x.move}>${x.to ?? ''}`).join('')}`;
    const hit = out.get(key);
    if (hit) hit.faces.push(face); else out.set(key, { faces: [face], before, then });
  }
  return [...out.values()];
}

/** Whether an owner holds parcels of a fate when the moves `done` are done and the others are not. */
function holds(f: Fate, owner: string, done: (move: string) => boolean): boolean {
  let v = f.before;
  for (const x of f.then) if (done(x.move)) v = x.to;
  return v === owner;
}

/** So many moves are followed each by itself; beyond them the least of them count as one. */
const MOST = 5;
/** Which moves go in step, from their first moment to their last: they have the same word, and count as one (a country taken whole on one day, with its islands: its flag lies still). */
type Step = (move: string) => string;

const sameBox = (a: GeoBox, b: GeoBox) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
/** `b` moved by whole turns to lie nearest `a`. */
const turned = (b: GeoBox, a: GeoBox): GeoBox => { const k = 360 * Math.round((a[0] + a[2] - b[0] - b[2]) / 720); return k ? [b[0] + k, b[1], b[2] + k, b[3]] : b; };
const sorted = (l: number[]): number[] => l.sort((a, b) => a - b);

type Clusters = (faces: number[]) => Cluster[];

/** What an owner holds of some of its land for each "these moves are done, those are not" that counts, and how it shares pictures then. */
interface Ends { moves: Place['moves']; land: number[][]; found: Cluster[][] }

function endsOf(owner: string, parts: readonly Fate[], of: Clusters, area: (face: number) => number, step: Step): Ends {
  const held = (done: ReadonlySet<string>): number[] => sorted(parts.filter((f) => holds(f, owner, (m) => done.has(step(m)))).flatMap((f) => f.faces));
  // (The steps, with the moves of each and how much land they change.)
  const steps = new Map<string, Map<string, number>>();
  for (const f of parts) for (const x of f.then) { const k = step(x.move), m = steps.get(k) ?? new Map<string, number>(); steps.set(k, m); m.set(x.move, (m.get(x.move) ?? 0) + f.faces.reduce((n, q) => n + area(q), 0)); }
  const movesOf = (k: string) => [...steps.get(k)!].map(([move, weight]) => ({ move, weight }));
  let all = [...steps.keys()], still: string[] = [];
  if (all.length > MOST) {
    // Those that by themselves change least where a picture lies count as one, or, changing nothing, not at all.
    const none = of(held(new Set())), every = of(held(new Set(all)));
    const far = (a: Cluster[], b: Cluster[]) => (a.length !== b.length ? 1e6 : a.reduce((n, c, i) => (sameBox(c.box, b[i].box) && sameBox(c.core, b[i].core) ? n : n + c.core.reduce((q, x, k) => q + Math.abs(x - b[i].core[k]), 1e-6)), 0));
    const by = new Map(all.map((m) => [m, Math.max(far(none, of(held(new Set([m])))), far(every, of(held(new Set(all.filter((x) => x !== m))))))]));
    still = all.filter((m) => !by.get(m) && parts.some((f) => f.then.some((x) => step(x.move) === m && x.to === owner)));
    all = all.filter((m) => by.get(m)).sort((a, b) => by.get(b)! - by.get(a)!);
  }
  const as = all.slice(0, all.length > MOST ? MOST - 1 : MOST).map((k) => [k]);
  if (all.length > MOST) as.push(all.slice(MOST - 1));
  const land = Array.from({ length: 1 << as.length }, (_, s) => held(new Set([...still, ...as.flatMap((l, i) => (s & (1 << i) ? l : []))])));
  return { moves: as.map((l) => l.flatMap(movesOf)), land, found: land.map(of) };
}

const mine = (owner: string, fates: readonly Fate[]): Fate[] => fates.filter((f) => f.before === owner || f.then.some((x) => x.to === owner));
/** `clusters`, each asked once. */
const once = (clusters: Clusters): Clusters => { const kept = new Map<string, Cluster[]>(); return (faces) => { const key = faces.join(); let c = kept.get(key); if (!c) kept.set(key, (c = faces.length ? clusters(faces) : [])); return c; }; };

/**
 * An owner's pictures while land of its is on the move. `clusters`: how parcels it holds share pictures (at rest);
 * `area`: a parcel's area. The faces of a place are all that wear it at some time: held now, under way to the owner or from it.
 */
export function placesOf(owner: string, fates: readonly Fate[], clusters: Clusters, area: (face: number) => number, step: Step = (m) => m): Place[] {
  const all = mine(owner, fates), of = once(clusters);
  const out: Place[] = [];
  // Land that shares no picture even when everything it ever holds is there is apart for good: each by itself.
  for (const whole of of(sorted(all.flatMap((f) => f.faces)))) {
    const inside = new Set(whole.faces);
    const parts = all.map((f) => ({ ...f, faces: f.faces.filter((x) => inside.has(x)) })).filter((f) => f.faces.length);
    const { moves, land, found } = endsOf(owner, parts, of, area, step);
    const where = found.map((list) => { const w = new Map<number, number>(); list.forEach((c, i) => { for (const f of c.faces) w.set(f, i); }); return w; });
    const groups = new Map<string, Place>();
    for (const f of parts) for (const { faces, box: its } of of(f.faces)) {
      const line = found.map((_, s) => {
        const at = where[s].get(faces[0]);
        if (at !== undefined || !found[s].length) return at ?? -1;
        // Land it does not hold just then goes with the picture it would share if it did (its own is no more, or not yet: none).
        const share = new Map<number, number>();
        for (const x of of(sorted([...land[s], ...faces])).find((c) => c.faces.includes(faces[0]))!.faces) { const i = where[s].get(x); if (i !== undefined) share.set(i, (share.get(i) ?? 0) + area(x)); }
        return [...share].reduce((best, [i, a]) => (best < 0 || a > share.get(best)! ? i : best), -1);
      });
      const first = line.findIndex((c) => c >= 0), key = line.join();
      if (first < 0) continue;
      let g = groups.get(key);
      if (!g) {
        const near = found[first][line[first]].core, box = (which: 'core' | 'box') => line.map((c, s) => (c < 0 ? null : turned(found[s][c][which], near)));
        groups.set(key, (g = { faces: [], moves, at: box('core'), cover: box('box'), land: turned(its, near) }));
      }
      g.faces.push(...faces);
      g.land = joinBoxes(g.land, its);
    }
    for (const g of groups.values()) out.push(g);
  }
  return out;
}

/** Where the largest part of an owner's land lies while some of it is on the move (what a gradient runs across); null: it never has any. */
export function mainPlaceOf(owner: string, fates: readonly Fate[], clusters: Clusters, area: (face: number) => number, step: Step = (m) => m): Place | null {
  const parts = mine(owner, fates), { moves, found } = endsOf(owner, parts, once(clusters), area, step), first = found.find((l) => l.length)?.[0];
  if (!first) return null;
  const box = (which: 'core' | 'box') => found.map((l) => (l.length ? turned(l[0][which], first.core) : null));
  return { faces: parts.flatMap((f) => f.faces), moves, at: box('core'), cover: box('box'), land: first.box };
}

/** Where a picture lies now. `level`: how far a move is (0 to 1), as its front has come. */
export function placeNow(p: Place, level: (move: string) => number): { at: GeoBox; cover: GeoBox } {
  const far = p.moves.map((l) => { const w = l.reduce((n, x) => n + x.weight, 0); return w > 0 ? l.reduce((n, x) => n + x.weight * Math.min(1, Math.max(0, level(x.move))), 0) / w : 0; });
  const at: GeoBox = [0, 0, 0, 0], cover: GeoBox = [0, 0, 0, 0];
  let sum = 0, only = -1, most = -1;
  for (let s = 0; s < p.at.length; s++) {
    const a = p.at[s], c = p.cover[s];
    if (!a || !c) continue;
    let w = 1;
    for (let i = 0; i < far.length; i++) w *= s & (1 << i) ? far[i] : 1 - far[i];
    if (w > most) { most = w; only = s; }
    sum += w;
    for (let k = 0; k < 4; k++) { at[k] += w * a[k]; cover[k] += w * c[k]; }
  }
  // (Taken whole at this very moment: where it lay to the last.)
  if (sum < 1e-9) return { at: p.at[only]!, cover: p.cover[only]! };
  for (let k = 0; k < 4; k++) { at[k] /= sum; cover[k] /= sum; }
  return { at, cover };
}

// ---------------------------------------------------------------- the land as it stands

type Ctx = CanvasRenderingContext2D;
type Box2 = [number, number, number, number];
/** A move under way as it is drawn (map-renderer.ts): the land its front has reached, on screen, or how far it has faded in. */
export interface Reached { advance: boolean; progress: number; disc: Path2D | null; discRule: CanvasFillRule }
/** Paints parcels as one shape; and paints them in black on a canvas of their own, no larger than what is seen of them (null: nothing is). */
export interface LandTools { fill(c: Ctx, faces: number[]): void; apart(c: Ctx, faces: number[]): Outline | null; like(o: Outline): Ctx; done(c: Ctx): void }

/**
 * An owner's land on the move: what it holds whatever comes, and the parts whose fate is open: whether it has them before
 * their moves, and those moves, the lower first, that give them to it or take them away.
 */
export interface LandNow { rest: number[]; parts: Array<{ faces: number[]; has: boolean; moves: Array<{ move: string; gives: boolean }> }> }

export function landOf(owner: string, fates: readonly Fate[]): LandNow {
  const rest: number[] = [], parts = new Map<string, LandNow['parts'][number]>();
  for (const f of fates) {
    const has = f.before === owner, moves: LandNow['parts'][number]['moves'] = [];
    // (Those that change nothing for it are left out: land it has not is taken by another, land it has all of is given to it.)
    for (const x of f.then) { const gives = x.to === owner; if (moves.length || gives !== has) moves.push({ move: x.move, gives }); }
    if (!moves.length) { if (has) rest.push(...f.faces); continue; }
    const key = `${has}${moves.map((x) => `|${x.gives}${x.move}`).join('')}`, hit = parts.get(key);
    if (hit) hit.faces.push(...f.faces); else parts.set(key, { faces: [...f.faces], has, moves });
  }
  for (const p of parts.values()) sorted(p.faces);
  return { rest: sorted(rest), parts: [...parts.values()] };
}

const EVERYWHERE = [-1e6, -1e6, 2e6, 2e6] as const;

/**
 * Paints an owner's land as it stands in this picture, in black. Each part on the move is painted apart, cut by its fronts,
 * and laid on so that half-covered points add up: no seam where parts meet, and nothing left along the edge of what is gone
 * (taken off again within its own shape, the faint points of its edge would stay: a line round land long lost).
 */
export function paintLand(c: Ctx, land: LandNow, move: (id: string) => Reached | undefined, t: LandTools): void {
  c.save();
  c.fillStyle = '#000';
  if (land.rest.length) t.fill(c, land.rest);
  c.globalCompositeOperation = 'lighter';
  /** What a move has reached, or as much of everything as it has faded in, laid on with `how`. */
  const lay = (q: Ctx, g: Reached, how: GlobalCompositeOperation) => {
    q.save();
    q.globalCompositeOperation = how; q.fillStyle = '#000';
    if (!g.advance) { q.globalAlpha = Math.min(1, Math.max(0, g.progress)); q.fillRect(...EVERYWHERE); }
    else q.fill(g.disc ?? new Path2D(), g.discRule);
    q.restore();
  };
  for (const p of land.parts) {
    const moves = p.moves.flatMap((x) => { const g = move(x.move); return g ? [{ gives: x.gives, g }] : []; });
    // (Nothing given to it yet.)
    if (!p.has && !moves.some((x) => x.gives && (x.g.advance ? x.g.disc : x.g.progress > 0))) continue;
    const o = t.apart(c, p.faces);
    if (!o) continue;
    if (moves.every((x, i) => !x.gives || (!i && !p.has))) for (const x of moves) lay(o.c, x.g, x.gives ? 'destination-in' : 'destination-out');
    else {
      // Won back, or given twice: what it has of everywhere first, then of these parcels.
      const on = t.like(o);
      if (p.has) { on.fillStyle = '#000'; on.fillRect(...EVERYWHERE); }
      for (const x of moves) lay(on, x.g, x.gives ? 'source-over' : 'destination-out');
      o.c.globalCompositeOperation = 'destination-in'; pixels(o.c, on, 0, 0, o.at[2], o.at[3]);
      t.done(on);
    }
    pixels(c, o.c, ...o.at);
    t.done(o.c);
  }
  c.restore();
}

// ---------------------------------------------------------------- a layer's land on the move, through a stretch of time

/** What the renderer lends: how parcels share pictures by a rule, and a parcel's area. */
export interface Host { clusters(faces: number[], rule: FillRule): Cluster[]; area(face: number): number }

/** Everything of a layer's land on the move that stays the same from picture to picture: worked out when first asked for. */
export class Stretch {
  /** Who gains or loses land. */
  readonly owners = new Set<string>();
  private places = new Map<string, Place[]>();
  private mains = new Map<string, Place | null>();
  private lands = new Map<string, LandNow>();
  private all = new Map<string, number[]>();

  private fates: readonly Fate[];
  private host: Host;
  private step: Step;

  constructor(fates: readonly Fate[], host: Host, step: Step = (m) => m) {
    this.fates = fates; this.host = host; this.step = step;
    for (const f of fates) if (f.then.length) for (const who of [f.before, ...f.then.map((x) => x.to)]) if (who) this.owners.add(who);
  }

  placesOf(owner: string, rule: FillRule): Place[] {
    const key = `${owner}|${rule.pieces ?? 'auto'}|${rule.pieces === 'near' ? rule.gapKm ?? 500 : ''}`;
    let p = this.places.get(key);
    if (!p) this.places.set(key, (p = placesOf(owner, this.fates, (faces) => this.host.clusters(faces, rule), (f) => this.host.area(f), this.step).sort((a, b) => this.size(b.faces) - this.size(a.faces))));
    return p;
  }

  mainOf(owner: string): Place | null {
    let m = this.mains.get(owner);
    if (m === undefined) this.mains.set(owner, (m = mainPlaceOf(owner, this.fates, (faces) => this.host.clusters(faces, {}), (f) => this.host.area(f), this.step)));
    return m;
  }

  /** Every parcel of its it holds, takes or loses, beneath other moves too. */
  facesOf(owner: string): number[] {
    let l = this.all.get(owner);
    if (!l) this.all.set(owner, (l = sorted(mine(owner, this.fates).flatMap((f) => f.faces))));
    return l;
  }

  landOf(owner: string): LandNow {
    let l = this.lands.get(owner);
    if (!l) this.lands.set(owner, (l = landOf(owner, this.fates)));
    return l;
  }

  private size(faces: number[]): number { let n = 0; for (const f of faces) n += this.host.area(f); return n; }
}

/** `moves`: those whose land glides, with the parcels they change; those of one `step` go in step from first to last. `held`: who holds what before any of them. */
export function stretchOf(moves: ReadonlyArray<{ id: string; faces: readonly number[]; step: string }>, states: ReadonlyMap<number, FaceState>, moveAt: (face: number) => string | undefined, held: ReadonlyMap<string, { faces: readonly number[] }>, host: Host): Stretch {
  const ids = new Set(moves.map((m) => m.id)), faces = new Set(moves.flatMap((m) => [...m.faces])), moving = fatesOf(faces, states, moveAt, (m) => ids.has(m));
  // (With the land at rest of everyone who gains or loses.)
  for (const f of moving) if (f.then.length) for (const who of [f.before, ...f.then.map((x) => x.to)]) for (const q of (who && held.get(who)?.faces) || []) faces.add(q);
  const step = new Map(moves.map((m) => [m.id, m.step]));
  return new Stretch(fatesOf(faces, states, moveAt, (m) => ids.has(m)), host, (m) => step.get(m) ?? m);
}

/** What an effect needs of the land round what has changed, in pixels of a 1920-wide frame: how far from an edge it is seen. */
export function edgeReach(e: Effect): number {
  if (!e.on) return 0;
  if (e.kind === 'inner-shadow') return e.distance + 1.5 * e.blur + 2;
  if (e.kind === 'inner-glow') return 1.5 * e.blur + 2;
  if (e.kind === 'bevel') return e.depth + 1.5 * e.size + 2;
  return reachOf(e);
}
/** The effects that go by where a country's land ends. */
export const EDGES: ReadonlySet<Effect['kind']> = new Set(['shadow', 'outer-glow', 'inner-shadow', 'inner-glow', 'bevel', 'stroke', 'extrude']);
/** Those laid across the whole of its land, by its box: all of it is drawn anew as the box glides. */
export const ACROSS: ReadonlySet<Effect['kind']> = new Set(['gradient', 'shine']);
/** What a change in its land changes of a country's look: whether its edges are seen, how far from the change it is another (in the same pixels), and whether all over. `slab`: how high a raised one stands. */
export function changesRound(effects: readonly Effect[], slab: (e: ExtrudeEffect) => number): { edges: boolean; reach: number; across: boolean } {
  const on = effects.filter((e) => e.on), edges = on.filter((e) => EDGES.has(e.kind));
  return { edges: edges.length > 0, reach: edges.reduce((n, e) => Math.max(n, e.kind === 'extrude' ? slab(e) : edgeReach(e)), 0), across: on.some((e) => ACROSS.has(e.kind)) };
}

// ---------------------------------------------------------------- the land's outline as it stands

/** An owner's land as it stands, in black, on a canvas of its own: `at`, where the canvas lies on the one drawn on. */
export interface Outline { c: Ctx; at: Box2 }

/** Canvases kept from picture to picture, each at least as large as asked for. */
export class Outlines {
  private pool: Array<{ canvas: OffscreenCanvas; c: Ctx; near: boolean; free: boolean }> = [];
  private of = new Map<string, Outline>();

  /** A new picture of a layer: what was painted is gone. */
  clear(): void { this.of.clear(); for (const p of this.pool) p.free = true; if (this.pool.length > 8) this.pool.length = 8; }

  /** An empty canvas for a box of the one drawn on, in its place on the map (and in the same memory: copies between them stay cheap); nothing is drawn past the box. */
  canvas(on: Ctx, at: Box2): Ctx {
    const [x, y, w, h] = at, near = !!on.getContextAttributes?.().willReadFrequently, fits = this.pool.filter((q) => q.free && q.near === near && q.canvas.width >= w && q.canvas.height >= h);
    let p = fits.sort((a, b) => a.canvas.width * a.canvas.height - b.canvas.width * b.canvas.height)[0];
    if (!p) { const canvas = new OffscreenCanvas(Math.max(1, w), Math.max(1, h)); this.pool.push((p = { canvas, c: canvas.getContext('2d', { willReadFrequently: near }) as unknown as Ctx, near, free: true })); }
    p.free = false;
    const c = p.c, m = on.getTransform();
    c.reset();
    c.beginPath(); c.rect(0, 0, w, h); c.clip();
    c.setTransform(m.a, m.b, m.c, m.d, m.e - x, m.f - y);
    return c;
  }
  /** A canvas of this picture given back. */
  done(c: Ctx): void { const p = this.pool.find((q) => q.c === c); if (p) p.free = true; }

  /** The outline named, painted when first asked for. */
  get(key: string, on: Ctx, at: Box2, paint: (c: Ctx) => void): Outline {
    const m = on.getTransform(), k = `${key}|${m.a},${m.b},${m.c},${m.d},${m.e},${m.f}`;
    let o = this.of.get(k);
    if (!o) { const c = this.canvas(on, at); paint(c); this.of.set(k, (o = { c, at })); }
    return o;
  }

  /** Lays an outline on `c` in its fill colour, grown by `grow` of its pixels. */
  fill(c: Ctx, o: Outline, grow = 0): void {
    const [x, y, w, h] = o.at;
    if (w <= 0 || h <= 0) return;
    const plain = c.globalCompositeOperation === 'destination-out' || c.fillStyle === '#000000', from = plain ? o.c : this.canvas(o.c, [0, 0, w, h]);
    if (!plain) { pixels(from, o.c, 0, 0, w, h); from.setTransform(1, 0, 0, 1, 0, 0); from.globalCompositeOperation = 'source-in'; from.fillStyle = c.fillStyle; from.fillRect(0, 0, w, h); }
    for (const [dx, dy] of growSteps(grow, false)) pixels(c, from, x + dx, y + dy, w, h);
    if (!plain) this.done(from);
  }

  /** The line round a country (inside its edge, on it, outside it), along the outline; `width`: pixels of the canvas. */
  line(c: Ctx, o: Outline, e: StrokeEffect, width: number): void {
    const [, , w, h] = o.at;
    if (w <= 0 || h <= 0 || width <= 0) return;
    const out = e.position === 'outside' ? width : e.position === 'inside' ? 0 : width / 2, within = width - out, all: Box2 = [0, 0, w, h];
    const on = this.canvas(o.c, all);
    on.setTransform(1, 0, 0, 1, 0, 0);
    if (within > 0) {
      // What lies within so far of land that is not its own, less that land.
      const rest = this.canvas(on, all);
      rest.fillRect(0, 0, w, h); rest.globalCompositeOperation = 'destination-out'; pixels(rest, o.c, 0, 0, w, h);
      for (const [dx, dy] of growSteps(within, true)) pixels(on, rest, dx, dy, w, h);
      on.globalCompositeOperation = 'destination-in'; pixels(on, o.c, 0, 0, w, h);
      this.done(rest);
    }
    if (out > 0) {
      const far = this.canvas(on, all);
      for (const [dx, dy] of growSteps(out, true)) pixels(far, o.c, dx, dy, w, h);
      far.globalCompositeOperation = 'destination-out'; pixels(far, o.c, 0, 0, w, h);
      on.globalCompositeOperation = 'lighter'; pixels(on, far, 0, 0, w, h);
      this.done(far);
    }
    on.globalCompositeOperation = 'source-in'; on.fillStyle = e.color; on.fillRect(0, 0, w, h);
    c.save(); c.globalAlpha = e.opacity; pixels(c, on, o.at[0], o.at[1], w, h); c.restore();
    this.done(on);
  }
}

/** One canvas's first `w` by `h` pixels on another, at x, y of its pixels. */
export function pixels(c: Ctx, from: Ctx, x: number, y: number, w: number, h: number): void {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(from.canvas as CanvasImageSource, 0, 0, w, h, x, y, w, h);
  c.restore();
}

// ---------------------------------------------------------------- laying a look on the land taken

/**
 * What lies on `c` within its clip gives way to what `lay` paints (its first coat laid on 'lighter'): the old gone by as much
 * as the new comes, at the edge's half-covered points too, so neither shows through the other nor is a seam left between them.
 */
export function inPlaceOf(c: Ctx, lay: (c: Ctx) => void): void {
  c.save();
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  c.fillRect(...EVERYWHERE);
  c.globalCompositeOperation = 'lighter';
  lay(c);
  c.restore();
}

/**
 * A picture carried on past its edges, mirrored, as far as `land` reaches: a gliding picture may not yet cover all the land
 * its front has reached. `r`: where the picture itself lies (x, y, width, height); `draw` draws it there. At most two copies
 * each way. Each keeps to its own points of the canvas and is drawn a little larger than they are: laid edge to edge, their
 * softened edges let what lies beneath through, a dark line across the flag.
 */
export function carriedOn(c: Ctx, src: CanvasImageSource, r: Box2, land: Box2, draw: () => void): void {
  const [x, y, w, h] = r;
  const from = (a: number, o: number, s: number) => Math.min(0, Math.max(-2, Math.floor((a - o) / s + 1e-6))), to = (b: number, o: number, s: number) => Math.max(0, Math.min(2, Math.ceil((b - o) / s - 1e-6) - 1));
  if (!(w > 0.5 && h > 0.5)) return draw();
  const i0 = from(land[0], x, w), i1 = to(land[0] + land[2], x, w), j0 = from(land[1], y, h), j1 = to(land[1] + land[3], y, h);
  if (!i0 && !i1 && !j0 && !j1) return draw();
  const t = c.getTransform(), k = Math.hypot(t.a, t.b), level = !t.b && !t.c, FAR = 1e5;
  /** Where copy `i` begins: a point inside the picture itself, on a whole point of the canvas (a map that is turned has none). */
  const edge = (i: number, o: number, s: number, e: number) => { const at = o + s * i + (i <= 0 ? 1 : -1) / k; return level ? (Math.round(at * k + e) - e) / k : at; };
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const l = i === i0 ? -FAR : edge(i, x, w, t.e), u = j === j0 ? -FAR : edge(j, y, h, t.f), more = 2 / k;
    c.save();
    c.beginPath();
    c.rect(l, u, (i === i1 ? FAR : edge(i + 1, x, w, t.e)) - l, (j === j1 ? FAR : edge(j + 1, y, h, t.f)) - u);
    c.clip();
    if (!i && !j) draw();
    else {
      c.translate(x + w * (i + 0.5), y + h * (j + 0.5));
      c.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1);
      c.drawImage(src, -w / 2 - more, -h / 2 - more, w + 2 * more, h + 2 * more);
    }
    c.restore();
  }
}
