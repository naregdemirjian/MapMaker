// Of the sea floor a history consumes: how much goes down where the two plates really close, judged by the
// boundary's direction over a wide neighbourhood (3 rings of cells), and how much where they slide past each other.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); if (process.env.SECTOR) sh.WELD.sector = Number(process.env.SECTOR);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const ro = await import(`${R0}/src/planet/tectonics/reorganise.ts`);
for (const kv of (process.env.SUBD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (ro.SUBDUCTION as any)[k] = Number(v); }
const G = globalThis as any;
const K = { closing: 0, oblique: 0, sliding: 0, opening: 0, alone: 0 }, RATE = { closing: 0, oblique: 0, sliding: 0, opening: 0, alone: 0 } as any;
let steps = 0, trenchNow = 0;
G.__mmStep = (state: any) => {
  if (state.time < 50) return;
  steps++;
  const { mesh, owner, plates, subducting } = state, { xyz, nbrStart, nbr } = mesh;
  for (let c = 0; c < mesh.n; c++) {
    const lo = subducting[c], up = owner[c];
    if (lo < 0 || up < 0 || lo === up) continue;
    trenchNow++;
    // The two plates' cells within 3 rings.
    const seen = new Set<number>([c]); let front = [c];
    const a = [0, 0, 0], b = [0, 0, 0]; let na = 0, nb = 0;
    for (let ring = 0; ring <= 3; ring++) {
      const next: number[] = [];
      for (const j of front) {
        if (owner[j] === up) { a[0] += xyz[3 * j]; a[1] += xyz[3 * j + 1]; a[2] += xyz[3 * j + 2]; na++; }
        else if (owner[j] === lo) { b[0] += xyz[3 * j]; b[1] += xyz[3 * j + 1]; b[2] += xyz[3 * j + 2]; nb++; }
        for (let k = nbrStart[j]; k < nbrStart[j + 1]; k++) { const i = nbr[k]; if (!seen.has(i)) { seen.add(i); next.push(i); } }
      }
      front = next;
    }
    if (na < 3 || nb < 3) { K.alone++; continue; }
    const x = xyz[3 * c], y = xyz[3 * c + 1], z = xyz[3 * c + 2];
    let nx = b[0] / nb - a[0] / na, ny = b[1] / nb - a[1] / na, nz = b[2] / nb - a[2] / na;
    const d = nx * x + ny * y + nz * z; nx -= d * x; ny -= d * y; nz -= d * z;
    const nl = Math.hypot(nx, ny, nz) || 1;
    const wa = plates[up].omega, wb = plates[lo].omega, w = [wb[0] - wa[0], wb[1] - wa[1], wb[2] - wa[2]];
    const v = [w[1] * z - w[2] * y, w[2] * x - w[0] * z, w[0] * y - w[1] * x];
    const opening = (v[0] * nx + v[1] * ny + v[2] * nz) / nl, speed = Math.hypot(v[0], v[1], v[2]) || 1e-12, f = -opening / speed;
    const k = f > 0.5 ? 'closing' : f > 0.25 ? 'oblique' : f > -0.25 ? 'sliding' : 'opening';
    (K as any)[k]++; RATE[k] += speed * 6371;
  }
};
const seeds = (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number);
for (const seed of seeds) await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
const tot = K.closing + K.oblique + K.sliding + K.opening + K.alone;
const pc = (k: string) => `${((100 * (K as any)[k]) / tot).toFixed(0)} % (${(K as any)[k] ? (RATE[k] / (K as any)[k]).toFixed(0) : '-'} km/Myr)`;
console.log(`${seeds.length} planets; cells of floor consumed: ${tot}. Where the plates, by the boundary's direction over 3 rings of cells: close head on (over half their speed) ${pc('closing')}; close at a slant (a quarter to a half) ${pc('oblique')}; slide past (under a quarter either way) ${pc('sliding')}; part ${pc('opening')}; too few cells of one plate around to say ${((100 * K.alone) / tot).toFixed(0)} %`);
