// Phase 1 of the foundation plan (plates and continents): a change to the plate history's rules judged at the
// foundation's own cells (240 km), where a planet takes 7 s. For each seed one line of JSON: land masses, blocks of
// continental crust, how much of the land is narrow or small, plates by what moves as one, the sea floor's age, the
// land's levels; with no seeds, the Earth's as a foundation would hold it.
//   WELD='key=value,...' node p1score.ts <earth-src.bin> <seeds or "earth">
// (WELD: the settings of tectonics/reorganise.ts tried other than as set; SHAPE and GRADE as the stage-2 bench.)
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const set = (env: string | undefined, obj: any, name: string) => { for (const kv of (env ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (obj && k in obj) obj[k] = Number(v); else throw new Error(`No ${name} setting ${k}`); } };
set(process.env.WELD, (await import(`${R0}/src/planet/tectonics/shape.ts`)).WELD, 'WELD');
set(process.env.SHAPE, (await import(`${R0}/src/planet/tectonics/shape.ts`)).SHAPE, 'SHAPE');
// (SUBD: where and when old sea floor begins to go down, tectonics/reorganise.ts SUBDUCTION.)
set(process.env.SUBD, (await import(`${R0}/src/planet/tectonics/reorganise.ts`)).SUBDUCTION, 'SUBD');
// (CAPT: how many plates may move on their own before the smallest is captured, tectonics/reorganise.ts CAPTURE.)
set(process.env.CAPT, (await import(`${R0}/src/planet/tectonics/reorganise.ts`)).CAPTURE, 'CAPT');
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
set(process.env.GRADE, (await import(`${R0}/src/planet/tectonics/erode.ts`)).GRADE, 'GRADE');
// (ROOT: thick crust's dense root, tectonics/isostasy.ts ROOT, D350; fromKm=0: the law before.)
{ const iso = await import(`${R0}/src/planet/tectonics/isostasy.ts`); if (process.env.ROOT) set(process.env.ROOT, iso.ROOT, 'ROOT'); }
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
  return area.sort((a, b) => b - a);
}
const r1 = (x: number) => Math.round(10 * x) / 10;
/** The land's shapes at the cells: masses, their shares, and the land that is narrow or small. */
function land(h: ArrayLike<number>) {
  const m = blocks((c) => h[c] > 0), all = m.reduce((a, b) => a + b, 0);
  // Cells from the sea (1 beside it); wide land is three or more in; narrow land has none of that within two cells.
  const hops = new Int32Array(n); let front: number[] = [];
  for (let c = 0; c < n; c++) if (h[c] > 0) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (!(h[mesh.nbr[e]] > 0)) { hops[c] = 1; front.push(c); break; }
  for (let k = 2; front.length; k++) { const next: number[] = []; for (const c of front) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const o = mesh.nbr[e]; if (h[o] > 0 && !hops[o]) { hops[o] = k; next.push(o); } } front = next; }
  const near = new Uint8Array(n); front = []; for (let c = 0; c < n; c++) if (hops[c] >= 3) { near[c] = 1; front.push(c); }
  for (let k = 0; k < 2; k++) { const next: number[] = []; for (const c of front) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const o = mesh.nbr[e]; if (h[o] > 0 && !near[o]) { near[o] = 1; next.push(o); } } front = next; }
  let narrow = 0, la = 0, low = 0, mid = 0, high = 0, top = 0, lowfar = 0, over4 = 0, over5 = 0, highest = 0; const hs: number[] = [];
  for (let c = 0; c < n; c++) if (h[c] > 0) { la += mesh.area[c]; if (!near[c]) narrow += mesh.area[c]; if (Math.abs(mesh.lat[c]) < Math.PI / 3) { hs.push(h[c]); if (h[c] < 200) low++; if (h[c] >= 500 && h[c] < 1500) mid++; if (h[c] >= 1500) high++; if (h[c] >= 2500) top++; if (h[c] > 4000) over4++; if (h[c] > 5000) over5++; if (h[c] > highest) highest = h[c]; if (h[c] < 300 && hops[c] >= 3) lowfar++; } }
  hs.sort((a, b) => a - b);
  return { land: r1((100 * la) / tot), masses1M: m.filter((a) => a > 1e6).length, masses1to10: m.filter((a) => a > 1e6 && a < 1e7).length, top2: r1((100 * (m[0] + (m[1] ?? 0))) / all),
    narrow: r1((100 * narrow) / la), under200: r1((100 * low) / Math.max(1, hs.length)), mid: r1((100 * mid) / Math.max(1, hs.length)), high: r1((100 * high) / Math.max(1, hs.length)), top: r1((100 * top) / Math.max(1, hs.length)), lowfar: r1((100 * lowfar) / Math.max(1, hs.length)), median: Math.round(hs[hs.length >> 1] ?? 0),
    // (D350: the land's top, within 60 degrees: its shares above 4 and 5 km (%), the highest cell (m).)
    over4: Math.round((1e4 * over4) / Math.max(1, hs.length)) / 100, over5: Math.round((1e4 * over5) / Math.max(1, hs.length)) / 100, highest: Math.round(highest) };
}
const earth = deserialize(readFileSync(process.argv[2]));
if ((process.argv[3] ?? 'earth') === 'earth') {
  const cont = blocks((c) => !!earth.continental[c]);
  console.log(JSON.stringify({ seed: 'earth', ...land(earth.heights), blocks1M: cont.filter((a) => a > 1e6).length }));
} else for (const seed of process.argv[3].split(',').map(Number)) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }, pipe = new Pipeline(new LocalExecutor());
  // (D334: another number of plumes than the preset's: HOT=<n>.)
  if (process.env.HOT) def.tectonics.hotspots = Number(process.env.HOT);
  const tec = (await pipe.product('tectonics', def, P)).data as any, sea = (await pipe.product('sea', def, P)).data as any, F = tec.times.length;
  const per = (f: number) => {
    const o = f * n, rot = tec.frameRotations[f], unit = (p: number) => `${rot[8 * p + 4].toPrecision(9)},${rot[8 * p + 5].toPrecision(9)},${rot[8 * p + 6].toPrecision(9)}`;
    const pl = new Map<string, number>(); for (let c = 0; c < n; c++) { const k = unit(tec.plates[o + c]); pl.set(k, (pl.get(k) ?? 0) + km2(mesh.area[c])); }
    const ps = [...pl.values()].sort((a, b) => b - a), cont = blocks((c) => tec.kinds[o + c] === 2), lm = blocks((c) => tec.heights[o + c] > 0);
    return { greatest: (100 * ps[0]) / 510.1e6, plates1M: ps.filter((a) => a > 1e6).length, top7: (100 * ps.slice(0, 7).reduce((a, b) => a + b, 0)) / 510.1e6, blocks1M: cont.filter((a) => a > 1e6).length, masses1M: lm.filter((a) => a > 1e6).length };
  };
  const fr = Array.from({ length: F }, (_, f) => per(f)), mean = (k: 'plates1M' | 'top7' | 'blocks1M' | 'masses1M' | 'greatest') => r1(fr.reduce((s, x) => s + x[k], 0) / F);
  // The sea floor's age today (the ocean's crust).
  let oa = 0, os = 0, old = 0, ca = 0, sub = 0; const o = (F - 1) * n;
  for (let c = 0; c < n; c++) if (tec.kinds[o + c] === 2) { ca += mesh.area[c]; if (!(sea.heights[c] > 0)) sub += mesh.area[c]; }
  for (let c = 0; c < n; c++) if (tec.kinds[o + c] === 1) { oa += mesh.area[c]; os += mesh.area[c] * tec.age[c]; if (tec.age[c] > 180) old += mesh.area[c]; }
  const t = fr[F - 1];
  // Today's plate boundaries by kind, thousand km (the features stage's lines).
  const ft = (await pipe.product('features', def, P)).data as any, km = (k: number) => Math.round(ft.lengthKm[k] / 100) / 10;
  // (Trenches with a continent above: the crust 150 km behind the trench on the plate above.)
  let trenchCont = 0, hint = 0;
  for (let l = 0; l + 1 < ft.lineStart.length; l++) {
    if (ft.lineKind[l] !== 3 || !ft.lineSide[l]) continue;
    for (let k = ft.lineStart[l]; k + 1 < ft.lineStart[l + 1]; k++) {
      const a = [ft.lineXyz[3 * k], ft.lineXyz[3 * k + 1], ft.lineXyz[3 * k + 2]], b = [ft.lineXyz[3 * k + 3], ft.lineXyz[3 * k + 4], ft.lineXyz[3 * k + 5]];
      const nx = a[1] * b[2] - a[2] * b[1], ny = a[2] * b[0] - a[0] * b[2], nz = a[0] * b[1] - a[1] * b[0], nl = Math.hypot(nx, ny, nz) || 1, off = (ft.lineSide[l] * 150) / 6371;
      const q = [(a[0] + b[0]) / 2 + (off * nx) / nl, (a[1] + b[1]) / 2 + (off * ny) / nl, (a[2] + b[2]) / 2 + (off * nz) / nl], ql = Math.hypot(q[0], q[1], q[2]);
      hint = walkNearest(mesh, q[0] / ql, q[1] / ql, q[2] / ql, hint);
      if (tec.kinds[o + hint] === 2) trenchCont += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 6371;
    }
  }
  console.log(JSON.stringify({ seed, ...land(sea.heights), blocks1M: t.blocks1M, plates1M: t.plates1M, top7: r1(t.top7), floorAge: r1(os / oa), floorOld: r1((100 * old) / oa), crust: r1((100 * ca) / tot), drowned: r1((100 * sub) / ca), collided: r1((100 * tec.stats.collided) / (4 * Math.PI)), greatest: r1(t.greatest),
    histBlocks: mean('blocks1M'), histMasses: mean('masses1M'), histPlates: mean('plates1M'), histTop7: mean('top7'), histGreatest: mean('greatest'), ridges: km(1), rifts: km(2), trenches: km(3), trenchCont: Math.round(trenchCont / 100) / 10, collisions: km(4), slides: km(5) }));
}
