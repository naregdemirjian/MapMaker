// (space-38, D572) A planet or a moon dragged on the map of a solar system of the user's own: along its orbit, it is
// put where the pointer is on that orbit on the date viewed (its start changes); outwards or inwards, its mean distance
// changes and it keeps its place on the orbit. Which of the two a drag does is set by its first few pixels. Nothing
// here writes: the orbit found is shown while dragging and kept as one step when the button is let go.
import type { Instant } from '../core-time/index.ts';
import { AU_KM, type SolarScale } from '../space/solar.ts';
import { bodyDrawer, orbitWithPlace, orbitWithDistance, OWN_LIMITS, type OwnOrbit, type OwnSystem } from '../space/own-system.ts';

type P3 = [number, number, number];
/** A point of the map on the screen (null: behind the camera). */
export type Project = (p: P3) => readonly [number, number] | readonly [number, number, number] | null;
/** What a drag works from: the system as it was when the drag began, the body, the date viewed, the scale and the map's reach. */
export interface BodyDrag { sys: OwnSystem; id: number; t: Instant; scale: SolarScale; R: number }
export type DragWay = 'along' | 'out';

/** The body, where it and what it goes round are on the screen, and the line out from one to the other. */
function setup(d: BodyDrag, project: Project) {
  const b = d.sys.bodies.find((x) => x.id === d.id), draw = bodyDrawer(d.sys, d.id, d.t, d.scale, d.R);
  if (!b || !draw || !(b.orbit.au > 0)) return null;
  const c = project(draw.centre), q = project(draw.at(b.orbit));
  if (!c || !q) return null;
  const len = Math.hypot(q[0] - c[0], q[1] - c[1]);
  return { b, draw, c, q, len, u: len > 1e-6 ? [(q[0] - c[0]) / len, (q[1] - c[1]) / len] as const : [1, 0] as const };
}

/** Whether a drag from `from` to `to` (screen) goes along the orbit or out from what the body goes round. */
export function dragWay(d: BodyDrag, from: readonly [number, number], to: readonly [number, number], project: Project): DragWay {
  const g = setup(d, project);
  if (!g) return 'along';
  const mx = to[0] - from[0], my = to[1] - from[1];
  return Math.abs(mx * g.u[0] + my * g.u[1]) > Math.abs(mx * g.u[1] - my * g.u[0]) ? 'out' : 'along';
}

/** Dragged along its orbit: the orbit that puts it at the point of the orbit nearest the pointer, on the date viewed. */
export function draggedAlong(d: BodyDrag, pointer: readonly [number, number], project: Project): OwnOrbit | null {
  const g = setup(d, project);
  if (!g) return null;
  const at = (E: number) => { const o = orbitWithPlace(d.sys, g.b, d.t, E), p = project(g.draw.at(o)); return { o, dist: p ? Math.hypot(p[0] - pointer[0], p[1] - pointer[1]) : Infinity }; };
  let best = { o: g.b.orbit, dist: Infinity, E: 0 };
  for (let i = 0; i < 360; i++) { const E = (i / 360) * Math.PI * 2, r = at(E); if (r.dist < best.dist) best = { ...r, E }; }
  // (A finer look either side of the best degree.)
  const step = (Math.PI * 2) / 360;
  for (let i = -10; i <= 10; i++) { const E = best.E + (i / 10) * step, r = at(E); if (r.dist < best.dist) best = { ...r, E }; }
  if (!Number.isFinite(best.dist)) return null;
  return { ...best.o, start: Math.round(best.o.start * 10) / 10 % 360 };
}

/** A number to three figures (a distance dragged reads 1.52 au, not 1.5213). */
const three = (v: number) => Number(v.toPrecision(3));

/**
 * Dragged outwards or inwards: the mean distance whose place is as far out on the screen, along the line from what it
 * goes round through the body, as the pointer. (A moon on a compressed map is drawn a step out for each moon, not at its
 * distance: there the distance grows as the pointer's does.)
 */
export function draggedOut(d: BodyDrag, pointer: readonly [number, number], project: Project): OwnOrbit | null {
  const g = setup(d, project);
  if (!g || g.len < 1e-6) return null;
  const want = (pointer[0] - g.c[0]) * g.u[0] + (pointer[1] - g.c[1]) * g.u[1];
  const moon = g.b.kind === 'moon';
  const lo = moon ? OWN_LIMITS.moonKm[0] / AU_KM : 0.001, hi = moon ? OWN_LIMITS.moonKm[1] / AU_KM : OWN_LIMITS.au[1];
  let au: number;
  if (moon && d.scale !== 'true') au = g.b.orbit.au * Math.max(0.01, want / g.len);
  else {
    const out = (a: number) => { const p = project(g.draw.at(orbitWithDistance(d.sys, g.b, d.t, a))); return p ? (p[0] - g.c[0]) * g.u[0] + (p[1] - g.c[1]) * g.u[1] : NaN; };
    // (Halving on a log scale between the limits: farther out is always drawn farther out.)
    let a = Math.log(lo), z = Math.log(hi);
    if (!(want > out(lo))) au = lo;
    else if (!(want < out(hi))) au = hi;
    else {
      for (let i = 0; i < 50; i++) { const m = (a + z) / 2, v = out(Math.exp(m)); if (!Number.isFinite(v) || v > want) z = m; else a = m; }
      au = Math.exp((a + z) / 2);
    }
  }
  au = Math.min(hi, Math.max(lo, au));
  au = moon ? three(au * AU_KM) / AU_KM : three(au);
  return orbitWithDistance(d.sys, g.b, d.t, Math.min(hi, Math.max(lo, au)));
}
