// Phase 3 of the foundation plan: how fast a planet's plates move today, and how much sea floor its boundaries make
// and take in. For each planet: the plates' speed over the surface (root mean square, km a million years), over
// continents and over sea floor; and along today's boundary lines (as the features stage draws them), the two plates'
// motion against each other across the line (the plates by what moves as one): the length opening, closing and
// sliding (thousand km; sliding: across under half of along), the mean rate across (km a million years) and the
// area made and taken in (million km2 a million years). The Earth: about 40 root mean square; ridges 67 thousand
// km opening at 45 on average, about 3 million km2 of floor made in a million years; trenches 51 thousand km.
//   [WELD=...] [CAPT=...] [SUBD=...] node speeds.ts <seed> [<seed> ...]
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const set = (env: string | undefined, obj: any, name: string) => { for (const kv of (env ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (obj && k in obj) obj[k] = Number(v); else throw new Error(`No ${name} setting ${k}`); } };
set(process.env.WELD, (await import(`${R0}/src/planet/tectonics/shape.ts`)).WELD, 'WELD');
set(process.env.SUBD, (await import(`${R0}/src/planet/tectonics/reorganise.ts`)).SUBDUCTION, 'SUBD');
set(process.env.CAPT, (await import(`${R0}/src/planet/tectonics/reorganise.ts`)).CAPTURE, 'CAPT');
const mesh = meshAt(5), n = mesh.n, R = 6371, X = mesh.xyz; let tot = 0; for (let c = 0; c < n; c++) tot += mesh.area[c];
const rows: number[][] = [];
for (const seed of process.argv.slice(2).map(Number)) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }, pipe = new Pipeline(new LocalExecutor());
  const tec = (await pipe.product('tectonics', def, P)).data as any, ft = (await pipe.product('features', def, P)).data as any;
  const F = tec.times.length, o = (F - 1) * n, rot = tec.frameRotations[F - 1];
  const ids = new Map<string, number>(), unit = new Int32Array(n), om: number[][] = [];
  for (let c = 0; c < n; c++) { const p = tec.plates[o + c], k = `${rot[8 * p + 4].toPrecision(9)},${rot[8 * p + 5].toPrecision(9)},${rot[8 * p + 6].toPrecision(9)}`; if (!ids.has(k)) { ids.set(k, ids.size); om.push([rot[8 * p + 4], rot[8 * p + 5], rot[8 * p + 6]]); } unit[c] = ids.get(k)!; }
  const velAt = (u: number, x: number, y: number, z: number) => { const w = om[u]; return [(w[1] * z - w[2] * y) * R, (w[2] * x - w[0] * z) * R, (w[0] * y - w[1] * x) * R]; };
  let s2 = 0, sc = 0, ac = 0, so = 0, ao = 0;
  for (let c = 0; c < n; c++) {
    const v = velAt(unit[c], X[3 * c], X[3 * c + 1], X[3 * c + 2]), q = v[0] * v[0] + v[1] * v[1] + v[2] * v[2], a = mesh.area[c] / tot;
    s2 += a * q;
    if (tec.kinds[o + c] === 2) { sc += a * q; ac += a; } else { so += a * q; ao += a; }
  }
  const near = (c: number) => { const s = new Set<number>([c]); for (let d = 0; d < 2; d++) for (const x of [...s]) for (let e = mesh.nbrStart[x]; e < mesh.nbrStart[x + 1]; e++) s.add(mesh.nbr[e]); return [...s]; };
  let openL = 0, openA = 0, closeL = 0, closeA = 0, slideL = 0, hint = 0;
  for (let l = 0; l + 1 < ft.lineStart.length; l++) for (let k = ft.lineStart[l]; k + 1 < ft.lineStart[l + 1]; k++) {
    const ax = ft.lineXyz[3 * k], ay = ft.lineXyz[3 * k + 1], az = ft.lineXyz[3 * k + 2], bx = ft.lineXyz[3 * k + 3], by = ft.lineXyz[3 * k + 4], bz = ft.lineXyz[3 * k + 5];
    const len = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by + az * bz))) * R;
    let mx = ax + bx, my = ay + by, mz = az + bz; const ml = Math.hypot(mx, my, mz) || 1; mx /= ml; my /= ml; mz /= ml;
    hint = walkNearest(mesh, mx, my, mz, hint);
    const cells = near(hint), count = new Map<number, number>();
    for (const c of cells) count.set(unit[c], (count.get(unit[c]) ?? 0) + 1);
    const two = [...count.entries()].sort((p, q) => q[1] - p[1]).slice(0, 2).map((e) => e[0]);
    if (two.length < 2 || !(len > 0)) continue;
    // From the first plate's cells near the stretch to the second's; the second's motion against the first's.
    const cen = [[0, 0, 0], [0, 0, 0]];
    for (const c of cells) { const i = two.indexOf(unit[c]); if (i >= 0) { cen[i][0] += X[3 * c]; cen[i][1] += X[3 * c + 1]; cen[i][2] += X[3 * c + 2]; } }
    const d = [cen[1][0] / count.get(two[1])! - cen[0][0] / count.get(two[0])!, cen[1][1] / count.get(two[1])! - cen[0][1] / count.get(two[0])!, cen[1][2] / count.get(two[1])! - cen[0][2] / count.get(two[0])!];
    const t = [bx - ax, by - ay, bz - az], tl = Math.hypot(t[0], t[1], t[2]) || 1;
    // The line's normal in the surface, turned towards the second plate.
    let nx = (t[1] * mz - t[2] * my) / tl, ny = (t[2] * mx - t[0] * mz) / tl, nz = (t[0] * my - t[1] * mx) / tl;
    if (nx * d[0] + ny * d[1] + nz * d[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const v0 = velAt(two[0], mx, my, mz), v1 = velAt(two[1], mx, my, mz), dv = [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]];
    const across = dv[0] * nx + dv[1] * ny + dv[2] * nz, along = Math.abs((dv[0] * t[0] + dv[1] * t[1] + dv[2] * t[2]) / tl);
    if (Math.abs(across) < 0.5 * along) slideL += len;
    else if (across > 0) { openL += len; openA += len * across; } else { closeL += len; closeA -= len * across; }
  }
  rows.push([Math.sqrt(s2), Math.sqrt(sc / ac), Math.sqrt(so / ao), openL / 1000, openA / openL, openA / 1e6, closeL / 1000, closeA / closeL, closeA / 1e6, slideL / 1000]);
}
const mid = (k: number) => { const a = rows.map((r) => r[k]).sort((x, y) => x - y); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
console.log(`${rows.length} planets, the middle of each: speed ${mid(0).toFixed(0)} km/Myr (continents ${mid(1).toFixed(0)}, sea floor ${mid(2).toFixed(0)}); opening ${mid(3).toFixed(0)}k km at ${mid(4).toFixed(0)}, ${mid(5).toFixed(2)} M km2/Myr; closing ${mid(6).toFixed(0)}k km at ${mid(7).toFixed(0)}, ${mid(8).toFixed(2)} M km2/Myr; sliding ${mid(9).toFixed(0)}k km`);
