// How a kept galaxy's dust lies across its rings (live.mjs): ask <port> across <tiny|draft|whole> '<the list as side has it>': for each ring, from inside to outside in its own breadths, the dust's column on the mean and its densest tenth
const { K } = B, [fineness, list] = A, out = [];
for (const [id, o] of Object.entries(JSON.parse(list))) {
  const plan = B.milkyWayTrial(o), g = K[`${fineness} ${o.of ?? ''} ${o.start ?? ''} ${o.ground ?? ''}`]; if (!g) { out.push(`${id}: not made`); continue; }
  const a = g.making.made.dust, n = Math.round(Math.sqrt(a.length));
  for (const r of plan.s.rings ?? []) {
    const row = []; for (let q = -3.5; q <= 3.5; q += 0.5) { const v = []; for (let i = 0; i < r.x.length - 1; i++) { const l = Math.hypot(r.x[i], r.y[i]), f = (l + q * r.wide) / l, u = Math.floor(((r.x[i] * f + 20) / 40) * n), w = Math.floor(((r.y[i] * f + 20) / 40) * n); v.push(a[w * n + u]); } v.sort((x, y) => y - x); row.push(`${q}: ${(v.reduce((t, x) => t + x, 0) / v.length).toFixed(2)} (${v[Math.floor(v.length / 10)].toFixed(2)})`); }
    out.push(`${id}, ring ${r.kind}, wide ${r.wide}, dust ${r.dust}, births ${r.births}: ${row.join('  ')}`);
  }
}
return out.join('\n');
