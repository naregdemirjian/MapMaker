// How the territories of a star map are drawn: the shapes come from star-borders/scene.ts (worked out
// in light-years on the map itself); here they are only placed on the screen and painted. Like every
// other part of the renderer, nothing here is stored: the same scene and view always give the same picture.
import type { View } from './camera.ts';
import { LY_PER_UNIT } from '../world-model/star-map.ts';
import type { BorderScene, ScenePower } from '../star-borders/scene.ts';
import type { Motion } from '../star-borders/motion.ts';
import type { Ring } from '../star-borders/grid.ts';

export interface BorderLabel { text: string; x: number; y: number; size: number; color?: string; italic?: boolean; light?: boolean; spacing?: number; major?: boolean }

/** The colour of a power or zone by its id (also powers that hold no territory themselves, such as an occupier from elsewhere). */
export type ColorOf = (id: string | null) => string | null;

/** Editing aids drawn over the borders (never part of an export): handles and treaty lines, and which one is selected. */
export interface BorderAids { selected?: string | null }

interface Mapping { tx: number; ty: number; k: number }

function mappingOf(view: View): Mapping {
  const [tx, ty] = view.projection.translate();
  return { tx, ty, k: view.projection.scale() / LY_PER_UNIT };
}

/**
 * Outlines as one smooth path on the screen: every corner of the worked-out outline is rounded by a
 * curve through the middles of its two sides, so borders read as drawn lines, not as the grid they
 * were measured on. Two territories that share a stretch of border get exactly the same curve there.
 */
function smoothPath(rings: Ring[], m: Mapping): Path2D {
  const p = new Path2D();
  for (const r of rings) {
    const n = r.length / 2;
    if (n < 3) continue;
    const X = (i: number): number => m.tx + r[(i % n) * 2] * m.k, Y = (i: number): number => m.ty - r[(i % n) * 2 + 1] * m.k;
    p.moveTo((X(n - 1) + X(0)) / 2, (Y(n - 1) + Y(0)) / 2);
    for (let i = 0; i < n; i++) p.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2);
    p.closePath();
  }
  return p;
}

function rgba(hex: string, a: number): string {
  if (hex.startsWith('rgb(')) return `rgba(${hex.slice(4, -1)},${a})`;
  const h = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const n = parseInt(h.slice(1, 7), 16);
  if (!Number.isFinite(n)) return `rgba(136,136,136,${a})`;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** A colour mixed towards white (amount 0 to 1): border lines are drawn brighter than the fill they edge. */
export function lighten(hex: string, amount: number): string {
  if (!hex.startsWith('#')) return hex;
  const h = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const n = parseInt(h.slice(1, 7), 16);
  if (!Number.isFinite(n)) return '#cccccc';
  const mix = (c: number): number => Math.round(c + (255 - c) * amount);
  return `rgb(${mix((n >> 16) & 255)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}

const NEUTRAL = '#8a93a8';
const GAINED = '#4fd18b', LOST = '#ff6b6b';

/** A spare buffer the size of the picture, cleared, with the picture's own transform (see MapRenderer.scratch). */
export type Spare = (slot: number) => CanvasRenderingContext2D;

/** Everything except the given shape (use with the even-odd rule). */
function outsideOf(shape: Path2D): Path2D {
  const p = new Path2D();
  p.rect(-1e6, -1e6, 2e6, 2e6);
  p.addPath(shape);
  return p;
}

/** Lay buffer b over buffer a so the result is a·(1−p) + b·p: a true dissolve, in which whatever is the same in both stays exactly as it was. */
function dissolve(a: CanvasRenderingContext2D, b: CanvasRenderingContext2D, p: number): void {
  a.save();
  a.setTransform(1, 0, 0, 1, 0, 0);
  a.globalCompositeOperation = 'destination-out';
  a.globalAlpha = p;
  a.fillStyle = '#000';
  a.fillRect(0, 0, a.canvas.width, a.canvas.height);
  a.globalCompositeOperation = 'lighter';
  a.drawImage(b.canvas as CanvasImageSource, 0, 0);
  a.restore();
}

/** Wipe everything inside the current clip. */
function wipe(c: CanvasRenderingContext2D): void {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.restore();
}

interface Paths {
  key: string;
  m: Mapping;
  territory: Map<string, Path2D>;
  occupied: Array<{ power: ScenePower; by: string; path: Path2D }>;
  disputed: Array<{ power: ScenePower; by: string; path: Path2D }>;
  sectors: Array<{ power: ScenePower; id: string; path: Path2D; anchor: [number, number] | null }>;
  strips: Path2D[];
  zones: Path2D[];
  spheres: Array<{ color: string; path: Path2D }>;
  alliances: Path2D[];
  known: Path2D | null;
}

export class StarBorderPainter {
  private cache = new Map<string, Paths>();
  private cacheView = '';
  private patterns = new Map<string, CanvasPattern | null>();

  /** The screen paths of a layer's borders, kept until the view or the shapes change. */
  private paths(view: View, scene: BorderScene): Paths {
    const key = `${view.key}|${scene.key}`;
    if (this.cacheView !== view.key) { this.cache.clear(); this.cacheView = view.key; }
    const hit = this.cache.get(scene.key);
    if (hit) return hit;
    const m = mappingOf(view);
    const shown = scene.powers.filter((p) => !p.hidden);
    const c: Paths = {
      key, m,
      territory: new Map(shown.map((p) => [p.id, smoothPath(p.territory.rings, m)])),
      occupied: shown.flatMap((p) => p.territory.occupied.map((o) => ({ power: p, by: o.by, path: smoothPath(o.rings, m) }))),
      disputed: shown.flatMap((p) => p.territory.disputed.map((o) => ({ power: p, by: o.by, path: smoothPath(o.rings, m) }))),
      sectors: shown.flatMap((p) => p.territory.sectors.map((o) => ({ power: p, id: o.id, path: smoothPath(o.rings, m), anchor: o.anchor }))),
      strips: scene.strips.map((s) => smoothPath(s.rings, m)),
      zones: scene.zones.map((z) => smoothPath(z.rings, m)),
      spheres: scene.spheres.map((s) => ({ color: scene.powerById.get(s.power)?.color ?? NEUTRAL, path: smoothPath(s.rings, m) })),
      alliances: scene.alliances.map((a) => smoothPath(a.rings, m)),
      known: scene.knownEdge.length ? smoothPath(scene.knownEdge, m) : null,
    };
    // A few pictures are kept at once: the one before and the one after a change are both drawn while it happens.
    if (this.cache.size >= 10) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(scene.key, c);
    return c;
  }

  /** Diagonal stripes of one colour (the rest left clear), the size they should be at this output scale. */
  private stripes(ctx: CanvasRenderingContext2D, color: string, unit: number, wide: boolean, m: Mapping): CanvasPattern | null {
    const period = Math.max(4, Math.round((wide ? 16 : 10) * unit)), band = wide ? period / 2 : Math.max(1.2, period * 0.42);
    const key = `${color}|${period}|${wide}`;
    let p = this.patterns.get(key);
    if (p === undefined) {
      const tile = new OffscreenCanvas(period, period);
      const t = tile.getContext('2d')!;
      t.strokeStyle = color;
      t.lineWidth = band * Math.SQRT1_2 * 1.02;
      t.lineCap = 'square';
      t.beginPath();
      for (const o of [-period, 0, period]) { t.moveTo(o - 2, period + 2); t.lineTo(o + period + 2, -2); }
      t.stroke();
      p = ctx.createPattern(tile, 'repeat');
      if (this.patterns.size > 60) this.patterns.clear();
      this.patterns.set(key, p);
    }
    // The stripes travel with the map when it is panned, instead of staying fixed to the screen.
    p?.setTransform(new DOMMatrix().translate(((m.tx % period) + period) % period, ((m.ty % period) + period) % period).rotate(wide ? 90 : 0));
    return p;
  }

  /**
   * The fills, painted fully opaque into the layer's scratch buffer (the renderer lays the buffer
   * onto the map at the layer's opacity): neutral zones underneath, then every territory in its
   * power's colour, with stripes of the other power's colour over what is occupied or disputed.
   */
  drawFills(lc: CanvasRenderingContext2D, view: View, scene: BorderScene, colorOf: ColorOf): void {
    const c = this.paths(view, scene), u = view.unit;
    lc.save();
    lc.lineJoin = 'round';
    for (const path of c.strips) { lc.fillStyle = rgba(NEUTRAL, 0.5); lc.fill(path, 'evenodd'); }
    scene.zones.forEach((z, i) => {
      lc.fillStyle = rgba(z.color, 0.42);
      lc.fill(c.zones[i], 'evenodd');
      const hatch = this.stripes(lc, rgba(z.color, 0.55), u, false, c.m);
      if (hatch) { lc.fillStyle = hatch; lc.fill(c.zones[i], 'evenodd'); }
    });
    for (const p of scene.powers) {
      const path = c.territory.get(p.id);
      if (!path) continue;
      lc.fillStyle = p.color;
      lc.fill(path, 'evenodd');
      // A hair of the same colour over the edge, so two neighbours leave no seam between them.
      lc.strokeStyle = p.color;
      lc.lineWidth = Math.max(1, u);
      lc.stroke(path);
    }
    const overlay = (list: Paths['occupied'], wide: boolean): void => {
      for (const o of list) {
        const other = colorOf(o.by) ?? NEUTRAL;
        const hatch = this.stripes(lc, other, u, wide, c.m);
        if (!hatch) continue;
        lc.save();
        lc.clip(c.territory.get(o.power.id)!, 'evenodd');
        lc.fillStyle = hatch;
        lc.fill(o.path, 'evenodd');
        lc.restore();
      }
    };
    overlay(c.occupied, false);
    overlay(c.disputed, true);
    lc.restore();
  }

  /**
   * The lines, at full strength over the fills: each territory's edge as a bright line with a soft
   * glow on its own side (two neighbours show two lines side by side, each in its own colour), then
   * sector lines, the edges of occupied and disputed ground, spheres of influence, neutral zones,
   * the outline round each alliance and the edge of known space.
   */
  drawLines(ctx: CanvasRenderingContext2D, view: View, scene: BorderScene, width: number, colorOf: ColorOf): void {
    const c = this.paths(view, scene), u = view.unit;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (c.known) {
      ctx.strokeStyle = 'rgba(190,205,235,0.5)';
      ctx.lineWidth = 1.1 * u;
      ctx.setLineDash([1.5 * u, 5 * u]);
      ctx.stroke(c.known);
      ctx.setLineDash([]);
    }
    for (const s of c.spheres) {
      ctx.strokeStyle = rgba(s.color, 0.75);
      ctx.lineWidth = 1.3 * u;
      ctx.setLineDash([7 * u, 6 * u]);
      ctx.stroke(s.path);
      ctx.setLineDash([]);
    }
    c.strips.forEach((path) => {
      ctx.strokeStyle = rgba(NEUTRAL, 0.85);
      ctx.lineWidth = 1.1 * u;
      ctx.setLineDash([2 * u, 4 * u]);
      ctx.stroke(path);
      ctx.setLineDash([]);
    });
    scene.zones.forEach((z, i) => {
      ctx.strokeStyle = rgba(lighten(z.color, 0.3), 0.9);
      ctx.lineWidth = 1.2 * u;
      ctx.setLineDash([2 * u, 4 * u]);
      ctx.stroke(c.zones[i]);
      ctx.setLineDash([]);
    });
    for (const p of scene.powers) {
      const path = c.territory.get(p.id);
      if (!path) continue;
      const bright = lighten(p.color, 0.45);
      ctx.save();
      ctx.clip(path, 'evenodd');
      // Sector lines, thin and inside the territory.
      for (const s of c.sectors) {
        if (s.power !== p) continue;
        ctx.strokeStyle = rgba(scene.sectors.get(s.id)?.color ?? bright, 0.55);
        ctx.lineWidth = 1 * u;
        ctx.setLineDash([5 * u, 4 * u]);
        ctx.stroke(s.path);
      }
      ctx.setLineDash([]);
      for (const o of [...c.occupied, ...c.disputed]) {
        if (o.power !== p) continue;
        ctx.strokeStyle = rgba(lighten(colorOf(o.by) ?? NEUTRAL, 0.35), 0.9);
        ctx.lineWidth = 1.2 * u;
        ctx.stroke(o.path);
      }
      // The glow: wide soft strokes of which only the inner half shows (the outer half is clipped away).
      ctx.strokeStyle = rgba(p.color, 0.16);
      ctx.lineWidth = width * 13;
      ctx.stroke(path);
      ctx.strokeStyle = rgba(bright, 0.22);
      ctx.lineWidth = width * 6;
      ctx.stroke(path);
      ctx.strokeStyle = bright;
      ctx.lineWidth = width * 2.4;
      ctx.stroke(path);
      ctx.restore();
    }
    scene.alliances.forEach((a, i) => {
      const bright = lighten(a.color, 0.2);
      ctx.strokeStyle = rgba(bright, 0.2);
      ctx.lineWidth = 5 * u;
      ctx.stroke(c.alliances[i]);
      ctx.strokeStyle = rgba(bright, 0.95);
      ctx.lineWidth = 1.5 * u;
      ctx.setLineDash([14 * u, 4 * u, 2 * u, 4 * u]);
      ctx.stroke(c.alliances[i]);
      ctx.setLineDash([]);
    });
    ctx.restore();
  }

  /** The part of the map a change has reached so far: round the stars that changed hands (bloom), or behind the sweeping line (front). */
  private reached(m: Mapping, motion: Motion): Path2D {
    const p = new Path2D();
    if (motion.style === 'bloom') {
      const r = Math.max(0.01, motion.radius * m.k);
      for (const s of motion.stars) { const x = m.tx + s.x * m.k, y = m.ty - s.y * m.k; p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); }
      return p;
    }
    const [a, b] = this.frontLine(m, motion), [hx, hy] = motion.heading, far = 2e5;
    p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); p.lineTo(b[0] - hx * far, b[1] + hy * far); p.lineTo(a[0] - hx * far, a[1] + hy * far); p.closePath();
    return p;
  }

  /** The two far ends of a sweeping front's line, on the screen. */
  private frontLine(m: Mapping, motion: Motion): [[number, number], [number, number]] {
    const [hx, hy] = motion.heading, far = 1e5;
    const x = m.tx + hx * motion.along * m.k, y = m.ty - hy * motion.along * m.k;
    return [[x + hy * far, y + hx * far], [x - hy * far, y - hx * far]];
  }

  /**
   * The ground each part of a change covers, as shapes to clip to: what the new owner gains (its new
   * shape less its old), what is given up to nobody, or the ground newly occupied or disputed.
   */
  private changed(view: View, motion: Motion): Array<{ show: Path2D; less: Path2D | null; winner: string | null; loser: string | null }> {
    const from = this.paths(view, motion.from), to = this.paths(view, motion.to), out: Array<{ show: Path2D; less: Path2D | null; winner: string | null; loser: string | null }> = [];
    const seen = new Set<string>();
    for (const s of motion.stars) {
      const before = motion.from.claims.stars.get(s.id), after = motion.to.claims.stars.get(s.id);
      const o1 = before?.owner ?? null, o2 = after?.owner ?? null;
      if (o1 !== o2) {
        const key = `${o1}>${o2}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (o2 && to.territory.get(o2)) out.push({ show: to.territory.get(o2)!, less: from.territory.get(o2) ?? null, winner: o2, loser: o1 });
        else if (o1 && from.territory.get(o1)) out.push({ show: from.territory.get(o1)!, less: to.territory.get(o1) ?? null, winner: null, loser: o1 });
        continue;
      }
      for (const [list, by, old] of [[to.occupied, after?.occupier, from.occupied], [to.disputed, after?.rival, from.disputed]] as const) {
        const was = list === to.occupied ? before?.occupier ?? null : before?.rival ?? null;
        if ((by ?? null) === was) continue;
        const key = `${o2}~${by ?? ''}~${was ?? ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        for (const o of by ? list : old) if (o.power.id === o2 && o.by === (by ?? was)) out.push({ show: o.path, less: null, winner: by ?? null, loser: null });
      }
    }
    return out;
  }

  /** The fills while a change is under way (see drawFills for the buffer they go into). */
  drawFillsMoving(lc: CanvasRenderingContext2D, view: View, motion: Motion, colorOf: ColorOf, spare: Spare): void {
    if (motion.between) return this.drawFills(lc, view, motion.between, colorOf);
    this.drawFills(lc, view, motion.from, colorOf);
    if (motion.style === 'fade') {
      const other = spare(1);
      this.drawFills(other, view, motion.to, colorOf);
      dissolve(lc, other, motion.p);
      return;
    }
    const c = this.paths(view, motion.to), reached = this.reached(c.m, motion);
    lc.save();
    lc.clip(reached);
    wipe(lc);
    this.drawFills(lc, view, motion.to, colorOf);
    if (motion.style === 'front') {
      // Behind the line the ground is freshly taken: hatched in its old owner's colour, thinning as the change completes.
      for (const part of this.changed(view, motion)) {
        const old = part.loser && part.winner ? colorOf(part.loser) : null;
        const hatch = old ? this.stripes(lc, old, view.unit, false, c.m) : null;
        if (!hatch) continue;
        lc.save();
        lc.clip(part.show, 'evenodd');
        if (part.less) lc.clip(outsideOf(part.less), 'evenodd');
        lc.globalAlpha = 0.85 * (1 - motion.p);
        lc.fillStyle = hatch;
        lc.fillRect(-1e5, -1e5, 2e5, 2e5);
        lc.restore();
      }
    }
    lc.restore();
  }

  /** The lines while a change is under way. */
  drawLinesMoving(ctx: CanvasRenderingContext2D, view: View, motion: Motion, width: number, colorOf: ColorOf, spare: Spare): void {
    if (motion.between) return this.drawLines(ctx, view, motion.between, width, colorOf);
    const one = spare(1);
    this.drawLines(one, view, motion.from, width, colorOf);
    if (motion.style === 'fade') {
      const other = spare(2);
      this.drawLines(other, view, motion.to, width, colorOf);
      dissolve(one, other, motion.p);
    } else {
      const c = this.paths(view, motion.to), reached = this.reached(c.m, motion);
      one.save();
      one.clip(reached);
      wipe(one);
      this.drawLines(one, view, motion.to, width, colorOf);
      one.restore();
      // The moving edge itself: the swelling border of a bloom, or the bright line of a front.
      const [a, b] = this.frontLine(c.m, motion);
      for (const part of this.changed(view, motion)) {
        const color = colorOf(part.winner ?? part.loser) ?? NEUTRAL;
        one.save();
        one.clip(part.show, 'evenodd');
        if (part.less) one.clip(outsideOf(part.less), 'evenodd');
        one.lineCap = 'round';
        if (motion.style === 'front') {
          const edge = new Path2D();
          edge.moveTo(a[0], a[1]); edge.lineTo(b[0], b[1]);
          one.strokeStyle = rgba(lighten(color, 0.6), 0.3);
          one.lineWidth = width * 9;
          one.stroke(edge);
          one.strokeStyle = lighten(color, 0.85);
          one.lineWidth = width * 2.8;
          one.stroke(edge);
        } else {
          one.strokeStyle = rgba(lighten(color, 0.45), 0.25);
          one.lineWidth = width * 6;
          one.stroke(reached);
          one.strokeStyle = lighten(color, 0.45);
          one.lineWidth = width * 2.4;
          one.stroke(reached);
        }
        one.restore();
      }
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(one.canvas as CanvasImageSource, 0, 0);
    ctx.restore();
  }

  /** The borders of another date as a faint broken outline over today's (an editing aid, never part of an export). */
  drawGhost(ctx: CanvasRenderingContext2D, view: View, scene: BorderScene): void {
    const c = this.paths(view, scene), u = view.unit;
    ctx.save();
    ctx.lineJoin = 'round';
    for (const p of scene.powers) {
      const path = c.territory.get(p.id);
      if (!path) continue;
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(6,8,14,0.5)';
      ctx.lineWidth = 3.4 * u;
      ctx.stroke(path);
      ctx.setLineDash([7 * u, 5 * u]);
      ctx.strokeStyle = rgba(lighten(p.color, 0.88), 0.95);
      ctx.lineWidth = 1.6 * u;
      ctx.stroke(path);
    }
    ctx.restore();
  }

  /**
   * Space won and lost since another date, tinted over the map (an editing aid, never part of an
   * export). With a power given: what it has gained in one colour and what it has lost in another.
   * Without: everything that has a new holder, and everything given up to nobody.
   */
  drawCompare(ctx: CanvasRenderingContext2D, view: View, now: BorderScene, then: BorderScene, powerId: string | null, spare: Spare): void {
    const a = this.paths(view, then), b = this.paths(view, now);
    const tint = (add: Path2D[], cut: Path2D[], color: string): void => {
      if (!add.length) return;
      const s = spare(1);
      s.fillStyle = color;
      for (const p of add) s.fill(p, 'evenodd');
      s.globalCompositeOperation = 'destination-out';
      s.fillStyle = '#000';
      for (const p of cut) { s.fill(p, 'evenodd'); s.lineWidth = Math.max(1, view.unit); s.stroke(p); }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // A light wash, then stripes: the holder's own colour still shows between them.
      ctx.globalAlpha = 0.2;
      ctx.drawImage(s.canvas as CanvasImageSource, 0, 0);
      const cw = s.canvas.width, ch = s.canvas.height, gap = Math.max(6, Math.round(9 * view.unit));
      s.save();
      s.setTransform(1, 0, 0, 1, 0, 0);
      s.lineWidth = gap * 0.55;
      s.strokeStyle = '#000';
      s.beginPath();
      for (let x = -ch; x < cw; x += gap) { s.moveTo(x, ch); s.lineTo(x + ch, 0); }
      s.stroke();
      s.restore();
      s.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.62;
      ctx.drawImage(s.canvas as CanvasImageSource, 0, 0);
      ctx.restore();
    };
    const one = (m: Map<string, Path2D>, id: string): Path2D[] => (m.get(id) ? [m.get(id)!] : []);
    if (powerId) {
      tint(one(b.territory, powerId), one(a.territory, powerId), GAINED);
      tint(one(a.territory, powerId), one(b.territory, powerId), LOST);
      return;
    }
    for (const id of b.territory.keys()) {
      const t1 = then.powerById.get(id)?.territory, t2 = now.powerById.get(id)?.territory;
      if (t1 && t2 && t1.area === t2.area && t1.rings.length === t2.rings.length && t1.bbox.every((v, i) => v === t2.bbox[i])) continue;
      tint(one(b.territory, id), one(a.territory, id), GAINED);
    }
    tint([...a.territory.values()], [...b.territory.values()], LOST);
  }

  /** Handles and treaty lines, for the editing view. */
  drawAids(ctx: CanvasRenderingContext2D, view: View, scene: BorderScene, aids: BorderAids, colorOf: ColorOf): void {
    const m = mappingOf(view), u = view.unit;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const l of scene.lines) {
      const sel = aids.selected === l.id;
      ctx.beginPath();
      l.points.forEach(([x, y], i) => (i ? ctx.lineTo(m.tx + x * m.k, m.ty - y * m.k) : ctx.moveTo(m.tx + x * m.k, m.ty - y * m.k)));
      ctx.strokeStyle = 'rgba(8,10,18,0.7)';
      ctx.lineWidth = (sel ? 5 : 4) * u;
      ctx.setLineDash([]);
      ctx.stroke();
      ctx.strokeStyle = sel ? '#ffe9a6' : 'rgba(255,233,166,0.75)';
      ctx.lineWidth = (sel ? 2.4 : 1.6) * u;
      ctx.setLineDash([9 * u, 5 * u]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (sel) for (const [x, y] of l.points) {
        ctx.fillStyle = '#ffe9a6';
        ctx.beginPath(); ctx.arc(m.tx + x * m.k, m.ty - y * m.k, 3.5 * u, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const h of scene.handles) {
      const x = m.tx + h.x * m.k, y = m.ty - h.y * m.k, sel = aids.selected === h.id;
      const color = (h.power ? colorOf(h.power) : null) ?? '#d9dfee';
      ctx.strokeStyle = rgba(lighten(color, 0.3), sel ? 0.9 : 0.45);
      ctx.lineWidth = (sel ? 1.6 : 1) * u;
      ctx.setLineDash(h.kind === 'push' ? [3 * u, 4 * u] : []);
      ctx.beginPath(); ctx.arc(x, y, h.radius * m.k, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // The grip: a diamond, with a plus for pull and a minus for push.
      const r = (sel ? 8 : 6.5) * u;
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
      ctx.fillStyle = 'rgba(8,10,18,0.85)';
      ctx.fill();
      ctx.strokeStyle = sel ? '#ffffff' : lighten(color, 0.4);
      ctx.lineWidth = (sel ? 2 : 1.4) * u;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - r * 0.42, y); ctx.lineTo(x + r * 0.42, y);
      if (h.kind === 'pull') { ctx.moveTo(x, y - r * 0.42); ctx.lineTo(x, y + r * 0.42); }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Names: each power on its territory, sized to fit it; then sectors, neutral zones and alliances. */
  labels(view: View, scene: BorderScene): BorderLabel[] {
    const m = mappingOf(view), u = view.unit, out: BorderLabel[] = [];
    if (!scene.settings.names) return out;
    const at = (p: [number, number]): [number, number] => [m.tx + p[0] * m.k, m.ty - p[1] * m.k];
    /** The largest size at which a name fits across a shape that is `depth` light-years deep at its middle. */
    const fit = (text: string, depth: number, max: number, min: number): number => {
      const room = depth * m.k * 1.7;
      return Math.max(min * u, Math.min(max * u, room / Math.max(2, text.length * 0.56)));
    };
    for (const p of scene.powers) {
      if (p.hidden || !p.territory.anchor || !p.name) continue;
      const [x, y] = at(p.territory.anchor);
      out.push({ text: p.name, x, y, size: fit(p.name, p.territory.depth, 30, 11), color: lighten(p.color, 0.78), spacing: 0.1, major: true });
      for (const s of p.territory.sectors) {
        const name = scene.sectors.get(s.id)?.name;
        if (!name || !s.anchor) continue;
        const [sx, sy] = at(s.anchor);
        out.push({ text: name, x: sx, y: sy, size: Math.max(9 * u, Math.min(15 * u, fit(name, p.territory.depth * 0.5, 15, 9))), color: lighten(scene.sectors.get(s.id)!.color, 0.55), light: true });
      }
    }
    for (const s of scene.strips) {
      if (!s.name || !s.anchor) continue;
      const [x, y] = at(s.anchor);
      out.push({ text: s.name, x, y, size: Math.max(9 * u, Math.min(15 * u, s.depth * m.k * 1.5)), color: '#c9d0e0', italic: true, light: true });
    }
    for (const z of scene.zones) {
      if (!z.name || !z.anchor) continue;
      const [x, y] = at(z.anchor);
      out.push({ text: z.name, x, y, size: fit(z.name, z.depth, 16, 9), color: lighten(z.color, 0.6), italic: true, light: true });
    }
    for (const a of scene.alliances) {
      if (!a.name || !a.top) continue;
      const [x, y] = at(a.top);
      out.push({ text: a.name, x, y: y - 11 * u, size: 13 * u, color: lighten(a.color, 0.35), light: true });
    }
    return out;
  }
}
