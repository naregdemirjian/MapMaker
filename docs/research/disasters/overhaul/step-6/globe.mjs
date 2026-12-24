// Step 6, second half (D13010): one of every kind, a salvo and two placed conditions round Europe, in each look, on the
// flat map and on the globe at the same moments: while they play (seconds held), twelve days after, two hundred days
// after. The globe is not left between the pictures: it must follow every change by itself.
//   OUT_DIR=<folder> node globe.mjs <port> [looks: symbol,realistic,rings] [close]
//   Pictures: globe-<look>-<moment>-flat.png and -globe.png; with `close`: each kind near, on both.
import { open } from '../lib.mjs';
import { KINDS, SPAN, placeScene, hold as holdAt, give as giveTo } from './scene.mjs';
const [port, looksArg = 'symbol,realistic', close] = process.argv.slice(2);
const a = await open(port);
const MOMENTS = [['play', 0.5 * SPAN, 4], ['d12', 12, 1e9], ['d200', 200, 1e9]];
await placeScene(a);
// (The globe's Map look follows the map's export settings: with the relief there, as the terrain view has it.)
await a.run((m, s) => s.execute((w) => m.bench.commands.setExportTerrain(w, s.spaceId, true)));
const hold = (sec) => holdAt(a, sec), give = (look) => giveTo(a, look);
const looks = looksArg.split(',');
// The flat map first, each look and moment.
for (const look of looks) {
  await give(look);
  for (const [name, days, sec] of MOMENTS) { await hold(sec); await a.view(11, 46, 5200, days, 4500); await hold(sec); await a.shoot(`globe-${look}-${name}-flat`); }
}
// Then the globe, entered once: every look and moment after it is a change made while it is open.
await a.globe(11, 46, 4300, 0, 5000); await a.globe(11, 46, 4300, 0, 12000);
for (const look of looks) {
  await give(look);
  for (const [name, days, sec] of MOMENTS) { await hold(sec); await a.globe(11, 46, 4300, days, 14000); await a.shootArea(`globe-${look}-${name}-globe`); console.log(look, name, JSON.stringify(await a.run(() => ({ ...window.__disasterLooks.lastLooks })))); }
}
if (close) {
  // Each kind near, in its Symbol and from above, flat and on the globe (the outline's line, the sign, the play).
  for (const look of looks) {
    await give(look);
    for (const [kind, , at] of KINDS) {
      const [name, days, sec] = kind === 'drought' ? MOMENTS[2] : kind === 'flood' || kind === 'wildfire' ? ['d3', 3, 1e9] : MOMENTS[0];
      const km = kind === 'drought' ? 1500 : 700;
      await a.run((m, s) => s.chooseView('terrain')); await hold(sec); await a.view(at[0], at[1], km, days, 6000); await a.shoot(`close-${kind}-${look}-flat`);
      await a.globe(at[0], at[1], km * 0.82, days, 5000); await a.globe(at[0], at[1], km * 0.82, days, 15000); await a.shootArea(`close-${kind}-${look}-globe`);
    }
  }
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
