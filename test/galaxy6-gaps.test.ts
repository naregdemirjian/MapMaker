// A gap in the finest dust, seen aslant (D3039): it lets through what lies in it, and of the dust before and behind it the more, the less of that there is.
// Told as less than nothing in the threads' own thin layer alone, it took all of that away as well, and stood in thick dust as a hard white fleck.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACE_FS, LIT_FS } from '../src/space/galaxy6-live-light.ts';
import { FIELD_VS, RAYS_FS, SPACE } from '../src/space/galaxy6-photo-glsl.ts';

const bell = (z: number, s: number): number => Math.exp(-0.5 * (z / s) ** 2) / (Math.sqrt(2 * Math.PI) * s), step = (a: number, b: number, x: number): number => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
/** How much of a layer of dust (so much of it, looked at from above) a ray so steep (degrees) meets that goes through the middle of a gap 100 parsecs wide: by the law as it is, and by the one before. */
function left(degrees: number, dust: number): { now: number; before: number } {
  const [thin, broad] = [0.0086, 0.054], dz = Math.sin((degrees * Math.PI) / 180), dx = Math.cos((degrees * Math.PI) / 180), y = 1 - step(0.035, 0.09, dz), was = 1 - step(0.09, 0.17, dz), x = 1 - step(0.25, 0.6, dz) * Math.exp((-0.5 / dz) * dust); let now = 0, before = 0, all = 0;
  for (let t = -5; t <= 5; t += 0.0005) { const c = Math.abs(t * dx) < 0.05 ? -dust : 0, u = bell(t * dz, thin), u2 = bell(t * dz, broad), one = Math.max(c, 0) * (u + (u2 - u) * y) + Math.max(dust + Math.min(c, 0), 0) * u2, v = c * u + dust * u2; now += v + (one - v) * x; before += v + (one - v) * was; all += dust * u2; }
  return { now: now / all, before: before / all };
}

test('a gap in the dust is open from above, and aslant hardly in thick dust: no hard white flecks (D3039)', () => {
  for (const dust of [0.3, 3]) { const a = left(90, dust); assert.ok(Math.abs(a.now) < 0.01 && Math.abs(a.before) < 0.01, 'from straight above one looks through, as before'); }
  // (28 degrees: as a new map opens; the Milky Way's arms have 0.3 to 1.2 of dust, the thickest lanes 3 to 4)
  for (const [degrees, dust, now, before] of [[28, 3, 0.6, 0], [28, 0.3, 0.31, 0], [14, 3, 0.82, 0.15], [14, 0.3, 0.82, 0.15], [50, 3, 0.23, 0], [50, 0.3, 0.05, 0]]) {
    const a = left(degrees, dust); assert.ok(Math.abs(a.now - now) < 0.03 && Math.abs(a.before - before) < 0.03, `${degrees} degrees, ${dust} of dust: ${a.now.toFixed(3)} is left in the gap, before ${a.before.toFixed(3)}`);
  }
});

test('the rays, the stars drawn one by one and the moving view all have the one law', () => {
  assert.ok(SPACE.includes('return vec3(1.0 - smoothstep(0.25, 0.6, a), 1.0 - smoothstep(0.035, 0.09, a), 0.5 / max(a, 0.02));') && SPACE.includes('return vec2(1.0 - (1.0 - way.x) * exp(-way.z * max(c2, 0.0)), way.y);'));
  for (const [name, text] of Object.entries({ RAYS_FS, FIELD_VS: FIELD_VS(''), LIT_FS })) assert.ok(text.includes('vec3 way = along(d.z)') && text.includes('along(way, c2)'), name);
});

test('the moving view\'s shortcut from above knows how much of a gap a slanting ray sees', () => {
  assert.ok(FACE_FS.includes('on = 0.42 + 0.58 * a2 / (3.2 - 2.2 * a2)') && FACE_FS.includes('broad + on * less - (1.0 - on) * vec2(0.12, 0.27) * broad'));
  // (as measured in the finest gas of the Milky Way and of a galaxy of thick dust, at four places each)
  for (const [degrees, seen] of [[14, 0.44], [28, 0.47], [50, 0.605], [65, 0.785], [80, 0.935]]) { const a = Math.sin((degrees * Math.PI) / 180) ** 2, on = 0.42 + (0.58 * a) / (3.2 - 2.2 * a); assert.ok(Math.abs(on - seen) < 0.03, `${degrees} degrees: ${on.toFixed(3)}`); }
});
