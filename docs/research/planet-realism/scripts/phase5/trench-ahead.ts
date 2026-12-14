// Today, at the foundation's cells: how much sea floor lies ahead of each trench at sea (the plate above is sea floor
// or arc), and what stands behind it. Ahead: cells from the trench through the plate going down (and plates
// welded to it) to the nearest continental crust on it: a continent that near arrives at the trench within about
// 5 Myr for each cell, and the trench ends. Behind: cells through the plate above to its nearest continental crust.
//   [WELD=...] [SEEDS=...] MM_ROOT=<copy with the state hook> node trench-ahead.ts
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any; let S: any = null;
G.__mmStep = (state: any) => { S = state; };
const H: number[][][] = [[[], [], [], []], [[], [], [], []]], ARC = [[0, 0, 0, 0], [0, 0, 0, 0]], LAND = [[0, 0, 0, 0], [0, 0, 0, 0]], far: number[] = []; let cellsSea = 0, cellsCont = 0, thickSea: number[][] = [[], [], [], []];
const ahead: number[] = [], behind: number[] = [], thick: number[] = []; let nCont = 0;
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8').split(',').map(Number);
for (const seed of seeds) {
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  const state = S, { mesh, owner, ref, plates } = state, { xyz, nbrStart, nbr, n } = mesh;
  const hOf = (c: number) => (state.height[c] - state.seaLevel) * 1000;
  const bnd = new Uint8Array(n);
  for (let c = 0; c < n; c++) for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) if (owner[nbr[k]] !== owner[c] && groupOf(state, owner[nbr[k]]) !== groupOf(state, owner[c])) bnd[c] = 1;
  // far from any boundary: 4 rings
  { const d = new Int32Array(n).fill(99); let front: number[] = []; for (let c = 0; c < n; c++) if (bnd[c]) { d[c] = 0; front.push(c); }
    for (let r = 1; r <= 4; r++) { const next: number[] = []; for (const c of front) for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (d[j] > r) { d[j] = r; next.push(j); } } front = next; }
    for (let c = 0; c < n; c++) if (d[c] === 99 && owner[c] >= 0 && plates[owner[c]].kind[ref[c]] === 1) far.push(hOf(c)); }
  const trench: number[] = []; const lowerAt = new Map<number, number>();
  for (let c = 0; c < n; c++) {
    const up = owner[c]; if (up < 0 || !bnd[c]) continue;
    let lo = -1, jl = -1;
    for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k], o = owner[j]; if (o >= 0 && o !== up && groupOf(state, o) !== groupOf(state, up) && plates[o].kind[ref[j]] === 1) { lo = o; jl = j; break; } }
    if (lo < 0) continue;
    const pu = plates[up], ku = pu.kind[ref[c]];
    if (ku === 1 && pu.thickness[ref[c]] <= 15 && pu.age[ref[c]] > plates[lo].age[ref[jl]]) continue;   // the older floor is the one below
    const seen = new Set<number>([c]); let front = [c];
    const a = [0, 0, 0], b = [0, 0, 0]; let na = 0, nb = 0;
    for (let ring = 0; ring <= 3; ring++) { const next: number[] = []; for (const j of front) {
      if (owner[j] === up) { a[0] += xyz[3 * j]; a[1] += xyz[3 * j + 1]; a[2] += xyz[3 * j + 2]; na++; } else if (owner[j] === lo) { b[0] += xyz[3 * j]; b[1] += xyz[3 * j + 1]; b[2] += xyz[3 * j + 2]; nb++; }
      for (let k = nbrStart[j]; k < nbrStart[j + 1]; k++) { const i = nbr[k]; if (!seen.has(i)) { seen.add(i); next.push(i); } } } front = next; }
    if (na < 3 || nb < 3) continue;
    const x = xyz[3 * c], y = xyz[3 * c + 1], z = xyz[3 * c + 2];
    let nx = b[0] / nb - a[0] / na, ny = b[1] / nb - a[1] / na, nz = b[2] / nb - a[2] / na;
    const d = nx * x + ny * y + nz * z; nx -= d * x; ny -= d * y; nz -= d * z; const nl = Math.hypot(nx, ny, nz) || 1;
    const wa = pu.omega, wb = plates[lo].omega, w = [wb[0] - wa[0], wb[1] - wa[1], wb[2] - wa[2]];
    const v = [w[1] * z - w[2] * y, w[2] * x - w[0] * z, w[0] * y - w[1] * x];
    const opening = ((v[0] * nx + v[1] * ny + v[2] * nz) / nl) * 6371, speed = Math.hypot(v[0], v[1], v[2]) * 6371;
    if (!(-opening > 0.25 * speed && -opening > 10)) continue;
    trench.push(c); lowerAt.set(c, jl);
  }
  const kindAt = (c: number) => plates[owner[c]]?.kind[ref[c]] ?? 0;
  const ringsTo = (start: number, grp: number) => { const seen = new Set<number>([start]); let front = [start];
    for (let r = 0; r <= 30; r++) { const next: number[] = []; for (const c of front) { if (kindAt(c) === 2) return r;
      for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (!seen.has(j) && owner[j] >= 0 && groupOf(state, owner[j]) === grp) { seen.add(j); next.push(j); } } } front = next; if (!front.length) break; }
    return 99; };
  for (const c of trench) {
    if (kindAt(c) === 2) { nCont++; continue; }
    const jl = lowerAt.get(c)!, a = ringsTo(jl, groupOf(state, owner[jl])), b = ringsTo(c, groupOf(state, owner[c]));
    ahead.push(a); behind.push(b); thick.push(plates[owner[c]].thickness[ref[c]]);
  }
}
const bins = [[0, 2], [3, 5], [6, 10], [11, 30], [99, 99]], names = ['0 to 2 cells', '3 to 5', '6 to 10', '11 to 30', 'none on the plate'];
const share = (v: number[], f: (x: number, i: number) => boolean) => (100 * v.filter(f).length / v.length).toFixed(0);
console.log(`${seeds.length} planets; trench cells with sea floor or arc above: ${(ahead.length / seeds.length).toFixed(0)} for each planet (with a continent above: ${(nCont / seeds.length).toFixed(0)})`);
console.log('  a continent ahead on the plate going down: ' + bins.map(([lo, hi], i) => `${names[i]} ${share(ahead, (x) => x >= lo && x <= hi)} %`).join('; '));
console.log('  a continent behind on the plate above:    ' + bins.map(([lo, hi], i) => `${names[i]} ${share(behind, (x) => x >= lo && x <= hi)} %`).join('; '));
console.log(`  open sea both ways (no continent within 10 cells ahead or 5 behind): ${share(ahead, (x, i) => x > 10 && behind[i] > 5)} %; a continent within 5 cells ahead: ${share(ahead, (x) => x <= 5)} %`);
const med = (v: number[]) => { const s2 = v.slice().sort((x, y) => x - y); return s2.length ? s2[s2.length >> 1] : NaN; };
for (const [lo, hi] of [[0, 5], [6, 10], [11, 99]]) console.log(`  crust above the trench where a continent is ${lo} to ${hi} cells ahead: ${med(thick.filter((_, i) => ahead[i] >= lo && ahead[i] <= hi)).toFixed(1)} km in the middle`);
