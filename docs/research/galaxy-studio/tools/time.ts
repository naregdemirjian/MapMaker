import { galaxyCatalogue, galaxyDust, galaxyModel } from '/home/user/MapMaker/src/space/galaxy.ts';
import { starData, cloudData } from '/home/user/MapMaker/src/space/galaxy-content.ts';
const g = { kind: 'invented' as const, seed: 7, systems: 5000, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
for (const [label, f] of [['catalogue 5000', () => galaxyCatalogue(g)], ['dust 18000', () => galaxyDust(galaxyModel(g), 18000, 18)], ['200k single stars', () => starData(galaxyModel(g), 18, 200000)], ['clouds', () => cloudData(galaxyModel(g), 18)]] as const) {
  f(); const t0 = performance.now(); for (let i = 0; i < 3; i++) f(); console.log(label, ((performance.now() - t0) / 3).toFixed(1), 'ms');
}
console.log('settings JSON bytes now:', JSON.stringify({ catalogue: 'galaxy', radiusLy: 60000, galaxy: g }).length);
