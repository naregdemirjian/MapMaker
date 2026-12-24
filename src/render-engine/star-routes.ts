// Routes, places, regions and the furniture of a star map (title block, legend, scale bar, compass,
// date stamp), drawn from the project's rows (see world-model/routes.ts) and the map's look. Like the
// rest of the renderer nothing here is stored and nothing is random: cloud textures come from fixed
// arithmetic on each region's id, so every machine, the preview and every frame of an export agree.
import type { View } from './camera.ts';
import { lightYearsPerPixel, standPoint, floorToScreen, floorReach, deepPoint } from './camera.ts';
import { laneShape, leanOf } from './stars.ts';
import type { Written } from './star-depth.ts';
import { planeToLonLat } from '../world-model/star-map.ts';
import type { Star } from '../world-model/stars.ts';
import {
  openAt, stopPoints, legDistances, travelYears, yearsText, travelFraction, placePoint, withinRange, regionOutline, outlineCentre, routeTypeName,
  PLACE_KINDS, REGION_KINDS, type Route, type Place, type Region, type RouteType, type StopPoint, type RouteScene,
} from '../world-model/routes.ts';
import type { Look, RouteLook } from '../star-look/look.ts';
import { cueShare } from './star-shot.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba, rgbOf, mix, luminance } from '../star-look/colour.ts';
import { gregorian, type Instant } from '../core-time/index.ts';
import { frameOf, frameRoom, starsOf, territoryOf } from './star-templates.ts';
import { drawInkRegion, inkRegionSample } from './star-antique.ts';
import { drawDustDots, dustDotsSample } from './star-atlas.ts';
import { drawDisplayRegion, displayRegionSample } from './star-command.ts';
import { screenGlow, displayInk } from '../star-look/display-marks.ts';
import { legLengthText } from '../star-look/star-data.ts';
import { drawDiagramRoutes, routeRows } from './star-diagram.ts';

type P = [number, number];

/** A place on the map (light-years) as a point of the flat picture: for what lies on the map itself and is drawn through the floor (see camera.ts applyFloor). */
function floorOf(view: View, x: number, y: number): P | null {
  const p = view.projection(planeToLonLat(x, y));
  return p && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? [p[0], p[1]] : null;
}

/** A place on the map (light-years), `height` above or below it, as a point on screen: for what stands upright. */
function screenOf(view: View, x: number, y: number, height = 0): P | null {
  const [lon, lat] = planeToLonLat(x, y);
  return standPoint(view, lon, lat, height);
}

export function dashes(kind: string, w: number): number[] {
  if (kind === 'dashed') return [5 * w, 3.5 * w];
  if (kind === 'dotted') return [0.01, 2.6 * w];
  if (kind === 'dashdot') return [7 * w, 3 * w, 0.01, 3 * w];
  if (kind === 'long') return [12 * w, 4 * w];
  return [];
}

/** A whole number scrambled into a fraction from 0 to 1 (the same on every machine). */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function noise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function clouds(x: number, y: number, seed: number): number {
  return (noise(x, y, seed) * 4 + noise(x * 2.13 + 7.7, y * 2.13 - 3.1, seed + 1) * 2 + noise(x * 4.37 - 1.3, y * 4.37 + 9.2, seed + 2)) / 7;
}
function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) % 100000;
}
export { screenOf as standingPoint };
const smooth = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- routes

/** One stretch of a route as drawn: points on screen, its real length, and where its label goes. */
export interface Leg {
  pts: P[];
  /** Screen length of each step, and the whole. */
  steps: number[]; screen: number;
  distance: number;
  /** The label's anchor and the direction it stands off the line. */
  ax: number; ay: number; nx: number; ny: number;
  jump: boolean;
  /** (D6018) Which of the route's stops it runs from and to (their places among the route's stops). */
  from: number; to: number;
}

/** A route as it was last drawn, for picking it with the mouse (points on screen). */
export interface DrawnRoute { id: string; pts: P[] }

function stepLengths(pts: P[]): { steps: number[]; screen: number } {
  const steps: number[] = [];
  let screen = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); steps.push(d); screen += d; }
  return { steps, screen };
}

/** A smooth curve through points (Catmull-Rom), each span cut into `n` steps. */
export function smoothThrough(pts: P[], n = 14, closed = false): P[] {
  if (pts.length < 3 && !closed) return pts;
  const out: P[] = [];
  const at = (i: number): P => (closed ? pts[(i + pts.length) % pts.length] : pts[Math.max(0, Math.min(pts.length - 1, i))]);
  const spans = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  if (!closed) out.push(pts[pts.length - 1]);
  return out;
}

/** The stretches of a route on screen. Stretches to a star that is not shown are left out. */
export function legsOf(route: Route, points: StopPoint[], view: View, rl: RouteLook, shown: Set<string>, lift = 1): Leg[] {
  // Arcs show depth on a map seen from above. On a tilted map the stops stand at their real heights
  // and the line between them is the real one, so the arcs flatten out as the map is laid back.
  const pxPerLy = (1 / lightYearsPerPixel(view)) * (1 - leanOf(view));
  const seen = (p: StopPoint) => !p.star || shown.has(p.star.id);
  // (D6018: `lift` is 1 but where a diagram lies on the map's plane in 3D: there a stop stands at so much of its star's height.)
  const scr = points.map((p) => screenOf(view, p.x, p.y, lift === 1 ? p.height : p.height * lift));
  const dist = legDistances(points);
  const legs: Leg[] = [];
  if (route.path === 'free') {
    // One smooth curve through every shown stop; each stretch between two stops is a leg of it.
    const keep = points.map((p, i) => (seen(p) && scr[i] ? i : -1)).filter((i) => i >= 0);
    if (keep.length < 2) return legs;
    const n = 14, curve = smoothThrough(keep.map((i) => scr[i]!), n);
    for (let k = 0; k + 1 < keep.length; k++) {
      const pts = curve.slice(k * n, k * n + n + 1);
      const { steps, screen } = stepLengths(pts);
      const mid = pts[Math.floor(pts.length / 2)], before = pts[Math.max(0, Math.floor(pts.length / 2) - 1)];
      const len = Math.hypot(mid[0] - before[0], mid[1] - before[1]) || 1;
      let nx = (mid[1] - before[1]) / len, ny = -(mid[0] - before[0]) / len;
      if (ny > 0) { nx = -nx; ny = -ny; }
      let d = 0;
      for (let i = keep[k]; i < keep[k + 1]; i++) d += dist[i];
      legs.push({ pts, steps, screen, distance: d, ax: mid[0], ay: mid[1], nx, ny, jump: false, from: keep[k], to: keep[k + 1] });
    }
    return legs;
  }
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1], p = scr[i], q = scr[i + 1];
    if (!p || !q || !seen(a) || !seen(b)) continue;
    const jump = route.path === 'jump';
    const sh = laneShape(a, b, p[0], p[1], q[0], q[1], pxPerLy, jump ? true : rl.arcs);
    // A jump's faint arc always rises a little, so it reads as a leap and not a road.
    const lift = jump ? Math.max(0, Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.18) : 0;
    const cx = sh.cx + sh.nx * lift, cy = sh.cy + sh.ny * lift;
    const straight = Math.abs(cx - (p[0] + q[0]) / 2) < 0.01 && Math.abs(cy - (p[1] + q[1]) / 2) < 0.01;
    const n = straight ? 1 : 24;
    const pts: P[] = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, s = 1 - t;
      pts.push([s * s * p[0] + 2 * s * t * cx + t * t * q[0], s * s * p[1] + 2 * s * t * cy + t * t * q[1]]);
    }
    const { steps, screen } = stepLengths(pts);
    legs.push({ pts, steps, screen, distance: dist[i], ax: (p[0] + 2 * cx + q[0]) / 4, ay: (p[1] + 2 * cy + q[1]) / 4, nx: sh.nx, ny: sh.ny, jump, from: i, to: i + 1 });
  }
  return legs;
}

/** The part of a leg from its start to fraction f of its screen length. */
export function legUpTo(leg: Pick<Leg, 'pts' | 'steps' | 'screen'>, f: number): P[] {
  if (f >= 1) return leg.pts;
  if (f <= 0) return [leg.pts[0]];
  const want = leg.screen * f, out: P[] = [leg.pts[0]];
  let done = 0;
  for (let i = 0; i < leg.steps.length; i++) {
    if (done + leg.steps[i] >= want) {
      const g = leg.steps[i] > 0 ? (want - done) / leg.steps[i] : 0;
      const a = leg.pts[i], b = leg.pts[i + 1];
      out.push([a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g]);
      return out;
    }
    done += leg.steps[i];
    out.push(leg.pts[i + 1]);
  }
  return out;
}

/** Where along the legs fraction f of the real journey is (legs share the journey by their real lengths), with the heading there. */
export function alongLegs(legs: Leg[], f: number): { leg: number; g: number; x: number; y: number; angle: number } | null {
  if (!legs.length) return null;
  const total = legs.reduce((a, l) => a + Math.max(1e-9, l.distance), 0);
  let want = Math.max(0, Math.min(1, f)) * total;
  for (let i = 0; i < legs.length; i++) {
    const d = Math.max(1e-9, legs[i].distance);
    if (want <= d + 1e-12 || i === legs.length - 1) {
      const g = Math.max(0, Math.min(1, want / d));
      const part = legUpTo(legs[i], g);
      const end = part[part.length - 1];
      const prev = part.length > 1 ? part[part.length - 2] : legs[i].pts[1] ?? end;
      const angle = part.length > 1 ? Math.atan2(end[1] - prev[1], end[0] - prev[0]) : Math.atan2(prev[1] - end[1], prev[0] - end[0]);
      return { leg: i, g, x: end[0], y: end[1], angle };
    }
    want -= d;
  }
  return null;
}

export function strokePts(ctx: CanvasRenderingContext2D, pts: P[]): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

export function arrowHead(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
  ctx.lineTo(x + Math.cos(angle + 2.5) * size, y + Math.sin(angle + 2.5) * size);
  ctx.lineTo(x + Math.cos(angle + Math.PI) * size * 0.35, y + Math.sin(angle + Math.PI) * size * 0.35);
  ctx.lineTo(x + Math.cos(angle - 2.5) * size, y + Math.sin(angle - 2.5) * size);
  ctx.closePath();
  ctx.fill();
}

/** Arrowheads every `gap` pixels along some points. */
export function chevrons(ctx: CanvasRenderingContext2D, pts: P[], gap: number, size: number): void {
  let next = gap / 2, done = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (d > 0 && next <= done + d) {
      const g = (next - done) / d;
      arrowHead(ctx, a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g, Math.atan2(b[1] - a[1], b[0] - a[0]), size);
      next += gap;
    }
    done += d;
  }
}

export function marker(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number, r: number, angle: number): void {
  ctx.beginPath();
  if (kind === 'ship') { arrowHead(ctx, x, y, angle, r * 1.5); return; }
  if (kind === 'diamond') { ctx.moveTo(x, y - r * 1.3); ctx.lineTo(x + r * 1.3, y); ctx.lineTo(x, y + r * 1.3); ctx.lineTo(x - r * 1.3, y); ctx.closePath(); ctx.fill(); return; }
  if (kind === 'ring') { ctx.arc(x, y, r * 1.1, 0, Math.PI * 2); ctx.lineWidth = r * 0.5; ctx.stroke(); return; }
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export interface RouteDrawing {
  routes: Route[]; byId: Map<string, Star>; shown: Set<string>; t: Instant; look: Look; types: RouteType[];
  /** Halo colour behind writing. */
  halo: string;
  /** A shot drawing routes on: how much of each is drawn so far (see star-shot.ts). */
  reveal?: Map<string, number> | null;
  /** (D6020) The stars whose names the look writes at this zoom (`likelyNamed`), where labels keep clear of names. */
  named?: Map<string, boolean>;
  /** (D6020) Filled with the room of each length written along a stretch, for the labels that give way to them. */
  wrote?: LabelBox[];
}

/** (D6020) The room a label takes on the picture: left, top, right, bottom. */
export type LabelBox = [number, number, number, number];
/** (D6020) How many of the labels placed before this box lies on (with a little room between them). */
export function labelsUnder(box: LabelBox, taken: ReadonlyArray<LabelBox> | undefined, room = 0): number {
  let n = 0;
  if (taken) for (const t of taken) if (box[0] < t[2] + room && box[2] > t[0] - room && box[1] < t[3] + room && box[3] > t[1] - room) n++;
  return n;
}

/**
 * Every route open at the moment: lines from stop to stop (arcs where they show depth), smooth free
 * paths, or faint leaps with a portal ring at each end for jumps; with arrows, stop marks, what is
 * written along them and, on a journey, the traveller and the line drawing itself on. Returns where
 * each was drawn, for picking.
 */
export function drawRoutes(ctx: CanvasRenderingContext2D, view: View, d: RouteDrawing): DrawnRoute[] {
  // (D6004) A look chooses how routes are drawn (`routes.kind`): another drawing is one more case here.
  switch (d.look.kind('routes')) {
    // (D6015) Display lines: the classic lines, each with the soft narrow glow of a lit screen under it.
    case 'display': return drawRouteLines(ctx, view, d, screenGlow((k) => d.look.get(k)));
    // (D6018) The Route diagram: thick lines side by side, stops as discs, lengths in pills (star-diagram.ts).
    case 'diagram': return drawDiagramRoutes(ctx, view, d);
    case 'lines': default: return drawRouteLines(ctx, view, d);
  }
}

/** The routes of the classic looks (`routes.kind`: lines), as drawRoutes describes them. */
function drawRouteLines(ctx: CanvasRenderingContext2D, view: View, d: RouteDrawing, bloom = 0): DrawnRoute[] {
  const out: DrawnRoute[] = [];
  const u = view.unit;
  // (D6015) Off in every look before the Command table: what is written on routes in capitals.
  const upper = d.look.on('lanes.upper');
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // (starmap-50) Where distance and time labels were written, so the next is moved to the line's other side, or left
  // out, rather than piled on one before it or on a star's name (to the right of each stop).
  const taken: Array<[number, number, number, number]> = [];
  const clear = (b: [number, number, number, number]) => !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  // (D6019, `places.clearNames`; off in every classic look) What is written along a stretch keeps off the stars' names
  // and their lines of data: it is moved along its stretch, or left out. The room each name is likely to take (the
  // names are placed later): right of its star, as long as the name; under it a line of data where the look writes one.
  let nameRoom: Array<[number, number, number, number]> | null = null;
  const roomOfNames = (): Array<[number, number, number, number]> => {
    if (nameRoom) return nameRoom;
    nameRoom = [];
    const u = view.unit, numbered = 1 / lightYearsPerPixel(view) / u >= 24, k = d.look.num('names.size') || 1, data = d.look.str('names.data'), dk = k * (d.look.num('names.dataSize') || 0.7);
    for (const st of d.byId.values()) {
      // (D6020) Only the names the look will write at this zoom, each with its line of data or without.
      if (st.visibility !== 0 || !d.shown.has(st.id) || !(d.named ? d.named.has(st.id) : st.rank > 0 || !st.numbered || numbered)) continue;
      const q = screenOf(view, st.x, st.y, st.height);
      if (!q) continue;
      const size = (st.rank === 2 ? 22 : st.rank === 1 ? 20 : st.numbered ? 13 : 16) * u * k, w = 14 * u + [...st.name].length * size * 0.62;
      const lined = d.named ? !!d.named.get(st.id) : data !== 'none' && (st.rank > 0 || data === 'named' || data === 'all' || data === 'bright');
      nameRoom.push([q[0] + 2 * u, q[1] - size * 0.7, q[0] + Math.max(w, lined ? 14 * u + 22 * 16 * u * dk * 0.6 : 0), q[1] + size * 0.7 + (lined ? 16 * u * dk * 1.5 : 0)]);
    }
    return nameRoom;
  };
  const clearNames = d.look.on('places.clearNames');
  for (const route of d.routes) {
    if (!route.visible || !openAt(route, d.t)) continue;
    const rl = d.look.route(route.id, route.type);
    const points = stopPoints(route, d.byId);
    if (points.length < 2) continue;
    const legs = legsOf(route, points, view, rl, d.shown);
    if (!legs.length) continue;
    // A shot can draw a route on: nothing before its cue, then the line growing from its first stop.
    const share = cueShare(d.reveal, route.id);
    if (share !== null && share <= 0) continue;
    const drawingOn = share !== null && share < 1;
    out.push({ id: route.id, pts: legs.flatMap((l) => l.pts) });
    const width = rl.width * u, colour = rl.colour;
    // How far the traveller has come, and how much of the line is drawn: all of it, or (as the line
    // draws itself on) only what has been travelled, the rest faint or not yet there.
    const f = travelFraction(route, d.t);
    const moving = f !== null && f >= 0 && f <= 1;
    const pos = moving ? alongLegs(legs, f) : null;
    const all = legs.map((l) => l.pts);
    let strong: P[][] = all, faint: P[][] = [];
    const whole = f === null || rl.trail === 'whole' || f >= 1;
    if (!whole && f! < 0) { strong = []; faint = all; }
    else if (!whole && pos) {
      strong = []; faint = [];
      legs.forEach((leg, i) => {
        if (i < pos.leg) strong.push(leg.pts);
        else if (i > pos.leg) faint.push(leg.pts);
        else {
          const part = legUpTo(leg, pos.g);
          if (part.length > 1) strong.push(part);
          const rest = legUpTo({ ...leg, pts: [...leg.pts].reverse(), steps: [...leg.steps].reverse() }, 1 - pos.g);
          if (rest.length > 1) faint.push(rest);
        }
      });
    }
    if (rl.trail !== 'ahead') faint = [];
    // Drawing on: as much of the line as has been drawn, by its length on screen; the rest not yet there.
    let done = legs.length;
    if (drawingOn) {
      let want = share! * legs.reduce((a, l) => a + l.screen, 0);
      strong = []; faint = []; done = 0;
      for (const leg of legs) {
        if (want <= 0) break;
        if (want >= leg.screen) { strong.push(leg.pts); want -= leg.screen; done++; continue; }
        const part = legUpTo(leg, want / Math.max(1e-9, leg.screen));
        if (part.length > 1) strong.push(part);
        want = 0;
      }
    }
    const line = (sets: P[][], alpha: number): void => {
      if (!sets.length || alpha <= 0) return;
      const jumpy = route.path === 'jump';
      ctx.save();
      ctx.globalAlpha = rl.opacity * alpha * (jumpy ? 0.55 : 1);
      if (rl.glow > 0 && !jumpy) {
        ctx.setLineDash([]);
        ctx.strokeStyle = rgba(colour, 0.14 * rl.glow); ctx.lineWidth = width * 6; for (const s of sets) strokePts(ctx, s);
        ctx.strokeStyle = rgba(colour, 0.22 * rl.glow); ctx.lineWidth = width * 3; for (const s of sets) strokePts(ctx, s);
      }
      if (bloom > 0 && !jumpy) {
        ctx.setLineDash([]);
        ctx.strokeStyle = rgba(colour, 0.1 * bloom); ctx.lineWidth = width + 8 * u; for (const s of sets) strokePts(ctx, s);
        ctx.strokeStyle = rgba(colour, 0.17 * bloom); ctx.lineWidth = width + 3.5 * u; for (const s of sets) strokePts(ctx, s);
      }
      ctx.strokeStyle = colour;
      ctx.lineWidth = jumpy ? width * 0.8 : width;
      ctx.setLineDash(dashes(jumpy && rl.dash === 'solid' ? 'dotted' : rl.dash, width));
      for (const s of sets) strokePts(ctx, s);
      ctx.restore();
    };
    line(strong, 1);
    line(faint, 0.28);
    if (drawingOn) {
      // The tip of the line being drawn, a little brighter, and the stops it has reached.
      const last = strong[strong.length - 1], tip = last?.[last.length - 1];
      ctx.save();
      ctx.globalAlpha = rl.opacity;
      ctx.fillStyle = colour;
      if (rl.stops) for (const leg of legs.slice(0, done + 1)) { const e = leg.pts[0]; ctx.beginPath(); ctx.arc(e[0], e[1], Math.max(2 * u, width * 1.4), 0, Math.PI * 2); ctx.fill(); }
      if (tip) {
        ctx.shadowColor = rgba(colour, 0.9);
        ctx.shadowBlur = 8 * u;
        ctx.beginPath(); ctx.arc(tip[0], tip[1], Math.max(1.6 * u, width * 1.1), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      continue;
    }
    if (!strong.length && !moving) continue;
    ctx.setLineDash([]);
    ctx.fillStyle = colour;
    ctx.strokeStyle = colour;
    // Portal rings at the ends of every jump.
    if (route.path === 'jump') for (const leg of legs) for (const e of [leg.pts[0], leg.pts[leg.pts.length - 1]]) {
      ctx.save();
      ctx.globalAlpha = rl.opacity;
      ctx.lineWidth = Math.max(1, width * 0.8);
      ctx.beginPath(); ctx.arc(e[0], e[1], 6 * u + width, 0, Math.PI * 2); ctx.stroke();
      if (rl.glow > 0) { ctx.strokeStyle = rgba(colour, 0.25 * rl.glow); ctx.lineWidth = width * 3; ctx.beginPath(); ctx.arc(e[0], e[1], 6 * u + width, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
    ctx.globalAlpha = rl.opacity;
    ctx.fillStyle = colour;
    const arrowSize = Math.max(4 * u, width * 3.2);
    if (rl.arrows === 'along') for (const s of strong) chevrons(ctx, s, 110 * u, arrowSize * 0.8);
    if (rl.arrows === 'end' && whole) {
      const last = legs[legs.length - 1].pts, a = last[last.length - 2] ?? last[0], b = last[last.length - 1];
      arrowHead(ctx, b[0], b[1], Math.atan2(b[1] - a[1], b[0] - a[0]), arrowSize);
    }
    if (rl.stops) for (const leg of legs) for (const e of [leg.pts[0], leg.pts[leg.pts.length - 1]]) {
      ctx.beginPath(); ctx.arc(e[0], e[1], Math.max(2 * u, width * 1.4), 0, Math.PI * 2); ctx.fill();
    }
    // What is written along it.
    if (rl.label !== 'none') {
      const size = 14 * rl.labelSize * u;
      ctx.font = `600 ${size.toFixed(1)}px ${fontCss(d.look.get('lanes.font'))}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = size * 0.22;
      const write = (text: string, x: number, y: number): void => {
        ctx.strokeStyle = d.halo; ctx.strokeText(text, x, y);
        ctx.fillStyle = colour; ctx.fillText(text, x, y);
      };
      if (rl.label === 'name') {
        const named = route.name.trim() || (route.travel?.who.trim() ?? ''), text = upper ? named.toUpperCase() : named;
        const leg = legs.reduce((a, b) => (b.screen > a.screen ? b : a));
        if (text && leg.screen > ctx.measureText(text).width * 0.6) {
          const mid = Math.floor(leg.pts.length / 2), a = leg.pts[Math.max(0, mid - 1)], b = leg.pts[Math.min(leg.pts.length - 1, mid + 1)];
          let angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
          if (angle > Math.PI / 2) angle -= Math.PI; else if (angle < -Math.PI / 2) angle += Math.PI;
          const off = size * 0.85;
          ctx.save();
          ctx.translate(leg.ax + leg.nx * off, leg.ay + leg.ny * off);
          ctx.rotate(angle);
          write(text, 0, 0);
          ctx.restore();
        }
      } else for (const leg of legs) {
        let text = '';
        // (D6015) A leg whose length rounds to 0.0 (two stars of one system) gets no length.
        if (rl.label === 'distance') text = legLengthText(leg.distance);
        else {
          const years = travelYears(route, legs.reduce((a, l) => a + l.distance, 0));
          if (years === 0) text = 'jump';
          else if (years !== null) { const total = legs.reduce((a, l) => a + l.distance, 0); text = yearsText(total > 0 ? (years * leg.distance) / total : years); }
        }
        if (!text) continue;
        if (upper) text = text.toUpperCase();
        // Beside the stretch's highest point, clear of the line whichever way it runs.
        const tw = ctx.measureText(text).width;
        const off = size * 0.8 + (Math.abs(leg.nx) * tw) / 2;
        const box = (x: number, y: number): [number, number, number, number] => [x - tw / 2 - 2, y - size * 0.6, x + tw / 2 + 2, y + size * 0.6];
        for (const l of legs) for (const e of [l.pts[0], l.pts[l.pts.length - 1]]) taken.push([e[0] - 3 * u, e[1] - size * 0.6, e[0] + 70 * u * rl.labelSize, e[1] + size * 0.6]);
        const spots = [1, -1].map((side) => [leg.ax + leg.nx * off * side, leg.ay + leg.ny * off * side]);
        if (clearNames) for (const share of [0.34, 0.66, 0.22, 0.78]) {
          const n = leg.pts.length, a = leg.pts[0], b = leg.pts[n - 1];
          const at = n >= 6 ? leg.pts[Math.round(share * (n - 1))] : [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
          for (const side of [1, -1]) spots.push([at[0] + leg.nx * off * side, at[1] + leg.ny * off * side]);
        }
        const offNames = (b: [number, number, number, number]): boolean => !clearNames || !roomOfNames().some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
        const spot = spots.find(([x, y]) => clear(box(x, y)) && offNames(box(x, y)));
        if (!spot) continue;
        taken.push(box(spot[0], spot[1]));
        if (clearNames) d.wrote?.push(box(spot[0], spot[1]));
        write(text, spot[0], spot[1]);
      }
    }
    // The traveller.
    if (moving && pos) {
      const r = 5 * u * rl.travellerSize;
      ctx.globalAlpha = 1;
      ctx.fillStyle = rl.travellerColour;
      ctx.strokeStyle = rl.travellerColour;
      ctx.save();
      ctx.shadowColor = rgba(rl.travellerColour, 0.8);
      ctx.shadowBlur = 8 * u;
      marker(ctx, rl.traveller, pos.x, pos.y, r, pos.angle);
      ctx.restore();
      const who = upper ? (route.travel?.who.trim() ?? '').toUpperCase() : route.travel?.who.trim() ?? '';
      if (rl.travellerName && who) {
        const size = 14 * u * Math.max(0.8, rl.labelSize);
        ctx.font = `600 ${size.toFixed(1)}px ${fontCss(d.look.get('lanes.font'))}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = size * 0.24;
        ctx.strokeStyle = d.halo; ctx.strokeText(who, pos.x + r * 2.2, pos.y - r * 1.6);
        ctx.fillStyle = rl.travellerColour; ctx.fillText(who, pos.x + r * 2.2, pos.y - r * 1.6);
      }
    }
  }
  ctx.restore();
  return out;
}

// ---------------------------------------------------------------- places

/** A place as it was last drawn, for picking it with the mouse. */
export interface DrawnPlace { id: string; x: number; y: number; r: number }

const KIND_SYMBOL: Record<string, string> = { station: 'square', battle: 'burst', fleet: 'triangle', anomaly: 'spiral', marker: 'diamond' };

/** One symbol of a place, centred on (x, y), `r` across from its middle. */
export function placeSymbol(ctx: CanvasRenderingContext2D, symbol: string, x: number, y: number, r: number, colour: string, outline: string, angle = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.fillStyle = colour;
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1, r * 0.28);
  ctx.lineJoin = 'round';
  const shape = (): void => {
    ctx.beginPath();
    switch (symbol) {
      case 'ring': ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2, true); break;
      case 'diamond': ctx.moveTo(0, -r * 1.25); ctx.lineTo(r, 0); ctx.lineTo(0, r * 1.25); ctx.lineTo(-r, 0); ctx.closePath(); break;
      case 'square': ctx.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7); ctx.rect(-r * 0.35, -r * 0.35, r * 0.7, r * 0.7); break;
      case 'triangle': ctx.moveTo(0, -r * 1.2); ctx.lineTo(r * 1.05, r * 0.8); ctx.lineTo(-r * 1.05, r * 0.8); ctx.closePath(); break;
      case 'star': for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r * 1.2; if (i) ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); else ctx.moveTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); break;
      case 'burst': for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 8, q = i % 2 ? r * 0.55 : r * 1.3; if (i) ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); else ctx.moveTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); break;
      case 'cross': { const w = r * 0.32; ctx.rect(-r, -w, 2 * r, 2 * w); ctx.rect(-w, -r, 2 * w, 2 * r); break; }
      case 'flag': ctx.rect(-r * 0.75, -r * 1.3, r * 0.22, r * 2.4); ctx.moveTo(-r * 0.55, -r * 1.3); ctx.lineTo(r * 0.95, -r * 0.85); ctx.lineTo(-r * 0.55, -r * 0.35); ctx.closePath(); break;
      case 'spiral': ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2, true); ctx.moveTo(r * 0.3, 0); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); break;
      default: ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    }
  };
  shape();
  ctx.stroke();
  ctx.fill('evenodd');
  if (symbol === 'cross') { ctx.fill(); }
  ctx.restore();
}

/** The symbol a place is drawn with. */
export function symbolOf(p: Pick<Place, 'kind' | 'symbol'>): string {
  return p.symbol || KIND_SYMBOL[p.kind] || 'dot';
}

/** Words written along a curve of `bend` (−1 to 1: a half circle down to a half circle up) centred on (x, y), turned by `angle` degrees. */
function curvedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, angle: number, bend: number, spacing: number, halo: string, haloWidth: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angle * Math.PI) / 180);
  const em = parseFloat(ctx.font.replace(/^.*?(\d+(?:\.\d+)?)px.*$/, '$1')) || 16;
  const widths = [...text].map((ch) => ctx.measureText(ch).width + spacing * em);
  const total = widths.reduce((a, b) => a + b, 0) - spacing * em;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = haloWidth;
  ctx.strokeStyle = halo;
  if (Math.abs(bend) < 0.02) {
    let at = -total / 2;
    for (let i = 0; i < widths.length; i++) {
      const ch = text[i], cx = at + (widths[i] - spacing * em) / 2;
      if (haloWidth > 0) ctx.strokeText(ch, cx, 0);
      ctx.fillText(ch, cx, 0);
      at += widths[i];
    }
  } else {
    // Along a circle whose arc is the text's width: the stronger the bend, the smaller the circle.
    const sweep = Math.abs(bend) * Math.PI, radius = total / sweep, up = bend > 0 ? 1 : -1;
    let at = -total / 2;
    for (let i = 0; i < widths.length; i++) {
      const mid = at + (widths[i] - spacing * em) / 2, a = mid / radius;
      ctx.save();
      ctx.translate(Math.sin(a) * radius, up * (radius - Math.cos(a) * radius));
      ctx.rotate(up * a);
      if (haloWidth > 0) ctx.strokeText([...text][i], 0, 0);
      ctx.fillText([...text][i], 0, 0);
      ctx.restore();
      at += widths[i];
    }
  }
  ctx.restore();
}

export interface PlaceDrawing {
  places: Place[]; byId: Map<string, Star>; stars: Star[]; shown: Set<string>; t: Instant; look: Look;
  /** (D6020) The stars whose names the look writes at this zoom (`likelyNamed`), where labels keep clear of names. */
  named?: Map<string, boolean>;
  /** (D6020) The labels placed before the range rings' (lengths along routes): theirs give way to them. And theirs, filled as they are placed. */
  taken?: LabelBox[]; wrote?: LabelBox[];
}

/**
 * (D6019, `places.clearNames`) How many stars' names a label in this box would likely lie on: a name stands to the
 * right of its star as a rule, a line of data under it, so the room right of and a little under each named star is
 * kept; a name that finds no room there is written to the left of its star, so a star close by on the right of the
 * box counts half. `stars`: where named stars stand, in the same coordinates as the box. (The names are placed after
 * the labels, so this is the room they are likely to take, not the room they took.)
 */
export function namesUnder(box: [number, number, number, number], stars: Array<[number, number]>, u: number): number {
  let n = 0;
  for (const [sx, sy] of stars) {
    if (sx > box[0] - 170 * u && sx < box[2] + 14 * u && sy > box[1] - 30 * u && sy < box[3] + 14 * u) n++;
    else if (sx >= box[2] + 14 * u && sx < box[2] + 90 * u && sy > box[1] - 14 * u && sy < box[3] + 14 * u) n += 0.5;
  }
  return n;
}

/** Range rings, under everything else a place draws (so stars in reach stay visible). */
export function drawRanges(ctx: CanvasRenderingContext2D, view: View, d: PlaceDrawing): void {
  const u = view.unit, pxPerLy = 1 / lightYearsPerPixel(view);
  // (D6019) Off in every classic look: a ring's label is moved round its ring to where no star's name is likely to stand.
  const numbered = pxPerLy / u >= 24;
  const named: Array<[number, number]> | null = d.look.on('places.clearNames')
    ? d.stars.filter((s) => d.shown.has(s.id) && s.visibility === 0 && (d.named ? d.named.has(s.id) : s.rank > 0 || !s.numbered || numbered)).map((s) => screenOf(view, s.x, s.y, s.height)).filter((q): q is [number, number] => !!q) : null;
  for (const p of d.places) {
    if (p.kind !== 'range' || !p.visible || !openAt(p, d.t)) continue;
    const at = placePoint(p, d.byId);
    if (!at || (at.star && !d.shown.has(at.star.id))) continue;
    const c = screenOf(view, at.x, at.y, at.height);
    if (!c) continue;
    // (A reach is a ball round its place: in 3D it is as much larger as it is nearer.)
    const pl = d.look.place(p.id, p.kind), r = p.radius * pxPerLy * (view.deep ? deepPoint(view, at.x, at.y, at.height)![2] : 1);
    ctx.save();
    if (d.look.num('range.fill') > 0) { ctx.fillStyle = rgba(pl.colour, d.look.num('range.fill')); ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, Math.PI * 2); ctx.fill(); }
    // (D6015) On a lit screen the ring carries the screen's soft glow.
    const bloom = screenGlow((k) => d.look.get(k));
    if (bloom > 0) { ctx.strokeStyle = rgba(pl.colour, 0.13 * bloom); ctx.lineWidth = (1.4 * pl.scale + 5) * u; ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.strokeStyle = pl.colour;
    ctx.lineWidth = 1.4 * u * pl.scale;
    ctx.setLineDash(dashes(d.look.str('range.dash'), 1.4 * u));
    ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (d.look.on('range.stars') && at.star) {
      ctx.lineWidth = 1.1 * u;
      ctx.strokeStyle = rgba(pl.colour, 0.85);
      for (const s of withinRange(at.star, p.radius, d.stars, at.star.id)) {
        if (!d.shown.has(s.id)) continue;
        const q = screenOf(view, s.x, s.y, s.height);
        if (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 7 * u, 0, Math.PI * 2); ctx.stroke(); }
      }
    }
    // Its reach, written on the ring.
    const reach = `${p.name.trim() ? `${p.name.trim()} · ` : ''}${Number(p.radius.toFixed(1))} ly`, label = d.look.on('places.upper') ? reach.toUpperCase() : reach;
    const size = 12 * u * d.look.num('places.labelSize');
    ctx.font = `600 ${size.toFixed(1)}px ${fontCss(d.look.get('places.font'))}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = size * 0.24;
    ctx.strokeStyle = d.look.str('places.outline');
    let lx = c[0], ly = c[1] - r - 3 * u;
    if (named) {
      // Above the ring first, then round it: the place where it lies on the fewest names.
      const tw = ctx.measureText(label).width, out = r + 3 * u;
      let best = Infinity;
      for (const deg of [-90, 90, -45, -135, 45, 135, 0, 180, -67.5, -112.5, 67.5, 112.5, -22.5, -157.5, 22.5, 157.5]) {
        const a = (deg * Math.PI) / 180, x = c[0] + Math.cos(a) * (out + (Math.abs(Math.cos(a)) * tw) / 2), y = c[1] + Math.sin(a) * out + (Math.sin(a) > 0.01 ? size : Math.abs(Math.sin(a)) < 0.01 ? size / 2 : 0);
        if (x - tw / 2 < 0 || x + tw / 2 > view.width || y - size < 0 || y > view.height) continue;
        // (D6020) ...and on no label placed before it: a length written along a route counts as two names.
        const n = namesUnder([x - tw / 2, y - size, x + tw / 2, y], named, u) + 2 * labelsUnder([x - tw / 2, y - size, x + tw / 2, y], d.taken, 2 * u);
        if (n < best) { best = n; lx = x; ly = y; }
        if (n === 0) break;
      }
      d.wrote?.push([lx - tw / 2, ly - size, lx + tw / 2, ly]);
    }
    ctx.strokeText(label, lx, ly);
    ctx.fillStyle = pl.colour;
    ctx.fillText(label, lx, ly);
    ctx.restore();
  }
}

/** Places open at the moment: symbols with their names, and free text. Returns where each was drawn, for picking. */
export function drawPlaces(ctx: CanvasRenderingContext2D, view: View, d: PlaceDrawing): DrawnPlace[] {
  const out: DrawnPlace[] = [];
  const u = view.unit, look = d.look;
  // Names are placed after every symbol is down, each on the first side where it hides no symbol and no other name.
  const names: Array<{ text: string; x: number; y: number; r: number; colour: string }> = [];
  for (const p of d.places) {
    if (!p.visible || !openAt(p, d.t) || p.kind === 'range') continue;
    const at = placePoint(p, d.byId);
    if (!at || (at.star && !d.shown.has(at.star.id))) continue;
    const c = screenOf(view, at.x, at.y, at.height);
    if (!c) continue;
    const pl = look.place(p.id, p.kind);
    if (p.kind === 'text') {
      const size = 16 * u * look.num('text.size') * p.size * pl.scale;
      const text = look.on('text.upper') ? p.text.toUpperCase() : p.text;
      ctx.save();
      ctx.font = `${look.on('text.italic') ? 'italic ' : ''}600 ${size.toFixed(1)}px ${fontCss(look.get('text.font'))}`;
      ctx.fillStyle = pl.colour;
      curvedText(ctx, text, c[0], c[1], p.angle, p.bend, look.num('text.spacing'), look.str('places.outline'), size * 0.18);
      ctx.restore();
      out.push({ id: p.id, x: c[0], y: c[1], r: Math.max(12 * u, ctx.measureText(text).width / 2) });
      continue;
    }
    const r = 6 * u * look.num('places.size') * p.size * pl.scale;
    // At a star the symbol sits just above it, so the star stays in sight.
    const x = c[0], y = at.star ? c[1] - r * 1.9 - 3 * u : c[1];
    placeSymbol(ctx, symbolOf(p), x, y, r, pl.colour, look.str('places.outline'), p.kind === 'fleet' ? p.angle : 0);
    out.push({ id: p.id, x, y, r: r * 1.4 });
    const named = pl.name === 'always' || (pl.name !== 'never' && look.on('places.labels'));
    if (named && p.name.trim()) {
      const year = p.kind === 'battle' && look.on('places.dates') && p.opens ? ` (${gregorian.format(p.opens, 'year')})` : '';
      const written = `${p.name.trim()}${year}`;
      names.push({ text: look.on('places.upper') ? written.toUpperCase() : written, x, y, r, colour: p.kind === 'battle' ? pl.colour : look.str('places.labelColour') });
    }
  }
  if (names.length) {
    const size = 13 * u * look.num('places.labelSize');
    type Box = [number, number, number, number];
    const boxes: Box[] = out.filter((o) => o.r < 40 * u).map((o) => [o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r]);
    const hits = (b: Box) => boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    ctx.save();
    ctx.font = `600 ${size.toFixed(1)}px ${fontCss(look.get('places.font'))}`;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = size * 0.24;
    ctx.strokeStyle = look.str('places.outline');
    for (const n of names) {
      const w = ctx.measureText(n.text).width, h = size * 1.1, gap = n.r * 1.6;
      // Right, left, above, below; if every side is taken, the right.
      const sides: Array<{ x: number; y: number; align: CanvasTextAlign; box: Box }> = [
        { x: n.x + gap, y: n.y, align: 'left', box: [n.x + gap, n.y - h / 2, n.x + gap + w, n.y + h / 2] },
        { x: n.x - gap, y: n.y, align: 'right', box: [n.x - gap - w, n.y - h / 2, n.x - gap, n.y + h / 2] },
        { x: n.x, y: n.y - n.r - h * 0.7, align: 'center', box: [n.x - w / 2, n.y - n.r - h * 1.2, n.x + w / 2, n.y - n.r - h * 0.2] },
        { x: n.x, y: n.y + n.r + h * 0.7, align: 'center', box: [n.x - w / 2, n.y + n.r + h * 0.2, n.x + w / 2, n.y + n.r + h * 1.2] },
      ];
      const side = sides.find((sd) => !hits(sd.box)) ?? sides[0];
      boxes.push(side.box);
      ctx.textAlign = side.align;
      ctx.strokeText(n.text, side.x, side.y);
      ctx.fillStyle = n.colour;
      ctx.fillText(n.text, side.x, side.y);
    }
    ctx.restore();
  }
  return out;
}

// ---------------------------------------------------------------- regions

/** A region as it was last drawn, for picking it with the mouse (its outline on screen). */
export interface DrawnRegion { id: string; ring: P[] }

export interface RegionDrawing { regions: Region[]; byId: Map<string, Star>; t: Instant; look: Look; /** (D6020) As in `PlaceDrawing`: the names the look writes, the labels placed before the regions' names, and theirs as they are placed. `measure`: only the names' places are worked out, nothing is drawn. */ named?: Map<string, boolean>; taken?: LabelBox[]; wrote?: LabelBox[]; measure?: boolean; /** (D6005) Deep space draws nebulae and rifts itself, as dust: only their names are written here. */ asDust?: boolean; /** (D6006) With `asDust`: 'shapes' leaves the names of the dust regions out, 'dustNames' writes those alone (over the stars' light). */ part?: 'shapes' | 'dustNames'; /** (D6000) Where the names go instead of the picture, to stand upright in 3D. */ written?: Written[] | null }

/** Distance from a point to the nearest edge of a ring, positive inside. */
function signedDistance(x: number, y: number, ring: P[]): number {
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

/** (D6020) The place of a ring furthest from its edge, looked for on a grid over its box (the place given, where none is inside). */
function deepestInside(ring: P[], x: number, y: number): P {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [px, py] of ring) { x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); }
  let best = 0, at: P = [x, y];
  const N = 14;
  for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) {
    const px = x0 + ((x1 - x0) * i) / N, py = y0 + ((y1 - y0) * j) / N, d = signedDistance(px, py, ring);
    if (d > best) { best = d; at = [px, py]; }
  }
  return at;
}

export class RegionPainter {
  private kept = new Map<string, { canvas: OffscreenCanvas; x: number; y: number; w: number; h: number }>();

  /** The soft body of one region (its fill, clouds and edge), worked out small over its box on screen and laid on enlarged. */
  private body(view: View, region: Region, ring: P[], colour: string, fill: number, cloud: number, edge: string, key: string, cloudy = true): { canvas: OffscreenCanvas; x: number; y: number; w: number; h: number } | null {
    const hit = this.kept.get(key);
    if (hit) return hit;
    const u = view.unit, pxPerLy = 1 / lightYearsPerPixel(view);
    const soft = edge === 'soft' ? 26 * u : 1.2 * u;
    const ragged = !cloudy ? 0 : region.kind === 'rift' ? 1.6 : region.kind === 'nebula' || region.kind === 'dust' ? 1.2 : 0;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const pad = soft + ragged * pxPerLy + 4;
    // Only what the frame can show, with room to spare (a turned or tilted map shows further out).
    const cx = view.cx, cy = view.cy, far = floorReach(view);
    const rx = Math.max(1.5 * view.width, far + pad), ry = Math.max(1.5 * view.height, far + pad);
    x0 = Math.max(cx - rx, x0 - pad); y0 = Math.max(cy - ry, y0 - pad); x1 = Math.min(cx + rx, x1 + pad); y1 = Math.min(cy + ry, y1 + pad);
    const w = x1 - x0, h = y1 - y0;
    if (!(w > 1 && h > 1)) return null;
    const cols = Math.max(16, Math.min(260, Math.round(w / 3))), rows = Math.max(16, Math.min(260, Math.round((cols * h) / w)));
    const canvas = new OffscreenCanvas(cols, rows);
    const g = canvas.getContext('2d')!;
    const img = g.createImageData(cols, rows);
    const seed = seedOf(region.id), [tx, ty] = view.projection.translate(), k = pxPerLy;
    const base = rgbOf(colour), light = rgbOf(mix(colour, '#ffffff', 0.35));
    // Clouds are worked out in light-years, so they stay put on the map as the camera moves.
    const size = 5.5;
    for (let j = 0, o = 0; j < rows; j++) {
      const sy = y0 + ((j + 0.5) / rows) * h;
      for (let i = 0; i < cols; i++, o += 4) {
        const sx = x0 + ((i + 0.5) / cols) * w;
        const lx = (sx - tx) / k, ly = -(sy - ty) / k;
        let dist = signedDistance(sx, sy, ring);
        if (ragged) dist += (noise(lx / 2.2, ly / 2.2, seed + 5) - 0.5) * 2 * ragged * k;
        const a = edge === 'soft' ? smooth(-soft * 0.15, soft, dist) : smooth(-soft, soft, dist);
        if (a <= 0) continue;
        const c = clouds(lx / size, ly / size, seed);
        const v = smooth(0.3, 0.75, c);
        let dens: number;
        if (region.kind === 'nebula') dens = Math.min(1, fill * 1.4 * ((1 - cloud) + cloud * 2.4 * v));
        // (D6020) A dust cloud: a nebula's soft clouds, a little thinner and with no bright patches (its colour is the duller one).
        else if (region.kind === 'dust') dens = Math.min(1, fill * 1.25 * ((1 - cloud) + cloud * 2.2 * v));
        else if (region.kind === 'rift') dens = cloudy ? Math.min(0.92, fill * 3.6 * ((1 - cloud * 0.4) + cloud * 0.4 * v)) : Math.min(0.92, fill * 1.8);
        else dens = fill * ((1 - cloud * 0.5) + cloud * 0.5 * 2 * v);
        const m = region.kind === 'nebula' ? smooth(0.35, 0.8, clouds(lx / size * 0.7 + 13, ly / size * 0.7 - 7, seed + 9)) : 0;
        img.data[o] = base[0] + (light[0] - base[0]) * m; img.data[o + 1] = base[1] + (light[1] - base[1]) * m; img.data[o + 2] = base[2] + (light[2] - base[2]) * m;
        img.data[o + 3] = 255 * Math.max(0, Math.min(1, a * dens));
      }
    }
    g.putImageData(img, 0, 0);
    const kept = { canvas, x: x0, y: y0, w, h };
    if (this.kept.size > 60) this.kept.delete(this.kept.keys().next().value!);
    this.kept.set(key, kept);
    return kept;
  }

  /**
   * Every region open at the moment: soft nebulae, striped hazards, dark rifts and tinted zones, with
   * their names. Regions lie on the map: this draws the flat picture (the canvas is set with applyFloor).
   */
  draw(ctx: CanvasRenderingContext2D, view: View, d: RegionDrawing): DrawnRegion[] {
    const out: DrawnRegion[] = [];
    const u = view.unit, look = d.look;
    const edge = look.str('regions.edge');
    const clearNames = look.on('places.clearNames'), numberedNamed = 1 / lightYearsPerPixel(view) / u >= 24;
    let starsOnFloor: P[] | null = null;
    for (const region of d.regions) {
      if (!region.visible || !openAt(region, d.t)) continue;
      const outline = regionOutline(region, d.byId);
      if (outline.length < 3) continue;
      let ring = outline.map(([x, y]) => floorOf(view, x, y)).filter((p): p is P => !!p);
      if (ring.length < 3) continue;
      // A region drawn by hand is smoothed into a natural curve; one wrapped round stars is round already.
      if (region.points) ring = smoothThrough(ring, 8, true);
      out.push({ id: region.id, ring: ring.map(([x, y]) => floorToScreen(view, x, y)) });
      const rl = look.region(region.id, region.kind);
      // (D6009) `regions.ragged`, on in every classic look: off, a nebula or a rift ends cleanly at its outline.
      const cloudy = look.get('regions.ragged') !== false;
      const key = `${view.key}|${region.id}|${JSON.stringify(outline)}|${rl.colour}|${rl.fill}|${rl.clouds}|${edge}|${region.kind}${cloudy ? '' : '|clean'}`;
      const dust = !!d.asDust && (region.kind === 'nebula' || region.kind === 'rift' || region.kind === 'dust');
      const namesOnly = d.part === 'dustNames';
      if (namesOnly && !dust) continue;
      // (D6011) `regions.style`: engraved (soft in every classic look): a region in ink, stippled or hatched (star-antique.ts).
      // (D6015) `regions.style`: display: a region as a display outlines it (star-command.ts).
      const style = look.str('regions.style'), inked = !dust && (style === 'engraved' || style === 'display');
      const measure = !!d.measure;
      const body = dust || inked || measure ? null : this.body(view, region, ring, rl.colour, rl.fill, rl.clouds, edge, key, cloudy);
      if (body) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(body.canvas as CanvasImageSource, body.x, body.y, body.w, body.h);
        ctx.restore();
      }
      const path = new Path2D();
      ring.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])));
      path.closePath();
      if (inked && !namesOnly && !measure) (style === 'display' ? drawDisplayRegion : drawInkRegion)(ctx, view, { kind: region.kind, ring, path, colour: rl.colour, fill: rl.fill, edge, seed: seedOf(region.id) }, look);
      // (D6020) Where regions end cleanly at their outlines, as on a printed plate (the Atlas), a dust cloud is the plate's sign for sand: its tint, dotted.
      if (region.kind === 'dust' && !cloudy && !dust && !inked && !namesOnly && !measure) drawDustDots(ctx, view, path, ring, rl.colour, rl.fill, seedOf(region.id));
      if (region.kind === 'hazard' && !namesOnly && !inked && !measure) {
        // Warning stripes across a hazard.
        ctx.save();
        ctx.clip(path);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        ctx.strokeStyle = rgba(rl.colour, Math.min(1, 0.25 + rl.fill));
        ctx.lineWidth = 3 * u;
        ctx.beginPath();
        const gap = 14 * u;
        for (let s = x0 - (y1 - y0); s < x1; s += gap) { ctx.moveTo(s, y1); ctx.lineTo(s + (y1 - y0), y0); }
        ctx.stroke();
        ctx.restore();
      }
      if (!dust && !inked && !measure && (edge === 'dashed' || edge === 'solid' || region.kind === 'hazard' || region.kind === 'zone')) {
        const line = edge === 'none' ? null : edge === 'soft' ? (region.kind === 'hazard' ? 'dashed' : 'solid') : edge;
        if (line) {
          ctx.save();
          ctx.strokeStyle = rgba(region.kind === 'rift' ? mix(rl.colour, '#808080', 0.5) : rl.colour, edge === 'soft' ? 0.55 : 0.9);
          ctx.lineWidth = (edge === 'soft' ? 1.1 : 1.6) * u;
          ctx.setLineDash(line === 'dashed' ? [7 * u, 5 * u] : []);
          ctx.stroke(path);
          ctx.restore();
        }
      }
      if (rl.name !== 'never' && region.name.trim() && !(dust && d.part === 'shapes')) {
        let [cx, cy] = outlineCentre(ring);
        const size = 18 * u * look.num('regions.nameSize');
        // (D6020) A dust cloud is often long and bent: where its middle lies outside it, its name stands at the place deepest inside it.
        if (region.kind === 'dust' && signedDistance(cx, cy, ring) < size * 0.6) [cx, cy] = deepestInside(ring, cx, cy);
        const text = look.on('regions.nameUpper') ? region.name.trim().toUpperCase() : region.name.trim();
        // (D6019) Off in every classic look: the name is moved inside its region to where no star's name is likely to stand.
        // (D6020) A dust cloud's name does so in every look: such a cloud is often drawn round a star, whose name stands at its middle.
        if ((clearNames || region.kind === 'dust') && !d.written) {
          ctx.save();
          ctx.font = `${look.on('regions.nameItalic') ? 'italic ' : ''}600 ${size.toFixed(1)}px ${fontCss(look.get('regions.nameFont'))}`;
          const tw = ctx.measureText(text).width + Math.max(0, [...text].length - 1) * look.num('regions.nameSpacing') * size;
          ctx.restore();
          const named = (starsOnFloor ??= [...d.byId.values()].filter((q) => q.visibility === 0 && (d.named ? d.named.has(q.id) : q.rank > 0 || !q.numbered || numberedNamed)).map((q) => floorOf(view, q.x, q.y)).filter((q): q is P => !!q));
          let best = Infinity;
          const x0 = cx, y0 = cy;
          for (const [fx, fy] of [[0, 0], [0, -1.5], [0, 1.5], [0, -3], [0, 3], [-0.35, 0], [0.35, 0], [-0.35, -1.5], [0.35, -1.5], [-0.35, 1.5], [0.35, 1.5], [0, -4.5], [0, 4.5]]) {
            const x = x0 + fx * tw, y = y0 + fy * size;
            // (Inside the region, its middle and both its ends. A dust cloud has no edge to keep inside: its name's middle alone, so that a
            // name as long as its cloud can still step off the star at the cloud's heart.)
            if ((fx || fy) && !(region.kind === 'dust' ? signedDistance(x, y, ring) > size * 0.4 : signedDistance(x, y, ring) > size * 0.4 && signedDistance(x - tw * 0.4, y, ring) > 0 && signedDistance(x + tw * 0.4, y, ring) > 0)) continue;
            // (D6020) ...nor a label placed before it: a route's length or a range ring's label counts as two names.
            const n = namesUnder([x - tw / 2, y - size * 0.6, x + tw / 2, y + size * 0.6], named, u) + 2 * labelsUnder([x - tw / 2, y - size * 0.6, x + tw / 2, y + size * 0.6], d.taken, 2 * u);
            if (n < best) { best = n; cx = x; cy = y; }
            if (n === 0) break;
          }
          d.wrote?.push([cx - tw / 2, cy - size * 0.6, cx + tw / 2, cy + size * 0.6]);
        }
        if (measure) continue;
        const dark = luminance(String(look.str('background.colour'))) < 0.5;
        // (D6005: over real dust a name is written nearly white, so that it reads on a glowing cloud.)
        const colour = region.kind === 'rift' ? look.str('names.colour') : mix(rl.colour, dark ? '#ffffff' : '#000000', dust ? 0.82 : 0.35);
        ctx.save();
        ctx.font = `${look.on('regions.nameItalic') ? 'italic ' : ''}600 ${size.toFixed(1)}px ${fontCss(look.get('regions.nameFont'))}`;
        ctx.fillStyle = rgba(colour, 0.92);
        if (d.written) {
          const { font, fillStyle } = ctx, spacing = look.num('regions.nameSpacing'), halo = look.str('names.halo');
          d.written.push({ x: cx, y: cy, draw: (g) => { g.font = font; g.fillStyle = fillStyle; curvedText(g, text, 0, 0, 0, 0, spacing, halo, size * 0.16); } });
        } else curvedText(ctx, text, cx, cy, 0, 0, look.num('regions.nameSpacing'), look.str('names.halo'), size * 0.16);
        ctx.restore();
      }
    }
    return out;
  }
}

// ---------------------------------------------------------------- map furniture

export interface Furniture {
  title: string; subtitle: string;
  /** Powers holding ground at the moment, in the order listed. */
  powers: Array<{ name: string; colour: string }>;
  routes: RouteScene['routes']; places: Place[]; regions: Region[]; types: RouteType[];
  t: Instant; look: Look; real: boolean;
  /** (D6009) Filled as the pieces are drawn: the room each panel takes ([x, y, width, height]). */
  panels?: Array<[number, number, number, number]>;
  /** The way to the galactic centre on the map ([right, up]; "coreward" on an invented map), or null when it lies straight above or below it. */
  coreward?: [number, number] | null;
  /** (D6009) The map's radius in light-years (the Atlas frame's index squares follow it), and which standings its shown stars have (for the key of the signs). */
  radiusLy?: number; ranks?: { capital: boolean; major: boolean; other: boolean };
  /** (D6015) How many stars the map shows at the moment, and whether the map has dates (an event with a date of its own): for a frame that writes the map's own facts. Absent: not known, and not written. */
  starCount?: number; dated?: boolean;
  /** (D6015) The date is already written large on the picture (a shot that shows its date): a frame that writes the date among the map's facts leaves it out. */
  dateShown?: boolean;
  /** (D6018) The map's stars by their ids: the key's list of routes works out each route's length by them. Absent: no lengths are written. */
  byId?: Map<string, Star>;
  /** (D6019) The stars the map shows at the moment: a key that explains the stars' marks lists what is on the map. Absent: not known. */
  shown?: Star[];
}

/** (D6019) A block of a frame's own in the key, under its heading: `w` wide and `h` high inside the key's panel; `note`: a few lighter words after the heading. */
export interface KeyBlock { heading: string; note?: string; w: number; h: number; draw(x: number, y: number): void }

export interface Piece { w: number; h: number; draw(x: number, y: number): void }

/** (D6011) What a frame that draws the furniture's pieces in its own hand is given. */
export interface FurnitureEnv {
  ctx: CanvasRenderingContext2D; view: View; f: Furniture; look: Look; u: number;
  /** The size the panels are written at (`legend.size`), the room inside a panel, the panels' typeface and their ink. */
  scale: number; pad: number; font: string; ink: string;
  /** The panel behind a piece (it is noted, so that a shot's date keeps clear of it). */
  box(x: number, y: number, w: number, h: number): void;
  /** Notes the room of a piece that has no panel. */
  note(x: number, y: number, w: number, h: number): void;
}

/**
 * (D6011) The pieces a frame draws in its own hand (`FrameDrawing.furniture`, star-templates.ts). Each may answer
 * `undefined` to leave the classic piece; a title may answer `null` for none.
 */
export interface FurnitureStyle {
  /** The panel behind a piece; false to leave the classic panel. */
  box?(e: FurnitureEnv, x: number, y: number, w: number, h: number): boolean;
  title?(e: FurnitureEnv): Piece | null | undefined;
  /** The scale bar, `ly` light-years long, `bar` pixels on the picture. */
  scale?(e: FurnitureEnv, ly: number, bar: number): Piece | undefined;
  /** The compass, pointing at `angle` on the picture, with the map's own word for where it points; `first`: nearest to its corner. */
  compass?(e: FurnitureEnv, angle: number, word: string): { piece: Piece; corner: string; first: boolean } | undefined;
  /** The font of the key's headings (the classic one is the panels' typeface in bold capitals). */
  heading?(e: FurnitureEnv): string;
  /** (D6015) The key is written in capitals throughout: its headings and its rows. */
  upper?: boolean;
  /** (D6019) Blocks of the frame's own at the head of the key, each under its heading (the classes of the stars, their sizes). */
  blocks?(e: FurnitureEnv): KeyBlock[];
}

/** Where the map's compass points on the picture (radians): towards the galactic centre, turned with the camera and leaning as the map is laid back. */
export function compassAngle(view: View, coreward: [number, number] | null | undefined): number {
  const cw = coreward === undefined ? [0, 1] : coreward ?? [0, 1];
  const o = screenOf(view, 0, 0), up = screenOf(view, cw[0] * 10, cw[1] * 10);
  return o && up ? Math.atan2(up[1] - o[1], up[0] - o[0]) : -Math.PI / 2;
}

/** The size the legend, scale bar and compass are written at, on a 1920-wide frame. */
const LEGEND_TEXT = 15;

/**
 * How far up from its corner the scale bar reaches (its margin plus its height), so the screen's
 * zoom buttons can stand clear of it. `unit` is the frame's width over 1920.
 */
export function scaleBarReach(unit: number, size: number, margin: number): number {
  const text = LEGEND_TEXT * unit * size, pad = 12 * unit * size;
  return margin * unit + text * 1.6 + 10 * unit + pad * 1.4;
}

/**
 * (D6004) The frame round the whole picture that a look chooses (`frame.kind`): none in the classic looks.
 * Drawn in the frame itself, just before the furniture, which a frame builds on and does not double.
 * Another frame is one more case here.
 */
export function drawFrame(ctx: CanvasRenderingContext2D, view: View, f: Furniture): void {
  // (D6011) The frames are in the templates' table (star-templates.ts): the Atlas frame, the chart's frame.
  frameOf(f.look)?.draw(ctx, view, f);
}

/**
 * The title block, legend, scale bar, compass and date stamp, in the corners of the frame (never
 * turned with it). Pieces that share a corner stack, in that order, from the corner inwards.
 */
export function drawFurniture(ctx: CanvasRenderingContext2D, view: View, f: Furniture): void {
  const look = f.look, u = view.unit;
  const panel = look.str('legend.panel'), panelAlpha = look.num('legend.panelOpacity'), ink = displayInk((k) => look.get(k), look.str('legend.colour'));
  const font = fontCss(look.get('legend.font')), scale = look.num('legend.size');
  const pad = 12 * u * scale;
  const corners: Record<string, Piece[]> = { tl: [], tr: [], bl: [], br: [] };
  // (D6009) A fine line round each piece, with square corners (0 in every classic look).
  const panelLine = look.num('legend.panelLine');
  // (D6011) A frame may draw the pieces in its own hand (0 hooks in every look without such a frame).
  const alt = frameOf(look)?.furniture ?? null;
  const box = (x: number, y: number, w: number, h: number): void => {
    f.panels?.push([x, y, w, h]);
    if (alt?.box?.(env, x, y, w, h)) return;
    if (panelLine > 0) {
      const lw = Math.max(0.6, 0.8 * u), a = Math.round(x) + 0.5, b = Math.round(y) + 0.5, c = Math.round(x + w) + 0.5, d = Math.round(y + h) + 0.5;
      if (panelAlpha > 0) { ctx.fillStyle = rgba(panel, panelAlpha); ctx.fillRect(a, b, c - a, d - b); }
      ctx.strokeStyle = rgba(ink, panelLine); ctx.lineWidth = lw; ctx.setLineDash([]); ctx.strokeRect(a, b, c - a, d - b);
      return;
    }
    if (panelAlpha <= 0) return;
    ctx.fillStyle = rgba(panel, panelAlpha);
    ctx.beginPath();
    const r = 6 * u;
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    ctx.fill();
  };

  const env: FurnitureEnv = { ctx, view, f, look, u, scale, pad, font, ink, box, note: (x, y, w, h) => { f.panels?.push([x, y, w, h]); } };

  // ---- Title block
  const ownTitle = look.on('legend.title') ? alt?.title?.(env) : undefined;
  if (ownTitle) corners[look.str('legend.titlePos')]?.push(ownTitle);
  else if (ownTitle === undefined && look.on('legend.title') && f.title.trim()) {
    const ts = 34 * u * look.num('legend.titleSize'), ss = ts * 0.46;
    const title = look.on('legend.titleUpper') ? f.title.trim().toUpperCase() : f.title.trim();
    const tf = `700 ${ts.toFixed(1)}px ${fontCss(look.get('legend.titleFont'))}`, sf = `400 ${ss.toFixed(1)}px ${font}`;
    ctx.font = tf; const tw = ctx.measureText(title).width + (look.on('legend.titleUpper') ? title.length * ts * 0.06 : 0);
    ctx.font = sf; const sw = f.subtitle.trim() ? ctx.measureText(f.subtitle.trim()).width : 0;
    const w = Math.max(tw, sw) + pad * 2, h = ts * 1.15 + (sw ? ss * 1.5 : 0) + pad * 1.4;
    corners[look.str('legend.titlePos')]?.push({
      w, h, draw: (x, y) => {
        box(x, y, w, h);
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.font = tf; ctx.fillStyle = look.str('legend.titleColour');
        if ('letterSpacing' in ctx && look.on('legend.titleUpper')) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${(ts * 0.06).toFixed(1)}px`;
        ctx.fillText(title, x + pad, y + pad * 0.7);
        if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px';
        if (sw) { ctx.font = sf; ctx.fillStyle = rgba(ink, 0.85); ctx.fillText(f.subtitle.trim(), x + pad, y + pad * 0.7 + ts * 1.15); }
      },
    });
  }

  // ---- Legend: built from what the map shows at the moment
  if (look.on('legend.key')) {
    type Row = { label: string; /** (D6018) Written at the row's right end, lighter (a route's length). */ value?: string; sample(x: number, y: number, w: number, h: number): void };
    const rows: Array<Row | string> = [];
    const size = LEGEND_TEXT * u * scale, rowH = size * 1.7, sampleW = 34 * u * scale;
    // (D6019: not where the look does not draw the powers at all, `territory.shown`.)
    if (look.on('legend.powers') && f.powers.length && look.get('territory.shown') !== false) {
      rows.push('Powers');
      const own = territoryOf(look);
      for (const p of f.powers) rows.push({ label: p.name, sample: (x, y, w, h) => { if (own) { own.swatch(ctx, x, y, w, h, p.colour, look, u); return; } ctx.fillStyle = rgba(p.colour, 0.55); ctx.fillRect(x, y + h * 0.2, w, h * 0.6); ctx.strokeStyle = p.colour; ctx.lineWidth = 2 * u; ctx.strokeRect(x, y + h * 0.2, w, h * 0.6); } });
    }
    // (D6009) Where stars are drawn as map signs the key lists the signs.
    const keyRows = starsOf(look)?.keyRows;
    if (keyRows && look.on('legend.signs') && f.ranks) {
      const signs = keyRows(look, f.ranks, u * scale, f.powers.length > 0);
      if (signs.length) { rows.push('Stars'); for (const r of signs) rows.push({ label: r.label, sample: (x, y, w, h) => r.sample(ctx, x, y, w, h) }); }
    }
    if (look.on('legend.routes')) {
      const used = new Set(f.routes.filter((r) => r.visible && openAt(r, f.t)).map((r) => r.type));
      const kinds = f.types.filter((t) => used.has(t.id));
      if (kinds.length) {
        rows.push(look.on('legend.routeList') ? 'Kinds of route' : 'Routes');
        for (const k of kinds) {
          const rl = look.route('', k.id);
          const jumpy = f.routes.some((r) => r.type === k.id && r.path === 'jump');
          rows.push({
            label: routeTypeName(f.types, k.id), sample: (x, y, w, h) => {
              const lw = rl.width * u;
              ctx.save();
              ctx.globalAlpha = rl.opacity;
              ctx.lineCap = 'round';
              if (rl.glow > 0) { ctx.strokeStyle = rgba(rl.colour, 0.2 * rl.glow); ctx.lineWidth = lw * 4; ctx.beginPath(); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke(); }
              ctx.strokeStyle = rl.colour; ctx.lineWidth = lw;
              ctx.setLineDash(dashes(jumpy && rl.dash === 'solid' ? 'dotted' : rl.dash, lw));
              ctx.beginPath(); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke();
              ctx.setLineDash([]);
              if (rl.arrows !== 'none') { ctx.fillStyle = rl.colour; arrowHead(ctx, x + w, y + h / 2, 0, Math.max(4 * u, lw * 3)); }
              ctx.restore();
            },
          });
        }
      }
    }
    // (D6018) Off in every look before the Route diagram: the routes themselves, each with its line, name, length and time.
    if (look.on('legend.routeList')) {
      const list = routeRows(f, u * scale);
      if (list.length) { rows.push('Routes'); for (const r of list) rows.push({ label: r.label, value: r.value, sample: (x, y, w, h) => r.sample(ctx, x, y, w, h) }); }
    }
    if (look.on('legend.places')) {
      const kinds = PLACE_KINDS.filter(([k]) => k !== 'text' && f.places.some((p) => p.kind === k && p.visible && openAt(p, f.t)));
      const regionKinds = REGION_KINDS.filter(([k]) => f.regions.some((r) => r.kind === k && r.visible && openAt(r, f.t)));
      if (kinds.length || regionKinds.length) rows.push('Places');
      for (const [k, name] of kinds) {
        const pl = look.place('', k);
        rows.push({
          label: name, sample: (x, y, w, h) => {
            if (k === 'range') { ctx.strokeStyle = pl.colour; ctx.lineWidth = 1.4 * u; ctx.setLineDash(dashes(look.str('range.dash'), 1.4 * u)); ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.38, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); return; }
            placeSymbol(ctx, KIND_SYMBOL[k] ?? 'dot', x + w / 2, y + h / 2, h * 0.28, pl.colour, look.str('places.outline'));
          },
        });
      }
      for (const [k, name] of regionKinds) {
        const colour = look.str(`regions.${k}`) || look.str('regions.zone');
        rows.push({ label: name, sample: (x, y, w, h) => { if (look.str('regions.style') === 'engraved') { inkRegionSample(ctx, k, x, y, w, h, colour, u); return; } if (look.str('regions.style') === 'display') { displayRegionSample(ctx, k, x, y, w, h, colour, u); return; } ctx.fillStyle = rgba(colour, k === 'rift' ? 0.75 : k === 'dust' && look.get('regions.ragged') === false ? 0.22 : 0.5); ctx.fillRect(x, y + h * 0.15, w, h * 0.7); if (k === 'dust' && look.get('regions.ragged') === false) dustDotsSample(ctx, x, y + h * 0.15, w, h * 0.7, colour, u); if (k === 'hazard') { ctx.strokeStyle = colour; ctx.lineWidth = 1.2 * u; ctx.setLineDash([4 * u, 3 * u]); ctx.strokeRect(x, y + h * 0.15, w, h * 0.7); ctx.setLineDash([]); } } });
      }
    }
    // (D6019) A frame may head the key with blocks of its own (none in every look before the Survey chart).
    const blocks = alt?.blocks?.(env) ?? [];
    if (rows.length || blocks.length) {
      // (D6015) A frame may write the whole key in capitals.
      if (alt?.upper) rows.forEach((r, i) => { rows[i] = typeof r === 'string' ? r.toUpperCase() : { ...r, label: r.label.toUpperCase() }; });
      ctx.font = `600 ${size.toFixed(1)}px ${font}`;
      const textW = Math.max(0, ...rows.map((r) => ctx.measureText(typeof r === 'string' ? r.toUpperCase() : r.label).width));
      // (D6018) A second column for the rows that have a value (0 wide where none has).
      const valueW = Math.max(0, ...rows.map((r) => (typeof r !== 'string' && r.value ? ctx.measureText(r.value).width + 16 * u * scale : 0)));
      const blockGap = 6 * u * scale, blocksH = blocks.reduce((a, b) => a + rowH + b.h + blockGap, 0);
      const w = Math.max(rows.length ? pad * 2 + sampleW + 10 * u + textW + valueW : 0, ...blocks.map((b) => b.w + pad * 2)), h = pad * 2 + blocksH + rows.length * rowH;
      corners[look.str('legend.keyPos')]?.push({
        w, h, draw: (x, y) => {
          box(x, y, w, h);
          let top = y + pad;
          for (const b of blocks) {
            ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.font = alt?.heading?.(env) ?? `700 ${(size * 0.82).toFixed(1)}px ${font}`;
            ctx.fillStyle = rgba(ink, 0.7);
            const head = alt?.heading ? b.heading : b.heading.toUpperCase();
            ctx.fillText(head, x + pad, top + rowH / 2);
            if (b.note) { const hw = ctx.measureText(head).width; ctx.font = `400 ${(size * 0.82).toFixed(1)}px ${font}`; ctx.fillStyle = rgba(ink, 0.55); ctx.fillText(b.note, x + pad + hw + 8 * u * scale, top + rowH / 2); }
            ctx.save(); b.draw(x + pad, top + rowH); ctx.restore();
            top += rowH + b.h + blockGap;
          }
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          rows.forEach((r, i) => {
            const ry = top + i * rowH;
            if (typeof r === 'string') {
              ctx.font = alt?.heading?.(env) ?? `700 ${(size * 0.82).toFixed(1)}px ${font}`;
              if (alt?.heading) { ctx.fillStyle = rgba(ink, 0.8); ctx.fillText(r, x + pad, ry + rowH / 2); return; }
              ctx.fillStyle = rgba(ink, 0.7);
              ctx.fillText(r.toUpperCase(), x + pad, ry + rowH / 2);
              return;
            }
            ctx.save(); r.sample(x + pad, ry + rowH * 0.15, sampleW, rowH * 0.7); ctx.restore();
            ctx.font = `600 ${size.toFixed(1)}px ${font}`;
            ctx.fillStyle = ink;
            ctx.fillText(r.label, x + pad + sampleW + 10 * u, ry + rowH / 2);
            if (r.value) { ctx.font = `400 ${size.toFixed(1)}px ${font}`; ctx.textAlign = 'right'; ctx.fillStyle = rgba(ink, 0.72); ctx.fillText(r.value, x + w - pad, ry + rowH / 2); ctx.textAlign = 'left'; }
          });
        },
      });
    }
  }

  // ---- Scale bar
  if (look.on('legend.scale')) {
    const pxPerLy = 1 / lightYearsPerPixel(view);
    const lengths = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000];
    const ly = lengths.find((l) => l * pxPerLy >= 110 * u * scale) ?? lengths[lengths.length - 1];
    const bar = ly * pxPerLy, size = LEGEND_TEXT * u * scale;
    const w = bar + pad * 2, h = scaleBarReach(u, scale, 0);
    const ownScale = alt?.scale?.(env, ly, bar);
    if (ownScale) corners[look.str('legend.scalePos')]?.push(ownScale);
    else corners[look.str('legend.scalePos')]?.push({
      w, h, draw: (x, y) => {
        box(x, y, w, h);
        const bx = x + pad, by = y + pad * 0.7 + size * 1.6 + 4 * u;
        ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 1.6 * u;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + bar, by); ctx.stroke();
        for (const k of [0, 0.5, 1]) { ctx.beginPath(); ctx.moveTo(bx + bar * k, by - (k === 0.5 ? 4 : 7) * u); ctx.lineTo(bx + bar * k, by + (k === 0.5 ? 0 : 0)); ctx.stroke(); }
        ctx.fillRect(bx, by - 3 * u, bar / 2, 3 * u);
        ctx.font = `600 ${size.toFixed(1)}px ${font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText(`${ly} light-year${ly === 1 ? '' : 's'}`, bx + bar / 2, by - 8 * u);
      },
    });
  }

  // ---- Compass: towards the galactic centre (the top of a map that has not been turned), turned with the camera
  if (look.on('legend.compass')) {
    const size = LEGEND_TEXT * u * scale, r = 22 * u * scale;
    // The direction on screen of the galactic centre: it turns with the camera, and leans as the map is laid back.
    const a = compassAngle(view, f.coreward);
    const word = f.real ? 'Galactic centre' : 'Coreward';
    const ownCompass = alt?.compass?.(env, a, word);
    ctx.font = `600 ${size.toFixed(1)}px ${font}`;
    const w = Math.max(r * 2, ctx.measureText(word).width) + pad * 2, h = r * 2 + size * 1.6 + pad * 1.6;
    if (ownCompass) { const at = corners[ownCompass.corner] ?? corners.br; if (ownCompass.first) at.unshift(ownCompass.piece); else at.push(ownCompass.piece); }
    else corners.br.push({
      w, h, draw: (x, y) => {
        box(x, y, w, h);
        const cx = x + w / 2, cy = y + pad + r;
        ctx.strokeStyle = rgba(ink, 0.6); ctx.lineWidth = 1.2 * u;
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.lineTo(cx + Math.cos(a + 2.7) * r * 0.45, cy + Math.sin(a + 2.7) * r * 0.45);
        ctx.lineTo(cx + Math.cos(a + Math.PI) * r * 0.2, cy + Math.sin(a + Math.PI) * r * 0.2);
        ctx.lineTo(cx + Math.cos(a - 2.7) * r * 0.45, cy + Math.sin(a - 2.7) * r * 0.45);
        ctx.closePath(); ctx.fill();
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillText(word, cx, cy + r + 6 * u);
      },
    });
  }

  // ---- Date stamp
  if (look.on('legend.date') && Number.isFinite(f.t.day)) {
    const size = 24 * u * look.num('legend.dateSize');
    const text = gregorian.format(f.t, look.on('legend.dateYear') ? 'year' : 'day');
    const df = `700 ${size.toFixed(1)}px ${fontCss(look.get('legend.titleFont'))}`;
    ctx.font = df;
    const w = ctx.measureText(text).width + pad * 2, h = size * 1.25 + pad * 1.2;
    corners[look.str('legend.datePos')]?.push({
      w, h, draw: (x, y) => {
        box(x, y, w, h);
        ctx.font = df; ctx.fillStyle = look.str('legend.titleColour');
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(text, x + pad, y + pad * 0.6);
      },
    });
  }

  // (D6009) Inside the look's frame, where it has one.
  const room = frameRoom(look), margin = (room > 0 ? room + Math.max(8, look.num('legend.margin')) : look.num('legend.margin')) * u, gap = 10 * u;
  ctx.save();
  for (const [corner, pieces] of Object.entries(corners)) {
    let along = margin;
    for (const p of pieces) {
      const x = corner[1] === 'l' ? margin : view.width - margin - p.w;
      const y = corner[0] === 't' ? along : view.height - along - p.h;
      ctx.save(); p.draw(x, y); ctx.restore();
      along += p.h + gap;
    }
  }
  ctx.restore();
}
