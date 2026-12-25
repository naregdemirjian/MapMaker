// The table of costs (step 5a): the same view with other bodies round the world. The first set of each list is a world
// with one star and no neighbours (null: the drawing as it is today).
import { sys, star, planet, moon, H, T, code } from './scenes.mjs';
const F = star(1001, 'F'), G2 = star(1002, 'giant', 15, { start: 0 }), K = star(1004, 'K', 24, { start: 70 }), home = planet(H, 2.2, 6371, '#6fa8ff', { start: 120 });
const own = (...bodies) => ({ own: sys(...bodies), home: H });
// Moons round about, all in the picture from over their plane; the inner four throw no shadow on the world at this moment.
const M = Array.from({ length: 8 }, (_, i) => moon(1010 + i, H, 17_000 + 2_600 * i, 900 + 150 * (i % 3), ['#d8d4cc', '#e8dcb0', '#a89c8e', '#cfc8be'][i % 4], { start: 45 * i * 3 + 20 }));
const G = star(1001, 'G'), one = planet(H, 1, 6371, '#6fa8ff');
const suns = { 'one sun': null, 'two suns': own(F, G2, home), 'three suns': own(F, G2, K, home) };
const balls = { 'no ball': null, 'one ball': own(G, one, M[0]), 'four balls': own(G, one, ...M.slice(0, 4)), 'eight balls': own(G, one, ...M) };
const day = 'const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(sun, mul(n, 0.7)), mul(pole, 0.25))), 4.1 * R), to: [0, 0, 0], fov: 36 };';
const low = 'const n = norm(cross(pole, sun)), up = norm(add(mul(sun, 0.75), mul(n, 0.66))), f = norm(add(n, mul(up, -dot(n, up)))); return { pos: mul(up, R + 420), fwd: norm(add(f, mul(up, -0.3))), up, fov: 58 };';
const edge = 'const n = norm(cross(pole, sun)), up = norm(add(mul(sun, 0.06), n)), f = norm(add(sun, mul(up, -dot(sun, up)))); return { pos: mul(up, R + 420), fwd: norm(add(f, mul(up, -0.28))), up, fov: 58 };';
const behind = 'const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(mul(sun, -0.95), mul(n, 0.12)), mul(pole, Math.sign(dot(sun, pole)) * 0.42))), 5.4 * R), to: [0, 0, 0], fov: 40 };';
const dark = 'const n = norm(cross(pole, sun)), up = norm(add(add(mul(sun, -0.75), mul(n, 0.66)), mul(pole, 0.3))), f = norm(add(n, mul(up, -dot(n, up)))); return { pos: mul(up, R + 420), fwd: norm(add(f, mul(up, -0.3))), up, fov: 58 };';
const over = 'return { pos: mul(norm(add(add(mul(pole, 0.8), mul(sun, 0.6)), [0, 0, 0.3])), 9.5 * R), to: [0, 0, 0], fov: 40 };';
export default [
  { view: 'whole, suns', time: T, cam: code(day), sets: suns },
  { view: 'low, suns', time: T, cam: code(low), sets: suns },
  { view: 'edge, suns', time: T, cam: code(edge), sets: suns },
  { view: 'whole, balls', time: T, cam: code(over), sets: balls },
  { view: 'low, balls', time: T, cam: code(low), sets: balls },
  // (The rings stay on after these: they come last.)
  { view: 'behind, rings', time: T, set: { rings: true }, cam: code(behind), sets: { 'rings as now': null, 'their light': own(G, one) } },
  { view: 'low, rings', time: T, set: { rings: true }, cam: code(dark), sets: { 'rings as now': null, 'their light': own(G, one) } },
];
/** Which parts are the dear ones: two suns without the second's light in the air; eight balls without their shadows, without their light. */
const less = (b, ...without) => ({ ...b, without });
export const parts = [
  { view: 'whole, parts of two suns', time: T, cam: code(day), sets: { 'one sun': null, 'two suns': suns['two suns'], 'its air left out': less(suns['two suns'], 'air') } },
  { view: 'low, parts of eight balls', time: T, cam: code(low), sets: { 'no ball': null, 'eight balls': balls['eight balls'], 'no shadows': less(balls['eight balls'], 'shades'), 'no night light': less(balls['eight balls'], 'lamps') } },
];
