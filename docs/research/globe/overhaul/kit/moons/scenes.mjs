// (Step 5c) The views of the sheet, by the system they are of (systems.mjs). `home`: the world each is seen from.
const T = '2026-06-21T06:00:00Z';
export const vesh = [
  // A big moon low over the evening's horizon, a crescent, its dark side lit by the planet.
  { name: '1-moon-low', home: 'Home', time: T, when: `return pass((t) => deg(at('Ashen', t), around(t)[0].at), 30, time, 36e5, 60, 1);`,
    cam: `const h = 420, m = norm(at('Ashen')), up = zen(sun, m, 90 + dip(h) + 1.2, 90 + dip(h) - 6, 1); return { pos: mul(up, R + h), fwd: norm(add(m, mul(up, -0.055))), up, fov: 20 };` },
  { name: '1b-moon-whole', home: 'Home', time: T, when: `return pass((t) => deg(at('Ashen', t), around(t)[0].at), 100, time, 36e5, 60, 1);`,
    cam: `const h = 2500, m = norm(at('Ashen')), up = zen(sun, m, 60, 90 + dip(h) - 13, 1); return { pos: mul(up, R + h), fwd: norm(add(m, mul(up, -0.09))), up, fov: 46 };` },
  // The moon's shadow on its planet.
  { name: '3-shadow', home: 'Home', time: T, when: `return least((t) => { const a = at('Ashen', t); return deg(a, around(t)[0].at) ; }, time, 36e5, 90);`,
    cam: `const n = norm(cross(pole, sun)); return { pos: mul(norm(add(sun, mul(n, 0.12), mul(pole, 0.1))), 6 * R), to: [0, 0, 0], fov: 26 };` },
  // A moon's sky filled by its giant, by day and at its eclipse.
  { name: '2-giant', home: 'Fern', time: T, when: `return pass((t) => deg(at('Goram', t), around(t)[0].at), 100, time, 36e5, 60, 1);`,
    cam: `const g = norm(at('Goram')), n = norm(cross(g, sun)), p = turn(g, n, -104); return { pos: mul(p, R + 900), fwd: norm(add(g, mul(p, -0.05))), up: p, fov: 58 };` },
  { name: '2b-eclipse', home: 'Fern', time: T, when: `const m = least((t) => deg(at('Goram', t), around(t)[0].at), time, 36e5, 60); return pass((t) => deg(at('Goram', t), around(t)[0].at), Math.asin(66000 / 330000) / RAD - 0.35, m - 864e5 / 2, 6e4, 1, -1);`,
    cam: `const h = 500, g = norm(at('Goram')), up = zen(sun, g, 90 + dip(h) - 8, 90 + dip(h) - 3, 1); return { pos: mul(up, R + h), fwd: norm(add(mul(sun, 0.55), mul(g, 0.45), mul(up, -0.02))), up, fov: 50 };` },
  // A ringed planet's night.
  { name: '4-rings-night', home: 'Home', set: { rings: true }, time: T, cam: `const n = norm(cross(pole, sun)); return { pos: mul(norm(add(mul(sun, -0.95), mul(n, 0.12), mul(pole, Math.sign(dot(sun, pole)) * 0.42))), 5.4 * R), to: [0, 0, 0], fov: 40 };` },
  { name: '4b-rings-side', home: 'Home', set: { rings: true }, time: T, cam: `const n = norm(cross(pole, sun)); return { pos: mul(norm(add(mul(sun, 0.05), n, mul(pole, Math.sign(dot(sun, pole)) * 0.3))), 5.4 * R), to: [0, 0, 0], fov: 40 };` },
];
export const twins = [
  // Two suns, one moon, two shadows on the disc.
  { name: '5-two-shadows', home: 'Duo', time: T, when: `return least((t) => { const m = at('Pebble', t), q = around(t); return Math.max(deg(m, q[0].at), deg(m, q[1].at)); }, time, 108e5, 700);`,
    cam: `return { pos: mul(norm(add(norm(at('Pebble')), mul(pole, 0.14))), 5.2 * R), to: [0, 0, 0], fov: 25 };` },
];
const own = (l) => l.map((s) => ({ ...s, set: { clouds: true, rings: false, exposure: 0, worldNames: false, ...s.set } }));
export default { vesh: own(vesh), twins: own(twins) };
