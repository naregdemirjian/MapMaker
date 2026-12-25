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
  { name: '5-two-shadows', home: 'Duo', time: T, when: `return least((t) => { const m = at('Pebble', t), q = around(t); return Math.abs(deg(m, q[0].at) - 2.4) + Math.abs(deg(m, q[1].at) - 2.4); }, time, 36e5, 1300);`,
    cam: `return { pos: mul(norm(add(norm(at('Pebble')), mul(pole, 0.14))), 5.2 * R), to: [0, 0, 0], fov: 25 };` },
];
// Two suns close together: the moon between them and the planet, a shadow of each apart on the disc.
export const pair = [
  { name: '5-two-shadows', home: 'Duo', time: T, when: `return least((t) => { const m = at('Pebble', t), q = around(t), s = deg(q[0].at, q[1].at); return Math.abs(deg(m, q[0].at) - s / 2) + Math.abs(deg(m, q[1].at) - s / 2) + 2 * Math.abs(s - 5.6); }, time, 36e5, 260);`,
    cam: `return { pos: mul(norm(add(norm(at('Pebble')), mul(pole, 0.14))), 5.2 * R), to: [0, 0, 0], fov: 25 };` },
];
// A planet and a moon as the app offers them, at the measures of ours: the moon's shadow crossing the disc, the young moon over the evening's rim.
export const luna = [
  { name: '3-shadow', home: 'Home', time: T, when: `return least((t) => deg(at('Luna', t), around(t)[0].at), time, 36e5, 900);`,
    cam: `const n = norm(cross(pole, sun)); return { pos: mul(norm(add(sun, mul(n, 0.1), mul(pole, 0.06))), 8 * R), to: [0, 0, 0], fov: 19 };` },
  { name: '1-moon-low', home: 'Home', time: T, when: `return pass((t) => deg(at('Luna', t), around(t)[0].at), 32, time, 36e5, 60, 1);`,
    cam: `const h = 420, m = norm(at('Luna')), up = zen(sun, m, 90 + dip(h) + 1.2, 90 + dip(h) - 2.2, 1); return { pos: mul(up, R + h), fwd: norm(add(m, mul(up, -0.02))), up, fov: 7 };` },
];
// The real planets with their moons: the giants with theirs in one picture, a moon's shadow on one, rings by night.
const four = `const n = norm(cross(pole, sun)); return { pos: mul(norm(add(mul(sun, 0.75), mul(n, 0.6), mul(pole, 0.12))), FAR * R), to: [0, 0, 0], fov: 40 };`;
export const solar = [
  { name: 'jupiter-moons', home: 'jupiter', time: T, cam: four.replace('FAR', '40') },
  { name: 'jupiter-shadow', home: 'jupiter', time: T, when: `return least((t) => deg(at('Io', t), around(t)[0].at), time, 6e5, 3);`,
    cam: `const n = norm(cross(pole, sun)); return { pos: mul(norm(add(sun, mul(n, -0.35), mul(pole, 0.08))), 9 * R), to: [0, 0, 0], fov: 19 };` },
  { name: 'saturn-moons', home: 'saturn', time: T, cam: four.replace('FAR', '14') },
  { name: 'saturn-night', home: 'saturn', time: T, cam: `const n = norm(cross(pole, sun)); return { pos: mul(norm(add(mul(sun, -0.95), mul(n, 0.12), mul(pole, 0.36))), 6 * R), to: [0, 0, 0], fov: 40 };` },
  { name: 'mars-moons', home: 'mars', time: T, cam: four.replace('FAR', '12') },
];
const own = (l) => l.map((s) => ({ ...s, set: { clouds: true, rings: false, exposure: 0, worldNames: false, ...s.set } }));
export default { vesh: own(vesh), twins: own(twins), pair: own(pair), luna: own(luna), solar: solar.map((s) => ({ ...s, set: { worldNames: false } })) };
