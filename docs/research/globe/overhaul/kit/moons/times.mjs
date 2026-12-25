// (Step 5c) What the neighbours cost: each view of the same planet with them and without, turn about (photographer.mjs, "times").
// The mark: four balls no more than a tenth longer on the move, eight with shadows no more than 1.4 times. `sys`: the neighbours,
// put where they are wanted (km from the planet's middle, x toward its star); the first kind of world only, one star.
const T = '2026-06-21T06:00:00Z';
const sys = (places) => `const AU = 149597870.7, at = ${JSON.stringify(places)}; return { stars: [{ id: 1, name: 'Sun', lightSun: 1, teffK: 5772, seed: 3 }], home: 0, up: [0, 0, 1], mains: [1],
  bodies: at.map(([x, y, z, R], i) => ({ id: 10 + i, name: 'M' + i, kind: 'moon', R, hue: [[1, 0.98, 0.94], [1, 0.95, 0.75], [1, 0.93, 0.85]][i % 3], albedo: 0.3, surface: 'rock', map: null, around: 0 })),
  places: () => new Map([[0, [0, 0, 0]], [1, [AU, 0, 0]], ...at.map(([x, y, z], i) => [10 + i, [x, y, z]])]) };`;
// Four round about, none before the star; eight, six of them between the star and the planet.
const four = [[-4000, 13000, 0, 900], [3000, -14000, 0, 1050], [-15000, 9000, 0, 1200], [-12000, -11000, 0, 900]];
const eight = [[15000, -5200, 0, 900], [17000, -3000, 1500, 600], [19000, -800, -1500, 700], [14000, 1500, 800, 500], [18000, 3600, -900, 800], [16000, 5400, 1200, 700], [-4000, 13000, 0, 900], [-9000, -13000, 0, 1200]];
const over = `return { pos: mul(norm(add(mul(pole, 0.8), mul(sun, 0.6))), 9.5 * R), to: [0, 0, 0], fov: 40 };`;
const day = `const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(sun, mul(n, 0.7)), mul(pole, 0.25))), 4.1 * R), to: [0, 0, 0], fov: 36 };`;
const low = `const n = norm(cross(pole, sun)), up = norm(add(mul(sun, 0.75), mul(n, 0.66))), f = norm(add(n, mul(up, -dot(n, up)))); return { pos: mul(up, R + 420), fwd: norm(add(f, mul(up, -0.3))), up, fov: 58 };`;
export default [
  { view: 'whole, four balls', time: T, cam: over, sys: sys(four) },
  { view: 'whole, eight with six shadows', time: T, cam: over, sys: sys(eight) },
  { view: 'low, four balls', time: T, cam: low, sys: sys(four) },
  { view: 'low, eight with six shadows', time: T, cam: low, sys: sys(eight) },
  { view: 'by day, one moon and its shadow', time: T, cam: day, sys: sys([[60000, 9000, 2000, 1737]]) },
].map((c) => ({ ...c, home: 'Home' }));
