// Phase 0 of the foundation plan: how a planet's continents come to be in so many pieces. Through one history, every
// 5 million years: plates as the history numbers them (pieces), plates by what moves as one, blocks of continental
// crust (over 1 million km2; over 200,000), the continental crust's whole area, and what changed since the moment
// before: plates made (a split), plates that began to move apart (a weld broken) or as one (welded, captured).
//   [WELD='key=value,...'] node blocks.ts <seed> [every, Myr: 5]
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); { const W = (await import(`${R0}/src/planet/tectonics/shape.ts`)).WELD; if (!(k in W)) throw new Error(`No WELD setting ${k}`); W[k] = Number(v); } }
const mesh = meshAt(5), n = mesh.n; let tot = 0; for (let c = 0; c < n; c++) tot += mesh.area[c];
const km2 = (a: number) => (a / tot) * 510.1e6;
function blocks(inside: (c: number) => boolean): number[] {
  const id = new Int32Array(n).fill(-1), area: number[] = [];
  for (let s = 0; s < n; s++) {
    if (id[s] >= 0 || !inside(s)) continue;
    const k = area.length; let a = 0; const st = [s]; id[s] = k;
    while (st.length) { const c = st.pop()!; a += mesh.area[c]; for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const j = mesh.nbr[e]; if (id[j] < 0 && inside(j)) { id[j] = k; st.push(j); } } }
    area.push(km2(a));
  }
  return area;
}
const seed = Number(process.argv[2] ?? 1), every = Number(process.argv[3] ?? 5);
const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: every, sea: true };
const tec = (await new Pipeline(new LocalExecutor()).product('tectonics', def, P)).data as any, F = tec.times.length;
let before: Map<number, string> | null = null;
console.log('Myr ago | pieces | plates | blocks >1M | >0.2M | continental crust M km2 | greatest blocks M km2 | what happened');
for (let f = 0; f < F; f++) {
  const o = f * n, rot = tec.frameRotations[f], unit = (p: number) => `${rot[8 * p + 4].toPrecision(9)},${rot[8 * p + 5].toPrecision(9)},${rot[8 * p + 6].toPrecision(9)}`;
  const now = new Map<number, string>(); for (let c = 0; c < n; c++) { const p = tec.plates[o + c]; if (!now.has(p)) now.set(p, unit(p)); }
  const cont = blocks((c) => tec.kinds[o + c] === 2).sort((a, b) => b - a), what: string[] = [];
  if (before) {
    const made = [...now.keys()].filter((p) => !before!.has(p)).length, gone = [...before.keys()].filter((p) => !now.has(p)).length;
    // Pairs of plates that moved as one before and do not now (welds broken), and the other way (welded or captured).
    let apart = 0, joined = 0; const ids = [...now.keys()].filter((p) => before!.has(p));
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const wasOne = before.get(ids[i]) === before.get(ids[j]), isOne = now.get(ids[i]) === now.get(ids[j]);
      if (wasOne && !isOne) apart++; if (!wasOne && isOne) joined++;
    }
    const moved = ids.filter((p) => before!.get(p) !== now.get(p)).length;
    if (made) what.push(`${made} made`); if (gone) what.push(`${gone} gone`); if (apart) what.push(`${apart} pairs apart`); if (joined) what.push(`${joined} pairs joined`);
    if (moved > ids.length / 2) what.push('motions reconsidered');
  }
  const units = new Set(now.values()).size;
  if (f === 0 || what.length || f === F - 1 || f % 10 === 0)
    console.log(`${String(Math.round(tec.times[f])).padStart(4)} | ${String(now.size).padStart(2)} | ${String(units).padStart(2)} | ${String(cont.filter((a) => a > 1e6).length).padStart(2)} | ${String(cont.filter((a) => a > 2e5).length).padStart(2)} | ${(cont.reduce((a, b) => a + b, 0) / 1e6).toFixed(0)} | ${cont.slice(0, 6).map((a) => (a / 1e6).toFixed(0)).join(' ')} | ${what.join(', ')}`);
  before = now;
}
