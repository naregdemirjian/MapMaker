// What further suns cost: the views timed with a system's suns and with one star (photographer.mjs, "times").
const T = '2026-06-21T06:00:00Z';
export default [
  { view: 'whole', time: T, cam: 'const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(sun, mul(n, 0.7)), mul(pole, 0.25))), 4.1 * R), to: [0, 0, 0], fov: 36 };' },
  { view: 'low', time: T, cam: 'const n = norm(cross(pole, sun)), up = norm(add(mul(sun, 0.75), mul(n, 0.66))), f = norm(add(n, mul(up, -dot(n, up)))); return { pos: mul(up, R + 420), fwd: norm(add(f, mul(up, -0.3))), up, fov: 58 };' },
  { view: 'edge', time: T, cam: 'const n = norm(cross(pole, sun)), up = norm(add(mul(sun, 0.06), n)), f = norm(add(sun, mul(up, -dot(sun, up)))); return { pos: mul(up, R + 420), fwd: norm(add(f, mul(up, -0.28))), up, fov: 58 };' },
];
