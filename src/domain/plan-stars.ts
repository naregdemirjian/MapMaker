// The plan's own star map (D662, D672): powers cut in two, drawn, joined and taken for a note, beside the project's.
//
// On a star map a border is not drawn: it is worked out from the stars each power holds (star-borders/). So what a note
// keeps is who holds which stars, where that differs from the project (PlanLand.stars; a power taken whole as on any map),
// and its borders are worked out by the project's own rules, on a look at the project through other rows. Nothing is copied
// and nothing of the project is changed; what is mended there later shows in every plan of it.
import { instant, type Instant } from '../core-time/index.ts';
import { rasterInside, type Grid, type Ring } from '../star-borders/grid.ts';
import { sideOfLine } from '../star-borders/plan.ts';
import { borderScene, sameBorders, type BorderScene } from '../star-borders/scene.ts';
import { borderSettings, gapBetween, styleWithBorders, type BorderSettings, type PowerShape } from '../star-borders/settings.ts';
import { Engine, hashText, type ClaimState, type FaceState, type StarClaim } from '../temporal-engine/engine.ts';
import { planeToLonLat, starMapSettings } from '../world-model/star-map.ts';
import { sameStars, starScene, type Star } from '../world-model/stars.ts';
import type { World } from '../world-model/world.ts';
import { colourBeside, named, type PlanBorder, stayer } from './plan-map.ts';
import { planId, type PlanLand, type PlanMap } from './plan.ts';

type Pt = [number, number];
/** What is done to a note's powers: what it keeps of them then, and the new ones among them. */
export interface Done { lands: PlanLand[]; made: string[] }

const stateOf = (w: World, e: Engine): string => `${w.revision}|${e.revision}`;
/** What a power sets itself of how it holds space (its reach, how round it is and so on). */
export function ownShape(b: BorderSettings, id: string): Partial<PowerShape> {
  const p = b.powers[id] ?? {};
  return Object.fromEntries((['reach', 'roundness', 'bridging', 'strength', 'tidy'] as const).filter((k) => p[k] !== undefined).map((k) => [k, p[k]]));
}

/** Whose space a place is in, to about a step of the grid the borders are worked out on: quicker than asking the outlines. */
const rough = new WeakMap<object, (x: number, y: number) => string | null>();
function holderNear(s: BorderScene | null): (x: number, y: number) => string | null {
  if (!s) return () => null;
  let at = rough.get(s.result);
  if (at) return at;
  const { h } = s.result, parts = s.powers.filter((p) => !p.hidden).map((p) => { const g = gridOver(p.territory.bbox, h); return { id: p.id, g, is: rasterInside(g, p.territory.rings) }; });
  at = (x, y) => { for (const { id, g, is } of parts) { const k = cellOf(g, x, y); if (k >= 0 && is[k]) return id; } return null; };
  rough.set(s.result, at);
  return at;
}
const gridOver = ([x0, y0, x1, y1]: readonly number[], h: number): Grid => { const i = Math.floor(x0 / h) - 2, j = Math.floor(y0 / h) - 2; return { x0: i * h, y0: j * h, h, nx: Math.ceil(x1 / h) - i + 3, ny: Math.ceil(y1 / h) - j + 3 }; };
const cellOf = (g: Grid, x: number, y: number): number => { const i = Math.round((x - g.x0) / g.h), j = Math.round((y - g.y0) / g.h); return i >= 0 && j >= 0 && i < g.nx && j < g.ny ? j * g.nx + i : -1; };

/** The star map as a note has it: the world and the engine to draw it with, and who holds what. */
export class StarPlan {
  readonly map: PlanMap;
  /** The project, and its engine, it is seen through. */
  readonly project: World;
  readonly below: Engine;
  readonly world: World;
  readonly engine: Engine;
  private readonly t: Instant;
  private readonly was: ClaimState;
  /** The state of the project it was made of. */
  private readonly from: string;
  private readonly taken = new Map<string, string>();
  /** Who holds each star here. */
  private readonly of = new Map<string, string>();
  private lines: PlanBorder[] | null = null;

  constructor(project: World, map: PlanMap, below: Engine) {
    this.map = map; this.project = project; this.below = below;
    this.t = instant(map.day, map.ms);
    this.was = below.claimState(map.layer, this.t);
    this.from = stateOf(project, below);
    for (const l of map.lands) for (const id of l.takes ?? []) this.taken.set(id, l.id);
    const { world, names } = named(project, map.lands), scene = starScene(project, map.space), layer = project.get('layer', map.layer)!, b = borderSettings(layer);
    // (A power cut out of another holds space as that one does.)
    const shapes = map.lands.flatMap((l): Array<[string, Partial<PowerShape>]> => { const own = l.like && !b.powers[l.id] ? ownShape(b, l.like) : {}; return Object.keys(own).length ? [[l.id, own]] : []; });
    this.world = !shapes.length ? world : world.withRows('layer', project.rows('layer').map((r) => (r.id === layer.id ? { ...r, style: styleWithBorders(layer, { ...b, powers: { ...b.powers, ...Object.fromEntries(shapes) } }) } : r)), Engine.newStamp());
    for (const [star] of this.was.stars) { const o = this.before(star); if (o) this.of.set(star, o); }
    for (const l of map.lands) if (l.stars && world.get('entity', l.id)) for (const s of l.stars) if (scene.byId.has(s)) this.of.set(s, l.id);
    sameStars(project, this.world); sameBorders(project, this.world);
    let claims: ClaimState | null = null, areas: Map<number, FaceState> | null = null;
    this.engine = below.through({
      world: this.world, spaceId: map.space, layer: map.layer, nameAt: (id) => names.get(id), kept: Engine.kept(), delta: () => null,
      states: () => (areas ??= this.areas()), claims: () => (claims ??= this.claims()),
    });
  }
  /** Is this the plan of a map as it is now? */
  is(project: World, map: PlanMap, below: Engine): boolean {
    const m = this.map;
    return m.lands === map.lands && m.day === map.day && m.ms === map.ms && m.layer === map.layer && !m.coasts === !map.coasts && this.project === project && this.below === below && this.from === stateOf(project, below);
  }
  /** Who holds a star before those each power has beyond its own are given: as in the project, whole powers taken; no one on a map of stars only. */
  private before(star: string): string | null {
    const o = this.map.coasts ? null : this.was.stars.get(star)?.owner ?? null;
    return o && (this.taken.get(o) ?? o);
  }
  private claims(): ClaimState {
    const { coasts, lands } = this.map, stars = new Map<string, StarClaim>(), reach = new Map(this.was.reach);
    for (const [star, owner] of this.of) {
      // (As in the project: a star with a new owner is no longer occupied or disputed.)
      const c = coasts ? undefined : this.was.stars.get(star), same = c?.owner === owner;
      stars.set(star, { owner, occupier: same ? c!.occupier : null, rival: same ? c!.rival : null, sphere: c?.sphere ?? null });
    }
    if (!coasts) for (const [star, c] of this.was.stars) if (c.sphere && !stars.has(star)) stars.set(star, { owner: null, occupier: null, rival: null, sphere: c.sphere });
    for (const l of lands) { const r = l.like && !reach.has(l.id) ? reach.get(l.like) : undefined; if (r !== undefined) reach.set(l.id, r); }
    return { stars, reach, key: hashText(JSON.stringify([this.was.key, !!coasts, lands])) };
  }
  /** The areas drawn by hand: they stay with whoever has them, or took that power. (On a map of stars only there are none.) */
  private areas(): Map<number, FaceState> {
    if (this.map.coasts) return new Map();
    const states = this.below.partitionState(this.map.space, this.map.layer, this.t);
    return this.taken.size ? new Map([...states].map(([f, s]) => [f, { ...s, value: this.nowOf(s.value) }])) : states;
  }
  private nowOf(id: string | null): string | null { return id === null || this.map.coasts ? null : this.taken.get(id) ?? id; }
  /** What is another's here than in the project, by who has it now (null: no one), in the order of the note's powers: stars, and areas drawn by hand. */
  gains(): Array<{ to: string | null; stars: Array<{ id: string; from: string | null }>; faces: Array<{ id: number; from: string }> }> {
    const out = new Map<string | null, { to: string | null; stars: Array<{ id: string; from: string | null }>; faces: Array<{ id: number; from: string }> }>();
    const of = (to: string | null) => { let g = out.get(to); if (!g) out.set(to, (g = { to, stars: [], faces: [] })); return g; };
    for (const id of new Set([...this.of.keys(), ...this.was.stars.keys()])) { const from = this.was.stars.get(id)?.owner ?? null, to = this.of.get(id) ?? null; if (from !== to) of(to).stars.push({ id, from }); }
    for (const [id, s] of this.below.partitionState(this.map.space, this.map.layer, this.t)) { const to = this.nowOf(s.value); if (s.value !== to) of(to).faces.push({ id, from: s.value! }); }
    const order: Array<string | null> = [...this.map.lands.map((l) => l.id), null];
    return [...out.values()].sort((a, b) => order.indexOf(a.to) - order.indexOf(b.to));
  }

  /** The powers and their borders here (null: the map shows no borders). */
  scene(): BorderScene | null { return borderScene(this.world, this.engine, this.map.space, this.map.layer, this.t); }
  private inProject(): BorderScene | null { return this.map.coasts ? null : borderScene(this.project, this.below, this.map.space, this.map.layer, this.t); }
  /** Whose space a place is in (light-years; null: no one's, or a power's that is not shown). */
  ownerAt(x: number, y: number): string | null { const s = this.scene(), id = s?.result.ownerAt(x, y); return id && !s!.powerById.get(id)?.hidden ? id : null; }
  /** The powers seen here. */
  holders(): Set<string> { return new Set(this.scene()?.powers.filter((p) => !p.hidden).map((p) => p.id)); }
  starsOf(id: string): string[] { const out: string[] = []; for (const [s, o] of this.of) if (o === id) out.push(s); return out; }
  holderOf(star: string): string | null { return this.of.get(star) ?? null; }
  name(id: string): string { return this.engine.nameAt(id, this.t) ?? this.world.get('entity', id)?.name ?? ''; }
  /** Where a power's name goes (null: it has no space). */
  anchor(id: string): Pt | null { const a = this.scene()?.powerById.get(id)?.territory.anchor; return a ? planeToLonLat(a[0], a[1]) : null; }
  /** Do a star's borders count it (the map may take only the stars of its layer)? */
  private counts(): (s: Star) => boolean {
    const cfg = starMapSettings(this.project.get('map_space', this.map.space));
    return cfg?.slice ? (s) => Math.abs(s.height - cfg.slabHeight) <= cfg.slabReach + 1e-9 : () => true;
  }
  /** Which of some stars a closed line round them takes: those seen, and those that hold space there unseen (or an island of it would stay). */
  among(seen: ReadonlySet<string>, inside: (s: Star) => boolean): string[] {
    const counts = this.counts();
    return starScene(this.project, this.map.space).stars.filter((s) => (seen.has(s.id) || (this.of.has(s.id) && counts(s))) && inside(s)).map((s) => s.id);
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Its borders, as lines.

  /** The borders that are the plan's: where the project has none. */
  borders(): PlanBorder[] {
    if (this.lines) return this.lines;
    const s = this.scene(), now = holderNear(s), was = holderNear(this.inProject());
    this.lines = !s ? [] : s.powers.filter((p) => !p.hidden).flatMap((p) => linesOf(p.territory.rings, s.result.h, (inX, inY, outX, outY) => {
      if (was(inX, inY) !== was(outX, outY)) return false;
      // (The edge two neighbours share is one line. Against no one's space: not the small dent where a new border meets the old edge.)
      const next = now(outX, outY);
      return next === null ? was(outX + (outX - inX) * 0.9, outY + (outY - inY) * 0.9) === was(inX, inY) : next > p.id;
    }));
    return this.lines;
  }
  /** The border between two powers (null: against no one's space). */
  between(a: string, b: string | null): PlanBorder[] {
    const s = this.scene(), p = s?.powerById.get(a);
    if (!s || !p) return [];
    const now = holderNear(s), h = s.result.h, far = b === null ? 0 : gapBetween(s.settings, a, b);
    return linesOf(p.territory.rings, h, (inX, inY, outX, outY) => {
      const next = now(outX, outY);
      if (next !== null || !(far > 0) || b === null) return next === b;
      const k = 1 + far / Math.hypot(outX - inX, outY - inY);
      return now(inX + (outX - inX) * k, inY + (outY - inY) * k) === b;
    });
  }
  /** The outline of a power's space. */
  outline(id: string): PlanBorder[] { const s = this.scene(), p = s?.powerById.get(id); return p ? linesOf(p.territory.rings, s!.result.h, () => true) : []; }

  /** Where this map is another than the project's: the stars that changed hands, and those of powers with another name or colour. (On a map of stars only: of its powers.) */
  changedAt(): Pt[] {
    const { byId } = starScene(this.project, this.map.space), named_ = new Set(this.map.lands.filter((l) => l.name !== undefined || l.colour !== undefined).map((l) => l.id)), out: Pt[] = [];
    for (const [star, o] of this.of) if (named_.has(o) || o !== (this.map.coasts ? null : this.was.stars.get(star)?.owner ?? null)) { const s = byId.get(star); if (s) out.push(planeToLonLat(s.x, s.y)); }
    return out;
  }

  // -------------------------------------------------------------------------------------------------------------------
  // What is done to it: each gives the note's powers anew (null: nothing came of it).

  /** One power takes the stars of another, all of them. */
  take(taker: string, taken: string): PlanLand[] | null {
    if (taker === taken || !this.scene()?.powerById.has(taken)) return null;
    const own = new Map(this.of), whole = new Map(this.taken);
    for (const [s, o] of own) if (o === taken) own.set(s, taker);
    for (const [id, by] of whole) if (by === taken) whole.set(id, taker);
    if (!this.map.coasts && !this.map.lands.find((l) => l.id === taken)?.made) whole.set(taken, taker);
    whole.delete(taker);
    return this.written(own, whole, []);
  }
  /** The border between two powers gone: the one with more stars takes the other. Beside no one's space: that power is gone. */
  join(a: string, b: string | null): PlanLand[] | null {
    if (b === null) {
      const own = new Map(this.of);
      for (const s of this.starsOf(a)) { const o = this.before(s); if (o) own.set(s, o); else own.delete(s); }
      return this.written(own, this.taken, []);
    }
    const s = this.scene(), size = (id: string) => this.starsOf(id).length + Math.min(0.9, (s?.powerById.get(id)?.territory.area ?? 0) * 1e-9), stays = stayer(this.map.lands, a, b, size);
    return this.take(stays, stays === a ? b : a);
  }
  /** Some stars are a new power's, whoever holds them. */
  ring(stars: readonly string[]): Done | null {
    if (!stars.length) return null;
    const from = new Map<string, number>();
    for (const s of stars) { const o = this.of.get(s); if (o) from.set(o, (from.get(o) ?? 0) + 1); }
    return this.given([{ stars: [...stars], like: [...from].sort((x, y) => y[1] - x[1])[0]?.[0] }]);
  }
  /** A line (light-years) from edge to edge: the stars of each of `powers` it parts are in two, the fewer of them a new power's. */
  cut(line: readonly Pt[], powers: readonly string[]): Done | null {
    const parts = powers.flatMap((id) => { const stars = this.parted(line, id); return stars ? [{ stars, like: id }] : []; });
    return parts.length ? this.given(parts) : null;
  }
  /** Does a line part the stars of one of these powers? */
  parts(line: readonly Pt[], powers: readonly string[]): boolean { return powers.some((id) => !!this.parted(line, id)); }

  /**
   * The fewer stars of a power on one side of a line through its space (null: the line does not part them). What the line
   * leaves joined round one of its ends is not parted, and a piece of the space it does not touch stays as it is.
   */
  private parted(line: readonly Pt[], id: string): string[] | null {
    const s = this.scene(), p = s?.powerById.get(id);
    if (!s || !p || line.length < 2) return null;
    const { h } = s.result, g = gridOver(p.territory.bbox, h), is = rasterInside(g, p.territory.rings), wall: number[] = [], path = line as Pt[];
    // (0: outside; 1: its space; 2: the line on it.)
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], [bx, by] = line[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (h / 3)));
      for (let k = 0; k <= n; k++) { const c = cellOf(g, ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n); if (c >= 0 && is[c] === 1) { is[c] = 2; wall.push(c); } }
    }
    if (!wall.length) return null;
    const part = new Int32Array(is.length).fill(-1), sides: Array<{ l: number; r: number }> = [], next = [1, -1, g.nx, -g.nx];
    const flood = (from: number): number => {
      if (part[from] >= 0) return part[from];
      const n = sides.length, todo = [from];
      sides.push({ l: 0, r: 0 }); part[from] = n;
      for (let c = todo.pop(); c !== undefined; c = todo.pop()) for (const d of next) if (is[c + d] === 1 && part[c + d] < 0) { part[c + d] = n; todo.push(c + d); }
      return n;
    };
    for (const c of wall) for (const d of next) if (is[c + d] === 1) {
      const side = sideOfLine(path, g.x0 + ((c + d) % g.nx) * h, g.y0 + Math.floor((c + d) / g.nx) * h), n = sides[flood(c + d)];
      if (side > 0) n.l++; else n.r++;
    }
    const { byId } = starScene(this.project, this.map.space), counts = this.counts(), left: string[] = [], right: string[] = [];
    for (const star of this.starsOf(id)) {
      const at = byId.get(star)!, c = counts(at) ? cellOf(g, at.x, at.y) : -1;
      if (c < 0 || !is[c]) continue;
      const n = is[c] === 2 ? null : part[c] >= 0 ? sides[part[c]] : undefined;
      const side = n === undefined ? 0 : n === null ? sideOfLine(path, at.x, at.y) : n.l > 4 * n.r ? 1 : n.r > 4 * n.l ? -1 : 0;
      if (side) (side > 0 ? left : right).push(star);
    }
    return !left.length || !right.length ? null : left.length < right.length ? left : right;
  }

  /** Some stars given to new powers, one for each of `parts`, each in a colour of its own. */
  private given(parts: Array<{ stars: string[]; like?: string }>): Done {
    const own = new Map(this.of), lands = this.map.lands, { byId } = starScene(this.project, this.map.space);
    const made = parts.map(({ stars, like }): PlanLand => {
      const id = planId('c'), was = like && lands.find((l) => l.id === like);
      for (const s of stars) own.set(s, id);
      // (Cut out of one that is the plan's own: as the one that was cut from.)
      const as = was && was.made ? was.like : like;
      return { id, made: true, ...(as ? { like: as } : {}) };
    });
    const colours = new Map<string, string>(), colour = (id: string) => colours.get(id) ?? this.world.get('entity', id)?.color ?? '#808080', known = (id: string) => colours.has(id) || !made.some((m) => m.id === id);
    const all = [...new Set(own.values())], reach = 2.4 * (this.scene()?.settings.defaults.reach ?? 4);
    made.forEach((l, i) => {
      // Its neighbours: whoever holds a star about as far from its own as two stars reach.
      const mine = parts[i].stars.map((s) => byId.get(s)!), beside = new Set<string>();
      for (const [star, o] of own) { if (o === l.id || beside.has(o)) continue; const q = byId.get(star); if (q && mine.some((s) => Math.hypot(s.x - q.x, s.y - q.y) < reach)) beside.add(o); }
      l.colour = colourBeside([...beside].filter(known).map(colour), all.filter(known).map(colour)); colours.set(l.id, l.colour);
    });
    return { lands: this.written(own, this.taken, made), made: made.map((l) => l.id) };
  }

  /** What a note keeps for these holders: whole powers taken, and the stars each has beyond those. */
  private written(own: Map<string, string>, whole: Map<string, string>, made: PlanLand[]): PlanLand[] {
    const gains = new Map<string, string[]>(), holds = new Set(own.values()), takes = new Map<string, string[]>();
    for (const [star, o] of own) {
      const b = this.map.coasts ? null : this.was.stars.get(star)?.owner ?? null;
      if (o === (b && (whole.get(b) ?? b))) continue;
      const g = gains.get(o);
      if (g) g.push(star); else gains.set(o, [star]);
    }
    for (const [id, by] of whole) if (id !== by) { const l = takes.get(by); if (l) l.push(id); else takes.set(by, [id]); }
    const was = new Map([...this.map.lands, ...made].map((l) => [l.id, l]));
    for (const id of [...takes.keys(), ...gains.keys()]) if (!was.has(id)) was.set(id, { id });
    const out: PlanLand[] = [];
    for (const [id, l] of was) {
      if (l.made && !holds.has(id)) continue;
      const g = gains.get(id)?.sort(), t = takes.get(id);
      const next: PlanLand = { id, ...(l.made ? { made: true } : {}), ...(l.name !== undefined ? { name: l.name } : {}), ...(l.colour !== undefined ? { colour: l.colour } : {}), ...(t ? { takes: t } : {}), ...(g ? { stars: g } : {}), ...(l.like ? { like: l.like } : {}) };
      if (l.made || next.name !== undefined || next.colour !== undefined || next.takes || next.stars) out.push(next);
    }
    return out;
  }
}

/**
 * The stretches of some outlines that are chosen, as the map draws them: through the middle of each step of the grid, the
 * corners rounded; a hair-long gap in one is closed, a hair-long one is none. `chosen`: by a place just inside a step and
 * one just outside.
 */
function linesOf(rings: readonly Ring[], h: number, chosen: (inX: number, inY: number, outX: number, outY: number) => boolean): PlanBorder[] {
  const out: PlanBorder[] = [], off = 1.1 * h, put = (l: Pt[]) => { if (l.length > 1) out.push(l.map(([x, y]) => planeToLonLat(x, y))); };
  for (const r of rings) {
    const n = r.length / 2;
    if (n < 3) continue;
    const at = (i: number): Pt => { const k = 2 * (((i % n) + n) % n); return [r[k], r[k + 1]]; }, long = (i: number) => { const a = at(i), b = at(i + 1); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
    const mid = (i: number): Pt => { const a = at(i), b = at(i + 1); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    const is: boolean[] = [];
    for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), l = long(i); if (!l) { is.push(i > 0 && is[i - 1]); continue; } const m = mid(i), u = (-(b[1] - a[1]) / l) * off, v = ((b[0] - a[0]) / l) * off; is.push(chosen(m[0] + u, m[1] + v, m[0] - u, m[1] - v)); }
    // (Short stretches of the other kind: the grid's grain, not a border.)
    for (const [kind, least] of [[false, 2.5], [true, 3]] as const) {
      const start = is.findIndex((v, i) => v !== kind && is[(i + 1) % n] === kind);
      if (start < 0) continue;
      for (let k = 1; k <= n;) {
        if (is[(start + k) % n] !== kind) { k++; continue; }
        let j = k, length = 0;
        while (j <= n && is[(start + j) % n] === kind) length += long((start + j++) % n);
        if (length < least * h) for (let i = k; i < j; i++) is[(start + i) % n] = !kind;
        k = j;
      }
    }
    if (is.every(Boolean)) { const l: Pt[] = []; for (let i = 0; i <= n; i++) { l.push(mid(i)); if (i < n) l.push(corner(mid(i), at(i + 1), mid(i + 1))); } put(l); continue; }
    const start = is.findIndex((v, i) => !v && is[(i + 1) % n]);
    if (start < 0) continue;
    for (let k = 1; k <= n;) {
      if (!is[(start + k) % n]) { k++; continue; }
      const l: Pt[] = [at(start + k)];
      let j = k;
      for (; j <= n && is[(start + j) % n]; j++) { if (j > k) l.push(corner(mid(start + j - 1), at(start + j), mid(start + j))); l.push(mid(start + j)); }
      l.push(at(start + j));
      put(l);
      k = j;
    }
  }
  return out;
}
const corner = (a: Pt, c: Pt, b: Pt): Pt => [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4];
