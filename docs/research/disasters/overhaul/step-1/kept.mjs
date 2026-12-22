// Step 1 (D13001): disasters kept from before draw to the pixel as before. Places, through the app's own commands, a
// strike in the staged look of D364, one with no look at all (before D362), one as map rings with danger zones, a
// drought with no look and a thousand strikes by the brush, each in an age of its own, and photographs them at fixed
// views. Run it on the build before a change and on the build after, then compare the folders:
//   OUT_DIR=<folder> node kept.mjs <port>          (the photographs)
//   node kept.mjs --compare <folder a> <folder b>  (every picture the same to the pixel, or it says which is not)
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
if (process.argv[2] === '--compare') {
  const [a, b] = process.argv.slice(3), names = readdirSync(a).filter((n) => /^kept-.*\.png$/.test(n)).sort();
  const sum = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
  let bad = 0;
  for (const n of names) { const same = sum(`${a}/${n}`) === sum(`${b}/${n}`); if (!same) bad++; console.log(same ? 'same     ' : 'DIFFERENT', n); }
  console.log(bad ? `${bad} of ${names.length} differ` : `all ${names.length} the same to the pixel`);
  process.exit(bad ? 1 : 0);
}
const { open } = await import('../lib.mjs');
const a = await open(process.argv[2]);
const Y = 146100, at = [4.9, 45.2];
const staged = { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false };
const scenes = [
  { name: 'staged', make: { kind: 'one', look: staged }, km: 420, ages: [20 / 86400, 600 / 86400, 1, 7] },
  { name: 'nolook', make: { kind: 'one', look: null }, km: 420, ages: [1] },
  { name: 'rings', make: { kind: 'one', look: { ...staged, rings: true, zones: true } }, km: 120, ages: [1] },
  { name: 'drought', make: { kind: 'drought' }, km: 2600, ages: [365] },
  { name: 'brushed', make: { kind: 'many' }, km: 3000, ages: [1] },
];
await a.terrain(true);
for (const [i, sc] of scenes.entries()) {
  await a.run((m, s, { sc, days, at }) => {
    const t = { day: s.t0.day + days, ms: s.t0.ms }, D = m.bench.commands;
    if (sc.make.kind === 'one') s.execute((w) => D.addDisaster(w, { spaceId: s.spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at, t, seed: 4321, ...(sc.make.look ? { look: sc.make.look } : {}) }));
    else if (sc.make.kind === 'drought') s.execute((w) => D.addDisaster(w, { spaceId: s.spaceId, disaster: 'drought', size: 500, windDeg: 90, at: [-3.5, 40], t, seed: 77 }));
    else s.execute((w) => D.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 1000, windDeg: 60, path: [[-3, 53], [9, 50], [21, 52], [37.6, 55.7]], widthKm: 300, count: 1000, spreadDays: 0.25, t, seed: 99, look: { wind: 'steady', ground: 'all' } }));
  }, { sc, days: i * Y, at });
  const mid = sc.make.kind === 'drought' ? [-3.5, 40] : sc.make.kind === 'many' ? [15, 52] : at;
  for (const [j, age] of sc.ages.entries()) { await a.view(mid[0], mid[1], sc.km, i * Y + age, 5000); await a.shoot(`kept-${sc.name}-${j}-terrain`); }
}
await a.terrain(false);
for (const [i, sc] of scenes.entries()) {
  const mid = sc.make.kind === 'drought' ? [-3.5, 40] : sc.make.kind === 'many' ? [15, 52] : at;
  await a.view(mid[0], mid[1], sc.km, i * Y + sc.ages[sc.ages.length - 1], 5000); await a.shoot(`kept-${sc.name}-map`);
}
console.log([...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
