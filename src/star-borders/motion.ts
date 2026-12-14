// How a change of border looks while it happens. A change is dated: on that date the stars change
// hands. For a while before it (the change's duration) the picture moves from the old borders to the
// new, arriving exactly on the date. Everything here is worked out from the date alone, in the map's
// own space, so the same date always gives the same picture: in the editor, in a shot and in an export.
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import { type Instant, compare, diffMs, fromStore, MS_PER_DAY } from '../core-time/index.ts';
import { starScene } from '../world-model/stars.ts';
import { borderScene, type BorderScene, type BorderSceneOptions, type ScenePower } from './scene.ts';
import { eventChangeLook, lookWith, easeChange, type ChangeStyle, type EventChangeLook } from './settings.ts';
import { planTimes } from './plan.ts';
import { contour, rasterInside, signedDistance, ringsArea, type Grid, type Ring } from './grid.ts';
import type { Territory, Win } from './generate.ts';

export interface MovingStar { id: string; x: number; y: number; from: string | null; to: string | null }

export interface Motion {
  /** Flow is drawn from `between`; the others from the pictures before and after. */
  style: Exclude<ChangeStyle, 'cut'>;
  /** How far along the change is shown (0 to 1, eased), and how far through its time it is. */
  p: number; raw: number;
  from: BorderScene; to: BorderScene;
  between: BorderScene | null;
  /** The stars that change hands, with their old and new owners. */
  stars: MovingStar[];
  /** Bloom: how far the new territory has swelled from those stars, in light-years. */
  radius: number;
  /** Front: the way the line sweeps (a unit vector on the map) and how far along that way it has got. */
  heading: [number, number]; along: number;
  key: string;
}

export interface BorderFrame {
  /** The borders as they stand at this moment (who holds what is read from here). */
  scene: BorderScene;
  /** The change under way at this moment, if any. */
  motion: Motion | null;
}

export interface BorderFrameOptions extends BorderSceneOptions {
  /** Draw the borders as they stand, without showing a change that is under way. */
  still?: boolean;
}

interface FlowPower { id: string; a: ScenePower | undefined; b: ScenePower | undefined; win: Win; g: Grid; fa: Float32Array; fb: Float32Array }
interface Flow { h: number; moving: FlowPower[]; all: Win }
interface Extent { radius: number; s0: number; s1: number }
interface Kept { flows: Map<string, Flow | null>; extents: Map<string, Extent>; frames: Map<string, BorderScene> }
const kept = new WeakMap<World, Kept>();

function remember<T>(m: Map<string, T>, key: string, max: number, make: () => T): T {
  if (m.has(key)) return m.get(key)!;
  const v = make();
  if (m.size >= max) m.delete(m.keys().next().value!);
  m.set(key, v);
  return v;
}

/** The change before and the change after a moment, with a plan's changes counted in. */
function around(engine: Engine, layerId: string, t: Instant, opts: BorderSceneOptions): { prev: Instant | null; next: { t: Instant; eventId: string | null } | null } {
  const pv = opts.plan && opts.plan.plan.recipe.layerId === layerId ? opts.plan : null;
  if (!pv) return { prev: engine.claimChangeAtOrBefore(layerId, t)?.t ?? null, next: engine.claimChangeAfter(layerId, t) };
  let prev: Instant | null = null, next: { t: Instant; eventId: string | null } | null = null;
  const offer = (c: { t: Instant; eventId: string | null }): void => {
    if (compare(c.t, t) <= 0) { if (!prev || compare(c.t, prev) > 0) prev = c.t; } else if (!next || compare(c.t, next.t) < 0) next = c;
  };
  for (const c of engine.claimChanges(layerId)) if (c.eventId !== pv.replaces) offer(c);
  for (const pt of planTimes(pv.plan)) offer({ t: pt, eventId: null });
  return { prev, next };
}

/**
 * The borders of a star map's layer at time t, and the change under way then, if one is. Null when
 * the layer has no generated borders.
 */
export function borderFrame(world: World, engine: Engine, spaceId: string, layerId: string, t: Instant, opts: BorderFrameOptions = {}): BorderFrame | null {
  const scene = borderScene(world, engine, spaceId, layerId, t, opts);
  if (!scene) return null;
  const rest: BorderFrame = { scene, motion: null };
  if (opts.still || opts.settings) return rest;
  const { prev, next } = around(engine, layerId, t, opts);
  if (!next) return rest;
  const own: EventChangeLook = next.eventId ? eventChangeLook(world.get('event', next.eventId)) : opts.plan?.plan.look ?? {};
  const look = lookWith(scene.settings.change, own);
  if (look.style === 'cut' || !(look.days > 0)) return rest;
  // The change shows over the days before its date, but never from before the change that precedes it.
  let span = look.days * MS_PER_DAY;
  if (prev) span = Math.min(span, diffMs(prev, next.t));
  // A change inside an event that takes time (a war, a wave) does not begin to show before that event starts.
  const ev = next.eventId ? world.get('event', next.eventId) : null;
  const opens = ev ? (ev.end_day !== null ? fromStore(ev.start_day, ev.start_ms) : null) : opts.plan?.plan.end ? opts.plan.plan.start : null;
  if (opens && compare(next.t, opens) > 0) span = Math.min(span, diffMs(opens, next.t));
  const left = diffMs(t, next.t);
  if (!(span > 0) || left >= span) return rest;
  const raw = 1 - left / span, p = easeChange(look.ease, raw);
  if (!(p > 0)) return rest;
  const to = borderScene(world, engine, spaceId, layerId, next.t, opts);
  if (!to || to.key === scene.key) return rest;

  const all = starScene(world, spaceId);
  const stars: MovingStar[] = [];
  for (const id of new Set([...scene.claims.stars.keys(), ...to.claims.stars.keys()])) {
    const a = scene.claims.stars.get(id), b = to.claims.stars.get(id), s = all.byId.get(id);
    if (!s || ((a?.owner ?? null) === (b?.owner ?? null) && (a?.occupier ?? null) === (b?.occupier ?? null) && (a?.rival ?? null) === (b?.rival ?? null))) continue;
    stars.push({ id, x: s.x, y: s.y, from: a?.owner ?? null, to: (a?.owner ?? null) === (b?.owner ?? null) ? b?.occupier ?? b?.rival ?? b?.owner ?? null : b?.owner ?? null });
  }
  stars.sort((x, y) => (x.id < y.id ? -1 : 1));

  let k = kept.get(world);
  if (!k) kept.set(world, (k = { flows: new Map(), extents: new Map(), frames: new Map() }));
  const pair = `${scene.key}>${to.key}`;
  let style: Motion['style'] = look.style;
  if ((style === 'bloom' || style === 'front') && !stars.length) style = 'flow';
  const motion: Motion = { style, p, raw, from: scene, to, between: null, stars, radius: 0, heading: [1, 0], along: 0, key: `${pair}@${style}:${p.toFixed(5)}` };
  if (style === 'flow') {
    const flow = remember(k.flows, pair, 6, () => flowSetup(scene, to));
    if (flow) {
      motion.between = remember(k.frames, motion.key, 3, () => blend(scene, to, flow, p, motion.key));
      return { scene, motion };
    }
    // The two pictures were worked out on different grids (a reach changed a great deal): dissolve instead.
    motion.style = style = 'fade';
    motion.key = `${pair}@fade:${p.toFixed(5)}`;
  }
  if (style === 'bloom' || style === 'front') {
    let heading: [number, number] = [1, 0];
    if (typeof own.heading === 'number') heading = [Math.cos(own.heading), Math.sin(own.heading)];
    else {
      // With no direction given, the front runs from the heart of what the winner already held towards what it takes.
      const winners = new Set(stars.map((s) => s.to).filter((v): v is string => !!v));
      let hx = 0, hy = 0, hn = 0, cx = 0, cy = 0;
      for (const [id, c] of scene.claims.stars) { const s = c.owner && winners.has(c.owner) ? all.byId.get(id) : null; if (s) { hx += s.x; hy += s.y; hn++; } }
      for (const s of stars) { cx += s.x; cy += s.y; }
      const dx = cx / stars.length - (hn ? hx / hn : 0), dy = cy / stars.length - (hn ? hy / hn : 0), len = Math.hypot(dx, dy);
      if (hn && len > 1e-9) heading = [dx / len, dy / len];
    }
    const e = remember(k.extents, `${pair}|${heading[0].toFixed(4)},${heading[1].toFixed(4)}`, 12, () => extent(scene, to, stars, heading));
    motion.heading = heading;
    motion.radius = p * e.radius;
    motion.along = e.s0 + p * (e.s1 - e.s0);
  }
  return { scene, motion };
}

function inside(t: Territory | undefined, i: number, j: number): boolean {
  if (!t) return false;
  const wi = i - t.win.i0, wj = j - t.win.j0;
  return wi >= 0 && wj >= 0 && wi < t.win.nx && wj < t.win.ny && t.field[wj * t.win.nx + wi] > 0;
}

function sameShape(a: Territory, b: Territory): boolean {
  if (a === b) return true;
  if (a.rings.length !== b.rings.length || a.area !== b.area || a.win.i0 !== b.win.i0 || a.win.j0 !== b.win.j0 || a.win.nx !== b.win.nx || a.win.ny !== b.win.ny) return false;
  for (let r = 0; r < a.rings.length; r++) {
    const x = a.rings[r], y = b.rings[r];
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  }
  return true;
}

/** How far the change reaches: from the stars that change hands, and along the way a front sweeps. */
function extent(from: BorderScene, to: BorderScene, stars: MovingStar[], heading: [number, number]): Extent {
  const h = to.result.h, pad = 1.5 * to.settings.defaults.reach;
  let radius = pad, s0 = Infinity, s1 = -Infinity;
  for (const s of stars) { const along = s.x * heading[0] + s.y * heading[1]; s0 = Math.min(s0, along - pad); s1 = Math.max(s1, along + pad); }
  if (from.result.h === h) {
    const point = (i: number, j: number): void => {
      const x = i * h, y = j * h;
      let d = Infinity;
      for (const s of stars) d = Math.min(d, (x - s.x) ** 2 + (y - s.y) ** 2);
      d = Math.sqrt(d) + 2 * h;
      if (d > radius) radius = d;
      const along = x * heading[0] + y * heading[1];
      if (along - 2 * h < s0) s0 = along - 2 * h;
      if (along + 2 * h > s1) s1 = along + 2 * h;
    };
    for (const id of new Set([...from.powerById.keys(), ...to.powerById.keys()])) {
      const a = from.powerById.get(id)?.territory, b = to.powerById.get(id)?.territory;
      if (a && b && sameShape(a, b)) continue;
      // Every other grid point is plenty for measuring how far the difference reaches.
      for (const [one, other] of [[a, b], [b, a]] as const) {
        if (!one) continue;
        const w = one.win;
        for (let j = 0; j < w.ny; j += 2) for (let i = 0; i < w.nx; i += 2) {
          if (one.field[j * w.nx + i] > 0 && !inside(other, i + w.i0, j + w.j0)) point(i + w.i0, j + w.j0);
        }
      }
    }
  } else radius = Math.max(radius, 4 * pad);
  return { radius, s0, s1 };
}

/** What Flow needs for one pair of pictures: for every power whose shape differs, how far inside its old and its new shape each grid point lies. */
function flowSetup(from: BorderScene, to: BorderScene): Flow | null {
  // When the two pictures were worked out on different grids (a reach changed), both are measured afresh on the finer one.
  const h = Math.min(from.result.h, to.result.h), regrid = from.result.h !== to.result.h;
  if (!(h > 0)) return null;
  // Depths are levelled off this far outside a shape, so ground gained far from the old border grows from its own middle instead of appearing at the last moment.
  const level = Math.max(3 * h, 0.75 * to.settings.defaults.reach);
  const moving: FlowPower[] = [];
  let all: Win | null = null;
  for (const id of [...new Set([...from.powerById.keys(), ...to.powerById.keys()])].sort()) {
    const a = from.powerById.get(id), b = to.powerById.get(id), ta = a?.territory, tb = b?.territory;
    if (!regrid && ta && tb && sameShape(ta, tb)) continue;
    if (!(ta?.rings.length || tb?.rings.length)) continue;
    let i0: number, j0: number, i1: number, j1: number;
    if (regrid) {
      const boxes = [ta, tb].filter((t): t is Territory => !!t && t.rings.length > 0).map((t) => t.bbox), pad = level + 2 * h;
      i0 = Math.floor((Math.min(...boxes.map((x) => x[0])) - pad) / h); j0 = Math.floor((Math.min(...boxes.map((x) => x[1])) - pad) / h);
      i1 = Math.ceil((Math.max(...boxes.map((x) => x[2])) + pad) / h) + 1; j1 = Math.ceil((Math.max(...boxes.map((x) => x[3])) + pad) / h) + 1;
    } else {
      const wins = [ta?.win, tb?.win].filter((w): w is Win => !!w);
      i0 = Math.min(...wins.map((w) => w.i0)); j0 = Math.min(...wins.map((w) => w.j0));
      i1 = Math.max(...wins.map((w) => w.i0 + w.nx)); j1 = Math.max(...wins.map((w) => w.j0 + w.ny));
    }
    const win: Win = { i0, j0, nx: i1 - i0, ny: j1 - j0 };
    const g: Grid = { x0: i0 * h, y0: j0 * h, h, nx: win.nx, ny: win.ny };
    const field = (t: Territory | undefined): Float32Array => {
      const N = win.nx * win.ny;
      if (!t || !t.rings.length) return new Float32Array(N).fill(-level);
      let f: Float32Array;
      if (!regrid && t.win.i0 === i0 && t.win.j0 === j0 && t.win.nx === win.nx && t.win.ny === win.ny) f = Float32Array.from(t.field);
      else { const ins = rasterInside(g, t.rings); f = signedDistance(g, t.rings, (q) => ins[q] === 1); }
      for (let q = 0; q < N; q++) if (f[q] < -level) f[q] = -level;
      return f;
    };
    moving.push({ id, a, b, win, g, fa: field(ta), fb: field(tb) });
    all = all ? { i0: Math.min(all.i0, i0), j0: Math.min(all.j0, j0), nx: Math.max(all.i0 + all.nx, i1) - Math.min(all.i0, i0), ny: Math.max(all.j0 + all.ny, j1) - Math.min(all.j0, j0) } : win;
  }
  return { h, moving, all: all ?? { i0: 0, j0: 0, nx: 0, ny: 0 } };
}

function ringsBox(rings: Ring[]): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (let i = 0; i < r.length; i += 2) {
    if (r[i] < x0) x0 = r[i]; if (r[i] > x1) x1 = r[i];
    if (r[i + 1] < y0) y0 = r[i + 1]; if (r[i + 1] > y1) y1 = r[i + 1];
  }
  return [x0, y0, x1, y1];
}

/** The picture part of the way from one set of borders to the next: every changing border slid between its old and new place. */
function blend(from: BorderScene, to: BorderScene, flow: Flow, p: number, key: string): BorderScene {
  const near = p < 0.5 ? from : to;
  const fields = flow.moving.map((m) => {
    const f = new Float32Array(m.fa.length), q = 1 - p;
    for (let k = 0; k < f.length; k++) f[k] = q * m.fa[k] + p * m.fb[k];
    return f;
  });
  // Where two moving powers would both claim a point part-way, it goes to the one further inside, so neighbours never overlap.
  if (flow.moving.length > 1) {
    const W = flow.all, N = W.nx * W.ny;
    const best = new Float32Array(N).fill(-Infinity), second = new Float32Array(N).fill(-Infinity), who = new Int16Array(N).fill(-1);
    flow.moving.forEach((m, idx) => {
      const f = fields[idx], w = m.win;
      for (let j = 0; j < w.ny; j++) {
        let K = (j + w.j0 - W.j0) * W.nx + (w.i0 - W.i0), k = j * w.nx;
        for (let i = 0; i < w.nx; i++, K++, k++) {
          const v = f[k];
          if (v > best[K]) { second[K] = best[K]; best[K] = v; who[K] = idx; } else if (v > second[K]) second[K] = v;
        }
      }
    });
    flow.moving.forEach((m, idx) => {
      const f = fields[idx], w = m.win;
      for (let j = 0; j < w.ny; j++) {
        let K = (j + w.j0 - W.j0) * W.nx + (w.i0 - W.i0), k = j * w.nx;
        for (let i = 0; i < w.nx; i++, K++, k++) {
          const other = who[K] === idx ? second[K] : best[K];
          if (other > 0) f[k] -= other;
        }
      }
    });
  }
  const territories = new Map(to.result.territories);
  for (const id of from.result.territories.keys()) if (!territories.has(id)) territories.set(id, from.result.territories.get(id)!);
  const powerById = new Map<string, ScenePower>();
  for (const sp of [...from.powers, ...to.powers]) powerById.set(sp.id, to.powerById.get(sp.id) ?? sp);
  flow.moving.forEach((m, idx) => {
    const f = fields[idx], rings = contour(m.g, f);
    let top = 0, at = -1;
    for (let k = 0; k < f.length; k++) if (f[k] > top) { top = f[k]; at = k; }
    const side = (near === from ? m.a : m.b)?.territory ?? (m.b ?? m.a)!.territory;
    const territory: Territory = {
      id: m.id, rings, area: Math.abs(ringsArea(rings)),
      anchor: at < 0 ? null : [m.g.x0 + (at % m.win.nx) * flow.h, m.g.y0 + Math.floor(at / m.win.nx) * flow.h], depth: top, bbox: ringsBox(rings),
      occupied: side.occupied, disputed: side.disputed, sectors: side.sectors, win: m.win, field: f,
    };
    territories.set(m.id, territory);
    const base = (near === from ? m.a ?? m.b : m.b ?? m.a)!;
    powerById.set(m.id, { ...base, territory });
  });
  const powers = [...powerById.values()].sort((x, y) => x.name.localeCompare(y.name) || (x.id < y.id ? -1 : 1));
  return {
    ...near, claims: from.claims, powers, powerById,
    result: { h: flow.h, territories, strips: near.result.strips, zones: near.result.zones, ownerAt: near.result.ownerAt },
    key,
  };
}
