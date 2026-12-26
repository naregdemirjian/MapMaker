// (D1170) What is written over a solar system of the user's own on the globe: the lines of its orbits and the names of its
// worlds, on a canvas over it, after each picture (step 6a's, D1150). Where each stands is system-view.ts's; here it is
// drawn. A line goes behind the worlds and into the white of a star, steps back near a world, and a moon's comes only once
// it stands clear of its planet; a name stands beside its world, never on another, nor on what lies over the globe.
import * as V from './system-view.ts';
import { OUTSIDE } from './settings.ts';
import type { OwnSystem } from './system-flight.ts';
import type { Shown } from './outward.ts';

/** The camera in the space as a picture has it (GlobeView.inSystem). */
export interface InSystem { sys: OwnSystem; course: V.Course; cam: V.Cam; time: number; at: number; focus: { from: number; to: number; share: number }; eyeS: number; stops: number; /** (D1185) What the maps further out leave of what is written over it (none: it is linked no further). */ shown?: Shown }
export interface Over {
  names: boolean; lines: boolean;
  /** How many of the picture's dots one of the page's is; the names' face. */
  u: number; font: string;
  /** What already lies over the picture (left, top, right, bottom): no name stands there. */
  keepOut?: ReadonlyArray<readonly [number, number, number, number]>;
  /** Where the names stood in the picture before (each keeps its place). */
  was?: readonly V.NameAt[];
}
/** A name written: whose (OUTSIDE: the whole system's), and its box (left, top, right, bottom). */
export interface Written { id: number; text: string; box: [number, number, number, number]; x: number; y: number }

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The names' sizes (the page's dots): a star's and a planet's, a moon's. */
const SIZE = { world: 14, moon: 12.5 };
/**
 * A world too small to be seen as a ball is marked by a ring on its orbit's line (this radius, the page's dots; a moon's), which goes
 * as the ball grows out of it; a name goes as its world grows from the first to the second of these (its radius against the
 * picture's height).
 */
const RING = { world: 6.5, moon: 5 }, NAMED: [number, number] = [0.19, 0.25];

let sheet: OffscreenCanvas | null = null;
/** The orbits' lines at one moment, kept while the clock stands. */
let kept: { sys: OwnSystem; time: number; lines: ReturnType<OwnSystem['lines']> } | null = null;

/** The lines and the names over a picture of the system, W by H dots. What was written, and where the names stand. */
export function overSystem(ctx: CanvasRenderingContext2D, on: InSystem, W: number, H: number, o: Over): { names: Written[]; at: V.NameAt[] } {
  const { cam, time } = on, left = on.shown?.lines ?? 1;
  // (D1185: far out the lines and the names have gone; what stays is where the system is.)
  const home = on.shown ? homeMark(ctx, on, W, H, o, on.shown.mark) : [];
  if (left < 0.01) return { names: home, at: [] };
  const discs = on.course.discs(time), dots = new Map(discs.map((d) => [d.id, V.dotsOf(cam.eye, d, cam.fov, W)]));
  // How far from its middle a star is white, by the light there.
  const white = V.glareWhite((V.lightIn(on.course.space, cam.eye, time) / on.eyeS) * 2 ** on.stops, W);
  if (o.lines) lines(ctx, on, discs, dots, white, W, H, o.u, left);
  return o.names ? names(ctx, on, discs, dots, white, W, H, o, left) : { names: [], at: [] };
}

/** (D1185) Where the solar system is, seen from far out where no star map marks its star: a ring in the colour of a chosen star's there, and its name. */
function homeMark(ctx: CanvasRenderingContext2D, on: InSystem, W: number, H: number, o: Over, share: number): Written[] {
  const p = share > 0.01 && (o.names || o.lines) ? V.onPicture(on.cam, W, H, [0, 0, 0]) : null, u = o.u, r = 9 * u, out: Written[] = [];
  if (!p || p[0] < -r || p[1] < -r || p[0] > W + r || p[1] > H + r) return out;
  ctx.save();
  ctx.globalAlpha = share;
  ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 2 * Math.PI);
  // (With an edge of its own: a galaxy's arm is as bright as it.)
  ctx.strokeStyle = 'rgba(4, 7, 12, 0.7)'; ctx.lineWidth = 4 * u; ctx.stroke();
  ctx.strokeStyle = '#ffe9a6'; ctx.lineWidth = Math.max(1, 1.6 * u); ctx.stroke();
  // (Its name once its worlds' names are gone: its star's stands in the same place.)
  ctx.globalAlpha = share * Math.max(0, 1 - 2.5 * (on.shown?.lines ?? 0));
  if (o.names && on.sys.name && ctx.globalAlpha > 0.01) {
    ctx.font = `600 ${(SIZE.world * u).toFixed(1)}px ${o.font}`;
    ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.2 * u;
    ctx.strokeStyle = 'rgba(4, 7, 12, 0.78)'; ctx.fillStyle = '#dbe2ea';
    // (On its other side where it would run out of the picture.)
    const w = ctx.measureText(on.sys.name).width, x = p[0] + r + 7 * u + w > W ? p[0] - r - 7 * u - w : p[0] + r + 7 * u;
    ctx.strokeText(on.sys.name, x, p[1]); ctx.fillText(on.sys.name, x, p[1]);
    out.push({ id: OUTSIDE, text: on.sys.name, box: [x - 2 * u, p[1] - 10 * u, x + w + 2 * u, p[1] + 10 * u], x, y: p[1] });
  }
  ctx.restore();
  return out;
}

function lines(over: CanvasRenderingContext2D, on: InSystem, discs: readonly V.Disc[], dots: ReadonlyMap<number, number>, white: number, W: number, H: number, u: number, share: number): void {
  const { cam, time, sys } = on, by = new Map(discs.map((d) => [d.id, d]));
  if (kept?.sys !== sys || kept.time !== time) kept = { sys, time, lines: sys.lines(time) };
  // (At a world the lines step back.)
  const big = Math.max(0, ...discs.filter((d) => !d.star).map((d) => Math.min(1e6, dots.get(d.id)!)));
  // (On a sheet of their own, so that they can fade into the white of a star.)
  if (sheet?.width !== W || sheet.height !== H) sheet = new OffscreenCanvas(W, H);
  const ctx = sheet.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  ctx.lineWidth = Math.max(0.7, 1.25 * u); ctx.lineJoin = 'round';
  let any = false;
  const rings: Array<{ x: number; y: number; r: number; color: string; a: number }> = [];
  for (const l of kept.lines) {
    const me = by.get(l.id), about = l.around ? by.get(l.around) : undefined, near = me ? dots.get(l.id)! : 0, moon = !!about && !about.star;
    const wide = about && !about.star && l.points.length ? V.dotsOf(cam.eye, { at: about.at, R: Math.hypot(l.points[0][0] - about.at[0], l.points[0][1] - about.at[1], l.points[0][2] - about.at[2]) }, cam.fov, W) : Infinity;
    // (The line of a world near by goes as that grows large.)
    const a = 0.45 * (1 - smooth(45 * u, 130 * u, near)) * smooth(10 * u, 18 * u, wide) * (1 - 0.55 * smooth(65 * u, 220 * u, big));
    if (a < 0.01) continue;
    ctx.strokeStyle = l.color; ctx.globalAlpha = a;
    // (Not over the world itself, nor over the point of light it is from afar: there it ends at a ring.)
    const mine = me && !me.star ? V.discOn(cam, W, H, me) : null, ring = (moon ? RING.moon : RING.world) * u;
    if (mine) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.ellipse(mine.x, mine.y, Math.max(mine.out + 1, ring), Math.max(mine.across + 1, ring), mine.turn, 0, 2 * Math.PI); ctx.clip('evenodd');
      const faint = 1 - smooth(0.35 * ring, 0.8 * ring, near);
      if (faint > 0.01 && !V.hidden(cam.eye, me!.at, discs, me)) rings.push({ x: mine.x, y: mine.y, r: ring, color: l.color, a: Math.min(1, 1.6 * a) * faint });
    }
    for (const part of V.lineShown(cam, W, H, l.points, discs)) { ctx.beginPath(); part.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); any = true; }
    if (mine) ctx.restore();
  }
  for (const r of rings) { ctx.globalAlpha = r.a; ctx.strokeStyle = r.color; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 2 * Math.PI); ctx.stroke(); any = true; }
  if (!any) return;
  for (const d of discs) {
    const p = d.star && !V.hidden(cam.eye, d.at, discs, d) ? V.discOn(cam, W, H, d) : null;
    if (!p) continue;
    const r0 = Math.max(p.out, 0.8 * white), r1 = Math.max(p.out * 1.02, 2.4 * white);
    if (p.x < -r1 || p.y < -r1 || p.x > W + r1 || p.y > H + r1) continue;
    const fade = ctx.createRadialGradient(p.x, p.y, r0, p.x, p.y, r1);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) fade.addColorStop(t, `rgba(0,0,0,${1 - smooth(0, 1, t)})`);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = fade; ctx.beginPath(); ctx.arc(p.x, p.y, r1, 0, 2 * Math.PI); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  if (share < 1) { over.save(); over.globalAlpha = share; }
  over.drawImage(sheet, 0, 0);
  if (share < 1) over.restore();
}

function names(ctx: CanvasRenderingContext2D, on: InSystem, discs: readonly V.Disc[], dots: ReadonlyMap<number, number>, white: number, W: number, H: number, o: Over, share: number): { names: Written[]; at: V.NameAt[] } {
  const { cam, course: { space } } = on, u = o.u, by = new Map(discs.map((d) => [d.id, d])), at = new Map<number, [number, number, number]>(), all: V.Named[] = [], said = new Map<number, string>();
  const list = [...space.stars.map((s) => ({ id: s.id, name: s.name, kind: 'star', around: 0 })), ...space.bodies.map((b) => ({ id: b.id, name: b.name, kind: b.around > 0 && !space.stars.some((s) => s.id === b.around) ? 'moon' : 'planet', around: b.around })).sort((a, b) => Number(a.kind === 'moon') - Number(b.kind === 'moon'))];
  const font = (moon: boolean) => `${moon ? 400 : 600} ${((moon ? SIZE.moon : SIZE.world) * u).toFixed(1)}px ${o.font}`;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  for (const b of list) {
    const d = by.get(b.id), p = d && b.name ? V.onPicture(cam, W, H, d.at) : null;
    if (!d || !p || V.hidden(cam.eye, d.at, discs, d)) continue;
    const r = dots.get(b.id)!, home = at.get(b.around);
    at.set(b.id, [p[0], p[1], r]);
    // (None for a world as large as one that has been flown to, nor for a moon that does not yet stand clear of its planet.)
    if (r > NAMED[1] * H || (b.kind === 'moon' && home && Math.hypot(home[0] - p[0], home[1] - p[1]) < home[2] + 16 * u)) continue;
    const q = V.discOn(cam, W, H, d), cos = Math.cos(q?.turn ?? 0), sin = Math.sin(q?.turn ?? 0), least = b.kind === 'star' ? white : o.lines ? (b.kind === 'moon' ? RING.moon : RING.world) * u : 0;
    const rx = q ? Math.hypot(q.out * cos, q.across * sin) : r, ry = q ? Math.hypot(q.out * sin, q.across * cos) : r;
    ctx.font = font(b.kind === 'moon');
    said.set(b.id, b.name);
    all.push({ id: b.id, x: q?.x ?? p[0], y: q?.y ?? p[1], rx: Math.max(rx, least), ry: Math.max(ry, least), w: ctx.measureText(b.name).width, h: (b.kind === 'moon' ? SIZE.moon : SIZE.world) * 1.15 * u, rank: b.kind === 'star' ? 0 : b.kind === 'planet' ? 1 : 2 });
  }
  const put = V.namesShown(all, W, H, o.was, o.keepOut), out: Written[] = [];
  ctx.strokeStyle = 'rgba(4, 7, 12, 0.78)'; ctx.fillStyle = '#dbe2ea';
  for (const n of put) {
    const k = all.find((x) => x.id === n.id)!, text = said.get(n.id)!;
    ctx.font = font(k.rank === 2); ctx.lineWidth = 3.2 * u; ctx.globalAlpha = share * (1 - smooth(NAMED[0], NAMED[1], dots.get(n.id)! / H));
    ctx.strokeText(text, n.x, n.y + k.h / 2); ctx.fillText(text, n.x, n.y + k.h / 2);
    out.push({ id: n.id, text, box: [n.x - 2 * u, n.y - 2 * u, n.x + k.w + 2 * u, n.y + k.h + 2 * u], x: n.x, y: n.y + k.h / 2 });
  }
  ctx.restore();
  return { names: out, at: put };
}
