// (Step 5c) The real worlds on two builds: the same to the last dot? System `solar`; those with moons of their own with "Moons and
// other worlds" switched off. Saturn alone may differ from builds before D1136 (its rings' light and soft shadow).
const T = '2026-06-21T06:00:00Z', E = '2027-08-02T10:07:00Z', on = { camera: 'true', rings: false, worlds: true }, off = { ...on, worlds: false };
const day = 'const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(sun, mul(n, 0.7)), mul(pole, 0.25))), 4.1 * R), to: [0, 0, 0], fov: 36 };';
const edge = 'const h = 0.066 * R, n = norm(cross(pole, sun)), up = norm(add(mul(sun, -0.28), n)), f = norm(add(sun, mul(up, -dot(sun, up)))); return { pos: mul(up, R + h), fwd: norm(add(f, mul(up, -0.28))), up, fov: 58 };';
const night = 'const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(mul(sun, -0.8), mul(n, 0.5)), mul(pole, 0.3))), 4.1 * R), to: [0, 0, 0], fov: 36 };';
const under = 'const m = window.__globe.frame(64, 36).moon.p, b = dot(m, sun), p = add(m, mul(sun, Math.sqrt(Math.max(0, b * b - dot(m, m) + R * R)) - b)), up = norm(p); return { pos: mul(up, R + 1), to: suns[0].at, up: pole, fov: 4 };';
const eye = { ...on, camera: 'eye' };
export default [
  { name: 'earth-day', home: 'earth', set: on, time: T, cam: day }, { name: 'earth-edge', home: 'earth', set: on, time: T, cam: edge }, { name: 'earth-night', home: 'earth', set: on, time: T, cam: night },
  { name: 'earth-moon', home: 'earth', set: on, time: T, when: "window.__globe.goToPreset('moon', true); return time;" },
  { name: 'earth-eclipse-space', home: 'earth', set: on, time: E, cam: 'return { pos: mul(norm(add(sun, mul(pole, 0.1))), 3.4 * R), to: [0, 0, 0], fov: 36 };' }, { name: 'earth-eclipse-ground', home: 'earth', set: on, time: E, cam: under },
  { name: 'earth-photo-eye', home: 'earth', set: eye, time: T, when: "window.__globe.goToPreset('photo', true); return time;" }, { name: 'earth-night-eye', home: 'earth', set: eye, time: T, cam: night },
  ...['mercury', 'venus'].map((w) => ({ name: `${w}-day`, home: w, set: on, time: T, cam: day })),
  ...['mars', 'jupiter', 'uranus', 'neptune'].map((w) => ({ name: `${w}-day`, home: w, set: off, time: T, cam: day })), { name: 'mars-edge', home: 'mars', set: off, time: T, cam: edge }, { name: 'jupiter-edge', home: 'jupiter', set: off, time: T, cam: edge },
  ...['uranus', 'neptune', 'jupiter', 'saturn'].map((w) => ({ name: `${w}-day-eye`, home: w, set: { ...off, camera: 'eye' }, time: T, cam: day })),
];
