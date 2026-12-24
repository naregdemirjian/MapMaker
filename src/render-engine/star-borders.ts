// How the territories of a star map are drawn: the shapes come from star-borders/scene.ts (worked out
// in light-years on the map itself); here they are only placed on the screen and painted. Like every
// other part of the renderer, nothing here is stored: the same scene and view always give the same picture.
import { deepPoint, type View } from './camera.ts';
import { LY_PER_UNIT } from '../world-model/star-map.ts';
import type { BorderScene, ScenePower } from '../star-borders/scene.ts';
import type { Motion } from '../star-borders/motion.ts';
import type { Ring } from '../star-borders/grid.ts';
import type { Look, PowerLook } from '../star-look/look.ts';
import { rgba, toned, luminance } from '../star-look/colour.ts';
import { fontCss } from '../star-look/fields.ts';
import { nameLine, nameSpan, pointAlong, depthAt, type NameLine } from '../star-look/name-path.ts';
import { territoryOf, type TerritoryDrawing } from './star-templates.ts';
import { powerTag, drawTag, type NameTag } from './star-command.ts';

export interface BorderLabel {
  text: string; x: number; y: number; size: number; color?: string; italic?: boolean; light?: boolean; spacing?: number; major?: boolean;
  /** The typeface (a CSS font family list), weight, strength and outline of the name, where the look decides them. */
  font?: string; weight?: number; opacity?: number; halo?: string; haloWidth?: number;
  /** Whose name it is, a power's. */
  id?: string;
}

export type Box = [number, number, number, number];

/** A name written letter by letter along a line (the name of a power, following its territory). */
export interface CurvedName {
  id: string; text: string; x: number; y: number; size: number;
  font: string; colour: string; opacity: number; halo: string; haloWidth: number;
  /** Its typeface (a CSS font family list), weight, and the space between its letters before they are spread (in ems). */
  family: string; weight: number; spacing: number;
  glyphs: Array<{ ch: string; x: number; y: number; angle: number }>;
  /** The space each letter covers (star names keep clear of it). */
  boxes: Box[];
  /** (D6015) The name is a boxed tag (`territory.nameTag`): its box, drawn under its letters. */
  tag?: NameTag;
}

/** The colour of a power or zone by its id (also powers that hold no territory themselves, such as an occupier from elsewhere). */
export type ColorOf = (id: string | null) => string | null;

/** Editing aids drawn over the borders (never part of an export): handles and treaty lines, and which one is selected. */
export interface BorderAids { selected?: string | null }

interface Mapping { tx: number; ty: number; k: number }

function mappingOf(view: View): Mapping {
  const [tx, ty] = view.projection.translate();
  return { tx, ty, k: view.projection.scale() / LY_PER_UNIT };
}

/** (D6000) A name's line as a map seen in 3D shows it: in pixels of the picture, y upwards; null where it runs behind the camera or is too short to follow. */
function lineInSight(line: NameLine, view: View, k: number): NameLine | null {
  const n = line.at.length, pts = new Float64Array(2 * n), at = new Float64Array(n), room = new Float32Array(n), d = view.deep!;
  for (let i = 0; i < n; i++) {
    const q = deepPoint(view, line.pts[2 * i], line.pts[2 * i + 1], 0);
    if (!q) return null;
    pts[2 * i] = q[0]; pts[2 * i + 1] = -q[1];
    if (i) at[i] = at[i - 1] + Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]);
    // Room for the letters: between what there is across the picture and what there is into it, which looks shorter.
    room[i] = line.room[i] * k * q[2] * Math.sqrt(Math.max(0.15, Math.abs(d.toward[2])));
  }
  return at[n - 1] > 1 ? { ...line, pts, at, room } : null;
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

const GAINED = '#4fd18b', LOST = '#ff6b6b';

/** A spare buffer the size of the picture, cleared, with the picture's own transform (see MapRenderer.scratch). */
export type Spare = (slot: number) => CanvasRenderingContext2D;
/** Which part of the lines to draw: the light spilling outward from borders, the lines themselves, or both (glow first). */
export type LinePart = 'all' | 'glow' | 'lines';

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
  /** Everything outside every territory (use with the even-odd rule): where light spills outward from borders. */
  outside: Path2D;
  occupied: Array<{ power: ScenePower; by: string; path: Path2D }>;
  disputed: Array<{ power: ScenePower; by: string; path: Path2D }>;
  sectors: Array<{ power: ScenePower; id: string; path: Path2D; anchor: [number, number] | null }>;
  strips: Path2D[];
  zones: Path2D[];
  spheres: Array<{ power: ScenePower | null; path: Path2D }>;
  alliances: Path2D[];
  known: Path2D | null;
  /** Ink lines, made when first asked for: each territory's edge cut into stretches of five different weights. */
  ink: Map<string, Path2D[]>;
}

/** The weights an ink line swells and thins between, as shares of its set width. */
const INK = [0.5, 0.72, 0.95, 1.2, 1.5];

/** Smooth wandering from 0 to 1 along a line (the same for the same distance, on any machine). */
function wander(d: number): number {
  const r = (n: number): number => { let h = Math.imul(n | 0, 374761393); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const lump = (x: number): number => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return r(i) + (r(i + 1) - r(i)) * s; };
  return lump(d) * 0.65 + lump(d * 2.7 + 13.1) * 0.35;
}

export class StarBorderPainter {
  private cache = new Map<string, Paths>();
  private cacheView = '';
  private patterns = new Map<string, CanvasPattern | null>();
  private lines = new Map<string, NameLine | null>();

  /** The screen paths of a layer's borders, kept until the view or the shapes change. */
  private paths(view: View, scene: BorderScene): Paths {
    const key = `${view.key}|${scene.key}`;
    if (this.cacheView !== view.key) { this.cache.clear(); this.cacheView = view.key; }
    const hit = this.cache.get(scene.key);
    if (hit) return hit;
    const m = mappingOf(view);
    const shown = scene.powers.filter((p) => !p.hidden);
    const territory = new Map(shown.map((p) => [p.id, smoothPath(p.territory.rings, m)]));
    const outside = new Path2D();
    outside.rect(-1e6, -1e6, 2e6, 2e6);
    for (const path of territory.values()) outside.addPath(path);
    const c: Paths = {
      key, m, territory, outside,
      occupied: shown.flatMap((p) => p.territory.occupied.map((o) => ({ power: p, by: o.by, path: smoothPath(o.rings, m) }))),
      disputed: shown.flatMap((p) => p.territory.disputed.map((o) => ({ power: p, by: o.by, path: smoothPath(o.rings, m) }))),
      sectors: shown.flatMap((p) => p.territory.sectors.map((o) => ({ power: p, id: o.id, path: smoothPath(o.rings, m), anchor: o.anchor }))),
      strips: scene.strips.map((s) => smoothPath(s.rings, m)),
      zones: scene.zones.map((z) => smoothPath(z.rings, m)),
      spheres: scene.spheres.map((s) => ({ power: scene.powerById.get(s.power) ?? null, path: smoothPath(s.rings, m) })),
      alliances: scene.alliances.map((a) => smoothPath(a.rings, m)),
      known: scene.knownEdge.length ? smoothPath(scene.knownEdge, m) : null,
      ink: new Map(),
    };
    // A few pictures are kept at once: the one before and the one after a change are both drawn while it happens.
    if (this.cache.size >= 10) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(scene.key, c);
    return c;
  }

  /** A territory's edge as an ink line: the same smooth outline as ever, cut into stretches by how heavy the pen is there. */
  private inkPaths(c: Paths, p: ScenePower): Path2D[] {
    const kept = c.ink.get(p.id);
    if (kept) return kept;
    const out = INK.map(() => new Path2D());
    const m = c.m;
    p.territory.rings.forEach((r, ri) => {
      const n = r.length / 2;
      if (n < 3) return;
      const X = (i: number): number => m.tx + r[(i % n) * 2] * m.k, Y = (i: number): number => m.ty - r[(i % n) * 2 + 1] * m.k;
      let along = ri * 17.3;
      for (let i = 0; i < n; i++) {
        // Measured in light-years along the edge, so the swelling stays in place when the camera moves.
        along += Math.hypot(r[((i + 1) % n) * 2] - r[i * 2], r[((i + 1) % n) * 2 + 1] - r[i * 2 + 1]);
        const path = out[Math.min(INK.length - 1, Math.floor(wander(along / 2.6) * INK.length))];
        path.moveTo((X(i + n - 1) + X(i)) / 2, (Y(i + n - 1) + Y(i)) / 2);
        path.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2);
      }
    });
    c.ink.set(p.id, out);
    return out;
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
      if (this.patterns.size > 80) this.patterns.clear();
      this.patterns.set(key, p);
    }
    // The stripes travel with the map when it is panned, instead of staying fixed to the screen.
    p?.setTransform(new DOMMatrix().translate(((m.tx % period) + period) % period, ((m.ty % period) + period) % period).rotate(wide ? 90 : 0));
    return p;
  }

  /** A fill pattern (hatching, cross-hatching, dots or broad bands) as strength only: it is laid into the picture of how strongly each territory is coloured. */
  private fillPattern(ctx: CanvasRenderingContext2D, kind: string, size: number, strength: number, unit: number, m: Mapping): CanvasPattern | null {
    const period = Math.max(4, Math.round(size * unit));
    const key = `fill|${kind}|${period}|${strength.toFixed(3)}`;
    let p = this.patterns.get(key);
    if (p === undefined) {
      const tile = new OffscreenCanvas(period, period);
      const t = tile.getContext('2d')!;
      t.strokeStyle = t.fillStyle = `rgba(0,0,0,${strength.toFixed(3)})`;
      t.lineCap = 'square';
      const diagonal = (down: boolean): void => {
        t.beginPath();
        for (const o of [-period, 0, period]) {
          if (down) { t.moveTo(o - 2, -2); t.lineTo(o + period + 2, period + 2); } else { t.moveTo(o - 2, period + 2); t.lineTo(o + period + 2, -2); }
        }
        t.stroke();
      };
      if (kind === 'dots') { t.beginPath(); t.arc(period / 2, period / 2, Math.max(0.7, period * 0.17), 0, Math.PI * 2); t.fill(); }
      else if (kind === 'bands') { t.lineWidth = period * 0.5 * Math.SQRT1_2; diagonal(false); }
      else {
        t.lineWidth = Math.max(0.8, period * 0.11);
        diagonal(false);
        if (kind === 'cross') diagonal(true);
      }
      p = ctx.createPattern(tile, 'repeat');
      if (this.patterns.size > 80) this.patterns.clear();
      this.patterns.set(key, p);
    }
    p?.setTransform(new DOMMatrix().translate(((m.tx % period) + period) % period, ((m.ty % period) + period) % period));
    return p;
  }

  /**
   * The fills, painted into a buffer as they will finally look (the renderer lays the buffer onto the
   * map as it is). They are made in two pictures that are then combined: the colours, painted solid
   * (neutral zones underneath, then every territory in its power's colour, with stripes of the other
   * power's colour over what is occupied or disputed); and the strength, how strongly each point is
   * coloured: the territory's fill, its pattern, and the glow that is strongest along the border and
   * fades towards the middle. Neighbours meet without a seam, each at its own strength.
   */
  drawFills(lc: CanvasRenderingContext2D, view: View, scene: BorderScene, look: Look, colorOf: ColorOf, spare: Spare): void {
    if (look.get('territory.shown') === false) return; // (D6019) a look that does not draw the powers at all
    // (D6004) A look chooses how territory is drawn (`territory.kind`): another drawing is one more case here and in drawLines.
    switch (look.kind('territory')) {
      // (D6005) Lines of light: the same fills, which its look keeps to hardly anything.
      // (D6009) Flat tints: the same picture of colours and strengths, with a band along the inside of each border in place of the glow.
      // (D6011) Those, and the washes of the Antique chart, are in the templates' table (star-templates.ts).
      case 'light':
      case 'glow': this.fillsGlow(lc, view, scene, look, colorOf, spare); break;
      default: this.fillsGlow(lc, view, scene, look, colorOf, spare, territoryOf(look));
    }
  }

  /** The fills of the classic looks (`territory.kind`: glow), as drawFills describes them. */
  private fillsGlow(lc: CanvasRenderingContext2D, view: View, scene: BorderScene, look: Look, colorOf: ColorOf, spare: Spare, own: TerritoryDrawing | null = null): void {
    const c = this.paths(view, scene), u = view.unit;
    const neutral = look.str('territory.neutral'), hatchStrength = look.num('territory.hatch');
    const base = spare(3), mask = spare(4);
    base.save();
    base.lineJoin = 'round';
    mask.save();
    mask.lineJoin = 'round';
    mask.globalCompositeOperation = 'lighter';
    for (const path of c.strips) {
      base.fillStyle = neutral; base.fill(path, 'evenodd');
      mask.fillStyle = 'rgba(0,0,0,0.2)'; mask.fill(path, 'evenodd');
    }
    scene.zones.forEach((z, i) => {
      base.fillStyle = look.tinted(z.color);
      base.fill(c.zones[i], 'evenodd');
      mask.fillStyle = 'rgba(0,0,0,0.16)';
      mask.fill(c.zones[i], 'evenodd');
      const hatch = this.stripes(mask, 'rgba(0,0,0,0.3)', u, false, c.m);
      if (hatch) { mask.fillStyle = hatch; mask.fill(c.zones[i], 'evenodd'); }
    });
    for (const p of scene.powers) {
      const path = c.territory.get(p.id);
      if (!path) continue;
      const pl = look.power(p.id, p.color);
      base.fillStyle = pl.colour;
      base.fill(path, 'evenodd');
      // A hair of the same colour over the edge, so two neighbours leave no seam between them.
      base.strokeStyle = pl.colour;
      base.lineWidth = Math.max(1, u);
      base.stroke(path);
      // Strengths add up exactly where two neighbours share an edge, so there is no seam there either.
      mask.fillStyle = `rgba(0,0,0,${pl.fill.toFixed(3)})`;
      mask.fill(path, 'evenodd');
      const patterned = pl.pattern !== 'none' && pl.patternStrength > 0;
      if (!patterned && !(own ? own.hasInside(pl, look) : pl.glow > 0)) continue;
      mask.save();
      mask.clip(path, 'evenodd');
      // (D6015) A drawing of the table may draw a power's pattern in its own hand.
      if (patterned && !own?.pattern?.(mask, path, pl, u, look, c.m)) {
        const pattern = this.fillPattern(mask, pl.pattern, pl.patternSize, pl.patternStrength, u, c.m);
        if (pattern) { mask.fillStyle = pattern; mask.fill(path, 'evenodd'); }
      }
      if (own) own.inside(mask, path, pl, u, look, c.m);
      else if (pl.glow > 0) {
        // Stacked soft strokes along the border, of which only the inner half shows: strongest at the border, gone at the set distance.
        const N = 8;
        mask.strokeStyle = `rgba(0,0,0,${(pl.glow / N).toFixed(4)})`;
        for (let i = 1; i <= N; i++) { mask.lineWidth = 2 * pl.glowWidth * u * Math.pow(i / N, 1.7); mask.stroke(path); }
      }
      mask.restore();
    }
    const overlay = (list: Paths['occupied'], wide: boolean): void => {
      for (const o of list) {
        const other = colorOf(o.by) ?? neutral;
        const hatch = own?.stripes ? own.stripes(base, other, u, wide, c.m, look) : this.stripes(base, other, u, wide, c.m);
        if (!hatch) continue;
        const held = c.territory.get(o.power.id)!;
        base.save();
        base.clip(held, 'evenodd');
        base.globalAlpha = Math.min(1, hatchStrength * 1.15);
        base.fillStyle = hatch;
        base.fill(o.path, 'evenodd');
        base.restore();
        // Striped ground is coloured more strongly, so both colours can be told apart.
        mask.save();
        mask.clip(held, 'evenodd');
        mask.fillStyle = `rgba(0,0,0,${(0.38 * hatchStrength).toFixed(3)})`;
        mask.fill(o.path, 'evenodd');
        mask.restore();
      }
    };
    overlay(c.occupied, false);
    overlay(c.disputed, true);
    mask.restore();
    base.setTransform(1, 0, 0, 1, 0, 0);
    base.globalCompositeOperation = 'destination-in';
    base.drawImage(mask.canvas as CanvasImageSource, 0, 0);
    base.restore();
    lc.save();
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.drawImage(base.canvas as CanvasImageSource, 0, 0);
    lc.restore();
  }

  /** The line along one territory's edge, in the style its look gives it. Only the inner half of every stroke shows, so two neighbours show two lines side by side, each in its own colour. */
  private edge(ctx: CanvasRenderingContext2D, c: Paths, p: ScenePower, path: Path2D, pl: PowerLook, u: number, ink: string = toned(pl.colour, pl.lineTone)): void {
    if (pl.line === 'none' || pl.line === 'double') return;
    const w = pl.lineWidth * u;
    ctx.strokeStyle = ink;
    if (pl.line === 'ink') {
      this.inkPaths(c, p).forEach((part, i) => { ctx.lineWidth = 2 * w * INK[i]; ctx.stroke(part); });
      return;
    }
    ctx.lineWidth = 2 * w;
    if (pl.line === 'dashed') { ctx.lineCap = 'butt'; ctx.setLineDash([5 * w, 3.5 * w]); }
    else if (pl.line === 'dotted') ctx.setLineDash([0.01, 2.7 * w]);
    ctx.stroke(path);
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
  }

  /**
   * The lines, at full strength over the fills: light spilling outward from each border, then each
   * territory's edge in its own line style, sector lines, the edges of occupied and disputed ground,
   * spheres of influence, neutral zones, the outline round each alliance and the edge of known space.
   */
  drawLines(ctx: CanvasRenderingContext2D, view: View, scene: BorderScene, look: Look, colorOf: ColorOf, spare: Spare, part: LinePart = 'all'): void {
    if (look.get('territory.shown') === false) return; // (D6019) a look that does not draw the powers at all
    switch (look.kind('territory')) {
      // (D6005) Lines of light: each border a thin line with a soft light inside it and a bright hair along its very edge.
      case 'light': this.linesGlow(ctx, view, scene, look, colorOf, spare, part, look.num('territory.core')); break;
      // (D6009) Flat tints: the classic lines, which the look keeps thin and in each power's dark tone.
      // (D6011) Colour washes: the classic lines in the chart's ink, with a second fine line inside them where the look asks.
      case 'flat':
      case 'glow': this.linesGlow(ctx, view, scene, look, colorOf, spare, part); break;
      // (D6015) Hatched zones: the classic lines, thin and bright, with the bright hair and the screen's soft glow where the table's drawing asks for them.
      default: { const own = territoryOf(look); this.linesGlow(ctx, view, scene, look, colorOf, spare, part, own?.core ? own.core(look) : -1, own); }
    }
  }

  /** The lines of the classic looks (`territory.kind`: glow), as drawLines describes them. */
  private linesGlow(ctx: CanvasRenderingContext2D, view: View, scene: BorderScene, look: Look, colorOf: ColorOf, spare: Spare, part: LinePart, core = -1, own: TerritoryDrawing | null = null): void {
    const c = this.paths(view, scene), u = view.unit;
    const neutral = look.str('territory.neutral'), sphere = look.num('territory.sphere');
    // Lines are drawn lighter than the colour they edge on a dark map, and darker on a light one.
    const lift = luminance(look.str('background.colour')) > 0.35 ? -1 : 1;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Light spilling outward, only into space nobody holds: neighbours' colours never run into each
    // other. It lies under every line (and is a layer of an export of its own).
    if (part !== 'lines') for (const p of scene.powers) {
      const path = c.territory.get(p.id);
      if (!path) continue;
      const pl = look.power(p.id, p.color);
      if (!(pl.outer > 0)) continue;
      ctx.save();
      ctx.clip(c.outside, 'evenodd');
      const N = 6;
      ctx.strokeStyle = rgba(toned(pl.colour, pl.lineTone * 0.5), 1 - Math.pow(1 - Math.min(0.98, pl.outer), 1 / N));
      for (let i = 1; i <= N; i++) { ctx.lineWidth = 2 * pl.outerWidth * u * Math.pow(i / N, 1.6); ctx.stroke(path); }
      ctx.restore();
    }
    // (D6015) The soft, narrow glow of a lit screen: on both sides of every border, in the border's own tone.
    const bloom = own?.bloom ? own.bloom(look) : 0;
    if (part !== 'lines' && bloom > 0) for (const p of scene.powers) {
      const path = c.territory.get(p.id);
      if (!path) continue;
      const pl = look.power(p.id, p.color);
      if (pl.line === 'none') continue;
      const tone = toned(pl.colour, pl.lineTone);
      ctx.strokeStyle = rgba(tone, 0.1 * bloom); ctx.lineWidth = (2 * pl.lineWidth + 9) * u; ctx.stroke(path);
      ctx.strokeStyle = rgba(tone, 0.16 * bloom); ctx.lineWidth = (2 * pl.lineWidth + 4) * u; ctx.stroke(path);
    }
    if (part === 'glow') { ctx.restore(); return; }
    if (c.known) {
      ctx.strokeStyle = rgba(look.str('grid.textColour'), 0.55);
      ctx.lineWidth = 1.1 * u;
      ctx.setLineDash([1.5 * u, 5 * u]);
      ctx.stroke(c.known);
      ctx.setLineDash([]);
    }
    if (sphere > 0) for (const s of c.spheres) {
      ctx.strokeStyle = rgba(s.power ? look.power(s.power.id, s.power.color).colour : neutral, sphere);
      ctx.lineWidth = 1.3 * u;
      ctx.setLineDash([7 * u, 6 * u]);
      ctx.stroke(s.path);
      ctx.setLineDash([]);
    }
    c.strips.forEach((path) => {
      ctx.strokeStyle = rgba(neutral, 0.85);
      ctx.lineWidth = 1.1 * u;
      ctx.setLineDash([2 * u, 4 * u]);
      ctx.stroke(path);
      ctx.setLineDash([]);
    });
    scene.zones.forEach((z, i) => {
      ctx.strokeStyle = rgba(toned(look.tinted(z.color), 0.3 * lift), 0.9);
      ctx.lineWidth = 1.2 * u;
      ctx.setLineDash([2 * u, 4 * u]);
      ctx.stroke(c.zones[i]);
      ctx.setLineDash([]);
    });
    let doubles = false;
    for (const p of scene.powers) {
      const path = c.territory.get(p.id);
      if (!path) continue;
      const pl = look.power(p.id, p.color), bright = toned(pl.colour, 0.45 * lift);
      ctx.save();
      ctx.clip(path, 'evenodd');
      // Sector lines, thin and inside the territory.
      for (const s of c.sectors) {
        if (s.power !== p) continue;
        const own = scene.sectors.get(s.id)?.color;
        ctx.strokeStyle = rgba(own ? look.tinted(own) : bright, 0.55);
        ctx.lineWidth = 1 * u;
        ctx.setLineDash([5 * u, 4 * u]);
        ctx.stroke(s.path);
      }
      ctx.setLineDash([]);
      for (const o of [...c.occupied, ...c.disputed]) {
        if (o.power !== p) continue;
        ctx.strokeStyle = rgba(toned(colorOf(o.by) ?? neutral, 0.35 * lift), 0.9);
        ctx.lineWidth = 1.2 * u;
        ctx.stroke(o.path);
      }
      if (core >= 0 && pl.line !== 'none') {
        // (territory.kind: light) A soft light just inside the border, under the line.
        const N = 5, reach = Math.max(3, pl.lineWidth * 4.5) * u;
        ctx.strokeStyle = rgba(toned(pl.colour, pl.lineTone * 0.6), 0.5 / N);
        for (let i = 1; i <= N; i++) { ctx.lineWidth = 2 * reach * Math.pow(i / N, 1.5); ctx.stroke(path); }
      }
      this.edge(ctx, c, p, path, pl, u, own?.ink ? own.ink(look, pl) : undefined);
      if (core > 0 && pl.line !== 'none' && pl.line !== 'double') {
        // And a hair of nearly white along the very edge: the line reads as light, not as paint.
        ctx.strokeStyle = rgba(toned(pl.colour, Math.min(1, pl.lineTone + 0.42)), core);
        ctx.lineWidth = Math.max(1, 0.9 * pl.lineWidth * u);
        ctx.stroke(path);
      }
      ctx.restore();
      if (pl.line === 'double') doubles = true;
    }
    if (doubles) {
      // A double line is cut out of a broad one in a buffer of its own, so that nothing under it is cut away.
      const buf = spare(5);
      buf.lineJoin = 'round';
      for (const p of scene.powers) {
        const path = c.territory.get(p.id), pl = path ? look.power(p.id, p.color) : null;
        if (!path || !pl || pl.line !== 'double') continue;
        const w = pl.lineWidth * u;
        buf.save();
        buf.clip(path, 'evenodd');
        buf.strokeStyle = toned(pl.colour, pl.lineTone);
        buf.lineWidth = 2 * w * 2.9; buf.stroke(path);
        buf.globalCompositeOperation = 'destination-out';
        buf.strokeStyle = '#000';
        buf.lineWidth = 2 * w * 2.2; buf.stroke(path);
        buf.globalCompositeOperation = 'source-over';
        buf.strokeStyle = toned(pl.colour, pl.lineTone);
        buf.lineWidth = 2 * w * 1.15; buf.stroke(path);
        buf.restore();
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(buf.canvas as CanvasImageSource, 0, 0);
      ctx.restore();
    }
    if (own?.second && own.hasSecond?.(look)) {
      const buf = spare(5);
      for (const p of scene.powers) {
        const path = c.territory.get(p.id);
        if (path) own.second(buf, path, look.power(p.id, p.color), u, look);
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(buf.canvas as CanvasImageSource, 0, 0);
      ctx.restore();
    }
    scene.alliances.forEach((a, i) => {
      const bright = toned(look.tinted(a.color), 0.2 * lift);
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
  drawFillsMoving(lc: CanvasRenderingContext2D, view: View, motion: Motion, look: Look, colorOf: ColorOf, spare: Spare): void {
    if (look.get('territory.shown') === false) return; // (D6019) a look that does not draw the powers at all
    if (motion.between) return this.drawFills(lc, view, motion.between, look, colorOf, spare);
    this.drawFills(lc, view, motion.from, look, colorOf, spare);
    if (motion.style === 'fade') {
      const other = spare(1);
      this.drawFills(other, view, motion.to, look, colorOf, spare);
      dissolve(lc, other, motion.p);
      return;
    }
    const c = this.paths(view, motion.to), reached = this.reached(c.m, motion);
    lc.save();
    lc.clip(reached);
    wipe(lc);
    this.drawFills(lc, view, motion.to, look, colorOf, spare);
    if (motion.style === 'front') {
      // Behind the line the ground is freshly taken: hatched in its old owner's colour, thinning as the change completes.
      for (const part of this.changed(view, motion)) {
        const old = part.loser && part.winner ? colorOf(part.loser) : null;
        const hatch = old ? this.stripes(lc, old, view.unit, false, c.m) : null;
        if (!hatch) continue;
        lc.save();
        lc.clip(part.show, 'evenodd');
        if (part.less) lc.clip(outsideOf(part.less), 'evenodd');
        lc.globalAlpha = 0.7 * look.num('territory.hatch') * (1 - motion.p);
        lc.fillStyle = hatch;
        lc.fillRect(-1e5, -1e5, 2e5, 2e5);
        lc.restore();
      }
    }
    lc.restore();
  }

  /** The lines while a change is under way. */
  drawLinesMoving(ctx: CanvasRenderingContext2D, view: View, motion: Motion, look: Look, colorOf: ColorOf, spare: Spare, part: LinePart = 'all'): void {
    if (look.get('territory.shown') === false) return; // (D6019) a look that does not draw the powers at all
    if (motion.between) return this.drawLines(ctx, view, motion.between, look, colorOf, spare, part);
    const which = part;
    const one = spare(1);
    this.drawLines(one, view, motion.from, look, colorOf, spare, part);
    if (motion.style === 'fade') {
      const other = spare(2);
      this.drawLines(other, view, motion.to, look, colorOf, spare, part);
      dissolve(one, other, motion.p);
    } else {
      const c = this.paths(view, motion.to), reached = this.reached(c.m, motion);
      one.save();
      one.clip(reached);
      wipe(one);
      this.drawLines(one, view, motion.to, look, colorOf, spare, part);
      one.restore();
      // The moving edge itself: the swelling border of a bloom, or the bright line of a front.
      const [a, b] = this.frontLine(c.m, motion);
      const width = look.num('territory.lineWidth') * view.unit, glow = look.num('motion.frontGlow');
      const lift = luminance(look.str('background.colour')) > 0.35 ? -1 : 1;
      for (const part of this.changed(view, motion)) {
        const color = colorOf(part.winner ?? part.loser) ?? look.str('territory.neutral');
        one.save();
        one.clip(part.show, 'evenodd');
        if (part.less) one.clip(outsideOf(part.less), 'evenodd');
        one.lineCap = 'round';
        if (motion.style === 'front') {
          const edge = new Path2D();
          edge.moveTo(a[0], a[1]); edge.lineTo(b[0], b[1]);
          const bright = look.str('motion.frontColour') === 'one' ? look.str('motion.frontOne') : toned(color, 0.85 * lift);
          if (glow > 0 && which !== 'lines') {
            one.strokeStyle = rgba(bright, 0.5 * glow);
            one.lineWidth = width * 3.8;
            one.stroke(edge);
          }
          if (which !== 'glow') {
            one.strokeStyle = bright;
            one.lineWidth = width * 1.2;
            one.stroke(edge);
          }
        } else {
          if (which !== 'lines') {
            one.strokeStyle = rgba(toned(color, 0.45 * lift), 0.25);
            one.lineWidth = width * 2.5;
            one.stroke(reached);
          }
          if (which !== 'glow') {
            one.strokeStyle = toned(color, 0.45 * lift);
            one.lineWidth = width;
            one.stroke(reached);
          }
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
      ctx.strokeStyle = rgba(toned(p.color, 0.88), 0.95);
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
      ctx.strokeStyle = rgba(toned(color, 0.3), sel ? 0.9 : 0.45);
      ctx.lineWidth = (sel ? 1.6 : 1) * u;
      ctx.setLineDash(h.kind === 'push' ? [3 * u, 4 * u] : []);
      ctx.beginPath(); ctx.arc(x, y, h.radius * m.k, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // The grip: a diamond, with a plus for pull and a minus for push.
      const r = (sel ? 8 : 6.5) * u;
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
      ctx.fillStyle = 'rgba(8,10,18,0.85)';
      ctx.fill();
      ctx.strokeStyle = sel ? '#ffffff' : toned(color, 0.4);
      ctx.lineWidth = (sel ? 2 : 1.4) * u;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - r * 0.42, y); ctx.lineTo(x + r * 0.42, y);
      if (h.kind === 'pull') { ctx.moveTo(x, y - r * 0.42); ctx.lineTo(x, y + r * 0.42); }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The line a power's name follows across its territory (kept until the territory's shape changes). */
  private line(scene: BorderScene, p: ScenePower, curve: boolean): NameLine | null {
    const key = `${scene.key}|${p.id}|${curve ? 1 : 0}`;
    let hit = this.lines.get(key);
    if (hit === undefined) {
      hit = nameLine(p.territory, scene.result.h, curve);
      if (this.lines.size > 300) this.lines.clear();
      this.lines.set(key, hit);
    }
    return hit;
  }

  /** One power's territory as a shape on the flat picture of the map (null where it holds none). */
  territoryOf(view: View, scene: BorderScene, power: string): Path2D | null {
    return this.paths(view, scene).territory.get(power) ?? null;
  }

  /**
   * A matte: one power's territory, flat white on nothing, for grading that territory alone. While a
   * change is under way it follows the change as the fills do (dissolving, or growing with the front).
   */
  drawMatte(lc: CanvasRenderingContext2D, view: View, scene: BorderScene | null, motion: Motion | null, power: string, spare: Spare): void {
    const one = (g: CanvasRenderingContext2D, sc: BorderScene): void => {
      const path = this.paths(view, sc).territory.get(power);
      if (!path) return;
      g.fillStyle = '#ffffff';
      g.fill(path, 'evenodd');
    };
    if (!motion) { if (scene) one(lc, scene); return; }
    if (motion.between) { one(lc, motion.between); return; }
    one(lc, motion.from);
    if (motion.style === 'fade') {
      const other = spare(1);
      one(other, motion.to);
      dissolve(lc, other, motion.p);
      return;
    }
    const c = this.paths(view, motion.to);
    lc.save();
    lc.clip(this.reached(c.m, motion));
    wipe(lc);
    one(lc, motion.to);
    lc.restore();
  }

  /**
   * Names. Each power's is written across its territory: along the territory's long direction and
   * bent with it, as large as fits, its letters spread to span the ground, and moved aside from major
   * stars and capitals where it can be (`avoid`: their places in light-years). Then, as plain level
   * labels: sectors, neutral zones and alliances, and any power whose territory is too small to write in.
   * `naming`: a power whose name is being written, and may have none yet.
   */
  names(ctx: CanvasRenderingContext2D, view: View, scene: BorderScene, look: Look, avoid: Array<[number, number]> = [], naming: string | null = null): { curved: CurvedName[]; flat: BorderLabel[] } {
    if (look.get('territory.shown') === false && !naming) return { curved: [], flat: [] }; // (D6019)
    const m = mappingOf(view), u = view.unit, curved: CurvedName[] = [], flat: BorderLabel[] = [];
    if (!scene.settings.names) return { curved, flat };
    // (D6000) In 3D a name keeps to the line its territory has on the picture, its letters upright and as large as what is there looks.
    const deep = !!view.deep;
    const near = (p: [number, number]): number => (deep ? deepPoint(view, p[0], p[1], 0)?.[2] ?? 0 : 1);
    const at = (p: [number, number]): [number, number] => { if (!deep) return [m.tx + p[0] * m.k, m.ty - p[1] * m.k]; const q = deepPoint(view, p[0], p[1], 0); return q ? [q[0], q[1]] : [-1e5, -1e5]; };
    /** The largest size at which a name fits across a shape that is `depth` light-years deep at its middle. */
    const fit = (text: string, depth: number, max: number, min: number, k = 1): number => {
      const room = depth * m.k * k * 1.7;
      return Math.max(min * u, Math.min(max * u * k, room / Math.max(2, text.length * 0.56)));
    };
    const lift = luminance(look.str('background.colour')) > 0.35 ? -1 : 1;
    const font = fontCss(look.get('territory.nameFont')), small = fontCss(look.get('names.font'));
    const weight = Number(look.str('territory.nameWeight')) || 600, upper = look.str('territory.nameCase') === 'upper';
    const spacing = look.num('territory.nameSpacing'), tone = look.num('territory.nameTone'), opacity = look.num('territory.nameOpacity');
    const halo = look.str('background.colour'), haloWidth = look.num('territory.nameHalo'), curve = look.on('territory.nameCurve');
    const turn = deep ? 0 : (view.rotation * Math.PI) / 180;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const stars = deep ? [] : avoid.map(at);
    const tags = look.on('territory.nameTag');
    for (const p of scene.powers) {
      const called = p.name || (p.id === naming ? 'New power' : '');
      if (p.hidden || !p.territory.anchor || !called) continue;
      const pl = look.power(p.id, p.color);
      if (pl.name !== 'never' && tags) {
        // (D6015) A boxed tag: level, at one readable size, at the territory's anchor or a little beside it, clear of named stars.
        const kn = deep ? Math.max(0.7, Math.min(1.6, near(p.territory.anchor))) : 1;
        curved.push(powerTag(ctx, {
          id: p.id, text: upper ? called.toUpperCase() : called, at: at(p.territory.anchor), size: 13.5 * u * pl.nameSize * kn, family: font, weight, spacing: Math.min(spacing, 0.4),
          colour: toned(pl.colour, tone), opacity, panel: halo, panelAlpha: look.num('territory.tagPanel'), turn, u, stars,
          inside: deep ? undefined : (x, y) => depthAt(p.territory, scene.result.h, (x - m.tx) / m.k, -(y - m.ty) / m.k) > 0,
        }));
      } else if (pl.name !== 'never') {
        const text = upper ? called.toUpperCase() : called, colour = toned(pl.colour, tone);
        const flatLine = this.line(scene, p, curve), line = deep ? flatLine && lineInSight(flatLine, view, m.k) : flatLine;
        // (A line on the picture is measured in its pixels, y upwards; one on the map in light-years.)
        const M = deep ? { tx: 0, ty: 0, k: 1 } : m, kn = line && deep ? near(p.territory.anchor) : 1;
        const on = (q: [number, number]): [number, number] => [M.tx + q[0] * M.k, M.ty - q[1] * M.k];
        const chars = [...text];
        let done = false;
        if (line && chars.length > 1 && line.at.length > 2) {
          // Measure the letters once at a known size; everything else is proportion.
          ctx.font = `${weight} 100px ${font}`;
          const widths = chars.map((ch) => ctx.measureText(ch).width / 100);
          const sum = widths.reduce((a, b) => a + b, 0), gaps = chars.length - 1;
          const most = 46 * u * pl.nameSize * kn;
          let best: { size: number; from: number; to: number; length: number } | null = null;
          for (const share of [0.3, 0.42, 0.55, 0.7, 0.85]) {
            const sp = nameSpan(line, share), L = sp.length * M.k;
            const size = Math.min(most, 1.5 * sp.room * M.k, (0.9 * L) / (sum + spacing * gaps));
            if (!best || size > best.size * 1.03) best = { size, from: sp.from, to: sp.to, length: L };
          }
          // (starmap-104) A name bent along a small territory only when it can be read; else the plain label.
          if (best && best.size >= 13 * u) {
            const size = best.size;
            // Letters are spread to span the territory, up to a point.
            const natural = size * (sum + spacing * gaps);
            const wanted = Math.max(natural, Math.min(best.length * 0.62, size * (sum + (spacing + 1.1) * gaps)));
            const gap = (wanted - size * sum) / gaps;
            const middle = ((line.at[best.from] + line.at[best.to]) / 2) * M.k;
            const mid = pointAlong(line, middle / M.k);
            // Read from left to right as the picture is finally turned.
            const back = Math.cos(-mid.angle + turn) < 0;
            const place = (shift: number): CurvedName['glyphs'] => {
              const out: CurvedName['glyphs'] = [];
              let d = -wanted / 2;
              chars.forEach((ch, i) => {
                const w = widths[i] * size, centre = d + w / 2;
                const q = pointAlong(line, (middle + (back ? -centre : centre)) / M.k);
                const a = -q.angle + (back ? Math.PI : 0);
                const [sx, sy] = on([q.x, q.y]);
                out.push({ ch, x: sx - Math.sin(a) * shift, y: sy + Math.cos(a) * shift, angle: a });
                d += w + gap;
              });
              return out;
            };
            // Moved aside from major stars and capitals where that keeps it inside the territory.
            const covered = (glyphs: CurvedName['glyphs']): number => {
              let n = 0;
              for (const [sx, sy] of stars) if (glyphs.some((g) => Math.hypot(g.x - sx, g.y - sy) < size * 0.62)) n++;
              return n;
            };
            const inside = (glyphs: CurvedName['glyphs']): boolean => glyphs.every((g) => depthAt(p.territory, scene.result.h, (g.x - m.tx) / m.k, -(g.y - m.ty) / m.k) * m.k >= size * 0.42);
            let glyphs = place(0), least = stars.length ? covered(glyphs) : 0;
            if (least > 0) for (const shift of [0.55, -0.55, 1.1, -1.1]) {
              const tried = place(shift * size);
              if (!inside(tried)) continue;
              const n = covered(tried);
              if (n < least) { glyphs = tried; least = n; if (!n) break; }
            }
            const half = size * 0.5;
            const centre = glyphs[Math.floor(glyphs.length / 2)];
            curved.push({
              id: p.id, text, x: centre.x, y: centre.y, size, font: `${weight} ${size.toFixed(1)}px ${font}`, colour, opacity, halo, haloWidth, family: font, weight, spacing,
              glyphs, boxes: glyphs.map((g, i): Box => { const r = Math.max(half, (widths[i] * size) / 2) * 0.92; return [g.x - r, g.y - r, g.x + r, g.y + r]; }),
            });
            done = true;
          }
        }
        if (!done) {
          const [x, y] = at(p.territory.anchor);
          flat.push({ text, x, y, size: fit(text, p.territory.depth, 30 * pl.nameSize, 11, near(p.territory.anchor)), color: colour, spacing: Math.min(spacing, 0.2), major: true, font, weight, opacity, halo, haloWidth, id: p.id });
        }
      }
      for (const s of p.territory.sectors) {
        const sector = scene.sectors.get(s.id);
        if (!sector?.name || !s.anchor) continue;
        const [sx, sy] = at(s.anchor);
        flat.push({ text: sector.name, x: sx, y: sy, size: Math.max(9 * u, Math.min(15 * u, fit(sector.name, p.territory.depth * 0.5, 15, 9))), color: toned(look.tinted(sector.color), 0.55 * lift), light: true, font: small, halo });
      }
    }
    const quiet = toned(look.str('territory.neutral'), 0.45 * lift);
    for (const s of scene.strips) {
      if (!s.name || !s.anchor) continue;
      const [x, y] = at(s.anchor);
      flat.push({ text: s.name, x, y, size: Math.max(9 * u, Math.min(15 * u, s.depth * m.k * 1.5)), color: quiet, italic: true, light: true, font: small, halo });
    }
    for (const z of scene.zones) {
      if (!z.name || !z.anchor) continue;
      const [x, y] = at(z.anchor);
      flat.push({ text: z.name, x, y, size: fit(z.name, z.depth, 16, 9), color: toned(look.tinted(z.color), 0.6 * lift), italic: true, light: true, font: small, halo });
    }
    for (const a of scene.alliances) {
      if (!a.name || !a.top) continue;
      const [x, y] = at(a.top);
      flat.push({ text: a.name, x, y: y - 11 * u, size: 13 * u, color: toned(look.tinted(a.color), 0.35 * lift), light: true, font: small, halo });
    }
    return { curved, flat };
  }

  /** Write a name along its line, letter by letter. */
  drawCurved(ctx: CanvasRenderingContext2D, name: CurvedName): void {
    ctx.save();
    ctx.font = name.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (name.tag) drawTag(ctx, name.tag, name.opacity);
    ctx.globalAlpha = name.opacity;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    for (const pass of name.haloWidth > 0 ? [0, 1] : [1]) for (const g of name.glyphs) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      if (pass === 0) {
        ctx.strokeStyle = name.halo;
        ctx.lineWidth = Math.max(1.5, name.size * 0.3 * name.haloWidth);
        ctx.strokeText(g.ch, 0, 0);
      } else {
        ctx.fillStyle = name.colour;
        ctx.fillText(g.ch, 0, 0);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
