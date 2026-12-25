// (D1137) The worlds in a globe's sky, for its user: where each stands in the picture and which one is pressed, the view
// turned to one, and the views of an eclipse or a passage the finder has found (bodies.ts). Views are the camera's own
// (camera.ts: on the globe's turning axes, in the Earth's units); bodies stand on the world's axes, km from its middle.
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import { rotate, viewAt, type View } from './camera.ts';
import { project, type Camera } from './scene.ts';
import { BALL_FROM, FAINTEST, apart, lampOf, magnitudeOf, type Around, type Meeting } from './bodies.ts';

const { R_EARTH, add, cross, dot, len, normalize, scale, sub } = A, RAD = Math.PI / 180;
const asin = (x: number) => Math.asin(Math.min(1, Math.max(0, x)));

/** A star or a body in the sky: its middle in the picture (dots from the left and the top), half its width there, how far off it is (km), and its half width (radians). */
export interface InSky { id: number; name: string; kind: 'sun' | 'planet' | 'moon'; x: number; y: number; r: number; km: number; wide: number; R: number }

/** One of the worlds round the one shown, for lists: how wide it is and how far off (km), what it goes round. */
export interface Listed { id: number; name: string; kind: 'sun' | 'planet' | 'moon'; R: number; km: number; around: number }
/**
 * All of them in the order a person looks for them: the stars; what this world goes round where that is a planet, and its
 * and that one's moons from the nearest out; then the other planets from their star out, each with its moons after it.
 */
export function listed(a: Around, home: { id: number; around: number }): Listed[] {
  const place = new Map<number, Vec3>([...a.suns.map((s): [number, Vec3] => [s.id, s.at]), ...a.balls.map((b): [number, Vec3] => [b.id, b.at]), [home.id, [0, 0, 0]]]);
  const out: Listed[] = a.suns.map((s) => ({ id: s.id, name: s.name, kind: 'sun', R: s.R, km: len(s.at), around: 0 }));
  const far = (b: { at: Vec3; around: number }) => len(sub(b.at, place.get(b.around) ?? a.suns[0]?.at ?? [0, 0, 0]));
  const balls = [...a.balls].sort((p, q) => far(p) - far(q)), put = (b: (typeof balls)[number]) => { if (!out.some((o) => o.id === b.id)) out.push({ id: b.id, name: b.name, kind: b.kind, R: b.R, km: len(b.at), around: b.around }); };
  for (const b of balls) if (b.id === home.around) put(b);
  for (const b of balls) if (b.around === home.id || (b.kind === 'moon' && home.around > 0 && b.around === home.around)) put(b);
  for (const b of balls) if (b.kind === 'planet') { put(b); for (const m of balls) if (m.around === b.id) put(m); }
  for (const b of balls) put(b);
  return out;
}

/** What of the worlds round a globe of radius R is to be seen in the picture (none behind the camera, the globe or a nearer world, none too faint to be drawn), the nearest first. */
export function inSky(a: Around, cam: Camera, W: number, H: number, R: number): InSky[] {
  const down = scale(cam.eye, -1), high = len(cam.eye), disc = asin(R / high), level = Math.sqrt(Math.max(0, high * high - R * R));
  const all = [...a.suns.map((s) => ({ id: s.id, name: s.name, kind: 'sun' as const, at: s.at, R: s.R })), ...a.balls.map((b) => ({ id: b.id, name: b.name, kind: b.kind, at: b.at, R: b.R }))]
    .map((o) => { const to = sub(o.at, cam.eye), km = len(to); return { ...o, to, km, wide: asin(o.R / km) }; }).sort((p, q) => p.km - q.km);
  const t = Math.tan((cam.fov * RAD) / 2);
  return all.flatMap((o, i): InSky[] => {
    const at = project(cam, W, H, add(cam.eye, o.to));
    if (!at) return [];
    const r = (Math.tan(o.wide) / t) * (W / 2);
    if (at[0] < -r || at[0] > W + r || at[1] < -r || at[1] > H + r) return [];
    if (o.km > level && apart(o.to, down) < disc) return [];
    if (all.slice(0, i).some((n) => apart(n.to, o.to) < n.wide)) return [];
    const ball = 2 * r < BALL_FROM && o.kind !== 'sun' ? a.balls.find((b) => b.id === o.id) : null;
    if (ball && magnitudeOf(lampOf(ball, a.suns, cam.eye).E) > FAINTEST) return [];
    return [{ id: o.id, name: o.name, kind: o.kind, x: at[0], y: at[1], r, km: o.km, wide: o.wide, R: o.R }];
  });
}

/**
 * The world at a place of the picture (null: none): the nearest whose face is there, or a small one within `reach` dots.
 * `before`: how far off the globe's own ground is there (km; Infinity: the sky): what stands behind it is not pressed.
 */
export function pressedIn(seen: readonly InSky[], x: number, y: number, reach: number, before = Infinity): InSky | null {
  let best: InSky | null = null, near = Infinity;
  for (const s of seen) {
    if (s.km > before) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d <= s.r) return best ?? s;
    if (d <= reach && d < near) { best = s; near = d; }
  }
  return best;
}
/** How far off the globe of radius R is at a place of the picture (km; Infinity: the sky is there). */
export function groundAt(cam: Camera, W: number, H: number, x: number, y: number, R: number): number {
  const t = Math.tan((cam.fov * RAD) / 2), ray = normalize(add(cam.fwd, add(scale(cam.right, ((x - W / 2) / (W / 2)) * t), scale(cam.up, ((H / 2 - y) / (W / 2)) * t))));
  const b = dot(cam.eye, ray), c = dot(cam.eye, cam.eye) - R * R, h = b * b - c;
  return h < 0 || b > 0 ? Infinity : -b - Math.sqrt(h);
}

/**
 * The view turned to a body (`at`: from the globe's middle on its turning axes, in the Earth's units; `R` its radius in them):
 * the camera stays where it is. Where the globe itself is before it, the camera goes round the globe at its height until the
 * body stands clear of the rim. Near the ground the horizon stays level; far out the picture swings straight across.
 */
export function viewTo(v: View, at: Vec3, R: number): View {
  const wide = (p: Vec3) => asin(R / Math.max(R, len(sub(at, p)))), high = len(v.pos), disc = asin(R_EARTH / high);
  const clear = (p: Vec3) => apart(sub(at, p), scale(p, -1)) - disc - wide(p), room = Math.min(6 * RAD, 0.5 * (Math.PI - disc));
  let pos = v.pos;
  if (clear(pos) < 0 && len(sub(at, pos)) > Math.sqrt(Math.max(0, high * high - R_EARTH * R_EARTH))) {
    let axis = cross(pos, at);
    if (len(axis) < 1e-6 * high * len(at)) axis = cross(pos, Math.abs(pos[2]) < 0.9 * high ? [0, 0, 1] : [1, 0, 0]);
    axis = normalize(axis);
    // (The least turn that clears it, by halves.)
    let a = 0, b = apart(pos, at);
    for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (clear(rotate(v.pos, axis, m)) < room) a = m; else b = m; }
    pos = rotate(v.pos, axis, b);
  }
  const fwd = normalize(sub(at, pos)), out = normalize(pos), low = high < 2 * R_EARTH && len(cross(out, fwd)) > 0.12;
  let up: Vec3;
  if (low) up = out;
  else {
    // (The shortest turn from where the camera looks to the body carries the way up with it.)
    const n = cross(v.fwd, fwd), s = len(n);
    up = s > 1e-6 ? rotate(v.up, scale(n, 1 / s), Math.atan2(s, dot(v.fwd, fwd))) : v.up;
  }
  up = normalize(sub(up, scale(fwd, dot(up, fwd))));
  return { pos, fwd, up, fov: v.fov };
}

/** From where a meeting can be seen: from space and from the ground, or (a passage, or an eclipse by a body as wide as the world and more) from close over the ground alone. */
export function meetingFrom(m: Meeting, a: Around, R: number): Array<'space' | 'ground'> {
  if ('on' in m.pair) return ['space', 'ground'];
  const { front, back } = m.pair, f = a.balls.find((b) => b.id === front) ?? a.suns.find((s) => s.id === front);
  return a.suns.some((s) => s.id === back) && m.type !== 'transit' && f && f.R < 1.2 * R ? ['space', 'ground'] : ['ground'];
}

/**
 * The view of a meeting at its greatest moment. `own`: a place or way on the world's axes, on the globe's turning ones; `R`
 * the world's radius. A star hidden: from above where the shadow falls, or from the ground there. A body in the world's
 * shadow: from near it, or from the ground with it overhead. One that passes before another: from just over the air.
 */
export function meetingView(m: Meeting, a: Around, own: (v: Vec3) => Vec3, R: number, from: 'space' | 'ground'): View {
  const k = R_EARTH / R, find = (id: number) => { const o = a.suns.find((s) => s.id === id) ?? a.balls.find((b) => b.id === id); return { at: scale(own(o?.at ?? [1e6, 0, 0]), k), R: (o?.R ?? 1) * k }; };
  const up = normalize(own(m.place)), north: Vec3 = [0, 0, 1];
  const wideFrom = (p: Vec3, o: { at: Vec3; R: number }) => asin(o.R / Math.max(o.R, len(sub(o.at, p)))) / RAD;
  if ('on' in m.pair) {
    const b = find(m.pair.on), far = len(b.at);
    if (from === 'space') { const off = Math.min(23 * b.R, 0.9 * (far - R_EARTH)); return viewAt(scale(b.at, (far - off) / far), b.at, Math.min(80, 4 * asin(b.R / off) / RAD)); }
    const pos = scale(up, R_EARTH + 1);
    return viewAt(pos, b.at, Math.max(0.6, Math.min(90, 10 * wideFrom(pos, b))), cross(normalize(sub(b.at, pos)), north));
  }
  const f = find(m.pair.front), b = find(m.pair.back), star = a.suns.some((s) => 'back' in m.pair && s.id === m.pair.back);
  if (from === 'space') {
    // (As the real Earth's; nearer in where the body itself would stand before the camera.)
    const high = Math.min(12000, 0.55 * Math.max(500, len(f.at) - f.R - R_EARTH)), pos = scale(up, R_EARTH + high);
    return viewAt(pos, [0, 0, 0], 50, cross(scale(up, -1), Math.abs(up[2]) > 0.999 ? [0, 1, 0] : north));
  }
  const pos = scale(up, R_EARTH + (star && m.type !== 'transit' ? 1 : 420)), w = Math.max(wideFrom(pos, f), wideFrom(pos, b)), aim = w > 8 && star ? b.at : f.R > b.R * 0.3 || !star ? f.at : b.at;
  return viewAt(pos, aim, Math.max(0.6, Math.min(80, (w > 8 ? 3.2 : 11) * w)), cross(normalize(sub(aim, pos)), up));
}
