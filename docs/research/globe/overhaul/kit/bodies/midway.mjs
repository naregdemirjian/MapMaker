// node --disable-warning=ExperimentalWarning midway.mjs <au of the orange star>: the moment a moon stands midway between two suns 2.6 to 3.6 degrees apart: both its shadows on the disc, either side of the middle.
import { systemRound } from '../../../../../../src/ui/globe-bodies.ts';
import { aroundAt, nextMeeting, apart, shadowAt } from '../../../../../../src/globe3d/bodies.ts';
import { inventedWorld } from '../../../../../../src/globe3d/worlds.ts';
import { sys, star, planet, moon, H, T } from './scenes.mjs';
const w = inventedWorld({ name: 'x', R: 6371, tiltDeg: 21, dayHours: 24, yearDays: 1000, au: 2.2, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8.2, star: { lightSun: 3.8, teffK: 6600, S: 1.1, seed: 9 } });
const RAD = Math.PI / 180;
const s = systemRound(sys(star(1001, 'F'), star(1002, 'giant', +process.argv[2]), planet(H, 2.2, 6371, '#6fa8ff', { start: 120 }), moon(1005, H, 70_000, 900, '#d8d4cc')), H);
const at = (t) => aroundAt(w, s, t), sep = (t) => { const q = at(t); return apart(q.suns[0].at, q.suns[1].at) / RAD; };
let t = Date.parse(T); while (sep(t) > 5.5) t += 216e5;
for (let i = 0; i < 16; i++) {
  const m = nextMeeting(w, s, { front: 1005, back: 1001 }, t); t = m.time;
  const f = (u) => { const q = at(u), a = q.suns.find((x) => x.id === 1001), b = q.suns.find((x) => x.id === 1002), n = q.balls[0]; return apart(n.at, a.at) - apart(n.at, b.at); };
  let u = t - 864e5 / 3, best = u; for (; u < t + 864e5 / 3; u += 3e5) if (Math.abs(f(u)) < Math.abs(f(best))) best = u;
  const q = at(best);
  console.log(new Date(best).toISOString(), 'sep', sep(best).toFixed(2), q.suns.map((x) => { const h = shadowAt(x, q.balls[0], [0, 0, 0]); return `${x.id} S ${x.S.toFixed(2)} wide ${(Math.asin(x.R / Math.hypot(...x.at)) / RAD).toFixed(2)} off ${h.off.toFixed(0)} half ${h.half.toFixed(0)} full ${h.full.toFixed(0)}`; }).join(' | '));
  t += 36e5;
}
