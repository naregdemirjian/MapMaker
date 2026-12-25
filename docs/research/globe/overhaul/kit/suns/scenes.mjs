// The views of step 5b's sheet, by the system they are of (systems.mjs): `node photographer.mjs … home scenes.mjs` takes
// that system's. sun: the first star made there, sun2 the second, sun3 the third.
const T = '2026-06-21T06:00:00Z';
const between = (d, way = 0) => `return pass((t) => { const q = around(t); return deg(q[0].at, q[1].at); }, ${d}, time, 216e5, 4000, ${way});`;
const whole = (far, fov, tilt = 0.12) => `return { pos: mul(norm(add(add(sun, sun2), mul(pole, ${tilt}))), ${far} * R), to: [0, 0, 0], fov: ${fov} };`;
// (Tried and not taken: mountains and clouds' shadows from low orbit. The globe's ground is too soft there for a mountain's
// two sides, and through the haze of a low sun a cloud's two shadows are both nearly grey.)
export const home = [
  { name: '1-two-sunsets', time: T, when: between(17), cam: `const h = 320, up = zen(sun2, sun, 90 + dip(h) - 2.2, 90 + dip(h) - 7, 1); return { pos: mul(up, R + h), fwd: norm(add(norm(add(sun, sun2)), mul(up, -0.07))), up, fov: 46 };` },
  { name: '1b-suns-down', time: T, when: between(17), cam: `const h = 320, up = zen(sun2, sun, 90 + dip(h) + 0.4, 90 + dip(h) - 3, 1); return { pos: mul(up, R + h), fwd: norm(add(norm(add(sun, sun2)), mul(up, -0.12))), up, fov: 46 };` },
  // (The suns higher and the clouds under them; the hour, of six tried, with broken cloud there.)
  { name: '1c-clouds', time: T, when: between(24).replace('return ', 'return 12 * 36e5 + '), cam: `const h = 300, up = zen(sun2, sun, 90 + dip(h) - 8, 90 + dip(h) - 12, 1); return { pos: mul(up, R + h), fwd: norm(add(norm(add(sun, sun2)), mul(up, -0.24))), up, fov: 60 };` },
  { name: '2-opposite', time: T, when: between(125), cam: whole(6.4, 36) },
  { name: '2b-side', time: T, when: between(165), cam: whole(6.4, 36) },
  // (Rings throw a shadow for each sun: seen from between them, a little over the rings.)
  { name: '3-rings', time: T, set: { rings: true }, when: between(95), cam: `const n = norm(add(sun, sun2)), side = dot(sun, pole) + dot(sun2, pole) > 0 ? 1 : -1; return { pos: mul(norm(add(n, mul(pole, side * 0.36))), 7.6 * R), to: [0, 0, 0], fov: 38 };` },
  { name: '4-day', time: T, when: between(60), cam: `const h = 420, up = norm(add(add(mul(sun, 1), mul(sun2, 0.4)), mul(pole, 0.4))), n = norm(cross(pole, up)); return { pos: mul(up, R + h), fwd: norm(add(n, mul(up, -0.5))), up, fov: 58 };` },
];
export const giant = [
  { name: '5-giant-behind', time: T, when: between(9), cam: `const h = 500, up = zen(sun, sun2, 90 + dip(h) - 9, 90 + dip(h) - 12, 1); return { pos: mul(up, R + h), fwd: norm(add(sun, mul(up, -0.02))), up, fov: 44 };` },
  { name: '5b-giant-front', time: T, when: `return pass((t) => { const q = around(t); return deg(q[0].at, q[1].at) + (len(q[1].at) > len(q[0].at) ? 90 : 0); }, 4.5, time, 216e5, 3000, 0);`, cam: `const h = 500, up = zen(sun, sun2, 90 + dip(h) - 9, 90 + dip(h) - 8, 1); return { pos: mul(up, R + h), fwd: norm(add(sun, mul(up, -0.02))), up, fov: 44 };` },
  { name: '6-hot-whole', time: T, when: between(20), cam: `const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(mul(sun, 0.3), n), mul(pole, 0.15))), 6.4 * R), to: [0, 0, 0], fov: 36 };` },
];
export const three = [
  { name: '7-three', time: T, when: `const spread = (t) => { const q = around(t); return Math.max(deg(q[0].at, q[1].at), deg(q[0].at, q[2].at), deg(q[1].at, q[2].at)); }; let best = time, b = 999; for (let t = time; t < time + 4000 * 864e5; t += 4 * 864e5) { const s = Math.abs(spread(t) - 40); if (s < b) { b = s; best = t; } } return best;`,
    cam: `const h = 400, all = norm(add(sun, sun2, sun3)), n = norm(cross(sun, sun2)), up0 = norm(add(n, mul(all, -Math.sin((dip(h) - 9) * RAD)))), up = dot(up0, pole) > 0 ? up0 : norm(add(mul(n, -1), mul(all, -Math.sin((dip(h) - 9) * RAD)))); return { pos: mul(up, R + h), fwd: norm(add(all, mul(up, -0.1))), up, fov: 62 };` },
  { name: '7b-three-whole', time: T, when: between(100), cam: `return { pos: mul(norm(add(sun, sun2, mul(pole, 0.2))), 6.4 * R), to: [0, 0, 0], fov: 36 };` },
];
export const forge = [
  { name: '8-between', time: T, when: between(165), cam: `const m = norm(add(norm(cross(pole, sun)), mul(pole, 0.12))); return { pos: mul(m, 6.4 * R), to: [0, 0, 0], fov: 36 };` },
  { name: '8b-low', time: T, when: between(165), cam: `const h = 900, up = norm(add(norm(cross(pole, sun)), mul(pole, 0.1))), f = norm(add(sun, mul(up, -dot(sun, up)))); return { pos: mul(up, R + h), fwd: norm(add(mul(f, 0.8), mul(up, -0.6))), up, fov: 64 };` },
];
// (Every view with the clouds on and no rings, unless it says so itself: the switches stay as the view before left them.)
const own = (l) => l.map((s) => ({ ...s, set: { clouds: true, rings: false, ...s.set } }));
export default { home: own(home), giant: own(giant), three: own(three), forge: own(forge) };
