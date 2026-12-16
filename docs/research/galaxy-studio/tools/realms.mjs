// Review check (scratch): do realms stay whole when the systems ride the galaxy by per-system rendezvous
// (the prototype in ../ride.ts, copied here without imports)? A realm = a held system and its nearest neighbours.
const RAD = Math.PI / 180;
const h32 = (x) => { x = Math.imul(x ^ (x >>> 16), 0x7feb352d); x = Math.imul(x ^ (x >>> 15), 0x846ca68b); return (x ^ (x >>> 16)) >>> 0; };
const u = (seed, i, k) => (h32(h32(seed) ^ h32(i * 31 + k)) + 0.5) / 4294967296;
const gauss = (a, b) => Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b);
function armPoint(a, beta) { const R = a.rRef * Math.exp(-(beta - a.betaRef) * RAD * Math.tan(a.pitch * RAD)); const th = Math.PI - beta * RAD; return [R * Math.cos(th), R * Math.sin(th)]; }
function arms(s) { return s.arms.map((a) => ({ rRef: s.R * 0.45, betaRef: a.phase, pitch: a.pitch, width: s.R * 0.04, weight: a.weight })); }
function place(s, seed, i) {
  const A = arms(s);
  const rf = 0.1 + 0.9 * Math.sqrt(u(seed, i, 1));
  const R = rf * s.R;
  if (u(seed, i, 0) < s.armShare) {
    let best = -1, k = 0;
    s.arms.forEach((a, j) => { const v = Math.pow(u(seed, i, 100 + a.id), 1 / a.weight); if (v > best) { best = v; k = j; } });
    const a = A[k];
    const beta = a.betaRef - Math.log(R / a.rRef) / Math.tan(a.pitch * RAD) / RAD;
    const [x, y] = armPoint(a, beta);
    const across = gauss(u(seed, i, 3), u(seed, i, 4)) * a.width;
    const th = Math.atan2(y, x);
    return { x: x + Math.cos(th) * across, y: y + Math.sin(th) * across, carrier: s.arms[k].id };
  }
  const a = A[0];
  const beta0 = a.betaRef - Math.log(R / a.rRef) / Math.tan(a.pitch * RAD) / RAD;
  const th = Math.PI - beta0 * RAD + u(seed, i, 2) * 2 * Math.PI;
  return { x: R * Math.cos(th), y: R * Math.sin(th), carrier: 'disc' };
}
const N = 600, SEED = 4242, REALMS = 12, PER = 28; // 12 realms of 28 systems = 336 held (the design's "12 realms hold 340")
const four = { R: 50000, armShare: 0.62, arms: [0, 1, 2, 3].map((k) => ({ id: k, phase: 90 * k, pitch: 14, weight: k % 2 ? 0.6 : 1 })) };
const P = Array.from({ length: N }, (_, i) => place(four, SEED, i));
// realms: pick 12 arm systems spread out, each with its 27 nearest unclaimed neighbours (a compact realm on one arm)
const claimed = new Set(); const realms = [];
const seeds = P.map((p, i) => i).filter((i) => P[i].carrier !== 'disc' && Math.hypot(P[i].x, P[i].y) > 15000);
for (let r = 0; realms.length < REALMS && r < seeds.length; r++) {
  const c = seeds[Math.floor(u(77, r, 9) * seeds.length)];
  if (claimed.has(c)) continue;
  const near = P.map((p, j) => [j, Math.hypot(p.x - P[c].x, p.y - P[c].y)]).filter(([j]) => !claimed.has(j)).sort((a, b) => a[1] - b[1]).slice(0, PER).map(([j]) => j);
  near.forEach((j) => claimed.add(j)); realms.push(near);
}
function judge(label, shape) {
  const Q = Array.from({ length: N }, (_, i) => place(shape, SEED, i));
  let switched = 0, split = 0, far = 0, held = 0; const perRealm = [];
  for (const realm of realms) {
    // where the realm is after: the median position of its members; a member is "cut off" if it lies more than
    // 3 times the realm's own spread (after) from that middle, or changed carrier
    const mx = realm.map((j) => Q[j].x).sort((a, b) => a - b)[PER >> 1], my = realm.map((j) => Q[j].y).sort((a, b) => a - b)[PER >> 1];
    const d0 = realm.map((j) => Math.hypot(P[j].x - P[realm[0]].x, P[j].y - P[realm[0]].y)).sort((a, b) => a - b);
    const spread = Math.max(2000, d0[Math.floor(PER * 0.8)]);
    let cut = 0, sw = 0;
    for (const j of realm) { held++; if (Q[j].carrier !== P[j].carrier) { sw++; switched++; } if (Math.hypot(Q[j].x - mx, Q[j].y - my) > 3 * spread) { cut++; far++; } }
    if (cut > 0) split++;
    perRealm.push(`${sw}/${cut}`);
  }
  console.log(`${label}: held systems that changed carrier ${switched}/${held}; members cut off from their realm ${far}; realms broken ${split}/${realms.length}  [per realm switched/cut: ${perRealm.join(' ')}]`);
}
judge('winding 14 -> 15', { ...four, arms: four.arms.map((a) => ({ ...a, pitch: 15 })) });
judge('a fifth arm added', { ...four, arms: [...four.arms, { id: 4, phase: 45, pitch: 14, weight: 0.6 }] });
judge('one arm taken away (id 3)', { ...four, arms: four.arms.slice(0, 3) });
judge('arms 4 -> 2 (what Bar strong works out)', { ...four, arms: four.arms.filter((a) => a.id === 0 || a.id === 2) });
judge('a ring as a carrier, weight 0.6 (here: a sixth "arm" id 9 at the bar ends)', { ...four, arms: [...four.arms, { id: 9, phase: 0, pitch: 89, weight: 0.6 }] });
