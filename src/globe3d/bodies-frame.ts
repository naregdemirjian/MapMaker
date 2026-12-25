// What the drawing takes of the bodies round the world (step 5c, D1135; the numbers: bodies.ts, D1110; the trial: D1111):
// balls with their suns' light and what lights their dark side, the shadows that fall now, the neighbours' and the rings'
// light on the world's night, points of light, a hidden star's corona. All of it worked out here in doubles, from the
// camera or from the middle of the body it falls on, light as it is shown; then written in one block for the card.
//
// The further suns are not here: suns.ts has them (D1120). A world without neighbours or rings never comes here.
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import type { Camera } from './scene.ts';
import type { World } from './worlds.ts';
import { starLightFor } from './suns.ts';
import { BALL_TRUE, POINT_HELD, POINT_UNTIL, SELF, hiddenBy, keeps, lampOf, nightLamps, ringLight, shadowAt, worldBall, worthDrawing, type Around, type Ball, type Seen, type Sun } from './bodies.ts';

const { add, sub, scale, dot, cross, len, normalize } = A;
const RAD = Math.PI / 180;
const asin = (x: number) => Math.asin(Math.min(1, Math.max(-1, x)));
const angle = (u: Vec3, v: Vec3) => Math.atan2(len(cross(u, v)), dot(u, v));

/** The most drawn at once: balls, shadows, suns that light a ball, neighbours that light the night; the rings' light by rows and hours. */
export const BALLS = 8, SHADES = 8, BALL_SUNS = 3, LAMPS = 2, RING_ROWS = 16, RING_HOURS = 9;

/** A ball: from the camera, its colour times what it sends back, how high its thin lit rim reaches (of its radius), how much of it is there (its point of light gives way to it). */
export interface BallDrawn {
  c: Vec3; R: number; col: Vec3; rock: boolean; rim: number; there: number;
  /** Its suns, from its middle, and their light on it as shown. */
  suns: Array<{ p: Vec3; R: number; E: Vec3 }>;
  /** What lights its dark side most: the world, or another ball. */
  lamp: { to: Vec3; wide: number; E: Vec3 } | null;
}
export interface Bodies {
  balls: BallDrawn[];
  /**
   * The shadows that fall now: of which sun, on what (-1 the world, else a ball's place), star and thrower from the middle
   * of that. First the `onWorld` that touch the world's globe, then those on its rings alone (`onRings`: both), then the balls'.
   */
  shades: Array<{ sun: number; on: number; s: Vec3; Rs: number; b: Vec3; Rb: number; air: boolean }>;
  onWorld: number; onRings: number;
  /** The neighbours that light the world's night (the way to them), and whether one is so strong that the air shows its light. */
  lamps: Array<{ to: Vec3; wide: number; E: Vec3; air: boolean }>;
  /** The rings' light on the ground (red, green, blue), by its height over their plane (rows from the south) and its hour from the star's (0 to 12). */
  ring: Float32Array | null;
  points: Array<{ to: Vec3; light: Vec3 }>;
  /** The light of the corona round the first star, hidden whole by a small ball (0: none). */
  corona: Vec3;
}

/**
 * The look's way with light too faint for the picture (as D446's with the shadowed Moon): on a squeezed scale, as the
 * eye's own cells answer to light (K. Naka and W. Rushton, 1966: a power of it, which levels off): half of `most` at
 * `half` of the day's light. So a hundredth of the day (a giant's light on its moon) is written as a quarter, a
 * ten-thousandth (the full Earth's on the Moon) as a twentieth. The eye opened in the dark sees more of each. Under
 * true brightness: as it is.
 */
export const FAINT = { most: 0.5, half: 0.01, power: 0.6 };
/**
 * The rings' light is not one light but a picture of its own (Cassini's of Saturn's night: the half that faces the
 * rings' lit side eight times as bright as the other). So by the same law with the power 1, which raises all that is
 * faint by one factor and keeps its contrast, and what is strong, near the day's edge, only a little.
 */
export const RING_FAINT = { most: 0.2, half: 0.015, power: 1 };
/** The rings' picture (Saturn's) over all its width: how dense, and its mean colour where it is not given another. */
const RING_PICTURE = { dense: 0.61, tone: [0.14, 0.121, 0.115] as Vec3 };
/** How far the eye's opening in the dark counts for the dark side of a world in the sky, times: beside its own lit edge the eye opens no wider (else a crescent among the stars is a full moon). */
const FACE_OPEN = 4;
export const faintShown = (x: number, law = FAINT): number => { const p = Math.pow(Math.max(x, 0), law.power); return Math.max(x, (law.most * p) / (p + Math.pow(law.half, law.power))); };
/**
 * How much of that raising there is, by how much of the disc the camera sees lies in the day (0 to 1): all of it over the
 * night, before a full day a quarter (on the logarithm). Before Saturn's day the shadows of its rings are blue and its
 * night black, as in Cassini's pictures; over its night the rings' light is seen. So too a moon's dark side: beside a thin
 * crescent, not beside a half moon.
 */
export const BY_DAY = { from: 0.35, to: 0.75, least: 0.25 };
const raising = (day: number): number => { const x = Math.min(1, Math.max(0, (day - BY_DAY.from) / (BY_DAY.to - BY_DAY.from))); return 1 - (1 - BY_DAY.least) * x * x * (3 - 2 * x); };
const raised = (x: number, much: number, law = FAINT): number => (x > 0 ? x * Math.pow(faintShown(x, law) / x, much) : 0);

export interface BodiesAsk {
  around: Around;
  /** The suns that light the world as the drawing counts them (Frame.sun, then Frame.suns.lights), and the whole light of each there, as shown. */
  suns: ReadonlyArray<{ s: Sun; E: Vec3 }>;
  w: World; airy: boolean; cam: Camera; W: number; H: number;
  /** The camera's gain, its day's setting (the gain without the eye's opening), the light the world gets from all its suns as the frame counts it. */
  gain: number; day: number; S: number;
  /** What the camera makes of any light: its red, green and blue times this. */
  sees: Vec3;
  /** Faint light is written stronger (the look), or as it is; the most a small ball is written at. */
  look: boolean; white: number;
  pole: Vec3;
  /** The rings as they are drawn (scene.ts Look.ring): their picture in its own colours, or (`tint`) in the colour given. */
  ring: { inner: number; outer: number; opacity: number; color: Vec3; tint?: boolean } | null;
  /** The world's own colour from afar and how much light it sends straight back. */
  self?: { hue: Vec3; albedo: number };
  /** How the sky's stars are written: a body too small for a ball is written as one. */
  sky: { gain: number; law: { k: number; invAt: number; power: number; floor: number } | null };
}

/** The height over the rings' plane (its sine) of a row of the table: split at the plane, where the light changes sides. */
export const rowHeight = (j: number): number => {
  const half = RING_ROWS / 2, k = j < half ? half - 1 - j : j - half, z = 0.004 + 0.996 * (k / (half - 1)) ** 1.6;
  return j < half ? -z : z;
};

/** The rings' light by row and hour for a star that stands `rise` (a sine) over their plane: reckoned once for a season. */
const ringTables = new Map<string, Float32Array>();
function ringTable(ring: { inner: number; outer: number; opacity: number }, rise: number): Float32Array {
  const z0 = Math.round(rise * 500) / 500, key = `${ring.inner}|${ring.outer}|${ring.opacity}|${z0}`;
  let t = ringTables.get(key);
  if (!t) {
    if (ringTables.size > 12) ringTables.clear();
    t = new Float32Array(RING_ROWS * RING_HOURS);
    const l: Vec3 = [Math.sqrt(Math.max(0, 1 - z0 * z0)), 0, z0], pole: Vec3 = [0, 0, 1];
    for (let j = 0; j < RING_ROWS; j++) for (let i = 0; i < RING_HOURS; i++) {
      const z = rowHeight(j), th = (i / (RING_HOURS - 1)) * Math.PI, c = Math.sqrt(Math.max(0, 1 - z * z));
      t[j * RING_HOURS + i] = ringLight({ ...ring, albedo: 1, dense: () => RING_PICTURE.dense }, [c * Math.cos(th), c * Math.sin(th), z], l, pole);
    }
    ringTables.set(key, t);
  }
  return t;
}

export function bodiesFrame(q: BodiesAsk): Bodies {
  const { around, suns, w, cam, W, H, gain, S } = q, eye = cam.eye, stars = suns.map((x) => x.s);
  const total = stars.reduce((m, s) => m + s.S, 0) || 1;
  // How much of the raising of faint light there is for a body that stands at `at`, by the day the camera sees on it.
  const much = (at: Vec3): number => {
    const v = normalize(sub(eye, at)); let day = 0, whole = 0;
    for (const s of stars) { const p = sub(s.at, at), l = s.S * (len(s.at) / Math.max(len(p), s.R)) ** 2; whole += l; day += (l * (1 + dot(v, normalize(p)))) / 2; }
    return raising(whole > 0 ? day / whole : 0);
  };
  const here = much([0, 0, 0]);
  // A light e (of the suns' whole light at the world: 1) as shown.
  const open = Math.max(1e-9, gain / q.day), shown = (e: number, by = open, up = here) => S * q.day * (q.look ? raised(e * by, up) : e * open);
  const lit = (c: Vec3, e: number, by = open, up = here): Vec3 => { const k = shown(e, by, up); return [c[0] * q.sees[0] * k, c[1] * q.sees[1] * k, c[2] * q.sees[2] * k]; };
  // (The air of a body lets no straight light through its lowest kilometres.)
  const self = { at: [0, 0, 0] as Vec3, R: w.R * (q.airy ? 1.0015 : 1) };

  // ---- balls worth drawing, the widest first; the rest as points
  const t = Math.tan((cam.fov * RAD) / 2), corner = Math.atan(t * Math.hypot(1, H / W)), down = scale(eye, -1), far = len(eye), disc = asin(w.R / far);
  const seen = worthDrawing(around, eye, cam.fov, W, (to, r) => {
    const km = len(to), wide = asin(r / km);
    // (In the picture, and not wholly behind the world.)
    return angle(to, cam.fwd) < corner + wide + 0.01 && !(km > far && angle(to, down) + wide < disc);
  });
  const area = (dots: number) => Math.PI * ((dots * t) / W) ** 2;
  /** (Step 6a) How many times as bright a small ball is drawn, so that it takes over from its point of light (bodies.ts POINT_UNTIL). */
  const pointLight = (E: number) => { const l = starLightFor(E), m = q.sky.law; return l * q.sky.gain * (m ? Math.max(m.floor, m.k * Math.pow(l * m.invAt, m.power)) : 1); };
  const bright = (s: Seen) => {
    if (!(s.lamp.E > 0) || s.dots >= BALL_TRUE) return 1;
    const own = ((s.lamp.E / total) * S * gain) / area(s.dots), start = Math.min(q.white, pointLight(s.lamp.E * Math.min(1, POINT_HELD / s.dots) ** 2) / area(POINT_UNTIL));
    return Math.max(1, (start / own) ** (1 - Math.max(0, Math.log(s.dots / POINT_UNTIL) / Math.log(BALL_TRUE / POINT_UNTIL))));
  };
  const share = new Map(seen.points.map((p) => [p.index, p.share ?? 1])), world = worldBall(w, q.self?.hue, q.self?.albedo), all: Ball[] = [world, ...around.balls];
  const drawn = seen.balls.slice(0, BALLS), slot = new Map(drawn.map((s, i) => [s.index, i]));
  const balls = drawn.map((s): BallDrawn => {
    const b = around.balls[s.index], k = bright(s) * (b.glow ?? 1);
    let lamp: BallDrawn['lamp'] = null, most = 0;
    for (const o of all) {
      if (o === b) continue;
      const l = lampOf(o, stars, b.at, [{ at: b.at, R: b.R }]);
      if (l.E > most) { most = l.E; lamp = { to: normalize(sub(o.at, b.at)), wide: l.wide, E: scale(lit(l.hue, l.E / total, Math.min(open, FACE_OPEN), much(b.at)), k) }; }
    }
    return {
      c: s.to, R: b.R, col: scale(b.hue, b.albedo), rock: b.surface === 'rock', rim: b.surface === 'soft' ? 0.004 : 0, there: 1 - (share.get(s.index) ?? 0), lamp,
      suns: suns.map(({ s: sun, E }) => {
        const p = sub(sun.at, b.at), kept = stars.reduce((m, o) => (o === sun ? m : m * keeps(b.at, sun, o)), 1);
        return { p, R: sun.R, E: scale(E, (len(sun.at) / Math.max(len(p), sun.R)) ** 2 * kept * k) };
      }),
    };
  });

  // ---- the shadows that touch the world, its rings or a ball drawn, now
  const found: Array<Bodies['shades'][number] & { rank: number }> = [], ringR = q.ring ? q.ring.outer * w.R : 0;
  for (const on of [SELF, ...drawn.map((s) => s.index)]) {
    const at = on === SELF ? self : around.balls[on];
    stars.forEach((sun, i) => {
      for (let by = SELF; by < around.balls.length; by++) {
        if (by === on) continue;
        const b = by === SELF ? self : around.balls[by], s = shadowAt(sun, b, at.at);
        if (!s) continue;
        const globe = s.off < s.half + at.R, rings = on === SELF && ringR > 0 && s.off < s.half + ringR;
        if (!globe && !rings) continue;
        // (Red light bent by its air is seen on a smaller body wholly in its shadow; a small body's shadow on a lit one is black.)
        const airy = by === SELF ? q.airy : around.balls[by].surface === 'soft';
        found.push({ sun: i, on: on === SELF ? -1 : slot.get(on)!, s: sub(sun.at, at.at), Rs: sun.R, b: sub(b.at, at.at), Rb: b.R, air: airy && b.R > 1.2 * at.R, rank: on !== SELF ? 2 : globe ? 0 : 1 });
      }
    });
  }
  const kept = found.sort((a, b) => a.rank - b.rank).slice(0, SHADES);

  // ---- the neighbours' light on the world's night, and its rings'
  const lamps: Bodies['lamps'] = [];
  for (const l of nightLamps({ suns: stars, balls: around.balls }, self.R, LAMPS)) {
    const e = l.E / total;
    // (A neighbour as strong as a thousandth of the day lights the air too: a giant that fills the sky.)
    if (shown(e) >= 2e-3 * S * q.day) lamps.push({ to: l.from, wide: Math.max(l.wide, 1e-3), E: lit(l.hue, e), air: e > 1e-3 });
  }
  let ring: Float32Array | null = null;
  if (q.ring && q.ring.opacity > 0 && stars.length) {
    // (Red, green and blue, each star's part in its own colour as shown. The drawing gives it the rings' colour; Saturn's own
    // picture is six times darker than that one: so dim is its light by day, while over the night the eye has opened to it.)
    const { color, tint } = q.ring, dim = RING_PICTURE.tone.map((v, c) => (tint ? 1 : v / Math.max(color[c], 1e-6)) ** (q.look ? 1 - here : 1));
    const cells = RING_ROWS * RING_HOURS, tables = suns.map(({ s, E }) => ({ share: s.S / total, E, t: ringTable(q.ring!, dot(normalize(s.at), q.pole)) }));
    ring = new Float32Array(3 * cells);
    for (let i = 0; i < cells; i++) {
      const e = tables.reduce((m, x) => m + x.share * x.t[i], 0), k = e > 0 ? (q.look ? raised(e, here, RING_FAINT) : e) / e : 0;
      for (let c = 0; c < 3; c++) ring[3 * i + c] = k * dim[c] * tables.reduce((m, x) => m + x.E[c] * x.t[i], 0);
    }
  }

  // ---- the corona of the first star, hidden whole by a ball not much wider than it
  let corona: Vec3 = [0, 0, 0];
  if (suns[0]) {
    const s = stars[0], hid = hiddenBy(around.balls, eye, s);
    if (hid.corona > 0) corona = scale(suns[0].E, hid.corona / (Math.PI * Math.min(0.95, s.R / len(s.at)) ** 2));
  }
  const points = seen.points.map((p) => ({ to: p.to, light: scale(p.lamp.hue, starLightFor(p.lamp.E) * (p.share ?? 1)) }));
  return { balls, shades: kept.map(({ rank: _, ...s }) => s), onWorld: kept.filter((s) => s.rank === 0).length, onRings: kept.filter((s) => s.rank < 2).length, lamps, ring, points, corona };
}

// ---------------------------------------------------------------- the block (shaders.ts: the part BALLS)
/** Where each list stands in the block, in rows of four numbers, as the shader's `uniform Bodies` has them. */
export const ROWS = {
  N: 0, M: 1, ballC: 2, ballCol: 2 + BALLS, ballAir: 2 + 2 * BALLS, ballSun: 2 + 3 * BALLS, ballE: 2 + (3 + BALL_SUNS) * BALLS, ballLamp: 2 + (3 + 2 * BALL_SUNS) * BALLS, ballLampE: 2 + (4 + 2 * BALL_SUNS) * BALLS,
  shadeS: 2 + (5 + 2 * BALL_SUNS) * BALLS, shadeB: 2 + (5 + 2 * BALL_SUNS) * BALLS + SHADES, shadeU: 2 + (5 + 2 * BALL_SUNS) * BALLS + 2 * SHADES, shadeOn: 2 + (5 + 2 * BALL_SUNS) * BALLS + 3 * SHADES,
  lampTo: 2 + (5 + 2 * BALL_SUNS) * BALLS + 4 * SHADES, lampE: 2 + (5 + 2 * BALL_SUNS) * BALLS + 4 * SHADES + LAMPS,
  ring: 2 + (5 + 2 * BALL_SUNS) * BALLS + 4 * SHADES + 2 * LAMPS, corona: 2 + (5 + 2 * BALL_SUNS) * BALLS + 4 * SHADES + 2 * LAMPS + RING_ROWS * RING_HOURS,
};
export const BLOCK_BYTES = 16 * (ROWS.corona + 1);

/** The bodies of a frame as the card takes them: one block, written in one piece. */
export function bodiesBlock(b: Bodies, out = new ArrayBuffer(BLOCK_BYTES)): ArrayBuffer {
  const f = new Float32Array(out), n = new Int32Array(out);
  f.fill(0);
  const put = (row: number, v: readonly number[], last: number) => { f[4 * row] = v[0]; f[4 * row + 1] = v[1]; f[4 * row + 2] = v[2]; f[4 * row + 3] = last; };
  const suns = b.balls.reduce((m, x) => Math.max(m, x.suns.length), 0);
  n.set([b.balls.length, b.shades.length, b.onWorld, b.onRings, b.lamps.length, Math.min(suns, BALL_SUNS), b.ring ? 1 : 0, 0], 0);
  b.balls.forEach((x, i) => {
    put(ROWS.ballC + i, x.c, x.R); put(ROWS.ballCol + i, x.col, x.rock ? 1 : 0); put(ROWS.ballAir + i, [x.rim, x.there, 0], 0);
    x.suns.slice(0, BALL_SUNS).forEach((s, k) => { put(ROWS.ballSun + i * BALL_SUNS + k, s.p, s.R); put(ROWS.ballE + i * BALL_SUNS + k, s.E, 0); });
    if (x.lamp) { put(ROWS.ballLamp + i, x.lamp.to, x.lamp.wide); put(ROWS.ballLampE + i, x.lamp.E, 0); }
  });
  b.shades.forEach((s, i) => {
    const d = sub(s.b, s.s), km = len(d) || 1;
    put(ROWS.shadeS + i, s.s, s.Rs); put(ROWS.shadeB + i, s.b, s.Rb);
    // (The way the shadow points, and by how much its half shadow widens along it.)
    put(ROWS.shadeU + i, scale(d, 1 / km), Math.tan(asin(Math.min(0.999, (s.Rs + s.Rb) / km))));
    n.set([s.sun, s.on, s.air ? 1 : 0, 0], 4 * (ROWS.shadeOn + i));
  });
  b.lamps.forEach((l, i) => { put(ROWS.lampTo + i, l.to, l.wide); put(ROWS.lampE + i, l.E, l.air ? 1 : 0); });
  if (b.ring) for (let i = 0; i < b.ring.length / 3; i++) put(ROWS.ring + i, [b.ring[3 * i], b.ring[3 * i + 1], b.ring[3 * i + 2]], 0);
  put(ROWS.corona, b.corona, 0);
  return out;
}
