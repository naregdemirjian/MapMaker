// (D6018) The Route diagram: the routes as the picture's subject. Thick lines with round joins, each in a strong
// colour of its own; legs that several routes share run side by side; stops are discs, larger where routes meet;
// each leg's length stands in a small pill on its line; the stars on a route are named clearly, the rest are faint.
// The arithmetic is in star-look/route-diagram.ts (tested there); here it is drawn. Nothing is random and nothing
// reads a clock: every machine, the preview and every frame of an export agree.
//
// One plan of the whole network is worked out for a view (`planOf`) and read by the three drawings that need it:
// the routes (`drawDiagramRoutes`, the `routes` layer), the stars as stops (`drawStopStars`, the `stars` layer) and
// the stars' names, which keep off the lines (`nameGuide`).
import type { View } from './camera.ts';
import type { Star } from '../world-model/stars.ts';
import { openAt, stopPoints, travelYears, yearsText, travelFraction, routeLength, routeTypeName, type Route, type StopPoint } from '../world-model/routes.ts';
import type { Look, RouteLook } from '../star-look/look.ts';
import type { Instant } from '../core-time/index.ts';
import { cueShare } from './star-shot.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba, mix, luminance } from '../star-look/colour.ts';
import { legLengthText } from '../star-look/star-data.ts';
import { legsOf, legUpTo, alongLegs, strokePts, arrowHead, chevrons, marker, dashes, type Leg, type RouteDrawing, type DrawnRoute, type Furniture, type FurnitureEnv, type FurnitureStyle, type Piece } from './star-routes.ts';
import { place, starColour, drawSymbol, inSlab, type Placed, type Box } from './stars.ts';
import type { StarsArgs } from './star-templates.ts';
import {
  paletteOf, routeColours, stopKey, runsForward, bundleKey, bundlesOf, legOffset, leftOf, stationStep, offsetPath, stopKindOf, stopSizes, stopDisc,
  farthestPair, pillFits, pillBox, firstFree, routeFacts, listed, type LegRef, type LegEnd, type StopKind, type StopSizes,
} from '../star-look/route-diagram.ts';

type P = [number, number];

/** What the routes of a map are at a moment: handed to the stars and to their names, which draw by them. */
export interface Travel { routes: Route[]; t: Instant; reveal?: Map<string, number> | null }

/** One leg of a line as the diagram draws it: `pts` is where the line runs (side by side with its neighbours), `path` the true path. */
interface DLeg extends Leg { path: P[]; a: string; b: string; bundle: string | null; size: number }

interface Line {
  route: Route; rl: RouteLook; colour: string; width: number; legs: DLeg[];
  /** The part drawn in full, and the part still ahead of a traveller (drawn faint). */
  strong: P[][]; faint: P[][];
  /** How many legs a shot that draws the route on has finished (all of them otherwise). */
  done: number; drawingOn: boolean; whole: boolean;
  /** How many of its legs show at all: all of them, but where only the way travelled is drawn. */
  seen: number;
  /** The traveller on its way. */
  pos: { x: number; y: number; angle: number } | null;
}

export interface Stop {
  key: string; x: number; y: number; star: Star | null;
  /** Where each line passes it. */
  points: P[]; routes: Set<string>; end: boolean;
  /** Some route through it marks its stops. */
  marked: boolean;
  /** A line has reached it (a shot can draw a route on; a traveller's way can show only as far as it has come). */
  shown: boolean;
  /** The heaviest line through it. */
  width: number; kind: StopKind;
  /** Its disc: the middle, the capsule's two ends where lines pass side by side, its half-size and ring; `reach`: how far it reaches from (x, y). */
  cx: number; cy: number; ends: [P, P] | null; r: number; ring: number; reach: number;
}

interface Pill { x: number; y: number; w: number; h: number; text: string; size: number; font: string; fill: string; ring: string; ink: string; alpha: number; /** Its leg shows (see `Stop.shown`). */ show: boolean }

export interface Plan {
  lines: Line[]; stops: Stop[]; byStar: Map<string, Stop>; pills: Pill[]; colours: Map<string, string>; z: StopSizes; u: number;
  /** On a map seen in 3D the stops do not stand at their stars' full heights (`stopLift`): a stop and its star are two places. */
  lifted: boolean;
  /** What the names keep off, worked out when first asked for (`nameGuide`). */
  guide: OffGrid | null;
}

const reader = (look: Look) => (key: string): unknown => look.get(key);

/** The colour of each route of the map (see `routeColours`): by the map's own order of routes, or, where the look says so, the colour of its kind. */
export function routeColoursOf(look: Look, routes: Route[]): Map<string, string> {
  if (look.str('diagram.colours') === 'kind') return new Map(routes.map((r) => [r.id, look.route(r.id, r.type).colour]));
  // (A route's own colour is one that differs from its kind's.)
  return routeColours(routes.map((r) => { const own = look.route(r.id, r.type).colour; return { id: r.id, own: own !== look.route('', r.type).colour ? own : null }; }), paletteOf(reader(look)));
}

function lengths(pts: P[]): { steps: number[]; screen: number } {
  const steps: number[] = [];
  let screen = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); steps.push(d); screen += d; }
  return { steps, screen };
}

/** The point a share `f` along some points (by their length on the picture), and the heading there. */
function pointAt(pts: P[], f: number): { x: number; y: number; angle: number } {
  const { steps, screen } = lengths(pts);
  let want = Math.max(0, Math.min(1, f)) * screen;
  for (let i = 0; i < steps.length; i++) {
    if (want <= steps[i] || i === steps.length - 1) {
      const g = steps[i] > 0 ? Math.min(1, want / steps[i]) : 0, a = pts[i], b = pts[i + 1];
      return { x: a[0] + (b[0] - a[0]) * g, y: a[1] + (b[1] - a[1]) * g, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    want -= steps[i];
  }
  return { x: pts[0][0], y: pts[0][1], angle: 0 };
}

/** How often each part of the plan was worked out since the program started (tests and timing read it). */
export const planWork = { network: 0, layout: 0 };

/** One open route as the network holds it: what does not depend on the view. */
interface NetRoute { route: Route; order: number; rl: RouteLook; points: StopPoint[]; keys: string[] }

/**
 * The part of the plan that the view does not change: the routes open at the moment with their looks and stops, each
 * route's colour, the sizes of the stops. Kept for as long as the look, the map's routes and stars and the date stand.
 */
interface Network { look: Look; routes: Route[]; byId: Map<string, Star>; t: string; side: boolean; open: NetRoute[]; colours: Map<string, string>; z: StopSizes }
let keptNetwork: Network | null = null;

function networkOf(look: Look, byId: Map<string, Star>, travel: Travel): Network {
  const t = `${travel.t.day}|${travel.t.ms}`, k = keptNetwork;
  if (k && k.look === look && k.routes === travel.routes && k.byId === byId && k.t === t) return k;
  planWork.network++;
  const side = look.kind('routes') === 'diagram', open: NetRoute[] = [];
  travel.routes.forEach((route, order) => {
    if (!route.visible || !openAt(route, travel.t)) return;
    const points = stopPoints(route, byId);
    if (points.length < 2) return;
    open.push({ route, order, rl: look.route(route.id, route.type), points, keys: points.map(stopKey) });
  });
  const colours = side ? routeColoursOf(look, travel.routes) : new Map(travel.routes.map((r) => [r.id, look.route(r.id, r.type).colour]));
  return (keptNetwork = { look, routes: travel.routes, byId, t, side, open, colours, z: stopSizes(reader(look)) });
}

/**
 * How much of a star's height a stop keeps on a map seen in 3D (`diagram.depth`). 1: the lines run between the stars
 * themselves. 0: the whole diagram lies on the map's plane, every stop at its star's foot (the place the flat map
 * shows), and the star stands over or under it on its stalk. On the plane the lines would shrink to one stroke as
 * the map is seen from the side, so there they rise to the stars again, smoothly. A map seen from above has no
 * heights on screen: nothing changes there, whatever the setting.
 */
export function stopLift(look: Look, view: Pick<View, 'tilt' | 'deep'>): number {
  if (look.kind('routes') !== 'diagram' || look.str('diagram.depth') === 'stars') return 1;
  if (!view.deep && !view.tilt) return 1;
  const flat = Math.abs(view.deep ? view.deep.toward[2] : Math.cos((view.tilt * Math.PI) / 180));
  const w = Math.max(0, Math.min(1, (flat - 0.1) / 0.16));
  return 1 - w * w * (3 - 2 * w);
}

/** The plans kept: the last two (the screen and a picture drawn beside it take turns without undoing each other). */
let keptPlans: Array<{ network: Network; key: string; plan: Plan }> = [];

/**
 * The whole network as the diagram draws it on this view: every open route's line (side by side where legs are
 * shared, parting smoothly), every stop with its disc, every pill. `side`: false where the routes themselves are
 * drawn as plain lines (a look that only draws its stars as stops): then nothing is moved off the true paths.
 * Worked out once and kept: the three drawings of one frame read the same plan, and so does the next frame while
 * the view, the stars shown and a shot's cues stand (the network under it stands longer: `networkOf`).
 */
export function planOf(ctx: CanvasRenderingContext2D, view: View, look: Look, byId: Map<string, Star>, shown: Set<string>, travel: Travel): Plan {
  const network = networkOf(look, byId, travel);
  // What of the view, the stars shown and a shot's cues the plan depends on, as one word.
  let key = view.key;
  for (const r of network.open) { key += '|'; for (const p of r.points) key += !p.star || shown.has(p.star.id) ? '1' : '0'; }
  if (travel.reveal) for (const [id, share] of travel.reveal) key += `|${id}:${share}`;
  // A pill is as wide as its words measure, and surfaces measure differently (the screen's a little wider than an
  // export's; any of them before the typefaces are in): the plan is kept for the surface's own measure.
  if (network.side) { ctx.save(); ctx.font = `600 20px ${fontCss(look.get('lanes.font'))}`; key += `|w${ctx.measureText('0123456789. ly').width}`; ctx.restore(); }
  const kept = keptPlans.find((k) => k.network === network && k.key === key);
  if (kept) return kept.plan;
  planWork.layout++;
  const plan = layoutOf(ctx, view, look, shown, travel, network);
  keptPlans = [{ network, key, plan }, ...keptPlans.filter((k) => k.network === network).slice(0, 1)];
  return plan;
}

function layoutOf(ctx: CanvasRenderingContext2D, view: View, look: Look, shown: Set<string>, travel: Travel, network: Network): Plan {
  const u = view.unit, side = network.side, colours = network.colours, z = network.z, byId = network.byId;
  const gap = Math.max(0, look.num('diagram.gap')) * u, part = Math.max(0, look.num('diagram.part')) * u;
  const lift = stopLift(look, view);
  interface Pre { route: Route; rl: RouteLook; keys: string[]; legs: Leg[]; refs: Array<LegRef | null>; share: number | null; width: number; last: number }
  const pre: Pre[] = [];
  const refs: LegRef[] = [];
  for (const { route, order, rl, points, keys } of network.open) {
    const legs = legsOf(route, points, view, rl, shown, lift);
    if (!legs.length) continue;
    // A shot can draw a route on: nothing of it shows before its cue, but it has its place in the network from the
    // first frame, so that no line, stop, pill or name moves when it comes.
    const share = cueShare(travel.reveal, route.id);
    const width = Math.max(0.5, rl.width) * u;
    // A free path is one curve of its own: it shares no leg. Legs that travel differently (a jump's leap, an arc) do not share either.
    const own = legs.map((leg): LegRef | null => {
      if (!side || route.path === 'free') return null;
      const a = points[leg.from], b = points[leg.to];
      return { route: route.id, order, seq: leg.from, path: `${route.path}${rl.arcs ? '+' : ''}`, a: keys[leg.from], b: keys[leg.to], forward: runsForward(a.x, a.y, b.x, b.y), width };
    });
    for (const r of own) if (r) refs.push(r);
    pre.push({ route, rl, keys, legs, refs: own, share, width, last: points.length - 1 });
  }
  const bundles = bundlesOf(refs, gap);
  const stops = new Map<string, Stop>();
  const lines: Line[] = [];
  for (const { route, rl, keys, legs, refs: own, share, width, last } of pre) {
    const free = !side || route.path === 'free';
    const info = legs.map((leg, i) => {
      const a = keys[leg.from], b = keys[leg.to], key = own[i] ? bundleKey(own[i]!) : null, bundle = key ? bundles.get(key) : undefined;
      return { a, b, key: bundle ? key : null, size: bundle?.routes.length ?? 1, offset: legOffset(bundle, route.id, a) };
    });
    const endOf = (i: number, atEnd: boolean): LegEnd => {
      const pts = legs[i].pts, n = pts.length - 1;
      return { size: info[i].size, offset: info[i].offset, left: atEnd ? leftOf(pts[n][0] - pts[n - 1][0], pts[n][1] - pts[n - 1][1]) : leftOf(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) };
    };
    const dlegs: DLeg[] = legs.map((leg, i) => {
      const before = i > 0 && legs[i - 1].to === leg.from, after = i + 1 < legs.length && legs[i + 1].from === leg.to;
      const from = free ? [0, 0] as P : stationStep(before ? endOf(i - 1, true) : null, endOf(i, false));
      const to = free ? [0, 0] as P : stationStep(endOf(i, true), after ? endOf(i + 1, false) : null);
      const pts = free ? leg.pts : offsetPath(leg.pts, info[i].offset, from, to, part, Math.max(2, 3 * u));
      const { steps, screen } = lengths(pts);
      return { ...leg, pts, steps, screen, path: leg.pts, a: info[i].a, b: info[i].b, bundle: info[i].size > 1 ? info[i].key : null, size: info[i].size };
    });
    // As the classic lines: how far the traveller has come, and how much of the line is drawn.
    const f = travelFraction(route, travel.t);
    const moving = f !== null && f >= 0 && f <= 1;
    const at = moving ? alongLegs(dlegs, f) : null;
    const all = dlegs.map((l) => l.pts);
    let strong: P[][] = all, faint: P[][] = [];
    const whole = f === null || rl.trail === 'whole' || f >= 1;
    if (!whole && f! < 0) { strong = []; faint = all; }
    else if (!whole && at) {
      strong = []; faint = [];
      dlegs.forEach((leg, i) => {
        if (i < at.leg) strong.push(leg.pts);
        else if (i > at.leg) faint.push(leg.pts);
        else {
          const part = legUpTo(leg, at.g);
          if (part.length > 1) strong.push(part);
          const rest = legUpTo({ ...leg, pts: [...leg.pts].reverse(), steps: [...leg.steps].reverse() }, 1 - at.g);
          if (rest.length > 1) faint.push(rest);
        }
      });
    }
    // Where only the way travelled is drawn, the legs still ahead show nothing: no stop and no length either.
    const seen = whole || rl.trail === 'ahead' ? dlegs.length : f! < 0 || !at ? 0 : at.leg + 1;
    if (rl.trail !== 'ahead') faint = [];
    const drawingOn = share !== null && share < 1;
    let done = dlegs.length;
    if (drawingOn) {
      let want = share! * dlegs.reduce((a, l) => a + l.screen, 0);
      strong = []; faint = []; done = 0;
      for (const leg of dlegs) {
        if (want <= 0) break;
        if (want >= leg.screen) { strong.push(leg.pts); want -= leg.screen; done++; continue; }
        const part = legUpTo(leg, want / Math.max(1e-9, leg.screen));
        if (part.length > 1) strong.push(part);
        want = 0;
      }
    }
    lines.push({ route, rl, colour: colours.get(route.id) ?? rl.colour, width, legs: dlegs, strong, faint, done, drawingOn, whole, seen, pos: at ? { x: at.x, y: at.y, angle: at.angle } : null });
    // Its stops: where its line passes each. A stop has its shape and place from the whole network; it shows once a line has reached it.
    const note = (key: string, at: P, through: P, star: Star | null, end: boolean, reached: boolean): void => {
      let s = stops.get(key);
      if (!s) stops.set(key, (s = { key, x: at[0], y: at[1], star, points: [], routes: new Set(), end: false, marked: false, shown: false, width: 0, kind: 'stop', cx: at[0], cy: at[1], ends: null, r: 0, ring: 0, reach: 0 }));
      s.points.push(through); s.routes.add(route.id); s.end ||= end; s.marked ||= rl.stops; s.shown ||= reached; s.width = Math.max(s.width, width);
    };
    const starAt = (k: string): Star | null => (k.startsWith('s:') ? byId.get(k.slice(2)) ?? null : null);
    const cued = !drawingOn || share! > 0;
    dlegs.forEach((leg, i) => {
      const n = leg.pts.length - 1, m = leg.path.length - 1;
      const from = cued && !(drawingOn && i > done) && i < seen;
      const to = from && (!drawingOn || i < done) && (i + 1 < seen || whole || rl.trail === 'ahead' || (at !== null && at.g >= 1));
      note(leg.a, leg.path[0], leg.pts[0], starAt(leg.a), leg.from === 0, from);
      note(leg.b, leg.path[m], leg.pts[n], starAt(leg.b), leg.to === last, to);
    });
  }
  const byStar = new Map<string, Stop>();
  for (const s of stops.values()) {
    s.kind = stopKindOf(s.routes.size, s.end);
    const disc = stopDisc(s.kind, !s.star, s.width, z, u);
    s.r = disc.r; s.ring = disc.ring;
    s.ends = farthestPair(s.points);
    if (s.ends) { s.cx = (s.ends[0][0] + s.ends[1][0]) / 2; s.cy = (s.ends[0][1] + s.ends[1][1]) / 2; }
    else { s.cx = s.points.reduce((a, p) => a + p[0], 0) / s.points.length; s.cy = s.points.reduce((a, p) => a + p[1], 0) / s.points.length; }
    s.reach = s.r + Math.max(...s.points.map((p) => Math.hypot(p[0] - s.x, p[1] - s.y)));
    if (s.star) byStar.set(s.star.id, s);
  }
  return { lines, stops: [...stops.values()], byStar, pills: side ? pillsOf(ctx, view, look, lines, stops) : [], colours, z, u, lifted: lift < 1, guide: null };
}

/** The pills of the plan: each leg's length (or time) on its line, a route's name on its longest leg. A pill that has no room is left out; none lies on another or on a stop. */
function pillsOf(ctx: CanvasRenderingContext2D, view: View, look: Look, lines: Line[], stops: Map<string, Stop>): Pill[] {
  const u = view.unit, out: Pill[] = [];
  const fill = look.str('diagram.fill'), ink = look.str('diagram.ink'), upper = look.on('lanes.upper'), family = fontCss(look.get('lanes.font'));
  // What a pill keeps off: the stops, with the room beside each where its name is likely to stand (wide, not tall), and the pills before it.
  const room = Math.max(0, look.num('diagram.pillRoom')) * u;
  const taken: Box[] = [...stops.values()].filter((s) => s.marked).map((s) => [s.cx - s.reach - room, s.cy - s.reach - room * 0.3, s.cx + s.reach + room, s.cy + s.reach + room * 0.3]);
  const written = new Map<string, Pill | null>();
  ctx.save();
  for (const line of lines) {
    const { rl, route, legs } = line;
    if (rl.label === 'none') continue;
    const size = 12 * rl.labelSize * u, font = `600 ${size.toFixed(1)}px ${family}`;
    ctx.font = font;
    const put = (leg: DLeg, pts: P[], text: string, colours: { fill: string; ring: string; ink: string }, show: boolean): Pill | null => {
      const box = pillBox(ctx.measureText(text).width, size);
      const mid = pointAt(pts, 0.5), along = Math.abs(Math.cos(mid.angle)) * box.w + Math.abs(Math.sin(mid.angle)) * box.h;
      const ra = stops.get(leg.a), rb = stops.get(leg.b);
      if (!pillFits(leg.screen, along, ra?.marked ? ra.r : 0, rb?.marked ? rb.r : 0, 3 * u)) return null;
      const spots = [0.5, 0.41, 0.59, 0.33, 0.67].map((f) => pointAt(pts, f));
      const pick = firstFree(spots.map((s): Box => [s.x - box.w / 2 - 2 * u, s.y - box.h / 2 - 2 * u, s.x + box.w / 2 + 2 * u, s.y + box.h / 2 + 2 * u]), taken);
      if (pick < 0) return null;
      const s = spots[pick];
      taken.push([s.x - box.w / 2, s.y - box.h / 2, s.x + box.w / 2, s.y + box.h / 2]);
      const pill: Pill = { x: s.x, y: s.y, w: box.w, h: box.h, text, size, font, ...colours, alpha: rl.opacity, show };
      out.push(pill);
      return pill;
    };
    // Every pill has its place from the whole network; it shows once its leg does.
    const upTo = line.drawingOn ? line.done : line.seen;
    if (rl.label === 'name') {
      // The route's name, once, as a badge in its colour on its longest leg.
      const named = route.name.trim() || (route.travel?.who.trim() ?? ''), text = upper ? named.toUpperCase() : named;
      if (!text || !legs.length) continue;
      const longest = legs.reduce((a, b, i) => (b.screen > legs[a].screen ? i : a), 0), leg = legs[longest];
      put(leg, leg.pts, text, { fill: line.colour, ring: line.colour, ink: luminance(line.colour) > 0.45 ? '#14171d' : '#ffffff' }, longest < upTo);
      continue;
    }
    const total = legs.reduce((a, l) => a + l.distance, 0), years = rl.label === 'time' ? travelYears(route, total) : null;
    legs.forEach((leg, i) => {
      let text = '';
      if (rl.label === 'distance') text = legLengthText(leg.distance);
      else if (years === 0) text = 'jump';
      else if (years !== null) text = yearsText(total > 0 ? (years * leg.distance) / total : years);
      if (!text) return;
      if (upper) text = text.toUpperCase();
      // A leg several routes share has one length: written once, in the middle of the bundle; it shows with the first of them.
      if (rl.label === 'distance' && leg.bundle) {
        const before = written.get(leg.bundle);
        if (before !== undefined) { if (before && i < upTo) before.show = true; return; }
        written.set(leg.bundle, put(leg, leg.path, text, { fill, ring: ink, ink }, i < upTo));
      } else put(leg, leg.pts, text, { fill, ring: line.colour, ink }, i < upTo);
    });
  }
  ctx.restore();
  return out;
}

// ---------------------------------------------------------------- the drawing of the routes

function stadium(a: P, b: P, r: number): Path2D {
  const p = new Path2D(), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  p.arc(a[0], a[1], r, ang + Math.PI / 2, ang + Math.PI * 1.5);
  p.arc(b[0], b[1], r, ang - Math.PI / 2, ang + Math.PI / 2);
  p.closePath();
  return p;
}

/** A stop's disc: filled, with its ring; a capsule where lines pass side by side. `own`: the star's own "larger or smaller". */
function drawDisc(ctx: CanvasRenderingContext2D, s: Stop, fill: string, ringColour: string, own = 1): void {
  const ring = s.ring * Math.min(1.4, Math.max(0.6, own)), r = Math.max(ring, s.r * own - ring / 2);
  let shape: Path2D;
  if (s.ends) shape = stadium(s.ends[0], s.ends[1], r);
  else { shape = new Path2D(); shape.arc(s.cx, s.cy, r, 0, Math.PI * 2); }
  ctx.setLineDash([]);
  ctx.fillStyle = fill; ctx.fill(shape);
  ctx.strokeStyle = ringColour; ctx.lineWidth = ring; ctx.stroke(shape);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + q, y); ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q); ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath();
}

function drawPill(ctx: CanvasRenderingContext2D, p: Pill, u: number): void {
  ctx.save();
  ctx.globalAlpha = p.alpha;
  roundRect(ctx, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, p.h / 2);
  ctx.fillStyle = p.fill; ctx.fill();
  ctx.strokeStyle = p.ring; ctx.lineWidth = Math.max(0.8, 1.3 * u); ctx.setLineDash([]); ctx.stroke();
  ctx.font = p.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.ink;
  ctx.fillText(p.text, p.x, p.y + p.size * 0.04);
  ctx.restore();
}

/** How a line is broken: a jump as round dots (or short dashes), any other by its own setting. */
function lineDash(look: Look, line: Line): { dash: number[]; width: number } {
  const w = line.width;
  if (line.route.path === 'jump') return look.str('diagram.jump') === 'dashes' ? { dash: [w * 1.1, w * 2.1], width: w * 0.8 } : { dash: [0.01, w * 1.75], width: w * 0.92 };
  return { dash: line.rl.dash === 'solid' ? [] : dashes(line.rl.dash, w), width: w };
}

/** The travellers on their way: the chosen sign on a small disc with a ring in the route's colour, the name beside it in a pill. */
function drawTravellers(ctx: CanvasRenderingContext2D, plan: Plan, look: Look): void {
  const u = plan.u, fill = look.str('diagram.fill'), ink = look.str('diagram.ink'), upper = look.on('lanes.upper');
  const off: Box[] = [...plan.pills.filter((q) => q.show).map((q): Box => [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2]), ...plan.stops.filter((s) => s.marked && s.shown).map((s): Box => [s.cx - s.reach, s.cy - s.reach, s.cx + s.reach, s.cy + s.reach])];
  ctx.save();
  for (const line of plan.lines) {
    const { rl, route, pos } = line;
    if (!pos || line.drawingOn) continue;
    const r = 5 * u * rl.travellerSize, own = rl.travellerColour && rl.travellerColour !== rl.colour ? rl.travellerColour : ink;
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(pos.x, pos.y, r * 1.9, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = line.colour; ctx.lineWidth = Math.max(1, 1.8 * u); ctx.stroke();
    ctx.fillStyle = own; ctx.strokeStyle = own;
    ctx.save(); marker(ctx, rl.traveller, pos.x, pos.y, r * 0.9, pos.angle); ctx.restore();
    const who = route.travel?.who.trim() ?? '';
    if (rl.travellerName && who) {
      const size = 12 * u * Math.max(0.8, rl.labelSize), font = `600 ${size.toFixed(1)}px ${fontCss(look.get('lanes.font'))}`, text = upper ? who.toUpperCase() : who;
      ctx.font = font;
      const box = pillBox(ctx.measureText(text).width, size);
      // Beside the traveller, at the first of its four corners that covers no pill and no stop.
      const dx = r * 1.9 + 5 * u + box.w / 2, dy = r * 1.9 + box.h * 0.2;
      const spots: P[] = [[pos.x + dx, pos.y - dy], [pos.x + dx, pos.y + dy], [pos.x - dx, pos.y - dy], [pos.x - dx, pos.y + dy]];
      const at = spots[Math.max(0, firstFree(spots.map((s): Box => [s[0] - box.w / 2, s[1] - box.h / 2, s[0] + box.w / 2, s[1] + box.h / 2]), off))];
      drawPill(ctx, { x: at[0], y: at[1], w: box.w, h: box.h, text, size, font, fill, ring: line.colour, ink, alpha: 1, show: true }, u);
    }
  }
  ctx.restore();
}

/**
 * The routes of the Route diagram (`routes.kind`: diagram): see the head of this file. Every setting of a route
 * still acts, but its glow (a diagram has none): its colour (a colour of its own wins over the list of colours),
 * width, line, strength, arrows, stops, arcs, what is written on it and its size, and all of the traveller's.
 */
export function drawDiagramRoutes(ctx: CanvasRenderingContext2D, view: View, d: RouteDrawing): DrawnRoute[] {
  const look = d.look, u = view.unit;
  const plan = planOf(ctx, view, look, d.byId, d.shown, { routes: d.routes, t: d.t, reveal: d.reveal });
  const ground = look.str('background.colour'), fill = look.str('diagram.fill'), ink = look.str('diagram.ink');
  const casing = Math.max(0, look.num('diagram.casing')) * u, ahead = Math.max(0, Math.min(1, look.num('diagram.ahead')));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Under every line a narrow edge in the ground's colour, so that a line reads on a tint, a region or another line's end.
  if (casing > 0) for (const line of plan.lines) {
    const { dash, width } = lineDash(look, line);
    ctx.globalAlpha = line.rl.opacity;
    ctx.strokeStyle = ground; ctx.lineWidth = width + 2 * casing; ctx.setLineDash(dash);
    for (const s of line.faint) strokePts(ctx, s);
    for (const s of line.strong) strokePts(ctx, s);
  }
  for (const line of plan.lines) {
    const { dash, width } = lineDash(look, line);
    ctx.globalAlpha = line.rl.opacity;
    ctx.lineWidth = width; ctx.setLineDash(dash);
    // The part still ahead of a traveller: the same line, faint.
    ctx.strokeStyle = mix(line.colour, ground, 1 - ahead);
    for (const s of line.faint) strokePts(ctx, s);
    ctx.strokeStyle = line.colour;
    for (const s of line.strong) strokePts(ctx, s);
  }
  ctx.setLineDash([]);
  // Arrows: small ones in the disc's colour inside the line, or one head where the route ends.
  for (const line of plan.lines) {
    const { rl, legs } = line;
    if (line.drawingOn || !line.strong.length) continue;
    ctx.globalAlpha = rl.opacity;
    if (rl.arrows === 'along') { ctx.fillStyle = fill; for (const s of line.strong) chevrons(ctx, s, 84 * u, Math.max(2 * u, line.width * 0.46)); }
    if (rl.arrows === 'end' && line.whole) {
      const last = legs[legs.length - 1], stop = plan.stops.find((s) => s.key === last.b), size = Math.max(5 * u, line.width * 1.3);
      const back = [...last.pts].reverse(), room = (stop?.marked ? stop.r : 0) + size * 0.9;
      const at = pointAt(back, Math.min(0.9, room / Math.max(1, last.screen)));
      ctx.lineWidth = Math.max(1, casing * 1.6); ctx.strokeStyle = ground; ctx.fillStyle = line.colour;
      arrowHead(ctx, at.x, at.y, at.angle + Math.PI, size); ctx.stroke(); ctx.fill();
    }
  }
  // Stops. A stop at a star is drawn with the stars, where they are drawn as stops (it takes the star's own look);
  // a stop in open space, and every stop of a look that draws its stars another way, here.
  const withStars = look.kind('stars') === 'stops';
  for (const s of plan.stops) {
    if (!s.marked || !s.shown || (s.star && withStars)) continue;
    ctx.globalAlpha = 1;
    drawDisc(ctx, s, fill, ink);
  }
  for (const line of plan.lines) {
    if (!line.drawingOn) continue;
    // The tip of a line being drawn on.
    const last = line.strong[line.strong.length - 1], tip = last?.[last.length - 1];
    if (tip) { ctx.globalAlpha = line.rl.opacity; ctx.fillStyle = fill; ctx.strokeStyle = line.colour; ctx.lineWidth = Math.max(1, 1.6 * u); ctx.beginPath(); ctx.arc(tip[0], tip[1], Math.max(2.4 * u, line.width * 0.62), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  for (const p of plan.pills) if (p.show) drawPill(ctx, p, u);
  drawTravellers(ctx, plan, look);
  ctx.restore();
  return plan.lines.filter((line) => line.strong.length || line.faint.length).map((line) => ({ id: line.route.id, pts: line.legs.flatMap((l) => l.pts) }));
}

// ---------------------------------------------------------------- the stars as stops (`stars.kind`: stops)

/** The half-size of a star that is on no route (design pixels): its name, where it has one, stands clear of the dot. (A stop's name stands clear of its disc: `nameGuide`.) */
export function stopReach(look: Look, sl: { scale: number }, s: { rank: number }): number {
  return (s.rank === 2 ? 2.7 : s.rank === 1 ? 2.2 : 1.7) * Math.max(0.2, look.num('stops.offSize')) * look.num('stars.size') * sl.scale;
}

/**
 * The stars of the Route diagram. A star on a route is its stop's disc: the disc's ring takes the star's own colour
 * where it has one, the disc the star's own size; a capital has a dot at its centre; a symbol chosen for the star is
 * drawn round the disc as ever. A star on no route is a small faint dot. A star's glow and light spikes mean nothing
 * here; its brightness does not change its size (a diagram shows the network, not the sky).
 */
export function drawStopStars(a: StarsArgs): void {
  if (a.part === 'glow') return;
  const { ctx, view, look, scene, cfg, marks } = a, u = view.unit;
  const placed = place(view, a.stars, scene, look);
  const travel = marks?.travel ?? null;
  const shown = new Set(a.stars.filter((s) => s.visibility !== 2).map((s) => s.id));
  const plan = travel ? planOf(ctx, view, look, scene.byId, shown, travel) : null;
  const fill = look.str('diagram.fill'), ink = look.str('diagram.ink'), mark = look.str('stars.markColour');
  if (a.part === 'all' || a.part === 'stalks') {
    a.classic('stalks');
    // Where the diagram lies on the map's plane: the stalk of a stop's star once more, plainly, from the stop to the
    // star over or under it (broken where the star is under the map), so that the eye finds each stop's star.
    if (plan?.lifted && look.on('diagram.stalks')) {
      ctx.save();
      ctx.strokeStyle = rgba(ink, 0.42); ctx.lineWidth = Math.max(0.8, 1.1 * u);
      for (const p of placed) {
        const stop = plan.byStar.get(p.s.id);
        if (!stop?.marked || !stop.shown || p.s.visibility === 2 || Math.hypot(p.x - stop.x, p.y - stop.y) <= 2 * u) continue;
        ctx.setLineDash(p.s.height < 0 ? [3 * u, 3 * u] : []);
        ctx.beginPath(); ctx.moveTo(stop.x, stop.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      ctx.restore();
    }
  }
  if (a.part === 'stalks') return;
  const off = Math.max(0, Math.min(1, look.num('stops.off')));
  const rings = look.num('signs.rings'), held = Math.max(0.5, rings * u);
  const dimmed = (s: Star): boolean => s.visibility === 1 || !!(marks?.known && !marks.known.has(s.id)) || (cfg.slab === 'faint' && !inSlab(cfg, s.height));
  const around = (p: Placed, from: number): void => {
    let ring = from + 2.6 * u;
    const by = marks?.rings.get(p.s.id);
    if (by && rings > 0) {
      ctx.strokeStyle = by.color; ctx.lineWidth = held;
      ctx.beginPath(); ctx.arc(p.x, p.y, ring, 0, Math.PI * 2); ctx.stroke();
      ring += 2.6 * u;
      if (by.second) { ctx.strokeStyle = by.second; ctx.setLineDash(by.dotted ? [1.5 * u, 2.5 * u] : [3.5 * u, 2.5 * u]); ctx.beginPath(); ctx.arc(p.x, p.y, ring, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ring += 2.6 * u; }
    }
    for (const g of scene.groupsOf.get(p.s.id) ?? []) {
      if (!g.visible || !g.style.ring) continue;
      ctx.strokeStyle = g.color; ctx.lineWidth = Math.max(held, u);
      ctx.beginPath(); ctx.arc(p.x, p.y, ring, 0, Math.PI * 2); ctx.stroke();
      ring += 2.6 * u;
    }
  };
  ctx.save();
  ctx.setLineDash([]);
  const stopsToDraw: Array<{ p: Placed; s: Stop }> = [];
  for (const p of placed) {
    const { s, x, y, sl, tone, k } = p;
    const colour = starColour(look, sl, s);
    if (s.visibility === 2) {
      ctx.strokeStyle = rgba(colour, 0.45); ctx.lineWidth = Math.max(1, u);
      ctx.setLineDash([2 * u, 2 * u]); ctx.beginPath(); ctx.arc(x, y, 3.4 * u, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      continue;
    }
    const stop = plan?.byStar.get(s.id);
    if (stop?.marked && stop.shown) { stopsToDraw.push({ p, s: stop }); continue; }
    // Off every route (or on one that marks no stops): a small dot, as faint as the look says; a capital or a major star a little larger.
    const onLine = !!stop, r = stopReach(look, sl, s) * u * tone.scale * Math.sqrt(k);
    ctx.globalAlpha = (onLine ? 1 : off) * (dimmed(s) ? 0.45 : 1) * tone.alpha;
    let reach = r;
    if (sl.symbol !== 'dot') { ctx.save(); reach = drawSymbol(ctx, sl.symbol, x, y, r, u, sl.symbolColour || mark); ctx.restore(); }
    ctx.fillStyle = onLine ? ink : colour;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = dimmed(s) ? 0.45 : 1;
    around(p, reach);
    ctx.globalAlpha = 1;
  }
  // The stops over every dot, the larger last.
  for (const { p: star, s } of stopsToDraw.sort((q, r) => q.s.routes.size - r.s.routes.size || (q.p.s.id < r.p.s.id ? -1 : 1))) {
    const own = Math.max(0.4, Math.min(3, star.sl.scale));
    // Where the diagram lies on the map's plane the star itself stands over or under its stop, on its stalk: a small
    // quiet dot; its symbol and the rings of who holds it go round the stop.
    const apart = plan!.lifted && Math.hypot(star.x - s.x, star.y - s.y) > 2 * u;
    if (apart) {
      ctx.globalAlpha = (dimmed(star.s) ? 0.45 : 1) * 0.85 * star.tone.alpha;
      ctx.fillStyle = star.sl.colour || ink;
      ctx.beginPath(); ctx.arc(star.x, star.y, stopReach(look, star.sl, star.s) * u * star.tone.scale * Math.sqrt(star.k) * 1.15, 0, Math.PI * 2); ctx.fill();
    }
    const p = plan!.lifted ? { ...star, x: s.x, y: s.y } : star;
    if (plan!.lifted) marks?.stops?.set(star.s.id, [s.x, s.y, s.reach * own]);
    ctx.globalAlpha = dimmed(p.s) ? 0.45 : 1;
    drawDisc(ctx, s, fill, p.sl.colour || ink, own);
    if (p.s.rank === 2 && look.on('diagram.capital')) { ctx.fillStyle = p.sl.colour || ink; ctx.beginPath(); ctx.arc(s.cx, s.cy, Math.max(1.2 * u, (s.r * own - s.ring) * 0.46), 0, Math.PI * 2); ctx.fill(); }
    let reach = s.reach * own;
    if (p.sl.symbol !== 'dot') { ctx.save(); reach = Math.max(reach, drawSymbol(ctx, p.sl.symbol, p.x, p.y, s.reach * own, u, p.sl.symbolColour || mark)); ctx.restore(); }
    around(p, reach - 1.2 * u);
    ctx.globalAlpha = 1;
  }
  // (A traveller standing at a stop was drawn with the routes, under the disc: once more over it.)
  if (plan && look.kind('routes') === 'diagram') drawTravellers(ctx, plan, look);
  ctx.restore();
}

// ---------------------------------------------------------------- the stars' names by the routes

/** What the names keep off (lines, pills, stops), sorted into the squares of a grid so that a name asks only its neighbourhood. */
interface OffGrid { cell: number; cells: Map<number, Array<{ box: Box; weight: number; star?: string; n: number }>>; count: number }

function offGridOf(plan: Plan): OffGrid {
  if (plan.guide) return plan.guide;
  const u = plan.u, cell = 72 * u, cells: OffGrid['cells'] = new Map();
  let n = 0;
  const add = (box: Box, weight: number, star?: string): void => {
    const item = { box, weight, star, n: n++ };
    for (let i = Math.floor(box[0] / cell); i <= Math.floor(box[2] / cell); i++) for (let j = Math.floor(box[1] / cell); j <= Math.floor(box[3] / cell); j++) {
      const key = i * 65536 + j, list = cells.get(key);
      if (list) list.push(item); else cells.set(key, [item]);
    }
  };
  const step = 7 * u;
  for (const line of plan.lines) {
    const half = line.width / 2 + 1.5 * u;
    // (The whole of every line, also the part a shot has not drawn yet: a name stands still while a line grows.)
    for (const { pts: set } of line.legs) for (let i = 1; i < set.length; i++) {
      const a = set[i - 1], b = set[i], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let q = 0; q <= k; q++) { const x = a[0] + ((b[0] - a[0]) * q) / k, y = a[1] + ((b[1] - a[1]) * q) / k; add([x - half, y - half, x + half, y + half], 1); }
    }
  }
  for (const p of plan.pills) add([p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2], 60);
  for (const s of plan.stops) if (s.marked) add([s.cx - s.reach, s.cy - s.reach, s.cx + s.reach, s.cy + s.reach], 90, s.star?.id);
  return (plan.guide = { cell, cells, count: n });
}

/** How much of what the grid holds a box would cover (each thing once), leaving out the stop of star `id` itself. */
function offCost(grid: OffGrid, box: Box, id: string): number {
  let cost = 0;
  const seen = new Set<number>();
  for (let i = Math.floor(box[0] / grid.cell); i <= Math.floor(box[2] / grid.cell); i++) for (let j = Math.floor(box[1] / grid.cell); j <= Math.floor(box[3] / grid.cell); j++) {
    const list = grid.cells.get(i * 65536 + j);
    if (!list) continue;
    for (const o of list) {
      if (o.star === id || seen.has(o.n)) continue;
      if (box[0] < o.box[2] && box[2] > o.box[0] && box[1] < o.box[3] && box[3] > o.box[1]) { cost += o.weight; seen.add(o.n); }
    }
  }
  return cost;
}

/** What the routes tell the stars' names (see `drawStarNames`). */
export interface NameGuide {
  /** How many routes stop at the star (0: it is on none). */
  on(id: string): number;
  /** How far the star's stop reaches from it (pixels): the name stands clear of it. Null: the star has no disc. */
  body(id: string, own: number): number | null;
  /** How much of the lines, pills and other stops the name of star `id` would cover in this box. */
  cost(box: Box, id: string): number;
  /** Where the star's stop stands, where that is not where the star itself does (a map in 3D with the diagram on its plane): its name stays with the stop. Null: at the star. */
  at(id: string): [number, number] | null;
}

/**
 * The routes as the names must know them; null where no setting asks (every look before the Route diagram).
 * `names.routes`: which stars are named by the routes; `names.meetWeight`: heavier names where routes meet;
 * `names.offLines`: names keep off the lines, the pills and the stops.
 */
export function nameGuide(ctx: CanvasRenderingContext2D, view: View, stars: Star[], byId: Map<string, Star>, look: Look, travel: Travel | null | undefined): NameGuide | null {
  if (!travel) return null;
  const which = look.str('names.routes'), offLines = look.on('names.offLines'), discs = look.kind('stars') === 'stops';
  if ((which === 'rule' || !which) && !look.on('names.meetWeight') && !offLines && !discs) return null;
  ctx.save();
  const plan = planOf(ctx, view, look, byId, new Set(stars.map((s) => s.id)), travel);
  ctx.restore();
  const grid = offLines ? offGridOf(plan) : null;
  return {
    on: (id) => plan.byStar.get(id)?.routes.size ?? 0,
    body: (id, own) => { const s = plan.byStar.get(id); return s?.marked && (discs || look.kind('routes') === 'diagram') ? s.reach * Math.max(0.4, Math.min(3, discs ? own : 1)) : null; },
    cost: (box, id) => (grid ? offCost(grid, box, id) : 0),
    at: (id) => { const s = plan.lifted ? plan.byStar.get(id) : undefined; return s?.marked ? [s.x, s.y] : null; },
  };
}

// ---------------------------------------------------------------- the key's list of routes

export interface RouteRow { label: string; value: string; sample(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void }

/**
 * (`legend.routeList`) The routes the map shows at the moment, for the key of any look: a piece of each route's
 * line, its name (the name of its kind where it has none), its whole length in light-years and, where the route
 * has a speed (or a traveller with dates), how long it takes. `u`: pixels to a design pixel of the key.
 */
export function routeRows(f: Furniture, u: number): RouteRow[] {
  const look = f.look, diagram = look.kind('routes') === 'diagram';
  const open = f.routes.filter((r) => r.visible && openAt(r, f.t));
  if (!open.length) return [];
  const colours = diagram ? routeColoursOf(look, f.routes) : null;
  const { rows, more } = listed(open, look.num('legend.routeMost') || 12);
  const out: RouteRow[] = rows.map((route) => {
    const rl = look.route(route.id, route.type), colour = colours?.get(route.id) ?? rl.colour;
    const length = f.byId ? routeLength(stopPoints(route, f.byId)) : 0, years = f.byId && look.on('legend.routeTime') ? travelYears(route, length) : null;
    const time = years === null ? null : years === 0 ? 'jump' : yearsText(years);
    return {
      label: route.name.trim() || routeTypeName(f.types, route.type), value: routeFacts(length, time),
      sample: (ctx, x, y, w, h) => {
        const jump = route.path === 'jump', lw = diagram ? Math.min(h * 0.42, Math.max(0.5, rl.width) * u) : rl.width * u;
        ctx.save();
        ctx.globalAlpha = rl.opacity; ctx.lineCap = 'round'; ctx.strokeStyle = colour; ctx.lineWidth = jump && diagram ? lw * 0.92 : lw;
        ctx.setLineDash(diagram ? (jump ? [0.01, lw * 1.75] : rl.dash === 'solid' ? [] : dashes(rl.dash, lw)) : dashes(jump && rl.dash === 'solid' ? 'dotted' : rl.dash, lw));
        ctx.beginPath(); ctx.moveTo(x + lw / 2, y + h / 2); ctx.lineTo(x + w - lw / 2, y + h / 2); ctx.stroke();
        ctx.restore();
      },
    };
  });
  if (more > 0) out.push({ label: `and ${more} more`, value: '', sample: () => {} });
  return out;
}

// ---------------------------------------------------------------- the frame (`frame.kind`: diagram)

/** The diagram's furniture: clean panels with round corners, the scale as a thin bar. (No line round the sheet.) */
export const DIAGRAM_FURNITURE: FurnitureStyle = {
  box: (e, x, y, w, h) => {
    const { ctx, look, u } = e, alpha = look.num('legend.panelOpacity'), line = look.num('legend.panelLine');
    ctx.save();
    ctx.setLineDash([]);
    roundRect(ctx, x, y, w, h, Math.max(0, look.num('diagram.panelRound')) * u);
    if (alpha > 0) { ctx.fillStyle = rgba(look.str('legend.panel'), alpha); ctx.fill(); }
    if (line > 0) { ctx.strokeStyle = rgba(e.ink, line); ctx.lineWidth = Math.max(0.6, 1 * u); ctx.stroke(); }
    ctx.restore();
    return true;
  },
  scale: (e: FurnitureEnv, ly: number, bar: number): Piece | undefined => {
    if (!e.look.on('diagram.scaleBar')) return undefined;
    const { ctx, u, scale, pad, font, ink } = e, size = 13 * u * scale, text = `${ly} ly`;
    ctx.font = `600 ${size.toFixed(1)}px ${font}`;
    const tw = ctx.measureText(text).width, w = bar + tw + 8 * u + pad * 1.6, h = size * 1.2 + pad * 1.1;
    return {
      w, h, draw: (x, y) => {
        e.box(x, y, w, h);
        const bx = x + pad * 0.8, by = y + h / 2, t = Math.max(1.2, 2 * u * scale);
        ctx.strokeStyle = ink; ctx.lineCap = 'butt'; ctx.setLineDash([]);
        ctx.lineWidth = t; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + bar, by); ctx.stroke();
        ctx.lineWidth = Math.max(1, 1.4 * u * scale);
        for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(bx + bar * k, by - 4 * u * scale); ctx.lineTo(bx + bar * k, by + 4 * u * scale); ctx.stroke(); }
        ctx.font = `600 ${size.toFixed(1)}px ${font}`; ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(text, bx + bar + 8 * u, by + size * 0.04);
      },
    };
  },
};
