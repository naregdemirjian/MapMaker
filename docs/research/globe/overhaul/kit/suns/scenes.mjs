// The views of step 5b's sheet, by the system they are of (systems.mjs): `node photographer.mjs … home scenes.mjs` takes
// that system's. sun: the first star made there, sun2 the second, sun3 the third.
const T = '2026-06-21T06:00:00Z';
const between = (d, way = 0) => `return pass((t) => { const q = around(t); return deg(q[0].at, q[1].at); }, ${d}, time, 216e5, 4000, ${way});`;
const whole = (far, fov, tilt = 0.12) => `return { pos: mul(norm(add(add(sun, sun2), mul(pole, ${tilt}))), ${far} * R), to: [0, 0, 0], fov: ${fov} };`;
// Land by the planet's own heights (metres), and the hour within a day of the moment `d` degrees part the suns at which both
// stand about `up` degrees over it: the roughest land of all (mountains), or the flattest wide land (plains, for the
// clouds' shadows). Leaves the place's way up from the world's middle, on the planet's own axes, in window.__place.
const landAt = (d, up, kind) => `const s = window.__mapmaker.store, g = s.terrainOf(s.world.get('map_space', s.spaceId)).grid, W = g.width, H = g.height, v = window.__globe;
  const h = (i, j) => g.data[Math.max(0, Math.min(H - 1, j)) * W + ((i % W) + W) % W], list = [], rough = '${kind}' === 'mountains', w = rough ? 3 : 7;
  for (let j = Math.round(H * 0.16); j < H * 0.84; j += 3) for (let i = 0; i < W; i += 3) {
    if (h(i, j) < 60) continue;
    let lo = 1e9, hi = -1e9; for (let b = -w; b <= w; b++) for (let a = -w; a <= w; a++) { const x = h(i + a, j + b); lo = Math.min(lo, x); hi = Math.max(hi, x); }
    if (lo > 0) list.push([rough ? lo - hi : hi - lo, i, j]);
  }
  list.sort((a, b) => a[0] - b[0]);
  const ways = list.slice(0, 260).map(([, i, j]) => { const lon = ((i + 0.5) / W) * 2 * Math.PI - Math.PI, lat = Math.PI / 2 - ((j + 0.5) / H) * Math.PI; return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]; });
  const t0 = pass((t) => { const q = around(t); return deg(q[0].at, q[1].at); }, ${d}, time, 216e5, 4000, 0);
  let best = 1e9, when = t0;
  for (let k = 0; k < 144; k++) {
    const t = t0 + k * 6e5, m = v.frame(64, 36, v.view, t).planet.frame, q = around(t), own = (p) => norm([0, 3, 6].map((r) => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2])), a = own(q[0].at), b = own(q[1].at);
    ways.forEach((x, n) => { const e = (y) => 90 - deg(x, y), off = Math.abs(e(a) - ${up}) + Math.abs(e(b) - ${up}) + n * 0.01; if (off < best) { best = off; when = t; window.__place = x; } });
  }
  return when;`;
const upThere = 'const w = window.__place, up = norm([0, 1, 2].map((c) => frame[c] * w[0] + frame[3 + c] * w[1] + frame[6 + c] * w[2]));';
export const home = [
  { name: '1-two-sunsets', time: T, when: between(17), cam: `const h = 320, up = zen(sun2, sun, 90 + dip(h) - 2.2, 90 + dip(h) - 7, 1); return { pos: mul(up, R + h), fwd: norm(add(norm(add(sun, sun2)), mul(up, -0.07))), up, fov: 46 };` },
  { name: '1b-suns-down', time: T, when: between(17), cam: `const h = 320, up = zen(sun2, sun, 90 + dip(h) + 0.4, 90 + dip(h) - 3, 1); return { pos: mul(up, R + h), fwd: norm(add(norm(add(sun, sun2)), mul(up, -0.12))), up, fov: 46 };` },
  // (The same sky, the suns a little higher and the clouds under them; every four hours of the planet's turn: the one with most cloud is kept.)
  ...[0, 4, 8, 12, 16, 20].map((hour) => ({ name: `1c-clouds-${hour}`, time: T, when: between(24).replace('return ', `return ${hour} * 36e5 + `), cam: `const h = 260, up = zen(sun2, sun, 90 + dip(h) - 5, 90 + dip(h) - 8, 1); return { pos: mul(up, R + h), fwd: norm(add(norm(add(sun, sun2)), mul(up, -0.2))), up, fov: 56 };` })),
  { name: '2-opposite', time: T, when: between(125), cam: whole(6.4, 36) },
  { name: '2b-side', time: T, when: between(165), cam: whole(6.4, 36) },
  { name: '3-mountains', time: T, set: { clouds: false }, when: landAt(80, 11, 'mountains'), cam: `${upThere} const h = 340, n = norm(add(sun, sun2)), f = norm(add(n, mul(up, -dot(n, up)))), at = norm(add(up, mul(f, 0.035))); return { pos: mul(at, R + h), to: mul(up, R), up: mul(f, -1), fov: 42 };` },
  { name: '3b-shadows', time: T, set: { clouds: true }, when: landAt(80, 14, 'plains'), cam: `${upThere} const h = 900, n = norm(add(sun, sun2)), f = norm(add(n, mul(up, -dot(n, up)))), at = norm(add(up, mul(f, 0.05))); return { pos: mul(at, R + h), to: mul(up, R), up: mul(f, -1), fov: 42 };` },
  // (Rings throw a shadow for each sun: seen from between them, a little over the rings.)
  { name: '3c-rings', time: T, set: { rings: true }, when: between(70), cam: `const n = norm(add(sun, sun2)), side = dot(sun, pole) + dot(sun2, pole) > 0 ? 1 : -1; return { pos: mul(norm(add(n, mul(pole, side * 0.16))), 8.5 * R), to: [0, 0, 0], fov: 36 };` },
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
