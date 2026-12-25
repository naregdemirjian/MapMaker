// (D6011) The template "Antique chart": the drawings of a chart made by hand, a document from inside the story.
// Parchment, mottled and darker towards its edges (`space.kind`: parchment); each power a thin wash of its colour
// along the inside of its border, a little uneven as pigment is, the border an ink line (`territory.kind`: wash);
// stars as engraved signs with four, six and eight points by their standing (`stars.kind`: engraved); nebulae
// stippled and rifts hatched (`regions.style`: engraved); and a frame of ink lines with a ruler of light-years, a
// compass rose, a framed title and a scale of blocks (`frame.kind`: chart). Every word on the chart is the map's own.
// Each drawing is reached through the templates' table (star-templates.ts) or the hook of its part; a look may
// choose any of them by itself. Nothing here is stored and nothing is random: every lot is a whole-number hash.
import type { View } from './camera.ts';
import { lightYearsPerPixel } from './camera.ts';
import type { Star } from '../world-model/stars.ts';
import type { Look, PowerLook, StarLook } from '../star-look/look.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba, rgbOf, mix, toned } from '../star-look/colour.ts';
import { signStep } from '../star-look/atlas-index.ts';
import { frameRoomOf } from '../star-look/frame-room.ts';
import { lot, lumps, billows, chartTicks, rulerNumber, starOutline, pointsOf, foldsOf } from '../star-look/chart-marks.ts';
import { drawPaperTooth, type SignSet } from './star-atlas.ts';
import { compassAngle, scaleBarReach, type Furniture, type FurnitureEnv, type FurnitureStyle, type Piece } from './star-routes.ts';
import type { GroundArgs, FrameUnder } from './star-templates.ts';

type P = [number, number];

// ---------------------------------------------------------------- parchment

const SHEET_COLS = 640;
const sheets = new Map<string, OffscreenCanvas>();

/**
 * The parchment's own picture: large soft patches, a darker edge that wanders, a few stains with a tide mark. It
 * is worked out small over the whole sheet (in design pixels, so every window and every poster shows the same
 * sheet) and laid on enlarged; only its darker and lighter tones are in it, over the sheet's own colour.
 */
function sheetImage(look: Look, w: number, h: number): OffscreenCanvas {
  const cols = SHEET_COLS, rows = Math.max(8, Math.round((cols * h) / w));
  const shade = look.str('parchment.shade'), mottle = look.num('parchment.mottle'), size = Math.max(20, look.num('parchment.mottleSize'));
  const edge = look.num('parchment.edge'), edgeWidth = Math.max(10, look.num('parchment.edgeWidth')), stains = look.num('parchment.stains'), seed = Math.round(look.num('parchment.seed'));
  const key = [cols, rows, shade, mottle, size, edge, edgeWidth, stains, seed, look.str('background.colour')].join('|');
  const kept = sheets.get(key);
  if (kept) return kept;
  const canvas = new OffscreenCanvas(cols, rows), g = canvas.getContext('2d')!, img = g.createImageData(cols, rows);
  // (The sheet is 1,920 design pixels wide.)
  const W = 1920, H = (W * h) / w, dark = rgbOf(shade), pale = rgbOf(mix(look.str('background.colour'), '#fffaf0', 0.75));
  // A few stains, each with its place, its size and a wavering outline.
  const blots: Array<{ x: number; y: number; r: number; s: number }> = [];
  if (stains > 0) for (let i = 0; i < 5; i++) blots.push({ x: lot(i, 1, seed + 71) * W, y: lot(i, 2, seed + 71) * H, r: 50 + 170 * lot(i, 3, seed + 71) ** 1.6, s: 0.55 + 0.45 * lot(i, 4, seed + 71) });
  for (let j = 0, o = 0; j < rows; j++) {
    const Y = ((j + 0.5) / rows) * H;
    for (let i = 0; i < cols; i++, o += 4) {
      const X = ((i + 0.5) / cols) * W;
      let v = 0;
      if (mottle > 0) {
        const t = (billows(X / size + 11, Y / size - 5, seed, 4) - 0.5) * 2.6, fine = billows(X / (size * 0.22), Y / (size * 0.22), seed + 400, 3);
        v += mottle * (t > 0 ? 0.5 * Math.pow(Math.min(1, t), 1.3) : -0.34 * Math.pow(Math.min(1, -t), 1.3));
        v += mottle * 0.22 * Math.max(0, fine - 0.56) * 2.2;
      }
      if (edge > 0) {
        const d = Math.min(X, Y, W - X, H - Y), wobble = (billows(X / 240 + 3, Y / 240 + 9, seed + 900, 3) - 0.5) * 0.5 * edgeWidth;
        const e = Math.max(0, Math.min(1, 1 - (d + wobble) / edgeWidth));
        v += edge * 0.8 * Math.pow(e, 2.2);
      }
      for (const b of blots) {
        const d = Math.hypot(X - b.x, Y - b.y);
        if (d > b.r * 1.5) continue;
        const rr = d / b.r + (lumps(X / 46 + b.x, Y / 46 + b.y, seed + 1300) - 0.5) * 0.36;
        if (rr < 1) v += stains * b.s * 0.1;
        v += stains * b.s * 0.3 * Math.exp(-(((rr - 1) / 0.04) ** 2));
      }
      const c = v > 0 ? dark : pale;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2];
      img.data[o + 3] = Math.round(255 * Math.min(1, Math.abs(v)));
    }
  }
  g.putImageData(img, 0, 0);
  if (sheets.size > 6) sheets.delete(sheets.keys().next().value!);
  sheets.set(key, canvas);
  return canvas;
}

/**
 * Parchment (`space.kind`: parchment): the classic background (its colours, corners and grain still apply), then
 * the sheet's patches, edge and stains, its folds, and the fine tooth of the paper. All of it belongs to the sheet,
 * not to the map: it stays still when the map is slid, turned or seen in 3D.
 */
export function drawParchment(a: GroundArgs): void {
  a.classic();
  if (!a.parts.nebula) return;
  const { ctx, view, look } = a, own = view.own, u = view.unit;
  ctx.save();
  ctx.setTransform(a.frame);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const img = sheetImage(look, own.w, own.h);
  // (Round the camera's own frame the sheet goes on as its own mirror, so that no seam shows.)
  for (let i = Math.floor(-own.x / own.w); own.x + i * own.w < view.width; i++) for (let j = Math.floor(-own.y / own.h); own.y + j * own.h < view.height; j++) {
    const fx = i % 2 ? -1 : 1, fy = j % 2 ? -1 : 1;
    ctx.save();
    ctx.translate(own.x + (i + (fx < 0 ? 1 : 0)) * own.w, own.y + (j + (fy < 0 ? 1 : 0)) * own.h);
    ctx.scale(fx, fy);
    ctx.drawImage(img, 0, 0, own.w, own.h);
    ctx.restore();
  }
  const folds = look.num('parchment.folds');
  if (folds > 0) {
    // A fold: a soft shade on one side of it, a dark hair in the crease and a light hair beside that.
    const { across, down } = foldsOf(look.str('parchment.foldsIn')), shade = look.str('parchment.shade'), soft = 9 * u, hair = Math.max(0.6, 0.8 * u);
    const fold = (x0: number, y0: number, len: number, upright: boolean): void => {
      ctx.save();
      ctx.translate(x0, y0);
      if (!upright) { ctx.rotate(-Math.PI / 2); ctx.scale(-1, 1); }
      const grad = ctx.createLinearGradient(-soft, 0, 0, 0);
      grad.addColorStop(0, rgba(shade, 0)); grad.addColorStop(1, rgba(shade, 0.2 * folds));
      ctx.fillStyle = grad; ctx.fillRect(-soft, 0, soft, len);
      ctx.fillStyle = rgba(shade, 0.34 * folds); ctx.fillRect(-hair / 2, 0, hair, len);
      ctx.fillStyle = rgba('#fffaf0', 0.42 * folds); ctx.fillRect(hair / 2, 0, hair * 1.4, len);
      ctx.restore();
    };
    for (const f of across) fold(own.x + f * own.w, own.y, own.h, true);
    for (const f of down) fold(own.x, own.y + f * own.h, own.w, false);
  }
  ctx.restore();
  drawPaperTooth(ctx, view, look, a.frame);
}

// ---------------------------------------------------------------- territory: a wash along the inside of a border

const PIGMENT = 256;
let pigmentTile: OffscreenCanvas | null = null;
const pigmentPatterns = new WeakMap<object, CanvasPattern | null>();

/** How unevenly pigment settles, as a tile that repeats without a seam: soft pools some thirty points across, with finer ones in them. */
function thePigment(): OffscreenCanvas {
  if (pigmentTile) return pigmentTile;
  const N = PIGMENT, c = new OffscreenCanvas(N, N), g = c.getContext('2d')!, img = g.createImageData(N, N);
  for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) {
    const v = 0.6 * lumps(x / 32, y / 32, 5, 8) + 0.28 * lumps(x / 11, y / 11, 17, Math.round(N / 11)) + 0.12 * lumps(x / 4, y / 4, 29, 64);
    img.data[o + 3] = Math.round(255 * Math.max(0, Math.min(1, (v - 0.3) * 1.9)));
  }
  g.putImageData(img, 0, 0);
  return (pigmentTile = c);
}

/**
 * The wash along the inside of a border, laid into the picture of how strongly a territory is coloured (see
 * `StarBorderPainter.fillsGlow`; the buffer is clipped to the territory, so only the inner half of each stroke
 * shows). Strongest at the border and fading inwards over `bandWidth`, fast at first and then slowly, as a loaded
 * brush leaves it; `bandSoft` is how far it fades (at 0 it is an even band). A little more pigment gathers at the
 * very edge (`wash.pool`), and all of it settles unevenly (`wash.uneven`), in pools that stay with the map.
 */
export function washBand(mask: CanvasRenderingContext2D, path: Path2D, pl: PowerLook, u: number, look: Look, origin: { tx: number; ty: number }): void {
  if (pl.band > 0) {
    const w = pl.bandWidth * u, soft = Math.max(0, Math.min(1, pl.bandSoft)), N = soft > 0.02 ? 14 : 1;
    mask.strokeStyle = `rgba(0,0,0,${(pl.band / N).toFixed(4)})`;
    for (let i = 0; i < N; i++) {
      const f = N === 1 ? 1 : 1 - soft + 2 * soft * Math.pow((i + 0.5) / N, 1.9);
      mask.lineWidth = 2 * w * f;
      mask.stroke(path);
    }
    const pool = look.num('wash.pool');
    if (pool > 0) { mask.strokeStyle = `rgba(0,0,0,${Math.min(1, pl.band * pool).toFixed(4)})`; mask.lineWidth = 2 * 1.7 * u; mask.stroke(path); }
  }
  const uneven = look.num('wash.uneven');
  if (!(uneven > 0)) return;
  let p = pigmentPatterns.get(mask.canvas);
  if (p === undefined) { p = mask.createPattern(thePigment(), 'repeat'); pigmentPatterns.set(mask.canvas, p); }
  if (!p) return;
  const k = Math.max(0.3, u), size = PIGMENT * k;
  p.setTransform(new DOMMatrix().translate(((origin.tx % size) + size) % size, ((origin.ty % size) + size) % size).scale(k));
  mask.save();
  mask.globalCompositeOperation = 'destination-out';
  mask.globalAlpha = Math.min(1, uneven * 0.8);
  mask.fillStyle = p;
  mask.fill(path, 'evenodd');
  mask.restore();
}

/** The ink of a washed territory's border: the power's own dark tone, drawn towards the chart's ink by `wash.inkLine`. */
export function washInk(look: Look, pl: PowerLook): string {
  return mix(toned(pl.colour, pl.lineTone), look.str('wash.ink'), Math.max(0, Math.min(1, look.num('wash.inkLine'))));
}

/**
 * A second, finer ink line just inside a border (`wash.second`), as engravers set off a coast. Cut out of a broad
 * stroke in a buffer of its own (clipped to the territory), so that nothing under it is cut away.
 */
export function washSecondLine(buf: CanvasRenderingContext2D, path: Path2D, pl: PowerLook, u: number, look: Look): void {
  const strength = look.num('wash.second');
  if (!(strength > 0) || pl.line === 'none') return;
  const gap = (look.num('wash.secondGap') + pl.lineWidth) * u, w = Math.max(0.5, 0.55 * u);
  buf.save();
  buf.clip(path, 'evenodd');
  buf.lineJoin = 'round';
  buf.strokeStyle = rgba(washInk(look, pl), strength);
  buf.lineWidth = 2 * (gap + w); buf.stroke(path);
  buf.globalCompositeOperation = 'destination-out';
  buf.strokeStyle = '#000';
  buf.lineWidth = 2 * gap; buf.stroke(path);
  buf.restore();
}

/** A power's sample in the key, drawn as its territory is (`territory.kind`: wash): the wash fading in from each side, the ink line round it. */
export function washSwatch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string, look: Look, u: number): void {
  const pl = look.power('', colour), top = y + h * 0.1, hh = h * 0.8;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, top, w, hh); ctx.clip();
  ctx.fillStyle = rgba(colour, Math.min(1, pl.fill));
  ctx.fillRect(x, top, w, hh);
  if (pl.band > 0) {
    const N = 6, reach = Math.min(hh * 0.5, pl.bandWidth * u * 0.5);
    ctx.strokeStyle = rgba(colour, Math.min(1, pl.band) / N);
    for (let i = 0; i < N; i++) { ctx.lineWidth = 2 * reach * Math.pow((i + 0.5) / N, 1.6); ctx.strokeRect(x, top, w, hh); }
  }
  ctx.restore();
  if (pl.line !== 'none') {
    ctx.strokeStyle = washInk(look, pl);
    ctx.lineWidth = Math.max(0.8, Math.min(1.8, pl.lineWidth) * u);
    ctx.strokeRect(x + ctx.lineWidth / 2, top + ctx.lineWidth / 2, w - ctx.lineWidth, hh - ctx.lineWidth);
  }
}

// ---------------------------------------------------------------- stars as engraved signs

/** The half-size of each engraved sign, in design pixels, before the look's own sizes. */
const ENGRAVED = { faint: 1.6, middle: 5.2, bright: 6.8, major: 9.2, capital: 12 };

function tracePoly(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, x: number, y: number): void {
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(x + px, y + py) : ctx.moveTo(x + px, y + py)));
  ctx.closePath();
}

/** One engraved star: `points` points in ink, with an open centre where the look asks for one and the star is large enough to show it. */
export function drawEngravedStar(ctx: CanvasRenderingContext2D, points: number, x: number, y: number, r: number, look: Look, ink: string, u: number, short = 1): void {
  const sharp = Math.max(0.15, Math.min(0.8, look.num('engraved.sharp')));
  const inner = points === 4 ? sharp : points === 6 ? Math.min(0.8, sharp * 1.2) : Math.min(0.6, sharp * 0.82);
  ctx.fillStyle = ink;
  ctx.beginPath();
  tracePoly(ctx, starOutline(points, r, inner, short), x, y);
  const eye = look.on('engraved.eye') && r >= 4.4 * u ? Math.max(0.7 * u, r * inner * 0.42) : 0;
  if (eye) { ctx.moveTo(x + eye, y); ctx.arc(x, y, eye, 0, Math.PI * 2, true); }
  ctx.fill('evenodd');
}

/**
 * The stars as engraved signs (`stars.kind`: engraved), drawn through the map signs' routine (`drawStarSigns`,
 * star-atlas.ts): an ordinary star has four points (in two sizes by its true brightness; the faintest are dots, where
 * the look says so), a major star six, a capital eight inside a ring. What a star's own settings mean is what
 * they mean for map signs: its colour is its ink, "larger or smaller" its size, a symbol chosen for it is drawn
 * round a dot; glow and light spikes mean nothing in ink.
 */
export const ENGRAVED_SIGNS: SignSet = {
  radius(look: Look, sl: StarLook, s: Pick<Star, 'absMag' | 'rank'>, zoom: number): number {
    const grow = Math.max(0.8, Math.min(2, 1 + 0.12 * zoom)) * look.num('stars.size') * sl.scale;
    if (s.rank === 2) return ENGRAVED.capital * look.num('signs.capitalSize') * grow;
    if (s.rank === 1) return ENGRAVED.major * look.num('signs.majorSize') * grow;
    const step = signStep(s.absMag);
    if (step === 0) return look.on('engraved.dots') ? ENGRAVED.faint * grow : Math.max(1.6, ENGRAVED.middle + (2.5 - ENGRAVED.middle) * look.num('stars.contrast')) * grow;
    return Math.max(1.6, ENGRAVED.middle + ((step === 2 ? ENGRAVED.bright : ENGRAVED.middle) - ENGRAVED.middle) * look.num('stars.contrast')) * grow;
  },
  dot: ENGRAVED.bright,
  small: ENGRAVED.faint,
  sign(ctx, look, s, x, y, r, ink, paper, line, alpha, u): number {
    if (s.rank === 2) {
      const ring = look.on('engraved.ring');
      if (ring) {
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = rgba(paper, 0.7); ctx.fill();
        ctx.strokeStyle = ink; ctx.lineWidth = line; ctx.stroke();
      }
      drawEngravedStar(ctx, 8, x, y, ring ? r * 0.82 : r, look, ink, u, 0.66);
      return r + (ring ? line / 2 : 0);
    }
    if (s.rank === 1) { drawEngravedStar(ctx, 6, x, y, r, look, ink, u); return r; }
    const step = signStep(s.absMag), faint = look.num('stars.faint');
    ctx.globalAlpha = alpha * (faint + (1 - faint) * (step / 2));
    if (step === 0 && look.on('engraved.dots')) { ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    else drawEngravedStar(ctx, 4, x, y, r, look, ink, u);
    return r * 0.7;
  },
};

/** The rows of the key for engraved stars: one for each standing the map shows. */
export function engravedRows(look: Look, ranks: { capital: boolean; major: boolean; other: boolean }, u: number): Array<{ label: string; sample(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void }> {
  const ink = look.str('stars.colours') === 'one' ? look.str('stars.colour') : look.str('legend.colour'), paper = look.str('background.colour');
  const line = Math.max(0.6, look.num('signs.line') * u);
  const row = (label: string, rank: number, absMag: number, size: number) => ({
    label, sample: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void => {
      ENGRAVED_SIGNS.sign(ctx, look, { rank, absMag }, x + w / 2, y + h / 2, Math.min(h * 0.5, size * u), ink, paper, line, 1, u);
    },
  });
  const out: ReturnType<typeof engravedRows> = [];
  if (ranks.capital) out.push(row('Capital', 2, 0, ENGRAVED.capital * look.num('signs.capitalSize')));
  if (ranks.major) out.push(row('Major star', 1, 0, ENGRAVED.major * look.num('signs.majorSize')));
  if (ranks.other) out.push(row('Star', 0, 0, ENGRAVED.bright));
  return out;
}

// ---------------------------------------------------------------- regions in ink

/** Whether a point lies inside a ring, and how far it is from the ring's nearest edge. */
function insideBy(x: number, y: number, ring: P[]): number {
  let best = Infinity, inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j], [bx, by] = ring[i];
    if ((by > y) !== (ay > y) && x < ((ax - bx) * (y - by)) / (ay - by) + bx) inside = !inside;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const f = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - ax - dx * f, y - ay - dy * f));
  }
  return inside ? best : -best;
}

/** What a region drawn in ink needs to know. */
export interface InkRegion { kind: string; ring: P[]; path: Path2D; colour: string; fill: number; edge: string; seed: number }

/**
 * A region in ink (`regions.style`: engraved), on the flat picture of the map: a nebula as stippled dots, thicker
 * towards its edge, with no outline; (D6020) a dust cloud as finer, fewer dots gathered towards its middle and
 * thinning out to nothing at its edge, with no outline either; a rift as fine cross-hatching inside a thin line; a hazard as hatching inside a
 * broken line; every other region as a broken outline alone. The dots are the map's: they are cast on a grid of
 * light-years, so they stay where they are as the map is slid, and a finer grid takes over as it is zoomed in.
 */
/** The kinds of region the ink has a drawing for; any other kind (one added later) is drawn as a nebula is. */
const INK_KINDS = ['nebula', 'dust', 'rift', 'hazard', 'zone'];
const inkKind = (kind: string): string => (INK_KINDS.includes(kind) ? kind : 'nebula');

export function drawInkRegion(ctx: CanvasRenderingContext2D, view: View, r: InkRegion, look: Look): void {
  if (r.kind !== inkKind(r.kind)) r = { ...r, kind: 'nebula' };
  const u = view.unit, density = Math.max(0.2, look.num('regions.stipple')), ink = r.colour;
  const strength = Math.max(0.25, Math.min(1, 0.35 + r.fill * 3.2));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of r.ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  ctx.save();
  ctx.setLineDash([]);
  if (r.kind === 'nebula' || r.kind === 'dust') {
    const fine = r.kind === 'dust';
    const k = 1 / lightYearsPerPixel(view), [tx, ty] = view.projection.translate();
    // A grid of light-years, its cell the power of two nearest to five design pixels (over the density).
    const cell = Math.pow(2, Math.round(Math.log2(((fine ? 4 : 5.2) * u) / (k * Math.sqrt(density))))), s = cell * k;
    // (Only what the frame can show: a region may be far larger than the picture.)
    const far = Math.max(view.width, view.height);
    const a0 = Math.max(x0, view.cx - far), a1 = Math.min(x1, view.cx + far), b0 = Math.max(y0, view.cy - far), b1 = Math.min(y1, view.cy + far);
    const i0 = Math.floor((a0 - tx) / s), i1 = Math.ceil((a1 - tx) / s), j0 = Math.floor((b0 - ty) / s), j1 = Math.ceil((b1 - ty) / s);
    const level = Math.round(Math.log2(cell)) + 64, reach = Math.max(10 * u, Math.min(x1 - x0, y1 - y0) * 0.3);
    ctx.fillStyle = rgba(ink, Math.min(1, (fine ? 0.62 : 0.55) + 0.45 * strength));
    ctx.beginPath();
    if ((i1 - i0) * (j1 - j0) < 60000) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = tx + (i + lot(i, j, r.seed + level)) * s, y = ty + (j + lot(i, j, r.seed + level + 7)) * s;
      const d = insideBy(x, y, r.ring);
      if (d <= 0) continue;
      // Thick at the edge, thinning towards the middle; and gathered in drifts, as a cloud is.
      const drift = lumps((x - tx) / k / 3.1, (y - ty) / k / 3.1, r.seed + 3);
      // (A dust cloud the other way round: fine dots, fewer, gathered in the middle and thinning out to its edge.)
      const keep = fine ? strength * (0.1 + 0.9 * Math.pow(Math.min(1, d / reach), 0.7)) * (0.4 + 1.3 * drift) : strength * (0.3 + 0.7 * Math.pow(1 - Math.min(1, d / reach), 1.4)) * (0.35 + 1.1 * drift);
      if (lot(i, j, r.seed + level + 13) > keep) continue;
      const rr = (fine ? 0.42 + 0.3 * lot(i, j, r.seed + level + 19) : 0.55 + 0.5 * lot(i, j, r.seed + level + 19)) * u;
      ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, Math.PI * 2);
    }
    ctx.fill();
  } else if (r.kind === 'rift' || r.kind === 'hazard') {
    ctx.save();
    ctx.clip(r.path);
    const gap = Math.max(3, (r.kind === 'rift' ? 7.5 : 7) * u / Math.sqrt(density)), [tx, ty] = view.projection.translate();
    ctx.strokeStyle = rgba(ink, Math.min(1, (r.kind === 'rift' ? 0.28 : 0.4) + 0.5 * strength));
    ctx.lineWidth = Math.max(0.5, 0.6 * u);
    const hh = y1 - y0;
    const hatch = (down: boolean): void => {
      // (The lines keep their places on the map as it is slid.)
      const at = down ? tx - ty : tx + ty, first = Math.floor(((down ? x0 - y1 : x0 + y0) - at) / gap) * gap + at;
      ctx.beginPath();
      for (let c = first; c < (down ? x1 - y0 : x1 + y1) + gap; c += gap) {
        if (down) { ctx.moveTo(c + y0, y0); ctx.lineTo(c + y0 + hh, y0 + hh); } else { ctx.moveTo(c - y0, y0); ctx.lineTo(c - y0 - hh, y0 + hh); }
      }
      ctx.stroke();
    };
    hatch(false);
    if (r.kind === 'rift') hatch(true);
    ctx.restore();
  }
  if (r.edge !== 'none' && r.kind !== 'nebula' && r.kind !== 'dust') {
    ctx.strokeStyle = rgba(ink, 0.9);
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(0.6, (r.kind === 'rift' ? 0.9 : 1.1) * u);
    ctx.setLineDash(r.kind === 'rift' ? [] : r.kind === 'hazard' ? [6 * u, 3.5 * u] : [8 * u, 3 * u, 1.5 * u, 3 * u]);
    ctx.stroke(r.path);
  }
  ctx.restore();
}

/** A kind of region as the key shows it, drawn as ink regions are. */
export function inkRegionSample(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number, w: number, h: number, colour: string, u: number): void {
  kind = inkKind(kind);
  const top = y + h * 0.12, hh = h * 0.76;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, top, w, hh); ctx.clip();
  if (kind === 'nebula') {
    ctx.fillStyle = rgba(colour, 0.9);
    ctx.beginPath();
    for (let i = 0; i < 46; i++) { const px = x + lot(i, 1, 77) * w, py = top + lot(i, 2, 77) * hh, rr = (0.5 + 0.45 * lot(i, 3, 77)) * u; ctx.moveTo(px + rr, py); ctx.arc(px, py, rr, 0, Math.PI * 2); }
    ctx.fill();
  } else if (kind === 'dust') {
    // (Finer and fewer than a nebula's, gathered in the middle.)
    ctx.fillStyle = rgba(colour, 0.85);
    ctx.beginPath();
    for (let i = 0; i < 40; i++) { const px = x + (0.5 + (lot(i, 1, 91) - 0.5) * (0.35 + 0.65 * lot(i, 4, 91))) * w, py = top + lot(i, 2, 91) * hh, rr = (0.4 + 0.28 * lot(i, 3, 91)) * u; ctx.moveTo(px + rr, py); ctx.arc(px, py, rr, 0, Math.PI * 2); }
    ctx.fill();
  } else if (kind === 'rift' || kind === 'hazard') {
    ctx.strokeStyle = rgba(colour, 0.8); ctx.lineWidth = Math.max(0.5, 0.6 * u);
    const gap = (kind === 'rift' ? 4 : 5.5) * u;
    ctx.beginPath();
    for (let c = -hh; c < w + hh; c += gap) { ctx.moveTo(x + c, top + hh); ctx.lineTo(x + c + hh, top); if (kind === 'rift') { ctx.moveTo(x + c, top); ctx.lineTo(x + c + hh, top + hh); } }
    ctx.stroke();
  }
  ctx.restore();
  if (kind !== 'nebula' && kind !== 'dust') {
    ctx.strokeStyle = rgba(colour, 0.9); ctx.lineWidth = Math.max(0.6, u);
    ctx.setLineDash(kind === 'rift' ? [] : kind === 'hazard' ? [4 * u, 2.5 * u] : [5 * u, 2 * u, 1.2 * u, 2 * u]);
    ctx.strokeRect(x + 0.5, top + 0.5, w - 1, hh - 1);
    ctx.setLineDash([]);
  }
}

// ---------------------------------------------------------------- the chart's frame

/** Whether the frame can carry the ruler: only while the map lies square in it (not turned, not laid back, not in 3D). */
function liesSquare(view: View): boolean {
  return !view.deep && !view.tilt && !view.rotation;
}

const crisp = (v: number, w: number): number => (Math.round(w) % 2 ? Math.floor(v) + 0.5 : Math.round(v));

/** Where the compass rose stands in a picture, and how large: the first piece in its corner, inside the frame. */
export function rosePlace(view: View, look: Look): { x: number; y: number; w: number; h: number; cx: number; cy: number; r: number } {
  const u = view.unit, scale = look.num('legend.size'), pad = 12 * u * scale, size = 15 * u * scale;
  const room = frameRoomOf((k) => look.get(k)), margin = (room > 0 ? room + Math.max(8, look.num('legend.margin')) : look.num('legend.margin')) * u;
  const r = 44 * u * scale * look.num('chart.roseSize'), w = 2 * r * 1.2 + pad * 2, h = 2 * r * 1.2 + size * 1.5 + pad * 1.4;
  const corner = look.str('chart.rosePos') || 'bl';
  const x = corner[1] === 'l' ? margin : view.width - margin - w, y = corner[0] === 't' ? margin : view.height - margin - h;
  return { x, y, w, h, cx: x + w / 2, cy: y + pad * 0.7 + r * 1.2, r };
}

/** Whether the chart draws its compass as a rose in this look. */
function hasRose(look: Look): boolean {
  return look.on('legend.compass') && look.str('chart.rose') !== 'plain';
}

/**
 * Under the map (`frame.kind`: chart): the long lines of the compass rose across the sheet, as a sea chart has them.
 * They are the sheet's, not the map's: straight from the rose, in the frame itself, flat and in 3D alike; under the
 * powers' washes, so that the map is drawn over them.
 */
export function chartUnder(a: FrameUnder): void {
  const { ctx, view, look } = a, strength = look.num('chart.rhumbs');
  if (a.where === 'sheet' || !(strength > 0) || !hasRose(look)) return;
  const u = view.unit, room = frameRoomOf((k) => look.get(k)) * u, place = rosePlace(view, look), n = Math.max(4, Number(look.str('chart.rhumbCount')) || 16);
  const angle = compassAngle(view, a.coreward), far = view.width + view.height;
  ctx.save();
  ctx.setTransform(a.frame);
  const clip = new Path2D();
  clip.rect(room, room, view.width - 2 * room, view.height - 2 * room);
  clip.moveTo(place.cx + place.r * 1.08, place.cy); clip.arc(place.cx, place.cy, place.r * 1.08, 0, Math.PI * 2);
  ctx.clip(clip, 'evenodd');
  ctx.setLineDash([]);
  ctx.lineWidth = Math.max(0.5, 0.6 * u);
  for (let i = 0; i < n; i++) {
    // (Each line runs both ways through the rose; the eight winds a little stronger than those between.)
    const t = angle + (i * Math.PI) / n, main = n <= 8 || i % (n / 8) === 0;
    ctx.strokeStyle = rgba(look.str('frame.colour'), strength * (main ? 0.5 : 0.3));
    ctx.beginPath();
    ctx.moveTo(place.cx - Math.cos(t) * far, place.cy - Math.sin(t) * far); ctx.lineTo(place.cx + Math.cos(t) * far, place.cy + Math.sin(t) * far);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * The chart's frame (`frame.kind`: chart), in the frame itself, over the whole map: the sheet to the picture's
 * edge, a heavy ink line with a hair inside it, a neat line round the map, and between them a ruler of light-years
 * from the map's middle (ticks, numbers at the long ones, a band of alternating blocks). The ruler is the map's own,
 * so it slides along the frame with the map. Where the map does not lie square in the frame the band is left empty.
 * `cover` lays the sheet (the look's own ground) from the picture's edge to the neat line.
 */
export function drawChartFrame(ctx: CanvasRenderingContext2D, view: View, look: Look, map: { radiusLy: number } | null, cover: (clip: Path2D) => void): void {
  const u = view.unit, W = view.width, H = view.height;
  const m = Math.max(0, look.num('frame.margin')) * u, b = Math.max(0, look.num('frame.band')) * u;
  if (W < 2 * (m + b) + 8 || H < 2 * (m + b) + 8) return;
  const ink = look.str('frame.colour'), line = Math.max(0.3, look.num('frame.line'));
  const round = new Path2D();
  round.rect(0, 0, W, H);
  round.rect(m + b, m + b, W - 2 * (m + b), H - 2 * (m + b));
  cover(round);
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = ink; ctx.fillStyle = ink;
  ctx.lineJoin = 'miter';
  const rect = (inset: number, w: number): void => { ctx.lineWidth = w; const a = crisp(inset, w), c = crisp(W - inset, w), d = crisp(H - inset, w); ctx.strokeRect(a, a, c - a, d - a); };
  const heavy = Math.max(1.5, 2.6 * line * u), hair = Math.max(0.6, 0.8 * line * u), zebra = look.on('chart.zebra') ? Math.min(b * 0.3, 5 * u) : 0;
  rect(m, heavy);
  rect(m + heavy / 2 + Math.max(2, 2.6 * u), hair);
  rect(m + b, Math.max(0.8, 1.1 * line * u));
  if (zebra) rect(m + b - zebra, hair);
  const lo = m + b, outer = m + heavy / 2 + Math.max(2, 2.6 * u);
  if (map && liesSquare(view) && b >= 8 * u && (look.on('chart.ticks') || zebra)) {
    const o = view.projection([0, 0]);
    if (o) {
      const k = 1 / lightYearsPerPixel(view), least = 56 * u;
      const across = chartTicks(o[0], k, lo, W - lo, least), down = chartTicks(o[1], k, lo, H - lo, least);
      const room = lo - zebra - outer, long = Math.min(room * 0.3, 4.5 * u), short = Math.min(room * 0.17, 2.6 * u);
      if (zebra) {
        // The band of blocks: every second step of the ruler inked, counted from the map's middle.
        const blocks = (origin: number, step: number, from: number, to: number, draw: (a: number, c: number) => void): void => {
          const s = step * k;
          if (!(s >= 1.5)) return;
          for (let n = Math.floor((from - origin) / s); origin + n * s < to; n++) {
            if (((n % 2) + 2) % 2) continue;
            const a = Math.max(from, origin + n * s), c = Math.min(to, origin + (n + 1) * s);
            if (c > a) draw(a, c);
          }
        };
        blocks(o[0], across.minor, lo, W - lo, (a, c) => { ctx.fillRect(a, lo - zebra, c - a, zebra); ctx.fillRect(a, H - lo, c - a, zebra); });
        blocks(o[1], down.minor, lo, H - lo, (a, c) => { ctx.fillRect(lo - zebra, a, zebra, c - a); ctx.fillRect(W - lo, a, zebra, c - a); });
      }
      if (look.on('chart.ticks')) {
        ctx.lineWidth = hair;
        ctx.beginPath();
        const base = lo - zebra;
        for (const t of across.ticks) { const x = crisp(t.at, hair), l = t.major ? long : short; ctx.moveTo(x, base); ctx.lineTo(x, base - l); ctx.moveTo(x, H - base); ctx.lineTo(x, H - base + l); }
        for (const t of down.ticks) { const y = crisp(t.at, hair), l = t.major ? long : short; ctx.moveTo(base, y); ctx.lineTo(base - l, y); ctx.moveTo(W - base, y); ctx.lineTo(W - base + l, y); }
        ctx.stroke();
        const size = Math.min((room - long) * 0.95, 10.5 * u * look.num('frame.indexSize'));
        if (look.on('chart.numbers') && size >= 4 * u) {
          ctx.font = `italic 600 ${size.toFixed(1)}px ${fontCss(look.get('frame.font'))}`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const mid = outer + (room - long) / 2 + size * 0.04;
          for (const t of across.ticks) if (t.major && t.at > lo + size && t.at < W - lo - size) { const s = rulerNumber(t.ly); ctx.fillText(s, t.at, mid); ctx.fillText(s, t.at, H - mid); }
          for (const t of down.ticks) if (t.major && t.at > lo + size && t.at < H - lo - size) {
            const s = rulerNumber(t.ly);
            // (Along the sides the numbers are read from the foot of the sheet, as a chart's are.)
            ctx.save(); ctx.translate(mid, t.at); ctx.rotate(-Math.PI / 2); ctx.fillText(s, 0, 0); ctx.restore();
            ctx.save(); ctx.translate(W - mid, t.at); ctx.rotate(Math.PI / 2); ctx.fillText(s, 0, 0); ctx.restore();
          }
        }
      }
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the chart's furniture

/** A panel of the chart: the sheet's own colour, an ink line round it and (with `chart.double`) a hair inside that. */
function chartBox(e: FurnitureEnv, x: number, y: number, w: number, h: number): void {
  const { ctx, look, u } = e, strength = Math.max(look.num('legend.panelLine'), 0.01);
  const a = Math.round(x) + 0.5, b = Math.round(y) + 0.5, c = Math.round(x + w) + 0.5, d = Math.round(y + h) + 0.5;
  const alpha = look.num('legend.panelOpacity');
  ctx.setLineDash([]);
  if (alpha > 0) { ctx.fillStyle = rgba(look.str('legend.panel'), alpha); ctx.fillRect(a, b, c - a, d - b); }
  ctx.strokeStyle = rgba(e.ink, strength);
  ctx.lineWidth = Math.max(1, 1.5 * u); ctx.strokeRect(a, b, c - a, d - b);
  if (look.on('chart.double')) { const g = Math.round(3.5 * u); ctx.lineWidth = Math.max(0.5, 0.7 * u); ctx.strokeRect(a + g, b + g, c - a - 2 * g, d - b - 2 * g); }
}

/** The framed title: the map's own title in spaced capitals, a short rule with a diamond, and the map's own line under it; all centred. */
function chartTitle(e: FurnitureEnv): Piece | null | undefined {
  const { ctx, look, f, u } = e;
  if (!look.on('chart.title')) return undefined;
  const raw = f.title.trim(), sub = f.subtitle.trim();
  if (!raw) return null;
  const ts = 30 * u * look.num('legend.titleSize'), ss = ts * 0.56, upper = look.on('legend.titleUpper');
  const title = upper ? raw.toUpperCase() : raw, gap = upper ? ts * 0.14 : ts * 0.02;
  const tf = `600 ${ts.toFixed(1)}px ${fontCss(look.get('legend.titleFont'))}`, sf = `italic 400 ${ss.toFixed(1)}px ${e.font}`;
  const spaced = 'letterSpacing' in ctx, set = (v: number): void => { if (spaced) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${v.toFixed(1)}px`; };
  ctx.font = tf; set(gap); const tw = ctx.measureText(title).width - (spaced ? gap : 0); set(0);
  ctx.font = sf; const sw = sub ? ctx.measureText(sub).width : 0;
  const padX = 26 * u * e.scale + (look.on('chart.double') ? 4 * u : 0), padY = 15 * u * e.scale + (look.on('chart.double') ? 4 * u : 0), rule = sub ? ts * 0.62 : 0;
  const w = Math.max(tw, sw) + padX * 2, h = padY * 2 + ts * 1.02 + (sub ? rule + ss * 1.1 : 0);
  return {
    w, h, draw: (x, y) => {
      e.box(x, y, w, h);
      const cx = x + w / 2, colour = look.str('legend.titleColour');
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.font = tf; ctx.fillStyle = colour; set(gap);
      // (The room after the last letter is taken off, so that the line stands in the middle.)
      ctx.fillText(title, cx + (spaced ? gap / 2 : 0), y + padY);
      set(0);
      if (!sub) return;
      const ry = y + padY + ts * 1.02 + rule * 0.5, half = Math.min(w / 2 - padX, Math.max(tw, sw) * 0.3), d = 2.6 * u;
      ctx.strokeStyle = rgba(colour, 0.75); ctx.lineWidth = Math.max(0.5, 0.7 * u);
      ctx.beginPath(); ctx.moveTo(cx - half, ry); ctx.lineTo(cx - d * 1.8, ry); ctx.moveTo(cx + d * 1.8, ry); ctx.lineTo(cx + half, ry); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, ry - d); ctx.lineTo(cx + d, ry); ctx.lineTo(cx, ry + d); ctx.lineTo(cx - d, ry); ctx.closePath(); ctx.fillStyle = rgba(colour, 0.8); ctx.fill();
      ctx.font = sf; ctx.fillStyle = rgba(e.ink, 0.95);
      ctx.fillText(sub, cx, y + padY + ts * 1.02 + rule);
    },
  };
}

/** The scale as a bar of alternating blocks in two rows, under the number of light-years it measures. */
function chartScale(e: FurnitureEnv, ly: number, bar: number): Piece | undefined {
  const { ctx, look, u } = e;
  if (!look.on('chart.scale')) return undefined;
  const size = 15 * u * e.scale, w = bar + e.pad * 2, h = scaleBarReach(u, e.scale, 0);
  const parts = [1, 5, 10, 50, 100, 500, 1000, 25].includes(ly) || ly === 0.5 ? 5 : 4;
  return {
    w, h, draw: (x, y) => {
      e.box(x, y, w, h);
      const bx = Math.round(x + e.pad), row = Math.max(2, Math.round(3 * u)), by = Math.round(y + h - e.pad * 0.75 - 2 * row), step = bar / parts;
      ctx.fillStyle = e.ink; ctx.strokeStyle = e.ink; ctx.setLineDash([]);
      for (let i = 0; i < parts; i++) ctx.fillRect(bx + i * step, by + (i % 2 ? row : 0), step, row);
      ctx.lineWidth = Math.max(0.5, 0.8 * u);
      ctx.strokeRect(bx + 0.5, by + 0.5, bar - 1, 2 * row - 1);
      ctx.beginPath();
      for (let i = 0; i <= parts; i++) { const tx = Math.min(bx + bar - 0.5, Math.round(bx + i * step) + 0.5); ctx.moveTo(tx, by); ctx.lineTo(tx, by - (i === 0 || i === parts ? 4.5 : 2.5) * u); }
      ctx.stroke();
      ctx.font = `italic 600 ${size.toFixed(1)}px ${e.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(`${ly} light-year${ly === 1 ? '' : 's'}`, bx + bar / 2, by - 5.5 * u);
    },
  };
}

/** One point of a compass rose, from the middle to its tip, split along its length: one half inked, the other left as the sheet. */
function rosePoint(ctx: CanvasRenderingContext2D, cx: number, cy: number, angle: number, length: number, waist: number, spread: number, ink: string, paper: string, hair: number): void {
  const tip: P = [cx + Math.cos(angle) * length, cy + Math.sin(angle) * length];
  const side = (s: number): P => [cx + Math.cos(angle + s * spread) * waist, cy + Math.sin(angle + s * spread) * waist];
  const half = (q: P, fill: string): void => { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(q[0], q[1]); ctx.lineTo(tip[0], tip[1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
  ctx.strokeStyle = ink; ctx.lineWidth = hair; ctx.lineJoin = 'round';
  half(side(1), paper);
  half(side(-1), ink);
}

/**
 * The compass rose: sixteen points in ink (four long, four middling, eight short) inside two rings with a ring of
 * fine ticks between them. Its longest point runs out past the rings towards the galactic centre ("coreward" on an
 * invented map), where the map's own compass points; the word under it is the map's own, as on every look.
 */
export function drawRose(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, angle: number, ink: string, paper: string, u: number, points = 16): void {
  const hair = Math.max(0.5, 0.7 * u);
  ctx.save();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = rgba(paper, 0.78); ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(0.8, 1.2 * u); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = hair; ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 64; i++) { const t = angle + (i * Math.PI) / 32, a = r * (i % 4 ? 0.945 : 0.9), c = Math.cos(t), s = Math.sin(t); ctx.moveTo(cx + c * a, cy + s * a); ctx.lineTo(cx + c * r, cy + s * r); }
  ctx.stroke();
  if (points >= 16) for (let i = 0; i < 8; i++) rosePoint(ctx, cx, cy, angle + Math.PI / 8 + (i * Math.PI) / 4, r * 0.5, r * 0.12, Math.PI / 8, ink, paper, hair);
  for (let i = 0; i < 4; i++) rosePoint(ctx, cx, cy, angle + Math.PI / 4 + (i * Math.PI) / 2, r * 0.7, r * 0.16, Math.PI / 4, ink, paper, hair);
  for (let i = 1; i < 4; i++) rosePoint(ctx, cx, cy, angle + (i * Math.PI) / 2, r * 0.9, r * 0.2, Math.PI / 4, ink, paper, hair);
  rosePoint(ctx, cx, cy, angle, r * 1.2, r * 0.2, Math.PI / 4, ink, paper, hair);
  ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.2 * u, r * 0.045), 0, Math.PI * 2); ctx.fillStyle = paper; ctx.fill(); ctx.stroke();
  ctx.restore();
}

/** The compass as a rose, standing first in its own corner (so that its long lines can start from it: `chartUnder`). */
function chartCompass(e: FurnitureEnv, angle: number, word: string): { piece: Piece; corner: string; first: boolean } | undefined {
  const { ctx, look, view, u } = e;
  if (!hasRose(look)) return undefined;
  const place = rosePlace(view, look), size = 15 * u * e.scale;
  return {
    corner: look.str('chart.rosePos') || 'bl', first: true,
    piece: {
      w: place.w, h: place.h, draw: (x, y) => {
        e.note(x, y, place.w, place.h);
        const cx = x + place.w / 2, cy = y + (place.cy - place.y);
        drawRose(ctx, cx, cy, place.r, angle, look.str('frame.colour'), look.str('background.colour'), u, Number(look.str('chart.rhumbCount')) === 8 ? 8 : 16);
        ctx.font = `italic 600 ${size.toFixed(1)}px ${e.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.3; ctx.strokeStyle = rgba(look.str('background.colour'), 0.85);
        ctx.strokeText(word, cx, y + place.h - e.pad * 0.3);
        ctx.fillStyle = e.ink;
        ctx.fillText(word, cx, y + place.h - e.pad * 0.3);
      },
    },
  };
}

/** How the chart's frame draws the furniture's pieces: each falls back to the classic piece where its own switch is off. */
export const CHART_FURNITURE: FurnitureStyle = {
  box: (e, x, y, w, h) => { if (!(e.look.num('legend.panelLine') > 0)) return false; chartBox(e, x, y, w, h); return true; },
  title: chartTitle,
  scale: chartScale,
  compass: chartCompass,
  heading: (e) => `italic 600 ${(15 * e.u * e.scale * 0.98).toFixed(1)}px ${e.font}`,
};

/** What the chart's frame needs of the furniture's facts (kept apart so that star-routes.ts need not know the chart). */
export function chartMap(f: Furniture): { radiusLy: number } | null {
  return f.radiusLy ? { radiusLy: f.radiusLy } : null;
}
