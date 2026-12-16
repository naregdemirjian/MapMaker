// Prototype (scratch only): star systems placed per id from their own random numbers, in the galaxy's own frame
// (share of the radius, arm by weighted rendezvous hashing, offset across the arm in arm widths), so that a change
// of shape carries them along. Compared with today's v1 rule on the same edits.
import { armPoint, type GalaxyArm } from '/home/user/MapMaker/src/space/galaxy.ts';
const RAD = Math.PI / 180;
const h32 = (x: number) => { x = Math.imul(x ^ (x >>> 16), 0x7feb352d); x = Math.imul(x ^ (x >>> 15), 0x846ca68b); return (x ^ (x >>> 16)) >>> 0; };
const u = (seed: number, i: number, k: number) => (h32(h32(seed) ^ h32(i * 31 + k)) + 0.5) / 4294967296;
const gauss = (a: number, b: number) => Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b);
interface Shape { R: number; arms: Array<{ id: number; phase: number; pitch: number; weight: number }>; armShare: number }
function arms(s: Shape): GalaxyArm[] { return s.arms.map((a) => ({ name: '', rRef: s.R * 0.45, betaRef: a.phase, pitch: a.pitch, from: -200, to: 220, width: s.R * 0.04, weight: a.weight })); }
function place(s: Shape, seed: number, i: number): [number, number, number] {
  const A = arms(s);
  const rf = 0.1 + 0.9 * Math.sqrt(u(seed, i, 1));       // share of the radius (fixed per system)
  const R = rf * s.R;
  const z = gauss(u(seed, i, 5), u(seed, i, 6)) * s.R * 0.007;
  if (u(seed, i, 0) < s.armShare) {
    // weighted rendezvous: the arm with the highest u^(1/w) (keyed by the arm's own id, not its index)
    let best = -1, k = 0;
    s.arms.forEach((a, j) => { const v = Math.pow(u(seed, i, 100 + a.id), 1 / a.weight); if (v > best) { best = v; k = j; } });
    const a = A[k];
    const beta = a.betaRef - Math.log(R / a.rRef) / Math.tan(a.pitch * RAD) / RAD;
    const [x, y] = armPoint(a, beta);
    const across = gauss(u(seed, i, 3), u(seed, i, 4)) * a.width;
    const th = Math.atan2(y, x);
    return [x + Math.cos(th) * across, y + Math.sin(th) * across, z];
  }
  // the disc: its angle measured from the first arm's line at that radius (so it twists with the arms)
  const a = A[0];
  const beta0 = a.betaRef - Math.log(R / a.rRef) / Math.tan(a.pitch * RAD) / RAD;
  const th = Math.PI - beta0 * RAD + u(seed, i, 2) * 2 * Math.PI;
  return [R * Math.cos(th), R * Math.sin(th), z];
}
function compare(label: string, a: Shape, b: Shape, n = 600, seed = 4242) {
  const P = Array.from({ length: n }, (_, i) => place(a, seed, i)), Q = Array.from({ length: n }, (_, i) => place(b, seed, i));
  const d = P.map((p, i) => Math.hypot(p[0] - Q[i][0], p[1] - Q[i][1])).sort((x, y) => x - y);
  const near = (arr: typeof P, i: number) => arr.map((s, j) => [j, Math.hypot(s[0] - arr[i][0], s[1] - arr[i][1])] as const).filter(([j]) => j !== i).sort((x, y) => x[1] - y[1]).slice(0, 5).map(([j]) => j);
  let kept = 0, tot = 0;
  for (let i = 0; i < 50; i++) { const na = new Set(near(P, i)); for (const j of near(Q, i)) { tot++; if (na.has(j)) kept++; } }
  console.log(`${label}: moved median ${Math.round(d[n >> 1])} ly, 90% ${Math.round(d[Math.floor(n * 0.9)])} ly; 5-nearest kept ${(100 * kept / tot).toFixed(0)}%`);
}
const four: Shape = { R: 50000, armShare: 0.62, arms: [0, 1, 2, 3].map((k) => ({ id: k, phase: 90 * k, pitch: 14, weight: k % 2 ? 0.6 : 1 })) };
compare('pitch 14 -> 15', four, { ...four, arms: four.arms.map((a) => ({ ...a, pitch: 15 })) });
compare('radius 50k -> 55k', four, { ...four, R: 55000 });
compare('a fifth arm added (weight 0.6)', four, { ...four, arms: [...four.arms, { id: 4, phase: 45, pitch: 14, weight: 0.6 }] });
compare('one arm taken away', four, { ...four, arms: four.arms.slice(0, 3) });
compare('arms turned 10 degrees', four, { ...four, arms: four.arms.map((a) => ({ ...a, phase: a.phase + 10 })) });
