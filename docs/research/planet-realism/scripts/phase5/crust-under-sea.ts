// What the continents' crust in shreds is: every cell of continental crust by where it stands (land; sea to 200 m;
// 200 to 1,500 m; deeper), with its thickness and marks (arc-fed, rifted, suture), and a picture.
//   node shreds.ts <out folder> <seed> ...
import { writeFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { TAG, walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
{ const er = await import(`${R0}/src/planet/tectonics/erode.ts`); for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (er.GRADE as any)[k] = Number(v); } }
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); } }
const G = globalThis as any; let S: any = null; G.__mmStep = (st: any) => { S = st; };
const PW = 720, PH = 360, names = ['land', 'sea to 200 m', '200 to 1,500 m', 'deeper'];
const acc = [...names, ...names].map(() => ({ n: 0, thick: [] as number[], arc: 0, rift: 0, sut: 0, orog: [] as number[], age: [] as number[] })); let all = 0, oceanLand = 0;
for (const seed of process.argv.slice(3).map(Number)) {
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  const st = S, { mesh, owner, ref, plates } = st, n = mesh.n; const h = (c: number) => (st.height[c] - st.seaLevel) * 1000;
  const cat = new Int8Array(n).fill(-1), tag = new Uint8Array(n);
  for (let c = 0; c < n; c++) { const o = owner[c]; if (o < 0) continue; const p = plates[o], r = ref[c]; if (p.kind[r] === 1) { if (h(c) > 0) oceanLand++; continue; } all++; const k = h(c) > 0 ? 0 : h(c) > -200 ? 1 : h(c) > -1500 ? 2 : 3; cat[c] = k; const isArc = p.kind[r] === 3; if (isArc) tag[c] |= 4; const a = acc[k + (isArc ? 4 : 0)]; a.n++; a.thick.push(p.thickness[r]); a.orog.push(p.orogeny[r]); a.age.push(p.age[r]); if (p.tags[r] & TAG.arc) { a.arc++; tag[c] |= 1; } if (p.tags[r] & TAG.rift) { a.rift++; tag[c] |= 2; } if (p.tags[r] & TAG.suture) a.sut++; }
  const out = new Uint8Array(3 * PW * PH); let hint = 0;
  for (let j = 0; j < PH; j++) { const la = Math.PI / 2 - (j + 0.5) / PH * Math.PI; for (let i = 0; i < PW; i++) { const lo = (i + 0.5) / PW * 2 * Math.PI - Math.PI; hint = walkNearest(mesh, Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la), hint); const c = hint, k = cat[c];
    const col = k < 0 ? (h(c) > 0 ? [120, 60, 160] : [24, 52, 110]) : (tag[c] & 4) ? (k === 0 ? [150, 60, 40] : [235, 130, 110]) : k === 0 ? [226, 212, 170] : (tag[c] & 2) ? [70, 170, 90] : (tag[c] & 1) ? [240, 200, 80] : [150, 196, 232]; out.set(col, 3 * (j * PW + i)); } }
  writeFileSync(`${process.argv[2]}/shreds${seed}.rgb`, out);
}
const med = (v: number[]) => v.length ? v.slice().sort((x, y) => x - y)[v.length >> 1] : NaN;
acc.forEach((a, k) => a.n && console.log(`${k < 4 ? 'continental' : 'arc'} crust, ${names[k % 4]}: ${(100 * a.n / all).toFixed(0)} % of it; ${med(a.thick).toFixed(1)} km thick; arc-fed ${(100 * a.arc / a.n).toFixed(0)} %, rifted ${(100 * a.rift / a.n).toFixed(0)} %, suture ${(100 * a.sut / a.n).toFixed(0)} %; ${med(a.orog).toFixed(0)} Myr since a belt; crust's age ${med(a.age).toFixed(0)} Myr`));
console.log(`land on crust not continental: ${oceanLand} cells`);
