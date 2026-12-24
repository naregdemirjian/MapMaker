// How the stars of a star map are drawn. The stars themselves are the project's own rows (see
// world-model/stars.ts); like the Earth basemap, drawing them never changes the parcel map or history.
import { dataShown, starDataLine, holderTinted } from '../star-look/star-data.ts';
import { thinningOf } from '../star-look/survey-marks.ts';
import { displayInk } from '../star-look/display-marks.ts';
import type { View } from './camera.ts';
import { lightYearsPerPixel, standPoint, cornerReach, nearerBy } from './camera.ts';
import { laneArc, type StarMapSettings } from '../world-model/star-map.ts';
import type { Star, StarClass, StarScene } from '../world-model/stars.ts';
import type { Look, StarLook } from '../star-look/look.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba } from '../star-look/colour.ts';
import { starsOf } from './star-templates.ts';
import { nameGuide, type Travel } from './star-diagram.ts';

/**
 * The stars a map shows: everything but hidden stars and, with a brightness limit set, the stars
 * fainter than it (major stars and capitals are never filtered out by brightness).
 * `withHidden` adds the hidden ones back, for the editing view that shows them as ghosts.
 */
export function shownStars(scene: StarScene, cfg: Pick<StarMapSettings, 'faintest'> & Partial<SlabSettings>, withHidden = false): Star[] {
  const limit = cfg.faintest, cut = cfg.slab === 'hide';
  return scene.stars.filter((s) => (withHidden || s.visibility !== 2) && (limit === null || s.absMag <= limit || s.rank > 0) && (!cut || inSlab(cfg, s.height)));
}

type SlabSettings = Pick<StarMapSettings, 'slab' | 'slabHeight' | 'slabReach'>;

/** Whether a height lies in the map's layer: within its reach of its height, above or below. */
export function inSlab(cfg: Partial<Pick<StarMapSettings, 'slabHeight' | 'slabReach'>>, height: number): boolean {
  return Math.abs(height - (cfg.slabHeight ?? 0)) <= (cfg.slabReach ?? Infinity) + 1e-9;
}

/**
 * Whether a star gets its height written and its stalk drawn, by the map's depth setting: every
 * star, major stars and capitals, capitals alone, stars with a name of their own, or one group.
 */
export function showsDepth(cfg: Pick<StarMapSettings, 'depthFor'>, scene: StarScene, s: Pick<Star, 'id' | 'rank' | 'numbered'>): boolean {
  const who = cfg.depthFor;
  if (who === 'ranked') return s.rank > 0;
  if (who === 'capitals') return s.rank === 2;
  if (who === 'named') return !s.numbered;
  return who === 'all' || !scene.groupById.has(who) || scene.groupById.get(who)!.members.has(s.id);
}

/**
 * Depth tint: how a star's height changes the way it is drawn. A star `reach` light-years or more
 * above the map is drawn at its largest and brightest, one as far below at its smallest and dimmest,
 * and one on the map itself as ever; `tint` (0 to 1) is how strong the whole effect is.
 */
export function depthTone(tint: number, reach: number, height: number): { scale: number; alpha: number; glow: number } {
  if (!(tint > 0)) return { scale: 1, alpha: 1, glow: 1 };
  const f = Math.max(-1, Math.min(1, height / Math.max(0.1, reach)));
  return { scale: 1 + 0.3 * tint * f, alpha: f < 0 ? 1 + 0.65 * tint * f : 1, glow: f > 0 ? 1 + 1.2 * tint * f : 1 + 0.5 * tint * f };
}

/**
 * How strongly the stalks of ordinary stars are drawn in the tilt view when `count` stars have one:
 * full strength up to sixty, then fainter the more there are, never below a fifth.
 */
export function stalkCrowding(count: number): number {
  return count <= 60 ? 1 : Math.max(0.2, Math.sqrt(60 / count));
}

export interface LaneShape {
  /** Control point of the quadratic curve from the first star to the second. */
  cx: number; cy: number;
  /** The highest point of the arc, and the unit direction it rises in. */
  ax: number; ay: number; nx: number; ny: number;
  /** The real distance between the two stars in light-years. */
  distance: number;
}

/**
 * The curve of a lane between two stars drawn at (x1, y1) and (x2, y2) on screen. With `arcs` on it
 * rises by the lane's apex (see laneArc), always towards the top of the frame; otherwise it is straight.
 */
export function laneShape(a: Pick<Star, 'x' | 'y' | 'height'>, b: Pick<Star, 'x' | 'y' | 'height'>, x1: number, y1: number, x2: number, y2: number, pxPerLy: number, arcs: boolean): LaneShape {
  const { apex, distance } = laneArc(Math.hypot(a.x - b.x, a.y - b.y), a.height - b.height);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const len = Math.hypot(x2 - x1, y2 - y1);
  let nx = len > 1e-9 ? (y2 - y1) / len : 0, ny = len > 1e-9 ? -(x2 - x1) / len : -1;
  if (ny > 1e-9 || (Math.abs(ny) <= 1e-9 && nx > 0)) { nx = -nx; ny = -ny; }
  const h = arcs ? apex * pxPerLy : 0;
  return { cx: mx + nx * 2 * h, cy: my + ny * 2 * h, ax: mx + nx * h, ay: my + ny * h, nx, ny, distance };
}

/** Over this many degrees of tilt the top view's depth cues (bar-ended stalks, arcing routes) give way to the tilt view's own. */
export const TILT_BLEND = 12;
/** How far that has gone (0: seen from above, 1: stars stand in space). (D6000: in 3D they always do, also from straight above.) */
export function leanOf(view: Pick<View, 'tilt' | 'deep'>): number {
  return Math.min(1, Math.max(view.tilt / TILT_BLEND, (view.deep?.near ?? 0) * 600));
}

export const STAR_COLOURS: Record<StarClass, string> = {
  O: '#9bb0ff', B: '#aabfff', A: '#cfdaff', F: '#f8f7ff', G: '#fff1d6', K: '#ffd09a', M: '#ffa26b',
  L: '#d9805a', T: '#b0607a', W: '#c4d6ff', '?': '#c9c9c9',
};

/** The drawn radius of a star in design pixels: brighter stars are larger, major stars and capitals larger still, and all grow a little when zoomed in. */
export function starRadius(absMag: number, zoom: number, rank = 0): number {
  const base = Math.max(1.1, Math.min(6, 4.6 - 0.28 * absMag));
  return Math.max(base, rank === 2 ? 4.2 : rank === 1 ? 3 : 0) * Math.max(0.8, Math.min(2, 1 + 0.12 * zoom));
}

/** The same with a look applied: its overall size, how much brightness counts, and the star's own scale. */
export function lookRadius(look: Look, sl: StarLook, absMag: number, zoom: number, rank = 0): number {
  const base = Math.max(1.1, Math.min(6, 4.6 - 0.28 * absMag));
  const sized = Math.max(0.7, 2.6 + (base - 2.6) * look.num('stars.contrast'));
  return Math.max(sized, rank === 2 ? 4.2 : rank === 1 ? 3 : 0) * Math.max(0.8, Math.min(2, 1 + 0.12 * zoom)) * look.num('stars.size') * sl.scale;
}

/** The look of one star, by its rank and the groups it belongs to. */
export function starLookOf(look: Look, scene: StarScene, s: Pick<Star, 'id' | 'rank'>): StarLook {
  const gs = scene.groupsOf.get(s.id);
  return look.star(s.id, s.rank, gs ? gs.map((g) => g.id) : NONE);
}
const NONE: string[] = [];

/** The colour a star is drawn in. */
export function starColour(look: Look, sl: StarLook, s: Pick<Star, 'cls'>): string {
  return sl.colour || (look.str('stars.colours') === 'one' ? look.str('stars.colour') : STAR_COLOURS[s.cls] ?? STAR_COLOURS['?']);
}

/** A star on screen: where it is drawn, and (`fx`, `fy`) its place on the map under or over it, the same point unless the map is tilted. */
export interface Placed { s: Star; x: number; y: number; fx: number; fy: number; r: number; sl: StarLook; tone: { scale: number; alpha: number; glow: number }; /** How near it looks (1 on a flat view). */ k: number }

/**
 * What the territories add to the stars: a ring in the holder's colour round each held star (with a
 * second, broken ring in the colour of an occupier, or a dotted one for a rival claimant), and the
 * stars that lie in known space (null: every star is known).
 */
export interface StarMarks {
  rings: Map<string, { color: string; second?: string; dotted?: boolean }>;
  known: Set<string> | null;
  /** (D6018) The map's routes at the moment, for a drawing that draws the stars by them (stars as stops). */
  travel?: Travel;
  /** (D6020) Filled by a drawing that draws a star away from where it stands (a stop on the map's plane in 3D): where, and how far it reaches (pixels), so that a click on it finds its star. */
  stops?: Map<string, [number, number, number]>;
}

/** Where a star is drawn on screen: its place on the map, or over or under it on a tilted map. */
export function starPoint(view: View, s: Pick<Star, 'lon' | 'lat' | 'height'>): [number, number] | null {
  return standPoint(view, s.lon, s.lat, s.height);
}

/** Stars on screen, faintest first so bright stars end on top. */
export function place(view: View, stars: Star[], scene: StarScene, look: Look): Placed[] {
  const out: Placed[] = [];
  const reach = cornerReach(view) + 40 * view.unit;
  const cx = view.cx, cy = view.cy;
  const tint = look.num('depth.tint'), tintReach = look.num('depth.tintReach');
  for (const s of stars) {
    const f = standPoint(view, s.lon, s.lat, 0);
    if (!f) continue;
    // (D6000: in 3D a star has a place of its own on the picture, and the nearer of two is drawn larger, and over the other.)
    const up = view.deep ? standPoint(view, s.lon, s.lat, s.height) : null, k = up ? nearerBy(view, s.lon, s.lat, s.height) : 1;
    if (view.deep && !up) continue;
    const x = up ? up[0] : f[0], y = up ? up[1] : f[1] - s.height * view.rise;
    // Kept while either the star or its place on the map is in reach of the frame, so a stalk is never cut short.
    if (Math.hypot(x - cx, y - cy) > reach && Math.hypot(f[0] - cx, f[1] - cy) > reach) continue;
    const sl = starLookOf(look, scene, s), tone = depthTone(tint, tintReach, s.height);
    out.push({ s, x, y, fx: f[0], fy: f[1], r: lookRadius(look, sl, s.absMag, view.camera.zoom, s.rank) * view.unit * tone.scale * Math.sqrt(k), sl, tone, k });
  }
  return out.sort((a, b) => a.k - b.k || a.s.rank - b.s.rank || b.s.absMag - a.s.absMag || (a.s.id < b.s.id ? -1 : 1));
}

/** The symbol that marks a star (a ring, a diamond…), drawn round it. Returns how far out it reaches. */
export function drawSymbol(ctx: CanvasRenderingContext2D, symbol: string, x: number, y: number, r: number, u: number, colour: string): number {
  if (symbol === 'dot') return r;
  const rr = r + 2.6 * u;
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineJoin = 'miter';
  const ticks = (from: number, to: number): void => {
    ctx.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + dx * from, y + dy * from); ctx.lineTo(x + dx * to, y + dy * to); }
    ctx.stroke();
  };
  switch (symbol) {
    case 'ring':
      ctx.globalAlpha *= 0.75;
      ctx.lineWidth = 1 * u;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.stroke();
      return rr;
    case 'ticks':
      ctx.lineWidth = 1.6 * u;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.stroke();
      ticks(rr, rr + 3.2 * u);
      return rr + 3.2 * u;
    case 'double':
      ctx.lineWidth = 1.1 * u;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, rr + 2.8 * u, 0, Math.PI * 2); ctx.stroke();
      return rr + 2.8 * u;
    case 'diamond': {
      const d = rr + 2.2 * u;
      ctx.lineWidth = 1.4 * u;
      ctx.beginPath(); ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); ctx.stroke();
      return d;
    }
    case 'square': {
      const d = rr + 0.6 * u;
      ctx.lineWidth = 1.4 * u;
      ctx.strokeRect(x - d, y - d, 2 * d, 2 * d);
      return d * 1.2;
    }
    case 'star': {
      // An eight-pointed compass star behind the dot: four long points and four short ones.
      const long = rr + 4.6 * u, short = rr + 1.4 * u, waist = Math.max(r * 0.75, 1.2 * u);
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8 - Math.PI / 2, d = i % 2 ? waist : i % 4 === 0 ? long : short;
        if (i) ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); else ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      ctx.closePath(); ctx.fill();
      return long;
    }
    default: // cross-hairs
      ctx.lineWidth = 1.3 * u;
      ticks(rr, rr + 5 * u);
      return rr + 5 * u;
  }
}

/** Four fine rays through a star, as a telescope draws them: bright at the star, fading to nothing. */
function drawSpikes(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, length: number, colour: string, alpha: number): void {
  const L = r * length, w = Math.max(0.5, r * 0.34);
  for (const [dx, dy, k] of [[1, 0, 1], [0, 1, 1], [Math.SQRT1_2, Math.SQRT1_2, 0.42], [Math.SQRT1_2, -Math.SQRT1_2, 0.42]] as const) {
    const l = L * k;
    const grad = ctx.createLinearGradient(x - dx * l, y - dy * l, x + dx * l, y + dy * l);
    grad.addColorStop(0, rgba(colour, 0));
    grad.addColorStop(0.5, rgba(colour, alpha * (k === 1 ? 0.85 : 0.5)));
    grad.addColorStop(1, rgba(colour, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - dx * l, y - dy * l); ctx.lineTo(x - dy * w * k, y + dx * w * k); ctx.lineTo(x + dx * l, y + dy * l); ctx.lineTo(x + dy * w * k, y - dx * w * k);
    ctx.closePath(); ctx.fill();
  }
}

/**
 * The stars themselves. A dimmed star is a small faint dot; a hidden one (only passed in by the
 * editing view) is a hollow ghost. Size, colour, glow, light spikes and the symbols that mark major
 * stars and capitals come from the look; each group that marks its stars adds a ring in the group's colour.
 */
/** The parts of the stars, drawn in this order: stalks under everything, then the glow and light spikes of every star, then the stars themselves. Each is a layer of an export of its own. */
export type StarPart = 'all' | 'stalks' | 'glow' | 'body';

export function drawStars(ctx: CanvasRenderingContext2D, view: View, stars: Star[], scene: StarScene, cfg: Pick<StarMapSettings, 'stalks' | 'depthFor'> & Partial<SlabSettings>, look: Look, marks: StarMarks | null = null, part: StarPart = 'all'): void {
  // (D6004) A look chooses how its stars are drawn (`stars.kind`): another drawing is one more case here.
  // (D6011) The drawings of their own are in the templates' table (star-templates.ts): map signs, engraved signs.
  // (D6005) Lights: the light itself is a picture of Deep space, laid by the renderer under the classic marks
  // (star-space.ts); here go the stalks and the small marks, rings and symbols over it, by the classic settings.
  const own = starsOf(look);
  if (own) own.draw({ ctx, view, stars, scene, cfg, look, marks, part, classic: (q) => drawStarDots(ctx, view, stars, scene, cfg, look, marks, q) });
  else drawStarDots(ctx, view, stars, scene, cfg, look, marks, part);
}

/** (D6005) How strongly a star shines in Deep space: 1 as ever, less where the map dims it (dimmed by hand, outside known space or the map's layer), 0 hidden. */
export function starShines(s: Star, cfg: Partial<SlabSettings>, marks: StarMarks | null): number {
  if (s.visibility === 2) return 0;
  return s.visibility === 1 || (marks?.known && !marks.known.has(s.id)) || (cfg.slab === 'faint' && !inSlab(cfg, s.height)) ? 0.3 : 1;
}

/** The stars of the classic looks (`stars.kind`: dots), as drawStars describes them; the stalks too. */
function drawStarDots(ctx: CanvasRenderingContext2D, view: View, stars: Star[], scene: StarScene, cfg: Pick<StarMapSettings, 'stalks' | 'depthFor'> & Partial<SlabSettings>, look: Look, marks: StarMarks | null, part: StarPart): void {
  const u = view.unit, pxPerLy = 1 / lightYearsPerPixel(view);
  const placed = place(view, stars, scene, look);
  const faint = look.num('stars.faint'), glowAll = look.num('stars.glow'), glowSize = look.num('stars.glowSize');
  const spikes = look.str('stars.spikes'), spikeLength = look.num('stars.spikeLength'), mark = look.str('stars.markColour');
  // Outside the map's layer (when it only fades what lies outside): drawn like a dimmed star.
  const outside = (s: Star): boolean => cfg.slab === 'faint' && !inSlab(cfg, s.height);
  const plain = (s: Star): boolean => s.visibility === 0 && !outside(s) && !(marks?.known && !marks.known.has(s.id));
  ctx.save();
  // Stalks first, under every star. Seen from above: from the star's place on the map to its real
  // height at the map's own scale, up for above the map and down (dashed) for below, ending in a
  // small bar. On a tilted map the star itself stands at that height, and the stalk joins it to its
  // place on the map. The first gives way to the second over the first few degrees of tilt.
  const lean = leanOf(view);
  const one = look.str('depth.stalks') === 'one' ? look.str('depth.stalkColour') : '';
  const alpha = look.num('depth.stalkOpacity'), w = Math.max(1, look.num('depth.stalkWidth') * u);
  const doStalks = part === 'all' || part === 'stalks', doGlow = part === 'all' || part === 'glow', doBody = part === 'all' || part === 'body';
  if (doStalks && cfg.stalks && lean < 1) {
    for (const { s, fx, fy, r, sl } of placed) {
      const len = s.height * pxPerLy;
      if (!plain(s) || !showsDepth(cfg, scene, s) || Math.abs(len) < r + 3 * u) continue;
      ctx.strokeStyle = rgba(one || starColour(look, sl, s), alpha * (1 - lean));
      ctx.lineWidth = w;
      ctx.setLineDash(len < 0 ? [3 * u, 3 * u] : []);
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - len); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(fx - 3.5 * u, fy - len); ctx.lineTo(fx + 3.5 * u, fy - len); ctx.stroke();
    }
  }
  if (doStalks && lean > 0) {
    const rest = look.num('depth.restStalks'), feet = look.on('depth.feet');
    // A crowd of stalks is drawn finer and fainter, so that hundreds read as a fine hatching that
    // shows the shape of the whole field, not as a fence in front of it. Major stars and capitals
    // keep their full stalk, which makes them stand out of the crowd.
    let count = 0;
    for (const { s } of placed) if (plain(s) && showsDepth(cfg, scene, s)) count++;
    const crowd = stalkCrowding(count);
    for (const { s, x, y, fx, fy, sl } of placed) {
      if (!plain(s) || (view.deep ? Math.hypot(x - fx, y - fy) : Math.abs(y - fy)) < 2 * u) continue;
      const chosen = showsDepth(cfg, scene, s), thin = chosen && s.rank === 0 ? crowd : 1;
      const a = alpha * lean * (chosen ? thin : rest);
      if (a <= 0.004) continue;
      const colour = one || starColour(look, sl, s);
      ctx.strokeStyle = rgba(colour, a);
      ctx.lineWidth = chosen ? Math.max(0.6 * u, w * (0.45 + 0.55 * thin)) : Math.max(0.6 * u, w * 0.7);
      ctx.setLineDash(s.height < 0 ? [3 * u, 3 * u] : []);
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(x, y); ctx.stroke();
      ctx.setLineDash([]);
      if (feet && chosen) {
        // Where it stands on the map: a small mark lying on the table.
        const f = (1.6 + 1.4 * thin) * u;
        ctx.fillStyle = rgba(colour, Math.min(1, a * 1.4));
        ctx.beginPath(); ctx.ellipse(fx, fy, f, Math.max(0.7 * u, f * (view.deep ? Math.abs(view.deep.toward[2]) : view.squash)), 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // Faint stars fall back; major stars, capitals and stars given a look of their own never do.
  const strengthOf = (s: Star, sl: StarLook, tone: { alpha: number }): number => {
    const bright = Math.max(0, Math.min(1, (4.6 - 0.28 * s.absMag - 1.1) / 3.2));
    return (s.rank > 0 || sl.symbol !== 'dot' ? 1 : faint + (1 - faint) * bright) * tone.alpha;
  };
  const dimmed = (s: Star): boolean => s.visibility === 1 || !!(marks?.known && !marks.known.has(s.id)) || outside(s);
  // The glow and light spikes of every star lie under every star, so that a bright star's glow never covers a neighbour.
  if (doGlow) for (const { s, x, y, r, sl, tone } of placed) {
    if (s.visibility === 2 || dimmed(s)) continue;
    const colour = starColour(look, sl, s), strength = strengthOf(s, sl, tone);
    const glow = glowAll * sl.glow * tone.glow;
    if (glow > 0) {
      const reach = r * glowSize;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, reach);
      grad.addColorStop(0, rgba(colour, Math.min(1, 0.55 * glow) * strength));
      grad.addColorStop(0.3, rgba(colour, Math.min(1, 0.22 * glow) * strength));
      grad.addColorStop(1, rgba(colour, 0));
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, reach, 0, Math.PI * 2); ctx.fill();
    }
    const spiked = sl.spikes === 'on' || (sl.spikes === 'auto' && (spikes === 'all' || (spikes === 'ranked' && s.rank > 0) || (spikes === 'bright' && (s.absMag < 2.5 || s.rank === 2))));
    if (spiked) drawSpikes(ctx, x, y, r, spikeLength, colour, strength);
  }
  if (doBody) for (const { s, x, y, r, sl, tone } of placed) {
    const colour = starColour(look, sl, s);
    if (s.visibility === 2) {
      ctx.strokeStyle = rgba(colour, 0.45);
      ctx.lineWidth = Math.max(1, u);
      ctx.setLineDash([2 * u, 2 * u]);
      ctx.beginPath(); ctx.arc(x, y, Math.max(r, 3 * u), 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    // Dimmed by hand, beyond the edge of known space, or outside the map's layer: a small faint dot.
    if (dimmed(s)) {
      ctx.fillStyle = rgba(colour, 0.45);
      ctx.beginPath(); ctx.arc(x, y, Math.max(1, r * 0.6), 0, Math.PI * 2); ctx.fill();
      continue;
    }
    const strength = strengthOf(s, sl, tone);
    let ring = r;
    if (sl.symbol !== 'dot') {
      ctx.save();
      ring = drawSymbol(ctx, sl.symbol, x, y, r, u, sl.symbolColour || mark);
      ctx.restore();
    }
    ctx.fillStyle = strength < 1 ? rgba(colour, strength) : colour;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ring = Math.max(ring + 2.4 * u, r + 5 * u);
    const held = marks?.rings.get(s.id);
    if (held) {
      ctx.strokeStyle = held.color;
      ctx.lineWidth = 1.7 * u;
      ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
      ring += 3.5 * u;
      if (held.second) {
        ctx.strokeStyle = held.second;
        ctx.setLineDash(held.dotted ? [1.5 * u, 3 * u] : [4 * u, 3 * u]);
        ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ring += 3.5 * u;
      }
    }
    for (const g of scene.groupsOf.get(s.id) ?? []) {
      if (!g.visible || !g.style.ring) continue;
      ctx.strokeStyle = g.color;
      ctx.lineWidth = 1.5 * u;
      ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
      ring += 3.5 * u;
    }
  }
  ctx.restore();
}

/** How a height is written after a star's name. */
export function heightText(height: number): string {
  const v = Math.abs(height) < 0.05 ? 0 : height;
  return v === 0 ? '0' : `${v > 0 ? '↑' : '↓'}${Math.abs(v).toFixed(1)}`;
}

export type Box = [number, number, number, number];

/**
 * (D6019, `names.offStars`) What the names keep off, sorted into the squares of a grid: the sign of every star the map
 * shows and whatever its drawing puts by a star (`StarDrawing.solid`). Answers how much of it a box covers (0: none),
 * leaving out the sign of star `id` itself.
 */
function solidGrid(view: View, stars: Star[], scene: StarScene, cfg: Pick<StarMapSettings, 'depthFor'> & Partial<SlabSettings> & Partial<Pick<StarMapSettings, 'stalks'>>, look: Look): (box: Box, id: string) => number {
  const u = view.unit, own = starsOf(look), placed = place(view, stars, scene, look);
  const list = own?.solid ? own.solid({ view, stars, scene, cfg: { ...cfg, stalks: cfg.stalks ?? false }, look, placed })
    : placed.map((p) => { const r = (own?.radius ? own.radius(look, p.sl, p.s, view.camera.zoom) * u * p.tone.scale * Math.sqrt(p.k) : p.r) * 0.9; return { box: [p.x - r, p.y - r, p.x + r, p.y + r] as Box, star: p.s.id }; });
  const cell = 64 * u, cells = new Map<number, Array<{ box: Box; star?: string }>>();
  for (const item of list) for (let i = Math.floor(item.box[0] / cell); i <= Math.floor(item.box[2] / cell); i++) for (let j = Math.floor(item.box[1] / cell); j <= Math.floor(item.box[3] / cell); j++) {
    const key = i * 65536 + j, at = cells.get(key);
    if (at) at.push(item); else cells.set(key, [item]);
  }
  // How much of it a box covers: the area of each sign and mark under it (each counted once), in pixels of the picture.
  return (box, id) => {
    let cost = 0;
    const seen = new Set<unknown>();
    for (let i = Math.floor(box[0] / cell); i <= Math.floor(box[2] / cell); i++) for (let j = Math.floor(box[1] / cell); j <= Math.floor(box[3] / cell); j++) {
      const at = cells.get(i * 65536 + j);
      if (at) for (const o of at) if (o.star !== id && !seen.has(o) && box[0] < o.box[2] && box[2] > o.box[0] && box[1] < o.box[3] && box[3] > o.box[1]) { seen.add(o); cost += Math.max(1, (o.box[2] - o.box[0]) * (o.box[3] - o.box[1])); }
    }
    return cost;
  };
}

/** Where a star's name was written (for picking a name up and moving it by hand). */
export interface NamePlace { id: string; box: Box; /** (D6009) Written across room that lesser names keep clear of (`NameOptions.lesser`). */ over?: boolean; /** The name as written (for what lies under it to give way to its letters alone). */ ink?: { text: string; font: string; x: number; y: number; spacing: number; line: number } }

/**
 * Star names. Capitals come first, then major stars, stars of groups that name their stars, stars
 * with names of their own and, once the map is zoomed in, stars known only by a catalogue number;
 * within each, brighter before fainter. A name that would cover one already written is tried on the
 * star's other sides and otherwise left out; a name set to show always, or moved by hand, is written
 * where it was put whatever is there. Dimmed stars are not named. Returns where each name was written.
 */
export interface NameOptions {
  /** Only work out where the names go, without writing them (a shot's spotlight needs to know). */
  measure?: boolean;
  /** How strongly a star's name is written, as a shot brings names on (null: as usual). A name keeps its room while it is not there. */
  alphaOf?: (id: string) => number | null;
  /** (D6009) Room that only the lesser names keep clear of (a power's name, when it is written under the stars' names): the names of capitals, of major stars and those the user placed stand across it. */
  lesser?: Box[];
  /** (D6015) Who holds each star (the renderer's marks): a held star's name takes a share of its holder's colour (`names.holderTint`). */
  holders?: StarMarks['rings'];
  /** (D6018) The map's routes at the moment: where the look asks, names follow them (`names.routes`, `names.meetWeight`, `names.offLines`). */
  travel?: Travel;
}

/**
 * (D6020) The stars whose names the look will write at this zoom, as `drawStarNames` chooses them (all but what a
 * single star's own settings and the routes add): each with whether its name carries a line of data. For the labels
 * that keep clear of the stars' names before those are placed (`places.clearNames`): from afar a chart that thins
 * its names (`names.thin`) writes a few dozen of a thousand, and only those take room. `stars`: the stars shown.
 */
export function likelyNamed(view: View, stars: ReadonlyArray<Star>, look: Look): Map<string, boolean> {
  const pxPerLy = 1 / lightYearsPerPixel(view) / view.unit, showNumbered = pxPerLy >= 24, which = look.str('names.which');
  const thinNames = look.on('names.thin'), dataFor = look.str('names.data'), dataBright = dataFor === 'bright';
  const thin = thinNames || dataBright ? thinningOf(stars, pxPerLy, look.num('names.thinMost') || 36, look.num('names.thinNear')) : null;
  const dataFrom = thin && dataBright ? thin.magnitude(look.num('names.dataThin')) : Infinity;
  const out = new Map<string, boolean>();
  for (const s of stars) {
    if (s.visibility !== 0) continue;
    const o = s.rank === 2 ? -3 : s.rank === 1 ? -2 : s.numbered ? 2 : 1;
    if (o === 2 && !showNumbered) continue;
    if (thinNames && o > 0 && !thin!.has(s)) continue;
    if (!(which === 'all' || (which === 'named' ? o < 2 : o < 0))) continue;
    out.set(s.id, dataFor !== 'none' && dataFor !== '' && dataShown(dataFor, s, dataFrom));
  }
  return out;
}

export function drawStarNames(ctx: CanvasRenderingContext2D, view: View, stars: Star[], scene: StarScene, cfg: Pick<StarMapSettings, 'heights' | 'depthFor'> & Partial<SlabSettings> & Partial<Pick<StarMapSettings, 'stalks'>>, look: Look, known: Set<string> | null = null, taken: Box[] = [], opts: NameOptions = {}): NamePlace[] {
  const u = view.unit;
  const pxPerLy = 1 / lightYearsPerPixel(view) / u;
  const showNumbered = pxPerLy >= 24;
  const which = look.str('names.which');
  const singled = (s: Star): boolean => (scene.groupsOf.get(s.id) ?? []).some((g) => g.visible && g.style.named);
  const order = (s: Star): number => (s.rank === 2 ? -3 : s.rank === 1 ? -2 : singled(s) ? -1 : s.numbered ? 2 : 1);
  const forced = (p: Placed): boolean => p.sl.nameShow === 'always' || p.sl.dx !== 0 || p.sl.dy !== 0;
  // (D6018) Null in every look before the Route diagram: what the routes tell the names (star-diagram.ts).
  const guide = nameGuide(ctx, view, stars, scene.byId, look, opts.travel), byRoutes = guide ? look.str('names.routes') : 'rule', meetWeight = !!guide && look.on('names.meetWeight');
  // (D6019) Off in every look before the Survey chart: from afar only the brightest and the nearest stars are named
  // (`names.thin`), the brightest of them in bold (`names.brightBold`) and with the line of data (`names.data`: bright).
  const thinNames = look.on('names.thin'), brightBold = look.on('names.brightBold'), dataBright = look.str('names.data') === 'bright';
  const thin = thinNames || brightBold || dataBright ? thinningOf(stars, pxPerLy, look.num('names.thinMost') || 36, look.num('names.thinNear')) : null;
  const boldFrom = thin && brightBold ? thin.magnitude(look.num('names.brightShare')) : -Infinity, dataFrom = thin && dataBright ? thin.magnitude(look.num('names.dataThin')) : Infinity;
  const wanted = (p: Placed): boolean => {
    if (p.sl.nameShow === 'never') return false;
    if (forced(p)) return true;
    if (byRoutes === 'only') return guide!.on(p.s.id) > 0;
    if (byRoutes === 'first' && guide!.on(p.s.id) > 0) return true;
    const o = order(p.s);
    if (o === 2 && !showNumbered) return false;
    if (thinNames && o > 0 && !thin!.has(p.s)) return false;
    return which === 'all' || (which === 'named' ? o < 2 : o < 0);
  };
  const list = place(view, stars.filter((s) => s.visibility === 0 && (!known || known.has(s.id)) && !(cfg.slab === 'faint' && !inSlab(cfg, s.height))), scene, look).filter(wanted)
    .sort((a, b) => Number(forced(b)) - Number(forced(a)) || (guide && byRoutes !== 'rule' ? guide.on(b.s.id) - guide.on(a.s.id) : 0) || order(a.s) - order(b.s) || a.s.absMag - b.s.absMag || (a.s.id < b.s.id ? -1 : 1));
  // Space already spoken for (the names of powers): star names are written beside it, never across it.
  const boxes: Box[] = [...taken];
  const named: Placed[] = [];
  const out: NamePlace[] = [];
  const font = fontCss(look.get('names.font')), base = look.num('names.size'), weight = Number(look.str('names.weight')) || 600;
  const italic = look.on('names.italic') ? 'italic ' : '', upper = look.on('names.upper'), spacing = look.num('names.spacing');
  // (D6015) On a display the names' colour turns with the display's (`screen.hue`); 0 everywhere else.
  const halo = look.str('names.halo'), haloWidth = look.num('names.haloWidth'), colourAll = displayInk((k) => look.get(k), look.str('names.colour'));
  const holderTint = opts.holders ? look.num('names.holderTint') : 0;
  const nameInk = (p: Placed): string => p.sl.nameColour || (holderTint > 0 ? holderTinted(colourAll, opts.holders!.get(p.s.id)?.color, holderTint) : colourAll);
  const pad = Math.max(0, 2 + 7 * (look.num('names.room') - 1)) * u;
  const spaced = 'letterSpacing' in ctx;
  // (D6009) Off in every classic look: capitals' names in capital letters, major stars' names at least semi-bold; and a name stands clear of a map sign by the sign's own size.
  const capitalUpper = look.on('names.capitalUpper'), majorWeight = look.on('names.majorWeight'), signs = starsOf(look)?.radius ?? null, capitalUpright = look.on('names.capitalUpright');
  // (D6015) None in every look before the Command table: a small line of the star's own data under its name (star-look/star-data.ts).
  const dataFor = look.str('names.data'), dataParts = { cls: look.on('names.dataClass'), brightness: look.on('names.dataMag'), height: look.on('names.dataHeight'), figures: look.str('names.dataForm') === 'figures' }, dataShare = look.num('names.dataSize'), dataAlpha = look.num('names.dataOpacity');
  const dataFamily = look.str('names.dataFont') === 'mono' ? fontCss('mono') : font, dataFloor = look.str('names.dataForm') === 'figures' ? 10.5 * u * base : 0;
  // (D6019) Off in every look before the Survey chart: a name keeps off every other star's sign and whatever its drawing puts by a star (`names.offStars`).
  const solid = look.on('names.offStars') ? solidGrid(view, stars, scene, cfg, look) : null;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  for (const star of list) {
    // (D6018) Where a diagram lies on the plane of a map seen in 3D, a stop's name stays with the stop, not with the star over it.
    const stopAt = guide?.at(star.s.id), p = stopAt ? { ...star, x: stopAt[0], y: stopAt[1] } : star;
    const must = forced(p);
    if (!must && (p.x < 0 || p.y < 0 || p.x > view.width || p.y > view.height)) continue;
    // A close companion shares its brighter neighbour's name until the map is zoomed in enough to part them.
    if (!must && p.s.system && named.some((q) => q.s.system === p.s.system && Math.hypot(q.x - p.x, q.y - p.y) < 14 * u)) continue;
    const o = order(p.s), met = guide && byRoutes !== 'rule' ? guide.on(p.s.id) : 0;
    // (D6018) A stop is named by its place in the network, not by the star's brightness: a capital largest, then where routes meet.
    const size = (met > 0 ? (o === -3 ? 19 : met > 1 ? 17 : 15.5) : o === 2 ? 13 : o === -3 ? 22 : o === -2 || p.s.absMag < 3 ? 20 : 16) * u * base * p.sl.nameScale;
    ctx.font = `${capitalUpright && p.s.rank === 2 ? '' : italic}${met > 0 ? (o === -3 || (meetWeight && met > 1) ? Math.max(weight, 700) : weight) : o === 2 ? 400 : o === -3 || p.s.absMag <= boldFrom || (brightBold && o === -2) ? Math.max(weight, 700) : majorWeight && o === -2 ? Math.max(weight, 600) : weight} ${size.toFixed(1)}px ${font}`;
    const gapEm = spaced ? spacing * size : 0;
    if (spaced) ctx.letterSpacing = `${gapEm.toFixed(2)}px`;
    const name = upper || (capitalUpper && p.s.rank === 2) ? p.s.name.toUpperCase() : p.s.name;
    const data = dataFor !== 'none' && dataFor !== '' && dataShown(dataFor, p.s, dataFrom) ? starDataLine(p.s, dataParts) : '';
    // (Where the line of data gives the height, the name does not give it again.)
    const text = cfg.heights && showsDepth(cfg, scene, p.s) && !(data && dataParts.height) ? `${name}  ${heightText(p.s.height)}` : name;
    const body = guide?.body(p.s.id, p.sl.scale) ?? (signs && p.sl.symbol === 'dot' ? signs(look, p.sl, p.s, view.camera.zoom) * u * p.tone.scale * Math.sqrt(p.k) : p.r);
    const nameW = ctx.measureText(text).width - gapEm, gap = body + (p.sl.symbol !== 'dot' ? 8 : signs ? 5 : 4) * u, h = size * 1.15;
    // The line of data stands under the name, left edge to left edge: the two are placed as one block, `dh` taller and as wide as the wider.
    const dsize = data ? Math.max(size * dataShare, dataFloor) : 0, dh = data ? dsize * 1.25 : 0, dfont = data ? `400 ${dsize.toFixed(1)}px ${dataFamily}` : '', nfont = ctx.font;
    let w = nameW;
    if (data) { ctx.font = dfont; if (spaced) ctx.letterSpacing = `${(spacing * dsize).toFixed(2)}px`; w = Math.max(nameW, ctx.measureText(data).width - (spaced ? spacing * dsize : 0)); ctx.font = nfont; if (spaced) ctx.letterSpacing = `${gapEm.toFixed(2)}px`; }
    const sides: Record<string, [number, number]> = { right: [p.x + gap, p.y - dh / 2], left: [p.x - gap - w, p.y - dh / 2], above: [p.x - w / 2, p.y - gap - h / 2 - dh], below: [p.x - w / 2, p.y + gap + h / 2] };
    let tries: Array<[number, number]> = p.sl.nameSide !== 'auto' && sides[p.sl.nameSide] ? [sides[p.sl.nameSide]] : [sides.right, sides.left, sides.above, sides.below];
    // (D6019) Where names keep off the stars: the four corners are tried too, and places a little further out; a place
    // that covers another star's sign or a height mark is not taken. Only the names that must read from afar (a capital,
    // a major star, the brightest and the nearest) are written in a crowd all the same, where they cover least.
    if (solid && tries.length > 1) {
      const d = gap * 0.74, e = gap + 9 * u;
      tries = [...tries, [p.x + d, p.y - d - h * 0.3 - dh], [p.x + d, p.y + d + h * 0.3], [p.x - d - w, p.y - d - h * 0.3 - dh], [p.x - d - w, p.y + d + h * 0.3],
        [p.x + e, p.y - dh / 2], [p.x - e - w, p.y - dh / 2], [p.x - w / 2, p.y - e - h / 2 - dh], [p.x - w / 2, p.y + e + h / 2],
        [p.x + e * 0.8, p.y - e * 0.8 - h * 0.3 - dh], [p.x + e * 0.8, p.y + e * 0.8 + h * 0.3], [p.x - e * 0.8 - w, p.y - e * 0.8 - h * 0.3 - dh], [p.x - e * 0.8 - w, p.y + e * 0.8 + h * 0.3]];
      const costs = new Map(tries.map((t) => [t, solid([t[0], t[1] - h / 2, t[0] + w, t[1] + h / 2 + dh], p.s.id)]));
      const sure = o < 0 || (!!thin && thin.has(p.s, look.num('names.brightShare')));
      tries = [...tries.filter((t) => costs.get(t) === 0), ...(sure ? tries.filter((t) => costs.get(t)! > 0).sort((a, b) => costs.get(a)! - costs.get(b)!) : [])];
    }
    // (D6018) Where names keep off the routes: the four corners are tried too, and the sides that cover least of the lines, pills and stops come first.
    if (guide && tries.length > 1 && look.on('names.offLines')) {
      const d = gap * 0.74, cost = ([tx, ty]: [number, number]): number => guide.cost([tx - pad, ty - h / 2, tx + w + pad, ty + h / 2 + dh], p.s.id);
      tries = [...tries, [p.x + d, p.y - d - h * 0.3 - dh], [p.x + d, p.y + d + h * 0.3], [p.x - d - w, p.y - d - h * 0.3 - dh], [p.x - d - w, p.y + d + h * 0.3]] as Array<[number, number]>;
      // Further out as well, at a small price: taken only where every place close by would cover a line, a pill or a stop.
      const far: Array<[number, number]> = [[p.x + gap * 2.4, p.y - dh / 2], [p.x - gap * 2.4 - w, p.y - dh / 2], [p.x - w / 2, p.y - gap * 2 - h / 2 - dh], [p.x - w / 2, p.y + gap * 2 + h / 2], [p.x + gap * 1.6, p.y - gap * 1.4 - h * 0.3 - dh], [p.x + gap * 1.6, p.y + gap * 1.4 + h * 0.3], [p.x - gap * 1.6 - w, p.y - gap * 1.4 - h * 0.3 - dh], [p.x - gap * 1.6 - w, p.y + gap * 1.4 + h * 0.3]];
      tries = [...tries, ...far];
      const costs = new Map(tries.map((t) => [t, cost(t) + (far.includes(t) ? 8 : 0)]));
      // A name never stands on a pill or on another stop: where no other place is free it is left out, as a name with no room is (closer in it shows).
      tries = [...tries].filter((t) => must || costs.get(t)! < 60).sort((a, b) => costs.get(a)! - costs.get(b)!);
    }
    // (D6009) With room that lesser names keep clear of: a greater name first looks for a side clear of it too (the four
    // corners as well), and stands across it only when none is: then on the side where it covers least of it.
    const covers = (tx: number, ty: number): number => { const x = tx + p.sl.dx * u, y = ty + p.sl.dy * u; return (opts.lesser ?? []).filter((b) => !(x + w + pad < b[0] || x - pad > b[2] || y + h / 2 + dh < b[1] || y - h / 2 > b[3])).length; };
    const corners: Array<[number, number]> = [[p.x + gap * 0.8, p.y - gap * 0.5 - h / 2], [p.x + gap * 0.8, p.y + gap * 0.5 + h / 2], [p.x - gap * 0.8 - w, p.y - gap * 0.5 - h / 2], [p.x - gap * 0.8 - w, p.y + gap * 0.5 + h / 2],
      [p.x - w / 2, p.y - gap - h * 1.5], [p.x - w / 2, p.y + gap + h * 1.5], [p.x + gap * 0.6, p.y - gap - h * 1.3], [p.x + gap * 0.6, p.y + gap + h * 1.3]];
    // (D6018: the name of a stop stands across a power's name as a capital's does: in a diagram the stops lead.)
    const rounds: Array<[number, number, boolean]> = opts.lesser?.length && !must && !(met > 0)
      ? [...tries.map(([a, b]): [number, number, boolean] => [a, b, false]), ...(o <= -2 ? [...(p.sl.nameSide === 'auto' ? corners.map(([a, b]): [number, number, boolean] => [a, b, false]) : []), ...[...tries].sort((a, b) => covers(a[0], a[1]) - covers(b[0], b[1])).map(([a, b]): [number, number, boolean] => [a, b, true])] : [])]
      : tries.map(([a, b]): [number, number, boolean] => [a, b, true]);
    for (const [tx, ty, may] of rounds) {
      const x = tx + p.sl.dx * u, y = ty + p.sl.dy * u;
      const box: Box = [x - pad, y - h / 2 - (pad - 2 * u) / 2, x + w + pad, y + h / 2 + dh + (pad - 2 * u) / 2];
      if (!must && boxes.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) continue;
      const across = !!opts.lesser && opts.lesser.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]));
      if (across && !may) continue;
      boxes.push(box);
      named.push(p);
      out.push({ id: p.s.id, box: [x, y - h / 2, x + w, y + h / 2 + dh], ...(across ? { over: true, ink: { text, font: ctx.font, x, y, spacing: gapEm, line: Math.max(1.5, size * 0.37 * Math.max(haloWidth, 0.8)) } } : {}) });
      const shown = opts.measure ? 0 : opts.alphaOf?.(p.s.id) ?? 1;
      if (shown <= 0) break;
      ctx.globalAlpha = shown;
      if (haloWidth > 0) {
        ctx.lineWidth = Math.max(1.5, size * 0.37 * haloWidth);
        ctx.strokeStyle = halo;
        ctx.strokeText(text, x, y);
      }
      ctx.fillStyle = nameInk(p);
      ctx.globalAlpha = (o === 2 ? 0.75 : 1) * shown;
      ctx.fillText(text, x, y);
      if (data) {
        const dy = y + h / 2 + dh * 0.42;
        ctx.font = dfont;
        if (spaced) ctx.letterSpacing = `${(spacing * dsize).toFixed(2)}px`;
        ctx.globalAlpha = shown;
        if (haloWidth > 0) { ctx.lineWidth = Math.max(1.5, dsize * 0.37 * haloWidth); ctx.strokeStyle = halo; ctx.strokeText(data, x, dy); }
        ctx.globalAlpha = dataAlpha * shown;
        ctx.fillStyle = nameInk(p);
        ctx.fillText(data, x, dy);
      }
      ctx.globalAlpha = 1;
      break;
    }
  }
  if (spaced) ctx.letterSpacing = '0px';
  ctx.restore();
  return out;
}
