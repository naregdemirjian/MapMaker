// The six scenes of step 5a (see step5/BRIEF.md): worlds of our own, and beside them (real.mjs) the real ones.
export const orbit = (au, o = {}) => ({ au, e: 0, tilt: 0, node: 0, peri: 0, start: 0, ...o });
export const star = (id, cls, au = 0, o = {}) => ({ id, kind: 'star', name: `Star ${id}`, around: 0, orbit: orbit(au, o), radiusKm: 0, color: '#ffffff', star: cls });
export const planet = (id, au, R, color, o = {}, around = 0) => ({ id, kind: 'planet', name: `Planet ${id}`, around, orbit: orbit(au, o), radiusKm: R, color });
export const moon = (id, around, km, R, color, o = {}) => ({ id, kind: 'moon', name: `Moon ${id}`, around, orbit: orbit(km / 149597870.7, o), radiusKm: R, color });
export const sys = (...bodies) => ({ bodies, next: 2000 });
export const H = 1003, T = '2026-06-21T06:00:00Z';
// What the shots' code may use besides the photographer's own words: the angle between two ways (degrees); a way up that
// has s at `as` and m at `am` degrees from it; the first moment from `from` at which f passes `v`; how far under the
// level the horizon lies from a height (km).
const LIB = `const RAD = Math.PI / 180, deg = (a, b) => Math.atan2(len(cross(a, b)), dot(a, b)) / RAD;
const zen = (s, m, as, am, side = 1) => { const cs = Math.cos(as * RAD), cm = Math.cos(am * RAD), c = dot(s, m), b = (cm - cs * c) / (1 - c * c), v = add(mul(s, cs - b * c), mul(m, b)); return norm(add(v, mul(norm(cross(s, m)), side * Math.sqrt(Math.max(0, 1 - dot(v, v)))))); };
const pass = (f, v, from, step, days, way = 0) => { let a = f(from) - v; for (let t = from; t < from + days * 864e5; t += step) { const b = f(t + step) - v; if (a * b <= 0 && (!way || Math.sign(b - a) === way)) return t + step * Math.abs(a) / Math.max(1e-9, Math.abs(a) + Math.abs(b)); a = b; } return from; };
const dip = (h) => Math.acos(R / (R + h)) / RAD, at = (t, id) => { const q = around(t); return (q.suns.concat(q.balls)).find((x) => x.id === id).at; };`;
export const code = (body) => `(() => { ${LIB}\n${body} })()`;

// 1: a white star, and far beyond the planet's orbit an orange giant star (au off); a moon.
export const two = (au = 15, m = moon(1005, H, 200_000, 1300, '#d8d4cc')) => sys(star(1001, 'F'), star(1002, 'giant', au, { start: 0 }), planet(H, 2.2, 6371, '#6fa8ff', { start: 120 }), m);
// 2: an Earth with a big moon.
export const lunar = sys(star(1001, 'G'), planet(H, 1, 6371, '#6fa8ff'), moon(1005, H, 100_000, 2250, '#d8d4cc', { tilt: 4 }), planet(1008, 0.72, 6050, '#f4ecdc', { start: 282, tilt: 2, node: 60 }));
export const real = sys(star(1001, 'G'), planet(H, 1, 6371, '#6fa8ff'), moon(1005, H, 384_400, 1737.4, '#d8d4cc'));
// 3 and 6: the moon of a giant, with sisters.
export const giant = sys(star(1001, 'G'), planet(1002, 1, 66_000, '#e8c9a0'), moon(H, 1002, 330_000, 6371, '#6fa8ff'), moon(1005, 1002, 190_000, 1900, '#e8dcb0', { start: 100 }), moon(1006, 1002, 560_000, 2500, '#cfc8be', { start: 160 }), moon(1007, 1002, 900_000, 2300, '#a89c8e', { start: 20 }));

// (The same from farther off, with larger sisters: one crosses the giant's face, another's shadow lies on it.)
export const giant2 = sys(star(1001, 'G'), planet(1002, 1, 66_000, '#e8c9a0'), moon(H, 1002, 620_000, 6371, '#6fa8ff'), moon(1005, 1002, 190_000, 3200, '#e8dcb0', { start: 100 }), moon(1006, 1002, 290_000, 2600, '#cfc8be', { start: 160 }), moon(1007, 1002, 410_000, 2900, '#a89c8e', { start: 20 }));

// (The moon an evening: 30 degrees from the star, 6 degrees over the horizon, the star just under it.)
const evening = { bodies: { own: lunar, home: H }, time: T, when: code('return pass((t) => deg(at(t, 1005), around(t).suns[0].at), 30, time, 36e5, 60, 1);'),
  cam: code('const h = 420, m = norm(ball(1005).at), up = zen(sun, m, 90 + dip(h) + 1.2, 90 + dip(h) - 6, 1); return { pos: mul(up, R + h), fwd: norm(add(m, mul(up, -0.055))), up, fov: 20 };') };
const suns = (d, way = 0) => code(`return pass((t) => { const q = around(t); return deg(q.suns[0].at, q.suns[1].at); }, ${d}, time, 216e5, 1200, ${way});`);
const scenes = [
  { name: '1a-two-days', bodies: { own: two(11), home: H }, time: T, when: suns(135), cam: code('return { pos: mul(norm(add(add(sun, sun2), mul(pole, 0.12))), 4.1 * R), to: [0, 0, 0], fov: 36 };') },
  { name: '1b-two-sunsets', bodies: { own: two(), home: H }, time: T, when: suns(17), cam: code(`const h = 320, white = around(time).suns[0].teffK > around(time).suns[1].teffK ? sun : sun2, red = white === sun ? sun2 : sun;
    const up = zen(red, white, 90 + dip(h) - 2.2, 90 + dip(h) - 7, 1); return { pos: mul(up, R + h), fwd: norm(add(norm(add(red, white)), mul(up, -0.07))), up, fov: 46 };`) },
  // (A moment when the moon stands midway between the suns, both its shadows on the disc: midway.mjs.)
  { name: '1c-two-shadows', bodies: { own: two(11, moon(1005, H, 70_000, 1400, '#d8d4cc')), home: H }, time: '2026-07-07T03:53:09Z', cam: code('return { pos: mul(norm(add(norm(ball(1005).at), mul([0, 0, 1], 0.14))), 5.2 * R), to: [0, 0, 0], up: [0, 0, 1], fov: 25 };') },
  { name: '2-moon', ...evening },
  { name: '2-moon-long', ...evening, set: { exposure: 2 } },
  { name: '3a-giant', bodies: { own: giant, home: H }, time: T, when: code('return pass((t) => deg(at(t, 1002), around(t).suns[0].at), 100, time, 36e5, 60, 1);'), cam: code('const g = norm(ball(1002).at), n = norm(cross(g, sun)), p = turn(g, n, -104); return { pos: mul(p, R + 900), fwd: norm(add(g, mul(p, -0.05))), up: p, fov: 58 };') },
  { name: '3b-eclipse', bodies: { own: giant, home: H }, time: T, when: code('const m = meet({ front: 1002, back: 1001 }), f = (t) => deg(at(t, 1002), around(t).suns[0].at); return pass(f, Math.asin(66000 / 330000) / RAD - 0.35, m.time - 864e5 / 2, 6e4, 1, -1);'),
    cam: code('const h = 500, g = norm(ball(1002).at), up = zen(sun, g, 90 + dip(h) - 8, 90 + dip(h) - 3, 1); return { pos: mul(up, R + h), fwd: norm(add(add(mul(sun, 0.55), mul(g, 0.45)), mul(up, -0.02))), up, fov: 50 };') },
  { name: '4a-shadow', bodies: { own: real, home: H }, time: T, when: code('return meet({ front: 1005, back: 1001 }).time;'), cam: code('const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(sun, mul(n, 0.12)), mul(pole, 0.1))), 6 * R), to: [0, 0, 0], fov: 26 };') },
  { name: '4b-moon-and-shadow', bodies: { own: sys(star(1001, 'G'), planet(H, 1, 6371, '#6fa8ff'), moon(1005, H, 26_000, 800, '#d8d4cc')), home: H }, time: T, when: code('return meet({ front: 1005, back: 1001 }).time;'), cam: code('const p = mul(turn(sun, [0, 0, 1], 28), 16 * R), m = norm(add(ball(1005).at, mul(p, -1))), c = norm(mul(p, -1)); return { pos: p, fwd: norm(add(mul(m, 0.36), mul(c, 0.64))), up: [0, 0, 1], fov: 15.5 };') },
  // (The rings' own picture comes late: take these twice.)
  { name: '5-rings-side', bodies: { own: sys(star(1001, 'G'), planet(H, 1, 6371, '#6fa8ff')), home: H }, set: { rings: true }, time: T, cam: code('const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(mul(sun, 0.05), n), mul(pole, Math.sign(dot(sun, pole)) * 0.3))), 5.4 * R), to: [0, 0, 0], fov: 40 };') },
  { name: '5-rings', bodies: { own: sys(star(1001, 'G'), planet(H, 1, 6371, '#6fa8ff')), home: H }, set: { rings: true }, time: T, cam: code('const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(mul(sun, -0.95), mul(n, 0.12)), mul(pole, Math.sign(dot(sun, pole)) * 0.42))), 5.4 * R), to: [0, 0, 0], fov: 40 };') },
  // (The same with the camera two stops up, as the photograph of Saturn by its rings' light.)
  { name: '5-rings-long', bodies: { own: sys(star(1001, 'G'), planet(H, 1, 6371, '#6fa8ff')), home: H }, set: { rings: true, exposure: 2 }, time: T, cam: code('const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(mul(sun, -0.95), mul(n, 0.12)), mul(pole, Math.sign(dot(sun, pole)) * 0.42))), 5.4 * R), to: [0, 0, 0], fov: 40 };') },
  { name: '6-balls', bodies: { own: giant2, home: H }, set: { rings: false }, time: '2027-06-05T19:30:00Z', cam: code('const g = norm(ball(1002).at), m = norm(ball(1005).at); return { pos: mul(g, R + 9000), fwd: norm(add(mul(g, 0.62), mul(m, 0.38))), up: [0, 0, 1], fov: 30 };') },
];
// (Each says its exposure and its rings: the scene before may have set others.)
export default scenes.map((s) => ({ ...s, set: { exposure: 0, rings: false, ...(s.set ?? {}) } }));
