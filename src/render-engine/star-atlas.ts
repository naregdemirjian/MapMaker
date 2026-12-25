// (D6009) The template "Atlas": the drawings of a political atlas plate, made for one purpose: who holds what,
// read at a glance. Paper with a fine tooth (`space.kind: paper`), each power a flat tint with a deeper band along
// the inside of its border (`territory.kind: flat`), stars as ink signs in a few sizes (`stars.kind: signs`), and a
// frame of two fine lines that carries the letters and numbers of the map's index squares (`frame.kind: atlas`).
// Each drawing is asked for where its part is drawn (stars.ts, star-borders.ts, star-routes.ts,
// star-map-renderer.ts); a look may choose any of them by itself. Nothing here is stored and nothing is random.
import type { View } from './camera.ts';
import { lightYearsPerPixel, floorReach } from './camera.ts';
import type { Written } from './star-depth.ts';
import type { Star, StarScene } from '../world-model/stars.ts';
import type { StarMapSettings } from '../world-model/star-map.ts';
import type { Look, PowerLook, StarLook } from '../star-look/look.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba, toned } from '../star-look/colour.ts';
import { indexStep, indexHalf, indexMarks, indexLetters, signStep } from '../star-look/atlas-index.ts';
import { frameRoomOf } from '../star-look/frame-room.ts';
import { lot } from '../star-look/chart-marks.ts';
import { inSlab, starColour, drawSymbol, type Placed, type StarMarks } from './stars.ts';

// ---------------------------------------------------------------- paper

/** A whole number scrambled into a fraction from 0 to 1 (the same on every machine). */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const TOOTH = 256;
let toothTile: OffscreenCanvas | null = null;
const toothPatterns = new WeakMap<object, CanvasPattern | null>();

/**
 * The tooth of the paper as a tile that repeats without a seam: specks a point or two across, lighter and darker
 * than the sheet, and nothing larger (a larger unevenness would show the tile repeating).
 */
function theTooth(): OffscreenCanvas {
  if (toothTile) return toothTile;
  const N = TOOTH, c = new OffscreenCanvas(N, N), g = c.getContext('2d')!, img = g.createImageData(N, N);
  // (Lumps on a grid that wraps round the tile, so the tile's edges meet.)
  const lump = (x: number, y: number, cell: number, seed: number): number => {
    const n = N / cell, gx = x / cell, gy = y / cell, xi = Math.floor(gx), yi = Math.floor(gy), fx = gx - xi, fy = gy - yi;
    const at = (i: number, j: number): number => hash(((i % n) + n) % n, ((j % n) + n) % n, seed);
    const a = at(xi, yi), b = at(xi + 1, yi), cc = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * fx + (cc - a) * fy + (a - b - cc + d) * fx * fy;
  };
  for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) {
    const v = (hash(x, y, 11) - 0.5) * 0.9 + (lump(x, y, 2, 23) - 0.5) * 0.8;
    const dark = v < 0;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = dark ? 60 : 255;
    img.data[o + 3] = Math.min(255, Math.abs(v) * (dark ? 70 : 110));
  }
  g.putImageData(img, 0, 0);
  return (toothTile = c);
}

/**
 * The tooth of the paper, over the paper's own colour (which the classic background has drawn: its colours, corners
 * and grain all apply to paper too). It belongs to the sheet, not to the map: it stays still when the camera moves.
 * Drawn in the frame as it was handed over.
 */
export function drawPaperTooth(ctx: CanvasRenderingContext2D, view: View, look: Look, frame: DOMMatrix | undefined): void {
  const tooth = look.num('paper.tooth');
  if (!(tooth > 0)) return;
  let p = toothPatterns.get(ctx.canvas);
  if (p === undefined) { p = ctx.createPattern(theTooth(), 'repeat'); toothPatterns.set(ctx.canvas, p); }
  if (!p) return;
  const k = Math.max(0.25, view.unit * 1.5 * look.num('paper.toothSize'));
  ctx.save();
  if (frame) ctx.setTransform(frame); else ctx.setTransform(1, 0, 0, 1, 0, 0);
  // (Measured from the camera's own frame, so that it lies the same however much of the map shows round it.)
  p.setTransform(new DOMMatrix().translate(view.own.x, view.own.y).scale(k));
  ctx.globalAlpha = Math.min(1, tooth);
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = p;
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.restore();
}

// ---------------------------------------------------------------- territory: the band of a flat tint

/**
 * The deeper band along the inside of a border, laid into the picture of how strongly a territory is coloured
 * (see `StarBorderPainter.fillsGlow`; the buffer is clipped to the territory, so only the inner half of each stroke
 * shows). A crisp band `bandWidth` wide; with `bandSoft` its inner edge fades into the tint over that share of it.
 */
export function flatBand(mask: CanvasRenderingContext2D, path: Path2D, pl: PowerLook, u: number): void {
  if (!(pl.band > 0)) return;
  const w = pl.bandWidth * u, soft = Math.max(0, Math.min(1, pl.bandSoft));
  const N = soft > 0.02 ? 6 : 1;
  mask.strokeStyle = `rgba(0,0,0,${(pl.band / N).toFixed(4)})`;
  for (let i = 0; i < N; i++) {
    // From (1 - soft) of the width to (1 + soft) of it, in even steps: the band keeps its width at half strength.
    const f = N === 1 ? 1 : 1 - soft + (2 * soft * i) / (N - 1);
    mask.lineWidth = 2 * w * f;
    mask.stroke(path);
  }
}

// ---------------------------------------------------------------- stars as map signs

/** The half-size of each sign, in design pixels, before the look's own sizes. */
const SIGN = { faint: 1.45, middle: 2.15, bright: 2.9, major: 4.3, capital: 5.3 };

/** The half-size of a star's sign on the picture, by its standing and (for an ordinary star) its true brightness in three steps. */
export function signRadius(look: Look, sl: StarLook, s: Pick<Star, 'absMag' | 'rank'>, zoom: number): number {
  const grow = Math.max(0.8, Math.min(2, 1 + 0.12 * zoom)) * look.num('stars.size') * sl.scale;
  if (s.rank === 2) return SIGN.capital * look.num('signs.capitalSize') * grow;
  if (s.rank === 1) return SIGN.major * look.num('signs.majorSize') * grow;
  const step = signStep(s.absMag), base = step === 2 ? SIGN.bright : step === 1 ? SIGN.middle : SIGN.faint;
  return Math.max(0.8, SIGN.middle + (base - SIGN.middle) * look.num('stars.contrast')) * grow;
}

/** One sign, in ink on paper. `kind`: 'dot', or a capital's or a major star's sign by its setting ('capital:square', 'major:ring'…). */
export function drawSign(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number, r: number, ink: string, paper: string, line: number): void {
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = line; ctx.lineJoin = 'miter';
  const disc = (rr: number): void => { ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); };
  switch (kind) {
    case 'capital:square': {
      const a = r * 0.92;
      ctx.fillStyle = paper; ctx.fillRect(x - a, y - a, 2 * a, 2 * a);
      ctx.strokeRect(x - a, y - a, 2 * a, 2 * a);
      ctx.fillStyle = ink; const b = a * 0.46; ctx.fillRect(x - b, y - b, 2 * b, 2 * b);
      return;
    }
    case 'capital:star': {
      disc(r); ctx.fillStyle = paper; ctx.fill(); ctx.stroke();
      ctx.fillStyle = ink; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, d = r * (i % 2 ? 0.3 : 0.76); if (i) ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); else ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
      ctx.closePath(); ctx.fill();
      return;
    }
    case 'capital:ring':
      disc(r); ctx.fillStyle = paper; ctx.fill(); ctx.stroke();
      disc(r * 0.64); ctx.stroke();
      ctx.fillStyle = ink; disc(r * 0.3); ctx.fill();
      return;
    case 'major:ring':
      disc(r); ctx.fillStyle = paper; ctx.fill(); ctx.stroke();
      ctx.fillStyle = ink; disc(r * 0.44); ctx.fill();
      return;
    case 'major:diamond':
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
      return;
    case 'major:square': { const a = r * 0.78; ctx.fillRect(x - a, y - a, 2 * a, 2 * a); return; }
    default: disc(r); ctx.fill();
  }
}

/** Which sign a star gets by its standing. */
export function signOf(look: Look, rank: number): string {
  return rank === 2 ? `capital:${look.str('signs.capital') || 'square'}` : rank === 1 ? `major:${look.str('signs.major') || 'ring'}` : 'dot';
}

/**
 * (D6011) A set of signs in ink, for `drawStarSigns`: the map signs here, the engraved stars of the Antique chart
 * (star-antique.ts). `radius` is the half-size of a star's sign (design pixels); `dot` the largest dot under a
 * symbol chosen for one star, `small` the dot of a dimmed star; `sign` draws the sign of a star by its standing
 * and brightness (it may set the strength it draws at, from `alpha`) and returns how far out it reaches.
 */
export interface SignSet {
  radius(look: Look, sl: StarLook, s: Pick<Star, 'absMag' | 'rank'>, zoom: number): number;
  dot: number; small: number;
  sign(ctx: CanvasRenderingContext2D, look: Look, s: Pick<Star, 'absMag' | 'rank'>, x: number, y: number, r: number, ink: string, paper: string, line: number, alpha: number, u: number): number;
}

/** The map signs of the Atlas (D6009). */
export const MAP_SIGNS: SignSet = {
  radius: signRadius,
  dot: SIGN.bright, small: SIGN.faint,
  sign(ctx, look, s, x, y, r, ink, paper, line, alpha): number {
    if (s.rank > 0) { drawSign(ctx, signOf(look, s.rank), x, y, r, ink, paper, line); return r + line / 2; }
    // Faint stars fall back, as the look's "Faint stars" says: the smallest dots are the palest.
    const faint = look.num('stars.faint');
    ctx.globalAlpha = alpha * (faint + (1 - faint) * (signStep(s.absMag) / 2));
    drawSign(ctx, 'dot', x, y, r, ink, paper, line);
    return r;
  },
};

/**
 * The stars as map signs (`stars.kind`: signs): flat ink, no light. A capital and a major star have a sign of their
 * own; every other star is a dot in one of three sizes by its true brightness. What a star's own settings mean
 * here: its colour is the ink of its sign, "larger or smaller" its size; a symbol chosen for it (anything but
 * Plain) is drawn round a dot as the classic looks draw it, instead of the sign of its standing; glow and light
 * spikes mean nothing in ink and are passed over. A dimmed star is a small pale dot, a hidden one (the editing
 * view) a broken ring. Who holds a star, and the groups that mark their stars, are fine rings round the sign.
 */
export function drawStarSigns(ctx: CanvasRenderingContext2D, view: View, placed: Placed[], scene: StarScene, cfg: Partial<Pick<StarMapSettings, 'slab' | 'slabHeight' | 'slabReach'>>, look: Look, marks: StarMarks | null, set: SignSet = MAP_SIGNS): void {
  const u = view.unit, zoom = view.camera.zoom;
  const paper = look.str('background.colour'), mark = look.str('stars.markColour');
  const line = Math.max(0.6, look.num('signs.line') * u), rings = look.num('signs.rings'), held = Math.max(0.5, rings * u);
  const outside = (s: Star): boolean => cfg.slab === 'faint' && !inSlab(cfg, s.height);
  const dimmed = (s: Star): boolean => s.visibility === 1 || !!(marks?.known && !marks.known.has(s.id)) || outside(s);
  ctx.save();
  ctx.setLineDash([]);
  for (const { s, x, y, sl, tone, k } of placed) {
    const ink = starColour(look, sl, s);
    const r = set.radius(look, sl, s, zoom) * u * tone.scale * Math.sqrt(k);
    if (s.visibility === 2) {
      ctx.strokeStyle = rgba(ink, 0.45); ctx.lineWidth = Math.max(1, u);
      ctx.setLineDash([2 * u, 2 * u]);
      ctx.beginPath(); ctx.arc(x, y, Math.max(r, 3 * u), 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    if (dimmed(s)) {
      ctx.fillStyle = rgba(ink, 0.4);
      ctx.beginPath(); ctx.arc(x, y, Math.max(1, Math.min(r, set.small * u) * 0.8), 0, Math.PI * 2); ctx.fill();
      continue;
    }
    let reach = r;
    ctx.globalAlpha = tone.alpha;
    if (sl.symbol !== 'dot') {
      // A symbol chosen for this star (or for its kind): the classic symbol, in ink, round a dot.
      const dot = Math.min(r, set.dot * u * look.num('stars.size') * sl.scale);
      ctx.save();
      reach = drawSymbol(ctx, sl.symbol, x, y, dot, u, sl.symbolColour || mark);
      ctx.restore();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x, y, dot, 0, Math.PI * 2); ctx.fill();
    } else reach = set.sign(ctx, look, s, x, y, r, ink, paper, line, tone.alpha, u);
    ctx.globalAlpha = 1;
    let ring = reach + 2.4 * u;
    const by = marks?.rings.get(s.id);
    if (by && rings > 0) {
      ctx.strokeStyle = by.color; ctx.lineWidth = held;
      ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
      ring += 2.6 * u;
      if (by.second) {
        ctx.strokeStyle = by.second;
        ctx.setLineDash(by.dotted ? [1.5 * u, 2.5 * u] : [3.5 * u, 2.5 * u]);
        ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ring += 2.6 * u;
      }
    }
    for (const g of scene.groupsOf.get(s.id) ?? []) {
      if (!g.visible || !g.style.ring) continue;
      ctx.strokeStyle = g.color; ctx.lineWidth = held;
      ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
      ring += 2.6 * u;
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the index squares on the map

/** What the Atlas frame needs to know of the map. */
export interface AtlasMap { radiusLy: number }

/** The index of a map in this look: the side of a square (light-years) and how many lie each side of the middle. */
export function atlasIndex(look: Look, radiusLy: number): { step: number; half: number } {
  const step = indexStep(radiusLy, Number(look.str('frame.step')) || 0);
  return { step, half: indexHalf(radiusLy, step) };
}

/** Whether the frame can carry the index: only while the map lies square in it (not turned, not laid back, not in 3D). */
function liesSquare(view: View): boolean {
  return !view.deep && !view.tilt && !view.rotation;
}

/**
 * The index squares as hairlines on the map itself, under the powers' tints (the `graticule` layer; the canvas is
 * set with applyFloor, or is a sheet of the map in 3D). Where the frame cannot carry the letters and numbers (a
 * turned map, a map laid back, 3D) they are written here, along the top and the left of the index; with `written`
 * they are kept back to stand upright on the sheet.
 */
export function drawAtlasIndexGrid(ctx: CanvasRenderingContext2D, view: View, radiusLy: number, look: Look, onMap: boolean, written: Written[] | null = null): void {
  const o = view.projection([0, 0]);
  if (!o) return;
  const u = view.unit, k = 1 / lightYearsPerPixel(view), { step, half } = atlasIndex(look, radiusLy);
  const s = step * k, edge = half * s, strength = look.num('frame.grid');
  const cx = view.cx, cy = view.cy, far = floorReach(view);
  // Only what the frame can show.
  const x0 = Math.max(-edge, cx - far - o[0]), x1 = Math.min(edge, cx + far - o[0]), y0 = Math.max(-edge, cy - far - o[1]), y1 = Math.min(edge, cy + far - o[1]);
  if (!(x1 > x0) || !(y1 > y0)) return;
  ctx.save();
  if (strength > 0 && s >= 6 * u) {
    ctx.strokeStyle = rgba(look.str('grid.colour'), Math.min(1, look.num('grid.opacity') * 1.6) * strength);
    ctx.lineWidth = Math.max(0.5, 0.6 * look.num('grid.width') * u);
    ctx.setLineDash([]);
    ctx.beginPath();
    for (let i = Math.ceil(x0 / s - 1e-9); i <= Math.floor(x1 / s + 1e-9); i++) { ctx.moveTo(o[0] + i * s, o[1] + y0); ctx.lineTo(o[0] + i * s, o[1] + y1); }
    for (let j = Math.ceil(y0 / s - 1e-9); j <= Math.floor(y1 / s + 1e-9); j++) { ctx.moveTo(o[0] + x0, o[1] + j * s); ctx.lineTo(o[0] + x1, o[1] + j * s); }
    ctx.stroke();
  }
  if (onMap && look.on('frame.index') && s >= 16 * u) {
    const size = 12 * u * look.num('frame.indexSize');
    ctx.font = `600 ${size.toFixed(1)}px ${fontCss(look.get('frame.font'))}`;
    ctx.fillStyle = rgba(look.str('frame.colour'), 0.85);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const write = (t: string, x: number, y: number): void => {
      if (!written) { ctx.fillText(t, x, y); return; }
      const { font, fillStyle } = ctx;
      written.push({ x, y, draw: (g) => { g.font = font; g.fillStyle = fillStyle; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); } });
    };
    for (let i = -half; i < half; i++) write(indexLetters(i + half), o[0] + (i + 0.5) * s, o[1] - edge - size);
    for (let j = -half; j < half; j++) write(String(j + half + 1), o[0] - edge - size, o[1] + (j + 0.5) * s);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the frame

/** How far in from the picture's edge the furniture must keep (design pixels) so that it stands inside the look's frame. */
export function frameRoom(look: Look): number {
  return frameRoomOf((key) => look.get(key));
}

/**
 * The Atlas frame (`frame.kind`: atlas), in the frame itself, over the whole map: paper to the picture's edge, two
 * fine lines, and between them the letters (across) and numbers (down) of the map's index squares, each at the
 * middle of the part of its square that shows, with a tick where two squares meet. The squares are the map's own
 * (`atlasIndex`), so the marks slide along the frame as the map is slid and a place keeps its square. Where the map
 * does not lie square in the frame the band is left empty and the marks are written on the map (`drawAtlasIndexGrid`).
 */
export function drawAtlasFrame(ctx: CanvasRenderingContext2D, view: View, look: Look, map: AtlasMap | null): void {
  const u = view.unit, W = view.width, H = view.height;
  const m = Math.max(0, look.num('frame.margin')) * u, b = Math.max(0, look.num('frame.band')) * u;
  if (W < 2 * (m + b) + 8 || H < 2 * (m + b) + 8) return;
  const ink = look.str('frame.colour'), paper = look.str('background.colour'), line = Math.max(0.3, look.num('frame.line'));
  ctx.save();
  ctx.setLineDash([]);
  // Paper from the picture's edge to the inner line: the map ends at the frame.
  const round = new Path2D();
  round.rect(0, 0, W, H);
  round.rect(m + b, m + b, W - 2 * (m + b), H - 2 * (m + b));
  ctx.fillStyle = paper;
  ctx.fill(round, 'evenodd');
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'miter';
  // (Lines on whole points where they are a point wide, so that they stay crisp.)
  const crisp = (v: number, w: number): number => (Math.round(w) % 2 ? Math.floor(v) + 0.5 : Math.round(v));
  const rect = (inset: number, w: number): void => { ctx.lineWidth = w; const a = crisp(inset, w), c = crisp(W - inset, w), d = crisp(H - inset, w); ctx.strokeRect(a, a, c - a, d - a); };
  rect(m, Math.max(1, 1.5 * line * u));
  rect(m + b, Math.max(0.6, 0.8 * line * u));
  if (map && look.on('frame.index') && liesSquare(view) && b >= 8 * u) {
    const o = view.projection([0, 0]);
    if (o) {
      const k = 1 / lightYearsPerPixel(view), { step } = atlasIndex(look, map.radiusLy);
      const size = Math.min(b * 0.62, 12.5 * u * look.num('frame.indexSize'));
      const lo = m + b, across = indexMarks(o[0], k, lo, W - lo, map.radiusLy, step, false, size * 1.6), down = indexMarks(o[1], k, lo, H - lo, map.radiusLy, step, true, size * 1.6);
      ctx.lineWidth = Math.max(0.6, 0.8 * line * u);
      ctx.beginPath();
      for (const t of across.ticks) { const x = crisp(t, ctx.lineWidth); ctx.moveTo(x, m); ctx.lineTo(x, m + b); ctx.moveTo(x, H - m - b); ctx.lineTo(x, H - m); }
      for (const t of down.ticks) { const y = crisp(t, ctx.lineWidth); ctx.moveTo(m, y); ctx.lineTo(m + b, y); ctx.moveTo(W - m - b, y); ctx.lineTo(W - m, y); }
      ctx.stroke();
      ctx.font = `600 ${size.toFixed(1)}px ${fontCss(look.get('frame.font'))}`;
      ctx.fillStyle = ink;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const mid = m + b / 2 + size * 0.04;
      for (const a of across.marks) { ctx.fillText(a.text, a.at, mid); ctx.fillText(a.text, a.at, H - m - b / 2 + size * 0.04); }
      for (const d of down.marks) { ctx.fillText(d.text, m + b / 2, d.at + size * 0.04); ctx.fillText(d.text, W - m - b / 2, d.at + size * 0.04); }
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the key

/** A power's sample in the key, drawn as its territory is (`territory.kind`: flat): the tint, the band inside the border, the line. */
export function flatSwatch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string, look: Look, u: number): void {
  const pl = look.power('', colour), top = y + h * 0.14, hh = h * 0.72, bw = Math.min(hh * 0.3, Math.max(1.5, pl.bandWidth * u * 0.6));
  ctx.fillStyle = rgba(colour, Math.min(1, pl.fill));
  ctx.fillRect(x, top, w, hh);
  if (pl.band > 0) {
    ctx.fillStyle = rgba(colour, Math.min(1, pl.band));
    ctx.fillRect(x, top, w, bw); ctx.fillRect(x, top + hh - bw, w, bw); ctx.fillRect(x, top + bw, bw, hh - 2 * bw); ctx.fillRect(x + w - bw, top + bw, bw, hh - 2 * bw);
  }
  if (pl.line !== 'none') {
    ctx.strokeStyle = toned(colour, pl.lineTone);
    ctx.lineWidth = Math.max(1, Math.min(2.2, pl.lineWidth) * u);
    ctx.strokeRect(x + ctx.lineWidth / 2, top + ctx.lineWidth / 2, w - ctx.lineWidth, hh - ctx.lineWidth);
  }
}

/** The rows of the key for stars drawn as signs: one for each standing the map shows. */
export function signRows(look: Look, ranks: { capital: boolean; major: boolean; other: boolean }, u: number): Array<{ label: string; sample(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void }> {
  const ink = look.str('stars.colours') === 'one' ? look.str('stars.colour') : look.str('legend.colour'), paper = look.str('background.colour');
  const line = Math.max(0.6, look.num('signs.line') * u);
  const row = (label: string, kind: string, size: number) => ({
    label, sample: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void => { drawSign(ctx, kind, x + w / 2, y + h / 2, Math.min(h * 0.46, size * u), ink, paper, line); },
  });
  const out: ReturnType<typeof signRows> = [];
  if (ranks.capital) out.push(row('Capital', signOf(look, 2), SIGN.capital * look.num('signs.capitalSize')));
  if (ranks.major) out.push(row('Major star', signOf(look, 1), SIGN.major * look.num('signs.majorSize')));
  if (ranks.other) out.push(row('Star', 'dot', SIGN.middle));
  return out;
}

// ---------------------------------------------------------------- (D6020) a dust cloud on a printed plate

/**
 * A dust cloud as an atlas prints one: the sign for sand, small dots scattered evenly inside its outline (which the
 * regions' own drawing tints and edges as it does a nebula's). The dots are cast on a grid of light-years, so they
 * stay where they are as the map is slid, and a finer grid takes over as it is zoomed in. `path`, `ring`: the outline
 * on the flat picture of the map.
 */
export function drawDustDots(ctx: CanvasRenderingContext2D, view: View, path: Path2D, ring: Array<[number, number]>, colour: string, fill: number, seed: number): void {
  const u = view.unit, k = 1 / lightYearsPerPixel(view), [tx, ty] = view.projection.translate();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const far = Math.max(view.width, view.height);
  x0 = Math.max(x0, view.cx - far); x1 = Math.min(x1, view.cx + far); y0 = Math.max(y0, view.cy - far); y1 = Math.min(y1, view.cy + far);
  const cell = Math.pow(2, Math.round(Math.log2((6.5 * u) / k))), s = cell * k, level = Math.round(Math.log2(cell)) + 64;
  if (!(s > 0.5) || ((x1 - x0) / s) * ((y1 - y0) / s) > 60000) return;
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = rgba(colour, Math.min(1, 0.5 + fill * 3));
  ctx.beginPath();
  for (let j = Math.floor((y0 - ty) / s); j <= Math.ceil((y1 - ty) / s); j++) for (let i = Math.floor((x0 - tx) / s); i <= Math.ceil((x1 - tx) / s); i++) {
    const x = tx + (i + 0.15 + 0.7 * lot(i, j, seed + level)) * s, y = ty + (j + 0.15 + 0.7 * lot(i, j, seed + level + 7)) * s, rr = (0.5 + 0.3 * lot(i, j, seed + level + 19)) * u;
    ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

/** The same sign in the key: dots over the sample's tint. */
export function dustDotsSample(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string, u: number): void {
  ctx.save();
  ctx.fillStyle = rgba(colour, 0.85);
  ctx.beginPath();
  const s = 4.2 * u;
  for (let j = 0, py = y; py < y + h - s * 0.5; py += s, j++) for (let i = 0, px = x; px < x + w - s * 0.5; px += s, i++) {
    const cx = px + (0.2 + 0.6 * lot(i, j, 53)) * s, cy = py + (0.2 + 0.6 * lot(i, j, 59)) * s, rr = (0.45 + 0.25 * lot(i, j, 61)) * u;
    ctx.moveTo(cx + rr, cy); ctx.arc(cx, cy, rr, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}
