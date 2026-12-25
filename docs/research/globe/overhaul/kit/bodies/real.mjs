// The real worlds by the same drawing, from where the photographs were taken (step 5a: the physics judged on them first).
import { code } from './scenes.mjs';
const J = 71492, S = 60268;
export default [
  // Cassini, PIA10476: some 52 degrees north over Saturn's night side (read from the photograph: the equator lies 0.79 of
  // the disc's radius under its middle), the Sun 6 degrees south of the rings; a slice of the disc's lower part.
  { name: 'saturn-ringshine', world: 'saturn', bodies: { real: 'saturn', without: ['balls', 'points'] }, time: '2008-07-15T06:00:00Z', W: 1017, H: 978,
    cam: code(`const p = pole, s = norm(add(sun, mul(p, -dot(sun, p)))), e = cross(p, s), lon = 130, la = 52 * RAD, c = Math.cos(lon * RAD), n = Math.sin(lon * RAD), eq = add(mul(s, c), mul(e, n)), d = add(mul(eq, Math.cos(la)), mul(p, Math.sin(la)));
      const up0 = norm(add(p, mul(d, -dot(p, d)))), up = turn(up0, d, ROLL), right = norm(cross(up, d)), aim = add(mul(up, -0.673), mul(right, -0.233));
      return { pos: mul(d, 14 * R), to: mul(aim, R), up, fov: 2 * Math.atan(0.423 / 14) / RAD };`.replace('ROLL', '1')) },
  // A moon's shadow near the edge, from low over the south (Juno, PIA25015: Ganymede's, from 71,000 km over 55 degrees south).
  { name: 'jupiter-shadow', world: 'jupiter', bodies: { real: 'jupiter' }, time: '2022-02-25T00:00:00Z',
    when: code('return meet({ front: 53, back: 0 }).time;'),
    cam: code('const e = norm(cross(pole, sun)), d = norm(add(add(mul(sun, 0.42), mul(pole, -0.82)), mul(e, 0.40))); return { pos: mul(d, 2.0 * R), to: mul(norm(add(mul(sun, 0.62), mul(d, 0.38))), 0.62 * R), up: add(mul(sun, 0.4), mul(e, -0.75)), fov: 62 };') },
  // Io before Jupiter (Cassini, PIA02879: from 10 million km, Io half of Jupiter's radius from the day's edge).
  { name: 'jupiter-io', world: 'jupiter', bodies: { real: 'jupiter' }, time: '2001-01-01T00:00:00Z', W: 999, H: 959,
    when: code('return pass((t) => { const q = around(t), i = q.balls.find((b) => b.id === 51).at, s = q.suns[0].at; return deg(i, s) * Math.sign(dot(cross(i, s), pole)); }, -76.4, time, 6e5, 4, -1);'),
    cam: code('const d0 = turn(norm(sun), pole, 80), d = norm(add(d0, mul(pole, -dot(d0, pole)))), u = norm(add(sun, mul(d, -dot(sun, d)))); return { pos: mul(d, 140 * R), to: add(mul(u, 0.12 * R), mul(pole, -0.05 * R)), up: pole, fov: 2 * Math.atan(0.42 / 140) / RAD };') },
  // Io and Europa from behind (New Horizons, PIA10103, 2 March 2007): Io's night lit by Jupiter.
  { name: 'io-europa', world: 'jupiter', bodies: { real: 'jupiter' }, time: '2007-03-02T14:00:00Z', W: 1000, H: 900,
    cam: code('const i = ball(51), e = ball(52), d = norm(add(mul(sun, -Math.cos(35 * RAD)), mul(norm(cross(pole, sun)), Math.sin(35 * RAD)))), p = mul(d, 4.6e6), m = add(mul(i.at, 0.5), mul(e.at, 0.5)); return { pos: p, to: i.at, up: pole, fov: 0.12 };') },
];
