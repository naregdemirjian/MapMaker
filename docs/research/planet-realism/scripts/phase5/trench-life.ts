// Phase 2's work after D313: how long a planet's closing boundaries stay where they are. An island chain is built
// over tens of millions of years above one trench; if trenches come and go, what they build is smeared thin.
// At each moment kept of a history (every 25 Myr): the cells where two plates (by what moves as one) close on each
// other by more than 10 km a million years. Then, of today's closing cells, the share that had a closing cell within
// 300 km of them 25, 50, 100 and 150 million years before; the same for every earlier moment, in the middle; and
// what chance alone would give (the share of the planet that lies within 300 km of a closing boundary).
//   [WELD=...] [SUBD=...] [CAPT=...] node trench-life.ts <seed> [<seed> ...]
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in sh.WELD)) throw new Error(`No WELD setting ${k}`); sh.WELD[k] = Number(v); } }
{ const ro = await import(`${R0}/src/planet/tectonics/reorganise.ts`); for (const [env, obj] of [[process.env.SUBD, ro.SUBDUCTION], [process.env.CAPT, ro.CAPTURE]] as const) for (const kv of (env ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in obj)) throw new Error(`No setting ${k}`); (obj as any)[k] = Number(v); } }
const mesh = meshAt(5), n = mesh.n, X = mesh.xyz, R = 6371, LAGS = [1, 2, 4, 6];
const rows: number[][] = [], all: number[][] = [], chance: number[] = [];
for (const seed of process.argv.slice(2).map(Number)) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true };
  const tec = (await new Pipeline(new LocalExecutor()).product('tectonics', def, P)).data as any, F = tec.times.length;
  const closing: Uint8Array[] = [];
  for (let f = 0; f < F; f++) {
    const o = f * n, rot = tec.frameRotations[f], m = new Uint8Array(n);
    const vel = (c: number) => { const p = tec.plates[o + c], wx = rot[8 * p + 4], wy = rot[8 * p + 5], wz = rot[8 * p + 6], x = X[3 * c], y = X[3 * c + 1], z = X[3 * c + 2]; return [(wy * z - wz * y) * R, (wz * x - wx * z) * R, (wx * y - wy * x) * R]; };
    for (let c = 0; c < n; c++) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) {
      const j = mesh.nbr[e];
      if (j <= c || tec.plates[o + j] === tec.plates[o + c]) continue;
      const a = vel(c), b = vel(j), d = [X[3 * j] - X[3 * c], X[3 * j + 1] - X[3 * c + 1], X[3 * j + 2] - X[3 * c + 2]], dl = Math.hypot(d[0], d[1], d[2]) || 1;
      if (((b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1] + (b[2] - a[2]) * d[2]) / dl < -10) { m[c] = 1; m[j] = 1; }
    }
    closing.push(m);
  }
  // Within 300 km: the cell, its neighbours, or theirs (cells are 240 km apart).
  const near = (m: Uint8Array, c: number) => { if (m[c]) return true; for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (m[mesh.nbr[e]]) return true; return false; };
  const share = (f: number, lag: number) => { let k = 0, t = 0; for (let c = 0; c < n; c++) if (closing[f][c]) { t++; if (near(closing[f - lag], c)) k++; } return t ? (100 * k) / t : NaN; };
  // By chance alone: the share of the whole planet within 300 km of a closing cell.
  { let k = 0; for (let c = 0; c < n; c++) if (near(closing[F - 1], c)) k++; chance.push((100 * k) / n); }
  rows.push(LAGS.map((lag) => share(F - 1, lag)));
  all.push(LAGS.map((lag) => { const v: number[] = []; for (let f = 8; f < F; f++) v.push(share(f, lag)); v.sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; }));
}
const mid = (R2: number[][], k: number) => { const v = R2.map((r) => r[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
console.log(`${rows.length} planets, the middle of each: of today's closing boundary, the share that was closing within 300 km ` + LAGS.map((lag, k) => `${25 * lag} Myr before: ${mid(rows, k).toFixed(0)} %`).join('; '));
console.log(`   through the last 300 Myr of each history: ` + LAGS.map((lag, k) => `${25 * lag} Myr before: ${mid(all, k).toFixed(0)} %`).join('; '));
chance.sort((a, b) => a - b); console.log(`   by chance alone (the share of the whole planet within 300 km of a closing boundary today): ${chance[Math.floor(chance.length / 2)].toFixed(0)} %`);
