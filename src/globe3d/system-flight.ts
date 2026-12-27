// (D1169) The camera in a solar system of the user's own (system-view.ts), for the view that shows it (view.ts): which body it is
// at, the flight under way, the light its eye is set for, and which worlds are drawn in full from where it is. Numbers only.
//
// The camera is kept as the globe keeps it everywhere: a view on the turning axes of the body it is at (camera.ts, in the Earth's
// units), a star's and a body's without a map on the system's. So the hand moves it round any of them as round a planet, and what
// goes by the view (stills, films, saved views) needs to know that body besides. Outside, it is about the system's middle.
// (D1185) Further out still, where the system is linked to a star map and that to a galaxy: about the middle of one of these
// (outward.ts), and home again from there.
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import { altitude, orthonormal, rotate, zoom, type View } from './camera.ts';
import * as V from './system-view.ts';
import * as O from './outward.ts';
import type { Mat3 } from './renderer.ts';
import { OUTSIDE } from './settings.ts';

/** A solar system as the app tells it (src/ui/globe-system.ts): the space with its worlds' globes, the lines of its orbits at a moment, and what it is all made of (`key`: the same while nothing of it has changed). */
export interface OwnSystem {
  key: string; space: V.Space; seat(id: number): V.Seat | null;
  lines(time: number): ReadonlyArray<{ id: number; around: number; color: string; points: readonly Vec3[] }>;
  /** What the keys of the pictures of a body's own map begin with (null: the globe can wear none of it). */
  mark(id: number): string | null;
  /** (D1185) The maps further out that it is linked to, the nearest first (none: the camera goes no further out than the system); and what stands where it is, seen from there. */
  beyond?: readonly O.Level[]; name?: string;
}

export { OUTSIDE };
const { len, sub } = A, RAD = Math.PI / 180, SAME: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => Math.exp(Math.log(a) * (1 - t) + Math.log(b) * t);
/** So many radii off a world the eye begins to live in the light of open space, and wholly does (where the world is a ball a few dots wide). */
const LEAVES = [100, 3000];
/** From so many radii off (and FAR_KM) the camera keeps its place among the stars as the clock runs, and the world turns under it. */
const AMONG = 60;
/** Past the picture's edge, over which share of its width a star's glare goes out: at rest, as on every globe; on a flight (glareWide). */
const WIDE = [0.1, 0.6];

export class SystemCamera {
  readonly sys: OwnSystem;
  readonly course: V.Course;
  /** The body the camera is at (on a flight: the one it comes to), or OUTSIDE. */
  at: number;
  /** The flight under way, how long it has flown (seconds), the light the eye is set for at both its ends, and the glare's reach at its start. */
  flight: { f: V.Flight; t: number; S: [number, number]; wide: number } | null = null;
  /** The light the eye is set for while it is still coming to what the place asks (a flight given up on the way); null: it has come. */
  eyeS: number | null = null;
  private wide = WIDE[0];
  private middle: V.Stand;
  private far: number;
  /** (D1185) The maps further out, where each comes and goes, and how each stands (on the galaxy's axes, so that the hand turns it as its own map); where the camera came from when it set out for one; and whether what it looks at is still coming home with it. */
  readonly beyond: readonly O.Level[];
  private ranges: O.Range[];
  private wider: Map<number, V.Stand>;
  left: number;
  private homing = false;

  constructor(sys: OwnSystem, at: number) {
    this.sys = sys;
    this.course = V.courseOf(sys.space, sys.seat);
    // (About the middle the hand turns the system like a globe, and may come as near as its star is wide.)
    const star = this.course.discs(0).find((d) => d.star && len(d.at) < d.R);
    this.far = len(V.outsideCam(sys.lines(0).map((l) => l.points), 16 / 9).eye);
    this.middle = { id: OUTSIDE, at: [0, 0, 0], R: star?.R ?? this.far / 2000, globe: SAME, own: SAME };
    this.beyond = sys.beyond ?? [];
    this.ranges = O.rangesOf(this.beyond, this.far);
    this.wider = new Map(this.beyond.map((l) => [l.id, { id: l.id, at: l.at, R: l.R / 2000, globe: SAME, own: O.GALACTIC_TURN as Mat3 }]));
    this.at = this.left = this.has(at) ? at : OUTSIDE;
  }

  has(id: number): boolean { return id === OUTSIDE || this.wider.has(id) || (this.isStar(id) || this.sys.space.bodies.some((b) => b.id === id)) && !!this.course.stand(id, 0); }
  isStar(id: number): boolean { return this.sys.space.stars.some((s) => s.id === id); }
  /** (D1185) What a view is told from: what the camera is at; on the way to a map further out still the system's middle: from the map's own, light-years off, a world's place would be lost in the rounding. */
  get base(): number { return this.flight && this.at < OUTSIDE ? OUTSIDE : this.at; }
  /** How what the camera is at stands in the space. */
  stand(time: number, id = this.base): V.Stand { return (id === OUTSIDE ? null : id < OUTSIDE ? this.wider.get(id) : this.course.stand(id, time)) ?? this.middle; }
  /** The camera in the space, of a view of what it is at; and back. */
  cam(view: View, time: number): V.Cam { return V.camOf(this.stand(time), view); }
  view(cam: V.Cam, time: number): View { return orthonormal(V.viewOf(this.stand(time), cam)); }
  /** (D1243) Whether the whole of the system is wider or narrower than it was in `was`: a world came or went at its edge. */
  reachesOther(was: SystemCamera): boolean { return Math.abs(this.far / was.far - 1) > 0.01; }
  /**
   * (D1243) What becomes of the view of the whole system where the system changes. 'again': all of it was in the picture, and nobody has moved the camera since
   * (`shown`; `coming`: it still glides there), and now it is wider or narrower; 'still': the same view, and still that of all of it (D1254: a first star is no
   * wider than nothing, the planet after it is); null: the hand's own view, left as it is.
   */
  wholeAfter(was: SystemCamera, shown: boolean, coming: boolean): 'again' | 'still' | null { return coming || (shown && this.reachesOther(was)) ? 'again' : shown ? 'still' : null; }
  /** (D1242) The view a camera of the same system as it was before has of the body both are at, from the same place in space: that body turns, or is as large, otherwise now. */
  again(was: SystemCamera, view: View, time: number): View {
    const cam = was.cam(view, time), before = was.stand(time), now = this.stand(time);
    return this.view({ ...cam, eye: A.add(now.at, A.scale(sub(cam.eye, before.at), now.R / before.R)) }, time);
  }
  /** The camera from which the whole system is seen, as wide as the picture is (`aspect`: width over height). */
  outside(time: number, aspect: number): V.Cam { return V.outsideCam(this.sys.lines(time).map((l) => l.points), aspect); }
  /** (D1185) ...and all of a map further out. */
  private whole(id: number, time: number, aspect: number): V.Cam {
    const l = this.beyond.find((x) => x.id === id);
    if (!l) return this.outside(time, aspect);
    const c = V.outsideCam(O.outline(l), aspect, V.FLIGHT_FOV, ...O.OPENS[l.kind], 0.92);
    return { eye: A.add(l.at, O.fromGalactic(c.eye)), fwd: O.fromGalactic(c.fwd), up: O.fromGalactic(c.up), fov: c.fov };
  }
  /** The light where a body is (the Earth's sunlight 1). */
  lit(id: number, time: number): number { return V.lightIn(this.course.space, this.stand(time, id).at, time); }
  /** The way from a body to the star that gives it the most light (km, the system's axes; from a star, some way). */
  sunFrom(id: number, time: number): Vec3 {
    const st = this.stand(time, id), at = this.course.space.places(time);
    const to = this.course.space.stars.filter((s) => s.id !== id && at.has(s.id)).map((s) => ({ v: sub(at.get(s.id)!, st.at), l: s.lightSun })).filter((x) => len(x.v) > 0).sort((a, b) => b.l / len(b.v) ** 2 - a.l / len(a.v) ** 2)[0];
    return to?.v ?? [A.AU_KM, 0, 0];
  }
  /** How far out the camera may go from what it is at (km): twice as far as where the whole system is seen; (D1185) or until all of the last map it is linked to is. */
  get reach(): number { return Math.max(2.2 * this.far, O.outermost(this.beyond, this.ranges) + len(this.wider.get(this.at)?.at ?? [0, 0, 0])); }
  /** (D1185) The same as a height in the globe's own measure. `alone`: no further than the system. */
  top(time: number, alone = false): number { return (alone ? 2.2 * this.far : this.reach) / (this.stand(time).R / A.R_EARTH); }
  /** (D1185) What shows of the maps further out where a camera is, of the sky, and of the system itself; which of them is before it (-1: the system itself). */
  shown(eye: Vec3): O.Shown { return O.shownAt(len(eye), this.beyond, this.ranges, this.far); }
  levelAt(eye: Vec3): number { return O.levelAt(len(eye), this.ranges); }
  /** (D1185) Whether the camera is far out among the maps: from there the way is a flight, also to what it is told from. */
  away(view: View, time: number): boolean {
    if (!this.beyond.length || this.flight) return false;
    const eye = this.cam(view, time).eye, l = this.beyond.find((x) => x.id === this.at);
    return l ? len(sub(eye, l.at)) > 8 * l.R : len(eye) > 3 * this.far;
  }

  /** Which body it leaves, which it comes to, and how far it has come (0 to 1; at rest: at the one). */
  focus(): { from: number; to: number; share: number } {
    const on = this.flight;
    return on ? { from: on.f.from || OUTSIDE, to: on.f.to || OUTSIDE, share: Math.min(1, on.t / on.f.seconds) } : { from: this.at, to: this.at, share: 1 };
  }

  /** The view over a body where a flight to it ends, or of the whole system (from where the camera is). */
  arrival(id: number, view: View, time: number, aspect: number): View {
    if (id <= OUTSIDE) return orthonormal(V.viewOf(this.stand(time, id), this.whole(id, time, aspect)));
    const eye = V.comesFrom(this.course, this.at <= OUTSIDE ? 0 : this.at, id, this.cam(view, time).eye, time), g = V.goalAt(this.course, id, eye, time, aspect), st = this.stand(time, id);
    if (!g) return view;
    const l = len(g.off);
    return orthonormal(V.viewOf(st, { eye: A.add(st.at, g.off), fwd: A.scale(g.off, -1 / l), up: g.up, fov: g.fov }));
  }

  /** Sets out for a body, or for outside, from a view of what the camera is at; on a flight already, that one turned. False: it is not there. */
  fly(to: number, view: View, time: number, aspect: number): boolean {
    if (!this.has(to)) return false;
    const on = this.flight, map = this.beyond.find((l) => l.id === to), goal = (eye: Vec3, from = 0) => (to <= OUTSIDE ? V.outsideGoal(this.whole(to, time, aspect), map?.at) : V.goalAt(this.course, to, V.comesFrom(this.course, from, to, eye, time), time, aspect));
    // (D1185: from far out among the maps no body is left, wherever the hand came from: what is seen is not that.)
    const cam = this.cam(view, time), away = this.beyond.length > 0 && len(cam.eye) > 3 * this.far, from = this.at <= OUTSIDE || away ? 0 : this.at, g = on ? null : goal(cam.eye, from), S0 = this.lightNow(view, time);
    const deep = map || away ? { sights: (eye: Vec3) => O.sightsAt(len(eye), this.beyond, this.ranges, this.far) } : undefined;
    const f = on ? V.turnFlight(on.f, Math.min(1, on.t / on.f.seconds), this.course, goal, time, deep ?? on.f.deep) : g && V.planFlight(this.course, cam, from, g, time, null, deep);
    if (!f) return false;
    if (this.at >= OUTSIDE) this.left = this.at;
    this.homing = false;
    this.at = to;
    this.flight = { f, t: 0, S: [S0, this.light(this.view(V.flightAt(f, this.course, 1, time), time), time)], wide: this.wide };
    this.eyeS = null;
    return true;
  }
  /** The flight `dt` seconds on, at a moment of the clock: the view then. At its end the camera is at rest there. */
  step(dt: number, time: number): View {
    const on = this.flight!;
    on.t += dt;
    const share = Math.min(1, on.t / on.f.seconds), cam = V.flightAt(on.f, this.course, share, time);
    this.wide = mix(mix(on.wide, WIDE[1], smooth(0, 0.15, share)), WIDE[0], smooth(0.85, 1, share));
    if (share >= 1) { this.flight = null; this.wide = WIDE[0]; }
    return this.view(cam, time);
  }
  /** (D1185) A film of the way out: the flight at a share of its way, wherever it was; and the camera back where it stood before that. */
  at1(share: number, time: number): View { const on = this.flight!; on.t = Math.min(1, share) * on.f.seconds; this.wide = mix(mix(on.wide, WIDE[1], smooth(0, 0.15, share)), WIDE[0], smooth(0.85, 1, share)); return this.view(V.flightAt(on.f, this.course, Math.min(1, share), time), time); }
  stands(at: number, left: number): void { this.flight = null; this.eyeS = null; this.wide = WIDE[0]; this.at = at; this.left = left; this.homing = false; }
  /** The flight given up where it is (the hand on the camera): at what looks the larger of its two ends from there. The view of that. */
  stop(view: View, time: number): View {
    const on = this.flight;
    if (!on) return view;
    const cam = this.cam(view, time), near = [on.f.from, on.f.to].filter(Boolean).map((id) => this.stand(time, id)).sort((a, b) => len(sub(cam.eye, a.at)) / a.R - len(sub(cam.eye, b.at)) / b.R)[0];
    const S = this.lightNow(view, time);
    this.flight = null;
    // (D1185: far out among the maps: home is where it came from.)
    this.at = on.f.deep && len(cam.eye) > 3 * this.far && this.has(this.left) ? this.left : near?.id ?? OUTSIDE;
    this.homing = !!on.f.deep;
    this.eyeS = S;
    return this.view(cam, time);
  }

  /** The light the eye is set for at a view of what the camera is at: the world's own; from far off, and outside, by where the camera is. */
  light(view: View, time: number): number {
    const cam = this.cam(view, time), sp = this.course.space, out = Math.max(1e-9, V.eyeLight(sp, this.edge(cam.eye), time, true));
    if (this.at <= OUTSIDE || this.isStar(this.at)) return out;
    return mix(Math.max(1e-9, V.eyeLight(sp, this.stand(time).at, time, false)), out, 1 - this.by(view, time));
  }
  /** (D1185) The eye, no further out than the system reaches: beyond, it stays set for the light there, or the sky would grow bright for ever as the star's light fell. */
  private edge(eye: Vec3): Vec3 { const d = len(eye), most = 2.2 * this.far; return this.beyond.length && d > most ? A.scale(eye, most / d) : eye; }
  /**
   * How far the camera is by a world (1: over it; 0: in open space, outside, at a star). Only by a world may the eye open in the
   * dark, for its night: in open space its star is the light, however little else is in the picture.
   */
  by(view: View, time: number, id = this.at): number {
    if (id <= OUTSIDE || this.isStar(id)) return 0;
    const st = this.stand(time, id);
    return 1 - smooth(Math.log(LEAVES[0]), Math.log(LEAVES[1]), Math.log(Math.max(1, len(sub(this.cam(view, time).eye, st.at)) / st.R)));
  }
  /**
   * With enlarged sizes every world has the same light: so has the camera by any of them (1), and in open space so much less as
   * the eye is set for there at true sizes. The stars' glare goes by it, whichever world is drawn in full. (True sizes: null.)
   */
  starlight(view: View, time: number): number | null {
    if (!this.sys.space.even) return null;
    // (D1174: on a flight from the one end's share to the other's: a large world counts from outside too, and dropped at the arrival it made the glare shrink at once.)
    const { from, to } = this.focus(), on = this.flight, near = this.by(view, time, to);
    // (D1185: past the system's edge it falls, as a star's light does.)
    const eye = this.cam(view, time).eye, fall = this.beyond.length ? (len(this.edge(eye)) / Math.max(1, len(eye))) ** 2 : 1;
    return fall * mix(1 / V.OUTSIDE_EYE, 1, on ? near + (this.by(view, time, from) - near) * (1 - V.ease(on.t / on.f.seconds)) : near);
  }
  /**
   * (D1174) Past the picture's edge, over which share of its width a star's glare goes out. A star is past it in a few pictures
   * on a flight: its glow, a third of the picture wide, then went out like a lamp. So there it leaves with the star.
   */
  glareWide(): number { return this.wide; }
  /** ...and as it is set now: on a flight evenly from the one end's to the other's (on the logarithm). */
  lightNow(view: View, time: number): number {
    const on = this.flight;
    return on ? mix(on.S[0], on.S[1], V.ease(on.t / on.f.seconds)) : this.eyeS ?? this.light(view, time);
  }
  /** The eye a little further to what the place asks (and the glare to its reach at rest), after a flight given up. True while they are on their way. */
  eases(view: View, time: number, dt: number): boolean {
    if (this.flight) return false;
    const by = 1 - Math.exp(-dt / 0.3), wide = this.wide > WIDE[0];
    if (wide) this.wide = this.wide - WIDE[0] < 0.01 ? WIDE[0] : mix(this.wide, WIDE[0], by);
    if (this.eyeS === null) return wide;
    const to = this.light(view, time), next = mix(this.eyeS, to, by);
    this.eyeS = Math.abs(Math.log(next / to)) < 0.01 ? null : next;
    return true;
  }
  /** How far the eye has closed for the face of the star it is at (0 to 1): as large as that stands in the picture. */
  closes(view: View, time: number, aspect: number): number {
    if (this.flight) return V.closedFor(this.focus(), (id) => this.isStar(id));
    if (!this.isStar(this.at)) return 0;
    const st = this.stand(time), d = len(sub(this.cam(view, time).eye, st.at));
    return smooth(0.08, 0.3, ((st.R / Math.max(d, st.R)) * aspect) / Math.tan((view.fov * RAD) / 2));
  }

  /** Which worlds are drawn in full from a camera of the space, `ready` saying whose pictures are there (`laid`: with their own ground): one (null: none), and which by themselves, small. */
  stage(cam: V.Cam, time: number, W: number, H: number, ready: (id: number) => boolean, laid = ready): V.Stage {
    const dots = new Map<number, number>();
    for (const d of this.course.discs(time)) if (!d.star && V.inView(cam, W / H, d)) dots.set(d.id, V.dotsOf(cam.eye, d, cam.fov, W));
    return V.stageOf(dots, ready, this.focus(), undefined, laid);
  }

  /**
   * (D1185) The wheel, `steps` closer (under 0: further off), in a system with maps further out. In the emptiness between them a
   * step goes further. Closer from one of the maps goes home, to where the camera had come from; what it looks at comes
   * home with it, as the distance falls.
   */
  zoomed(view: View, steps: number, time: number): View {
    if (this.at < OUTSIDE && steps > 0) {
      const cam = this.cam(view, time);
      this.at = this.has(this.left) ? this.left : OUTSIDE;
      this.homing = true;
      view = this.view(cam, time);
    }
    const eye = this.cam(view, time).eye, far = len(eye) > 3 * this.far ? 2.2 - 1.2 * Math.min(1, O.sightsAt(len(eye), this.beyond, this.ranges, this.far)) : 1;
    const next = zoom(view, steps * far, this.top(time)), by = (altitude(next) + A.R_EARTH) / (altitude(view) + A.R_EARTH);
    if (!this.homing || steps <= 0) return next;
    const to = A.scale(next.pos, -1 / len(next.pos)), off = Math.atan2(len(A.cross(next.fwd, to)), A.dot(next.fwd, to));
    if (off < 1e-4) { this.homing = false; return next; }
    const axis = A.scale(A.cross(next.fwd, to), 1 / Math.max(1e-12, len(A.cross(next.fwd, to)))), turn = off * (1 - Math.pow(by, 0.7));
    return orthonormal({ ...next, fwd: rotate(next.fwd, axis, turn), up: rotate(next.up, axis, turn) });
  }
  /** (D1185) The hand looks elsewhere: what the camera looks at comes home no more. */
  looks(): void { this.homing = false; }

  /** The view as the clock moves: near a world it turns with that; from far off it stays where it is among the stars (paths.ts amongStars). Never inside a body that has moved into its way. */
  carried(view: View, t0: number, t1: number): View {
    const a = this.stand(t0), b = this.stand(t1), cam = V.camOf(a, view), off = sub(cam.eye, a.at);
    const next = t0 !== t1 && len(off) > AMONG * a.R ? this.view({ ...cam, eye: A.add(b.at, off) }, t1) : view;
    return this.clear(next, t1);
  }
  /** A view with the camera moved out of any body it would lie in. */
  clear(view: View, time: number): View {
    const cam = this.cam(view, time), eye = V.outOf(cam.eye, this.course, time);
    return eye === cam.eye ? view : this.view({ ...cam, eye }, time);
  }
}
