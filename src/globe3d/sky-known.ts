// What is known of the clouds about a place, for the sky's maker (D1045): for the Sun's place, the real sky's
// catalogued dark clouds and glowing clouds (scripts/sky-near-clouds.json: places and kinds, from Wikidata; no
// picture). A list gives where a cloud stands and what kind it is; how wide and how dense it is drawn follows by rule
// from how close together the listed clouds stand.

const RAD = Math.PI / 180;
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

/** The list as it is kept: dark clouds as [longitude, latitude (degrees), kind, cloud], glowing ones as [longitude, latitude, magnitude or 0, kiloparsecs or 0]. */
export interface SkyCloudList { dark: number[][]; pink: number[][] }

export interface SkyKnown {
  /** How far out the place's dust clouds are known (kpc): nearer than this none is placed by lot. */
  reach: number;
  /**
   * The dust clouds' blots, six numbers each: longitude and latitude from the place (degrees), radius (degrees),
   * weight (the optical depth through its middle), distance (kpc), and which of `ways` its cloud is.
   */
  dark: Float64Array;
  /**
   * The clouds the blots belong to, five numbers each: two places on the sky a degree apart (longitude, latitude;
   * degrees) along the way the cloud's gas is drawn out, and how many times longer than wide its shapes are (1: round).
   */
  ways: Float64Array;
  /** How far out the glowing clouds are known (kpc), and they, four numbers each: longitude, latitude, magnitude (0: not known), distance (kpc; 0: not known). */
  pinkReach: number;
  pink: Float64Array;
  /**
   * The thin dust near the place, between its clouds: the optical depth through it toward each direction (a map by
   * longitude from -180 and latitude from -90, in cells of `cell` degrees), and how far out it lies (kpc; half as
   * far again it has faded into the galaxy's own).
   */
  haze: { cell: number; depth: Float32Array; reach: number };
}

/**
 * The rule. A list of places cannot say how wide or how dense a cloud is; but where the atlas found many clumps side
 * by side the real band is dark, and as dark as they are many (tried against the band's light before, part by part of
 * the sky and latitude by latitude: the dimming goes with the number of clumps a square degree, whatever cloud they
 * belong to and however high they stand). So each clump brings the same amount of dust (`dust`: its optical depth
 * summed over the sky, square degrees), as one soft blot `veilWide` times as wide as the way to its third neighbour
 * (between `veilLeast` and `veilMost` degrees): crowded clumps run together into one dark cloud of their own shape,
 * and its fine shapes are the maker's, by lot. An atlas cloud with no clump named brings less (`thin`, against a
 * clump), as one small soft blot (`thinWide`, `thinLeast`, `thinMost`); a cloud of the older lists (found by eye on
 * photographs: the small dark clouds that show against the band) hardly any (`old`: measured against the sky before, a
 * cloud of those lists dims the band no more than its place among the atlas's clouds does, D1052; `oldWide`, `oldLeast`,
 * `oldMost`), never deeper through its middle than `oldDeep`. Between the clouds the thin dust near the place is as
 * thick as the listed clouds stand close (`haze`: its optical depth where one clump stands a square degree; an atlas
 * cloud with no clump counts `crowdThin` of a clump, an older list's `crowdOld`; evened over `crowdWide` degrees; it
 * lies within `hazeReach` kpc). A cloud of `great` clumps or more has a way of its own: its gas is drawn out along
 * the line its clumps stand in (at least `longLeast`, at most `longMost` times longer than wide), and the smaller
 * clouds within `near` degrees of its clumps go with it. How far off a cloud stands: `high`, `nearest`, `farthest`
 * (below).
 *
 * The dense gas (D1049). The lists name a dark thread piece by piece: along the real threads the listed places stand
 * in rows, a few tenths of a degree apart. So a share of each one's dust (`dense` of a clump's, `denseThin` of an
 * atlas cloud's, `denseOld` of an older list's) stands not in its wide blot but where the dense gas is: along the
 * lines that join listed places nearer than `link` degrees (the shortest tree through them, so no rings: a thread
 * `strand` degrees to either side), and `core` of it at the place itself (a blot `coreWide` of the way to its nearest
 * neighbour, between `coreLeast` and `coreMost` degrees; a place joined to none keeps all of it so). The clouds with
 * no great cloud near are gathered by the part of the sky they stand in (`cell` degrees a side): a cloud is a thing
 * of a few degrees.
 */
export const KNOWN_RULES = {
  dust: 1.6, veilWide: 2.5, veilLeast: 2.2, veilMost: 3.2, thin: 0.25, thinWide: 0.7, thinLeast: 0.5, thinMost: 1.2,
  old: 0.03, oldWide: 1.5, oldLeast: 0.6, oldMost: 1.6, oldDeep: 0.5,
  haze: 0.6, crowdWide: 3, crowdThin: 0.6, crowdOld: 0, hazeReach: 1.5,
  high: 0.06, nearest: 0.12, farthest: 2.5,
  great: 6, near: 5, longLeast: 1.6, longMost: 3,
  dense: 0.15, denseThin: 0.15, denseOld: 1, link: 0.9, strand: 0.25, core: 0, coreWide: 0.8, coreLeast: 0.5, coreMost: 1.0,
  cell: 15,
};

/** A number from 0 to 1 for a place on the sky (so that a cloud's lot does not depend on the list's order). */
const lotAt = (l: number, b: number, k: number): number => { const s = Math.sin(l * 12.9898 + b * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

/** The thin dust's map: its cells' size (degrees). */
const HAZE_CELL = 2;

export function knownSky(list: SkyCloudList): SkyKnown {
  const rules = KNOWN_RULES, blots: number[] = [];
  // The clouds sorted by latitude: neighbours are looked for within a band.
  const use = list.dark.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]), n = use.length;
  const vx = new Float64Array(n), vy = new Float64Array(n), vz = new Float64Array(n);
  use.forEach((c, k) => { const l = c[0] * RAD, b = c[1] * RAD; vx[k] = Math.cos(b) * Math.cos(l); vy[k] = Math.cos(b) * Math.sin(l); vz[k] = Math.sin(b); });
  const BAND = 4, near = Math.cos(BAND * RAD);
  // The thin dust near the place: as thick toward each direction as the catalogue's clouds stand there (a clump
  // counts whole, an atlas cloud with no clump and an older list's cloud for less), smoothed over a few degrees.
  const LON = 360 / HAZE_CELL, LAT = 180 / HAZE_CELL, depth = new Float32Array(LON * LAT);
  {
    const sig = rules.crowdWide * RAD, far = 3 * rules.crowdWide, cosFar = Math.cos(far * RAD), counts = [rules.crowdOld, rules.crowdThin, 1];
    let from = 0, to = 0;
    for (let j = 0; j < LAT; j++) {
      const lat = -90 + (j + 0.5) * HAZE_CELL, cb = Math.cos(lat * RAD), sb = Math.sin(lat * RAD);
      while (from < n && use[from][1] < lat - far) from++;
      while (to < n && use[to][1] <= lat + far) to++;
      for (let i = 0; i < LON; i++) {
        const lon = (-180 + (i + 0.5) * HAZE_CELL) * RAD, x = cb * Math.cos(lon), y = cb * Math.sin(lon);
        let sum = 0;
        for (let k = from; k < to; k++) {
          const c = vx[k] * x + vy[k] * y + vz[k] * sb;
          if (c > cosFar) { const d = Math.acos(Math.min(c, 1)); sum += counts[use[k][2]] * Math.exp((-0.5 * d * d) / (sig * sig)); }
        }
        // (Clouds a square degree, then the optical depth.)
        depth[j * LON + i] = (rules.haze * sum) / (2 * Math.PI * rules.crowdWide * rules.crowdWide);
      }
    }
  }
  // The clouds with clumps: which clumps each holds.
  const held = new Map<number, number[]>();
  for (let k = 0; k < n; k++) if (use[k][2] === 2 && use[k][3] > 0) { const m = held.get(use[k][3]); if (m) m.push(k); else held.set(use[k][3], [k]); }
  // A cloud's clumps stand at one distance: by how far off the plane they lie (the middle one).
  const off = new Map<number, number>();
  for (const [id, m] of held) { const lats = m.map((k) => use[k][1]).sort((a, b) => a - b); off.set(id, lats[Math.floor(lats.length / 2)]); }
  // The great clouds' ways: the line their clumps stand in on the sky (the long way of their scatter about their middle).
  const ways: number[] = [0, 0, 1, 0, 1];                                              // (the first: the clouds with no way)
  const wayOf = new Map<number, number>(), greats: { way: number; at: number[] }[] = [];
  for (const [id, m] of [...held].sort((a, b) => a[0] - b[0])) {
    if (m.length < rules.great) continue;
    let mx = 0, my = 0, mz = 0;
    for (const k of m) { mx += vx[k]; my += vy[k]; mz += vz[k]; }
    const mn = Math.hypot(mx, my, mz); mx /= mn; my /= mn; mz /= mn;
    // (East and north at the middle.)
    const eh = Math.hypot(mx, my) || 1, ex = -my / eh, ey = mx / eh, nx = -(mz * mx) / eh, ny = -(mz * my) / eh, nz = eh;
    let cee = 0, cen = 0, cnn = 0;
    for (const k of m) { const e = vx[k] * ex + vy[k] * ey, v = vx[k] * nx + vy[k] * ny + vz[k] * nz; cee += e * e; cen += e * v; cnn += v * v; }
    const ang = 0.5 * Math.atan2(2 * cen, cee - cnn), half = Math.hypot(0.5 * (cee - cnn), cen), mean = 0.5 * (cee + cnn);
    const long = clamp(Math.sqrt((mean + half) / Math.max(mean - half, 1e-12)), rules.longLeast, rules.longMost);
    // (Two places a degree apart along the way.)
    const ca = Math.cos(ang), sa = Math.sin(ang), wx = ca * ex + sa * nx, wy = ca * ey + sa * ny, wz = sa * nz, h = 0.5 * RAD;
    const end = (sg: number): number[] => { const x = mx + sg * h * wx, y = my + sg * h * wy, z = mz + sg * h * wz; return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD]; };
    wayOf.set(id, ways.length / 5); greats.push({ way: ways.length / 5, at: m });
    ways.push(...end(-1), ...end(1), long);
  }
  // A smaller cloud goes with the great cloud whose clump is nearest, if one is near.
  const cosNear = Math.cos(rules.near * RAD);
  const goesWith = (k: number): number => {
    let best = cosNear, way = 0;
    for (const g of greats) for (const j of g.at) { const c = vx[j] * vx[k] + vy[j] * vy[k] + vz[j] * vz[k]; if (c > best) { best = c; way = g.way; } }
    return way;
  };
  // How far: the atlas found its clouds against the stars behind them, so they are not far; and a cloud far from the
  // plane on the sky must be near, since the dust lies low: a cloud is taken to stand `high` kpc from the plane,
  // between `nearest` and `farthest` kpc away, give or take a quarter. (A rule: Wikidata has few of their distances.)
  const farOf = (b: number, lot: number): number => clamp(rules.high / Math.max(Math.abs(Math.sin(b * RAD)), 1e-3), rules.nearest, rules.farthest) * (0.75 + 0.5 * lot);
  // Each one's third nearest neighbour (a clump's among the clumps; farther than four degrees counts as that far).
  const third = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const b = use[k][1], clump = use[k][2] === 2;
    let d1 = BAND, d2 = BAND, d3 = BAND;
    for (let s = -1; s <= 1; s += 2) for (let j = k + s; j >= 0 && j < n && Math.abs(use[j][1] - b) < BAND; j += s) {
      // (A clump's neighbours are clumps; an atlas cloud's, the atlas' clouds and clumps; an older list's, all.)
      if (use[j][2] < Math.min(use[k][2], 1) || (clump && use[j][2] !== 2)) continue;
      const c = vx[j] * vx[k] + vy[j] * vy[k] + vz[j] * vz[k];
      if (c < near) continue;
      const d = Math.acos(Math.min(c, 1)) / RAD;
      if (d < d1) { d3 = d2; d2 = d1; d1 = d; } else if (d < d2) { d3 = d2; d2 = d; } else if (d < d3) d3 = d;
    }
    third[k] = d3;
  }
  // The shortest tree through the listed places nearer than `link`: the threads.
  const linkCos = Math.cos(rules.link * RAD), pairs: number[][] = [];
  const nearest = new Float64Array(n).fill(BAND);
  for (let k = 0; k < n; k++) for (let j = k + 1; j < n && use[j][1] - use[k][1] < BAND; j++) {
    const c = vx[j] * vx[k] + vy[j] * vy[k] + vz[j] * vz[k];
    if (c < near) continue;
    const d = Math.acos(Math.min(c, 1)) / RAD;
    if (d < nearest[k]) nearest[k] = d;
    if (d < nearest[j]) nearest[j] = d;
    if (c > linkCos) pairs.push([d, k, j]);
  }
  pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const root = new Int32Array(n).map((_, i) => i), find = (i: number): number => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
  const joins: number[][] = [], joined = new Int32Array(n);
  for (const [, a, b] of pairs) { const ra = find(a), rb = find(b); if (ra === rb) continue; root[ra] = rb; joins.push([a, b]); joined[a]++; joined[b]++; }
  // The clouds with no great cloud near: by the part of the sky they stand in.
  const cellWay = new Map<number, number>();
  const wayIn = (l: number, b: number): number => {
    const key = Math.floor((((l % 360) + 360) % 360) / rules.cell) * 64 + Math.floor((b + 90) / rules.cell);
    let w = cellWay.get(key);
    if (w === undefined) { w = ways.length / 5; cellWay.set(key, w); ways.push(0, 0, 1, 0, 1); }
    return w;
  };
  const far = new Float64Array(n), way = new Int32Array(n), dense = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const [l, b, kind, id] = use[k], clump = kind === 2, d3 = third[k];
    far[k] = clump && id > 0 ? farOf(off.get(id)!, lotAt(id, 0.5, 2)) : farOf(b, lotAt(l, b, 1));
    way[k] = (clump && wayOf.get(id)) || goesWith(k) || wayIn(l, b);
    if (kind === 0) {
      if (rules.old <= 0) continue;
      const dust = rules.old * rules.dust, wide = dust * (1 - rules.denseOld);
      dense[k] = dust - wide;
      if (wide > 0) { const r = clamp(rules.oldWide * d3, rules.oldLeast, rules.oldMost); blots.push(l, b, r, Math.min(wide / (2 * Math.PI * r * r), rules.oldDeep), far[k], way[k]); }
      continue;
    }
    // (A cloud alone is a small one: the atlas lists every cloud it could tell from the sky about it.)
    const dust = rules.dust * (clump ? 1 : rules.thin), share = clump ? rules.dense : rules.denseThin;
    const r = clump ? clamp(rules.veilWide * d3, rules.veilLeast, rules.veilMost) : clamp(rules.thinWide * d3, rules.thinLeast, rules.thinMost);
    dense[k] = dust * share;
    if (share < 1) blots.push(l, b, r, (dust * (1 - share)) / (2 * Math.PI * r * r), far[k], way[k]);
  }
  // The dense gas: a core at each place, and the threads between the joined ones (each a row of small blots).
  for (let k = 0; k < n; k++) {
    if (dense[k] <= 0) continue;
    const dust = dense[k] * (joined[k] > 0 ? rules.core : 1), r = clamp(rules.coreWide * nearest[k], rules.coreLeast, rules.coreMost);
    if (dust > 0) blots.push(use[k][0], use[k][1], r, dust / (2 * Math.PI * r * r), far[k], way[k]);
  }
  const sr = rules.strand, step = 0.8 * sr;
  for (const [a, b] of joins) {
    const dust = (dense[a] / joined[a] + dense[b] / joined[b]) * (1 - rules.core);
    if (dust <= 0) continue;
    const c = clamp(vx[a] * vx[b] + vy[a] * vy[b] + vz[a] * vz[b], -1, 1), len = Math.acos(c) / RAD, m = Math.max(1, Math.round(len / step));
    for (let i = 0; i < m; i++) {
      const t = (i + 0.5) / m, x = vx[a] + t * (vx[b] - vx[a]), y = vy[a] + t * (vy[b] - vy[a]), z = vz[a] + t * (vz[b] - vz[a]), h = Math.hypot(x, y, z);
      const k = t < 0.5 ? a : b;
      blots.push(Math.atan2(y, x) / RAD, Math.asin(z / h) / RAD, sr, dust / m / (2 * Math.PI * sr * sr), far[k], way[k]);
    }
  }
  const pink = new Float64Array(list.pink.length * 4);
  list.pink.forEach((p, i) => pink.set([p[0], p[1], p[2] ?? 0, p[3] ?? 0], i * 4));
  return { reach: 2.0, dark: Float64Array.from(blots), ways: Float64Array.from(ways), pinkReach: 2.6, pink, haze: { cell: HAZE_CELL, depth, reach: rules.hazeReach } };
}
