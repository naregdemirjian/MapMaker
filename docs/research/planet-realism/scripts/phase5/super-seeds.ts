// (D334) The supercontinent test's measure over several seeds, with 10 and with 24 plumes: how far the continents
// gather by 250 Ma (the least spread of the frames at 250 and 200 Ma over the start's) and scatter again after.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { runHistory } = await import(`${R0}/src/planet/tectonics/history.ts`);
const { CRUST } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { definitionFromPreset } = await import(`${R0}/src/planet/model/definition.ts`);
const { tectonicParams } = await import(`${R0}/src/planet/pipeline/stages.ts`);
function spread(kinds: Uint8Array, n: number, f: number) {
  const m = meshAt(4), c0 = [0, 0, 0];
  let a = 0;
  for (let c = 0; c < n; c++) if (kinds[f * n + c] === CRUST.continental) { a += m.area[c]; for (let i = 0; i < 3; i++) c0[i] += m.area[c] * m.xyz[3 * c + i]; }
  const l = Math.hypot(c0[0], c0[1], c0[2]) || 1;
  let s = 0;
  for (let c = 0; c < n; c++) if (kinds[f * n + c] === CRUST.continental) s += m.area[c] * Math.acos(Math.min(1, (m.xyz[3 * c] * c0[0] + m.xyz[3 * c + 1] * c0[1] + m.xyz[3 * c + 2] * c0[2]) / l));
  return (s / a) * (180 / Math.PI);
}
for (const hot of [10, 24]) {
  const g: number[] = [], sc: number[] = [];
  for (let seed = 1; seed <= 12; seed++) {
    const def = definitionFromPreset('earthlike', seed);
    def.tectonics.continentalFraction = 0.3; def.tectonics.hotspots = hot;
    def.history.events = [{ id: 'gather', kind: 'supercontinent', startMa: 450, durationMyr: 200, strength: 1 }, { id: 'part', kind: 'breakup', startMa: 200, durationMyr: 150, strength: 2 }];
    const h = runHistory(tectonicParams(def, 4, 500), { durationMyr: 500, frameEveryMyr: 50 });
    const n = meshAt(4).n, s = Array.from(h.times, (_: number, f: number) => spread(h.kinds, n, f));
    const gathered = Math.min(s[5], s[6]);
    g.push(gathered / s[0]); sc.push(Math.max(...s.slice(7, 10)) / gathered);
  }
  const mid = (a: number[]) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  console.log(`plumes ${hot}: gathered over start ${g.map((v) => v.toFixed(2)).join(' ')}  middle ${mid(g).toFixed(2)}, under 0.75 on ${g.filter((v) => v < 0.75).length} of 12;  scattered over gathered middle ${mid(sc).toFixed(2)}, over 1.25 on ${sc.filter((v) => v > 1.25).length}`);
}
