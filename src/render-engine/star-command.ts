// (D6015) The template "Command table": a tactical display. Everything here is a drawing of its own, reached
// through the templates' table (star-templates.ts) and a few hooks in the files of the classic drawings:
//   - the ground (`space.kind`: screen): the classic background, lit towards the middle, with fine display lines;
//   - territory (`territory.kind`: hatch): fine hatching in each power's colour, a short lit band and a bright
//     thin border; ground held of another power, or disputed, hatched across in the other's colour;
//   - the stars (`stars.kind`: blips): a held star a solid sign in its holder's colour, an unclaimed one a hollow
//     sign; capitals and major stars in corner brackets;
//   - regions (`regions.style`: display): outlines, dotted or plain, and warning hatching;
//   - the frame (`frame.kind`: display): corner marks round the sheet, the title as a header with the map's own
//     facts, panels with lit corners, the scale as a ticked bar;
//   - a power's name as a boxed tag (`territory.nameTag`).
// The rings with bearings are the grid's (star-bearings.ts); the line of a star's data under its name is the
// names' (stars.ts, star-look/star-data.ts): both are parts of their own, for any look.
// Nothing is random and nothing reads a clock; nothing is written on the map that the map does not hold.
import type { View } from './camera.ts';
import { lightYearsPerPixel } from './camera.ts';
import type { Star, StarScene } from '../world-model/stars.ts';
import type { StarMapSettings } from '../world-model/star-map.ts';
import type { Look, PowerLook, StarLook } from '../star-look/look.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba, mix, toned } from '../star-look/colour.ts';
import { signStep } from '../star-look/atlas-index.ts';
import { screenGlow, mapFacts, hatchAngles, hatchPeriod, blipRadius, bracketOf, tagBox, displayInk } from '../star-look/display-marks.ts';
import { gregorian } from '../core-time/index.ts';
import { inSlab, starColour, drawSymbol, type Placed, type StarMarks } from './stars.ts';
import type { InkRegion } from './star-antique.ts';
import type { GroundArgs, KeyRow } from './star-templates.ts';
import { scaleBarReach, type Furniture, type FurnitureEnv, type FurnitureStyle, type Piece } from './star-routes.ts';
import type { CurvedName } from './star-borders.ts';

const glowOf = (look: Look): number => screenGlow((k) => look.get(k));
/** One of the display's own colours, turned with the whole display (`screen.hue`). */
const inkOf = (look: Look, key: string): string => displayInk((k) => look.get(k), look.str(key));
const crisp = (v: number, w: number): number => (Math.round(w) % 2 ? Math.floor(v) + 0.5 : Math.round(v));

// ---------------------------------------------------------------- the ground: a lit screen

/**
 * The ground (`space.kind`: screen): the classic background (its colours from the middle to the edges, its
 * darkened corners) and, over it, the screen's own light towards the middle and its fine level lines. Both belong
 * to the sheet: they are drawn in the frame itself and stay still when the map is slid, turned or zoomed. The lines
 * are whole pixels apart on the picture, at any zoom of the map, so they never beat against it. Light and lines are
 * the ground itself (the background's layer in an export): so faint a wash, kept as a layer of its own, would lose
 * its colour to rounding.
 */
export function drawScreen(a: GroundArgs): void {
  a.classic();
  if (!a.parts.base) return;
  const { ctx, view, look } = a, u = view.unit, own = view.own, colour = inkOf(look, 'screen.colour');
  ctx.save();
  ctx.setTransform(a.frame);
  const lit = look.num('screen.lit');
  if (lit > 0) {
    const cx = own.x + own.w / 2, cy = own.y + own.h / 2, reach = Math.hypot(own.w, own.h) / 2;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach);
    g.addColorStop(0, rgba(colour, 0.17 * lit));
    g.addColorStop(0.5, rgba(colour, 0.07 * lit));
    g.addColorStop(1, rgba(colour, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.width, view.height);
  }
  const lines = look.num('screen.lines');
  if (lines > 0) {
    const period = Math.max(2, Math.round(look.num('screen.lineGap') * u)), thick = Math.max(1, Math.round(period * 0.34));
    ctx.fillStyle = rgba(colour, 0.085 * lines);
    ctx.beginPath();
    // (Counted from the top of the camera's own frame, so a picture that shows more round it has the same lines.)
    for (let y = Math.round(own.y) - Math.ceil(Math.max(0, own.y) / period) * period; y < view.height; y += period) ctx.rect(0, y, view.width, thick);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- territory: hatched zones

const linePatterns = new Map<string, CanvasPattern | null>();

/** Level lines `period` pixels apart, `weight` heavy, as a pattern turned to `angle` (degrees; 45 rises to the right) that travels with the map. */
function linesPattern(ctx: CanvasRenderingContext2D, period: number, weight: number, style: string, angle: number, m: { tx: number; ty: number }): CanvasPattern | null {
  const key = `${period}|${weight.toFixed(2)}|${style}`;
  let p = linePatterns.get(key);
  if (p === undefined) {
    const tile = new OffscreenCanvas(period, period), t = tile.getContext('2d')!;
    t.fillStyle = style;
    t.fillRect(0, (period - weight) / 2, period, weight);
    p = ctx.createPattern(tile, 'repeat');
    if (linePatterns.size > 160) linePatterns.clear();
    linePatterns.set(key, p);
  }
  p?.setTransform(new DOMMatrix().translate(m.tx, m.ty).rotate(-angle));
  return p;
}

/**
 * A power's own pattern, where it is hatching or cross-hatching (`territory.pattern`, each power's own): fine lines
 * in the look's direction and weight, laid into the picture of strengths as the classic pattern is. The spacing is
 * the power's own Pattern size, in points of the sheet: the hatching is as fine at every zoom, and it travels with
 * the map when the map is slid. False for the other patterns, which stay the classic ones.
 */
export function hatchFill(mask: CanvasRenderingContext2D, path: Path2D, pl: PowerLook, u: number, look: Look, origin: { tx: number; ty: number }): boolean {
  if (pl.pattern !== 'hatch' && pl.pattern !== 'cross') return false;
  const period = hatchPeriod(pl.patternSize, u), weight = Math.max(0.5, look.num('hatch.line') * u), angles = hatchAngles(Number(look.str('hatch.angle')));
  const style = `rgba(0,0,0,${Math.max(0, Math.min(1, pl.patternStrength)).toFixed(3)})`;
  for (const angle of pl.pattern === 'cross' ? [angles.own, angles.other] : [angles.own]) {
    const p = linesPattern(mask, period, weight, style, angle, origin);
    if (p) { mask.fillStyle = p; mask.fill(path, 'evenodd'); }
  }
  return true;
}

/** The short lit band along the inside of a border (the band of the flat tints, which the look keeps short and soft). */
export function hatchInside(mask: CanvasRenderingContext2D, path: Path2D, pl: PowerLook, u: number): void {
  if (!(pl.band > 0)) return;
  // (As the band of the flat tints, in three strokes for its six: on a display the band is short, and it is the
  // costliest part of a frame.)
  const w = pl.bandWidth * u, soft = Math.max(0, Math.min(1, pl.bandSoft)), N = soft > 0.02 ? 3 : 1;
  mask.strokeStyle = `rgba(0,0,0,${(pl.band / N).toFixed(4)})`;
  for (let i = 0; i < N; i++) { mask.lineWidth = 2 * w * (N === 1 ? 1 : 1 - soft + (2 * soft * i) / (N - 1)); mask.stroke(path); }
}

/**
 * The lines over ground a power holds of another (`wide` false) or disputes with it (`wide` true), in the other's
 * colour: across the look's own hatching, so that the two are told apart by direction; disputed ground wider apart
 * and heavier than occupied ground.
 */
export function hatchStripes(ctx: CanvasRenderingContext2D, colour: string, u: number, wide: boolean, m: { tx: number; ty: number }, look: Look): CanvasPattern | null {
  const period = hatchPeriod(look.num('hatch.otherGap') * (wide ? 1.7 : 1), u), weight = Math.max(0.6, look.num('hatch.line') * (wide ? 2.2 : 1.6) * u);
  return linesPattern(ctx, period, weight, colour, hatchAngles(Number(look.str('hatch.angle'))).other, m);
}

/** A power's sample in the key: its hatching in a box with its bright thin border. */
export function hatchSwatch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string, look: Look, u: number): void {
  const a = Math.round(x) + 0.5, b = Math.round(y + h * 0.16) + 0.5, c = Math.round(x + w) - 0.5, d = Math.round(y + h * 0.84) - 0.5;
  const gap = Math.max(3, look.num('territory.patternSize') * u * 0.8), angles = hatchAngles(Number(look.str('hatch.angle')));
  ctx.save();
  ctx.fillStyle = rgba(colour, Math.min(1, look.num('territory.fill') + 0.06));
  ctx.fillRect(a, b, c - a, d - b);
  ctx.beginPath(); ctx.rect(a, b, c - a, d - b); ctx.clip();
  ctx.strokeStyle = rgba(colour, Math.min(1, look.num('territory.patternStrength') + 0.25));
  ctx.lineWidth = Math.max(0.6, look.num('hatch.line') * u);
  const t = (-angles.own * Math.PI) / 180, dx = Math.cos(t), dy = Math.sin(t), far = w + h;
  ctx.beginPath();
  // (Lines `gap` apart, counted across their own direction from the sample's corner.)
  for (let k = -far; k < far; k += gap) { const px = a - dy * k, py = b + dx * k; ctx.moveTo(px - dx * far, py - dy * far); ctx.lineTo(px + dx * far, py + dy * far); }
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = toned(colour, look.num('territory.lineTone'));
  ctx.lineWidth = Math.max(1, 1.2 * u);
  ctx.strokeRect(a, b, c - a, d - b);
  ctx.restore();
}

// ---------------------------------------------------------------- the stars: blips

type SlabCfg = Partial<Pick<StarMapSettings, 'slab' | 'slabHeight' | 'slabReach'>>;

/** Whether a star stands in corner brackets, by the look's choice. */
function bracketed(look: Look, rank: number): boolean {
  const which = look.str('blips.brackets');
  return which === 'none' ? false : rank === 2 || (rank === 1 && which !== 'capitals');
}

/** The half-size of a star's blip (design pixels), before the map's unit. */
export function blipSize(look: Look, sl: StarLook, s: Pick<Star, 'absMag' | 'rank'>, zoom: number): number {
  const grow = Math.max(0.8, Math.min(2, 1 + 0.12 * zoom)) * look.num('stars.size') * sl.scale;
  return blipRadius(s.rank, signStep(s.absMag), look.num('stars.contrast'), look.num('signs.capitalSize'), look.num('signs.majorSize')) * grow;
}

/** How far a star's sign reaches (design pixels): its brackets where it has them. A name stands clear of it. */
export function blipReach(look: Look, sl: StarLook, s: Pick<Star, 'absMag' | 'rank'>, zoom: number): number {
  const r = blipSize(look, sl, s, zoom);
  return bracketed(look, s.rank) ? bracketOf(r).reach : r;
}

/** One sign: solid for a held star, hollow for an unclaimed one. */
function blipSign(ctx: CanvasRenderingContext2D, kind: string, solid: boolean, x: number, y: number, r: number, colour: string, line: number): void {
  ctx.beginPath();
  if (kind === 'diamond') { const q = r * 1.22; ctx.moveTo(x, y - q); ctx.lineTo(x + q, y); ctx.lineTo(x, y + q); ctx.lineTo(x - q, y); ctx.closePath(); }
  else if (kind === 'square') { const q = solid ? r * 0.92 : r * 0.92 - line / 2; ctx.rect(x - q, y - q, 2 * q, 2 * q); }
  else ctx.arc(x, y, solid ? r : Math.max(0.5, r - line / 2), 0, Math.PI * 2);
  if (solid) { ctx.fillStyle = colour; ctx.fill(); } else { ctx.strokeStyle = colour; ctx.lineWidth = line; ctx.lineJoin = 'miter'; ctx.stroke(); }
}

/** Four corner brackets round (x, y): `reach` out, each arm `arm` long. */
function brackets(ctx: CanvasRenderingContext2D, x: number, y: number, reach: number, arm: number, colour: string, line: number): void {
  ctx.strokeStyle = colour; ctx.lineWidth = line; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  ctx.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = x + sx * reach, cy = y + sy * reach;
    ctx.moveTo(cx - sx * arm, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy - sy * arm);
  }
  ctx.stroke();
}

/**
 * The stars as blips (`stars.kind`: blips). A star some power holds is a solid sign in that power's colour, lifted
 * towards white so that it stands out on its own hatched ground; an unclaimed star is a hollow sign in the stars'
 * own colour (one colour, or by type of star, as the look says). Capitals and major stars stand in corner brackets,
 * a capital's a little heavier. What a star's own settings mean here: "its own colour" is the colour of its sign,
 * whoever holds it; "larger or smaller" its size; a symbol chosen for it (anything but Plain) is drawn round the
 * sign as the classic looks draw it, in place of the brackets; its glow is how strongly it shares the screen's
 * glow; light spikes mean nothing on a display and are passed over. A dimmed star is a small pale hollow sign, a
 * hidden one (the editing view) a broken ring. A second claimant is a broken outline round the sign in its colour;
 * the groups that mark their stars are fine rings. `part`: 'glow' the soft light alone (an export's layer of glow), 'body' the signs
 * (its layer of stars), the light under the signs.
 */
export function drawBlips(ctx: CanvasRenderingContext2D, view: View, placed: Placed[], scene: StarScene, cfg: SlabCfg, look: Look, marks: StarMarks | null, part: 'glow' | 'body'): void {
  const u = view.unit, zoom = view.camera.zoom, glow = glowOf(look);
  if (part === 'glow' && !(glow > 0)) return;
  const mark = inkOf(look, 'stars.markColour'), line = Math.max(0.6, look.num('signs.line') * u), faint = look.num('stars.faint'), lift = look.num('blips.lift');
  const heldSign = look.str('blips.held') || 'diamond', freeSign = look.str('blips.free') || 'square';
  const outside = (s: Star): boolean => cfg.slab === 'faint' && !inSlab(cfg, s.height);
  const dimmed = (s: Star): boolean => s.visibility === 1 || !!(marks?.known && !marks.known.has(s.id)) || outside(s);
  ctx.save();
  ctx.setLineDash([]);
  for (const { s, x, y, sl, tone, k } of placed) {
    const by = marks?.rings.get(s.id), held = !!by;
    const colour = sl.colour || (by ? mix(by.color, '#ffffff', lift) : displayInk((k) => look.get(k), starColour(look, sl, s)));
    const r = blipSize(look, sl, s, zoom) * u * tone.scale * Math.sqrt(k);
    if (s.visibility === 2) {
      if (part === 'glow') continue;
      ctx.strokeStyle = rgba(colour, 0.45); ctx.lineWidth = Math.max(1, u);
      ctx.setLineDash([2 * u, 2 * u]);
      ctx.beginPath(); ctx.arc(x, y, Math.max(r, 3 * u), 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    if (dimmed(s)) {
      if (part === 'glow') continue;
      ctx.globalAlpha = 0.4;
      blipSign(ctx, freeSign, false, x, y, Math.max(1.2 * u, r * 0.7), colour, Math.max(0.6, line * 0.8));
      ctx.globalAlpha = 1;
      continue;
    }
    // Faint stars fall back, as the look's "Faint stars" says; a held star and a star of standing never do.
    const strength = tone.alpha * (held || s.rank > 0 ? 1 : faint + (1 - faint) * (signStep(s.absMag) / 2));
    if (part === 'glow') {
      // The soft light of a lit sign: held stars and stars of standing; the rest stay crisp, so a crowded map stays calm.
      const g = glow * Math.max(0, sl.glow) * (held || s.rank > 0 ? 1 : 0);
      if (!(g > 0)) continue;
      ctx.fillStyle = rgba(colour, Math.min(1, 0.1 * g * strength));
      ctx.beginPath(); ctx.arc(x, y, r * 2.7 + 2 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(colour, Math.min(1, 0.16 * g * strength));
      ctx.beginPath(); ctx.arc(x, y, r * 1.8 + 1 * u, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    ctx.globalAlpha = strength;
    let reach = r * 1.22;
    blipSign(ctx, held ? heldSign : freeSign, held, x, y, r, colour, line);
    if (sl.symbol !== 'dot') {
      // A symbol chosen for this star (or for its kind): the classic symbol, round the sign.
      ctx.save();
      reach = Math.max(reach, drawSymbol(ctx, sl.symbol, x, y, r * 1.25, u, sl.symbolColour || mark));
      ctx.restore();
    } else if (bracketed(look, s.rank)) {
      const b = bracketOf(r / u);
      brackets(ctx, x, y, b.reach * u, b.arm * u, sl.symbolColour || mark, s.rank === 2 ? line * 1.35 : line);
      reach = b.reach * u * Math.SQRT2;
    }
    ctx.globalAlpha = 1;
    let ring = reach + 2.4 * u;
    if (by?.second) {
      ctx.strokeStyle = by.second; ctx.lineWidth = Math.max(0.6, line * 0.9);
      ctx.setLineDash(by.dotted ? [1.5 * u, 2.5 * u] : [3.5 * u, 2.5 * u]);
      ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ring += 2.6 * u;
    }
    for (const g of scene.groupsOf.get(s.id) ?? []) {
      if (!g.visible || !g.style.ring) continue;
      ctx.strokeStyle = g.color; ctx.lineWidth = Math.max(0.6, line * 0.9);
      ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
      ring += 2.6 * u;
    }
  }
  ctx.restore();
}

/** The rows of the key that list the blips, for the standings the map shows; `held`: whether any power holds ground. */
export function blipRows(look: Look, ranks: { capital: boolean; major: boolean; other: boolean }, u: number, held = true): KeyRow[] {
  const colour = inkOf(look, 'stars.colour'), mark = inkOf(look, 'stars.markColour'), line = Math.max(0.6, look.num('signs.line') * u);
  const heldSign = look.str('blips.held') || 'diamond', freeSign = look.str('blips.free') || 'square';
  const row = (label: string, rank: number, solid: boolean): KeyRow => ({
    label, sample: (ctx, x, y, w, h) => {
      const framed = bracketed(look, rank), r = Math.min(h * (framed ? 0.2 : 0.26), blipRadius(rank, 1, 1, 1, 1) * u), cx = x + w / 2, cy = y + h / 2;
      ctx.setLineDash([]);
      blipSign(ctx, solid ? heldSign : freeSign, solid, cx, cy, r, colour, line);
      if (framed) { const b = bracketOf(r / u); brackets(ctx, cx, cy, Math.min(h * 0.48, b.reach * u), b.arm * u * 0.8, mark, rank === 2 ? line * 1.35 : line); }
    },
  });
  const rows: KeyRow[] = [];
  if (ranks.capital) rows.push(row('Capital', 2, held));
  if (ranks.major) rows.push(row('Major star', 1, held));
  if (held && (ranks.other || ranks.major || ranks.capital)) rows.push(row('Held star', 0, true));
  if (ranks.other) rows.push(row('Unclaimed star', 0, false));
  return rows;
}

// ---------------------------------------------------------------- regions, as a display outlines them

const DISPLAY_KINDS = ['nebula', 'dust', 'rift', 'hazard', 'zone'];
/** (A kind this drawing does not know, such as one added later, is drawn as a nebula: never nothing, never an error.) */
const displayKind = (kind: string): string => (DISPLAY_KINDS.includes(kind) ? kind : 'nebula');

/**
 * One region as a display outlines it (`regions.style`: display), on the flat picture of the map: a nebula or a
 * rift a dotted outline with a faint fill (a rift's fill darker than the ground), (D6020) a dust cloud a screen of
 * small dots inside a fainter outline of dots set further apart, a hazard warning hatching inside
 * a broken line, any other region a plain thin outline. `regions.edge`: none leaves the outline out.
 */
export function drawDisplayRegion(ctx: CanvasRenderingContext2D, view: View, r: InkRegion, look: Look): void {
  const u = view.unit, kind = displayKind(r.kind), density = Math.max(0.3, look.num('regions.stipple')), glow = glowOf(look);
  const outline = r.edge !== 'none';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  const bloom = (w: number): void => {
    if (!(glow > 0) || !outline) return;
    ctx.save(); ctx.setLineDash([]); ctx.strokeStyle = rgba(r.colour, 0.13 * glow); ctx.lineWidth = w + 4.5 * u; ctx.stroke(r.path); ctx.restore();
  };
  if (kind === 'hazard') {
    ctx.fillStyle = rgba(r.colour, Math.min(1, r.fill * 0.5));
    ctx.fill(r.path);
    ctx.save();
    ctx.clip(r.path);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of r.ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    // Warning hatching: broad falling stripes, counted from the region's own corner, so that they keep to it.
    const gap = (13 * u) / density, tall = y1 - y0;
    ctx.strokeStyle = rgba(r.colour, Math.min(1, 0.3 + r.fill * 1.6));
    ctx.lineWidth = Math.max(1, gap * 0.3);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    for (let s = x0 - tall; s < x1; s += gap) { ctx.moveTo(s, y0); ctx.lineTo(s + tall, y1); }
    ctx.stroke();
    ctx.restore();
    if (outline) {
      bloom(1.4 * u);
      ctx.strokeStyle = rgba(r.colour, 0.95); ctx.lineWidth = 1.4 * u; ctx.lineCap = 'butt';
      ctx.setLineDash([8 * u, 4 * u]);
      ctx.stroke(r.path);
    }
  } else if (kind === 'zone') {
    ctx.fillStyle = rgba(r.colour, Math.min(1, r.fill * 0.6));
    ctx.fill(r.path);
    if (outline) { bloom(1.1 * u); ctx.strokeStyle = rgba(r.colour, 0.85); ctx.lineWidth = Math.max(0.7, 1.1 * u); ctx.stroke(r.path); }
  } else if (kind === 'dust') {
    // (D6020) A dust cloud: a screen of small dots, set on the map's own light-years so that they stay put as it is slid.
    ctx.fillStyle = rgba(r.colour, Math.min(1, r.fill * 0.45));
    ctx.fill(r.path);
    ctx.save();
    ctx.clip(r.path);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of r.ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const far = Math.max(view.width, view.height);
    x0 = Math.max(x0, view.cx - far); x1 = Math.min(x1, view.cx + far); y0 = Math.max(y0, view.cy - far); y1 = Math.min(y1, view.cy + far);
    const k = 1 / lightYearsPerPixel(view), [tx, ty] = view.projection.translate();
    // (A grid of light-years, its cell the power of two nearest to nine design points over the density.)
    const s = Math.pow(2, Math.round(Math.log2((9 * u) / (k * Math.sqrt(density))))) * k, rr = Math.max(0.55, 0.8 * u);
    ctx.fillStyle = rgba(r.colour, Math.min(1, 0.34 + r.fill * 1.4));
    ctx.beginPath();
    if (((x1 - x0) / s) * ((y1 - y0) / s) < 40000) for (let j = Math.floor((y0 - ty) / s); j <= Math.ceil((y1 - ty) / s); j++) for (let i = Math.floor((x0 - tx) / s); i <= Math.ceil((x1 - tx) / s); i++) {
      // (Every other row half a step along: a screen, not a grid of squares.)
      const x = tx + (i + (j & 1 ? 0.5 : 0)) * s, y = ty + j * s;
      ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
    if (outline) {
      ctx.strokeStyle = rgba(r.colour, 0.7); ctx.lineWidth = Math.max(0.9, 1.3 * u); ctx.lineCap = 'round';
      ctx.setLineDash([0.01, (8.5 * u) / Math.sqrt(density)]);
      ctx.stroke(r.path);
    }
  } else {
    // A nebula, a rift (and whatever kind comes later): a faint fill, a dotted outline.
    if (kind === 'rift') { ctx.fillStyle = rgba('#000000', Math.min(0.7, r.fill * 3.2)); ctx.fill(r.path); ctx.fillStyle = rgba(r.colour, Math.min(1, r.fill * 0.35)); ctx.fill(r.path); }
    else { ctx.fillStyle = rgba(r.colour, Math.min(1, r.fill)); ctx.fill(r.path); }
    if (outline) {
      bloom(1.6 * u);
      ctx.strokeStyle = rgba(r.colour, 0.92); ctx.lineWidth = Math.max(1, 1.7 * u); ctx.lineCap = 'round';
      ctx.setLineDash([0.01, (4.6 * u) / Math.sqrt(density)]);
      ctx.stroke(r.path);
    }
  }
  ctx.restore();
}

/** A region's sample in the key, drawn as `drawDisplayRegion` draws its kind. */
export function displayRegionSample(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number, w: number, h: number, colour: string, u: number): void {
  const k = displayKind(kind), a = Math.round(x) + 0.5, b = Math.round(y + h * 0.16) + 0.5, bw = Math.round(w) - 1, bh = Math.round(h * 0.68);
  ctx.save();
  ctx.setLineDash([]);
  if (k === 'hazard') {
    ctx.save();
    ctx.beginPath(); ctx.rect(a, b, bw, bh); ctx.clip();
    ctx.strokeStyle = rgba(colour, 0.6); ctx.lineWidth = Math.max(1, 2 * u);
    ctx.beginPath();
    for (let s = a - bh; s < a + bw; s += 6 * u) { ctx.moveTo(s, b); ctx.lineTo(s + bh, b + bh); }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = colour; ctx.lineWidth = Math.max(0.8, 1.2 * u); ctx.setLineDash([4 * u, 2.5 * u]);
    ctx.strokeRect(a, b, bw, bh);
  } else if (k === 'zone') {
    ctx.fillStyle = rgba(colour, 0.1); ctx.fillRect(a, b, bw, bh);
    ctx.strokeStyle = rgba(colour, 0.9); ctx.lineWidth = Math.max(0.7, 1.1 * u);
    ctx.strokeRect(a, b, bw, bh);
  } else if (k === 'dust') {
    ctx.fillStyle = rgba(colour, 0.07); ctx.fillRect(a, b, bw, bh);
    ctx.fillStyle = rgba(colour, 0.6);
    ctx.beginPath();
    const s = 4.4 * u, rr = Math.max(0.5, 0.7 * u);
    for (let j = 0, py = b + s * 0.7; py < b + bh - s * 0.3; py += s, j++) for (let px = a + s * (j & 1 ? 1.1 : 0.6); px < a + bw - s * 0.3; px += s) { ctx.moveTo(px + rr, py); ctx.arc(px, py, rr, 0, Math.PI * 2); }
    ctx.fill();
    ctx.strokeStyle = rgba(colour, 0.7); ctx.lineWidth = Math.max(0.9, 1.3 * u); ctx.lineCap = 'round'; ctx.setLineDash([0.01, 6 * u]);
    ctx.strokeRect(a, b, bw, bh);
  } else {
    ctx.fillStyle = k === 'rift' ? 'rgba(0,0,0,0.5)' : rgba(colour, 0.14); ctx.fillRect(a, b, bw, bh);
    ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1, 1.6 * u); ctx.lineCap = 'round'; ctx.setLineDash([0.01, 3.6 * u]);
    ctx.strokeRect(a, b, bw, bh);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- a power's name as a boxed tag

/** The box of a tag, on the flat picture of the map: its middle, its size, how it is turned, and what it is drawn in. */
export interface NameTag { x: number; y: number; w: number; h: number; angle: number; bar: number; colour: string; panel: string; panelAlpha: number; line: number }

export interface TagAsk {
  id: string; text: string;
  /** Where the tag would like to stand (the territory's own anchor), on the flat picture. */
  at: [number, number];
  size: number; family: string; weight: number; spacing: number; colour: string; opacity: number;
  panel: string; panelAlpha: number;
  /** How the picture is finally turned (radians): the tag stands level on it. */
  turn: number; u: number;
  /** The stars a tag should not cover (points of the flat picture), and whether a point lies well inside the territory. */
  stars: Array<[number, number]>; inside?: (x: number, y: number) => boolean;
}

/**
 * A power's name as a boxed tag (`territory.nameTag`): level on the picture, at one readable size whatever the
 * territory's shape, a solid bar of the power's colour at its left end. It stands at the territory's anchor, or a
 * little beside it where that covers fewer named stars and still lies inside. It is laid out as a written name is
 * (letter by letter), so that everything that works with a power's name works with it.
 */
export function powerTag(ctx: CanvasRenderingContext2D, a: TagAsk): CurvedName & { tag: NameTag } {
  const chars = [...a.text];
  ctx.font = `${a.weight} 100px ${a.family}`;
  const widths = chars.map((ch) => ctx.measureText(ch).width / 100);
  const box = tagBox(widths, a.size, a.spacing), angle = -a.turn, c = Math.cos(angle), s = Math.sin(angle);
  // How many stars a tag at (x, y) would cover (measured in the tag's own, level frame).
  const covered = (x: number, y: number): number => {
    let n = 0;
    for (const [sx, sy] of a.stars) { const dx = sx - x, dy = sy - y, lx = dx * c + dy * s, ly = -dx * s + dy * c; if (Math.abs(lx) < box.w / 2 + 5 * a.u && Math.abs(ly) < box.h / 2 + 5 * a.u) n++; }
    return n;
  };
  let at = a.at, least = covered(at[0], at[1]);
  if (least > 0 && a.inside) {
    const dy = box.h * 1.25, dx = box.w * 0.55;
    for (const [mx, my] of [[0, -1], [0, 1], [1, 0], [-1, 0], [0, -2], [0, 2], [1, -1], [-1, -1], [1, 1], [-1, 1]]) {
      const lx = mx * dx, ly = my * dy, x = a.at[0] + lx * c - ly * s, y = a.at[1] + lx * s + ly * c;
      // (Both ends of the tag stay inside the territory.)
      if (![[-box.w / 2, 0], [box.w / 2, 0], [0, 0]].every(([ex, ey]) => a.inside!(x + ex * c - ey * s, y + ex * s + ey * c))) continue;
      const n = covered(x, y);
      if (n < least) { at = [x, y]; least = n; if (!n) break; }
    }
  }
  const glyphs: CurvedName['glyphs'] = [];
  let d = -box.w / 2 + box.bar + box.padX;
  chars.forEach((ch, i) => {
    const w = widths[i] * a.size, mid = d + w / 2;
    glyphs.push({ ch, x: at[0] + mid * c, y: at[1] + mid * s, angle });
    d += w + box.gap;
  });
  // The room it takes, square to the flat picture, with a little air (star names keep clear of it).
  const hx = (Math.abs(c) * box.w + Math.abs(s) * box.h) / 2 + 3 * a.u, hy = (Math.abs(s) * box.w + Math.abs(c) * box.h) / 2 + 3 * a.u;
  return {
    id: a.id, text: a.text, x: at[0], y: at[1], size: a.size, font: `${a.weight} ${a.size.toFixed(1)}px ${a.family}`, colour: a.colour, opacity: a.opacity, halo: a.panel, haloWidth: 0,
    family: a.family, weight: a.weight, spacing: a.spacing, glyphs, boxes: [[at[0] - hx, at[1] - hy, at[0] + hx, at[1] + hy]],
    tag: { x: at[0], y: at[1], w: box.w, h: box.h, angle, bar: box.bar, colour: a.colour, panel: a.panel, panelAlpha: a.panelAlpha, line: Math.max(0.8, 1.1 * a.u) },
  };
}

/** The box of a tag, under its letters: a dark panel, a thin line and a solid bar in the power's colour. */
export function drawTag(ctx: CanvasRenderingContext2D, tag: NameTag, opacity: number): void {
  ctx.save();
  ctx.translate(tag.x, tag.y);
  ctx.rotate(tag.angle);
  ctx.setLineDash([]);
  const x = -tag.w / 2, y = -tag.h / 2;
  if (tag.panelAlpha > 0) { ctx.globalAlpha = opacity * tag.panelAlpha; ctx.fillStyle = tag.panel; ctx.fillRect(x, y, tag.w, tag.h); }
  ctx.globalAlpha = opacity;
  ctx.fillStyle = tag.colour;
  ctx.fillRect(x, y, tag.bar, tag.h);
  ctx.strokeStyle = tag.colour; ctx.lineWidth = tag.line; ctx.lineJoin = 'miter';
  ctx.strokeRect(x, y, tag.w, tag.h);
  ctx.restore();
}

// ---------------------------------------------------------------- the frame and its furniture

/**
 * The display's frame (`frame.kind`: display), in the frame itself, over the whole map: thin marks at the four
 * corners of the sheet with a short tick at the middle of each side and, where the look asks, a fine line joining
 * them right round.
 */
export function drawDisplayFrame(ctx: CanvasRenderingContext2D, view: View, look: Look): void {
  const u = view.unit, W = view.width, H = view.height;
  const m = Math.max(0, look.num('frame.margin')) * u, corner = Math.min(look.num('display.corner') * u, (Math.min(W, H) - 2 * m) / 3), border = look.num('display.border');
  if (W < 2 * m + 16 || H < 2 * m + 16 || (!(corner > 0) && !(border > 0))) return;
  const ink = inkOf(look, 'frame.colour'), w = Math.max(0.6, look.num('frame.line') * u), glow = glowOf(look);
  const a = crisp(m, w), c = crisp(W - m, w), d = crisp(H - m, w);
  ctx.save();
  ctx.setLineDash([]);
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  if (border > 0) { ctx.strokeStyle = rgba(ink, border * 0.7); ctx.lineWidth = Math.max(0.5, w * 0.7); ctx.strokeRect(a, a, c - a, d - a); }
  if (corner > 0) {
    const marks = (): void => {
      ctx.beginPath();
      for (const [x, y, sx, sy] of [[a, a, 1, 1], [c, a, -1, 1], [c, d, -1, -1], [a, d, 1, -1]]) { ctx.moveTo(x + sx * corner, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * corner); }
      const tick = Math.min(corner * 0.3, 8 * u), mx = crisp(W / 2, w), my = crisp(H / 2, w);
      ctx.moveTo(mx, a); ctx.lineTo(mx, a + tick); ctx.moveTo(mx, d); ctx.lineTo(mx, d - tick);
      ctx.moveTo(a, my); ctx.lineTo(a + tick, my); ctx.moveTo(c, my); ctx.lineTo(c - tick, my);
      ctx.stroke();
    };
    if (glow > 0) { ctx.strokeStyle = rgba(ink, 0.16 * glow); ctx.lineWidth = w * 1.4 + 4 * u; marks(); }
    ctx.strokeStyle = ink; ctx.lineWidth = w * 1.4;
    marks();
  }
  ctx.restore();
}

/** A panel of the display: the look's dark panel, a fine line round it, its four corners picked out. */
function displayBox(e: FurnitureEnv, x: number, y: number, w: number, h: number): boolean {
  const { ctx, look, u } = e, ink = inkOf(look, 'frame.colour');
  const a = Math.round(x) + 0.5, b = Math.round(y) + 0.5, c = Math.round(x + w) + 0.5, d = Math.round(y + h) + 0.5;
  const alpha = look.num('legend.panelOpacity'), line = look.num('legend.panelLine'), lit = look.num('display.ticks');
  ctx.save();
  ctx.setLineDash([]);
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  if (alpha > 0) { ctx.fillStyle = rgba(look.str('legend.panel'), alpha); ctx.fillRect(a, b, c - a, d - b); }
  if (line > 0) { ctx.strokeStyle = rgba(ink, line * 0.8); ctx.lineWidth = Math.max(0.6, 0.8 * u); ctx.strokeRect(a, b, c - a, d - b); }
  if (lit > 0) {
    const arm = Math.min(7 * u, (c - a) / 3, (d - b) / 3);
    ctx.strokeStyle = rgba(ink, lit); ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.beginPath();
    for (const [px, py, sx, sy] of [[a, b, 1, 1], [c, b, -1, 1], [c, d, -1, -1], [a, d, 1, -1]]) { ctx.moveTo(px + sx * arm, py); ctx.lineTo(px, py); ctx.lineTo(px, py + sy * arm); }
    ctx.stroke();
  }
  ctx.restore();
  return true;
}

/** The facts of the map that the header writes: only what the furniture holds; the date only where the map has dates and nothing already shows it (the date stamp, or a shot's own date: `Furniture.dateShown`). */
export function headerFacts(f: Furniture, look: Look): string[] {
  const dated = !!f.dated && !f.dateShown && Number.isFinite(f.t.day) && look.on('display.date') && !look.on('legend.date');
  return mapFacts({ radiusLy: f.radiusLy, powers: f.powers.length, stars: f.starCount, date: dated ? gregorian.format(f.t, look.on('legend.dateYear') ? 'year' : 'day') : '' });
}

/**
 * The header: the map's own title in capitals, the map's own line under it, a rule, and a line of the map's own
 * facts. Nothing else: no invented words, no codes. Without a title the facts stand alone; with neither, no header.
 */
function displayTitle(e: FurnitureEnv): Piece | null | undefined {
  const { ctx, look, f, u } = e;
  if (!look.on('display.header')) return undefined;
  const upper = look.on('legend.titleUpper'), raw = f.title.trim(), sub = f.subtitle.trim();
  const facts = look.on('display.facts') ? headerFacts(f, look) : [];
  if (!raw && !facts.length) return null;
  const title = upper ? raw.toUpperCase() : raw, under = upper ? sub.toUpperCase() : sub;
  const ts = 34 * u * look.num('legend.titleSize'), ss = ts * 0.56, fs = Math.max(8 * u, ts * 0.5), gap = ts * 0.08;
  const tf = `700 ${ts.toFixed(1)}px ${fontCss(look.get('legend.titleFont'))}`, sf = `400 ${ss.toFixed(1)}px ${e.font}`, ff = `600 ${fs.toFixed(1)}px ${e.font}`;
  const spaced = 'letterSpacing' in ctx, set = (v: number): void => { if (spaced) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${v.toFixed(1)}px`; };
  const sep = '  ·  ', line = facts.join(sep);
  ctx.font = tf; set(gap); const tw = title ? ctx.measureText(title).width - (spaced ? gap : 0) : 0; set(0);
  ctx.font = sf; const sw = under ? ctx.measureText(under).width : 0;
  ctx.font = ff; const fw = line ? ctx.measureText(line).width : 0;
  const bar = Math.max(2, Math.round(3 * u)), padX = e.pad * 1.15, padY = e.pad * 0.95;
  const th = title ? ts * 1.12 : 0, sh = under ? ss * 1.35 : 0, fh = line ? fs * 1.3 + (title || under ? fs * 1.05 : 0) : 0;
  const w = bar + padX * 2 + Math.max(tw, sw, fw), h = padY * 2 + th + sh + fh;
  return {
    w, h, draw: (x, y) => {
      e.box(x, y, w, h);
      const ink = inkOf(look, 'frame.colour'), colour = inkOf(look, 'legend.titleColour'), left = x + bar + padX;
      ctx.fillStyle = ink; ctx.fillRect(Math.round(x), Math.round(y), bar, Math.round(h));
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      let at = y + padY;
      if (title) { ctx.font = tf; ctx.fillStyle = colour; set(gap); ctx.fillText(title, left, at); set(0); at += th; }
      if (under) { ctx.font = sf; ctx.fillStyle = rgba(e.ink, 0.9); ctx.fillText(under, left, at); at += sh; }
      if (line) {
        if (title || under) {
          const ry = Math.round(at + fs * 0.42) + 0.5;
          ctx.strokeStyle = rgba(ink, 0.6); ctx.lineWidth = Math.max(0.6, 0.8 * u); ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(left, ry); ctx.lineTo(x + w - padX, ry); ctx.stroke();
          at += fs * 1.05;
        }
        ctx.font = ff; ctx.fillStyle = rgba(e.ink, 0.92); ctx.fillText(line, left, at);
      }
    },
  };
}

/** The scale as a thin bar with ticks, under the number of light-years it measures. */
function displayScale(e: FurnitureEnv, ly: number, bar: number): Piece | undefined {
  const { ctx, look, u } = e;
  if (!look.on('display.scale')) return undefined;
  const size = 15 * u * e.scale, w = bar + e.pad * 2, h = scaleBarReach(u, e.scale, 0);
  const parts = [1, 5, 10, 50, 100, 500, 1000, 25].includes(ly) || ly === 0.5 ? 5 : 4;
  return {
    w, h, draw: (x, y) => {
      e.box(x, y, w, h);
      const lw = Math.max(0.8, 1.1 * u), bx = Math.round(x + e.pad), by = crisp(y + h - e.pad * 0.8, lw), step = bar / parts;
      ctx.strokeStyle = e.ink; ctx.fillStyle = e.ink; ctx.setLineDash([]); ctx.lineCap = 'butt';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx + bar, by);
      for (let i = 0; i <= parts; i++) { const tx = crisp(Math.min(bx + bar, bx + i * step), lw); ctx.moveTo(tx, by + lw / 2); ctx.lineTo(tx, by - (i === 0 || i === parts ? 7 : 4) * u); }
      ctx.stroke();
      ctx.font = `600 ${size.toFixed(1)}px ${e.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(`${ly} LY`, bx + bar / 2, by - 9 * u);
    },
  };
}

/** The pieces of the furniture the display draws in its own hand; its panels are written in capitals. */
export const DISPLAY_FURNITURE: FurnitureStyle = {
  box: displayBox,
  title: displayTitle,
  scale: displayScale,
  heading: (e) => `700 ${(15 * e.u * e.scale * 0.82).toFixed(1)}px ${e.font}`,
  upper: true,
};
