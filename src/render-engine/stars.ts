// The stars of a star map: the nearby-stars catalogue (HYG, converted by scripts/fetch-hyg.mjs) and
// how it is drawn. Like the Earth basemap it is reference data only: it is not part of the parcel map
// and never changes history.
import type { View } from './camera.ts';
import { lightYearsPerPixel } from './camera.ts';
import { galacticToMap, planeToLonLat, laneArc, showsDepth, type StarMapSettings } from '../world-model/star-map.ts';

export type StarClass = 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M' | 'L' | 'T' | 'W' | '?';

export interface StarFile {
  format: string; dataset: string; version: string; radiusLy: number; frame: string;
  /** [id, name, x, y, z, class, spectrum, absoluteMagnitude, systemId, designation] */
  stars: Array<[number, string, number, number, number, string, string, number, number, string]>;
}

export interface Star {
  id: number; name: string;
  /** Position on the map in light-years (x right, y up: the galactic centre is up). */
  x: number; y: number;
  /** Height above (+) or below (−) the map's plane, in light-years. */
  height: number;
  /** Distance from the Sun in light-years (in space, not on the map). */
  distance: number;
  /** The same position as the kernel's longitude and latitude (degrees). */
  lon: number; lat: number;
  cls: StarClass; spectrum: string; absMag: number;
  /** The id of the primary star of this star's system. */
  system: number;
  /** Catalogue designation when the name is something else; '' when the name is the designation. */
  designation: string;
}

export interface StarCatalogue { dataset: string; version: string; radiusLy: number; stars: Star[]; byId: Map<number, Star> }

export function decodeStarCatalogue(file: StarFile): StarCatalogue {
  if (file.format !== 'mapmaker-stars-1' || file.frame !== 'galactic') throw new Error('The star catalogue file is not in a format this version understands.');
  const stars = file.stars.map(([id, name, gx, gy, gz, cls, spectrum, absMag, system, designation]): Star => {
    const [x, y, height] = galacticToMap(gx, gy, gz);
    const [lon, lat] = planeToLonLat(x, y);
    return { id, name, x, y, height, distance: Math.hypot(gx, gy, gz), lon, lat, cls: cls as StarClass, spectrum, absMag, system, designation };
  });
  return { dataset: file.dataset, version: file.version, radiusLy: file.radiusLy, stars, byId: new Map(stars.map((s) => [s.id, s])) };
}

let loading: Promise<StarCatalogue> | null = null;

/** Load the nearby-stars catalogue once from the interface's data folder. */
export function loadStarCatalogue(url = 'data/stars/hyg-50ly.json'): Promise<StarCatalogue> {
  if (!loading) {
    loading = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error('The star catalogue could not be loaded.');
      return decodeStarCatalogue(await res.json() as StarFile);
    });
    loading.catch(() => { loading = null; });
  }
  return loading;
}

/** The stars a map shows with its settings. */
export function shownStars(cat: StarCatalogue, cfg: Pick<StarMapSettings, 'catalogue' | 'faintest'>): Star[] {
  if (cfg.catalogue !== cat.dataset) return [];
  const limit = cfg.faintest;
  return limit === null ? cat.stars : cat.stars.filter((s) => s.absMag <= limit);
}

/** The real distance between two stars in light-years (in space, not on the map). */
export function starDistance(a: Star, b: Star): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.height - b.height);
}

/** The stars really within `range` light-years of a star (nearest first), with their real and on-the-map distances. */
export function neighboursOf(stars: Star[], of: Star, range: number): Array<{ star: Star; distance: number; onMap: number }> {
  const out: Array<{ star: Star; distance: number; onMap: number }> = [];
  for (const s of stars) {
    if (s.id === of.id) continue;
    const distance = starDistance(of, s);
    if (distance <= range) out.push({ star: s, distance, onMap: Math.hypot(of.x - s.x, of.y - s.y) });
  }
  return out.sort((p, q) => p.distance - q.distance || p.star.id - q.star.id);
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
export function laneShape(a: Star, b: Star, x1: number, y1: number, x2: number, y2: number, pxPerLy: number, arcs: boolean): LaneShape {
  const { apex, distance } = laneArc(Math.hypot(a.x - b.x, a.y - b.y), a.height - b.height);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const len = Math.hypot(x2 - x1, y2 - y1);
  let nx = len > 1e-9 ? (y2 - y1) / len : 0, ny = len > 1e-9 ? -(x2 - x1) / len : -1;
  if (ny > 1e-9 || (Math.abs(ny) <= 1e-9 && nx > 0)) { nx = -nx; ny = -ny; }
  const h = arcs ? apex * pxPerLy : 0;
  return { cx: mx + nx * 2 * h, cy: my + ny * 2 * h, ax: mx + nx * h, ay: my + ny * h, nx, ny, distance };
}

/**
 * Lanes between stars: arcs that show depth (or straight lines), with the real distance written on
 * each. A lane is drawn only while both of its stars are shown.
 */
export function drawStarLanes(ctx: CanvasRenderingContext2D, view: View, stars: Star[], cfg: Pick<StarMapSettings, 'lanes' | 'laneArcs' | 'laneDistances'>, style: StarStyle): void {
  if (!cfg.lanes.length) return;
  const u = view.unit, pxPerLy = 1 / lightYearsPerPixel(view);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${(14 * u).toFixed(1)}px ${style.font}`;
  const byId = new Map(stars.map((s) => [s.id, s]));
  for (const [ia, ib] of cfg.lanes) {
    const a = byId.get(ia), b = byId.get(ib);
    if (!a || !b) continue;
    const p = view.projection([a.lon, a.lat]), q = view.projection([b.lon, b.lat]);
    if (!p || !q) continue;
    const sh = laneShape(a, b, p[0], p[1], q[0], q[1], pxPerLy, cfg.laneArcs);
    ctx.strokeStyle = style.lane;
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(sh.cx, sh.cy, q[0], q[1]); ctx.stroke();
    if (cfg.laneDistances) {
      const text = `${sh.distance.toFixed(1)} ly`;
      const x = sh.ax + sh.nx * 11 * u, y = sh.ay + sh.ny * 11 * u;
      ctx.lineWidth = 3 * u;
      ctx.strokeStyle = style.nameHalo;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = style.lane;
      ctx.fillText(text, x, y);
    }
  }
  ctx.restore();
}

/** The shown star nearest to a map position, within `maxLy` light-years on the map (null if none). */
export function nearestStar(stars: Star[], x: number, y: number, maxLy: number): Star | null {
  let best: Star | null = null, bd = maxLy;
  for (const s of stars) {
    const d = Math.hypot(s.x - x, s.y - y);
    // Of stars at the same spot (a close pair), the brighter one answers.
    if (d < bd - 1e-9 || (best && Math.abs(d - bd) <= 1e-9 && s.absMag < best.absMag)) { best = s; bd = d; }
  }
  return best;
}

export const STAR_COLOURS: Record<StarClass, string> = {
  O: '#9bb0ff', B: '#aabfff', A: '#cfdaff', F: '#f8f7ff', G: '#fff1d6', K: '#ffd09a', M: '#ffa26b',
  L: '#d9805a', T: '#b0607a', W: '#c4d6ff', '?': '#c9c9c9',
};

export const STAR_CLASS_NAMES: Record<StarClass, string> = {
  O: 'blue giant (class O)', B: 'blue-white star (class B)', A: 'white star (class A)', F: 'yellow-white star (class F)',
  G: 'yellow star like the Sun (class G)', K: 'orange star (class K)', M: 'red dwarf (class M)', L: 'brown dwarf (class L)',
  T: 'brown dwarf (class T)', W: 'white dwarf', '?': 'type not catalogued',
};

export interface StarStyle { name: string; nameHalo: string; grid: string; gridText: string; lane: string; font: string }

/** The drawn radius of a star in design pixels: brighter stars are larger, and all grow a little when zoomed in. */
export function starRadius(absMag: number, zoom: number): number {
  const base = Math.max(1.1, Math.min(6, 4.6 - 0.28 * absMag));
  return base * Math.max(0.8, Math.min(2, 1 + 0.12 * zoom));
}

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

interface Placed { s: Star; x: number; y: number; r: number }

/** Stars on screen (in the unrotated frame of the view), faintest first so bright stars end on top. */
function place(view: View, stars: Star[]): Placed[] {
  const out: Placed[] = [];
  const reach = Math.hypot(view.width, view.height) / 2 + 40 * view.unit;
  const cx = view.width / 2, cy = view.height / 2;
  for (const s of stars) {
    const p = view.projection([s.lon, s.lat]);
    if (!p || Math.hypot(p[0] - cx, p[1] - cy) > reach) continue;
    out.push({ s, x: p[0], y: p[1], r: starRadius(s.absMag, view.camera.zoom) * view.unit });
  }
  return out.sort((a, b) => b.s.absMag - a.s.absMag || a.s.id - b.s.id);
}

export function drawStars(ctx: CanvasRenderingContext2D, view: View, stars: Star[], cfg?: Pick<StarMapSettings, 'stalks' | 'depthFor' | 'featured'>): void {
  const u = view.unit, pxPerLy = 1 / lightYearsPerPixel(view);
  const placed = place(view, stars);
  ctx.save();
  // Stalks first, under every star: from the star's place on the plane to its real height at the
  // map's own scale, up for above the plane and down (dashed) for below, ending in a small foot.
  if (cfg?.stalks) for (const { s, x, y, r } of placed) {
    const len = s.height * pxPerLy;
    if (!showsDepth(cfg, s.id) || Math.abs(len) < r + 3 * u) continue;
    ctx.strokeStyle = rgba(STAR_COLOURS[s.cls] ?? STAR_COLOURS['?'], 0.8);
    ctx.lineWidth = Math.max(1, 1.4 * u);
    ctx.setLineDash(len < 0 ? [3 * u, 3 * u] : []);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - len); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x - 3.5 * u, y - len); ctx.lineTo(x + 3.5 * u, y - len); ctx.stroke();
  }
  for (const { s, x, y, r } of placed) {
    const colour = STAR_COLOURS[s.cls] ?? STAR_COLOURS['?'];
    if (cfg?.featured.includes(s.id)) {
      ctx.strokeStyle = rgba(colour, 0.9);
      ctx.lineWidth = 1.3 * u;
      ctx.beginPath(); ctx.arc(x, y, r + 5 * u, 0, Math.PI * 2); ctx.stroke();
    }
    const glow = r * 3.4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, glow);
    g.addColorStop(0, rgba(colour, 0.55));
    g.addColorStop(0.3, rgba(colour, 0.22));
    g.addColorStop(1, rgba(colour, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, glow, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** How a height is written after a star's name. */
export function heightText(height: number): string {
  const v = Math.abs(height) < 0.05 ? 0 : height;
  return v === 0 ? '0' : `${v > 0 ? '↑' : '↓'}${Math.abs(v).toFixed(1)}`;
}

/**
 * Star names. The Sun and stars with names of their own come first, then brighter before fainter;
 * a name that would cover one already written is tried on the star's other sides and otherwise left
 * out. Stars known only by a catalogue number are named once the map is zoomed in.
 */
export function drawStarNames(ctx: CanvasRenderingContext2D, view: View, stars: Star[], cfg: Pick<StarMapSettings, 'heights' | 'depthFor' | 'featured'>, style: StarStyle): void {
  const u = view.unit;
  const pxPerLy = 1 / lightYearsPerPixel(view) / u;
  const showCatalogueNames = pxPerLy >= 24;
  const featured = new Set(cfg.featured);
  const rank = (s: Star) => (s.id === 0 ? 0 : s.designation ? 1 : 2);
  // Featured stars are named first, whatever they are called.
  const order = (s: Star) => (featured.has(s.id) ? -1 : rank(s));
  const list = place(view, stars).filter((p) => showCatalogueNames || order(p.s) < 2)
    .sort((a, b) => order(a.s) - order(b.s) || a.s.absMag - b.s.absMag || a.s.id - b.s.id);
  const boxes: Array<[number, number, number, number]> = [];
  const named: Placed[] = [];
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const p of list) {
    if (p.x < 0 || p.y < 0 || p.x > view.width || p.y > view.height) continue;
    // A close companion shares its brighter neighbour's name until the map is zoomed in enough to part them.
    if (named.some((q) => q.s.system === p.s.system && Math.hypot(q.x - p.x, q.y - p.y) < 14 * u)) continue;
    const size = (rank(p.s) === 2 ? 13 : p.s.absMag < 3 || p.s.id === 0 ? 20 : 16) * u;
    ctx.font = `${rank(p.s) === 2 ? 400 : 600} ${size.toFixed(1)}px ${style.font}`;
    const text = cfg.heights && showsDepth(cfg, p.s.id) ? `${p.s.name}  ${heightText(p.s.height)}` : p.s.name;
    const w = ctx.measureText(text).width, gap = p.r + 4 * u, h = size * 1.15;
    const tries: Array<[number, number]> = [[p.x + gap, p.y], [p.x - gap - w, p.y], [p.x - w / 2, p.y - gap - h / 2], [p.x - w / 2, p.y + gap + h / 2]];
    for (const [x, y] of tries) {
      const box: [number, number, number, number] = [x - 2 * u, y - h / 2, x + w + 2 * u, y + h / 2];
      if (boxes.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) continue;
      boxes.push(box);
      named.push(p);
      ctx.textAlign = 'left';
      ctx.lineWidth = Math.max(2, size * 0.22);
      ctx.strokeStyle = style.nameHalo;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = style.name;
      ctx.globalAlpha = rank(p.s) === 2 ? 0.75 : 1;
      ctx.fillText(text, x, y);
      ctx.globalAlpha = 1;
      break;
    }
  }
  ctx.restore();
}

const GRID_STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10];

/**
 * The grid of a star map: rings of equal distance from the Sun (on the map's plane), spokes every
 * 30° of galactic longitude, and a marker for the direction of the galactic centre.
 */
export function drawStarGrid(ctx: CanvasRenderingContext2D, view: View, radiusLy: number, style: StarStyle): void {
  const u = view.unit;
  const pxPerLy = 1 / lightYearsPerPixel(view);
  const o = view.projection([0, 0]);
  if (!o) return;
  const step = GRID_STEPS.find((s) => s * pxPerLy >= 70 * u) ?? 10;
  const cx = view.width / 2, cy = view.height / 2, half = Math.hypot(view.width, view.height) / 2;
  const d = Math.hypot(o[0] - cx, o[1] - cy);
  ctx.save();
  ctx.strokeStyle = style.grid;
  ctx.fillStyle = style.gridText;
  ctx.font = `${(14 * u).toFixed(1)}px ${style.font}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  const n = Math.round(radiusLy / step);
  for (let i = 1; i <= n; i++) {
    const ly = i * step, r = ly * pxPerLy;
    if (Math.abs(d - r) > half) continue; // this ring does not cross the frame
    const major = Math.abs(ly / (step * 5) - Math.round(ly / (step * 5))) < 1e-6 || i === n;
    ctx.lineWidth = (major ? 1.1 : 0.7) * u;
    ctx.beginPath(); ctx.arc(o[0], o[1], r, 0, Math.PI * 2); ctx.stroke();
    if (major || step >= 10) ctx.fillText(`${Number(ly.toFixed(1))} ly`, o[0] + 4 * u, o[1] - r - 2 * u);
  }
  const edge = radiusLy * pxPerLy;
  ctx.lineWidth = 0.7 * u;
  ctx.beginPath();
  for (let a = 0; a < 360; a += 30) {
    const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
    ctx.moveTo(o[0] + c * step * pxPerLy, o[1] + s * step * pxPerLy);
    ctx.lineTo(o[0] + c * edge, o[1] + s * edge);
  }
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillText('▲ galactic centre', o[0], o[1] - edge - 24 * u);
  ctx.restore();
}
