// D331: which cells of the world show continent with no claim of their own (no plate has crust where the cell points:
// a sliver at a plate's edge, kept by the plate that held it or filled as a hole of the mesh), by what lies beside
// them; and which continental cells of the plates are shown nowhere, by what covers them. Four moments of each
// planet's history; % of the sphere.
//   [WELD=...] [MM_ROOT=<copy>] node sliver.ts 1,2,3,4
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { quatRotate, walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { unpackState } = await import(`${R0}/src/planet/tectonics/resume.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const seeds = process.argv[2].split(',').map(Number), T: Record<string, number> = {}; let N = 0;
const add = (k: string, x = 1) => { T[k] = (T[k] ?? 0) + x; };
for (const seed of seeds) {
  const tec = (await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any;
  for (const i of [4, 6, 8, 9]) {
    const s = unpackState(tec.resume.states[i], tec.params), { mesh, plates, owner, ref } = s, n = mesh.n, { nbrStart, nbr, xyz } = mesh, v = [0, 0, 0]; N++;
    const pull = (p: any, c: number, hint: number) => { quatRotate(p.q, xyz[3 * c], xyz[3 * c + 1], xyz[3 * c + 2], v, true); return walkNearest(mesh, v[0], v[1], v[2], hint >= 0 ? hint : c); };
    const shown = new Map<number, Uint8Array>(plates.map((p: any) => [p.id, new Uint8Array(n)]));
    for (let c = 0; c < n; c++) {
      const o = owner[c]; if (o < 0) continue; const p = plates[o], r = ref[c];
      const first = !shown.get(o)![r]; shown.get(o)![r] = 1;
      if (p.kind[r] !== 2) continue;
      add('shown continent');
      const claimed = pull(p, c, r) === r;
      if (claimed) { if (!first) add('  a second cell claiming the same piece (inside a plate)'); continue; }
      // A sliver: what lies beside it.
      let same = 0, group = 0, otherCont = 0, otherSea = 0;
      for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k], q = owner[j]; if (q < 0 || q === o) { same++; continue; } if (groupOf(s, q) === groupOf(s, o)) group++; else if (plates[q].kind[ref[j]] === 2) otherCont++; else otherSea++; }
      add('  no claim: ' + (otherCont + otherSea === 0 ? (group ? 'beside a plate moving as one with it' : 'its own plate all round') : otherSea >= otherCont ? 'beside another plate\'s sea floor' : 'beside another plate\'s continent'));
    }
    for (const p of plates) for (let r = 0; r < n; r++) if (p.member[r]) {
      add('own crust (all kinds)'); if (p.kind[r] !== 2) continue; add('own continent'); if (shown.get(p.id)![r]) continue;
      add('own continent shown nowhere');
      quatRotate(p.q, xyz[3 * r], xyz[3 * r + 1], xyz[3 * r + 2], v); const c = walkNearest(mesh, v[0], v[1], v[2], r);
      if (pull(p, c, r) !== r) { add('  no cell points at it (inside a plate)'); continue; }
      const q = owner[c]; add('  under ' + (q < 0 ? 'nothing' : q === p.id ? 'its own plate' : (groupOf(s, q) === groupOf(s, p.id) ? 'a plate moving as one with it' : 'another plate') + (plates[q].kind[ref[c]] === 2 ? ', continent' : ', sea floor')));
    }
  }
}
console.log(`${seeds.length} planets, 4 moments each; % of the sphere`);
for (const k of Object.keys(T).sort((a, b) => (a.trim() < b.trim() ? -1 : 1))) console.log(`${k.padEnd(60)} ${(100 * T[k] / N / 10242).toFixed(2)}`);
