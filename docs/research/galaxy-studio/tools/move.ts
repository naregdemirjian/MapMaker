import { galaxyCatalogue, galaxyModel, SYSTEM_ID_BASE } from '/home/user/MapMaker/src/space/galaxy.ts';
type G = Parameters<typeof galaxyCatalogue>[0];
const base: G = { kind: 'invented', seed: 4242, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
function compare(label: string, a: G, b: G) {
  const A = galaxyCatalogue(a), B = galaxyCatalogue(b);
  const sa = A.stars.filter((s) => s.id >= SYSTEM_ID_BASE), sb = B.stars.filter((s) => s.id >= SYSTEM_ID_BASE);
  const n = Math.min(sa.length, sb.length);
  const d: number[] = []; let sameName = 0;
  for (let i = 0; i < n; i++) { d.push(Math.hypot(sa[i].x - sb[i].x, sa[i].y - sb[i].y, sa[i].z - sb[i].z)); if (sa[i].name === sb[i].name) sameName++; }
  d.sort((x, y) => x - y);
  const q = (f: number) => Math.round(d[Math.floor(f * (d.length - 1))]);
  // neighbours kept: for the first 50 systems, share of its 5 nearest that are still among its 5 nearest
  let kept = 0, tot = 0;
  const near = (arr: typeof sa, i: number) => arr.map((s, j) => [j, Math.hypot(s.x - arr[i].x, s.y - arr[i].y)] as const).filter(([j]) => j !== i).sort((x, y) => x[1] - y[1]).slice(0, 5).map(([j]) => j);
  for (let i = 0; i < 50; i++) { const na = new Set(near(sa.slice(0, n), i)); for (const j of near(sb.slice(0, n), i)) { tot++; if (na.has(j)) kept++; } }
  console.log(`${label}: moved median ${q(0.5)} ly, 90% ${q(0.9)} ly (galaxy radius ${galaxyModel(a).radiusLy}); names kept ${sameName}/${n}; home name ${A.stars[0].name} -> ${B.stars[0].name}; 5-nearest kept ${(100 * kept / tot).toFixed(0)}%`);
}
compare('pitch 14 -> 15', base, { ...base, pitch: 15 });
compare('radius 50k -> 55k', base, { ...base, radiusLy: 55000 });
compare('bar on -> off', base, { ...base, bar: false });
compare('arms 4 -> 5', base, { ...base, arms: 5 });
compare('systems 600 -> 300 (prefix)', base, { ...base, systems: 300 });
compare('systems 600 -> 900 (prefix)', base, { ...base, systems: 900 });
compare('seed +1', base, { ...base, seed: 4243 });
const mw: G = { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
compare('MW systems 600 -> 3000', mw, { ...mw, systems: 3000 });
compare('MW seed +1', mw, { ...mw, seed: 2 });
