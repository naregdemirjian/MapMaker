// What a reconsideration does to the boundaries: of the cells where plates were parting (or closing) just before,
// what they do just after (the plates' motions set again): by the boundary's direction over 3 rings.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any; let prevOm: number[][] = [], prevOwner: Int32Array | null = null, lastNext = -1;
const T = { open: [0, 0, 0], close: [0, 0, 0] }; let recons = 0;
G.__mmStep = (state: any) => {
  const { mesh, owner, plates } = state, { xyz, nbrStart, nbr, n } = mesh;
  if (state.time > 100 && state.nextReorganisation !== lastNext && prevOwner) {
    recons++;
    const kindOf = (c: number, a: number, b: number, om: (p: number) => number[] | undefined, own: Int32Array) => {
      const oa = om(a), ob = om(b); if (!oa || !ob) return -1;
      const seen = new Set<number>([c]); let front = [c]; const A = [0, 0, 0], B = [0, 0, 0]; let na = 0, nb = 0;
      for (let ring = 0; ring <= 3; ring++) { const next: number[] = []; for (const j of front) { if (own[j] === a) { A[0] += xyz[3 * j]; A[1] += xyz[3 * j + 1]; A[2] += xyz[3 * j + 2]; na++; } else if (own[j] === b) { B[0] += xyz[3 * j]; B[1] += xyz[3 * j + 1]; B[2] += xyz[3 * j + 2]; nb++; } for (let k = nbrStart[j]; k < nbrStart[j + 1]; k++) { const i = nbr[k]; if (!seen.has(i)) { seen.add(i); next.push(i); } } } front = next; }
      if (na < 3 || nb < 3) return -1;
      const x = xyz[3 * c], y = xyz[3 * c + 1], z = xyz[3 * c + 2];
      let nx = B[0] / nb - A[0] / na, ny = B[1] / nb - A[1] / na, nz = B[2] / nb - A[2] / na; const d = nx * x + ny * y + nz * z; nx -= d * x; ny -= d * y; nz -= d * z; const nl = Math.hypot(nx, ny, nz) || 1;
      const w = [ob[0] - oa[0], ob[1] - oa[1], ob[2] - oa[2]], v = [w[1] * z - w[2] * y, w[2] * x - w[0] * z, w[0] * y - w[1] * x];
      const opening = ((v[0] * nx + v[1] * ny + v[2] * nz) / nl) * 6371, speed = Math.hypot(v[0], v[1], v[2]) * 6371;
      if (speed < 5) return 1;
      return opening > 0.25 * speed && opening > 5 ? 0 : -opening > 0.25 * speed && -opening > 5 ? 2 : 1;   // 0 parting, 1 sliding or still, 2 closing
    };
    for (let c = 0; c < n; c++) {
      const a = prevOwner[c]; if (a < 0 || owner[c] !== a) continue;
      let b = -1; for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (prevOwner[j] >= 0 && prevOwner[j] !== a && owner[j] === prevOwner[j]) { b = prevOwner[j]; break; } }
      if (b < 0 || a > b) continue;
      const before = kindOf(c, a, b, (p) => prevOm[p], prevOwner), after = kindOf(c, a, b, (p) => [...plates[p].omega], prevOwner);
      if (before < 0 || after < 0 || before === 1) continue;
      (before === 0 ? T.open : T.close)[after]++;
    }
  }
  lastNext = state.nextReorganisation; prevOm = plates.map((p: any) => [...p.omega]); prevOwner = owner.slice();
};
for (const seed of (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number)) { prevOwner = null; lastNext = -1; await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }); }
const pc = (v: number[]) => { const t = v[0] + v[1] + v[2]; return `parting ${((100 * v[0]) / t).toFixed(0)} %, sliding or still ${((100 * v[1]) / t).toFixed(0)} %, closing ${((100 * v[2]) / t).toFixed(0)} %`; };
console.log(`${recons} reconsiderations. Boundary cells parting before one, after it: ${pc(T.open)}. Closing before one, after it: ${pc(T.close)}`);
