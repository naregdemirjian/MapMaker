// (Step 5c) Rare cases, on a planet of one's own with other neighbours put round it (system `luna`): a moon's shadow on the rings, on a
// giant, a moon going into its planet's shadow.
const T = '2026-06-21T06:00:00Z';
const make = `const v = window.__globe, AU = 149597870.7; window.__own ??= v.system;
 const put = (bodies) => v.setSystem({ stars: [{ id: 1, name: 'Vesh', lightSun: 1, teffK: 5772, seed: 3 }], home: 0, up: [0,0,1], mains: [1], bodies: bodies.map(([p, R, hue, soft], i) => ({ id: 10 + i, name: 'B' + i, kind: 'moon', R, hue, albedo: soft ? 0.5 : 0.3, surface: soft ? 'soft' : 'rock', map: null, around: 0 })), places: () => new Map([[0,[0,0,0]],[1,[AU,0,0]], ...bodies.map(([p], i) => [10 + i, p])]) }, false, 'invented');
 put([[[1e5,0,0],1,[1,1,1]],[[0,1e5,0],1,[1,1,1]],[[0,0,1e5],1,[1,1,1]]]); const a0 = v.around(v.world(), time), M = a0.balls.map((b) => b.at.map((x) => x * 1e-5)), sys = (p) => M.map((c) => dot(c, p)), S0 = norm(a0.suns[0].at);`;
export default [
  { name: 'rings-shadow', home: 'Home', set: { rings: true }, time: T, when: `${make} const e = norm(cross(pole, S0)); put([[sys(add(mul(e, 1.85 * R), mul(S0, 9000))), 500, [1,1,1]], [sys(add(mul(e, 2.05 * R), mul(S0, -3000), mul(pole, 1500))), 700, [1,0.95,0.8]]]); return time;`,
    cam: `const e = norm(cross(pole, sun)), side = Math.sign(dot(sun, pole)) || 1; return { pos: mul(norm(add(mul(e, 0.9), mul(pole, 0.5 * side), mul(sun, 0.35))), 4.4 * R), to: mul(e, 1.5 * R), up: pole, fov: 40 };` },
  { name: 'giant-shadow', home: 'Home', set: { rings: false }, time: T, when: `${make} const G = [-200000, 250000, 0]; put([[G, 66000, [1, 0.88, 0.7], true], [add(G, [170000, 9000, 6000]), 5200, [1,1,1]], [[-90000, 60000, 5000], 2500, [0.9,0.9,1]]]); return time;`,
    cam: `const g = norm(at('B0')), up = norm(add(pole, mul(g, -dot(pole, g)))); return { pos: mul(norm(add(g, mul(up, 0.5))), R + 6000), to: at('B0'), up, fov: 40 };` },
  { name: 'moon-red', home: 'Home', set: { rings: false }, time: T, when: `${make} put([[[-200000, 4600, 500], 1900, [1,1,1]], [[-160000, -22000, 3000], 1200, [1,0.9,0.7]]]); return time;`,
    cam: `const g = norm(at('B0')), up = norm(add(pole, mul(g, -dot(pole, g)))); return { pos: mul(norm(add(mul(g, 0.35), up)), R + 9000), to: at('B0'), up, fov: 6 };` },
];
