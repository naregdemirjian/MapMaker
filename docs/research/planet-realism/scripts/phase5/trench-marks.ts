// Each step: the cells marked as a trench by the step (where crust was consumed in this step) beside the cells
// where one plate really goes down under another by their motions (the boundary's direction over 3 rings).
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any;
let steps = 0, flagged = 0, real = 0, dtSum = 0, last = 0, rateSum = 0;
G.__mmStep = (state: any) => {
  if (state.time < 100) { last = state.time; return; }
  steps++; dtSum += state.time - last; last = state.time;
  if (steps % 5) { return; }
  const { mesh, owner, ref, plates, subducting } = state, { xyz, nbrStart, nbr, n } = mesh;
  for (let c = 0; c < n; c++) if (subducting[c] >= 0) flagged++;
  for (let c = 0; c < n; c++) {
    const up = owner[c]; if (up < 0) continue;
    // an upper-side boundary cell: a neighbour of another group whose crust is sea floor
    let lo = -1;
    for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k], o = owner[j]; if (o >= 0 && o !== up && groupOf(state, o) !== groupOf(state, up) && plates[o].kind[ref[j]] === 1) { lo = o; break; } }
    if (lo < 0) continue;
    const seen = new Set<number>([c]); let front = [c];
    const a = [0, 0, 0], b = [0, 0, 0]; let na = 0, nb = 0, ageA = 0, ageB = 0;
    for (let ring = 0; ring <= 3; ring++) {
      const next: number[] = [];
      for (const j of front) {
        if (owner[j] === up) { a[0] += xyz[3 * j]; a[1] += xyz[3 * j + 1]; a[2] += xyz[3 * j + 2]; na++; if (ring <= 1) ageA += plates[up].kind[ref[j]] === 1 ? plates[up].age[ref[j]] : -1e4; }
        else if (owner[j] === lo) { b[0] += xyz[3 * j]; b[1] += xyz[3 * j + 1]; b[2] += xyz[3 * j + 2]; nb++; if (ring <= 1) ageB += plates[lo].age[ref[j]]; }
        for (let k = nbrStart[j]; k < nbrStart[j + 1]; k++) { const i = nbr[k]; if (!seen.has(i)) { seen.add(i); next.push(i); } }
      }
      front = next;
    }
    if (na < 3 || nb < 3) continue;
    // the upper side: continental, or the younger floor
    if (plates[up].kind[ref[c]] === 1) { let own = 0, oth = 0, k1 = 0, k2 = 0; for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (owner[j] === lo) { oth += plates[lo].age[ref[j]]; k2++; } } if (k2 && plates[up].age[ref[c]] > oth / k2) continue; }
    const x = xyz[3 * c], y = xyz[3 * c + 1], z = xyz[3 * c + 2];
    let nx = b[0] / nb - a[0] / na, ny = b[1] / nb - a[1] / na, nz = b[2] / nb - a[2] / na;
    const d = nx * x + ny * y + nz * z; nx -= d * x; ny -= d * y; nz -= d * z;
    const nl = Math.hypot(nx, ny, nz) || 1;
    const wa = plates[up].omega, wb = plates[lo].omega, w = [wb[0] - wa[0], wb[1] - wa[1], wb[2] - wa[2]];
    const v = [w[1] * z - w[2] * y, w[2] * x - w[0] * z, w[0] * y - w[1] * x];
    const opening = ((v[0] * nx + v[1] * ny + v[2] * nz) / nl) * 6371, speed = Math.hypot(v[0], v[1], v[2]) * 6371;
    if (-opening > 0.25 * speed && -opening > 5) { real++; rateSum += -opening; }
  }
};
for (const seed of (process.env.SEEDS ?? '1,2').split(',').map(Number)) await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
console.log(`a step ${(dtSum / steps).toFixed(2)} Myr in the middle; cells where sea floor really goes down (the upper side of the boundary) ${real}, closing at ${(rateSum / real).toFixed(0)} km/Myr in the middle; cells the step marks ${flagged}: ${((100 * flagged) / real).toFixed(0)} % of them`);
