// (D332) arc-rise.ts with one line more: the crust's thickness at and behind the trenches with a continent above,
// and how much of what lies behind is continental crust.   [WELD=...] [SEEDS=...] MM_ROOT=<copy with `__mmStep`> node edge-thick.ts
// Today, at the foundation's cells: what stands on the plate above where sea floor goes down (by the plates'
// motions): the height at the boundary cell and one, two, three cells behind it, for trenches with sea floor above
// and with a continent above; the share of those cells that are arc crust or land; and the sea floor far from any boundary.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any; let S: any = null;
G.__mmStep = (state: any) => { S = state; };
const H: number[][][] = [[[], [], [], []], [[], [], [], []]], ARC = [[0, 0, 0, 0], [0, 0, 0, 0]], LAND = [[0, 0, 0, 0], [0, 0, 0, 0]], far: number[] = []; let cellsSea = 0, cellsCont = 0, thickSea: number[][] = [[], [], [], []]; const thickCont: number[][] = [[], [], [], []], contKind = [0, 0, 0, 0], allCont = [0, 0, 0, 0];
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
  const trench: number[] = [];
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
    trench.push(c);
  }
  // rings behind, within the upper plate
  for (const cls of [0, 1]) {
    const start = trench.filter((c) => (plates[owner[c]].kind[ref[c]] === 2 ? 1 : 0) === cls);
    if (cls) cellsCont += start.length; else cellsSea += start.length;
    const d = new Int32Array(n).fill(99); let front = start.slice(); for (const c of start) d[c] = 0;
    for (let r = 0; r <= 3; r++) {
      for (const c of front) { H[cls][r].push(hOf(c)); const p = plates[owner[c]]; if (p.kind[ref[c]] === 3) ARC[cls][r]++; if (hOf(c) > 0) LAND[cls][r]++; if (!cls) thickSea[r].push(p.thickness[ref[c]]); else { thickCont[r].push(p.thickness[ref[c]]); if (p.kind[ref[c]] === 2) contKind[r]++; allCont[r]++; } }
      const next: number[] = []; for (const c of front) for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (d[j] === 99 && groupOf(state, owner[j]) === groupOf(state, owner[c])) { d[j] = r + 1; next.push(j); } } front = next;
    }
  }
}
const med = (v: number[]) => { const s = v.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
const q = (v: number[], f: number) => { const s = v.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(f * (s.length - 1))] : NaN; };
console.log(`${seeds.length} planets; sea floor far from any boundary: ${med(far).toFixed(0)} m in the middle. Trench cells for each planet: with sea floor above ${(cellsSea / seeds.length).toFixed(0)}, with a continent above ${(cellsCont / seeds.length).toFixed(0)} (a cell 240 km)`);
for (const cls of [0, 1]) console.log(`  ${cls ? 'a continent above' : 'sea floor above  '}: height m at the boundary cell and 1, 2, 3 cells behind, middle (and the upper quarter): ${[0, 1, 2, 3].map((r) => `${med(H[cls][r]).toFixed(0)} (${q(H[cls][r], 0.75).toFixed(0)})`).join('; ')}; arc crust % ${[0, 1, 2, 3].map((r) => ((100 * ARC[cls][r]) / Math.max(1, H[cls][r].length)).toFixed(0)).join(', ')}; land % ${[0, 1, 2, 3].map((r) => ((100 * LAND[cls][r]) / Math.max(1, H[cls][r].length)).toFixed(0)).join(', ')}`);
console.log(`  crust's thickness km above trenches at sea, the middle: ${[0, 1, 2, 3].map((r) => med(thickSea[r]).toFixed(1)).join('; ')}`);
console.log(`  at the boundary cell, a quarter, half, three quarters, nine tenths of the cells have under: ${[0.25, 0.5, 0.75, 0.9].map((f) => q(thickSea[0], f).toFixed(1)).join('; ')} km`);

console.log('  a continent above: crust thickness km at the boundary cell and 1, 2, 3 cells behind, lower quarter, middle, upper quarter: ' + thickCont.map((v) => `${q(v, 0.25).toFixed(0)}, ${q(v, 0.5).toFixed(0)}, ${q(v, 0.75).toFixed(0)}`).join('; ') + '; continental crust % ' + contKind.map((v, i) => (100 * v / Math.max(1, allCont[i])).toFixed(0)).join(', '));
