// The background and the grid of a star map, drawn from its look (see star-look/). Like the rest of the
// renderer nothing here is stored and nothing is random: clouds, dust and grain come from fixed
// arithmetic on the look's own numbers, so the same map, view and look give the same picture on every
// machine, in the preview and in every frame of an export.
import { drawBearingRings } from './star-bearings.ts';
import type { View } from './camera.ts';
import { lightYearsPerPixel, applyFloor, floorToScreen, floorReach, cornerReach, deepPoint } from './camera.ts';
import { leanOf } from './stars.ts';
import type { Written } from './star-depth.ts';
import { LY_PER_UNIT, planeToLonLat } from '../world-model/star-map.ts';
import type { Look } from '../star-look/look.ts';
import { rgbOf, rgba } from '../star-look/colour.ts';
import { fontCss } from '../star-look/fields.ts';

/** A whole number scrambled into a fraction from 0 to 1 (the same on every machine). */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Smooth noise from 0 to 1 over the plane (one lump per unit). */
function noise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Three sizes of lump laid over each other: cloud-like. */
function clouds(x: number, y: number, seed: number): number {
  return (noise(x, y, seed) * 4 + noise(x * 2.13 + 7.7, y * 2.13 - 3.1, seed + 1) * 2 + noise(x * 4.37 - 1.3, y * 4.37 + 9.2, seed + 2)) / 7;
}

/** The same in space (one lump per unit); on the plane z = 0 it is `noise` itself. */
function noise3(x: number, y: number, z: number, seed: number): number {
  const zi = Math.floor(z), fz = z - zi, sz = fz * fz * (3 - 2 * fz);
  const a = noise(x, y, seed + Math.imul(zi, 7919));
  return sz ? a + (noise(x, y, seed + Math.imul(zi + 1, 7919)) - a) * sz : a;
}
function clouds3(x: number, y: number, z: number, seed: number): number {
  return (noise3(x, y, z, seed) * 4 + noise3(x * 2.13 + 7.7, y * 2.13 - 3.1, z * 2.13, seed + 1) * 2 + noise3(x * 4.37 - 1.3, y * 4.37 + 9.2, z * 4.37, seed + 2)) / 7;
}

/**
 * (D6000) The sky of a map seen in 3D: which way each point of the picture looks. As wide as the camera sees with the
 * whole map in view; zooming in brings the sky nearer too, but far less than the map (as a sky far away would hardly be).
 */
function skyLens(view: View): { spread: number; way: (sx: number, sy: number) => [number, number, number] } {
  const d = view.deep!, spread = 1.33 * Math.pow(Math.max(1e-4, ((view.own.w / d.scale) * d.near) / 1.33), 0.4) / view.own.w;
  return { spread, way: (sx, sy) => {
    const a = (sx - view.cx) * spread, b = (view.cy - sy) * spread, l = 1 / Math.hypot(a, b, 1);
    return [(d.right[0] * a + d.up[0] * b - d.toward[0]) * l, (d.right[1] * a + d.up[1] * b - d.toward[1]) * l, (d.up[2] * b - d.toward[2]) * l];
  } };
}

/** The far stars of that sky: fixed directions, sizes and strengths, spread evenly over the whole of it. */
let farStars: Float32Array | null = null;
const FAR_STARS = 17000;
function theFarStars(): Float32Array {
  if (farStars) return farStars;
  const out = new Float32Array(FAR_STARS * 5), next = sequence(90210);
  for (let i = 0; i < FAR_STARS; i++) {
    const z = next() * 2 - 1, a = next() * Math.PI * 2, big = next(), bright = next(), r = Math.sqrt(1 - z * z);
    out.set([Math.cos(a) * r, Math.sin(a) * r, z, 0.45 + big * big * 1.05, 0.18 + bright * bright * 0.62], i * 5);
  }
  return (farStars = out);
}

/** A small seeded sequence of fractions, for scattering dust. */
function sequence(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

interface Kept { key: string; canvas: OffscreenCanvas }

export class StarBackdrop {
  private nebula: Kept | null = null;
  private grain: Kept | null = null;
  private dust: Kept | null = null;
  private dustPattern: { key: string; pattern: CanvasPattern | null } | null = null;

  /** The clouds over the part of the map in view, worked out small and laid on enlarged (they are soft, so nothing is lost). */
  private nebulaImage(view: View, look: Look, x0: number, y0: number, w: number, h: number, cols: number, rows: number): OffscreenCanvas {
    const [tx, ty] = view.projection.translate(), k = view.projection.scale() / LY_PER_UNIT;
    const size = Math.max(5, look.num('background.nebulaSize')), seed = Math.round(look.num('background.nebulaSeed'));
    const c1 = look.str('background.nebulaColour'), c2 = look.str('background.nebulaColour2'), amount = look.num('background.nebula');
    const key = `${tx}|${ty}|${k}|${x0}|${y0}|${w}|${h}|${size}|${seed}|${c1}|${c2}|${amount}`;
    if (this.nebula?.key === key) return this.nebula.canvas;
    const canvas = this.nebula?.canvas.width === cols && this.nebula.canvas.height === rows ? this.nebula.canvas : new OffscreenCanvas(cols, rows);
    const g = canvas.getContext('2d')!;
    const img = g.createImageData(cols, rows);
    const a = rgbOf(c1), b = rgbOf(c2);
    for (let j = 0, o = 0; j < rows; j++) {
      const ly = -((y0 + ((j + 0.5) / rows) * h) - ty) / k / size;
      for (let i = 0; i < cols; i++, o += 4) {
        const lx = ((x0 + ((i + 0.5) / cols) * w) - tx) / k / size;
        // How thick the cloud is here, and which of its two colours it leans to.
        const d = clouds(lx, ly, seed), t = clouds(lx * 0.6 + 31.4, ly * 0.6 - 12.9, seed + 11);
        let v = (d - 0.42) / 0.36;
        v = v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
        let m = (t - 0.35) / 0.3;
        m = m <= 0 ? 0 : m >= 1 ? 1 : m;
        img.data[o] = a[0] + (b[0] - a[0]) * m; img.data[o + 1] = a[1] + (b[1] - a[1]) * m; img.data[o + 2] = a[2] + (b[2] - a[2]) * m;
        img.data[o + 3] = 255 * v * amount * 0.85;
      }
    }
    g.putImageData(img, 0, 0);
    this.nebula = { key, canvas };
    return canvas;
  }

  /** (D6000) The clouds of a map seen in 3D: all round it, far away, so that they turn with the camera. Worked out small, as on the flat map. */
  private skyImage(view: View, look: Look, cols: number, rows: number): OffscreenCanvas {
    const d = view.deep!, size = Math.max(5, look.num('background.nebulaSize')), seed = Math.round(look.num('background.nebulaSeed'));
    const c1 = look.str('background.nebulaColour'), c2 = look.str('background.nebulaColour2'), amount = look.num('background.nebula');
    const key = `sky|${d.right}|${d.up}|${d.near}|${d.scale}|${view.cx}|${view.cy}|${view.width}x${view.height}|${cols}|${size}|${seed}|${c1}|${c2}|${amount}`;
    if (this.sky?.key === key) return this.sky.canvas;
    const canvas = this.sky?.canvas.width === cols && this.sky.canvas.height === rows ? this.sky.canvas : new OffscreenCanvas(cols, rows);
    const g = canvas.getContext('2d')!, img = g.createImageData(cols, rows), a = rgbOf(c1), b = rgbOf(c2), { way } = skyLens(view);
    // (As large on the picture as the flat map's clouds are when the whole map is in view.)
    const far = 150 / size;
    for (let j = 0, o = 0; j < rows; j++) for (let i = 0; i < cols; i++, o += 4) {
      const w = way(((i + 0.5) / cols) * view.width, ((j + 0.5) / rows) * view.height), x = w[0] * far, y = w[1] * far, z = (w[2] + 1) * far;
      let v = (clouds3(x, y, z, seed) - 0.42) / 0.36;
      v = v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
      if (!v) continue;
      let m = (clouds3(x * 0.6 + 31.4, y * 0.6 - 12.9, z * 0.6, seed + 11) - 0.35) / 0.3;
      m = m <= 0 ? 0 : m >= 1 ? 1 : m;
      img.data[o] = a[0] + (b[0] - a[0]) * m; img.data[o + 1] = a[1] + (b[1] - a[1]) * m; img.data[o + 2] = a[2] + (b[2] - a[2]) * m;
      img.data[o + 3] = 255 * v * amount * 0.85;
    }
    g.putImageData(img, 0, 0);
    this.sky = { key, canvas };
    return canvas;
  }

  /** (D6000) The far stars of a map seen in 3D, turning with the camera. */
  private drawFarStars(ctx: CanvasRenderingContext2D, view: View, colour: string, strength: number): void {
    const d = view.deep!, all = theFarStars(), { spread } = skyLens(view), u = view.unit, w = view.width, h = view.height;
    const f = 1 / spread, [rx, ry] = d.right, [ux, uy, uz] = d.up, [tx, ty, tz] = d.toward;
    // Those of like strength are drawn together.
    const LEVELS = 6, paths = Array.from({ length: LEVELS }, () => new Path2D());
    for (let i = 0; i < all.length; i += 5) {
      const x = all[i], y = all[i + 1], z = all[i + 2], deep = -(x * tx + y * ty + z * tz);
      if (deep < 0.2) continue;
      const sx = view.cx + ((x * rx + y * ry) / deep) * f, sy = view.cy - ((x * ux + y * uy + z * uz) / deep) * f;
      if (sx < -2 || sy < -2 || sx > w + 2 || sy > h + 2) continue;
      const r = Math.max(0.4, all[i + 3] * u), p = paths[Math.min(LEVELS - 1, Math.floor(((all[i + 4] - 0.18) / 0.62) * LEVELS))];
      p.moveTo(sx + r, sy); p.arc(sx, sy, r, 0, Math.PI * 2);
    }
    paths.forEach((p, i) => { ctx.fillStyle = rgba(colour, (0.18 + ((i + 0.5) / LEVELS) * 0.62) * strength); ctx.fill(p); });
  }
  private sky: Kept | null = null;

  /** One tile of dust: a scatter of faint far-off stars, repeated across the picture. */
  private dustTile(unit: number, colour: string): OffscreenCanvas {
    const size = Math.max(64, Math.round(640 * unit));
    const key = `${size}|${colour}`;
    if (this.dust?.key === key) return this.dust.canvas;
    const canvas = new OffscreenCanvas(size, size);
    const g = canvas.getContext('2d')!;
    const next = sequence(90210);
    const s = size / 640;
    for (let i = 0; i < 230; i++) {
      const x = next() * size, y = next() * size, big = next(), bright = next();
      const r = (0.45 + big * big * 1.05) * s;
      g.fillStyle = rgba(colour, 0.18 + bright * bright * 0.62);
      // Drawn again across each edge it touches, so the tile repeats without a seam.
      for (const ox of [0, x < 3 * s ? size : x > size - 3 * s ? -size : NaN]) for (const oy of [0, y < 3 * s ? size : y > size - 3 * s ? -size : NaN]) {
        if (Number.isNaN(ox) || Number.isNaN(oy)) continue;
        g.beginPath(); g.arc(x + ox, y + oy, Math.max(0.4, r), 0, Math.PI * 2); g.fill();
      }
    }
    this.dust = { key, canvas };
    this.dustPattern = null;
    return canvas;
  }

  /** The blotches of old paper, fixed to the frame. */
  private grainImage(w: number, h: number, colour: string): OffscreenCanvas {
    const cols = 480, rows = Math.max(8, Math.round((cols * h) / w));
    const key = `${cols}x${rows}|${colour}`;
    if (this.grain?.key === key) return this.grain.canvas;
    const canvas = new OffscreenCanvas(cols, rows);
    const g = canvas.getContext('2d')!;
    const img = g.createImageData(cols, rows);
    const c = rgbOf(colour);
    for (let j = 0, o = 0; j < rows; j++) for (let i = 0; i < cols; i++, o += 4) {
      const blot = clouds(i / 85, j / 85, 501), fibre = noise(i / 26, j / 1.6, 733), speck = noise(i / 1.3, j / 1.3, 911);
      const v = Math.max(0, blot - 0.38) * 1.5 + Math.max(0, fibre - 0.66) * 0.22 + Math.max(0, speck - 0.8) * 0.5;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2];
      img.data[o + 3] = Math.min(255, 255 * v * 0.5);
    }
    g.putImageData(img, 0, 0);
    this.grain = { key, canvas };
    return canvas;
  }

  /**
   * The background of a star map: space fills the frame, whatever the camera does. Drawn with the
   * view's rotation already applied; `frame` is the canvas as it was before that (for what belongs to
   * the frame and never turns).
   */
  draw(ctx: CanvasRenderingContext2D, view: View, look: Look, frame?: DOMMatrix, parts: { base: boolean; nebula: boolean } = { base: true, nebula: true }): void {
    // (D666) Light and shade belong to the camera's own frame: where more of the map shows round it, they go on as at its edge.
    const u = view.unit, cx = view.cx, cy = view.cy, own = view.own, reach = Math.hypot(own.w, own.h) / 2;
    const far = view.width + view.height;
    const middle = look.str('background.colour'), edge = look.str('background.edge');
    ctx.save();
    // The colour of space is one layer of an export; what lies over it (clouds, dust, grain, corners, scan lines) is the next.
    if (parts.base) {
      if (middle === edge) ctx.fillStyle = middle;
      else {
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach);
        grad.addColorStop(0, middle);
        grad.addColorStop(1, edge);
        ctx.fillStyle = grad;
      }
      ctx.fillRect(-far, -far, view.width + 2 * far, view.height + 2 * far);
    }
    if (!parts.nebula) { ctx.restore(); return; }

    // Clouds belong to the map: they move, turn and grow with it.
    // (D6000) In 3D the sky is all round the map and turns with the camera; it takes over from the flat one as the map is laid back.
    const deep = view.deep ? Math.min(1, view.deep.near * 600) : 0;
    if (deep) {
      ctx.save();
      if (frame) ctx.setTransform(frame);
      if (look.num('background.nebula') > 0) {
        ctx.globalAlpha = deep; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(this.skyImage(view, look, 128, Math.max(8, Math.round((128 * view.height) / view.width))), 0, 0, view.width, view.height);
        ctx.globalAlpha = 1;
      }
      if (look.num('background.dust') > 0) this.drawFarStars(ctx, view, look.str('background.dustColour'), Math.min(1, look.num('background.dust') * 1.6) * deep);
      ctx.restore();
    }
    if (look.num('background.nebula') > 0 && deep < 1) {
      ctx.globalAlpha = 1 - deep;
      const turned = !!view.rotation, all = cornerReach(view);
      const f = turned ? { x: cx - reach, y: cy - reach, w: 2 * reach, h: 2 * reach } : own;
      const [a0, b0, a1, b1] = turned ? [cx - all, cy - all, cx + all, cy + all] : [0, 0, view.width, view.height];
      // (Worked out at the same points of the map however much of it shows round the frame.)
      const sx = f.w / 224, sy = f.h / Math.max(8, Math.round((224 * f.h) / f.w));
      const i0 = Math.floor((a0 - f.x) / sx + 1e-6), i1 = Math.ceil((a1 - f.x) / sx - 1e-6), j0 = Math.floor((b0 - f.y) / sy + 1e-6), j1 = Math.ceil((b1 - f.y) / sy - 1e-6);
      const x0 = f.x + i0 * sx, y0 = f.y + j0 * sy, w = (i1 - i0) * sx, h = (j1 - j0) * sy;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.nebulaImage(view, look, x0, y0, w, h, i1 - i0, j1 - j0), x0, y0, w, h);
      ctx.globalAlpha = 1;
    }

    // Dust is far behind the map: it slides a third as fast when the camera moves, and does not grow when it zooms.
    const dust = look.num('background.dust');
    if (dust > 0 && deep < 1) {
      const tile = this.dustTile(u, look.str('background.dustColour'));
      const pk = `${this.dust!.key}`;
      if (!this.dustPattern || this.dustPattern.key !== pk) this.dustPattern = { key: pk, pattern: ctx.createPattern(tile, 'repeat') };
      const p = this.dustPattern.pattern;
      if (p) {
        const [tx, ty] = view.projection.translate();
        const wrap = (v: number): number => ((v % tile.width) + tile.width) % tile.width;
        p.setTransform(new DOMMatrix().translate(wrap((tx - cx) * 0.3 + cx), wrap((ty - cy) * 0.3 + cy)));
        ctx.globalAlpha = Math.min(1, dust * 1.6) * (1 - deep);
        ctx.fillStyle = p;
        ctx.fillRect(-far, -far, view.width + 2 * far, view.height + 2 * far);
        ctx.globalAlpha = 1;
      }
    }

    // What follows belongs to the frame, not to the map: it stays still when the camera turns.
    if (frame) ctx.setTransform(frame); else ctx.setTransform(1, 0, 0, 1, 0, 0);
    const grain = look.num('background.grain');
    if (grain > 0) {
      ctx.globalAlpha = grain;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      // (Round the frame the paper goes on as its own mirror, so that no seam shows.)
      const paper = this.grainImage(own.w, own.h, look.str('background.cornerColour'));
      for (let i = Math.floor(-own.x / own.w); own.x + i * own.w < view.width; i++) for (let j = Math.floor(-own.y / own.h); own.y + j * own.h < view.height; j++) {
        const fx = i % 2 ? -1 : 1, fy = j % 2 ? -1 : 1;
        ctx.save();
        ctx.translate(own.x + (i + (fx < 0 ? 1 : 0)) * own.w, own.y + (j + (fy < 0 ? 1 : 0)) * own.h);
        ctx.scale(fx, fy);
        ctx.drawImage(paper, 0, 0, own.w, own.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    const corners = look.num('background.corners');
    if (corners > 0) {
      const c = look.str('background.cornerColour');
      const grad = ctx.createRadialGradient(cx, cy, reach * 0.42, cx, cy, reach);
      grad.addColorStop(0, rgba(c, 0));
      grad.addColorStop(0.55, rgba(c, corners * 0.32));
      grad.addColorStop(1, rgba(c, corners));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, view.width, view.height);
    }
    const scan = look.num('background.scan');
    if (scan > 0) {
      const step = Math.max(2, Math.round(4 * u));
      ctx.fillStyle = rgba('#000000', scan * 0.45);
      for (let y = (own.y % step) - (own.y > 0 ? step : 0); y < view.height; y += step) ctx.fillRect(0, y, view.width, Math.max(1, Math.floor(step / 2)));
      ctx.fillStyle = rgba(look.str('grid.colour'), scan * 0.05);
      ctx.fillRect(0, 0, view.width, view.height);
    }
    ctx.restore();
  }
}

const GRID_STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];

function dashOf(kind: string, u: number): number[] {
  return kind === 'dashed' ? [7 * u, 5 * u] : kind === 'dotted' ? [1.2 * u, 4.5 * u] : [];
}

/** A, B … Z, AA, AB … for the columns of a square grid. */
export function columnName(i: number): string {
  let s = '';
  for (let n = i; n >= 0; n = Math.floor(n / 26) - 1) s = String.fromCharCode(65 + (n % 26)) + s;
  return s;
}

/**
 * The grid of a star map: rings of equal distance from its centre with spokes every 30°, or a grid of
 * squares or hexagons that ends at the edge of the map. With `galactic` (a map of the real stars) the
 * direction of the galactic centre is marked beyond the edge: `towards` is that direction on the map
 * ([right, up]; the top unless the map has been turned).
 */
export function drawStarGrid(ctx: CanvasRenderingContext2D, view: View, radiusLy: number, look: Look, galactic = false, towards: [number, number] | null = [0, 1], avoid: Array<[number, number, number?]> = [], written: Written[] | null = null, /** (D6020) Labels the figures of bearing rings give way to (star-bearings.ts). */ taken: ReadonlyArray<[number, number, number, number]> | null = null): void {
  const u = view.unit;
  const pxPerLy = 1 / lightYearsPerPixel(view);
  const o = view.projection([0, 0]);
  if (!o) return;
  const fixed = Number(look.str('grid.step'));
  const step = fixed > 0 ? fixed : GRID_STEPS.find((s) => s * pxPerLy >= 70 * u) ?? 50;
  // How far from the middle of the frame the map can show (further when it is laid back).
  const cx = view.cx, cy = view.cy, half = floorReach(view);
  const d = Math.hypot(o[0] - cx, o[1] - cy);
  const kind = look.str('grid.kind'), wide = look.num('grid.width'), labels = look.on('grid.labels');
  // (D6015) Rings with bearings: a drawing of its own (star-bearings.ts).
  if (kind === 'bearings') { drawBearingRings(ctx, view, radiusLy, look, towards, avoid, written, taken); return; }
  const edge = radiusLy * pxPerLy;
  // A fixed spacing that would crowd the picture at this zoom is thinned to every 2nd, 5th, 10th… line.
  const gap = step * ([1, 2, 5, 10, 20, 50, 100, 200].find((m) => step * m * pxPerLy >= 9 * u) ?? 500);
  ctx.save();
  ctx.strokeStyle = rgba(look.str('grid.colour'), look.num('grid.opacity'));
  ctx.fillStyle = rgba(look.str('grid.textColour'), Math.min(1, look.num('grid.opacity') * 3.6 + 0.12));
  ctx.font = `${(14 * u).toFixed(1)}px ${fontCss(look.get('grid.font'))}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.setLineDash(dashOf(look.str('grid.dash'), u));
  const text = (ly: number): string => `${Number(ly.toFixed(1))} ly`;
  // (D6000) What is written on the grid of a map seen in 3D is kept back, to stand upright there.
  const write = (t: string, x: number, y: number): void => {
    if (!written) { ctx.fillText(t, x, y); return; }
    const { font, fillStyle, textAlign, textBaseline } = ctx;
    written.push({ x, y, draw: (g) => { g.font = font; g.fillStyle = fillStyle; g.textAlign = textAlign; g.textBaseline = textBaseline; g.fillText(t, 0, 0); } });
  };

  if (kind === 'rings') {
    const n = Math.max(1, Math.floor(radiusLy / gap + 1e-9));
    for (let i = 1; i <= n; i++) {
      const ly = i * gap, r = ly * pxPerLy;
      if (Math.abs(d - r) > half) continue; // this ring does not cross the frame
      const major = Math.abs(ly / (gap * 5) - Math.round(ly / (gap * 5))) < 1e-6;
      ctx.lineWidth = (major ? 1.4 : 0.9) * wide * u;
      ctx.beginPath(); ctx.arc(o[0], o[1], r, 0, Math.PI * 2); ctx.stroke();
      if (labels && (major || gap >= 10)) {
        // (starmap-105) Round the ring to where no star (and its name, to its right) is under the label.
        const t = text(ly), tw = ctx.measureText(t).width, h = 14 * u;
        const free = (x: number, y: number) => !avoid.some(([sx, sy]) => sx > x - 70 * u && sx < x + tw + 6 * u && sy > y - h - 8 * u && sy < y + 8 * u);
        let at: [number, number] = [o[0] + 4 * u, o[1] - r - 2 * u];
        for (const deg of [0, 25, -25, 50, -50, 75, -75, 180]) {
          const a = (deg * Math.PI) / 180, x = o[0] + r * Math.sin(a) + 4 * u, y = o[1] - r * Math.cos(a) - 2 * u;
          if (free(x, y)) { at = [x, y]; break; }
        }
        write(t, at[0], at[1]);
      }
    }
    if (look.on('grid.spokes')) {
      ctx.lineWidth = 0.9 * wide * u;
      ctx.beginPath();
      for (let a = 0; a < 360; a += 30) {
        const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
        ctx.moveTo(o[0] + c * gap * pxPerLy, o[1] + s * gap * pxPerLy);
        ctx.lineTo(o[0] + c * edge, o[1] + s * edge);
      }
      ctx.stroke();
    }
  } else {
    // Squares and hexagons stop at the edge of the map.
    ctx.save();
    ctx.beginPath(); ctx.arc(o[0], o[1], edge, 0, Math.PI * 2); ctx.clip();
    ctx.lineWidth = 0.9 * wide * u;
    const s = gap * pxPerLy;
    // Only what the frame can show (the frame may be turned, so measure from its middle).
    const x0 = Math.max(-edge, cx - half - o[0]), x1 = Math.min(edge, cx + half - o[0]), y0 = Math.max(-edge, cy - half - o[1]), y1 = Math.min(edge, cy + half - o[1]);
    ctx.beginPath();
    if (kind === 'square') {
      for (let i = Math.ceil(x0 / s); i <= Math.floor(x1 / s); i++) { ctx.moveTo(o[0] + i * s, o[1] + y0); ctx.lineTo(o[0] + i * s, o[1] + y1); }
      for (let j = Math.ceil(y0 / s); j <= Math.floor(y1 / s); j++) { ctx.moveTo(o[0] + x0, o[1] + j * s); ctx.lineTo(o[0] + x1, o[1] + j * s); }
    } else {
      // Flat-topped hexagons `gap` light-years across (side to side); three sides of each draw the whole mesh.
      const a = s / Math.sqrt(3), colW = 1.5 * a;
      for (let i = Math.floor(x0 / colW) - 1; i <= Math.ceil(x1 / colW) + 1; i++) {
        const shift = (((i % 2) + 2) % 2) * (s / 2);
        for (let j = Math.floor((y0 - shift) / s) - 1; j <= Math.ceil((y1 - shift) / s) + 1; j++) {
          const hx = o[0] + i * colW, hy = o[1] + j * s + shift;
          ctx.moveTo(hx - a, hy); ctx.lineTo(hx - a / 2, hy - s / 2); ctx.lineTo(hx + a / 2, hy - s / 2); ctx.lineTo(hx + a, hy);
        }
      }
    }
    ctx.stroke();
    ctx.restore();
    if (labels && kind === 'square' && s >= 34 * u) {
      // Columns are lettered and rows numbered from the top left corner of the map.
      const n = Math.ceil(radiusLy / gap);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${(12 * u).toFixed(1)}px ${fontCss(look.get('grid.font'))}`;
      for (let i = Math.ceil(x0 / s - 0.5); i <= Math.floor(x1 / s - 0.5); i++) {
        const mx = (i + 0.5) * s, top = -Math.sqrt(Math.max(0, edge * edge - mx * mx));
        if (i + n < 0 || i + n >= 2 * n) continue;
        write(columnName(i + n), o[0] + mx, o[1] + Math.max(top, y0) + 10 * u);
      }
      for (let j = Math.ceil(y0 / s - 0.5); j <= Math.floor(y1 / s - 0.5); j++) {
        const my = (j + 0.5) * s, left = -Math.sqrt(Math.max(0, edge * edge - my * my));
        if (j + n < 0 || j + n >= 2 * n) continue;
        write(String(j + n + 1), o[0] + Math.max(left, x0) + 12 * u, o[1] + my);
      }
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.font = `${(14 * u).toFixed(1)}px ${fontCss(look.get('grid.font'))}`;
    }
  }
  // Sector names: in every square or hexagon (C4), or in every piece between two rings and two spokes (B 3).
  if (look.on('grid.sectors')) {
    const sz = 12 * u * look.num('grid.sectorSize');
    ctx.save();
    ctx.fillStyle = rgba(look.str('grid.textColour'), look.num('grid.sectorOpacity'));
    ctx.font = `600 ${sz.toFixed(1)}px ${fontCss(look.get('grid.font'))}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const s = gap * pxPerLy, n = Math.ceil(radiusLy / gap);
    const inFrame = (x: number, y: number): boolean => Math.hypot(o[0] + x - cx, o[1] + y - cy) <= half + s && Math.hypot(x, y) <= edge;
    if (kind === 'rings' && s >= 26 * u) {
      for (let k = 1; k <= Math.max(1, Math.floor(radiusLy / gap + 1e-9)); k++) {
        const r = (k - 0.5) * s;
        for (let m = 0; m < 12; m++) {
          const a = ((-90 + 15 + 30 * m) * Math.PI) / 180, x = Math.cos(a) * r, y = Math.sin(a) * r;
          if (k === 1 && m % 3) continue; // the smallest ring is too narrow for twelve names
          if (inFrame(x, y)) write(`${columnName(k - 1)} ${m + 1}`, o[0] + x, o[1] + y);
        }
      }
    } else if (kind === 'square' && s >= 40 * u) {
      const x0 = Math.max(-edge, cx - half - o[0]), x1 = Math.min(edge, cx + half - o[0]), y0 = Math.max(-edge, cy - half - o[1]), y1 = Math.min(edge, cy + half - o[1]);
      for (let i = Math.floor(x0 / s); i <= Math.ceil(x1 / s); i++) for (let j = Math.floor(y0 / s); j <= Math.ceil(y1 / s); j++) {
        const x = (i + 0.5) * s, y = (j + 0.5) * s;
        if (i + n < 0 || i + n >= 2 * n || j + n < 0 || j + n >= 2 * n || !inFrame(x, y)) continue;
        write(`${columnName(i + n)}${j + n + 1}`, o[0] + x, o[1] + y);
      }
    } else if (kind === 'hex' && s >= 40 * u) {
      const a = s / Math.sqrt(3), colW = 1.5 * a, cols = Math.ceil(edge / colW) + 1;
      const x0 = Math.max(-edge, cx - half - o[0]), x1 = Math.min(edge, cx + half - o[0]), y0 = Math.max(-edge, cy - half - o[1]), y1 = Math.min(edge, cy + half - o[1]);
      for (let i = Math.floor(x0 / colW) - 1; i <= Math.ceil(x1 / colW) + 1; i++) {
        const shift = (((i % 2) + 2) % 2) * (s / 2);
        for (let j = Math.floor((y0 - shift) / s) - 1; j <= Math.ceil((y1 - shift) / s) + 1; j++) {
          const x = i * colW, y = j * s + shift;
          if (i + cols < 0 || !inFrame(x, y)) continue;
          write(`${columnName(i + cols)}${j + n + 1}`, o[0] + x, o[1] + y);
        }
      }
    }
    ctx.restore();
  }
  // The edge of the map itself, wherever the last line falls.
  if (look.on('grid.edge') && Math.abs(d - edge) <= half) {
    ctx.lineWidth = 1.6 * wide * u;
    ctx.beginPath(); ctx.arc(o[0], o[1], edge, 0, Math.PI * 2); ctx.stroke();
    if (labels) write(text(radiusLy), o[0] + 4 * u, o[1] - edge - 2 * u);
  }
  if (galactic && towards && look.on('grid.compass')) {
    // Beyond the edge on the side of the galactic centre, the arrow pointing outwards.
    const [lon, lat] = planeToLonLat(towards[0] * radiusLy, towards[1] * radiusLy);
    const far = view.projection([lon, lat]);
    const a = far ? Math.atan2(far[1] - o[1], far[0] - o[0]) : -Math.PI / 2;
    ctx.save();
    ctx.textAlign = 'center';
    if (written) write('galactic centre', o[0] + Math.cos(a) * (edge + 24 * u), o[1] + Math.sin(a) * (edge + 24 * u));
    else {
      ctx.translate(o[0] + Math.cos(a) * (edge + 24 * u), o[1] + Math.sin(a) * (edge + 24 * u));
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText('▲ galactic centre', 0, 0);
    }
    ctx.restore();
  }
  ctx.restore();
}

/**
 * The table of the tilt view: the whole map as a faint disc, so the eye has a surface for the stars
 * to stand over and hang under. It fades in over the first few degrees of tilt. Drawn as part of the
 * flat picture (the canvas is set with applyFloor).
 */
export function drawTable(ctx: CanvasRenderingContext2D, view: View, radiusLy: number, look: Look, lean = leanOf(view)): void {
  const strength = look.num('depth.floor') * lean;
  const o = view.projection([0, 0]);
  if (!(strength > 0) || !o) return;
  const r = radiusLy / lightYearsPerPixel(view), colour = look.str('grid.colour');
  ctx.save();
  const grad = ctx.createRadialGradient(o[0], o[1], 0, o[0], o[1], r);
  grad.addColorStop(0, rgba(colour, 0.05 * strength));
  grad.addColorStop(0.8, rgba(colour, 0.09 * strength));
  grad.addColorStop(1, rgba(colour, 0.16 * strength));
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(o[0], o[1], r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgba(colour, 0.55 * strength);
  ctx.lineWidth = 1.6 * view.unit;
  ctx.stroke();
  ctx.restore();
}

/**
 * The top and bottom of the map's layer in the tilt view: two faint outlines of the map, one above
 * the table and one below (broken), joined by four posts. Drawn straight on the frame.
 */
export function drawLayerEdges(ctx: CanvasRenderingContext2D, view: View, cfg: { radiusLy: number; slabHeight: number; slabReach: number }, look: Look): void {
  const lean = leanOf(view);
  const o = view.projection([0, 0]);
  if (!(lean > 0) || !o) return;
  const u = view.unit, r = cfg.radiusLy / lightYearsPerPixel(view);
  const colour = look.str('depth.stalkColour'), alpha = 0.5 * lean * Math.max(0.4, look.num('depth.stalkOpacity'));
  const top = cfg.slabHeight + cfg.slabReach, bottom = cfg.slabHeight - cfg.slabReach;
  ctx.save();
  ctx.strokeStyle = rgba(colour, alpha);
  ctx.lineWidth = 1.2 * u;
  if (view.deep) {
    // (D6000) In 3D: the same two outlines and posts, seen in perspective.
    const at = (a: number, h: number): [number, number] | null => { const q = deepPoint(view, cfg.radiusLy * Math.cos(a), cfg.radiusLy * Math.sin(a), h); return q && [q[0], q[1]]; };
    for (const h of [top, bottom]) {
      ctx.setLineDash(h === bottom ? [6 * u, 5 * u] : []);
      ctx.beginPath();
      let down = false;
      for (let i = 0; i <= 120; i++) { const q = at((i * Math.PI) / 60, h); if (!q) { down = false; continue; } if (down) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); down = true; }
      ctx.stroke();
    }
    ctx.setLineDash([2 * u, 4 * u]);
    for (let i = 0; i < 4; i++) { const p = at((i * Math.PI) / 2, top), q = at((i * Math.PI) / 2, bottom); if (p && q) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } }
    ctx.restore();
    return;
  }
  for (const h of [top, bottom]) {
    ctx.save();
    ctx.translate(0, -h * view.rise);
    applyFloor(ctx, view);
    ctx.beginPath(); ctx.arc(o[0], o[1], r, 0, Math.PI * 2);
    ctx.restore();
    ctx.setLineDash(h === bottom ? [6 * u, 5 * u] : []);
    ctx.stroke();
  }
  // Posts at the left and right ends of the table, where they never cross it.
  ctx.setLineDash([2 * u, 4 * u]);
  const c = floorToScreen(view, o[0], o[1]);
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(c[0] + side * r, c[1] - top * view.rise); ctx.lineTo(c[0] + side * r, c[1] - bottom * view.rise); ctx.stroke();
  }
  ctx.restore();
}
