// How the stars of a star map are drawn. The stars themselves are the project's own rows (see
// world-model/stars.ts); like the Earth basemap, drawing them never changes the parcel map or history.
import type { View } from './camera.ts';
import { lightYearsPerPixel } from './camera.ts';
import { laneArc, type StarMapSettings } from '../world-model/star-map.ts';
import type { Star, StarClass, StarScene } from '../world-model/stars.ts';
import type { Look, StarLook } from '../star-look/look.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba } from '../star-look/colour.ts';

/**
 * The stars a map shows: everything but hidden stars and, with a brightness limit set, the stars
 * fainter than it (major stars and capitals are never filtered out by brightness).
 * `withHidden` adds the hidden ones back, for the editing view that shows them as ghosts.
 */
export function shownStars(scene: StarScene, cfg: Pick<StarMapSettings, 'faintest'>, withHidden = false): Star[] {
  const limit = cfg.faintest;
  return scene.stars.filter((s) => (withHidden || s.visibility !== 2) && (limit === null || s.absMag <= limit || s.rank > 0));
}

/** Whether a star gets its height written and its stalk drawn, by the map's depth setting. */
export function showsDepth(cfg: Pick<StarMapSettings, 'depthFor'>, scene: StarScene, starId: string): boolean {
  return cfg.depthFor === 'all' || !scene.groupById.has(cfg.depthFor) || scene.groupById.get(cfg.depthFor)!.members.has(starId);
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

function dashOf(kind: string, w: number): number[] {
  return kind === 'dashed' ? [5 * w, 3.5 * w] : kind === 'dotted' ? [0.01, 2.6 * w] : [];
}

/**
 * Lanes between stars: arcs that show depth (or straight lines), with the real distance written on
 * each. A lane is drawn only while both of its stars are shown.
 */
export function drawStarLanes(ctx: CanvasRenderingContext2D, view: View, stars: Star[], cfg: Pick<StarMapSettings, 'lanes' | 'laneArcs' | 'laneDistances'>, look: Look): void {
  if (!cfg.lanes.length) return;
  const u = view.unit, pxPerLy = 1 / lightYearsPerPixel(view);
  const colour = look.str('lanes.colour'), width = look.num('lanes.width') * u, glow = look.num('lanes.glow'), size = 14 * look.num('lanes.labelSize') * u;
  ctx.save();
  ctx.globalAlpha = look.num('lanes.opacity');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${size.toFixed(1)}px ${fontCss(look.get('grid.font'))}`;
  const byId = new Map(stars.map((s) => [s.id, s]));
  for (const [ia, ib] of cfg.lanes) {
    const a = byId.get(ia), b = byId.get(ib);
    if (!a || !b) continue;
    const p = view.projection([a.lon, a.lat]), q = view.projection([b.lon, b.lat]);
    if (!p || !q) continue;
    const sh = laneShape(a, b, p[0], p[1], q[0], q[1], pxPerLy, cfg.laneArcs);
    const line = (): void => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(sh.cx, sh.cy, q[0], q[1]); ctx.stroke(); };
    if (glow > 0) {
      ctx.strokeStyle = rgba(colour, 0.14 * glow);
      ctx.lineWidth = width * 6; line();
      ctx.strokeStyle = rgba(colour, 0.22 * glow);
      ctx.lineWidth = width * 3; line();
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash(dashOf(look.str('lanes.dash'), width));
    line();
    ctx.setLineDash([]);
    if (cfg.laneDistances) {
      const text = `${sh.distance.toFixed(1)} ly`;
      // Beside the lane's highest point, clear of the line whichever way the lane runs.
      const off = size * 0.8 + (Math.abs(sh.nx) * ctx.measureText(text).width) / 2;
      const x = sh.ax + sh.nx * off, y = sh.ay + sh.ny * off;
      ctx.lineWidth = size * 0.22;
      ctx.strokeStyle = look.str('names.halo');
      ctx.strokeText(text, x, y);
      ctx.fillStyle = colour;
      ctx.fillText(text, x, y);
    }
  }
  ctx.restore();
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

interface Placed { s: Star; x: number; y: number; r: number; sl: StarLook }

/**
 * What the territories add to the stars: a ring in the holder's colour round each held star (with a
 * second, broken ring in the colour of an occupier, or a dotted one for a rival claimant), and the
 * stars that lie in known space (null: every star is known).
 */
export interface StarMarks {
  rings: Map<string, { color: string; second?: string; dotted?: boolean }>;
  known: Set<string> | null;
}

/** Stars on screen (in the unrotated frame of the view), faintest first so bright stars end on top. */
function place(view: View, stars: Star[], scene: StarScene, look: Look): Placed[] {
  const out: Placed[] = [];
  const reach = Math.hypot(view.width, view.height) / 2 + 40 * view.unit;
  const cx = view.width / 2, cy = view.height / 2;
  for (const s of stars) {
    const p = view.projection([s.lon, s.lat]);
    if (!p || Math.hypot(p[0] - cx, p[1] - cy) > reach) continue;
    const sl = starLookOf(look, scene, s);
    out.push({ s, x: p[0], y: p[1], r: lookRadius(look, sl, s.absMag, view.camera.zoom, s.rank) * view.unit, sl });
  }
  return out.sort((a, b) => a.s.rank - b.s.rank || b.s.absMag - a.s.absMag || (a.s.id < b.s.id ? -1 : 1));
}

/** The symbol that marks a star (a ring, a diamond…), drawn round it. Returns how far out it reaches. */
function drawSymbol(ctx: CanvasRenderingContext2D, symbol: string, x: number, y: number, r: number, u: number, colour: string): number {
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
export function drawStars(ctx: CanvasRenderingContext2D, view: View, stars: Star[], scene: StarScene, cfg: Pick<StarMapSettings, 'stalks' | 'depthFor'>, look: Look, marks: StarMarks | null = null): void {
  const u = view.unit, pxPerLy = 1 / lightYearsPerPixel(view);
  const placed = place(view, stars, scene, look);
  const faint = look.num('stars.faint'), glowAll = look.num('stars.glow'), glowSize = look.num('stars.glowSize');
  const spikes = look.str('stars.spikes'), spikeLength = look.num('stars.spikeLength'), mark = look.str('stars.markColour');
  ctx.save();
  // Stalks first, under every star: from the star's place on the plane to its real height at the
  // map's own scale, up for above the plane and down (dashed) for below, ending in a small foot.
  if (cfg.stalks) {
    const one = look.str('depth.stalks') === 'one' ? look.str('depth.stalkColour') : '';
    const alpha = look.num('depth.stalkOpacity'), w = Math.max(1, look.num('depth.stalkWidth') * u);
    for (const { s, x, y, r, sl } of placed) {
      const len = s.height * pxPerLy;
      if (s.visibility !== 0 || !showsDepth(cfg, scene, s.id) || Math.abs(len) < r + 3 * u || (marks?.known && !marks.known.has(s.id))) continue;
      ctx.strokeStyle = rgba(one || starColour(look, sl, s), alpha);
      ctx.lineWidth = w;
      ctx.setLineDash(len < 0 ? [3 * u, 3 * u] : []);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - len); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x - 3.5 * u, y - len); ctx.lineTo(x + 3.5 * u, y - len); ctx.stroke();
    }
  }
  for (const { s, x, y, r, sl } of placed) {
    const colour = starColour(look, sl, s);
    if (s.visibility === 2) {
      ctx.strokeStyle = rgba(colour, 0.45);
      ctx.lineWidth = Math.max(1, u);
      ctx.setLineDash([2 * u, 2 * u]);
      ctx.beginPath(); ctx.arc(x, y, Math.max(r, 3 * u), 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    // Dimmed by hand, or beyond the edge of known space: a small faint dot.
    if (s.visibility === 1 || (marks?.known && !marks.known.has(s.id))) {
      ctx.fillStyle = rgba(colour, 0.45);
      ctx.beginPath(); ctx.arc(x, y, Math.max(1, r * 0.6), 0, Math.PI * 2); ctx.fill();
      continue;
    }
    // Faint stars fall back; major stars, capitals and stars given a look of their own never do.
    const bright = Math.max(0, Math.min(1, (4.6 - 0.28 * s.absMag - 1.1) / 3.2));
    const strength = s.rank > 0 || sl.symbol !== 'dot' ? 1 : faint + (1 - faint) * bright;
    const glow = glowAll * sl.glow;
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
/** Where a star's name was written (for picking a name up and moving it by hand). */
export interface NamePlace { id: string; box: Box }

/**
 * Star names. Capitals come first, then major stars, stars of groups that name their stars, stars
 * with names of their own and, once the map is zoomed in, stars known only by a catalogue number;
 * within each, brighter before fainter. A name that would cover one already written is tried on the
 * star's other sides and otherwise left out; a name set to show always, or moved by hand, is written
 * where it was put whatever is there. Dimmed stars are not named. Returns where each name was written.
 */
export function drawStarNames(ctx: CanvasRenderingContext2D, view: View, stars: Star[], scene: StarScene, cfg: Pick<StarMapSettings, 'heights' | 'depthFor'>, look: Look, known: Set<string> | null = null, taken: Box[] = []): NamePlace[] {
  const u = view.unit;
  const pxPerLy = 1 / lightYearsPerPixel(view) / u;
  const showNumbered = pxPerLy >= 24;
  const which = look.str('names.which');
  const singled = (s: Star): boolean => (scene.groupsOf.get(s.id) ?? []).some((g) => g.visible && g.style.named);
  const order = (s: Star): number => (s.rank === 2 ? -3 : s.rank === 1 ? -2 : singled(s) ? -1 : s.numbered ? 2 : 1);
  const forced = (p: Placed): boolean => p.sl.nameShow === 'always' || p.sl.dx !== 0 || p.sl.dy !== 0;
  const wanted = (p: Placed): boolean => {
    if (p.sl.nameShow === 'never') return false;
    if (forced(p)) return true;
    const o = order(p.s);
    if (o === 2 && !showNumbered) return false;
    return which === 'all' || (which === 'named' ? o < 2 : o < 0);
  };
  const list = place(view, stars.filter((s) => s.visibility === 0 && (!known || known.has(s.id))), scene, look).filter(wanted)
    .sort((a, b) => Number(forced(b)) - Number(forced(a)) || order(a.s) - order(b.s) || a.s.absMag - b.s.absMag || (a.s.id < b.s.id ? -1 : 1));
  // Space already spoken for (the names of powers): star names are written beside it, never across it.
  const boxes: Box[] = [...taken];
  const named: Placed[] = [];
  const out: NamePlace[] = [];
  const font = fontCss(look.get('names.font')), base = look.num('names.size'), weight = Number(look.str('names.weight')) || 600;
  const italic = look.on('names.italic') ? 'italic ' : '', upper = look.on('names.upper'), spacing = look.num('names.spacing');
  const halo = look.str('names.halo'), haloWidth = look.num('names.haloWidth'), colourAll = look.str('names.colour');
  const pad = Math.max(0, 2 + 7 * (look.num('names.room') - 1)) * u;
  const spaced = 'letterSpacing' in ctx;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  for (const p of list) {
    const must = forced(p);
    if (!must && (p.x < 0 || p.y < 0 || p.x > view.width || p.y > view.height)) continue;
    // A close companion shares its brighter neighbour's name until the map is zoomed in enough to part them.
    if (!must && p.s.system && named.some((q) => q.s.system === p.s.system && Math.hypot(q.x - p.x, q.y - p.y) < 14 * u)) continue;
    const o = order(p.s);
    const size = (o === 2 ? 13 : o === -3 ? 22 : o === -2 || p.s.absMag < 3 ? 20 : 16) * u * base * p.sl.nameScale;
    ctx.font = `${italic}${o === 2 ? 400 : o === -3 ? Math.max(weight, 700) : weight} ${size.toFixed(1)}px ${font}`;
    const gapEm = spaced ? spacing * size : 0;
    if (spaced) ctx.letterSpacing = `${gapEm.toFixed(2)}px`;
    const name = upper ? p.s.name.toUpperCase() : p.s.name;
    const text = cfg.heights && showsDepth(cfg, scene, p.s.id) ? `${name}  ${heightText(p.s.height)}` : name;
    const w = ctx.measureText(text).width - gapEm, gap = p.r + (p.sl.symbol !== 'dot' ? 8 : 4) * u, h = size * 1.15;
    const sides: Record<string, [number, number]> = { right: [p.x + gap, p.y], left: [p.x - gap - w, p.y], above: [p.x - w / 2, p.y - gap - h / 2], below: [p.x - w / 2, p.y + gap + h / 2] };
    const tries: Array<[number, number]> = p.sl.nameSide !== 'auto' && sides[p.sl.nameSide] ? [sides[p.sl.nameSide]] : [sides.right, sides.left, sides.above, sides.below];
    for (const [tx, ty] of tries) {
      const x = tx + p.sl.dx * u, y = ty + p.sl.dy * u;
      const box: Box = [x - pad, y - h / 2 - (pad - 2 * u) / 2, x + w + pad, y + h / 2 + (pad - 2 * u) / 2];
      if (!must && boxes.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) continue;
      boxes.push(box);
      named.push(p);
      out.push({ id: p.s.id, box: [x, y - h / 2, x + w, y + h / 2] });
      if (haloWidth > 0) {
        ctx.lineWidth = Math.max(1.5, size * 0.37 * haloWidth);
        ctx.strokeStyle = halo;
        ctx.strokeText(text, x, y);
      }
      ctx.fillStyle = p.sl.nameColour || colourAll;
      ctx.globalAlpha = o === 2 ? 0.75 : 1;
      ctx.fillText(text, x, y);
      ctx.globalAlpha = 1;
      break;
    }
  }
  if (spaced) ctx.letterSpacing = '0px';
  ctx.restore();
  return out;
}
