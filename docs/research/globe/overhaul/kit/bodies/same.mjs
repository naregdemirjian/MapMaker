// The drawing without other bodies, on the trial's build and on an untouched one: must be the same dot for dot.
// WORLDS=solar: the real worlds (in a project of the solar system); else the invented planet.
import { code as code0, T } from './scenes.mjs';
// (No bodies; the camera's setting fixed, so that the eye's state before does not matter; the untouched build knows no trialBodies.)
const code = (body) => code0(`window.__globe.trialBodies?.(null); window.__globe.set({ camera: 'true' }); ${body}`);
const day = code('const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(sun, mul(n, 0.7)), mul(pole, 0.25))), 4.1 * R), to: [0, 0, 0], fov: 36 };');
const edge = code('const h = 0.066 * R, n = norm(cross(pole, sun)), up = norm(add(mul(sun, -0.28), n)), f = norm(add(sun, mul(up, -dot(sun, up)))); return { pos: mul(up, R + h), fwd: norm(add(f, mul(up, -0.28))), up, fov: 58 };');
const night = code('const n = norm(cross(pole, sun)); return { pos: mul(norm(add(add(mul(sun, -0.8), mul(n, 0.5)), mul(pole, 0.3))), 4.1 * R), to: [0, 0, 0], fov: 36 };');
export const own = [ { name: 'own-day', time: T, cam: day }, { name: 'own-edge', time: T, cam: edge }, { name: 'own-night', time: T, cam: night } ];
export const solar = ['earth', 'mars', 'jupiter', 'saturn'].flatMap((w) => [{ name: `${w}-day`, world: w, time: T, cam: day }, { name: `${w}-edge`, world: w, time: T, cam: edge }]).concat([{ name: 'earth-night', world: 'earth', time: T, cam: night }, { name: 'saturn-night', world: 'saturn', time: T, cam: night }]);
export default process.env.WORLDS === 'solar' ? solar : own;
